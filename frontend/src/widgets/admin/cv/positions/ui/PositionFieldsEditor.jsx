import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleMinusIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useId, useState } from 'react'
import { FormProvider, useFieldArray } from 'react-hook-form'
import { adminCvKeys, adminCvPositionFields } from '@/entities/cv/cv-template'
import { PositionDetailField } from '@/features/common/cv/edit-cv-draft'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, Checkbox, Dialog, EmptyState, FormField, IconButton, Input, Select, SkeletonText } from '@/shared/ui/core'
import { CHOICE_TYPES, FIELD_TYPES, LIST_TYPES } from '../model/catalog'

const typeLabel = (type) => FIELD_TYPES.find((item) => item.value === type)?.label || type
const KEY_PATTERN = /^[a-z][a-z0-9_]{0,49}$/
const EMPTY = { key: '', field_type: 'text', label_vi: '', label_en: '', placeholder_vi: '', placeholder_en: '', options: [], maps_to: 'none', is_required_hint: false, is_active: true }
const MAPS_TO = [{ value: 'none', label: m.admin_cv_maps_none() }, { value: 'skills', label: m.admin_cv_maps_skills() }]

// Xem trước đúng ô ứng viên sẽ điền trong editor (nhãn tiếng Việt).
function CandidatePreview({ fields }) {
  const [values, setValues] = useState({})
  const items = fields.filter((field) => field.is_active).map((field) => ({
    item_id: field.public_id,
    field_key: field.key,
    label: field.label_vi,
    placeholder: field.placeholder_vi,
    field_type: field.field_type,
    options: field.options.map((option) => option.vi),
    value: values[field.key] ?? (LIST_TYPES.includes(field.field_type) ? [] : ''),
  }))
  if (!items.length) return null
  return (
    <div className="rounded-lg border border-dashed border-line-strong bg-subtle p-4">
      <p className="mb-1 text-sm font-semibold">{m.admin_cv_fields_preview()}</p>
      <p className="mb-3 text-xs font-semibold uppercase text-fg-muted">{m.admin_cv_fields_preview_section()}</p>
      {items.map((item) => (
        <PositionDetailField key={item.item_id} item={item} locale="vi-VN" onChange={({ value }) => setValues({ ...values, [item.field_key]: value })} />
      ))}
    </div>
  )
}

function OptionsEditor() {
  const { fields, append, remove } = useFieldArray({ name: 'options' })
  return (
    <div className="grid gap-2 sm:col-span-2">
      <p className="text-sm font-medium">{m.admin_cv_field_options()}</p>
      {fields.map((field, index) => (
        <div key={field.id} className="flex gap-2">
          <FormField name={`options.${index}.vi`} rules={{ required: m.admin_cv_required() }} className="flex-1"><Input placeholder={m.admin_cv_locale_vi()} aria-label={m.admin_cv_locale_vi()} /></FormField>
          <FormField name={`options.${index}.en`} rules={{ required: m.admin_cv_required() }} className="flex-1"><Input placeholder={m.admin_cv_locale_en()} aria-label={m.admin_cv_locale_en()} /></FormField>
          <IconButton label={m.admin_cv_option_remove()} onClick={() => remove(index)}><CircleMinusIcon aria-hidden /></IconButton>
        </div>
      ))}
      <Button size="sm" className="justify-self-start" icon={<PlusIcon aria-hidden />} onClick={() => append({ vi: '', en: '' })}>{m.admin_cv_option_add()}</Button>
    </div>
  )
}

function FieldDialog({ editing, saving, onClose, onSubmit, form }) {
  const formId = useId()
  const fieldType = form.watch('field_type')
  return (
    <Dialog
      open={Boolean(editing)}
      onClose={onClose}
      size="lg"
      title={editing?.public_id ? m.admin_cv_field_edit() : m.admin_cv_field_add_title()}
      dismissible={!saving}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving}>{m.admin_cv_save()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField name="key" label={m.admin_cv_field_key()} rules={{ required: m.admin_cv_required(), pattern: { value: KEY_PATTERN, message: m.admin_cv_field_key_pattern() } }}>
            <Input placeholder="github_url" disabled={Boolean(editing?.public_id)} />
          </FormField>
          <FormField name="field_type" label={m.admin_cv_field_type()} rules={{ required: m.admin_cv_required() }}><Select options={FIELD_TYPES} /></FormField>
          <FormField name="label_vi" label={m.admin_cv_field_label_vi()} rules={{ required: m.admin_cv_required(), maxLength: { value: 100, message: m.admin_cv_max_length({ count: 100 }) } }}><Input /></FormField>
          <FormField name="label_en" label={m.admin_cv_field_label_en()} rules={{ required: m.admin_cv_required(), maxLength: { value: 100, message: m.admin_cv_max_length({ count: 100 }) } }}><Input /></FormField>
          <FormField name="placeholder_vi" label={m.admin_cv_field_placeholder_vi()}><Input /></FormField>
          <FormField name="placeholder_en" label={m.admin_cv_field_placeholder_en()}><Input /></FormField>
          {CHOICE_TYPES.includes(fieldType) && <OptionsEditor />}
          {LIST_TYPES.includes(fieldType) && (
            <FormField name="maps_to" label={m.admin_cv_maps_to()} className="sm:col-span-2"><Select options={MAPS_TO} /></FormField>
          )}
          <FormField name="is_required_hint" valueProp="checked"><Checkbox>{m.admin_cv_field_hint_required()}</Checkbox></FormField>
          <FormField name="is_active" valueProp="checked"><Checkbox>{m.admin_cv_field_active()}</Checkbox></FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}

/** Câu hỏi riêng của nghề (in trong mục "Thông tin chuyên môn"): thêm, sửa, xóa và xem trước ô ứng viên điền. */
export default function PositionFieldsEditor({ positionPublicId, onChanged }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: EMPTY })
  const [editing, setEditing] = useState(null)
  const queryKey = adminCvKeys.positionFields(positionPublicId)
  const { data = [], isPending } = useQuery({ queryKey, queryFn: () => adminCvPositionFields.list({ position: positionPublicId }) })
  const run = useMutation({
    mutationFn: ({ action, row, values }) => {
      if (action === 'remove') return adminCvPositionFields.remove(row.public_id)
      if (action === 'update') return adminCvPositionFields.update(row.public_id, values)
      return adminCvPositionFields.create({ ...values, position_public_id: positionPublicId })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      queryClient.invalidateQueries({ queryKey: adminCvKeys.positions })
      setEditing(null)
      onChanged?.()
      toast.success(m.admin_cv_saved())
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.admin_cv_field_save_failed()))
    },
  })
  const open = (row) => {
    form.reset(row ? Object.fromEntries(Object.keys(EMPTY).map((key) => [key, row[key] ?? EMPTY[key]])) : { ...EMPTY, sort_order: data.length })
    setEditing(row || {})
  }
  const submit = (values) => run.mutate({
    action: editing?.public_id ? 'update' : 'create',
    row: editing,
    values: {
      ...values,
      options: CHOICE_TYPES.includes(values.field_type) ? values.options : [],
      maps_to: LIST_TYPES.includes(values.field_type) ? values.maps_to : 'none',
    },
  })

  return (
    <div className="grid gap-4">
      <Button variant="primary" className="justify-self-start" icon={<PlusIcon aria-hidden />} onClick={() => open(null)}>{m.admin_cv_field_add()}</Button>
      {isPending && <SkeletonText lines={3} />}
      {!isPending && !data.length && <EmptyState compact title={m.admin_cv_fields_empty()} />}
      {data.length > 0 && (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {data.map((row) => (
            <li key={row.public_id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{row.label_vi}</span>
                <span className="block font-mono text-xs text-fg-subtle">{row.key}</span>
              </span>
              <span className="flex flex-wrap gap-1">
                <Badge>{typeLabel(row.field_type)}</Badge>
                {row.maps_to === 'skills' && <Badge tone="info">{m.admin_cv_maps_skill_badge()}</Badge>}
                {!row.is_active && <Badge>{m.admin_cv_field_inactive()}</Badge>}
              </span>
              <IconButton size="sm" label={m.admin_cv_edit_named({ name: row.key })} onClick={() => open(row)}><PencilIcon aria-hidden /></IconButton>
              <IconButton size="sm" danger label={m.admin_cv_delete_named({ name: row.key })} onClick={() => run.mutate({ action: 'remove', row })}><Trash2Icon aria-hidden /></IconButton>
            </li>
          ))}
        </ul>
      )}
      <CandidatePreview fields={data} />
      <FieldDialog editing={editing} saving={run.isPending} form={form} onClose={() => setEditing(null)} onSubmit={submit} />
    </div>
  )
}

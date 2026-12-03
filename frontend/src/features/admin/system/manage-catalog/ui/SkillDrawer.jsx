import { useMutation } from '@tanstack/react-query'
import { MergeIcon } from 'lucide-react'
import { useEffect, useId } from 'react'
import { FormProvider } from 'react-hook-form'
import { createAdminSkill, updateAdminSkill } from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, Combobox, FormField, Input, Sheet, Switch, Textarea } from '@/shared/ui/core'
import { SOURCE_LABELS, groupOptions, usageText } from '../model/catalog'

const FIELDS = ['name', 'group', 'aliases', 'description', 'is_active']

const skillValues = (skill) => ({
  name: skill.name ?? '',
  group: skill.group ?? null,
  aliases: skill.aliases ?? [],
  description: skill.description ?? '',
  is_active: skill.is_active ?? true,
})

const notBlank = (value) => Boolean(value?.trim()) || m.admin_catalog_name_required()

/**
 * Ngăn thêm/sửa kỹ năng. `skill` là `{}` khi thêm mới. "Lưu & tiếp" mở luôn
 * kỹ năng kế tiếp trong danh sách đang lọc để dọn liên tục.
 */
export default function SkillDrawer({ skill, groups, nextSkill, canMerge, onClose, onSaved, onMerge }) {
  const formId = useId()
  const form = useAppForm({ defaultValues: skillValues(skill ?? {}) })
  const { isDirty } = form.formState
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const editing = Boolean(skill?.id)

  // Cùng một form được dùng lại khi "Lưu & tiếp" đổi kỹ năng: nạp lại giá trị đầu, xóa trạng thái đã sửa.
  useEffect(() => {
    if (skill) form.reset(skillValues(skill))
  }, [form, skill])

  const save = useMutation({
    mutationFn: ({ values }) => {
      const payload = { ...values, group: values.group || null }
      return editing ? updateAdminSkill(skill.id, payload) : createAdminSkill(payload)
    },
    onSuccess: (saved, { next }) => {
      message.success(editing ? m.admin_catalog_item_saved({ name: saved.name }) : m.admin_catalog_item_created({ name: saved.name }))
      onSaved(next)
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: FIELDS }).length) message.error(getApiErrorMessage(error, m.admin_catalog_action_failed()))
    },
  })

  const submit = (next = null) => form.handleSubmit((values) => save.mutate({ values, next }))()
  const close = () => {
    if (!isDirty) return onClose()
    return requestConfirmation({
      title: m.admin_catalog_discard_title(),
      description: m.admin_catalog_discard_description(),
      confirmText: m.admin_catalog_discard(),
      cancelText: m.admin_catalog_keep_editing(),
      danger: true,
      onConfirm: onClose,
    })
  }
  const saving = (next) => save.isPending && Boolean(save.variables?.next) === next

  return (
    <Sheet
      open={Boolean(skill)}
      onClose={close}
      title={editing ? m.admin_catalog_edit_skill() : m.admin_catalog_add_skill()}
      description={editing ? `${usageText(skill.usage)} · ${SOURCE_LABELS[skill.source]()} · ${formatDateTime(skill.created_at)}` : undefined}
      footer={(
        <>
          {editing && canMerge && (
            <Button icon={<MergeIcon aria-hidden />} className="mr-auto" onClick={() => onMerge(skill)}>{m.admin_catalog_merge_action()}</Button>
          )}
          {editing && nextSkill && <Button loading={saving(true)} onClick={() => submit(nextSkill)}>{m.admin_catalog_save_next()}</Button>}
          <Button type="submit" form={formId} variant="primary" loading={saving(false)}>{m.admin_catalog_save()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form
          id={formId}
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
              event.preventDefault()
              submit()
            }
          }}
        >
          <FormField name="name" label={m.admin_catalog_col_name()} rules={{ required: m.admin_catalog_name_required(), validate: notBlank }}>
            <Input maxLength={255} autoFocus={!editing} />
          </FormField>
          <FormField name="group" label={m.admin_catalog_col_group()}>
            <Combobox placeholder={m.admin_catalog_no_group()} options={groupOptions(groups)} />
          </FormField>
          <FormField name="aliases" label={m.admin_catalog_col_aliases()} description={m.admin_catalog_aliases_help()}>
            <Combobox multiple creatable options={[]} placeholder={m.admin_catalog_aliases_placeholder()} emptyText={m.admin_catalog_aliases_placeholder()} />
          </FormField>
          <FormField name="description" label={m.admin_catalog_description()}>
            <Textarea rows={3} />
          </FormField>
          <FormField name="is_active" valueProp="checked" inline label={m.admin_catalog_col_active()} description={m.admin_catalog_active_help()}>
            <Switch />
          </FormField>
        </form>
      </FormProvider>
      {confirmationModal}
    </Sheet>
  )
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2Icon } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import {
  adminCatalogKeys,
  createAdminJobCategory,
  updateAdminJobCategory,
  uploadAdminCategoryIcon,
} from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Combobox, Field, FileDrop, FormField, IconButton, Input, Sheet, Switch, Textarea } from '@/shared/ui/core'
import { CATEGORY_TYPES, parentOptions } from '../model/category-tree'

const FIELDS = ['name', 'name_en', 'parent', 'description', 'logo_url']
const ICON_TYPES = 'image/png,image/jpeg,image/webp'

const categoryValues = (category) => ({
  name: category?.name ?? '',
  name_en: category?.name_en ?? '',
  parent: category?.parent ?? null,
  description: category?.description ?? '',
  active: category ? category.status !== 'inactive' : true,
  logo_url: category?.logo_url ?? '',
})

const notBlank = (text) => (value) => Boolean(value?.trim()) || text

/**
 * Ngăn thêm/sửa ngành nghề. `category` là `{ parent }` khi thêm mới: cấp của mục
 * do mục cha quyết định, nên form không hỏi loại.
 */
export default function CategoryDrawer({ category, categories, onClose }) {
  const formId = useId()
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: categoryValues(category) })
  // Icon vừa tải lên/bỏ chỉ có hiệu lực với mục đang mở; mở mục khác thì về icon đã lưu của mục đó.
  const [icon, setIcon] = useState({ category: null, url: null })
  const preview = icon.category === category ? icon.url : category?.logo_preview ?? null
  const editing = Boolean(category?.id)
  const parent = categories.find((item) => item.id === category?.parent)
  const type = editing ? category.category_type : parent ? CATEGORY_TYPES[parent.category_type].child : 'occupation_group'
  const nameEnRequired = type === 'specialization'

  useEffect(() => {
    if (category) form.reset(categoryValues(category))
  }, [form, category])

  const save = useMutation({
    mutationFn: ({ active, ...values }) => {
      const payload = { ...values, status: active ? 'active' : 'inactive' }
      if (type !== 'occupation_group') delete payload.logo_url
      return editing ? updateAdminJobCategory(category.id, payload) : createAdminJobCategory(payload)
    },
    onSuccess: (saved) => {
      message.success(m.admin_catalog_item_saved({ name: saved.name }))
      queryClient.invalidateQueries({ queryKey: adminCatalogKeys.categories })
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: FIELDS }).length) message.error(getApiErrorMessage(error, m.admin_catalog_action_failed()))
    },
  })
  const upload = useMutation({
    mutationFn: (file) => uploadAdminCategoryIcon(file),
    onSuccess: ({ path, url }) => {
      form.setValue('logo_url', path, { shouldDirty: true })
      setIcon({ category, url })
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_catalog_icon_failed())),
  })
  const removeIcon = () => {
    form.setValue('logo_url', '', { shouldDirty: true })
    setIcon({ category, url: null })
  }
  const title = editing
    ? m.admin_catalog_edit_item({ name: category.name })
    : m.admin_catalog_add_type({ type: CATEGORY_TYPES[type].label().toLowerCase() })
  const meta = editing
    ? `${CATEGORY_TYPES[type].label()} · ${m.admin_catalog_category_jobs({ count: category.job_count })}`
    : parent && m.admin_catalog_child_of({ name: parent.name })

  return (
    <Sheet
      open={Boolean(category)}
      onClose={onClose}
      title={title}
      description={meta || undefined}
      footer={<Button type="submit" form={formId} variant="primary" loading={save.isPending}>{m.admin_catalog_save()}</Button>}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="grid gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <FormField name="name" label={m.admin_catalog_name_vi()} rules={{ required: m.admin_catalog_name_required(), validate: notBlank(m.admin_catalog_name_required()) }}>
            <Input maxLength={255} autoFocus={!editing} />
          </FormField>
          <FormField
            name="name_en"
            label={m.admin_catalog_name_en()}
            description={nameEnRequired ? m.admin_catalog_name_en_required_help() : m.admin_catalog_name_en_help()}
            rules={nameEnRequired ? { required: m.admin_catalog_name_en_required(), validate: notBlank(m.admin_catalog_name_en_required()) } : undefined}
          >
            <Input maxLength={255} />
          </FormField>
          {editing && type !== 'occupation_group' && (
            <FormField name="parent" label={m.admin_catalog_group_parent()} description={m.admin_catalog_parent_help()}>
              {/* Mục con luôn phải có cha: bỏ qua nút xóa của ô chọn. */}
              {({ fieldState: _fieldState, onChange, ...field }) => (
                <Combobox {...field} options={parentOptions(categories, category)} onChange={(value) => value && onChange(value)} />
              )}
            </FormField>
          )}
          {type === 'occupation_group' && (
            <Field label={m.admin_catalog_icon()} description={m.admin_catalog_icon_help()}>
              <div className="flex items-center gap-3">
                {preview && <img src={preview} alt="" className="size-10 flex-none object-contain" />}
                <FileDrop
                  compact
                  accept={ICON_TYPES}
                  disabled={upload.isPending}
                  title={preview ? m.admin_catalog_icon_replace() : m.admin_catalog_icon_upload()}
                  onFiles={([file]) => upload.mutate(file)}
                  className="flex-1"
                />
                {preview && <IconButton label={m.admin_catalog_icon_remove()} onClick={removeIcon}><Trash2Icon aria-hidden /></IconButton>}
              </div>
            </Field>
          )}
          <FormField name="description" label={m.admin_catalog_description()}>
            <Textarea rows={3} />
          </FormField>
          <FormField name="active" valueProp="checked" inline label={m.admin_catalog_col_active()} description={m.admin_catalog_category_active_help()}>
            <Switch />
          </FormField>
        </form>
      </FormProvider>
    </Sheet>
  )
}

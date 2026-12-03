import { useMutation } from '@tanstack/react-query'
import { useId } from 'react'
import { FormProvider } from 'react-hook-form'
import { createAdminBlogTag, updateAdminBlogTag } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input, Switch } from '@/shared/ui/core'

/** Thêm/sửa thẻ. `tag` là `{}` khi thêm mới, bản ghi khi sửa, `null` khi đóng. */
export default function TagFormDialog({ tag, onClose, onSaved }) {
  const formId = useId()
  const editing = Boolean(tag?.public_id)
  const form = useAppForm({ values: { name: tag?.name || '', slug: tag?.slug || '', is_active: tag?.is_active ?? true } })
  const save = useMutation({
    mutationFn: (payload) => (editing ? updateAdminBlogTag(tag.public_id, payload) : createAdminBlogTag(payload)),
    onSuccess: () => {
      message.success('Đã lưu thẻ.')
      onSaved()
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, 'Không thể lưu thẻ.'))
    },
  })

  return (
    <Dialog
      open={Boolean(tag)}
      onClose={onClose}
      dismissible={!save.isPending}
      title={editing ? 'Sửa thẻ' : 'Thêm thẻ'}
      footer={(
        <>
          <Button disabled={save.isPending} onClick={onClose}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={formId} variant="primary" loading={save.isPending}>Lưu thẻ</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <FormField name="name" label="Tên thẻ" required rules={{ validate: (value) => Boolean(value.trim()) || 'Nhập tên thẻ.' }}>
            <Input maxLength={100} />
          </FormField>
          <FormField name="slug" label="Slug" description={m.admin_blog_tag_slug_help()}>
            <Input maxLength={120} placeholder="Tự động nếu để trống" />
          </FormField>
          <FormField name="is_active" label="Hiển thị" valueProp="checked" inline>
            <Switch />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}

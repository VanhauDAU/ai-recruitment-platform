import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormProvider } from 'react-hook-form'
import { adminBlogKeys, createAdminBlogCategory, invalidatePublicBlogCache, updateAdminBlogCategory } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input, NumberField, Textarea } from '@/shared/ui/core'

const FORM_ID = 'blog-category-form'

function toValues(category) {
  return {
    name: category?.name || '',
    description: category?.description || '',
    seo_title: category?.seo_title || '',
    order: category?.order ?? 0,
  }
}

/** Thêm/sửa danh mục. `category` là `{}` khi thêm mới, bản ghi khi sửa, `null` khi đóng. */
export default function CategoryFormDialog({ category, onClose }) {
  const queryClient = useQueryClient()
  const editing = Boolean(category?.public_id)
  // `values` đổi theo danh mục đang mở nên form tự nạp lại giá trị mỗi lần mở.
  const form = useAppForm({ values: toValues(category) })
  const save = useMutation({
    mutationFn: (payload) => (editing ? updateAdminBlogCategory(category.public_id, payload) : createAdminBlogCategory(payload)),
    onSuccess: () => {
      toast.success('Đã lưu danh mục.')
      queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
      invalidatePublicBlogCache(queryClient)
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, 'Không thể lưu danh mục.'))
    },
  })

  return (
    <Dialog
      open={Boolean(category)}
      onClose={onClose}
      dismissible={!save.isPending}
      title={editing ? 'Sửa danh mục' : 'Thêm danh mục'}
      footer={(
        <>
          <Button disabled={save.isPending} onClick={onClose}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={FORM_ID} variant="primary" loading={save.isPending}>{m.admin_blog_category_save()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={FORM_ID} noValidate className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <FormField
            name="name"
            label="Tên"
            description="Slug được tạo tự động khi thêm mới và giữ ổn định khi đổi tên."
            rules={{ validate: (value) => Boolean(value.trim()) || m.admin_blog_category_name_required() }}
            required
          >
            <Input maxLength={150} />
          </FormField>
          <FormField name="description" label="Mô tả"><Textarea rows={3} maxLength={300} showCount /></FormField>
          <FormField name="seo_title" label="SEO title"><Input maxLength={200} /></FormField>
          <FormField name="order" label="Thứ tự"><NumberField min={0} /></FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}

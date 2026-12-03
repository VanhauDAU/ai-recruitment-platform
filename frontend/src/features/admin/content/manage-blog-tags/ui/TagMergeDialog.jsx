import { useMutation } from '@tanstack/react-query'
import { mergeAdminBlogTag } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import { Alert, Combobox, FormField } from '@/shared/ui/core'

/** Gộp thẻ nguồn (`source`) vào một thẻ đích: bài viết chuyển sang thẻ đích, thẻ nguồn bị xóa. */
export default function TagMergeDialog({ source, tags, onClose, onMerged }) {
  const form = useAppForm({ defaultValues: { target: '' } })
  const close = () => {
    form.reset()
    onClose()
  }
  const merge = useMutation({
    mutationFn: ({ target }) => mergeAdminBlogTag(source.public_id, target),
    onSuccess: (target) => {
      message.success(`Đã gộp vào thẻ “${target.name}”.`)
      onMerged()
      close()
    },
    onError: (error) => message.error(getApiErrorMessage(error, 'Không thể gộp thẻ.')),
  })
  const options = tags
    .filter((tag) => tag.public_id !== source?.public_id)
    .map((tag) => ({ value: tag.public_id, label: tag.name, description: m.admin_blog_tag_usage({ count: tag.usage_count ?? 0 }) }))

  return (
    <ActionDialog
      open={Boolean(source)}
      form={form}
      title={m.admin_blog_tag_merge()}
      target={source?.name}
      submitLabel={m.admin_blog_tag_merge()}
      tone="danger"
      loading={merge.isPending}
      onCancel={close}
      onSubmit={(values) => merge.mutate(values)}
    >
      <Alert tone="info" title="Các bài viết sẽ được chuyển sang thẻ đích; thẻ nguồn sau đó bị xóa." />
      <FormField name="target" label="Thẻ đích" rules={{ required: m.admin_blog_tag_merge_target_required() }}>
        <Combobox placeholder="Chọn thẻ muốn giữ lại" options={options} />
      </FormField>
    </ActionDialog>
  )
}

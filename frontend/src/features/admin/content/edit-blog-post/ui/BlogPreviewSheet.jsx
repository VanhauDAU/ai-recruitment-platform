import { BlogPostContent } from '@/entities/content/blog'
import { Sheet } from '@/shared/ui/core'

/** Xem trước bài như ứng viên thấy, dựng từ giá trị form hiện tại (chưa cần lưu). */
export default function BlogPreviewSheet({ open, onClose, values, categoryName }) {
  return (
    <Sheet open={open} onClose={onClose} size="lg" title="Xem trước nội dung ứng viên">
      <article className="mx-auto max-w-3xl">
        {values.thumbnail_url && <img src={values.thumbnail_url} alt="" className="mb-6 aspect-video w-full rounded-lg object-cover" />}
        {categoryName && <p className="text-sm font-semibold text-brand-strong">{categoryName}</p>}
        <h1 className="mt-2 text-2xl font-bold break-words sm:text-3xl">{values.title || 'Tiêu đề bài viết'}</h1>
        {values.summary && <p className="mt-3 text-base leading-7 text-fg-muted">{values.summary}</p>}
        <BlogPostContent html={values.content || ''} className="mt-6" />
      </article>
    </Sheet>
  )
}

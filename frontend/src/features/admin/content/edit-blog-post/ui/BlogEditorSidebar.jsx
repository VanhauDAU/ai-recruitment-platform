import { CircleCheckIcon, CircleMinusIcon, Trash2Icon } from 'lucide-react'
import { blogStateTone } from '@/entities/content/blog'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, Button, Combobox, DescriptionList, FormField, Input, Progress, Textarea, Timeline } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { EDITOR_COMPLETION_ITEMS } from '../model/editor-completion'
import BlogTagPicker from './BlogTagPicker'
import BlogThumbnailPanel from './BlogThumbnailPanel'

function CompletionList({ checks }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
      {EDITOR_COMPLETION_ITEMS.map((item) => (
        <li key={item.key} className={`flex min-w-0 items-center gap-2 ${checks[item.key] ? 'text-fg' : 'text-fg-faint'}`}>
          {checks[item.key] ? <CircleCheckIcon aria-hidden className="size-4 shrink-0 text-success" /> : <CircleMinusIcon aria-hidden className="size-4 shrink-0" />}
          <span className="truncate">{item.label}</span>
        </li>
      ))}
    </ul>
  )
}

function SeoPreview({ values, slug }) {
  const title = values.seo_title?.trim() || values.title?.trim() || 'Tiêu đề bài viết'
  const description = values.seo_description?.trim() || values.summary?.trim() || 'Mô tả bài viết sẽ xuất hiện tại đây.'
  return (
    <div className="rounded-lg border border-line bg-subtle p-3" aria-label="Xem trước kết quả tìm kiếm">
      <p className="truncate text-xs text-success">website.vn › blog › {slug || 'duong-dan-tu-dong'}</p>
      <p className="mt-1 line-clamp-1 font-medium text-info">{title}</p>
      <p className="mt-1 line-clamp-2 text-xs leading-5 text-fg-muted">{description}</p>
    </div>
  )
}

const OTHER_ACTIONS = ['restore', 'discard_draft', 'archive']

/** Thao tác ngoài luồng chính; khôi phục vẫn bấm được khi bài đã gỡ đang ở chế độ chỉ xem. */
function OtherActions({ allowedActions, onAction }) {
  const has = (action) => allowedActions.includes(action)
  return (
    <div className="flex flex-col gap-2">
      {has('restore') && <Button block onClick={() => onAction('restore')}>Khôi phục về nháp</Button>}
      {has('discard_draft') && <Button block danger icon={<Trash2Icon aria-hidden />} onClick={() => onAction('discard-draft')}>Hủy bản nháp</Button>}
      {has('archive') && <Button block danger onClick={() => onAction('archive')}>Gỡ bài viết</Button>}
    </div>
  )
}

export default function BlogEditorSidebar({
  allowedActions,
  completion,
  disabled = false,
  jobs,
  jobsLoading,
  onAction,
  onImportThumbnail,
  onUploadThumbnail,
  post,
  slug,
  tags,
  tagsError,
  tagsLoading,
  thumbnailImporting = false,
  values,
}) {
  return (
    <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:self-start">
      <Panel
        title="Xuất bản"
        footer={post && OTHER_ACTIONS.some((action) => allowedActions.includes(action)) && <OtherActions allowedActions={allowedActions} onAction={onAction} />}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-fg-muted">Trạng thái</span>
            <Badge tone={post ? blogStateTone(post.editorial_state) : 'info'}>{post?.editorial_state_label || 'Bản nháp mới'}</Badge>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium">Mức độ hoàn thiện</span>
              <span className="font-semibold tabular-nums">{completion.score}%</span>
            </div>
            <Progress value={completion.score} tone={completion.score === 100 ? 'success' : 'brand'} label={m.admin_blog_completeness_label()} />
          </div>
          <CompletionList checks={completion.checks} />
          <p className="text-xs leading-5 text-fg-subtle">Tiêu đề, danh mục, sapo và nội dung là bắt buộc. Các mục còn lại giúp bài hiển thị tốt hơn.</p>
          {post && (
            <DescriptionList
              items={[
                { key: 'path', label: 'Đường dẫn', value: <span className="break-all">/blog/{slug}</span> },
                { key: 'author', label: 'Tác giả', value: post.author?.name || 'Không xác định' },
                { key: 'updated', label: 'Cập nhật gần nhất', value: formatDateTime(post.updated_at) },
              ]}
            />
          )}
        </div>
      </Panel>

      <Panel title="Phân loại & liên kết">
        <div className="flex flex-col gap-4">
          <FormField name="tag_public_ids" label="Thẻ bài viết" disabled={disabled} description="Tìm thẻ hiện có hoặc nhập tên để tạo nhanh mà không rời trang.">
            <BlogTagPicker tags={tags} loading={tagsLoading} error={tagsError} />
          </FormField>
          <FormField name="related_job_category_id" label="Việc làm liên quan" disabled={disabled} description="Hiển thị khối việc làm phù hợp ở cuối bài.">
            <Combobox loading={jobsLoading} placeholder="Chọn nhóm việc làm" options={jobs.map((item) => ({ value: item.id, label: item.name }))} />
          </FormField>
        </div>
      </Panel>

      <BlogThumbnailPanel
        url={values.thumbnail_url}
        title={values.title}
        disabled={disabled}
        importing={thumbnailImporting}
        onUpload={onUploadThumbnail}
        onImport={onImportThumbnail}
      />

      <Panel title="Tối ưu tìm kiếm">
        <div className="flex flex-col gap-4">
          <SeoPreview values={values} slug={slug} />
          <FormField name="seo_title" label="SEO title" disabled={disabled} description="Nếu để trống, hệ thống dùng tiêu đề bài viết.">
            <Input maxLength={200} placeholder="Tiêu đề hiển thị trên Google" />
          </FormField>
          <FormField name="seo_description" label="SEO description" disabled={disabled} description="Nếu để trống, hệ thống dùng sapo.">
            <Textarea rows={4} maxLength={300} showCount placeholder="Mô tả ngắn khuyến khích người đọc nhấp vào bài" />
          </FormField>
        </div>
      </Panel>

      {post?.history?.length > 0 && (
        <Panel title="Lịch sử biên tập">
          <Timeline
            items={post.history.slice(0, 8).map((item, index) => ({
              key: `${item.created_at}-${index}`,
              title: item.action,
              time: `${item.actor_name} · ${formatDateTime(item.created_at)}`,
              description: item.note,
            }))}
          />
        </Panel>
      )}
    </aside>
  )
}

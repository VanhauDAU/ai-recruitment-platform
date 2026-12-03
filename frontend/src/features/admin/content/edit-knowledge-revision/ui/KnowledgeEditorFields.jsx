import { CircleCheckIcon } from 'lucide-react'
import { useWatch } from 'react-hook-form'
import {
  KNOWLEDGE_ARTICLE_TYPES,
  getAdminKnowledgeMedia,
  uploadAdminKnowledgeMedia,
} from '@/entities/content/knowledgebase'
import { cx } from '@/shared/lib/cx'
import { Badge, FormField, Input, NumberField, Select, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'
import { editorCompletion } from '../model/editor-model'

const KNOWLEDGE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const filled = (message) => (value) => Boolean(String(value || '').replace(/<[^>]+>/g, '').trim()) || message

/** Cột chính: nội dung, nguồn và SEO của bản đang soạn. */
export function KnowledgeMainFields({ article, canEdit }) {
  const type = useWatch({ name: 'type' })
  const published = Boolean(article?.first_published_at)
  return (
    <>
      <Panel title="Nội dung bài viết" bodyClassName="grid gap-4">
        <FormField name="title" label={type === 'GUIDE' ? 'Tiêu đề hướng dẫn' : 'Câu hỏi'} required rules={{ validate: filled('Nhập tiêu đề.') }}>
          <Textarea rows={2} maxLength={240} showCount disabled={!canEdit} placeholder="Viết theo ngôn ngữ người dùng thường tìm kiếm…" />
        </FormField>
        <FormField name="body" label="Nội dung trả lời" required rules={{ validate: filled('Nhập nội dung trả lời.') }}>
          {(field) => (
            <RichTextEditor
              value={field.value || ''}
              onChange={field.onChange}
              error={Boolean(field.fieldState.error)}
              mode="blog"
              minHeight={430}
              maxLength={30000}
              disabled={!canEdit}
              placeholder="Trình bày ngắn gọn, dùng các bước và hình minh họa khi cần…"
              onLoadImages={getAdminKnowledgeMedia}
              onUploadImage={uploadAdminKnowledgeMedia}
              allowExternalImage
              acceptedImageTypes={KNOWLEDGE_IMAGE_TYPES}
              imageUploadHint="JPG, PNG hoặc WebP · tối đa 5 MB · tối đa 1600 × 1600 px"
            />
          )}
        </FormField>
      </Panel>

      <Panel title="Nguồn và ghi chú biên tập" bodyClassName="grid gap-4">
        <FormField name="source_reference" label="Nguồn tham chiếu" description="URL, tài liệu nội bộ hoặc mô tả nguồn đã kiểm chứng." required rules={{ validate: filled('Nhập nguồn tham chiếu.') }}>
          <Textarea rows={2} maxLength={500} showCount disabled={!canEdit} />
        </FormField>
        <FormField
          name="change_summary"
          label="Tóm tắt thay đổi"
          required={published}
          rules={{ validate: (value) => !published || filled('Bài đã xuất bản cần mô tả thay đổi.')(value) }}
        >
          <Textarea rows={2} maxLength={500} showCount disabled={!canEdit} placeholder="Điểm mới hoặc lý do cập nhật revision này…" />
        </FormField>
      </Panel>

      <Panel title="Hiển thị trên công cụ tìm kiếm" bodyClassName="grid gap-4">
        <FormField name="seo_title" label="SEO title">
          <Input maxLength={200} disabled={!canEdit} placeholder="Mặc định sử dụng tiêu đề bài viết" />
        </FormField>
        <FormField name="seo_description" label="SEO description">
          <Textarea rows={3} maxLength={300} showCount disabled={!canEdit} placeholder="Mô tả ngắn giúp người dùng hiểu nội dung bài…" />
        </FormField>
      </Panel>
    </>
  )
}

function Readiness() {
  const values = useWatch()
  const { checks, completed } = editorCompletion(values)
  return (
    <div className="grid gap-2 border-t border-line pt-4">
      <div className="flex items-center justify-between">
        <strong className="text-sm">Mức độ hoàn thiện</strong>
        <Badge tone={completed === checks.length ? 'success' : 'info'}>{completed}/{checks.length}</Badge>
      </div>
      <ul className="grid gap-1.5 text-sm">
        {checks.map((check) => (
          <li key={check.key} className={cx('flex items-center gap-2', check.done ? 'text-success' : 'text-fg-faint')}>
            <CircleCheckIcon aria-hidden className="size-4 shrink-0" />
            <span>{check.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Cột phụ: chuyên mục, loại, slug, thứ tự và mức độ hoàn thiện. Bài đã xuất bản khóa chuyên mục/loại/slug. */
export function KnowledgeSettingsPanel({ article, canEdit, categories }) {
  const locked = !canEdit || Boolean(article?.first_published_at)
  return (
    <Panel title="Thiết lập & chất lượng" bodyClassName="grid gap-4">
      <FormField name="category_public_id" label="Chuyên mục" rules={{ required: 'Chọn chuyên mục.' }}>
        <Select
          disabled={locked}
          options={categories.map((category) => ({ value: category.public_id, label: category.name, disabled: !category.is_active }))}
        />
      </FormField>
      <FormField name="type" label="Loại nội dung" required>
        <Select disabled={locked} options={KNOWLEDGE_ARTICLE_TYPES} />
      </FormField>
      {article && <FormField name="slug" label="Slug"><Input disabled={locked} /></FormField>}
      <FormField name="order" label="Thứ tự trong chuyên mục">
        <NumberField min={0} format={{ maximumFractionDigits: 0 }} disabled={!canEdit} />
      </FormField>
      <Readiness />
    </Panel>
  )
}

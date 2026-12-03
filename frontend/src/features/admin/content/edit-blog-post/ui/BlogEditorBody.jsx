import { m } from '@/shared/config/i18n'
import { Badge, FormField, Select, Textarea } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import RichTextEditor from '@/shared/ui/rich-text/RichTextEditor'

const required = (text) => ({ validate: (value) => Boolean(String(value ?? '').trim()) || text })

export default function BlogEditorBody({ categories, disabled = false, onLoadImages, onUploadImage, slug }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Panel title="Thông tin bài viết" description="Tiêu đề và sapo quyết định cách bài viết xuất hiện trên trang ứng viên.">
        <div className="flex flex-col gap-4">
          <FormField
            name="title"
            label="Tiêu đề bài viết"
            required
            disabled={disabled}
            description={slug ? m.admin_blog_slug_hint({ path: `/blog/${slug}` }) : 'Đường dẫn ngắn gọn được hệ thống tự tạo khi lưu bản nháp.'}
            rules={required('Nhập tiêu đề bài viết.')}
          >
            <Textarea
              rows={2}
              maxLength={255}
              showCount
              className="[&_textarea]:text-xl [&_textarea]:leading-snug [&_textarea]:font-semibold"
              placeholder="Ví dụ: Nhân viên Sales là gì? Lộ trình nghề nghiệp từ A đến Z"
            />
          </FormField>
          <FormField name="category_public_id" label="Danh mục" required disabled={disabled} rules={required('Chọn danh mục.')} className="md:max-w-sm">
            <Select
              placeholder="Chọn danh mục bài viết"
              options={categories.filter((item) => item.is_active).map((item) => ({ value: item.public_id, label: item.name }))}
            />
          </FormField>
          <FormField
            name="summary"
            label="Sapo / mô tả ngắn"
            required
            disabled={disabled}
            description="Tóm tắt giá trị chính của bài trong 1–3 câu; nội dung này xuất hiện trên card và phần mở đầu."
            rules={required('Nhập sapo bài viết.')}
          >
            <Textarea rows={4} maxLength={500} showCount placeholder="Giúp ứng viên hiểu ngay bài viết sẽ giải đáp điều gì…" />
          </FormField>
        </div>
      </Panel>

      <Panel
        title="Nội dung bài viết"
        description="Soạn nội dung dài, chèn ảnh, bảng, liên kết và các tiêu đề mục."
        actions={<Badge tone="success">Tự động lưu sau 1,5 giây</Badge>}
      >
        <FormField
          name="content"
          disabled={disabled}
          description="Tiêu đề bài viết là H1 duy nhất; trong nội dung hãy dùng H2 cho mục lớn và H3 cho mục con."
          rules={required('Nhập nội dung bài viết.')}
        >
          {(field) => (
            <RichTextEditor
              value={field.value || ''}
              onChange={field.onChange}
              disabled={disabled}
              error={Boolean(field.fieldState.error)}
              mode="blog"
              minHeight={560}
              maxLength={100000}
              onLoadImages={onLoadImages}
              onUploadImage={onUploadImage}
              placeholder="Bắt đầu viết nội dung… Dùng H2 cho mục lớn và H3 cho mục con."
            />
          )}
        </FormField>
      </Panel>
    </div>
  )
}

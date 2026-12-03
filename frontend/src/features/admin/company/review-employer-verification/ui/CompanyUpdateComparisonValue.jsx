import { useState } from 'react'
import { sanitizeHtml } from '@/shared/lib/sanitize-html'
import { Lightbox } from '@/shared/ui/core'
import {
  FIELD_LABELS,
  HTML_FIELDS,
  MEDIA_FIELDS,
  PENDING_MEDIA_FIELDS,
  PREVIEW_LIST_FIELDS,
  SOCIAL_LABELS,
  VALUE_LABELS,
} from '../model/company-update-fields'

function displayValue(field, value, industryLabels) {
  if (value === null || value === undefined || value === '') return 'Chưa có'
  if (field === 'industries') {
    return (value || []).map((item) => industryLabels[String(item)] || item).join(', ') || 'Chưa có'
  }
  if (field === 'primary_industry') return industryLabels[String(value)] || String(value)
  if (MEDIA_FIELDS.has(field)) return value ? 'Có tệp hình ảnh' : 'Chưa có'
  if (PENDING_MEDIA_FIELDS.has(field)) return value ? 'Có tệp mới chờ xử lý' : 'Không có'
  if (field === 'gallery_additions' || field === 'gallery_deletions') {
    return `${Array.isArray(value) ? value.length : 0} ảnh`
  }
  if (Array.isArray(value)) {
    return value.map((item) => VALUE_LABELS[field]?.[item] || item).join(', ') || 'Chưa có'
  }
  if (typeof value === 'boolean') return value ? 'Có' : 'Không'
  if (value && typeof value === 'object') return JSON.stringify(value)
  return VALUE_LABELS[field]?.[value] || String(value)
}

function MediaPreview({ field, urls }) {
  const [index, setIndex] = useState(null)
  const images = urls.map((src, position) => ({ src, alt: `${FIELD_LABELS[field]} ${position + 1}` }))
  return (
    <div className="grid gap-2">
      <span className="text-xs text-fg-muted">
        {`${urls.length} ${field === 'gallery_additions' ? 'ảnh mới' : 'ảnh đề xuất'} · Nhấn vào ảnh để xem lớn`}
      </span>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2">
        {images.map((image, position) => (
          <button
            key={`${image.src}-${position}`}
            type="button"
            className="aspect-[4/3] overflow-hidden rounded-lg border border-line bg-subtle"
            onClick={() => setIndex(position)}
          >
            <img src={image.src} alt={image.alt} className="size-full object-cover" loading="lazy" />
          </button>
        ))}
      </div>
      <Lightbox images={images} index={index} onIndexChange={setIndex} onClose={() => setIndex(null)} />
    </div>
  )
}

function listItemText(field, item) {
  if (field === 'benefits') return [item.name, item.note].filter(Boolean).join(' — ')
  const place = [item.address, item.province_name].filter(Boolean).join(', ')
  return `${item.label ? `${item.label}: ` : ''}${place}${item.is_headquarters ? ' (trụ sở chính)' : ''}`
}

function BulletList({ items }) {
  if (!items.length) return <span>Chưa có</span>
  return (
    <ul className="m-0 grid gap-0.5 pl-4">
      {items.map((text, index) => <li key={index}>{text}</li>)}
    </ul>
  )
}

/** Giá trị một trường công ty ở cột hiện tại hoặc đề xuất (danh sách, ảnh xem lớn, HTML đã lọc). */
export default function ComparisonValue({ field, value, request, proposed = false }) {
  if (PREVIEW_LIST_FIELDS.has(field)) {
    const items = proposed ? request.previews?.[field] : value
    return <BulletList items={Array.isArray(items) ? items.map((item) => listItemText(field, item)) : []} />
  }
  if (field === 'social_links') {
    const links = Object.entries(value || {}).filter(([, url]) => url)
    return <BulletList items={links.map(([network, url]) => `${SOCIAL_LABELS[network] || network}: ${url}`)} />
  }
  const preview = request.media_previews?.[field]
  const previewUrls = Array.isArray(preview) ? preview : preview ? [preview] : []
  if (proposed && previewUrls.length > 0) return <MediaPreview field={field} urls={previewUrls} />
  if (HTML_FIELDS.has(field) && value) {
    return <div className="[&_p]:my-1" dangerouslySetInnerHTML={{ __html: sanitizeHtml(String(value)) }} />
  }
  return <span>{displayValue(field, value, request.industry_labels || {})}</span>
}

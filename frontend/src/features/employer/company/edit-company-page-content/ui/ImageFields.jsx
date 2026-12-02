import { ImageOffIcon, RotateCcwIcon, Trash2Icon } from 'lucide-react'
import { useMemo } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { message } from '@/shared/lib/toast'
import { Badge, Button, FileDrop, IconButton } from '@/shared/ui/core'
import { useObjectUrls } from '@/shared/hooks/use-object-urls'

const IMAGE_TYPES = 'image/png,image/jpeg,image/webp'
const MAX_MB = 5
const reject = (messages) => messages.forEach((text) => message.error(text))
const THUMB = 'relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-subtle'
const NO_FILES = []

/** Một ảnh (logo/ảnh bìa) làm control của FormField: `value` là File mới chọn hoặc `null`. */
export function ImageField({ value = null, onChange, currentUrl, label, disabled, wide = false }) {
  const files = useMemo(() => (value ? [value] : NO_FILES), [value])
  const [previewUrl] = useObjectUrls(files)
  const src = (value && previewUrl) || currentUrl
  const name = label.toLowerCase()

  return (
    <div className={cx('grid gap-3', !wide && 'grid-cols-[6rem_minmax(0,1fr)] items-start')}>
      <div className={cx('flex items-center justify-center overflow-hidden rounded-lg border border-line bg-subtle text-xs text-fg-subtle', wide ? 'aspect-[4/1] w-full' : 'size-24')}>
        {src
          ? <img src={src} alt={value ? m.employer_company_image_alt_new({ label }) : m.employer_company_image_alt_current({ label })} className={cx('size-full', wide ? 'object-cover' : 'object-contain p-1.5')} />
          : <span className="inline-flex flex-col items-center gap-1 p-2 text-center"><ImageOffIcon aria-hidden className="size-5" />{m.employer_company_image_empty()}</span>}
      </div>
      <div className="grid content-start gap-1.5">
        <FileDrop
          compact
          accept={IMAGE_TYPES}
          maxSizeMb={MAX_MB}
          disabled={disabled}
          title={value ? m.employer_company_image_pick_other({ label: name }) : m.employer_company_image_pick({ label: name })}
          onFiles={([file]) => onChange(file)}
          onReject={reject}
        />
        {value && <Button variant="ghost" size="sm" className="justify-self-start" disabled={disabled} onClick={() => onChange(null)}>{m.employer_company_image_clear()}</Button>}
      </div>
    </div>
  )
}

/**
 * Thư viện ảnh: `value` là `{ deletions: id[], files: File[] }`. Ảnh công khai
 * xoá/khôi phục được, ảnh mới chọn bỏ được; ảnh đang chờ duyệt chỉ để xem.
 */
export function GalleryField({ value, onChange, published = [], additions = [], limit, disabled }) {
  const { deletions, files } = value
  const fileUrls = useObjectUrls(files)
  const total = published.filter((image) => !deletions.includes(image.id)).length + additions.length + files.length
  const toggle = (id) => onChange({
    deletions: deletions.includes(id) ? deletions.filter((item) => item !== id) : [...deletions, id],
    files,
  })
  const corner = 'absolute top-1.5 right-1.5 bg-surface/90 shadow-sm'
  const label = 'absolute bottom-1.5 left-1.5'

  return (
    <div className="grid gap-3">
      <p className="m-0 text-sm text-fg-muted" role="status">{m.employer_company_gallery_usage({ total, limit })}</p>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 xl:grid-cols-4" aria-label={m.employer_company_gallery_list()}>
        {published.map((image) => {
          const removed = deletions.includes(image.id)
          return (
            <li key={`published-${image.id}`} className={THUMB}>
              <img src={image.image_url} alt={image.caption || m.employer_company_gallery_image_alt({ id: image.id })} className={cx('size-full object-cover', removed && 'opacity-40 grayscale')} />
              {removed && <Badge tone="danger" className={label}>{m.employer_company_gallery_will_delete()}</Badge>}
              <IconButton
                size="sm"
                variant="secondary"
                danger={!removed}
                className={corner}
                disabled={disabled || (removed && total >= limit)}
                label={removed ? m.employer_company_gallery_keep({ id: image.id }) : m.employer_company_gallery_delete({ id: image.id })}
                onClick={() => toggle(image.id)}
              >
                {removed ? <RotateCcwIcon aria-hidden /> : <Trash2Icon aria-hidden />}
              </IconButton>
            </li>
          )
        })}
        {additions.map((image, index) => (
          <li key={`pending-${image.image_url}`} className={THUMB}>
            <img src={image.image_url} alt={m.employer_company_gallery_pending_alt({ index: index + 1 })} className="size-full object-cover" />
            <Badge tone="progress" className={label}>{m.employer_company_content_status_pending()}</Badge>
          </li>
        ))}
        {files.map((file, index) => (
          <li key={`new-${file.name}-${index}`} className={THUMB}>
            {fileUrls[index]
              ? <img src={fileUrls[index]} alt={m.employer_company_gallery_new_alt({ name: file.name })} className="size-full object-cover" />
              : <span className="block truncate p-2 text-xs text-fg-muted">{file.name}</span>}
            <Badge tone="info" className={label}>{m.employer_company_gallery_new()}</Badge>
            <IconButton
              size="sm"
              variant="secondary"
              danger
              className={corner}
              disabled={disabled}
              label={m.employer_company_gallery_remove_new({ name: file.name })}
              onClick={() => onChange({ deletions, files: files.filter((_, item) => item !== index) })}
            >
              <Trash2Icon aria-hidden />
            </IconButton>
          </li>
        ))}
      </ul>
      {total < limit && (
        <FileDrop
          compact
          multiple
          accept={IMAGE_TYPES}
          maxSizeMb={MAX_MB}
          disabled={disabled}
          title={m.employer_company_gallery_add()}
          onFiles={(picked) => onChange({ deletions, files: [...files, ...picked.slice(0, Math.max(0, limit - total))] })}
          onReject={reject}
        />
      )}
    </div>
  )
}

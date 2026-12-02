import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Badge, FileDrop, IconButton, Lightbox } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { COMPANY_GALLERY_LIMIT, COMPANY_IMAGE_ACCEPT } from '../model/company-form'
import { useObjectUrls } from '@/shared/hooks/use-object-urls'

const TILE = 'relative aspect-[3/2] min-w-0 overflow-hidden rounded-lg border border-line bg-subtle'
const IMAGE = 'size-full object-cover'
const REMOVE = 'absolute right-1.5 top-1.5 bg-surface/90 shadow-sm'

/**
 * Thư viện ảnh trong form công ty: ảnh đang công khai (đánh dấu xoá), ảnh của lần gửi trước
 * đang chờ duyệt (chỉ xem) và ảnh mới chọn. Bấm ảnh để phóng to.
 */
export default function CompanyGalleryPanel({ company, pendingRequest, uploads, canManageMedia, disabled }) {
  const [viewing, setViewing] = useState(null)
  const fileUrls = useObjectUrls(uploads.galleryFiles)
  const existing = (company?.images || []).filter((image) => !uploads.galleryDeletionIds.includes(image.id))
  const pending = pendingRequest?.media_previews?.gallery_additions || []
  const viewable = [
    ...existing.map((image) => ({ src: image.image_url, alt: m.employer_company_image_alt() })),
    ...pending.map((src, index) => ({ src, alt: m.employer_company_form_pending_image_alt({ index: index + 1 }) })),
  ]
  const zoom = (index) => (
    <button type="button" className="block size-full cursor-zoom-in" onClick={() => setViewing(index)}>
      <img src={viewable[index].src} alt={viewable[index].alt} className={IMAGE} loading="lazy" />
    </button>
  )

  return (
    <Panel title={m.employer_company_images()} description={m.employer_company_form_images_hint()}>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
        {existing.map((image, index) => (
          <li key={image.id} className={TILE}>
            {zoom(index)}
            {canManageMedia && (
              <IconButton
                label={m.employer_company_form_delete_image()}
                size="sm"
                variant="secondary"
                danger
                disabled={disabled}
                className={REMOVE}
                onClick={() => uploads.deleteGalleryImage(image.id)}
              >
                <Trash2Icon aria-hidden />
              </IconButton>
            )}
          </li>
        ))}
        {pending.map((src, index) => (
          <li key={src} className={TILE}>
            {zoom(existing.length + index)}
            <Badge tone="warning" className="absolute bottom-1.5 left-1.5">{m.employer_company_content_status_pending()}</Badge>
          </li>
        ))}
        {uploads.galleryFiles.map((file, index) => (
          <li key={`${file.name}-${index}`} className={TILE}>
            {fileUrls[index] && <img src={fileUrls[index]} alt={file.name} className={IMAGE} />}
            <IconButton
              label={m.employer_company_form_delete_file({ name: file.name })}
              size="sm"
              variant="secondary"
              danger
              disabled={disabled}
              className={REMOVE}
              onClick={() => uploads.removeGalleryFile(index)}
            >
              <Trash2Icon aria-hidden />
            </IconButton>
            <span className="absolute inset-x-0 bottom-0 truncate bg-fg/75 px-2 py-1 text-xs text-canvas" title={file.name}>
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          </li>
        ))}
        {canManageMedia && uploads.galleryCount < COMPANY_GALLERY_LIMIT && (
          <li className="aspect-[3/2] min-w-0">
            <FileDrop
              compact
              multiple
              accept={COMPANY_IMAGE_ACCEPT}
              maxSizeMb={5}
              disabled={disabled}
              title={m.employer_company_gallery_add()}
              className="size-full"
              onFiles={uploads.addGalleryFiles}
              onReject={(errors) => errors.forEach((error) => message.error(error))}
            />
          </li>
        )}
      </ul>
      <Lightbox images={viewable} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
    </Panel>
  )
}

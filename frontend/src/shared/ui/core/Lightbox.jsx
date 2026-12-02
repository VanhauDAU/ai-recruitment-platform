import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { IconButton } from './Button'
import './button.css'
import './media.css'

/**
 * Xem ảnh phóng to (thay Image preview của antd). `images`: `[{ src, alt }]`; `index` là ảnh
 * đang mở (null = đóng). Phím ←/→ chuyển ảnh, Escape đóng.
 */
export default function Lightbox({ images = [], index, onIndexChange, onClose }) {
  const open = index !== null && index !== undefined && Boolean(images[index])
  const image = open ? images[index] : null
  const go = (step) => onIndexChange?.((index + step + images.length) % images.length)
  return (
    <BaseDialog.Root open={open} onOpenChange={(next) => !next && onClose?.()}>
      <BaseDialog.Portal>
        <BaseDialog.Popup
          className="ds-lightbox"
          onKeyDown={(event) => {
            if (images.length < 2) return
            if (event.key === 'ArrowLeft') go(-1)
            if (event.key === 'ArrowRight') go(1)
          }}
        >
          <div className="ds-lightbox__bar">
            <BaseDialog.Title render={<span />}>
              {images.length > 1 ? m.ui_image_position({ index: index + 1, total: images.length }) : image?.alt}
            </BaseDialog.Title>
            <BaseDialog.Close render={<IconButton label={m.ui_close_dialog()} />}>
              <X aria-hidden />
            </BaseDialog.Close>
          </div>
          <div className="ds-lightbox__stage">
            {image && <img src={image.src} alt={image.alt || ''} className="ds-lightbox__image" />}
            {images.length > 1 && (
              <>
                <IconButton label={m.ui_previous()} variant="secondary" className="ds-lightbox__nav ds-lightbox__nav--prev" onClick={() => go(-1)}>
                  <ChevronLeft aria-hidden />
                </IconButton>
                <IconButton label={m.ui_next()} variant="secondary" className="ds-lightbox__nav ds-lightbox__nav--next" onClick={() => go(1)}>
                  <ChevronRight aria-hidden />
                </IconButton>
              </>
            )}
          </div>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

import { ZoomInIcon, ZoomOutIcon } from 'lucide-react'
import { useState } from 'react'
import Cropper from 'react-easy-crop'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Button, Dialog, Slider } from '@/shared/ui/core'

const MIN_ZOOM = 1
const MAX_ZOOM = 3

/** Hộp cắt ảnh khóa tỉ lệ: kéo để căn vị trí, cuộn hoặc thanh trượt để phóng to. */
export default function BannerImageCropper({ source, aspect, recommendedWidth, busy, onCancel, onConfirm }) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(MIN_ZOOM)
  const [area, setArea] = useState(null)
  const tooSmall = area && area.width < recommendedWidth

  return (
    <Dialog
      open={Boolean(source)}
      onClose={onCancel}
      dismissible={!busy}
      size="lg"
      title={m.admin_banner_crop_title()}
      footerStart={(
        <Button variant="ghost" onClick={() => { setCrop({ x: 0, y: 0 }); setZoom(MIN_ZOOM) }}>{m.admin_banner_crop_reset()}</Button>
      )}
      footer={(
        <>
          <Button disabled={busy} onClick={onCancel}>{m.admin_banner_crop_cancel()}</Button>
          <Button variant="primary" loading={busy} disabled={!area} onClick={() => onConfirm(area)}>{m.admin_banner_crop_confirm()}</Button>
        </>
      )}
    >
      <div className="relative h-64 overflow-hidden rounded-lg bg-fg sm:h-96">
        {source && (
          <Cropper
            image={source}
            crop={crop}
            zoom={zoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            aspect={aspect}
            showGrid
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        )}
      </div>
      <div className="mt-3 flex items-center gap-3 text-fg-subtle">
        <ZoomOutIcon aria-hidden className="size-4 shrink-0" />
        <Slider
          className="flex-1"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={setZoom}
          formatValue={(value) => `${Math.round(value * 100)}%`}
          aria-label={m.admin_banner_crop_zoom()}
        />
        <ZoomInIcon aria-hidden className="size-4 shrink-0" />
      </div>
      <p className={cx('mt-2 text-xs', tooSmall ? 'text-warning' : 'text-fg-subtle')}>
        {area && m.admin_banner_crop_size({ width: Math.round(area.width), height: Math.round(area.height) })}
        {tooSmall ? ` · ${m.admin_banner_crop_small({ width: recommendedWidth })}` : ''}
      </p>
    </Dialog>
  )
}

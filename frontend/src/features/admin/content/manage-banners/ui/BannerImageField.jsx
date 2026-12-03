import { Trash2Icon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { HOME_HERO_PLACEMENT, uploadAdminBannerImage } from '@/entities/content/banner'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { shrinkImage } from '@/shared/lib/shrink-image'
import { toast } from '@/shared/lib/toast'
import { Button, FileDrop } from '@/shared/ui/core'
import { cropFrame, cropToFile } from '../model/crop-image'
import BannerImageCropper from './BannerImageCropper'

// Mọi ảnh trình duyệt đọc được; GIF/AVIF/BMP được đổi sang WebP (server chỉ nhận
// JPEG/PNG/WebP). GIF động chỉ giữ khung đầu.
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp'
const SERVER_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
// Trùng trần cạnh server (BANNER_MAX_SIDE): ảnh lớn hơn được thu nhỏ và nén trên trình duyệt.
const MAX_SIDE = 2400

/**
 * Chọn ảnh -> cắt/căn theo khung của loại slide -> tải lên ngay. Control của ô `image_path` (đường
 * dẫn lưu trữ); URL xem trước ghi vào `image_preview`. `kind`/`placement` đọc lúc tải để khớp form.
 */
export default function BannerImageField({ onChange, hint }) {
  const { getValues, setValue } = useFormContext()
  const preview = useWatch({ name: 'image_preview' })
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState(null)

  useEffect(() => () => pending && URL.revokeObjectURL(pending.source), [pending])

  function currentTarget() {
    return { placement: getValues('placement') || HOME_HERO_PLACEMENT, kind: getValues('kind') || 'promo' }
  }

  function setImage(path, url) {
    onChange(path)
    setValue('image_preview', url)
  }

  async function upload(file, { compress = false } = {}) {
    setUploading(true)
    try {
      const ready = compress
        ? await shrinkImage(file, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE, quality: 0.9, force: !SERVER_TYPES.has(file.type) })
        : file
      const saved = await uploadAdminBannerImage(ready, currentTarget())
      setImage(saved.path, saved.url)
      setPending(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, m.admin_banner_upload_failed()))
    } finally {
      setUploading(false)
    }
  }

  function choose([file]) {
    const { placement, kind } = currentTarget()
    const frame = cropFrame(placement, kind)
    if (frame) {
      setPending({ source: URL.createObjectURL(file), name: file.name, frame })
    } else {
      upload(file, { compress: true })
    }
  }

  async function confirmCrop(area) {
    const cropped = await cropToFile(pending.source, area, { ...pending.frame, name: pending.name })
    await upload(cropped)
  }

  return (
    <div className="flex flex-col gap-2">
      {preview && <img src={preview} alt="" className="max-h-28 w-full rounded-lg border border-line bg-subtle object-contain" />}
      <div className="flex flex-wrap items-center gap-2">
        <FileDrop
          compact
          accept={ACCEPT}
          disabled={uploading}
          title={preview ? m.admin_banner_image_replace() : m.admin_banner_image_upload()}
          hint={hint}
          className="flex-1"
          onFiles={choose}
          onReject={() => toast.error(m.admin_banner_image_type())}
        />
        {preview && (
          <Button variant="ghost" size="sm" danger icon={<Trash2Icon aria-hidden />} onClick={() => setImage('', '')}>
            {m.admin_banner_image_remove()}
          </Button>
        )}
      </div>
      <BannerImageCropper
        key={pending?.source}
        source={pending?.source}
        aspect={pending ? pending.frame.aspect : 1}
        recommendedWidth={pending ? pending.frame.width : 0}
        busy={uploading}
        onCancel={() => setPending(null)}
        onConfirm={confirmCrop}
      />
    </div>
  )
}

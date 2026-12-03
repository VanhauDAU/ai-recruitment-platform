import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import {
  ANNOUNCEMENT_THEME_MODES,
  uploadAdminAnnouncementBackground,
} from '@/entities/content/announcement'
import { message } from '@/shared/lib/toast'
import { Button, ColorField, Field, FileDrop, FormField, Select, Spinner } from '@/shared/ui/core'
import {
  BG_FIT_OPTIONS,
  BG_OVERLAY_OPTIONS,
  BG_POSITION_OPTIONS,
  THEME_MODE_OPTIONS,
  THEME_PRESET_OPTIONS,
} from '../model/announcement-options'

const WIDE = 'sm:col-span-2'
const CUSTOM_COLORS = [
  ['color_accent', 'Accent / icon'],
  ['color_bg_from', 'Nền gradient (đầu)'],
  ['color_bg_to', 'Nền gradient (cuối)'],
  ['color_fg', 'Màu chữ'],
]
const BACKGROUND_FAILED = 'Không tải được ảnh nền. Kiểm tra JPEG/PNG/WebP, ≤1MB, cao ≤120px.'

function BackgroundUpload() {
  const { setValue } = useFormContext()
  const [uploading, setUploading] = useState(false)
  const [backgroundKey, backgroundUrl] = useWatch({ name: ['background_image', 'background_image_url'] })

  const upload = async ([file]) => {
    setUploading(true)
    try {
      const uploaded = await uploadAdminAnnouncementBackground(file)
      // Không đổi overlay đang chọn (kể cả "không phủ").
      setValue('background_image', uploaded.path, { shouldDirty: true })
      setValue('background_image_url', uploaded.url)
      message.success(`Đã tải ảnh nền ${uploaded.width}×${uploaded.height}.`)
    } catch {
      message.error(BACKGROUND_FAILED)
    } finally {
      setUploading(false)
    }
  }

  const clear = () => {
    setValue('background_image', '', { shouldDirty: true })
    setValue('background_image_url', '')
    setValue('background_overlay', 'none')
  }

  return (
    <Field className={WIDE} label="Ảnh nền dải (tuỳ chọn)" description="Khuyến nghị ~980×31, JPEG/PNG/WebP, ≤1 MB, cao ≤120 px. Height dải vẫn theo nội dung.">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <FileDrop
            compact
            className="min-w-0 flex-1"
            accept="image/jpeg,image/png,image/webp"
            maxSizeMb={1}
            disabled={uploading}
            title={backgroundKey ? 'Thay ảnh nền' : 'Tải ảnh nền'}
            onFiles={upload}
            onReject={() => message.error(BACKGROUND_FAILED)}
          />
          {uploading && <Spinner size={16} />}
          {backgroundKey && <Button size="sm" icon={<Trash2Icon aria-hidden />} onClick={clear}>Xóa ảnh</Button>}
        </div>
        {backgroundUrl && (
          <div className="h-10 w-full rounded-lg border border-line bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url("${backgroundUrl}")` }} />
        )}
      </div>
    </Field>
  )
}

/** Màu (theo loại / bảng có sẵn / tùy chỉnh) và ảnh nền của dải. */
export default function AnnouncementVisualFields() {
  const [themeMode, backgroundKey] = useWatch({ name: ['theme_mode', 'background_image'] })
  return (
    <>
      <FormField className={WIDE} name="theme_mode" label="Màu hiển thị" description="Kind = palette theo loại; Preset = bảng có sẵn; Custom = hex tùy chỉnh.">
        <Select options={THEME_MODE_OPTIONS} />
      </FormField>
      {themeMode === ANNOUNCEMENT_THEME_MODES.PRESET && (
        <FormField name="theme_preset" label="Bảng màu" rules={{ required: 'Chọn preset.' }}>
          <Select options={THEME_PRESET_OPTIONS} placeholder="Chọn preset" />
        </FormField>
      )}
      {themeMode === ANNOUNCEMENT_THEME_MODES.CUSTOM && CUSTOM_COLORS.map(([name, label]) => (
        <FormField key={name} name={name} label={label}>
          <ColorField placeholder="#0F766E" />
        </FormField>
      ))}
      <BackgroundUpload />
      {backgroundKey && (
        <>
          <FormField name="background_fit" label="Cách phủ ảnh"><Select options={BG_FIT_OPTIONS} /></FormField>
          <FormField name="background_position" label="Vị trí ảnh"><Select options={BG_POSITION_OPTIONS} /></FormField>
          <FormField name="background_overlay" label="Lớp phủ contrast" description="Có ảnh nên dùng phủ tối/sáng để chữ dễ đọc.">
            <Select options={BG_OVERLAY_OPTIONS} />
          </FormField>
        </>
      )}
    </>
  )
}

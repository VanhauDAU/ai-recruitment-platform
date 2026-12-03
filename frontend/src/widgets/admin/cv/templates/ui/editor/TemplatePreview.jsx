import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LoaderCircleIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FittedCvPreview } from '@/entities/cv/cv'
import { cvTemplateKeys, adminCvKeys, CV_EXPERIENCE_BANDS, DEFAULT_CV_EXPERIENCE_BAND, getCvPositionOptions, previewAdminTemplate } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Alert, Combobox, Segmented, Select } from '@/shared/ui/core'

const LOCALES = [{ value: 'vi-VN', label: m.admin_cv_locale_vi() }, { value: 'en-US', label: m.admin_cv_locale_en() }]
const BAND_OPTIONS = CV_EXPERIENCE_BANDS.map(({ value, label }) => ({ value, label }))
// Lựa chọn "CV trống": Combobox cần giá trị khác rỗng.
const BLANK = 'blank'

function ColorDots({ colors, value, onChange }) {
  return (
    <div className="flex items-center gap-1.5" role="radiogroup" aria-label={m.admin_cv_preview_color()}>
      {colors.map((item) => (
        <button
          key={item.public_id}
          type="button"
          role="radio"
          aria-checked={item.hex_code === value}
          title={item.name}
          onClick={() => onChange(item.hex_code)}
          className={cx('size-5 rounded-full border border-line-strong transition', item.hex_code === value ? 'ring-2 ring-fg ring-offset-1' : 'hover:scale-110')}
          style={{ background: item.hex_code }}
        />
      ))}
    </div>
  )
}

// Xem trước bản đang sửa với nội dung gợi ý của một vị trí — đúng thứ ứng viên
// nhận. Đổi màu chỉ thay màu chủ đạo phía client, không gọi lại API.
export default function TemplatePreview({ template, version }) {
  const [locale, setLocale] = useState('vi-VN')
  const [band, setBand] = useState(DEFAULT_CV_EXPERIENCE_BAND)
  const [position, setPosition] = useState(null)
  const [color, setColor] = useState(null)
  const positions = useQuery({ queryKey: cvTemplateKeys.positionOptions(locale), queryFn: () => getCvPositionOptions(locale), staleTime: 10 * 60_000 })
  // Chưa chọn: lấy vị trí đầu tiên để bản xem trước có nội dung thật.
  const positionId = position ?? positions.data?.[0]?.public_id ?? BLANK
  const payload = { version_id: version.id, locale, experience_band: band, ...(positionId !== BLANK ? { position_public_id: positionId } : {}) }
  const revision = { renderer: version.renderer_key, layout: version.default_layout_json, style: version.default_style_json, sections: version.sections }
  const preview = useQuery({
    queryKey: adminCvKeys.templatePreview(template.public_id, payload, revision),
    queryFn: () => previewAdminTemplate(template.public_id, payload),
    enabled: !positions.isLoading,
    placeholderData: keepPreviousData,
  })
  const defaultColor = template.colors.find((item) => item.is_default)?.hex_code
  const themeColor = template.colors.some((item) => item.hex_code === color) ? color : defaultColor
  const document = useMemo(() => {
    const base = preview.data?.document
    return base && themeColor ? { ...base, style_json: { ...base.style_json, theme_color: themeColor } } : base
  }, [preview.data, themeColor])
  const positionOptions = [{ value: BLANK, label: m.admin_cv_preview_blank() }, ...(positions.data || []).map((item) => ({ value: item.public_id, label: item.display_name }))]

  return (
    <section aria-label={m.admin_cv_preview_label()} className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid gap-2 border-b border-line p-3">
        <div className="flex flex-wrap gap-2">
          <Combobox
            aria-label={m.admin_cv_preview_position()}
            className="min-w-0 flex-[1_1_12rem]"
            loading={positions.isLoading}
            value={positionId}
            onChange={(next) => setPosition(next || null)}
            options={positionOptions}
          />
          <Select aria-label={m.admin_cv_preview_band()} className="flex-[0_1_9rem]" value={band} onChange={setBand} options={BAND_OPTIONS} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Segmented
            size="sm"
            aria-label={m.admin_cv_preview_locale()}
            value={locale}
            onChange={(next) => {
              setLocale(next)
              setPosition(null)
            }}
            options={LOCALES}
          />
          <ColorDots colors={template.colors} value={themeColor} onChange={setColor} />
          {preview.isFetching && (
            <span className="ml-auto flex items-center gap-1 text-xs text-fg-muted">
              <LoaderCircleIcon aria-hidden className="size-3.5 animate-spin" />
              {m.admin_cv_preview_updating()}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-3 bg-subtle p-3 sm:p-4 lg:max-h-[calc(var(--workspace-viewport,100dvh)-9rem)] lg:overflow-y-auto lg:[scrollbar-gutter:stable]">
        {preview.isError && <Alert tone="warning" title={getApiErrorMessage(preview.error, m.admin_cv_preview_failed())} />}
        {document
          ? <FittedCvPreview document={document} rendererKey={preview.data.renderer_key} updating={preview.isFetching} />
          : !preview.isError && <div className="mx-auto aspect-[210/297] w-full max-w-[794px] animate-pulse rounded bg-surface" />}
      </div>
    </section>
  )
}

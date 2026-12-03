import { CircleCheckIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { whiteContrastRatio } from '../model/setting-values'

function BrandPreview({ values, settingsByKey }) {
  const color = values.brand_primary_color
  const ratio = whiteContrastRatio(color)
  const low = ratio < 4.5
  const Icon = low ? TriangleAlertIcon : CircleCheckIcon
  const logo = values.brand_logo_url === settingsByKey.brand_logo_url?.value
    ? settingsByKey.brand_logo_url?.display_value
    : values.brand_logo_url
  return (
    <div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
        {logo ? <img src={logo} alt="" className="max-h-8 max-w-40 object-contain" /> : <strong>{values.site_name}</strong>}
        <span className="rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white" style={{ background: color }}>{m.admin_settings_preview_button()}</span>
      </div>
      <p className="mt-2 text-xs text-fg-subtle">{values.site_name} · {values.site_tagline}</p>
      {ratio && (
        <p className={cx('mt-1.5 flex items-center gap-1.5 text-xs', low ? 'text-warning' : 'text-success')}>
          <Icon aria-hidden className="size-3.5 flex-none" />
          {m.admin_settings_preview_contrast({ ratio: ratio.toLocaleString(getIntlLocale(), { maximumFractionDigits: 1 }) })}
          {' · '}
          {low ? m.admin_settings_preview_contrast_low() : m.admin_settings_preview_contrast_ok()}
        </p>
      )}
    </div>
  )
}

function SeoPreview({ values }) {
  return (
    <div className="grid gap-0.5">
      <p className="text-xs text-fg-subtle">{m.admin_settings_preview_seo()}</p>
      <p className="mt-1.5 text-xs text-fg-muted">{window.location.host}</p>
      <p className="truncate text-lg text-info">{values.seo_default_title}</p>
      <p className="line-clamp-2 text-[13px] leading-normal text-fg-muted">{values.seo_default_description}</p>
    </div>
  )
}

function CopyrightPreview({ values }) {
  const [year] = useState(() => new Date().getFullYear())
  const text = String(values.footer_copyright || '')
    .replaceAll('{year}', String(year))
    .replaceAll('{site_name}', values.site_name || '')
  return text ? <p className="text-xs text-fg-subtle">{m.admin_settings_preview_copyright({ text })}</p> : null
}

const PREVIEWS = { brand: BrandPreview, seo: SeoPreview, footer: CopyrightPreview }

/** Xem trước theo giá trị đang sửa (chưa lưu) cho nhóm có ý nghĩa trực quan. */
export default function SettingPreviews({ group, values, settingsByKey }) {
  const Preview = PREVIEWS[group]
  if (!Preview) return null
  return (
    <section aria-label={m.admin_settings_preview_title()} className="rounded-xl border border-dashed border-line bg-subtle px-4 py-3">
      <Preview values={values} settingsByKey={settingsByKey} />
    </section>
  )
}

import {
  BellIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  InfoIcon,
  LockIcon,
  MegaphoneIcon,
  MonitorIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  SparklesIcon,
  TabletIcon,
  TriangleAlertIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react'
import { useState } from 'react'
import {
  ANNOUNCEMENT_BG_FITS,
  ANNOUNCEMENT_BG_OVERLAYS,
  ANNOUNCEMENT_DISMISS_MODES,
  ANNOUNCEMENT_ICONS,
  applyOverlayTextContrast,
  normalizeAnnouncementUrl,
  resolveAnnouncementThemeTokens,
} from '@/entities/content/announcement'
import { cx } from '@/shared/lib/cx'
import { Segmented } from '@/shared/ui/core'
import { KIND_LABELS } from '../model/announcement-options'
import './announcement-preview.css'

// Cùng bộ icon và cách dựng nền với dải thật (widgets/common/announcement-strip); widget không
// được import widget khác nên bản xem trước giữ bản sao gọn của phần trình bày.
const ICONS = {
  [ANNOUNCEMENT_ICONS.ALERT_TRIANGLE]: TriangleAlertIcon,
  [ANNOUNCEMENT_ICONS.BELL]: BellIcon,
  [ANNOUNCEMENT_ICONS.CHECK_CIRCLE]: CircleCheckIcon,
  [ANNOUNCEMENT_ICONS.INFO]: InfoIcon,
  [ANNOUNCEMENT_ICONS.LOCK]: LockIcon,
  [ANNOUNCEMENT_ICONS.MEGAPHONE]: MegaphoneIcon,
  [ANNOUNCEMENT_ICONS.SHIELD]: ShieldCheckIcon,
  [ANNOUNCEMENT_ICONS.SPARKLES]: SparklesIcon,
  [ANNOUNCEMENT_ICONS.WRENCH]: WrenchIcon,
}
const OVERLAY_LAYERS = {
  [ANNOUNCEMENT_BG_OVERLAYS.LIGHT]: 'linear-gradient(90deg, rgb(255 255 255 / 78%), rgb(255 255 255 / 58%))',
  [ANNOUNCEMENT_BG_OVERLAYS.DARK]: 'linear-gradient(90deg, rgb(15 23 42 / 72%), rgb(15 23 42 / 58%))',
}
const DEVICES = [
  { value: 'desktop', label: 'Desktop', icon: <MonitorIcon aria-hidden /> },
  { value: 'tablet', label: 'Tablet', icon: <TabletIcon aria-hidden /> },
  { value: 'mobile', label: 'Mobile', icon: <SmartphoneIcon aria-hidden /> },
]
const LOCALES = [{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]

function localized(values, field, locale) {
  if (locale === 'en') return values?.[`${field}_en`]?.trim() || values?.[`${field}_vi`]
  return values?.[`${field}_vi`]
}

function stripStyle(values) {
  const baseTokens = resolveAnnouncementThemeTokens(values)
  const overlay = OVERLAY_LAYERS[values.background_overlay] ? values.background_overlay : ANNOUNCEMENT_BG_OVERLAYS.NONE
  const tokens = applyOverlayTextContrast(baseTokens, overlay)
  const style = {
    '--announcement-accent': tokens.accent,
    '--announcement-bg-from': baseTokens.bgFrom,
    '--announcement-bg-to': baseTokens.bgTo,
    '--announcement-fg': tokens.fg,
    '--announcement-preview-period': `${values.display_seconds || 6}s`,
  }
  if (tokens.badgeBg) {
    style['--announcement-badge-bg'] = tokens.badgeBg
    style['--announcement-badge-fg'] = tokens.badgeFg
    style['--announcement-badge-border'] = tokens.badgeBorder
  }
  const imageUrl = values.background_image_url
  if (imageUrl) {
    const overlayCss = OVERLAY_LAYERS[overlay]
    const repeatX = values.background_fit === ANNOUNCEMENT_BG_FITS.REPEAT_X
    // Thứ tự lớp: lớp phủ (nếu có) → ảnh → gradient nền.
    const stack = (overlayLayer, imageLayer, baseLayer) => [overlayCss && overlayLayer, imageLayer, baseLayer].filter(Boolean).join(', ')
    style.backgroundImage = stack(overlayCss, `url("${imageUrl}")`, `linear-gradient(100deg, ${baseTokens.bgFrom}, ${baseTokens.bgTo})`)
    style.backgroundSize = stack('cover', repeatX ? 'auto 100%' : values.background_fit || 'cover', 'cover')
    style.backgroundPosition = stack('center', values.background_position || 'center', 'center')
    style.backgroundRepeat = stack('no-repeat', repeatX ? 'repeat-x' : 'no-repeat', 'no-repeat')
  }
  return { style, overlay, hasImage: Boolean(imageUrl) }
}

/** Xem trước dải thông báo theo thiết bị và ngôn ngữ, dựng giống dải thật trên các cổng. */
export default function AnnouncementPreview({ values = {} }) {
  const [device, setDevice] = useState('desktop')
  const [locale, setLocale] = useState('vi')
  const message = localized(values, 'message', locale) || 'Nội dung thông báo sẽ xuất hiện tại đây.'
  const badge = localized(values, 'badge', locale)
  const ctaLabel = localized(values, 'cta_label', locale)
  const hasCta = Boolean(ctaLabel && normalizeAnnouncementUrl(values.cta_url))
  const animation = values.animation || 'slide'
  const displaySeconds = values.display_seconds || 6
  const visual = stripStyle(values)
  const Icon = ICONS[values.icon] || InfoIcon
  const dismissible = values.dismiss_mode && values.dismiss_mode !== ANNOUNCEMENT_DISMISS_MODES.LOCKED

  return (
    <section className="grid content-start gap-3 rounded-xl border border-line p-4" aria-label="Xem trước thông báo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented size="sm" aria-label="Thiết bị xem trước" value={device} onChange={setDevice} options={DEVICES} />
        <Segmented size="sm" aria-label="Ngôn ngữ xem trước" value={locale} onChange={setLocale} options={LOCALES} />
      </div>
      <div className="announcement-preview" data-device={device}>
        <div className="flex gap-1.5 bg-fg px-3 py-2" aria-hidden>
          {[0, 1, 2].map((dot) => <span key={dot} className="size-2 rounded-full bg-fg-subtle" />)}
        </div>
        <div
          className={cx(
            'announcement-preview__strip',
            visual.hasImage && 'announcement-preview__strip--has-bg',
            visual.overlay === ANNOUNCEMENT_BG_OVERLAYS.DARK && 'announcement-preview__strip--overlay-dark',
          )}
          style={visual.style}
        >
          <div className="announcement-preview__inner">
            <div className={`announcement-preview__content announcement-preview__content--${animation}`}>
              <span className="announcement-preview__icon"><Icon aria-hidden /></span>
              {badge && <span className="announcement-preview__badge">{badge}</span>}
              <span className="announcement-preview__message">{message}</span>
              {hasCta && <span className="announcement-preview__cta">{ctaLabel}<ChevronRightIcon aria-hidden /></span>}
            </div>
            {dismissible && <span className="announcement-preview__button" aria-hidden><XIcon /></span>}
          </div>
        </div>
        <div className="grid gap-2.5 p-6" aria-hidden>
          <div className="h-10 w-3/5 rounded-lg bg-line" />
          <div className="h-7 rounded-lg bg-line" />
          <div className="h-7 rounded-lg bg-line" />
        </div>
      </div>
      <p className="text-center text-xs text-fg-muted">
        {[KIND_LABELS[values.kind] || 'Thông tin', values.theme_mode || 'kind', visual.hasImage && 'có ảnh nền', animation, `${displaySeconds} giây`]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </section>
  )
}

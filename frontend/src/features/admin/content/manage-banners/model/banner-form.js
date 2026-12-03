import { EMPLOYER_DASHBOARD_PLACEMENT, HOME_HERO_PLACEMENT } from '@/entities/content/banner'
import { m } from '@/shared/config/i18n'

export const SCHEDULE_TAGS = {
  running: { tone: 'success', label: () => m.admin_banner_state_running() },
  scheduled: { tone: 'info', label: () => m.admin_banner_state_scheduled() },
  expired: { tone: 'neutral', label: () => m.admin_banner_state_expired() },
  off: { tone: 'neutral', label: () => m.admin_banner_state_off() },
}

export const bannerName = (banner) => banner.title || banner.company?.trade_name || banner.company?.company_name || '—'

export const PLACEMENT_LABELS = {
  home_hero: () => m.admin_banner_placement_home_hero(),
  employer_dashboard: () => m.admin_banner_placement_employer_dashboard(),
  job_list_inline: () => m.admin_banner_placement_job_list_inline(),
  job_empty: () => m.admin_banner_placement_job_empty(),
  job_detail_sidebar: () => m.admin_banner_placement_job_detail_sidebar(),
  blog_sidebar: () => m.admin_banner_placement_blog_sidebar(),
  blog_inline: () => m.admin_banner_placement_blog_inline(),
}

// Gợi ý dưới thanh chọn vị trí; vị trí không có ở đây dùng `admin_banner_placement_tip`.
export const PLACEMENT_TIPS = {
  home_hero: () => m.admin_banner_hero_tip(),
  employer_dashboard: () => m.admin_banner_employer_tip(),
}

const TEXT_FIELDS = ['eyebrow', 'title', 'subtitle', 'cta_label', 'cta_url', 'cta_secondary_label', 'cta_secondary_url']

const pad = (number) => String(number).padStart(2, '0')

/** ISO của server → "YYYY-MM-DDTHH:mm" theo giờ máy (giá trị ô ngày + giờ của form). */
export function toLocalDateTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Chuỗi ngày giờ không kèm múi giờ được hiểu là giờ máy, khớp với lúc người dùng chọn.
const toIso = (local) => (local ? new Date(local).toISOString() : null)

export function emptyBannerValues(placement) {
  return {
    placement,
    kind: placement === HOME_HERO_PLACEMENT || placement === EMPLOYER_DASHBOARD_PLACEMENT ? 'image' : 'promo',
    theme: 'green',
    is_active: true,
    image_path: '',
    image_preview: '',
    company: null,
    company_preview: null,
    starts_at: '',
    ends_at: '',
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, ''])),
  }
}

export function bannerFormValues(banner) {
  return {
    ...emptyBannerValues(banner.placement),
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, banner[field] || ''])),
    placement: banner.placement,
    kind: banner.kind,
    theme: banner.theme,
    is_active: banner.is_active,
    image_path: banner.image_path || '',
    image_preview: banner.image_url || '',
    company: banner.company?.public_id || null,
    company_preview: banner.company || null,
    starts_at: toLocalDateTime(banner.starts_at),
    ends_at: toLocalDateTime(banner.ends_at),
  }
}

export function bannerPayload(values) {
  return {
    placement: values.placement,
    kind: values.kind,
    theme: values.theme,
    is_active: values.is_active,
    image_url: values.image_path || '',
    company: values.company || null,
    starts_at: toIso(values.starts_at),
    ends_at: toIso(values.ends_at),
    ...Object.fromEntries(TEXT_FIELDS.map((field) => [field, (values[field] || '').trim()])),
  }
}

/** Banner giả lập từ giá trị form để xem trước bằng đúng component trang chủ. */
export function previewBanner(values) {
  return {
    id: 'preview',
    ...bannerPayload(values),
    image_url: values.image_preview || '',
    company: values.company ? values.company_preview : null,
  }
}

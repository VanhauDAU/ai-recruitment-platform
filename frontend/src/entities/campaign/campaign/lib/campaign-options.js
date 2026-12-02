import { m } from '@/shared/config/i18n'

export const CAMPAIGN_STATUS_LABELS = {
  draft: m.campaign_status_draft(),
  scheduled: m.campaign_status_scheduled(),
  active: m.campaign_status_active(),
  paused: m.campaign_status_paused(),
  completed: m.campaign_status_completed(),
  cancelled: m.campaign_status_cancelled(),
}

// Tone của design system (Badge/StatusDot).
export const CAMPAIGN_STATUS_TONES = {
  draft: 'neutral',
  scheduled: 'info',
  active: 'success',
  paused: 'warning',
  completed: 'brand',
  cancelled: 'danger',
}

// Attention filters (`scope`) of the list; counts come from `attention_counts`.
export const CAMPAIGN_ATTENTION_SCOPES = [
  { value: 'needs_review', label: m.campaign_scope_needs_review() },
  { value: 'expired_jobs', label: m.campaign_scope_expired_jobs() },
]

// Dải lọc trạng thái của danh sách; ``ended`` gộp hoàn tất và đã hủy.
export const CAMPAIGN_STATUS_TABS = [
  { value: '', label: m.campaign_status_all(), countKey: 'all' },
  { value: 'active', label: m.campaign_status_active(), countKey: 'active' },
  { value: 'paused', label: m.campaign_status_paused(), countKey: 'paused' },
  { value: 'scheduled', label: m.campaign_status_scheduled(), countKey: 'scheduled' },
  { value: 'draft', label: m.campaign_status_draft(), countKey: 'draft' },
  { value: 'ended', label: m.campaign_status_ended(), countKey: 'ended' },
]

// Sắp xếp theo tiêu đề cột của bảng ↔ giá trị `ordering` của API (chỉ có các chiều này).
const TABLE_TO_API_ORDERING = { name: 'name', created: 'oldest', '-created': 'newest' }
const API_TO_TABLE_ORDERING = { name: 'name', oldest: 'created', newest: '-created' }

/** `ordering` của API (trên URL) → `ordering` của DataTable; thứ tự mặc định là ''. */
export const campaignTableOrdering = (apiOrdering) => API_TO_TABLE_ORDERING[apiOrdering] || ''

/** `ordering` DataTable vừa chọn → giá trị API; chiều API không có (tên giảm dần) về mặc định. */
export const campaignApiOrdering = (tableOrdering) => TABLE_TO_API_ORDERING[tableOrdering] || ''

// Chiến dịch còn ở bước thiết lập: chỉnh mục tiêu, chọn tin rồi kích hoạt.
export const CAMPAIGN_SETUP_STATUSES = ['draft', 'scheduled']

export const CAMPAIGN_BUDGET_SOURCE_OPTIONS = [
  { value: 'company', label: m.campaign_budget_company() },
  { value: 'personal', label: m.campaign_budget_personal() },
]

export const CAMPAIGN_CHANNEL_KINDS = [
  { value: 'facebook_page', label: m.campaign_channel_facebook_page() },
  { value: 'facebook_group', label: m.campaign_channel_facebook_group() },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'zalo', label: 'Zalo' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'email', label: 'Email' },
  { value: 'website', label: m.campaign_channel_website() },
  { value: 'qr_offline', label: m.campaign_channel_qr_offline() },
  { value: 'other', label: m.campaign_channel_other() },
]

/** Số hồ sơ chưa xem của chiến dịch (API cũ trả `unviewed_application_count`). */
export const campaignUnviewedCount = (campaign) => Number(campaign.unviewed_count ?? campaign.unviewed_application_count) || 0

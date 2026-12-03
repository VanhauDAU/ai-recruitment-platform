export { VERIFICATION_QUERY_KEYS } from './verification-query'

/** Query param trên URL của danh sách ứng viên/nhà tuyển dụng (tên giữ nguyên vì menu link tới). */
export const LIST_KEYS = [
  'q',
  'status',
  'email_verified',
  'has_active_session',
  'company',
  'company_state',
  'verification_status',
  'next_action',
  'created_from',
  'created_to',
  'last_login_from',
  'last_login_to',
  'ordering',
]
export const ACCOUNT_QUERY_KEYS = [...LIST_KEYS, 'page', 'page_size']
export const DEFAULT_ORDERING = '-date_joined'
export const PAGE_SIZES = [20, 40, 60]

export function pageSizeFromQuery(searchParams) {
  const size = Number(searchParams.get('page_size'))
  return PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0]
}

/** Tham số API: bộ lọc trên URL + phạm vi; danh sách người dùng chỉ còn ứng viên. */
export function accountApiParams(scope, listParams, pageSize) {
  const { next_action: nextAction, ...rest } = listParams
  return {
    ...rest,
    scope,
    ...(scope === 'recruiters' && nextAction ? { next_action: nextAction } : {}),
    ...(scope === 'users' ? { role: 'candidate' } : {}),
    ...(pageSize !== PAGE_SIZES[0] ? { page_size: pageSize } : {}),
  }
}

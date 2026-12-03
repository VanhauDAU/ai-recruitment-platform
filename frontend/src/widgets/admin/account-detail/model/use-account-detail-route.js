import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'

/**
 * Điều hướng của trang chi tiết: đích và nhãn nút quay lại (về đúng danh sách đã mở, kể cả bộ lọc,
 * nếu trang trước gửi `state.origin`), và đưa URL về danh sách đúng vai trò của tài khoản.
 */
export function useAccountDetailRoute({ account, publicId, routeScope }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isRecruiterRoute = routeScope === 'recruiters'
  // Quản trị viên được quản lý ở Bảo mật & dữ liệu → Kiểm soát truy cập, không ở danh sách ứng viên.
  const isAdminAccount = account?.role === 'admin'
  const origin = location.state?.origin
  const safeOrigin = origin?.pathname?.startsWith(adminPath('/')) && !origin.pathname.includes(`/${publicId}`) ? origin : null
  const fallback = adminPath(isRecruiterRoute ? '/nha-tuyen-dung' : isAdminAccount ? '/bao-mat/kiem-soat-truy-cap' : '/tai-khoan')
  const back = safeOrigin ? `${safeOrigin.pathname}${safeOrigin.search || ''}` : fallback
  const backLabel = safeOrigin?.label || (
    isRecruiterRoute ? m.admin_account_list_recruiters_origin() : isAdminAccount ? m.admin_access_title() : m.admin_nav_candidates()
  )

  // Segment URL của danh sách tương ứng với vai trò.
  const canonicalScope = account?.role === 'employer' ? 'nha-tuyen-dung' : 'tai-khoan'
  const currentScope = isRecruiterRoute ? 'nha-tuyen-dung' : 'tai-khoan'
  const redirecting = Boolean(account) && canonicalScope !== currentScope

  useEffect(() => {
    if (!redirecting) return
    navigate(`${adminPath(`/${canonicalScope}/${publicId}`)}${location.search}`, { replace: true, state: location.state })
  }, [canonicalScope, location.search, location.state, navigate, publicId, redirecting])

  return { back, backLabel, redirecting }
}

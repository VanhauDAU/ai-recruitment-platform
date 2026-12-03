import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { changeLocale, m } from '@/shared/config/i18n'
import { adminPath, employerAppPath, getCurrentPortal } from '@/shared/config/portals'
import { getCurrentSessionUser, logoutAllDevices, logoutCurrentPortal } from '../api/session.api'
import { sessionKeys } from '../api/session.keys'
import SessionContext from './session-context'
import {
  clearAllPortalSessions,
  clearCurrentPortalSession,
  clearTokens,
  getAccessToken,
  subscribeToSessionExpired,
  subscribeToSessionLogout,
  subscribeToPermissionDenied,
} from '@/shared/api/token-store'
import { toast } from '@/shared/lib/toast'

const ADMIN_SESSION_REFRESH_INTERVAL_MS = 60_000
const PERMISSION_DENIED_COOLDOWN_MS = 5_000

function loginPathForCurrentPortal() {
  const portal = getCurrentPortal()
  if (portal === 'employer') return employerAppPath('/dang-nhap')
  if (portal === 'admin') return adminPath('/dang-nhap')
  return '/dang-nhap'
}

export default function SessionProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const lastRefreshAt = useRef(0)
  const permissionDeniedAt = useRef(0)
  // Khách vãng lai cũng gặp 401 khi lướt trang công khai; chỉ người ĐANG đăng
  // nhập mới bị đá về trang login.
  const loggedInRef = useRef(false)

  useEffect(() => {
    loggedInRef.current = Boolean(user)
  }, [user])

  const clearSessionState = useCallback(() => {
    setUser(null)
    // Cache server-state gắn với phiên cũ (saved jobs, CV...) phải bị bỏ.
    queryClient.clear()
  }, [queryClient])

  const clearCurrentSession = useCallback(() => {
    // Phiên hiện tại hỏng/hết hạn không được làm mất phiên hợp lệ ở portal khác.
    clearTokens()
    clearSessionState()
  }, [clearSessionState])

  // Đăng xuất mặc định chỉ ảnh hưởng CỔNG HIỆN TẠI (khớp mô hình token đã tách):
  // blacklist refresh token phía server trước, rồi mới xóa phiên cục bộ.
  const logout = useCallback(async () => {
    let serverRevokeUncertain = false
    try {
      await logoutCurrentPortal()
    } catch {
      // Mạng lỗi vẫn phải xóa phiên cục bộ để người dùng thoát được.
      serverRevokeUncertain = true
    }
    clearCurrentPortalSession()
    clearSessionState()
    navigate(loginPathForCurrentPortal(), {
      replace: true,
      state: serverRevokeUncertain
        ? { authWarning: m.session_logout_revoke_uncertain() }
        : undefined,
    })
  }, [clearSessionState, navigate])

  // Đăng xuất khỏi mọi thiết bị của cổng hiện tại (thu hồi toàn bộ refresh token).
  const logoutAllDevicesForPortal = useCallback(async () => {
    try {
      await logoutAllDevices()
    } catch {
      // Bỏ qua lỗi mạng: vẫn xóa phiên cục bộ bên dưới.
    }
    clearCurrentPortalSession()
    clearSessionState()
    navigate(loginPathForCurrentPortal(), { replace: true })
  }, [clearSessionState, navigate])

  // Đăng xuất khỏi TẤT CẢ cổng trên thiết bị này (hành động toàn cục, chủ động).
  const logoutAllPortalsOnThisBrowser = useCallback(async () => {
    await Promise.allSettled(['main', 'employer', 'admin'].map((portal) => logoutCurrentPortal(portal)))
    clearAllPortalSessions()
    clearSessionState()
    navigate(loginPathForCurrentPortal(), { replace: true })
  }, [clearSessionState, navigate])

  // Strict Mode/gọi chồng nhau dùng chung một request: refresh token xoay vòng chỉ dùng được một lần.
  const refreshSession = useCallback(() => queryClient.fetchQuery({
    queryKey: sessionKeys.current(getAccessToken()),
    queryFn: getCurrentSessionUser,
    staleTime: 0,
    gcTime: 0,
  }).then(
    (currentUser) => {
      setUser(currentUser)
      lastRefreshAt.current = Date.now()
      return currentUser
    },
    (error) => {
      clearCurrentSession()
      throw error
    },
  ), [clearCurrentSession, queryClient])

  // Mọi state chỉ đổi khi có phản hồi (trong callback của promise), nên gọi thẳng từ effect được.
  const restoreSession = useCallback(() => refreshSession()
    .catch(() => {
      clearCurrentSession()
      return null
    })
    .finally(() => setLoading(false)), [clearCurrentSession, refreshSession])

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  // Ngôn ngữ lưu theo tài khoản thắng lựa chọn trên thiết bị: đăng nhập ở máy
  // mới vẫn đúng ngôn ngữ. Trùng ngôn ngữ hiện tại thì changeLocale bỏ qua.
  const preferredLanguage = user?.preferred_language
  useEffect(() => {
    if (preferredLanguage) changeLocale(preferredLanguage)
  }, [preferredLanguage])

  useEffect(
    () => subscribeToSessionLogout(clearSessionState),
    [clearSessionState],
  )

  // Refresh hỏng giữa chừng: dọn state và đưa về trang đăng nhập của cổng hiện
  // tại. Không có nhánh này thì guard vẫn thấy isAuthenticated=true và giữ người
  // dùng ở lại workspace trong khi mọi request đều 401. Các request 401 song
  // song cùng báo trong một lượt, trước khi effect theo `user` kịp hạ cờ, nên
  // phải hạ cờ ngay tại đây để chỉ lần đầu hiện toast.
  useEffect(() => subscribeToSessionExpired(() => {
    if (!loggedInRef.current) return
    loggedInRef.current = false
    clearSessionState()
    toast.warning(m.session_expired())
    navigate(loginPathForCurrentPortal(), { replace: true })
  }), [clearSessionState, navigate])

  useEffect(() => subscribeToPermissionDenied(() => {
    const now = Date.now()
    if (
      getCurrentPortal() !== 'admin'
      || now - permissionDeniedAt.current < PERMISSION_DENIED_COOLDOWN_MS
    ) return
    permissionDeniedAt.current = now
    toast.warning(m.session_permission_changed())
    refreshSession().catch(() => {})
  }), [refreshSession])

  useEffect(() => {
    if (getCurrentPortal() !== 'admin') return undefined

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshSession().catch(() => {})
    }, ADMIN_SESSION_REFRESH_INTERVAL_MS)

    return () => window.clearInterval(intervalId)
  }, [refreshSession])

  useEffect(() => {
    function refreshVisibleAdminSession() {
      if (
        document.visibilityState !== 'visible'
        || getCurrentPortal() !== 'admin'
        || Date.now() - lastRefreshAt.current <= ADMIN_SESSION_REFRESH_INTERVAL_MS
      ) return
      refreshSession().catch(() => {})
    }
    document.addEventListener('visibilitychange', refreshVisibleAdminSession)
    return () => document.removeEventListener(
      'visibilitychange',
      refreshVisibleAdminSession,
    )
  }, [refreshSession])

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      logout,
      logoutAllDevices: logoutAllDevicesForPortal,
      logoutAllPortalsOnThisBrowser,
      refreshSession,
      restoreSession,
      setCurrentUser: setUser,
      clearCurrentSession,
    }),
    [
      user,
      loading,
      logout,
      logoutAllDevicesForPortal,
      logoutAllPortalsOnThisBrowser,
      refreshSession,
      restoreSession,
      clearCurrentSession,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { changeLocale, m } from '@/shared/config/i18n'
import { adminPath, employerAppPath, getCurrentPortal } from '@/shared/config/portals'
import { getCurrentSessionUser, logoutAllDevices, logoutCurrentPortal, updateMessageSoundPreferences } from '../api/session.api'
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
  const loggedInRef = useRef(false)
  const soundChannel = useRef(null)
  const accountId = user?.public_id

  const applyMessageSoundPreferences = useCallback((account, changes) => {
    setUser((current) => current?.public_id === account ? { ...current, ...changes } : current)
  }, [])

  useEffect(() => {
    if (!accountId || typeof BroadcastChannel === 'undefined') return undefined
    const channel = new BroadcastChannel(`procv:message-sound:${accountId}`)
    soundChannel.current = channel
    channel.onmessage = ({ data }) => applyMessageSoundPreferences(accountId, data)
    return () => {
      soundChannel.current = null
      channel.close()
    }
  }, [accountId, applyMessageSoundPreferences])

  const saveMessageSoundPreferences = useCallback(async (changes) => {
    const channel = soundChannel.current
    const updated = await updateMessageSoundPreferences(changes)
    if (updated.public_id !== accountId) return
    const saved = Object.fromEntries(Object.keys(changes).map((key) => [key, updated[key]]))
    applyMessageSoundPreferences(accountId, saved)
    if (channel === soundChannel.current) channel?.postMessage(saved)
  }, [accountId, applyMessageSoundPreferences])

  useEffect(() => {
    loggedInRef.current = Boolean(user)
  }, [user])

  const clearSessionState = useCallback(() => {
    setUser(null)
    queryClient.clear()
  }, [queryClient])

  const clearCurrentSession = useCallback(() => {
    clearTokens()
    clearSessionState()
  }, [clearSessionState])

  const logout = useCallback(async () => {
    let serverRevokeUncertain = false
    try {
      await logoutCurrentPortal()
    } catch {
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

  const logoutAllDevicesForPortal = useCallback(async () => {
    try {
      await logoutAllDevices()
    } catch {
    }
    clearCurrentPortalSession()
    clearSessionState()
    navigate(loginPathForCurrentPortal(), { replace: true })
  }, [clearSessionState, navigate])

  const logoutAllPortalsOnThisBrowser = useCallback(async () => {
    await Promise.allSettled(['main', 'employer', 'admin'].map((portal) => logoutCurrentPortal(portal)))
    clearAllPortalSessions()
    clearSessionState()
    navigate(loginPathForCurrentPortal(), { replace: true })
  }, [clearSessionState, navigate])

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

  const restoreSession = useCallback(() => refreshSession()
    .catch(() => {
      clearCurrentSession()
      return null
    })
    .finally(() => setLoading(false)), [clearCurrentSession, refreshSession])

  useEffect(() => {
    restoreSession()
  }, [restoreSession])

  const preferredLanguage = user?.preferred_language
  useEffect(() => {
    if (preferredLanguage) changeLocale(preferredLanguage)
  }, [preferredLanguage])

  useEffect(
    () => subscribeToSessionLogout(clearSessionState),
    [clearSessionState],
  )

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
      saveMessageSoundPreferences,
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
      saveMessageSoundPreferences,
      clearCurrentSession,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

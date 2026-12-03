import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet } from 'react-router'
import {
  canAccessAdminRoute,
  createAdminAccess,
  useAdminAccess,
} from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { adminPath } from '@/shared/config/portals'
import PageLoading from '@/shared/ui/PageLoading'

export default function PermissionGuard({ route, children }) {
  const { user, refreshSession } = useSession()
  const adminAccess = useAdminAccess(user)
  const attemptedRefresh = useRef(false)
  const allowed = canAccessAdminRoute(route, adminAccess)
  // Quyền trong phiên có thể đã cũ: thiếu quyền thì làm mới phiên một lần rồi mới quyết định.
  const [refreshedDecision, setRefreshedDecision] = useState(null)
  const decision = allowed ? 'allow' : refreshedDecision || 'checking'

  useEffect(() => {
    if (allowed || attemptedRefresh.current) return
    attemptedRefresh.current = true
    refreshSession()
      .then((currentUser) => {
        setRefreshedDecision(
          canAccessAdminRoute(route, createAdminAccess(currentUser))
            ? 'allow'
            : 'deny',
        )
      })
      .catch(() => setRefreshedDecision('deny'))
  }, [allowed, refreshSession, route])

  if (decision === 'checking') return <PageLoading />
  if (decision === 'deny') {
    return <Navigate to={adminPath('/khong-co-quyen')} replace />
  }
  return children || <Outlet />
}

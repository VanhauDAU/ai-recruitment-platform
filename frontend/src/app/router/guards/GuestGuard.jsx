import { Navigate, Outlet } from 'react-router'
import { getAuthDestination } from '@/features/common/account/auth'
import { useSession } from '@/entities/account/session'
import PageLoading from '@/shared/ui/PageLoading'
import { resolveAdminDestination } from '../admin/admin-destination'

export default function GuestGuard({ allowedRoles, children }) {
  const { loading, isAuthenticated, user } = useSession()

  if (loading) return <PageLoading />

  const isAuthenticatedForPortal = isAuthenticated
    && (!allowedRoles || allowedRoles.includes(user?.role))

  if (isAuthenticatedForPortal) {
    const destination = user?.role === 'admin'
      ? resolveAdminDestination(user)
      : getAuthDestination({ user })
    return <Navigate to={destination} replace />
  }

  return children || <Outlet />
}

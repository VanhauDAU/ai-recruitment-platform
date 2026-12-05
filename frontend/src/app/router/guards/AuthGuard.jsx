import { Navigate, Outlet, useLocation } from 'react-router'
import { withReturnUrl } from '@/shared/lib/return-url'
import { useSession } from '@/entities/account/session'
import PageLoading from '@/shared/ui/PageLoading'

export default function AuthGuard({ loginPath = '/dang-nhap', children }) {
  const { loading, isAuthenticated } = useSession()
  const location = useLocation()

  if (loading) return <PageLoading />
  if (!isAuthenticated) {
    const returnUrl = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to={withReturnUrl(loginPath, returnUrl)} replace />
  }

  return children || <Outlet />
}

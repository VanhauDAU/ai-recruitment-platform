import { Navigate, Outlet } from 'react-router'
import { getAuthDestination } from '@/features/common/account/auth'
import { useSession } from '@/entities/account/session'

export default function EmployerOnboardingGuard({ children }) {
  const { user } = useSession()

  if (user?.employer_onboarding_required) {
    return <Navigate to={getAuthDestination({ user, returnUrl: '' })} replace />
  }

  return children || <Outlet />
}

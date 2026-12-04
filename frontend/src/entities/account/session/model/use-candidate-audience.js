import { useSession } from './use-session'

export function useCandidateAudience() {
  const { isAuthenticated, loading, user } = useSession()
  if (loading) return null
  if (!isAuthenticated) return 'guest'
  return user?.role === 'candidate' ? 'candidate' : null
}

import {
  EMPLOYER_ACCOUNT_VERIFY_URL,
  EMPLOYER_COMPLETE_PROFILE_URL,
  EMPLOYER_VERIFY_URL,
  HOME_BY_ROLE,
} from '@/shared/config/portals'
import { resolveEmployerSessionWorkspaceReady } from '@/entities/account/employer-profile'

export function getAuthDestination({ user, returnUrl }) {
  if (user?.role === 'candidate' && !user.job_preferences_configured) return '/hoan-thien-ho-so'
  if (user?.role === 'employer') {
    if (user.employer_onboarding_required) {
      const destinations = {
        registration: EMPLOYER_COMPLETE_PROFILE_URL,
        email_verification: EMPLOYER_ACCOUNT_VERIFY_URL,
      }
      return destinations[user.employer_onboarding_step] || EMPLOYER_ACCOUNT_VERIFY_URL
    }
    if (resolveEmployerSessionWorkspaceReady(user)) {
      return returnUrl || HOME_BY_ROLE.employer
    }
    return EMPLOYER_VERIFY_URL
  }
  if (returnUrl) return returnUrl
  return HOME_BY_ROLE[user?.role] || '/'
}

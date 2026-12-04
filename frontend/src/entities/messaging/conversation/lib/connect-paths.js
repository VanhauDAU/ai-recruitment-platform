import { employerAppPath } from '@/shared/config/portals'

export const CANDIDATE_CONNECT_PATH = '/procv-connect'
const EMPLOYER_CONNECT_SEGMENT = '/procv-connect'

export function connectPath(portal, conversationId = '') {
  const suffix = conversationId ? `/${encodeURIComponent(conversationId)}` : ''
  return portal === 'employer'
    ? employerAppPath(`${EMPLOYER_CONNECT_SEGMENT}${suffix}`)
    : `${CANDIDATE_CONNECT_PATH}${suffix}`
}

export function portalRole(portal) {
  return portal === 'employer' ? 'recruiter' : 'candidate'
}

export const EMPLOYER_CONNECT_WINDOW = 'procv-connect'

export function connectTarget(portal) {
  return portal === 'employer' && window.name !== EMPLOYER_CONNECT_WINDOW ? EMPLOYER_CONNECT_WINDOW : undefined
}

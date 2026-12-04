import { employerAppPath } from '@/shared/config/portals'

export const CANDIDATE_CONNECT_PATH = '/procv-connect'
const EMPLOYER_CONNECT_SEGMENT = '/procv-connect'

/** Inbox route of a portal, optionally opened on one conversation. */
export function connectPath(portal, conversationId = '') {
  const suffix = conversationId ? `/${encodeURIComponent(conversationId)}` : ''
  return portal === 'employer'
    ? employerAppPath(`${EMPLOYER_CONNECT_SEGMENT}${suffix}`)
    : `${CANDIDATE_CONNECT_PATH}${suffix}`
}

/** Role of the signed-in side in a portal's conversations (`my_role`, `sender_role`). */
export function portalRole(portal) {
  return portal === 'employer' ? 'recruiter' : 'candidate'
}

/** Tên tab riêng của ProCV Connect NTD: mọi lối vào mở cùng một tab toàn màn hình. */
export const EMPLOYER_CONNECT_WINDOW = 'procv-connect'

/** `target` của link mở hộp thư: NTD sang tab Connect riêng, trừ khi đang ở chính tab đó. */
export function connectTarget(portal) {
  return portal === 'employer' && window.name !== EMPLOYER_CONNECT_WINDOW ? EMPLOYER_CONNECT_WINDOW : undefined
}

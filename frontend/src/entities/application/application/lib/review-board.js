import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'

/** Phiếu đã có so với phiếu còn chờ (link email còn hiệu lực chưa chấm), ADR-0045. */
export function reviewBoardProgress(board) {
  if (!board) return { done: 0, total: 0 }
  const done = (board.results || []).length
  const waiting = (board.links || []).filter((link) => link.status === 'active' && !link.has_review).length
  return { done, total: done + waiting }
}

export async function copyReviewLink(url) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success(m.employer_workspace_share_copied())
  } catch {
    toast.error(m.employer_workspace_share_copy_failed())
  }
}

const HOUR = 3_600_000

export function reviewLinkExpiry(expiresAt, now = Date.now()) {
  const left = expiresAt ? new Date(expiresAt).getTime() - now : 0
  if (!(left > 0)) return null
  const days = Math.floor(left / (24 * HOUR))
  const hours = Math.floor(left / HOUR)
  const text = days ? m.review_link_left_days({ count: days })
    : hours ? m.review_link_left_hours({ count: hours })
      : m.review_link_left_minutes()
  return { text, soon: !days }
}

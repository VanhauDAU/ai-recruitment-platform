import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'

/** `{ done, total }`: thành viên và link còn mở hoặc đã có phiếu (vòng hay Sàng lọc). */
export function reviewBoardProgress(board) {
  if (!board) return { done: 0, total: 0 }
  const links = (board.links || []).filter((link) => link.status === 'active' || link.has_review)
  const members = board.members || []
  const done = members.filter((member) => member.reviewed).length + links.filter((link) => link.has_review).length
  return { done, total: members.length + links.length }
}

export async function copyReviewLink(url) {
  try {
    await navigator.clipboard.writeText(url)
    toast.success(m.employer_workspace_share_copied())
  } catch {
    toast.error(m.employer_workspace_share_copy_failed())
  }
}

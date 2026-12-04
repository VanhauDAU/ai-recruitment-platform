/** Số người chưa chấm một vòng: thành viên chưa gửi phiếu và link còn mở chưa có phiếu. */
export function pendingReviewers(board) {
  if (!board) return 0
  const members = board.members.filter((member) => !member.reviewed).length
  const links = board.links.filter((link) => link.status === 'active' && !link.has_review).length
  return members + links
}

/** `{ done, total }` của một vòng: thành viên và link còn mở hoặc đã có phiếu. */
export function reviewProgress(board) {
  if (!board) return { done: 0, total: 0 }
  const links = board.links.filter((link) => link.status === 'active' || link.has_review)
  const total = board.members.length + links.length
  return { done: total - pendingReviewers(board), total }
}

/** Số người chưa chấm một vòng: thành viên chưa gửi phiếu và link còn mở chưa có phiếu. */
export function pendingReviewers(board) {
  if (!board) return 0
  const members = board.members.filter((member) => !member.reviewed).length
  const links = board.links.filter((link) => link.status === 'active' && !link.has_review).length
  return members + links
}

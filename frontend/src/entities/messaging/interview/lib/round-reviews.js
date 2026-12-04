export function pendingReviewers(board) {
  if (!board) return 0
  const members = board.members.filter((member) => !member.reviewed).length
  const links = board.links.filter((link) => link.status === 'active' && !link.has_review).length
  return members + links
}

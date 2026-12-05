export function pendingReviewers(board) {
  if (!board) return 0
  return board.links.filter((link) => link.status === 'active' && !link.has_review).length
}

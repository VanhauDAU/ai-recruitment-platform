export const conversationKeys = {
  all: (portal) => ['conversations', portal],
  lists: (portal) => ['conversations', portal, 'list'],
  list: (portal, q = '', unread = false, label = '') => ['conversations', portal, 'list', q, unread, label],
  labels: (portal) => ['conversations', portal, 'labels'],
  unread: (portal) => ['conversations', portal, 'unread'],
  detail: (portal, publicId) => ['conversations', portal, 'detail', publicId],
  messages: (portal, publicId) => ['conversation-messages', portal, publicId],
  appliedJobs: () => ['conversations', 'candidate', 'applied-jobs'],
  shareableCvs: () => ['conversations', 'candidate', 'shareable-cvs'],
  shareableJobs: () => ['conversations', 'employer', 'shareable-jobs'],
}

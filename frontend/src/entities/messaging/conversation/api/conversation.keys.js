export const conversationKeys = {
  all: (portal) => ['conversations', portal],
  lists: (portal) => ['conversations', portal, 'list'],
  list: (portal, q = '', unread = false) => ['conversations', portal, 'list', q, unread],
  unread: (portal) => ['conversations', portal, 'unread'],
  detail: (portal, publicId) => ['conversations', portal, 'detail', publicId],
  messages: (portal, publicId) => ['conversation-messages', portal, publicId],
  appliedJobs: () => ['conversations', 'candidate', 'applied-jobs'],
  shareableCvs: () => ['conversations', 'candidate', 'shareable-cvs'],
  shareableJobs: () => ['conversations', 'employer', 'shareable-jobs'],
}

export const conversationKeys = {
  all: (portal) => ['conversations', portal],
  lists: (portal) => ['conversations', portal, 'list'],
  list: (portal, q = '', unread = false, label = '') => ['conversations', portal, 'list', q, unread, label],
  labels: (portal) => ['conversations', portal, 'labels'],
  unread: (portal) => ['conversations', portal, 'unread'],
  detail: (portal, publicId) => ['conversations', portal, 'detail', publicId],
  messages: (portal, publicId) => ['conversation-messages', portal, publicId],
  mediaAll: (portal, publicId) => ['conversation-media', portal, publicId],
  media: (portal, publicId, tab) => ['conversation-media', portal, publicId, tab],
  appliedJobs: () => ['conversations', 'candidate', 'applied-jobs'],
  shareableCvs: () => ['conversations', 'candidate', 'shareable-cvs'],
  shareableJobs: () => ['conversations', 'employer', 'shareable-jobs'],
}

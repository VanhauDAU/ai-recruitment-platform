const root = ['admin-accounts']
const invitationsRoot = [...root, 'invitations']

export const adminAccountKeys = {
  all: root,
  summaries: [...root, 'summary'],
  summary: (params = {}) => [...root, 'summary', params],
  lists: [...root, 'list'],
  list: (params = {}) => [...root, 'list', params],
  detail: (publicId) => [...root, 'detail', publicId],
  profile: (publicId, reveal = false) => [...root, 'profile', publicId, { reveal }],
  resource: (publicId, resource, page = 1) => [
    ...root,
    'resource',
    publicId,
    resource,
    page,
  ],
  sessions: (publicId) => [...root, 'sessions', publicId],
  activity: (publicId, { category = '', limit = 0 } = {}) => [
    ...root,
    'activity',
    publicId,
    { category, limit },
  ],
  allInvitations: invitationsRoot,
  invitations: (params = {}) => [...invitationsRoot, params],
  invitationValidation: (token) => [...root, 'invitation-validation', token],
}

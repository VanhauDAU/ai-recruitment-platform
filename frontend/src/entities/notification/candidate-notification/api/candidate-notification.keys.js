export const candidateNotificationKeys = {
  all: ['candidate-notifications'],
  list: (page, scope = 'all') => ['candidate-notifications', 'list', scope, page],
  unread: (scope = 'all') => ['candidate-notifications', 'unread', scope],
}

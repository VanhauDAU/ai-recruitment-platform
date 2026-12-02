const root = ['security-alerts']

export const securityAlertKeys = {
  all: root,
  lists: [...root, 'list'],
  list: (params = {}) => [...root, 'list', params],
  detail: (id) => [...root, 'detail', String(id)],
  summary: [...root, 'summary'],
  ipRules: [...root, 'ip-rules'],
}

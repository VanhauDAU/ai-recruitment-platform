const root = ['security-alerts']

export const securityAlertKeys = {
  all: root,
  lists: [...root, 'list'],
  list: (params = {}) => [...root, 'list', params],
  detail: (id) => [...root, 'detail', String(id)],
  summary: [...root, 'summary'],
  ipRules: [...root, 'ip-rules'],
  sessions: [...root, 'sessions'],
  overview: [...root, 'overview'],
  piiAccess: (params = {}) => [...root, 'pii-access', params],
  sessionList: (params = {}) => [...root, 'sessions', 'list', params],
  sessionSummary: [...root, 'sessions', 'summary'],
  // Gốc riêng: ma trận quyền tĩnh, không làm mới theo sự kiện cảnh báo (`all`).
  permissionMatrix: ['permission-matrix'],
}

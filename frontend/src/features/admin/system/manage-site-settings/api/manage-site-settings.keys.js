const root = ['admin', 'settings']

export const adminSettingsKeys = {
  all: root,
  groups: [...root, 'groups'],
  systemParameters: [...root, 'system-parameters'],
  history: (key) => [...root, 'history', key],
}

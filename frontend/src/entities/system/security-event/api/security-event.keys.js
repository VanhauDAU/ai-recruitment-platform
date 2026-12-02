const root = ['security-events']

export const securityEventKeys = {
  all: root,
  list: (params = {}) => [...root, 'list', params],
}

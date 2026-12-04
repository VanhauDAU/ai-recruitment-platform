export const sessionKeys = {
  all: ['session'],
  current: (accessToken) => ['session', 'current', accessToken || 'anonymous'],
}

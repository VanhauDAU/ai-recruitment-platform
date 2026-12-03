// Khóa theo access token hiện có: mỗi token (hoặc khách chưa có token) một lần tải `me`.
export const sessionKeys = {
  all: ['session'],
  current: (accessToken) => ['session', 'current', accessToken || 'anonymous'],
}

// Phiên đăng nhập của tài khoản hiện tại: danh sách còn hiệu lực ở gốc, nhật ký bên dưới,
// nên thu hồi phiên (invalidate `all`) làm mới cả hai.
const root = ['auth-sessions']

export const sessionManagementKeys = {
  all: root,
  active: root,
  history: [...root, 'history'],
}

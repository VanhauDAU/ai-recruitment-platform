// Yêu cầu của chủ thể dữ liệu (Luật 91/2025/QH15): người dùng gửi ở /shared,
// quản trị viên xử lý ở /admin.
export const dataRequestKeys = {
  mine: ['privacy-requests', 'mine'],
  adminLists: ['privacy-requests', 'admin', 'list'],
  adminList: (params) => ['privacy-requests', 'admin', 'list', params],
  adminSummary: ['privacy-requests', 'admin', 'summary'],
  adminDetails: ['privacy-requests', 'admin', 'detail'],
  adminDetail: (publicId) => ['privacy-requests', 'admin', 'detail', publicId],
}

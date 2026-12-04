export const dataRequestKeys = {
  mine: ['privacy-requests', 'mine'],
  adminLists: ['privacy-requests', 'admin', 'list'],
  adminList: (params) => ['privacy-requests', 'admin', 'list', params],
  adminSummary: ['privacy-requests', 'admin', 'summary'],
  adminDetails: ['privacy-requests', 'admin', 'detail'],
  adminDetail: (publicId) => ['privacy-requests', 'admin', 'detail', publicId],
}

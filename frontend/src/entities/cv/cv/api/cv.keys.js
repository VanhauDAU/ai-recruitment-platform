// Khóa query của CV ứng viên. Mỗi màn hình giữ cache "CV của tôi" riêng nhưng chung
// tiền tố `mine`, nên một lần invalidate (đổi quyền NTD tìm thấy, tải CV mới…) làm mới tất cả.
const root = ['cv']
const mine = ['my-cvs']

export const cvKeys = {
  all: root,
  mine,
  mineFor: (candidateId) => [...mine, candidateId],
  mineLibrary: () => [...mine, 'library'],
  mineUploadLimit: () => [...mine, 'upload-limit'],
  ownerView: (publicId) => [...root, 'owner-view', publicId],
  extractedProfile: (publicId) => [...root, 'extracted-profile', publicId],
  sourceFile: (publicId) => [...root, 'source-file', publicId],
  sharedSourceFile: (shareToken) => [...root, 'shared-source-file', shareToken],
  detail: (publicId) => [...root, 'detail', publicId],
  version: (publicId, versionPublicId) => [...root, 'version', publicId, versionPublicId],
}

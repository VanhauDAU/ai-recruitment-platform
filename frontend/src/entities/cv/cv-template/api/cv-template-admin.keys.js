// Khóa query của khu quản trị mẫu CV (mẫu, vị trí, nội dung mẫu, thư viện, CV người dùng).
// Tiền tố là hằng để invalidate cả nhóm; khóa lá là hàm nhận tham số.
const templates = ['admin-cv-templates']
const positions = ['admin-cv-positions']
const positionPreviews = ['admin-cv-position-preview']
const samples = ['admin-cv-samples']
const coverage = ['admin-cv-coverage']
const userCvs = ['admin-user-cvs']

export const adminCvKeys = {
  templates,
  template: (publicId) => ['admin-cv-template', publicId],
  templateSave: (publicId) => ['admin-cv-template-save', publicId],
  templatePreview: (publicId, payload, revision) => ['admin-cv-template-preview', publicId, payload, revision],
  checklists: (publicId) => ['admin-cv-checklist', publicId],
  checklist: (publicId, versionId) => ['admin-cv-checklist', publicId, versionId],
  testPdf: (token) => ['admin-cv-test-pdf', token],
  positions,
  position: (publicId) => ['admin-cv-position', publicId],
  positionPreviews,
  positionPreview: (publicId, band, locale, templatePublicId) => [...positionPreviews, publicId, band, locale, templatePublicId],
  positionFields: (positionPublicId) => ['admin-cv-position-fields', positionPublicId],
  coverage,
  samples,
  samplesInReview: () => [...samples, 'in_review'],
  positionSamples: (positionPublicId) => [...samples, 'position', positionPublicId],
  generationEstimate: (count) => ['admin-cv-generation-estimate', count],
  generations: (batchId) => ['admin-cv-generations', batchId],
  overview: () => ['admin-cv-overview'],
  library: (kind) => ['admin-cv-library', kind],
  userCvs,
  userCvList: (params) => [...userCvs, params],
}

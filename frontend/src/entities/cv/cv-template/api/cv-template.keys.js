// Khóa query của catalogue mẫu CV công khai (trang mẫu, header, trang chủ, tạo CV).
const lists = ['cv-templates']

export const cvTemplateKeys = {
  categories: () => ['cv-categories'],
  lists,
  list: (locale, filter) => [...lists, locale, filter],
  /** Danh sách gọn cho một khối giới thiệu (`home-showcase`, `upload-success`). */
  showcase: (placement) => [...lists, placement],
  /** Toàn bộ mẫu đã xuất bản của một ngôn ngữ (bộ đổi mẫu, màu theo mẫu trong builder). */
  forLocale: (locale) => [...lists, 'all', locale],
  detail: (slug, locale) => ['cv-template', slug, locale],
  related: (slug, locale) => ['cv-template-related', slug, locale],
  positionOptions: (locale) => ['cv-position-options', locale],
  preview: (...parts) => ['cv-template-preview', ...parts],
  backgrounds: () => ['cv-backgrounds'],
  sampleContents: (locale) => ['cv-sample-contents', locale],
}

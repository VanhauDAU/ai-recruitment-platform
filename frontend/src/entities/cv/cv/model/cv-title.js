// Tên CV: CV mới tạo mang tên tạm, lần bấm "Lưu CV" đầu tiên hỏi người dùng đặt tên.
import { m, SUPPORTED_LOCALES } from '@/shared/config/i18n'

/** Tên tạm của CV mới (theo ngôn ngữ giao diện lúc tạo). */
export function untitledCvTitle() {
  return m.common_cv_untitled_title()
}

/** CV chưa được người dùng đặt tên: trống hoặc còn tên tạm ở bất kỳ ngôn ngữ nào. */
export function isUntitledCv(title) {
  const normalized = title?.trim().toLocaleLowerCase('vi')
  return !normalized || SUPPORTED_LOCALES.some((locale) => m.common_cv_untitled_title({}, { locale }).toLocaleLowerCase('vi') === normalized)
}

/** Tên gợi ý điền sẵn khi hỏi tên: "CV của {họ tên}". */
export function suggestedCvTitle(fullName) {
  const name = fullName?.trim()
  return name ? m.common_cv_suggested_title({ name }) : ''
}

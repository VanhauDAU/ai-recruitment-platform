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

/** Tên gợi ý khi hỏi tên, cái đầu điền sẵn: "CV của {họ tên}", "CV {vị trí}", "CV {vị trí} - {họ tên}". */
export function cvTitleSuggestions({ fullName, headline } = {}) {
  const name = fullName?.trim()
  const role = headline?.trim()
  const titles = [
    name && m.common_cv_suggested_title({ name }),
    role && m.common_cv_suggested_title_role({ role }),
    name && role && m.common_cv_suggested_title_role_name({ role, name }),
  ]
  return [...new Set(titles.filter(Boolean))]
}

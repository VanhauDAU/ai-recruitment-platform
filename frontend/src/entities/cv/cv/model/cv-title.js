import { m, SUPPORTED_LOCALES } from '@/shared/config/i18n'

export function untitledCvTitle() {
  return m.common_cv_untitled_title()
}

export function isUntitledCv(title) {
  const normalized = title?.trim().toLocaleLowerCase('vi')
  return !normalized || SUPPORTED_LOCALES.some((locale) => m.common_cv_untitled_title({}, { locale }).toLocaleLowerCase('vi') === normalized)
}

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

import {
  baseLocale,
  getLocale,
  isLocale,
  locales,
  overwriteGetLocale,
  setLocale,
} from './paraglide/runtime.js'

export { m } from './paraglide/messages.js'

export const SUPPORTED_LOCALES = locales
export const DEFAULT_LOCALE = baseLocale
export const LOCALE_STORAGE_KEY = 'procv_lang'
const LEGACY_STORAGE_KEY = 'employer_marketing_lang'

const INTL_LOCALES = { vi: 'vi-VN', en: 'en-US' }
const OG_LOCALES = { vi: 'vi_VN', en: 'en_US' }

function migrateLegacyStorage() {
  try {
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (legacy === null) return
    if (!localStorage.getItem(LOCALE_STORAGE_KEY) && isLocale(legacy)) {
      localStorage.setItem(LOCALE_STORAGE_KEY, legacy)
    }
    localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
  }
}

function readStoredLocale() {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
    return isLocale(stored) ? stored : baseLocale
  } catch {
    return baseLocale
  }
}

migrateLegacyStorage()

let currentLocale = readStoredLocale()
overwriteGetLocale(() => currentLocale)
if (typeof document !== 'undefined') document.documentElement.lang = currentLocale

export { getLocale }

export function getIntlLocale() {
  return INTL_LOCALES[getLocale()] ?? INTL_LOCALES[baseLocale]
}

export function getOgLocale() {
  return OG_LOCALES[getLocale()] ?? OG_LOCALES[baseLocale]
}

export function changeLocale(locale, { reload = true } = {}) {
  if (!isLocale(locale) || locale === getLocale()) return false
  setLocale(locale, { reload: false })
  if (reload && readStoredLocale() !== locale) return false
  currentLocale = locale
  if (reload) {
    window.location.reload()
    return true
  }
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  return true
}

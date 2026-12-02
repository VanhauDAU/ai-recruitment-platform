import { getIntlLocale } from '@/shared/config/i18n'

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString(getIntlLocale(), {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
}

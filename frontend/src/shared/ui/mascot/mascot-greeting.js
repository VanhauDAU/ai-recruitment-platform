import { m } from '@/shared/config/i18n'

const GREETED_KEY = 'procv_home_mascot_greeted'

export function hasGreetedThisSession() {
  try {
    return window.sessionStorage.getItem(GREETED_KEY) === '1'
  } catch {
    return false
  }
}

export function markGreetedThisSession() {
  try {
    window.sessionStorage.setItem(GREETED_KEY, '1')
  } catch {
  }
}

export function callName(fullName) {
  return (fullName || '').trim().split(/\s+/).at(-1) || ''
}

export function greetingFor(date, fullName) {
  const name = callName(fullName) || m.mascot_guest_name()
  const day = date.getDate()
  if (date.getMonth() === 11 && (day === 24 || day === 25)) return m.mascot_greet_christmas({ name })
  const hour = date.getHours()
  if (hour >= 23 || hour < 5) return m.mascot_greet_late({ name })
  if (hour < 11) return m.mascot_greet_morning({ name })
  if (hour < 13) return m.mascot_greet_noon({ name })
  if (hour < 18) return m.mascot_greet_afternoon({ name })
  return m.mascot_greet_evening({ name })
}

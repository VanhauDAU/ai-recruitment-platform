export const MAX_OUTSIDERS = 10
export const BLANK_OUTSIDER = { name: '', email: '' }

export function colleagueByEmail(people, email) {
  const typed = String(email ?? '').trim().toLowerCase()
  return typed ? people.find((person) => person.email?.toLowerCase() === typed) || null : null
}

export const filledOutsider = (row) => Boolean(row?.name.trim() || row?.email.trim())

const MAX_SUGGESTIONS = 8

/** Gợi ý email người chấm từ người đã nhận link (đã mở hoặc đã chấm), lọc theo chữ đang gõ. */
export function reviewerSuggestions({ contacts = [], typed = '' }) {
  const needle = typed.trim().toLowerCase()
  const seen = new Set()
  return contacts
    .filter((contact) => {
      const email = contact.email.toLowerCase()
      if (seen.has(email) || email === needle) return false
      seen.add(email)
      return !needle || email.includes(needle) || contact.name.toLowerCase().includes(needle)
    })
    .slice(0, MAX_SUGGESTIONS)
    .map(({ name, email }) => ({ name, email }))
}

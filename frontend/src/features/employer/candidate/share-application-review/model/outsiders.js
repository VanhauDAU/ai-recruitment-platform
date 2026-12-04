/** Người ngoài ProCV trong một lần mời đánh giá: mỗi dòng `{ name, email }`, tối đa như server. */
export const MAX_OUTSIDERS = 10
export const BLANK_OUTSIDER = { name: '', email: '' }

/** Đồng nghiệp có đúng email này (không phân biệt hoa thường), không có thì `null`. */
export function colleagueByEmail(people, email) {
  const typed = String(email ?? '').trim().toLowerCase()
  return typed ? people.find((person) => person.email?.toLowerCase() === typed) || null : null
}

/** Dòng đã nhập gì đó; dòng trống bị bỏ qua khi đã có người khác. */
export const filledOutsider = (row) => Boolean(row?.name.trim() || row?.email.trim())

// Ngày dạng chuỗi "YYYY-MM-DD" (khớp API, không lệch múi giờ) ↔ Date theo giờ máy.
export function parseDateKey(value) {
  if (!value) return undefined
  if (value instanceof Date) return value
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number)
  return year && month && day ? new Date(year, month - 1, day) : undefined
}

export function toDateKey(date) {
  if (!date) return ''
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

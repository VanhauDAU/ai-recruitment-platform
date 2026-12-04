export const JOB_SORT_OPTIONS = [
  { value: '', label: 'Mới đăng' },
  { value: 'salary_desc', label: 'Lương cao nhất' },
  { value: 'closing_soon', label: 'Sắp hết hạn nộp' },
]

const SORT_VALUES = new Set(JOB_SORT_OPTIONS.map((option) => option.value))

export function normalizeJobSort(value) {
  return value && SORT_VALUES.has(value) ? value : ''
}

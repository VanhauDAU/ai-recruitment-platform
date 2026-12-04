export const MAX_OUTSIDERS = 10
export const BLANK_OUTSIDER = { name: '', email: '' }

export const filledOutsider = (row) => Boolean(row?.name.trim() || row?.email.trim())

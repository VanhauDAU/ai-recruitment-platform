export function foldText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0111/gi, 'd')
    .toLowerCase()
    .trim()
}

export function matchesQuery(text, query) {
  const haystack = foldText(text)
  return foldText(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}

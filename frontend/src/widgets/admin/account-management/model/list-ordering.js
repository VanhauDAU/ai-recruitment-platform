export function listOrdering(next, current, fallback) {
  const value = next || (current === fallback ? fallback.replace(/^-/, '') : fallback)
  return value === fallback ? '' : value
}

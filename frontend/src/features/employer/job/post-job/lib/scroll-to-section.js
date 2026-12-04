export function scrollToSection(key) {
  requestAnimationFrame(() => document.getElementById(key)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
}

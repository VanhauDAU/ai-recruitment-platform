/** Cuộn tới một phần của form tin (id của Panel là khóa section). */
export function scrollToSection(key) {
  requestAnimationFrame(() => document.getElementById(key)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
}

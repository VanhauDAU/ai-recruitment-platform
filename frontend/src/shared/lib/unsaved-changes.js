const checks = new Set()
let bypassUnload = false

function warnBeforeUnload(event) {
  if (bypassUnload || !hasUnsavedChanges()) return
  event.preventDefault()
  event.returnValue = ''
}

export function hasUnsavedChanges() {
  for (const check of checks) {
    if (check()) return true
  }
  return false
}

export function registerUnsavedChanges(check) {
  if (checks.size === 0) window.addEventListener('beforeunload', warnBeforeUnload)
  checks.add(check)
  return () => {
    checks.delete(check)
    if (checks.size === 0) window.removeEventListener('beforeunload', warnBeforeUnload)
  }
}

export function allowNextUnload() {
  bypassUnload = true
  return () => {
    bypassUnload = false
  }
}

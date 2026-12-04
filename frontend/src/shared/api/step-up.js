export const STEP_UP_ERROR_CODE = 'mfa_reauth_required'

let handler = null
let pending = null

export function setStepUpHandler(next) {
  handler = next
  return () => {
    if (handler === next) handler = null
  }
}

export function requestStepUp() {
  if (!handler) return Promise.resolve(false)
  if (!pending) {
    pending = Promise.resolve(handler()).finally(() => {
      pending = null
    })
  }
  return pending
}

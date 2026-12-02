// Xác thực lại (step-up) cho thao tác nhạy cảm: backend trả 403 `mfa_reauth_required`.
// Cổng cần tính năng này đăng ký một handler hỏi người dùng (vd. mã TOTP) và trả
// `true` khi đã xác thực lại; client khi đó gửi lại đúng request vừa bị chặn.
export const STEP_UP_ERROR_CODE = 'mfa_reauth_required'

let handler = null
let pending = null

export function setStepUpHandler(next) {
  handler = next
  return () => {
    if (handler === next) handler = null
  }
}

/** Gộp các request bị chặn cùng lúc vào một lần hỏi. */
export function requestStepUp() {
  if (!handler) return Promise.resolve(false)
  if (!pending) {
    pending = Promise.resolve(handler()).finally(() => {
      pending = null
    })
  }
  return pending
}

// Firebase Phone Auth (ADR-0039): Google gửi SMS và kiểm mã, server chỉ nhận ID token.
// SDK chỉ tải khi NTD bấm gửi mã để không vào bundle khởi tạo; phiên Firebase giữ trong
// bộ nhớ và tài khoản Firebase bị xóa ngay sau khi lấy token.
import { getLocale, m } from '@/shared/config/i18n'
import { compactPhone } from '@/shared/lib/phone'

const APP_NAME = 'procv-phone'
let sdkPromise

function loadAuth(config) {
  sdkPromise ??= Promise.all([import('@firebase/app'), import('@firebase/auth')]).then(([app, auth]) => {
    const firebaseApp = app.getApps().find((item) => item.name === APP_NAME) || app.initializeApp(
      { apiKey: config.api_key, authDomain: config.auth_domain, projectId: config.project_id },
      APP_NAME,
    )
    return { sdk: auth, auth: auth.initializeAuth(firebaseApp, { persistence: auth.inMemoryPersistence }) }
  })
  sdkPromise.catch(() => { sdkPromise = undefined })
  return sdkPromise
}

// reCAPTCHA v3 của trang đăng nhập (react-google-recaptcha-v3) khi gỡ chỉ xóa `___grecaptcha_cfg`,
// để lại `window.grecaptcha` hỏng; Firebase dùng lại nó và lỗi "Missing required parameters: sitekey".
function dropStaleRecaptcha() {
  if (window.grecaptcha && !window.___grecaptcha_cfg) delete window.grecaptcha
}

function toE164(phone) {
  const compact = compactPhone(phone)
  return compact.startsWith('0') ? `+84${compact.slice(1)}` : compact
}

/** Gửi mã qua Firebase; trả `ConfirmationResult` để xác nhận mã sau. */
export async function sendFirebasePhoneCode(config, phone) {
  const { sdk, auth } = await loadAuth(config)
  auth.languageCode = getLocale()
  dropStaleRecaptcha()
  const container = document.body.appendChild(document.createElement('div'))
  const verifier = new sdk.RecaptchaVerifier(auth, container, { size: 'invisible' })
  try {
    return await sdk.signInWithPhoneNumber(auth, toE164(phone), verifier)
  } finally {
    verifier.clear()
    container.remove()
  }
}

/** Xác nhận mã người dùng nhập; trả ID token để server kiểm. */
export async function confirmFirebasePhoneCode(confirmation, code) {
  const { user } = await confirmation.confirm(code)
  const idToken = await user.getIdToken()
  // Không giữ tài khoản Firebase theo số điện thoại; token vẫn kiểm được bằng khóa công khai.
  await user.delete().catch(() => user.auth.signOut())
  return idToken
}

const ERROR_MESSAGES = {
  'auth/invalid-verification-code': m.employer_account_phone_invalid_code,
  'auth/code-expired': m.employer_account_phone_code_expired,
  'auth/invalid-phone-number': m.employer_account_phone_invalid,
  'auth/too-many-requests': m.employer_account_phone_too_many_requests,
  'auth/quota-exceeded': m.employer_account_phone_too_many_requests,
}

/** Câu báo lỗi cho lỗi Firebase; `null` khi không phải lỗi Firebase đã biết. */
export function firebasePhoneErrorMessage(error) {
  return ERROR_MESSAGES[error?.code]?.() ?? null
}

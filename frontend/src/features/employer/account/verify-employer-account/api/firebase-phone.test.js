import { describe, expect, it, vi } from 'vitest'
import { confirmFirebasePhoneCode, firebasePhoneErrorMessage, sendFirebasePhoneCode } from './firebase-phone'

const sdk = vi.hoisted(() => {
  const auth = {}
  const verifier = { clear: vi.fn() }
  return {
    auth,
    verifier,
    getApps: vi.fn(() => []),
    initializeApp: vi.fn(() => ({ name: 'procv-phone' })),
    initializeAuth: vi.fn(() => auth),
    inMemoryPersistence: 'memory',
    RecaptchaVerifier: vi.fn(function RecaptchaVerifier() { return verifier }),
    signInWithPhoneNumber: vi.fn(async () => ({ confirm: vi.fn() })),
  }
})

vi.mock('@firebase/app', () => ({ getApps: sdk.getApps, initializeApp: sdk.initializeApp }))
vi.mock('@firebase/auth', () => ({
  initializeAuth: sdk.initializeAuth,
  inMemoryPersistence: sdk.inMemoryPersistence,
  RecaptchaVerifier: sdk.RecaptchaVerifier,
  signInWithPhoneNumber: sdk.signInWithPhoneNumber,
}))

const CONFIG = { api_key: 'key', auth_domain: 'p.firebaseapp.com', project_id: 'p' }

describe('firebase phone', () => {
  it('sends to the +84 number with an invisible reCAPTCHA and in-memory session, then cleans up', async () => {
    await sendFirebasePhoneCode(CONFIG, '0912 345 678')
    await sendFirebasePhoneCode(CONFIG, '+84987654321')

    expect(sdk.initializeApp).toHaveBeenCalledOnce()
    expect(sdk.initializeApp).toHaveBeenCalledWith({ apiKey: 'key', authDomain: 'p.firebaseapp.com', projectId: 'p' }, 'procv-phone')
    expect(sdk.initializeAuth).toHaveBeenCalledWith(expect.anything(), { persistence: 'memory' })
    expect(sdk.signInWithPhoneNumber).toHaveBeenNthCalledWith(1, sdk.auth, '+84912345678', sdk.verifier)
    expect(sdk.signInWithPhoneNumber).toHaveBeenNthCalledWith(2, sdk.auth, '+84987654321', sdk.verifier)
    expect(sdk.RecaptchaVerifier).toHaveBeenCalledWith(sdk.auth, expect.any(HTMLElement), { size: 'invisible' })
    expect(sdk.verifier.clear).toHaveBeenCalledTimes(2)
    expect(document.body.childElementCount).toBe(0)
  })

  it('drops the broken grecaptcha the login page left behind so Firebase loads its own', async () => {
    window.grecaptcha = { render: vi.fn() }
    await sendFirebasePhoneCode(CONFIG, '0912345678')
    expect(window.grecaptcha).toBeUndefined()

    window.___grecaptcha_cfg = {}
    window.grecaptcha = { render: vi.fn() }
    await sendFirebasePhoneCode(CONFIG, '0912345678')
    expect(window.grecaptcha).toBeDefined()
    delete window.grecaptcha
    delete window.___grecaptcha_cfg
  })

  it('returns the ID token and deletes the Firebase user, falling back to sign-out', async () => {
    const user = { getIdToken: vi.fn(async () => 'id-token'), delete: vi.fn(async () => { throw new Error('x') }), auth: { signOut: vi.fn() } }
    const confirmation = { confirm: vi.fn(async () => ({ user })) }

    await expect(confirmFirebasePhoneCode(confirmation, '123456')).resolves.toBe('id-token')

    expect(confirmation.confirm).toHaveBeenCalledWith('123456')
    expect(user.auth.signOut).toHaveBeenCalled()
  })

  it('maps known Firebase errors and leaves the rest to the API error mapper', () => {
    expect(firebasePhoneErrorMessage({ code: 'auth/invalid-verification-code' })).toBe('Mã xác thực không hợp lệ.')
    expect(firebasePhoneErrorMessage({ code: 'auth/too-many-requests' })).toMatch(/quá nhiều lần/)
    expect(firebasePhoneErrorMessage({ response: { status: 409 } })).toBeNull()
  })
})

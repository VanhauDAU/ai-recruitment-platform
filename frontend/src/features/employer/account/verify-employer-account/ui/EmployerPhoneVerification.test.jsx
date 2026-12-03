import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerPhoneVerification from './EmployerPhoneVerification'

const api = vi.hoisted(() => ({
  employerProfileKeys: {
    profile: ['employer', 'profile'],
    phoneChallenge: (publicId) => ['employer', 'phone-challenges', publicId],
  },
  getEmployerPhoneChallenge: vi.fn(),
  getEmployerProfile: vi.fn(),
  sendEmployerPhoneOtp: vi.fn(),
  verifyEmployerPhoneOtp: vi.fn(),
}))
const session = vi.hoisted(() => ({
  refreshSession: vi.fn(),
  user: { phone: '' },
}))
const toastModule = vi.hoisted(() => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  ...api,
}))
vi.mock('@/entities/account/session', () => ({
  useSession: () => session,
}))
vi.mock('@/entities/system/site-settings', async (importOriginal) => ({
  ...await importOriginal(),
  useSiteSettings: () => ({ settings: { hotline: '1900 1234', support_email: 'hotro@procv.site' } }),
}))
vi.mock('@/shared/lib/toast', () => toastModule)

function renderPhoneVerification(initialEntry = '/tuyendung/app/xac-thuc-so-dien-thoai') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/tuyendung/app/xac-thuc-so-dien-thoai" element={<EmployerPhoneVerification />} />
            <Route path="/tuyendung/app/cai-dat/cong-ty" element={<p>Trang công ty kế tiếp</p>} />
            <Route path="/tuyendung/app/xac-thuc-tai-khoan" element={<p>Trang checklist xác thực</p>} />
          </Routes>
        </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('EmployerPhoneVerification', () => {
  beforeEach(() => {
    Object.values(api).forEach((mock) => {
      if (typeof mock?.mockReset === 'function') mock.mockReset()
    })
    session.refreshSession.mockReset()
    session.user = { phone: '' }
    toastModule.toast.error.mockReset()
    toastModule.toast.success.mockReset()
  })

  it('offers explicit phone change and voluntary re-verification after success', async () => {
    api.getEmployerProfile.mockResolvedValue({
      verified_phone: '+84912345678',
      onboarding: { phone_verified: true },
    })
    const user = userEvent.setup()
    renderPhoneVerification()

    expect(await screen.findByText('Số điện thoại đã được xác thực')).toBeVisible()
    expect(screen.getByText('+84912345678')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Quay lại Xác thực tài khoản' })).toHaveAttribute(
      'href',
      '/tuyendung/app/xac-thuc-tai-khoan',
    )
    await user.click(screen.getByRole('button', { name: 'Đổi số điện thoại' }))

    expect(screen.getByRole('heading', { name: 'Đổi số điện thoại đã xác thực' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Quay lại' })).toBeVisible()
    expect(screen.queryByText(/gửi tới email/i)).not.toBeInTheDocument()
  })

  it('sends the code without asking for the password, polls it and never calls an availability oracle', async () => {
    api.getEmployerProfile.mockResolvedValue({
      contact_phone: '0912345678',
      onboarding: { phone_verified: false },
    })
    api.sendEmployerPhoneOtp.mockResolvedValue({
      public_id: 'poc_live',
      purpose: 'initial_verification',
      status: 'queued',
      can_verify: false,
    })
    api.getEmployerPhoneChallenge.mockResolvedValue({
      public_id: 'poc_live',
      purpose: 'initial_verification',
      status: 'sent',
      can_verify: true,
    })
    const user = userEvent.setup()
    renderPhoneVerification()

    await screen.findByRole('heading', { name: 'Xác thực số điện thoại' })
    await user.click(screen.getByRole('button', { name: 'Gửi mã SMS' }))

    await waitFor(() => {
      expect(api.sendEmployerPhoneOtp).toHaveBeenCalledWith('0912345678')
      expect(api.getEmployerPhoneChallenge).toHaveBeenCalledWith('poc_live')
    })
    expect(await screen.findByText('Mã SMS đã được gửi')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Xác nhận mã SMS' })).toBeEnabled()
    expect(screen.queryByText(/email đăng nhập/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Mật khẩu đăng nhập')).not.toBeInTheDocument()
  })

  it('in admin review mode sends a request, waits, then finishes once an admin approves on Telegram', async () => {
    api.getEmployerProfile
      .mockResolvedValueOnce({ contact_phone: '0912345678', phone_verification_mode: 'admin_review', onboarding: { phone_verified: false } })
      .mockResolvedValue({ verified_phone: '+84912345678', phone_verification_mode: 'admin_review', onboarding: { phone_verified: true } })
    const pending = { public_id: 'poc_review', channel: 'admin_review', status: 'sent', can_verify: false, can_retry: false }
    api.sendEmployerPhoneOtp.mockResolvedValue(pending)
    api.getEmployerPhoneChallenge.mockResolvedValue({ ...pending, status: 'verified' })
    const user = userEvent.setup()
    renderPhoneVerification()

    await user.click(await screen.findByRole('button', { name: 'Gửi yêu cầu xác minh' }))

    await waitFor(() => expect(toastModule.toast.success).toHaveBeenCalledWith('Số điện thoại đã được xác thực.', expect.anything()))
    expect(api.sendEmployerPhoneOtp).toHaveBeenCalledWith('0912345678')
    expect(api.verifyEmployerPhoneOtp).not.toHaveBeenCalled()
    expect(screen.queryByPlaceholderText('000000')).not.toBeInTheDocument()
  })

  it('in admin review mode shows the pending request without a code field', async () => {
    api.getEmployerProfile.mockResolvedValue({ contact_phone: '0912345678', phone_verification_mode: 'admin_review', onboarding: { phone_verified: false } })
    const pending = { public_id: 'poc_review', channel: 'admin_review', status: 'sent', can_verify: false, can_retry: false }
    api.sendEmployerPhoneOtp.mockResolvedValue(pending)
    api.getEmployerPhoneChallenge.mockResolvedValue(pending)
    const user = userEvent.setup()
    renderPhoneVerification()

    await user.click(await screen.findByRole('button', { name: 'Gửi yêu cầu xác minh' }))

    expect(await screen.findByText('Đang chờ quản trị viên xác minh')).toBeVisible()
    expect(screen.queryByPlaceholderText('000000')).not.toBeInTheDocument()
  })

  it('without SMS or admin review points the recruiter to support', async () => {
    api.getEmployerProfile.mockResolvedValue({ contact_phone: '0912345678', phone_verification_mode: 'unavailable', onboarding: { phone_verified: false } })
    renderPhoneVerification()

    expect(await screen.findByText('Chưa xác thực số điện thoại tự động được')).toBeVisible()
    expect(screen.getByText(/1900 1234/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Gửi mã SMS' })).not.toBeInTheDocument()
  })

  it('auto-navigates to the next incomplete step after OTP verification in verification flow', async () => {
    api.getEmployerProfile
      .mockResolvedValueOnce({
        contact_phone: '0912345678',
        onboarding: { phone_verified: false, company_linked: false },
      })
      .mockResolvedValueOnce({
        verified_phone: '+84912345678',
        onboarding: { phone_verified: true, company_linked: false },
      })
    api.sendEmployerPhoneOtp.mockResolvedValue({
      public_id: 'poc_live',
      purpose: 'initial_verification',
      status: 'sent',
      can_verify: true,
    })
    api.getEmployerPhoneChallenge.mockResolvedValue({
      public_id: 'poc_live',
      purpose: 'initial_verification',
      status: 'sent',
      can_verify: true,
    })
    api.verifyEmployerPhoneOtp.mockResolvedValue({ verified: true })
    const user = userEvent.setup()

    renderPhoneVerification('/tuyendung/app/xac-thuc-so-dien-thoai?from=verify')

    await screen.findByRole('heading', { name: 'Xác thực số điện thoại' })
    await user.click(screen.getByRole('button', { name: 'Gửi mã SMS' }))
    await user.type(await screen.findByPlaceholderText('000000'), '123456')
    await user.click(screen.getByRole('button', { name: 'Xác nhận mã SMS' }))

    expect(await screen.findByText('Trang công ty kế tiếp')).toBeInTheDocument()
  })
})

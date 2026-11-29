import { App } from 'antd'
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
  user: { has_usable_password: true, phone: '' },
}))
const toast = vi.hoisted(() => ({
  message: { error: vi.fn(), success: vi.fn() },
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
  useSiteSettings: () => ({ settings: {} }),
}))
vi.mock('@/shared/lib/toast', () => toast)

function renderPhoneVerification(initialEntry = '/tuyendung/app/xac-thuc-so-dien-thoai') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App>
        <QueryClientProvider client={client}>
          <Routes>
            <Route path="/tuyendung/app/xac-thuc-so-dien-thoai" element={<EmployerPhoneVerification />} />
            <Route path="/tuyendung/app/cai-dat/cong-ty" element={<p>Trang công ty kế tiếp</p>} />
            <Route path="/tuyendung/app/xac-thuc-tai-khoan" element={<p>Trang checklist xác thực</p>} />
          </Routes>
        </QueryClientProvider>
      </App>
    </MemoryRouter>,
  )
}

describe('EmployerPhoneVerification', () => {
  beforeEach(() => {
    Object.values(api).forEach((mock) => {
      if (typeof mock?.mockReset === 'function') mock.mockReset()
    })
    session.refreshSession.mockReset()
    session.user = { has_usable_password: true, phone: '' }
    toast.message.error.mockReset()
    toast.message.success.mockReset()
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

  it('creates one SMS challenge, polls it and never calls an availability oracle', async () => {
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
    await user.type(await screen.findByLabelText('Mật khẩu đăng nhập'), 'Password@123')
    await user.click(screen.getByRole('button', { name: 'Xác nhận và gửi SMS' }))

    await waitFor(() => {
      expect(api.sendEmployerPhoneOtp).toHaveBeenCalledWith(
        '0912345678',
        'Password@123',
      )
      expect(api.getEmployerPhoneChallenge).toHaveBeenCalledWith('poc_live')
    })
    expect(await screen.findByText('Mã SMS đã được gửi')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Xác nhận mã SMS' })).toBeEnabled()
    expect(screen.queryByText(/email đăng nhập/i)).not.toBeInTheDocument()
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
    await user.type(await screen.findByLabelText('Mật khẩu đăng nhập'), 'Password@123')
    await user.click(screen.getByRole('button', { name: 'Xác nhận và gửi SMS' }))
    await user.type(await screen.findByPlaceholderText('000000'), '123456')
    await user.click(screen.getByRole('button', { name: 'Xác nhận mã SMS' }))

    expect(await screen.findByText('Trang công ty kế tiếp')).toBeInTheDocument()
  })
})

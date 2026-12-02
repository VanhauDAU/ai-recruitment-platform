import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerRegister from './Register'

const mocks = vi.hoisted(() => ({
  isEmployerEmailAvailable: vi.fn(),
  executeRecaptcha: vi.fn(),
  getProvinces: vi.fn(),
  registerEmployer: vi.fn(),
  setCurrentUser: vi.fn(),
  success: vi.fn(),
}))

vi.mock('react-google-recaptcha-v3', () => ({ useGoogleReCaptcha: () => ({ executeRecaptcha: mocks.executeRecaptcha }) }))
vi.mock('@/features/employer/account/register-employer/api/register-employer.api', () => ({
  isEmployerEmailAvailable: mocks.isEmployerEmailAvailable,
  registerEmployer: mocks.registerEmployer,
}))
vi.mock('@/features/common/account/auth', () => ({
  AuthLogo: () => <span>ProCV</span>,
  RegistrationClosedNotice: () => null,
  SocialLoginButtons: () => null,
}))
vi.mock('@/entities/system/location/api/location.api', () => ({ getProvinces: mocks.getProvinces }))
vi.mock('@/entities/account/session', () => ({ useSession: () => ({ setCurrentUser: mocks.setCurrentUser }) }))
vi.mock('@/shared/lib/toast', () => ({ message: { success: mocks.success } }))

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/tuyendung/app/dang-ky']}>
        <EmployerRegister />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('EmployerRegister', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.scrollTo = vi.fn()
    mocks.isEmployerEmailAvailable.mockResolvedValue(true)
    mocks.executeRecaptcha.mockResolvedValue('captcha-token')
    mocks.getProvinces.mockResolvedValue([{ id: 1, name: 'Thành phố Hà Nội' }])
    mocks.registerEmployer.mockResolvedValue({ user: { role: 'employer' } })
  })

  it('uses Enter to continue and finish while preserving fields from both steps', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('checkbox', { name: /Tôi đã đọc và đồng ý với Điều khoản dịch vụ/ }))
    await user.type(screen.getByRole('textbox', { name: 'Email đăng nhập' }), 'hr@example.com')
    await user.type(screen.getByPlaceholderText('Nhập mật khẩu'), 'Password@123')
    await user.type(screen.getByPlaceholderText('Nhập lại mật khẩu'), 'Password@123')
    await user.keyboard('{Enter}')

    expect(await screen.findByRole('heading', { name: 'Thông tin nhà tuyển dụng' })).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Họ và tên' }), 'Nguyễn Minh Anh')
    await user.click(screen.getByRole('radio', { name: 'Nữ' }))
    await user.type(screen.getByRole('textbox', { name: 'Số điện thoại cá nhân' }), '0912345678')
    await user.click(screen.getByRole('combobox', { name: 'Tỉnh/Thành phố làm việc' }))
    await user.click(await screen.findByRole('option', { name: 'Thành phố Hà Nội' }))
    await user.click(screen.getByRole('textbox', { name: 'Họ và tên' }))
    await user.keyboard('{Enter}')

    await waitFor(() => expect(mocks.registerEmployer).toHaveBeenCalledWith({
      email: 'hr@example.com',
      password: 'Password@123',
      full_name: 'Nguyễn Minh Anh',
      gender: 'female',
      contact_phone: '0912345678',
      work_location: 1,
      terms_accepted: true,
      marketing_opt_in: false,
      captcha_token: 'captcha-token',
    }))
    expect(mocks.success).toHaveBeenCalledWith('Đăng ký thành công.', { className: 'app-toast--sound-celebrate' })
  })

  it('returns server field errors to the step that owns them', async () => {
    mocks.registerEmployer.mockRejectedValue({ response: { status: 400, data: { email: ['Email đã được sử dụng.'] } } })
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('checkbox', { name: /Tôi đã đọc và đồng ý/ }))
    await user.type(screen.getByRole('textbox', { name: 'Email đăng nhập' }), 'hr@example.com')
    await user.type(screen.getByPlaceholderText('Nhập mật khẩu'), 'Password@123')
    await user.type(screen.getByPlaceholderText('Nhập lại mật khẩu'), 'Password@123')
    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }))
    await user.type(await screen.findByRole('textbox', { name: 'Họ và tên' }), 'Nguyễn Minh Anh')
    await user.click(screen.getByRole('radio', { name: 'Nữ' }))
    await user.type(screen.getByRole('textbox', { name: 'Số điện thoại cá nhân' }), '0912345678')
    await user.click(screen.getByRole('combobox', { name: 'Tỉnh/Thành phố làm việc' }))
    await user.click(await screen.findByRole('option', { name: 'Thành phố Hà Nội' }))
    await user.click(screen.getByRole('button', { name: 'Hoàn tất đăng ký' }))

    expect(await screen.findByText('Email đã được sử dụng.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tạo thông tin đăng nhập' })).toBeInTheDocument()
  })
})

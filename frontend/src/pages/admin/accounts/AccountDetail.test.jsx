import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AccountDetail from './AccountDetail'
import RecruiterDetail from './RecruiterDetail'

const api = vi.hoisted(() => ({
  getAdminAccount: vi.fn(),
  getAdminAccountProfile: vi.fn(),
  updateAdminAccountProfile: vi.fn(),
}))

vi.mock('@/entities/account/admin-account', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/account/session', () => ({ useSession: () => ({ user: { role: 'admin' } }) }))
vi.mock('@/entities/account/admin-access', () => ({ useAdminAccess: () => ({ isSuperuser: true }) }))
vi.mock('@/shared/lib/toast', () => ({ message: { success: vi.fn(), error: vi.fn() } }))

const CANDIDATE = {
  public_id: 'usr_cand',
  full_name: 'Trần Minh Khoa',
  email: 'khoa@example.com',
  phone: '0901234567',
  role: 'candidate',
  status: 'active',
  email_verified: true,
  has_usable_password: true,
  active_session_count: 1,
  section_counts: { cvs: 2 },
}

function Location() {
  const location = useLocation()
  return <output aria-label="location">{`${location.pathname}${location.search}`}</output>
}

function renderPage(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/quan-tri/tai-khoan/:publicId" element={<AccountDetail />} />
          <Route path="/quan-tri/nha-tuyen-dung/:publicId" element={<RecruiterDetail />} />
        </Routes>
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AccountDetail page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getAdminAccount.mockResolvedValue(CANDIDATE)
  })

  it('puts the account in the page header with a back link to its list', async () => {
    renderPage('/quan-tri/tai-khoan/usr_cand')

    expect(await screen.findByRole('heading', { level: 1, name: 'Trần Minh Khoa' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Danh sách ứng viên' })).toHaveAttribute('href', '/quan-tri/tai-khoan')
    expect(screen.getByText('khoa@example.com', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens an employer on the recruiter route and keeps the requested tab', async () => {
    api.getAdminAccount.mockResolvedValue({ ...CANDIDATE, public_id: 'usr_emp', role: 'employer', context: {} })
    renderPage('/quan-tri/tai-khoan/usr_emp?tab=security')

    await waitFor(() => {
      expect(screen.getByLabelText('location')).toHaveTextContent('/quan-tri/nha-tuyen-dung/usr_emp?tab=security')
    })
    expect(await screen.findByRole('tab', { name: 'Bảo mật' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('link', { name: 'Danh sách nhà tuyển dụng' })).toHaveAttribute('href', '/quan-tri/nha-tuyen-dung')
  })

  it('edits the safe profile fields and sends only those fields', async () => {
    api.getAdminAccountProfile.mockResolvedValue({ candidate: { headline: 'Kỹ sư dữ liệu', gender: 'male', job_preference: {} } })
    api.updateAdminAccountProfile.mockResolvedValue({})
    const user = userEvent.setup()
    renderPage('/quan-tri/tai-khoan/usr_cand')

    await user.click(await screen.findByRole('button', { name: 'Sửa hồ sơ' }))
    const dialog = await screen.findByRole('dialog', { name: 'Sửa hồ sơ an toàn' })
    expect(within(dialog).getByLabelText('Tiêu đề nghề nghiệp')).toHaveValue('Kỹ sư dữ liệu')
    await user.clear(within(dialog).getByLabelText('Họ và tên'))
    await user.type(within(dialog).getByLabelText('Họ và tên'), 'Trần Khoa')
    await user.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() => expect(api.updateAdminAccountProfile).toHaveBeenCalledTimes(1))
    const [publicId, payload] = api.updateAdminAccountProfile.mock.calls[0]
    expect(publicId).toBe('usr_cand')
    expect(payload).toMatchObject({ full_name: 'Trần Khoa', phone: '0901234567', headline: 'Kỹ sư dữ liệu', gender: 'male' })
    expect(payload).not.toHaveProperty('job_preference')
  })
})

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
  getAdminAccountResource: vi.fn(),
  getAdminAccountActivity: vi.fn(),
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
  avatar_url: '',
  last_login: '2026-11-30T08:00:00Z',
  date_joined: '2026-07-01T08:00:00Z',
  section_counts: { cvs: 2, applications: 0, consents: 3 },
  status_enforcement: { last_transition: null },
  profile: {
    headline: 'Kỹ sư dữ liệu',
    current_position: 'Data Analyst',
    experience_years: '3.0',
    education_level: 'Đại học',
    job_search_status: 'open_to_work',
    preferred_work_type: 'hybrid',
    expected_salary_min: '15000000.00',
    expected_salary_max: '25000000.00',
    github_url: 'https://github.com/khoa',
    job_preferences_configured: true,
    job_preference: {
      desired_salary_vnd: null,
      willing_to_relocate: false,
      desired_specializations: [{ id: 1, name: 'Kỹ sư dữ liệu' }],
      preferred_provinces: [{ id: 1, name: 'Đà Nẵng' }],
    },
  },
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
    api.getAdminAccountResource.mockResolvedValue({
      count: 2,
      results: [
        { public_id: 'cv_1', title: 'CV Data Engineer', source_label: 'Tạo trên ProCV', template_name: 'Hiện đại', lifecycle_status_label: 'Đang dùng', processing_status_label: 'Đã xử lý', visibility_label: 'Riêng tư', is_default: true, updated_at: '2026-11-30T08:00:00Z' },
        { public_id: 'cv_2', title: 'CV tải lên', source_label: 'Tải lên', template_name: null, lifecycle_status_label: 'Đang dùng', processing_status_label: 'Đã xử lý', visibility_label: 'Công khai', is_default: false, updated_at: '2026-11-20T08:00:00Z' },
      ],
    })
    api.getAdminAccountActivity.mockResolvedValue({ results: [], next_cursor: null, category_counts: { all: 0 } })
  })

  it('puts the account in the page header with a back link to its list', async () => {
    renderPage('/quan-tri/tai-khoan/usr_cand')

    expect(await screen.findByRole('heading', { level: 1, name: 'Trần Minh Khoa' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Danh sách ứng viên' })).toHaveAttribute('href', '/quan-tri/tai-khoan')
    expect(screen.getByText('khoa@example.com', { selector: 'span' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Tổng quan' })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows the candidate career profile, recent CVs and account facts on the overview', async () => {
    const user = userEvent.setup()
    renderPage('/quan-tri/tai-khoan/usr_cand')

    const career = await screen.findByRole('region', { name: 'Hồ sơ nghề nghiệp' })
    expect(within(career).getByText('Kỹ sư dữ liệu', { selector: 'p' })).toBeInTheDocument()
    expect(within(career).getByText('Đang tìm việc')).toBeInTheDocument()
    expect(within(career).getByText('3 năm')).toBeInTheDocument()
    expect(within(career).getByText(/15\.000\.000.*25\.000\.000/)).toBeInTheDocument()
    expect(within(career).getByText('Đà Nẵng')).toBeInTheDocument()
    expect(within(career).getByText('Làm việc linh hoạt / Hybrid')).toBeInTheDocument()
    expect(within(career).getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/khoa')

    const cvs = screen.getByRole('region', { name: 'CV của ứng viên' })
    expect(await within(cvs).findByText('CV Data Engineer')).toBeInTheDocument()
    expect(within(cvs).getByText('Mặc định')).toBeInTheDocument()
    expect(screen.getByText('Ứng viên chưa ứng tuyển tin nào')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Tài khoản' })).getByText('Đã đặt mật khẩu')).toBeInTheDocument()

    await user.click(within(screen.getByRole('group', { name: 'Số liệu ứng viên' })).getByRole('button', { name: /Quyết định đồng ý/ }))
    expect(screen.getByLabelText('location')).toHaveTextContent('/quan-tri/tai-khoan/usr_cand?tab=consents')
    expect(screen.getByRole('tab', { name: 'Consent & quyền riêng tư' })).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps the back link on the filtered list the row was opened from', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[{
          pathname: '/quan-tri/tai-khoan/usr_cand',
          state: { origin: { pathname: '/quan-tri/tai-khoan', search: '?status=active&page=2', label: 'Danh sách ứng viên' } },
        }]}
        >
          <Routes>
            <Route path="/quan-tri/tai-khoan/:publicId" element={<AccountDetail />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('link', { name: 'Danh sách ứng viên' }))
      .toHaveAttribute('href', '/quan-tri/tai-khoan?status=active&page=2')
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

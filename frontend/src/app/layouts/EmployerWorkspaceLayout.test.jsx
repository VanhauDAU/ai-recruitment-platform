import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerWorkspaceLayout from './EmployerWorkspaceLayout'

vi.mock('@/widgets/common/announcement-strip', () => ({ AnnouncementStrip: () => null }))

const { useSession, profileQueryState, useEmployerReadiness } = vi.hoisted(() => ({
  useSession: vi.fn(),
  useEmployerReadiness: vi.fn(),
  profileQueryState: {
    data: undefined,
    isSuccess: true,
  },
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => profileQueryState,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
}))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness,
}))
vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/entities/campaign/campaign', () => ({
  campaignKeys: {
    detail: (id) => ['campaigns', 'detail', id],
    report: (id) => ['campaigns', 'report', id],
  },
  getCampaign: vi.fn(),
  getCampaignReport: vi.fn(),
}))

function renderLayout(path = '/tuyendung/app/tong-quan') {
  useSession.mockReturnValue({ user: { full_name: 'Nguyễn An', email: 'hr@example.com' }, logout: vi.fn() })
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<EmployerWorkspaceLayout />}>
          <Route path="/tuyendung/app/tong-quan" element={<p>Bảng tin</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('EmployerWorkspaceLayout', () => {
  beforeEach(() => {
    window.localStorage.clear()
    profileQueryState.data = {
      public_id: 'rec_sidebar',
      onboarding: {
        email_verified: false,
        phone_verified: false,
        company_linked: false,
        business_doc_submitted: false,
        business_doc_approved: false,
        candidate_dpa_submitted: false,
        dpa_accepted: false,
      },
    }
    useEmployerReadiness.mockImplementation(() => ({
      profile: profileQueryState.data,
      profileQuery: { isSuccess: true, refetch: vi.fn() },
      readiness: {
        jobWorkspaceReady: true,
        verificationApproved: false,
        candidateDataAccess: false,
        dpaStatus: 'outdated',
        blockers: [{
          code: 'dpa_outdated',
          capabilities: ['candidate_data'],
          message: 'Chấp thuận DPA không còn là phiên bản hiện hành.',
          action: 'accept_dpa',
        }],
      },
      isAccessError: false,
      isChecking: false,
    }))
  })

  it('collapses the sidebar to an icon rail and remembers it', async () => {
    const user = userEvent.setup()
    renderLayout()
    const shell = screen.getByTestId('employer-workspace')
    expect(shell).toHaveAttribute('data-collapsed', 'false')
    await user.click(screen.getByRole('button', { name: 'Thu gọn menu' }))
    expect(shell).toHaveAttribute('data-collapsed', 'true')
    expect(window.localStorage.getItem('employer-sidebar-collapsed')).toBe('1')
    expect(screen.getByRole('link', { name: 'Thông tin tài khoản' })).toBeInTheDocument()
  })

  it('shows the three-level account verification from the sidebar', async () => {
    const user = userEvent.setup()
    renderLayout()
    expect(screen.getByText('Cấp 0/3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết cấp xác thực tài khoản' }))
    expect(await screen.findByText('Vui lòng thực hiện các bước xác thực dưới đây:')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Xác thực số điện thoại/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cập nhật thông tin công ty/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Xác thực Giấy đăng ký doanh nghiệp/ })).toBeInTheDocument()
  })

  it('keeps level 1 while submitted business documents await approval', async () => {
    const user = userEvent.setup()
    profileQueryState.data.onboarding = {
      ...profileQueryState.data.onboarding,
      email_verified: true,
      phone_verified: true,
      company_linked: true,
      business_doc_submitted: true,
      business_doc_approved: false,
      no_report_history: true,
    }
    renderLayout()
    expect(screen.getByText('Cấp 1/3')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết cấp xác thực tài khoản' }))
    expect(await screen.findByText(/Hoàn thành 33%/)).toBeInTheDocument()
  })

  it('drops from level 3 after verification is revoked', () => {
    profileQueryState.data.onboarding = {
      ...profileQueryState.data.onboarding,
      email_verified: true,
      phone_verified: true,
      company_linked: true,
      business_doc_submitted: true,
      business_doc_approved: true,
      no_report_history: true,
    }
    profileQueryState.data.verification_case = { status: 'revoked' }
    renderLayout()
    expect(screen.queryByText('Cấp 3/3')).not.toBeInTheDocument()
  })

  it('offers only settings and sign-out in the account menu', async () => {
    const user = userEvent.setup()
    renderLayout()
    await user.click(screen.getByRole('button', { name: 'Mở menu tài khoản' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Cài đặt tài khoản', 'Đăng xuất'])
  })
})

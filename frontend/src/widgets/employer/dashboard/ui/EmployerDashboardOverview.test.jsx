import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerDashboardOverview from './EmployerDashboardOverview'

const { getBanners, getEmployerDashboard, getInterviews, readinessState, useSession } = vi.hoisted(() => ({
  getBanners: vi.fn(),
  getEmployerDashboard: vi.fn(),
  getInterviews: vi.fn(),
  readinessState: {
    readiness: {
      jobWorkspaceReady: true,
      candidateDataAccess: true,
      blockers: [],
    },
    profileQuery: { refetch: vi.fn() },
    isChecking: false,
    isAccessError: false,
    canAccessCandidateData: true,
  },
  useSession: vi.fn(),
}))

vi.mock('@/entities/dashboard/employer-dashboard', async (importOriginal) => ({
  ...await importOriginal(),
  getEmployerDashboard,
}))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({
  ...await importOriginal(),
  getInterviews,
}))
vi.mock('@/entities/content/banner/api/banner.api', async (importOriginal) => ({
  ...await importOriginal(),
  getBanners,
}))
vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness: () => readinessState,
}))

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><EmployerDashboardOverview /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('EmployerDashboardOverview', () => {
  beforeEach(() => {
    readinessState.readiness.jobWorkspaceReady = true
    readinessState.readiness.candidateDataAccess = true
    readinessState.readiness.blockers = []
    readinessState.isChecking = false
    readinessState.isAccessError = false
    readinessState.canAccessCandidateData = true
    getInterviews.mockReset().mockResolvedValue([])
    getBanners.mockReset().mockResolvedValue([])
  })
  it('renders the summary, funnel and the missing verification steps', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An', email: 'hr@example.com' } })
    getEmployerDashboard.mockResolvedValue({
      account: {
        public_id: '48261937',
        verification: {
          email_verified: true,
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: false,
          candidate_dpa_submitted: false,
          dpa_accepted: false,
          representative_verified: false,
          first_job_posted: true,
        },
      },
      summary: {
        jobs_active: 2,
        jobs_expiring_soon: 1,
        applications_total: 12,
        applications_new: 4,
        applications_this_week: 5,
        applications_last_week: 2,
        interviews_upcoming: 3,
        interviews_today: 1,
      },
      funnel: { received: 12, shortlisted: 4, interviewed: 2, accepted: 1, rejected: 3 },
      recent_jobs: [],
      recent_applications: [],
    })

    renderDashboard()

    expect(await screen.findByRole('heading', { level: 1, name: /Xin chào, Nguyễn An/ })).toBeInTheDocument()
    const funnel = await screen.findByRole('list', { name: 'Phễu tuyển dụng' })
    expect(within(funnel).getAllByRole('listitem').map((item) => item.firstChild.textContent)).toEqual([
      'Nhận hồ sơ: 12', 'Phù hợp: 4', 'Phỏng vấn: 2', 'Trúng tuyển: 1', 'Không phù hợp: 3',
    ])
    expect(within(funnel).getByText('33,3%')).toBeInTheDocument()

    // One verification block lists only the missing steps, with one primary action.
    // Mọi bước là thẻ trong một hàng: bước xong có dấu, bước cần làm đầu tiên được đánh dấu.
    const steps = screen.getByRole('list', { name: 'Các bước xác thực' })
    expect(within(steps).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Xác thực số điện thoại (đã xong)', 'Cập nhật công ty (đã xong)', 'Nộp giấy tờ đại diện',
      'Nộp văn bản DLCN', 'Đồng ý thỏa thuận DPA', 'Đăng tin tuyển dụng đầu tiên (đã xong)',
    ])
    expect(within(steps).getByRole('link', { name: 'Nộp giấy tờ đại diện' })).toHaveAttribute('aria-current', 'step')
    expect(within(steps).getByRole('link', { name: 'Nộp văn bản DLCN' })).not.toHaveAttribute('target')
    expect(screen.getByText('3/6 bước')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Hoàn thiện workspace tuyển dụng' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.queryByText('Xác thực địa chỉ email')).not.toBeInTheDocument()

    const metrics = screen.getByLabelText('Số liệu tuyển dụng')
    expect(within(metrics).getByText('1 tin hết hạn trong 7 ngày tới')).toBeInTheDocument()
    expect(within(metrics).getByText('Trên tổng 12 hồ sơ')).toBeInTheDocument()
    expect(within(metrics).getByText('Tăng 3 so với 7 ngày trước')).toBeInTheDocument()
    expect(within(metrics).getByText('Hôm nay: 1 buổi')).toBeInTheDocument()
    // Header action and the empty recent-jobs panel follow the same readiness target.
    screen.getAllByRole('link', { name: /Đăng tin mới/ }).forEach((link) => (
      expect(link).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
    ))
    expect(screen.getByRole('link', { name: 'Quản lý hồ sơ' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen')
  })

  it('shows the promo banners independently of the dashboard request', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getBanners.mockResolvedValue([{ id: 1, kind: 'image', title: 'Ưu đãi Tết', image_url: '/media/b.webp', cta_url: 'https://procv.site/uu-dai' }])
    getEmployerDashboard.mockRejectedValue(new Error('offline'))

    renderDashboard()

    const banner = await screen.findByRole('link', { name: 'Ưu đãi Tết' })
    expect(banner).toHaveAttribute('target', '_blank')
    expect(getBanners).toHaveBeenCalledWith('employer_dashboard')
  })

  it('lists recent jobs with their pipeline, applications and upcoming interviews', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getEmployerDashboard.mockResolvedValue({
      account: { verification: Object.fromEntries(['phone_verified', 'company_linked', 'business_doc_current', 'candidate_dpa_submitted', 'dpa_accepted'].map((key) => [key, true])) },
      summary: {},
      recent_jobs: [{
        public_id: 'job_1',
        title: 'Frontend Engineer',
        status: 'hidden',
        status_label: 'Bị ẩn',
        view_count: 40,
        created_at: '2026-08-01T09:00:00Z',
        pipeline: { received: 3, shortlisted: 2, interviewed: 1, accepted: 0, rejected: 1 },
      }],
      recent_applications: [{ public_id: 'app_1', candidate_name: 'Trần Bình', job_public_id: 'job_1', job_title: 'Frontend Engineer', status: 'interviewed', applied_at: '2026-08-02T09:00:00Z' }],
    })
    getInterviews.mockResolvedValue([
      {
        public_id: 'itv_1',
        starts_at: '2026-08-05T02:00:00Z',
        duration_minutes: 60,
        display_status: 'confirmed',
        round_name: 'Phỏng vấn kỹ thuật',
        candidate: { name: 'Lê Hoa' },
        job: { title: 'Frontend Engineer' },
      },
      { public_id: 'itv_2', starts_at: '2026-08-01T02:00:00Z', display_status: 'done', candidate: { name: 'Đã xong' }, job: {} },
    ])
    renderDashboard()

    const job = await screen.findByRole('link', { name: 'Frontend Engineer' })
    expect(job).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(job).not.toHaveAttribute('target')
    expect(screen.getByText('Bị ẩn')).toBeInTheDocument()
    const pipeline = screen.getByRole('list', { name: 'Tiến độ hồ sơ' })
    expect(within(pipeline).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '3Nhận hồ sơ', '2Phù hợp', '1Phỏng vấn', '0Trúng tuyển', '1Không phù hợp',
    ])
    expect(getInterviews).toHaveBeenCalledWith(expect.objectContaining({ status: 'proposed,accepted,reschedule_requested' }))
    expect(await screen.findByRole('link', { name: 'Lê Hoa' })).toHaveAttribute('href', '/tuyendung/app/lich-phong-van?itv=itv_1')
    expect(screen.queryByText('Đã xong')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Trần Bình' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1')
    expect(screen.getByText('Phỏng vấn', { selector: '.ds-badge__text' })).toBeInTheDocument()
    // Everything verified and candidate data open: no verification block.
    expect(screen.queryByRole('heading', { name: 'Hoàn thiện workspace tuyển dụng' })).not.toBeInTheDocument()
  })

  it('shows a visible warning after recruiter verification is revoked', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getEmployerDashboard.mockResolvedValue({
      account: {
        public_id: '71938264',
        recruiter_verification_status: 'revoked',
        verification: { representative_verified: true },
      },
      summary: {},
      recent_jobs: [],
      recent_applications: [],
    })
    renderDashboard()

    expect(await screen.findByText('Xác thực nhà tuyển dụng đã bị thu hồi')).toBeVisible()
    expect(screen.getByText(/không có nghĩa xác thực tài khoản còn hiệu lực/)).toBeVisible()
  })

  it('keeps aggregates but never mounts cached recent candidate PII when access is denied', async () => {
    readinessState.readiness.candidateDataAccess = false
    readinessState.readiness.blockers = [{
      code: 'dpa_outdated',
      capabilities: ['candidate_data'],
      message: 'Chấp thuận DPA không còn là phiên bản hiện hành.',
      action: 'accept_current_dpa',
    }]
    readinessState.canAccessCandidateData = false
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getEmployerDashboard.mockResolvedValue({
      account: { verification: {} },
      summary: { applications_total: 12 },
      recent_jobs: [],
      recent_applications: [{
        public_id: 'application_1',
        candidate_name: 'Nguyễn Minh Anh',
        job_title: 'Frontend Engineer',
        status: 'submitted',
        applied_at: '2026-08-01T09:00:00Z',
      }],
    })

    renderDashboard()

    expect(await screen.findByText('Trên tổng 12 hồ sơ')).toBeInTheDocument()
    expect(screen.queryByText('Nguyễn Minh Anh')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Ứng viên mới nhất' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Lịch phỏng vấn sắp tới' })).not.toBeInTheDocument()
    expect(getInterviews).not.toHaveBeenCalled()
    // The verification block and the gated panel both explain the blocker and how to fix it.
    expect(screen.getAllByText('Chấp thuận DPA không còn là phiên bản hiện hành.').length)
      .toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Cập nhật DPA hiện hành' })[0])
      .toHaveAttribute('href', '/tuyendung/app/cai-dat/bao-ve-du-lieu-ca-nhan')
  })
})

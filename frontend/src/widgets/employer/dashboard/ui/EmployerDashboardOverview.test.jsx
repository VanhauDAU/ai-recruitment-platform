import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerDashboardOverview from './EmployerDashboardOverview'

const { getEmployerDashboard, readinessState, useSession } = vi.hoisted(() => ({
  getEmployerDashboard: vi.fn(),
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
  })
  it('renders the summary, trend, funnel and the missing verification steps', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An', email: 'hr@example.com' } })
    getEmployerDashboard.mockResolvedValue({
      account: {
        public_id: '48261937',
        company_name: 'Công ty Acme',
        company_size: '25-99',
        work_location_name: 'Hà Nội',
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
        applications_total: 12,
        applications_new: 4,
        applications_shortlisted: 3,
        applications_interviewed: 1,
        job_views: 240,
      },
      funnel: { received: 12, shortlisted: 4, interviewed: 2, accepted: 1, rejected: 3 },
      application_activity: Array.from({ length: 7 }, (_, index) => ({ date: `2026-07-${String(12 + index).padStart(2, '0')}`, count: index })),
      recent_jobs: [],
      recent_applications: [],
    })

    renderDashboard()

    expect(await screen.findByRole('heading', { level: 1, name: /Xin chào, Nguyễn An/ })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Xu hướng hồ sơ ứng tuyển' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Biểu đồ đường cong hồ sơ ứng tuyển 7 ngày/ })).toBeInTheDocument()
    const funnel = screen.getByRole('list', { name: 'Phễu tuyển dụng' })
    expect(within(funnel).getAllByRole('progressbar').map((bar) => bar.getAttribute('aria-label'))).toEqual([
      'Nhận hồ sơ: 12', 'Phù hợp: 4', 'Phỏng vấn: 2', 'Trúng tuyển: 1', 'Không phù hợp: 3',
    ])
    expect(within(funnel).getByText('33,3%')).toBeInTheDocument()

    // One verification block lists only the missing steps, with one primary action.
    const steps = screen.getByRole('list', { name: 'Các bước xác thực' })
    expect(within(steps).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Nộp giấy tờ đại diện', 'Nộp văn bản DLCN', 'Đồng ý thỏa thuận DPA',
    ])
    expect(within(steps).getByRole('link', { name: 'Nộp văn bản DLCN' })).not.toHaveAttribute('target')
    expect(screen.getByText('2/5 bước')).toBeInTheDocument()
    expect(screen.queryByText('Xác thực địa chỉ email')).not.toBeInTheDocument()

    expect(screen.getByText('Công ty Acme')).toBeInTheDocument()
    expect(screen.getByText('48261937')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sao chép mã 48261937' })).toBeInTheDocument()
    expect(screen.getByText('240')).toBeInTheDocument()
    expect(screen.getByText('5% chuyển đổi thành hồ sơ')).toBeInTheDocument()
    // Header action and the empty recent-jobs panel follow the same readiness target.
    screen.getAllByRole('link', { name: /Đăng tin mới/ }).forEach((link) => (
      expect(link).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
    ))
    expect(screen.getByRole('link', { name: 'Quản lý hồ sơ' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen')
  })

  it('lists recent jobs and applications with their status badges and in-app links', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getEmployerDashboard.mockResolvedValue({
      account: { verification: Object.fromEntries(['phone_verified', 'company_linked', 'business_doc_current', 'candidate_dpa_submitted', 'dpa_accepted'].map((key) => [key, true])) },
      summary: {},
      recent_jobs: [{ public_id: 'job_1', title: 'Frontend Engineer', status: 'hidden', status_label: 'Bị ẩn', application_count: 3, view_count: 40, created_at: '2026-08-01T09:00:00Z' }],
      recent_applications: [{ public_id: 'app_1', candidate_name: 'Trần Bình', job_public_id: 'job_1', job_title: 'Frontend Engineer', status: 'interviewed', applied_at: '2026-08-02T09:00:00Z' }],
    })
    renderDashboard()

    const job = await screen.findByRole('link', { name: 'Frontend Engineer' })
    expect(job).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(job).not.toHaveAttribute('target')
    expect(screen.getByText('Bị ẩn')).toBeInTheDocument()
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
        company_name: 'Công ty Acme',
        recruiter_verification_status: 'revoked',
        verification: { representative_verified: true },
      },
      summary: {},
      application_activity: [],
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

    expect((await screen.findAllByText('12')).length).toBeGreaterThan(0)
    expect(screen.queryByText('Nguyễn Minh Anh')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Ứng viên mới nhất' })).not.toBeInTheDocument()
    // The verification block and the gated panel both explain the blocker and how to fix it.
    expect(screen.getAllByText('Chấp thuận DPA không còn là phiên bản hiện hành.').length)
      .toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: 'Cập nhật DPA hiện hành' })[0])
      .toHaveAttribute('href', '/tuyendung/app/cai-dat/bao-ve-du-lieu-ca-nhan')
  })
})

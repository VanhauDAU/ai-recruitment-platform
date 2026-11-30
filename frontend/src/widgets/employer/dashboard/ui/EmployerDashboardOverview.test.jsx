import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerDashboardOverview from './EmployerDashboardOverview'
import { DashboardVerificationJourney } from './DashboardWelcomeSections'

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

vi.mock('@/entities/dashboard/employer-dashboard', () => ({ getEmployerDashboard }))
vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness: () => readinessState,
}))

function renderOverview() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <EmployerDashboardOverview />
      </MemoryRouter>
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

  it('shows five main verification steps and keeps the first-job action separate', () => {
    render(
      <MemoryRouter>
        <DashboardVerificationJourney
          displayName="Nguyễn An"
          hasPassword
          jobWorkspaceReady
          verification={{
            phone_verified: true,
            company_linked: true,
            business_doc_current: true,
            candidate_dpa_submitted: true,
            dpa_accepted: false,
          }}
        />
      </MemoryRouter>,
    )

    expect(within(screen.getByLabelText('Các bước xác thực')).getAllByRole('link')).toHaveLength(5)
    expect(screen.getByLabelText('Đăng tin tuyển dụng đầu tiên')).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
  })

  it('hides the workspace checklist once every verification step is done', () => {
    render(
      <MemoryRouter>
        <DashboardVerificationJourney
          hasPassword
          jobWorkspaceReady
          verification={{
            phone_verified: true,
            company_linked: true,
            business_doc_current: true,
            candidate_dpa_submitted: true,
            dpa_accepted: true,
          }}
        />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('heading', { name: 'Hoàn thiện workspace tuyển dụng' })).not.toBeInTheDocument()
  })

  it('renders compact header, active campaigns with 3 jobs & 6 CV statuses, interviews, due tasks, and keeps funnel', async () => {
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
      application_activity: Array.from({ length: 7 }, (_, index) => ({
        date: `2026-07-${String(12 + index).padStart(2, '0')}`,
        count: index,
      })),
      active_campaigns_total: 2,
      active_campaigns: [
        {
          public_id: 'camp_1',
          name: 'Chiến dịch Tech Quý 4',
          status: 'active',
          start_date: '2026-11-01',
          target_date: '2026-12-31',
          is_continuous: false,
          headcount: 5,
          job_count: 4,
          active_job_count: 3,
          candidate_count: 10,
          application_count: 12,
          unviewed_count: 2,
          accepted_count: 1,
          jobs: [
            {
              public_id: 'job_1',
              code: 'JB100001',
              title: 'Frontend Engineer',
              status: 'active',
              status_label: 'Đang tuyển',
              is_expired: false,
              created_at: '2026-11-10T08:00:00Z',
              deadline: '2026-12-20',
              closes_on: '2026-12-20',
              view_count: 95,
              application_summary: {
                total: 9,
                by_status: {
                  submitted: 2,
                  viewed: 1,
                  shortlisted: 3,
                  interviewed: 1,
                  accepted: 1,
                  rejected: 1,
                  withdrawn: 0,
                },
              },
            },
            {
              public_id: 'job_2',
              code: 'JB100002',
              title: 'Backend Engineer',
              status: 'active',
              status_label: 'Đang tuyển',
              is_expired: false,
              created_at: '2026-11-09T08:00:00Z',
              deadline: null,
              closes_on: null,
              view_count: 42,
              application_summary: { total: 3, by_status: { submitted: 1, viewed: 0, shortlisted: 1, interviewed: 1, accepted: 0, rejected: 0, withdrawn: 0 } },
            },
            {
              public_id: 'job_3',
              code: 'JB100003',
              title: 'QA Engineer',
              status: 'active',
              status_label: 'Đang tuyển',
              is_expired: false,
              created_at: '2026-11-08T08:00:00Z',
              deadline: null,
              closes_on: null,
              view_count: 15,
              application_summary: { total: 0, by_status: {} },
            },
          ],
        },
      ],
      upcoming_interviews: [
        {
          public_id: 'itv_1',
          conversation_public_id: 'cnv_1',
          application_public_id: 'app_1',
          candidate_name: 'Trần Minh Khôi',
          candidate_avatar_url: null,
          job_public_id: 'job_1',
          job_title: 'Frontend Engineer',
          starts_at: '2026-11-30T18:00:00Z',
          ends_at: '2026-11-30T19:00:00Z',
          duration_minutes: 60,
          timing_state: 'ongoing',
          mode: 'online',
          location: '',
          meeting_url: 'https://meet.example.com/procv',
          status: 'accepted',
        },
      ],
      due_tasks: [
        {
          id: 'job_expiring:job_1',
          kind: 'job_expiring',
          subject_public_id: 'job_1',
          subject_title: 'Frontend Engineer',
          due_at: '2026-12-01T16:59:59Z',
          due_date: '2026-12-01',
          count: null,
          urgency: 'high',
        },
        {
          id: 'campaign_ending:camp_1',
          kind: 'campaign_ending',
          subject_public_id: 'camp_1',
          subject_title: 'Chiến dịch Tech Quý 4',
          due_at: '2026-12-03T16:59:59Z',
          due_date: '2026-12-03',
          count: null,
          urgency: 'medium',
        },
        {
          id: 'application_response_due:job_1',
          kind: 'application_response_due',
          subject_public_id: 'job_1',
          subject_title: 'Frontend Engineer',
          due_at: '2026-12-01T12:00:00Z',
          due_date: '2026-12-01',
          count: 2,
          urgency: 'high',
        },
        {
          id: 'interview_decision_due:job_2',
          kind: 'interview_decision_due',
          subject_public_id: 'job_2',
          subject_title: 'Backend Engineer',
          due_at: '2026-12-02T12:00:00Z',
          due_date: '2026-12-02',
          count: 1,
          urgency: 'medium',
        },
      ],
      flash_badge: { enabled: true, qualified: false, criteria: [] },
    })

    renderOverview()

    expect(await screen.findByRole('heading', { name: /Xin chào, Nguyễn An/ })).toBeInTheDocument()
    // Các cụm cũ và Huy hiệu Sấm Chớp / Hồ sơ công ty đã được gỡ khỏi Bảng tin.
    expect(screen.queryByRole('heading', { name: 'Việc cần xử lý' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tin tuyển dụng gần đây' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Ứng viên mới nhất' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Huy hiệu Sấm Chớp' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Công ty Acme' })).not.toBeInTheDocument()

    // Cụm Chiến dịch tuyển dụng + 3 tin + 6 trạng thái CV.
    const campaignsSection = screen.getByRole('region', { name: /Chiến dịch tuyển dụng/ })
    expect(within(campaignsSection).getByText('Chiến dịch đang chạy cùng các tin tuyển dụng mới')).toBeInTheDocument()
    expect(within(campaignsSection).getByRole('link', { name: 'Chiến dịch Tech Quý 4' })).toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_1')
    const frontendJobRow = within(campaignsSection).getByTestId('dashboard-campaign-job-job_1')
    expect(within(frontendJobRow).getByRole('link', { name: 'Frontend Engineer' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(within(frontendJobRow).queryByText('Đang tuyển')).not.toBeInTheDocument()
    expect(within(frontendJobRow).getByRole('link', { name: 'Tin tuyển dụng' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(within(campaignsSection).getByRole('link', { name: /Xem tất cả 4 tin tuyển dụng/ })).toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_1?active_tab=job')
    expect(within(frontendJobRow).getByRole('link', { name: /Tổng CV/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1')
    expect(within(frontendJobRow).getByRole('link', { name: /Mới/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=submitted')
    expect(within(frontendJobRow).getByRole('link', { name: /Đã xem/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=viewed')
    expect(within(frontendJobRow).getByRole('link', { name: /Phù hợp/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=shortlisted')
    expect(within(frontendJobRow).getByRole('link', { name: /Phỏng vấn/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=interviewed')
    expect(within(frontendJobRow).getByRole('link', { name: /Trúng tuyển/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=accepted')
    expect(within(frontendJobRow).getByRole('link', { name: /Không phù hợp/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_1&status=rejected')

    // Biểu đồ nằm trên cụm Chiến dịch tuyển dụng.
    const funnelHeading = screen.getByRole('heading', { name: 'Phễu tuyển dụng' })
    expect(
      Boolean(funnelHeading.compareDocumentPosition(campaignsSection) & Node.DOCUMENT_POSITION_FOLLOWING),
    ).toBe(true)

    // Cụm Lịch phỏng vấn & Công việc sắp đến hạn ở cột 2.
    const interviewsSection = screen.getByRole('region', { name: /Lịch phỏng vấn/ })
    expect(within(interviewsSection).getByText('Trần Minh Khôi')).toBeInTheDocument()
    expect(within(interviewsSection).getByText('Đang diễn ra')).toBeInTheDocument()
    expect(within(interviewsSection).getByRole('link', { name: 'Hội thoại' })).toHaveAttribute('href', '/tuyendung/app/procv-connect/cnv_1')
    expect(within(interviewsSection).getByRole('link', { name: 'Vào họp' })).toHaveAttribute('href', 'https://meet.example.com/procv')

    const tasksSection = screen.getByRole('region', { name: /Công việc sắp đến hạn/ })
    expect(within(tasksSection).getByText('Tin sắp hết hạn nhận CV')).toBeInTheDocument()
    expect(within(tasksSection).getByText('Chiến dịch sắp kết thúc')).toBeInTheDocument()
    expect(within(tasksSection).getByText('2 hồ sơ sắp quá hạn phản hồi')).toBeInTheDocument()
    expect(within(tasksSection).getByText('1 hồ sơ chờ kết quả phỏng vấn')).toBeInTheDocument()
    expect(within(tasksSection).getByRole('link', { name: 'Xem tin' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(within(tasksSection).getByRole('link', { name: 'Xem chiến dịch' })).toHaveAttribute('href', '/tuyendung/app/chien-dich/camp_1')

    // Giữ nguyên Phễu tuyển dụng và xu hướng.
    expect(screen.getByRole('heading', { name: 'Xu hướng hồ sơ ứng tuyển' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Phễu tuyển dụng' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Phễu tuyển dụng: Nhận hồ sơ: 12, Phù hợp: 4, Phỏng vấn: 2, Trúng tuyển: 1, Không phù hợp: 3' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Đăng tin mới/ })[0]).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
    expect(screen.getByRole('link', { name: /Quản lý hồ sơ/ })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen')
  })

  it('renders exact empty states for interviews and due tasks when none exist', async () => {
    useSession.mockReturnValue({ user: { full_name: 'Nguyễn An' } })
    getEmployerDashboard.mockResolvedValue({
      account: {
        public_id: '35172946',
        company_name: 'Công ty Acme',
        recruiter_verification_status: 'approved',
        verification: { representative_verified: true },
      },
      summary: {},
      application_activity: [],
      active_campaigns: [],
      active_campaigns_total: 0,
      upcoming_interviews: [],
      due_tasks: [],
    })

    renderOverview()

    expect(await screen.findByText('Chưa có chiến dịch đang chạy')).toBeInTheDocument()
    expect(screen.getByText('Không có lịch phỏng vấn sắp tới')).toBeInTheDocument()
    expect(screen.getByText('Không có việc làm nào cần chú ý')).toBeInTheDocument()
    expect(screen.getByText('Nhà tuyển dụng đã xác thực')).toBeInTheDocument()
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
      active_campaigns: [],
      active_campaigns_total: 0,
      upcoming_interviews: [],
      due_tasks: [],
    })

    renderOverview()

    expect(await screen.findByText('Xác thực nhà tuyển dụng đã bị thu hồi')).toBeVisible()
    expect(screen.getByText(/không có nghĩa xác thực tài khoản còn hiệu lực/)).toBeVisible()
  })

  it('keeps campaign aggregates but hides interview PII when candidate data access is denied', async () => {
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
      active_campaigns_total: 1,
      active_campaigns: [
        {
          public_id: 'camp_protected',
          name: 'Chiến dịch bảo vệ PII',
          status: 'active',
          is_continuous: true,
          job_count: 1,
          active_job_count: 1,
          candidate_count: 5,
          application_count: 12,
          unviewed_count: 3,
          accepted_count: 0,
          jobs: [
            {
              public_id: 'job_protected',
              code: 'JB999999',
              title: 'Security Engineer',
              status: 'active',
              created_at: '2026-11-01T09:00:00Z',
              view_count: 20,
              application_summary: { total: 12, by_status: { submitted: 3 } },
            },
          ],
        },
      ],
      upcoming_interviews: [
        {
          public_id: 'itv_hidden',
          conversation_public_id: 'cnv_hidden',
          application_public_id: 'app_hidden',
          candidate_name: 'Nguyễn Minh Anh',
          job_public_id: 'job_protected',
          job_title: 'Security Engineer',
          starts_at: '2026-12-02T09:00:00Z',
          ends_at: '2026-12-02T10:00:00Z',
          duration_minutes: 60,
          timing_state: 'upcoming',
          mode: 'online',
          status: 'accepted',
        },
      ],
      due_tasks: [],
    })

    renderOverview()

    expect((await screen.findAllByText('12')).length).toBeGreaterThan(0)
    expect(screen.getByText('Chiến dịch bảo vệ PII')).toBeInTheDocument()
    expect(screen.queryByText('Nguyễn Minh Anh')).not.toBeInTheDocument()
    expect(screen.getAllByText('Chấp thuận DPA không còn là phiên bản hiện hành.').length)
      .toBeGreaterThan(0)
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { useAdminDashboard } from '../model/use-admin-dashboard'
import AdminDashboardControls from './AdminDashboardControls'
import AdminDashboardOverview from './AdminDashboardOverview'

const { getAdminDashboard } = vi.hoisted(() => ({ getAdminDashboard: vi.fn() }))

vi.mock('@/entities/dashboard/admin-dashboard', async (importOriginal) => ({
  ...await importOriginal(),
  getAdminDashboard,
}))
vi.mock('recharts', async (importOriginal) => ({
  ...await importOriginal(),
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
}))

const zeroReports = { new: 0, upheld: 0, dismissed: 0 }
const payload = {
  generated_at: '2026-11-16T03:00:00Z',
  period: { days: 7, start: '2026-11-10', end: '2026-11-16' },
  queues: [
    { key: 'job_reports', count: 0, overdue: 0, oldest_at: null, sla_hours: 48 },
    { key: 'company_reports', count: 0, overdue: 0, oldest_at: null, sla_hours: 48 },
  ],
  kpis: {
    candidates: { current: 3, previous: 2 },
    employers: { current: 0, previous: 0 },
    jobs: { current: 1, previous: 4 },
    applications: { current: 0, previous: 0 },
    views: { current: 0, previous: 0 },
  },
  activity: Array.from({ length: 7 }, (_, index) => ({
    date: `2026-11-${10 + index}`, candidates: 0, employers: 0, jobs: 0, applications: 0, views: 0,
  })),
  activity_previous: Array.from({ length: 7 }, (_, index) => ({
    date: `2026-11-0${3 + index}`, candidates: 0, employers: 0, jobs: 0, applications: 0, views: 0,
  })),
  totals: { candidates: 10, employers: 2, companies: 1, jobs_active: 4 },
  jobs: { states: { draft: 0, active: 4, hidden: 0, expired: 0, closed: 0 }, held: 0, without_applications: 4, expiring_soon: 0 },
  applications: {
    funnel: { submitted: 0, viewed: 0, shortlisted: 0, interviewed: 0, accepted: 0, rejected: 0, withdrawn: 0 },
    avg_first_view_hours: null,
    stale_unviewed: 0,
  },
  trust: { job_reports: zeroReports, company_reports: zeroReports, restricted_accounts: { candidates: 0, employers: 0 }, compliance_holds_active: 0 },
  content: { knowledge_review_overdue: 0 },
  top_categories: [],
  ai: {
    match_analyses: { total: 0, succeeded: 0, failed: 0 },
    generation: { invocations: 0, failures: 0, total_tokens: 0, cost_usd: 0, avg_latency_ms: null },
  },
  engagement: {
    active_users: { candidates: 0, employers: 0 },
    cvs_created: { current: 0, previous: 0 },
    messages: { current: 0, previous: 0 },
    interviews: { current: 0, previous: 0 },
  },
  market: { locations: [], salary_bands: [], experience: [], work_types: [], employment_types: [] },
  application_hours: [],
  top_companies: [],
}

const busy = {
  ...payload,
  kpis: {
    ...payload.kpis,
    applications: { current: 30, previous: 20 },
    views: { current: 600, previous: 800 },
  },
  market: {
    ...payload.market,
    locations: [
      { name: 'Thành phố Hà Nội', active_jobs: 12, applications: 30 },
      { name: 'Tỉnh Ninh Bình', active_jobs: 3, applications: 0 },
    ],
    experience: [{ key: 'none', count: 3 }, { key: 'under_1', count: 1 }],
  },
  application_hours: [
    { weekday: 2, hour: 9, count: 8 },
    { weekday: 5, hour: 20, count: 2 },
  ],
  top_companies: [{ public_id: 'co_1', company_name: 'Công ty Alpha', logo_url: '', active_jobs: 4, applications: 30 }],
  jobs: { ...payload.jobs, states: { draft: 2, active: 12, hidden: 1, expired: 4, closed: 1 } },
  applications: {
    ...payload.applications,
    funnel: { submitted: 30, viewed: 24, shortlisted: 9, interviewed: 4, accepted: 1, rejected: 6, withdrawn: 2 },
  },
}

function Dashboard() {
  const dashboard = useAdminDashboard()
  return (
    <>
      <AdminDashboardControls {...dashboard} />
      <AdminDashboardOverview query={dashboard.query} />
    </>
  )
}

function renderDashboard(url = '/quan-tri/tong-quan?period=7') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Dashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AdminDashboardOverview', () => {
  it('reads the period from the URL and shows empty states instead of blank panels', async () => {
    getAdminDashboard.mockResolvedValue(payload)
    renderDashboard()

    const queue = (await screen.findByRole('heading', { name: 'Cần xử lý' })).closest('section')
    expect(getAdminDashboard).toHaveBeenCalledWith(7, expect.anything())
    expect(within(queue).getByText(/Đã xử lý hết\. Hàng chờ mới/)).toBeInTheDocument()
    expect(screen.getByText('Chưa có hồ sơ nào được nộp trong kỳ này.')).toBeInTheDocument()
    expect(screen.getByText('Chưa có tin đang tuyển nào được gắn ngành nghề.')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText('75%')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /tin đang hiển thị cho ứng viên/ })).toHaveAttribute(
      'href',
      '/quan-tri/duyet-tin?job_scope=active',
    )
  })

  it('explains market, behaviour and conversion blocks in plain words', async () => {
    getAdminDashboard.mockResolvedValue(busy)
    renderDashboard()

    const kpis = await screen.findByRole('list', { name: 'Chỉ số 7 ngày qua' })
    expect(within(kpis).getByText('5%')).toBeInTheDocument()
    expect(screen.getByText('Hà Nội dẫn đầu với 12 tin đang tuyển')).toBeInTheDocument()
    expect(screen.getByText('2,5 hồ sơ/tin')).toBeInTheDocument()
    expect(screen.getByText('Cao điểm: Thứ Ba, 9–10 giờ · Thứ Ba đông nhất tuần')).toBeInTheDocument()
    expect(screen.getByText(/80% nộp trong giờ hành chính/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Công ty Alpha/ })).toHaveAttribute('href', '/quan-tri/cong-ty/co_1')
  })

  it('draws the application funnel and the job status donut from the payload', async () => {
    getAdminDashboard.mockResolvedValue(busy)
    renderDashboard()

    const funnel = await screen.findByRole('list', { name: 'Phễu ứng tuyển' })
    expect(within(funnel).getAllByRole('listitem').map((item) => item.firstChild.textContent)).toEqual([
      'Nộp hồ sơ: 30', 'NTD đã xem: 24', 'Phù hợp: 9', 'Phỏng vấn: 4', 'Trúng tuyển: 1',
    ])
    expect(within(funnel).getByText('80%')).toBeInTheDocument()
    expect(screen.getByText('Ngoài phễu: 6 hồ sơ bị từ chối, 2 hồ sơ ứng viên đã rút.')).toBeInTheDocument()

    const donut = screen.getByRole('img', { name: /^Tỷ lệ tin theo tình trạng/ })
    expect(donut).toHaveAccessibleName('Tỷ lệ tin theo tình trạng: Đang tuyển 12, Hết hạn 4, Ngừng tuyển 1, Bị ẩn 1, Nháp 2')
    expect(within(donut).getByText('20')).toBeInTheDocument()
    expect(screen.getByText('20 tin trên nền tảng')).toBeInTheDocument()
    expect(await screen.findByText('60%')).toBeInTheDocument()
  })

  it('offers a retry when the dashboard cannot load', async () => {
    getAdminDashboard.mockRejectedValue(new Error('down'))
    renderDashboard('/quan-tri/tong-quan?period=12')

    expect(await screen.findByText('Không tải được số liệu bảng điều khiển.')).toBeInTheDocument()
    expect(getAdminDashboard).toHaveBeenLastCalledWith(30, expect.anything())
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '30 ngày', pressed: true })).toBeInTheDocument()
  })
})

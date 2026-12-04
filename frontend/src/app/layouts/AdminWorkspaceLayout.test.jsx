import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminWorkspaceLayout from './AdminWorkspaceLayout'

const {
  getAdminAccountSummary,
  getAdminQueueSummary,
  useSession,
} = vi.hoisted(() => ({
  getAdminAccountSummary: vi.fn(),
  getAdminQueueSummary: vi.fn(),
  useSession: vi.fn(),
}))
vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/entities/account/admin-account', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminAccountSummary,
}))
vi.mock('@/entities/dashboard/admin-dashboard', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminQueueSummary,
}))
vi.mock('@/entities/system/site-settings', () => ({
  BrandLogo: () => <span>Logo</span>,
}))
vi.mock('@/features/admin/account/verify-admin-mfa', () => ({ AdminReauthGate: () => null }))
vi.mock('@/widgets/common/announcement-strip', () => ({ AnnouncementStrip: () => null }))
// Không mở WebSocket thật trong jsdom; phần nghe sự kiện có test riêng.
vi.mock('@/shared/api/use-realtime', () => ({
  useRealtimeEvents: () => {},
  useRealtimeOpen: () => false,
}))

function LocationProbe() {
  const { pathname, search } = useLocation()
  return <span data-testid="location">{`${pathname}${search}`}</span>
}

const superuser = () => ({
  role: 'admin',
  full_name: 'Hậu Superuser',
  email: 'root@example.com',
  admin_access: { is_superuser: true },
})

function renderLayout(path = '/quan-tri/tong-quan') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={<AdminWorkspaceLayout />}>
            <Route path="*" element={<LocationProbe />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const sidebar = () => within(screen.getByTestId('workspace-sidebar'))

describe('AdminWorkspaceLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    getAdminAccountSummary.mockResolvedValue({ queues: { pending_admin_invitations: 5 } })
    const queue = (key, count, overdue = 0) => ({
      key, count, overdue, oldest_at: '2026-11-15T08:00:00Z', sla_hours: 72,
    })
    getAdminQueueSummary.mockResolvedValue({
      generated_at: '2026-11-16T08:00:00Z',
      queues: [
        queue('recruiter_verification', 3),
        queue('domain_verification', 2),
        queue('company_updates', 7),
        queue('job_reports', 4, 1),
      ],
      knowledge_review_overdue: 0,
    })
  })

  it('hides superuser-only areas from a regular admin and opens the current group', () => {
    useSession.mockReturnValue({
      user: { role: 'admin', full_name: 'Lan Kiểm Duyệt', email: 'moderator@example.com', admin_access: { is_superuser: false } },
      logout: vi.fn(),
    })
    renderLayout('/quan-tri/duyet-tin')

    expect(sidebar().getByRole('button', { name: /Tin tuyển dụng/ })).toHaveAttribute('aria-expanded', 'true')
    expect(sidebar().getByRole('link', { name: 'Tất cả tin' })).toHaveAttribute('aria-current', 'page')
    expect(sidebar().queryByRole('link', { name: 'Cấu hình hệ thống' })).not.toBeInTheDocument()
    expect(sidebar().getByRole('link', { name: /Bảo mật & dữ liệu/ })).toHaveAttribute('href', '/quan-tri/bao-mat')
  })

  it('opens the review queues first and keeps one group open at a time', async () => {
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    expect(sidebar().getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    const queues = await sidebar().findByRole('button', { name: /Cần xử lý/ })
    const content = sidebar().getByRole('button', { name: /Nội dung/ })
    expect(queues).toHaveAttribute('aria-expanded', 'true')
    expect(sidebar().getByRole('link', { name: /^Xác minh tên miền/ })).toHaveAttribute('href', '/quan-tri/nha-tuyen-dung?tab=domain-verification')
    // Hàng chờ đang trống không chiếm chỗ trên sidebar.
    expect(sidebar().queryByRole('link', { name: /Hậu kiểm nội dung/ })).not.toBeInTheDocument()

    await user.click(content)
    expect(content).toHaveAttribute('aria-expanded', 'true')
    expect(queues).toHaveAttribute('aria-expanded', 'false')
    expect(sidebar().getByRole('link', { name: 'Mẫu CV' })).toHaveAttribute('href', '/quan-tri/cv/tong-quan')
    await user.click(content)
    expect(content).toHaveAttribute('aria-expanded', 'false')
  })

  it('splits the menu into overview, records and system blocks with one divider each', async () => {
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    await sidebar().findByRole('button', { name: /Cần xử lý/ })
    const rows = [...screen.getByTestId('workspace-sidebar').querySelector('.ds-nav').children]
    const kinds = rows.map((row) => (row.getAttribute('role') === 'separator' ? '|' : row.querySelector('[aria-expanded]') ? 'G' : 'L'))
    // Tổng quan + Cần xử lý | bốn nhóm dữ liệu liền nhau | Bảo mật, Email và Cấu hình.
    expect(kinds.join('')).toBe('LG|GGGG|LLL')
  })

  it('hides the queue group when nothing is waiting', async () => {
    getAdminQueueSummary.mockResolvedValue({
      generated_at: '2026-11-16T08:00:00Z',
      queues: [{ key: 'privacy_requests', count: 2, overdue: 0, oldest_at: '2026-11-15T08:00:00Z', sla_hours: 72 }],
      knowledge_review_overdue: 0,
    })
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    // Yêu cầu dữ liệu cá nhân vẫn đếm trên mục Bảo mật, nhưng nhóm Cần xử lý không còn mục nào.
    expect(await within(sidebar().getByRole('link', { name: /^Bảo mật & dữ liệu/ })).findByLabelText('2 mục đang chờ')).toBeInTheDocument()
    expect(sidebar().queryByRole('button', { name: /Cần xử lý/ })).not.toBeInTheDocument()
    expect(sidebar().getByRole('button', { name: /Tin tuyển dụng/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('counts queues on their leaves, totals the closed group and marks overdue work', async () => {
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    expect(within(await sidebar().findByRole('link', { name: /^Xác thực NTD/ })).getByLabelText('3 mục đang chờ'))
      .toHaveClass('ds-count--muted')
    expect(sidebar().getByRole('link', { name: /^Báo cáo tin/ })).toContainElement(sidebar().getByLabelText('4 mục đang chờ, có mục quá hạn'))
    const queues = sidebar().getByRole('button', { name: /Cần xử lý/ })
    await user.click(queues)
    expect(within(queues).getByLabelText('16 mục đang chờ, có mục quá hạn')).not.toHaveClass('ds-count--muted')
    expect(screen.getByRole('button', { name: '16 mục cần xử lý, 1 quá hạn' })).toBeInTheDocument()
  })

  it('jumps to any page from the keyboard palette', async () => {
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    await user.keyboard('{Control>}k{/Control}')
    const search = await screen.findByRole('combobox', { name: 'Tìm trang quản trị' })
    await user.type(search, 'ten mien')
    expect(screen.getByRole('option', { name: /Xác minh tên miền/ })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Enter}')

    expect(screen.getByTestId('location')).toHaveTextContent('/quan-tri/nha-tuyen-dung?tab=domain-verification')
  })

  it('shows who is signed in and asks before logging out', async () => {
    const logout = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout })
    renderLayout()

    const account = screen.getByRole('button', { name: 'Menu tài khoản' })
    expect(account).toHaveTextContent('Hậu Superuser')
    expect(account).toHaveTextContent('Superuser')
    await user.click(account)
    await user.click(await screen.findByRole('menuitem', { name: 'Đăng xuất' }))

    const confirmation = await screen.findByRole('dialog', { name: 'Đăng xuất' })
    expect(within(confirmation).getByText(/Bạn có chắc muốn đăng xuất khỏi phiên này/)).toBeInTheDocument()
    expect(logout).not.toHaveBeenCalled()
    await user.click(within(confirmation).getByRole('button', { name: 'Đăng xuất' }))
    expect(logout).toHaveBeenCalledOnce()
  })
})

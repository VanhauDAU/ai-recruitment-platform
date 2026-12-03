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

  it('links every destination and marks the dashboard as the current page', async () => {
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    expect(sidebar().getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    await user.click(sidebar().getByRole('button', { name: /Cần xử lý/ }))
    expect(sidebar().getByRole('link', { name: 'Hậu kiểm nội dung' })).toHaveAttribute('href', '/quan-tri/cong-ty?tab=content-changes')
    await user.click(sidebar().getByRole('button', { name: /Nội dung/ }))
    expect(sidebar().getByRole('link', { name: 'Mẫu CV' })).toHaveAttribute('href', '/quan-tri/cv/tong-quan')
  })

  it('counts queues on their leaves, totals the closed group and marks overdue work', async () => {
    const user = userEvent.setup()
    useSession.mockReturnValue({ user: superuser(), logout: vi.fn() })
    renderLayout()

    const queues = sidebar().getByRole('button', { name: /Cần xử lý/ })
    expect(await within(queues).findByLabelText('16 mục đang chờ, có mục quá hạn')).not.toHaveClass('ds-count--muted')
    await user.click(queues)
    expect(within(sidebar().getByRole('link', { name: /^Xác thực NTD/ })).getByLabelText('3 mục đang chờ'))
      .toHaveClass('ds-count--muted')
    expect(sidebar().getByRole('link', { name: /^Báo cáo tin/ })).toContainElement(sidebar().getByLabelText('4 mục đang chờ, có mục quá hạn'))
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

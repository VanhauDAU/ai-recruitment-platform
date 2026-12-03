import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminActivityPanel from './AdminActivityPanel'

const { getAdminAuditLogs, listSessionHistory, useSession } = vi.hoisted(() => ({
  getAdminAuditLogs: vi.fn(),
  listSessionHistory: vi.fn(),
  useSession: vi.fn(),
}))

vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/features/common/account/session-management', () => ({
  groupSessions: (sessions) => sessions,
  listSessionHistory,
  sessionManagementKeys: { history: ['auth-sessions', 'history'] },
}))
vi.mock('@/entities/account/admin-access', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminAuditLogs,
}))

function adminUser(isSuperuser = false) {
  return {
    email: 'staff@example.com',
    role: 'admin',
    admin_access: { is_superuser: isSuperuser },
  }
}

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AdminActivityPanel />
    </QueryClientProvider>,
  )
}

describe('AdminActivityPanel', () => {
  beforeEach(() => {
    getAdminAuditLogs.mockReset()
    listSessionHistory.mockReset()
    listSessionHistory.mockResolvedValue([])
    getAdminAuditLogs.mockResolvedValue({
      count: 1,
      results: [{
        public_id: 'alog_1',
        action: 'self_password_change',
        source: 'api',
        actor_email: 'staff@example.com',
        actor_identifier: '',
        target_type: 'user',
        target_public_id: 'usr_1',
        payload: {},
        created_at: '2026-07-20T03:00:00Z',
      }],
    })
  })

  it('renders audit rows with the Vietnamese action label', async () => {
    useSession.mockReturnValue({ user: adminUser() })

    renderPanel()

    expect(await screen.findByText('Đổi mật khẩu')).toBeInTheDocument()
    expect(screen.getByText('Giao diện quản trị')).toBeInTheDocument()
  })

  it('hides the system-wide toggle from a regular admin', async () => {
    useSession.mockReturnValue({ user: adminUser() })

    renderPanel()
    await screen.findByText('Đổi mật khẩu')

    expect(screen.queryByLabelText('Xem nhật ký toàn hệ thống')).not.toBeInTheDocument()
    expect(getAdminAuditLogs).toHaveBeenCalledWith(expect.objectContaining({ scope: 'mine' }))
  })

  it('shows the system-wide toggle to a superuser', async () => {
    useSession.mockReturnValue({ user: adminUser(true) })

    renderPanel()
    await screen.findByText('Đổi mật khẩu')

    expect(screen.getByLabelText('Xem nhật ký toàn hệ thống')).toBeInTheDocument()
  })

  it('lists login history including revoked sessions', async () => {
    useSession.mockReturnValue({ user: adminUser() })
    listSessionHistory.mockResolvedValue([
      { id: 's1', device_label: 'Chrome trên macOS', ip_address: '1.2.3.4', created_at: '2026-07-20T03:00:00Z', revoked_at: null, current: true },
      { id: 's2', device_label: 'Safari trên iPhone', ip_address: null, created_at: '2026-07-19T03:00:00Z', revoked_at: '2026-07-19T05:00:00Z', current: false },
    ])

    renderPanel()

    expect(await screen.findByText('Chrome trên macOS')).toBeInTheDocument()
    expect(screen.getByText('Thiết bị này')).toBeInTheDocument()
    expect(screen.getByText('Đã đăng xuất')).toBeInTheDocument()
  })

  it('sorts the audit log on the server by column', async () => {
    useSession.mockReturnValue({ user: adminUser() })

    renderPanel()
    await screen.findByText('Đổi mật khẩu')
    const header = screen.getByRole('columnheader', { name: 'Thao tác' })
    fireEvent.click(within(header).getByRole('button'))

    await waitFor(() => expect(getAdminAuditLogs).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: 'action', page: 1 })))
    expect(header).toHaveAttribute('aria-sort', 'ascending')
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SecurityAuditLog from './SecurityAuditLog'

const { getAdminAuditLogs, getSecurityEvents, useSession } = vi.hoisted(() => ({
  getAdminAuditLogs: vi.fn(),
  getSecurityEvents: vi.fn(),
  useSession: vi.fn(),
}))

vi.mock('@/entities/account/session', () => ({ useSession }))
vi.mock('@/entities/account/admin-access', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminAuditLogs,
}))
vi.mock('@/entities/system/security-event', async (importOriginal) => ({
  ...(await importOriginal()),
  getSecurityEvents,
}))

const AUDIT_ROW = {
  public_id: 'alog_1',
  action: 'self_password_change',
  source: 'api',
  actor_email: 'staff@example.com',
  actor_identifier: 'staff@example.com',
  target_type: 'user',
  target_public_id: 'usr_1',
  payload: {},
  ip: '203.0.113.7',
  user_agent: 'Mozilla/5.0',
  created_at: '2026-12-02T03:00:00Z',
}

function renderPage({ superuser = false, url = '/' } = {}) {
  useSession.mockReturnValue({ user: { role: 'admin', admin_access: { is_superuser: superuser } } })
  return render(withQueryClient(
    <MemoryRouter initialEntries={[url]}>
      <SecurityAuditLog />
    </MemoryRouter>,
  ))
}

describe('SecurityAuditLog', () => {
  beforeEach(() => {
    getAdminAuditLogs.mockReset().mockResolvedValue({ count: 1, results: [AUDIT_ROW] })
    getSecurityEvents.mockReset().mockResolvedValue({
      count: 1,
      results: [{
        id: 1, kind: 'login_failed', severity: 'low', portal: 'candidate', user_email: '',
        ip: '198.51.100.2', country: 'VN', user_agent: '', metadata: { reason: 'bad_password' },
        created_at: '2026-12-02T03:00:00Z',
      }],
    })
  })

  it('shows a regular admin only their own actions, without export or events', async () => {
    renderPage()

    expect(await screen.findByText('203.0.113.7')).toBeInTheDocument()
    expect(getAdminAuditLogs).toHaveBeenCalledWith(expect.objectContaining({ scope: 'mine' }))
    expect(screen.queryByRole('button', { name: 'Xuất CSV' })).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Sự kiện bảo mật' })).not.toBeInTheDocument()
  })

  it('defaults a superuser to the whole system and lists security events on their tab', async () => {
    renderPage({ superuser: true, url: '/?tab=events&kind=login_failed' })

    expect(await screen.findByText('Sai mật khẩu')).toBeInTheDocument()
    expect(getSecurityEvents).toHaveBeenCalledWith(expect.objectContaining({ kind: 'login_failed', page: 1 }))
    expect(getSecurityEvents.mock.calls[0][0]).not.toHaveProperty('q')
  })

  it('sends the superuser scope and opens the row details', async () => {
    renderPage({ superuser: true })
    const actor = await screen.findByText('staff@example.com')
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeInTheDocument()

    await userEvent.click(actor)

    expect(getAdminAuditLogs).toHaveBeenCalledWith(expect.objectContaining({ scope: 'all' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})

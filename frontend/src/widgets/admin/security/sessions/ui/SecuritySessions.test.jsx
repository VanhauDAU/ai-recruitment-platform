import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SecuritySessions from './SecuritySessions'

const api = vi.hoisted(() => ({
  getAdminSessions: vi.fn(),
  getAdminSessionSummary: vi.fn(),
  revokeAdminSessions: vi.fn(),
  revokePortalSessions: vi.fn(),
}))
vi.mock('@/entities/system/security-alert', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const SESSION = {
  id: 's1', portal: 'candidate', user_public_id: '1', user_email: 'uv@example.com', device_label: 'Safari trên iPhone',
  user_agent: 'ua', ip_address: '203.0.113.5', country: 'VN', auth_method: 'password',
  created_at: '2026-12-02T03:00:00Z', last_seen_at: '2026-12-02T03:10:00Z', expires_at: '2026-12-30T03:00:00Z',
}

describe('SecuritySessions', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset())
    api.getAdminSessions.mockResolvedValue({ count: 1, results: [SESSION] })
    api.getAdminSessionSummary.mockResolvedValue({ candidate: { count: 1, users: 1 }, employer: { count: 0, users: 0 }, admin: { count: 2, users: 1 }, total: 3 })
    api.revokeAdminSessions.mockResolvedValue({ revoked: 1 })
    api.revokePortalSessions.mockResolvedValue({ portal: 'candidate', reason: 'x', accounts: 4, sessions: 6 })
  })

  const renderPage = () => render(withQueryClient(<MemoryRouter><SecuritySessions /></MemoryRouter>))

  it('lists live sessions and revokes one, or all from its IP', async () => {
    renderPage()

    expect(await screen.findByText('uv@example.com')).toBeInTheDocument()
    expect(screen.getByText('203.0.113.5 · VN')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thu hồi' }))
    expect(api.revokeAdminSessions).toHaveBeenCalledWith({ session_ids: ['s1'] }, expect.anything())
    await userEvent.click(screen.getByRole('button', { name: 'Thu hồi mọi phiên từ IP này' }))
    expect(api.revokeAdminSessions).toHaveBeenLastCalledWith({ ip: '203.0.113.5' }, expect.anything())
  })

  it('signs out a whole portal with a reason', async () => {
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất toàn cổng' }))
    await userEvent.type(screen.getByLabelText('Lý do'), 'Nghi lộ token')
    await userEvent.click(screen.getAllByRole('button', { name: 'Đăng xuất toàn cổng' }).at(-1))

    await waitFor(() => expect(api.revokePortalSessions).toHaveBeenCalledWith('candidate', 'Nghi lộ token'))
  })
})

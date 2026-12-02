import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SecurityOverview from './SecurityOverview'

vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal()),
  ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 300 }}>{children}</div>,
}))
vi.mock('@/entities/system/security-alert', async (importOriginal) => ({
  ...(await importOriginal()),
  getSecurityOverview: () => Promise.resolve({
    kpis: { failed_logins_24h: 12, failed_logins_7d: 40, blocked_requests_24h: 3, throttled_24h: 1, pii_access_24h: 5, active_ip_blocks: 2, privacy_overdue: 0 },
    alerts: { active: 2, urgent: 1 },
    sessions: { candidate: { count: 3, users: 3 }, employer: { count: 1, users: 1 }, admin: { count: 1, users: 1 }, total: 5 },
    admins: { total: 2, superusers: 1, without_mfa: 1 },
    posture: [{ key: 'cloudflare_access', ok: true }, { key: 'admins_enrolled', ok: false }],
    latest_alerts: [{ id: 9, rule: 'credential_stuffing', severity: 'high', status: 'open', ip: '203.0.113.9', occurrences: 2, last_seen_at: '2026-12-02T03:00:00Z' }],
    trend: [{ date: '2026-12-02', login_failed: 12, throttle_blocked: 1, ip_blocked_request: 3, alerts: 1 }],
  }),
}))

describe('SecurityOverview', () => {
  it('shows KPIs, posture items to fix and a deep link to the latest alert', async () => {
    render(withQueryClient(<MemoryRouter><SecurityOverview /></MemoryRouter>))

    expect(await screen.findByText('Đăng nhập sai 24 giờ')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('Mọi quản trị viên đã đăng ký TOTP').closest('li')).toHaveTextContent('Cần xử lý')
    expect(screen.getByRole('link', { name: 'Một IP thử nhiều tài khoản' })).toHaveAttribute('href', expect.stringContaining('?alert=9'))
  })
})

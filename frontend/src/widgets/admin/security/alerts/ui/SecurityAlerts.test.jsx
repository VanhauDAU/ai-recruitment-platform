import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SecurityAlerts from './SecurityAlerts'

const api = vi.hoisted(() => ({
  getSecurityAlerts: vi.fn(),
  getSecurityAlert: vi.fn(),
  getSecurityAlertSummary: vi.fn(),
  actOnSecurityAlert: vi.fn(),
  createIpRule: vi.fn(),
}))
vi.mock('@/entities/system/security-alert', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const ALERT = {
  id: 5, rule: 'credential_stuffing', severity: 'high', status: 'open', user_email: '', ip: '203.0.113.9',
  evidence: { distinct_accounts: 21 }, occurrences: 3, first_seen_at: '2026-12-02T03:00:00Z',
  last_seen_at: '2026-12-02T03:10:00Z', handled_by_email: '', handled_at: null, note: '', incident_deadline: null,
}

function renderPage(url = '/') {
  return render(withQueryClient(<MemoryRouter initialEntries={[url]}><SecurityAlerts /></MemoryRouter>))
}

describe('SecurityAlerts', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset())
    api.getSecurityAlerts.mockResolvedValue({ count: 1, results: [ALERT] })
    api.getSecurityAlertSummary.mockResolvedValue({ total: 4, active: 1, open: 1, acknowledged: 0, resolved: 3, false_positive: 0, urgent: 1, incident: 0 })
    api.getSecurityAlert.mockResolvedValue(ALERT)
    api.actOnSecurityAlert.mockResolvedValue({ ...ALERT, status: 'resolved' })
    api.createIpRule.mockResolvedValue({ id: 1 })
  })

  it('lists active alerts by default', async () => {
    renderPage()

    expect(await screen.findByText('Một IP thử nhiều tài khoản')).toBeInTheDocument()
    expect(api.getSecurityAlerts).toHaveBeenCalledWith(expect.objectContaining({ status: 'active' }))
  })

  it('opens the alert from the Telegram link and resolves it with a note', async () => {
    renderPage('/?alert=5')

    const sheet = await screen.findByRole('dialog')
    expect(await screen.findByText(/"distinct_accounts": 21/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Ghi chú xử lý'), 'đã chặn')
    await userEvent.click(screen.getByRole('button', { name: 'Đã xử lý' }))

    expect(api.actOnSecurityAlert).toHaveBeenCalledWith(5, 'resolve', 'đã chặn')
    expect(sheet).toBeInTheDocument()
  })

  it('blocks the source IP for a day from the alert', async () => {
    renderPage('/?alert=5')
    await userEvent.click(await screen.findByRole('button', { name: 'Chặn IP 24 giờ' }))

    expect(api.createIpRule).toHaveBeenCalledWith(expect.objectContaining({ cidr: '203.0.113.9', action: 'block', alert: 5 }))
  })
})

import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import SecurityCenter from './SecurityCenter'

const session = vi.hoisted(() => ({ superuser: false }))
vi.mock('@/entities/account/session', () => ({
  useSession: () => ({ user: { role: 'admin', admin_access: { is_superuser: session.superuser } } }),
}))
vi.mock('@/entities/dashboard/admin-dashboard', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminQueueSummary: () => Promise.resolve({ queues: [{ key: 'privacy_requests', count: 3, overdue: 0 }] }),
}))
vi.mock('@/entities/system/security-alert', async (importOriginal) => ({
  ...(await importOriginal()),
  getSecurityAlertSummary: () => Promise.resolve({ active: 4 }),
}))
const { stub } = vi.hoisted(() => ({ stub: (name) => ({ [name]: () => name }) }))
vi.mock('@/widgets/admin/security-overview', () => stub('SecurityOverview'))
vi.mock('@/widgets/admin/security-alerts', () => stub('SecurityAlerts'))
vi.mock('@/widgets/admin/security-sessions', () => stub('SecuritySessions'))
vi.mock('@/widgets/admin/security-audit', () => stub('SecurityAuditLog'))
vi.mock('@/widgets/admin/access-control', () => stub('AccessControl'))
vi.mock('@/widgets/admin/pii-access', () => stub('PiiAccessLog'))
vi.mock('@/features/admin/account/review-data-requests', () => stub('DataRequestQueue'))

function renderAt(url) {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/quan-tri/bao-mat" element={<SecurityCenter />} />
        <Route path="/quan-tri/bao-mat/yeu-cau-du-lieu" element={<SecurityCenter />} />
        <Route path="/quan-tri/bao-mat/:section" element={<SecurityCenter />} />
      </Routes>
    </MemoryRouter>,
  ))
}

describe('SecurityCenter', () => {
  it('shows a regular admin only audit and personal-data sections, opening the audit log', async () => {
    session.superuser = false
    renderAt('/quan-tri/bao-mat')

    expect(await screen.findByText('SecurityAuditLog')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Mục bảo mật & dữ liệu' })
    expect(nav).toHaveTextContent('Nhật ký kiểm toán')
    expect(nav).not.toHaveTextContent('Cảnh báo mối đe dọa')
    expect(await screen.findByText('3')).toBeInTheDocument()
  })

  it('opens a superuser on the overview, keeps old deep links and counts open alerts', async () => {
    session.superuser = true
    renderAt('/quan-tri/bao-mat/canh-bao')

    expect(await screen.findByText('SecurityAlerts')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Cảnh báo mối đe dọa/ })).toHaveAttribute('aria-current', 'page')
    expect(await screen.findByText('4')).toBeInTheDocument()
  })

  it('serves the privacy queue on its static path', async () => {
    session.superuser = true
    renderAt('/quan-tri/bao-mat/yeu-cau-du-lieu')

    expect(await screen.findByText('DataRequestQueue')).toBeInTheDocument()
  })
})

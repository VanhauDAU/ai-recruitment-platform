import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import AccessControl from './AccessControl'

const api = vi.hoisted(() => ({ getAdminAccounts: vi.fn(), getPermissionMatrix: vi.fn(), getIpRules: vi.fn() }))
vi.mock('@/entities/account/admin-account', async (importOriginal) => ({ ...(await importOriginal()), getAdminAccounts: api.getAdminAccounts }))
vi.mock('@/entities/system/security-alert', async (importOriginal) => ({
  ...(await importOriginal()),
  getPermissionMatrix: api.getPermissionMatrix,
  getIpRules: api.getIpRules,
}))

const renderAt = (url) => render(withQueryClient(<MemoryRouter initialEntries={[url]}><AccessControl invitations={<p>invitation-panel</p>} /></MemoryRouter>))

describe('AccessControl', () => {
  beforeEach(() => {
    api.getAdminAccounts.mockResolvedValue({
      count: 1,
      results: [{ public_id: '1', email: 'ops@example.com', full_name: 'Ops', admin_access: { is_superuser: false, mfa_enabled: true }, last_activity_at: null }],
    })
    api.getPermissionMatrix.mockResolvedValue([
      { path: '/api/admin/security/ip-rules/', method: 'POST', action: 'create', view: 'V', description: '', write: true, superuser_only: true },
    ])
    api.getIpRules.mockResolvedValue([])
  })

  it('lists administrators with their two-step status and a reset action', async () => {
    renderAt('/')

    expect(await screen.findByText('ops@example.com')).toBeInTheDocument()
    expect(screen.getByText('Đã bật')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đặt lại TOTP' })).toBeInTheDocument()
    expect(api.getAdminAccounts).toHaveBeenCalledWith(expect.objectContaining({ role: 'admin' }), expect.anything())
  })

  it('shows the code-derived permission matrix', async () => {
    renderAt('/?tab=matrix')

    expect(await screen.findByText('POST /api/admin/security/ip-rules/')).toBeInTheDocument()
    expect(screen.getByText('Chỉ superuser')).toBeInTheDocument()
  })

  it('hosts the admin invitations as a tab', async () => {
    renderAt('/?tab=invitations')

    expect(await screen.findByText('invitation-panel')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Lời mời' })).toHaveAttribute('aria-selected', 'true')
  })
})

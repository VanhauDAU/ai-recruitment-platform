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

const renderAt = (url) => render(withQueryClient(<MemoryRouter initialEntries={[url]}><AccessControl /></MemoryRouter>))

describe('AccessControl', () => {
  beforeEach(() => {
    api.getAdminAccounts.mockResolvedValue({
      count: 1,
      results: [
        { public_id: '1', email: 'ops@example.com', full_name: 'Ops', status: 'active', admin_access: { is_superuser: false, mfa_enabled: true }, last_activity_at: null, invitation: null },
        { public_id: '2', email: 'new@example.com', full_name: 'New', status: 'pending', admin_access: { is_superuser: false, mfa_enabled: false }, last_activity_at: null, invitation: { public_id: 'inv_1', status: 'pending', invited_by_email: 'root@example.com', expires_at: '2026-12-05T03:00:00Z' } },
      ],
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
    expect(screen.getByText('Chờ nhận lời mời')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thu hồi' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mời quản trị viên' })).toBeInTheDocument()
    expect(api.getAdminAccounts).toHaveBeenCalledWith(expect.objectContaining({ role: 'admin' }), expect.anything())
  })

  it('shows the code-derived permission matrix', async () => {
    renderAt('/?tab=matrix')

    expect(await screen.findByText('POST /api/admin/security/ip-rules/')).toBeInTheDocument()
    expect(screen.getByText('Chỉ superuser')).toBeInTheDocument()
  })

})

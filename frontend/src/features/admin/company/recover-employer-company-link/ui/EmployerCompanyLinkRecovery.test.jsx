import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerCompanyLinkRecovery from './EmployerCompanyLinkRecovery'

const api = vi.hoisted(() => ({
  adminAccountKeys: { all: ['admin-accounts'] },
  getEmployerCompanyUnlinkImpact: vi.fn(),
  unlinkEmployerCompany: vi.fn(),
}))
const toastModule = vi.hoisted(() => ({ toast: { error: vi.fn(), success: vi.fn() } }))

vi.mock('@/entities/account/admin-account', () => api)
vi.mock('@/shared/lib/toast', () => toastModule)

function renderRecovery(props = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <EmployerCompanyLinkRecovery
        publicId="usr_employer"
        company={{ public_id: 'com_wrong', name: 'Công ty chọn nhầm' }}
        {...props}
      />
    </QueryClientProvider>,
  )
}

describe('EmployerCompanyLinkRecovery', () => {
  beforeEach(() => {
    api.getEmployerCompanyUnlinkImpact.mockReset()
    api.unlinkEmployerCompany.mockReset()
    toastModule.toast.error.mockReset()
    toastModule.toast.success.mockReset()
  })

  it('shows automatic job handover note when jobs exist and confirms in one click', async () => {
    api.getEmployerCompanyUnlinkImpact.mockResolvedValue({
      can_apply: true,
      blockers: [],
      withdrawals: ['VERIFICATION_DOCUMENTS'],
      resource_resolution: 'handover_to_owner',
      default_receiver_name: 'Chủ A',
      counts: { company_jobs: 3, active_jobs: 1, open_campaigns: 1, other_members: 1, active_compliance_holds: 1 },
      impact_token: 'impact-clean',
    })
    api.unlinkEmployerCompany.mockResolvedValue({ context: { company: null } })
    const user = userEvent.setup()
    renderRecovery()

    await user.click(screen.getByRole('button', { name: /Gỡ liên kết$/ }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Tự chuyển tin & chiến dịch của công ty này về quản lý: Chủ A')).toBeInTheDocument()
    expect(within(dialog).getByText('Tự rút: Giấy tờ xác thực của công ty này')).toBeInTheDocument()
    expect(within(dialog).getByText(/Compliance hold vẫn giữ trên tài khoản/)).toBeInTheDocument()
    expect(api.getEmployerCompanyUnlinkImpact).toHaveBeenCalledWith('usr_employer', '')
    await user.type(within(dialog).getByLabelText('Lý do xử lý'), 'Nhà tuyển dụng chọn nhầm công ty')
    await user.click(within(dialog).getByRole('button', { name: 'Gỡ liên kết' }))

    await waitFor(() => {
      expect(api.unlinkEmployerCompany).toHaveBeenCalledWith(
        'usr_employer',
        'Nhà tuyển dụng chọn nhầm công ty',
        'impact-clean',
      )
    })
  })

  it('blocks only when the recruiter is a company owner with other members remaining', async () => {
    api.getEmployerCompanyUnlinkImpact.mockResolvedValue({
      can_apply: false,
      blockers: ['COMPANY_OWNER_WITH_MEMBERS'],
      withdrawals: [],
      counts: { company_jobs: 2, active_jobs: 1, open_campaigns: 0, other_members: 2 },
      impact_token: '',
    })
    const user = userEvent.setup()
    renderRecovery()

    await user.click(screen.getByRole('button', { name: /Gỡ liên kết$/ }))

    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('Là quản lý công ty còn thành viên khác: chuyển quyền quản lý trước')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Gỡ liên kết' })).toBeDisabled()
    expect(api.unlinkEmployerCompany).not.toHaveBeenCalled()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ChangeAccountEmailButton from './ChangeAccountEmailButton'

const mocks = vi.hoisted(() => ({
  changeAccountEmail: vi.fn(),
  getAccountEmailImpact: vi.fn(),
  message: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}))

vi.mock('@/entities/account/admin-account', () => ({
  AccountVerificationSummary: ({ account }) => account
    ? <div>{`Đối chiếu: ${account.full_name} · ${account.email} · ${account.public_id}`}</div>
    : null,
  adminAccountKeys: { all: ['admin-accounts'] },
  changeAccountEmail: mocks.changeAccountEmail,
  getAccountEmailImpact: mocks.getAccountEmailImpact,
}))
vi.mock('@/shared/lib/toast', () => ({ message: mocks.message }))

const IMPACT = {
  before: { email: 'old@example.com' },
  after: { email: 'new@example.com' },
  active_session_count: 2,
  oauth_providers_to_revoke: ['google'],
  password_reset_available: true,
  can_apply: true,
  impact_token: 'impact-email',
}
const REASON = 'Người dùng mất quyền truy cập danh tính cũ'
const EVIDENCE = 'Đã gọi lại số trên hồ sơ pháp lý và đối chiếu giấy tờ.'

async function openDialog(account) {
  const user = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onSuccess = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <ChangeAccountEmailButton account={account} onSuccess={onSuccess} />
    </QueryClientProvider>,
  )
  await user.click(screen.getByRole('button', { name: /Đổi email đăng nhập/i }))
  const dialog = await screen.findByRole('dialog', { name: 'Khôi phục email đăng nhập' })
  return { user, dialog, onSuccess }
}

async function fillForm(user, dialog, { email = 'NEW@Example.com', evidence = EVIDENCE } = {}) {
  await user.type(within(dialog).getByLabelText('Email đăng nhập mới'), email)
  await user.type(within(dialog).getByLabelText('Lý do khôi phục'), REASON)
  await user.type(within(dialog).getByLabelText('Bằng chứng xác minh'), evidence)
  await user.tab()
}

describe('Identity recovery actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.changeAccountEmail.mockResolvedValue({})
  })

  it('previews once email and evidence are filled, then confirms in one click', async () => {
    mocks.getAccountEmailImpact.mockResolvedValue(IMPACT)
    const { user, dialog, onSuccess } = await openDialog({
      public_id: 'usr-1',
      full_name: 'Nguyễn Thu Linh',
      email: 'old@example.com',
    })

    expect(within(dialog).getByText('Đối chiếu: Nguyễn Thu Linh · old@example.com · usr-1')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Đổi email' })).toBeDisabled()

    await fillForm(user, dialog)
    expect(await within(dialog).findByText('new@example.com')).toBeInTheDocument()
    expect(mocks.getAccountEmailImpact).toHaveBeenCalledWith('usr-1', {
      email: 'new@example.com',
      reason: '',
      verification_evidence: EVIDENCE,
    })

    await user.click(within(dialog).getByRole('button', { name: 'Đổi email' }))
    await waitFor(() => {
      expect(mocks.changeAccountEmail).toHaveBeenCalledWith(
        'usr-1',
        { email: 'new@example.com', reason: REASON, verification_evidence: EVIDENCE },
        'impact-email',
      )
    })
    expect(onSuccess).toHaveBeenCalled()
  })

  it('does not preview or allow confirm while the evidence is too short', async () => {
    const { user, dialog } = await openDialog({ public_id: 'usr-validation', email: 'old@example.com' })

    await fillForm(user, dialog, { evidence: 'Quá ngắn' })

    expect(await within(dialog).findByText('Cần ít nhất 20 ký tự.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Đổi email' })).toBeDisabled()
    expect(mocks.getAccountEmailImpact).not.toHaveBeenCalled()
  })

  it('reloads impact after a stale confirmation without retrying confirm', async () => {
    mocks.getAccountEmailImpact.mockResolvedValue({ ...IMPACT, active_session_count: 1, oauth_providers_to_revoke: [] })
    mocks.changeAccountEmail.mockRejectedValue({ response: { status: 409 } })
    const { user, dialog } = await openDialog({ public_id: 'usr-3', email: 'old@example.com' })

    await fillForm(user, dialog)
    await within(dialog).findByText('Phiên bị đăng xuất')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi email' }))

    expect(await within(dialog).findByText('Tác động vừa thay đổi. Kiểm tra lại rồi xác nhận.')).toBeInTheDocument()
    expect(mocks.getAccountEmailImpact).toHaveBeenCalledTimes(3)
    expect(mocks.changeAccountEmail).toHaveBeenCalledTimes(1)
  })
})

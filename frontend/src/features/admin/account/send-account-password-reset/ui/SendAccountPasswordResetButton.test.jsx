import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SendAccountPasswordResetButton from './SendAccountPasswordResetButton'

const mocks = vi.hoisted(() => ({
  sendAdminAccountPasswordReset: vi.fn(),
  message: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/account/admin-account', () => ({
  AccountVerificationSummary: ({ account }) => account
    ? <div>{`Đối chiếu: ${account.full_name} · ${account.email} · ${account.public_id}`}</div>
    : null,
  sendAdminAccountPasswordReset: mocks.sendAdminAccountPasswordReset,
}))
vi.mock('@/shared/lib/toast', () => ({ message: mocks.message }))

describe('SendAccountPasswordResetButton', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.sendAdminAccountPasswordReset.mockResolvedValue({
      detail: 'Đã xếp lịch gửi email đặt lại mật khẩu.',
    })
  })

  it('requires an audit reason before sending the recovery email', async () => {
    const user = userEvent.setup()
    const onSuccess = vi.fn()
    render(
      <SendAccountPasswordResetButton
        account={{ public_id: 'admin-1', full_name: 'Quản trị viên An', email: 'admin@example.com' }}
        onSuccess={onSuccess}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Gửi đặt lại mật khẩu/i }))
    const dialog = await screen.findByRole('dialog', { name: 'Gửi liên kết đặt lại mật khẩu' })
    expect(within(dialog).getByText(/Liên kết có thời hạn và chỉ dùng một lần/)).toBeInTheDocument()
    expect(within(dialog).getByText('Đối chiếu: Quản trị viên An · admin@example.com · admin-1')).toBeInTheDocument()
    expect(within(dialog).getByText('admin@example.com')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Gửi email đặt lại' }))
    expect(await within(dialog).findByText('Nhập lý do gửi liên kết.')).toBeInTheDocument()
    expect(mocks.sendAdminAccountPasswordReset).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText('Lý do gửi liên kết'), 'Đã xác minh danh tính qua quy trình nội bộ')
    await user.click(within(dialog).getByRole('button', { name: 'Gửi email đặt lại' }))

    await waitFor(() => {
      expect(mocks.sendAdminAccountPasswordReset).toHaveBeenCalledWith(
        'admin-1',
        { reason: 'Đã xác minh danh tính qua quy trình nội bộ' },
      )
    })
    expect(mocks.message.success).toHaveBeenCalledWith('Đã xếp lịch gửi email đặt lại mật khẩu.')
    expect(onSuccess).toHaveBeenCalledWith({ detail: 'Đã xếp lịch gửi email đặt lại mật khẩu.' })
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import VerifyEmployerPhoneButton from './VerifyEmployerPhoneButton'

const mocks = vi.hoisted(() => ({
  verifyAdminEmployerPhone: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/account/admin-account', () => ({
  adminAccountKeys: { all: ['admin-accounts'], detail: (id) => ['admin-accounts', 'detail', id] },
  verifyAdminEmployerPhone: mocks.verifyAdminEmployerPhone,
}))
vi.mock('@/shared/lib/toast', () => ({ toast: mocks.toast }))

describe('VerifyEmployerPhoneButton', () => {
  it('needs a valid number and how it was confirmed before verifying', async () => {
    mocks.verifyAdminEmployerPhone.mockResolvedValue({ public_id: 'usr_1' })
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VerifyEmployerPhoneButton account={{ public_id: 'usr_1', email: 'ntd@example.com' }} />
      </QueryClientProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Xác minh' }))
    const dialog = await screen.findByRole('dialog', { name: 'Xác minh số điện thoại nhà tuyển dụng' })
    expect(within(dialog).getByText('ntd@example.com')).toBeInTheDocument()

    await user.type(within(dialog).getByPlaceholderText('0912 345 678'), '12345')
    await user.click(within(dialog).getByRole('button', { name: 'Xác minh số' }))
    expect(await within(dialog).findByText('Nhập số di động Việt Nam hợp lệ')).toBeInTheDocument()
    expect(mocks.verifyAdminEmployerPhone).not.toHaveBeenCalled()

    await user.clear(within(dialog).getByPlaceholderText('0912 345 678'))
    await user.type(within(dialog).getByPlaceholderText('0912 345 678'), '0912345678')
    await user.click(within(dialog).getByRole('button', { name: 'Đã gọi tới số này, người nghe xác nhận là chủ tài khoản' }))
    await user.click(within(dialog).getByRole('button', { name: 'Xác minh số' }))

    await waitFor(() => expect(mocks.verifyAdminEmployerPhone).toHaveBeenCalledWith('usr_1', {
      phone: '0912345678',
      reason: 'Đã gọi tới số này, người nghe xác nhận là chủ tài khoản',
    }))
    expect(mocks.toast.success).toHaveBeenCalledWith('Đã xác minh số điện thoại.')
  })
})

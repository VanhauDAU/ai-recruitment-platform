import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import AdminProfilePanel from './AdminProfilePanel'

const { setCurrentUser, updateProfile } = vi.hoisted(() => ({ setCurrentUser: vi.fn(), updateProfile: vi.fn() }))

vi.mock('@/entities/account/session', () => ({
  useSession: () => ({
    user: { full_name: 'Quản trị viên', email: 'admin@example.com', email_verified: true, avatar_url: '', admin_access: { is_superuser: true } },
    setCurrentUser,
  }),
}))
vi.mock('@/features/common/account/edit-profile', () => ({
  updateProfile,
  AvatarEditorModal: ({ open }) => (open ? <div role="dialog" aria-label="avatar-editor" /> : null),
}))
vi.mock('@/shared/lib/toast', () => ({ message: { error: vi.fn(), success: vi.fn() } }))

describe('AdminProfilePanel', () => {
  it('opens the shared avatar editor instead of uploading the raw file', async () => {
    render(withQueryClient(<AdminProfilePanel />))

    expect(screen.queryByRole('dialog', { name: 'avatar-editor' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Đổi ảnh đại diện/ }))
    expect(screen.getByRole('dialog', { name: 'avatar-editor' })).toBeInTheDocument()
  })

  it('shows the login account and saves contact details', async () => {
    updateProfile.mockResolvedValue({ full_name: 'Quản trị viên mới' })
    render(withQueryClient(<AdminProfilePanel />))

    expect(screen.getByText('Đã xác minh')).toBeInTheDocument()
    expect(screen.getByText('Superuser')).toBeInTheDocument()

    const name = screen.getByLabelText('Họ và tên')
    await userEvent.clear(name)
    await userEvent.type(name, 'Quản trị viên mới')
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({ full_name: 'Quản trị viên mới', phone: '' }, expect.anything()))
    expect(setCurrentUser).toHaveBeenCalledWith({ full_name: 'Quản trị viên mới' })
  })
})

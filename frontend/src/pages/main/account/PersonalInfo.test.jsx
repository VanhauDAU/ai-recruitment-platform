import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import PersonalInfo from './PersonalInfo'

const mocks = vi.hoisted(() => ({
  getCandidateProfile: vi.fn(),
  updateCandidateProfile: vi.fn(),
  updateProfile: vi.fn(),
  setCurrentUser: vi.fn(),
}))

vi.mock('@/entities/account/candidate-profile', () => ({
  candidateProfileKeys: { me: ['candidate-profile', 'me'] },
  getCandidateProfile: mocks.getCandidateProfile,
  updateCandidateProfile: mocks.updateCandidateProfile,
}))
vi.mock('@/features/common/account/edit-profile', () => ({
  AvatarEditorModal: () => null,
  updateProfile: mocks.updateProfile,
}))
vi.mock('@/entities/account/session', () => ({
  useSession: () => ({
    user: { full_name: 'Nguyễn An', phone: '0912345678', email: 'an@example.com' },
    setCurrentUser: mocks.setCurrentUser,
  }),
}))

function renderPage() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PersonalInfo />
    </QueryClientProvider>,
  )
}

describe('PersonalInfo', () => {
  // Load the real lazy calendar before interacting with it so CI's coverage
  // instrumentation cannot race Testing Library's async query timeout.
  beforeAll(() => import('@/shared/ui/core/Calendar'))

  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCandidateProfile.mockResolvedValue({ gender: '', date_of_birth: '2002-05-14', bio: 'Backend dev' })
    mocks.updateProfile.mockImplementation(async (data) => ({ ...data, email: 'an@example.com' }))
    mocks.updateCandidateProfile.mockImplementation(async (data) => ({ gender: '', ...data }))
  })

  it('loads date of birth and bio, then saves account and profile fields together', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('14/05/2002')).toBeInTheDocument()
    const bio = screen.getByDisplayValue('Backend dev')
    await user.clear(bio)
    await user.type(bio, '  Lập trình viên Python  ')
    await user.click(screen.getByText('Lưu thông tin').closest('button'))

    await waitFor(() => expect(mocks.updateCandidateProfile).toHaveBeenCalledWith({
      date_of_birth: '2002-05-14',
      bio: 'Lập trình viên Python',
    }))
    expect(mocks.updateProfile).toHaveBeenCalledWith({ full_name: 'Nguyễn An', phone: '0912345678' })
    expect(mocks.setCurrentUser).toHaveBeenCalled()
  })

  it('changes the date of birth using the month and year dropdowns and saves the ISO date', async () => {
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('14/05/2002')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ngày sinh' }))
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Chọn năm' }), '1998')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Chọn tháng' }), '4')
    await user.click(within(screen.getByRole('grid')).getByRole('button', { name: /ngày 20 tháng 05 năm 1998/i }))
    expect(screen.getByRole('button', { name: 'Ngày sinh' })).toHaveTextContent('20/05/1998')

    await user.click(screen.getByText('Lưu thông tin').closest('button'))
    await waitFor(() => expect(mocks.updateCandidateProfile).toHaveBeenCalledWith({
      date_of_birth: '1998-05-20',
      bio: 'Backend dev',
    }))
  })

  it('hides the form when the profile cannot be loaded so saving cannot wipe it', async () => {
    mocks.getCandidateProfile.mockRejectedValue(new Error('network'))
    renderPage()

    expect(await screen.findByText('Không tải được thông tin cá nhân.')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Nhập họ và tên')).not.toBeInTheDocument()
  })
})

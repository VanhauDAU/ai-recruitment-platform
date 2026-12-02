import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import AdminLogin from './Login'

const captured = vi.hoisted(() => ({ onMfaRequired: null }))

vi.mock('@/entities/account/session', () => ({ useSession: () => ({ refreshSession: vi.fn() }) }))
vi.mock('@/features/common/account/auth', () => ({
  AuthLogo: () => <div>logo</div>,
  getReturnUrl: () => '',
  LoginForm: ({ forgotPasswordLink, passwordHelp, onMfaRequired }) => {
    captured.onMfaRequired = onMfaRequired
    return (
      <div data-testid="login-form" data-forgot-link={String(forgotPasswordLink)}>
        {passwordHelp}
      </div>
    )
  },
}))
vi.mock('@/features/admin/account/verify-admin-mfa', () => ({
  AdminMfaChallenge: ({ challenge }) => <div data-testid="mfa-step">{challenge.mfa_token}</div>,
}))

const renderLogin = () => render(<MemoryRouter><AdminLogin destinationResolver={vi.fn()} /></MemoryRouter>)

describe('AdminLogin', () => {
  it('keeps public password recovery hidden and directs admins to trusted support', () => {
    renderLogin()

    expect(screen.getByTestId('login-form')).toHaveAttribute('data-forgot-link', 'null')
    expect(screen.getByText(/quên mật khẩu\? liên hệ kỹ thuật/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /quên mật khẩu/i })).not.toBeInTheDocument()
  })

  it('switches to the two-step verification step after the password is accepted', () => {
    renderLogin()

    act(() => captured.onMfaRequired({ mfa_required: true, mfa_token: 'tok', enrollment_required: false }))

    expect(screen.getByTestId('mfa-step')).toHaveTextContent('tok')
    expect(screen.queryByTestId('login-form')).not.toBeInTheDocument()
  })
})

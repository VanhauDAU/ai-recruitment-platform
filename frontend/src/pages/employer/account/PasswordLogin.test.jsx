import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import EmployerPasswordLogin from './PasswordLogin'

vi.mock('@/features/common/account/auth', () => ({
  getReturnUrl: (params) => params.get('returnUrl') || '',
}))

vi.mock('@/features/common/account/change-password', () => ({
  ChangePasswordForm: ({ successRedirect }) => (
    <span data-testid="success-redirect">{successRedirect || 'none'}</span>
  ),
}))

vi.mock('@/features/common/account/session-management', () => ({
  SessionManager: () => <span>Quản lý phiên</span>,
}))

vi.mock('@/features/common/privacy/data-requests', () => ({
  DataRequestsPanel: () => <span>Quyền dữ liệu cá nhân</span>,
}))

vi.mock('@/widgets/employer/account-settings', () => ({
  EmployerAccountSettingsShell: ({ children }) => <main>{children}</main>,
}))

function renderPage(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <EmployerPasswordLogin />
    </MemoryRouter>,
  )
}

describe('EmployerPasswordLogin', () => {
  it('stays on password settings after a normal password update', () => {
    renderPage('/tuyendung/app/cai-dat/mat-khau')

    expect(screen.getByTestId('success-redirect')).toHaveTextContent('none')
  })

  it('returns to phone verification only when that flow requested it', () => {
    renderPage(
      '/tuyendung/app/cai-dat/mat-khau'
      + '?returnUrl=%2Ftuyendung%2Fapp%2Fxac-thuc-so-dien-thoai',
    )

    expect(screen.getByTestId('success-redirect')).toHaveTextContent(
      '/tuyendung/app/xac-thuc-so-dien-thoai',
    )
  })

  it('preserves from=verify when returning to phone verification from the checklist', () => {
    renderPage(
      '/tuyendung/app/cai-dat/mat-khau'
      + '?returnUrl=%2Ftuyendung%2Fapp%2Fxac-thuc-so-dien-thoai%3Ffrom%3Dverify',
    )

    expect(screen.getByTestId('success-redirect')).toHaveTextContent(
      '/tuyendung/app/xac-thuc-so-dien-thoai?from=verify',
    )
  })

  it('ignores unrelated return destinations', () => {
    renderPage(
      '/tuyendung/app/cai-dat/mat-khau'
      + '?returnUrl=%2Ftuyendung%2Fapp%2Ftong-quan',
    )

    expect(screen.getByTestId('success-redirect')).toHaveTextContent('none')
  })
})

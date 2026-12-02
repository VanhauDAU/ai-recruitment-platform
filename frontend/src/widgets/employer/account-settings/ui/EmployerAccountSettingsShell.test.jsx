import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import EmployerAccountSettingsShell from './EmployerAccountSettingsShell'

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <EmployerAccountSettingsShell title="Thay đổi mật khẩu" description="Mô tả trang">
      <p>Nội dung tab</p>
    </EmployerAccountSettingsShell>
  </MemoryRouter>,
)

describe('EmployerAccountSettingsShell', () => {
  it('shows the page heading with its description and marks the current section', () => {
    renderAt('/tuyendung/app/cai-dat/mat-khau')

    expect(screen.getByRole('heading', { level: 1, name: 'Thay đổi mật khẩu' })).toBeInTheDocument()
    expect(screen.getByText('Mô tả trang')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đổi mật khẩu' })).toHaveAttribute('aria-current', 'page')
  })

  it('keeps account information selected on the phone verification page', () => {
    renderAt('/tuyendung/app/xac-thuc-so-dien-thoai')

    expect(screen.getByRole('link', { name: 'Thông tin tài khoản' })).toHaveAttribute('aria-current', 'page')
  })
})

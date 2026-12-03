import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import AdminAccountSettings from './AdminAccountSettings'

vi.mock('./AdminProfilePanel', () => ({ default: () => <div>panel-profile</div> }))
vi.mock('./AdminSecurityPanel', () => ({ default: () => <div>panel-security</div> }))
vi.mock('./AdminActivityPanel', () => ({ default: () => <div>panel-activity</div> }))

function LocationProbe() {
  return <output data-testid="search">{useLocation().search}</output>
}

function renderAt(initialEntry = '/quan-tri/tai-khoan-cua-toi') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AdminAccountSettings />
      <LocationProbe />
    </MemoryRouter>,
  )
}

describe('AdminAccountSettings', () => {
  it('renders the three tabs and opens the profile panel by default', () => {
    renderAt()

    for (const label of ['Hồ sơ', 'Bảo mật', 'Nhật ký hoạt động']) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument()
    }
    expect(screen.getByRole('tab', { name: 'Hồ sơ' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('panel-profile')).toBeInTheDocument()
  })

  it('deep-links to a tab from the query string', () => {
    renderAt('/quan-tri/tai-khoan-cua-toi?tab=activity')

    expect(screen.getByText('panel-activity')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Nhật ký hoạt động' })).toHaveAttribute('aria-selected', 'true')
  })

  it('falls back to the profile tab for an unknown tab key', () => {
    renderAt('/quan-tri/tai-khoan-cua-toi?tab=khong-ton-tai')

    expect(screen.getByText('panel-profile')).toBeInTheDocument()
  })

  it('switches panels and keeps the tab in the URL', async () => {
    const user = userEvent.setup()
    renderAt()

    await user.click(screen.getByRole('tab', { name: 'Bảo mật' }))

    expect(await screen.findByText('panel-security')).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('?tab=security')
  })
})

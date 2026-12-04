import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import NavMenu from './NavMenu'
import { ShellContext } from './shell-context'

const ITEMS = [
  {
    key: 'cv',
    to: '/cv',
    activeKey: '/cv',
    label: 'Quản lý CV',
    count: 2,
    countLabel: '2 CV mới',
    children: [{ key: '/cv/requests', to: '/cv/requests', label: 'Yêu cầu kết nối' }],
  },
  { key: 'sourcing', label: 'Nguồn ứng viên', children: [{ key: '/search', to: '/search', label: 'Tìm CV' }] },
]

function renderMenu(activeKey, { collapsed = false, openAll = false } = {}) {
  return render(
    <MemoryRouter>
      <ShellContext value={{ collapsed, closeDrawer: () => {} }}>
        <NavMenu items={ITEMS} activeKey={activeKey} openAll={openAll} />
      </ShellContext>
    </MemoryRouter>,
  )
}

describe('NavMenu', () => {
  it('links a group header to its own page and opens children only from the arrow', async () => {
    const user = userEvent.setup()
    renderMenu('/cv')

    const header = screen.getByRole('link', { name: /Quản lý CV/ })
    expect(header).toHaveAttribute('href', '/cv')
    expect(header).toHaveAttribute('aria-current', 'page')
    expect(screen.getByLabelText('2 CV mới')).toBeInTheDocument()

    const toggle = screen.getByRole('button', { name: 'Mục con của Quản lý CV' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Yêu cầu kết nối' })).toBeVisible()
  })

  it('opens the group and marks the child when a child page is active', () => {
    renderMenu('/cv/requests')
    expect(screen.getByRole('button', { name: 'Mục con của Quản lý CV' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Yêu cầu kết nối' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: /Quản lý CV/ })).not.toHaveAttribute('aria-current')
  })

  it('keeps groups without a page as a single toggle button', async () => {
    const user = userEvent.setup()
    renderMenu('/cv')
    const group = screen.getByRole('button', { name: 'Nguồn ứng viên' })
    await user.click(group)
    expect(group).toHaveAttribute('aria-expanded', 'true')
  })

  it('opens every group up front with openAll, and each can still be folded', async () => {
    const user = userEvent.setup()
    renderMenu('/cv', { openAll: true })

    const cv = screen.getByRole('button', { name: 'Mục con của Quản lý CV' })
    expect(cv).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Nguồn ứng viên' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('link', { name: 'Tìm CV' })).toBeVisible()
    await user.click(cv)
    expect(cv).toHaveAttribute('aria-expanded', 'false')
  })

  it('lists the group page first in the rail flyout', async () => {
    const user = userEvent.setup()
    renderMenu('/search', { collapsed: true })
    await user.click(screen.getByRole('button', { name: 'Quản lý CV' }))
    expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['Quản lý CV', 'Yêu cầu kết nối'])
  })
})

import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DesktopNavigation } from './HeaderNavigation'

const MENUS = [{
  key: 'jobs',
  label: 'Việc làm',
  to: '/viec-lam',
  columns: [[{
    title: 'Việc làm',
    items: [{ label: 'Tìm việc làm', to: '/viec-lam' }],
  }]],
}]

describe('DesktopNavigation', () => {
  it('mở Khám phá ProCV trong tab mới', () => {
    render(<DesktopNavigation menus={MENUS} pathname="/" onOpen={vi.fn()} />)

    const discoveryLink = screen.getByRole('link', { name: 'Khám phá ProCV' })
    expect(discoveryLink).toHaveAttribute('href', '/kham-pha/')
    expect(discoveryLink).toHaveAttribute('target', '_blank')
  })

  it('mở submenu thay vì điều hướng khi chạm menu cấp cao có URL', () => {
    const onOpen = vi.fn()
    const onSelect = vi.fn()

    render(
      <DesktopNavigation
        menus={MENUS}
        openKey={null}
        pathname="/"
        onOpen={onOpen}
        onSelect={onSelect}
      />,
    )

    const trigger = screen.getByRole('button', { name: /Việc làm/ })
    fireEvent.click(trigger)

    expect(onOpen).toHaveBeenLastCalledWith('jobs')
    expect(onSelect).not.toHaveBeenCalled()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
  })

  it('chỉ hiện `limit` mục đầu của nhóm dài, "Xem tất cả" mở phần còn lại', () => {
    const items = Array.from({ length: 5 }, (_, index) => ({ label: `Lĩnh vực ${index + 1}`, to: `/viec-lam?nganh=${index}` }))
    render(
      <DesktopNavigation
        menus={[{ ...MENUS[0], columns: [[{ title: 'Lĩnh vực', cols: 3, limit: 3, items }]] }]}
        openKey="jobs"
        pathname="/"
        onOpen={vi.fn()}
        onSelect={vi.fn()}
      />,
    )

    expect(screen.queryByRole('button', { name: /Lĩnh vực 4/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Xem tất cả \(5\)/ }))
    expect(screen.getByRole('button', { name: /Lĩnh vực 5/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xem tất cả/ })).not.toBeInTheDocument()
  })
})

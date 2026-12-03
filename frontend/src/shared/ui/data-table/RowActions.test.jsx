import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import RowActions from './RowActions'

const item = (key) => ({ key, label: key, onSelect: vi.fn() })

describe('RowActions', () => {
  it('shows up to two actions as buttons without a ⋯ menu', () => {
    render(<RowActions items={[item('Sửa'), false, item('Xóa')]} />)
    expect(screen.getByRole('button', { name: 'Sửa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xóa' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thao tác khác' })).not.toBeInTheDocument()
  })

  it('keeps the first two on the row and moves the rest into ⋯', async () => {
    const user = userEvent.setup()
    const items = ['Xem', 'Sửa', 'Nhân bản', 'Ẩn', 'Xóa'].map(item)
    render(<RowActions items={[items[0], items[1], { type: 'separator', key: 'sep' }, ...items.slice(2)]} />)
    expect(screen.getAllByRole('button')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Thao tác khác' }))
    expect(await screen.findAllByRole('menuitem')).toHaveLength(3)
    await user.click(screen.getByRole('menuitem', { name: 'Xóa' }))
    expect(items[4].onSelect).toHaveBeenCalled()
  })

  it('renders nothing without actions', () => {
    const { container } = render(<RowActions items={[null, false]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

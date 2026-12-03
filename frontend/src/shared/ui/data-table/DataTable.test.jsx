import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import DataTable from './DataTable'
import { nextOrdering } from './ordering'

const ROWS = [
  { public_id: 'a', title: 'Kế toán', count: 3 },
  { public_id: 'b', title: 'Lập trình viên', count: 8 },
]
const COLUMNS = [
  { key: 'title', title: 'Tin', sortField: 'title', card: 'title' },
  { key: 'count', title: 'Hồ sơ', sortField: 'count', align: 'right' },
  { key: 'actions', render: () => <button type="button">Sửa</button> },
]

function SortableTable(props) {
  const [ordering, setOrdering] = useState('')
  return <DataTable columns={COLUMNS} rows={ROWS} ordering={ordering} onOrderingChange={setOrdering} {...props} />
}

describe('DataTable', () => {
  it('cycles server ordering asc → desc → default', () => {
    expect(nextOrdering('', 'title')).toBe('title')
    expect(nextOrdering('title', 'title')).toBe('-title')
    expect(nextOrdering('-title', 'title')).toBe('')
    expect(nextOrdering('-count', 'title')).toBe('title')
  })

  it('exposes aria-sort on sortable headers', async () => {
    const user = userEvent.setup()
    render(<SortableTable />)
    const header = screen.getByRole('columnheader', { name: /Tin/ })
    expect(header).toHaveAttribute('aria-sort', 'none')
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'ascending')
    await user.click(within(header).getByRole('button'))
    expect(header).toHaveAttribute('aria-sort', 'descending')
  })

  it('names and pins the actions column without explicit props', () => {
    render(<DataTable columns={COLUMNS} rows={ROWS} />)
    const header = screen.getByRole('columnheader', { name: 'Hành động' })
    expect(header).toHaveClass('ds-table__cell--sticky-right')
  })

  it('selects every row on the page and shows bulk actions', async () => {
    const user = userEvent.setup()
    function Selectable() {
      const [keys, setKeys] = useState([])
      return <DataTable columns={COLUMNS} rows={ROWS} selectedKeys={keys} onSelectionChange={setKeys} bulkActions={<button type="button">Đóng tin</button>} />
    }
    render(<Selectable />)
    await user.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng trên trang' }))
    expect(screen.getByText('Đã chọn 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đóng tin' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bỏ chọn' }))
    expect(screen.queryByText('Đã chọn 2')).not.toBeInTheDocument()
  })

  it('opens rows on click and Enter but not from inner buttons', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    render(<DataTable columns={COLUMNS} rows={ROWS} onRowClick={onRowClick} />)
    const [row] = screen.getAllByRole('row').filter((item) => item.dataset.rowKey === 'a')
    await user.click(within(row).getByRole('button', { name: 'Sửa' }))
    expect(onRowClick).not.toHaveBeenCalled()
    await user.click(within(row).getByText('Kế toán'))
    expect(onRowClick).toHaveBeenCalledWith(ROWS[0])
    row.focus()
    await user.keyboard('{Enter}')
    expect(onRowClick).toHaveBeenCalledTimes(2)
  })

  it('ignores clicks inside an overlay rendered from a row', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    const columns = [{
      key: 'name',
      title: 'Tên',
      render: (row) => createPortal(<p>Hộp của {row.title}</p>, document.body),
    }]
    render(<DataTable columns={columns} rows={ROWS} onRowClick={onRowClick} />)
    await user.click(screen.getByText(`Hộp của ${ROWS[0].title}`))
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('labels cells for the narrow card layout', () => {
    render(<DataTable columns={COLUMNS} rows={ROWS} />)
    const cell = screen.getAllByText('3')[0].closest('td')
    expect(cell).toHaveAttribute('data-label', 'Hồ sơ')
    expect(screen.getByText('Kế toán').closest('td')).toHaveAttribute('data-card', 'title')
  })
})

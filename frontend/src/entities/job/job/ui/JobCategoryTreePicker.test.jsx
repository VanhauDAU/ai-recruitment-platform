import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import JobCategoryTreePicker from './JobCategoryTreePicker'

const categories = [
  { id: 1, name: 'Công nghệ thông tin', parent: null },
  { id: 10, name: 'Phát triển phần mềm', parent: 1 },
  { id: 100, name: 'Frontend Developer', parent: 10 },
  { id: 101, name: 'Backend Developer', parent: 10 },
  { id: 2, name: 'Kinh doanh', parent: null },
  { id: 20, name: 'Bán hàng', parent: 2 },
  { id: 200, name: 'Nhân viên kinh doanh', parent: 20 },
  { id: 3, name: 'Điều dưỡng', parent: null },
]

describe('JobCategoryTreePicker', () => {
  it('shows selected chips and applies the shortest multi-category selection', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <JobCategoryTreePicker
        ariaLabel="Ngành nghề"
        categories={categories}
        showSelectionChips
        value={[100]}
        onChange={onChange}
      />,
    )

    expect(screen.getByLabelText('Ngành nghề đã chọn')).toHaveTextContent('Frontend Developer')
    await user.click(screen.getByRole('button', { name: 'Ngành nghề' }))
    expect(await screen.findByRole('dialog', { name: 'Chọn Danh mục nghề, Nghề hoặc Vị trí chuyên môn' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Chọn danh mục nghề Công nghệ thông tin' })).toBePartiallyChecked()

    await user.click(screen.getByRole('button', { name: 'Chọn vị trí chuyên môn Backend Developer' }))
    await user.click(screen.getByRole('button', { name: 'Chọn ngành nghề' }))

    // This fixture has one profession branch, so selecting both leaves reduces
    // all the way to the root group ID.
    expect(onChange).toHaveBeenCalledWith([1])
  })

  it('searches the full three-level taxonomy without accents', async () => {
    const user = userEvent.setup()
    render(<JobCategoryTreePicker ariaLabel="Ngành nghề" categories={categories} />)

    await user.click(screen.getByRole('button', { name: 'Ngành nghề' }))
    const searchInput = await screen.findByRole('searchbox', { name: 'Tìm kiếm ngành nghề' })
    await user.type(searchInput, 'backend')

    expect(screen.getByRole('checkbox', { name: 'Chọn vị trí chuyên môn Backend Developer' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Chọn vị trí chuyên môn Frontend Developer' })).not.toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'dieu duong')
    expect(screen.getByRole('checkbox', { name: 'Chọn danh mục nghề Điều dưỡng' })).toBeInTheDocument()
  })

  it('opens a profession branch with keyboard navigation', async () => {
    const user = userEvent.setup()
    render(<JobCategoryTreePicker ariaLabel="Ngành nghề" categories={categories} />)

    await user.click(screen.getByRole('button', { name: 'Ngành nghề' }))
    const groupButton = await screen.findByRole('button', { name: 'Mở danh mục nghề Kinh doanh' })
    groupButton.focus()
    await user.keyboard('{Enter}')

    expect(screen.getByRole('checkbox', { name: 'Chọn nghề Bán hàng' })).toBeInTheDocument()
  })

  it('assigns one specialization and keeps other nodes locked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const typed = [
      { id: 1, name: 'Công nghệ thông tin', parent: null, category_type: 'occupation_group' },
      { id: 10, name: 'Phần mềm', parent: 1, category_type: 'domain' },
      { id: 11, name: 'Dữ liệu', parent: 1, category_type: 'domain' },
      { id: 100, name: 'Backend Engineer', parent: 10, category_type: 'specialization' },
    ]
    render(<JobCategoryTreePicker multiple={false} ariaLabel="Vị trí chuyên môn" categories={typed} value={100} onChange={onChange} />)

    expect(screen.getByRole('button', { name: 'Vị trí chuyên môn' })).toHaveTextContent('Backend Engineer')
    await user.click(screen.getByRole('button', { name: 'Vị trí chuyên môn' }))
    const dialog = await screen.findByRole('dialog', { name: 'Chọn vị trí chuyên môn' })
    expect(within(dialog).getByRole('button', { name: 'Chọn nghề Dữ liệu' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Chọn vị trí chuyên môn Backend Engineer' })).toHaveAttribute('aria-pressed', 'true')

    await user.type(within(dialog).getByRole('searchbox'), 'phan mem')
    await user.click(within(dialog).getByRole('button', { name: 'Chọn vị trí chuyên môn Backend Engineer' }))
    expect(onChange).toHaveBeenCalledWith(100)
  })
})

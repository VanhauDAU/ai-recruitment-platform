import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import DatePicker from './DatePicker'

describe('DatePicker quick navigation', () => {
  beforeAll(() => import('./Calendar'))

  it('opens at the latest allowed month and jumps directly to an older year and month', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DatePicker quickNavigation min="1900-01-01" max="2011-06-15" onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Chọn ngày' }))
    const year = await screen.findByRole('combobox', { name: 'Chọn năm' })
    const month = screen.getByRole('combobox', { name: 'Chọn tháng' })
    expect(year).toHaveValue('2011')
    expect(month).toHaveValue('5')
    expect(year.options[0]).toHaveValue('2011')
    expect(year.options[year.options.length - 1]).toHaveValue('1900')
    expect(month.options[6]).toBeDisabled()
    expect(within(screen.getByRole('grid')).getByText('16').closest('button')).toBeDisabled()

    await user.selectOptions(year, '1996')
    await user.selectOptions(month, '1')
    expect(onChange).not.toHaveBeenCalled()
    await user.click(within(screen.getByRole('grid')).getByText('29').closest('button'))
    expect(onChange).toHaveBeenCalledWith('1996-02-29')
  })

  it('reopens on the selected date and can clear it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DatePicker quickNavigation value="1999-09-20" min="1900-01-01" max="2011-06-15" allowClear onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: '20/09/1999' }))
    expect(await screen.findByRole('combobox', { name: 'Chọn năm' })).toHaveValue('1999')
    expect(screen.getByRole('combobox', { name: 'Chọn tháng' })).toHaveValue('8')
    await user.click(screen.getByRole('button', { name: 'Xóa' }))
    expect(onChange).toHaveBeenCalledWith('')
  })
})

import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { DateRangePicker } from './DatePicker'

function Harness({ onChange, initial }) {
  const [value, setValue] = useState(initial)
  return (
    <DateRangePicker
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

const dayButtons = () => screen.getAllByRole('gridcell')
  .filter((cell) => !cell.hasAttribute('data-outside'))
  .map((cell) => cell.querySelector('button'))
  .filter(Boolean)

describe('DateRangePicker', () => {
  beforeAll(() => import('./Calendar'))

  it('starts a fresh range on the first click, previews on hover and sorts the two days', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial={{ from: '2026-01-02', to: '2026-01-20' }} />)

    await user.click(screen.getByRole('button', { name: /02\/01\/2026/ }))
    expect(await screen.findByText('Bấm chọn ngày bắt đầu')).toBeInTheDocument()
    const days = dayButtons()
    await user.click(days[9])
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText(/bấm chọn ngày kết thúc/)).toBeInTheDocument()
    await user.hover(days[4])
    expect(days[6].closest('td')).toHaveClass('ds-range-middle')
    await user.click(days[4])

    expect(onChange).toHaveBeenCalledWith({ from: '2026-01-05', to: '2026-01-10' })
  })

  it('picks a single day when the same day is clicked twice', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial={{ from: '2026-03-01', to: '2026-03-09' }} />)

    await user.click(screen.getByRole('button', { name: /01\/03\/2026/ }))
    await screen.findByText('Bấm chọn ngày bắt đầu')
    const day = dayButtons()[14]
    await user.click(day)
    await user.click(day)

    expect(onChange).toHaveBeenCalledWith({ from: '2026-03-15', to: '2026-03-15' })
  })
})

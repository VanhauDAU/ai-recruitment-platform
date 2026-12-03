import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import DateRangeFilter from './DateRangeFilter'
import { dateRangeLabel, resolveDateRange } from './date-range-presets'

describe('resolveDateRange', () => {
  const today = new Date(2026, 2, 15) // 15/03/2026

  it('turns relative presets into inclusive day ranges', () => {
    expect(resolveDateRange({ preset: 'today' }, today)).toEqual({ from: '2026-03-15', to: '2026-03-15' })
    expect(resolveDateRange({ preset: 'last_7_days' }, today)).toEqual({ from: '2026-03-09', to: '2026-03-15' })
    expect(resolveDateRange({ preset: 'last_28_days' }, today)).toEqual({ from: '2026-02-16', to: '2026-03-15' })
    expect(resolveDateRange({ preset: 'this_month' }, today)).toEqual({ from: '2026-03-01', to: '2026-03-15' })
    expect(resolveDateRange({ preset: 'last_month' }, today)).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(resolveDateRange({ preset: 'last_month' }, new Date(2027, 0, 4))).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('keeps custom days and treats everything else as all time', () => {
    expect(resolveDateRange({ preset: 'custom', from: '2026-01-02', to: '2026-01-09' }, today)).toEqual({ from: '2026-01-02', to: '2026-01-09' })
    expect(resolveDateRange({ preset: 'custom', from: '2026-01-02' }, today)).toEqual({ from: '2026-01-02', to: '2026-01-02' })
    expect(resolveDateRange({ preset: 'all' }, today)).toEqual({ from: '', to: '' })
    expect(resolveDateRange({ preset: 'bogus' }, today)).toEqual({ from: '', to: '' })
    expect(resolveDateRange(undefined, today)).toEqual({ from: '', to: '' })
  })

  it('labels presets by name and custom ranges by their days', () => {
    expect(dateRangeLabel({ preset: 'all' })).toBe('Tất cả thời gian')
    expect(dateRangeLabel({ preset: 'last_7_days' })).toBe('7 ngày qua')
    expect(dateRangeLabel({ preset: 'custom', from: '2026-01-02', to: '2026-01-09' })).toBe('02/01/2026 – 09/01/2026')
  })
})

function Harness({ onChange }) {
  const [value, setValue] = useState({ preset: 'all' })
  return (
    <DateRangeFilter
      aria-label="Thời gian"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

describe('DateRangeFilter', () => {
  // Lịch tải lười cùng react-day-picker: nạp trước để lần mở đầu không vượt thời gian chờ.
  beforeAll(() => import('./Calendar'))

  it('applies a preset only after OK and keeps the old value on cancel', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Thời gian' }))
    await user.click(await screen.findByRole('button', { name: '7 ngày qua' }))
    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Thời gian' })).toHaveTextContent('Tất cả thời gian')

    await user.click(screen.getByRole('button', { name: 'Thời gian' }))
    const preset = await screen.findByRole('button', { name: 'Tháng trước' })
    await user.click(preset)
    expect(preset).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'OK' }))
    expect(onChange).toHaveBeenCalledWith({ preset: 'last_month' })
    expect(screen.getByRole('button', { name: 'Thời gian' })).toHaveTextContent('Tháng trước')
  })

  it('switches to custom when days are picked on the calendar', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'Thời gian' }))
    await user.click(await screen.findByRole('button', { name: 'Tùy chỉnh' }))
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled()
    const days = screen.getAllByRole('gridcell').map((cell) => cell.querySelector('button')).filter(Boolean)
    const enabled = days.filter((button) => !button.closest('[data-outside]'))
    await user.click(enabled[2])
    await user.click(enabled[0])
    expect(screen.getByRole('button', { name: 'Tùy chỉnh' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'OK' }))
    const [{ preset, from, to }] = onChange.mock.calls[0]
    expect(preset).toBe('custom')
    expect(from < to).toBe(true)
  })
})

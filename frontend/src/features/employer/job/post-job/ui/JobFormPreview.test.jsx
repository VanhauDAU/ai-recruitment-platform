import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import JobFormPreview from './JobFormPreview'

describe('JobFormPreview', () => {
  it('switches between the job list card and the job detail page', async () => {
    const user = userEvent.setup()
    render(<JobFormPreview values={{ title: 'Backend Engineer', work_schedules: [{ weekday_from: 1, weekday_to: 5, start_time: '08:30', end_time: '17:30' }] }} />)

    const listButton = screen.getByRole('button', { name: 'Danh sách việc làm' })
    expect(listButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('heading', { name: 'Chi tiết tin tuyển dụng' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Chi tiết tin tuyển dụng' }))
    expect(screen.getByRole('heading', { name: 'Chi tiết tin tuyển dụng' })).toBeInTheDocument()
    expect(screen.getByText('Thứ 2 - Thứ 6, 08:30 - 17:30')).toBeInTheDocument()
  })
})

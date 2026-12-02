import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import InterviewList from './InterviewList'

const interview = (id, day, hour, extra = {}) => ({
  public_id: id,
  starts_at: new Date(2026, 11, day, hour).toISOString(),
  duration_minutes: 60,
  mode: 'online',
  meeting_url: 'https://meet.example.com/x',
  display_status: 'confirmed',
  candidate: { name: `UV ${id}` },
  job: { title: 'Backend' },
  organizer: { public_id: '1', name: 'Hậu' },
  interviewers: [],
  ...extra,
})

describe('InterviewList', () => {
  it('groups by day, marks today and opens the interview', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(
      <InterviewList
        interviews={[interview('b', 3, 14), interview('a', 2, 9, { display_status: 'awaiting' })]}
        todayKey="2026-12-02"
        tomorrowKey="2026-12-03"
        onOpen={onOpen}
        empty={null}
      />,
    )

    const days = screen.getAllByRole('heading', { level: 3 })
    expect(days[0]).toHaveTextContent('Hôm nay')
    expect(days[1]).toHaveTextContent('Ngày mai')
    expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Tham gia buổi phỏng vấn/ })).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: /UV a/ }))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ public_id: 'a' }))
  })

  it('shows the empty state when the range has nothing', () => {
    render(<InterviewList interviews={[]} onOpen={vi.fn()} empty={<p>trống</p>} />)
    expect(screen.getByText('trống')).toBeInTheDocument()
  })
})

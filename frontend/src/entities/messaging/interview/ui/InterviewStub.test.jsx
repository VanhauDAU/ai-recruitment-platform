import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import InterviewStub from './InterviewStub'

const INTERVIEW = {
  public_id: 'itv_1',
  starts_at: '2026-12-05T09:00:00+07:00',
  duration_minutes: 45,
  mode: 'onsite',
  display_status: 'confirmed',
  interviewers: [{ public_id: 'u_lan', name: 'Lan', position: 'Trưởng nhóm Data', email: 'lan@acme.vn' }],
  evaluators: [{ public_id: 'u_ha', name: 'Hà', position: '', email: 'ha@acme.vn' }],
}

describe('InterviewStub', () => {
  it('folds the interviewers away and shows who they are once opened', async () => {
    const user = userEvent.setup()
    render(<InterviewStub interview={INTERVIEW} title="Vòng 1" />)

    const summary = screen.getByText('Đồng nghiệp tham gia và người chấm (2)')
    expect(screen.getByText('Trưởng nhóm Data · lan@acme.vn')).not.toBeVisible()
    await user.click(summary)
    expect(screen.getByText('Trưởng nhóm Data · lan@acme.vn')).toBeVisible()
    expect(screen.getByText('Được mời chấm')).toBeVisible()
  })
})

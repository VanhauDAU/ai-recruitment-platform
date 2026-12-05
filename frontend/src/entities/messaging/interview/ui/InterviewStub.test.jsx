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
  reviewers: [{ name: 'Sếp C', email: 'sep.c@partner.vn', reviewed: true }],
}

describe('InterviewStub', () => {
  it('folds the reviewers away and shows who they are once opened', async () => {
    const user = userEvent.setup()
    render(<InterviewStub interview={INTERVIEW} title="Vòng 1" />)

    const summary = screen.getByText('1 người chấm')
    expect(screen.getByText('sep.c@partner.vn')).not.toBeVisible()
    await user.click(summary)
    expect(screen.getByText('sep.c@partner.vn')).toBeVisible()
    expect(screen.getByLabelText('Đã chấm')).toBeInTheDocument()
  })

  it('shows nothing about reviewers when the round has none', () => {
    render(<InterviewStub interview={{ ...INTERVIEW, reviewers: [] }} />)
    expect(screen.queryByText(/người chấm/)).not.toBeInTheDocument()
  })
})

import { describe, expect, it } from 'vitest'
import {
  hasRoundReviews,
  interviewDateParts,
  interviewModeLabel,
  interviewRoundLabel,
  interviewStatusTag,
  interviewTimeRange,
  isLiveInterview,
} from './interview-labels'

describe('interview labels', () => {
  it('maps every display status to one label and tone', () => {
    expect(interviewStatusTag('confirmed')).toEqual({ label: 'Đã xác nhận', tone: 'success' })
    expect(interviewStatusTag('done').tone).toBe('neutral')
    expect(interviewStatusTag('cancelled').tone).toBe('danger')
    expect(interviewStatusTag('mystery')).toEqual({ label: 'mystery', tone: 'neutral' })
  })

  it('knows which interviews still hold a slot', () => {
    expect(isLiveInterview({ display_status: 'awaiting' })).toBe(true)
    expect(isLiveInterview({ display_status: 'done' })).toBe(false)
  })

  it('opens round reviews from the start of the interview', () => {
    expect(hasRoundReviews({ display_status: 'confirmed' })).toBe(false)
    expect(hasRoundReviews({ display_status: 'ongoing' })).toBe(true)
    expect(hasRoundReviews({ display_status: 'done' })).toBe(true)
    expect(hasRoundReviews({ display_status: 'confirmed', reviews: { count: 1 } })).toBe(true)
  })

  it('names the round and the mode', () => {
    expect(interviewRoundLabel({ round_name: 'Kỹ thuật' }, 2)).toBe('Kỹ thuật')
    expect(interviewRoundLabel({ round_name: '' }, 2)).toBe('Vòng 2')
    expect(interviewModeLabel('onsite')).toBe('Trực tiếp')
    expect(interviewModeLabel('carrier-pigeon')).toBe('carrier-pigeon')
  })

  it('splits the start into the calendar stub parts and the time range', () => {
    const parts = interviewDateParts(new Date(2026, 10, 27, 9, 0).toISOString(), 'vi')
    expect(parts.day).toBe(27)
    expect(parts.month).toBe('Th11')
    expect(interviewTimeRange(new Date(2026, 10, 27, 9, 0).toISOString(), 45)).toBe('09:00 – 09:45')
    expect(interviewTimeRange('not a date', 30)).toBe('')
  })
})

import { describe, expect, it } from 'vitest'
import {
  batchPayload,
  batchSpanMinutes,
  batchStarts,
  initialInterviewValues,
  interviewPayload,
  interviewUpdatePayload,
  toDateInput,
  toTimeInput,
  validateInterview,
} from './interview-form'

const base = {
  roundName: ' Kỹ thuật ',
  date: '2026-11-27',
  time: '09:00',
  duration: '45',
  mode: 'onsite',
  location: ' Tầng 3 ',
  meetingUrl: '',
  interviewers: ['1002'],
  note: '',
}
const now = new Date(2026, 10, 26, 12, 0)

describe('interview form', () => {
  it('asks for a future time and the place that fits the mode', () => {
    expect(validateInterview(base, { now })).toEqual({})
    expect(validateInterview({ ...base, time: '' }, { now })).toEqual({ startsAt: 'required' })
    expect(validateInterview({ ...base, date: '2026-11-25' }, { now })).toEqual({ startsAt: 'future' })
    expect(validateInterview({ ...base, location: ' ' }, { now })).toEqual({ location: 'required' })
    expect(validateInterview({ ...base, mode: 'online', meetingUrl: 'meet' }, { now })).toEqual({ meetingUrl: 'invalid' })
  })

  it('does not check the locked time of an edit', () => {
    expect(validateInterview({ ...base, date: '2020-01-01' }, { now, editing: true })).toEqual({})
  })

  it('sends only the field of the chosen mode', () => {
    expect(interviewPayload(base)).toMatchObject({
      round_name: 'Kỹ thuật',
      duration_minutes: 45,
      mode: 'onsite',
      location: 'Tầng 3',
      meeting_url: '',
      interviewers: ['1002'],
    })
    expect(interviewUpdatePayload(base)).toEqual({
      round_name: 'Kỹ thuật', location: 'Tầng 3', meeting_url: '', interviewers: ['1002'], note: '',
    })
  })

  it('prefills a reschedule without its time and an edit with it', () => {
    const previous = {
      starts_at: new Date(2026, 11, 3, 10, 30).toISOString(),
      duration_minutes: 30,
      mode: 'online',
      meeting_url: 'https://meet.example.com/a',
      round_name: 'Vòng 2',
      interviewers: [{ public_id: '1002', name: 'Lan' }],
    }
    expect(initialInterviewValues({ previous, mode: 'reschedule' })).toMatchObject({ date: '', time: '', duration: '30', interviewers: ['1002'] })
    expect(initialInterviewValues({ previous, mode: 'edit' })).toMatchObject({ date: '2026-12-03', time: '10:30' })
    expect(toDateInput(new Date(2026, 0, 2))).toBe('2026-01-02')
    expect(toTimeInput(new Date(2026, 0, 2, 3, 4))).toBe('03:04')
  })

  it('lays several applications one after another or at the same time', () => {
    const sequence = { ...base, arrangement: 'sequence', gap: '15' }
    const times = (values) => batchStarts(values, 3).map(toTimeInput)
    expect(times(sequence)).toEqual(['09:00', '10:00', '11:00'])
    expect(times({ ...sequence, arrangement: 'same' })).toEqual(['09:00', '09:00', '09:00'])
    expect(batchStarts({ ...sequence, time: '' }, 3)).toEqual([])
    expect(batchSpanMinutes(sequence, 3)).toBe(165)
    expect(batchSpanMinutes({ ...sequence, arrangement: 'same' }, 3)).toBe(45)

    const payload = batchPayload(sequence, ['app_1', 'app_2'])
    expect(payload).not.toHaveProperty('starts_at')
    expect(payload).toMatchObject({ location: 'Tầng 3', duration_minutes: 45, mode: 'onsite' })
    expect(payload.slots.map((slot) => slot.application)).toEqual(['app_1', 'app_2'])
    expect(new Date(payload.slots[1].starts_at) - new Date(payload.slots[0].starts_at)).toBe(60 * 60_000)
  })
})

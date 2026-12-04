import { describe, expect, it } from 'vitest'
import { calendarLinkOf, isReviewStage, roundsForDisplay, splitRounds } from './interview-rounds'

const at = (day, status, display_status) => ({ public_id: `itv_${day}`, starts_at: new Date(2026, 11, day, 9).toISOString(), status, display_status })

describe('interview rounds', () => {
  it('orders rounds, sets replaced proposals apart and finds the next live round', () => {
    const { rounds, replaced, next } = splitRounds([
      at(7, 'accepted', 'confirmed'),
      at(5, 'proposed', 'awaiting'),
      at(1, 'accepted', 'done'),
      at(3, 'superseded', 'superseded'),
    ])
    expect(rounds.map((item) => item.public_id)).toEqual(['itv_1', 'itv_5', 'itv_7'])
    expect(replaced.map((item) => item.public_id)).toEqual(['itv_3'])
    expect(next.public_id).toBe('itv_5')
    expect(splitRounds([at(1, 'accepted', 'done')]).next).toBeNull()
  })

  it('shows upcoming rounds soonest first, then past rounds newest first, keeping round numbers', () => {
    const { rounds } = splitRounds([
      at(1, 'accepted', 'done'),
      at(10, 'proposed', 'awaiting'),
      at(7, 'accepted', 'confirmed'),
      at(3, 'cancelled', 'cancelled'),
    ])
    expect(roundsForDisplay(rounds).map(({ interview, number }) => [interview.public_id, number])).toEqual([
      ['itv_7', 3],
      ['itv_10', 4],
      ['itv_3', 2],
      ['itv_1', 1],
    ])
  })

  it('points at the interview on the calendar without opening it', () => {
    expect(calendarLinkOf({ public_id: 'itv_1', starts_at: new Date(2026, 0, 9, 10).toISOString() }))
      .toBe('/lich-phong-van?view=month&month=2026-01&day=2026-01-09&highlight=itv_1')
  })

  it('lists a round on the reviews tab once done, scored or with invited reviewers', () => {
    const upcoming = { public_id: 'itv_2', display_status: 'confirmed', reviews: { count: 0 } }
    expect(isReviewStage(upcoming)).toBe(false)
    expect(isReviewStage(upcoming, new Set(['itv_2']))).toBe(true)
    expect(isReviewStage({ ...upcoming, display_status: 'done' })).toBe(true)
    expect(isReviewStage({ ...upcoming, reviews: { count: 1 } })).toBe(true)
  })
})

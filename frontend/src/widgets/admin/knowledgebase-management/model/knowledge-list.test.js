// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { activeKnowledgeView, isReviewOverdue, knowledgeSummaryParams, knowledgeTone, knowledgeViewPatch } from './knowledge-list'

describe('knowledge list model', () => {
  it('keeps aggregate filters but drops pagination and ordering', () => {
    expect(knowledgeSummaryParams({ q: 'cv', category: 'ho-so', ordering: '-category', page: 3 }))
      .toEqual({ q: 'cv', category: 'ho-so' })
  })

  it('keeps the tile filters out of the summary so tile counts stay put', () => {
    expect(knowledgeSummaryParams({ q: 'cv', revision_status: 'DRAFT', review_due: 'overdue', published: 'true' }))
      .toEqual({ q: 'cv' })
  })

  it('switches between tiles by replacing their filters', () => {
    expect(activeKnowledgeView({ q: 'cv' })).toBe('all')
    expect(activeKnowledgeView({ revision_status: 'DRAFT' })).toBe('drafts')
    expect(activeKnowledgeView({ review_due: 'due_soon' })).toBe('')
    expect(knowledgeViewPatch('overdue')).toEqual({ published: '', revision_status: '', review_due: 'overdue' })
  })

  it('maps entity colors to design-system tones', () => {
    expect(knowledgeTone('success')).toBe('success')
    expect(knowledgeTone('processing')).toBe('info')
    expect(knowledgeTone('default')).toBe('neutral')
  })

  it('flags a review date only once it has passed', () => {
    const now = Date.parse('2026-08-10T00:00:00Z')
    expect(isReviewOverdue('2026-08-01T00:00:00Z', now)).toBe(true)
    expect(isReviewOverdue('2026-09-01T00:00:00Z', now)).toBe(false)
    expect(isReviewOverdue(null, now)).toBe(false)
  })
})

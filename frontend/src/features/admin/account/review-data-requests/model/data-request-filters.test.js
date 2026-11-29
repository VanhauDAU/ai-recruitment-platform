// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  activeQuickChipKey,
  activeTileKey,
  buildQueryParams,
  computeSlaState,
  decisionPresets,
  defaultOrderingFor,
  hasNonDefaultFilters,
  isExportActive,
  parseQueueFilters,
} from './data-request-filters'

describe('data-request-filters', () => {
  it('parses default filters and omits default ordering from API params', () => {
    const filters = parseQueueFilters(new URLSearchParams())
    expect(filters.status).toBe('pending')
    expect(filters.ordering).toBe('created_at')
    expect(filters.defaultOrdering).toBe('created_at')
    expect(buildQueryParams(filters)).toEqual({ status: 'pending', page: 1 })
    expect(activeTileKey(filters)).toBe('pending')
    expect(hasNonDefaultFilters(filters)).toBe(false)
  })

  it('uses newest-first default ordering for closed and all views', () => {
    expect(defaultOrderingFor({ status: 'completed', sla: '' })).toBe('-created_at')
    expect(defaultOrderingFor({ status: 'all', sla: '' })).toBe('-created_at')
    expect(defaultOrderingFor({ status: 'pending', sla: 'overdue' })).toBe('created_at')
  })

  it('tracks active tiles and quick filter chips accurately', () => {
    const overdue = parseQueueFilters(new URLSearchParams('status=pending&sla=overdue'))
    expect(activeTileKey(overdue)).toBe('overdue')
    expect(activeQuickChipKey(overdue)).toBe('')

    const dueSoon = parseQueueFilters(new URLSearchParams('status=pending&sla=due_soon'))
    expect(activeTileKey(dueSoon)).toBe('')
    expect(activeQuickChipKey(dueSoon)).toBe('due_soon')

    const exportActive = parseQueueFilters(new URLSearchParams('status=completed&export_active=true'))
    expect(activeTileKey(exportActive)).toBe('')
    expect(activeQuickChipKey(exportActive)).toBe('export_active')
    expect(buildQueryParams(exportActive)).toEqual({
      status: 'completed',
      export_active: 'true',
      page: 1,
    })
  })

  it('computes SLA state across pending and handled requests', () => {
    const now = new Date('2026-11-29T12:00:00Z').getTime()
    const within = computeSlaState(
      { status: 'pending', created_at: '2026-11-29T00:00:00Z' },
      now,
    )
    expect(within.state).toBe('within_sla')
    expect(within.tone).toBe('emerald')

    const dueSoon = computeSlaState(
      { status: 'pending', created_at: '2026-11-27T06:00:00Z' },
      now,
    )
    expect(dueSoon.state).toBe('due_soon')
    expect(dueSoon.tone).toBe('amber')

    const overdue = computeSlaState(
      { status: 'pending', created_at: '2026-11-25T00:00:00Z' },
      now,
    )
    expect(overdue.state).toBe('overdue')
    expect(overdue.tone).toBe('red')

    const met = computeSlaState(
      {
        status: 'completed',
        created_at: '2026-11-28T00:00:00Z',
        handled_at: '2026-11-28T10:00:00Z',
      },
      now,
    )
    expect(met.state).toBe('met')
    expect(met.tone).toBe('emerald')
  })

  it('detects active export windows and returns action presets', () => {
    const now = new Date('2026-11-29T12:00:00Z').getTime()
    expect(
      isExportActive(
        {
          kind: 'export',
          status: 'completed',
          export_available_until: '2026-12-03T12:00:00Z',
        },
        now,
      ),
    ).toBe(true)
    expect(
      isExportActive(
        {
          kind: 'export',
          status: 'completed',
          export_available_until: '2026-11-28T12:00:00Z',
        },
        now,
      ),
    ).toBe(false)
    expect(decisionPresets('reject', 'erasure').length).toBeGreaterThan(0)
    expect(decisionPresets('complete', 'export').length).toBeGreaterThan(0)
  })
})

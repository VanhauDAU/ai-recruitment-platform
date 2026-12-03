// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  activeQuickChipKey,
  activeTileKey,
  buildQueryParams,
  computeSlaState,
  decisionPresets,
  hasNonDefaultFilters,
  isExportActive,
  normalizeFilters,
} from './data-request-filters'

describe('data-request-filters', () => {
  it('treats a missing status as pending and leaves default ordering to the server', () => {
    const filters = normalizeFilters({ status: '', ordering: '' })
    expect(filters.status).toBe('pending')
    expect(buildQueryParams(filters)).toEqual({ status: 'pending', page: 1 })
    expect(activeTileKey(filters)).toBe('pending')
    expect(hasNonDefaultFilters(filters)).toBe(false)
  })

  it('drops the status filter for "all" and forwards explicit ordering and page', () => {
    const filters = normalizeFilters({ status: 'all', ordering: '-handled_at' })
    expect(buildQueryParams(filters, 3)).toEqual({ ordering: '-handled_at', page: 3 })
    expect(hasNonDefaultFilters(filters)).toBe(true)
  })

  it('tracks active tiles and quick filter chips accurately', () => {
    const overdue = normalizeFilters({ status: 'pending', sla: 'overdue' })
    expect(activeTileKey(overdue)).toBe('overdue')
    expect(activeQuickChipKey(overdue)).toBe('')

    const dueSoon = normalizeFilters({ sla: 'due_soon' })
    expect(activeTileKey(dueSoon)).toBe('')
    expect(activeQuickChipKey(dueSoon)).toBe('due_soon')

    const exportActive = normalizeFilters({ status: 'completed', export_active: 'true' })
    expect(activeTileKey(exportActive)).toBe('')
    expect(activeQuickChipKey(exportActive)).toBe('export_active')
    expect(buildQueryParams(exportActive)).toEqual({ status: 'completed', export_active: 'true', page: 1 })
  })

  it('computes SLA state across pending and handled requests', () => {
    const now = new Date('2026-11-29T12:00:00Z').getTime()
    const within = computeSlaState({ status: 'pending', created_at: '2026-11-29T00:00:00Z' }, now)
    expect(within).toMatchObject({ state: 'within_sla', tone: 'success', percent: 17 })

    const dueSoon = computeSlaState({ status: 'pending', created_at: '2026-11-27T06:00:00Z' }, now)
    expect(dueSoon).toMatchObject({ state: 'due_soon', tone: 'warning' })

    const overdue = computeSlaState({ status: 'pending', created_at: '2026-11-25T00:00:00Z' }, now)
    expect(overdue).toMatchObject({ state: 'overdue', tone: 'danger', percent: 100 })
    expect(overdue.text).not.toBe('')

    const met = computeSlaState({
      status: 'completed',
      created_at: '2026-11-28T00:00:00Z',
      handled_at: '2026-11-28T10:00:00Z',
    }, now)
    expect(met).toMatchObject({ state: 'met', tone: 'success' })
  })

  it('detects active export windows and returns action presets', () => {
    const now = new Date('2026-11-29T12:00:00Z').getTime()
    const exportRow = { kind: 'export', status: 'completed' }
    expect(isExportActive({ ...exportRow, export_available_until: '2026-12-03T12:00:00Z' }, now)).toBe(true)
    expect(isExportActive({ ...exportRow, export_available_until: '2026-11-28T12:00:00Z' }, now)).toBe(false)
    expect(decisionPresets('reject', 'erasure').length).toBeGreaterThan(0)
    expect(decisionPresets('complete', 'export').length).toBeGreaterThan(0)
  })
})

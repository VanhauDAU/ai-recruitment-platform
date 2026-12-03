import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import AnnouncementTable from './AnnouncementTable'

const ROW = {
  public_id: 'ann_1',
  internal_name: 'Bảo trì hệ thống',
  surfaces: ['candidate'],
  presentation_status: 'live',
  active_revision_number: 1,
  draft_revision_number: null,
  kind: 'maintenance',
  starts_at: null,
  ends_at: null,
  priority: 80,
  impressions: 1200,
  clicks: 30,
  ctr: 2.5,
  dismisses: 4,
  created_at: '2026-07-29T06:00:00Z',
  updated_at: '2026-07-30T06:00:00Z',
}

function renderTable(props = {}) {
  const handlers = { onOrderingChange: vi.fn(), onOpen: vi.fn() }
  render(<AnnouncementTable rows={[ROW]} ordering="-updated_at" {...handlers} {...props} />)
  return handlers
}

describe('AnnouncementTable', () => {
  it('makes every data column server-sortable and keeps actions exempt', () => {
    renderTable()

    const headers = screen.getAllByRole('columnheader')
    expect(headers).toHaveLength(11)
    expect(headers.slice(0, 10).every((header) => header.hasAttribute('aria-sort'))).toBe(true)
    expect(screen.getByRole('columnheader', { name: 'Thao tác' })).not.toHaveAttribute('aria-sort')
    expect(screen.getByRole('columnheader', { name: /Cập nhật/ })).toHaveAttribute('aria-sort', 'descending')
  })

  it('sends the next server ordering when a header is clicked', () => {
    const { onOrderingChange } = renderTable()

    fireEvent.click(screen.getByRole('button', { name: /Ưu tiên/ }))

    expect(onOrderingChange).toHaveBeenCalledWith('priority')
  })

  it('opens the detail from the row action', () => {
    const { onOpen } = renderTable()

    fireEvent.click(screen.getByRole('button', { name: 'Chi tiết' }))

    expect(onOpen).toHaveBeenCalledWith('ann_1')
  })
})

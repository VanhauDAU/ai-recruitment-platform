import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import AnnouncementDetailSheet from './AnnouncementDetailSheet'

vi.mock('./AnnouncementMetrics', () => ({ default: () => <div /> }))
vi.mock('./AnnouncementPreview', () => ({ default: () => <div /> }))

function detailFor(lifecycleState) {
  return {
    public_id: 'ann_1',
    internal_name: 'Thông báo bảo trì',
    lifecycle_state: lifecycleState,
    presentation_status: lifecycleState,
    revision_token: 7,
    dismissal_version: 3,
    draft_revision_number: null,
    revisions: [{
      number: 2,
      kind: 'maintenance',
      priority: 500,
      surfaces: ['candidate'],
      include_path_prefixes: [],
      exclude_path_prefixes: [],
      message_vi: 'Hệ thống bảo trì.',
      is_active: true,
      starts_at: null,
      ends_at: null,
    }],
    audit_events: [],
  }
}

function renderSheet(lifecycleState, overrides = {}) {
  const onAction = vi.fn()
  render(
    <AnnouncementDetailSheet
      open
      query={{ data: detailFor(lifecycleState), isPending: false, isError: false }}
      onAction={onAction}
      onClose={vi.fn()}
      onDuplicate={vi.fn()}
      onEdit={vi.fn()}
      onReload={vi.fn()}
      onRename={vi.fn()}
      {...overrides}
    />,
  )
  return { onAction }
}

describe('AnnouncementDetailSheet', () => {
  it('lets an operator re-show a published announcement to readers who closed it', async () => {
    const { onAction } = renderSheet('published')

    fireEvent.click(await screen.findByRole('button', { name: /Hiện lại cho người đã đóng/ }))

    expect(onAction).toHaveBeenCalledWith('reset-dismissals')
  })

  it('surfaces the dismissal version so a hidden announcement is diagnosable', async () => {
    renderSheet('published')

    expect(await screen.findByText('Phiên bản hiển thị lại')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('hides the action while the announcement is not live', async () => {
    renderSheet('paused')

    expect(await screen.findByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Hiện lại cho người đã đóng/ })).not.toBeInTheDocument()
  })

  it('offers a reload when another session changed the announcement', async () => {
    const onReload = vi.fn()
    renderSheet('published', { conflict: { detail: 'Revision token đã cũ.' }, onReload })

    fireEvent.click(await screen.findByRole('button', { name: 'Tải bản mới nhất' }))

    expect(onReload).toHaveBeenCalled()
  })
})

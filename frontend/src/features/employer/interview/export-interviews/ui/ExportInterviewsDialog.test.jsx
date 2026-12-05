import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import ExportInterviewsDialog from './ExportInterviewsDialog'

const mocks = vi.hoisted(() => ({
  exportInterviews: vi.fn(),
  exportInterviewsPdf: vi.fn(),
  getInterviews: vi.fn(),
  triggerBlobDownload: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  getReviewContacts: vi.fn(),
}))

vi.mock('@/entities/messaging/interview', () => ({
  exportInterviews: mocks.exportInterviews,
  exportInterviewsPdf: mocks.exportInterviewsPdf,
  getInterviews: mocks.getInterviews,
  interviewKeys: { list: (params) => ['interviews', 'list', params] },
}))
vi.mock('@/entities/application/application/api/application.api', async (importOriginal) => ({
  ...(await importOriginal()),
  getReviewContacts: mocks.getReviewContacts,
}))
vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload: mocks.triggerBlobDownload }))
vi.mock('@/shared/lib/toast', () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }))

const PARAMS = { scope: 'company', member: 'usr_2', status: 'accepted', date_from: '2026-12-08', date_to: '2026-12-12' }

describe('ExportInterviewsDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getReviewContacts.mockResolvedValue([])
    mocks.getInterviews.mockResolvedValue([
      { public_id: 'itv_1', starts_at: '2026-12-08T02:00:00Z' },
      { public_id: 'itv_2', starts_at: '2026-12-09T07:00:00Z' },
    ])
  })

  it('exports the company sheet as Excel with the calendar filters', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const blob = new Blob(['xlsx'])
    mocks.exportInterviews.mockResolvedValue(blob)

    render(withQueryClient(<ExportInterviewsDialog params={PARAMS} count={2} onClose={onClose} />))
    await screen.findByText('2 buổi · 2 ngày')
    expect(screen.getByRole('button', { name: 'Cả công ty' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Tải Excel' }))

    await waitFor(() => expect(mocks.exportInterviews).toHaveBeenCalledWith({
      scope: 'company',
      member: 'usr_2',
      status: 'accepted',
      date_from: '2026-12-08',
      date_to: '2026-12-12',
      exclude_inactive: true,
    }))
    expect(mocks.triggerBlobDownload).toHaveBeenCalledWith(blob, 'lich-phong-van-2026-12-08-2026-12-12.xlsx')
    expect(onClose).toHaveBeenCalled()
  })

  it('exports one reviewer sheet as PDF only for a well-formed email', async () => {
    const user = userEvent.setup()
    mocks.exportInterviewsPdf.mockResolvedValue(new Blob(['pdf']))

    render(withQueryClient(<ExportInterviewsDialog params={PARAMS} count={2} onClose={vi.fn()} />))
    await user.click(screen.getByRole('button', { name: 'Theo người chấm' }))
    expect(screen.getByText('Nhập email người chấm để xem số buổi')).toBeInTheDocument()
    const email = screen.getByLabelText(/Email người chấm/)
    await user.type(email, 'sep.c@gmial.com')
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('button', { name: 'Tải PDF' }))
    expect(await screen.findByText(/có phải|ý bạn là/i)).toBeInTheDocument()
    expect(mocks.exportInterviewsPdf).not.toHaveBeenCalled()

    await user.clear(email)
    await user.type(email, 'Sep.C@Partner.vn')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(mocks.getInterviews).toHaveBeenLastCalledWith(expect.objectContaining({
      scope: 'company', reviewer_email: 'sep.c@partner.vn',
    })))
    await user.click(screen.getByRole('button', { name: 'Tải PDF' }))
    await waitFor(() => expect(mocks.exportInterviewsPdf).toHaveBeenCalledWith({
      scope: 'company',
      reviewer_email: 'sep.c@partner.vn',
      status: 'accepted',
      date_from: '2026-12-08',
      date_to: '2026-12-12',
      exclude_inactive: true,
    }))
  })

  it('blocks download when nothing matches', async () => {
    mocks.getInterviews.mockResolvedValue([])
    render(withQueryClient(<ExportInterviewsDialog params={{ ...PARAMS, scope: 'mine' }} count={0} onClose={vi.fn()} />))
    expect(await screen.findByText('Không có buổi phù hợp')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tải Excel' })).toBeDisabled()
  })
})

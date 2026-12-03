import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CompanyContentChangeQueue from './CompanyContentChangeQueue'

const { api, toast } = vi.hoisted(() => ({
  api: {
    getAdminCompanyContentChanges: vi.fn(),
    markAdminCompanyContentChangesReviewed: vi.fn(),
    revertAdminCompanyContentChange: vi.fn(),
  },
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/entities/company/admin-company', async (importOriginal) => ({ ...await importOriginal(), ...api }))
vi.mock('@/shared/lib/toast', () => ({ message: toast }))

const CHANGE = {
  public_id: 'cch_1',
  status: 'unreviewed',
  status_label: 'Chưa xem',
  company: { public_id: 'co_alpha', name: 'Alpha Tech', public_path: '/cong-ty/alpha', content_review_required: false },
  actor_email: 'owner@alpha.vn',
  sections: ['hero'],
  changed_fields: [
    { field: 'headline', label: 'Khẩu hiệu', kind: 'text', before: '', after: 'Số 1 Việt Nam' },
    { field: 'culture', label: 'Văn hoá', kind: 'html', before: null, after: '<p>Minh bạch</p><script>x()</script>' },
  ],
  created_at: '2026-11-19T03:00:00Z',
  reviewed_by_email: '',
  reviewed_at: null,
  review_note: '',
}

function renderQueue() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CompanyContentChangeQueue />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CompanyContentChangeQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getAdminCompanyContentChanges.mockResolvedValue({ count: 1, results: [CHANGE] })
  })

  const findRow = async () => (await screen.findByText('Alpha Tech')).closest('tr')

  it('lists unreviewed changes and shows the before/after of a row', async () => {
    const user = userEvent.setup()
    renderQueue()
    const row = await findRow()

    expect(api.getAdminCompanyContentChanges).toHaveBeenCalledWith({ page: 1, status: 'unreviewed' }, expect.anything())
    expect(within(row).getByText('Đầu trang')).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: 'Mở rộng' }))
    expect(await screen.findByText('Số 1 Việt Nam')).toBeInTheDocument()
    expect(screen.getByText('Minh bạch')).toBeInTheDocument()
    expect(document.querySelector('script')).toBeNull()
  })

  it('marks a row reviewed, one at a time or in bulk', async () => {
    const user = userEvent.setup()
    api.markAdminCompanyContentChangesReviewed.mockResolvedValue({ count: 1 })
    renderQueue()
    const row = await findRow()

    await user.click(within(row).getByRole('button', { name: 'Đã xem' }))
    await waitFor(() => expect(api.markAdminCompanyContentChangesReviewed).toHaveBeenCalledWith(['cch_1'], expect.anything()))
    expect(toast.success).toHaveBeenCalledWith('Đã đánh dấu 1 thay đổi là đã xem.')

    await user.click(within(row).getByRole('checkbox', { name: 'Chọn dòng' }))
    await user.click(screen.getByRole('button', { name: 'Đánh dấu đã xem (1)' }))
    await waitFor(() => expect(api.markAdminCompanyContentChangesReviewed).toHaveBeenCalledTimes(2))
  })

  it('reverts with a reason and can require review for the company', async () => {
    const user = userEvent.setup()
    api.revertAdminCompanyContentChange.mockResolvedValue({ ...CHANGE, status: 'reverted' })
    renderQueue()
    const row = await findRow()

    await user.click(within(row).getByRole('button', { name: 'Hoàn tác' }))
    const dialog = await screen.findByRole('dialog', { name: 'Hoàn tác thay đổi nội dung' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Khẩu hiệu sai sự thật về quy mô.')
    await user.click(within(dialog).getByRole('checkbox'))
    await user.click(within(dialog).getByRole('button', { name: 'Hoàn tác' }))

    await waitFor(() => expect(api.revertAdminCompanyContentChange).toHaveBeenCalledWith('cch_1', {
      reason: 'Khẩu hiệu sai sự thật về quy mô.',
      requireReview: true,
    }))
    expect(toast.success).toHaveBeenCalledWith('Đã hoàn tác và thông báo cho nhà tuyển dụng.')
  })
})

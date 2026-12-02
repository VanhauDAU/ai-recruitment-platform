import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ApplicationJobHistoryTab from './ApplicationJobHistoryTab'

const api = vi.hoisted(() => ({ getRecruiterApplicationPage: vi.fn() }))
vi.mock('@/entities/application/application/api/application.api', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const CURRENT = { public_id: 'a1', candidate_public_id: 'cand_1', job_title: 'Fullstack Developer', job_effective_state: 'active', status: 'shortlisted', applied_at: '2026-12-02T08:00:00Z' }
const OTHER = { public_id: 'a2', candidate_public_id: 'cand_1', job_title: 'Backend Python', job_effective_state: 'expired', status: 'interviewed', applied_at: '2026-11-20T08:00:00Z' }

function renderTab(onOpen = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ApplicationJobHistoryTab application={CURRENT} onOpen={onOpen} />
    </QueryClientProvider>,
  )
  return onOpen
}

describe('ApplicationJobHistoryTab', () => {
  it("lists the candidate's applications to the company and opens another one", async () => {
    const user = userEvent.setup()
    api.getRecruiterApplicationPage.mockResolvedValue({ count: 2, results: [CURRENT, OTHER] })
    const onOpen = renderTab()

    const list = await screen.findByRole('list', { name: 'Lịch sử ứng tuyển' })
    const [current, other] = within(list).getAllByRole('listitem')
    expect(api.getRecruiterApplicationPage).toHaveBeenCalledWith(expect.objectContaining({ candidate: 'cand_1' }))
    expect(screen.getByText('2 vị trí')).toBeInTheDocument()

    expect(within(current).getByText('Hồ sơ đang xem')).toBeInTheDocument()
    expect(within(current).getByText('Đang tuyển')).toBeInTheDocument()
    expect(within(current).queryByRole('button', { name: 'Xem chi tiết' })).not.toBeInTheDocument()

    expect(within(other).getByText('Hết hạn')).toBeInTheDocument()
    expect(within(other).getByText('Phỏng vấn')).toBeInTheDocument()
    expect(within(other).getByText('20/11/2026')).toBeInTheDocument()
    await user.click(within(other).getByRole('button', { name: 'Xem chi tiết' }))
    expect(onOpen).toHaveBeenCalledWith(OTHER)
  })
})

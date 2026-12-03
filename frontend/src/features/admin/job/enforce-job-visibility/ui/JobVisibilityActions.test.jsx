import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import JobVisibilityActions from './JobVisibilityActions'

const { decideAdminJob } = vi.hoisted(() => ({ decideAdminJob: vi.fn() }))

vi.mock('@/entities/job/admin-job', async (importOriginal) => ({
  ...(await importOriginal()),
  decideAdminJob,
}))
vi.mock('@/shared/lib/toast', () => ({ message: { error: vi.fn(), success: vi.fn() } }))

const job = { public_id: 'jb_1', title: 'Backend Engineer', review_token: 'token-1', state_actions: ['hide', 'restore'] }

function renderActions() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
      <JobVisibilityActions job={job} />
    </QueryClientProvider>,
  )
}

describe('JobVisibilityActions', () => {
  it('hides a job with a hold level, a reason and a note bound to the reviewed version', async () => {
    decideAdminJob.mockResolvedValue({ ...job, state_actions: ['restore'] })
    renderActions()

    fireEvent.click(screen.getByRole('button', { name: 'Tạm ẩn tin' }))
    const dialog = await screen.findByRole('dialog', { name: 'Tạm ẩn tin tuyển dụng' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạm ẩn tin' }))
    await waitFor(() => expect(within(dialog).getByRole('textbox', { name: /Ghi chú tạm ẩn/ })).toHaveAttribute('aria-invalid', 'true'))
    expect(decideAdminJob).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('combobox', { name: /Căn cứ xử lý/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Có dấu hiệu lừa đảo' }))
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Ghi chú tạm ẩn/ }), { target: { value: ' Cần xác minh. ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tạm ẩn tin' }))

    await waitFor(() => expect(decideAdminJob).toHaveBeenCalledWith('jb_1', {
      action: 'hide',
      hold: 'manual_review',
      reason_code: 'fraud_risk',
      note: 'Cần xác minh.',
      review_token: 'token-1',
    }))
  })
})

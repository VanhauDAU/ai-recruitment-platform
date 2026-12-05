import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import InterviewResponse from './InterviewResponse'

const respondToInterview = vi.hoisted(() => vi.fn())
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), respondToInterview }))

function renderUi(interview) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><InterviewResponse interview={interview} /></QueryClientProvider>)
}

describe('InterviewResponse', () => {
  it('offers accept, another time and decline while the invitation waits', async () => {
    const user = userEvent.setup()
    respondToInterview.mockResolvedValue({})
    renderUi({ public_id: 'itv_1', actions: { respond: true } })
    expect(screen.getByRole('button', { name: 'Nhận lịch' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Xin đổi giờ' }))
    await user.type(await screen.findByRole('textbox'), 'Chiều thứ Sáu')
    await user.click(screen.getByRole('button', { name: 'Gửi đề nghị' }))
    await waitFor(() => expect(respondToInterview).toHaveBeenCalledWith('itv_1', { action: 'reschedule', note: 'Chiều thứ Sáu' }))
  })

  it('renders nothing once the schedule is settled', () => {
    const { container } = renderUi({ public_id: 'itv_2', status: 'accepted', actions: { respond: false } })
    expect(container).toBeEmptyDOMElement()
  })
})

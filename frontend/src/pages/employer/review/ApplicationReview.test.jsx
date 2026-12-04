import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ApplicationReview from './ApplicationReview'

const api = vi.hoisted(() => ({ getPublicApplicationReview: vi.fn() }))
vi.mock('@/entities/application/application', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const httpError = (status) => ({ isAxiosError: true, response: { status, data: {}, headers: {} } })

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/d/abc']}>
        <Routes><Route path="/d/:token" element={<ApplicationReview />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ApplicationReview errors', () => {
  beforeEach(() => {
    api.getPublicApplicationReview.mockReset()
  })

  it('calls the link dead only when the server answers 404', async () => {
    api.getPublicApplicationReview.mockRejectedValue(httpError(404))
    renderPage()
    expect(await screen.findByText('Link đánh giá không còn hiệu lực')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
  })

  it('offers a retry when the reviewer is rate limited', async () => {
    const user = userEvent.setup()
    api.getPublicApplicationReview.mockRejectedValue(httpError(429))
    renderPage()
    expect(await screen.findByText('Chưa mở được trang đánh giá')).toBeInTheDocument()
    expect(screen.queryByText('Link đánh giá không còn hiệu lực')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(api.getPublicApplicationReview).toHaveBeenCalledTimes(2)
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PostList from './PostList'

const api = vi.hoisted(() => ({
  getAdminBlogPosts: vi.fn(),
  getAdminBlogSummary: vi.fn(),
  getAdminBlogCategories: vi.fn(),
  runAdminBlogAction: vi.fn(),
}))
vi.mock('@/entities/content/blog', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const post = (id, title, state, actions) => ({
  public_id: id,
  title,
  slug: id,
  editorial_state: state,
  editorial_state_label: state,
  allowed_actions: actions,
  completeness: { score: 50 },
  view_count: 3,
  updated_at: '2026-07-27T08:00:00Z',
})

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><PostList /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PostList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getAdminBlogPosts.mockResolvedValue({
      count: 2,
      results: [post('ps_a', 'Bài A', 'draft', ['edit', 'archive']), post('ps_b', 'Bài B', 'published', ['edit', 'archive'])],
    })
    api.getAdminBlogSummary.mockResolvedValue({ all: 2, draft: 1, published: 1 })
    api.getAdminBlogCategories.mockResolvedValue([])
    api.runAdminBlogAction.mockImplementation((id) => Promise.resolve({ slug: id }))
  })

  it('sorts on the server by column, ascending then descending', async () => {
    renderList()
    await screen.findByText('Bài A')
    expect(api.getAdminBlogPosts).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: '-updated_at', page: 1 }), expect.anything())
    const header = screen.getByRole('columnheader', { name: /Lượt xem/ })
    expect(header).toHaveAttribute('aria-sort', 'none')

    fireEvent.click(within(header).getByRole('button'))
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'ascending'))
    expect(api.getAdminBlogPosts).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: 'view_count' }), expect.anything())

    fireEvent.click(within(header).getByRole('button'))
    await waitFor(() => expect(header).toHaveAttribute('aria-sort', 'descending'))
    expect(api.getAdminBlogPosts).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: '-view_count' }), expect.anything())
  })

  it('archives the selected posts with a required reason', async () => {
    renderList()
    await screen.findByText('Bài A')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chọn tất cả dòng trên trang' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Đổi trạng thái 2 bài' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Ẩn bài viết' }))

    const dialog = await screen.findByRole('dialog', { name: 'Ẩn bài viết?' })
    expect(dialog).toHaveTextContent('2 bài viết đã chọn')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ẩn bài viết' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    expect(api.runAdminBlogAction).not.toHaveBeenCalled()

    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: 'Nội dung cần rà soát lại' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ẩn bài viết' }))
    await waitFor(() => expect(api.runAdminBlogAction).toHaveBeenCalledTimes(2))
    expect(api.runAdminBlogAction).toHaveBeenCalledWith('ps_a', 'archive', { note: 'Nội dung cần rà soát lại' })
  })
})

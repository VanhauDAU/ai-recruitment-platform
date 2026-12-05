import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KnowledgeCategoryManager from './KnowledgeCategoryManager'

const api = vi.hoisted(() => ({
  createAdminKnowledgeCategory: vi.fn(),
  getAdminKnowledgeCategories: vi.fn(),
  reorderAdminKnowledgeCategories: vi.fn(),
  setAdminKnowledgeCategoryActive: vi.fn(),
  updateAdminKnowledgeCategory: vi.fn(),
}))

vi.mock('@/entities/content/knowledgebase', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const category = (id, name, extra = {}) => ({
  public_id: id,
  name,
  slug: id,
  description: '',
  is_active: true,
  review_interval_days: 180,
  revision_token: 1,
  article_count: 2,
  public_article_count: 0,
  ...extra,
})

function renderManager() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <KnowledgeCategoryManager open onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

describe('KnowledgeCategoryManager', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getAdminKnowledgeCategories.mockResolvedValue([
      category('account', 'Tài khoản', { audience: 'candidate' }),
      category('jobs', 'Việc làm', { audience: 'employer', public_article_count: 3 }),
    ])
  })

  it('validates the slug before creating a category', async () => {
    const user = userEvent.setup()
    api.createAdminKnowledgeCategory.mockResolvedValue({})
    renderManager()
    const dialog = await screen.findByRole('dialog', { name: 'Quản lý chuyên mục' })

    await user.type(within(dialog).getByLabelText('Tên chuyên mục'), 'Thanh toán')
    await user.type(within(dialog).getByLabelText('Slug'), 'Thanh Toan')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo chuyên mục' }))
    expect(await within(dialog).findByText('Slug chỉ gồm chữ thường, số và dấu gạch ngang.')).toBeInTheDocument()
    expect(api.createAdminKnowledgeCategory).not.toHaveBeenCalled()

    await user.clear(within(dialog).getByLabelText('Slug'))
    await user.type(within(dialog).getByLabelText('Slug'), 'thanh-toan')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo chuyên mục' }))
    await waitFor(() => expect(api.createAdminKnowledgeCategory).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Thanh toán',
      slug: 'thanh-toan',
      audience: 'candidate',
      review_interval_days: 180,
    })))
  })

  it('moves a category down and asks before hiding one with public articles', async () => {
    const user = userEvent.setup()
    api.reorderAdminKnowledgeCategories.mockResolvedValue([])
    renderManager()

    const list = await screen.findByRole('list', { name: 'Danh sách chuyên mục' })
    expect(list).toHaveTextContent('Ứng viên')
    expect(list).toHaveTextContent('Nhà tuyển dụng')

    await user.click(screen.getByRole('button', { name: 'Đưa Tài khoản xuống' }))
    await waitFor(() => expect(api.reorderAdminKnowledgeCategories).toHaveBeenCalledWith(['jobs', 'account'], expect.anything()))

    await user.click(screen.getByRole('switch', { name: 'Việc làm' }))
    expect(await screen.findByRole('dialog', { name: 'Ẩn chuyên mục' })).toHaveTextContent('3 bài công khai')
    expect(api.setAdminKnowledgeCategoryActive).not.toHaveBeenCalled()
  })
})

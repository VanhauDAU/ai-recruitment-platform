import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import KnowledgeRevisionHistory from './KnowledgeRevisionHistory'

const { publishAdminKnowledgeRevision } = vi.hoisted(() => ({ publishAdminKnowledgeRevision: vi.fn() }))

vi.mock('@/entities/content/knowledgebase', async (importOriginal) => ({
  ...(await importOriginal()),
  publishAdminKnowledgeRevision,
}))

const article = {
  public_id: 'kba_1',
  lifecycle_state: 'ACTIVE',
  revision_token: 9,
  published_revision_number: 2,
  revisions: [
    { number: 3, status: 'DRAFT', body_plain_text: 'Nội dung nháp', updated_at: '2026-08-05T10:00:00Z' },
    { number: 2, status: 'PUBLISHED', body_plain_text: 'Nội dung công khai', first_published_at: '2026-08-04T10:00:00Z' },
    { number: 1, status: 'PUBLISHED', change_summary: 'Bản đầu tiên', first_published_at: '2026-08-01T10:00:00Z' },
  ],
}

function renderHistory(props = {}) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <KnowledgeRevisionHistory article={article} {...props} />
    </QueryClientProvider>,
  )
}

describe('KnowledgeRevisionHistory', () => {
  it('compares the draft with the live revision', async () => {
    const user = userEvent.setup()
    renderHistory()

    await user.click(screen.getByRole('button', { name: 'So sánh' }))
    const dialog = await screen.findByRole('dialog', { name: 'So sánh bản nháp với bản công khai' })
    expect(dialog).toHaveTextContent('Nội dung công khai')
    expect(dialog).toHaveTextContent('Nội dung nháp')
  })

  it('republishes an older revision with the current token', async () => {
    const user = userEvent.setup()
    publishAdminKnowledgeRevision.mockResolvedValue({ ...article, published_revision_number: 1 })
    renderHistory()

    expect(screen.getAllByRole('button', { name: 'Công khai lại' })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Công khai lại' }))
    const dialog = await screen.findByRole('dialog', { name: 'Công khai lại bản r1' })
    await user.click(within(dialog).getByRole('button', { name: 'Công khai lại' }))

    await waitFor(() => expect(publishAdminKnowledgeRevision).toHaveBeenCalledWith('kba_1', { revision_number: 1, revision_token: 9 }))
  })

  it('hides republishing while the editor has unsaved changes', () => {
    renderHistory({ disabled: true })
    expect(screen.queryByRole('button', { name: 'Công khai lại' })).not.toBeInTheDocument()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LabelsDialog from './LabelsDialog'

const api = vi.hoisted(() => ({
  getConversationLabels: vi.fn(),
  createConversationLabel: vi.fn(),
  setConversationLabels: vi.fn(),
}))
vi.mock('@/entities/messaging/conversation/api/conversation.api', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const hot = { public_id: 'lbl_hot', name: 'Tiềm năng', color: 'green' }
const later = { public_id: 'lbl_later', name: 'Liên hệ sau', color: 'gray' }

function renderDialog(onClose = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LabelsDialog open portal="employer" conversation={{ public_id: 'cnv_1', labels: [hot] }} onClose={onClose} />
    </QueryClientProvider>,
  )
  return onClose
}

describe('LabelsDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('creates a label, ticks it and saves the selection', async () => {
    const user = userEvent.setup()
    api.getConversationLabels.mockResolvedValue([hot, later])
    api.createConversationLabel.mockImplementation(async (_portal, payload) => {
      api.getConversationLabels.mockResolvedValue([hot, later, { public_id: 'lbl_new', ...payload }])
      return { public_id: 'lbl_new', ...payload }
    })
    api.setConversationLabels.mockResolvedValue([hot])
    const onClose = renderDialog()

    expect(await screen.findByRole('checkbox', { name: /Tiềm năng/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Liên hệ sau/ })).not.toBeChecked()

    await user.type(screen.getByRole('textbox', { name: 'Tên nhãn mới' }), 'Phỏng vấn')
    await user.click(screen.getByRole('radio', { name: 'Đỏ' }))
    await user.click(screen.getByRole('button', { name: 'Tạo' }))
    await waitFor(() => expect(api.createConversationLabel).toHaveBeenCalledWith('employer', { name: 'Phỏng vấn', color: 'red' }))
    expect(await screen.findByRole('checkbox', { name: /Phỏng vấn/ })).toBeChecked()

    await user.click(screen.getByRole('checkbox', { name: /Tiềm năng/ }))
    await user.click(screen.getByRole('button', { name: 'Lưu nhãn' }))
    await waitFor(() => expect(api.setConversationLabels).toHaveBeenCalledWith('employer', 'cnv_1', ['lbl_new']))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})

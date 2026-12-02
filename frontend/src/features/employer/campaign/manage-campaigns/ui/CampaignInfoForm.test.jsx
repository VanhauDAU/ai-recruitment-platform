import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { message } from '@/shared/lib/toast'
import CampaignInfoForm from './CampaignInfoForm'

const mocks = vi.hoisted(() => ({ createCampaign: vi.fn(), updateCampaign: vi.fn() }))
vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({ ...(await importOriginal()), ...mocks }))

function renderForm(campaign, onSaved = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <CampaignInfoForm campaign={campaign} onSaved={onSaved} />
    </QueryClientProvider>,
  )
  return onSaved
}

describe('CampaignInfoForm', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    vi.spyOn(message, 'success').mockImplementation(() => {})
    vi.spyOn(message, 'error').mockImplementation(() => {})
  })

  it('asks for a name and an end date unless the campaign runs continuously', async () => {
    const user = userEvent.setup()
    renderForm({ name: '', status: 'draft', is_continuous: false })

    await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }))

    expect(await screen.findByText('Nhập tên chiến dịch.')).toBeInTheDocument()
    expect(screen.getByText('Chọn ngày kết thúc hoặc bật tuyển liên tục.')).toBeInTheDocument()
    expect(mocks.createCampaign).not.toHaveBeenCalled()
  })

  it('creates a continuous draft with trimmed text and no end date', async () => {
    const user = userEvent.setup()
    mocks.createCampaign.mockResolvedValue({ public_id: 'camp_new', name: 'Tuyển Backend' })
    const onSaved = renderForm({ name: '', status: 'draft', is_continuous: false })

    await user.type(screen.getByRole('textbox', { name: /Tên chiến dịch/ }), '  Tuyển Backend ')
    await user.click(screen.getByRole('button', { name: 'Tuyển liên tục' }))
    await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ public_id: 'camp_new', name: 'Tuyển Backend' }))
    expect(mocks.createCampaign).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Tuyển Backend',
      is_continuous: true,
      start_date: null,
      target_date: null,
      budget_source: 'company',
    }))
  })

  it('shows field errors from the API under the field', async () => {
    const user = userEvent.setup()
    mocks.updateCampaign.mockRejectedValue({ response: { data: { budget_max: ['Ngân sách tối đa không được nhỏ hơn tối thiểu.'] } } })
    renderForm({ public_id: 'camp_1', name: 'Tuyển Backend', status: 'active', is_continuous: true })

    await user.click(screen.getByRole('button', { name: 'Lưu thông tin' }))

    expect(await screen.findByText('Ngân sách tối đa không được nhỏ hơn tối thiểu.')).toBeInTheDocument()
    expect(message.error).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Ngày bắt đầu')).toBeDisabled()
  })
})

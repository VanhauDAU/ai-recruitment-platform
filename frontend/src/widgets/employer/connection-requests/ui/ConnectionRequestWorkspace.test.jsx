import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import ConnectionRequestWorkspace from './ConnectionRequestWorkspace'

const api = vi.hoisted(() => ({ getConnectionInvitations: vi.fn(), getCampaignOptions: vi.fn(), startConversation: vi.fn() }))
vi.mock('../api/connection-requests.api', async (importOriginal) => ({
  ...(await importOriginal()),
  getConnectionInvitations: api.getConnectionInvitations,
}))
vi.mock('@/entities/campaign/campaign/api/campaign.api', async (importOriginal) => ({
  ...(await importOriginal()),
  getCampaignOptions: api.getCampaignOptions,
}))
vi.mock('@/entities/messaging/conversation', () => ({
  useStartConversation: () => ({ mutate: api.startConversation, isPending: false }),
}))
vi.mock('@/entities/system/site-settings', () => ({ useSiteSettings: () => ({ settings: { connect_enabled: true } }) }))

const ACCEPTED = {
  public_id: 'csi_1',
  code: 'UV-AB12CD',
  job: { public_id: 'job_1', title: 'Backend Engineer' },
  campaign: { public_id: 'cmp_1', name: 'Tuyển Backend' },
  status: 'accepted',
  invited_at: '2026-12-01T08:00:00Z',
  responded_at: '2026-12-02T08:00:00Z',
}
const PENDING = { ...ACCEPTED, public_id: 'csi_2', code: 'UV-ZZ9900', campaign: null, status: 'pending', responded_at: null }

function LocationProbe() {
  return <output data-testid="location-search">{useLocation().search}</output>
}
const urlParam = (key) => new URLSearchParams(screen.getByTestId('location-search').textContent).get(key)

function renderWorkspace(path = '/') {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[path]}>
      <ConnectionRequestWorkspace />
      <LocationProbe />
    </MemoryRouter>,
  ))
}

describe('ConnectionRequestWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.getCampaignOptions.mockResolvedValue([{ public_id: 'cmp_1', name: 'Tuyển Backend' }])
  })

  it('lists anonymous requests and messages only accepted candidates', async () => {
    const user = userEvent.setup()
    api.getConnectionInvitations.mockResolvedValue({ count: 2, results: [ACCEPTED, PENDING] })
    renderWorkspace()

    const table = await screen.findByRole('table', { name: 'Quản lý yêu cầu kết nối CV' })
    expect(screen.getByText('Tìm thấy 2 ứng viên')).toBeInTheDocument()
    const [, accepted, pending] = within(table).getAllByRole('row')
    expect(within(accepted).getByText('UV-AB12CD')).toBeInTheDocument()
    expect(within(accepted).getByText('Tuyển Backend')).toBeInTheDocument()
    expect(within(accepted).getByText('Đã đồng ý')).toBeInTheDocument()
    expect(within(accepted).getByText('Phản hồi 02/12/2026')).toBeInTheDocument()
    expect(within(pending).getByText('Không thuộc chiến dịch')).toBeInTheDocument()
    expect(within(pending).getByText('Đang chờ phản hồi')).toBeInTheDocument()
    expect(within(pending).queryByRole('button', { name: 'Nhắn tin' })).not.toBeInTheDocument()

    await user.click(within(accepted).getByRole('button', { name: 'Nhắn tin' }))
    expect(api.startConversation).toHaveBeenCalledWith({ invitation: 'csi_1' })
  })

  it('reads filters from the URL and turns a relative period into dates', async () => {
    api.getConnectionInvitations.mockResolvedValue({ count: 0, results: [] })
    renderWorkspace('/?status=accepted&campaign=cmp_1&time=today')

    expect(await screen.findByText('Không có yêu cầu nào khớp bộ lọc')).toBeInTheDocument()
    const params = api.getConnectionInvitations.mock.calls.at(-1)[0]
    expect(params).toMatchObject({ status: 'accepted', campaign: 'cmp_1', page_size: 20 })
    expect(params.invited_from).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(params.invited_to).toBe(params.invited_from)
    expect(screen.getByRole('button', { name: 'Thời gian gửi' })).toHaveTextContent('Hôm nay')

    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[0])
    expect(screen.getByTestId('location-search')).toBeEmptyDOMElement()
  })

  it('points to CV search when nothing has been sent yet', async () => {
    api.getConnectionInvitations.mockResolvedValue({ count: 0, results: [] })
    renderWorkspace()
    expect(await screen.findByText('Chưa gửi yêu cầu kết nối nào')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đi tới Tìm CV' })).toHaveAttribute('href', '/tuyendung/app/tim-ung-vien')
  })

  it('picks a status filter into the URL', async () => {
    const user = userEvent.setup()
    api.getConnectionInvitations.mockResolvedValue({ count: 1, results: [PENDING] })
    renderWorkspace('/?page=2')
    await screen.findByText('UV-ZZ9900')
    await user.click(screen.getByRole('combobox', { name: 'Trạng thái kết nối' }))
    await user.click(await screen.findByRole('option', { name: 'Đã từ chối' }))
    expect(urlParam('status')).toBe('declined')
    expect(urlParam('page')).toBeNull()
  })
})

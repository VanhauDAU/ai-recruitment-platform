import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/shared/lib/toast'
import CampaignChannelsList from './CampaignChannelsList'
import ChannelReport from './ChannelReport'

const mocks = vi.hoisted(() => ({
  useSocialNetworks: vi.fn(),
  getSocialConnections: vi.fn(),
  getCampaignChannels: vi.fn(),
  createCampaignChannel: vi.fn(),
  deleteCampaignChannel: vi.fn(),
  generateCampaignChannelContent: vi.fn(),
  updateCampaignChannel: vi.fn(),
  getCampaignChannelReport: vi.fn(),
  getCampaignChannelCosts: vi.fn(),
  addCampaignChannelCost: vi.fn(),
  getChannelPosts: vi.fn(),
}))

vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({ ...(await importOriginal()), ...mocks }))
const facebook = {
  key: 'facebook_page',
  platform: 'Facebook',
  label: 'Fanpage Facebook',
  channel_kind: 'facebook_page',
  capabilities: { max_chars: 5000, max_images: 4, requires_image: false, supports_delete: true },
  simulated: true,
}

const campaign = { public_id: 'camp_1', status: 'active' }
const channel = {
  public_id: 'chn_1',
  kind: 'facebook_group',
  kind_label: 'Nhóm Facebook',
  label: 'Nhóm IT Hà Nội',
  link: 'https://procv.vn/r/AbC123xy',
  links: [
    { key: 'landing', label: 'Trang tuyển dụng của chiến dịch', url: 'https://procv.vn/r/AbC123xy' },
    { key: 'company', label: 'Trang công ty', url: 'https://procv.vn/r/AbC123xy/cong-ty' },
    { key: 'jb_a', label: 'Kỹ sư Backend', url: 'https://procv.vn/r/AbC123xy/jb_a' },
    { key: 'jb_b', label: 'Kế toán', url: 'https://procv.vn/r/AbC123xy/jb_b' },
  ],
  target: 'landing',
  jobs: [],
  content: {},
  rendered_content: {},
  posted_at: null,
  posted_url: '',
  clicks: 12,
  unique_clicks: 10,
  applications: 2,
  hires: 1,
  cost: 2000000,
}

function renderWithClient(component) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{component}</MemoryRouter>
    </QueryClientProvider>,
  )
}

async function openChannel(user, label = 'Nhóm IT Hà Nội') {
  await user.click(await screen.findByText(label))
  return screen.findByRole('dialog', { name: label })
}

describe('campaign channels', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.useSocialNetworks.mockReturnValue({ data: [facebook], isLoading: false })
    mocks.getSocialConnections.mockResolvedValue([])
    mocks.getChannelPosts.mockResolvedValue([])
    vi.spyOn(toast, 'success').mockImplementation(() => {})
    vi.spyOn(toast, 'info').mockImplementation(() => {})
  })

  it('lists one row per channel and opens its details, then the composer screen in the same sheet', async () => {
    const user = userEvent.setup()
    mocks.getCampaignChannels.mockResolvedValue([channel, { ...channel, public_id: 'chn_2', kind: 'linkedin', kind_label: 'LinkedIn', label: 'LinkedIn công ty' }])
    mocks.generateCampaignChannelContent.mockResolvedValue({ ...channel, fallback_reason: 'ai_disabled' })
    mocks.updateCampaignChannel.mockResolvedValue(channel)
    renderWithClient(<CampaignChannelsList campaign={campaign} />)

    const table = await screen.findByRole('table', { name: 'Danh sách kênh' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)

    const sheet = await openChannel(user)
    expect(within(sheet).getByText(/2\.000\.000/)).toBeInTheDocument()
    expect(within(sheet).getByText('20% người bấm')).toBeInTheDocument()
    expect(within(sheet).getByRole('tab', { name: 'Bài đăng' })).toHaveAttribute('aria-selected', 'true')

    await user.click(within(sheet).getByRole('button', { name: 'Soạn bài' }))
    const composer = await screen.findByRole('dialog', { name: 'Soạn bài cho Nhóm IT Hà Nội' })
    await user.click(within(composer).getByRole('button', { name: /Soạn bằng AI/ }))
    await waitFor(() => expect(mocks.generateCampaignChannelContent).toHaveBeenCalledWith('camp_1', 'chn_1'))
    expect(mocks.updateCampaignChannel).toHaveBeenCalledWith('camp_1', 'chn_1', { jobs: [], target: 'landing' })
    expect(toast.info).toHaveBeenCalledWith('AI đang tắt nên dùng mẫu có sẵn. Hãy đọc lại và sửa cho hợp.')

    await user.click(within(composer).getAllByRole('button', { name: 'Quay lại kênh' })[0])
    expect(await screen.findByRole('dialog', { name: 'Nhóm IT Hà Nội' })).toBeInTheDocument()
  })

  it('shows the daily AI quota message and leaves the existing draft editable', async () => {
    const user = userEvent.setup()
    const draft = 'Ứng tuyển https://procv.vn/r/AbC123xy'
    const drafted = { ...channel, content: { body: draft }, rendered_content: { body: draft } }
    const detail = 'Bạn đã hết lượt dùng AI viết bài chiến dịch hôm nay. Bạn vẫn có thể tự soạn và đăng bài.'
    mocks.getCampaignChannels.mockResolvedValue([drafted])
    mocks.updateCampaignChannel.mockResolvedValue(drafted)
    mocks.generateCampaignChannelContent.mockRejectedValue({
      response: { status: 429, data: { code: 'campaign_ai_daily_quota_exhausted', detail } },
    })
    const showError = vi.spyOn(toast, 'error').mockImplementation(() => {})
    renderWithClient(<CampaignChannelsList campaign={campaign} />)

    const sheet = await openChannel(user)
    await user.click(within(sheet).getByRole('button', { name: 'Sửa' }))
    const composer = await screen.findByRole('dialog', { name: 'Soạn bài cho Nhóm IT Hà Nội' })
    await user.click(within(composer).getByRole('button', { name: 'Soạn lại bằng AI' }))

    await waitFor(() => expect(showError).toHaveBeenCalledWith(detail))
    expect(within(composer).getByRole('textbox', { name: 'Nội dung' })).toHaveValue(draft)
    expect(within(composer).getByRole('button', { name: /Lưu và sao chép/ })).toBeEnabled()
  })

  it('writes a post: jobs, link type, an inserted link, then save and copy', async () => {
    const user = userEvent.setup()
    const drafted = { ...channel, content: { body: 'Ứng tuyển {link}' }, rendered_content: { body: 'Ứng tuyển https://procv.vn/r/AbC123xy' } }
    mocks.getCampaignChannels.mockResolvedValue([drafted])
    mocks.updateCampaignChannel.mockResolvedValue(drafted)
    renderWithClient(<CampaignChannelsList campaign={campaign} />)

    const sheet = await openChannel(user)
    expect(within(sheet).getByText('Ứng tuyển https://procv.vn/r/AbC123xy')).toBeInTheDocument()
    expect(within(sheet).getByText('Tin mới nhất · Trang chiến dịch')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Sửa' }))
    const composer = await screen.findByRole('dialog', { name: 'Soạn bài cho Nhóm IT Hà Nội' })

    await user.click(within(within(composer).getByRole('group', { name: 'Tin trong bài' })).getByRole('button', { name: 'Kế toán' }))
    await user.click(within(composer).getByRole('combobox'))
    await user.click(await screen.findByRole('option', { name: 'Từng tin' }))
    expect(await within(composer).findByRole('status')).toHaveTextContent('Soạn lại bằng AI')

    await user.click(within(composer).getByRole('button', { name: /Chèn link/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Trang công ty' }))
    expect(within(composer).getByRole('textbox', { name: 'Nội dung' }))
      .toHaveValue('Ứng tuyển https://procv.vn/r/AbC123xy https://procv.vn/r/AbC123xy/cong-ty ')

    await user.click(within(composer).getByRole('button', { name: /Lưu và sao chép/ }))
    await waitFor(() => expect(mocks.updateCampaignChannel).toHaveBeenCalledWith('camp_1', 'chn_1', {
      jobs: ['jb_b'],
      target: 'job',
      content: { body: 'Ứng tuyển https://procv.vn/r/AbC123xy https://procv.vn/r/AbC123xy/cong-ty ' },
    }))

    const back = await screen.findByRole('dialog', { name: 'Nhóm IT Hà Nội' })
    await user.click(within(back).getByRole('tab', { name: 'Link & QR' }))
    expect(await within(back).findByText('https://procv.vn/r/AbC123xy/cong-ty')).toBeInTheDocument()
    expect(within(back).getByText('Tin: Kế toán')).toBeInTheDocument()
  })

  it('marks a manual channel as posted', async () => {
    const user = userEvent.setup()
    mocks.getCampaignChannels.mockResolvedValue([{ ...channel, rendered_content: { body: 'Tuyển gấp' } }])
    mocks.updateCampaignChannel.mockResolvedValue({ ...channel, posted_at: '2026-11-18T10:00:00Z' })
    renderWithClient(<CampaignChannelsList campaign={campaign} />)

    const sheet = await openChannel(user)
    await user.click(within(sheet).getByRole('checkbox', { name: 'Tôi đã đăng bài lên kênh này' }))

    await waitFor(() => expect(mocks.updateCampaignChannel).toHaveBeenCalledWith('camp_1', 'chn_1', { posted: true }))
  })

  it('records a cost with quick picks and explains what costs are for', async () => {
    const user = userEvent.setup()
    mocks.getCampaignChannels.mockResolvedValue([channel])
    mocks.getCampaignChannelCosts.mockResolvedValue([])
    mocks.addCampaignChannelCost.mockResolvedValue({})
    renderWithClient(<CampaignChannelsList campaign={{ ...campaign, budget_max: 10000000 }} />)

    const sheet = await openChannel(user)
    await user.click(within(sheet).getByRole('tab', { name: 'Chi phí' }))
    expect(await within(sheet).findByText(/ProCV không thu khoản nào/)).toBeInTheDocument()
    const summary = within(sheet).getByText('Đã chi cho kênh').closest('dl')
    expect(within(summary).getByText(/1\.000\.000/)).toBeInTheDocument()
    expect(within(summary).getByText('20%')).toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: 'Chạy quảng cáo' }))
    await user.click(within(within(sheet).getByRole('group', { name: 'Chọn nhanh số tiền' })).getAllByRole('button')[0])
    await user.click(within(sheet).getByRole('button', { name: 'Ghi khoản chi' }))

    await waitFor(() => expect(mocks.addCampaignChannelCost).toHaveBeenCalledWith('camp_1', 'chn_1', {
      amount: 500000,
      incurred_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      note: 'Chạy quảng cáo',
    }))
  })

  it('hides editing on an ended campaign and explains an empty list', async () => {
    mocks.getCampaignChannels.mockResolvedValue([])
    renderWithClient(<CampaignChannelsList campaign={{ ...campaign, status: 'completed' }} />)

    expect(await screen.findByText('Chưa có kênh nào')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Thêm kênh/ })).not.toBeInTheDocument()
  })

  it('compares channels and organic sources with totals against the budget', async () => {
    mocks.getCampaignChannelReport.mockResolvedValue({
      rows: [
        { key: 'chn_1', label: 'Nhóm IT Hà Nội', kind: 'facebook_group', unique_clicks: 10, applications: 2, apply_rate: 20, hires: 1, cost: 2000000, cost_per_application: 1000000, cost_per_hire: 2000000 },
        { key: 'organic', label: 'Tự tìm thấy trên ProCV', kind: 'organic', unique_clicks: null, applications: 1, apply_rate: null, hires: 0, cost: 0, cost_per_application: null, cost_per_hire: null },
      ],
      totals: { applications: 3, hires: 1, cost: 2000000, cost_per_application: 666667, cost_per_hire: 2000000, budget_used_percent: 20 },
    })
    renderWithClient(<ChannelReport campaignId="camp_1" />)

    const row = (await screen.findByText('Nhóm IT Hà Nội')).closest('tr')
    expect(within(row).getByText('20%')).toBeInTheDocument()
    expect(screen.getByText('Không qua link theo dõi')).toBeInTheDocument()
    expect(screen.getByText(/20% ngân sách/)).toBeInTheDocument()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { message } from '@/shared/lib/toast'
import ChannelSocialPosts from './ChannelSocialPosts'
import ChannelSheet from './ChannelSheet'

const mocks = vi.hoisted(() => ({
  getChannelPosts: vi.fn(),
  getSocialConnections: vi.fn(),
  useSocialNetworks: vi.fn(),
  scheduleChannelPost: vi.fn(),
  cancelChannelPost: vi.fn(),
  rescheduleChannelPost: vi.fn(),
  getChannelPostImageChoices: vi.fn(),
  uploadChannelPostImage: vi.fn(),
  updateCampaignChannel: vi.fn(),
}))
vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({ ...(await importOriginal()), ...mocks }))

const channel = {
  public_id: 'chn_1',
  kind: 'facebook_page',
  link: 'http://localhost:5173/r/AbC123xy',
  links: [{ key: 'landing', label: 'Trang tuyển dụng của chiến dịch', url: 'http://localhost:5173/r/AbC123xy' }],
  target: 'landing',
  jobs: [],
  kind_label: 'Fanpage Facebook',
  label: 'Fanpage',
  rendered_content: { headline: 'Tuyển gấp' },
}
const campaign = { public_id: 'camp_1', name: 'Tuyển kỹ thuật', status: 'active' }
const facebook = {
  key: 'facebook_page',
  platform: 'Facebook',
  label: 'Fanpage Facebook',
  channel_kind: 'facebook_page',
  capabilities: { max_chars: 5000, max_images: 4, requires_image: false, supports_delete: true },
  simulated: true,
}
const connected = [{ public_id: 'soc_1', network: 'facebook_page', account_name: 'Fanpage ProCV', status: 'connected' }]

function renderWith(Component) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Component campaign={campaign} channel={channel} network={facebook} editable onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
// Lựa chọn thời điểm "Đăng ngay" trùng tên nút gửi: lấy đúng nút submit.
const postNow = (scope) => scope.getAllByRole('button', { name: 'Đăng ngay' }).find((button) => button.type === 'submit')
const renderPosts = () => renderWith(ChannelSocialPosts)
const renderComposer = () => renderWith(ChannelSheet)

describe('channel posts and the composer screen', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getChannelPostImageChoices.mockResolvedValue({ company_images: [] })
    mocks.useSocialNetworks.mockReturnValue({ data: [facebook], isLoading: false })
    mocks.updateCampaignChannel.mockResolvedValue(channel)
    vi.spyOn(message, 'success').mockImplementation(() => {})
  })

  it('shows three posts per page', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue(Array.from({ length: 5 }, (_, index) => ({
      public_id: `post_${index}`, status: 'published', status_label: 'Đã đăng', published_at: '2026-11-18T03:00:00Z', message: `Bài số ${index + 1}`,
    })))
    renderPosts()

    const list = await screen.findByRole('list', { name: /Fanpage Facebook/ })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByText('Bài số 1')).toBeInTheDocument()

    await user.click(within(screen.getByRole('navigation')).getAllByRole('button').at(-1))
    expect(within(screen.getByRole('list', { name: /Fanpage Facebook/ })).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Bài số 4')).toBeInTheDocument()
    expect(screen.queryByText('Bài số 1')).not.toBeInTheDocument()
  })

  it('lists posts with readable errors and retries a failed one', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue([
      { public_id: 'post_1', status: 'published', status_label: 'Đã đăng', published_at: '2026-11-18T03:00:00Z', account_name: 'Fanpage ProCV', permalink: 'https://fb.com/p/1' },
      { public_id: 'post_2', status: 'failed', status_label: 'Đăng không thành công', scheduled_for: '2026-11-18T05:00:00Z', account_name: 'Fanpage ProCV', error_message: 'Facebook không mở được link trong bài.' },
      { public_id: 'post_3', status: 'delete_failed', status_label: 'Cần tự gỡ bài', published_at: '2026-11-17T03:00:00Z', account_name: 'Fanpage ProCV', permalink: 'https://fb.com/p/3' },
    ])
    mocks.rescheduleChannelPost.mockResolvedValue({})
    renderPosts()

    const links = await screen.findAllByRole('link', { name: 'Mở bài trên Facebook' })
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['https://fb.com/p/1', 'https://fb.com/p/3'])
    expect(screen.getByText('Facebook không mở được link trong bài.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đăng lại' }))

    await waitFor(() => expect(mocks.rescheduleChannelPost).toHaveBeenCalledWith('camp_1', 'chn_1', 'post_2', expect.any(String)))
    // Đăng lại là đăng ngay, không hẹn thêm một phút.
    expect(Math.abs(Date.parse(mocks.rescheduleChannelPost.mock.calls[0][3]) - Date.now())).toBeLessThan(5_000)
  })

  it('posts now on a connected page with a live preview', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue(connected)
    mocks.scheduleChannelPost.mockResolvedValue({})
    renderComposer()

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')
    expect(await within(drawer).findByLabelText('Xem trước bài đăng')).toHaveTextContent('Tuyển gấp')
    expect(within(drawer).getByText(/mạng xã hội sẽ hiện dạng chữ/)).toBeInTheDocument()
    await user.click(postNow(within(drawer)))

    await waitFor(() => expect(mocks.scheduleChannelPost).toHaveBeenCalledWith('camp_1', 'chn_1', {
      connection: 'soc_1',
      message: 'Tuyển gấp',
      images: [],
      scheduled_for: null,
    }))
  })

  it('attaches the company cover to a post and shows it in the preview', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue(connected)
    mocks.getChannelPostImageChoices.mockResolvedValue({
      company_images: [{ kind: 'cover', label: 'Ảnh bìa công ty', path: 'employers/cmp/covers/a.jpg', url: 'http://localhost:8000/media/employers/cmp/covers/a.jpg' }],
    })
    mocks.scheduleChannelPost.mockResolvedValue({})
    renderComposer()

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')
    await user.click(await within(drawer).findByRole('button', { name: /Dùng ảnh bìa công ty/ }))
    expect(within(drawer).getByRole('img', { name: 'Ảnh 1 của bài' })).toBeInTheDocument()
    expect(within(drawer).queryByText(/mạng xã hội sẽ hiện dạng chữ/)).not.toBeInTheDocument()
    await user.click(postNow(within(drawer)))

    await waitFor(() => expect(mocks.scheduleChannelPost).toHaveBeenCalledWith('camp_1', 'chn_1', expect.objectContaining({
      images: ['employers/cmp/covers/a.jpg'],
    })))
  })

  it('schedules a series of posts', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue(connected)
    mocks.scheduleChannelPost.mockResolvedValue({})
    renderComposer()

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')
    await user.click(await within(drawer).findByRole('button', { name: 'Đăng nhiều lần' }))
    await user.click(await within(drawer).findByRole('checkbox', { name: '3 ngày' }))
    await user.click(within(drawer).getByRole('button', { name: 'Hẹn 3 bài' }))

    await waitFor(() => expect(mocks.scheduleChannelPost).toHaveBeenCalledTimes(3))
    const times = mocks.scheduleChannelPost.mock.calls.map((call) => call[2].scheduled_for)
    expect(times.every(Boolean)).toBe(true)
  })

  it('requires an image on Instagram and shows it above the caption', async () => {
    const user = userEvent.setup()
    const instagram = {
      ...facebook,
      key: 'instagram',
      platform: 'Instagram',
      label: 'Instagram doanh nghiệp',
      channel_kind: 'instagram',
      capabilities: { max_chars: 2200, max_images: 10, requires_image: true, supports_delete: true, image_ratio: [0.8, 1.91] },
    }
    mocks.useSocialNetworks.mockReturnValue({ data: [facebook, instagram], isLoading: false })
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue([{ public_id: 'soc_ig', network: 'instagram', account_name: '@procv', status: 'connected' }])
    mocks.getChannelPostImageChoices.mockResolvedValue({
      company_images: [{ kind: 'cover', label: 'Ảnh bìa công ty', path: 'employers/cmp/covers/a.jpg', url: 'https://cdn/a.jpg' }],
    })
    mocks.scheduleChannelPost.mockResolvedValue({})
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <ChannelSheet campaign={campaign} channel={{ ...channel, kind: 'instagram', kind_label: 'Instagram', label: 'Instagram' }} editable onClose={() => {}} />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')
    await within(drawer).findAllByRole('button', { name: 'Đăng ngay' })
    await user.click(postNow(within(drawer)))
    expect(await within(drawer).findByText('Instagram cần ít nhất một ảnh.')).toBeInTheDocument()
    expect(mocks.scheduleChannelPost).not.toHaveBeenCalled()

    await user.click(within(drawer).getByRole('button', { name: /Dùng ảnh bìa công ty/ }))
    const preview = within(drawer).getByLabelText('Xem trước bài đăng')
    const image = within(preview).getByRole('img', { name: 'Ảnh 1 của bài' })
    expect(image.compareDocumentPosition(within(preview).getByText('Tuyển gấp')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(postNow(within(drawer)))

    await waitFor(() => expect(mocks.scheduleChannelPost).toHaveBeenCalledWith('camp_1', 'chn_1', expect.objectContaining({
      connection: 'soc_ig',
      images: ['employers/cmp/covers/a.jpg'],
    })))
  })

  it('limits a Threads post to the length the API reports and previews its link card', async () => {
    const user = userEvent.setup()
    const threads = {
      ...facebook,
      key: 'threads',
      platform: 'Threads',
      label: 'Threads',
      channel_kind: 'threads',
      capabilities: { max_chars: 500, max_images: 10, requires_image: false, supports_delete: true, image_ratio: [0.1, 10] },
    }
    mocks.useSocialNetworks.mockReturnValue({ data: [facebook, threads], isLoading: false })
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue([{ public_id: 'soc_th', network: 'threads', account_name: '@procv', status: 'connected' }])
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <ChannelSheet
            onClose={() => {}}
            campaign={campaign}
            channel={{ ...channel, kind: 'threads', kind_label: 'Threads', label: 'Threads', link: 'https://procv.vn/r/AbC123xy' }}
            editable
          />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')

    expect(await within(drawer).findByRole('textbox', { name: /Nội dung/ })).toHaveAttribute('maxlength', '500')
    expect(within(within(drawer).getByLabelText('Xem trước bài đăng')).getByText('procv.vn')).toBeInTheDocument()
  })

  it('lets an unconnected network save and copy the post while pointing to the integrations page', async () => {
    const user = userEvent.setup()
    mocks.getChannelPosts.mockResolvedValue([])
    mocks.getSocialConnections.mockResolvedValue([])
    const writeText = vi.fn().mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderComposer()

    await user.click(await screen.findByRole('button', { name: 'Soạn bài' }))
    const drawer = await screen.findByRole('dialog')

    expect(await within(drawer).findByRole('link', { name: 'Cài đặt tài khoản' }))
      .toHaveAttribute('href', '/tuyendung/app/cai-dat/tich-hop')
    await user.click(within(drawer).getByRole('button', { name: /Lưu và sao chép/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Tuyển gấp'))
    expect(mocks.scheduleChannelPost).not.toHaveBeenCalled()
  })
})

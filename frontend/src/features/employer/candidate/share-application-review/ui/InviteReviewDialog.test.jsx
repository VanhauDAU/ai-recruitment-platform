import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InviteReviewDialog from './InviteReviewDialog'

const api = vi.hoisted(() => ({
  getApplicationReviewLinks: vi.fn(),
  createApplicationReviewLink: vi.fn(),
  revokeApplicationReviewLink: vi.fn(),
}))
const interviewApi = vi.hoisted(() => ({
  getInterviews: vi.fn(),
  getInterviewers: vi.fn(),
}))
vi.mock('@/entities/application/application', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...interviewApi }))

const LINK = {
  public_id: 'arl_1', interview: null, recipient: null, reviewer_name: 'Anh Minh', email: '', status: 'active', has_review: false,
}
const ROUND = {
  public_id: 'itv_1', status: 'accepted', round_name: '', starts_at: '2026-12-05T09:00:00+07:00',
  interviewers: [{ public_id: 'u_lan', name: 'Lan' }],
  actions: { invite_reviewers: true },
}

function renderUi(ui) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
}

describe('InviteReviewDialog', () => {
  beforeEach(() => {
    Object.values({ ...api, ...interviewApi }).forEach((mock) => mock.mockReset())
    interviewApi.getInterviews.mockResolvedValue([ROUND])
    interviewApi.getInterviewers.mockResolvedValue([
      { public_id: 'u_lan', name: 'Lan', position: 'Tech lead', email: 'lan@example.com' },
      { public_id: 'u_mai', name: 'Mai', position: 'HR', email: 'mai@example.com' },
    ])
  })

  it('invites an outside reviewer for the profile and offers the link to send by hand', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({
      results: [{ link: { ...LINK, public_id: 'arl_3', reviewer_name: 'Chị Lan' }, url: 'https://procv.site/tuyendung/d/abc123def456' }],
    })
    renderUi(<InviteReviewDialog publicId="app_1" candidateName="Nguyễn An" jobTitle="Kỹ sư Data" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Chị Lan')
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', {
      colleagues: [],
      outsiders: [{ name: 'Chị Lan', email: '' }],
      message: 'Nhờ chị Lan xem giúp CV của Nguyễn An (Kỹ sư Data) và cho ý kiến sàng lọc qua phiếu đánh giá. Cảm ơn!',
      expires_in_days: 7,
    }))
    const sent = (await within(dialog).findByText('Chị Lan')).closest('li')
    expect(sent).toHaveTextContent('sao chép link và tự gửi')
    expect(within(sent).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    expect(within(sent).getByRole('link', { name: /Gửi qua email/ }).getAttribute('href')).toMatch(/^mailto:\?subject=/)
  })

  it('asks for at least one recipient', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    expect(await within(dialog).findByText('Chọn ít nhất một đồng nghiệp hoặc thêm người ngoài.')).toBeInTheDocument()
    expect(api.createApplicationReviewLink).not.toHaveBeenCalled()
  })

  it('invites a colleague for a round, leaving out who already interviews in it', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({
      results: [{ link: { ...LINK, recipient: 'u_mai', reviewer_name: 'Mai', interview: 'itv_1' }, url: 'https://procv.site/tuyendung/d/x' }],
    })
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).queryByText('Hiệu lực')).not.toBeInTheDocument())
    await user.click(within(dialog).getByRole('combobox', { name: /Đồng nghiệp trên ProCV/ }))
    expect(screen.queryByRole('option', { name: /^Lan/ })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('option', { name: /^Mai/ }))
    await user.keyboard('{Escape}')
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', {
      colleagues: ['u_mai'],
      outsiders: [],
      message: expect.stringMatching(/^Nhờ Mai đánh giá ứng viên cho Vòng 1 \(.+\)\. Phiếu mở từ lúc buổi phỏng vấn bắt đầu/),
      interview: 'itv_1',
    }))
    expect((await within(dialog).findByText('Mai')).closest('li')).toHaveTextContent('đã nhận thông báo trong ProCV')
  })

  it('turns an outside email of a colleague into a colleague invite', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({ results: [] })
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Chị Mai')
    await user.type(within(dialog).getByLabelText(/^Email/), 'MAI@example.com')
    expect(within(dialog).getByText(/Mai đã có tài khoản ProCV/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Mời như đồng nghiệp' }))

    expect(within(dialog).queryByLabelText(/^Email/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))
    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', expect.objectContaining({
      colleagues: ['u_mai'], outsiders: [],
    })))
  })

  it('invites several outside reviewers in one send, then hands over to the details', async () => {
    const user = userEvent.setup()
    const onSent = vi.fn()
    api.createApplicationReviewLink.mockResolvedValue({ results: [{ link: LINK, url: 'u1' }, { link: { ...LINK, public_id: 'arl_2' }, url: 'u2' }] })
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onSent={onSent} onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).queryByText('Hiệu lực')).not.toBeInTheDocument())
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Anh Minh')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.type(within(dialog).getByLabelText('Người nhận 2'), 'Chị Hoa')
    await user.type(within(dialog).getByLabelText('Email 2'), 'hoa@partner.vn')
    expect(within(dialog).getByText(/Mỗi người nhận lời nhắn trong email hoặc thông báo riêng/)).toBeInTheDocument()
    // Dòng thứ ba để trống được bỏ qua.
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', expect.objectContaining({
      outsiders: [{ name: 'Anh Minh', email: '' }, { name: 'Chị Hoa', email: 'hoa@partner.vn' }],
      message: expect.stringMatching(/^Nhờ anh\/chị đánh giá ứng viên cho Vòng 1/),
      interview: 'itv_1',
    })))
    expect(onSent).toHaveBeenCalledWith('itv_1')
  })

  it('does not send the same email twice', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'An')
    await user.type(within(dialog).getByLabelText(/^Email/), 'an@x.vn')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.type(within(dialog).getByLabelText('Người nhận 2'), 'An 2')
    await user.type(within(dialog).getByLabelText('Email 2'), 'AN@x.vn')
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    expect((await within(dialog).findAllByText('Email này đã có ở dòng khác.')).length).toBeGreaterThan(0)
    expect(api.createApplicationReviewLink).not.toHaveBeenCalled()
  })

  it('fixes a mistyped domain and splits a pasted "Name <email>"', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    const email = within(dialog).getByLabelText(/^Email/)
    await user.type(email, 'lan@gmial.com')
    await user.click(within(dialog).getByRole('button', { name: 'lan@gmail.com' }))
    expect(email).toHaveValue('lan@gmail.com')

    await user.clear(email)
    await user.click(within(dialog).getByLabelText(/Người nhận/))
    await user.paste('"Lê Ngọc Anh" <anh@example.org>')
    expect(within(dialog).getByLabelText(/Người nhận/)).toHaveValue('Lê Ngọc Anh')
    expect(email).toHaveValue('anh@example.org')
  })

  it('keeps a message the user wrote and can bring the draft back', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" candidateName="Nguyễn An" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    const note = within(dialog).getByLabelText(/Lời nhắn/)
    expect(note.value).toMatch(/^Nhờ anh\/chị xem giúp CV của Nguyễn An/)
    await user.clear(note)
    await user.type(note, 'Xem kỹ phần SQL nhé')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Mời thêm người ngoài ProCV' }))
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Anh Minh')
    expect(note).toHaveValue('Xem kỹ phần SQL nhé')

    await user.click(within(dialog).getByRole('button', { name: 'Dùng lại lời nhắn gợi ý' }))
    expect(note.value).toMatch(/^Nhờ anh Minh xem giúp CV của Nguyễn An/)
  })
})

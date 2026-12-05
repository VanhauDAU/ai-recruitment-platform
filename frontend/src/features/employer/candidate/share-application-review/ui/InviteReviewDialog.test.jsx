import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InviteReviewDialog from './InviteReviewDialog'

const api = vi.hoisted(() => ({
  getApplicationReviewLinks: vi.fn(),
  createApplicationReviewLink: vi.fn(),
  revokeApplicationReviewLink: vi.fn(),
  sendApplicationReviewLink: vi.fn(),
  getReviewContacts: vi.fn(),
}))
const interviewApi = vi.hoisted(() => ({
  getInterviews: vi.fn(),
}))
vi.mock('@/entities/application/application/api/application.api', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...interviewApi }))

const LINK = {
  public_id: 'arl_1', interview: null, reviewer_name: 'Anh Minh', email: '', status: 'active', has_review: false,
}
const ROUND = {
  public_id: 'itv_1', status: 'accepted', round_name: '', starts_at: '2026-12-05T09:00:00+07:00',
  actions: { invite_reviewers: true },
}

function renderUi(ui) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
}

describe('InviteReviewDialog', () => {
  beforeEach(() => {
    Object.values({ ...api, ...interviewApi }).forEach((mock) => mock.mockReset())
    api.getReviewContacts.mockResolvedValue([])
    interviewApi.getInterviews.mockResolvedValue([ROUND])
  })

  it('invites an outside reviewer for the profile and offers the link to send by hand', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({
      results: [{ link: { ...LINK, public_id: 'arl_3', reviewer_name: 'Chị Lan' }, url: 'https://procv.site/tuyendung/d/abc123def456' }],
    })
    renderUi(<InviteReviewDialog publicId="app_1" candidateName="Nguyễn An" jobTitle="Kỹ sư Data" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Chị Lan')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', {
      outsiders: [{ name: 'Chị Lan', email: '' }],
      message: '',
      notify: false,
      expires_in_days: 7,
    }))
    const sent = (await within(dialog).findByText('Chị Lan')).closest('li')
    expect(sent).toHaveTextContent('Sao chép link để gửi')
    expect(within(sent).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    expect(within(sent).getByRole('link', { name: /Gửi qua email/ }).getAttribute('href')).toMatch(/^mailto:\?subject=/)
  })

  it('keeps the existing link of an outsider and only emails it on request', async () => {
    const user = userEvent.setup()
    const onSent = vi.fn()
    api.sendApplicationReviewLink.mockResolvedValue(undefined)
    api.createApplicationReviewLink.mockResolvedValue({
      results: [{
        link: { ...LINK, public_id: 'arl_9', reviewer_name: 'Chị Hoa', email: 'hoa@partner.vn', created_at: '2026-12-01T02:00:00Z' },
        url: 'https://procv.site/tuyendung/d/old',
        created: false,
      }],
    })
    renderUi(<InviteReviewDialog publicId="app_1" onSent={onSent} onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Chị Hoa')
    await user.type(within(dialog).getByLabelText(/^Email/), 'hoa@partner.vn')
    await user.keyboard('{Escape}')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    const row = (await within(dialog).findByText('Chị Hoa')).closest('li')
    expect(row).toHaveTextContent('Đã có link từ')
    expect(onSent).not.toHaveBeenCalled()
    await user.click(within(row).getByRole('button', { name: 'Gửi link qua email' }))
    await waitFor(() => expect(api.sendApplicationReviewLink).toHaveBeenCalledWith('app_1', 'arl_9'))
    expect(await within(row).findByText('Đã gửi')).toBeInTheDocument()
  })

  it('asks for at least one recipient and refuses a broken email', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))
    expect(await within(dialog).findByText('Nhập tên người chấm.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Sếp C')
    await user.type(within(dialog).getByLabelText(/^Email/), 'sep..c@partner.vn')
    await user.keyboard('{Escape}')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))
    expect(await within(dialog).findByText('Email không hợp lệ.')).toBeInTheDocument()
    expect(api.createApplicationReviewLink).not.toHaveBeenCalled()
  })

  it('invites several outside reviewers in one send, then hands over to the details', async () => {
    const user = userEvent.setup()
    const onSent = vi.fn()
    api.createApplicationReviewLink.mockResolvedValue({ results: [{ link: LINK, url: 'u1' }, { link: { ...LINK, public_id: 'arl_2' }, url: 'u2' }] })
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onSent={onSent} onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).queryByText('Hiệu lực')).not.toBeInTheDocument())
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Anh Minh')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.type(within(dialog).getByLabelText('Người chấm 2'), 'Chị Hoa')
    await user.type(within(dialog).getByLabelText('Email 2'), 'hoa@partner.vn')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.click(within(dialog).getByRole('checkbox', { name: /Gửi email mời/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Gửi lời mời' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', expect.objectContaining({
      outsiders: [{ name: 'Anh Minh', email: '' }, { name: 'Chị Hoa', email: 'hoa@partner.vn' }],
      message: '',
      interview: 'itv_1',
      notify: true,
    })))
    expect(onSent).toHaveBeenCalledWith('itv_1')
  })

  it('saves reviewers without emailing by default and can email one later', async () => {
    const user = userEvent.setup()
    const onSent = vi.fn()
    api.sendApplicationReviewLink.mockResolvedValue(undefined)
    api.createApplicationReviewLink.mockResolvedValue({
      results: [{ link: { ...LINK, public_id: 'arl_5', reviewer_name: 'Sếp C', email: 'sep.c@partner.vn' }, url: 'u5', created: true }],
    })
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onSent={onSent} onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('checkbox', { name: /Gửi email mời/ })).not.toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Sếp C')
    await user.type(within(dialog).getByLabelText(/^Email/), 'sep.c@partner.vn')
    await user.keyboard('{Escape}')
    expect(within(dialog).getByRole('checkbox', { name: /Gửi email mời/ })).not.toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', expect.objectContaining({ notify: false })))
    const row = (await within(dialog).findByText('Sếp C')).closest('li')
    expect(row).toHaveTextContent('Chưa gửi email')
    expect(onSent).not.toHaveBeenCalled()
    await user.click(within(row).getByRole('button', { name: 'Gửi link qua email' }))
    await waitFor(() => expect(api.sendApplicationReviewLink).toHaveBeenCalledWith('app_1', 'arl_5'))
  })

  it('does not send the same email twice', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'An')
    await user.type(within(dialog).getByLabelText(/^Email/), 'an@x.vn')
    await user.click(within(dialog).getByRole('button', { name: 'Thêm người' }))
    await user.type(within(dialog).getByLabelText('Người chấm 2'), 'An 2')
    await user.type(within(dialog).getByLabelText('Email 2'), 'AN@x.vn')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    expect((await within(dialog).findAllByText('Email này đã có ở dòng khác.')).length).toBeGreaterThan(0)
    expect(api.createApplicationReviewLink).not.toHaveBeenCalled()
  })

  it('fixes a mistyped domain and splits a pasted "Name <email>"', async () => {
    const user = userEvent.setup()
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    const email = within(dialog).getByLabelText(/^Email/)
    await user.type(email, 'lan@gmial.com')
    await user.click(within(dialog).getByRole('button', { name: 'lan@gmail.com' }))
    expect(email).toHaveValue('lan@gmail.com')

    await user.clear(email)
    await user.click(within(dialog).getByLabelText(/Người chấm/))
    await user.paste('"Lê Ngọc Anh" <anh@example.org>')
    expect(within(dialog).getByLabelText(/Người chấm/)).toHaveValue('Lê Ngọc Anh')
    expect(email).toHaveValue('anh@example.org')
  })

  it('hides the message until asked and sends it, then lets the recruiter invite more', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({ results: [{ link: LINK, url: 'u1' }] })
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByLabelText(/Lời nhắn/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Thêm lời nhắn' }))
    await user.type(within(dialog).getByLabelText(/Lời nhắn/), 'Xem kỹ phần SQL nhé')
    await user.type(within(dialog).getByLabelText(/Người chấm/), 'Anh Minh')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', expect.objectContaining({
      message: 'Xem kỹ phần SQL nhé',
    })))
    expect(await within(dialog).findByText('Đã tạo link cho 1 người')).toBeInTheDocument()
    expect(within(dialog).queryByLabelText(/Người chấm/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Mời thêm' }))
    expect(within(dialog).getByLabelText(/Người chấm/)).toHaveValue('')
  })
})

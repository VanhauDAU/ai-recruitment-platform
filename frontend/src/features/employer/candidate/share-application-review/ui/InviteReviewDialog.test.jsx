import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import InviteReviewDialog from './InviteReviewDialog'
import ShareApplicationReviewButton from './ShareApplicationReviewButton'

const api = vi.hoisted(() => ({
  getApplicationReviewLinks: vi.fn(),
  createApplicationReviewLink: vi.fn(),
  revokeApplicationReviewLink: vi.fn(),
}))
const interviewApi = vi.hoisted(() => ({
  getInterviews: vi.fn(),
  getInterviewers: vi.fn(),
  addInterviewEvaluators: vi.fn(),
}))
vi.mock('@/entities/application/application', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...interviewApi }))

const ACTIVE = {
  public_id: 'arl_1', interview: null, round_name: null, reviewer_name: 'Anh Minh', email: '', message: '', status: 'active',
  has_review: false, expires_at: '2026-12-01T10:00:00+07:00', open_count: 2,
}
const ROUND = {
  public_id: 'itv_1', status: 'accepted', round_name: '', starts_at: '2026-12-05T09:00:00+07:00',
  interviewers: [{ public_id: 'u_lan', name: 'Lan' }], evaluators: [{ public_id: 'u_ha', name: 'Hà', position: 'Trưởng nhóm' }],
  actions: { invite_reviewers: true },
}

function renderUi(ui) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)
}

describe('InviteReviewDialog', () => {
  beforeEach(() => {
    Object.values({ ...api, ...interviewApi }).forEach((mock) => mock.mockReset())
    api.getApplicationReviewLinks.mockResolvedValue([ACTIVE, { ...ACTIVE, public_id: 'arl_2', interview: 'itv_1', reviewer_name: 'Chị Hoa', has_review: true }])
    interviewApi.getInterviews.mockResolvedValue([ROUND])
  })

  it('creates an application link from the CV toolbar and shows it once', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({
      link: { ...ACTIVE, public_id: 'arl_3', reviewer_name: 'Chị Lan' },
      url: 'http://localhost:5173/tuyendung/danh-gia-ho-so/tok',
    })
    renderUi(<ShareApplicationReviewButton publicId="app_1" candidateName="Nguyễn An" jobTitle="Kỹ sư Data" />)

    await user.click(screen.getByRole('button', { name: /Mời đánh giá/ }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Chị Lan')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', {
      reviewer_name: 'Chị Lan', email: '', message: '', expires_in_days: 7,
    }))
    expect(await within(dialog).findByDisplayValue('http://localhost:5173/tuyendung/danh-gia-ho-so/tok')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: /Gửi qua email/ }).getAttribute('href')).toMatch(/^mailto:\?subject=/)
  })

  it('lists every invite tagged with what it reviews', async () => {
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const anhMinh = (await screen.findByText('Anh Minh')).closest('li')
    expect(within(anhMinh).getByText('Hồ sơ')).toBeInTheDocument()
    const hoa = screen.getByText('Chị Hoa').closest('li')
    expect(within(hoa).getByText('Vòng 1')).toBeInTheDocument()
    expect(within(hoa).getByText('Đã gửi phiếu')).toBeInTheDocument()
    expect(screen.getByText('Hà').closest('li')).toHaveTextContent('Được mời chấm · Trưởng nhóm')
  })

  it('creates a round link (expiry follows the round) when opened from a round', async () => {
    const user = userEvent.setup()
    api.createApplicationReviewLink.mockResolvedValue({ link: { ...ACTIVE, reviewer_name: 'Chị Hoa' }, url: 'https://procv.site/x' })
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onClose={vi.fn()} />)

    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('button', { name: 'Đồng nghiệp trên ProCV' })
    expect(within(dialog).queryByText('Hiệu lực')).not.toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Người nhận/), 'Chị Hoa')
    await user.type(within(dialog).getByLabelText(/Email/), 'hoa@example.com')
    await user.click(within(dialog).getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createApplicationReviewLink).toHaveBeenCalledWith('app_1', {
      reviewer_name: 'Chị Hoa', email: 'hoa@example.com', message: '', interview: 'itv_1',
    }))
  })

  it('invites colleagues not yet in the round', async () => {
    const user = userEvent.setup()
    interviewApi.getInterviewers.mockResolvedValue([
      { public_id: 'u_lan', name: 'Lan', eligible: true },
      { public_id: 'u_mai', name: 'Mai', eligible: true },
    ])
    interviewApi.addInterviewEvaluators.mockResolvedValue({})
    renderUi(<InviteReviewDialog publicId="app_1" defaultRound="itv_1" onClose={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Đồng nghiệp trên ProCV' }))
    await user.click(await screen.findByRole('checkbox', { name: 'Mai' }))
    expect(screen.queryByRole('checkbox', { name: 'Lan' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mời' }))

    await waitFor(() => expect(interviewApi.addInterviewEvaluators).toHaveBeenCalledWith('itv_1', ['u_mai']))
  })

  it('revokes an active link after confirmation', async () => {
    const user = userEvent.setup()
    api.revokeApplicationReviewLink.mockResolvedValue({ ...ACTIVE, status: 'revoked' })
    renderUi(<InviteReviewDialog publicId="app_1" onClose={vi.fn()} />)

    const row = (await screen.findByText('Anh Minh')).closest('li')
    await user.click(within(row).getByRole('button', { name: 'Thu hồi' }))
    const confirm = await screen.findByRole('dialog', { name: 'Thu hồi link đánh giá' })
    await user.click(within(confirm).getByRole('button', { name: 'Thu hồi' }))

    await waitFor(() => expect(api.revokeApplicationReviewLink).toHaveBeenCalledWith('app_1', 'arl_1'))
  })
})

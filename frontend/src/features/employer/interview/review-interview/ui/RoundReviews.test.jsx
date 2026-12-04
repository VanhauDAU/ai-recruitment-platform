import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import InviteReviewersDialog from './InviteReviewersDialog'
import RoundReviewActions from './RoundReviewActions'
import RoundReviewsPanel from './RoundReviewsPanel'

const api = vi.hoisted(() => ({
  endInterview: vi.fn(),
  getInterviewReviews: vi.fn(),
  saveMyInterviewReview: vi.fn(),
  remindInterviewReviewer: vi.fn(),
  revokeRoundReviewLink: vi.fn(),
  getInterviewers: vi.fn(),
  addInterviewEvaluators: vi.fn(),
  createRoundReviewLink: vi.fn(),
}))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...api }))

const INTERVIEW = {
  public_id: 'itv_1',
  application_public_id: 'app_1',
  display_status: 'done',
  interviewers: [{ public_id: 'u_lan', name: 'Lan' }],
  evaluators: [],
  reviews: { count: 1, mine: false },
  actions: {},
}
const REVIEW = {
  id: 7,
  source: 'link',
  reviewer_name: 'Anh Tuấn',
  recommendation: 'yes',
  recommendation_label: 'Nên tuyển',
  rating: 4,
  strengths: 'Nắm vững Django',
  concerns: '',
  updated_at: '2026-12-04T09:00:00Z',
}

function board(overrides = {}) {
  return {
    summary: { total: 1, by_recommendation: { yes: 1 }, average_rating: 4 },
    results: [REVIEW],
    mine: null,
    hidden_count: 0,
    members: [
      { public_id: 'u_me', name: 'Hậu', access: 'organizer', reviewed: false, is_me: true },
      { public_id: 'u_lan', name: 'Lan', access: 'interviewer', reviewed: false, is_me: false },
    ],
    links: [{ public_id: 'rvl_1', reviewer_name: 'Anh Tuấn', email: 'tuan@example.com', status: 'active', has_review: true }],
    actions: { proxy_review: true },
    ...overrides,
  }
}

const renderUi = (ui) => render(withQueryClient(ui))

describe('RoundReviewsPanel', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset())
    api.remindInterviewReviewer.mockResolvedValue(undefined)
  })

  it('shows progress, reviews and reminds a colleague who has not scored', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board())
    renderUi(<RoundReviewsPanel interview={INTERVIEW} roundLabel="Vòng 1" />)

    expect(await screen.findByText('1/3 đã đánh giá')).toBeInTheDocument()
    expect(screen.getByText('Nắm vững Django')).toBeInTheDocument()
    const lan = screen.getByText('Lan').closest('li')
    const me = screen.getByText('Hậu').closest('li')
    expect(within(me).queryByRole('button', { name: 'Nhắc' })).not.toBeInTheDocument()
    await user.click(within(lan).getByRole('button', { name: 'Nhắc' }))
    await waitFor(() => expect(api.remindInterviewReviewer).toHaveBeenCalledWith('itv_1', { member: 'u_lan' }))
    expect(screen.getByRole('button', { name: 'Nhập đánh giá thay' })).toBeInTheDocument()
  })

  it('hides other scorecards and organizer tools from an interviewer who has not scored yet', async () => {
    api.getInterviewReviews.mockResolvedValue(board({
      summary: { total: 0, by_recommendation: {}, average_rating: null },
      results: [],
      hidden_count: 1,
      links: [],
      actions: { proxy_review: false },
    }))
    renderUi(<RoundReviewsPanel interview={INTERVIEW} roundLabel="Vòng 1" />)

    expect(await screen.findByText('Gửi phiếu của bạn để xem 1 phiếu của người khác.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhắc' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhập đánh giá thay' })).not.toBeInTheDocument()
  })
})

describe('RoundReviewActions', () => {
  beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

  it('ends the interview and opens the scorecard of whoever ended it', async () => {
    const user = userEvent.setup()
    api.endInterview.mockResolvedValue({})
    api.getInterviewReviews.mockResolvedValue(board())
    renderUi(
      <RoundReviewActions
        interview={{ ...INTERVIEW, display_status: 'ongoing', actions: { end: true } }}
        roundLabel="Vòng 1"
        candidateName="Nguyễn An"
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Kết thúc & đánh giá' }))
    const confirm = await screen.findByRole('alertdialog').catch(() => screen.findByRole('dialog'))
    await user.click(within(confirm).getByRole('button', { name: 'Kết thúc & đánh giá' }))

    await waitFor(() => expect(api.endInterview).toHaveBeenCalledWith('itv_1'))
    expect(await screen.findByText('Đánh giá: Vòng 1', {}, { timeout: 5000 })).toBeInTheDocument()
  })

  it('shows only the buttons the server allows', () => {
    renderUi(<RoundReviewActions interview={{ ...INTERVIEW, actions: { review: true } }} roundLabel="Vòng 1" />)
    expect(screen.getByRole('button', { name: 'Đánh giá' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Kết thúc & đánh giá' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mời đánh giá' })).not.toBeInTheDocument()
  })
})

describe('InviteReviewersDialog', () => {
  beforeEach(() => Object.values(api).forEach((fn) => fn.mockReset()))

  it('invites colleagues not yet in the round', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    api.getInterviewers.mockResolvedValue([
      { public_id: 'u_lan', name: 'Lan', eligible: true },
      { public_id: 'u_mai', name: 'Mai', eligible: true },
    ])
    api.addInterviewEvaluators.mockResolvedValue({})
    renderUi(<InviteReviewersDialog interview={INTERVIEW} roundLabel="Vòng 1" onClose={onClose} />)

    await user.click(await screen.findByRole('checkbox', { name: 'Mai' }))
    expect(screen.queryByRole('checkbox', { name: 'Lan' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mời' }))

    await waitFor(() => expect(api.addInterviewEvaluators).toHaveBeenCalledWith('itv_1', ['u_mai']))
    expect(onClose).toHaveBeenCalled()
  })

  it('creates a link for someone outside ProCV and shows it once', async () => {
    const user = userEvent.setup()
    api.getInterviewers.mockResolvedValue([])
    api.createRoundReviewLink.mockResolvedValue({
      link: { public_id: 'rvl_2', reviewer_name: 'Chị Hoa' },
      url: 'https://procv.site/danh-gia/abc',
    })
    renderUi(<InviteReviewersDialog interview={INTERVIEW} roundLabel="Vòng 1" onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Người ngoài (gửi link)' }))
    await user.type(screen.getByLabelText(/Người nhận/), 'Chị Hoa')
    await user.click(screen.getByRole('button', { name: 'Tạo link' }))

    await waitFor(() => expect(api.createRoundReviewLink).toHaveBeenCalledWith('itv_1', {
      reviewer_name: 'Chị Hoa',
      email: '',
      message: '',
    }))
    expect(await screen.findByDisplayValue('https://procv.site/danh-gia/abc')).toBeInTheDocument()
  })
})

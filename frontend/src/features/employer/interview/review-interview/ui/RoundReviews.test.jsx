import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import RoundReviewActions from './RoundReviewActions'
import RoundReviewsSummary from './RoundReviewsSummary'

const api = vi.hoisted(() => ({
  endInterview: vi.fn(),
  getInterviewReviews: vi.fn(),
  saveMyInterviewReview: vi.fn(),
  remindInterviewReviewer: vi.fn(),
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

async function openDetails(user) {
  await user.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
  return screen.findByRole('dialog')
}

describe('RoundReviewsSummary', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset())
    api.remindInterviewReviewer.mockResolvedValue(undefined)
  })

  it('shows progress, reviews and reminds a colleague who has not scored', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board())
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    // Dòng tóm tắt gọn: tiến độ, số phiếu theo đề xuất; chi tiết ở popup.
    expect(await screen.findByText('1/3 đã đánh giá')).toBeInTheDocument()
    expect(screen.getByText('Nên tuyển 1')).toBeInTheDocument()
    expect(screen.queryByText('Nắm vững Django')).not.toBeInTheDocument()

    const dialog = await openDetails(user)
    expect(await within(dialog).findByText('Nắm vững Django')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Người chấm (3)' }))
    const lan = within(dialog).getByText('Lan').closest('li')
    const me = within(dialog).getByText('Hậu').closest('li')
    expect(within(me).queryByRole('button', { name: 'Nhắc' })).not.toBeInTheDocument()
    await user.click(within(lan).getByRole('button', { name: 'Nhắc' }))
    await waitFor(() => expect(api.remindInterviewReviewer).toHaveBeenCalledWith('itv_1', { member: 'u_lan' }))
    expect(within(dialog).getByRole('button', { name: 'Nhập đánh giá thay' })).toBeInTheDocument()
  })

  it('hides other scorecards and organizer tools from an interviewer who has not scored yet', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board({
      summary: { total: 0, by_recommendation: {}, average_rating: null },
      results: [],
      hidden_count: 1,
      links: [],
      actions: { proxy_review: false },
    }))
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    expect(await screen.findByText('1 phiếu ẩn đến khi bạn gửi phiếu')).toBeInTheDocument()
    await openDetails(user)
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

  it('opens the shared invite dialog the page composes, with this round chosen', async () => {
    const user = userEvent.setup()
    const renderInvite = vi.fn((onClose) => <button type="button" onClick={onClose}>invite-dialog</button>)
    renderUi(<RoundReviewActions interview={{ ...INTERVIEW, actions: { invite_reviewers: true } }} roundLabel="Vòng 1" renderInvite={renderInvite} />)

    await user.click(screen.getByRole('button', { name: 'Mời đánh giá' }))
    await user.click(screen.getByRole('button', { name: 'invite-dialog' }))
    expect(screen.queryByRole('button', { name: 'invite-dialog' })).not.toBeInTheDocument()
  })

  it('hides "Mời đánh giá" when no invite dialog is composed', () => {
    renderUi(<RoundReviewActions interview={{ ...INTERVIEW, actions: { invite_reviewers: true } }} roundLabel="Vòng 1" />)
    expect(screen.queryByRole('button', { name: 'Mời đánh giá' })).not.toBeInTheDocument()
  })
})

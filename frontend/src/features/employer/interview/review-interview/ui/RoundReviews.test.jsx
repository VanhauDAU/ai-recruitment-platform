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
      { public_id: 'u_me', name: 'Hậu', email: 'hau@example.com', position: 'HR', access: 'organizer', reviewed: false, is_me: true },
      { public_id: 'u_lan', name: 'Lan', email: 'lan@example.com', position: 'Tech lead', access: 'interviewer', reviewed: false, is_me: false },
    ],
    links: [
      { public_id: 'rvl_1', reviewer_name: 'Anh Tuấn', email: 'tuan@example.com', status: 'active', has_review: true, open_count: 1 },
      { public_id: 'rvl_2', reviewer_name: 'Mai', recipient: 'u_mai', recipient_position: 'HR', email: '', status: 'active', has_review: false, url: 'https://procv.site/tuyendung/d/abc' },
    ],
    actions: { proxy_review: true, manage: true },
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

    // Thẻ vòng: ba ô có nhãn (đã chấm, điểm trung bình, đề xuất); chi tiết ở popup.
    expect(await screen.findByText('1/4 người')).toBeInTheDocument()
    expect(screen.getByText('Nên tuyển · 1')).toBeInTheDocument()
    expect(screen.queryByText('Nắm vững Django')).not.toBeInTheDocument()

    const dialog = await openDetails(user)
    expect(await within(dialog).findByText('Nắm vững Django')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Người chấm (4)' }))
    // Mỗi người chấm có vai trò · chức danh và email/link để không nhầm người trùng tên.
    const lan = within(dialog).getByText('Lan').closest('li')
    expect(lan).toHaveTextContent('Tech lead')
    expect(lan).toHaveTextContent('lan@example.com')
    const me = within(dialog).getByText(/Hậu/).closest('li')
    expect(me).toHaveTextContent('bạn')
    expect(within(me).queryByRole('button', { name: 'Nhắc' })).not.toBeInTheDocument()
    // Link của đồng nghiệp sao chép lại được bất cứ lúc nào.
    const mai = within(dialog).getByText('Mai').closest('li')
    expect(mai).toHaveTextContent('Đồng nghiệp · link cá nhân · HR')
    expect(within(mai).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    await user.click(within(lan).getByRole('button', { name: 'Nhắc' }))
    await waitFor(() => expect(api.remindInterviewReviewer).toHaveBeenCalledWith('itv_1', 'u_lan'))
    expect(within(dialog).getByRole('button', { name: 'Nhập đánh giá thay' })).toBeInTheDocument()
  })

  it('lets the organizer copy and remind before the round ends (no proxy review yet)', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board({ actions: { proxy_review: false, manage: true } }))
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    const dialog = await openDetails(user)
    await user.click(await within(dialog).findByRole('button', { name: 'Người chấm (4)' }))
    const mai = within(dialog).getByText('Mai').closest('li')
    expect(within(mai).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    expect(within(mai).getByRole('button', { name: 'Nhắc' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Nhập đánh giá thay' })).not.toBeInTheDocument()
  })

  it('hides other scorecards and organizer tools from an interviewer who has not scored yet', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board({
      summary: { total: 0, by_recommendation: {}, average_rating: null },
      results: [],
      hidden_count: 1,
      links: [],
      actions: { proxy_review: false, manage: false },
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

  it('opens the round details right after inviting for this round', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board())
    const renderInvite = (_onClose, onSent) => <button type="button" onClick={() => onSent('itv_1')}>send-invite</button>
    renderUi(<RoundReviewActions interview={{ ...INTERVIEW, actions: { invite_reviewers: true } }} roundLabel="Vòng 1" renderInvite={renderInvite} />)

    await user.click(screen.getByRole('button', { name: 'Mời đánh giá' }))
    await user.click(screen.getByRole('button', { name: 'send-invite' }))
    const dialog = await screen.findByRole('dialog', {}, { timeout: 5000 })
    expect(await within(dialog).findByText('Nắm vững Django')).toBeInTheDocument()
  })

  it('hides "Mời đánh giá" when no invite dialog is composed', () => {
    renderUi(<RoundReviewActions interview={{ ...INTERVIEW, actions: { invite_reviewers: true } }} roundLabel="Vòng 1" />)
    expect(screen.queryByRole('button', { name: 'Mời đánh giá' })).not.toBeInTheDocument()
  })
})

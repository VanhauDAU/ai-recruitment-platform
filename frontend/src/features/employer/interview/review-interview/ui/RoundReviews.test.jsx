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
}))
const linkApi = vi.hoisted(() => ({ remindApplicationReviewLink: vi.fn() }))
vi.mock('@/entities/messaging/interview', async (importOriginal) => ({ ...(await importOriginal()), ...api }))
vi.mock('@/entities/application/application/api/application.api', async (importOriginal) => ({ ...(await importOriginal()), ...linkApi }))

const INTERVIEW = {
  public_id: 'itv_1',
  application_public_id: 'app_1',
  display_status: 'done',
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
    links: [
      { public_id: 'rvl_1', reviewer_name: 'Anh Tuấn', email: 'tuan@example.com', status: 'active', has_review: true, open_count: 1 },
      { public_id: 'rvl_2', reviewer_name: 'Sếp C', email: 'sep.c@partner.vn', status: 'active', has_review: false, url: 'https://procv.site/tuyendung/d/abc' },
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
    Object.values({ ...api, ...linkApi }).forEach((fn) => fn.mockReset())
    linkApi.remindApplicationReviewLink.mockResolvedValue(undefined)
  })

  it('shows progress, reviews and reminds a reviewer who has not scored by link', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board())
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    expect(await screen.findByText('1/2 người')).toBeInTheDocument()
    expect(screen.getByText('Nên tuyển · 1')).toBeInTheDocument()
    expect(screen.queryByText('Nắm vững Django')).not.toBeInTheDocument()

    const dialog = await openDetails(user)
    expect(await within(dialog).findByText('Nắm vững Django')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Người chấm (2)' }))
    const boss = within(dialog).getByText('Sếp C').closest('li')
    expect(boss).toHaveTextContent('Link chấm qua email')
    expect(boss).toHaveTextContent('sep.c@partner.vn')
    expect(within(boss).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    await user.click(within(boss).getByRole('button', { name: 'Nhắc' }))
    await waitFor(() => expect(linkApi.remindApplicationReviewLink).toHaveBeenCalledWith('app_1', 'rvl_2'))
    expect(within(dialog).getByRole('button', { name: 'Nhập đánh giá thay' })).toBeInTheDocument()
  })

  it('lets the organizer copy and remind before the round ends (no proxy review yet)', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board({ actions: { proxy_review: false, manage: true } }))
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    const dialog = await openDetails(user)
    await user.click(await within(dialog).findByRole('button', { name: 'Người chấm (2)' }))
    const boss = within(dialog).getByText('Sếp C').closest('li')
    expect(within(boss).getByRole('button', { name: 'Sao chép link' })).toBeInTheDocument()
    expect(within(boss).getByRole('button', { name: 'Nhắc' })).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Nhập đánh giá thay' })).not.toBeInTheDocument()
  })

  it('gives another HR the cards read-only, without links or organizer tools', async () => {
    const user = userEvent.setup()
    api.getInterviewReviews.mockResolvedValue(board({ links: [], actions: { proxy_review: false, manage: false } }))
    renderUi(<RoundReviewsSummary interview={INTERVIEW} roundLabel="Vòng 1" />)

    const dialog = await openDetails(user)
    expect(await within(dialog).findByText('Nắm vững Django')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Nhắc' })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Nhập đánh giá thay' })).not.toBeInTheDocument()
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

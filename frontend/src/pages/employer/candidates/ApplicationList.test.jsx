import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerApplicationList from './ApplicationList'

const mocks = vi.hoisted(() => ({
  getRecruiterApplicationPage: vi.fn(),
  getRecruiterApplicationSnapshot: vi.fn(),
  getApplicationHistory: vi.fn(),
  updateApplicationAssessment: vi.fn(),
  decideApplicationStatus: vi.fn(),
  undoApplicationStatusChange: vi.fn(),
  requestApplicationCvExport: vi.fn(),
  getApplicationCvExport: vi.fn(),
  downloadApplicationCv: vi.fn(),
  getApplicationReviews: vi.fn(),
  triggerBlobDownload: vi.fn(),
  cvPreview: vi.fn(),
  getEmployerJobPage: vi.fn(),
  getRecruiterApplicationSummary: vi.fn(),
  decideApplicationStatuses: vi.fn(),
  getCampaignOptions: vi.fn(),
}))

vi.mock('@/entities/application/application', async (importOriginal) => ({
  ...(await importOriginal()),
  getRecruiterApplicationPage: mocks.getRecruiterApplicationPage,
  getRecruiterApplicationSnapshot: mocks.getRecruiterApplicationSnapshot,
  getApplicationHistory: mocks.getApplicationHistory,
  updateApplicationAssessment: mocks.updateApplicationAssessment,
  decideApplicationStatus: mocks.decideApplicationStatus,
  undoApplicationStatusChange: mocks.undoApplicationStatusChange,
  requestApplicationCvExport: mocks.requestApplicationCvExport,
  getApplicationCvExport: mocks.getApplicationCvExport,
  downloadApplicationCv: mocks.downloadApplicationCv,
  getApplicationReviews: mocks.getApplicationReviews,
  getRecruiterApplicationSummary: mocks.getRecruiterApplicationSummary,
  decideApplicationStatuses: mocks.decideApplicationStatuses,
}))

vi.mock('@/entities/job/job/api/job.api', async (importOriginal) => ({
  ...(await importOriginal()),
  getEmployerJobPage: mocks.getEmployerJobPage,
}))

vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({
  ...(await importOriginal()),
  getCampaignOptions: mocks.getCampaignOptions,
}))

vi.mock('@/shared/lib/download-blob', () => ({ triggerBlobDownload: mocks.triggerBlobDownload }))

vi.mock('@/entities/cv/cv', () => ({
  CvDocumentPreview: (props) => {
    mocks.cvPreview(props)
    return <div data-testid="canonical-cv-preview">CV preview</div>
  },
}))

const DECISIONS = ['shortlisted', 'interviewed', 'accepted', 'rejected']
const APPLICATIONS = [
  {
    public_id: 'app_1',
    candidate_name: 'Nguyễn An',
    candidate_email: 'an@example.com',
    job_title: 'Kỹ sư Frontend',
    submitted_cv_title: 'CV Frontend 2026',
    cover_letter: 'Em mong được phỏng vấn.',
    applied_at: '2026-07-22T08:00:00+07:00',
    status: 'viewed',
    available_decisions: DECISIONS,
    employer_note: 'Có kinh nghiệm React',
    employer_rating: 4,
    source: 'applied',
  },
  {
    public_id: 'app_2',
    candidate_name: 'Nguyễn An',
    candidate_email: 'AN@example.com',
    job_title: 'Kỹ sư Frontend',
    submitted_cv_title: 'CV Frontend cập nhật',
    applied_at: '2026-07-25T08:00:00+07:00',
    status: 'submitted',
    available_decisions: DECISIONS,
    mass_apply_signal: { jobs: 6, window_days: 14 },
    source: 'applied',
    submission_number: 2,
    candidate_public_id: '12345678',
    candidate_open_jobs: 2,
  },
]
const VIEWED_ROW = {
  from_status: 'submitted',
  to_status: 'viewed',
  changed_by_name: 'HR Team',
  note: '',
  created_at: '2026-07-22T09:00:00+07:00',
  reverted_at: null,
  can_undo: false,
  candidate_notice: { state: 'delivered', deliver_at: '2026-07-22T09:00:00+07:00', delivered_at: '2026-07-22T09:01:00+07:00', email_sent_at: null },
}

function snapshotFor(publicId) {
  const application = APPLICATIONS.find((item) => item.public_id === publicId)
  return {
    application_public_id: publicId,
    status: 'viewed',
    submitted_cv_title: application.submitted_cv_title,
    submitted_cv_source: 'builder',
    contact_name: 'Nguyễn An',
    contact_email: 'an@example.com',
    contact_phone: '0900000000',
    preferred_location_names: ['Đà Nẵng'],
    allow_ai_analysis: true,
    cv: {
      schema_version: 1,
      content_json: { personal_info: { full_name: 'Nguyễn An' } },
      layout_json: {},
      style_json: {},
      template_renderer_key: 'modern-green',
      assets: [],
    },
  }
}

function LocationProbe() {
  const location = useLocation()
  return (
    <>
      <output data-testid="location-path">{location.pathname}</output>
      <output data-testid="location-search">{location.search}</output>
    </>
  )
}

function renderPage(initialEntry = '/tuyendung/app/ho-so-ung-tuyen?job=jb_1&q=an%40example.com&application=app_1') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <EmployerApplicationList />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const params = () => new URLSearchParams(screen.getByTestId('location-search').textContent)

describe('EmployerApplicationList', () => {
  beforeEach(() => {
    window.localStorage.clear()
    // Phần lớn ca dưới đây kiểm bảng; trình duyệt chưa chọn kiểu xem thì mặc định là Kanban.
    window.localStorage.setItem('procv_employer_applications_view', 'list')
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getCampaignOptions.mockResolvedValue([{ public_id: 'cp_1', name: 'Tuyển Q4' }])
    mocks.getRecruiterApplicationPage.mockResolvedValue({
      count: 2, next: null, previous: null, results: APPLICATIONS,
    })
    mocks.getRecruiterApplicationSummary.mockResolvedValue({
      total: 2, unanswered: 2, by_status: { submitted: 1, viewed: 1, shortlisted: 0, interviewed: 0, accepted: 0, rejected: 0, withdrawn: 0, closed: 0 },
    })
    mocks.getRecruiterApplicationSnapshot.mockImplementation(async (publicId) => snapshotFor(publicId))
    mocks.getApplicationHistory.mockResolvedValue([VIEWED_ROW])
    mocks.getEmployerJobPage.mockResolvedValue({
      count: 2, results: [{ public_id: 'jb_1', title: 'Kỹ sư Frontend' }, { public_id: 'jb_2', title: 'Kỹ sư Backend' }],
    })
    mocks.getApplicationReviews.mockResolvedValue({
      summary: { total: 1, average_rating: 4, by_recommendation: { strong_yes: 0, yes: 1, no: 0, strong_no: 0 } },
      results: [{ reviewer_name: 'Anh Minh', recommendation: 'yes', recommendation_label: 'Nên tuyển', rating: 4, strengths: 'SQL tốt', concerns: '', submitted_at: '2026-07-22T10:00:00+07:00', updated_at: '2026-07-22T10:00:00+07:00' }],
      screening: {
        summary: { total: 1, average_rating: 4, by_recommendation: { yes: 1 } },
        mine: { recommendation: 'yes', recommendation_label: 'Nên tuyển', rating: 4 },
        members: [{ public_id: 'u_me', name: 'Hậu', access: 'organizer', reviewed: true, is_me: true }],
        links: [],
        actions: { review: true, invite_reviewers: true, proxy_review: true },
      },
    })
  })

  it('lists one row per application under status tiles and the shared filters', async () => {
    renderPage('/tuyendung/app/ho-so-ung-tuyen')

    const table = await screen.findByTestId('application-candidate-list')
    expect(await screen.findByRole('button', { name: /Chưa xem\s*1/ })).toBeVisible()
    for (const name of ['Lọc theo chiến dịch', 'Lọc theo tin tuyển dụng']) {
      expect(within(table).getByRole('combobox', { name })).toBeVisible()
    }
    expect(within(table).getByRole('searchbox', { name: 'Tìm ứng viên hoặc CV' })).toBeVisible()
    expect(await within(table).findByRole('button', { name: 'Xem CV Frontend 2026 của Nguyễn An' })).toBeVisible()
    expect(within(table).getByRole('button', { name: 'Xem CV Frontend cập nhật của Nguyễn An' })).toBeVisible()
    expect(within(table).getByText('Nộp lại lần 2')).toBeVisible()
    // Sắp xếp ở tiêu đề cột: mặc định mới nhất trước.
    expect(within(table).getByRole('columnheader', { name: /Ngày ứng tuyển/ })).toHaveAttribute('aria-sort', 'descending')
    expect(within(table).queryByRole('combobox', { name: 'Sắp xếp hồ sơ' })).toBeNull()
    expect(screen.queryByTestId('application-inspector')).toBeNull()
    // Mở từ menu: không có nút quay lại.
    expect(screen.queryByRole('button', { name: /Quay lại/ })).toBeNull()
  })

  it('opens the drawer with the CV, status steps, decisions and history', async () => {
    renderPage()

    const inspector = await screen.findByRole('dialog')
    const preview = within(inspector).getByTestId('application-cv-preview')
    expect(within(inspector).getByRole('heading', { name: 'Nguyễn An' })).toBeVisible()
    expect(within(inspector).getByRole('list', { name: 'Các bước của hồ sơ' })).toBeVisible()
    const decisions = await within(inspector).findByRole('group', { name: 'Quyết định cho hồ sơ' })
    expect(within(decisions).getAllByRole('button')).toHaveLength(4)
    expect(within(preview).getByRole('heading', { name: 'CV Frontend 2026' })).toBeVisible()
    expect(within(preview).getByRole('button', { name: /Tải PDF/ })).toBeEnabled()
    expect(await screen.findByTestId('canonical-cv-preview')).toBeVisible()
    expect(await within(inspector).findByText(/Đã báo ứng viên/)).toBeVisible()
    expect(within(inspector).getByText('Em mong được phỏng vấn.')).toBeVisible()
    expect(mocks.cvPreview).toHaveBeenCalledWith(expect.objectContaining({ rendererKey: 'modern-green', editorChrome: false }))
  })

  it('opens a row in the drawer, keeps the filters and steps to the next application', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&q=an%40example.com')

    const table = await screen.findByTestId('application-candidate-list')
    await user.click(await within(table).findByRole('button', { name: 'Xem CV Frontend 2026 của Nguyễn An' }))
    const inspector = await screen.findByRole('dialog')
    await user.click(within(inspector).getByRole('button', { name: 'Hồ sơ sau' }))

    await waitFor(() => {
      expect(params().get('job')).toBe('jb_1')
      expect(params().get('q')).toBe('an@example.com')
      expect(params().get('application')).toBe('app_2')
    })
    await waitFor(() => expect(mocks.getRecruiterApplicationSnapshot).toHaveBeenCalledWith('app_2'))
  })

  it('flags mass applying and filters to every application of the candidate', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&application=app_2')

    const inspector = await screen.findByRole('dialog')
    expect(await within(inspector).findByText('Có dấu hiệu ứng tuyển hàng loạt')).toBeVisible()
    expect(within(inspector).getAllByRole('button', { name: /Chặn ứng viên/ }).length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Thao tác khác' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Ứng tuyển 2 tin' }))

    await waitFor(() => {
      expect(params().get('candidate')).toBe('12345678')
      expect(params().get('job')).toBeNull()
    })
  })

  it('zooms the CV in and back to the panel width', async () => {
    const user = userEvent.setup()
    renderPage()

    const preview = await screen.findByTestId('application-cv-preview')
    const zoom = await within(preview).findByRole('group', { name: 'Thu phóng CV' })
    const level = within(zoom).getByRole('status')
    const fitted = level.textContent
    await user.click(within(zoom).getByRole('button', { name: 'Phóng to' }))
    expect(level.textContent).not.toBe(fitted)
    await user.click(within(zoom).getByRole('button', { name: 'Vừa khung' }))
    expect(level.textContent).toBe(fitted)
  })

  it('filters by job, status tile and column sort through the URL', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen')

    await user.type(await screen.findByRole('combobox', { name: 'Lọc theo tin tuyển dụng' }), 'Backend')
    await user.click(await screen.findByRole('option', { name: /^Kỹ sư Backend/ }))
    await user.click(await screen.findByRole('button', { name: /Ngày ứng tuyển/ }))
    await user.click(screen.getByRole('button', { name: /Đã kết thúc/ }))

    await waitFor(() => {
      expect(params().get('job')).toBe('jb_2')
      expect(params().get('ordering')).toBe('oldest')
      expect(params().get('status')).toBe('closed')
    })
    expect(mocks.getRecruiterApplicationSummary).toHaveBeenLastCalledWith({ job: 'jb_2', status: 'closed' })
  })

  it('moves the selected applications in bulk', async () => {
    const user = userEvent.setup()
    mocks.decideApplicationStatuses.mockResolvedValue({ changed: 2, skipped: 0 })
    renderPage('/tuyendung/app/ho-so-ung-tuyen')

    const table = await screen.findByTestId('application-candidate-list')
    await within(table).findByRole('button', { name: 'Xem CV Frontend 2026 của Nguyễn An' })
    await user.click(within(table).getByRole('checkbox', { name: 'Chọn tất cả dòng trên trang' }))
    const bulk = within(table).getByRole('region', { name: 'Đã chọn 2' })
    await user.click(within(bulk).getByRole('button', { name: 'Chuyển trạng thái' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Phù hợp' }))

    await waitFor(() => expect(mocks.decideApplicationStatuses).toHaveBeenCalledWith(['app_1', 'app_2'], 'shortlisted'))
  })

  it('opens the old comments link on the reviews tab and autosaves the private note', async () => {
    const user = userEvent.setup()
    mocks.updateApplicationAssessment.mockImplementation(async (publicId, payload) => ({ ...APPLICATIONS[0], ...payload }))
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&application=app_1&tab=comments')

    const inspector = await screen.findByRole('dialog')
    // Tab Đánh giá gộp phiếu và ghi chú: dòng Sàng lọc có phiếu của tôi và nút mời.
    expect(await within(inspector).findByText('Sàng lọc hồ sơ')).toBeVisible()
    expect(within(inspector).getByRole('button', { name: 'Mời đánh giá' })).toBeVisible()
    const note = within(inspector).getByRole('textbox', { name: 'Ghi chú riêng' })
    await user.clear(note)
    await user.type(note, 'Mời phỏng vấn vòng kỹ thuật')
    await user.tab()

    await waitFor(() => expect(mocks.updateApplicationAssessment).toHaveBeenLastCalledWith('app_1', {
      employer_note: 'Mời phỏng vấn vòng kỹ thuật',
    }))
  })

  it('decides immediately for non-final statuses and offers undo while the notice is pending', async () => {
    const user = userEvent.setup()
    const noticeAt = new Date(Date.now() + 15_000).toISOString()
    mocks.decideApplicationStatus.mockResolvedValue({
      application: { ...APPLICATIONS[0], status: 'shortlisted', available_decisions: ['interviewed', 'accepted', 'rejected'] },
      candidate_notice_at: noticeAt,
    })
    mocks.undoApplicationStatusChange.mockResolvedValue(APPLICATIONS[0])
    renderPage()

    const inspector = await screen.findByRole('dialog')
    const decisions = await within(inspector).findByRole('group', { name: 'Quyết định cho hồ sơ' })
    mocks.getApplicationHistory.mockResolvedValue([
      VIEWED_ROW,
      { ...VIEWED_ROW, from_status: 'viewed', to_status: 'shortlisted', can_undo: true, candidate_notice: { state: 'scheduled', deliver_at: noticeAt, delivered_at: null, email_sent_at: null } },
    ])
    await user.click(within(decisions).getByRole('button', { name: 'Phù hợp' }))

    await waitFor(() => expect(mocks.decideApplicationStatus).toHaveBeenCalledWith('app_1', 'shortlisted'))
    await user.click(await within(inspector).findByRole('button', { name: 'Hoàn tác' }))
    await waitFor(() => expect(mocks.undoApplicationStatusChange).toHaveBeenCalledWith('app_1'))
  })

  it('asks for confirmation before a final decision', async () => {
    const user = userEvent.setup()
    mocks.decideApplicationStatus.mockResolvedValue({
      application: { ...APPLICATIONS[0], status: 'rejected', available_decisions: [] },
      candidate_notice_at: '2026-07-22T09:10:00+07:00',
    })
    renderPage()

    const inspector = await screen.findByRole('dialog')
    const decisions = await within(inspector).findByRole('group', { name: 'Quyết định cho hồ sơ' })
    await user.click(within(decisions).getByRole('button', { name: 'Không phù hợp' }))
    expect(mocks.decideApplicationStatus).not.toHaveBeenCalled()

    const dialog = (await screen.findByText('Xác nhận không phù hợp')).closest('[role="dialog"]')
    await user.click(within(dialog).getByRole('button', { name: 'Không phù hợp' }))
    await waitFor(() => expect(mocks.decideApplicationStatus).toHaveBeenCalledWith('app_1', 'rejected'))
  })

  it('renders the submitted CV as PDF and saves it', async () => {
    const user = userEvent.setup()
    const blob = new Blob(['%PDF'])
    mocks.requestApplicationCvExport.mockResolvedValue({ public_id: 'cve_1', status: 'completed', download_url: 'http://api/cv.pdf' })
    mocks.downloadApplicationCv.mockResolvedValue(blob)
    renderPage()

    const preview = await screen.findByTestId('application-cv-preview')
    await user.click(within(preview).getByRole('button', { name: /Tải PDF/ }))

    await waitFor(() => expect(mocks.triggerBlobDownload).toHaveBeenCalledWith(blob, 'CV - Nguyễn An.pdf'))
    expect(mocks.requestApplicationCvExport).toHaveBeenCalledWith('app_1')
  })

  it('goes back to the job or campaign the page was opened from', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1')
    await user.click(await screen.findByRole('button', { name: 'Quay lại chi tiết tin tuyển dụng' }))
    expect(mocks.getRecruiterApplicationPage).toHaveBeenCalled()
    await waitFor(() => expect(screen.getByTestId('location-path')).toHaveTextContent('/tuyendung/app/tin-tuyen-dung/jb_1'))
  })

  it('returns to the campaign CV tab and the scope chip clears the campaign', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen?campaign=cp_1')
    expect(await screen.findByText('Chiến dịch: Tuyển Q4')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Quay lại chiến dịch tuyển dụng' }))
    await waitFor(() => {
      expect(screen.getByTestId('location-path')).toHaveTextContent('/tuyendung/app/chien-dich/cp_1')
      expect(params().get('active_tab')).toBe('apply_cv')
    })
  })

  it('opens the Kanban on a first visit, but the table for a link that filters by status', async () => {
    window.localStorage.clear()
    const { unmount } = renderPage('/tuyendung/app/ho-so-ung-tuyen')
    expect(await screen.findByTestId('application-kanban')).toBeVisible()
    unmount()

    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&scope=unread')
    expect(await screen.findByTestId('application-candidate-list')).toBeVisible()
    expect(screen.queryByTestId('application-kanban')).not.toBeInTheDocument()
  })

  it('shows one column per status when a job is viewed as Kanban', async () => {
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&view=kanban')

    const board = await screen.findByTestId('application-kanban')
    for (const name of ['Mới', 'Đã xem', 'Phù hợp', 'Phỏng vấn', 'Trúng tuyển', 'Không phù hợp']) {
      expect(within(board).getByRole('region', { name })).toBeVisible()
    }
    await waitFor(() => expect(mocks.getRecruiterApplicationPage).toHaveBeenCalledWith(expect.objectContaining({ job: 'jb_1', status: 'interviewed', page: 1 })))
  })

  it('sorts the Kanban from its own sort box since it has no column headers', async () => {
    const user = userEvent.setup()
    renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&view=kanban')

    await user.click(await screen.findByRole('combobox', { name: 'Sắp xếp hồ sơ' }))
    await user.click(await screen.findByRole('option', { name: 'Nộp sớm nhất' }))
    await waitFor(() => expect(params().get('ordering')).toBe('oldest'))
    await waitFor(() => expect(mocks.getRecruiterApplicationPage).toHaveBeenCalledWith(expect.objectContaining({ ordering: 'oldest', status: 'viewed' })))
  })

  it('shows the Kanban across every job and narrows to the job a card names', async () => {
    const user = userEvent.setup()
    mocks.getRecruiterApplicationPage.mockImplementation(async ({ status }) => (status === 'viewed'
      ? { count: 1, next: null, previous: null, results: [{ ...APPLICATIONS[0], job: 'jb_2', job_title: 'Kỹ sư Backend' }] }
      : { count: 0, next: null, previous: null, results: [] }))
    renderPage('/tuyendung/app/ho-so-ung-tuyen?view=kanban')

    const column = within(await screen.findByTestId('application-kanban')).getByRole('region', { name: 'Đã xem' })
    await user.click(await within(column).findByRole('button', { name: 'Kỹ sư Backend' }))
    await waitFor(() => expect(params().get('job')).toBe('jb_2'))
    expect(params().get('view')).toBe('kanban')
    expect(mocks.getRecruiterApplicationPage).toHaveBeenCalledWith(expect.objectContaining({ job: 'jb_2', status: 'viewed' }))
  })

  it('remembers the chosen view and keeps the Kanban when the job filter is cleared', async () => {
    const user = userEvent.setup()
    const { unmount } = renderPage('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&status=viewed')
    await user.click(await screen.findByRole('button', { name: 'Kanban' }))
    expect(await screen.findByTestId('application-kanban')).toBeVisible()
    expect(params().get('status')).toBeNull()

    await user.click(await screen.findByRole('button', { name: /^Bỏ Tin:/ }))
    await waitFor(() => expect(params().get('job')).toBeNull())
    expect(screen.getByTestId('application-kanban')).toBeVisible()
    unmount()

    renderPage('/tuyendung/app/ho-so-ung-tuyen')
    expect(await screen.findByTestId('application-kanban')).toBeVisible()
  })
})

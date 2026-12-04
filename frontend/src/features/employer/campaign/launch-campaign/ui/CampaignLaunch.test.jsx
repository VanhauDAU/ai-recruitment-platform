import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, localDayKey } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import AddCampaignJobDialog from './AddCampaignJobDialog'
import CampaignLaunchChecklist from './CampaignLaunchChecklist'
import CampaignLaunchDialog from './CampaignLaunchDialog'
import CampaignLaunchJobs from './CampaignLaunchJobs'

const mocks = vi.hoisted(() => ({
  saveCampaignLaunchSelection: vi.fn(),
  launchCampaign: vi.fn(),
  getJobPostingContext: vi.fn(),
  saveEmployerJob: vi.fn(),
}))

vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({
  ...await importOriginal(),
  saveCampaignLaunchSelection: mocks.saveCampaignLaunchSelection,
  launchCampaign: mocks.launchCampaign,
}))
vi.mock('@/entities/job/job', async (importOriginal) => ({
  ...await importOriginal(),
  getJobPostingContext: mocks.getJobPostingContext,
  saveEmployerJob: mocks.saveEmployerJob,
}))

const campaign = { public_id: 'camp_1', name: 'Tuyển Backend', status: 'draft', start_date: '2026-12-01' }
const overview = {
  statement_version: '2026-11',
  can_schedule: true,
  last_error: {},
  draft_jobs: [
    { public_id: 'job_draft', title: 'Backend nháp', action: 'publish', deadline: '2026-12-20', number_of_vacancies: 2 },
    { public_id: 'job_idle', title: 'QA nháp', action: '', deadline: null },
  ],
  attachable_jobs: [{ public_id: 'job_live', title: 'Backend đang tuyển', action: '', deadline: null }],
  campaign_jobs: [],
  check: {
    ready: true,
    job_problems: [],
    items: [{ code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: true, detail: '' }],
  },
}

const PAGE_URL = '/tuyendung/app/chien-dich/camp_1?active_tab=job'

function Location() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderWithClient(component) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[PAGE_URL]}>
        <Routes><Route path="*" element={<>{component}<Location /></>} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('campaign setup on the campaign page', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    window.localStorage.clear()
    mocks.getJobPostingContext.mockResolvedValue({ responsibility_statement: { text: 'Tôi cam kết nội dung tin.' } })
    vi.spyOn(toast, 'success').mockImplementation(() => {})
    vi.spyOn(toast, 'error').mockImplementation(() => {})
  })

  it('asks for an existing job or a new one, and adds the chosen existing jobs to the plan', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    mocks.saveCampaignLaunchSelection.mockResolvedValue(overview)
    renderWithClient(<AddCampaignJobDialog campaign={campaign} overview={overview} open onClose={onClose} />)

    const dialog = screen.getByRole('dialog', { name: 'Thêm tin vào chiến dịch' })
    await user.click(within(dialog).getByRole('button', { name: /Chọn tin có sẵn/ }))
    await user.click(screen.getByRole('checkbox', { name: /Backend đang tuyển/ }))
    await user.click(screen.getByRole('checkbox', { name: /QA nháp/ }))
    await user.click(screen.getByRole('button', { name: 'Thêm 2 tin' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(mocks.saveCampaignLaunchSelection).toHaveBeenCalledWith('camp_1', {
      publishJobIds: ['job_draft', 'job_idle'],
      attachJobIds: ['job_live'],
    })
    expect(toast.success).toHaveBeenCalledWith('Đã thêm 2 tin vào chiến dịch.')
  })

  it('opens the job form for a new job tied to the campaign and coming back here', async () => {
    const user = userEvent.setup()
    renderWithClient(<AddCampaignJobDialog campaign={campaign} overview={overview} open onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: /Tạo tin mới/ }))

    expect(screen.getByTestId('location')).toHaveTextContent(
      `/tuyendung/app/tin-tuyen-dung/tao-moi?campaign=camp_1&returnUrl=${encodeURIComponent(PAGE_URL)}`,
    )
  })

  it('lists the plan, removes a job from it and links edits back to the campaign', async () => {
    const user = userEvent.setup()
    mocks.saveCampaignLaunchSelection.mockResolvedValue(overview)
    renderWithClient(<CampaignLaunchJobs campaign={campaign} overview={overview} onAddJob={vi.fn()} />)

    expect(screen.getByText('Nháp · đăng khi kích hoạt')).toBeInTheDocument()
    expect(screen.getByText('Nháp · chưa chọn đăng')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Sửa tin' })[0]).toHaveAttribute(
      'href',
      `/tuyendung/app/tin-tuyen-dung/job_draft/chinh-sua?returnUrl=${encodeURIComponent(PAGE_URL)}`,
    )
    await user.click(screen.getByRole('button', { name: 'Bỏ Backend nháp khỏi chiến dịch' }))

    await waitFor(() => expect(mocks.saveCampaignLaunchSelection).toHaveBeenCalledWith('camp_1', { publishJobIds: [], attachJobIds: [] }))
    expect(toast.success).toHaveBeenCalledWith('Đã bỏ tin khỏi chiến dịch.')
  })

  it('moves a late deadline back to the campaign end in place', async () => {
    const user = userEvent.setup()
    const end = localDayKey(addDays(new Date(), 10))
    const late = localDayKey(addDays(new Date(), 20))
    mocks.saveEmployerJob.mockResolvedValue({ public_id: 'job_draft', deadline: end })
    renderWithClient(
      <CampaignLaunchJobs
        campaign={{ ...campaign, target_date: end }}
        overview={{ ...overview, draft_jobs: [{ ...overview.draft_jobs[0], deadline: late }], attachable_jobs: [] }}
        onAddJob={vi.fn()}
      />,
    )

    expect(screen.getByText(/Hạn nộp sau ngày kết thúc chiến dịch/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sửa hạn nộp' }))
    await user.click(await screen.findByRole('button', { name: 'Lưu hạn nộp' }))

    await waitFor(() => expect(mocks.saveEmployerJob).toHaveBeenCalledWith({ deadline: end }, 'job_draft'))
    expect(toast.success).toHaveBeenCalledWith('Đã cập nhật hạn nộp của tin.')
  })

  it('says what is missing and sends each item to the place that fixes it', async () => {
    const user = userEvent.setup()
    const actions = { onEditInfo: vi.fn(), onAddJob: vi.fn(), onOpenTab: vi.fn() }
    renderWithClient(
      <CampaignLaunchChecklist
        campaign={campaign}
        actions={actions}
        overview={{
          ...overview,
          check: {
            ready: false,
            job_problems: [],
            items: [
              { code: 'end_date', label: 'Thời gian', ok: false, detail: 'Chọn ngày kết thúc.' },
              { code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: false, detail: '' },
              { code: 'quota', label: 'Còn lượt đăng tin', ok: true, detail: '' },
            ],
          },
        }}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Còn 2 việc trước khi kích hoạt' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sửa thông tin' }))
    await user.click(screen.getByRole('button', { name: 'Thêm tin tuyển dụng' }))
    await user.click(screen.getByRole('button', { name: 'Thêm kênh' }))

    expect(actions.onEditInfo).toHaveBeenCalled()
    expect(actions.onAddJob).toHaveBeenCalled()
    expect(actions.onOpenTab).toHaveBeenCalledWith('channels')
  })

  it('folds down to its title and remembers that for the next visit', async () => {
    const user = userEvent.setup()
    const actions = { onEditInfo: vi.fn(), onAddJob: vi.fn(), onOpenTab: vi.fn() }
    const { unmount } = renderWithClient(<CampaignLaunchChecklist campaign={campaign} overview={overview} actions={actions} />)

    await user.click(screen.getByRole('button', { name: 'Thu gọn' }))
    expect(screen.getByRole('heading', { name: 'Mọi điều kiện đã đạt.' })).toBeInTheDocument()
    expect(screen.queryByText('Có ít nhất một tin tuyển dụng')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xem chi tiết' })).toHaveAttribute('aria-expanded', 'false')

    unmount()
    renderWithClient(<CampaignLaunchChecklist campaign={campaign} overview={overview} actions={actions} />)
    await user.click(screen.getByRole('button', { name: 'Xem chi tiết' }))
    expect(screen.getByText('Có ít nhất một tin tuyển dụng')).toBeInTheDocument()
  })

  it('launches only after the commitment is accepted, in the chosen mode', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    mocks.launchCampaign.mockResolvedValue({ public_id: 'camp_1', status: 'scheduled' })
    renderWithClient(<CampaignLaunchDialog campaign={campaign} overview={overview} open onClose={onClose} />)

    expect(screen.getByRole('button', { name: 'Kích hoạt chiến dịch' })).toBeDisabled()
    expect(screen.getByText('Khi kích hoạt, hệ thống sẽ đăng 1 tin nháp.')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Lên lịch/ }))
    await user.click(await screen.findByText('Tôi cam kết nội dung tin.'))
    await user.click(screen.getByRole('button', { name: 'Lên lịch kích hoạt' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(mocks.launchCampaign).toHaveBeenCalledWith('camp_1', { mode: 'scheduled', acceptedStatementVersion: '2026-11' })
  })

  it('keeps launch disabled while the checklist still has items', () => {
    renderWithClient(
      <CampaignLaunchDialog
        campaign={campaign}
        open
        onClose={vi.fn()}
        overview={{
          ...overview,
          can_schedule: false,
          check: {
            ready: false,
            items: [{ code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: false, detail: '' }],
            job_problems: [{ public_id: 'job_draft', title: 'Backend nháp', problems: ['Tin nháp còn thiếu: benefits'] }],
          },
        }}
      />,
    )

    expect(screen.getByText('Còn 2 việc cần xong trước khi kích hoạt.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Lên lịch/ })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Kích hoạt chiến dịch' })).toBeDisabled()
  })
})

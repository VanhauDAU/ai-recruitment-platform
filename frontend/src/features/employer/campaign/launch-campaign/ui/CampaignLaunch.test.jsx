import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, localDayKey } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import CampaignJobSelection from './CampaignJobSelection'
import CampaignLaunchReview from './CampaignLaunchReview'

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

// Hàng nút do wizard vẽ; ở đây vẽ tối giản để bấm được hành động của bước.
const selectionActions = ({ save, pending, status }) => (
  <>
    <p>{status}</p>
    <button type="button" disabled={pending} onClick={save}>Lưu và tiếp tục</button>
  </>
)
const launchActions = ({ launch, blocked, status, label }) => (
  <>
    <p>{status}</p>
    <button type="button" disabled={Boolean(blocked)} onClick={launch}>{label}</button>
  </>
)

const campaign = { public_id: 'camp_1', name: 'Tuyển Backend', status: 'draft', start_date: '2026-12-01' }
const overview = {
  statement_version: '2026-11',
  can_schedule: true,
  last_error: {},
  draft_jobs: [{ public_id: 'job_draft', title: 'Backend nháp', action: 'publish', deadline: '2026-12-20' }],
  attachable_jobs: [{ public_id: 'job_live', title: 'Backend đang tuyển', action: '', deadline: null }],
  campaign_jobs: [],
  check: {
    ready: true,
    job_problems: [],
    items: [{ code: 'goal', label: 'Mục tiêu: vị trí và chỉ tiêu tuyển', ok: true, detail: '' }],
  },
}

const SETUP_URL = '/tuyendung/app/chien-dich/camp_1/thiet-lap?step=jobs'

function renderWithClient(component) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[SETUP_URL]}>{component}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('campaign launch steps', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getJobPostingContext.mockResolvedValue({ responsibility_statement: { text: 'Tôi cam kết nội dung tin.' } })
    vi.spyOn(toast, 'success').mockImplementation(() => {})
    vi.spyOn(toast, 'error').mockImplementation(() => {})
  })

  it('saves the drafts to publish and the public jobs to attach', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    mocks.saveCampaignLaunchSelection.mockResolvedValue(overview)
    renderWithClient(<CampaignJobSelection campaign={campaign} overview={overview} onSaved={onSaved} renderActions={selectionActions} />)

    await user.click(screen.getByRole('checkbox', { name: /Backend đang tuyển/ }))
    await user.click(screen.getByRole('button', { name: 'Lưu và tiếp tục' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(mocks.saveCampaignLaunchSelection).toHaveBeenCalledWith('camp_1', {
      publishJobIds: ['job_draft'],
      attachJobIds: ['job_live'],
    })
    expect(screen.getByText('Đã chọn 2 tin')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Tạo tin mới cho chiến dịch/ })).toHaveAttribute(
      'href',
      `/tuyendung/app/tin-tuyen-dung/tao-moi?campaign=camp_1&returnUrl=${encodeURIComponent(SETUP_URL)}`,
    )
    expect(screen.getAllByRole('link', { name: 'Sửa tin' })[0]).toHaveAttribute(
      'href',
      `/tuyendung/app/tin-tuyen-dung/job_draft/chinh-sua?returnUrl=${encodeURIComponent(SETUP_URL)}`,
    )
  })

  it('moves a late deadline back to the campaign end without leaving the step', async () => {
    const user = userEvent.setup()
    const end = localDayKey(addDays(new Date(), 10))
    const late = localDayKey(addDays(new Date(), 20))
    mocks.saveEmployerJob.mockResolvedValue({ public_id: 'job_draft', deadline: end })
    renderWithClient(
      <CampaignJobSelection
        campaign={{ ...campaign, target_date: end }}
        overview={{ ...overview, draft_jobs: [{ ...overview.draft_jobs[0], deadline: late }], attachable_jobs: [] }}
        renderActions={selectionActions}
      />,
    )

    expect(screen.getByText(/Hạn nộp sau ngày kết thúc chiến dịch/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sửa hạn nộp' }))
    await user.click(await screen.findByRole('button', { name: 'Lưu hạn nộp' }))

    await waitFor(() => expect(mocks.saveEmployerJob).toHaveBeenCalledWith({ deadline: end }, 'job_draft'))
    expect(toast.success).toHaveBeenCalledWith('Đã cập nhật hạn nộp của tin.')
  })

  it('launches only after the commitment is accepted, in the chosen mode', async () => {
    const user = userEvent.setup()
    const onLaunched = vi.fn()
    mocks.launchCampaign.mockResolvedValue({ public_id: 'camp_1', status: 'scheduled' })
    renderWithClient(<CampaignLaunchReview campaign={campaign} overview={overview} onLaunched={onLaunched} renderActions={launchActions} />)

    const submit = screen.getByRole('button', { name: 'Kích hoạt chiến dịch' })
    expect(submit).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: /Lên lịch/ }))
    await user.click(await screen.findByText('Tôi cam kết nội dung tin.'))
    await user.click(screen.getByRole('button', { name: 'Lên lịch kích hoạt' }))

    await waitFor(() => expect(onLaunched).toHaveBeenCalled())
    expect(mocks.launchCampaign).toHaveBeenCalledWith('camp_1', {
      mode: 'scheduled',
      acceptedStatementVersion: '2026-11',
    })
    expect(screen.getByText('Khi kích hoạt, hệ thống sẽ đăng 1 tin nháp.')).toBeInTheDocument()
  })

  it('keeps launch disabled and lists what blocks a not-ready campaign', () => {
    renderWithClient(
      <CampaignLaunchReview
        campaign={campaign}
        renderActions={launchActions}
        overview={{
          ...overview,
          can_schedule: false,
          check: {
            ready: false,
            items: [{ code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: false, detail: 'Chọn tin.' }],
            job_problems: [{ public_id: 'job_draft', title: 'Backend nháp', problems: ['Tin nháp còn thiếu: benefits'] }],
          },
        }}
      />,
    )

    expect(screen.getByRole('heading', { name: 'Còn 2 việc trước khi kích hoạt' })).toBeInTheDocument()
    expect(screen.getByText('Chọn tin.')).toBeInTheDocument()
    expect(screen.getByText('Còn 2 việc cần xong trước khi kích hoạt.')).toBeInTheDocument()
    expect(screen.getByText('Tin nháp còn thiếu: benefits')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Lên lịch/ })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Kích hoạt chiến dịch' })).toBeDisabled()
  })

  it('sends each failing item back to the step that fixes it', async () => {
    const user = userEvent.setup()
    const onGoToStep = vi.fn()
    renderWithClient(
      <CampaignLaunchReview
        campaign={campaign}
        onGoToStep={onGoToStep}
        overview={{
          ...overview,
          check: {
            ready: false,
            job_problems: [],
            items: [{ code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: false, detail: '' }],
          },
        }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Sửa ở bước Tin tuyển dụng' }))

    expect(onGoToStep).toHaveBeenCalledWith('jobs')
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EmployerCampaignWorkspace from './EmployerCampaignWorkspace'

const mocks = vi.hoisted(() => ({
  activityPanel: vi.fn(),
  applyCvPanel: vi.fn(),
  getCampaign: vi.fn(),
  getCampaignChannels: vi.fn(),
  getCampaignLaunch: vi.fn(),
  getCampaignReport: vi.fn(),
  readinessState: {
    readiness: {
      jobWorkspaceReady: true,
      verificationApproved: true,
      candidateDataAccess: false,
      dpaStatus: 'outdated',
      blockers: [{
        code: 'dpa_outdated',
        capabilities: ['candidate_data'],
        message: 'Chấp thuận DPA không còn là phiên bản hiện hành.',
        action: 'accept_current_dpa',
      }],
    },
    profileQuery: { refetch: vi.fn() },
    isChecking: false,
    isAccessError: false,
    canAccessCandidateData: false,
  },
}))

vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({
  ...await importOriginal(),
  getCampaign: mocks.getCampaign,
  getCampaignChannels: mocks.getCampaignChannels,
  getCampaignLaunch: mocks.getCampaignLaunch,
  getCampaignReport: mocks.getCampaignReport,
}))
vi.mock('@/entities/job/job', async (importOriginal) => ({
  ...await importOriginal(),
  getJobPostingContext: async () => ({}),
}))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness: () => mocks.readinessState,
}))
vi.mock('@/features/employer/campaign/manage-campaigns', () => ({
  CampaignInfoForm: () => null,
}))
vi.mock('./CampaignApplyCvPanel', () => ({
  default: (props) => {
    mocks.applyCvPanel(props)
    return <p>Nguyễn Minh Anh</p>
  },
}))
vi.mock('./CampaignActivityPanel', () => ({
  default: (props) => {
    mocks.activityPanel(props)
    return <p>Nguyễn Minh Anh đã ứng tuyển</p>
  },
}))
vi.mock('./CampaignOverviewPanel', () => ({ default: () => <p>Tổng quan chiến dịch</p> }))
vi.mock('./CampaignJobsPanel', () => ({ default: () => <p>Tin tuyển dụng chiến dịch</p> }))
vi.mock('./CampaignHeader', () => ({
  default: ({ campaign, onLaunch }) => <><h1>{campaign.name}</h1><button type="button" onClick={onLaunch}>Mở kích hoạt</button></>,
}))
vi.mock('./CampaignHealthPanel', () => ({ default: () => null }))
vi.mock('./CampaignChannelsPanel', () => ({ default: () => null }))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="campaign-location">{location.pathname}{location.search}</output>
}

function renderPage(activeTab) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const initialEntry = `/tuyendung/app/chien-dich/camp_1?active_tab=${activeTab}`
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <EmployerCampaignWorkspace publicId="camp_1" />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...view, initialEntry, queryClient }
}

describe('EmployerCampaignWorkspace candidate-data boundary', () => {
  beforeEach(() => {
    mocks.applyCvPanel.mockReset()
    mocks.activityPanel.mockReset()
    mocks.readinessState.canAccessCandidateData = false
    mocks.readinessState.isChecking = false
    mocks.readinessState.isAccessError = false
    mocks.readinessState.readiness.candidateDataAccess = false
    mocks.getCampaign.mockReset().mockResolvedValue({
      public_id: 'camp_1',
      name: 'Chiến dịch Frontend',
      status: 'active',
      application_count: 4,
      job_count: 2,
    })
    mocks.getCampaignReport.mockReset().mockResolvedValue({
      application_pair_count: 4,
      jobs: { total: 2 },
    })
  })

  it.each([
    ['apply_cv', 'applyCvPanel'],
    ['activity', 'activityPanel'],
  ])('keeps %s URL and makes zero sensitive panel calls when denied', async (tab, spyName) => {
    renderPage(tab)

    expect(await screen.findByRole('heading', { name: 'Chiến dịch Frontend' }))
      .toBeInTheDocument()
    expect(mocks[spyName]).not.toHaveBeenCalled()
    expect(screen.getByTestId('campaign-location')).toHaveTextContent(`active_tab=${tab}`)
    expect(screen.getByText('Dữ liệu ứng viên đang được bảo vệ')).toBeInTheDocument()
    expect(screen.queryByText(/Nguyễn Minh Anh/)).not.toBeInTheDocument()
  })

  it('does not mount either sensitive panel while readiness is in error', async () => {
    mocks.readinessState.isAccessError = true
    renderPage('apply_cv')

    expect(await screen.findByText('Không thể kiểm tra quyền truy cập')).toBeInTheDocument()
    expect(mocks.applyCvPanel).not.toHaveBeenCalled()
    expect(mocks.activityPanel).not.toHaveBeenCalled()
  })

  it('removes cached panel PII immediately when access changes from true to false', async () => {
    mocks.readinessState.canAccessCandidateData = true
    mocks.readinessState.readiness.candidateDataAccess = true
    const page = renderPage('apply_cv')

    expect(await screen.findByText('Nguyễn Minh Anh')).toBeInTheDocument()
    expect(mocks.applyCvPanel).toHaveBeenCalledTimes(1)

    mocks.readinessState.canAccessCandidateData = false
    mocks.readinessState.readiness.candidateDataAccess = false
    page.rerender(
      <QueryClientProvider client={page.queryClient}>
        <MemoryRouter initialEntries={[page.initialEntry]}>
          <EmployerCampaignWorkspace publicId="camp_1" />
          <LocationProbe />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => expect(screen.queryByText('Nguyễn Minh Anh')).not.toBeInTheDocument())
    expect(mocks.applyCvPanel).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Dữ liệu ứng viên đang được bảo vệ')).toBeInTheDocument()
  })

  it('falls back to the overview tab for an unknown active_tab', async () => {
    renderPage('services')

    expect(await screen.findByText('Tổng quan chiến dịch')).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: /Dịch vụ/ })).not.toBeInTheDocument()
  })
})

describe('EmployerCampaignWorkspace for a campaign not launched yet', () => {
  beforeEach(() => {
    mocks.readinessState.canAccessCandidateData = false
    mocks.readinessState.isAccessError = false
    mocks.getCampaign.mockReset().mockResolvedValue({ public_id: 'camp_1', name: 'Chiến dịch nháp', status: 'draft', job_count: 0 })
    mocks.getCampaignReport.mockReset().mockResolvedValue({ jobs: { total: 0 } })
    mocks.getCampaignChannels.mockReset().mockResolvedValue([])
    mocks.getCampaignLaunch.mockReset().mockResolvedValue({
      statement_version: '2026-11',
      can_schedule: false,
      last_error: {},
      draft_jobs: [],
      attachable_jobs: [{ public_id: 'job_live', title: 'Backend đang tuyển', action: '', deadline: null }],
      campaign_jobs: [],
      check: {
        ready: false,
        job_problems: [],
        items: [{ code: 'jobs', label: 'Có ít nhất một tin tuyển dụng', ok: false, detail: 'Chọn tin.' }],
      },
    })
  })

  it('shows what is left, turns the job tab into the launch plan and opens the add-job and launch dialogs', async () => {
    const user = userEvent.setup()
    renderPage('job')

    const checklist = await screen.findByTestId('campaign-launch-checklist')
    expect(within(checklist).getByRole('heading', { name: 'Còn 1 việc trước khi kích hoạt' })).toBeInTheDocument()
    expect(screen.getByText(/Thêm tin có sẵn hoặc tạo tin mới/)).toBeInTheDocument()
    expect(screen.queryByText('Tin tuyển dụng chiến dịch')).not.toBeInTheDocument()

    await user.click(within(checklist).getByRole('button', { name: 'Thêm tin tuyển dụng' }))
    const addJob = await screen.findByRole('dialog', { name: 'Thêm tin vào chiến dịch' })
    expect(within(addJob).getByRole('button', { name: /Chọn tin có sẵn/ })).toBeEnabled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Mở kích hoạt' }))
    const launch = await screen.findByRole('dialog', { name: 'Kích hoạt chiến dịch' })
    expect(within(launch).getByRole('button', { name: 'Kích hoạt chiến dịch' })).toBeDisabled()
  })
})

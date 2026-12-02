import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CampaignSetupWizard from './CampaignSetupWizard'

const mocks = vi.hoisted(() => ({ getCampaign: vi.fn(), getCampaignLaunch: vi.fn() }))

vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({
  ...await importOriginal(),
  getCampaign: mocks.getCampaign,
}))
vi.mock('@/features/employer/campaign/launch-campaign', () => ({
  SETUP_STEPS: [
    { key: 'goal', title: 'Thông tin' },
    { key: 'jobs', title: 'Tin tuyển dụng' },
    { key: 'channels', title: 'Kênh phân phối', optional: true },
    { key: 'launch', title: 'Kích hoạt' },
  ],
  setupStepStates: () => ({
    goal: { done: true, summary: 'Đến 31/12' },
    jobs: { done: false, summary: 'Chưa chọn tin nào' },
    channels: { done: false, summary: 'Không bắt buộc, thêm sau cũng được' },
    launch: { done: false, ready: false, summary: 'Còn 1 điều kiện chưa đạt' },
  }),
  useCampaignLaunch: () => ({ isPending: false, data: { draft_jobs: [] }, error: null }),
  CampaignJobSelection: ({ renderActions }) => (
    <>
      <p>Bước chọn tin</p>
      {renderActions({ save: () => {}, pending: false, status: 'Đã chọn 1 tin', ready: true })}
    </>
  ),
  CampaignLaunchReview: () => <p>Bước kích hoạt</p>,
}))
vi.mock('@/features/employer/campaign/manage-campaign-channels', () => ({
  useCampaignChannels: () => ({ data: [] }),
  CampaignChannelPicker: () => <p>Chọn kênh</p>,
}))
vi.mock('@/features/employer/campaign/manage-campaigns', () => ({
  CampaignInfoForm: ({ onSaved }) => <button type="button" onClick={onSaved}>Lưu mục tiêu giả</button>,
}))

function Search() {
  return <span data-testid="search">{useLocation().search}</span>
}

function renderWizard(entry = '/tuyendung/app/chien-dich/camp_1/thiet-lap', publicId = 'camp_1') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/tuyendung/app/chien-dich/tao-moi" element={<CampaignSetupWizard />} />
          <Route
            path="/tuyendung/app/chien-dich/:publicId/thiet-lap"
            element={<><CampaignSetupWizard publicId={publicId} /><Search /></>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CampaignSetupWizard', () => {
  beforeEach(() => mocks.getCampaign.mockReset())

  it('walks a draft from the goal step to the job step through the URL', async () => {
    const user = userEvent.setup()
    mocks.getCampaign.mockResolvedValue({ public_id: 'camp_1', name: 'Tuyển Backend', status: 'draft' })
    renderWizard()

    await user.click(await screen.findByRole('button', { name: 'Lưu mục tiêu giả' }))

    expect(await screen.findByText('Bước chọn tin')).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('?step=jobs')
    expect(screen.getByRole('button', { name: /Tin tuyển dụng/ })).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('Chưa chọn tin nào')).toBeInTheDocument()
  })

  it('shares one footer across steps: status, back and the primary action', async () => {
    const user = userEvent.setup()
    mocks.getCampaign.mockResolvedValue({ public_id: 'camp_1', name: 'Tuyển Backend', status: 'draft' })
    renderWizard('/tuyendung/app/chien-dich/camp_1/thiet-lap?step=jobs')

    expect(await screen.findByText('Đã chọn 1 tin')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu và tiếp tục' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Quay lại' }))

    expect(await screen.findByRole('button', { name: 'Lưu mục tiêu giả' })).toBeInTheDocument()
    expect(screen.getByTestId('search')).toHaveTextContent('?step=goal')
  })

  it('jumps to a step from the rail', async () => {
    const user = userEvent.setup()
    mocks.getCampaign.mockResolvedValue({ public_id: 'camp_1', name: 'Tuyển Backend', status: 'draft' })
    renderWizard()

    await user.click(await screen.findByRole('button', { name: /Kích hoạt/ }))

    expect(await screen.findByText('Bước kích hoạt')).toBeInTheDocument()
  })

  it('opens the requested step and refuses setup once the campaign runs', async () => {
    mocks.getCampaign.mockResolvedValue({ public_id: 'camp_1', name: 'Tuyển Backend', status: 'active' })
    renderWizard('/tuyendung/app/chien-dich/camp_1/thiet-lap?step=launch')

    expect(await screen.findByText('Chiến dịch đã chạy, không còn ở bước thiết lập.')).toBeInTheDocument()
    expect(screen.queryByText('Bước kích hoạt')).not.toBeInTheDocument()
  })

  it('creates a campaign from the first step before the other steps unlock', async () => {
    renderWizard('/tuyendung/app/chien-dich/tao-moi', undefined)

    expect(await screen.findByRole('heading', { name: 'Tạo chiến dịch tuyển dụng' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu mục tiêu giả' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tin tuyển dụng/ })).toBeDisabled()
    expect(mocks.getCampaign).not.toHaveBeenCalled()
  })
})

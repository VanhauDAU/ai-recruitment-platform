import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import EmployerJobEditor from './EmployerJobEditor'

const mocks = vi.hoisted(() => ({
  getEmployerJob: vi.fn(),
  getJobCategories: vi.fn(),
  getJobPostingContext: vi.fn(),
  getSiteSettings: vi.fn(),
  publishEmployerJob: vi.fn(),
  saveEmployerJob: vi.fn(),
  message: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/job/job/api/job.api', async (importOriginal) => ({ ...await importOriginal(), ...Object.fromEntries(Object.entries(mocks).filter(([key]) => key !== 'message')) }))
vi.mock('@/entities/campaign/campaign', () => ({
  campaignKeys: { all: ['campaigns'], options: ['campaigns', 'options'] },
  createCampaign: vi.fn(),
  getCampaignOptions: async () => [],
}))
vi.mock('@/entities/account/session', () => ({ useSession: () => ({ user: { email: 'hr@example.com', full_name: 'Nguyễn An', phone: '0901234567' } }) }))
vi.mock('@/entities/system/site-settings', () => ({
  siteSettingsQueries: { public: () => ({ queryKey: ['site-settings', 'public'], queryFn: mocks.getSiteSettings }) },
}))
vi.mock('@/shared/lib/toast', () => ({ toast: mocks.message }))
vi.mock('./JobEditorWorkspace', () => ({
  default: ({ initialValues, notices, onPublish, onSaveDraft }) => (
    <div>
      <p data-testid="contact">{initialValues.application_contact?.recipient_name}</p>
      {notices.filter(Boolean).map((item) => <p key={item.key}>{item.description}</p>)}
      <button type="button" onClick={() => onPublish({ title: 'Backend' }, 'gen_1', '2026-11')}>Mô phỏng đăng tin</button>
      <button type="button" onClick={() => onSaveDraft({ title: 'Backend' }, null)}>Mô phỏng lưu nháp</button>
    </div>
  ),
}))

function Location() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderEditor(entry = '/tuyendung/app/tin-tuyen-dung/tao-moi') {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/tuyendung/app/tin-tuyen-dung/tao-moi" element={<EmployerJobEditor />} />
        <Route path="/tuyendung/app/tin-tuyen-dung/:publicId/chinh-sua" element={<EmployerJobEditor publicId="job_1" />} />
        <Route path="*" element={null} />
      </Routes>
      <Location />
    </MemoryRouter>,
  ))
}

describe('EmployerJobEditor', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => typeof mock === 'function' && mock.mockReset())
    mocks.getJobCategories.mockResolvedValue([])
    mocks.getJobPostingContext.mockResolvedValue({ default_deadline_days: 30, max_deadline_days: 90 })
    mocks.getSiteSettings.mockResolvedValue({ ai_job_generation_enabled: true })
  })

  it('prefills the recipient, publishes with AI attribution and opens the job information tab', async () => {
    const user = userEvent.setup()
    mocks.publishEmployerJob.mockResolvedValue({ public_id: 'job_new' })
    renderEditor()
    expect(await screen.findByRole('heading', { level: 1, name: 'Đăng tin tuyển dụng' })).toBeInTheDocument()
    expect(await screen.findByTestId('contact')).toHaveTextContent('Nguyễn An')
    await user.click(screen.getByRole('button', { name: 'Mô phỏng đăng tin' }))
    await waitFor(() => expect(mocks.publishEmployerJob).toHaveBeenCalledWith({ title: 'Backend', ai_generation_public_id: 'gen_1' }, undefined, '2026-11'))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/tuyendung/app/tin-tuyen-dung/job_new?active_tab=job'))
  })

  it('shows the machine-readable publish blockers in the form notice', async () => {
    const user = userEvent.setup()
    mocks.publishEmployerJob.mockRejectedValue({ response: { data: { code: 'JOB_PUBLICATION_BLOCKED', blocked_reasons: [{ label: 'Công ty chưa xác thực.' }] } } })
    renderEditor()
    await user.click(await screen.findByRole('button', { name: 'Mô phỏng đăng tin' }))
    expect(await screen.findByText('Chưa thể đăng tin. Công ty chưa xác thực.')).toBeInTheDocument()
  })

  it('saves a new draft and continues on its edit route', async () => {
    const user = userEvent.setup()
    mocks.saveEmployerJob.mockResolvedValue({ public_id: 'job_1', status: 'draft' })
    mocks.getEmployerJob.mockResolvedValue({ public_id: 'job_1', status: 'draft', title: 'Backend' })
    renderEditor()
    await user.click(await screen.findByRole('button', { name: 'Mô phỏng lưu nháp' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/tuyendung/app/tin-tuyen-dung/job_1/chinh-sua'))
    expect(mocks.message.success).toHaveBeenCalledWith('Đã lưu nháp.')
  })

  it.each([
    ['Mô phỏng lưu nháp', 'saveEmployerJob', { public_id: 'job_1', status: 'draft' }],
    ['Mô phỏng đăng tin', 'publishEmployerJob', { public_id: 'job_1', status: 'active' }],
  ])('returns to the campaign that opened it after "%s"', async (button, api, saved) => {
    const user = userEvent.setup()
    const campaignUrl = '/tuyendung/app/chien-dich/camp_1?active_tab=job'
    mocks[api].mockResolvedValue(saved)
    mocks.getEmployerJob.mockResolvedValue({ public_id: 'job_1', status: saved.status, title: 'Backend' })
    renderEditor(`/tuyendung/app/tin-tuyen-dung/job_1/chinh-sua?returnUrl=${encodeURIComponent(campaignUrl)}`)
    await user.click(await screen.findByRole('button', { name: button }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(campaignUrl))
  })

  it('ignores a return URL that leaves the site', async () => {
    const user = userEvent.setup()
    mocks.saveEmployerJob.mockResolvedValue({ public_id: 'job_1', status: 'draft' })
    mocks.getEmployerJob.mockResolvedValue({ public_id: 'job_1', status: 'draft', title: 'Backend' })
    renderEditor(`/tuyendung/app/tin-tuyen-dung/job_1/chinh-sua?returnUrl=${encodeURIComponent('//attacker.example')}`)
    await user.click(await screen.findByRole('button', { name: 'Mô phỏng lưu nháp' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/tuyendung\/app\/tin-tuyen-dung\/job_1\/chinh-sua$/))
  })

  it('refuses to edit a job held by an administrator', async () => {
    mocks.getEmployerJob.mockResolvedValue({ public_id: 'job_1', status: 'active', visibility_hold: { code: 'moderation_hold', kind: 'admin', editable: false } })
    renderEditor('/tuyendung/app/tin-tuyen-dung/job_1/chinh-sua')
    expect(await screen.findByText(/Tin đang bị quản trị viên tạm ẩn/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại chi tiết tin' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_1')
    expect(screen.queryByRole('button', { name: 'Mô phỏng đăng tin' })).not.toBeInTheDocument()
  })
})

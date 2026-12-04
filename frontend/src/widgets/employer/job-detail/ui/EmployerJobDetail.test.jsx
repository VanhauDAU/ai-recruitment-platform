import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import EmployerJobDetail from './EmployerJobDetail'

const mocks = vi.hoisted(() => ({
  getEmployerJob: vi.fn(),
  closeEmployerJob: vi.fn(),
  resubmitEmployerJob: vi.fn(),
  getRecruiterApplicationPage: vi.fn(),
  readiness: { canAccessCandidateData: true, isChecking: false, isAccessError: false, readiness: {}, profileQuery: { refetch: () => {} } },
  message: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/job/job', async (importOriginal) => ({
  ...await importOriginal(),
  getEmployerJob: mocks.getEmployerJob,
  closeEmployerJob: mocks.closeEmployerJob,
  resubmitEmployerJob: mocks.resubmitEmployerJob,
}))
vi.mock('@/entities/application/application', async (importOriginal) => ({
  ...await importOriginal(),
  getRecruiterApplicationPage: mocks.getRecruiterApplicationPage,
}))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness: () => mocks.readiness,
  EmployerReadinessGateState: () => <p>Dữ liệu ứng viên đang được bảo vệ</p>,
}))
vi.mock('@/entities/system/site-settings', () => ({ useSiteSettings: () => ({ settings: {} }) }))
vi.mock('@/shared/lib/toast', () => ({ toast: mocks.message }))

const JOB = {
  public_id: 'jb_1',
  code: 'TD-9',
  slug: 'ky-su-react',
  title: 'Kỹ sư React',
  status: 'active',
  effective_state: 'active',
  deadline: '2099-08-01',
  view_count: 40,
  impression_count: 200,
  application_summary: { total: 2, unviewed: 1, unanswered: 2, by_status: { submitted: 1, interviewed: 1 } },
  salary_type: 'negotiable',
}
const APPLICATIONS = [
  { public_id: 'app_1', candidate_name: 'Trần Minh', submitted_cv_title: 'CV React', status: 'submitted', applied_at: '2026-11-30T08:00:00Z' },
  { public_id: 'app_2', candidate_name: 'Lê Hoa', submitted_cv_title: 'CV Product', status: 'interviewed', applied_at: '2026-11-29T08:00:00Z' },
]

function Location() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderDetail(entry = '/tuyendung/app/tin-tuyen-dung/jb_1') {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[entry]}>
      <EmployerJobDetail publicId="jb_1" />
      <Location />
    </MemoryRouter>,
  ))
}

describe('EmployerJobDetail', () => {
  beforeEach(() => {
    mocks.readiness.canAccessCandidateData = true
    mocks.getEmployerJob.mockReset().mockResolvedValue(JOB)
    mocks.closeEmployerJob.mockReset().mockResolvedValue({})
    mocks.getRecruiterApplicationPage.mockReset().mockImplementation(async (params) => {
      const results = APPLICATIONS.filter((item) => !params.status || item.status === params.status)
      return { count: results.length, results }
    })
  })

  it('shows the header, metrics and the latest applications of the job', async () => {
    const user = userEvent.setup()
    renderDetail()
    expect(await screen.findByRole('heading', { level: 1, name: 'Kỹ sư React' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Lượt xem tin\s*40/ })).toBeInTheDocument()
    expect(await screen.findByText('Trần Minh')).toBeInTheDocument()
    expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({ job: 'jb_1', latest: 1, ordering: 'newest' }))

    await user.click(within(screen.getByRole('group', { name: 'Lọc hồ sơ theo trạng thái' })).getByRole('button', { name: /Phỏng vấn/ }))
    await waitFor(() => expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'interviewed' })))
    expect(screen.getByTestId('location')).toHaveTextContent('cv_filter=interviewed')

    await user.click(await screen.findByText('Lê Hoa'))
    expect(screen.getByTestId('location')).toHaveTextContent('/tuyendung/app/ho-so-ung-tuyen?job=jb_1&application=app_2')
  })

  it('goes back to the campaign that opened the job, also after editing it', async () => {
    const campaignUrl = '/tuyendung/app/chien-dich/camp_1'
    const detailUrl = `/tuyendung/app/tin-tuyen-dung/jb_1?returnUrl=${encodeURIComponent(campaignUrl)}`
    renderDetail(detailUrl)
    expect(await screen.findByRole('link', { name: 'Quay lại' })).toHaveAttribute('href', campaignUrl)
    const edit = screen.getAllByRole('link').find((link) => link.getAttribute('href')?.includes('/chinh-sua'))
    expect(edit).toHaveAttribute('href', `/tuyendung/app/tin-tuyen-dung/jb_1/chinh-sua?returnUrl=${encodeURIComponent(detailUrl)}`)
  })

  it('keeps candidate data behind the readiness gate and never requests applications', async () => {
    mocks.readiness.canAccessCandidateData = false
    renderDetail()
    expect(await screen.findByText('Dữ liệu ứng viên đang được bảo vệ')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Ứng viên\s*2/ })).toBeInTheDocument()
    expect(mocks.getRecruiterApplicationPage).not.toHaveBeenCalled()
  })

  it('merges the hold and visibility issues into one warning with a resubmit action', async () => {
    mocks.getEmployerJob.mockResolvedValue({
      ...JOB,
      effective_state: 'hidden',
      visibility_hold: { code: 'changes_requested', editable: true, request_note: 'Bổ sung mức lương', reason_label: 'Thiếu thông tin' },
      visibility_issues: [{ code: 'verification', label: 'Công ty chưa xác thực' }],
    })
    renderDetail()
    const warning = (await screen.findByText(/Quản trị viên yêu cầu chỉnh sửa tin/)).closest('[role="status"]')
    expect(warning).toHaveTextContent('Bổ sung mức lương')
    expect(warning).toHaveTextContent('Công ty chưa xác thực')
    expect(within(warning).getByRole('button', { name: 'Gửi duyệt lại' })).toBeInTheDocument()
  })

  it('asks for confirmation before closing the job', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Thêm thao tác với tin' }))
    await user.click(await screen.findByRole('menuitem', { name: /Ngừng tuyển/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ngừng tuyển' }))
    await waitFor(() => expect(mocks.closeEmployerJob).toHaveBeenCalledWith('jb_1', expect.anything()))
  })

  it('explains a job outside the account without a retry button', async () => {
    mocks.getEmployerJob.mockRejectedValue({ response: { status: 404 } })
    renderDetail()
    expect(await screen.findByText('Không tìm thấy tin tuyển dụng này trong tài khoản của bạn.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
  })

  it('falls back to the applications tab for an unknown tab and opens the information tab', async () => {
    const user = userEvent.setup()
    renderDetail('/tuyendung/app/tin-tuyen-dung/jb_1?active_tab=cv_label')
    const tabs = await screen.findByRole('tablist', { name: 'Chọn nội dung quản lý tin' })
    expect(within(tabs).getAllByRole('tab')).toHaveLength(3)
    expect(within(tabs).getByRole('tab', { selected: true })).toHaveTextContent('CV ứng tuyển')
    await user.click(within(tabs).getByRole('tab', { name: 'Thông tin tuyển dụng' }))
    expect(screen.getByTestId('location')).toHaveTextContent('active_tab=job')
    expect(await screen.findByText('Mức lương')).toBeInTheDocument()
  })
})

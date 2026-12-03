import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import EmployerJobList from './EmployerJobList'

const mocks = vi.hoisted(() => ({
  getEmployerJobPage: vi.fn(),
  duplicateEmployerJob: vi.fn(),
  closeEmployerJob: vi.fn(),
  deleteEmployerJob: vi.fn(),
  readiness: { canAccessCandidateData: true },
  message: { error: vi.fn(), success: vi.fn() },
}))

vi.mock('@/entities/job/job', async (importOriginal) => ({
  ...await importOriginal(),
  getEmployerJobPage: mocks.getEmployerJobPage,
  duplicateEmployerJob: mocks.duplicateEmployerJob,
  closeEmployerJob: mocks.closeEmployerJob,
  deleteEmployerJob: mocks.deleteEmployerJob,
}))
vi.mock('@/entities/campaign/campaign', () => ({
  campaignKeys: { options: ['campaigns', 'options'] },
  getCampaignOptions: async () => [{ public_id: 'camp_growth', name: 'Đội Growth' }],
}))
vi.mock('@/entities/account/employer-profile', async (importOriginal) => ({
  ...await importOriginal(),
  useEmployerReadiness: () => mocks.readiness,
}))
vi.mock('@/shared/lib/toast', () => ({ toast: mocks.message }))

const ACTIVE = {
  public_id: 'job_active',
  code: 'TD-001',
  title: 'Kỹ sư Frontend',
  status: 'active',
  effective_state: 'active',
  deadline: '2099-01-31',
  locations_detail: [{ name: 'Đà Nẵng' }],
  application_count: 5,
  candidate_count: 3,
  unviewed_application_count: 2,
  candidate_previews: [{ application_public_id: 'app_anna', public_id: 'c1', full_name: 'Nguyễn Minh Anh', avatar_url: '' }],
  view_count: 120,
}
const DRAFT = { public_id: 'job_draft', title: '', status: 'draft', effective_state: 'draft', application_count: 0, view_count: 0 }

function page(results = [ACTIVE, DRAFT], extra = {}) {
  return {
    count: results.length,
    results,
    status_counts: { all: 7, active: 3, hidden: 0, draft: 2, expired: 1, closed: 1 },
    attention_counts: { unviewed: 1, expiring: 0 },
    ...extra,
  }
}

function Location() {
  const location = useLocation()
  return <output data-testid="location">{location.search}</output>
}

function renderList(entry = '/tuyendung/app/tin-tuyen-dung') {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[entry]}>
      <EmployerJobList />
      <Location />
    </MemoryRouter>,
  ))
}

describe('EmployerJobList', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => typeof mock === 'function' && mock.mockReset())
    mocks.readiness.canAccessCandidateData = true
    mocks.getEmployerJobPage.mockResolvedValue(page())
  })

  it('renders jobs as table rows with status, candidates and links into the CV workspace', async () => {
    renderList()
    const row = await screen.findByTestId('job-list-item-job_active')
    expect(within(row).getByRole('link', { name: 'Kỹ sư Frontend' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/job_active')
    expect(within(row).getByText('Đang tuyển')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: '3 ứng viên' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_active')
    expect(within(row).getByRole('link', { name: '2 hồ sơ chưa xem' })).toHaveAttribute('href', '/tuyendung/app/ho-so-ung-tuyen?job=job_active&scope=unread')
    expect(within(row).getByRole('link', { name: 'Mở hồ sơ Nguyễn Minh Anh' })).toBeInTheDocument()
    expect(within(screen.getByTestId('job-list-item-job_draft')).getByRole('link', { name: 'Tin nháp chưa đặt tên' })).toBeInTheDocument()
  })

  it('hides candidate identity when candidate data access is denied', async () => {
    mocks.readiness.canAccessCandidateData = false
    renderList()
    const row = await screen.findByTestId('job-list-item-job_active')
    expect(within(row).getByText('3 ứng viên')).toBeInTheDocument()
    expect(within(row).queryByRole('link', { name: '3 ứng viên' })).not.toBeInTheDocument()
    expect(within(row).queryByRole('link', { name: 'Mở hồ sơ Nguyễn Minh Anh' })).not.toBeInTheDocument()
  })

  it('filters by status tile and attention chip, and sorts from the column header', async () => {
    const user = userEvent.setup()
    renderList()
    const tiles = await screen.findByRole('group', { name: 'Lọc theo trạng thái tin' })
    await user.click(within(tiles).getByRole('button', { name: /Nháp/ }))
    await waitFor(() => expect(mocks.getEmployerJobPage).toHaveBeenLastCalledWith({ page: 1, status: 'draft' }))
    await user.click(within(screen.getByRole('group', { name: 'Lọc nhanh tin cần xử lý' })).getByRole('button', { name: /CV chưa xem/ }))
    await waitFor(() => expect(mocks.getEmployerJobPage).toHaveBeenLastCalledWith({ page: 1, status: 'draft', attention: 'unviewed' }))
    await user.click(screen.getByRole('button', { name: 'Lượt xem' }))
    await waitFor(() => expect(mocks.getEmployerJobPage).toHaveBeenLastCalledWith({ page: 1, status: 'draft', attention: 'unviewed', ordering: 'views' }))
    expect(screen.getByRole('columnheader', { name: 'Lượt xem' })).toHaveAttribute('aria-sort', 'ascending')
  })

  it('searches from the toolbar after the user stops typing', async () => {
    const user = userEvent.setup()
    renderList('/tuyendung/app/tin-tuyen-dung?page=2')
    await user.type(await screen.findByRole('searchbox', { name: 'Tìm tin tuyển dụng' }), 'react')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('?q=react'))
    expect(mocks.getEmployerJobPage).toHaveBeenLastCalledWith({ page: 1, q: 'react' })
  })

  it('invites the first job when the company has none', async () => {
    mocks.getEmployerJobPage.mockResolvedValue(page([], { status_counts: { all: 0 } }))
    renderList()
    expect(await screen.findByRole('link', { name: 'Đăng tin đầu tiên' })).toHaveAttribute('href', '/tuyendung/app/tin-tuyen-dung/tao-moi')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('duplicates from the row and closes/deletes from the ⋯ menu with confirmation', async () => {
    const user = userEvent.setup()
    mocks.duplicateEmployerJob.mockResolvedValue({})
    mocks.closeEmployerJob.mockResolvedValue({})
    mocks.deleteEmployerJob.mockResolvedValue({})
    renderList()

    // Hai thao tác đầu (Sửa, Sao chép) hiện trên dòng, phần còn lại trong menu ⋯.
    const row = await screen.findByTestId('job-list-item-job_active')
    await user.click(within(row).getByRole('button', { name: /Sao chép thành bản nháp/ }))
    await waitFor(() => expect(mocks.duplicateEmployerJob).toHaveBeenCalledWith('job_active', expect.anything()))

    await user.click(screen.getByRole('button', { name: 'Mở thao tác cho Kỹ sư Frontend' }))
    await user.click(await screen.findByRole('menuitem', { name: /Ngừng tuyển/ }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Kỹ sư Frontend')
    await user.click(within(dialog).getByRole('button', { name: 'Ngừng tuyển' }))
    await waitFor(() => expect(mocks.closeEmployerJob).toHaveBeenCalledWith('job_active', expect.anything()))

    await user.click(screen.getByRole('button', { name: 'Mở thao tác cho Tin nháp chưa đặt tên' }))
    await user.click(await screen.findByRole('menuitem', { name: /Xóa bản nháp/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa bản nháp' }))
    await waitFor(() => expect(mocks.deleteEmployerJob).toHaveBeenCalledWith('job_draft', expect.anything()))
  })
})

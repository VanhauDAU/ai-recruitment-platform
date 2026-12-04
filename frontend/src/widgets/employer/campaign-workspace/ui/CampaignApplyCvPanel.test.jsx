import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CampaignApplyCvPanel from './CampaignApplyCvPanel'

const mocks = vi.hoisted(() => ({
  exportRecruiterApplications: vi.fn(),
  getCampaignReport: vi.fn(),
  getEmployerJobs: vi.fn(),
  getRecruiterApplicationPage: vi.fn(),
}))

vi.mock('@/entities/application/application', async (importOriginal) => ({
  ...await importOriginal(),
  exportRecruiterApplications: mocks.exportRecruiterApplications,
  getRecruiterApplicationPage: mocks.getRecruiterApplicationPage,
}))
vi.mock('@/entities/campaign/campaign', async (importOriginal) => ({
  ...await importOriginal(),
  getCampaignReport: mocks.getCampaignReport,
}))
vi.mock('@/entities/job/job', () => ({
  getEmployerJobs: mocks.getEmployerJobs,
  jobKeys: { employerList: (params) => ['jobs', 'employer-list', params] },
}))

function renderPanel(url = '/campaign') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/campaign" element={<CampaignApplyCvPanel publicId="camp_1" />} />
          <Route path="/tuyendung/app/ho-so-ung-tuyen" element={<p>Trang hồ sơ ứng tuyển</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CampaignApplyCvPanel', () => {
  beforeEach(() => {
    mocks.getRecruiterApplicationPage.mockReset().mockResolvedValue({
      count: 1,
      results: [{
        public_id: 'app_1',
        candidate_name: 'Nguyễn An',
        candidate_email: 'an@example.com',
        job_title: 'Kỹ sư Frontend',
        submitted_cv_title: 'CV Frontend',
        applied_at: '2026-07-22T08:00:00+07:00',
        status: 'accepted',
      }],
    })
    mocks.getCampaignReport.mockResolvedValue({ unviewed_count: 0, unanswered_count: 0 })
    mocks.getEmployerJobs.mockResolvedValue([])
  })

  it('shows status as read-only and removes the external processing action', async () => {
    renderPanel()

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument()
    expect(screen.getByText('Trúng tuyển')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /chi tiết/i })).toHaveAttribute(
      'href',
      '/tuyendung/app/ho-so-ung-tuyen?campaign=camp_1&application=app_1',
    )
    expect(screen.queryByLabelText('Cập nhật trạng thái hồ sơ')).not.toBeInTheDocument()
  })

  it('sorts from the column headers and keeps the API orders', async () => {
    renderPanel()
    await screen.findByText('Nguyễn An')
    expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: 'newest', campaign: 'camp_1', latest: 1 }))
    expect(screen.getByRole('columnheader', { name: /Ngày ứng tuyển/ })).toHaveAttribute('aria-sort', 'descending')

    fireEvent.click(within(screen.getByRole('columnheader', { name: /Ngày ứng tuyển/ })).getByRole('button'))
    await waitFor(() => expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: 'oldest' })))
    fireEvent.click(within(screen.getByRole('columnheader', { name: /Ứng viên/ })).getByRole('button'))
    await waitFor(() => expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({ ordering: 'name' })))
  })

  it('reads its filters from the URL and carries them to the applications page', async () => {
    renderPanel('/campaign?active_tab=apply_cv&job=jb_1&status=viewed&scope=unread&q=an&ordering=name&page=2')

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument()
    expect(mocks.getRecruiterApplicationPage).toHaveBeenLastCalledWith(expect.objectContaining({
      campaign: 'camp_1', job: 'jb_1', status: 'viewed', scope: 'unread', q: 'an', ordering: 'name', page: 2,
    }))
    expect(screen.getByRole('link', { name: 'Mở trong CV ứng tuyển' })).toHaveAttribute(
      'href',
      '/tuyendung/app/ho-so-ung-tuyen?campaign=camp_1&job=jb_1&status=viewed&scope=unread&q=an&ordering=name',
    )
    expect(screen.getByRole('link', { name: /chi tiết/i })).toHaveAttribute(
      'href',
      '/tuyendung/app/ho-so-ung-tuyen?campaign=camp_1&job=jb_1&status=viewed&scope=unread&q=an&ordering=name&application=app_1',
    )
  })

  it('opens the application in the applications page when a row is clicked', async () => {
    renderPanel()

    fireEvent.click(await screen.findByText('Kỹ sư Frontend'))

    expect(await screen.findByText('Trang hồ sơ ứng tuyển')).toBeInTheDocument()
  })
})

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import JobModerationDetail from './JobModerationDetail'

const { getAdminJob } = vi.hoisted(() => ({
  getAdminJob: vi.fn(),
}))

vi.mock('@/entities/job/admin-job', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminJob,
}))
vi.mock('@/features/admin/job/enforce-job-visibility', () => ({
  JobVisibilityActions: () => null,
}))

const job = {
  public_id: 'jb_1',
  title: 'Backend Engineer',
  company_name: 'ProCV',
  status: 'active',
  status_label: 'Đang tuyển',
  description: '<p>Mô tả</p>',
  requirements: '<p>Yêu cầu</p>',
  benefits: '<p>Quyền lợi</p>',
  job_locations: [],
  status_history: [],
  moderation_events: [],
  reports: [],
  blocked_reasons: [],
  state_actions: ['hide'],
  content_changes: { has_baseline: false, changed_count: 0, changes: [] },
}

function renderDetail(data = job, state) {
  getAdminJob.mockResolvedValue(data)
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: '/quan-tri/duyet-tin/jb_1', state }]}>
        <Routes>
          <Route path="/quan-tri/duyet-tin/:publicId" element={<JobModerationDetail />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('JobModerationDetail', () => {
  it('puts the job title in the page header with a back link to the list', async () => {
    renderDetail()

    expect(await screen.findByRole('heading', { level: 1, name: 'Backend Engineer' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Quay lại danh sách' })).toHaveAttribute('href', '/quan-tri/duyet-tin')
  })

  it('returns to the filtered list the job was opened from', async () => {
    renderDetail(job, { origin: { pathname: '/quan-tri/duyet-tin', search: '?job_scope=held', label: 'Quản lý tin tuyển dụng' } })

    expect(await screen.findByRole('link', { name: 'Quản lý tin tuyển dụng' }))
      .toHaveAttribute('href', '/quan-tri/duyet-tin?job_scope=held')
  })

  it('shows one tab panel at a time', async () => {
    renderDetail()

    expect(await screen.findByText('Nội dung tuyển dụng')).toBeVisible()
    expect(screen.queryByText('Lịch sử xử lý')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Lịch sử' }))

    expect(await screen.findByText('Lịch sử xử lý')).toBeVisible()
    expect(screen.queryByText('Nội dung tuyển dụng')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Lịch sử' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens on the change diff when the employer edited a published job', async () => {
    renderDetail({
      ...job,
      content_changes: {
        has_baseline: true,
        baseline_captured_at: '2026-08-01T03:00:00Z',
        changed_count: 1,
        hidden_sensitive_count: 0,
        changes: [{ key: 'title', label: 'Tiêu đề tin', kind: 'text', sensitive: false, before: 'A', after: 'B' }],
      },
    })

    expect(await screen.findByText('Thay đổi sau khi đăng')).toBeVisible()
    expect(screen.getByRole('tab', { name: /Thay đổi/ })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows when the recruiter accepted the publication commitment', async () => {
    renderDetail({
      ...job,
      responsibility_accepted_at: '2026-11-12T08:00:00+07:00',
      responsibility_statement_version: '2026-11',
    })

    expect(await screen.findByText(/NTD đã cam kết/)).toBeInTheDocument()
    expect(screen.queryByText('Chưa ghi nhận cam kết')).not.toBeInTheDocument()
  })

  it('flags a public job that has no commitment on record', async () => {
    renderDetail()

    expect(await screen.findByText('Chưa ghi nhận cam kết')).toBeInTheDocument()
  })

  it('links to the employer verification file when compliance blocks the job', async () => {
    renderDetail({
      ...job,
      employer_public_id: 'usr_employer',
      blocked_reasons: [{ code: 'verification_required', label: 'Nhà tuyển dụng chưa được duyệt xác thực.' }],
    })

    const link = await screen.findByRole('link', { name: 'Mở hồ sơ xác thực' })
    expect(link).toHaveAttribute('href', '/quan-tri/nha-tuyen-dung/usr_employer?tab=verification')
    expect(screen.getByText(/Chặn công khai: Nhà tuyển dụng chưa được duyệt xác thực\./)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Duyệt tin' })).not.toBeInTheDocument()
  })
})

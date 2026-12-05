import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ExportInterviewReportDialog from './ExportInterviewReportDialog'

const api = vi.hoisted(() => ({
  previewInterviewReport: vi.fn(),
  exportInterviewReportXlsx: vi.fn(),
  exportInterviewReportPdf: vi.fn(),
  triggerBlobDownload: vi.fn(),
}))

vi.mock('@/entities/application/application', () => ({
  previewInterviewReport: (...args) => api.previewInterviewReport(...args),
  exportInterviewReportXlsx: (...args) => api.exportInterviewReportXlsx(...args),
  exportInterviewReportPdf: (...args) => api.exportInterviewReportPdf(...args),
}))
vi.mock('@/entities/campaign/campaign', () => ({
  campaignKeys: { options: ['campaigns', 'options'] },
  getCampaignOptions: () => Promise.resolve([
    { public_id: 'cmp_1', name: 'Chiến dịch Q4' },
  ]),
}))
vi.mock('@/entities/job/job', () => ({
  EmployerJobSelect: ({ value, onChange, 'aria-label': ariaLabel }) => (
    <select aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Tất cả tin</option>
      <option value="job_1">Backend Engineer</option>
    </select>
  ),
}))
vi.mock('@/shared/lib/download-blob', () => ({
  triggerBlobDownload: (...args) => api.triggerBlobDownload(...args),
}))

function renderDialog(props = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <ExportInterviewReportDialog onClose={vi.fn()} {...props} />
    </QueryClientProvider>,
  )
}

describe('ExportInterviewReportDialog', () => {
  beforeEach(() => {
    api.previewInterviewReport.mockReset().mockResolvedValue({
      applications_count: 3,
      total_matched: 3,
      interviews_count: 5,
      reviews_count: 9,
      truncated: false,
      limit: 100,
    })
    api.exportInterviewReportXlsx.mockReset().mockResolvedValue({
      blob: new Blob(['xlsx']),
      filename: 'bao-cao-phong-van-3-ung-vien.xlsx',
    })
    api.exportInterviewReportPdf.mockReset().mockResolvedValue({
      blob: new Blob(['pdf']),
      filename: 'bao-cao-phong-van-3-ung-vien.pdf',
    })
    api.triggerBlobDownload.mockReset()
  })

  it('previews filtered applications with only_with_activity on by default and downloads Excel', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderDialog({ filters: { job: 'job_1' }, ordering: 'ai_match', onClose })

    expect(await screen.findByText('3')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('9')).toBeInTheDocument()
    expect(api.previewInterviewReport).toHaveBeenCalledWith({
      job: 'job_1',
      ordering: 'ai_match',
      only_with_activity: true,
      include_private_notes: true,
      include_cancelled_rounds: true,
    })

    await user.click(screen.getByRole('checkbox', { name: /Kèm ghi chú riêng/i }))
    await waitFor(() => expect(api.previewInterviewReport).toHaveBeenLastCalledWith(
      expect.objectContaining({ include_private_notes: false }),
    ))

    await user.click(screen.getByRole('button', { name: /Tải Excel/i }))
    await waitFor(() => expect(api.exportInterviewReportXlsx).toHaveBeenCalledWith(
      expect.objectContaining({ job: 'job_1', include_private_notes: false }),
    ))
    expect(api.triggerBlobDownload).toHaveBeenCalledWith(
      expect.any(Blob),
      'bao-cao-phong-van-3-ung-vien.xlsx',
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('exports explicitly selected candidates as PDF without only_with_activity toggle', async () => {
    const user = userEvent.setup()
    renderDialog({ publicIds: ['app_1', 'app_2'] })

    expect(await screen.findByText('2 ứng viên đã chọn trong danh sách.')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /Chỉ gồm hồ sơ đã có phỏng vấn/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tải PDF/i }))
    await waitFor(() => expect(api.exportInterviewReportPdf).toHaveBeenCalledWith({
      public_ids: ['app_1', 'app_2'],
      include_private_notes: true,
      include_cancelled_rounds: true,
    }))
    expect(api.triggerBlobDownload).toHaveBeenCalledWith(
      expect.any(Blob),
      'bao-cao-phong-van-3-ung-vien.pdf',
    )
  })

  it('disables download buttons when no applications match', async () => {
    api.previewInterviewReport.mockResolvedValueOnce({
      applications_count: 0,
      total_matched: 0,
      interviews_count: 0,
      reviews_count: 0,
      truncated: false,
      limit: 100,
    })
    renderDialog()

    expect(await screen.findByText('Không có hồ sơ nào phù hợp để xuất báo cáo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tải Excel/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Tải PDF/i })).toBeDisabled()
  })

  it('sends date_from, date_to and date_field when initialDateRange is provided and switches date mode', async () => {
    const user = userEvent.setup()
    renderDialog({ initialDateRange: { from: '2026-12-01', to: '2026-12-15' } })

    expect(await screen.findByText('Lọc ứng viên có lịch phỏng vấn diễn ra trong khoảng ngày này.')).toBeInTheDocument()
    expect(api.previewInterviewReport).toHaveBeenCalledWith(
      expect.objectContaining({
        date_from: '2026-12-01',
        date_to: '2026-12-15',
        date_field: 'interview',
      }),
    )

    await user.click(screen.getByRole('button', { name: 'Theo ngày nộp hồ sơ' }))
    expect(await screen.findByText('Lọc ứng viên nộp hồ sơ trong khoảng ngày này.')).toBeInTheDocument()
    await waitFor(() => expect(api.previewInterviewReport).toHaveBeenLastCalledWith(
      expect.objectContaining({
        date_from: '2026-12-01',
        date_to: '2026-12-15',
        date_field: 'applied',
      }),
    ))
  })
})

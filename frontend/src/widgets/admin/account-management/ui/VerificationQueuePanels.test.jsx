import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import VerificationQueuePanel from './VerificationQueuePanel'

const apiMocks = vi.hoisted(() => ({
  getAdminEmployerVerifications: vi.fn(),
  getAdminEmployerVerificationSummary: vi.fn(),
}))

vi.mock('@/entities/company/admin-employer-verification', () => ({
  adminEmployerVerificationKeys: {
    all: ['admin-employer-verifications'],
    summary: ['admin-employer-verifications', 'summary'],
    list: (params) => ['admin-employer-verifications', 'list', params],
  },
  getAdminEmployerVerifications: apiMocks.getAdminEmployerVerifications,
  getAdminEmployerVerificationSummary: apiMocks.getAdminEmployerVerificationSummary,
  VERIFICATION_CHECK_LABELS: {
    business_documents_approved: 'Giấy tờ doanh nghiệp đã được duyệt',
  },
  verificationStatusMeta: (status) => ({
    draft: { color: 'default', label: 'Chưa nộp' },
    pending: { color: 'gold', label: 'Chờ duyệt' },
    in_review: { color: 'blue', label: 'Đang xử lý' },
    changes_requested: { color: 'orange', label: 'Cần bổ sung' },
    approved: { color: 'green', label: 'Đã xác thực' },
    rejected: { color: 'red', label: 'Bị từ chối' },
  }[status] || { color: 'default', label: status }),
}))

function renderPanel(initialEntry = '/quan-tri/nha-tuyen-dung?tab=verification') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App><VerificationQueuePanel /></App>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('VerificationQueuePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.getAdminEmployerVerificationSummary.mockResolvedValue({
      pending: 4,
      overdue: 1,
      changes_requested: 2,
      approved: 9,
      rejected: 1,
      revoked: 0,
      expired: 0,
    })
  })

  it('renders status tiles, overdue banner, and queries actionable cases by default', async () => {
    apiMocks.getAdminEmployerVerifications.mockResolvedValue({ count: 0, results: [] })

    renderPanel()

    expect(screen.getByRole('group', { name: 'Tổng quan hàng chờ xác thực NTD' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Trạng thái xác thực NTD' })).toBeInTheDocument()
    expect(await screen.findByText('Có 1 hồ sơ xác thực quá hạn xử lý')).toBeVisible()

    await waitFor(() => expect(apiMocks.getAdminEmployerVerifications).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'actionable', ordering: '-submitted_at' }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    ))
  })

  it('renders pending resubmitted documents, company alerts, and review link cleanly', async () => {
    apiMocks.getAdminEmployerVerifications.mockResolvedValue({
      count: 1,
      results: [{
        public_id: 'evc_mixed',
        user_public_id: 'usr_employer',
        full_name: 'Nhà tuyển dụng',
        email: 'employer@example.com',
        company: {
          name: 'Công ty kiểm thử',
          tax_code: '0101234567',
          duplicate_tax_code_company_count: 2,
        },
        status: 'rejected',
        revision: 2,
        resubmission_locked: false,
        pending_document_count: 1,
        current_document_count: 2,
        missing_steps: ['business_documents_approved'],
        phone_verified: true,
        submitted_at: '2026-07-28T14:54:15Z',
      }],
    })

    renderPanel()

    const row = await screen.findByTestId('admin-verification-row-evc_mixed')
    expect(within(row).getByText('1 file chờ duyệt')).toBeVisible()
    expect(within(row).getByText('Bị từ chối')).toBeVisible()
    expect(within(row).getByText('Trùng MST (2)')).toBeVisible()
    expect(within(row).getByText('1 bước còn thiếu')).toBeVisible()
    expect(within(row).getByRole('link', { name: 'Thẩm định' })).toHaveAttribute(
      'href',
      '/quan-tri/nha-tuyen-dung/usr_employer?tab=verification',
    )
  })

  it('filters to overdue cases from the summary tile', async () => {
    apiMocks.getAdminEmployerVerifications.mockResolvedValue({ count: 0, results: [] })

    renderPanel()

    const overdueTile = (await screen.findByText('Quá hạn (> 72 giờ)')).closest('button')
    fireEvent.click(overdueTile)

    await waitFor(() => expect(apiMocks.getAdminEmployerVerifications).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'actionable',
        age: 'over_72h',
        ordering: 'submitted_at',
      }),
      expect.anything(),
    ))
  })
})

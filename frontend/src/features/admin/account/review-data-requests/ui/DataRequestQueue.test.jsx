import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withQueryClient } from '@/test/render-with-query-client'
import DataRequestQueue from './DataRequestQueue'

const mocks = vi.hoisted(() => ({
  getAdminDataRequests: vi.fn(),
  getAdminDataRequestSummary: vi.fn(),
  getAdminDataRequestDetail: vi.fn(),
  completeAdminDataRequest: vi.fn(),
  rejectAdminDataRequest: vi.fn(),
}))

vi.mock('@/entities/account/data-request', async (importOriginal) => ({
  ...(await importOriginal()),
  getAdminDataRequests: mocks.getAdminDataRequests,
  getAdminDataRequestSummary: mocks.getAdminDataRequestSummary,
  getAdminDataRequestDetail: mocks.getAdminDataRequestDetail,
  completeAdminDataRequest: mocks.completeAdminDataRequest,
  rejectAdminDataRequest: mocks.rejectAdminDataRequest,
}))
vi.mock('@/shared/lib/toast', () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }))

const ROW_CANDIDATE = {
  public_id: 'dsr_1',
  kind: 'erasure',
  kind_label: 'Xóa tài khoản',
  status: 'pending',
  status_label: 'Chờ xử lý',
  note: 'Không dùng nữa',
  resolution_note: '',
  created_at: '2026-11-24T01:00:00Z',
  updated_at: '2026-11-24T01:00:00Z',
  sla_deadline_at: '2026-11-27T01:00:00Z',
  handled_at: null,
  export_available_until: null,
  account: {
    public_id: '10000001',
    email: 'ungvien@example.com',
    full_name: 'Nguyễn Văn A',
    phone: '0901234567',
    role: 'candidate',
    status: 'active',
    email_verified: true,
    is_deleted: false,
    deleted_at: null,
    date_joined: '2026-10-01T00:00:00Z',
    last_login: '2026-11-23T08:00:00Z',
  },
  handled_by_email: null,
  handled_by_name: null,
  handled_by_public_id: null,
}

const ROW_EMPLOYER = {
  public_id: 'dsr_2',
  kind: 'erasure',
  kind_label: 'Xóa tài khoản',
  status: 'pending',
  status_label: 'Chờ xử lý',
  note: 'Đổi tài khoản khác',
  resolution_note: '',
  created_at: '2026-11-29T01:00:00Z',
  updated_at: '2026-11-29T01:00:00Z',
  sla_deadline_at: '2026-12-02T01:00:00Z',
  handled_at: null,
  export_available_until: null,
  account: {
    public_id: '20000002',
    email: 'owner@company.example',
    full_name: 'Trần B',
    phone: '0907654321',
    role: 'employer',
    status: 'active',
    email_verified: true,
    is_deleted: false,
    deleted_at: null,
    date_joined: '2026-10-05T00:00:00Z',
    last_login: '2026-11-28T08:00:00Z',
  },
  handled_by_email: null,
  handled_by_name: null,
  handled_by_public_id: null,
}

const DETAIL_CANDIDATE = {
  ...ROW_CANDIDATE,
  account_detail: {
    ...ROW_CANDIDATE.account,
    preferred_language: 'vi',
    active_session_count: 2,
    oauth_providers: ['google'],
  },
  footprint: {
    has_profile: true,
    cv_count: 3,
    application_count: 4,
    saved_job_count: 5,
    followed_company_count: 2,
    conversation_count: 1,
    message_count: 8,
    active_session_count: 2,
  },
  blockers: [],
  other_requests: [],
  audit_events: [],
}

const DETAIL_EMPLOYER_BLOCKED = {
  ...ROW_EMPLOYER,
  account_detail: {
    ...ROW_EMPLOYER.account,
    preferred_language: 'vi',
    active_session_count: 1,
    oauth_providers: [],
  },
  footprint: {
    company_public_id: 'co_123',
    company_name: 'Công ty Beta',
    company_role: 'owner',
    company_role_label: 'Quản lý công ty',
    company_member_count: 3,
    jobs_posted_count: 5,
    message_count: 2,
    active_session_count: 1,
    company_owner_transfer_required: true,
  },
  blockers: ['Tài khoản đang giữ quyền quản lý công ty có thành viên khác.'],
  other_requests: [],
  audit_events: [],
}

const SUMMARY = {
  total: 6,
  pending: 2,
  overdue: 1,
  due_soon: 1,
  completed: 2,
  rejected: 1,
  cancelled: 1,
  pending_erasure: 2,
  pending_export: 0,
  export_active: 1,
  oldest_pending_at: '2026-11-24T01:00:00Z',
  sla_hours: 72,
  due_soon_hours: 48,
}

function renderQueue(initialEntry = '/quan-tri/bao-mat/yeu-cau-du-lieu') {
  return render(withQueryClient(
    <MemoryRouter initialEntries={[initialEntry]}>
      <DataRequestQueue />
    </MemoryRouter>,
  ))
}

const lastListParams = () => mocks.getAdminDataRequests.mock.lastCall[0]

describe('DataRequestQueue', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getAdminDataRequests.mockResolvedValue({ count: 2, results: [ROW_CANDIDATE, ROW_EMPLOYER] })
    mocks.getAdminDataRequestSummary.mockResolvedValue(SUMMARY)
    mocks.getAdminDataRequestDetail.mockImplementation(async (publicId) => (
      publicId === 'dsr_2' ? DETAIL_EMPLOYER_BLOCKED : DETAIL_CANDIDATE
    ))
    mocks.completeAdminDataRequest.mockResolvedValue({})
    mocks.rejectAdminDataRequest.mockResolvedValue({})
  })

  it('loads summary tiles, overdue alert, and completes erasure after ActionDialog confirmation', async () => {
    renderQueue()
    const row = await screen.findByTestId('admin-privacy-row-dsr_1')
    expect(mocks.getAdminDataRequests.mock.calls[0][0]).toEqual({ status: 'pending', page: 1 })
    expect(row.textContent).toContain('ungvien@example.com')
    expect(screen.getByText('Có 1 yêu cầu đã quá hạn xử lý nội bộ 72 giờ')).toBeInTheDocument()

    fireEvent.click(within(row).getByRole('button', { name: 'Hoàn tất' }))
    const dialog = await screen.findByRole('dialog', { name: 'Xác nhận xóa & ẩn danh hóa tài khoản' })
    await waitFor(() => expect(dialog.textContent).toContain('CV thư viện xóa vĩnh viễn'))
    expect(mocks.getAdminDataRequestDetail).toHaveBeenCalledWith('dsr_1', expect.any(Object))
    expect(mocks.completeAdminDataRequest).not.toHaveBeenCalled()

    const preset = 'Đã xác minh danh tính và ẩn danh hóa tài khoản theo Luật Bảo vệ dữ liệu cá nhân 2025.'
    fireEvent.click(within(dialog).getByRole('button', { name: preset }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' }))
    await waitFor(() => expect(mocks.completeAdminDataRequest).toHaveBeenCalledWith('dsr_1', preset))
  })

  it('requires a reason before rejecting and allows quick preset selection', async () => {
    renderQueue()
    const row = await screen.findByTestId('admin-privacy-row-dsr_1')
    fireEvent.click(within(row).getByRole('button', { name: 'Từ chối' }))

    const dialog = await screen.findByRole('dialog', { name: 'Từ chối yêu cầu dữ liệu cá nhân' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Từ chối yêu cầu' }))
    await waitFor(() => expect(dialog.textContent).toContain('Nhập lý do gửi người dùng.'))
    expect(mocks.rejectAdminDataRequest).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Chưa xác minh được tính hợp lệ của yêu cầu.' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Từ chối yêu cầu' }))
    await waitFor(() => expect(mocks.rejectAdminDataRequest).toHaveBeenCalledWith(
      'dsr_1',
      'Chưa xác minh được tính hợp lệ của yêu cầu.',
    ))
  })

  it('opens the detail sheet with footprint, blocks company owner erasure, and supports stepping', async () => {
    renderQueue()
    const row = await screen.findByTestId('admin-privacy-row-dsr_1')
    // Yêu cầu chờ: hai quyết định trên dòng, "Chi tiết" trong menu ⋯.
    await userEvent.click(within(row).getByRole('button', { name: 'Thao tác khác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Chi tiết' }))

    const sheet = await screen.findByRole('dialog', { name: /Chi tiết yêu cầu dữ liệu cá nhân/ })
    await waitFor(() => expect(sheet.textContent).toContain('CV trong thư viện'))
    expect(sheet.textContent).toContain('Không dùng nữa')
    expect(sheet.textContent).toContain('google')
    expect(within(sheet).getByRole('link', { name: 'Mở hồ sơ tài khoản' })).toHaveAttribute('href', '/quan-tri/tai-khoan/10000001')

    fireEvent.click(within(sheet).getByRole('button', { name: 'Yêu cầu tiếp theo' }))
    await waitFor(() => expect(sheet.textContent).toContain('Công ty Beta'))
    expect(mocks.getAdminDataRequestDetail).toHaveBeenCalledWith('dsr_2', expect.any(Object))
    expect(sheet.textContent).toContain('Tài khoản đang giữ quyền quản lý công ty có thành viên khác.')
    expect(within(sheet).getByRole('button', { name: 'Hoàn tất' })).toBeDisabled()
  })

  it('sorts every data column on the server, filters by tile and searches with debounce', async () => {
    renderQueue()
    await screen.findByTestId('admin-privacy-row-dsr_1')

    for (const [name, field] of [
      ['Chủ thể & Mã yêu cầu', 'account_email'],
      ['Loại & Ghi chú', 'kind'],
      ['Gửi lúc & Hạn 72h', 'created_at'],
      ['Trạng thái', 'status'],
    ]) {
      const header = screen.getByRole('columnheader', { name })
      expect(header).toHaveAttribute('aria-sort', 'none')
      fireEvent.click(within(header).getByRole('button'))
      await waitFor(() => expect(lastListParams()).toEqual({ status: 'pending', ordering: field, page: 1 }))
      expect(header).toHaveAttribute('aria-sort', 'ascending')
      fireEvent.click(within(header).getByRole('button'))
      await waitFor(() => expect(lastListParams()).toEqual({ status: 'pending', ordering: `-${field}`, page: 1 }))
      expect(header).toHaveAttribute('aria-sort', 'descending')
      fireEvent.click(within(header).getByRole('button'))
      await waitFor(() => expect(lastListParams()).toEqual({ status: 'pending', page: 1 }))
    }

    const tiles = screen.getByRole('group', { name: 'Thống kê hàng chờ yêu cầu dữ liệu cá nhân' })
    fireEvent.click(within(tiles).getByRole('button', { name: /Quá hạn 72 giờ/ }))
    await waitFor(() => expect(lastListParams()).toEqual({ status: 'pending', sla: 'overdue', page: 1 }))
    expect(within(tiles).getByRole('button', { name: /Quá hạn 72 giờ/ })).toHaveAttribute('aria-pressed', 'true')

    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm yêu cầu dữ liệu cá nhân' }), { target: { value: 'minh khoi' } })
    await waitFor(() => expect(lastListParams()).toEqual({ status: 'pending', sla: 'overdue', q: 'minh khoi', page: 1 }))
  })

  it('filters by status from the toolbar select', async () => {
    renderQueue()
    await screen.findByTestId('admin-privacy-row-dsr_1')

    await userEvent.click(screen.getByRole('combobox', { name: 'Lọc trạng thái yêu cầu' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Đã xử lý' }))
    await waitFor(() => expect(lastListParams()).toEqual({ status: 'completed', page: 1 }))

    fireEvent.click(screen.getByRole('button', { name: /Người dùng đã hủy/ }))
    await waitFor(() => expect(lastListParams()).toEqual({ status: 'cancelled', page: 1 }))
  })
})

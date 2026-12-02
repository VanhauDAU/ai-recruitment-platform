import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from 'antd'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getButtonByText } from '@/test/antd-queries'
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
vi.mock('@/shared/lib/toast', () => ({ message: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }))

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

function renderQueue(initialEntry = '/quan-tri/yeu-cau-du-lieu-ca-nhan') {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  })
  return render(
    <App>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <DataRequestQueue />
        </MemoryRouter>
      </QueryClientProvider>
    </App>,
  )
}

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

  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads summary tiles, overdue banner, and completes erasure after ActionDialog confirmation', async () => {
    renderQueue()
    const row = await screen.findByTestId('admin-privacy-row-dsr_1')
    expect(mocks.getAdminDataRequests.mock.calls[0][0]).toEqual({ status: 'pending', page: 1 })
    expect(row.textContent).toContain('ungvien@example.com')
    expect(screen.getByText('Có 1 yêu cầu đã quá hạn xử lý nội bộ 72 giờ')).toBeInTheDocument()

    fireEvent.click(row.querySelector('button[aria-label="Hoàn tất"]'))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(mocks.getAdminDataRequestDetail).toHaveBeenCalledWith('dsr_1', expect.any(Object)))
    expect(dialog.textContent).toContain('CV thư viện xóa vĩnh viễn')
    expect(mocks.completeAdminDataRequest).not.toHaveBeenCalled()

    const presetBtn = within(dialog).getByText('Đã xác minh danh tính và ẩn danh hóa tài khoản theo Luật Bảo vệ dữ liệu cá nhân 2025.')
    fireEvent.click(presetBtn)
    fireEvent.click(getButtonByText(dialog, 'Xác nhận xóa tài khoản'))
    await waitFor(() => expect(mocks.completeAdminDataRequest).toHaveBeenCalledWith(
      'dsr_1',
      'Đã xác minh danh tính và ẩn danh hóa tài khoản theo Luật Bảo vệ dữ liệu cá nhân 2025.',
    ))
  })

  it('requires a reason before rejecting and allows quick preset selection', async () => {
    renderQueue()
    const row = await screen.findByTestId('admin-privacy-row-dsr_1')
    fireEvent.click(row.querySelector('button[aria-label="Từ chối"]'))

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(getButtonByText(dialog, 'Từ chối yêu cầu'))
    await waitFor(() => expect(dialog.textContent).toContain('Nhập lý do gửi người dùng.'))
    expect(mocks.rejectAdminDataRequest).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByText('Chưa xác minh được tính hợp lệ của yêu cầu.'))
    fireEvent.click(getButtonByText(dialog, 'Từ chối yêu cầu'))
    await waitFor(() => expect(mocks.rejectAdminDataRequest).toHaveBeenCalledWith(
      'dsr_1',
      'Chưa xác minh được tính hợp lệ của yêu cầu.',
    ))
  })

  it('opens the detail drawer with footprint, blocks company owner erasure, and supports stepping', async () => {
    renderQueue()
    const row1 = await screen.findByTestId('admin-privacy-row-dsr_1')
    fireEvent.click(getButtonByText(row1, 'Chi tiết'))

    const drawer = await screen.findByRole('dialog')
    await waitFor(() => expect(drawer.textContent).toContain('CV trong thư viện'))
    expect(drawer.textContent).toContain('Không dùng nữa')
    expect(drawer.textContent).toContain('google')

    fireEvent.click(drawer.querySelector('button[aria-label="Yêu cầu tiếp theo"]'))
    await waitFor(() => expect(mocks.getAdminDataRequestDetail).toHaveBeenCalledWith('dsr_2', expect.any(Object)))
    await waitFor(() => expect(drawer.textContent).toContain('Công ty Beta'))
    expect(drawer.textContent).toContain('Tài khoản đang giữ quyền quản lý công ty có thành viên khác.')
    expect(getButtonByText(drawer, 'Hoàn tất')).toBeDisabled()
  })

  it('supports server-side column sorting, tile filtering, and debounced search', async () => {
    renderQueue()
    await screen.findByTestId('admin-privacy-row-dsr_1')

    // Column sort ascending -> descending -> reset to default
    const kindSortBtn = getButtonByText(document.querySelector('.wt-head'), 'Loại & Ghi chú')
    fireEvent.click(kindSortBtn)
    await waitFor(() => expect(mocks.getAdminDataRequests).toHaveBeenLastCalledWith(
      { status: 'pending', ordering: 'kind', page: 1 },
      expect.any(Object),
    ))
    fireEvent.click(kindSortBtn)
    await waitFor(() => expect(mocks.getAdminDataRequests).toHaveBeenLastCalledWith(
      { status: 'pending', ordering: '-kind', page: 1 },
      expect.any(Object),
    ))
    fireEvent.click(kindSortBtn)
    await waitFor(() => expect(mocks.getAdminDataRequests).toHaveBeenLastCalledWith(
      { status: 'pending', page: 1 },
      expect.any(Object),
    ))

    // Tile filter: Overdue 72h
    fireEvent.click(getButtonByText(document.querySelector('.drq-tiles'), 'Quá hạn 72 giờ'))
    await waitFor(() => expect(mocks.getAdminDataRequests).toHaveBeenLastCalledWith(
      { status: 'pending', sla: 'overdue', page: 1 },
      expect.any(Object),
    ))

    // Search debounce
    vi.useFakeTimers()
    const searchInput = document.querySelector('input[type="search"]')
    fireEvent.change(searchInput, { target: { value: 'minh khoi' } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(450)
    })
    vi.useRealTimers()
    await waitFor(() => expect(mocks.getAdminDataRequests).toHaveBeenLastCalledWith(
      { status: 'pending', sla: 'overdue', q: 'minh khoi', page: 1 },
      expect.any(Object),
    ))
  })
})

import { expect, test } from '@playwright/test'
import { API_ROUTE, chooseSelectOption } from './helpers'

const adminUser = {
  public_id: 'usr_root',
  email: 'root@example.com',
  full_name: 'System Admin',
  role: 'admin',
  status: 'active',
  admin_access: { is_superuser: true },
}

const REQUEST_CANDIDATE = {
  public_id: 'dsr_cand_1',
  kind: 'erasure',
  kind_label: 'Xóa tài khoản',
  status: 'pending',
  status_label: 'Chờ xử lý',
  note: 'Không còn nhu cầu tìm việc trên ProCV',
  resolution_note: '',
  created_at: '2026-11-25T02:00:00Z',
  updated_at: '2026-11-25T02:00:00Z',
  sla_deadline_at: '2026-11-28T02:00:00Z',
  handled_at: null,
  export_available_until: null,
  account: {
    public_id: '10000088',
    email: 'candidate-dsr@example.com',
    full_name: 'Nguyễn Minh An',
    phone: '0901234567',
    role: 'candidate',
    status: 'active',
    email_verified: true,
    is_deleted: false,
    deleted_at: null,
    date_joined: '2026-08-15T08:00:00Z',
    last_login: '2026-11-24T09:00:00Z',
  },
  handled_by_email: null,
  handled_by_name: null,
  handled_by_public_id: null,
}

const REQUEST_EXPORT = {
  public_id: 'dsr_emp_2',
  kind: 'export',
  kind_label: 'Xuất dữ liệu',
  status: 'completed',
  status_label: 'Đã xử lý',
  note: 'Cần bản sao dữ liệu lưu trữ',
  resolution_note: 'Đã duyệt xuất dữ liệu trong 7 ngày.',
  created_at: '2026-11-28T08:00:00Z',
  updated_at: '2026-11-28T10:00:00Z',
  sla_deadline_at: '2026-12-01T08:00:00Z',
  handled_at: '2026-11-28T10:00:00Z',
  export_available_until: '2026-12-05T10:00:00Z',
  account: {
    public_id: '20000099',
    email: 'hr-dsr@company.example',
    full_name: 'Lê Thu Hà',
    phone: '0908889999',
    role: 'employer',
    status: 'active',
    email_verified: true,
    is_deleted: false,
    deleted_at: null,
    date_joined: '2026-07-10T08:00:00Z',
    last_login: '2026-11-28T09:30:00Z',
  },
  handled_by_email: 'root@example.com',
  handled_by_name: 'System Admin',
  handled_by_public_id: 'usr_root',
}

test('admin privacy data requests: tiles, filters, detail drawer, and decision workflow are responsive', { tag: '@responsive' }, async ({ page }) => {
  let requests = [REQUEST_CANDIDATE, REQUEST_EXPORT]
  const listCalls = []

  await page.route(API_ROUTE, async (route) => {
    const requestUrl = new URL(route.request().url())
    const path = requestUrl.pathname
    const method = route.request().method()

    if (path === '/api/auth/refresh/') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ access: 'e2e-access' }) })
    }
    if (path === '/api/auth/me/') {
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(adminUser) })
    }
    if (path === '/api/public/privacy/consent/') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ consent: { necessary: true, preferences: false, analytics: false, marketing: false } }),
      })
    }
    if (path === '/api/admin/dashboard/queues/') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          queues: [{
            key: 'privacy_requests',
            count: requests.filter((item) => item.status === 'pending').length,
            overdue: 1,
            oldest_at: REQUEST_CANDIDATE.created_at,
            sla_hours: 48,
          }],
        }),
      })
    }
    if (path === '/api/admin/privacy/requests/summary/') {
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          total: requests.length,
          pending: requests.filter((item) => item.status === 'pending').length,
          overdue: requests.some((item) => item.public_id === 'dsr_cand_1' && item.status === 'pending') ? 1 : 0,
          due_soon: 0,
          completed: requests.filter((item) => item.status === 'completed').length,
          rejected: requests.filter((item) => item.status === 'rejected').length,
          cancelled: 0,
          pending_erasure: requests.filter((item) => item.status === 'pending' && item.kind === 'erasure').length,
          pending_export: 0,
          export_active: 1,
          oldest_pending_at: REQUEST_CANDIDATE.created_at,
          sla_hours: 72,
          due_soon_hours: 48,
        }),
      })
    }
    if (path === '/api/admin/privacy/requests/') {
      listCalls.push(Object.fromEntries(requestUrl.searchParams.entries()))
      const status = requestUrl.searchParams.get('status')
      const filtered = status ? requests.filter((item) => item.status === status) : requests
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ count: filtered.length, next: null, previous: null, results: filtered }),
      })
    }
    if (path === '/api/admin/privacy/requests/dsr_cand_1/') {
      const current = requests.find((item) => item.public_id === 'dsr_cand_1')
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          ...current,
          account_detail: {
            ...current.account,
            preferred_language: 'vi',
            active_session_count: 2,
            oauth_providers: ['google'],
          },
          footprint: {
            has_profile: true,
            cv_count: 2,
            application_count: 3,
            saved_job_count: 4,
            followed_company_count: 1,
            conversation_count: 1,
            message_count: 6,
            active_session_count: 2,
          },
          blockers: [],
          other_requests: [],
          audit_events: current.status === 'rejected'
            ? [{
                public_id: 'alog_1',
                action: 'privacy_request_rejected',
                actor_email: 'root@example.com',
                actor_name: 'System Admin',
                actor_public_id: 'usr_root',
                payload: {},
                created_at: '2026-11-29T08:00:00Z',
              }]
            : [],
        }),
      })
    }
    if (path === '/api/admin/privacy/requests/dsr_cand_1/reject/' && method === 'POST') {
      const payload = route.request().postDataJSON()
      requests = requests.map((item) => (
        item.public_id === 'dsr_cand_1'
          ? {
              ...item,
              status: 'rejected',
              status_label: 'Từ chối',
              resolution_note: payload.note,
              handled_by_email: 'root@example.com',
              handled_at: '2026-11-29T08:00:00Z',
            }
          : item
      ))
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(requests[0]) })
    }
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })

  await page.goto('/quan-tri/yeu-cau-du-lieu-ca-nhan')

  await expect(page.getByTestId('admin-privacy-row-dsr_cand_1')).toBeVisible()
  await expect(page.getByText('Nguyễn Minh An')).toBeVisible()
  await expect(page.getByText('Có 1 yêu cầu đã quá hạn xử lý nội bộ 72 giờ')).toBeVisible()

  // Kiểm tra không tràn ngang trên mọi viewport (desktop / tablet / mobile)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(overflow).toBe(false)

  // Mở drawer xem chi tiết và kiểm tra thông tin chủ thể + footprint. Yêu cầu chờ: hai quyết
  // định hiện trên dòng, "Chi tiết" nằm trong menu ⋯.
  await page.getByTestId('admin-privacy-row-dsr_cand_1').getByRole('button', { name: 'Thao tác khác' }).click()
  await page.getByRole('menuitem', { name: 'Chi tiết' }).click()
  const drawer = page.getByRole('dialog', { name: /Chi tiết yêu cầu dữ liệu cá nhân/ })
  await expect(drawer).toBeVisible()
  await expect(drawer.getByText('Phạm vi dữ liệu & Tác động thực thi')).toBeVisible()
  await expect(drawer.getByText('Không còn nhu cầu tìm việc trên ProCV')).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Mở hồ sơ tài khoản' })).toHaveAttribute(
    'href',
    '/quan-tri/tai-khoan/10000088',
  )

  // Từ chối yêu cầu ngay từ drawer thông qua ActionDialog
  await drawer.getByRole('button', { name: 'Từ chối' }).click()
  const dialog = page.getByRole('dialog', { name: 'Từ chối yêu cầu dữ liệu cá nhân' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /Tài khoản đang có giao dịch/ }).click()
  await dialog.getByRole('button', { name: 'Từ chối yêu cầu' }).click()
  await expect(dialog).toBeHidden()

  // Đóng drawer và lọc sang tab Đã xử lý qua select trạng thái
  await drawer.getByRole('button', { name: 'Đóng' }).click()
  await expect(drawer).toBeHidden()
  await chooseSelectOption(page, page.getByRole('combobox', { name: 'Lọc trạng thái yêu cầu' }), 'Đã xử lý')
  await expect(page.getByTestId('admin-privacy-row-dsr_emp_2')).toBeVisible()
  await expect(page.getByText('Lê Thu Hà')).toBeVisible()
  expect(listCalls.some((item) => item.status === 'completed')).toBe(true)
})

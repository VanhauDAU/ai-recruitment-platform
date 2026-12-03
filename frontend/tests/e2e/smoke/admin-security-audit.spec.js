import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

const superuser = {
  public_id: 'usr_root',
  email: 'root@example.com',
  full_name: 'System Admin',
  role: 'admin',
  status: 'active',
  admin_access: { is_superuser: true },
}

const AUDIT_ROW = {
  public_id: 'alog_1',
  action: 'site_setting_update',
  source: 'api',
  actor_email: 'staff@example.com',
  actor_public_id: '10000001',
  actor_identifier: 'staff@example.com',
  target_type: 'site_setting',
  target_public_id: 'maintenance_mode',
  payload: { before: false, after: true },
  ip: '203.0.113.7',
  user_agent: 'Mozilla/5.0 (Macintosh) Chrome/131',
  created_at: '2026-12-02T03:00:00Z',
}

const EVENT_ROW = {
  id: 7,
  kind: 'login_failed',
  severity: 'low',
  portal: 'employer',
  user_public_id: '',
  user_email: '',
  ip: '198.51.100.2',
  country: 'VN',
  user_agent: 'curl/8.0',
  session_id: null,
  metadata: { reason: 'bad_password' },
  created_at: '2026-12-02T04:00:00Z',
}

test('admin security audit log: sidebar group, filters, detail sheet and security events', { tag: '@responsive' }, async ({ page }) => {
  const auditCalls = []
  const eventCalls = []

  await page.route(API_ROUTE, async (route) => {
    const url = new URL(route.request().url())
    const json = (body) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (url.pathname === '/api/auth/me/') return json(superuser)
    if (url.pathname === '/api/admin/dashboard/queues/') return json({ queues: [] })
    if (url.pathname === '/api/admin/audit-logs/') {
      auditCalls.push(Object.fromEntries(url.searchParams.entries()))
      return json({ count: 1, next: null, previous: null, results: [AUDIT_ROW] })
    }
    if (url.pathname === '/api/admin/security/events/') {
      eventCalls.push(Object.fromEntries(url.searchParams.entries()))
      return json({ count: 1, next: null, previous: null, results: [EVENT_ROW] })
    }
    return json({})
  })

  await page.goto('/quan-tri/bao-mat/nhat-ky')

  await expect(page.getByTestId('workspace-content').getByRole('heading', { level: 2, name: 'Nhật ký kiểm toán' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Mục bảo mật & dữ liệu' }).getByRole('link', { name: 'Nhật ký kiểm toán' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByText('203.0.113.7').first()).toBeVisible()
  expect(auditCalls[0]).toMatchObject({ scope: 'all' })

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  )
  expect(overflow).toBe(false)

  await page.getByText('staff@example.com').first().click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText('"after": true')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()

  await page.getByRole('tab', { name: 'Sự kiện bảo mật' }).click()
  await expect(page.getByText('Sai mật khẩu')).toBeVisible()
  await expect(page.getByText('198.51.100.2 · VN')).toBeVisible()
  expect(eventCalls.length).toBeGreaterThan(0)
})

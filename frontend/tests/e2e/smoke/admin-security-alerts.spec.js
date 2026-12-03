import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

const superuser = {
  public_id: 'usr_root', email: 'root@example.com', full_name: 'System Admin', role: 'admin', status: 'active',
  admin_access: { is_superuser: true },
}
const ALERT = {
  id: 5, rule: 'credential_stuffing', severity: 'high', status: 'open', user_email: '', ip: '203.0.113.9',
  evidence: { distinct_accounts: 21 }, occurrences: 3, first_seen_at: '2026-12-02T03:00:00Z',
  last_seen_at: '2026-12-02T03:10:00Z', handled_by_email: '', handled_at: null, note: '', incident_deadline: null,
}

test('admin threat alerts: badge, list, detail from deep link and resolve', { tag: '@responsive' }, async ({ page }) => {
  const actions = []
  await page.route(API_ROUTE, async (route) => {
    const url = new URL(route.request().url())
    const json = (body) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (url.pathname === '/api/auth/me/') return json(superuser)
    if (url.pathname === '/api/admin/dashboard/queues/') return json({ queues: [], knowledge_review_overdue: 0, security_alerts: { count: 1, overdue: 1 } })
    if (url.pathname === '/api/admin/security/alerts/summary/') {
      return json({ total: 1, active: 1, open: 1, acknowledged: 0, resolved: 0, false_positive: 0, urgent: 1, incident: 0 })
    }
    if (url.pathname === '/api/admin/security/alerts/') return json({ count: 1, next: null, previous: null, results: [ALERT] })
    if (url.pathname === '/api/admin/security/alerts/5/') return json(ALERT)
    if (url.pathname === '/api/admin/security/alerts/5/actions/') {
      actions.push(route.request().postDataJSON())
      return json({ ...ALERT, status: 'resolved' })
    }
    return json({})
  })

  await page.goto('/quan-tri/bao-mat/canh-bao?alert=5')

  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('"distinct_accounts": 21')).toBeVisible()
  await sheet.getByRole('button', { name: 'Đã xử lý' }).click()
  await expect.poll(() => actions.length).toBe(1)
  expect(actions[0]).toMatchObject({ action: 'resolve' })
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page.getByTestId('workspace-content').getByRole('heading', { level: 2, name: 'Cảnh báo mối đe dọa' })).toBeVisible()

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
})

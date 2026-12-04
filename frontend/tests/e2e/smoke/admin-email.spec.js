import { expect, test } from '@playwright/test'
import { API_ROUTE } from './helpers'

const superuser = {
  public_id: 'usr_root', email: 'root@example.com', full_name: 'System Admin', role: 'admin', status: 'active',
  admin_access: { is_superuser: true },
}
const OVERVIEW = {
  budget: 100,
  sent_24h: 64,
  last_24h: { sent: 64, skipped: 2, deferred: 5, failed: 1 },
  limits: { transactional: 90, bulk: 60 },
  provider_paused: false,
  days: [{ date: '2026-12-04', sent: 64, skipped: 2, deferred: 5, failed: 1 }],
  kinds: [{ kind: 'job_digest', label: 'Gợi ý việc làm', priority: 'bulk', total: 69, sent: 64, deferred: 5, skipped: 0, failed: 0 }],
  recent_problems: [
    { id: 1, kind: 'job_digest', label: 'Gợi ý việc làm', priority: 'bulk', status: 'deferred', recipient_domain: 'gmail.com', error: 'daily_budget', created_at: '2026-12-04T11:00:00Z' },
  ],
}

test('admin email page: 24-hour budget, problems and link to email settings', { tag: '@responsive' }, async ({ page }) => {
  await page.route(API_ROUTE, async (route) => {
    const url = new URL(route.request().url())
    const json = (body) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (url.pathname === '/api/auth/me/') return json(superuser)
    if (url.pathname === '/api/admin/dashboard/queues/') return json({ queues: [], knowledge_review_overdue: 0 })
    if (url.pathname === '/api/admin/site/email-deliveries/overview/') return json(OVERVIEW)
    return json({})
  })

  await page.goto('/quan-tri/email')

  const content = page.getByTestId('workspace-content')
  await expect(content.getByRole('heading', { level: 1, name: 'Email' })).toBeVisible()
  await expect(content.getByText('64/100')).toBeVisible()
  await expect(content.getByText('Đạt ngưỡng ngân sách ngày')).toBeVisible()
  await expect(content.getByRole('link', { name: 'Cấu hình email' })).toHaveAttribute('href', '/quan-tri/cau-hinh?group=email')

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
})

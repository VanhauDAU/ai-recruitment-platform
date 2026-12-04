import { expect, test } from '@playwright/test'

const API_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/api\//
const NOW = '2026-12-02T08:00:00Z'

const conversation = (id, title, company, unread) => ({
  public_id: id,
  my_role: 'candidate',
  job: { public_id: `job_${id}`, title, slug: id, salary_text: '', location_text: 'Hà Nội', stopped: false },
  company: { public_id: `cmp_${id}`, name: company, logo_url: null },
  counterpart: { name: company, avatar_url: null },
  last_message: { preview: 'Chào bạn', kind: 'text', sender_role: 'recruiter', created_at: NOW },
  last_message_at: NOW,
  last_seq: 2,
  unread_count: unread,
  created_at: NOW,
})

const CONVERSATIONS = [
  conversation('cnv_read', 'Backend Developer', 'Đọc Rồi Co', 0),
  conversation('cnv_unread', 'Frontend Developer', 'Chưa Đọc Co', 2),
]

async function mockConnect(page) {
  const listCalls = []
  await page.route(API_PATTERN, async (route) => {
    const url = new URL(route.request().url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (url.pathname === '/api/auth/me/') {
      return json({ public_id: 'candidate_1', role: 'candidate', email: 'candidate@example.com', full_name: 'Nguyễn An', email_verified: true, has_usable_password: true, job_preferences_configured: true })
    }
    if (url.pathname === '/api/public/site/settings/') return json({ connect_enabled: true })
    if (url.pathname === '/api/public/privacy/consent/') return json({ consent: { necessary: true, preferences: false, analytics: false, marketing: false } })
    if (url.pathname === '/api/shared/realtime/ticket/') return json({ detail: 'off' }, 503)
    if (url.pathname === '/api/candidate/conversations/') {
      const unread = url.searchParams.get('unread') === 'true'
      listCalls.push(unread)
      const results = unread ? CONVERSATIONS.filter((item) => item.unread_count > 0) : CONVERSATIONS
      return json({ count: results.length, next: null, previous: null, results })
    }
    if (url.pathname === '/api/candidate/conversations/unread-count/') return json({ count: 1 })
    if (url.pathname === '/api/candidate/conversations/applied-jobs/') return json({ results: [] })
    return json({})
  })
  return listCalls
}

test('candidate switches the Connect list between all and unread conversations', async ({ page }) => {
  const listCalls = await mockConnect(page)
  await page.goto('/procv-connect')

  const list = page.getByRole('region', { name: 'Tin nhắn' })
  await expect(list.getByText('Đọc Rồi Co')).toBeVisible()
  await expect(list.getByText('Chưa Đọc Co')).toBeVisible()

  await list.getByRole('tab', { name: 'Chưa đọc' }).click()

  await expect(list.getByText('Đọc Rồi Co')).toBeHidden()
  await expect(list.getByText('Chưa Đọc Co')).toBeVisible()
  expect(listCalls).toContain(true)

  await list.getByRole('tab', { name: 'Tất cả' }).click()
  await expect(list.getByText('Đọc Rồi Co')).toBeVisible()
})

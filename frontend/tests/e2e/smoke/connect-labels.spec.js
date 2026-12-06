import { expect, test } from '@playwright/test'

const API_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/api\//
const NOW = '2026-12-02T08:00:00Z'
const HOT = { public_id: 'lbl_hot', name: 'Ưu tiên', color: 'green' }
const LATER = { public_id: 'lbl_later', name: 'Hỏi lương', color: 'orange' }

const conversation = (id, title, company, labels) => ({
  public_id: id,
  my_role: 'candidate',
  labels,
  job: { public_id: `job_${id}`, title, slug: id, salary_text: '', location_text: 'Hà Nội', stopped: false },
  company: { public_id: `cmp_${id}`, name: company, logo_url: null },
  counterpart: { name: company, avatar_url: null },
  last_message: { preview: 'Chào bạn', kind: 'text', sender_role: 'recruiter', created_at: NOW },
  last_message_at: NOW,
  last_seq: 2,
  unread_count: 0,
  created_at: NOW,
})

const CONVERSATIONS = [
  conversation('cnv_hot', 'Backend Developer', 'Nhãn Xanh Co', [HOT]),
  conversation('cnv_plain', 'Frontend Developer', 'Không Nhãn Co', []),
]

async function mockConnect(page) {
  const calls = { label: [], assigned: null }
  await page.route(API_PATTERN, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (url.pathname === '/api/auth/me/') {
      return json({ public_id: 'candidate_1', role: 'candidate', email: 'candidate@example.com', full_name: 'Nguyễn An', email_verified: true, has_usable_password: true, job_preferences_configured: true })
    }
    if (url.pathname === '/api/public/site/settings/') return json({ connect_enabled: true })
    if (url.pathname === '/api/public/privacy/consent/') return json({ consent: { necessary: true, preferences: false, analytics: false, marketing: false } })
    if (url.pathname === '/api/shared/realtime/ticket/') return json({ detail: 'off' }, 503)
    if (url.pathname === '/api/candidate/conversations/labels/') return json([LATER, HOT])
    if (url.pathname === '/api/candidate/conversations/cnv_plain/labels/') {
      calls.assigned = request.postDataJSON().labels
      return json([LATER])
    }
    if (url.pathname === '/api/candidate/conversations/') {
      const label = url.searchParams.get('label') || ''
      calls.label.push(label)
      const results = label ? CONVERSATIONS.filter((item) => item.labels.some((tag) => tag.public_id === label)) : CONVERSATIONS
      return json({ count: results.length, next: null, previous: null, results })
    }
    if (url.pathname === '/api/candidate/conversations/unread-count/') return json({ count: 0 })
    if (url.pathname === '/api/candidate/conversations/applied-jobs/') return json({ results: [] })
    return json({})
  })
  return calls
}

test('candidate filters Connect by label and labels a conversation', async ({ page }) => {
  const calls = await mockConnect(page)
  await page.goto('/procv-connect')

  const list = page.getByRole('region', { name: 'Tin nhắn' })
  await expect(list.getByText('Ưu tiên')).toBeVisible()
  await expect(list.getByText('Không Nhãn Co')).toBeVisible()

  await list.getByRole('combobox', { name: 'Lọc theo nhãn' }).click()
  await page.getByRole('option', { name: 'Ưu tiên' }).click()
  await expect(list.getByText('Không Nhãn Co')).toBeHidden()
  expect(calls.label).toContain('lbl_hot')

  await list.getByRole('combobox', { name: 'Lọc theo nhãn' }).click()
  await page.getByRole('option', { name: 'Mọi nhãn' }).click()
  await list.getByRole('listitem').filter({ hasText: 'Không Nhãn Co' }).getByRole('button', { name: 'Tùy chọn cuộc trò chuyện' }).click()
  await page.getByRole('menuitem', { name: 'Gắn nhãn' }).click()

  const dialog = page.getByRole('dialog', { name: 'Gắn nhãn cuộc trò chuyện' })
  await dialog.getByRole('checkbox', { name: /Hỏi lương/ }).click()
  await dialog.getByRole('button', { name: 'Lưu nhãn' }).click()
  await expect(dialog).toBeHidden()
  expect(calls.assigned).toEqual(['lbl_later'])
})

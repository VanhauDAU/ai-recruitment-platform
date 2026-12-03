import { expect, test } from '@playwright/test'

const API_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/api\//
const CONVERSATION_ID = 'cnv_e2e'
const NOW = '2026-12-02T08:00:00Z'

const CONVERSATION = {
  public_id: CONVERSATION_ID,
  my_role: 'candidate',
  job: { public_id: 'job_e2e', title: 'Backend Developer', slug: 'backend-developer', salary_text: '20 - 30 triệu', location_text: 'Hà Nội', stopped: false },
  company: { public_id: 'cmp_e2e', name: 'Connect Co', logo_url: null },
  counterpart: { name: 'Connect Co', avatar_url: null },
  application: { public_id: 'app_e2e', status: 'submitted', status_label: 'Đã nộp hồ sơ' },
  last_message: { preview: 'Chào bạn', kind: 'text', sender_role: 'recruiter', created_at: NOW },
  last_message_at: NOW,
  last_seq: 3,
  unread_count: 0,
  peer_last_read_seq: 3,
  blocked_by_me: false,
  can_send: true,
  locked_reason: '',
  candidate_limit_remaining: null,
  created_at: NOW,
}

const message = (seq, fields) => ({
  public_id: `msg_${seq}`,
  seq,
  client_id: null,
  kind: 'text',
  sender_role: 'candidate',
  mine: true,
  body: '',
  erased: false,
  recalled: false,
  created_at: NOW,
  my_reaction: '',
  peer_reaction: '',
  job: null,
  cv: null,
  file: null,
  interview: null,
  system: null,
  ...fields,
})

async function mockConnect(page) {
  const recalls = []
  // Tin vừa gửi còn trong 60 giây thu hồi; tin cũ (NOW) đã quá hạn.
  const justNow = new Date().toISOString()
  const messages = [
    message(1, { kind: 'system', sender_role: 'system', mine: false, system: { event: 'started', actor_role: 'candidate' } }),
    message(2, { body: 'Chào anh chị, em quan tâm vị trí này.' }),
    message(3, { body: 'Chào bạn, mời bạn phỏng vấn tuần sau nhé.', sender_role: 'recruiter', mine: false }),
    message(4, { body: 'Em gửi nhầm số điện thoại 0900000000', created_at: justNow }),
  ]
  await page.route(API_PATTERN, async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const recall = pathname.match(/\/messages\/([^/]+)\/recall\/$/)
    if (recall && request.method() === 'POST') {
      recalls.push(recall[1])
      const target = messages.find((item) => item.public_id === recall[1])
      Object.assign(target, { body: '', recalled: true })
      return json(target)
    }
    if (pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (pathname === '/api/auth/me/') {
      return json({ public_id: 'candidate_1', role: 'candidate', email: 'candidate@example.com', full_name: 'Nguyễn An', email_verified: true, has_usable_password: true, job_preferences_configured: true })
    }
    if (pathname === '/api/public/site/settings/') return json({ connect_enabled: true })
    if (pathname === '/api/public/privacy/consent/') return json({ consent: { necessary: true, preferences: false, analytics: false, marketing: false } })
    if (pathname === '/api/shared/realtime/ticket/') return json({ detail: 'off' }, 503)
    if (pathname === '/api/candidate/conversations/') return json({ count: 1, next: null, previous: null, results: [CONVERSATION] })
    if (pathname === '/api/candidate/conversations/unread-count/') return json({ count: 0 })
    if (pathname === '/api/candidate/conversations/applied-jobs/') return json({ results: [] })
    if (pathname === `/api/candidate/conversations/${CONVERSATION_ID}/`) return json(CONVERSATION)
    if (pathname === `/api/candidate/conversations/${CONVERSATION_ID}/messages/`) return json({ results: messages, has_more: false })
    if (pathname.endsWith('/read/')) return route.fulfill({ status: 204, body: '' })
    return json({})
  })
  return recalls
}

test('candidate recalls a message sent less than a minute ago', async ({ page }) => {
  const recalls = await mockConnect(page)
  await page.goto(`/procv-connect/${CONVERSATION_ID}`)

  const fresh = page.locator('.pc-msg--mine').filter({ hasText: 'gửi nhầm số điện thoại' })
  await expect(fresh).toBeVisible()
  // Tin cũ hơn 60 giây và tin của bên kia không có nút thu hồi.
  await expect(page.getByRole('button', { name: 'Thu hồi' })).toHaveCount(1)

  await fresh.hover()
  await fresh.getByRole('button', { name: 'Thu hồi' }).click()
  await expect(page.getByText(/Cả hai bên sẽ không xem được nội dung/)).toBeVisible()
  if (process.env.E2E_SHOT) await page.screenshot({ path: `${process.env.E2E_SHOT}/recall-confirm.png` })
  await page.locator('.ds-popover').getByRole('button', { name: 'Thu hồi' }).click()

  await expect(page.getByText('Bạn đã thu hồi một tin nhắn')).toBeVisible()
  await expect(page.getByText('gửi nhầm số điện thoại')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Thu hồi' })).toHaveCount(0)
  expect(recalls).toEqual(['msg_4'])
  if (process.env.E2E_SHOT) await page.screenshot({ path: `${process.env.E2E_SHOT}/recall-done.png` })
})

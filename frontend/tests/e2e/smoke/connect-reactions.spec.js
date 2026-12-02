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
  const reactions = []
  const messages = [
    message(1, { kind: 'system', sender_role: 'system', mine: false, system: { event: 'started', actor_role: 'candidate' } }),
    message(2, { body: 'Chào anh chị, em quan tâm vị trí này.', peer_reaction: '👍' }),
    message(3, { body: 'Chào bạn, mời bạn phỏng vấn tuần sau nhé.', sender_role: 'recruiter', mine: false }),
  ]
  await page.route(API_PATTERN, async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const reaction = pathname.match(/\/messages\/([^/]+)\/reaction\/$/)
    if (reaction && request.method() === 'POST') {
      const { emoji } = request.postDataJSON()
      reactions.push(emoji)
      const target = messages.find((item) => item.public_id === reaction[1])
      target.my_reaction = emoji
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
  return reactions
}

test('candidate reacts to a recruiter message and removes the reaction', async ({ page }) => {
  const reactions = await mockConnect(page)
  await page.goto(`/procv-connect/${CONVERSATION_ID}`)

  const theirs = page.locator('.pc-msg--theirs').filter({ hasText: 'mời bạn phỏng vấn' })
  await expect(theirs).toBeVisible()
  // Tin của mình đã có cảm xúc của NTD: chỉ hiển thị, không bấm gỡ được.
  await expect(page.getByLabel('Connect Co: 👍')).toBeVisible()

  await theirs.hover()
  await theirs.getByRole('button', { name: 'Thả cảm xúc' }).click()
  await page.getByRole('button', { name: 'Yêu thích' }).click()
  const badge = theirs.getByRole('button', { name: /Bạn: ❤️/ })
  await expect(badge).toBeVisible()

  await badge.click()
  await expect(badge).toBeHidden()
  expect(reactions).toEqual(['❤️', ''])
})

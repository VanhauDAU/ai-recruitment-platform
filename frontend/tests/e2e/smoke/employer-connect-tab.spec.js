import { expect, test } from '@playwright/test'

const API_PATTERN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+\/api\//
const CONVERSATION_ID = 'cnv_e2e'
const NOW = '2026-12-02T08:00:00Z'

const CONVERSATION = {
  public_id: CONVERSATION_ID,
  my_role: 'recruiter',
  job: { public_id: 'job_e2e', title: 'Backend Developer', slug: 'backend-developer', salary_text: '20 - 30 triệu', location_text: 'Hà Nội', stopped: false },
  company: { public_id: 'cmp_e2e', name: 'Connect Co', logo_url: null },
  counterpart: { name: 'Nguyễn Bình', avatar_url: null },
  application: { public_id: 'app_e2e', status: 'submitted', status_label: 'Đã nộp hồ sơ' },
  last_message: { preview: 'Chào anh chị', kind: 'text', sender_role: 'candidate', created_at: NOW },
  last_message_at: NOW,
  last_seq: 1,
  unread_count: 0,
  peer_last_read_seq: 1,
  blocked_by_me: false,
  can_send: true,
  locked_reason: '',
  candidate_limit_remaining: null,
  created_at: NOW,
}

const MESSAGE = {
  public_id: 'msg_1', seq: 1, client_id: null, kind: 'text', sender_role: 'candidate', mine: false,
  body: 'Chào anh chị, em quan tâm vị trí này.', erased: false, recalled: false, created_at: NOW,
  my_reaction: '', peer_reaction: '', job: null, cv: null, file: null, interview: null, system: null,
}

const APPLICATION = {
  public_id: 'app_e2e', status: 'rejected', job_title: 'Backend Developer', candidate_name: 'Nguyễn Bình',
  candidate_email: 'binh@example.com', applied_at: NOW, submission_number: 1, ai_match_status: '',
}

// Route ở cấp context để tab Connect mở ra cũng dùng chung mock.
async function mockEmployerConnect(context) {
  await context.route(API_PATTERN, async (route) => {
    const { pathname } = new URL(route.request().url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (pathname === '/api/auth/refresh/') return json({ access: 'e2e-access' })
    if (pathname === '/api/auth/me/') {
      return json({
        public_id: 'usr_e2e', role: 'employer', email: 'hr@example.com', full_name: 'Nguyễn An', has_usable_password: true,
        email_verified: true, employer_onboarding_required: false, employer_onboarding_step: 'complete', employer_verification_completed: true,
      })
    }
    if (pathname === '/api/employer/me/') {
      return json({
        public_id: 'rec_e2e', job_workspace_ready: true, verification_approved: true, candidate_data_access: true,
        dpa_status: 'current', blockers: [], onboarding: { verification_completed: true },
      })
    }
    if (pathname === '/api/public/site/settings/') return json({ connect_enabled: true })
    if (pathname === '/api/public/privacy/consent/') return json({ consent: { necessary: true, preferences: false, analytics: false, marketing: false } })
    if (pathname === '/api/public/site/announcements/active/') return json({ remote_enabled: false, items: [], next_transition_at: null })
    if (pathname === '/api/shared/realtime/ticket/') return json({ detail: 'off' }, 503)
    if (pathname === '/api/employer/conversations/') return json({ count: 1, next: null, previous: null, results: [CONVERSATION] })
    if (pathname === '/api/employer/conversations/unread-count/') return json({ count: 1 })
    if (pathname === `/api/employer/conversations/${CONVERSATION_ID}/`) return json(CONVERSATION)
    if (pathname === `/api/employer/conversations/${CONVERSATION_ID}/messages/`) return json({ results: [MESSAGE], has_more: false })
    if (pathname === '/api/employer/applications/app_e2e/') return json(APPLICATION)
    if (pathname === '/api/employer/applications/app_e2e/cv/') return json({ contact_name: 'Nguyễn Bình', contact_email: 'binh@example.com', applied_at: NOW })
    if (pathname === '/api/employer/applications/app_e2e/history/') return json([])
    if (pathname.endsWith('/read/')) return route.fulfill({ status: 204, body: '' })
    if (['/api/auth/sessions/', '/api/employer/interviews/', '/api/employer/company/domain-claims/'].includes(pathname)) return json([])
    return json({})
  })
}

test('employer opens ProCV Connect in its own full-screen tab and reuses it', { tag: '@responsive' }, async ({ page, context }) => {
  await mockEmployerConnect(context)
  await page.goto('/tuyendung/app/thong-bao')

  const connectButton = page.getByRole('link', { name: /Mở tin nhắn/ })
  const [connectTab] = await Promise.all([context.waitForEvent('page'), connectButton.click()])
  await expect(connectTab).toHaveURL(/\/tuyendung\/app\/procv-connect$/)
  await expect(page).toHaveURL(/\/tuyendung\/app\/thong-bao$/)

  // Toàn màn hình: thanh gọn của Connect thay cho sidebar/thanh trên của workspace.
  await expect(connectTab.getByRole('link', { name: 'Về trang quản lý' })).toBeVisible()
  await expect(connectTab.getByText('Nguyễn Bình').first()).toBeVisible()
  await expect(connectTab.getByTestId('employer-workspace')).toHaveCount(0)
  expect(await connectTab.evaluate(() => window.name)).toBe('procv-connect')
  if (process.env.E2E_SHOT) await connectTab.screenshot({ path: `${process.env.E2E_SHOT}/employer-connect-tab.png` })

  // Bấm lại từ workspace: dùng lại tab Connect, không mở thêm tab.
  await Promise.all([connectTab.waitForEvent('framenavigated'), connectButton.click()])
  expect(context.pages()).toHaveLength(2)
})

test('application sheet keeps the workspace layout on the full-screen Connect page', { tag: '@responsive' }, async ({ page, context }) => {
  await mockEmployerConnect(context)
  await page.goto(`/tuyendung/app/procv-connect/${CONVERSATION_ID}?application=app_e2e`)

  const sheet = page.getByRole('dialog').filter({ has: page.getByTestId('application-inspector') })
  const steps = sheet.getByRole('list', { name: 'Các bước của hồ sơ' })
  await expect(steps).toBeVisible()
  // Trang ngoài layout workspace vẫn phải có utility của cổng NTD: các bước nằm một hàng.
  expect(await steps.evaluate((element) => getComputedStyle(element).gridAutoFlow)).toBe('column')
  // Màn rộng (hộp thư ba cột): Sheet chừa cột danh sách hội thoại, như workspace chừa sidebar.
  const box = await sheet.boundingBox()
  const width = page.viewportSize().width
  expect(box.x).toBeCloseTo(width >= 1200 ? Math.min(Math.max(280, width / 4), 440) : 0, 0)
  if (process.env.E2E_SHOT) await page.screenshot({ path: `${process.env.E2E_SHOT}/employer-connect-application-${width}.png` })
})

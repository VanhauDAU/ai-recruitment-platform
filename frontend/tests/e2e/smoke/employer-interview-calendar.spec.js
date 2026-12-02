import { expect, test } from '@playwright/test'
import { mockPublicApi } from './helpers'

const API = 'http://localhost:8000/api'

function iso(daysFromNow, hour) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  date.setHours(hour, 0, 0, 0)
  return date.toISOString()
}

const interviews = [
  {
    public_id: 'itv_mine',
    round_name: 'Phỏng vấn kỹ thuật',
    starts_at: iso(1, 10),
    ends_at: iso(1, 11),
    duration_minutes: 60,
    mode: 'online',
    location: '',
    meeting_url: 'https://meet.example.com/abc',
    note: '',
    status: 'accepted',
    display_status: 'confirmed',
    candidate_note: '',
    responded_at: null,
    access: 'organizer',
    candidate: { name: 'Nguyễn Minh Anh', public_id: '1001', email: 'anh@example.com' },
    job: { public_id: 'jb_1', title: 'Kỹ sư Frontend' },
    organizer: { public_id: '2001', name: 'Nguyễn An' },
    interviewers: [{ public_id: '2002', name: 'Trần Lan' }],
    application_public_id: 'app_1',
    application_status: 'interviewed',
    conversation_public_id: 'cnv_1',
    actions: { cancel: true, reschedule: true, edit: true, decide: false },
  },
  {
    public_id: 'itv_invited',
    round_name: '',
    starts_at: iso(2, 14),
    ends_at: iso(2, 15),
    duration_minutes: 60,
    mode: 'onsite',
    location: 'Tầng 5',
    meeting_url: '',
    note: '',
    status: 'proposed',
    display_status: 'awaiting',
    candidate_note: '',
    responded_at: null,
    access: 'interviewer',
    candidate: { name: 'Lê Hoà', public_id: null, email: null },
    job: { public_id: 'jb_2', title: 'Kế toán' },
    organizer: { public_id: '2003', name: 'Phạm Bình' },
    interviewers: [{ public_id: '2001', name: 'Nguyễn An' }],
    application_public_id: null,
    application_status: null,
    conversation_public_id: null,
    actions: { cancel: false, reschedule: false, edit: false, decide: false },
  },
]

async function mockEmployer(page) {
  await page.route(`${API}/auth/refresh/`, (route) => route.fulfill({ contentType: 'application/json', body: '{"access":"e2e-calendar"}' }))
  await page.route(`${API}/auth/me/`, (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      public_id: '2001',
      email: 'hr@example.com',
      role: 'employer',
      full_name: 'Nguyễn An',
      email_verified: true,
      employer_onboarding_required: false,
      employer_onboarding_step: 'complete',
    }),
  }))
  await page.route(`${API}/employer/me/`, (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({
      public_id: 'rec_1',
      job_workspace_ready: true,
      verification_approved: true,
      candidate_data_access: true,
      dpa_status: 'current',
      blockers: [],
      onboarding: {
        phone_verified: true,
        company_linked: true,
        business_doc_submitted: true,
        business_doc_approved: true,
        candidate_dpa_submitted: true,
        dpa_accepted: true,
      },
    }),
  }))
  await page.route(/\/api\/employer\/interviews\/summary\/.*/, (route) => route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ today: 0, this_week: 2, this_month: 2, upcoming: 2, awaiting: 1, reschedule_requested: 0, company_scope: false }),
  }))
  await page.route(/\/api\/employer\/interviews\/\?.*/, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(interviews) }))
}

test.beforeEach(async ({ page }) => {
  await mockPublicApi(page)
  await mockEmployer(page)
})

test('employer interview calendar: list, month and read-only view of an invited interview', { tag: '@responsive' }, async ({ page }) => {
  await page.goto('/tuyendung/app/lich-phong-van')

  const calendar = page.getByTestId('interview-calendar')
  await expect(calendar.getByRole('heading', { level: 3, name: /Ngày mai/ })).toBeVisible()
  await expect(calendar.getByRole('button', { name: /Nguyễn Minh Anh/ })).toBeVisible()
  await expect(calendar.getByText('Đã xác nhận')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Số buổi phỏng vấn' }).getByRole('button', { name: /Chờ ứng viên xác nhận\s*1/ })).toBeVisible()

  // Người được mời phỏng vấn chỉ xem: không có thao tác đổi giờ/hủy.
  await calendar.getByRole('button', { name: /Lê Hoà/ }).click()
  const quick = page.getByRole('dialog', { name: 'Lê Hoà' })
  await expect(quick.getByText('Người tổ chức: Phạm Bình')).toBeVisible()
  await expect(quick.getByRole('button', { name: 'Hủy lịch' })).toHaveCount(0)
  await quick.getByRole('button', { name: 'Đóng', exact: true }).click()

  await page.getByText('Tháng', { exact: true }).click()
  await expect(page).toHaveURL(/view=month/)
  await expect(page.getByRole('grid', { name: 'Lịch phỏng vấn theo tháng' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (
    Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth
  ))).toBeLessThanOrEqual(1)
})

test('employer interview calendar: "Xem trên lịch" points at the interview without opening it', async ({ page }) => {
  const day = new Date(interviews[0].starts_at)
  const pad = (number) => String(number).padStart(2, '0')
  const month = `${day.getFullYear()}-${pad(day.getMonth() + 1)}`
  await page.goto(`/tuyendung/app/lich-phong-van?view=month&month=${month}&day=${month}-${pad(day.getDate())}&highlight=itv_mine`)

  await expect(page.getByRole('grid', { name: 'Lịch phỏng vấn theo tháng' })).toBeVisible()
  await expect(page.getByTestId('interview-calendar').locator('li[aria-current="true"]')).toContainText('Nguyễn Minh Anh')
  await expect(page.getByTestId('application-inspector')).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).not.toHaveURL(/application=/)
})

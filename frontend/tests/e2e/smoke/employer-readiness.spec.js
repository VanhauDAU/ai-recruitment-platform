import { expect, test } from '@playwright/test'
import { mockPublicApi } from './helpers'

const DENIED_PROFILE = {
  public_id: 'rec_readiness_denied',
  job_workspace_ready: true,
  verification_approved: true,
  candidate_data_access: false,
  dpa_status: 'outdated',
  blockers: [{
    code: 'dpa_outdated',
    capabilities: ['candidate_data', 'job_approval'],
    message: 'DPA cần được cập nhật trước khi xem dữ liệu ứng viên.',
    action: 'accept_current_dpa',
  }],
  onboarding: {
    phone_verified: true,
    company_linked: true,
    business_doc_submitted: true,
    candidate_dpa_submitted: true,
    dpa_accepted: true,
    verification_completed: true,
  },
}

async function setDeniedEmployerSession(page) {
  await page.route('http://localhost:8000/api/auth/refresh/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ access: 'e2e-readiness-access' }),
    })
  })
  await page.route('http://localhost:8000/api/auth/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'usr_readiness',
        email: 'hr@example.com',
        role: 'employer',
        full_name: 'Nguyễn An',
        email_verified: true,
        employer_onboarding_required: false,
        employer_onboarding_step: 'complete',
        employer_job_workspace_ready: true,
        employer_verification_completed: true,
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/me/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(DENIED_PROFILE),
    })
  })
}

test.beforeEach(async ({ page }) => {
  await mockPublicApi(page)
  await setDeniedEmployerSession(page)
})

test('candidate-data guard redirects a denied applications URL to verification and makes zero sensitive calls', async ({ page }) => {
  let applicationCalls = 0
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/.*/, async (route) => {
    applicationCalls += 1
    await route.fulfill({ contentType: 'application/json', body: '[]' })
  })

  await page.goto('/tuyendung/app/ho-so-ung-tuyen?job=jb_private&application=app_private')

  // Since 7e4c7269 EmployerCapabilityGuard sends a denied route-level request
  // to the verification page instead of rendering the gate in place (see
  // EmployerCapabilityGuard.test.jsx). The security contract is unchanged:
  // the applications API is never called for a denied profile.
  await expect(page).toHaveURL(/\/tuyendung\/app\/xac-thuc-tai-khoan$/)
  await expect.poll(() => applicationCalls).toBe(0)
})

test('job detail keeps aggregate CV count but does not request or render candidate PII', async ({ page }) => {
  let applicationCalls = 0
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/.*/, async (route) => {
    applicationCalls += 1
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([{
        public_id: 'app_private',
        candidate_name: 'Tên ứng viên không được hiển thị',
        source: 'applied',
        status: 'submitted',
      }]),
    })
  })
  await page.route('http://localhost:8000/api/employer/jobs/jb_private/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'jb_private',
        title: 'Kỹ sư bảo mật',
        status: 'active',
        deadline: '2026-09-30',
        application_count: 8,
        view_count: 20,
        // Aggregates carry no identity, so they stay visible while blocked.
        application_summary: {
          total: 8,
          unviewed: 3,
          unanswered: 5,
          by_status: { submitted: 3, viewed: 2, shortlisted: 3 },
        },
      }),
    })
  })

  await page.goto('/tuyendung/app/tin-tuyen-dung/jb_private?active_tab=apply_cv')

  await expect(page).toHaveURL(/\/tuyendung\/app\/tin-tuyen-dung\/jb_private\?active_tab=apply_cv$/)
  await expect(page.getByRole('heading', { name: 'Kỹ sư bảo mật' })).toBeVisible()
  const metrics = page.getByRole('group', { name: 'Số liệu của tin' })
  await expect(metrics.getByRole('button', { name: /Ứng viên\s*8/ })).toBeVisible()
  await expect(metrics.getByRole('button', { name: /CV chưa xem\s*3/ })).toBeVisible()
  await expect(metrics.getByRole('button', { name: /Chưa phản hồi\s*5/ })).toBeVisible()
  await expect(page.getByText('Dữ liệu ứng viên đang được bảo vệ')).toBeVisible()
  await expect(page.getByText('Tên ứng viên không được hiển thị')).toHaveCount(0)
  await expect.poll(() => applicationCalls).toBe(0)
})

test('campaign sensitive tabs keep their URLs without mounting Apply CV or Activity APIs', { tag: '@responsive' }, async ({ page }) => {
  let applicationCalls = 0
  let activityCalls = 0
  await page.route(/http:\/\/localhost:8000\/api\/employer\/applications\/.*/, async (route) => {
    applicationCalls += 1
    await route.fulfill({ contentType: 'application/json', body: '{"count":0,"results":[]}' })
  })
  await page.route(/http:\/\/localhost:8000\/api\/employer\/campaigns\/camp_private\/activities\/.*/, async (route) => {
    activityCalls += 1
    await route.fulfill({ contentType: 'application/json', body: '{"count":0,"results":[]}' })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/camp_private/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'camp_private',
        name: 'Chiến dịch bảo mật',
        status: 'active',
        application_count: 5,
        job_count: 2,
      }),
    })
  })
  await page.route('http://localhost:8000/api/employer/campaigns/camp_private/report/', async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ application_pair_count: 5, jobs: { total: 2 } }),
    })
  })

  await page.goto('/tuyendung/app/chien-dich/camp_private?active_tab=apply_cv')

  await expect(page).toHaveURL(/active_tab=apply_cv$/)
  // Panel tab cũ còn trong DOM thêm một nhịp khi chuyển tab: tìm trong panel đang mở.
  await expect(page.getByRole('tabpanel', { name: 'CV ứng tuyển' }).getByText('Dữ liệu ứng viên đang được bảo vệ')).toBeVisible()
  await expect.poll(() => applicationCalls).toBe(0)

  await page.getByRole('tab', { name: 'Lịch sử hoạt động' }).click()

  await expect(page).toHaveURL(/active_tab=activity$/)
  await expect(page.getByRole('tabpanel', { name: 'Lịch sử hoạt động' }).getByText('Dữ liệu ứng viên đang được bảo vệ')).toBeVisible()
  await expect.poll(() => activityCalls).toBe(0)
  await expect.poll(() => applicationCalls).toBe(0)
})

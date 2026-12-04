import { expect, test } from '@playwright/test'
import { API_ROUTE, mockPublicApi } from './helpers'

const FEEDS = {
  candidate: 'Thông báo dành cho ứng viên.',
  employer_marketing: 'Giải pháp tuyển dụng vừa được cập nhật.',
  employer_workspace: 'Workspace nhà tuyển dụng hoạt động ổn định.',
  admin_workspace: 'Không gian quản trị đã sẵn sàng.',
}

function feed(surface) {
  return {
    remote_enabled: true,
    items: [{
      public_id: `ann_${surface}`,
      revision: 1,
      kind: 'feature',
      priority_tier: 6,
      priority: 100,
      message: FEEDS[surface],
      badge: 'Mới',
      icon: 'sparkles',
      cta: null,
      animation: 'slide',
      display_seconds: 6,
      dismiss: { mode: 'locked', snooze_seconds: null, version: 1 },
      starts_at: null,
      ends_at: null,
    }],
    next_transition_at: null,
  }
}

async function enableAnnouncementRollout(page) {
  await page.addInitScript(() => {
    window.__ANNOUNCEMENT_ROLLOUT_SURFACES__ = 'all'
  })
}

async function routeAnnouncementFeed(page, requestedSurfaces = []) {
  await page.route(/\/api\/public\/site\/announcements\/active\//, async (route) => {
    const surface = new URL(route.request().url()).searchParams.get('surface')
    requestedSurfaces.push(surface)
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(feed(surface)),
    })
  })
}

async function expectHealthyStrip(page, message, header) {
  const strip = page.getByRole('region', { name: 'Thông báo hệ thống' })
  await expect(strip).toBeVisible()
  await expect(strip).toContainText(message)
  const [stripBox, headerBox] = await Promise.all([
    strip.boundingBox(),
    header.boundingBox(),
  ])
  expect(stripBox).not.toBeNull()
  expect(headerBox).not.toBeNull()
  expect(stripBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1)
  expect(stripBox.x + stripBox.width).toBeLessThanOrEqual(page.viewportSize().width + 1)

  // Đặt lớp sheen tại điểm ngoài cạnh phải — pha này có thể làm document rộng hơn
  // viewport và khiến thanh cuộn ngang chớp lên giữa mỗi chu kỳ animation.
  await page.addStyleTag({
    content: '.announcement-strip::before { animation: none !important; transform: translateX(120%) !important; }',
  })
  await expect.poll(() => page.evaluate(() => (
    document.documentElement.scrollWidth - document.documentElement.clientWidth
  ))).toBeLessThanOrEqual(1)

  // Mọi kích thước đều một dòng; câu dài hơn khung thì chạy chữ (AnnouncementMessage).
  const whiteSpace = await strip.locator('.announcement-strip__message').evaluate(
    (element) => getComputedStyle(element).whiteSpace,
  )
  expect(whiteSpace).toBe('nowrap')

  const motionStyle = await strip.locator('.announcement-strip__content').evaluate(
    (element) => {
      const style = getComputedStyle(element)
      return {
        animationDuration: style.animationDuration,
        animationIterationCount: style.animationIterationCount,
        animationName: style.animationName,
      }
    },
  )
  expect(motionStyle.animationName).toContain('announcement-single-slide')
  expect(motionStyle.animationDuration).toBe('6s')
  expect(motionStyle.animationIterationCount).toBe('infinite')
}

test('announcement strip: candidate and employer marketing headers stay responsive', { tag: '@responsive' }, async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await enableAnnouncementRollout(page)
  await mockPublicApi(page)
  const requestedSurfaces = []
  await routeAnnouncementFeed(page, requestedSurfaces)

  await page.goto('/chinh-sach-cookie')
  await expect.poll(() => requestedSurfaces).toContain('candidate')
  await expectHealthyStrip(
    page,
    FEEDS.candidate,
    page.locator('header').first(),
  )

  await page.goto('/tuyendung')
  await expectHealthyStrip(
    page,
    FEEDS.employer_marketing,
    page.locator('header').first(),
  )
  expect(pageErrors).toEqual([])
})

test('announcement strip: equal-tier dismiss reveals the next item without a blank rail', async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await enableAnnouncementRollout(page)
  await mockPublicApi(page)
  await page.route(/\/api\/public\/site\/announcements\/active\//, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        remote_enabled: true,
        items: [
          {
            ...feed('candidate').items[0],
            public_id: 'ann_equal_a',
            message: 'Thông báo cùng hạng thứ nhất.',
            dismiss: { mode: 'snooze', snooze_seconds: 3600, version: 1 },
          },
          {
            ...feed('candidate').items[0],
            public_id: 'ann_equal_b',
            message: 'Thông báo cùng hạng thứ hai.',
            dismiss: { mode: 'snooze', snooze_seconds: 3600, version: 1 },
          },
        ],
        next_transition_at: null,
      }),
    })
  })

  await page.goto('/chinh-sach-cookie')
  const strip = page.getByRole('region', { name: 'Thông báo hệ thống' })
  await expect(strip).toHaveAttribute('data-announcement-count', '2')
  await expect(strip).toContainText('Thông báo cùng hạng thứ nhất.')

  await page.getByRole('button', { name: 'Tạm ẩn thông báo' }).click()
  await expect(strip).toHaveAttribute('data-announcement-count', '1')
  await expect(strip).toContainText('Thông báo cùng hạng thứ hai.')
  await expect.poll(() => strip.locator('.announcement-strip__content').evaluate(
    (element) => ({
      opacity: getComputedStyle(element).opacity,
      playState: getComputedStyle(element).animationPlayState,
    }),
  )).toEqual({ opacity: '1', playState: 'paused' })

  await page.getByRole('button', { name: 'Tạm ẩn thông báo' }).click()
  await expect(strip).not.toBeVisible()
  expect(pageErrors).toEqual([])
})

test('announcement strip: employer workspace keeps its measured 100dvh shell', { tag: '@responsive' }, async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await enableAnnouncementRollout(page)
  await mockPublicApi(page)
  await page.route(/\/api\/auth\/refresh\/$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ access: 'e2e-access' }),
    })
  })
  await page.route(/\/api\/auth\/me\/$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'usr_employer',
        email: 'hr@example.com',
        full_name: 'Nguyễn An',
        role: 'employer',
        email_verified: true,
        employer_onboarding_required: false,
        employer_onboarding_step: 'complete',
      }),
    })
  })
  await page.route(/\/api\/employer\/me\/$/, async (route) => {
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        public_id: 'rec_e2e',
        job_workspace_ready: true,
        verification_approved: true,
        candidate_data_access: true,
        dpa_status: 'current',
        blockers: [],
        onboarding: {
          email_verified: true,
          phone_verified: true,
          company_linked: true,
          business_doc_submitted: true,
          business_doc_approved: true,
          candidate_dpa_submitted: true,
          dpa_accepted: true,
          first_job_posted: true,
        },
      }),
    })
  })
  await routeAnnouncementFeed(page)

  await page.goto('/tuyendung/app/tong-quan')
  await expectHealthyStrip(
    page,
    FEEDS.employer_workspace,
    page.getByTestId('workspace-topbar'),
  )
  await expect(page.getByTestId('employer-workspace')).toHaveCSS(
    'height',
    `${page.viewportSize().height}px`,
  )
  // The strip publishes its height on the shell column; the scroll area sizes from it.
  await expect.poll(() => page.getByTestId('workspace-content').evaluate(
    (element) => getComputedStyle(element).getPropertyValue('--announcement-strip-height'),
  )).toMatch(/^\d+px$/)
  expect(pageErrors).toEqual([])
})

test('announcement strip: admin workspace remains below its responsive topbar', { tag: '@responsive' }, async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await enableAnnouncementRollout(page)
  await page.route(API_ROUTE, async (route) => {
    const requestUrl = new URL(route.request().url())
    const path = requestUrl.pathname
    const body = path === '/api/auth/refresh/'
      ? { access: 'e2e-access' }
      : path === '/api/auth/me/'
        ? {
            public_id: 'usr_admin',
            email: 'admin@example.com',
            full_name: 'Quản trị hệ thống',
            role: 'admin',
            email_verified: true,
            admin_access: { is_superuser: true },
          }
        : path === '/api/public/site/announcements/active/'
          ? feed(requestUrl.searchParams.get('surface'))
          : path === '/api/admin/accounts/summary/'
            ? requestUrl.searchParams.get('scope') === 'recruiters'
              ? { totals: {}, verification: { pending: 0 } }
              : { totals: {}, queues: { pending_admin_invitations: 0 } }
            : path === '/api/admin/companies/summary/'
              ? {
                  verification: { pending: 0 },
                  pending_update_requests: 0,
                }
              : path === '/api/public/privacy/consent/'
                ? {
                    consent: {
                      necessary: true,
                      preferences: false,
                      analytics: false,
                      marketing: false,
                    },
                  }
                : {}
    if (path.startsWith('/api/admin/dashboard/')) {
      // Dashboard data is not what this test is about: an outage must still
      // leave the topbar and the strip intact.
      await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
      return
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(body),
    })
  })

  await page.goto('/quan-tri/tong-quan')
  await expectHealthyStrip(
    page,
    FEEDS.admin_workspace,
    page.getByTestId('workspace-topbar'),
  )
  await expect(page.getByRole('heading', { level: 1, name: /Quản trị hệ thống/ })).toBeVisible()
  await expect(page.getByText('Không tải được số liệu bảng điều khiển.')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('announcement strip: remote kill switch fails closed without breaking public headers', { tag: '@responsive' }, async ({ page }) => {
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await enableAnnouncementRollout(page)
  await mockPublicApi(page)
  await page.route(/\/api\/public\/site\/announcements\/active\//, async (route) => {
    const surface = new URL(route.request().url()).searchParams.get('surface')
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        ...feed(surface),
        remote_enabled: false,
      }),
    })
  })

  await page.goto('/chinh-sach-cookie')
  await expect(page.locator('header').first()).toBeVisible()
  await expect(page.getByText(FEEDS.candidate)).not.toBeVisible()

  await page.goto('/tuyendung')
  await expect(page.locator('header').first()).toBeVisible()
  await expect(page.getByText(FEEDS.employer_marketing)).not.toBeVisible()
  await expect.poll(() => page.evaluate(() => (
    document.documentElement.scrollWidth - document.documentElement.clientWidth
  ))).toBeLessThanOrEqual(1)
  expect(pageErrors).toEqual([])
})

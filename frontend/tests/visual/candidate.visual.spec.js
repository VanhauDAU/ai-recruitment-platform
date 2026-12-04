import path from 'node:path'
import { expect, test } from '@playwright/test'

const HAR_DIR = path.join(import.meta.dirname, '.har')
const BACKEND = /^https?:\/\/[^/]+\/(?:api|media)\//
const FROZEN_TIME = new Date('2026-12-03T09:00:00+07:00')

async function waitForStableLayout(page) {
  await page.evaluate(() => document.fonts.ready)
  let last = -1
  for (let stable = 0, round = 0; stable < 3 && round < 40; round += 1) {
    await page.waitForTimeout(250)
    const height = await page.evaluate(() => (document.querySelector('[aria-busy="true"], .ant-skeleton, .ds-skeleton') ? -2 : document.documentElement.scrollHeight))
    stable = height === last && height > 0 ? stable + 1 : 0
    last = height
  }
}

const PAGES = [
  ['home', '/'],
  ['job-list', '/viec-lam'],
  ['job-detail', '/viec-lam/chuyen-vien-tuyen-dung-jb_0adf0139efae'],
  ['nearby-jobs', '/viec-lam-gan-ban'],
  ['company-list', '/cong-ty'],
  ['company-detail', '/cong-ty/velto-demo'],
  ['blog-home', '/blog'],
  ['blog-detail', '/blog/ky-nang-mem-quan-trong-nhat-cho-nguoi-di-lam'],
  ['knowledge-home', '/tro-giup'],
  ['cv-templates', '/mau-cv'],
  ['cv-template-detail', '/mau-cv/chi-tiet/thanh-lich'],
  ['login', '/dang-nhap'],
  ['register', '/dang-ky'],
  ['forgot-password', '/quen-mat-khau'],
  ['not-found', '/khong-ton-tai-trang-nay'],
]

test.beforeEach(async ({ page, context }, testInfo) => {
  await page.clock.install({ time: FROZEN_TIME })
  await context.route(/^https?:\/\/[^/]*(?:google|gstatic|doubleclick|vietmap|geoapify)[^/]*\//, (route) => route.abort())
  await context.routeFromHAR(path.join(HAR_DIR, `${testInfo.title}.har`), { url: BACKEND, update: Boolean(process.env.VISUAL_RECORD), updateContent: 'embed', notFound: 'fallback' })
  await context.route(/\/api\/public\/privacy\/consent\/$/, (route) => route.fulfill({
    json: { consent: { necessary: true, preferences: false, analytics: false, marketing: false } },
  }))
})

for (const [name, url] of PAGES) {
  test(name, async ({ page }) => {
    await page.goto(url)
    await page.waitForLoadState('networkidle')
    await waitForStableLayout(page)
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true })
  })
}

import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.VISUAL_BASE_URL || 'http://localhost:5193'

export default defineConfig({
  testDir: './tests/visual',
  snapshotPathTemplate: '{testDir}/.snapshots/{projectName}/{arg}{ext}',
  timeout: 60_000,
  workers: 2,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: process.env.VISUAL_STRICT ? 0 : 0.01, animations: 'disabled', caret: 'hide' } },
  use: { baseURL, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'tablet', use: { viewport: { width: 834, height: 1112 }, hasTouch: true } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
})

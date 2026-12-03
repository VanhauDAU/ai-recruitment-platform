import { defineConfig, devices } from '@playwright/test'

// So ảnh giao diện ứng viên trước/sau khi chuyển khỏi antd (ADR mới, đợt 2). Chạy tay, không
// thuộc CI: cần dev server có proxy /api tới backend local để ghi HAR lần đầu.
//   VISUAL_RECORD=1 npx playwright test -c playwright.visual.config.js --update-snapshots
//   npx playwright test -c playwright.visual.config.js
// VISUAL_STRICT=1 đặt ngưỡng 0 để báo đúng tỉ lệ điểm ảnh lệch của từng trang.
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

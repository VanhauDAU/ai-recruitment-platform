import { defineConfig, devices } from '@playwright/test'

const playwrightPort = process.env.PLAYWRIGHT_PORT || '5173'
const playwrightBaseUrl = `http://127.0.0.1:${playwrightPort}`

const webServerMode = process.env.PLAYWRIGHT_WEB_SERVER === 'preview' ? 'preview' : 'dev'
const webServerCommand = webServerMode === 'preview'
  ? `npm run build && npm run preview -- --host 127.0.0.1 --port ${playwrightPort} --strictPort`
  : `npm run dev -- --host 127.0.0.1 --port ${playwrightPort}`

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: process.env.CI ? 10_000 : 5_000 },
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: playwrightBaseUrl,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'tablet-chromium',
      grep: /@responsive/,
      use: { viewport: { width: 834, height: 1112 }, hasTouch: true },
    },
    { name: 'mobile-chromium', grep: /@responsive/, use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: webServerCommand,
    url: playwrightBaseUrl,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})

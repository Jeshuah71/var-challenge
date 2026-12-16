import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against the production build, served by `vite preview`
 * at the same /var-challenge/ path GitHub Pages uses.
 *
 * Two projects: a laptop-sized desktop Chromium, and a phone-sized mobile
 * Chromium with touch (390 × 844 at 3×).
 */
const PORT = 4173
export const BASE_URL = `http://localhost:${PORT}/var-challenge/`

export default defineConfig({
  testDir: 'e2e',
  // The screenshot tour runs only on request (npm run screenshots).
  testIgnore: process.env.SCREENSHOTS ? [] : ['**/screenshots.spec.ts'],
  timeout: 90_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})

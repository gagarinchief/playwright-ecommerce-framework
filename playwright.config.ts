import { defineConfig } from '@playwright/test'
import { shop } from './src/config'

const ci = !!process.env.CI

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  failOnFlakyTests: ci,
  workers: ci ? 2 : 4,
  timeout: 40_000,
  expect: { timeout: 8000 },
  reporter: [[ci ? 'github' : 'list'], ['html', { open: 'never' }], ['./src/report/summary.ts']],
  use: {
    baseURL: shop.web,
    testIdAttribute: 'data-test',
    locale: 'en-US',
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'api', testDir: './tests/api', use: { baseURL: shop.api } },
    ...(['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({
      name: browserName,
      testDir: './tests/browser',
      use: { browserName },
    })),
  ],
})

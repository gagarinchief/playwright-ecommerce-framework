import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  // The inventory delta and the ordered replay tests need exclusive ownership of the demo stream.
  workers: 1,
  timeout: 60000,
  projects: [
    { name: 'sql', testDir: './tests/sql' },
    { name: 'events', testDir: './tests/events', use: { browserName: 'chromium' } },
  ],
})

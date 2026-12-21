import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const path = '/Finance-simulator-onepage/'
const baseURL = 'http://127.0.0.1:4173' + path
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 40000,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'pl-PL',
    launchOptions: existsSync('/usr/bin/chromium') ? { executablePath: '/usr/bin/chromium' } : {},
    screenshot: 'only-on-failure',
  },
  webServer: {
    command:
      'npm run build -- --outDir dist-e2e && npm run preview -- --outDir dist-e2e --host 127.0.0.1 --port 4173 --strictPort',
    env: { BASE_PATH: path },
    url: baseURL,
    timeout: 120000,
  },
})

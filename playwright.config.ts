import { defineConfig, devices } from '@playwright/test';
import 'dotenv/config';
import { resolveTarget } from './support/env';

const target = resolveTarget();

/**
 * CommerceQA — main Playwright configuration.
 * See README.md for every environment variable this file reads.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI, // a stray test.only() fails the CI run
  retries: process.env.CI ? 1 : 0, // retried passes are reported as "flaky", never hidden
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 7_000 },

  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
    ['junit', { outputFile: 'reports/junit.xml' }],
  ],

  use: {
    baseURL: target.baseURL,
    testIdAttribute: 'data-testid',
    // Debug artefacts are kept only for failing tests to keep runs fast and reports small.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],

  // Start the local demo store automatically unless BASE_URL points at an already running app.
  webServer: target.startLocalServer
    ? {
        command: 'node demo-store/server.js',
        url: `${target.baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
        env: {
          PORT: String(target.port),
          DEMO_USER_EMAIL: target.user.email,
          DEMO_USER_PASSWORD: target.user.password,
          DEMO_USER_NAME: target.user.name,
        },
      }
    : undefined,
});

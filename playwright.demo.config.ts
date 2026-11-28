import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

/**
 * Defect demonstration suite.
 *
 * Runs ./demo only, on Chromium only, and writes to its own report folder so it
 * never mixes with the main regression results. The test in ./demo is EXPECTED
 * to fail: it exposes a real, intentionally planted bug in the demo store.
 *
 *   npm run test:demo-defect
 *   npm run report:demo
 */
export default defineConfig({
  ...baseConfig,
  testDir: './demo',
  retries: 0,
  outputDir: 'test-results-demo',
  projects: baseConfig.projects?.filter((p) => p.name === 'chromium'),
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-demo', open: 'never' }]],
  use: {
    ...baseConfig.use,
    // Always keep artefacts here so the defect report is fully illustrated.
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
});

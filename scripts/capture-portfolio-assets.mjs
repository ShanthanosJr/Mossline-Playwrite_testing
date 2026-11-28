/**
 * Captures genuine portfolio screenshots from the real app and the real reports.
 *
 * Prerequisites (run first, in this order):
 *   npx playwright test 2>&1 | tee portfolio-assets/test-run-output.txt
 *   npm run test:demo-defect > portfolio-assets/defect-demo-output.txt 2>&1
 * Then:
 *   npm run portfolio:capture
 *
 * Nothing here is mocked: app screenshots come from a live demo-store process and
 * report screenshots come from the HTML reports those test runs produced.
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'portfolio-assets', 'screenshots');
mkdirSync(out, { recursive: true });

const PORT = 4190;
const APP = `http://localhost:${PORT}`;
const viewport = { width: 1440, height: 900 };

for (const required of ['playwright-report/index.html', 'playwright-report-demo/index.html', 'portfolio-assets/test-run-output.txt']) {
  if (!existsSync(path.join(root, required))) throw new Error(`Missing ${required} — run the test suites first (see header comment).`);
}

// Strip machine-specific absolute paths from the saved console logs before publishing them.
for (const log of ['test-run-output.txt', 'defect-demo-output.txt']) {
  const file = path.join(root, 'portfolio-assets', log);
  if (existsSync(file)) writeFileSync(file, readFileSync(file, 'utf8').split(root + path.sep).join('').split(root).join('.'));
}

const server = spawn(process.execPath, ['demo-store/server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT) } });
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => String(d).includes('running') && resolve());
  server.on('exit', (code) => reject(new Error(`demo store exited early (${code})`)));
});

const browser = await chromium.launch();
try {
  // Redact the local absolute project path (it contains the OS username) from report text.
  const redactPaths = (page) =>
    page.evaluate((rootPath) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.nodeValue.includes(rootPath)) n.nodeValue = n.nodeValue.split(rootPath).join('.');
      }
    }, root);

  const shot = async (page, name, opts = {}) => {
    await redactPaths(page);
    await page.screenshot({ path: path.join(out, name), ...opts });
    console.log(`saved screenshots/${name}`);
  };

  // --- Application under test ------------------------------------------------
  const app = await browser.newPage({ viewport });
  await app.goto(`${APP}/`);
  await app.getByTestId('product-card').nth(11).waitFor();
  await app.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  await shot(app, '01-app-home.png');
  await app.locator('#catalog').screenshot({ path: path.join(out, '01b-app-product-grid.png') });
  console.log('saved screenshots/01b-app-product-grid.png');

  await app.getByLabel('Category').selectOption('Workspace');
  await app.getByText('4 products').waitFor();
  await app.locator('#catalog').scrollIntoViewIfNeeded();
  await app.evaluate(() => document.getElementById('catalog').scrollIntoView());
  await shot(app, '02-app-filtered-catalog.png');

  await app.request.post(`${APP}/api/auth/login`, { data: { email: 'demo@commerceqa.test', password: 'Demo@12345' } });
  for (const name of ['Brass Task Lamp', 'Wool Felt Desk Mat']) {
    await app.getByTestId('product-card').filter({ hasText: name }).getByRole('button', { name: 'Add to cart' }).click();
  }
  await app.goto(`${APP}/cart`);
  await app.getByTestId('cart-item').first().waitFor();
  await shot(app, '03-app-cart.png');

  await app.goto(`${APP}/checkout`);
  await app.getByRole('button', { name: 'Place order' }).click();
  await app.getByRole('alert').filter({ hasText: 'Please fix' }).waitFor();
  await app.evaluate(() => window.scrollTo(0, 0));
  await shot(app, '04-app-checkout-validation.png');
  await app.close();

  // --- Main HTML report ---------------------------------------------------------
  const report = await browser.newPage({ viewport });
  await report.goto(pathToFileURL(path.join(root, 'playwright-report/index.html')).href);
  await report.getByText('TC-01 successful user login').first().waitFor();
  await shot(report, '05-html-report-overview.png', { fullPage: true });

  await report.getByRole('link', { name: /TC-09 checkout form validation/ }).first().click();
  await report.getByText('submitting an empty form flags every required field').waitFor();
  await shot(report, '06-html-report-test-steps.png', { fullPage: true });
  await report.close();

  // --- Defect demo report -------------------------------------------------------
  const demo = await browser.newPage({ viewport });
  await demo.goto(pathToFileURL(path.join(root, 'playwright-report-demo/index.html')).href);
  await demo.getByText('DEMO-01').first().waitFor();
  await shot(demo, '07-defect-report-overview.png');
  await demo.getByRole('link', { name: /DEMO-01/ }).first().click();
  await demo.getByText('Received').first().waitFor();
  await shot(demo, '08-defect-report-failure-detail.png', { fullPage: true });
  await demo.close();

  // --- Console output rendered as an image (text is the unmodified captured log) --
  const term = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const log = readFileSync(path.join(root, 'portfolio-assets/test-run-output.txt'), 'utf8');
  const escape = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  await term.setContent(`<!doctype html><html><body style="margin:0;background:#0b110e;padding:28px">
    <div style="border:1px solid #2a3530;border-radius:12px;overflow:hidden;font:13px/1.55 ui-monospace,Menlo,monospace">
      <div style="background:#131b17;padding:10px 14px;color:#a0aca4">Terminal — commerce-qa</div>
      <pre style="margin:0;padding:18px;color:#edf1ea;white-space:pre-wrap">${escape(log)
        .replace(/✓/g, '<span style="color:#c8f169">✓</span>')
        .replace(/(\d+ passed)/g, '<b style="color:#c8f169">$1</b>')}</pre></div></body></html>`);
  await shot(term, '00-terminal-test-run.png', { fullPage: true });
  await term.close();
} finally {
  await browser.close();
  server.kill();
}

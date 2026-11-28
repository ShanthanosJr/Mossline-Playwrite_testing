# Portfolio assets

Everything here is captured from real runs: no mock-ups and no edited numbers.
Regenerate after any change:

```bash
npx playwright test 2>&1 | tee portfolio-assets/test-run-output.txt
npm run test:demo-defect > portfolio-assets/defect-demo-output.txt 2>&1
npm run portfolio:capture
```

The capture script ([`scripts/capture-portfolio-assets.mjs`](../scripts/capture-portfolio-assets.mjs)) starts the
demo store, drives it with Playwright, and opens the generated HTML reports. Its only edit to captured content is
replacing the local absolute project path (which contains the OS username) with `.`.

| File | What it shows |
| --- | --- |
| `screenshots/00-terminal-test-run.png` | Console output of the full 30-test run, rendered from `test-run-output.txt` |
| `screenshots/01-app-home.png` | Application under test: Mossline home page (hero + values) |
| `screenshots/01b-app-product-grid.png` | Full product grid with all 12 product illustrations |
| `screenshots/02-app-filtered-catalog.png` | Catalog filtered to *Workspace* |
| `screenshots/03-app-cart.png` | Cart with items, quantities and order summary |
| `screenshots/04-app-checkout-validation.png` | Checkout validation errors (what TC-09 asserts) |
| `screenshots/05-html-report-overview.png` | Playwright HTML report: 30 passed across 3 browsers |
| `screenshots/06-html-report-test-steps.png` | TC-09 detail with named `test.step` sections |
| `screenshots/07-defect-report-overview.png` | Defect demo report: 1 failed, 2 passed |
| `screenshots/08-defect-report-failure-detail.png` | DEMO-01 failure: expected vs received, call log, screenshot, trace, video |
| `test-run-output.txt` | Raw console output of the main suite |
| `defect-demo-output.txt` | Raw console output of the defect demo suite |

## Representative code

* Page object: [`pages/CartPage.ts`](../pages/CartPage.ts): role/label-based locators scoped to a cart row
* Fixtures: [`support/fixtures.ts`](../support/fixtures.ts): page objects injected into tests, plus API sign-in
* Scenario with steps: [`tests/checkout.spec.ts`](../tests/checkout.spec.ts): validation, accessibility state, focus, success path
* Safety guard: [`support/env.ts`](../support/env.ts): refuses to run against non-test hosts
* Defect demo with controls: [`demo/free-shipping-defect.spec.ts`](../demo/free-shipping-defect.spec.ts)
* CI: [`.github/workflows/playwright.yml`](../.github/workflows/playwright.yml): per-browser matrix, artefact upload

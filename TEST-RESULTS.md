# Test Results & Failure Triage

Recorded on **2026-11-28** while building the suite (the demo store was renamed from *Kiln & Field* to *Mossline* and given product images part-way through; test logic did not change apart from the order-number prefix `KF-` → `ML-`). Every number below comes from an actual run; the raw console
output of the final runs is saved in [`portfolio-assets/test-run-output.txt`](portfolio-assets/test-run-output.txt)
and [`portfolio-assets/defect-demo-output.txt`](portfolio-assets/defect-demo-output.txt).

**Environment:** macOS (Darwin 25.5), Node.js 24.6.0, Playwright 1.65.1, local demo store, 4 workers.
## GitHub Actions — first CI run

[Run 46160022440](https://github.com/ShanthanosJr/Mossline-Playwrite_testing/actions/runs/46160022440), triggered by
the initial push to `main` on 2026-11-28 (ubuntu-latest, Node 22, one job per browser):

| Job | Result | Duration |
| --- | --- | --- |
| E2E (chromium) | ✅ Success | 35 s |
| E2E (firefox) | ✅ Success | 72 s |
| E2E (webkit) | ✅ Success | 52 s |
| Defect demo | Skipped (runs only on manual dispatch) | — |

Durations are job wall-clock times (install + type-check + tests), taken from the GitHub API. Job-level status only:
whether any test needed its single CI retry (reported as "flaky") is visible in each job's `playwright-report-<browser>`
artefact, which was not inspected here.

## Main regression suite — `npx playwright test`

| Run | Tests | Passed | Failed | Flaky | Wall time |
| --- | --- | --- | --- | --- | --- |
| First full run | 30 (10 scenarios × 3 browsers) | 30 | 0 | 0 | 22.0 s |
| Stability check (`--repeat-each=5`) | 150 | 150 | 0 | 0 | 50.5 s |
| Final run before rebrand | 30 | 30 | 0 | 0 | 10.2 s |
| Stability check after rebrand + product images (`--repeat-each=3`) | 90 | 90 | 0 | 0 | 31.4 s |
| Run after rebrand (superseded) | 30 | 30 | 0 | 0 | 12.1 s |
| Final run (report + screenshots, after fixture step-label fix) | 30 | 30 | 0 | 0 | 11.2 s |

No failures occurred in the main suite, so there was nothing to triage there. The 5× repeat run was done to check
for flakiness (timing-sensitive debounced search and async cart totals); it found none in that run. That's
evidence, not a guarantee: CI machines are slower and may behave differently.

## Defect demonstration suite — `npm run test:demo-defect`

| Test | Result | Classification |
| --- | --- | --- |
| DEMO-01 cart of exactly $150.00 qualifies for free shipping | ❌ Failed (expected) | **Application defect** |
| DEMO-02 control: $149.00 cart is charged shipping | ✅ Passed | — |
| DEMO-03 control: $151.00 cart ships free | ✅ Passed | — |

### DEMO-01 triage

```
Locator:  getByTestId('cart-shipping')
Expected: "Free"
Received: "$9.95"
```

**Is it the application or the test?** The application.

1. The expected value comes from the business rule the store itself displays: *"Free shipping on orders of $150.00 or more."*
2. The control tests on either side of the boundary pass, so cart behaviour, locators and the price maths are correct.
3. The failure screenshot shows Subtotal **$150.00**, Shipping **$9.95**, Total **$159.95**.
4. Root cause in `demo-store/server.js` → `calculateTotals()`: `subtotal > FREE_SHIPPING_THRESHOLD` should be `>=`.

**Severity:** Medium. Customers at exactly the threshold are overcharged $9.95, contrary to the advertised policy.
The bug is intentionally left in place so the demo stays reproducible.

## Issues found and fixed during development

These are real problems found while building and checking the suite, not test failures:

| Issue | Origin | Fix |
| --- | --- | --- |
| `tsc` rejected `moduleResolution: "node"` (removed in TypeScript 7) | Project config | Switched to `module: "preserve"` / `moduleResolution: "bundler"` |
| On checkout, focusing the first invalid field scrolled it underneath the sticky header | Application (UX) | Added `scroll-margin-top` to form inputs |
| Empty checkout state was rendered inside a hidden container | Application | Un-hide the container when the cart is empty |
| Report step for API sign-in read "API sign-in failed with HTTP 200" on a passing test (Playwright uses an assertion's custom message as the step title) | Test code | Reworded to "API sign-in returns HTTP 200" |

# CommerceQA — Automated Web Application Testing

End-to-end test automation for an e-commerce web application, built with **Playwright** and **TypeScript**.
It covers the journeys that matter to a store's revenue — sign-in, registration, search, filtering, cart and
checkout — across **Chromium, Firefox and WebKit**, with debugging artefacts, HTML reports and CI on GitHub Actions.

![Mossline demo store](portfolio-assets/screenshots/01-app-home.png)

| Technology | Purpose |
| --- | --- |
| Playwright | Browser automation across Chromium, Firefox and WebKit |
| TypeScript | Type-safe test code and page objects |
| Node.js | Execution environment (and the bundled demo store) |
| Playwright HTML Reporter | Visual test reports with steps, screenshots, video and traces |
| GitHub Actions | Automated test execution on every push and pull request |
| GitHub | Version control |

---

## What is being tested

This repository ships with **Mossline**, a small demo store in [`demo-store/`](demo-store/) that acts as the
application under test. It is a real (if small) web app — a Node.js HTTP server with a JSON API, cookie-based
sessions and a vanilla-JS frontend — so the tests exercise genuine HTTP, auth and browser behaviour. Brand, copy and
product illustrations (`demo-store/public/images/products/*.svg`) are original to this project; the visual style is
only loosely inspired by modern dark editorial sites.

* **Isolated test data.** All users, sessions and orders live in memory and are wiped every time the server starts.
* **No payments.** There is no payment provider. Checkout collects shipping details only; orders are simulated.
* **Unique data per test.** New accounts use generated `@commerceqa.test` addresses (a reserved TLD), so parallel
  runs never collide and no email can reach a real inbox.
* **Production guard.** [`support/env.ts`](support/env.ts) refuses to run against any host that isn't `localhost`,
  `*.localhost`, `*.test`, or explicitly listed in `ALLOWED_TEST_HOSTS`.

To point the suite at your own app, set `BASE_URL` and adapt the page objects in [`pages/`](pages/) to its markup.

## Test scenarios

| ID | Scenario | Spec | What it proves |
| --- | --- | --- | --- |
| TC-01 | Successful user login | `auth.spec.ts` | Valid credentials sign in and the header reflects the session |
| TC-02 | Invalid login validation | `auth.spec.ts` | Wrong password → HTTP 401, clear error, password cleared, still signed out |
| TC-03 | User registration | `auth.spec.ts` | New account is created, signed in, and works again after sign-out |
| TC-04 | Product search | `products.spec.ts` | Only matching products are shown; URL is shareable; empty state for no matches |
| TC-05 | Product filtering | `products.spec.ts` | Category filter, price sort order, and reset back to the full catalog |
| TC-06 | Add product to cart | `cart.spec.ts` | Toast, header badge and cart contents/subtotal are correct |
| TC-07 | Update cart quantity | `cart.spec.ts` | Typed quantity and `+` stepper recalculate line total, shipping and total |
| TC-08 | Remove product from cart | `cart.spec.ts` | Items are removed, totals update, empty state persists after reload |
| TC-09 | Checkout form validation | `checkout.spec.ts` | Required + format rules, `aria-invalid`, focus management, then a valid simulated order |
| TC-10 | User logout | `auth.spec.ts` | UI signs out, server session is destroyed, protected checkout redirects to sign-in |

Each scenario runs in all three browsers: **10 scenarios × 3 browsers = 30 test runs.**

Results of the runs made while building this project are recorded in [`TEST-RESULTS.md`](TEST-RESULTS.md).

## Project structure

```
commerce-qa/
├── tests/                      # The 10 end-to-end scenarios
│   ├── auth.spec.ts            #   TC-01, 02, 03, 10
│   ├── products.spec.ts        #   TC-04, 05
│   ├── cart.spec.ts            #   TC-06, 07, 08
│   └── checkout.spec.ts        #   TC-09
├── demo/
│   └── free-shipping-defect.spec.ts   # Deliberately failing defect demonstration
├── pages/                      # Page Object Model
│   ├── components/Header.ts
│   ├── LoginPage.ts  RegisterPage.ts  ProductsPage.ts  CartPage.ts  CheckoutPage.ts
├── support/
│   ├── fixtures.ts             # Custom test fixtures: page objects, API sign-in
│   ├── env.ts                  # Env vars + production safety guard
│   └── data.ts                 # Unique test data generators
├── demo-store/                 # Application under test (zero dependencies)
├── scripts/capture-portfolio-assets.mjs
├── portfolio-assets/           # Genuine screenshots + captured console output
├── .github/workflows/playwright.yml
├── playwright.config.ts        # Main config (3 browsers)
├── playwright.demo.config.ts   # Defect-demo config (Chromium, separate report)
├── .env.example
└── package.json
```

## Prerequisites

* **Node.js 18 or newer** (developed on Node 24, CI uses Node 22)
* npm
* ~1 GB free disk space for the Playwright browsers

## Installation

```bash
npm install
```

```bash
npx playwright install chromium firefox webkit
```

On Linux CI machines add `--with-deps` to install system libraries.

Optionally copy the environment template (everything has working defaults):

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `BASE_URL` | *(empty)* | Empty → Playwright starts the demo store itself. Set it to test an already-running app. |
| `PORT` | `4173` | Port for the auto-started demo store |
| `ALLOWED_TEST_HOSTS` | *(empty)* | Extra comma-separated hosts that are safe to test (staging only) |
| `TEST_USER_NAME` / `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` | demo account | Seeded account used by login/logout/checkout tests |

## Running the tests

| Command | What it does |
| --- | --- |
| `npm test` | Full suite, all three browsers, headless |
| `npm run test:chromium` | Chromium only (fastest feedback) |
| `npm run test:headed` | Chromium in a visible browser window |
| `npm run test:ui` | Playwright UI mode — watch, time-travel and re-run tests |
| `npx playwright test --grep @smoke` | Only the smoke-tagged tests |
| `npx playwright test tests/cart.spec.ts` | One spec file |
| `npm run typecheck` | TypeScript check of all test code |
| `npm run start:store` | Run the demo store manually at http://localhost:4173 |

You do **not** need to start the store first — Playwright's `webServer` starts it, waits for `/api/health`, and
stops it afterwards.

## Reports and debugging artefacts

```bash
npm run report
```

Every run writes:

* `playwright-report/` — interactive HTML report (steps, timings, errors, attachments)
* `reports/results.json` and `reports/junit.xml` — machine-readable results for dashboards/CI
* `test-results/` — for **failing** tests only: screenshot, video (`.webm`) and a trace (`trace.zip`)

Open a trace to step through a failure action-by-action, with DOM snapshots, console and network:

```bash
npx playwright show-trace test-results/<test-folder>/trace.zip
```

## Defect demonstration suite

[`demo/free-shipping-defect.spec.ts`](demo/free-shipping-defect.spec.ts) shows how the suite catches and reports a
real bug. The store promises *"Free shipping on orders of $150.00 or more"*, but a planted boundary bug in
[`demo-store/server.js`](demo-store/server.js) uses `>` instead of `>=`.

```bash
npm run test:demo-defect
```

```bash
npm run report:demo
```

* `DEMO-01` — a cart of exactly **$150.00** expects free shipping → **fails** (`Expected "Free"`, `Received "$9.95"`)
* `DEMO-02` — control: **$149.00** is charged shipping → passes
* `DEMO-03` — control: **$151.00** ships free → passes

The passing controls are what make this an *application* defect rather than a *test* defect: the cart, locators
and arithmetic all work; only the exact boundary is wrong. This suite is kept out of `npm test` and the default CI
run on purpose; it can be triggered in GitHub Actions via **Run workflow → run_defect_demo**.

![Defect report](portfolio-assets/screenshots/08-defect-report-failure-detail.png)

## Continuous integration

[`.github/workflows/playwright.yml`](.github/workflows/playwright.yml) runs on every push to `main`/`master`, every
pull request, and on demand:

* one parallel job per browser (`chromium`, `firefox`, `webkit`) with `fail-fast: false`
* type-check before tests; `forbidOnly` stops a stray `test.only` from reaching main
* 1 retry in CI — a test that passes on retry is reported as **flaky**, not hidden
* HTML report + JSON/JUnit uploaded as artefacts on every run; traces/videos/screenshots uploaded on failure

For a real staging environment, put credentials in **repository secrets** and reference them as
`${{ secrets.TEST_USER_PASSWORD }}` instead of the inline demo values.

## Design decisions

* **User-facing locators first** — `getByRole`, `getByLabel` and visible text; `data-testid` only for values with no
  accessible name (prices, counts). Tests break when the user experience breaks, not when CSS classes change.
* **No fixed waits** — no `waitForTimeout` anywhere. All synchronisation is via auto-waiting web-first assertions
  (`toHaveText`, `toHaveURL`, `expect.poll`), so debounced search and async totals are handled reliably.
* **Page Object Model** — selectors live in `pages/`; specs read like test cases.
* **Fast, honest setup** — tests that only *need* a session sign in via the API (`signIn` fixture); the login UI
  itself is tested by TC-01/02/03.
* **`test.step`** groups multi-stage scenarios so the HTML report reads like a test script.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Executable doesn't exist at …/ms-playwright/…` | Run `npx playwright install chromium firefox webkit` |
| `Error: http://localhost:4173 is already used` | Another process owns the port. Stop it, or set `PORT=4180` |
| `CommerceQA refuses to run against "…"` | `BASE_URL` points to a non-test host. Use a staging host and add it to `ALLOWED_TEST_HOSTS` |
| WebKit fails to launch on Linux | Install system deps: `npx playwright install --with-deps webkit` |
| A test fails only in CI | Download the `test-results-<browser>` artefact and open `trace.zip` with `npx playwright show-trace` |
| Locally, stale data from a manually started store | Tests reuse a running store locally; restart it (or stop it) for a clean in-memory state |
| Want to watch a test | `npm run test:headed` or `npm run test:ui` |

## Portfolio assets

[`portfolio-assets/`](portfolio-assets/) contains genuine screenshots of the app, the HTML reports and the defect
report, plus the raw console output of the runs. Regenerate them with `npm run portfolio:capture`
(see [`portfolio-assets/README.md`](portfolio-assets/README.md)).

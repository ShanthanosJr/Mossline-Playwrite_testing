import { test as base, expect, type Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { ProductsPage } from '../pages/ProductsPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { testUser, type TestUser } from './env';

interface Fixtures {
  loginPage: LoginPage;
  registerPage: RegisterPage;
  productsPage: ProductsPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  user: TestUser;
  /** Signs the seeded test user in through the API (fast, no UI) for tests that only need a session. */
  signIn: () => Promise<void>;
}

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  productsPage: async ({ page }, use) => use(new ProductsPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  user: async ({}, use) => use(testUser()),
  signIn: async ({ page, user }, use) => {
    await use(() => signInViaApi(page, user));
  },
});

/** page.request shares the browser context's cookie jar, so the UI is signed in afterwards. */
export async function signInViaApi(page: Page, user: TestUser): Promise<void> {
  const response = await page.request.post('/api/auth/login', {
    data: { email: user.email, password: user.password },
  });
  expect(response.ok(), `API sign-in failed with HTTP ${response.status()}`).toBeTruthy();
}

export { expect };

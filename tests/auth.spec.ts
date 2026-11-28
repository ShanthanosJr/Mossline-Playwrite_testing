import { test, expect } from '../support/fixtures';
import { uniqueEmail } from '../support/data';

test.describe('Authentication', () => {
  test('TC-01 successful user login @smoke', async ({ page, loginPage, user }) => {
    await loginPage.goto();
    await loginPage.login(user.email, user.password);

    await expect(page).toHaveURL('/');
    await expect(loginPage.header.greeting).toHaveText(`Signed in as ${user.name}`);
    await expect(loginPage.header.signOutButton).toBeVisible();
    await expect(loginPage.header.signInLink).toBeHidden();
  });

  test('TC-02 invalid login is rejected with a clear message', async ({ page, loginPage, user }) => {
    await loginPage.goto();

    const responsePromise = page.waitForResponse('**/api/auth/login');
    await loginPage.login(user.email, 'definitely-the-wrong-password1');
    const response = await responsePromise;

    expect(response.status()).toBe(401);
    await expect(loginPage.errorAlert).toHaveText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login$/);
    await expect(loginPage.passwordInput, 'password field is cleared after a failed attempt').toHaveValue('');
    await expect(loginPage.header.signInLink).toBeVisible();
    await expect(loginPage.header.greeting).toBeHidden();
  });

  test('TC-03 new user can register and then sign in with the new account', async ({ page, registerPage, loginPage }) => {
    const newUser = { name: 'Riley Registration', email: uniqueEmail('register'), password: 'Sh0pper-pass' };

    await test.step('register a brand-new account', async () => {
      await registerPage.goto();
      await registerPage.register(newUser);
      await expect(page).toHaveURL('/');
      await expect(registerPage.header.greeting).toHaveText(`Signed in as ${newUser.name}`);
    });

    await test.step('sign out and sign back in with the new credentials', async () => {
      await registerPage.header.signOut();
      await expect(registerPage.header.signInLink).toBeVisible();
      await loginPage.goto();
      await loginPage.login(newUser.email, newUser.password);
      await expect(loginPage.header.greeting).toHaveText(`Signed in as ${newUser.name}`);
    });
  });

  test('TC-10 user logout ends the session @smoke', async ({ page, productsPage, signIn, user }) => {
    await signIn();
    await productsPage.goto();
    await expect(productsPage.header.greeting).toHaveText(`Signed in as ${user.name}`);

    await productsPage.header.signOut();

    await expect(productsPage.header.signInLink).toBeVisible();
    await expect(productsPage.header.greeting).toBeHidden();

    await test.step('server-side session is gone', async () => {
      const me = await page.request.get('/api/auth/me');
      expect(await me.json()).toEqual({ user: null });
    });

    await test.step('protected checkout now redirects to sign-in', async () => {
      await page.goto('/checkout');
      await expect(page).toHaveURL('/login?next=/checkout');
    });
  });
});

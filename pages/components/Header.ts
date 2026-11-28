import type { Locator, Page } from '@playwright/test';

/** Site header shared by every page: auth state and cart badge. */
export class Header {
  readonly greeting: Locator;
  readonly signInLink: Locator;
  readonly createAccountLink: Locator;
  readonly signOutButton: Locator;
  readonly cartLink: Locator;
  readonly cartCount: Locator;

  constructor(page: Page) {
    const root = page.locator('header');
    this.greeting = root.getByTestId('user-greeting');
    this.signInLink = root.getByRole('link', { name: 'Sign in' });
    this.createAccountLink = root.getByRole('link', { name: 'Create account' });
    this.signOutButton = root.getByRole('button', { name: 'Sign out' });
    this.cartLink = root.getByTestId('cart-link');
    this.cartCount = root.getByTestId('cart-count');
  }

  async signOut(): Promise<void> {
    await this.signOutButton.click();
  }
}

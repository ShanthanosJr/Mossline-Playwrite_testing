import type { Locator, Page } from '@playwright/test';
import { Header } from './components/Header';

export class LoginPage {
  readonly header: Header;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  constructor(private readonly page: Page) {
    this.header = new Header(page);
    const form = page.locator('#login-form');
    this.emailInput = form.getByLabel('Email');
    this.passwordInput = form.getByLabel('Password');
    this.submitButton = form.getByRole('button', { name: 'Sign in' });
    this.errorAlert = form.getByRole('alert');
  }

  async goto(): Promise<void> {
    await this.page.goto('/login');
  }

  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}

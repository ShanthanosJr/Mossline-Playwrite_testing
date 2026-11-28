import type { Locator, Page } from '@playwright/test';
import { Header } from './components/Header';

export interface Registration {
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export class RegisterPage {
  readonly header: Header;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;
  readonly errorAlert: Locator;

  constructor(private readonly page: Page) {
    this.header = new Header(page);
    const form = page.locator('#register-form');
    this.nameInput = form.getByLabel('Full name');
    this.emailInput = form.getByLabel('Email');
    this.passwordInput = form.getByLabel('Password', { exact: true });
    this.confirmPasswordInput = form.getByLabel('Confirm password');
    this.submitButton = form.getByRole('button', { name: 'Create account' });
    this.errorAlert = form.getByRole('alert');
  }

  async goto(): Promise<void> {
    await this.page.goto('/register');
  }

  async register(data: Registration): Promise<void> {
    await this.nameInput.fill(data.name);
    await this.emailInput.fill(data.email);
    await this.passwordInput.fill(data.password);
    await this.confirmPasswordInput.fill(data.confirmPassword ?? data.password);
    await this.submitButton.click();
  }
}

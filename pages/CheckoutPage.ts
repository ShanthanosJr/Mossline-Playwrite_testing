import type { Locator, Page } from '@playwright/test';
import { Header } from './components/Header';

export interface ShippingDetails {
  fullName: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
}

type Field = keyof ShippingDetails;

const LABELS: Record<Field, string> = {
  fullName: 'Full name',
  email: 'Email',
  address: 'Street address',
  city: 'City',
  postalCode: 'Postal code',
};

export class CheckoutPage {
  readonly header: Header;
  readonly form: Locator;
  readonly formAlert: Locator;
  readonly placeOrderButton: Locator;
  readonly paymentNotice: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.header = new Header(page);
    this.form = page.locator('#checkout-form');
    this.formAlert = this.form.getByRole('alert');
    this.placeOrderButton = this.form.getByRole('button', { name: 'Place order' });
    this.paymentNotice = page.getByTestId('payment-notice');
    this.total = page.getByTestId('cart-total');
  }

  async goto(): Promise<void> {
    await this.page.goto('/checkout');
  }

  input(field: Field): Locator {
    return this.form.getByLabel(LABELS[field], { exact: true });
  }

  /** Error text linked to the field through aria-describedby. */
  error(field: Field): Locator {
    return this.form.locator(`#err-${field}`);
  }

  async fill(details: Partial<ShippingDetails>): Promise<void> {
    for (const [field, value] of Object.entries(details) as [Field, string][]) {
      await this.input(field).fill(value);
    }
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }
}

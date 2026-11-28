import type { Locator, Page } from '@playwright/test';
import { Header } from './components/Header';

export class CartPage {
  readonly header: Header;
  readonly items: Locator;
  readonly emptyState: Locator;
  readonly subtotal: Locator;
  readonly shipping: Locator;
  readonly total: Locator;
  readonly checkoutLink: Locator;

  constructor(readonly page: Page) {
    this.header = new Header(page);
    this.items = page.getByTestId('cart-item');
    this.emptyState = page.getByTestId('empty-cart');
    this.subtotal = page.getByTestId('cart-subtotal');
    this.shipping = page.getByTestId('cart-shipping');
    this.total = page.getByTestId('cart-total');
    this.checkoutLink = page.getByRole('link', { name: 'Proceed to checkout' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/cart');
  }

  item(productName: string): Locator {
    return this.items.filter({ has: this.page.getByRole('heading', { name: productName, exact: true }) });
  }

  quantityInput(productName: string): Locator {
    return this.page.getByRole('spinbutton', { name: `Quantity of ${productName}` });
  }

  lineTotal(productName: string): Locator {
    return this.item(productName).getByTestId('line-total');
  }

  async setQuantity(productName: string, quantity: number): Promise<void> {
    await this.quantityInput(productName).fill(String(quantity));
  }

  async increaseQuantity(productName: string): Promise<void> {
    await this.page.getByRole('button', { name: `Increase quantity of ${productName}` }).click();
  }

  async remove(productName: string): Promise<void> {
    await this.item(productName).getByRole('button', { name: 'Remove' }).click();
  }
}

import type { Locator, Page } from '@playwright/test';
import { Header } from './components/Header';

export class ProductsPage {
  readonly header: Header;
  readonly searchInput: Locator;
  readonly categorySelect: Locator;
  readonly sortSelect: Locator;
  readonly resultCount: Locator;
  readonly productCards: Locator;
  readonly productNames: Locator;
  readonly productCategories: Locator;
  readonly noResults: Locator;
  readonly toast: Locator;

  constructor(private readonly page: Page) {
    this.header = new Header(page);
    this.searchInput = page.getByRole('searchbox', { name: 'Search products' });
    this.categorySelect = page.getByLabel('Category');
    this.sortSelect = page.getByLabel('Sort by');
    this.resultCount = page.getByTestId('result-count');
    this.productCards = page.getByTestId('product-card');
    this.productNames = this.productCards.getByTestId('product-name');
    this.productCategories = this.productCards.getByTestId('product-category');
    this.noResults = page.getByTestId('no-results');
    this.toast = page.locator('#toast');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.productCards.first().waitFor();
  }

  async search(term: string): Promise<void> {
    await this.searchInput.fill(term);
    await this.searchInput.press('Enter');
  }

  async filterByCategory(category: string): Promise<void> {
    await this.categorySelect.selectOption({ label: category });
  }

  card(productName: string): Locator {
    return this.productCards.filter({ has: this.page.getByRole('heading', { name: productName, exact: true }) });
  }

  async addToCart(productName: string): Promise<void> {
    await this.card(productName).getByRole('button', { name: 'Add to cart' }).click();
  }

  /** Reads the visible prices as numbers, e.g. "$24.00" -> 24. */
  async prices(): Promise<number[]> {
    const texts = await this.productCards.getByTestId('product-price').allTextContents();
    return texts.map((t) => Number(t.replace(/[^0-9.]/g, '')));
  }
}

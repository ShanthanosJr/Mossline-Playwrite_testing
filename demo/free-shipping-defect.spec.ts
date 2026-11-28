import { test, expect } from '../support/fixtures';
import type { ProductsPage } from '../pages/ProductsPage';

/**
 * DEFECT DEMONSTRATION — DEMO-01 is EXPECTED TO FAIL.
 *
 * Requirement: "Free shipping on orders of $150.00 or more" (printed on the cart page).
 * The demo store contains a planted boundary bug: it only waives shipping when the
 * subtotal is strictly greater than $150, so a cart of exactly $150.00 is charged $9.95.
 *
 * Triage — why this is an APPLICATION defect, not a test defect:
 *   • the expected value comes from the business rule shown in the UI itself;
 *   • the control tests DEMO-02 ($149) and DEMO-03 ($151) pass, so the cart, the
 *     locators and the price maths all work — only the exact boundary is wrong.
 *
 * Run with:  npm run test:demo-defect   (report: npm run report:demo)
 */

async function fillCart(productsPage: ProductsPage, products: string[]) {
  await productsPage.goto();
  for (const name of products) await productsPage.addToCart(name);
  await expect(productsPage.header.cartCount).toHaveText(String(products.length));
}

test.describe('Defect demo: free-shipping boundary', () => {
  test('DEMO-01 a cart of exactly $150.00 qualifies for free shipping', async ({ productsPage, cartPage }) => {
    await fillCart(productsPage, ['Packable Rain Shell', 'Packable Rain Shell']); // 2 × $75.00

    await cartPage.goto();
    await expect(cartPage.subtotal).toHaveText('$150.00');
    await expect(cartPage.page.getByText('Free shipping on orders of $150.00 or more.')).toBeVisible();

    // Fails: the application shows "$9.95" here.
    await expect(cartPage.shipping, 'policy: orders of $150.00 or more ship free').toHaveText('Free');
    await expect(cartPage.total).toHaveText('$150.00');
  });

  test('DEMO-02 control: a $149.00 cart is charged shipping', async ({ productsPage, cartPage }) => {
    await fillCart(productsPage, ['Packable Rain Shell', 'Pour-Over Coffee Set', 'Field Notebook (3-pack)']); // 75 + 58 + 16

    await cartPage.goto();
    await expect(cartPage.subtotal).toHaveText('$149.00');
    await expect(cartPage.shipping).toHaveText('$9.95');
    await expect(cartPage.total).toHaveText('$158.95');
  });

  test('DEMO-03 control: a $151.00 cart ships free', async ({ productsPage, cartPage }) => {
    await fillCart(productsPage, ['Brass Task Lamp', 'Merino Crew Socks']); // 129 + 22

    await cartPage.goto();
    await expect(cartPage.subtotal).toHaveText('$151.00');
    await expect(cartPage.shipping).toHaveText('Free');
    await expect(cartPage.total).toHaveText('$151.00');
  });
});

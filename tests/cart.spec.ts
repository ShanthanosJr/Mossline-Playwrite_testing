import { test, expect } from '../support/fixtures';

test.describe('Shopping cart', () => {
  test.beforeEach(async ({ productsPage }) => {
    await productsPage.goto();
  });

  test('TC-06 add product to cart @smoke', async ({ productsPage, cartPage }) => {
    await productsPage.addToCart('Brass Task Lamp');

    await expect(productsPage.toast).toHaveText('Added Brass Task Lamp to cart');
    await expect(productsPage.header.cartCount).toHaveText('1');

    await cartPage.goto();
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item('Brass Task Lamp')).toBeVisible();
    await expect(cartPage.quantityInput('Brass Task Lamp')).toHaveValue('1');
    await expect(cartPage.subtotal).toHaveText('$129.00');
  });

  test('TC-07 update cart quantity recalculates totals', async ({ productsPage, cartPage }) => {
    await productsPage.addToCart('Stoneware Coffee Mug'); // $24.00
    await expect(productsPage.header.cartCount).toHaveText('1');
    await cartPage.goto();

    await test.step('type a new quantity', async () => {
      await cartPage.setQuantity('Stoneware Coffee Mug', 3);
      await expect(cartPage.lineTotal('Stoneware Coffee Mug')).toHaveText('$72.00');
      await expect(cartPage.subtotal).toHaveText('$72.00');
      await expect(cartPage.shipping).toHaveText('$9.95');
      await expect(cartPage.total).toHaveText('$81.95');
      await expect(cartPage.header.cartCount).toHaveText('3');
    });

    await test.step('use the + stepper', async () => {
      await cartPage.increaseQuantity('Stoneware Coffee Mug');
      await expect(cartPage.quantityInput('Stoneware Coffee Mug')).toHaveValue('4');
      await expect(cartPage.subtotal).toHaveText('$96.00');
      await expect(cartPage.header.cartCount).toHaveText('4');
    });
  });

  test('TC-08 remove product from cart', async ({ productsPage, cartPage }) => {
    await productsPage.addToCart('Stoneware Coffee Mug'); // $24.00
    await productsPage.addToCart('Merino Crew Socks'); // $22.00
    await expect(productsPage.header.cartCount).toHaveText('2');
    await cartPage.goto();
    await expect(cartPage.items).toHaveCount(2);

    await cartPage.remove('Stoneware Coffee Mug');
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item('Stoneware Coffee Mug')).toHaveCount(0);
    await expect(cartPage.subtotal).toHaveText('$22.00');

    await cartPage.remove('Merino Crew Socks');
    await expect(cartPage.emptyState).toContainText('Your cart is empty.');
    await expect(cartPage.header.cartCount).toHaveText('0');

    await test.step('empty cart survives a reload', async () => {
      await cartPage.goto();
      await expect(cartPage.emptyState).toBeVisible();
    });
  });
});

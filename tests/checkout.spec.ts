import { test, expect } from '../support/fixtures';
import { validShipping } from '../support/data';

test.describe('Checkout', () => {
  test('TC-09 checkout form validation blocks bad input and accepts valid details', async ({
    page,
    signIn,
    productsPage,
    checkoutPage,
  }) => {
    await signIn();
    await productsPage.goto();
    await productsPage.addToCart('Stoneware Coffee Mug'); // $24.00 + $9.95 shipping
    await expect(productsPage.header.cartCount).toHaveText('1');
    await checkoutPage.goto();
    await expect(checkoutPage.paymentNotice).toContainText('no payment is collected');

    await test.step('submitting an empty form flags every required field', async () => {
      await checkoutPage.placeOrder();
      await expect(checkoutPage.formAlert).toHaveText('Please fix 5 fields before placing your order.');
      await expect(checkoutPage.error('fullName')).toHaveText('Full name is required.');
      await expect(checkoutPage.error('email')).toHaveText('Email is required.');
      await expect(checkoutPage.error('address')).toHaveText('Street address is required.');
      await expect(checkoutPage.error('city')).toHaveText('City is required.');
      await expect(checkoutPage.error('postalCode')).toHaveText('Postal code is required.');
      await expect(checkoutPage.input('fullName')).toHaveAttribute('aria-invalid', 'true');
      await expect(checkoutPage.input('fullName'), 'focus moves to the first invalid field').toBeFocused();
      await expect(page).toHaveURL('/checkout');
    });

    await test.step('format rules reject a bad email and postal code', async () => {
      await checkoutPage.fill({ ...validShipping, email: 'not-an-email', postalCode: '12AB' });
      await checkoutPage.placeOrder();
      await expect(checkoutPage.formAlert).toHaveText('Please fix 2 fields before placing your order.');
      await expect(checkoutPage.error('email')).toHaveText('Enter a valid email address.');
      await expect(checkoutPage.error('postalCode')).toHaveText('Postal code must be 5 digits.');
      await expect(checkoutPage.error('fullName')).toBeEmpty();
      await expect(checkoutPage.input('city')).not.toHaveAttribute('aria-invalid', 'true');
      await expect(page).toHaveURL('/checkout');
    });

    await test.step('valid details place a simulated order', async () => {
      await checkoutPage.fill({ email: validShipping.email, postalCode: validShipping.postalCode });
      await checkoutPage.placeOrder();
      await expect(page).toHaveURL(/\/order\?id=ML-[0-9A-F]{6}$/);
      await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
      await expect(page.getByTestId('order-total')).toHaveText('$33.95');
      await expect(checkoutPage.header.cartCount).toHaveText('0');
    });
  });
});

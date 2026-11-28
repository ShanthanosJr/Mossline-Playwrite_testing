import { test, expect } from '../support/fixtures';

test.describe('Product catalog', () => {
  test.beforeEach(async ({ productsPage }) => {
    await productsPage.goto();
  });

  test('TC-04 product search returns only matching products @smoke', async ({ page, productsPage }) => {
    await productsPage.search('mug');

    await expect(productsPage.resultCount).toHaveText('2 products');
    await expect(productsPage.productNames).toHaveText([/mug/i, /mug/i]);
    await expect(page, 'search term is reflected in a shareable URL').toHaveURL('/?q=mug');

    await test.step('a search with no matches shows an empty state', async () => {
      await productsPage.search('teleporter');
      await expect(productsPage.noResults).toBeVisible();
      await expect(productsPage.resultCount).toHaveText('0 products');
      await expect(productsPage.productCards).toHaveCount(0);
    });
  });

  test('TC-05 product filtering by category and sorting by price', async ({ page, productsPage }) => {
    await productsPage.filterByCategory('Outdoor');

    await expect(productsPage.resultCount).toHaveText('3 products');
    await expect(productsPage.productCategories).toHaveText(['Outdoor', 'Outdoor', 'Outdoor']);
    await expect(page).toHaveURL('/?category=Outdoor');

    await test.step('sort the filtered list from low to high price', async () => {
      await productsPage.sortSelect.selectOption('price-asc');
      await expect(page).toHaveURL('/?category=Outdoor&sort=price-asc');
      await expect
        .poll(() => productsPage.prices(), { message: 'prices are in ascending order' })
        .toEqual([18, 34, 145]);
    });

    await test.step('resetting the filter shows the full catalog again', async () => {
      await productsPage.filterByCategory('All categories');
      await expect(productsPage.resultCount).toHaveText('12 products');
    });
  });
});

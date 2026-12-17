import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/ui-showcase');
});

test('button variants', async ({ page }) => {
  const section = page.getByTestId('button-showcase');

  await expect(section).toBeVisible();
  await expect(section).toHaveScreenshot('button-variants.png');
});

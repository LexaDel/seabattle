import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/ui-showcase');
});

test('input states', async ({ page }) => {
  const section = page.getByTestId('input-showcase');

  await expect(section).toBeVisible();
  await expect(section).toHaveScreenshot('input-states.png');
});

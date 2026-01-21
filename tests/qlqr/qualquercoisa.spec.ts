import { test, expect } from '@playwright/test';

test('Qualquercoisa', async ({ page }) => {
  // TODO: Implement test for Qualquercoisa
  await page.goto('https://example.com');
  await expect(page).toHaveTitle(/Example/);
});
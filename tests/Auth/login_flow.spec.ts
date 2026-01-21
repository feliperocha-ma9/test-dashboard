import { test, expect } from '@playwright/test';

test('Login Flow', async ({ page }) => {
  // TODO: Implement test for Login Flow
  await page.goto('https://example.com');
  await expect(page).toHaveTitle(/Example/);
});
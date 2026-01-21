import { test, expect } from '@playwright/test';

test('Login Fail', async ({ page }) => {
  // TODO: Implement test for Login Fail
  await page.goto('https://example.com');
  await expect(page).toHaveTitle(/Example/);
});
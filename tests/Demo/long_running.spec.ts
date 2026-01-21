import { test, expect } from '@playwright/test';

test('Headed Test Demo (5 seconds)', async ({ page }) => {
  console.log('Starting 5 second demo test...');
  
  // Go to a page
  await page.goto('https://playwright.dev/');
  
  // Wait for 5 seconds to allow the user to see the browser in headed mode
  await page.waitForTimeout(5000);
  
  // Basic assertion
  await expect(page).toHaveTitle(/Playwright/);
  
  console.log('Test completed!!!');
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: 'line', // Use line reporter to minimize log noise
  use: {
    // headless: true, // Controlled via CLI in the dashboard
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  // Ensure results don't trigger watcher
  outputDir: 'test-results/', 
});

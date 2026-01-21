import { test, expect } from '@playwright/test';

test('Qualquercoisa', async ({ page }) => {
  // TODO: Implement test for Qualquercoisa
  const cpf_cliente = process.env.cpf_cliente;
  await page.goto(`https://${cpf_cliente}.com`);
  await expect(page).toHaveTitle(/Example/);
});
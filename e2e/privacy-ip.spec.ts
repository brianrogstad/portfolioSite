import { expect, test } from '@playwright/test';

// Legal and launch spec: the notice names the IP address and who sees it.
test('the privacy notice says who receives a visitor IP address', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.locator('.privacy')).toContainText(
    'Google receives your IP address to work out the rough location and does not store it.',
  );
  await expect(page.locator('.privacy')).toContainText('Google Fonts also see it');
});

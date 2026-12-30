import { expect, test } from '@playwright/test';

// Legal and launch spec: the notice names the IP address and who sees it.
test('the privacy notice says who receives a visitor IP address', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.locator('.privacy')).toContainText(
    'Google receives your IP address to work out the rough location and does not store it.',
  );
  await expect(page.locator('.privacy')).toContainText('Google Fonts also see it');
  // The host and the font service see the address too, so the opening may not say
  // that Google Analytics is the only thing that collects anything.
  await expect(page.locator('.privacy')).not.toContainText('The only thing that collects');
  await expect(page.locator('.privacy')).toContainText('The only analytics on this site');
});

import { expect, Locator, Page, test } from '@playwright/test';

// Redesign spec: links and buttons answer the press itself, not only the hover.
async function opacityWhilePressed(page: Page, target: Locator): Promise<string> {
  await target.scrollIntoViewIfNeeded();
  // A link being dragged never sees the mouse come up, so no drag here.
  await target.evaluate((el) => el.setAttribute('draggable', 'false'));
  await target.hover();
  await page.mouse.down();
  const opacity = await target.evaluate((el) => getComputedStyle(el).opacity);
  // Let go away from the target, so the press never becomes a click.
  await page.mouse.move(0, 0);
  await page.mouse.up();
  return opacity;
}

test('a pressed link dims, and comes back when let go', async ({ page }) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: 'View Screenshots: Version Seven' });
  expect(await opacityWhilePressed(page, link)).toBe('0.6');
  await expect(link).toHaveCSS('opacity', '1');
});

test('a pressed button dims', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/');
  await page.waitForLoadState('load');
  const menu = page.locator('button:visible').first();
  expect(await opacityWhilePressed(page, menu)).toBe('0.6');
});

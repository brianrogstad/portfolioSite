import { expect, test } from '@playwright/test';

// Logo spec: each client logo is offered as WebP, with the PNG as the fallback.
test('every client logo loads as WebP and keeps its PNG behind it', async ({ page, request }) => {
  await page.goto('/about/');
  const logos = page.locator('.brands-container img');
  await expect(logos).toHaveCount(9);
  for (const logo of await logos.all()) {
    await logo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toMatch(/\.webp$/);
    const png = await logo.getAttribute('src');
    expect(png).toMatch(/\.png$/);
    expect((await request.get(png!)).ok(), png!).toBe(true);
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
});

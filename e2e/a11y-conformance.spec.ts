import AxeBuilder from '@axe-core/playwright';
import { expect, Locator, test } from '@playwright/test';

// The accessibility spec's standing checks that axe's serious/critical gate
// (accessibility.spec.ts) does not reach.

/** WCAG relative luminance of an `rgb()` colour. */
function luminance(colour: string): number {
  const [r, g, b] = colour
    .match(/\d+/g)!
    .slice(0, 3)
    .map((n) => Number(n) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Focuses as the keyboard would (WebKit does not Tab to links by default). */
async function keyboardFocus(target: Locator): Promise<void> {
  await target.evaluate((el: HTMLElement) => el.focus({ focusVisible: true } as FocusOptions));
}

test('the footer is a contentinfo landmark outside main', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  await expect(page.locator('main footer.site-footer')).toHaveCount(0);
});

test('the not-found page skips no heading level', async ({ page }) => {
  await page.goto('/nope');
  await expect(page.locator('h1')).toHaveText('Page Not Found');
  const results = await new AxeBuilder({ page }).withRules(['heading-order']).analyze();
  expect(results.violations).toEqual([]);
});

test('the focus ring on the dark footer has 3:1 contrast', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/privacy');
  const link = page.getByRole('contentinfo').getByRole('link', { name: /@gmail/ });
  await keyboardFocus(link);
  const ring = await link.evaluate((el) => getComputedStyle(el).outlineColor);
  const surface = await page
    .getByRole('contentinfo')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  const [hi, lo] = [luminance(ring), luminance(surface)].sort((a, b) => b - a);
  expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(3);
});

test('the focus ring on the dark Connect links has 3:1 contrast', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/about');
  const section = page.getByRole('complementary', { name: 'Connect' });
  await section.scrollIntoViewIfNeeded();
  const link = section.getByRole('link').first();
  await keyboardFocus(link);
  const ring = await link.evaluate((el) => getComputedStyle(el).outlineColor);
  const surface = await section.evaluate((el) => getComputedStyle(el).backgroundColor);
  const [hi, lo] = [luminance(ring), luminance(surface)].sort((a, b) => b - a);
  expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(3);
});

test('a focused video shows a focus ring', async ({ page }) => {
  await page.goto('/projects/usb-wireframes');
  const video = page.locator('video');
  await expect(video).toBeAttached();
  await keyboardFocus(video);
  expect(await video.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
});

test('a project reached from the home page is announced once loaded', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'View Screenshots: Version Seven' }).click();
  await expect(page.locator('[data-testid="load-status"]')).toHaveText('Version Seven loaded');
  // Focus sits on the main landmark, which outlives the loading state.
  await expect(page.locator('#main-content')).toBeFocused();
});

// Links inside a sentence are left at the line's height, as WCAG's own target
// size criteria allow; every standalone target takes a 44px pointer.
for (const [route, selector] of [
  ['/', '.hero-intro__meta a'],
  ['/about', '.about-container .description > a'],
  ['/about', '.site-footer__links a'],
  ['/projects/usb', '.breadcrumbs a'],
] as const) {
  test(`targets ${selector} on ${route} take 44x44`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto(route);
    const links = page.locator(selector);
    await expect(links.first()).toBeVisible();
    for (const link of await links.all()) {
      await link.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const missed = await link.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        const dx = Math.max(box.width / 2, 22) - 1;
        const dy = Math.max(box.height / 2, 22) - 1;
        return [
          [x - dx, y],
          [x + dx, y],
          [x, y - dy],
          [x, y + dy],
        ].filter(([px, py]) => !el.contains(document.elementFromPoint(px, py))).length;
      });
      expect(missed, `${await link.textContent()}`).toBe(0);
    }
  });
}

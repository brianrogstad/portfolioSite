import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// The accessibility spec's standing checks that axe's serious/critical gate
// (accessibility.spec.ts) does not reach.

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

test('the not-found heading and line clear the fixed header', async ({ page }) => {
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/nope');
    for (const text of [page.locator('h1'), page.locator('.lost__line')]) {
      await expect(text).toBeVisible();
      // Visible to Playwright is not the same as readable: ask what is on top.
      const onTop = await text.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
        );
      });
      expect(onTop, `${await text.textContent()} at ${width}px`).toBe(true);
    }
  }
});

test('a wrong project address shows its title where the not-found page does', async ({ page }) => {
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/nope');
    await expect(page.locator('h1')).toHaveText('Page Not Found');
    const reference = (await page.locator('h1').boundingBox())!;

    await page.goto('/projects/nope');
    const title = page.locator('h1');
    await expect(title).toHaveText('Project Not Found');
    const line = page.getByText("The project you're looking for doesn't exist.");
    for (const text of [title, line]) {
      const onTop = await text.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(
          document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2),
        );
      });
      expect(onTop, `${await text.textContent()} at ${width}px`).toBe(true);
      await expect(text).toHaveCSS('text-align', 'center');
    }
    const box = (await title.boundingBox())!;
    expect([box.x, box.y, box.width], `title at ${width}px`).toEqual([
      reference.x,
      reference.y,
      reference.width,
    ]);
  }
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

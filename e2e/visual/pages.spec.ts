import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, Page, test } from '@playwright/test';

import { projectIds } from '../support/site-data';
import { baselineDir, expectUnchanged } from './compare';

const WIDTHS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const PAGES = [
  { name: 'home', url: '/' },
  { name: 'about', url: '/about/' },
  { name: 'privacy', url: '/privacy/' },
  { name: 'not-found', url: '/no-such-page' },
  { name: 'project-not-found', url: '/projects/no-such-project' },
  ...projectIds().map((id) => ({ name: `project-${id}`, url: `/projects/${id}/` })),
];

// The build copies Google's font rules into every page, naming files on Google's
// servers. We swap those rules for the copies in ./fonts, so a run needs no
// network and Google can't change the letters under us.
const FONT_CSS_URL =
  'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap';
const fontsDir = path.join(__dirname, 'fonts');
const LOCAL_FONT_HOST = 'https://fonts.invalid/';
const fontCss = readFileSync(path.join(fontsDir, 'google-fonts.css'), 'utf8').replace(
  /url\(([^)]+\.woff2)\)/g,
  `url(${LOCAL_FONT_HOST}$1)`,
);

/** Everything that is not the local build is refused, analytics included. */
async function sealNetwork(page: Page): Promise<void> {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'fonts.invalid') {
      return route.fulfill({
        contentType: 'font/woff2',
        headers: { 'access-control-allow-origin': '*' },
        body: readFileSync(path.join(fontsDir, path.basename(url.pathname))),
      });
    }
    // A video's first frame arrives whenever it likes.
    if (url.hostname !== 'localhost' || url.pathname.endsWith('.mp4')) return route.abort();
    if (route.request().resourceType() !== 'document') return route.continue();
    const response = await route.fetch();
    const html = (await response.text()).replace(
      /@font-face\s*\{[^}]*fonts\.gstatic\.com[^}]*\}/g,
      '',
    );
    return route.fulfill({
      response,
      body: html.replace('</head>', `<style>${fontCss}</style></head>`),
    });
  });
}

/** Scroll the whole page so everything lazy arrives, then wait for it. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(async () => {
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight / 2) {
        window.scrollTo(0, y);
        await new Promise((r) => requestAnimationFrame(r));
      }
      // A picture decoded off to the side can miss the frame that is captured.
      for (const img of Array.from(document.images)) {
        img.loading = 'eager';
        img.decoding = 'sync';
      }
    });
    expect(await page.locator('.subsection-placeholder').count()).toBe(0);
    const unfinished = await page.evaluate(() =>
      Array.from(document.images)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.currentSrc || img.src),
    );
    expect(unfinished).toEqual([]);
  }).toPass({ timeout: 30_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (img) => img.decode().catch(() => undefined)));
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
}

test('the fonts in ./fonts are still the ones the site asks for', () => {
  const index = readFileSync(path.join(__dirname, '..', '..', 'src', 'index.html'), 'utf8');
  expect(index, 'the Google Fonts link changed: update e2e/visual/fonts').toContain(FONT_CSS_URL);
});

const SCHEMES = ['light', 'dark'] as const;

test('every recorded picture belongs to a page that still exists', () => {
  test.skip(process.env['VISUAL_UPDATE'] === '1', 'pictures are being recorded');
  const expected = SCHEMES.flatMap((scheme) =>
    WIDTHS.flatMap((size) => PAGES.map((p) => `${size.name}-${scheme}-${p.name}`)),
  );
  const recorded = readdirSync(baselineDir).map((file) => file.replace(/\.(webp|png)$/, ''));
  expect(recorded.sort()).toEqual(expected.sort());
});

for (const scheme of SCHEMES) {
  for (const size of WIDTHS) {
    test.describe(`${size.name} ${scheme}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        colorScheme: scheme,
        contextOptions: { reducedMotion: 'reduce' },
      });

      for (const { name, url } of PAGES) {
        test(name, async ({ page }) => {
          // The footer prints the year.
          await page.clock.setFixedTime(new Date('2026-06-15T12:00:00Z'));
          await sealNetwork(page);
          await page.goto(url);
          await expect(page.locator('h1, h2').first()).toBeVisible();
          await settle(page);
          await expectUnchanged(page, `${size.name}-${scheme}-${name}`, test.info());
        });
      }
    });
  }
}

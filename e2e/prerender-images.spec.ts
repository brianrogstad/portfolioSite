import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { projectIds } from './support/site-data';

// The pictures that mount once the page is idle still have to be in the HTML
// the server sends (seo spec: full content without JavaScript).
const appData = path.join(__dirname, '../src/app/data');

function projectImages(id: string): string[] {
  const project = JSON.parse(readFileSync(path.join(appData, `${id}.json`), 'utf8')) as {
    media?: { type: string; src: string }[];
    images?: { src: string }[];
  };
  const media = project.media?.length
    ? project.media.filter((item) => item.type === 'image')
    : (project.images ?? []);
  return media.map((item) => item.src);
}

function homeImages(): string[] {
  const sections = JSON.parse(readFileSync(path.join(appData, 'home-cards.json'), 'utf8')) as {
    sections?: { cards: { image: { src: string } }[] }[];
  };
  const list = sections.sections ?? (sections as never as { cards: never[] }[]);
  return (list as { cards: { image: { src: string } }[] }[]).flatMap((s) =>
    s.cards.map((card) => card.image.src),
  );
}

test('the served HTML of every page names all of its pictures', async ({ request }) => {
  const pages: [string, string[]][] = [
    ['/', homeImages()],
    ...projectIds().map((id): [string, string[]] => [`/projects/${id}/`, projectImages(id)]),
  ];
  for (const [route, images] of pages) {
    const html = await (await request.get(route)).text();
    const missing = images.filter((src) => !html.includes(`src="${src}"`));
    expect(missing, route).toEqual([]);
  }
});

test('with JavaScript off every picture shows', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  for (const route of ['/', '/projects/version-seven/']) {
    await page.goto(route);
    const pictures = page.locator('.project-card__image img, img.subsection-display');
    const expected = route === '/' ? homeImages() : projectImages('version-seven');
    await expect(pictures).toHaveCount(expected.length);
    for (const img of await pictures.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
        .toBeGreaterThan(0);
    }
  }
  await context.close();
});

test('with JavaScript on the fallback asks for no picture', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(/google-analytics|googletagmanager/, (route) => route.abort());
  await page.goto('/projects/version-seven/');
  await expect(page.locator('.subsection-placeholder')).toHaveCount(0);
  await expect(page.locator('noscript img')).toHaveCount(0);
  await page.locator('.breadcrumbs a').click();
  await expect(page.locator('.card-image-placeholder')).toHaveCount(0);
  await expect(page.locator('noscript img')).toHaveCount(0);
  expect(errors.filter((e) => !e.includes('ERR_FAILED'))).toEqual([]);
});

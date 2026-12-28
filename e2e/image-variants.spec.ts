import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// The pages offer these URLs in `srcset`; a missing one would show a broken
// image, because `<picture>` doesn't fall back to the `<img>` on a 404.
const manifest: Record<string, { widths: number[] }> = JSON.parse(
  readFileSync(path.join(__dirname, '../src/app/pipes/image-widths.json'), 'utf8'),
);

test('every image copy the pages offer is in the built site', async ({ request }) => {
  const urls = Object.entries(manifest).flatMap(([src, { widths }]) =>
    widths.map((w) =>
      src.replace(/^\/images\//, '/images/sized/').replace(/\.\w+$/, `-${w}w.webp`),
    ),
  );
  expect(urls.length).toBeGreaterThan(0);

  for (const url of urls) {
    const response = await request.head(url);
    expect(response.status(), url).toBe(200);
  }
});

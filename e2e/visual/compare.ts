import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, Page, TestInfo } from '@playwright/test';
import sharp from 'sharp';

// The recorded pictures are lossless WebP: every pixel exact, at about a quarter
// of the size of the PNGs Playwright's own comparison would put in git.
export const baselineDir = path.join(__dirname, `baseline-${process.platform}`);
const update = process.env['VISUAL_UPDATE'] === '1';
const style = readFileSync(path.join(__dirname, 'hide-noise.css'), 'utf8');
// WebP stops at this height; the longest case studies are taller.
const WEBP_MAX = 16383;

const pixels = (image: Buffer) =>
  sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

/** Shoot until two shots in a row agree, so a half-painted frame is never judged. */
async function stillShot(page: Page): Promise<Buffer> {
  const shoot = () =>
    page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide', style });
  let last = await shoot();
  for (let i = 0; i < 6; i++) {
    const next = await shoot();
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error('the page never stopped changing');
}

/** Not one pixel may differ from the recorded picture. */
export async function expectUnchanged(page: Page, name: string, info: TestInfo): Promise<void> {
  // A page too long for WebP is kept as a PNG.
  const png = path.join(baselineDir, `${name}.png`);
  const webp = path.join(baselineDir, `${name}.webp`);
  const file = existsSync(png) ? png : webp;
  const actual = await stillShot(page);
  const now = await pixels(actual);
  const then = existsSync(file) ? await pixels(readFileSync(file)) : undefined;
  const sameSize = then?.info.width === now.info.width && then?.info.height === now.info.height;
  if (then && sameSize && then.data.equals(now.data)) return;

  if (update) {
    mkdirSync(baselineDir, { recursive: true });
    const tall = now.info.height > WEBP_MAX;
    const image = sharp(actual);
    for (const stale of [png, webp]) rmSync(stale, { force: true });
    writeFileSync(
      tall ? png : webp,
      tall
        ? await image.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
        : await image.webp({ lossless: true, effort: 6 }).toBuffer(),
    );
    return;
  }
  expect(then, `no recorded picture for ${name}: run npm run visual:update`).toBeDefined();
  if (!then) return;

  const keep = async (file: string, body: Buffer) => {
    writeFileSync(info.outputPath(file), body);
    await info.attach(file, { path: info.outputPath(file), contentType: 'image/png' });
  };
  await keep('now.png', actual);
  await keep('recorded.png', await sharp(file).png().toBuffer());
  expect(`${now.info.width}x${now.info.height}`, 'the page changed size').toBe(
    `${then.info.width}x${then.info.height}`,
  );

  // Changed pixels in red over a faded copy of the recorded picture.
  const diff = Buffer.from(then.data);
  let changed = 0;
  let top = Infinity;
  let bottom = 0;
  for (let i = 0; i < diff.length; i += 4) {
    if (then.data.readUInt32LE(i) === now.data.readUInt32LE(i)) {
      diff[i + 3] = 60;
      continue;
    }
    changed++;
    const y = Math.floor(i / 4 / then.info.width);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    diff.set([255, 0, 0, 255], i);
  }
  await keep('changed.png', await sharp(diff, { raw: then.info }).png().toBuffer());
  expect(changed, `${changed} pixels changed, between ${top}px and ${bottom}px down the page`).toBe(
    0,
  );
}

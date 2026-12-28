/**
 * Writes the smaller WebP copies the pages offer in `srcset`. Runs before
 * `build` and `start`, so a new image in `src/app/data/` gets its copies with
 * no hand step.
 *
 * For every raster `src` in the data files, each configured width below the
 * image's own width is written to `public/images/sized/` (git-ignored). The
 * committed `.webp` sibling stays the largest candidate, so nothing is ever
 * upscaled, and a copy that isn't smaller in bytes than the sibling is dropped.
 * The widths that survive go to `src/app/pipes/image-widths.json`, which
 * `WebpSrcsetPipe` reads.
 */
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const dataDir = path.join(root, 'src', 'app', 'data');
const manifestPath = path.join(root, 'src', 'app', 'pipes', 'image-widths.json');

/** Chosen from the rendered slot widths at phone, tablet and desktop. */
const CARD_WIDTHS = [400, 540, 680];
const DETAIL_WIDTHS = [640, 800, 1200, 1600];

/** A copy this close to the original's width saves too little to ship. */
const MAX_RATIO = 0.9;

/** `src` → the widths wanted for it, from every place the data names it. */
const wanted = new Map();

function collect(node, widths) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.src === 'string' && /\.(jpe?g|png)$/i.test(node.src)) {
    wanted.set(node.src, new Set([...(wanted.get(node.src) ?? []), ...widths]));
  }
  Object.values(node).forEach((child) => collect(child, widths));
}

for (const file of (await readdir(dataDir)).filter((f) => f.endsWith('.json')).sort()) {
  const data = JSON.parse(await readFile(path.join(dataDir, file), 'utf8'));
  collect(data, file === 'home-cards.json' ? CARD_WIDTHS : DETAIL_WIDTHS);
}

const manifest = {};
let written = 0;

for (const src of [...wanted.keys()].sort()) {
  const source = path.join(publicDir, src);
  const sibling = source.replace(/\.(jpe?g|png)$/i, '.webp');
  const full = await stat(sibling).catch(() => {
    throw new Error(`generate-image-variants: ${src} has no .webp sibling`);
  });
  const { width } = await sharp(sibling).metadata();
  const sourceTime = (await stat(source)).mtimeMs;
  const widths = [];

  for (const w of [...wanted.get(src)].sort((a, b) => a - b)) {
    if (w > width * MAX_RATIO) continue;
    const out = path.join(
      publicDir,
      'images',
      'sized',
      src.replace(/^\/images\//, '').replace(/\.(jpe?g|png)$/i, `-${w}w.webp`),
    );
    let made = await stat(out).catch(() => null);
    if (!made || made.mtimeMs < sourceTime) {
      await mkdir(path.dirname(out), { recursive: true });
      await sharp(source).resize({ width: w }).webp({ quality: 82 }).toFile(out);
      made = await stat(out);
      written++;
    }
    if (made.size < full.size) widths.push(w);
    else await rm(out);
  }

  if (widths.length) manifest[src] = { width, widths };
}

const next = JSON.stringify(manifest, null, 2) + '\n';
if ((await readFile(manifestPath, 'utf8').catch(() => '')) !== next) {
  await writeFile(manifestPath, next);
}
console.log(`generate-image-variants: ${wanted.size} images, ${written} copies written`);

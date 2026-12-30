import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Theme and tokens spec: every text size on the site has a name in
// src/styles/base/_type.scss, and no stylesheet writes its own number.
// 62.5% on the root is the rem unit, not a text size.
const stylesheets = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return stylesheets(p);
    return p.endsWith('.scss') && !p.endsWith('_type.scss') ? [p] : [];
  });

test('no stylesheet writes a text size of its own', () => {
  const hits = stylesheets(path.resolve(__dirname, '..', 'src')).flatMap((p) =>
    [
      ...readFileSync(p, 'utf8')
        .replace(/\/\/.*$/gm, '')
        .matchAll(/(font-size:(?!\s*(var\(|62\.5%))|include font-size)[^;]*;/g),
    ].map((m) => `${path.basename(p)}: ${m[0]}`),
  );
  expect(hits).toEqual([]);
});

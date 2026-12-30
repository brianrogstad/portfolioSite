import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Theme and tokens spec: every margin, padding and gap has a name in
// src/styles/base/_spacing.scss, and no component or layout stylesheet writes its
// own. Negative margins, calc() and percentages stay as they are written.
const stylesheets = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return stylesheets(p);
    return p.endsWith('.scss') ? [p] : [];
  });

test('no stylesheet writes a margin, padding or gap of its own', () => {
  const hits = stylesheets(path.resolve(__dirname, '..', 'src'))
    .filter((p) => !/[\\/]styles[\\/]base[\\/]/.test(p))
    .flatMap((p) =>
      [
        ...readFileSync(p, 'utf8')
          .replace(/\/\/.*$/gm, '')
          .matchAll(
            /(?<![\w-])(?:margin|padding|gap|row-gap|column-gap|grid-gap)[\w-]*\s*:[^;{}]*;/g,
          ),
      ]
        .filter(
          (m) => !m[0].includes('calc(') && /(?<![\w.-])[0-9.]*[1-9][0-9.]*(px|rem)/.test(m[0]),
        )
        .map((m) => `${path.basename(p)}: ${m[0]}`),
    );
  expect(hits).toEqual([]);
});

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Theme and tokens spec, component tier: a component or layout stylesheet reads
// custom properties, never a SCSS variable. base/ defines them; utils/ holds the
// breakpoints, which media queries cannot read from custom properties.
const stylesheets = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return stylesheets(p);
    return p.endsWith('.scss') ? [p] : [];
  });

test('component and layout styles read no SCSS variable', () => {
  const hits = stylesheets(path.resolve(__dirname, '..', 'src'))
    .filter((p) => !/[\\/]styles[\\/](base|utils)[\\/]/.test(p))
    .flatMap((p) =>
      [
        ...readFileSync(p, 'utf8')
          .replace(/\/\/.*$/gm, '')
          .matchAll(/\$[a-zA-Z][\w-]*/g),
      ].map((m) => `${path.basename(p)}: ${m[0]}`),
    );
  expect(hits).toEqual([]);
});

// Critical-CSS inlining drops an @font-face whose family it only meets inside a
// var(), and the label font then arrives after the full stylesheet.
test('the inlined styles still declare the label font', async ({ request }) => {
  for (const url of ['/', '/about/', '/projects/usb/']) {
    const html = await (await request.get(url)).text();
    expect(html, url).toMatch(/@font-face\{font-family:Montserrat;/);
  }
});

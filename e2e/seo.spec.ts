import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', 'portfolio-site', 'browser');

/** Runs a postbuild script against a copy of the built site. */
function withDistCopy<T>(run: (copy: string, script: (name: string) => string) => T): T {
  const copy = mkdtempSync(path.join(tmpdir(), 'portfolio-seo-'));
  try {
    cpSync(dist, copy, { recursive: true, filter: (src) => !src.includes(`${path.sep}images`) });
    return run(copy, (name) =>
      execFileSync('node', [path.join(root, 'scripts', name)], {
        env: { ...process.env, SITE_DIST_DIR: copy },
        encoding: 'utf8',
        stdio: 'pipe',
      }),
    );
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

test('the home page structured data names the person and the website', () => {
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
  const graph = (JSON.parse(json) as { '@graph': Record<string, unknown>[] })['@graph'];
  expect(graph.find((node) => node['@type'] === 'WebSite')).toMatchObject({
    name: 'Brian Rogstad',
    url: 'https://brianrogstad.com/',
    publisher: { '@id': 'https://brianrogstad.com/#person' },
  });
  expect(graph.map((node) => node['@type'])).toContain('Person');
});

test('every sitemap URL gets the date its content last changed', () => {
  withDistCopy((copy, script) => {
    cpSync(path.join(root, 'public', 'sitemap.xml'), path.join(copy, 'sitemap.xml'));
    script('stamp-sitemap-lastmod.mjs');
    const sitemap = readFileSync(path.join(copy, 'sitemap.xml'), 'utf8');
    const urls = sitemap.match(/<url>[\s\S]*?<\/url>/g)!;
    const shallow =
      execFileSync('git', ['rev-parse', '--is-shallow-repository'], {
        cwd: root,
        encoding: 'utf8',
      }).trim() === 'true';
    for (const url of urls) {
      // A shallow clone cannot know the date, and a wrong one is worse than none.
      if (shallow) expect(url).not.toContain('<lastmod>');
      else expect(url).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    }
  });
});

test('a project page left out of the sitemap by accident fails the build', () => {
  withDistCopy((copy, script) => {
    expect(() => script('check-sitemap-routes.mjs')).not.toThrow();
    mkdirSync(path.join(copy, 'projects', 'brand-new'));
    writeFileSync(path.join(copy, 'projects', 'brand-new', 'index.html'), '<h1>New</h1>');
    expect(() => script('check-sitemap-routes.mjs')).toThrow(/brand-new/);
  });
});

/**
 * Writes <lastmod> into the built sitemap.xml from git: the date of the last
 * commit to the files each listed page is made of. The URL list itself stays
 * hand-maintained in public/sitemap.xml.
 *
 * A shallow clone has no real history, so it gets no dates at all: a wrong
 * lastmod is worse than none.
 */
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = process.env.SITE_DIST_DIR || path.join(root, 'dist', 'portfolio-site', 'browser');
const sitemapPath = path.join(dist, 'sitemap.xml');

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

function sourcesFor(pathname) {
  if (pathname === '/') return ['src/app/pages/home', 'src/app/data/home-cards.json'];
  const project = pathname.match(/^\/projects\/([^/]+)\/$/);
  if (project) return [`src/app/data/${project[1]}.json`];
  return [`src/app/pages/${pathname.replace(/\//g, '')}`];
}

if (git('rev-parse', '--is-shallow-repository') === 'true') {
  console.log('stamp-sitemap-lastmod: shallow clone, no lastmod written');
} else {
  const sitemap = await readFile(sitemapPath, 'utf8');
  const stamped = sitemap.replace(/^([ \t]*)<loc>([^<]+)<\/loc>/gm, (line, indent, loc) => {
    const { pathname } = new URL(loc.trim());
    const date = git('log', '-1', '--format=%cs', '--', ...sourcesFor(pathname));
    if (!date) throw new Error(`stamp-sitemap-lastmod: no history for ${pathname}`);
    return `${line}\n${indent}<lastmod>${date}</lastmod>`;
  });
  await writeFile(sitemapPath, stamped);
  console.log('stamp-sitemap-lastmod: dated every sitemap URL');
}

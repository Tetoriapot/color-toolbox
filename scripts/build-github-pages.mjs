import { spawnSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resolveGitHubPagesConfig } from '../github-pages-config.ts';

const root = resolve(import.meta.dirname, '..');
const pages = resolveGitHubPagesConfig({
  repository: process.env.GITHUB_REPOSITORY,
  siteUrlOverride: process.env.GITHUB_PAGES_SITE_URL,
});

Object.assign(process.env, {
  GITHUB_PAGES: '1',
  GITHUB_PAGES_BASE_PATH: pages.basePath,
  GITHUB_PAGES_SITE_URL: pages.siteUrl,
  NEXT_PUBLIC_SITE_URL: pages.siteUrl,
  PUBLIC_RELEASE: '1',
});

function runNode(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

runNode(['--experimental-strip-types', 'scripts/verify-public-config.mjs']);
runNode(['node_modules/next/dist/bin/next', 'build']);

const outputDirectory = resolve(root, 'out');
const outputEntries = await readdir(outputDirectory, { recursive: true, withFileTypes: true });
for (const entry of outputEntries) {
  if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
  const file = resolve(entry.parentPath, entry.name);
  let html = await readFile(file, 'utf8');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy"[^>]*\/>/i)?.[0];
  const referrer = html.match(/<meta name="referrer" content="strict-origin-when-cross-origin"\/>/i)?.[0];
  const charset = html.match(/<meta charSet="utf-8"\/>/i)?.[0];
  if (!csp || !referrer || !charset) {
    throw new Error(`Static security metadata is incomplete in ${file}.`);
  }
  html = html.replace(csp, '').replace(referrer, '');
  html = html.replace(charset, `${charset}${csp}${referrer}`);
  await writeFile(file, html, 'utf8');
}

const packageJson = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
await mkdir(outputDirectory, { recursive: true });
await writeFile(resolve(outputDirectory, '.nojekyll'), '', 'utf8');
await writeFile(
  resolve(outputDirectory, 'health.json'),
  `${JSON.stringify({ status: 'ok', service: 'color-toolbox', version: packageJson.version })}\n`,
  'utf8',
);

runNode(['scripts/verify-github-pages-output.mjs']);
console.log(`GitHub Pages static export is ready for ${pages.siteUrl}`);

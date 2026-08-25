import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outputDirectory = resolve(root, 'out');
const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '');
const basePath = process.env.GITHUB_PAGES_BASE_PATH ?? '';
const failures = [];

const requiredFiles = [
  '.nojekyll',
  'index.html',
  '404.html',
  'privacy/index.html',
  'terms/index.html',
  'licenses/index.html',
  'contact/index.html',
  'robots.txt',
  'sitemap.xml',
  'manifest.webmanifest',
  'og.png',
  'third-party-notices.txt',
  'health.json',
];

for (const path of requiredFiles) {
  try {
    if (!(await stat(resolve(outputDirectory, path))).isFile()) failures.push(`Not a file: out/${path}`);
  } catch {
    failures.push(`Missing static output: out/${path}`);
  }
}

try {
  if ((await stat(resolve(outputDirectory, 'migration/index.html'))).isFile()) {
    failures.push('Removed migration output is still present: out/migration/index.html');
  }
} catch {
  // The migration output must not exist.
}

const entries = await readdir(outputDirectory, { recursive: true, withFileTypes: true });
const htmlFiles = entries
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
  .map((entry) => resolve(entry.parentPath, entry.name));

const expectedPrefix = basePath ? `${basePath}/` : '/';
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const head = html.slice(0, html.indexOf('</head>') + 7);
  const isNotFoundOutput = /(?:^|[\\/])(?:404\.html|404[\\/]index\.html|_not-found[\\/]index\.html)$/.test(file);
  if (/http:\/\/localhost|127\.0\.0\.1/i.test(head)) {
    failures.push(`Local metadata leaked into ${file}`);
  }
  if (!isNotFoundOutput && /<meta[^>]+name="robots"[^>]+noindex/i.test(head)) {
    failures.push(`No-index metadata leaked into ${file}`);
  }
  for (const match of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)) {
    const path = match[1];
    if (basePath && path !== basePath && !path.startsWith(expectedPrefix)) {
      failures.push(`Unprefixed internal URL in ${file}: ${path}`);
      continue;
    }

    const relativePath = (basePath ? path.slice(basePath.length) : path).replace(/^\/+/, '');
    const candidates = relativePath.endsWith('/') || !relativePath.includes('.')
      ? [resolve(outputDirectory, relativePath, 'index.html'), resolve(outputDirectory, relativePath)]
      : [resolve(outputDirectory, relativePath)];
    let exists = false;
    for (const candidate of candidates) {
      try {
        if ((await stat(candidate)).isFile()) {
          exists = true;
          break;
        }
      } catch {
        // Try the next static-file shape.
      }
    }
    if (!exists) {
      failures.push(`Internal URL has no static target in ${file}: ${path}`);
    }
  }
}

try {
  const index = await readFile(resolve(outputDirectory, 'index.html'), 'utf8');
  const canonical = siteUrl.toString();
  if (!index.includes(canonical) && !index.includes(canonical.replace(/\/$/, ''))) {
    failures.push('Root canonical/OG metadata does not contain the GitHub Pages URL.');
  }
  if (!index.includes(`${expectedPrefix}_next/static/`)) {
    failures.push('Root assets do not use the GitHub Pages base path.');
  }
  if (!/http-equiv="Content-Security-Policy"/i.test(index)) {
    failures.push('Static CSP meta policy is missing from the GitHub Pages HTML.');
  } else if (index.indexOf('http-equiv="Content-Security-Policy"') > index.indexOf('<script')) {
    failures.push('Static CSP meta policy must appear before every script.');
  }
} catch {
  // The missing index is already reported above.
}

try {
  const robots = await readFile(resolve(outputDirectory, 'robots.txt'), 'utf8');
  if (!/Allow:\s*\//i.test(robots) || !robots.includes(new URL('sitemap.xml', siteUrl).toString())) {
    failures.push('robots.txt is not configured for the public GitHub Pages URL.');
  }
  const sitemap = await readFile(resolve(outputDirectory, 'sitemap.xml'), 'utf8');
  if (!sitemap.includes(siteUrl.toString())) failures.push('sitemap.xml does not contain the GitHub Pages URL.');

  const manifest = JSON.parse(await readFile(resolve(outputDirectory, 'manifest.webmanifest'), 'utf8'));
  if (manifest.start_url !== siteUrl.pathname || manifest.scope !== siteUrl.pathname) {
    failures.push('Web manifest start_url/scope does not match the GitHub Pages base path.');
  }

  const privacy = await readFile(resolve(outputDirectory, 'privacy/index.html'), 'utf8');
  if (!privacy.includes('GitHub Pages') || !privacy.includes('github-general-privacy-statement')) {
    failures.push('GitHub Pages hosting disclosures are missing from the privacy page.');
  }
  if (privacy.includes('OpenAI Sitesおよび')) {
    failures.push('The GitHub Pages privacy page still identifies OpenAI Sites as its host.');
  }

  const contact = await readFile(resolve(outputDirectory, 'contact/index.html'), 'utf8');
  if (!contact.includes('https://tetoriapot.sakura.ne.jp/index.html')) {
    failures.push('The public contact page does not point to the Tetoriapot website.');
  }

  const licenses = await readFile(resolve(outputDirectory, 'licenses/index.html'), 'utf8');
  if (!licenses.includes('ブラウザツールとしての利用') || !licenses.includes('オープンソースライセンスを付与していません')) {
    failures.push('The browser-use permission and no-source-license notice are incomplete.');
  }
} catch {
  // Missing files are already reported above.
}

if (failures.length) {
  console.error(`GitHub Pages output check failed:\n- ${[...new Set(failures)].join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log(`GitHub Pages output verified at ${outputDirectory}.`);
}

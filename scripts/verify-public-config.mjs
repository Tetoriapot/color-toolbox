import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SITE_CONFIG } from '../app/site-config.ts';

const root = resolve(import.meta.dirname, '..');
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'));
const packageJson = await readJson('package.json');
const hosting = await readJson('.openai/hosting.json');

const failures = [];
if (!SITE_CONFIG.isPublicRelease) failures.push('PUBLIC_RELEASE must be 1 with all public settings configured.');
if (process.env.GITHUB_PAGES !== '1' && !hosting.project_id) {
  failures.push('.openai/hosting.json must contain the Sites project_id.');
}
if (packageJson.dependencies?.heic2any) failures.push('heic2any must not be distributed in the public build.');

const requiredVersions = {
  next: '16.2.12',
  react: '19.2.8',
  'react-dom': '19.2.8',
};
for (const [name, expected] of Object.entries(requiredVersions)) {
  if (packageJson.dependencies?.[name] !== expected) failures.push(`${name} must be pinned to ${expected}.`);
}
if (packageJson.devDependencies?.['react-server-dom-webpack'] !== '19.2.8') {
  failures.push('react-server-dom-webpack must be pinned to 19.2.8.');
}

const requiredFiles = [
  'app/privacy/page.tsx',
  'app/terms/page.tsx',
  'app/licenses/page.tsx',
  'app/contact/page.tsx',
  'app/error.tsx',
  'app/global-error.tsx',
  'app/robots.ts',
  'app/sitemap.ts',
  'public/third-party-notices.txt',
];
if (process.env.GITHUB_PAGES === '1') {
  requiredFiles.push(
    '.github/workflows/pages.yml',
    'github-pages-config.ts',
    'scripts/build-github-pages.mjs',
    'scripts/verify-github-pages-output.mjs',
  );
}
for (const path of requiredFiles) {
  try {
    await readFile(resolve(root, path));
  } catch {
    failures.push(`Required public release file is missing: ${path}`);
  }
}

try {
  await readFile(resolve(root, 'app/migration/page.tsx'));
  failures.push('The removed migration page must not be present in a public release.');
} catch {
  // The migration page was intentionally removed.
}

if (failures.length) {
  console.error(`Public release check failed:\n- ${failures.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log(`Public release configuration is ready for ${SITE_CONFIG.url.toString()}.`);
}

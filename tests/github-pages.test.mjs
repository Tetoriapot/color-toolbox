import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';
import { resolveGitHubPagesConfig } from '../github-pages-config.ts';
import { absoluteSiteUrl, resolveSiteConfig } from '../app/site-config.ts';

test('GitHub project and account repositories resolve to their correct Pages roots', () => {
  assert.deepEqual(
    resolveGitHubPagesConfig({ repository: 'OctoCat/color-toolbox' }),
    {
      owner: 'OctoCat',
      repositoryName: 'color-toolbox',
      basePath: '/color-toolbox',
      siteUrl: 'https://octocat.github.io/color-toolbox/',
    },
  );

  assert.equal(
    resolveGitHubPagesConfig({ repository: 'OctoCat/octocat.github.io' }).siteUrl,
    'https://octocat.github.io/',
  );
  assert.equal(
    resolveGitHubPagesConfig({ repository: 'OctoCat/octocat.github.io' }).basePath,
    '',
  );
});

test('GitHub Pages configuration rejects ambiguous repositories and unsafe URL overrides', () => {
  for (const repository of ['', 'owner', 'owner/repo/extra', '../owner/repo', 'owner/repo name']) {
    assert.throws(() => resolveGitHubPagesConfig({ repository }), /GITHUB_REPOSITORY/);
  }

  for (const siteUrlOverride of [
    'http://example.com',
    'https://user@example.com',
    'https://example.com:8443',
    'https://example.com/a/b',
    'https://example.com/repo?q=1',
  ]) {
    assert.throws(
      () => resolveGitHubPagesConfig({ repository: 'owner/repo', siteUrlOverride }),
      /GITHUB_PAGES_SITE_URL/,
    );
  }
});

test('public site URLs preserve a GitHub Pages base path for metadata and policy links', () => {
  const config = resolveSiteConfig({
    siteUrl: 'https://owner.github.io/color-toolbox/',
    operator: 'Owner',
    contactLabel: 'Issues',
    contactUrl: 'https://github.com/owner/color-toolbox/issues',
    publicRelease: '1',
    hostingProviderName: 'GitHub Pages',
    hostingPrivacyUrl: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  });

  assert.equal(config.basePath, '/color-toolbox');
  assert.equal(config.isPublicRelease, true);
  assert.equal(absoluteSiteUrl('/privacy', config.url), 'https://owner.github.io/color-toolbox/privacy');
  assert.equal(absoluteSiteUrl('/og.png', config.url), 'https://owner.github.io/color-toolbox/og.png');
});

test('GitHub Pages workflow publishes only the verified static out directory', async () => {
  const workflow = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /permissions:\s+[\s\S]*contents: read[\s\S]*pages: write[\s\S]*id-token: write/);
  assert.match(workflow, /actions\/configure-pages@v6/);
  assert.match(workflow, /actions\/upload-pages-artifact@v5[\s\S]*path: out/);
  assert.match(workflow, /actions\/deploy-pages@v5/);
  assert.match(workflow, /NEXT_PUBLIC_SITE_CONTACT_URL: 'https:\/\/tetoriapot\.sakura\.ne\.jp\/index\.html'/);
  assert.doesNotMatch(workflow, /vars\.SITE_CONTACT_(?:LABEL|URL)/);
  assert.doesNotMatch(workflow, /path:\s*(?:\.|dist)\s*$/m);
});

test('base-path-sensitive internal links use Next Link instead of raw root anchors', async () => {
  const paths = [
    '../app/error.tsx',
    '../app/licenses/page.tsx',
    '../app/privacy-data-drawer.tsx',
  ];
  for (const path of paths) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /<a\b[^>]*href=["']\//);
  }
});

test('the removed migration route has no source or navigation references', async () => {
  await assert.rejects(access(new URL('../app/migration/page.tsx', import.meta.url)));
  const paths = [
    '../app/page.tsx',
    '../app/privacy-data-drawer.tsx',
    '../app/public-site-footer.tsx',
    '../app/sitemap.ts',
  ];
  for (const path of paths) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /(?:href=["']\/migration|['"]\/migration\/['"])/);
  }
});

test('public copy distinguishes browser use from source-code licensing', async () => {
  const licenses = await readFile(new URL('../app/licenses/page.tsx', import.meta.url), 'utf8');
  const terms = await readFile(new URL('../app/terms/page.tsx', import.meta.url), 'utf8');
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  for (const source of [licenses, terms, readme]) {
    assert.match(source, /ブラウザツール/);
    assert.match(source, /オープンソースライセンス/);
  }
});

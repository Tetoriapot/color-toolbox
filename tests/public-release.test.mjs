import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import nextConfig from '../next.config.ts';
import {
  DEFAULT_SITE_CONTACT_LABEL,
  DEFAULT_SITE_CONTACT_URL,
  resolveSiteConfig,
} from '../app/site-config.ts';

test('public release requires a non-local HTTPS origin and public contact details', () => {
  const ready = resolveSiteConfig({
    siteUrl: 'https://colors.example/',
    operator: 'Example Studio',
    contactLabel: 'support@example.com',
    contactUrl: 'mailto:support@example.com',
    publicRelease: '1',
    hostingProviderName: 'Example Host',
    hostingPrivacyUrl: 'https://host.example/privacy',
  });
  assert.equal(ready.isPublicRelease, true);
  assert.equal(ready.url.toString(), 'https://colors.example/');

  for (const siteUrl of [
    'http://colors.example',
    'https://localhost',
    'https://127.0.0.1',
    'https://colors.example/path/nested',
    'https://colors.example/path?query=1',
  ]) {
    assert.throws(() => resolveSiteConfig({
      siteUrl,
      operator: 'Example Studio',
      contactLabel: 'Contact',
      contactUrl: 'https://support.example/contact',
      publicRelease: '1',
      hostingProviderName: 'Example Host',
      hostingPrivacyUrl: 'https://host.example/privacy',
    }), /PUBLIC_RELEASE=1/);
  }
});

test('an incomplete release stays no-index without blocking local development', () => {
  const local = resolveSiteConfig({ siteUrl: 'http://localhost:3210', publicRelease: '0' });
  assert.equal(local.isPublicRelease, false);
  assert.equal(local.isPublicReady, false);
  assert.equal(local.url.toString(), 'http://localhost:3210/');
});

test('the default contact points to the Tetoriapot website', () => {
  assert.equal(DEFAULT_SITE_CONTACT_LABEL, 'Tetoriapot 公式サイト');
  assert.equal(DEFAULT_SITE_CONTACT_URL, 'https://tetoriapot.sakura.ne.jp/index.html');
});

test('security headers block framing, dynamic code, workers, MIME sniffing, and downgrade access', async () => {
  const rules = await nextConfig.headers?.();
  const sources = rules?.map((rule) => rule.source) ?? [];
  const allHeaders = rules?.flatMap((rule) => rule.headers) ?? [];
  const headers = new Map(allHeaders.map(({ key, value }) => [key.toLowerCase(), value]));
  const csp = headers.get('content-security-policy') ?? '';
  const reportOnly = headers.get('content-security-policy-report-only') ?? '';

  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /worker-src 'none'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.doesNotMatch(reportOnly, /script-src 'self' 'unsafe-inline'/);
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.match(headers.get('strict-transport-security') ?? '', /max-age=/);
  assert.ok(sources.includes('/'), 'the root route must be covered explicitly for Vinext');
  assert.ok(sources.includes('/:path*'), 'all non-root routes must be covered');
});

test('public source does not distribute the non-compliant HEIC decoder or local-only claims', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const page = await readFile(new URL('../app/page.tsx', import.meta.url), 'utf8');
  const drawer = await readFile(new URL('../app/privacy-data-drawer.tsx', import.meta.url), 'utf8');

  assert.equal(packageJson.dependencies.heic2any, undefined);
  assert.doesNotMatch(page, /import\(['"]heic2any['"]\)/);
  assert.doesNotMatch(drawer, /127\.0\.0\.1|このPCの中だけで動作|LOCAL EDITION/);
});

import type { NextConfig } from 'next';
import { resolveGitHubPagesConfig } from './github-pages-config.ts';
import { CONTENT_SECURITY_POLICY, STRICTER_CSP_CANDIDATE } from './app/security-policy.ts';

const isGitHubPagesBuild = process.env.GITHUB_PAGES === '1';
const githubPagesConfig = isGitHubPagesBuild
  ? resolveGitHubPagesConfig({
      repository: process.env.GITHUB_REPOSITORY,
      siteUrlOverride: process.env.GITHUB_PAGES_SITE_URL,
    })
  : null;

const securityHeaders = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  { key: 'Content-Security-Policy-Report-Only', value: STRICTER_CSP_CANDIDATE },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

const runtimeHeaderConfig: Pick<NextConfig, 'headers'> = isGitHubPagesBuild
  ? {}
  : {
      async headers() {
        return [
          // Vinext does not currently treat `/:path*` as matching the root route.
          // Keep `/` explicit so the public landing page cannot miss P0 headers.
          { source: '/', headers: securityHeaders },
          { source: '/:path*', headers: securityHeaders },
          {
            source: '/_next/static/:path*',
            headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
          },
        ];
      },
    };

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(githubPagesConfig
    ? {
        output: 'export' as const,
        trailingSlash: true,
        basePath: githubPagesConfig.basePath || undefined,
        images: { unoptimized: true },
      }
    : {}),
  ...runtimeHeaderConfig,
};

export default nextConfig;

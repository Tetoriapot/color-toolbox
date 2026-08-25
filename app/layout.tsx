import type { Metadata } from 'next';
import './globals.css';
import { STATIC_CONTENT_SECURITY_POLICY } from './security-policy';
import { absoluteSiteUrl, SITE_CONFIG, SITE_DESCRIPTION, SITE_TITLE } from './site-config';

const isGitHubPagesBuild = process.env.GITHUB_PAGES === '1';

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: `%s | Color Toolbox`,
  },
  description: SITE_DESCRIPTION,
  applicationName: 'Color Toolbox',
  metadataBase: SITE_CONFIG.url,
  alternates: { canonical: absoluteSiteUrl('/') },
  robots: SITE_CONFIG.isPublicRelease
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: absoluteSiteUrl('/'),
    siteName: 'Color Toolbox',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: absoluteSiteUrl('/og.png'), width: 1734, height: 907, alt: SITE_TITLE }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [absoluteSiteUrl('/og.png')],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      {isGitHubPagesBuild ? (
        <head>
          <meta httpEquiv="Content-Security-Policy" content={STATIC_CONTENT_SECURITY_POLICY} />
          <meta name="referrer" content="strict-origin-when-cross-origin" />
        </head>
      ) : null}
      <body>{children}</body>
    </html>
  );
}

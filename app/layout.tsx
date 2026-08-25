import type { Metadata } from 'next';
import './globals.css';
import { SITE_CONFIG, SITE_DESCRIPTION, SITE_TITLE } from './site-config';

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: `%s | Color Toolbox`,
  },
  description: SITE_DESCRIPTION,
  applicationName: 'Color Toolbox',
  metadataBase: SITE_CONFIG.url,
  alternates: { canonical: '/' },
  robots: SITE_CONFIG.isPublicRelease
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    url: '/',
    siteName: 'Color Toolbox',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [{ url: '/og.png', width: 1734, height: 907, alt: SITE_TITLE }],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/og.png'],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}

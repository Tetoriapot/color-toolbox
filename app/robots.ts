import type { MetadataRoute } from 'next';
import { SITE_CONFIG } from './site-config';

export default function robots(): MetadataRoute.Robots {
  if (!SITE_CONFIG.isPublicRelease) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: new URL('/sitemap.xml', SITE_CONFIG.url).toString(),
  };
}

import type { MetadataRoute } from 'next';
import { absoluteSiteUrl, SITE_CONFIG } from './site-config';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  if (!SITE_CONFIG.isPublicRelease) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }

  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: absoluteSiteUrl('/sitemap.xml'),
  };
}

import type { MetadataRoute } from 'next';
import { absoluteSiteUrl, POLICY_UPDATED_AT, SITE_CONFIG } from './site-config';

export const dynamic = 'force-static';

const ROUTES = ['/', '/privacy/', '/terms/', '/licenses/', '/migration/', '/contact/'];

export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_CONFIG.isPublicRelease) return [];
  const lastModified = new Date(`${POLICY_UPDATED_AT}T00:00:00+09:00`);
  return ROUTES.map((path) => ({
    url: absoluteSiteUrl(path),
    lastModified,
    changeFrequency: path === '/' ? 'monthly' : 'yearly',
    priority: path === '/' ? 1 : 0.4,
  }));
}

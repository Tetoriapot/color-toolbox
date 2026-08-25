import type { MetadataRoute } from 'next';
import { SITE_CONFIG, SITE_DESCRIPTION } from './site-config';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Color Toolbox — 色の作業台',
    short_name: 'Color Toolbox',
    description: SITE_DESCRIPTION,
    start_url: SITE_CONFIG.url.pathname,
    scope: SITE_CONFIG.url.pathname,
    display: 'standalone',
    background_color: '#f7f5f2',
    theme_color: '#e8789a',
    lang: 'ja',
  };
}

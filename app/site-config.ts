const LOCAL_SITE_URL = 'http://localhost:3210';

export type SiteConfigInput = {
  siteUrl?: string;
  operator?: string;
  contactLabel?: string;
  contactUrl?: string;
  publicRelease?: string;
};

export type SiteConfig = {
  url: URL;
  operator: string;
  contactLabel: string;
  contactUrl: string;
  isPublicRelease: boolean;
  isPublicReady: boolean;
};

const clean = (value: string | undefined) => value?.trim() ?? '';

function safeUrl(value: string, protocols: string[]) {
  try {
    const url = new URL(value);
    return protocols.includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function isLocalHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' || host.startsWith('127.') || host.endsWith('.local') || host.endsWith('.invalid');
}

function safePublicSiteUrl(value: string) {
  const url = safeUrl(value, ['https:']);
  if (!url || url.username || url.password || url.search || url.hash || isLocalHostname(url.hostname)) return null;
  if (url.pathname !== '/' && url.pathname !== '') return null;
  return new URL('/', url.origin);
}

function safeContactUrl(value: string) {
  const url = safeUrl(value, ['https:', 'mailto:']);
  if (!url || url.username || url.password) return null;
  if (url.protocol === 'mailto:' && (!url.pathname.includes('@') || url.pathname.includes(','))) return null;
  if (url.protocol === 'https:' && isLocalHostname(url.hostname)) return null;
  return url;
}

export function resolveSiteConfig(input: SiteConfigInput): SiteConfig {
  const configuredUrl = safePublicSiteUrl(clean(input.siteUrl));
  const operator = clean(input.operator);
  const contactLabel = clean(input.contactLabel);
  const contact = safeContactUrl(clean(input.contactUrl));
  const isPublicReady = Boolean(configuredUrl && operator && contactLabel && contact);
  const publicReleaseRequested = clean(input.publicRelease) === '1';

  if (publicReleaseRequested && !isPublicReady) {
    throw new Error(
      'PUBLIC_RELEASE=1 requires NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SITE_OPERATOR, ' +
      'NEXT_PUBLIC_SITE_CONTACT_LABEL, and NEXT_PUBLIC_SITE_CONTACT_URL.',
    );
  }

  return {
    url: configuredUrl ?? new URL(LOCAL_SITE_URL),
    operator: operator || 'Color Toolbox 運営',
    contactLabel: contactLabel || '公開元へお問い合わせください',
    contactUrl: contact?.toString() ?? '',
    isPublicRelease: publicReleaseRequested && isPublicReady,
    isPublicReady,
  };
}

export const SITE_CONFIG = resolveSiteConfig({
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  operator: process.env.NEXT_PUBLIC_SITE_OPERATOR,
  contactLabel: process.env.NEXT_PUBLIC_SITE_CONTACT_LABEL,
  contactUrl: process.env.NEXT_PUBLIC_SITE_CONTACT_URL,
  publicRelease: process.env.PUBLIC_RELEASE,
});

export const SITE_TITLE = 'Color Toolbox — 色の作業台';
export const SITE_DESCRIPTION = '色を探す・拾う・作る・変換する・組み合わせるための、ブラウザで使えるカラー統合ツール。';
export const POLICY_UPDATED_AT = '2026-08-25';

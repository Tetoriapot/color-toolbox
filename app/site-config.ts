const LOCAL_SITE_URL = 'http://localhost:3210';
export const DEFAULT_SITE_CONTACT_LABEL = 'Tetoriapot 公式サイト';
export const DEFAULT_SITE_CONTACT_URL = 'https://tetoriapot.sakura.ne.jp/index.html';

export type SiteConfigInput = {
  siteUrl?: string;
  operator?: string;
  contactLabel?: string;
  contactUrl?: string;
  publicRelease?: string;
  hostingProviderName?: string;
  hostingPrivacyUrl?: string;
};

export type SiteConfig = {
  url: URL;
  operator: string;
  contactLabel: string;
  contactUrl: string;
  isPublicRelease: boolean;
  isPublicReady: boolean;
  basePath: string;
  hostingProviderName: string;
  hostingPrivacyUrl: string;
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
  const trimmedPath = url.pathname.replace(/\/+$/, '');
  if (trimmedPath && !/^\/[A-Za-z0-9._~-]+$/.test(trimmedPath)) return null;
  url.pathname = trimmedPath ? `${trimmedPath}/` : '/';
  return url;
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
  const hostingProviderName = clean(input.hostingProviderName);
  const hostingPrivacy = safeUrl(clean(input.hostingPrivacyUrl), ['https:']);
  const safeHostingPrivacy = hostingPrivacy && !isLocalHostname(hostingPrivacy.hostname)
    ? hostingPrivacy
    : null;
  const isPublicReady = Boolean(
    configuredUrl && operator && contactLabel && contact && hostingProviderName && safeHostingPrivacy,
  );
  const publicReleaseRequested = clean(input.publicRelease) === '1';

  if (publicReleaseRequested && !isPublicReady) {
    throw new Error(
      'PUBLIC_RELEASE=1 requires NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_SITE_OPERATOR, ' +
      'NEXT_PUBLIC_SITE_CONTACT_LABEL, NEXT_PUBLIC_SITE_CONTACT_URL, and hosting provider details.',
    );
  }

  const url = configuredUrl ?? new URL(LOCAL_SITE_URL);
  return {
    url,
    operator: operator || 'Color Toolbox 運営',
    contactLabel: contactLabel || '公開元へお問い合わせください',
    contactUrl: contact?.toString() ?? '',
    isPublicRelease: publicReleaseRequested && isPublicReady,
    isPublicReady,
    basePath: url.pathname === '/' ? '' : url.pathname.replace(/\/$/, ''),
    hostingProviderName: hostingProviderName || 'ローカル環境',
    hostingPrivacyUrl: safeHostingPrivacy?.toString() ?? '',
  };
}

export function absoluteSiteUrl(path: string, base = SITE_CONFIG.url) {
  return new URL(path.replace(/^\/+/, ''), base).toString();
}

const isGitHubPages = process.env.GITHUB_PAGES === '1';

export const SITE_CONFIG = resolveSiteConfig({
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  operator: process.env.NEXT_PUBLIC_SITE_OPERATOR,
  contactLabel: process.env.NEXT_PUBLIC_SITE_CONTACT_LABEL?.trim() || DEFAULT_SITE_CONTACT_LABEL,
  contactUrl: process.env.NEXT_PUBLIC_SITE_CONTACT_URL?.trim() || DEFAULT_SITE_CONTACT_URL,
  publicRelease: process.env.PUBLIC_RELEASE,
  hostingProviderName: process.env.NEXT_PUBLIC_HOSTING_PROVIDER_NAME?.trim()
    || (isGitHubPages ? 'GitHub Pages' : 'OpenAI Sites'),
  hostingPrivacyUrl: process.env.NEXT_PUBLIC_HOSTING_PRIVACY_URL?.trim()
    || (isGitHubPages
      ? 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement'
      : 'https://openai.com/policies/privacy-policy/'),
});

export const SITE_TITLE = 'Color Toolbox — 色の作業台';
export const SITE_DESCRIPTION = '色を探す・拾う・作る・変換する・組み合わせるための、ブラウザで使えるカラー統合ツール。';
export const POLICY_UPDATED_AT = '2026-08-25';

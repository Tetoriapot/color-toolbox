export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'none'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // Vinext and the Next.js static export emit inline hydration scripts.
  // External and dynamically evaluated scripts remain blocked.
  "script-src 'self' 'unsafe-inline'",
  "script-src-attr 'none'",
  "worker-src 'none'",
  "connect-src 'self'",
  "media-src 'none'",
  "manifest-src 'self'",
].join('; ');

export const STRICTER_CSP_CANDIDATE = CONTENT_SECURITY_POLICY.replace(
  "script-src 'self' 'unsafe-inline'",
  "script-src 'self'",
);

// CSP delivered in HTML cannot enforce frame-ancestors. Keep the remaining
// directives as a best-effort safeguard on static GitHub Pages hosting.
export const STATIC_CONTENT_SECURITY_POLICY = CONTENT_SECURITY_POLICY.replace(
  "frame-ancestors 'none'; ",
  '',
);

// Cross-subdomain session cookies (.sovdash.com) & strict credentialed CORS helper

const ALLOWED_ORIGINS = new Set([
  'https://sovdash.com',
  'https://www.sovdash.com',
  'https://app.sovdash.com'
]);

export function getAllowedOrigin(request) {
  const origin = String(request?.headers?.get?.('origin') || '').trim();
  if (!origin) return null;
  if (ALLOWED_ORIGINS.has(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  return null;
}

export function getCrossOriginAccountHeaders(request) {
  const origin = getAllowedOrigin(request);
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Session-Token',
    Vary: 'Origin'
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
  }
  return headers;
}

export function getSessionCookieOptions(request, maxAgeSeconds = 30 * 24 * 60 * 60) {
  const host = String(request?.headers?.get?.('host') || '').toLowerCase();
  const isSovdashDomain = host === 'sovdash.com' || host.endsWith('.sovdash.com');
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');

  const opts = {
    httpOnly: true,
    secure: isSovdashDomain || (process.env.NODE_ENV === 'production' && !isLocal),
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeSeconds
  };

  if (isSovdashDomain) {
    opts.domain = '.sovdash.com';
  }

  return opts;
}

export function clearCookieAcrossScopes(response, request, name) {
  const base = getSessionCookieOptions(request, 0);
  response.cookies.set(name, '', { ...base, maxAge: 0 });
  if (base.domain) {
    // Also clear host-only cookie if a legacy cookie was issued without domain
    const { domain, ...hostOnly } = base;
    response.cookies.set(name, '', { ...hostOnly, maxAge: 0 });
  }
}

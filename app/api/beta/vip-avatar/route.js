import { NextResponse } from 'next/server';
import { ALL_VIP_SLUGS, ICC_WARRANT_SLUGS } from '@/lib/vipRosters';

const ICC_SLUG_SET = new Set(ICC_WARRANT_SLUGS);

function buildIccWarrantBadgeSvg(slug) {
  const parts = String(slug || 'IC').replace(/[().]/g, '').split('_').filter(Boolean);
  const initials = parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : String(parts[0] || 'IC').slice(0, 2).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <defs>
    <radialGradient id="iccBg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#3b0a14"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </radialGradient>
  </defs>
  <rect width="240" height="240" fill="url(#iccBg)"/>
  <circle cx="120" cy="120" r="108" fill="none" stroke="#dc2626" stroke-width="5" opacity="0.85"/>
  <path d="M120 42 V92 M94 56 H146 M94 56 L82 82 H106 Z M146 56 L134 82 H158 Z" stroke="#fca5a5" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>
  <text x="120" y="154" text-anchor="middle" fill="#ffffff" font-family="system-ui,Segoe UI,Arial,sans-serif" font-size="68" font-weight="800" letter-spacing="2">${initials}</text>
  <text x="120" y="190" text-anchor="middle" fill="#f87171" font-family="monospace" font-size="18" font-weight="700" letter-spacing="3">ICC WARRANT</text>
</svg>`;
}

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_UPSTREAM_CONCURRENCY = 4;

const avatarCache = new Map();
const negativeCache = new Map();
const inFlightRequests = new Map();

let activeUpstreamFetches = 0;
const upstreamWaitQueue = [];

async function withUpstreamSlot(fn) {
  if (activeUpstreamFetches >= MAX_UPSTREAM_CONCURRENCY) {
    await new Promise((resolve) => upstreamWaitQueue.push(resolve));
  }
  activeUpstreamFetches += 1;
  try {
    return await fn();
  } finally {
    activeUpstreamFetches -= 1;
    const next = upstreamWaitQueue.shift();
    if (next) next();
  }
}

async function fetchWithRetry(url, options, maxAttempts = 3) {
  let lastRes = null;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const res = await fetch(url, options);
      if (res.status !== 429 && res.status !== 503) return res;
      lastRes = res;
    } catch (err) {
      if (attempt === maxAttempts - 1) throw err;
    }
    const backoffMs = 350 * (attempt + 1);
    await new Promise((r) => setTimeout(r, backoffMs));
  }
  return lastRes;
}

// Verified, authentic portrait URLs for slugs whose English Wikipedia summary lacks an image
const DIRECT_PORTRAIT_URLS = {
  'C._C._Wei': 'https://commons.wikimedia.org/wiki/Special:FilePath/2026_C._C._Wei_(cropped).jpg?width=260',
  'Christophe_Fouquet': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ursula_von_der_Leyen_%26_Christophe_Fouquet_-_2025.jpg?width=260',
  'David_Sanakoev': 'https://commons.wikimedia.org/wiki/Special:FilePath/David_Sanakoev_cropped.jpg?width=260',
  'Joseph_Kony': 'https://cdn.britannica.com/09/232209-050-C8E833FE/Ugandan-rebel-Joseph-Kony-2006.jpg'
};

async function resolveWikipediaThumbUrl(slug, headers) {
  if (DIRECT_PORTRAIT_URLS[slug]) {
    return DIRECT_PORTRAIT_URLS[slug];
  }

  try {
    const summaryRes = await fetchWithRetry(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
      { headers, signal: AbortSignal.timeout(5000) }
    );
    if (summaryRes?.ok) {
      const json = await summaryRes.json();
      const candidate = json?.thumbnail?.source || json?.originalimage?.source;
      if (candidate && /^https:\/\//i.test(candidate)) return candidate;
    }
  } catch {}

  // Fallback to Action API pageimages with redirect resolution
  try {
    const queryRes = await fetchWithRetry(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(slug)}&prop=pageimages&piprop=thumbnail&pithumbsize=260&redirects=1&format=json`,
      { headers, signal: AbortSignal.timeout(5000) }
    );
    if (queryRes?.ok) {
      const qj = await queryRes.json();
      const pages = qj?.query?.pages || {};
      for (const page of Object.values(pages)) {
        const src = page?.thumbnail?.source;
        if (src && /^https:\/\//i.test(src)) return src;
      }
    }
  } catch {}

  // Fallback to Wikidata P18 property for entities lacking an English Wikipedia infobox image
  try {
    const qName = slug.replace(/_/g, ' ');
    const wdRes = await fetchWithRetry(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(qName)}&language=en&format=json&limit=1`,
      { headers, signal: AbortSignal.timeout(4500) }
    );
    if (wdRes?.ok) {
      const wd = await wdRes.json();
      const qid = wd?.search?.[0]?.id;
      if (qid) {
        const entRes = await fetchWithRetry(
          `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`,
          { headers, signal: AbortSignal.timeout(4500) }
        );
        if (entRes?.ok) {
          const ej = await entRes.json();
          const p18File = ej?.entities?.[qid]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
          if (p18File && !/\.(pdf|ogg|ogv|webm|svg)$/i.test(p18File)) {
            return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p18File.replace(/ /g, '_'))}?width=260`;
          }
        }
      }
    }
  } catch {}

  return null;
}

async function resolveAndFetchAvatar(slug) {
  const wikiHeaders = {
    'User-Agent': 'SovereignObservatory/2.7 (https://app.sovdash.com; contact@sovdash.com)',
    Accept: 'application/json'
  };

  const thumbUrl = await withUpstreamSlot(() => resolveWikipediaThumbUrl(slug, wikiHeaders));
  if (!thumbUrl) {
    negativeCache.set(slug, Date.now());
    return { status: 404, error: 'No portrait thumbnail available' };
  }

  const imgRes = await withUpstreamSlot(() =>
    fetchWithRetry(thumbUrl, {
      headers: { 'User-Agent': wikiHeaders['User-Agent'], Accept: 'image/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(6500)
    })
  );

  if (!imgRes || !imgRes.ok) {
    return { status: imgRes?.status || 502, error: `Image fetch HTTP ${imgRes?.status || 'ERR'}` };
  }

  const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
  if (!contentType.startsWith('image/')) {
    return { status: 404, error: 'Non-image response returned by upstream' };
  }

  const arrayBuffer = await imgRes.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  avatarCache.set(slug, { buffer, contentType, fetchedAt: Date.now() });
  return { status: 200, buffer, contentType };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = String(searchParams.get('slug') || '').trim();

    if (!ALL_VIP_SLUGS.has(slug)) {
      return NextResponse.json({ error: 'Unknown VIP portrait slug' }, { status: 400 });
    }

    const now = Date.now();
    const cached = avatarCache.get(slug);
    if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
      return new NextResponse(cached.buffer, {
        status: 200,
        headers: {
          'Content-Type': cached.contentType,
          'Cache-Control': 'public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800'
        }
      });
    }

    const negAt = negativeCache.get(slug);
    if (negAt && now - negAt < NEGATIVE_CACHE_TTL_MS) {
      return NextResponse.json({ error: 'No portrait thumbnail available' }, {
        status: 404,
        headers: { 'Cache-Control': 'public, s-maxage=3600, max-age=3600' }
      });
    }

    let pending = inFlightRequests.get(slug);
    if (!pending) {
      pending = resolveAndFetchAvatar(slug).finally(() => {
        inFlightRequests.delete(slug);
      });
      inFlightRequests.set(slug, pending);
    }

    const result = await pending;
    if (result.status !== 200) {
      if (ICC_SLUG_SET.has(slug)) {
        const svg = buildIccWarrantBadgeSvg(slug);
        return new NextResponse(svg, {
          status: 200,
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, max-age=3600'
          }
        });
      }
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return new NextResponse(result.buffer, {
      status: 200,
      headers: {
        'Content-Type': result.contentType,
        'Cache-Control': 'public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800'
      }
    });
  } catch (err) {
    console.error('[/api/beta/vip-avatar] Error:', err.message);
    return NextResponse.json({ error: 'Portrait fetch failed' }, { status: 500 });
  }
}

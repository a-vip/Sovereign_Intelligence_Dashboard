import { NextResponse } from 'next/server';
import { ALL_VIP_SLUGS, ICC_WARRANT_SLUGS } from '@/lib/vipRosters';

const ICC_SLUG_SET = new Set(ICC_WARRANT_SLUGS);

function buildIccWarrantBadgeSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <defs>
    <radialGradient id="iccSilBg" cx="50%" cy="35%" r="72%">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </radialGradient>
  </defs>
  <rect width="240" height="240" fill="url(#iccSilBg)"/>
  <circle cx="120" cy="120" r="112" fill="none" stroke="#dc2626" stroke-width="5" opacity="0.82"/>
  <circle cx="120" cy="92" r="38" fill="#64748b"/>
  <path d="M52 212 C56 164 84 146 120 146 C156 146 184 164 188 212 Z" fill="#64748b"/>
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

// Verified, authentic portrait URLs (official ICC Flickr, Wikimedia Commons, Britannica)
const DIRECT_PORTRAIT_URLS = {
  'C._C._Wei': 'https://commons.wikimedia.org/wiki/Special:FilePath/2026_C._C._Wei_(cropped).jpg?width=260',
  'Christophe_Fouquet': 'https://commons.wikimedia.org/wiki/Special:FilePath/Ursula_von_der_Leyen_%26_Christophe_Fouquet_-_2025.jpg?width=260',
  'David_Sanakoev': 'https://commons.wikimedia.org/wiki/Special:FilePath/David_Sanakoev_cropped.jpg?width=260',
  'Joseph_Kony': 'https://cdn.britannica.com/09/232209-050-C8E833FE/Ugandan-rebel-Joseph-Kony-2006.jpg',
  'Ahmad_Harun': 'https://live.staticflickr.com/2551/3983446148_739cda7934_n.jpg',
  'Khaled_Mohamed_Ali_El_Hishri': 'https://live.staticflickr.com/65535/54961619590_1c7d777ac6_n.jpg'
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
      if (ICC_SLUG_SET.has(slug)) {
        return new NextResponse(buildIccWarrantBadgeSvg(), {
          status: 200,
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'Cache-Control': 'public, s-maxage=3600, max-age=3600'
          }
        });
      }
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
        const svg = buildIccWarrantBadgeSvg();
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

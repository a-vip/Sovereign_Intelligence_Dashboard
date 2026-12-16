import { NextResponse } from 'next/server';
import { ALL_VIP_SLUGS } from '@/lib/vipRosters';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const avatarCache = new Map();

async function resolveWikipediaThumbUrl(slug, headers) {
  try {
    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
      { headers, signal: AbortSignal.timeout(4500) }
    );
    if (summaryRes.ok) {
      const json = await summaryRes.json();
      const candidate = json?.thumbnail?.source || json?.originalimage?.source;
      if (candidate && /^https:\/\//i.test(candidate)) return candidate;
    }
  } catch {}

  // Fallback to Action API pageimages with redirect resolution
  try {
    const queryRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(slug)}&prop=pageimages&piprop=thumbnail&pithumbsize=240&redirects=1&format=json`,
      { headers, signal: AbortSignal.timeout(4500) }
    );
    if (queryRes.ok) {
      const qj = await queryRes.json();
      const pages = qj?.query?.pages || {};
      for (const page of Object.values(pages)) {
        const src = page?.thumbnail?.source;
        if (src && /^https:\/\//i.test(src)) return src;
      }
    }
  } catch {}

  return null;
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

    const wikiHeaders = {
      'User-Agent': 'SovereignObservatory/2.6 (https://app.sovdash.com; contact@sovdash.com)',
      Accept: 'application/json'
    };

    const thumbUrl = await resolveWikipediaThumbUrl(slug, wikiHeaders);
    if (!thumbUrl) {
      return NextResponse.json({ error: 'No portrait thumbnail available' }, { status: 404 });
    }

    const imgRes = await fetch(thumbUrl, {
      headers: { 'User-Agent': wikiHeaders['User-Agent'], Accept: 'image/*' },
      signal: AbortSignal.timeout(5000)
    });
    if (!imgRes.ok) {
      return NextResponse.json({ error: `Image fetch HTTP ${imgRes.status}` }, { status: imgRes.status });
    }

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await imgRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    avatarCache.set(slug, { buffer, contentType, fetchedAt: now });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, s-maxage=86400, max-age=86400, stale-while-revalidate=604800'
      }
    });
  } catch (err) {
    console.error('[/api/beta/vip-avatar] Error:', err.message);
    return NextResponse.json({ error: 'Portrait fetch failed' }, { status: 500 });
  }
}

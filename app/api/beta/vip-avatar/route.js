import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const ALLOWED_SLUGS = new Set([
  'Donald_Trump',
  'Keir_Starmer',
  'Emmanuel_Macron',
  'Friedrich_Merz',
  'Ursula_von_der_Leyen',
  'António_Guterres',
  'Xi_Jinping',
  'Narendra_Modi',
  'Shigeru_Ishiba',
  'Luiz_Inácio_Lula_da_Silva',
  'Volodymyr_Zelenskyy',
  'Benjamin_Netanyahu',
  'Mohammed_bin_Salman',
  'Mohamed_bin_Zayed_Al_Nahyan',
  'Recep_Tayyip_Erdoğan',
  'Lee_Jae-myung',
  'Mark_Carney',
  'Anthony_Albanese',
  'Cyril_Ramaphosa',
  'Prabowo_Subianto',
  'Bola_Tinubu',
  'Claudia_Sheinbaum'
]);

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const avatarCache = new Map();

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = String(searchParams.get('slug') || '').trim();

    if (!ALLOWED_SLUGS.has(slug)) {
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
      'User-Agent': 'SovereignObservatory/2.5 (https://app.sovdash.com; contact@sovdash.com)',
      Accept: 'application/json'
    };

    const summaryRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`,
      { headers: wikiHeaders, signal: AbortSignal.timeout(4500) }
    );
    if (!summaryRes.ok) {
      return NextResponse.json({ error: `Wikipedia summary HTTP ${summaryRes.status}` }, { status: 404 });
    }
    const summaryJson = await summaryRes.json();
    const thumbUrl = summaryJson?.thumbnail?.source || summaryJson?.originalimage?.source;
    if (!thumbUrl || !/^https:\/\//i.test(thumbUrl)) {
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

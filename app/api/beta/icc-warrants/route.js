import { NextResponse } from 'next/server';
import { formatTimeAgo } from '@/lib/vipRosters';
import LOCAL_ICC_SNAPSHOT from '@/data/iccWarrantsSnapshot.json';

export const dynamic = 'force-dynamic';

const REMOTE_ICC_URL =
  'https://raw.githubusercontent.com/a-vip/sovdash-icc-warrants-engine/main/dist/icc-warrants.json';
const CACHE_TTL_MS = 10 * 60 * 1000;
let iccCache = { fetchedAt: 0, payload: null };

function inferCountryCode(countryStr = '') {
  const c = String(countryStr || '').toLowerCase();
  if (c.includes('israel')) return 'il';
  if (c.includes('russia')) return 'ru';
  if (c.includes('afghanistan')) return 'af';
  if (c.includes('sudan')) return 'sd';
  if (c.includes('uganda')) return 'ug';
  if (c.includes('myanmar')) return 'mm';
  if (c.includes('philippines')) return 'ph';
  if (c.includes('libya')) return 'ly';
  if (c.includes('georgia')) return 'ge';
  return null;
}

export async function GET() {
  try {
    const now = Date.now();
    let snapshot = LOCAL_ICC_SNAPSHOT;

    if (iccCache.payload && now - iccCache.fetchedAt < CACHE_TTL_MS) {
      snapshot = iccCache.payload;
    } else {
      try {
        const res = await fetch(REMOTE_ICC_URL, {
          headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
          signal: AbortSignal.timeout(2800),
          cache: 'no-store'
        });
        if (res.ok) {
          const remote = await res.json();
          if (Array.isArray(remote?.warrants) && remote.warrants.length > 0) {
            snapshot = remote;
            iccCache = { fetchedAt: now, payload: remote };
          }
        }
      } catch {
        // Fallback cleanly to bundled snapshot
      }
    }

    const updatedIso = snapshot?.updatedAt || new Date().toISOString();
    const warrants = (Array.isArray(snapshot?.warrants) ? snapshot.warrants : []).map((w) => {
      const verifiedAt = w.verifiedAt || updatedIso;
      const reportedAt = w.reportedAt || verifiedAt;
      return {
        ...w,
        countryCode: w.countryCode || inferCountryCode(w.country),
        avatarUrl: `/api/beta/vip-avatar?slug=${encodeURIComponent(w.wikiSlug)}`,
        verifiedAt,
        updatedAt: verifiedAt,
        updatedAgo: formatTimeAgo(verifiedAt),
        reportedAgo: formatTimeAgo(reportedAt)
      };
    });

    return NextResponse.json(
      {
        success: true,
        beta: true,
        engineRepo: snapshot?.engineRepo || 'https://github.com/a-vip/sovdash-icc-warrants-engine',
        court: snapshot?.court || 'International Criminal Court (ICC)',
        count: warrants.length,
        updatedAt: updatedIso,
        updatedAgo: formatTimeAgo(updatedIso),
        warrants
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('[/api/beta/icc-warrants] Error:', error);
    return NextResponse.json({ success: false, error: error.message, warrants: [] }, { status: 500 });
  }
}

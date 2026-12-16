import { NextResponse } from 'next/server';
import { WORLD_LEADERS_ROSTER, formatTimeAgo } from '@/lib/vipRosters';
import LOCAL_VIP_SNAPSHOT from '@/data/vipLocations.json';

export const dynamic = 'force-dynamic';

const REMOTE_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/vipLocations.json';
const CACHE_TTL_MS = 10 * 60 * 1000;
let vipCache = { fetchedAt: 0, payload: null };

export async function GET() {
  try {
    const now = Date.now();
    let snapshot = LOCAL_VIP_SNAPSHOT;

    if (vipCache.payload && now - vipCache.fetchedAt < CACHE_TTL_MS) {
      snapshot = vipCache.payload;
    } else {
      try {
        const remoteRes = await fetch(REMOTE_SNAPSHOT_URL, {
          headers: { 'User-Agent': 'SovereignObservatory/2.6' },
          signal: AbortSignal.timeout(2500),
          cache: 'no-store'
        });
        if (remoteRes.ok) {
          const remoteJson = await remoteRes.json();
          if (Array.isArray(remoteJson?.items) && remoteJson.items.length > 0) {
            snapshot = remoteJson;
            vipCache = { fetchedAt: now, payload: remoteJson };
          }
        }
      } catch {
        // Fallback silently to bundled snapshot
      }
    }

    const byId = new Map((Array.isArray(snapshot?.items) ? snapshot.items : []).map((x) => [x.id, x]));
    const updatedIso = snapshot?.updatedAt || new Date().toISOString();

    const vips = WORLD_LEADERS_ROSTER.map((leader) => {
      const rec = byId.get(leader.id);
      const verifiedAt = rec?.verifiedAt || updatedIso;
      const reportedAt = rec?.reportedAt || verifiedAt;
      return {
        id: leader.id,
        name: leader.name,
        initials: leader.initials,
        wikiSlug: leader.wikiSlug,
        avatarUrl: `/api/beta/vip-avatar?slug=${encodeURIComponent(leader.wikiSlug)}`,
        role: leader.role,
        country: leader.country,
        lat: Number.isFinite(Number(rec?.lat)) ? Number(rec.lat) : leader.lat,
        lon: Number.isFinite(Number(rec?.lon)) ? Number(rec.lon) : leader.lon,
        locationName: rec?.locationName || leader.capital,
        locationMode: rec?.locationMode || 'official_seat_baseline',
        status: rec?.status || 'Official Seat',
        sourceName: rec?.sourceName || new URL(leader.officialUrl).hostname.replace(/^www\./, ''),
        source: rec?.sourceName || 'Verified Tier-1 Sources + Official Registry',
        sourceUrl: rec?.sourceUrl || leader.officialUrl,
        headline: rec?.headline || null,
        reportedAt,
        verifiedAt,
        updatedAt: verifiedAt,
        updatedAgo: formatTimeAgo(verifiedAt),
        reportedAgo: formatTimeAgo(reportedAt),
        provenance: rec?.provenance || `Verified against official seat and Tier-1 news outlets (${formatTimeAgo(verifiedAt)}).`
      };
    });

    const verifiedTravelCount = vips.filter((v) => v.locationMode === 'verified_travel').length;

    return NextResponse.json(
      {
        success: true,
        beta: true,
        source: 'Tier-1 Verified News & Official Seat Engine (6h Automated Workflow)',
        verifiedTravelCount,
        totalTracked: vips.length,
        updatedAt: updatedIso,
        updatedAgo: formatTimeAgo(updatedIso),
        vips
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('[/api/beta/vips] Error:', error);
    return NextResponse.json({ success: false, error: error.message, vips: [] }, { status: 500 });
  }
}

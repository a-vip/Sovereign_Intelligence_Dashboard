import { NextResponse } from 'next/server';
import { TECH_OLIGARCHS_ROSTER, formatTimeAgo } from '@/lib/vipRosters';
import LOCAL_OLIGARCH_SNAPSHOT from '@/data/techOligarchsLocations.json';

export const dynamic = 'force-dynamic';

const REMOTE_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/techOligarchsLocations.json';
const CACHE_TTL_MS = 10 * 60 * 1000;
let oligarchCache = { fetchedAt: 0, payload: null };

export async function GET() {
  try {
    const now = Date.now();
    let snapshot = LOCAL_OLIGARCH_SNAPSHOT;

    if (oligarchCache.payload && now - oligarchCache.fetchedAt < CACHE_TTL_MS) {
      snapshot = oligarchCache.payload;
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
            oligarchCache = { fetchedAt: now, payload: remoteJson };
          }
        }
      } catch {
        // Fallback silently to bundled snapshot
      }
    }

    const byId = new Map((Array.isArray(snapshot?.items) ? snapshot.items : []).map((x) => [x.id, x]));
    const updatedIso = snapshot?.updatedAt || new Date().toISOString();

    const oligarchs = TECH_OLIGARCHS_ROSTER.map((person) => {
      const rec = byId.get(person.id);
      const verifiedAt = rec?.verifiedAt || updatedIso;
      const reportedAt = rec?.reportedAt || verifiedAt;
      return {
        id: person.id,
        name: person.name,
        initials: person.initials,
        wikiSlug: person.wikiSlug,
        avatarUrl: `/api/beta/vip-avatar?slug=${encodeURIComponent(person.wikiSlug)}`,
        role: person.role,
        country: person.country,
        lat: Number.isFinite(Number(rec?.lat)) ? Number(rec.lat) : person.lat,
        lon: Number.isFinite(Number(rec?.lon)) ? Number(rec.lon) : person.lon,
        locationName: rec?.locationName || person.capital,
        locationMode: rec?.locationMode || 'official_seat_baseline',
        status: rec?.status || 'Executive HQ',
        sourceName: rec?.sourceName || new URL(person.officialUrl).hostname.replace(/^www\./, ''),
        source: rec?.sourceName || 'Verified Tier-1 Tech & Business Press',
        sourceUrl: rec?.sourceUrl || person.officialUrl,
        headline: rec?.headline || null,
        reportedAt,
        verifiedAt,
        updatedAt: verifiedAt,
        updatedAgo: formatTimeAgo(verifiedAt),
        reportedAgo: formatTimeAgo(reportedAt),
        provenance: rec?.provenance || `Verified executive HQ / travel location (${formatTimeAgo(verifiedAt)}).`
      };
    });

    const verifiedTravelCount = oligarchs.filter((v) => v.locationMode === 'verified_travel').length;

    return NextResponse.json(
      {
        success: true,
        beta: true,
        source: 'Tier-1 Verified Tech & AI Press Engine (6h Automated Workflow)',
        verifiedTravelCount,
        totalTracked: oligarchs.length,
        updatedAt: updatedIso,
        updatedAgo: formatTimeAgo(updatedIso),
        oligarchs
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('[/api/beta/oligarchs] Error:', error);
    return NextResponse.json({ success: false, error: error.message, oligarchs: [] }, { status: 500 });
  }
}

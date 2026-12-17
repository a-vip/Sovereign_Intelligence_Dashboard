import { NextResponse } from 'next/server';
import { WORLD_LEADERS_ROSTER, formatTimeAgo, formatRelativeLong } from '@/lib/vipRosters';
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
          headers: { 'User-Agent': 'SovereignObservatory/2.8' },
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
      const confirmedAt = rec?.confirmedAt || (rec?.sourceType && rec.sourceType !== 'Default' ? rec.reportedAt : null);
      const defaultDisplay = leader.seatVenue ? `${leader.seatVenue}, ${leader.capital}` : leader.capital;
      const displayLocation = rec?.displayLocation || rec?.locationName || defaultDisplay;
      const sourceType = rec?.sourceType || 'Default';
      const confidence = rec?.confidence || (sourceType === 'Default' ? 'Low' : 'Medium');

      return {
        id: leader.id,
        name: leader.name,
        initials: leader.initials,
        wikiSlug: leader.wikiSlug,
        avatarUrl: `/api/beta/vip-avatar?slug=${encodeURIComponent(leader.wikiSlug)}`,
        role: leader.role,
        country: leader.country,
        countryCode: rec?.countryCode || leader.countryCode,
        seatVenue: leader.seatVenue,
        venueName: rec?.venueName ?? (sourceType === 'Default' ? leader.seatVenue : null),
        cityCountry: rec?.cityCountry || rec?.locationName || leader.capital,
        displayLocation,
        locationName: displayLocation,
        locationPrecision: rec?.locationPrecision || (sourceType === 'Default' ? 'default' : 'city'),
        lat: Number.isFinite(Number(rec?.lat)) ? Number(rec.lat) : leader.lat,
        lon: Number.isFinite(Number(rec?.lon)) ? Number(rec.lon) : leader.lon,
        locationMode: rec?.locationMode || 'official_seat_baseline',
        lastSeenText: rec?.lastSeenText || 'Unable to determine current location.',
        nextScheduledText: rec?.nextScheduledText || null,
        sourceType,
        sourceName: rec?.sourceName || new URL(leader.officialUrl).hostname.replace(/^www\./, ''),
        source: rec?.sourceName || 'Verified Tier-1 Sources + Official Registry',
        sourceUrl: rec?.sourceUrl || leader.officialUrl,
        headline: rec?.headline || null,
        evidenceSummary: rec?.evidenceSummary || 'No recent public confirmation',
        confidence,
        confirmedAt,
        confirmedAgo: confirmedAt ? formatRelativeLong(confirmedAt) : null,
        reportedAt: confirmedAt || verifiedAt,
        verifiedAt,
        updatedAt: verifiedAt,
        updatedAgo: formatRelativeLong(verifiedAt)
      };
    });

    const verifiedTravelCount = vips.filter((v) => v.locationMode === 'verified_travel').length;

    return NextResponse.json(
      {
        success: true,
        beta: true,
        source: 'Tier-1 Verified News & Official Seat Engine (4h Automated Workflow)',
        verifiedTravelCount,
        confirmedCount: vips.filter((v) => v.sourceType !== 'Default').length,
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

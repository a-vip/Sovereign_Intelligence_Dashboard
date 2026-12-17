import { NextResponse } from 'next/server';
import { TECH_OLIGARCHS_ROSTER, formatTimeAgo, formatRelativeLong } from '@/lib/vipRosters';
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
          headers: { 'User-Agent': 'SovereignObservatory/2.8' },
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
      const confirmedAt = rec?.confirmedAt || (rec?.sourceType && rec.sourceType !== 'Default' ? rec.reportedAt : null);
      const defaultDisplay = person.seatVenue ? `${person.seatVenue}, ${person.capital}` : person.capital;
      const displayLocation = rec?.displayLocation || rec?.locationName || defaultDisplay;
      const sourceType = rec?.sourceType || 'Default';
      const confidence = rec?.confidence || (sourceType === 'Default' ? 'Low' : 'Medium');

      return {
        id: person.id,
        name: person.name,
        initials: person.initials,
        wikiSlug: person.wikiSlug,
        avatarUrl: `/api/beta/vip-avatar?slug=${encodeURIComponent(person.wikiSlug)}`,
        role: person.role,
        company: rec?.company || person.company,
        companyDomain: rec?.companyDomain || person.companyDomain,
        country: person.country,
        countryCode: rec?.countryCode || person.countryCode,
        seatVenue: person.seatVenue,
        venueName: rec?.venueName ?? (sourceType === 'Default' ? person.seatVenue : null),
        cityCountry: rec?.cityCountry || rec?.locationName || person.capital,
        displayLocation,
        locationName: displayLocation,
        locationPrecision: rec?.locationPrecision || (sourceType === 'Default' ? 'default' : 'city'),
        lat: Number.isFinite(Number(rec?.lat)) ? Number(rec.lat) : person.lat,
        lon: Number.isFinite(Number(rec?.lon)) ? Number(rec.lon) : person.lon,
        locationMode: rec?.locationMode || 'official_seat_baseline',
        lastSeenText: rec?.lastSeenText || 'Unable to determine current location.',
        nextScheduledText: rec?.nextScheduledText || null,
        sourceType,
        sourceName: rec?.sourceName || new URL(person.officialUrl).hostname.replace(/^www\./, ''),
        source: rec?.sourceName || 'Verified Tier-1 Tech & Business Press',
        sourceUrl: rec?.sourceUrl || person.officialUrl,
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

    const verifiedTravelCount = oligarchs.filter((v) => v.locationMode === 'verified_travel').length;

    return NextResponse.json(
      {
        success: true,
        beta: true,
        source: 'Tier-1 Verified Tech & AI Press Engine (4h Automated Workflow)',
        verifiedTravelCount,
        confirmedCount: oligarchs.filter((v) => v.sourceType !== 'Default').length,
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

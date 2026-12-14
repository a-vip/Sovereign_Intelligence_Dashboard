import { NextResponse } from 'next/server';
import { GEOGRAPHIC_DIRECTORY } from '@/lib/geocoder';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = String(searchParams.get('q') || '').trim();
    const geonamesUser = process.env.GEONAMES_USERNAME;

    if (q && geonamesUser) {
      try {
        const res = await fetch(
          `https://secure.geonames.org/searchJSON?q=${encodeURIComponent(q)}&maxRows=25&featureClass=P&username=${encodeURIComponent(geonamesUser)}`,
          { signal: AbortSignal.timeout(3500), cache: 'no-store' }
        );
        if (res.ok) {
          const json = await res.json();
          const list = (json?.geonames || []).map((g) => ({
            id: `gn-${g.geonameId}`,
            name: `${g.name}${g.countryName ? `, ${g.countryName}` : ''}`,
            country: g.countryName || '',
            lat: Number(g.lat),
            lon: Number(g.lng),
            population: Number(g.population) || 0,
            source: 'GeoNames Live Gazetteer API',
            sourceUrl: `https://www.geonames.org/${g.geonameId}`
          }));
          if (list.length > 0) {
            return NextResponse.json({ success: true, beta: true, liveGeonames: true, places: list });
          }
        }
      } catch {}
    }

    // Deduplicate GEOGRAPHIC_DIRECTORY entries with town/city specificity >= 2
    const seen = new Set();
    const places = [];
    for (const entry of GEOGRAPHIC_DIRECTORY) {
      if ((entry.specificity || 1) < 2) continue;
      if (q && !entry.name.toLowerCase().includes(q.toLowerCase())) continue;
      const key = entry.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      places.push({
        id: `place-${places.length}-${key.replace(/[^a-z0-9]+/g, '-')}`,
        name: entry.name,
        region: entry.region || 'Global',
        lat: entry.lat,
        lon: entry.lon,
        source: geonamesUser ? 'GeoNames + Sovereign Town Gazetteer' : 'GeoNames-Aligned Town & Policy Gazetteer',
        sourceUrl: `https://www.geonames.org/search.html?q=${encodeURIComponent(entry.name.split(',')[0])}`
      });
    }

    return NextResponse.json(
      {
        success: true,
        beta: true,
        liveGeonames: Boolean(geonamesUser),
        count: places.length,
        places: places.slice(0, 120)
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } }
    );
  } catch (error) {
    console.error('[/api/beta/places] Error:', error);
    return NextResponse.json({ success: false, error: error.message, places: [] }, { status: 500 });
  }
}

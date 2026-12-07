import { NextResponse } from 'next/server';
import { AI_CASE_LAW, filterAiCaseLaw } from '@/lib/aiCaseLaw';
import { resolveApiAccess } from '@/lib/apiAuth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const access = await resolveApiAccess(request, { metric: 'apiRequests', countRequest: true });
  if (access.rateLimited) {
    return NextResponse.json(
      { error: `Monthly API quota reached (${access.quota.used}/${access.quota.limit}).` },
      { status: 429, headers: access.responseHeaders }
    );
  }

  const { searchParams } = new URL(request.url);
  const domain = searchParams.get('domain') || 'All';
  const region = searchParams.get('region') || 'All';
  const status = searchParams.get('status') || 'All';
  const q = searchParams.get('q') || '';
  const format = (searchParams.get('format') || 'json').toLowerCase();

  const cases = filterAiCaseLaw({ domain, region, status, q });

  if (format === 'geojson') {
    return NextResponse.json(
      {
        type: 'FeatureCollection',
        features: cases.map((c) => ({
          type: 'Feature',
          id: c.id,
          geometry: { type: 'Point', coordinates: [c.lon, c.lat] },
          properties: {
            id: c.id,
            name: c.name,
            shortName: c.shortName,
            jurisdiction: c.jurisdiction,
            country: c.country,
            region: c.region,
            court: c.court,
            docket: c.docket,
            citation: c.citation,
            year: c.year,
            domain: c.domain,
            status: c.status,
            holding: c.holding,
            policyImpact: c.policyImpact,
            url: c.url
          }
        }))
      },
      {
        headers: {
          ...access.responseHeaders,
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
        }
      }
    );
  }

  return NextResponse.json(
    {
      endpoint: 'https://app.sovdash.com/api/v1/cases',
      totalCatalog: AI_CASE_LAW.length,
      count: cases.length,
      cases
    },
    {
      headers: {
        ...access.responseHeaders,
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
      }
    }
  );
}

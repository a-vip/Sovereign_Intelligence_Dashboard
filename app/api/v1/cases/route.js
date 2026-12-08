import { NextResponse } from 'next/server';
import { resolveApiAccess } from '@/lib/apiAuth';
import { filterAiCaseLaw, getLiveAiCaseLaw } from '@/lib/aiCaseLaw';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const access = await resolveApiAccess(request, { metric: 'apiRequests', countRequest: true });
  if (access.rateLimited) {
    return NextResponse.json(
      { error: `Monthly API quota reached (${access.quota.used}/${access.quota.limit}).`, quota: access.quota },
      { status: 429, headers: access.responseHeaders }
    );
  }

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get('format') || 'json').toLowerCase();
  const domain = searchParams.get('domain') || 'All';
  const region = searchParams.get('region') || 'All';
  const status = searchParams.get('status') || 'All';
  const tier = searchParams.get('tier') || 'All';
  const q = searchParams.get('q') || '';

  const live = await getLiveAiCaseLaw();
  const cases = filterAiCaseLaw({ domain, region, status, tier, q }, live.cases);

  if (format === 'geojson') {
    const geojson = {
      type: 'FeatureCollection',
      metadata: {
        source: 'SovDash Global AI Case Law & Precedent Observatory',
        engineRepo: live.engineRepo,
        count: cases.length,
        apexCount: cases.filter((c) => c.courtTier === 'Apex / Constitutional').length,
        globalSouthCount: cases.filter((c) => Boolean(c.globalSouth)).length,
        lastSyncedAt: live.lastSyncedAt,
        generatedAt: new Date().toISOString(),
        quota: access.quota
      },
      features: cases.map((c) => ({
        type: 'Feature',
        id: c.id,
        geometry: {
          type: 'Point',
          coordinates: [c.lon, c.lat]
        },
        properties: {
          id: c.id,
          caseName: c.caseName,
          court: c.court,
          courtTier: c.courtTier,
          authorityScore: c.authorityScore,
          jurisdiction: c.jurisdiction,
          region: c.region,
          globalSouth: Boolean(c.globalSouth),
          decisionDate: c.decisionDate,
          domain: c.domain,
          status: c.status,
          citation: c.citation,
          bluebookCitation: c.bluebookCitation,
          holding: c.holding,
          practitionerTakeaway: c.practitionerTakeaway,
          legalPrinciples: c.legalPrinciples || [],
          statutesConstrued: c.statutesConstrued || [],
          sourceUrl: c.sourceUrl,
          secondaryUrl: c.secondaryUrl || null,
          primaryDocLabel: c.primaryDocLabel || c.sourceLabel,
          sourceLabel: c.sourceLabel
        }
      }))
    };

    return NextResponse.json(geojson, {
      headers: {
        ...access.responseHeaders,
        'Content-Type': 'application/geo+json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200'
      }
    });
  }

  return NextResponse.json(
    {
      cases,
      count: cases.length,
      apexCount: cases.filter((c) => c.courtTier === 'Apex / Constitutional').length,
      globalSouthCount: cases.filter((c) => Boolean(c.globalSouth)).length,
      engineRepo: live.engineRepo,
      lastSyncedAt: live.lastSyncedAt,
      quota: access.quota
    },
    {
      headers: {
        ...access.responseHeaders,
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200'
      }
    }
  );
}

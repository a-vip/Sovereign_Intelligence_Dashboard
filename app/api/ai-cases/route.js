import { NextResponse } from 'next/server';
import {
  CASE_LAW_DOMAINS,
  CASE_LAW_REGIONS,
  COURT_TIERS,
  filterAiCaseLaw,
  getLiveAiCaseLaw
} from '@/lib/aiCaseLaw';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const domain = searchParams.get('domain') || 'All';
  const region = searchParams.get('region') || 'All';
  const status = searchParams.get('status') || 'All';
  const tier = searchParams.get('tier') || 'All';
  const globalSouthOnly = searchParams.get('globalSouth') === 'true' || searchParams.get('globalSouth') === '1';
  const q = searchParams.get('q') || '';
  const refresh = searchParams.get('refresh') === '1';

  const live = await getLiveAiCaseLaw(refresh);
  const cases = filterAiCaseLaw(
    { domain, region, status, tier, globalSouthOnly, q },
    live.cases
  );

  const uniqueJurisdictions = new Set(cases.map((c) => c.jurisdiction).filter(Boolean));
  const apexCount = cases.filter((c) => c.courtTier === 'Apex / Constitutional').length;
  const globalSouthCount = cases.filter((c) => Boolean(c.globalSouth)).length;

  return NextResponse.json(
    {
      cases,
      domains: CASE_LAW_DOMAINS,
      regions: CASE_LAW_REGIONS,
      courtTiers: COURT_TIERS,
      discoveredCandidates: live.discoveredCandidates.slice(0, 20),
      meta: {
        total: cases.length,
        corpusTotal: live.cases.length,
        jurisdictionCount: uniqueJurisdictions.size,
        apexCount,
        globalSouthCount,
        discoveredCount: live.discoveredCandidateCount,
        engineRepo: live.engineRepo,
        remoteSynced: live.remoteSynced,
        lastSyncedAt: live.lastSyncedAt,
        updatedAt: new Date().toISOString()
      }
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200'
      }
    }
  );
}

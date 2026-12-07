import { NextResponse } from 'next/server';
import { AI_CASE_LAW, CASE_LAW_DOMAINS, CASE_LAW_REGIONS, filterAiCaseLaw } from '@/lib/aiCaseLaw';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const domain = searchParams.get('domain') || 'All';
  const region = searchParams.get('region') || 'All';
  const status = searchParams.get('status') || 'All';
  const q = searchParams.get('q') || '';

  const cases = filterAiCaseLaw({ domain, region, status, q });

  return NextResponse.json(
    {
      cases,
      domains: CASE_LAW_DOMAINS,
      regions: CASE_LAW_REGIONS,
      meta: {
        total: AI_CASE_LAW.length,
        matched: cases.length,
        decidedCount: AI_CASE_LAW.filter((c) => /decided|approved|settled/i.test(c.status)).length,
        activeCount: AI_CASE_LAW.filter((c) => !/decided|approved|settled/i.test(c.status)).length
      }
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
      }
    }
  );
}

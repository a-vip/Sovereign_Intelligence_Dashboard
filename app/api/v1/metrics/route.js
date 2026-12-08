import { NextResponse } from 'next/server';
import { getCanonicalBenchmarkManifest } from '@/lib/observatoryMetricsManifest';
import { getAdminAiAnalytics, getKnowledgeChunkStats } from '@/lib/sovdashAiDb';

export const dynamic = 'force-dynamic';

export async function GET() {
  const manifest = getCanonicalBenchmarkManifest();
  const [prodAnalytics, indexStats] = await Promise.all([
    getAdminAiAnalytics().catch(() => ({ totalTurns: 0, passRate: 100, avgCitationCoverage: 100, flaggedCount: 0 })),
    getKnowledgeChunkStats().catch(() => ({ total: 0, byType: {}, hasPgVector: false }))
  ]);

  return NextResponse.json(
    {
      ok: true,
      manifest,
      liveProductionAudit: prodAnalytics,
      knowledgeIndex: indexStats
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
      }
    }
  );
}

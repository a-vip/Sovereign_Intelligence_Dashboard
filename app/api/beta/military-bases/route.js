import { NextResponse } from 'next/server';
import { GLOBAL_MILITARY_BASES } from '@/lib/militaryBasesData';

export const dynamic = 'force-dynamic';

const BRANCH_COLORS = {
  'Air Base': '#38bdf8',
  'Naval Base': '#2563eb',
  'Joint / Strategic': '#ef4444',
  'Space / ISR': '#a855f7',
  'Army Garrison': '#10b981'
};

export async function GET() {
  try {
    const bases = GLOBAL_MILITARY_BASES.map((b) => ({
      ...b,
      color: BRANCH_COLORS[b.branch] || '#f59e0b'
    }));

    const byBranch = {};
    for (const b of bases) {
      byBranch[b.branch] = (byBranch[b.branch] || 0) + 1;
    }

    return NextResponse.json(
      {
        success: true,
        count: bases.length,
        byBranch,
        sources: ['US DoD Base Structure Report', 'UK Ministry of Defence', 'NATO SHAPE', 'CSIS AMTI', 'IISS / SIPRI'],
        bases
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } }
    );
  } catch (error) {
    console.error('[/api/beta/military-bases GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message, bases: [] }, { status: 500 });
  }
}

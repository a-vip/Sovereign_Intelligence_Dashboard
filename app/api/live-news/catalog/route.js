import { NextResponse } from 'next/server';
import { listCustomLiveStreams } from '@/lib/customLiveStreamsDb';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const all = await listCustomLiveStreams();
    const enabled = all.filter((s) => s.enabled !== false);
    return NextResponse.json(
      {
        success: true,
        updatedAt: new Date().toISOString(),
        builtInCount: 60,
        customStreams: enabled
      },
      {
        headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' }
      }
    );
  } catch {
    return NextResponse.json(
      { success: true, builtInCount: 60, customStreams: [] },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=180' } }
    );
  }
}

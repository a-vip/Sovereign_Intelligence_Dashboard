import { NextResponse } from 'next/server';
import LOCAL_EPOCH_INTEL from '@/data/epochIntelSnapshot.json';

export const dynamic = 'force-dynamic';

const REMOTE_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/epochIntelSnapshot.json';
const TTL_MS = 60 * 60 * 1000;
let cache = { fetchedAt: 0, payload: null };

export async function GET() {
  const now = Date.now();
  if (cache.payload && now - cache.fetchedAt < TTL_MS) {
    return NextResponse.json(cache.payload, {
      headers: { 'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=600' }
    });
  }

  let payload = LOCAL_EPOCH_INTEL;
  try {
    const res = await fetch(REMOTE_URL, {
      headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store'
    });
    if (res.ok) {
      const remote = await res.json();
      if (remote?.chipGeopolitics && remote?.labEconomics) {
        payload = remote;
      }
    }
  } catch {
    // Stay cleanly on bundled snapshot
  }

  cache = { fetchedAt: now, payload };
  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=600' }
  });
}

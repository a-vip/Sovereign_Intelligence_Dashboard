import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 3 * 60 * 1000;
let rvCache = { ts: 0, payload: null };

export async function GET() {
  try {
    if (rvCache.payload && Date.now() - rvCache.ts < CACHE_TTL_MS) {
      return NextResponse.json(rvCache.payload, {
        headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' }
      });
    }

    const res = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
      signal: AbortSignal.timeout(5000),
      cache: 'no-store'
    });
    if (!res.ok) {
      throw new Error(`RainViewer API HTTP ${res.status}`);
    }

    const data = await res.json();
    const host = data?.host || 'https://tilecache.rainviewer.com';
    const past = Array.isArray(data?.radar?.past) ? data.radar.past : [];
    const nowcast = Array.isArray(data?.radar?.nowcast) ? data.radar.nowcast : [];
    const latest = past[past.length - 1] || nowcast[0] || null;
    const latestPath = latest?.path || null;

    const payload = {
      success: true,
      beta: true,
      host,
      generated: data?.generated || Math.floor(Date.now() / 1000),
      latestTime: latest?.time || null,
      latestPath,
      tileUrlTemplate: latestPath ? `${host}${latestPath}/256/{z}/{x}/{y}/2/1_1.png` : null,
      frames: past.slice(-6).map((f) => ({
        time: f.time,
        path: f.path,
        tileUrlTemplate: `${host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`
      }))
    };

    rvCache = { ts: Date.now(), payload };
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' }
    });
  } catch (error) {
    console.error('[/api/beta/rainviewer GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message, tileUrlTemplate: null }, { status: 500 });
  }
}

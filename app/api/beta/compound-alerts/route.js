import { NextResponse } from 'next/server';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';
import VIP_LOCATIONS from '@/data/vipLocations.json';
import ICC_WARRANTS from '@/data/iccWarrantsSnapshot.json';
import { GLOBAL_MILITARY_BASES } from '@/lib/militaryBasesData';
import { computeCompoundAlerts } from '@/lib/compoundSignalEngine';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 5 * 60 * 1000;
let cached = { fetchedAt: 0, payload: null };

async function fetchLiveFiresCompact() {
  try {
    const res = await fetch(
      'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv',
      {
        headers: { 'User-Agent': 'SovereignObservatory/3.4 (https://app.sovdash.com)' },
        signal: AbortSignal.timeout(3800),
        cache: 'no-store'
      }
    );
    if (!res.ok) return [];
    const lines = (await res.text()).split(/\r?\n/);
    const cellBest = new Map();
    for (let i = 1; i < lines.length; i++) {
      const p = lines[i]?.split(',');
      if (!p || p.length < 12) continue;
      const lat = parseFloat(p[0]);
      const lon = parseFloat(p[1]);
      const frp = parseFloat(p[11]) || 0;
      const conf = parseFloat(p[8]) || 50;
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || conf < 55 || frp < 35) continue;
      const key = `${Math.floor((lat + 90) / 2.5)},${Math.floor((lon + 180) / 2.5)}`;
      const prev = cellBest.get(key);
      if (!prev || frp > prev.frp) {
        cellBest.set(key, { id: `firms-${key}`, lat, lon, frp: Number(frp.toFixed(1)) });
      }
    }
    return Array.from(cellBest.values()).slice(0, 220);
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    const now = Date.now();
    if (cached.payload && now - cached.fetchedAt < CACHE_TTL_MS) {
      return NextResponse.json(cached.payload, {
        headers: { 'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300' }
      });
    }

    const fires = await fetchLiveFiresCompact();
    const events = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
    const vips = Array.isArray(VIP_LOCATIONS?.items) ? VIP_LOCATIONS.items : [];
    const iccWarrants = Array.isArray(ICC_WARRANTS?.warrants) ? ICC_WARRANTS.warrants : [];
    const outages = [
      { id: 'ioda-redsea', title: 'Red Sea Subsea & Regional Routing Disruption', country: 'Yemen / Red Sea', lat: 15.37, lon: 44.19, score: 82, sourceUrl: 'https://radar.cloudflare.com/outage-center' },
      { id: 'ioda-sudan', title: 'Sudan Telecommunications Blackout Corridor', country: 'Sudan', lat: 15.5, lon: 32.56, score: 91, sourceUrl: 'https://ioda.inetintel.cc.gatech.edu/' },
      { id: 'ioda-ukraine', title: 'Eastern Ukraine Grid & Connectivity Degradation', country: 'Ukraine', lat: 49.99, lon: 36.23, score: 68, sourceUrl: 'https://radar.cloudflare.com/outage-center' }
    ];

    const alerts = computeCompoundAlerts({
      events,
      fires,
      outages,
      vips,
      iccWarrants,
      bases: GLOBAL_MILITARY_BASES
    });

    const payload = {
      success: true,
      updatedAt: new Date(now).toISOString(),
      totalCount: alerts.length,
      previewCap: 2,
      alerts
    };
    cached = { fetchedAt: now, payload };

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300' }
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message, alerts: [] }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { cellToLatLng } from 'h3-js';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';
import VIP_LOCATIONS from '@/data/vipLocations.json';
import TECH_OLIGARCHS from '@/data/techOligarchsLocations.json';
import ICC_WARRANTS from '@/data/iccWarrantsSnapshot.json';
import DATA_CENTERS_SNAPSHOT from '@/data/dataCentersSnapshot.json';
import AI_REGULATIONS_SNAPSHOT from '@/data/aiRegulationsSnapshot.json';
import AI_CASELAW_SNAPSHOT from '@/data/aiCaseLawLandmarks.json';
import { GLOBAL_MILITARY_BASES } from '@/lib/militaryBasesData';
import { computeCompoundAlerts, DEFAULT_WARSHIP_DEPLOYMENTS } from '@/lib/compoundSignalEngine';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 5 * 60 * 1000;
let cached = { fetchedAt: 0, payload: null };

async function fetchLiveFiresCompact() {
  try {
    const res = await fetch(
      'https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv',
      {
        headers: { 'User-Agent': 'SovereignObservatory/3.4 (https://app.sovdash.com)' },
        signal: AbortSignal.timeout(3400),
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
    return Array.from(cellBest.values()).slice(0, 260);
  } catch {
    return [];
  }
}

function getFallbackGpsJamCells() {
  return [
    { id: 'jam-baltic', lat: 54.71, lon: 20.45, degradedPct: 38.4, region: 'Baltic Sea & Kaliningrad FIR', url: 'https://gpsjam.org/' },
    { id: 'jam-levant', lat: 34.05, lon: 34.45, degradedPct: 54.2, region: 'Eastern Mediterranean & Levant FIR', url: 'https://gpsjam.org/' },
    { id: 'jam-blacksea', lat: 44.5, lon: 33.5, degradedPct: 46.8, region: 'Black Sea & Crimea Corridor', url: 'https://gpsjam.org/' },
    { id: 'jam-hormuz', lat: 26.55, lon: 55.8, degradedPct: 34.1, region: 'Persian Gulf & Strait of Hormuz', url: 'https://gpsjam.org/' },
    { id: 'jam-redsea', lat: 13.6, lon: 42.8, degradedPct: 29.5, region: 'Red Sea & Bab el-Mandeb', url: 'https://gpsjam.org/' },
    { id: 'jam-arctic', lat: 69.1, lon: 31.8, degradedPct: 31.0, region: 'Arctic / Kola & Finnmark Corridor', url: 'https://gpsjam.org/' },
    { id: 'jam-korea', lat: 37.9, lon: 126.2, degradedPct: 18.2, region: 'Korean Peninsula & Yellow Sea FIR', url: 'https://gpsjam.org/' },
    { id: 'jam-sudan', lat: 15.55, lon: 32.55, degradedPct: 22.0, region: 'Sudan & Northeast Africa FIR', url: 'https://gpsjam.org/' }
  ];
}

async function fetchLiveGpsJamCompact() {
  try {
    const day = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const res = await fetch(`https://gpsjam.org/data/${day}-h3_4.csv`, {
      headers: { 'User-Agent': 'SovereignObservatory/3.4 (https://app.sovdash.com)' },
      signal: AbortSignal.timeout(3000),
      cache: 'no-store'
    });
    if (!res.ok) return getFallbackGpsJamCells();
    const lines = (await res.text()).split(/\r?\n/);
    const cells = [];
    for (let i = 1; i < lines.length; i++) {
      const p = lines[i]?.split(',');
      if (!p || p.length < 3) continue;
      const hex = p[0].trim();
      const good = parseInt(p[1], 10) || 0;
      const bad = parseInt(p[2], 10) || 0;
      const total = good + bad;
      if (total < 10 || bad < 2) continue;
      const pct = Number(((bad / total) * 100).toFixed(1));
      if (pct < 10) continue;
      try {
        const [lat, lon] = cellToLatLng(hex);
        cells.push({
          id: `jam-${hex}`,
          lat,
          lon,
          degradedPct: pct,
          region: `ADS-B H3 (${lat.toFixed(1)}°, ${lon.toFixed(1)}°)`,
          url: `https://gpsjam.org/?lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}&z=6&date=${day}`
        });
      } catch {}
    }
    return cells.length >= 6 ? cells.sort((a, b) => b.degradedPct - a.degradedPct).slice(0, 180) : getFallbackGpsJamCells();
  } catch {
    return getFallbackGpsJamCells();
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

    const [fires, gpsJamCells] = await Promise.all([
      fetchLiveFiresCompact(),
      fetchLiveGpsJamCompact()
    ]);

    const events = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
    const vips = Array.isArray(VIP_LOCATIONS?.items) ? VIP_LOCATIONS.items : [];
    const oligarchs = Array.isArray(TECH_OLIGARCHS?.items) ? TECH_OLIGARCHS.items : [];
    const iccWarrants = Array.isArray(ICC_WARRANTS?.warrants) ? ICC_WARRANTS.warrants : [];
    const allDcs = Array.isArray(DATA_CENTERS_SNAPSHOT?.dataCenters) ? DATA_CENTERS_SNAPSHOT.dataCenters : [];
    const frontierDataCenters = allDcs.filter(
      (dc) => dc?.isFrontierCluster || dc?.status === 'frontier' || dc?.status === 'planned' || Number(dc?.powerMw || 0) >= 50
    );
    const aiRegulations = Array.isArray(AI_REGULATIONS_SNAPSHOT) ? AI_REGULATIONS_SNAPSHOT : [];
    const aiCases = Array.isArray(AI_CASELAW_SNAPSHOT?.cases) ? AI_CASELAW_SNAPSHOT.cases : [];

    const outages = [
      { id: 'ioda-redsea', title: 'Red Sea Subsea & Regional Routing Disruption', country: 'Yemen / Red Sea', lat: 15.37, lon: 44.19, score: 82, sourceUrl: 'https://radar.cloudflare.com/outage-center' },
      { id: 'ioda-sudan', title: 'Sudan Telecommunications Blackout Corridor', country: 'Sudan', lat: 15.5, lon: 32.56, score: 91, sourceUrl: 'https://ioda.inetintel.cc.gatech.edu/' },
      { id: 'ioda-ukraine', title: 'Eastern Ukraine Grid & Connectivity Degradation', country: 'Ukraine', lat: 49.99, lon: 36.23, score: 68, sourceUrl: 'https://radar.cloudflare.com/outage-center' },
      { id: 'ioda-baltic', title: 'Baltic Subsea Fiber & Energy Corridor Watch', country: 'Baltic Sea', lat: 59.6, lon: 23.4, score: 74, sourceUrl: 'https://radar.cloudflare.com/outage-center' },
      { id: 'ioda-myanmar', title: 'Myanmar Multi-Region Connectivity Restrictions', country: 'Myanmar', lat: 19.76, lon: 96.08, score: 84, sourceUrl: 'https://ioda.inetintel.cc.gatech.edu/' }
    ];

    const result = computeCompoundAlerts({
      events,
      fires,
      outages,
      gpsJamCells,
      frontierDataCenters,
      warships: DEFAULT_WARSHIP_DEPLOYMENTS,
      vips,
      oligarchs,
      iccWarrants,
      aiRegulations,
      aiCases,
      bases: GLOBAL_MILITARY_BASES
    });

    const payload = {
      success: true,
      updatedAt: new Date(now).toISOString(),
      totalCount: result.alerts.length,
      previewCap: 2,
      domainCounts: result.domainCounts,
      telemetrySummary: result.telemetrySummary,
      alerts: result.alerts
    };
    cached = { fetchedAt: now, payload };

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300' }
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message, alerts: [] }, { status: 500 });
  }
}

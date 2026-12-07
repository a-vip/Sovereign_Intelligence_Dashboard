import { NextResponse } from 'next/server';
import { cellToLatLng, cellToBoundary } from 'h3-js';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours (GPSJam publishes daily H3 Res-4 aggregates)
let gpsJamCache = { fetchedAt: 0, payload: null };

function resolveCorridor(lat, lon) {
  if (lat >= 52.5 && lat <= 62.5 && lon >= 15.0 && lon <= 31.5) return 'Baltic Sea & Kaliningrad FIR';
  if (lat >= 41.0 && lat <= 47.5 && lon >= 27.5 && lon <= 42.0) return 'Black Sea & Crimea Corridor';
  if (lat >= 30.5 && lat <= 37.5 && lon >= 31.0 && lon <= 39.5) return 'Eastern Mediterranean & Levant FIR';
  if (lat >= 23.0 && lat <= 31.0 && lon >= 47.0 && lon <= 58.5) return 'Persian Gulf & Strait of Hormuz';
  if (lat >= 11.5 && lat <= 22.0 && lon >= 37.5 && lon <= 46.5) return 'Red Sea & Bab el-Mandeb';
  if (lat >= 38.0 && lat <= 44.5 && lon >= 41.0 && lon <= 51.5) return 'Caucasus & Caspian Airspace';
  if (lat >= 47.5 && lat <= 55.5 && lon >= 22.0 && lon <= 41.5) return 'Eastern Europe & Ukraine Border';
  if (lat >= 64.0 && lat <= 72.5 && lon >= 20.0 && lon <= 42.0) return 'Arctic / Kola & Finnmark Corridor';
  if (lat >= 35.5 && lat <= 40.5 && lon >= 124.0 && lon <= 130.5) return 'Korean Peninsula & Yellow Sea FIR';
  if (lat >= 7.0 && lat <= 21.5 && lon >= 109.0 && lon <= 121.0) return 'South China Sea & Strait Airspace';
  if (lat >= 14.0 && lat <= 25.5 && lon >= 92.0 && lon <= 101.5) return 'Myanmar & Indo-Burma Airspace';
  if (lat >= 10.0 && lat <= 19.0 && lon >= 28.0 && lon <= 37.5) return 'Sudan & Northeast Africa FIR';
  if (lat >= 28.0 && lat <= 37.0 && lon >= 66.0 && lon <= 78.0) return 'South Asia / Indus-Kashmir FIR';
  return `Global ADS-B Corridor (${lat.toFixed(1)}°, ${lon.toFixed(1)}°)`;
}

function buildFallbackCells() {
  const epicenters = [
    { name: 'Baltic Sea & Kaliningrad FIR', lat: 54.71, lon: 20.45, radiusDeg: 2.6, pct: 38.4, bad: 142, good: 225 },
    { name: 'Eastern Mediterranean & Levant FIR', lat: 34.05, lon: 34.45, radiusDeg: 2.8, pct: 54.2, bad: 215, good: 180 },
    { name: 'Black Sea & Crimea Corridor', lat: 44.50, lon: 33.50, radiusDeg: 2.4, pct: 46.8, bad: 164, good: 184 },
    { name: 'Persian Gulf & Strait of Hormuz', lat: 26.55, lon: 55.80, radiusDeg: 2.2, pct: 34.1, bad: 118, good: 226 },
    { name: 'Red Sea & Bab el-Mandeb', lat: 13.60, lon: 42.80, radiusDeg: 1.9, pct: 29.5, bad: 68, good: 160 },
    { name: 'Arctic / Kola & Finnmark Corridor', lat: 69.10, lon: 31.80, radiusDeg: 2.2, pct: 31.0, bad: 48, good: 105 },
    { name: 'Korean Peninsula & Yellow Sea FIR', lat: 37.90, lon: 126.20, radiusDeg: 1.6, pct: 18.2, bad: 72, good: 320 },
    { name: 'Myanmar & Indo-Burma Airspace', lat: 19.80, lon: 96.40, radiusDeg: 1.8, pct: 14.5, bad: 39, good: 225 },
    { name: 'Sudan & Northeast Africa FIR', lat: 15.55, lon: 32.55, radiusDeg: 1.8, pct: 22.0, bad: 24, good: 82 }
  ];

  const today = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const cells = [];

  for (const epi of epicenters) {
    const offsets = [
      [0, 0, 1.0],
      [0.65, 0.9, 0.72],
      [-0.65, 0.9, 0.68],
      [0.65, -0.9, 0.65],
      [-0.65, -0.9, 0.6],
      [1.25, 0.0, 0.42],
      [-1.25, 0.0, 0.38]
    ];
    offsets.forEach(([dLat, dLon, scale], idx) => {
      const lat = Number((epi.lat + dLat).toFixed(4));
      const lon = Number((epi.lon + dLon).toFixed(4));
      const pct = Number((epi.pct * scale).toFixed(1));
      const category = pct > 10 ? 'high' : pct >= 2 ? 'medium' : 'low';
      const color = category === 'high' ? '#ef4444' : category === 'medium' ? '#f97316' : '#eab308';
      const intensity =
        category === 'high'
          ? Math.min(1, 0.72 + (pct - 10) / 100)
          : category === 'medium'
            ? 0.42 + (pct / 10) * 0.28
            : 0.22 + (pct / 2) * 0.16;

      // Approximate 23km hex boundary around fallback point
      const dLatHex = 23 / 111.32;
      const dLonHex = 23 / (111.32 * Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
      const boundary = [];
      for (let i = 0; i < 6; i++) {
        const a = ((i * 60 + 30) * Math.PI) / 180;
        boundary.push([
          Number((lat + dLatHex * Math.sin(a)).toFixed(4)),
          Number((lon + dLonHex * Math.cos(a)).toFixed(4))
        ]);
      }

      cells.push({
        id: `fallback-${epi.name.slice(0, 8).toLowerCase()}-${idx}`,
        hex: `fallback-${idx}`,
        lat,
        lon,
        boundary,
        radiusKm: 23,
        goodAircraft: Math.round(epi.good * (0.7 + idx * 0.04)),
        badAircraft: Math.max(2, Math.round(epi.bad * scale)),
        totalAircraft: Math.round((epi.good + epi.bad) * (0.7 + idx * 0.04)),
        degradedPct: pct,
        intensity: Number(intensity.toFixed(3)),
        category,
        color,
        region: epi.name,
        source: `${epi.name} (Baseline Interference Zone)`,
        date: today,
        url: `https://gpsjam.org/?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&z=6&date=${today}`
      });
    });
  }

  return {
    metadata: {
      live: false,
      date: today,
      source: 'GPSJam.org Multi-Corridor Baseline (Live feed temporarily unreachable)',
      sourceUrl: 'https://gpsjam.org/',
      totalActiveCells: cells.length,
      highCells: cells.filter((c) => c.category === 'high').length,
      mediumCells: cells.filter((c) => c.category === 'medium').length,
      lowCells: cells.filter((c) => c.category === 'low').length,
      totalAffectedAircraft: cells.reduce((s, c) => s + c.badAircraft, 0),
      timestamp: new Date().toISOString()
    },
    cells
  };
}

async function fetchLiveGpsJam() {
  const headers = {
    'User-Agent': 'SovereignIntelligenceObservatory/2.0 (https://app.sovdash.com)',
    Accept: 'text/csv,text/plain,*/*'
  };

  const manifestRes = await fetch('https://gpsjam.org/data/manifest.csv', {
    headers,
    signal: AbortSignal.timeout(7000),
    cache: 'no-store'
  });
  if (!manifestRes.ok) {
    throw new Error(`GPSJam manifest HTTP ${manifestRes.status}`);
  }
  const manifestText = await manifestRes.text();
  const manifestLines = manifestText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^\d{4}-\d{2}-\d{2}/.test(l));

  if (manifestLines.length === 0) {
    throw new Error('GPSJam manifest contained no dates');
  }

  const latestDate = manifestLines[manifestLines.length - 1].split(',')[0].trim();
  const csvRes = await fetch(`https://gpsjam.org/data/${encodeURIComponent(latestDate)}-h3_4.csv`, {
    headers,
    signal: AbortSignal.timeout(12000),
    cache: 'no-store'
  });
  if (!csvRes.ok) {
    throw new Error(`GPSJam daily CSV HTTP ${csvRes.status}`);
  }
  const csvText = await csvRes.text();
  const lines = csvText.split(/\r?\n/);

  const activeCells = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(',');
    if (parts.length < 3) continue;

    const hex = parts[0].trim();
    const good = parseInt(parts[1], 10);
    const bad = parseInt(parts[2], 10);
    if (!hex || !Number.isFinite(good) || !Number.isFinite(bad)) continue;

    const total = good + bad;
    // Filter single-aircraft receiver jitter: require >=2 degraded aircraft & >=2 total
    if (total < 2 || bad < 2) continue;

    const pct = ((bad - 1) / total) * 100;
    if (pct < 0.5) continue;

    let category = 'low';
    let color = '#eab308';
    let intensity = 0.22;
    if (pct > 10) {
      category = 'high';
      color = '#ef4444';
      intensity = Math.min(1, 0.72 + (pct - 10) / 100);
    } else if (pct >= 2) {
      category = 'medium';
      color = '#f97316';
      intensity = 0.42 + ((pct - 2) / 8) * 0.28;
    } else {
      category = 'low';
      color = '#eab308';
      intensity = 0.2 + ((pct - 0.5) / 1.5) * 0.18;
    }

    try {
      const [lat, lon] = cellToLatLng(hex);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const boundaryRaw = cellToBoundary(hex);
      const boundary = Array.isArray(boundaryRaw)
        ? boundaryRaw.map(([bLat, bLon]) => [Number(bLat.toFixed(4)), Number(bLon.toFixed(4))])
        : null;

      const corridor = resolveCorridor(lat, lon);
      activeCells.push({
        id: hex,
        hex,
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        boundary,
        radiusKm: 23,
        goodAircraft: good,
        badAircraft: bad,
        totalAircraft: total,
        degradedPct: Number(pct.toFixed(1)),
        intensity: Number(intensity.toFixed(3)),
        category,
        color,
        region: corridor,
        source: corridor,
        date: latestDate,
        url: `https://gpsjam.org/?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&z=6&date=${latestDate}`
      });
    } catch {
      // Skip malformed H3 index
    }
  }

  const tierWeight = { high: 3, medium: 2, low: 1 };
  activeCells.sort((a, b) => {
    const td = (tierWeight[b.category] || 0) - (tierWeight[a.category] || 0);
    if (td !== 0) return td;
    if (b.degradedPct !== a.degradedPct) return b.degradedPct - a.degradedPct;
    return b.badAircraft - a.badAircraft;
  });

  const capped = activeCells.slice(0, 700);
  const highCells = capped.filter((c) => c.category === 'high').length;
  const mediumCells = capped.filter((c) => c.category === 'medium').length;
  const lowCells = capped.filter((c) => c.category === 'low').length;
  const totalAffectedAircraft = capped.reduce((s, c) => s + c.badAircraft, 0);

  return {
    metadata: {
      live: true,
      date: latestDate,
      source: 'GPSJam.org Live ADS-B Interference (H3 Res-4)',
      sourceUrl: `https://gpsjam.org/?date=${latestDate}`,
      total_cells: capped.length,
      totalActiveCells: activeCells.length,
      renderedCells: capped.length,
      highCells,
      mediumCells,
      lowCells,
      totalAffectedAircraft,
      timestamp: new Date().toISOString()
    },
    cells: capped
  };
}

export async function GET() {
  const now = Date.now();
  if (gpsJamCache.payload && now - gpsJamCache.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json(gpsJamCache.payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=21600'
      }
    });
  }

  try {
    const payload = await fetchLiveGpsJam();
    if (payload.cells.length > 0) {
      gpsJamCache = { fetchedAt: now, payload };
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=21600'
        }
      });
    }
  } catch (err) {
    console.warn('GPSJam live fetch fallback activated:', err.message);
  }

  if (gpsJamCache.payload) {
    return NextResponse.json(gpsJamCache.payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600'
      }
    });
  }

  const fallback = buildFallbackCells();
  return NextResponse.json(fallback, {
    headers: {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1800'
    }
  });
}

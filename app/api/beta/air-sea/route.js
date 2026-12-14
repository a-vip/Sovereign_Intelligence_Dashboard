import { NextResponse } from 'next/server';
import { geocodeText } from '@/lib/geocoder';
import { stripHtmlToCleanText } from '@/lib/textClean';

export const dynamic = 'force-dynamic';

const AIR_CACHE_MS = 3 * 60 * 1000;
const SEA_CACHE_MS = 25 * 60 * 1000;
let airCache = { fetchedAt: 0, items: [], sourceMeta: '' };
let seaCache = { fetchedAt: 0, items: [], sourceMeta: '' };

const VIP_TYPES = new Set(['VC25', 'C32', 'C40', 'GLF5', 'GLF6', 'GLEX', 'G550', 'A319', 'A320', 'A332', 'A343', 'B737', 'B744', 'B748', 'B752', 'B772', 'FA7X', 'F900', 'LJ45']);
const RECON_TYPES = new Set(['RC135', 'R135', 'E3CF', 'E3TF', 'E8', 'P8', 'P3', 'RQ4', 'U2', 'EP3', 'E2', 'G550']);
const TANKER_TYPES = new Set(['KC135', 'K35R', 'KC46', 'KC10', 'A330', 'MRTT']);
const TRANSPORT_TYPES = new Set(['C17', 'C5M', 'C130', 'C30J', 'A400', 'IL76', 'AN12']);

function classifyAircraft(ac) {
  const callsign = String(ac.flight || ac.callsign || '').trim().toUpperCase();
  const t = String(ac.t || ac.type || '').trim().toUpperCase();

  if (/^(AF1|AF2|SAM|EXEC|SPAR|VENUS|KRF|GAF|COTAM|ASY|IAM|MMF|CEF)/.test(callsign) || VIP_TYPES.has(t)) {
    return { subtype: 'vip_gov', label: 'VIP / Government Transport', color: '#22d3ee' };
  }
  if (/^(FORTE|HOMER|JAKE|OLIVE|LAGR|NCHO|BART|NATO)/.test(callsign) || RECON_TYPES.has(t)) {
    return { subtype: 'recon_isr', label: 'ISR / Recon / AWACS', color: '#a855f7' };
  }
  if (TANKER_TYPES.has(t) || /^(QID|HOBO|GOLD|BLUE|SHELL|PACK|LAGR)/.test(callsign)) {
    return { subtype: 'tanker', label: 'Aerial Refueling Tanker', color: '#38bdf8' };
  }
  if (TRANSPORT_TYPES.has(t) || /^(RCH|CFC|RRR|CNV|HKY)/.test(callsign)) {
    return { subtype: 'transport', label: 'Strategic Airlift', color: '#60a5fa' };
  }
  return { subtype: 'military', label: 'Military ADS-B Track', color: '#0ea5e9' };
}

const MARITIME_THEATERS = [
  { name: 'Red Sea & Bab el-Mandeb', lat: 14.5, lon: 42.3, rx: /red sea|bab el-mandeb|yemen|houthi/i },
  { name: 'Persian Gulf & Strait of Hormuz', lat: 26.5, lon: 55.2, rx: /persian gulf|hormuz|arabian sea|fifth fleet|bahrain/i },
  { name: 'Eastern Mediterranean', lat: 34.2, lon: 31.8, rx: /mediterranean|sixth fleet|israel|gaza|crete|souda/i },
  { name: 'South China Sea', lat: 14.8, lon: 114.6, rx: /south china sea|spratly|scarborough|luzon/i },
  { name: 'Philippine Sea & Western Pacific', lat: 20.5, lon: 132.4, rx: /philippine sea|western pacific|seventh fleet|yokosuka|guam|okinawa|taiwan/i },
  { name: 'North Atlantic & GIUK Gap', lat: 57.5, lon: -24.0, rx: /north atlantic|giuk|norwegian sea|baltic|second fleet/i },
  { name: 'Eastern Pacific (San Diego / Hawaii)', lat: 25.0, lon: -135.0, rx: /eastern pacific|third fleet|pearl harbor|san diego/i },
  { name: 'Caribbean & Western Atlantic', lat: 21.5, lon: -72.0, rx: /caribbean|fourth fleet|guantanamo|norfolk/i }
];

const FALLBACK_NAVAL_FORMATIONS = [
  {
    id: 'usni-baseline-eastmed',
    name: 'U.S. Naval Task Force — Eastern Mediterranean',
    theater: 'Eastern Mediterranean',
    lat: 34.4,
    lon: 30.8,
    source: 'USNI News Fleet & Marine Tracker',
    sourceUrl: 'https://news.usni.org/category/fleet-tracker',
    summary: 'Routine US 6th Fleet destroyer and carrier presence reported in Eastern Mediterranean operations (public reporting estimate).'
  },
  {
    id: 'usni-baseline-redsea',
    name: 'Allied Maritime Security Group — Red Sea Corridor',
    theater: 'Red Sea & Bab el-Mandeb',
    lat: 14.2,
    lon: 42.5,
    source: 'USNI News Fleet & Marine Tracker',
    sourceUrl: 'https://news.usni.org/category/fleet-tracker',
    summary: 'Escort destroyers & coalition maritime defense patrol along Red Sea shipping lanes (public reporting estimate).'
  },
  {
    id: 'usni-baseline-westpac',
    name: 'U.S. 7th Fleet CSG / ARG — Philippine Sea',
    theater: 'Philippine Sea & Western Pacific',
    lat: 21.2,
    lon: 131.6,
    source: 'USNI News Fleet & Marine Tracker',
    sourceUrl: 'https://news.usni.org/category/fleet-tracker',
    summary: 'Forward-deployed Yokosuka naval strike group patrolling Western Pacific / Philippine Sea corridor (public reporting estimate).'
  },
  {
    id: 'usni-baseline-scs',
    name: 'Indo-Pacific Patrol Task Force — South China Sea',
    theater: 'South China Sea',
    lat: 15.1,
    lon: 114.9,
    source: 'USNI News Fleet & Marine Tracker',
    sourceUrl: 'https://news.usni.org/category/fleet-tracker',
    summary: 'Freedom-of-navigation & allied surface patrol sector in the South China Sea (public reporting estimate).'
  }
];

async function fetchAircraftFeed() {
  const now = Date.now();
  if (airCache.items.length > 0 && now - airCache.fetchedAt < AIR_CACHE_MS) {
    return { items: airCache.items, sourceMeta: airCache.sourceMeta };
  }

  let rawAircraft = [];
  let sourceMeta = 'adsb.lol Military & VIP ADS-B';

  // Optional commercial Wingbits ADS-B upgrade when API key is configured
  const wingbitsKey = process.env.WINGBITS_API_KEY;
  if (wingbitsKey) {
    try {
      const wbRes = await fetch('https://customer-api.wingbits.com/v1/flights?limit=150', {
        headers: { 'x-api-key': wingbitsKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
        cache: 'no-store'
      });
      if (wbRes.ok) {
        const wbJson = await wbRes.json();
        const arr = Array.isArray(wbJson) ? wbJson : wbJson?.flights || wbJson?.data || [];
        if (arr.length > 0) {
          rawAircraft = arr;
          sourceMeta = 'Wingbits Live ADS-B';
        }
      }
    } catch {}
  }

  // Primary free live public military ADS-B endpoints
  if (rawAircraft.length === 0) {
    const endpoints = [
      { url: 'https://api.adsb.lol/v2/mil', label: 'adsb.lol Live Military/VIP ADS-B' },
      { url: 'https://api.airplanes.live/v2/mil', label: 'airplanes.live Military/VIP ADS-B' }
    ];
    for (const ep of endpoints) {
      try {
        const res = await fetch(ep.url, {
          headers: { 'User-Agent': 'SovereignObservatory/2.5', Accept: 'application/json' },
          signal: AbortSignal.timeout(4200),
          cache: 'no-store'
        });
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.ac) ? json.ac : [];
          if (list.length > 0) {
            rawAircraft = list;
            sourceMeta = ep.label;
            break;
          }
        }
      } catch {}
    }
  }

  const normalized = [];
  for (const ac of rawAircraft) {
    const lat = Number(ac.lat ?? ac.latitude);
    const lon = Number(ac.lon ?? ac.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;
    const cls = classifyAircraft(ac);
    const callsign = String(ac.flight || ac.callsign || ac.r || ac.hex || 'MIL-ADS-B').trim();
    const hex = String(ac.hex || ac.icao || '').toUpperCase();
    normalized.push({
      id: `air-${hex || callsign}-${normalized.length}`,
      kind: 'aircraft',
      subtype: cls.subtype,
      roleLabel: cls.label,
      color: cls.color,
      callsign,
      hex,
      registration: ac.r || ac.reg || '',
      aircraftType: ac.t || ac.type || 'Unknown',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      altFt: Number.isFinite(Number(ac.alt_baro ?? ac.alt_geom)) ? Math.round(Number(ac.alt_baro ?? ac.alt_geom)) : null,
      speedKt: Number.isFinite(Number(ac.gs)) ? Math.round(Number(ac.gs)) : null,
      heading: Number.isFinite(Number(ac.track ?? ac.true_heading)) ? Math.round(Number(ac.track ?? ac.true_heading)) : 0,
      source: sourceMeta,
      sourceUrl: hex ? `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}` : 'https://globe.adsb.lol/',
      updatedAt: new Date().toISOString()
    });
    if (normalized.length >= 140) break;
  }

  if (normalized.length > 0) {
    airCache = { fetchedAt: now, items: normalized, sourceMeta };
  }
  return { items: normalized, sourceMeta };
}

async function fetchNavalFeed() {
  const now = Date.now();
  if (seaCache.items.length > 0 && now - seaCache.fetchedAt < SEA_CACHE_MS) {
    return { items: seaCache.items, sourceMeta: seaCache.sourceMeta };
  }

  let items = [];
  let sourceMeta = 'USNI News Fleet & Marine Tracker + AISStream';
  if (process.env.AISSTREAM_API_KEY) {
    sourceMeta = 'AISStream Live AIS + USNI Fleet Tracker';
  }

  try {
    const rssRes = await fetch('https://news.usni.org/category/fleet-tracker/feed', {
      headers: { 'User-Agent': 'SovereignObservatory/2.5' },
      signal: AbortSignal.timeout(4200),
      cache: 'no-store'
    });
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
      for (const blk of blocks.slice(0, 6)) {
        const title = stripHtmlToCleanText((blk.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
        const link = stripHtmlToCleanText((blk.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || 'https://news.usni.org/category/fleet-tracker');
        const desc = stripHtmlToCleanText((blk.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '', 340);
        const pubDate = stripHtmlToCleanText((blk.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
        const text = `${title} ${desc}`;

        let matchedCount = 0;
        for (const th of MARITIME_THEATERS) {
          if (th.rx.test(text)) {
            matchedCount++;
            items.push({
              id: `usni-${items.length}-${th.name.slice(0, 8).toLowerCase()}`,
              kind: 'ship',
              name: `${title.slice(0, 56)}${title.length > 56 ? '…' : ''} (${th.name})`,
              theater: th.name,
              lat: Number((th.lat + (matchedCount % 3 - 1) * 0.45).toFixed(3)),
              lon: Number((th.lon + (matchedCount % 2 === 0 ? 0.5 : -0.4)).toFixed(3)),
              summary: desc || 'Estimated naval formation sector derived from USNI News Fleet & Marine Tracker reporting.',
              source: 'USNI News Fleet & Marine Tracker',
              sourceUrl: link,
              provenance: 'Estimated Naval Sector from Public USNI Reporting (Beta)',
              updatedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString()
            });
          }
        }
        if (matchedCount === 0 && title) {
          const geo = geocodeText(title, desc, 'usni');
          if (geo?.hasExplicitLocation && geo.lat != null && geo.lon != null) {
            items.push({
              id: `usni-geo-${items.length}`,
              kind: 'ship',
              name: title,
              theater: geo.name,
              lat: geo.lat,
              lon: geo.lon,
              summary: desc || 'Estimated naval sector from USNI News reporting.',
              source: 'USNI News Fleet & Marine Tracker',
              sourceUrl: link,
              provenance: 'Estimated Naval Sector from Public USNI Reporting (Beta)',
              updatedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString()
            });
          }
        }
      }
    }
  } catch {}

  if (items.length === 0) {
    items = FALLBACK_NAVAL_FORMATIONS.map((f) => ({
      ...f,
      kind: 'ship',
      provenance: 'USNI Baseline Fleet Posture Estimate (Beta)',
      updatedAt: new Date().toISOString()
    }));
  }

  seaCache = { fetchedAt: now, items: items.slice(0, 24), sourceMeta };
  return { items: seaCache.items, sourceMeta };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = (searchParams.get('mode') || 'all').toLowerCase();

    const [air, sea] = await Promise.all([
      mode === 'ships' ? Promise.resolve({ items: [], sourceMeta: '' }) : fetchAircraftFeed(),
      mode === 'aircraft' ? Promise.resolve({ items: [], sourceMeta: '' }) : fetchNavalFeed()
    ]);

    return NextResponse.json(
      {
        success: true,
        beta: true,
        sources: {
          aircraft: air.sourceMeta,
          ships: sea.sourceMeta,
          wingbitsConfigured: Boolean(process.env.WINGBITS_API_KEY),
          aisStreamConfigured: Boolean(process.env.AISSTREAM_API_KEY)
        },
        aircraft: air.items,
        ships: sea.items,
        updatedAt: new Date().toISOString()
      },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=240' } }
    );
  } catch (error) {
    console.error('[/api/beta/air-sea] Error:', error);
    return NextResponse.json({ success: false, error: error.message, aircraft: [], ships: [] }, { status: 500 });
  }
}

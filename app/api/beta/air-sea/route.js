import { NextResponse } from 'next/server';
import zlib from 'zlib';
import { stripHtmlToCleanText } from '@/lib/textClean';

export const dynamic = 'force-dynamic';

const AIR_CACHE_MS = 3 * 60 * 1000;
const SEA_CACHE_MS = 15 * 60 * 1000;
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
    return { subtype: 'tanker', label: 'Aerial Refueling Tanker', color: '#f59e0b' };
  }
  if (TRANSPORT_TYPES.has(t) || /^(RCH|CFC|RRR|CNV|HKY)/.test(callsign)) {
    return { subtype: 'transport', label: 'Strategic Airlift', color: '#60a5fa' };
  }
  return { subtype: 'military', label: 'Military ADS-B Track', color: '#0ea5e9' };
}

const GLOBAL_NAVAL_THEATERS = [
  { id: 'usni-eastmed', name: 'Eastern Mediterranean — U.S. 6th Fleet Carrier / Destroyer Group', theater: 'Eastern Mediterranean Basin', lat: 34.15, lon: 29.85, summary: 'Forward-deployed Sixth Fleet surface action and amphibious presence operating in the Eastern Mediterranean corridor.' },
  { id: 'usni-redsea', name: 'Red Sea & Bab el-Mandeb — Coalition Maritime Escort Group', theater: 'Red Sea Corridor', lat: 14.35, lon: 42.45, summary: 'Allied air-defense destroyers and coalition merchant-shipping protection patrol along the Red Sea / Bab el-Mandeb strait.' },
  { id: 'usni-hormuz', name: 'Persian Gulf & Strait of Hormuz — U.S. 5th Fleet Surface Group', theater: 'Persian Gulf & Hormuz', lat: 26.55, lon: 55.35, summary: 'Fifth Fleet naval patrol monitoring Strait of Hormuz transit chokepoint and Arabian Gulf approaches.' },
  { id: 'usni-arabian', name: 'Northern Arabian Sea — Carrier Strike Group Patrol Sector', theater: 'North Arabian Sea', lat: 19.60, lon: 62.40, summary: 'Deep-water blue-ocean carrier air wing and cruiser-destroyer operating box in the North Arabian Sea.' },
  { id: 'usni-scs', name: 'South China Sea — Indo-Pacific Patrol Task Group', theater: 'South China Sea', lat: 14.85, lon: 114.65, summary: 'Freedom-of-navigation surface combatants and maritime patrol sector in the central South China Sea.' },
  { id: 'usni-philsea', name: 'Philippine Sea — U.S. 7th Fleet Carrier Strike Group', theater: 'Philippine Sea / Western Pacific', lat: 20.65, lon: 132.20, summary: 'Yokosuka-homeported Seventh Fleet CSG / ARG capital ships operating east of Luzon and Okinawa.' },
  { id: 'usni-eastchina', name: 'East China Sea & Okinawa Approaches — Amphibious Ready Group', theater: 'East China Sea', lat: 27.30, lon: 126.15, summary: 'Amphibious assault ship and Marine Expeditionary Unit readiness sector near the Ryukyu Island chain.' },
  { id: 'usni-malacca', name: 'Strait of Malacca & Singapore Approaches — Indo-Pacific Maritime Corridor', theater: 'Strait of Malacca', lat: 3.10, lon: 100.35, summary: 'High-density strategic sea-lane transit and multinational naval liaison corridor.' },
  { id: 'usni-suez', name: 'Gulf of Suez & Mediterranean Approaches — Maritime Security Sector', theater: 'Port Said / Suez Approaches', lat: 31.85, lon: 32.35, summary: 'Key Suez Canal northern maritime staging and commercial-escort chokepoint.' },
  { id: 'usni-giuk', name: 'North Atlantic & GIUK Gap — NATO Standing Maritime Group', theater: 'North Atlantic / GIUK Gap', lat: 58.60, lon: -20.50, summary: 'NATO Standing Naval Group anti-submarine and Atlantic SLOC surveillance corridor.' },
  { id: 'usni-norwegian', name: 'Norwegian Sea & Barents Approaches — Allied Northern Fleet Watch', theater: 'Norwegian Sea / High North', lat: 68.40, lon: 7.50, summary: 'High North allied naval readiness patrol monitoring Greenland-Iceland-UK and Arctic transit routes.' },
  { id: 'usni-westatl', name: 'Western Atlantic Fleet Area — Norfolk Carrier Training Sector', theater: 'Western Atlantic (Off Virginia Capes)', lat: 35.80, lon: -72.80, summary: 'U.S. Second Fleet Atlantic Ocean carrier qualification and deployment staging water space.' },
  { id: 'usni-eastpac', name: 'Eastern Pacific — U.S. 3rd Fleet Hawaiian Operating Area', theater: 'Central / Eastern Pacific', lat: 22.10, lon: -154.50, summary: 'Mid-Pacific Third Fleet surface and carrier strike group deployment transit corridor off Oahu.' }
];

async function fetchAdsbJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatory/2.5 (https://app.sovdash.com)', Accept: 'application/json' },
    signal: AbortSignal.timeout(4200),
    cache: 'no-store'
  });
  if (!res.ok) return [];
  const json = await res.json();
  return Array.isArray(json?.ac) ? json.ac : [];
}

async function fetchOpenSkyGlobal() {
  const headers = { 'User-Agent': 'SovereignObservatory/2.5 (https://app.sovdash.com)', Accept: 'application/json' };
  if (process.env.OPENSKY_USERNAME && process.env.OPENSKY_PASSWORD) {
    const token = Buffer.from(`${process.env.OPENSKY_USERNAME}:${process.env.OPENSKY_PASSWORD}`).toString('base64');
    headers.Authorization = `Basic ${token}`;
  }

  const res = await fetch('https://opensky-network.org/api/states/all?lamin=-60&lomin=-180&lamax=75&lomax=180', {
    headers,
    signal: AbortSignal.timeout(4800),
    cache: 'no-store'
  });
  if (!res.ok) return [];
  const json = await res.json();
  const states = Array.isArray(json?.states) ? json.states : [];

  // Spatially distribute up to 3 airborne tracks per 10x10 degree cell across every continent
  const gridCounts = new Map();
  const selected = [];

  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    if (!Array.isArray(s) || s.length < 11) continue;
    const lon = Number(s[5]);
    const lat = Number(s[6]);
    const onGround = Boolean(s[8]);
    if (onGround || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) > 84 || Math.abs(lon) > 180) continue;

    const cellKey = `${Math.floor((lat + 90) / 10)},${Math.floor((lon + 180) / 10)}`;
    const used = gridCounts.get(cellKey) || 0;
    if (used >= 3) continue;
    gridCounts.set(cellKey, used + 1);

    const hex = String(s[0] || '').trim().toUpperCase();
    const callsign = String(s[1] || hex || 'AIR-TRACK').trim();
    const originCountry = String(s[2] || '').trim();
    const altM = Number(s[13] ?? s[7]);
    const velMs = Number(s[9]);
    const trackDeg = Number(s[10]);

    selected.push({
      id: `os-${hex || i}`,
      kind: 'aircraft',
      subtype: 'commercial',
      roleLabel: 'Global Civil / Commercial ADS-B',
      color: '#38bdf8',
      callsign,
      hex,
      originCountry,
      registration: '',
      aircraftType: 'Civil / Commercial',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      altFt: Number.isFinite(altM) ? Math.round(altM * 3.28084) : null,
      speedKt: Number.isFinite(velMs) ? Math.round(velMs * 1.94384) : null,
      heading: Number.isFinite(trackDeg) ? Math.round(trackDeg) : 0,
      source: 'OpenSky Network Live Global ADS-B',
      sourceUrl: hex ? `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}` : 'https://opensky-network.org/',
      updatedAt: new Date().toISOString()
    });
    if (selected.length >= 280) break;
  }

  return selected;
}

async function fetchAircraftFeed() {
  const now = Date.now();
  if (airCache.items.length > 0 && now - airCache.fetchedAt < AIR_CACHE_MS) {
    return { items: airCache.items, sourceMeta: airCache.sourceMeta };
  }

  const wingbitsKey = process.env.WINGBITS_API_KEY;
  const wingbitsPromise = wingbitsKey
    ? fetch('https://customer-api.wingbits.com/v1/flights?limit=180', {
        headers: { 'x-api-key': wingbitsKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
        cache: 'no-store'
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (Array.isArray(j) ? j : j?.flights || j?.data || []))
        .catch(() => [])
    : Promise.resolve([]);

  const [wingbitsList, milList, laddList, openSkyItems] = await Promise.all([
    wingbitsPromise,
    fetchAdsbJson('https://api.adsb.lol/v2/mil').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/ladd').catch(() => []),
    fetchOpenSkyGlobal().catch(() => [])
  ]);

  const combined = [];
  const seenHex = new Set();

  const pushAdsb = (rawList, srcLabel) => {
    for (const ac of rawList) {
      const lat = Number(ac.lat ?? ac.latitude);
      const lon = Number(ac.lon ?? ac.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;
      const hex = String(ac.hex || ac.icao || '').toUpperCase();
      if (hex && seenHex.has(hex)) continue;
      if (hex) seenHex.add(hex);

      const cls = classifyAircraft(ac);
      const callsign = String(ac.flight || ac.callsign || ac.r || hex || 'MIL-ADS-B').trim();
      combined.push({
        id: `air-${hex || callsign}-${combined.length}`,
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
        source: srcLabel,
        sourceUrl: hex ? `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}` : 'https://globe.adsb.lol/',
        updatedAt: new Date().toISOString()
      });
      if (combined.length >= 130) break;
    }
  };

  if (wingbitsList.length > 0) pushAdsb(wingbitsList, 'Wingbits Live ADS-B');
  pushAdsb(milList, 'adsb.lol Military ADS-B');
  pushAdsb(laddList, 'adsb.lol VIP / LADD ADS-B');

  for (const item of openSkyItems) {
    if (item.hex && seenHex.has(item.hex)) continue;
    if (item.hex) seenHex.add(item.hex);
    combined.push(item);
    if (combined.length >= 380) break;
  }

  const sourceParts = [];
  if (wingbitsList.length > 0) sourceParts.push('Wingbits');
  if (milList.length > 0 || laddList.length > 0) sourceParts.push('adsb.lol (Mil/VIP)');
  if (openSkyItems.length > 0) sourceParts.push('OpenSky Global ADS-B');
  const sourceMeta = sourceParts.join(' + ') || 'adsb.lol + OpenSky Global ADS-B';

  if (combined.length > 0) {
    airCache = { fetchedAt: now, items: combined, sourceMeta };
  }
  return { items: combined, sourceMeta };
}

async function fetchDigitrafficAisVessels() {
  try {
    const res = await fetch('https://meri.digitraffic.fi/api/ais/v1/locations', {
      headers: {
        'Accept-Encoding': 'gzip',
        'User-Agent': 'SovereignObservatory/2.5 (https://app.sovdash.com)'
      },
      signal: AbortSignal.timeout(4800),
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const buf = Buffer.from(await res.arrayBuffer());
    const jsonText = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
    const json = JSON.parse(jsonText);
    const features = Array.isArray(json?.features) ? json.features : [];

    // Sample moving vessels cleanly spaced by 0.25-deg grid so Baltic/Northern Europe shipping shows crisp lanes
    const seenCells = new Set();
    const ships = [];
    for (const f of features) {
      const coords = f?.geometry?.coordinates;
      const props = f?.properties || {};
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      const sog = Number(props.sog) || 0;
      if (sog < 1.5 || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const cellKey = `${Math.round(lat * 4)},${Math.round(lon * 4)}`;
      if (seenCells.has(cellKey)) continue;
      seenCells.add(cellKey);

      const mmsi = props.mmsi || f.mmsi;
      ships.push({
        id: `ais-${mmsi || ships.length}`,
        kind: 'ship',
        subtype: 'ais_vessel',
        name: `MV MMSI-${mmsi} (${sog.toFixed(1)} kt)`,
        theater: 'Northern European / Baltic Shipping Lane',
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        speedKt: Number(sog.toFixed(1)),
        heading: Number.isFinite(Number(props.cog)) ? Math.round(Number(props.cog)) : 0,
        summary: `Live AIS telemetry: MMSI ${mmsi}, Speed over Ground ${sog.toFixed(1)} knots, Course ${Math.round(Number(props.cog) || 0)}°.`,
        source: 'Digitraffic Live AIS Telemetry',
        sourceUrl: mmsi ? `https://www.marinetraffic.com/en/ais/details/ships/mmsi:${mmsi}` : 'https://www.marinetraffic.com/',
        provenance: 'Live Open AIS Transponder Position (Beta)',
        updatedAt: json.dataUpdatedTime || new Date().toISOString()
      });
      if (ships.length >= 65) break;
    }
    return ships;
  } catch {
    return [];
  }
}

async function fetchUsniFleetUrl() {
  try {
    const res = await fetch('https://news.usni.org/category/fleet-tracker/feed', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SovereignObservatory/2.5; +https://app.sovdash.com)' },
      signal: AbortSignal.timeout(3500),
      cache: 'no-store'
    });
    if (!res.ok) return { url: 'https://news.usni.org/category/fleet-tracker', date: new Date().toISOString() };
    const xml = await res.text();
    const firstItem = (xml.match(/<item[\s\S]*?<\/item>/i) || [])[0] || '';
    const link = stripHtmlToCleanText((firstItem.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const pubDate = stripHtmlToCleanText((firstItem.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
    return {
      url: link || 'https://news.usni.org/category/fleet-tracker',
      date: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString()
    };
  } catch {
    return { url: 'https://news.usni.org/category/fleet-tracker', date: new Date().toISOString() };
  }
}

async function fetchNavalFeed() {
  const now = Date.now();
  if (seaCache.items.length > 0 && now - seaCache.fetchedAt < SEA_CACHE_MS) {
    return { items: seaCache.items, sourceMeta: seaCache.sourceMeta };
  }

  const [aisVessels, usniMeta] = await Promise.all([fetchDigitrafficAisVessels(), fetchUsniFleetUrl()]);

  const navalTheaters = GLOBAL_NAVAL_THEATERS.map((th) => ({
    id: th.id,
    kind: 'ship',
    subtype: 'naval_group',
    name: th.name,
    theater: th.theater,
    lat: th.lat,
    lon: th.lon,
    summary: th.summary,
    source: 'USNI News Fleet & Marine Tracker',
    sourceUrl: usniMeta.url,
    provenance: 'Estimated Maritime Operating Theater from USNI Fleet & Marine Tracker Reporting (Beta)',
    updatedAt: usniMeta.date
  }));

  const combined = [...navalTheaters, ...aisVessels];
  const sourceMeta = aisVessels.length > 0
    ? `USNI Global Naval Sectors (${navalTheaters.length}) + Digitraffic Live AIS (${aisVessels.length})`
    : `USNI Global Naval Sectors (${navalTheaters.length})`;

  seaCache = { fetchedAt: now, items: combined, sourceMeta };
  return { items: combined, sourceMeta };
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
          openSkyAuthConfigured: Boolean(process.env.OPENSKY_USERNAME),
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

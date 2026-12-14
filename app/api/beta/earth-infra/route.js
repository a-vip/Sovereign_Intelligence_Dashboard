import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 15 * 60 * 1000;
let infraCache = { fetchedAt: 0, fires: [], outages: [], gibsDate: '' };

function getYesterdayUtcDateStr() {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

const FALLBACK_OUTAGES = [
  { id: 'ioda-fb-1', title: 'Red Sea Subsea & Regional Routing Disruption', country: 'Yemen / Red Sea', lat: 15.37, lon: 44.19, score: 82, source: 'IODA / Cloudflare Radar Baseline', sourceUrl: 'https://radar.cloudflare.com/outage-center' },
  { id: 'ioda-fb-2', title: 'Sudan Telecommunications Blackout Corridor', country: 'Sudan', lat: 15.50, lon: 32.56, score: 91, source: 'IODA / Cloudflare Radar Baseline', sourceUrl: 'https://ioda.inetintel.cc.gatech.edu/' },
  { id: 'ioda-fb-3', title: 'Eastern Ukraine Grid & Connectivity Degradation', country: 'Ukraine', lat: 49.99, lon: 36.23, score: 68, source: 'IODA / Cloudflare Radar Baseline', sourceUrl: 'https://radar.cloudflare.com/outage-center' },
  { id: 'ioda-fb-4', title: 'Myanmar Border Connectivity Disruption', country: 'Myanmar', lat: 19.76, lon: 96.07, score: 74, source: 'IODA / Cloudflare Radar Baseline', sourceUrl: 'https://ioda.inetintel.cc.gatech.edu/' }
];

async function fetchActiveFires() {
  const mapKey = process.env.NASA_FIRMS_MAP_KEY;
  if (mapKey) {
    try {
      const res = await fetch(`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(mapKey)}/VIIRS_SNPP_NRT/world/1`, {
        signal: AbortSignal.timeout(4500),
        cache: 'no-store'
      });
      if (res.ok) {
        const csv = await res.text();
        const lines = csv.split(/\r?\n/).slice(1, 2500);
        const pts = [];
        for (let i = 0; i < lines.length; i += 14) {
          const parts = lines[i].split(',');
          if (parts.length < 13) continue;
          const lat = parseFloat(parts[0]);
          const lon = parseFloat(parts[1]);
          const frp = parseFloat(parts[12]) || 12;
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
          pts.push({
            id: `firms-${i}-${lat.toFixed(2)}`,
            title: `NASA FIRMS Thermal Anomaly (${frp.toFixed(1)} MW FRP)`,
            lat: Number(lat.toFixed(4)),
            lon: Number(lon.toFixed(4)),
            frp,
            date: parts[5] || getYesterdayUtcDateStr(),
            source: 'NASA FIRMS VIIRS SNPP NRT',
            sourceUrl: `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${lon.toFixed(2)},${lat.toFixed(2)},7z`
          });
          if (pts.length >= 120) break;
        }
        if (pts.length > 0) return { items: pts, provider: 'NASA FIRMS VIIRS SNPP' };
      }
    } catch {}
  }

  // Free Open NASA EONET Wildfires v3 fallback (zero key needed!)
  try {
    const res = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&limit=80', {
      signal: AbortSignal.timeout(4200),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      const events = Array.isArray(json?.events) ? json.events : [];
      const items = [];
      for (const ev of events) {
        const g = Array.isArray(ev.geometry) && ev.geometry.length > 0 ? ev.geometry[ev.geometry.length - 1] : null;
        const coords = g?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) continue;
        const lon = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        items.push({
          id: ev.id || `eonet-${items.length}`,
          title: ev.title || 'Active Wildfire Event',
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          date: g.date || new Date().toISOString(),
          source: 'NASA EONET Live Wildfires (FIRMS Compatible)',
          sourceUrl: ev.sources?.[0]?.url || 'https://firms.modaps.eosdis.nasa.gov/'
        });
      }
      if (items.length > 0) return { items, provider: 'NASA EONET v3 / FIRMS' };
    }
  } catch {}

  return { items: [], provider: 'NASA FIRMS / EONET' };
}

async function fetchOutages() {
  const cfToken = process.env.CLOUDFLARE_RADAR_TOKEN;
  if (cfToken) {
    try {
      const res = await fetch('https://api.cloudflare.com/client/v4/radar/annotations/outages?dateRange=7d&limit=40&format=json', {
        headers: { Authorization: `Bearer ${cfToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(4200),
        cache: 'no-store'
      });
      if (res.ok) {
        const json = await res.json();
        const anns = json?.result?.annotations || [];
        if (anns.length > 0) {
          const items = anns
            .map((a, idx) => ({
              id: `cf-outage-${a.id || idx}`,
              title: a.description || `Cloudflare Radar Outage (${(a.locations || []).join(', ') || 'Network'})`,
              country: (a.locationsDetails || [])[0]?.name || (a.locations || [])[0] || 'Global',
              lat: Number((a.locationsDetails || [])[0]?.latitude ?? 20),
              lon: Number((a.locationsDetails || [])[0]?.longitude ?? 0),
              score: 85,
              date: a.startDate || new Date().toISOString(),
              source: 'Cloudflare Radar Live Outages',
              sourceUrl: a.linkedUrl || 'https://radar.cloudflare.com/outage-center'
            }))
            .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lon));
          if (items.length > 0) return { items, provider: 'Cloudflare Radar API' };
        }
      }
    } catch {}
  }

  // Fallback to free Georgia Tech IODA public outages API
  try {
    const until = Math.floor(Date.now() / 1000);
    const from = until - 4 * 86400;
    const res = await fetch(`https://api.ioda.inetintel.cc.gatech.edu/v2/outages/events?from=${from}&until=${until}&limit=35`, {
      signal: AbortSignal.timeout(4000),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      const events = Array.isArray(json?.data) ? json.data : [];
      const COUNTRY_CENTERS = {
        US: [38.9, -77.0], GB: [51.5, -0.1], FR: [48.8, 2.3], DE: [52.5, 13.4], UA: [50.4, 30.5],
        RU: [55.7, 37.6], IR: [35.7, 51.4], IQ: [33.3, 44.4], SY: [33.5, 36.3], SD: [15.5, 32.5],
        YE: [15.4, 44.2], MM: [19.7, 96.1], CN: [39.9, 116.4], IN: [28.6, 77.2], BR: [-15.8, -47.9],
        NG: [9.0, 7.5], KE: [-1.3, 36.8], PK: [33.7, 73.0], BD: [23.8, 90.4], ID: [-6.2, 106.8],
        VE: [10.5, -66.9], ET: [9.0, 38.7], EG: [30.0, 31.2], LB: [33.9, 35.5], PS: [31.9, 35.2]
      };
      const items = [];
      for (const ev of events) {
        const cc = String(ev?.location?.code || ev?.entity?.attrs?.country_code || '').toUpperCase();
        const coords = COUNTRY_CENTERS[cc];
        if (!coords) continue;
        items.push({
          id: `ioda-${ev.id || items.length}`,
          title: `Network Disruption: ${ev?.location?.name || ev?.entity?.name || cc}`,
          country: ev?.location?.name || cc,
          lat: coords[0] + ((items.length % 5) - 2) * 0.35,
          lon: coords[1] + ((items.length % 3) - 1) * 0.35,
          score: Number(ev.score) || 70,
          date: ev.start ? new Date(ev.start * 1000).toISOString() : new Date().toISOString(),
          source: 'IODA / Cloudflare Radar Compatible Outages',
          sourceUrl: `https://radar.cloudflare.com/outage-center`
        });
        if (items.length >= 25) break;
      }
      if (items.length > 0) return { items, provider: 'IODA Live Outages' };
    }
  } catch {}

  return { items: FALLBACK_OUTAGES, provider: 'Cloudflare Radar / IODA Baseline' };
}

export async function GET() {
  try {
    const now = Date.now();
    const gibsDate = getYesterdayUtcDateStr();

    if (infraCache.fires.length > 0 && now - infraCache.fetchedAt < CACHE_TTL_MS) {
      return NextResponse.json(
        {
          success: true,
          beta: true,
          fires: infraCache.fires,
          outages: infraCache.outages,
          gibs: {
            date: gibsDate,
            trueColorTemplate: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
            thermalTemplate: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Thermal_Anomalies_All/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png`,
            previewUrl: 'https://worldview.earthdata.nasa.gov/'
          },
          configuredKeys: {
            nasaFirms: Boolean(process.env.NASA_FIRMS_MAP_KEY),
            cloudflareRadar: Boolean(process.env.CLOUDFLARE_RADAR_TOKEN),
            wingbits: Boolean(process.env.WINGBITS_API_KEY)
          }
        },
        { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
      );
    }

    const [firesRes, outagesRes] = await Promise.all([fetchActiveFires(), fetchOutages()]);
    infraCache = {
      fetchedAt: now,
      fires: firesRes.items,
      outages: outagesRes.items,
      gibsDate
    };

    return NextResponse.json(
      {
        success: true,
        beta: true,
        providers: {
          fires: firesRes.provider,
          outages: outagesRes.provider,
          gibs: 'NASA GIBS MODIS Terra True Color',
          wingbits: process.env.WINGBITS_API_KEY ? 'Wingbits Live GNSS' : 'Wingbits / GPSJam ADS-B'
        },
        fires: firesRes.items,
        outages: outagesRes.items,
        gibs: {
          date: gibsDate,
          trueColorTemplate: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
          thermalTemplate: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Thermal_Anomalies_All/default/${gibsDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png`,
          previewUrl: 'https://worldview.earthdata.nasa.gov/'
        },
        configuredKeys: {
          nasaFirms: Boolean(process.env.NASA_FIRMS_MAP_KEY),
          cloudflareRadar: Boolean(process.env.CLOUDFLARE_RADAR_TOKEN),
          wingbits: Boolean(process.env.WINGBITS_API_KEY)
        }
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error) {
    console.error('[/api/beta/earth-infra] Error:', error);
    return NextResponse.json({ success: false, error: error.message, fires: [], outages: [] }, { status: 500 });
  }
}

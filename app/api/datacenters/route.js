import { NextResponse } from 'next/server';
import { saveDataCenters, getDataCenters, getFrontierClusters, initDb } from '@/lib/db';
import { fetchEpochFrontierClusters } from '@/lib/epochSync';
import { verifyAdmin } from '@/lib/adminAuth';
import LOCAL_DC_SNAPSHOT from '@/data/dataCentersSnapshot.json';

const REMOTE_DC_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/dataCentersSnapshot.json';
const DC_AGG_CACHE_TTL_MS = 60 * 60 * 1000;
let DC_AGG_CACHE = { fetchedAt: 0, payload: null };

const OPERATORS_LIST = [
  "Equinix", "Digital Realty", "CyrusOne", "CoreSite", "NTT", "KDDI", "Interxion", "Telehouse",
  "EdgeConneX", "Amazon", "Google", "Microsoft", "Meta", "Apple", "Oracle", "Iron Mountain",
  "Vantage", "Cologix", "QTS", "Colt", "Flexential", "DataBank", "Zenlayer", "Lumen", "China Telecom"
];

const ENRICH_CACHE = new Map();

function deduceOperator(name, company) {
  if (company && company.trim().length > 1) {
    return company.trim();
  }
  if (!name) return 'Independent';
  for (const op of OPERATORS_LIST) {
    if (name.toLowerCase().includes(op.toLowerCase())) {
      return op;
    }
  }
  const firstWord = name.trim().split(/\s+/)[0];
  return firstWord && firstWord.length > 2 ? firstWord : 'Independent';
}

function sanitizeDcLocation(city, country, lat, lon) {
  let cleanCity = (city || '').trim();
  if (/^unknown$/i.test(cleanCity) || /^undisclosed$/i.test(cleanCity)) cleanCity = '';
  let cleanCountry = (country || 'Global').trim();
  if (/netherlands antilles/i.test(cleanCountry)) {
    // Curaçao sits near lat 12.1-12.4, lon -69.2 to -68.7 (Blue Nap Americas is in Willemstad, Curaçao)
    if (typeof lat === 'number' && typeof lon === 'number' && lat > 11.9 && lat < 12.45 && lon > -69.25 && lon < -68.65) {
      cleanCountry = 'Curaçao';
      if (!cleanCity) cleanCity = 'Willemstad';
    } else {
      cleanCountry = 'Caribbean Netherlands';
    }
  }
  return { city: cleanCity, country: cleanCountry };
}

function buildFacilityPurpose(operator, name, isFrontier, chipTypes, netCount, ixCount) {
  if (isFrontier) {
    return `Hyperscale AI training & inference campus (${operator || 'Operator'}) engineered for ${chipTypes || 'high-density GPU/TPU accelerators'}, liquid cooling, and dedicated substation power.`;
  }
  if (ixCount > 0 || netCount > 5) {
    return `Carrier-neutral Internet Exchange & colocation interconnection facility hosting ${netCount || 'multiple'} autonomous network operators (ASNs)${ixCount ? ` and ${ixCount} peering exchange fabric(s)` : ''}.`;
  }
  const text = `${name} ${operator}`.toLowerCase();
  if (/aws|amazon|google|microsoft|azure|meta|oracle/.test(text)) {
    return 'Hyperscale cloud compute & regional AI inference availability zone hosting multi-tenant enterprise workloads and object storage.';
  }
  return `Enterprise colocation & regional interconnection data center operated by ${operator || 'an independent operator'}, housing server racks, fiber cross-connects, and low-latency cloud on-ramps.`;
}

function buildDataProfile(isFrontier, ixCount, carrierCount) {
  if (isFrontier) {
    return 'Frontier model weights, billion-token training corpora, checkpoint clusters, and synchronous NVLink/InfiniBand tensor traffic.';
  }
  if (ixCount > 0 || carrierCount > 3) {
    return 'Multi-carrier BGP peering traffic, CDN edge caches, sovereign cloud interconnects, and regulated enterprise/financial workloads.';
  }
  return 'Enterprise SaaS applications, regional cloud backups, disaster-recovery replicas, and low-latency carrier/ISP aggregation.';
}

async function handleEnrichRequest(searchParams) {
  const name = (searchParams.get('name') || '').trim();
  const lat = Number(searchParams.get('lat'));
  const lon = Number(searchParams.get('lon'));
  const operator = (searchParams.get('operator') || '').trim();
  const rawCountry = (searchParams.get('country') || '').trim();
  const cacheKey = `${name}|${isFinite(lat) ? lat.toFixed(3) : ''}|${isFinite(lon) ? lon.toFixed(3) : ''}`;

  if (ENRICH_CACHE.has(cacheKey)) {
    return NextResponse.json(
      { enriched: ENRICH_CACHE.get(cacheKey), cached: true },
      { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } }
    );
  }

  const sanitized = sanitizeDcLocation('', rawCountry, lat, lon);
  let pdbMatch = null;
  let osmData = null;

  const queries = [];
  if (name.length >= 3) {
    const cleanQuery = name.replace(/\([^)]*\)/g, '').trim();
    const token = cleanQuery.split(/\s+/).slice(0, 3).join(' ');
    queries.push(
      fetch(`https://www.peeringdb.com/api/fac?name__icontains=${encodeURIComponent(token)}&status=ok&limit=8`, {
        signal: AbortSignal.timeout(4500),
        headers: { Accept: 'application/json' }
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    );
  } else {
    queries.push(Promise.resolve(null));
  }

  if (isFinite(lat) && isFinite(lon)) {
    queries.push(
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=16`, {
        signal: AbortSignal.timeout(4500),
        headers: { 'User-Agent': 'SovereignObservatory/2.6 (+https://app.sovdash.com)' }
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    );
  } else {
    queries.push(Promise.resolve(null));
  }

  const [pdbJson, nomJson] = await Promise.all(queries);

  const candidates = Array.isArray(pdbJson?.data) ? pdbJson.data : [];
  if (candidates.length > 0) {
    // Prefer closest coordinates (< 1.5 deg), fallback to first strong name match
    const scored = candidates
      .map((fac) => {
        const fLat = Number(fac.latitude);
        const fLon = Number(fac.longitude);
        const dist = isFinite(lat) && isFinite(lon) && isFinite(fLat) && isFinite(fLon)
          ? Math.hypot(fLat - lat, fLon - lon)
          : 999;
        return { fac, dist };
      })
      .sort((a, b) => a.dist - b.dist);
    if (scored[0] && (scored[0].dist < 1.5 || !isFinite(lat))) {
      pdbMatch = scored[0].fac;
    } else if (candidates[0]?.name?.toLowerCase().includes(name.toLowerCase().slice(0, 8))) {
      pdbMatch = candidates[0];
    }
  }

  osmData = nomJson;
  const osmAddr = osmData?.address || {};
  const osmStreet = [osmAddr.house_number, osmAddr.road || osmAddr.industrial || osmAddr.suburb].filter(Boolean).join(' ');
  const osmCity = osmAddr.city || osmAddr.town || osmAddr.village || osmAddr.municipality || osmAddr.state_district || sanitized.city || '';
  const osmCountry = osmAddr.country || sanitized.country || rawCountry || 'Global';

  const pdbAddress = [pdbMatch?.address1, pdbMatch?.address2].filter(Boolean).join(', ');
  const finalCity = pdbMatch?.city || osmCity;
  const finalCountry = pdbMatch?.country || osmCountry;
  const finalState = pdbMatch?.state || osmAddr.state || '';
  const finalZip = pdbMatch?.zipcode || osmAddr.postcode || '';
  const fullAddress =
    pdbAddress ||
    osmStreet ||
    osmData?.display_name?.split(',').slice(0, 3).join(', ').trim() ||
    [finalCity, finalCountry].filter(Boolean).join(', ');

  const netCount = Number(pdbMatch?.net_count || 0);
  const ixCount = Number(pdbMatch?.ix_count || 0);
  const carrierCount = Number(pdbMatch?.carrier_count || 0);
  const resolvedOperator = pdbMatch?.org_name || operator || deduceOperator(name, '');
  const website = pdbMatch?.website || null;
  const peeringDbUrl = pdbMatch?.id ? `https://www.peeringdb.com/fac/${pdbMatch.id}` : null;

  const enriched = {
    address: fullAddress,
    city: finalCity,
    state: finalState,
    country: finalCountry,
    zipcode: finalZip,
    operator: resolvedOperator,
    website,
    netCount,
    ixCount,
    carrierCount,
    clli: pdbMatch?.clli || null,
    notes: pdbMatch?.notes ? String(pdbMatch.notes).slice(0, 260) : null,
    peeringDbUrl,
    facilityPurpose: buildFacilityPurpose(resolvedOperator, name, false, null, netCount, ixCount),
    dataProfile: buildDataProfile(false, ixCount, carrierCount),
    source: peeringDbUrl && osmData ? 'PeeringDB + OpenStreetMap Nominatim' : peeringDbUrl ? 'PeeringDB Facility Registry' : osmData ? 'OpenStreetMap Nominatim' : 'ATLAS Infrastructure Registry'
  };

  if (ENRICH_CACHE.size > 400) ENRICH_CACHE.clear();
  ENRICH_CACHE.set(cacheKey, enriched);

  return NextResponse.json(
    { enriched },
    { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } }
  );
}

function mapEpochCluster(c) {
  return {
    id: c.id,
    name: `${c.name}${c.powerMw ? ` (${c.powerMw} MW)` : ''}`,
    address: c.address || '',
    city: c.address || c.country || 'Undisclosed',
    country: c.country || 'Global',
    lat: c.lat,
    lon: c.lon,
    operator: c.owner || 'Undisclosed',
    users: c.users || '',
    project: c.project || '',
    energyCompanies: c.energyCompanies || '',
    constructionCompanies: c.constructionCompanies || '',
    investors: c.investors || '',
    calculationsSheet: c.calculationsSheet || '',
    status: 'frontier',
    isFrontierCluster: true,
    powerMw: c.powerMw,
    h100Equivalents: c.h100Equivalents,
    capexBillions: c.capexBillions,
    chipTypes: c.chipTypes || '',
    jurisdictionSlug: c.jurisdictionSlug,
    facilityPurpose: buildFacilityPurpose(c.owner, c.name, true, c.chipTypes, 0, 0),
    dataProfile: buildDataProfile(true, 0, 0),
    website: c.sourceUrl || 'https://epoch.ai/data/ai-data-centers',
    dataSource: 'Epoch AI (CC-BY)'
  };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    if (searchParams.get('enrich') === '1') {
      return await handleEnrichRequest(searchParams);
    }

    const now = Date.now();
    if (DC_AGG_CACHE.payload && now - DC_AGG_CACHE.fetchedAt < DC_AGG_CACHE_TTL_MS) {
      return NextResponse.json(DC_AGG_CACHE.payload, {
        headers: {
          'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=600'
        }
      });
    }

    // Primary: fast, zero-rate-limit snapshot (updated daily by GitHub Action from Epoch AI + CAIDA PeeringDB + ATLAS)
    let snapshot =
      Array.isArray(LOCAL_DC_SNAPSHOT?.dataCenters) && LOCAL_DC_SNAPSHOT.dataCenters.length > 0
        ? LOCAL_DC_SNAPSHOT
        : null;

    // Refresh from raw GitHub if newer snapshot has been pushed since last Vercel build
    try {
      const remoteRes = await fetch(REMOTE_DC_SNAPSHOT_URL, {
        headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
        signal: AbortSignal.timeout(3500),
        cache: 'no-store'
      });
      if (remoteRes.ok) {
        const remoteJson = await remoteRes.json();
        if (Array.isArray(remoteJson?.dataCenters) && remoteJson.dataCenters.length > 0) {
          snapshot = remoteJson;
        }
      }
    } catch {
      // Silently stay on bundled LOCAL_DC_SNAPSHOT
    }

    if (snapshot) {
      DC_AGG_CACHE = { fetchedAt: now, payload: snapshot };
      return NextResponse.json(snapshot, {
        headers: {
          'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=600'
        }
      });
    }

    // Secondary fallback (only if snapshot file is somehow missing): live Epoch AI + ATLAS (never PeeringDB anonymous API)
    const [epochRes, atlasRes] = await Promise.allSettled([
      fetchEpochFrontierClusters(500),
      fetch('https://raw.githubusercontent.com/Ringmast4r/Global-Data-Center-Map/main/datacenters.geojson', {
        headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
        signal: AbortSignal.timeout(10000),
        cache: 'no-store'
      }).then((r) => (r.ok ? r.json() : null))
    ]);

    const frontierList =
      epochRes.status === 'fulfilled' && Array.isArray(epochRes.value)
        ? epochRes.value
            .filter((c) => typeof c.lat === 'number' && typeof c.lon === 'number' && !isNaN(c.lat) && !isNaN(c.lon))
            .map(mapEpochCluster)
        : [];

    const seenNameCoord = new Set();
    const atlasList = [];
    if (atlasRes.status === 'fulfilled' && Array.isArray(atlasRes.value?.features)) {
      const features = atlasRes.value.features;
      for (let idx = 0; idx < features.length; idx++) {
        const ft = features[idx];
        const coords = ft?.geometry?.coordinates;
        if (!coords) continue;
        const lon = parseFloat(coords[0]);
        const lat = parseFloat(coords[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
        const props = ft.properties || {};
        const name = String(props.name || `Data Center ${idx}`).trim();
        const nk = `${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)}|${lat.toFixed(2)},${lon.toFixed(2)}`;
        if (seenNameCoord.has(nk)) continue;
        seenNameCoord.add(nk);
        const loc = sanitizeDcLocation(props.city || props.state || '', props.country || 'Global', lat, lon);
        atlasList.push({
          id: `atlas-${idx}`,
          name,
          city: loc.city,
          country: loc.country,
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          operator: deduceOperator(name, props.company || props.operator),
          status: 'active',
          dataSource: 'ATLAS Global DC Map'
        });
      }
    }

    const combined = [...frontierList, ...atlasList];
    const fallbackPayload = {
      metadata: {
        total: combined.length,
        frontierClusters: frontierList.length,
        peeringDbFacilities: 0,
        atlasUniqueFacilities: atlasList.length,
        colocationFacilities: atlasList.length,
        sources: ['Epoch AI (CC-BY)', 'ATLAS Global DC Map'],
        timestamp: new Date().toISOString()
      },
      dataCenters: combined
    };
    if (combined.length > 0) {
      DC_AGG_CACHE = { fetchedAt: now, payload: fallbackPayload };
    }
    return NextResponse.json(fallbackPayload, {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=600, stale-while-revalidate=300'
      }
    });
  } catch (err) {
    console.error('GET /api/datacenters error:', err);
    return NextResponse.json(
      { metadata: { total: 0, frontierClusters: 0, colocationFacilities: 0, sources: [] }, dataCenters: [], error: err.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    await initDb();
    console.log("Triggering live ATLAS data center sync...");

    const response = await fetch('https://raw.githubusercontent.com/Ringmast4r/Global-Data-Center-Map/main/datacenters.geojson', {
      headers: { 'Accept': 'application/json' },
      next: { revalidate: 86400 }
    });

    if (!response.ok) {
      throw new Error(`ATLAS source returned status ${response.status}`);
    }

    const geojson = await response.json();
    if (!geojson || !geojson.features || !Array.isArray(geojson.features)) {
      throw new Error("Invalid response format from ATLAS GeoJSON source");
    }

    const parsedFacilities = [];
    geojson.features.forEach((feature, idx) => {
      if (!feature.geometry || !feature.geometry.coordinates) return;
      const coords = feature.geometry.coordinates;
      const lon = parseFloat(coords[0]);
      const lat = parseFloat(coords[1]);

      if (isNaN(lat) || isNaN(lon) || lat === 0 || lon === 0) return;

      const props = feature.properties || {};
      const name = props.name || `Data Center ${idx}`;
      const company = deduceOperator(name, props.company || props.operator);
      const loc = sanitizeDcLocation(props.city || props.state || '', props.country || 'Global', lat, lon);

      let status = 'active';
      const nameLower = name.toLowerCase();
      if (nameLower.includes('planned') || nameLower.includes('under construction') || nameLower.includes('proposed') || nameLower.includes('future')) {
        status = 'planned';
      }

      parsedFacilities.push({
        id: `atlas-${idx}`,
        name: name.trim(),
        city: loc.city || 'Regional Hub',
        country: loc.country,
        lat: lat,
        lon: lon,
        operator: company,
        status: status,
        website: props.website || null
      });
    });

    console.log(`Parsed ${parsedFacilities.length} global data center facilities. Saving in database...`);
    await saveDataCenters(parsedFacilities);
    console.log("ATLAS global data centers synced successfully.");

    return NextResponse.json({
      success: true,
      metadata: {
        total_synced: parsedFacilities.length,
        timestamp: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error("POST /api/datacenters sync error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

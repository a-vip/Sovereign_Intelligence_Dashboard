#!/usr/bin/env node
/**
 * Sovereign Observatory — Zero-Rate-Limit Global Data Centers Snapshot Sync
 *
 * Merges three authoritative open datasets into data/dataCentersSnapshot.json:
 *  1. Epoch AI Frontier AI Data Centers (CC-BY):
 *     - data_centers.csv (master sites)
 *     - data_center_timelines.csv (MW, H100e, CapEx, OpEx, construction trajectories)
 *     - data_centers_chip_quantities.csv (chip deployments per campus)
 *     - data_center_cooling_towers.csv & data_center_chillers.csv (cooling catalog counts)
 *     - official campus satellite .webp thumbnails from epoch.ai/data/ai-data-centers
 *  2. CAIDA Daily PeeringDB Archive (zero rate limits, no API key needed)
 *  3. ATLAS Global Data Center Map GeoJSON
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchEpochFrontierClusters, parseCsv } from '../lib/epochSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'data', 'dataCentersSnapshot.json');

const OPERATORS_LIST = [
  'Equinix', 'Digital Realty', 'CyrusOne', 'CoreSite', 'NTT', 'KDDI', 'Interxion', 'Telehouse',
  'EdgeConneX', 'Amazon', 'Google', 'Microsoft', 'Meta', 'Apple', 'Oracle', 'Iron Mountain',
  'Vantage', 'Cologix', 'QTS', 'Colt', 'Flexential', 'DataBank', 'Zenlayer', 'Lumen', 'China Telecom'
];

function deduceOperator(name, company) {
  if (company && String(company).trim().length > 1) return String(company).trim();
  if (!name) return 'Independent';
  const low = String(name).toLowerCase();
  for (const op of OPERATORS_LIST) {
    if (low.includes(op.toLowerCase())) return op;
  }
  const firstWord = String(name).trim().split(/\s+/)[0];
  return firstWord && firstWord.length > 2 ? firstWord : 'Independent';
}

function sanitizeDcLocation(city, country, lat, lon) {
  let cleanCity = String(city || '').trim();
  if (/^(unknown|undisclosed)$/i.test(cleanCity)) cleanCity = '';
  let cleanCountry = String(country || 'Global').trim();
  if (/netherlands antilles/i.test(cleanCountry)) {
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat > 11.9 && lat < 12.45 && lon > -69.25 && lon < -68.65) {
      cleanCountry = 'Curaçao';
      if (!cleanCity) cleanCity = 'Willemstad';
    } else {
      cleanCountry = 'Caribbean Netherlands';
    }
  }
  return { city: cleanCity, country: cleanCountry };
}

function dcNameCoordKey(name, lat, lon) {
  return `${String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)}|${lat.toFixed(2)},${lon.toFixed(2)}`;
}

function normClusterName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]/g, '');
}

async function fetchText(url, timeoutMs = 15000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function fetchEpochEnrichment() {
  const [tlRes, chipRes, towerRes, chillerRes, htmlRes] = await Promise.allSettled([
    fetchText('https://epoch.ai/data/data_centers/data_center_timelines.csv', 15000),
    fetchText('https://epoch.ai/data/data_centers/data_centers_chip_quantities.csv', 15000),
    fetchText('https://epoch.ai/data/data_centers/data_center_cooling_towers.csv', 12000),
    fetchText('https://epoch.ai/data/data_centers/data_center_chillers.csv', 12000),
    fetchText('https://epoch.ai/data/ai-data-centers', 15000)
  ]);

  const timelinesByNorm = new Map();
  if (tlRes.status === 'fulfilled') {
    const rows = parseCsv(tlRes.value);
    for (const r of rows) {
      const dcName = r['Data center'] || r['Data Center'] || '';
      const key = normClusterName(dcName);
      const date = String(r.Date || '').trim();
      if (!key || !date) continue;
      const entry = {
        date: date.slice(0, 10),
        status: String(r['Construction status'] || '').trim() || undefined,
        buildings: r['Buildings operational'] ? Number(parseFloat(r['Buildings operational'])) || undefined : undefined,
        itPowerMw: r['IT power (MW)'] ? Math.round((parseFloat(r['IT power (MW)']) || 0) * 10) / 10 : undefined,
        powerMw: r['Power (MW)'] ? Math.round((parseFloat(r['Power (MW)']) || 0) * 10) / 10 : undefined,
        h100e: r['H100 equivalents'] ? Math.round(parseFloat(r['H100 equivalents']) || 0) : undefined,
        capexB: r['Total capital cost (2025 USD billions)']
          ? Math.round((parseFloat(r['Total capital cost (2025 USD billions)']) || 0) * 100) / 100
          : undefined,
        opexB: r['Annual operating cost (2025 USD billions)']
          ? Math.round((parseFloat(r['Annual operating cost (2025 USD billions)']) || 0) * 100) / 100
          : undefined
      };
      // Strip undefined keys to stay lean
      Object.keys(entry).forEach((k) => entry[k] === undefined && delete entry[k]);
      if (!timelinesByNorm.has(key)) timelinesByNorm.set(key, []);
      timelinesByNorm.get(key).push(entry);
    }
    for (const [k, arr] of timelinesByNorm.entries()) {
      arr.sort((a, b) => a.date.localeCompare(b.date));
      // Keep up to 12 evenly spaced points including first & last
      if (arr.length > 12) {
        const picked = [arr[0]];
        const step = (arr.length - 1) / 11;
        for (let i = 1; i < 11; i++) picked.push(arr[Math.round(i * step)]);
        picked.push(arr[arr.length - 1]);
        timelinesByNorm.set(k, picked);
      }
    }
  }

  const chipsByNorm = new Map();
  if (chipRes.status === 'fulfilled') {
    const rows = parseCsv(chipRes.value);
    for (const r of rows) {
      const dcName = r['Data center'] || r['Data Center'] || '';
      const key = normClusterName(dcName);
      const chipType = String(r['Chip type'] || '').replace(/#(confident|likely|speculative|uncertain)/gi, '').trim();
      if (!key || !chipType) continue;
      const unitsRaw = parseFloat(String(r['Number of Units'] || '').replace(/,/g, ''));
      const entry = {
        date: String(r.Date || '').trim().slice(0, 10) || undefined,
        chipType,
        units: Number.isFinite(unitsRaw) && unitsRaw > 0 ? Math.round(unitsRaw) : undefined,
        user: String(r.User || '').replace(/#(confident|likely|speculative|uncertain)/gi, '').replace(/\s+,/g, ',').trim() || undefined
      };
      Object.keys(entry).forEach((k) => entry[k] === undefined && delete entry[k]);
      if (!chipsByNorm.has(key)) chipsByNorm.set(key, []);
      chipsByNorm.get(key).push(entry);
    }
    for (const [k, arr] of chipsByNorm.entries()) {
      arr.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      chipsByNorm.set(k, arr.slice(0, 8));
    }
  }

  const coolingTowerModels = towerRes.status === 'fulfilled' ? parseCsv(towerRes.value).length : 0;
  const chillerModels = chillerRes.status === 'fulfilled' ? parseCsv(chillerRes.value).length : 0;

  const thumbsByNorm = new Map();
  if (htmlRes.status === 'fulfilled') {
    const matches = [...new Set(htmlRes.value.match(/\/assets\/images\/data_centers\/thumbnails\/[^"'\s)]+\.(?:webp|png|jpg)/gi) || [])];
    for (const rel of matches) {
      const base = rel.split('/').pop().replace(/\.(webp|png|jpg)$/i, '');
      const key = normClusterName(base.replace(/_/g, ' '));
      if (key) thumbsByNorm.set(key, `https://epoch.ai${rel}`);
    }
  }

  return { timelinesByNorm, chipsByNorm, thumbsByNorm, coolingCatalog: { coolingTowerModels, chillerModels } };
}

async function fetchLatestCaidaPeeringDb() {
  const now = new Date();
  const candidates = [
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1))
  ];

  for (const d of candidates) {
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dirUrl = `https://publicdata.caida.org/datasets/peeringdb/${yyyy}/${mm}/`;
    try {
      const idxRes = await fetch(dirUrl, {
        headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
        signal: AbortSignal.timeout(15000)
      });
      if (!idxRes.ok) continue;
      const html = await idxRes.text();
      const matches = [...new Set(html.match(/peeringdb_2_dump_\d{4}_\d{2}_\d{2}\.json/g) || [])].sort();
      if (matches.length === 0) continue;
      const latestFile = matches[matches.length - 1];
      const dumpUrl = `${dirUrl}${latestFile}`;
      console.log(`[dc-sync] Downloading CAIDA PeeringDB dump: ${dumpUrl}`);
      const dumpRes = await fetch(dumpUrl, {
        headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
        signal: AbortSignal.timeout(150000)
      });
      if (!dumpRes.ok) continue;
      const json = await dumpRes.json();
      return { file: latestFile, dumpUrl, json };
    } catch (e) {
      console.warn(`[dc-sync] CAIDA ${dirUrl} attempt failed:`, e.message);
      if (/abort|timeout/i.test(String(e.message || ''))) break;
    }
  }
  return null;
}

function findBestMatch(map, name) {
  const norm = normClusterName(name);
  if (!norm) return null;
  if (map.has(norm)) return map.get(norm);
  for (const [k, v] of map.entries()) {
    if (k.length >= 6 && norm.length >= 6 && (k.includes(norm) || norm.includes(k))) {
      return v;
    }
  }
  return null;
}

function mapEpochCluster(c, enrichment) {
  const timeline = findBestMatch(enrichment.timelinesByNorm, c.name) || [];
  const chipDeployments = findBestMatch(enrichment.chipsByNorm, c.name) || [];
  const imageUrl = findBestMatch(enrichment.thumbsByNorm, c.name) || null;
  const latestTl = timeline.length > 0 ? timeline[timeline.length - 1] : null;

  const rec = {
    id: c.id,
    name: `${c.name}${c.powerMw ? ` (${c.powerMw} MW)` : ''}`,
    address: c.address || '',
    city: c.address || c.country || 'Undisclosed',
    country: c.country || 'Global',
    lat: Number(c.lat.toFixed(4)),
    lon: Number(c.lon.toFixed(4)),
    operator: c.owner || 'Undisclosed',
    status: 'frontier',
    isFrontierCluster: true,
    powerMw: c.powerMw,
    h100Equivalents: c.h100Equivalents,
    capexBillions: c.capexBillions,
    chipTypes: c.chipTypes || '',
    jurisdictionSlug: c.jurisdictionSlug,
    website: c.sourceUrl || 'https://epoch.ai/data/ai-data-centers',
    dataSource: 'Epoch AI (CC-BY)'
  };
  if (c.users) rec.users = c.users;
  if (c.project) rec.project = c.project;
  if (c.energyCompanies) rec.energyCompanies = c.energyCompanies;
  if (c.constructionCompanies) rec.constructionCompanies = c.constructionCompanies;
  if (c.investors) rec.investors = c.investors;
  if (c.calculationsSheet) rec.calculationsSheet = c.calculationsSheet;
  if (imageUrl) rec.imageUrl = imageUrl;
  if (timeline.length > 0) rec.timeline = timeline;
  if (chipDeployments.length > 0) rec.chipDeployments = chipDeployments;
  if (latestTl?.status) rec.latestStatus = latestTl.status;
  if (latestTl?.buildings != null) rec.buildingsOperational = latestTl.buildings;
  if (latestTl?.opexB != null) rec.annualOpexB = latestTl.opexB;
  return rec;
}

function loadExistingPeeringDbFallback() {
  if (!fs.existsSync(OUT_PATH)) return { peeringDbList: [], caidaDump: null };
  try {
    const prev = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
    const peeringDbList = (prev?.dataCenters || []).filter((d) => !d.isFrontierCluster && d.dataSource === 'PeeringDB');
    return { peeringDbList, caidaDump: prev?.metadata?.caidaDump || null };
  } catch {
    return { peeringDbList: [], caidaDump: null };
  }
}

async function main() {
  const skipCaida = process.argv.includes('--skip-caida');
  const [epochRes, enrichRes, caidaRes, atlasRes] = await Promise.allSettled([
    fetchEpochFrontierClusters(500),
    fetchEpochEnrichment(),
    skipCaida ? Promise.resolve(null) : fetchLatestCaidaPeeringDb(),
    fetch('https://raw.githubusercontent.com/Ringmast4r/Global-Data-Center-Map/main/datacenters.geojson', {
      headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(20000)
    }).then((r) => (r.ok ? r.json() : null))
  ]);

  const enrichment = enrichRes.status === 'fulfilled'
    ? enrichRes.value
    : { timelinesByNorm: new Map(), chipsByNorm: new Map(), thumbsByNorm: new Map(), coolingCatalog: { coolingTowerModels: 0, chillerModels: 0 } };

  const frontierList =
    epochRes.status === 'fulfilled' && Array.isArray(epochRes.value)
      ? epochRes.value
          .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
          .map((c) => mapEpochCluster(c, enrichment))
      : [];

  const seenNameCoord = new Set();
  let peeringDbList = [];
  let caidaDump = null;

  if (caidaRes.status === 'fulfilled' && caidaRes.value?.json) {
    caidaDump = caidaRes.value.file;
    const raw = caidaRes.value.json;
    const orgs = raw?.org?.data || [];
    const facs = raw?.fac?.data || [];
    const netfacs = raw?.netfac?.data || [];
    const ixfacs = raw?.ixfac?.data || [];

    const orgById = new Map();
    for (const o of orgs) {
      if (o?.id != null && o?.name) orgById.set(o.id, String(o.name).trim());
    }
    const netCountByFac = new Map();
    for (const nf of netfacs) {
      if (nf?.fac_id != null && nf.status !== 'deleted') {
        netCountByFac.set(nf.fac_id, (netCountByFac.get(nf.fac_id) || 0) + 1);
      }
    }
    const ixCountByFac = new Map();
    for (const ix of ixfacs) {
      if (ix?.fac_id != null && ix.status !== 'deleted') {
        ixCountByFac.set(ix.fac_id, (ixCountByFac.get(ix.fac_id) || 0) + 1);
      }
    }

    for (const f of facs) {
      if (f?.status && f.status !== 'ok') continue;
      const lat = Number(f?.latitude);
      const lon = Number(f?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
      const name = String(f.name || '').trim();
      if (!name) continue;
      const key = dcNameCoordKey(name, lat, lon);
      if (seenNameCoord.has(key)) continue;
      seenNameCoord.add(key);

      const loc = sanitizeDcLocation(f.city || '', f.country || 'Global', lat, lon);
      const addr = [f.address1, f.address2].filter(Boolean).join(', ').trim();
      const orgName = f.org_name || orgById.get(f.org_id) || deduceOperator(name, '');
      const netCount = netCountByFac.get(f.id) || Number(f.net_count || 0);
      const ixCount = ixCountByFac.get(f.id) || Number(f.ix_count || 0);

      const rec = {
        id: `pdb-${f.id}`,
        name,
        city: loc.city,
        country: loc.country,
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        operator: orgName,
        status: 'active',
        peeringDbUrl: `https://www.peeringdb.com/fac/${f.id}`,
        dataSource: 'PeeringDB'
      };
      if (addr) rec.address = addr;
      if (netCount > 0) rec.netCount = netCount;
      if (ixCount > 0) rec.ixCount = ixCount;
      if (f.website) rec.website = String(f.website).trim();
      peeringDbList.push(rec);
    }
  } else {
    // Preserve previous CAIDA PeeringDB snapshot if local run skipped or timed out
    const prev = loadExistingPeeringDbFallback();
    peeringDbList = prev.peeringDbList;
    caidaDump = prev.caidaDump;
    for (const p of peeringDbList) {
      seenNameCoord.add(dcNameCoordKey(p.name, p.lat, p.lon));
    }
  }

  const atlasUniqueList = [];
  if (atlasRes.status === 'fulfilled' && Array.isArray(atlasRes.value?.features)) {
    const features = atlasRes.value.features;
    for (let idx = 0; idx < features.length; idx++) {
      const feature = features[idx];
      const coords = feature?.geometry?.coordinates;
      if (!coords) continue;
      const lon = parseFloat(coords[0]);
      const lat = parseFloat(coords[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;

      const props = feature.properties || {};
      const name = String(props.name || `Data Center ${idx}`).trim();
      const key = dcNameCoordKey(name, lat, lon);
      if (seenNameCoord.has(key)) continue;
      seenNameCoord.add(key);

      const loc = sanitizeDcLocation(props.city || props.state || '', props.country || 'Global', lat, lon);
      const nameLower = name.toLowerCase();
      const status =
        nameLower.includes('planned') ||
        nameLower.includes('under construction') ||
        nameLower.includes('proposed') ||
        nameLower.includes('future')
          ? 'planned'
          : 'active';

      const rec = {
        id: `atlas-${idx}`,
        name,
        city: loc.city,
        country: loc.country,
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        operator: deduceOperator(name, props.company || props.operator),
        status,
        dataSource: 'ATLAS Global DC Map'
      };
      if (props.website) rec.website = String(props.website).trim();
      atlasUniqueList.push(rec);
    }
  }

  const colocation = [...peeringDbList, ...atlasUniqueList];
  const combined = [...frontierList, ...colocation];
  const sources = [];
  if (frontierList.length > 0) sources.push('Epoch AI (CC-BY)');
  if (peeringDbList.length > 0) sources.push(`PeeringDB via CAIDA (${caidaDump || 'cached'})`);
  if (atlasUniqueList.length > 0) sources.push('ATLAS Global DC Map');

  const withThumbs = frontierList.filter((f) => f.imageUrl).length;
  const withTimelines = frontierList.filter((f) => f.timeline?.length > 0).length;
  const withChips = frontierList.filter((f) => f.chipDeployments?.length > 0).length;

  const payload = {
    metadata: {
      total: combined.length,
      frontierClusters: frontierList.length,
      frontierWithImages: withThumbs,
      frontierWithTimelines: withTimelines,
      frontierWithChips: withChips,
      coolingCatalog: enrichment.coolingCatalog,
      peeringDbFacilities: peeringDbList.length,
      atlasUniqueFacilities: atlasUniqueList.length,
      colocationFacilities: colocation.length,
      caidaDump,
      sources,
      attribution: 'Frontier AI Data Centers, Timelines & Chip Quantities: Source: Epoch AI (CC-BY) — https://epoch.ai/data/ai-data-centers',
      updatedAt: new Date().toISOString()
    },
    dataCenters: combined
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  let serialized = JSON.stringify(payload);
  let mb = Buffer.byteLength(serialized, 'utf8') / 1024 / 1024;
  if (mb > 3.1) {
    for (const dc of colocation) {
      if (!dc.isFrontierCluster) {
        delete dc.address;
        delete dc.website;
      }
    }
    serialized = JSON.stringify(payload);
    mb = Buffer.byteLength(serialized, 'utf8') / 1024 / 1024;
  }
  fs.writeFileSync(OUT_PATH, serialized, 'utf8');
  console.log(
    `[dc-sync] Epoch=${frontierList.length} (img=${withThumbs}, tl=${withTimelines}, chips=${withChips}) PeeringDB=${peeringDbList.length} ATLAS_unique=${atlasUniqueList.length} TOTAL=${combined.length} size=${mb.toFixed(2)} MB`
  );
  if (combined.length === 0) process.exit(1);
}

main().catch((err) => {
  console.error('[dc-sync] FATAL:', err);
  process.exit(1);
});

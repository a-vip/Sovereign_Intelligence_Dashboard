#!/usr/bin/env node
/**
 * Sovereign Observatory — Zero-Rate-Limit Global Data Centers Snapshot Sync
 *
 * Merges three authoritative open datasets into data/dataCentersSnapshot.json:
 *  1. Epoch AI Frontier AI Data Centers (CC-BY):
 *     https://epoch.ai/data/data_centers/data_centers.csv
 *  2. CAIDA Daily PeeringDB Archive (zero rate limits, no API key needed):
 *     https://publicdata.caida.org/datasets/peeringdb/YYYY/MM/peeringdb_2_dump_YYYY_MM_DD.json
 *  3. ATLAS Global Data Center Map GeoJSON:
 *     https://raw.githubusercontent.com/Ringmast4r/Global-Data-Center-Map/main/datacenters.geojson
 *
 * Deduplicates strictly by normalized name + 0.01° grid cell so distinct campus
 * buildings are preserved while true duplicates merge cleanly (PeeringDB wins).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchEpochFrontierClusters } from '../lib/epochSync.js';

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
        headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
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
        headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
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

function mapEpochCluster(c) {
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
  return rec;
}

async function main() {
  const [epochRes, caidaRes, atlasRes] = await Promise.allSettled([
    fetchEpochFrontierClusters(500),
    fetchLatestCaidaPeeringDb(),
    fetch('https://raw.githubusercontent.com/Ringmast4r/Global-Data-Center-Map/main/datacenters.geojson', {
      headers: { 'User-Agent': 'SovereignObservatory/2.8 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(20000)
    }).then((r) => (r.ok ? r.json() : null))
  ]);

  const frontierList =
    epochRes.status === 'fulfilled' && Array.isArray(epochRes.value)
      ? epochRes.value
          .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon))
          .map(mapEpochCluster)
      : [];

  const seenNameCoord = new Set();
  const peeringDbList = [];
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
  if (peeringDbList.length > 0) sources.push(`PeeringDB via CAIDA (${caidaDump})`);
  if (atlasUniqueList.length > 0) sources.push('ATLAS Global DC Map');

  const payload = {
    metadata: {
      total: combined.length,
      frontierClusters: frontierList.length,
      peeringDbFacilities: peeringDbList.length,
      atlasUniqueFacilities: atlasUniqueList.length,
      colocationFacilities: colocation.length,
      caidaDump,
      sources,
      updatedAt: new Date().toISOString()
    },
    dataCenters: combined
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  let serialized = JSON.stringify(payload);
  let mb = Buffer.byteLength(serialized, 'utf8') / 1024 / 1024;
  if (mb > 3.0) {
    // Keep Vercel serverless payload comfortably under 4.5 MB cap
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
    `[dc-sync] Epoch=${frontierList.length} PeeringDB=${peeringDbList.length} ATLAS_unique=${atlasUniqueList.length} TOTAL=${combined.length} size=${mb.toFixed(2)} MB (${caidaDump || 'no CAIDA dump'})`
  );
  if (combined.length === 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[dc-sync] FATAL:', err);
  process.exit(1);
});

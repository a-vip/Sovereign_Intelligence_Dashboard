import { GLOBAL_MILITARY_BASES } from './militaryBasesData.js';

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function clamp(v, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

/**
 * Deterministic multivariate convergence scorer returning 0-100 compositeScore
 * and 4 normalized factor bars (convergence, proximity, recency, intensity).
 */
export function scoreConvergence({
  domainCount = 2,
  minDistKm = 80,
  maxRadiusKm = 200,
  newestTimestampMs = 0,
  maxSeverity = 3,
  extraBoost = 0
} = {}) {
  const now = Date.now();
  const convergence = clamp(Math.min(100, domainCount * 22 + extraBoost * 0.4));
  const safeRadius = Math.max(40, maxRadiusKm);
  const proxRatio = Math.exp(-Math.max(0, minDistKm) / (safeRadius * 0.65));
  const proximity = clamp(proxRatio * 100);

  let recency = 62;
  if (newestTimestampMs && Number.isFinite(newestTimestampMs)) {
    const ageHours = Math.max(0, (now - newestTimestampMs) / 3600000);
    if (ageHours <= 24) recency = 98;
    else if (ageHours <= 72) recency = 86;
    else if (ageHours <= 168) recency = 72;
    else if (ageHours <= 336) recency = 56;
    else recency = 38;
  }

  const intensity = clamp(Math.min(100, (Number(maxSeverity || 3) / 5) * 86 + extraBoost));
  const rawComposite =
    convergence * 0.34 +
    proximity * 0.24 +
    recency * 0.18 +
    intensity * 0.24;
  const compositeScore = clamp(rawComposite);
  const severity = compositeScore >= 78 || domainCount >= 4 ? 5 : compositeScore >= 58 || domainCount >= 3 ? 4 : 3;

  return {
    compositeScore,
    severity,
    factorScores: {
      convergence,
      proximity,
      recency,
      intensity
    }
  };
}

export const STRATEGIC_MARITIME_CHOKEPOINTS = [
  { id: 'choke-hormuz', name: 'Strait of Hormuz Naval Corridor', country: 'Iran / Oman', lat: 26.5667, lon: 56.25, radiusKm: 260, assetLabel: '5th Fleet CSG / IRGCN Vessels', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'choke-redsea', name: 'Bab el-Mandeb & Southern Red Sea Corridor', country: 'Yemen / Djibouti', lat: 12.6, lon: 43.3, radiusKm: 280, assetLabel: 'EUNAVFOR Aspides & US/UK Escorts', sourceUrl: 'https://www.ukmto.org/indian-ocean/recent-incidents' },
  { id: 'choke-suez', name: 'Suez Canal & Northern Red Sea Corridor', country: 'Egypt / Sinai', lat: 29.97, lon: 32.55, radiusKm: 220, assetLabel: 'Suez Transit & EGY/6th Fleet Escorts', sourceUrl: 'https://www.suezcanal.gov.eg/' },
  { id: 'choke-malacca', name: 'Strait of Malacca & Singapore Corridor', country: 'Singapore / Malaysia / Indonesia', lat: 1.5, lon: 103.5, radiusKm: 260, assetLabel: 'RSN / ReCAAP Patrol & Energy Chokepoint', sourceUrl: 'https://www.recaap.org/' },
  { id: 'choke-taiwan', name: 'Taiwan Strait Median Line Corridor', country: 'Taiwan', lat: 24.15, lon: 119.5, radiusKm: 250, assetLabel: 'PLAN & ROCN Surface Groups', sourceUrl: 'https://www.mnd.gov.tw/' },
  { id: 'choke-blacksea', name: 'Black Sea Maritime & Sevastopol Axis', country: 'Ukraine / Russia', lat: 44.6, lon: 33.5, radiusKm: 260, assetLabel: 'Black Sea Fleet / Ukrainian USV Perimeter', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'choke-scs', name: 'South China Sea / Spratly Reef Perimeter', country: 'South China Sea', lat: 9.8, lon: 114.2, radiusKm: 300, assetLabel: 'CSG Transit & Reef Garrisons', sourceUrl: 'https://amti.csis.org/' },
  { id: 'choke-giuk', name: 'GIUK Gap & North Sea Subsea Corridor', country: 'UK / Norway / Iceland', lat: 60.2, lon: -2.0, radiusKm: 420, assetLabel: 'NATO MARCOM / Subsea Fiber & Pipelines', sourceUrl: 'https://mc.nato.int/' }
];

export const DEFAULT_WARSHIP_DEPLOYMENTS = [
  { id: 'ws-hormuz-cvn77', name: 'USS George H.W. Bush (CVN-77)', lat: 24.42, lon: 59.18, fleet: 'U.S. 5th Fleet', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'ws-hormuz-ddg103', name: 'USS Truxtun (DDG-103)', lat: 26.36, lon: 56.52, fleet: 'Strait of Hormuz Picket', sourceUrl: 'https://www.cusnc.navy.mil/' },
  { id: 'ws-hormuz-ddg119', name: 'USS Delbert D. Black (DDG-119)', lat: 26.52, lon: 56.08, fleet: 'U.S. 5th Fleet', sourceUrl: 'https://www.cusnc.navy.mil/' },
  { id: 'ws-hormuz-jamaran', name: 'IRIN Jamaran (76)', lat: 26.92, lon: 56.25, fleet: 'IRIN 1st Naval District', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'ws-redsea-ddg107', name: 'USS Gravely (DDG-107)', lat: 14.12, lon: 42.35, fleet: 'Red Sea SAG', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'ws-redsea-ddg106', name: 'USS Stockdale (DDG-106)', lat: 12.65, lon: 43.95, fleet: 'Bab el-Mandeb', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'ws-redsea-d554', name: 'ITS Caio Duilio (D 554)', lat: 13.2, lon: 43.1, fleet: 'EUNAVFOR Aspides', sourceUrl: 'https://www.marina.difesa.it/' },
  { id: 'ws-suez-1001', name: 'ENS Tahya Misr (FFG-1001)', lat: 27.6, lon: 34.1, fleet: 'Egyptian Navy · Suez', sourceUrl: 'https://www.mod.gov.eg/' },
  { id: 'ws-malacca-68', name: 'RSS Formidable (68)', lat: 1.55, lon: 104.8, fleet: 'RSN · Malacca/Singapore', sourceUrl: 'https://www.mindef.gov.sg/navy' },
  { id: 'ws-taiwan-ddg76', name: 'USS Higgins (DDG-76)', lat: 23.4, lon: 119.35, fleet: 'DESRON 15 · Taiwan Strait', sourceUrl: 'https://www.c7f.navy.mil/' },
  { id: 'ws-taiwan-1801', name: 'ROCS Kee Lung (DDG-1801)', lat: 24.45, lon: 122.25, fleet: 'ROC Navy', sourceUrl: 'https://www.mnd.gov.tw/' },
  { id: 'ws-scs-17', name: 'CNS Shandong (17)', lat: 17.8, lon: 112.4, fleet: 'PLAN · South China Sea', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'ws-scs-ddg105', name: 'USS Dewey (DDG-105)', lat: 14.95, lon: 114.8, fleet: 'DESRON 15 · SCS', sourceUrl: 'https://www.c7f.navy.mil/' },
  { id: 'ws-blacksea-499', name: 'RFS Admiral Makarov (499)', lat: 44.3, lon: 37.9, fleet: 'Black Sea Fleet', sourceUrl: 'https://www.gov.uk/government/organisations/ministry-of-defence' },
  { id: 'ws-giuk-r09', name: 'HMS Prince of Wales (R09)', lat: 58.15, lon: -9.8, fleet: 'NATO MARCOM · GIUK', sourceUrl: 'https://mc.nato.int/' },
  { id: 'ws-giuk-f803', name: 'HNLMS Tromp (F803)', lat: 60.3, lon: 1.9, fleet: 'SNMG1 · North Sea', sourceUrl: 'https://mc.nato.int/' }
];

function parseTsMs(raw) {
  const t = Date.parse(raw || '');
  return Number.isFinite(t) ? t : 0;
}

export function computeCompoundAlerts({
  events = [],
  fires = [],
  outages = [],
  gpsJamCells = [],
  frontierDataCenters = [],
  warships = DEFAULT_WARSHIP_DEPLOYMENTS,
  vips = [],
  oligarchs = [],
  iccWarrants = [],
  aiRegulations = [],
  aiCases = [],
  bases = GLOBAL_MILITARY_BASES
} = {}) {
  const alerts = [];
  const nowMs = Date.now();
  const recentWindowMs = 14 * 86400000;

  const recentEvents = (events || []).filter((e) => {
    const t = parseTsMs(e?.original_post_time || e?.timestamp);
    const lat = Number(e?.lat);
    const lon = Number(e?.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) && (!t || nowMs - t <= recentWindowMs);
  });

  const highSignals = recentEvents.filter((e) =>
    ['Conflict', 'Surveillance', 'Disaster', 'Economic', 'Political'].includes(String(e.category || '')) &&
    Number(e.severity || 2) >= 2
  );
  const significantFires = (fires || []).filter((f) => Number(f?.frp || 0) >= 35 && Number.isFinite(Number(f.lat)));
  const activeJamCells = (gpsJamCells || []).filter((g) => Number.isFinite(Number(g?.lat)) && Number.isFinite(Number(g?.lon)) && Number(g?.degradedPct || 0) >= 5);
  const validOutages = (outages || []).filter((o) => Number.isFinite(Number(o?.lat)) && Number.isFinite(Number(o?.lon)));
  const validFrontierDcs = (frontierDataCenters || []).filter(
    (dc) => Number.isFinite(Number(dc?.lat)) && Number.isFinite(Number(dc?.lon)) && (dc.isFrontierCluster || Number(dc.powerMw || 0) >= 50)
  );
  const validRegs = (aiRegulations || []).filter((r) => Number.isFinite(Number(r?.lat)) && Number.isFinite(Number(r?.lon)));
  const validCases = (aiCases || []).filter((c) => Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lon)));
  const validWarships = (warships || []).filter((w) => Number.isFinite(Number(w?.lat)) && Number.isFinite(Number(w?.lon)));

  // RULE 1: Military Base × Kinetic/OSINT × FIRMS Thermal × GNSS Jamming
  for (const base of bases || []) {
    const matchedSignals = [];
    let closestDist = Infinity;
    let newestTs = 0;
    let maxSev = 3;
    for (const sig of highSignals) {
      if (sig.category !== 'Conflict' && sig.category !== 'Surveillance' && sig.category !== 'Disaster') continue;
      const d = haversineKm(base.lat, base.lon, Number(sig.lat), Number(sig.lon));
      if (d <= 165) {
        matchedSignals.push({ sig, distKm: Math.round(d) });
        if (d < closestDist) closestDist = d;
        newestTs = Math.max(newestTs, parseTsMs(sig.original_post_time || sig.timestamp));
        maxSev = Math.max(maxSev, Number(sig.severity || 3));
      }
    }
    const matchedFires = significantFires
      .map((fire) => ({ fire, distKm: Math.round(haversineKm(base.lat, base.lon, Number(fire.lat), Number(fire.lon))) }))
      .filter((x) => x.distKm <= 115)
      .sort((a, b) => b.fire.frp - a.fire.frp);
    const matchedJam = activeJamCells
      .map((cell) => ({ cell, distKm: Math.round(haversineKm(base.lat, base.lon, Number(cell.lat), Number(cell.lon))) }))
      .filter((x) => x.distKm <= 210)
      .sort((a, b) => (b.cell.degradedPct || 0) - (a.cell.degradedPct || 0));

    if (matchedFires[0]) closestDist = Math.min(closestDist, matchedFires[0].distKm);
    if (matchedJam[0]) closestDist = Math.min(closestDist, matchedJam[0].distKm);

    const isShifted = base.status && base.status !== 'Active';
    const layers = ['Military Base'];
    if (matchedSignals.length > 0) layers.push(`${matchedSignals[0].sig.category} Signal (${matchedSignals.length})`);
    if (matchedFires.length > 0) layers.push(`FIRMS Thermal (${matchedFires.length})`);
    if (matchedJam.length > 0) layers.push(`GNSS Jamming (${matchedJam[0].cell.degradedPct}%)`);

    if (layers.length >= 2 && (matchedSignals.length > 0 || matchedJam.length > 0 || (isShifted && matchedFires.length > 0))) {
      matchedSignals.sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
      const lead = matchedSignals[0];
      const scored = scoreConvergence({
        domainCount: layers.length,
        minDistKm: Number.isFinite(closestDist) ? closestDist : 120,
        maxRadiusKm: 185,
        newestTimestampMs: newestTs || nowMs,
        maxSeverity: maxSev,
        extraBoost: (isShifted ? 14 : 0) + (matchedJam.length > 0 ? 10 : 0)
      });

      const recommendedOverlays = ['militaryBases'];
      if (matchedFires.length > 0) recommendedOverlays.push('fires');
      if (matchedJam.length > 0) recommendedOverlays.push('gpsJamming');

      alerts.push({
        id: `cmp-base-${base.id}`,
        domainGroup: 'kinetic_ew',
        title: `${base.name} — Multi-Layer ${isShifted ? 'Contested Posture' : matchedJam.length ? 'EW & Kinetic' : 'Proximity'} Convergence`,
        severity: scored.severity,
        compositeScore: scored.compositeScore,
        factorScores: scored.factorScores,
        category: 'Conflict',
        location: `${base.country} · ${Math.round(Number.isFinite(closestDist) ? closestDist : 120)} km radius`,
        lat: base.lat,
        lon: base.lon,
        radiusKm: 185,
        layerCount: layers.length,
        layers,
        recommendedOverlays,
        summary: [
          `Military Installation: ${base.name} (${base.branch}${isShifted ? ` · ${base.status}` : ''})`,
          lead ? `Correlated Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]` : '',
          matchedFires[0] ? `Satellite Thermal Hotspot (${matchedFires[0].distKm} km): ${matchedFires[0].fire.frp} MW FRP` : '',
          matchedJam[0] ? `GNSS Interference (${matchedJam[0].distKm} km): ${matchedJam[0].cell.degradedPct}% degraded (${matchedJam[0].cell.region || 'FIR'})` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.sig?.url || base.sourceUrl || 'https://www.acq.osd.mil/eie/BSI/BEI_Library.html',
        secondaryUrl: matchedJam[0]?.cell?.url || base.sourceUrl || 'https://www.iiss.org/publications/the-military-balance',
        signalId: lead?.sig?.id || null,
        updatedAt: lead?.sig?.original_post_time || new Date(nowMs).toISOString()
      });
    }
  }

  // RULE 2: Strategic Maritime Chokepoint × Warships × GNSS Jamming × OSINT × Subsea Outage
  for (const cp of STRATEGIC_MARITIME_CHOKEPOINTS) {
    const nearSignals = highSignals
      .map((sig) => ({ sig, distKm: Math.round(haversineKm(cp.lat, cp.lon, Number(sig.lat), Number(sig.lon))) }))
      .filter((x) => x.distKm <= cp.radiusKm)
      .sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
    const nearShips = validWarships
      .map((w) => ({ w, distKm: Math.round(haversineKm(cp.lat, cp.lon, Number(w.lat), Number(w.lon))) }))
      .filter((x) => x.distKm <= cp.radiusKm + 140);
    const nearJam = activeJamCells
      .map((cell) => ({ cell, distKm: Math.round(haversineKm(cp.lat, cp.lon, Number(cell.lat), Number(cell.lon))) }))
      .filter((x) => x.distKm <= cp.radiusKm + 80)
      .sort((a, b) => (b.cell.degradedPct || 0) - (a.cell.degradedPct || 0));
    const nearOutages = validOutages
      .map((o) => ({ o, distKm: Math.round(haversineKm(cp.lat, cp.lon, Number(o.lat), Number(o.lon))) }))
      .filter((x) => x.distKm <= cp.radiusKm + 120);

    const layers = ['Naval Chokepoint'];
    if (nearShips.length > 0) layers.push(`Warships (${nearShips.length})`);
    if (nearSignals.length > 0) layers.push(`Live OSINT (${nearSignals.length})`);
    if (nearJam.length > 0) layers.push(`GNSS Jamming (${nearJam[0].cell.degradedPct}%)`);
    if (nearOutages.length > 0) layers.push(`Network/Subsea Outage`);

    if (layers.length >= 2 && (nearSignals.length > 0 || nearJam.length > 0 || nearOutages.length > 0)) {
      const lead = nearSignals[0];
      const minDist = Math.min(
        lead?.distKm ?? cp.radiusKm,
        nearShips[0]?.distKm ?? cp.radiusKm,
        nearJam[0]?.distKm ?? cp.radiusKm
      );
      const newestTs = lead ? parseTsMs(lead.sig.original_post_time || lead.sig.timestamp) : nowMs;
      const scored = scoreConvergence({
        domainCount: layers.length,
        minDistKm: minDist,
        maxRadiusKm: cp.radiusKm,
        newestTimestampMs: newestTs,
        maxSeverity: lead ? Number(lead.sig.severity || 3) : 3,
        extraBoost: (nearShips.length >= 2 ? 12 : 0) + (nearOutages.length > 0 ? 8 : 0)
      });

      const recommendedOverlays = ['ships'];
      if (nearJam.length > 0) recommendedOverlays.push('gpsJamming');
      if (nearOutages.length > 0) recommendedOverlays.push('outages');

      alerts.push({
        id: `cmp-${cp.id}`,
        domainGroup: 'maritime',
        title: `${cp.name} — Chokepoint & Multi-Domain Escalation`,
        severity: scored.severity,
        compositeScore: scored.compositeScore,
        factorScores: scored.factorScores,
        category: 'Conflict',
        location: cp.country,
        lat: cp.lat,
        lon: cp.lon,
        radiusKm: cp.radiusKm,
        layerCount: layers.length,
        layers,
        recommendedOverlays,
        summary: [
          `Maritime Corridor: ${cp.name} (${cp.assetLabel})`,
          nearShips.length > 0 ? `Tracked Warships Nearby: ${nearShips.slice(0, 3).map((x) => x.w.name).join(', ')}` : '',
          lead ? `Correlated Flashpoint (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]` : '',
          nearJam[0] ? `GNSS Interference (${nearJam[0].distKm} km): ${nearJam[0].cell.degradedPct}% degraded` : '',
          nearOutages[0] ? `Subsea / Connectivity Anomaly: ${nearOutages[0].o.title}` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.sig?.url || nearShips[0]?.w?.sourceUrl || cp.sourceUrl,
        secondaryUrl: cp.sourceUrl,
        signalId: lead?.sig?.id || null,
        updatedAt: lead?.sig?.original_post_time || new Date(nowMs).toISOString()
      });
    }
  }

  // RULE 3: Frontier AI Compute Cluster × Thermal/Disaster/Kinetic/GNSS/Outage/Regulatory
  for (const dc of validFrontierDcs.slice(0, 120)) {
    const dLat = Number(dc.lat);
    const dLon = Number(dc.lon);
    const nearSignals = highSignals
      .map((sig) => ({ sig, distKm: Math.round(haversineKm(dLat, dLon, Number(sig.lat), Number(sig.lon))) }))
      .filter((x) => x.distKm <= 140)
      .sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
    const nearFires = significantFires
      .map((fire) => ({ fire, distKm: Math.round(haversineKm(dLat, dLon, Number(fire.lat), Number(fire.lon))) }))
      .filter((x) => x.distKm <= 95)
      .sort((a, b) => b.fire.frp - a.fire.frp);
    const nearJam = activeJamCells
      .map((cell) => ({ cell, distKm: Math.round(haversineKm(dLat, dLon, Number(cell.lat), Number(cell.lon))) }))
      .filter((x) => x.distKm <= 150);
    const nearRegs = validRegs
      .map((r) => ({ r, distKm: Math.round(haversineKm(dLat, dLon, Number(r.lat), Number(r.lon))) }))
      .filter((x) => x.distKm <= 260);
    const nearOutages = validOutages
      .map((o) => ({ o, distKm: Math.round(haversineKm(dLat, dLon, Number(o.lat), Number(o.lon))) }))
      .filter((x) => x.distKm <= 180);

    const hasRiskLayer = nearSignals.length > 0 || nearFires.length > 0 || nearJam.length > 0 || nearOutages.length > 0;
    if (!hasRiskLayer) continue;

    const layers = [`Frontier Compute${dc.powerMw ? ` (${Math.round(dc.powerMw)} MW)` : ''}`];
    if (nearSignals.length > 0) layers.push(`${nearSignals[0].sig.category} Signal (${nearSignals.length})`);
    if (nearFires.length > 0) layers.push(`Thermal Risk (${nearFires[0].fire.frp} MW)`);
    if (nearJam.length > 0) layers.push(`GNSS Jamming`);
    if (nearOutages.length > 0) layers.push(`Grid/Net Outage`);
    if (nearRegs.length > 0) layers.push(`AI Statutes (${nearRegs.length})`);

    if (layers.length >= 2) {
      const lead = nearSignals[0];
      const minDist = Math.min(lead?.distKm ?? 140, nearFires[0]?.distKm ?? 140, nearJam[0]?.distKm ?? 140);
      const scored = scoreConvergence({
        domainCount: layers.length,
        minDistKm: minDist,
        maxRadiusKm: 180,
        newestTimestampMs: lead ? parseTsMs(lead.sig.original_post_time || lead.sig.timestamp) : nowMs,
        maxSeverity: lead ? Number(lead.sig.severity || 3) : 3,
        extraBoost: Number(dc.powerMw || 0) >= 250 ? 14 : 6
      });

      const recommendedOverlays = ['dataCenters'];
      if (nearFires.length > 0) recommendedOverlays.push('fires');
      if (nearRegs.length > 0) recommendedOverlays.push('aiRegulations');
      if (nearJam.length > 0) recommendedOverlays.push('gpsJamming');
      if (nearOutages.length > 0) recommendedOverlays.push('outages');

      alerts.push({
        id: `cmp-dc-${dc.id || dc.name}`,
        domainGroup: 'ai_infra',
        title: `${dc.name} — Frontier AI Compute Risk Overlap`,
        severity: scored.severity,
        compositeScore: scored.compositeScore,
        factorScores: scored.factorScores,
        category: nearFires.length > 0 ? 'Disaster' : lead?.sig?.category || 'Economic',
        location: `${dc.city ? `${dc.city}, ` : ''}${dc.country || 'Compute Hub'}`,
        lat: dLat,
        lon: dLon,
        radiusKm: 150,
        layerCount: layers.length,
        layers,
        recommendedOverlays,
        summary: [
          `Compute Campus: ${dc.name}${dc.operator ? ` (${dc.operator})` : ''}${dc.powerMw ? ` · ${Math.round(dc.powerMw)} MW` : ''}`,
          lead ? `Nearby Incident (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]` : '',
          nearFires[0] ? `Thermal Hotspot (${nearFires[0].distKm} km): ${nearFires[0].fire.frp} MW FRP` : '',
          nearRegs.length > 0 ? `Binding/Tracked Statutes Nearby: ${nearRegs[0].r.title}` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.sig?.url || dc.sourceUrl || 'https://epoch.ai/data/ai-data-centers',
        secondaryUrl: 'https://epoch.ai/data/ai-data-centers',
        signalId: lead?.sig?.id || null,
        updatedAt: lead?.sig?.original_post_time || new Date(nowMs).toISOString()
      });
    }
  }

  // RULE 4: Network Outage / Censorship × GNSS Jamming × Conflict/Surveillance
  for (const out of validOutages) {
    const lat = Number(out.lat);
    const lon = Number(out.lon);
    const nearSignals = highSignals
      .map((sig) => ({ sig, distKm: Math.round(haversineKm(lat, lon, Number(sig.lat), Number(sig.lon))) }))
      .filter((x) => x.distKm <= 220 && ['Surveillance', 'Conflict', 'Disaster'].includes(x.sig.category))
      .sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
    const nearJam = activeJamCells
      .map((cell) => ({ cell, distKm: Math.round(haversineKm(lat, lon, Number(cell.lat), Number(cell.lon))) }))
      .filter((x) => x.distKm <= 240);

    const layers = ['Cloudflare / IODA Outage'];
    if (nearSignals.length > 0) layers.push(`${nearSignals[0].sig.category} Signal (${nearSignals.length})`);
    if (nearJam.length > 0) layers.push(`GNSS Jamming (${nearJam[0].cell.degradedPct}%)`);

    if (layers.length >= 2) {
      const lead = nearSignals[0];
      const minDist = Math.min(lead?.distKm ?? 220, nearJam[0]?.distKm ?? 220);
      const scored = scoreConvergence({
        domainCount: layers.length,
        minDistKm: minDist,
        maxRadiusKm: 220,
        newestTimestampMs: lead ? parseTsMs(lead.sig.original_post_time || lead.sig.timestamp) : nowMs,
        maxSeverity: Number(out.score || 0) >= 85 ? 5 : 4,
        extraBoost: Number(out.score || 0) >= 85 ? 12 : 4
      });

      const recommendedOverlays = ['outages', 'censorship'];
      if (nearJam.length > 0) recommendedOverlays.push('gpsJamming');

      alerts.push({
        id: `cmp-infra-${out.id}`,
        domainGroup: 'cyber_comms',
        title: `${out.country || out.title} — Network Blackout & EW Overlap`,
        severity: scored.severity,
        compositeScore: scored.compositeScore,
        factorScores: scored.factorScores,
        category: 'Surveillance',
        location: out.country || 'Network Corridor',
        lat,
        lon,
        radiusKm: 220,
        layerCount: layers.length,
        layers,
        recommendedOverlays,
        summary: [
          `Infra Telemetry: ${out.title} (Severity Score ${Math.round(out.score || 75)})`,
          lead ? `Correlated Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]` : '',
          nearJam[0] ? `GNSS Interference (${nearJam[0].distKm} km): ${nearJam[0].cell.degradedPct}% degraded` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.sig?.url || out.sourceUrl || 'https://radar.cloudflare.com/outage-center',
        secondaryUrl: out.sourceUrl || 'https://ioda.inetintel.cc.gatech.edu/',
        signalId: lead?.sig?.id || null,
        updatedAt: lead?.sig?.original_post_time || new Date(nowMs).toISOString()
      });
    }
  }

  // RULE 5: High-Value Principal (VIP Verified Travel / ICC Warrant / Tech Oligarch) × Security / Policy Signal
  const principals = [
    ...(iccWarrants || []).map((w) => ({ ...w, actorKind: 'ICC Warrant', overlayKey: 'iccWarrants' })),
    ...(vips || []).filter((v) => v.locationMode === 'verified_travel').map((v) => ({ ...v, actorKind: 'VIP Principal', overlayKey: 'vips' })),
    ...(oligarchs || []).filter((o) => o.locationMode === 'verified_travel').map((o) => ({ ...o, actorKind: 'Tech Principal', overlayKey: 'oligarchs' }))
  ];
  for (const actor of principals) {
    const lat = Number(actor.lat);
    const lon = Number(actor.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const nearSignals = highSignals
      .map((sig) => ({ sig, distKm: Math.round(haversineKm(lat, lon, Number(sig.lat), Number(sig.lon))) }))
      .filter((x) => x.distKm <= 125 && (actor.actorKind === 'Tech Principal' ? ['Economic', 'Political', 'Surveillance'].includes(x.sig.category) : ['Conflict', 'Surveillance', 'Political'].includes(x.sig.category)))
      .sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);

    if (nearSignals.length === 0) continue;
    const lead = nearSignals[0];
    const layers = [actor.actorKind, `${lead.sig.category} Signal (${nearSignals.length})`];
    const scored = scoreConvergence({
      domainCount: layers.length,
      minDistKm: lead.distKm,
      maxRadiusKm: 125,
      newestTimestampMs: parseTsMs(lead.sig.original_post_time || lead.sig.timestamp),
      maxSeverity: actor.actorKind === 'ICC Warrant' ? 5 : Number(lead.sig.severity || 3),
      extraBoost: actor.actorKind === 'ICC Warrant' ? 18 : actor.actorKind === 'VIP Principal' ? 10 : 4
    });

    alerts.push({
      id: `cmp-actor-${actor.id}`,
      domainGroup: 'principals_policy',
      title: `${actor.name} (${actor.actorKind}) — Flashpoint Proximity in ${actor.locationName || actor.country}`,
      severity: scored.severity,
      compositeScore: scored.compositeScore,
      factorScores: scored.factorScores,
      category: lead.sig.category || 'Political',
      location: actor.displayLocation || actor.locationName || actor.country || 'Tracked Zone',
      lat,
      lon,
      radiusKm: 125,
      layerCount: layers.length,
      layers,
      recommendedOverlays: [actor.overlayKey],
      summary: [
        `Tracked Principal: ${actor.name} — ${actor.role || actor.warrantStatus || actor.actorKind}`,
        `Nearby Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]`
      ].join('\n'),
      primaryUrl: lead.sig.url || actor.sourceUrl || actor.iccUrl || 'https://app.sovdash.com/',
      secondaryUrl: actor.sourceUrl || actor.iccUrl || null,
      signalId: lead.sig.id || null,
      updatedAt: lead.sig.original_post_time || new Date(nowMs).toISOString()
    });
  }

  // RULE 6: AI Regulation / Landmark Case Law × Frontier Compute × High-Impact Policy Signal
  const legalClusters = new Map();
  for (const c of validCases) {
    const key = `${Math.round(Number(c.lat) * 0.5)},${Math.round(Number(c.lon) * 0.5)}`;
    if (!legalClusters.has(key)) {
      legalClusters.set(key, {
        id: c.id || key,
        jurisdiction: c.jurisdiction || c.region || 'Legal Hub',
        lat: Number(c.lat),
        lon: Number(c.lon),
        cases: [],
        url: c.sourceUrl || c.url || 'https://app.sovdash.com/compare'
      });
    }
    legalClusters.get(key).cases.push(c);
  }
  for (const lc of legalClusters.values()) {
    const nearRegs = validRegs.filter((r) => haversineKm(lc.lat, lc.lon, Number(r.lat), Number(r.lon)) <= 220);
    const nearDcs = validFrontierDcs.filter((dc) => haversineKm(lc.lat, lc.lon, Number(dc.lat), Number(dc.lon)) <= 260);
    const nearPolicy = highSignals.filter((sig) => ['Political', 'Economic', 'Surveillance'].includes(sig.category) && haversineKm(lc.lat, lc.lon, Number(sig.lat), Number(sig.lon)) <= 200);
    const layers = [`AI Case Law (${lc.cases.length})`];
    if (nearRegs.length > 0) layers.push(`AI Statutes (${nearRegs.length})`);
    if (nearDcs.length > 0) layers.push(`Frontier Compute (${nearDcs.length})`);
    if (nearPolicy.length > 0) layers.push(`Policy Signals (${nearPolicy.length})`);

    if (layers.length >= 3) {
      const lead = nearPolicy[0];
      const scored = scoreConvergence({
        domainCount: layers.length,
        minDistKm: 90,
        maxRadiusKm: 220,
        newestTimestampMs: lead ? parseTsMs(lead.original_post_time || lead.timestamp) : nowMs,
        maxSeverity: 3,
        extraBoost: lc.cases.length >= 5 ? 10 : 4
      });
      alerts.push({
        id: `cmp-policy-${lc.id}`,
        domainGroup: 'principals_policy',
        title: `${lc.jurisdiction} — Precedent, Statute & Compute Convergence`,
        severity: scored.severity,
        compositeScore: scored.compositeScore,
        factorScores: scored.factorScores,
        category: 'Political',
        location: lc.jurisdiction,
        lat: lc.lat,
        lon: lc.lon,
        radiusKm: 220,
        layerCount: layers.length,
        layers,
        recommendedOverlays: ['aiCaseLaw', 'aiRegulations', ...(nearDcs.length > 0 ? ['dataCenters'] : [])],
        summary: [
          `Lead Precedent: ${lc.cases[0]?.caseName || lc.jurisdiction}`,
          nearRegs[0] ? `Active Statute: ${nearRegs[0].title} (${nearRegs[0].status || 'Policy'})` : '',
          nearDcs[0] ? `Compute Footprint: ${nearDcs.length} frontier campus(es) in jurisdiction` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.url || lc.url,
        secondaryUrl: 'https://app.sovdash.com/compare',
        signalId: lead?.id || null,
        updatedAt: lead?.original_post_time || new Date(nowMs).toISOString()
      });
    }
  }

  // Deduplicate nearby same-domain clusters & rank by compositeScore descending
  alerts.sort(
    (a, b) =>
      b.compositeScore - a.compositeScore ||
      b.layerCount - a.layerCount ||
      parseTsMs(b.updatedAt) - parseTsMs(a.updatedAt)
  );
  const seenCell = new Set();
  const deduped = [];
  for (const al of alerts) {
    const cell = `${al.domainGroup}:${Math.round(al.lat * 1.5)},${Math.round(al.lon * 1.5)}`;
    if (seenCell.has(cell)) continue;
    seenCell.add(cell);
    deduped.push(al);
  }

  const finalAlerts = deduped.slice(0, 36);
  const domainCounts = { all: finalAlerts.length, kinetic_ew: 0, maritime: 0, ai_infra: 0, cyber_comms: 0, principals_policy: 0 };
  for (const al of finalAlerts) {
    if (domainCounts[al.domainGroup] !== undefined) domainCounts[al.domainGroup] += 1;
  }

  return {
    alerts: finalAlerts,
    domainCounts,
    telemetrySummary: {
      events: recentEvents.length,
      fires: significantFires.length,
      gpsJamCells: activeJamCells.length,
      outages: validOutages.length,
      frontierDataCenters: validFrontierDcs.length,
      warships: validWarships.length,
      principals: (vips?.length || 0) + (oligarchs?.length || 0) + (iccWarrants?.length || 0),
      legalPolicy: validRegs.length + validCases.length,
      militaryBases: bases?.length || 0
    }
  };
}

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

const STRATEGIC_MARITIME_CHOKEPOINTS = [
  { id: 'choke-hormuz', name: 'Strait of Hormuz Naval Corridor', country: 'Iran / Oman', lat: 26.5667, lon: 56.25, radiusKm: 240, assetLabel: '5th Fleet CSG / IRGCN Vessels', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'choke-redsea', name: 'Bab el-Mandeb & Southern Red Sea Corridor', country: 'Yemen / Djibouti', lat: 12.6, lon: 43.3, radiusKm: 260, assetLabel: 'EUNAVFOR Aspides & US/UK Escorts', sourceUrl: 'https://www.ukmto.org/indian-ocean/recent-incidents' },
  { id: 'choke-taiwan', name: 'Taiwan Strait Median Line Corridor', country: 'Taiwan', lat: 24.15, lon: 119.5, radiusKm: 230, assetLabel: 'PLAN & ROCN Surface Groups', sourceUrl: 'https://www.mnd.gov.tw/' },
  { id: 'choke-blacksea', name: 'Black Sea Maritime & Sevastopol Axis', country: 'Ukraine / Russia', lat: 44.6, lon: 33.5, radiusKm: 250, assetLabel: 'Black Sea Fleet / Ukrainian USV Perimeter', sourceUrl: 'https://news.usni.org/category/fleet-tracker' },
  { id: 'choke-scs', name: 'South China Sea / Spratly Reef Perimeter', country: 'South China Sea', lat: 9.8, lon: 114.2, radiusKm: 280, assetLabel: 'CSG Transit & Reef Garrisons', sourceUrl: 'https://amti.csis.org/' }
];

export function computeCompoundAlerts({
  events = [],
  fires = [],
  outages = [],
  vips = [],
  iccWarrants = [],
  bases = GLOBAL_MILITARY_BASES
} = {}) {
  const alerts = [];
  const nowMs = Date.now();
  const recentWindowMs = 14 * 86400000;

  const recentEvents = (events || []).filter((e) => {
    const t = Date.parse(e?.original_post_time || e?.timestamp || 0);
    const lat = Number(e?.lat);
    const lon = Number(e?.lon);
    return Number.isFinite(lat) && Number.isFinite(lon) && (!t || nowMs - t <= recentWindowMs);
  });

  const highSignals = recentEvents.filter((e) =>
    ['Conflict', 'Surveillance', 'Disaster', 'Economic'].includes(String(e.category || '')) && Number(e.severity || 2) >= 2
  );
  const significantFires = (fires || []).filter((f) => Number(f?.frp || 0) >= 35 && Number.isFinite(Number(f.lat)));

  // 1. Military Base + Conflict Signals + Active Thermal/Fire Convergence (<= 165 km)
  for (const base of bases || []) {
    const matchedSignals = [];
    let closestSigKm = Infinity;
    for (const sig of highSignals) {
      if (sig.category !== 'Conflict' && sig.category !== 'Surveillance' && sig.category !== 'Disaster') continue;
      const d = haversineKm(base.lat, base.lon, Number(sig.lat), Number(sig.lon));
      if (d <= 165) {
        matchedSignals.push({ sig, distKm: Math.round(d) });
        if (d < closestSigKm) closestSigKm = d;
      }
    }

    const matchedFires = [];
    for (const fire of significantFires) {
      const d = haversineKm(base.lat, base.lon, Number(fire.lat), Number(fire.lon));
      if (d <= 110) matchedFires.push({ fire, distKm: Math.round(d) });
    }

    const isShifted = base.status && base.status !== 'Active';
    const layerCount = 1 + (matchedSignals.length > 0 ? 1 : 0) + (matchedFires.length > 0 ? 1 : 0);
    if (layerCount >= 2 && (matchedSignals.length > 0 || (isShifted && matchedFires.length > 0))) {
      matchedSignals.sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
      const lead = matchedSignals[0];
      const layers = ['Military Base'];
      if (matchedSignals.length > 0) layers.push(`${matchedSignals[0].sig.category} Signal (${matchedSignals.length})`);
      if (matchedFires.length > 0) layers.push(`FIRMS Thermal (${matchedFires.length})`);

      const severity = (layerCount >= 3 || (isShifted && matchedSignals.length >= 2)) ? 5 : 4;
      const distLabel = Number.isFinite(closestSigKm) ? `${Math.round(closestSigKm)} km` : `${matchedFires[0].distKm} km`;

      alerts.push({
        id: `cmp-base-${base.id}`,
        title: `${base.name} — Multi-Layer ${isShifted ? 'Contested Posture' : 'Proximity'} Convergence`,
        severity,
        category: 'Conflict',
        location: `${base.country} · ${distLabel} radius`,
        lat: base.lat,
        lon: base.lon,
        radiusKm: 165,
        layerCount,
        layers,
        summary: [
          `Military Installation: ${base.name} (${base.branch}${isShifted ? ` · ${base.status}` : ''})`,
          lead ? `Correlated Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]` : '',
          matchedFires.length > 0 ? `Satellite Thermal Hotspot (${matchedFires[0].distKm} km): ${matchedFires[0].fire.frp} MW FRP` : ''
        ].filter(Boolean).join('\n'),
        primaryUrl: lead?.sig?.url || base.sourceUrl || 'https://www.acq.osd.mil/eie/BSI/BEI_Library.html',
        secondaryUrl: base.sourceUrl || 'https://www.iiss.org/publications/the-military-balance',
        signalId: lead?.sig?.id || null,
        updatedAt: lead?.sig?.original_post_time || new Date().toISOString()
      });
    }
  }

  // 2. Strategic Maritime Chokepoint + Active Naval & OSINT Signal Convergence
  for (const cp of STRATEGIC_MARITIME_CHOKEPOINTS) {
    const nearSignals = [];
    for (const sig of highSignals) {
      const d = haversineKm(cp.lat, cp.lon, Number(sig.lat), Number(sig.lon));
      if (d <= cp.radiusKm) nearSignals.push({ sig, distKm: Math.round(d) });
    }
    if (nearSignals.length > 0) {
      nearSignals.sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
      const lead = nearSignals[0];
      alerts.push({
        id: `cmp-${cp.id}`,
        title: `${cp.name} — Chokepoint & Fleet Escalation Overlap`,
        severity: nearSignals.length >= 3 || Number(lead.sig.severity || 2) >= 4 ? 5 : 4,
        category: 'Conflict',
        location: cp.country,
        lat: cp.lat,
        lon: cp.lon,
        radiusKm: cp.radiusKm,
        layerCount: 2,
        layers: ['Naval Chokepoint', `Live OSINT (${nearSignals.length})`],
        summary: [
          `Maritime Corridor: ${cp.name} (${cp.assetLabel})`,
          `Correlated Flashpoint (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]`
        ].join('\n'),
        primaryUrl: lead.sig.url || cp.sourceUrl,
        secondaryUrl: cp.sourceUrl,
        signalId: lead.sig.id || null,
        updatedAt: lead.sig.original_post_time || new Date().toISOString()
      });
    }
  }

  // 3. High-Value Actor (VIP / ICC Warrant) + Local Security / Conflict Convergence (<= 115 km)
  const actors = [
    ...(iccWarrants || []).map((w) => ({ ...w, actorKind: 'ICC Warrant' })),
    ...(vips || []).filter((v) => v.locationMode === 'verified_travel').map((v) => ({ ...v, actorKind: 'VIP Principal' }))
  ];
  for (const actor of actors) {
    const lat = Number(actor.lat);
    const lon = Number(actor.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const near = [];
    for (const sig of highSignals) {
      if (sig.category !== 'Conflict' && sig.category !== 'Surveillance') continue;
      const d = haversineKm(lat, lon, Number(sig.lat), Number(sig.lon));
      if (d <= 115) near.push({ sig, distKm: Math.round(d) });
    }
    if (near.length > 0) {
      near.sort((a, b) => Number(b.sig.severity || 2) - Number(a.sig.severity || 2) || a.distKm - b.distKm);
      const lead = near[0];
      alerts.push({
        id: `cmp-actor-${actor.id}`,
        title: `${actor.name} (${actor.actorKind}) — Proximity Alert in ${actor.locationName || actor.country}`,
        severity: actor.actorKind === 'ICC Warrant' ? 5 : 4,
        category: lead.sig.category || 'Conflict',
        location: actor.locationName || actor.country || 'Tracked Zone',
        lat,
        lon,
        radiusKm: 115,
        layerCount: 2,
        layers: [actor.actorKind, `${lead.sig.category} Signal (${near.length})`],
        summary: [
          `Tracked Principal: ${actor.name} — ${actor.role || actor.warrantStatus || actor.actorKind}`,
          `Nearby Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]`
        ].join('\n'),
        primaryUrl: lead.sig.url || actor.sourceUrl || actor.iccUrl || 'https://app.sovdash.com/',
        secondaryUrl: actor.sourceUrl || actor.iccUrl || null,
        signalId: lead.sig.id || null,
        updatedAt: lead.sig.original_post_time || new Date().toISOString()
      });
    }
  }

  // 4. Outages / Infra Disruption + Cyber/Economic Signal Convergence (<= 180 km)
  for (const out of outages || []) {
    const lat = Number(out.lat);
    const lon = Number(out.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const near = [];
    for (const sig of highSignals) {
      if (sig.category !== 'Surveillance' && sig.category !== 'Conflict' && sig.category !== 'Disaster') continue;
      const d = haversineKm(lat, lon, Number(sig.lat), Number(sig.lon));
      if (d <= 180) near.push({ sig, distKm: Math.round(d) });
    }
    if (near.length > 0) {
      const lead = near[0];
      alerts.push({
        id: `cmp-infra-${out.id}`,
        title: `${out.country || out.title} — Network Disruption & Incident Overlap`,
        severity: Number(out.score || 0) >= 85 ? 5 : 4,
        category: 'Surveillance',
        location: out.country || 'Network Corridor',
        lat,
        lon,
        radiusKm: 180,
        layerCount: 2,
        layers: ['Cloudflare / IODA Outage', `${lead.sig.category} Signal (${near.length})`],
        summary: [
          `Infra Telemetry: ${out.title} (Score ${Math.round(out.score || 70)})`,
          `Correlated Signal (${lead.distKm} km): ${lead.sig.title} [${lead.sig.source}]`
        ].join('\n'),
        primaryUrl: lead.sig.url || out.sourceUrl || 'https://radar.cloudflare.com/outage-center',
        secondaryUrl: out.sourceUrl || null,
        signalId: lead.sig.id || null,
        updatedAt: lead.sig.original_post_time || new Date().toISOString()
      });
    }
  }

  // Deduplicate nearby identical clusters & rank highest severity + layer convergence first
  const seenLoc = new Set();
  const deduped = [];
  alerts.sort((a, b) => b.severity - a.severity || b.layerCount - a.layerCount || Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0));
  for (const al of alerts) {
    const cell = `${Math.round(al.lat * 2)},${Math.round(al.lon * 2)},${al.id.slice(0, 8)}`;
    if (seenLoc.has(cell)) continue;
    seenLoc.add(cell);
    deduped.push(al);
  }
  return deduped.slice(0, 24);
}

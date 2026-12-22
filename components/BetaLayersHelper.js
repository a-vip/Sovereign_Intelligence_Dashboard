'use client';

/**
 * Shared canvas icon generators, portrait image loaders, projection drawing helpers,
 * and detail-window payload builders for Beta Overlays across Cesium 3D HD,
 * Interactive Canvas Vector 3D, and Equal Earth 2D.
 */

const betaSpriteCache = {};
const vipAvatarImageCache = {};
const avatarLoadQueue = [];
let activeAvatarLoads = 0;
const MAX_CONCURRENT_AVATAR_LOADS = 6;

function processAvatarQueue() {
  while (activeAvatarLoads < MAX_CONCURRENT_AVATAR_LOADS && avatarLoadQueue.length > 0) {
    const task = avatarLoadQueue.shift();
    if (!task) continue;
    activeAvatarLoads += 1;
    task(() => {
      activeAvatarLoads = Math.max(0, activeAvatarLoads - 1);
      processAvatarQueue();
    });
  }
}

export function getVipAvatarImage(avatarUrl, onLoad) {
  if (typeof window === 'undefined' || !avatarUrl) return null;
  let rec = vipAvatarImageCache[avatarUrl];
  if (!rec) {
    rec = { img: new Image(), loaded: false, error: false, retries: 0, callbacks: new Set() };
    if (onLoad) rec.callbacks.add(onLoad);
    vipAvatarImageCache[avatarUrl] = rec;

    const startAttempt = (done) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let finished = false;
      const finish = () => {
        if (!finished) {
          finished = true;
          done();
        }
      };
      img.onload = () => {
        rec.img = img;
        rec.loaded = true;
        rec.callbacks.forEach((cb) => {
          try { cb(rec.img); } catch {}
        });
        rec.callbacks.clear();
        finish();
      };
      img.onerror = () => {
        finish();
        if (rec.retries < 2) {
          rec.retries += 1;
          const delayMs = rec.retries === 1 ? 1200 : 3000;
          setTimeout(() => {
            avatarLoadQueue.push(startAttempt);
            processAvatarQueue();
          }, delayMs);
        } else {
          rec.error = true;
          rec.callbacks.clear();
        }
      };
      const sep = avatarUrl.includes('?') ? '&' : '?';
      img.src = rec.retries > 0 ? `${avatarUrl}${sep}_r=${rec.retries}` : avatarUrl;
    };

    avatarLoadQueue.push(startAttempt);
    processAvatarQueue();
    return null;
  }
  if (rec.loaded) return rec.img;
  if (!rec.error && onLoad) rec.callbacks.add(onLoad);
  return null;
}

export function drawCircularPortrait(ctx, cx, cy, r, img, initials = 'VP', borderColor = '#f59e0b') {
  ctx.save();
  // Soft outer glow/backdrop
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.save();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    // Center-crop square from portrait upper-center (keeps face well framed)
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = Math.max(0, (ih - side) * 0.22);
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${Math.max(8, Math.round(r * 0.82))}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(initials || 'VP').slice(0, 2).toUpperCase(), cx, cy + 0.5);
  }
  ctx.restore();

  // Crisp gold border ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.restore();
}

export function createVipAvatarBillboardCanvas(vip, onReady, borderColor = '#f59e0b') {
  if (typeof document === 'undefined') return null;
  const img = vip?.avatarUrl
    ? getVipAvatarImage(vip.avatarUrl, (loadedImg) => {
        if (onReady) {
          onReady(renderVipCanvas(loadedImg, vip?.initials, borderColor));
        }
      })
    : null;
  return renderVipCanvas(img, vip?.initials, borderColor);
}

function renderVipCanvas(img, initials = 'VP', borderColor = '#f59e0b') {
  const size = 34;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawCircularPortrait(ctx, size / 2, size / 2, 13.5, img, initials, borderColor);
  return canvas;
}

export function drawShipSilhouette(ctx, color = '#38bdf8', vesselCategory = 'cargo', scale = 1.0, isCarrier = false) {
  ctx.save();
  ctx.scale(scale, scale);

  // Clean, compact minimal top-down boat hull silhouette (color-coded by category)
  ctx.beginPath();
  ctx.moveTo(0, -7.2);                    // Pointed bow
  ctx.lineTo(isCarrier ? 3.2 : 2.5, -2.4); // Fore hull
  ctx.lineTo(isCarrier ? 3.2 : 2.5, 4.2);  // Mid hull
  ctx.lineTo(isCarrier ? 2.2 : 1.7, 6.2);  // Stern quarter
  ctx.lineTo(isCarrier ? -2.2 : -1.7, 6.2); // Transom stern
  ctx.lineTo(isCarrier ? -3.2 : -2.5, 4.2);
  ctx.lineTo(isCarrier ? -3.2 : -2.5, -2.4);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = vesselCategory === 'warship' ? 1.05 : 0.9;
  ctx.strokeStyle = vesselCategory === 'warship' ? '#ffffff' : '#020617';
  ctx.stroke();

  if (isCarrier) {
    // Minimal clean centerline stripe so carriers stand out subtly from escorts
    ctx.beginPath();
    ctx.moveTo(0, 4.5);
    ctx.lineTo(0, -4.8);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dead-reckons live aircraft position along heading from speedKt so planes
 * move smoothly on canvas/Cesium between 45s live ADS-B polls.
 */
export function propagateAircraftPosition(ac, nowMs = Date.now()) {
  const lat = Number(ac?.lat);
  const lon = Number(ac?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { lat: 0, lon: 0 };
  const refMs = Number(ac?.updatedAtMs || (ac?.updatedAt ? Date.parse(ac.updatedAt) : 0));
  const speedKt = Number(ac?.speedKt);
  const heading = Number(ac?.heading);
  if (!refMs || !Number.isFinite(speedKt) || speedKt < 40 || !Number.isFinite(heading)) {
    return { lat, lon };
  }
  const dtSec = Math.max(0, Math.min(180, (nowMs - refMs) / 1000));
  if (dtSec < 0.4) return { lat, lon };
  const distM = speedKt * 0.514444 * dtSec;
  const rad = (heading * Math.PI) / 180;
  const dLat = (Math.cos(rad) * distM) / 111111;
  const cosLat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
  const dLon = (Math.sin(rad) * distM) / (111111 * cosLat);
  return {
    lat: Math.max(-85, Math.min(85, lat + dLat)),
    lon: ((lon + dLon + 540) % 360) - 180
  };
}

function resolvePortraitCollisions(nodes, minDistPx = 28) {
  const n = nodes.length;
  if (n === 0) return [];
  const visited = new Array(n).fill(false);
  const resolved = new Array(n);

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const comp = [];
    const queue = [i];
    visited[i] = true;
    while (queue.length > 0) {
      const cur = queue.shift();
      comp.push(nodes[cur]);
      for (let j = 0; j < n; j++) {
        if (visited[j]) continue;
        const dx = nodes[cur].trueX - nodes[j].trueX;
        const dy = nodes[cur].trueY - nodes[j].trueY;
        if (dx * dx + dy * dy < minDistPx * minDistPx) {
          visited[j] = true;
          queue.push(j);
        }
      }
    }

    if (comp.length === 1) {
      const item = comp[0];
      resolved[nodes.indexOf(item)] = { ...item, drawX: item.trueX, drawY: item.trueY, displaced: false };
      continue;
    }

    comp.sort((a, b) => String(a.item.id || a.item.name).localeCompare(String(b.item.id || b.item.name)));
    let cx = 0;
    let cy = 0;
    for (const c of comp) {
      cx += c.trueX;
      cy += c.trueY;
    }
    cx /= comp.length;
    cy /= comp.length;

    const innerCap = comp.length > 9 ? 7 : comp.length;
    const innerRingR = Math.max(22, (innerCap * 26) / (2 * Math.PI));
    const outerRingR = innerRingR + 28;

    comp.forEach((node, idx) => {
      const isOuter = idx >= innerCap;
      const ringCount = isOuter ? comp.length - innerCap : innerCap;
      const ringIdx = isOuter ? idx - innerCap : idx;
      const r = isOuter ? outerRingR : innerRingR;
      const angle = (ringIdx / Math.max(1, ringCount)) * Math.PI * 2 - Math.PI / 2;
      const origIdx = nodes.indexOf(node);
      resolved[origIdx] = {
        ...node,
        drawX: cx + Math.cos(angle) * r,
        drawY: cy + Math.sin(angle) * r,
        displaced: true
      };
    });
  }
  return resolved.filter(Boolean);
}

export function drawPlaneSilhouette(ctx, color = '#22d3ee', scale = 1.0) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.beginPath();
  // Top-down fixed-wing airplane silhouette pointing North (0 deg)
  ctx.moveTo(0, -10.5);       // Nose
  ctx.lineTo(1.7, -6.2);      // Forward fuselage
  ctx.lineTo(2.1, -2.6);      // Wing root front
  ctx.lineTo(10.0, 2.2);      // Starboard wingtip lead
  ctx.lineTo(10.0, 4.3);      // Starboard wingtip trail
  ctx.lineTo(2.0, 1.5);       // Starboard wing root trail
  ctx.lineTo(1.5, 6.2);       // Aft fuselage
  ctx.lineTo(4.6, 8.8);       // Starboard horizontal stabilizer
  ctx.lineTo(4.6, 10.3);
  ctx.lineTo(0.8, 9.0);
  ctx.lineTo(0, 10.4);        // Tail cone
  ctx.lineTo(-0.8, 9.0);
  ctx.lineTo(-4.6, 10.3);     // Port horizontal stabilizer
  ctx.lineTo(-4.6, 8.8);
  ctx.lineTo(-1.5, 6.2);
  ctx.lineTo(-2.0, 1.5);      // Port wing root trail
  ctx.lineTo(-10.0, 4.3);     // Port wingtip trail
  ctx.lineTo(-10.0, 2.2);     // Port wingtip lead
  ctx.lineTo(-2.1, -2.6);
  ctx.lineTo(-1.7, -6.2);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#020617';
  ctx.stroke();
  ctx.restore();
}

export function drawMilitaryBaseShape(ctx, color = '#ef4444', scale = 1.0) {
  ctx.save();
  ctx.scale(scale, scale);
  // Crisp tactical military base shield/pentagon marker
  ctx.beginPath();
  ctx.moveTo(0, -7.8);
  ctx.lineTo(6.6, -2.8);
  ctx.lineTo(4.4, 6.2);
  ctx.lineTo(-4.4, 6.2);
  ctx.lineTo(-6.6, -2.8);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Inner bright crosshair dot
  ctx.beginPath();
  ctx.arc(0, 0.2, 2.0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

export function createBetaBillboardCanvas(kind, color = '#00f0ff', headingDeg = 0, extra = {}) {
  if (typeof document === 'undefined') return null;
  const isShip = kind === 'ship' || kind === 'ais_ship';
  const roundedHeading = (kind === 'aircraft' || isShip) ? Math.round((Number(headingDeg) || 0) / 15) * 15 : 0;
  const isVipAc = Boolean(extra?.isVipAircraft);
  const vesselCategory = extra?.vesselCategory || (kind === 'ship' ? 'warship' : 'cargo');
  const isCarrier = Boolean(extra?.isCarrier);
  const cacheKey = `${kind}-${color}-${roundedHeading}-${isVipAc ? 'vip' : 'std'}-${isShip ? `${vesselCategory}-${isCarrier ? 'cv' : 'st'}` : ''}`;
  if (betaSpriteCache[cacheKey]) return betaSpriteCache[cacheKey];

  const size = kind === 'wingbits_gps' ? 38 : isVipAc ? 38 : isShip ? (isCarrier ? 26 : 22) : kind === 'military_base' ? 24 : 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  if (kind === 'vip' || kind === 'oligarch' || kind === 'icc_warrant') {
    drawCircularPortrait(ctx, cx, cy, 12.5, null, kind === 'oligarch' ? 'TO' : kind === 'icc_warrant' ? 'IC' : 'VP', color || '#f59e0b');
  } else if (kind === 'military_base') {
    ctx.translate(cx, cy);
    drawMilitaryBaseShape(ctx, color || '#ef4444', 1.0);
  } else if (kind === 'aircraft') {
    if (isVipAc) {
      ctx.beginPath();
      ctx.arc(cx, cy, 15.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
      ctx.stroke();
    }
    ctx.translate(cx, cy);
    ctx.rotate(((roundedHeading || 0) * Math.PI) / 180);
    drawPlaneSilhouette(ctx, color, isVipAc ? 1.38 : 1.05);
  } else if (isShip) {
    ctx.translate(cx, cy);
    ctx.rotate(((roundedHeading || 0) * Math.PI) / 180);
    drawShipSilhouette(ctx, color || '#38bdf8', vesselCategory, isCarrier ? 1.0 : vesselCategory === 'warship' ? 0.88 : 0.78, isCarrier);
  } else if (kind === 'fire') {
    ctx.beginPath();
    ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.30)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
  } else if (kind === 'outage') {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#f43f5e';
    ctx.stroke();
    ctx.font = '12px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', cx, cy + 0.5);
  } else if (kind === 'wingbits_gps') {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fill();
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  }
  ctx.restore();

  betaSpriteCache[cacheKey] = canvas;
  return canvas;
}

export function isMilitaryOrVipAircraft(ac) {
  const st = String(ac?.subtype || '').toLowerCase();
  return st === 'vip_gov' || st === 'military' || st === 'recon_isr';
}

export function buildBetaEventPayload(kind, item) {
  if (!item) return null;
  if (kind === 'vip' || kind === 'oligarch' || kind === 'icc_warrant') {
    const isOligarch = kind === 'oligarch';
    const isIcc = kind === 'icc_warrant';
    const primarySource = isIcc
      ? (item.sourceName || 'International Criminal Court (icc-cpi.int)')
      : (item.sourceName || item.source || 'Verified Tier-1 News Monitor');
    const resolvedUrl = isIcc
      ? (item.sourceUrl || item.iccUrl || 'https://www.icc-cpi.int/cases')
      : (item.sourceUrl || `https://news.google.com/search?q=${encodeURIComponent(item.name || '')}`);

    if (isIcc) {
      const iccRows = [
        { label: 'Subject / Role', value: `${item.name || 'Subject'}${item.role ? ` · ${item.role}` : ''}` },
        { label: 'Case / Date', value: `${item.caseNumber || 'ICC'}${item.warrantDate ? ` (${item.warrantDate})` : ''}` },
        item.situation ? { label: 'ICC Situation', value: item.situation } : null,
        item.charges ? { label: 'Alleged Charges', value: item.charges } : null,
        { label: 'Last Known Location', value: item.locationName || item.country || 'International' }
      ].filter(Boolean);

      return {
        id: item.id,
        title: item.name || 'ICC Subject',
        isPeopleProfile: true,
        peopleKind: 'icc_warrant',
        personRole: item.role || '',
        warrantStatusLine: item.warrantStatus || 'Active Arrest Warrant Issued',
        countryCode: item.countryCode || null,
        countryName: item.country || '',
        category: 'Conflict',
        severity: 5,
        location: item.locationName || item.country || 'International',
        lat: item.lat,
        lon: item.lon,
        avatarUrl: item.avatarUrl || null,
        vipName: item.name,
        vipRole: item.role,
        source: primarySource,
        url: resolvedUrl,
        timestamp: item.verifiedAt || item.updatedAt || new Date().toISOString(),
        isBetaOverlay: true,
        details: {
          domainPillar: `ICC Arrest Warrant · ${item.caseNumber || 'Rome Statute'}`,
          source: primarySource,
          structuredRows: iccRows,
          summary: iccRows.map((r) => `${r.label}: ${r.value}`).join('\n')
        }
      };
    }

    const displayLocation = item.displayLocation || item.locationName || item.country || 'Global';
    const lastSeenText = item.lastSeenText || 'Unable to determine current location.';
    const nextScheduledText = item.nextScheduledText || null;
    const sourceType = item.sourceType || 'Default';
    const confirmedAgo = item.confirmedAgo || null;
    const evidenceSummary = item.evidenceSummary || 'No recent public confirmation';
    const confidence = item.confidence || (sourceType === 'Default' ? 'Low' : 'Medium');
    const updatedAgo = item.updatedAgo || 'recently';

    const summaryFallback = [
      lastSeenText,
      nextScheduledText,
      sourceType === 'Default' ? 'Default' : `${sourceType} · Confirmed ${confirmedAgo || 'recently'}`,
      evidenceSummary,
      `${confidence} confidence · Updated ${updatedAgo}`
    ].filter(Boolean).join('\n');

    return {
      id: item.id,
      title: item.name || 'Principal',
      isPeopleProfile: true,
      peopleKind: kind,
      personRole: item.role || '',
      company: item.company || null,
      companyDomain: item.companyDomain || null,
      countryCode: item.countryCode || null,
      countryName: item.country || '',
      category: isOligarch ? 'Economic' : 'Political',
      severity: isOligarch ? 3 : item.locationMode === 'verified_travel' ? 3 : 2,
      location: displayLocation,
      lat: item.lat,
      lon: item.lon,
      avatarUrl: item.avatarUrl || null,
      vipName: item.name,
      vipRole: item.role,
      source: primarySource,
      url: resolvedUrl,
      timestamp: item.confirmedAt || item.verifiedAt || item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: isOligarch ? 'Beta: Tech & AI Power Brokers' : 'Beta: World Leaders / VIPs',
        source: primarySource,
        peopleIntel: {
          displayLocation,
          venueName: item.venueName || null,
          lastSeenText,
          nextScheduledText,
          sourceType,
          confirmedAt: item.confirmedAt || null,
          confirmedAgo,
          evidenceSummary,
          confidence,
          verifiedAt: item.verifiedAt || item.updatedAt || new Date().toISOString(),
          updatedAgo
        },
        summary: summaryFallback
      }
    };
  }
  if (kind === 'aircraft') {
    const acName = item.specificAircraftName || item.aircraftType || 'ADS-B Aircraft';
    const telemetryLine = [
      item.altFt != null ? `Alt ${Number(item.altFt).toLocaleString()} ft` : null,
      item.speedKt != null ? `Speed ${item.speedKt} kt` : null,
      `Heading ${item.heading ?? 0}°`
    ].filter(Boolean).join(' · ');
    const acSourceUrl =
      item.sourceUrl ||
      (item.hex ? `https://globe.adsb.lol/?icao=${encodeURIComponent(String(item.hex).toLowerCase())}` : 'https://globe.adsb.lol/');
    const structuredRows = [
      { label: 'Aircraft', value: `${acName}${item.aircraftType ? ` (${item.aircraftType})` : ''}` },
      item.operatorUnit ? { label: 'Operator / Wing', value: item.operatorUnit } : null,
      item.vipNote ? { label: 'Mission Profile', value: item.vipNote, accent: '#fbbf24' } : null,
      { label: 'ICAO Hex / Tail', value: `${item.hex || 'N/A'}${item.registration ? ` · ${item.registration}` : ''}` },
      item.route ? { label: 'Flight Route', value: item.route } : null,
      { label: 'Flight Telemetry', value: telemetryLine }
    ].filter(Boolean);

    return {
      id: item.id,
      title: `✈️ ${item.callsign} · ${acName}`,
      category: 'Surveillance',
      severity: item.subtype === 'vip_gov' || item.subtype === 'recon_isr' ? 3 : 2,
      location: item.originCountry || item.countryName || `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      countryCode: item.countryCode || null,
      countryFlag: item.countryFlag || null,
      countryName: item.countryName || item.originCountry || '',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'ADS-B Live Telemetry',
      url: acSourceUrl,
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: item.operatorUnit ? `Beta Aircraft · ${item.operatorUnit}` : 'Beta: Global Aircraft Telemetry',
        source: item.source || 'ADS-B Feed',
        structuredRows,
        summary: structuredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
      }
    };
  }
  if (kind === 'ship') {
    const isWarship = item.vesselCategory === 'warship';
    const shipSourceUrl =
      item.sourceUrl ||
      item.url ||
      (item.mmsi ? `https://www.vesselfinder.com/vessels/details/${encodeURIComponent(item.mmsi)}` : 'https://news.usni.org/category/fleet-tracker');
    const cleanShipSummary = item.summary
      ? String(item.summary).replace(/[\u{1F1E6}-\u{1F1FF}]{2}\s*/gu, '').trim()
      : '';

    const structuredRows = [
      { label: 'Vessel / Unit', value: item.name || 'Maritime Vessel' },
      { label: 'Class / Category', value: item.vesselClass || item.categoryLabel || (isWarship ? 'Naval Warship' : 'Merchant Vessel') },
      item.theater ? { label: 'Fleet / Theater', value: item.theater } : null,
      item.mmsi ? { label: 'MMSI / IMO', value: `${item.mmsi}${item.imo ? ` · IMO ${item.imo}` : ''}` } : null,
      { label: 'Position · Speed · Heading', value: `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°${item.speedKt != null ? ` · ${item.speedKt} kt` : ''} · ${item.heading ?? 0}°` },
      item.destination ? { label: 'AIS Destination', value: item.destination } : null,
      item.provenance ? { label: 'Verification', value: item.provenance } : null,
      cleanShipSummary ? { label: 'Operational Context', value: cleanShipSummary } : null
    ].filter(Boolean);

    return {
      id: item.id,
      title: `${isWarship ? '⚓' : '🚢'} ${item.name}`,
      category: isWarship ? 'Conflict' : 'Economic',
      severity: isWarship ? 3 : 2,
      location: item.countryName ? `${item.countryName}${item.theater ? ` · ${item.theater}` : ''}` : (item.theater || `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`),
      countryCode: item.countryCode || null,
      countryFlag: item.countryFlag || null,
      countryName: item.countryName || '',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'Naval & AIS Tracker',
      url: shipSourceUrl,
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: item.categoryLabel || (isWarship ? 'Beta: Military Warship' : 'Beta: Live Maritime Vessel'),
        source: item.source || 'Naval & AIS Feed',
        structuredRows,
        summary: structuredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
      }
    };
  }
  if (kind === 'fire') {
    const fireUrl =
      item.sourceUrl ||
      `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${Number(item.lon).toFixed(2)},${Number(item.lat).toFixed(2)},10z`;
    const structuredRows = [
      { label: 'Thermal Event', value: item.title || 'Active Thermal Anomaly' },
      { label: 'Fire Radiative Power', value: item.frp ? `${item.frp} MW (FRP)` : 'Active Thermal Detection', accent: '#f97316' },
      item.confidence != null ? { label: 'Detection Confidence', value: `${item.confidence}%` } : null,
      { label: 'Sensor / Satellite', value: item.satellite || 'VIIRS / MODIS' },
      { label: 'Detection Date', value: String(item.date || new Date().toISOString()).slice(0, 10) },
      { label: 'Coordinates', value: `${Number(item.lat).toFixed(3)}°, ${Number(item.lon).toFixed(3)}°` }
    ].filter(Boolean);

    return {
      id: item.id,
      title: `🔥 ${item.title || 'Active Thermal Anomaly'}`,
      category: 'Disaster',
      severity: item.frp >= 80 ? 4 : 3,
      location: `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'NASA FIRMS MODIS C6.1',
      url: fireUrl,
      timestamp: item.date || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: NASA FIRMS Worldwide Fires',
        source: item.source || 'NASA FIRMS',
        structuredRows,
        summary: structuredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
      }
    };
  }
  if (kind === 'outage') {
    const structuredRows = [
      { label: 'Network Event', value: item.title || 'Internet Routing Disruption' },
      { label: 'Region / Country', value: item.country || 'Network Corridor' },
      item.score ? { label: 'Disruption Score', value: `${Math.round(item.score)}`, accent: '#f43f5e' } : null,
      { label: 'Coordinates', value: `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°` }
    ].filter(Boolean);

    return {
      id: item.id,
      title: `⚡ ${item.title || 'Internet Routing Disruption'}`,
      category: 'Surveillance',
      severity: 4,
      location: item.country || 'Network Corridor',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'Cloudflare Radar / IODA',
      url: item.sourceUrl || 'https://radar.cloudflare.com/outage-center',
      timestamp: item.date || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: Cloudflare Radar Outages',
        source: item.source || 'Cloudflare Radar / IODA',
        structuredRows,
        summary: structuredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
      }
    };
  }
  if (kind === 'military_base') {
    const opStatus = item.status || 'Active';
    const isShifted = opStatus !== 'Active';
    const structuredRows = [
      { label: 'Installation', value: item.name },
      { label: 'Branch / Type', value: item.branch || 'Military Base' },
      { label: 'Operational Status', value: opStatus, accent: isShifted ? '#f59e0b' : '#10b981' },
      { label: 'Host Nation', value: item.country || 'International' },
      { label: 'Operating Force', value: item.operatorCountry || item.country || 'National Forces' },
      { label: 'Coordinates', value: `${Number(item.lat).toFixed(4)}°, ${Number(item.lon).toFixed(4)}°` },
      item.notes ? { label: 'Strategic Notes', value: item.notes } : null
    ].filter(Boolean);

    return {
      id: item.id,
      title: `🛡️ ${item.name}`,
      category: 'Conflict',
      severity: item.branch === 'Joint / Strategic' || item.branch === 'Space / ISR' ? 4 : 3,
      location: item.operatorCountry && item.operatorCountry !== item.country
        ? `${item.country} (${item.operatorCountry})`
        : item.country || 'Global',
      countryCode: item.operatorCode || item.countryCode || null,
      countryName: item.operatorCountry || item.country || '',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'Authoritative Defense Registry',
      url: item.sourceUrl || 'https://www.acq.osd.mil/eie/BSI/BEI_Library.html',
      timestamp: new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: `Global Military Bases · ${item.branch || 'Defense Installation'}`,
        source: item.source || 'DoD / MoD / NATO / CSIS / IISS',
        structuredRows,
        summary: structuredRows.map((r) => `${r.label}: ${r.value}`).join('\n')
      }
    };
  }
  return {
    id: `wb-gps-${item.id || item.hex || item.lat}`,
    title: `📡 GNSS Interference: ${item.region || item.source || 'Airspace Corridor'}`,
    category: 'Conflict',
    severity: item.category === 'high' ? 4 : 3,
    location: item.region || `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
    lat: item.lat,
    lon: item.lon,
    source: 'Wingbits / ADS-B GNSS Interference',
    url: item.url || 'https://gpsjam.org/',
    timestamp: item.date || new Date().toISOString(),
    isBetaOverlay: true,
    details: {
      domainPillar: 'Beta: Wingbits GPS Interference',
      source: 'Wingbits / GPSJam ADS-B GNSS',
      summary: `H3 Interference Cell (${item.category || 'elevated'}): ${item.degradedPct || 0}% degraded aircraft navigation (${item.badAircraft || 0} of ${item.totalAircraft || 0} ADS-B tracks).`
    }
  };
}

/**
 * Draw all active Beta Overlays onto a 2D canvas context using an arbitrary lon/lat projector
 * shared between InteractiveCanvasGlobe3D and EqualEarthMap2D.
 */
export function drawCanvasBetaLayers({
  ctx,
  betaLayers,
  projectPoint, // (lon, lat) => [sx, sy, visibleBoolean]
  hitPoints = [],
  zoom = 1,
  onAssetLoad = null
}) {
  if (!ctx || !betaLayers || typeof projectPoint !== 'function') return;
  const en = betaLayers.enabled || {};

  // 1. Wingbits GPS Interference (rings)
  if (en.wingbitsGps && Array.isArray(betaLayers.wingbitsGps)) {
    for (const cell of betaLayers.wingbitsGps.slice(0, 120)) {
      const [sx, sy, vis] = projectPoint(Number(cell.lon), Number(cell.lat));
      if (!vis) continue;
      const r = Math.min(18, Math.max(7, (7 + (Number(cell.intensity) || 0.4) * 6) * Math.min(1.6, Math.sqrt(zoom))));
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = cell.category === 'high' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(249, 115, 22, 0.18)';
      ctx.fill();
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = cell.category === 'high' ? '#ef4444' : '#f97316';
      ctx.stroke();
      ctx.restore();

      hitPoints.push({
        x: sx,
        y: sy,
        r: Math.max(9, r),
        priority: 9,
        tooltipType: 'gps',
        title: `📡 Wingbits GNSS Interference: ${cell.region || 'Zone'}`,
        getDetails: () => ({
          Degradation: `${cell.degradedPct || 0}%`,
          Affected: `${cell.badAircraft || 0} / ${cell.totalAircraft || 0} aircraft`
        }),
        getPayload: () => buildBetaEventPayload('wingbits_gps', cell)
      });
    }
  }

  // 1B. Authoritative Global Military Bases (cached offscreen sprites)
  if (en.militaryBases && Array.isArray(betaLayers.militaryBases)) {
    const baseSize = zoom >= 2.2 ? 22 : 19;
    const baseHalf = baseSize / 2;
    for (const base of betaLayers.militaryBases) {
      const [sx, sy, vis] = projectPoint(Number(base.lon), Number(base.lat));
      if (!vis) continue;
      const sprite = createBetaBillboardCanvas('military_base', base.color || '#ef4444');
      if (sprite) {
        ctx.drawImage(sprite, sx - baseHalf, sy - baseHalf, baseSize, baseSize);
      } else {
        ctx.save();
        ctx.translate(sx, sy);
        drawMilitaryBaseShape(ctx, base.color || '#ef4444', zoom >= 2.2 ? 1.0 : 0.85);
        ctx.restore();
      }

      hitPoints.push({
        x: sx,
        y: sy,
        r: 9,
        priority: 12,
        tooltipType: 'generic',
        title: `🛡️ ${base.name}`,
        getDetails: () => ({
          Branch: base.branch || 'Military Base',
          Status: base.status || 'Active',
          Host: base.country || 'International',
          Operator: base.operatorCountry || base.country || 'National Forces'
        }),
        getPayload: () => buildBetaEventPayload('military_base', base)
      });
    }
  }

  // 2. NASA FIRMS Worldwide Active Fires (cached offscreen sprite + low-zoom clustering)
  if (en.fires && Array.isArray(betaLayers.fires)) {
    const fireSprite = createBetaBillboardCanvas('fire', '#f97316');
    const fireSize = 18;
    const fireHalf = fireSize / 2;
    const useFireCluster = zoom < 1.75 && betaLayers.fires.length > 130;

    if (useFireCluster) {
      const cellPx = 22;
      const buckets = new Map();
      for (const f of betaLayers.fires) {
        const [sx, sy, vis] = projectPoint(Number(f.lon), Number(f.lat));
        if (!vis) continue;
        const key = `${Math.floor(sx / cellPx)},${Math.floor(sy / cellPx)}`;
        let b = buckets.get(key);
        if (!b) {
          b = { count: 0, sumX: 0, sumY: 0, maxFrp: 0, lead: f };
          buckets.set(key, b);
        }
        b.count += 1;
        b.sumX += sx;
        b.sumY += sy;
        const frp = Number(f.frp || 0);
        if (frp >= b.maxFrp) {
          b.maxFrp = frp;
          b.lead = f;
        }
      }
      for (const b of buckets.values()) {
        const cx = b.sumX / b.count;
        const cy = b.sumY / b.count;
        if (b.count < 2) {
          if (fireSprite) ctx.drawImage(fireSprite, cx - fireHalf, cy - fireHalf, fireSize, fireSize);
          hitPoints.push({
            x: cx,
            y: cy,
            r: 8.5,
            priority: 12,
            tooltipType: 'generic',
            title: `🔥 ${b.lead.title || 'Active Fire'}`,
            getDetails: () => ({
              Date: String(b.lead.date || '').slice(0, 10) || 'Recent',
              ...(b.lead.frp ? { 'Radiative Power': `${b.lead.frp} MW` } : {})
            }),
            getPayload: () => buildBetaEventPayload('fire', b.lead)
          });
        } else {
          const r = Math.min(13, 8 + Math.log2(b.count) * 1.4);
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(249, 115, 22, 0.88)';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#fff7ed';
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.font = '800 9px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.count), cx, cy + 0.5);
          ctx.restore();
          hitPoints.push({
            x: cx,
            y: cy,
            r: r + 2,
            priority: 12,
            tooltipType: 'generic',
            title: `🔥 ${b.count} Thermal Hotspots Cluster`,
            getDetails: () => ({
              Hotspots: `${b.count} clustered fires`,
              'Peak FRP': `${Math.round(b.maxFrp)} MW`,
              Tip: 'Zoom in to inspect individual hotspots'
            }),
            getPayload: () => buildBetaEventPayload('fire', b.lead)
          });
        }
      }
    } else {
      for (const f of betaLayers.fires) {
        const [sx, sy, vis] = projectPoint(Number(f.lon), Number(f.lat));
        if (!vis) continue;
        if (fireSprite) {
          ctx.drawImage(fireSprite, sx - fireHalf, sy - fireHalf, fireSize, fireSize);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
          ctx.fillStyle = '#f97316';
          ctx.fill();
        }

        hitPoints.push({
          x: sx,
          y: sy,
          r: 8.5,
          priority: 12,
          tooltipType: 'generic',
          title: `🔥 ${f.title || 'Active Fire'}`,
          getDetails: () => ({
            Date: String(f.date || '').slice(0, 10) || 'Recent',
            ...(f.frp ? { 'Radiative Power': `${f.frp} MW` } : {})
          }),
          getPayload: () => buildBetaEventPayload('fire', f)
        });
      }
    }
  }

  // 3. Cloudflare Radar / IODA Outages (cached offscreen sprite)
  if (en.outages && Array.isArray(betaLayers.outages)) {
    const outageSprite = createBetaBillboardCanvas('outage', '#f43f5e');
    const outSize = 24;
    const outHalf = outSize / 2;
    for (const o of betaLayers.outages) {
      const [sx, sy, vis] = projectPoint(Number(o.lon), Number(o.lat));
      if (!vis) continue;
      if (outageSprite) {
        ctx.drawImage(outageSprite, sx - outHalf, sy - outHalf, outSize, outSize);
      }

      hitPoints.push({
        x: sx,
        y: sy,
        r: 10,
        priority: 13,
        tooltipType: 'generic',
        title: `⚡ ${o.title}`,
        getDetails: () => ({
          Region: o.country || 'Network',
          Source: o.source || 'Cloudflare Radar / IODA'
        }),
        getPayload: () => buildBetaEventPayload('outage', o)
      });
    }
  }

  // 4. Individual Naval Warships & Carriers + Color-Coded Tankers/Cargo/Research (cached offscreen sprites)
  if (en.ships && Array.isArray(betaLayers.ships)) {
    for (const sh of betaLayers.ships) {
      const [sx, sy, vis] = projectPoint(Number(sh.lon), Number(sh.lat));
      if (!vis) continue;
      const vesselCategory = sh.vesselCategory || (sh.subtype === 'ais_vessel' ? 'cargo' : 'warship');
      const isCarrier = Boolean(sh.isCarrier);
      const shipColor = sh.color || (vesselCategory === 'warship' ? '#ef4444' : vesselCategory === 'tanker' ? '#f59e0b' : '#22d3ee');
      const sprite = createBetaBillboardCanvas('ship', shipColor, Number(sh.heading) || 0, {
        vesselCategory,
        isCarrier
      });
      if (sprite) {
        const sSize = isCarrier ? 24 : vesselCategory === 'warship' ? 20 : 18;
        const sHalf = sSize / 2;
        ctx.drawImage(sprite, sx - sHalf, sy - sHalf, sSize, sSize);
      }

      const shipFlag = sh.countryFlag ? `${sh.countryFlag} ` : '';
      hitPoints.push({
        x: sx,
        y: sy,
        r: isCarrier ? 10 : vesselCategory === 'warship' ? 9 : 8,
        priority: isCarrier ? 16 : vesselCategory === 'warship' ? 15 : 13,
        tooltipType: 'generic',
        title: `${shipFlag}${vesselCategory === 'warship' ? '⚓' : '🚢'} ${sh.name}`,
        getDetails: () => ({
          Class: sh.categoryLabel || sh.vesselClass || 'Maritime Vessel',
          Theater: sh.theater || 'Maritime Corridor',
          ...(sh.speedKt != null ? { Speed: `${sh.speedKt} kt` } : {})
        }),
        getPayload: () => buildBetaEventPayload('ship', sh)
      });
    }
  }

  // 5. Global Military, VIP & Civil Aircraft (Live Dead-Reckoned + Low-Zoom Civil Clustering; Mil/VIP NEVER clustered!)
  if (en.aircraft && Array.isArray(betaLayers.aircraft)) {
    const nowMs = Date.now();
    const drawSingleAircraft = (ac, sx, sy, livePos) => {
      const isVip = ac.subtype === 'vip_gov';
      const isMil = ac.subtype === 'military' || ac.subtype === 'recon_isr';
      const sprite = createBetaBillboardCanvas('aircraft', ac.color || '#22d3ee', Number(ac.heading) || 0, {
        isVipAircraft: isVip
      });
      if (sprite) {
        const aSize = isVip ? 32 : isMil ? 24 : 19;
        const aHalf = aSize / 2;
        ctx.drawImage(sprite, sx - aHalf, sy - aHalf, aSize, aSize);
      }
      const acFlag = ac.countryFlag ? `${ac.countryFlag} ` : '';
      hitPoints.push({
        x: sx,
        y: sy,
        r: isVip ? 12 : 9.5,
        priority: isVip ? 17 : isMil ? 15 : 13,
        tooltipType: 'generic',
        title: `${acFlag}✈️ ${ac.callsign}${ac.specificAircraftName ? ` · ${ac.specificAircraftName}` : ac.aircraftType ? ` (${ac.aircraftType})` : ''}`,
        getDetails: () => ({
          ...(ac.operatorUnit ? { Operator: ac.operatorUnit } : { Role: ac.roleLabel || 'ADS-B Track' }),
          ...(ac.vipNote ? { Mission: ac.vipNote } : {}),
          ...(ac.route ? { Route: ac.route } : {}),
          Altitude: ac.altFt != null ? `${Number(ac.altFt).toLocaleString()} ft` : 'N/A',
          Speed: ac.speedKt != null ? `${ac.speedKt} kt` : 'N/A'
        }),
        getPayload: () => buildBetaEventPayload('aircraft', { ...ac, lat: livePos.lat, lon: livePos.lon })
      });
    };

    const clusterCivil = zoom < 1.9 && betaLayers.aircraft.length > 110;
    const civilBuckets = clusterCivil ? new Map() : null;
    const priorityAircraft = [];

    for (const ac of betaLayers.aircraft) {
      const livePos = propagateAircraftPosition(ac, nowMs);
      const [sx, sy, vis] = projectPoint(livePos.lon, livePos.lat);
      if (!vis) continue;
      const isVip = ac.subtype === 'vip_gov';
      const isMil = ac.subtype === 'military' || ac.subtype === 'recon_isr';

      // Military & VIP aircraft ALWAYS render individually unclustered on top
      if (isVip || isMil || !clusterCivil) {
        priorityAircraft.push({ ac, sx, sy, livePos });
        continue;
      }

      const key = `${Math.floor(sx / 26)},${Math.floor(sy / 26)}`;
      let b = civilBuckets.get(key);
      if (!b) {
        b = { items: [], sumX: 0, sumY: 0 };
        civilBuckets.set(key, b);
      }
      b.items.push({ ac, sx, sy, livePos });
      b.sumX += sx;
      b.sumY += sy;
    }

    if (civilBuckets) {
      for (const b of civilBuckets.values()) {
        if (b.items.length < 3) {
          for (const it of b.items) drawSingleAircraft(it.ac, it.sx, it.sy, it.livePos);
        } else {
          const cx = b.sumX / b.items.length;
          const cy = b.sumY / b.items.length;
          const lead = b.items[0];
          const label = `✈ ${b.items.length}`;
          ctx.save();
          ctx.font = '800 9px ui-sans-serif, system-ui, sans-serif';
          const pillW = Math.max(28, ctx.measureText(label).width + 10);
          ctx.fillStyle = 'rgba(14, 165, 233, 0.88)';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(cx - pillW / 2, cy - 8, pillW, 16, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#020617';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, cx, cy + 0.5);
          ctx.restore();

          hitPoints.push({
            x: cx,
            y: cy,
            r: Math.max(12, pillW / 2),
            priority: 12,
            tooltipType: 'generic',
            title: `✈️ ${b.items.length} Civil / Cargo Tracks`,
            getDetails: () => ({
              Sample: `${lead.ac.callsign}${lead.ac.aircraftType ? ` (${lead.ac.aircraftType})` : ''}`,
              Tip: 'Zoom in past 1.9x to inspect individual aircraft'
            }),
            getPayload: () => buildBetaEventPayload('aircraft', { ...lead.ac, lat: lead.livePos.lat, lon: lead.livePos.lon })
          });
        }
      }
    }

    for (const p of priorityAircraft) {
      drawSingleAircraft(p.ac, p.sx, p.sy, p.livePos);
    }
  }

  // 6. World Leaders, Tech Oligarchs & ICC Warrants (Screen-Space Collision Solver + Hairline Tethers!)
  const portraitNodes = [];
  if (en.vips && Array.isArray(betaLayers.vips)) {
    for (const vip of betaLayers.vips) {
      const [sx, sy, vis] = projectPoint(Number(vip.lon), Number(vip.lat));
      if (!vis) continue;
      portraitNodes.push({
        kind: 'vip',
        item: vip,
        trueX: sx,
        trueY: sy,
        radius: zoom >= 1.8 ? 14 : 11.5,
        borderColor: '#f59e0b',
        priority: 18
      });
    }
  }
  if (en.oligarchs && Array.isArray(betaLayers.oligarchs)) {
    for (const ol of betaLayers.oligarchs) {
      const [sx, sy, vis] = projectPoint(Number(ol.lon), Number(ol.lat));
      if (!vis) continue;
      portraitNodes.push({
        kind: 'oligarch',
        item: ol,
        trueX: sx,
        trueY: sy,
        radius: zoom >= 1.8 ? 13.5 : 11,
        borderColor: '#a855f7',
        priority: 18
      });
    }
  }
  if (en.iccWarrants && Array.isArray(betaLayers.iccWarrants)) {
    for (const w of betaLayers.iccWarrants) {
      const [sx, sy, vis] = projectPoint(Number(w.lon), Number(w.lat));
      if (!vis) continue;
      portraitNodes.push({
        kind: 'icc_warrant',
        item: w,
        trueX: sx,
        trueY: sy,
        radius: zoom >= 1.8 ? 14 : 11.5,
        borderColor: '#dc2626',
        priority: 19
      });
    }
  }

  if (portraitNodes.length > 0) {
    const settledPortraits = resolvePortraitCollisions(portraitNodes, zoom >= 1.8 ? 30 : 25);

    // Draw hairline tethers + exact true coordinate anchor dots first
    ctx.save();
    for (const node of settledPortraits) {
      if (!node.displaced) continue;
      ctx.beginPath();
      ctx.moveTo(node.trueX, node.trueY);
      ctx.lineTo(node.drawX, node.drawY);
      ctx.strokeStyle = node.borderColor;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.15;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(node.trueX, node.trueY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = node.borderColor;
      ctx.globalAlpha = 0.95;
      ctx.fill();
    }
    ctx.restore();

    // Draw each separated circular portrait and push exact clickable hit-point
    for (const node of settledPortraits) {
      const { kind, item, drawX, drawY, radius, borderColor, priority } = node;
      const img = item.avatarUrl ? getVipAvatarImage(item.avatarUrl, onAssetLoad) : null;
      drawCircularPortrait(
        ctx,
        drawX,
        drawY,
        radius,
        img,
        item.initials || (kind === 'oligarch' ? 'TO' : kind === 'icc_warrant' ? 'IC' : 'VP'),
        borderColor
      );

      hitPoints.push({
        x: drawX,
        y: drawY,
        r: radius + 2,
        priority,
        tooltipType: 'generic',
        title: kind === 'icc_warrant' ? `⚖️ ${item.name} (${item.caseNumber})` : `${item.name}`,
        getDetails: () =>
          kind === 'icc_warrant'
            ? {
                Warrant: item.warrantStatus,
                Case: `${item.caseNumber} (${item.warrantDate})`,
                Location: item.locationName,
                Verified: item.updatedAgo || 'Recent'
              }
            : {
                [kind === 'oligarch' ? 'Organization' : 'Role']: item.role,
                Location: item.displayLocation || item.locationName,
                Confidence: item.confidence || 'Low',
                Updated: item.updatedAgo || 'Recent'
              },
        getPayload: () => buildBetaEventPayload(kind, item)
      });
    }
  }
}

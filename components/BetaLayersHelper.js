'use client';

/**
 * Shared canvas icon generators, portrait image loaders, projection drawing helpers,
 * and detail-window payload builders for Beta Overlays across Cesium 3D HD,
 * Interactive Canvas Vector 3D, and Equal Earth 2D.
 */

const betaSpriteCache = {};
const vipAvatarImageCache = {};

export function getVipAvatarImage(avatarUrl, onLoad) {
  if (typeof window === 'undefined' || !avatarUrl) return null;
  let rec = vipAvatarImageCache[avatarUrl];
  if (!rec) {
    rec = { img: new Image(), loaded: false, error: false, callbacks: new Set() };
    if (onLoad) rec.callbacks.add(onLoad);
    rec.img.crossOrigin = 'anonymous';
    rec.img.onload = () => {
      rec.loaded = true;
      rec.callbacks.forEach((cb) => {
        try { cb(rec.img); } catch {}
      });
      rec.callbacks.clear();
    };
    rec.img.onerror = () => {
      rec.error = true;
      rec.callbacks.clear();
    };
    rec.img.src = avatarUrl;
    vipAvatarImageCache[avatarUrl] = rec;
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

export function drawShipSilhouette(ctx, color = '#38bdf8', vesselCategory = 'cargo', scale = 1.0) {
  ctx.save();
  ctx.scale(scale, scale);

  // Top-down ship hull silhouette pointing North (0 deg)
  ctx.beginPath();
  ctx.moveTo(0, -10.5);           // Bow tip
  ctx.lineTo(3.4, -4.6);          // Forward flare
  ctx.lineTo(4.0, 5.8);           // Parallel midbody
  ctx.lineTo(2.7, 9.5);           // Stern quarter
  ctx.lineTo(-2.7, 9.5);          // Transom stern
  ctx.lineTo(-4.0, 5.8);
  ctx.lineTo(-3.4, -4.6);
  ctx.closePath();

  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#020617';
  ctx.stroke();

  // Superstructure / deck detail differentiating Warships vs Tankers vs Cargo/Research
  ctx.fillStyle = '#020617';
  if (vesselCategory === 'warship') {
    // Bridge + forward gun / VLS deck signature
    ctx.fillRect(-2.1, -1.2, 4.2, 4.2);
    ctx.beginPath();
    ctx.arc(0, -5.6, 1.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (vesselCategory === 'tanker') {
    // Center cargo manifold spine + aft bridge
    ctx.fillRect(-0.85, -5.0, 1.7, 8.2);
    ctx.fillRect(-2.2, 4.6, 4.4, 2.8);
  } else {
    // Container hatches / bridge deck
    ctx.fillRect(-2.0, 3.8, 4.0, 2.8);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-1.7, -3.5, 3.4, 5.6);
  }
  ctx.restore();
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

export function createBetaBillboardCanvas(kind, color = '#00f0ff', headingDeg = 0, extra = {}) {
  if (typeof document === 'undefined') return null;
  const isShip = kind === 'ship' || kind === 'ais_ship';
  const roundedHeading = (kind === 'aircraft' || isShip) ? Math.round((Number(headingDeg) || 0) / 15) * 15 : 0;
  const isVipAc = Boolean(extra?.isVipAircraft);
  const vesselCategory = extra?.vesselCategory || (kind === 'ship' ? 'warship' : 'cargo');
  const cacheKey = `${kind}-${color}-${roundedHeading}-${isVipAc ? 'vip' : 'std'}-${isShip ? vesselCategory : ''}`;
  if (betaSpriteCache[cacheKey]) return betaSpriteCache[cacheKey];

  const size = kind === 'wingbits_gps' ? 38 : isVipAc ? 38 : 30;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  if (kind === 'vip' || kind === 'oligarch') {
    drawCircularPortrait(ctx, cx, cy, 12.5, null, kind === 'oligarch' ? 'TO' : 'VP', color || '#f59e0b');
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
    drawShipSilhouette(ctx, color || '#38bdf8', vesselCategory, vesselCategory === 'warship' ? 1.15 : 1.0);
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

export function buildBetaEventPayload(kind, item) {
  if (!item) return null;
  if (kind === 'vip' || kind === 'oligarch') {
    const isOligarch = kind === 'oligarch';
    const timingLine = item.updatedAgo
      ? `Last verified ${item.updatedAgo}${item.reportedAt ? ` (report dated ${String(item.reportedAt).slice(0, 10)})` : ''}.`
      : '';
    const refLine = item.sourceName || item.source
      ? `Primary Verification Source: ${item.sourceName || item.source}.`
      : '';
    return {
      id: item.id,
      title: `${item.name} — ${item.role}`,
      category: isOligarch ? 'Economic' : 'Political',
      severity: isOligarch ? 3 : item.locationMode === 'verified_travel' ? 3 : 2,
      location: item.locationName || item.country || 'Global',
      lat: item.lat,
      lon: item.lon,
      avatarUrl: item.avatarUrl || null,
      vipName: item.name,
      vipRole: item.role,
      source: item.sourceName || item.source || 'Verified News & Official Wire Monitor',
      url: item.sourceUrl || 'https://www.un.org/en/about-us/member-states',
      timestamp: item.verifiedAt || item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: isOligarch ? 'Beta: Tech & AI Power Brokers' : 'Beta: World Leaders / VIPs',
        source: item.sourceName || item.source || 'Verified Tier-1 News Monitor',
        summary: [
          timingLine,
          refLine,
          item.provenance || '',
          item.status ? `Status: ${item.status}.` : '',
          item.headline ? `Evidence Headline: "${item.headline}"` : ''
        ]
          .filter(Boolean)
          .join(' ')
      }
    };
  }
  if (kind === 'aircraft') {
    return {
      id: item.id,
      title: `✈️ ${item.callsign} (${item.aircraftType || 'ADS-B'}) — ${item.roleLabel || 'Flight Track'}`,
      category: 'Surveillance',
      severity: item.subtype === 'vip_gov' || item.subtype === 'recon_isr' ? 3 : 2,
      location: item.originCountry || `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'ADS-B Live Telemetry',
      url: item.sourceUrl || 'https://globe.adsb.lol/',
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: Global Aircraft Telemetry',
        source: item.source || 'ADS-B Feed',
        summary: `ICAO Hex: ${item.hex || 'N/A'}${item.originCountry ? ` | Origin: ${item.originCountry}` : ''}${item.registration ? ` | Tail: ${item.registration}` : ''} | Type: ${item.aircraftType || 'Civil/Gov'} | Altitude: ${item.altFt != null ? `${item.altFt.toLocaleString()} ft` : 'N/A'} | Ground Speed: ${item.speedKt != null ? `${item.speedKt} kt` : 'N/A'} | Heading: ${item.heading ?? 0}°`
      }
    };
  }
  if (kind === 'ship') {
    const isWarship = item.vesselCategory === 'warship';
    return {
      id: item.id,
      title: `${isWarship ? '⚓' : '🚢'} ${item.name}`,
      category: isWarship ? 'Conflict' : 'Economic',
      severity: isWarship ? 3 : 2,
      location: item.theater || `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'Naval & AIS Tracker',
      url: item.sourceUrl || 'https://news.usni.org/category/fleet-tracker',
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: item.categoryLabel || (isWarship ? 'Beta: Military Warship' : 'Beta: Live Maritime Vessel'),
        source: item.source || 'Naval & AIS Feed',
        summary: `${item.provenance ? `${item.provenance}. ` : ''}${item.summary || 'Tracked maritime vessel / naval group.'}`
      }
    };
  }
  if (kind === 'fire') {
    return {
      id: item.id,
      title: `🔥 ${item.title || 'Active Thermal Anomaly'}`,
      category: 'Disaster',
      severity: 3,
      location: `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'NASA FIRMS MODIS C6.1',
      url: item.sourceUrl || 'https://firms.modaps.eosdis.nasa.gov/map/',
      timestamp: item.date || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: NASA FIRMS Worldwide Fires',
        source: item.source || 'NASA FIRMS',
        summary: `Satellite-detected active thermal / fire hotspot (${item.frp ? `FRP: ${item.frp} MW` : 'Active'}${item.confidence ? ` | Confidence: ${item.confidence}%` : ''}${item.satellite ? ` | Satellite: ${item.satellite}` : ''}).`
      }
    };
  }
  if (kind === 'outage') {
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
        summary: `BGP / traffic disruption event recorded for ${item.country || 'region'}${item.score ? ` (severity score: ${Math.round(item.score)})` : ''}.`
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
        details: {
          Degradation: `${cell.degradedPct || 0}%`,
          Affected: `${cell.badAircraft || 0} / ${cell.totalAircraft || 0} aircraft`
        },
        payload: buildBetaEventPayload('wingbits_gps', cell)
      });
    }
  }

  // 2. NASA FIRMS Worldwide Active Fires
  if (en.fires && Array.isArray(betaLayers.fires)) {
    for (const f of betaLayers.fires) {
      const [sx, sy, vis] = projectPoint(Number(f.lon), Number(f.lat));
      if (!vis) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      hitPoints.push({
        x: sx,
        y: sy,
        r: 8.5,
        priority: 12,
        tooltipType: 'generic',
        title: `🔥 ${f.title || 'Active Fire'}`,
        details: {
          Source: f.source || 'NASA FIRMS',
          Date: String(f.date || '').slice(0, 10) || 'Recent',
          ...(f.frp ? { 'Radiative Power': `${f.frp} MW` } : {})
        },
        payload: buildBetaEventPayload('fire', f)
      });
    }
  }

  // 3. Cloudflare Radar / IODA Outages
  if (en.outages && Array.isArray(betaLayers.outages)) {
    for (const o of betaLayers.outages) {
      const [sx, sy, vis] = projectPoint(Number(o.lon), Number(o.lat));
      if (!vis) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#f43f5e';
      ctx.stroke();
      ctx.font = '10px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', sx, sy + 0.5);

      hitPoints.push({
        x: sx,
        y: sy,
        r: 10,
        priority: 13,
        tooltipType: 'generic',
        title: `⚡ ${o.title}`,
        details: {
          Region: o.country || 'Network',
          Source: o.source || 'Cloudflare Radar / IODA'
        },
        payload: buildBetaEventPayload('outage', o)
      });
    }
  }

  // 4. Individual Naval Warships + Color-Coded Oil Tankers, Cargo, Research & Patrol Ships
  if (en.ships && Array.isArray(betaLayers.ships)) {
    for (const sh of betaLayers.ships) {
      const [sx, sy, vis] = projectPoint(Number(sh.lon), Number(sh.lat));
      if (!vis) continue;
      const vesselCategory = sh.vesselCategory || (sh.subtype === 'ais_vessel' ? 'cargo' : 'warship');
      const shipColor = sh.color || (vesselCategory === 'warship' ? '#ef4444' : vesselCategory === 'tanker' ? '#f59e0b' : '#22d3ee');
      const rad = ((Number(sh.heading) || 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rad);
      drawShipSilhouette(ctx, shipColor, vesselCategory, vesselCategory === 'warship' ? 0.96 : 0.84);
      ctx.restore();

      hitPoints.push({
        x: sx,
        y: sy,
        r: vesselCategory === 'warship' ? 11.5 : 9.5,
        priority: vesselCategory === 'warship' ? 15 : 13,
        tooltipType: 'generic',
        title: `${vesselCategory === 'warship' ? '⚓' : '🚢'} ${sh.name}`,
        details: {
          Class: sh.categoryLabel || sh.vesselClass || 'Maritime Vessel',
          Theater: sh.theater || 'Maritime Corridor',
          ...(sh.speedKt != null ? { Speed: `${sh.speedKt} kt` } : {}),
          Source: sh.source || 'Naval & AIS Tracker'
        },
        payload: buildBetaEventPayload('ship', sh)
      });
    }
  }

  // 5. Global Military, VIP & Civil Aircraft (Color-Coded Silhouettes + Larger Golden VIP)
  if (en.aircraft && Array.isArray(betaLayers.aircraft)) {
    for (const ac of betaLayers.aircraft) {
      const [sx, sy, vis] = projectPoint(Number(ac.lon), Number(ac.lat));
      if (!vis) continue;
      const rad = ((Number(ac.heading) || 0) * Math.PI) / 180;
      const isVip = ac.subtype === 'vip_gov';
      const isMil = ac.subtype === 'military';
      const planeScale = isVip ? 1.18 : isMil ? 0.88 : 0.72;
      ctx.save();
      if (isVip) {
        ctx.beginPath();
        ctx.arc(sx, sy, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#fbbf24';
        ctx.stroke();
      }
      ctx.translate(sx, sy);
      ctx.rotate(rad);
      drawPlaneSilhouette(ctx, ac.color || '#22d3ee', planeScale);
      ctx.restore();

      hitPoints.push({
        x: sx,
        y: sy,
        r: isVip ? 12 : 9.5,
        priority: isVip ? 17 : isMil ? 15 : 13,
        tooltipType: 'generic',
        title: `✈️ ${ac.callsign} (${ac.aircraftType || 'ADS-B'})`,
        details: {
          Role: ac.roleLabel || 'ADS-B Track',
          ...(ac.originCountry ? { Country: ac.originCountry } : {}),
          Altitude: ac.altFt != null ? `${ac.altFt.toLocaleString()} ft` : 'N/A',
          Speed: ac.speedKt != null ? `${ac.speedKt} kt` : 'N/A'
        },
        payload: buildBetaEventPayload('aircraft', ac)
      });
    }
  }

  // 6. World Leaders / VIPs (Verified Circular Portraits, Gold Ring)
  if (en.vips && Array.isArray(betaLayers.vips)) {
    for (const vip of betaLayers.vips) {
      const [sx, sy, vis] = projectPoint(Number(vip.lon), Number(vip.lat));
      if (!vis) continue;
      const img = vip.avatarUrl ? getVipAvatarImage(vip.avatarUrl, onAssetLoad) : null;
      drawCircularPortrait(ctx, sx, sy, zoom >= 1.8 ? 14 : 11.5, img, vip.initials || 'VP', '#f59e0b');

      hitPoints.push({
        x: sx,
        y: sy,
        r: 13,
        priority: 18,
        tooltipType: 'generic',
        title: `${vip.name}`,
        details: {
          Role: vip.role,
          Location: vip.locationName,
          Verified: vip.updatedAgo || 'Recent',
          Source: vip.sourceName || vip.source
        },
        payload: buildBetaEventPayload('vip', vip)
      });
    }
  }

  // 7. Global Tech & AI Oligarchs / Power Brokers (Circular Portraits, Purple Ring)
  if (en.oligarchs && Array.isArray(betaLayers.oligarchs)) {
    for (const ol of betaLayers.oligarchs) {
      const [sx, sy, vis] = projectPoint(Number(ol.lon), Number(ol.lat));
      if (!vis) continue;
      const img = ol.avatarUrl ? getVipAvatarImage(ol.avatarUrl, onAssetLoad) : null;
      drawCircularPortrait(ctx, sx, sy, zoom >= 1.8 ? 13.5 : 11, img, ol.initials || 'TO', '#a855f7');

      hitPoints.push({
        x: sx,
        y: sy,
        r: 13,
        priority: 17,
        tooltipType: 'generic',
        title: `${ol.name}`,
        details: {
          Organization: ol.role,
          Location: ol.locationName,
          Verified: ol.updatedAgo || 'Recent',
          Source: ol.sourceName || ol.source
        },
        payload: buildBetaEventPayload('oligarch', ol)
      });
    }
  }
}

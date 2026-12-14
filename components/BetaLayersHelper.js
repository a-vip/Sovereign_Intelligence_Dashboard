'use client';

/**
 * Shared canvas icon generators, projection drawing helpers, and detail-window
 * payload builders for Beta Overlays across Cesium 3D HD, Vector 3D, and 2D Equal Earth.
 */

const betaSpriteCache = {};

export function createBetaBillboardCanvas(kind, color = '#00f0ff', headingDeg = 0) {
  if (typeof document === 'undefined') return null;
  const roundedHeading = kind === 'aircraft' ? Math.round((Number(headingDeg) || 0) / 15) * 15 : 0;
  const cacheKey = `${kind}-${color}-${roundedHeading}`;
  if (betaSpriteCache[cacheKey]) return betaSpriteCache[cacheKey];

  const size = kind === 'wingbits_gps' ? 38 : 30;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  if (kind === 'vip') {
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();
    ctx.font = '13px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('👑', cx, cy + 0.5);
  } else if (kind === 'aircraft') {
    ctx.translate(cx, cy);
    ctx.rotate(((roundedHeading || 0) * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(6.5, 7.5);
    ctx.lineTo(0, 3.8);
    ctx.lineTo(-6.5, 7.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#020617';
    ctx.stroke();
  } else if (kind === 'ship') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9.5);
    ctx.lineTo(cx + 8.5, cy);
    ctx.lineTo(cx, cy + 9.5);
    ctx.lineTo(cx - 8.5, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
    ctx.font = '11px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚓', cx, cy + 0.5);
  } else if (kind === 'fire') {
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#f97316';
    ctx.stroke();
    ctx.font = '12px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔥', cx, cy + 0.5);
  } else if (kind === 'outage') {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.26)';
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
  } else {
    // GeoNames Place pin
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
  }
  ctx.restore();

  betaSpriteCache[cacheKey] = canvas;
  return canvas;
}

export function buildBetaEventPayload(kind, item) {
  if (!item) return null;
  if (kind === 'vip') {
    return {
      id: item.id,
      title: `👑 ${item.name} — ${item.role}`,
      category: 'Political',
      severity: item.status?.includes('Summit') ? 3 : 2,
      location: item.locationName || item.country || 'Global',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'AI Media & Official Statements Monitor',
      url: item.sourceUrl || 'https://www.un.org/en/about-us/member-states',
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: World Leaders / VIPs',
        source: item.source || 'GDELT + Official Seat Registry',
        summary: `${item.provenance || 'AI-estimated last known location (Beta)'}. Status: ${item.status || 'Tracked'}. ${item.headline ? `Latest Headline: ${item.headline}` : ''}`
      }
    };
  }
  if (kind === 'aircraft') {
    return {
      id: item.id,
      title: `✈️ ${item.callsign} (${item.aircraftType || 'MIL'}) — ${item.roleLabel || 'Military ADS-B'}`,
      category: 'Surveillance',
      severity: item.subtype === 'vip_gov' || item.subtype === 'recon_isr' ? 3 : 2,
      location: `${Number(item.lat).toFixed(2)}°, ${Number(item.lon).toFixed(2)}°`,
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'ADS-B Military / VIP Telemetry',
      url: item.sourceUrl || 'https://globe.adsb.lol/',
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: Military & VIP Aircraft',
        source: item.source || 'ADS-B Feed',
        summary: `ICAO Hex: ${item.hex || 'N/A'} | Tail: ${item.registration || 'Unlisted'} | Type: ${item.aircraftType || 'Unknown'} | Altitude: ${item.altFt != null ? `${item.altFt.toLocaleString()} ft` : 'N/A'} | Ground Speed: ${item.speedKt != null ? `${item.speedKt} kt` : 'N/A'} | Heading: ${item.heading ?? 0}°`
      }
    };
  }
  if (kind === 'ship') {
    return {
      id: item.id,
      title: `⚓ ${item.name}`,
      category: 'Conflict',
      severity: 3,
      location: item.theater || 'Maritime Corridor',
      lat: item.lat,
      lon: item.lon,
      source: item.source || 'USNI News Fleet Tracker',
      url: item.sourceUrl || 'https://news.usni.org/category/fleet-tracker',
      timestamp: item.updatedAt || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: Naval Formations & AIS',
        source: item.source || 'USNI Fleet & Marine Tracker',
        summary: `${item.provenance ? `${item.provenance}. ` : ''}${item.summary || 'Estimated maritime patrol sector.'}`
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
      source: item.source || 'NASA FIRMS / EONET',
      url: item.sourceUrl || 'https://firms.modaps.eosdis.nasa.gov/',
      timestamp: item.date || new Date().toISOString(),
      isBetaOverlay: true,
      details: {
        domainPillar: 'Beta: NASA FIRMS / EONET Active Fires',
        source: item.source || 'NASA FIRMS / EONET',
        summary: `Satellite-detected active wildfire / thermal hotspot (${item.frp ? `Radiative Power: ${item.frp} MW` : 'NASA EONET Open Event'}).`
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
  if (kind === 'wingbits_gps') {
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
  return {
    id: item.id,
    title: `📍 ${item.name}`,
    category: 'Political',
    severity: 1,
    location: item.name,
    lat: item.lat,
    lon: item.lon,
    source: item.source || 'GeoNames Town & Policy Gazetteer',
    url: item.sourceUrl || 'https://www.geonames.org/',
    timestamp: new Date().toISOString(),
    isBetaOverlay: true,
    details: {
      domainPillar: 'Beta: GeoNames Places Coordinate Reference',
      source: item.source || 'GeoNames',
      summary: `Town/city coordinate anchor (${Number(item.lat).toFixed(3)}°, ${Number(item.lon).toFixed(3)}°) in ${item.region || 'Global'} used for pinpointing local policy and field incidents.`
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
  zoom = 1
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

  // 2. GeoNames Places pins
  if (en.places && Array.isArray(betaLayers.places)) {
    for (const pl of betaLayers.places) {
      const [sx, sy, vis] = projectPoint(Number(pl.lon), Number(pl.lat));
      if (!vis) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = '#22d3ee';
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      hitPoints.push({
        x: sx,
        y: sy,
        r: 8,
        priority: 6,
        tooltipType: 'generic',
        title: `📍 ${pl.name}`,
        details: {
          Region: pl.region || 'Global',
          Coords: `${Number(pl.lat).toFixed(2)}°, ${Number(pl.lon).toFixed(2)}°`
        },
        payload: buildBetaEventPayload('place', pl)
      });
    }
  }

  // 3. NASA FIRMS / EONET Active Fires
  if (en.fires && Array.isArray(betaLayers.fires)) {
    for (const f of betaLayers.fires) {
      const [sx, sy, vis] = projectPoint(Number(f.lon), Number(f.lat));
      if (!vis) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#f97316';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      hitPoints.push({
        x: sx,
        y: sy,
        r: 9,
        priority: 12,
        tooltipType: 'generic',
        title: `🔥 ${f.title || 'Active Fire'}`,
        details: {
          Source: f.source || 'NASA FIRMS / EONET',
          Date: String(f.date || '').slice(0, 10) || 'Recent'
        },
        payload: buildBetaEventPayload('fire', f)
      });
    }
  }

  // 4. Cloudflare Radar / IODA Outages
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

  // 5. Naval Formations & AIS Ships
  if (en.ships && Array.isArray(betaLayers.ships)) {
    for (const sh of betaLayers.ships) {
      const [sx, sy, vis] = projectPoint(Number(sh.lon), Number(sh.lat));
      if (!vis) continue;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7);
      ctx.lineTo(sx + 7, sy);
      ctx.lineTo(sx, sy + 7);
      ctx.lineTo(sx - 7, sy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.font = '10px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚓', sx, sy + 0.5);
      ctx.restore();

      hitPoints.push({
        x: sx,
        y: sy,
        r: 11,
        priority: 14,
        tooltipType: 'generic',
        title: `⚓ ${sh.name}`,
        details: {
          Theater: sh.theater || 'Open Ocean',
          Provenance: 'USNI Fleet Tracker Estimate'
        },
        payload: buildBetaEventPayload('ship', sh)
      });
    }
  }

  // 6. Military & VIP Aircraft (ADS-B / Wingbits)
  if (en.aircraft && Array.isArray(betaLayers.aircraft)) {
    for (const ac of betaLayers.aircraft) {
      const [sx, sy, vis] = projectPoint(Number(ac.lon), Number(ac.lat));
      if (!vis) continue;
      const rad = ((Number(ac.heading) || 0) * Math.PI) / 180;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rad);
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(4.6, 5.2);
      ctx.lineTo(0, 2.4);
      ctx.lineTo(-4.6, 5.2);
      ctx.closePath();
      ctx.fillStyle = ac.color || '#22d3ee';
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = '#020617';
      ctx.stroke();
      ctx.restore();

      hitPoints.push({
        x: sx,
        y: sy,
        r: 10,
        priority: 15,
        tooltipType: 'generic',
        title: `✈️ ${ac.callsign} (${ac.aircraftType || 'MIL'})`,
        details: {
          Role: ac.roleLabel || 'Military ADS-B',
          Altitude: ac.altFt != null ? `${ac.altFt.toLocaleString()} ft` : 'N/A',
          Speed: ac.speedKt != null ? `${ac.speedKt} kt` : 'N/A'
        },
        payload: buildBetaEventPayload('aircraft', ac)
      });
    }
  }

  // 7. World Leaders / VIPs
  if (en.vips && Array.isArray(betaLayers.vips)) {
    for (const vip of betaLayers.vips) {
      const [sx, sy, vis] = projectPoint(Number(vip.lon), Number(vip.lat));
      if (!vis) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, 8.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#f59e0b';
      ctx.stroke();
      ctx.font = '11px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑', sx, sy + 0.5);

      hitPoints.push({
        x: sx,
        y: sy,
        r: 11,
        priority: 16,
        tooltipType: 'generic',
        title: `👑 ${vip.name}`,
        details: {
          Role: vip.role,
          Location: vip.locationName,
          Status: vip.status
        },
        payload: buildBetaEventPayload('vip', vip)
      });
    }
  }
}

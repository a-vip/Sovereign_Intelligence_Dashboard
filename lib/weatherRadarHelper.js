'use client';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MOSAIC_CACHE_TTL_MS = 5 * 60 * 1000;
const TILE_GRID = 4; // z=2 (4x4 tiles)
const TILE_PX = 256;
const MOSAIC_SIZE = TILE_GRID * TILE_PX; // 1024x1024

function loadTileCanvas(urlBuilder, grid = TILE_GRID, tilePx = TILE_PX) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  const size = grid * tilePx;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return Promise.resolve(null);

  const jobs = [];
  for (let ty = 0; ty < grid; ty++) {
    for (let tx = 0; tx < grid; tx++) {
      jobs.push(
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            try {
              ctx.drawImage(img, tx * tilePx, ty * tilePx, tilePx, tilePx);
            } catch {}
            resolve(true);
          };
          img.onerror = () => resolve(false);
          img.src = urlBuilder(tx, ty);
        })
      );
    }
  }

  return Promise.all(jobs).then(() => {
    try {
      return ctx.getImageData(0, 0, size, size).data;
    } catch {
      return null;
    }
  });
}

/**
 * Fetches & composites real NASA GIBS IMERG precipitation + RainViewer live Doppler radar
 * into a 1024x1024 Web-Mercator RGBA buffer cached for 5 minutes on `layerCache.radarMosaic`.
 */
export async function fetchWeatherRadarMosaic(layerCache = {}) {
  if (typeof window === 'undefined') return null;

  const existing = layerCache.radarMosaic;
  if (existing && Date.now() - existing.fetchedAt < MOSAIC_CACHE_TTL_MS) {
    return existing;
  }

  if (layerCache._radarMosaicPromise) {
    return layerCache._radarMosaicPromise;
  }

  layerCache._radarMosaicPromise = (async () => {
    try {
      const imergPromise = loadTileCanvas(
        (tx, ty) =>
          `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/IMERG_Precipitation_Rate_30min/default/default/GoogleMapsCompatible_Level6/2/${ty}/${tx}.png`
      ).catch(() => null);

      let rvTimeLabel = 'LIVE';
      const rainViewerPromise = fetch('https://api.rainviewer.com/public/weather-maps.json')
        .then((r) => (r.ok ? r.json() : null))
        .then(async (meta) => {
          const past = meta?.radar?.past;
          const host = meta?.host || 'https://tilecache.rainviewer.com';
          if (!Array.isArray(past) || past.length === 0) return null;
          const latest = past[past.length - 1];
          if (latest?.time) {
            rvTimeLabel =
              new Date(latest.time * 1000).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'UTC'
              }) + 'Z';
          }
          return loadTileCanvas(
            (tx, ty) => `${host}${latest.path}/256/2/${tx}/${ty}/6/1_1.png`
          );
        })
        .catch(() => null);

      const [imergPixels, rvPixels] = await Promise.all([imergPromise, rainViewerPromise]);
      if (!imergPixels && !rvPixels) return null;

      const combined = new Uint8ClampedArray(MOSAIC_SIZE * MOSAIC_SIZE * 4);
      const len = combined.length;

      for (let i = 0; i < len; i += 4) {
        let outR = 0;
        let outG = 0;
        let outB = 0;
        let outA = 0;

        if (imergPixels) {
          const ia = imergPixels[i + 3];
          if (ia > 12) {
            outR = imergPixels[i];
            outG = imergPixels[i + 1];
            outB = imergPixels[i + 2];
            outA = Math.round(ia * 0.68);
          }
        }

        if (rvPixels) {
          const ra = rvPixels[i + 3];
          if (ra > 14) {
            const srcA = (ra / 255) * 0.92;
            const dstA = outA / 255;
            const compA = srcA + dstA * (1 - srcA);
            if (compA > 0.01) {
              outR = Math.round((rvPixels[i] * srcA + outR * dstA * (1 - srcA)) / compA);
              outG = Math.round((rvPixels[i + 1] * srcA + outG * dstA * (1 - srcA)) / compA);
              outB = Math.round((rvPixels[i + 2] * srcA + outB * dstA * (1 - srcA)) / compA);
              outA = Math.min(255, Math.round(compA * 255));
            }
          }
        }

        combined[i] = outR;
        combined[i + 1] = outG;
        combined[i + 2] = outB;
        combined[i + 3] = outA;
      }

      const mosaic = {
        pixels: combined,
        size: MOSAIC_SIZE,
        timeLabel: rvTimeLabel,
        fetchedAt: Date.now()
      };
      layerCache.radarMosaic = mosaic;
      return mosaic;
    } finally {
      layerCache._radarMosaicPromise = null;
    }
  })();

  return layerCache._radarMosaicPromise;
}

/**
 * Pure RainViewer Doppler Radar mosaic (z=2, scheme 2 Universal Blue-Magenta, ZERO NASA IMERG raster noise)
 * so users can test & compare pure RainViewer Beta radar cleanly side-by-side.
 */
export async function fetchRainViewerBetaMosaic(layerCache = {}, preferredTileTemplate = null) {
  if (typeof window === 'undefined') return null;

  const existing = layerCache.rainViewerBetaMosaic;
  if (existing && Date.now() - existing.fetchedAt < 3 * 60 * 1000) {
    return existing;
  }
  if (layerCache._rainViewerBetaPromise) {
    return layerCache._rainViewerBetaPromise;
  }

  layerCache._rainViewerBetaPromise = (async () => {
    try {
      let template = preferredTileTemplate;
      let rvTimeLabel = 'LIVE RADAR';

      if (!template) {
        const meta = await fetch('/api/beta/rainviewer', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (meta?.tileUrlTemplate) {
          template = meta.tileUrlTemplate;
          if (meta.latestTime) {
            rvTimeLabel =
              new Date(meta.latestTime * 1000).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'UTC'
              }) + 'Z';
          }
        }
      }

      if (!template) {
        const raw = await fetch('https://api.rainviewer.com/public/weather-maps.json')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        const past = raw?.radar?.past;
        const host = raw?.host || 'https://tilecache.rainviewer.com';
        if (Array.isArray(past) && past.length > 0) {
          const latest = past[past.length - 1];
          template = `${host}${latest.path}/256/{z}/{x}/{y}/2/1_1.png`;
          if (latest?.time) {
            rvTimeLabel =
              new Date(latest.time * 1000).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'UTC'
              }) + 'Z';
          }
        }
      }

      if (!template) return null;

      const rvPixels = await loadTileCanvas((tx, ty) =>
        template.replace('{z}', '2').replace('{x}', String(tx)).replace('{y}', String(ty))
      );
      if (!rvPixels) return null;

      const mosaic = {
        pixels: rvPixels,
        size: MOSAIC_SIZE,
        timeLabel: rvTimeLabel,
        fetchedAt: Date.now()
      };
      layerCache.rainViewerBetaMosaic = mosaic;
      return mosaic;
    } finally {
      layerCache._rainViewerBetaPromise = null;
    }
  })();

  return layerCache._rainViewerBetaPromise;
}

/**
 * Reprojects a Web-Mercator weather mosaic once into an Equal Earth offscreen canvas
 * so 2D Equal Earth map zooms/pans at 60fps with zero per-frame pixel reprojection.
 */
export function buildEqualEarthRadarCanvas(mosaic, invertEqualEarth, eeMaxX, eeMaxY, layerCache = null) {
  if (typeof document === 'undefined' || !mosaic?.pixels) return null;

  if (
    layerCache?.radarEqualEarthCanvas &&
    layerCache.radarEqualEarthFetchedAt === mosaic.fetchedAt
  ) {
    return layerCache.radarEqualEarthCanvas;
  }

  const outW = 960;
  const outH = 480;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(outW, outH);
  const out = imgData.data;
  const src = mosaic.pixels;
  const srcSize = mosaic.size;
  const spanX = eeMaxX * 2;
  const spanY = eeMaxY * 2;

  for (let py = 0; py < outH; py++) {
    const ey = eeMaxY - ((py + 0.5) / outH) * spanY;
    for (let px = 0; px < outW; px++) {
      const ex = -eeMaxX + ((px + 0.5) / outW) * spanX;
      const geo = invertEqualEarth(ex, ey);
      if (!geo || Math.abs(geo.lat) > 84.5) continue;

      const latRad = geo.lat * DEG2RAD;
      const sinLat = Math.max(-0.996, Math.min(0.996, Math.sin(latRad)));
      const mx = Math.floor(((geo.lon + 180) / 360) * srcSize) % srcSize;
      const yFrac = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
      const my = Math.max(0, Math.min(srcSize - 1, Math.floor(yFrac * srcSize)));

      const sIdx = ((my * srcSize) + (mx < 0 ? mx + srcSize : mx)) * 4;
      const a = src[sIdx + 3];
      if (a < 10) continue;

      const dIdx = (py * outW + px) * 4;
      out[dIdx] = src[sIdx];
      out[dIdx + 1] = src[sIdx + 1];
      out[dIdx + 2] = src[sIdx + 2];
      out[dIdx + 3] = a;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (layerCache) {
    layerCache.radarEqualEarthCanvas = canvas;
    layerCache.radarEqualEarthFetchedAt = mosaic.fetchedAt;
  }
  return canvas;
}

/**
 * Projects & caches spherical weather precipitation onto the 3D orthographic Vector globe.
 * Uses adaptive resolution during pointer dragging (isFast) and crisp high-res when resting.
 */
export function renderSphericalRadarOverlay(ctx, cacheObj, mosaic, viewState) {
  if (!mosaic?.pixels || typeof document === 'undefined' || !ctx) return;

  const { lon0, lat0, cx, cy, R, width, height, isFast = false } = viewState;
  const bx = Math.max(0, Math.floor(cx - R));
  const by = Math.max(0, Math.floor(cy - R));
  const maxX = Math.min(width, Math.ceil(cx + R));
  const maxY = Math.min(height, Math.ceil(cy + R));
  const bw = maxX - bx;
  const bh = maxY - by;
  if (bw < 16 || bh < 16) return;

  const key = `${mosaic.fetchedAt}|${lon0.toFixed(2)}|${lat0.toFixed(2)}|${R.toFixed(1)}|${bw}x${bh}|${isFast ? 1 : 0}`;
  if (cacheObj.key === key && cacheObj.canvas) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cacheObj.canvas, bx, by, bw, bh);
    ctx.restore();
    return;
  }

  const maxSide = isFast ? 210 : 400;
  const scale = Math.min(isFast ? 0.34 : 0.62, maxSide / Math.max(bw, bh));
  const outW = Math.max(32, Math.round(bw * scale));
  const outH = Math.max(32, Math.round(bh * scale));

  if (!cacheObj.canvas) {
    cacheObj.canvas = document.createElement('canvas');
  }
  const offCanvas = cacheObj.canvas;
  if (offCanvas.width !== outW || offCanvas.height !== outH) {
    offCanvas.width = outW;
    offCanvas.height = outH;
  }
  const octx = offCanvas.getContext('2d');
  if (!octx) return;

  const imgData = octx.createImageData(outW, outH);
  const out = imgData.data;
  const src = mosaic.pixels;
  const srcSize = mosaic.size;

  const lam0 = lon0 * DEG2RAD;
  const phi0 = lat0 * DEG2RAD;
  const cosL0 = Math.cos(lam0);
  const sinL0 = Math.sin(lam0);
  const cosP0 = Math.cos(phi0);
  const sinP0 = Math.sin(phi0);

  const invR = 1 / R;
  const stepX = bw / outW;
  const stepY = bh / outH;

  for (let iy = 0; iy < outH; iy++) {
    const sy = by + (iy + 0.5) * stepY;
    const ny = (cy - sy) * invR;
    const ny2 = ny * ny;
    if (ny2 >= 1) continue;

    for (let ix = 0; ix < outW; ix++) {
      const sx = bx + (ix + 0.5) * stepX;
      const nx = (sx - cx) * invR;
      const r2 = nx * nx + ny2;
      if (r2 >= 0.999) continue;

      const nz = Math.sqrt(1 - r2);
      const uy = ny * cosP0 + nz * sinP0;
      const z1 = -ny * sinP0 + nz * cosP0;
      const ux = nx * cosL0 + z1 * sinL0;
      const uz = -nx * sinL0 + z1 * cosL0;

      const lat = Math.asin(Math.max(-1, Math.min(1, uy))) * RAD2DEG;
      if (lat > 84.5 || lat < -84.5) continue;

      const lon = Math.atan2(ux, uz) * RAD2DEG;
      const sinLat = Math.max(-0.996, Math.min(0.996, uy));
      const yFrac = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
      const my = Math.max(0, Math.min(srcSize - 1, (yFrac * srcSize) | 0));
      let mx = (((lon + 180) / 360) * srcSize) | 0;
      if (mx < 0) mx += srcSize;
      else if (mx >= srcSize) mx %= srcSize;

      const sIdx = (my * srcSize + mx) * 4;
      const a = src[sIdx + 3];
      if (a < 10) continue;

      const dIdx = (iy * outW + ix) * 4;
      out[dIdx] = src[sIdx];
      out[dIdx + 1] = src[sIdx + 1];
      out[dIdx + 2] = src[sIdx + 2];
      out[dIdx + 3] = a;
    }
  }

  octx.putImageData(imgData, 0, 0);
  cacheObj.key = key;

  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offCanvas, bx, by, bw, bh);
  ctx.restore();
}

const GIBS_MOSAIC_TTL_MS = 30 * 60 * 1000;

/**
 * Fetches NASA GIBS MODIS Terra True Color z=2 global mosaic (1024x1024 WebMercator RGBA)
 * for Vector 3D and 2D Equal Earth rendering.
 */
export async function fetchNasaGibsMosaic(layerCache = {}) {
  if (typeof window === 'undefined') return null;

  const existing = layerCache.gibsMosaic;
  if (existing && Date.now() - existing.fetchedAt < GIBS_MOSAIC_TTL_MS) {
    return existing;
  }
  if (layerCache._gibsPromise) return layerCache._gibsPromise;

  layerCache._gibsPromise = (async () => {
    try {
      const pixels = await loadTileCanvas(
        (tx, ty) =>
          `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/2/${ty}/${tx}.jpg`
      );
      if (!pixels) return null;
      const mosaic = { pixels, size: MOSAIC_SIZE, fetchedAt: Date.now() };
      layerCache.gibsMosaic = mosaic;
      return mosaic;
    } finally {
      layerCache._gibsPromise = null;
    }
  })();

  return layerCache._gibsPromise;
}

export function buildEqualEarthGibsCanvas(mosaic, invertEqualEarth, eeMaxX, eeMaxY, layerCache = null) {
  if (typeof document === 'undefined' || !mosaic?.pixels) return null;
  if (layerCache?.gibsEqualEarthCanvas && layerCache.gibsEqualEarthFetchedAt === mosaic.fetchedAt) {
    return layerCache.gibsEqualEarthCanvas;
  }

  const outW = 960;
  const outH = 480;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const imgData = ctx.createImageData(outW, outH);
  const out = imgData.data;
  const src = mosaic.pixels;
  const srcSize = mosaic.size;
  const spanX = eeMaxX * 2;
  const spanY = eeMaxY * 2;

  for (let py = 0; py < outH; py++) {
    const ey = eeMaxY - ((py + 0.5) / outH) * spanY;
    for (let px = 0; px < outW; px++) {
      const ex = -eeMaxX + ((px + 0.5) / outW) * spanX;
      const geo = invertEqualEarth(ex, ey);
      if (!geo || Math.abs(geo.lat) > 84.5) continue;

      const latRad = geo.lat * DEG2RAD;
      const sinLat = Math.max(-0.996, Math.min(0.996, Math.sin(latRad)));
      const mx = Math.floor(((geo.lon + 180) / 360) * srcSize) % srcSize;
      const yFrac = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
      const my = Math.max(0, Math.min(srcSize - 1, Math.floor(yFrac * srcSize)));

      const sIdx = ((my * srcSize) + (mx < 0 ? mx + srcSize : mx)) * 4;
      const dIdx = (py * outW + px) * 4;
      out[dIdx] = src[sIdx];
      out[dIdx + 1] = src[sIdx + 1];
      out[dIdx + 2] = src[sIdx + 2];
      out[dIdx + 3] = 225;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (layerCache) {
    layerCache.gibsEqualEarthCanvas = canvas;
    layerCache.gibsEqualEarthFetchedAt = mosaic.fetchedAt;
  }
  return canvas;
}

export function renderSphericalGibsOverlay(ctx, cacheObj, mosaic, viewState) {
  if (!mosaic?.pixels || typeof document === 'undefined' || !ctx) return;

  const { lon0, lat0, cx, cy, R, width, height, isFast = false } = viewState;
  const bx = Math.max(0, Math.floor(cx - R));
  const by = Math.max(0, Math.floor(cy - R));
  const maxX = Math.min(width, Math.ceil(cx + R));
  const maxY = Math.min(height, Math.ceil(cy + R));
  const bw = maxX - bx;
  const bh = maxY - by;
  if (bw < 16 || bh < 16) return;

  const key = `gibs|${mosaic.fetchedAt}|${lon0.toFixed(2)}|${lat0.toFixed(2)}|${R.toFixed(1)}|${bw}x${bh}|${isFast ? 1 : 0}`;
  if (cacheObj.key === key && cacheObj.canvas) {
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cacheObj.canvas, bx, by, bw, bh);
    ctx.restore();
    return;
  }

  const maxSide = isFast ? 200 : 380;
  const scale = Math.min(isFast ? 0.34 : 0.60, maxSide / Math.max(bw, bh));
  const outW = Math.max(32, Math.round(bw * scale));
  const outH = Math.max(32, Math.round(bh * scale));

  if (!cacheObj.canvas) cacheObj.canvas = document.createElement('canvas');
  const offCanvas = cacheObj.canvas;
  if (offCanvas.width !== outW || offCanvas.height !== outH) {
    offCanvas.width = outW;
    offCanvas.height = outH;
  }
  const octx = offCanvas.getContext('2d');
  if (!octx) return;

  const imgData = octx.createImageData(outW, outH);
  const out = imgData.data;
  const src = mosaic.pixels;
  const srcSize = mosaic.size;

  const lam0 = lon0 * DEG2RAD;
  const phi0 = lat0 * DEG2RAD;
  const cosL0 = Math.cos(lam0);
  const sinL0 = Math.sin(lam0);
  const cosP0 = Math.cos(phi0);
  const sinP0 = Math.sin(phi0);
  const invR = 1 / R;
  const stepX = bw / outW;
  const stepY = bh / outH;

  for (let iy = 0; iy < outH; iy++) {
    const sy = by + (iy + 0.5) * stepY;
    const ny = (cy - sy) * invR;
    const ny2 = ny * ny;
    if (ny2 >= 1) continue;

    for (let ix = 0; ix < outW; ix++) {
      const sx = bx + (ix + 0.5) * stepX;
      const nx = (sx - cx) * invR;
      const r2 = nx * nx + ny2;
      if (r2 >= 0.999) continue;

      const nz = Math.sqrt(1 - r2);
      const uy = ny * cosP0 + nz * sinP0;
      const z1 = -ny * sinP0 + nz * cosP0;
      const ux = nx * cosL0 + z1 * sinL0;
      const uz = -nx * sinL0 + z1 * cosL0;

      const lat = Math.asin(Math.max(-1, Math.min(1, uy))) * RAD2DEG;
      if (lat > 84.5 || lat < -84.5) continue;

      const lon = Math.atan2(ux, uz) * RAD2DEG;
      const sinLat = Math.max(-0.996, Math.min(0.996, uy));
      const yFrac = 0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI);
      const my = Math.max(0, Math.min(srcSize - 1, (yFrac * srcSize) | 0));
      let mx = (((lon + 180) / 360) * srcSize) | 0;
      if (mx < 0) mx += srcSize;
      else if (mx >= srcSize) mx %= srcSize;

      const sIdx = (my * srcSize + mx) * 4;
      const dIdx = (iy * outW + ix) * 4;
      out[dIdx] = src[sIdx];
      out[dIdx + 1] = src[sIdx + 1];
      out[dIdx + 2] = src[sIdx + 2];
      out[dIdx + 3] = 225;
    }
  }

  octx.putImageData(imgData, 0, 0);
  cacheObj.key = key;

  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offCanvas, bx, by, bw, bh);
  ctx.restore();
}

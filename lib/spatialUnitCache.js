'use client';

/**
 * One-shot Transferable Web Worker cache for precomputing 3D unit-sphere vectors
 * of dense map layers (e.g., 10,533 data centers). Zero per-frame serialization overhead
 * and instant synchronous fallback when Workers are unavailable or arrays are small.
 */

const DEG2RAD = Math.PI / 180;
const vectorCache = new WeakMap();
let workerInstance = null;
let workerFailed = false;
let reqSeq = 1;
const pendingCallbacks = new Map();

function computeSync(points) {
  const n = points.length;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const lon = Number(points[i]?.lon);
    const lat = Number(points[i]?.lat);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      out[i * 3] = NaN;
      out[i * 3 + 1] = NaN;
      out[i * 3 + 2] = NaN;
      continue;
    }
    const phi = lat * DEG2RAD;
    const lam = lon * DEG2RAD;
    const cosPhi = Math.cos(phi);
    out[i * 3] = cosPhi * Math.sin(lam);
    out[i * 3 + 1] = Math.sin(phi);
    out[i * 3 + 2] = cosPhi * Math.cos(phi === phi ? lam : 0);
  }
  return out;
}

function getWorker() {
  if (workerFailed || typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (workerInstance) return workerInstance;
  try {
    workerInstance = new Worker('/workers/spatialIndexWorker.js');
    workerInstance.onmessage = (e) => {
      const { requestId, unitVectors } = e.data || {};
      const cb = pendingCallbacks.get(requestId);
      if (cb) {
        pendingCallbacks.delete(requestId);
        cb(unitVectors);
      }
    };
    workerInstance.onerror = () => {
      workerFailed = true;
      pendingCallbacks.forEach((cb) => cb(null));
      pendingCallbacks.clear();
      try { workerInstance.terminate(); } catch {}
      workerInstance = null;
    };
    return workerInstance;
  } catch {
    workerFailed = true;
    return null;
  }
}

export function getOrPrecomputeUnitVectors(points, onReady) {
  if (!Array.isArray(points) || points.length === 0) return null;
  const cached = vectorCache.get(points);
  if (cached && cached.length === points.length * 3) return cached;
  if (cached === 'pending') return null;

  // For small arrays (< 400 pts), sync computation is faster than worker wakeup (< 0.1ms)
  if (points.length < 400) {
    const syncBuf = computeSync(points);
    vectorCache.set(points, syncBuf);
    return syncBuf;
  }

  const worker = getWorker();
  if (!worker) {
    const syncBuf = computeSync(points);
    vectorCache.set(points, syncBuf);
    return syncBuf;
  }

  vectorCache.set(points, 'pending');
  const coords = new Float32Array(points.length * 2);
  for (let i = 0; i < points.length; i++) {
    coords[i * 2] = Number(points[i]?.lon);
    coords[i * 2 + 1] = Number(points[i]?.lat);
  }
  const requestId = reqSeq++;
  pendingCallbacks.set(requestId, (unitVectors) => {
    const result = unitVectors && unitVectors.length === points.length * 3 ? unitVectors : computeSync(points);
    vectorCache.set(points, result);
    if (typeof onReady === 'function') onReady(result);
  });
  try {
    worker.postMessage({ type: 'PRECOMPUTE_UNIT_VECTORS', requestId, coords }, [coords.buffer]);
  } catch {
    pendingCallbacks.delete(requestId);
    const syncBuf = computeSync(points);
    vectorCache.set(points, syncBuf);
    return syncBuf;
  }
  return null;
}

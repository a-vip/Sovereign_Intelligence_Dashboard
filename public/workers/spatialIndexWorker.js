/* Zero-copy off-main-thread 3D unit-sphere vector precomputation for large SovDash map layers */
const DEG2RAD = Math.PI / 180;

self.onmessage = function (e) {
  const msg = e.data;
  if (!msg || msg.type !== 'PRECOMPUTE_UNIT_VECTORS' || !msg.coords) return;
  const coords = msg.coords;
  const count = coords.length >> 1;
  const out = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const lon = coords[i * 2];
    const lat = coords[i * 2 + 1];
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
    out[i * 3 + 2] = cosPhi * Math.cos(lam);
  }

  self.postMessage(
    {
      type: 'UNIT_VECTORS_READY',
      requestId: msg.requestId,
      unitVectors: out
    },
    [out.buffer]
  );
};

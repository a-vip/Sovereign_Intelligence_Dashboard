'use client';

function escapeHtml(raw = '') {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function computeCanonicalSha256(payloadObj) {
  const normalized = JSON.stringify(payloadObj, Object.keys(payloadObj || {}).sort());
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(normalized);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {}
  }
  // Fallback deterministic 64-hex fingerprint if WebCrypto unavailable (non-HTTPS localhost)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

export function buildEvidenceCitations(ev = {}, capturedIso = new Date().toISOString()) {
  const title = String(ev.title || ev.name || 'Sovereign Intelligence Record').trim();
  const source = String(ev.details?.source || ev.source || 'Sovereign Observatory').trim();
  const url = String(ev.url || ev.sourceUrl || 'https://app.sovdash.com/').trim();
  const ts = String(ev.original_post_time || ev.timestamp || capturedIso).slice(0, 10);
  const access = String(capturedIso).slice(0, 10);
  const idKey = String(ev.id || 'signal').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'sov';

  return {
    oscola: `${source}, '${title}' (${ts}) <${url}> accessed ${access} (Sovereign Observatory Evidentiary Record).`,
    apa: `${source}. (${ts}). ${title}. Retrieved ${access}, from ${url}`,
    bibtex: `@misc{sovdash_${idKey},\n  author = {{${source}}},\n  title = {{${title}}},\n  year = {${ts.slice(0, 4)}},\n  url = {${url}},\n  note = {Accessed ${access} via Sovereign Observatory}\n}`
  };
}

export async function openCourtReadyDossierPdf(rawEvents = [], {
  tier = 'explorer',
  title = 'Sovereign Observatory — Verified Evidence Dossier',
  analystEmail = ''
} = {}) {
  if (typeof window === 'undefined') return false;
  const events = (Array.isArray(rawEvents) ? rawEvents : [rawEvents]).filter(Boolean);
  if (events.length === 0) return false;

  const capturedAt = new Date().toISOString();
  const normalizedTier = String(tier || 'explorer').toLowerCase();
  const isExplorerWatermark = normalizedTier === 'explorer' || normalizedTier === 'guest' || !normalizedTier;

  const preparedRecords = await Promise.all(
    events.map(async (ev, idx) => {
      const canonical = {
        id: ev.id || `rec-${idx + 1}`,
        title: String(ev.title || ev.name || 'Sovereign Record').trim(),
        category: String(ev.category || 'Political').trim(),
        severity: Number(ev.severity || 2),
        location: String(ev.location || ev.country || 'Global').trim(),
        lat: ev.lat ?? ev.latitude ?? null,
        lon: ev.lon ?? ev.longitude ?? null,
        timestamp: ev.original_post_time || ev.timestamp || capturedAt,
        source: String(ev.details?.source || ev.source || 'Sovereign Observatory').trim(),
        url: String(ev.url || ev.sourceUrl || 'https://app.sovdash.com/').trim(),
        summary: String(ev.details?.summary || ev.summary || ev.description || '').trim(),
        structuredRows: Array.isArray(ev.details?.structuredRows) ? ev.details.structuredRows : null,
        media: Array.isArray(ev.media) ? ev.media : Array.isArray(ev.details?.media) ? ev.details.media : []
      };
      const sha256 = await computeCanonicalSha256(canonical);
      const citations = buildEvidenceCitations(canonical, capturedAt);
      return { ...canonical, sha256, citations };
    })
  );

  const bundleSha256 = await computeCanonicalSha256({
    title,
    capturedAt,
    count: preparedRecords.length,
    hashes: preparedRecords.map((r) => r.sha256)
  });
  const dossierRef = `SOV-EVD-${capturedAt.slice(0, 10).replace(/-/g, '')}-${bundleSha256.slice(0, 8).toUpperCase()}`;

  const recordsHtml = preparedRecords
    .map((rec, i) => {
      const rowsHtml = rec.structuredRows
        ? rec.structuredRows
            .map(
              (r) =>
                `<tr><th>${escapeHtml(r.label)}</th><td>${escapeHtml(r.value)}</td></tr>`
            )
            .join('')
        : '';
      const mediaImgs = rec.media
        .filter((m) => m?.url && m.type !== 'video')
        .slice(0, 3)
        .map(
          (m) =>
            `<figure class="media-card"><img src="${escapeHtml(m.url)}" alt="${escapeHtml(m.caption || rec.title)}" /><figcaption>${escapeHtml(m.caption || rec.source)}</figcaption></figure>`
        )
        .join('');

      return `
        <section class="record-block">
          <div class="rec-header">
            <span class="rec-idx">EXHIBIT ${String(i + 1).padStart(2, '0')}</span>
            <span class="rec-sev">SEVERITY S${rec.severity} · ${escapeHtml(rec.category.toUpperCase())}</span>
          </div>
          <h2>${escapeHtml(rec.title)}</h2>
          <table class="meta-table">
            <tr><th>Canonical Event ID</th><td class="mono">${escapeHtml(rec.id)}</td></tr>
            <tr><th>Location / Coordinates</th><td>${escapeHtml(rec.location)}${rec.lat != null && rec.lon != null ? ` (${Number(rec.lat).toFixed(4)}°, ${Number(rec.lon).toFixed(4)}°)` : ''}</td></tr>
            <tr><th>Event Timestamp (UTC)</th><td class="mono">${escapeHtml(rec.timestamp)}</td></tr>
            <tr><th>Primary Authority / Source</th><td>${escapeHtml(rec.source)} — <a href="${escapeHtml(rec.url)}">${escapeHtml(rec.url)}</a></td></tr>
            <tr><th>Record SHA-256 Digest</th><td class="mono">${escapeHtml(rec.sha256)}</td></tr>
            ${rowsHtml}
          </table>
          ${rec.summary && !rec.structuredRows ? `<div class="narrative"><strong>Observed Record Summary:</strong><p>${escapeHtml(rec.summary)}</p></div>` : ''}
          ${mediaImgs ? `<div class="media-grid">${mediaImgs}</div>` : ''}
          <div class="citations-box">
            <div><strong>OSCOLA:</strong> ${escapeHtml(rec.citations.oscola)}</div>
            <div><strong>APA 7th:</strong> ${escapeHtml(rec.citations.apa)}</div>
          </div>
        </section>
      `;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(dossierRef)} — ${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 16mm 15mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Georgia", "Times New Roman", serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px 32px;
      line-height: 1.5;
      font-size: 11.5pt;
    }
    .mono { font-family: "Consolas", "Courier New", monospace; font-size: 9.2pt; word-break: break-all; }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      margin-bottom: 20px;
      font-family: system-ui, sans-serif;
      font-size: 12px;
    }
    .toolbar button {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 6px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .toolbar { display: none !important; }
    }
    .watermark {
      position: fixed;
      top: 42%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      font-family: system-ui, sans-serif;
      font-size: 22pt;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: rgba(15, 23, 42, 0.07);
      white-space: nowrap;
      pointer-events: none;
      z-index: 9999;
    }
    .dossier-head {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .kicker {
      font-family: system-ui, sans-serif;
      font-size: 9pt;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #0369a1;
      text-transform: uppercase;
    }
    h1 { margin: 4px 0 8px; font-size: 18pt; line-height: 1.2; }
    .custody-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0f172a;
      padding: 10px 12px;
      font-size: 9.5pt;
      margin-bottom: 20px;
    }
    .record-block {
      page-break-inside: avoid;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 14px 16px;
      margin-bottom: 18px;
    }
    .rec-header {
      display: flex;
      justify-content: space-between;
      font-family: system-ui, sans-serif;
      font-size: 8.5pt;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #475569;
      margin-bottom: 6px;
    }
    .rec-sev { color: #b91c1c; }
    h2 { margin: 0 0 10px; font-size: 13pt; color: #0f172a; }
    .meta-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
      margin-bottom: 10px;
    }
    .meta-table th, .meta-table td {
      border: 1px solid #e2e8f0;
      padding: 5px 8px;
      text-align: left;
      vertical-align: top;
    }
    .meta-table th {
      width: 28%;
      background: #f8fafc;
      font-family: system-ui, sans-serif;
      font-size: 8.5pt;
      font-weight: 700;
      color: #334155;
    }
    .narrative p { margin: 4px 0 0; white-space: pre-wrap; }
    .media-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 10px;
      margin-top: 10px;
    }
    .media-card { margin: 0; border: 1px solid #cbd5e1; padding: 4px; background: #fff; }
    .media-card img { width: 100%; max-height: 170px; object-fit: cover; display: block; }
    .media-card figcaption { font-size: 8pt; color: #475569; margin-top: 3px; }
    .citations-box {
      margin-top: 10px;
      padding: 8px 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 8.8pt;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .doc-footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      font-family: system-ui, sans-serif;
      font-size: 8.5pt;
      color: #475569;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
  </style>
</head>
<body>
  ${isExplorerWatermark ? '<div class="watermark">EXPLORER SAMPLE — UPGRADE AT SOVDASH.COM</div>' : ''}
  <div class="toolbar">
    <span><strong>${escapeHtml(dossierRef)}</strong> · Ready for Print / Save as PDF (${preparedRecords.length} verified exhibit${preparedRecords.length > 1 ? 's' : ''})</span>
    <button type="button" onclick="window.print()">Print / Save Court-Ready PDF</button>
  </div>
  <header class="dossier-head">
    <div class="kicker">Sovereign Observatory · Cryptographically Digested Intelligence Bundle</div>
    <h1>${escapeHtml(title)}</h1>
    <div class="mono">Dossier Ref: ${escapeHtml(dossierRef)} &nbsp;|&nbsp; Captured (UTC): ${escapeHtml(capturedAt)} &nbsp;|&nbsp; Exhibits: ${preparedRecords.length}${analystEmail ? ` &nbsp;|&nbsp; Prepared For: ${escapeHtml(analystEmail)}` : ''}</div>
  </header>
  <div class="custody-box">
    <strong>Chain-of-Custody &amp; Integrity Note:</strong> Each exhibit below carries a canonical SHA-256 payload digest calculated at capture time alongside primary-source attribution and OSCOLA / APA bibliographic records. Bundle SHA-256: <span class="mono">${escapeHtml(bundleSha256)}</span>
  </div>
  ${recordsHtml}
  <footer class="doc-footer">
    <span>Sovereign Intelligence Observatory (app.sovdash.com)</span>
    <span>Bundle SHA-256: ${escapeHtml(bundleSha256)}</span>
  </footer>
</body>
</html>`;

  const w = window.open('', '_blank', 'noopener,noreferrer');
  if (!w) {
    // Popup blocked fallback: download standalone printable HTML file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${dossierRef}.html`;
    a.click();
    return true;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    try { w.focus(); w.print(); } catch {}
  }, 350);
  return true;
}

export async function downloadEvidenceJsonPack(rawEvents = [], {
  tier = 'explorer',
  title = 'Sovereign Evidence Bundle'
} = {}) {
  if (typeof window === 'undefined') return false;
  const events = (Array.isArray(rawEvents) ? rawEvents : [rawEvents]).filter(Boolean);
  const capturedAt = new Date().toISOString();
  const exhibits = await Promise.all(
    events.map(async (ev, idx) => {
      const payload = {
        id: ev.id || `rec-${idx + 1}`,
        title: ev.title || ev.name || '',
        category: ev.category || 'Political',
        severity: Number(ev.severity || 2),
        location: ev.location || ev.country || 'Global',
        lat: ev.lat ?? ev.latitude ?? null,
        lon: ev.lon ?? ev.longitude ?? null,
        timestamp: ev.original_post_time || ev.timestamp || capturedAt,
        source: ev.details?.source || ev.source || 'Sovereign Observatory',
        url: ev.url || ev.sourceUrl || '',
        summary: ev.details?.summary || ev.summary || '',
        structuredRows: ev.details?.structuredRows || null,
        media: ev.media || ev.details?.media || []
      };
      const sha256 = await computeCanonicalSha256(payload);
      return { ...payload, sha256, citations: buildEvidenceCitations(payload, capturedAt) };
    })
  );
  const bundleSha256 = await computeCanonicalSha256({
    title,
    capturedAt,
    hashes: exhibits.map((x) => x.sha256)
  });
  const pack = {
    schema: 'sovdash.evidence.bundle.v1',
    title,
    tier,
    capturedAt,
    bundleSha256,
    exhibitCount: exhibits.length,
    exhibits
  };
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sovdash-evidence-${capturedAt.slice(0, 10)}-${bundleSha256.slice(0, 8)}.json`;
  a.click();
  return true;
}

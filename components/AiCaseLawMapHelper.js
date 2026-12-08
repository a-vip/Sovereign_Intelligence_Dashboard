'use client';

import React from 'react';
import { Scale, BookOpen } from 'lucide-react';

export const CASE_LAW_DOMAIN_COLORS = {
  'AI Copyright & Training Data': '#f59e0b',
  'Algorithmic Fairness & Rights': '#a855f7',
  'Surveillance & Biometrics': '#ef4444',
  'Liability, Safety & Agency': '#06b6d4',
  'Platform & Speech Algorithms': '#3b82f6',
  'Data Protection & Cross-Border': '#10b981',
  'Constitutional & Public AI': '#ec4899'
};

export function getCaseLawDomainColor(domain) {
  return CASE_LAW_DOMAIN_COLORS[domain] || '#f59e0b';
}

export function matchesCaseLawQuickFilter(item, filter = 'all') {
  if (!item) return false;
  switch (filter) {
    case 'apex':
      return item.courtTier === 'Apex / Constitutional';
    case 'globalSouth':
      return Boolean(item.globalSouth);
    case 'copyright':
      return item.domain === 'AI Copyright & Training Data';
    case 'biometrics':
      return item.domain === 'Surveillance & Biometrics';
    case 'fairness':
      return item.domain === 'Algorithmic Fairness & Rights';
    case 'constitutional':
      return item.domain === 'Constitutional & Public AI';
    case 'liability':
      return item.domain === 'Liability, Safety & Agency' || item.domain === 'Platform & Speech Algorithms';
    case 'all':
    default:
      return true;
  }
}

/**
 * Gently disperses clustered landmark rulings sharing dense judicial hubs
 * (e.g., Washington D.C., San Francisco, New York, London, Brussels, Nairobi, Brasília)
 * so every pin remains individually distinguishable and clickable/tappable.
 */
export function disperseCaseLawCoords(cases = []) {
  if (!Array.isArray(cases)) return [];
  const buckets = new Map();
  const keyFor = (lat, lon) => `${Math.round(Number(lat) * 4)}:${Math.round(Number(lon) * 4)}`;

  for (const c of cases) {
    const k = keyFor(c.lat, c.lon);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(c);
  }

  const out = [];
  for (const group of buckets.values()) {
    if (group.length === 1) {
      const c = group[0];
      out.push({
        ...c,
        rawLat: Number(c.lat),
        rawLon: Number(c.lon),
        displayLat: Number(c.lat),
        displayLon: Number(c.lon)
      });
      continue;
    }

    const total = group.length;
    group.forEach((c, idx) => {
      const ring = idx === 0 ? 0 : Math.floor((idx - 1) / 6) + 1;
      const angle = (idx * 2.399963229728653) % (Math.PI * 2);
      const radiusDeg = ring === 0 ? 0 : 0.72 + (ring - 1) * 0.55 + Math.min(total, 12) * 0.03;
      const baseLat = Number(c.lat);
      const baseLon = Number(c.lon);
      const cosLat = Math.max(0.35, Math.cos((baseLat * Math.PI) / 180));
      const dLat = Math.sin(angle) * radiusDeg;
      const dLon = (Math.cos(angle) * radiusDeg) / cosLat;

      out.push({
        ...c,
        rawLat: baseLat,
        rawLon: baseLon,
        displayLat: Math.max(-82, Math.min(82, baseLat + dLat)),
        displayLon: ((baseLon + dLon + 540) % 360) - 180
      });
    });
  }
  return out;
}

/**
 * Draws a crisp judicial diamond pin onto any 2D Canvas context.
 * Apex / Constitutional rulings feature an illuminated double gold seal ring;
 * Global South rulings feature an emerald compass pip at the southern vertex.
 */
export function drawCaseLawPinCanvas(ctx, x, y, item, options = {}) {
  const {
    scale = 1,
    isSelected = false,
    isHovered = false,
    lightBackground = false
  } = options;

  const isApex = item?.courtTier === 'Apex / Constitutional';
  const isGlobalSouth = Boolean(item?.globalSouth);
  const fill = getCaseLawDomainColor(item?.domain);

  let r = (isApex ? 8.6 : 6.9) * scale;
  if (isHovered || isSelected) r *= 1.25;

  ctx.save();
  ctx.translate(x, y);

  if (isApex || isSelected || isHovered) {
    ctx.beginPath();
    ctx.moveTo(0, -(r + 3.4));
    ctx.lineTo(r + 3.4, 0);
    ctx.lineTo(0, r + 3.4);
    ctx.lineTo(-(r + 3.4), 0);
    ctx.closePath();
    ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = isSelected || isHovered ? 2.2 : 1.4;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r, 0);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();

  ctx.lineWidth = Math.max(1.3, 1.6 * scale);
  ctx.strokeStyle = isApex ? '#fef08a' : (lightBackground ? '#0f172a' : '#f8fafc');
  ctx.stroke();

  const inner = r * 0.34;
  ctx.beginPath();
  ctx.moveTo(0, -inner);
  ctx.lineTo(inner, 0);
  ctx.lineTo(0, inner);
  ctx.lineTo(-inner, 0);
  ctx.closePath();
  ctx.fillStyle = isApex ? '#fef9c3' : 'rgba(255,255,255,0.9)';
  ctx.fill();

  if (isGlobalSouth) {
    ctx.beginPath();
    ctx.arc(0, r - 0.5, Math.max(2.1, 2.3 * scale), 0, Math.PI * 2);
    ctx.fillStyle = '#34d399';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#064e3b';
    ctx.stroke();
  }

  ctx.restore();
}

const billboardCache = new Map();

export function createCaseLawBillboardCanvas(item, size = 34) {
  const key = `${item?.domain || 'default'}|${item?.courtTier === 'Apex / Constitutional' ? 'A' : 'S'}|${item?.globalSouth ? 'GS' : 'N'}|${size}`;
  if (billboardCache.has(key)) return billboardCache.get(key);
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawCaseLawPinCanvas(ctx, size / 2, size / 2, item, { scale: size / 28, lightBackground: false });
  billboardCache.set(key, canvas);
  return canvas;
}

const QUICK_FILTERS = [
  { id: 'all', label: 'All Rulings' },
  { id: 'apex', label: 'Apex / Supreme' },
  { id: 'globalSouth', label: 'Global South' },
  { id: 'copyright', label: 'AI Copyright' },
  { id: 'biometrics', label: 'Biometrics' },
  { id: 'fairness', label: 'Rights & Fairness' },
  { id: 'constitutional', label: 'Constitutional' }
];

export function AiCaseLawLegendBar({
  activeFilter = 'all',
  onFilterChange,
  totalCount = 0,
  visibleCount = 0,
  apexCount = 0,
  globalSouthCount = 0,
  onOpenWidget,
  topOffsetPx = 54,
  isLight = false
}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: `${topOffsetPx}px`,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 24,
        maxWidth: 'calc(100% - 20px)',
        pointerEvents: 'auto'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '5px 10px',
          borderRadius: '11px',
          background: isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(9, 15, 30, 0.90)',
          border: isLight ? '1px solid rgba(148, 163, 184, 0.7)' : '1px solid rgba(245, 158, 11, 0.42)',
          color: isLight ? '#0f172a' : '#f1f5f9',
          backdropFilter: 'blur(12px)',
          boxShadow: isLight ? '0 8px 24px rgba(15, 23, 42, 0.14)' : '0 10px 28px rgba(0, 0, 0, 0.55)',
          maxWidth: '100%'
        }}
      >
        {/* Title pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            paddingRight: '8px',
            borderRight: isLight ? '1px solid rgba(148, 163, 184, 0.4)' : '1px solid rgba(245, 158, 11, 0.28)',
            flexShrink: 0
          }}
        >
          <Scale size={14} color="#f59e0b" />
          <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
            AI PRECEDENTS
          </span>
          <span
            style={{
              padding: '2px 6px',
              borderRadius: '5px',
              fontSize: '10px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontWeight: 700,
              background: 'rgba(245, 158, 11, 0.18)',
              color: isLight ? '#b45309' : '#fbbf24',
              border: '1px solid rgba(245, 158, 11, 0.35)'
            }}
          >
            {visibleCount}/{totalCount}
          </span>
        </div>

        {/* Scrollable quick-filter chips */}
        <div
          className="no-scrollbar"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            overflowX: 'auto',
            maxWidth: '58vw',
            padding: '1px 0'
          }}
        >
          {QUICK_FILTERS.map((f) => {
            const active = activeFilter === f.id;
            const chipBg = active
              ? f.id === 'globalSouth'
                ? '#10b981'
                : '#f59e0b'
              : isLight
                ? 'rgba(241, 245, 249, 0.95)'
                : 'rgba(30, 41, 59, 0.85)';
            const chipColor = active ? '#090f1d' : isLight ? '#334155' : '#cbd5e1';
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterChange && onFilterChange(f.id)}
                style={{
                  padding: '4px 9px',
                  borderRadius: '7px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  cursor: 'pointer',
                  border: active ? '1px solid transparent' : (isLight ? '1px solid #cbd5e1' : '1px solid rgba(71, 85, 105, 0.65)'),
                  background: chipBg,
                  color: chipColor,
                  transition: 'all 0.15s ease'
                }}
              >
                {f.label}
                {f.id === 'apex' && apexCount > 0 ? ` (${apexCount})` : ''}
                {f.id === 'globalSouth' && globalSouthCount > 0 ? ` (${globalSouthCount})` : ''}
              </button>
            );
          })}
        </div>

        {/* Dossiers CTA */}
        {onOpenWidget && (
          <button
            type="button"
            onClick={onOpenWidget}
            title="Open Full AI Case Law Dossiers & Export"
            style={{
              marginLeft: '2px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 9px',
              borderRadius: '7px',
              fontSize: '10.5px',
              fontWeight: 800,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              cursor: 'pointer',
              background: 'rgba(245, 158, 11, 0.16)',
              color: isLight ? '#b45309' : '#fbbf24',
              border: '1px solid rgba(245, 158, 11, 0.45)'
            }}
          >
            <BookOpen size={12} />
            <span>Dossiers</span>
          </button>
        )}
      </div>
    </div>
  );
}

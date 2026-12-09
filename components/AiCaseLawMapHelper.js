'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Scale, BookOpen, ChevronDown, ChevronUp, Minimize2, Maximize2, X, HelpCircle, GripHorizontal, RotateCcw } from 'lucide-react';

export const CASE_LAW_DOMAIN_COLORS = {
  'AI Copyright & Training Data': '#f59e0b',
  'Algorithmic Fairness & Rights': '#a855f7',
  'Surveillance & Biometrics': '#ef4444',
  'Liability, Safety & Agency': '#06b6d4',
  'Platform & Speech Algorithms': '#3b82f6',
  'Data Protection & Cross-Border': '#10b981',
  'Constitutional & Public AI': '#ec4899'
};

export const CASE_LAW_DOMAIN_KEY = [
  { id: 'copyright', domain: 'AI Copyright & Training Data', label: 'AI Copyright', color: '#f59e0b' },
  { id: 'fairness', domain: 'Algorithmic Fairness & Rights', label: 'Fairness & Rights', color: '#a855f7' },
  { id: 'biometrics', domain: 'Surveillance & Biometrics', label: 'Biometrics', color: '#ef4444' },
  { id: 'liability', domain: 'Liability, Safety & Agency', label: 'Liability & Safety', color: '#06b6d4' },
  { id: 'speech', domain: 'Platform & Speech Algorithms', label: 'Platforms & Speech', color: '#3b82f6' },
  { id: 'data', domain: 'Data Protection & Cross-Border', label: 'Data Protection', color: '#10b981' },
  { id: 'constitutional', domain: 'Constitutional & Public AI', label: 'Constitutional AI', color: '#ec4899' }
];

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
      return item.domain === 'Liability, Safety & Agency';
    case 'speech':
      return item.domain === 'Platform & Speech Algorithms';
    case 'data':
      return item.domain === 'Data Protection & Cross-Border';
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
 * - Inner fill color = Legal Domain (see CASE_LAW_DOMAIN_KEY)
 * - Outer gold double-diamond seal = Apex / Supreme / Constitutional Court
 * - Emerald bottom marker pip = Global South Precedent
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
    ctx.strokeStyle =
      isSelected || isHovered
        ? (lightBackground ? '#0f172a' : '#ffffff')
        : (lightBackground ? '#b45309' : 'rgba(250, 204, 21, 0.92)');
    ctx.lineWidth = isSelected || isHovered ? 2.2 : 1.65;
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

  ctx.lineWidth = Math.max(1.4, 1.6 * scale);
  ctx.strokeStyle = lightBackground ? '#0f172a' : (isApex ? '#fef08a' : '#f8fafc');
  ctx.stroke();

  const inner = r * 0.34;
  ctx.beginPath();
  ctx.moveTo(0, -inner);
  ctx.lineTo(inner, 0);
  ctx.lineTo(0, inner);
  ctx.lineTo(-inner, 0);
  ctx.closePath();
  ctx.fillStyle = isApex ? '#fef9c3' : 'rgba(255,255,255,0.92)';
  ctx.fill();

  if (isGlobalSouth) {
    ctx.beginPath();
    ctx.arc(0, r - 0.3, Math.max(2.2, 2.5 * scale), 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = lightBackground ? '#064e3b' : '#ecfdf5';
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
  { id: 'all', label: 'All' },
  { id: 'apex', label: 'Apex' },
  { id: 'globalSouth', label: 'Global South' },
  { id: 'copyright', label: 'Copyright' },
  { id: 'biometrics', label: 'Biometrics' },
  { id: 'fairness', label: 'Rights' },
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
  const [minimized, setMinimized] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingBar, setIsDraggingBar] = useState(false);
  const dragStartRef = useRef({ px: 0, py: 0, ox: 0, oy: 0 });

  useEffect(() => {
    if (!isDraggingBar) return;
    const onMove = (e) => {
      const dx = e.clientX - dragStartRef.current.px;
      const dy = e.clientY - dragStartRef.current.py;
      const maxX = typeof window !== 'undefined' ? Math.max(80, Math.round(window.innerWidth * 0.44)) : 420;
      const maxY = typeof window !== 'undefined' ? Math.max(180, window.innerHeight - 160) : 500;
      setDragOffset({
        x: Math.max(-maxX, Math.min(maxX, dragStartRef.current.ox + dx)),
        y: Math.max(-36, Math.min(maxY, dragStartRef.current.oy + dy))
      });
    };
    const onUp = () => setIsDraggingBar(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDraggingBar]);

  const startBarDrag = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    setIsDraggingBar(true);
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      ox: dragOffset.x,
      oy: dragOffset.y
    };
  };

  const shellBg = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(9, 15, 30, 0.92)';
  const shellBorder = isLight ? '1px solid #cbd5e1' : '1px solid rgba(245, 158, 11, 0.42)';
  const ink = isLight ? '#0f172a' : '#f1f5f9';
  const muted = isLight ? '#475569' : '#94a3b8';
  const pillBg = isLight ? '#f1f5f9' : 'rgba(30, 41, 59, 0.85)';
  const pillBorder = isLight ? '1px solid #cbd5e1' : '1px solid rgba(71, 85, 105, 0.65)';
  const shadow = isLight ? '0 8px 24px rgba(15, 23, 42, 0.14)' : '0 10px 28px rgba(0, 0, 0, 0.55)';

  if (dismissed) {
    return (
      <div
        style={{
          position: 'absolute',
          top: `${topOffsetPx}px`,
          left: '12px',
          zIndex: 24,
          pointerEvents: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => {
            setDismissed(false);
            setMinimized(false);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 10px',
            borderRadius: '9px',
            background: shellBg,
            border: shellBorder,
            color: ink,
            fontSize: '10.5px',
            fontWeight: 700,
            boxShadow: shadow,
            backdropFilter: 'blur(10px)',
            cursor: 'pointer'
          }}
        >
          <Scale size={13} color={isLight ? '#b45309' : '#f59e0b'} />
          <span>Case Law Key ({visibleCount})</span>
        </button>
      </div>
    );
  }

  if (minimized) {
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
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 9px',
            borderRadius: '999px',
            background: shellBg,
            border: shellBorder,
            color: ink,
            backdropFilter: 'blur(10px)',
            boxShadow: shadow
          }}
        >
          <Scale size={13} color={isLight ? '#b45309' : '#fbbf24'} />
          <span style={{ fontSize: '10.5px', fontWeight: 800, whiteSpace: 'nowrap' }}>
            AI Cases ({visibleCount}/{totalCount})
          </span>
          <button
            type="button"
            onClick={() => {
              setMinimized(false);
              setShowKey(true);
            }}
            style={{
              padding: '2px 7px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 700,
              background: pillBg,
              border: pillBorder,
              color: ink,
              cursor: 'pointer'
            }}
          >
            Key &amp; Filters ▾
          </button>
          {onOpenWidget && (
            <button
              type="button"
              onClick={onOpenWidget}
              style={{
                padding: '2px 7px',
                borderRadius: '999px',
                fontSize: '10px',
                fontWeight: 700,
                background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.2)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                color: isLight ? '#92400e' : '#fbbf24',
                cursor: 'pointer'
              }}
            >
              Archive
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand AI Case Law Bar"
            title="Expand"
            style={{
              padding: '2px',
              border: 'none',
              background: 'transparent',
              color: muted,
              cursor: 'pointer',
              display: 'inline-flex'
            }}
          >
            <Maximize2 size={12} />
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Hide AI Case Law Bar"
            title="Hide Bar"
            style={{
              padding: '2px',
              border: 'none',
              background: 'transparent',
              color: muted,
              cursor: 'pointer',
              display: 'inline-flex'
            }}
          >
            <X size={12} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: `${topOffsetPx}px`,
        left: '50%',
        transform: `translate(calc(-50% + ${dragOffset.x}px), ${dragOffset.y}px)`,
        zIndex: 1001,
        maxWidth: 'calc(100% - 20px)',
        pointerEvents: 'auto'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '6px 10px',
          borderRadius: '11px',
          background: shellBg,
          border: shellBorder,
          color: ink,
          backdropFilter: 'blur(12px)',
          boxShadow: shadow,
          maxWidth: '100%'
        }}
      >
        {/* Main Control Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            rowGap: '5px',
            maxWidth: '100%',
            flexWrap: 'wrap'
          }}
        >
          {/* Draggable Grip & Compact Title Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              paddingRight: '7px',
              borderRight: isLight ? '1px solid #cbd5e1' : '1px solid rgba(245, 158, 11, 0.28)',
              flexShrink: 0
            }}
          >
            <span
              onPointerDown={startBarDrag}
              title="Drag AI Case Law bar anywhere on screen"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                padding: '2px',
                cursor: isDraggingBar ? 'grabbing' : 'grab',
                touchAction: 'none',
                color: muted,
                userSelect: 'none'
              }}
            >
              <GripHorizontal size={13} />
            </span>
            <Scale size={13} color={isLight ? '#b45309' : '#f59e0b'} />
            <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>
              CASES
            </span>
            <span
              style={{
                padding: '1px 6px',
                borderRadius: '5px',
                fontSize: '10px',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontWeight: 700,
                background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.18)',
                color: isLight ? '#92400e' : '#fbbf24',
                border: isLight ? '1px solid #fcd34d' : '1px solid rgba(245, 158, 11, 0.35)'
              }}
            >
              {visibleCount}/{totalCount}
            </span>
          </div>

          {/* Scrollable Quick Filter Chips (zero visible scrollbar) */}
          <div
            className="sov-hide-scroll"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              overflowX: 'auto',
              flex: '1 1 200px',
              minWidth: 0
            }}
          >
            {QUICK_FILTERS.map((f) => {
              const active = activeFilter === f.id;
              const chipBg = active
                ? f.id === 'globalSouth'
                  ? (isLight ? '#059669' : '#10b981')
                  : (isLight ? '#d97706' : '#f59e0b')
                : pillBg;
              const chipColor = active ? (isLight ? '#ffffff' : '#090f1d') : (isLight ? '#1e293b' : '#cbd5e1');
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange && onFilterChange(f.id)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '10px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    cursor: 'pointer',
                    border: active ? '1px solid transparent' : pillBorder,
                    background: chipBg,
                    color: chipColor
                  }}
                >
                  {f.label}
                  {f.id === 'apex' && apexCount > 0 ? ` (${apexCount})` : ''}
                  {f.id === 'globalSouth' && globalSouthCount > 0 ? ` (${globalSouthCount})` : ''}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Key Toggle, Archive CTA, Minimize, Close */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              title="Toggle Map Symbol & Domain Key"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 8px',
                borderRadius: '6px',
                fontSize: '10px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                background: showKey ? (isLight ? '#0284c7' : 'rgba(56, 189, 248, 0.25)') : pillBg,
                color: showKey ? (isLight ? '#ffffff' : '#7dd3fc') : ink,
                border: showKey ? '1px solid #0284c7' : pillBorder
              }}
            >
              <HelpCircle size={11} />
              <span>Key</span>
              {showKey ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>

            {onOpenWidget && (
              <button
                type="button"
                onClick={onOpenWidget}
                title="Open Full AI Case Law Dossiers & Export"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '3px 8px',
                  borderRadius: '6px',
                  fontSize: '10px',
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.16)',
                  color: isLight ? '#92400e' : '#fbbf24',
                  border: isLight ? '1px solid #f59e0b' : '1px solid rgba(245, 158, 11, 0.45)'
                }}
              >
                <BookOpen size={11} />
                <span>Dossiers</span>
              </button>
            )}

            {(dragOffset.x !== 0 || dragOffset.y !== 0) && (
              <button
                type="button"
                onClick={() => setDragOffset({ x: 0, y: 0 })}
                aria-label="Reset Case Law bar position"
                title="Reset bar position"
                style={{
                  padding: '3px 5px',
                  borderRadius: '6px',
                  background: pillBg,
                  border: pillBorder,
                  color: muted,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                <RotateCcw size={11} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize AI Case Law Bar"
              title="Minimize Bar"
              style={{
                padding: '3px 5px',
                borderRadius: '6px',
                background: pillBg,
                border: pillBorder,
                color: muted,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <Minimize2 size={11} />
            </button>

            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Hide AI Case Law Bar"
              title="Hide Bar"
              style={{
                padding: '3px 5px',
                borderRadius: '6px',
                background: pillBg,
                border: pillBorder,
                color: muted,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <X size={11} />
            </button>
          </div>
        </div>

        {/* Expandable Visual Map Key (Shapes, Borders & 7 Domain Colors) */}
        {showKey && (
          <div
            style={{
              borderTop: isLight ? '1px solid #e2e8f0' : '1px solid rgba(71, 85, 105, 0.45)',
              paddingTop: '6px',
              display: 'flex',
              flexDirection: 'column',
              gap: '5px'
            }}
          >
            {/* Row 1: Symbol Anatomy */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', fontSize: '10px', color: muted }}>
              <span style={{ fontWeight: 800, color: ink, fontFamily: 'var(--font-jetbrains-fallback)' }}>PIN ANATOMY:</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    transform: 'rotate(45deg)',
                    background: '#f59e0b',
                    border: `1.5px solid ${isLight ? '#0f172a' : '#fff'}`,
                    outline: `1.5px solid ${isLight ? '#b45309' : '#fde047'}`,
                    outlineOffset: '1.5px'
                  }}
                />
                <span>
                  <strong style={{ color: ink }}>Gold Outer Seal</strong> = Apex / Supreme Court
                </span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '9px',
                    height: '9px',
                    transform: 'rotate(45deg)',
                    background: '#38bdf8',
                    border: `1.5px solid ${isLight ? '#0f172a' : '#fff'}`
                  }}
                />
                <span>
                  <strong style={{ color: ink }}>Standard Diamond</strong> = Appellate / Regulatory
                </span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: '#10b981',
                    border: '1px solid #064e3b'
                  }}
                />
                <span>
                  <strong style={{ color: ink }}>Emerald Bottom Dot</strong> = Global South Precedent
                </span>
              </span>
            </div>

            {/* Row 2: Clickable Domain Color Key */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '10px', fontWeight: 800, color: ink, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                FILL COLOR:
              </span>
              {CASE_LAW_DOMAIN_KEY.map((d) => {
                const isActiveDom = activeFilter === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onFilterChange && onFilterChange(isActiveDom ? 'all' : d.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '2px 7px',
                      borderRadius: '5px',
                      fontSize: '10px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: isActiveDom ? (isLight ? '#e0f2fe' : 'rgba(56, 189, 248, 0.2)') : pillBg,
                      border: isActiveDom ? '1px solid #0284c7' : pillBorder,
                      color: ink
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-block',
                        width: '7px',
                        height: '7px',
                        transform: 'rotate(45deg)',
                        background: d.color,
                        border: `1px solid ${isLight ? '#0f172a' : '#ffffff'}`,
                        flexShrink: 0
                      }}
                    />
                    <span>{d.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

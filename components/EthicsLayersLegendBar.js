'use client';

import React, { useState, useEffect } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp, Minimize2, Maximize2, X } from 'lucide-react';

/**
 * Draws a layer-distinct geometric marker on 2D/Vector Canvas so overlapping
 * AI Ethics & Society overlays remain immediately distinguishable at a glance:
 *  - censorship       -> concentric pulse bullseye circle
 *  - environmental    -> inverted hydro-stress triangle / basin prism
 *  - biometricWelfare -> target iris double-ring circle
 *  - aiLabor          -> solid 6-sided hexagon hub
 */
export function drawEthicsLayerPinCanvas(ctx, kind, x, y, radius, color, lightBackground = false) {
  const strokeMain = lightBackground ? '#0f172a' : '#ffffff';
  const r = Math.max(4.5, radius || 6);

  ctx.save();
  ctx.translate(x, y);

  // Subtle ambient halo
  ctx.beginPath();
  ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2);
  ctx.fillStyle = `${color}28`;
  ctx.fill();

  if (kind === 'aiLabor') {
    // 6-sided hexagon hub for RLHF & content moderation labor centers
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = Math.cos(a) * (r + 0.6);
      const py = Math.sin(a) * (r + 0.6);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = strokeMain;
    ctx.stroke();

    // Inner bright core bar
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.8, r * 0.34), 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  } else if (kind === 'biometricWelfare') {
    // Double-ringed iris / eye target for Biometrics & Welfare algorithms
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = strokeMain;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = strokeMain;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  } else if (kind === 'environmental') {
    // Exact circular-bottom water droplet icon matching the Env. Justice legend key (ShapeGlyph viewBox 12x12)
    // Scaled from path: M6 1.1 C6 1.1 2.2 5.4 2.2 7.6 A3.8 3.8 0 0 0 9.8 7.6 C9.8 5.4 6 1.1 6 1.1 Z
    const s = (r * 2.15) / 12;
    const tx = (px) => (px - 6) * s;
    const ty = (py) => (py - 6.3) * s;
    ctx.beginPath();
    ctx.moveTo(tx(6), ty(1.1));
    ctx.bezierCurveTo(tx(6), ty(1.1), tx(2.2), ty(5.4), tx(2.2), ty(7.6));
    ctx.arc(tx(6), ty(7.6), 3.8 * s, Math.PI, 0, true);
    ctx.bezierCurveTo(tx(9.8), ty(5.4), tx(6), ty(1.1), tx(6), ty(1.1));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.21);
    ctx.strokeStyle = strokeMain;
    ctx.stroke();

    // Specular highlight matching legend glyph circle (4.6, 7.2, r=1.05)
    ctx.beginPath();
    ctx.arc(tx(4.6), ty(7.2), Math.max(1.1, 1.05 * s), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();
  } else {
    // Censorship (OONI / IODA): solid circle + outer segmented signal ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = strokeMain;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r + 2.4, 0, Math.PI * 2);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  ctx.restore();
}

const ethicsBillboardCache = new Map();

export function createEthicsBillboardCanvas(kind, color, size = 32) {
  const key = `${kind}|${color}|${size}`;
  if (ethicsBillboardCache.has(key)) return ethicsBillboardCache.get(key);
  if (typeof document === 'undefined') return null;

  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawEthicsLayerPinCanvas(ctx, kind, size / 2, size / 2, size * 0.25, color, true);
  ethicsBillboardCache.set(key, canvas);
  return canvas;
}

const LAYER_META = [
  {
    key: 'aiLaborEnabled',
    kind: 'aiLabor',
    title: 'AI Labor & RLHF Hubs',
    shapeLabel: 'Hexagon',
    items: [
      { color: '#ef4444', label: 'S5 Trauma / Crisis Quotas' },
      { color: '#f43f5e', label: 'S5 Union & Wage Suits' },
      { color: '#ec4899', label: 'High-Turnover BPO / Subcontractor' },
      { color: '#f59e0b', label: '1099 Misclassification / NDA' },
      { color: '#38bdf8', label: 'STEM / Freelance Protected' },
      { color: '#10b981', label: 'Salaried Impact-Sourcing' }
    ]
  },
  {
    key: 'biometricWelfareEnabled',
    kind: 'biometricWelfare',
    title: 'Biometrics & Welfare AI',
    shapeLabel: 'Iris Ring',
    items: [
      { color: '#ef4444', label: 'S5 Struck Down / Mass Biometrics' },
      { color: '#f97316', label: 'Active Policing / Welfare Risk' },
      { color: '#a855f7', label: 'Border / Iris / Emotion AI' },
      { color: '#facc15', label: 'Under Civil Society Audit' },
      { color: '#38bdf8', label: 'National Digital ID Gate' },
      { color: '#10b981', label: 'Enforced DPA / Court Ban' }
    ]
  },
  {
    key: 'envJusticeEnabled',
    kind: 'environmental',
    title: 'Env. Justice (Water & CO2)',
    shapeLabel: 'Water Drop',
    items: [
      { color: '#ef4444', label: 'Extreme Water Stress (>80%)' },
      { color: '#f97316', label: 'High Stress / Fossil Grid' },
      { color: '#38bdf8', label: 'Moderate Compute Load' },
      { color: '#10b981', label: 'Hydro / Low-Carbon Grid' }
    ]
  },
  {
    key: 'censorshipEnabled',
    kind: 'censorship',
    title: 'Censorship (OONI / IODA)',
    shapeLabel: 'Pulse Ring',
    items: [
      { color: '#f43f5e', label: 'S5 Mass Blocks / Outages' },
      { color: '#f97316', label: 'S4 Severe IM / Web Filtering' },
      { color: '#facc15', label: 'S3 Elevated Anomalies' },
      { color: '#a855f7', label: 'S2 Localized Interference' }
    ]
  }
];

function ShapeGlyph({ kind, color, stroke }) {
  if (kind === 'aiLabor') {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" style={{ flexShrink: 0 }}>
        <polygon points="6,1 10.5,3.5 10.5,8.5 6,11 1.5,8.5 1.5,3.5" fill={color} stroke={stroke} strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'environmental') {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" style={{ flexShrink: 0 }}>
        <path
          d="M6 1.1 C6 1.1 2.2 5.4 2.2 7.6 A3.8 3.8 0 0 0 9.8 7.6 C9.8 5.4 6 1.1 6 1.1 Z"
          fill={color}
          stroke={stroke}
          strokeWidth="1.15"
        />
        <circle cx="4.6" cy="7.2" r="1.05" fill="rgba(255,255,255,0.75)" />
      </svg>
    );
  }
  if (kind === 'biometricWelfare') {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" style={{ flexShrink: 0 }}>
        <circle cx="6" cy="6" r="4.6" fill={color} stroke={stroke} strokeWidth="1.2" />
        <circle cx="6" cy="6" r="1.9" fill={stroke} />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" style={{ flexShrink: 0 }}>
      <circle cx="6" cy="6" r="3.4" fill={color} stroke={stroke} strokeWidth="1.1" />
      <circle cx="6" cy="6" r="5.2" fill="none" stroke={color} strokeWidth="1" />
    </svg>
  );
}

export default function EthicsLayersLegendBar({
  censorshipEnabled = false,
  envJusticeEnabled = false,
  biometricWelfareEnabled = false,
  aiLaborEnabled = false,
  isLight = false,
  isCompact = false,
  bottomOffsetPx = 58
}) {
  const [expanded, setExpanded] = useState(!isCompact);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setExpanded(!isCompact);
  }, [isCompact]);

  const flags = {
    censorshipEnabled,
    envJusticeEnabled,
    biometricWelfareEnabled,
    aiLaborEnabled
  };

  const activeLayers = LAYER_META.filter((l) => flags[l.key]);
  if (activeLayers.length === 0) return null;

  const bg = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(9, 15, 30, 0.92)';
  const border = isLight ? '1px solid #cbd5e1' : '1px solid rgba(56, 189, 248, 0.35)';
  const ink = isLight ? '#0f172a' : '#f1f5f9';
  const muted = isLight ? '#475569' : '#94a3b8';
  const pillBg = isLight ? '#f1f5f9' : 'rgba(30, 41, 59, 0.85)';
  const pillBorder = isLight ? '1px solid #cbd5e1' : '1px solid rgba(71, 85, 105, 0.6)';
  const shadow = isLight ? '0 8px 24px rgba(15, 23, 42, 0.14)' : '0 10px 28px rgba(0, 0, 0, 0.55)';
  const stroke = isLight ? '#0f172a' : '#ffffff';

  if (dismissed) {
    return (
      <div
        style={{
          position: 'absolute',
          left: isCompact ? '10px' : '12px',
          bottom: `calc(${bottomOffsetPx}px + env(safe-area-inset-bottom, 0px))`,
          zIndex: 1001,
          pointerEvents: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => {
            setDismissed(false);
            setExpanded(true);
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '5px 10px',
            borderRadius: '9px',
            background: bg,
            border,
            color: ink,
            fontSize: '10.5px',
            fontWeight: 700,
            boxShadow: shadow,
            backdropFilter: 'blur(10px)',
            cursor: 'pointer'
          }}
        >
          <ShieldAlert size={13} color="#ec4899" />
          <span>Ethics Key ({activeLayers.length})</span>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: isCompact ? '10px' : '12px',
        right: isCompact ? '10px' : 'auto',
        bottom: `calc(${bottomOffsetPx}px + env(safe-area-inset-bottom, 0px))`,
        zIndex: 1001,
        maxWidth: isCompact ? 'none' : '350px',
        pointerEvents: 'auto'
      }}
    >
      <div
        style={{
          borderRadius: '11px',
          background: bg,
          border,
          color: ink,
          boxShadow: shadow,
          backdropFilter: 'blur(12px)',
          padding: '6px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        {/* Header Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              background: 'transparent',
              border: 'none',
              padding: 0,
              color: ink,
              fontSize: '10.5px',
              fontWeight: 800,
              letterSpacing: '0.04em',
              cursor: 'pointer'
            }}
          >
            <ShieldAlert size={13} color="#ec4899" />
            <span>ETHICS &amp; SOCIETY KEY ({activeLayers.length})</span>
            {expanded ? <ChevronDown size={12} color={muted} /> : <ChevronUp size={12} color={muted} />}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? 'Minimize Ethics Key' : 'Expand Ethics Key'}
              style={{
                padding: '2px 4px',
                borderRadius: '5px',
                background: pillBg,
                border: pillBorder,
                color: muted,
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              {expanded ? <Minimize2 size={10} /> : <Maximize2 size={10} />}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Hide Ethics Key"
              style={{
                padding: '2px 4px',
                borderRadius: '5px',
                background: pillBg,
                border: pillBorder,
                color: muted,
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <X size={10} />
            </button>
          </div>
        </div>

        {/* Expanded Color + Shape Legend per active layer */}
        {expanded && (
          <div className="sov-hide-scroll" style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxHeight: isCompact ? '155px' : '240px', overflowY: 'auto' }}>
            {activeLayers.map((layer) => (
              <div
                key={layer.key}
                style={{
                  borderTop: isLight ? '1px solid #e2e8f0' : '1px solid rgba(71, 85, 105, 0.45)',
                  paddingTop: '5px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', fontWeight: 700, color: ink }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <ShapeGlyph kind={layer.kind} color={layer.items[0].color} stroke={stroke} />
                    <span>{layer.title}</span>
                  </span>
                  <span style={{ fontSize: '9px', fontFamily: 'var(--font-jetbrains-fallback)', color: muted }}>
                    {layer.shapeLabel}
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 8px' }}>
                  {layer.items.map((it) => (
                    <span
                      key={it.label}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '9.5px',
                        color: muted
                      }}
                    >
                      <ShapeGlyph kind={layer.kind} color={it.color} stroke={stroke} />
                      <span>{it.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

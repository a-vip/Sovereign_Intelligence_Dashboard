'use client';

import { SUPPLY_CHAIN_STAGES } from '@/lib/ethicsOverlays';

const STAGE_GLYPHS = {
  extraction: '◆',
  refining: '■',
  tooling: '⬡',
  foundry: '◎',
  packaging: '★',
  assembly: '▣',
  ewaste: '▲'
};

/**
 * Shared Canvas 2D renderer for the 7 distinct AI Supply Chain node shapes.
 */
export function drawSupplyChainStageShape(ctx, stage, sx, sy, r, color, strokeColor = '#ffffff') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.35;

  if (stage === 'extraction') {
    // Diamond
    const d = r * 1.25;
    ctx.beginPath();
    ctx.moveTo(sx, sy - d);
    ctx.lineTo(sx + d, sy);
    ctx.lineTo(sx, sy + d);
    ctx.lineTo(sx - d, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stage === 'refining') {
    // Square
    const s = r * 1.05;
    ctx.beginPath();
    ctx.rect(sx - s, sy - s, s * 2, s * 2);
    ctx.fill();
    ctx.stroke();
  } else if (stage === 'tooling') {
    // Hexagon
    const hr = r * 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = sx + hr * Math.cos(a);
      const py = sy + hr * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stage === 'foundry') {
    // Concentric Double Ring
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.3, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  } else if (stage === 'packaging') {
    // 5-Point Star
    const outer = r * 1.38;
    const inner = r * 0.62;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? outer : inner;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const px = sx + rad * Math.cos(a);
      const py = sy + rad * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stage === 'assembly') {
    // Rounded square / server rack blade
    const w = r * 1.22;
    const h = r * 0.96;
    const cr = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - w + cr, sy - h);
    ctx.lineTo(sx + w - cr, sy - h);
    ctx.quadraticCurveTo(sx + w, sy - h, sx + w, sy - h + cr);
    ctx.lineTo(sx + w, sy + h - cr);
    ctx.quadraticCurveTo(sx + w, sy + h, sx + w - cr, sy + h);
    ctx.lineTo(sx - w + cr, sy + h);
    ctx.quadraticCurveTo(sx - w, sy + h, sx - w, sy + h - cr);
    ctx.lineTo(sx - w, sy - h + cr);
    ctx.quadraticCurveTo(sx - w, sy - h, sx - w + cr, sy - h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (stage === 'ewaste') {
    // Hazard Triangle
    const tr = r * 1.25;
    ctx.beginPath();
    ctx.moveTo(sx, sy - tr);
    ctx.lineTo(sx + tr, sy + tr * 0.85);
    ctx.lineTo(sx - tr, sy + tr * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Interpolates multi-waypoint maritime/air trade route into dense [lon, lat] points.
 */
export function buildSupplyChainPathLonLat(arc, stepsPerLeg = 10) {
  if (!Array.isArray(arc?.from) || !Array.isArray(arc?.to)) return [];
  const anchors = [arc.from, ...(Array.isArray(arc.waypoints) ? arc.waypoints : []), arc.to];
  const out = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [lat1, lon1] = anchors[i];
    const [lat2, lon2] = anchors[i + 1];
    let dLon = lon2 - lon1;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    const startStep = i === 0 ? 0 : 1;
    for (let s = startStep; s <= stepsPerLeg; s++) {
      const t = s / stepsPerLeg;
      const lat = lat1 + (lat2 - lat1) * t;
      const lon = ((lon1 + dLon * t + 540) % 360) - 180;
      out.push([lon, lat]);
    }
  }
  return out;
}

/**
 * Draws a directional arrowhead centered between two projected canvas points.
 */
export function drawCanvasArrowhead(ctx, x1, y1, x2, y2, color, size = 5.5) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) return;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x2, y2);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.56);
  ctx.lineTo(-size * 0.72, 0);
  ctx.lineTo(-size, size * 0.56);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export default function SupplyChainStageBar({
  activeStage = 'all',
  onSelectStage,
  isCompact = false
}) {
  return (
    <div
      className="sov-hide-scroll"
      style={{
        position: 'absolute',
        bottom: isCompact ? 'calc(96px + env(safe-area-inset-bottom, 0px))' : '58px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1001,
        maxWidth: 'calc(100% - 20px)',
        background: 'var(--sov-panel-bg)',
        border: '1px solid var(--sov-border)',
        borderRadius: '10px',
        padding: '5px 8px',
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        boxShadow: 'var(--sov-shadow)',
        backdropFilter: 'blur(12px)',
        fontFamily: 'var(--font-jetbrains-fallback)'
      }}
    >
      <span style={{ fontSize: '9px', fontWeight: 800, color: 'var(--sov-muted)', paddingRight: '4px', letterSpacing: '0.04em' }}>
        AI STACK CHAIN:
      </span>
      <button
        type="button"
        onClick={() => onSelectStage?.('all')}
        style={{
          fontSize: '9px',
          fontWeight: 800,
          padding: '3px 7px',
          borderRadius: '5px',
          border: `1px solid ${activeStage === 'all' ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
          background: activeStage === 'all' ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
          color: activeStage === 'all' ? 'var(--sov-accent)' : 'var(--sov-text)',
          cursor: 'pointer'
        }}
      >
        ALL 7 STAGES
      </button>
      {SUPPLY_CHAIN_STAGES.map((st) => {
        const isActive = activeStage === st.id;
        return (
          <button
            key={st.id}
            type="button"
            onClick={() => onSelectStage?.(isActive ? 'all' : st.id)}
            title={st.summary}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '9px',
              fontWeight: 700,
              padding: '3px 7px',
              borderRadius: '5px',
              border: `1px solid ${isActive ? st.color : 'var(--sov-border)'}`,
              background: isActive ? `${st.color}24` : 'var(--sov-card-bg)',
              color: isActive ? st.color : 'var(--sov-text)',
              cursor: 'pointer'
            }}
          >
            <span style={{ color: st.color, fontSize: '10px', lineHeight: 1 }}>{STAGE_GLYPHS[st.id] || '●'}</span>
            <span>{st.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
}

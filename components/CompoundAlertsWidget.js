'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, Crosshair, ExternalLink, Lock, Layers, RefreshCw } from 'lucide-react';

export default function CompoundAlertsWidget({
  isOpen,
  onClose,
  currentUser,
  onFocusLocation,
  onOpenUpgrade
}) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [pos, setPos] = useState({ x: 36, y: 120 });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ sx: 0, sy: 0, px: 0, py: 0 });

  const tier = String(currentUser?.effectiveTier || currentUser?.tier || 'explorer').toLowerCase();
  const isPaidUnlocked = ['pro_analyst', 'team_api', 'enterprise', 'admin'].includes(tier) || currentUser?.role === 'admin';
  const PREVIEW_CAP = 2;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const mobile = window.innerWidth < 768;
      setPos({
        x: mobile ? 10 : Math.max(24, Math.min(window.innerWidth - 450, 390)),
        y: mobile ? 66 : 112
      });
    }
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/beta/compound-alerts', { cache: 'no-store' });
      const j = await res.json();
      if (j?.success && Array.isArray(j.alerts)) {
        setAlerts(j.alerts);
        setUpdatedAt(j.updatedAt || new Date().toISOString());
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    if (isOpen && alerts.length === 0) {
      fetchAlerts();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      const cx = e.clientX !== undefined ? e.clientX : e.touches?.[0]?.clientX || 0;
      const cy = e.clientY !== undefined ? e.clientY : e.touches?.[0]?.clientY || 0;
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 180, dragRef.current.px + (cx - dragRef.current.sx))),
        y: Math.max(52, Math.min(window.innerHeight - 90, dragRef.current.py + (cy - dragRef.current.sy)))
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [dragging]);

  if (!isOpen) return null;

  const visibleAlerts = isPaidUnlocked ? alerts : alerts.slice(0, PREVIEW_CAP);
  const lockedCount = isPaidUnlocked ? 0 : Math.max(0, alerts.length - PREVIEW_CAP);

  return (
    <div
      className="sov-modal-shell"
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: '430px',
        maxWidth: 'calc(100vw - 20px)',
        maxHeight: 'min(76vh, 620px)',
        background: 'var(--sov-panel-bg)',
        border: '1px solid var(--sov-border)',
        borderRadius: '12px',
        boxShadow: 'var(--sov-shadow, 0 22px 52px rgba(0,0,0,0.48))',
        zIndex: 992,
        color: 'var(--sov-text)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backdropFilter: 'blur(16px)'
      }}
    >
      {/* Draggable Header */}
      <div
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          setDragging(true);
          dragRef.current = { sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y };
        }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          setDragging(true);
          dragRef.current = { sx: e.touches[0].clientX, sy: e.touches[0].clientY, px: pos.x, py: pos.y };
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          background: 'var(--sov-card-bg)',
          borderBottom: '1px solid var(--sov-border)',
          cursor: dragging ? 'grabbing' : 'grab',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <Layers size={14} style={{ color: '#f97316', flexShrink: 0 }} />
          <span style={{ fontSize: '11.5px', fontWeight: 800, letterSpacing: '0.07em', fontFamily: 'var(--font-jetbrains-fallback)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            COMPOUND SIGNAL TRIGGERS ({alerts.length})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={fetchAlerts}
            title="Refresh cross-layer correlation sweep"
            style={{ background: 'transparent', border: '1px solid var(--sov-border)', color: 'var(--sov-muted)', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            <RefreshCw size={12} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Compound Signal Triggers"
            style={{ background: 'transparent', border: '1px solid var(--sov-border)', color: 'var(--sov-muted)', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Subheader info */}
      <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--sov-border)', fontSize: '11px', color: 'var(--sov-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <span>Cross-layer convergence within 110–260 km (Bases · Fires · Chokepoints · OSINT)</span>
        {updatedAt && (
          <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10px', flexShrink: 0 }}>
            {new Date(updatedAt).toISOString().slice(11, 16)}Z
          </span>
        )}
      </div>

      {/* Scrollable Body */}
      <div style={{ padding: '10px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0, WebkitOverflowScrolling: 'touch' }}>
        {loading && alerts.length === 0 ? (
          <div style={{ padding: '26px', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
            Correlating Military Bases, NASA FIRMS thermal hotspots, Naval Chokepoints &amp; OSINT signals...
          </div>
        ) : visibleAlerts.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
            No multi-layer threshold overlaps detected right now.
          </div>
        ) : (
          visibleAlerts.map((al) => {
            const sevColor = al.severity >= 5 ? '#ef4444' : '#f97316';
            const sevLabel = al.severity >= 5 ? 'S5 - CRITICAL' : 'S4 - SEVERE';
            return (
              <div
                key={al.id}
                style={{
                  border: `1px solid ${sevColor}44`,
                  borderLeft: `3px solid ${sevColor}`,
                  borderRadius: '8px',
                  background: 'var(--sov-card-bg)',
                  padding: '10px 11px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '9.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: `${sevColor}22`, color: sevColor, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                    {sevLabel} · {al.layerCount} LAYERS
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                    {al.location}
                  </span>
                </div>

                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.35 }}>
                  {al.title}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {(al.layers || []).map((ly, i) => (
                    <span
                      key={`${al.id}-ly-${i}`}
                      style={{
                        fontSize: '10px',
                        padding: '2px 6px',
                        borderRadius: '4px',
                        background: 'var(--sov-panel-bg)',
                        border: '1px solid var(--sov-border)',
                        color: 'var(--sov-accent)',
                        fontFamily: 'var(--font-jetbrains-fallback)',
                        fontWeight: 600
                      }}
                    >
                      {ly}
                    </span>
                  ))}
                </div>

                <div style={{ fontSize: '11.2px', color: 'var(--sov-muted)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                  {al.summary}
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' }}>
                  <button
                    type="button"
                    onClick={() => onFocusLocation && onFocusLocation(al.lat, al.lon)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '5px 9px',
                      borderRadius: '6px',
                      border: '1px solid var(--sov-accent)',
                      background: 'transparent',
                      color: 'var(--sov-accent)',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Crosshair size={12} /> Locate
                  </button>
                  {al.primaryUrl && (
                    <a
                      href={al.primaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '5px 9px',
                        borderRadius: '6px',
                        border: '1px solid var(--sov-border)',
                        background: 'var(--sov-panel-bg)',
                        color: 'var(--sov-text)',
                        fontSize: '11px',
                        fontWeight: 600,
                        textDecoration: 'none'
                      }}
                    >
                      <ExternalLink size={11} /> Signal Source
                    </a>
                  )}
                  {al.secondaryUrl && al.secondaryUrl !== al.primaryUrl && (
                    <a
                      href={al.secondaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '5px 9px',
                        borderRadius: '6px',
                        border: '1px solid var(--sov-border)',
                        background: 'var(--sov-panel-bg)',
                        color: 'var(--sov-muted)',
                        fontSize: '11px',
                        fontWeight: 600,
                        textDecoration: 'none'
                      }}
                    >
                      <ExternalLink size={11} /> Base / Chokepoint Ref
                    </a>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* Pro / Team Conversion Hook for Free Explorer Users */}
        {lockedCount > 0 && (
          <div
            style={{
              border: '1px dashed rgba(249, 115, 22, 0.55)',
              borderRadius: '9px',
              background: 'linear-gradient(135deg, rgba(249, 115, 22, 0.10), rgba(168, 85, 247, 0.08))',
              padding: '12px 13px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 800, color: '#f97316' }}>
              <Lock size={14} />
              <span>+{lockedCount} Live Correlated Convergence Alerts Locked</span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--sov-text)', lineHeight: 1.5 }}>
              Upgrade to <strong>Pro Analyst</strong> or <strong>Team &amp; API</strong> to unlock all multi-layer Base + Thermal + Chokepoint triggers, custom radius geofences, and instant Slack/Telegram/webhook alerts.
            </div>
            <button
              type="button"
              onClick={() => onOpenUpgrade && onOpenUpgrade()}
              style={{
                padding: '8px 12px',
                borderRadius: '7px',
                border: 'none',
                background: 'linear-gradient(135deg, #f97316, #ea580c)',
                color: '#ffffff',
                fontSize: '11.5px',
                fontWeight: 800,
                fontFamily: 'var(--font-jetbrains-fallback)',
                cursor: 'pointer',
                textAlign: 'center'
              }}
            >
              UNLOCK ALL COMPOUND ALERTS &amp; WEBHOOKS →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

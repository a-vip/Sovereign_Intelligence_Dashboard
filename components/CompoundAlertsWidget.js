'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Crosshair, ExternalLink, Lock, Layers, RefreshCw } from 'lucide-react';

const DOMAIN_TABS = [
  { id: 'all', label: 'All' },
  { id: 'kinetic_ew', label: 'Kinetic & EW' },
  { id: 'maritime', label: 'Maritime' },
  { id: 'ai_infra', label: 'AI Infra' },
  { id: 'cyber_comms', label: 'Cyber & Comms' },
  { id: 'principals_policy', label: 'Principals & Policy' }
];

export default function CompoundAlertsWidget({
  isOpen,
  onClose,
  currentUser,
  onFocusLocation,
  onActivateOverlays,
  onOpenUpgrade
}) {
  const [alerts, setAlerts] = useState([]);
  const [telemetry, setTelemetry] = useState(null);
  const [domainCounts, setDomainCounts] = useState({});
  const [domainFilter, setDomainFilter] = useState('all');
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
        x: mobile ? 10 : Math.max(24, Math.min(window.innerWidth - 470, 390)),
        y: mobile ? 66 : 108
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
        setTelemetry(j.telemetrySummary || null);
        setDomainCounts(j.domainCounts || {});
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

  const filteredAlerts = useMemo(() => {
    if (domainFilter === 'all') return alerts;
    return alerts.filter((a) => a.domainGroup === domainFilter);
  }, [alerts, domainFilter]);

  if (!isOpen) return null;

  const visibleAlerts = isPaidUnlocked ? filteredAlerts : filteredAlerts.slice(0, PREVIEW_CAP);
  const lockedCount = isPaidUnlocked ? 0 : Math.max(0, filteredAlerts.length - PREVIEW_CAP);

  return (
    <div
      className="sov-modal-shell"
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: '450px',
        maxWidth: 'calc(100vw - 20px)',
        maxHeight: 'min(78vh, 650px)',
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
            COMPOUND SIGNAL TRIGGERS ({filteredAlerts.length})
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={fetchAlerts}
            title="Refresh multivariate cross-layer sweep"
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

      {/* Telemetry Strip + Domain Filter Pills */}
      <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ fontSize: '10.2px', color: 'var(--sov-muted)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <span>
            {telemetry
              ? `${telemetry.events} signals · ${telemetry.frontierDataCenters} compute · ${telemetry.fires} fires · ${telemetry.gpsJamCells} GNSS · ${telemetry.militaryBases} bases`
              : 'Multivariate convergence across Bases · Compute · Fires · GNSS · Outages · Legal'}
          </span>
          {updatedAt && (
            <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '9.5px', flexShrink: 0 }}>
              {new Date(updatedAt).toISOString().slice(11, 16)}Z
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '2px' }}>
          {DOMAIN_TABS.map((t) => {
            const active = domainFilter === t.id;
            const cnt = t.id === 'all' ? alerts.length : domainCounts[t.id] || 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDomainFilter(t.id)}
                style={{
                  background: active ? 'rgba(249,115,22,0.16)' : 'transparent',
                  border: `1px solid ${active ? '#f97316' : 'var(--sov-border)'}`,
                  color: active ? '#f97316' : 'var(--sov-muted)',
                  borderRadius: '999px',
                  padding: '2px 8px',
                  fontSize: '9.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                {t.label} ({cnt})
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div style={{ padding: '10px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', minHeight: 0, WebkitOverflowScrolling: 'touch' }}>
        {loading && alerts.length === 0 ? (
          <div style={{ padding: '26px', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
            Running multivariate sweep across Bases, FIRMS, GPSJam, Frontier Compute, Chokepoints, Outages &amp; Legal layers...
          </div>
        ) : visibleAlerts.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: 'var(--sov-muted)' }}>
            No multi-layer threshold overlaps detected in this domain right now.
          </div>
        ) : (
          visibleAlerts.map((al) => {
            const sevColor = al.severity >= 5 ? '#ef4444' : al.severity === 4 ? '#f97316' : '#eab308';
            const sevLabel = al.severity >= 5 ? 'S5 - CRITICAL' : al.severity === 4 ? 'S4 - SEVERE' : 'S3 - SIGNIFICANT';
            const fs = al.factorScores || null;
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '9.5px', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', background: `${sevColor}22`, color: sevColor, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      {sevLabel} · {al.layerCount} LAYERS
                    </span>
                    {typeof al.compositeScore === 'number' && (
                      <span style={{ fontSize: '9.5px', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                        SCORE {al.compositeScore}/100
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                    {al.location}
                  </span>
                </div>

                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.35 }}>
                  {al.title}
                </div>

                {/* Compact 4-factor multivariate breakdown */}
                {fs && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
                    {[
                      { label: 'Conv', val: fs.convergence },
                      { label: 'Prox', val: fs.proximity },
                      { label: 'Rec', val: fs.recency },
                      { label: 'Int', val: fs.intensity }
                    ].map((m) => (
                      <div key={m.label} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '8.8px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                          <span>{m.label}</span>
                          <span>{m.val}</span>
                        </div>
                        <div style={{ height: '4px', borderRadius: '99px', background: 'rgba(148,163,184,0.2)', overflow: 'hidden' }}>
                          <div style={{ width: `${Math.min(100, Math.max(4, m.val))}%`, height: '100%', background: sevColor }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {(al.layers || []).map((ly, i) => (
                    <span
                      key={`${al.id}-ly-${i}`}
                      style={{
                        fontSize: '9.8px',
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
                    onClick={() => {
                      if (onActivateOverlays && Array.isArray(al.recommendedOverlays)) {
                        onActivateOverlays(al.recommendedOverlays);
                      }
                      if (onFocusLocation) onFocusLocation(al.lat, al.lon);
                    }}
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
                    <Crosshair size={12} /> Locate + Layers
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
                      <ExternalLink size={11} /> Ref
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
              Upgrade to <strong>Pro Analyst</strong> or <strong>Team &amp; API</strong> to unlock all multivariate Base + Compute + GNSS + Chokepoint triggers, custom radius geofences, and instant Slack/Telegram/webhook alerts.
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

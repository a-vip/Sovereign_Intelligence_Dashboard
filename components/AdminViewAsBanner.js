'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Eye, EyeOff, RotateCcw, Shield, X } from 'lucide-react';

const SIM_OPTIONS = [
  { id: 'explorer', label: 'Explorer ($0)' },
  { id: 'pro', label: 'Pro Solo ($29)' },
  { id: 'team', label: 'Team & API ($129)' },
  { id: 'enterprise', label: 'Enterprise' }
];

export default function AdminViewAsBanner() {
  const [state, setState] = useState({ isRealAdmin: false, impersonatingTier: null });
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();
      setState({
        isRealAdmin: Boolean(json?.isRealAdmin),
        impersonatingTier: json?.impersonatingTier || null
      });
    } catch {}
  }, []);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem('sov_admin_bar_hidden') === 'true');
    } catch {}
    checkSession();
    const onRefresh = () => checkSession();
    const onBarToggle = () => {
      try {
        setHidden(localStorage.getItem('sov_admin_bar_hidden') === 'true');
      } catch {}
    };
    window.addEventListener('sovereign_session_refresh', onRefresh);
    window.addEventListener('sovereign_admin_bar_toggle', onBarToggle);
    window.addEventListener('storage', onBarToggle);
    return () => {
      window.removeEventListener('sovereign_session_refresh', onRefresh);
      window.removeEventListener('sovereign_admin_bar_toggle', onBarToggle);
      window.removeEventListener('storage', onBarToggle);
    };
  }, [checkSession]);

  if (!state.isRealAdmin || !state.impersonatingTier || hidden) return null;

  const hideBanner = () => {
    try {
      localStorage.setItem('sov_admin_bar_hidden', 'true');
    } catch {}
    setHidden(true);
    window.dispatchEvent(new Event('sovereign_admin_bar_toggle'));
  };

  const switchTier = async (tier) => {
    setBusy(true);
    try {
      await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ tier })
      });
      window.dispatchEvent(new Event('sovereign_session_refresh'));
      window.location.reload();
    } finally {
      setBusy(false);
    }
  };

  const resetQuotas = async () => {
    setBusy(true);
    try {
      await fetch('/api/admin/impersonate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'reset_sim_quotas', tier: state.impersonatingTier })
      });
      window.dispatchEvent(new Event('sovereign_session_refresh'));
    } finally {
      setBusy(false);
    }
  };

  const activeLabel = SIM_OPTIONS.find((o) => o.id === state.impersonatingTier)?.label || state.impersonatingTier;

  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        bottom: '38px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10040,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '5px',
        padding: '5px 10px',
        borderRadius: '999px',
        background: 'rgba(16, 12, 5, 0.90)',
        border: '1px solid rgba(245, 158, 11, 0.5)',
        boxShadow: '0 8px 28px rgba(0, 0, 0, 0.45)',
        backdropFilter: 'blur(12px)',
        maxWidth: 'calc(100vw - 24px)',
        fontFamily: 'var(--font-jetbrains-fallback), monospace'
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#fbbf24', fontSize: '10.5px', fontWeight: 800, letterSpacing: '0.06em', paddingRight: '4px' }}>
        <Eye size={13} />
        <span>VIEWING AS: {activeLabel.toUpperCase()}</span>
      </span>

      <div style={{ display: 'inline-flex', gap: '4px', flexWrap: 'wrap' }}>
        {SIM_OPTIONS.map((opt) => {
          const isCur = state.impersonatingTier === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={busy || isCur}
              onClick={() => switchTier(opt.id)}
              style={{
                padding: '3px 8px',
                borderRadius: '999px',
                border: `1px solid ${isCur ? '#fbbf24' : 'rgba(255,255,255,0.16)'}`,
                background: isCur ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255,255,255,0.05)',
                color: isCur ? '#fde68a' : '#cbd5e1',
                fontSize: '10px',
                fontWeight: 700,
                cursor: isCur ? 'default' : 'pointer'
              }}
            >
              {opt.id.toUpperCase()}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={resetQuotas}
        title="Reset simulated monthly AI/API quotas to 0"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 8px',
          borderRadius: '999px',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          background: 'rgba(56, 189, 248, 0.12)',
          color: '#38bdf8',
          fontSize: '10px',
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        <RotateCcw size={10} />
        <span>Reset Quotas</span>
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={() => switchTier(null)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 9px',
          borderRadius: '999px',
          border: '1px solid rgba(16, 185, 129, 0.55)',
          background: 'rgba(16, 185, 129, 0.2)',
          color: '#6ee7b7',
          fontSize: '10px',
          fontWeight: 800,
          cursor: 'pointer'
        }}
      >
        <Shield size={10} />
        <span>Exit</span>
        <X size={10} />
      </button>

      <button
        type="button"
        onClick={hideBanner}
        title="Hide this floating bar (toggle back on anytime in Account → View As Tier)"
        aria-label="Hide floating View As bar"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          padding: '3px 8px',
          borderRadius: '999px',
          border: '1px solid rgba(148, 163, 184, 0.35)',
          background: 'rgba(255, 255, 255, 0.06)',
          color: '#cbd5e1',
          fontSize: '9.5px',
          fontWeight: 700,
          cursor: 'pointer'
        }}
      >
        <EyeOff size={10} />
        <span>Hide</span>
      </button>
    </div>
  );
}

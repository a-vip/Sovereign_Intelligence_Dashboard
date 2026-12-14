'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, Users } from 'lucide-react';
import EditorialThemeToggle from './EditorialThemeToggle';

const NAV_ITEMS = [
  { key: 'jurisdictions', label: 'Atlas', href: '/jurisdictions' },
  { key: 'compare', label: 'Legal Diff', href: '/compare' },
  { key: 'readiness', label: 'Readiness', href: '/readiness' },
  { key: 'labs', label: 'Labs', href: '/labs' },
  { key: 'compute', label: 'Compute', href: '/compute' },
  { key: 'brief', label: 'Briefs', href: '/brief' },
  { key: 'watchlists', label: 'Watchlists', href: '/watchlists' },
  { key: 'developers', label: 'API & MCP', href: '/developers' },
  { key: 'ai-report', label: 'AI Audit', href: '/ai-report' },
  { key: 'methodology', label: 'Methods', href: '/methodology' },
  { key: 'whitepaper', label: 'Whitepaper', href: '/whitepaper' }
];

export default function ObservatorySubNav({ active = '' }) {
  const [hasTeamAccess, setHasTeamAccess] = useState(active === 'team');

  useEffect(() => {
    let alive = true;
    const checkTier = async () => {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
        if (!res.ok) return;
        const json = await res.json();
        if (!alive) return;
        const tier = json?.impersonatingTier || json?.tier || 'explorer';
        setHasTeamAccess(tier === 'team' || tier === 'enterprise' || Boolean(json?.isRealAdmin && !json?.impersonatingTier));
      } catch {}
    };
    checkTier();
    window.addEventListener('sovereign_session_refresh', checkTier);
    return () => {
      alive = false;
      window.removeEventListener('sovereign_session_refresh', checkTier);
    };
  }, []);

  return (
    <nav
      className="no-print"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        overflow: 'hidden',
        padding: '10px 12px',
        borderRadius: '14px',
        border: '1px solid var(--sov-border)',
        background: 'var(--sov-panel-bg)',
        boxShadow: '0 6px 22px rgba(0, 0, 0, 0.08)'
      }}
    >
      {/* Top Bar: Brand + Live Globe + Clean Light/Dark & PDF Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '6px 11px',
              borderRadius: '8px',
              border: '1px solid var(--sov-accent)',
              background: 'var(--sov-accent-soft)',
              color: 'var(--sov-accent)',
              textDecoration: 'none',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontSize: '11px',
              fontWeight: 800,
              whiteSpace: 'nowrap'
            }}
          >
            <img src="/icon.svg" alt="" style={{ width: '15px', height: '15px', borderRadius: '4px' }} />
            <Globe size={12} />
            <span>Live Globe</span>
          </Link>

          {(hasTeamAccess || active === 'team') && (
            <Link
              href="/team"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: active === 'team' ? '1px solid var(--sov-emerald)' : '1px solid rgba(16, 185, 129, 0.4)',
                background: active === 'team' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.08)',
                color: 'var(--sov-emerald)',
                textDecoration: 'none',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '11px',
                fontWeight: 700,
                whiteSpace: 'nowrap'
              }}
            >
              <Users size={12} />
              <span>Team</span>
            </Link>
          )}
        </div>

        <EditorialThemeToggle />
      </div>

      {/* Horizontal Scrollable Observatory Pill Rail */}
      <div
        className="sov-subnav-scroll"
        aria-label="Observatory modules"
        style={{
          borderTop: '1px solid var(--sov-border)',
          paddingTop: '9px',
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          boxSizing: 'border-box'
        }}
      >
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === active;
          return (
            <Link
              key={item.key}
              href={item.href}
              style={{
                padding: '5px 11px',
                borderRadius: '999px',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '11px',
                fontWeight: isActive ? 800 : 600,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                border: isActive ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
                background: isActive ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                color: isActive ? 'var(--sov-accent)' : 'var(--sov-text)'
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

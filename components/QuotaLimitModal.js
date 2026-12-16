'use client';

import React from 'react';
import { ShieldAlert, Sparkles, ArrowUpRight, Key, X, Check } from 'lucide-react';

/**
 * Reusable quota/allowance enforcement dialog shown across SovDash
 * whenever a user hits their tier limit (Saved Bookmarks, AI Queries, Watchlists, Private Docs).
 */
export default function QuotaLimitModal({
  isOpen,
  onClose,
  mode = 'quota', // 'quota' | 'feature'
  currentPlanSummary = '',
  resourceLabel = 'Account Allowance',
  used = 0,
  limit = 25,
  currentTier = 'explorer',
  recommendedTier = 'Pro Analyst ($29/mo)',
  upgradeNote = 'Upgrade to unlock expanded monthly allowances, folders, exports, and multi-channel monitoring.',
  onOpenBilling,
  onOpenAuth,
  isGuest = false
}) {
  if (!isOpen) return null;

  const isFeatureGate = mode === 'feature';
  const pct = limit && limit > 0 ? Math.min(100, Math.round((Number(used) / Number(limit)) * 100)) : 100;
  const normalizedTier = String(currentTier || 'explorer').toLowerCase();
  const isPro = normalizedTier === 'pro';
  const upgradeHref = isPro
    ? 'https://sovdash.com/pricing.html#team'
    : 'https://sovdash.com/pricing.html#pro';
  const planDisplayName =
    normalizedTier === 'enterprise'
      ? 'Enterprise'
      : normalizedTier === 'team'
        ? 'Team & API ($129/mo)'
        : normalizedTier === 'pro'
          ? 'Pro Analyst ($29/mo)'
          : 'Free Explorer ($0/mo)';

  const tierBenefits = isPro
    ? [
        '2,000 pooled Ask SovDash AI & Copilot queries / mo',
        '5,000 saved archive signals & team workspace sharing (5 seats)',
        '30 automated watchlists + Slack/Teams/Zapier webhooks',
        '25-PDF Private Document RAG Vault & REST / MCP API access'
      ]
    : [
        '500 saved archive signals with folders, tags & analyst notes',
        '250 citation-locked Ask SovDash AI & Copilot queries / mo',
        '5 automated watchlists with live email intelligence alerts',
        'Full historical signal archive + clean Markdown/JSON/CSV/PDF exports'
      ];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10080,
        background: 'rgba(2, 6, 23, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '14px'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sov-quota-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="sov-modal-shell"
        style={{
          width: '100%',
          maxWidth: '460px',
          background: 'var(--sov-panel-bg)',
          border: '1px solid rgba(245, 158, 11, 0.45)',
          borderRadius: '14px',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
          color: 'var(--sov-text)',
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '14px 18px',
            background: 'rgba(245, 158, 11, 0.1)',
            borderBottom: '1px solid rgba(245, 158, 11, 0.28)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(245, 158, 11, 0.18)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                color: '#f59e0b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <ShieldAlert size={17} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  color: '#f59e0b',
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  textTransform: 'uppercase'
                }}
              >
                {isFeatureGate ? `${normalizedTier.toUpperCase()} PLAN · UPGRADE TO UNLOCK` : `${normalizedTier.toUpperCase()} PLAN LIMIT REACHED`}
              </div>
              <h3
                id="sov-quota-modal-title"
                style={{
                  margin: 0,
                  fontSize: '14.5px',
                  fontWeight: 800,
                  color: 'var(--sov-text)'
                }}
              >
                {isFeatureGate ? resourceLabel : `${resourceLabel} Full (${used}/${limit})`}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quota notice"
            style={{
              background: 'var(--sov-card-bg)',
              border: '1px solid var(--sov-border)',
              color: 'var(--sov-muted)',
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Usage Meter OR Current Plan Badge */}
          {isFeatureGate ? (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: '10px',
                background: 'var(--sov-card-bg)',
                border: '1px solid var(--sov-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '11.5px', fontWeight: 700 }}>
                <span style={{ color: 'var(--sov-muted)' }}>Your Current Plan</span>
                <span style={{ color: '#f59e0b', fontFamily: 'var(--font-jetbrains-fallback)' }}>{planDisplayName}</span>
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.45 }}>
                {currentPlanSummary || 'Includes 7D & 21D live intelligence horizons, global map layers, and 25 saved signals.'}
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--sov-card-bg)',
                border: '1px solid var(--sov-border)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  marginBottom: '7px'
                }}
              >
                <span>Current Usage</span>
                <span style={{ color: '#f59e0b', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  {used} / {limit} used ({pct}%)
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '7px',
                  borderRadius: '999px',
                  background: 'rgba(148, 163, 184, 0.2)',
                  overflow: 'hidden'
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)',
                    borderRadius: '999px'
                  }}
                />
              </div>
            </div>
          )}

          <p style={{ margin: 0, fontSize: '12.5px', lineHeight: 1.55, color: 'var(--sov-muted)' }}>
            {upgradeNote}
          </p>

          {/* Benefits */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'var(--sov-accent-soft)',
              border: '1px solid var(--sov-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '10.5px',
                fontWeight: 800,
                color: 'var(--sov-accent)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                textTransform: 'uppercase'
              }}
            >
              <Sparkles size={13} />
              <span>Unlock with {recommendedTier}</span>
            </div>
            {tierBenefits.map((item) => (
              <div
                key={item}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '7px',
                  fontSize: '11.5px',
                  color: 'var(--sov-text)',
                  lineHeight: 1.4
                }}
              >
                <Check size={13} style={{ color: '#10b981', flexShrink: 0, marginTop: '2px' }} />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '2px' }}>
            <a
              href={upgradeHref}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'linear-gradient(135deg, #06b6d4 0%, #0284c7 100%)',
                color: '#ffffff',
                fontSize: '12.5px',
                fontWeight: 800,
                textDecoration: 'none',
                boxShadow: '0 6px 18px rgba(2, 132, 199, 0.35)'
              }}
            >
              <span>Upgrade Plan to Unlock More</span>
              <ArrowUpRight size={15} />
            </a>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {isGuest && onOpenAuth ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-text)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Sign In to Paid Account
                </button>
              ) : null}
              {onOpenBilling ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBilling();
                  }}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-text)',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Key size={13} />
                  <span>Redeem License Key</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '8px 14px',
                  borderRadius: '8px',
                  border: '1px solid var(--sov-border)',
                  background: 'transparent',
                  color: 'var(--sov-muted)',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {isFeatureGate ? 'Stay on Current Plan' : 'Manage Existing Items'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

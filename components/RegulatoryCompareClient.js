'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { Copy, Check, Scale, History, Printer, Lock } from 'lucide-react';
import { DIFF_DIMENSIONS, REGULATORY_DIFF_PROFILES } from '@/lib/governanceIndex';

const LEGAL_DIFF_VERSION_HISTORY = [
  {
    date: '2026-08-02',
    slug: 'eu',
    jurisdiction: 'European Union (EU AI Act)',
    changeType: 'STATUTORY ENFORCEMENT MILESTONE',
    summary: 'Full applicability of High-Risk AI System obligations (Annex III) and national market surveillance penalties up to 7% global turnover.'
  },
  {
    date: '2026-01-22',
    slug: 'kr',
    jurisdiction: 'South Korea (AI Basic Act)',
    changeType: 'EFFECTIVE DATE',
    summary: 'Comprehensive AI Basic Act entered force with mandatory labeling for generative outputs, high-impact system notices, and local representative rules.'
  },
  {
    date: '2026-01-01',
    slug: 'us-ca',
    jurisdiction: 'California (SB 53 · TFAIA)',
    changeType: 'TRANSPARENCY & WHISTLEBLOWER RULE',
    summary: 'Frontier AI Safety Frameworks, catastrophic risk incident reporting (15-day standard / 24-hour imminent), and whistleblower protections active.'
  },
  {
    date: '2025-08-02',
    slug: 'eu',
    jurisdiction: 'European Union (GPAI Chapter V)',
    changeType: 'GPAI CODE OF PRACTICE',
    summary: 'General-Purpose AI model governance, systemic risk threshold (>10^25 FLOP), and EU AI Office enforcement powers took effect.'
  },
  {
    date: '2025-05-28',
    slug: 'jp',
    jurisdiction: 'Japan (AI Promotion Act)',
    changeType: 'ENACTED STATUTE',
    summary: 'Diet enacted national AI Promotion Act establishing cabinet-level AI Strategy Headquarters and investigative powers for severe harms.'
  },
  {
    date: '2025-02-14',
    slug: 'gb',
    jurisdiction: 'United Kingdom (AI Security Institute)',
    changeType: 'INSTITUTIONAL MANDATE',
    summary: 'Rebranded UK AISI expanded pre-deployment systemic security evaluations and cross-border MOU framework with US CAISI.'
  }
];

const PRESETS = [
  { id: 'big4', label: 'Frontier Safety Big 4', slugs: ['eu', 'us-ca', 'kr', 'gb'] },
  { id: 'globalsouth', label: 'Global South & Majority Leaders', slugs: ['in', 'br', 'za', 'id'] },
  { id: 'africaasean', label: 'Africa & ASEAN Oversight', slugs: ['za', 'ke', 'id', 'sg'] },
  { id: 'superpowers', label: 'US Fed vs. EU vs. China vs. UK', slugs: ['us', 'eu', 'cn', 'gb'] }
];

export default function RegulatoryCompareClient() {
  const [selectedSlugs, setSelectedSlugs] = useState(['eu', 'us-ca', 'kr', 'gb']);
  const [copiedMd, setCopiedMd] = useState(false);
  const [historyUnlocked, setHistoryUnlocked] = useState(false);
  const [brandHeader, setBrandHeader] = useState('');

  useEffect(() => {
    const loadEntitlements = () => {
      fetch('/api/account/entitlements', { cache: 'no-store', credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((acc) => {
          setHistoryUnlocked(Boolean(acc?.entitlements?.legalDiffHistory));
          setBrandHeader(acc?.workspace?.brandName || '');
        })
        .catch(() => {});
    };
    loadEntitlements();
    window.addEventListener('sovereign_session_refresh', loadEntitlements);
    return () => window.removeEventListener('sovereign_session_refresh', loadEntitlements);
  }, []);

  const selectedProfiles = useMemo(
    () => selectedSlugs.map((s) => REGULATORY_DIFF_PROFILES.find((p) => p.slug === s)).filter(Boolean),
    [selectedSlugs]
  );

  const toggleJurisdiction = (slug) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length <= 2 ? prev : prev.filter((s) => s !== slug);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), slug];
      }
      return [...prev, slug];
    });
  };

  const handleCopyMarkdown = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    const header = `| Legal Dimension | ${selectedProfiles.map((p) => `${p.name} (${p.iso})`).join(' | ')} |`;
    const divider = `| :--- | ${selectedProfiles.map(() => ':---').join(' | ')} |`;
    const rows = DIFF_DIMENSIONS.map(
      (dim) => `| **${dim.label}** | ${selectedProfiles.map((p) => String(p[dim.key] || '').replace(/\|/g, '/')).join(' | ')} |`
    );
    navigator.clipboard.writeText([header, divider, ...rows].join('\n'));
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 1800);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Controls Bar */}
      <div
        className="no-print editorial-card"
        style={{
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
              PRESETS:
            </span>
            {PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="editorial-btn"
                onClick={() => setSelectedSlugs(pr.slugs)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '5px',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  background: 'rgba(56, 189, 248, 0.08)',
                  color: 'var(--sov-sky)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {pr.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="editorial-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 11px',
                borderRadius: '6px',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                background: copiedMd ? 'rgba(16, 185, 129, 0.25)' : 'rgba(16, 185, 129, 0.1)',
                color: 'var(--sov-emerald)',
                fontSize: '11px',
                fontWeight: 700,
                fontFamily: 'var(--font-jetbrains-fallback)',
                cursor: 'pointer'
              }}
            >
              {copiedMd ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedMd ? 'MARKDOWN COPIED' : 'COPY MARKDOWN TABLE'}</span>
            </button>

            <button
              type="button"
              onClick={() => typeof window !== 'undefined' && window.print()}
              className="editorial-btn"
              title={historyUnlocked ? 'Commercial clean/co-branded print export' : 'Print comparison matrix'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 11px',
                borderRadius: '6px',
                border: '1px solid rgba(56, 189, 248, 0.4)',
                background: 'rgba(56, 189, 248, 0.1)',
                color: 'var(--sov-sky)',
                fontSize: '11px',
                fontWeight: 700,
                fontFamily: 'var(--font-jetbrains-fallback)',
                cursor: 'pointer'
              }}
            >
              <Printer size={12} />
              <span>{brandHeader ? `EXPORT PDF (${brandHeader.slice(0, 14)})` : 'EXPORT CLEAN PDF'}</span>
            </button>
          </div>
        </div>

        {/* Jurisdiction Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
            SELECT 2–4 JURISDICTIONS ({selectedSlugs.length}/4):
          </span>
          {REGULATORY_DIFF_PROFILES.map((j) => {
            const active = selectedSlugs.includes(j.slug);
            return (
              <button
                key={j.slug}
                type="button"
                onClick={() => toggleJurisdiction(j.slug)}
                style={{
                  padding: '5px 11px',
                  borderRadius: '6px',
                  border: active ? `1px solid ${j.postureColor}` : '1px solid var(--sov-border)',
                  background: active ? `${j.postureColor}1f` : 'var(--sov-card-bg)',
                  color: active ? j.postureColor : 'var(--sov-muted)',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {active ? '✓ ' : ''}
                {j.name} ({j.iso})
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparison Matrix (Desktop Table + Mobile Cards) */}
      <div
        className="editorial-card sov-desktop-table"
        style={{
          overflowX: 'auto',
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderRadius: '10px'
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid rgba(56, 189, 248, 0.25)' }}>
              <th style={{ padding: '14px 16px', width: '210px', minWidth: '180px', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', color: 'var(--sov-muted)', textTransform: 'uppercase' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Scale size={13} style={{ color: 'var(--sov-accent)' }} />
                  <span>Legal Dimension</span>
                </div>
              </th>
              {selectedProfiles.map((p) => (
                <th key={p.slug} style={{ padding: '14px 16px', minWidth: '220px', verticalAlign: 'top' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <Link href={`/jurisdiction/${p.slug}`} style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', textDecoration: 'none' }}>
                      {p.name} ({p.iso}) ↗
                    </Link>
                    <span
                      style={{
                        display: 'inline-block',
                        width: 'fit-content',
                        fontSize: '10px',
                        fontFamily: 'var(--font-jetbrains-fallback)',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '4px',
                        color: p.postureColor,
                        background: `${p.postureColor}1a`,
                        border: `1px solid ${p.postureColor}44`
                      }}
                    >
                      {p.postureTag}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DIFF_DIMENSIONS.map((dim) => (
              <tr key={dim.key} style={{ borderBottom: '1px solid var(--sov-border)' }}>
                <td style={{ padding: '13px 16px', fontWeight: 700, color: 'var(--sov-sky)', verticalAlign: 'top' }}>
                  {dim.label}
                </td>
                {selectedProfiles.map((p) => (
                  <td key={p.slug} style={{ padding: '13px 16px', color: 'var(--sov-text)', lineHeight: 1.55, verticalAlign: 'top' }}>
                    {p[dim.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sov-mobile-cards">
        {DIFF_DIMENSIONS.map((dim) => (
          <div
            key={dim.key}
            style={{
              background: 'var(--sov-panel-bg)',
              border: '1px solid var(--sov-border)',
              borderRadius: '10px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-sky)', fontFamily: 'var(--font-jetbrains-fallback)', textTransform: 'uppercase' }}>
              {dim.label}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {selectedProfiles.map((p) => (
                <div
                  key={p.slug}
                  style={{
                    background: 'var(--sov-card-bg)',
                    border: '1px solid var(--sov-border)',
                    borderRadius: '6px',
                    padding: '9px 11px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <Link href={`/jurisdiction/${p.slug}`} style={{ fontSize: '12.5px', fontWeight: 800, color: p.postureColor, textDecoration: 'none' }}>
                      {p.name} ({p.iso})
                    </Link>
                    <span style={{ fontSize: '10px', color: 'var(--sov-muted)' }}>{p.postureTag}</span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.5 }}>{p[dim.key]}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Timestamped Legal Diff Version History (Team & API) */}
      <section
        className="editorial-card"
        style={{
          background: 'var(--sov-panel-bg)',
          border: `1px solid ${historyUnlocked ? 'rgba(52, 211, 153, 0.4)' : 'var(--sov-border)'}`,
          borderRadius: '12px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <History size={16} style={{ color: '#34d399' }} />
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Timestamped Statutory Diff Version History</h2>
            <span style={{ padding: '2px 7px', borderRadius: '999px', background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(52,211,153,0.4)', color: '#34d399', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
              TEAM &amp; API
            </span>
          </div>
          {!historyUnlocked && (
            <a
              href="https://sovdash.com/pricing.html#team"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '6px', background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(52,211,153,0.45)', color: '#34d399', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              <Lock size={11} /> UNLOCK FULL VERSION TIMELINE ↗
            </a>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '10px' }}>
          {(historyUnlocked ? LEGAL_DIFF_VERSION_HISTORY : LEGAL_DIFF_VERSION_HISTORY.slice(0, 2)).map((item) => (
            <div
              key={`${item.date}-${item.slug}`}
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                background: 'var(--sov-card-bg)',
                border: '1px solid var(--sov-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '5px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                <span style={{ color: 'var(--sov-accent)', fontWeight: 700 }}>{item.date}</span>
                <span style={{ color: '#34d399', fontWeight: 700 }}>{item.changeType}</span>
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)' }}>{item.jurisdiction}</div>
              <div style={{ fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>{item.summary}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

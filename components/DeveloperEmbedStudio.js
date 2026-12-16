'use client';

import React, { useState, useMemo } from 'react';
import { Code2, Copy, Check, ExternalLink } from 'lucide-react';

const WIDGET_TYPES = [
  { id: 'signals', label: 'Live Signal Ticker', defaultHeight: 360 },
  { id: 'jurisdiction', label: 'Jurisdiction Scorecard', defaultHeight: 280 },
  { id: 'readiness', label: 'SAGRI Leaderboard', defaultHeight: 340 }
];

const JURIS_SLUGS = ['eu', 'us', 'us-ca', 'gb', 'cn', 'in', 'jp', 'kr', 'sg', 'br', 'za', 'au'];
const CATEGORIES = ['all', 'Conflict', 'Surveillance', 'Political', 'Economic', 'Disaster'];

export default function DeveloperEmbedStudio() {
  const [widgetType, setWidgetType] = useState('signals');
  const [theme, setTheme] = useState('light');
  const [jurisdiction, setJurisdiction] = useState('eu');
  const [category, setCategory] = useState('all');
  const [limit, setLimit] = useState(5);
  const [copied, setCopied] = useState(false);

  const meta = WIDGET_TYPES.find((w) => w.id === widgetType) || WIDGET_TYPES[0];

  const embedPath = useMemo(() => {
    if (widgetType === 'jurisdiction') {
      return `/embed/jurisdiction/${jurisdiction}?theme=${theme}`;
    }
    if (widgetType === 'readiness') {
      return `/embed/readiness?limit=${limit}&theme=${theme}`;
    }
    return `/embed/signals?category=${encodeURIComponent(category)}&limit=${limit}&theme=${theme}`;
  }, [widgetType, theme, jurisdiction, category, limit]);

  const iframeCode = `<iframe\n  src="https://app.sovdash.com${embedPath}"\n  width="100%"\n  height="${meta.defaultHeight}"\n  style="border:1px solid #cbd5e1;border-radius:10px;"\n  loading="lazy"\n  title="Sovereign Observatory — ${meta.label}"\n></iframe>`;

  const copySnippet = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(iframeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      style={{
        background: 'var(--sov-panel-bg)',
        border: '1px solid var(--sov-border)',
        borderRadius: '12px',
        padding: '18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Code2 size={16} style={{ color: 'var(--sov-accent)' }} />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--sov-text)' }}>
            Self-Serve Embed Builder Studio
          </h3>
        </div>
        <a
          href={embedPath}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '11px',
            fontFamily: 'var(--font-jetbrains-fallback)',
            color: 'var(--sov-accent)',
            fontWeight: 700,
            textDecoration: 'none'
          }}
        >
          OPEN STANDALONE <ExternalLink size={11} />
        </a>
      </div>

      {/* Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: '10px' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--sov-muted)' }}>
          <span>Widget Type</span>
          <select
            value={widgetType}
            onChange={(e) => setWidgetType(e.target.value)}
            style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
          >
            {WIDGET_TYPES.map((w) => (
              <option key={w.id} value={w.id}>{w.label}</option>
            ))}
          </select>
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--sov-muted)' }}>
          <span>Theme</span>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
          >
            <option value="light">Editorial Paper (Light)</option>
            <option value="dark">Obsidian Command (Dark)</option>
          </select>
        </label>

        {widgetType === 'jurisdiction' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--sov-muted)' }}>
            <span>Jurisdiction</span>
            <select
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            >
              {JURIS_SLUGS.map((s) => (
                <option key={s} value={s}>{s.toUpperCase()}</option>
              ))}
            </select>
          </label>
        )}

        {widgetType === 'signals' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--sov-muted)' }}>
            <span>Category Filter</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c === 'all' ? 'All Pillars' : c}</option>
              ))}
            </select>
          </label>
        )}

        {widgetType !== 'jurisdiction' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', color: 'var(--sov-muted)' }}>
            <span>Row Count</span>
            <select
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            >
              <option value={3}>3 rows</option>
              <option value={5}>5 rows</option>
              <option value={8}>8 rows</option>
              <option value={10}>10 rows</option>
            </select>
          </label>
        )}
      </div>

      {/* Live Preview + Copy Code */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '14px', alignItems: 'stretch' }}>
        <iframe
          src={embedPath}
          width="100%"
          height={meta.defaultHeight}
          style={{
            border: '1px solid var(--sov-border)',
            borderRadius: '10px',
            background: theme === 'light' ? '#ffffff' : '#080e1a'
          }}
          title={`Live Embed Studio Preview — ${meta.label}`}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
              1-CLICK HTML IFRAME SNIPPET
            </span>
            <button
              type="button"
              onClick={copySnippet}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 11px',
                borderRadius: '6px',
                border: '1px solid rgba(16, 185, 129, 0.5)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--sov-emerald)',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              <span>{copied ? 'COPIED HTML' : 'COPY IFRAME CODE'}</span>
            </button>
          </div>
          <pre
            style={{
              margin: 0,
              flex: 1,
              padding: '12px',
              borderRadius: '8px',
              background: 'var(--sov-card-bg)',
              border: '1px solid var(--sov-border)',
              color: 'var(--sov-text)',
              fontSize: '11.5px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              overflow: 'auto',
              whiteSpace: 'pre-wrap'
            }}
          >
            {iframeCode}
          </pre>
        </div>
      </div>
    </div>
  );
}

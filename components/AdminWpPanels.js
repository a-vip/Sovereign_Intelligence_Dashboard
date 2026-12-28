'use client';

import { useState, useEffect } from 'react';
import {
  Activity, BarChart3, Users, Bookmark, MessageSquare, Globe2, Radio,
  Send, Plus, Trash2, RefreshCw, CheckCircle2, ExternalLink, Image as ImageIcon,
  Save, ShieldCheck, Layers, Sliders, Tv, Copy, AlertTriangle
} from 'lucide-react';

function KpiCard({ icon: Icon, label, value, sub, color = 'var(--sov-accent)' }) {
  return (
    <div
      style={{
        background: 'var(--sov-card-bg)',
        border: '1px solid var(--sov-border)',
        borderRadius: '10px',
        padding: '13px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--sov-muted)', letterSpacing: '0.04em' }}>
          {label}
        </span>
        <Icon size={15} color={color} />
      </div>
      <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.1 }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>{sub}</div>}
    </div>
  );
}

export function WpDashboardView({ analytics, onNavigate, onRunSocialSync, syncingSocial }) {
  const k = analytics?.kpis || {};
  const daily = analytics?.dailySeries || [];
  const cats = analytics?.categoryBreakdown || [];
  const sevs = analytics?.severityBreakdown || [];
  const topSources = analytics?.topSources || [];
  const tiers = analytics?.tierBreakdown || [];
  const maxDaily = Math.max(1, ...daily.map((d) => Number(d.count || 0)));
  const sevColors = { 1: '#38bdf8', 2: '#22c55e', 3: '#facc15', 4: '#ff6b35', 5: '#ff2d55' };
  const sevLabels = { 1: 'S1 Routine', 2: 'S2 Notable', 3: 'S3 Significant', 4: 'S4 Severe', 5: 'S5 Critical' };
  const totalSev = Math.max(1, sevs.reduce((s, r) => s + Number(r.count || 0), 0));
  const freshAgeMin = k.latestSignalAt ? Math.max(0, Math.round((Date.now() - Date.parse(k.latestSignalAt)) / 60000)) : null;
  const freshLabel = freshAgeMin === null ? '—' : freshAgeMin < 60 ? `${freshAgeMin}m ago` : `${Math.round(freshAgeMin / 60)}h ago`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* WP-Admin Welcome Strip */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(14,165,233,0.12), rgba(16,185,129,0.08))',
          border: '1px solid var(--sov-border)',
          borderRadius: '10px',
          padding: '14px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap'
        }}
      >
        <div>
          <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)' }}>
            Welcome to Sovereign WP-Admin Observatory
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', marginTop: '2px' }}>
            Real-time intelligence telemetry, Site Kit analytics bridge, X/OSINT source controls, and Telegram live dispatch.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onRunSocialSync}
            disabled={syncingSocial}
            style={{
              padding: '7px 12px',
              borderRadius: '7px',
              border: '1px solid var(--sov-accent)',
              background: 'var(--sov-accent-soft)',
              color: 'var(--sov-accent)',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <RefreshCw size={12} className={syncingSocial ? 'animate-spin' : ''} />
            <span>{syncingSocial ? 'Syncing X/OSINT...' : 'Sync X/OSINT Feeds'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sitekit')}
            style={{
              padding: '7px 12px',
              borderRadius: '7px',
              border: '1px solid var(--sov-border)',
              background: 'var(--sov-card-bg)',
              color: 'var(--sov-text)',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Configure Site Kit / GA4
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
        <KpiCard icon={Globe2} label="PUBLISHED SIGNALS" value={(k.totalEvents || 0).toLocaleString()} sub={`${k.events24h || 0} added 24h · ${k.events7d || 0} in 7d · Latest ${freshLabel}`} color="#38bdf8" />
        <KpiCard icon={ImageIcon} label="MEDIA COVERAGE" value={`${k.mediaCoveragePct || 0}%`} sub={`${(k.eventsWithMedia || 0).toLocaleString()} photos, GIFs & clips`} color="#a855f7" />
        <KpiCard icon={Radio} label="OSINT / BLUESKY FEEDS" value={`${k.enabledSocialHandles || 0} / ${k.totalSocialHandles || 41}`} sub={`${k.blueskyMirrors || 0} Bluesky mirrors · ${k.rssCount || 220} RSS wire`} color="#10b981" />
        <KpiCard icon={ShieldCheck} label="GEO PRECISION" value={`${k.cityLevelPct || 0}%`} sub="City / exact hub pin share" color="#0ea5e9" />
        <KpiCard icon={Users} label="OPERATORS & USERS" value={(k.totalUsers || 0).toLocaleString()} sub={`${k.totalBookmarks || 0} saved · ${k.pendingFeedback || 0} feedback`} color="#f59e0b" />
      </div>

      {/* S1-S5 Severity Distribution Bar */}
      {sevs.length > 0 && (
        <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '13px 15px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)' }}>
              Severity Distribution (S1 – S5 Balance)
            </span>
            <span style={{ fontSize: '10.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
              {(sevs.find((r) => r.sev === 4)?.count || 0) + (sevs.find((r) => r.sev === 5)?.count || 0)} S4/S5 high-priority signals
            </span>
          </div>
          <div style={{ display: 'flex', height: '12px', borderRadius: '99px', overflow: 'hidden', background: 'rgba(148,163,184,0.16)', gap: '1px' }}>
            {sevs.map((r) => {
              const pct = (Number(r.count || 0) / totalSev) * 100;
              if (pct <= 0) return null;
              return <div key={r.sev} title={`${sevLabels[r.sev]}: ${r.count} (${pct.toFixed(1)}%)`} style={{ width: `${pct}%`, background: sevColors[r.sev] }} />;
            })}
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {sevs.map((r) => (
              <span key={r.sev} style={{ fontSize: '10.5px', display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--sov-text)', fontWeight: 700, fontFamily: 'var(--font-jetbrains-fallback)' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: sevColors[r.sev] }} />
                <span>{sevLabels[r.sev]}: {r.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* At-a-Glance Chart + Breakdown Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '12px' }}>
        {/* 14-Day Ingestion Chart */}
        <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)' }}>
              14-Day Signal Activity (Postgres)
            </span>
            <BarChart3 size={14} color="var(--sov-accent)" />
          </div>
          {daily.length === 0 ? (
            <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', padding: '24px 0', textAlign: 'center' }}>
              No recent 14-day series logged yet.
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '130px', paddingTop: '8px' }}>
              {daily.map((d) => {
                const hPct = Math.max(8, Math.round((Number(d.count || 0) / maxDaily) * 100));
                return (
                  <div key={d.day} title={`${d.day}: ${d.count} signals`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '9px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{d.count}</span>
                    <div style={{ width: '100%', height: `${hPct}%`, background: 'linear-gradient(180deg, #38bdf8, #0284c7)', borderRadius: '4px 4px 2px 2px', minHeight: '6px' }} />
                    <span style={{ fontSize: '8.5px', color: 'var(--sov-muted)' }}>{String(d.day).slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Category & Account Tier Breakdown */}
        <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)' }}>
            Taxonomy &amp; Membership Breakdown
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {cats.map((c) => {
              const pct = Math.min(100, Math.round((Number(c.count || 0) / Math.max(1, k.totalEvents || 1)) * 100));
              return (
                <div key={c.category} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px' }}>
                  <span style={{ width: '100px', color: 'var(--sov-text)', fontWeight: 600 }}>{c.category}</span>
                  <div style={{ flex: 1, height: '7px', borderRadius: '99px', background: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: 'var(--sov-accent)' }} />
                  </div>
                  <span style={{ width: '44px', textAlign: 'right', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{c.count}</span>
                </div>
              );
            })}
          </div>
          {tiers.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid var(--sov-border)' }}>
              {tiers.map((t) => (
                <span key={t.tier} style={{ fontSize: '10px', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)' }}>
                  {t.tier}: {t.count}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Active Sources (14d) */}
      {topSources.length > 0 && (
        <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px' }}>
          <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)', marginBottom: '8px' }}>
            Top Active Intelligence Sources (Last 14 Days)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '7px' }}>
            {topSources.map((s) => (
              <div key={s.source} style={{ padding: '7px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px' }}>
                <span style={{ color: 'var(--sov-text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.source}</span>
                <span style={{ color: 'var(--sov-accent)', fontWeight: 800, fontFamily: 'var(--font-jetbrains-fallback)' }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function WpAnalyticsSiteKitView({ analytics, siteSettings, onSaveSettings }) {
  const [form, setForm] = useState({
    ga4MeasurementId: siteSettings?.ga4MeasurementId || '',
    gtmContainerId: siteSettings?.gtmContainerId || '',
    gscVerificationToken: siteSettings?.gscVerificationToken || '',
    cloudflareBeaconToken: siteSettings?.cloudflareBeaconToken || '',
    plausibleDomain: siteSettings?.plausibleDomain || '',
    telegramChannelUrl: siteSettings?.telegramChannelUrl || '',
    telegramAutoBroadcast: siteSettings?.telegramAutoBroadcast !== false
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!siteSettings) return;
    setForm({
      ga4MeasurementId: siteSettings.ga4MeasurementId || '',
      gtmContainerId: siteSettings.gtmContainerId || '',
      gscVerificationToken: siteSettings.gscVerificationToken || '',
      cloudflareBeaconToken: siteSettings.cloudflareBeaconToken || '',
      plausibleDomain: siteSettings.plausibleDomain || '',
      telegramChannelUrl: siteSettings.telegramChannelUrl || '',
      telegramAutoBroadcast: siteSettings.telegramAutoBroadcast !== false
    });
  }, [siteSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(form);
    } finally {
      setSaving(false);
    }
  };

  const topSources = analytics?.topSources || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <form
        onSubmit={handleSave}
        style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>
              Google Site Kit &amp; Web Analytics Connector
            </div>
            <div style={{ fontSize: '11px', color: 'var(--sov-muted)', marginTop: '2px' }}>
              Paste your Google Analytics 4 Measurement ID or Search Console token once saved, Sovereign injects the live tags across all visitors automatically.
            </div>
          </div>
          <span style={{ fontSize: '10px', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', background: form.ga4MeasurementId ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.15)', color: form.ga4MeasurementId ? '#10b981' : '#f59e0b' }}>
            {form.ga4MeasurementId ? 'GA4 CONNECTED' : 'READY FOR SETUP'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: 'var(--sov-muted)', marginBottom: '4px' }}>
              Google Analytics 4 Measurement ID (Site Kit)
            </label>
            <input
              type="text"
              placeholder="G-XXXXXXXXXX"
              value={form.ga4MeasurementId}
              onChange={(e) => setForm((p) => ({ ...p, ga4MeasurementId: e.target.value }))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: 'var(--sov-muted)', marginBottom: '4px' }}>
              Google Search Console Meta Token
            </label>
            <input
              type="text"
              placeholder="google-site-verification token"
              value={form.gscVerificationToken}
              onChange={(e) => setForm((p) => ({ ...p, gscVerificationToken: e.target.value }))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: 'var(--sov-muted)', marginBottom: '4px' }}>
              Cloudflare Web Analytics Token (Optional)
            </label>
            <input
              type="text"
              placeholder="Cloudflare beacon token"
              value={form.cloudflareBeaconToken}
              onChange={(e) => setForm((p) => ({ ...p, cloudflareBeaconToken: e.target.value }))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 700, color: 'var(--sov-muted)', marginBottom: '4px' }}>
              Telegram Broadcast Group Invite Link
            </label>
            <input
              type="url"
              placeholder="https://t.me/+..."
              value={form.telegramChannelUrl}
              onChange={(e) => setForm((p) => ({ ...p, telegramChannelUrl: e.target.value }))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>
            Vercel Analytics + Speed Insights are also active globally alongside Site Kit GA4.
          </span>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: '8px 14px',
              borderRadius: '7px',
              border: 'none',
              background: 'var(--sov-accent)',
              color: '#020617',
              fontWeight: 800,
              fontSize: '12px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Save size={13} /> {saving ? 'Saving...' : 'Save Site Kit Settings'}
          </button>
        </div>
      </form>

      {/* Connected Analytics & Quick Setup */}
      <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sov-text)' }}>
            Connected Telemetry &amp; External Consoles
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <a
              href="https://analytics.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-accent)', fontSize: '11px', fontWeight: 700, textDecoration: 'none' }}
            >
              Google Analytics 4 <ExternalLink size={11} />
            </a>
            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-sky)', fontSize: '11px', fontWeight: 700, textDecoration: 'none' }}
            >
              Search Console <ExternalLink size={11} />
            </a>
            <a
              href="https://vercel.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '5px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-emerald)', fontSize: '11px', fontWeight: 700, textDecoration: 'none' }}
            >
              Vercel Analytics <ExternalLink size={11} />
            </a>
          </div>
        </div>
        <div style={{ fontSize: '11px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--sov-text)' }}>Setup guide:</strong> Paste your GA4 Measurement ID (<code style={{ color: 'var(--sov-accent)' }}>G-XXXXXXXXXX</code>) and/or Search Console meta token above. If Postgres is temporarily paused on quota, set <code style={{ color: 'var(--sov-accent)' }}>NEXT_PUBLIC_GA4_MEASUREMENT_ID</code> or <code style={{ color: 'var(--sov-accent)' }}>NEXT_PUBLIC_GSC_VERIFICATION_TOKEN</code> in Vercel Environment Variables and redeploy — Sovereign reads them automatically.
        </div>
      </div>

      {/* Top Publishing Sources */}
      <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px' }}>
        <div style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sov-text)', marginBottom: '8px' }}>
          Top Intelligence Sources (Last 14 Days)
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
          {topSources.map((s) => (
            <div key={s.source} style={{ padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px' }}>
              <span style={{ color: 'var(--sov-text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.source}</span>
              <span style={{ color: 'var(--sov-accent)', fontWeight: 800, fontFamily: 'var(--font-jetbrains-fallback)' }}>{s.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function WpSocialSourcesView({
  sources,
  syncing,
  onSyncNow,
  onCreate,
  onToggle,
  onUpdate,
  onDelete
}) {
  const [newHandle, setNewHandle] = useState('');
  const [newCat, setNewCat] = useState('Conflict');
  const [newBsky, setNewBsky] = useState('');
  const [newTg, setNewTg] = useState('');
  const [filterQ, setFilterQ] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editRow, setEditRow] = useState({});

  const filtered = (sources || []).filter((s) => {
    const q = filterQ.trim().toLowerCase();
    if (!q) return true;
    return `${s.handle} ${s.label} ${s.category_hint} ${s.notes}`.toLowerCase().includes(q);
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newHandle.trim()) return;
    await onCreate({
      handle: newHandle.trim().replace(/^@/, ''),
      category_hint: newCat,
      bluesky_handle: newBsky.trim(),
      telegram_channel: newTg.trim(),
      enabled: true
    });
    setNewHandle('');
    setNewBsky('');
    setNewTg('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Header Actions + Search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>
            Authoritative X / Bluesky / Telegram OSINT Sources ({(sources || []).length})
          </div>
          <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>
            {(sources || []).filter((s) => Boolean(s.bluesky_handle)).length} Bluesky mirrors live · Manage @handles, toggle ingestion, or inspect synced post counts.
          </div>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={syncing}
          style={{ padding: '7px 12px', borderRadius: '7px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
          <span>{syncing ? 'Syncing Enabled Handles...' : 'Sync Enabled Feeds Now'}</span>
        </button>
      </div>

      {/* Add Handle Bar */}
      <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.9fr 1fr 1fr auto', gap: '7px', padding: '10px', borderRadius: '9px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
        <input
          type="text"
          value={newHandle}
          onChange={(e) => setNewHandle(e.target.value)}
          placeholder="@handle (e.g. IntelCrab)"
          style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
        />
        <select
          value={newCat}
          onChange={(e) => setNewCat(e.target.value)}
          style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
        >
          {['Conflict', 'Political', 'Humanitarian', 'Economic', 'Surveillance', 'Disaster'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input
          type="text"
          value={newBsky}
          onChange={(e) => setNewBsky(e.target.value)}
          placeholder="Bluesky mirror (opt)"
          style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
        />
        <input
          type="text"
          value={newTg}
          onChange={(e) => setNewTg(e.target.value)}
          placeholder="Telegram mirror (opt)"
          style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}
        />
        <button type="submit" style={{ padding: '7px 12px', borderRadius: '6px', border: 'none', background: 'var(--sov-emerald)', color: '#020617', fontWeight: 800, fontSize: '11.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Plus size={13} /> Add
        </button>
      </form>

      <input
        type="text"
        value={filterQ}
        onChange={(e) => setFilterQ(e.target.value)}
        placeholder="Filter @handles..."
        style={{ padding: '7px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
      />

      {/* Handles Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {filtered.map((s) => {
          const isEditing = editingId === s.id;
          return (
            <div key={s.id || s.handle} style={{ padding: '9px 11px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: `1px solid ${s.enabled ? 'var(--sov-border)' : 'rgba(148,163,184,0.2)'}`, opacity: s.enabled ? 1 : 0.68, display: 'flex', flexDirection: 'column', gap: '7px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <button
                    type="button"
                    onClick={() => onToggle(s)}
                    style={{ padding: '3px 8px', borderRadius: '999px', border: `1px solid ${s.enabled ? '#10b981' : 'var(--sov-border)'}`, background: s.enabled ? 'rgba(16,185,129,0.16)' : 'transparent', color: s.enabled ? '#10b981' : 'var(--sov-muted)', fontSize: '9.5px', fontWeight: 800, cursor: 'pointer' }}
                  >
                    {s.enabled ? 'ENABLED' : 'DISABLED'}
                  </button>
                  <a href={`https://x.com/${s.handle}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--sov-accent)', textDecoration: 'none' }}>
                    @{s.handle}
                  </a>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sov-text)' }}>{s.label}</span>
                  <span style={{ fontSize: '9.5px', padding: '1px 6px', borderRadius: '4px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-muted)' }}>
                    {s.category_hint || 'Conflict'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {s.last_post_count > 0 && (
                    <span style={{ fontSize: '10px', color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      {s.last_post_count} synced
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditing) setEditingId(null);
                      else {
                        setEditingId(s.id);
                        setEditRow({ ...s });
                      }
                    }}
                    style={{ padding: '4px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {isEditing ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(s)}
                    style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.12)', color: '#ef4444', fontSize: '10.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>

              {isEditing && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '6px', paddingTop: '6px', borderTop: '1px solid var(--sov-border)' }}>
                  <input value={editRow.label || ''} onChange={(e) => setEditRow((p) => ({ ...p, label: e.target.value }))} placeholder="Display Label" style={{ padding: '5px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px' }} />
                  <input value={editRow.bluesky_handle || ''} onChange={(e) => setEditRow((p) => ({ ...p, bluesky_handle: e.target.value }))} placeholder="Bluesky mirror" style={{ padding: '5px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px' }} />
                  <input value={editRow.telegram_channel || ''} onChange={(e) => setEditRow((p) => ({ ...p, telegram_channel: e.target.value }))} placeholder="Telegram channel" style={{ padding: '5px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px' }} />
                  <input value={editRow.custom_rss_url || ''} onChange={(e) => setEditRow((p) => ({ ...p, custom_rss_url: e.target.value }))} placeholder="Custom RSS feed URL" style={{ padding: '5px 8px', borderRadius: '5px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px' }} />
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdate(s.id, editRow);
                      setEditingId(null);
                    }}
                    style={{ padding: '5px 10px', borderRadius: '5px', border: 'none', background: 'var(--sov-accent)', color: '#020617', fontWeight: 800, fontSize: '11px', cursor: 'pointer' }}
                  >
                    Save Source
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WpTelegramView({ sampleEvent, siteSettings }) {
  const ev = sampleEvent || {
    id: 'sample-signal',
    title: 'Sample Global AI & Defense Policy Alert',
    category: 'Conflict',
    severity: 4,
    location: 'Kyiv, Ukraine',
    source: '@NOELreports',
    details: { summary: 'Live media-backed OSINT verification pushed directly from Sovereign Observatory.' }
  };
  const sev = Number(ev.severity) || 3;
  const circle = sev >= 5 ? '🔴' : sev === 4 ? '🟠' : sev === 3 ? '🟡' : sev === 2 ? '🟢' : '🔵';
  const desc = String(ev.details?.summary || ev.summary || '').slice(0, 220);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '15px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Send size={16} color="#38bdf8" />
            <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>
              Sovereign Telegram Group Broadcaster
            </span>
          </div>
          <a
            href={siteSettings?.telegramRepoUrl || 'https://github.com/a-vip/sovdash-telegram-broadcaster'}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sov-accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <span>Open Broadcaster Repo</span>
            <ExternalLink size={11} />
          </a>
        </div>
        <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
          Standalone GitHub Actions engine polling new Sovereign signals every 10 minutes and dispatching media + deep-linked alerts to your reply-locked Telegram group. Add <code style={{ color: 'var(--sov-text)' }}>TELEGRAM_BOT_TOKEN</code> and <code style={{ color: 'var(--sov-text)' }}>TELEGRAM_CHAT_ID</code> secrets inside the repo to go live.
        </div>
      </div>

      {/* Live Message Preview */}
      <div style={{ background: '#0b141a', border: '1px solid rgba(56,189,248,0.35)', borderRadius: '12px', padding: '14px 16px', color: '#e9edef', fontSize: '13px', lineHeight: 1.55, maxWidth: '520px' }}>
        <div style={{ fontSize: '10px', color: '#38bdf8', fontWeight: 800, marginBottom: '8px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
          TELEGRAM BROADCAST MESSAGE PREVIEW
        </div>
        <div style={{ fontWeight: 800, marginBottom: '6px' }}>
          {circle} {ev.title}
        </div>
        <div style={{ marginBottom: '8px', color: '#cbd5e1' }}>
          {desc}
        </div>
        <div>📍 {ev.location || 'Global'}</div>
        <div>{ev.category || 'Political'} · Severity S{sev}</div>
        <div>Source: {ev.details?.source || ev.source || 'Sovereign OSINT'}</div>
        <div style={{ marginTop: '6px' }}>
          <span style={{ color: '#38bdf8', textDecoration: 'underline' }}>View on Sovereign Dashboard</span>
        </div>
      </div>
    </div>
  );
}

const STREAM_REGIONS = [
  'Global',
  'Europe & UK',
  'Americas',
  'Middle East',
  'Asia-Pacific',
  'Africa',
  'Maritime & Ports',
  'Cities & Volcanoes',
  'Space'
];

export function WpLiveStreamsView({
  streams = [],
  builtInCount = 60,
  onVerify,
  onCreate,
  onToggle,
  onDelete,
  onCopyJson
}) {
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [region, setRegion] = useState('Maritime & Ports');
  const [country, setCountry] = useState('');
  const [flag, setFlag] = useState('🌍');
  const [color, setColor] = useState('#0ea5e9');
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [verification, setVerification] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  const handleVerify = async () => {
    if (!url.trim()) return;
    setVerifying(true);
    setVerifyError('');
    setVerification(null);
    const res = await onVerify(url.trim());
    setVerifying(false);
    if (res?.verification) {
      setVerification(res.verification);
      if (!name.trim()) {
        const autoName = res.verification.authorName || res.verification.title || '';
        if (autoName) setName(String(autoName).slice(0, 60));
      }
      if (!country.trim()) {
        setCountry(res.verification.streamType === 'hls' ? 'Direct HLS Live' : 'Verified YouTube Live');
      }
    }
    if (!res?.success) {
      setVerifyError(res?.verification?.error || res?.error || 'Verification failed.');
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!url.trim() || !name.trim()) return;
    setSaving(true);
    const ok = await onCreate({
      url: url.trim(),
      name: name.trim(),
      region,
      country: country.trim() || 'Custom Live Feed',
      flag: flag.trim() || '📡',
      color
    });
    setSaving(false);
    if (ok) {
      setUrl('');
      setName('');
      setCountry('');
      setVerification(null);
      setVerifyError('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Tv size={16} color="#ef4444" />
            <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)' }}>
              Custom Live Streams &amp; Webcams Manager
            </span>
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', marginTop: '3px' }}>
            Paste any verified YouTube live channel/video URL, <code style={{ color: 'var(--sov-text)' }}>UC...</code> ID, or HTTPS <code style={{ color: 'var(--sov-text)' }}>.m3u8</code> HLS feed. Merges cleanly alongside the {builtInCount} built-in verified channels without redeployment.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onCopyJson}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Copy size={12} /> Copy JSON Snapshot
          </button>
        </div>
      </div>

      {/* Add & Verify Form */}
      <form onSubmit={handleAdd} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--sov-text)', letterSpacing: '0.03em' }}>
          ADD &amp; VERIFY NEW LIVE STREAM
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/@channel/live, watch?v=..., UC..., or https://.../stream.m3u8"
            style={{ flex: '1 1 320px', padding: '8px 10px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '12px' }}
          />
          <button
            type="button"
            onClick={handleVerify}
            disabled={verifying || !url.trim()}
            style={{ padding: '8px 12px', borderRadius: '7px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontSize: '11.5px', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <RefreshCw size={12} className={verifying ? 'animate-spin' : ''} />
            <span>{verifying ? 'Checking...' : 'Verify Live Stream'}</span>
          </button>
        </div>

        {verifyError && (
          <div style={{ padding: '8px 10px', borderRadius: '7px', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.4)', color: '#ef4444', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={13} />
            <span>{verifyError}</span>
          </div>
        )}

        {verification && verification.valid && (
          <div style={{ padding: '9px 11px', borderRadius: '7px', background: verification.isLive ? 'rgba(16,185,129,0.10)' : 'rgba(245,158,11,0.12)', border: `1px solid ${verification.isLive ? 'rgba(16,185,129,0.45)' : 'rgba(245,158,11,0.45)'}`, fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 800, padding: '2px 7px', borderRadius: '999px', background: verification.isLive ? '#10b981' : '#f59e0b', color: '#020617', fontSize: '9.5px' }}>
                {verification.streamType === 'hls' ? 'HLS READY' : verification.isLive ? 'LIVE NOW' : 'OFF-AIR / VOD WARNING'}
              </span>
              <span style={{ fontWeight: 700, color: 'var(--sov-text)' }}>
                {verification.title || verification.authorName || 'Verified Feed'}
              </span>
              {verification.authorName && (
                <span style={{ color: 'var(--sov-muted)' }}>· {verification.authorName}</span>
              )}
            </div>
            {verification.warning && (
              <div style={{ color: '#f59e0b', fontSize: '10.5px' }}>{verification.warning}</div>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Display Name (e.g. Istanbul · Bosphorus)" required style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }} />
          <select value={region} onChange={(e) => setRegion(e.target.value)} style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }}>
            {STREAM_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Subtitle (e.g. Turkey · Strait Cam)" style={{ padding: '7px 9px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '11.5px' }} />
          <div style={{ display: 'flex', gap: '6px' }}>
            <input value={flag} onChange={(e) => setFlag(e.target.value)} placeholder="Flag" style={{ width: '58px', textAlign: 'center', padding: '7px 6px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '13px' }} />
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} title="Accent border color" style={{ width: '44px', height: '34px', padding: '2px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', cursor: 'pointer' }} />
            <button type="submit" disabled={saving || !url.trim() || !name.trim()} style={{ flex: 1, padding: '7px 10px', borderRadius: '6px', border: 'none', background: 'var(--sov-accent)', color: '#020617', fontWeight: 800, fontSize: '11.5px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
              <Plus size={13} /> {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </form>

      {/* Custom Streams List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-muted)', letterSpacing: '0.04em' }}>
          PINNED CUSTOM FEEDS ({streams.length})
        </div>
        {streams.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', border: '1px dashed var(--sov-border)', borderRadius: '9px', color: 'var(--sov-muted)', fontSize: '11.5px' }}>
            No custom feeds added yet. Add missing webcams (e.g. Istanbul Bosphorus, US Capitol, Shibuya) or direct HLS `.m3u8` ports above.
          </div>
        ) : (
          streams.map((s) => (
            <div key={s.id} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderLeft: `3px solid ${s.color || '#38bdf8'}`, borderRadius: '8px', padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <span style={{ fontSize: '18px' }}>{s.flag || '📡'}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span>{s.name}</span>
                    <span style={{ fontSize: '9px', fontWeight: 800, padding: '1px 6px', borderRadius: '999px', background: s.streamType === 'hls' ? 'rgba(168,85,247,0.2)' : 'rgba(239,68,68,0.18)', color: s.streamType === 'hls' ? '#c084fc' : '#f87171' }}>
                      {String(s.streamType || 'youtube').toUpperCase()}
                    </span>
                    {s.persistedTo && (
                      <span style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '999px', border: '1px solid var(--sov-border)', color: 'var(--sov-muted)' }}>
                        {s.persistedTo === 'browser_preview' ? 'Browser Preview' : s.persistedTo}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>
                    {s.country} · {s.region}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => onToggle(s)}
                  style={{ padding: '4px 9px', borderRadius: '5px', border: `1px solid ${s.enabled !== false ? 'rgba(16,185,129,0.5)' : 'var(--sov-border)'}`, background: s.enabled !== false ? 'rgba(16,185,129,0.14)' : 'var(--sov-panel-bg)', color: s.enabled !== false ? '#10b981' : 'var(--sov-muted)', fontSize: '10.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {s.enabled !== false ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(s)}
                  style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.12)', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

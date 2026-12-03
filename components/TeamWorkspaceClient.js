'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Users,
  FileText,
  KeyRound,
  ShieldCheck,
  Upload,
  Trash2,
  Copy,
  Check,
  Plus,
  ExternalLink,
  Download,
  Sparkles,
  Terminal,
  Bookmark,
  Lock,
  RefreshCw,
  FileSpreadsheet
} from 'lucide-react';

const TABS = [
  { id: 'workspace', label: 'Seats & Shared Views', icon: Users },
  { id: 'private-rag', label: 'Team Document RAG (25 PDFs)', icon: FileText },
  { id: 'api-mcp', label: 'Quotas, API & MCP Agent', icon: KeyRound },
  { id: 'digests-audit', label: 'Digests & Audit Packs', icon: ShieldCheck }
];

function QuotaBar({ label, used = 0, limit = null, accent = '#00f0ff', subtext = '' }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 8;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '14px', borderRadius: '10px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--sov-text)' }}>{label}</span>
        <span style={{ fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, color: accent }}>
          {used.toLocaleString()} / {limit ? limit.toLocaleString() : 'Unlimited'}
        </span>
      </div>
      <div style={{ height: '7px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.18)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: accent, borderRadius: '999px', transition: 'width 0.35s ease' }} />
      </div>
      {subtext && <span style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>{subtext}</span>}
    </div>
  );
}

export default function TeamWorkspaceClient() {
  const [activeTab, setActiveTab] = useState('workspace');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  // Forms
  const [inviteEmail, setInviteEmail] = useState('');
  const [wsName, setWsName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [coBrandFooter, setCoBrandFooter] = useState('');
  const [digestFrequency, setDigestFrequency] = useState('weekly');
  const [viewName, setViewName] = useState('');
  const [viewDesc, setViewDesc] = useState('');
  const [viewRegion, setViewRegion] = useState('GLOBAL');
  const [viewTheme, setViewTheme] = useState('obsidian');
  const [viewMinSev, setViewMinSev] = useState(3);

  // Private RAG Lite upload
  const [uploading, setUploading] = useState(false);
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteContent, setPasteContent] = useState('');

  // API / MCP copy & live ping
  const [copiedKey, setCopiedKey] = useState('');
  const [mcpPingResult, setMcpPingResult] = useState(null);
  const [pingingMcp, setPingingMcp] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/team/workspace', { cache: 'no-store' });
      if (res.status === 401) {
        setAuthRequired(true);
        setData(null);
        return;
      }
      const json = await res.json();
      setAuthRequired(false);
      setData(json);
      if (json?.workspace) {
        setWsName(json.workspace.name || '');
        setBrandName(json.workspace.brandName || '');
        setCoBrandFooter(json.workspace.coBrandFooter || '');
        setDigestFrequency(json.workspace.digestFrequency || 'weekly');
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message || 'Could not load workspace.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam && TABS.some((t) => t.id === tabParam)) setActiveTab(tabParam);
    }
    loadWorkspace();
    window.addEventListener('sovereign_session_refresh', loadWorkspace);
    return () => window.removeEventListener('sovereign_session_refresh', loadWorkspace);
  }, [loadWorkspace]);

  const copyText = (id, text) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {}
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'invite_member', email: inviteEmail.trim() })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not invite member.');
      setInviteEmail('');
      setStatusMsg({ type: 'success', text: `Seat activated for ${json.member.email}. They now inherit Team & API quotas and shared workspace access.` });
      loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleRemoveMember = async (email) => {
    try {
      const res = await fetch(`/api/team/workspace?memberEmail=${encodeURIComponent(email)}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setStatusMsg({ type: 'success', text: `Removed seat for ${email}.` });
        loadWorkspace();
      }
    } catch {}
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/workspace', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: wsName, brandName, coBrandFooter, digestFrequency })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update failed.');
      setStatusMsg({ type: 'success', text: 'Saved workspace branding & commercial reporting settings.' });
      loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleSaveView = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_view',
          name: viewName.trim(),
          description: viewDesc.trim(),
          state: { mapMode: 'vector3d', vectorTheme: viewTheme, region: viewRegion, minSeverity: viewMinSev }
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not save preset.');
      setViewName('');
      setViewDesc('');
      setStatusMsg({ type: 'success', text: `Shared map view "${json.view.name}" saved for all team seats.` });
      loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleDeleteView = async (viewId) => {
    await fetch(`/api/team/workspace?viewId=${encodeURIComponent(viewId)}`, { method: 'DELETE' });
    loadWorkspace();
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/team/private-docs', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Upload failed.');
      setStatusMsg({
        type: 'success',
        text: `Indexed "${json.doc.filename}" (${json.doc.wordCount} words, ${json.doc.chunkCount} chunks) into Team Document RAG vault.`
      });
      loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePasteDocSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/team/private-docs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: pasteTitle.trim() || 'internal-ai-policy-draft.md',
          content: pasteContent
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not index document.');
      setPasteTitle('');
      setPasteContent('');
      setStatusMsg({ type: 'success', text: `Indexed "${json.doc.filename}" into Team Document RAG vault.` });
      loadWorkspace();
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    await fetch(`/api/team/private-docs?id=${encodeURIComponent(docId)}`, { method: 'DELETE' });
    loadWorkspace();
  };

  const handlePingMcp = async () => {
    setPingingMcp(true);
    setMcpPingResult(null);
    try {
      const res = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })
      });
      const json = await res.json();
      setMcpPingResult({ ok: res.ok && !json.error, status: res.status, data: json });
    } catch (err) {
      setMcpPingResult({ ok: false, status: 0, data: { error: err.message } });
    } finally {
      setPingingMcp(false);
    }
  };

  const unlocked = Boolean(data?.unlocked);
  const tierLabel = data?.entitlements?.label || 'Explorer';
  const apiKeyDisplay = data?.licenseKey || 'SOV-YOUR-TEAM-API-KEY';
  const mcpConfigJson = JSON.stringify(
    {
      mcpServers: {
        sovereign: {
          url: 'https://app.sovdash.com/api/mcp',
          headers: {
            Authorization: `Bearer ${apiKeyDisplay}`
          }
        }
      }
    },
    null,
    2
  );

  if (loading) {
    return (
      <div className="editorial-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--sov-muted)', border: '1px solid var(--sov-border)', borderRadius: '12px', background: 'var(--sov-panel-bg)' }}>
        Loading Team Workspace &amp; Quota Telemetry...
      </div>
    );
  }

  if (authRequired || !unlocked) {
    const PREVIEW_CAPABILITIES = [
      {
        icon: Users,
        accent: '#10b981',
        badge: '5 SEATS INCLUDED · +$25/EXTRA SEAT',
        title: 'Shared Team Desk & Co-Branded Views',
        desc: 'Invite colleagues to inherit pooled quotas, share saved regional/severity map presets, and configure white-label client brief headers & confidentiality footers.',
        bullets: [
          'Instant seat provisioning & role controls',
          '1-click shared map & severity filter presets',
          'Clean unbranded or agency-branded PDF exports'
        ]
      },
      {
        icon: FileText,
        accent: '#f59e0b',
        badge: 'UP TO 25 PRIVATE DOCUMENTS',
        title: 'Team Document RAG Policy Vault',
        desc: 'Upload internal PDF policy drafts, vendor DPAs, or model cards so Ask SovDash AI compares your files side-by-side against 60+ national AI statutes with line citations.',
        bullets: [
          'Zero model training on uploaded client documents',
          'SHA-256 checksummed chunking & provenance',
          'Cross-referenced with EU AI Act, SB 53 & KR AI Basic Act'
        ]
      },
      {
        icon: Terminal,
        accent: '#00f0ff',
        badge: '25,000 REQ/MO METERED',
        title: 'REST, GeoJSON & Authenticated MCP Server',
        desc: 'Plug Sovereign directly into Claude Desktop, Cursor, or Antigravity via Streamable HTTP JSON-RPC 2.0, plus bulk GeoJSON & historical REST endpoints.',
        bullets: [
          '1-click copy config snippet for Claude & Cursor',
          'Slack, Microsoft Teams & Zapier real-time webhooks',
          'Full historical signal archive (?timespan=all)'
        ]
      },
      {
        icon: ShieldCheck,
        accent: '#a78bfa',
        badge: 'COMMERCIAL LICENSING',
        title: 'Scheduled Digests & SHA-256 Audit Packs',
        desc: 'Generate compliance-grade evidence packs bundling primary statutory URLs, NATO Admiralty A1/A2 grades, UTC timestamps, and immutable workspace audit trails.',
        bullets: [
          'Export Print-Ready PDF, JSON, CSV & Markdown',
          'Weekly or daily automated digest delivery (Beta)',
          'Full commercial client-reporting license included'
        ]
      }
    ];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          className="editorial-card"
          style={{
            padding: '24px 26px',
            borderRadius: '14px',
            border: '1px solid rgba(16, 185, 129, 0.42)',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(0, 240, 255, 0.05))',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', maxWidth: '720px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#10b981', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', fontWeight: 800, letterSpacing: '0.1em' }}>
              <Lock size={13} />
              <span>{authRequired ? 'SIGN IN OR ACTIVATE TEAM & API LICENSE' : `CURRENT PLAN: ${tierLabel.toUpperCase()} · WORKSPACE CONTROL PLANE`}</span>
            </div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--sov-text)' }}>
              Team &amp; API ($129/mo · $103/mo billed annually)
            </h2>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
              Built for research teams, legal desks, and engineering workflows. Unlock 5 shared seats, 2,000 pooled AI queries/mo, the 25-PDF Team Document RAG vault, 25,000 req/mo REST &amp; MCP API access, and commercial client reporting.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <a
              href="https://sovdash.com/checkout.html?plan=team&period=yearly&seats=5"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '10px 18px', borderRadius: '8px', background: '#10b981', color: '#020617', fontWeight: 800, fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              ACTIVATE TEAM &amp; API ↗
            </a>
            <a
              href="https://sovdash.com/pricing.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontWeight: 700, fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)', textDecoration: 'none' }}
            >
              COMPARE ALL 4 PLANS
            </a>
          </div>
        </div>

        {/* Value-first 2x2 Architecture Showcase (clean preview without disabled inputs) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '16px' }}>
          {PREVIEW_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <section
                key={cap.title}
                className="editorial-card"
                style={{
                  background: 'var(--sov-panel-bg)',
                  border: '1px solid var(--sov-border)',
                  borderRadius: '12px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '30px', height: '30px', borderRadius: '8px', background: `${cap.accent}18`, border: `1px solid ${cap.accent}44`, color: cap.accent, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon size={15} />
                    </span>
                    <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: cap.accent, letterSpacing: '0.06em' }}>
                      {cap.badge}
                    </span>
                  </div>
                </div>
                <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 800, color: 'var(--sov-text)' }}>
                  {cap.title}
                </h3>
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
                  {cap.desc}
                </p>
                <ul style={{ margin: '2px 0 0', paddingLeft: '16px', fontSize: '12px', color: 'var(--sov-text)', lineHeight: 1.65 }}>
                  {cap.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Dedicated Enterprise & Live API Docs Strip */}
        <div
          className="editorial-card"
          style={{
            padding: '14px 18px',
            borderRadius: '11px',
            border: '1px solid rgba(167, 139, 250, 0.35)',
            background: 'var(--sov-panel-bg)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ fontSize: '12.5px', color: 'var(--sov-muted)' }}>
            <strong style={{ color: 'var(--sov-text)' }}>Need a private VPC, Okta/Entra SSO, or 100k+ internal documents?</strong> Explore custom Enterprise platform builds or test our public API endpoints first.
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Link
              href="/developers"
              style={{ padding: '7px 12px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-accent)', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              API &amp; MCP DOCS
            </Link>
            <a
              href="https://sovdash.com/enterprise.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '7px 12px', borderRadius: '7px', border: '1px solid rgba(167, 139, 250, 0.45)', background: 'rgba(167, 139, 250, 0.14)', color: '#a855f7', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              ENTERPRISE CUSTOM ↗
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Active Team Telemetry Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <QuotaBar
          label="Pooled Ask SovDash AI Queries"
          used={data.usage?.aiQueries || 0}
          limit={data.tier === 'enterprise' ? null : data.entitlements?.aiQueriesPerMonth || 2000}
          accent="#00f0ff"
          subtext={`Resets ${String(data.usage?.resetDate || '').slice(0, 10)} UTC`}
        />
        <QuotaBar
          label="Metered REST / GeoJSON / MCP Calls"
          used={(data.usage?.apiRequests || 0) + (data.usage?.mcpRequests || 0)}
          limit={data.tier === 'enterprise' ? null : data.entitlements?.apiRequestsPerMonth || 25000}
          accent="#34d399"
          subtext={`REST: ${data.usage?.apiRequests || 0} · MCP: ${data.usage?.mcpRequests || 0}`}
        />
        <QuotaBar
          label="Workspace Seats Active"
          used={Math.max(1, data.members?.length || 1)}
          limit={data.workspace?.seatLimit || 5}
          accent="#a78bfa"
          subtext={`${data.workspace?.name || 'Team Desk'} · +$25/extra seat`}
        />
        <QuotaBar
          label="Team Document RAG Vault"
          used={data.privateDocs?.length || 0}
          limit={data.entitlements?.maxPrivateDocs || 25}
          accent="#f59e0b"
          subtext="Indexed PDF, Markdown & policy drafts"
        />
      </div>

      {statusMsg && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '8px',
            border: `1px solid ${statusMsg.type === 'error' ? 'rgba(244,63,94,0.45)' : 'rgba(16,185,129,0.45)'}`,
            background: statusMsg.type === 'error' ? 'rgba(244,63,94,0.12)' : 'rgba(16,185,129,0.12)',
            color: statusMsg.type === 'error' ? '#fda4af' : '#6ee7b7',
            fontSize: '13px'
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '12px' }}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: `1px solid ${isActive ? '#34d399' : 'var(--sov-border)'}`,
                background: isActive ? 'rgba(16, 185, 129, 0.14)' : 'var(--sov-panel-bg)',
                color: isActive ? '#34d399' : 'var(--sov-text)',
                fontSize: '12px',
                fontWeight: 700,
                fontFamily: 'var(--font-jetbrains-fallback)',
                cursor: 'pointer'
              }}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SEATS, BRANDING & SHARED SAVED MAP VIEWS */}
      {activeTab === 'workspace' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px', alignItems: 'start' }}>
          {/* Team Seats Card */}
          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Team Seats ({data?.members?.length || 1} / {data?.workspace?.seatLimit || 5})</h3>
              <a
                href="https://sovdash.com/checkout.html?plan=team&period=monthly&seats=6"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: '11px', color: '#34d399', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                + ADD SEATS ($25/mo) ↗
              </a>
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
              Invited teammates automatically inherit your Team &amp; API workspace tier, 2,000 pooled AI queries, shared watchlists, saved map views, and Team Document RAG vault when they sign in.
            </p>
            <form onSubmit={handleInvite} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="email"
                required
                disabled={!unlocked}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@organization.com"
                style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '13px' }}
              />
              <button
                type="submit"
                disabled={!unlocked}
                style={{ padding: '8px 14px', borderRadius: '6px', border: '1px solid rgba(52, 211, 153, 0.5)', background: 'rgba(16, 185, 129, 0.16)', color: '#34d399', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: unlocked ? 'pointer' : 'not-allowed' }}
              >
                INVITE SEAT
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(data?.members || []).map((m) => (
                <div key={m.id || m.email} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>{m.email}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{String(m.role || 'member').toUpperCase()} · {String(m.status || 'active').toUpperCase()}</div>
                  </div>
                  {m.role !== 'owner' && unlocked && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.email)}
                      style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)', color: '#fda4af', borderRadius: '6px', padding: '5px', cursor: 'pointer' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Commercial / Co-Branding Settings */}
            <form onSubmit={handleSaveSettings} style={{ borderTop: '1px solid var(--sov-border)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                COMMERCIAL &amp; CLIENT-REPORTING CO-BRANDING
              </div>
              <input
                type="text"
                disabled={!unlocked}
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                placeholder="Workspace Name (e.g. Acme Global Risk Desk)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
              />
              <input
                type="text"
                disabled={!unlocked}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Report Header Brand (leave blank for clean unbranded client exports)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
              />
              <input
                type="text"
                disabled={!unlocked}
                value={coBrandFooter}
                onChange={(e) => setCoBrandFooter(e.target.value)}
                placeholder="Client Footer Note (e.g. Prepared by Acme Advisory · Confidential)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
              />
              <button
                type="submit"
                disabled={!unlocked}
                style={{ alignSelf: 'flex-start', padding: '8px 14px', borderRadius: '6px', border: '1px solid rgba(0, 240, 255, 0.45)', background: 'rgba(0, 240, 255, 0.14)', color: 'var(--sov-accent)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: unlocked ? 'pointer' : 'not-allowed' }}
              >
                SAVE WORKSPACE SETTINGS
              </button>
            </form>
          </section>

          {/* Shared Map Views & Filter Presets */}
          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bookmark size={16} style={{ color: 'var(--sov-accent)' }} />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Shared Saved Map Views &amp; Filter Presets</h3>
            </div>
            <form onSubmit={handleSaveView} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input
                type="text"
                required
                disabled={!unlocked}
                value={viewName}
                onChange={(e) => setViewName(e.target.value)}
                placeholder="Preset Name (e.g. Europe S4+ Enforcement + Blueprint)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '13px' }}
              />
              <input
                type="text"
                disabled={!unlocked}
                value={viewDesc}
                onChange={(e) => setViewDesc(e.target.value)}
                placeholder="Notes for team analysts (optional)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                <select value={viewRegion} onChange={(e) => setViewRegion(e.target.value)} style={{ padding: '7px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}>
                  <option value="GLOBAL">Global</option>
                  <option value="EUROPE">Europe</option>
                  <option value="AMERICAS">Americas</option>
                  <option value="ASIA-PAC">Asia-Pac</option>
                  <option value="MENA/AFR">MENA / Africa</option>
                </select>
                <select value={viewTheme} onChange={(e) => setViewTheme(e.target.value)} style={{ padding: '7px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}>
                  <option value="obsidian">Vector Obsidian</option>
                  <option value="blueprint">Atlas Blueprint</option>
                  <option value="editorial">Editorial Paper</option>
                  <option value="thermal">Thermal Night</option>
                  <option value="emerald">Emerald Topo</option>
                  <option value="solaris">Solaris Gold</option>
                </select>
                <select value={viewMinSev} onChange={(e) => setViewMinSev(Number(e.target.value))} style={{ padding: '7px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12px' }}>
                  <option value={1}>SEV-1+</option>
                  <option value={2}>SEV-2+</option>
                  <option value={3}>SEV-3+</option>
                  <option value={4}>SEV-4+</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!unlocked}
                style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '6px', border: '1px solid rgba(0, 240, 255, 0.45)', background: 'rgba(0, 240, 255, 0.15)', color: 'var(--sov-accent)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: unlocked ? 'pointer' : 'not-allowed' }}
              >
                <Plus size={13} /> SAVE SHARED PRESET
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
              {(data?.savedViews || []).length === 0 ? (
                <div style={{ padding: '16px', borderRadius: '8px', border: '1px dashed var(--sov-border)', color: 'var(--sov-muted)', fontSize: '12.5px', textAlign: 'center' }}>
                  No shared views saved yet. Save a regional + theme preset above so any team seat can jump directly into the exact same globe view.
                </div>
              ) : (
                data.savedViews.map((v) => (
                  <div key={v.id} style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700 }}>{v.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                        {v.state?.region || 'GLOBAL'} · {v.state?.vectorTheme || 'obsidian'} · SEV-{v.state?.minSeverity || 2}+
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Link
                        href={`/?region=${encodeURIComponent(v.state?.region || 'GLOBAL')}&theme=${encodeURIComponent(v.state?.vectorTheme || 'obsidian')}`}
                        style={{ padding: '5px 9px', borderRadius: '6px', background: 'rgba(0,240,255,0.14)', border: '1px solid rgba(0,240,255,0.4)', color: 'var(--sov-accent)', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
                      >
                        OPEN ↗
                      </Link>
                      {unlocked && (
                        <button type="button" onClick={() => handleDeleteView(v.id)} style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)', color: '#fda4af', borderRadius: '6px', padding: '5px', cursor: 'pointer' }}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: PRIVATE RAG LITE (25-DOC VAULT) */}
      {activeTab === 'private-rag' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Upload size={16} style={{ color: '#f59e0b' }} />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Upload Internal PDFs or Policy Drafts (Up to 25 Docs)</h3>
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
              Uploaded documents are chunked and scoped strictly to your Team workspace. When any teammate queries <strong>Ask SovDash AI</strong>, uploaded files are cross-referenced side-by-side against Sovereign&apos;s 60+ national AI laws with <code>[P1]..[P4]</code> inline citations.
            </p>

            <label
              style={{
                padding: '22px',
                borderRadius: '10px',
                border: '1.5px dashed rgba(245, 158, 11, 0.5)',
                background: 'rgba(245, 158, 11, 0.06)',
                textAlign: 'center',
                cursor: unlocked ? 'pointer' : 'not-allowed',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Upload size={20} style={{ color: '#f59e0b' }} />
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-text)' }}>
                {uploading ? 'Extracting & Indexing Document...' : 'Click to upload .PDF, .MD, .TXT, or .CSV (max 4 MB)'}
              </span>
              <span style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>Zero training on uploaded client documents · SHA-256 checksummed</span>
              <input type="file" accept=".pdf,.md,.txt,.csv,.json" disabled={!unlocked || uploading} onChange={handleFileUpload} style={{ display: 'none' }} />
            </label>

            <form onSubmit={handlePasteDocSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--sov-border)', paddingTop: '12px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>OR PASTE INTERNAL POLICY EXCERPT / CLAUSE</span>
              <input
                type="text"
                disabled={!unlocked}
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Filename (e.g. Acme-AI-Governance-Policy-v2.md)"
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px' }}
              />
              <textarea
                rows={4}
                required
                disabled={!unlocked}
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
                placeholder="Paste internal AI compliance policy, model card, vendor DPA, or incident response SOP..."
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '12.5px', resize: 'vertical' }}
              />
              <button
                type="submit"
                disabled={!unlocked || uploading}
                style={{ alignSelf: 'flex-start', padding: '8px 14px', borderRadius: '6px', border: '1px solid rgba(245, 158, 11, 0.5)', background: 'rgba(245, 158, 11, 0.16)', color: '#fbbf24', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: unlocked ? 'pointer' : 'not-allowed' }}
              >
                INDEX INTO PRIVATE VAULT
              </button>
            </form>
          </section>

          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                Indexed Private Vault ({data?.privateDocs?.length || 0} / {data?.entitlements?.maxPrivateDocs || 25})
              </h3>
              <Link
                href="/"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                <Sparkles size={13} /> ASK SOVDASH AI ↗
              </Link>
            </div>
            {(data?.privateDocs || []).length === 0 ? (
              <div style={{ padding: '24px', borderRadius: '8px', border: '1px dashed var(--sov-border)', color: 'var(--sov-muted)', fontSize: '13px', textAlign: 'center' }}>
                No private workspace documents indexed yet. Upload an internal AI policy PDF or vendor SLA on the left to cross-reference it against EU AI Act, SB 53, or South Korea AI Basic Act in Ask SovDash AI.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {data.privateDocs.map((doc) => (
                  <div key={doc.id} style={{ padding: '12px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 700 }}>{doc.filename}</div>
                      <div style={{ fontSize: '11px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                        {doc.wordCount} words · {doc.chunkCount} chunks · SHA-256 {String(doc.sha256 || '').slice(0, 12)}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.4 }}>{doc.preview}...</div>
                    </div>
                    {unlocked && (
                      <button type="button" onClick={() => handleDeleteDoc(doc.id)} style={{ background: 'rgba(244,63,94,0.12)', border: '1px solid rgba(244,63,94,0.35)', color: '#fda4af', borderRadius: '6px', padding: '6px', cursor: 'pointer' }}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: QUOTAS, API KEY & AUTHENTICATED MCP SERVER */}
      {activeTab === 'api-mcp' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <KeyRound size={16} style={{ color: '#00f0ff' }} />
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Bearer API Key &amp; Metered Limits</h3>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <code style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-accent)', wordBreak: 'break-all' }}>{apiKeyDisplay}</code>
              <button
                type="button"
                onClick={() => copyText('apikey', apiKeyDisplay)}
                style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'transparent', color: 'var(--sov-text)', fontSize: '11px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                {copiedKey === 'apikey' ? <Check size={12} style={{ color: '#34d399' }} /> : <Copy size={12} />}
                <span>{copiedKey === 'apikey' ? 'COPIED' : 'COPY'}</span>
              </button>
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--sov-muted)', lineHeight: 1.65 }}>
              <li><strong>25,000 metered requests/month</strong> shared across REST, GeoJSON &amp; MCP calls</li>
              <li>Up to <strong>250 records/call</strong> + full historical archive (<code>?timespan=all</code>)</li>
              <li>Rate-limit headers returned on every response (<code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code>)</li>
            </ul>
            <Link href="/developers" style={{ alignSelf: 'flex-start', padding: '8px 14px', borderRadius: '6px', border: '1px solid rgba(0,240,255,0.45)', background: 'rgba(0,240,255,0.14)', color: 'var(--sov-accent)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
              OPEN INTERACTIVE API &amp; MCP DOCS ↗
            </Link>
          </section>

          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(52, 211, 153, 0.4)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Terminal size={16} style={{ color: '#34d399' }} />
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Authenticated MCP Server (Claude / Cursor / Agents)</h3>
              </div>
              <button
                type="button"
                onClick={() => copyText('mcp', mcpConfigJson)}
                style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid rgba(52,211,153,0.45)', background: 'rgba(16,185,129,0.14)', color: '#34d399', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                {copiedKey === 'mcp' ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedKey === 'mcp' ? 'CONFIG COPIED' : 'COPY MCP JSON'}</span>
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
              Plug Sovereign directly into Claude Desktop, Cursor, or internal AI agents via Streamable HTTP JSON-RPC 2.0 at <code>https://app.sovdash.com/api/mcp</code>. Exposes <code>search_live_signals</code>, <code>get_jurisdiction_profile</code>, <code>compare_legal_diff</code>, and <code>ask_sovdash_rag</code>.
            </p>
            <pre style={{ margin: 0, padding: '12px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', overflowX: 'auto' }}>
              {mcpConfigJson}
            </pre>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handlePingMcp}
                disabled={pingingMcp}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 13px', borderRadius: '6px', border: '1px solid rgba(52, 211, 153, 0.5)', background: 'rgba(16, 185, 129, 0.16)', color: '#34d399', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, cursor: 'pointer' }}
              >
                <RefreshCw size={12} />
                <span>{pingingMcp ? 'PINGING MCP...' : 'TEST LIVE MCP tools/list'}</span>
              </button>
              {mcpPingResult && (
                <span style={{ fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: mcpPingResult.ok ? '#34d399' : '#fda4af' }}>
                  {mcpPingResult.ok
                    ? `✓ Connected (${mcpPingResult.data?.result?.tools?.length || 4} tools live)`
                    : `HTTP ${mcpPingResult.status}: ${mcpPingResult.data?.error?.message || 'Team & API key required'}`}
                </span>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: SCHEDULED EXECUTIVE DIGESTS & 1-CLICK AUDIT CITATION PACKS */}
      {activeTab === 'digests-audit' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px', alignItems: 'start' }}>
          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Scheduled Executive Digests &amp; Commercial Exports</h3>
            <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
              Generate clean, unbranded or co-branded client-ready executive briefings pulled live from your shared watchlists and critical global signals.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '9px' }}>
              <a
                href="/api/team/digest?format=html"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 13px', borderRadius: '7px', border: '1px solid rgba(0,240,255,0.45)', background: 'rgba(0,240,255,0.14)', color: 'var(--sov-accent)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                <ExternalLink size={13} /> PRINT-READY PDF BRIEF ↗
              </a>
              <a
                href="/api/team/digest?format=html&unbranded=1"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 13px', borderRadius: '7px', border: '1px solid rgba(52,211,153,0.45)', background: 'rgba(16,185,129,0.14)', color: '#34d399', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                <ExternalLink size={13} /> CLEAN UNBRANDED CLIENT PDF ↗
              </a>
              <a
                href="/api/team/digest?format=markdown"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 13px', borderRadius: '7px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                <Download size={13} /> MARKDOWN DIGEST
              </a>
            </div>

            <div style={{ borderTop: '1px solid var(--sov-border)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700 }}>1-Click Verifiable Citation &amp; Audit Export Pack</h4>
              <p style={{ margin: 0, fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
                Bundles verified source URLs, UTC timestamps, NATO Admiralty grades, severity scores, SHA-256 content hashes, private doc provenance, and your team&apos;s compliance audit log.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <a href="/api/team/audit-pack?format=json" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(167,139,250,0.45)', background: 'rgba(167,139,250,0.14)', color: '#c4b5fd', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
                  <Download size={12} /> AUDIT PACK (.JSON)
                </a>
                <a href="/api/team/audit-pack?format=csv" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
                  <FileSpreadsheet size={12} /> CITATIONS (.CSV)
                </a>
                <a href="/api/team/audit-pack?format=markdown" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
                  <Download size={12} /> EVIDENCE PACK (.MD)
                </a>
              </div>
            </div>
          </section>

          <section className="editorial-card" style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>Recent Workspace Audit Trail</h3>
            {(data?.auditLogs || []).length === 0 ? (
              <div style={{ padding: '20px', borderRadius: '8px', border: '1px dashed var(--sov-border)', color: 'var(--sov-muted)', fontSize: '12.5px', textAlign: 'center' }}>
                Workspace activity (AI queries, private document uploads, webhook dispatches, seat changes, and audit pack exports) is automatically timestamped here.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto' }}>
                {data.auditLogs.map((ev) => (
                  <div key={ev.id} style={{ padding: '9px 11px', borderRadius: '7px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>{String(ev.eventType || '').toUpperCase()}</span>
                      <span style={{ color: 'var(--sov-muted)' }}>{String(ev.createdAt || '').slice(0, 16).replace('T', ' ')} UTC</span>
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--sov-text)' }}>{ev.summary}</div>
                    <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>{ev.userEmail}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

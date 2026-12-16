'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  FileText,
  Download,
  Copy,
  Check,
  Sparkles,
  Pin,
  ExternalLink,
  Printer,
  Search,
  Globe,
  ShieldCheck,
  FileCode2,
  ArrowUpRight,
  RotateCcw
} from 'lucide-react';
import { sha256Hex, generateCitations } from '@/lib/provenance';
import { REGION_AND_BLOC_FILTERS, matchesRegionOrBloc } from '@/lib/regionBlocs';
import { stripHtmlToCleanText } from '@/lib/textClean';
import { openCourtReadyDossierPdf, downloadEvidenceJsonPack } from '@/lib/evidenceDossierBuilder';

const BRIEF_PRESETS = [
  { label: 'EU & G7 Compliance', region: 'eu', jurisdiction: 'all', pillar: 'AI Governance & Policy', severity: 2 },
  { label: 'Global South AI Policy', region: 'brics', jurisdiction: 'all', pillar: 'AI Governance & Policy', severity: 2 },
  { label: 'Autonomous Weapons & Defense', region: 'global', jurisdiction: 'all', pillar: 'Autonomous Weapons & Military AI', severity: 3 },
  { label: 'Compute & Chip Security', region: 'global', jurisdiction: 'all', pillar: 'Compute, Chips & Infrastructure', severity: 2 }
];

const STARTER_PROMPTS = [
  'Compare EU AI Act systemic risk obligations with California SB 53',
  'Summarize frontier compute concentration vs binding AI laws',
  'What recent autonomous weapons and cyber-AI signals are tracked?'
];

const PILLAR_OPTIONS = [
  'all',
  'AI Governance & Policy',
  'Autonomous Weapons & Military AI',
  'Cyber & Espionage',
  'Compute, Chips & Infrastructure',
  'Digital Rights & Surveillance'
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function BriefGeneratorClient({
  jurisdictions = [],
  sagriList = [],
  signals = [],
  clusters = [],
  initialJurisdiction = 'all'
}) {
  const [selectedRegion, setSelectedRegion] = useState('global');
  const [selectedJurisdiction, setSelectedJurisdiction] = useState(initialJurisdiction || 'all');
  const [selectedPillar, setSelectedPillar] = useState('all');
  const [timeframe, setTimeframe] = useState('90d');
  const [minSeverity, setMinSeverity] = useState(2);
  const [keywordFilter, setKeywordFilter] = useState('');
  const [maxIncludedSignals, setMaxIncludedSignals] = useState(20);
  const [classificationTag, setClassificationTag] = useState('OSINT / OPEN ACCESS');
  const [copied, setCopied] = useState(false);
  const [copiedCitId, setCopiedCitId] = useState('');

  // Citation-locked Copilot state
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [copilotError, setCopilotError] = useState(null);
  const [copilotQuotaError, setCopilotQuotaError] = useState(null);
  const [copilotResult, setCopilotResult] = useState(null);
  const [pinnedAnalyses, setPinnedAnalyses] = useState([]);

  const activeJurisdiction = useMemo(
    () => jurisdictions.find((j) => j.slug === selectedJurisdiction) || null,
    [jurisdictions, selectedJurisdiction]
  );

  const activeBloc = useMemo(
    () => REGION_AND_BLOC_FILTERS.find((b) => b.id === selectedRegion) || REGION_AND_BLOC_FILTERS[0],
    [selectedRegion]
  );

  // Pre-clean all signal titles & summaries once
  const cleanedSignals = useMemo(
    () =>
      (signals || []).map((s) => ({
        ...s,
        title: stripHtmlToCleanText(s.title || 'AI Policy Signal'),
        summary: stripHtmlToCleanText(s.summary || '')
      })),
    [signals]
  );

  const filteredSignals = useMemo(() => {
    const now = Date.now();
    const daysMs =
      timeframe === '7d' ? 7 * 86400000 : timeframe === '21d' ? 21 * 86400000 : timeframe === '90d' ? 90 * 86400000 : null;
    const kw = keywordFilter.trim().toLowerCase();

    return cleanedSignals.filter((sig) => {
      if ((Number(sig.severity) || 1) < minSeverity) return false;

      if (daysMs) {
        const ts = new Date(sig.timestamp || sig.original_post_time || 0).getTime();
        if (!ts || now - ts > daysMs) return false;
      }

      if (selectedRegion !== 'global' && !matchesRegionOrBloc(sig, selectedRegion)) {
        return false;
      }

      if (selectedPillar !== 'all') {
        const p = String(sig.pillar || sig.category || '').toLowerCase();
        if (!p.includes(selectedPillar.toLowerCase().split('&')[0].trim())) return false;
      }

      if (activeJurisdiction) {
        const hay = `${sig.location || ''} ${sig.title || ''} ${sig.summary || ''}`.toLowerCase();
        const pats = activeJurisdiction.matchPatterns || [activeJurisdiction.name.toLowerCase()];
        const hit = pats.some((pat) => hay.includes(String(pat).toLowerCase()));
        if (!hit) return false;
      }

      if (kw) {
        const hay = `${sig.title} ${sig.summary} ${sig.location} ${sig.source} ${sig.pillar}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }

      return true;
    });
  }, [cleanedSignals, timeframe, minSeverity, selectedRegion, selectedPillar, activeJurisdiction, keywordFilter]);

  const filteredClusters = useMemo(() => {
    if (!activeJurisdiction) return clusters;
    return (clusters || []).filter(
      (c) =>
        c.jurisdictionSlug === activeJurisdiction.slug ||
        `${c.country || ''} ${c.address || ''}`.toLowerCase().includes(activeJurisdiction.name.toLowerCase())
    );
  }, [clusters, activeJurisdiction]);

  const relevantSagri = useMemo(() => {
    if (activeJurisdiction) {
      return sagriList.filter((s) => s.slug === activeJurisdiction.slug);
    }
    return sagriList.slice(0, 6);
  }, [sagriList, activeJurisdiction]);

  const metrics = useMemo(() => {
    const total = filteredSignals.length;
    const highSev = filteredSignals.filter((s) => (Number(s.severity) || 1) >= 4).length;
    const highRel = filteredSignals.filter((s) => String(s.admiraltyGrade || '').startsWith('A')).length;
    const parityPct = total > 0 ? Math.round((highRel / total) * 100) : 0;
    const totalMw = Math.round(filteredClusters.reduce((acc, c) => acc + (Number(c.powerMw) || 0), 0));
    const avgSagri = relevantSagri.length
      ? Math.round(relevantSagri.reduce((acc, s) => acc + (Number(s.score ?? s.totalScore) || 0), 0) / relevantSagri.length)
      : 0;
    const uniqueLocations = new Set(
      filteredSignals
        .map((s) => String(s.location || '').split(',').pop()?.trim())
        .filter((x) => x && !/^global/i.test(x))
    ).size;
    const catCounts = filteredSignals.reduce((acc, s) => {
      const k = s.category || 'Political';
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});
    return { total, highSev, parityPct, totalMw, avgSagri, uniqueLocations, catCounts };
  }, [filteredSignals, filteredClusters, relevantSagri]);

  const topSignals = useMemo(
    () => filteredSignals.slice(0, maxIncludedSignals),
    [filteredSignals, maxIncludedSignals]
  );

  const oscolaRefs = useMemo(() => {
    return topSignals.slice(0, 15).map((s) => {
      const cit = generateCitations({
        id: s.id,
        title: s.title,
        source: s.source,
        location: s.location,
        timestamp: s.timestamp,
        url: s.url
      });
      return { id: s.id, oscola: cit.oscola };
    });
  }, [topSignals]);

  const scopeLabel = activeJurisdiction
    ? activeJurisdiction.name
    : selectedRegion !== 'global'
      ? `${activeBloc?.label || selectedRegion} Bloc`
      : `Global (${jurisdictions.length} Tracked Jurisdictions)`;

  const briefDigest = useMemo(() => {
    const scopeStr = `${selectedRegion}|${selectedJurisdiction}|${selectedPillar}|${timeframe}|${minSeverity}|${keywordFilter}|${topSignals.map((s) => s.id).join(',')}`;
    return sha256Hex(scopeStr).slice(0, 16);
  }, [selectedRegion, selectedJurisdiction, selectedPillar, timeframe, minSeverity, keywordFilter, topSignals]);

  const executiveSummaryText = useMemo(() => {
    const topCats = Object.entries(metrics.catCounts || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([c, n]) => `${c} (${n})`)
      .join(', ');

    if (metrics.total === 0) {
      return `No signals matched the active filter criteria (${scopeLabel}, ${timeframe.toUpperCase()}, SEV-${minSeverity}+). Broaden the time horizon or lower the severity floor to populate this briefing.`;
    }
    return `This executive briefing synthesizes ${metrics.total} verified intelligence signals across ${metrics.uniqueLocations || 'multiple'} locations within ${scopeLabel} over the ${timeframe.toUpperCase()} window. High-severity developments (SEV-4+) account for ${metrics.highSev} record${metrics.highSev === 1 ? '' : 's'}, while ${metrics.parityPct}% of matched signals carry Admiralty Grade A reliability. Leading signal concentrations appear in ${topCats || 'core AI governance tracks'}, alongside ${filteredClusters.length} tracked frontier compute clusters (${metrics.totalMw.toLocaleString()} MW combined capacity).`;
  }, [metrics, scopeLabel, timeframe, minSeverity, filteredClusters.length]);

  const buildMarkdownBrief = () => {
    const dateIso = new Date().toISOString().slice(0, 10);
    const lines = [
      `# Sovereign Observatory — Executive Intelligence Brief`,
      ``,
      `- **Distribution:** ${classificationTag}`,
      `- **Generated:** ${new Date().toISOString()}`,
      `- **Scope:** ${scopeLabel}`,
      `- **Pillar Filter:** ${selectedPillar === 'all' ? 'All 5 Policy Pillars' : selectedPillar}`,
      `- **Timeframe:** ${timeframe.toUpperCase()} | **Minimum Severity:** SEV-${minSeverity}+`,
      ...(keywordFilter.trim() ? [`- **Keyword Filter:** \`${keywordFilter.trim()}\``] : []),
      `- **SHA-256 Digest:** \`${briefDigest}\``,
      ``,
      `## Executive Assessment`,
      executiveSummaryText,
      ``,
      `## 1. Key Observatory Metrics`,
      `- **Verified Signals Matched:** ${metrics.total} (${metrics.highSev} high-severity SEV-4+)`,
      `- **Admiralty A-Grade Reliability:** ${metrics.parityPct}%`,
      `- **Tracked Frontier Compute:** ${metrics.totalMw.toLocaleString()} MW (${filteredClusters.length} clusters)`,
      `- **Average SAGRI Readiness Score:** ${metrics.avgSagri}/100`,
      ``
    ];

    if (activeJurisdiction) {
      lines.push(
        `## 2. Statutory & Institutional Context — ${activeJurisdiction.name}`,
        `- **Governance Posture:** ${activeJurisdiction.posture}`,
        `- **Primary Regulator / Institute:** ${activeJurisdiction.regulator}`,
        `- **Treaty Status:** ${activeJurisdiction.treatyStatus}`,
        ``
      );
      if (activeJurisdiction.flagshipInstruments?.length) {
        lines.push(`### Flagship Instruments`);
        for (const inst of activeJurisdiction.flagshipInstruments) {
          lines.push(`- **${inst.name}** (${inst.status} · Effective ${inst.effectiveDate}): ${stripHtmlToCleanText(inst.summary)}`);
        }
        lines.push('');
      }
    } else {
      lines.push(`## 2. Top Sovereign AI Governance Readiness (SAGRI) Leaders`);
      for (const s of relevantSagri) {
        lines.push(`- **${s.name}** (${s.iso}): **${s.score ?? s.totalScore ?? 0}/100** (${s.posture})`);
      }
      lines.push('');
    }

    if (pinnedAnalyses.length > 0) {
      lines.push(`## 3. Pinned Citation-Locked Research Analysis`);
      for (const item of pinnedAnalyses) {
        lines.push(`### Q: ${item.question}`, ``, stripHtmlToCleanText(item.answer), ``, `**Verified Sources:**`);
        for (const c of item.citations || []) {
          lines.push(`- [${c.index}] ${c.title} (Admiralty ${c.admiraltyGrade}) — ${c.permalink}`);
        }
        lines.push('');
      }
    }

    lines.push(`## ${pinnedAnalyses.length > 0 ? '4' : '3'}. Verified Signal Log (Top ${topSignals.length} of ${filteredSignals.length})`);
    for (const sig of topSignals) {
      const dateOnly = sig.timestamp ? String(sig.timestamp).slice(0, 10) : dateIso;
      lines.push(
        `### [${sig.admiraltyGrade} · SEV-${sig.severity}] ${sig.title}`,
        `*${sig.location} · ${dateOnly} · Source: ${sig.source} · MIT Risk: \`${sig.mitCode}\` · SHA-256: \`${String(sig.sha256 || '').slice(0, 12)}\`*`,
        ``,
        sig.summary ? `${sig.summary}` : '',
        `[Open Verified Signal Dossier](https://app.sovdash.com/signal/${encodeURIComponent(sig.id)})${sig.url ? ` | [Primary Source](${sig.url})` : ''}`,
        ``
      );
    }

    lines.push(`## ${pinnedAnalyses.length > 0 ? '5' : '4'}. OSCOLA Academic References`);
    oscolaRefs.forEach((r, idx) => {
      lines.push(`${idx + 1}. ${r.oscola}`);
    });
    lines.push('');
    return lines.join('\n');
  };

  const triggerDownload = (content, mimeType, ext) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    const scopeSlug = activeJurisdiction ? selectedJurisdiction : selectedRegion;
    a.href = url;
    a.download = `sovereign-brief-${scopeSlug}-${dateStr}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdownBrief());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleDownloadMarkdown = () => {
    triggerDownload(buildMarkdownBrief(), 'text/markdown;charset=utf-8', 'md');
  };

  const handleDownloadJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      classification: classificationTag,
      digestSha256Prefix: briefDigest,
      scope: { region: selectedRegion, jurisdiction: selectedJurisdiction, pillar: selectedPillar, timeframe, minSeverity, keywordFilter },
      executiveSummary: executiveSummaryText,
      metrics,
      sagri: relevantSagri,
      pinnedAnalyses,
      signals: topSignals,
      oscolaCitations: oscolaRefs
    };
    triggerDownload(JSON.stringify(payload, null, 2), 'application/json;charset=utf-8', 'json');
  };

  const handleDownloadHtml = () => {
    const rowsHtml = topSignals
      .map(
        (sig) => `
      <div class="sig">
        <div class="sig-meta">ADMIRALTY ${escapeHtml(sig.admiraltyGrade)} · SEV-${sig.severity} · ${escapeHtml(sig.mitCode)} · ${escapeHtml(sig.location)} · ${escapeHtml(String(sig.timestamp || '').slice(0, 10))}</div>
        <h3><a href="https://app.sovdash.com/signal/${encodeURIComponent(sig.id)}">${escapeHtml(sig.title)}</a></h3>
        ${sig.summary ? `<p>${escapeHtml(sig.summary)}</p>` : ''}
        <div class="sig-src">Source: ${escapeHtml(sig.source)}${sig.url ? ` — <a href="${escapeHtml(sig.url)}">Original Reference</a>` : ''}</div>
      </div>`
      )
      .join('\n');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Sovereign Brief — ${escapeHtml(scopeLabel)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #ffffff; max-width: 920px; margin: 32px auto; padding: 0 20px; line-height: 1.6; }
  header { border-bottom: 2px solid #0284c7; padding-bottom: 14px; margin-bottom: 20px; }
  .tag { font-family: monospace; font-size: 11px; font-weight: 700; color: #0284c7; letter-spacing: 0.08em; }
  h1 { margin: 6px 0; font-size: 26px; }
  .meta { font-family: monospace; font-size: 12px; color: #475569; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin: 18px 0; }
  .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .kpi-l { font-size: 10px; font-family: monospace; color: #64748b; font-weight: 700; }
  .kpi-v { font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 2px; }
  .exec { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 14px; margin: 16px 0; }
  .sig { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; page-break-inside: avoid; }
  .sig-meta { font-family: monospace; font-size: 11px; color: #0284c7; font-weight: 700; }
  .sig h3 { margin: 4px 0 6px; font-size: 15px; }
  .sig h3 a { color: #0f172a; text-decoration: none; }
  .sig p { margin: 0 0 6px; font-size: 13px; color: #334155; }
  .sig-src { font-size: 11px; color: #64748b; }
  ol { font-size: 12px; color: #334155; }
</style>
</head>
<body>
  <header>
    <div class="tag">SOVEREIGN GLOBAL AI SAFETY & POLICY OBSERVATORY · ${escapeHtml(classificationTag)}</div>
    <h1>Executive Intelligence Brief: ${escapeHtml(scopeLabel)}</h1>
    <div class="meta">Generated ${new Date().toISOString()} · Window ${escapeHtml(timeframe.toUpperCase())} · Severity SEV-${minSeverity}+ · SHA-256 Digest ${briefDigest}</div>
  </header>
  <div class="exec"><strong>Executive Assessment:</strong> ${escapeHtml(executiveSummaryText)}</div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-l">VERIFIED SIGNALS</div><div class="kpi-v">${metrics.total}</div></div>
    <div class="kpi"><div class="kpi-l">CRITICAL (SEV-4+)</div><div class="kpi-v">${metrics.highSev}</div></div>
    <div class="kpi"><div class="kpi-l">ADMIRALTY A SHARE</div><div class="kpi-v">${metrics.parityPct}%</div></div>
    <div class="kpi"><div class="kpi-l">FRONTIER COMPUTE</div><div class="kpi-v">${metrics.totalMw.toLocaleString()} MW</div></div>
  </div>
  <h2>Verified Signal Log (${topSignals.length} of ${filteredSignals.length})</h2>
  ${rowsHtml}
  <h2>OSCOLA Academic Citations</h2>
  <ol>${oscolaRefs.map((r) => `<li>${escapeHtml(r.oscola)}</li>`).join('')}</ol>
</body>
</html>`;
    triggerDownload(html, 'text/html;charset=utf-8', 'html');
  };

  const runCopilot = async (customPrompt = null) => {
    const q = String(customPrompt ?? question).trim();
    if (q.length < 4) return;
    if (customPrompt) setQuestion(customPrompt);
    setAsking(true);
    setCopilotError(null);
    setCopilotQuotaError(null);
    try {
      const res = await fetch('/api/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          jurisdiction: selectedJurisdiction,
          pillar: selectedPillar
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (res.status === 429 || data?.code === 'AI_QUOTA_EXCEEDED') {
          setCopilotQuotaError({
            message: data.error || 'Monthly AI query allowance reached.',
            upgradeUrl: data.upgradeUrl || 'https://sovdash.com/pricing.html#pro',
            used: data.used,
            limit: data.limit
          });
          return;
        }
        throw new Error(data.error || 'Copilot query failed.');
      }
      setCopilotResult(data);
    } catch (e) {
      setCopilotError(e.message);
    } finally {
      setAsking(false);
    }
  };

  const pinCurrentResult = () => {
    if (!copilotResult) return;
    setPinnedAnalyses((prev) => {
      if (prev.some((p) => p.question === copilotResult.question)) return prev;
      return [...prev, copilotResult];
    });
  };

  const selectStyle = {
    padding: '8px 10px',
    borderRadius: '7px',
    border: '1px solid var(--sov-border)',
    background: 'var(--sov-card-bg)',
    color: 'var(--sov-text)',
    fontSize: '12.5px',
    fontWeight: 500,
    width: '100%',
    boxSizing: 'border-box',
    cursor: 'pointer'
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
      {/* Interactive Filter & Export Control Studio */}
      <div
        className="no-print editorial-card"
        style={{
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderRadius: '12px',
          padding: 'clamp(14px, 2.5vw, 18px)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.08)'
        }}
      >
        {/* Filter Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 175px), 1fr))', gap: '10px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Region / Multilateral Bloc</span>
            <select value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)} style={selectStyle}>
              {REGION_AND_BLOC_FILTERS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label} ({b.group})
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Jurisdiction Scope</span>
            <select value={selectedJurisdiction} onChange={(e) => setSelectedJurisdiction(e.target.value)} style={selectStyle}>
              <option value="all">All Jurisdictions ({jurisdictions.length})</option>
              {jurisdictions.map((j) => (
                <option key={j.slug} value={j.slug}>
                  {j.iso} — {j.name}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Policy Pillar</span>
            <select value={selectedPillar} onChange={(e) => setSelectedPillar(e.target.value)} style={selectStyle}>
              {PILLAR_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p === 'all' ? 'All 5 Observatory Pillars' : p}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Time Horizon</span>
            <select value={timeframe} onChange={(e) => setTimeframe(e.target.value)} style={selectStyle}>
              <option value="7d">Last 7 Days</option>
              <option value="21d">Last 21 Days (Live Window)</option>
              <option value="90d">Last 90 Days</option>
              <option value="all">Full Historical Archive</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Minimum Severity</span>
            <select value={minSeverity} onChange={(e) => setMinSeverity(Number(e.target.value))} style={selectStyle}>
              <option value={1}>SEV-1+ (All Signals)</option>
              <option value={2}>SEV-2+ (Standard Brief)</option>
              <option value={3}>SEV-3+ (Elevated / Policy)</option>
              <option value={4}>SEV-4+ (Critical Only)</option>
            </select>
          </label>
        </div>

        {/* Search + Signal Limit + Classification Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '10px', alignItems: 'end' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Keyword Filter</span>
            <div style={{ position: 'relative' }}>
              <Search size={13} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--sov-muted)' }} />
              <input
                type="text"
                value={keywordFilter}
                onChange={(e) => setKeywordFilter(e.target.value)}
                placeholder="Search title, actor, statute, keyword..."
                style={{ ...selectStyle, paddingLeft: '30px', cursor: 'text' }}
              />
            </div>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Signals Included</span>
            <select value={maxIncludedSignals} onChange={(e) => setMaxIncludedSignals(Number(e.target.value))} style={selectStyle}>
              <option value={10}>Top 10 Signals (Executive 1-Pager)</option>
              <option value={20}>Top 20 Signals (Standard Dossier)</option>
              <option value={40}>Top 40 Signals (Deep Audit)</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '11px', fontWeight: 700, color: 'var(--sov-muted)' }}>
            <span>Header Classification Label</span>
            <select value={classificationTag} onChange={(e) => setClassificationTag(e.target.value)} style={selectStyle}>
              <option value="OSINT / OPEN ACCESS">OSINT / OPEN ACCESS</option>
              <option value="INTERNAL BOARD BRIEF">INTERNAL BOARD BRIEF</option>
              <option value="REGULATORY & COMPLIANCE DESK">REGULATORY &amp; COMPLIANCE DESK</option>
              <option value="ACADEMIC WORKING MEMORANDUM">ACADEMIC WORKING MEMORANDUM</option>
            </select>
          </label>
        </div>

        {/* Presets & Multi-Format Export Toolbar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            borderTop: '1px solid var(--sov-border)',
            paddingTop: '12px'
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 800 }}>PRESETS:</span>
            {BRIEF_PRESETS.map((pr) => (
              <button
                key={pr.label}
                type="button"
                onClick={() => {
                  setSelectedRegion(pr.region);
                  setSelectedJurisdiction(pr.jurisdiction);
                  setSelectedPillar(pr.pillar);
                  setMinSeverity(pr.severity);
                }}
                style={{
                  padding: '5px 9px',
                  borderRadius: '6px',
                  border: '1px solid var(--sov-border)',
                  background: 'var(--sov-card-bg)',
                  color: 'var(--sov-sky)',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {pr.label}
              </button>
            ))}
            {(selectedRegion !== 'global' || selectedJurisdiction !== 'all' || selectedPillar !== 'all' || keywordFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRegion('global');
                  setSelectedJurisdiction('all');
                  setSelectedPillar('all');
                  setKeywordFilter('');
                  setMinSeverity(2);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  border: '1px solid var(--sov-border)',
                  background: 'transparent',
                  color: 'var(--sov-muted)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <RotateCcw size={11} /> Reset
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 11px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-card-bg)',
                color: 'var(--sov-sky)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'COPIED MD' : 'COPY MD'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--sov-emerald)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Download size={13} />
              <span>.MD</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-accent-soft)',
                color: 'var(--sov-accent)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <FileCode2 size={13} />
              <span>HTML REPORT</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-card-bg)',
                color: 'var(--sov-text)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Download size={13} />
              <span>.JSON</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: 'none',
                background: 'var(--sov-accent)',
                color: '#020617',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Printer size={13} />
              <span>PRINT / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                let tier = 'explorer';
                let email = '';
                try {
                  const s = JSON.parse(localStorage.getItem('operator_session') || 'null');
                  tier = s?.effectiveTier || s?.tier || (s?.role === 'admin' ? 'enterprise' : 'explorer');
                  email = s?.email || '';
                } catch {}
                openCourtReadyDossierPdf(topSignals, {
                  tier,
                  title: `Court-Ready Evidence Dossier — ${scopeLabel}`,
                  analystEmail: email
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid rgba(16, 185, 129, 0.55)',
                background: 'rgba(16, 185, 129, 0.14)',
                color: 'var(--sov-emerald)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <ShieldCheck size={13} />
              <span>COURT EVIDENCE PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                let tier = 'explorer';
                try {
                  const s = JSON.parse(localStorage.getItem('operator_session') || 'null');
                  tier = s?.effectiveTier || s?.tier || (s?.role === 'admin' ? 'enterprise' : 'explorer');
                } catch {}
                downloadEvidenceJsonPack(topSignals, {
                  tier,
                  title: `Sovereign Evidence Bundle — ${scopeLabel}`
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 12px',
                borderRadius: '7px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-card-bg)',
                color: 'var(--sov-text)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <FileText size={13} />
              <span>EVIDENCE .JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Citation-Locked Observatory Copilot Panel */}
      <section
        className="no-print editorial-card"
        style={{
          background: 'var(--sov-panel-bg)',
          border: '1px solid rgba(168, 85, 247, 0.35)',
          borderRadius: '12px',
          padding: 'clamp(14px, 2.5vw, 18px)',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} style={{ color: 'var(--sov-purple)' }} />
            <h2 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
              Citation-Locked Briefing Copilot
            </h2>
          </div>
          <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-purple)', fontWeight: 700 }}>
            GROUNDED TO VERIFIED RECORDS [1..8]
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runCopilot();
          }}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Synthesize a custom finding for this brief across Sovereign statutory dossiers, compute clusters & signals..."
            style={{ ...selectStyle, flex: '1 1 250px', cursor: 'text', border: '1px solid rgba(168, 85, 247, 0.38)' }}
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 4}
            style={{
              padding: '9px 16px',
              borderRadius: '7px',
              border: '1px solid rgba(168, 85, 247, 0.6)',
              background: 'rgba(168, 85, 247, 0.16)',
              color: 'var(--sov-purple)',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontSize: '11.5px',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            {asking ? 'SYNTHESIZING...' : 'QUERY ARCHIVE'}
          </button>
        </form>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {STARTER_PROMPTS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => runCopilot(sp)}
              style={{
                padding: '5px 9px',
                borderRadius: '6px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-card-bg)',
                color: 'var(--sov-text)',
                fontSize: '11px',
                cursor: 'pointer',
                textAlign: 'left'
              }}
            >
              {sp}
            </button>
          ))}
        </div>

        {copilotQuotaError && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '8px',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              fontSize: '12.5px',
              color: 'var(--sov-text)'
            }}
          >
            <span>{copilotQuotaError.message}</span>
            <a
              href={copilotQuotaError.upgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '7px',
                background: 'var(--sov-accent)',
                color: '#020617',
                fontSize: '11.5px',
                fontWeight: 800,
                textDecoration: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              Upgrade Plan <ArrowUpRight size={13} />
            </a>
          </div>
        )}

        {copilotError && <div style={{ fontSize: '12.5px', color: 'var(--sov-danger)' }}>{copilotError}</div>}

        {copilotResult && (
          <div style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-emerald)', fontWeight: 700 }}>
                GROUNDED VIA: {copilotResult.groundedBy.toUpperCase()} · {copilotResult.citations?.length || 0} VERIFIED SOURCES
              </span>
              <button
                type="button"
                onClick={pinCurrentResult}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '5px 10px', borderRadius: '6px', border: '1px solid var(--sov-accent)', background: 'var(--sov-accent-soft)', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', fontWeight: 800, cursor: 'pointer' }}
              >
                <Pin size={12} />
                <span>PIN TO BRIEF</span>
              </button>
            </div>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '13.5px', lineHeight: 1.65, color: 'var(--sov-text)' }}>
              {stripHtmlToCleanText(copilotResult.answer)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingTop: '4px' }}>
              {(copilotResult.citations || []).map((c) => (
                <a
                  key={`${c.index}-${c.id}`}
                  href={c.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '4px 8px', borderRadius: '5px', background: 'var(--sov-accent-soft)', border: '1px solid var(--sov-border)', color: 'var(--sov-sky)', fontSize: '11px', textDecoration: 'none' }}
                >
                  <span>[{c.index}] {stripHtmlToCleanText(c.title).slice(0, 46)} ({c.admiraltyGrade})</span>
                  <ExternalLink size={10} />
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Printable Institutional Executive Intelligence Brief */}
      <article
        className="editorial-card"
        style={{
          background: 'var(--sov-panel-bg)',
          border: '1px solid var(--sov-border)',
          borderTop: '4px solid var(--sov-accent)',
          borderRadius: '14px',
          padding: 'clamp(16px, 3vw, 28px)',
          display: 'flex',
          flexDirection: 'column',
          gap: '22px'
        }}
      >
        <header style={{ borderBottom: '1px solid var(--sov-border)', paddingBottom: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', color: 'var(--sov-accent)', fontWeight: 800 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <FileText size={14} /> SOVEREIGN GLOBAL AI SAFETY &amp; POLICY OBSERVATORY
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>{classificationTag}</span>
              <span style={{ color: 'var(--sov-muted)' }}>DIGEST SHA-256:{briefDigest}</span>
            </span>
          </div>
          <h2 style={{ fontSize: 'clamp(1.35rem, 2.5vw, 1.9rem)', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
            Executive Intelligence Brief: {scopeLabel}
          </h2>
          <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
            WINDOW: {timeframe.toUpperCase()} · PILLAR: {selectedPillar === 'all' ? 'ALL' : selectedPillar.toUpperCase()} · FLOOR: SEV-{minSeverity}+
          </div>
        </header>

        {/* Executive Synthesis Box */}
        <section
          style={{
            padding: '14px 16px',
            borderRadius: '10px',
            background: 'var(--sov-accent-soft)',
            border: '1px solid var(--sov-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', fontWeight: 800, color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
            <ShieldCheck size={14} /> EXECUTIVE ASSESSMENT
          </div>
          <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.65, color: 'var(--sov-text)' }}>
            {executiveSummaryText}
          </p>
        </section>

        {/* Telemetry KPI Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
          {[
            { label: 'VERIFIED SIGNALS', value: metrics.total, color: 'var(--sov-accent)' },
            { label: 'CRITICAL (SEV-4+)', value: metrics.highSev, color: '#f43f5e' },
            { label: 'ADMIRALTY A SHARE', value: `${metrics.parityPct}%`, color: 'var(--sov-emerald)' },
            { label: 'LOCATIONS COVERED', value: metrics.uniqueLocations || 'Multi', color: 'var(--sov-sky)' },
            { label: 'FRONTIER COMPUTE', value: `${metrics.totalMw.toLocaleString()} MW`, color: 'var(--sov-amber)' }
          ].map((kpi) => (
            <div key={kpi.label} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '9px', padding: '11px 13px' }}>
              <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>{kpi.label}</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: kpi.color, marginTop: '3px', fontFamily: 'var(--font-jetbrains-fallback)' }}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Category Mix Strip */}
        {Object.keys(metrics.catCounts || {}).length > 0 && (
          <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 800 }}>SIGNAL MIX:</span>
            {Object.entries(metrics.catCounts).map(([cat, cnt]) => (
              <span key={cat} style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', padding: '3px 9px', borderRadius: '999px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', fontWeight: 700 }}>
                {cat}: {cnt}
              </span>
            ))}
          </div>
        )}

        {/* Statutory & Readiness Context */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', margin: 0, display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Globe size={15} style={{ color: 'var(--sov-emerald)' }} />
            <span>{activeJurisdiction ? `Statutory & Institutional Context — ${activeJurisdiction.name}` : 'Top Sovereign AI Governance Readiness (SAGRI) Leaders'}</span>
          </h3>
          {activeJurisdiction ? (
            <div style={{ background: 'var(--sov-card-bg)', border: '1px solid rgba(16, 185, 129, 0.28)', borderRadius: '10px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '13px', color: 'var(--sov-text)', lineHeight: 1.55 }}>
                <strong>Posture:</strong> {activeJurisdiction.posture} · <strong>Primary Regulator:</strong> {activeJurisdiction.regulator}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
                <strong>Multilateral / Treaty Commitments:</strong> {activeJurisdiction.treatyStatus}
              </div>
              {activeJurisdiction.flagshipInstruments?.length > 0 && (
                <ul style={{ paddingLeft: '18px', margin: '4px 0 0', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '12.5px', color: 'var(--sov-text)' }}>
                  {activeJurisdiction.flagshipInstruments.map((inst) => (
                    <li key={inst.name}>
                      <strong>{inst.name}</strong> ({inst.status}, {inst.effectiveDate}): {stripHtmlToCleanText(inst.summary)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '9px' }}>
              {relevantSagri.map((s) => (
                <Link key={s.slug} href={`/jurisdiction/${s.slug}`} style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', textDecoration: 'none', color: 'var(--sov-text)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700 }}>{s.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>{s.posture}</div>
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{s.score ?? s.totalScore ?? 0}</div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Pinned Citation-Locked Analyses */}
        {pinnedAnalyses.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>Citation-Locked Analytical Syntheses</h3>
            {pinnedAnalyses.map((item, idx) => (
              <div key={idx} style={{ background: 'var(--sov-card-bg)', border: '1px solid rgba(168, 85, 247, 0.35)', borderRadius: '9px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-purple)' }}>Inquiry: {item.question}</div>
                <div style={{ whiteSpace: 'pre-wrap', fontSize: '13px', lineHeight: 1.6, color: 'var(--sov-text)' }}>{stripHtmlToCleanText(item.answer)}</div>
              </div>
            ))}
          </section>
        )}

        {/* Verified Signal Log */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
              Key Intelligence Signals (Showing {topSignals.length} of {filteredSignals.length})
            </h3>
            <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>
              SANITIZED OSINT · ADMIRALTY GRADED
            </span>
          </div>
          {topSignals.length === 0 ? (
            <div style={{ padding: '20px', borderRadius: '9px', border: '1px dashed var(--sov-border)', color: 'var(--sov-muted)', fontSize: '13px', textAlign: 'center' }}>
              No signals match the active filters. Try expanding Time Horizon to ALL, selecting Global, or lowering Minimum Severity.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {topSignals.map((sig, idx) => {
                const cit = generateCitations({
                  id: sig.id,
                  title: sig.title,
                  source: sig.source,
                  location: sig.location,
                  timestamp: sig.timestamp,
                  url: sig.url
                });
                const isCopied = copiedCitId === sig.id;
                return (
                  <div
                    key={sig.id}
                    style={{
                      padding: '13px 15px',
                      borderRadius: '9px',
                      background: 'var(--sov-card-bg)',
                      border: '1px solid var(--sov-border)',
                      borderLeft: `3px solid ${sig.severity >= 4 ? '#f43f5e' : sig.severity === 3 ? '#f59e0b' : 'var(--sov-accent)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      <span style={{ color: 'var(--sov-accent)', fontWeight: 800 }}>
                        #{idx + 1} · ADM {sig.admiraltyGrade} · SEV-{sig.severity} · {sig.mitCode}
                      </span>
                      <span style={{ color: 'var(--sov-muted)' }}>
                        {sig.location} · {sig.timestamp ? String(sig.timestamp).slice(0, 10) : ''} · {sig.source}
                      </span>
                    </div>
                    <Link href={`/signal/${encodeURIComponent(sig.id)}`} style={{ fontSize: '14px', fontWeight: 700, color: 'var(--sov-text)', textDecoration: 'none', lineHeight: 1.4 }}>
                      {sig.title}
                    </Link>
                    {sig.summary && (
                      <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
                        {sig.summary.slice(0, 260)}{sig.summary.length > 260 ? '…' : ''}
                      </p>
                    )}
                    <div className="no-print" style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '2px', fontSize: '11px' }}>
                      <Link href={`/signal/${encodeURIComponent(sig.id)}`} style={{ color: 'var(--sov-accent)', fontWeight: 700, textDecoration: 'none' }}>
                        Signal Dossier →
                      </Link>
                      {sig.url && (
                        <a href={sig.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sov-sky)', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          Primary Source <ExternalLink size={10} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            navigator.clipboard?.writeText(cit.oscola);
                            setCopiedCitId(sig.id);
                            setTimeout(() => setCopiedCitId(''), 1500);
                          } catch {}
                        }}
                        style={{
                          marginLeft: 'auto',
                          background: 'transparent',
                          border: '1px solid var(--sov-border)',
                          borderRadius: '5px',
                          padding: '2px 7px',
                          fontSize: '10px',
                          color: isCopied ? 'var(--sov-emerald)' : 'var(--sov-muted)',
                          cursor: 'pointer',
                          fontFamily: 'var(--font-jetbrains-fallback)'
                        }}
                      >
                        {isCopied ? '✓ OSCOLA Copied' : 'Copy OSCOLA'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* OSCOLA References */}
        {oscolaRefs.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--sov-border)', paddingTop: '14px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>OSCOLA Academic Citations</h3>
            <ol style={{ paddingLeft: '18px', margin: 0, display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
              {oscolaRefs.map((ref) => (
                <li key={ref.id}>{ref.oscola}</li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}

'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Scale,
  Search,
  X,
  Download,
  ExternalLink,
  MapPin,
  Layers,
  Globe2,
  BookOpen,
  Gavel,
  Copy,
  Check,
  Sparkles,
  FileText,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import {
  CASE_LAW_DOMAINS,
  CASE_LAW_REGIONS,
  COURT_TIERS,
  CASE_LAW_ENGINE_REPO
} from '@/lib/aiCaseLaw';

const DOMAIN_BADGE_COLORS = {
  'AI Copyright & Training Data': '#d97706',
  'Algorithmic Fairness & Rights': '#9333ea',
  'Surveillance & Biometrics': '#dc2626',
  'Liability, Safety & Agency': '#0891b2',
  'Platform & Speech Algorithms': '#2563eb',
  'Data Protection & Cross-Border': '#059669',
  'Constitutional & Public AI': '#db2777'
};

export default function AiCaseLawWidget({
  onClose,
  isMobile = false,
  uiTheme = 'light',
  aiCaseLawEnabled = false,
  onToggleCaseLawLayer,
  onSelectCase,
  onFocusLocation
}) {
  const isLight = uiTheme === 'light' || uiTheme === 'paper';

  const palette = isLight
    ? {
        bgShell: 'rgba(255, 255, 255, 0.98)',
        bgHeader: '#f8fafc',
        bgKpiBar: '#f1f5f9',
        bgKpiCard: '#ffffff',
        bgFilterBar: '#ffffff',
        bgList: '#f8fafc',
        bgCard: '#ffffff',
        bgSubBox: '#f1f5f9',
        bgInput: '#ffffff',
        borderMain: '#cbd5e1',
        borderCard: '#cbd5e1',
        borderSub: '#e2e8f0',
        textPrimary: '#0f172a',
        textSecondary: '#334155',
        textMuted: '#475569',
        btnBg: '#f1f5f9',
        btnBorder: '#cbd5e1',
        btnText: '#0f172a',
        chipActiveText: '#ffffff',
        citationColor: '#0369a1',
        takeawayBg: '#fffbeb',
        takeawayBorder: '#fde68a',
        takeawayLabel: '#b45309',
        takeawayText: '#78350f',
        apexBg: '#fef9c3',
        apexBorder: '#eab308',
        apexText: '#854d0e',
        gsBg: '#d1fae5',
        gsBorder: '#34d399',
        gsText: '#065f46',
        statusBg: '#e0f2fe',
        statusBorder: '#7dd3fc',
        statusText: '#0369a1',
        primaryLinkBg: '#ecfdf5',
        primaryLinkBorder: '#10b981',
        primaryLinkText: '#047857',
        statuteBg: '#eef2ff',
        statuteBorder: '#a5b4fc',
        statuteText: '#3730a3',
        discoveryBg: '#f0f9ff',
        discoveryBorder: '#bae6fd',
        discoveryText: '#0369a1',
        shadow: '0 24px 64px rgba(15, 23, 42, 0.22)'
      }
    : {
        bgShell: 'rgba(11, 18, 34, 0.97)',
        bgHeader: 'rgba(15, 23, 42, 0.98)',
        bgKpiBar: '#080e1b',
        bgKpiCard: 'rgba(15, 23, 42, 0.9)',
        bgFilterBar: '#0c1426',
        bgList: '#070c18',
        bgCard: 'rgba(14, 22, 40, 0.96)',
        bgSubBox: 'rgba(15, 23, 42, 0.95)',
        bgInput: '#0f172a',
        borderMain: 'rgba(245, 158, 11, 0.42)',
        borderCard: '#1e293b',
        borderSub: '#334155',
        textPrimary: '#ffffff',
        textSecondary: '#e2e8f0',
        textMuted: '#94a3b8',
        btnBg: '#1e293b',
        btnBorder: '#475569',
        btnText: '#e2e8f0',
        chipActiveText: '#090f1d',
        citationColor: '#7dd3fc',
        takeawayBg: 'rgba(245, 158, 11, 0.1)',
        takeawayBorder: 'rgba(245, 158, 11, 0.25)',
        takeawayLabel: '#fbbf24',
        takeawayText: '#fef3c7',
        apexBg: 'rgba(250, 204, 21, 0.16)',
        apexBorder: 'rgba(250, 204, 21, 0.45)',
        apexText: '#fde047',
        gsBg: 'rgba(16, 185, 129, 0.18)',
        gsBorder: 'rgba(52, 211, 153, 0.45)',
        gsText: '#34d399',
        statusBg: 'rgba(56, 189, 248, 0.15)',
        statusBorder: 'rgba(56, 189, 248, 0.35)',
        statusText: '#7dd3fc',
        primaryLinkBg: 'rgba(16, 185, 129, 0.16)',
        primaryLinkBorder: 'rgba(52, 211, 153, 0.45)',
        primaryLinkText: '#34d399',
        statuteBg: 'rgba(67, 56, 202, 0.25)',
        statuteBorder: 'rgba(99, 102, 241, 0.4)',
        statuteText: '#a5b4fc',
        discoveryBg: 'rgba(15, 23, 42, 0.92)',
        discoveryBorder: 'rgba(56, 189, 248, 0.3)',
        discoveryText: '#7dd3fc',
        shadow: '0 24px 64px rgba(0, 0, 0, 0.72)'
      };

  const [cases, setCases] = useState([]);
  const [discovered, setDiscovered] = useState([]);
  const [meta, setMeta] = useState({
    total: 0,
    apexCount: 0,
    globalSouthCount: 0,
    jurisdictionCount: 0,
    discoveredCount: 0,
    remoteSynced: false,
    engineRepo: CASE_LAW_ENGINE_REPO
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [selectedTier, setSelectedTier] = useState('All');
  const [quickChip, setQuickChip] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const [showDiscovered, setShowDiscovered] = useState(false);

  const [pos, setPos] = useState({ x: 80, y: 68 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 80, origY: 68 });

  useEffect(() => {
    if (typeof window !== 'undefined' && !isMobile) {
      setPos({
        x: Math.max(20, Math.round((window.innerWidth - Math.min(920, window.innerWidth * 0.92)) / 2)),
        y: Math.max(54, Math.round(window.innerHeight * 0.06))
      });
    }
  }, [isMobile]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/ai-cases')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setCases(Array.isArray(data.cases) ? data.cases : []);
        setDiscovered(Array.isArray(data.discoveredCandidates) ? data.discoveredCandidates : []);
        if (data.meta) setMeta(data.meta);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      if (quickChip === 'apex' && c.courtTier !== 'Apex / Constitutional') return false;
      if (quickChip === 'globalSouth' && !c.globalSouth) return false;
      if (selectedDomain !== 'All' && c.domain !== selectedDomain) return false;
      if (selectedRegion === 'Global South') {
        if (!c.globalSouth) return false;
      } else if (selectedRegion !== 'All' && c.region !== selectedRegion) {
        return false;
      }
      if (selectedTier !== 'All' && c.courtTier !== selectedTier) return false;
      if (q) {
        const hay = [
          c.caseName,
          c.court,
          c.courtTier,
          c.jurisdiction,
          c.region,
          c.citation,
          c.bluebookCitation,
          c.domain,
          c.holding,
          c.practitionerTakeaway,
          ...(Array.isArray(c.legalPrinciples) ? c.legalPrinciples : []),
          ...(Array.isArray(c.statutesConstrued) ? c.statutesConstrued : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, query, quickChip, selectedDomain, selectedRegion, selectedTier]);

  const handleCopyCitation = (c) => {
    const text = c.bluebookCitation || `${c.caseName}, ${c.citation} (${c.court})`;
    try {
      navigator.clipboard?.writeText(text);
    } catch {}
    setCopiedId(c.id);
    setTimeout(() => {
      setCopiedId((prev) => (prev === c.id ? null : prev));
    }, 1500);
  };

  const handleExportCsv = () => {
    const headers = [
      'id', 'caseName', 'court', 'courtTier', 'authorityScore', 'jurisdiction',
      'region', 'globalSouth', 'decisionDate', 'domain', 'status', 'citation',
      'bluebookCitation', 'legalPrinciples', 'statutesConstrued', 'holding',
      'practitionerTakeaway', 'sourceUrl'
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredCases.map((c) =>
      [
        c.id, c.caseName, c.court, c.courtTier, c.authorityScore, c.jurisdiction,
        c.region, c.globalSouth ? 'true' : 'false', c.decisionDate, c.domain, c.status,
        c.citation, c.bluebookCitation, (c.legalPrinciples || []).join('; '),
        (c.statutesConstrued || []).join('; '), c.holding, c.practitionerTakeaway,
        c.sourceUrl || c.url
      ]
        .map(esc)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sovdash-ai-caselaw-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBibtex = () => {
    const bib = filteredCases
      .map((c) => {
        const key = String(c.id || 'case').replace(/[^a-zA-Z0-9_-]/g, '_');
        const year = String(c.decisionDate || '').slice(0, 4) || '2025';
        return [
          `@misc{${key},`,
          `  title = {${String(c.caseName || '').replace(/[{}]/g, '')}},`,
          `  author = {{${String(c.court || '').replace(/[{}]/g, '')}}},`,
          `  year = {${year}},`,
          `  note = {${String(c.bluebookCitation || c.citation || '').replace(/[{}]/g, '')} -- ${String(c.holding || '').replace(/[{}]/g, '')}},`,
          `  howpublished = {\\url{${c.sourceUrl || c.url || ''}}}`,
          `}`
        ].join('\n');
      })
      .join('\n\n');
    const blob = new Blob([bib], { type: 'application/x-bibtex;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sovdash-ai-caselaw-${new Date().toISOString().slice(0, 10)}.bib`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onHeaderPointerDown = (e) => {
    if (isMobile) return;
    if (e.target.closest('button, a, input, select')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y
    };
    const onMove = (ev) => {
      if (!dragRef.current.active) return;
      const nx = Math.max(8, Math.min(window.innerWidth - 320, dragRef.current.origX + (ev.clientX - dragRef.current.startX)));
      const ny = Math.max(44, Math.min(window.innerHeight - 160, dragRef.current.origY + (ev.clientY - dragRef.current.startY)));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      dragRef.current.active = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const apexCountFiltered = useMemo(
    () => cases.filter((c) => c.courtTier === 'Apex / Constitutional').length,
    [cases]
  );
  const globalSouthFiltered = useMemo(() => cases.filter((c) => Boolean(c.globalSouth)).length, [cases]);
  const jurisdictionCount = useMemo(
    () => new Set(cases.map((c) => c.jurisdiction).filter(Boolean)).size,
    [cases]
  );

  return (
    <div
      style={
        isMobile
          ? {
              position: 'fixed',
              left: 0,
              right: 0,
              bottom: 0,
              top: '56px',
              width: '100%',
              maxWidth: '100vw',
              zIndex: 1200,
              borderTopLeftRadius: '16px',
              borderTopRightRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              background: palette.bgShell,
              border: `1px solid ${palette.borderMain}`,
              color: palette.textPrimary,
              boxShadow: palette.shadow,
              backdropFilter: 'blur(16px)',
              overflow: 'hidden'
            }
          : {
              position: 'fixed',
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              width: 'min(920px, 92vw)',
              maxHeight: '85vh',
              zIndex: 1200,
              borderRadius: '14px',
              display: 'flex',
              flexDirection: 'column',
              background: palette.bgShell,
              border: `1px solid ${palette.borderMain}`,
              color: palette.textPrimary,
              boxShadow: palette.shadow,
              backdropFilter: 'blur(16px)',
              overflow: 'hidden'
            }
      }
    >
      {/* Header */}
      <div
        onMouseDown={onHeaderPointerDown}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: isMobile ? '10px 12px' : '11px 16px',
          borderBottom: `1px solid ${palette.borderSub}`,
          background: palette.bgHeader,
          cursor: isMobile ? 'default' : 'move',
          userSelect: isMobile ? 'auto' : 'none',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 200px' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              background: isLight ? '#fef3c7' : 'rgba(245, 158, 11, 0.16)',
              border: isLight ? '1px solid #f59e0b' : '1px solid rgba(245, 158, 11, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Scale size={16} color={isLight ? '#b45309' : '#fbbf24'} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: isMobile ? '12.5px' : '13.5px', fontWeight: 800, color: palette.textPrimary, letterSpacing: '0.03em' }}>
                GLOBAL AI CASE LAW &amp; PRECEDENT ARCHIVE
              </span>
              <span
                style={{
                  padding: '2px 6px',
                  borderRadius: '5px',
                  fontSize: '9.5px',
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  fontWeight: 700,
                  background: palette.gsBg,
                  color: palette.gsText,
                  border: `1px solid ${palette.gsBorder}`
                }}
              >
                {meta.remoteSynced ? 'GITHUB ENGINE LIVE' : 'VERIFIED CORPUS'}
              </span>
            </div>
            <div style={{ fontSize: '11px', color: palette.textMuted, marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Supreme, Constitutional &amp; Global South AI rulings with verified citations
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {onToggleCaseLawLayer && (
            <button
              type="button"
              onClick={onToggleCaseLawLayer}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                background: aiCaseLawEnabled ? palette.gsBg : palette.btnBg,
                border: aiCaseLawEnabled ? `1px solid ${palette.gsBorder}` : `1px solid ${palette.btnBorder}`,
                color: aiCaseLawEnabled ? palette.gsText : palette.btnText
              }}
            >
              <Layers size={13} />
              <span>{aiCaseLawEnabled ? 'Pins: ON' : 'Show Pins'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            title="Export Filtered Cases CSV"
            style={{
              display: isMobile ? 'none' : 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 9px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              background: palette.btnBg,
              border: `1px solid ${palette.btnBorder}`,
              color: palette.btnText
            }}
          >
            <Download size={13} color={isLight ? '#b45309' : '#fbbf24'} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportBibtex}
            title="Export BibTeX Citations"
            style={{
              display: isMobile ? 'none' : 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 9px',
              borderRadius: '8px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              background: palette.btnBg,
              border: `1px solid ${palette.btnBorder}`,
              color: palette.btnText
            }}
          >
            <BookOpen size={13} color={isLight ? '#0284c7' : '#38bdf8'} />
            <span>.bib</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Case Law Widget"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '6px',
              borderRadius: '8px',
              cursor: 'pointer',
              background: palette.btnBg,
              border: `1px solid ${palette.btnBorder}`,
              color: palette.btnText
            }}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: '8px',
          padding: '10px 14px',
          background: palette.bgKpiBar,
          borderBottom: `1px solid ${palette.borderSub}`,
          flexShrink: 0
        }}
      >
        <div style={{ background: palette.bgKpiCard, border: `1px solid ${palette.borderCard}`, borderRadius: '8px', padding: '7px 10px' }}>
          <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.textMuted, textTransform: 'uppercase' }}>
            Verified Rulings
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: isLight ? '#b45309' : '#fbbf24' }}>
            {filteredCases.length} <span style={{ fontSize: '11px', fontWeight: 500, color: palette.textMuted }}>/ {cases.length}</span>
          </div>
        </div>
        <div style={{ background: palette.bgKpiCard, border: `1px solid ${palette.borderCard}`, borderRadius: '8px', padding: '7px 10px' }}>
          <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.textMuted, textTransform: 'uppercase' }}>
            Apex / Supreme
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: isLight ? '#a16207' : '#fde047' }}>{apexCountFiltered}</div>
        </div>
        <div style={{ background: palette.bgKpiCard, border: `1px solid ${palette.borderCard}`, borderRadius: '8px', padding: '7px 10px' }}>
          <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.textMuted, textTransform: 'uppercase' }}>
            Global South
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: isLight ? '#047857' : '#34d399' }}>{globalSouthFiltered}</div>
        </div>
        <div style={{ background: palette.bgKpiCard, border: `1px solid ${palette.borderCard}`, borderRadius: '8px', padding: '7px 10px' }}>
          <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.textMuted, textTransform: 'uppercase' }}>
            Jurisdictions
          </div>
          <div style={{ fontSize: '16px', fontWeight: 800, color: isLight ? '#0284c7' : '#38bdf8' }}>{jurisdictionCount}</div>
        </div>
      </div>

      {/* Filters & Search */}
      <div
        style={{
          padding: '10px 14px',
          background: palette.bgFilterBar,
          borderBottom: `1px solid ${palette.borderSub}`,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 0 }}>
            <Search
              size={14}
              color={palette.textMuted}
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search case, court, statute, citation, doctrine..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '7px 10px 7px 31px',
                borderRadius: '8px',
                background: palette.bgInput,
                border: `1px solid ${palette.borderSub}`,
                color: palette.textPrimary,
                fontSize: '12px',
                outline: 'none'
              }}
            />
          </div>

          <div className="sov-hide-scroll" style={{ display: 'flex', alignItems: 'center', gap: '5px', overflowX: 'auto', maxWidth: '100%' }}>
            {[
              { id: 'all', label: `All (${cases.length})`, activeBg: isLight ? '#d97706' : '#f59e0b' },
              { id: 'apex', label: `Apex / Supreme (${apexCountFiltered})`, activeBg: isLight ? '#ca8a04' : '#fde047' },
              { id: 'globalSouth', label: `Global South (${globalSouthFiltered})`, activeBg: isLight ? '#059669' : '#10b981' }
            ].map((chip) => {
              const isAct = quickChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setQuickChip(isAct && chip.id !== 'all' ? 'all' : chip.id)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    flexShrink: 0,
                    border: `1px solid ${isAct ? chip.activeBg : palette.btnBorder}`,
                    background: isAct ? chip.activeBg : palette.btnBg,
                    color: isAct ? palette.chipActiveText : palette.btnText
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))',
            gap: '7px'
          }}
        >
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            aria-label="Filter by Legal Domain"
            style={{
              width: '100%',
              padding: '6px 9px',
              borderRadius: '8px',
              background: palette.bgInput,
              border: `1px solid ${palette.borderSub}`,
              color: palette.textPrimary,
              fontSize: '11.5px',
              outline: 'none'
            }}
          >
            {CASE_LAW_DOMAINS.map((d) => (
              <option key={d} value={d}>
                Domain: {d}
              </option>
            ))}
          </select>
          <select
            value={selectedRegion}
            onChange={(e) => setSelectedRegion(e.target.value)}
            aria-label="Filter by Region"
            style={{
              width: '100%',
              padding: '6px 9px',
              borderRadius: '8px',
              background: palette.bgInput,
              border: `1px solid ${palette.borderSub}`,
              color: palette.textPrimary,
              fontSize: '11.5px',
              outline: 'none'
            }}
          >
            {CASE_LAW_REGIONS.map((r) => (
              <option key={r} value={r}>
                Region: {r}
              </option>
            ))}
          </select>
          <select
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            aria-label="Filter by Court Tier"
            style={{
              width: '100%',
              padding: '6px 9px',
              borderRadius: '8px',
              background: palette.bgInput,
              border: `1px solid ${palette.borderSub}`,
              color: palette.textPrimary,
              fontSize: '11.5px',
              outline: 'none'
            }}
          >
            {COURT_TIERS.map((t) => (
              <option key={t} value={t}>
                Court Tier: {t}
              </option>
            ))}
          </select>
        </div>

        {/* Discovered Automated Engine Candidates Strip */}
        {discovered.length > 0 && (
          <div style={{ borderRadius: '8px', background: palette.discoveryBg, border: `1px solid ${palette.discoveryBorder}`, padding: '6px 10px' }}>
            <button
              type="button"
              onClick={() => setShowDiscovered((v) => !v)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                background: 'transparent',
                border: 'none',
                color: palette.discoveryText,
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                textAlign: 'left',
                padding: 0
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <Sparkles size={13} color={palette.discoveryText} style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Live Discovery Pipeline: {discovered.length} monitored judicial filings (HUDOC / UK Judiciary / EUR-Lex / EFF)
                </span>
              </span>
              {showDiscovered ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showDiscovered && (
              <div style={{ marginTop: '8px', maxHeight: '125px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {discovered.slice(0, 8).map((d) => (
                  <a
                    key={d.id || d.url}
                    href={d.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '5px 8px',
                      borderRadius: '6px',
                      background: palette.bgCard,
                      border: `1px solid ${palette.borderSub}`,
                      color: palette.textPrimary,
                      fontSize: '11px',
                      textDecoration: 'none'
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</span>
                    <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.discoveryText, flexShrink: 0 }}>
                      {d.publishedAt} ↗
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Case List */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '11px',
          background: palette.bgList
        }}
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: '44px 12px', fontSize: '12px', color: palette.textMuted, fontFamily: 'var(--font-jetbrains-fallback)' }}>
            Loading verified global AI precedents...
          </div>
        ) : filteredCases.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 12px', fontSize: '12.5px', color: palette.textMuted }}>
            No rulings match the active filters. Try clearing search or tier filters.
          </div>
        ) : (
          filteredCases.map((c) => {
            const domainColor = DOMAIN_BADGE_COLORS[c.domain] || '#d97706';
            const isApex = c.courtTier === 'Apex / Constitutional';
            const primaryUrl = c.sourceUrl || c.url;
            return (
              <div
                key={c.id}
                style={{
                  borderRadius: '11px',
                  border: `1px solid ${palette.borderCard}`,
                  background: palette.bgCard,
                  padding: isMobile ? '11px 12px' : '13px 15px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '9px'
                }}
              >
                {/* Top badges + status */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '5px' }}>
                    <span
                      style={{
                        backgroundColor: isLight ? `${domainColor}18` : `${domainColor}26`,
                        color: domainColor,
                        border: `1px solid ${domainColor}55`,
                        padding: '2px 7px',
                        borderRadius: '5px',
                        fontSize: '10px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em'
                      }}
                    >
                      {c.domain}
                    </span>
                    {isApex && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 7px',
                          borderRadius: '5px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: palette.apexBg,
                          color: palette.apexText,
                          border: `1px solid ${palette.apexBorder}`
                        }}
                      >
                        <Gavel size={10} />
                        <span>Apex / Supreme</span>
                      </span>
                    )}
                    {c.globalSouth && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '2px 7px',
                          borderRadius: '5px',
                          fontSize: '10px',
                          fontWeight: 700,
                          background: palette.gsBg,
                          color: palette.gsText,
                          border: `1px solid ${palette.gsBorder}`
                        }}
                      >
                        <Globe2 size={10} />
                        <span>Global South</span>
                      </span>
                    )}
                    <span
                      style={{
                        padding: '2px 6px',
                        borderRadius: '5px',
                        fontSize: '10px',
                        fontFamily: 'var(--font-jetbrains-fallback)',
                        background: palette.bgSubBox,
                        color: palette.textSecondary,
                        border: `1px solid ${palette.borderSub}`
                      }}
                    >
                      AUTH {c.authorityScore || 90}
                    </span>
                  </div>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '5px',
                      fontSize: '10px',
                      fontWeight: 700,
                      background: palette.statusBg,
                      color: palette.statusText,
                      border: `1px solid ${palette.statusBorder}`
                    }}
                  >
                    {c.status}
                  </span>
                </div>

                {/* Case Name & Court */}
                <div>
                  <h3 style={{ margin: 0, fontSize: isMobile ? '13.5px' : '14.5px', fontWeight: 700, color: palette.textPrimary, lineHeight: 1.35, wordBreak: 'break-word' }}>
                    {c.caseName}
                  </h3>
                  <div style={{ fontSize: '11px', color: palette.textMuted, marginTop: '3px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontWeight: 600, color: palette.textSecondary }}>{c.court}</span>
                    <span>•</span>
                    <span>{c.jurisdiction}</span>
                    <span>•</span>
                    <span style={{ fontFamily: 'var(--font-jetbrains-fallback)' }}>{c.decisionDate}</span>
                  </div>
                </div>

                {/* Bluebook Citation + Quick Copy */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    borderRadius: '8px',
                    background: palette.bgSubBox,
                    border: `1px solid ${palette.borderSub}`,
                    padding: '6px 9px'
                  }}
                >
                  <span style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: palette.citationColor, wordBreak: 'break-word' }}>
                    {c.bluebookCitation || c.citation}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCitation(c)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      fontSize: '10px',
                      fontWeight: 700,
                      background: palette.btnBg,
                      color: copiedId === c.id ? palette.gsText : palette.btnText,
                      border: `1px solid ${palette.btnBorder}`,
                      flexShrink: 0,
                      cursor: 'pointer'
                    }}
                  >
                    {copiedId === c.id ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedId === c.id ? 'Copied' : 'Copy Citation'}</span>
                  </button>
                </div>

                {/* Holding & Practitioner Takeaway */}
                <p style={{ margin: 0, fontSize: '12px', color: palette.textSecondary, lineHeight: 1.5 }}>{c.holding}</p>
                {c.practitionerTakeaway && (
                  <div
                    style={{
                      borderRadius: '8px',
                      background: palette.takeawayBg,
                      border: `1px solid ${palette.takeawayBorder}`,
                      padding: '7px 10px',
                      fontSize: '11.5px',
                      color: palette.takeawayText,
                      lineHeight: 1.48
                    }}
                  >
                    <span style={{ fontWeight: 800, color: palette.takeawayLabel, fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', marginRight: '6px' }}>
                      PRACTITIONER TAKEAWAY:
                    </span>
                    {c.practitionerTakeaway}
                  </div>
                )}

                {/* Principles & Statutes Chips */}
                {(Array.isArray(c.legalPrinciples) || Array.isArray(c.statutesConstrued)) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {(c.legalPrinciples || []).map((p) => (
                      <span
                        key={p}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '10px',
                          fontWeight: 600,
                          background: palette.bgSubBox,
                          color: palette.textSecondary,
                          border: `1px solid ${palette.borderSub}`
                        }}
                      >
                        {p}
                      </span>
                    ))}
                    {(c.statutesConstrued || []).map((s) => (
                      <span
                        key={s}
                        style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          fontSize: '10px',
                          fontFamily: 'var(--font-jetbrains-fallback)',
                          background: palette.statuteBg,
                          color: palette.statuteText,
                          border: `1px solid ${palette.statuteBorder}`
                        }}
                      >
                        § {s}
                      </span>
                    ))}
                  </div>
                )}

                {/* Action Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '7px', paddingTop: '2px' }}>
                  {primaryUrl && (
                    <a
                      href={primaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        minHeight: '34px',
                        padding: '6px 11px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        background: palette.primaryLinkBg,
                        color: palette.primaryLinkText,
                        border: `1px solid ${palette.primaryLinkBorder}`,
                        textDecoration: 'none'
                      }}
                    >
                      <FileText size={13} />
                      <span>{c.primaryDocLabel || 'Official Case File'}</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {c.secondaryUrl && (
                    <a
                      href={c.secondaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        minHeight: '34px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        background: palette.btnBg,
                        color: palette.btnText,
                        border: `1px solid ${palette.btnBorder}`,
                        textDecoration: 'none'
                      }}
                    >
                      <span>Secondary Portal</span>
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {onFocusLocation && typeof c.lat === 'number' && typeof c.lon === 'number' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!aiCaseLawEnabled && onToggleCaseLawLayer) onToggleCaseLawLayer();
                        onFocusLocation(c.lat, c.lon);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        minHeight: '34px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        background: palette.btnBg,
                        color: isLight ? '#b45309' : '#fcd34d',
                        border: `1px solid ${palette.btnBorder}`,
                        cursor: 'pointer'
                      }}
                    >
                      <MapPin size={13} />
                      <span>Locate</span>
                    </button>
                  )}
                  {onSelectCase && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCase({
                          ...c,
                          title: c.caseName,
                          location: c.jurisdiction,
                          url: primaryUrl,
                          isAiCaseLaw: true
                        })
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        minHeight: '34px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        background: palette.apexBg,
                        color: palette.apexText,
                        border: `1px solid ${palette.apexBorder}`,
                        cursor: 'pointer'
                      }}
                    >
                      <Scale size={13} />
                      <span>Open Dossier</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Attribution */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 14px',
          borderTop: `1px solid ${palette.borderSub}`,
          background: palette.bgHeader,
          fontSize: '10.5px',
          color: palette.textMuted,
          flexShrink: 0
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
          Source Engine: Automated daily checks against ECHR HUDOC, EUR-Lex, UK Judiciary &amp; Global South reporters
        </span>
        <a
          href={meta.engineRepo || CASE_LAW_ENGINE_REPO}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontFamily: 'var(--font-jetbrains-fallback)',
            fontWeight: 700,
            color: isLight ? '#b45309' : '#fbbf24',
            textDecoration: 'none',
            flexShrink: 0
          }}
        >
          <span>sovdash-caselaw-engine</span>
          <ExternalLink size={11} />
        </a>
      </div>
    </div>
  );
}

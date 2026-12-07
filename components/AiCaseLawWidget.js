'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { X, Scale, MapPin, ExternalLink, GripHorizontal, Search, Eye, Download, BookOpen, FileText } from 'lucide-react';
import WidgetInfoTooltip from './WidgetInfoTooltip';

export default function AiCaseLawWidget({
  onClose,
  onFocusLocation,
  onSelectCase = null,
  aiCaseLawEnabled = false,
  onToggleCaseLawLayer = null,
  isMobile = false
}) {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [domainFilter, setDomainFilter] = useState('All');
  const [regionFilter, setRegionFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'decided' | 'active'
  const [searchQuery, setSearchQuery] = useState('');
  const [pos, setPos] = useState({ x: 350, y: 100 });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, startPosX: 0, startPosY: 0 });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const mobile = window.innerWidth < 900;
      setPos({
        x: mobile ? 10 : Math.max(24, Math.min(window.innerWidth - 440, 360)),
        y: mobile ? 68 : 96
      });
    }
    fetch('/api/ai-cases')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.cases)) setPayload(d);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handlePointerDown = (e) => {
    if (isMobile) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target?.closest?.('button, a, input, select')) return;
    setDragging(true);
    dragRef.current = { startX: e.clientX, startY: e.clientY, startPosX: pos.x, startPosY: pos.y };
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 140, dragRef.current.startPosX + (e.clientX - dragRef.current.startX))),
        y: Math.max(52, Math.min(window.innerHeight - 90, dragRef.current.startPosY + (e.clientY - dragRef.current.startY)))
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging]);

  const cases = payload?.cases || [];
  const domains = payload?.domains || ['All', 'Copyright & Training', 'Biometrics & Privacy', 'Algorithmic Bias & Welfare', 'Safety, Hallucination & Tort', 'Labor & Platform Gig'];
  const regions = payload?.regions || ['All', 'Americas', 'Europe & UK', 'Asia-Pacific', 'Africa'];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (domainFilter !== 'All' && c.domain !== domainFilter) return false;
      if (regionFilter !== 'All' && c.region !== regionFilter) return false;
      const isDecided = /decided|approved|settled/i.test(c.status || '');
      if (statusFilter === 'decided' && !isDecided) return false;
      if (statusFilter === 'active' && isDecided) return false;
      if (q) {
        const hay = `${c.name} ${c.shortName} ${c.jurisdiction} ${c.court} ${c.docket} ${c.citation} ${c.domain} ${c.holding} ${c.policyImpact}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, domainFilter, regionFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const decided = cases.filter((c) => /decided|approved|settled/i.test(c.status || '')).length;
    const active = cases.length - decided;
    const uniqueRegions = new Set(cases.map((c) => c.region)).size;
    return { total: cases.length, decided, active, regions: uniqueRegions };
  }, [cases]);

  const handleExportCsv = () => {
    const rows = [
      ['CaseName', 'Jurisdiction', 'Court', 'Docket', 'Citation', 'Year', 'Domain', 'Status', 'Holding', 'URL'],
      ...filtered.map((c) => [c.name, c.jurisdiction, c.court, c.docket, c.citation, c.year, c.domain, c.status, c.holding, c.url])
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'sovereign-ai-case-law.csv';
    a.click();
    URL.revokeObjectURL(u);
  };

  const handleExportBibtex = () => {
    const entries = filtered.map((c) => {
      const key = String(c.id || 'case').replace(/[^a-zA-Z0-9_-]/g, '_');
      return `@misc{${key},\n  title = {${c.name}},\n  author = {{${c.court}}},\n  year = {${c.year}},\n  note = {${c.citation}; Docket ${c.docket}},\n  howpublished = {\\url{${c.url}}}\n}`;
    });
    const blob = new Blob([entries.join('\n\n')], { type: 'application/x-bibtex;charset=utf-8;' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'sovereign-ai-case-law.bib';
    a.click();
    URL.revokeObjectURL(u);
  };

  return (
    <aside
      className="sov-modal-shell"
      aria-label="Global AI Case Law & Litigation Docket"
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: 'min(94vw, 424px)',
        maxHeight: 'calc(100dvh - 134px)',
        zIndex: 1453,
        background: 'var(--sov-panel-bg)',
        border: '1px solid var(--sov-border)',
        borderRadius: '12px',
        boxShadow: 'var(--sov-shadow, 0 20px 44px rgba(0, 0, 0, 0.45))',
        backdropFilter: 'blur(16px)',
        color: 'var(--sov-text)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Header */}
      <div
        onPointerDown={handlePointerDown}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 13px',
          background: 'var(--sov-card-bg)',
          borderBottom: '1px solid var(--sov-border)',
          cursor: isMobile ? 'default' : (dragging ? 'grabbing' : 'grab'),
          touchAction: 'none',
          userSelect: 'none'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
          <GripHorizontal size={13} style={{ color: 'var(--sov-muted)' }} />
          <Scale size={14} style={{ color: '#10b981' }} />
          <span style={{ fontSize: '11px', fontWeight: 800, fontFamily: 'var(--font-jetbrains-fallback)', letterSpacing: '0.05em' }}>
            AI CASE LAW &amp; DOCKETS
          </span>
          <WidgetInfoTooltip
            title="Landmark Global AI Jurisprudence"
            accent="#10b981"
            description="Tracks precedent-setting AI court decisions and active litigation across copyright/training, biometric surveillance, algorithmic welfare, chatbot liability, and content-moderation labor."
            bullets={[
              'Green badges mark decided or settled judicial precedents; violet badges mark active bellwether litigation.',
              'Click Locate to fly to the seat of the court, Inspect Dossier for full legal holdings, or open the primary court filing directly.',
              'Export filtered subsets as CSV or academic BibTeX (.bib) citations.'
            ]}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          {onToggleCaseLawLayer && (
            <button
              type="button"
              onClick={onToggleCaseLawLayer}
              title={aiCaseLawEnabled ? 'Hide AI Case Law map pins' : 'Show AI Case Law pins on globe'}
              style={{
                background: aiCaseLawEnabled ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                border: `1px solid ${aiCaseLawEnabled ? '#10b981' : 'var(--sov-border)'}`,
                borderRadius: '5px',
                color: aiCaseLawEnabled ? '#10b981' : 'var(--sov-muted)',
                height: '24px',
                padding: '0 6px',
                fontSize: '9px',
                fontWeight: 800,
                fontFamily: 'var(--font-jetbrains-fallback)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                cursor: 'pointer'
              }}
            >
              <Eye size={11} /> {aiCaseLawEnabled ? 'Map ON' : 'Map'}
            </button>
          )}
          <button
            type="button"
            onClick={handleExportBibtex}
            title="Download academic BibTeX (.bib) citations for filtered cases"
            style={{
              background: 'transparent',
              border: '1px solid var(--sov-border)',
              borderRadius: '5px',
              color: 'var(--sov-muted)',
              height: '24px',
              padding: '0 6px',
              fontSize: '9px',
              fontWeight: 800,
              fontFamily: 'var(--font-jetbrains-fallback)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              cursor: 'pointer'
            }}
          >
            <BookOpen size={10} /> .BIB
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            title="Download filtered case law as CSV"
            style={{ background: 'transparent', border: '1px solid var(--sov-border)', borderRadius: '5px', color: 'var(--sov-muted)', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <Download size={11} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Case Law Widget"
            style={{ background: 'transparent', border: '1px solid var(--sov-border)', borderRadius: '5px', color: 'var(--sov-muted)', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px', padding: '8px 12px', borderBottom: '1px solid var(--sov-border)' }}>
        {[
          { k: 'CASES', v: stats.total, c: 'var(--sov-text)' },
          { k: 'PRECEDENTS', v: stats.decided, c: '#10b981' },
          { k: 'ACTIVE SUITS', v: stats.active, c: '#a855f7' },
          { k: 'REGIONS', v: stats.regions, c: 'var(--sov-sky)' }
        ].map((s) => (
          <div key={s.k} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '5px', padding: '4px 6px' }}>
            <div style={{ fontSize: '8px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>{s.k}</div>
            <div style={{ fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: s.c }}>{loading ? '…' : s.v}</div>
          </div>
        ))}
      </div>

      {/* Search + Domain + Region Filters */}
      <div style={{ padding: '7px 12px', borderBottom: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
            <Search size={11} style={{ position: 'absolute', left: '7px', top: '50%', transform: 'translateY(-50%)', color: 'var(--sov-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search case, court, docket, holding..."
              style={{
                width: '100%',
                padding: '4px 7px 4px 23px',
                borderRadius: '5px',
                border: '1px solid var(--sov-border)',
                background: 'var(--sov-panel-bg)',
                color: 'var(--sov-text)',
                fontSize: '10px',
                fontFamily: 'var(--font-jetbrains-fallback)',
                outline: 'none'
              }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter case status"
            style={{
              padding: '4px 5px',
              borderRadius: '5px',
              border: '1px solid var(--sov-border)',
              background: 'var(--sov-panel-bg)',
              color: 'var(--sov-text)',
              fontSize: '9.5px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <option value="All">All Status</option>
            <option value="decided">Decided</option>
            <option value="active">Active Suit</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            aria-label="Filter legal domain"
            style={{
              flex: 1,
              padding: '4px 6px',
              borderRadius: '5px',
              border: '1px solid var(--sov-border)',
              background: 'var(--sov-panel-bg)',
              color: 'var(--sov-text)',
              fontSize: '9.5px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {domains.map((d) => <option key={d} value={d}>{d === 'All' ? 'All Legal Domains' : d}</option>)}
          </select>
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Filter court region"
            style={{
              padding: '4px 6px',
              borderRadius: '5px',
              border: '1px solid var(--sov-border)',
              background: 'var(--sov-panel-bg)',
              color: 'var(--sov-text)',
              fontSize: '9.5px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {regions.map((r) => <option key={r} value={r}>{r === 'All' ? 'All Regions' : r}</option>)}
          </select>
        </div>
      </div>

      {/* Case List */}
      <div style={{ padding: '10px 12px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {loading ? (
          <div style={{ padding: '20px', textAlign: 'center', fontSize: '11.5px', color: 'var(--sov-muted)' }}>
            Loading verified global AI case law…
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '18px', textAlign: 'center', fontSize: '11px', color: 'var(--sov-muted)' }}>
            No landmark cases match your filters.
          </div>
        ) : (
          filtered.map((c) => {
            const isDecided = /decided|approved|settled/i.test(c.status || '');
            const badgeColor = isDecided ? '#10b981' : '#a855f7';
            return (
              <div
                key={c.id}
                style={{
                  background: 'var(--sov-card-bg)',
                  border: '1px solid var(--sov-border)',
                  borderLeft: `3px solid ${badgeColor}`,
                  borderRadius: '8px',
                  padding: '9px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '9px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
                    {c.jurisdiction} · {c.year}
                  </span>
                  <span
                    style={{
                      padding: '1.5px 6px',
                      borderRadius: '4px',
                      fontSize: '8.5px',
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      fontWeight: 800,
                      color: badgeColor,
                      background: `${badgeColor}20`
                    }}
                  >
                    {c.status}
                  </span>
                </div>

                <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.35 }}>
                  {c.name}
                </div>

                <div style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-sky)', fontWeight: 700 }}>
                  {c.docket} · {c.domain}
                </div>

                <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', lineHeight: 1.45 }}>
                  {c.holding}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', paddingTop: '2px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    {onFocusLocation && (
                      <button
                        type="button"
                        onClick={() => onFocusLocation(c.lat, c.lon)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '3px 7px', borderRadius: '4px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-accent)', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        <MapPin size={10} /> Locate
                      </button>
                    )}
                    {onSelectCase && (
                      <button
                        type="button"
                        onClick={() => onSelectCase({ ...c, isAiCaseLaw: true, title: c.name })}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', padding: '3px 7px', borderRadius: '4px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', color: 'var(--sov-text)', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        <FileText size={10} /> Dossier
                      </button>
                    )}
                  </div>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '10px', fontWeight: 700, color: badgeColor, textDecoration: 'none' }}
                  >
                    Court Record <ExternalLink size={9} />
                  </a>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

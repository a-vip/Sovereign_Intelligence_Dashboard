import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getJurisdictionBySlug, eventMatchesJurisdiction } from '@/lib/jurisdictions';
import { getEventsByJurisdiction, getAiRegulations, getFrontierClusters } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { computeAdmiraltyGrade, normalizeSignalId } from '@/lib/provenance';
import { computeSagriScores, DEFAULT_SAGRI_WEIGHTS } from '@/lib/governanceIndex';
import EmbedCopyCard from '@/components/EmbedCopyCard';
import ObservatorySubNav from '@/components/ObservatorySubNav';
import { LexMachinaExplorer } from '@/components/LexMachina';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const { iso } = await params;
  const j = getJurisdictionBySlug(iso);
  if (!j) {
    const cleanName = decodeURIComponent(String(iso || '')).replace(/-/g, ' ');
    return {
      title: `${cleanName} — AI Policy Jurisdiction Profile`,
      description: `AI governance instruments and tracked signals for ${cleanName}.`
    };
  }
  return {
    title: `${j.name} — AI Safety, Legislation & Cyber Policy Dossier`,
    description: `${j.posture}. Primary regulator: ${j.regulator}. Treaty status: ${j.treatyStatus}.`,
    alternates: { canonical: `/jurisdiction/${j.slug}` }
  };
}

export default async function JurisdictionDossierPage({ params }) {
  const { iso } = await params;
  const decodedParam = decodeURIComponent(String(iso || '')).trim();
  const curatedJurisdiction = getJurisdictionBySlug(decodedParam);

  const allRegulations = await getAiRegulations().catch(() => []);

  let jurisdiction = curatedJurisdiction;
  if (!jurisdiction) {
    const normalizedNeedle = decodedParam.toLowerCase().replace(/-/g, ' ');
    const matchedReg = (allRegulations || []).find(
      (r) => String(r.jurisdiction || '').toLowerCase() === normalizedNeedle
    );
    if (!matchedReg) {
      notFound();
    }
    jurisdiction = {
      slug: decodedParam.toLowerCase(),
      iso: decodedParam.toUpperCase().slice(0, 6),
      name: matchedReg.jurisdiction,
      region: 'Global',
      capital: matchedReg.jurisdiction,
      lat: matchedReg.lat || 20,
      lon: matchedReg.lon || 0,
      posture: 'Tracked Jurisdiction',
      postureColor: '#0284c7',
      treatyStatus: 'Tracked via Sovereign Legislative Registry',
      regulator: 'National Digital / Privacy Authorities',
      flagshipInstruments: [],
      matchPatterns: [matchedReg.jurisdiction.toLowerCase()]
    };
  }

  const dbSignals = await getEventsByJurisdiction(jurisdiction.matchPatterns, 50).catch(() => []);
  const curatedSignals = (getStopKillerRobotsSignals() || []).filter((s) =>
    eventMatchesJurisdiction(s, jurisdiction)
  );

  // Merge and deduplicate signals cleanly
  const seenIds = new Set();
  const combinedSignals = [];
  for (const s of [...curatedSignals, ...dbSignals]) {
    const cid = normalizeSignalId(s.id);
    if (!cid || seenIds.has(cid)) continue;
    seenIds.add(cid);
    combinedSignals.push(s);
  }

  const allClusters = await getFrontierClusters(200).catch(() => []);
  const domesticClusters = (allClusters || []).filter((c) => {
    if (c.jurisdictionSlug && c.jurisdictionSlug === jurisdiction.slug) return true;
    const hay = `${c.country || ''} ${c.address || ''}`.toLowerCase();
    return jurisdiction.matchPatterns?.some((pat) =>
      new RegExp(`\\b${pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay)
    );
  });

  const matchedRegulations = (allRegulations || []).filter((r) => {
    const hay = `${r.jurisdiction || ''} ${r.title || ''}`.toLowerCase();
    return (
      hay.includes(jurisdiction.name.toLowerCase()) ||
      jurisdiction.matchPatterns.some((pat) =>
        new RegExp(`\\b${pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(hay)
      )
    );
  });

  const totalDomesticMw = domesticClusters.reduce((acc, c) => acc + (Number(c.powerMw) || 0), 0);
  const sagriMatch = curatedJurisdiction
    ? computeSagriScores(DEFAULT_SAGRI_WEIGHTS, {
        [jurisdiction.slug]: {
          signalCount: combinedSignals.length,
          regulationCount: matchedRegulations.length,
          powerMw: totalDomesticMw
        }
      }).find((s) => s.slug === jurisdiction.slug)
    : null;

  const postureAccent = jurisdiction.postureColor || '#0284c7';

  return (
    <div
      className="editorial-page"
      style={{
        minHeight: '100vh',
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflowX: 'hidden',
        background: 'var(--sov-bg)',
        color: 'var(--sov-text)',
        padding: 'clamp(12px, 3vw, 28px) clamp(12px, 3vw, 20px) 56px'
      }}
    >
      <div style={{ width: '100%', maxWidth: '1060px', minWidth: 0, boxSizing: 'border-box', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <ObservatorySubNav active="jurisdictions" />

        {/* Streamlined Interactive Dossier Breadcrumb & Quick Actions */}
        <nav
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11.5px' }}>
            <Link
              href="/jurisdictions"
              style={{
                color: 'var(--sov-accent)',
                textDecoration: 'none',
                fontWeight: 800,
                padding: '5px 9px',
                borderRadius: '7px',
                background: 'var(--sov-card-bg)',
                border: '1px solid var(--sov-border)'
              }}
            >
              ← Atlas
            </Link>
            <span style={{ color: 'var(--sov-muted)' }}>/</span>
            <span style={{ color: 'var(--sov-text)', fontWeight: 800 }}>{jurisdiction.iso}</span>
          </div>

          <div className="sov-hide-scroll" style={{ display: 'flex', gap: '7px', alignItems: 'center', overflowX: 'auto', maxWidth: '100%' }}>
            <Link
              href={`/?country=${encodeURIComponent(jurisdiction.name)}`}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'var(--sov-accent-soft)',
                border: '1px solid var(--sov-accent)',
                color: 'var(--sov-accent)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 800,
                textDecoration: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              View on Globe ↗
            </Link>
            <Link
              href="/compare"
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'rgba(168, 85, 247, 0.12)',
                border: '1px solid rgba(168, 85, 247, 0.42)',
                color: 'var(--sov-purple)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 700,
                textDecoration: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              Compare Laws
            </Link>
            <Link
              href={`/brief?jurisdiction=${encodeURIComponent(jurisdiction.slug)}`}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.42)',
                color: 'var(--sov-amber)',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontSize: '10.5px',
                fontWeight: 700,
                textDecoration: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              Executive Brief ↗
            </Link>
          </div>
        </nav>

        {/* Executive Jurisdiction Hero Card */}
        <header
          style={{
            background: 'var(--sov-panel-bg)',
            border: '1px solid var(--sov-border)',
            borderTop: `4px solid ${postureAccent}`,
            borderRadius: '14px',
            padding: 'clamp(14px, 3vw, 24px)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            minWidth: 0,
            maxWidth: '100%',
            boxSizing: 'border-box',
            boxShadow: '0 8px 28px rgba(0, 0, 0, 0.06)'
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  color: postureAccent,
                  background: 'var(--sov-card-bg)',
                  border: `1px solid ${postureAccent}66`,
                  padding: '4px 9px',
                  borderRadius: '999px'
                }}
              >
                {jurisdiction.posture.toUpperCase()}
              </span>
              <span style={{ fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>
                {jurisdiction.region.toUpperCase()} · {jurisdiction.capital}
              </span>
            </div>

            {sagriMatch && (
              <Link
                href="/readiness"
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  color: sagriMatch.tierColor,
                  background: 'var(--sov-card-bg)',
                  border: `1px solid ${sagriMatch.tierColor}66`,
                  padding: '4px 10px',
                  borderRadius: '999px',
                  textDecoration: 'none'
                }}
              >
                SAGRI {sagriMatch.score}/100 · {sagriMatch.tier.split('—')[0].trim()}
              </Link>
            )}
          </div>

          <h1 style={{ fontSize: 'clamp(1.65rem, 4vw, 2.35rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.15, margin: 0 }}>
            {jurisdiction.name}
          </h1>

          {/* Compact 4-Tile KPI Strip (2x2 on mobile, 4-col on desktop) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '8px', minWidth: 0 }}>
            {[
              { label: 'TRACKED SIGNALS', val: combinedSignals.length, color: 'var(--sov-accent)' },
              { label: 'STATUTORY ENTRIES', val: matchedRegulations.length + (jurisdiction.flagshipInstruments?.length || 0), color: 'var(--sov-purple)' },
              { label: 'FRONTIER COMPUTE', val: totalDomesticMw > 0 ? `${totalDomesticMw} MW` : `${domesticClusters.length} clusters`, color: 'var(--sov-amber)' },
              { label: 'READINESS (SAGRI)', val: sagriMatch ? `${sagriMatch.score}/100` : 'Tracked', color: 'var(--sov-emerald)' }
            ].map((kpi) => (
              <div
                key={kpi.label}
                style={{
                  background: 'var(--sov-card-bg)',
                  border: '1px solid var(--sov-border)',
                  borderRadius: '9px',
                  padding: '10px 12px'
                }}
              >
                <div style={{ fontSize: '9px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, color: 'var(--sov-muted)', letterSpacing: '0.04em' }}>
                  {kpi.label}
                </div>
                <div style={{ fontSize: '18px', fontWeight: 800, color: kpi.color, fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '2px' }}>
                  {kpi.val}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 250px), 1fr))', gap: '10px' }}>
            <div style={{ background: 'var(--sov-card-bg)', padding: '12px', borderRadius: '9px', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800 }}>
                PRIMARY REGULATOR / SAFETY INSTITUTE
              </div>
              <div style={{ fontSize: '13px', color: 'var(--sov-text)', marginTop: '4px', fontWeight: 600, lineHeight: 1.45 }}>
                {jurisdiction.regulator}
              </div>
            </div>
            <div style={{ background: 'var(--sov-card-bg)', padding: '12px', borderRadius: '9px', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800 }}>
                MULTILATERAL &amp; TREATY POSTURE
              </div>
              <div style={{ fontSize: '13px', color: 'var(--sov-text)', marginTop: '4px', lineHeight: 1.45 }}>
                {jurisdiction.treatyStatus}
              </div>
            </div>
          </div>
        </header>

        {/* Flagship Statutory & Diplomatic Instruments */}
        {jurisdiction.flagshipInstruments?.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
              Flagship Legal &amp; Policy Instruments
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
              {jurisdiction.flagshipInstruments.map((inst) => (
                <div
                  key={inst.name}
                  style={{
                    background: 'var(--sov-panel-bg)',
                    border: '1px solid var(--sov-border)',
                    borderLeft: '3px solid var(--sov-emerald)',
                    borderRadius: '10px',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px'
                  }}
                >
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.35 }}>{inst.name}</div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                    <span style={{ padding: '2px 7px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.14)', color: 'var(--sov-emerald)', fontWeight: 800 }}>
                      {inst.status}
                    </span>
                    <span style={{ color: 'var(--sov-sky)', fontWeight: 700 }}>EFFECTIVE: {inst.effectiveDate}</span>
                  </div>
                  <p style={{ fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55, margin: 0 }}>{inst.summary}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Live & Historical Signals Feed */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
              Tracked Intelligence Signals ({combinedSignals.length})
            </h2>
            <span style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
              ACTIVE + ARCHIVED RECORDS
            </span>
          </div>

          {combinedSignals.length === 0 ? (
            <div style={{ padding: '22px', borderRadius: '10px', background: 'var(--sov-card-bg)', border: '1px dashed var(--sov-border)', color: 'var(--sov-muted)', fontSize: '13px', textAlign: 'center' }}>
              No recent geo-tagged wire events matched this jurisdiction yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '10px' }}>
              {combinedSignals.map((sig) => {
                const cid = normalizeSignalId(sig.id);
                const adm = computeAdmiraltyGrade(sig);
                const dateStr = sig.original_post_time || sig.timestamp
                  ? new Date(sig.original_post_time || sig.timestamp).toISOString().slice(0, 10)
                  : '';
                return (
                  <Link
                    key={cid}
                    href={`/signal/${encodeURIComponent(cid)}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      background: 'var(--sov-panel-bg)',
                      border: '1px solid var(--sov-border)',
                      borderRadius: '10px',
                      padding: '13px 15px',
                      textDecoration: 'none',
                      color: 'var(--sov-text)'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ color: 'var(--sov-accent)', fontWeight: 800 }}>{sig.category || 'Political'}</span>
                        <span style={{ color: 'var(--sov-amber)', fontWeight: 700 }}>S{sig.severity || 2}</span>
                        <span style={{ color: adm.badgeColor, fontWeight: 700 }}>ADM {adm.grade}</span>
                        {sig.lifecycle_state === 'archived' && (
                          <span style={{ color: 'var(--sov-purple)', fontWeight: 700 }}>ARCHIVE</span>
                        )}
                      </div>
                      <span style={{ color: 'var(--sov-muted)' }}>{dateStr}</span>
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.4 }}>{sig.title}</div>
                    {sig.details?.summary && (
                      <div style={{ fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.48 }}>
                        {String(sig.details.summary).slice(0, 175)}{String(sig.details.summary).length > 175 ? '…' : ''}
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Domestic Frontier Compute Clusters (Epoch AI) */}
        {domesticClusters.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
                Domestic Frontier AI Compute Clusters ({domesticClusters.length})
              </h2>
              <Link href="/compute" style={{ fontSize: '11px', color: 'var(--sov-amber)', fontFamily: 'var(--font-jetbrains-fallback)', textDecoration: 'none', fontWeight: 700 }}>
                COMPUTE OBSERVATORY →
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '10px' }}>
              {domesticClusters.slice(0, 12).map((cl) => (
                <div key={cl.id} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderLeft: '3px solid var(--sov-amber)', borderRadius: '10px', padding: '13px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--sov-text)' }}>{cl.name}</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)' }}>{cl.owner || 'Undisclosed'} · {cl.address || cl.country}</div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '2px' }}>
                    {cl.powerMw ? <span style={{ color: 'var(--sov-amber)', fontWeight: 700 }}>{cl.powerMw} MW</span> : null}
                    {cl.h100Equivalents ? <span style={{ color: 'var(--sov-accent)' }}>{cl.h100Equivalents.toLocaleString()} H100e</span> : null}
                    {cl.capexBillions ? <span style={{ color: 'var(--sov-emerald)' }}>${cl.capexBillions}B CapEx</span> : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tracked Regulatory Database Entries */}
        {matchedRegulations.length > 0 && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-text)', margin: 0 }}>
              Statutory &amp; Policy Registry Entries ({matchedRegulations.length})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 275px), 1fr))', gap: '10px' }}>
              {matchedRegulations.slice(0, 24).map((reg) => (
                <div key={reg.id} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderLeft: '3px solid var(--sov-purple)', borderRadius: '10px', padding: '13px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-purple)', fontWeight: 700 }}>
                    <span>{reg.status || 'Tracked'}</span>
                    <span>{reg.date || ''}</span>
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-text)', lineHeight: 1.38 }}>{reg.title}</div>
                  {reg.description && (
                    <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>
                      {String(reg.description).slice(0, 190)}{String(reg.description).length > 190 ? '…' : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Primary law served live by the Lex Machina MCP server (only for covered jurisdictions) */}
        <LexMachinaExplorer jurisdiction={jurisdiction.slug} onlyIfMapped />

        {/* Embeddable Scorecard Widget */}
        {curatedJurisdiction && (
          <EmbedCopyCard
            embedPath={`/embed/jurisdiction/${jurisdiction.slug}`}
            title={`Embed ${jurisdiction.name} Live Scorecard Widget`}
            height={280}
          />
        )}
      </div>
    </div>
  );
}

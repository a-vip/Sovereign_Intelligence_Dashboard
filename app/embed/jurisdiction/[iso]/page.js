import { notFound } from 'next/navigation';
import { getJurisdictionBySlug, eventMatchesJurisdiction } from '@/lib/jurisdictions';
import { getEvents, getEventsByJurisdiction, getFrontierClusters, getAiRegulations } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { computeSagriScores, buildLiveMetricsBySlug, DEFAULT_SAGRI_WEIGHTS } from '@/lib/governanceIndex';
import { resolveClusterJurisdiction } from '@/lib/epochSync';
import { normalizeSignalId } from '@/lib/provenance';

export const dynamic = 'force-dynamic';

const EU_AGGREGATE_SLUGS = new Set([
  'eu', 'fr', 'de', 'nl', 'es', 'it', 'pl', 'ie', 'fi', 'se', 'ee', 'at'
]);

export default async function EmbedJurisdictionWidget({ params, searchParams }) {
  const { iso } = await params;
  const sp = (await searchParams) || {};
  const isLight = sp.theme === 'light';

  const jurisdiction = getJurisdictionBySlug(decodeURIComponent(String(iso || '')));
  if (!jurisdiction) {
    notFound();
  }

  const [allEvents, dbJurisdictionSignals, clusters, regulations] = await Promise.all([
    getEvents('90d').catch(() => []),
    getEventsByJurisdiction(jurisdiction.matchPatterns, 50).catch(() => []),
    getFrontierClusters(200).catch(() => []),
    getAiRegulations().catch(() => [])
  ]);

  const curated = (getStopKillerRobotsSignals() || []).filter((s) =>
    eventMatchesJurisdiction(s, jurisdiction)
  );
  const seen = new Set();
  for (const s of [...curated, ...(dbJurisdictionSignals || [])]) {
    const cid = normalizeSignalId(s?.id);
    if (cid) seen.add(cid);
  }

  const domesticClusters = (clusters || []).filter((c) => {
    const cSlug = resolveClusterJurisdiction(c.address, c.country) || c.jurisdictionSlug;
    if (jurisdiction.slug === 'eu' && EU_AGGREGATE_SLUGS.has(cSlug)) return true;
    if (cSlug && cSlug === jurisdiction.slug) return true;
    const hay = `${c.country || ''} ${c.address || ''}`.toLowerCase();
    return jurisdiction.matchPatterns?.some((pat) => hay.includes(pat.toLowerCase()));
  });
  const totalMw = Math.round(domesticClusters.reduce((acc, c) => acc + (Number(c.powerMw) || 0), 0));

  const combinedSagriEvents = [...(getStopKillerRobotsSignals() || []), ...(allEvents || [])];
  const liveMetrics = buildLiveMetricsBySlug({ events: combinedSagriEvents, clusters, regulations });
  const sagriList = computeSagriScores(DEFAULT_SAGRI_WEIGHTS, liveMetrics);
  const sagri = sagriList.find((s) => s.slug === jurisdiction.slug);
  const flagship = jurisdiction.flagshipInstruments?.[0] || null;

  const bg = isLight ? '#ffffff' : '#080e1a';
  const cardBg = isLight ? '#f8fafc' : '#0f172a';
  const textMain = isLight ? '#0f172a' : '#f8fafc';
  const textMuted = isLight ? '#334155' : '#cbd5e1';
  const borderCol = isLight ? '#cbd5e1' : 'rgba(56, 189, 248, 0.3)';
  const accentCol = isLight ? '#0369a1' : '#38bdf8';

  const computeKpiLabel = jurisdiction.slug === 'eu' ? 'EU-27 COMPUTE' : 'COMPUTE';
  const computeDisplay =
    totalMw > 0
      ? { val: `${totalMw}`, unit: 'MW' }
      : domesticClusters.length > 0
        ? { val: `${domesticClusters.length}`, unit: domesticClusters.length === 1 ? 'hub' : 'hubs' }
        : { val: `${sagri?.pillars?.compute ?? 0}/100`, unit: 'GOV' };

  return (
    <div
      className="sov-embed-root"
      data-embed-theme={isLight ? 'light' : 'dark'}
      style={{ minHeight: '100vh', background: bg, color: textMain, padding: '14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px', fontFamily: 'var(--font-inter-fallback)' }}
    >
      <div
        className="sov-embed-card"
        style={{ border: `1px solid ${borderCol}`, borderRadius: '10px', padding: '14px', background: isLight ? '#ffffff' : '#0b1120', display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
          <div>
            <div className="sov-embed-muted" style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: textMuted, fontWeight: 700 }}>
              {jurisdiction.iso} · {jurisdiction.region.toUpperCase()}
            </div>
            <h1 className="sov-embed-title" style={{ fontSize: '18px', fontWeight: 800, color: textMain, marginTop: '2px', lineHeight: 1.2 }}>
              {jurisdiction.name}
            </h1>
          </div>
          <span style={{ fontSize: '10px', fontWeight: 700, fontFamily: 'var(--font-jetbrains-fallback)', padding: '3px 8px', borderRadius: '4px', color: isLight ? '#065f46' : '#34d399', background: isLight ? '#d1fae5' : 'rgba(16, 185, 129, 0.16)', border: `1px solid ${isLight ? '#10b981' : 'rgba(52, 211, 153, 0.45)'}` }}>
            {jurisdiction.posture.toUpperCase()}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          <div className="sov-embed-kpi" style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: '6px', padding: '8px 10px' }}>
            <div className="sov-embed-muted" style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: textMuted, fontWeight: 700 }}>SAGRI SCORE</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: isLight ? '#047857' : '#34d399' }}>
              {sagri?.score ?? 0}<span className="sov-embed-muted" style={{ fontSize: '11px', color: textMuted }}>/100</span>
            </div>
          </div>
          <div className="sov-embed-kpi" style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: '6px', padding: '8px 10px' }}>
            <div className="sov-embed-muted" style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: textMuted, fontWeight: 700 }}>SIGNALS</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: accentCol }}>{seen.size}</div>
          </div>
          <div className="sov-embed-kpi" style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: '6px', padding: '8px 10px' }}>
            <div className="sov-embed-muted" style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: textMuted, fontWeight: 700 }}>{computeKpiLabel}</div>
            <div style={{ fontSize: '17px', fontWeight: 800, color: isLight ? '#b45309' : '#facc15' }}>
              {computeDisplay.val}<span className="sov-embed-muted" style={{ fontSize: '10px', color: textMuted }}> {computeDisplay.unit}</span>
            </div>
          </div>
        </div>

        <div className="sov-embed-muted" style={{ fontSize: '12px', color: textMuted, lineHeight: 1.45 }}>
          {flagship ? (
            <div>
              <strong style={{ color: textMain }}>Flagship Law:</strong> {flagship.name} ({flagship.status} · {flagship.effectiveDate})
            </div>
          ) : null}
          <div style={{ marginTop: '3px' }}>
            <strong style={{ color: textMain }}>Regulator:</strong> {jurisdiction.regulator}
          </div>
        </div>

        <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: '9px', marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
          <a
            href={`https://app.sovdash.com/jurisdiction/${jurisdiction.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: accentCol, fontWeight: 700, textDecoration: 'none' }}
          >
            Full Dossier &amp; Citations ↗
          </a>
          <a
            href="https://app.sovdash.com"
            target="_blank"
            rel="noopener noreferrer"
            className="sov-embed-muted"
            style={{ color: textMuted, textDecoration: 'none' }}
          >
            Powered by Sovereign Observatory
          </a>
        </div>
      </div>
    </div>
  );
}

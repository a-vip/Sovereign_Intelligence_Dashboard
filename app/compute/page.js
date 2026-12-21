import Link from 'next/link';
import { getFrontierClusters, getFrontierModels, saveFrontierClusters, saveFrontierModels } from '@/lib/db';
import {
  fetchEpochFrontierClusters,
  fetchEpochFrontierModels,
  computeGovernanceCoverage,
  resolveClusterJurisdiction
} from '@/lib/epochSync';
import EPOCH_INTEL from '@/data/epochIntelSnapshot.json';
import ObservatorySubNav from '@/components/ObservatorySubNav';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Global Frontier Compute & Jurisdiction Observatory',
  description:
    'Live Epoch AI dataset mapping hyperscale AI training clusters (MW, H100 equivalents, CapEx) and frontier models against binding international AI regulations.',
  alternates: { canonical: '/compute' }
};

function formatFlop(val) {
  const num = Number(val);
  if (!num || isNaN(num)) return 'Undisclosed';
  const exp = Math.floor(Math.log10(num));
  const coeff = (num / Math.pow(10, exp)).toFixed(1);
  return `${coeff} × 10^${exp}`;
}

export default async function ComputeObservatoryPage() {
  let [clusters, models] = await Promise.all([
    getFrontierClusters(160).catch(() => []),
    getFrontierModels(140).catch(() => [])
  ]);

  if (clusters.length === 0) {
    try {
      const freshClusters = await fetchEpochFrontierClusters(160);
      if (freshClusters.length > 0) {
        clusters = freshClusters;
        await saveFrontierClusters(freshClusters);
      }
    } catch (e) {
      console.warn('/compute cluster auto-hydration skipped:', e.message);
    }
  }

  if (models.length === 0) {
    try {
      const freshModels = await fetchEpochFrontierModels(140);
      if (freshModels.length > 0) {
        models = freshModels;
        await saveFrontierModels(freshModels);
      }
    } catch (e) {
      console.warn('/compute model auto-hydration skipped:', e.message);
    }
  }

  const coverage = computeGovernanceCoverage(clusters);

  return (
    <div className="editorial-page" style={{ minHeight: '100vh', background: 'var(--sov-bg)', color: 'var(--sov-text)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <ObservatorySubNav active="compute" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ color: 'var(--sov-amber)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // EPOCH AI COMPUTE &amp; JURISDICTION CORRELATION
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.45rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Global Frontier Compute &amp; Sovereign Oversight Observatory
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.6, maxWidth: '860px' }}>
            Couples live <strong>Epoch AI Frontier Data Centers</strong> and <strong>Notable AI Models</strong> directly to Sovereign&apos;s jurisdiction registry—quantifying how global AI power capacity (<code>MW</code>) and accelerator equivalents (<code>H100e</code>) distribute across binding statutory regimes vs. voluntary governance zones.
          </p>
        </header>

        {/* Top KPI Grid */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
          {[
            { label: 'Tracked AI Clusters', value: coverage.totalClusters, color: 'var(--sov-accent)' },
            { label: 'Aggregate Power Capacity', value: `${coverage.totalPowerGw} GW`, color: 'var(--sov-amber)' },
            { label: 'Compute Equivalents', value: `${coverage.totalH100Millions}M H100e`, color: 'var(--sov-emerald)' },
            { label: 'Recent Frontier Models', value: models.length, color: 'var(--sov-purple)' },
            { label: 'Models ≥10²⁵ FLOP (EU)', value: EPOCH_INTEL?.modelsAndHardware?.euThresholdCount || 0, color: '#ef4444' },
            { label: 'Models ≥10²⁶ FLOP (US)', value: EPOCH_INTEL?.modelsAndHardware?.usThresholdCount || 0, color: '#f97316' }
          ].map((kpi) => (
            <div key={kpi.label} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '8px', padding: '16px' }}>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)', textTransform: 'uppercase' }}>{kpi.label}</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: kpi.color, fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '4px' }}>
                {kpi.value}
              </div>
            </div>
          ))}
        </section>

        {/* Dual-Axis Empirical Compute-Governance Coverage Breakdown */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--sov-text)', margin: 0 }}>
                Dual-Axis Compute–Governance Gap: Host-State Site vs. Developer Extraterritorial Reach
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--sov-muted)', margin: '4px 0 0' }}>
                Because California SB 53 and NY RAISE follow the frontier developer (&ge;10^26 FLOP / $500M) and the EU AI Act follows EU market placement (Art. 2(1)), Sovereign reports both legal axes side-by-side.
              </p>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>SOURCE: EPOCH AI (~44% GLOBAL COVERAGE)</span>
          </div>

          {/* Two Side-by-Side Comparison Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
            <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-sky)', fontFamily: 'var(--font-jetbrains-fallback)' }}>AXIS A · HOST-STATE INFRASTRUCTURE POWERS</span>
                <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-sky)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{coverage.hostStateOversight.coveredPct}% covered</span>
              </div>
              {coverage.hostStateOversight.buckets.map((b) => (
                <div key={b.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--sov-text)', fontWeight: 600 }}>{b.label}</span>
                    <span style={{ color: b.color, fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                      {b.sharePct}% ({b.powerGw} GW · {b.clusters})
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '6px', borderRadius: '999px', background: 'var(--sov-panel-bg)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, Math.max(2, b.sharePct))}%`, height: '100%', background: b.color }} />
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid rgba(16, 185, 129, 0.35)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)' }}>AXIS B · DEVELOPER EXTRATERRITORIAL COVERAGE</span>
                <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{coverage.developerCoverage.coveredPct}% bound</span>
              </div>
              {coverage.developerCoverage.buckets.map((b) => (
                <div key={b.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--sov-text)', fontWeight: 600 }}>{b.label}</span>
                    <span style={{ color: b.color, fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                      {b.sharePct}% ({b.powerGw} GW · {b.clusters})
                    </span>
                  </div>
                  <div style={{ width: '100%', height: '6px', borderRadius: '999px', background: 'var(--sov-panel-bg)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, Math.max(2, b.sharePct))}%`, height: '100%', background: b.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--sov-text)' }}>The {coverage.extraterritorialityGapPct >= 0 ? `+${coverage.extraterritorialityGapPct}` : coverage.extraterritorialityGapPct}% Extraterritoriality Gap &amp; Denominator Caveat:</strong> While only <strong>{coverage.hostStateOversight.coveredPct}%</strong> of tracked MW sits inside jurisdictions holding comprehensive or sub-national territorial compute laws, <strong>{coverage.developerCoverage.coveredPct}%</strong> is operated by developers subject to extraterritorial frontier duties (EU AI Act Art. 2(1), CA SB 53, NY RAISE).{' '}
            <em>Caveat:</em> {coverage.denominatorCaveat}{' '}
            <Link href="/whitepaper#sec-2" style={{ color: 'var(--sov-accent)', fontWeight: 700, textDecoration: 'none' }}>Read full empirical analysis in Whitepaper v2.1 →</Link>
          </div>
        </section>

        {/* Ranked Frontier Data Center Clusters */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--sov-text)' }}>Largest Frontier AI Compute Clusters ({clusters.length})</h2>
          <div className="sov-desktop-table" style={{ overflowX: 'auto', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--sov-border)', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '11px 12px' }}>Cluster</th>
                  <th style={{ padding: '11px 12px' }}>Owner</th>
                  <th style={{ padding: '11px 12px' }}>Power (MW)</th>
                  <th style={{ padding: '11px 12px' }}>H100 Equiv.</th>
                  <th style={{ padding: '11px 12px' }}>CapEx ($B)</th>
                  <th style={{ padding: '11px 12px' }}>Hardware</th>
                  <th style={{ padding: '11px 12px' }}>Jurisdiction</th>
                </tr>
              </thead>
              <tbody>
                {clusters.slice(0, 45).map((c) => {
                  const jurSlug = resolveClusterJurisdiction(c.address, c.country) || c.jurisdictionSlug;
                  return (
                  <tr key={c.id} style={{ borderBottom: '1px solid var(--sov-border)' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 700, color: 'var(--sov-text)' }}>
                      <a href={c.sourceUrl || 'https://epoch.ai/data/data-centers'} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sov-text)', textDecoration: 'none' }}>
                        {c.name} ↗
                      </a>
                      <div style={{ fontSize: '11px', color: 'var(--sov-muted)', fontWeight: 400 }}>{c.address || c.country}</div>
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--sov-text)' }}>{c.owner || 'Undisclosed'}</td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-amber)', fontWeight: 700 }}>
                      {c.powerMw ? `${c.powerMw} MW` : '—'}
                    </td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-accent)' }}>
                      {c.h100Equivalents ? c.h100Equivalents.toLocaleString() : '—'}
                    </td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-emerald)' }}>
                      {c.capexBillions ? `$${c.capexBillions}B` : '—'}
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--sov-muted)' }}>{c.chipTypes || '—'}</td>
                    <td style={{ padding: '10px 12px' }}>
                      {jurSlug ? (
                        <Link
                          href={`/jurisdiction/${jurSlug}`}
                          style={{ fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-purple)', textDecoration: 'none', fontWeight: 700 }}
                        >
                          {jurSlug.toUpperCase()} DOSSIER →
                        </Link>
                      ) : (
                        <span style={{ color: 'var(--sov-muted)' }}>{c.country}</span>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="sov-mobile-cards">
            {clusters.slice(0, 30).map((c) => {
              const jurSlug = resolveClusterJurisdiction(c.address, c.country) || c.jurisdictionSlug;
              return (
              <div key={c.id} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <a href={c.sourceUrl || 'https://epoch.ai/data/data-centers'} target="_blank" rel="noopener noreferrer" style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-text)', textDecoration: 'none' }}>
                    {c.name} ↗
                  </a>
                  <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-amber)', fontWeight: 800, fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                    {c.powerMw ? `${c.powerMw} MW` : '—'}
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)' }}>
                  {c.owner || 'Undisclosed'} · {c.address || c.country}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  <span style={{ color: 'var(--sov-accent)' }}>{c.h100Equivalents ? `${c.h100Equivalents.toLocaleString()} H100e` : 'Hardware TBA'}</span>
                  <span style={{ color: 'var(--sov-emerald)' }}>{c.capexBillions ? `$${c.capexBillions}B` : ''}</span>
                  {jurSlug && (
                    <Link href={`/jurisdiction/${jurSlug}`} style={{ color: 'var(--sov-purple)', fontWeight: 700, textDecoration: 'none' }}>
                      {jurSlug.toUpperCase()} DOSSIER →
                    </Link>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </section>

        {/* Recent Frontier Models */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--sov-text)' }}>Recent Notable &amp; Frontier AI Models (Epoch AI)</h2>
          <div className="sov-desktop-table" style={{ overflowX: 'auto', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--sov-border)', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '11px 12px' }}>Model</th>
                  <th style={{ padding: '11px 12px' }}>Organization</th>
                  <th style={{ padding: '11px 12px' }}>Release Date</th>
                  <th style={{ padding: '11px 12px' }}>Compute (FLOP)</th>
                  <th style={{ padding: '11px 12px' }}>Regulatory Trigger</th>
                  <th style={{ padding: '11px 12px' }}>Weights</th>
                  <th style={{ padding: '11px 12px' }}>Origin</th>
                </tr>
              </thead>
              <tbody>
                {models.slice(0, 35).map((m) => (
                  <tr key={m.id} style={{ borderBottom: '1px solid var(--sov-border)' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 700 }}>
                      <a href={m.link || 'https://epoch.ai/data/ai-models'} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sov-sky)', textDecoration: 'none' }}>
                        {m.model} ↗
                      </a>
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--sov-text)' }}>{m.organization}</td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>{m.publicationDate}</td>
                    <td style={{ padding: '10px 12px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-amber)' }}>{formatFlop(m.trainingComputeFlop)}</td>
                    <td style={{ padding: '10px 12px' }}>
                      {(() => {
                        const f = Number(m.trainingComputeFlop) || 0;
                        if (f >= 1e26) {
                          return <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', background: 'rgba(239,68,68,0.16)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.35)' }}>EU 10²⁵ · US SB53/RAISE 10²⁶</span>;
                        }
                        if (f >= 1e25) {
                          return <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', background: 'rgba(245,158,11,0.16)', color: 'var(--sov-amber)', border: '1px solid rgba(245,158,11,0.35)' }}>EU Art. 51 (≥10²⁵)</span>;
                        }
                        return <span style={{ fontSize: '10px', color: 'var(--sov-muted)' }}>Below threshold</span>;
                      })()}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <span style={{ color: m.openWeights ? '#34d399' : '#94a3b8', fontSize: '11px', fontWeight: 600 }}>
                        {m.openWeights ? 'Open Weights' : 'Restricted / API'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', color: 'var(--sov-muted)' }}>{m.country || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sov-mobile-cards">
            {models.slice(0, 25).map((m) => (
              <div key={m.id} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <a href={m.link || 'https://epoch.ai/data/ai-models'} target="_blank" rel="noopener noreferrer" style={{ fontSize: '14px', fontWeight: 800, color: 'var(--sov-sky)', textDecoration: 'none' }}>
                    {m.model} ↗
                  </a>
                  <span style={{ color: m.openWeights ? 'var(--sov-emerald)' : 'var(--sov-muted)', fontSize: '10.5px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {m.openWeights ? 'Open Weights' : 'Restricted'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--sov-muted)' }}>
                  <span>{m.organization}</span>
                  <span style={{ color: 'var(--sov-amber)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>{formatFlop(m.trainingComputeFlop)} FLOP</span>
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  {m.publicationDate} · {m.country || 'Global'}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Chip Supply Chain, Trade Geopolitics & Hardware Benchmarks (Epoch AI CC-BY) */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>Top AI Chip Owners (H100-eq)</h2>
              <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>Epoch AI (CC-BY)</span>
            </div>
            {(EPOCH_INTEL?.chipGeopolitics?.topOwners || []).slice(0, 10).map((o, i, arr) => {
              const pct = Math.max(4, Math.round((o.h100e / (arr[0]?.h100e || 1)) * 100));
              return (
                <div key={o.owner} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--sov-text)' }}>{i + 1}. {o.owner}</span>
                    <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, color: 'var(--sov-amber)' }}>{(o.h100e / 1000).toFixed(0)}k H100e</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', borderRadius: '99px', background: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: '#f59e0b' }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>Chip Trade &amp; BIS Export Tiers ({EPOCH_INTEL?.chipGeopolitics?.tradeWindow || '4Q'})</h2>
              <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>Epoch AI (CC-BY)</span>
            </div>
            {(EPOCH_INTEL?.chipGeopolitics?.topTradeCountries || []).slice(0, 10).map((c) => {
              const isT3 = c.bisTier?.includes('Tier 3');
              const isT1 = c.bisTier?.includes('Tier 1');
              return (
                <div key={c.country} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '5px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--sov-text)' }}>{c.country}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px' }}>
                    <span style={{ color: 'var(--sov-sky)', fontWeight: 700 }}>${c.usdBillions4Q}B</span>
                    <span style={{ color: isT3 ? '#ef4444' : isT1 ? 'var(--sov-emerald)' : 'var(--sov-amber)', fontWeight: 700, fontSize: '10px' }}>
                      {isT3 ? 'BIS T3' : isT1 ? 'ALLIED' : 'BIS T2'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ML Hardware & Empirical Pulse */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>Top AI Accelerators (FP8 / FP16)</h2>
              <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>ml_hardware.csv</span>
            </div>
            {(EPOCH_INTEL?.modelsAndHardware?.topAccelerators || []).slice(0, 8).map((hw) => (
              <div key={hw.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '11.5px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '4px' }}>
                <span style={{ fontWeight: 600, color: 'var(--sov-text)' }}>{hw.name}</span>
                <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-emerald)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {hw.fp8Tflops ? `${hw.fp8Tflops.toLocaleString()} TF8` : `${hw.fp16Tflops.toLocaleString()} TF16`}{hw.memoryGb ? ` · ${hw.memoryGb}GB` : ''}
                </span>
              </div>
            ))}
          </div>

          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>Public AI Usage Polling (Nov 2026)</h2>
              <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)' }}>Epoch AI (CC-BY)</span>
            </div>
            {(EPOCH_INTEL?.empiricalPulse?.pollingHighlights || []).slice(0, 5).map((p, idx) => (
              <div key={idx} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '7px 9px', fontSize: '11.5px' }}>
                <div style={{ fontWeight: 600, color: 'var(--sov-text)', lineHeight: 1.35 }}>{p.question}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '3px', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', color: 'var(--sov-muted)' }}>
                  <span>{p.response}</span>
                  <strong style={{ color: 'var(--sov-emerald)' }}>{p.pct}%</strong>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

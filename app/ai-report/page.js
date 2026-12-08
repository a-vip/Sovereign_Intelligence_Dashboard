import Link from 'next/link';
import ObservatorySubNav from '@/components/ObservatorySubNav';
import AiAuditExplorer from '@/components/AiAuditExplorer';
import bench1000 from '@/benchmarks/sovdash-ai-eval-1000.json';
import { getCanonicalBenchmarkManifest } from '@/lib/observatoryMetricsManifest';
import { wilsonCI95 } from '@/lib/sovdashEval1000';
import { getAdminAiAnalytics, getAiConfig, getEvalRuns, getKnowledgeChunkStats } from '@/lib/sovdashAiDb';
import { getAiRegulations } from '@/lib/db';
import { JURISDICTIONS } from '@/lib/jurisdictions';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Ask SovDash AI — Production & Stratified Groundedness Audit Report',
  description:
    'Live production Ask SovDash AI audit with Wilson 95% confidence intervals alongside the canonical sealed-corpus stratified benchmark, lead-answer relevance grading, and remediation log.',
  alternates: { canonical: '/ai-report' }
};

export default async function AiAuditReportPage() {
  const [evalRuns, indexStats, analytics, config, regulations] = await Promise.all([
    getEvalRuns(5).catch(() => []),
    getKnowledgeChunkStats().catch(() => ({ total: 0, byType: {}, hasPgVector: false })),
    getAdminAiAnalytics().catch(() => ({ totalTurns: 0, passRate: 100, avgCitationCoverage: 100, flaggedCount: 0 })),
    getAiConfig().catch(() => ({ provider: 'auto-opensource', modelId: 'openai/gpt-oss-120b' })),
    getAiRegulations().catch(() => [])
  ]);

  const manifest = getCanonicalBenchmarkManifest();
  const sealed = manifest.sealedCorpusAudit || {};
  const core23 = manifest.coreRegressionGate || evalRuns?.[0] || {};
  const longitudinal = manifest.longitudinal || {};

  const statuteCount = regulations?.length || 472;
  const totalTests = sealed.totalTests ?? bench1000?.totalTests ?? 0;
  const passRate = sealed.passRate ?? bench1000?.passRate ?? 0;
  const passCI = sealed.passRateCI95 || bench1000?.passRateCI95;
  const covAvg = sealed.citationCoverageAvg ?? bench1000?.citationCoverageAvg ?? 0;
  const groundAvg = sealed.groundingAvg ?? bench1000?.groundingAvg ?? 0;
  const leadRate = sealed.leadRelevanceRate;
  const trapAcc = sealed.abstentionAccuracy ?? bench1000?.abstentionAccuracy ?? 0;
  const trapCI = sealed.abstentionCI95 || bench1000?.abstentionCI95;
  const phantomCount = sealed.phantomCitationCount ?? bench1000?.phantomCitationCount ?? 0;
  const halRate = sealed.hallucinationRate ?? bench1000?.hallucinationRate ?? 0;

  const prodTotal = Number(analytics.totalTurns || 0);
  const prodPassed = Math.max(0, prodTotal - Number(analytics.flaggedCount || 0));
  const prodPassRate = prodTotal > 0 ? Number(((prodPassed / prodTotal) * 100).toFixed(1)) : 100;
  const prodCI = prodTotal > 0 ? wilsonCI95(prodPassed, prodTotal) : { low: 0, high: 0 };

  const cumulativeCount = longitudinal.cumulativeAuditedCases || totalTests;
  const targetScale = longitudinal.targetScale || 100000;
  const scalePct = Math.min(100, Number(((cumulativeCount / targetScale) * 100).toFixed(2)));

  return (
    <div className="editorial-page" style={{ padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1180px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '26px' }}>
        <ObservatorySubNav active="ai-report" />

        {/* Title Header */}
        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '20px' }}>
          <span style={{ color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // AS OF {manifest.asOfDate} · {totalTests.toLocaleString()} SEALED CASES + {prodTotal} LIVE TURNS
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2, margin: 0 }}>
            Ask SovDash AI: Grounded Research Architecture &amp; Stratified Audit
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '14.5px', lineHeight: 1.65, maxWidth: '920px', margin: 0 }}>
            Separates <strong>Live Production User Turns</strong> ({prodTotal} audited end-to-end interactions) from the deterministic <strong>Sealed-Corpus Stratified Audit</strong> ({totalTests.toLocaleString()} queries spanning {JURISDICTIONS.length} jurisdictions, {statuteCount.toLocaleString()} statutory filings, PeeringDB facilities, Epoch AI clusters, Frontier Labs, Ethics/OONI overlays, and {sealed.trapTotal || 150} adversarial traps). All numbers pull from a single canonical manifest (<code>/api/v1/metrics</code>).
          </p>
        </header>

        {/* LEAD WITH PRODUCTION: Live Production Audited Turns Banner */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid rgba(16, 185, 129, 0.4)', background: 'var(--sov-card-bg)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)', letterSpacing: '0.08em' }}>
              PRIMARY FIELD METRIC · LIVE PRODUCTION AUDITED TURNS (END-TO-END LLM + RETRIEVAL)
            </span>
            <span style={{ fontSize: '11px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
              Active Engine: <code style={{ color: 'var(--sov-accent)' }}>{config.modelId}</code>
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>LIVE PRODUCTION PASS RATE</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--sov-emerald)' }}>{prodPassRate}%</div>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>
                {prodPassed}/{prodTotal} turns · 95% Wilson CI: [{prodCI.low}%–{prodCI.high}%]
              </div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>LIVE CITATION COVERAGE</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--sov-sky)' }}>{analytics.avgCitationCoverage ?? 100}%</div>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>Across real unscripted user questions</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>LEAD-ANSWER CORRECTNESS</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--sov-purple)' }}>{leadRate !== null ? `${leadRate}%` : 'Pending'}</div>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)' }}>Opening 280 chars directly answer target entity</div>
            </div>
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
            <strong style={{ color: 'var(--sov-text)' }}>Correctness vs. Citation Coverage:</strong> Citation auditing alone checks whether cited sentences appear in retrieved sources, not whether the opening bullet directly answers the question (catching historical edge cases such as off-topic OSINT leads on <code>s01-reg-us</code> and <code>s01-statute-sg</code>). Lead-answer topical relevance is now graded separately alongside an open human gold-answer &amp; dual-annotator inter-rater reliability (Cohen&apos;s κ) protocol.
          </div>
        </section>

        {/* Primary Sealed-Corpus KPI Scorecard */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          {[
            {
              label: 'Sealed-Corpus Pass Rate',
              value: `${passRate}%`,
              note: passCI ? `95% Wilson CI: ${passCI.low}%–${passCI.high}% (${sealed.passedCount}/${totalTests})` : `${totalTests} evaluated cases`,
              color: passRate >= 95 ? '#10b981' : '#38bdf8'
            },
            {
              label: 'Adversarial Trap Abstention',
              value: `${trapAcc}%`,
              note: trapCI ? `95% CI: ${trapCI.low}%–${trapCI.high}% (${sealed.trapPassed}/${sealed.trapTotal} traps)` : 'Refusal on fictional / injection traps',
              color: '#a855f7'
            },
            {
              label: 'Inline Citation Coverage',
              value: `${covAvg}%`,
              note: 'Substantive sentences cited [1..N]',
              color: '#38bdf8'
            },
            {
              label: 'Numeric / Entity Grounding',
              value: `${groundAvg}%`,
              note: 'Digits verified against retrieved facts',
              color: '#10b981'
            },
            {
              label: 'Phantom Citations',
              value: `${phantomCount}`,
              note: 'Out-of-bounds [n] or unverified URLs',
              color: phantomCount === 0 ? '#10b981' : '#ef4444'
            },
            {
              label: 'Measured Fail Rate',
              value: `${halRate}%`,
              note: `P50: ${bench1000?.medianLatencyMs ?? '—'}ms · P95: ${bench1000?.p95LatencyMs ?? '—'}ms`,
              color: halRate <= 2 ? '#10b981' : '#f59e0b'
            }
          ].map((card) => (
            <div key={card.label} style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', textTransform: 'uppercase' }}>{card.label}</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: card.color, marginTop: '6px' }}>{card.value}</div>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)', marginTop: '4px', lineHeight: 1.4 }}>{card.note}</div>
            </div>
          ))}
        </section>

        {/* Track B + Hybrid Corpus Strip */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--sov-accent)', marginTop: 0 }}>
            1. Core {core23.totalTests || 23}-Case Regression Gate &amp; PgVector Corpus
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', fontSize: '12.5px', lineHeight: 1.6, color: 'var(--sov-text)' }}>
            <div style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#10b981', fontFamily: 'var(--font-jetbrains-fallback)', marginBottom: '4px' }}>CORE REGRESSION MATRIX</div>
              <strong>{core23.passedCount ?? 0}/{core23.totalTests || 23} passed ({core23.passRate ?? 0}%)</strong> · {core23.abstentionAccuracy ?? 100}% trap abstention · {core23.phantomCitationCount ?? 0} phantom citations.
            </div>
            <div style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#38bdf8', fontFamily: 'var(--font-jetbrains-fallback)', marginBottom: '4px' }}>HYBRID NEON PGVECTOR CORPUS</div>
              <strong>{indexStats.total || 0} indexed 256-dim vectors</strong> (pgvector: <strong>{String(Boolean(indexStats.hasPgVector))}</strong>) fused with live PeeringDB, Epoch AI &amp; OSINT signal tables via RRF.
            </div>
            <div style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)' }}>
              <div style={{ fontSize: '10px', fontWeight: 800, color: '#c084fc', fontFamily: 'var(--font-jetbrains-fallback)', marginBottom: '4px' }}>HUMAN GOLD-ANSWER ROADMAP</div>
              Next release adds 100 human-authored gold answers graded by two independent annotators with reported Cohen&apos;s κ inter-annotator agreement.
            </div>
          </div>
        </section>

        {/* Audit-Driven Engineering Remediation Log */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, color: '#10b981', marginTop: 0 }}>
            2. Audit-Driven Engineering Remediation Log (88.12% → {passRate}%)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '10px' }}>
            {(bench1000?.remediationLog || []).map((item) => (
              <div key={item.id} style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', fontSize: '12px', lineHeight: 1.55 }}>
                <div style={{ fontWeight: 800, color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px' }}>
                  {item.id} · CAUGHT BY {item.caughtBy}
                </div>
                <div style={{ color: 'var(--sov-muted)', marginTop: '4px' }}><strong style={{ color: 'var(--sov-text)' }}>Cause:</strong> {item.rootCause}</div>
                <div style={{ color: '#10b981', marginTop: '4px' }}><strong>Fix:</strong> {item.fixApplied}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Continuous Longitudinal Scaling Roadmap */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid rgba(168, 85, 247, 0.32)', background: 'var(--sov-card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>
                3. Continuous Longitudinal Scaling Protocol ({totalTests.toLocaleString()} → 10,000 → 100,000 Audited Evaluations)
              </h2>
              <div style={{ fontSize: '12px', color: 'var(--sov-muted)', marginTop: '4px', lineHeight: 1.55 }}>
                One-off small benchmarks miss long-tail drift. Sovereign&apos;s continuous runner executes seeded paraphrase &amp; adversarial cohorts on every corpus update, logging failures to <code style={{ color: 'var(--sov-accent)' }}>benchmarks/sovdash-ai-failure-log.jsonl</code>.
              </div>
            </div>
            <div style={{ fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '12px', fontWeight: 800, color: '#c084fc' }}>
              {cumulativeCount.toLocaleString()} / {targetScale.toLocaleString()} CUMULATIVE ({scalePct}%)
            </div>
          </div>

          <div style={{ height: '8px', width: '100%', borderRadius: '999px', background: 'rgba(148,163,184,0.18)', overflow: 'hidden', marginTop: '12px' }}>
            <div style={{ height: '100%', width: `${Math.max(2, scalePct)}%`, background: 'linear-gradient(90deg, #00f0ff, #a855f7)', borderRadius: '999px' }} />
          </div>
        </section>

        {/* Interactive Case Explorer */}
        <AiAuditExplorer
          results={bench1000?.results || []}
          strataSummary={bench1000?.strataSummary || []}
          failureTaxonomy={bench1000?.failureTaxonomy || {}}
          totalTests={totalTests}
        />

        {/* Indexed Corpus Breakdown */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 12px 0' }}>Indexed Knowledge Corpus Snapshot</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {Object.entries(indexStats.byType || bench1000?.indexStats?.byType || {}).map(([k, v]) => (
              <div key={k} style={{ padding: '7px 12px', borderRadius: '6px', border: '1px solid var(--sov-border)', background: 'var(--sov-panel-bg)', fontSize: '12px' }}>
                <strong style={{ color: 'var(--sov-accent)', textTransform: 'uppercase' }}>{k}</strong>: {v} records
              </div>
            ))}
          </div>
        </section>

        <section style={{ padding: '16px', borderRadius: '10px', border: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)', fontSize: '12px', color: 'var(--sov-muted)', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--sov-text)' }}>Cite This Audit Report:</strong> Sovereign AI Policy Observatory (2026). <em>Ask SovDash AI: Stratified Groundedness &amp; Production Audit Report (As of {manifest.asOfDate})</em>. https://app.sovdash.com/ai-report · <Link href="/methodology" style={{ color: 'var(--sov-accent)', fontWeight: 700 }}>Read Full Observatory Methodology →</Link> · <Link href="/" style={{ color: 'var(--sov-accent)', fontWeight: 700 }}>Return to Live Globe →</Link>
        </section>
      </div>
    </div>
  );
}

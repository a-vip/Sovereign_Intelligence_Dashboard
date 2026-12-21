import Link from 'next/link';
import { FRONTIER_LABS, matchModelsToLab, computeFliRankCorrelation } from '@/lib/frontierLabs';
import { getFrontierModels, saveFrontierModels } from '@/lib/db';
import { fetchEpochFrontierModels } from '@/lib/epochSync';
import EPOCH_INTEL from '@/data/epochIntelSnapshot.json';
import ObservatorySubNav from '@/components/ObservatorySubNav';

function formatUsdCompact(v) {
  const n = Number(v);
  if (!n || isNaN(n)) return null;
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(n >= 10e9 ? 0 : 1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(0)}M`;
  return null;
}

function getLabEcon(slug = '') {
  const s = String(slug).toLowerCase();
  const map = EPOCH_INTEL?.labEconomics || {};
  if (s.includes('openai')) return map.openai || null;
  if (s.includes('anthropic')) return map.anthropic || null;
  if (s.includes('google') || s.includes('deepmind')) return map['google-deepmind'] || null;
  if (s.includes('xai')) return map.xai || null;
  if (s.includes('meta')) return map.meta || null;
  if (s.includes('mistral')) return map.mistral || null;
  if (s.includes('deepseek')) return map.deepseek || null;
  if (s.includes('cohere')) return map.cohere || null;
  return map[s] || null;
}

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Frontier Lab Watch & Safety Governance Matrix',
  description:
    'Comparative tracker of frontier AI safety frameworks, evidence-linked indicators, split voluntary vs. state-directed evaluations, EU GPAI Code signatories, and FLI Summer 2026 correlation.',
  alternates: { canonical: '/labs' }
};

function formatFlop(val) {
  const num = Number(val);
  if (!num || isNaN(num)) return '—';
  const exp = Math.floor(Math.log10(num));
  const coeff = (num / Math.pow(10, exp)).toFixed(1);
  return `${coeff}e${exp}`;
}

function EvidencePill({ ok, warn = false, label, href }) {
  const bg = ok ? 'rgba(16, 185, 129, 0.14)' : warn ? 'rgba(245, 158, 11, 0.14)' : 'rgba(148, 163, 184, 0.1)';
  const bd = ok ? 'rgba(16, 185, 129, 0.4)' : warn ? 'rgba(245, 158, 11, 0.4)' : 'rgba(148, 163, 184, 0.25)';
  const col = ok ? 'var(--sov-emerald)' : warn ? 'var(--sov-amber)' : 'var(--sov-muted)';

  const inner = (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '3px 7px',
        borderRadius: '4px',
        fontSize: '10px',
        fontFamily: 'var(--font-jetbrains-fallback)',
        fontWeight: 700,
        background: bg,
        border: `1px solid ${bd}`,
        color: col
      }}
    >
      <span>{ok ? '✓' : warn ? '!' : '—'}</span>
      <span>{label}</span>
      {href && <span>↗</span>}
    </span>
  );

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
        {inner}
      </a>
    );
  }
  return inner;
}

export default async function FrontierLabsWatchPage() {
  let models = await getFrontierModels(140).catch(() => []);
  if (models.length === 0) {
    try {
      const fresh = await fetchEpochFrontierModels(140);
      if (fresh.length > 0) {
        models = fresh;
        await saveFrontierModels(fresh);
      }
    } catch (e) {
      console.warn('/labs Epoch model auto-hydration skipped:', e.message);
    }
  }

  const enrichedLabs = FRONTIER_LABS.map((lab) => {
    const matched = matchModelsToLab(models, lab);
    return {
      ...lab,
      trackedModelsCount: matched.length,
      latestModels: matched.slice(0, 5)
    };
  });

  const fliCorr = computeFliRankCorrelation(FRONTIER_LABS);

  return (
    <div className="editorial-page" style={{ minHeight: '100vh', background: 'var(--sov-bg)', color: 'var(--sov-text)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1260px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <ObservatorySubNav active="labs" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ color: 'var(--sov-sky)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // EVIDENCE-LINKED FRONTIER LAB WATCH
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.45rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Frontier AI Safety Commitments &amp; External Evaluation Matrix
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.6, maxWidth: '900px' }}>
            Checkable, primary-source-linked comparison across published safety frameworks, separated <strong>Voluntary Pre-Deployment Evals</strong> (METR, UK AISI, US CAISI MOUs) vs. <strong>State-Directed Post-Release Assessments</strong> (e.g., US CAISI PRC evaluations), Model System Cards, public whistleblower policy texts (AIWI), EU AI Code of Practice signatories, and FLI Summer 2026 benchmark convergence.
          </p>
        </header>

        {/* KPI Summary Strip */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
          {[
            { label: 'Tracked Frontier Labs', value: enrichedLabs.length, color: 'var(--sov-accent)' },
            { label: 'Published System Cards', value: `${enrichedLabs.filter((l) => l.systemCardDetails?.published).length}/${enrichedLabs.length}`, color: 'var(--sov-emerald)' },
            { label: 'Full EU GPAI Signatories', value: `${enrichedLabs.filter((l) => l.euCodeOfPractice?.status === 'Full Signatory').length}/${enrichedLabs.length}`, color: 'var(--sov-sky)' },
            { label: 'Public Whistleblower Policy', value: `${enrichedLabs.filter((l) => l.whistleblowerStatus?.publicPolicyPublished).length}/${enrichedLabs.length}`, color: 'var(--sov-amber)' },
            { label: `FLI Rank Correlation (n=${fliCorr.sampleSize})`, value: `ρ = ${fliCorr.spearmanRho}`, color: 'var(--sov-purple)' }
          ].map((kpi) => (
            <div key={kpi.label} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '8px', padding: '14px 16px' }}>
              <div style={{ fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{kpi.label}</div>
              <div style={{ fontSize: '23px', fontWeight: 800, color: kpi.color, fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '4px' }}>{kpi.value}</div>
            </div>
          ))}
        </section>

        {/* Plain-English Transparency Takeaway */}
        <section style={{ padding: '14px 18px', borderRadius: '10px', border: '1px solid rgba(56, 189, 248, 0.28)', background: 'var(--sov-card-bg)', fontSize: '13px', color: 'var(--sov-muted)', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--sov-text)' }}>Key Accountability Distinction:</strong> All {enrichedLabs.filter((l) => l.systemCardDetails?.published).length}/{enrichedLabs.length} labs now publish model/system cards (including xAI&apos;s post-Grok 4 cards for Grok 4.1, 4.20 &amp; 4.7), yet AIWI records only <strong>OpenAI</strong> (full) and <strong>Anthropic</strong> (partial, Dec 2025) with publicly published whistleblower policies; California-covered developers (Google DeepMind, Meta, xAI) remain subject to SB 53&apos;s statutory anonymous internal reporting mandate even where public policy documents remain unpublished.{' '}
          <Link href="/whitepaper#sec-4" style={{ color: 'var(--sov-accent)', fontWeight: 700, textDecoration: 'none' }}>Read full audit in Whitepaper v2.1 →</Link>
        </section>

        {/* Executive Matrix Table (Desktop) */}
        <section className="sov-desktop-table" style={{ overflowX: 'auto', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--sov-border)', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10px', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 12px' }}>Developer</th>
                <th style={{ padding: '12px 12px' }}>Voluntary Pre-Deployment</th>
                <th style={{ padding: '12px 12px' }}>State-Directed Assessment</th>
                <th style={{ padding: '12px 12px' }}>System Cards</th>
                <th style={{ padding: '12px 12px' }}>Whistleblower Policy</th>
                <th style={{ padding: '12px 12px' }}>EU GPAI Code</th>
                <th style={{ padding: '12px 12px' }}>SB 53 / RAISE</th>
                <th style={{ padding: '12px 12px' }}>FLI Summer &apos;26</th>
              </tr>
            </thead>
            <tbody>
              {enrichedLabs.map((lab) => (
                <tr key={lab.slug} style={{ borderBottom: '1px solid var(--sov-border)' }}>
                  <td style={{ padding: '11px 12px', fontWeight: 700, color: 'var(--sov-text)' }}>
                    <a href={lab.safetyFramework.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sov-accent)', textDecoration: 'none' }}>
                      {lab.name} ↗
                    </a>
                    <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', fontWeight: 500 }}>{lab.safetyFramework.name}</div>
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <EvidencePill
                      ok={lab.voluntaryPreDeployment.metrTested || lab.voluntaryPreDeployment.ukAisiTested || lab.voluntaryPreDeployment.usCaisiTested}
                      label={lab.voluntaryPreDeployment.label}
                      href={lab.voluntaryPreDeployment.evidenceUrl}
                    />
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <EvidencePill
                      ok={false}
                      warn={lab.stateDirectedAssessments.assessed}
                      label={lab.stateDirectedAssessments.label}
                      href={lab.stateDirectedAssessments.evidenceUrl}
                    />
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <EvidencePill
                      ok={lab.systemCardDetails.published}
                      label={lab.systemCardDetails.label}
                      href={lab.systemCardDetails.evidenceUrl}
                    />
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <EvidencePill
                      ok={lab.whistleblowerStatus.publicPolicyPublished}
                      warn={!lab.whistleblowerStatus.publicPolicyPublished && lab.whistleblowerStatus.shortLabel.includes('SB 53')}
                      label={lab.whistleblowerStatus.shortLabel}
                      href={lab.whistleblowerStatus.evidenceUrl}
                    />
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <EvidencePill
                      ok={lab.euCodeOfPractice.status === 'Full Signatory'}
                      warn={lab.euCodeOfPractice.status === 'Safety Chapter Only'}
                      label={lab.euCodeOfPractice.status}
                      href={lab.euCodeOfPractice.evidenceUrl}
                    />
                  </td>
                  <td style={{ padding: '11px 12px' }}>
                    <a href={lab.usStateFrameworkStatus.evidenceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11px', color: 'var(--sov-sky)', fontWeight: 600, textDecoration: 'none' }}>
                      {lab.usStateFrameworkStatus.status} ↗
                    </a>
                  </td>
                  <td style={{ padding: '11px 12px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                    {lab.fliSummer2026 ? (
                      <a href={lab.fliSummer2026.url} target="_blank" rel="noopener noreferrer" style={{ color: lab.fliSummer2026.gpa >= 2 ? 'var(--sov-emerald)' : lab.fliSummer2026.gpa >= 1 ? 'var(--sov-amber)' : 'var(--sov-danger)', textDecoration: 'none' }}>
                        {lab.fliSummer2026.grade} ({lab.fliSummer2026.gpa}) ↗
                      </a>
                    ) : (
                      <span style={{ color: 'var(--sov-muted)', fontSize: '10.5px' }}>Not rated</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Cross-Index Validation vs Future of Life Institute Summer 2026 */}
        <section style={{ padding: '18px', borderRadius: '10px', border: '1px solid rgba(168, 85, 247, 0.3)', background: 'var(--sov-card-bg)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 800, margin: 0, color: 'var(--sov-text)' }}>
                Cross-Benchmark Validation: Sovereign Indicators vs. FLI AI Safety Index (Summer 2026)
              </h2>
              <p style={{ fontSize: '12.5px', color: 'var(--sov-muted)', margin: '4px 0 0', lineHeight: 1.55 }}>
                Published July 2026 across 37 indicators for 9 labs (overlapping sample <code>n = {fliCorr.sampleSize}</code>; Z.ai excluded here, Cohere tracked separately by Sovereign). Spearman rank correlation between Sovereign&apos;s verifiable procedural indicators and FLI GPA scores is <strong style={{ color: 'var(--sov-purple)' }}>ρ = {fliCorr.spearmanRho}</strong>. Key divergence: <strong>Mistral AI</strong> satisfies EU statutory/Code formalities (#4 tie on procedural checks) yet scores lowest globally on FLI (<code>0.33 / F</code>) due to minimal public catastrophic/existential-safety documentation.
              </p>
            </div>
            <a
              href="https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf"
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-purple)', fontWeight: 700, textDecoration: 'none' }}
            >
              FLI SUMMER 2026 REPORT PDF ↗
            </a>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '8px' }}>
            {fliCorr.rows.map((r) => (
              <div key={r.slug} style={{ padding: '9px 11px', borderRadius: '7px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', fontSize: '11.5px' }}>
                <div style={{ fontWeight: 700, color: 'var(--sov-text)' }}>{r.name}</div>
                <div style={{ color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', marginTop: '3px' }}>
                  FLI: #{r.fliGlobalRank} ({r.fliGrade} · {r.fliGpa}) | Sov: {r.sovereignPoints}/7 (#{r.sovereignRank})
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Detailed Lab Dossier Cards */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 1fr))', gap: '16px' }}>
          {enrichedLabs.map((lab) => (
            <article key={lab.slug} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <h2 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--sov-text)' }}>{lab.name}</h2>
                  <div style={{ fontSize: '11.5px', color: 'var(--sov-muted)' }}>{lab.safetyFramework.name} • {lab.safetyFramework.lastUpdated}</div>
                </div>
                <Link
                  href={`/jurisdiction/${lab.jurisdictionSlug}`}
                  style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-purple)', border: '1px solid rgba(168,85,247,0.35)', borderRadius: '4px', padding: '3px 7px', textDecoration: 'none' }}
                >
                  HQ DOSSIER →
                </Link>
              </div>
              {(() => {
                const econ = getLabEcon(lab.slug);
                if (!econ) return null;
                const metrics = [
                  { k: 'ARR', v: formatUsdCompact(econ.latestArrUsd), c: 'var(--sov-emerald)' },
                  { k: 'Valuation', v: formatUsdCompact(econ.valuationUsd), c: 'var(--sov-sky)' },
                  { k: 'Compute Spend', v: formatUsdCompact(econ.latestComputeSpendUsd), c: 'var(--sov-amber)' },
                  { k: 'Staff', v: econ.staffCount ? econ.staffCount.toLocaleString() : null, c: 'var(--sov-text)' },
                  { k: 'Open Roles', v: econ.openRolesTotal ? econ.openRolesTotal.toLocaleString() : null, c: 'var(--sov-purple)' }
                ].filter((m) => m.v);
                if (metrics.length === 0) return null;
                return (
                  <div style={{ padding: '8px 10px', borderRadius: '7px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-muted)', fontWeight: 700 }}>
                      <span>LAB ECONOMICS &amp; HIRING</span>
                      <span>Epoch AI (CC-BY)</span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      {metrics.map((m) => (
                        <div key={m.k} style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '9px', color: 'var(--sov-muted)', textTransform: 'uppercase' }}>{m.k}</span>
                          <span style={{ fontSize: '12px', fontWeight: 800, color: m.c, fontFamily: 'var(--font-jetbrains-fallback)' }}>{m.v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <p style={{ fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.55 }}>
                {lab.externalEvaluations.summary}
              </p>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <EvidencePill ok={lab.systemCardDetails.published} label={lab.systemCardDetails.label} href={lab.systemCardDetails.evidenceUrl} />
                <EvidencePill ok={lab.whistleblowerStatus.publicPolicyPublished} warn={!lab.whistleblowerStatus.publicPolicyPublished && lab.whistleblowerStatus.shortLabel.includes('SB 53')} label={lab.whistleblowerStatus.shortLabel} href={lab.whistleblowerStatus.evidenceUrl} />
                <EvidencePill ok={lab.euCodeOfPractice.status === 'Full Signatory'} warn={lab.euCodeOfPractice.status === 'Safety Chapter Only'} label={`EU: ${lab.euCodeOfPractice.status}`} href={lab.euCodeOfPractice.evidenceUrl} />
                <EvidencePill ok={lab.transparency.computeDisclosed} label={lab.transparency.computeDisclosed ? 'Compute Disclosed' : 'Compute Undisclosed'} />
              </div>

              <div style={{ background: 'var(--sov-card-bg)', borderRadius: '6px', padding: '10px', border: '1px solid var(--sov-border)' }}>
                <div style={{ fontSize: '10px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, marginBottom: '6px' }}>
                  EVIDENCE &amp; COMMITMENT CHANGELOG
                </div>
                {lab.commitmentChangelog.map((c, idx) => (
                  <div key={idx} style={{ fontSize: '11.5px', color: 'var(--sov-text)', marginBottom: '4px', lineHeight: 1.45 }}>
                    <strong style={{ color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)' }}>{c.date}:</strong> {c.note}
                  </div>
                ))}
              </div>

              {lab.latestModels.length > 0 && (
                <div style={{ borderTop: '1px solid var(--sov-border)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ fontSize: '10px', color: 'var(--sov-sky)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                    RECENT EPOCH AI TRACKED MODELS ({lab.trackedModelsCount})
                  </div>
                  {lab.latestModels.map((m) => (
                    <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', gap: '8px' }}>
                      <a href={m.link || 'https://epoch.ai/data/ai-models'} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--sov-text)', textDecoration: 'none', fontWeight: 600 }}>
                        {m.model}
                      </a>
                      <span style={{ color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '10.5px', whiteSpace: 'nowrap' }}>
                        {m.publicationDate} • {formatFlop(m.trainingComputeFlop)} FLOP
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}

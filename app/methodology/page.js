import Link from 'next/link';
import { getObservatoryMetrics } from '@/lib/db';
import { getAdminAiAnalytics } from '@/lib/sovdashAiDb';
import { wilsonCI95 } from '@/lib/sovdashEval1000';
import { getCanonicalBenchmarkManifest } from '@/lib/observatoryMetricsManifest';
import ObservatorySubNav from '@/components/ObservatorySubNav';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Methodology, Codebook & Verification Protocol',
  description:
    'Transparent codebook documenting Sovereign AI Observatory taxonomy pillars, deterministic geocoding, adapted NATO Admiralty source grading, SHA-256 integrity hashing, held-out classifier benchmarks, and canonical AI audit metrics.',
  alternates: { canonical: '/methodology' }
};

const PILLARS = [
  {
    name: 'AI Governance & Policy',
    category: 'Political',
    scope:
      'Binding statutory frameworks (EU AI Act Reg. 2024/1689 & Digital Omnibus Reg. 2026/1744, South Korea AI Basic Act, California SB 53, NY RAISE Act Ch. 96/2026), national AI Safety/Security Institutes (UK AISI, US CAISI), bilateral treaties (Council of Europe CETS No. 225), GDPR/DSA algorithmic enforcement, and synthetic media rules.'
  },
  {
    name: 'Autonomous & Defense',
    category: 'Conflict',
    scope:
      'UN CCW Group of Governmental Experts (2027–2028 LAWS instrument mandate), UNGA First Committee resolutions (A/RES/79/62, A/RES/79/239, A/C.1/81/L.37), algorithmic battlefield targeting decision-support systems, autonomous UAV swarms, electronic warfare, and GNSS spoofing/jamming.'
  },
  {
    name: 'Cyber & Espionage',
    category: 'Surveillance / Disaster',
    scope:
      'State-attributed APT operations, critical infrastructure ransomware (energy, hospitals, water, telecoms), CISA/NCSC/CERT-In/ENISA exploitation advisories, zero-day vulnerabilities, and commercial mercenary spyware investigations.'
  },
  {
    name: 'Digital Rights & Surveillance',
    category: 'Surveillance / Humanitarian',
    scope:
      'Biometric mass surveillance, facial recognition deployments, ordered internet shutdowns, mandated encryption backdoors, client-side scanning proposals, and transnational digital repression.'
  },
  {
    name: 'Compute & Semiconductors',
    category: 'Economic / Disaster',
    scope:
      'Advanced semiconductor export controls, EUV lithography & foundry geopolitics (Hsinchu, Eindhoven), hyperscale AI cluster energy & sovereign cloud siting, subsea cable sabotage, and post-quantum cryptography transitions.'
  }
];

const ADMIRALTY_SOURCES = [
  { code: 'A', label: 'Primary Statutory / Institutional', examples: '.gov, .europa.eu, un.org, coe.int, cisa.gov, ncsc.gov.uk, nist.gov, sipri.org, imda.gov.sg' },
  { code: 'B', label: 'Journals, Preprints (Non-Refereed) & Specialist Observatories', examples: 'Nature MI, Science, npj Digital Medicine (peer-reviewed); arXiv preprints (non-refereed); Citizen Lab, Epoch AI, METR, HRW, EFF, Access Now' },
  { code: 'C', label: 'Established Tech & Security Journalism', examples: 'Wired, Rest of World, 404 Media, +972 Magazine, BleepingComputer, The Register, Krebs on Security, Ars Technica' },
  { code: 'D', label: 'Community / Custom Operator Feed', examples: 'User-submitted RSS/Atom endpoints awaiting multi-source corroboration' }
];

export default async function MethodologyPage() {
  const [metrics, prodAnalytics] = await Promise.all([
    getObservatoryMetrics().catch(() => ({ activeSignals: 0, archivedSignals: 0, totalRegulations: 0, totalDataCenters: 0, customSourcesCount: 0 })),
    getAdminAiAnalytics().catch(() => ({ totalTurns: 0, passRate: 100, avgCitationCoverage: 100, flaggedCount: 0 }))
  ]);

  const manifest = getCanonicalBenchmarkManifest();
  const bench = manifest.classifierBenchmark;
  const devSplit = bench?.splitMetrics?.dev;
  const heldOutSplit = bench?.splitMetrics?.heldOut;
  const sealed = manifest.sealedCorpusAudit;
  const prodTotal = Number(prodAnalytics.totalTurns || 0);
  const prodPassed = Math.max(0, prodTotal - Number(prodAnalytics.flaggedCount || 0));
  const prodPassRate = prodTotal > 0 ? Number(((prodPassed / prodTotal) * 100).toFixed(1)) : 100;
  const prodCI = prodTotal > 0 ? wilsonCI95(prodPassed, prodTotal) : { low: 0, high: 0 };

  return (
    <div className="editorial-page" style={{ minHeight: '100vh', background: 'var(--sov-bg)', color: 'var(--sov-text)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1020px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <ObservatorySubNav active="methodology" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <span style={{ color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // OPEN CODEBOOK &amp; RESEARCH PROTOCOL (AS OF {manifest.asOfDate})
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.5rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Methodology, Verification &amp; Epistemic Standards
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.65, maxWidth: '820px' }}>
            Sovereign Intelligence (<code>app.sovdash.com</code>) is designed as an auditable global observatory uniting statutory AI governance, frontier safety policy, autonomous weapons diplomacy, cyber operations, and compute sovereignty without fabricated telemetry or synthetic geolocation.
          </p>
        </header>

        {/* Live Empirical Telemetry Bar */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
          {[
            { label: 'Active Globe Signals', value: metrics.activeSignals, color: 'var(--sov-accent)' },
            { label: 'Archived Research Corpus', value: metrics.archivedSignals, color: 'var(--sov-purple)' },
            { label: 'Tracked AI Regulations', value: metrics.totalRegulations, color: 'var(--sov-emerald)' },
            { label: 'Compute Infrastructure Nodes', value: metrics.totalDataCenters, color: 'var(--sov-amber)' },
            { label: 'Active Custom Feeds', value: metrics.customSourcesCount, color: 'var(--sov-sky)' }
          ].map((stat) => (
            <div key={stat.label} style={{ background: 'var(--sov-card-bg)', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: '8px', padding: '14px 16px' }}>
              <div style={{ fontSize: '11px', color: 'var(--sov-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: stat.color, fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '4px' }}>
                {stat.value}
              </div>
            </div>
          ))}
        </section>

        {/* 1. Domain Classification Taxonomy */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>1. Five-Pillar Inclusion Gate &amp; Noise Exclusion</h2>
          <p style={{ fontSize: '13.5px', color: 'var(--sov-text)', lineHeight: 1.65 }}>
            Every ingested RSS/Atom item and GDELT record passes through a deterministic word-boundary domain gate before entering the observatory (classified with reference to the MIT AI Risk Repository taxonomy). Consumer product promos, sports/entertainment items, routine weather hazards lacking digital-infrastructure nexus, and theoretical optimization preprints without governance, security, or rights relevance are excluded.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            {PILLARS.map((p) => (
              <div key={p.name} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '8px', padding: '14px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-accent)' }}>{p.name}</div>
                <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)', margin: '3px 0 8px' }}>
                  MAP LAYER CATEGORY: {p.category.toUpperCase()}
                </div>
                <p style={{ fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.55 }}>{p.scope}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Position-Aware Geocoding & Visual Decluttering */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(16, 185, 129, 0.22)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>2. Explicit-Mention Geocoding Protocol &amp; Cartographic Decluttering</h2>
          <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px', color: 'var(--sov-text)', lineHeight: 1.6 }}>
            <li><strong>No Random or Publisher-HQ Pins:</strong> Reports lacking an explicit territorial jurisdiction, city, semiconductor/research hub, or national agency resolve as <em>Global / Non-Territorial</em> and remain in the reading wire without receiving synthetic globe coordinates.</li>
            <li><strong>Position-Aware Priority Matching:</strong> Leading headline datelines and earliest unambiguous headline mentions take precedence over secondary summary clauses, with publisher self-mentions stripped prior to resolution.</li>
            <li><strong>Canonical vs. Display Dispersion:</strong> Exact canonical coordinates are preserved in exported datasets (<code>canonicalLat</code>/<code>canonicalLon</code>). Visual map rendering applies tightened golden-angle display offsets (<code>0.06&deg;–0.16&deg;</code>, ~6.5–17 km) to separate co-located pins inside dense capitals while preventing offshore drift.</li>
          </ul>
        </section>

        {/* 3. Adapted NATO STANAG 2511 & Content Integrity */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(168, 85, 247, 0.22)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>3. Adapted NATO STANAG 2511 Reliability Grading &amp; SHA-256 Integrity Hashing</h2>
          <p style={{ fontSize: '13.5px', color: 'var(--sov-text)', lineHeight: 1.6 }}>
            Each dossier receives a two-character reliability/corroboration tag <strong>adapted from NATO STANAG 2511</strong> (Source Grade <code>A–D</code> + Evidence/Corroboration Tier <code>1–4</code>) alongside a deterministic <strong>SHA-256 content integrity digest</strong> and Internet Archive Wayback snapshot links. Note: Sovereign&apos;s adapted grading distinguishes source class cleanly and explicitly treats preprints (such as arXiv) as non-refereed until peer-reviewed publication; SHA-256 hashes verify content integrity rather than cryptographic origin signing.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {ADMIRALTY_SOURCES.map((row) => (
              <div key={row.code} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '10px 12px', background: 'var(--sov-card-bg)', borderRadius: '6px', border: '1px solid var(--sov-border)' }}>
                <span style={{ fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 800, color: 'var(--sov-accent)', minWidth: '24px' }}>{row.code}</span>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--sov-text)' }}>{row.label}</div>
                  <div style={{ fontSize: '12px', color: 'var(--sov-muted)', marginTop: '2px' }}>{row.examples}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Longitudinal Preservation & Known Corpus Limitations */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(250, 204, 21, 0.22)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>4. Longitudinal Preservation &amp; Known Corpus Limitations</h2>
          <p style={{ fontSize: '13.5px', color: 'var(--sov-text)', lineHeight: 1.65 }}>
            Active signals age off the 21-day tactical map into <code>lifecycle_state = &apos;archived&apos;</code> without deletion. Pinned treaty dossiers remain visible continuously.
          </p>
          <p style={{ fontSize: '13px', color: 'var(--sov-muted)', lineHeight: 1.65 }}>
            <strong>Epistemic Caveat:</strong> Current live wire feeds skew toward English-language disclosures, North American/European statutory filings, and anglophone civil-society monitors, alongside dedicated Global South feeds (CIPESA, Access Now, Advox, Derechos Digitales, Rest of World).
          </p>
        </section>

        {/* 5. Dev + Held-Out Benchmark (Strict 25km & 200km) */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>
              5. Reproducible Classifier &amp; Geocoder Benchmark ({devSplit?.totalItems || 200} Dev + {heldOutSplit?.totalItems || 24} Held-Out Q4 2026)
            </h2>
            <Link href="/whitepaper#sec-7" style={{ fontSize: '12px', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
              READ WHITEPAPER V2.1 ↗
            </Link>
          </div>
          {bench ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                {[
                  { label: 'Dev Precision / TNR', value: `${(devSplit.metrics.precision * 100).toFixed(1)}% / ${(devSplit.metrics.trueNegativeRate * 100).toFixed(1)}%`, hint: `${devSplit.totalItems} dev baseline items` },
                  { label: 'Held-Out Precision / TNR', value: `${(heldOutSplit.metrics.precision * 100).toFixed(1)}% / ${(heldOutSplit.metrics.trueNegativeRate * 100).toFixed(1)}%`, hint: `${heldOutSplit.totalItems} held-out near-misses` },
                  { label: 'Held-Out Recall / F1', value: `${(heldOutSplit.metrics.recall * 100).toFixed(1)}% / ${(heldOutSplit.metrics.f1 * 100).toFixed(1)}%`, hint: 'Un-gamed Q4 2026 generalization' },
                  { label: 'Geocoding (<=25km)', value: `${(bench.geocodingAccuracy25km * 100).toFixed(1)}%`, hint: 'Strict municipal city-radius' },
                  { label: 'Geocoding (<=200km)', value: `${(bench.geocodingAccuracy200km * 100).toFixed(1)}%`, hint: 'Regional / national corridor' },
                  { label: 'Zero-Fabrication', value: `${(bench.zeroFabricationRate * 100).toFixed(1)}%`, hint: 'Non-territorial kept lat=null' }
                ].map((stat) => (
                  <div key={stat.label} style={{ background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', borderRadius: '6px', padding: '10px 12px' }}>
                    <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>{stat.label}</div>
                    <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--sov-emerald)', fontFamily: 'var(--font-jetbrains-fallback)', marginTop: '2px' }}>{stat.value}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', marginTop: '2px' }}>{stat.hint}</div>
                  </div>
                ))}
              </div>
            </>
          ) : null}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
            <a
              href="/api/v1/export/dataset?format=datapackage"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '7px 12px', borderRadius: '6px', background: 'rgba(0, 240, 255, 0.14)', border: '1px solid rgba(0, 240, 255, 0.4)', color: 'var(--sov-accent)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              DATAPACKAGE.JSON (CC-BY-4.0) ↗
            </a>
            <a
              href="/api/v1/metrics"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '7px 12px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: 'var(--sov-emerald)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              CANONICAL METRICS JSON ↗
            </a>
          </div>
        </section>

        {/* 6. Ask SovDash AI Canonical Audit */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(56, 189, 248, 0.28)', borderRadius: '10px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>
              6. Ask SovDash AI Production &amp; Sealed-Corpus Audit ({prodTotal} Live + {sealed?.totalTests?.toLocaleString() || '1,044'} Sealed Cases)
            </h2>
            <Link href="/ai-report" style={{ fontSize: '12px', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}>
              OPEN LIVE AUDIT REPORT ↗
            </Link>
          </div>
          <p style={{ fontSize: '13.5px', color: 'var(--sov-text)', lineHeight: 1.65 }}>
            Live production turns currently achieve <strong>{prodPassRate}%</strong> ({prodPassed}/{prodTotal}, 95% Wilson CI [{prodCI.low}%–{prodCI.high}%]). Alongside field telemetry, Sovereign runs a canonical <strong>{(sealed?.totalTests || 0).toLocaleString()}-case sealed-corpus stratified audit</strong> achieving <strong>{sealed?.passRate}%</strong> overall pass rate (95% Wilson CI [{sealed?.passRateCI95?.low}%–{sealed?.passRateCI95?.high}%]), <strong>{sealed?.citationCoverageAvg}%</strong> citation coverage, <strong>{sealed?.abstentionAccuracy}%</strong> adversarial abstention ({sealed?.trapPassed}/{sealed?.trapTotal}), and <strong>{sealed?.leadRelevanceRate ?? '—'}%</strong> lead-answer topical relevance.
          </p>
        </section>
      </div>
    </div>
  );
}

import RegulatoryCompareClient from '@/components/RegulatoryCompareClient';
import { LexMachinaExplorer } from '@/components/LexMachina';
import ObservatorySubNav from '@/components/ObservatorySubNav';
import { REGULATORY_DIFF_PROFILES } from '@/lib/governanceIndex';

export const metadata = {
  title: 'Side-by-Side Global AI Regulation Diff Matrix',
  description:
    'Compare binding statutory status, compute thresholds, prohibited AI practices, pre-deployment safety testing, watermarking, whistleblower protections, and penalties across 16 major global AI jurisdictions.',
  alternates: { canonical: '/compare' }
};

export default function CompareRegulationsPage() {
  return (
    <div className="editorial-page" style={{ padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <ObservatorySubNav active="compare" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // COMPARATIVE STATUTORY DIFF MATRIX
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.45rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Cross-Jurisdictional AI Law &amp; Compliance Diff Matrix
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.6, maxWidth: '880px' }}>
            Side-by-side statutory comparison across 10 compliance and enforcement dimensions covering {REGULATORY_DIFF_PROFILES.length} anchor jurisdictions—built for policy researchers, general counsel, and international governance scholars. Toggle Editorial Light mode or export directly to Markdown/PDF.
          </p>
        </header>

        <RegulatoryCompareClient />

        <LexMachinaExplorer />
      </div>
    </div>
  );
}

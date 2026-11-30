import ObservatorySubNav from '@/components/ObservatorySubNav';
import TeamWorkspaceClient from '@/components/TeamWorkspaceClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Team Workspace, Team Document RAG & MCP API Hub',
  description:
    'Manage 5+ team seats, shared saved map views, 25-document Team Document RAG policy vault, 25,000 req/mo REST/GeoJSON & MCP Server quotas, scheduled executive digests, and verifiable citation audit packs.',
  alternates: { canonical: '/team' }
};

export default function TeamWorkspacePage() {
  return (
    <div className="editorial-page" style={{ minHeight: '100vh', background: 'var(--sov-bg)', color: 'var(--sov-text)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <ObservatorySubNav active="team" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ color: '#34d399', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // TEAM &amp; API COMMAND HUB
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.45rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Shared Team Workspace, Team Document RAG &amp; MCP Control Plane
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.6, maxWidth: '880px' }}>
            Coordinate multi-seat intelligence desks (5 seats included, +$25/extra seat), upload up to 25 internal PDFs or policy drafts for side-by-side RAG comparison, connect Claude or Cursor via Authenticated MCP, and export commercial-licensed executive digests and SHA-256 citation audit packs.
          </p>
        </header>

        <TeamWorkspaceClient />
      </div>
    </div>
  );
}

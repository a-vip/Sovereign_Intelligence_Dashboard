import EmbedCopyCard from '@/components/EmbedCopyCard';
import ObservatorySubNav from '@/components/ObservatorySubNav';
import DeveloperApiPlayground from '@/components/DeveloperApiPlayground';
import DeveloperEmbedStudio from '@/components/DeveloperEmbedStudio';
import { JURISDICTIONS } from '@/lib/jurisdictions';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Developer REST API, GeoJSON Feeds & Authenticated MCP Server',
  description:
    'Programmatic REST, RFC 7946 GeoJSON, and Authenticated Model Context Protocol (MCP) endpoints for AI safety signals, 60-jurisdiction SAGRI readiness scores, Epoch AI compute clusters, and institutional embeds.',
  alternates: { canonical: '/developers' }
};

const JURISDICTION_COUNT = JURISDICTIONS.length;

const ENDPOINTS = [
  {
    path: '/api/v1/signals?jurisdiction=eu&format=geojson&limit=10',
    title: 'GET /api/v1/signals',
    desc: 'Filter live & historical AI governance, cyber, and autonomous weapons signals by ?jurisdiction=, ?pillar=, ?minSeverity=, ?timespan=7d|21d|90d|all, ?limit=, and ?format=json|geojson.',
    curl: 'curl -s "https://app.sovdash.com/api/v1/signals?jurisdiction=eu&format=geojson&limit=10" | jq .',
    teamCurl: 'curl -s -H "Authorization: Bearer SOV-XXXX-XXXX-XXXX" "https://app.sovdash.com/api/v1/signals?timespan=all&limit=250"'
  },
  {
    path: '/api/mcp',
    title: 'POST /api/mcp (Authenticated MCP Server — JSON-RPC 2.0)',
    desc: 'Connect Sovereign live signals, 60+ jurisdiction profiles, Legal Diff matrices, and citation-locked RAG directly into Claude Desktop, Cursor, or internal AI agent workflows. Metered against the Team & API 25,000 req/mo pool.',
    curl: 'curl -s "https://app.sovdash.com/api/mcp" | jq .',
    teamCurl: 'curl -s -X POST "https://app.sovdash.com/api/mcp" -H "Authorization: Bearer SOV-XXXX-XXXX-XXXX" -H "Content-Type: application/json" -d \'{"jsonrpc":"2.0","id":1,"method":"tools/list"}\''
  },
  {
    path: '/api/v1/jurisdictions',
    title: 'GET /api/v1/jurisdictions',
    desc: `Returns all ${JURISDICTION_COUNT} sovereign AI jurisdiction profiles merged with live SAGRI readiness scores (0–100) and statutory diff parameters. Supports ?slug=eu.`,
    curl: 'curl -s "https://app.sovdash.com/api/v1/jurisdictions?slug=eu" | jq .',
    teamCurl: null
  },
  {
    path: '/api/v1/compute?format=geojson',
    title: 'GET /api/v1/compute',
    desc: 'Serves synced Epoch AI frontier megaclusters (MW, H100e, CapEx) and notable AI models alongside Compute–Governance Coverage metrics.',
    curl: 'curl -s "https://app.sovdash.com/api/v1/compute?format=geojson" | jq .',
    teamCurl: null
  },
  {
    path: '/api/v1/export/dataset?format=datapackage',
    title: 'GET /api/v1/export/dataset',
    desc: 'CC-BY-4.0 open archival export for academic replication and Zenodo DOI snapshots. Supports ?format=jsonl, ?format=csv, and ?format=datapackage.',
    curl: 'curl -s "https://app.sovdash.com/api/v1/export/dataset?format=datapackage" | jq .',
    teamCurl: null
  }
];

const MCP_SNIPPET = `{
  "mcpServers": {
    "sovereign": {
      "url": "https://app.sovdash.com/api/mcp",
      "headers": {
        "Authorization": "Bearer SOV-YOUR-TEAM-API-KEY"
      }
    }
  }
}`;

export default function DevelopersPage() {
  return (
    <div className="editorial-page" style={{ minHeight: '100vh', background: 'var(--sov-bg)', color: 'var(--sov-text)', padding: '32px 20px 64px' }}>
      <div style={{ maxWidth: '1160px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <ObservatorySubNav active="developers" />

        <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontSize: '11px', letterSpacing: '0.16em', fontWeight: 700 }}>
            SOVEREIGN OBSERVATORY // VERSIONED DATA API &amp; MCP SERVER (v1.1)
          </span>
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.4rem)', fontWeight: 800, color: 'var(--sov-text)', lineHeight: 1.2 }}>
            Developer REST / GeoJSON API, MCP Agent Server &amp; Embeds
          </h1>
          <p style={{ color: 'var(--sov-muted)', fontSize: '15px', lineHeight: 1.6, maxWidth: '860px' }}>
            Query real-time AI governance signals enriched with NATO Admiralty reliability grades, MIT AI Risk categories, and SHA-256 provenance hashes, connect AI agents directly over Authenticated MCP, or embed live jurisdiction scorecards.
          </p>
        </header>

        {/* 3-Tier API Access Comparison */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-sky)', fontWeight: 700 }}>EXPLORER &amp; PRO SOLO</div>
            <div style={{ fontSize: '19px', fontWeight: 800, color: 'var(--sov-text)' }}>Open Preview · Manual Exports</div>
            <ul style={{ paddingLeft: '18px', fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.6 }}>
              <li>Public preview capped at <strong>15 records/call</strong> &amp; 21d window</li>
              <li><strong>Pro Analyst ($29/mo)</strong> unlocks manual CSV/JSON exports inside the dashboard</li>
              <li>Complete {JURISDICTION_COUNT}-jurisdiction embed widgets</li>
            </ul>
          </div>

          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(52, 211, 153, 0.5)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#34d399', fontWeight: 800 }}>TEAM &amp; API · $129/MO ($103/MO ANNUAL)</div>
            <div style={{ fontSize: '19px', fontWeight: 800, color: 'var(--sov-text)' }}>25,000 req/mo + MCP Server</div>
            <ul style={{ paddingLeft: '18px', fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.6 }}>
              <li>Metered <strong>25,000 API &amp; MCP requests/month</strong> (up to 250 records/call)</li>
              <li>Full historical signal archive (<code>timespan=all</code>) + GeoJSON feeds</li>
              <li><strong>Authenticated MCP Server</strong> (Claude, Cursor &amp; agent tools)</li>
              <li>5 team seats + Slack/Teams/Zapier webhooks + Team Document RAG (25 PDFs)</li>
            </ul>
            <div style={{ marginTop: '4px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <a
                href="https://sovdash.com/pricing.html#team"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-block', padding: '7px 14px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.18)', border: '1px solid rgba(52, 211, 153, 0.5)', color: '#34d399', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                GET TEAM &amp; API KEY ↗
              </a>
              <a
                href="/team?tab=api-mcp"
                style={{ display: 'inline-block', padding: '7px 12px', borderRadius: '6px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                TEAM HUB
              </a>
            </div>
          </div>

          <div style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(192, 132, 252, 0.45)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#c084fc', fontWeight: 800 }}>ENTERPRISE CUSTOM</div>
            <div style={{ fontSize: '19px', fontWeight: 800, color: 'var(--sov-text)' }}>Unlimited Internal APIs &amp; VPC</div>
            <ul style={{ paddingLeft: '18px', fontSize: '12.5px', color: 'var(--sov-text)', lineHeight: 1.6 }}>
              <li>Unlimited internal APIs &amp; automated ERP / SQL connectors</li>
              <li>Private RAG over internal databases &amp; proprietary corpora</li>
              <li>Dedicated VPC cloud or air-gapped on-premise deployment</li>
            </ul>
            <div style={{ marginTop: '4px' }}>
              <a
                href="https://sovdash.com/enterprise.html"
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: 'inline-block', padding: '7px 14px', borderRadius: '6px', background: 'rgba(192, 132, 252, 0.14)', border: '1px solid rgba(192, 132, 252, 0.45)', color: '#c084fc', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
              >
                CONFIGURE ENTERPRISE BUILD ↗
              </a>
            </div>
          </div>
        </section>

        {/* Authenticated MCP Server Quickstart */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid rgba(52, 211, 153, 0.4)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#34d399', fontWeight: 800 }}>MODEL CONTEXT PROTOCOL // AI AGENT READY</div>
              <h2 style={{ margin: '4px 0 0', fontSize: '18px', fontWeight: 800 }}>Connect Sovereign to Claude Desktop, Cursor &amp; Internal AI Agents</h2>
            </div>
            <a
              href="/api/mcp"
              target="_blank"
              rel="noopener noreferrer"
              style={{ padding: '6px 12px', borderRadius: '6px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(52, 211, 153, 0.45)', color: '#34d399', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
            >
              INSPECT MCP MANIFEST ↗
            </a>
          </div>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--sov-muted)', lineHeight: 1.55 }}>
            Add Sovereign&apos;s Streamable HTTP MCP endpoint to your agent config using your Team &amp; API license key. Available tools: <code>search_live_signals</code>, <code>get_jurisdiction_profile</code>, <code>compare_legal_diff</code>, and <code>ask_sovdash_rag</code>.
          </p>
          <pre style={{ margin: 0, padding: '14px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)', color: 'var(--sov-text)', fontSize: '12px', fontFamily: 'var(--font-jetbrains-fallback)', overflowX: 'auto' }}>
            {MCP_SNIPPET}
          </pre>
        </section>

        {/* Interactive API Playground */}
        <DeveloperApiPlayground />

        {/* Endpoints */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>v1 REST, GeoJSON &amp; MCP Endpoints Reference</h2>
          {ENDPOINTS.map((ep) => (
            <div key={ep.title} style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '10px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ fontSize: '14.5px', fontWeight: 700, fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-accent)' }}>{ep.title}</span>
                <a
                  href={ep.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ padding: '5px 10px', borderRadius: '5px', background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: 'var(--sov-emerald)', fontSize: '11px', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700, textDecoration: 'none' }}
                >
                  TEST LIVE JSON ↗
                </a>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--sov-muted)', lineHeight: 1.5 }}>{ep.desc}</p>
              <pre style={{ margin: 0, padding: '10px 12px', borderRadius: '6px', background: 'var(--sov-card-bg)', color: 'var(--sov-text)', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', overflowX: 'auto' }}>
                {ep.curl}
              </pre>
              {ep.teamCurl && (
                <pre style={{ margin: 0, padding: '10px 12px', borderRadius: '6px', background: 'var(--sov-card-bg)', color: '#34d399', fontSize: '11.5px', fontFamily: 'var(--font-jetbrains-fallback)', overflowX: 'auto' }}>
                  {ep.teamCurl}
                </pre>
              )}
            </div>
          ))}
        </section>

        {/* Interactive Self-Serve Embed Studio */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)' }}>Embeddable Institutional Widgets</h2>
            <p style={{ fontSize: '13.5px', color: 'var(--sov-muted)', marginTop: '4px' }}>
              All <code>/embed/*</code> routes permit cross-origin framing (<code>Content-Security-Policy: frame-ancestors *</code>) and support <code>?theme=light</code> or <code>?theme=dark</code> for Substack, newsrooms, think-tank briefings, and whitepaper companions.
            </p>
          </div>

          <DeveloperEmbedStudio />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <iframe
                src="/embed/jurisdiction/eu?theme=light"
                width="100%"
                height="280"
                style={{ border: '1px solid var(--sov-border)', borderRadius: '10px', background: '#ffffff' }}
                title="EU Jurisdiction Widget Preview"
              />
              <EmbedCopyCard embedPath="/embed/jurisdiction/eu" title="Jurisdiction Scorecard Widget (EU Example)" height={280} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <iframe
                src="/embed/readiness?limit=5&theme=light"
                width="100%"
                height="340"
                style={{ border: '1px solid var(--sov-border)', borderRadius: '10px', background: '#ffffff' }}
                title="SAGRI Readiness Leaderboard Preview"
              />
              <EmbedCopyCard embedPath="/embed/readiness?limit=5" title="SAGRI Global Readiness Leaderboard Widget" height={340} />
            </div>
          </div>
        </section>

        {/* Data Licenses & Upstream Reuse Terms */}
        <section style={{ background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--sov-text)', margin: 0 }}>Upstream Data Licenses &amp; Commercial Redistribution Terms</h2>
            <p style={{ fontSize: '13px', color: 'var(--sov-muted)', marginTop: '4px', lineHeight: 1.55 }}>
              Before redistributing exports or API streams in downstream institutional workflows, Sovereign enforces strict upstream license compliance across all ingested datasets:
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px', fontSize: '12px' }}>
            {[
              { name: 'Sovereign Annotations, SAGRI & Benchmarks', license: 'CC-BY-4.0 Open License', note: 'Permits academic & commercial reuse with attribution to Sovereign Observatory.' },
              { name: 'Epoch AI Data Centers & Notable Models', license: 'CC-BY-4.0 (Epoch AI)', note: 'Required attribution: Epoch AI (2026); ~44% global compute coverage caveat applies.' },
              { name: 'PeeringDB Interconnection Facilities', license: 'PeeringDB Data License / ToS', note: 'Facility names & coordinates queried as metadata; commercial API consumers obtain PeeringDB enterprise permission where applicable.' },
              { name: 'OONI & IODA Censorship Probes', license: 'OONI Data License (CC0 / CC-BY)', note: 'Open public measurement telemetry attributed to Open Observatory of Network Interference.' },
              { name: 'Statutory Laws & Primary Case Decisions', license: 'Public Domain / Official Portals', note: 'EUR-Lex, US Federal Register, LegInfo CA, and Supreme Court dockets linked directly.' },
              { name: 'News & Specialist Journalism Feeds', license: 'Headline + Fair-Dealing Abstract Only', note: 'Full articles are never scraped or resold; API serves metadata, Admiralty grade, and outbound canonical publisher URLs.' }
            ].map((item) => (
              <div key={item.name} style={{ padding: '11px 13px', borderRadius: '8px', background: 'var(--sov-card-bg)', border: '1px solid var(--sov-border)' }}>
                <div style={{ fontWeight: 700, color: 'var(--sov-text)' }}>{item.name}</div>
                <div style={{ fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: 'var(--sov-emerald)', fontWeight: 700, margin: '3px 0' }}>{item.license}</div>
                <div style={{ color: 'var(--sov-muted)', lineHeight: 1.45 }}>{item.note}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

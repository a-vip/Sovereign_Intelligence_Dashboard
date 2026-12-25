import { NextResponse } from 'next/server';
import { resolveApiAccess } from '@/lib/apiAuth';
import { getEvents, getFrontierClusters, getAiRegulations } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { JURISDICTIONS, getJurisdictionBySlug, eventMatchesJurisdiction } from '@/lib/jurisdictions';
import {
  computeSagriScores,
  buildLiveMetricsBySlug,
  DEFAULT_SAGRI_WEIGHTS,
  REGULATORY_DIFF_PROFILES,
  DIFF_DIMENSIONS
} from '@/lib/governanceIndex';
import { computeAdmiraltyGrade, computeContentHash, normalizeSignalId } from '@/lib/provenance';
import { runSovDashAiTurn } from '@/lib/sovdashAiEngine';
import { getMonthlyUsage, incrementMonthlyUsage, searchPrivateWorkspaceDocs } from '@/lib/teamWorkspaceDb';
import { callLexMachinaTool } from '@/lib/lexMachinaClient';
import { filterAiCaseLaw, getLiveAiCaseLaw } from '@/lib/aiCaseLaw';

export const dynamic = 'force-dynamic';

const MCP_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, Mcp-Session-Id'
};

const MCP_TOOLS = [
  {
    name: 'search_live_signals',
    description:
      'Search Sovereign Observatory live verified geopolitical, AI regulation, and frontier compute OSINT signals with NATO Admiralty grades and SHA-256 provenance.',
    inputSchema: {
      type: 'object',
      properties: {
        jurisdiction: { type: 'string', description: 'Optional jurisdiction slug or name (e.g. "eu", "us-ca", "kr", "gb").' },
        query: { type: 'string', description: 'Optional keyword filter (e.g. "GPAI", "compute", "export controls").' },
        minSeverity: { type: 'integer', minimum: 1, maximum: 5, default: 2 },
        timespan: { type: 'string', enum: ['7d', '21d', '90d', 'all'], default: '90d' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 12 }
      }
    }
  },
  {
    name: 'get_jurisdiction_profile',
    description:
      'Retrieve the complete sovereign AI governance profile, SAGRI readiness score, primary statutes, and regulatory diff summary for any of 60+ tracked jurisdictions.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: { type: 'string', description: 'Jurisdiction slug (e.g. "eu", "us", "us-ca", "gb", "kr", "jp", "sg", "cn", "in", "br").' }
      },
      required: ['slug']
    }
  },
  {
    name: 'compare_legal_diff',
    description:
      'Compare 2 to 4 jurisdictions side-by-side across Sovereign Observatory statutory compliance dimensions (compute thresholds, red-teaming, watermarking, incident reporting, penalties).',
    inputSchema: {
      type: 'object',
      properties: {
        slugs: {
          type: 'array',
          items: { type: 'string' },
          minItems: 2,
          maxItems: 4,
          description: 'Array of jurisdiction slugs, e.g. ["eu", "us-ca", "kr", "gb"].'
        }
      },
      required: ['slugs']
    }
  },
  {
    name: 'ask_sovdash_rag',
    description:
      'Run a citation-verified Ask SovDash AI RAG synthesis across Sovereign Observatory statutes, live OSINT signals, compute clusters, and optional Team Document RAG workspace docs.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Research or compliance question (3 to 1500 chars).' },
        includePrivateDocs: { type: 'boolean', default: true }
      },
      required: ['prompt']
    }
  },
  {
    name: 'lex_get_provision',
    description:
      '[Federated: Lex Machina MCP] Verbatim primary text of an article across 110 planetary AI/data-center/cyber/privacy/IHL instruments with SHA-256 provenance and concordance resolution (e.g. instrument_path "eu/ai-act", provision "articles/article-050.md").',
    inputSchema: {
      type: 'object',
      properties: {
        instrument_path: { type: 'string', description: 'e.g. eu/ai-act, eu/gdpr, national/kr/ai-basic-act, coe/ai-convention' },
        provision: { type: 'string', description: 'e.g. articles/article-050.md' },
        as_of: { type: 'string', description: 'Optional ISO date or legislative stage' }
      },
      required: ['instrument_path', 'provision']
    }
  },
  {
    name: 'lex_check_applicability',
    description:
      '[Federated: Lex Machina MCP] Bitemporal enforceability check â€” is a provision legally in force on a date (accounts for Digital Omnibus 2026/1744, EO 14110 revocation, legacy grace periods)?',
    inputSchema: {
      type: 'object',
      properties: {
        instrument_path: { type: 'string' },
        provision: { type: 'string' },
        as_of_date: { type: 'string', description: 'YYYY-MM-DD' },
        placed_on_market_date: { type: 'string', description: 'YYYY-MM-DD (optional)' }
      },
      required: ['instrument_path']
    }
  },
  {
    name: 'lex_verify_citations',
    description:
      '[Federated: Lex Machina MCP] Deterministic ABA Formal Opinion 512 citation verifier: checks statutory references and verbatim quotes in a draft against primary law and flags revoked/pending instruments.',
    inputSchema: {
      type: 'object',
      properties: {
        draft_text: { type: 'string', description: 'Draft memo/answer text (max 12,000 chars)' },
        as_of_date: { type: 'string' }
      },
      required: ['draft_text']
    }
  },
  {
    name: 'lex_search_corpus',
    description: '[Federated: Lex Machina MCP] BM25 search across all 110 global AI, data-center/energy, privacy, cyber, CCW/TPNW/IHL treaties and 30 landmark court cases (CJEU/ECHR/ICJ/UK/DE/US).',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        jurisdiction: { type: 'string' },
        country: { type: 'string', description: 'Optional country name or ISO slug (e.g. in, vn, us-ca, za, br, eu)' },
        domain: { type: 'string', description: 'Optional domain: ai, privacy, cyber, ihl, caselaw' }
      },
      required: ['query']
    }
  },
  {
    name: 'lex_get_jurisdiction_brief',
    description: '[Federated: Lex Machina MCP] Complete legal dossier for ANY country or SovDash slug (national AI/privacy/cyber laws, bitemporal enforceability, CCW/TPNW/IHL treaties, and landmark cases).',
    inputSchema: {
      type: 'object',
      properties: {
        country_or_slug: { type: 'string', description: 'Country name or SovDash slug (e.g. "in", "India", "vn", "za", "ae", "us-ca", "eu", "un")' },
        include_multilateral: { type: 'boolean', default: true },
        include_caselaw: { type: 'boolean', default: true },
        as_of_date: { type: 'string' }
      },
      required: ['country_or_slug']
    }
  },
  {
    name: 'lex_diff_provisions',
    description: '[Federated: Lex Machina MCP] Concordance-aware legislative redline between two drafting stages of a provision.',
    inputSchema: {
      type: 'object',
      properties: {
        instrument_path: { type: 'string' },
        provision: { type: 'string' },
        stage_a: { type: 'string' },
        stage_b: { type: 'string' }
      },
      required: ['instrument_path', 'provision', 'stage_a', 'stage_b']
    }
  },
  {
    name: 'lex_fact_check_legal_claim',
    description: '[Federated: Lex Machina MCP] Fact-check an AI, privacy, cybersecurity, or data-center legal claim against ABA Opinion 512 verification and the 20-entry primary-source fact-check ledger.',
    inputSchema: {
      type: 'object',
      properties: {
        claim: { type: 'string', description: 'Claim or legal assertion to verify (max 1,200 chars)' },
        as_of_date: { type: 'string' }
      },
      required: ['claim']
    }
  },
  {
    name: 'lex_analyze_ai_case',
    description: '[Federated: Lex Machina MCP] Analyze ongoing or new AI litigation scenarios (companions, radicalisation/s.230, cyber, data centers/FERC/xAI, privacy/scraping, copyright, hallucinations, healthcare/hiring, IHL) returning cases, primary excerpts, statutes & fact checks.',
    inputSchema: {
      type: 'object',
      properties: {
        issue_or_scenario: { type: 'string', description: 'Fact pattern or AI dispute scenario (max 1,200 chars)' },
        topic: { type: 'string' },
        jurisdiction: { type: 'string' }
      },
      required: ['issue_or_scenario']
    }
  },
  {
    name: 'lex_get_policy_tracker_status',
    description: '[Federated: Lex Machina MCP] Query the autonomously reconciled Global AI Policy Tracker registry (673 verified regulations across 106 countries: in_effect, passed, policy, proposed, revoked_or_lapsed).',
    inputSchema: {
      type: 'object',
      properties: {
        country: { type: 'string', description: 'Optional country name or ISO code (e.g. "Indonesia", "United States", "Brazil", "id")' },
        status: { type: 'string', enum: ['in_effect', 'passed', 'policy', 'proposed', 'revoked_or_lapsed'], description: 'Optional lifecycle status filter' },
        query: { type: 'string', description: 'Optional keyword search (e.g. "AI Act", "14110", "2338")' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 }
      }
    }
  },
  {
    name: 'lex_compare_jurisdictions',
    description: '[Federated: Lex Machina MCP] Side-by-side comparative AI law matrix across 2 to 6 countries/slugs (e.g. ["eu", "us-ca", "us-ny", "kr", "vn", "it"]) with primary statutes, penalties, policy tracker counts, landmark cases, and optional topic highlights.',
    inputSchema: {
      type: 'object',
      properties: {
        jurisdictions: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 6, description: '2 to 6 country names or ISO slugs.' },
        topic: { type: 'string', description: 'Optional topic: frontier_compute, copyright, deepfakes, data_centers, companions, ihl' },
        as_of_date: { type: 'string' }
      },
      required: ['jurisdictions']
    }
  },
  {
    name: 'regwatch_recent_changes',
    description:
      '[Federated: SovDash RegWatch] Recent detected changes on tracked official AI/cyber policy, guidance and sanctions pages (Git-verified diffs).',
    inputSchema: {
      type: 'object',
      properties: {
        jurisdiction: { type: 'string', description: 'Optional jurisdiction code, e.g. eu, us, gb, cn, intl' },
        days: { type: 'integer', minimum: 1, maximum: 90, default: 14 },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 }
      }
    }
  },
  {
    name: 'search_ai_caselaw',
    description:
      'Search landmark global AI litigation & court precedents (Copyright & Training, Biometrics & Privacy, Algorithmic Bias & Welfare, Safety/Hallucination Tort, Labor/Gig AI) with dockets, holdings, and verified court URLs.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keyword query across case name, court, docket, or legal holding.' },
        domain: { type: 'string', description: 'Optional legal domain filter.' },
        region: { type: 'string', description: 'Optional region filter (Global South, North America, Europe & UK, Asia-Pacific, Africa & MENA, Latin America, International / Multilateral).' },
        tier: { type: 'string', description: 'Optional court tier filter (Apex / Constitutional, High Court / Appellate, Trial / Regulatory / Tribunal).' }
      }
    }
  }
];

const REGWATCH_LATEST_URL =
  process.env.REGWATCH_LATEST_URL ||
  'https://raw.githubusercontent.com/a-vip/sovdash-regwatch/main/data/changes-latest.json';

async function fetchRegwatchChanges(args = {}) {
  const days = Math.min(90, Math.max(1, parseInt(args.days, 10) || 14));
  const limit = Math.min(50, Math.max(1, parseInt(args.limit, 10) || 20));
  const jur = String(args.jurisdiction || '').trim().toLowerCase();
  const res = await fetch(REGWATCH_LATEST_URL, { next: { revalidate: 900 } });
  if (!res.ok) throw new Error(`RegWatch dataset unavailable (HTTP ${res.status}).`);
  const json = await res.json();
  const cutoff = Date.now() - days * 86400000;
  const changes = (json.changes || [])
    .filter((c) => !jur || String(c.jurisdiction || '').toLowerCase() === jur)
    .filter((c) => Date.parse(c.detected_at || 0) >= cutoff)
    .slice(0, limit);
  return {
    federatedFrom: 'sovdash-regwatch',
    generatedAt: json.generated_at,
    sourcesTracked: json.sources_tracked,
    count: changes.length,
    changes
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: MCP_CORS });
}

export async function GET() {
  return NextResponse.json(
    {
      name: 'sovereign-observatory-mcp',
      version: '1.5.0',
      protocolVersion: '2025-03-26',
      transport: 'streamable-http-jsonrpc',
      endpoint: 'https://app.sovdash.com/api/mcp',
      tierRequired: 'Team & API ($129/mo â€” 25,000 metered requests/mo) or Enterprise Custom',
      authHeader: 'Authorization: Bearer SOV-XXXX-XXXX-XXXX',
      tools: MCP_TOOLS,
      claudeDesktopConfigExample: {
        mcpServers: {
          sovereign: {
            url: 'https://app.sovdash.com/api/mcp',
            headers: {
              Authorization: 'Bearer SOV-YOUR-TEAM-API-KEY'
            }
          }
        }
      }
    },
    { status: 200, headers: MCP_CORS }
  );
}

function rpcOk(id, result, headers = {}) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, result },
    { status: 200, headers: { ...MCP_CORS, ...headers } }
  );
}

function rpcError(id, code, message, status = 200, data = undefined, headers = {}) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } },
    { status, headers: { ...MCP_CORS, ...headers } }
  );
}

export async function POST(request) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, 'Parse error: expected JSON-RPC 2.0 body.', 400);
  }

  const { id = null, method = '', params = {} } = body || {};

  // Allow lightweight discovery methods without burning quota, enforce Bearer auth for tools/call
  const isToolCall = method === 'tools/call';
  const access = await resolveApiAccess(request, { metric: 'mcpRequests', countRequest: isToolCall });

  if (!access.mcpEnabled) {
    return rpcError(
      id,
      -32001,
      'Authenticated MCP Server access requires a Team & API ($129/mo) or Enterprise license key passed via Authorization: Bearer SOV-XXXX-XXXX-XXXX.',
      401,
      { tier: access.tier, upgradeUrl: 'https://sovdash.com/pricing.html#team' },
      access.responseHeaders
    );
  }

  if (access.rateLimited) {
    return rpcError(
      id,
      -32029,
      `Monthly API/MCP quota reached (${access.quota.used}/${access.quota.limit} requests). Resets ${access.quota.resetDate}.`,
      429,
      { quota: access.quota },
      access.responseHeaders
    );
  }

  if (method === 'initialize') {
    return rpcOk(
      id,
      {
        protocolVersion: '2025-03-26',
        capabilities: { tools: { listChanged: false } },
        serverInfo: {
          name: 'sovereign-observatory-mcp',
          version: '1.5.0',
          tier: access.tier,
          quota: access.quota
        }
      },
      access.responseHeaders
    );
  }

  if (method === 'notifications/initialized' || method === 'ping') {
    return rpcOk(id, { ok: true, tier: access.tier, quota: access.quota }, access.responseHeaders);
  }

  if (method === 'tools/list') {
    return rpcOk(id, { tools: MCP_TOOLS }, access.responseHeaders);
  }

  if (method !== 'tools/call') {
    return rpcError(id, -32601, `Method not found: ${method}`, 400, null, access.responseHeaders);
  }

  const toolName = String(params?.name || '').trim();
  const args = params?.arguments || {};

  try {
    if (toolName === 'search_live_signals') {
      const jurisdictionParam = String(args.jurisdiction || '').trim();
      const queryParam = String(args.query || '').trim().toLowerCase();
      const minSeverity = Math.min(Math.max(Number(args.minSeverity) || 2, 1), 5);
      const timespan = ['7d', '21d', '90d', 'all'].includes(args.timespan) ? args.timespan : '90d';
      const limit = Math.min(Math.max(Number(args.limit) || 12, 1), 50);

      const [dbEvents, curated] = await Promise.all([
        getEvents(timespan).catch(() => []),
        Promise.resolve(getStopKillerRobotsSignals() || [])
      ]);

      const seen = new Set();
      const pool = [];
      for (const ev of [...curated, ...dbEvents]) {
        const cid = normalizeSignalId(ev?.id);
        if (!cid || seen.has(cid)) continue;
        seen.add(cid);
        pool.push({ ...ev, cleanId: cid });
      }

      const jObj = jurisdictionParam ? getJurisdictionBySlug(jurisdictionParam) : null;
      const matched = pool
        .filter((ev) => {
          if ((Number(ev.severity) || 2) < minSeverity) return false;
          const hay = `${ev.title || ''} ${ev.location || ''} ${ev.details?.summary || ''}`.toLowerCase();
          if (jurisdictionParam) {
            if (jObj ? !eventMatchesJurisdiction(ev, jObj) : !hay.includes(jurisdictionParam.toLowerCase())) return false;
          }
          if (queryParam && !hay.includes(queryParam)) return false;
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.original_post_time || b.timestamp || 0).getTime() -
            new Date(a.original_post_time || a.timestamp || 0).getTime()
        )
        .slice(0, limit)
        .map((ev) => ({
          id: ev.cleanId,
          title: ev.title,
          severity: Number(ev.severity) || 2,
          location: ev.location || 'Global',
          timestamp: ev.original_post_time || ev.timestamp || null,
          source: ev.details?.source || ev.source || 'Sovereign OSINT',
          admiraltyGrade: computeAdmiraltyGrade(ev).grade,
          sha256: computeContentHash(ev),
          permalink: `https://app.sovdash.com/signal/${encodeURIComponent(ev.cleanId)}`,
          url: ev.url || null,
          summary: ev.details?.summary || ''
        }));

      const payload = { matchedCount: matched.length, timespan, signals: matched, quota: access.quota };
      return rpcOk(
        id,
        {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload
        },
        access.responseHeaders
      );
    }

    if (toolName === 'get_jurisdiction_profile') {
      const slug = String(args.slug || '').trim().toLowerCase();
      const target = getJurisdictionBySlug(slug);
      if (!target) {
        return rpcError(
          id,
          -32602,
          `Unknown jurisdiction slug "${slug}". Try one of: ${JURISDICTIONS.slice(0, 12).map((j) => j.slug).join(', ')}.`,
          200,
          null,
          access.responseHeaders
        );
      }

      const [events, clusters, regulations] = await Promise.all([
        getEvents('90d').catch(() => []),
        getFrontierClusters(200).catch(() => []),
        getAiRegulations().catch(() => [])
      ]);
      const liveMetrics = buildLiveMetricsBySlug({ events, clusters, regulations });
      const sagri = computeSagriScores(DEFAULT_SAGRI_WEIGHTS, liveMetrics).find((s) => s.slug === target.slug) || null;
      const diff = REGULATORY_DIFF_PROFILES.find((d) => d.slug === target.slug) || null;
      const payload = {
        jurisdiction: target,
        sagri,
        regulatoryDiff: diff,
        dossierUrl: `https://app.sovdash.com/jurisdiction/${target.slug}`,
        quota: access.quota
      };

      return rpcOk(
        id,
        {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload
        },
        access.responseHeaders
      );
    }

    if (toolName === 'compare_legal_diff') {
      const slugs = Array.isArray(args.slugs) ? args.slugs.map((s) => String(s).trim().toLowerCase()).slice(0, 4) : ['eu', 'us-ca'];
      const profiles = slugs.map((s) => REGULATORY_DIFF_PROFILES.find((p) => p.slug === s)).filter(Boolean);
      if (profiles.length < 2) {
        return rpcError(
          id,
          -32602,
          `Need at least 2 valid comparison slugs. Available: ${REGULATORY_DIFF_PROFILES.map((p) => p.slug).join(', ')}.`,
          200,
          null,
          access.responseHeaders
        );
      }

      const matrix = DIFF_DIMENSIONS.map((dim) => ({
        dimension: dim.label,
        values: Object.fromEntries(profiles.map((p) => [p.slug, p[dim.key] || '']))
      }));
      const payload = {
        jurisdictions: profiles.map((p) => ({ slug: p.slug, name: p.name, iso: p.iso, postureTag: p.postureTag })),
        matrix,
        compareUrl: 'https://app.sovdash.com/compare',
        quota: access.quota
      };

      return rpcOk(
        id,
        {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
          structuredContent: payload
        },
        access.responseHeaders
      );
    }

    if (toolName === 'ask_sovdash_rag') {
      const prompt = String(args.prompt || '').trim();
      if (prompt.length < 3 || prompt.length > 1500) {
        return rpcError(id, -32602, 'prompt must be between 3 and 1500 characters.', 200, null, access.responseHeaders);
      }

      const ownerKey = access.ownerKey || `user:${access.email || 'mcp'}`;
      const usage = await getMonthlyUsage(ownerKey);
      const aiLimit = access.spec.aiQueriesPerMonth;
      if (access.tier !== 'enterprise' && (usage.aiQueries || 0) >= aiLimit) {
        return rpcError(
          id,
          -32029,
          `Monthly pooled AI RAG query quota reached (${usage.aiQueries}/${aiLimit}).`,
          429,
          { aiQueriesUsed: usage.aiQueries, aiQueriesLimit: aiLimit },
          access.responseHeaders
        );
      }

      let privateDocChunks = [];
      if (args.includePrivateDocs !== false && access.workspaceId) {
        privateDocChunks = await searchPrivateWorkspaceDocs(access.workspaceId, prompt, 4).catch(() => []);
      }

      const turn = await runSovDashAiTurn({
        prompt,
        user: { email: access.email || 'mcp-agent@sovdash.com', role: 'analyst' },
        privateDocChunks,
        persist: false
      });

      const nextUsage = await incrementMonthlyUsage(ownerKey, 'aiQueries', 1);
      const payload = {
        answer: turn.answer,
        hallucinationGrade: turn.hallucinationGrade,
        citations: turn.citations,
        latencyMs: turn.latencyMs,
        aiQuota: {
          used: nextUsage.aiQueries,
          limit: access.tier === 'enterprise' ? null : aiLimit,
          resetDate: nextUsage.resetDate
        }
      };

      return rpcOk(
        id,
        {
          content: [{ type: 'text', text: `${turn.answer}\n\nCitations:\n${(turn.citations || []).map((c) => `[${c.tag}] ${c.title} â€” ${c.permalink || c.url}`).join('\n')}` }],
          structuredContent: payload
        },
        access.responseHeaders
      );
    }

    // ---- Federated tools: Lex Machina MCP (primary law) + SovDash RegWatch (policy diffs) ----
    const lexMap = {
      lex_get_provision: 'get_provision',
      lex_check_applicability: 'check_applicability',
      lex_verify_citations: 'verify_citations',
      lex_search_corpus: 'search_corpus',
      lex_diff_provisions: 'diff_provisions',
      lex_get_jurisdiction_brief: 'get_jurisdiction_brief',
      lex_fact_check_legal_claim: 'fact_check_legal_claim',
      lex_analyze_ai_case: 'analyze_ai_case',
      lex_get_policy_tracker_status: 'get_policy_tracker_status',
      lex_compare_jurisdictions: 'compare_jurisdictions'
    };
    if (lexMap[toolName]) {
      const lex = await callLexMachinaTool(lexMap[toolName], args);
      const payload = { federatedFrom: 'lex-machina', trace: lex.trace, result: lex.data ?? lex.text };
      return rpcOk(
        id,
        {
          content: [{ type: 'text', text: typeof payload.result === 'string' ? payload.result : JSON.stringify(payload.result, null, 2) }],
          structuredContent: payload,
          isError: !lex.ok
        },
        access.responseHeaders
      );
    }

    if (toolName === 'regwatch_recent_changes') {
      const changes = await fetchRegwatchChanges(args);
      return rpcOk(
        id,
        { content: [{ type: 'text', text: JSON.stringify(changes, null, 2) }], structuredContent: changes },
        access.responseHeaders
      );
    }

    if (toolName === 'search_ai_caselaw') {
      const live = await getLiveAiCaseLaw();
      const cases = filterAiCaseLaw(
        {
          domain: args.domain || 'All',
          region: args.region || 'All',
          tier: args.tier || 'All',
          q: args.query || ''
        },
        live.cases
      );
      const payload = {
        count: cases.length,
        apexCount: cases.filter((c) => c.courtTier === 'Apex / Constitutional').length,
        globalSouthCount: cases.filter((c) => Boolean(c.globalSouth)).length,
        engineRepo: live.engineRepo,
        cases,
        endpoint: 'https://app.sovdash.com/api/v1/cases',
        quota: access.quota
      };
      return rpcOk(
        id,
        { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }], structuredContent: payload },
        access.responseHeaders
      );
    }

    return rpcError(id, -32601, `Unknown MCP tool: ${toolName}`, 400, null, access.responseHeaders);
  } catch (error) {
    console.error('[/api/mcp] Tool execution error:', error);
    return rpcError(id, -32603, error.message || 'MCP execution error', 500, null, access.responseHeaders);
  }
}

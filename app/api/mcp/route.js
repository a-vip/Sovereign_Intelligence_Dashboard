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
  }
];

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: MCP_CORS });
}

export async function GET() {
  return NextResponse.json(
    {
      name: 'sovereign-observatory-mcp',
      version: '1.1.0',
      protocolVersion: '2025-03-26',
      transport: 'streamable-http-jsonrpc',
      endpoint: 'https://app.sovdash.com/api/mcp',
      tierRequired: 'Team & API ($129/mo — 25,000 metered requests/mo) or Enterprise Custom',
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
          version: '1.1.0',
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
          content: [{ type: 'text', text: `${turn.answer}\n\nCitations:\n${(turn.citations || []).map((c) => `[${c.tag}] ${c.title} — ${c.permalink || c.url}`).join('\n')}` }],
          structuredContent: payload
        },
        access.responseHeaders
      );
    }

    return rpcError(id, -32601, `Unknown MCP tool: ${toolName}`, 400, null, access.responseHeaders);
  } catch (error) {
    console.error('[/api/mcp] Tool execution error:', error);
    return rpcError(id, -32603, error.message || 'MCP execution error', 500, null, access.responseHeaders);
  }
}

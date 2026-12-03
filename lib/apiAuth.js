import { validateApiKey } from './db.js';
import { extractImpersonatedTier, extractSessionPayload } from './adminAuth.js';
import { getTierSpec, getNextMonthResetIso } from './tierEntitlements.js';
import {
  findWorkspaceForEmail,
  getMonthlyUsage,
  incrementMonthlyUsage,
  recordAuditEvent
} from './teamWorkspaceDb.js';

/**
 * Resolves programmatic REST / GeoJSON / MCP API access and enforces monthly metering.
 * - Open preview (no key) & Solo Pro ($29) keys: research preview cap (15 items, 21d window; API automation requires Team & API)
 * - Team & API ($129/mo): metered 25,000 req/mo, up to 250 items/call, full historical archive + Authenticated MCP Server
 * - Enterprise / Admin: 500 items/call, full archive, high-throughput enterprise allocation
 */
export async function resolveApiAccess(request, { metric = 'apiRequests', countRequest = true } = {}) {
  let rawKey = '';
  try {
    const authHeader = request.headers.get('authorization') || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      rawKey = authHeader.slice(7).trim();
    }
    if (!rawKey) {
      rawKey = (request.headers.get('x-api-key') || '').trim();
    }
    if (!rawKey && request.url) {
      const { searchParams } = new URL(request.url);
      rawKey = (searchParams.get('api_key') || '').trim();
    }
  } catch {
    rawKey = '';
  }

  let verified = await validateApiKey(rawKey);

  let simulatedOwnerKey = null;
  let explicitSessionTier = null;

  // Also allow authenticated Team/Enterprise/Admin browser sessions to test API & MCP directly
  if (!verified.valid) {
    const session = extractSessionPayload(request);
    if (session?.email) {
      const impersonatedTier = extractImpersonatedTier(request, session);
      if (impersonatedTier === 'explorer' || impersonatedTier === 'pro') {
        explicitSessionTier = impersonatedTier;
      } else {
        const wsInfo = await findWorkspaceForEmail(session.email).catch(() => null);
        const isEntOrAdmin =
          impersonatedTier === 'enterprise' ||
          (!impersonatedTier && (session.role === 'admin' || String(session.tier || '').includes('ent')));
        const isTeam =
          impersonatedTier === 'team' ||
          (!impersonatedTier &&
            (String(session.tier || '').includes('team') ||
              (wsInfo?.workspace && (wsInfo.workspace.plan === 'team' || wsInfo.workspace.plan === 'enterprise'))));
        if (isEntOrAdmin || isTeam) {
          if (impersonatedTier === 'team' || impersonatedTier === 'enterprise') {
            simulatedOwnerKey = `sim:${impersonatedTier}:${session.email.toLowerCase()}`;
          }
          verified = {
            valid: true,
            tier: isEntOrAdmin ? 'enterprise' : 'team',
            maxLimit: isEntOrAdmin ? 500 : 250,
            email: session.email,
            licenseKey: wsInfo?.workspace?.licenseKey || `SESSION:${session.email}`,
            apiEnabled: true
          };
        }
      }
    }
  }

  const tier = verified.valid ? verified.tier : (explicitSessionTier || 'explorer');
  const spec = getTierSpec(tier);
  const apiEnabled = Boolean(verified.valid && verified.apiEnabled);
  const maxLimit = apiEnabled ? verified.maxLimit : 15;
  const allowFullHistory = apiEnabled;
  const monthlyLimit = spec.apiRequestsPerMonth || 0;

  let usage = {
    apiRequests: 0,
    mcpRequests: 0,
    aiQueries: 0,
    resetDate: getNextMonthResetIso()
  };
  let rateLimited = false;
  let ownerKey = null;
  let workspaceId = null;

  if (apiEnabled) {
    const wsInfo = verified.email ? await findWorkspaceForEmail(verified.email).catch(() => null) : null;
    workspaceId = wsInfo?.workspace?.id || null;
    ownerKey = simulatedOwnerKey
      ? simulatedOwnerKey
      : workspaceId
        ? `ws:${workspaceId}`
        : verified.licenseKey
          ? `key:${verified.licenseKey.toLowerCase()}`
          : `user:${verified.email || 'api'}`;

    usage = await getMonthlyUsage(ownerKey);
    const totalUsedBefore = (usage.apiRequests || 0) + (usage.mcpRequests || 0);

    if (tier !== 'enterprise' && monthlyLimit > 0 && totalUsedBefore >= monthlyLimit) {
      rateLimited = true;
    } else if (countRequest) {
      usage = await incrementMonthlyUsage(ownerKey, metric, 1);
      if (workspaceId && Math.random() < 0.15) {
        // Sampled lightweight audit trail to keep API latency minimal
        recordAuditEvent({
          workspaceId,
          userEmail: verified.email || 'api-key',
          eventType: metric === 'mcpRequests' ? 'mcp_call' : 'api_call',
          summary: `${metric === 'mcpRequests' ? 'MCP Agent' : 'REST/GeoJSON API'} request (${request.url?.split('?')[0]?.split('/').slice(-2).join('/') || 'v1'})`,
          metadata: { tier, totalMonthlyCalls: (usage.apiRequests || 0) + (usage.mcpRequests || 0) }
        }).catch(() => {});
      }
    }
  }

  const totalUsed = (usage.apiRequests || 0) + (usage.mcpRequests || 0);
  const remaining = tier === 'enterprise' ? 9999999 : Math.max(0, monthlyLimit - totalUsed);

  const responseHeaders = {
    'X-Sovereign-API-Version': '1.1',
    'X-Sovereign-Tier': tier,
    'X-Sovereign-API-Enabled': apiEnabled ? 'true' : 'preview-only',
    'X-Sovereign-Max-Items': String(maxLimit),
    'X-RateLimit-Limit': String(apiEnabled ? monthlyLimit : 15),
    'X-RateLimit-Remaining': String(apiEnabled ? remaining : 15),
    'X-RateLimit-Reset': usage.resetDate || getNextMonthResetIso(),
    'Cache-Control': apiEnabled ? 'private, max-age=30' : 'public, s-maxage=120, stale-while-revalidate=300'
  };

  if (tier === 'pro') {
    responseHeaders['X-Sovereign-Upgrade-Hint'] =
      'Pro Analyst ($29/mo) covers solo manual CSV/JSON exports. Upgrade to Team & API ($129/mo) for 25,000 req/mo programmatic REST/GeoJSON & MCP Server access.';
  }

  return {
    tier,
    spec,
    authenticated: Boolean(verified.valid),
    apiEnabled,
    mcpEnabled: Boolean(apiEnabled && spec.mcpEnabled),
    rateLimited,
    maxLimit,
    allowFullHistory,
    email: verified.email || null,
    workspaceId,
    ownerKey,
    quota: {
      used: totalUsed,
      limit: monthlyLimit,
      remaining,
      resetDate: usage.resetDate || getNextMonthResetIso()
    },
    responseHeaders
  };
}

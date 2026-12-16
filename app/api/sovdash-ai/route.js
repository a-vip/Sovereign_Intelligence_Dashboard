import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getUserById, initDb } from '@/lib/db';
import {
  USER_SELECTABLE_AI_MODELS,
  getAiConfig,
  getKnowledgeChunkStats,
  getSessionMessages,
  getUserChatSessions,
  updateMessageFeedback
} from '@/lib/sovdashAiDb';
import { runSovDashAiTurn } from '@/lib/sovdashAiEngine';
import { getTierSpec } from '@/lib/tierEntitlements';
import {
  getMonthlyUsage,
  incrementMonthlyUsage,
  listPrivateDocs,
  recordAuditEvent,
  resolveEffectiveAccountContext,
  searchPrivateWorkspaceDocs
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

async function requireAuthenticatedUser(request) {
  const payload = extractSessionPayload(request);
  try {
    await initDb();
  } catch (dbErr) {
    console.warn('[/api/sovdash-ai] initDb warning (using resilient session fallback):', dbErr?.message);
  }
  if (!payload?.email) {
    return {
      error: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in to use SovDash AI.' },
        { status: 401 }
      )
    };
  }
  const dbUser = payload.uid ? await getUserById(payload.uid).catch(() => null) : null;
  return {
    user: dbUser || {
      id: payload.uid || payload.email,
      email: payload.email,
      role: payload.role || 'analyst',
      tier: payload.tier || 'free',
      fullName: payload.fullName || payload.email.split('@')[0]
    }
  };
}

async function resolveSafeAccountAndUsage(request, user) {
  const impersonatedTier = extractImpersonatedTier(request);
  try {
    const account = await resolveEffectiveAccountContext(user, { impersonatedTier });
    const usage = await getMonthlyUsage(account.quotaOwnerKey).catch(() => ({ aiQueries: 0, apiRequests: 0, mcpRequests: 0 }));
    return { account, usage };
  } catch (err) {
    console.warn('[/api/sovdash-ai] Account/usage DB fallback:', err?.message);
    const tierId = impersonatedTier || (user.role === 'admin' ? 'enterprise' : user.tier || 'explorer');
    const ent = getTierSpec(tierId);
    return {
      account: {
        email: user.email,
        role: impersonatedTier ? 'analyst' : user.role || 'analyst',
        tier: ent.id,
        entitlements: ent,
        workspace: null,
        quotaOwnerKey: `user:${user.email}`
      },
      usage: { aiQueries: 0, apiRequests: 0, mcpRequests: 0 }
    };
  }
}

function buildQuotaSummary(account, usage, privateDocCount = 0) {
  const aiLimit = account.entitlements.aiQueriesPerMonth;
  const aiUsed = usage.aiQueries || 0;
  const isUnlimited = account.tier === 'enterprise';
  return {
    tier: account.tier,
    tierLabel: account.entitlements.label,
    pooledWorkspace: Boolean(account.workspace),
    workspaceName: account.workspace?.name || null,
    aiQueriesUsed: aiUsed,
    aiQueriesLimit: isUnlimited ? null : aiLimit,
    aiQueriesRemaining: isUnlimited ? null : Math.max(0, aiLimit - aiUsed),
    privateRagEnabled: account.entitlements.maxPrivateDocs > 0,
    privateDocCount,
    maxPrivateDocs: account.entitlements.maxPrivateDocs,
    auditPackExport: account.entitlements.auditPackExport,
    resetDate: usage.resetDate || null,
    upgradeUrl: account.entitlements.upgradeUrl
  };
}

export async function GET(request) {
  try {
    const auth = await requireAuthenticatedUser(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    const { account, usage } = await resolveSafeAccountAndUsage(request, auth.user);

    const [sessions, messages, config, indexStats, privateDocs] = await Promise.all([
      getUserChatSessions(auth.user.email).catch(() => []),
      sessionId ? getSessionMessages(sessionId, auth.user.email).catch(() => []) : Promise.resolve([]),
      getAiConfig().catch(() => ({ provider: 'auto-opensource', modelId: 'gemini-3-flash-preview' })),
      getKnowledgeChunkStats().catch(() => ({ total: 0, byType: {} })),
      account.workspace ? listPrivateDocs(account.workspace.id).catch(() => []) : Promise.resolve([])
    ]);

    return NextResponse.json({
      success: true,
      user: { email: auth.user.email, role: auth.user.role, tier: account.tier },
      quota: buildQuotaSummary(account, usage, privateDocs.length),
      models: USER_SELECTABLE_AI_MODELS,
      activeEngine: {
        provider: config.provider,
        modelId: config.modelId,
        allowWebAugmentation: config.allowWebAugmentation,
        strictCitationLock: config.strictCitationLock
      },
      indexStats,
      sessions,
      messages
    });
  } catch (error) {
    console.error('[/api/sovdash-ai GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuthenticatedUser(request);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => ({}));
    const prompt = String(body.prompt || body.question || '').trim();
    const sessionId = body.sessionId ? String(body.sessionId).trim() : null;
    const history = Array.isArray(body.history) ? body.history : [];
    const includePrivateDocs = body.includePrivateDocs !== false;
    const requestedPresetId = String(body.modelPreset || body.model || '').trim();

    if (prompt.length < 3 || prompt.length > 2000) {
      return NextResponse.json(
        { success: false, error: 'Prompt must be between 3 and 2000 characters.' },
        { status: 400 }
      );
    }

    const { account, usage: currentUsage } = await resolveSafeAccountAndUsage(request, auth.user);
    const aiLimit = account.entitlements.aiQueriesPerMonth;
    const isUnlimited = account.tier === 'enterprise';

    if (!isUnlimited && (currentUsage.aiQueries || 0) >= aiLimit) {
      const upgradeHint =
        account.tier === 'explorer'
          ? 'Upgrade to Pro Analyst ($29/mo) for 250 citation-verified queries/mo, or Team & API ($129/mo) for 2,000 pooled queries/mo.'
          : account.tier === 'pro'
            ? 'Upgrade to Team & API ($129/mo) for 2,000 pooled queries/mo, 5 seats, Team Document RAG (25 PDFs), and REST/MCP APIs.'
            : 'Contact Sovereign to add a monthly query top-up pack or upgrade to Enterprise Custom.';
      return NextResponse.json(
        {
          success: false,
          code: 'AI_QUOTA_EXCEEDED',
          error: `Monthly Ask SovDash AI quota reached (${currentUsage.aiQueries}/${aiLimit} queries on ${account.entitlements.label}). ${upgradeHint}`,
          quota: buildQuotaSummary(account, currentUsage, 0)
        },
        { status: 429 }
      );
    }

    let configOverride = null;
    if (requestedPresetId) {
      const matchedModel = USER_SELECTABLE_AI_MODELS.find((m) => m.id === requestedPresetId);
      if (matchedModel) {
        const hasProAccess =
          auth.user?.role === 'admin' ||
          account.tier === 'pro' ||
          account.tier === 'team' ||
          account.tier === 'enterprise';
        if (matchedModel.tier === 'pro' && !hasProAccess) {
          return NextResponse.json(
            {
              success: false,
              code: 'UPGRADE_REQUIRED',
              error: `${matchedModel.label} requires Pro Analyst ($29/mo) or Team & API ($129/mo). Upgrade your plan or select a free open-weight model.`,
              upgradeUrl: 'https://sovdash.com/pricing.html#pro'
            },
            { status: 403 }
          );
        }
        configOverride = {
          provider: matchedModel.provider,
          modelId: matchedModel.modelId,
          requestedModelId: matchedModel.id
        };
      }
    }

    let privateDocChunks = [];
    let privateDocCount = 0;
    if (account.workspace && account.entitlements.maxPrivateDocs > 0) {
      const docs = await listPrivateDocs(account.workspace.id).catch(() => []);
      privateDocCount = docs.length;
      if (includePrivateDocs && docs.length > 0) {
        privateDocChunks = await searchPrivateWorkspaceDocs(account.workspace.id, prompt, 4).catch(() => []);
      }
    }

    const result = await runSovDashAiTurn({
      prompt,
      history,
      user: auth.user,
      sessionId,
      configOverride,
      privateDocChunks,
      persist: true
    });

    const nextUsage = await incrementMonthlyUsage(account.quotaOwnerKey, 'aiQueries', 1).catch(() => ({
      ...currentUsage,
      aiQueries: (currentUsage.aiQueries || 0) + 1
    }));

    if (account.workspace) {
      recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: auth.user.email,
        eventType: 'ai_query',
        summary: `Ask SovDash AI query (${result.citations?.length || 0} citations${privateDocChunks.length ? `, +${privateDocChunks.length} private doc matches` : ''})`,
        metadata: {
          promptPreview: prompt.slice(0, 120),
          hallucinationGrade: result.hallucinationGrade,
          citationCount: result.citations?.length || 0,
          privateDocMatches: privateDocChunks.length,
          modelUsed: result.modelUsed
        }
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      ...result,
      privateDocMatchesUsed: privateDocChunks.length,
      quota: buildQuotaSummary(account, nextUsage, privateDocCount)
    });
  } catch (error) {
    console.error('[/api/sovdash-ai POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuthenticatedUser(request);
    if (auth.error) return auth.error;

    const body = await request.json().catch(() => ({}));
    const messageId = String(body.messageId || '').trim();
    const feedback = body.feedback === 'up' || body.feedback === 'down' ? body.feedback : null;

    if (!messageId) {
      return NextResponse.json({ success: false, error: 'messageId is required.' }, { status: 400 });
    }

    const res = await updateMessageFeedback(messageId, auth.user.email, feedback).catch(() => ({ updated: false }));
    return NextResponse.json({ success: true, ...res });
  } catch (error) {
    console.error('[/api/sovdash-ai PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getUserById, initDb } from '@/lib/db';
import {
  getAiConfig,
  getKnowledgeChunkStats,
  getSessionMessages,
  getUserChatSessions,
  updateMessageFeedback
} from '@/lib/sovdashAiDb';
import { runSovDashAiTurn } from '@/lib/sovdashAiEngine';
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
  await initDb();
  const payload = extractSessionPayload(request);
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
    resetDate: usage.resetDate,
    upgradeUrl: account.entitlements.upgradeUrl
  };
}

export async function GET(request) {
  try {
    const auth = await requireAuthenticatedUser(request);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    const account = await resolveEffectiveAccountContext(auth.user, {
      impersonatedTier: extractImpersonatedTier(request)
    });

    const [sessions, messages, config, indexStats, usage, privateDocs] = await Promise.all([
      getUserChatSessions(auth.user.email),
      sessionId ? getSessionMessages(sessionId, auth.user.email) : Promise.resolve([]),
      getAiConfig(),
      getKnowledgeChunkStats(),
      getMonthlyUsage(account.quotaOwnerKey),
      account.workspace ? listPrivateDocs(account.workspace.id).catch(() => []) : Promise.resolve([])
    ]);

    return NextResponse.json({
      success: true,
      user: { email: auth.user.email, role: auth.user.role, tier: account.tier },
      quota: buildQuotaSummary(account, usage, privateDocs.length),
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

    if (prompt.length < 3 || prompt.length > 2000) {
      return NextResponse.json(
        { success: false, error: 'Prompt must be between 3 and 2000 characters.' },
        { status: 400 }
      );
    }

    const account = await resolveEffectiveAccountContext(auth.user, {
      impersonatedTier: extractImpersonatedTier(request)
    });
    const currentUsage = await getMonthlyUsage(account.quotaOwnerKey);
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
      privateDocChunks,
      persist: true
    });

    const nextUsage = await incrementMonthlyUsage(account.quotaOwnerKey, 'aiQueries', 1);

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
          privateDocMatches: privateDocChunks.length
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

    const res = await updateMessageFeedback(messageId, auth.user.email, feedback);
    return NextResponse.json({ success: true, ...res });
  } catch (error) {
    console.error('[/api/sovdash-ai PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

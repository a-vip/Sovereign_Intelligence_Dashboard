import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getUserById, initDb } from '@/lib/db';
import { getTierSpec } from '@/lib/tierEntitlements';
import {
  getMonthlyUsage,
  getWorkspaceMembers,
  listPrivateDocs,
  resolveEffectiveAccountContext
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    await initDb();
    const session = extractSessionPayload(request);

    if (!session?.email) {
      const explorer = getTierSpec('explorer');
      return NextResponse.json({
        success: true,
        authenticated: false,
        tier: 'explorer',
        entitlements: explorer,
        usage: {
          aiQueries: 0,
          aiLimit: explorer.aiQueriesPerMonth,
          apiRequests: 0,
          mcpRequests: 0,
          apiLimit: 0
        },
        workspace: null,
        seatUsage: { used: 1, limit: 1 },
        privateDocCount: 0
      });
    }

    const dbUser = session.uid ? await getUserById(session.uid).catch(() => null) : null;
    const user = dbUser || {
      id: session.uid || session.email,
      email: session.email,
      role: session.role || 'analyst',
      tier: session.tier || 'free'
    };

    const account = await resolveEffectiveAccountContext(user, {
      impersonatedTier: extractImpersonatedTier(request, session)
    });
    const [usage, members, privateDocs] = await Promise.all([
      getMonthlyUsage(account.quotaOwnerKey),
      account.workspace ? getWorkspaceMembers(account.workspace.id).catch(() => []) : Promise.resolve([]),
      account.workspace ? listPrivateDocs(account.workspace.id).catch(() => []) : Promise.resolve([])
    ]);

    const isUnlimited = account.tier === 'enterprise';
    return NextResponse.json({
      success: true,
      authenticated: true,
      user: {
        email: account.email,
        role: account.role,
        tier: account.tier,
        memberRole: account.memberRole
      },
      tier: account.tier,
      isRealAdmin: Boolean(account.isRealAdmin),
      impersonatingTier: account.impersonatingTier || null,
      entitlements: account.entitlements,
      licenseKey: account.licenseKey || null,
      usage: {
        aiQueries: usage.aiQueries || 0,
        aiLimit: isUnlimited ? null : account.entitlements.aiQueriesPerMonth,
        apiRequests: usage.apiRequests || 0,
        mcpRequests: usage.mcpRequests || 0,
        totalApiCalls: (usage.apiRequests || 0) + (usage.mcpRequests || 0),
        apiLimit: isUnlimited ? null : account.entitlements.apiRequestsPerMonth,
        resetDate: usage.resetDate
      },
      workspace: account.workspace
        ? {
            id: account.workspace.id,
            name: account.workspace.name,
            plan: account.workspace.plan,
            seatLimit: account.workspace.seatLimit,
            brandName: account.workspace.brandName,
            coBrandFooter: account.workspace.coBrandFooter,
            digestFrequency: account.workspace.digestFrequency
          }
        : null,
      seatUsage: {
        used: account.workspace ? Math.max(1, members.length) : 1,
        limit: account.workspace ? account.workspace.seatLimit : account.entitlements.seatsIncluded
      },
      privateDocCount: privateDocs.length
    });
  } catch (error) {
    console.error('[/api/account/entitlements GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import {
  getLicensesForEmail,
  getUserBookmarks,
  getUserByEmail,
  getUserById,
  getUserPreferences,
  getWatchlists,
  initDb
} from '@/lib/db';
import { getCrossOriginAccountHeaders } from '@/lib/sessionCookies';
import { getTierSpec } from '@/lib/tierEntitlements';
import {
  getMonthlyUsage,
  getWorkspaceMembers,
  listPrivateDocs,
  resolveEffectiveAccountContext
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function GET(request) {
  const corsHeaders = getCrossOriginAccountHeaders(request);
  try {
    const session = extractSessionPayload(request);
    try {
      await initDb();
    } catch (dbErr) {
      console.warn('[/api/auth/session] initDb warning:', dbErr?.message);
    }

    if (!session?.email) {
      const explorer = getTierSpec('explorer');
      return NextResponse.json(
        {
          success: true,
          authenticated: false,
          user: null,
          tier: 'explorer',
          canonicalTier: 'explorer',
          isRealAdmin: false,
          impersonatingTier: null,
          entitlements: explorer,
          billing: { licenses: [], activeLicense: null },
          quotas: {
            aiQueries: 0,
            aiLimit: explorer.aiQueriesPerMonth,
            apiCalls: 0,
            apiLimit: 0,
            bookmarksCount: 0,
            bookmarksLimit: explorer.maxBookmarks,
            watchlistsCount: 0,
            watchlistsLimit: explorer.maxWatchlists,
            privateDocsCount: 0,
            privateDocsLimit: explorer.maxPrivateDocs
          },
          preferences: {}
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const dbUser =
      (session.uid ? await getUserById(session.uid).catch(() => null) : null) ||
      (await getUserByEmail(session.email).catch(() => null));

    const user = dbUser || {
      id: session.uid || session.email,
      email: session.email,
      full_name: session.fullName || session.email.split('@')[0],
      role: session.role || 'analyst',
      tier: session.tier || 'free',
      license_key: null,
      created_at: null
    };

    const impersonatedTier = extractImpersonatedTier(request, session);
    let account;
    try {
      account = await resolveEffectiveAccountContext(user, { impersonatedTier });
    } catch (acctErr) {
      console.warn('[/api/auth/session] resolveEffectiveAccountContext fallback:', acctErr?.message);
      const fallbackTier = impersonatedTier || (user.role === 'admin' ? 'enterprise' : user.tier || 'explorer');
      const fallbackEnt = getTierSpec(fallbackTier);
      account = {
        email: String(user.email || session.email).toLowerCase(),
        role: impersonatedTier ? 'analyst' : user.role || 'analyst',
        realRole: user.role || 'analyst',
        tier: fallbackEnt.id,
        entitlements: fallbackEnt,
        isRealAdmin: user.role === 'admin',
        impersonatingTier: impersonatedTier || null,
        quotaOwnerKey: `user:${String(user.email || session.email).toLowerCase()}`,
        workspace: null,
        licenseKey: user.license_key || null
      };
    }

    const [usage, members, privateDocs, bookmarks, watchlists, licenses, preferences] = await Promise.all([
      getMonthlyUsage(account.quotaOwnerKey).catch(() => ({ aiQueries: 0, apiRequests: 0, mcpRequests: 0 })),
      account.workspace ? getWorkspaceMembers(account.workspace.id).catch(() => []) : Promise.resolve([]),
      account.workspace ? listPrivateDocs(account.workspace.id).catch(() => []) : Promise.resolve([]),
      getUserBookmarks(account.email).catch(() => []),
      getWatchlists(account.email, account.workspace?.id || null).catch(() => []),
      getLicensesForEmail(account.email).catch(() => []),
      user.id ? getUserPreferences(user.id).catch(() => ({})) : Promise.resolve({})
    ]);

    const activeLicense = licenses.find((l) => l.status === 'active') || licenses[0] || null;
    const isUnlimited = account.tier === 'enterprise';

    return NextResponse.json(
      {
        success: true,
        authenticated: true,
        user: {
          id: user.id,
          email: account.email,
          fullName: user.full_name || user.fullName || account.email.split('@')[0],
          role: account.role,
          realRole: account.realRole,
          tier: account.tier,
          canonicalTier: account.entitlements.canonicalId,
          licenseKey: account.licenseKey || null,
          isVerified: user.is_verified !== false,
          createdAt: user.created_at || user.createdAt || null
        },
        tier: account.tier,
        canonicalTier: account.entitlements.canonicalId,
        isRealAdmin: Boolean(account.isRealAdmin),
        impersonatingTier: account.impersonatingTier || null,
        entitlements: account.entitlements,
        workspace: account.workspace
          ? {
              id: account.workspace.id,
              name: account.workspace.name,
              plan: account.workspace.plan,
              seatLimit: account.workspace.seatLimit,
              seatsUsed: Math.max(1, members.length),
              memberRole: account.memberRole,
              brandName: account.workspace.brandName || '',
              digestFrequency: account.workspace.digestFrequency || 'weekly'
            }
          : null,
        billing: {
          activeLicense: activeLicense
            ? {
                licenseKey: activeLicense.licenseKey,
                plan: activeLicense.plan,
                billingPeriod: activeLicense.billingPeriod || 'monthly',
                seatLimit: activeLicense.seatLimit || 1,
                amountCents: activeLicense.amount || 0,
                status: activeLicense.status,
                createdAt: activeLicense.createdAt
              }
            : null,
          licenses
        },
        quotas: {
          aiQueries: usage.aiQueries || 0,
          aiLimit: isUnlimited ? null : account.entitlements.aiQueriesPerMonth,
          apiRequests: usage.apiRequests || 0,
          mcpRequests: usage.mcpRequests || 0,
          apiCalls: (usage.apiRequests || 0) + (usage.mcpRequests || 0),
          apiLimit: isUnlimited ? null : account.entitlements.apiRequestsPerMonth,
          bookmarksCount: bookmarks.length,
          bookmarksLimit: isUnlimited ? null : account.entitlements.maxBookmarks,
          watchlistsCount: watchlists.length,
          watchlistsLimit: isUnlimited ? null : account.entitlements.maxWatchlists,
          privateDocsCount: privateDocs.length,
          privateDocsLimit: isUnlimited ? null : account.entitlements.maxPrivateDocs,
          resetDate: usage.resetDate || null
        },
        preferences: preferences || {}
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    console.error('[/api/auth/session GET] Error:', error);
    return NextResponse.json(
      { success: false, authenticated: false, error: error.message || 'Session check failed' },
      { status: 500, headers: corsHeaders }
    );
  }
}

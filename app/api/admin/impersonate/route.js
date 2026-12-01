import { NextResponse } from 'next/server';
import { extractSessionPayload } from '@/lib/adminAuth';
import { clearCookieAcrossScopes, getCrossOriginAccountHeaders, getSessionCookieOptions } from '@/lib/sessionCookies';
import { getTierSpec } from '@/lib/tierEntitlements';
import { resetMonthlyUsage } from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function POST(request) {
  const headers = getCrossOriginAccountHeaders(request);
  try {
    const session = extractSessionPayload(request);
    if (!session || session.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Admin clearance required to simulate account tiers.' },
        { status: 403, headers }
      );
    }

    const body = await request.json().catch(() => ({}));

    if (body.action === 'reset_sim_quotas') {
      const tiers = ['explorer', 'pro', 'team', 'enterprise'];
      const targetList = body.tier && tiers.includes(String(body.tier).toLowerCase()) ? [String(body.tier).toLowerCase()] : tiers;
      await Promise.all(targetList.map((t) => resetMonthlyUsage(`sim:${t}:${session.email.toLowerCase()}`)));
      return NextResponse.json(
        { success: true, message: 'Simulated monthly quotas reset to 0.' },
        { status: 200, headers }
      );
    }

    const raw = String(body.tier || '').trim().toLowerCase();
    let normalized = null;
    if (raw === 'explorer' || raw === 'free') normalized = 'explorer';
    else if (raw === 'pro' || raw === 'pro_analyst') normalized = 'pro';
    else if (raw === 'team' || raw === 'team_api') normalized = 'team';
    else if (raw === 'enterprise') normalized = 'enterprise';

    const response = NextResponse.json(
      {
        success: true,
        impersonatingTier: normalized,
        entitlements: normalized ? getTierSpec(normalized, '') : getTierSpec('enterprise', 'admin'),
        message: normalized
          ? `Now viewing Sovereign as ${getTierSpec(normalized, '').label} (real permissions & isolated sandbox quotas active).`
          : 'Exited simulation mode. Restored full Admin clearance.'
      },
      { status: 200, headers }
    );

    if (!normalized) {
      clearCookieAcrossScopes(response, request, 'sov_admin_view_as');
    } else {
      response.cookies.set('sov_admin_view_as', normalized, getSessionCookieOptions(request, 24 * 60 * 60));
    }

    return response;
  } catch (error) {
    console.error('[/api/admin/impersonate POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500, headers });
  }
}

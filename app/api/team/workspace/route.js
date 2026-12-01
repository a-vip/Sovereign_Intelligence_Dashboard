import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getUserById, getWatchlists, initDb } from '@/lib/db';
import {
  deleteSharedView,
  getAuditEvents,
  getMonthlyUsage,
  getWorkspaceMembers,
  inviteWorkspaceMember,
  listPrivateDocs,
  listSavedViews,
  recordAuditEvent,
  removeWorkspaceMember,
  resolveEffectiveAccountContext,
  saveSharedView,
  updateWorkspaceProfile
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

async function requireAccount(request) {
  await initDb();
  const session = extractSessionPayload(request);
  if (!session?.email) {
    return { error: NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 }) };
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
  return { user, account };
}

export async function GET(request) {
  try {
    const auth = await requireAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    const usage = await getMonthlyUsage(account.quotaOwnerKey);
    const isTeamReady = Boolean(account.entitlements.sharedWorkspace && account.workspace);

    if (!isTeamReady) {
      return NextResponse.json({
        success: true,
        unlocked: false,
        tier: account.tier,
        entitlements: account.entitlements,
        usage,
        workspace: null,
        members: [],
        savedViews: [],
        privateDocs: [],
        watchlists: [],
        auditLogs: [],
        upgradeUrl: 'https://sovdash.com/pricing.html#team'
      });
    }

    const wsId = account.workspace.id;
    const [members, savedViews, privateDocs, watchlists, auditLogs] = await Promise.all([
      getWorkspaceMembers(wsId).catch(() => []),
      listSavedViews(wsId).catch(() => []),
      listPrivateDocs(wsId).catch(() => []),
      getWatchlists(account.email, wsId).catch(() => []),
      getAuditEvents(wsId, 40).catch(() => [])
    ]);

    return NextResponse.json({
      success: true,
      unlocked: true,
      tier: account.tier,
      memberRole: account.memberRole,
      entitlements: account.entitlements,
      licenseKey: account.licenseKey || null,
      usage,
      workspace: account.workspace,
      members,
      savedViews,
      privateDocs,
      watchlists,
      auditLogs
    });
  } catch (error) {
    console.error('[/api/team/workspace GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    if (!account.entitlements.sharedWorkspace || !account.workspace) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error: 'Shared multi-seat Team Workspaces & saved map presets require Team & API ($129/mo) or Enterprise Custom.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'invite_member') {
      const member = await inviteWorkspaceMember({
        workspace: account.workspace,
        memberEmail: body.email,
        invitedBy: account.email
      });
      await recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: account.email,
        eventType: 'seat_invited',
        summary: `Added workspace seat for ${member.email}`,
        metadata: { invitedEmail: member.email }
      });
      return NextResponse.json({ success: true, member });
    }

    if (action === 'save_view') {
      const view = await saveSharedView({
        workspaceId: account.workspace.id,
        createdBy: account.email,
        name: body.name,
        description: body.description || '',
        state: body.state || {}
      });
      await recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: account.email,
        eventType: 'shared_view_saved',
        summary: `Saved shared map view preset "${view.name}"`,
        metadata: { viewId: view.id }
      });
      return NextResponse.json({ success: true, view });
    }

    return NextResponse.json({ success: false, error: 'Unsupported workspace action.' }, { status: 400 });
  } catch (error) {
    console.error('[/api/team/workspace POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    if (!account.entitlements.sharedWorkspace || !account.workspace) {
      return NextResponse.json(
        { success: false, code: 'TEAM_FEATURE_REQUIRED', error: 'Team & API plan required.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const updated = await updateWorkspaceProfile(account.workspace.id, {
      name: body.name,
      brandName: body.brandName,
      coBrandFooter: body.coBrandFooter,
      digestFrequency: body.digestFrequency,
      digestRecipients: body.digestRecipients
    });

    await recordAuditEvent({
      workspaceId: account.workspace.id,
      userEmail: account.email,
      eventType: 'workspace_updated',
      summary: `Updated workspace branding/digest settings (${updated?.name || account.workspace.name})`,
      metadata: { digestFrequency: updated?.digestFrequency, brandName: updated?.brandName }
    });

    return NextResponse.json({ success: true, workspace: updated });
  } catch (error) {
    console.error('[/api/team/workspace PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAccount(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    if (!account.entitlements.sharedWorkspace || !account.workspace) {
      return NextResponse.json({ success: false, error: 'Team & API plan required.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const memberEmail = searchParams.get('memberEmail');
    const viewId = searchParams.get('viewId');

    if (memberEmail) {
      const res = await removeWorkspaceMember(account.workspace.id, memberEmail);
      if (res.removed) {
        await recordAuditEvent({
          workspaceId: account.workspace.id,
          userEmail: account.email,
          eventType: 'seat_removed',
          summary: `Removed workspace seat for ${memberEmail}`
        });
      }
      return NextResponse.json({ success: true, ...res });
    }

    if (viewId) {
      const res = await deleteSharedView(account.workspace.id, viewId);
      return NextResponse.json({ success: true, ...res });
    }

    return NextResponse.json({ success: false, error: 'Specify memberEmail or viewId to remove.' }, { status: 400 });
  } catch (error) {
    console.error('[/api/team/workspace DELETE] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

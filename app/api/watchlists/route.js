import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getWatchlists, saveWatchlist, deleteWatchlist, getEvents, getUserById } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { matchEventsAgainstWatchlist, validateWebhookDestination } from '@/lib/watchlistMatcher';
import { normalizeSignalId } from '@/lib/provenance';
import { recordAuditEvent, resolveEffectiveAccountContext } from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseKeywords(input) {
  if (Array.isArray(input)) {
    return input.map((k) => String(k).trim()).filter(Boolean).slice(0, 20);
  }
  return String(input || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function parseJurisdictions(input) {
  if (!Array.isArray(input)) return [];
  return input.map((j) => String(j).trim()).filter(Boolean).slice(0, 12);
}

function parsePolygon(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1])))
    .map((pt) => [Number(pt[0]), Number(pt[1])])
    .slice(0, 24);
}

async function resolveWatchlistContext(request, fallbackEmail = '') {
  const session = extractSessionPayload(request);
  let user = null;
  if (session?.uid) {
    user = await getUserById(session.uid).catch(() => null);
  }
  if (!user && session?.email) {
    user = { id: session.uid || session.email, email: session.email, role: session.role || 'analyst', tier: session.tier || 'free' };
  }
  if (!user && fallbackEmail) {
    user = { email: fallbackEmail, role: 'guest', tier: 'explorer' };
  }
  const impersonatedTier = extractImpersonatedTier(request, session);
  const account = user ? await resolveEffectiveAccountContext(user, { impersonatedTier }) : null;
  return { session, user, account, impersonatedTier };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = (searchParams.get('scope') || '').toLowerCase();
    const queryEmail = (searchParams.get('email') || '').trim().toLowerCase();
    const { session, account } = await resolveWatchlistContext(request, queryEmail);

    if (session?.role === 'admin' && scope === 'all') {
      const watchlists = await getWatchlists(null);
      return NextResponse.json({
        success: true,
        tier: 'enterprise',
        entitlements: account?.entitlements || null,
        watchlists
      });
    }

    const resolvedEmail = (session?.email || queryEmail || '').trim().toLowerCase();
    const workspaceId = account?.workspace?.id || null;
    if (!resolvedEmail && !workspaceId) {
      return NextResponse.json({
        success: true,
        tier: account?.tier || 'explorer',
        entitlements: account?.entitlements || null,
        watchlists: []
      });
    }

    const watchlists = await getWatchlists(resolvedEmail || null, workspaceId);
    return NextResponse.json({
      success: true,
      email: resolvedEmail,
      workspaceId,
      tier: account?.tier || 'explorer',
      entitlements: account?.entitlements || null,
      watchlists
    });
  } catch (error) {
    console.error('[/api/watchlists GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const jurisdictions = parseJurisdictions(body.jurisdictions);
    const keywords = parseKeywords(body.keywords);
    const geofencePolygon = parsePolygon(body.geofencePolygon);
    const minSeverity = Math.min(Math.max(Number(body.minSeverity) || 3, 1), 5);

    const fallbackEmail = String(body.ownerEmail || '').trim().toLowerCase();
    const { session, account } = await resolveWatchlistContext(request, fallbackEmail);

    // Dry-run test works across all tiers so prospective buyers can test rule matching live!
    if (body.action === 'test') {
      const windowSpan = account?.entitlements?.maxSignalWindow || '90d';
      const [dbEvents, curatedEvents] = await Promise.all([
        getEvents(windowSpan === '21d' ? '21d' : '90d').catch(() => []),
        Promise.resolve(getStopKillerRobotsSignals() || [])
      ]);
      const seen = new Set();
      const pool = [];
      for (const ev of [...(curatedEvents || []), ...(dbEvents || [])]) {
        const cid = normalizeSignalId(ev?.id);
        if (!cid || seen.has(cid)) continue;
        seen.add(cid);
        pool.push({ ...ev, cleanId: cid });
      }
      const matches = matchEventsAgainstWatchlist({ jurisdictions, keywords, minSeverity, geofencePolygon }, pool);
      return NextResponse.json({
        success: true,
        matchedCount: matches.length,
        matches: matches.slice(0, 12).map((m) => ({
          id: m.cleanId || normalizeSignalId(m.id),
          title: m.title,
          severity: Number(m.severity) || 2,
          location: m.location || 'Global',
          source: m.details?.source || m.source || 'OSINT',
          timestamp: m.original_post_time || m.timestamp || null,
          permalink: `/signal/${encodeURIComponent(m.cleanId || normalizeSignalId(m.id))}`
        }))
      });
    }

    const name = String(body.name || '').trim();
    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { success: false, error: 'Watchlist name must be between 2 and 80 characters.' },
        { status: 400 }
      );
    }

    const ownerEmail = String(session?.email || fallbackEmail || '').trim().toLowerCase();
    if (!EMAIL_RE.test(ownerEmail)) {
      return NextResponse.json(
        { success: false, error: 'A valid recipient email address is required.' },
        { status: 400 }
      );
    }

    const tier = account?.tier || 'explorer';
    const ent = account?.entitlements;
    const isUnrestrictedAdmin = session?.role === 'admin' && !account?.impersonatingTier;

    // Enforce Explorer view-only rule (must be signed in as Pro Analyst or Team & API to save automated watchlists)
    if (tier === 'explorer' && !isUnrestrictedAdmin) {
      return NextResponse.json(
        {
          success: false,
          code: 'PRO_REQUIRED',
          error:
            'Automated email watchlists require Pro Analyst ($29/mo, up to 5 email watchlists) or Team & API ($129/mo, 25+ watchlists + webhooks & digests). You can still run live Dry-Run tests above on Explorer.',
          upgradeUrl: 'https://sovdash.com/pricing.html'
        },
        { status: 403 }
      );
    }

    const webhookUrl = String(body.webhookUrl || '').trim();
    const webhookFormat = String(body.webhookFormat || 'auto').toLowerCase();
    const digestSchedule = String(body.digestSchedule || 'none').toLowerCase();

    // Enforce Team & API gating for Webhooks, Polygon Geofences & Scheduled Executive Digests
    if (webhookUrl && !ent?.webhooksEnabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error:
            'Slack, Microsoft Teams, Discord, and Make/Zapier webhooks are included in Team & API ($129/mo). Pro Analyst ($29/mo) includes email alerts for up to 5 watchlists.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }
    if (geofencePolygon.length >= 3 && !ent?.geofencesEnabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error: 'Custom polygon geofencing requires Team & API ($129/mo) or Enterprise Custom.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }
    if (digestSchedule !== 'none' && !ent?.scheduledDigestsEnabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error: 'Scheduled Daily/Weekly Executive PDF/Markdown Digests require Team & API ($129/mo).',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }

    if (webhookUrl) {
      const webhookCheck = validateWebhookDestination(webhookUrl);
      if (!webhookCheck.safe) {
        return NextResponse.json(
          { success: false, error: `Unsafe webhook URL rejected: ${webhookCheck.reason}` },
          { status: 400 }
        );
      }
    }

    const maxRules = ent?.maxWatchlists || 5;
    if (!isUnrestrictedAdmin && !body.id) {
      const existing = await getWatchlists(ownerEmail, account?.workspace?.id || null);
      if (existing.length >= maxRules) {
        return NextResponse.json(
          {
            success: false,
            code: 'WATCHLIST_LIMIT_REACHED',
            error:
              tier === 'pro'
                ? `Pro Analyst supports up to ${maxRules} email watchlists. Upgrade to Team & API ($129/mo) for 25+ shared team watchlists, webhooks, and scheduled digests.`
                : `Workspace watchlist limit reached (${maxRules} rules). Delete an existing rule first.`,
            upgradeUrl: 'https://sovdash.com/pricing.html#team'
          },
          { status: 403 }
        );
      }
    }

    const saved = await saveWatchlist({
      id: body.id || undefined,
      ownerEmail,
      workspaceId: account?.workspace?.id || '',
      name,
      jurisdictions,
      keywords,
      minSeverity,
      webhookUrl,
      webhookFormat,
      digestSchedule,
      geofencePolygon,
      emailAlerts: body.emailAlerts !== false,
      enabled: body.enabled !== false
    });

    if (account?.workspace) {
      recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: ownerEmail,
        eventType: 'watchlist_saved',
        summary: `Saved shared watchlist "${saved.name}"${webhookUrl ? ' (webhook enabled)' : ''}${geofencePolygon.length >= 3 ? ` (${geofencePolygon.length}-point polygon geofence)` : ''}`,
        metadata: { watchlistId: saved.id, minSeverity, digestSchedule }
      }).catch(() => {});
    }

    const [dbEvents, curatedEvents] = await Promise.all([
      getEvents('90d').catch(() => []),
      Promise.resolve(getStopKillerRobotsSignals() || [])
    ]);
    const initialMatchesCount = matchEventsAgainstWatchlist(saved, [...(curatedEvents || []), ...(dbEvents || [])]).length;

    return NextResponse.json({
      success: true,
      watchlist: saved,
      initialMatchesCount
    });
  } catch (error) {
    console.error('[/api/watchlists POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = extractSessionPayload(request);
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    const emailParam = (searchParams.get('email') || '').trim().toLowerCase();

    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing watchlist id.' }, { status: 400 });
    }

    const ownerEmail = session?.role === 'admin' ? null : (session?.email || emailParam || null);
    if (session?.role !== 'admin' && !ownerEmail) {
      return NextResponse.json({ success: false, error: 'Owner email or session required to delete watchlist.' }, { status: 400 });
    }

    const result = await deleteWatchlist(id, ownerEmail);
    return NextResponse.json({ success: true, deleted: result.deleted });
  } catch (error) {
    console.error('[/api/watchlists DELETE] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

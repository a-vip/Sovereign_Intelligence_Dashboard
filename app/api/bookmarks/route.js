import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import {
  addUserBookmark,
  bulkMoveUserBookmarks,
  bulkRemoveUserBookmarks,
  getUserBookmarks,
  getUserById,
  removeUserBookmark,
  updateUserBookmark
} from '@/lib/db';
import { resolveEffectiveAccountContext } from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

async function resolveBookmarkAccount(request, session) {
  const dbUser = session?.uid ? await getUserById(session.uid).catch(() => null) : null;
  const user = dbUser || {
    id: session.uid || session.email,
    email: session.email,
    role: session.role || 'analyst',
    tier: session.tier || 'free'
  };
  return resolveEffectiveAccountContext(user, { impersonatedTier: extractImpersonatedTier(request, session) });
}

export async function GET(request) {
  try {
    const session = extractSessionPayload(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const [bookmarks, account] = await Promise.all([
      getUserBookmarks(session.email),
      resolveBookmarkAccount(request, session)
    ]);
    return NextResponse.json({
      success: true,
      bookmarks,
      tier: account.tier,
      maxBookmarks: account.entitlements.maxBookmarks,
      bookmarkFoldersEnabled: account.entitlements.bookmarkFoldersEnabled,
      manualExports: account.entitlements.manualExports
    });
  } catch (error) {
    console.error('[/api/bookmarks GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = extractSessionPayload(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    if (!(body.eventId || body.id) || !body.title) {
      return NextResponse.json({ success: false, error: 'eventId and title are required' }, { status: 400 });
    }

    const [existing, account] = await Promise.all([
      getUserBookmarks(session.email),
      resolveBookmarkAccount(request, session)
    ]);
    const cap = account.tier === 'enterprise'
      ? (account.entitlements.maxBookmarks || 100000)
      : (account.entitlements.maxBookmarks ?? 25);
    const isAlreadySaved = existing.some(
      (b) => String(b.eventId || b.id).replace(/^event-/, '') === String(body.eventId || body.id).replace(/^event-/, '')
    );
    if (!isAlreadySaved && existing.length >= cap) {
      return NextResponse.json(
        {
          success: false,
          code: 'BOOKMARK_LIMIT_REACHED',
          used: existing.length,
          limit: cap,
          tier: account.tier,
          error: `Saved archive capacity reached (${existing.length}/${cap} on ${account.entitlements.label}). Upgrade to Pro Analyst (\$29/mo) for 500 saved signals, folders & analyst notes.`,
          upgradeUrl: account.entitlements.upgradeUrl
        },
        { status: 403 }
      );
    }

    const bookmark = await addUserBookmark(session.email, body);
    return NextResponse.json({ success: true, bookmark });
  } catch (error) {
    console.error('[/api/bookmarks POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = extractSessionPayload(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const account = await resolveBookmarkAccount(request, session);

    if (body.action === 'bulk_delete') {
      const res = await bulkRemoveUserBookmarks(session.email, body.eventIds || []);
      return NextResponse.json({ success: true, ...res });
    }

    if (!account.entitlements.bookmarkFoldersEnabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'PRO_REQUIRED',
          error: 'Custom folders, tags, and analyst research notes unlock on Pro Analyst ($29/mo) or Team & API ($129/mo).',
          upgradeUrl: 'https://sovdash.com/pricing.html#pro'
        },
        { status: 403 }
      );
    }

    if (body.action === 'bulk_move') {
      const res = await bulkMoveUserBookmarks(session.email, body.eventIds || [], body.folder || 'Unsorted');
      return NextResponse.json({ success: true, ...res });
    }

    const eventId = body.eventId || body.id;
    if (!eventId) {
      return NextResponse.json({ success: false, error: 'eventId is required' }, { status: 400 });
    }
    const updated = await updateUserBookmark(session.email, eventId, {
      folder: body.folder,
      tags: body.tags,
      notes: body.notes
    });
    return NextResponse.json({ success: true, bookmark: updated });
  } catch (error) {
    console.error('[/api/bookmarks PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = extractSessionPayload(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const eventId = (searchParams.get('eventId') || searchParams.get('id') || '').trim();
    if (!eventId) {
      return NextResponse.json({ success: false, error: 'eventId is required' }, { status: 400 });
    }
    const result = await removeUserBookmark(session.email, eventId);
    return NextResponse.json({ success: true, deleted: result.deleted });
  } catch (error) {
    console.error('[/api/bookmarks DELETE] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

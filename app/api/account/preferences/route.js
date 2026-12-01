import { NextResponse } from 'next/server';
import { extractSessionPayload } from '@/lib/adminAuth';
import { getUserPreferences, initDb, saveUserPreferences } from '@/lib/db';
import { getCrossOriginAccountHeaders } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

const ALLOWED_KEYS = new Set([
  'uiTheme',
  'mapStyle',
  'mapMode',
  'vectorTheme',
  'autoRotate',
  'tickerSpeed',
  'minSeverity',
  'savedViewMode',
  'savedSortBy',
  'compactDigest'
]);

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function GET(request) {
  const headers = getCrossOriginAccountHeaders(request);
  try {
    await initDb();
    const session = extractSessionPayload(request);
    if (!session?.uid) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401, headers });
    }
    const preferences = await getUserPreferences(session.uid);
    return NextResponse.json({ success: true, preferences }, { status: 200, headers });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500, headers });
  }
}

export async function PATCH(request) {
  const headers = getCrossOriginAccountHeaders(request);
  try {
    await initDb();
    const session = extractSessionPayload(request);
    if (!session?.uid) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401, headers });
    }
    const body = await request.json().catch(() => ({}));
    const incoming = body.preferences && typeof body.preferences === 'object' ? body.preferences : body;
    const cleanPatch = {};
    for (const [k, v] of Object.entries(incoming || {})) {
      if (ALLOWED_KEYS.has(k)) cleanPatch[k] = v;
    }
    const current = await getUserPreferences(session.uid);
    const merged = { ...(current || {}), ...cleanPatch };
    const saved = await saveUserPreferences(session.uid, merged);
    return NextResponse.json({ success: true, preferences: saved }, { status: 200, headers });
  } catch (error) {
    console.error('[/api/account/preferences PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500, headers });
  }
}

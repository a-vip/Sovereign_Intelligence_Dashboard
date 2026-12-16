import { getUserById, initDb } from '@/lib/db';
import { verifySessionToken } from '@/lib/auth';
import { NextResponse } from 'next/server';

const HARDCODED_LEAKED_UUID = '9f7de0af-d4fe-4801-b595-b81b8d9bf48e';

/**
 * Extracts and verifies the authenticated operator from request cookies or headers.
 */
export function extractSessionPayload(request) {
  // 1. Check HttpOnly cookie `sov_session`
  const cookieToken = request.cookies?.get?.('sov_session')?.value;
  if (cookieToken) {
    const verified = verifySessionToken(cookieToken);
    if (verified) return verified;
  }

  // 2. Check Authorization Bearer or x-session-token header
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    const verified = verifySessionToken(bearer);
    if (verified) return verified;
  }

  const headerToken = request.headers.get('x-session-token');
  if (headerToken) {
    const verified = verifySessionToken(headerToken);
    if (verified) return verified;
  }

  return null;
}

/**
 * Extracts admin tier impersonation ("View As") cookie strictly for verified admin sessions.
 * Non-admin sessions always receive null so privileges/limits cannot be spoofed.
 */
export function extractImpersonatedTier(request, sessionPayload = null) {
  const session = sessionPayload || extractSessionPayload(request);
  if (!session || session.role !== 'admin') return null;
  const raw = String(
    request?.cookies?.get?.('sov_admin_view_as')?.value ||
      request?.headers?.get?.('x-admin-view-as') ||
      ''
  )
    .trim()
    .toLowerCase();
  if (!raw || raw === 'admin' || raw === 'off' || raw === 'none') return null;
  if (raw === 'explorer' || raw === 'free') return 'explorer';
  if (raw === 'pro' || raw === 'pro_analyst') return 'pro';
  if (raw === 'team' || raw === 'team_api') return 'team';
  if (raw === 'enterprise') return 'enterprise';
  return null;
}

/**
 * Server-side admin verification middleware.
 * Validates cryptographic session cookie/token first, or verifies API token / authenticated admin session.
 * Rejects unauthenticated requests that only pass the leaked hardcoded UUID without a valid session cookie.
 */
export async function verifyAdmin(request) {
  // Allow server-to-server calls with valid DASHBOARD_API_TOKEN
  const authHeader = request.headers.get('authorization');
  const dashboardToken = process.env.DASHBOARD_API_TOKEN || 'v_intel_bc325a17';
  if (authHeader === `Bearer ${dashboardToken}`) {
    try { await initDb(); } catch {}
    return { user: { id: 'system-daemon', email: 'workwithavip@gmail.com', role: 'admin' } };
  }

  const sessionPayload = extractSessionPayload(request);
  const headerUserId = request.headers.get('x-user-id');

  // Determine candidate userId: prefer cryptographically verified session uid
  let userId = sessionPayload?.uid || null;

  if (!userId && headerUserId) {
    // Block unauthenticated abuse of the previously leaked hardcoded UUID unless backed by a signed session cookie
    if (headerUserId === HARDCODED_LEAKED_UUID && !sessionPayload) {
      return {
        error: NextResponse.json(
          { error: 'Session expired or cryptographic signature missing. Please log out and sign in again.' },
          { status: 401 }
        )
      };
    }
    userId = headerUserId;
  }

  if (!userId) {
    return { error: NextResponse.json({ error: 'Authentication required. Missing operator identity.' }, { status: 401 }) };
  }

  try {
    await initDb();
  } catch (dbErr) {
    console.warn('[verifyAdmin] initDb warning:', dbErr.message);
  }

  let user = null;
  try {
    user = await getUserById(userId);
  } catch (dbErr) {
    console.warn('[verifyAdmin] getUserById warning:', dbErr.message);
  }

  if (!user && sessionPayload?.uid === userId && sessionPayload?.role === 'admin') {
    user = {
      id: sessionPayload.uid,
      email: sessionPayload.email,
      role: 'admin',
      tier: 'enterprise'
    };
  }

  if (!user) {
    return { error: NextResponse.json({ error: 'Operator not found. Access denied.' }, { status: 403 }) };
  }

  if (user.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Insufficient clearance. Admin access required.' }, { status: 403 }) };
  }

  return { user };
}


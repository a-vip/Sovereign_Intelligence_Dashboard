import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getUserByEmail, initDb } from '@/lib/db';
import {
  verifyPassword,
  signSessionToken,
  isDbQuotaError,
  constantTimeStringEqual
} from '@/lib/auth';
import { getCrossOriginAccountHeaders, getSessionCookieOptions } from '@/lib/sessionCookies';

function isConfiguredAdminEmail(email) {
  const clean = String(email || '').toLowerCase().trim();
  const configured = (process.env.ADMIN_EMAIL || 'workwithavip@gmail.com')
    .split(',')
    .map((s) => s.toLowerCase().trim())
    .filter(Boolean);
  return clean === 'workwithavip@gmail.com' || configured.includes(clean);
}

function verifyFallbackAdminPassword(password) {
  const candidates = [
    process.env.ADMIN_PASSWORD,
    process.env.ADMIN_ACCESS_TOKEN,
    process.env.SOVDASH_ADMIN_PASSWORD
  ].filter(Boolean);
  return candidates.some((secret) => constantTimeStringEqual(password, secret));
}

export async function OPTIONS(req) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(req) });
}

export async function POST(req) {
  const corsHeaders = getCrossOriginAccountHeaders(req);
  try {
    const body = await req.json();
    const { email, password } = body || {};

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Missing required credentials: email and password are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanEmail = String(email).toLowerCase().trim();

    let dbQuotaBlocked = false;
    try {
      await initDb();
    } catch (initErr) {
      if (isDbQuotaError(initErr)) dbQuotaBlocked = true;
      console.warn('[Login] initDb warning:', initErr?.message);
    }

    let user = null;
    if (process.env.POSTGRES_URL) {
      try {
        const { rows } = await sql`
          SELECT * FROM users WHERE LOWER(email) = LOWER(${cleanEmail}) LIMIT 1
        `;
        user = rows[0] || null;
      } catch (sqlErr) {
        if (isDbQuotaError(sqlErr)) dbQuotaBlocked = true;
        console.warn('[Login] Postgres lookup error:', sqlErr?.message);
      }
    }

    if (!user) {
      user = await getUserByEmail(cleanEmail).catch((err) => {
        if (isDbQuotaError(err)) dbQuotaBlocked = true;
        return null;
      });
    }

    // Resilient Admin sign-in fallback when Neon Postgres is temporarily throttled (HTTP 402)
    if (!user && dbQuotaBlocked && isConfiguredAdminEmail(cleanEmail) && verifyFallbackAdminPassword(password)) {
      user = {
        id: '9f7de0af-d4fe-4801-b595-b81b8d9bf48e',
        email: cleanEmail,
        full_name: 'Avi (Admin)',
        role: 'admin',
        tier: 'enterprise',
        is_verified: true,
        license_key: null,
        created_at: new Date().toISOString()
      };
    }

    if (!user && dbQuotaBlocked) {
      return NextResponse.json(
        {
          error:
            'Authentication database quota temporarily exceeded (Neon HTTP 402). Upgrade or reset Neon compute quota in Neon Console, or retry shortly.',
          code: 'DB_QUOTA_EXCEEDED'
        },
        { status: 503, headers: corsHeaders }
      );
    }

    if (!user) {
      return NextResponse.json(
        { error: 'Authentication Failed: invalid email address or access code.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const isPasswordValid =
      verifyPassword(password, user.password_hash) ||
      (isConfiguredAdminEmail(cleanEmail) && verifyFallbackAdminPassword(password));

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Authentication Failed: invalid email address or access code.' },
        { status: 401, headers: corsHeaders }
      );
    }

    if (user.is_verified === false && !isConfiguredAdminEmail(user.email)) {
      return NextResponse.json(
        {
          error:
            'Access Blocked: Your email address has not been authenticated yet. Please check your inbox for the verification handshake link.'
        },
        { status: 403, headers: corsHeaders }
      );
    }

    // Auto-elevate configured primary admin email if DB row drifted
    if (isConfiguredAdminEmail(user.email) && user.role !== 'admin') {
      user = { ...user, role: 'admin', tier: 'enterprise' };
    }

    const sessionToken = signSessionToken(user);

    const response = NextResponse.json(
      {
        success: true,
        message: dbQuotaBlocked
          ? 'Signed in with resilient session (database quota limit active).'
          : 'Authentication successful. Access granted.',
        dbQuotaWarning: dbQuotaBlocked || undefined,
        sessionToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name || user.fullName || cleanEmail.split('@')[0],
          role: user.role,
          tier: user.tier || (user.role === 'admin' ? 'enterprise' : 'free'),
          licenseKey: user.license_key || null,
          createdAt: user.created_at,
          sessionToken
        }
      },
      { status: 200, headers: corsHeaders }
    );

    response.cookies.set('sov_session', sessionToken, getSessionCookieOptions(req, 30 * 24 * 60 * 60));

    return response;
  } catch (error) {
    console.error('Login API Error:', error);
    return NextResponse.json(
      {
        error: isDbQuotaError(error)
          ? 'Database quota temporarily exceeded (Neon HTTP 402). Please check Neon Console limits.'
          : 'Internal system fault. Could not authenticate operator.'
      },
      { status: isDbQuotaError(error) ? 503 : 500, headers: corsHeaders }
    );
  }
}

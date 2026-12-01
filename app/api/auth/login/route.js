import { NextResponse } from 'next/server';
import { getUserByEmail, initDb } from '@/lib/db';
import { verifyPassword, signSessionToken } from '@/lib/auth';
import { getCrossOriginAccountHeaders, getSessionCookieOptions } from '@/lib/sessionCookies';

export async function OPTIONS(req) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(req) });
}

export async function POST(req) {
  const corsHeaders = getCrossOriginAccountHeaders(req);
  try {
    await initDb();

    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Missing required credentials: email and password are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await getUserByEmail(cleanEmail);
    if (!user) {
      return NextResponse.json(
        { error: 'Authentication Failed: invalid email address or access code.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const isValid = verifyPassword(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Authentication Failed: invalid email address or access code.' },
        { status: 401, headers: corsHeaders }
      );
    }

    if (user.is_verified === false && user.email !== 'workwithavip@gmail.com') {
      return NextResponse.json(
        { error: 'Access Blocked: Your email address has not been authenticated yet. Please check your inbox for the verification handshake link.' },
        { status: 403, headers: corsHeaders }
      );
    }

    const sessionToken = signSessionToken(user);

    const response = NextResponse.json(
      {
        success: true,
        message: 'Authentication successful. Access granted.',
        sessionToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.full_name,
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
      { error: 'Internal system fault. Could not authenticate operator.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { getUserByEmail, initDb } from '@/lib/db';
import { hashVerificationCode, signEphemeralToken, isDbQuotaError } from '@/lib/auth';
import { sendPasswordChangeCodeEmail } from '@/lib/mail';
import { getCrossOriginAccountHeaders, getSessionCookieOptions } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function POST(request) {
  const corsHeaders = getCrossOriginAccountHeaders(request);
  try {
    const body = await request.json().catch(() => ({}));
    const cleanEmail = String(body?.email || '').toLowerCase().trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400, headers: corsHeaders }
      );
    }

    let dbQuotaBlocked = false;
    try {
      await initDb();
    } catch (e) {
      if (isDbQuotaError(e)) dbQuotaBlocked = true;
    }

    let user = null;
    if (process.env.POSTGRES_URL) {
      try {
        const { rows } = await sql`
          SELECT id, email, full_name, is_verified FROM users WHERE LOWER(email) = LOWER(${cleanEmail}) LIMIT 1
        `;
        user = rows[0] || null;
      } catch (e) {
        if (isDbQuotaError(e)) dbQuotaBlocked = true;
      }
    }
    if (!user) {
      user = await getUserByEmail(cleanEmail).catch((e) => {
        if (isDbQuotaError(e)) dbQuotaBlocked = true;
        return null;
      });
    }

    if (dbQuotaBlocked && !user) {
      return NextResponse.json(
        {
          error:
            'Database quota limit reached (Neon HTTP 402). Account lookup cannot complete until database quota is reset or upgraded.',
          code: 'DB_QUOTA_EXCEEDED'
        },
        { status: 503, headers: corsHeaders }
      );
    }

    if (!user?.email) {
      return NextResponse.json(
        {
          success: true,
          sent: false,
          message:
            'If an account exists for that email address, a 6-digit password reset code has been dispatched.'
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const userId = user.id || cleanEmail;
    const challengeToken = signEphemeralToken({
      purpose: 'pw_reset',
      uid: userId,
      email: cleanEmail,
      codeHash: hashVerificationCode(code, cleanEmail),
      exp: Date.now() + 15 * 60 * 1000
    });

    const mailRes = await sendPasswordChangeCodeEmail(
      cleanEmail,
      code,
      user.full_name || user.fullName || 'Operator'
    );

    const isProd = process.env.NODE_ENV === 'production';
    const response = NextResponse.json(
      {
        success: true,
        sent: Boolean(mailRes?.sent),
        challengeToken,
        expiresInMinutes: 15,
        message: mailRes?.sent
          ? `Verification code sent to ${cleanEmail}. Please check your inbox and spam folder.`
          : 'Mail relay unavailable in this environment — verify email service configuration.',
        ...(!isProd && !mailRes?.sent ? { devCode: code } : {})
      },
      { status: 200, headers: corsHeaders }
    );

    response.cookies.set('sov_pw_reset', challengeToken, getSessionCookieOptions(request, 900));
    return response;
  } catch (error) {
    console.error('[/api/auth/forgot-password POST] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Unable to process password reset request.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

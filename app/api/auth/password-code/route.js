import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { extractSessionPayload } from '@/lib/adminAuth';
import { hashVerificationCode, signEphemeralToken } from '@/lib/auth';
import { getUserByEmail, getUserById, initDb } from '@/lib/db';
import { sendPasswordChangeCodeEmail } from '@/lib/mail';
import { getSessionCookieOptions } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

function maskEmail(email) {
  const clean = String(email || '').trim();
  const at = clean.indexOf('@');
  if (at <= 1) return clean;
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}

export async function POST(request) {
  try {
    await initDb();
    const session = extractSessionPayload(request);
    if (!session?.uid && !session?.email) {
      return NextResponse.json({ error: 'Please sign in first to request a password change code.' }, { status: 401 });
    }

    const user =
      (session.uid ? await getUserById(session.uid).catch(() => null) : null) ||
      (session.email ? await getUserByEmail(session.email).catch(() => null) : null);

    if (!user?.email) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const challengeToken = signEphemeralToken({
      purpose: 'pw_change',
      uid: user.id,
      email: user.email,
      codeHash: hashVerificationCode(code, user.id),
      exp: Date.now() + 15 * 60 * 1000
    });

    const mailRes = await sendPasswordChangeCodeEmail(
      user.email,
      code,
      user.full_name || user.fullName || 'Operator'
    );

    const isProd = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({
      success: true,
      sent: Boolean(mailRes?.sent),
      maskedEmail: maskEmail(user.email),
      expiresInMinutes: 15,
      ...(!isProd && !mailRes?.sent ? { devCode: code } : {})
    });

    response.cookies.set('sov_pw_challenge', challengeToken, getSessionCookieOptions(request, 900));
    return response;
  } catch (error) {
    console.error('[password-code POST] Error:', error);
    return NextResponse.json({ error: error.message || 'Could not send confirmation code.' }, { status: 500 });
  }
}

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { initDb, getUserByEmail } from '@/lib/db';
import {
  hashPassword,
  hashVerificationCode,
  verifyEphemeralToken,
  isDbQuotaError
} from '@/lib/auth';
import { clearCookieAcrossScopes, getCrossOriginAccountHeaders } from '@/lib/sessionCookies';

export const dynamic = 'force-dynamic';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function POST(request) {
  const corsHeaders = getCrossOriginAccountHeaders(request);
  try {
    const body = await request.json().catch(() => ({}));
    const cleanEmail = String(body?.email || '').toLowerCase().trim();
    const code = String(body?.code || '').trim();
    const newPassword = String(body?.newPassword || '');
    const challengeToken =
      String(body?.challengeToken || '').trim() ||
      request.cookies?.get?.('sov_pw_reset')?.value ||
      '';

    if (!cleanEmail || !code || !newPassword) {
      return NextResponse.json(
        { error: 'Email, 6-digit verification code, and new password are required.' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (newPassword.trim().length < 8) {
      return NextResponse.json(
        { error: 'New password must be at least 8 characters long.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const challenge = verifyEphemeralToken(challengeToken);
    if (
      !challenge ||
      challenge.purpose !== 'pw_reset' ||
      challenge.email !== cleanEmail ||
      !challenge.codeHash
    ) {
      return NextResponse.json(
        { error: 'Reset code expired or invalid. Please request a fresh verification code.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const providedHash = hashVerificationCode(code, cleanEmail);
    const a = Buffer.from(providedHash, 'hex');
    const b = Buffer.from(challenge.codeHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json(
        { error: 'Incorrect 6-digit confirmation code. Please check your email and try again.' },
        { status: 401, headers: corsHeaders }
      );
    }

    const newHash = hashPassword(newPassword.trim());

    try {
      await initDb();
    } catch (e) {
      if (isDbQuotaError(e)) {
        return NextResponse.json(
          {
            error:
              'Database quota limit reached (Neon HTTP 402). Password update cannot be persisted until Neon quota is reset or upgraded.',
            code: 'DB_QUOTA_EXCEEDED'
          },
          { status: 503, headers: corsHeaders }
        );
      }
    }

    if (process.env.POSTGRES_URL) {
      try {
        const result = await sql`
          UPDATE users
          SET password_hash = ${newHash}, is_verified = TRUE
          WHERE LOWER(email) = LOWER(${cleanEmail})
          RETURNING id, email
        `;
        if (!result?.rows?.length) {
          return NextResponse.json(
            { error: 'No account found matching that email address.' },
            { status: 404, headers: corsHeaders }
          );
        }
      } catch (sqlErr) {
        if (isDbQuotaError(sqlErr)) {
          return NextResponse.json(
            {
              error:
                'Database quota limit reached (Neon HTTP 402). Please upgrade or reset Neon compute quota before updating your password.',
              code: 'DB_QUOTA_EXCEEDED'
            },
            { status: 503, headers: corsHeaders }
          );
        }
        throw sqlErr;
      }
    } else {
      const localPath = path.resolve('users-local.json');
      const existing = fs.existsSync(localPath) ? JSON.parse(fs.readFileSync(localPath, 'utf8')) : [];
      const idx = existing.findIndex((u) => String(u.email || '').toLowerCase().trim() === cleanEmail);
      if (idx === -1) {
        return NextResponse.json({ error: 'Account not found.' }, { status: 404, headers: corsHeaders });
      }
      existing[idx].password_hash = newHash;
      existing[idx].is_verified = true;
      fs.writeFileSync(localPath, JSON.stringify(existing, null, 2), 'utf8');
    }

    const response = NextResponse.json(
      {
        success: true,
        message: 'Password updated cleanly in the database. You can now sign in with your new password.'
      },
      { status: 200, headers: corsHeaders }
    );

    clearCookieAcrossScopes(response, request, 'sov_pw_reset');
    return response;
  } catch (error) {
    console.error('[/api/auth/reset-password POST] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Could not reset password.' },
      { status: 500, headers: corsHeaders }
    );
  }
}

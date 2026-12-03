import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { initDb, updateUser } from '@/lib/db';
import {
  hashPassword,
  hashVerificationCode,
  verifyEphemeralToken,
  verifyPassword
} from '@/lib/auth';
import { clearCookieAcrossScopes } from '@/lib/sessionCookies';
import { sql } from '@vercel/postgres';

export async function POST(req) {
  try {
    await initDb();

    const body = await req.json();
    const { userId, fullName, email, currentPassword, newPassword, verificationCode } = body;

    if (!userId) {
      return NextResponse.json({ error: 'Missing required parameter: userId.' }, { status: 400 });
    }

    let user;
    if (!process.env.POSTGRES_URL) {
      const fs = require('fs');
      const path = require('path');
      const LOCAL_USERS_FILE = path.resolve('users-local.json');
      if (fs.existsSync(LOCAL_USERS_FILE)) {
        const localUsers = JSON.parse(fs.readFileSync(LOCAL_USERS_FILE, 'utf8'));
        user = localUsers.find((u) => u.id === userId);
      }
    } else {
      const { rows } = await sql`SELECT * FROM users WHERE id = ${userId}`;
      user = rows[0];
    }

    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    let verifiedByEmailCode = false;

    if (newPassword && verificationCode && !currentPassword) {
      const challengeCookie = req.cookies?.get?.('sov_pw_challenge')?.value;
      const challenge = verifyEphemeralToken(challengeCookie);
      if (
        !challenge ||
        challenge.purpose !== 'pw_change' ||
        challenge.uid !== user.id ||
        !challenge.codeHash
      ) {
        return NextResponse.json(
          { error: 'Confirmation code expired or missing. Please request a new confirmation code.' },
          { status: 401 }
        );
      }

      const providedHash = hashVerificationCode(verificationCode, user.id);
      const a = Buffer.from(providedHash, 'hex');
      const b = Buffer.from(challenge.codeHash, 'hex');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { error: 'Incorrect confirmation code. Please check your email and try again.' },
          { status: 401 }
        );
      }
      verifiedByEmailCode = true;
    } else if (fullName || email || newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: 'Current password or email confirmation code is required.' },
          { status: 400 }
        );
      }

      const isValid = verifyPassword(currentPassword, user.password_hash || user.passwordHash);
      if (!isValid) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
      }
    }

    const updateData = {};
    if (fullName) updateData.fullName = fullName.trim();
    if (email && email.toLowerCase().trim() !== user.email) {
      updateData.email = email.toLowerCase().trim();
    }
    if (newPassword) {
      if (newPassword.trim().length < 6) {
        return NextResponse.json(
          { error: 'New password must be at least 6 characters long.' },
          { status: 400 }
        );
      }
      updateData.passwordHash = hashPassword(newPassword.trim());
    }

    const updatedUser = await updateUser(userId, updateData);

    const response = NextResponse.json(
      {
        success: true,
        message: newPassword ? 'Password updated successfully.' : 'Account details updated successfully.',
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          fullName: updatedUser.fullName || updatedUser.full_name,
          role: updatedUser.role,
          createdAt: updatedUser.createdAt || updatedUser.created_at
        }
      },
      { status: 200 }
    );

    if (verifiedByEmailCode) {
      clearCookieAcrossScopes(response, req, 'sov_pw_challenge');
    }

    return response;
  } catch (error) {
    console.error('Update Account API Error:', error);
    return NextResponse.json(
      { error: error.message || 'Could not update account settings.' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { redeemLicenseKey } from '../../../../lib/db.js';
import { signSessionToken } from '../../../../lib/auth.js';
import { getCrossOriginAccountHeaders, getSessionCookieOptions } from '../../../../lib/sessionCookies.js';

export async function OPTIONS(request) {
  return new NextResponse(null, { status: 204, headers: getCrossOriginAccountHeaders(request) });
}

export async function POST(request) {
  const corsHeaders = getCrossOriginAccountHeaders(request);
  try {
    const body = await request.json();
    const { email, licenseKey } = body || {};

    if (!licenseKey || typeof licenseKey !== 'string') {
      return NextResponse.json(
        { error: 'Please provide a valid Sovereign License Key (e.g. SOV-XXXX-XXXX-XXXX).' },
        { status: 400, headers: corsHeaders }
      );
    }

    const result = await redeemLicenseKey(email || '', licenseKey);
    const { license, user } = result;

    let sessionToken = null;
    const responsePayload = {
      success: true,
      tier: license.plan || 'pro',
      licenseKey: license.license_key,
      email: license.email,
      user: user
        ? {
            id: user.id,
            email: user.email,
            fullName: user.full_name || user.fullName,
            role: user.role,
            tier: user.tier || license.plan || 'pro',
            licenseKey: user.license_key || license.license_key
          }
        : null
    };

    if (responsePayload.user) {
      sessionToken = signSessionToken(responsePayload.user);
      responsePayload.user.sessionToken = sessionToken;
    }

    const response = NextResponse.json(responsePayload, { status: 200, headers: corsHeaders });

    if (sessionToken) {
      response.cookies.set('sov_session', sessionToken, getSessionCookieOptions(request, 30 * 24 * 60 * 60));
    }

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'License verification failed.' },
      { status: 400, headers: corsHeaders }
    );
  }
}

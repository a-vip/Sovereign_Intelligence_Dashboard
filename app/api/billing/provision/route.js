import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createOrUpdateLicense } from '../../../../lib/db.js';
import { provisionTeamWorkspace } from '../../../../lib/teamWorkspaceDb.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      email,
      licenseKey,
      plan = 'pro',
      billingPeriod = 'monthly',
      extraSeats = 0,
      seatLimit = null,
      amount = 2900,
      paymentIntentId = null
    } = body || {};

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Valid operator email is required for license provisioning.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    let finalKey = (licenseKey || '').trim().toUpperCase();
    if (!finalKey || !finalKey.startsWith('SOV-')) {
      const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
      finalKey = `SOV-${seg()}-${seg()}-${seg()}`;
    }

    const rawPlan = String(plan || 'pro').toLowerCase();
    const isTeam = rawPlan.includes('team') || rawPlan.includes('api');
    const isEnt = rawPlan.includes('ent');
    const resolvedSeats =
      Number(seatLimit) ||
      (isTeam ? 5 + Math.max(0, parseInt(extraSeats, 10) || 0) : isEnt ? 25 : 1);

    const record = await createOrUpdateLicense({
      licenseKey: finalKey,
      email: email.trim().toLowerCase(),
      plan,
      billingPeriod,
      seatLimit: resolvedSeats,
      amount,
      paymentIntentId
    });

    let workspace = null;
    if (record.plan === 'team' || record.plan === 'enterprise') {
      workspace = await provisionTeamWorkspace({
        ownerEmail: record.email,
        licenseKey: finalKey,
        plan: record.plan,
        seatLimit: resolvedSeats
      }).catch(() => null);
    }

    return NextResponse.json(
      {
        success: true,
        licenseKey: finalKey,
        email: record.email,
        plan: record.plan,
        billingPeriod: record.billing_period || billingPeriod,
        seatLimit: resolvedSeats,
        workspaceId: workspace?.id || null,
        status: 'active'
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error('[Billing Provision Error]:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to provision license.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { getSiteSettings, saveSiteSettings } from '@/lib/siteSettingsDb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;
  try {
    const settings = await getSiteSettings();
    return NextResponse.json({ success: true, settings, postgresConnected: true });
  } catch (err) {
    return NextResponse.json({
      success: true,
      settings: {},
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Database quota reached; showing default site settings.'
    });
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;
  try {
    const body = await request.json();
    const settings = await saveSiteSettings(body);
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

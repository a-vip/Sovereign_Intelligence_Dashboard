import { NextResponse } from 'next/server';
import { getSiteSettings } from '@/lib/siteSettingsDb';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const s = await getSiteSettings();
    return NextResponse.json(
      {
        ga4MeasurementId: s.ga4MeasurementId || '',
        gtmContainerId: s.gtmContainerId || '',
        gscVerificationToken: s.gscVerificationToken || '',
        cloudflareBeaconToken: s.cloudflareBeaconToken || '',
        plausibleDomain: s.plausibleDomain || '',
        telegramChannelUrl: s.telegramChannelUrl || ''
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch {
    return NextResponse.json({ ga4MeasurementId: '', gtmContainerId: '', gscVerificationToken: '', cloudflareBeaconToken: '', plausibleDomain: '', telegramChannelUrl: '' });
  }
}

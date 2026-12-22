import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { getDiagnosticAnomalies } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const anomalies = await getDiagnosticAnomalies();
    return NextResponse.json({ success: true, anomalies, postgresConnected: true });
  } catch (error) {
    console.warn('Admin diagnostics GET DB fallback:', error?.message || error);
    return NextResponse.json({
      success: true,
      anomalies: [],
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Database quota reached; diagnostics unavailable until quota resets.'
    });
  }
}

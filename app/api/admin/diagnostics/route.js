import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { getDiagnosticAnomalies } from '@/lib/db';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';

export const dynamic = 'force-dynamic';

function buildSnapshotAnomalies() {
  try {
    const events = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
    const anomalies = [];
    const seenUrls = new Map();

    for (const ev of events) {
      const title = String(ev?.title || '');
      const loc = String(ev?.location || '');
      const mediaArr = Array.isArray(ev?.details?.media) ? ev.details.media : Array.isArray(ev?.media) ? ev.media : [];
      const flags = [];

      if (title.endsWith('...')) flags.push('truncated_title');
      if (mediaArr.length === 0) flags.push('missing_media');
      if (loc === 'United States' && /\b(cuba|havana|ukraine|kyiv|iran|tehran|israel|gaza|lebanon|beirut|yemen|red sea|china|taiwan|russia|moscow|sudan)\b/i.test(title)) {
        flags.push('misgeocoded_target');
      }
      if (ev?.category === 'Conflict' && Number(ev?.severity || 2) < 4 && /\b(strike|airstrike|attack|missile|bomb|shipyard|diplomatic relations)\b/i.test(title)) {
        flags.push('low_severity_conflict');
      }
      const normUrl = String(ev?.url || '').split('?')[0].toLowerCase();
      if (normUrl) {
        if (seenUrls.has(normUrl)) flags.push('duplicate_url');
        else seenUrls.set(normUrl, true);
      }

      if (flags.length > 0) {
        anomalies.push({
          ...ev,
          source_table: 'sigint_events',
          anomaly_flags: flags,
          anomaly_reason: flags.join(', ')
        });
      }
    }
    return anomalies.slice(0, 120);
  } catch {
    return [];
  }
}

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const anomalies = await getDiagnosticAnomalies();
    return NextResponse.json({ success: true, anomalies, postgresConnected: true });
  } catch (error) {
    console.warn('Admin diagnostics GET DB fallback:', error?.message || error);
    const snapAnomalies = buildSnapshotAnomalies();
    return NextResponse.json({
      success: true,
      anomalies: snapAnomalies,
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: `Database quota reached; showing ${snapAnomalies.length} live snapshot diagnostic flags.`
    });
  }
}

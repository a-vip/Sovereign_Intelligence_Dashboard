import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { listSocialSources, createSocialSource, updateSocialSource, deleteSocialSource } from '@/lib/socialSourcesDb';
import { ingestEnabledSocialSources } from '@/lib/socialOsintIngestor';
import { clearRouteCache } from '@/lib/cache';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';

export const dynamic = 'force-dynamic';

function annotateWithSnapshotStats(sources = []) {
  try {
    const events = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
    const counts = new Map();
    const latest = new Map();
    for (const ev of events) {
      const h = String(ev?.details?.socialHandle || ev?.source || '').replace(/^@/, '').toLowerCase().trim();
      if (!h) continue;
      counts.set(h, (counts.get(h) || 0) + 1);
      const ts = ev?.original_post_time || ev?.timestamp || null;
      if (ts && (!latest.get(h) || Date.parse(ts) > Date.parse(latest.get(h)))) {
        latest.set(h, ts);
      }
    }
    return sources.map((s) => {
      const key = String(s.handle || '').toLowerCase();
      return {
        ...s,
        last_post_count: s.last_post_count || counts.get(key) || 0,
        last_synced_at: s.last_synced_at || latest.get(key) || null
      };
    });
  } catch {
    return sources;
  }
}

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const rawSources = await listSocialSources();
    const sources = annotateWithSnapshotStats(rawSources);
    const blueskyCount = sources.filter((s) => Boolean(s.bluesky_handle)).length;
    const telegramCount = sources.filter((s) => Boolean(s.telegram_channel)).length;
    return NextResponse.json({
      success: true,
      total: sources.length,
      blueskyCount,
      telegramCount,
      sources,
      postgresConnected: true
    });
  } catch (err) {
    const fallback = annotateWithSnapshotStats(await listSocialSources().catch(() => []));
    return NextResponse.json({
      success: true,
      total: fallback.length,
      blueskyCount: fallback.filter((s) => Boolean(s.bluesky_handle)).length,
      telegramCount: fallback.filter((s) => Boolean(s.telegram_channel)).length,
      sources: fallback,
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Database quota reached; showing built-in X/Bluesky/Telegram OSINT catalog synced with live snapshot stats.'
    });
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || '';
    if (action === 'sync') {
      const result = await ingestEnabledSocialSources({ persistToDb: true, maxHandles: 24 });
      clearRouteCache();
      return NextResponse.json({ success: true, ...result });
    }

    const body = await request.json();
    const created = await createSocialSource(body);
    return NextResponse.json({ success: true, source: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PATCH(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { id, ...patch } = body;
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    const updated = await updateSocialSource(id, patch);
    return NextResponse.json({ success: true, source: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    let targetId = id;
    if (!targetId) {
      try {
        const body = await request.json();
        targetId = body?.id;
      } catch {}
    }
    if (!targetId) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    await deleteSocialSource(targetId);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

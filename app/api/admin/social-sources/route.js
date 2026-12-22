import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { listSocialSources, createSocialSource, updateSocialSource, deleteSocialSource } from '@/lib/socialSourcesDb';
import { ingestEnabledSocialSources } from '@/lib/socialOsintIngestor';
import { clearRouteCache } from '@/lib/cache';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const sources = await listSocialSources();
    return NextResponse.json({ success: true, total: sources.length, sources, postgresConnected: true });
  } catch (err) {
    return NextResponse.json({
      success: true,
      total: 0,
      sources: [],
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Database quota reached; social sources paused until quota resets.'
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

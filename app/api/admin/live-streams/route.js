import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import {
  listCustomLiveStreams,
  parseAndVerifyStreamUrl,
  saveCustomLiveStream,
  updateCustomLiveStream,
  deleteCustomLiveStream
} from '@/lib/customLiveStreamsDb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const streams = await listCustomLiveStreams();
    return NextResponse.json({
      success: true,
      total: streams.length,
      builtInCount: 60,
      streams
    });
  } catch (err) {
    return NextResponse.json({
      success: true,
      total: 0,
      builtInCount: 60,
      streams: [],
      notice: `Fallback read: ${err.message}`
    });
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || '';
    const body = await request.json();

    if (action === 'verify' || body?.verifyOnly) {
      const result = await parseAndVerifyStreamUrl(body?.url);
      return NextResponse.json({ success: result.valid, verification: result }, { status: result.valid ? 200 : 400 });
    }

    const rawUrl = String(body?.sourceUrl || body?.url || body?.hlsUrl || '').trim();
    const verification = await parseAndVerifyStreamUrl(rawUrl);
    if (!verification.valid) {
      return NextResponse.json({ success: false, error: verification.error, verification }, { status: 400 });
    }

    const saved = await saveCustomLiveStream({
      name: body?.name || verification.authorName || verification.title || 'Custom Live Feed',
      country: body?.country || (verification.streamType === 'hls' ? 'Direct HLS Stream' : 'Custom Live Cam'),
      flag: body?.flag || (verification.streamType === 'hls' ? '📡' : '🌍'),
      region: body?.region || 'Global',
      color: body?.color || '#38bdf8',
      streamType: verification.streamType,
      channelId: verification.channelId || null,
      videoId: verification.videoId || null,
      hlsUrl: verification.hlsUrl || null,
      sourceUrl: rawUrl,
      watchUrl: verification.watchUrl,
      authorName: verification.authorName || null,
      authorUrl: verification.authorUrl || null,
      enabled: body?.enabled !== undefined ? Boolean(body.enabled) : true
    });

    return NextResponse.json({
      success: true,
      ...saved,
      verification
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function PATCH(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { id, ...patch } = body || {};
    if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

    if (patch.url && !patch.hlsUrl && !patch.channelId) {
      const v = await parseAndVerifyStreamUrl(patch.url);
      if (!v.valid) return NextResponse.json({ error: v.error }, { status: 400 });
      patch.streamType = v.streamType;
      patch.channelId = v.channelId || null;
      patch.videoId = v.videoId || null;
      patch.hlsUrl = v.hlsUrl || null;
      patch.sourceUrl = patch.url;
      patch.authorName = v.authorName || null;
      patch.authorUrl = v.authorUrl || null;
    }

    const res = await updateCustomLiveStream(id, patch);
    if (res.error) return NextResponse.json({ error: res.error }, { status: res.status || 400 });
    return NextResponse.json({ success: true, ...res });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    let targetId = searchParams.get('id');
    if (!targetId) {
      try {
        const body = await request.json();
        targetId = body?.id;
      } catch {}
    }
    if (!targetId) return NextResponse.json({ error: 'id is required' }, { status: 400 });
    const res = await deleteCustomLiveStream(targetId);
    return NextResponse.json({ success: true, ...res });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

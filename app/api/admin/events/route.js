import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { getAllEvents, updateEvent, archiveEvent, deleteEventPermanently } from '@/lib/db';
import { clearRouteCache } from '@/lib/cache';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function loadSnapshotEvents(page, limit, search) {
  try {
    const p = path.resolve('data/liveSignalsSnapshot.json');
    if (!fs.existsSync(p)) return { events: [], total: 0, page, limit };
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    let list = Array.isArray(raw) ? raw : Array.isArray(raw?.events) ? raw.events : [];
    const q = String(search || '').trim().toLowerCase();
    if (q) {
      list = list.filter((e) => `${e.title || ''} ${e.category || ''} ${e.location || ''} ${e.source || ''}`.toLowerCase().includes(q));
    }
    const start = Math.max(0, (page - 1) * limit);
    return {
      events: list.slice(start, start + limit),
      total: list.length,
      page,
      limit,
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Neon Postgres quota reached; showing read-only liveSignalsSnapshot.json until quota resets.'
    };
  } catch {
    return { events: [], total: 0, page, limit, postgresConnected: false, readOnlySnapshot: true };
  }
}

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '50');
  const search = searchParams.get('search') || '';

  try {
    const result = await getAllEvents(page, limit, search);
    return NextResponse.json({ ...result, postgresConnected: true });
  } catch (error) {
    console.warn('Admin events GET DB fallback:', error?.message || error);
    return NextResponse.json(loadSnapshotEvents(page, limit, search));
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    
    // Generate a unique high-precision ID if not provided
    const id = body.id || 'evt-' + Date.now();
    
    const fields = {
      title: body.title || 'Untitled Signal',
      category: body.category || 'Political',
      severity: parseInt(body.severity) || 1,
      location: body.location || 'Global',
      lat: parseFloat(body.lat) || 0.0,
      lon: parseFloat(body.lon) || 0.0,
      url: body.url || '',
      summary: body.summary || '',
      status: body.status || 'draft',
      timestamp: body.timestamp || new Date().toISOString()
    };

    const created = await updateEvent(id, fields);
    clearRouteCache();
    return NextResponse.json({ success: true, event: created }, { status: 201 });
  } catch (error) {
    console.error('Admin events POST error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { id, ...fields } = body;

    if (!id) {
      return NextResponse.json({ error: 'Event ID is required' }, { status: 400 });
    }

    const lastEditedBy = auth.user?.email || auth.user?.id || 'admin';
    const updated = await updateEvent(id, { ...fields, last_edited_by: lastEditedBy });
    clearRouteCache();
    return NextResponse.json({ success: true, event: updated });
  } catch (error) {
    console.error('Admin events PATCH error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { id, permanent, title, url } = body;

    if (!id) {
      return NextResponse.json({ error: 'Event ID is required' }, { status: 400 });
    }

    let result;
    if (permanent) {
      result = await deleteEventPermanently(id, title, url);
    } else {
      result = await archiveEvent(id, auth.user.email, title, url);
    }
    clearRouteCache();
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Admin events DELETE error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

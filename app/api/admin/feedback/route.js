import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import { getAllSuggestions, deleteSuggestion } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const result = await getAllSuggestions(page, limit);
    return NextResponse.json({ ...result, postgresConnected: true });
  } catch (error) {
    console.warn('Admin feedback GET DB fallback:', error?.message || error);
    return NextResponse.json({
      suggestions: [],
      total: 0,
      page: 1,
      limit: 50,
      postgresConnected: false,
      readOnlySnapshot: true,
      notice: 'Database quota reached; feedback queue paused until quota resets.'
    });
  }
}

export async function DELETE(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json();
    const { id } = body;

    if (!id) {
      return NextResponse.json({ error: 'Feedback ID is required' }, { status: 400 });
    }

    const result = await deleteSuggestion(id);
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Admin feedback DELETE error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

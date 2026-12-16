import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { verifyAdmin } from '@/lib/adminAuth';
import { listSocialSources } from '@/lib/socialSourcesDb';
import { getSiteSettings } from '@/lib/siteSettingsDb';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const [socialSources, siteSettings] = await Promise.all([
      listSocialSources().catch(() => []),
      getSiteSettings().catch(() => ({}))
    ]);

    if (!process.env.POSTGRES_URL) {
      return NextResponse.json({
        success: true,
        postgresConnected: false,
        kpis: {
          totalEvents: 0,
          events24h: 0,
          events7d: 0,
          eventsWithMedia: 0,
          totalUsers: 0,
          totalBookmarks: 0,
          pendingFeedback: 0,
          enabledSocialHandles: socialSources.filter((s) => s.enabled).length,
          totalSocialHandles: socialSources.length
        },
        dailySeries: [],
        categoryBreakdown: [],
        tierBreakdown: [],
        topSources: [],
        siteSettings
      });
    }

    const [
      evStatsRes,
      userStatsRes,
      bmCountRes,
      fbCountRes,
      dailyRes,
      catRes,
      tierRes,
      topSrcRes
    ] = await Promise.all([
      sql`
        SELECT
          COUNT(*)::int AS total_events,
          COUNT(*) FILTER (WHERE COALESCE(original_post_time, created_at) >= NOW() - INTERVAL '24 hours')::int AS events_24h,
          COUNT(*) FILTER (WHERE COALESCE(original_post_time, created_at) >= NOW() - INTERVAL '7 days')::int AS events_7d,
          COUNT(*) FILTER (WHERE jsonb_array_length(COALESCE(details->'media', '[]'::jsonb)) > 0)::int AS events_with_media
        FROM sigint_events
        WHERE COALESCE(status, 'published') != 'archived';
      `.catch(() => ({ rows: [{}] })),
      sql`
        SELECT COUNT(*)::int AS total_users
        FROM users;
      `.catch(() => ({ rows: [{ total_users: 0 }] })),
      sql`
        SELECT COUNT(*)::int AS total_bookmarks
        FROM user_bookmarks;
      `.catch(() => ({ rows: [{ total_bookmarks: 0 }] })),
      sql`
        SELECT COUNT(*)::int AS pending_feedback
        FROM suggestions;
      `.catch(() => ({ rows: [{ pending_feedback: 0 }] })),
      sql`
        SELECT
          TO_CHAR(DATE_TRUNC('day', COALESCE(original_post_time, created_at)), 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS count
        FROM sigint_events
        WHERE COALESCE(original_post_time, created_at) >= NOW() - INTERVAL '14 days'
          AND COALESCE(status, 'published') != 'archived'
        GROUP BY 1
        ORDER BY 1 ASC;
      `.catch(() => ({ rows: [] })),
      sql`
        SELECT COALESCE(category, 'Uncategorized') AS category, COUNT(*)::int AS count
        FROM sigint_events
        WHERE COALESCE(status, 'published') != 'archived'
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 8;
      `.catch(() => ({ rows: [] })),
      sql`
        SELECT COALESCE(NULLIF(tier, ''), role, 'explorer') AS tier, COUNT(*)::int AS count
        FROM users
        GROUP BY 1
        ORDER BY count DESC;
      `.catch(() => ({ rows: [] })),
      sql`
        SELECT COALESCE(NULLIF(details->>'source', ''), 'Sovereign OSINT') AS source, COUNT(*)::int AS count
        FROM sigint_events
        WHERE COALESCE(original_post_time, created_at) >= NOW() - INTERVAL '14 days'
          AND COALESCE(status, 'published') != 'archived'
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 8;
      `.catch(() => ({ rows: [] }))
    ]);

    const ev = evStatsRes.rows?.[0] || {};
    const usr = userStatsRes.rows?.[0] || {};
    const bm = bmCountRes.rows?.[0] || {};
    const fb = fbCountRes.rows?.[0] || {};

    return NextResponse.json({
      success: true,
      postgresConnected: true,
      kpis: {
        totalEvents: Number(ev.total_events || 0),
        events24h: Number(ev.events_24h || 0),
        events7d: Number(ev.events_7d || 0),
        eventsWithMedia: Number(ev.events_with_media || 0),
        totalUsers: Number(usr.total_users || 0),
        totalBookmarks: Number(bm.total_bookmarks || 0),
        pendingFeedback: Number(fb.pending_feedback || 0),
        enabledSocialHandles: socialSources.filter((s) => s.enabled).length,
        totalSocialHandles: socialSources.length
      },
      dailySeries: dailyRes.rows || [],
      categoryBreakdown: catRes.rows || [],
      tierBreakdown: tierRes.rows || [],
      topSources: topSrcRes.rows || [],
      siteSettings
    });
  } catch (err) {
    console.error('[/api/admin/analytics] Error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

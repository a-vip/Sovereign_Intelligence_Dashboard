import { NextResponse } from 'next/server';
import { sql } from '@vercel/postgres';
import { verifyAdmin } from '@/lib/adminAuth';
import { listSocialSources } from '@/lib/socialSourcesDb';
import { getSiteSettings } from '@/lib/siteSettingsDb';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';

export const dynamic = 'force-dynamic';

function buildSnapshotAnalyticsFallback() {
  try {
    const raw = LIVE_SIGNALS_SNAPSHOT || {};
    const events = Array.isArray(raw) ? raw : Array.isArray(raw?.events) ? raw.events : [];
    const now = Date.now();
    const dayMs = 86400000;

    let events24h = 0;
    let events7d = 0;
    let eventsWithMedia = 0;
    let cityLevelCount = 0;
    let newestTs = 0;
    const sevCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const dailyMap = new Map();
    const catMap = new Map();
    const srcMap = new Map();

    for (const ev of events) {
      const tsStr = ev?.original_post_time || ev?.timestamp || '';
      const ts = tsStr ? Date.parse(tsStr) : NaN;
      const hasMedia =
        (Array.isArray(ev?.media) && ev.media.length > 0) ||
        (Array.isArray(ev?.details?.media) && ev.details.media.length > 0);
      if (hasMedia) eventsWithMedia += 1;

      const s = Math.min(5, Math.max(1, Math.round(Number(ev?.severity || 2))));
      sevCounts[s] = (sevCounts[s] || 0) + 1;

      const loc = String(ev?.location || '');
      if (loc.includes(',')) cityLevelCount += 1;

      if (Number.isFinite(ts)) {
        if (ts > newestTs) newestTs = ts;
        const age = now - ts;
        if (age >= 0 && age <= dayMs) events24h += 1;
        if (age >= 0 && age <= 7 * dayMs) events7d += 1;
        if (age >= 0 && age <= 14 * dayMs) {
          const day = new Date(ts).toISOString().slice(0, 10);
          dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
        }
      }

      const cat = String(ev?.category || 'Uncategorized');
      catMap.set(cat, (catMap.get(cat) || 0) + 1);

      const src = String(ev?.details?.source || ev?.source || 'Sovereign OSINT');
      if (Number.isFinite(ts) && now - ts <= 14 * dayMs) {
        srcMap.set(src, (srcMap.get(src) || 0) + 1);
      }
    }

    const totalEvents = events.length;
    return {
      totalEvents,
      events24h,
      events7d,
      eventsWithMedia,
      mediaCoveragePct: totalEvents ? Math.round((eventsWithMedia / totalEvents) * 100) : 0,
      cityLevelPct: totalEvents ? Math.round((cityLevelCount / totalEvents) * 100) : 0,
      severityBreakdown: [1, 2, 3, 4, 5].map((sev) => ({ sev, count: sevCounts[sev] || 0 })),
      latestSignalAt: newestTs > 0 ? new Date(newestTs).toISOString() : null,
      snapshotUpdatedAt: raw?.updatedAt || null,
      rssCount: Array.isArray(raw?.rssItems) ? raw.rssItems.length : 0,
      dailySeries: Array.from(dailyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([day, count]) => ({ day, count })),
      categoryBreakdown: Array.from(catMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([category, count]) => ({ category, count })),
      topSources: Array.from(srcMap.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([source, count]) => ({ source, count }))
    };
  } catch {
    return null;
  }
}

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const [socialSources, siteSettings] = await Promise.all([
      listSocialSources().catch(() => []),
      getSiteSettings().catch(() => ({}))
    ]);

    const snapFallback = buildSnapshotAnalyticsFallback();

    if (!process.env.POSTGRES_URL) {
      return NextResponse.json({
        success: true,
        postgresConnected: false,
        snapshotFallbackUsed: Boolean(snapFallback),
        kpis: {
          totalEvents: snapFallback?.totalEvents || 0,
          events24h: snapFallback?.events24h || 0,
          events7d: snapFallback?.events7d || 0,
          eventsWithMedia: snapFallback?.eventsWithMedia || 0,
          totalUsers: 0,
          totalBookmarks: 0,
          pendingFeedback: 0,
          enabledSocialHandles: socialSources.filter((s) => s.enabled).length,
          totalSocialHandles: socialSources.length,
          blueskyMirrors: socialSources.filter((s) => Boolean(s.bluesky_handle)).length,
          mediaCoveragePct: snapFallback?.mediaCoveragePct || 0,
          cityLevelPct: snapFallback?.cityLevelPct || 0,
          rssCount: snapFallback?.rssCount || 0,
          snapshotUpdatedAt: snapFallback?.snapshotUpdatedAt || null,
          latestSignalAt: snapFallback?.latestSignalAt || null
        },
        severityBreakdown: snapFallback?.severityBreakdown || [],
        dailySeries: snapFallback?.dailySeries || [],
        categoryBreakdown: snapFallback?.categoryBreakdown || [],
        tierBreakdown: [],
        topSources: snapFallback?.topSources || [],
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
      `.catch(() => ({ rows: [{}], failed: true })),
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
    const dbTotal = Number(ev.total_events || 0);
    const useSnapshot = (evStatsRes.failed || dbTotal === 0) && Boolean(snapFallback);
    const usr = userStatsRes.rows?.[0] || {};
    const bm = bmCountRes.rows?.[0] || {};
    const fb = fbCountRes.rows?.[0] || {};

    return NextResponse.json({
      success: true,
      postgresConnected: !evStatsRes.failed,
      snapshotFallbackUsed: useSnapshot,
      kpis: {
        totalEvents: useSnapshot ? snapFallback.totalEvents : dbTotal,
        events24h: useSnapshot ? snapFallback.events24h : Number(ev.events_24h || 0),
        events7d: useSnapshot ? snapFallback.events7d : Number(ev.events_7d || 0),
        eventsWithMedia: useSnapshot ? snapFallback.eventsWithMedia : Number(ev.events_with_media || 0),
        totalUsers: Number(usr.total_users || 0),
        totalBookmarks: Number(bm.total_bookmarks || 0),
        pendingFeedback: Number(fb.pending_feedback || 0),
        enabledSocialHandles: socialSources.filter((s) => s.enabled).length,
        totalSocialHandles: socialSources.length,
        blueskyMirrors: socialSources.filter((s) => Boolean(s.bluesky_handle)).length,
        mediaCoveragePct: snapFallback?.mediaCoveragePct || 0,
        cityLevelPct: snapFallback?.cityLevelPct || 0,
        rssCount: snapFallback?.rssCount || 0,
        snapshotUpdatedAt: snapFallback?.snapshotUpdatedAt || null,
        latestSignalAt: snapFallback?.latestSignalAt || null
      },
      severityBreakdown: snapFallback?.severityBreakdown || [],
      dailySeries: useSnapshot || !(dailyRes.rows?.length) ? (snapFallback?.dailySeries || []) : dailyRes.rows,
      categoryBreakdown: useSnapshot || !(catRes.rows?.length) ? (snapFallback?.categoryBreakdown || []) : catRes.rows,
      tierBreakdown: tierRes.rows || [],
      topSources: useSnapshot || !(topSrcRes.rows?.length) ? (snapFallback?.topSources || []) : topSrcRes.rows,
      siteSettings
    });
  } catch (err) {
    console.error('[/api/admin/analytics] Error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

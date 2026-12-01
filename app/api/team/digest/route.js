import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getEvents, getUserById, getWatchlists, initDb } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { dispatchWatchlistWebhook, matchEventsAgainstWatchlist } from '@/lib/watchlistMatcher';
import { computeAdmiraltyGrade, computeContentHash, normalizeSignalId } from '@/lib/provenance';
import { recordAuditEvent, resolveEffectiveAccountContext } from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

function escHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function resolveContext(request) {
  await initDb();
  const session = extractSessionPayload(request);
  if (!session?.email) {
    return { error: NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 }) };
  }
  const dbUser = session.uid ? await getUserById(session.uid).catch(() => null) : null;
  const user = dbUser || {
    id: session.uid || session.email,
    email: session.email,
    role: session.role || 'analyst',
    tier: session.tier || 'free'
  };
  const account = await resolveEffectiveAccountContext(user, {
    impersonatedTier: extractImpersonatedTier(request, session)
  });
  if (!account.entitlements.scheduledDigestsEnabled) {
    return {
      error: NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error: 'Scheduled Executive Digests & Commercial Unbranded/Co-Branded Briefs require Team & API ($129/mo) or Enterprise Custom.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      )
    };
  }
  return { account };
}

export async function GET(request) {
  try {
    const auth = await resolveContext(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get('format') || 'json').toLowerCase();
    const span = searchParams.get('span') === 'daily' ? '7d' : '21d';
    const unbranded = searchParams.get('unbranded') === '1';

    const [watchlists, dbEvents, curated] = await Promise.all([
      getWatchlists(account.email, account.workspace?.id || null).catch(() => []),
      getEvents(span).catch(() => []),
      Promise.resolve(getStopKillerRobotsSignals() || [])
    ]);

    const seen = new Set();
    const pool = [];
    for (const ev of [...curated, ...dbEvents]) {
      const cid = normalizeSignalId(ev?.id);
      if (!cid || seen.has(cid)) continue;
      seen.add(cid);
      pool.push({ ...ev, cleanId: cid });
    }
    pool.sort(
      (a, b) =>
        new Date(b.original_post_time || b.timestamp || 0).getTime() -
        new Date(a.original_post_time || a.timestamp || 0).getTime()
    );

    const sections = watchlists.map((wl) => {
      const hits = matchEventsAgainstWatchlist(wl, pool).slice(0, 6).map((ev) => ({
        id: ev.cleanId,
        title: ev.title,
        severity: Number(ev.severity) || 2,
        location: ev.location || 'Global',
        source: ev.details?.source || ev.source || 'OSINT',
        timestamp: ev.original_post_time || ev.timestamp || null,
        admiraltyGrade: computeAdmiraltyGrade(ev).grade,
        sha256: computeContentHash(ev),
        permalink: `https://app.sovdash.com/signal/${encodeURIComponent(ev.cleanId)}`,
        url: ev.url || null,
        summary: ev.details?.summary || ''
      }));
      return { watchlistId: wl.id, watchlistName: wl.name, schedule: wl.digestSchedule || 'weekly', matches: hits };
    });

    const topGlobal = pool
      .filter((ev) => (Number(ev.severity) || 2) >= 3)
      .slice(0, 8)
      .map((ev) => ({
        id: ev.cleanId,
        title: ev.title,
        severity: Number(ev.severity) || 3,
        location: ev.location || 'Global',
        source: ev.details?.source || ev.source || 'OSINT',
        timestamp: ev.original_post_time || ev.timestamp || null,
        admiraltyGrade: computeAdmiraltyGrade(ev).grade,
        sha256: computeContentHash(ev),
        permalink: `https://app.sovdash.com/signal/${encodeURIComponent(ev.cleanId)}`,
        url: ev.url || null
      }));

    const brandHeader = unbranded
      ? account.workspace?.brandName || 'Executive Intelligence Digest'
      : account.workspace?.brandName
        ? `${account.workspace.brandName} — Powered by Sovereign`
        : `${account.workspace?.name || 'Sovereign Team'} — Executive Intelligence Digest`;
    const footerLine = unbranded
      ? account.workspace?.coBrandFooter || 'Confidential Client Briefing · Commercial Distribution Authorized'
      : account.workspace?.coBrandFooter || 'Compiled via Sovereign Team & API Commercial License · app.sovdash.com';
    const generatedAt = new Date().toISOString();

    if (format === 'markdown') {
      const md = [
        `# ${brandHeader}`,
        `> Generated: ${generatedAt.slice(0, 16).replace('T', ' ')} UTC · Window: ${span === '7d' ? 'Daily / 7-Day' : 'Weekly / 21-Day'}`,
        '',
        '## Priority Watchlist Signals',
        ...(sections.length
          ? sections.flatMap((sec) => [
              `### ${sec.watchlistName} (${sec.matches.length} matched)`,
              ...(sec.matches.length
                ? sec.matches.map(
                    (s) =>
                      `- **[SEV-${s.severity} · ${s.admiraltyGrade}]** ${s.title} (${s.location}) — ${s.source} · [Verify](${s.url || s.permalink}) · \`${s.sha256.slice(0, 12)}\``
                  )
                : ['- No new matching signals in this period.']),
              ''
            ])
          : ['_No team watchlists saved yet. Showing global high-severity signals below._', '']),
        '## Global High-Impact AI Policy & Compute Signals (SEV-3+)',
        ...topGlobal.map(
          (s) =>
            `- **[SEV-${s.severity} · ${s.admiraltyGrade}]** ${s.title} (${s.location}) — ${s.source} · [Source](${s.url || s.permalink})`
        ),
        '',
        '---',
        `_${footerLine}_`
      ].join('\n');

      return new NextResponse(md, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="executive-digest-${generatedAt.slice(0, 10)}.md"`
        }
      });
    }

    if (format === 'html') {
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escHtml(brandHeader)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 840px; margin: 32px auto; padding: 0 24px; line-height: 1.55; }
  header { border-bottom: 2px solid #0284c7; padding-bottom: 14px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
  h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
  .meta { font-size: 12px; color: #475569; font-family: monospace; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.08em; color: #0369a1; margin-top: 26px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
  h3 { font-size: 14px; margin: 16px 0 8px; color: #0f172a; }
  .item { padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 8px; background: #f8fafc; }
  .badge { display: inline-block; font-family: monospace; font-size: 10.5px; font-weight: 700; padding: 2px 6px; border-radius: 4px; background: #e0f2fe; color: #0369a1; margin-right: 6px; }
  .sub { font-size: 11.5px; color: #475569; margin-top: 3px; }
  footer { margin-top: 36px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { body { margin: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px;padding:10px 14px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-size:12px;color:#1e40af;font-weight:600;">Commercial Executive Digest · Ready for Print / Save as PDF</span>
    <button onclick="window.print()" style="padding:6px 14px;background:#0284c7;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
  </div>
  <header>
    <div>
      <h1>${escHtml(brandHeader)}</h1>
      <div class="meta">Commercial Reporting Digest · ${escHtml(generatedAt.slice(0, 10))} UTC</div>
    </div>
    <div class="meta">${sections.length} Watchlists · ${topGlobal.length} Priority Signals</div>
  </header>
  <h2>Watchlist Coverage</h2>
  ${sections.length ? sections.map((sec) => `
    <h3>${escHtml(sec.watchlistName)} (${sec.matches.length})</h3>
    ${sec.matches.length ? sec.matches.map((s) => `
      <div class="item">
        <div><span class="badge">SEV-${s.severity}</span><span class="badge">${escHtml(s.admiraltyGrade)}</span><strong>${escHtml(s.title)}</strong></div>
        <div class="sub">${escHtml(s.location)} · ${escHtml(s.source)} · SHA-256: <code>${escHtml(s.sha256.slice(0, 12))}</code></div>
      </div>`).join('') : '<div class="sub">No matching signals in this period.</div>'}
  `).join('') : '<div class="sub">No active team watchlists yet — displaying global priority signals below.</div>'}
  <h2>Global Priority Signals (SEV-3+)</h2>
  ${topGlobal.map((s) => `
    <div class="item">
      <div><span class="badge">SEV-${s.severity}</span><span class="badge">${escHtml(s.admiraltyGrade)}</span><strong>${escHtml(s.title)}</strong></div>
      <div class="sub">${escHtml(s.location)} · ${escHtml(s.source)} · <a href="${escHtml(s.url || s.permalink)}">Primary Source</a></div>
    </div>`).join('')}
  <footer>
    <span>${escHtml(footerLine)}</span>
    <span>${escHtml(generatedAt.slice(0, 16).replace('T', ' '))} UTC</span>
  </footer>
</body>
</html>`;
      return new NextResponse(html, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' }
      });
    }

    return NextResponse.json({
      success: true,
      brandHeader,
      footerLine,
      generatedAt,
      sections,
      topGlobal
    });
  } catch (error) {
    console.error('[/api/team/digest GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await resolveContext(request);
    if (auth.error) return auth.error;
    const { account } = auth;

    const body = await request.json().catch(() => ({}));
    if (body.action === 'dispatch_webhook') {
      const watchlists = await getWatchlists(account.email, account.workspace?.id || null);
      const wl = watchlists.find((w) => w.id === body.watchlistId) || watchlists.find((w) => w.webhookUrl);
      if (!wl || !wl.webhookUrl) {
        return NextResponse.json({ success: false, error: 'No watchlist with a configured webhook URL was found.' }, { status: 400 });
      }
      const events = await getEvents('90d').catch(() => []);
      const matches = matchEventsAgainstWatchlist(wl, events);
      const dispatch = await dispatchWatchlistWebhook(wl.webhookUrl, wl, matches.slice(0, 5));
      if (account.workspace) {
        await recordAuditEvent({
          workspaceId: account.workspace.id,
          userEmail: account.email,
          eventType: 'webhook_test_dispatch',
          summary: `Dispatched test webhook for "${wl.name}" (${matches.length} matches, ok=${dispatch.ok})`,
          metadata: { watchlistId: wl.id, status: dispatch.status }
        });
      }
      return NextResponse.json({ success: true, dispatch, matchedCount: matches.length });
    }

    return NextResponse.json({ success: false, error: 'Unsupported digest action.' }, { status: 400 });
  } catch (error) {
    console.error('[/api/team/digest POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

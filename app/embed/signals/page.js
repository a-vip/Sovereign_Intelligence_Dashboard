import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';
import { getEvents } from '@/lib/db';
import { stripHtmlToCleanText, stripInlineUrls } from '@/lib/textClean';

export const dynamic = 'force-dynamic';

const CAT_COLORS = {
  Conflict: '#ef4444',
  Surveillance: '#06b6d4',
  Political: '#8b5cf6',
  Humanitarian: '#10b981',
  Economic: '#f59e0b',
  Disaster: '#f97316'
};

export default async function EmbedSignalsWidget({ searchParams }) {
  const sp = (await searchParams) || {};
  const isLight = sp.theme === 'light';
  const catFilter = String(sp.category || 'all').trim();
  const limit = Math.min(Math.max(parseInt(sp.limit || '6', 10) || 6, 3), 12);

  let dbEvents = [];
  try {
    dbEvents = await getEvents('21d');
  } catch {}
  const snapEvents = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
  const merged = [...snapEvents, ...(Array.isArray(dbEvents) ? dbEvents : [])];

  const seen = new Set();
  const filtered = [];
  for (const ev of merged) {
    if (!ev?.title) continue;
    const key = String(ev.id || ev.url || ev.title).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (catFilter !== 'all' && String(ev.category || '').toLowerCase() !== catFilter.toLowerCase()) continue;
    filtered.push({
      id: String(ev.id || '').replace(/^(db-|rss-)/, ''),
      title: stripInlineUrls(stripHtmlToCleanText(ev.title)),
      category: ev.category || 'Political',
      severity: Number(ev.severity || 2),
      location: ev.location || 'Global',
      source: String(ev.details?.socialHandle || ev.source || 'OSINT').replace(/\s*[—–-]\s*Authoritative X\s*\/\s*OSINT Wire/gi, ''),
      timestamp: ev.original_post_time || ev.timestamp || ''
    });
    if (filtered.length >= limit) break;
  }

  const bg = isLight ? '#ffffff' : '#080e1a';
  const rowBg = isLight ? '#f8fafc' : '#0f172a';
  const textMain = isLight ? '#0f172a' : '#f8fafc';
  const textMuted = isLight ? '#334155' : '#94a3b8';
  const borderCol = isLight ? '#cbd5e1' : 'rgba(56, 189, 248, 0.28)';
  const accentCol = isLight ? '#0369a1' : '#38bdf8';

  return (
    <div
      className="sov-embed-root"
      data-embed-theme={isLight ? 'light' : 'dark'}
      style={{ minHeight: '100vh', background: bg, color: textMain, padding: '14px', fontFamily: 'var(--font-inter-fallback)' }}
    >
      <div
        className="sov-embed-card"
        style={{
          border: `1px solid ${borderCol}`,
          borderRadius: '10px',
          padding: '14px',
          background: isLight ? '#ffffff' : '#0b1120',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
          <div>
            <div style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: accentCol, fontWeight: 700 }}>
              SOVEREIGN OBSERVATORY // LIVE SIGNAL TICKER
            </div>
            <h1 className="sov-embed-title" style={{ fontSize: '15.5px', fontWeight: 800, color: textMain, marginTop: '2px' }}>
              {catFilter === 'all' ? 'Global AI, Cyber & Geopolitical Feed' : `${catFilter} Intelligence Stream`}
            </h1>
          </div>
          <span style={{ fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)', color: isLight ? '#047857' : '#34d399', fontWeight: 700 }}>
            ● LIVE · {filtered.length} SIGNALS
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {filtered.map((row) => {
            const catCol = CAT_COLORS[row.category] || accentCol;
            return (
              <a
                key={row.id || row.title}
                href={row.id ? `https://app.sovdash.com/?event=${encodeURIComponent(row.id)}` : 'https://app.sovdash.com/'}
                target="_blank"
                rel="noopener noreferrer"
                className="sov-embed-row"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '3px',
                  padding: '8px 10px',
                  borderRadius: '7px',
                  background: rowBg,
                  border: `1px solid ${borderCol}`,
                  borderLeft: `3px solid ${catCol}`,
                  textDecoration: 'none',
                  color: textMain
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '10px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                  <span style={{ color: catCol, fontWeight: 800 }}>
                    S{row.severity} · {String(row.category).toUpperCase()}
                  </span>
                  <span style={{ color: textMuted }}>{row.location} · {row.source}</span>
                </div>
                <div className="sov-embed-title" style={{ fontSize: '12.5px', fontWeight: 700, color: textMain, lineHeight: 1.35 }}>
                  {row.title}
                </div>
              </a>
            );
          })}
        </div>

        <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '10.5px', fontFamily: 'var(--font-jetbrains-fallback)' }}>
          <a
            href="https://app.sovdash.com/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: accentCol, fontWeight: 700, textDecoration: 'none' }}
          >
            Powered by Sovereign Observatory (app.sovdash.com) ↗
          </a>
        </div>
      </div>
    </div>
  );
}

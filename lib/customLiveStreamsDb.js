import { sql } from '@vercel/postgres';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import CUSTOM_STREAMS_SNAPSHOT from '@/data/customLiveStreams.json';

const REMOTE_CUSTOM_STREAMS_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/customLiveStreams.json';
const GH_CONTENTS_API =
  'https://api.github.com/repos/a-vip/Sovereign_Intelligence_Dashboard/contents/data/customLiveStreams.json';
const LOCAL_FILE = path.resolve(process.cwd(), 'data', 'customLiveStreams.json');

const REMOTE_CACHE_TTL_MS = 5 * 60 * 1000;
let remoteCache = { fetchedAt: 0, streams: null };
let tableReady = false;

const PRIVATE_HOST_RX =
  /^(localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|\[?::1\]?|\[?fc|\[?fd|\[?fe80)/i;

export function isSafePublicHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') {
      return { safe: false, reason: 'Only https:// URLs are allowed.' };
    }
    const host = u.hostname.toLowerCase();
    if (!host || !host.includes('.') || PRIVATE_HOST_RX.test(host) || host.endsWith('.local') || host.endsWith('.internal')) {
      return { safe: false, reason: 'Private, local, or invalid hostnames are blocked.' };
    }
    return { safe: true, url: u };
  } catch {
    return { safe: false, reason: 'Invalid URL format.' };
  }
}

async function verifyYoutubeOEmbed(videoId, expectedAuthorUrl = '') {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return null;
    const oe = await res.json();
    if (expectedAuthorUrl && oe.author_url && oe.author_url.toLowerCase() !== expectedAuthorUrl.toLowerCase()) {
      return null;
    }
    return {
      title: oe.title || '',
      authorName: oe.author_name || '',
      authorUrl: oe.author_url || ''
    };
  } catch {
    return null;
  }
}

async function probeYoutubeLivePage(targetUrl) {
  try {
    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(5500),
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const html = await res.text();
    const isLiveNow = /"isLiveNow":true|"isLive":true/.test(html);
    const canonMatch = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
    const chMatch = html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/);
    const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/);
    return {
      isLiveNow,
      videoId: canonMatch ? canonMatch[1] : null,
      channelId: chMatch ? chMatch[1] : null,
      pageTitle: ogTitle ? ogTitle[1] : ''
    };
  } catch {
    return null;
  }
}

export async function parseAndVerifyStreamUrl(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { valid: false, error: 'Please paste a YouTube channel/live URL, channel ID, video ID, or HTTPS .m3u8 HLS URL.' };
  }

  // Raw YouTube Channel ID (UC...)
  if (/^UC[a-zA-Z0-9_-]{22}$/.test(raw)) {
    const channelId = raw;
    const probe = await probeYoutubeLivePage(`https://www.youtube.com/channel/${channelId}/live`);
    const oe = probe?.videoId ? await verifyYoutubeOEmbed(probe.videoId) : null;
    return {
      valid: true,
      streamType: 'youtube',
      channelId,
      videoId: probe?.videoId || null,
      isLive: Boolean(probe?.isLiveNow && probe?.videoId),
      ownerVerified: Boolean(oe || probe?.channelId === channelId),
      title: oe?.title || probe?.pageTitle || '',
      authorName: oe?.authorName || '',
      authorUrl: oe?.authorUrl || `https://www.youtube.com/channel/${channelId}`,
      watchUrl: probe?.videoId
        ? `https://www.youtube.com/watch?v=${probe.videoId}`
        : `https://www.youtube.com/channel/${channelId}/live`,
      warning: probe?.isLiveNow ? null : 'Channel is valid, but no active 24/7 live stream was detected right now (it may be off-air).'
    };
  }

  // Raw 11-char YouTube Video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
    const videoId = raw;
    const [oe, probe] = await Promise.all([
      verifyYoutubeOEmbed(videoId),
      probeYoutubeLivePage(`https://www.youtube.com/watch?v=${videoId}`)
    ]);
    if (!oe && !probe) {
      return { valid: false, error: 'Could not verify YouTube video ID via oEmbed or live page check.' };
    }
    const isLive = Boolean(probe?.isLiveNow);
    return {
      valid: true,
      streamType: 'youtube',
      channelId: probe?.channelId || null,
      videoId,
      isLive,
      ownerVerified: Boolean(oe),
      title: oe?.title || probe?.pageTitle || '',
      authorName: oe?.authorName || '',
      authorUrl: oe?.authorUrl || '',
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      warning: isLive ? null : 'Warning: This video does not report an active live broadcast (it may be a VOD/recorded clip).'
    };
  }

  const safety = isSafePublicHttpsUrl(raw);
  if (!safety.safe) {
    return { valid: false, error: safety.reason };
  }
  const u = safety.url;
  const host = u.hostname.toLowerCase();

  // Direct HLS .m3u8 stream
  if (/\.m3u8(\?|$)/i.test(u.pathname + u.search)) {
    try {
      const res = await fetch(u.toString(), {
        headers: {
          'User-Agent': 'SovereignObservatory/3.4',
          Range: 'bytes=0-2047'
        },
        signal: AbortSignal.timeout(4500),
        cache: 'no-store'
      });
      if (!res.ok) {
        return { valid: false, error: `HLS endpoint returned HTTP ${res.status}.` };
      }
      const chunk = (await res.text()).slice(0, 2048);
      if (!chunk.trimStart().startsWith('#EXTM3U')) {
        return { valid: false, error: 'URL did not return a valid #EXTM3U HLS playlist header.' };
      }
      const baseName = u.hostname.replace(/^www\./, '');
      return {
        valid: true,
        streamType: 'hls',
        hlsUrl: u.toString(),
        isLive: true,
        ownerVerified: true,
        title: `HLS Live (${baseName})`,
        authorName: baseName,
        authorUrl: `https://${baseName}`,
        watchUrl: u.toString(),
        warning: null
      };
    } catch (err) {
      return { valid: false, error: `Failed to verify HLS playlist: ${err.message}` };
    }
  }

  // YouTube URLs
  const isYt = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(host);
  if (!isYt) {
    return { valid: false, error: 'Unsupported URL. Provide a YouTube URL/ID or an HTTPS .m3u8 HLS playlist URL.' };
  }

  let videoId = null;
  let channelId = null;
  let handlePath = null;

  if (host.includes('youtu.be')) {
    const m = u.pathname.match(/^\/([a-zA-Z0-9_-]{11})/);
    if (m) videoId = m[1];
  } else {
    const vParam = u.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) videoId = vParam;
    const liveMatch = u.pathname.match(/^\/(?:live|embed|shorts)\/([a-zA-Z0-9_-]{11})/);
    if (!videoId && liveMatch) videoId = liveMatch[1];
    const chMatch = u.pathname.match(/^\/channel\/(UC[a-zA-Z0-9_-]{22})/);
    if (chMatch) channelId = chMatch[1];
    const hMatch = u.pathname.match(/^\/(@[A-Za-z0-9._-]+)/);
    if (hMatch) handlePath = hMatch[1];
  }

  if (videoId) {
    const [oe, probe] = await Promise.all([
      verifyYoutubeOEmbed(videoId),
      probeYoutubeLivePage(`https://www.youtube.com/watch?v=${videoId}`)
    ]);
    if (!oe && !probe) {
      return { valid: false, error: 'Unable to verify this YouTube URL. It may be private, deleted, or blocked.' };
    }
    const isLive = Boolean(probe?.isLiveNow);
    return {
      valid: true,
      streamType: 'youtube',
      channelId: probe?.channelId || channelId || null,
      videoId,
      isLive,
      ownerVerified: Boolean(oe),
      title: oe?.title || probe?.pageTitle || '',
      authorName: oe?.authorName || '',
      authorUrl: oe?.authorUrl || '',
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
      warning: isLive ? null : 'Warning: This YouTube video does not appear to be live right now (may be recorded VOD or offline).'
    };
  }

  if (channelId || handlePath) {
    const livePageUrl = channelId
      ? `https://www.youtube.com/channel/${channelId}/live`
      : `https://www.youtube.com/${handlePath}/live`;
    const probe = await probeYoutubeLivePage(livePageUrl);
    if (!probe) {
      return { valid: false, error: 'Unable to reach YouTube channel /live endpoint for verification.' };
    }
    const resolvedChannelId = channelId || probe.channelId;
    const oe = probe.videoId ? await verifyYoutubeOEmbed(probe.videoId) : null;
    if (!resolvedChannelId && !probe.videoId) {
      return { valid: false, error: 'Could not resolve a YouTube channel ID or live video from this link.' };
    }
    return {
      valid: true,
      streamType: 'youtube',
      channelId: resolvedChannelId || null,
      videoId: probe.videoId || null,
      isLive: Boolean(probe.isLiveNow && probe.videoId),
      ownerVerified: Boolean(oe || resolvedChannelId),
      title: oe?.title || probe.pageTitle || '',
      authorName: oe?.authorName || handlePath || '',
      authorUrl: oe?.authorUrl || (handlePath ? `https://www.youtube.com/${handlePath}` : `https://www.youtube.com/channel/${resolvedChannelId}`),
      watchUrl: probe.videoId ? `https://www.youtube.com/watch?v=${probe.videoId}` : livePageUrl,
      warning: probe.isLiveNow ? null : 'Channel verified, but no active livestream is broadcasting right now.'
    };
  }

  return { valid: false, error: 'Could not extract a YouTube video, channel ID, or @handle from that URL.' };
}

function normalizeStreamRecord(raw = {}) {
  const now = new Date().toISOString();
  const streamType = raw.streamType === 'hls' ? 'hls' : 'youtube';
  const id = String(raw.id || `custom-${crypto.createHash('md5').update(String(raw.url || raw.hlsUrl || raw.channelId || raw.videoId || raw.name || now)).digest('hex').slice(0, 10)}`);
  return {
    id,
    name: String(raw.name || 'Custom Live Feed').trim().slice(0, 80),
    country: String(raw.country || 'Custom Feed').trim().slice(0, 80),
    flag: String(raw.flag || '📡').trim().slice(0, 12),
    region: String(raw.region || 'Global').trim().slice(0, 40),
    color: /^#[0-9a-fA-F]{6}$/.test(String(raw.color || '')) ? raw.color : '#38bdf8',
    streamType,
    channelId: raw.channelId ? String(raw.channelId).trim() : null,
    videoId: raw.videoId ? String(raw.videoId).trim() : null,
    hlsUrl: streamType === 'hls' ? String(raw.hlsUrl || raw.url || '').trim() : null,
    sourceUrl: String(raw.sourceUrl || raw.url || raw.watchUrl || '').trim(),
    authorName: raw.authorName ? String(raw.authorName).trim() : null,
    authorUrl: raw.authorUrl ? String(raw.authorUrl).trim() : null,
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : true,
    isCustom: true,
    createdAt: raw.createdAt || now,
    updatedAt: now
  };
}

async function ensureTable() {
  if (!process.env.POSTGRES_URL) return false;
  if (tableReady) return true;
  await sql`
    CREATE TABLE IF NOT EXISTS custom_live_streams (
      id TEXT PRIMARY KEY,
      payload JSONB NOT NULL,
      enabled BOOLEAN DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  tableReady = true;
  return true;
}

async function getRemoteSnapshotStreams() {
  const now = Date.now();
  if (remoteCache.streams && now - remoteCache.fetchedAt < REMOTE_CACHE_TTL_MS) {
    return remoteCache.streams;
  }
  try {
    const res = await fetch(REMOTE_CUSTOM_STREAMS_URL, {
      headers: { 'User-Agent': 'SovereignObservatory/3.4' },
      signal: AbortSignal.timeout(2500),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.streams)) {
        remoteCache = { fetchedAt: now, streams: json.streams };
        return json.streams;
      }
    }
  } catch {}
  return Array.isArray(CUSTOM_STREAMS_SNAPSHOT?.streams) ? CUSTOM_STREAMS_SNAPSHOT.streams : [];
}

function readLocalFileStreams() {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const json = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
      if (Array.isArray(json?.streams)) return json.streams;
    }
  } catch {}
  return Array.isArray(CUSTOM_STREAMS_SNAPSHOT?.streams) ? CUSTOM_STREAMS_SNAPSHOT.streams : [];
}

export async function listCustomLiveStreams() {
  const byId = new Map();

  for (const s of readLocalFileStreams()) {
    if (s?.id) byId.set(s.id, normalizeStreamRecord(s));
  }
  const remote = await getRemoteSnapshotStreams();
  for (const s of remote) {
    if (s?.id) byId.set(s.id, normalizeStreamRecord(s));
  }
  if (process.env.POSTGRES_URL) {
    try {
      await ensureTable();
      const { rows } = await sql`SELECT id, payload, enabled FROM custom_live_streams ORDER BY updated_at DESC;`;
      for (const row of rows || []) {
        const rec = normalizeStreamRecord({ ...(row.payload || {}), id: row.id, enabled: row.enabled });
        byId.set(rec.id, rec);
      }
    } catch {
      // Non-fatal fallback when Neon is unavailable / HTTP 402
    }
  }
  return Array.from(byId.values());
}

async function persistToGitHubContents(allStreams, commitMsg) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || process.env.TG_DISPATCH_TOKEN || '';
  if (!token) return false;
  try {
    const getRes = await fetch(GH_CONTENTS_API, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'SovereignObservatory/3.4'
      },
      signal: AbortSignal.timeout(4500),
      cache: 'no-store'
    });
    const sha = getRes.ok ? (await getRes.json())?.sha : undefined;
    const bodyContent = JSON.stringify(
      { updatedAt: new Date().toISOString(), streams: allStreams },
      null,
      2
    );
    const putRes = await fetch(GH_CONTENTS_API, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'SovereignObservatory/3.4'
      },
      body: JSON.stringify({
        message: commitMsg,
        content: Buffer.from(bodyContent, 'utf8').toString('base64'),
        ...(sha ? { sha } : {}),
        branch: 'main'
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (putRes.ok) {
      remoteCache = { fetchedAt: Date.now(), streams: allStreams };
      return true;
    }
  } catch {}
  return false;
}

function tryWriteLocalFile(allStreams) {
  try {
    fs.writeFileSync(
      LOCAL_FILE,
      JSON.stringify({ updatedAt: new Date().toISOString(), streams: allStreams }, null, 2),
      'utf8'
    );
    return true;
  } catch {
    return false;
  }
}

export async function saveCustomLiveStream(rawInput) {
  const rec = normalizeStreamRecord(rawInput);
  const existing = await listCustomLiveStreams();
  const nextAll = [rec, ...existing.filter((x) => x.id !== rec.id)];

  let persistedTo = null;

  if (process.env.POSTGRES_URL) {
    try {
      await ensureTable();
      const jsonStr = JSON.stringify(rec);
      await sql`
        INSERT INTO custom_live_streams (id, payload, enabled, updated_at)
        VALUES (${rec.id}, ${jsonStr}::jsonb, ${rec.enabled}, NOW())
        ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, enabled = EXCLUDED.enabled, updated_at = NOW();
      `;
      persistedTo = 'postgres';
    } catch {
      // Fall through cleanly to GitHub / local / browser preview
    }
  }

  const localOk = tryWriteLocalFile(nextAll);
  if (!persistedTo && localOk) persistedTo = 'local';

  const ghOk = await persistToGitHubContents(nextAll, `chore(streams): save custom live feed ${rec.name}`);
  if (!persistedTo && ghOk) persistedTo = 'github';

  if (!persistedTo) persistedTo = 'browser_preview';

  return {
    stream: rec,
    streams: nextAll,
    persistedTo,
    notice:
      persistedTo === 'browser_preview'
        ? 'Database quota is paused and no GitHub write token is set. Stream saved in browser preview (localStorage) — copy the JSON into data/customLiveStreams.json to persist globally.'
        : null
  };
}

export async function updateCustomLiveStream(id, patch = {}) {
  const existing = await listCustomLiveStreams();
  const target = existing.find((s) => s.id === id);
  if (!target) return { error: 'Stream not found', status: 404 };
  const merged = normalizeStreamRecord({ ...target, ...patch, id, createdAt: target.createdAt });
  const nextAll = existing.map((s) => (s.id === id ? merged : s));

  let persistedTo = null;
  if (process.env.POSTGRES_URL) {
    try {
      await ensureTable();
      const jsonStr = JSON.stringify(merged);
      await sql`
        INSERT INTO custom_live_streams (id, payload, enabled, updated_at)
        VALUES (${merged.id}, ${jsonStr}::jsonb, ${merged.enabled}, NOW())
        ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, enabled = EXCLUDED.enabled, updated_at = NOW();
      `;
      persistedTo = 'postgres';
    } catch {}
  }

  const localOk = tryWriteLocalFile(nextAll);
  if (!persistedTo && localOk) persistedTo = 'local';

  const ghOk = await persistToGitHubContents(nextAll, `chore(streams): update custom live feed ${merged.name}`);
  if (!persistedTo && ghOk) persistedTo = 'github';

  if (!persistedTo) persistedTo = 'browser_preview';

  return { stream: merged, streams: nextAll, persistedTo };
}

export async function deleteCustomLiveStream(id) {
  const existing = await listCustomLiveStreams();
  const nextAll = existing.filter((s) => s.id !== id);

  let persistedTo = null;
  if (process.env.POSTGRES_URL) {
    try {
      await ensureTable();
      await sql`DELETE FROM custom_live_streams WHERE id = ${id};`;
      persistedTo = 'postgres';
    } catch {}
  }

  const localOk = tryWriteLocalFile(nextAll);
  if (!persistedTo && localOk) persistedTo = 'local';

  const ghOk = await persistToGitHubContents(nextAll, `chore(streams): remove custom live feed ${id}`);
  if (!persistedTo && ghOk) persistedTo = 'github';

  if (!persistedTo) persistedTo = 'browser_preview';

  return { deletedId: id, streams: nextAll, persistedTo };
}

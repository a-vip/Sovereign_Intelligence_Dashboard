import { NextResponse } from 'next/server';
import LIVE_NEWS_SNAPSHOT from '@/data/liveNewsStreams.json';

export const dynamic = 'force-dynamic';

// Strictly verified YouTube 24/7 livestreaming news channels (owner-checked via Atom XML + oEmbed)
export const ALLOWED_LIVE_NEWS_CHANNEL_IDS = new Set([
  // Global & Multilingual Wires
  'UCNye-wNBqNL5ZzHSJj3l8Bg', // Al Jazeera English
  'UCfiwzLy-8yKzIbsmZTzxDgw', // Al Jazeera Arabic
  'UCIALMKvObZNtJ6AmdCLP7Lg', // Bloomberg Television
  'UC5O114-PQNYkurlTg6hekZw', // UN Web TV / United Nations
  // Europe & UK
  'UCoMdktPbSTixAyNGwb-UYkQ', // Sky News
  'UC0vn8ISa4LKMunLbzaXLnOQ', // GB News
  'UCQfwfsi5VrQ8yKZ-UWmAEFg', // France 24 English
  'UCCCPCZNChQdGa9EkATeye4g', // France 24 Français
  'UCUdOoVWuWmgo1wByzcsyKDQ', // France 24 Español
  'UCknLrEdhRCp1aegoMqRaCZg', // DW News
  'UCT4Jg8h03dD0iN3Pb5L0PMA', // DW Español
  'UCSrZ3UV4jOidv8ppoVuvW9Q', // Euronews
  // Americas (US & Latin America)
  'UCJg9wBPyKMNA5sRDnvzmkdg', // LiveNOW from FOX
  'UCBi2mrWuNuyYy4gbM6fU18Q', // ABC News Live
  'UCeY0bbntWzzVIaj2z3QigXg', // NBC News NOW
  'UC8p1vwvWtl6T73JiExfWs1g', // CBS News 24/7
  'UCTln5ss6h6L_xNfMeujfPbg', // Scripps News
  'UCj6PcyLvpnIRT_2W_mwa9Aw', // TN Todo Noticias (Argentina)
  'UCFxHplbcoJK9m70c4VyTIxg', // MILENIO (Mexico)
  'UCvdwhh_fDyWccR42-rReZLw', // CNN Brasil
  // Middle East
  'UC7fWeaHhqgM4Ry-RMpM2YYw', // TRT World
  'UCahpxixMCwoANAftn6IxkTg', // Al Arabiya
  // Asia-Pacific & Global South
  'UC83jt4dlz1Gjl58fzQrrKZg', // CNA Singapore
  'UCSPEjw8F2nQDtmUKPFNF7_A', // NHK World-Japan
  'UC_gUM8rL-Lrg6O3adPW9K1g', // WION India
  'UCZFMm1mMw0F81Z37aaEzTUA', // NDTV 24x7
  'UCYPvAwZP8pZhSMW8qs7cVCw', // India Today
  'UCwqusr8YDwM-3mEYTDeJHzw', // Republic World India
  'UC6RJ7-PaXg6TIH2BzZfTV7w', // Times Now India
  'UC_vt34wimdCzdkrzVejwX9g', // Geo News Pakistan
  'UCVgO39Bk5sMo66-6o6Spn6Q', // ABC News Australia
  'UCgrNz-aDmcr2uuto8_DL2jg', // CGTN
  // Africa & Global South
  'UC1_E8NeF5QHY2dtdLRBCCLA', // Africanews
  'UCEXGDNclvmg6RW0vipJYsTQ', // Channels Television Nigeria
  'UCyEJX-kSj0kOOCS7Qlq2G7g', // ARISE News Nigeria
  'UCgp4A6I8LCWrhUzn-5SbKvA', // TVC News Nigeria
  'UC8yH-uI81UUtEMDsowQyx1g', // SABC News South Africa
  'UCKVsdeoHExltrWMuK0hOWmg'  // KTN News Kenya
]);

const REMOTE_STREAMS_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/liveNewsStreams.json';

const CACHE_TTL_MS = 10 * 60 * 1000;
const REGISTRY_CACHE_MS = 15 * 60 * 1000;
const streamCache = new Map();
let registryCache = { fetchedAt: 0, streams: LIVE_NEWS_SNAPSHOT?.streams || {} };

const LIVE_TITLE_RX = /\b(live|en direct|en vivo|ao vivo|24\/7|livestream|بث|مباشر|newsroom)\b/i;

async function getVerifiedRegistry() {
  const now = Date.now();
  if (now - registryCache.fetchedAt < REGISTRY_CACHE_MS && Object.keys(registryCache.streams).length > 0) {
    return registryCache.streams;
  }
  try {
    const res = await fetch(REMOTE_STREAMS_URL, {
      headers: { 'User-Agent': 'SovDash/2.8' },
      signal: AbortSignal.timeout(2500),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.streams && Object.keys(json.streams).length > 0) {
        registryCache = { fetchedAt: now, streams: json.streams };
        return json.streams;
      }
    }
  } catch {}
  return LIVE_NEWS_SNAPSHOT?.streams || {};
}

async function verifyVideoViaOEmbed(videoId, expectedAuthorUrl = '') {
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

async function resolveFromOfficialAtomFeed(channelId, expectedAuthorUrl = '') {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      signal: AbortSignal.timeout(4500),
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const entries = [...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<yt:channelId>([^<]+)<\/yt:channelId>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<\/entry>/g)];
    // Strictly only match entries owned by channelId whose title declares a live stream
    const match = entries.find((e) => e[2] === channelId && LIVE_TITLE_RX.test(e[3]));
    if (!match) return null;
    const vid = match[1];
    const verified = await verifyVideoViaOEmbed(vid, expectedAuthorUrl);
    if (!verified) return null;
    return { videoId: vid, ...verified };
  } catch {
    return null;
  }
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const channelId = String(searchParams.get('channelId') || '').trim();
    if (!ALLOWED_LIVE_NEWS_CHANNEL_IDS.has(channelId)) {
      return NextResponse.json({ error: 'Unknown or unsupported broadcast channelId' }, { status: 400 });
    }

    const now = Date.now();
    const cached = streamCache.get(channelId);
    if (cached && now - cached.resolvedAt < CACHE_TTL_MS) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
      });
    }

    const registry = await getVerifiedRegistry();
    const regEntry = registry[channelId] || null;
    const expectedAuthorUrl = regEntry?.authorUrl || '';

    let resolved = null;

    // 1. Official YouTube Data API v3 (if key configured)
    if (process.env.YOUTUBE_API_KEY) {
      try {
        const ytRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(channelId)}&eventType=live&type=video&maxResults=1&key=${encodeURIComponent(process.env.YOUTUBE_API_KEY)}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (ytRes.ok) {
          const ytJson = await ytRes.json();
          const item = ytJson?.items?.[0];
          const vid = item?.id?.videoId;
          if (vid && item?.snippet?.channelId === channelId) {
            const oe = await verifyVideoViaOEmbed(vid, expectedAuthorUrl);
            if (oe) resolved = { videoId: vid, ...oe };
          }
        }
      } catch {}
    }

    // 2. Official YouTube Atom Feed (no bot gate!) + strict owner verification via oEmbed
    if (!resolved) {
      resolved = await resolveFromOfficialAtomFeed(channelId, expectedAuthorUrl);
    }

    // 3. Verified Live Stream Registry + live oEmbed ownership & embeddability verification
    if (!resolved && regEntry?.videoId) {
      const oe = await verifyVideoViaOEmbed(regEntry.videoId, expectedAuthorUrl);
      if (oe) {
        resolved = { videoId: regEntry.videoId, ...oe };
      }
    }

    const isLive = Boolean(resolved?.videoId);
    const embedUrl = isLive
      ? `https://www.youtube-nocookie.com/embed/${resolved.videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`
      : null;

    const watchUrl = isLive
      ? `https://www.youtube.com/watch?v=${resolved.videoId}`
      : `https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`;

    const payload = {
      channelId,
      ownerVerified: isLive,
      videoId: resolved?.videoId || null,
      title: resolved?.title || regEntry?.title || null,
      authorName: resolved?.authorName || regEntry?.authorName || null,
      authorUrl: resolved?.authorUrl || expectedAuthorUrl || null,
      isLive,
      reason: isLive ? null : 'Stream unavailable or owner check failed.',
      embedUrl,
      watchUrl,
      resolvedAt: now
    };
    streamCache.set(channelId, payload);

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
    });
  } catch (err) {
    return NextResponse.json({ error: err.message, isLive: false, embedUrl: null }, { status: 500 });
  }
}

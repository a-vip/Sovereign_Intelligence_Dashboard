import { NextResponse } from 'next/server';
import LIVE_NEWS_SNAPSHOT from '@/data/liveNewsStreams.json';
import { listCustomLiveStreams } from '@/lib/customLiveStreamsDb';

export const dynamic = 'force-dynamic';

// Strictly verified YouTube livestreaming news, webcam, chokepoint & space channels
// (Note: @RT on YouTube is Road & Track magazine, NOT Russia Today; excluded to guarantee authenticity.)
export const ALLOWED_LIVE_NEWS_CHANNEL_IDS = new Set([
  // Global & Multilingual Wires
  'UCNye-wNBqNL5ZzHSJj3l8Bg', // Al Jazeera English
  'UCfiwzLy-8yKzIbsmZTzxDgw', // Al Jazeera Arabic
  'UCIALMKvObZNtJ6AmdCLP7Lg', // Bloomberg Television
  'UC5O114-PQNYkurlTg6hekZw', // UN Web TV / United Nations
  // Europe & UK
  'UC16niRr50-MSBwiO3YDb3RA', // BBC News / BBC World
  'UCoMdktPbSTixAyNGwb-UYkQ', // Sky News
  'UC0vn8ISa4LKMunLbzaXLnOQ', // GB News
  'UCQfwfsi5VrQ8yKZ-UWmAEFg', // France 24 English
  'UCCCPCZNChQdGa9EkATeye4g', // France 24 Français
  'UCUdOoVWuWmgo1wByzcsyKDQ', // France 24 Español
  'UCknLrEdhRCp1aegoMqRaCZg', // DW News
  'UCT4Jg8h03dD0iN3Pb5L0PMA', // DW Español
  'UCSrZ3UV4jOidv8ppoVuvW9Q', // Euronews
  'UCwd8Byi93KbnsYmCcKLExvQ', // Negocios TV (Spain)
  'UCBjUPsHj7bXt24SUWNoZ0zA', // TVP World (Poland)
  'UCX-xHRN9CnoXto5gcPskANA', // UNITED24 Media (Ukraine)
  // Americas (US & Latin America)
  'UCupvZG-5ko_eiXAupbDfxWw', // CNN (US)
  'UCXIJgqnII2ZOINSWNOGFThA', // Fox News (US)
  'UCx6h-dWzJ5NpAlja1YsApdg', // Newsmax (US)
  'UCJg9wBPyKMNA5sRDnvzmkdg', // LiveNOW from FOX
  'UCBi2mrWuNuyYy4gbM6fU18Q', // ABC News Live
  'UCeY0bbntWzzVIaj2z3QigXg', // NBC News NOW
  'UC8p1vwvWtl6T73JiExfWs1g', // CBS News 24/7
  'UCTln5ss6h6L_xNfMeujfPbg', // Scripps News
  'UCj6PcyLvpnIRT_2W_mwa9Aw', // TN Todo Noticias (Argentina)
  'UCFxHplbcoJK9m70c4VyTIxg', // MILENIO (Mexico)
  'UCvdwhh_fDyWccR42-rReZLw', // CNN Brasil
  // Middle East
  'UCat6bC0Wrqq9Bcq7EkH_yQw', // Iran International
  'UCIJXOvggjKtCagMfxvcCzAA', // Sky News Arabia
  'UC7fWeaHhqgM4Ry-RMpM2YYw', // TRT World
  'UCahpxixMCwoANAftn6IxkTg', // Al Arabiya
  // Asia-Pacific & Global South
  'UCzznO4xSV8BKnUBPyswtCUw', // Arirang TV (South Korea)
  'UC5BMQOsAB8hKUyHu9KI6yig', // KBS World (South Korea)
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
  'UCKVsdeoHExltrWMuK0hOWmg', // KTN News Kenya
  // Verified Live Maritime, Port, Volcano, City & Space Feeds
  'UCv0wG9OEynMBWnoH1url0ig', // Port of Rotterdam (Amazonehaven & Nieuwe Waterweg)
  'UCBtyFLeMnYT5aGWUsDYxkyw', // Thimble Shoals Shipwatching (Norfolk Ships)
  'UCeXH8GZyV3sVqAr45AvupOA', // USGS (Kilauea Volcano)
  'UCaG0IHN1RMOZ4-U3wDXAkwA', // afarTV (Volcanoes & Seismic)
  'UCos52azQNBgW63_9uDJoPDA', // Saudi Quran TV (Makkah Kaaba)
  'UCJLjpq7pTJRbP3vtx0LxB9Q', // Taipei Travel Official (Taipei Live Cam)
  'UCLav_kTu9PmAEChvGyrPbhQ', // WebcamSydney (Sydney Harbour)
  'UCLA_DiR1FfKNvjuUpBHmylQ', // NASA (ISS Live)
  'UCSUu1lih2RifWkKtDOJdsBA', // NASASpaceflight (Starbase LIVE)
  'UC6qrG3W8SMK0jior2olka3g'  // EarthCam Live
]);

// Verified fixed videoId mappings for multi-cam channels (owner-verified via oEmbed)
const VERIFIED_FEED_OVERRIDES = {
  'cam-rotterdam-amazonehaven': { channelId: 'UCv0wG9OEynMBWnoH1url0ig', videoId: 'M09NaBVPjAI', authorUrl: 'https://www.youtube.com/@port-of-rotterdam' },
  'cam-rotterdam-waterweg': { channelId: 'UCv0wG9OEynMBWnoH1url0ig', videoId: '_KVWehizoNU', authorUrl: 'https://www.youtube.com/@port-of-rotterdam' },
  'cam-norfolk-ships': { channelId: 'UCBtyFLeMnYT5aGWUsDYxkyw', videoId: 'Ya2ZIIw6alA', authorUrl: 'https://www.youtube.com/@ThimbleShoalsShipwatching' },
  'cam-kilauea': { channelId: 'UCeXH8GZyV3sVqAr45AvupOA', videoId: 'JH8npQ8FhjA', authorUrl: 'https://www.youtube.com/@usgs' },
  'cam-semeru': { channelId: 'UCaG0IHN1RMOZ4-U3wDXAkwA', videoId: 'ppo7MqNm_Zg', authorUrl: 'https://www.youtube.com/@afartv' },
  'cam-mecca-kaaba': { channelId: 'UCos52azQNBgW63_9uDJoPDA', videoId: 'IsJTAdC3-Jw', authorUrl: 'https://www.youtube.com/@SaudiQuranTv' },
  'cam-taipei-city': { channelId: 'UCJLjpq7pTJRbP3vtx0LxB9Q', videoId: '215ahZ_0rTg', authorUrl: 'https://www.youtube.com/@TaipeiTravelOfficial' },
  'cam-sydney-harbour': { channelId: 'UCLav_kTu9PmAEChvGyrPbhQ', videoId: '5uZa3-RMFos', authorUrl: 'https://www.youtube.com/@WebcamSydney' },
  'cam-iss-live': { channelId: 'UCLA_DiR1FfKNvjuUpBHmylQ', videoId: '-7rurBIgjgw', authorUrl: 'https://www.youtube.com/@NASA' },
  'cam-starbase-live': { channelId: 'UCSUu1lih2RifWkKtDOJdsBA', videoId: 'lbT3Ysoc8Wg', authorUrl: 'https://www.youtube.com/@NASASpaceflight' },
  'cam-earthcam-live': { channelId: 'UC6qrG3W8SMK0jior2olka3g', videoId: 'AzQ_2Vi5wWA', authorUrl: 'https://www.youtube.com/@EarthCam' }
};

const REMOTE_STREAMS_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/liveNewsStreams.json';

const CACHE_TTL_MS = 10 * 60 * 1000;
const REGISTRY_CACHE_MS = 15 * 60 * 1000;
const streamCache = new Map();
let registryCache = { fetchedAt: 0, streams: LIVE_NEWS_SNAPSHOT?.streams || {} };

const LIVE_TITLE_RX = /\b(live|en direct|en vivo|ao vivo|24\/7|livestream|بث|مباشر|newsroom|webcam|live cam)\b/i;

async function getVerifiedRegistry() {
  const now = Date.now();
  if (now - registryCache.fetchedAt < REGISTRY_CACHE_MS && Object.keys(registryCache.streams).length > 0) {
    return registryCache.streams;
  }
  try {
    const res = await fetch(REMOTE_STREAMS_URL, {
      headers: { 'User-Agent': 'SovDash/2.9' },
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

async function resolveFromChannelLivePage(channelId, expectedAuthorUrl = '') {
  try {
    const res = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(5500),
      cache: 'no-store'
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!/"isLiveNow":true|"isLive":true/.test(html)) return null;
    const m = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
    if (!m) return null;
    const vid = m[1];
    const oe = await verifyVideoViaOEmbed(vid, expectedAuthorUrl);
    if (!oe) return null;
    return { videoId: vid, ...oe };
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
    const feedId = String(searchParams.get('feedId') || channelId).trim();
    const override = VERIFIED_FEED_OVERRIDES[feedId] || null;
    let targetChannelId = override?.channelId || channelId;
    let customEntry = null;

    if (!override && !ALLOWED_LIVE_NEWS_CHANNEL_IDS.has(targetChannelId)) {
      const customStreams = await listCustomLiveStreams().catch(() => []);
      customEntry = customStreams.find(
        (s) => s.enabled !== false && (s.id === feedId || (s.channelId && s.channelId === targetChannelId))
      ) || null;
      if (!customEntry) {
        return NextResponse.json({ error: 'Unknown or unsupported broadcast channelId' }, { status: 400 });
      }
      if (customEntry.streamType === 'hls' && customEntry.hlsUrl) {
        return NextResponse.json(
          {
            channelId: customEntry.id,
            feedId: customEntry.id,
            streamType: 'hls',
            ownerVerified: true,
            isLive: true,
            hlsUrl: customEntry.hlsUrl,
            watchUrl: customEntry.sourceUrl || customEntry.hlsUrl,
            title: customEntry.name,
            authorName: customEntry.authorName || customEntry.country,
            authorUrl: customEntry.authorUrl || null,
            embedUrl: null,
            reason: null,
            resolvedAt: Date.now()
          },
          { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' } }
        );
      }
      targetChannelId = customEntry.channelId || targetChannelId;
    }

    const cacheKey = feedId;
    const now = Date.now();
    const cached = streamCache.get(cacheKey);
    if (cached && now - cached.resolvedAt < CACHE_TTL_MS) {
      return NextResponse.json(cached, {
        headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
      });
    }

    const registry = await getVerifiedRegistry();
    const regEntry = registry[feedId] || registry[targetChannelId] || null;
    const expectedAuthorUrl = override?.authorUrl || customEntry?.authorUrl || regEntry?.authorUrl || '';

    let resolved = null;

    // 0. Multi-cam pinned verified feed override (verified via live oEmbed)
    if (override?.videoId) {
      const oe = await verifyVideoViaOEmbed(override.videoId, expectedAuthorUrl);
      if (oe) resolved = { videoId: override.videoId, ...oe };
    }

    // 0B. Custom pinned YouTube video ID from AdminCMS
    if (!resolved && customEntry?.videoId) {
      const oe = await verifyVideoViaOEmbed(customEntry.videoId, expectedAuthorUrl);
      if (oe) resolved = { videoId: customEntry.videoId, ...oe };
    }

    // 1. Official YouTube Data API v3 (if key configured)
    if (!resolved && process.env.YOUTUBE_API_KEY) {
      try {
        const ytRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(targetChannelId)}&eventType=live&type=video&maxResults=1&key=${encodeURIComponent(process.env.YOUTUBE_API_KEY)}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (ytRes.ok) {
          const ytJson = await ytRes.json();
          const item = ytJson?.items?.[0];
          const vid = item?.id?.videoId;
          if (vid && item?.snippet?.channelId === targetChannelId) {
            const oe = await verifyVideoViaOEmbed(vid, expectedAuthorUrl);
            if (oe) resolved = { videoId: vid, ...oe };
          }
        }
      } catch {}
    }

    // 2. Canonical /channel/<id>/live page resolver (finds long-running 24/7 streams!)
    if (!resolved) {
      resolved = await resolveFromChannelLivePage(targetChannelId, expectedAuthorUrl);
    }

    // 3. Official YouTube Atom Feed + strict owner verification via oEmbed
    if (!resolved) {
      resolved = await resolveFromOfficialAtomFeed(targetChannelId, expectedAuthorUrl);
    }

    // 4. Verified snapshot registry + live oEmbed ownership check
    if (!resolved && regEntry?.videoId) {
      const oe = await verifyVideoViaOEmbed(regEntry.videoId, expectedAuthorUrl);
      if (oe) resolved = { videoId: regEntry.videoId, ...oe };
    }

    const isLive = Boolean(resolved?.videoId);
    const embedUrl = isLive
      ? `https://www.youtube-nocookie.com/embed/${resolved.videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`
      : null;

    const watchUrl = isLive
      ? `https://www.youtube.com/watch?v=${resolved.videoId}`
      : `https://www.youtube.com/channel/${encodeURIComponent(targetChannelId)}/live`;

    const payload = {
      channelId: targetChannelId,
      feedId,
      ownerVerified: isLive,
      videoId: resolved?.videoId || null,
      title: resolved?.title || regEntry?.title || null,
      authorName: resolved?.authorName || regEntry?.authorName || null,
      authorUrl: resolved?.authorUrl || expectedAuthorUrl || null,
      isLive,
      reason: isLive ? null : 'Channel is currently off-air or embed-restricted on YouTube.',
      embedUrl,
      watchUrl,
      resolvedAt: now
    };
    streamCache.set(cacheKey, payload);

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
    });
  } catch (err) {
    return NextResponse.json({ error: err.message, isLive: false, embedUrl: null }, { status: 500 });
  }
}

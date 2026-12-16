import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Strictly verified YouTube 24/7 livestreaming news channels (owner-checked at runtime)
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
  'UCahpxixMCwoANAftn6IxkTg', // Al Arabiya English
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

const CACHE_TTL_MS = 8 * 60 * 1000;
const streamCache = new Map();

function extractBalancedJson(html, marker) {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const braceStart = html.indexOf('{', idx + marker.length);
  if (braceStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = braceStart; i < html.length; i += 1) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(braceStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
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
        headers: { 'Cache-Control': 'public, s-maxage=240, stale-while-revalidate=480' }
      });
    }

    let videoId = null;
    let isLive = false;
    let title = null;
    let ownerChannelId = null;
    let reason = 'Live YouTube stream unavailable or off-air right now.';

    try {
      const res = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(6500),
        cache: 'no-store'
      });
      if (res.ok) {
        const html = await res.text();
        const canonical = (html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/) || [])[1] || null;
        const playerResp = extractBalancedJson(html, 'ytInitialPlayerResponse =');
        const vd = playerResp?.videoDetails || null;
        const ps = playerResp?.playabilityStatus || null;
        const mf = playerResp?.microformat?.playerMicroformatRenderer || null;

        ownerChannelId = vd?.channelId || mf?.externalChannelId || null;
        const playerVid = vd?.videoId || null;
        const streamIsLive = Boolean(vd?.isLive || mf?.liveBroadcastDetails?.isLiveNow);
        const embeddable = ps?.status === 'OK' && ps?.playableInEmbed !== false;
        title = vd?.title || mf?.title?.simpleText || null;

        // Strictly require:
        // 1) Canonical /watch?v= matches playerResponse videoId
        // 2) Stream owner channelId strictly matches requested channelId (never serve foreign channels!)
        // 3) Currently live (not upcoming/offline VOD)
        // 4) Playable and embeddable
        if (canonical && playerVid === canonical && ownerChannelId === channelId && streamIsLive && embeddable) {
          videoId = canonical;
          isLive = true;
          reason = null;
        } else if (ownerChannelId && ownerChannelId !== channelId) {
          reason = `Channel ownership mismatch (${ownerChannelId} != ${channelId}); blocked unrelated stream.`;
        } else if (ps?.reason) {
          reason = ps.reason;
        } else if (!canonical || !streamIsLive) {
          reason = 'Channel has no active 24/7 YouTube live stream at this moment.';
        } else if (!embeddable) {
          reason = 'Broadcaster disabled third-party embed playback on YouTube.';
        }
      }
    } catch (e) {
      reason = `Stream check timed out (${e.message})`;
    }

    const embedUrl = isLive && videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`
      : null;

    const watchUrl = isLive && videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`;

    const payload = {
      channelId,
      ownerVerified: ownerChannelId === channelId,
      videoId,
      title,
      isLive,
      reason,
      embedUrl,
      watchUrl,
      resolvedAt: now
    };
    streamCache.set(channelId, payload);

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=240, stale-while-revalidate=480' }
    });
  } catch (err) {
    return NextResponse.json({ error: err.message, isLive: false, embedUrl: null }, { status: 500 });
  }
}

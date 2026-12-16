import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export const ALLOWED_LIVE_NEWS_CHANNEL_IDS = new Set([
  // Global & Multilingual Wires
  'UCNye-wNBqNL5ZzHSJj3l8Bg', // Al Jazeera English
  'UCfiwzLy-8yKzIbsmZTzxDgw', // Al Jazeera Arabic
  'UCIALMKvObZNtJ6AmdCLP7Lg', // Bloomberg Television
  'UC5O114-PQNYkurlTg6hekZw', // UN Web TV / United Nations
  // UK & Europe
  'UC16niRr50-MSBwiO3YDb3RA', // BBC News
  'UCoMdktPbSTixAyNGwb-UYkQ', // Sky News
  'UC0vn8ISa4LKMunLbzaXLnOQ', // GB News
  'UCQfwfsi5VrQ8yKZ-UWmAEFg', // France 24 English
  'UCCCPCZNChQdGa9EkATeye4g', // France 24 Français
  'UCUdOoVWuWmgo1wByzcsyKDQ', // France 24 Español
  'UCknLrEdhRCp1aegoMqRaCZg', // DW News
  'UCT4Jg8h03dD0iN3Pb5L0PMA', // DW Español
  'UCSrZ3UV4jOidv8ppoVuvW9Q', // Euronews
  // Americas (US, Canada & Latin America)
  'UCXIJgqnII2ZOINSWNOGFThA', // Fox News
  'UCJg9wBPyKMNA5sRDnvzmkdg', // LiveNOW from FOX
  'UCBi2mrWuNuyYy4gbM6fU18Q', // ABC News Live
  'UCeY0bbntWzzVIaj2z3QigXg', // NBC News NOW
  'UC8p1vwvWtl6T73JiExfWs1g', // CBS News 24/7
  'UC6ZFN9Tx6xh-skXCuRHCDpQ', // PBS NewsHour
  'UCTln5ss6h6L_xNfMeujfPbg', // Scripps News
  'UCuFFtHWoLl5fauMMD5Ww2jA', // CBC News
  'UCj6PcyLvpnIRT_2W_mwa9Aw', // TN Todo Noticias (Argentina)
  'UCFxHplbcoJK9m70c4VyTIxg', // MILENIO (Mexico)
  'UCoa-D_VfMkFrCYodrOC9-mA', // Band Jornalismo (Brazil)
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
  'UC_vt34wimdCzdkrzVejwX9g', // Geo News Pakistan
  'UCVgO39Bk5sMo66-6o6Spn6Q', // ABC News Australia
  'UCCJBSLNtozkO-NqjpPZujiQ', // TaiwanPlus News
  // Africa & Global South
  'UC1_E8NeF5QHY2dtdLRBCCLA', // Africanews
  'UCEXGDNclvmg6RW0vipJYsTQ', // Channels Television Nigeria
  'UCyEJX-kSj0kOOCS7Qlq2G7g', // ARISE News Nigeria
  'UC8yH-uI81UUtEMDsowQyx1g', // SABC News South Africa
  'UCI3RT5PGmdi1KVp9FG_CneA', // eNCA South Africa
  'UCKVsdeoHExltrWMuK0hOWmg', // KTN News Kenya
  'UClLuu9p9zMmE4TDg8s2E2cQ'  // Citizen TV Kenya
]);

const CACHE_TTL_MS = 10 * 60 * 1000;
const streamCache = new Map();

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

    let videoId = null;
    let isLive = true;

    try {
      const res = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9'
        },
        signal: AbortSignal.timeout(5500),
        cache: 'no-store'
      });
      if (res.ok) {
        const html = await res.text();
        const canonical = html.match(/<link\s+rel="canonical"\s+href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
        const liveVid = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
        if (canonical?.[1]) {
          videoId = canonical[1];
        } else if (liveVid?.[1] && /"isLiveNow":true|"isLive":true/.test(html)) {
          videoId = liveVid[1];
        }
        isLive = /"isLiveNow":true|"isLive":true/.test(html) || Boolean(canonical?.[1]);
      }
    } catch {}

    const embedUrl = videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`
      : `https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(channelId)}&autoplay=1&mute=1&enablejsapi=1&rel=0&modestbranding=1`;

    const watchUrl = videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`;

    const payload = {
      channelId,
      videoId,
      isLive,
      embedUrl,
      watchUrl,
      resolvedAt: now
    };
    streamCache.set(channelId, payload);

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' }
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

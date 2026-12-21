import crypto from 'crypto';
import { decodeHtmlEntities } from './geocoder.js';

const UA = 'SovDash-MediaEnricher/1.1 (+https://app.sovdash.com)';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function normalizeMediaUrl(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Upgrade Bluesky feed_thumbnail -> feed_fullsize and request standard JPEG bytes
  if (/^https:\/\/cdn\.bsky\.app\/img\/(feed_thumbnail|feed_fullsize)\/plain\//i.test(s)) {
    let out = s.replace('/img/feed_thumbnail/plain/', '/img/feed_fullsize/plain/');
    if (!/@(jpeg|jpg|png|webp)(\?|$)/i.test(out)) {
      out = out.includes('?') ? out.replace(/\?/, '@jpeg?') : `${out}@jpeg`;
    }
    return out;
  }
  return s;
}

export function isGarbageMediaUrl(raw = '') {
  const u = String(raw || '').trim().toLowerCase();
  if (!u.startsWith('http://') && !u.startsWith('https://')) return true;
  if (u.startsWith('data:')) return true;
  if (
    /(favicon|sprite|spacer|pixel|1x1|badge|logo|arxiv-logo|reuters_default|reuters-default|reuters-social|ap-logo|ap_logo|apnews-logo|default_image|default-image|default-og|default_og|og-default|share-default|fallback-image|\/brand\/|brand_|static\/browse|newsletter|wordmark|masthead|icon-\d+|apple-touch-icon|placeholder|fallback|avatar|profile_images|_normal\.|_mini\.|_bigger\.|gravatar|author-|headshot|byline|twemoji|emoji|doubleclick|googlesyndication|_ads_|\/ads\/|starter-pack|banner-ad|resize=96%2c96|resize=96,96|96x96)/i.test(
      u
    )
  ) {
    return true;
  }
  if (/\.svg(\?|$)/i.test(u)) return true;
  return false;
}

export async function verifyImageNotLogo(url = '') {
  const norm = normalizeMediaUrl(url);
  if (!norm || isGarbageMediaUrl(norm)) return { ok: false, reason: 'garbage_url' };
  if (/\.m3u8(\?|$)/i.test(norm)) return { ok: true, url: norm, isPlaylist: true };

  try {
    const res = await fetch(norm, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,*/*'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('svg') || (!ct.startsWith('image/') && !ct.startsWith('video/'))) {
      return { ok: false, reason: `bad_ct_${ct}` };
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const bytes = buf.length;
    const isWebpOrGif = ct.includes('webp') || ct.includes('gif');
    const minBytes = ct.startsWith('video/') ? 20000 : isWebpOrGif ? 11000 : 14000;
    if (bytes < minBytes) {
      return { ok: false, reason: `too_small_${bytes}` };
    }
    const md5 = crypto.createHash('md5').update(buf).digest('hex');
    return { ok: true, url: res.url || norm, bytes, contentType: ct, md5 };
  } catch (err) {
    return { ok: false, reason: err?.message || 'fetch_err' };
  }
}

function resolveAbsoluteUrl(candidate, baseUrl) {
  try {
    return new URL(decodeHtmlEntities(candidate), baseUrl).href;
  } catch {
    return '';
  }
}

/**
 * Extracts images / video / external card thumbnails from a public Bluesky post via AppView API.
 */
export async function extractBlueskyPostMedia(bskyUrl, titleHint = '', sourceHint = '') {
  const m = String(bskyUrl || '').match(/bsky\.app\/profile\/([^/?#]+)\/post\/([^/?#]+)/i);
  if (!m) return [];
  const [, handle, rkey] = m;
  try {
    const api = `https://public.api.bsky.app/xrpc/app.bsky.feed.getPostThread?uri=${encodeURIComponent(`at://${handle}/app.bsky.feed.post/${rkey}`)}&depth=0`;
    const res = await fetch(api, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return [];
    const json = await res.json();
    const post = json?.thread?.post;
    const embed = post?.embed;
    if (!embed) return [];

    const out = [];
    const images = embed?.images || embed?.media?.images || [];
    for (const img of images) {
      const full = normalizeMediaUrl(img?.fullsize || img?.thumb || '');
      if (full && !isGarbageMediaUrl(full)) {
        out.push({ type: 'image', url: full, caption: img?.alt?.slice(0, 140) || titleHint || sourceHint });
      }
    }
    const playlist = embed?.playlist || embed?.media?.playlist || '';
    const thumb = normalizeMediaUrl(embed?.thumbnail || embed?.media?.thumbnail || '');
    if (playlist && /\.m3u8/i.test(playlist)) {
      out.push({ type: 'video', url: playlist, ...(thumb && !isGarbageMediaUrl(thumb) ? { thumbnailUrl: thumb } : {}), caption: titleHint || sourceHint });
    } else if (thumb && !isGarbageMediaUrl(thumb) && out.length === 0) {
      out.push({ type: 'image', url: thumb, caption: titleHint || sourceHint });
    }
    const ext = embed?.external || embed?.media?.external;
    if (out.length === 0 && ext) {
      if (ext.thumb) {
        const eth = normalizeMediaUrl(ext.thumb);
        if (eth && !isGarbageMediaUrl(eth)) {
          out.push({ type: 'image', url: eth, caption: ext.title || titleHint || sourceHint });
        }
      }
      if (out.length === 0 && ext.uri && !/bsky\.app/i.test(ext.uri)) {
        const artMedia = await extractArticleMedia(ext.uri, ext.title || titleHint, sourceHint);
        if (artMedia.length > 0) out.push(...artMedia);
      }
    }
    return out.slice(0, 2);
  } catch {
    return [];
  }
}

/**
 * Extracts verified OpenGraph / Twitter banner image, video, and article images from a source webpage.
 */
export async function extractArticleMedia(url, titleHint = '', sourceHint = '') {
  const target = String(url || '').trim();
  if (!target.startsWith('http')) return [];
  if (/news\.google\.com\/rss\/articles/i.test(target)) return [];

  try {
    let res = await fetch(target, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3800)
    });
    if (res.status === 401 || res.status === 403 || res.status === 406) {
      res = await fetch(target, {
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml'
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(4000)
      });
    }
    if (!res.ok) return [];
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return [];

    // Read only first ~85KB for head OG tags & top article imagery
    const reader = res.body?.getReader?.();
    let html = '';
    if (reader) {
      const dec = new TextDecoder();
      while (html.length < 90000) {
        const { done, value } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
      }
      try { reader.cancel(); } catch {}
    } else {
      html = (await res.text()).slice(0, 90000);
    }

    const found = [];
    const seenUrls = new Set();
    const pushMedia = (type, rawUrl, caption = '', priority = 2) => {
      const abs = normalizeMediaUrl(resolveAbsoluteUrl(rawUrl, res.url || target));
      if (!abs || isGarbageMediaUrl(abs)) return;
      if (seenUrls.has(abs)) return;
      seenUrls.add(abs);
      found.push({
        type,
        url: abs,
        caption: caption || titleHint || sourceHint || 'Source visual evidence',
        priority
      });
    };

    const ogVideoPatterns = [
      /<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video(?::secure_url|:url)?["']/gi
    ];
    for (const rx of ogVideoPatterns) {
      for (const m of html.matchAll(rx)) {
        if (/\.(mp4|webm|m3u8)(\?|$)/i.test(m[1])) pushMedia('video', m[1], titleHint, 1);
      }
    }

    // Extract JSON-LD primary article hero image(s) if present
    for (const ldMatch of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const parsed = JSON.parse(ldMatch[1]);
        const nodes = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [parsed];
        for (const node of nodes) {
          const img = node?.image || node?.thumbnailUrl;
          if (!img) continue;
          const imgs = Array.isArray(img) ? img : [img];
          for (const item of imgs) {
            const imgUrl = typeof item === 'string' ? item : item?.url;
            if (imgUrl) pushMedia('image', imgUrl, titleHint || sourceHint, 1);
          }
        }
      } catch {}
    }

    const imgMetaPatterns = [
      /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["'][^>]+content=["']([^"']+)["']/gi,
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["']/gi
    ];
    for (const rx of imgMetaPatterns) {
      for (const m of html.matchAll(rx)) {
        pushMedia('image', m[1], titleHint ? `${titleHint} (${sourceHint || 'Article Banner'})` : 'Article Banner', 1);
      }
    }

    // Fallback to inline <article>/<figure> images only if primary hero metadata was sparse
    if (found.length < 2) {
      const articleSlice = (html.match(/<(?:article|main)\b[\s\S]{0,40000}/i) || [html])[0];
      for (const m of articleSlice.matchAll(/<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["'][^>]*>/gi)) {
        const tag = m[0] || '';
        if (/(logo|icon|avatar|nav|brand|author|spinner|1x1)/i.test(tag)) continue;
        const wMatch = tag.match(/\bwidth=["']?(\d+)/i);
        if (wMatch && Number(wMatch[1]) > 0 && Number(wMatch[1]) < 260) continue;
        pushMedia('image', m[1], sourceHint || titleHint, 3);
        if (found.length >= 3) break;
      }
    }

    const ranked = found.sort((a, b) => a.priority - b.priority).slice(0, 5);
    const verified = [];
    for (const item of ranked) {
      if (item.type === 'video') {
        verified.push({ type: item.type, url: item.url, caption: item.caption });
        if (verified.length >= 2) break;
        continue;
      }
      const check = await verifyImageNotLogo(item.url);
      if (check.ok) {
        verified.push({ type: item.type, url: check.url || item.url, caption: item.caption });
        if (verified.length >= 2) break;
      }
    }
    return verified;
  } catch {
    return [];
  }
}

/**
 * Concurrency-capped batch media enrichment, URL normalization, and publisher-logo pruning.
 */
export async function enrichEventsWithMedia(events = [], { maxFetch = 50, concurrency = 8 } = {}) {
  // Pass 1: Normalize all existing media URLs, strip garbage URLs, and count repeated shared logos
  const urlFrequency = new Map();
  for (const ev of events) {
    const rawList = Array.isArray(ev?.media) && ev.media.length > 0
      ? ev.media
      : Array.isArray(ev?.details?.media) && ev.details.media.length > 0
        ? ev.details.media
        : [];
    const cleaned = [];
    for (const m of rawList) {
      if (!m?.url) continue;
      const normUrl = normalizeMediaUrl(m.url);
      if (isGarbageMediaUrl(normUrl)) continue;
      const normThumb = m.thumbnailUrl ? normalizeMediaUrl(m.thumbnailUrl) : '';
      cleaned.push({
        ...m,
        url: normUrl,
        ...(normThumb && !isGarbageMediaUrl(normThumb) ? { thumbnailUrl: normThumb } : {})
      });
    }
    if (cleaned.length > 0) {
      ev.media = cleaned;
      ev.details = { ...(ev.details || {}), media: cleaned };
      for (const cm of cleaned) {
        const keyUrl = String(cm.url || '').toLowerCase();
        if (keyUrl) urlFrequency.set(keyUrl, (urlFrequency.get(keyUrl) || 0) + 1);
      }
    } else if (ev) {
      if (ev.media) ev.media = [];
      if (ev.details?.media) ev.details.media = [];
    }
  }

  // Pass 2: Prune any image URL repeated across >= 2 distinct events (catches shared default logo cards)
  for (const ev of events) {
    const list = ev?.media || ev?.details?.media || [];
    if (list.length === 0) continue;
    const filtered = list.filter((m) => (urlFrequency.get(String(m.url || '').toLowerCase()) || 0) < 2);
    if (filtered.length !== list.length) {
      ev.media = filtered;
      ev.details = { ...(ev.details || {}), media: filtered };
    }
  }

  // Pass 3: Verify existing images on top 50 recent events so tiny publisher logo cards (<14KB) are pruned
  const recentWithMedia = events
    .filter((ev) => (ev?.media?.length || 0) > 0 && ev.media[0]?.type !== 'video')
    .slice(0, 50);
  const hashFreq = new Map();
  const checkedEntries = [];
  for (let i = 0; i < recentWithMedia.length; i += concurrency) {
    const batch = recentWithMedia.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (ev) => {
        const primary = ev.media[0];
        const check = await verifyImageNotLogo(primary.url);
        if (!check.ok) {
          ev.media = ev.media.slice(1);
          ev.details = { ...(ev.details || {}), media: ev.media };
        } else if (check.md5) {
          hashFreq.set(check.md5, (hashFreq.get(check.md5) || 0) + 1);
          checkedEntries.push({ ev, md5: check.md5 });
        }
      })
    );
  }
  for (const { ev, md5 } of checkedEntries) {
    if ((hashFreq.get(md5) || 0) >= 2) {
      ev.media = [];
      ev.details = { ...(ev.details || {}), media: [] };
    }
  }

  // Pass 4: Enrich events still missing verified media from direct article URLs & Bluesky AppView
  const candidates = [];
  for (const ev of events) {
    const hasMedia =
      (Array.isArray(ev?.details?.media) && ev.details.media.length > 0) ||
      (Array.isArray(ev?.media) && ev.media.length > 0);
    if (hasMedia) continue;
    if (!ev?.url || /news\.google\.com/i.test(ev.url) || /federalregister\.gov/i.test(ev.url)) continue;
    candidates.push(ev);
    if (candidates.length >= maxFetch) break;
  }

  let enrichedCount = 0;
  for (let i = 0; i < candidates.length; i += concurrency) {
    const batch = candidates.slice(i, i + concurrency);
    await Promise.all(
      batch.map(async (ev) => {
        const media = /bsky\.app/i.test(ev.url)
          ? await extractBlueskyPostMedia(ev.url, ev.title, ev.source)
          : await extractArticleMedia(ev.url, ev.title, ev.source);
        if (media.length > 0) {
          ev.media = media;
          ev.details = {
            ...(ev.details || {}),
            media
          };
          enrichedCount += 1;
        }
      })
    );
  }
  return enrichedCount;
}

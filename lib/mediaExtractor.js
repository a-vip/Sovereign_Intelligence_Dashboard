import { decodeHtmlEntities } from './geocoder.js';

const UA = 'SovDash-MediaEnricher/1.0 (+https://app.sovdash.com)';

function isGarbageMediaUrl(raw = '') {
  const u = String(raw || '').trim().toLowerCase();
  if (!u.startsWith('http://') && !u.startsWith('https://')) return true;
  if (u.startsWith('data:')) return true;
  if (/(favicon|sprite|spacer|pixel|1x1|badge|logo|wordmark|masthead|icon-\d+|apple-touch-icon|default-og|default_og|share-default|placeholder|fallback|avatar|profile_images|_normal\.|_mini\.|gravatar|author-|headshot|byline|twemoji|emoji|doubleclick|googlesyndication)/i.test(u)) {
    return true;
  }
  if (/\.svg(\?|$)/i.test(u)) return true;
  return false;
}

function resolveAbsoluteUrl(candidate, baseUrl) {
  try {
    return new URL(decodeHtmlEntities(candidate), baseUrl).href;
  } catch {
    return '';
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
    const res = await fetch(target, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3800)
    });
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
      const abs = resolveAbsoluteUrl(rawUrl, res.url || target);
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

    return found
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 3)
      .map(({ priority, ...rest }) => rest);
  } catch {
    return [];
  }
}

/**
 * Concurrency-capped batch media enrichment for new and historical events.
 */
export async function enrichEventsWithMedia(events = [], { maxFetch = 50, concurrency = 8 } = {}) {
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
        const media = await extractArticleMedia(ev.url, ev.title, ev.source);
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

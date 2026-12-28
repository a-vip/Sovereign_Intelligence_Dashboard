import crypto from 'crypto';
import { geocodeText, decodeHtmlEntities } from './geocoder.js';
import { classifyTechPolicySignal } from './policyClassifier.js';
import { stripHtmlToCleanText, stripInlineUrls } from './textClean.js';
import { normalizeMediaUrl, isGarbageMediaUrl, extractArticleMedia, verifyImageNotLogo } from './mediaExtractor.js';
import { initDb, saveEvents } from './db.js';
import { listSocialSources, markSocialSourceSynced } from './socialSourcesDb.js';

const UA = 'SovDash-Social-OSINT/2.9 (+https://app.sovdash.com)';

function md5(str) {
  return crypto.createHash('md5').update(String(str || '')).digest('hex');
}

function cleanTweetText(raw = '') {
  return stripInlineUrls(
    stripHtmlToCleanText(decodeHtmlEntities(raw))
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function isUsableSocialMediaUrl(url = '') {
  return Boolean(url) && !isGarbageMediaUrl(url);
}

function buildCleanSocialHeadline(text = '', extTitle = '') {
  const cleanExt = stripInlineUrls(String(extTitle || '').replace(/\s+/g, ' ').trim())
    .replace(/\s+[-|—]\s+(bellingcat|reuters|ap news|associated press|the kyiv independent|kyiv independent)$/i, '')
    .trim();
  if (cleanExt.length >= 20 && cleanExt.length <= 240) return cleanExt;

  const clean = stripInlineUrls(String(text || '').replace(/\s+/g, ' ').trim());
  if (!clean) return cleanExt || '';
  if (clean.length <= 240) {
    const multiSentence = clean.match(/^(.{35,200}?[.!?])\s+(.{25,})$/);
    if (multiSentence?.[1]) return multiSentence[1].trim();
    return clean;
  }
  // Prefer complete first sentence if substantial
  const firstSentence = clean.match(/^(.{40,235}?[.!?])(?:\s|$)/);
  if (firstSentence?.[1]) return firstSentence[1].trim();
  const sliced = clean.slice(0, 237);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 140 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
}

function buildCleanSocialSummary({ headline = '', text = '', extDesc = '', location = '', source = '' }) {
  const cleanExtDesc = stripInlineUrls(String(extDesc || '').replace(/\s+/g, ' ').trim());
  const cleanBody = stripInlineUrls(String(text || '').replace(/\s+/g, ' ').trim());
  const hlLower = headline.toLowerCase().trim();

  if (cleanExtDesc && cleanExtDesc.length >= 30 && cleanExtDesc.toLowerCase() !== hlLower) {
    return cleanExtDesc;
  }
  if (cleanBody && cleanBody.toLowerCase() !== hlLower) {
    if (hlLower.length >= 30 && cleanBody.toLowerCase().startsWith(hlLower.replace(/\.\.\.$/, ''))) {
      const remainder = cleanBody.slice(hlLower.length).replace(/^[\s.,:;—–-]+/, '').trim();
      if (remainder.length >= 25) return remainder;
    }
    return cleanBody;
  }
  const where = location && location !== 'Global Dispatch' ? ` in ${location}` : '';
  return `${cleanBody || headline} Reported via ${source}${where}.`;
}

async function fetchBskyAuthorPosts(bskyHandle, srcMeta) {
  if (!bskyHandle) return [];
  try {
    const url = `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(bskyHandle)}&limit=8&filter=posts_no_replies`;
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const json = await res.json();
    const out = [];
    const extThumbMd5Count = new Map();

    for (const entry of json.feed || []) {
      const post = entry?.post;
      const rec = post?.record;
      const text = cleanTweetText(rec?.text || '');
      if (!text || text.length < 24) continue;
      const uriParts = String(post.uri || '').split('/');
      const rkey = uriParts[uriParts.length - 1];
      const postUrl = rkey ? `https://bsky.app/profile/${bskyHandle}/post/${rkey}` : `https://x.com/${srcMeta.handle}`;

      const media = [];
      const emb = post.embed;
      const extTitle = cleanTweetText(emb?.external?.title || '');
      const extDesc = cleanTweetText(emb?.external?.description || '');
      const extUri = String(emb?.external?.uri || '').trim();

      if (emb?.images && Array.isArray(emb.images)) {
        for (const img of emb.images.slice(0, 4)) {
          const full = normalizeMediaUrl(img?.fullsize || img?.thumb || '');
          const thumb = normalizeMediaUrl(img?.thumb || img?.fullsize || '');
          if (isUsableSocialMediaUrl(full)) {
            media.push({ type: 'image', url: full, thumbnailUrl: thumb || full, caption: `@${srcMeta.handle} (via @${bskyHandle})` });
          }
        }
      } else if (emb?.media?.images) {
        for (const img of emb.media.images.slice(0, 4)) {
          const full = normalizeMediaUrl(img?.fullsize || img?.thumb || '');
          const thumb = normalizeMediaUrl(img?.thumb || img?.fullsize || '');
          if (isUsableSocialMediaUrl(full)) {
            media.push({ type: 'image', url: full, thumbnailUrl: thumb || full, caption: `@${srcMeta.handle}` });
          }
        }
      } else if (emb?.playlist) {
        const poster = normalizeMediaUrl(emb.thumbnail || '');
        media.push({
          type: 'video',
          url: emb.playlist,
          thumbnailUrl: isUsableSocialMediaUrl(poster) ? poster : '',
          caption: `@${srcMeta.handle} video clip`
        });
      } else if (emb?.external?.thumb) {
        const normExtThumb = normalizeMediaUrl(emb.external.thumb);
        const check = await verifyImageNotLogo(normExtThumb);
        if (check.ok) {
          if (check.md5) extThumbMd5Count.set(check.md5, (extThumbMd5Count.get(check.md5) || 0) + 1);
          media.push({
            type: 'image',
            url: check.url || normExtThumb,
            md5: check.md5 || '',
            caption: extTitle || `@${srcMeta.handle}`
          });
        } else if (extUri && /^https?:\/\//i.test(extUri)) {
          const hero = await extractArticleMedia(extUri, extTitle || text, `@${srcMeta.handle}`);
          if (hero.length > 0) media.push(hero[0]);
        }
      }

      out.push({
        url: postUrl,
        articleUrl: extUri,
        extTitle,
        extDesc,
        text,
        publishedAt: rec?.createdAt || post.indexedAt || new Date().toISOString(),
        media
      });
    }

    // Prune any repeated publisher fallback/logo image that appeared across >= 2 posts in the same feed
    for (const postItem of out) {
      postItem.media = postItem.media.filter((m) => {
        if (m.md5 && (extThumbMd5Count.get(m.md5) || 0) >= 2) return false;
        delete m.md5;
        return true;
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchTelegramPublicPosts(tgChannel, srcMeta) {
  if (!tgChannel) return [];
  try {
    const res = await fetch(`https://t.me/s/${encodeURIComponent(tgChannel)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return [];
    const html = await res.text();
    const chunks = html.split('<div class="tgme_widget_message_wrap').slice(1, 12);
    const out = [];

    for (const chunk of chunks) {
      const postIdMatch = chunk.match(/data-post="([^"]+)"/);
      const postPath = postIdMatch?.[1];
      if (!postPath) continue;
      const postUrl = `https://t.me/${postPath}`;

      const textM = chunk.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/);
      const text = cleanTweetText(textM?.[1] || '');
      if (!text || text.length < 24) continue;

      const timeM = chunk.match(/<time[^>]+datetime="([^"]+)"/);
      const publishedAt = timeM?.[1] || new Date().toISOString();

      const media = [];
      for (const pm of chunk.matchAll(/tgme_widget_message_photo_wrap[^>]+style="[^"]*background-image:url\('([^']+)'\)/g)) {
        if (pm[1]) media.push({ type: 'image', url: pm[1], caption: `@${srcMeta.handle} (via t.me/${tgChannel})` });
      }
      for (const vm of chunk.matchAll(/<video[^>]+src="([^"]+)"/g)) {
        if (vm[1]) media.push({ type: 'video', url: vm[1], caption: `@${srcMeta.handle} video (via t.me/${tgChannel})` });
      }

      out.push({ url: postUrl, text, publishedAt, media: media.slice(0, 4) });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchCustomRssPosts(rssUrl, srcMeta) {
  if (!rssUrl) return [];
  try {
    const res = await fetch(rssUrl, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const out = [];
    for (const block of items.slice(0, 8)) {
      const link = decodeHtmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
      const title = cleanTweetText((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const desc = cleanTweetText((block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '');
      const pubDate = decodeHtmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
      const media = [];
      for (const mm of block.matchAll(/(?:url|src)=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp|gif|mp4)[^"']*)["']/gi)) {
        const u = mm[1];
        const type = /\.mp4/i.test(u) ? 'video' : /\.gif/i.test(u) ? 'gif' : 'image';
        media.push({ type, url: u, caption: `@${srcMeta.handle}` });
      }
      const text = title.length >= 24 ? title : desc;
      if (!link || !text) continue;
      out.push({ url: link, text, publishedAt: pubDate || new Date().toISOString(), media: media.slice(0, 4) });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchXViaGoogleNewsAndFx(handle, srcMeta) {
  try {
    const q = `site:x.com/${handle}/status when:7d`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return [];
    const xml = await res.text();
    const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const out = [];
    for (const block of blocks.slice(0, 4)) {
      const rawTitle = decodeHtmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const link = decodeHtmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
      const pubDate = decodeHtmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
      const statusIdMatch = `${rawTitle} ${link}`.match(/status\/(\d{15,21})/);

      let text = cleanTweetText(rawTitle.replace(/\s+-\s+[^-]+$/, ''));
      let media = [];
      let canonicalUrl = link;

      if (statusIdMatch?.[1]) {
        canonicalUrl = `https://x.com/${handle}/status/${statusIdMatch[1]}`;
        try {
          const fxRes = await fetch(`https://api.fxtwitter.com/${encodeURIComponent(handle)}/status/${statusIdMatch[1]}`, {
            headers: { 'User-Agent': UA },
            signal: AbortSignal.timeout(4500)
          });
          if (fxRes.ok) {
            const fxJson = await fxRes.json();
            const tw = fxJson?.tweet;
            if (tw?.text) text = cleanTweetText(tw.text);
            const fxMedia = [
              ...(Array.isArray(tw?.media?.all) ? tw.media.all : []),
              ...(Array.isArray(tw?.media?.photos) ? tw.media.photos : []),
              ...(Array.isArray(tw?.media?.videos) ? tw.media.videos : []),
              ...(Array.isArray(tw?.quote?.media?.all) ? tw.quote.media.all : [])
            ];
            const seenFx = new Set();
            media = fxMedia
              .map((m) => ({
                type: m.type === 'video' ? 'video' : m.type === 'gif' ? 'gif' : 'image',
                url: m.url,
                thumbnailUrl: m.thumbnail_url || m.url,
                caption: `@${handle} on X`
              }))
              .filter((m) => {
                if (!isUsableSocialMediaUrl(m.url)) return false;
                if (seenFx.has(m.url)) return false;
                seenFx.add(m.url);
                return true;
              });
            if (tw?.created_at) {
              out.push({ url: canonicalUrl, text, publishedAt: new Date(tw.created_at).toISOString(), media: media.slice(0, 4) });
              continue;
            }
          }
        } catch {}
      }

      if (text && text.length >= 24 && canonicalUrl) {
        out.push({ url: canonicalUrl, text, publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(), media });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchOfficialXTimeline(handle, bearerToken, srcMeta) {
  if (!bearerToken) return [];
  try {
    const userRes = await fetch(`https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}`, {
      headers: { Authorization: `Bearer ${bearerToken}` },
      signal: AbortSignal.timeout(4500)
    });
    if (!userRes.ok) return [];
    const userJson = await userRes.json();
    const uid = userJson?.data?.id;
    if (!uid) return [];

    const tlRes = await fetch(
      `https://api.x.com/2/users/${uid}/tweets?max_results=8&exclude=replies,retweets&tweet.fields=created_at,attachments&expansions=attachments.media_keys&media.fields=type,url,preview_image_url,variants`,
      { headers: { Authorization: `Bearer ${bearerToken}` }, signal: AbortSignal.timeout(5000) }
    );
    if (!tlRes.ok) return [];
    const tl = await tlRes.json();
    const mediaMap = new Map();
    for (const m of tl?.includes?.media || []) {
      const mp4 = (m.variants || []).find((v) => v.content_type === 'video/mp4')?.url;
      mediaMap.set(m.media_key, {
        type: m.type === 'video' ? 'video' : m.type === 'animated_gif' ? 'gif' : 'image',
        url: mp4 || m.url || m.preview_image_url,
        thumbnailUrl: m.preview_image_url || m.url,
        caption: `@${srcMeta.handle} on X`
      });
    }
    return (tl.data || []).map((t) => ({
      url: `https://x.com/${handle}/status/${t.id}`,
      text: cleanTweetText(t.text || ''),
      publishedAt: t.created_at || new Date().toISOString(),
      media: (t.attachments?.media_keys || []).map((k) => mediaMap.get(k)).filter(Boolean)
    })).filter((p) => p.text.length >= 24);
  } catch {
    return [];
  }
}

export async function ingestEnabledSocialSources({ persistToDb = true, maxHandles = 60 } = {}) {
  const sources = await listSocialSources();
  const enabledSources = sources.filter((s) => s.enabled).slice(0, maxHandles);
  const bearer = process.env.X_BEARER_TOKEN || process.env.TWITTER_BEARER_TOKEN || '';

  const collectedEvents = [];
  const perSourceStats = [];

  for (let i = 0; i < enabledSources.length; i += 4) {
    const batch = enabledSources.slice(i, i + 4);
    await Promise.all(
      batch.map(async (src) => {
        let posts = [];
        if (bearer) {
          posts = await fetchOfficialXTimeline(src.handle, bearer, src);
        }
        if (posts.length === 0 && src.custom_rss_url) {
          posts = await fetchCustomRssPosts(src.custom_rss_url, src);
        }
        if (posts.length === 0 && src.bluesky_handle) {
          posts = await fetchBskyAuthorPosts(src.bluesky_handle, src);
        }
        if (posts.length === 0 && src.telegram_channel) {
          posts = await fetchTelegramPublicPosts(src.telegram_channel, src);
        }
        if (posts.length === 0) {
          posts = await fetchXViaGoogleNewsAndFx(src.handle, src);
        }

        let mappedCount = 0;
        for (const p of posts) {
          const searchForGeo = `${p.extTitle || ''} ${p.text || ''} ${p.extDesc || ''}`.trim();
          const geo = geocodeText(searchForGeo, '', `x.com/${src.handle}`);
          if (!geo?.hasExplicitLocation || geo.lat === null || geo.lon === null) continue;

          const cls = classifyTechPolicySignal(searchForGeo, '', `x.com/${src.handle}`);
          const validPillar = cls.domainPillar && cls.domainPillar !== 'None'
            ? cls.domainPillar
            : `${src.category_hint || 'Conflict'} Intelligence`;
          const title = buildCleanSocialHeadline(p.text, p.extTitle);
          const summary = buildCleanSocialSummary({
            headline: title,
            text: p.text,
            extDesc: p.extDesc,
            location: geo.name,
            source: `@${src.handle}`
          });
          const cleanMedia = (Array.isArray(p.media) ? p.media : [])
            .map((m) => ({
              ...m,
              url: normalizeMediaUrl(m?.url || ''),
              ...(m?.thumbnailUrl ? { thumbnailUrl: normalizeMediaUrl(m.thumbnailUrl) } : {})
            }))
            .filter((m) => isUsableSocialMediaUrl(m?.url));
          const cat = cls.isRelevant ? cls.category : (src.category_hint || 'Conflict');
          const sev = cls.isRelevant
            ? cls.severity
            : /\b(strike|airstrike|attack|missile|bomb|war|invasion|shipyard|sever.*diplomatic|killed|raid)\b/i.test(searchForGeo)
              ? 4
              : /\b(warning|alert|exercise|buildup|deployment|sanction|detain|riot|protest)\b/i.test(searchForGeo)
                ? 3
                : /\b(report|analysis|update|explainer|thread|poll|statement|briefing|scheduled)\b/i.test(searchForGeo)
                  ? 1
                  : 2;
          const iso = Number.isFinite(Date.parse(p.publishedAt)) ? new Date(p.publishedAt).toISOString() : new Date().toISOString();

          collectedEvents.push({
            id: md5(p.url || `${src.handle}:${title}`),
            title,
            category: cat,
            severity: sev,
            location: geo.name || 'Global Dispatch',
            lat: geo.lat,
            lon: geo.lon,
            url: p.url,
            source: `@${src.handle}`,
            media: cleanMedia,
            timestamp: iso,
            original_post_time: iso,
            status: 'published',
            details: {
              source: `@${src.handle}`,
              socialHandle: `@${src.handle}`,
              ...(p.articleUrl ? { articleUrl: p.articleUrl } : {}),
              sourceChannel: 'x_osint',
              summary,
              media: cleanMedia,
              domainPillar: validPillar
            }
          });
          mappedCount += 1;
        }

        await markSocialSourceSynced(src.handle, mappedCount);
        perSourceStats.push({ handle: src.handle, fetched: posts.length, geocoded: mappedCount });
      })
    );
  }

  let savedCount = 0;
  if (persistToDb && process.env.POSTGRES_URL && collectedEvents.length > 0) {
    try {
      await initDb();
      await saveEvents(collectedEvents);
      savedCount = collectedEvents.length;
    } catch (err) {
      console.error('[SocialIngestor] DB save warning:', err.message);
    }
  }

  return {
    totalHandlesChecked: enabledSources.length,
    eventsCollected: collectedEvents.length,
    savedToDb: savedCount,
    events: collectedEvents,
    perSourceStats
  };
}

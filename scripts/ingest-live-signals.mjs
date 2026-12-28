#!/usr/bin/env node
/**
 * Sovereign Observatory — Continuous 3-Hour Rolling OSINT Ingestion & Persistence Engine
 *
 * Aggregates multi-source international signals across all 5 SovDash pillars:
 *  - scrapeAllRss() across built-in & custom RSS feeds
 *  - fetchFederalRegisterAiSignals(30) official US regulatory filings
 *  - Tier-1 Google News RSS (Reuters, AP, BBC, FT, Bloomberg, Guardian, Al Jazeera,
 *    France24, DW, BleepingComputer, The Record, TechCrunch, Wired, Nikkei) across 7d & 21d
 *
 * Classifies strictly with classifyTechPolicySignal, geocodes strictly with geocodeText
 * (ZERO fabricated publisher HQ pins), merges with the existing rolling 90-day window in
 * data/liveSignalsSnapshot.json (up to 450 events + 220 RSS items), and optionally syncs to
 * Neon PostgreSQL if POSTGRES_URL is available.
 *
 * Usage: node scripts/ingest-live-signals.mjs
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { scrapeAllRss, fetchFederalRegisterAiSignals } from '../lib/rssParser.js';
import { classifyTechPolicySignal } from '../lib/policyClassifier.js';
import { geocodeText, decodeHtmlEntities } from '../lib/geocoder.js';
import { stripHtmlToCleanText, stripInlineUrls } from '../lib/textClean.js';
import { fetchAllGlobalDisasters } from '../lib/disasterFeeds.js';
import { enrichEventsWithMedia } from '../lib/mediaExtractor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'data', 'liveSignalsSnapshot.json');

const TIER1_NEWS_SITE_FILTER =
  '(site:reuters.com OR site:apnews.com OR site:bbc.com OR site:ft.com OR site:bloomberg.com OR site:theguardian.com OR site:aljazeera.com OR site:france24.com OR site:dw.com OR site:techcrunch.com OR site:bleepingcomputer.com OR site:therecord.media OR site:wired.com OR site:cnbc.com OR site:nikkei.com)';

const PILLAR_QUERIES = [
  {
    name: 'AI Regulation & Governance',
    query: `${TIER1_NEWS_SITE_FILTER} ("AI regulation" OR "AI law" OR "AI Act" OR "AI safety" OR "artificial intelligence bill" OR "frontier AI") when:21d`
  },
  {
    name: 'Autonomous Weapons & Defense AI',
    query: `${TIER1_NEWS_SITE_FILTER} ("autonomous weapon" OR "military AI" OR "drone swarm" OR "Pentagon AI" OR "defense AI" OR "killer robot") when:21d`
  },
  {
    name: 'Cyber & State Espionage',
    query: `${TIER1_NEWS_SITE_FILTER} ("cyberattack" OR "state-backed hackers" OR "ransomware" OR "zero-day" OR "critical infrastructure hack" OR "CISA") when:21d`
  },
  {
    name: 'Surveillance, Biometrics & Spyware',
    query: `${TIER1_NEWS_SITE_FILTER} ("facial recognition" OR "biometric surveillance" OR "spyware" OR "Pegasus" OR "data protection fine" OR "GDPR fine") when:21d`
  },
  {
    name: 'Compute, Data Centers & Chips',
    query: `${TIER1_NEWS_SITE_FILTER} ("semiconductor export" OR "chip ban" OR "AI data center" OR "TSMC" OR "ASML" OR "Nvidia export" OR "sovereign AI compute") when:21d`
  },
  {
    name: 'Global Breaking AI Policy (7d)',
    query: `${TIER1_NEWS_SITE_FILTER} ("artificial intelligence" OR "cybersecurity" OR "deepfake") when:7d`
  },
  {
    name: 'Kinetic Conflict, Strikes & Diplomatic Crises (3d)',
    query: `${TIER1_NEWS_SITE_FILTER} ("military strike" OR "airstrikes" OR "launched strikes" OR "attack on" OR "diplomatic relations" OR "missile strike" OR "precision strike") when:3d`
  }
];

function md5(str) {
  return crypto.createHash('md5').update(String(str || '')).digest('hex');
}

function normUrl(u = '') {
  return String(u || '').toLowerCase().split('?')[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
}

function normTitle(t = '') {
  return String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
}

function toIso(raw) {
  const s = String(raw || '').trim();
  if (!s) return new Date().toISOString();
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : new Date().toISOString();
}

async function fetchTier1GoogleNewsQuery(qObj) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(qObj.query)}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SovDash-OSINT-Ingestor/2.7 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const out = [];
    for (const block of blocks) {
      const rawTitle = decodeHtmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const title = stripHtmlToCleanText(rawTitle.replace(/\s+-\s+[^-]+$/, '').trim() || rawTitle);
      const link = decodeHtmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
      const pubDate = decodeHtmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
      const srcName = stripHtmlToCleanText(decodeHtmlEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '')) || 'Tier-1 OSINT Wire';
      const desc = stripHtmlToCleanText(decodeHtmlEntities((block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || ''));
      if (!title || !link || !link.startsWith('http')) continue;
      out.push({ title, url: link, publishedAt: toIso(pubDate), source: srcName, summary: desc, pillarHint: qObj.name });
    }
    return out;
  } catch {
    return [];
  }
}

function loadExisting() {
  if (!fs.existsSync(OUT_FILE)) return { events: [], rssItems: [] };
  try {
    const j = JSON.parse(fs.readFileSync(OUT_FILE, 'utf8'));
    return {
      events: Array.isArray(j.events) ? j.events : [],
      rssItems: Array.isArray(j.rssItems) ? j.rssItems : []
    };
  } catch {
    return { events: [], rssItems: [] };
  }
}

async function main() {
  const now = Date.now();
  const retentionFloorMs = now - 90 * 86400000;
  const existing = loadExisting();

  const [rssScraped, fedRegSignals, googleBatches, disasterSignals] = await Promise.all([
    scrapeAllRss().catch(() => []),
    fetchFederalRegisterAiSignals(30).catch(() => []),
    Promise.all(PILLAR_QUERIES.map(fetchTier1GoogleNewsQuery)),
    fetchAllGlobalDisasters({ include90dBackfill: true }).catch(() => [])
  ]);

  const eventsByKey = new Map();
  const rssByKey = new Map();

  const addEvent = (ev) => {
    const lat = Number(ev.lat);
    const lon = Number(ev.lon);
    const cleanTitle = stripInlineUrls(stripHtmlToCleanText(ev.title || ''));
    if (!cleanTitle || !ev.url || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const tsMs = Date.parse(ev.original_post_time || ev.timestamp || '');
    if (!Number.isFinite(tsMs) || tsMs < retentionFloorMs || tsMs > now + 86400000) return;

    const uKey = normUrl(ev.url);
    const tKey = normTitle(cleanTitle);
    const existingRec = (uKey && eventsByKey.get(`u:${uKey}`)) || (tKey && eventsByKey.get(`t:${tKey}`)) || null;
    const incomingMedia = Array.isArray(ev.details?.media) && ev.details.media.length > 0
      ? ev.details.media
      : Array.isArray(ev.media) && ev.media.length > 0
        ? ev.media
        : [];
    const incomingSummary = stripInlineUrls(stripHtmlToCleanText(ev.details?.summary || ev.summary || ''));
    if (existingRec) {
      if (cleanTitle && (existingRec.title?.endsWith('...') || (cleanTitle.length > existingRec.title.length && !cleanTitle.endsWith('...')))) {
        existingRec.title = cleanTitle;
      }
      if (
        incomingSummary &&
        incomingSummary.toLowerCase() !== existingRec.title.toLowerCase() &&
        (!existingRec.details?.summary || existingRec.details.summary.toLowerCase() === existingRec.title.toLowerCase() || incomingSummary.length > existingRec.details.summary.length)
      ) {
        existingRec.details = { ...(existingRec.details || {}), summary: incomingSummary.slice(0, 480) };
      }
      if ((!existingRec.details?.media || existingRec.details.media.length === 0) && incomingMedia.length > 0) {
        existingRec.media = incomingMedia;
        existingRec.details = { ...(existingRec.details || {}), media: incomingMedia };
      }
      return;
    }

    const cleanSource = (raw = '', socialHandle = '') => {
      const s = String(raw || '')
        .replace(/\s*[—–-]\s*Authoritative X\s*\/\s*OSINT Wire/gi, '')
        .replace(/\(\s*Authoritative X\s*\/\s*OSINT Wire\s*\)/gi, '')
        .trim();
      if (socialHandle && /^@/.test(socialHandle)) return socialHandle;
      const m = s.match(/^(@[A-Za-z0-9_]+)\s*\([^)]+\)$/);
      return (m ? m[1] : s) || 'OSINT Wire';
    };
    const nextSource = cleanSource(ev.source, ev.details?.socialHandle).slice(0, 120);
    const nextDetSource = cleanSource(ev.details?.source || ev.source, ev.details?.socialHandle);

    const rec = {
      id: ev.id || md5(ev.url || cleanTitle),
      title: cleanTitle,
      url: ev.url,
      source: nextSource,
      timestamp: new Date(tsMs).toISOString(),
      original_post_time: new Date(tsMs).toISOString(),
      category: ev.category || 'Political',
      severity: Number(ev.severity || 2),
      location: ev.location || 'Global',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      ...(incomingMedia.length > 0 ? { media: incomingMedia } : {}),
      details: {
        ...(ev.details || {}),
        source: nextDetSource,
        ...(incomingMedia.length > 0 ? { media: incomingMedia } : {}),
        summary: stripInlineUrls(stripHtmlToCleanText(ev.details?.summary || ev.summary || `${nextSource} reported in ${ev.location}.`)).slice(0, 480)
      }
    };
    if (uKey) eventsByKey.set(`u:${uKey}`, rec);
    if (tKey) eventsByKey.set(`t:${tKey}`, rec);
  };

  const addRss = (item) => {
    const cleanTitle = stripInlineUrls(stripHtmlToCleanText(item.title || ''));
    if (!cleanTitle || !item.url) return;
    const tsMs = Date.parse(item.published_at || item.timestamp || '');
    if (!Number.isFinite(tsMs) || tsMs < retentionFloorMs) return;
    const uKey = normUrl(item.url);
    const tKey = normTitle(cleanTitle);
    if ((uKey && rssByKey.has(`u:${uKey}`)) || (tKey && rssByKey.has(`t:${tKey}`))) return;
    const rec = {
      id: item.id || md5(item.url),
      title: cleanTitle,
      url: item.url,
      source: String(item.source || 'OSINT RSS').slice(0, 100),
      sid: item.sid || 'osint-tier1',
      location: item.location || 'Global / Multilateral',
      latitude: item.latitude ?? null,
      longitude: item.longitude ?? null,
      hasExplicitLocation: Boolean(item.hasExplicitLocation),
      category: item.category || 'Political',
      severity: Number(item.severity || 2),
      domainPillar: item.domainPillar || 'AI Governance & Policy',
      mitRisk: item.mitRisk || null,
      isAcademic: Boolean(item.isAcademic),
      published_at: new Date(tsMs).toISOString(),
      summary: stripInlineUrls(stripHtmlToCleanText(item.summary || '')).slice(0, 380)
    };
    if (uKey) rssByKey.set(`u:${uKey}`, rec);
    if (tKey) rssByKey.set(`t:${tKey}`, rec);
  };

  // Seed existing retained items first (re-evaluating target geocoding & calibrated S1-S5 severity)
  for (const e of existing.events) {
    const cls = classifyTechPolicySignal(e.title || '', e.details?.summary || '', e.source || '');
    const reGeo = geocodeText(e.title || '', e.details?.summary || '', e.source || '');
    const shouldFixGeo =
      (e.location === 'United States' || !e.location) &&
      reGeo?.hasExplicitLocation &&
      reGeo.name &&
      reGeo.name !== 'United States';
    const nextSev = cls.isRelevant
      ? (e.category === 'Disaster' && Number(e.severity) >= 3 ? Number(e.severity) : cls.severity)
      : Number(e.severity || 1);
    const nextCat = cls.isRelevant && cls.domainPillar === 'Kinetic Conflict & Security' ? 'Conflict' : e.category;
    addEvent({
      ...e,
      category: nextCat,
      severity: nextSev,
      ...(shouldFixGeo ? { location: reGeo.name, lat: reGeo.lat, lon: reGeo.lon } : {}),
      details: {
        ...(e.details || {}),
        ...(cls.isRelevant && cls.domainPillar === 'Kinetic Conflict & Security' ? { domainPillar: cls.domainPillar } : {})
      }
    });
  }
  for (const r of existing.rssItems) {
    const cls = classifyTechPolicySignal(r.title || '', r.summary || '', r.sid || r.source || '');
    addRss({
      ...r,
      ...(cls.isRelevant ? { severity: cls.severity } : { severity: 1 })
    });
  }

  // 1) Federal Register rules/notices
  for (const fr of fedRegSignals) addEvent(fr);

  // 2) Built-in RSS feeds
  for (const item of rssScraped) {
    addRss(item);
    if (item.hasExplicitLocation && item.latitude != null && item.longitude != null) {
      addEvent({
        id: `rss-${item.id}`,
        title: item.title,
        url: item.url,
        source: item.source,
        timestamp: item.published_at,
        original_post_time: item.published_at,
        category: item.category,
        severity: item.severity,
        location: item.location,
        lat: item.latitude,
        lon: item.longitude,
        details: {
          summary: item.summary,
          source: item.source,
          sid: item.sid,
          domainPillar: item.domainPillar,
          mitRisk: item.mitRisk
        }
      });
    }
  }

  // 3) Tier-1 Google News multi-pillar queries
  for (const batch of googleBatches) {
    for (const art of batch) {
      const cls = classifyTechPolicySignal(art.title, art.summary, 'tier1-news');
      if (!cls.isRelevant) continue;
      const geo = geocodeText(art.title, art.summary, 'tier1-news');
      addRss({
        id: md5(art.url),
        title: art.title,
        url: art.url,
        source: art.source,
        sid: 'tier1-gnews',
        location: geo.hasExplicitLocation ? geo.name : 'Global / Multilateral',
        latitude: geo.hasExplicitLocation ? geo.lat : null,
        longitude: geo.hasExplicitLocation ? geo.lon : null,
        hasExplicitLocation: geo.hasExplicitLocation,
        category: cls.category,
        severity: cls.severity,
        domainPillar: cls.domainPillar,
        published_at: art.publishedAt,
        summary: art.summary || `${art.source} report on ${cls.domainPillar}.`
      });
      if (geo.hasExplicitLocation && geo.lat != null && geo.lon != null) {
        addEvent({
          id: `t1-${md5(art.url).slice(0, 14)}`,
          title: art.title,
          url: art.url,
          source: art.source,
          timestamp: art.publishedAt,
          original_post_time: art.publishedAt,
          category: cls.category,
          severity: cls.severity,
          location: geo.name,
          lat: geo.lat,
          lon: geo.lon,
          details: {
            summary: art.summary || `${art.source} documented this ${cls.domainPillar} signal in ${geo.name}.`,
            source: art.source,
            domainPillar: cls.domainPillar,
            verificationStatus: 'active'
          }
        });
      }
    }
  }

  // 3b) Authoritative Global Disasters (USGS 30d + 90d Backfill, GDACS, NOAA NHC, AI Grid/Emergency Systems)
  for (const dis of disasterSignals || []) {
    addEvent(dis);
  }
  console.log(`[ingest-live] Global Disaster feeds collected: ${(disasterSignals || []).length}`);

  // 3c) Authoritative X / OSINT Handles (Bluesky/Telegram/Google News X-status/FxTwitter media)
  try {
    const { ingestEnabledSocialSources } = await import('../lib/socialOsintIngestor.js');
    const socialRes = await ingestEnabledSocialSources({ persistToDb: false, maxHandles: 60 });
    for (const ev of socialRes.events || []) {
      addEvent(ev);
    }
    console.log(`[ingest-live] Social OSINT handles checked=${socialRes.totalHandlesChecked}, events=${socialRes.eventsCollected}`);
  } catch (socErr) {
    console.warn('[ingest-live] Social OSINT ingest skipped:', socErr.message);
  }

  const allSorted = Array.from(new Set(eventsByKey.values()))
    .sort((a, b) => Date.parse(b.original_post_time) - Date.parse(a.original_post_time));

  // Keep balanced coverage across 7d, 21d, and 90d backfill horizons (Disasters + OSINT + Policy)
  const uniqueEvents = allSorted.slice(0, 650);

  // 4) Backfill & enrich existing/new direct-URL feed items with article banner / photo / video evidence
  try {
    const enrichedCount = await enrichEventsWithMedia(uniqueEvents, { maxFetch: 140, concurrency: 10 });
    console.log(`[ingest-live] Media enriched on ${enrichedCount} articles (total with media: ${uniqueEvents.filter((e) => e.details?.media?.length > 0).length}).`);
  } catch (mediaErr) {
    console.warn('[ingest-live] Media enrichment skipped:', mediaErr.message);
  }

  const uniqueRss = Array.from(new Set(rssByKey.values()))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
    .slice(0, 220);

  const d7Count = uniqueEvents.filter((e) => (now - Date.parse(e.original_post_time)) <= 7 * 86400000).length;
  const d21Count = uniqueEvents.filter((e) => (now - Date.parse(e.original_post_time)) <= 21 * 86400000).length;

  const snapshot = {
    updatedAt: new Date(now).toISOString(),
    eventCount: uniqueEvents.length,
    rssCount: uniqueRss.length,
    d7Count,
    d21Count,
    events: uniqueEvents,
    rssItems: uniqueRss
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
  console.log(
    `[ingest-live] Saved ${uniqueEvents.length} events (7d=${d7Count}, 21d=${d21Count}) and ${uniqueRss.length} RSS items to ${OUT_FILE}`
  );

  // Best-effort Neon PostgreSQL sync when POSTGRES_URL is available
  if (process.env.POSTGRES_URL) {
    try {
      const { initDb, saveEvents, saveRssItems } = await import('../lib/db.js');
      await initDb();
      await saveEvents(uniqueEvents.slice(0, 160));
      await saveRssItems(uniqueRss.slice(0, 120));
      console.log('[ingest-live] Synced batch to Neon PostgreSQL.');
    } catch (dbErr) {
      console.warn('[ingest-live] Neon sync skipped (non-fatal):', dbErr.message);
    }
  }
}

main().catch((err) => {
  console.error('[ingest-live] Fatal:', err);
  process.exit(1);
});

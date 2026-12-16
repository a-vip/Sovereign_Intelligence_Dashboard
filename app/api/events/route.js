import { NextResponse } from 'next/server';
import { initDb, saveEvents, getEvents, getRssItems, getArchivedInfo, isEventArchived, getUserById } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { RSS_FALLBACK, scrapeAllRss, fetchFederalRegisterAiSignals } from '@/lib/rssParser';
import { fetchAllGlobalDisasters } from '@/lib/disasterFeeds';
import HISTORICAL_ARCHIVE from '@/data/historicalSignalsArchive.json';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';

const REMOTE_LIVE_SNAPSHOT_URL =
  'https://raw.githubusercontent.com/a-vip/Sovereign_Intelligence_Dashboard/main/data/liveSignalsSnapshot.json';
let remoteSnapshotCache = { fetchedAt: 0, events: [] };

async function getRollingLiveSnapshotEvents() {
  const now = Date.now();
  if (remoteSnapshotCache.events.length > 0 && now - remoteSnapshotCache.fetchedAt < 5 * 60 * 1000) {
    return remoteSnapshotCache.events;
  }
  try {
    const res = await fetch(REMOTE_LIVE_SNAPSHOT_URL, {
      headers: { 'User-Agent': 'SovereignObservatory/2.7' },
      signal: AbortSignal.timeout(2200),
      cache: 'no-store'
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.events) && json.events.length > 0) {
        remoteSnapshotCache = { fetchedAt: now, events: json.events };
        return json.events;
      }
    }
  } catch {}
  return Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events : [];
}
import { getRouteCache, setRouteCache, clearRouteCache } from '@/lib/cache';
import { geocodeText, geocodeTextWithGeoNames, decodeHtmlEntities, disperseCoLocatedEvents } from '@/lib/geocoder';
import { stripHtmlToCleanText, stripInlineUrls } from '@/lib/textClean';
import { classifyTechPolicySignal } from '@/lib/policyClassifier';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { resolveEffectiveAccountContext } from '@/lib/teamWorkspaceDb';
import { getTierSpec } from '@/lib/tierEntitlements';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const CACHE_EXPIRY = 300000; // 5 minutes fresh server cache
const STALE_MAX_AGE = 30 * 60 * 1000; // 30 minutes stale-while-revalidate window
const inFlightRefresh = new Map();
let isDbInitialized = false;

const GDELT_DOC_API =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=(%22artificial%20intelligence%22%20OR%20%22AI%20regulation%22%20OR%20%22EU%20AI%20Act%22%20OR%20%22autonomous%20weapons%22%20OR%20%22cyberattack%22%20OR%20%22ransomware%22%20OR%20%22facial%20recognition%22%20OR%20%22spyware%22%20OR%20%22semiconductor%20export%22)%20sourcelang:english&mode=artlist&maxrecords=100&format=json';

const CURATED_STATIC_MARKERS = [];

function cleanDisplaySource(raw = '', socialHandle = '') {
  const s = String(raw || '')
    .replace(/\s*[—–-]\s*Authoritative X\s*\/\s*OSINT Wire/gi, '')
    .replace(/\(\s*Authoritative X\s*\/\s*OSINT Wire\s*\)/gi, '')
    .trim();
  if (socialHandle && /^@/.test(socialHandle)) return socialHandle;
  const m = s.match(/^(@[A-Za-z0-9_]+)\s*\([^)]+\)$/);
  if (m) return m[1];
  return s;
}

function generateHashId(url, title) {
  const seed = url || title || Math.random().toString();
  return crypto.createHash('md5').update(seed).digest('hex');
}

function parseEventDate(raw) {
  if (!raw) return 0;
  if (typeof raw === 'string') {
    const s = raw.trim();
    if (/^\d{14}$/.test(s)) {
      return new Date(s.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6Z')).getTime() || 0;
    }
    if (/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i.test(s)) {
      return new Date(s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i, '$1-$2-$3T$4:$5:$6Z')).getTime() || 0;
    }
  }
  const d = new Date(raw).getTime();
  return isNaN(d) ? 0 : d;
}

function loadStaticEvents() {
  const staticPath = path.join(process.cwd(), 'public', 'data', 'events.json');
  const results = [];
  try {
    if (fs.existsSync(staticPath)) {
      const data = fs.readFileSync(staticPath, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) results.push(...parsed);
    }
  } catch (err) {
    console.error('Error loading static events:', err);
  }
  if (Array.isArray(HISTORICAL_ARCHIVE?.events)) {
    results.push(...HISTORICAL_ARCHIVE.events);
  }
  return results;
}

async function fetchGdeltTechPolicy() {
  try {
    const docRes = await fetch(GDELT_DOC_API, { signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (!docRes || !docRes.ok) return [];
    const doc = await docRes.json();
    const articles = doc.articles || [];
    const events = [];

    for (const a of articles) {
      const cleanTitle = decodeHtmlEntities(a.title || '');
      if (!cleanTitle) continue;

      const cls = classifyTechPolicySignal(cleanTitle, '', a.domain || '');
      if (!cls.isRelevant) continue;

      const geo = await geocodeTextWithGeoNames(cleanTitle, a.sourcecountry || '', a.domain || '');
      if (!geo.hasExplicitLocation || geo.lat === null || geo.lon === null) continue;

      const parsedMs = parseEventDate(a.seendate);
      const ts = parsedMs > 0 ? new Date(parsedMs).toISOString() : new Date().toISOString();

      events.push({
        id: generateHashId(a.url, cleanTitle),
        title: cleanTitle,
        url: a.url,
        source: a.domain || 'GDELT Wire',
        timestamp: ts,
        original_post_time: ts,
        category: cls.category,
        severity: cls.severity,
        location: geo.name,
        lat: geo.lat,
        lon: geo.lon,
        details: {
          summary: `International ${cls.domainPillar} signal reported via ${a.domain || 'OSINT wire'} (${geo.name}).`,
          domainPillar: cls.domainPillar,
          region: geo.region,
          sourcecountry: a.sourcecountry
        }
      });
    }

    return events;
  } catch (err) {
    console.warn('GDELT Fetch skipped:', err.message);
    return [];
  }
}

function getTitleKeywords(title) {
  const stopWords = new Set([
    'a', 'about', 'after', 'against', 'all', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'before',
    'between', 'both', 'but', 'by', 'can', 'could', 'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have',
    'how', 'in', 'into', 'is', 'it', 'its', 'more', 'most', 'new', 'no', 'not', 'of', 'on', 'or', 'other',
    'our', 'out', 'over', 'says', 'should', 'so', 'some', 'than', 'that', 'the', 'their', 'them', 'then',
    'there', 'these', 'they', 'this', 'to', 'under', 'up', 'use', 'using', 'was', 'we', 'were', 'what',
    'when', 'where', 'which', 'while', 'who', 'why', 'will', 'with', 'would', 'amid', 'warns', 'warn', 'first'
  ]);

  return new Set(
    String(title || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word))
  );
}

function calculateTitleFuzzySimilarity(title1, title2) {
  const words1 = getTitleKeywords(title1);
  const words2 = getTitleKeywords(title2);
  if (words1.size === 0 || words2.size === 0) return 0;

  let intersection = 0;
  words1.forEach(w => {
    if (words2.has(w)) intersection++;
  });
  const union = words1.size + words2.size - intersection;
  return intersection / union;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTs = (searchParams.get('timespan') || '24h').toLowerCase();
    const forceRefresh = searchParams.get('refresh') === 'true' || searchParams.get('force') === 'true';
    const now = Date.now();

    if (!isDbInitialized) {
      try {
        await initDb();
        isDbInitialized = true;
      } catch (dbErr) {
        console.warn('[/api/events] initDb fallback (DB unavailable/quota):', dbErr.message);
      }
    }

    // Resolve requester tier & allowed historical signal depth (21d Explorer, 90d Pro, all Team/Enterprise)
    let entitlements = getTierSpec('explorer');
    let isAnonymous = true;
    try {
      const session = extractSessionPayload(request);
      if (session?.email) {
        isAnonymous = false;
        const dbUser = session.uid ? await getUserById(session.uid).catch(() => null) : null;
        const account = await resolveEffectiveAccountContext(
          dbUser || { id: session.uid || session.email, email: session.email, role: session.role || 'analyst', tier: session.tier || 'free' },
          { impersonatedTier: extractImpersonatedTier(request, session) }
        );
        if (account?.entitlements) entitlements = account.entitlements;
      }
    } catch {}

    const cacheControlHeader =
      isAnonymous && !forceRefresh
        ? 'public, s-maxage=45, stale-while-revalidate=300'
        : 'private, no-store, max-age=0';

    const effectiveTier = entitlements.id || 'explorer';
    const allowedMaxDays = Number(entitlements.maxSignalDays || 21);
    const normalizedReq = requestedTs === 'today' || requestedTs === '24h' ? '7d' : requestedTs;
    const requestedTsNorm = ['7d', '21d', '30d', '90d', 'all'].includes(normalizedReq) ? normalizedReq : '7d';
    const requestedDays =
      requestedTsNorm === '7d' ? 7 : requestedTsNorm === '21d' ? 21 : requestedTsNorm === '30d' ? 30 : requestedTsNorm === '90d' ? 90 : 36500;
    const horizonClamped = requestedDays > allowedMaxDays;
    const ts = horizonClamped ? (allowedMaxDays >= 90 ? '90d' : '21d') : requestedTsNorm;
    const requiredTier = horizonClamped ? (requestedTsNorm === 'all' ? 'team' : 'pro') : null;
    const maxDays =
      ts === '7d' ? 7 : ts === '21d' ? 21 : ts === '30d' ? 30 : ts === '90d' ? 90 : 36500;
    const markerCap =
      ts === '7d' ? 140 : ts === '21d' ? 220 : ts === '30d' ? 260 : ts === '90d' ? 360 : 500;
    const cacheKey = `${ts}:${effectiveTier}`;

    const emptyArchive = { ids: new Set(), urls: new Set(), titles: new Set() };
    const buildFreshPayload = async () => {
      const [gdeltEvents, fedRegEvents, liveDisasterEvents, rollingSnapshotEvents, rawDbEvents, staticEvents, archivedInfo, dbRss] = await Promise.all([
        Promise.race([
          fetchGdeltTechPolicy(),
          new Promise(resolve => setTimeout(() => resolve([]), 3000))
        ]).catch(() => []),
        Promise.race([
          fetchFederalRegisterAiSignals(20),
          new Promise(resolve => setTimeout(() => resolve([]), 2800))
        ]).catch(() => []),
        Promise.race([
          fetchAllGlobalDisasters({ include90dBackfill: false }),
          new Promise(resolve => setTimeout(() => resolve([]), 3200))
        ]).catch(() => []),
        getRollingLiveSnapshotEvents().catch(() => []),
        getEvents(ts).catch(() => []),
        Promise.resolve(loadStaticEvents()),
        getArchivedInfo().catch(() => emptyArchive),
        getRssItems(220).catch(() => [])
      ]);
      let effectiveRss = dbRss;
      if ((!effectiveRss || effectiveRss.length < 15)) {
        const liveRss = await Promise.race([
          scrapeAllRss(),
          new Promise(resolve => setTimeout(() => resolve([]), 3200))
        ]).catch(() => []);
        if (Array.isArray(liveRss) && liveRss.length > 0) {
          effectiveRss = [...(effectiveRss || []), ...liveRss];
        }
      }
      const payloadArgs = {
        gdeltEvents: [...gdeltEvents, ...fedRegEvents, ...liveDisasterEvents],
        rawDbEvents,
        staticEvents: [...rollingSnapshotEvents, ...staticEvents],
        archivedInfo,
        dbRss: effectiveRss
      };
      return payloadArgs;
    };

    const cached = getRouteCache(cacheKey);
    const buildAndStore = async () => {
      const { gdeltEvents, rawDbEvents, staticEvents, archivedInfo, dbRss } = await buildFreshPayload();

    const dbEventsList = (rawDbEvents || []).map(e => ({ ...e, fromDb: true }));

    // Fallback to curated RSS pins whenever Neon PostgreSQL returns empty (e.g. HTTP 402 quota)
    const fallbackRssPins = (dbEventsList.length === 0 && (dbRss || []).length === 0)
      ? (RSS_FALLBACK || [])
          .filter((r) => r.latitude != null && r.longitude != null)
          .map((r) => ({
            ...r,
            lat: r.latitude,
            lon: r.longitude,
            original_post_time: r.published_at || new Date().toISOString(),
            timestamp: r.published_at || new Date().toISOString(),
            details: { summary: r.summary || '', source: r.source, sid: r.sid }
          }))
      : [];

    // Curated international AI governance, cyber & LAWS dossiers
    const pinnedDossiers = (getStopKillerRobotsSignals() || [])
      .map(s => ({
        ...s,
        id: s.id || generateHashId(s.url, s.title),
        fromDb: true
      }))
      .filter(e => !isEventArchived(e, archivedInfo));

    // Promote RSS items ONLY if they pass strict Tech Policy classification AND have a verified geographic location
    const rssPromotedEvents = (dbRss || [])
      .filter(r => !isEventArchived(r, archivedInfo))
      .map(r => {
        const cleanTitle = stripInlineUrls(stripHtmlToCleanText(r.title || ''));
        const cleanSummary = stripInlineUrls(stripHtmlToCleanText(r.summary || ''));
        const isEdited = r.edited === true || r.edited === 'true';
        const cls = classifyTechPolicySignal(cleanTitle, cleanSummary, r.sid || '');
        if (!isEdited && !cls.isRelevant) return null;

        let lat = r.latitude !== null && r.latitude !== undefined ? parseFloat(r.latitude) : null;
        let lon = r.longitude !== null && r.longitude !== undefined ? parseFloat(r.longitude) : null;
        let location = r.location || '';

        if (!isEdited) {
          const geo = geocodeText(cleanTitle, cleanSummary, r.sid || '');
          if (!geo.hasExplicitLocation || geo.lat === null || geo.lon === null) {
            return null; // Keep unlocated items in RSS reading wire only — never fake-pin them!
          }
          lat = geo.lat;
          lon = geo.lon;
          location = geo.name;
        }

        if (lat === null || lon === null || isNaN(lat) || isNaN(lon)) return null;

        return {
          id: r.id || generateHashId(r.url, cleanTitle),
          title: cleanTitle,
          url: r.url,
          source: r.source || 'OSINT Feed',
          timestamp: r.published_at || r.created_at || new Date().toISOString(),
          original_post_time: r.published_at || r.created_at || new Date().toISOString(),
          category: isEdited ? r.category : (cls.category || r.category || 'Political'),
          severity: isEdited ? r.severity : (cls.severity || r.severity || 2),
          location,
          lat,
          lon,
          edited: isEdited,
          fromDb: true,
          details: {
            summary: cleanSummary,
            source: r.source,
            sid: r.sid,
            domainPillar: cls.domainPillar,
            type: 'primary_source',
            verificationStatus: 'active'
          }
        };
      })
      .filter(Boolean);

    // Validate & re-geocode all DB / static events so stale non-policy or mis-geocoded rows are eliminated
    const validatedCandidates = [...pinnedDossiers, ...dbEventsList, ...rssPromotedEvents, ...fallbackRssPins, ...staticEvents, ...gdeltEvents]
      .filter(e => e && !isEventArchived(e, archivedInfo))
      .map(e => {
        const cleanTitle = stripInlineUrls(stripHtmlToCleanText(e.title || e.name || ''));
        const cleanSummary = stripInlineUrls(stripHtmlToCleanText(e.details?.summary || e.summary || e.description || ''));
        const isPinned = e.details?.isPinned === true || e.details?.laws_disarmament === true;
        const isBackfilled = e.details?.backfilled === true;
        const isVerifiedDisaster =
          e.category === 'Disaster' ||
          String(e.id || '').startsWith('usgs-') ||
          String(e.id || '').startsWith('gdacs-') ||
          String(e.id || '').startsWith('nhc-') ||
          String(e.id || '').startsWith('disaster-ai-');
        const isSocialOsint =
          e.details?.sourceChannel === 'x_osint' ||
          Boolean(e.details?.socialHandle) ||
          /^@/.test(String(e.source || ''));
        const isManualEvt = String(e.id || '').startsWith('evt-') || isPinned || isBackfilled;
        const isEdited = e.edited === true || e.edited === 'true';

        const cls = classifyTechPolicySignal(cleanTitle, cleanSummary, e.details?.sid || '');
        if (!isManualEvt && !isEdited && !isVerifiedDisaster && !isSocialOsint && !cls.isRelevant) {
          return null;
        }

        let lat = e.lat !== null && e.lat !== undefined ? parseFloat(e.lat) : null;
        let lon = e.lon !== null && e.lon !== undefined ? parseFloat(e.lon) : null;
        let location = e.location || '';

        const hasTrustedTelemetryCoords =
          Number.isFinite(lat) &&
          Number.isFinite(lon) &&
          (isEdited || isPinned || isBackfilled || isVerifiedDisaster || isSocialOsint);

        if (!hasTrustedTelemetryCoords) {
          const geo = geocodeText(cleanTitle, cleanSummary, e.details?.sid || '');
          if (!geo.hasExplicitLocation || geo.lat === null || geo.lon === null) {
            return null;
          }
          lat = geo.lat;
          lon = geo.lon;
          location = geo.name;
        }

        if (lat === null || lon === null || isNaN(lat) || isNaN(lon)) return null;

        const cleanSrc = cleanDisplaySource(e.source, e.details?.socialHandle);
        const cleanDetSrc = cleanDisplaySource(e.details?.source || e.source, e.details?.socialHandle);

        return {
          ...e,
          title: cleanTitle,
          ...(cleanSrc ? { source: cleanSrc } : {}),
          category: isVerifiedDisaster
            ? 'Disaster'
            : (isEdited || isPinned || isSocialOsint)
              ? (e.category || cls.category)
              : cls.category,
          severity: (isEdited || isPinned || isVerifiedDisaster || isSocialOsint) ? (e.severity || cls.severity) : cls.severity,
          location: location || 'Global',
          lat,
          lon,
          details: {
            ...(e.details || {}),
            ...(cleanDetSrc ? { source: cleanDetSrc } : {}),
            domainPillar: e.details?.domainPillar || cls.domainPillar,
            summary: cleanSummary.length > 300 ? `${cleanSummary.slice(0, 297)}...` : cleanSummary
          }
        };
      })
      .filter(Boolean);

    // Propagate manual admin edits across matching normalized titles/URLs
    const getNormTitle = t => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    const getNormUrl = u => (u || '').toLowerCase().split('?')[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

    const editedReferences = new Map();
    validatedCandidates.forEach(e => {
      if (e.edited === true || e.edited === 'true') {
        const tk = getNormTitle(e.title);
        const uk = getNormUrl(e.url);
        if (tk) editedReferences.set(tk, e);
        if (uk) editedReferences.set(uk, e);
      }
    });

    validatedCandidates.forEach(e => {
      const ref = editedReferences.get(getNormTitle(e.title)) || editedReferences.get(getNormUrl(e.url));
      if (ref && ref !== e) {
        e.location = ref.location;
        e.lat = ref.lat;
        e.lon = ref.lon;
        e.category = ref.category;
        e.severity = ref.severity;
        e.edited = true;
      }
    });

    // Sort newest first (keeping manually edited / pinned items well-represented)
    validatedCandidates.sort((a, b) => {
      const ta = parseEventDate(a.original_post_time || a.timestamp);
      const tb = parseEventDate(b.original_post_time || b.timestamp);
      return tb - ta;
    });

    // Deduplicate by URL, normalized title, and 60% Jaccard fuzzy similarity + strict horizon window filter
    const deduplicated = [];
    const recentFloorQueue = [];
    const maxAgeMs = ts === 'all' ? Infinity : maxDays * 24 * 60 * 60 * 1000;

    for (const e of validatedCandidates) {
      const isPinned = e.details?.isPinned === true || e.details?.laws_disarmament === true || e.edited === true;
      const eventTime = parseEventDate(e.original_post_time || e.timestamp || e.created_at);
      if (maxAgeMs !== Infinity && eventTime > 0 && now - eventTime > maxAgeMs) {
        if (ts === '7d' && now - eventTime <= 14 * 86400000 && recentFloorQueue.length < 25) {
          recentFloorQueue.push(e);
        }
        continue;
      }

      const urlNorm = getNormUrl(e.url);
      const titleNorm = getNormTitle(e.title);

      let dupIdx = -1;
      for (let i = 0; i < deduplicated.length; i++) {
        const acc = deduplicated[i];
        if (urlNorm && urlNorm === getNormUrl(acc.url)) {
          dupIdx = i;
          break;
        }
        if (titleNorm && titleNorm === getNormTitle(acc.title)) {
          dupIdx = i;
          break;
        }
        const bothDistinctPinned = isPinned && (acc.details?.isPinned === true || acc.edited === true) && e.id && acc.id && e.id !== acc.id;
        if (!bothDistinctPinned && calculateTitleFuzzySimilarity(e.title, acc.title) >= 0.6) {
          dupIdx = i;
          break;
        }
      }

      if (dupIdx !== -1) {
        const acc = deduplicated[dupIdx];
        if ((e.edited || e.details?.isPinned) && !(acc.edited || acc.details?.isPinned)) {
          deduplicated[dupIdx] = e;
        }
        continue;
      }

      deduplicated.push(e);
    }

    if (ts === '7d' && deduplicated.length < 18 && recentFloorQueue.length > 0) {
      const seenUrls = new Set(deduplicated.map(x => getNormUrl(x.url)).filter(Boolean));
      const seenTitles = new Set(deduplicated.map(x => getNormTitle(x.title)).filter(Boolean));
      for (const e of recentFloorQueue) {
        if (deduplicated.length >= 18) break;
        const u = getNormUrl(e.url);
        const t = getNormTitle(e.title);
        if ((u && seenUrls.has(u)) || (t && seenTitles.has(t))) continue;
        if (u) seenUrls.add(u);
        if (t) seenTitles.add(t);
        deduplicated.push(e);
      }
    }

    // Age-band balanced selection so 90d & all horizons showcase true longitudinal depth rather than flooding all slots with the last 7-14d
    const maxPerHub = ts === 'all' ? 6 : ts === '90d' ? 5 : 4;
    const allDispersed = disperseCoLocatedEvents(deduplicated, maxPerHub);
    let balancedSlice = allDispersed;
    if (ts === '90d' && allDispersed.length > markerCap) {
      const band21 = [];
      const band90 = [];
      for (const e of allDispersed) {
        const ageDays = (now - parseEventDate(e.original_post_time || e.timestamp || e.created_at)) / 86400000;
        if (ageDays <= 21) band21.push(e);
        else band90.push(e);
      }
      const target90 = Math.min(band90.length, Math.round(markerCap * 0.55));
      const target21 = Math.min(band21.length, markerCap - target90);
      balancedSlice = [...band21.slice(0, target21), ...band90.slice(0, target90)];
      if (balancedSlice.length < markerCap) {
        const used = new Set(balancedSlice.map(x => x.id));
        for (const e of allDispersed) {
          if (balancedSlice.length >= markerCap) break;
          if (!used.has(e.id)) balancedSlice.push(e);
        }
      }
    } else if (ts === 'all' && allDispersed.length > markerCap) {
      const band21 = [];
      const band90 = [];
      const band365 = [];
      const bandOlder = [];
      for (const e of allDispersed) {
        const ageDays = (now - parseEventDate(e.original_post_time || e.timestamp || e.created_at)) / 86400000;
        if (ageDays <= 21) band21.push(e);
        else if (ageDays <= 90) band90.push(e);
        else if (ageDays <= 365) band365.push(e);
        else bandOlder.push(e);
      }
      const qOlder = Math.min(bandOlder.length, Math.round(markerCap * 0.25));
      const q365 = Math.min(band365.length, Math.round(markerCap * 0.25));
      const q90 = Math.min(band90.length, Math.round(markerCap * 0.25));
      const q21 = Math.min(band21.length, markerCap - qOlder - q365 - q90);
      balancedSlice = [
        ...band21.slice(0, q21),
        ...band90.slice(0, q90),
        ...band365.slice(0, q365),
        ...bandOlder.slice(0, qOlder)
      ];
      if (balancedSlice.length < markerCap) {
        const used = new Set(balancedSlice.map(x => x.id));
        for (const e of allDispersed) {
          if (balancedSlice.length >= markerCap) break;
          if (!used.has(e.id)) balancedSlice.push(e);
        }
      }
    } else {
      balancedSlice = allDispersed.slice(0, markerCap);
    }

    const normalizedDispersed = balancedSlice.map((e) => {
      const safeTitle = stripHtmlToCleanText(e.title || '') || 'Tracked Intelligence Signal';
      const safeSource = String(e.source || e.details?.source || 'Sovereign Observatory').trim() || 'Sovereign Observatory';
      const safeUrl = e.url && String(e.url).startsWith('http') ? e.url : 'https://app.sovdash.com/methodology';
      const rawSummary =
        (e.details?.summary && String(e.details.summary).trim()) ||
        (e.summary && String(e.summary).trim()) ||
        `${safeSource} documented this ${e.details?.domainPillar || e.category || 'AI policy'} signal in ${e.location || 'Global'}.`;
      const safeSummary = stripHtmlToCleanText(rawSummary) || `${safeSource} documented this signal in ${e.location || 'Global'}.`;
      return {
        ...e,
        title: safeTitle,
        isPinned: Boolean(e.isPinned || e.details?.isPinned || e.details?.laws_disarmament),
        source: safeSource,
        url: safeUrl,
        summary: safeSummary,
        details: {
          ...(e.details || {}),
          source: e.details?.source || safeSource,
          summary: safeSummary
        }
      };
    });

    const dbMarkers = normalizedDispersed.map(e => ({
      id: `db-${e.id}`,
      lat: e.lat,
      lon: e.lon,
      name: e.title,
      title: e.title,
      category: e.category,
      severity: e.severity,
      url: e.url,
      location: e.location,
      source: e.source,
      timestamp: e.original_post_time || e.timestamp,
      edited: e.edited || false,
      isPinned: Boolean(e.isPinned || e.details?.isPinned || e.details?.laws_disarmament),
      details: e.details,
      count: 1
    }));

    const seenNames = new Set();
    const finalMarkers = [];
    for (const m of dbMarkers) {
      const nk = getNormTitle(m.name || m.title);
      if (nk && seenNames.has(nk)) continue;
      if (nk) seenNames.add(nk);
      finalMarkers.push(m);
    }

    const timestampsMs = normalizedDispersed
      .map((e) => parseEventDate(e.original_post_time || e.timestamp))
      .filter((t) => t > 0)
      .sort((a, b) => a - b);

    const responseData = {
      markers: finalMarkers.slice(0, markerCap),
      events: normalizedDispersed,
      meta: {
        tier: effectiveTier,
        horizon: ts,
        effectiveTimespan: ts,
        requestedHorizon: requestedTsNorm,
        horizonClamped,
        requiredTier,
        maxSignalWindow: ts,
        maxSignalDays: allowedMaxDays,
        windowDays: maxDays,
        manualExports: Boolean(entitlements.manualExports),
        markerCount: Math.min(finalMarkers.length, markerCap),
        dateRange: timestampsMs.length
          ? {
              earliest: new Date(timestampsMs[0]).toISOString().slice(0, 10),
              latest: new Date(timestampsMs[timestampsMs.length - 1]).toISOString().slice(0, 10)
            }
          : null
      },
      lastUpdated: new Date().toISOString(),
      status: 'success'
    };

      setRouteCache(cacheKey, { time: Date.now(), data: responseData });
      return responseData;
    };

    if (!forceRefresh && cached && now - cached.time < STALE_MAX_AGE) {
      if (now - cached.time >= CACHE_EXPIRY && !inFlightRefresh.has(cacheKey)) {
        const p = buildAndStore().catch(() => null).finally(() => inFlightRefresh.delete(cacheKey));
        inFlightRefresh.set(cacheKey, p);
      }
      const archivedInfo = await getArchivedInfo().catch(() => emptyArchive);
      const filteredData = {
        ...cached.data,
        markers: (cached.data.markers || []).filter(m => !isEventArchived(m, archivedInfo)),
        events: (cached.data.events || []).filter(e => !isEventArchived(e, archivedInfo))
      };
      return NextResponse.json(filteredData, {
        headers: { 'Cache-Control': cacheControlHeader }
      });
    }

    const responseData = await buildAndStore();
    return NextResponse.json(responseData, {
      headers: { 'Cache-Control': cacheControlHeader }
    });
  } catch (err) {
    console.error('API GET ERROR:', err);
    return NextResponse.json({ markers: [], events: [], status: 'error', error: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = request.headers.get('authorization');
    if (!auth?.startsWith('Bearer ') || auth.split(' ')[1] !== process.env.DASHBOARD_API_TOKEN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const incoming = body.events || [];
    if (incoming.length === 0) return NextResponse.json({ message: 'No events' });

    if (!isDbInitialized) {
      try {
        await initDb();
        isDbInitialized = true;
      } catch (dbErr) {
        console.warn('[/api/events] initDb fallback (DB unavailable/quota):', dbErr.message);
      }
    }

    const formatted = incoming
      .map(e => {
        const cls = classifyTechPolicySignal(e.title || '', e.details?.summary || '', 'vault');
        const geo = geocodeText(e.title || '', e.details?.summary || '', 'vault');
        return {
          id: e.id || generateHashId(e.url, e.title),
          title: e.title,
          url: e.url,
          source: e.source || 'Vault',
          timestamp: e.timestamp || new Date().toISOString(),
          original_post_time: e.original_post_time || e.timestamp || new Date().toISOString(),
          category: e.category || cls.category,
          severity: e.severity || cls.severity,
          location: e.location || (geo.hasExplicitLocation ? geo.name : 'Global'),
          lat: e.lat ?? geo.lat,
          lon: e.lon ?? geo.lon,
          details: e.details || {}
        };
      })
      .filter(e => e.lat !== null && e.lon !== null);

    await saveEvents(formatted);
    clearRouteCache();
    return NextResponse.json({ message: 'Success', count: formatted.length });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

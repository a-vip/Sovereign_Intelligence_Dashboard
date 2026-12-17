#!/usr/bin/env node
/**
 * Sovereign Observatory — Automated World Leaders & Tech Oligarchs Location Verification Engine
 *
 * Per-person cross-referencing engine:
 *  - Queries Tier-1 news wires + each person's official institutional/corporate portals individually
 *    with a strict 96-hour freshness enforcement.
 *  - Strips geopolitical topic phrases ("war in Ukraine", "conflict in Gaza", etc.) before geocoding
 *    so commentary on foreign conflicts never misplaces a leader at a warzone.
 *  - Separates future schedules (`Next: Scheduled ...`) from confirmed physical sightings.
 *  - Distinguishes venue-level precision (`Élysée Palace`, `10 Downing Street`, `The Kremlin`, etc.),
 *    city-level precision (`Brussels, Belgium`), and `Default` unconfirmed baseline (`Unable to determine current location.`).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WORLD_LEADERS_ROSTER, TECH_OLIGARCHS_ROSTER, RELIABLE_TIER1_DOMAINS } from '../lib/vipRosters.js';
import { geocodeText, decodeHtmlEntities } from '../lib/geocoder.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const VIP_OUT = path.join(ROOT, 'data', 'vipLocations.json');
const OLIGARCH_OUT = path.join(ROOT, 'data', 'techOligarchsLocations.json');

const DOMAIN_ALLOWLIST = new Set(RELIABLE_TIER1_DOMAINS);
const CONCURRENCY = 5;
const MAX_ARTICLE_AGE_MS = 96 * 3600 * 1000;

const KNOWN_VENUES = [
  { venueName: 'Élysée Palace', cityCountry: 'Paris, France', lat: 48.8704, lon: 2.3168, rx: /\b(?:[eé]lys[eé]e\s+palace|at\s+the\s+[eé]lys[eé]e)\b/i },
  { venueName: '10 Downing Street', cityCountry: 'London, UK', lat: 51.5034, lon: -0.1276, rx: /\b(?:10\s+)?downing\s+street\b/i },
  { venueName: 'The White House', cityCountry: 'Washington D.C., USA', lat: 38.8977, lon: -77.0365, rx: /\b(?:at\s+the\s+white\s+house|inside\s+the\s+white\s+house|oval\s+office|rose\s+garden)\b/i },
  { venueName: 'Mar-a-Lago', cityCountry: 'Palm Beach, Florida, USA', lat: 26.6771, lon: -80.0370, rx: /\bmar-a-lago\b/i },
  { venueName: 'Capitol Hill', cityCountry: 'Washington D.C., USA', lat: 38.8899, lon: -77.0091, rx: /\bcapitol\s+hill\b/i },
  { venueName: 'The Kremlin', cityCountry: 'Moscow, Russia', lat: 55.7520, lon: 37.6175, rx: /\b(?:at\s+the\s+kremlin|in\s+the\s+kremlin)\b/i },
  { venueName: 'European Council (Europa Building)', cityCountry: 'Brussels, Belgium', lat: 50.8424, lon: 4.3812, rx: /\b(?:european\s+council|eu\s+summit\s+in\s+brussels|brussels\s+summit)\b/i },
  { venueName: 'Berlaymont Building', cityCountry: 'Brussels, Belgium', lat: 50.8438, lon: 4.3826, rx: /\bberlaymont\b/i },
  { venueName: 'NATO Headquarters', cityCountry: 'Brussels, Belgium', lat: 50.8780, lon: 4.4260, rx: /\bnato\s+(?:headquarters|hq|summit)\b/i },
  { venueName: 'UN Headquarters', cityCountry: 'New York, USA', lat: 40.7489, lon: -73.9680, rx: /\b(?:un\s+headquarters|united\s+nations\s+headquarters|un\s+general\s+assembly)\b/i },
  { venueName: 'Palais des Nations', cityCountry: 'Geneva, Switzerland', lat: 46.2265, lon: 6.1404, rx: /\bpalais\s+des\s+nations\b/i },
  { venueName: 'Federal Chancellery', cityCountry: 'Berlin, Germany', lat: 52.5200, lon: 13.3694, rx: /\b(?:federal\s+chancellery|kanzleramt)\b/i },
  { venueName: 'Palazzo Chigi', cityCountry: 'Rome, Italy', lat: 41.9012, lon: 12.4800, rx: /\bpalazzo\s+chigi\b/i },
  { venueName: 'Bankova Street (Presidential Office)', cityCountry: 'Kyiv, Ukraine', lat: 50.4443, lon: 30.5290, rx: /\b(?:bankova|presidential\s+office\s+in\s+kyiv)\b/i },
  { venueName: 'Great Hall of the People', cityCountry: 'Beijing, China', lat: 39.9035, lon: 116.3879, rx: /\bgreat\s+hall\s+of\s+the\s+people\b/i },
  { venueName: 'Zhongnanhai', cityCountry: 'Beijing, China', lat: 39.9110, lon: 116.3806, rx: /\bzhongnanhai\b/i },
  { venueName: 'Kantei (Prime Minister’s Office)', cityCountry: 'Tokyo, Japan', lat: 35.6730, lon: 139.7429, rx: /\bkantei\b/i },
  { venueName: 'Presidential Complex (Beştepe)', cityCountry: 'Ankara, Türkiye', lat: 39.9310, lon: 32.7995, rx: /\bbe[sş]tepe\b/i },
  { venueName: 'Palácio do Planalto', cityCountry: 'Brasília, Brazil', lat: -15.7990, lon: -47.8610, rx: /\b(?:pal[aá]cio\s+do\s+planalto|planalto\s+palace)\b/i },
  { venueName: 'Casa Rosada', cityCountry: 'Buenos Aires, Argentina', lat: -34.6083, lon: -58.3712, rx: /\bcasa\s+rosada\b/i },
  { venueName: 'Palacio Nacional', cityCountry: 'Mexico City, Mexico', lat: 19.4326, lon: -99.1310, rx: /\bpalacio\s+nacional\b/i },
  { venueName: 'Malacañang Palace', cityCountry: 'Manila, Philippines', lat: 14.5995, lon: 120.9842, rx: /\bmalaca[ñn]ang\b/i },
  { venueName: 'Merdeka Palace', cityCountry: 'Jakarta, Indonesia', lat: -6.1702, lon: 106.8240, rx: /\bmerdeka\s+palace\b/i },
  { venueName: 'Al-Yamamah Palace', cityCountry: 'Riyadh, Saudi Arabia', lat: 24.6645, lon: 46.6177, rx: /\bal-?yamamah\s+palace\b/i },
  { venueName: 'Qasr Al Watan', cityCountry: 'Abu Dhabi, UAE', lat: 24.4619, lon: 54.3056, rx: /\bqasr\s+al\s+watan\b/i },
  { venueName: 'Davos Congress Centre', cityCountry: 'Davos, Switzerland', lat: 46.8027, lon: 9.8360, rx: /\bin\s+davos\b|\bdavos\s+forum\b/i },
  { venueName: 'Lancaster House', cityCountry: 'London, UK', lat: 51.5040, lon: -0.1391, rx: /\blancaster\s+house\b/i },
  { venueName: 'Apple Park', cityCountry: 'Cupertino, California, USA', lat: 37.3346, lon: -122.0090, rx: /\bapple\s+park\b/i },
  { venueName: 'Googleplex', cityCountry: 'Mountain View, California, USA', lat: 37.4220, lon: -122.0841, rx: /\bgoogleplex\b/i },
  { venueName: 'NVIDIA Voyager Campus', cityCountry: 'Santa Clara, California, USA', lat: 37.3708, lon: -122.0375, rx: /\bnvidia\s+(?:campus|hq|gtc)\b/i }
];

const OFFICIAL_INSTITUTIONAL_DOMAINS = [
  'whitehouse.gov', 'state.gov', 'gov.uk', 'elysee.fr', 'diplomatie.gouv.fr', 'gouvernement.fr',
  'bundeskanzler.de', 'bundesregierung.de', 'governo.it', 'europa.eu', 'ec.europa.eu', 'un.org',
  'kremlin.ru', 'gov.cn', 'pmindia.gov.in', 'mea.gov.in', 'pib.gov.in', 'kantei.go.jp',
  'president.go.kr', 'pm.gc.ca', 'pm.gov.au', 'president.gov.ua', 'gov.il', 'tccb.gov.tr',
  'gov.br', 'gob.mx', 'casarosada.gob.ar', 'gob.cl', 'presidencia.gov.co', 'thepresidency.gov.za',
  'statehouse.gov.ng', 'presidency.eg', 'president.go.ke', 'pmo.gov.et', 'presidenri.go.id',
  'baochinhphu.vn', 'pmo.gov.my', 'pmo.gov.sg', 'op-proper.gov.ph', 'thaigov.go.th',
  'pmo.gov.pk', 'pmo.gov.bd', 'u.ae', 'wam.ae', 'my.gov.sa', 'spa.gov.sa', 'president.ir'
];

const OPINION_EXCLUDE_RX = /\b(opinion|editorial|commentary|column|review:|podcast:|analysis:|quiz:|obituary|must\s+reverse|why\s+[\w\s']+\s+wants|wants\s+[\w\s']+\s+to\s+visit|truth\s+or\s+fake|abbreviated\s+month-by-month|takeaways:|retrospective)\b/i;

const PHYSICAL_SIGHTING_RX = /\b(arrives?\s+in|arrived\s+in|lands?\s+in|landed\s+in|touched\s+down\s+in|visits?|visiting|visited|received?\s+[\w\s'.-]*\s+at|hosts\s+|hosted\s+|welcomes\s+|welcomed\s+|met\s+(?:with\s+)?[\w\s'.-]+\s+(?:in|at)|meets\s+(?:with\s+)?[\w\s'.-]+\s+(?:in|at)|rallies?\s+behind\s+[\w\s'.-]+\s+in|spoke\s+(?:in|at)|addresses?\s+(?:in|at)|attends\s+|attending\s+|attended\s+|holiday\s+stay\s+in|stays\s+in|travels\s+to|traveled\s+to|flies\s+to|flew\s+to|in\s+(?:paris|brussels|london|berlin|rome|washington|florida|kyiv|moscow|beijing|tokyo|new\s+delhi|seoul|riyadh|abu\s+dhabi|cairo|nairobi|davos|geneva|new\s+york|ottawa|mexico\s+city|madrid|munich|singapore|manila|jakarta|bangkok|kuala\s+lumpur)\s+(?:for|to\s+rally|to\s+meet|amid|talks|summit))\b/i;

const FUTURE_SCHEDULE_RX = /\b(scheduled\s+to|will\s+(?:visit|meet|travel|fly|host|attend|address|speak|receive)|expected\s+(?:in|to\s+visit|to\s+attend|to\s+meet)|set\s+to\s+(?:visit|attend|address|meet|host)|to\s+visit|to\s+host|next\s+week|for\s+[\w']+\s+visit|ahead\s+of\b|plans\s+to\s+(?:visit|travel|attend))\b/i;

// Topic-of-discussion phrases whose country mention is NOT the speaker's physical location
const FOREIGN_TOPIC_STRIP_RX = /\b(?:war|peace(?:\s+deal)?|conflict|ceasefire|fighting|invasion|sanctions|strikes|elections?|tensions|crisis|negotiations?|talks|policy|deal|aid|tariff|tariffs|fab|plant|factory)\s+(?:in|on|over|with|for|against)\s+[A-Z][a-zA-Z\s'-]{2,28}/g;

// Foreign dignitary title modifiers ("Prime Minister of Singapore X", "UAE Ambassador to Israel") must NOT relocate the host leader
const FOREIGN_TITLE_STRIP_RX = /\b(?:(?:Prime\s+Minister|President|Minister|Ambassador|Envoy|Secretary|King|Crown\s+Prince|Leader)\s+(?:of|to)\s+(?:the\s+)?[A-Z][a-zA-Z\s'-]{2,28}|(?:South\s+Korea's|Japan's|China's|Russia's|Ukraine's|Israel's|Canada's|France's|Germany's|Italy's|U\.S\.|US|UK|UAE|EU|Emirati|Saudi|Iranian|Turkish|Indian|Brazilian)\s+(?:PM|President|Minister|Ambassador|Leader|[\w'-]{3,20}))\b/g;

const EXPLICIT_IN_AT_PLACE_RX = /\b(?:in|at)\s+(?:the\s+)?(Miami|Brussels|Paris|London|Berlin|Rome|Washington(?:\s+D\.?C\.?)?|Florida|Kyiv|Moscow|Beijing|Tokyo|New\s+Delhi|Seoul|Riyadh|Abu\s+Dhabi|Cairo|Nairobi|Davos|Geneva|New\s+York|Ottawa|Mexico\s+City|Madrid|Munich|Singapore|Manila|Jakarta|Bangkok|Kuala\s+Lumpur|G20|G7)\b/gi;

const PERSON_FALSE_POSITIVES = {
  'vip-ae': /\bkhaled\s+bin\s+mohamed\s+bin\s+zayed\b/i
};

function isDomainAllowed(urlStr = '', domainField = '', extraDomains = []) {
  const host = String(domainField || '').toLowerCase().replace(/^www\./, '');
  let parsedHost = '';
  try {
    parsedHost = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
  } catch {}
  const checkHost = (h) => {
    if (!h) return false;
    if (DOMAIN_ALLOWLIST.has(h)) return true;
    for (const d of DOMAIN_ALLOWLIST) {
      if (h === d || h.endsWith(`.${d}`)) return true;
    }
    for (const d of extraDomains || []) {
      const cd = String(d || '').toLowerCase().replace(/^www\./, '');
      if (cd && (h === cd || h.endsWith(`.${cd}`))) return true;
    }
    return false;
  };
  return checkHost(host) || checkHost(parsedHost);
}

function isOfficialDomain(urlStr = '', hostStr = '', personOfficialDomains = []) {
  const h = String(hostStr || '').toLowerCase().replace(/^www\./, '');
  let parsedHost = '';
  try {
    parsedHost = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
  } catch {}
  const candidates = [h, parsedHost].filter(Boolean);
  for (const cand of candidates) {
    for (const dom of [...OFFICIAL_INSTITUTIONAL_DOMAINS, ...(personOfficialDomains || [])]) {
      const cd = String(dom || '').toLowerCase().replace(/^www\./, '');
      if (cd && (cand === cd || cand.endsWith(`.${cd}`))) return true;
    }
  }
  return false;
}

function cleanSourceLabel(domain = '', url = '') {
  const clean = String(domain || '').trim();
  if (clean && !/^https?:\/\//i.test(clean)) {
    return clean.replace(/\s*\([^)]+\)\s*$/, '').trim();
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Verified Media Wire';
  }
}

function formatDayMonth(isoOrDate) {
  const d = new Date(isoOrDate || Date.now());
  if (Number.isNaN(d.getTime())) return 'recently';
  const day = d.getUTCDate();
  const month = d.toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  return `${day} ${month}`;
}

function formatShortDayMonth(isoOrDate) {
  const d = new Date(isoOrDate || Date.now());
  if (Number.isNaN(d.getTime())) return 'recently';
  const day = d.getUTCDate();
  const month = d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
  return `${day} ${month}`;
}

function parseArticleDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function extractExplicitTime(text = '') {
  const m = String(text || '').match(/\b(?:at\s+)?((?:[01]?\d|2[0-3]):[0-5]\d(?:\s*(?:UTC|GMT|EST|CET|BST|am|pm))?|\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?))\b/i);
  return m ? m[1].trim() : null;
}

function inferSightingVerb(text = '') {
  if (/\b(?:arrives?|arrived|lands?|landed|touched\s+down)\b/i.test(text)) return 'arriving';
  if (/\b(?:hosts|hosted|received?|welcomes|welcomed)\b/i.test(text)) return 'hosting talks';
  if (/\b(?:spoke|speaks|addressed|addresses)\b/i.test(text)) return 'speaking';
  if (/\b(?:meets|met|talks|rallies\s+behind)\b/i.test(text)) return 'in talks';
  if (/\b(?:visits|visited|visiting|tours|toured)\b/i.test(text)) return 'visiting';
  if (/\b(?:holiday\s+stay|stays)\b/i.test(text)) return 'staying';
  return '';
}

function cleanHeadlineText(rawTitle = '') {
  return String(rawTitle || '')
    .replace(/\s+[—–|-]\s+[^—–|-]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractVenue(text = '') {
  for (const v of KNOWN_VENUES) {
    if (v.rx.test(text)) return v;
  }
  return null;
}

function parseRssXml(xml, person) {
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const parsed = [];
  const nowMs = Date.now();

  for (const block of items.slice(0, 18)) {
    const rawTitle = decodeHtmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const title = cleanHeadlineText(rawTitle);
    const link = decodeHtmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const pubDate = decodeHtmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
    const srcUrl = (block.match(/<source[^>]+url=["']([^"']+)["'][^>]*>/i) || [])[1] || '';
    const srcName = decodeHtmlEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '');

    if (!title || !link) continue;
    const isoDate = parseArticleDate(pubDate);
    if (!isoDate || nowMs - Date.parse(isoDate) > MAX_ARTICLE_AGE_MS) continue;
    if (OPINION_EXCLUDE_RX.test(rawTitle) && !PHYSICAL_SIGHTING_RX.test(title)) continue;
    if (!isDomainAllowed(srcUrl || link, srcName, person.officialDomains)) continue;
    if (PERSON_FALSE_POSITIVES[person.id]?.test(title)) continue;

    let domainHost = '';
    try {
      domainHost = new URL(srcUrl || link).hostname.replace(/^www\./, '');
    } catch {}

    const titleLower = title.toLowerCase();
    const mentionsPerson = (person.terms || [person.name.toLowerCase()]).some((t) =>
      titleLower.includes(t.toLowerCase())
    );
    if (!mentionsPerson) continue;

    parsed.push({
      title,
      url: link,
      srcName: srcName || domainHost || 'Verified News',
      domainHost,
      srcUrl: srcUrl || link,
      isoDate
    });
  }
  return parsed;
}

async function fetchRssQuery(q, person) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SovDash-VIP-Verifier/3.1 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(8500)
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return parseRssXml(xml, person);
  } catch {
    return [];
  }
}

async function fetchPersonNewsRss(person) {
  const lastToken = person.name.split(/\s+/).slice(-1)[0];
  const nameQuery = person.terms?.[1] ? `("${person.name}" OR "${person.terms[1]}")` : `"${person.name}"`;
  const placeTokens = person.company
    ? '(London OR Paris OR Washington OR Brussels OR Tokyo OR New Delhi OR Riyadh OR Abu Dhabi OR Davos OR Munich OR Austin OR San Francisco OR Santa Clara OR Seattle OR Singapore OR Taipei OR keynote OR conference OR summit OR arrives OR visits OR meets)'
    : '(Paris OR Brussels OR Washington OR Florida OR London OR Berlin OR Rome OR Moscow OR Beijing OR Kyiv OR Tokyo OR Ottawa OR summit OR arrives OR visits OR meets OR hosted OR stays)';
  const generalQ = `${nameQuery} ${placeTokens} when:4d`;

  const queries = [fetchRssQuery(generalQ, person)];
  if (person.officialDomains?.length) {
    const sitePart = person.officialDomains.slice(0, 3).map((d) => `site:${d}`).join(' OR ');
    queries.push(fetchRssQuery(`${lastToken} (${sitePart}) when:5d`, person));
  }

  const batches = await Promise.all(queries);
  const dedup = new Map();
  for (const list of batches) {
    for (const item of list) {
      if (!dedup.has(item.title)) dedup.set(item.title, item);
    }
  }
  return Array.from(dedup.values()).sort((a, b) => Date.parse(b.isoDate) - Date.parse(a.isoDate));
}

async function resolvePersonEntry(person, prevEntry) {
  const verifiedAt = new Date().toISOString();
  const articles = await fetchPersonNewsRss(person);

  let bestSighting = null;
  let nextScheduled = null;

  for (const art of articles) {
    const combinedText = art.title;

    // 1. Check future/planned schedules FIRST (do not treat "will host" or "to visit" as present location)
    if (FUTURE_SCHEDULE_RX.test(combinedText)) {
      if (!nextScheduled) nextScheduled = art;
      continue;
    }

    // 2. Strip foreign-topic phrases and foreign dignitary titles before geocoding
    const strippedForGeo = combinedText
      .replace(FOREIGN_TOPIC_STRIP_RX, ' ')
      .replace(FOREIGN_TITLE_STRIP_RX, ' ');
    const venue = extractVenue(strippedForGeo);
    let geo = venue
      ? { hasExplicitLocation: true, name: venue.cityCountry, lat: venue.lat, lon: venue.lon }
      : null;
    if (!geo) {
      // Prefer explicit "in <City>" / "at <City>" phrases over casual nationality mentions
      const inAtMatches = Array.from(strippedForGeo.matchAll(EXPLICIT_IN_AT_PLACE_RX)).map((m) => m[1]);
      if (inAtMatches.length > 0) {
        geo = geocodeText(inAtMatches.join(' '), '', '');
      }
    }
    if (!geo) {
      geo = geocodeText(strippedForGeo, '', '');
    }

    if (!geo?.hasExplicitLocation || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lon)) continue;

    // 3. Verify explicit physical sighting cue or venue (do not relocate on corporate/policy announcements without presence)
    const isOfficial = isOfficialDomain(art.srcUrl, art.domainHost, person.officialDomains);
    const hasPhysicalSignal = PHYSICAL_SIGHTING_RX.test(combinedText) || Boolean(venue);
    if (!hasPhysicalSignal) continue;

    // Reject pure rhetorical commentary ("says", "slams", "vetoes") without physical travel/venue cue
    if (/\b(?:slams|rebukes|says|denies|vetoes|urges|warns|vows|calls\s+on)\b/i.test(combinedText) && !venue && !/\b(?:arrives?|arrived|lands?|landed|visits?|visited|holiday\s+stay|returns?\s+to|hosts\s+.*dinner|rallies?\s+behind)\b/i.test(combinedText)) {
      continue;
    }

    const distKm = Math.hypot(
      (geo.lat - person.lat) * 111,
      (geo.lon - person.lon) * 111 * Math.cos((person.lat * Math.PI) / 180)
    );

    if (!bestSighting) {
      bestSighting = {
        art,
        geo,
        venue,
        distKm,
        isOfficial,
        corroborations: 1
      };
    } else {
      const samePlaceKm = Math.hypot(
        (geo.lat - bestSighting.geo.lat) * 111,
        (geo.lon - bestSighting.geo.lon) * 111 * Math.cos((person.lat * Math.PI) / 180)
      );
      if (
        samePlaceKm < 60 &&
        cleanSourceLabel(art.srcName, art.srcUrl) !== cleanSourceLabel(bestSighting.art.srcName, bestSighting.art.srcUrl)
      ) {
        bestSighting.corroborations += 1;
        if (!bestSighting.venue && venue) bestSighting.venue = venue;
        if (!bestSighting.isOfficial && isOfficial && Date.parse(bestSighting.art.isoDate) - Date.parse(art.isoDate) < 18 * 3600 * 1000) {
          bestSighting.isOfficial = true;
          bestSighting.art = art;
        }
      }
    }
  }

  let nextScheduledText = null;
  if (nextScheduled) {
    const timeStr = extractExplicitTime(nextScheduled.title);
    const schedDay = formatDayMonth(nextScheduled.isoDate);
    nextScheduledText = `Next: Reported schedule (${schedDay}${timeStr ? ` at ${timeStr}` : ''}) — ${nextScheduled.title}`;
  }

  if (bestSighting) {
    const { art, geo, venue, distKm, isOfficial, corroborations } = bestSighting;
    const confirmedAt = art.isoDate || verifiedAt;
    const dayMonth = formatDayMonth(confirmedAt);
    const shortDayMonth = formatShortDayMonth(confirmedAt);
    const timeStr = extractExplicitTime(art.title);
    const timeNote = timeStr ? `at ${timeStr}` : 'event time unspecified';
    const outlet = cleanSourceLabel(art.srcName, art.srcUrl);
    const sourceType = isOfficial ? 'Official' : 'News';
    const confidence =
      (isOfficial && corroborations >= 2) || corroborations >= 2
        ? 'High'
        : 'Medium';

    const cityCountry = geo.name;
    const venueName = venue?.venueName || null;
    const displayLocation =
      venueName && !venueName.toLowerCase().includes(cityCountry.split(',')[0].toLowerCase())
        ? `${venueName}, ${cityCountry}`
        : venueName || cityCountry;
    const locationPrecision = venueName ? 'venue' : 'city';

    let lastSeenText;
    if (venueName) {
      lastSeenText = `Last seen at ${venueName} on ${dayMonth}; ${timeNote}.`;
    } else {
      const verb = inferSightingVerb(art.title);
      lastSeenText = verb
        ? `Last seen ${verb} in ${cityCountry} on ${dayMonth}; city-level location (${timeNote}).`
        : `Last seen in ${cityCountry} on ${dayMonth}; city-level location (${timeNote}).`;
    }

    const evidenceSummary = `${outlet} ${isOfficial ? 'release' : 'report'} (${shortDayMonth}): ${art.title}.`;
    const mode = distKm > 40 ? 'verified_travel' : 'verified_in_capital';

    return {
      id: person.id,
      name: person.name,
      initials: person.initials,
      wikiSlug: person.wikiSlug,
      role: person.role,
      company: person.company || null,
      companyDomain: person.companyDomain || null,
      country: person.country,
      countryCode: person.countryCode,
      seatVenue: person.seatVenue,
      venueName,
      cityCountry,
      displayLocation,
      locationName: displayLocation,
      locationPrecision,
      locationMode: mode,
      lat: Number(geo.lat.toFixed(4)),
      lon: Number(geo.lon.toFixed(4)),
      lastSeenText,
      nextScheduledText,
      sourceType,
      sourceName: outlet,
      sourceUrl: art.url,
      headline: art.title,
      evidenceSummary,
      confidence,
      confirmedAt,
      reportedAt: confirmedAt,
      verifiedAt
    };
  }

  // Retain previously verified foreign sighting if still < 36h old
  const prevAgeMs = prevEntry?.confirmedAt ? Date.now() - Date.parse(prevEntry.confirmedAt) : Infinity;
  if (
    prevEntry &&
    prevEntry.sourceType &&
    prevEntry.sourceType !== 'Default' &&
    prevEntry.locationMode === 'verified_travel' &&
    prevAgeMs < 36 * 3600 * 1000 &&
    prevEntry.sourceUrl
  ) {
    return {
      ...prevEntry,
      role: person.role,
      company: person.company || null,
      companyDomain: person.companyDomain || null,
      country: person.country,
      countryCode: person.countryCode,
      seatVenue: person.seatVenue,
      nextScheduledText: nextScheduledText || prevEntry.nextScheduledText || null,
      verifiedAt
    };
  }

  // Default fallback: Unable to determine current location
  const defaultDisplay = person.seatVenue
    ? `${person.seatVenue}, ${person.capital}`
    : person.capital;

  return {
    id: person.id,
    name: person.name,
    initials: person.initials,
    wikiSlug: person.wikiSlug,
    role: person.role,
    company: person.company || null,
    companyDomain: person.companyDomain || null,
    country: person.country,
    countryCode: person.countryCode,
    seatVenue: person.seatVenue,
    venueName: person.seatVenue || null,
    cityCountry: person.capital,
    displayLocation: defaultDisplay,
    locationName: defaultDisplay,
    locationPrecision: 'default',
    locationMode: 'official_seat_baseline',
    lat: person.lat,
    lon: person.lon,
    lastSeenText: 'Unable to determine current location.',
    nextScheduledText,
    sourceType: 'Default',
    sourceName: cleanSourceLabel('', person.officialUrl),
    sourceUrl: person.officialUrl,
    headline: null,
    evidenceSummary: 'No recent public confirmation',
    confidence: 'Low',
    confirmedAt: null,
    reportedAt: verifiedAt,
    verifiedAt
  };
}

async function runPool(roster, existingMap) {
  const results = new Array(roster.length);
  let cursor = 0;

  async function worker() {
    while (cursor < roster.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await resolvePersonEntry(roster[idx], existingMap.get(roster[idx].id));
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  return results;
}

function loadExistingMap(filePath) {
  const m = new Map();
  if (!fs.existsSync(filePath)) return m;
  try {
    const j = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const row of Array.isArray(j.items) ? j.items : []) {
      if (row?.id) m.set(row.id, row);
    }
  } catch {}
  return m;
}

async function main() {
  // Note: ignore old un-upgraded snapshot on first run so only strictly verified <96h records remain
  const prevVip = loadExistingMap(VIP_OUT);
  const prevTech = loadExistingMap(OLIGARCH_OUT);

  const vips = await runPool(WORLD_LEADERS_ROSTER, prevVip);
  const oligarchs = await runPool(TECH_OLIGARCHS_ROSTER, prevTech);

  const nowIso = new Date().toISOString();
  const vipConfirmed = vips.filter((v) => v.sourceType !== 'Default');
  const techConfirmed = oligarchs.filter((v) => v.sourceType !== 'Default');

  fs.writeFileSync(
    VIP_OUT,
    JSON.stringify(
      {
        updatedAt: nowIso,
        count: vips.length,
        confirmedCount: vipConfirmed.length,
        verifiedTravelCount: vips.filter((v) => v.locationMode === 'verified_travel').length,
        items: vips
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    OLIGARCH_OUT,
    JSON.stringify(
      {
        updatedAt: nowIso,
        count: oligarchs.length,
        confirmedCount: techConfirmed.length,
        verifiedTravelCount: oligarchs.filter((v) => v.locationMode === 'verified_travel').length,
        items: oligarchs
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log(
    `[vip-verifier] Leaders: ${vips.length} tracked (${vipConfirmed.length} verified Official/News, ${vips.filter((v) => v.locationMode === 'verified_travel').length} travel) | Tech: ${oligarchs.length} tracked (${techConfirmed.length} verified Official/News, ${oligarchs.filter((v) => v.locationMode === 'verified_travel').length} travel).`
  );
}

main().catch((err) => {
  console.error('[vip-verifier] Fatal:', err);
  process.exit(1);
});

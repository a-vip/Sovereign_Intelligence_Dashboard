#!/usr/bin/env node
/**
 * Sovereign Observatory — Automated World Leaders & Tech Oligarchs Location Verification Engine
 *
 * Queries ONLY reliable Tier-1 news outlets & official institutional sources
 * (Google News site-restricted Tier-1 RSS + GDELT DOC 2.0 domain allowlist),
 * validates source URLs, geocodes explicit cities via lib/geocoder.js,
 * and records verified timestamps + reference links into:
 *   - data/vipLocations.json
 *   - data/techOligarchsLocations.json
 *
 * Usage: node scripts/update-vip-locations.mjs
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

function isReliableDomain(urlStr = '', domainField = '') {
  const host = String(domainField || '').toLowerCase().replace(/^www\./, '');
  if (host && (DOMAIN_ALLOWLIST.has(host) || Array.from(DOMAIN_ALLOWLIST).some((d) => host === d || host.endsWith(`.${d}`)))) {
    return true;
  }
  try {
    const parsedHost = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    return DOMAIN_ALLOWLIST.has(parsedHost) || Array.from(DOMAIN_ALLOWLIST).some((d) => parsedHost === d || parsedHost.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

function parseArticleDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{14}$/.test(s)) {
    return new Date(s.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6Z')).toISOString();
  }
  if (/^\d{8}T\d{6}Z?$/i.test(s)) {
    return new Date(s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i, '$1-$2-$3T$4:$5:$6Z')).toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchTier1GoogleNewsRss(queryTerms) {
  const siteFilter =
    '(site:reuters.com OR site:apnews.com OR site:bbc.com OR site:bbc.co.uk OR site:bloomberg.com OR site:ft.com OR site:aljazeera.com OR site:france24.com OR site:dw.com OR site:theguardian.com OR site:cnbc.com OR site:techcrunch.com OR site:nikkei.com)';
  const q = `${siteFilter} (${queryTerms}) when:3d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SovDash-VIP-Verifier/2.0 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(9000)
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
    const parsed = [];
    for (const block of items) {
      const rawTitle = decodeHtmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim() || rawTitle;
      const link = decodeHtmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
      const pubDate = decodeHtmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
      const srcUrl = (block.match(/<source[^>]+url=["']([^"']+)["'][^>]*>/i) || [])[1] || '';
      const srcName = decodeHtmlEntities((block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [])[1] || '');
      if (!title || !link || !isReliableDomain(srcUrl || link)) continue;
      let domainHost = '';
      try { domainHost = new URL(srcUrl || link).hostname.replace(/^www\./, ''); } catch {}
      parsed.push({
        title,
        url: link,
        domain: srcName ? `${srcName} (${domainHost})` : domainHost,
        domainHost,
        seendate: pubDate
      });
    }
    return parsed;
  } catch {
    return [];
  }
}

async function fetchTier1Gdelt(queryTerms) {
  const q = `(${queryTerms}) (summit OR arrives OR meets OR visits OR conference OR airport OR capitals OR talks) sourcelang:english`;
  const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&maxrecords=75&timespan=72h&format=json`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SovDash-VIP-Verifier/2.0 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return (Array.isArray(data?.articles) ? data.articles : []).filter((a) => isReliableDomain(a.url, a.domain));
  } catch {
    return [];
  }
}

function cleanSourceName(domain = '', url = '') {
  if (domain && domain.includes('(')) return domain;
  try {
    return (domain || new URL(url).hostname).replace(/^www\./, '');
  } catch {
    return domain || 'Verified Tier-1 Outlet';
  }
}

const PHYSICAL_TRAVEL_RX = /\b(arrives?\s+in|arrived\s+in|lands?\s+in|landed\s+in|visits?|visiting|visited|attends?\s+[\w\s'-]*summit|attending\s+[\w\s'-]*summit|at\s+the\s+g20|at\s+g7|speaks?\s+in|spoke\s+in|travels?\s+to|traveled\s+to|flies?\s+to|flew\s+to|tours?|touches?\s+down\s+in|hosts?\s+[\w\s'-]*in|in\s+[A-Z][a-z]+\s+for\s+(?:summit|talks|g20|g7|cop|un))\b/i;

async function buildVerifiedList(roster, articlesPool, existingMap, kindLabel) {
  const verifiedAt = new Date().toISOString();
  const out = [];

  for (const person of roster) {
    let matchedArt = null;
    let travelGeo = null;

    for (const art of articlesPool) {
      if (!isReliableDomain(art.url, art.domainHost || art.domain)) continue;
      const titleLower = String(art.title || '').toLowerCase();
      if (!(person.terms || []).some((t) => titleLower.includes(t.toLowerCase()))) continue;
      const geo = geocodeText(art.title || '', '', art.domainHost || art.domain || '');
      if (geo?.hasExplicitLocation && Number.isFinite(geo.lat) && Number.isFinite(geo.lon)) {
        const distKm = Math.hypot((geo.lat - person.lat) * 111, (geo.lon - person.lon) * 111 * Math.cos((person.lat * Math.PI) / 180));
        if (distKm > 45 && !PHYSICAL_TRAVEL_RX.test(art.title || '')) {
          continue; // Do not relocate for bilateral trade/policy mentions without physical travel evidence
        }
        matchedArt = art;
        travelGeo = geo;
        break;
      }
    }

    if (matchedArt && travelGeo) {
      const reportedAt = parseArticleDate(matchedArt.seendate) || verifiedAt;
      const distKm = Math.hypot((travelGeo.lat - person.lat) * 111, (travelGeo.lon - person.lon) * 111 * Math.cos((person.lat * Math.PI) / 180));
      const mode = distKm > 45 ? 'verified_travel' : 'verified_in_capital';
      out.push({
        id: person.id,
        name: person.name,
        initials: person.initials,
        wikiSlug: person.wikiSlug,
        role: person.role,
        country: person.country,
        lat: Number(travelGeo.lat.toFixed(4)),
        lon: Number(travelGeo.lon.toFixed(4)),
        locationName: travelGeo.name,
        locationMode: mode,
        status: mode === 'verified_travel' ? `Verified Appearance: ${travelGeo.name}` : `Verified in ${travelGeo.name}`,
        sourceName: cleanSourceName(matchedArt.domain, matchedArt.url),
        sourceUrl: matchedArt.url,
        headline: matchedArt.title,
        reportedAt,
        verifiedAt,
        provenance: `Confirmed via ${cleanSourceName(matchedArt.domain, matchedArt.url)} reporting`
      });
      continue;
    }

    // Retain previously confirmed recent travel if still < 36h old; otherwise primary official seat
    const prev = existingMap.get(person.id);
    const prevAgeMs = prev?.reportedAt ? Date.now() - Date.parse(prev.reportedAt) : Infinity;
    if (prev && prev.locationMode === 'verified_travel' && prevAgeMs < 36 * 3600 * 1000 && prev.sourceUrl) {
      out.push({
        ...prev,
        name: person.name,
        initials: person.initials,
        wikiSlug: person.wikiSlug,
        role: person.role,
        country: person.country,
        verifiedAt
      });
      continue;
    }

    out.push({
      id: person.id,
      name: person.name,
      initials: person.initials,
      wikiSlug: person.wikiSlug,
      role: person.role,
      country: person.country,
      lat: person.lat,
      lon: person.lon,
      locationName: person.capital,
      locationMode: 'official_seat_baseline',
      status: `${kindLabel} Primary Seat`,
      sourceName: cleanSourceName('', person.officialUrl),
      sourceUrl: person.officialUrl,
      headline: null,
      reportedAt: verifiedAt,
      verifiedAt,
      provenance: `No foreign travel headline in Tier-1 outlets in the past 72h; positioned at primary ${kindLabel.toLowerCase()} seat.`
    });
  }

  return out;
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
  const leaderBatchA = '"Trump" OR "Burnham" OR "Macron" OR "Merz" OR "Meloni" OR "von der Leyen" OR "Guterres" OR "Putin" OR "Xi Jinping" OR "Modi"';
  const leaderBatchB = '"Takaichi" OR "Zelenskyy" OR "Eisenkot" OR "Lula" OR "Ramaphosa" OR "Tinubu" OR "Prabowo" OR "Sheinbaum" OR "Milei" OR "Anwar Ibrahim" OR "Carney" OR "Albanese" OR "Kagame" OR "William Ruto" OR "Pezeshkian" OR "Kast" OR "Tarique Rahman" OR "Anutin"';
  const techBatch = '"Sam Altman" OR "Dario Amodei" OR "Jensen Huang" OR "Elon Musk" OR "Demis Hassabis" OR "Sundar Pichai" OR "Satya Nadella" OR "Zuckerberg" OR "Tim Cook" OR "Jeff Bezos" OR "Alex Karp" OR "Palmer Luckey" OR "Arthur Mensch" OR "Liang Wenfeng" OR "Masayoshi Son" OR "Mukesh Ambani" OR "Pavel Durov"';

  const [rssA, rssB, rssTech, gdeltL, gdeltT] = await Promise.all([
    fetchTier1GoogleNewsRss(leaderBatchA),
    fetchTier1GoogleNewsRss(leaderBatchB),
    fetchTier1GoogleNewsRss(techBatch),
    fetchTier1Gdelt(`${leaderBatchA} OR ${leaderBatchB}`),
    fetchTier1Gdelt(techBatch)
  ]);

  const leaderPool = [...rssA, ...rssB, ...gdeltL];
  const techPool = [...rssTech, ...gdeltT];

  const vips = await buildVerifiedList(WORLD_LEADERS_ROSTER, leaderPool, loadExistingMap(VIP_OUT), 'Official');
  const oligarchs = await buildVerifiedList(TECH_OLIGARCHS_ROSTER, techPool, loadExistingMap(OLIGARCH_OUT), 'Executive HQ');

  const nowIso = new Date().toISOString();
  fs.writeFileSync(
    VIP_OUT,
    JSON.stringify(
      {
        updatedAt: nowIso,
        count: vips.length,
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
        verifiedTravelCount: oligarchs.filter((v) => v.locationMode === 'verified_travel').length,
        items: oligarchs
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  console.log(
    `[vip-verifier] Leader pool=${leaderPool.length}, Tech pool=${techPool.length} -> Saved ${vips.length} leaders (${vips.filter((v) => v.locationMode === 'verified_travel').length} travel) & ${oligarchs.length} tech oligarchs (${oligarchs.filter((v) => v.locationMode === 'verified_travel').length} travel).`
  );
}

main().catch((err) => {
  console.error('[vip-verifier] Fatal:', err);
  process.exit(1);
});

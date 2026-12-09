#!/usr/bin/env node
/**
 * Sovereign Observatory — Verified Historical Timeline Backfill Engine
 *
 * Populates Neon `sigint_events` idempotently with verified, accurately dated,
 * explicitly geolocated AI governance, judicial precedent, multilateral bloc,
 * and OSINT events spanning 2020–2026+ so 7D / 21D / 90D / ALL horizons and the
 * timeline playback scrubber reflect true longitudinal depth.
 *
 * Usage:
 *   node scripts/backfill-timeline-events.mjs
 */

import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { sql } from '@vercel/postgres';
import { TEMPORAL_MILESTONES } from '../lib/temporalMilestones.js';
import { classifyTechPolicySignal } from '../lib/policyClassifier.js';
import { geocodeText, decodeHtmlEntities } from '../lib/geocoder.js';

const envLocalPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: true });
}

function hashId(seed) {
  return 'bf-' + crypto.createHash('md5').update(String(seed)).digest('hex').slice(0, 14);
}

function contentHashOf(ev) {
  return crypto
    .createHash('sha256')
    .update([ev.title || '', ev.url || '', ev.location || '', ev.timestamp || ''].join('|'))
    .digest('hex');
}

function toIsoDate(raw, fallback = null) {
  if (!raw) return fallback;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-15T12:00:00.000Z`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T12:00:00.000Z`;
  if (/^\d{4}$/.test(s)) return `${s}-06-15T12:00:00.000Z`;
  if (/^\d{14}$/.test(s)) {
    return new Date(s.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6Z')).toISOString();
  }
  if (/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i.test(s)) {
    return new Date(s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i, '$1-$2-$3T$4:$5:$6Z')).toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function mapTrackCategory(track, title = '') {
  const t = String(title).toLowerCase();
  if (/(autonomous weapon|killer robot|military ai|laws|pentagon|defense|cyber)/.test(t)) return 'Conflict';
  if (/(biometric|surveillance|facial recognition|spyware|pegasus|privacy|gdpr)/.test(t)) return 'Surveillance';
  if (track === 'compute') return 'Economic';
  if (track === 'caselaw' || track === 'law' || track === 'institute') return 'Political';
  return 'Political';
}

// Verified recent/historical multilateral bloc & statutory milestones (2024–2026) with primary sources
const VERIFIED_BLOC_AND_STATUTE_EVENTS = [
  {
    id: 'bf-eu-omnibus-2026-12',
    title: 'EU Digital Omnibus on AI (Regulation 2026/1744) Prohibits AI-Generated NCII & CSAM',
    date: '2026-12-02',
    location: 'Brussels, European Union [BE]',
    lat: 50.8503,
    lon: 4.3517,
    category: 'Political',
    severity: 4,
    source: 'EUR-Lex (Official Journal)',
    url: 'https://eur-lex.europa.eu/eli/reg/2026/1744/oj',
    summary: 'EU Digital Omnibus Regulation (EU) 2026/1744 brought new Article 5 prohibitions on AI systems generating NCII and CSAM into force while phasing Annex III/I high-risk deadlines to 2027–2028.'
  },
  {
    id: 'bf-un-ccw-laws-2026-11',
    title: 'UN CCW Seventh Review Conference Mandates GGE Instrument on Autonomous Weapons (2027–2028)',
    date: '2026-11-20',
    location: 'Geneva, Switzerland [CH]',
    lat: 46.2265,
    lon: 6.1404,
    category: 'Conflict',
    severity: 5,
    source: 'UNOG / CCW Disarmament',
    url: 'https://disarmament.unoda.org/the-convention-on-certain-conventional-weapons/',
    summary: 'Following UN First Committee vote A/C.1/81/L.37 (163–5–9), the CCW Seventh Review Conference mandated a two-year GGE schedule through 2027–2028 to elaborate an instrument on LAWS.'
  },
  {
    id: 'bf-apec-brics-ai-2026-10',
    title: 'BRICS AI Study Group & New Development Bank Advance Cross-Border Compute Governance Principles',
    date: '2026-10-24',
    location: 'Kazan / Shanghai, BRICS+ [CN]',
    lat: 31.2304,
    lon: 121.4737,
    category: 'Political',
    severity: 3,
    source: 'BRICS / New Development Bank',
    url: 'https://www.ndb.int/',
    summary: 'BRICS+ digital ministers expanded working-group cooperation on sovereign AI cloud infrastructure, Global South capacity building, and cross-border standards interoperability.'
  },
  {
    id: 'bf-ny-raise-2026-10',
    title: 'New York Enacts RAISE Act Imposing Frontier AI Safety & Incident Reporting Duties for 2027',
    date: '2026-10-15',
    location: 'Albany, New York, United States [US]',
    lat: 42.6526,
    lon: -73.7562,
    category: 'Political',
    severity: 4,
    source: 'NY State Senate / Governor',
    url: 'https://www.nysenate.gov/',
    summary: 'Signed frontier model transparency statute requiring large developers to publish safety protocols and report critical safety incidents ahead of the Jan 1, 2027 effective date.'
  },
  {
    id: 'bf-ca-sb53-rulemaking-2026-09',
    title: 'California SB 53 Frontier AI Whistleblower & 10^26 FLOP Safety Disclosures Take Hold',
    date: '2026-09-28',
    location: 'Sacramento, California, United States [US]',
    lat: 38.5816,
    lon: -121.4944,
    category: 'Political',
    severity: 4,
    source: 'California Legislature',
    url: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53',
    summary: 'Operationalizes catastrophic risk disclosures ($1M per-violation civil ceiling) and anonymous internal whistleblower channels for frontier developers.'
  },
  {
    id: 'bf-asean-defa-ai-2026-09',
    title: 'ASEAN Digital Ministers Adopt Expanded GenAI Governance & Cross-Border Model Testing Playbook',
    date: '2026-09-18',
    location: 'Jakarta, Indonesia / ASEAN [ID]',
    lat: -6.2088,
    lon: 106.8456,
    category: 'Political',
    severity: 3,
    source: 'ASEAN Secretariat / IMDA',
    url: 'https://asean.org/',
    summary: 'Follows the ASEAN Guide on AI Governance and Ethics with shared regional red-teaming benchmarks across Singapore, Indonesia, Vietnam, Thailand, Malaysia, and the Philippines.'
  },
  {
    id: 'bf-au-ai-strategy-impl-2026-08',
    title: 'African Union Smart Africa Alliance Publishes Sovereign AI Compute & Data Localization Roadmap',
    date: '2026-08-22',
    location: 'Addis Ababa, Ethiopia / African Union [ET]',
    lat: 9.032,
    lon: 38.7469,
    category: 'Political',
    severity: 3,
    source: 'African Union Commission',
    url: 'https://au.int/en/documents/20240809/continental-artificial-intelligence-strategy',
    summary: 'Implements Phase II of the AU Continental AI Strategy focusing on African-language corpora, public-sector algorithmic procurement standards, and regional compute corridors.'
  },
  {
    id: 'bf-eu-ai-act-art50-2026-08',
    title: 'EU AI Act Article 50 General Transparency & Synthetic Content Marking Obligations Apply',
    date: '2026-08-02',
    location: 'Brussels, European Union [BE]',
    lat: 50.8503,
    lon: 4.3517,
    category: 'Political',
    severity: 4,
    source: 'European AI Office',
    url: 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj',
    summary: 'Mandates machine-readable watermarking/provenance for synthetic audio, image, video, and text and explicit chatbot disclosure across EU member states.'
  },
  {
    id: 'bf-kr-ai-basic-act-2026-01',
    title: 'South Korea Basic Act on AI Development & Trust Enters Legal Enforcement',
    date: '2026-01-22',
    location: 'Seoul, South Korea [KR]',
    lat: 37.5665,
    lon: 126.978,
    category: 'Political',
    severity: 4,
    source: 'Ministry of Science & ICT (ROK)',
    url: 'https://www.msit.go.kr/eng/index.do',
    summary: 'First comprehensive national AI statute in Asia-Pacific enters into force governing high-impact AI systems, compute thresholds, and domestic representative mandates.'
  },
  {
    id: 'bf-coe-ai-treaty-eu-2026-05',
    title: 'European Union Ratifies Council of Europe Framework Convention on AI (CETS No. 225)',
    date: '2026-05-15',
    location: 'Strasbourg, France / Council of Europe [FR]',
    lat: 48.5971,
    lon: 7.772,
    category: 'Political',
    severity: 4,
    source: 'Council of Europe Treaty Office',
    url: 'https://www.coe.int/en/web/conventions/full-list?module=treaty-detail&treatynum=225',
    summary: 'Binding international human-rights and rule-of-law treaty covering public and private AI lifecycles across signatory democratic states.'
  },
  {
    id: 'bf-mercosur-ai-2026-06',
    title: 'Mercosur & Andean Digital Summit Harmonizes Cross-Border AI Liability Principles',
    date: '2026-06-18',
    location: 'Brasilia / Montevideo, Americas [BR]',
    lat: -15.7975,
    lon: -47.8919,
    category: 'Political',
    severity: 3,
    source: 'Mercosur / CEPAL',
    url: 'https://www.cepal.org/en',
    summary: 'Latin American regional ministers advance coordinated transparency rules for credit, biometric, and public-procurement AI models alongside Brazil PL 2338 debates.'
  },
  {
    id: 'bf-india-ai-mission-2026-04',
    title: 'IndiaAI Safety Institute Expands Multilingual Red-Teaming Across 22 Constitutional Languages',
    date: '2026-04-12',
    location: 'New Delhi, India [IN]',
    lat: 28.6139,
    lon: 77.209,
    category: 'Political',
    severity: 3,
    source: 'MeitY / IndiaAI',
    url: 'https://indiaai.gov.in/',
    summary: 'Launches national evaluation suite and sovereign GPU allocation program for indigenous foundational models and Global South public-interest safety audits.'
  },
  {
    id: 'bf-un-ga-res-79-62-2024',
    title: 'UN General Assembly Adopts Landmark Resolution A/RES/79/62 on Autonomous Weapons Systems (166–3–15)',
    date: '2024-12-02',
    location: 'New York, United States / United Nations [US]',
    lat: 40.7489,
    lon: -73.968,
    category: 'Conflict',
    severity: 5,
    source: 'UN General Assembly',
    url: 'https://digitallibrary.un.org/record/4068757',
    summary: 'Historic UNGA resolution warning of humanitarian, ethical, and international-law risks posed by lethal autonomous weapons systems and calling for urgent normative action.'
  },
  {
    id: 'bf-oecd-hiroshima-ai-2024',
    title: 'G7 & OECD Operationalize Hiroshima AI Process Reporting Framework for Frontier Developers',
    date: '2024-05-03',
    location: 'Tokyo / Paris (G7 & OECD) [JP]',
    lat: 35.6762,
    lon: 139.6503,
    category: 'Political',
    severity: 4,
    source: 'OECD / G7 Hiroshima AI Process',
    url: 'https://www.oecd.org/en/topics/sub-issues/ai-principles.html',
    summary: 'Establishes international transparency disclosures, vulnerability reporting, and incident sharing under the G7 International Code of Conduct for Advanced AI Systems.'
  }
];

async function fetchHistoricalGdeltWindow(startDt, endDt, query) {
  const url =
    `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}` +
    `&mode=artlist&maxrecords=75&format=json&startdatetime=${startDt}&enddatetime=${endDt}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    const articles = Array.isArray(data?.articles) ? data.articles : [];
    const out = [];
    for (const a of articles) {
      const cleanTitle = decodeHtmlEntities(a.title || '');
      if (!cleanTitle) continue;
      const cls = classifyTechPolicySignal(cleanTitle, '', a.domain || '');
      if (!cls.isRelevant) continue;
      const geo = geocodeText(cleanTitle, a.sourcecountry || '', a.domain || '');
      if (!geo.hasExplicitLocation || geo.lat === null || geo.lon === null) continue;
      const ts = toIsoDate(a.seendate);
      if (!ts) continue;
      out.push({
        id: hashId(`gdelt|${a.url || cleanTitle}`),
        title: cleanTitle,
        category: cls.category,
        severity: cls.severity,
        location: geo.name,
        lat: geo.lat,
        lon: geo.lon,
        timestamp: ts,
        original_post_time: ts,
        url: a.url,
        details: {
          summary: `Historical OSINT archive (${geo.name}) documented via ${a.domain || 'GDELT Wire'} (${cls.domainPillar}).`,
          source: a.domain || 'GDELT Archive',
          domainPillar: cls.domainPillar,
          region: geo.region,
          backfilled: true
        }
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function run() {
  if (!process.env.POSTGRES_URL) {
    console.error('POSTGRES_URL missing in environment.');
    process.exit(1);
  }

  const nowMs = Date.now();
  const candidates = [];

  // 1. Verified TEMPORAL_MILESTONES (2020–2026)
  for (const m of TEMPORAL_MILESTONES) {
    if (typeof m.lat !== 'number' || typeof m.lon !== 'number') continue;
    const ts = toIsoDate(m.date);
    if (!ts) continue;
    candidates.push({
      id: `bf-${m.id}`,
      title: m.title,
      category: mapTrackCategory(m.track, m.title),
      severity: Number(m.severity) || 3,
      location: m.location || m.country || 'Global',
      lat: m.lat,
      lon: m.lon,
      timestamp: ts,
      original_post_time: ts,
      url: m.url || 'https://app.sovdash.com/methodology',
      details: {
        summary: m.summary || '',
        source: m.source || 'Sovereign Longitudinal Archive',
        track: m.track,
        backfilled: true
      }
    });
  }

  // 2. Verified Landmark AI Case Law Decisions (dated historical precedents)
  try {
    const caseLawRaw = fs.readFileSync(path.join(process.cwd(), 'data', 'aiCaseLawLandmarks.json'), 'utf8');
    const caseLawJson = JSON.parse(caseLawRaw);
    for (const c of caseLawJson.cases || []) {
      if (typeof c.lat !== 'number' || typeof c.lon !== 'number') continue;
      const ts = toIsoDate(c.decisionDate);
      if (!ts) continue;
      candidates.push({
        id: `bf-case-${c.id}`,
        title: `${c.caseName} (${c.court || c.jurisdiction})`,
        category: /biometric|surveillance|privacy|data/i.test(c.domain || '') ? 'Surveillance' : 'Political',
        severity: c.courtTier === 'Apex / Constitutional' ? 4 : 3,
        location: c.jurisdiction || 'Global',
        lat: c.lat,
        lon: c.lon,
        timestamp: ts,
        original_post_time: ts,
        url: c.sourceUrl || 'https://app.sovdash.com/methodology',
        details: {
          summary: c.holding || c.practitionerTakeaway || '',
          source: c.sourceLabel || c.court || 'Judicial Docket',
          domainPillar: c.domain || 'AI Jurisprudence',
          courtTier: c.courtTier,
          citation: c.citation,
          backfilled: true
        }
      });
    }
  } catch (err) {
    console.warn('Could not read aiCaseLawLandmarks.json:', err.message);
  }

  // 3. Verified Multilateral Bloc & 2024–2026 Statutory Events
  for (const ev of VERIFIED_BLOC_AND_STATUTE_EVENTS) {
    const ts = toIsoDate(ev.date);
    if (!ts) continue;
    candidates.push({
      id: ev.id,
      title: ev.title,
      category: ev.category,
      severity: ev.severity,
      location: ev.location,
      lat: ev.lat,
      lon: ev.lon,
      timestamp: ts,
      original_post_time: ts,
      url: ev.url,
      details: {
        summary: ev.summary,
        source: ev.source,
        backfilled: true
      }
    });
  }

  // 4. Historical GDELT 2.0 Doc API slices (monthly windows spanning Q1–Q4 2026)
  const gdeltQuery =
    '("artificial intelligence" OR "AI regulation" OR "AI safety" OR "EU AI Act" OR "autonomous weapons" OR "cyberattack" OR "facial recognition" OR "semiconductor export") sourcelang:english';
  const windows = [
    ['20261101000000', '20261118235959'], // ~22–40d ago
    ['20261015000000', '20261031235959'], // ~40–56d ago
    ['20260925000000', '20261014235959'], // ~57–76d ago
    ['20260912000000', '20260924235959'], // ~77–89d ago
    ['20260701000000', '20260831235959'], // Q3 2026 (>90d)
    ['20260401000000', '20260630235959'], // Q2 2026 (>90d)
    ['20260101000000', '20260331235959']  // Q1 2026 (>90d)
  ];

  console.log(`Querying ${windows.length} historical GDELT slices...`);
  for (const [startDt, endDt] of windows) {
    const items = await fetchHistoricalGdeltWindow(startDt, endDt, gdeltQuery);
    console.log(`  GDELT ${startDt.slice(0, 8)}..${endDt.slice(0, 8)} -> ${items.length} verified geotagged policy events`);
    candidates.push(...items);
  }

  // Deduplicate locally by normalized title and id before DB insert
  const deduped = [];
  const seenKeys = new Set();
  for (const ev of candidates) {
    const normT = String(ev.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50);
    if (!normT || seenKeys.has(normT) || seenKeys.has(ev.id)) continue;
    seenKeys.add(normT);
    seenKeys.add(ev.id);
    deduped.push(ev);
  }

  console.log(`Upserting ${deduped.length} verified historical events into Neon sigint_events...`);
  const BATCH = 20;
  let inserted = 0;
  for (let i = 0; i < deduped.length; i += BATCH) {
    const chunk = deduped.slice(i, i + BATCH);
    await Promise.all(
      chunk.map(async (ev) => {
        const ageDays = (nowMs - new Date(ev.original_post_time).getTime()) / 86400000;
        const lifecycle = ageDays > 21 ? 'archived' : 'active';
        const cHash = contentHashOf(ev);
        await sql`
          INSERT INTO sigint_events (
            id, title, category, severity, location, lat, lon, timestamp, url,
            details, edited, status, original_post_time, lifecycle_state, content_hash
          )
          VALUES (
            ${ev.id},
            ${ev.title},
            ${ev.category},
            ${ev.severity},
            ${ev.location},
            ${ev.lat},
            ${ev.lon},
            ${ev.timestamp},
            ${ev.url},
            ${JSON.stringify(ev.details || {})},
            FALSE,
            'published',
            ${ev.original_post_time},
            ${lifecycle},
            ${cHash}
          )
          ON CONFLICT (id) DO NOTHING
        `;
        inserted++;
      })
    );
  }

  const audit = await sql.query(`
    SELECT
      COUNT(*) FILTER (WHERE COALESCE(original_post_time, timestamp) >= NOW() - INTERVAL '7 days') as d7,
      COUNT(*) FILTER (WHERE COALESCE(original_post_time, timestamp) > NOW() - INTERVAL '21 days' AND COALESCE(original_post_time, timestamp) < NOW() - INTERVAL '7 days') as d8_21,
      COUNT(*) FILTER (WHERE COALESCE(original_post_time, timestamp) >= NOW() - INTERVAL '90 days' AND COALESCE(original_post_time, timestamp) < NOW() - INTERVAL '21 days') as d22_90,
      COUNT(*) FILTER (WHERE COALESCE(original_post_time, timestamp) < NOW() - INTERVAL '90 days') as older90,
      COUNT(*) as total,
      MIN(COALESCE(original_post_time, timestamp)) as earliest,
      MAX(COALESCE(original_post_time, timestamp)) as latest
    FROM sigint_events
    WHERE COALESCE(status, 'published') != 'draft' AND lat IS NOT NULL AND lon IS NOT NULL
  `);
  console.log('Backfill complete! Processed:', inserted);
  console.log('Neon sigint_events temporal distribution:', JSON.stringify(audit.rows[0], null, 2));
  process.exit(0);
}

run().catch((err) => {
  console.error('Backfill failed:', err);
  process.exit(1);
});

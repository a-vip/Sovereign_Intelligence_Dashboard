#!/usr/bin/env node
/**
 * Sovereign Observatory — Unified Epoch AI CC-BY Intelligence Sync Engine
 *
 * Strictly fetches CC-BY open datasets from https://epoch.ai/data
 * (explicitly EXCLUDES chat_stats_monthly.csv which carries a YouGov non-AI notice).
 *
 * Generates compact data/epochIntelSnapshot.json (< 250 KB) covering:
 *  - P1B chipGeopolitics (owners, trade flows, US BIS export tiers, chip designers)
 *  - P2A labEconomics (ARR, valuation, funding, compute spend, staff, hiring velocity)
 *  - P2B modelsAndHardware (EU 10^25 & US 10^26 FLOP compliance tags, ML accelerators)
 *  - P3  empiricalPulse (monthly CVEs, AI research use trends, Nov 2026 polling)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseCsv } from '../lib/epochSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'data', 'epochIntelSnapshot.json');

const BASE = 'https://epoch.ai/data';

async function fetchCsvRows(relPath, timeoutMs = 20000) {
  const url = `${BASE}/${relPath}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatory/2.9 (+https://app.sovdash.com)' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`);
  const text = await res.text();
  // Safety guard: never ingest any dataset declaring non-AI restriction
  if (text.slice(0, 300).toLowerCase().includes('not authorized to ingest or scrape')) {
    throw new Error(`Refusing restricted dataset: ${relPath}`);
  }
  return parseCsv(text);
}

function num(v) {
  const n = parseFloat(String(v || '').replace(/[$,%\s,]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

const BIS_TIER_3 = new Set(['CN', 'CHN', 'RU', 'RUS', 'IR', 'IRN', 'KP', 'PRK', 'BY', 'BLR', 'CU', 'CUB', 'SY', 'SYR', 'VE', 'VEN', 'China', 'Russia', 'Iran', 'North Korea', 'Belarus']);
const BIS_TIER_2 = new Set(['AE', 'ARE', 'SA', 'SAU', 'SG', 'SGP', 'MY', 'MYS', 'TH', 'THA', 'VN', 'VNM', 'IN', 'IND', 'IL', 'ISR', 'BR', 'BRA', 'MX', 'MEX', 'KZ', 'KAZ', 'QA', 'QAT', 'United Arab Emirates', 'Saudi Arabia', 'Singapore', 'Malaysia', 'Thailand', 'Vietnam', 'India', 'Israel', 'Brazil', 'Mexico']);
const BIS_TIER_1 = new Set(['US', 'USA', 'JP', 'JPN', 'KR', 'KOR', 'TW', 'TWN', 'NL', 'NLD', 'DE', 'DEU', 'FR', 'FRA', 'GB', 'GBR', 'UK', 'IE', 'IRL', 'FI', 'FIN', 'SE', 'SWE', 'NO', 'NOR', 'IT', 'ITA', 'ES', 'ESP', 'PL', 'POL', 'CA', 'CAN', 'AU', 'AUS', 'NZ', 'NZL', 'CH', 'CHE', 'BE', 'BEL', 'DK', 'DNK', 'United States', 'Japan', 'South Korea', 'Taiwan', 'Netherlands', 'Germany', 'France', 'United Kingdom', 'Ireland', 'Finland', 'Sweden', 'Norway', 'Italy', 'Spain', 'Poland', 'Canada', 'Australia', 'Switzerland', 'Belgium', 'Denmark']);

function bisTierFor(country, code) {
  if (BIS_TIER_3.has(code) || BIS_TIER_3.has(country)) return 'Tier 3 · Embargoed / BIS Controls';
  if (BIS_TIER_2.has(code) || BIS_TIER_2.has(country)) return 'Tier 2 · Restricted / License Review';
  if (BIS_TIER_1.has(code) || BIS_TIER_1.has(country)) return 'Tier 1 · Allied / Unrestricted';
  return 'Tier 2 · Standard Review';
}

function canonLabSlug(name = '') {
  const s = String(name).toLowerCase();
  if (/openai/.test(s)) return 'openai';
  if (/anthropic/.test(s)) return 'anthropic';
  if (/deepmind|google/.test(s)) return 'google-deepmind';
  if (/xai|x\.ai|spacexai/.test(s)) return 'xai';
  if (/meta|facebook/.test(s)) return 'meta';
  if (/mistral/.test(s)) return 'mistral';
  if (/deepseek/.test(s)) return 'deepseek';
  if (/cohere/.test(s)) return 'cohere';
  if (/nvidia/.test(s)) return 'nvidia';
  if (/amazon|aws/.test(s)) return 'amazon';
  if (/microsoft/.test(s)) return 'microsoft';
  if (/alibaba|qwen/.test(s)) return 'alibaba';
  if (/bytedance/.test(s)) return 'bytedance';
  if (/tencent/.test(s)) return 'tencent';
  if (/ssi|safe superintelligence/.test(s)) return 'ssi';
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function buildChipGeopolitics() {
  const [ownersRes, tradeRes, orgsRes] = await Promise.allSettled([
    fetchCsvRows('ai_chip_owners_cumulative_by_designer.csv'),
    fetchCsvRows('ai_chip_trade/ai_chip_trade_by_country.csv'),
    fetchCsvRows('ai_chip_sales_organizations.csv')
  ]);

  const ownerTotals = new Map();
  if (ownersRes.status === 'fulfilled') {
    // Keep latest End date per (Owner, Chip manufacturer)
    const latestRow = new Map();
    for (const r of ownersRes.value) {
      const owner = String(r.Owner || '').trim();
      const designer = String(r['Chip manufacturer'] || r.Designer || '').trim();
      if (!owner) continue;
      const endDate = String(r['End date'] || '').trim();
      const k = `${owner}|${designer}`;
      const prev = latestRow.get(k);
      if (!prev || endDate > prev.endDate) {
        latestRow.set(k, {
          owner,
          designer,
          endDate,
          h100e: Math.round(num(r['Compute estimate in H100e (median)'])),
          units: Math.round(num(r['Number of Units (median)']))
        });
      }
    }
    for (const row of latestRow.values()) {
      const cur = ownerTotals.get(row.owner) || { owner: row.owner, h100e: 0, units: 0, asOf: row.endDate, designers: {} };
      cur.h100e += row.h100e;
      cur.units += row.units;
      if (row.endDate > cur.asOf) cur.asOf = row.endDate;
      if (row.designer && row.h100e > 0) cur.designers[row.designer] = (cur.designers[row.designer] || 0) + row.h100e;
      ownerTotals.set(row.owner, cur);
    }
  }
  const topOwners = Array.from(ownerTotals.values())
    .filter((o) => o.h100e > 0)
    .sort((a, b) => b.h100e - a.h100e)
    .slice(0, 15);

  const tradeByCountry = new Map();
  const quarters = new Set();
  if (tradeRes.status === 'fulfilled') {
    for (const r of tradeRes.value) {
      const q = String(r.Quarter || '').trim();
      if (q) quarters.add(q);
    }
    const sortedQ = Array.from(quarters).sort();
    const recent4Q = new Set(sortedQ.slice(-4));
    for (const r of tradeRes.value) {
      const q = String(r.Quarter || '').trim();
      if (!recent4Q.has(q)) continue;
      const country = String(r.Country || '').trim();
      const code = String(r['Country code'] || '').trim();
      if (!country) continue;
      const cur = tradeByCountry.get(country) || {
        country,
        code,
        usd4Q: 0,
        h100e4Q: 0,
        units4Q: 0,
        bisTier: bisTierFor(country, code)
      };
      cur.usd4Q += num(r['Quarterly trade value (USD)']);
      cur.h100e4Q += num(r['Quarterly compute capacity (H100e)'] || r['Quarterly compute capacity (H100 equivalents)']);
      cur.units4Q += num(r['Quarterly number of units']);
      tradeByCountry.set(country, cur);
    }
    const windowLabel = sortedQ.slice(-4).join(', ');
    var tradeWindow = sortedQ.length >= 4 ? `${sortedQ[sortedQ.length - 4]} – ${sortedQ[sortedQ.length - 1]}` : windowLabel;
  }

  const topTradeCountries = Array.from(tradeByCountry.values())
    .filter((c) => c.usd4Q > 0 || c.h100e4Q > 0)
    .sort((a, b) => b.usd4Q - a.usd4Q)
    .slice(0, 20)
    .map((c) => ({
      ...c,
      usdBillions4Q: Math.round((c.usd4Q / 1e9) * 100) / 100,
      h100e4Q: Math.round(c.h100e4Q),
      units4Q: Math.round(c.units4Q)
    }));

  const designers =
    orgsRes.status === 'fulfilled'
      ? orgsRes.value.map((r) => ({
          name: String(r.Name || '').trim(),
          country: String(r.Country || '').trim(),
          type: String(r.Type || '').trim(),
          chips: String(r['Chip types'] || '').trim()
        })).filter((d) => d.name)
      : [];

  return {
    tradeWindow: typeof tradeWindow === 'string' ? tradeWindow : 'Latest 4Q',
    topOwners,
    topTradeCountries,
    designers
  };
}

async function buildLabEconomics() {
  const [compRes, revRes, csRes, fundRes, staffRes, hiringRes] = await Promise.allSettled([
    fetchCsvRows('ai_companies.csv'),
    fetchCsvRows('ai_companies_revenue_reports.csv'),
    fetchCsvRows('ai_companies_compute_spend.csv'),
    fetchCsvRows('ai_companies_funding_rounds.csv'),
    fetchCsvRows('ai_companies_staff_reports.csv'),
    fetchCsvRows('frontier_lab_hiring_open_roles_by_category.csv')
  ]);

  const labs = {};
  const ensureLab = (rawName) => {
    const slug = canonLabSlug(rawName);
    if (!slug) return null;
    if (!labs[slug]) {
      labs[slug] = {
        slug,
        name: String(rawName).trim(),
        latestArrUsd: 0,
        arrDate: '',
        valuationUsd: 0,
        totalEquityFundingUsd: 0,
        latestComputeSpendUsd: 0,
        computeSpendDate: '',
        staffCount: 0,
        staffDate: '',
        openRolesTotal: 0,
        hiringDate: '',
        topHiringCategories: []
      };
    }
    return labs[slug];
  };

  if (compRes.status === 'fulfilled') {
    for (const r of compRes.value) {
      const lab = ensureLab(r.Name || r.Organization);
      if (!lab) continue;
      if (num(r['Annualized revenue (USD)']) > 0) lab.latestArrUsd = num(r['Annualized revenue (USD)']);
      if (num(r.Valuation) > 0) lab.valuationUsd = num(r.Valuation);
      if (num(r['Total equity funding']) > 0) lab.totalEquityFundingUsd = num(r['Total equity funding']);
      if (num(r['Staff count']) > 0) lab.staffCount = Math.round(num(r['Staff count']));
    }
  }

  if (revRes.status === 'fulfilled') {
    for (const r of revRes.value) {
      const lab = ensureLab(r.Company);
      if (!lab) continue;
      const d = String(r.Date || r['Report date'] || '').trim();
      const val = num(r['Annualized revenue (USD)'] || r['Revenue amount (normalize to annual)']);
      if (val > 0 && d >= lab.arrDate) {
        lab.latestArrUsd = val;
        lab.arrDate = d;
      }
    }
  }

  if (fundRes.status === 'fulfilled') {
    for (const r of fundRes.value) {
      const lab = ensureLab(r.Company);
      if (!lab) continue;
      const v = num(r['Valuation (post-money)']);
      if (v > lab.valuationUsd) lab.valuationUsd = v;
    }
  }

  if (csRes.status === 'fulfilled') {
    for (const r of csRes.value) {
      const lab = ensureLab(r.Company);
      if (!lab) continue;
      const d = String(r.Date || r['Report date'] || '').trim();
      const val = num(r.Amount);
      if (val > 0 && d >= lab.computeSpendDate) {
        lab.latestComputeSpendUsd = val;
        lab.computeSpendDate = d;
      }
    }
  }

  if (staffRes.status === 'fulfilled') {
    for (const r of staffRes.value) {
      const lab = ensureLab(r.Company);
      if (!lab) continue;
      const d = String(r.Date || r['Report date'] || '').trim();
      const val = Math.round(num(r['Staff count']));
      if (val > 0 && d >= lab.staffDate) {
        lab.staffCount = val;
        lab.staffDate = d;
      }
    }
  }

  if (hiringRes.status === 'fulfilled') {
    // Keep latest date per lab, sum open_postings across categories
    const byLabDate = new Map();
    for (const r of hiringRes.value) {
      const rawLab = String(r.lab || '').trim();
      const d = String(r.date || '').trim();
      if (!rawLab || !d) continue;
      const slug = canonLabSlug(rawLab);
      const prev = byLabDate.get(slug);
      if (!prev || d > prev.date) {
        byLabDate.set(slug, { rawLab, date: d, cats: new Map() });
      }
    }
    for (const r of hiringRes.value) {
      const slug = canonLabSlug(r.lab);
      const entry = byLabDate.get(slug);
      if (!entry || String(r.date || '').trim() !== entry.date) continue;
      const cat = String(r.category || 'Other').trim();
      const cnt = Math.round(num(r.open_postings));
      if (cnt > 0) entry.cats.set(cat, (entry.cats.get(cat) || 0) + cnt);
    }
    for (const [slug, info] of byLabDate.entries()) {
      const lab = ensureLab(info.rawLab);
      if (!lab) continue;
      const sortedCats = Array.from(info.cats.entries())
        .sort((a, b) => b[1] - a[1]);
      lab.openRolesTotal = sortedCats.reduce((acc, [, v]) => acc + v, 0);
      lab.hiringDate = info.date;
      lab.topHiringCategories = sortedCats.slice(0, 4).map(([category, count]) => ({ category, count }));
      labs[slug] = lab;
    }
  }

  return labs;
}

async function buildModelsAndHardware() {
  const [modelsRes, hwRes] = await Promise.allSettled([
    fetchCsvRows('notable_ai_models.csv', 25000),
    fetchCsvRows('ml_hardware.csv')
  ]);

  let euThresholdCount = 0;
  let usThresholdCount = 0;
  let totalFrontierCount = 0;
  const thresholdModels = [];

  if (modelsRes.status === 'fulfilled') {
    for (const r of modelsRes.value) {
      const model = String(r.Model || '').trim();
      if (!model) continue;
      const flop = num(r['Training compute (FLOP)']);
      const isFrontier = /^(checked|true|yes|1)$/i.test(String(r['Frontier model'] || '').trim());
      if (isFrontier) totalFrontierCount++;
      const crossesEu1e25 = flop >= 1e25;
      const crossesUs1e26 = flop >= 1e26;
      if (crossesEu1e25) euThresholdCount++;
      if (crossesUs1e26) usThresholdCount++;
      if (crossesEu1e25 || isFrontier) {
        thresholdModels.push({
          model,
          organization: String(r.Organization || 'Unknown').trim(),
          publicationDate: String(r['Publication date'] || '').trim(),
          flop,
          trainingHardware: String(r['Training hardware'] || '').trim(),
          crossesEu1e25,
          crossesUs1e26,
          link: String(r.Link || 'https://epoch.ai/data/ai-models').trim()
        });
      }
    }
    thresholdModels.sort((a, b) => (b.flop - a.flop) || b.publicationDate.localeCompare(a.publicationDate));
  }

  const topAccelerators = [];
  if (hwRes.status === 'fulfilled') {
    for (const r of hwRes.value) {
      const name = String(r['Hardware name'] || '').trim();
      if (!name) continue;
      const fp8 = num(r['FP8 performance (FLOP/s)']);
      const fp16 = num(r['Tensor-FP16/BF16 performance (FLOP/s)']);
      const memGb = num(r['Memory (bytes)']) > 0 ? Math.round(num(r['Memory (bytes)']) / 1e9) : 0;
      const price = num(r['Release price (USD)']);
      const releaseDate = String(r['Release date'] || '').trim();
      if (!releaseDate || releaseDate < '2020-01-01') continue;
      if (fp8 === 0 && fp16 === 0) continue;
      topAccelerators.push({
        name,
        manufacturer: String(r.Manufacturer || '').trim(),
        releaseDate: releaseDate.slice(0, 10),
        fp16Tflops: fp16 > 0 ? Math.round(fp16 / 1e12) : 0,
        fp8Tflops: fp8 > 0 ? Math.round(fp8 / 1e12) : 0,
        memoryGb: memGb,
        releasePriceUsd: price > 0 ? Math.round(price) : 0
      });
    }
    topAccelerators.sort((a, b) => (b.fp8Tflops || b.fp16Tflops) - (a.fp8Tflops || a.fp16Tflops));
  }

  return {
    euThresholdCount,
    usThresholdCount,
    totalFrontierCount,
    topThresholdModels: thresholdModels.slice(0, 40),
    topAccelerators: topAccelerators.slice(0, 20)
  };
}

async function buildEmpiricalPulse() {
  const [cveRes, resUseRes, pollRes] = await Promise.allSettled([
    fetchCsvRows('cve/cve_monthly_by_cna.csv'),
    fetchCsvRows('ai_research_use_monthly.csv'),
    fetchCsvRows('polling/polling_on_ai_usage_nov_2026.csv')
  ]);

  const cveByMonth = new Map();
  const cnaTotals = new Map();
  if (cveRes.status === 'fulfilled') {
    for (const r of cveRes.value) {
      const m = String(r.month || '').trim().slice(0, 7);
      const cnt = Math.round(num(r.count));
      if (!m || cnt <= 0) continue;
      const sev = String(r.severity || '').toLowerCase();
      const cur = cveByMonth.get(m) || { month: m, total: 0, criticalHigh: 0 };
      cur.total += cnt;
      if (sev.includes('critical') || sev.includes('high')) cur.criticalHigh += cnt;
      cveByMonth.set(m, cur);
      const cna = String(r.cna || '').trim();
      if (cna) cnaTotals.set(cna, (cnaTotals.get(cna) || 0) + cnt);
    }
  }
  const cveMonthly = Array.from(cveByMonth.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
  const topCnas = Array.from(cnaTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([cna, count]) => ({ cna, count }));

  const resByMonth = new Map();
  if (resUseRes.status === 'fulfilled') {
    for (const r of resUseRes.value) {
      const m = String(r.period || '').trim().slice(0, 7);
      if (!m) continue;
      const ex = num(r.examined);
      const ack = num(r.acknowledged);
      if (ex <= 0) continue;
      const cur = resByMonth.get(m) || { month: m, examined: 0, acknowledged: 0 };
      cur.examined += ex;
      cur.acknowledged += ack;
      resByMonth.set(m, cur);
    }
  }
  const researchUseMonthly = Array.from(resByMonth.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12)
    .map((m) => ({
      month: m.month,
      examined: Math.round(m.examined),
      acknowledged: Math.round(m.acknowledged),
      pct: m.examined > 0 ? Math.round((m.acknowledged / m.examined) * 1000) / 10 : 0
    }));

  const pollingHighlights = [];
  if (pollRes.status === 'fulfilled') {
    const overallRows = pollRes.value.filter(
      (r) => String(r.demographic || '').toLowerCase() === 'overall' || String(r.demographic_value || '').toLowerCase() === 'all'
    );
    const pool = overallRows.length > 0 ? overallRows : pollRes.value;
    const seenQ = new Set();
    for (const r of pool) {
      const q = String(r.question_verbatim || r.question || '').trim();
      const resp = String(r.response_verbatim || r.response || '').trim();
      const pct = Math.round(num(r.pct) * 10) / 10;
      if (!q || !resp || pct <= 0) continue;
      const key = `${q.slice(0, 40)}|${resp.slice(0, 20)}`;
      if (seenQ.has(key)) continue;
      seenQ.add(key);
      pollingHighlights.push({
        question: q.slice(0, 140),
        response: resp.slice(0, 80),
        pct,
        nBase: Math.round(num(r.n_base))
      });
      if (pollingHighlights.length >= 8) break;
    }
  }

  return { cveMonthly, topCnas, researchUseMonthly, pollingHighlights };
}

async function main() {
  const [chipGeopolitics, labEconomics, modelsAndHardware, empiricalPulse] = await Promise.all([
    buildChipGeopolitics(),
    buildLabEconomics(),
    buildModelsAndHardware(),
    buildEmpiricalPulse()
  ]);

  const payload = {
    attribution: 'Source: Epoch AI (CC-BY) — https://epoch.ai/data',
    license: 'CC-BY 4.0',
    excludedDatasets: ['chat_stats_monthly.csv (YouGov non-AI notice)'],
    updatedAt: new Date().toISOString(),
    chipGeopolitics,
    labEconomics,
    modelsAndHardware,
    empiricalPulse
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const serialized = JSON.stringify(payload);
  fs.writeFileSync(OUT_PATH, serialized, 'utf8');
  const kb = Buffer.byteLength(serialized, 'utf8') / 1024;
  console.log(
    `[epoch-intel] owners=${chipGeopolitics.topOwners.length} tradeCountries=${chipGeopolitics.topTradeCountries.length} labs=${Object.keys(labEconomics).length} eu1e25=${modelsAndHardware.euThresholdCount} us1e26=${modelsAndHardware.usThresholdCount} accel=${modelsAndHardware.topAccelerators.length} cveMonths=${empiricalPulse.cveMonthly.length} resMonths=${empiricalPulse.researchUseMonthly.length} poll=${empiricalPulse.pollingHighlights.length} size=${kb.toFixed(1)} KB`
  );
}

main().catch((err) => {
  console.error('[epoch-intel] FATAL:', err);
  process.exit(1);
});

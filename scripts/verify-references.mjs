#!/usr/bin/env node
/**
 * Sovereign Observatory — Automated DOI & arXiv Primary-Source Reference Verifier
 *
 * Resolves every DOI (via CrossRef API) and arXiv ID (via export.arxiv.org API) in
 * lib/whitepaperReferences.js, compares returned titles against local citations using
 * normalized token overlap, fails non-zero if any mismatch is detected, and writes
 * benchmarks/reference-verification.json as auditable CI/build evidence.
 */

import fs from 'fs';
import path from 'path';
import { WHITEPAPER_REFERENCES } from '../lib/whitepaperReferences.js';

const OUT_PATH = path.resolve('benchmarks/reference-verification.json');

function tokenizeTitle(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u2010-\u2015']/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function titleOverlapScore(expectedTitle, remoteTitle) {
  const exp = new Set(tokenizeTitle(expectedTitle));
  const rem = new Set(tokenizeTitle(remoteTitle));
  if (exp.size === 0 || rem.size === 0) return 0;
  let hits = 0;
  for (const tok of exp) {
    if (rem.has(tok)) hits++;
  }
  const precision = hits / rem.size;
  const recall = hits / exp.size;
  return Number(((2 * precision * recall) / (precision + recall || 1)).toFixed(4));
}

async function resolveDoiTitle(doi) {
  const url = `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatoryRefCheck/2.1 (mailto:research@sovdash.com)' },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) {
    throw new Error(`CrossRef HTTP ${res.status} for DOI ${doi}`);
  }
  const json = await res.json();
  const titleArr = json?.message?.title;
  const title = Array.isArray(titleArr) && titleArr.length > 0 ? String(titleArr[0]) : '';
  const containerArr = json?.message?.['container-title'];
  const container = Array.isArray(containerArr) && containerArr.length > 0 ? String(containerArr[0]) : '';
  return { remoteTitle: title, venue: container, resolverUrl: url };
}

async function resolveArxivTitle(arxivId) {
  const url = `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatoryRefCheck/2.1' },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) {
    throw new Error(`arXiv API HTTP ${res.status} for ${arxivId}`);
  }
  const xml = await res.text();
  const entryMatch = xml.match(/<entry>([\s\S]*?)<\/entry>/i);
  if (!entryMatch) {
    throw new Error(`arXiv entry not found for ${arxivId}`);
  }
  const titleMatch = entryMatch[1].match(/<title>([\s\S]*?)<\/title>/i);
  const remoteTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  return { remoteTitle, venue: 'arXiv', resolverUrl: url };
}

async function main() {
  const academicRefs = WHITEPAPER_REFERENCES.filter(
    (r) => r.identifierType === 'doi' || r.identifierType === 'arxiv'
  );

  const results = [];
  let passedIds = 0;
  let failedIds = 0;

  for (const ref of academicRefs) {
    try {
      const resolved =
        ref.identifierType === 'doi'
          ? await resolveDoiTitle(ref.identifier)
          : await resolveArxivTitle(ref.identifier);

      const f1 = titleOverlapScore(ref.title, resolved.remoteTitle);
      const passed = Boolean(resolved.remoteTitle) && f1 >= 0.75;

      if (passed) passedIds++;
      else failedIds++;

      results.push({
        id: ref.id,
        identifierType: ref.identifierType,
        identifier: ref.identifier,
        expectedTitle: ref.title,
        resolvedTitle: resolved.remoteTitle,
        tokenF1: f1,
        status: passed ? 'VERIFIED' : 'TITLE_MISMATCH',
        resolverUrl: resolved.resolverUrl
      });
    } catch (err) {
      failedIds++;
      results.push({
        id: ref.id,
        identifierType: ref.identifierType,
        identifier: ref.identifier,
        expectedTitle: ref.title,
        resolvedTitle: '',
        tokenF1: 0,
        status: 'RESOLVE_ERROR',
        error: err.message
      });
    }
  }

  const manifest = {
    verifiedAt: new Date().toISOString(),
    totalReferences: WHITEPAPER_REFERENCES.length,
    checkedAcademicIds: academicRefs.length,
    passedIds,
    failedIds,
    allAcademicIdsVerified: failedIds === 0 && passedIds === academicRefs.length,
    results
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest, null, 2));

  if (failedIds > 0) {
    console.error(`[verify-references] ${failedIds} DOI/arXiv check(s) failed.`);
    process.exit(1);
  }
}

main();

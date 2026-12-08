import fs from 'fs';
import path from 'path';
import { classifyTechPolicySignal } from '../lib/policyClassifier.js';
import { geocodeText } from '../lib/geocoder.js';

const benchmarkPath = path.resolve('benchmarks/policy-geocoder-benchmark-200.json');
const outPath = path.resolve('benchmarks/latest-results.json');
const dataset = JSON.parse(fs.readFileSync(benchmarkPath, 'utf8'));

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function createSplitCounters() {
  return {
    tp: 0,
    fp: 0,
    tn: 0,
    fn: 0,
    pillarCorrect: 0,
    pillarTotal: 0,
    geoLocatedCorrect200: 0,
    geoLocatedCorrect25: 0,
    geoLocatedTotal: 0,
    zeroFabCorrect: 0,
    zeroFabTotal: 0
  };
}

function summarizeCounters(c) {
  const precision = c.tp + c.fp > 0 ? c.tp / (c.tp + c.fp) : 0;
  const recall = c.tp + c.fn > 0 ? c.tp / (c.tp + c.fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const trueNegativeRate = c.tn + c.fp > 0 ? c.tn / (c.tn + c.fp) : 0;
  const pillarAccuracy = c.pillarTotal > 0 ? c.pillarCorrect / c.pillarTotal : 0;
  const geocodingAccuracy = c.geoLocatedTotal > 0 ? c.geoLocatedCorrect200 / c.geoLocatedTotal : 0;
  const geocodingAccuracy25km = c.geoLocatedTotal > 0 ? c.geoLocatedCorrect25 / c.geoLocatedTotal : 0;
  const zeroFabricationRate = c.zeroFabTotal > 0 ? c.zeroFabCorrect / c.zeroFabTotal : 0;

  return {
    totalItems: c.tp + c.fp + c.tn + c.fn,
    positiveItems: c.tp + c.fn,
    negativeItems: c.tn + c.fp,
    confusionMatrix: { tp: c.tp, fp: c.fp, tn: c.tn, fn: c.fn },
    metrics: {
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1: Number(f1.toFixed(4)),
      trueNegativeRate: Number(trueNegativeRate.toFixed(4)),
      pillarAccuracy: Number(pillarAccuracy.toFixed(4)),
      geocodingAccuracy: Number(geocodingAccuracy.toFixed(4)),
      geocodingAccuracy25km: Number(geocodingAccuracy25km.toFixed(4)),
      zeroFabricationRate: Number(zeroFabricationRate.toFixed(4))
    },
    counts: {
      pillarCorrect: c.pillarCorrect,
      pillarTotal: c.pillarTotal,
      geoLocatedCorrect: c.geoLocatedCorrect200,
      geoLocatedCorrect25: c.geoLocatedCorrect25,
      geoLocatedTotal: c.geoLocatedTotal,
      zeroFabCorrect: c.zeroFabCorrect,
      zeroFabTotal: c.zeroFabTotal
    }
  };
}

const totalC = createSplitCounters();
const devC = createSplitCounters();
const heldOutC = createSplitCounters();

const failures = [];
const byPillar = {};

for (const row of dataset) {
  const split = row.split === 'held_out_q4_2026' ? 'heldOut' : 'dev';
  const splitC = split === 'heldOut' ? heldOutC : devC;

  const cls = classifyTechPolicySignal(row.title, row.summary || '', row.sourceId || '');
  const geo = geocodeText(row.title, row.summary || '');

  const expected = Boolean(row.expectedRelevant);
  const predicted = Boolean(cls.isRelevant);

  if (row.expectedPillar && !byPillar[row.expectedPillar]) {
    byPillar[row.expectedPillar] = {
      total: 0,
      correct: 0,
      falseNegatives: 0,
      pillarMismatches: 0,
      sampleErrors: []
    };
  }

  if (expected && predicted) {
    totalC.tp++;
    splitC.tp++;
    if (row.expectedPillar) {
      totalC.pillarTotal++;
      splitC.pillarTotal++;
      byPillar[row.expectedPillar].total++;
      if (cls.domainPillar === row.expectedPillar) {
        totalC.pillarCorrect++;
        splitC.pillarCorrect++;
        byPillar[row.expectedPillar].correct++;
      } else {
        byPillar[row.expectedPillar].pillarMismatches++;
        byPillar[row.expectedPillar].sampleErrors.push(`re-routed to ${cls.domainPillar} (${row.id})`);
        failures.push({
          id: row.id,
          split,
          issue: 'pillar_mismatch',
          expected: row.expectedPillar,
          got: cls.domainPillar,
          title: row.title
        });
      }
    }
  } else if (!expected && predicted) {
    totalC.fp++;
    splitC.fp++;
    failures.push({
      id: row.id,
      split,
      issue: 'false_positive',
      pillar: cls.domainPillar,
      title: row.title
    });
  } else if (!expected && !predicted) {
    totalC.tn++;
    splitC.tn++;
  } else if (expected && !predicted) {
    totalC.fn++;
    splitC.fn++;
    if (row.expectedPillar) {
      byPillar[row.expectedPillar].total++;
      byPillar[row.expectedPillar].falseNegatives++;
      byPillar[row.expectedPillar].sampleErrors.push(`missed (${row.id}: ${cls.reason})`);
    }
    failures.push({
      id: row.id,
      split,
      issue: 'false_negative',
      expectedPillar: row.expectedPillar || null,
      reason: cls.reason,
      title: row.title
    });
  }

  if (expected) {
    if (row.expectedHasLocation === false) {
      totalC.zeroFabTotal++;
      splitC.zeroFabTotal++;
      if (!geo.hasExplicitLocation && geo.lat === null && geo.lon === null) {
        totalC.zeroFabCorrect++;
        splitC.zeroFabCorrect++;
      } else {
        failures.push({
          id: row.id,
          split,
          issue: 'location_fabricated',
          got: `${geo.location} (${geo.lat},${geo.lon})`,
          title: row.title
        });
      }
    } else if (typeof row.expectedLat === 'number' && typeof row.expectedLon === 'number') {
      totalC.geoLocatedTotal++;
      splitC.geoLocatedTotal++;
      if (geo.hasExplicitLocation && geo.lat !== null && geo.lon !== null) {
        const dist = haversineKm(row.expectedLat, row.expectedLon, geo.lat, geo.lon);
        if (dist <= 200) {
          totalC.geoLocatedCorrect200++;
          splitC.geoLocatedCorrect200++;
        } else {
          failures.push({
            id: row.id,
            split,
            issue: 'geo_distance_exceeded',
            distKm: Math.round(dist),
            got: geo.location,
            title: row.title
          });
        }
        if (dist <= 25) {
          totalC.geoLocatedCorrect25++;
          splitC.geoLocatedCorrect25++;
        }
      } else {
        failures.push({ id: row.id, split, issue: 'geo_missing', title: row.title });
      }
    }
  }
}

const totalSummary = summarizeCounters(totalC);
const devSummary = summarizeCounters(devC);
const heldOutSummary = summarizeCounters(heldOutC);

const perPillar = Object.fromEntries(
  Object.entries(byPillar).map(([k, v]) => [
    k,
    {
      total: v.total,
      correct: v.correct,
      falseNegatives: v.falseNegatives,
      pillarMismatches: v.pillarMismatches,
      accuracy: Number((v.total > 0 ? v.correct / v.total : 0).toFixed(4))
    }
  ])
);

const perPillarErrorNotes = Object.fromEntries(
  Object.entries(byPillar).map(([k, v]) => {
    if (v.falseNegatives === 0 && v.pillarMismatches === 0) {
      return [k, `All ${v.total}/${v.total} positives matched expected pillar with 0 false negatives and 0 pillar re-routes.`];
    }
    const parts = [];
    if (v.pillarMismatches > 0) parts.push(`${v.pillarMismatches} cross-pillar route(s)`);
    if (v.falseNegatives > 0) parts.push(`${v.falseNegatives} false negative exclusion(s)`);
    return [k, `${parts.join('; ')} — sample: ${v.sampleErrors.slice(0, 2).join('; ')}.`];
  })
);

const summary = {
  benchmarkVersion: '2.0.0',
  generatedAt: new Date().toISOString(),
  ...totalSummary,
  splitMetrics: {
    dev: devSummary,
    heldOut: heldOutSummary
  },
  perPillar,
  perPillarErrorNotes,
  failures: failures.slice(0, 25)
};

fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

/**
 * Sovereign Observatory — Single-Source Canonical Benchmark & Audit Metrics Manifest
 *
 * Uses static JSON imports so Next.js / Vercel serverless function tracing bundles
 * every benchmark artifact into /api/v1/metrics, /whitepaper, /methodology, and /ai-report.
 */

import ai1000 from '../benchmarks/sovdash-ai-eval-summary.json' with { type: 'json' };
import core23 from '../benchmarks/sovdash-ai-eval.json' with { type: 'json' };
import classifier from '../benchmarks/latest-results.json' with { type: 'json' };
import refCheck from '../benchmarks/reference-verification.json' with { type: 'json' };
import longitudinal from '../benchmarks/sovdash-ai-longitudinal.json' with { type: 'json' };

export function getCanonicalBenchmarkManifest() {
  const leadCheckedCount = ai1000?.leadCheckedCount ?? 0;
  const leadPassedCount = ai1000?.leadPassedCount ?? 0;
  const computedLeadRate =
    typeof ai1000?.leadRelevanceRate === 'number'
      ? ai1000.leadRelevanceRate
      : leadCheckedCount > 0
        ? Number(((leadPassedCount / leadCheckedCount) * 100).toFixed(2))
        : null;

  return {
    asOfDate: ai1000?.generatedAt
      ? String(ai1000.generatedAt).slice(0, 10)
      : '2026-12-09',
    sealedCorpusAudit: ai1000
      ? {
          totalTests: ai1000.totalTests ?? 0,
          passedCount: ai1000.passedCount ?? 0,
          passRate: ai1000.passRate ?? 0,
          passRateCI95: ai1000.passRateCI95 || null,
          factualTotal: ai1000.factualTotal ?? 0,
          factualPassed: ai1000.factualPassed ?? 0,
          factualPassRate: ai1000.factualPassRate ?? 0,
          trapTotal: ai1000.trapTotal ?? 0,
          trapPassed: ai1000.trapPassed ?? 0,
          abstentionAccuracy: ai1000.abstentionAccuracy ?? 0,
          abstentionCI95: ai1000.abstentionCI95 || null,
          citationCoverageAvg: ai1000.citationCoverageAvg ?? 0,
          groundingAvg: ai1000.groundingAvg ?? 0,
          leadRelevanceRate: computedLeadRate,
          leadCheckedCount,
          leadPassedCount,
          phantomCitationCount: ai1000.phantomCitationCount ?? 0,
          hallucinationRate: ai1000.hallucinationRate ?? 0,
          generatedAt: ai1000.generatedAt || null
        }
      : null,
    coreRegressionGate: core23
      ? {
          totalTests: core23.totalTests ?? 23,
          passedCount:
            core23.passedCount ??
            Math.round(((core23.passRate || 0) / 100) * (core23.totalTests || 23)),
          passRate: core23.passRate ?? 0,
          citationCoverageAvg: core23.citationCoverageAvg ?? 0,
          groundingAvg: core23.groundingAvg ?? 0,
          abstentionAccuracy: core23.abstentionAccuracy ?? 0,
          phantomCitationCount: core23.phantomCitationCount ?? 0,
          generatedAt: core23.generatedAt || null
        }
      : null,
    classifierBenchmark: classifier
      ? {
          totalItems: classifier.totalItems ?? 0,
          devItems: classifier.splitMetrics?.dev?.totalItems ?? classifier.totalItems ?? 0,
          heldOutItems: classifier.splitMetrics?.heldOut?.totalItems ?? 0,
          precision: classifier.metrics?.precision ?? 0,
          recall: classifier.metrics?.recall ?? 0,
          f1: classifier.metrics?.f1 ?? 0,
          trueNegativeRate: classifier.metrics?.trueNegativeRate ?? 0,
          geocodingAccuracy200km: classifier.metrics?.geocodingAccuracy ?? 0,
          geocodingAccuracy25km: classifier.metrics?.geocodingAccuracy25km ?? null,
          zeroFabricationRate: classifier.metrics?.zeroFabricationRate ?? 0,
          splitMetrics: classifier.splitMetrics || null,
          confusionMatrix: classifier.confusionMatrix || null,
          perPillar: classifier.perPillar || null,
          perPillarErrorNotes: classifier.perPillarErrorNotes || null,
          generatedAt: classifier.generatedAt || null
        }
      : null,
    referencesVerification: refCheck
      ? {
          totalReferences: refCheck.totalReferences ?? 0,
          checkedAcademicIds: refCheck.checkedAcademicIds ?? 0,
          passedIds: refCheck.passedIds ?? 0,
          failedIds: refCheck.failedIds ?? 0,
          allAcademicIdsVerified: Boolean(refCheck.allAcademicIdsVerified),
          verifiedAt: refCheck.verifiedAt || null
        }
      : null,
    longitudinal: longitudinal
      ? {
          cumulativeAuditedCases: longitudinal.cumulativeAuditedCases ?? 0,
          targetScale: longitudinal.targetScale ?? 100000
        }
      : null
  };
}

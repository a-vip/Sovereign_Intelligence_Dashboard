import { NextResponse } from 'next/server';
import { verifyAdmin } from '@/lib/adminAuth';
import LIVE_SIGNALS_SNAPSHOT from '@/data/liveSignalsSnapshot.json';
import AI_REGULATIONS_SNAPSHOT from '@/data/aiRegulationsSnapshot.json';
import AI_CASELAW_SNAPSHOT from '@/data/aiCaseLawLandmarks.json';
import VIP_LOCATIONS from '@/data/vipLocations.json';
import TECH_OLIGARCHS from '@/data/techOligarchsLocations.json';
import ICC_WARRANTS from '@/data/iccWarrantsSnapshot.json';
import {
  DEFAULT_AI_CONFIG,
  OPEN_SOURCE_MODEL_PRESETS,
  getAdminAiAnalytics,
  getAdminAiLogs,
  getAiConfig,
  getEvalRuns,
  getKnowledgeChunkStats,
  saveAiConfig,
  updateAdminMessageNotes
} from '@/lib/sovdashAiDb';
import { getProviderKeyStatus } from '@/lib/sovdashAiEngine';
import { syncKnowledgeIndex } from '@/lib/sovdashRag';
import { executeHallucinationEvalSuite } from '@/lib/sovdashEvalSuite';

export const dynamic = 'force-dynamic';

function buildSnapshotCorpusStats() {
  const signals = Array.isArray(LIVE_SIGNALS_SNAPSHOT?.events) ? LIVE_SIGNALS_SNAPSHOT.events.length : 0;
  const regulations = Array.isArray(AI_REGULATIONS_SNAPSHOT) ? AI_REGULATIONS_SNAPSHOT.length : 0;
  const cases = Array.isArray(AI_CASELAW_SNAPSHOT?.cases) ? AI_CASELAW_SNAPSHOT.cases.length : 0;
  const vips = Array.isArray(VIP_LOCATIONS?.items) ? VIP_LOCATIONS.items.length : 0;
  const oligarchs = Array.isArray(TECH_OLIGARCHS?.items) ? TECH_OLIGARCHS.items.length : 0;
  const icc = Array.isArray(ICC_WARRANTS?.warrants) ? ICC_WARRANTS.warrants.length : 0;
  return {
    total: signals + regulations + cases + vips + oligarchs + icc,
    byType: {
      sigint_event: signals,
      ai_regulation: regulations,
      ai_case_law: cases,
      people_intel: vips + oligarchs + icc
    },
    hasPgVector: false,
    lastSyncedAt: LIVE_SIGNALS_SNAPSHOT?.updatedAt || new Date().toISOString()
  };
}

export async function GET(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const page = Number(searchParams.get('page') || 1);
  const limit = Number(searchParams.get('limit') || 25);
  const search = searchParams.get('search') || '';
  const grade = searchParams.get('grade') || 'all';

  let dbFailed = false;
  const markFail = (fallback) => () => {
    dbFailed = true;
    return fallback;
  };

  const [analytics, logsData, config, indexStats, evalRuns] = await Promise.all([
    getAdminAiAnalytics().catch(markFail({
      totalTurns: 0,
      uniqueUsers: 0,
      avgLatencyMs: 0,
      passRate: 100,
      reviewCount: 0,
      flaggedCount: 0,
      thumbsUp: 0,
      thumbsDown: 0,
      avgCitationCoverage: 100,
      modelBreakdown: []
    })),
    getAdminAiLogs({ page, limit, search, grade }).catch(markFail({ logs: [], total: 0 })),
    getAiConfig().catch(markFail({ ...DEFAULT_AI_CONFIG })),
    getKnowledgeChunkStats().catch(markFail(null)),
    getEvalRuns(8).catch(markFail([]))
  ]);

  const resolvedIndexStats = indexStats && indexStats.total > 0 ? indexStats : buildSnapshotCorpusStats();

  return NextResponse.json({
    success: true,
    postgresConnected: !dbFailed,
    readOnlySnapshot: dbFailed,
    notice: dbFailed
      ? 'Database quota reached; showing live model config, API key readiness & bundled corpus metrics.'
      : null,
    analytics,
    logs: logsData?.logs || [],
    totalLogs: logsData?.total || 0,
    config: config || { ...DEFAULT_AI_CONFIG },
    presets: OPEN_SOURCE_MODEL_PRESETS,
    keyStatus: getProviderKeyStatus(),
    indexStats: resolvedIndexStats,
    evalRuns: evalRuns || []
  });
}

export async function PATCH(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => ({}));
    if (body.action === 'update_note') {
      const res = await updateAdminMessageNotes(body.messageId, body.adminNotes);
      return NextResponse.json({ success: true, ...res });
    }

    const updatedConfig = await saveAiConfig(body.config || body, auth.user.email || 'admin');
    return NextResponse.json({ success: true, config: updatedConfig });
  } catch (error) {
    console.error('[/api/admin/ai PATCH] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await verifyAdmin(request);
  if (auth.error) return auth.error;

  try {
    const body = await request.json().catch(() => ({}));
    if (body.action === 'reindex') {
      const syncResult = await syncKnowledgeIndex({ force: true });
      return NextResponse.json({ success: true, action: 'reindex', result: syncResult });
    }

    if (body.action === 'run_eval') {
      const evalSummary = await executeHallucinationEvalSuite({
        triggeredBy: auth.user.email || 'admin-cms',
        persist: true
      });
      return NextResponse.json({ success: true, action: 'run_eval', evalSummary });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('[/api/admin/ai POST] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

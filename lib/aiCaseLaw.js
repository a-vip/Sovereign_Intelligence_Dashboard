import LANDMARK_DATA from '../data/aiCaseLawLandmarks.json' with { type: 'json' };

export const CASE_LAW_ENGINE_REPO = 'https://github.com/a-vip/sovdash-caselaw-engine';
export const CASE_LAW_FEED_URL =
  process.env.CASELAW_FEED_URL ||
  'https://raw.githubusercontent.com/a-vip/sovdash-caselaw-engine/main/dist/ai-cases.json';

export const CASE_LAW_DOMAINS = [
  'All',
  'AI Copyright & Training Data',
  'Algorithmic Fairness & Rights',
  'Surveillance & Biometrics',
  'Liability, Safety & Agency',
  'Platform & Speech Algorithms',
  'Data Protection & Cross-Border',
  'Constitutional & Public AI'
];

export const CASE_LAW_REGIONS = [
  'All',
  'Global South',
  'North America',
  'Europe & UK',
  'Asia-Pacific',
  'Africa & MENA',
  'Latin America',
  'International / Multilateral'
];

export const COURT_TIERS = [
  'All',
  'Apex / Constitutional',
  'High Court / Appellate',
  'Trial / Regulatory / Tribunal'
];

export const AI_CASE_LAW = Array.isArray(LANDMARK_DATA?.cases) ? LANDMARK_DATA.cases : [];

const LIVE_TTL_MS = 6 * 60 * 60 * 1000;
let _liveCache = null;

export async function getLiveAiCaseLaw(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && _liveCache && now - _liveCache.fetchedAt < LIVE_TTL_MS) {
    return _liveCache.data;
  }

  let remoteCases = null;
  let discoveredCandidates = [];
  let generatedAt = null;
  let remoteSynced = false;

  try {
    const res = await fetch(CASE_LAW_FEED_URL, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 3600 }
    });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.cases) && json.cases.length > 0) {
        // Merge by id favoring freshly synced feed records while preserving bundled landmarks
        const byId = new Map();
        for (const item of AI_CASE_LAW) {
          byId.set(item.id, item);
        }
        for (const item of json.cases) {
          if (item && item.id) byId.set(item.id, item);
        }
        remoteCases = Array.from(byId.values());
        discoveredCandidates = Array.isArray(json.discoveredCandidates) ? json.discoveredCandidates : [];
        generatedAt = json.generatedAt || new Date().toISOString();
        remoteSynced = true;
      }
    }
  } catch {
    // Fall back gracefully to bundled curated landmarks
  }

  const cases = remoteCases || AI_CASE_LAW;
  const data = {
    cases,
    discoveredCandidates,
    discoveredCandidateCount: discoveredCandidates.length,
    apexCount: cases.filter((c) => c.courtTier === 'Apex / Constitutional').length,
    globalSouthCount: cases.filter((c) => Boolean(c.globalSouth)).length,
    engineRepo: CASE_LAW_ENGINE_REPO,
    feedUrl: CASE_LAW_FEED_URL,
    remoteSynced,
    lastSyncedAt: generatedAt || new Date().toISOString()
  };

  _liveCache = { fetchedAt: now, data };
  return data;
}

export function filterAiCaseLaw(
  { domain = 'All', region = 'All', status = 'All', tier = 'All', globalSouthOnly = false, q = '' } = {},
  sourceCases = AI_CASE_LAW
) {
  const needle = String(q || '').trim().toLowerCase();
  const domainFilter = String(domain || 'All');
  const regionFilter = String(region || 'All');
  const statusFilter = String(status || 'All');
  const tierFilter = String(tier || 'All');

  return (Array.isArray(sourceCases) ? sourceCases : AI_CASE_LAW)
    .filter((c) => {
      if (domainFilter !== 'All' && c.domain !== domainFilter) return false;
      if (regionFilter === 'Global South') {
        if (!c.globalSouth) return false;
      } else if (regionFilter !== 'All' && c.region !== regionFilter) {
        return false;
      }
      if (globalSouthOnly && !c.globalSouth) return false;
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (tierFilter !== 'All' && c.courtTier !== tierFilter) return false;

      if (needle) {
        const hay = [
          c.caseName,
          c.court,
          c.courtTier,
          c.jurisdiction,
          c.region,
          c.citation,
          c.bluebookCitation,
          c.domain,
          c.holding,
          c.practitionerTakeaway,
          ...(Array.isArray(c.legalPrinciples) ? c.legalPrinciples : []),
          ...(Array.isArray(c.statutesConstrued) ? c.statutesConstrued : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const scoreDiff = (Number(b.authorityScore) || 0) - (Number(a.authorityScore) || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return String(b.decisionDate || '').localeCompare(String(a.decisionDate || ''));
    });
}

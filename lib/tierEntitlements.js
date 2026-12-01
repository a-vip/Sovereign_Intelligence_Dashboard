// Canonical 4-Tier (3 Self-Serve + 1 Standalone Enterprise Custom) Entitlements & Quota Engine

export const TIER_ORDER = ['explorer', 'pro', 'team', 'enterprise'];

export const TIER_SPECS = {
  explorer: {
    id: 'explorer',
    canonicalId: 'explorer',
    label: 'Explorer',
    shortLabel: 'EXPLORER',
    badgeColor: '#94a3b8',
    monthlyPriceUsd: 0,
    annualMonthlyPriceUsd: 0,
    annualTotalUsd: 0,
    seatsIncluded: 1,
    extraSeatMonthlyUsd: 0,
    extraSeatAnnualUsd: 0,
    aiQueriesPerMonth: 10,
    maxWatchlists: 0,
    maxBookmarks: 25,
    bookmarkFoldersEnabled: false,
    webhooksEnabled: false,
    scheduledDigestsEnabled: false,
    geofencesEnabled: false,
    apiRequestsPerMonth: 0,
    apiMaxRecords: 15,
    mcpEnabled: false,
    maxPrivateDocs: 0,
    maxSignalWindow: '21d',
    maxSignalDays: 21,
    legalDiffHistory: false,
    commercialExport: false,
    auditPackExport: false,
    manualExports: false,
    sharedWorkspace: false,
    licenseScope: 'Personal exploration',
    upgradeUrl: 'https://sovdash.com/pricing.html'
  },
  pro: {
    id: 'pro',
    canonicalId: 'pro_analyst',
    label: 'Pro Analyst',
    shortLabel: 'PRO SOLO',
    badgeColor: '#00f0ff',
    monthlyPriceUsd: 29,
    annualMonthlyPriceUsd: 23,
    annualTotalUsd: 276,
    seatsIncluded: 1,
    extraSeatMonthlyUsd: 0,
    extraSeatAnnualUsd: 0,
    aiQueriesPerMonth: 250,
    maxWatchlists: 5,
    maxBookmarks: 500,
    bookmarkFoldersEnabled: true,
    webhooksEnabled: false,
    scheduledDigestsEnabled: false,
    geofencesEnabled: false,
    apiRequestsPerMonth: 0,
    apiMaxRecords: 15,
    mcpEnabled: false,
    maxPrivateDocs: 0,
    maxSignalWindow: '90d',
    maxSignalDays: 90,
    legalDiffHistory: false,
    commercialExport: false,
    auditPackExport: false,
    manualExports: true,
    sharedWorkspace: false,
    licenseScope: 'Individual & internal research',
    upgradeUrl: 'https://sovdash.com/pricing.html#team'
  },
  team: {
    id: 'team',
    canonicalId: 'team_api',
    label: 'Team & API',
    shortLabel: 'TEAM & API',
    badgeColor: '#34d399',
    monthlyPriceUsd: 129,
    annualMonthlyPriceUsd: 103,
    annualTotalUsd: 1236,
    seatsIncluded: 5,
    extraSeatMonthlyUsd: 25,
    extraSeatAnnualUsd: 240,
    aiQueriesPerMonth: 2000,
    maxWatchlists: 30,
    maxBookmarks: 5000,
    bookmarkFoldersEnabled: true,
    webhooksEnabled: true,
    scheduledDigestsEnabled: true,
    geofencesEnabled: true,
    apiRequestsPerMonth: 25000,
    apiMaxRecords: 250,
    mcpEnabled: true,
    maxPrivateDocs: 25,
    maxSignalWindow: 'all',
    maxSignalDays: 3650,
    legalDiffHistory: true,
    commercialExport: true,
    auditPackExport: true,
    manualExports: true,
    sharedWorkspace: true,
    licenseScope: 'Commercial & client-reporting license',
    upgradeUrl: 'https://sovdash.com/enterprise.html'
  },
  enterprise: {
    id: 'enterprise',
    canonicalId: 'enterprise',
    label: 'Enterprise Custom',
    shortLabel: 'ENTERPRISE',
    badgeColor: '#c084fc',
    monthlyPriceUsd: null,
    annualMonthlyPriceUsd: null,
    annualTotalUsd: null,
    seatsIncluded: 9999,
    extraSeatMonthlyUsd: 0,
    extraSeatAnnualUsd: 0,
    aiQueriesPerMonth: 1000000,
    maxWatchlists: 500,
    maxBookmarks: 100000,
    bookmarkFoldersEnabled: true,
    webhooksEnabled: true,
    scheduledDigestsEnabled: true,
    geofencesEnabled: true,
    apiRequestsPerMonth: 10000000,
    apiMaxRecords: 500,
    mcpEnabled: true,
    maxPrivateDocs: 500,
    maxSignalWindow: 'all',
    maxSignalDays: 3650,
    legalDiffHistory: true,
    commercialExport: true,
    auditPackExport: true,
    manualExports: true,
    sharedWorkspace: true,
    licenseScope: 'Dedicated VPC / On-Premise & Org-Wide Commercial',
    upgradeUrl: 'https://sovdash.com/enterprise.html'
  }
};

export function normalizeTier(rawTier, role = '') {
  if (String(role || '').toLowerCase() === 'admin') return 'enterprise';
  const clean = String(rawTier || '').trim().toLowerCase();
  if (!clean || clean === 'free' || clean === 'explorer' || clean === 'guest') return 'explorer';
  if (clean.includes('ent') || clean === 'custom' || clean === 'institutional' || clean === 'admin') return 'enterprise';
  if (clean.includes('team') || clean.includes('api') || clean === 'business' || clean === 'org') return 'team';
  if (clean.includes('pro') || clean === 'monthly' || clean === 'yearly' || clean === 'analyst') return 'pro';
  return 'explorer';
}

export function getTierSpec(tierId, role = '') {
  const norm = normalizeTier(tierId, role);
  return TIER_SPECS[norm] || TIER_SPECS.explorer;
}

export function tierRank(tierId, role = '') {
  const norm = normalizeTier(tierId, role);
  return TIER_ORDER.indexOf(norm);
}

export function isTierAtLeast(tierId, minimumTierId, role = '') {
  return tierRank(tierId, role) >= tierRank(minimumTierId);
}

export function getCurrentMonthKey(date = new Date()) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getNextMonthResetIso(date = new Date()) {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1, 0, 0, 0));
  return next.toISOString();
}

export function calculateCheckoutPriceCents({ tier = 'pro', period = 'monthly', extraSeats = 0 } = {}) {
  const normTier = normalizeTier(tier);
  const isYearly = String(period || '').toLowerCase() === 'yearly' || String(period || '').toLowerCase() === 'annual';
  const cleanExtra = Math.min(Math.max(parseInt(extraSeats, 10) || 0, 0), 50);

  if (normTier === 'team') {
    const baseCents = isYearly ? 123600 : 12900; // $1,236/yr ($103/mo) or $129/mo
    const seatUnitCents = isYearly ? 24000 : 2500; // $20/mo ($240/yr) or $25/mo per extra seat
    return {
      tier: 'team',
      period: isYearly ? 'yearly' : 'monthly',
      baseSeats: 5,
      extraSeats: cleanExtra,
      totalSeats: 5 + cleanExtra,
      baseCents,
      seatAddonCents: cleanExtra * seatUnitCents,
      totalCents: baseCents + cleanExtra * seatUnitCents
    };
  }

  const baseCents = isYearly ? 27600 : 2900; // $276/yr ($23/mo) or $29/mo
  return {
    tier: 'pro',
    period: isYearly ? 'yearly' : 'monthly',
    baseSeats: 1,
    extraSeats: 0,
    totalSeats: 1,
    baseCents,
    seatAddonCents: 0,
    totalCents: baseCents
  };
}

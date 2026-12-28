import { sql } from '@vercel/postgres';
import fs from 'fs';
import path from 'path';

const LOCAL_FILE = path.resolve('social-sources-local.json');

export const DEFAULT_X_OSINT_SOURCES = [
  { handle: 'NOELreports', label: 'NOELREPORTS', categoryHint: 'Conflict', blueskyHandle: 'noelreports.com', telegramChannel: '', notes: 'Eastern Europe / Conflict geolocation & battlefield updates' },
  { handle: 'UNOCHA', label: 'UN OCHA', categoryHint: 'Humanitarian', blueskyHandle: 'unocha.org', telegramChannel: '', notes: 'United Nations Office for the Coordination of Humanitarian Affairs' },
  { handle: 'AP', label: 'Associated Press', categoryHint: 'Political', blueskyHandle: 'apnews.com', telegramChannel: '', notes: 'Associated Press global breaking wire' },
  { handle: 'Reuters', label: 'Reuters', categoryHint: 'Political', blueskyHandle: 'reuters.com', telegramChannel: '', notes: 'Reuters international breaking news & policy wire' },
  { handle: 'Worldsource24', label: 'WorldSource 24', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: '24/7 geopolitical & conflict alert desk' },
  { handle: 'sentdefender', label: 'OSINTdefender', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Open-source defense, airspace & conflict monitor' },
  { handle: 'KyivIndependent', label: 'The Kyiv Independent', categoryHint: 'Conflict', blueskyHandle: 'kyivindependent.com', telegramChannel: 'KyivIndependent_official', notes: 'Ukraine frontline, diplomacy & infrastructure reporting' },
  { handle: 'Osinttechnical', label: 'OSINTtechnical', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Technical open-source imagery & military verification' },
  { handle: 'IAFsite', label: 'Israeli Air Force', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Official Israeli Air Force operational statements' },
  { handle: 'FaytuksNetwork', label: 'Faytuks Network', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: 'Faytuks', notes: 'Rapid multi-theater conflict & crisis aggregator' },
  { handle: 'WarMonitor3', label: 'War Monitor', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Conflict flashpoint tracking & satellite/flight alerts' },
  { handle: 'MenchOsint', label: 'MenchOsint', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Conflict & defense OSINT monitoring' },
  { handle: 'UK_MTO', label: 'UKMTO', categoryHint: 'Economic', blueskyHandle: '', telegramChannel: '', notes: 'UK Maritime Trade Operations — Red Sea / Gulf incident advisories' },
  { handle: 'officialrnintel', label: 'RN Intel', categoryHint: 'Surveillance', blueskyHandle: '', telegramChannel: '', notes: 'Defense & strategic intelligence OSINT desk' },
  { handle: 'AJENews', label: 'Al Jazeera Breaking', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Al Jazeera English urgent news alerts' },
  { handle: 'MoNDefense', label: 'Taiwan Ministry of National Defense', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Official Taiwan strait ADIZ / PLA sortie & maritime reports' },
  { handle: 'AMK_Mapping_', label: 'AMK Mapping', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Geolocated frontline & tactical mapping updates' },
  { handle: 'Conflict_Radar', label: 'Conflict Radar', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Global conflict & defense incident stream' },
  { handle: 'CITeam_en', label: 'Conflict Intelligence Team', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Independent conflict investigation & imagery verification' },
  { handle: 'gulf_news', label: 'Gulf News', categoryHint: 'Economic', blueskyHandle: '', telegramChannel: '', notes: 'Persian Gulf, energy & regional policy dispatches' },
  { handle: 'Archer83Able', label: 'Archer83Able', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Eastern European air & military hardware tracking' },
  { handle: 'BeamTracker_', label: 'BeamTracker', categoryHint: 'Surveillance', blueskyHandle: '', telegramChannel: '', notes: 'ADS-B, ISR & aerospace telemetry watcher' },
  { handle: 'Breaking911', label: 'Breaking911', categoryHint: 'Disaster', blueskyHandle: '', telegramChannel: '', notes: 'US & international emergency/breaking incidents' },
  { handle: 'IranObserver0', label: 'Iran Observer', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Iran & Middle East geopolitical monitoring' },
  { handle: 'WarshipCam', label: 'WarshipCam', categoryHint: 'Conflict', blueskyHandle: 'warshipcam.bsky.social', telegramChannel: '', notes: 'Naval warship movements, carrier strike groups & maritime OSINT' },
  { handle: 'sudanwarmonitor', label: 'Sudan War Monitor', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Sudan conflict frontlines, RSF/SAF operations & humanitarian reporting' },
  { handle: 'EndGameWW3', label: 'EndGameWW3', categoryHint: 'Conflict', blueskyHandle: '', telegramChannel: '', notes: 'Global flashpoints, defense alerts & breaking conflict wire' },
  { handle: 'Bellingcat', label: 'Bellingcat', categoryHint: 'Conflict', blueskyHandle: 'bellingcat.com', telegramChannel: '', notes: 'Open-source investigative journalism & conflict verification' },
  { handle: 'EpochAIResearch', label: 'Epoch AI', categoryHint: 'Economic', blueskyHandle: 'epochai.bsky.social', telegramChannel: '', notes: 'Frontier AI compute clusters, FLOP scaling & training hardware research' },
  { handle: 'csetgeorgetown', label: 'Georgetown CSET', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Center for Security and Emerging Technology — AI security & export controls' },
  { handle: 'FutureOfLife', label: 'Future of Life Institute', categoryHint: 'Political', blueskyHandle: 'futureoflife.org', telegramChannel: '', notes: 'Frontier AI governance, AI Safety Index & lethal autonomous weapons policy' },
  { handle: 'OECD_AI', label: 'OECD.AI', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'OECD AI Policy Observatory & intergovernmental governance principles' },
  { handle: 'AISI_UK', label: 'UK AI Security Institute', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'UK AI Security Institute frontier evaluations & international testing updates' },
  { handle: 'AnthropicAI', label: 'Anthropic', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Frontier model cards, RSP updates & interpretability/safety disclosures' },
  { handle: 'OpenAI', label: 'OpenAI', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Frontier releases, Preparedness Framework & public policy dispatches' },
  { handle: 'GoogleDeepMind', label: 'Google DeepMind', categoryHint: 'Political', blueskyHandle: '', telegramChannel: '', notes: 'Frontier AI safety framework, red-teaming & research dispatches' },
  { handle: 'SemiAnalysis_', label: 'SemiAnalysis', categoryHint: 'Economic', blueskyHandle: '', telegramChannel: '', notes: 'Semiconductor supply chain, EUV lithography, HBM & GW data center intelligence' },
  { handle: 'EFF', label: 'EFF', categoryHint: 'Surveillance', blueskyHandle: 'eff.org', telegramChannel: '', notes: 'Electronic Frontier Foundation — biometric surveillance, spyware & digital rights' },
  { handle: 'citizenlab', label: 'Citizen Lab', categoryHint: 'Surveillance', blueskyHandle: 'citizenlab.ca', telegramChannel: '', notes: 'University of Toronto Munk School — commercial spyware, censorship & cyber forensics' },
  { handle: 'accessnow', label: 'Access Now', categoryHint: 'Humanitarian', blueskyHandle: 'accessnow.org', telegramChannel: '', notes: 'Global internet shutdowns, digital rights & KeepItOn coalition alerts' },
  { handle: 'CISAgov', label: 'CISA', categoryHint: 'Surveillance', blueskyHandle: '', telegramChannel: '', notes: 'US Cybersecurity and Infrastructure Security Agency KEV & critical infrastructure alerts' }
];

let tableReady = false;

export async function ensureSocialSourcesTable() {
  if (!process.env.POSTGRES_URL) return false;
  if (tableReady) return true;
  await sql`
    CREATE TABLE IF NOT EXISTS social_osint_sources (
      id SERIAL PRIMARY KEY,
      handle TEXT UNIQUE NOT NULL,
      label TEXT,
      enabled BOOLEAN DEFAULT TRUE,
      category_hint TEXT DEFAULT 'Conflict',
      bluesky_handle TEXT DEFAULT '',
      telegram_channel TEXT DEFAULT '',
      custom_rss_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      last_synced_at TIMESTAMPTZ,
      last_post_count INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  for (const src of DEFAULT_X_OSINT_SOURCES) {
    await sql`
      INSERT INTO social_osint_sources (handle, label, enabled, category_hint, bluesky_handle, telegram_channel, notes)
      VALUES (${src.handle}, ${src.label}, TRUE, ${src.categoryHint}, ${src.blueskyHandle || ''}, ${src.telegramChannel || ''}, ${src.notes || ''})
      ON CONFLICT (handle) DO NOTHING;
    `;
  }
  tableReady = true;
  return true;
}

function readLocal() {
  let baseList = null;
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) baseList = parsed;
    }
  } catch {}

  if (baseList) {
    const existingHandles = new Set(baseList.map((s) => String(s.handle || '').toLowerCase()));
    let nextId = baseList.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0) + 1;
    let changed = false;
    for (const def of DEFAULT_X_OSINT_SOURCES) {
      if (!existingHandles.has(def.handle.toLowerCase())) {
        baseList.push({
          id: nextId++,
          handle: def.handle,
          label: def.label,
          enabled: true,
          category_hint: def.categoryHint,
          bluesky_handle: def.blueskyHandle || '',
          telegram_channel: def.telegramChannel || '',
          custom_rss_url: '',
          notes: def.notes || '',
          last_synced_at: null,
          last_post_count: 0
        });
        changed = true;
      }
    }
    if (changed) writeLocal(baseList);
    return baseList;
  }

  return DEFAULT_X_OSINT_SOURCES.map((s, idx) => ({
    id: idx + 1,
    handle: s.handle,
    label: s.label,
    enabled: true,
    category_hint: s.categoryHint,
    bluesky_handle: s.blueskyHandle || '',
    telegram_channel: s.telegramChannel || '',
    custom_rss_url: '',
    notes: s.notes || '',
    last_synced_at: null,
    last_post_count: 0
  }));
}

function writeLocal(list) {
  try {
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(list, null, 2), 'utf8');
  } catch {}
}

export async function listSocialSources() {
  if (!process.env.POSTGRES_URL) {
    return readLocal();
  }
  try {
    await ensureSocialSourcesTable();
    const { rows } = await sql`
      SELECT id, handle, label, enabled, category_hint, bluesky_handle, telegram_channel, custom_rss_url, notes, last_synced_at, last_post_count, created_at, updated_at
      FROM social_osint_sources
      ORDER BY enabled DESC, id ASC;
    `;
    return Array.isArray(rows) && rows.length > 0 ? rows : readLocal();
  } catch (err) {
    console.warn('[socialSourcesDb] Postgres read failed, returning built-in catalog:', err?.message || err);
    return readLocal();
  }
}

export async function createSocialSource(payload = {}) {
  const cleanHandle = String(payload.handle || '').trim().replace(/^@/, '');
  if (!cleanHandle || !/^[A-Za-z0-9_]{1,40}$/.test(cleanHandle)) {
    throw new Error('Valid Twitter/X handle required (letters, numbers, underscore only)');
  }
  const label = String(payload.label || `@${cleanHandle}`).trim();
  const enabled = payload.enabled !== false;
  const categoryHint = String(payload.category_hint || payload.categoryHint || 'Conflict').trim();
  const blueskyHandle = String(payload.bluesky_handle || payload.blueskyHandle || '').trim().replace(/^@/, '');
  const telegramChannel = String(payload.telegram_channel || payload.telegramChannel || '').trim().replace(/^@/, '');
  const customRssUrl = String(payload.custom_rss_url || payload.customRssUrl || '').trim();
  const notes = String(payload.notes || '').trim();

  if (!process.env.POSTGRES_URL) {
    const list = readLocal();
    const existing = list.find((s) => s.handle.toLowerCase() === cleanHandle.toLowerCase());
    if (existing) throw new Error(`Handle @${cleanHandle} already exists`);
    const created = {
      id: (list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0)) + 1,
      handle: cleanHandle,
      label,
      enabled,
      category_hint: categoryHint,
      bluesky_handle: blueskyHandle,
      telegram_channel: telegramChannel,
      custom_rss_url: customRssUrl,
      notes,
      last_synced_at: null,
      last_post_count: 0
    };
    list.push(created);
    writeLocal(list);
    return created;
  }

  await ensureSocialSourcesTable();
  const { rows } = await sql`
    INSERT INTO social_osint_sources (handle, label, enabled, category_hint, bluesky_handle, telegram_channel, custom_rss_url, notes)
    VALUES (${cleanHandle}, ${label}, ${enabled}, ${categoryHint}, ${blueskyHandle}, ${telegramChannel}, ${customRssUrl}, ${notes})
    ON CONFLICT (handle) DO UPDATE SET
      label = EXCLUDED.label,
      enabled = EXCLUDED.enabled,
      category_hint = EXCLUDED.category_hint,
      bluesky_handle = EXCLUDED.bluesky_handle,
      telegram_channel = EXCLUDED.telegram_channel,
      custom_rss_url = EXCLUDED.custom_rss_url,
      notes = EXCLUDED.notes,
      updated_at = NOW()
    RETURNING *;
  `;
  return rows[0];
}

export async function updateSocialSource(id, patch = {}) {
  const numId = Number(id);
  if (!numId) throw new Error('Source id is required');

  if (!process.env.POSTGRES_URL) {
    const list = readLocal();
    const idx = list.findIndex((s) => Number(s.id) === numId);
    if (idx === -1) throw new Error('Source not found');
    list[idx] = {
      ...list[idx],
      ...(patch.handle !== undefined ? { handle: String(patch.handle).trim().replace(/^@/, '') } : {}),
      ...(patch.label !== undefined ? { label: String(patch.label).trim() } : {}),
      ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {}),
      ...(patch.category_hint !== undefined ? { category_hint: String(patch.category_hint).trim() } : {}),
      ...(patch.bluesky_handle !== undefined ? { bluesky_handle: String(patch.bluesky_handle).trim().replace(/^@/, '') } : {}),
      ...(patch.telegram_channel !== undefined ? { telegram_channel: String(patch.telegram_channel).trim().replace(/^@/, '') } : {}),
      ...(patch.custom_rss_url !== undefined ? { custom_rss_url: String(patch.custom_rss_url).trim() } : {}),
      ...(patch.notes !== undefined ? { notes: String(patch.notes).trim() } : {})
    };
    writeLocal(list);
    return list[idx];
  }

  await ensureSocialSourcesTable();
  const { rows: existingRows } = await sql`SELECT * FROM social_osint_sources WHERE id = ${numId} LIMIT 1;`;
  const cur = existingRows[0];
  if (!cur) throw new Error('Source not found');

  const nextHandle = patch.handle !== undefined ? String(patch.handle).trim().replace(/^@/, '') : cur.handle;
  const nextLabel = patch.label !== undefined ? String(patch.label).trim() : cur.label;
  const nextEnabled = patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled;
  const nextCat = patch.category_hint !== undefined ? String(patch.category_hint).trim() : cur.category_hint;
  const nextBsky = patch.bluesky_handle !== undefined ? String(patch.bluesky_handle).trim().replace(/^@/, '') : cur.bluesky_handle;
  const nextTg = patch.telegram_channel !== undefined ? String(patch.telegram_channel).trim().replace(/^@/, '') : cur.telegram_channel;
  const nextRss = patch.custom_rss_url !== undefined ? String(patch.custom_rss_url).trim() : cur.custom_rss_url;
  const nextNotes = patch.notes !== undefined ? String(patch.notes).trim() : cur.notes;

  const { rows } = await sql`
    UPDATE social_osint_sources
    SET handle = ${nextHandle},
        label = ${nextLabel},
        enabled = ${nextEnabled},
        category_hint = ${nextCat},
        bluesky_handle = ${nextBsky},
        telegram_channel = ${nextTg},
        custom_rss_url = ${nextRss},
        notes = ${nextNotes},
        updated_at = NOW()
    WHERE id = ${numId}
    RETURNING *;
  `;
  return rows[0];
}

export async function deleteSocialSource(id) {
  const numId = Number(id);
  if (!numId) throw new Error('Source id is required');
  if (!process.env.POSTGRES_URL) {
    const list = readLocal().filter((s) => Number(s.id) !== numId);
    writeLocal(list);
    return { deleted: true };
  }
  await ensureSocialSourcesTable();
  await sql`DELETE FROM social_osint_sources WHERE id = ${numId};`;
  return { deleted: true };
}

export async function markSocialSourceSynced(handle, postCount = 0) {
  if (!process.env.POSTGRES_URL) return;
  try {
    await ensureSocialSourcesTable();
    await sql`
      UPDATE social_osint_sources
      SET last_synced_at = NOW(),
          last_post_count = ${Number(postCount) || 0},
          updated_at = NOW()
      WHERE handle = ${handle};
    `;
  } catch {}
}

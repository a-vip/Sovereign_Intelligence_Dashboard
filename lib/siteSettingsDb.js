import { sql } from '@vercel/postgres';
import fs from 'fs';
import path from 'path';

const LOCAL_FILE = path.resolve('site-settings-local.json');

export const DEFAULT_SITE_SETTINGS = {
  ga4MeasurementId: '',
  gtmContainerId: '',
  gscVerificationToken: '',
  cloudflareBeaconToken: '',
  plausibleDomain: '',
  telegramChannelUrl: '',
  telegramAutoBroadcast: true,
  telegramRepoUrl: 'https://github.com/a-vip/sovdash-telegram-broadcaster'
};

let ready = false;

async function ensureTable() {
  if (!process.env.POSTGRES_URL) return false;
  if (ready) return true;
  await sql`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  ready = true;
  return true;
}

export async function getSiteSettings() {
  if (!process.env.POSTGRES_URL) {
    try {
      if (fs.existsSync(LOCAL_FILE)) {
        const j = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
        return { ...DEFAULT_SITE_SETTINGS, ...j };
      }
    } catch {}
    return { ...DEFAULT_SITE_SETTINGS };
  }
  await ensureTable();
  const { rows } = await sql`SELECT value FROM site_settings WHERE key = 'analytics_config' LIMIT 1;`;
  const val = rows[0]?.value || {};
  return { ...DEFAULT_SITE_SETTINGS, ...val };
}

export async function saveSiteSettings(patch = {}) {
  const cur = await getSiteSettings();
  const next = {
    ...cur,
    ga4MeasurementId: String(patch.ga4MeasurementId ?? cur.ga4MeasurementId).trim(),
    gtmContainerId: String(patch.gtmContainerId ?? cur.gtmContainerId).trim(),
    gscVerificationToken: String(patch.gscVerificationToken ?? cur.gscVerificationToken).trim(),
    cloudflareBeaconToken: String(patch.cloudflareBeaconToken ?? cur.cloudflareBeaconToken).trim(),
    plausibleDomain: String(patch.plausibleDomain ?? cur.plausibleDomain).trim(),
    telegramChannelUrl: String(patch.telegramChannelUrl ?? cur.telegramChannelUrl).trim(),
    telegramAutoBroadcast: patch.telegramAutoBroadcast !== undefined ? Boolean(patch.telegramAutoBroadcast) : cur.telegramAutoBroadcast,
    telegramRepoUrl: String(patch.telegramRepoUrl ?? cur.telegramRepoUrl).trim()
  };

  if (!process.env.POSTGRES_URL) {
    try {
      fs.writeFileSync(LOCAL_FILE, JSON.stringify(next, null, 2), 'utf8');
    } catch {}
    return next;
  }

  await ensureTable();
  const jsonStr = JSON.stringify(next);
  await sql`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('analytics_config', ${jsonStr}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
  `;
  return next;
}

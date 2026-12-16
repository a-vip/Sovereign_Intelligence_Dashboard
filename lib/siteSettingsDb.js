import { sql } from '@vercel/postgres';
import fs from 'fs';
import path from 'path';

const LOCAL_FILE = path.resolve('site-settings-local.json');

export function getEnvSiteSettingsFallback() {
  return {
    ga4MeasurementId: String(
      process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || process.env.GA4_MEASUREMENT_ID || ''
    ).trim(),
    gtmContainerId: String(
      process.env.NEXT_PUBLIC_GTM_CONTAINER_ID || process.env.GTM_CONTAINER_ID || ''
    ).trim(),
    gscVerificationToken: String(
      process.env.NEXT_PUBLIC_GSC_VERIFICATION_TOKEN || process.env.GSC_VERIFICATION_TOKEN || ''
    ).trim(),
    cloudflareBeaconToken: String(
      process.env.NEXT_PUBLIC_CF_BEACON_TOKEN || process.env.CLOUDFLARE_BEACON_TOKEN || ''
    ).trim(),
    plausibleDomain: String(
      process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || process.env.PLAUSIBLE_DOMAIN || ''
    ).trim(),
    telegramChannelUrl: String(process.env.TELEGRAM_CHANNEL_URL || '').trim(),
    telegramAutoBroadcast: true,
    telegramRepoUrl: 'https://github.com/a-vip/sovdash-telegram-broadcaster'
  };
}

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

function readLocalFile() {
  try {
    if (fs.existsSync(LOCAL_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    }
  } catch {}
  return {};
}

function mergeWithEnv(base = {}) {
  const envCfg = getEnvSiteSettingsFallback();
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...envCfg,
    ...Object.fromEntries(
      Object.entries(base || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    ),
    telegramAutoBroadcast:
      base?.telegramAutoBroadcast !== undefined ? Boolean(base.telegramAutoBroadcast) : true
  };
}

export async function getSiteSettings() {
  const localData = readLocalFile();
  if (!process.env.POSTGRES_URL) {
    return mergeWithEnv(localData);
  }
  try {
    await ensureTable();
    const { rows } = await sql`SELECT value FROM site_settings WHERE key = 'analytics_config' LIMIT 1;`;
    const val = rows[0]?.value || {};
    return mergeWithEnv({ ...localData, ...val });
  } catch (err) {
    console.warn('[siteSettingsDb] Postgres read failed, using env/local fallback:', err.message);
    return mergeWithEnv(localData);
  }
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
    telegramAutoBroadcast:
      patch.telegramAutoBroadcast !== undefined
        ? Boolean(patch.telegramAutoBroadcast)
        : cur.telegramAutoBroadcast,
    telegramRepoUrl: String(patch.telegramRepoUrl ?? cur.telegramRepoUrl).trim()
  };

  try {
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch {}

  if (!process.env.POSTGRES_URL) {
    return next;
  }

  try {
    await ensureTable();
    const jsonStr = JSON.stringify(next);
    await sql`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('analytics_config', ${jsonStr}::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
    `;
    return next;
  } catch (err) {
    throw new Error(
      `Database write unavailable (${err.message}). Temporary fallback: set NEXT_PUBLIC_GA4_MEASUREMENT_ID or NEXT_PUBLIC_GSC_VERIFICATION_TOKEN in Vercel Environment Variables until Postgres resets.`
    );
  }
}

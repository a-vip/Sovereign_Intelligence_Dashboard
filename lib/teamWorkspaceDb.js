import { sql } from '@vercel/postgres';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import {
  getCurrentMonthKey,
  getNextMonthResetIso,
  getTierSpec,
  normalizeTier,
  tierRank
} from './tierEntitlements.js';

const LOCAL_USAGE_FILE = path.resolve('usage-quotas-local.json');
const LOCAL_WORKSPACES_FILE = path.resolve('team-workspaces-local.json');
const LOCAL_MEMBERS_FILE = path.resolve('team-members-local.json');
const LOCAL_VIEWS_FILE = path.resolve('team-views-local.json');
const LOCAL_PRIVATE_DOCS_FILE = path.resolve('private-docs-local.json');
const LOCAL_AUDIT_LOG_FILE = path.resolve('audit-logs-local.json');

function readJson(filePath, fallback = []) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.warn(`[teamWorkspaceDb] Failed reading ${filePath}:`, e.message);
  }
  return fallback;
}

function writeJson(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.warn(`[teamWorkspaceDb] Failed writing ${filePath}:`, e.message);
  }
}

let teamInitPromise = null;

export async function initTeamDb() {
  if (!process.env.POSTGRES_URL) {
    if (!fs.existsSync(LOCAL_USAGE_FILE)) writeJson(LOCAL_USAGE_FILE, {});
    if (!fs.existsSync(LOCAL_WORKSPACES_FILE)) writeJson(LOCAL_WORKSPACES_FILE, []);
    if (!fs.existsSync(LOCAL_MEMBERS_FILE)) writeJson(LOCAL_MEMBERS_FILE, []);
    if (!fs.existsSync(LOCAL_VIEWS_FILE)) writeJson(LOCAL_VIEWS_FILE, []);
    if (!fs.existsSync(LOCAL_PRIVATE_DOCS_FILE)) writeJson(LOCAL_PRIVATE_DOCS_FILE, []);
    if (!fs.existsSync(LOCAL_AUDIT_LOG_FILE)) writeJson(LOCAL_AUDIT_LOG_FILE, []);
    return;
  }

  if (teamInitPromise) return teamInitPromise;
  teamInitPromise = (async () => {
    try {
      await sql`CREATE TABLE IF NOT EXISTS monthly_usage_quotas (
        owner_key TEXT NOT NULL,
        month_ym TEXT NOT NULL,
        ai_queries INTEGER DEFAULT 0,
        api_requests INTEGER DEFAULT 0,
        mcp_requests INTEGER DEFAULT 0,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (owner_key, month_ym)
      )`;

      await sql`CREATE TABLE IF NOT EXISTS team_workspaces (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL,
        name TEXT NOT NULL,
        license_key TEXT,
        plan TEXT DEFAULT 'team',
        seat_limit INTEGER DEFAULT 5,
        brand_name TEXT DEFAULT '',
        co_brand_footer TEXT DEFAULT '',
        digest_frequency TEXT DEFAULT 'weekly',
        digest_recipients JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_team_ws_owner ON team_workspaces (owner_email)`;

      await sql`CREATE TABLE IF NOT EXISTS team_members (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        member_email TEXT NOT NULL,
        role TEXT DEFAULT 'member',
        status TEXT DEFAULT 'active',
        invited_by TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(workspace_id, member_email)
      )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_team_members_email ON team_members (member_email)`;

      await sql`CREATE TABLE IF NOT EXISTS team_saved_views (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        created_by TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_team_views_ws ON team_saved_views (workspace_id)`;

      await sql`CREATE TABLE IF NOT EXISTS user_private_docs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        owner_email TEXT NOT NULL,
        filename TEXT NOT NULL,
        mime_type TEXT DEFAULT 'text/plain',
        word_count INTEGER DEFAULT 0,
        char_count INTEGER DEFAULT 0,
        content_text TEXT NOT NULL,
        chunks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        sha256 TEXT NOT NULL,
        uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_private_docs_ws ON user_private_docs (workspace_id)`;

      await sql`CREATE TABLE IF NOT EXISTS audit_log_events (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        user_email TEXT NOT NULL,
        event_type TEXT NOT NULL,
        summary TEXT NOT NULL,
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_audit_ws_created ON audit_log_events (workspace_id, created_at DESC)`;
    } catch (error) {
      console.error('[initTeamDb] Failed:', error);
      teamInitPromise = null;
      throw error;
    }
  })();

  return teamInitPromise;
}

// ═══════════════════════════════════════════════════════════════════════════
// MONTHLY QUOTA METERING (AI QUERIES + REST/GEOJSON/MCP API CALLS)
// ═══════════════════════════════════════════════════════════════════════════

export async function getMonthlyUsage(ownerKey, monthYm = getCurrentMonthKey()) {
  await initTeamDb();
  const cleanKey = String(ownerKey || 'anonymous').trim().toLowerCase();
  const cleanMonth = String(monthYm || getCurrentMonthKey());

  if (!process.env.POSTGRES_URL) {
    const store = readJson(LOCAL_USAGE_FILE, {});
    const rec = store[`${cleanKey}|${cleanMonth}`] || {};
    return {
      ownerKey: cleanKey,
      monthYm: cleanMonth,
      aiQueries: Number(rec.aiQueries || 0),
      apiRequests: Number(rec.apiRequests || 0),
      mcpRequests: Number(rec.mcpRequests || 0),
      resetDate: getNextMonthResetIso()
    };
  }

  try {
    const { rows } = await sql`
      SELECT ai_queries, api_requests, mcp_requests
      FROM monthly_usage_quotas
      WHERE owner_key = ${cleanKey} AND month_ym = ${cleanMonth}
      LIMIT 1
    `;
    const r = rows[0] || {};
    return {
      ownerKey: cleanKey,
      monthYm: cleanMonth,
      aiQueries: Number(r.ai_queries || 0),
      apiRequests: Number(r.api_requests || 0),
      mcpRequests: Number(r.mcp_requests || 0),
      resetDate: getNextMonthResetIso()
    };
  } catch (error) {
    console.warn('[getMonthlyUsage] warning:', error.message);
    return {
      ownerKey: cleanKey,
      monthYm: cleanMonth,
      aiQueries: 0,
      apiRequests: 0,
      mcpRequests: 0,
      resetDate: getNextMonthResetIso()
    };
  }
}

export async function incrementMonthlyUsage(ownerKey, metric = 'aiQueries', delta = 1) {
  await initTeamDb();
  const cleanKey = String(ownerKey || 'anonymous').trim().toLowerCase();
  const monthYm = getCurrentMonthKey();
  const inc = Math.max(1, Number(delta) || 1);

  const aiInc = metric === 'aiQueries' ? inc : 0;
  const apiInc = metric === 'apiRequests' ? inc : 0;
  const mcpInc = metric === 'mcpRequests' ? inc : 0;

  if (!process.env.POSTGRES_URL) {
    const store = readJson(LOCAL_USAGE_FILE, {});
    const k = `${cleanKey}|${monthYm}`;
    const cur = store[k] || { aiQueries: 0, apiRequests: 0, mcpRequests: 0 };
    cur.aiQueries = Number(cur.aiQueries || 0) + aiInc;
    cur.apiRequests = Number(cur.apiRequests || 0) + apiInc;
    cur.mcpRequests = Number(cur.mcpRequests || 0) + mcpInc;
    cur.updatedAt = new Date().toISOString();
    store[k] = cur;
    writeJson(LOCAL_USAGE_FILE, store);
    return { ...cur, ownerKey: cleanKey, monthYm, resetDate: getNextMonthResetIso() };
  }

  try {
    const { rows } = await sql`
      INSERT INTO monthly_usage_quotas (owner_key, month_ym, ai_queries, api_requests, mcp_requests, updated_at)
      VALUES (${cleanKey}, ${monthYm}, ${aiInc}, ${apiInc}, ${mcpInc}, CURRENT_TIMESTAMP)
      ON CONFLICT (owner_key, month_ym) DO UPDATE SET
        ai_queries = monthly_usage_quotas.ai_queries + ${aiInc},
        api_requests = monthly_usage_quotas.api_requests + ${apiInc},
        mcp_requests = monthly_usage_quotas.mcp_requests + ${mcpInc},
        updated_at = CURRENT_TIMESTAMP
      RETURNING ai_queries, api_requests, mcp_requests
    `;
    const r = rows[0] || {};
    return {
      ownerKey: cleanKey,
      monthYm,
      aiQueries: Number(r.ai_queries || 0),
      apiRequests: Number(r.api_requests || 0),
      mcpRequests: Number(r.mcp_requests || 0),
      resetDate: getNextMonthResetIso()
    };
  } catch (error) {
    console.warn('[incrementMonthlyUsage] warning:', error.message);
    return getMonthlyUsage(cleanKey, monthYm);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// TEAM WORKSPACES, MULTI-SEAT MEMBERSHIP & SAVED MAP VIEWS
// ═══════════════════════════════════════════════════════════════════════════

function normalizeWorkspace(row) {
  if (!row) return null;
  let recipients = [];
  if (Array.isArray(row.digest_recipients || row.digestRecipients)) {
    recipients = row.digest_recipients || row.digestRecipients;
  } else if (typeof row.digest_recipients === 'string') {
    try { recipients = JSON.parse(row.digest_recipients); } catch { recipients = []; }
  }
  return {
    id: row.id,
    ownerEmail: String(row.owner_email || row.ownerEmail || '').toLowerCase(),
    name: row.name || 'Sovereign Team Workspace',
    licenseKey: row.license_key || row.licenseKey || null,
    plan: normalizeTier(row.plan || 'team'),
    seatLimit: Math.max(1, Number(row.seat_limit ?? row.seatLimit ?? 5)),
    brandName: row.brand_name ?? row.brandName ?? '',
    coBrandFooter: row.co_brand_footer ?? row.coBrandFooter ?? '',
    digestFrequency: row.digest_frequency ?? row.digestFrequency ?? 'weekly',
    digestRecipients: Array.isArray(recipients) ? recipients : [],
    createdAt: row.created_at || row.createdAt || null,
    updatedAt: row.updated_at || row.updatedAt || null
  };
}

export async function provisionTeamWorkspace({
  ownerEmail,
  name = null,
  licenseKey = null,
  plan = 'team',
  seatLimit = 5
}) {
  await initTeamDb();
  const cleanEmail = String(ownerEmail || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  const normPlan = normalizeTier(plan);
  const wsName =
    String(name || '').trim() ||
    `${cleanEmail.split('@')[1]?.split('.')[0]?.toUpperCase() || 'SOVEREIGN'} Intelligence Desk`;
  const seats = Math.max(normPlan === 'enterprise' ? 50 : 5, Number(seatLimit) || 5);

  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_WORKSPACES_FILE, []);
    let existing = list.find((w) => String(w.owner_email || '').toLowerCase() === cleanEmail);
    if (existing) {
      existing.plan = normPlan;
      existing.seat_limit = Math.max(Number(existing.seat_limit || 5), seats);
      if (licenseKey) existing.license_key = licenseKey;
      existing.updated_at = new Date().toISOString();
    } else {
      existing = {
        id: `ws-${crypto.createHash('md5').update(cleanEmail).digest('hex').slice(0, 10)}`,
        owner_email: cleanEmail,
        name: wsName,
        license_key: licenseKey || null,
        plan: normPlan,
        seat_limit: seats,
        brand_name: '',
        co_brand_footer: '',
        digest_frequency: 'weekly',
        digest_recipients: [cleanEmail],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      list.push(existing);
    }
    writeJson(LOCAL_WORKSPACES_FILE, list);
    await ensureOwnerMembership(existing.id, cleanEmail);
    return normalizeWorkspace(existing);
  }

  try {
    const { rows: found } = await sql`
      SELECT * FROM team_workspaces WHERE LOWER(owner_email) = ${cleanEmail} LIMIT 1
    `;
    if (found.length > 0) {
      const ws = found[0];
      const nextSeats = Math.max(Number(ws.seat_limit || 5), seats);
      const { rows: updated } = await sql`
        UPDATE team_workspaces
        SET plan = ${normPlan},
            seat_limit = ${nextSeats},
            license_key = COALESCE(${licenseKey}, license_key),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${ws.id}
        RETURNING *
      `;
      await ensureOwnerMembership(ws.id, cleanEmail);
      return normalizeWorkspace(updated[0]);
    }

    const wsId = `ws-${crypto.createHash('md5').update(cleanEmail).digest('hex').slice(0, 10)}`;
    const { rows: created } = await sql`
      INSERT INTO team_workspaces (id, owner_email, name, license_key, plan, seat_limit, digest_recipients)
      VALUES (${wsId}, ${cleanEmail}, ${wsName}, ${licenseKey || null}, ${normPlan}, ${seats}, ${JSON.stringify([cleanEmail])}::jsonb)
      RETURNING *
    `;
    await ensureOwnerMembership(wsId, cleanEmail);
    return normalizeWorkspace(created[0]);
  } catch (error) {
    console.error('[provisionTeamWorkspace] error:', error);
    return null;
  }
}

async function ensureOwnerMembership(workspaceId, ownerEmail) {
  const cleanEmail = String(ownerEmail || '').trim().toLowerCase();
  if (!workspaceId || !cleanEmail) return;
  const memberId = `tm-${crypto.createHash('md5').update(`${workspaceId}|${cleanEmail}`).digest('hex').slice(0, 10)}`;

  if (!process.env.POSTGRES_URL) {
    const members = readJson(LOCAL_MEMBERS_FILE, []);
    if (!members.some((m) => m.workspace_id === workspaceId && String(m.member_email).toLowerCase() === cleanEmail)) {
      members.push({
        id: memberId,
        workspace_id: workspaceId,
        member_email: cleanEmail,
        role: 'owner',
        status: 'active',
        invited_by: cleanEmail,
        created_at: new Date().toISOString()
      });
      writeJson(LOCAL_MEMBERS_FILE, members);
    }
    return;
  }

  try {
    await sql`
      INSERT INTO team_members (id, workspace_id, member_email, role, status, invited_by)
      VALUES (${memberId}, ${workspaceId}, ${cleanEmail}, 'owner', 'active', ${cleanEmail})
      ON CONFLICT (workspace_id, member_email) DO UPDATE SET role = 'owner', status = 'active'
    `;
  } catch (e) {
    console.warn('[ensureOwnerMembership] warning:', e.message);
  }
}

export async function findWorkspaceForEmail(email) {
  await initTeamDb();
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return null;

  if (!process.env.POSTGRES_URL) {
    const workspaces = readJson(LOCAL_WORKSPACES_FILE, []);
    const owned = workspaces.find((w) => String(w.owner_email || '').toLowerCase() === cleanEmail);
    if (owned) return { workspace: normalizeWorkspace(owned), memberRole: 'owner' };

    const members = readJson(LOCAL_MEMBERS_FILE, []);
    const mem = members.find(
      (m) => String(m.member_email || '').toLowerCase() === cleanEmail && m.status === 'active'
    );
    if (mem) {
      const ws = workspaces.find((w) => w.id === mem.workspace_id);
      if (ws) return { workspace: normalizeWorkspace(ws), memberRole: mem.role || 'member' };
    }
    return null;
  }

  try {
    const { rows: owned } = await sql`
      SELECT * FROM team_workspaces WHERE LOWER(owner_email) = ${cleanEmail} LIMIT 1
    `;
    if (owned.length > 0) {
      return { workspace: normalizeWorkspace(owned[0]), memberRole: 'owner' };
    }

    const { rows: joined } = await sql`
      SELECT w.*, m.role AS member_role
      FROM team_members m
      JOIN team_workspaces w ON w.id = m.workspace_id
      WHERE LOWER(m.member_email) = ${cleanEmail} AND m.status = 'active'
      ORDER BY m.created_at DESC
      LIMIT 1
    `;
    if (joined.length > 0) {
      return { workspace: normalizeWorkspace(joined[0]), memberRole: joined[0].member_role || 'member' };
    }
    return null;
  } catch (error) {
    console.warn('[findWorkspaceForEmail] warning:', error.message);
    return null;
  }
}

export async function resetMonthlyUsage(ownerKey, monthYm = getCurrentMonthKey()) {
  await initTeamDb();
  const cleanKey = String(ownerKey || '').trim().toLowerCase();
  if (!cleanKey) return;

  if (!process.env.POSTGRES_URL) {
    const store = readJson(LOCAL_USAGE_FILE, {});
    delete store[`${cleanKey}|${monthYm}`];
    writeJson(LOCAL_USAGE_FILE, store);
    return;
  }

  try {
    await sql`DELETE FROM monthly_usage_quotas WHERE owner_key = ${cleanKey} AND month_ym = ${monthYm}`;
  } catch (e) {
    console.warn('[resetMonthlyUsage] warning:', e.message);
  }
}

export async function resolveEffectiveAccountContext(user, options = {}) {
  const email = String(user?.email || '').trim().toLowerCase();
  const role = String(user?.role || 'analyst').toLowerCase();
  const isRealAdmin = role === 'admin';
  const rawSim = String(options?.impersonatedTier || '').trim().toLowerCase();
  const impersonatingTier =
    isRealAdmin && ['explorer', 'pro', 'team', 'enterprise'].includes(rawSim) ? rawSim : null;

  // Admin "View As" Impersonation Mode: genuinely enforces target tier permissions & isolated sandbox quotas!
  if (impersonatingTier) {
    const entitlements = getTierSpec(impersonatingTier, '');
    let workspace = null;
    if ((impersonatingTier === 'team' || impersonatingTier === 'enterprise') && email) {
      let wsInfo = await findWorkspaceForEmail(email).catch(() => null);
      if (!wsInfo) {
        const ws = await provisionTeamWorkspace({
          ownerEmail: email,
          licenseKey: user?.license_key || user?.licenseKey || null,
          plan: impersonatingTier,
          seatLimit: impersonatingTier === 'enterprise' ? 25 : 5
        });
        if (ws) wsInfo = { workspace: ws, memberRole: 'owner' };
      }
      if (wsInfo?.workspace) {
        workspace = {
          ...wsInfo.workspace,
          plan: impersonatingTier,
          seatLimit: impersonatingTier === 'team' ? 5 : wsInfo.workspace.seatLimit
        };
      }
    }

    return {
      email,
      role: impersonatingTier === 'enterprise' ? 'admin' : 'analyst',
      realRole: role,
      isRealAdmin: true,
      impersonatingTier,
      tier: impersonatingTier,
      entitlements,
      workspace,
      memberRole: workspace ? 'owner' : 'solo',
      quotaOwnerKey: `sim:${impersonatingTier}:${email || 'admin'}`,
      licenseKey: user?.license_key || user?.licenseKey || workspace?.licenseKey || null
    };
  }

  const directTier = normalizeTier(user?.tier || 'explorer', role);

  let workspaceInfo = email ? await findWorkspaceForEmail(email) : null;

  // Auto-bootstrap workspace if user has Team/Enterprise/Admin tier and no workspace yet
  if (!workspaceInfo && email && (directTier === 'team' || directTier === 'enterprise')) {
    const ws = await provisionTeamWorkspace({
      ownerEmail: email,
      licenseKey: user?.license_key || user?.licenseKey || null,
      plan: directTier,
      seatLimit: directTier === 'enterprise' ? 25 : 5
    });
    if (ws) workspaceInfo = { workspace: ws, memberRole: 'owner' };
  }

  let effectiveTier = directTier;
  if (workspaceInfo?.workspace && tierRank(workspaceInfo.workspace.plan) > tierRank(effectiveTier)) {
    effectiveTier = workspaceInfo.workspace.plan;
  }

  const entitlements = getTierSpec(effectiveTier, role);
  const workspace = workspaceInfo?.workspace || null;
  const quotaOwnerKey = workspace ? `ws:${workspace.id}` : `user:${email || 'guest'}`;

  return {
    email,
    role,
    realRole: role,
    isRealAdmin,
    impersonatingTier: null,
    tier: effectiveTier,
    entitlements,
    workspace,
    memberRole: workspaceInfo?.memberRole || (workspace ? 'member' : 'solo'),
    quotaOwnerKey,
    licenseKey: user?.license_key || user?.licenseKey || workspace?.licenseKey || null
  };
}

export async function getWorkspaceMembers(workspaceId) {
  await initTeamDb();
  if (!workspaceId) return [];
  if (!process.env.POSTGRES_URL) {
    return readJson(LOCAL_MEMBERS_FILE, [])
      .filter((m) => m.workspace_id === workspaceId)
      .map((m) => ({
        id: m.id,
        workspaceId: m.workspace_id,
        email: m.member_email,
        role: m.role || 'member',
        status: m.status || 'active',
        invitedBy: m.invited_by || '',
        createdAt: m.created_at
      }));
  }

  const { rows } = await sql`
    SELECT id, workspace_id AS "workspaceId", member_email AS email, role, status, invited_by AS "invitedBy", created_at AS "createdAt"
    FROM team_members
    WHERE workspace_id = ${workspaceId}
    ORDER BY CASE WHEN role = 'owner' THEN 0 ELSE 1 END, created_at ASC
  `;
  return rows;
}

export async function inviteWorkspaceMember({ workspace, memberEmail, invitedBy }) {
  await initTeamDb();
  const cleanEmail = String(memberEmail || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid teammate email address.');
  }
  const existing = await getWorkspaceMembers(workspace.id);
  if (existing.some((m) => m.email.toLowerCase() === cleanEmail)) {
    throw new Error(`${cleanEmail} is already in this workspace.`);
  }
  if (existing.length >= workspace.seatLimit) {
    throw new Error(
      `Seat limit reached (${existing.length}/${workspace.seatLimit} seats). Add extra seats (+$25/mo each) or remove an inactive member first.`
    );
  }

  const id = `tm-${crypto.randomBytes(6).toString('hex')}`;
  if (!process.env.POSTGRES_URL) {
    const members = readJson(LOCAL_MEMBERS_FILE, []);
    const rec = {
      id,
      workspace_id: workspace.id,
      member_email: cleanEmail,
      role: 'member',
      status: 'active',
      invited_by: invitedBy,
      created_at: new Date().toISOString()
    };
    members.push(rec);
    writeJson(LOCAL_MEMBERS_FILE, members);
    return {
      id,
      workspaceId: workspace.id,
      email: cleanEmail,
      role: 'member',
      status: 'active',
      invitedBy,
      createdAt: rec.created_at
    };
  }

  const { rows } = await sql`
    INSERT INTO team_members (id, workspace_id, member_email, role, status, invited_by)
    VALUES (${id}, ${workspace.id}, ${cleanEmail}, 'member', 'active', ${invitedBy})
    RETURNING id, workspace_id AS "workspaceId", member_email AS email, role, status, invited_by AS "invitedBy", created_at AS "createdAt"
  `;
  return rows[0];
}

export async function removeWorkspaceMember(workspaceId, memberEmail) {
  await initTeamDb();
  const cleanEmail = String(memberEmail || '').trim().toLowerCase();
  if (!workspaceId || !cleanEmail) return { removed: false };

  if (!process.env.POSTGRES_URL) {
    const members = readJson(LOCAL_MEMBERS_FILE, []);
    const next = members.filter(
      (m) => !(m.workspace_id === workspaceId && String(m.member_email).toLowerCase() === cleanEmail && m.role !== 'owner')
    );
    writeJson(LOCAL_MEMBERS_FILE, next);
    return { removed: next.length < members.length };
  }

  const res = await sql`
    DELETE FROM team_members
    WHERE workspace_id = ${workspaceId} AND LOWER(member_email) = ${cleanEmail} AND role <> 'owner'
  `;
  return { removed: (res?.rowCount || 0) > 0 };
}

export async function updateWorkspaceProfile(workspaceId, updates = {}) {
  await initTeamDb();
  if (!workspaceId) return null;
  const cleanName = updates.name ? String(updates.name).trim().slice(0, 80) : null;
  const cleanBrand = updates.brandName !== undefined ? String(updates.brandName || '').trim().slice(0, 80) : null;
  const cleanFooter = updates.coBrandFooter !== undefined ? String(updates.coBrandFooter || '').trim().slice(0, 140) : null;
  const cleanFreq = ['none', 'daily', 'weekly'].includes(updates.digestFrequency) ? updates.digestFrequency : null;
  const cleanRecipients = Array.isArray(updates.digestRecipients)
    ? updates.digestRecipients.map((e) => String(e).trim().toLowerCase()).filter((e) => e.includes('@')).slice(0, 20)
    : null;

  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_WORKSPACES_FILE, []);
    const idx = list.findIndex((w) => w.id === workspaceId);
    if (idx === -1) return null;
    if (cleanName) list[idx].name = cleanName;
    if (cleanBrand !== null) list[idx].brand_name = cleanBrand;
    if (cleanFooter !== null) list[idx].co_brand_footer = cleanFooter;
    if (cleanFreq) list[idx].digest_frequency = cleanFreq;
    if (cleanRecipients) list[idx].digest_recipients = cleanRecipients;
    list[idx].updated_at = new Date().toISOString();
    writeJson(LOCAL_WORKSPACES_FILE, list);
    return normalizeWorkspace(list[idx]);
  }

  const { rows } = await sql`
    UPDATE team_workspaces
    SET name = COALESCE(${cleanName}, name),
        brand_name = COALESCE(${cleanBrand}, brand_name),
        co_brand_footer = COALESCE(${cleanFooter}, co_brand_footer),
        digest_frequency = COALESCE(${cleanFreq}, digest_frequency),
        digest_recipients = COALESCE(${cleanRecipients ? JSON.stringify(cleanRecipients) : null}::jsonb, digest_recipients),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${workspaceId}
    RETURNING *
  `;
  return normalizeWorkspace(rows[0]);
}

export async function listSavedViews(workspaceId) {
  await initTeamDb();
  if (!workspaceId) return [];
  if (!process.env.POSTGRES_URL) {
    return readJson(LOCAL_VIEWS_FILE, [])
      .filter((v) => v.workspace_id === workspaceId)
      .map((v) => ({
        id: v.id,
        workspaceId: v.workspace_id,
        createdBy: v.created_by,
        name: v.name,
        description: v.description || '',
        state: v.state_json || {},
        createdAt: v.created_at
      }))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }

  const { rows } = await sql`
    SELECT id, workspace_id AS "workspaceId", created_by AS "createdBy", name, description,
           state_json AS state, created_at AS "createdAt"
    FROM team_saved_views
    WHERE workspace_id = ${workspaceId}
    ORDER BY created_at DESC
    LIMIT 40
  `;
  return rows;
}

export async function saveSharedView({ workspaceId, createdBy, name, description = '', state = {} }) {
  await initTeamDb();
  const cleanName = String(name || '').trim().slice(0, 80);
  if (!workspaceId || cleanName.length < 2) {
    throw new Error('Preset name must be at least 2 characters.');
  }
  const id = `view-${crypto.randomBytes(5).toString('hex')}`;
  const cleanDesc = String(description || '').trim().slice(0, 220);
  const safeState = state && typeof state === 'object' ? state : {};

  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_VIEWS_FILE, []);
    const rec = {
      id,
      workspace_id: workspaceId,
      created_by: createdBy,
      name: cleanName,
      description: cleanDesc,
      state_json: safeState,
      created_at: new Date().toISOString()
    };
    list.unshift(rec);
    writeJson(LOCAL_VIEWS_FILE, list.slice(0, 200));
    return {
      id,
      workspaceId,
      createdBy,
      name: cleanName,
      description: cleanDesc,
      state: safeState,
      createdAt: rec.created_at
    };
  }

  const { rows } = await sql`
    INSERT INTO team_saved_views (id, workspace_id, created_by, name, description, state_json)
    VALUES (${id}, ${workspaceId}, ${createdBy}, ${cleanName}, ${cleanDesc}, ${JSON.stringify(safeState)}::jsonb)
    RETURNING id, workspace_id AS "workspaceId", created_by AS "createdBy", name, description,
              state_json AS state, created_at AS "createdAt"
  `;
  return rows[0];
}

export async function deleteSharedView(workspaceId, viewId) {
  await initTeamDb();
  if (!workspaceId || !viewId) return { deleted: false };
  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_VIEWS_FILE, []);
    const next = list.filter((v) => !(v.workspace_id === workspaceId && v.id === viewId));
    writeJson(LOCAL_VIEWS_FILE, next);
    return { deleted: next.length < list.length };
  }
  const res = await sql`DELETE FROM team_saved_views WHERE workspace_id = ${workspaceId} AND id = ${viewId}`;
  return { deleted: (res?.rowCount || 0) > 0 };
}

// ═══════════════════════════════════════════════════════════════════════════
// PRIVATE RAG LITE — UP TO 25 UPLOADED PDFs / MARKDOWN / POLICY DRAFTS
// ═══════════════════════════════════════════════════════════════════════════

function extractPdfTextPureJs(buffer) {
  const latin = buffer.toString('latin1');
  const pieces = [];

  // 1. Decompress FlateDecode streams where possible
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  const candidateStreams = [latin];
  while ((match = streamRegex.exec(latin)) !== null) {
    const rawSlice = Buffer.from(match[1], 'latin1');
    try {
      const inflated = zlib.inflateSync(rawSlice).toString('latin1');
      if (inflated && inflated.length > 10) candidateStreams.push(inflated);
    } catch {
      try {
        const inflatedRaw = zlib.inflateRawSync(rawSlice).toString('latin1');
        if (inflatedRaw && inflatedRaw.length > 10) candidateStreams.push(inflatedRaw);
      } catch {
        // non-compressed or image stream — ignore
      }
    }
    if (candidateStreams.length > 140) break;
  }

  for (const streamText of candidateStreams) {
    // Extract literal strings inside PDF text objects: (hello) Tj or [(hel) 10 (lo)] TJ
    const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
    let m;
    while ((m = literalRegex.exec(streamText)) !== null) {
      const unesc = m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, ' ')
        .replace(/\\t/g, ' ')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\');
      if (/[a-zA-Z0-9]{2,}/.test(unesc)) pieces.push(unesc);
    }

    const tjArrayRegex = /\[([^\]]{4,4000})\]\s*TJ/g;
    let arrM;
    while ((arrM = tjArrayRegex.exec(streamText)) !== null) {
      const inner = arrM[1];
      const parts = [];
      const strRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      let sm;
      while ((sm = strRe.exec(inner)) !== null) {
        parts.push(
          sm[1]
            .replace(/\\\(/g, '(')
            .replace(/\\\)/g, ')')
            .replace(/\\\\/g, '\\')
        );
      }
      const joined = parts.join('');
      if (/[a-zA-Z0-9]{2,}/.test(joined)) pieces.push(joined);
    }
  }

  let text = pieces.join(' ').replace(/[^\x09\x0A\x0D\x20-\x7E]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (text.length < 40) {
    // Graceful printable-ASCII fallback for text-embedded PDFs
    const asciiRuns = latin.match(/[A-Za-z0-9][A-Za-z0-9 ,.;:()/%$£€\-'"!?]{18,}/g) || [];
    text = asciiRuns
      .filter((r) => !/obj|endobj|FlateDecode|FontDescriptor|MediaBox|Catalog|Pages/.test(r))
      .slice(0, 300)
      .join('\n');
  }
  return text.slice(0, 120000);
}

export function extractUploadedDocumentText(bufferOrText, filename = 'document.txt', mimeType = 'text/plain') {
  const lowerName = String(filename || '').toLowerCase();
  const isPdf = lowerName.endsWith('.pdf') || String(mimeType || '').includes('pdf');
  let extracted = '';

  if (Buffer.isBuffer(bufferOrText)) {
    extracted = isPdf ? extractPdfTextPureJs(bufferOrText) : bufferOrText.toString('utf8');
  } else {
    extracted = String(bufferOrText || '');
  }

  const cleaned = extracted
    .replace(/\u0000/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 120000);

  return cleaned;
}

export function chunkPrivateDocumentText(text, filename = 'document') {
  const clean = String(text || '').trim();
  if (!clean) return [];
  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let buffer = '';
  let sectionIdx = 1;

  for (const para of paragraphs) {
    if ((buffer + '\n\n' + para).length > 820 && buffer.length > 180) {
      chunks.push({
        chunkId: `${filename}#s${sectionIdx}`,
        section: `Section ${sectionIdx}`,
        text: buffer.trim()
      });
      sectionIdx += 1;
      buffer = para.slice(0, 900);
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
    if (chunks.length >= 45) break;
  }
  if (buffer.trim() && chunks.length < 45) {
    chunks.push({
      chunkId: `${filename}#s${sectionIdx}`,
      section: `Section ${sectionIdx}`,
      text: buffer.trim().slice(0, 950)
    });
  }
  return chunks;
}

export async function listPrivateDocs(workspaceId) {
  await initTeamDb();
  if (!workspaceId) return [];

  if (!process.env.POSTGRES_URL) {
    return readJson(LOCAL_PRIVATE_DOCS_FILE, [])
      .filter((d) => d.workspace_id === workspaceId)
      .map((d) => ({
        id: d.id,
        workspaceId: d.workspace_id,
        ownerEmail: d.owner_email,
        filename: d.filename,
        mimeType: d.mime_type,
        wordCount: Number(d.word_count || 0),
        charCount: Number(d.char_count || 0),
        chunkCount: Array.isArray(d.chunks_json) ? d.chunks_json.length : 0,
        sha256: d.sha256,
        preview: String(d.content_text || '').slice(0, 220),
        uploadedAt: d.uploaded_at
      }))
      .sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
  }

  const { rows } = await sql`
    SELECT id, workspace_id AS "workspaceId", owner_email AS "ownerEmail", filename,
           mime_type AS "mimeType", word_count AS "wordCount", char_count AS "charCount",
           jsonb_array_length(chunks_json) AS "chunkCount", sha256,
           LEFT(content_text, 220) AS preview, uploaded_at AS "uploadedAt"
    FROM user_private_docs
    WHERE workspace_id = ${workspaceId}
    ORDER BY uploaded_at DESC
    LIMIT 60
  `;
  return rows;
}

export async function addPrivateDoc({
  workspaceId,
  ownerEmail,
  filename,
  mimeType = 'text/plain',
  contentText,
  maxDocs = 25
}) {
  await initTeamDb();
  const cleanName = String(filename || 'policy-draft.txt').trim().slice(0, 120);
  const cleanText = String(contentText || '').trim();
  if (cleanText.length < 20) {
    throw new Error(
      'Could not extract enough readable text (minimum 20 characters). For scanned image-only PDFs, please upload searchable PDF, Markdown, or TXT.'
    );
  }

  const existing = await listPrivateDocs(workspaceId);
  if (existing.length >= maxDocs) {
    throw new Error(`Team Document RAG vault limit reached (${existing.length}/${maxDocs} docs). Delete an older document or upgrade to Enterprise Custom for unlimited private corpora.`);
  }

  const chunks = chunkPrivateDocumentText(cleanText, cleanName);
  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const sha256 = crypto.createHash('sha256').update(cleanText).digest('hex').slice(0, 24);
  const id = `pdoc-${crypto.randomBytes(6).toString('hex')}`;

  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_PRIVATE_DOCS_FILE, []);
    const rec = {
      id,
      workspace_id: workspaceId,
      owner_email: ownerEmail,
      filename: cleanName,
      mime_type: mimeType,
      word_count: wordCount,
      char_count: cleanText.length,
      content_text: cleanText,
      chunks_json: chunks,
      sha256,
      uploaded_at: new Date().toISOString()
    };
    list.unshift(rec);
    writeJson(LOCAL_PRIVATE_DOCS_FILE, list);
    return {
      id,
      workspaceId,
      ownerEmail,
      filename: cleanName,
      mimeType,
      wordCount,
      charCount: cleanText.length,
      chunkCount: chunks.length,
      sha256,
      preview: cleanText.slice(0, 220),
      uploadedAt: rec.uploaded_at
    };
  }

  const { rows } = await sql`
    INSERT INTO user_private_docs (id, workspace_id, owner_email, filename, mime_type, word_count, char_count, content_text, chunks_json, sha256)
    VALUES (${id}, ${workspaceId}, ${ownerEmail}, ${cleanName}, ${mimeType}, ${wordCount}, ${cleanText.length}, ${cleanText}, ${JSON.stringify(chunks)}::jsonb, ${sha256})
    RETURNING id, workspace_id AS "workspaceId", owner_email AS "ownerEmail", filename,
              mime_type AS "mimeType", word_count AS "wordCount", char_count AS "charCount",
              jsonb_array_length(chunks_json) AS "chunkCount", sha256,
              LEFT(content_text, 220) AS preview, uploaded_at AS "uploadedAt"
  `;
  return rows[0];
}

export async function deletePrivateDoc(workspaceId, docId) {
  await initTeamDb();
  if (!workspaceId || !docId) return { deleted: false };
  if (!process.env.POSTGRES_URL) {
    const list = readJson(LOCAL_PRIVATE_DOCS_FILE, []);
    const next = list.filter((d) => !(d.workspace_id === workspaceId && d.id === docId));
    writeJson(LOCAL_PRIVATE_DOCS_FILE, next);
    return { deleted: next.length < list.length };
  }
  const res = await sql`DELETE FROM user_private_docs WHERE workspace_id = ${workspaceId} AND id = ${docId}`;
  return { deleted: (res?.rowCount || 0) > 0 };
}

export async function searchPrivateWorkspaceDocs(workspaceId, query, limit = 4) {
  await initTeamDb();
  if (!workspaceId) return [];

  let docs = [];
  if (!process.env.POSTGRES_URL) {
    docs = readJson(LOCAL_PRIVATE_DOCS_FILE, []).filter((d) => d.workspace_id === workspaceId);
  } else {
    try {
      const { rows } = await sql`
        SELECT id, filename, chunks_json, sha256, uploaded_at
        FROM user_private_docs
        WHERE workspace_id = ${workspaceId}
        ORDER BY uploaded_at DESC
        LIMIT 30
      `;
      docs = rows;
    } catch {
      return [];
    }
  }

  if (!docs.length) return [];

  const tokens = String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const scored = [];
  for (const doc of docs) {
    const chunks = Array.isArray(doc.chunks_json) ? doc.chunks_json : [];
    for (const ch of chunks) {
      const hay = `${doc.filename} ${ch.section || ''} ${ch.text || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += tok.length >= 5 ? 2.2 : 1.0;
      }
      // Always give slight recall weight if user explicitly mentions "uploaded", "private", "policy", "draft", "our"
      if (/\b(uploaded|private|draft|internal|our policy|my doc|pdf|document)\b/i.test(query)) {
        score += 1.5;
      }
      if (score > 0) {
        scored.push({
          docId: doc.id,
          filename: doc.filename,
          section: ch.section || 'Excerpt',
          text: ch.text || '',
          sha256: doc.sha256,
          uploadedAt: doc.uploaded_at,
          score
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// ═══════════════════════════════════════════════════════════════════════════
// AUDIT LOG & COMPLIANCE PROVENANCE TRAIL
// ═══════════════════════════════════════════════════════════════════════════

export async function recordAuditEvent({ workspaceId, userEmail, eventType, summary, metadata = {} }) {
  try {
    await initTeamDb();
    const wsId = String(workspaceId || `solo:${userEmail || 'guest'}`);
    const id = `aud-${crypto.randomBytes(6).toString('hex')}`;
    const cleanType = String(eventType || 'activity').slice(0, 50);
    const cleanSummary = String(summary || '').slice(0, 320);

    if (!process.env.POSTGRES_URL) {
      const list = readJson(LOCAL_AUDIT_LOG_FILE, []);
      list.unshift({
        id,
        workspace_id: wsId,
        user_email: String(userEmail || '').toLowerCase(),
        event_type: cleanType,
        summary: cleanSummary,
        metadata,
        created_at: new Date().toISOString()
      });
      writeJson(LOCAL_AUDIT_LOG_FILE, list.slice(0, 500));
      return;
    }

    await sql`
      INSERT INTO audit_log_events (id, workspace_id, user_email, event_type, summary, metadata)
      VALUES (${id}, ${wsId}, ${String(userEmail || '').toLowerCase()}, ${cleanType}, ${cleanSummary}, ${JSON.stringify(metadata || {})}::jsonb)
    `;
  } catch (e) {
    console.warn('[recordAuditEvent] warning:', e.message);
  }
}

export async function getAuditEvents(workspaceId, limit = 80) {
  await initTeamDb();
  if (!workspaceId) return [];
  if (!process.env.POSTGRES_URL) {
    return readJson(LOCAL_AUDIT_LOG_FILE, [])
      .filter((a) => a.workspace_id === workspaceId)
      .slice(0, limit)
      .map((a) => ({
        id: a.id,
        workspaceId: a.workspace_id,
        userEmail: a.user_email,
        eventType: a.event_type,
        summary: a.summary,
        metadata: a.metadata || {},
        createdAt: a.created_at
      }));
  }

  const { rows } = await sql`
    SELECT id, workspace_id AS "workspaceId", user_email AS "userEmail",
           event_type AS "eventType", summary, metadata, created_at AS "createdAt"
    FROM audit_log_events
    WHERE workspace_id = ${workspaceId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows;
}

import { NextResponse } from 'next/server';
import { extractImpersonatedTier, extractSessionPayload } from '@/lib/adminAuth';
import { getEvents, getUserById, getWatchlists, initDb } from '@/lib/db';
import { getStopKillerRobotsSignals } from '@/lib/researchFunnel';
import { computeAdmiraltyGrade, computeContentHash, normalizeSignalId } from '@/lib/provenance';
import { getUserChatSessions } from '@/lib/sovdashAiDb';
import {
  getAuditEvents,
  listPrivateDocs,
  recordAuditEvent,
  resolveEffectiveAccountContext
} from '@/lib/teamWorkspaceDb';

export const dynamic = 'force-dynamic';

function csvCell(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request) {
  try {
    await initDb();
    const session = extractSessionPayload(request);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 });
    }

    const dbUser = session.uid ? await getUserById(session.uid).catch(() => null) : null;
    const user = dbUser || {
      id: session.uid || session.email,
      email: session.email,
      role: session.role || 'analyst',
      tier: session.tier || 'free'
    };

    const account = await resolveEffectiveAccountContext(user, {
      impersonatedTier: extractImpersonatedTier(request, session)
    });
    if (!account.entitlements.auditPackExport) {
      return NextResponse.json(
        {
          success: false,
          code: 'TEAM_FEATURE_REQUIRED',
          error: '1-Click Audit Log & Verifiable Citation Export Packs require Team & API ($129/mo) or Enterprise Custom.',
          upgradeUrl: 'https://sovdash.com/pricing.html#team'
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get('format') || 'json').toLowerCase();
    const wsId = account.workspace?.id || `solo:${account.email}`;

    const [auditLogs, privateDocs, watchlists, chatSessions, dbEvents, curated] = await Promise.all([
      getAuditEvents(wsId, 100).catch(() => []),
      account.workspace ? listPrivateDocs(account.workspace.id).catch(() => []) : Promise.resolve([]),
      getWatchlists(account.email, account.workspace?.id || null).catch(() => []),
      getUserChatSessions(account.email).catch(() => []),
      getEvents('90d').catch(() => []),
      Promise.resolve(getStopKillerRobotsSignals() || [])
    ]);

    const seen = new Set();
    const verifiedCitations = [];
    for (const ev of [...curated, ...dbEvents]) {
      const cid = normalizeSignalId(ev?.id);
      if (!cid || seen.has(cid)) continue;
      seen.add(cid);
      const adm = computeAdmiraltyGrade(ev);
      verifiedCitations.push({
        signalId: cid,
        title: ev.title || '',
        severity: Number(ev.severity) || 2,
        location: ev.location || 'Global',
        source: ev.details?.source || ev.source || 'Sovereign OSINT',
        admiraltyGrade: adm.grade,
        admiraltyLabel: adm.label,
        timestamp: ev.original_post_time || ev.timestamp || null,
        url: ev.url || null,
        permalink: `https://app.sovdash.com/signal/${encodeURIComponent(cid)}`,
        sha256: computeContentHash(ev)
      });
      if (verifiedCitations.length >= 60) break;
    }

    const generatedAt = new Date().toISOString();
    const packHash = computeContentHash({
      id: `audit-pack-${wsId}-${generatedAt.slice(0, 13)}`,
      title: `Audit Pack ${verifiedCitations.length} citations ${auditLogs.length} events`
    });

    if (account.workspace) {
      recordAuditEvent({
        workspaceId: account.workspace.id,
        userEmail: account.email,
        eventType: 'audit_pack_exported',
        summary: `Exported Citation & Audit Pack (${format.toUpperCase()}, ${verifiedCitations.length} verified signals)`,
        metadata: { format, packHash }
      }).catch(() => {});
    }

    if (format === 'csv') {
      const headers = [
        'signalId', 'title', 'severity', 'admiraltyGrade', 'admiraltyLabel',
        'location', 'source', 'timestamp', 'sha256', 'url', 'permalink'
      ];
      const csv = [
        headers.join(','),
        ...verifiedCitations.map((c) => headers.map((h) => csvCell(c[h])).join(','))
      ].join('\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="sovereign-citation-audit-pack-${generatedAt.slice(0, 10)}.csv"`
        }
      });
    }

    if (format === 'markdown') {
      const md = [
        `# Verifiable Citation & Compliance Audit Pack`,
        `- **Workspace**: ${account.workspace?.name || account.email}`,
        `- **Tier**: ${account.entitlements.label}`,
        `- **Generated**: ${generatedAt}`,
        `- **Manifest SHA-256**: \`${packHash}\``,
        '',
        `## 1. Verified Signal Citations (${verifiedCitations.length})`,
        '| Severity | Admiralty | Title | Source | Timestamp | SHA-256 | Link |',
        '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
        ...verifiedCitations.slice(0, 35).map(
          (c) =>
            `| SEV-${c.severity} | ${c.admiraltyGrade} | ${String(c.title).replace(/\|/g, '/')} | ${String(c.source).replace(/\|/g, '/')} | ${String(c.timestamp || '').slice(0, 10)} | \`${c.sha256.slice(0, 12)}\` | [Verify](${c.url || c.permalink}) |`
        ),
        '',
        `## 2. Private Workspace Vault Provenance (${privateDocs.length} docs)`,
        ...(privateDocs.length
          ? privateDocs.map((d) => `- **${d.filename}** · ${d.wordCount} words · SHA-256 \`${d.sha256}\` · Uploaded ${String(d.uploadedAt || '').slice(0, 10)}`)
          : ['- None indexed yet.']),
        '',
        `## 3. Recent Workspace Audit Trail (${auditLogs.length} events)`,
        ...(auditLogs.length
          ? auditLogs.slice(0, 30).map((a) => `- \`${String(a.createdAt || '').slice(0, 19)}\` **${a.eventType}** (${a.userEmail}) — ${a.summary}`)
          : ['- No audit log events recorded yet.'])
      ].join('\n');

      return new NextResponse(md, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="sovereign-citation-audit-pack-${generatedAt.slice(0, 10)}.md"`
        }
      });
    }

    return NextResponse.json(
      {
        schemaVersion: '1.1',
        manifestSha256: packHash,
        generatedAt,
        workspace: {
          id: account.workspace?.id || null,
          name: account.workspace?.name || account.email,
          tier: account.tier,
          commercialLicense: account.entitlements.licenseScope
        },
        counts: {
          verifiedCitations: verifiedCitations.length,
          privateDocs: privateDocs.length,
          watchlists: watchlists.length,
          aiSessions: chatSessions.length,
          auditEvents: auditLogs.length
        },
        verifiedCitations,
        privateDocsProvenance: privateDocs.map((d) => ({
          id: d.id,
          filename: d.filename,
          wordCount: d.wordCount,
          sha256: d.sha256,
          uploadedAt: d.uploadedAt
        })),
        auditLog: auditLogs
      },
      {
        status: 200,
        headers: {
          'Content-Disposition': `attachment; filename="sovereign-citation-audit-pack-${generatedAt.slice(0, 10)}.json"`
        }
      }
    );
  } catch (error) {
    console.error('[/api/team/audit-pack GET] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

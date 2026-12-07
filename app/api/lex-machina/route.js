import { NextResponse } from 'next/server';
import {
  callLexMachinaTool,
  getLexMachinaServerInfo,
  LEX_ALLOWED_TOOLS,
  LEX_MACHINA_ENDPOINT,
  LEX_MACHINA_REPO_URL
} from '@/lib/lexMachinaClient';

export const dynamic = 'force-dynamic';

/**
 * Public read-only proxy from app.sovdash.com UI → Lex Machina edge MCP.
 * Keeps the browser off a cross-origin MCP endpoint, adds caching, and returns
 * an MCP "trace" so the UI can show the live JSON-RPC call.
 *
 * Soft per-instance IP limit (serverless instances are ephemeral, so this is a
 * best-effort abuse guard, not billing).
 */
const WINDOW_MS = 60 * 1000;
const MAX_PER_WINDOW = 30;
const MAX_VERIFY_PER_WINDOW = 8;
const hits = new Map(); // ip -> { start, count, verify }

function clientIp(request) {
  const xff = request.headers.get('x-forwarded-for') || '';
  return (xff.split(',')[0] || request.headers.get('x-real-ip') || 'unknown').trim();
}

function limited(ip, tool) {
  const now = Date.now();
  let rec = hits.get(ip);
  if (!rec || now - rec.start > WINDOW_MS) {
    rec = { start: now, count: 0, verify: 0 };
    hits.set(ip, rec);
  }
  rec.count += 1;
  if (tool === 'verify_citations') rec.verify += 1;
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  }
  return rec.count > MAX_PER_WINDOW || rec.verify > MAX_VERIFY_PER_WINDOW;
}

export async function GET() {
  try {
    const info = await getLexMachinaServerInfo();
    return NextResponse.json(
      {
        ...info,
        tools: [...LEX_ALLOWED_TOOLS],
        repo: LEX_MACHINA_REPO_URL,
        description:
          'SovDash consumes the Lex Machina v5.0 MCP server (110 primary global AI, data-center/energy, privacy, cyber, CCW/TPNW/IHL statutes across 90+ jurisdictions, 30 landmark court cases & ongoing litigation dossiers, 20 verified fact checks, bitemporal applicability, and ABA Opinion 512 verifier) over Streamable HTTP JSON-RPC 2.0.'
      },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, endpoint: LEX_MACHINA_ENDPOINT, error: err.message },
      { status: 502 }
    );
  }
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Expected JSON body { tool, args }.' }, { status: 400 });
  }
  const tool = String(body?.tool || '').trim();
  const args = body?.args && typeof body.args === 'object' ? body.args : {};

  if (!LEX_ALLOWED_TOOLS.has(tool)) {
    return NextResponse.json({ ok: false, error: `Unknown or disallowed tool "${tool}".` }, { status: 400 });
  }
  if (tool === 'verify_citations' && String(args.draft_text || '').trim().length < 10) {
    return NextResponse.json({ ok: false, error: 'draft_text is required (min 10 chars).' }, { status: 400 });
  }
  if (limited(clientIp(request), tool)) {
    return NextResponse.json(
      { ok: false, error: 'Too many Lex Machina requests — please wait a minute.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    );
  }

  try {
    const result = await callLexMachinaTool(tool, args);
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': tool === 'verify_citations' ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=1800',
        'X-MCP-Server': 'lex-machina'
      }
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        tool,
        error: err.message,
        trace: { server: 'lex-machina', endpoint: LEX_MACHINA_ENDPOINT, method: 'tools/call', tool, failed: true }
      },
      { status: 502 }
    );
  }
}

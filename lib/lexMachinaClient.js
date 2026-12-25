/**
 * Lex Machina MCP client — server-side Streamable HTTP JSON-RPC 2.0 client for the
 * live Lex Machina edge MCP (https://github.com/a-vip/lex-machina).
 *
 * SovDash consumes Lex Machina exactly as any third-party MCP client would
 * (initialize → tools/call), which makes it a real-world production showcase
 * of the MCP format: one verification engine, reused by Claude/Cursor users
 * AND embedded inside app.sovdash.com.
 */

export const LEX_MACHINA_ENDPOINT =
  process.env.LEX_MACHINA_MCP_URL || 'https://lex-machina.aviperera0.workers.dev/mcp';

export const LEX_MACHINA_REPO_URL = 'https://github.com/a-vip/lex-machina';

/** Read-only tools SovDash is allowed to call (all Lex Machina tools are read-only). */
export const LEX_ALLOWED_TOOLS = new Set([
  'list_instruments',
  'get_jurisdiction_brief',
  'get_provision',
  'diff_provisions',
  'blame_provision',
  'search_corpus',
  'get_citation_graph',
  'check_applicability',
  'verify_citations',
  'get_provenance_audit',
  'fact_check_legal_claim',
  'analyze_ai_case',
  'get_policy_tracker_status',
  'compare_jurisdictions'
]);

const DEFAULT_TIMEOUT_MS = 12000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 300;
const NON_CACHEABLE = new Set(['verify_citations']); // user-supplied draft text

const cache = new Map(); // key -> { at, value }
let rpcCounter = 0;

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  // refresh LRU position
  cache.delete(key);
  cache.set(key, hit);
  return hit.value;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
  while (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

/** Parse either a plain JSON body or an SSE (text/event-stream) body into a JSON-RPC message. */
function parseRpcBody(text, contentType = '') {
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error('Empty response from Lex Machina MCP.');
  if (contentType.includes('text/event-stream') || trimmed.startsWith('event:') || trimmed.startsWith('data:')) {
    const dataLines = trimmed
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    const last = dataLines[dataLines.length - 1];
    return JSON.parse(last);
  }
  return JSON.parse(trimmed);
}

async function rpc(method, params = {}, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const id = ++rpcCounter;
  const started = Date.now();
  try {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': 'SovDash-LexMachina-Client/1.0 (+https://app.sovdash.com)'
    };
    if (process.env.LEX_MACHINA_API_KEY) {
      headers.Authorization = `Bearer ${process.env.LEX_MACHINA_API_KEY}`;
    }
    const res = await fetch(LEX_MACHINA_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
      signal: controller.signal,
      cache: 'no-store'
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Lex Machina MCP HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    const msg = parseRpcBody(text, res.headers.get('content-type') || '');
    if (msg.error) {
      throw new Error(`Lex Machina MCP error ${msg.error.code}: ${msg.error.message}`);
    }
    return { result: msg.result, latencyMs: Date.now() - started, rpcId: id };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Lex Machina MCP timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Extract structured JSON (or raw text) from an MCP tools/call result. */
function unwrapToolResult(result) {
  const blocks = Array.isArray(result?.content) ? result.content : [];
  const text = blocks
    .filter((b) => b?.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('\n');
  if (result?.structuredContent && typeof result.structuredContent === 'object') {
    return { data: result.structuredContent, text };
  }
  try {
    return { data: JSON.parse(text), text };
  } catch {
    return { data: null, text };
  }
}

/**
 * Call a Lex Machina tool. Returns:
 * { ok, tool, data, text, trace: { server, method, tool, args, latencyMs, cached, rpcId, at } }
 */
export async function callLexMachinaTool(tool, args = {}, opts = {}) {
  const name = String(tool || '').trim();
  if (!LEX_ALLOWED_TOOLS.has(name)) {
    throw new Error(`Tool "${name}" is not an allowed Lex Machina read-only tool.`);
  }
  const safeArgs = sanitizeArgs(args);
  const cacheKey = `${name}:${JSON.stringify(safeArgs)}`;
  const at = new Date().toISOString();

  if (!NON_CACHEABLE.has(name)) {
    const hit = cacheGet(cacheKey);
    if (hit) {
      return {
        ...hit,
        trace: { ...hit.trace, cached: true, latencyMs: 0, at }
      };
    }
  }

  const { result, latencyMs, rpcId } = await rpc(
    'tools/call',
    { name, arguments: safeArgs },
    { timeoutMs: opts.timeoutMs || DEFAULT_TIMEOUT_MS }
  );
  const { data, text } = unwrapToolResult(result);
  const payload = {
    ok: !result?.isError,
    tool: name,
    data,
    text: data ? undefined : text,
    trace: {
      server: 'lex-machina',
      endpoint: LEX_MACHINA_ENDPOINT,
      method: 'tools/call',
      tool: name,
      args: summarizeArgs(safeArgs),
      latencyMs,
      cached: false,
      rpcId,
      at
    }
  };
  if (!NON_CACHEABLE.has(name) && payload.ok) cacheSet(cacheKey, payload);
  return payload;
}

/** Lightweight health check used by the UI status chip. */
export async function getLexMachinaServerInfo() {
  const hit = cacheGet('__serverinfo');
  if (hit) return hit;
  const { result, latencyMs } = await rpc(
    'initialize',
    {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'sovdash', version: '1.0.0' }
    },
    { timeoutMs: 5000 }
  );
  const info = {
    ok: true,
    serverInfo: result?.serverInfo || null,
    protocolVersion: result?.protocolVersion || null,
    latencyMs,
    endpoint: LEX_MACHINA_ENDPOINT
  };
  cacheSet('__serverinfo', info);
  return info;
}

function sanitizeArgs(args) {
  const out = {};
  for (const [k, v] of Object.entries(args || {})) {
    if (!/^[a-z_]{1,40}$/.test(k)) continue;
    if (v == null) continue;
    if (typeof v === 'string') {
      const max = k === 'draft_text' ? 12000 : (k === 'claim' || k === 'issue_or_scenario' ? 1200 : 300);
      out[k] = v.slice(0, max);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return out;
}

function summarizeArgs(args) {
  const out = {};
  for (const [k, v] of Object.entries(args)) {
    out[k] = typeof v === 'string' && v.length > 80 ? `${v.slice(0, 77)}… (${v.length} chars)` : v;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Statute reference mapping: SovDash text → Lex Machina provision ids */
/* ------------------------------------------------------------------ */

const INSTRUMENT_PATTERNS = [
  { re: /\b(eu\s+)?ai\s+act\b|regulation\s*\(eu\)\s*2024\/1689/i, path: 'eu/ai-act' },
  { re: /\bgdpr\b|regulation\s*\(eu\)\s*2016\/679/i, path: 'eu/gdpr' },
  { re: /\bdigital\s+services\s+act\b|\bdsa\b|2022\/2065/i, path: 'eu/dsa' },
  { re: /\beu\s+data\s+act\b|2023\/2854/i, path: 'eu/data-act' },
  { re: /\bproduct\s+liability\s+directive\b|2024\/2853/i, path: 'eu/product-liability' },
  { re: /\bcyber\s+resilience\s+act\b|\bcra\b|2024\/2847/i, path: 'eu/cyber/cra' },
  { re: /\bnis\s?2\b|2022\/2555/i, path: 'eu/cyber/nis2' },
  { re: /\bdora\b|2022\/2554/i, path: 'eu/cyber/dora' },
  { re: /\btpnw\b|treaty\s+on\s+the\s+prohibition\s+of\s+nuclear\s+weapons/i, path: 'ihl/tpnw' },
  { re: /\bccw\b|certain\s+conventional\s+weapons/i, path: 'ihl/ccw-convention' },
  { re: /\brome\s+statute\b/i, path: 'ihl/rome-statute' },
  { re: /\biccpr\b|civil\s+and\s+political\s+rights/i, path: 'un/iccpr-and-ungps' },
  { re: /\badditional\s+protocol\s+ii\b|\bap\s*ii\b/i, path: 'ihl/additional-protocol-ii' },
  { re: /\badditional\s+protocol\s+i\b|\bap\s*i\b|\bgeneva\s+convention/i, path: 'ihl/geneva-conventions' },
  { re: /\bcets\s*(?:no\.?\s*)?225\b|council\s+of\s+europe\s+(?:framework\s+)?convention\s+on\s+ai/i, path: 'coe/ai-convention' },
  { re: /\bbudapest\s+convention\b|\bets\s*185\b/i, path: 'coe/budapest-convention' },
  { re: /\bhanoi\s+convention\b|un\s+cybercrime\s+convention|a\/res\/79\/243/i, path: 'un/cybercrime-convention' },
  { re: /\bindia\s+dpdp\b|\bdpdp\s+act\b/i, path: 'national/in/dpdp-and-ai' },
  { re: /\bpipl\b|personal\s+information\s+protection\s+law/i, path: 'national/cn/pipl-dsl-data-laws' },
  { re: /\blgpd\b/i, path: 'national/br/lgpd-privacy' },
  { re: /\bpopia\b/i, path: 'national/za/popia-and-ai' },
  { re: /\bndpa\b/i, path: 'national/ng/ndpa-and-ai' },
  { re: /\bpipa\b/i, path: 'national/kr/pipa-privacy' },
  { re: /\bappi\b/i, path: 'national/jp/appi-privacy' },
  { re: /\bfadp\b/i, path: 'national/ch/fadp-and-ai' },
  { re: /\btraiga\b|\bhb\s*149\b/i, path: 'national/us/state-ai-laws' },
  { re: /\bccpa\b|\bcpra\b|\bsb\s*53\b/i, path: 'national/us/california-privacy-ai' },
  { re: /\bonline\s+safety\s+act\b|\buk\s+gdpr\b|\bdpa\s+2018\b/i, path: 'national/uk/dpa-and-online-safety' },
  { re: /\bduaa\b|data\s*\(use\s+and\s+access\)\s+act/i, path: 'national/uk/ai-governance' },
  { re: /\beed\b|energy\s+efficiency\s+directive|2023\/1791/i, path: 'eu/datacenter/eed-2023' },
  { re: /2024\/1364|data\s+cent(?:er|re)\s+sustainability/i, path: 'eu/datacenter/sustainability-reg-2024' },
  { re: /\bdigital\s+markets\s+act\b|\bdma\b|2022\/1925/i, path: 'eu/dma' },
  { re: /\bdata\s+governance\s+act\b|\bdga\b|2022\/868/i, path: 'eu/dga' },
  { re: /\bcer\s+directive\b|critical\s+entities\s+resilience|2022\/2557/i, path: 'eu/cyber/cer' },
  { re: /\btake\s+it\s+down\b|119-12|\bsb\s*243\b|companion\s+chatbot/i, path: 'national/us/take-it-down-and-companions' },
  { re: /\benergieeffizienzgesetz\b|\benefg\b/i, path: 'national/datacenter/global-dc-laws' },
  { re: /\bkvkk\b|6698\b/i, path: 'national/tr/kvkk-and-ai' },
  { re: /\bsri\s+lanka\s+pdpa\b/i, path: 'national/lk/pdpa-2022' },
  { re: /\braise\s+act\b|ny\s+raise/i, path: 'national/us/ny-raise-act' },
  { re: /\bgpqi\s+code|\bgpqi\b|\bgpai\s+code\s+of\s+practice\b/i, path: 'eu/gpai-code-of-practice' },
  { re: /\blaw\s+(?:no\.?\s*)?132\/2025\b|italy\s+ai\s+law/i, path: 'national/it/ai-law-132-2025' },
  { re: /\b134\/2025\/qh15\b|vietnam\s+ai\s+law/i, path: 'national/vn/ai-law-134-2025' },
  { re: /\b115-2025-pcm\b|\blaw\s+(?:no\.?\s*)?32314\b/i, path: 'national/pe/ai-decree-115-2025' },
  { re: /\btaiwan\s+(?:ai\s+|artificial\s+intelligence\s+)?basic\s+act\b/i, path: 'national/tw/ai-basic-act-2026' },
  { re: /\bdpdp\s+rules\b/i, path: 'national/in/dpdp-rules-2025-and-ai' },
  { re: /\bdanish\s+copyright\s+act\b|denmark\s+deepfake/i, path: 'national/dk/deepfake-copyright-act' }
];

function pad3(n) {
  return String(parseInt(n, 10)).padStart(3, '0');
}

/**
 * Find up to `limit` statute references like "Article 50 of the EU AI Act" or
 * "AI Act Art. 5" in free text, returning Lex Machina get_provision arguments.
 */
export function extractProvisionRefs(text, limit = 3) {
  const src = String(text || '');
  const refs = [];
  const seen = new Set();
  const articleRe = /\b(?:article|art\.?)\s*(\d{1,3})(?:\s*\(\d+\))?/gi;
  let m;
  while ((m = articleRe.exec(src)) && refs.length < limit) {
    const winStart = Math.max(0, m.index - 80);
    const windowText = src.slice(winStart, m.index + m[0].length + 60);
    const articlePos = m.index - winStart;
    // Pick the instrument mention closest to the article reference.
    let inst = null;
    let bestDist = Infinity;
    for (const p of INSTRUMENT_PATTERNS) {
      const re = new RegExp(p.re.source, 'gi');
      let im;
      while ((im = re.exec(windowText))) {
        const dist = Math.abs(im.index - articlePos);
        if (dist < bestDist) {
          bestDist = dist;
          inst = p;
        }
        if (im[0].length === 0) re.lastIndex++;
      }
    }
    if (!inst) continue;
    const provision = `articles/article-${pad3(m[1])}.md`;
    const key = `${inst.path}|${provision}`;
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push({ instrument_path: inst.path, provision, label: `${m[0].trim()} (${inst.path})` });
  }
  return refs;
}

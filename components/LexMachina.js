'use client';

/**
 * Lex Machina UI — showcases the Lex Machina MCP server running inside SovDash.
 *
 *  - <McpTraceStrip />          live JSON-RPC trace of each MCP call (server, tool, args, latency)
 *  - <LexMachinaVerifyButton /> verify an Ask SovDash answer's statutory citations (ABA Op. 512)
 *  - <LexMachinaExplorer />     primary text + applicability + legislative redline for a jurisdiction
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, ChevronDown, ChevronRight, Check, X, Search } from 'lucide-react';

const REPO_URL = 'https://github.com/a-vip/lex-machina';

/** SovDash jurisdiction slug → Lex Machina v8.0 instrument paths (255+ instruments, 141 court cases, 106+ jurisdictions). */
export const LEX_INSTRUMENTS_BY_JURISDICTION = {
  eu: ['eu/ai-act', 'eu/gpai-code-of-practice', 'eu/ai-act-implementing-2026', 'eu/gdpr', 'eu/dsa', 'eu/dma', 'eu/dga', 'eu/data-act', 'eu/product-liability', 'eu/datacenter/eed-2023', 'eu/datacenter/sustainability-reg-2024', 'eu/cyber/cra', 'eu/cyber/cra-guidance-2026', 'eu/cyber/nis2', 'eu/cyber/dora', 'eu/cyber/cer', 'caselaw/cjeu/schufa-c-634-21', 'caselaw/cjeu/schrems-v-meta-c-446-21', 'caselaw/cjeu/lindenapotheke-c-21-23', 'caselaw/cjeu/dun-bradstreet-c-203-22', 'caselaw/eu/ai-data-privacy-enforcement-2024-2026', 'caselaw/cjeu/ai-act-preliminary-references'],
  us: ['national/us/ny-raise-act', 'national/us/nist-ai-rmf', 'national/us/state-ai-laws', 'national/us/california-privacy-ai', 'national/us/take-it-down-and-companions', 'national/us/bis-ai-export-controls', 'national/us/ny-utah-illinois-ai', 'national/us/dod-3000-09', 'caselaw/us/thomson-reuters-v-ross-3rd-cir-2026', 'caselaw/us/bartz-v-anthropic-settlement-2026', 'caselaw/us/kadrey-v-meta-2025-2026', 'caselaw/us/raw-story-v-openai-2nd-cir-2026', 'caselaw/us/umg-suno-udio-ai-music-2025-2026', 'caselaw/us/ai-companions-and-safety', 'caselaw/us/ai-radicalisation-and-section-230', 'caselaw/us/ai-cybersecurity-and-scraping', 'caselaw/us/nyt-v-openai-2025', 'caselaw/us/lokken-v-unitedhealth-ai-2025', 'caselaw/global/ai-datacenter-energy-water-litigation', 'caselaw/us/ai-copyright-and-liability'],
  'us-ca': ['national/us/california-privacy-ai', 'national/us/take-it-down-and-companions', 'national/us/state-ai-laws', 'caselaw/us/bartz-v-anthropic-settlement-2026', 'caselaw/us/kadrey-v-meta-2025-2026', 'caselaw/us/ai-companions-and-safety', 'caselaw/us/ai-copyright-and-liability'],
  'us-co': ['national/us/state-ai-laws', 'national/us/nist-ai-rmf'],
  'us-tx': ['national/us/state-ai-laws', 'national/us/nist-ai-rmf'],
  'us-ny': ['national/us/ny-raise-act', 'national/us/ny-utah-illinois-ai', 'national/us/nist-ai-rmf', 'caselaw/us/raw-story-v-openai-2nd-cir-2026', 'caselaw/us/nyt-v-openai-2025', 'caselaw/us/umg-suno-udio-ai-music-2025-2026', 'caselaw/us/ai-copyright-and-liability'],
  gb: ['national/uk/ai-governance', 'national/uk/dpa-and-online-safety', 'caselaw/gb/ico-v-clearview-ai-2025', 'caselaw/uk/getty-v-stability-ai-2025', 'caselaw/uk/bridges-v-south-wales-police', 'coe/ai-convention'],
  uk: ['national/uk/ai-governance', 'national/uk/dpa-and-online-safety', 'caselaw/gb/ico-v-clearview-ai-2025', 'caselaw/uk/getty-v-stability-ai-2025', 'caselaw/uk/bridges-v-south-wales-police', 'coe/ai-convention'],
  cn: ['national/cn/cac-ai-measures', 'national/cn/pipl-dsl-data-laws', 'caselaw/cn/beijing-internet-court-ai-2025-2026'],
  sg: ['national/sg/agentic-ai-governance', 'national/sg/pdpa-and-ai', 'national/datacenter/global-dc-laws', 'intl/oecd-unesco-asean-ai'],
  kr: ['national/kr/ai-basic-act', 'national/kr/pipa-privacy'],
  jp: ['national/jp/ai-promotion-act', 'national/jp/appi-privacy'],
  br: ['national/br/lgpd-privacy', 'national/br/ai-bill-pl2338'],
  in: ['national/in/dpdp-rules-2025-and-ai', 'national/in/dpdp-and-ai', 'caselaw/in/ani-media-v-openai-delhi-hc-2026', 'standards/iso-iec-42001'],
  ca: ['national/ca/privacy-and-ai', 'caselaw/global/ai-hallucination-and-chatbot-liability', 'coe/ai-convention'],
  au: ['national/au/national-ai-plan-and-mou', 'national/au/privacy-and-ai', 'standards/iso-iec-42001'],
  nz: ['national/nz/privacy-and-ai', 'intl/oecd-unesco-asean-ai'],
  vn: ['national/vn/ai-law-134-2025', 'national/vn/ai-and-data-law', 'intl/oecd-unesco-asean-ai'],
  id: ['national/id/pdp-and-ai', 'intl/oecd-unesco-asean-ai'],
  my: ['national/my/pdpa-and-ai', 'intl/oecd-unesco-asean-ai'],
  ph: ['national/ph/privacy-and-ai', 'intl/oecd-unesco-asean-ai'],
  th: ['national/th/pdpa-and-ai', 'intl/oecd-unesco-asean-ai'],
  tw: ['national/tw/ai-basic-act-2026', 'national/tw/ai-and-privacy'],
  cl: ['national/cl/data-and-ai'],
  pe: ['national/pe/ai-decree-115-2025', 'national/pe/ai-law-31814'],
  co: ['national/latam/ai-and-privacy'],
  mx: ['national/latam/ai-and-privacy'],
  ar: ['national/latam/ai-and-privacy'],
  cr: ['national/latam/ai-and-privacy'],
  uy: ['national/latam-extra/uy-ec-pa-do-py'],
  ec: ['national/latam-extra/uy-ec-pa-do-py'],
  ch: ['national/ch/fadp-and-ai', 'coe/ai-convention'],
  it: ['national/it/ai-law-132-2025', 'national/eu-member-states/national-ai-laws', 'caselaw/eu/ai-data-privacy-enforcement-2024-2026', 'eu/ai-act', 'eu/gdpr'],
  fr: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/la-quadrature-du-net-c-511-18'],
  de: ['national/eu-member-states/national-ai-laws', 'national/datacenter/global-dc-laws', 'caselaw/de/gema-v-openai-2025', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/lindenapotheke-c-21-23', 'caselaw/cjeu/breyer-c-582-14', 'caselaw/cjeu/schufa-c-634-21'],
  es: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/google-spain-c-131-12'],
  nl: ['national/eu-member-states/national-ai-laws', 'caselaw/eu/ai-data-privacy-enforcement-2024-2026', 'caselaw/global/ai-datacenter-energy-water-litigation', 'eu/ai-act', 'eu/gdpr', 'caselaw/nl/njcm-v-netherlands-syri'],
  ie: ['national/eu-member-states/national-ai-laws', 'caselaw/global/ai-datacenter-energy-water-litigation', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/schrems-ii-c-311-18', 'caselaw/cjeu/digital-rights-ireland-c-293-12'],
  at: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/schrems-v-meta-c-446-21', 'caselaw/cjeu/dun-bradstreet-c-203-22', 'caselaw/cjeu/oesterreichische-post-c-300-21'],
  pl: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr', 'caselaw/cjeu/ai-act-preliminary-references'],
  dk: ['national/dk/deepfake-copyright-act', 'national/europe-extra/ai-and-deepfake-laws', 'eu/ai-act', 'eu/gdpr'],
  se: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr'],
  fi: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr'],
  ee: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr'],
  no: ['national/eu-member-states/national-ai-laws', 'eu/ai-act', 'eu/gdpr', 'coe/ai-convention'],
  ua: ['national/eu-member-states/national-ai-laws', 'coe/budapest-convention', 'ihl/geneva-conventions'],
  tr: ['national/tr/kvkk-and-ai'],
  hk: ['national/hk/pdpo-and-ai'],
  lk: ['national/lk/pdpa-2022'],
  ae: ['national/ae/pdpl-and-ai'],
  sa: ['national/sa/pdpl-and-ai'],
  il: ['national/il/privacy-and-ai', 'caselaw/icj/ihl-and-genocide-obligations'],
  qa: ['national/mena/data-and-ai'],
  om: ['national/mena/data-and-ai'],
  eg: ['national/mena/data-and-ai'],
  ma: ['national/mena/data-and-ai'],
  jo: ['national/mena-extra/bh-jo-kw-tn'],
  za: ['national/za/popia-and-ai', 'intl/african-union/malabo-and-ai', 'caselaw/icj/ihl-and-genocide-obligations'],
  ke: ['national/ke/dpa-and-ai', 'intl/african-union/malabo-and-ai'],
  ng: ['national/ng/ndpa-and-ai', 'intl/african-union/malabo-and-ai'],
  et: ['national/africa-extra/et-ug-tz-sn-bw', 'intl/african-union/malabo-and-ai'],
  rw: ['intl/african-union/malabo-and-ai'],
  gh: ['intl/african-union/malabo-and-ai'],
  'au-continent': ['intl/african-union/malabo-and-ai', 'national/africa-extra/et-ug-tz-sn-bw', 'national/za/popia-and-ai', 'national/ke/dpa-and-ai', 'national/ng/ndpa-and-ai'],
  kz: ['national/central-south-asia/ai-and-data'],
  uz: ['national/central-south-asia/ai-and-data'],
  pk: ['national/central-south-asia/ai-and-data'],
  bd: ['national/central-south-asia/ai-and-data'],
  coe: ['coe/ai-convention', 'coe/budapest-convention', 'caselaw/echr/glukhin-v-russia'],
  un: ['un/ai-governance', 'un/cybercrime-convention', 'un/ccw-laws', 'ihl/ccw-convention', 'ihl/tpnw', 'ihl/rome-statute', 'un/iccpr-and-ungps', 'ihl/geneva-conventions', 'caselaw/icj/nuclear-weapons-1996', 'intl/oecd-unesco-asean-ai']
};

export const LEX_DEFAULT_INSTRUMENTS = [
  'eu/ai-act',
  'eu/gpai-code-of-practice',
  'national/us/ny-raise-act',
  'national/it/ai-law-132-2025',
  'national/vn/ai-law-134-2025',
  'national/in/dpdp-rules-2025-and-ai',
  'national/tw/ai-basic-act-2026',
  'eu/datacenter/eed-2023',
  'eu/gdpr',
  'national/us/take-it-down-and-companions',
  'national/uk/dpa-and-online-safety',
  'national/kr/ai-basic-act',
  'ihl/tpnw',
  'ihl/ccw-convention',
  'caselaw/us/thomson-reuters-v-ross-3rd-cir-2026',
  'caselaw/us/bartz-v-anthropic-settlement-2026',
  'caselaw/in/ani-media-v-openai-delhi-hc-2026',
  'caselaw/us/raw-story-v-openai-2nd-cir-2026',
  'caselaw/us/ai-companions-and-safety',
  'caselaw/uk/getty-v-stability-ai-2025',
  'caselaw/cjeu/schrems-v-meta-c-446-21'
];

export async function callLex(tool, args) {
  const res = await fetch('/api/lex-machina', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, args })
  });
  const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || json.ok === false) {
    const err = new Error(json.error || `Lex Machina request failed (HTTP ${res.status})`);
    err.trace = json.trace;
    throw err;
  }
  return json;
}

const chip = (color) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: '1px 6px',
  borderRadius: '4px',
  fontSize: '9.5px',
  fontWeight: 700,
  letterSpacing: '0.02em',
  border: `1px solid ${color}55`,
  background: `${color}1f`,
  color
});

const btn = (active = false) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  padding: '4px 9px',
  borderRadius: '6px',
  border: `1px solid ${active ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
  background: active ? 'var(--sov-accent-soft)' : 'transparent',
  color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer'
});

/* ------------------------------------------------------------------ */
/* MCP trace                                                           */
/* ------------------------------------------------------------------ */

export function McpTraceStrip({ traces = [] }) {
  const [open, setOpen] = useState(false);
  if (!traces.length) return null;
  const last = traces[traces.length - 1];
  return (
    <div
      style={{
        border: '1px dashed var(--sov-border)',
        borderRadius: '7px',
        padding: '5px 8px',
        fontSize: '10.5px',
        fontFamily: 'var(--font-jetbrains-fallback, monospace)',
        color: 'var(--sov-muted)',
        background: 'var(--sov-panel-bg)'
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', width: '100%' }}
        title="Live Model Context Protocol calls made by SovDash"
      >
        {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
        <span style={{ color: 'var(--sov-accent)', fontWeight: 700 }}>MCP</span>
        <span>
          {traces.length} call{traces.length === 1 ? '' : 's'} · last: {last.server || 'lex-machina'}/{last.tool}{' '}
          {last.failed ? '✗ failed' : last.cached ? '· cached' : `· ${last.latencyMs ?? '?'}ms`}
        </span>
      </button>
      {open && (
        <div style={{ marginTop: '5px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {traces.map((t, i) => (
            <div key={i} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
              <span style={{ color: 'var(--sov-text)' }}>→ {t.method || 'tools/call'}</span> {t.tool}(
              {JSON.stringify(t.args || {})}) <span style={{ opacity: 0.8 }}>@ {t.endpoint || 'lex-machina edge'}</span>{' '}
              {t.failed ? '✗' : t.cached ? '(cache)' : `${t.latencyMs}ms`}
            </div>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer" style={{ color: 'var(--sov-accent)' }}>
            Use this MCP server in Claude / Cursor →
          </a>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Citation verifier                                                   */
/* ------------------------------------------------------------------ */

const VERDICT_COLORS = {
  VERIFIED: '#10b981',
  ENFORCEABLE: '#10b981',
  REVOKED_STATUTE_CITED_AS_ACTIVE: '#ef4444',
  REVOKED: '#ef4444',
  NOT_FOUND: '#ef4444',
  PENDING: '#f59e0b'
};

function verdictColor(v) {
  const key = String(v || '').toUpperCase();
  if (VERDICT_COLORS[key]) return VERDICT_COLORS[key];
  if (key.includes('VERIF') || key.includes('PASS') || key.includes('MATCH')) return '#10b981';
  if (key.includes('PEND') || key.includes('NOT_YET') || key.includes('WARN')) return '#f59e0b';
  return '#ef4444';
}

export function LexMachinaVerifyButton({ text }) {
  const [state, setState] = useState({ status: 'idle' });

  const run = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const json = await callLex('verify_citations', {
        draft_text: String(text || '').slice(0, 12000),
        as_of_date: new Date().toISOString().slice(0, 10)
      });
      setState({ status: 'done', data: json.data || {}, trace: json.trace });
    } catch (err) {
      setState({ status: 'error', error: err.message, trace: err.trace });
    }
  }, [text]);

  if (state.status === 'idle') {
    return (
      <button type="button" onClick={run} style={btn(false)} title="Check statutory citations against primary law via the Lex Machina MCP server">
        ⚖ Verify citations · Lex Machina
      </button>
    );
  }
  if (state.status === 'loading') {
    return (
      <span style={{ ...btn(true), cursor: 'default' }}>
        <Loader2 size={11} className="animate-spin" /> Calling Lex Machina MCP…
      </span>
    );
  }

  const d = state.data || {};
  const checks = Array.isArray(d.citation_checks) ? d.citation_checks : [];
  const quotes = Array.isArray(d.quote_checks) ? d.quote_checks : [];
  const warnings = Array.isArray(d.warnings) ? d.warnings : [];
  const passed = state.status === 'done' && !d.citations_failed && !warnings.length;
  const overall = d.aba_formal_opinion_512_audit || (passed ? 'PASS' : 'REVIEW');

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '5px',
        padding: '8px 9px',
        borderRadius: '8px',
        border: '1px solid var(--sov-border)',
        background: 'var(--sov-panel-bg)',
        fontSize: '11px',
        color: 'var(--sov-text)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: '11px' }}>⚖ Lex Machina citation audit</strong>
        {state.status === 'error' ? (
          <span style={chip('#ef4444')}>UNAVAILABLE</span>
        ) : (
          <span style={chip(passed ? '#10b981' : '#f59e0b')}>
            {passed ? <Check size={10} /> : <X size={10} />} {String(overall).replace(/_/g, ' ')}
          </span>
        )}
      </div>

      {state.status === 'error' && <div style={{ color: 'var(--sov-muted)' }}>{state.error}</div>}

      {state.status === 'done' && checks.length === 0 && quotes.length === 0 && (
        <div style={{ color: 'var(--sov-muted)' }}>
          No statutory or judicial citations detected in this answer (Lex Machina + SovDash Case Law Engine check statutes like “Article 50 of the EU AI Act”, “GDPR Art. 22”, and verified court precedents like “Schrems II”, “Girardi v. Emotiv”, “Puttaswamy”).
        </div>
      )}

      {checks.map((c, i) => (
        <div key={`c${i}`} style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={chip(verdictColor(c.verdict))}>{String(c.verdict || '?').replace(/_/g, ' ')}</span>
          <span style={{ fontWeight: c.verdict === 'VERIFIED_CASE_LAW' ? 700 : 500 }}>{c.citation_match}</span>
          {c.court && (
            <span style={{ color: 'var(--sov-muted)', fontSize: '10px' }}>· {c.court}</span>
          )}
          {c.authority_score && (
            <span style={{ fontSize: '9.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#fbbf24', fontWeight: 700 }}>
              AUTH {c.authority_score}
            </span>
          )}
          {c.bitemporal_status && (
            <span style={{ color: 'var(--sov-muted)', fontSize: '10px' }}>· {String(c.bitemporal_status).replace(/_/g, ' ').toLowerCase()}</span>
          )}
          {c.source_url && (
            <a
              href={c.source_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--sov-accent)', fontSize: '10px', fontWeight: 700, textDecoration: 'none' }}
            >
              Official Court File ↗
            </a>
          )}
        </div>
      ))}

      {quotes.map((q, i) => (
        <div key={`q${i}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
          <span style={chip(verdictColor(q.verdict))}>{String(q.verdict || 'QUOTE').replace(/_/g, ' ')}</span>
          <span style={{ fontStyle: 'italic' }}>“{String(q.quote || q.text || '').slice(0, 140)}”</span>
        </div>
      ))}

      {warnings.map((w, i) => (
        <div key={`w${i}`} style={{ color: '#f59e0b', lineHeight: 1.4 }}>
          ⚠ {w}
        </div>
      ))}

      {d.confidence_calibration && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' }}>
          <span style={chip(d.confidence_calibration.abstention_recommended ? '#ef4444' : '#10b981')}>
            {String(d.confidence_calibration.tier || 'CALIBRATED').replace(/_/g, ' ')}
          </span>
          {d.plain_english_summary && (
            <span style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>{d.plain_english_summary}</span>
          )}
        </div>
      )}

      {Array.isArray(d.claim_level_audit) && d.claim_level_audit.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', borderTop: '1px solid var(--sov-border)', paddingTop: '5px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--sov-muted)' }}>ATOMIC CLAIM-LEVEL AUDIT ({d.claim_level_audit.length})</span>
          {d.claim_level_audit.slice(0, 6).map((cl, i) => (
            <div key={`cl${i}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', fontSize: '10.5px' }}>
              <span style={chip(verdictColor(cl.status === 'SUPPORTED_BY_PRIMARY' ? 'VERIFIED' : (cl.status === 'CONTRADICTED_OR_STALE' ? 'REVOKED' : 'PENDING')))}>
                {String(cl.status || '').replace(/_/g, ' ')}
              </span>
              <span style={{ color: 'var(--sov-text)', lineHeight: 1.35 }}>{String(cl.claim_text || '').slice(0, 140)}</span>
            </div>
          ))}
        </div>
      )}

      {state.trace && <McpTraceStrip traces={[state.trace]} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Primary-law explorer                                                */
/* ------------------------------------------------------------------ */

function stripMarkdownMeta(md) {
  // Remove the metadata bullet header Lex Machina prepends; keep heading + body.
  return String(md || '')
    .split('\n')
    .filter((l) => !/^- \*\*(Instrument|Stage|Document Symbol|Akoma Ntoso eId|Provenance Mode|Institutional Author)\*\*/.test(l))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function LexMachinaExplorer({ jurisdiction = '', defaultArticle = '', onlyIfMapped = false }) {
  const isMapped = Boolean(LEX_INSTRUMENTS_BY_JURISDICTION[String(jurisdiction || '').toLowerCase()]);
  if (onlyIfMapped && !isMapped) return null;
  return <LexMachinaExplorerInner jurisdiction={jurisdiction} defaultArticle={defaultArticle} />;
}

function LexMachinaExplorerInner({ jurisdiction = '', defaultArticle = '' }) {
  const instrumentPaths = useMemo(() => {
    const slug = String(jurisdiction || '').toLowerCase();
    return LEX_INSTRUMENTS_BY_JURISDICTION[slug] || LEX_DEFAULT_INSTRUMENTS;
  }, [jurisdiction]);

  const [catalog, setCatalog] = useState({}); // path -> instrument meta
  const [instrument, setInstrument] = useState(instrumentPaths[0]);
  const [article, setArticle] = useState(defaultArticle || (instrumentPaths[0] === 'eu/ai-act' ? '50' : '1'));
  const [mode, setMode] = useState('text'); // text | applicability | redline | search | compare | tracker
  const [compareTopic, setCompareTopic] = useState('frontier_compute');
  const [copiedCite, setCopiedCite] = useState(false);
  const [corpusQuery, setCorpusQuery] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [traces, setTraces] = useState([]);

  const filteredInstrumentPaths = useMemo(() => {
    const q = corpusQuery.trim().toLowerCase();
    if (!q) return instrumentPaths;
    const allPaths = Object.keys(catalog).length ? Object.keys(catalog) : instrumentPaths;
    const matches = allPaths.filter((p) => {
      const m = catalog[p];
      return `${p} ${m?.short_title || ''} ${m?.title || ''} ${m?.jurisdiction || ''}`.toLowerCase().includes(q);
    });
    return matches.length ? matches : instrumentPaths;
  }, [corpusQuery, instrumentPaths, catalog]);

  useEffect(() => {
    setInstrument(instrumentPaths[0]);
  }, [instrumentPaths]);

  useEffect(() => {
    let cancelled = false;
    callLex('list_instruments', {})
      .then((json) => {
        if (cancelled) return;
        const map = {};
        for (const inst of json.data?.instruments || []) map[inst.path] = inst;
        setCatalog(map);
        setTraces((t) => [...t, json.trace].slice(-8));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const meta = catalog[instrument];
  const versions = Array.isArray(meta?.versions) ? meta.versions : [];
  const substantiveVersions = versions.filter((v) => !v.patch_mode);
  const provision = `articles/article-${String(parseInt(article, 10) || 1).padStart(3, '0')}.md`;

  const run = useCallback(
    async (nextMode = mode) => {
      setMode(nextMode);
      setLoading(true);
      setError('');
      setResult(null);
      try {
        let json;
        if (nextMode === 'search') {
          const q = corpusQuery.trim();
          if (q.length < 2) throw new Error('Enter at least 2 characters to search primary law & case law.');
          json = await callLex('search_corpus', {
            query: q,
            ...(jurisdiction ? { jurisdiction } : {})
          });
        } else if (nextMode === 'compare') {
          const base = String(jurisdiction || 'eu').toLowerCase();
          const peers = Array.from(new Set([base, 'eu', 'us-ca', 'us-ny', 'kr'])).slice(0, 4);
          json = await callLex('compare_jurisdictions', {
            jurisdictions: peers,
            ...(compareTopic ? { topic: compareTopic } : {}),
            as_of_date: new Date().toISOString().slice(0, 10)
          });
        } else if (nextMode === 'tracker') {
          json = await callLex('get_policy_tracker_status', {
            ...(jurisdiction ? { country: jurisdiction } : {}),
            limit: 15
          });
        } else if (nextMode === 'applicability') {
          json = await callLex('check_applicability', {
            instrument_path: instrument,
            provision,
            as_of_date: new Date().toISOString().slice(0, 10)
          });
        } else if (nextMode === 'redline') {
          const redlineVers = substantiveVersions.length >= 2 ? substantiveVersions : versions;
          if (redlineVers.length < 2) throw new Error('This instrument has a single tracked stage — no legislative redline available.');
          json = await callLex('diff_provisions', {
            instrument_path: instrument,
            provision,
            stage_a: redlineVers[0].stage,
            stage_b: redlineVers[redlineVers.length - 1].stage
          });
        } else {
          json = await callLex('get_provision', { instrument_path: instrument, provision });
        }
        setResult(json.data || { raw: json.text });
        setTraces((t) => [...t, json.trace].slice(-8));
      } catch (err) {
        setError(err.message);
        if (err.trace) setTraces((t) => [...t, err.trace].slice(-8));
      } finally {
        setLoading(false);
      }
    },
    [instrument, provision, mode, versions, substantiveVersions, corpusQuery, jurisdiction, compareTopic]
  );

  const inputStyle = {
    padding: '5px 8px',
    borderRadius: '6px',
    border: '1px solid var(--sov-border)',
    background: 'var(--sov-card-bg)',
    color: 'var(--sov-text)',
    fontSize: '12px'
  };

  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '14px',
        borderRadius: '12px',
        border: '1px solid var(--sov-border)',
        background: 'var(--sov-card-bg)',
        color: 'var(--sov-text)',
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '13px', fontWeight: 700 }}>⚖ Primary Law Explorer</div>
          <div style={{ fontSize: '11px', color: 'var(--sov-muted)', maxWidth: '640px', lineHeight: 1.45 }}>
            Verbatim statutory text, in-force status and legislative redlines served live by the{' '}
            <a href={REPO_URL} target="_blank" rel="noreferrer" style={{ color: 'var(--sov-accent)' }}>
              Lex Machina v8.0 MCP server
            </a>{' '}
            — 255+ primary AI, privacy, cyber &amp; IHL instruments, 141 landmark cases, 673 Global Policy Tracker entries &amp; 28 verified fact checks across 106+ jurisdictions with SHA-256 provenance. Explainable BM25F + Query Decomposition + Claim-Level Verification.
          </div>
        </div>
        <span style={chip('#38bdf8')}>MODEL CONTEXT PROTOCOL</span>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run('search');
        }}
        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}
      >
        <div style={{ position: 'relative', flex: '1 1 200px', minWidth: 0, maxWidth: '100%' }}>
          <Search size={13} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: 'var(--sov-muted)', pointerEvents: 'none' }} />
          <input
            type="text"
            value={corpusQuery}
            onChange={(e) => setCorpusQuery(e.target.value)}
            placeholder="Search primary law & case law corpus (e.g. Article 50, fair use, Clearview, PNT)..."
            aria-label="Search primary law corpus"
            style={{ ...inputStyle, width: '100%', paddingLeft: '28px' }}
          />
        </div>
        <button type="submit" style={btn(mode === 'search' && !!result)}>
          Search Corpus
        </button>
      </form>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', minWidth: 0, maxWidth: '100%' }}>
        <select value={instrument} onChange={(e) => setInstrument(e.target.value)} style={{ ...inputStyle, flex: '1 1 180px', minWidth: 0, maxWidth: '100%', width: '100%' }} aria-label="Instrument">
          {filteredInstrumentPaths.map((p) => (
            <option key={p} value={p}>
              {catalog[p]?.short_title || p}
            </option>
          ))}
        </select>
        <label style={{ fontSize: '11px', color: 'var(--sov-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
          Article
          <input
            type="number"
            min={1}
            max={999}
            value={article}
            onChange={(e) => setArticle(e.target.value)}
            style={{ ...inputStyle, width: '70px' }}
            aria-label="Article number"
          />
        </label>
        <button type="button" style={btn(mode === 'text' && !!result)} onClick={() => run('text')}>
          Read text
        </button>
        <button type="button" style={btn(mode === 'applicability' && !!result)} onClick={() => run('applicability')}>
          In force today?
        </button>
        <button
          type="button"
          style={{ ...btn(mode === 'redline' && !!result), opacity: versions.length < 2 ? 0.5 : 1 }}
          onClick={() => run('redline')}
          title={versions.length >= 2 ? `${versions[0].stage_label} → ${versions[versions.length - 1].stage_label}` : 'Single-stage instrument'}
        >
          Legislative redline
        </button>
        <button type="button" style={btn(mode === 'compare' && !!result)} onClick={() => run('compare')}>
          Compare
        </button>
        <button type="button" style={btn(mode === 'tracker' && !!result)} onClick={() => run('tracker')}>
          Policy tracker
        </button>
        {loading && <Loader2 size={14} className="animate-spin" style={{ color: 'var(--sov-accent)' }} />}
      </div>

      {error && <div style={{ fontSize: '11.5px', color: '#ef4444' }}>{error}</div>}

      {result && mode === 'search' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {result.confidence_calibration && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', fontSize: '10.5px' }}>
              <span style={chip(result.confidence_calibration.abstention_recommended ? '#ef4444' : '#10b981')}>
                {String(result.confidence_calibration.tier || 'CALIBRATED').replace(/_/g, ' ')}
              </span>
              <span style={{ color: 'var(--sov-muted)' }}>{result.confidence_calibration.human_advisory}</span>
            </div>
          )}
          {Array.isArray(result.decomposed_sub_queries) && result.decomposed_sub_queries.length > 0 && (
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', fontSize: '10px' }}>
              {result.decomposed_sub_queries.map((sq, i) => (
                <span key={i} style={chip('#a78bfa')}>SUB-Q: {sq}</span>
              ))}
            </div>
          )}
          <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>
            Matched {(result.results || result.hits || []).length} primary clauses / cases for &ldquo;{corpusQuery}&rdquo; ({result.engine || 'Hybrid BM25F'})
          </div>
          <div style={{ maxHeight: '300px', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {(result.results || result.hits || []).slice(0, 12).map((hit, idx) => (
              <div
                key={idx}
                style={{
                  padding: '8px 10px',
                  borderRadius: '7px',
                  background: 'var(--sov-panel-bg)',
                  border: '1px solid var(--sov-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '11px', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--sov-accent)' }}>{hit.instrument_path || hit.path || 'Instrument'}</strong>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {hit.rrf_score !== undefined && <span style={chip('#38bdf8')}>RRF {hit.rrf_score}</span>}
                    {hit.ranking_explanation?.bm25f_rank && <span style={chip('#64748b')}>BM25F #{hit.ranking_explanation.bm25f_rank}</span>}
                    {hit.treatment_status && <span style={chip(hit.treatment_status === 'revoked_or_lapsed' ? '#ef4444' : '#10b981')}>{String(hit.treatment_status).replace(/_/g, ' ')}</span>}
                    {hit.authority_weight && <span style={chip('#f59e0b')}>w={hit.authority_weight}</span>}
                    {hit.provision && (
                      <button
                        type="button"
                        onClick={() => {
                          if (hit.instrument_path) setInstrument(hit.instrument_path);
                          const num = String(hit.provision).match(/\d+/)?.[0];
                          if (num) setArticle(num);
                        }}
                        style={{ ...btn(false), fontSize: '9.5px', padding: '2px 7px' }}
                      >
                        Load {hit.provision}
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--sov-text)', lineHeight: 1.45 }}>
                  {hit.snippet || hit.excerpt || hit.title || JSON.stringify(hit).slice(0, 220)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && mode === 'compare' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowX: 'auto' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '10.5px', color: 'var(--sov-muted)' }}>Topic:</span>
            <select value={compareTopic} onChange={(e) => setCompareTopic(e.target.value)} style={{ ...inputStyle, width: '180px' }}>
              <option value="frontier_compute">Frontier Compute</option>
              <option value="copyright">Copyright / TDM</option>
              <option value="deepfakes">Deepfakes</option>
              <option value="data_centers">Data Centers</option>
              <option value="companions">AI Companions</option>
              <option value="ihl">IHL / Weapons</option>
              <option value="">All Topics</option>
            </select>
            <button type="button" style={btn(false)} onClick={() => run('compare')}>Refresh matrix</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px' }}>
            {(result.matrix || []).map((col, idx) => (
              <div key={idx} style={{ padding: '9px', borderRadius: '8px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', fontSize: '11px' }}>
                <div style={{ fontWeight: 700, color: 'var(--sov-accent)', marginBottom: '4px' }}>
                  {String(col.query || '').toUpperCase()} ({col.primary_statutes_count} laws · {col.caselaw_count} cases)
                </div>
                <div style={{ color: 'var(--sov-muted)', marginBottom: '4px' }}>
                  Tracker: {col.policy_tracker_total || 0} entries
                </div>
                {(col.primary_statutes || []).slice(0, 3).map((s, si) => (
                  <div key={si} style={{ marginBottom: '3px' }}>• {s.short_title}</div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {result && mode === 'tracker' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', fontSize: '10.5px' }}>
            <span style={chip('#38bdf8')}>TOTAL: {result.matched_count ?? 0}</span>
            {Object.entries(result.matched_by_status || {}).map(([st, cnt]) => (
              <span key={st} style={chip(st === 'in_effect' ? '#10b981' : (st === 'revoked_or_lapsed' ? '#ef4444' : '#f59e0b'))}>
                {st.replace(/_/g, ' ')}: {cnt}
              </span>
            ))}
          </div>
          <div style={{ maxHeight: '300px', overflow: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {(result.regulations || []).slice(0, 12).map((reg, idx) => (
              <div key={idx} style={{ padding: '8px 10px', borderRadius: '7px', background: 'var(--sov-panel-bg)', border: '1px solid var(--sov-border)', fontSize: '11px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                  <strong>{reg.title}</strong>
                  <span style={chip(reg.status === 'in_effect' ? '#10b981' : (reg.status === 'revoked_or_lapsed' ? '#ef4444' : '#f59e0b'))}>{reg.status}</span>
                </div>
                <div style={{ color: 'var(--sov-muted)', fontSize: '10px', marginTop: '2px' }}>
                  {reg.country}{reg.sub_jurisdiction ? ` · ${reg.sub_jurisdiction}` : ''} · {reg.legal_force || 'Policy'} · {reg.date || '—'}
                </div>
                {reg.bitemporal_audit_note && <div style={{ color: '#f59e0b', fontSize: '10px', marginTop: '2px' }}>{reg.bitemporal_audit_note}</div>}
                {reg.source_url && <a href={reg.source_url} target="_blank" rel="noreferrer" style={{ color: 'var(--sov-accent)', fontSize: '10px' }}>Official Source ↗</a>}
              </div>
            ))}
          </div>
        </div>
      )}

      {result && mode === 'text' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '10.5px', color: 'var(--sov-muted)' }}>
            {result.stage && <span style={chip('#10b981')}>{String(result.stage).replace(/_/g, ' ')}</span>}
            {result.date && <span>{result.date}</span>}
            {result.renumbered_via_concordance && <span style={chip('#f59e0b')}>renumbered via concordance</span>}
            {Array.isArray(result.linked_recitals) && result.linked_recitals.length > 0 && (
              <span>Recitals {result.linked_recitals.join(', ')}</span>
            )}
            {result.sha256 && <span title={result.sha256}>SHA-256 {String(result.sha256).slice(0, 12)}…</span>}
            {meta?.eli && (
              <a href={meta.eli} target="_blank" rel="noreferrer" style={{ color: 'var(--sov-accent)', display: 'inline-flex', gap: '3px', alignItems: 'center' }}>
                ELI <ExternalLink size={10} />
              </a>
            )}
            <button
              type="button"
              style={{ ...btn(false), fontSize: '9.5px', padding: '1px 7px' }}
              onClick={() => {
                const cite = `${meta?.short_title || result.instrument_path}, ${result.resolved_provision || provision} (${result.stage || 'latest'}) [SHA-256:${String(result.sha256 || '').slice(0, 12)}]`;
                navigator.clipboard?.writeText(cite).catch(() => {});
                setCopiedCite(true);
                setTimeout(() => setCopiedCite(false), 1500);
              }}
            >
              {copiedCite ? 'Copied ✓' : 'Copy citation'}
            </button>
          </div>
          <pre
            style={{
              margin: 0,
              maxHeight: '340px',
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              fontFamily: 'inherit',
              fontSize: '12px',
              lineHeight: 1.55,
              padding: '10px',
              borderRadius: '8px',
              background: 'var(--sov-panel-bg)',
              border: '1px solid var(--sov-border)'
            }}
          >
            {stripMarkdownMeta(result.markdown || result.raw || JSON.stringify(result, null, 2))}
          </pre>
        </div>
      )}

      {result && mode === 'applicability' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', fontSize: '11.5px' }}>
          <div>
            <div style={{ color: 'var(--sov-muted)', fontSize: '10px' }}>STATUS (TODAY)</div>
            <span style={chip(verdictColor(result.legal_status))}>{String(result.legal_status || 'UNKNOWN').replace(/_/g, ' ')}</span>
          </div>
          {[
            ['Entry into force', result.entry_into_force],
            ['Applies from', result.effective_entry_into_application || result.entry_into_application],
            ['Legacy transition', result.legacy_transition_deadline],
            ['Amended by', result.amended_by],
            ['Penalty ceiling', result.penalty_ceiling]
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <div style={{ color: 'var(--sov-muted)', fontSize: '10px' }}>{k.toUpperCase()}</div>
                <div>{v}</div>
              </div>
            ))}
          {(result.scope_note || result.legacy_note) && (
            <div style={{ gridColumn: '1 / -1', color: 'var(--sov-muted)', lineHeight: 1.45 }}>
              {result.scope_note} {result.legacy_note}
            </div>
          )}
        </div>
      )}

      {result && mode === 'redline' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '10.5px', color: 'var(--sov-muted)', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span>
              {result.stage_a?.stage?.replace(/_/g, ' ')} ({result.stage_a?.date}) → {result.stage_b?.stage?.replace(/_/g, ' ')} ({result.stage_b?.date})
            </span>
            {result.concordance_resolved && result.concordance_resolved.stage_a_provision !== result.concordance_resolved.stage_b_provision && (
              <span style={chip('#f59e0b')}>
                renumbered {result.concordance_resolved.stage_a_provision?.replace(/\D+/g, ' ').trim()} →{' '}
                {result.concordance_resolved.stage_b_provision?.replace(/\D+/g, ' ').trim()}
              </span>
            )}
            {result.stats && (
              <span>
                <span style={{ color: '#10b981' }}>+{result.stats.lines_added}</span> / <span style={{ color: '#ef4444' }}>−{result.stats.lines_removed}</span> lines
              </span>
            )}
          </div>
          <div
            style={{
              maxHeight: '340px',
              overflow: 'auto',
              fontSize: '11.5px',
              lineHeight: 1.5,
              padding: '8px',
              borderRadius: '8px',
              background: 'var(--sov-panel-bg)',
              border: '1px solid var(--sov-border)'
            }}
          >
            {String(result.unified_diff || '')
              .split('\n')
              .filter((l) => l.trim())
              .map((l, i) => {
                const add = l.startsWith('+');
                const del = l.startsWith('-');
                return (
                  <div
                    key={i}
                    style={{
                      padding: '2px 6px',
                      borderLeft: `3px solid ${add ? '#10b981' : del ? '#ef4444' : 'transparent'}`,
                      background: add ? 'rgba(16,185,129,0.08)' : del ? 'rgba(239,68,68,0.08)' : 'transparent',
                      textDecoration: del ? 'line-through' : 'none',
                      opacity: del ? 0.8 : 1,
                      marginBottom: '2px'
                    }}
                  >
                    {l.replace(/^[+\- ]\s?/, '')}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <McpTraceStrip traces={traces} />
    </section>
  );
}

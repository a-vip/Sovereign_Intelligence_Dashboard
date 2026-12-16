/**
 * Canonical HTML & XML sanitizer for OSINT RSS feeds, DB summaries, and Executive Brief exports.
 * Strips `<p>`, `</p>`, `<br>`, broken truncated tags, CDATA wrappers, and decodes double-encoded entities.
 */

const NAMED_ENTITIES = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: "'",
  lsquo: "'",
  ldquo: '"',
  rdquo: '"',
  mdash: '—',
  ndash: '–',
  hellip: '...',
  middot: '·',
  bull: '•',
  copy: '©',
  reg: '®',
  trade: '™'
};

export function decodeEntities(str) {
  if (!str) return '';
  let out = String(str);
  // Decode up to 2 passes so double-encoded &amp;lt;p&amp;gt; resolves to <p> and is stripped cleanly
  for (let pass = 0; pass < 2; pass++) {
    const next = out
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        const code = parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const code = parseInt(dec, 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      })
      .replace(/&([a-zA-Z]+);/g, (full, name) => {
        const key = name.toLowerCase();
        return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : full;
      });
    if (next === out) break;
    out = next;
  }
  return out;
}

export function stripHtmlToCleanText(raw, maxLength = 0) {
  if (raw == null) return '';
  let text = String(raw);
  if (!text.trim()) return '';

  // Remove CDATA wrappers
  text = text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');

  // Remove script/style/iframe blocks completely
  text = text
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, ' ');

  // Decode entities BEFORE tag removal (catches encoded &lt;p&gt;...&lt;/p&gt;)
  text = decodeEntities(text);

  // Convert block/break tags to readable spacing
  text = text
    .replace(/<(?:br|hr)\s*\/?>/gi, ' ')
    .replace(/<\/(?:p|div|li|tr|h[1-6]|blockquote|section|article)>/gi, ' ')
    .replace(/<(?:p|div|li|ul|ol|blockquote|h[1-6])\b[^>]*>/gi, ' ');

  // Strip all remaining complete HTML tags
  text = text.replace(/<[^>]*>/g, ' ');

  // Strip truncated trailing open tag fragment at end of string (e.g. "... read more <p" or "<a href=")
  text = text.replace(/<[a-zA-Z!/][^>]*$/g, '');

  // Decode any residual literal entities after tag cleanup (e.g., &nbsp; or &mdash;)
  text = decodeEntities(text);

  // Normalize whitespace & stray punctuation artifacts
  text = text
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();

  if (maxLength > 0 && text.length > maxLength) {
    const sliced = text.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace > Math.floor(maxLength * 0.65) ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
  }

  return text;
}

export function stripInlineUrls(raw = '') {
  if (!raw) return '';
  let text = String(raw)
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+\S*/gi, ' ')
    .replace(
      /\b(?:reut\.rs|apne\.ws|apnews\.com|reuters\.com|bbc\.in|bbc\.co\.uk|nyti\.ms|wapo\.st|econ\.st|bit\.ly|buff\.ly|trib\.al|ow\.ly|t\.co|tinyurl\.com|fxtwitter\.com|vxtwitter\.com|bsky\.app|x\.com|twitter\.com|bellingcat\.com)\/\S*/gi,
      ' '
    )
    .replace(
      /\b(?:[a-z0-9-]+\.)+(?:com|org|net|gov|edu|io|co|uk|rs|ws|ly|in|ms|st|al|eu|de|fr|ca|au|news|media|press|info|tv)\/\S*/gi,
      ' '
    );

  text = text
    .replace(/\(\s*\)/g, ' ')
    .replace(/\[\s*\]/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/\s*[—–\-|:]+\s*$/g, '')
    .trim();

  return text;
}

export function sanitizeEventRecord(ev) {
  if (!ev || typeof ev !== 'object') return ev;
  const cleanTitle = stripInlineUrls(stripHtmlToCleanText(ev.title || ''));
  const cleanSummary = stripInlineUrls(stripHtmlToCleanText(ev.details?.summary || ev.summary || ''));
  return {
    ...ev,
    title: cleanTitle || ev.title || '',
    summary: cleanSummary || ev.summary || '',
    details: ev.details
      ? {
          ...ev.details,
          summary: cleanSummary || ev.details.summary || ''
        }
      : { summary: cleanSummary }
  };
}

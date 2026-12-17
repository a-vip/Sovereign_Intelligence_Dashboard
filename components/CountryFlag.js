'use client';

import React, { useState } from 'react';

const COUNTRY_NAME_TO_ISO = {
  'united states': 'us',
  usa: 'us',
  'u.s.': 'us',
  'united kingdom': 'gb',
  uk: 'gb',
  britain: 'gb',
  england: 'gb',
  russia: 'ru',
  'russian federation': 'ru',
  china: 'cn',
  "people's republic of china": 'cn',
  france: 'fr',
  germany: 'de',
  spain: 'es',
  italy: 'it',
  poland: 'pl',
  ukraine: 'ua',
  israel: 'il',
  iran: 'ir',
  turkey: 'tr',
  türkiye: 'tr',
  'saudi arabia': 'sa',
  uae: 'ae',
  'united arab emirates': 'ae',
  qatar: 'qa',
  bahrain: 'bh',
  kuwait: 'kw',
  oman: 'om',
  jordan: 'jo',
  iraq: 'iq',
  syria: 'sy',
  lebanon: 'lb',
  yemen: 'ye',
  egypt: 'eg',
  libya: 'ly',
  djibouti: 'dj',
  india: 'in',
  pakistan: 'pk',
  japan: 'jp',
  'south korea': 'kr',
  korea: 'kr',
  'north korea': 'kp',
  taiwan: 'tw',
  singapore: 'sg',
  australia: 'au',
  'new zealand': 'nz',
  canada: 'ca',
  mexico: 'mx',
  brazil: 'br',
  argentina: 'ar',
  colombia: 'co',
  chile: 'cl',
  'south africa': 'za',
  nigeria: 'ng',
  kenya: 'ke',
  ethiopia: 'et',
  sudan: 'sd',
  philippines: 'ph',
  vietnam: 'vn',
  thailand: 'th',
  indonesia: 'id',
  malaysia: 'my',
  netherlands: 'nl',
  belgium: 'be',
  norway: 'no',
  sweden: 'se',
  finland: 'fi',
  denmark: 'dk',
  switzerland: 'ch',
  greece: 'gr',
  portugal: 'pt',
  ireland: 'ie',
  rwanda: 'rw',
  bangladesh: 'bd',
  afghanistan: 'af',
  uganda: 'ug',
  myanmar: 'mm',
  georgia: 'ge',
  palestine: 'ps',
  'central african republic': 'cf',
  'south ossetia': 'ge',
  'european union': 'eu',
  'pan-european': 'eu',
  'united nations': 'un'
};

/**
 * Converts a Regional Indicator Unicode flag emoji (e.g. '🇷🇺') to lowercase ISO-2 code ('ru').
 */
export function flagEmojiToIso2(str) {
  if (!str) return null;
  const chars = Array.from(String(str));
  for (let i = 0; i < chars.length - 1; i++) {
    const a = chars[i].codePointAt(0);
    const b = chars[i + 1].codePointAt(0);
    if (a >= 0x1f1e6 && a <= 0x1f1ff && b >= 0x1f1e6 && b <= 0x1f1ff) {
      return String.fromCharCode(a - 0x1f1e6 + 97, b - 0x1f1e6 + 97);
    }
  }
  return null;
}

/**
 * Removes Regional Indicator flag emoji sequences so Windows doesn't show "RU"/"GB" fallback text alongside an SVG/PNG flag.
 */
export function stripFlagEmojis(text) {
  if (!text) return '';
  return String(text)
    .replace(/[\u{1F1E6}-\u{1F1FF}]{2}\s*/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function normalizeCountryCode(code, emoji, countryName) {
  const cleanCode = String(code || '').trim().toLowerCase();
  if (/^[a-z]{2}$/.test(cleanCode)) return cleanCode;
  if (cleanCode === 'uk') return 'gb';
  if (cleanCode === 'usa') return 'us';

  const fromEmoji = flagEmojiToIso2(emoji);
  if (fromEmoji) return fromEmoji;

  const cleanName = String(countryName || '').toLowerCase();
  for (const [key, iso] of Object.entries(COUNTRY_NAME_TO_ISO)) {
    if (cleanName === key || cleanName.includes(key)) return iso;
  }
  return null;
}

export default function CountryFlag({
  code = null,
  emoji = null,
  country = '',
  size = 16,
  style = {}
}) {
  const [failed, setFailed] = useState(false);
  const iso = normalizeCountryCode(code, emoji, country);
  if (!iso || failed) {
    if (!emoji) return null;
    return <span style={{ fontSize: `${Math.max(11, size - 2)}px`, lineHeight: 1, ...style }}>{emoji}</span>;
  }

  const width = Math.round(size);
  const height = Math.max(10, Math.round(width * 0.72));

  return (
    <img
      src={`https://flagcdn.com/w40/${iso}.png`}
      srcSet={`https://flagcdn.com/w80/${iso}.png 2x`}
      alt={country ? `${country} flag` : `${iso.toUpperCase()} flag`}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      style={{
        display: 'inline-block',
        width: `${width}px`,
        height: `${height}px`,
        objectFit: 'cover',
        borderRadius: '2px',
        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.18)',
        verticalAlign: '-2px',
        flexShrink: 0,
        ...style
      }}
    />
  );
}

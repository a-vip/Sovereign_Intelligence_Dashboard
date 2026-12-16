/**
 * Deterministic ICAO24 hex-block country/flag mapper, Maritime Identification Digits (MID)
 * country/flag mapper, and VIP / Military / ISR aircraft identity resolver.
 */

const ICAO_HEX_RANGES = [
  { start: 0x004000, end: 0x0043ff, flag: '🇿🇼', country: 'Zimbabwe' },
  { start: 0x006000, end: 0x006fff, flag: '🇲🇿', country: 'Mozambique' },
  { start: 0x008000, end: 0x00ffff, flag: '🇿🇦', country: 'South Africa' },
  { start: 0x010000, end: 0x017fff, flag: '🇪🇬', country: 'Egypt' },
  { start: 0x018000, end: 0x01ffff, flag: '🇱🇾', country: 'Libya' },
  { start: 0x020000, end: 0x027fff, flag: '🇲🇦', country: 'Morocco' },
  { start: 0x028000, end: 0x02ffff, flag: '🇹🇳', country: 'Tunisia' },
  { start: 0x040000, end: 0x040fff, flag: '🇪🇹', country: 'Ethiopia' },
  { start: 0x04c000, end: 0x04cfff, flag: '🇰🇪', country: 'Kenya' },
  { start: 0x064000, end: 0x064fff, flag: '🇳🇬', country: 'Nigeria' },
  { start: 0x068000, end: 0x068fff, flag: '🇸🇳', country: 'Senegal' },
  { start: 0x06a000, end: 0x06a3ff, flag: '🇶🇦', country: 'Qatar' },
  { start: 0x090000, end: 0x090fff, flag: '🇦🇴', country: 'Angola' },
  { start: 0x0a0000, end: 0x0a7fff, flag: '🇩🇿', country: 'Algeria' },
  { start: 0x0c0000, end: 0x0c4fff, flag: '🇲🇽', country: 'Mexico' },
  { start: 0x0d0000, end: 0x0d7fff, flag: '🇲🇽', country: 'Mexico' },
  { start: 0x100000, end: 0x1fffff, flag: '🇷🇺', country: 'Russia' },
  { start: 0x300000, end: 0x33ffff, flag: '🇮🇹', country: 'Italy' },
  { start: 0x340000, end: 0x37ffff, flag: '🇪🇸', country: 'Spain' },
  { start: 0x380000, end: 0x3bffff, flag: '🇫🇷', country: 'France' },
  { start: 0x3c0000, end: 0x3fffff, flag: '🇩🇪', country: 'Germany' },
  { start: 0x400000, end: 0x43ffff, flag: '🇬🇧', country: 'United Kingdom' },
  { start: 0x440000, end: 0x447fff, flag: '🇦🇹', country: 'Austria' },
  { start: 0x448000, end: 0x44ffff, flag: '🇧🇪', country: 'Belgium' },
  { start: 0x450000, end: 0x457fff, flag: '🇧🇬', country: 'Bulgaria' },
  { start: 0x458000, end: 0x45ffff, flag: '🇩🇰', country: 'Denmark' },
  { start: 0x460000, end: 0x467fff, flag: '🇫🇮', country: 'Finland' },
  { start: 0x468000, end: 0x46ffff, flag: '🇬🇷', country: 'Greece' },
  { start: 0x470000, end: 0x477fff, flag: '🇭🇺', country: 'Hungary' },
  { start: 0x478000, end: 0x47ffff, flag: '🇳🇴', country: 'Norway' },
  { start: 0x480000, end: 0x487fff, flag: '🇳🇱', country: 'Netherlands' },
  { start: 0x488000, end: 0x48ffff, flag: '🇵🇱', country: 'Poland' },
  { start: 0x490000, end: 0x497fff, flag: '🇵🇹', country: 'Portugal' },
  { start: 0x498000, end: 0x49ffff, flag: '🇨🇿', country: 'Czechia' },
  { start: 0x4a0000, end: 0x4a7fff, flag: '🇷🇴', country: 'Romania' },
  { start: 0x4a8000, end: 0x4affff, flag: '🇸🇪', country: 'Sweden' },
  { start: 0x4b0000, end: 0x4b7fff, flag: '🇨🇭', country: 'Switzerland' },
  { start: 0x4b8000, end: 0x4bffff, flag: '🇹🇷', country: 'Türkiye' },
  { start: 0x4c0000, end: 0x4c7fff, flag: '🇷🇸', country: 'Serbia' },
  { start: 0x4ca000, end: 0x4cafff, flag: '🇮🇪', country: 'Ireland' },
  { start: 0x4cc000, end: 0x4ccfff, flag: '🇮🇸', country: 'Iceland' },
  { start: 0x4d0000, end: 0x4d03ff, flag: '🇱🇺', country: 'Luxembourg / NATO' },
  { start: 0x4d2000, end: 0x4d23ff, flag: '🇲🇹', country: 'Malta' },
  { start: 0x501000, end: 0x5013ff, flag: '🇭🇷', country: 'Croatia' },
  { start: 0x501c00, end: 0x501fff, flag: '🇷🇴', country: 'Romania' },
  { start: 0x502c00, end: 0x502fff, flag: '🇱🇻', country: 'Latvia' },
  { start: 0x503c00, end: 0x503fff, flag: '🇱🇹', country: 'Lithuania' },
  { start: 0x504c00, end: 0x504fff, flag: '🇲🇩', country: 'Moldova' },
  { start: 0x505c00, end: 0x505fff, flag: '🇸🇰', country: 'Slovakia' },
  { start: 0x506c00, end: 0x506fff, flag: '🇸🇮', country: 'Slovenia' },
  { start: 0x508000, end: 0x50ffff, flag: '🇺🇦', country: 'Ukraine' },
  { start: 0x510000, end: 0x5103ff, flag: '🇧🇾', country: 'Belarus' },
  { start: 0x511000, end: 0x5113ff, flag: '🇪🇪', country: 'Estonia' },
  { start: 0x514000, end: 0x5143ff, flag: '🇬🇪', country: 'Georgia' },
  { start: 0x600800, end: 0x600bff, flag: '🇦🇿', country: 'Azerbaijan' },
  { start: 0x683000, end: 0x6833ff, flag: '🇰🇿', country: 'Kazakhstan' },
  { start: 0x700000, end: 0x700fff, flag: '🇦🇫', country: 'Afghanistan' },
  { start: 0x702000, end: 0x702fff, flag: '🇧🇩', country: 'Bangladesh' },
  { start: 0x706000, end: 0x706fff, flag: '🇰🇼', country: 'Kuwait' },
  { start: 0x70c000, end: 0x70c3ff, flag: '🇴🇲', country: 'Oman' },
  { start: 0x710000, end: 0x717fff, flag: '🇸🇦', country: 'Saudi Arabia' },
  { start: 0x718000, end: 0x71ffff, flag: '🇰🇷', country: 'South Korea' },
  { start: 0x728000, end: 0x72ffff, flag: '🇮🇶', country: 'Iraq' },
  { start: 0x730000, end: 0x737fff, flag: '🇮🇷', country: 'Iran' },
  { start: 0x738000, end: 0x73ffff, flag: '🇮🇱', country: 'Israel' },
  { start: 0x740000, end: 0x747fff, flag: '🇯🇴', country: 'Jordan' },
  { start: 0x748000, end: 0x74ffff, flag: '🇱🇧', country: 'Lebanon' },
  { start: 0x750000, end: 0x757fff, flag: '🇲🇾', country: 'Malaysia' },
  { start: 0x758000, end: 0x75ffff, flag: '🇵🇭', country: 'Philippines' },
  { start: 0x760000, end: 0x767fff, flag: '🇵🇰', country: 'Pakistan' },
  { start: 0x768000, end: 0x76ffff, flag: '🇸🇬', country: 'Singapore' },
  { start: 0x770000, end: 0x777fff, flag: '🇱🇰', country: 'Sri Lanka' },
  { start: 0x780000, end: 0x7bffff, flag: '🇨🇳', country: 'China' },
  { start: 0x7c0000, end: 0x7fffff, flag: '🇦🇺', country: 'Australia' },
  { start: 0x800000, end: 0x83ffff, flag: '🇮🇳', country: 'India' },
  { start: 0x840000, end: 0x87ffff, flag: '🇯🇵', country: 'Japan' },
  { start: 0x880000, end: 0x887fff, flag: '🇹🇭', country: 'Thailand' },
  { start: 0x888000, end: 0x88ffff, flag: '🇻🇳', country: 'Vietnam' },
  { start: 0x894000, end: 0x894fff, flag: '🇧🇭', country: 'Bahrain' },
  { start: 0x896000, end: 0x896fff, flag: '🇦🇪', country: 'United Arab Emirates' },
  { start: 0x899000, end: 0x8993ff, flag: '🇹🇼', country: 'Taiwan' },
  { start: 0x8a0000, end: 0x8a7fff, flag: '🇮🇩', country: 'Indonesia' },
  { start: 0xa00000, end: 0xafffff, flag: '🇺🇸', country: 'United States' },
  { start: 0xc00000, end: 0xc3ffff, flag: '🇨🇦', country: 'Canada' },
  { start: 0xc80000, end: 0xc87fff, flag: '🇳🇿', country: 'New Zealand' },
  { start: 0xe00000, end: 0xe3ffff, flag: '🇦🇷', country: 'Argentina' },
  { start: 0xe40000, end: 0xe7ffff, flag: '🇧🇷', country: 'Brazil' },
  { start: 0xe80000, end: 0xe80fff, flag: '🇨🇱', country: 'Chile' },
  { start: 0xe84000, end: 0xe84fff, flag: '🇪🇨', country: 'Ecuador' },
  { start: 0x0ac000, end: 0x0acfff, flag: '🇨🇴', country: 'Colombia' }
];

const COUNTRY_NAME_TO_FLAG = {
  'united states': { flag: '🇺🇸', country: 'United States' },
  'usa': { flag: '🇺🇸', country: 'United States' },
  'united kingdom': { flag: '🇬🇧', country: 'United Kingdom' },
  'uk': { flag: '🇬🇧', country: 'United Kingdom' },
  'france': { flag: '🇫🇷', country: 'France' },
  'germany': { flag: '🇩🇪', country: 'Germany' },
  'italy': { flag: '🇮🇹', country: 'Italy' },
  'spain': { flag: '🇪🇸', country: 'Spain' },
  'netherlands': { flag: '🇳🇱', country: 'Netherlands' },
  'poland': { flag: '🇵🇱', country: 'Poland' },
  'norway': { flag: '🇳🇴', country: 'Norway' },
  'sweden': { flag: '🇸🇪', country: 'Sweden' },
  'finland': { flag: '🇫🇮', country: 'Finland' },
  'denmark': { flag: '🇩🇰', country: 'Denmark' },
  'greece': { flag: '🇬🇷', country: 'Greece' },
  'turkey': { flag: '🇹🇷', country: 'Türkiye' },
  'türkiye': { flag: '🇹🇷', country: 'Türkiye' },
  'russia': { flag: '🇷🇺', country: 'Russia' },
  'ukraine': { flag: '🇺🇦', country: 'Ukraine' },
  'china': { flag: '🇨🇳', country: 'China' },
  'taiwan': { flag: '🇹🇼', country: 'Taiwan' },
  'japan': { flag: '🇯🇵', country: 'Japan' },
  'south korea': { flag: '🇰🇷', country: 'South Korea' },
  'india': { flag: '🇮🇳', country: 'India' },
  'iran': { flag: '🇮🇷', country: 'Iran' },
  'israel': { flag: '🇮🇱', country: 'Israel' },
  'saudi arabia': { flag: '🇸🇦', country: 'Saudi Arabia' },
  'united arab emirates': { flag: '🇦🇪', country: 'United Arab Emirates' },
  'uae': { flag: '🇦🇪', country: 'United Arab Emirates' },
  'qatar': { flag: '🇶🇦', country: 'Qatar' },
  'egypt': { flag: '🇪🇬', country: 'Egypt' },
  'canada': { flag: '🇨🇦', country: 'Canada' },
  'australia': { flag: '🇦🇺', country: 'Australia' },
  'brazil': { flag: '🇧🇷', country: 'Brazil' },
  'south africa': { flag: '🇿🇦', country: 'South Africa' },
  'singapore': { flag: '🇸🇬', country: 'Singapore' },
  'indonesia': { flag: '🇮🇩', country: 'Indonesia' },
  'malaysia': { flag: '🇲🇾', country: 'Malaysia' },
  'mexico': { flag: '🇲🇽', country: 'Mexico' },
  'ireland': { flag: '🇮🇪', country: 'Ireland' },
  'switzerland': { flag: '🇨🇭', country: 'Switzerland' },
  'belgium': { flag: '🇧🇪', country: 'Belgium' },
  'austria': { flag: '🇦🇹', country: 'Austria' },
  'portugal': { flag: '🇵🇹', country: 'Portugal' },
  'pakistan': { flag: '🇵🇰', country: 'Pakistan' },
  'philippines': { flag: '🇵🇭', country: 'Philippines' },
  'vietnam': { flag: '🇻🇳', country: 'Vietnam' },
  'thailand': { flag: '🇹🇭', country: 'Thailand' },
  'panama': { flag: '🇵🇦', country: 'Panama' },
  'liberia': { flag: '🇱🇷', country: 'Liberia' },
  'marshall islands': { flag: '🇲🇭', country: 'Marshall Islands' },
  'malta': { flag: '🇲🇹', country: 'Malta' },
  'cyprus': { flag: '🇨🇾', country: 'Cyprus' },
  'bahamas': { flag: '🇧🇸', country: 'Bahamas' },
  'hong kong': { flag: '🇭🇰', country: 'Hong Kong' },
  'nato': { flag: '🇪🇺', country: 'NATO / Allied' }
};

export function lookupCountryFlagByName(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key) return null;
  if (COUNTRY_NAME_TO_FLAG[key]) return COUNTRY_NAME_TO_FLAG[key];
  for (const [k, v] of Object.entries(COUNTRY_NAME_TO_FLAG)) {
    if (key.includes(k)) return v;
  }
  return null;
}

export function getAircraftCountryFromIcao(hex, fallbackCountry = '', registration = '') {
  const cleaned = String(hex || '').trim().replace(/^~/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const val = parseInt(cleaned, 16);
    for (const r of ICAO_HEX_RANGES) {
      if (val >= r.start && val <= r.end) {
        return { flag: r.flag, country: r.country };
      }
    }
  }
  const fb = lookupCountryFlagByName(fallbackCountry);
  if (fb) return fb;

  // Tail registration prefix fallback
  const reg = String(registration || '').trim().toUpperCase();
  if (/^N[0-9]/.test(reg)) return { flag: '🇺🇸', country: 'United States' };
  if (/^G-/.test(reg)) return { flag: '🇬🇧', country: 'United Kingdom' };
  if (/^F-/.test(reg)) return { flag: '🇫🇷', country: 'France' };
  if (/^D-/.test(reg)) return { flag: '🇩🇪', country: 'Germany' };
  if (/^I-/.test(reg)) return { flag: '🇮🇹', country: 'Italy' };
  if (/^EC-/.test(reg)) return { flag: '🇪🇸', country: 'Spain' };
  if (/^PH-/.test(reg)) return { flag: '🇳🇱', country: 'Netherlands' };
  if (/^C-/.test(reg)) return { flag: '🇨🇦', country: 'Canada' };
  if (/^VH-/.test(reg)) return { flag: '🇦🇺', country: 'Australia' };
  if (/^JA/.test(reg)) return { flag: '🇯🇵', country: 'Japan' };
  if (/^HL/.test(reg)) return { flag: '🇰🇷', country: 'South Korea' };
  if (/^B-\d{4}/.test(reg)) return { flag: '🇨🇳', country: 'China' };
  if (/^VT-/.test(reg)) return { flag: '🇮🇳', country: 'India' };
  if (/^RA-|^RF-/.test(reg)) return { flag: '🇷🇺', country: 'Russia' };
  if (/^A6-/.test(reg)) return { flag: '🇦🇪', country: 'United Arab Emirates' };
  if (/^A7-/.test(reg)) return { flag: '🇶🇦', country: 'Qatar' };
  if (/^HZ-/.test(reg)) return { flag: '🇸🇦', country: 'Saudi Arabia' };
  if (/^EP-/.test(reg)) return { flag: '🇮🇷', country: 'Iran' };
  if (/^4X-/.test(reg)) return { flag: '🇮🇱', country: 'Israel' };
  if (/^TC-/.test(reg)) return { flag: '🇹🇷', country: 'Türkiye' };

  return { flag: '🌐', country: fallbackCountry || 'International' };
}

const MMSI_MID_MAP = {
  209: { flag: '🇨🇾', country: 'Cyprus' },
  210: { flag: '🇨🇾', country: 'Cyprus' },
  211: { flag: '🇩🇪', country: 'Germany' },
  212: { flag: '🇨🇾', country: 'Cyprus' },
  218: { flag: '🇩🇪', country: 'Germany' },
  219: { flag: '🇩🇰', country: 'Denmark' },
  220: { flag: '🇩🇰', country: 'Denmark' },
  224: { flag: '🇪🇸', country: 'Spain' },
  225: { flag: '🇪🇸', country: 'Spain' },
  226: { flag: '🇫🇷', country: 'France' },
  227: { flag: '🇫🇷', country: 'France' },
  228: { flag: '🇫🇷', country: 'France' },
  229: { flag: '🇲🇹', country: 'Malta' },
  230: { flag: '🇫🇮', country: 'Finland' },
  231: { flag: '🇫🇴', country: 'Faroe Islands' },
  232: { flag: '🇬🇧', country: 'United Kingdom' },
  233: { flag: '🇬🇧', country: 'United Kingdom' },
  234: { flag: '🇬🇧', country: 'United Kingdom' },
  235: { flag: '🇬🇧', country: 'United Kingdom' },
  236: { flag: '🇬🇮', country: 'Gibraltar' },
  237: { flag: '🇬🇷', country: 'Greece' },
  239: { flag: '🇬🇷', country: 'Greece' },
  240: { flag: '🇬🇷', country: 'Greece' },
  241: { flag: '🇬🇷', country: 'Greece' },
  244: { flag: '🇳🇱', country: 'Netherlands' },
  245: { flag: '🇳🇱', country: 'Netherlands' },
  246: { flag: '🇳🇱', country: 'Netherlands' },
  247: { flag: '🇮🇹', country: 'Italy' },
  248: { flag: '🇲🇹', country: 'Malta' },
  249: { flag: '🇲🇹', country: 'Malta' },
  250: { flag: '🇮🇪', country: 'Ireland' },
  255: { flag: '🇵🇹', country: 'Portugal' },
  256: { flag: '🇲🇹', country: 'Malta' },
  257: { flag: '🇳🇴', country: 'Norway' },
  258: { flag: '🇳🇴', country: 'Norway' },
  259: { flag: '🇳🇴', country: 'Norway' },
  261: { flag: '🇵🇱', country: 'Poland' },
  263: { flag: '🇵🇹', country: 'Portugal' },
  265: { flag: '🇸🇪', country: 'Sweden' },
  266: { flag: '🇸🇪', country: 'Sweden' },
  271: { flag: '🇹🇷', country: 'Türkiye' },
  272: { flag: '🇺🇦', country: 'Ukraine' },
  273: { flag: '🇷🇺', country: 'Russia' },
  275: { flag: '🇱🇻', country: 'Latvia' },
  276: { flag: '🇪🇪', country: 'Estonia' },
  277: { flag: '🇱🇹', country: 'Lithuania' },
  304: { flag: '🇦🇬', country: 'Antigua & Barbuda' },
  305: { flag: '🇦🇬', country: 'Antigua & Barbuda' },
  308: { flag: '🇧🇸', country: 'Bahamas' },
  309: { flag: '🇧🇸', country: 'Bahamas' },
  310: { flag: '🇧🇲', country: 'Bermuda' },
  311: { flag: '🇧🇸', country: 'Bahamas' },
  314: { flag: '🇧🇧', country: 'Barbados' },
  316: { flag: '🇨🇦', country: 'Canada' },
  319: { flag: '🇰🇾', country: 'Cayman Islands' },
  338: { flag: '🇺🇸', country: 'United States' },
  351: { flag: '🇵🇦', country: 'Panama' },
  352: { flag: '🇵🇦', country: 'Panama' },
  353: { flag: '🇵🇦', country: 'Panama' },
  354: { flag: '🇵🇦', country: 'Panama' },
  355: { flag: '🇵🇦', country: 'Panama' },
  356: { flag: '🇵🇦', country: 'Panama' },
  357: { flag: '🇵🇦', country: 'Panama' },
  366: { flag: '🇺🇸', country: 'United States' },
  367: { flag: '🇺🇸', country: 'United States' },
  368: { flag: '🇺🇸', country: 'United States' },
  369: { flag: '🇺🇸', country: 'United States' },
  370: { flag: '🇵🇦', country: 'Panama' },
  371: { flag: '🇵🇦', country: 'Panama' },
  372: { flag: '🇵🇦', country: 'Panama' },
  373: { flag: '🇵🇦', country: 'Panama' },
  374: { flag: '🇵🇦', country: 'Panama' },
  403: { flag: '🇸🇦', country: 'Saudi Arabia' },
  412: { flag: '🇨🇳', country: 'China' },
  413: { flag: '🇨🇳', country: 'China' },
  414: { flag: '🇨🇳', country: 'China' },
  416: { flag: '🇹🇼', country: 'Taiwan' },
  419: { flag: '🇮🇳', country: 'India' },
  422: { flag: '🇮🇷', country: 'Iran' },
  428: { flag: '🇮🇱', country: 'Israel' },
  431: { flag: '🇯🇵', country: 'Japan' },
  432: { flag: '🇯🇵', country: 'Japan' },
  440: { flag: '🇰🇷', country: 'South Korea' },
  441: { flag: '🇰🇷', country: 'South Korea' },
  447: { flag: '🇰🇼', country: 'Kuwait' },
  466: { flag: '🇶🇦', country: 'Qatar' },
  470: { flag: '🇦🇪', country: 'United Arab Emirates' },
  477: { flag: '🇭🇰', country: 'Hong Kong' },
  503: { flag: '🇦🇺', country: 'Australia' },
  512: { flag: '🇳🇿', country: 'New Zealand' },
  525: { flag: '🇮🇩', country: 'Indonesia' },
  533: { flag: '🇲🇾', country: 'Malaysia' },
  538: { flag: '🇲🇭', country: 'Marshall Islands' },
  548: { flag: '🇵🇭', country: 'Philippines' },
  563: { flag: '🇸🇬', country: 'Singapore' },
  564: { flag: '🇸🇬', country: 'Singapore' },
  565: { flag: '🇸🇬', country: 'Singapore' },
  566: { flag: '🇸🇬', country: 'Singapore' },
  574: { flag: '🇻🇳', country: 'Vietnam' },
  601: { flag: '🇿🇦', country: 'South Africa' },
  622: { flag: '🇪🇬', country: 'Egypt' },
  636: { flag: '🇱🇷', country: 'Liberia' },
  637: { flag: '🇱🇷', country: 'Liberia' },
  701: { flag: '🇦🇷', country: 'Argentina' },
  710: { flag: '🇧🇷', country: 'Brazil' }
};

export function getMaritimeCountryFromMmsi(mmsi, fallbackCountry = '') {
  const s = String(mmsi || '').trim();
  if (/^\d{9}$/.test(s)) {
    const mid = Number(s.slice(0, 3));
    if (MMSI_MID_MAP[mid]) return MMSI_MID_MAP[mid];
  }
  const fb = lookupCountryFlagByName(fallbackCountry);
  if (fb) return fb;
  return { flag: '🌐', country: fallbackCountry || 'International' };
}

const AIRFRAME_DISPLAY_NAMES = {
  VC25: 'Boeing VC-25A (Air Force One)',
  B742: 'Boeing 747-200',
  B744: 'Boeing 747-400',
  B748: 'Boeing 747-8',
  C32: 'Boeing C-32A (757-200 VIP)',
  C32A: 'Boeing C-32A (757-200 VIP)',
  C40: 'Boeing C-40B/C Clipper (737 VIP)',
  C37A: 'Gulfstream C-37A VIP',
  C37B: 'Gulfstream C-37B VIP',
  E4B: 'Boeing E-4B Nightwatch (NAOC)',
  E6: 'Boeing E-6B Mercury (TACAMO)',
  E3CF: 'Boeing E-3 Sentry AWACS',
  E3TF: 'Boeing E-3 Sentry AWACS',
  RC135: 'Boeing RC-135 Rivet Joint (SIGINT)',
  R135: 'Boeing RC-135 Rivet Joint (SIGINT)',
  P8: 'Boeing P-8A Poseidon Maritime Patrol',
  RQ4: 'Northrop Grumman RQ-4B Global Hawk',
  KC135: 'Boeing KC-135R Stratotanker',
  K35R: 'Boeing KC-135R Stratotanker',
  KC46: 'Boeing KC-46A Pegasus Tanker',
  A332: 'Airbus A330-200 / MRTT',
  MRTT: 'Airbus A330 MRTT Tanker',
  C17: 'Boeing C-17A Globemaster III',
  C5M: 'Lockheed C-5M Super Galaxy',
  C130: 'Lockheed C-130 Hercules',
  C30J: 'Lockheed Martin C-130J Super Hercules',
  A400: 'Airbus A400M Atlas',
  F16: 'General Dynamics F-16 Fighting Falcon',
  F15: 'McDonnell Douglas F-15 Eagle',
  F18: 'Boeing F/A-18 Hornet',
  F35: 'Lockheed Martin F-35 Lightning II',
  EUFI: 'Eurofighter Typhoon',
  RFAL: 'Dassault Rafale',
  B77W: 'Boeing 777-300ER',
  B77L: 'Boeing 777-200LR / Freighter',
  B77F: 'Boeing 777F Freighter',
  B788: 'Boeing 787-8 Dreamliner',
  B789: 'Boeing 787-9 Dreamliner',
  B78X: 'Boeing 787-10 Dreamliner',
  B738: 'Boeing 737-800',
  B38M: 'Boeing 737 MAX 8',
  B752: 'Boeing 757-200',
  B763: 'Boeing 767-300',
  A359: 'Airbus A350-900',
  A35K: 'Airbus A350-1000',
  A388: 'Airbus A380-800',
  A320: 'Airbus A320',
  A321: 'Airbus A321',
  A21N: 'Airbus A321neo',
  A319: 'Airbus A319',
  A333: 'Airbus A330-300',
  A343: 'Airbus A340-300',
  GLF5: 'Gulfstream G550',
  G550: 'Gulfstream G550',
  GLF6: 'Gulfstream G650',
  G650: 'Gulfstream G650',
  GLEX: 'Bombardier Global Express / 6000',
  GL7T: 'Bombardier Global 7500',
  FA8X: 'Dassault Falcon 8X',
  FA7X: 'Dassault Falcon 7X',
  IL76: 'Ilyushin Il-76 Strategic Airlifter',
  A124: 'Antonov An-124 Ruslan Heavy Airlifter'
};

export function resolveAircraftIdentity({ callsign = '', typeCode = '', registration = '', countryName = '', subtype = '' }) {
  const cs = String(callsign || '').trim().toUpperCase();
  const t = String(typeCode || '').trim().toUpperCase();
  const reg = String(registration || '').trim().toUpperCase();
  const typeDisplay = AIRFRAME_DISPLAY_NAMES[t] || (t ? `${t} Aircraft` : 'ADS-B Track');

  if (/^(AF1|AIRFORCE1)/.test(cs) || t === 'VC25' || reg === '82-8000' || reg === '92-9000') {
    return {
      specificAircraftName: 'Air Force One · Boeing VC-25A',
      operatorUnit: 'US Presidential Airlift Group · 89th Airlift Wing',
      vipNote: 'Presidential flight carrying the President of the United States (when POTUS is aboard).'
    };
  }
  if (/^(AF2|SAM\d|VENUS)/.test(cs) || t === 'C32' || t === 'C32A') {
    return {
      specificAircraftName: t ? typeDisplay : 'Boeing C-32A (USAF Special Air Mission)',
      operatorUnit: '89th Airlift Wing · Joint Base Andrews (USAF)',
      vipNote: 'US Vice President / Cabinet / Secretary of State / Congressional VIP Mission.'
    };
  }
  if (/^(SPAR|EXEC)/.test(cs) || t === 'C40' || t === 'C37A' || t === 'C37B') {
    return {
      specificAircraftName: typeDisplay,
      operatorUnit: `${countryName || 'USAF'} Special Airlift / Diplomatic Flight`,
      vipNote: 'Senior Government, Diplomatic & Combatant Command VIP Transport.'
    };
  }
  if (t === 'E4B' || /^(GORDO|ORDER|NIGHTWATCH)/.test(cs)) {
    return {
      specificAircraftName: 'Boeing E-4B Nightwatch (NAOC)',
      operatorUnit: 'USAF 1st Airborne Command Control Sqn',
      vipNote: 'National Airborne Operations Center — Strategic Command / Defense Leadership.'
    };
  }
  if (t === 'E6' || /^(SHADOW|IRON)/.test(cs)) {
    return {
      specificAircraftName: 'Boeing E-6B Mercury (TACAMO)',
      operatorUnit: 'US Navy Strategic Communications Wing ONE',
      vipNote: 'Airborne Strategic Nuclear Command & Control Relay.'
    };
  }
  if (/^COTAM/.test(cs)) {
    return {
      specificAircraftName: t ? `COTAM · ${typeDisplay}` : 'French Republic Presidential / Gov Flight',
      operatorUnit: 'Armée de l’Air · Escadron de Transport 60',
      vipNote: 'Carrying President / Prime Minister / Senior Ministers of the French Republic.'
    };
  }
  if (/^GAF/.test(cs) && (subtype === 'vip_gov' || ['A359', 'A321', 'A319', 'GLEX'].includes(t))) {
    return {
      specificAircraftName: `Luftwaffe Flugbereitschaft · ${typeDisplay}`,
      operatorUnit: 'German Federal Ministry of Defence Special Air Mission Wing',
      vipNote: 'German Chancellor / Federal President / Foreign Minister Transport.'
    };
  }
  if (/^KRF|^NOH/.test(cs) || reg === 'ZZ336' || reg === 'G-GBNI') {
    return {
      specificAircraftName: `UK Royal & Ministerial VIP · ${typeDisplay}`,
      operatorUnit: 'RAF No. 32 (The Royal) Squadron / Brize Norton',
      vipNote: 'UK Prime Minister, Royal Family & Foreign Secretary State Transport.'
    };
  }
  if (/^RSD/.test(cs)) {
    return {
      specificAircraftName: `Rossiya Special Flight Squadron · ${typeDisplay}`,
      operatorUnit: 'Special Flight Squadron (Kremlin State Fleet)',
      vipNote: 'Presidential / Senior Russian Federation State Delegation Aircraft.'
    };
  }
  if (/^(JF001|JAF001)/.test(cs)) {
    return {
      specificAircraftName: 'Japanese Air Force One (Boeing 777-300ER)',
      operatorUnit: 'JASDF Special Airlift Group (Chitose)',
      vipNote: 'Prime Minister / Emperor of Japan State Flight.'
    };
  }
  if (/^AIC001/.test(cs)) {
    return {
      specificAircraftName: 'Air India One (Boeing 777-300ER)',
      operatorUnit: 'Indian Air Force VVIP Communication Squadron',
      vipNote: 'Prime Minister / President of India State Flight.'
    };
  }
  if (/^(FORTE|GHAWK)/.test(cs) || t === 'RQ4') {
    return {
      specificAircraftName: 'Northrop Grumman RQ-4B Global Hawk',
      operatorUnit: 'USAF 9th Reconnaissance Wing / NATO AGS',
      vipNote: 'High-Altitude Long-Endurance (HALE) Strategic ISR Surveillance Drone.'
    };
  }
  if (/^(HOMER|JAKE|OLIVE)/.test(cs) || t === 'RC135' || t === 'R135') {
    return {
      specificAircraftName: 'Boeing RC-135 Rivet Joint / Cobra Ball',
      operatorUnit: 'USAF 55th Wing / RAF 51 Squadron',
      vipNote: 'Strategic Signals Intelligence (SIGINT) & Electronic Reconnaissance.'
    };
  }
  if (/^NATO/.test(cs) || t === 'E3CF' || t === 'E3TF') {
    return {
      specificAircraftName: 'Boeing E-3 Sentry AWACS',
      operatorUnit: 'NATO Airborne Early Warning & Control Force / USAF / RAF',
      vipNote: 'Airborne Early Warning Radar & Battle Management.'
    };
  }
  if (t === 'P8') {
    return {
      specificAircraftName: 'Boeing P-8A Poseidon',
      operatorUnit: `${countryName || 'Allied Navy'} Maritime Patrol Squadron`,
      vipNote: 'Anti-Submarine Warfare & Maritime Surface Surveillance.'
    };
  }
  if (/^(LAGR|NCHO|QID|GOLD|BLUE|SHELL)/.test(cs) || ['KC135', 'K35R', 'KC46', 'MRTT'].includes(t)) {
    return {
      specificAircraftName: typeDisplay,
      operatorUnit: `${countryName || 'Allied'} Air Refueling Wing`,
      vipNote: 'Active Aerial Refueling Track supporting fighter / ISR orbits.'
    };
  }
  if (/^(RCH|REACH)/.test(cs) || t === 'C17' || t === 'C5M') {
    return {
      specificAircraftName: t ? typeDisplay : 'Boeing C-17A Globemaster III (Air Mobility Command)',
      operatorUnit: `${countryName || 'USAF'} Air Mobility Command`,
      vipNote: 'Strategic Heavy Military Airlift Corridor.'
    };
  }

  return {
    specificAircraftName: typeDisplay,
    operatorUnit: subtype === 'military'
      ? `${countryName || 'National'} Defense / Military Aviation`
      : subtype === 'executive'
        ? `${countryName || 'Private'} Executive / Charter Aviation`
        : subtype === 'cargo'
          ? `${countryName || 'International'} Heavy Cargo Airlift`
          : `${countryName || 'Civil'} Aviation`,
    vipNote: null
  };
}

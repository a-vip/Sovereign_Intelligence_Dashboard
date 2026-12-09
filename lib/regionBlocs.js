/**
 * Sovereign Observatory — Geographic Regions & Multilateral Blocs
 *
 * Pure isomorphic module shared by Feed search/filtering and Map Marker filtering.
 * Uses clean semantic icon keys (rendered via Lucide SVGs) so icons look sharp across Windows, macOS, iOS, and Android.
 */

export const REGION_AND_BLOC_FILTERS = [
  // Geographic Regions
  {
    id: 'global',
    group: 'region',
    label: 'Global',
    iconKey: 'globe',
    lat: 20.0,
    lon: 12.0,
    reset: true,
    accent: '#0284c7',
    desc: 'All worldwide intelligence feeds and nodes'
  },
  {
    id: 'europe',
    group: 'region',
    label: 'Europe',
    iconKey: 'landmark',
    lat: 50.85,
    lon: 8.5,
    accent: '#38bdf8',
    desc: 'EU, United Kingdom, Switzerland, Nordics, Ukraine & EEA'
  },
  {
    id: 'americas',
    group: 'region',
    label: 'Americas',
    iconKey: 'compass',
    lat: 28.0,
    lon: -86.0,
    accent: '#a855f7',
    desc: 'North, Central & South America and Caribbean'
  },
  {
    id: 'indopac',
    group: 'region',
    label: 'Asia-Pac',
    iconKey: 'map-pin',
    lat: 24.5,
    lon: 118.0,
    accent: '#10b981',
    desc: 'East Asia, South Asia, ASEAN & Oceania'
  },
  {
    id: 'mena_africa',
    group: 'region',
    label: 'MENA & Africa',
    iconKey: 'sun',
    lat: 14.0,
    lon: 28.0,
    accent: '#f59e0b',
    desc: 'Middle East, North Africa & Sub-Saharan Africa'
  },
  // Multilateral Blocs
  {
    id: 'eu',
    group: 'bloc',
    label: 'EU',
    iconKey: 'scale',
    lat: 50.85,
    lon: 9.5,
    accent: '#2563eb',
    desc: 'European Union 27 Member States, AI Office & EU AI Act'
  },
  {
    id: 'g7',
    group: 'bloc',
    label: 'G7',
    iconKey: 'shield',
    wideGlobalView: true,
    accent: '#0ea5e9',
    desc: 'US, UK, Canada, France, Germany, Italy, Japan & EU (Hiroshima Process)'
  },
  {
    id: 'brics',
    group: 'bloc',
    label: 'BRICS+',
    iconKey: 'layers',
    wideGlobalView: true,
    accent: '#f97316',
    desc: 'Brazil, Russia, India, China, South Africa, Egypt, Ethiopia, Iran, UAE & Indonesia'
  },
  {
    id: 'asean',
    group: 'bloc',
    label: 'ASEAN',
    iconKey: 'network',
    lat: 6.0,
    lon: 109.0,
    accent: '#14b8a6',
    desc: 'Singapore, Indonesia, Vietnam, Thailand, Malaysia, Philippines & Brunei'
  },
  {
    id: 'au',
    group: 'bloc',
    label: 'African Union',
    iconKey: 'building-2',
    lat: 3.5,
    lon: 20.0,
    accent: '#22c55e',
    desc: 'African Union member states & Continental AI Strategy'
  },
  {
    id: 'un_multi',
    group: 'bloc',
    label: 'UN / Treaties',
    iconKey: 'award',
    wideGlobalView: true,
    accent: '#ec4899',
    desc: 'UNGA, UNIDIR, CCW/LAWS, UNESCO, OECD, G20 & Council of Europe'
  }
];

const PATTERNS = {
  europe: /\b(europe|european union|\beu\b|brussels|strasbourg|luxembourg|united kingdom|\buk\b|britain|london|cambridge|oxford|bletchley|france|paris|germany|berlin|munich|italy|rome|milan|spain|madrid|netherlands|amsterdam|hague|belgium|poland|warsaw|sweden|stockholm|finland|helsinki|norway|oslo|denmark|copenhagen|ireland|dublin|austria|vienna|switzerland|zurich|geneva|portugal|lisbon|greece|athens|czech|prague|romania|bucharest|hungary|budapest|ukraine|kyiv|estonia|tallinn|lithuania|latvia)\b/i,
  americas: /\b(united states|\bu\.s\.?\b|\busa\b|america|washington|california|san francisco|silicon valley|sacramento|new york|virginia|texas|austin|seattle|boston|chicago|massachusetts|florida|colorado|canada|ottawa|toronto|montreal|vancouver|mexico|brazil|brasilia|sao paulo|argentina|buenos aires|chile|santiago|colombia|bogota|peru|lima|costa rica|uruguay|montevideo|mercosur)\b/i,
  indopac: /\b(china|beijing|shanghai|shenzhen|hangzhou|taiwan|taipei|japan|tokyo|osaka|hiroshima|south korea|seoul|india|new delhi|bengaluru|mumbai|jamnagar|singapore|indonesia|jakarta|vietnam|hanoi|thailand|bangkok|malaysia|kuala lumpur|philippines|manila|australia|sydney|melbourne|canberra|new zealand|wellington|pakistan|bangladesh|asean|indo-pacific|asia-pacific)\b/i,
  mena_africa: /\b(africa|african union|kenya|nairobi|nigeria|lagos|abuja|south africa|johannesburg|pretoria|cape town|egypt|cairo|ethiopia|addis ababa|rwanda|kigali|ghana|accra|morocco|rabat|senegal|dakar|tunisia|mauritius|middle east|uae|united arab emirates|dubai|abu dhabi|saudi arabia|riyadh|qatar|doha|israel|tel aviv|jerusalem|iran|tehran|turkey|ankara|istanbul|jordan|lebanon|beirut)\b/i,
  eu: /\b(european union|\beu\b|eu ai act|digital omnibus|eu ai office|eurostat|eur-lex|edpb|brussels|strasbourg|luxembourg|cjeu|france|paris|germany|berlin|munich|italy|rome|spain|madrid|netherlands|amsterdam|belgium|poland|warsaw|sweden|stockholm|finland|helsinki|denmark|ireland|dublin|austria|vienna|portugal|greece|czech|romania|hungary|slovakia|bulgaria|croatia|estonia|latvia|lithuania|slovenia|malta|cyprus)\b/i,
  g7: /\b(united states|\bu\.s\.?\b|\busa\b|washington|california|new york|united kingdom|\buk\b|britain|london|canada|ottawa|toronto|france|paris|germany|berlin|italy|rome|japan|tokyo|hiroshima|european union|\beu\b|brussels|\bg7\b|hiroshima ai)\b/i,
  brics: /\b(\bbrics\b|brics\+|new development bank|kazan|brazil|brasilia|sao paulo|russia|moscow|st petersburg|india|new delhi|bengaluru|mumbai|china|beijing|shanghai|shenzhen|south africa|johannesburg|pretoria|cape town|egypt|cairo|ethiopia|addis ababa|iran|tehran|uae|united arab emirates|dubai|abu dhabi|indonesia|jakarta)\b/i,
  asean: /\b(\basean\b|singapore|indonesia|jakarta|vietnam|hanoi|ho chi minh|thailand|bangkok|malaysia|kuala lumpur|philippines|manila|brunei|cambodia|phnom penh|laos|vientiane|myanmar|yangon)\b/i,
  au: /\b(african union|\bau\b|smart africa|cipesa|addis ababa|kenya|nairobi|nigeria|lagos|abuja|south africa|johannesburg|pretoria|cape town|egypt|cairo|ethiopia|rwanda|kigali|ghana|accra|morocco|rabat|senegal|dakar|tunisia|mauritius|africa)\b/i,
  un_multi: /\b(united nations|\bun\b|unga|unidir|unesco|unoda|ccw|gge|autonomous weapons|killer robots|\blaws\b|\boecd\b|\bgp\s?ai\b|council of europe|cets\s*225|\bg20\b|baku|multilateral|geneva|new york|hague|international court|icrc)\b/i
};

/**
 * Matches a feed item, RSS item, or map marker against the active region or multilateral bloc filter.
 */
export function matchesRegionOrBloc(item, filterId = 'global') {
  if (!filterId || filterId === 'global') return true;
  if (!item) return false;

  const rx = PATTERNS[filterId];
  const hay = [
    item.location,
    item.title,
    item.name,
    item.country,
    item.jurisdiction,
    item.source,
    item.details?.summary,
    item.details?.region,
    item.details?.source,
    item.summary
  ]
    .filter(Boolean)
    .join(' ');

  if (rx && rx.test(hay)) return true;

  // Geographic bounding fallback for contiguous continental regions
  const lat = Number(item.canonicalLat ?? item.lat ?? item.latitude);
  const lon = Number(item.canonicalLon ?? item.lon ?? item.longitude);
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    if (filterId === 'europe') return lat >= 35 && lat <= 72 && lon >= -12 && lon <= 42;
    if (filterId === 'americas') return lat >= -56 && lat <= 75 && lon >= -168 && lon <= -32;
    if (filterId === 'indopac') return lat >= -48 && lat <= 56 && lon >= 65 && lon <= 179;
    if (filterId === 'mena_africa') return lat >= -36 && lat <= 38 && lon >= -18 && lon <= 63;
    if (filterId === 'asean') return lat >= -11 && lat <= 28 && lon >= 92 && lon <= 141;
  }

  return false;
}

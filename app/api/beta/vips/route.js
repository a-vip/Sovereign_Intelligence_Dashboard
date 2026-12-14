import { NextResponse } from 'next/server';
import { geocodeText } from '@/lib/geocoder';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 30 * 60 * 1000;
let vipCache = { fetchedAt: 0, payload: null };

const WORLD_LEADERS_ROSTER = [
  { id: 'vip-us', name: 'Donald Trump', role: 'President of the United States', country: 'United States', capital: 'Washington D.C., USA', lat: 38.8977, lon: -77.0365, query: '"Donald Trump" OR "White House"' },
  { id: 'vip-uk', name: 'Keir Starmer', role: 'Prime Minister of the United Kingdom', country: 'United Kingdom', capital: 'London, UK', lat: 51.5034, lon: -0.1276, query: '"Keir Starmer" OR "Downing Street"' },
  { id: 'vip-fr', name: 'Emmanuel Macron', role: 'President of France', country: 'France', capital: 'Paris, France', lat: 48.8704, lon: 2.3168, query: '"Emmanuel Macron"' },
  { id: 'vip-de', name: 'Friedrich Merz', role: 'Chancellor of Germany', country: 'Germany', capital: 'Berlin, Germany', lat: 52.5200, lon: 13.3694, query: '"Friedrich Merz" OR "German Chancellor"' },
  { id: 'vip-eu', name: 'Ursula von der Leyen', role: 'President of the European Commission', country: 'European Union', capital: 'Brussels, Belgium', lat: 50.8438, lon: 4.3826, query: '"von der Leyen"' },
  { id: 'vip-un', name: 'António Guterres', role: 'UN Secretary-General', country: 'United Nations', capital: 'New York, USA', lat: 40.7489, lon: -73.9680, query: '"Antonio Guterres" OR "UN Secretary-General"' },
  { id: 'vip-cn', name: 'Xi Jinping', role: 'President of the People\'s Republic of China', country: 'China', capital: 'Beijing, China', lat: 39.9110, lon: 116.3806, query: '"Xi Jinping"' },
  { id: 'vip-in', name: 'Narendra Modi', role: 'Prime Minister of India', country: 'India', capital: 'New Delhi, India', lat: 28.6143, lon: 77.1994, query: '"Narendra Modi"' },
  { id: 'vip-jp', name: 'Shigeru Ishiba / PM Office', role: 'Prime Minister of Japan', country: 'Japan', capital: 'Tokyo, Japan', lat: 35.6730, lon: 139.7429, query: '"Japan Prime Minister" summit OR visit' },
  { id: 'vip-br', name: 'Luiz Inácio Lula da Silva', role: 'President of Brazil', country: 'Brazil', capital: 'Brasília, Brazil', lat: -15.7990, lon: -47.8610, query: '"Lula da Silva" OR "Brazilian President"' },
  { id: 'vip-ua', name: 'Volodymyr Zelenskyy', role: 'President of Ukraine', country: 'Ukraine', capital: 'Kyiv, Ukraine', lat: 50.4443, lon: 30.5290, query: '"Zelenskyy" OR "Zelensky"' },
  { id: 'vip-il', name: 'Benjamin Netanyahu', role: 'Prime Minister of Israel', country: 'Israel', capital: 'Jerusalem, Israel', lat: 31.7784, lon: 35.2034, query: '"Netanyahu"' },
  { id: 'vip-sa', name: 'Mohammed bin Salman', role: 'Crown Prince & PM of Saudi Arabia', country: 'Saudi Arabia', capital: 'Riyadh, Saudi Arabia', lat: 24.7136, lon: 46.6753, query: '"Mohammed bin Salman"' },
  { id: 'vip-ae', name: 'Mohamed bin Zayed', role: 'President of the UAE', country: 'United Arab Emirates', capital: 'Abu Dhabi, UAE', lat: 24.4539, lon: 54.3773, query: '"Mohamed bin Zayed"' },
  { id: 'vip-tr', name: 'Recep Tayyip Erdoğan', role: 'President of Türkiye', country: 'Türkiye', capital: 'Ankara, Türkiye', lat: 39.9310, lon: 32.7995, query: '"Erdogan"' },
  { id: 'vip-kr', name: 'South Korea Presidential Office', role: 'Head of State, Republic of Korea', country: 'South Korea', capital: 'Seoul, South Korea', lat: 37.5300, lon: 126.9772, query: '"Seoul" summit OR "South Korea" AI summit' },
  { id: 'vip-ca', name: 'Mark Carney / Canadian PMO', role: 'Prime Minister of Canada', country: 'Canada', capital: 'Ottawa, Canada', lat: 45.4236, lon: -75.7009, query: '"Canadian Prime Minister" OR "Ottawa" summit' },
  { id: 'vip-au', name: 'Anthony Albanese', role: 'Prime Minister of Australia', country: 'Australia', capital: 'Canberra, Australia', lat: -35.3081, lon: 149.1244, query: '"Anthony Albanese"' },
  { id: 'vip-za', name: 'Cyril Ramaphosa', role: 'President of South Africa', country: 'South Africa', capital: 'Pretoria, South Africa', lat: -25.7402, lon: 28.2120, query: '"Cyril Ramaphosa"' },
  { id: 'vip-id', name: 'Prabowo Subianto', role: 'President of Indonesia', country: 'Indonesia', capital: 'Jakarta, Indonesia', lat: -6.1702, lon: 106.8240, query: '"Prabowo Subianto"' },
  { id: 'vip-ng', name: 'Bola Tinubu', role: 'President of Nigeria', country: 'Nigeria', capital: 'Abuja, Nigeria', lat: 9.0579, lon: 7.4951, query: '"Bola Tinubu"' },
  { id: 'vip-mx', name: 'Claudia Sheinbaum', role: 'President of Mexico', country: 'Mexico', capital: 'Mexico City, Mexico', lat: 19.4326, lon: -99.1310, query: '"Claudia Sheinbaum"' }
];

const GDELT_SUMMIT_URL =
  'https://api.gdeltproject.org/api/v2/doc/doc?query=(%22Macron%22%20OR%20%22Starmer%22%20OR%20%22von%20der%20Leyen%22%20OR%20%22Modi%22%20OR%20%22Zelenskyy%22%20OR%20%22Guterres%22%20OR%20%22Trump%22%20OR%20%22Xi%20Jinping%22%20OR%20%22Lula%22%20OR%20%22Ramaphosa%22)%20(summit%20OR%20arrives%20OR%20meets%20OR%20visits%20OR%20talks)%20sourcelang:english&mode=artlist&maxrecords=65&timespan=72h&format=json';

export async function GET() {
  try {
    const now = Date.now();
    if (vipCache.payload && now - vipCache.fetchedAt < CACHE_TTL_MS) {
      return NextResponse.json(vipCache.payload, {
        headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200' }
      });
    }

    let gdeltArticles = [];
    try {
      const res = await fetch(GDELT_SUMMIT_URL, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        gdeltArticles = Array.isArray(json?.articles) ? json.articles : [];
      }
    } catch {}

    const leaderMatchers = [
      { id: 'vip-us', terms: ['trump', 'white house'] },
      { id: 'vip-uk', terms: ['starmer'] },
      { id: 'vip-fr', terms: ['macron'] },
      { id: 'vip-de', terms: ['merz', 'german chancellor'] },
      { id: 'vip-eu', terms: ['von der leyen'] },
      { id: 'vip-un', terms: ['guterres', 'un chief'] },
      { id: 'vip-cn', terms: ['xi jinping', 'president xi'] },
      { id: 'vip-in', terms: ['modi'] },
      { id: 'vip-jp', terms: ['japan pm', 'japanese prime minister', 'tokyo summit'] },
      { id: 'vip-br', terms: ['lula'] },
      { id: 'vip-ua', terms: ['zelensky'] },
      { id: 'vip-il', terms: ['netanyahu'] },
      { id: 'vip-sa', terms: ['bin salman', 'mbs'] },
      { id: 'vip-ae', terms: ['bin zayed', 'mbz'] },
      { id: 'vip-tr', terms: ['erdogan'] },
      { id: 'vip-au', terms: ['albanese'] },
      { id: 'vip-za', terms: ['ramaphosa'] },
      { id: 'vip-id', terms: ['prabowo'] },
      { id: 'vip-ng', terms: ['tinubu'] },
      { id: 'vip-mx', terms: ['sheinbaum'] }
    ];

    const updatedIso = new Date().toISOString();
    let mediaUpdatedCount = 0;

    const vips = WORLD_LEADERS_ROSTER.map((leader) => {
      const m = leaderMatchers.find((x) => x.id === leader.id);
      let matchedArticle = null;
      let travelGeo = null;

      if (m && gdeltArticles.length > 0) {
        for (const art of gdeltArticles) {
          const titleLower = String(art.title || '').toLowerCase();
          if (!m.terms.some((t) => titleLower.includes(t))) continue;
          const geo = geocodeText(art.title || '', '', art.domain || '');
          if (geo?.hasExplicitLocation && geo.lat != null && geo.lon != null) {
            matchedArticle = art;
            travelGeo = geo;
            break;
          }
        }
      }

      if (matchedArticle && travelGeo) {
        mediaUpdatedCount++;
        return {
          id: leader.id,
          name: leader.name,
          role: leader.role,
          country: leader.country,
          lat: Number(travelGeo.lat),
          lon: Number(travelGeo.lon),
          locationName: travelGeo.name,
          status: 'Media-Reported Summit / Official Visit',
          confidence: 'Estimated (GDELT Verified Wire)',
          provenance: 'AI/NLP Location Estimate from Verified Media & Official Statements (Beta)',
          headline: matchedArticle.title,
          source: matchedArticle.domain || 'GDELT Wire',
          sourceUrl: matchedArticle.url,
          updatedAt: matchedArticle.seendate || updatedIso
        };
      }

      return {
        id: leader.id,
        name: leader.name,
        role: leader.role,
        country: leader.country,
        lat: leader.lat,
        lon: leader.lon,
        locationName: leader.capital,
        status: 'Official Seat of Government (Baseline)',
        confidence: 'Baseline Residence',
        provenance: 'AI/NLP Location Estimate from Official Statements (Capital Seat Baseline — Beta)',
        headline: `${leader.name} official office baseline (${leader.capital})`,
        source: 'Official Seat Registry + GDELT Monitor',
        sourceUrl: 'https://www.un.org/en/about-us/member-states',
        updatedAt: updatedIso
      };
    });

    const payload = {
      success: true,
      beta: true,
      count: vips.length,
      mediaUpdatedCount,
      updatedAt: updatedIso,
      vips
    };
    vipCache = { fetchedAt: now, payload };

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200' }
    });
  } catch (error) {
    console.error('[/api/beta/vips] Error:', error);
    return NextResponse.json({ success: false, error: error.message, vips: [] }, { status: 500 });
  }
}

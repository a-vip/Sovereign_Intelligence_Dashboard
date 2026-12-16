/**
 * Fact-Checked December 2026 Rosters for World Leaders (Global North & Global South)
 * and Global Tech & AI Oligarchs / Power Brokers.
 */

export const RELIABLE_TIER1_DOMAINS = [
  'reuters.com',
  'apnews.com',
  'bbc.com',
  'bbc.co.uk',
  'ft.com',
  'bloomberg.com',
  'aljazeera.com',
  'france24.com',
  'dw.com',
  'nhk.or.jp',
  'cnbc.com',
  'gov.uk',
  'whitehouse.gov',
  'europa.eu',
  'un.org',
  'theguardian.com',
  'nytimes.com',
  'washingtonpost.com',
  'techcrunch.com',
  'wired.com',
  'nikkei.com',
  'english.kyodonews.net',
  'scmp.com'
];

export function formatTimeAgo(isoString) {
  const ts = Date.parse(isoString || '');
  if (!Number.isFinite(ts) || ts <= 0) return 'recently verified';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 48) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  return `${diffDays}d ago`;
}

export const WORLD_LEADERS_ROSTER = [
  { id: 'vip-us', name: 'Donald Trump', initials: 'DT', wikiSlug: 'Donald_Trump', role: 'President of the United States', country: 'United States', capital: 'Washington D.C., USA', lat: 38.8977, lon: -77.0365, officialUrl: 'https://www.whitehouse.gov/', terms: ['donald trump', 'president trump'] },
  { id: 'vip-uk', name: 'Andy Burnham', initials: 'AB', wikiSlug: 'Andy_Burnham', role: 'Prime Minister of the United Kingdom', country: 'United Kingdom', capital: 'London, UK', lat: 51.5034, lon: -0.1276, officialUrl: 'https://www.gov.uk/government/organisations/prime-ministers-office-10-downing-street', terms: ['andy burnham', 'burnham'] },
  { id: 'vip-fr', name: 'Emmanuel Macron', initials: 'EM', wikiSlug: 'Emmanuel_Macron', role: 'President of France', country: 'France', capital: 'Paris, France', lat: 48.8704, lon: 2.3168, officialUrl: 'https://www.elysee.fr/en', terms: ['emmanuel macron', 'macron'] },
  { id: 'vip-de', name: 'Friedrich Merz', initials: 'FM', wikiSlug: 'Friedrich_Merz', role: 'Chancellor of Germany', country: 'Germany', capital: 'Berlin, Germany', lat: 52.5200, lon: 13.3694, officialUrl: 'https://www.bundeskanzler.de/bk-en', terms: ['friedrich merz', 'merz'] },
  { id: 'vip-it', name: 'Giorgia Meloni', initials: 'GM', wikiSlug: 'Giorgia_Meloni', role: 'Prime Minister of Italy', country: 'Italy', capital: 'Rome, Italy', lat: 41.9012, lon: 12.4800, officialUrl: 'https://www.governo.it/en', terms: ['giorgia meloni', 'meloni'] },
  { id: 'vip-eu', name: 'Ursula von der Leyen', initials: 'UL', wikiSlug: 'Ursula_von_der_Leyen', role: 'President of the European Commission', country: 'European Union', capital: 'Brussels, Belgium', lat: 50.8438, lon: 4.3826, officialUrl: 'https://ec.europa.eu/', terms: ['von der leyen'] },
  { id: 'vip-un', name: 'António Guterres', initials: 'AG', wikiSlug: 'António_Guterres', role: 'UN Secretary-General', country: 'United Nations', capital: 'New York, USA', lat: 40.7489, lon: -73.9680, officialUrl: 'https://www.un.org/sg/en', terms: ['guterres', 'un secretary-general'] },
  { id: 'vip-ru', name: 'Vladimir Putin', initials: 'VP', wikiSlug: 'Vladimir_Putin', role: 'President of the Russian Federation', country: 'Russia', capital: 'Moscow, Russia', lat: 55.7520, lon: 37.6175, officialUrl: 'http://en.kremlin.ru/', terms: ['vladimir putin', 'putin'] },
  { id: 'vip-cn', name: 'Xi Jinping', initials: 'XJ', wikiSlug: 'Xi_Jinping', role: 'President of the People\'s Republic of China', country: 'China', capital: 'Beijing, China', lat: 39.9110, lon: 116.3806, officialUrl: 'https://english.www.gov.cn/', terms: ['xi jinping', 'president xi'] },
  { id: 'vip-in', name: 'Narendra Modi', initials: 'NM', wikiSlug: 'Narendra_Modi', role: 'Prime Minister of India', country: 'India', capital: 'New Delhi, India', lat: 28.6143, lon: 77.1994, officialUrl: 'https://www.pmindia.gov.in/en/', terms: ['narendra modi', 'modi'] },
  { id: 'vip-jp', name: 'Sanae Takaichi', initials: 'ST', wikiSlug: 'Sanae_Takaichi', role: 'Prime Minister of Japan', country: 'Japan', capital: 'Tokyo, Japan', lat: 35.6730, lon: 139.7429, officialUrl: 'https://japan.kantei.go.jp/', terms: ['sanae takaichi', 'takaichi'] },
  { id: 'vip-kr', name: 'Lee Jae-myung', initials: 'LM', wikiSlug: 'Lee_Jae-myung', role: 'President, Republic of Korea', country: 'South Korea', capital: 'Seoul, South Korea', lat: 37.5300, lon: 126.9772, officialUrl: 'https://eng.president.go.kr/', terms: ['lee jae-myung'] },
  { id: 'vip-ca', name: 'Mark Carney', initials: 'MC', wikiSlug: 'Mark_Carney', role: 'Prime Minister of Canada', country: 'Canada', capital: 'Ottawa, Canada', lat: 45.4236, lon: -75.7009, officialUrl: 'https://www.pm.gc.ca/en', terms: ['mark carney', 'carney'] },
  { id: 'vip-au', name: 'Anthony Albanese', initials: 'AA', wikiSlug: 'Anthony_Albanese', role: 'Prime Minister of Australia', country: 'Australia', capital: 'Canberra, Australia', lat: -35.3081, lon: 149.1244, officialUrl: 'https://www.pm.gov.au/', terms: ['anthony albanese', 'albanese'] },
  { id: 'vip-ua', name: 'Volodymyr Zelenskyy', initials: 'VZ', wikiSlug: 'Volodymyr_Zelenskyy', role: 'President of Ukraine', country: 'Ukraine', capital: 'Kyiv, Ukraine', lat: 50.4443, lon: 30.5290, officialUrl: 'https://www.president.gov.ua/en', terms: ['zelenskyy', 'zelensky'] },
  { id: 'vip-il', name: 'Gadi Eisenkot', initials: 'GE', wikiSlug: 'Gadi_Eisenkot', role: 'Prime Minister of Israel', country: 'Israel', capital: 'Jerusalem, Israel', lat: 31.7784, lon: 35.2034, officialUrl: 'https://www.gov.il/en', terms: ['gadi eisenkot', 'eisenkot'] },
  { id: 'vip-sa', name: 'Mohammed bin Salman', initials: 'MS', wikiSlug: 'Mohammed_bin_Salman', role: 'Crown Prince & PM of Saudi Arabia', country: 'Saudi Arabia', capital: 'Riyadh, Saudi Arabia', lat: 24.7136, lon: 46.6753, officialUrl: 'https://www.my.gov.sa/', terms: ['mohammed bin salman', 'bin salman'] },
  { id: 'vip-ae', name: 'Mohamed bin Zayed', initials: 'MZ', wikiSlug: 'Mohamed_bin_Zayed_Al_Nahyan', role: 'President of the UAE', country: 'United Arab Emirates', capital: 'Abu Dhabi, UAE', lat: 24.4539, lon: 54.3773, officialUrl: 'https://u.ae/en', terms: ['mohamed bin zayed', 'bin zayed'] },
  { id: 'vip-ir', name: 'Masoud Pezeshkian', initials: 'MP', wikiSlug: 'Masoud_Pezeshkian', role: 'President of Iran', country: 'Iran', capital: 'Tehran, Iran', lat: 35.6892, lon: 51.3890, officialUrl: 'https://www.president.ir/en', terms: ['masoud pezeshkian', 'pezeshkian'] },
  { id: 'vip-tr', name: 'Recep Tayyip Erdoğan', initials: 'RE', wikiSlug: 'Recep_Tayyip_Erdoğan', role: 'President of Türkiye', country: 'Türkiye', capital: 'Ankara, Türkiye', lat: 39.9310, lon: 32.7995, officialUrl: 'https://www.tccb.gov.tr/en/', terms: ['erdogan', 'erdoğan'] },
  // Global South — Latin America, Africa, South & Southeast Asia
  { id: 'vip-br', name: 'Luiz Inácio Lula da Silva', initials: 'LL', wikiSlug: 'Luiz_Inácio_Lula_da_Silva', role: 'President of Brazil', country: 'Brazil', capital: 'Brasília, Brazil', lat: -15.7990, lon: -47.8610, officialUrl: 'https://www.gov.br/planalto/en', terms: ['lula da silva', 'president lula'] },
  { id: 'vip-mx', name: 'Claudia Sheinbaum', initials: 'CS', wikiSlug: 'Claudia_Sheinbaum', role: 'President of Mexico', country: 'Mexico', capital: 'Mexico City, Mexico', lat: 19.4326, lon: -99.1310, officialUrl: 'https://www.gob.mx/presidencia', terms: ['claudia sheinbaum', 'sheinbaum'] },
  { id: 'vip-ar', name: 'Javier Milei', initials: 'JM', wikiSlug: 'Javier_Milei', role: 'President of Argentina', country: 'Argentina', capital: 'Buenos Aires, Argentina', lat: -34.6083, lon: -58.3712, officialUrl: 'https://www.casarosada.gob.ar/', terms: ['javier milei', 'milei'] },
  { id: 'vip-cl', name: 'José Antonio Kast', initials: 'JK', wikiSlug: 'José_Antonio_Kast', role: 'President of Chile', country: 'Chile', capital: 'Santiago, Chile', lat: -33.4429, lon: -70.6539, officialUrl: 'https://www.gob.cl/', terms: ['jose antonio kast', 'josé antonio kast', 'president kast'] },
  { id: 'vip-co', name: 'Abelardo de la Espriella', initials: 'AE', wikiSlug: 'Abelardo_de_la_Espriella', role: 'President of Colombia', country: 'Colombia', capital: 'Bogotá, Colombia', lat: 4.5981, lon: -74.0758, officialUrl: 'https://www.presidencia.gov.co/', terms: ['abelardo de la espriella', 'espriella'] },
  { id: 'vip-za', name: 'Cyril Ramaphosa', initials: 'CR', wikiSlug: 'Cyril_Ramaphosa', role: 'President of South Africa', country: 'South Africa', capital: 'Pretoria, South Africa', lat: -25.7402, lon: 28.2120, officialUrl: 'https://www.thepresidency.gov.za/', terms: ['cyril ramaphosa', 'ramaphosa'] },
  { id: 'vip-ng', name: 'Bola Tinubu', initials: 'BT', wikiSlug: 'Bola_Tinubu', role: 'President of Nigeria', country: 'Nigeria', capital: 'Abuja, Nigeria', lat: 9.0579, lon: 7.4951, officialUrl: 'https://statehouse.gov.ng/', terms: ['bola tinubu', 'tinubu'] },
  { id: 'vip-eg', name: 'Abdel Fattah el-Sisi', initials: 'AS', wikiSlug: 'Abdel_Fattah_el-Sisi', role: 'President of Egypt', country: 'Egypt', capital: 'Cairo, Egypt', lat: 30.0444, lon: 31.2357, officialUrl: 'https://www.presidency.eg/en/', terms: ['el-sisi', 'sisi', 'egypt president'] },
  { id: 'vip-ke', name: 'William Ruto', initials: 'WR', wikiSlug: 'William_Ruto', role: 'President of Kenya', country: 'Kenya', capital: 'Nairobi, Kenya', lat: -1.2921, lon: 36.8219, officialUrl: 'https://www.president.go.ke/', terms: ['william ruto', 'ruto'] },
  { id: 'vip-et', name: 'Abiy Ahmed', initials: 'AH', wikiSlug: 'Abiy_Ahmed', role: 'Prime Minister of Ethiopia', country: 'Ethiopia', capital: 'Addis Ababa, Ethiopia', lat: 9.0320, lon: 38.7469, officialUrl: 'https://www.pmo.gov.et/', terms: ['abiy ahmed'] },
  { id: 'vip-rw', name: 'Paul Kagame', initials: 'PK', wikiSlug: 'Paul_Kagame', role: 'President of Rwanda', country: 'Rwanda', capital: 'Kigali, Rwanda', lat: -1.9441, lon: 30.0619, officialUrl: 'https://www.paulkagame.com/', terms: ['paul kagame', 'kagame'] },
  { id: 'vip-id', name: 'Prabowo Subianto', initials: 'PS', wikiSlug: 'Prabowo_Subianto', role: 'President of Indonesia', country: 'Indonesia', capital: 'Jakarta, Indonesia', lat: -6.1702, lon: 106.8240, officialUrl: 'https://www.presidenri.go.id/', terms: ['prabowo subianto', 'prabowo'] },
  { id: 'vip-vn', name: 'Tô Lâm', initials: 'TL', wikiSlug: 'Tô_Lâm', role: 'President of Vietnam', country: 'Vietnam', capital: 'Hanoi, Vietnam', lat: 21.0285, lon: 105.8542, officialUrl: 'https://en.baochinhphu.vn/', terms: ['to lam', 'tô lâm'] },
  { id: 'vip-my', name: 'Anwar Ibrahim', initials: 'AI', wikiSlug: 'Anwar_Ibrahim', role: 'Prime Minister of Malaysia', country: 'Malaysia', capital: 'Putrajaya / Kuala Lumpur, Malaysia', lat: 2.9264, lon: 101.6964, officialUrl: 'https://www.pmo.gov.my/', terms: ['anwar ibrahim'] },
  { id: 'vip-sg', name: 'Lawrence Wong', initials: 'LW', wikiSlug: 'Lawrence_Wong', role: 'Prime Minister of Singapore', country: 'Singapore', capital: 'Singapore', lat: 1.3521, lon: 103.8198, officialUrl: 'https://www.pmo.gov.sg/', terms: ['lawrence wong'] },
  { id: 'vip-ph', name: 'Ferdinand Marcos Jr.', initials: 'FM', wikiSlug: 'Bongbong_Marcos', role: 'President of the Philippines', country: 'Philippines', capital: 'Manila, Philippines', lat: 14.5995, lon: 120.9842, officialUrl: 'https://op-proper.gov.ph/', terms: ['ferdinand marcos', 'bongbong marcos'] },
  { id: 'vip-th', name: 'Anutin Charnvirakul', initials: 'AC', wikiSlug: 'Anutin_Charnvirakul', role: 'Prime Minister of Thailand', country: 'Thailand', capital: 'Bangkok, Thailand', lat: 13.7563, lon: 100.5018, officialUrl: 'https://www.thaigov.go.th/', terms: ['anutin charnvirakul', 'anutin'] },
  { id: 'vip-pk', name: 'Shehbaz Sharif', initials: 'SS', wikiSlug: 'Shehbaz_Sharif', role: 'Prime Minister of Pakistan', country: 'Pakistan', capital: 'Islamabad, Pakistan', lat: 33.6844, lon: 73.0479, officialUrl: 'https://pmo.gov.pk/', terms: ['shehbaz sharif'] },
  { id: 'vip-bd', name: 'Tarique Rahman', initials: 'TR', wikiSlug: 'Tarique_Rahman', role: 'Prime Minister of Bangladesh', country: 'Bangladesh', capital: 'Dhaka, Bangladesh', lat: 23.8103, lon: 90.4125, officialUrl: 'https://pmo.gov.bd/', terms: ['tarique rahman'] }
];

export const TECH_OLIGARCHS_ROSTER = [
  { id: 'tech-altman', name: 'Sam Altman', initials: 'SA', wikiSlug: 'Sam_Altman', role: 'CEO, OpenAI (San Francisco)', country: 'United States', capital: 'San Francisco, USA', lat: 37.7749, lon: -122.4194, officialUrl: 'https://openai.com/news/', terms: ['sam altman'] },
  { id: 'tech-amodei', name: 'Dario Amodei', initials: 'DA', wikiSlug: 'Dario_Amodei', role: 'CEO, Anthropic (San Francisco)', country: 'United States', capital: 'San Francisco, USA', lat: 37.7905, lon: -122.4005, officialUrl: 'https://www.anthropic.com/news', terms: ['dario amodei'] },
  { id: 'tech-huang', name: 'Jensen Huang', initials: 'JH', wikiSlug: 'Jensen_Huang', role: 'CEO, NVIDIA (Santa Clara)', country: 'United States', capital: 'Santa Clara, Silicon Valley, USA', lat: 37.3708, lon: -122.0375, officialUrl: 'https://nvidianews.nvidia.com/', terms: ['jensen huang'] },
  { id: 'tech-musk', name: 'Elon Musk', initials: 'EM', wikiSlug: 'Elon_Musk', role: 'CEO, xAI / SpaceX / Tesla (Austin / Memphis)', country: 'United States', capital: 'Austin, Texas, USA', lat: 30.2672, lon: -97.7431, officialUrl: 'https://x.ai/news', terms: ['elon musk'] },
  { id: 'tech-hassabis', name: 'Demis Hassabis', initials: 'DH', wikiSlug: 'Demis_Hassabis', role: 'CEO, Google DeepMind (London)', country: 'United Kingdom', capital: 'London, UK', lat: 51.5320, lon: -0.1233, officialUrl: 'https://deepmind.google/discover/blog/', terms: ['demis hassabis'] },
  { id: 'tech-pichai', name: 'Sundar Pichai', initials: 'SP', wikiSlug: 'Sundar_Pichai', role: 'CEO, Alphabet / Google (Mountain View)', country: 'United States', capital: 'Mountain View, California, USA', lat: 37.4220, lon: -122.0841, officialUrl: 'https://blog.google/', terms: ['sundar pichai'] },
  { id: 'tech-nadella', name: 'Satya Nadella', initials: 'SN', wikiSlug: 'Satya_Nadella', role: 'CEO, Microsoft (Redmond)', country: 'United States', capital: 'Redmond / Seattle, USA', lat: 47.6740, lon: -122.1215, officialUrl: 'https://news.microsoft.com/', terms: ['satya nadella'] },
  { id: 'tech-zuck', name: 'Mark Zuckerberg', initials: 'MZ', wikiSlug: 'Mark_Zuckerberg', role: 'CEO, Meta (Menlo Park)', country: 'United States', capital: 'Menlo Park, California, USA', lat: 37.4848, lon: -122.1484, officialUrl: 'https://about.fb.com/news/', terms: ['mark zuckerberg', 'zuckerberg'] },
  { id: 'tech-cook', name: 'Tim Cook', initials: 'TC', wikiSlug: 'Tim_Cook', role: 'CEO, Apple (Cupertino)', country: 'United States', capital: 'Cupertino, California, USA', lat: 37.3346, lon: -122.0090, officialUrl: 'https://www.apple.com/newsroom/', terms: ['tim cook'] },
  { id: 'tech-bezos', name: 'Jeff Bezos', initials: 'JB', wikiSlug: 'Jeff_Bezos', role: 'Founder, Amazon / Blue Origin (Miami)', country: 'United States', capital: 'Miami, Florida, USA', lat: 25.7907, lon: -80.1300, officialUrl: 'https://www.aboutamazon.com/news', terms: ['jeff bezos'] },
  { id: 'tech-ellison', name: 'Larry Ellison', initials: 'LE', wikiSlug: 'Larry_Ellison', role: 'CTO & Chair, Oracle / Stargate Compute', country: 'United States', capital: 'Austin, Texas, USA', lat: 30.2420, lon: -97.7210, officialUrl: 'https://www.oracle.com/news/', terms: ['larry ellison'] },
  { id: 'tech-karp', name: 'Alex Karp', initials: 'AK', wikiSlug: 'Alex_Karp', role: 'CEO, Palantir Technologies (Denver)', country: 'United States', capital: 'Denver, Colorado, USA', lat: 39.7392, lon: -104.9903, officialUrl: 'https://www.palantir.com/newsroom/', terms: ['alex karp', 'palantir'] },
  { id: 'tech-thiel', name: 'Peter Thiel', initials: 'PT', wikiSlug: 'Peter_Thiel', role: 'Chair, Palantir / Founders Fund', country: 'United States', capital: 'Los Angeles, California, USA', lat: 34.0522, lon: -118.2437, officialUrl: 'https://foundersfund.com/', terms: ['peter thiel'] },
  { id: 'tech-luckey', name: 'Palmer Luckey', initials: 'PL', wikiSlug: 'Palmer_Luckey', role: 'Founder, Anduril Industries (Defense AI)', country: 'United States', capital: 'Costa Mesa / Los Angeles, USA', lat: 33.6846, lon: -117.8867, officialUrl: 'https://www.anduril.com/newsroom', terms: ['palmer luckey', 'anduril'] },
  { id: 'tech-mensch', name: 'Arthur Mensch', initials: 'AM', wikiSlug: 'Arthur_Mensch', role: 'CEO, Mistral AI (Paris)', country: 'France', capital: 'Paris, France', lat: 48.8566, lon: 2.3522, officialUrl: 'https://mistral.ai/news/', terms: ['arthur mensch', 'mistral ai'] },
  { id: 'tech-liang', name: 'Liang Wenfeng', initials: 'LW', wikiSlug: 'Liang_Wenfeng', role: 'Founder, DeepSeek (Hangzhou)', country: 'China', capital: 'Hangzhou, China', lat: 30.2741, lon: 120.1551, officialUrl: 'https://www.deepseek.com/', terms: ['liang wenfeng', 'deepseek'] },
  { id: 'tech-ma', name: 'Ma Huateng (Pony Ma)', initials: 'MH', wikiSlug: 'Ma_Huateng', role: 'Chair & CEO, Tencent (Shenzhen)', country: 'China', capital: 'Shenzhen, China', lat: 22.5431, lon: 114.0579, officialUrl: 'https://www.tencent.com/en-us/media.html', terms: ['ma huateng', 'pony ma'] },
  { id: 'tech-robinli', name: 'Robin Li', initials: 'RL', wikiSlug: 'Robin_Li', role: 'CEO, Baidu (Beijing)', country: 'China', capital: 'Beijing, China', lat: 40.0569, lon: 116.3075, officialUrl: 'https://ir.baidu.com/', terms: ['robin li', 'baidu'] },
  { id: 'tech-renzhengfei', name: 'Ren Zhengfei', initials: 'RZ', wikiSlug: 'Ren_Zhengfei', role: 'Founder & CEO, Huawei (Shenzhen)', country: 'China', capital: 'Shenzhen, China', lat: 22.6520, lon: 114.0600, officialUrl: 'https://www.huawei.com/en/news', terms: ['ren zhengfei'] },
  { id: 'tech-ccwei', name: 'C. C. Wei', initials: 'CW', wikiSlug: 'C._C._Wei', role: 'Chair & CEO, TSMC (Hsinchu)', country: 'Taiwan', capital: 'Hsinchu, Taiwan', lat: 24.7736, lon: 121.0102, officialUrl: 'https://pr.tsmc.com/english/latest-news', terms: ['c. c. wei', 'c.c. wei', 'tsmc'] },
  { id: 'tech-fouquet', name: 'Christophe Fouquet', initials: 'CF', wikiSlug: 'Christophe_Fouquet', role: 'CEO, ASML (Veldhoven · EUV Lithography)', country: 'Netherlands', capital: 'Eindhoven / Veldhoven, Netherlands', lat: 51.4060, lon: 5.4125, officialUrl: 'https://www.asml.com/en/news', terms: ['christophe fouquet', 'asml'] },
  { id: 'tech-son', name: 'Masayoshi Son', initials: 'MS', wikiSlug: 'Masayoshi_Son', role: 'Chair & CEO, SoftBank / Arm (Tokyo)', country: 'Japan', capital: 'Tokyo, Japan', lat: 35.6619, lon: 139.7600, officialUrl: 'https://group.softbank/en/news/press', terms: ['masayoshi son'] },
  { id: 'tech-ambani', name: 'Mukesh Ambani', initials: 'MA', wikiSlug: 'Mukesh_Ambani', role: 'Chair, Reliance Industries / Jio AI (Mumbai)', country: 'India', capital: 'Mumbai, India', lat: 19.0760, lon: 72.8777, officialUrl: 'https://www.ril.com/', terms: ['mukesh ambani'] },
  { id: 'tech-leejy', name: 'Lee Jae-yong', initials: 'LJ', wikiSlug: 'Lee_Jae-yong', role: 'Executive Chair, Samsung Electronics (Seoul)', country: 'South Korea', capital: 'Suwon / Seoul, South Korea', lat: 37.2636, lon: 127.0286, officialUrl: 'https://news.samsung.com/global/', terms: ['lee jae-yong'] },
  { id: 'tech-durov', name: 'Pavel Durov', initials: 'PD', wikiSlug: 'Pavel_Durov', role: 'Founder & CEO, Telegram (Dubai)', country: 'United Arab Emirates', capital: 'Dubai, UAE', lat: 25.2048, lon: 55.2708, officialUrl: 'https://telegram.org/blog', terms: ['pavel durov'] }
];

export const ICC_WARRANT_SLUGS = [
  'Benjamin_Netanyahu',
  'Yoav_Gallant',
  'Vladimir_Putin',
  'Maria_Lvova-Belova',
  'Sergei_Shoigu',
  'Valery_Gerasimov',
  'Sergei_Kobylash',
  'Viktor_Sokolov_(admiral)',
  'Hibatullah_Akhundzada',
  'Abdul_Hakim_Haqqani',
  'Omar_al-Bashir',
  'Ahmad_Harun',
  'Abdel_Rahim_Mohammed_Hussein',
  'Joseph_Kony',
  'Min_Aung_Hlaing',
  'Rodrigo_Duterte',
  'Khaled_Mohamed_Ali_El_Hishri',
  'Osama_Elmasry_Njeem',
  'Mikhail_Mindzaev',
  'Gamlet_Guchmazov',
  'David_Sanakoev'
];

export const ALL_VIP_SLUGS = new Set([
  ...WORLD_LEADERS_ROSTER.map((l) => l.wikiSlug),
  ...TECH_OLIGARCHS_ROSTER.map((o) => o.wikiSlug),
  ...ICC_WARRANT_SLUGS
]);

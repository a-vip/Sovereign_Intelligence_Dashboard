import crypto from 'crypto';
import { geocodeText, geocodeTextWithGeoNames, decodeHtmlEntities } from './geocoder.js';
import { classifyTechPolicySignal } from './policyClassifier.js';
import { getCustomSources } from './db.js';
import { stripHtmlToCleanText } from './textClean.js';

/**
 * Built-in International AI, Cyber & Tech Policy Sources
 */
export const RSS_SOURCES = [
  {
    id: 'techpolicy-press',
    name: 'TechPolicy.Press',
    url: 'https://www.techpolicy.press/rss/feed.xml',
    region: 'Global',
    pillar: 'AI Governance & Policy',
    isAcademic: true
  },
  {
    id: '404media',
    name: '404 Media Investigative Tech',
    url: 'https://www.404media.co/rss/',
    region: 'Global',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'nist-news',
    name: 'US NIST / CAISI Standards & AI',
    url: 'https://www.nist.gov/news-events/news/rss.xml',
    region: 'Americas',
    pillar: 'AI Governance & Policy',
    isAcademic: true
  },
  {
    id: 'theregister-ai',
    name: 'The Register AI & Compute',
    url: 'https://www.theregister.com/software/ai_ml/headlines.atom',
    region: 'Europe / Global',
    pillar: 'Compute & Semiconductors'
  },
  {
    id: 'theregister-sec',
    name: 'The Register Security & Policy',
    url: 'https://www.theregister.com/security/headlines.atom',
    region: 'Europe / Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'guardian-ai',
    name: 'The Guardian AI & Society',
    url: 'https://www.theguardian.com/technology/artificialintelligenceai/rss',
    region: 'Europe / Global',
    pillar: 'AI Governance & Policy'
  },
  {
    id: 'theverge-ai',
    name: 'The Verge AI',
    url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    region: 'Global',
    pillar: 'AI Governance & Policy'
  },
  {
    id: 'techcrunch-ai',
    name: 'TechCrunch AI',
    url: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    region: 'Global',
    pillar: 'Compute & Semiconductors'
  },
  {
    id: 'biometricupdate',
    name: 'Biometric Update & Digital ID',
    url: 'https://www.biometricupdate.com/feed',
    region: 'Global',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'darkreading',
    name: 'Dark Reading Threat Intel',
    url: 'https://www.darkreading.com/rss.xml',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'mit-news-ai',
    name: 'MIT News Artificial Intelligence',
    url: 'https://news.mit.edu/rss/topic/artificial-intelligence2',
    region: 'Academic / Global',
    pillar: 'AI Safety & Policy Research',
    isAcademic: true
  },
  {
    id: 'aclu',
    name: 'ACLU Civil Liberties & Surveillance',
    url: 'https://www.aclu.org/feed',
    region: 'Americas',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'thn',
    name: 'The Hacker News',
    url: 'https://feeds.feedburner.com/TheHackersNews',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'row',
    name: 'Rest of World Tech',
    url: 'https://restofworld.org/feed/latest/',
    region: 'Global South',
    pillar: 'AI Governance & Policy'
  },
  {
    id: 'mittr',
    name: 'MIT Tech Review AI',
    url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed',
    region: 'Global',
    pillar: 'AI Governance & Policy'
  },
  {
    id: 'wired',
    name: 'Wired Security & Policy',
    url: 'https://www.wired.com/feed/category/security/latest/rss',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'eff',
    name: 'EFF Digital Rights',
    url: 'https://www.eff.org/rss/updates.xml',
    region: 'Global',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'arxiv',
    name: 'arXiv Computers & Society',
    url: 'https://rss.arxiv.org/rss/cs.CY',
    region: 'Academic',
    pillar: 'AI Governance & Policy',
    isAcademic: true
  },
  {
    id: 'arxiv-ai',
    name: 'arXiv Artificial Intelligence',
    url: 'https://rss.arxiv.org/rss/cs.AI',
    region: 'Academic',
    pillar: 'AI Safety & Policy Research',
    isAcademic: true
  },
  {
    id: 'arxiv-cr',
    name: 'arXiv Cryptography & Security',
    url: 'https://rss.arxiv.org/rss/cs.CR',
    region: 'Academic',
    pillar: 'Cybersecurity & AI Security Research',
    isAcademic: true
  },
  {
    id: 'nature',
    name: 'Nature Machine Intelligence',
    url: 'https://www.nature.com/natmachintell.rss',
    region: 'Academic',
    pillar: 'AI Governance & Policy',
    isAcademic: true
  },
  {
    id: 'citizenlab',
    name: 'The Citizen Lab (Toronto)',
    url: 'https://citizenlab.ca/feed/',
    region: 'Academic / Global',
    pillar: 'Digital Rights & Surveillance',
    isAcademic: true
  },
  {
    id: 'accessnow',
    name: 'Access Now Digital Rights',
    url: 'https://www.accessnow.org/feed/',
    region: 'Global South',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'advox',
    name: 'Global Voices Advox',
    url: 'https://advox.globalvoices.org/feed/',
    region: 'Global South',
    pillar: 'Global South Digital Rights'
  },
  {
    id: 'cipesa',
    name: 'CIPESA Africa Digital Policy',
    url: 'https://cipesa.org/feed/',
    region: 'Africa',
    pillar: 'African AI & Digital Policy'
  },
  {
    id: 'techcabal',
    name: 'TechCabal Africa Policy Wire',
    url: 'https://techcabal.com/feed/',
    region: 'Africa',
    pillar: 'African Tech Policy & Infra'
  },
  {
    id: 'hrw',
    name: 'HRW Tech & Rights',
    url: 'https://www.hrw.org/rss/news',
    region: 'Global',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'aje',
    name: 'Al Jazeera Tech Wire',
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    region: 'Global',
    pillar: 'Global Wire (Filtered)'
  },
  {
    id: 'un',
    name: 'UN Global Tech & Peace',
    url: 'https://news.un.org/feed/subscribe/en/news/all/rss.xml',
    region: 'Multilateral',
    pillar: 'Multilateral Policy'
  },
  {
    id: 'aiid',
    name: 'AI Incident Database (AIID)',
    url: 'https://incidentdatabase.ai/rss.xml',
    region: 'Global',
    pillar: 'AI Harm & Incidents'
  },
  {
    id: 'eurlex',
    name: 'EUR-Lex EU Official Journal',
    url: 'https://eur-lex.europa.eu/EN/display-feed.rss?rssId=162',
    region: 'Europe',
    pillar: 'AI Governance & Policy'
  },
  {
    id: 'oii',
    name: 'Oxford Internet Institute',
    url: 'https://www.oii.ox.ac.uk/feed/',
    region: 'Academic / Europe',
    pillar: 'AI Governance & Policy',
    isAcademic: true
  },
  {
    id: 'cset',
    name: 'Georgetown CSET',
    url: 'https://cset.georgetown.edu/feed/',
    region: 'Academic / Americas',
    pillar: 'AI Security & Compute Policy',
    isAcademic: true
  },
  {
    id: 'ieee-ai',
    name: 'IEEE Spectrum AI',
    url: 'https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss',
    region: 'Academic / Global',
    pillar: 'AI Engineering & Governance',
    isAcademic: true
  },
  {
    id: 'arxiv-lg',
    name: 'arXiv Machine Learning (cs.LG)',
    url: 'https://rss.arxiv.org/rss/cs.LG',
    region: 'Academic',
    pillar: 'AI Safety & Alignment Research',
    isAcademic: true
  },
  {
    id: 'arxiv-cl',
    name: 'arXiv Computation & Language (cs.CL)',
    url: 'https://rss.arxiv.org/rss/cs.CL',
    region: 'Academic',
    pillar: 'LLM Safety & Governance Research',
    isAcademic: true
  },
  {
    id: 'algorithmwatch',
    name: 'AlgorithmWatch Europe',
    url: 'https://algorithmwatch.org/en/feed/',
    region: 'Europe',
    pillar: 'Algorithmic Accountability',
    isAcademic: true
  },
  {
    id: 'fli',
    name: 'Future of Life Institute',
    url: 'https://futureoflife.org/feed/',
    region: 'Global',
    pillar: 'Frontier AI Safety Policy',
    isAcademic: true
  },
  {
    id: 'apc',
    name: 'APC Global South Digital Rights',
    url: 'https://www.apc.org/en/rss.xml',
    region: 'Global South',
    pillar: 'Global South Digital Rights'
  },
  {
    id: 'privacyint',
    name: 'Privacy International',
    url: 'https://privacyinternational.org/rss.xml',
    region: 'Global',
    pillar: 'Digital Rights & Surveillance'
  },
  {
    id: 'derechos-latam',
    name: 'Derechos Digitales LATAM',
    url: 'https://www.derechosdigitales.org/feed/',
    region: 'Latin America',
    pillar: 'LATAM AI & Digital Rights'
  },
  {
    id: 'ncsc-uk',
    name: 'UK NCSC Threat Advisories',
    url: 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml',
    region: 'UK / Europe',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'therecord',
    name: 'The Record (Recorded Future)',
    url: 'https://therecord.media/feed',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'krebs',
    name: 'Krebs on Security',
    url: 'https://krebsonsecurity.com/feed/',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'schneier',
    name: 'Schneier on Security',
    url: 'https://www.schneier.com/feed/atom/',
    region: 'Global',
    pillar: 'Cyber & AI Security Policy'
  },
  {
    id: 'bleeping',
    name: 'BleepingComputer Security',
    url: 'https://www.bleepingcomputer.com/feed/',
    region: 'Global',
    pillar: 'Cyber & Espionage'
  },
  {
    id: 'arstechnica-policy',
    name: 'Ars Technica Tech Policy',
    url: 'https://feeds.arstechnica.com/arstechnica/tech-policy',
    region: 'Americas / Europe',
    pillar: 'Tech & AI Governance'
  },
  {
    id: 'politico-tech',
    name: 'Politico Tech',
    url: 'https://rss.politico.com/technology.xml',
    region: 'Americas / Europe',
    pillar: 'AI & Tech Legislation'
  },
  {
    id: 'aspi-strategist',
    name: 'ASPI The Strategist (Australia)',
    url: 'https://www.aspistrategist.org.au/feed/',
    region: 'Australia / Oceania',
    pillar: 'Indo-Pacific Cyber & Defense AI',
    isAcademic: true
  },
  {
    id: 'lowy-interpreter',
    name: 'Lowy Institute The Interpreter',
    url: 'https://www.lowyinstitute.org/the-interpreter/rss.xml',
    region: 'Australia / Indo-Pacific',
    pillar: 'Indo-Pacific Tech Geopolitics',
    isAcademic: true
  },
  {
    id: 'abc-au-tech',
    name: 'ABC Australia Tech & Policy',
    url: 'https://www.abc.net.au/news/feed/2942460/rss.xml',
    region: 'Australia / Oceania',
    pillar: 'Oceania Tech Policy & Safety'
  },
  {
    id: 'cna-asia',
    name: 'Channel NewsAsia Tech & Policy',
    url: 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=6511',
    region: 'Southeast Asia',
    pillar: 'ASEAN AI Governance & Infra'
  },
  {
    id: 'vnexpress-intl',
    name: 'VnExpress International',
    url: 'https://e.vnexpress.net/rss/news.rss',
    region: 'Vietnam / Southeast Asia',
    pillar: 'Vietnam Digital & Chip Policy'
  },
  {
    id: 'malaymail-tech',
    name: 'Malay Mail Tech & Policy',
    url: 'https://www.malaymail.com/feed/rss/tech-gadgets',
    region: 'Malaysia / Southeast Asia',
    pillar: 'ASEAN Compute & Digital Policy'
  },
  {
    id: 'medianama-india',
    name: 'MediaNama India Digital Policy',
    url: 'https://www.medianama.com/feed/',
    region: 'India / South Asia',
    pillar: 'South Asia AI & Platform Law'
  },
  {
    id: 'inc42-india',
    name: 'Inc42 India AI & Compute Wire',
    url: 'https://inc42.com/feed/',
    region: 'Bengaluru / India',
    pillar: 'India AI & Semiconductor Policy'
  },
  {
    id: 'digichina-stanford',
    name: 'Stanford DigiChina',
    url: 'https://digichina.stanford.edu/feed/',
    region: 'China / East Asia',
    pillar: 'Chinese AI & Data Governance Translations',
    isAcademic: true
  },
  {
    id: 'china-ai-newsletter',
    name: 'ChinAI Newsletter (Jeffrey Ding)',
    url: 'https://chinai.substack.com/feed',
    region: 'China / East Asia',
    pillar: 'Chinese AI Safety & Labs Analysis',
    isAcademic: true
  },
  {
    id: 'scmp-tech',
    name: 'South China Morning Post Tech',
    url: 'https://www.scmp.com/rss/36/feed',
    region: 'East Asia',
    pillar: 'East Asia Chips & AI Governance'
  },
  {
    id: 'smex-mena',
    name: 'SMEX West Asia Digital Rights',
    url: 'https://smex.org/feed/',
    region: 'West Asia / MENA',
    pillar: 'MENA Digital Rights & Surveillance'
  },
  {
    id: 'paradigm-africa',
    name: 'Paradigm Initiative Africa',
    url: 'https://paradigmhq.org/feed/',
    region: 'Africa',
    pillar: 'African Digital Rights & Inclusion'
  },
  {
    id: 'hiperderecho-latam',
    name: 'Hiperderecho Andean Digital Rights',
    url: 'https://hiperderecho.org/feed/',
    region: 'South America',
    pillar: 'Andean AI & Biometric Rights'
  },
  {
    id: 'r3d-mexico',
    name: 'R3D Digital Rights Mexico',
    url: 'https://r3d.mx/feed/',
    region: 'Latin America',
    pillar: 'LATAM Surveillance & Privacy'
  },
  {
    id: 'icrc-law-policy',
    name: 'ICRC Humanitarian Law & Policy',
    url: 'https://blogs.icrc.org/law-and-policy/feed/',
    region: 'Global / Humanitarian',
    pillar: 'IHL, Autonomous Weapons & Civilian AI Protection',
    isAcademic: true
  },
  {
    id: 'datacenterdynamics',
    name: 'Data Center Dynamics',
    url: 'https://www.datacenterdynamics.com/en/rss/',
    region: 'Global / Compute & Grid',
    pillar: 'Hyperscale Compute, Power & Water Grid Stress'
  },
  {
    id: 'subtelforum',
    name: 'Submarine Telecoms Forum',
    url: 'https://subtelforum.com/feed/',
    region: 'Global / Subsea Infra',
    pillar: 'Subsea Fiber Cables & Critical Disruptions'
  },
  {
    id: 'researchictafrica',
    name: 'Research ICT Africa (Policy & AI)',
    url: 'https://researchictafrica.net/feed/',
    region: 'Africa / Global South',
    pillar: 'African AI Governance, Digital ID & Broadband Policy',
    isAcademic: true
  },
  {
    id: 'engagemedia',
    name: 'EngageMedia Asia-Pacific Digital Rights',
    url: 'https://engagemedia.org/feed/',
    region: 'Asia-Pacific / Global South',
    pillar: 'SE Asia Surveillance, AI Governance & Platform Rules'
  },
  {
    id: 'karisma-latam',
    name: 'Fundación Karisma (Andean / LATAM)',
    url: 'https://web.karisma.org.co/feed/',
    region: 'Latin America',
    pillar: 'Algorithmic Welfare, Biometrics & AI Governance'
  },
  {
    id: 'disrupt-africa',
    name: 'Disrupt Africa Tech & Policy',
    url: 'https://disruptafrica.com/feed/',
    region: 'Africa',
    pillar: 'African Cloud, Fintech & Startup Policy'
  }
];

/**
 * One-Click Curated International Tech Policy & Cyber Directory
 * Operators can add any of these (or any custom RSS/Atom URL) via the Source Manager UI.
 */
export const CURATED_SOURCE_CATALOG = [
  {
    sid: 'uk-ncsc',
    name: 'UK NCSC Threat Advisories',
    url: 'https://www.ncsc.gov.uk/api/1/services/v1/all-rss-feed.xml',
    categoryHint: 'Surveillance',
    description: 'Official UK National Cyber Security Centre threat intelligence, APT advisories, and sovereign AI security guidance.',
    region: 'UK / Europe'
  },
  {
    sid: 'citizenlab',
    name: 'The Citizen Lab (Toronto)',
    url: 'https://citizenlab.ca/feed/',
    categoryHint: 'Surveillance',
    description: 'Academic investigations into commercial spyware (Pegasus/Predator), transnational digital repression, and censorship.',
    region: 'Academic / Global'
  },
  {
    sid: 'theregister-sec',
    name: 'The Register Cyber & Policy',
    url: 'https://www.theregister.com/security/headlines.atom',
    categoryHint: 'Political',
    description: 'International AI regulation, semiconductor geopolitics, sovereign cloud policy, and cyber operations.',
    region: 'Europe / Global'
  },
  {
    sid: 'bleepingcomputer',
    name: 'BleepingComputer Security',
    url: 'https://www.bleepingcomputer.com/feed/',
    categoryHint: 'Surveillance',
    description: 'Real-time ransomware disclosures, state APT campaigns, and critical zero-day advisories.',
    region: 'Global'
  },
  {
    sid: 'accessnow',
    name: 'Access Now Digital Rights',
    url: 'https://www.accessnow.org/feed/',
    categoryHint: 'Humanitarian',
    description: 'Internet shutdown tracker, biometric surveillance resistance, and Global South digital rights.',
    region: 'Global South'
  },
  {
    sid: 'darkreading',
    name: 'Dark Reading Threat Intel',
    url: 'https://www.darkreading.com/rss.xml',
    categoryHint: 'Surveillance',
    description: 'Enterprise & critical infrastructure cyber threat intelligence and nation-state espionage.',
    region: 'Global'
  },
  {
    sid: 'arstechnica-policy',
    name: 'Ars Technica Tech Policy',
    url: 'https://feeds.arstechnica.com/arstechnica/tech-policy',
    categoryHint: 'Political',
    description: 'Antitrust litigation, telecom & spectrum policy, encryption law, and AI copyright rulings.',
    region: 'Americas / Europe'
  },
  {
    sid: 'krebsonsecurity',
    name: 'Krebs on Security',
    url: 'https://krebsonsecurity.com/feed/',
    categoryHint: 'Surveillance',
    description: 'In-depth cybercrime investigations, telecom breaches, and international threat actor attribution.',
    region: 'Global'
  }
];

/**
 * SSRF Guard — Rejects loopback, private RFC1918, cloud metadata, and non-HTTP(S) URLs.
 */
export function isSafeFeedUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: 'Only http:// and https:// feed URLs are permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      return { safe: false, reason: 'Local or internal hostnames are blocked.' };
    }

    // Block private IPv4 blocks
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [, a, b] = ipv4Match.map(Number);
      if (
        a === 10 ||
        a === 127 ||
        a === 0 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) {
        return { safe: false, reason: 'Private or link-local IP ranges are blocked.' };
      }
    }

    return { safe: true, url: parsed.toString() };
  } catch {
    return { safe: false, reason: 'Invalid URL syntax.' };
  }
}

export const RSS_FALLBACK = [
  {
    id: 'fb-eu-ai-office-brussels',
    title: 'European AI Office Enforces General-Purpose AI Code of Practice Under EU AI Act',
    url: 'https://digital-strategy.ec.europa.eu/en/policies/ai-office',
    source: 'EU AI Office',
    sid: 'eff',
    location: 'Brussels, Belgium',
    latitude: 50.8503,
    longitude: 4.3517,
    category: 'Political',
    severity: 3,
    summary: 'European Commission regulators in Brussels establish binding transparency, systemic-risk evaluation, and copyright compliance obligations for frontier AI providers.',
    published_at: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: 'fb-un-laws-geneva',
    title: 'UN Group of Governmental Experts Advances Binding Instrument on Lethal Autonomous Weapons',
    url: 'https://disarmament.unoda.org/the-convention-on-certain-conventional-weapons/background-on-laws-in-the-ccw/',
    source: 'UN Global Tech & Peace',
    sid: 'un',
    location: 'Geneva, Switzerland',
    latitude: 46.2044,
    longitude: 6.1432,
    category: 'Conflict',
    severity: 4,
    summary: 'Diplomatic delegations in Geneva negotiate two-tier prohibitions and meaningful human control mandates over AI-enabled battlefield targeting systems.',
    published_at: new Date(Date.now() - 3600000 * 5).toISOString()
  },
  {
    id: 'fb-cisa-telecom-washington',
    title: 'CISA Issues Emergency Directive on State-Sponsored Telecom Infrastructure Intrusions',
    url: 'https://www.cisa.gov/cybersecurity-advisories',
    source: 'CISA Cyber Advisories',
    sid: 'cisa',
    location: 'Washington D.C., USA',
    latitude: 38.9072,
    longitude: -77.0369,
    category: 'Surveillance',
    severity: 4,
    summary: 'US federal cybersecurity officials warn telecom carriers to harden routing infrastructure and lawful-intercept interfaces against persistent APT espionage.',
    published_at: new Date(Date.now() - 3600000 * 7).toISOString()
  },
  {
    id: 'fb-uk-aisi-london',
    title: 'UK AI Security Institute Publishes Pre-Deployment Frontier Model Red-Teaming Protocol',
    url: 'https://www.aisi.gov.uk/',
    source: 'MIT Tech Review AI',
    sid: 'mittr',
    location: 'London, UK',
    latitude: 51.5074,
    longitude: -0.1278,
    category: 'Political',
    severity: 3,
    summary: 'Researchers in London and Cambridge evaluate autonomous cyber-offense capabilities and bio-risk safeguards across next-generation reasoning models.',
    published_at: new Date(Date.now() - 3600000 * 9).toISOString()
  },
  {
    id: 'fb-tsmc-hsinchu-export',
    title: 'Taiwan Tightens Advanced 2nm Semiconductor Foundry Controls Amid Compute Rivalry',
    url: 'https://restofworld.org/',
    source: 'Rest of World Tech',
    sid: 'row',
    location: 'Hsinchu, Taiwan',
    latitude: 24.8138,
    longitude: 120.9675,
    category: 'Economic',
    severity: 3,
    summary: 'Export compliance screening expands across Hsinchu wafer fabrication supply chains to prevent unauthorized diversion of frontier AI accelerators.',
    published_at: new Date(Date.now() - 3600000 * 11).toISOString()
  },
  {
    id: 'fb-seoul-ai-basic-act',
    title: 'South Korea Implements National AI Basic Act and High-Impact Algorithmic Audit Rules',
    url: 'https://restofworld.org/',
    source: 'Rest of World Tech',
    sid: 'row',
    location: 'Seoul, South Korea',
    latitude: 37.5665,
    longitude: 126.9780,
    category: 'Political',
    severity: 3,
    summary: 'Legislators in Seoul mandate watermarking for generative AI outputs and safety oversight for high-impact public-sector and healthcare algorithms.',
    published_at: new Date(Date.now() - 3600000 * 14).toISOString()
  },
  {
    id: 'fb-brasilia-ai-bill',
    title: 'Brazil Federal Senate Advances Risk-Based AI Governance & Algorithmic Rights Framework',
    url: 'https://www.eff.org/',
    source: 'EFF Digital Rights',
    sid: 'eff',
    location: 'Brasília, Brazil',
    latitude: -15.7975,
    longitude: -47.8919,
    category: 'Political',
    severity: 3,
    summary: 'Lawmakers in Brasília debate strict restrictions on real-time public facial recognition alongside statutory remuneration for copyrighted AI training datasets.',
    published_at: new Date(Date.now() - 3600000 * 18).toISOString()
  },
  {
    id: 'fb-nairobi-data-sovereignty',
    title: 'Kenya Data Protection Commissioner Audits Biometric Identity & Sovereign Cloud Providers',
    url: 'https://restofworld.org/',
    source: 'Rest of World Tech',
    sid: 'row',
    location: 'Nairobi, Kenya',
    latitude: -1.2921,
    longitude: 36.8219,
    category: 'Humanitarian',
    severity: 3,
    summary: 'Regulators in Nairobi enforce strict biometric consent and cross-border data transfer safeguards following civil-society challenges to digital ID rollouts.',
    published_at: new Date(Date.now() - 3600000 * 21).toISOString()
  }
];

/**
 * Extracts <item> (RSS 2.0 / RDF) or <entry> (Atom) blocks from XML feed text.
 */
function parseXmlEntries(xmlText) {
  const entries = [];
  if (!xmlText || typeof xmlText !== 'string') return entries;

  const itemBlocks = xmlText.match(/<(item|entry)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi) || [];

  for (const block of itemBlocks) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const rawTitle = titleMatch ? stripHtmlToCleanText(titleMatch[1]) : '';
    if (!rawTitle) continue;

    // Resolve link: Atom <link href="..."/> or RSS <link>...</link> or <guid isPermaLink="true">
    let link = '';
    const atomHrefMatch = block.match(/<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i) ||
                          block.match(/<link[^>]+href=["']([^"']+)["']/i);
    const rssLinkMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const guidMatch = block.match(/<guid[^>]*>(https?:\/\/[^<\s]+)<\/guid>/i);

    if (atomHrefMatch && atomHrefMatch[1]) {
      link = decodeHtmlEntities(atomHrefMatch[1]);
    } else if (rssLinkMatch && rssLinkMatch[1]) {
      link = decodeHtmlEntities(rssLinkMatch[1]);
    } else if (guidMatch && guidMatch[1]) {
      link = decodeHtmlEntities(guidMatch[1]);
    }

    if (!link || !/^https?:\/\//i.test(link)) continue;

    const descMatch =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) ||
      block.match(/<summary[^>]*>([\s\S]*?)<\/summary>/i) ||
      block.match(/<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i) ||
      block.match(/<content[^>]*>([\s\S]*?)<\/content>/i);

    const cleanSummary = descMatch ? stripHtmlToCleanText(descMatch[1], 380) : '';

    const pubMatch =
      block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) ||
      block.match(/<dc:date[^>]*>([\s\S]*?)<\/dc:date>/i) ||
      block.match(/<published[^>]*>([\s\S]*?)<\/published>/i) ||
      block.match(/<updated[^>]*>([\s\S]*?)<\/updated>/i);

    let publishedAt = new Date().toISOString();
    if (pubMatch && pubMatch[1]) {
      const parsedDate = new Date(decodeHtmlEntities(pubMatch[1]));
      if (!isNaN(parsedDate.getTime())) {
        const now = Date.now();
        publishedAt = parsedDate.getTime() > now + 3600000 ? new Date(now).toISOString() : parsedDate.toISOString();
      }
    }

    entries.push({
      title: rawTitle,
      url: link.trim(),
      summary: cleanSummary,
      published_at: publishedAt
    });
  }

  return entries;
}

/**
 * Fetches, parses, strictly filters for AI/Cyber/Tech Policy relevance, and geocodes a single RSS/Atom source.
 */
export async function fetchAndParseFeedSource(source, maxItems = 18) {
  const sid = source.sid || source.id || 'custom';
  const sourceName = source.name || 'Custom OSINT Feed';
  const safety = isSafeFeedUrl(source.url);
  if (!safety.safe) {
    throw new Error(safety.reason);
  }

  const response = await fetch(safety.url, {
    headers: {
      'User-Agent': 'SovereignIntelligence/2.5 (+https://app.sovdash.com; Academic & Policy OSINT Aggregator)',
      'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
    },
    signal: AbortSignal.timeout(6500),
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`Feed HTTP ${response.status}`);
  }

  const xmlText = await response.text();
  const rawEntries = parseXmlEntries(xmlText).slice(0, 50);

  const relevantItems = [];
  const geoPinnedEvents = [];

  for (const entry of rawEntries) {
    if (relevantItems.length >= Math.min(maxItems, 15)) break;

    // 1. Strict International AI, Cyber & Tech Policy Gate
    const cls = classifyTechPolicySignal(entry.title, entry.summary, sid, source.keywords || []);
    if (!cls.isRelevant) continue;

    // 2. Position-Aware International Geocoding with GeoNames town fallback (NO fake publisher HQ coordinates!)
    const geo = await geocodeTextWithGeoNames(entry.title, entry.summary, sid);
    const idHash = crypto.createHash('md5').update(entry.url).digest('hex');

    const category = cls.category || source.categoryHint || 'Political';
    const rssRecord = {
      id: idHash,
      title: entry.title,
      url: entry.url,
      source: sourceName,
      sid,
      location: geo.hasExplicitLocation ? geo.name : 'Global / Multilateral',
      latitude: geo.hasExplicitLocation ? geo.lat : null,
      longitude: geo.hasExplicitLocation ? geo.lon : null,
      category,
      severity: cls.severity,
      summary: entry.summary,
      domainPillar: cls.domainPillar,
      mitRisk: cls.mitRisk,
      isAcademic: Boolean(source.isAcademic || String(sid).startsWith('arxiv') || sid === 'nature' || sid === 'citizenlab' || sid === 'mittr'),
      hasExplicitLocation: geo.hasExplicitLocation,
      published_at: entry.published_at
    };

    relevantItems.push(rssRecord);

    // 3. Auto-Pin to Globe ONLY when a genuine international/sovereign location is verified!
    if (geo.hasExplicitLocation && geo.lat !== null && geo.lon !== null) {
      geoPinnedEvents.push({
        id: `rss-${idHash}`,
        title: entry.title,
        category,
        severity: cls.severity,
        location: geo.name,
        lat: geo.lat,
        lon: geo.lon,
        timestamp: entry.published_at,
        original_post_time: entry.published_at,
        url: entry.url,
        source: sourceName,
        details: {
          summary: entry.summary || `Verified ${cls.domainPillar} signal from ${sourceName}.`,
          source: sourceName,
          sid,
          domainPillar: cls.domainPillar,
          mitRisk: cls.mitRisk,
          region: geo.region,
          isRssAutoPin: true,
          verificationStatus: 'active'
        }
      });
    }
  }

  return {
    fetchedCount: rawEntries.length,
    relevantItems,
    geoPinnedEvents
  };
}

/**
 * Scrapes all built-in international AI/Cyber/Tech Policy sources PLUS all operator-added custom sources.
 */
export async function scrapeAllRss() {
  let customSources = [];
  try {
    const dbCustom = await getCustomSources();
    customSources = (dbCustom || []).filter(s => s.enabled !== false);
  } catch (e) {
    console.warn('Could not load custom_sources during scrapeAllRss:', e.message);
  }

  // Merge built-in + custom sources (deduplicating by URL)
  const seenUrls = new Set();
  const allSources = [];
  for (const s of [...RSS_SOURCES, ...customSources]) {
    const normUrl = String(s.url || '').trim().toLowerCase();
    if (!normUrl || seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    allSources.push(s);
  }

  const settled = await Promise.allSettled(
    allSources.map(source => fetchAndParseFeedSource(source, 14))
  );

  const mergedRss = [];
  const seenArticleUrls = new Set();

  for (const res of settled) {
    if (res.status === 'fulfilled' && res.value?.relevantItems) {
      for (const item of res.value.relevantItems) {
        if (!seenArticleUrls.has(item.url)) {
          seenArticleUrls.add(item.url);
          mergedRss.push(item);
        }
      }
    }
  }

  mergedRss.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  return mergedRss;
}

/**
 * Fetches recent official US Federal Register rules, notices & executive orders
 * matching "artificial intelligence" via its machine-readable JSON API.
 */
export async function fetchFederalRegisterAiSignals(limit = 15) {
  try {
    const endpoint = `https://www.federalregister.gov/api/v1/documents.json?conditions%5Bterm%5D=%22artificial+intelligence%22&per_page=${Math.min(limit, 30)}&order=newest`;
    const res = await fetch(endpoint, {
      headers: { 'User-Agent': 'SovereignObservatory/2.5 (+https://app.sovdash.com)' },
      signal: AbortSignal.timeout(7000),
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const json = await res.json();
    const docs = Array.isArray(json.results) ? json.results : [];

    return docs
      .filter((d) => d.title && d.html_url)
      .map((d) => {
        const cleanTitle = decodeHtmlEntities(d.title);
        const abstractText = decodeHtmlEntities(d.abstract || '');
        const agencies = Array.isArray(d.agencies) ? d.agencies.map((a) => a.name).filter(Boolean).join(', ') : 'US Federal Agency';
        const cls = classifyTechPolicySignal(cleanTitle, abstractText, 'federal-register');
        const ts = d.publication_date ? `${d.publication_date}T12:00:00Z` : new Date().toISOString();

        return {
          id: `fedreg-${d.document_number || crypto.createHash('md5').update(d.html_url).digest('hex').slice(0, 12)}`,
          title: cleanTitle,
          url: d.html_url,
          source: `US Federal Register (${agencies})`.slice(0, 120),
          timestamp: ts,
          original_post_time: ts,
          category: cls.category || 'Political',
          severity: d.type === 'Rule' || d.type === 'Presidential Document' ? 3 : 2,
          location: 'Washington D.C., USA',
          lat: 38.9072,
          lon: -77.0369,
          details: {
            summary: abstractText || `${d.type || 'Federal Filing'} issued by ${agencies}.`,
            source: `US Federal Register (${agencies})`,
            sid: 'federal-register',
            domainPillar: cls.domainPillar || 'AI Governance & Policy',
            mitRisk: cls.mitRisk,
            governanceInstrument: d.type || 'Federal Register Filing',
            verificationStatus: 'active'
          }
        };
      });
  } catch (err) {
    console.warn('fetchFederalRegisterAiSignals skipped:', err.message);
    return [];
  }
}

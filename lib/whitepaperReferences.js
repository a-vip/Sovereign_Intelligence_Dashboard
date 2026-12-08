/**
 * Sovereign Observatory — Primary-Source Reference Registry
 *
 * Every academic preprint, peer-reviewed study, UN document, statutory instrument,
 * and investigative source cited in Whitepaper v2.1 is separated into its own
 * verifiable entry with primary authors, exact title, official identifier (DOI /
 * arXiv ID / UN symbol / ELI), primary URL, and verification access date.
 *
 * Checked deterministically against CrossRef & arXiv APIs via:
 *   npm run verify:refs
 */

export const WHITEPAPER_REFERENCES = [
  {
    id: 1,
    authors: 'European Parliament & Council of the European Union',
    year: '2024',
    title: 'Regulation (EU) 2024/1689 of the European Parliament and of the Council laying down harmonised rules on artificial intelligence (Artificial Intelligence Act)',
    venue: 'Official Journal of the European Union (OJ L, 2024/1689)',
    identifierType: 'eli',
    identifier: 'Regulation (EU) 2024/1689',
    url: 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj',
    accessedDate: '2026-12-09'
  },
  {
    id: 2,
    authors: 'European Parliament & Council of the European Union',
    year: '2026',
    title: 'Digital Omnibus on AI — Regulation (EU) 2026/1744 amending Regulation (EU) 2024/1689 (Annex III Dec 2, 2027; Annex I Aug 2, 2028; Art. 5 NCII & CSAM prohibitions effective Dec 2, 2026)',
    venue: 'Official Journal of the European Union',
    identifierType: 'regulation',
    identifier: 'Regulation (EU) 2026/1744',
    url: 'https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/',
    accessedDate: '2026-12-09'
  },
  {
    id: 3,
    authors: 'California State Legislature',
    year: '2025',
    title: 'Senate Bill No. 53 — Transparency in Frontier Artificial Intelligence Act (TFAIA)',
    venue: 'California Legislative Information (2025–2026 Reg. Sess.)',
    identifierType: 'statute',
    identifier: 'CA SB 53',
    url: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53',
    accessedDate: '2026-12-09',
    note: 'Applies to frontier developers above 10^26 FLOP (and large developers >= $500M annual revenue); CalOES incident clocks (15 days / 24h imminent), internal whistleblower duties, and civil penalties up to $1M per violation.'
  },
  {
    id: 4,
    authors: 'New York State Legislature',
    year: '2026',
    title: 'Responsible AI Safety and Education (RAISE) Act — Chapter 96 of the Laws of 2026',
    venue: 'Laws of the State of New York (signed Dec 19, 2025; chapter amendments signed Mar 27, 2026; effective Jan 1, 2027)',
    identifierType: 'statute',
    identifier: 'NY Ch. 96 / RAISE Act',
    url: 'https://www.governor.ny.gov/',
    accessedDate: '2026-12-09',
    note: 'Regulates frontier developers above 10^26 FLOP / $500M revenue under NY DFS DIGIT Office (72h / 24h incident reporting; $1M initial / $3M subsequent civil penalties).'
  },
  {
    id: 5,
    authors: 'Council of Europe',
    year: '2024',
    title: 'Council of Europe Framework Convention on Artificial Intelligence and Human Rights, Democracy and the Rule of Law (CETS No. 225)',
    venue: 'Treaty Office, Council of Europe',
    identifierType: 'treaty',
    identifier: 'CETS No. 225',
    url: 'https://www.coe.int/en/web/conventions/full-list?module=treaty-detail&treatynum=225',
    accessedDate: '2026-12-09'
  },
  {
    id: 6,
    authors: 'Epoch AI',
    year: '2026',
    title: 'Frontier Data Centers & Notable AI Models Databases',
    venue: 'Epoch AI Open Research',
    identifierType: 'dataset',
    identifier: 'Epoch AI Data Centers / Notable Models',
    url: 'https://epoch.ai/data/data-centers',
    accessedDate: '2026-12-09',
    note: 'Covers an estimated ~44% of global frontier AI training compute across verified clusters, with incomplete visibility into private or classified facilities.'
  },
  {
    id: 7,
    authors: 'Slattery, P., Saeri, A. K., Grundy, E. A. C., Graham, J., Noetel, M., Uuk, R., Dao, J., Pour, S., Casper, S., & Thompson, N.',
    year: '2024',
    title: 'The AI Risk Repository: A Comprehensive Meta-Review, Database, and Taxonomy of Risks From Artificial Intelligence',
    venue: 'MIT FutureTech',
    identifierType: 'report',
    identifier: 'MIT AI Risk Repository v1+',
    url: 'https://airisk.mit.edu/',
    accessedDate: '2026-12-09'
  },
  {
    id: 8,
    authors: 'United Nations General Assembly',
    year: '2024',
    title: 'Resolution A/RES/79/62: Lethal autonomous weapons systems',
    venue: 'United Nations Official Document System (Adopted 2 Dec 2024, 166–3–15)',
    identifierType: 'un_symbol',
    identifier: 'A/RES/79/62',
    url: 'https://docs.un.org/en/A/RES/79/62',
    accessedDate: '2026-12-09'
  },
  {
    id: 9,
    authors: 'United Nations General Assembly',
    year: '2024',
    title: 'Resolution A/RES/79/239: Artificial intelligence in the military domain and its implications for international peace and security',
    venue: 'United Nations Digital Library (Adopted 24 Dec 2024, 159–2–5)',
    identifierType: 'un_symbol',
    identifier: 'A/RES/79/239',
    url: 'https://digitallibrary.un.org/record/4071348',
    accessedDate: '2026-12-09'
  },
  {
    id: 10,
    authors: 'UNGA First Committee & CCW Seventh Review Conference',
    year: '2026',
    title: 'Draft Resolution A/C.1/81/L.37 (29 Oct 2026, 163–5–9) & CCW Seventh Review Conference 2027–2028 GGE Mandate on Autonomous Weapons Systems',
    venue: 'United Nations Convention on Certain Conventional Weapons (Geneva, Nov 2026)',
    identifierType: 'un_symbol',
    identifier: 'A/C.1/81/L.37',
    url: 'https://www.stopkillerrobots.org/',
    accessedDate: '2026-12-09',
    note: 'Mandates the CCW GGE in 2027–2028 to elaborate an instrument without prejudging its final legal nature.'
  },
  {
    id: 11,
    authors: 'International Committee of the Red Cross (ICRC)',
    year: '2021',
    title: 'ICRC Position on Autonomous Weapon Systems',
    venue: 'ICRC Formal Position Paper (12 May 2021)',
    identifierType: 'policy',
    identifier: 'ICRC AWS Position (12 May 2021)',
    url: 'https://www.icrc.org/en/document/icrc-position-autonomous-weapon-systems',
    accessedDate: '2026-12-09'
  },
  {
    id: 12,
    authors: 'Abraham, Y.',
    year: '2024',
    title: "'Lavender': The AI machine directing Israel's bombing spree in Gaza",
    venue: '+972 Magazine & Local Call (3 April 2024)',
    identifierType: 'investigation',
    identifier: '+972 / Local Call (Apr 2024)',
    url: 'https://www.972mag.com/lavender-ai-israeli-army-gaza/',
    accessedDate: '2026-12-09',
    note: 'Includes reporting on "The Gospel" and "Where\'s Daddy?". In response, the IDF stated that automated tools serve as analyst cross-referencing aids rather than autonomous decision-makers.'
  },
  {
    id: 13,
    authors: '404 Media',
    year: '2026',
    title: 'Investigative reporting on U.S. ICE deployment of Palantir ELITE mapping and targeting workflows',
    venue: '404 Media (January 2026)',
    identifierType: 'investigation',
    identifier: '404 Media (Jan 2026)',
    url: 'https://www.404media.co/',
    accessedDate: '2026-12-09'
  },
  {
    id: 14,
    authors: 'Electronic Frontier Foundation (EFF)',
    year: '2026',
    title: 'DeepLinks Analysis: ICE ELITE Address Scoring and Repurposed Medicaid/Benefits Data Feeds',
    venue: 'EFF DeepLinks (January 2026)',
    identifierType: 'commentary',
    identifier: 'EFF DeepLinks (Jan 2026)',
    url: 'https://www.eff.org/deeplinks',
    accessedDate: '2026-12-09'
  },
  {
    id: 15,
    authors: 'American Civil Liberties Union (ACLU)',
    year: '2026',
    title: 'Palantir Deportation Roundup (News & Commentary on ImmigrationOS and ELITE)',
    venue: 'ACLU News & Commentary (Distinct civil-liberties commentary, not a joint audit)',
    identifierType: 'commentary',
    identifier: 'ACLU Commentary (2026)',
    url: 'https://www.aclu.org/news/privacy-technology/palantir-deportation-roundup',
    accessedDate: '2026-12-09'
  },
  {
    id: 16,
    authors: 'Human Rights First',
    year: '2026',
    title: 'A New Era of ICE Family Prisons',
    venue: 'Human Rights First Research Library',
    identifierType: 'report',
    identifier: 'HRF 2026',
    url: 'https://www.humanrightsfirst.org/library/a-new-era-of-ice-family-prisons',
    accessedDate: '2026-12-09'
  },
  {
    id: 17,
    authors: 'Chandra, K., Kleiman-Weiner, M., Ragan-Kelley, J., & Tenenbaum, J. B.',
    year: '2026',
    title: 'Sycophantic Chatbots Cause Delusional Spiraling, Even in Ideal Bayesians',
    venue: 'arXiv Preprint (MIT CSAIL & University of Washington)',
    identifierType: 'arxiv',
    identifier: '2602.19141',
    url: 'https://arxiv.org/abs/2602.19141',
    accessedDate: '2026-12-09'
  },
  {
    id: 18,
    authors: 'Moore, J., Mehta, A., Agnew, W., Anthis, J. R., et al.',
    year: '2026',
    title: 'Characterizing Delusional Spirals through Human-LLM Chat Logs',
    venue: 'arXiv Preprint (Stanford University SPIRALS Project)',
    identifierType: 'arxiv',
    identifier: '2603.16567',
    url: 'https://arxiv.org/abs/2603.16567',
    accessedDate: '2026-12-09'
  },
  {
    id: 19,
    authors: 'Cheng, M., Lee, C., Khadpe, P., Yu, S., Han, D., & Jurafsky, D.',
    year: '2026',
    title: 'Sycophantic AI decreases prosocial intentions and promotes dependence',
    venue: 'Science, Vol. 391, Issue 6792, eaec8352 (26 March 2026)',
    identifierType: 'doi',
    identifier: '10.1126/science.aec8352',
    url: 'https://doi.org/10.1126/science.aec8352',
    accessedDate: '2026-12-09',
    note: 'Evaluated 11 frontier LLMs on personal-advice queries: models affirmed users\' actions 49% more often than crowdsourced human responses.'
  },
  {
    id: 20,
    authors: 'Chen, S., Bitterman, D. S., et al.',
    year: '2025',
    title: 'When helpfulness backfires: LLMs and the risk of false medical information due to sycophantic behavior',
    venue: 'npj Digital Medicine (October 2025)',
    identifierType: 'doi',
    identifier: '10.1038/s41746-025-02008-z',
    url: 'https://doi.org/10.1038/s41746-025-02008-z',
    accessedDate: '2026-12-09'
  },
  {
    id: 21,
    authors: 'Bentzen, N. (European Parliamentary Research Service)',
    year: '2026',
    title: 'Women in the age of AI-enabled disinformation',
    venue: 'European Parliamentary Research Service Briefing PE 782.670 (March 2026)',
    identifierType: 'eprs',
    identifier: 'EPRS_BRI(2026)782670',
    url: 'https://www.europarl.europa.eu/RegData/etudes/BRIE/2026/782670/EPRS_BRI(2026)782670_EN.pdf',
    accessedDate: '2026-12-09'
  },
  {
    id: 22,
    authors: 'PeeringDB',
    year: '2026',
    title: 'PeeringDB Interconnection and Colocation Facility Registry',
    venue: 'PeeringDB API / Open Database',
    identifierType: 'dataset',
    identifier: 'PeeringDB v2',
    url: 'https://www.peeringdb.com/',
    accessedDate: '2026-12-09'
  },
  {
    id: 23,
    authors: 'Open Observatory of Network Interference (OONI)',
    year: '2026',
    title: 'OONI Global Internet Censorship Measurement Corpus & Explorer API',
    venue: 'OONI Open Data',
    identifierType: 'dataset',
    identifier: 'OONI API v1',
    url: 'https://ooni.org/',
    accessedDate: '2026-12-09'
  },
  {
    id: 24,
    authors: 'Future of Life Institute (FLI)',
    year: '2026',
    title: 'FLI AI Safety Index — Summer 2026',
    venue: 'Future of Life Institute (7 July 2026)',
    identifierType: 'report',
    identifier: 'FLI Safety Index Summer 2026',
    url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf',
    accessedDate: '2026-12-09'
  }
];

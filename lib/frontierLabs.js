/**
 * Sovereign Observatory — Frontier Lab Watch Registry (Audit v2.1)
 *
 * Benchmarks frontier AI developers across checkable, primary-source-linked
 * indicators: Safety Frameworks, split Voluntary Pre-Deployment Evals vs.
 * State-Directed Post-Release Assessments, System Cards, Whistleblower Policies
 * (AIWI & CA SB 53), EU AI Code of Practice Signatory Status, SB 53 / RAISE Act
 * Compliance Frameworks, and FLI Summer 2026 AI Safety Index correlation.
 *
 * Pure isomorphic JS (safe for SSR, API routes, and client components).
 */

export const FRONTIER_LABS = [
  {
    slug: 'anthropic',
    name: 'Anthropic',
    hqLocation: 'San Francisco, California, USA',
    jurisdictionSlug: 'us-ca',
    openWeightsPosture: 'Closed API',
    postureColor: '#0284c7',
    safetyFramework: {
      name: 'Responsible Scaling Policy (RSP)',
      version: 'v2.x (ASL-2 / ASL-3 / ASL-4)',
      url: 'https://www.anthropic.com/responsible-scaling-policy',
      thresholdMechanism: 'Capability-gated AI Safety Levels (CBRN, Cyber, Autonomy)',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      evidenceUrl: 'https://www.anthropic.com/responsible-scaling-policy',
      label: 'METR · UK AISI · US CAISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None (Voluntary Partner)',
      evidenceUrl: 'https://www.anthropic.com/responsible-scaling-policy'
    },
    externalEvaluations: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      summary: 'Completed voluntary pre-deployment safety testing with UK AISI, US CAISI, and METR autonomous-horizon evaluations.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Claude 3/4/Opus Cards)',
      evidenceUrl: 'https://www.anthropic.com/news'
    },
    whistleblowerStatus: {
      publicPolicyPublished: true,
      label: 'Partial Public Policy (Dec 2025) + SB 53 Duty',
      shortLabel: 'Partial (Dec 2025)',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Full Signatory',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    usStateFrameworkStatus: {
      status: 'SB 53 Published / RAISE 2027 Scope',
      evidenceUrl: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53'
    },
    fliSummer2026: {
      rank: 1,
      grade: 'C+',
      gpa: 2.66,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'California SB 53', jurisdictionSlug: 'us-ca' },
      { label: 'NY RAISE Act (2027)', jurisdictionSlug: 'us-ny' },
      { label: 'EU AI Act GPAI', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: true,
      externalRedTeaming: true,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2026', note: 'Signed EU AI Act GPAI Code of Practice in full; covered by CA SB 53 & NY RAISE Act.' },
      { date: 'Dec 2025', note: 'Published partial external whistleblower protection disclosures recorded by AIWI.' }
    ],
    epochOrgPatterns: ['anthropic']
  },
  {
    slug: 'openai',
    name: 'OpenAI',
    hqLocation: 'San Francisco, California, USA',
    jurisdictionSlug: 'us-ca',
    openWeightsPosture: 'Hybrid (API Flagships + Open-Weight Line)',
    postureColor: '#047857',
    safetyFramework: {
      name: 'Preparedness Framework',
      version: 'v2 (Frontier Risk Rubric)',
      url: 'https://openai.com/safety/preparedness/',
      thresholdMechanism: 'Tracked High/Critical risk thresholds across Cyber, CBRN, Self-Improvement',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      evidenceUrl: 'https://openai.com/safety/preparedness/',
      label: 'METR · UK AISI · US CAISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None (Voluntary Partner)',
      evidenceUrl: 'https://openai.com/safety/preparedness/'
    },
    externalEvaluations: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      summary: 'Engaged METR, UK AISI, and US CAISI for voluntary pre-deployment capability and safety evaluations.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Frontier System Cards)',
      evidenceUrl: 'https://openai.com/research/index/safety/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: true,
      label: 'Published Public Policy + SB 53 Duty',
      shortLabel: 'Published Policy',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Full Signatory',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    usStateFrameworkStatus: {
      status: 'SB 53 Published / RAISE 2027 Scope',
      evidenceUrl: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53'
    },
    fliSummer2026: {
      rank: 2,
      grade: 'C',
      gpa: 2.28,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'California SB 53', jurisdictionSlug: 'us-ca' },
      { label: 'NY RAISE Act (2027)', jurisdictionSlug: 'us-ny' },
      { label: 'EU AI Act GPAI', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: true,
      externalRedTeaming: true,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2026', note: 'Signed EU AI Act GPAI Code of Practice in full; retained METR pre-deployment autonomy evaluations.' },
      { date: '2025', note: 'Sole major developer recorded by AIWI with a complete published whistleblower policy prior to Dec 2025.' }
    ],
    epochOrgPatterns: ['openai']
  },
  {
    slug: 'google-deepmind',
    name: 'Google DeepMind',
    hqLocation: 'London, UK / Mountain View, CA',
    jurisdictionSlug: 'gb',
    openWeightsPosture: 'Hybrid (API Gemini + Gemma Open Weights)',
    postureColor: '#047857',
    safetyFramework: {
      name: 'Frontier Safety Framework (FSF)',
      version: 'FSF 2.0 / 3.0',
      url: 'https://deepmind.google/safety/',
      thresholdMechanism: 'Critical Capability Levels (CCLs) triggering security & deployment mitigations',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      evidenceUrl: 'https://deepmind.google/safety/',
      label: 'METR · UK AISI · US CAISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None (Voluntary Partner)',
      evidenceUrl: 'https://deepmind.google/safety/'
    },
    externalEvaluations: {
      metrTested: true,
      ukAisiTested: true,
      usCaisiTested: true,
      summary: 'Partners directly with UK AISI, US CAISI, and METR evaluators across Gemini frontier releases.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Gemini / Gemma Model Cards)',
      evidenceUrl: 'https://deepmind.google/technologies/gemini/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished Public Policy (SB 53 Internal Duty)',
      shortLabel: 'Unpublished (SB 53)',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Full Signatory',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    usStateFrameworkStatus: {
      status: 'SB 53 Published / RAISE 2027 Scope',
      evidenceUrl: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53'
    },
    fliSummer2026: {
      rank: 3,
      grade: 'C',
      gpa: 2.01,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'EU AI Act GPAI', jurisdictionSlug: 'eu' },
      { label: 'California SB 53', jurisdictionSlug: 'us-ca' },
      { label: 'NY RAISE Act (2027)', jurisdictionSlug: 'us-ny' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: true,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2026', note: 'Signed EU AI Act GPAI Code of Practice in full; AIWI notes public whistleblower policy remains unpublished despite CA SB 53 internal reporting obligations.' },
      { date: '2025', note: 'Updated FSF to cover deceptive alignment and instrumental reasoning risk scenarios.' }
    ],
    epochOrgPatterns: ['google deepmind', 'deepmind', 'google']
  },
  {
    slug: 'meta',
    name: 'Meta AI (FAIR)',
    hqLocation: 'Menlo Park, California, USA',
    jurisdictionSlug: 'us-ca',
    openWeightsPosture: 'Open Weights (Frontier & Llama Series)',
    postureColor: '#b45309',
    safetyFramework: {
      name: 'Frontier AI Framework',
      version: 'v1 (Withhold Decision Criteria)',
      url: 'https://ai.meta.com/',
      thresholdMechanism: 'Catastrophic vs. Critical risk evaluation prior to open-weight distribution',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: true,
      evidenceUrl: 'https://ai.meta.com/',
      label: 'UK AISI · US CAISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None (Regulatory Scrutiny)',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: true,
      summary: 'Engaged UK AISI and US CAISI on Llama series; formally declined the EU AI Code of Practice.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Llama Model Cards)',
      evidenceUrl: 'https://ai.meta.com/research/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished Public Policy (SB 53 Internal Duty)',
      shortLabel: 'Unpublished (SB 53)',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Declined',
      evidenceUrl: 'https://artificialintelligenceact.substack.com/p/the-eu-ai-act-newsletter-83-gpai'
    },
    usStateFrameworkStatus: {
      status: 'SB 53 Published / RAISE 2027 Scope',
      evidenceUrl: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53'
    },
    fliSummer2026: {
      rank: 4,
      grade: 'D+',
      gpa: 1.32,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'California SB 53', jurisdictionSlug: 'us-ca' },
      { label: 'NY RAISE Act (2027)', jurisdictionSlug: 'us-ny' },
      { label: 'EU AI Act (GPAI)', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: true,
      computeDisclosed: true
    },
    commitmentChangelog: [
      { date: '2025–2026', note: 'Refused to sign the EU AI Act GPAI Code of Practice; remains statutorily bound by EU AI Act, CA SB 53, and NY RAISE Act.' },
      { date: 'Jul 2026', note: 'Scored D+ (1.32/4.0, #4) in FLI Summer 2026 AI Safety Index.' }
    ],
    epochOrgPatterns: ['meta']
  },
  {
    slug: 'xai',
    name: 'xAI',
    hqLocation: 'Palo Alto, CA / Memphis, TN',
    jurisdictionSlug: 'us-ca',
    openWeightsPosture: 'Hybrid (API Grok + Legacy Open Releases)',
    postureColor: '#c2410c',
    safetyFramework: {
      name: 'Frontier AI Risk Management Framework',
      version: 'CA SB 53 Filing (Feb 2025 / 2026)',
      url: 'https://data.x.ai/2026-04-07-grok-4-20-model-card.pdf',
      thresholdMechanism: 'Mandatory CA SB 53 framework disclosures; post-Grok 4 model cards launched late 2025–2026',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      evidenceUrl: 'https://data.x.ai/2026-04-07-grok-4-20-model-card.pdf',
      label: 'UK AISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None',
      evidenceUrl: 'https://data.x.ai/2026-04-07-grok-4-20-model-card.pdf'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      summary: 'Joined UK AISI voluntary testing; published model cards for Grok 4.1 (Nov 2025), Grok 4.20 (Apr 2026), and Grok 4.7 (Sep 2026) after launching Grok 4 without one.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Grok 4.1 / 4.20 / 4.7 Cards)',
      evidenceUrl: 'https://data.x.ai/2026-04-07-grok-4-20-model-card.pdf'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished Public Policy (SB 53 Internal Duty)',
      shortLabel: 'Unpublished (SB 53)',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Safety Chapter Only',
      evidenceUrl: 'https://artificialintelligenceact.substack.com/p/the-eu-ai-act-newsletter-83-gpai'
    },
    usStateFrameworkStatus: {
      status: 'SB 53 Published / RAISE 2027 Scope',
      evidenceUrl: 'https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB53'
    },
    fliSummer2026: {
      rank: 7,
      grade: 'F',
      gpa: 0.65,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'California SB 53', jurisdictionSlug: 'us-ca' },
      { label: 'NY RAISE Act (2027)', jurisdictionSlug: 'us-ny' },
      { label: 'EU AI Act / DSA', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: false,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2025–2026', note: 'Issued model cards for Grok 4.1 (Nov 2025), Grok 4.20 (Apr 2026), and Grok 4.7 (Sep 2026) after Grok 4 omitted a card.' },
      { date: '2025', note: 'Signed only the Safety & Security chapter of the EU AI Act GPAI Code of Practice.' }
    ],
    epochOrgPatterns: ['xai', 'spacexai']
  },
  {
    slug: 'deepseek',
    name: 'DeepSeek',
    hqLocation: 'Hangzhou, China',
    jurisdictionSlug: 'cn',
    openWeightsPosture: 'Open Weights (MIT / Permissive)',
    postureColor: '#b45309',
    safetyFramework: {
      name: 'PRC CAC Algorithm & GenAI Filing Regime',
      version: 'Statutory Domestic Filing',
      url: 'https://www.deepseek.com/',
      thresholdMechanism: 'Cyberspace Administration of China (CAC) security assessment & algorithm registry',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: false,
      usCaisiTested: false,
      evidenceUrl: 'https://www.nist.gov/node/1898176',
      label: 'None'
    },
    stateDirectedAssessments: {
      assessed: true,
      label: 'US CAISI PRC Assessment (Post-Release)',
      evidenceUrl: 'https://www.nist.gov/node/1898176'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: false,
      usCaisiTested: true,
      summary: 'No voluntary METR/UK AISI pre-deployment partnership; evaluated post-release by US CAISI under Executive AI Action Plan PRC assessments.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Technical Reports)',
      evidenceUrl: 'https://arxiv.org/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished',
      shortLabel: 'Unpublished',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Non-Signatory',
      evidenceUrl: 'https://artificialintelligenceact.substack.com/p/the-eu-ai-act-newsletter-83-gpai'
    },
    usStateFrameworkStatus: {
      status: 'Not Published',
      evidenceUrl: 'https://www.deepseek.com/'
    },
    fliSummer2026: {
      rank: 8,
      grade: 'F',
      gpa: 0.47,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'China CAC GenAI Measures', jurisdictionSlug: 'cn' },
      { label: 'US BIS Export Controls', jurisdictionSlug: 'us' },
      { label: 'EU GDPR / AI Act', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: false,
      computeDisclosed: true
    },
    commitmentChangelog: [
      { date: '2025–2026', note: 'Subjected to US CAISI post-release evaluation directed under federal PRC-model security assessments.' },
      { date: '2025', note: 'Disclosed R1/V3 hardware efficiency metrics under US semiconductor export constraints.' }
    ],
    epochOrgPatterns: ['deepseek']
  },
  {
    slug: 'mistral',
    name: 'Mistral AI',
    hqLocation: 'Paris, France',
    jurisdictionSlug: 'fr',
    openWeightsPosture: 'Hybrid (API Frontier + Open-Weight Series)',
    postureColor: '#0284c7',
    safetyFramework: {
      name: 'EU AI Act GPAI Code of Practice Alignment',
      version: 'European AI Office Statutory Regime',
      url: 'https://mistral.ai/',
      thresholdMechanism: 'EU AI Act systemic-risk model evaluations & Art. 50 content provenance',
      lastUpdated: '2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      evidenceUrl: 'https://mistral.ai/',
      label: 'UK AISI'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'EU AI Office / PEReN Oversight',
      evidenceUrl: 'https://mistral.ai/'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      summary: 'Anchored in Paris inside full EU AI Act jurisdiction; signed EU GPAI Code of Practice in full while ranking #9 (F) on FLI Existential Safety.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Mistral Model Cards)',
      evidenceUrl: 'https://mistral.ai/news/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished Public Policy (EU Dir. 2019/1937)',
      shortLabel: 'Unpublished (EU Dir.)',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Full Signatory',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    usStateFrameworkStatus: {
      status: 'RAISE / SB 53 Market Exposure',
      evidenceUrl: 'https://mistral.ai/'
    },
    fliSummer2026: {
      rank: 9,
      grade: 'F',
      gpa: 0.33,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'EU AI Act GPAI', jurisdictionSlug: 'eu' },
      { label: 'France CNIL / ANSSI', jurisdictionSlug: 'fr' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: true,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2026', note: 'Full signatory to EU AI Act GPAI Code of Practice; ranked 9th (0.33, F) in FLI Summer 2026 due to limited public existential-risk governance disclosures.' }
    ],
    epochOrgPatterns: ['mistral']
  },
  {
    slug: 'alibaba-qwen',
    name: 'Alibaba (Qwen)',
    hqLocation: 'Hangzhou, China',
    jurisdictionSlug: 'cn',
    openWeightsPosture: 'Hybrid (Alibaba Cloud API + Qwen Open Weights)',
    postureColor: '#b45309',
    safetyFramework: {
      name: 'PRC CAC Algorithm & GenAI Security Registry',
      version: 'Domestic Statutory Compliance',
      url: 'https://qwenlm.github.io/',
      thresholdMechanism: 'CAC public-facing LLM security review & training-data compliance',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: false,
      usCaisiTested: false,
      evidenceUrl: 'https://qwenlm.github.io/',
      label: 'None Verified'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'PRC Domestic Registry',
      evidenceUrl: 'https://www.cac.gov.cn/'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: false,
      usCaisiTested: false,
      summary: 'Open-weight Qwen family widely adopted globally; lacks verified METR/UK AISI pre-deployment partnerships.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Qwen Technical Cards)',
      evidenceUrl: 'https://qwenlm.github.io/'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished',
      shortLabel: 'Unpublished',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Non-Signatory',
      evidenceUrl: 'https://artificialintelligenceact.substack.com/p/the-eu-ai-act-newsletter-83-gpai'
    },
    usStateFrameworkStatus: {
      status: 'Not Covered (Sub-Threshold US Op.)',
      evidenceUrl: 'https://qwenlm.github.io/'
    },
    fliSummer2026: {
      rank: 6,
      grade: 'D-',
      gpa: 0.87,
      url: 'https://futureoflife.org/wp-content/uploads/2026/07/AI-Safety-Index-Report_010726_2Pager.pdf'
    },
    statutoryExposure: [
      { label: 'China CAC / MIIT', jurisdictionSlug: 'cn' },
      { label: 'EU AI Act Downstream Use', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: false,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2025–2026', note: 'Scored D- (0.87, #6) in FLI Summer 2026 Index while expanding open-weight Qwen releases.' }
    ],
    epochOrgPatterns: ['alibaba', 'qwen']
  },
  {
    slug: 'cohere',
    name: 'Cohere',
    hqLocation: 'Toronto, Canada',
    jurisdictionSlug: 'ca',
    openWeightsPosture: 'Hybrid (Enterprise API + Cohere For AI Open Research)',
    postureColor: '#0284c7',
    safetyFramework: {
      name: 'Canadian Voluntary AI Code + Enterprise Governance',
      version: 'CAISI Partner Framework',
      url: 'https://cohere.com/',
      thresholdMechanism: 'Canadian AI Safety Institute alignment & EU AI Act Art. 50/53 compliance',
      lastUpdated: '2025–2026'
    },
    voluntaryPreDeployment: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      evidenceUrl: 'https://cohere.com/',
      label: 'UK AISI · CAISI Canada'
    },
    stateDirectedAssessments: {
      assessed: false,
      label: 'None',
      evidenceUrl: 'https://cohere.com/'
    },
    externalEvaluations: {
      metrTested: false,
      ukAisiTested: true,
      usCaisiTested: false,
      summary: 'Canadian enterprise lab participating in UK AISI / Canadian CAISI evaluations and full EU AI Code of Practice.'
    },
    systemCardDetails: {
      published: true,
      label: 'Yes (Command / Aya Cards)',
      evidenceUrl: 'https://cohere.com/research'
    },
    whistleblowerStatus: {
      publicPolicyPublished: false,
      label: 'Unpublished',
      shortLabel: 'Unpublished',
      evidenceUrl: 'https://aiwi.org/?p=3943'
    },
    euCodeOfPractice: {
      status: 'Full Signatory',
      evidenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/contents-code-gpai'
    },
    usStateFrameworkStatus: {
      status: 'Below $500M Large-Dev Revenue Floor',
      evidenceUrl: 'https://cohere.com/'
    },
    fliSummer2026: null,
    statutoryExposure: [
      { label: 'Canada CAISI / CoE Signatory', jurisdictionSlug: 'ca' },
      { label: 'EU AI Act GPAI', jurisdictionSlug: 'eu' }
    ],
    transparency: {
      systemCards: true,
      whistleblowerPolicy: false,
      externalRedTeaming: true,
      computeDisclosed: false
    },
    commitmentChangelog: [
      { date: '2025–2026', note: 'Signed EU AI Act GPAI Code of Practice in full; excluded from FLI 9-company Summer 2026 cohort (which audited Z.ai instead).' }
    ],
    epochOrgPatterns: ['cohere']
  }
];

export function getFrontierLabBySlug(slug) {
  const clean = String(slug || '').trim().toLowerCase();
  return FRONTIER_LABS.find((l) => l.slug === clean) || null;
}

export function matchModelsToLab(models = [], lab) {
  if (!Array.isArray(models) || !lab || !Array.isArray(lab.epochOrgPatterns)) return [];
  return models.filter((m) => {
    const org = String(m.organization || '').toLowerCase();
    return lab.epochOrgPatterns.some((pat) => org.includes(pat));
  });
}

/**
 * Computes Sovereign's empirical governance transparency score (0-7 checkable points)
 * across overlapping FLI Summer 2026 labs and calculates exact Spearman rank correlation (rho).
 */
export function computeFliRankCorrelation(labs = FRONTIER_LABS) {
  const paired = labs
    .filter((l) => l.fliSummer2026 && typeof l.fliSummer2026.gpa === 'number')
    .map((l) => {
      const govPts =
        (l.systemCardDetails?.published ? 1 : 0) +
        (l.whistleblowerStatus?.publicPolicyPublished ? 1.5 : 0) +
        (l.voluntaryPreDeployment?.metrTested ? 1 : 0) +
        (l.voluntaryPreDeployment?.ukAisiTested ? 1 : 0) +
        (l.transparency?.externalRedTeaming ? 1 : 0) +
        (l.euCodeOfPractice?.status === 'Full Signatory'
          ? 1
          : l.euCodeOfPractice?.status === 'Safety Chapter Only'
            ? 0.5
            : 0) +
        (l.transparency?.computeDisclosed ? 0.5 : 0);

      return {
        slug: l.slug,
        name: l.name,
        sovereignPoints: Number(govPts.toFixed(1)),
        fliGpa: l.fliSummer2026.gpa,
        fliGrade: l.fliSummer2026.grade,
        fliGlobalRank: l.fliSummer2026.rank
      };
    });

  const assignAvgRanks = (items, getter) => {
    const sorted = [...items].sort((a, b) => getter(b) - getter(a));
    const ranks = new Map();
    let i = 0;
    while (i < sorted.length) {
      let j = i;
      while (j + 1 < sorted.length && getter(sorted[j + 1]) === getter(sorted[i])) {
        j++;
      }
      const avgRank = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) ranks.set(sorted[k].slug, avgRank);
      i = j + 1;
    }
    return ranks;
  };

  const sovRanks = assignAvgRanks(paired, (x) => x.sovereignPoints);
  const fliRanks = assignAvgRanks(paired, (x) => x.fliGpa);

  const n = paired.length;
  const xs = paired.map((p) => sovRanks.get(p.slug));
  const ys = paired.map((p) => fliRanks.get(p.slug));
  const meanX = xs.reduce((a, b) => a + b, 0) / (n || 1);
  const meanY = ys.reduce((a, b) => a + b, 0) / (n || 1);

  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let idx = 0; idx < n; idx++) {
    const dx = xs[idx] - meanX;
    const dy = ys[idx] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const rho = denX > 0 && denY > 0 ? Number((num / Math.sqrt(denX * denY)).toFixed(3)) : 0;

  return {
    sampleSize: n,
    spearmanRho: rho,
    rows: paired
      .map((p) => ({
        ...p,
        sovereignRank: sovRanks.get(p.slug),
        fliCohortRank: fliRanks.get(p.slug)
      }))
      .sort((a, b) => a.fliCohortRank - b.fliCohortRank)
  };
}

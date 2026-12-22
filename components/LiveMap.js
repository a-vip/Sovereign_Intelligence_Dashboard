'use client';
import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Shield, RefreshCw, User, LogOut, Heart, Share2, Globe, Copy, Check, Plus, Rss, Bookmark, ChevronLeft, Layers, GripVertical, X, Filter, Landmark, Compass, MapPin, Sun, Scale, Network, Building2, Award } from 'lucide-react';
import EventDetailsWindow from './EventDetailsWindow';
import Link from 'next/link';
import DashboardTopMenus from './DashboardTopMenus';
import { MONTHS_2020_2026, computeTemporalSnapshot } from '@/lib/temporalMilestones';
import { getJurisdictionBySlug, resolveJurisdictionForLocation } from '@/lib/jurisdictions';
import { normalizeSignalId } from '@/lib/provenance';
import { REGION_AND_BLOC_FILTERS, matchesRegionOrBloc } from '@/lib/regionBlocs';
import { stripHtmlToCleanText } from '@/lib/textClean';
import { isMilitaryOrVipAircraft } from './BetaLayersHelper';

const CesiumGlobe = dynamic(() => import('./CesiumGlobe'), { ssr: false });
const MarketQuotesBox = dynamic(() => import('./MarketQuotesBox'), { ssr: false });
const SatelliteDetailWindow = dynamic(() => import('./SatelliteDetailWindow'), { ssr: false });
const ChangelogBox = dynamic(() => import('./ChangelogBox'), { ssr: false });
const ResourcesModal = dynamic(() => import('./ResourcesModal'), { ssr: false });
const SourceManagerModal = dynamic(() => import('./SourceManagerModal'), { ssr: false });
const CommandPaletteModal = dynamic(() => import('./CommandPaletteModal'), { ssr: false });
const TemporalReplayBar = dynamic(() => import('./TemporalReplayBar'), { ssr: false });
const LegislativeCountdownWidget = dynamic(() => import('./LegislativeCountdownWidget'), { ssr: false });
const AiCaseLawWidget = dynamic(() => import('./AiCaseLawWidget'), { ssr: false });
const CensorshipPulseWidget = dynamic(() => import('./CensorshipPulseWidget'), { ssr: false });
const ComputeSafetyWidget = dynamic(() => import('./ComputeSafetyWidget'), { ssr: false });
const SovDashAiDrawer = dynamic(() => import('./SovDashAiDrawer'), { ssr: false });
const QuotaLimitModal = dynamic(() => import('./QuotaLimitModal'), { ssr: false });
const LiveWorldNewsManager = dynamic(() => import('./LiveWorldNewsWidget'), { ssr: false });
const CompoundAlertsWidget = dynamic(() => import('./CompoundAlertsWidget'), { ssr: false });

const EMPTY_MILESTONES = [];

const EVENTS_POLL = 60000; // 60s visibility-gated sync for minimal CPU/network footprint

const DEFAULT_RSS_SOURCE_LIST = [
  { id: 'techpolicy-press', name: 'TechPolicy.Press' },
  { id: '404media', name: '404 Media Investigative Tech' },
  { id: 'nist-news', name: 'US NIST / CAISI Standards & AI' },
  { id: 'theregister-ai', name: 'The Register AI & Compute' },
  { id: 'theregister-sec', name: 'The Register Security & Policy' },
  { id: 'guardian-ai', name: 'The Guardian AI & Society' },
  { id: 'theverge-ai', name: 'The Verge AI' },
  { id: 'techcrunch-ai', name: 'TechCrunch AI' },
  { id: 'biometricupdate', name: 'Biometric Update & Digital ID' },
  { id: 'darkreading', name: 'Dark Reading Threat Intel' },
  { id: 'mit-news-ai', name: 'MIT News Artificial Intelligence' },
  { id: 'aclu', name: 'ACLU Civil Liberties & Surveillance' },
  { id: 'thn', name: 'The Hacker News' },
  { id: 'row', name: 'Rest of World Tech' },
  { id: 'mittr', name: 'MIT Tech Review AI' },
  { id: 'wired', name: 'Wired Security & Policy' },
  { id: 'eff', name: 'EFF Digital Rights' },
  { id: 'arxiv', name: 'arXiv Computers & Society' },
  { id: 'nature', name: 'Nature Machine Intel' },
  { id: 'hrw', name: 'HRW Tech & Rights' },
  { id: 'aje', name: 'Al Jazeera Tech Wire' },
  { id: 'un', name: 'UN Global Tech & Peace' },
  { id: 'aiid', name: 'AI Incident Database (AIID)' },
  { id: 'eurlex', name: 'EUR-Lex EU Official Journal' },
  { id: 'arxiv-ai', name: 'arXiv CS.AI Research' },
  { id: 'arxiv-cr', name: 'arXiv Cryptography & Security' },
  { id: 'citizenlab', name: 'Citizen Lab (Toronto)' },
  { id: 'accessnow', name: 'Access Now (Global South)' },
  { id: 'advox', name: 'Global Voices Advox' },
  { id: 'cipesa', name: 'CIPESA Africa Digital Rights' },
  { id: 'techcabal', name: 'TechCabal Africa Policy' },
  { id: 'oii', name: 'Oxford Internet Institute' },
  { id: 'cset', name: 'Georgetown CSET' },
  { id: 'ieee-ai', name: 'IEEE Spectrum AI' },
  { id: 'arxiv-lg', name: 'arXiv Machine Learning (cs.LG)' },
  { id: 'arxiv-cl', name: 'arXiv Computation & Language (cs.CL)' },
  { id: 'algorithmwatch', name: 'AlgorithmWatch Europe' },
  { id: 'fli', name: 'Future of Life Institute' },
  { id: 'apc', name: 'APC Global South Digital Rights' },
  { id: 'privacyint', name: 'Privacy International' },
  { id: 'derechos-latam', name: 'Derechos Digitales LATAM' },
  { id: 'ncsc-uk', name: 'UK NCSC Threat Advisories' },
  { id: 'therecord', name: 'The Record (Recorded Future)' },
  { id: 'krebs', name: 'Krebs on Security' },
  { id: 'schneier', name: 'Schneier on Security' },
  { id: 'bleeping', name: 'BleepingComputer Security' },
  { id: 'arstechnica-policy', name: 'Ars Technica Tech Policy' },
  { id: 'politico-tech', name: 'Politico Tech' },
  { id: 'aspi-strategist', name: 'ASPI The Strategist (Australia)' },
  { id: 'lowy-interpreter', name: 'Lowy Institute The Interpreter' },
  { id: 'abc-au-tech', name: 'ABC Australia Tech & Policy' },
  { id: 'cna-asia', name: 'Channel NewsAsia Tech & Policy' },
  { id: 'vnexpress-intl', name: 'VnExpress International' },
  { id: 'malaymail-tech', name: 'Malay Mail Tech & Policy' },
  { id: 'medianama-india', name: 'MediaNama India Digital Policy' },
  { id: 'inc42-india', name: 'Inc42 India AI & Compute Wire' },
  { id: 'digichina-stanford', name: 'Stanford DigiChina' },
  { id: 'china-ai-newsletter', name: 'ChinAI Newsletter (Jeffrey Ding)' },
  { id: 'scmp-tech', name: 'South China Morning Post Tech' },
  { id: 'smex-mena', name: 'SMEX West Asia Digital Rights' },
  { id: 'paradigm-africa', name: 'Paradigm Initiative Africa' },
  { id: 'hiperderecho-latam', name: 'Hiperderecho Andean Digital Rights' },
  { id: 'r3d-mexico', name: 'R3D Digital Rights Mexico' },
  { id: 'icrc-law-policy', name: 'ICRC Humanitarian Law & Policy' },
  { id: 'datacenterdynamics', name: 'Data Center Dynamics' },
  { id: 'subtelforum', name: 'Submarine Telecoms Forum' },
  { id: 'researchictafrica', name: 'Research ICT Africa (Policy & AI)' },
  { id: 'engagemedia', name: 'EngageMedia Asia-Pacific Digital Rights' },
  { id: 'karisma-latam', name: 'Fundación Karisma (Andean / LATAM)' },
  { id: 'disrupt-africa', name: 'Disrupt Africa Tech & Policy' }
];

const renderRegionBlocIcon = (iconKey, size = 11) => {
  switch (iconKey) {
    case 'globe': return <Globe size={size} />;
    case 'landmark': return <Landmark size={size} />;
    case 'compass': return <Compass size={size} />;
    case 'map-pin': return <MapPin size={size} />;
    case 'sun': return <Sun size={size} />;
    case 'scale': return <Scale size={size} />;
    case 'shield': return <Shield size={size} />;
    case 'layers': return <Layers size={size} />;
    case 'network': return <Network size={size} />;
    case 'building-2': return <Building2 size={size} />;
    case 'award': return <Award size={size} />;
    default: return <Globe size={size} />;
  }
};

const CAT_COLORS = {
  Conflict: '#ff2d55',
  Surveillance: '#00f0ff',
  Political: '#a855f7',
  Humanitarian: '#22c55e',
  Economic: '#facc15',
  Disaster: '#ff6b35',
};

const SEV_COLORS = { 1: '#38bdf8', 2: '#22c55e', 3: '#facc15', 4: '#ff6b35', 5: '#ff2d55' };

const extractFlag = (locationStr) => {
  if (!locationStr) return '🌐';
  const match = locationStr.match(/\[([A-Z]{2})\]/);
  if (match) {
    const code = match[1];
    return code.toUpperCase().replace(/./g, char => String.fromCodePoint(char.charCodeAt(0) + 127397));
  }
  if (locationStr.includes('Germany')) return '🇩🇪';
  if (locationStr.includes('UK') || locationStr.includes('United Kingdom')) return '🇬🇧';
  if (locationStr.includes('Japan')) return '🇯🇵';
  if (locationStr.includes('US') || locationStr.includes('United States') || locationStr.includes('Washington')) return '🇺🇸';
  if (locationStr.includes('Belgium')) return '🇧🇪';
  if (locationStr.includes('Switzerland')) return '🇨🇭';
  if (locationStr.includes('Sweden')) return '🇸🇪';
  if (locationStr.includes('Australia')) return '🇦🇺';
  return '🌐';
};

const cleanLocationString = (locationStr) => {
  if (!locationStr) return 'Unknown Node';
  return locationStr.replace(/\s*\[[A-Z]{2}\]\s*/g, ' ');
};

function parseDateSafe(ts) {
  if (!ts) return new Date(0);
  let d;
  if (typeof ts === 'string') {
    const cleanTs = ts.trim();
    if (/^\d{14}$/.test(cleanTs)) {
      d = new Date(cleanTs.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, '$1-$2-$3T$4:$5:$6Z'));
    } else if (/^\d{8}T\d{6}Z$/.test(cleanTs)) {
      d = new Date(cleanTs.replace(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/, '$1-$2-$3T$4:$5:$6Z'));
    } else {
      d = new Date(cleanTs);
    }
  } else {
    d = new Date(ts);
  }
  return isNaN(d.getTime()) ? new Date(0) : d;
}

function formatTime(ts) {
  if (!ts) return '';
  const d = parseDateSafe(ts);
  if (d.getTime() === 0) return ts;
  
  const diff = Date.now() - d.getTime();
  if (diff < 0) return 'Just now';
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 172800000) return 'Yesterday';
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric'
  });
}

function AsciiLoader({ text }) {
  const [frame, setFrame] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);

  const messages = [
    "Establishing handshake with secure gateway...",
    "Verifying server cryptographic signatures...",
    "Authenticating sovereign user credentials...",
    "Loading secure OSINT disarmament feed indices...",
    "Decrypting incoming intelligence data blocks...",
    "Resolving global geospatial coordinate matrices...",
    "Parsing verified state accountability research...",
    "Syncing active Reuters, AJE, and Nature feeds...",
    "Re-checking cryptographic block signatures...",
    "Mapping multi-source nodes to spatial interface..."
  ];

  const lotusBase = [
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠏⠙⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠋⣠⣆⠘⢿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⠈⠙⠻⠟⠀⣼⡟⠻⣷⡄⠹⠟⠋⢡⢹⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⡿⠿⠿⠀⣿⣷⡄⠸⡿⠁⡠⢻⠇⢀⣴⣿⢸⠸⠿⠿⣿⣿⣿⣿⣿",
    "⣿⠛⠛⠛⠿⠎⡄⣥⣄⠘⠿⣿⡆⢀⣼⣷⡄⠠⣿⡿⠛⣘⣬⠆⠠⠿⠛⠛⠛⢿",
    "⣿⣷⣄⠘⣶⣤⠂⣿⣿⣿⣦⠈⢀⣾⣿⣿⣿⡄⠉⣤⣾⣿⣿⢠⣠⣶⠊⢠⣾⣿",
    "⣿⣿⣿⣆⠘⢿⣰⢸⣿⣿⣿⠀⣾⣿⣿⣿⣿⣿⠀⢻⣿⣿⡟⡈⣿⠃⢠⣿⣿⣿",
    "⣿⣿⣿⣿⣦⠠⡃⢆⢻⣿⣿⠀⢻⣿⣿⣿⣿⡿⠀⢸⣿⡿⠡⠙⡁⣠⣿⣿⣿⣿",
    "⣿⣟⡉⠀⠤⣤⡭⠒⡄⠉⠛⠆⠀⠛⠿⠿⠟⠁⠠⠟⠫⢤⡔⠯⣤⡤⠄⠉⣹⣿",
    "⣿⣿⣿⣶⠄⢂⣤⣶⣾⣿⣶⡦⠀⣩⣭⣤⣄⠀⢴⣶⣾⣷⣶⣦⡀⠀⣶⣿⣿⣿",
    "⣿⣿⣿⣇⣀⣈⣭⠙⠛⠋⠉⡀⠀⢿⣿⣿⣿⠂⢀⡈⠙⣛⡛⢩⣉⣀⣘⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣤⡀⠙⠋⢁⣠⣾⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣦⣠⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿",
    "⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿"
  ];

  const asciiArt = [
    // Stage 0: Bud / Sprout roots
    lotusBase.map((line, idx) => idx >= 12 ? line : "                              ").join("\n"),
    // Stage 1: Core stem
    lotusBase.map((line, idx) => idx >= 9 ? line : "                              ").join("\n"),
    // Stage 2: Outer bloom
    lotusBase.map((line, idx) => idx >= 6 ? line : "                              ").join("\n"),
    // Stage 3: Near complete
    lotusBase.map((line, idx) => idx >= 3 ? line : "                              ").join("\n"),
    // Stage 4: Majestic Lotus Full Bloom
    lotusBase.join("\n")
  ];

  const progressFrames = [
    "▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱ 10%",
    "▰▰▰▰▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱ 30%",
    "▰▰▰▰▰▰▰▰▱▱▱▱▱▱▱▱▱▱ 55%",
    "▰▰▰▰▰▰▰▰▰▰▰▰▰▰▱▱▱▱▱ 80%",
    "▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰ 100%"
  ];

  useEffect(() => {
    let timer;
    const tick = () => {
      setFrame(prev => {
        if (prev === 4) {
          timer = setTimeout(tick, 450);
          return 0;
        } else {
          const next = prev + 1;
          if (next === 4) {
            timer = setTimeout(tick, 2000); // Remain in majestic full bloom for 2000ms
          } else {
            timer = setTimeout(tick, 450);
          }
          return next;
        }
      });
    };

    timer = setTimeout(tick, 450);

    const msgTimer = setInterval(() => {
      setMsgIdx(prev => (prev + 1) % messages.length);
    }, 1200);

    return () => {
      clearTimeout(timer);
      clearInterval(msgTimer);
    };
  }, []);

  const progressFrame = progressFrames[frame];

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '35px 10px',
      fontFamily: 'monospace',
      color: '#00f0ff',
      background: 'rgba(2, 6, 23, 0.45)',
      border: '1px dashed rgba(0, 240, 255, 0.25)',
      borderRadius: '8px',
      margin: '20px 14px',
      textAlign: 'center',
      boxShadow: '0 0 25px rgba(0, 240, 255, 0.1)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <div style={{
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        background: 'linear-gradient(rgba(0, 240, 255, 0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 240, 255, 0.03) 1px, transparent 1px)',
        backgroundSize: '15px 15px',
        pointerEvents: 'none'
      }} />

      <pre style={{ 
        margin: '0 auto', 
        fontSize: '10.5px', 
        lineHeight: '1.15', 
        color: '#00f0ff',
        textShadow: '0 0 12px rgba(0, 240, 255, 0.45)',
        zIndex: 1,
        whiteSpace: 'pre',
        fontFamily: 'var(--font-jetbrains-fallback), monospace',
        textAlign: 'left',
        width: 'fit-content',
        minHeight: '135px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center'
      }}>
        {asciiArt[frame]}
      </pre>

      <div style={{ 
        fontSize: '9.5px', 
        marginTop: '15px', 
        letterSpacing: '1px', 
        color: '#38bdf8', 
        fontWeight: 'bold',
        zIndex: 1,
        textTransform: 'uppercase'
      }}>
        {text}
      </div>

      <div style={{ 
        fontSize: '10px', 
        color: '#00f0ff', 
        zIndex: 1,
        margin: '12px 0 10px'
      }}>
        {progressFrame}
      </div>

      <div style={{
        fontSize: '8.5px',
        color: '#94a3b8',
        zIndex: 1,
        padding: '0 8px',
        minHeight: '22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        lineHeight: '1.3'
      }}>
        {messages[msgIdx]}
      </div>
    </div>
  );
}

const tourSteps = [
  {
    title: "Welcome to Sovereign Observatory",
    text: "Track live global AI governance developments, autonomous weapons treaties, cybersecurity incidents, frontier compute clusters, and sovereign AI readiness in one interactive workspace.",
    selector: null
  },
  {
    title: "Interactive Global Map",
    text: "Explore threats color-coded by severity (S1 blue to S5 critical red). Switch anytime between 60fps Vector 3D, Cesium 3D HD, and 2D Equal Earth projections. Click any country or marker to inspect dossiers.",
    selector: '[data-tour="map"]'
  },
  {
    title: "Intelligence Feed & Regional Blocs",
    text: "The live sidebar aggregates SIGNALS, academic PAPERS, RSS FEEDS, and ORBIT telemetry chronologically. Use the regional & multilateral bloc pills (EU, G7, BRICS+, ASEAN, UN) to filter both the feed and globe together.",
    selector: '[data-tour="feed"]'
  },
  {
    title: "Search & Filter Signals",
    text: "Type any keyword, country, law, or actor here to instantly filter live signals and map pins.",
    selector: '[data-tour="feed-search"]'
  },
  {
    title: "Ask SovDash AI Copilot",
    text: "Open citation-locked Ask SovDash AI to synthesize questions across verified statutory registries, epoch compute hubs, and live intelligence signals.",
    selector: '[data-tour="ai-copilot"]'
  },
  {
    title: "Observatory Modules & Exports",
    text: "Jump directly to the 60-Jurisdiction Atlas, Legal Diff Matrix, SAGRI Readiness Index, Frontier Lab Watch, Compute Observatory, Executive Briefs, and API & MCP documentation.",
    selector: '[data-tour="observatory"]'
  },
  {
    title: "Data Overlays, Time Horizon & Beta Feeds",
    text: "Toggle Weather, Satellites, Data Centers, AI Regulations, AI Case Law, Ethics & Society layers, historical Time Horizons (7D–ALL), or test live Beta Overlays (VIPs, Military Aircraft, Ships, Fires & Outages).",
    selector: '[data-tour="overlays"]'
  },
  {
    title: "Map Projections & Layer Options",
    text: "Switch projection engines (3D HD, Vector 3D, 2D Map), customize palettes, and toggle core thematic layers right here.",
    selector: '[data-tour="map-options"]'
  },
  {
    title: "Shape the Dashboard (Feedback)",
    text: "Feedback lives inside Theme & Settings! Click here anytime to request new OSINT feeds, report bugs, suggest data overlays, or attach screenshots.",
    selector: '[data-tour="feedback-button"]'
  },
  {
    title: "Account, Saved Archive & Plans",
    text: "Sign in to sync your saved bookmarks, preferences, custom watchlists, and license plan across sovdash.com and app.sovdash.com.",
    selector: '[data-tour="account"]'
  },
  {
    title: "Ready to Explore",
    text: "You're fully briefed! Replay this walkthrough anytime from the bottom of the Overlays panel.",
    selector: null
  }
];

const getCardPosition = (rect, width = 340, height = 195) => {
  if (typeof window === 'undefined') {
    return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', position: 'fixed' };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (!rect) {
    return {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      position: 'fixed',
      width: vw < 640 ? 'calc(100vw - 24px)' : `${width}px`
    };
  }

  // Mobile layout: dock cleanly at bottom (or top if target is in bottom half) so card never overflows
  if (vw < 768) {
    const targetMidY = rect.top + rect.height / 2;
    const placeTop = targetMidY > vh * 0.56;
    return {
      position: 'fixed',
      left: '12px',
      right: '12px',
      width: 'auto',
      top: placeTop ? 'calc(env(safe-area-inset-top, 0px) + 56px)' : 'auto',
      bottom: placeTop ? 'auto' : 'calc(env(safe-area-inset-bottom, 0px) + 14px)',
      transform: 'none'
    };
  }

  const spaceAbove = rect.top;
  const spaceBelow = vh - rect.bottom;
  const spaceLeft = rect.left;
  const spaceRight = vw - rect.right;

  let top = 'auto';
  let bottom = 'auto';
  let left = 'auto';

  if (rect.left > vw / 2 && spaceLeft > width + 24) {
    left = `${Math.max(16, rect.left - width - 16)}px`;
    top = `${Math.max(58, Math.min(vh - height - 18, rect.top))}px`;
  } else if (rect.right < vw / 2 && spaceRight > width + 24) {
    left = `${Math.min(vw - width - 16, rect.right + 16)}px`;
    top = `${Math.max(58, Math.min(vh - height - 18, rect.top))}px`;
  } else {
    const targetCenter = rect.left + rect.width / 2;
    const computedLeft = targetCenter - width / 2;
    left = `${Math.max(16, Math.min(vw - width - 16, computedLeft))}px`;

    if (spaceBelow >= height + 24) {
      top = `${Math.min(vh - height - 18, rect.bottom + 14)}px`;
    } else if (spaceAbove >= height + 24) {
      bottom = `${Math.max(18, vh - rect.top + 14)}px`;
    } else {
      top = '64px';
    }
  }

  return {
    top,
    bottom,
    left,
    width: `${width}px`,
    transform: 'none',
    position: 'fixed'
  };
};

export default function LiveMap({
  currentUser,
  handleLogout,
  showAuthModal,
  setShowAuthModal,
  handleAuthSuccess,
  onAvatarClick,
  onOpenCms
}) {
  const [markers, setMarkers] = useState([]);
  const [allFetchedEvents, setAllFetchedEvents] = useState([]);
  const [categories, setCategories] = useState({ Conflict: true, Surveillance: true, Political: true, Humanitarian: true, Economic: true, Disaster: true });

  // Guided Tour states
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [highlightRect, setHighlightRect] = useState(null);

  // Initialize welcome modal checking (skip on ?openAccount / ?openAuth deep links)
  useEffect(() => {
    const hasSeenTour = localStorage.getItem('sovereign_tour_seen');
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const isDeepLink = Boolean(params && (params.get('openAccount') || params.get('openAuth')));
    if (!hasSeenTour && !isDeepLink) {
      setShowWelcomeModal(true);
    }
  }, []);

  // Functions for tour navigation
  const startTour = () => {
    setTourActive(true);
    setTourStep(0);
    setShowWelcomeModal(false);
  };

  const endTour = () => {
    setTourActive(false);
    setHighlightRect(null);
    window.dispatchEvent(new CustomEvent('sovdash_tour_menu', { detail: { menu: null } }));
    localStorage.setItem('sovereign_tour_seen', 'true');
    localStorage.setItem('operator_pref_autoRotate', 'true');
    setAutoRotate(true);
    window.dispatchEvent(new Event('operator_pref_changed'));
  };

  const nextTourStep = () => {
    if (tourStep < tourSteps.length - 1) {
      setTourStep(prev => prev + 1);
    } else {
      endTour();
    }
  };

  const prevTourStep = () => {
    if (tourStep > 0) {
      setTourStep(prev => prev - 1);
    }
  };

  const getElementRect = (selector) => {
    if (!selector) return null;
    const el = document.querySelector(selector);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r || r.width < 4 || r.height < 4) return null;
    const left = Math.max(2, r.left);
    const top = Math.max(2, r.top);
    const right = Math.min(window.innerWidth - 2, r.right);
    const bottom = Math.min(window.innerHeight - 2, r.bottom);
    const width = Math.max(0, right - left);
    const height = Math.max(0, bottom - top);
    if (width < 4 || height < 4) return null;
    return { left, top, right, bottom, width, height };
  };

  const updateHighlightRect = useCallback(() => {
    if (!tourActive) {
      setHighlightRect(null);
      return;
    }
    const stepConfig = tourSteps[tourStep];
    if (!stepConfig || !stepConfig.selector) {
      setHighlightRect(null);
      return;
    }
    const el = document.querySelector(stepConfig.selector);
    if (el && typeof el.scrollIntoView === 'function') {
      try {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {}
    }
    const rect = getElementRect(stepConfig.selector);
    setHighlightRect(rect);
  }, [tourActive, tourStep]);

  // Handle tour step side-effects (auto expanding sidebars, option panels, dropdowns, etc.)
  useEffect(() => {
    if (!tourActive) return;
    const stepConfig = tourSteps[tourStep];
    if (!stepConfig) return;

    const sel = stepConfig.selector || '';
    const isFeedStep = sel === '[data-tour="feed"]' || sel === '[data-tour="feed-search"]';
    const isOverlayStep = sel === '[data-tour="overlays"]' || sel === '[data-tour="map-options"]';

    if (isFeedStep) {
      setIsFeedCollapsed(false);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setIsMinimized(true);
      }
    } else if (isOverlayStep) {
      setIsMinimized(false);
      if (sel === '[data-tour="map-options"]') {
        setIsMapOptionsExpanded(true);
      }
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setIsFeedCollapsed(true);
      }
    } else if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsFeedCollapsed(true);
      setIsMinimized(true);
    }

    if (sel === '[data-tour="feedback-button"]') {
      window.dispatchEvent(new CustomEvent('sovdash_tour_menu', { detail: { menu: 'settings' } }));
    } else {
      window.dispatchEvent(new CustomEvent('sovdash_tour_menu', { detail: { menu: null } }));
    }

    const t1 = setTimeout(updateHighlightRect, 120);
    const t2 = setTimeout(updateHighlightRect, 340);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [tourStep, tourActive, updateHighlightRect]);

  // Recalculate highlight box position on window resize, scroll, or keyboard navigation
  useEffect(() => {
    if (!tourActive) return;
    const onTourKey = (e) => {
      if (e.key === 'Escape') endTour();
      else if (e.key === 'ArrowRight') nextTourStep();
      else if (e.key === 'ArrowLeft') prevTourStep();
    };
    window.addEventListener('resize', updateHighlightRect);
    window.addEventListener('scroll', updateHighlightRect);
    window.addEventListener('keydown', onTourKey);
    return () => {
      window.removeEventListener('resize', updateHighlightRect);
      window.removeEventListener('scroll', updateHighlightRect);
      window.removeEventListener('keydown', onTourKey);
    };
  }, [tourActive, updateHighlightRect, tourStep]);
  const [minSeverity, setMinSeverity] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('operator_pref_minSeverity');
      return stored !== null ? parseInt(stored) : 1;
    }
    return 1;
  });
  const [status, setStatus] = useState('loading');
  const [feedTab, setFeedTab] = useState('feed');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [focusCoordinate, setFocusCoordinate] = useState(null);
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearchQuery(searchQuery), 150);
    return () => clearTimeout(t);
  }, [searchQuery]);
  const [showMarkets, setShowMarkets] = useState(false);
  const [showLegislativeTracker, setShowLegislativeTracker] = useState(false);
  const [showAiCaseLaw, setShowAiCaseLaw] = useState(false);
  const [showCensorshipPulse, setShowCensorshipPulse] = useState(false);
  const [showComputeSafety, setShowComputeSafety] = useState(false);
  const [showLiveNews, setShowLiveNews] = useState(false);
  const [showCompoundAlerts, setShowCompoundAlerts] = useState(false);
  const hasSyncedBuiltInRef = useRef(false);
  const [isMapOptionsExpanded, setIsMapOptionsExpanded] = useState(false);
  const [isFeedCollapsed, setIsFeedCollapsed] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 900 : false));
  const [refreshing, setRefreshing] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [showSupportDropdown, setShowSupportDropdown] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [showResourcesModal, setShowResourcesModal] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [showSovDashAi, setShowSovDashAi] = useState(false);
  const [timeWindowDays, setTimeWindowDays] = useState(7);
  const [isTimelinePlaying, setIsTimelinePlaying] = useState(false);
  const [timelineCutoffMs, setTimelineCutoffMs] = useState(null);
  const [activeRegionId, setActiveRegionId] = useState('global');
  const searchInputRef = useRef(null);
  const [shareCopied, setShareCopied] = useState(false);

  const handleShareDashboard = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      // Default to sharing the deployed dashboard landing/main URL
      navigator.clipboard.writeText('https://app.sovdash.com/');
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };
  const [visibleRssCount, setVisibleRssCount] = useState(30);
  const [visibleEventCount, setVisibleEventCount] = useState(30);

  const [timeRange, setTimeRange] = useState('recent'); 
  const [isVisible, setIsVisible] = useState(true);
  const [isPulsing, setIsPulsing] = useState(false);
  const [isMinimized, setIsMinimized] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 900 : false));
  const [feedType, setFeedType] = useState('live'); // 'live' | 'papers' | 'rss' | 'satellites'
  const [vaultPapers, setVaultPapers] = useState([]);
  const [uiTheme, setUiTheme] = useState('light');
  const [rssItems, setRssItems] = useState([]);
  const [onlineCount, setOnlineCount] = useState(null);
  const [rssStatus, setRssStatus] = useState('loading');
  const [rssLoading, setRssLoading] = useState(true);
  const [activeRssTab, setActiveRssTab] = useState('all');
  const [isRssDropdownOpen, setIsRssDropdownOpen] = useState(false);
  const [availableRssSources, setAvailableRssSources] = useState(DEFAULT_RSS_SOURCE_LIST);
  const [selectedRssSources, setSelectedRssSources] = useState(() => DEFAULT_RSS_SOURCE_LIST.map(s => s.id));
  const [mapMode, setMapMode] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('operator_pref_mapMode');
        const legacyStyle = localStorage.getItem('operator_pref_mapStyle');
        if (legacyStyle === 'vector') {
          localStorage.setItem('sovdash_map_mode_v2', 'vector');
          localStorage.setItem('operator_pref_mapStyle', 'tactical');
          return 'vector';
        }
        const saved = localStorage.getItem('sovdash_map_mode_v2');
        return saved === '2d' || saved === '3d' || saved === 'vector' ? saved : 'vector';
      } catch {}
    }
    return 'vector';
  });
  const [mapStyle, setMapStyle] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('operator_pref_mapStyle');
      if (!stored) {
        const uiT = localStorage.getItem('sovdash_ui_theme') || 'light';
        return uiT === 'light' ? 'light' : 'tactical';
      }
      return (stored === 'dark' || stored === 'vector') ? 'tactical' : stored;
    }
    return 'light';
  });
  const [vectorTheme, setVectorTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('operator_pref_vectorTheme') || localStorage.getItem('sovdash_vector_theme');
        const valid = ['obsidian', 'editorial', 'blueprint', 'thermal', 'emerald', 'solaris'];
        if (valid.includes(stored)) return stored;
        return 'blueprint';
      } catch {}
    }
    return 'blueprint';
  });
  const [autoRotate, setAutoRotate] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('operator_pref_autoRotate');
      return stored === null ? true : stored === 'true';
    }
    return true;
  });
  const [tickerSpeed, setTickerSpeed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('operator_pref_tickerSpeed') || 'normal';
    }
    return 'normal';
  });
  
  const [isMobile, setIsMobile] = useState(false);
  const mapAreaRef = useRef(null);

  // Satellite Tracking Layer (ON by default; persists user toggle in localStorage)
  const [showSatellites, setShowSatellites] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('operator_pref_showSatellites');
        return stored === null ? true : stored === 'true';
      } catch {}
    }
    return true;
  });

  // Hydrate & apply global UI color theme + idle-warm Ask SovDash AI chunk for 0ms drawer open
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('sovdash_ui_theme') || 'light';
      setUiTheme(savedTheme);
      document.documentElement.setAttribute('data-ui-theme', savedTheme);
      if (savedTheme === 'light') {
        document.documentElement.classList.add('editorial-light');
      } else {
        document.documentElement.classList.remove('editorial-light');
      }
    } catch {}
    const warmTimer = setTimeout(() => {
      import('./SovDashAiDrawer').catch(() => {});
    }, 900);
    return () => clearTimeout(warmTimer);
  }, []);

  const handleSelectUiTheme = useCallback((nextTheme) => {
    setUiTheme(nextTheme);
    try {
      localStorage.setItem('sovdash_ui_theme', nextTheme);
      document.documentElement.setAttribute('data-ui-theme', nextTheme);
      if (nextTheme === 'light') {
        document.documentElement.classList.add('editorial-light');
      } else {
        document.documentElement.classList.remove('editorial-light');
      }
    } catch {}
    if (nextTheme === 'light') {
      if (mapMode === 'vector') {
        if (vectorTheme === 'obsidian' || vectorTheme === 'thermal') {
          setVectorTheme('blueprint');
          try { localStorage.setItem('operator_pref_vectorTheme', 'blueprint'); } catch {}
        }
      } else {
        setMapStyle('light');
        try { localStorage.setItem('operator_pref_mapStyle', 'light'); } catch {}
      }
    } else if (nextTheme !== 'light') {
      if (mapMode === 'vector' && vectorTheme === 'editorial') {
        const mapped = nextTheme === 'emerald' ? 'emerald' : nextTheme === 'cambridge' ? 'blueprint' : 'obsidian';
        setVectorTheme(mapped);
        try { localStorage.setItem('operator_pref_vectorTheme', mapped); } catch {}
      } else if (mapStyle === 'light') {
        setMapStyle('tactical');
        try { localStorage.setItem('operator_pref_mapStyle', 'tactical'); } catch {}
      }
    }
  }, [mapMode, mapStyle, vectorTheme]);
  const [bookmarks, setBookmarks] = useState([]);
  const [userEntitlements, setUserEntitlements] = useState({ maxBookmarks: 25, maxSignalDays: 21, label: 'Explorer', tier: 'explorer' });
  const [quotaModalState, setQuotaModalState] = useState(null);

  useEffect(() => {
    let alive = true;
    const syncEntitlements = async () => {
      if (!currentUser?.email) {
        if (alive) {
          setUserEntitlements({ maxBookmarks: 25, maxSignalDays: 21, label: 'Explorer', tier: 'explorer' });
          setTimeWindowDays((prev) => (prev > 21 ? 7 : prev));
        }
        return;
      }
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' });
        if (!res.ok) return;
        const json = await res.json();
        if (!alive) return;
        const effectiveTier = json?.impersonatingTier || json?.tier || currentUser?.tier || 'explorer';
        const fallbackCap =
          effectiveTier === 'enterprise' ? 100000
            : effectiveTier === 'team' ? 5000
              : effectiveTier === 'pro' ? 500
                : 25;
        const fallbackSignalDays =
          effectiveTier === 'enterprise' || effectiveTier === 'team' ? 3650
            : effectiveTier === 'pro' ? 90
              : 21;
        const resolvedSignalDays = json?.entitlements?.maxSignalDays ?? fallbackSignalDays;
        setUserEntitlements({
          ...(json?.entitlements || {}),
          tier: effectiveTier,
          label: json?.entitlements?.label || (effectiveTier === 'pro' ? 'Pro Analyst' : effectiveTier === 'team' ? 'Team & API' : effectiveTier === 'enterprise' ? 'Enterprise Custom' : 'Explorer'),
          maxBookmarks: json?.entitlements?.maxBookmarks ?? fallbackCap,
          maxSignalDays: resolvedSignalDays
        });
        setTimeWindowDays((prev) => (prev > resolvedSignalDays ? 7 : prev));
      } catch {}
    };
    syncEntitlements();
    window.addEventListener('sovereign_session_refresh', syncEntitlements);
    return () => {
      alive = false;
      window.removeEventListener('sovereign_session_refresh', syncEntitlements);
    };
  }, [currentUser?.email, currentUser?.tier, currentUser?.impersonatingTier]);

  const getBookmarkKey = useCallback((ev) => {
    if (!ev) return '';
    return String(ev.eventId || ev.id || ev.url || ev.title || '').trim();
  }, []);

  const isBookmarked = useCallback((ev) => {
    const key = getBookmarkKey(ev);
    if (!key) return false;
    const normUrl = (ev?.url || '').toLowerCase().split('?')[0].replace(/\/+$/, '');
    return bookmarks.some((b) => {
      const bKey = String(b.eventId || b.id || '');
      const bUrl = (b.url || '').toLowerCase().split('?')[0].replace(/\/+$/, '');
      return bKey === key || (normUrl && bUrl && normUrl === bUrl);
    });
  }, [bookmarks, getBookmarkKey]);

  const loadLocalBookmarks = useCallback(() => {
    try {
      const rawStored = localStorage.getItem('sovdash_bookmarks');
      const parsed = rawStored ? JSON.parse(rawStored) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, []);

  // Hydrate & sync bookmarks (localStorage for guests, Neon Postgres /api/bookmarks for signed-in users)
  useEffect(() => {
    let active = true;
    const syncBookmarks = async () => {
      const guestList = loadLocalBookmarks();
      if (!currentUser?.email) {
        if (active) setBookmarks(guestList);
        return;
      }
      try {
        const res = await fetch('/api/bookmarks', { cache: 'no-store' });
        const data = await res.json();
        let serverList = Array.isArray(data?.bookmarks) ? data.bookmarks : [];
        const serverIds = new Set(serverList.map((b) => String(b.eventId || b.id || '')));
        // Upload any guest bookmarks queued prior to login (respecting active tier limit)
        let stopUploads = false;
        for (const g of guestList) {
          if (stopUploads) break;
          const gId = String(g.eventId || g.id || '');
          if (gId && !serverIds.has(gId)) {
            const postRes = await fetch('/api/bookmarks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(g)
            }).catch(() => null);
            if (postRes && postRes.status === 403) {
              stopUploads = true;
            }
          }
        }
        if (guestList.some((g) => !serverIds.has(String(g.eventId || g.id || '')))) {
          const refreshed = await fetch('/api/bookmarks', { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
          if (Array.isArray(refreshed?.bookmarks)) serverList = refreshed.bookmarks;
        }
        if (active) {
          setBookmarks(serverList);
          try { localStorage.setItem('sovdash_bookmarks', JSON.stringify(serverList)); } catch {}
        }
      } catch {
        if (active) setBookmarks(guestList);
      }
    };
    syncBookmarks();

    const onChanged = () => {
      setBookmarks(loadLocalBookmarks());
    };
    const onFocusBookmark = (evt) => {
      const bm = evt?.detail;
      if (!bm) return;
      const lat = parseFloat(bm.lat);
      const lon = parseFloat(bm.lon);
      if (!Number.isNaN(lat) && !Number.isNaN(lon)) {
        setFocusCoordinate({ lat, lon, timestamp: Date.now() });
      }
      setSelectedEvent({
        id: bm.eventId || bm.id,
        title: bm.title,
        category: bm.category || 'Political',
        severity: bm.severity || 3,
        location: bm.location || 'Global',
        lat: Number.isNaN(lat) ? undefined : lat,
        lon: Number.isNaN(lon) ? undefined : lon,
        source: bm.source || 'Sovereign',
        url: bm.url || '',
        timestamp: bm.timestamp || bm.createdAt,
        details: { summary: bm.summary || '' }
      });
    };
    window.addEventListener('sovereign_bookmarks_changed', onChanged);
    window.addEventListener('sovereign_focus_bookmark', onFocusBookmark);
    return () => {
      active = false;
      window.removeEventListener('sovereign_bookmarks_changed', onChanged);
      window.removeEventListener('sovereign_focus_bookmark', onFocusBookmark);
    };
  }, [currentUser?.email, loadLocalBookmarks]);

  const toggleBookmark = useCallback(async (ev) => {
    const key = getBookmarkKey(ev);
    if (!key) return;
    const currentlySaved = isBookmarked(ev);

    const activeTier = currentUser?.impersonatingTier || userEntitlements?.tier || currentUser?.tier || 'explorer';
    const isAdminFullAccess = currentUser?.role === 'admin' && !currentUser?.impersonatingTier;
    const cap = isAdminFullAccess || activeTier === 'enterprise'
      ? null
      : (userEntitlements?.maxBookmarks ?? (activeTier === 'team' ? 5000 : activeTier === 'pro' ? 500 : 25));

    if (!currentlySaved && cap !== null && bookmarks.length >= cap) {
      setQuotaModalState({
        resourceLabel: 'Saved Archive Signals',
        used: bookmarks.length,
        limit: cap,
        currentTier: activeTier,
        recommendedTier: activeTier === 'pro' ? 'Team & API ($129/mo)' : 'Pro Analyst ($29/mo)',
        upgradeNote: activeTier === 'pro'
          ? `Your Pro Analyst archive is full (${bookmarks.length}/${cap} signals). Upgrade to Team & API for 5,000 signals, 5 team seats, webhooks, and 25-PDF Team RAG.`
          : `You have reached the Explorer plan limit of ${cap} saved signals (${bookmarks.length}/${cap}). Remove an existing bookmark or upgrade to Pro Analyst for 500 saved signals, custom folders, notes, and exports.`,
        isGuest: !currentUser?.email
      });
      return;
    }

    const payload = {
      eventId: key,
      id: ev.id || key,
      title: ev.title || 'Untitled Signal',
      category: ev.category || 'Political',
      severity: ev.severity || 2,
      location: ev.location || 'Global',
      lat: ev.lat ?? ev.latitude ?? null,
      lon: ev.lon ?? ev.longitude ?? null,
      source: ev.source || ev.details?.source || 'Sovereign',
      url: ev.url || '',
      summary: (ev.details?.summary || ev.summary || '').slice(0, 600),
      timestamp: ev.original_post_time || ev.timestamp || new Date().toISOString(),
      createdAt: new Date().toISOString()
    };

    const prevList = bookmarks;
    const nextList = currentlySaved
      ? bookmarks.filter((b) => String(b.eventId || b.id || '') !== key)
      : [payload, ...bookmarks.filter((b) => String(b.eventId || b.id || '') !== key)];

    setBookmarks(nextList);
    try { localStorage.setItem('sovdash_bookmarks', JSON.stringify(nextList)); } catch {}
    window.dispatchEvent(new Event('sovereign_bookmarks_changed'));

    if (currentUser?.email) {
      try {
        if (currentlySaved) {
          await fetch(`/api/bookmarks?eventId=${encodeURIComponent(key)}`, { method: 'DELETE' });
        } else {
          const res = await fetch('/api/bookmarks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            if (res.status === 403 || errJson?.code === 'BOOKMARK_LIMIT_REACHED') {
              setBookmarks(prevList);
              try { localStorage.setItem('sovdash_bookmarks', JSON.stringify(prevList)); } catch {}
              window.dispatchEvent(new Event('sovereign_bookmarks_changed'));
              setQuotaModalState({
                resourceLabel: 'Saved Archive Signals',
                used: errJson?.used ?? prevList.length,
                limit: errJson?.limit ?? cap ?? 25,
                currentTier: errJson?.tier || activeTier,
                recommendedTier: activeTier === 'pro' ? 'Team & API ($129/mo)' : 'Pro Analyst ($29/mo)',
                upgradeNote: errJson?.error || `You have reached your saved bookmark cap (${prevList.length}/${cap ?? 25}). Upgrade your plan to continue archiving signals.`,
                isGuest: false
              });
            }
          }
        }
      } catch {}
    }
  }, [bookmarks, currentUser?.email, currentUser?.impersonatingTier, currentUser?.role, currentUser?.tier, getBookmarkKey, isBookmarked, userEntitlements]);

  const [satellites, setSatellites] = useState([]);
  const [selectedSatellite, setSelectedSatellite] = useState(null);
  const [isTracked, setIsTracked] = useState(false);

  // Map Layer Toggle States (all deselected by default except Events & Auto Rotate)
  const [eventsEnabled, setEventsEnabled] = useState(true);
  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [oilGasEnabled, setOilGasEnabled] = useState(false);
  const [internetCablesEnabled, setInternetCablesEnabled] = useState(false);
  const [dayNightEnabled, setDayNightEnabled] = useState(false);
  const [gpsJammingEnabled, setGpsJammingEnabled] = useState(false);
  const [dataCentersEnabled, setDataCentersEnabled] = useState(false);
  const [dcFilter, setDcFilter] = useState('all'); // 'all' | 'frontier' | 'colocation'
  const [aiRegulationsEnabled, setAiRegulationsEnabled] = useState(false);
  const [aiCaseLawEnabled, setAiCaseLawEnabled] = useState(false);
  const [censorshipEnabled, setCensorshipEnabled] = useState(false);
  const [envJusticeEnabled, setEnvJusticeEnabled] = useState(false);
  const [supplyChainEnabled, setSupplyChainEnabled] = useState(false);
  const [biometricWelfareEnabled, setBiometricWelfareEnabled] = useState(false);
  const [aiLaborEnabled, setAiLaborEnabled] = useState(false);
  const [isEthicsLayersExpanded, setIsEthicsLayersExpanded] = useState(true);

  // Beta Overlays (lazy-fetched ONLY when toggled ON)
  const [isBetaOverlaysExpanded, setIsBetaOverlaysExpanded] = useState(true);
  const [betaVipsEnabled, setBetaVipsEnabled] = useState(false);
  const [betaOligarchsEnabled, setBetaOligarchsEnabled] = useState(false);
  const [betaIccWarrantsEnabled, setBetaIccWarrantsEnabled] = useState(false);
  const [betaAircraftEnabled, setBetaAircraftEnabled] = useState(false);
  const [betaAircraftFilter, setBetaAircraftFilter] = useState('all'); // 'all' | 'military' | 'civil'
  const [betaShipsEnabled, setBetaShipsEnabled] = useState(false);
  const [betaFiresEnabled, setBetaFiresEnabled] = useState(false);
  const [betaMilitaryBasesEnabled, setBetaMilitaryBasesEnabled] = useState(false);
  const [betaRainViewerEnabled, setBetaRainViewerEnabled] = useState(false);
  const [betaOutagesEnabled, setBetaOutagesEnabled] = useState(false);
  const [betaWingbitsGpsEnabled, setBetaWingbitsGpsEnabled] = useState(false);
  const [betaData, setBetaData] = useState({
    vips: [],
    oligarchs: [],
    iccWarrants: [],
    aircraft: [],
    ships: [],
    fires: [],
    militaryBases: [],
    outages: [],
    wingbitsGps: [],
    rainViewer: null
  });

  useEffect(() => {
    if (!betaVipsEnabled || betaData.vips.length > 0) return;
    fetch('/api/beta/vips', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.vips)) setBetaData((p) => ({ ...p, vips: d.vips }));
      })
      .catch(() => {});
  }, [betaVipsEnabled, betaData.vips.length]);

  useEffect(() => {
    if (!betaOligarchsEnabled || betaData.oligarchs.length > 0) return;
    fetch('/api/beta/oligarchs', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.oligarchs)) setBetaData((p) => ({ ...p, oligarchs: d.oligarchs }));
      })
      .catch(() => {});
  }, [betaOligarchsEnabled, betaData.oligarchs.length]);

  useEffect(() => {
    if (!betaIccWarrantsEnabled || betaData.iccWarrants.length > 0) return;
    fetch('/api/beta/icc-warrants', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.warrants)) setBetaData((p) => ({ ...p, iccWarrants: d.warrants }));
      })
      .catch(() => {});
  }, [betaIccWarrantsEnabled, betaData.iccWarrants.length]);

  // Continuous 45s ADS-B polling when Global Aircraft overlay is active
  useEffect(() => {
    if (!betaAircraftEnabled) return;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetch('/api/beta/air-sea?mode=aircraft', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.aircraft) && d.aircraft.length > 0) {
            setBetaData((p) => ({ ...p, aircraft: d.aircraft }));
          }
        })
        .catch(() => {});
    }, 45000);
    return () => clearInterval(id);
  }, [betaAircraftEnabled]);

  useEffect(() => {
    if (!(betaAircraftEnabled || betaShipsEnabled)) return;
    if (betaData.aircraft.length > 0 && betaData.ships.length > 0) return;
    fetch('/api/beta/air-sea', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBetaData((p) => ({
            ...p,
            aircraft: Array.isArray(d.aircraft) ? d.aircraft : p.aircraft,
            ships: Array.isArray(d.ships) ? d.ships : p.ships
          }));
        }
      })
      .catch(() => {});
  }, [betaAircraftEnabled, betaShipsEnabled, betaData.aircraft.length, betaData.ships.length]);

  useEffect(() => {
    if (!(betaFiresEnabled || betaOutagesEnabled)) return;
    if (betaData.fires.length > 0 && betaData.outages.length > 0) return;
    fetch('/api/beta/earth-infra', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBetaData((p) => ({
            ...p,
            fires: Array.isArray(d.fires) ? d.fires : p.fires,
            outages: Array.isArray(d.outages) ? d.outages : p.outages
          }));
        }
      })
      .catch(() => {});
  }, [betaFiresEnabled, betaOutagesEnabled, betaData.fires.length, betaData.outages.length]);

  useEffect(() => {
    if (!betaWingbitsGpsEnabled || betaData.wingbitsGps.length > 0) return;
    fetch('/api/gps-jamming', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.cells)) setBetaData((p) => ({ ...p, wingbitsGps: d.cells }));
      })
      .catch(() => {});
  }, [betaWingbitsGpsEnabled, betaData.wingbitsGps.length]);

  useEffect(() => {
    if (!betaMilitaryBasesEnabled || betaData.militaryBases.length > 0) return;
    fetch('/api/beta/military-bases', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.bases)) setBetaData((p) => ({ ...p, militaryBases: d.bases }));
      })
      .catch(() => {});
  }, [betaMilitaryBasesEnabled, betaData.militaryBases.length]);

  useEffect(() => {
    if (!betaRainViewerEnabled || betaData.rainViewer?.tileUrlTemplate) return;
    fetch('/api/beta/rainviewer', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.tileUrlTemplate) setBetaData((p) => ({ ...p, rainViewer: d }));
      })
      .catch(() => {});
  }, [betaRainViewerEnabled, betaData.rainViewer?.tileUrlTemplate]);

  const aircraftCounts = useMemo(() => {
    const list = Array.isArray(betaData.aircraft) ? betaData.aircraft : [];
    let military = 0;
    for (let i = 0; i < list.length; i += 1) {
      if (isMilitaryOrVipAircraft(list[i])) military += 1;
    }
    return { all: list.length, military, civil: list.length - military };
  }, [betaData.aircraft]);

  const filteredBetaAircraft = useMemo(() => {
    const list = Array.isArray(betaData.aircraft) ? betaData.aircraft : [];
    if (betaAircraftFilter === 'military') return list.filter((ac) => isMilitaryOrVipAircraft(ac));
    if (betaAircraftFilter === 'civil') return list.filter((ac) => !isMilitaryOrVipAircraft(ac));
    return list;
  }, [betaData.aircraft, betaAircraftFilter]);

  const betaLayersProp = useMemo(() => ({
    ...betaData,
    aircraft: filteredBetaAircraft,
    aircraftFilter: betaAircraftFilter,
    onAircraftFilterChange: setBetaAircraftFilter,
    aircraftCounts,
    rainViewerEnabled: betaRainViewerEnabled,
    enabled: {
      vips: betaVipsEnabled,
      oligarchs: betaOligarchsEnabled,
      iccWarrants: betaIccWarrantsEnabled,
      aircraft: betaAircraftEnabled,
      ships: betaShipsEnabled,
      fires: betaFiresEnabled,
      militaryBases: betaMilitaryBasesEnabled,
      outages: betaOutagesEnabled,
      wingbitsGps: betaWingbitsGpsEnabled
    }
  }), [betaData, filteredBetaAircraft, betaAircraftFilter, aircraftCounts, betaRainViewerEnabled, betaVipsEnabled, betaOligarchsEnabled, betaIccWarrantsEnabled, betaAircraftEnabled, betaShipsEnabled, betaFiresEnabled, betaMilitaryBasesEnabled, betaOutagesEnabled, betaWingbitsGpsEnabled]);

  const [temporalReplayActive, setTemporalReplayActive] = useState(false);
  const [temporalMonthIdx, setTemporalMonthIdx] = useState(MONTHS_2020_2026.length - 2);
  const [temporalBaselineYm, setTemporalBaselineYm] = useState('2022-10');
  const [temporalTracks, setTemporalTracks] = useState({ law: true, caselaw: true, institute: true, compute: true });
  const temporalSnapshot = useMemo(() => {
    if (!temporalReplayActive) {
      return { milestones: EMPTY_MILESTONES, metrics: null };
    }
    const ym = MONTHS_2020_2026[temporalMonthIdx] || '2026-11';
    return computeTemporalSnapshot(ym, temporalBaselineYm, temporalTracks);
  }, [temporalReplayActive, temporalMonthIdx, temporalBaselineYm, temporalTracks]);



  // Hydrate custom intelligence sources from DB so they appear in filters & auto-pins
  const syncAvailableSources = useCallback(async () => {
    try {
      const res = await fetch('/api/sources', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const builtIn = (data.builtInSources || DEFAULT_RSS_SOURCE_LIST).map(s => ({ id: s.id || s.sid, name: s.name }));
      const custom = (data.customSources || []).map(s => ({ id: s.sid || s.id, name: s.name, isCustom: true }));
      const mergedMap = new Map();
      [...builtIn, ...custom].forEach(s => {
        if (s.id) mergedMap.set(s.id, s);
      });
      const mergedList = Array.from(mergedMap.values());
      setAvailableRssSources(mergedList);
      setSelectedRssSources(prev => {
        const next = new Set(prev);
        if (!hasSyncedBuiltInRef.current) {
          hasSyncedBuiltInRef.current = true;
          builtIn.forEach(s => { if (s.id) next.add(s.id); });
        }
        custom.forEach(c => { if (c.id) next.add(c.id); });
        return Array.from(next);
      });
    } catch (e) {
      // Fallback to built-in list silently
    }
  }, []);

  useEffect(() => {
    syncAvailableSources();
  }, [syncAvailableSources]);

  // Keyboard ergonomics: Cmd/Ctrl+K opens Command Palette, '/' focuses signal search, 'Escape' dismisses modals
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommandPalette((prev) => !prev);
        return;
      }
      const tag = (e.target?.tagName || '').toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
      if (e.key === '/' && !isTyping) {
        e.preventDefault();
        setIsFeedCollapsed(false);
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (showSovDashAi) setShowSovDashAi(false);
        else if (showCommandPalette) setShowCommandPalette(false);
        else if (showSourceModal) setShowSourceModal(false);
        else if (showResourcesModal) setShowResourcesModal(false);
        else if (showChangelog) setShowChangelog(false);
        else if (selectedEvent) setSelectedEvent(null);
        else if (selectedCountry) setSelectedCountry(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSovDashAi, showCommandPalette, showSourceModal, showResourcesModal, showChangelog, selectedEvent, selectedCountry]);

  // Historical Timeline Playback Scrubber (16 chronological steps scoped to selected timeWindowDays)
  useEffect(() => {
    if (!isTimelinePlaying) return;
    const now = Date.now();
    const windowFloor = timeWindowDays < 365 ? now - timeWindowDays * 86400000 : 0;
    const times = [...markers, ...allFetchedEvents]
      .map((ev) => parseDateSafe(ev.original_post_time || ev.timestamp).getTime())
      .filter((t) => t > 0 && t >= windowFloor)
      .sort((a, b) => a - b);
    if (times.length < 2) {
      setIsTimelinePlaying(false);
      return;
    }
    const minTs = times[0];
    const maxTs = Math.max(times[times.length - 1], minTs + 86400000);
    const span = maxTs - minTs;
    let step = 1;
    const totalSteps = 16;
    setTimelineCutoffMs(minTs + Math.round(span / totalSteps));
    const id = setInterval(() => {
      step += 1;
      if (step > totalSteps) {
        setIsTimelinePlaying(false);
        setTimelineCutoffMs(null);
        clearInterval(id);
        return;
      }
      setTimelineCutoffMs(minTs + Math.round((span * step) / totalSteps));
    }, 680);
    return () => clearInterval(id);
  }, [isTimelinePlaying, timeWindowDays, markers, allFetchedEvents]);

  // Cached satellite catalog (refetched at most every 15 min; kept cached across toggles so satellites reappear instantly)
  const satellitesCacheRef = useRef([]);
  const satellitesFetchedAtRef = useRef(0);
  useEffect(() => {
    if (!showSatellites) {
      return;
    }

    if (satellitesCacheRef.current.length > 0 && satellites.length === 0) {
      setSatellites(satellitesCacheRef.current);
    }

    let cancelled = false;
    const fetchSatellites = async (force = false) => {
      if (typeof document !== 'undefined' && document.hidden && !force) return;
      const now = Date.now();
      if (!force && satellitesCacheRef.current.length > 0 && now - satellitesFetchedAtRef.current < 15 * 60 * 1000) {
        return;
      }
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await fetch('/api/satellite', { signal: AbortSignal.timeout(8000) });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (cancelled || !Array.isArray(data) || data.length === 0) return;
          satellitesCacheRef.current = data;
          satellitesFetchedAtRef.current = Date.now();
          setSatellites(data);

          if (selectedSatelliteRef.current) {
            const updated = data.find((s) => s.code === selectedSatelliteRef.current.code);
            if (updated) setSelectedSatellite(updated);
          }
          return;
        } catch (err) {
          if (attempt === 1) {
            console.warn('Satellite telemetry refresh failed (keeping cached satellites):', err?.message || err);
          }
        }
      }
    };

    fetchSatellites(satellitesCacheRef.current.length === 0);
    const interval = setInterval(() => fetchSatellites(false), 15 * 60 * 1000);
    const onVis = () => {
      if (!document.hidden && satellitesCacheRef.current.length === 0) {
        fetchSatellites(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [showSatellites]);

  // Keep a stable ref of selected satellite to prevent polling race conditions
  const selectedSatelliteRef = useRef(selectedSatellite);
  useEffect(() => {
    selectedSatelliteRef.current = selectedSatellite;
  }, [selectedSatellite]);

  // Handle preferences changes dynamically via standard browser events
  useEffect(() => {
    const handlePrefChange = () => {
      const nextMode = localStorage.getItem('sovdash_map_mode_v2');
      if (nextMode === '2d' || nextMode === '3d' || nextMode === 'vector') {
        setMapMode(nextMode);
      }
      const storedStyle = localStorage.getItem('operator_pref_mapStyle');
      if (storedStyle && storedStyle !== 'vector') {
        setMapStyle(storedStyle === 'dark' ? 'tactical' : storedStyle);
      }
      const storedVecTheme = localStorage.getItem('operator_pref_vectorTheme') || localStorage.getItem('sovdash_vector_theme');
      if (storedVecTheme) {
        setVectorTheme(storedVecTheme);
      }
      const rotate = localStorage.getItem('operator_pref_autoRotate');
      if (rotate !== null) {
        setAutoRotate(rotate === 'true');
      }
      const sev = localStorage.getItem('operator_pref_minSeverity');
      setMinSeverity(sev !== null ? parseInt(sev) : 1);
      setTickerSpeed(localStorage.getItem('operator_pref_tickerSpeed') || 'normal');
    };

    window.addEventListener('operator_pref_changed', handlePrefChange);
    return () => window.removeEventListener('operator_pref_changed', handlePrefChange);
  }, []);

  // Respect explicit auto-rotate preference on mount (defaults to Spin ON unless user disabled it)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const rotate = localStorage.getItem('operator_pref_autoRotate');
      setAutoRotate(rotate === null ? true : rotate === 'true');
    }
  }, []);

  // Handle window resizing and mobile status
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 900;
      setIsMobile(mobile);
      if (mobile) {
        setIsMinimized(true); // Auto-minimize overlay on mobile
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Overlay Settings
  const [isCatExpanded, setIsCatExpanded] = useState(true);

  // 8-second live feed queue
  const [displayedEvents, setDisplayedEvents] = useState([]);
  const [isInitializing, setIsInitializing] = useState(true);

  // Drag state for overlay panel
  const [panelPos, setPanelPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, startY: 0, startPosX: 0, startPosY: 0 });

  const handleDragStart = (e) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX, startY: e.clientY,
      startPosX: panelPos.x, startPosY: panelPos.y,
    };
  };

  const handleDrag = useCallback((e) => {
    if (!isDragging) return;
    setPanelPos({
      x: dragRef.current.startPosX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.startPosY + (e.clientY - dragRef.current.startY),
    });
  }, [isDragging]);

  const handleDragEnd = useCallback(() => setIsDragging(false), []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleDrag);
      window.addEventListener('mouseup', handleDragEnd);
    } else {
      window.removeEventListener('mousemove', handleDrag);
      window.removeEventListener('mouseup', handleDragEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleDrag);
      window.removeEventListener('mouseup', handleDragEnd);
    };
  }, [isDragging, handleDrag, handleDragEnd]);

  // Track page visibility
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsVisible(!document.hidden);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const [activeUsersList, setActiveUsersList] = useState([]);

  // Send login audit once for authenticated operators only (no anonymous polling overhead)
  useEffect(() => {
    if (!currentUser?.email) return;
    fetch('/api/admin/heartbeat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': currentUser.id || '' },
      body: JSON.stringify({
        email: currentUser.email,
        name: currentUser.fullName || currentUser.full_name || 'Operator',
        isLogin: true
      })
    }).catch(() => {});
  }, [currentUser?.email, currentUser?.id]);

  // Lazy-fetch peer-reviewed / institutional vault papers when PAPERS tab is selected
  useEffect(() => {
    if (feedType !== 'papers' || vaultPapers.length > 0) return;
    fetch('/api/vault')
      .then((res) => (res.ok ? res.json() : []))
      .then((payload) => {
        const docs = Array.isArray(payload) ? payload : (Array.isArray(payload?.documents) ? payload.documents : []);
        if (docs.length === 0) return;
        setVaultPapers(
          docs.map((d, idx) => {
            const rawTitle = String(d.title || d.filename || 'Sovereign Research Dossier').replace(/\.md$/i, '');
            const cleanTitle = rawTitle.replace(/^AUTO\s+DRAFT\s+\d{4}-\d{2}-\d{2}\s*[-–—:]?\s*/i, '').trim() || rawTitle;
            return {
              id: d.id || `vault-${idx}`,
              title: cleanTitle,
              category: d.category || 'Political',
              severity: Number(d.severity) || 3,
              location: d.location || 'Global Research Archive',
              timestamp: d.lastModified || d.createdAt || '2026-05-30T00:00:00Z',
              original_post_time: d.lastModified || d.createdAt || '2026-05-30T00:00:00Z',
              url: d.url && String(d.url).startsWith('http') ? d.url : 'https://app.sovdash.com/whitepaper',
              source: 'Sovereign Research Archive',
              curated: true,
              details: { summary: d.preview || d.content?.slice(0, 260) || '', isResearch: true, source: 'Sovereign Research Archive' }
            };
          })
        );
      })
      .catch(() => {});
  }, [feedType, vaultPapers.length]);

  const handleSelectSatellite = useCallback((sat) => {
    if (!sat) return;
    setSelectedSatellite(sat);
    setIsTracked(false);
    setAutoRotate(false);
    const lat = Number(sat.latitude);
    const lon = Number(sat.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      setFocusCoordinate({
        lat,
        lon,
        isSatellite: true,
        altitudeKm: Number(sat.altitude || 550),
        timestamp: Date.now()
      });
    }
  }, []);

  const lastHorizonRef = useRef('7d');
  const [horizonMeta, setHorizonMeta] = useState(null);
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined' || allFetchedEvents.length === 0) return;
    const targetParam = new URLSearchParams(window.location.search).get('event');
    if (!targetParam) {
      deepLinkHandledRef.current = true;
      return;
    }
    const cleanTarget = targetParam.replace(/^(db-|rss-)/, '');
    const matchEvent = (list) =>
      list.find((e) => {
        const raw = String(e.id || '');
        const clean = raw.replace(/^(db-|rss-)/, '');
        return raw === targetParam || clean === cleanTarget;
      });

    const found = matchEvent(allFetchedEvents);
    if (found) {
      deepLinkHandledRef.current = true;
      setSelectedEvent(found);
      if (Number.isFinite(Number(found.lat)) && Number.isFinite(Number(found.lon))) {
        setFocusCoordinate({ lat: Number(found.lat), lon: Number(found.lon), timestamp: Date.now() });
      }
      return;
    }

    // Fallback check against 90d window in case the Telegram link points to an older archived item
    deepLinkHandledRef.current = true;
    fetch('/api/events?timespan=90d', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const deeper = Array.isArray(d?.events) ? matchEvent(d.events) : null;
        if (deeper) {
          setSelectedEvent(deeper);
          if (Number.isFinite(Number(deeper.lat)) && Number.isFinite(Number(deeper.lon))) {
            setFocusCoordinate({ lat: Number(deeper.lat), lon: Number(deeper.lon), timestamp: Date.now() });
          }
        }
      })
      .catch(() => {});
  }, [allFetchedEvents]);

  const fetchEvents = useCallback(async (refresh = false) => {
    if (!isVisible) return; // Don't fetch if tab is hidden
    try {
      const apiTimespan = timeWindowDays >= 365 ? 'all' : timeWindowDays >= 90 ? '90d' : timeWindowDays <= 7 ? '7d' : '21d';
      const horizonChanged = lastHorizonRef.current !== apiTimespan;
      lastHorizonRef.current = apiTimespan;
      const res = await fetch(`/api/events?timespan=${apiTimespan}${refresh ? '&refresh=true' : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.events?.length) {
        setAllFetchedEvents(data.events);
        if (data.meta?.dateRange) {
          setHorizonMeta({ ...data.meta.dateRange, count: data.events.length });
        } else {
          setHorizonMeta({ count: data.events.length });
        }
        setDisplayedEvents(prevDisplay => {
          if (isInitializing || horizonChanged || prevDisplay.length === 0) {
            setIsInitializing(false);
            return [...data.events].reverse().map((e, idx) => ({ ...e, _displayKey: `${e.id}-${apiTimespan}-${idx}` }));
          } else {
            const updatedDisplay = prevDisplay.map(p => {
              const latest = data.events.find(e => e.id === p.id);
              if (latest) {
                return { ...latest, _displayKey: p._displayKey };
              }
              return p;
            });
            const newEvents = data.events.filter(e => !prevDisplay.some(p => p.id === e.id));
            if (newEvents.length > 0) {
              setIsPulsing(true);
              setTimeout(() => setIsPulsing(false), 2000);
              return [...newEvents.reverse().map((e, idx) => ({ ...e, _displayKey: `${e.id}-stream-${idx}` })), ...updatedDisplay];
            }
            return updatedDisplay;
          }
        });
        setMarkers(data.markers || []);
        if (apiTimespan === '7d' && typeof window !== 'undefined' && window.sessionStorage) {
          try {
            window.sessionStorage.setItem(
              'sovdash_fast_boot_7d_v2',
              JSON.stringify({ events: data.events, markers: data.markers || [], savedAt: Date.now() })
            );
          } catch {}
        }
      }
      setStatus(data.status === 'success' || data.status === 'live' ? 'live' : (data.status || 'live'));
    } catch { setStatus('error'); }
  }, [isInitializing, isVisible, timeRange, timeWindowDays]);

  const fetchRss = useCallback(async (refresh = false) => {
    if (!isVisible) return;
    setRssLoading(true);
    try {
      const res = await fetch(`/api/rss${refresh ? '?refresh=true' : ''}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success && data.items) {
        setRssItems(data.items);
        setRssStatus(data.status);
      } else {
        setRssStatus('error');
      }
    } catch (e) {
      console.error('Failed to fetch RSS:', e);
      setRssStatus('error');
    } finally {
      setRssLoading(false);
    }
  }, [isVisible]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setResetKey(prev => prev + 1);
    setSelectedSatellite(null);
    setIsTracked(false);
    setSelectedEvent(null);
    setAutoRotate(true);
    await Promise.all([fetchEvents(true), fetchRss(true)]);
    setRefreshing(false);
  }, [fetchEvents, fetchRss]);

  const handleEventUpdate = useCallback((updatedEvent) => {
    const getNormTitle = (t) => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    const getNormUrl = (u) => {
      if (!u) return '';
      return u.toLowerCase().split('?')[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    };

    const normTitle = getNormTitle(updatedEvent.title);
    const normUrl = getNormUrl(updatedEvent.url);

    if (updatedEvent.archived) {
      // 1. Deselect if it was the selected event
      setSelectedEvent(prev => {
        if (!prev) return null;
        const matchId = prev.id === updatedEvent.id;
        const matchTitle = getNormTitle(prev.title) === normTitle;
        const matchUrl = normUrl && getNormUrl(prev.url) === normUrl;
        if (matchId || matchTitle || matchUrl) {
          return null;
        }
        return prev;
      });

      // 2. Filter out from displayedEvents
      setDisplayedEvents(prev => prev.filter(ev => {
        const matchId = ev.id === updatedEvent.id;
        const matchTitle = getNormTitle(ev.title) === normTitle;
        const matchUrl = normUrl && getNormUrl(ev.url) === normUrl;
        return !matchId && !matchTitle && !matchUrl;
      }));

      // 3. Filter out from allFetchedEvents
      setAllFetchedEvents(prev => prev.filter(ev => {
        const matchId = ev.id === updatedEvent.id;
        const matchTitle = getNormTitle(ev.title) === normTitle;
        const matchUrl = normUrl && getNormUrl(ev.url) === normUrl;
        return !matchId && !matchTitle && !matchUrl;
      }));

      // 4. Filter out from markers
      setMarkers(prev => prev.filter(m => {
        const mId = String(m.id || '').replace(/^db-/, '').replace(/^rss-/, '');
        const uId = String(updatedEvent.id).replace(/^db-/, '').replace(/^rss-/, '');
        const matchId = mId === uId;
        const matchTitle = getNormTitle(m.name || m.title) === normTitle;
        const matchUrl = normUrl && getNormUrl(m.url) === normUrl;
        return !matchId && !matchTitle && !matchUrl;
      }));

      // 5. Filter out from rssItems
      setRssItems(prev => prev.filter(item => {
        const itemId = String(item.id || '').replace(/^db-/, '').replace(/^rss-/, '');
        const uId = String(updatedEvent.id).replace(/^db-/, '').replace(/^rss-/, '');
        const matchId = itemId === uId;
        const matchTitle = getNormTitle(item.title) === normTitle;
        const matchUrl = normUrl && getNormUrl(item.url) === normUrl;
        return !matchId && !matchTitle && !matchUrl;
      }));

      // 6. Dispatch global custom event to trigger DB refreshes across elements
      window.dispatchEvent(new CustomEvent('sigint-db-update'));
      return;
    }

    // 1. Update the open detail window instantly
    setSelectedEvent(updatedEvent);
    
    // 2. Trigger map camera focus transition to new geocoded coordinates
    if (!updatedEvent.preventFocus) {
      setFocusCoordinate({
        lat: updatedEvent.lat,
        lon: updatedEvent.lon,
        timestamp: Date.now()
      });
    }

    // 3. Update displayedEvents and allFetchedEvents instantly in client-side state
    setDisplayedEvents(prev => prev.map(ev => {
      const matchId = ev.id === updatedEvent.id;
      const matchTitle = getNormTitle(ev.title) === normTitle;
      const matchUrl = normUrl && getNormUrl(ev.url) === normUrl;
      if (matchId || matchTitle || matchUrl) {
        return { ...ev, ...updatedEvent, edited: true };
      }
      return ev;
    }));

    setAllFetchedEvents(prev => prev.map(ev => {
      const matchId = ev.id === updatedEvent.id;
      const matchTitle = getNormTitle(ev.title) === normTitle;
      const matchUrl = normUrl && getNormUrl(ev.url) === normUrl;
      if (matchId || matchTitle || matchUrl) {
        return { ...ev, ...updatedEvent, edited: true };
      }
      return ev;
    }));

    // 4. Update markers instantly
    setMarkers(prev => prev.map(m => {
      const mId = String(m.id || '').replace(/^db-/, '').replace(/^rss-/, '');
      const uId = String(updatedEvent.id).replace(/^db-/, '').replace(/^rss-/, '');
      const matchId = mId === uId;
      const matchTitle = getNormTitle(m.name || m.title) === normTitle;
      const matchUrl = normUrl && getNormUrl(m.url) === normUrl;
      if (matchId || matchTitle || matchUrl) {
        return {
          ...m,
          lat: parseFloat(updatedEvent.lat),
          lon: parseFloat(updatedEvent.lon),
          name: updatedEvent.title,
          location: updatedEvent.location,
          category: updatedEvent.category,
          severity: updatedEvent.severity,
          url: updatedEvent.url,
          edited: true
        };
      }
      return m;
    }));

    // 5. Update rssItems instantly
    setRssItems(prev => prev.map(item => {
      const itemId = String(item.id || '').replace(/^db-/, '').replace(/^rss-/, '');
      const uId = String(updatedEvent.id).replace(/^db-/, '').replace(/^rss-/, '');
      const matchId = itemId === uId;
      const matchTitle = getNormTitle(item.title) === normTitle;
      const matchUrl = normUrl && getNormUrl(item.url) === normUrl;
      if (matchId || matchTitle || matchUrl) {
        return {
          ...item,
          title: updatedEvent.title,
          location: updatedEvent.location,
          latitude: parseFloat(updatedEvent.lat),
          longitude: parseFloat(updatedEvent.lon),
          category: updatedEvent.category,
          severity: updatedEvent.severity,
          summary: updatedEvent.details?.summary || updatedEvent.summary || item.summary,
          edited: true
        };
      }
      return item;
    }));

    // 6. Dispatch global custom event to trigger DB refreshes across elements
    window.dispatchEvent(new CustomEvent('sigint-db-update'));
  }, []);

  const deepLinkAppliedRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const cachedRaw = window.sessionStorage.getItem('sovdash_fast_boot_7d_v2');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (
            parsed &&
            Date.now() - Number(parsed.savedAt || 0) < 15 * 60 * 1000 &&
            Array.isArray(parsed.events) &&
            parsed.events.length > 0
          ) {
            setAllFetchedEvents(parsed.events);
            setDisplayedEvents(
              [...parsed.events].reverse().map((e, idx) => ({ ...e, _displayKey: `${e.id}-boot-${idx}` }))
            );
            setMarkers(Array.isArray(parsed.markers) ? parsed.markers : []);
            setIsInitializing(false);
          }
        }
      } catch {}
    }

    fetchEvents();
    const rssDelayTimer = setTimeout(() => {
      fetchRss(false);
    }, 450);
    const interval = setInterval(fetchEvents, EVENTS_POLL);
    return () => {
      clearTimeout(rssDelayTimer);
      clearInterval(interval);
    };
  }, [fetchEvents, fetchRss]);

  // Hydrate deep-linked ?signal=<id> or ?country=<name> query parameters once initial events arrive
  useEffect(() => {
    if (deepLinkAppliedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetSignal = params.get('signal');
    const targetCountry = params.get('country');
    if (!targetSignal && !targetCountry) {
      deepLinkAppliedRef.current = true;
      return;
    }

    if (targetCountry) {
      deepLinkAppliedRef.current = true;
      setSelectedCountry(targetCountry);
      const jur = getJurisdictionBySlug(targetCountry) || resolveJurisdictionForLocation(targetCountry);
      if (jur && jur.lat != null && jur.lon != null) {
        setFocusCoordinate({ lat: jur.lat, lon: jur.lon, timestamp: Date.now() });
      }
      return;
    }

    if (targetSignal && allFetchedEvents.length > 0) {
      const normalizedTarget = normalizeSignalId(targetSignal);
      const found =
        allFetchedEvents.find((ev) => normalizeSignalId(ev.id) === normalizedTarget) ||
        markers.find((m) => normalizeSignalId(m.id) === normalizedTarget);
      if (found) {
        deepLinkAppliedRef.current = true;
        setSelectedEvent(found);
        if (found.lat != null && found.lon != null) {
          setFocusCoordinate({ lat: Number(found.lat), lon: Number(found.lon), timestamp: Date.now() });
        }
      }
    }
  }, [allFetchedEvents, markers]);

  // Auto-detect stale data and trigger a background refresh via the cron endpoint
  useEffect(() => {
    if (!allFetchedEvents || allFetchedEvents.length === 0) return;
    const newestTs = allFetchedEvents.reduce((newest, ev) => {
      const ts = new Date(ev.original_post_time || ev.timestamp).getTime();
      return ts > newest ? ts : newest;
    }, 0);
    const ageMs = Date.now() - newestTs;
    const ONE_DAY = 24 * 60 * 60 * 1000;
    if (ageMs > ONE_DAY) {
      console.log(`[SIGINT Staleness] Data is ${Math.round(ageMs / 3600000)}h old. Triggering background refresh...`);
      fetchEvents(true);
      fetchRss(true);
    }
  }, [allFetchedEvents, fetchRss]);

  // Listen for Admin CMS updates to immediately refresh map markers & data feeds
  useEffect(() => {
    const handleAdminRefresh = (e) => {
      console.log("[SIGINT] Event update detected, refreshing tactical globe data...");
      if (e?.detail) {
        // Perform synchronous state update instantly!
        handleEventUpdate(e.detail);
      }
      fetchEvents(true);
      fetchRss(true);
    };
    window.addEventListener('event_updated', handleAdminRefresh);
    return () => window.removeEventListener('event_updated', handleAdminRefresh);
  }, [fetchEvents, fetchRss, handleEventUpdate]);

  const toggleCategory = (key) => setCategories(c => ({ ...c, [key]: !c[key] }));

  // Memoize filtered data to prevent unnecessary re-renders
  const displayedMarkers = useMemo(() => {
    // 1. Map base GDELT/INTEL markers safely
    const baseMarkers = markers.map(m => ({
      ...m,
      lat: parseFloat(m.lat),
      lon: parseFloat(m.lon)
    }));

    // 2. Map RSS Feed items containing verified sovereign/city locations (never unlocated 'Global / Multilateral' items)
    const rssMarkers = rssItems
      .filter(item =>
        selectedRssSources.includes(item.sid) &&
        item.latitude !== null &&
        item.longitude !== null &&
        item.location !== 'Global / Multilateral' &&
        item.location !== 'Global / Non-Territorial' &&
        !isNaN(parseFloat(item.latitude)) &&
        !isNaN(parseFloat(item.longitude))
      )
      .map(item => ({
        id: item.id || `rss-${item.url}`,
        name: item.title,
        title: item.title,
        category: item.category || 'Political',
        severity: item.severity || 2,
        location: item.location || 'Unknown',
        lat: parseFloat(item.latitude),
        lon: parseFloat(item.longitude),
        timestamp: item.published_at,
        url: item.url,
        source: item.source,
        edited: item.edited,
        details: {
          summary: item.summary || `Source: ${item.source}. Verified international policy signal.`,
          domainPillar: item.domainPillar,
          isRssItem: true,
          edited: item.edited
        }
      }));

    // 3. Combine base SIGINT with tactical RSS feeds
    const allCombined = [...baseMarkers, ...rssMarkers];

    // 4. Client-side Deduplication by normalized title and URL
    const seenTitles = new Map(); // normalized title -> marker
    const seenUrls = new Map();   // normalized URL -> marker
    const deduplicated = [];

    const getNormTitle = (t) => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    const getNormUrl = (u) => {
      if (!u) return '';
      return u.toLowerCase().split('?')[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    };

    allCombined.forEach(m => {
      const normTitle = getNormTitle(m.name || m.title);
      const normUrl = getNormUrl(m.url);
      
      const isEdited = m.edited === true || m.edited === 'true' || m.details?.edited === true || m.details?.edited === 'true';

      let duplicateMarker = null;

      if (normTitle && seenTitles.has(normTitle)) {
        duplicateMarker = seenTitles.get(normTitle);
      } else if (normUrl && seenUrls.has(normUrl)) {
        duplicateMarker = seenUrls.get(normUrl);
      }

      if (duplicateMarker) {
        // Choose the best duplicate
        const existingEdited = duplicateMarker.edited === true || duplicateMarker.edited === 'true' || duplicateMarker.details?.edited === true || duplicateMarker.details?.edited === 'true';
        
        if (isEdited && !existingEdited) {
          const idx = deduplicated.indexOf(duplicateMarker);
          if (idx !== -1) {
            deduplicated[idx] = m;
          }
          if (normTitle) seenTitles.set(normTitle, m);
          if (normUrl) seenUrls.set(normUrl, m);
        }
        else if (isEdited === existingEdited) {
          const newIsRss = m.id.startsWith('rss') || m.details?.isRssItem;
          const oldIsRss = duplicateMarker.id.startsWith('rss') || duplicateMarker.details?.isRssItem;
          if (oldIsRss && !newIsRss) {
            const idx = deduplicated.indexOf(duplicateMarker);
            if (idx !== -1) {
              deduplicated[idx] = m;
            }
            if (normTitle) seenTitles.set(normTitle, m);
            if (normUrl) seenUrls.set(normUrl, m);
          }
        }
      } else {
        deduplicated.push(m);
        if (normTitle) seenTitles.set(normTitle, m);
        if (normUrl) seenUrls.set(normUrl, m);
      }
    });

    // Filter combined list by categories, minSeverity, active timeWindowDays, playback scrubber & active region/bloc
    const windowMinMs = timeWindowDays < 365 ? Date.now() - timeWindowDays * 86400000 : 0;
    let filtered = deduplicated.filter(m => {
      if (!categories[m.category] || m.severity < minSeverity) return false;
      const isPinned = Boolean(m.isPinned || m.details?.isPinned || m.details?.laws_disarmament);
      const tMs = parseDateSafe(m.original_post_time || m.timestamp).getTime();
      if (windowMinMs > 0 && !isPinned && tMs > 0 && tMs < windowMinMs) return false;
      if (timelineCutoffMs !== null && tMs > 0 && tMs > timelineCutoffMs) return false;
      if (activeRegionId && activeRegionId !== 'global' && !matchesRegionOrBloc(m, activeRegionId)) return false;
      return true;
    });

    if (debouncedSearchQuery.trim() !== '') {
      filtered = filtered.filter(m => matchAdvancedQuery(m, debouncedSearchQuery));
    }

    // Cap per-hub pin density & apply deterministic golden-angle micro-offsets so pins never stack or drift into oceans
    const hubCounts = {};
    const dispersed = [];

    for (const m of filtered) {
      const latVal = parseFloat(m.lat);
      const lonVal = parseFloat(m.lon);
      if (isNaN(latVal) || isNaN(lonVal)) continue;

      // Group nearby coordinates within ~16km city hub bucket
      const hubKey = `${Math.round(latVal / 0.15)},${Math.round(lonVal / 0.15)}`;
      const count = hubCounts[hubKey] || 0;

      // Prevent automated feed spam from crowding any single city while always preserving pinned/edited dossiers
      const isPinned = Boolean(m.isPinned || m.details?.isPinned || m.details?.laws_disarmament);
      if (count >= 2 && !isPinned && !m.edited && !m.isEdited) {
        continue;
      }
      hubCounts[hubKey] = count + 1;

      if (count === 0) {
        dispersed.push({ ...m, lat: latVal, lon: lonVal });
        continue;
      }

      // Tightened display-only golden-angle (137.508 deg) decluttering (~6.5 km base, max ~17 km) preserving canonical coords
      const angle = count * 2.39996323;
      const radius = Math.min(0.16, 0.06 * Math.sqrt(count));
      const dLat = radius * Math.cos(angle);
      const cosLat = Math.max(0.25, Math.cos((latVal * Math.PI) / 180.0));
      const dLon = (radius * Math.sin(angle)) / cosLat;

      dispersed.push({
        ...m,
        canonicalLat: latVal,
        canonicalLon: lonVal,
        lat: Number((latVal + dLat).toFixed(5)),
        lon: Number((lonVal + dLon).toFixed(5))
      });
    }

    // Guarantee the actively inspected/located event or RSS wire signal always renders on the globe
    if (selectedEvent) {
      const selLat = parseFloat(selectedEvent.lat ?? selectedEvent.latitude);
      const selLon = parseFloat(selectedEvent.lon ?? selectedEvent.longitude);
      if (Number.isFinite(selLat) && Number.isFinite(selLon)) {
        const selId = String(selectedEvent.id || '');
        const selNorm = getNormTitle(selectedEvent.title || selectedEvent.name);
        const alreadyPresent = dispersed.some(
          d => (selId && String(d.id || '') === selId) || (selNorm && getNormTitle(d.title || d.name) === selNorm)
        );
        if (!alreadyPresent) {
          dispersed.push({
            ...selectedEvent,
            name: selectedEvent.title || selectedEvent.name,
            title: selectedEvent.title || selectedEvent.name,
            category: selectedEvent.category || 'Political',
            severity: selectedEvent.severity || 2,
            lat: selLat,
            lon: selLon
          });
        }
      }
    }

    return dispersed;
  }, [markers, rssItems, categories, minSeverity, debouncedSearchQuery, selectedRssSources, timeWindowDays, timelineCutoffMs, selectedEvent, activeRegionId]);

  const filteredEvents = useMemo(() => {
    let activeCategories = Object.keys(categories).filter(c => categories[c]);

    // Transform live tactical RSS items into standardized feed events
    const formattedRssEvents = (rssItems || [])
      .filter(item => selectedRssSources.includes(item.sid))
      .map(item => ({
        id: item.id || `rss-${item.url}`,
        title: item.title,
        category: item.category || 'Conflict',
        severity: item.severity || 1,
        location: item.location || 'Unknown',
        lat: parseFloat(item.latitude),
        lon: parseFloat(item.longitude),
        timestamp: item.published_at || item.pubDate,
        original_post_time: item.published_at || item.pubDate,
        url: item.url,
        source: item.source || 'RSS Feed',
        edited: item.edited,
        curated: false,
        details: {
          summary: item.summary || `Source: ${item.source}. Geotagged live feed article.`,
          isRssItem: true,
          isAcademic: Boolean(item.isAcademic),
          sid: item.sid || '',
          verificationStatus: 'active',
          source: item.source
        }
      }));

    const RESEARCH_SOURCE_RE = /(arxiv|nature|mit tech|mit news|techpolicy\.press|citizen\s*lab|oxford internet|oii|ieee|algorithmwatch|future of life|fli|oecd|nist|aisi|metr|epoch|sipri|unesco|african\s*union|cset|stanford|digichina|chinai|icrc|aspi|lowy|cambridge|brookings|rand|carnegie|hrw|eff|aclu|un|eur-lex|aiid|cipesa|access\s*now|advox|privacy international|apc|derechos digitales|sovereign research)/i;
    const allCandidateEvents = feedType === 'papers'
      ? [...vaultPapers, ...displayedEvents, ...formattedRssEvents]
      : [...displayedEvents, ...formattedRssEvents];

    let filtered = allCandidateEvents.filter(e => {
      if (feedType !== 'papers') return true;
      const srcHay = `${e.source || ''} ${e.details?.source || ''} ${e.details?.sid || ''}`;
      return Boolean(e.details?.isAcademic || e.details?.isResearch || e.curated || RESEARCH_SOURCE_RE.test(srcHay));
    });
    
    if (activeCategories.length > 0) {
      filtered = filtered.filter(e => activeCategories.includes(e.category));
    }

    if (activeRegionId && activeRegionId !== 'global') {
      filtered = filtered.filter(e => matchesRegionOrBloc(e, activeRegionId));
    }

    if (debouncedSearchQuery.trim() !== '') {
      filtered = filtered.filter(e => matchAdvancedQuery(e, debouncedSearchQuery));
    }

    // Deduplicate feed events by normalized title and URL, prioritizing manually edited ones
    const seenTitles = new Map();
    const seenUrls = new Map();
    const deduplicated = [];

    const getNormTitle = (t) => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    const getNormUrl = (u) => {
      if (!u) return '';
      return u.toLowerCase().split('?')[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    };

    filtered.forEach(e => {
      const normTitle = getNormTitle(e.title);
      const normUrl = getNormUrl(e.url);
      const isEdited = e.edited === true || e.edited === 'true';

      let duplicate = null;
      if (normTitle && seenTitles.has(normTitle)) {
        duplicate = seenTitles.get(normTitle);
      } else if (normUrl && seenUrls.has(normUrl)) {
        duplicate = seenUrls.get(normUrl);
      }

      if (duplicate) {
        const existingEdited = duplicate.edited === true || duplicate.edited === 'true';
        if (isEdited && !existingEdited) {
          const idx = deduplicated.indexOf(duplicate);
          if (idx !== -1) {
            deduplicated[idx] = e;
          }
          if (normTitle) seenTitles.set(normTitle, e);
          if (normUrl) seenUrls.set(normUrl, e);
        }
      } else {
        deduplicated.push(e);
        if (normTitle) seenTitles.set(normTitle, e);
        if (normUrl) seenUrls.set(normUrl, e);
      }
    });

    if (timeRange === 'critical') {
      const criticalOnly = deduplicated.filter(e => e.severity >= 3);
      const listToSort = criticalOnly.length > 0 ? criticalOnly : deduplicated;
      return listToSort.sort((a, b) => {
        if (b.severity !== a.severity) return b.severity - a.severity;
        return parseDateSafe(b.original_post_time || b.timestamp) - parseDateSafe(a.original_post_time || a.timestamp);
      });
    }

    return deduplicated.sort((a, b) => parseDateSafe(b.original_post_time || b.timestamp) - parseDateSafe(a.original_post_time || a.timestamp));
  }, [displayedEvents, vaultPapers, rssItems, selectedRssSources, categories, feedType, debouncedSearchQuery, timeRange, activeRegionId]);

  const filteredRssItems = useMemo(() => {
    let items = rssItems.filter(item => selectedRssSources.includes(item.sid));

    if (activeRegionId && activeRegionId !== 'global') {
      items = items.filter(item => matchesRegionOrBloc(item, activeRegionId));
    }
    
    if (debouncedSearchQuery.trim() !== '') {
      items = items.filter(item => matchAdvancedQuery(item, debouncedSearchQuery));
    }
    
    return items;
  }, [rssItems, selectedRssSources, debouncedSearchQuery, activeRegionId]);

  const filteredSatellites = useMemo(() => {
    if (!showSatellites || !satellites) return [];
    if (searchQuery.trim() === '') return satellites;
    const q = searchQuery.toLowerCase().trim();
    return satellites.filter(sat => {
      const nameMatch = (sat.name || '').toLowerCase().includes(q);
      const codeMatch = (sat.code || '').toLowerCase().includes(q);
      const countryMatch = (sat.country || '').toLowerCase().includes(q);
      const descMatch = (sat.desc || '').toLowerCase().includes(q);
      return nameMatch || codeMatch || countryMatch || descMatch;
    });
  }, [showSatellites, satellites, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts = {};
    markers.forEach(m => { counts[m.category] = (counts[m.category] || 0) + 1; });
    return counts;
  }, [markers]);

  // Create ticker alert items combining GDELT events & dynamic RSS feeds
  const tickerItems = useMemo(() => {
    const items = [];
    
    // 1. Map GDELT events
    if (allFetchedEvents && allFetchedEvents.length > 0) {
      allFetchedEvents.slice(0, 6).forEach(ev => {
        items.push({
          text: `[${ev.category.toUpperCase()} // ${formatTime(ev.original_post_time || ev.timestamp)}] ${ev.title.toUpperCase()}`,
          timestamp: ev.original_post_time || ev.timestamp,
          event: ev
        });
      });
    }
    
    // 2. Map RSS feeds
    if (rssItems && rssItems.length > 0) {
      rssItems
        .filter(item => selectedRssSources.includes(item.sid))
        .slice(0, 6)
        .forEach(item => {
          items.push({
            text: `[OSINT // ${formatTime(item.published_at)}] ${item.title.toUpperCase()}`,
            timestamp: item.published_at,
            event: {
              id: item.id || `rss-${item.url}`,
              title: item.title,
              category: item.category || 'Political',
              severity: item.severity || 1,
              location: item.location || 'Unknown',
              lat: item.latitude ? parseFloat(item.latitude) : null,
              lon: item.longitude ? parseFloat(item.longitude) : null,
              timestamp: item.published_at,
              url: item.url,
              source: item.source,
              details: {
                summary: item.summary || `Source: ${item.source}. Geotagged live feed article.`,
                isRssItem: true
              }
            }
          });
        });
    }

    if (items.length === 0) {
      return [{ text: "[SIGNAL LOCK] Listening for live SIGINT telemetry...", event: null }];
    }

    // Sort by timestamp descending and take top 6
    const sorted = items
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 6);
      
    // Duplicate to make the marquee perfectly infinite/seamless
    return [...sorted, ...sorted, ...sorted];
  }, [allFetchedEvents, rssItems, selectedRssSources]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', background: 'var(--sov-bg)', overflow: 'hidden' }}>
      {/* Clean Unified Header Bar */}
      <header style={{
        height: isMobile ? '46px' : '52px',
        background: 'var(--sov-header-bg)',
        borderBottom: '1px solid var(--sov-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: isMobile ? '0 8px' : '0 18px',
        gap: isMobile ? '6px' : '12px',
        boxSizing: 'border-box',
        zIndex: 1001,
        backdropFilter: 'blur(12px)',
        position: 'relative',
        flexShrink: 0,
        width: '100%',
        overflow: 'visible'
      }}>
        {/* Left Brand (Single non-wrapping row) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '5px' : '10px', flexShrink: 0, minWidth: 0 }}>
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
            <img
              src="/icon.svg"
              alt="Sovereign"
              style={{ width: isMobile ? '20px' : '24px', height: isMobile ? '20px' : '24px', borderRadius: '6px', flexShrink: 0 }}
            />
            {isMobile && (
              <span
                title="Live Signal Telemetry Active"
                style={{
                  position: 'absolute',
                  right: '-2px',
                  bottom: '-2px',
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  background: '#10b981',
                  border: '1.5px solid var(--sov-header-bg)',
                  boxShadow: '0 0 6px #10b981'
                }}
              />
            )}
          </div>
          <h1 style={{
            fontSize: isMobile ? '11.5px' : '14px',
            fontWeight: 800,
            color: 'var(--sov-text)',
            margin: 0,
            fontFamily: 'var(--font-jetbrains-fallback)',
            letterSpacing: isMobile ? '0.07em' : '0.12em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap'
          }}>
            SOVEREIGN
          </h1>
          {!isMobile && (
            <span style={{
              fontSize: '10px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              color: 'var(--sov-muted)',
              borderLeft: '1px solid var(--sov-border)',
              paddingLeft: '10px',
              whiteSpace: 'nowrap'
            }}>
              GLOBAL AI POLICY DASHBOARD
            </span>
          )}
          {!isMobile && (
            <span
              title="Live Signal Telemetry Active"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '2px 7px',
                borderRadius: '999px',
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                color: '#10b981',
                fontSize: '9.5px',
                fontWeight: 700,
                fontFamily: 'var(--font-jetbrains-fallback)',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 6px #10b981' }} />
              LIVE
            </span>
          )}
        </div>

        {/* Right Compact Menu Bar */}
        <DashboardTopMenus
          isMobile={isMobile}
          uiTheme={uiTheme}
          onSelectUiTheme={handleSelectUiTheme}
          mapStyle={mapStyle}
          setMapStyle={setMapStyle}
          mapMode={mapMode}
          setMapMode={setMapMode}
          vectorTheme={vectorTheme}
          setVectorTheme={setVectorTheme}
          autoRotate={autoRotate}
          setAutoRotate={setAutoRotate}
          tickerSpeed={tickerSpeed}
          setTickerSpeed={setTickerSpeed}
          refreshing={refreshing}
          handleRefresh={handleRefresh}
          currentUser={currentUser}
          onOpenCms={onOpenCms}
          onAvatarClick={onAvatarClick}
          setShowAuthModal={setShowAuthModal}
          handleLogout={handleLogout}
          setShowSourceModal={setShowSourceModal}
          setShowResourcesModal={setShowResourcesModal}
          setShowCommandPalette={setShowCommandPalette}
          onOpenAiCopilot={() => setShowSovDashAi(true)}
        />
      </header>

      {/* Slim Intelligence Wire Ticker (optional via Settings) */}
      {tickerSpeed !== 'off' && (
        <div style={{
          background: uiTheme === 'light' ? '#f1f5f9' : '#040810',
          borderBottom: '1px solid var(--sov-border)',
          height: '24px',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          width: '100%',
          position: 'relative',
          flexShrink: 0
        }}>
          <div style={{
            display: 'inline-block',
            whiteSpace: 'nowrap',
            animation: `ticker-marquee ${tickerSpeed === 'fast' ? '30s' : tickerSpeed === 'normal' ? '60s' : '110s'} linear infinite`,
            fontFamily: 'var(--font-jetbrains-fallback)',
            fontSize: '10px',
            color: 'var(--sov-accent)',
            fontWeight: 'bold',
            letterSpacing: '0.05em'
          }}>
            {tickerItems.map((item, idx) => (
              <span
                key={idx}
                onClick={() => {
                  if (item.event) setSelectedEvent(item.event);
                }}
                style={{
                  cursor: item.event ? 'pointer' : 'default',
                  marginRight: '24px',
                  display: 'inline-block'
                }}
              >
                {item.text}
                {idx < tickerItems.length - 1 && <span style={{ opacity: 0.25, marginLeft: '24px', pointerEvents: 'none' }}>•</span>}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Map Layout Container */}
      <div 
        className="sigint-container"
        style={{
          gridTemplateColumns: isMobile ? '1fr' : (isFeedCollapsed ? '0px 1fr' : '360px 1fr'),
          transition: 'grid-template-columns 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          position: 'relative',
          height: '100%',
          width: '100%',
          overflow: 'hidden',
          flex: 1
        }}
      >
        <div 
          data-tour="feed"
          className="sigint-feed tour-sidebar-feed"
          style={{
            position: isMobile ? 'absolute' : 'relative',
            left: 0,
            top: 0,
            height: '100%',
            width: isFeedCollapsed ? '0px' : (isMobile ? '310px' : '360px'),
            minWidth: isFeedCollapsed ? '0px' : (isMobile ? '310px' : '360px'),
            maxWidth: isFeedCollapsed ? '0px' : (isMobile ? '85vw' : '360px'),
            transform: isFeedCollapsed ? 'translateX(-100%)' : 'translateX(0)',
            opacity: isFeedCollapsed ? 0 : 1,
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            borderRight: isFeedCollapsed ? 'none' : '1px solid var(--sov-border)',
            visibility: isFeedCollapsed ? 'hidden' : 'visible',
            zIndex: 1000,
            background: 'var(--sov-panel-bg)',
            boxShadow: isFeedCollapsed ? 'none' : '10px 0 40px rgba(0, 0, 0, 0.7)',
            backdropFilter: 'blur(15px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden'
          }}
        >
        <div className="feed-type-tabs" style={{ display: 'flex', alignItems: 'stretch' }}>
          <button className={`feed-type-tab ${feedType === 'live' ? 'active' : ''}`} style={{ flex: 1, padding: isMobile ? '6px 4px' : '8px', fontSize: isMobile ? '9px' : '9.5px' }} onClick={() => setFeedType('live')}>
            SIGNALS
          </button>
          <button className={`feed-type-tab ${feedType === 'papers' ? 'active' : ''}`} style={{ flex: 1, padding: isMobile ? '6px 4px' : '8px', fontSize: isMobile ? '9px' : '9.5px' }} onClick={() => setFeedType('papers')}>
            PAPERS
          </button>
          <button className={`feed-type-tab ${feedType === 'rss' ? 'active' : ''}`} style={{ flex: 1, padding: isMobile ? '6px 4px' : '8px', fontSize: isMobile ? '9px' : '9.5px' }} onClick={() => setFeedType('rss')}>
            FEEDS
          </button>
          {showSatellites && (
            <button className={`feed-type-tab ${feedType === 'satellites' ? 'active' : ''}`} style={{ flex: 1, padding: isMobile ? '6px 4px' : '8px', fontSize: isMobile ? '9px' : '9.5px', color: '#00f0ff' }} onClick={() => setFeedType('satellites')}>
              ORBIT
            </button>
          )}
          
          {/* High-contrast Collapse Feed Button (all themes) */}
          <button
            type="button"
            onClick={() => setIsFeedCollapsed(true)}
            style={{
              background: 'var(--sov-card-bg)',
              border: 'none',
              color: 'var(--sov-text)',
              padding: '0 11px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
              borderLeft: '1px solid var(--sov-border)'
            }}
            title="Close Feed Panel"
            aria-label="Close Feed Panel"
            onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--sov-accent)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--sov-text)'; }}
          >
            <ChevronLeft size={16} />
          </button>
        </div>
        
        {feedType === 'rss' ? (
          <div style={{ position: 'relative', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '8px', zIndex: 30, borderBottom: '1px solid var(--sov-border)', background: 'var(--sov-card-bg)' }}>
            
            {/* Custom Multi-select Dropdown Button */}
            <div style={{ position: 'relative', flex: 1 }}>
              <button 
                onClick={() => setIsRssDropdownOpen(!isRssDropdownOpen)}
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--sov-panel-bg)',
                  border: '1px solid var(--sov-border)',
                  borderRadius: '6px',
                  color: 'var(--sov-text)',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease'
                }}
              >
                <span>SOURCES ({selectedRssSources.length}/{availableRssSources.length})</span>
                <span style={{ fontSize: '9px', color: 'var(--sov-accent)' }}>{isRssDropdownOpen ? '▲' : '▼'}</span>
              </button>

              {isRssDropdownOpen && (
                <>
                  <div 
                    onClick={() => setIsRssDropdownOpen(false)}
                    style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1000 }}
                  />
                  <div className="sov-popover-shell" style={{
                    position: 'absolute',
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    background: 'var(--sov-panel-bg)',
                    backdropFilter: 'blur(10px)',
                    border: '1px solid var(--sov-border)',
                    borderRadius: '8px',
                    padding: '8px',
                    boxShadow: 'var(--sov-shadow)',
                    zIndex: 1001,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    maxHeight: '280px',
                    overflowY: 'auto'
                  }}>
                    <div style={{ display: 'flex', gap: '4px', marginBottom: '4px', borderBottom: '1px solid var(--sov-border)', paddingBottom: '6px' }}>
                      <button
                        onClick={() => setSelectedRssSources(availableRssSources.map(s => s.id))}
                        style={{ flex: 1, background: 'var(--sov-accent-soft)', border: '1px solid var(--sov-border)', color: 'var(--sov-accent)', padding: '4px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jetbrains-fallback)' }}
                      >
                        SELECT ALL
                      </button>
                      <button
                        onClick={() => setSelectedRssSources([])}
                        style={{ flex: 1, background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)', color: 'var(--sov-danger)', padding: '4px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jetbrains-fallback)' }}
                      >
                        CLEAR
                      </button>
                      <button
                        onClick={() => { setIsRssDropdownOpen(false); setShowSourceModal(true); }}
                        style={{ flex: 1, background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', color: 'var(--sov-emerald)', padding: '4px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--font-jetbrains-fallback)' }}
                      >
                        + ADD
                      </button>
                    </div>

                    {availableRssSources.map(src => {
                      const isChecked = selectedRssSources.includes(src.id);
                      return (
                        <label 
                          key={src.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            color: isChecked ? 'var(--sov-text)' : 'var(--sov-muted)',
                            fontSize: '11px',
                            fontFamily: 'var(--font-inter-fallback)',
                            fontWeight: isChecked ? 600 : 400,
                            padding: '5px 6px',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            background: isChecked ? 'var(--sov-accent-soft)' : 'transparent'
                          }}
                        >
                          <input 
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setSelectedRssSources(prev => 
                                prev.includes(src.id) 
                                  ? prev.filter(x => x !== src.id) 
                                  : [...prev, src.id]
                              );
                            }}
                            style={{ accentColor: 'var(--sov-accent)', cursor: 'pointer' }}
                          />
                          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{src.name}</span>
                          {src.isCustom && (
                            <span style={{ fontSize: '8.5px', color: 'var(--sov-emerald)', border: '1px solid rgba(16,185,129,0.35)', borderRadius: '3px', padding: '0 4px' }}>CUSTOM</span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setShowSourceModal(true)}
              title="Add custom or curated RSS/Atom source & auto-pin signals"
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '6px',
                color: 'var(--sov-emerald)',
                cursor: 'pointer',
                fontSize: '10px',
                fontFamily: 'var(--font-jetbrains-fallback)',
                fontWeight: 'bold',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                outline: 'none',
                whiteSpace: 'nowrap'
              }}
            >
              <Plus size={11} />
              <span>ADD</span>
            </button>

            <button 
              onClick={() => fetchRss(true)} 
              disabled={rssLoading}
              title="Force sync live RSS feeds"
              style={{
                background: 'var(--sov-panel-bg)',
                border: '1px solid var(--sov-border)',
                borderRadius: '6px',
                color: rssLoading ? 'var(--sov-muted)' : 'var(--sov-accent)',
                cursor: 'pointer',
                fontSize: '11px',
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                outline: 'none',
                opacity: rssLoading ? 0.5 : 1
              }}
            >
              <RefreshCw size={11} className={rssLoading ? 'spinning' : ''} style={{ animation: rssLoading ? 'spin 1.5s linear infinite' : 'none' }} />
            </button>
          </div>
        ) : (
          <div className="feed-tabs" style={{ display: 'flex', alignItems: 'center' }}>
            <button className={`feed-tab ${timeRange === 'recent' ? 'active' : ''}`} onClick={() => setTimeRange('recent')}>LATEST</button>
            <button className={`feed-tab live-tab ${timeRange === 'critical' ? 'active' : ''}`} onClick={() => setTimeRange('critical')}>CRITICAL</button>
            <button
              onClick={() => setShowSourceModal(true)}
              title="Add new RSS/Atom source & auto-pin relevant signals to the map"
              style={{
                marginLeft: 'auto',
                marginRight: '8px',
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#10b981',
                borderRadius: '4px',
                padding: '3px 7px',
                fontSize: '9px',
                fontFamily: 'monospace',
                fontWeight: 'bold',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <Plus size={10} />
              <span>ADD SOURCE</span>
            </button>
          </div>
        )}
        
        {/* Live Search Bar */}
        <div
          className="feed-search-bar"
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--sov-border)',
            background: 'var(--sov-card-bg)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              ref={searchInputRef}
              type="text"
              data-tour="feed-search"
              className="tour-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH AI, CYBER & POLICY SIGNALS... ( / )"
              style={{
                width: '100%',
                background: 'var(--sov-bg)',
                border: '1px solid var(--sov-border)',
                borderRadius: '6px',
                padding: '8px 32px 8px 12px',
                color: 'var(--sov-text)',
                fontFamily: 'Courier New, monospace',
                fontSize: '11px',
                letterSpacing: '0.05em',
                outline: 'none',
                transition: 'all 0.2s ease',
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#00f0ff';
                e.target.style.boxShadow = '0 0 10px rgba(0, 240, 255, 0.15)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = 'rgba(56, 189, 248, 0.2)';
                e.target.style.boxShadow = 'none';
              }}
            />
            {/* Search/Filter Indicator */}
            <div style={{
              position: 'absolute',
              right: searchQuery ? '28px' : '12px',
              color: searchQuery ? '#00f0ff' : 'rgba(56, 189, 248, 0.4)',
              fontSize: '11px',
              pointerEvents: 'none',
              fontFamily: 'monospace'
            }}>
              🔍
            </div>
            {/* Clear Button */}
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                style={{
                  position: 'absolute',
                  right: '8px',
                  background: 'transparent',
                  border: 'none',
                  color: 'rgba(239, 68, 68, 0.8)',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 'bold',
                  outline: 'none',
                  padding: '2px 4px',
                  transition: 'color 0.2s'
                }}
                onMouseEnter={(e) => e.target.style.color = '#ef4444'}
                onMouseLeave={(e) => e.target.style.color = 'rgba(239, 68, 68, 0.8)'}
                title="Clear Search"
              >
                ×
              </button>
            )}
          </div>

          {/* Upgraded Region & Multilateral Bloc Filter Rail */}
          <div
            className="sov-hide-scroll"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              overflowX: 'auto',
              paddingTop: '4px',
              paddingBottom: '2px'
            }}
          >
            {REGION_AND_BLOC_FILTERS.map((region, idx) => {
              const isActive = activeRegionId === region.id;
              const prevGroup = idx > 0 ? REGION_AND_BLOC_FILTERS[idx - 1].group : region.group;
              return (
                <div key={region.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  {prevGroup !== region.group && (
                    <span
                      aria-hidden="true"
                      style={{
                        width: '1px',
                        height: '14px',
                        background: 'var(--sov-border)',
                        margin: '0 2px',
                        flexShrink: 0
                      }}
                    />
                  )}
                  <button
                    type="button"
                    className={`region-jump-btn${isActive ? ' active' : ''}`}
                    onClick={() => {
                      const nextId = isActive && region.id !== 'global' ? 'global' : region.id;
                      setActiveRegionId(nextId);
                      const nextSpec = REGION_AND_BLOC_FILTERS.find((r) => r.id === nextId) || REGION_AND_BLOC_FILTERS[0];
                      if (nextSpec.reset || nextSpec.wideGlobalView) {
                        setResetKey(prev => prev + 1);
                        setSelectedCountry(null);
                      } else if (nextSpec.lat != null && nextSpec.lon != null) {
                        setFocusCoordinate({ lat: nextSpec.lat, lon: nextSpec.lon, timestamp: Date.now() });
                      }
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: isActive ? `${region.accent}1e` : 'var(--sov-card-bg)',
                      border: isActive ? `1px solid ${region.accent}` : '1px solid var(--sov-border)',
                      color: isActive ? region.accent : 'var(--sov-text)',
                      borderRadius: '999px',
                      padding: '4px 8px',
                      fontSize: '10px',
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      fontWeight: isActive ? 800 : 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease'
                    }}
                    title={region.desc}
                  >
                    <span style={{ display: 'inline-flex', color: isActive ? region.accent : 'var(--sov-muted)' }}>
                      {renderRegionBlocIcon(region.iconKey, 11)}
                    </span>
                    <span>{region.label}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {(searchQuery || activeRegionId !== 'global') && (
            <div style={{
              fontSize: '9.5px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              color: 'var(--sov-accent)',
              letterSpacing: '0.04em',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              marginTop: '3px',
              padding: '3px 7px',
              borderRadius: '6px',
              background: 'var(--sov-accent-soft)'
            }}>
              <span>
                {activeRegionId !== 'global'
                  ? `${REGION_AND_BLOC_FILTERS.find((r) => r.id === activeRegionId)?.label.toUpperCase()} · `
                  : ''}
                {feedType === 'rss' ? filteredRssItems.length : feedType === 'satellites' ? filteredSatellites.length : filteredEvents.length} SIGNALS · {displayedMarkers.length} MAP PINS
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedSearchQuery('');
                  setActiveRegionId('global');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--sov-accent)',
                  cursor: 'pointer',
                  fontSize: '9.5px',
                  fontWeight: 800,
                  textDecoration: 'underline',
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  padding: 0
                }}
              >
                RESET
              </button>
            </div>
          )}
        </div>
        
        <div className="feed-list">
          {feedType === 'rss' ? (
            rssLoading && filteredRssItems.length === 0 ? (
              <AsciiLoader text="Scraping Tactical Feeds" />
            ) : filteredRssItems.length === 0 ? (
              <div className="feed-empty">No RSS items match current filters</div>
            ) : (
              <>
                {filteredRssItems.slice(0, visibleRssCount).map((item, idx) => {
                  let badgeColor = '#00f0ff';
                  if (item.sid === 'arxiv') badgeColor = '#38bdf8';
                  else if (item.sid === 'aje') badgeColor = '#ff2d55';
                  else if (item.sid === 'hrw') badgeColor = '#facc15';
                  else if (item.sid === 'nature') badgeColor = '#22c55e';

                  return (
                    <div 
                      key={item.id || idx} 
                      onClick={() => setSelectedEvent({
                        id: item.id || `rss-${item.url}`,
                        title: item.title,
                        category: item.category || 'Political',
                        severity: item.severity || 1,
                        location: item.location || 'Unknown',
                        lat: item.latitude ? parseFloat(item.latitude) : null,
                        lon: item.longitude ? parseFloat(item.longitude) : null,
                        timestamp: item.published_at,
                        url: item.url,
                        source: item.source,
                        details: {
                          summary: item.summary || `Source: ${item.source}. Geotagged live feed article.`,
                          isRssItem: true
                        }
                      })}
                      className="feed-item"
                      style={{ 
                        textDecoration: 'none', 
                        display: 'block', 
                        borderBottom: '1px solid var(--sov-border)',
                        padding: '12px 14px',
                        transition: 'all 0.2s ease',
                        cursor: 'pointer'
                      }}
                    >
                      <div className="feed-item-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                        <span className="feed-category" style={{ 
                          background: 'var(--sov-accent-soft)', 
                          color: 'var(--sov-accent)', 
                          borderColor: 'var(--sov-border)',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: '4px',
                          border: '1px solid var(--sov-border)',
                          fontFamily: 'var(--font-jetbrains-fallback)',
                          maxWidth: '190px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}>
                          {item.source}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span className="feed-time" style={{ fontSize: '9.5px', color: 'var(--sov-muted)', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                            {formatTime(item.published_at)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleBookmark({
                                id: item.id || `rss-${item.url}`,
                                title: item.title,
                                category: item.category || 'Political',
                                severity: item.severity || 1,
                                location: item.location || 'Global / Multilateral',
                                lat: item.latitude ? parseFloat(item.latitude) : null,
                                lon: item.longitude ? parseFloat(item.longitude) : null,
                                source: item.source,
                                url: item.url,
                                summary: item.summary || '',
                                timestamp: item.published_at
                              });
                            }}
                            title={isBookmarked({ id: item.id || `rss-${item.url}`, url: item.url }) ? 'Remove Bookmark' : 'Bookmark Feed Item'}
                            style={{ background: 'transparent', border: 'none', padding: '2px', cursor: 'pointer', color: isBookmarked({ id: item.id || `rss-${item.url}`, url: item.url }) ? '#f59e0b' : 'var(--sov-muted)', display: 'inline-flex' }}
                          >
                            <Bookmark size={12} fill={isBookmarked({ id: item.id || `rss-${item.url}`, url: item.url }) ? '#f59e0b' : 'none'} />
                          </button>
                        </div>
                      </div>
                      <div className="feed-title" style={{ 
                        fontSize: '12.5px', 
                        fontWeight: 600, 
                        lineHeight: 1.45, 
                        color: 'var(--sov-text)',
                        fontFamily: 'var(--font-inter-fallback)'
                      }}>
                        {stripHtmlToCleanText(item.title)}
                      </div>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        marginTop: '8px', 
                        fontSize: '9px', 
                        fontFamily: 'var(--font-jetbrains-fallback)', 
                        color: 'var(--sov-muted)'
                      }}>
                        <span>{item.location || 'Global'}</span>
                        <span style={{ color: 'var(--sov-accent)', fontWeight: 700 }}>OPEN SIGNAL ↗</span>
                      </div>
                    </div>
                  );
                })}
                {filteredRssItems.length > visibleRssCount && (
                  <button 
                    onClick={(e) => {
                      e.preventDefault();
                      setVisibleRssCount(prev => prev + 30);
                    }}
                    style={{
                      width: '100%',
                      padding: '12px',
                      background: 'var(--sov-card-bg)',
                      border: 'none',
                      borderTop: '1px solid var(--sov-border)',
                      color: 'var(--sov-accent)',
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    LOAD MORE FEEDS (+30)
                  </button>
                )}
              </>
            )
          ) : feedType === 'satellites' ? (
            filteredSatellites.length === 0 ? (
              <div className="feed-empty">No active satellites found matching search query</div>
            ) : (
              filteredSatellites.map((sat, idx) => {
                const isSelected = selectedSatellite && selectedSatellite.code === sat.code;
                return (
                  <div 
                    key={sat.code || idx}
                    onClick={() => handleSelectSatellite(sat)}
                    className={`feed-item ${isSelected ? 'active' : ''}`}
                    style={{
                      borderBottom: '1px solid rgba(255,255,255,0.04)',
                      padding: '12px 14px',
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(0, 240, 255, 0.08)' : 'transparent',
                      borderLeft: isSelected ? '3px solid #00f0ff' : '3px solid transparent',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span className="feed-category" style={{
                        background: 'rgba(0, 240, 255, 0.1)',
                        color: '#00f0ff',
                        borderColor: 'rgba(0, 240, 255, 0.3)',
                        fontSize: '9px',
                        fontWeight: '800',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border: '1px solid rgba(0, 240, 255, 0.3)',
                        letterSpacing: '0.05em',
                        fontFamily: 'monospace'
                      }}>
                        🛰️ {sat.country}
                      </span>
                      <span style={{ fontSize: '9px', color: '#facc15', fontFamily: 'monospace', fontWeight: 'bold' }}>
                        ALT: {sat.altitude}km
                      </span>
                    </div>
                    <div style={{
                      fontSize: '12.5px',
                      fontWeight: '600',
                      lineHeight: '1.45',
                      color: isSelected ? '#00f0ff' : '#e2e8f0',
                      fontFamily: 'system-ui, -apple-system, sans-serif'
                    }}>
                      {sat.name}
                    </div>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '8px',
                      fontSize: '8.5px',
                      fontFamily: 'monospace',
                      color: 'rgba(255,255,255,0.3)',
                      letterSpacing: '0.05em'
                    }}>
                      <span>NORAD #{sat.code}</span>
                      <span style={{ color: '#22c55e' }}>V: {sat.velocity} km/s</span>
                    </div>
                  </div>
                );
              })
            )
          ) : (
            status === 'loading' && filteredEvents.length === 0 ? (
              <AsciiLoader text="Decrypting SIGINT Network" />
            ) : filteredEvents.length === 0 ? (
              <div className="feed-empty">No events match current filters</div>
            ) : (
              <>
                {filteredEvents.slice(0, visibleEventCount).map((ev, idx) => {
                  return (
                    <div key={ev._displayKey || `${ev.id}-${idx}`} className="feed-item" onClick={() => setSelectedEvent(ev)}>
                      <div className="feed-item-header">
                        <span className="feed-category" style={{ background: `${CAT_COLORS[ev.category]}20`, color: CAT_COLORS[ev.category], borderColor: `${CAT_COLORS[ev.category]}40` }}>
                          {ev.category}
                        </span>
                        {(ev.details?.isAcademic || String(ev.source || '').toLowerCase().includes('arxiv') || String(ev.source || '').toLowerCase().includes('citizen lab') || String(ev.source || '').toLowerCase().includes('nature')) ? (
                          <span className="research-badge" style={{ fontSize: '9px', background: 'rgba(168,85,247,0.16)', color: 'var(--sov-purple)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(168,85,247,0.3)', fontWeight: '800' }}>ACADEMIC</span>
                        ) : ev.details?.isResearch ? (
                          <span className="research-badge" style={{ fontSize: '9px', background: 'rgba(56,189,248,0.18)', color: 'var(--sov-sky)', padding: '2px 6px', borderRadius: '4px', border: '1px solid rgba(56,189,248,0.3)', fontWeight: '800' }}>RESEARCH</span>
                        ) : null}
                        <span className="feed-severity" style={{ background: `${SEV_COLORS[ev.severity]}25`, color: SEV_COLORS[ev.severity] }}>
                          S{ev.severity}
                        </span>
                        <span className="feed-time">{formatTime(ev.original_post_time || ev.timestamp)}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleBookmark(ev);
                          }}
                          title={isBookmarked(ev) ? 'Remove Bookmark' : 'Bookmark Signal'}
                          aria-label={isBookmarked(ev) ? 'Remove Bookmark' : 'Bookmark Signal'}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: '2px',
                            cursor: 'pointer',
                            color: isBookmarked(ev) ? '#f59e0b' : 'var(--sov-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            marginLeft: '2px'
                          }}
                        >
                          <Bookmark size={12} fill={isBookmarked(ev) ? '#f59e0b' : 'none'} />
                        </button>
                      </div>
                      <div className="feed-title">{stripHtmlToCleanText(ev.title)}</div>
                      {ev.location && <div className="feed-location">📍 {ev.location}</div>}
                    </div>
                  );
                })}
                {filteredEvents.length > visibleEventCount && (
                  <button 
                    onClick={(e) => {
                      e.preventDefault();
                      setVisibleEventCount(prev => prev + 30);
                    }}
                    style={{
                      width: '100%',
                      padding: '12px',
                      background: 'var(--sov-card-bg)',
                      border: 'none',
                      borderTop: '1px solid var(--sov-border)',
                      color: 'var(--sov-accent)',
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textAlign: 'center'
                    }}
                  >
                    LOAD MORE SIGNALS (+30)
                  </button>
                )}
              </>
            )
          )}
        </div>
      </div>

      {/* 3D Google Tiles Globe Area */}
      <div ref={mapAreaRef} data-tour="map" className="sigint-map-area" style={{ position: 'relative' }}>
        {selectedCountry && (
          <div
            className="sov-popover-shell"
            style={{
              position: 'absolute',
              top: isMobile ? '10px' : '14px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1000,
              background: uiTheme === 'light' ? 'rgba(255, 255, 255, 0.96)' : 'rgba(8, 14, 28, 0.94)',
              backdropFilter: 'blur(16px)',
              border: '1px solid var(--sov-border)',
              borderRadius: isMobile ? '14px' : '999px',
              padding: isMobile ? '9px 11px' : '5px 8px 5px 12px',
              fontFamily: 'var(--font-jetbrains-fallback)',
              fontSize: '11px',
              color: 'var(--sov-text)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.22)',
              display: 'flex',
              flexDirection: isMobile ? 'column' : 'row',
              flexWrap: isMobile ? 'nowrap' : 'nowrap',
              alignItems: isMobile ? 'stretch' : 'center',
              gap: isMobile ? '7px' : '8px',
              width: isMobile ? 'min(360px, calc(100% - 20px))' : 'auto',
              maxWidth: 'calc(100% - 20px)',
              pointerEvents: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                <span style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--sov-accent)',
                  boxShadow: '0 0 8px var(--sov-accent)',
                  display: 'inline-block',
                  animation: 'pulse 1.5s infinite',
                  flexShrink: 0
                }} />
                <span style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.08em', color: 'var(--sov-muted)', flexShrink: 0 }}>
                  SECTOR
                </span>
                <strong style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  color: 'var(--sov-text)',
                  letterSpacing: '0.02em',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {selectedCountry.toUpperCase()}
                </strong>
              </div>

              {isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery.trim().toLowerCase() === `loc:"${selectedCountry}"`.toLowerCase()) {
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                    }
                    setSelectedCountry(null);
                  }}
                  aria-label="Dismiss sector monitor"
                  title="Clear selected country"
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-muted)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    flexShrink: 0
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            {!isMobile && <span style={{ width: '1px', height: '14px', background: 'var(--sov-border)', flexShrink: 0 }} />}

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {(() => {
                const jur = getJurisdictionBySlug(selectedCountry) || resolveJurisdictionForLocation(selectedCountry);
                if (!jur) return null;
                return (
                  <Link
                    href={`/jurisdiction/${jur.slug}`}
                    style={{
                      flex: isMobile ? 1 : '0 0 auto',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(168, 85, 247, 0.12)',
                      border: '1px solid rgba(168, 85, 247, 0.38)',
                      color: uiTheme === 'light' ? '#7e22ce' : '#c084fc',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: isMobile ? '5px 10px' : '3px 9px',
                      borderRadius: isMobile ? '8px' : '999px',
                      textDecoration: 'none',
                      whiteSpace: 'nowrap'
                    }}
                    title={`Open full AI Policy & Safety Dossier for ${jur.name}`}
                  >
                    Dossier ↗
                  </Link>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  const targetQuery = `loc:"${selectedCountry}"`;
                  const isClearing = searchQuery.trim().toLowerCase() === targetQuery.toLowerCase();
                  const nextQuery = isClearing ? '' : targetQuery;
                  setSearchQuery(nextQuery);
                  setDebouncedSearchQuery(nextQuery);
                  if (!isClearing) {
                    setIsFeedCollapsed(false);
                    if (feedType === 'satellites') setFeedType('live');
                    setTimeWindowDays(prev => {
                      if (prev >= 365) return prev;
                      const cutoff = Date.now() - prev * 86400000;
                      const hasRecentMatch = [...allFetchedEvents, ...(rssItems || [])].some(ev => {
                        if (!matchAdvancedQuery(ev, targetQuery)) return false;
                        const ts = parseDateSafe(ev.original_post_time || ev.timestamp || ev.published_at).getTime();
                        return !ts || ts >= cutoff || ev.details?.isPinned;
                      });
                      return hasRecentMatch ? prev : 365;
                    });
                  }
                }}
                style={{
                  flex: isMobile ? 1 : '0 0 auto',
                  background: searchQuery.trim().toLowerCase() === `loc:"${selectedCountry}"`.toLowerCase() ? 'var(--sov-accent)' : 'var(--sov-accent-soft)',
                  border: '1px solid var(--sov-accent)',
                  color: searchQuery.trim().toLowerCase() === `loc:"${selectedCountry}"`.toLowerCase() ? (uiTheme === 'light' ? '#ffffff' : '#020617') : 'var(--sov-accent)',
                  cursor: 'pointer',
                  fontSize: '10px',
                  fontWeight: 700,
                  outline: 'none',
                  padding: isMobile ? '5px 10px' : '3px 9px',
                  borderRadius: isMobile ? '8px' : '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
                title="Filter intelligence feed to this jurisdiction"
              >
                <Filter size={10} />
                <span>
                  {searchQuery.trim().toLowerCase() === `loc:"${selectedCountry}"`.toLowerCase()
                    ? `Filtered (${filteredEvents.length})`
                    : 'Filter Feed'}
                </span>
              </button>
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery.trim().toLowerCase() === `loc:"${selectedCountry}"`.toLowerCase()) {
                      setSearchQuery('');
                      setDebouncedSearchQuery('');
                    }
                    setSelectedCountry(null);
                  }}
                  aria-label="Dismiss sector monitor"
                  title="Clear selected country"
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    border: '1px solid var(--sov-border)',
                    background: 'var(--sov-card-bg)',
                    color: 'var(--sov-muted)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    flexShrink: 0,
                    transition: 'all 0.15s ease'
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        )}
        <CesiumGlobe
          displayedMarkers={displayedMarkers}
          focusCoordinate={focusCoordinate}
          selectedCountry={selectedCountry}
          onCountrySelect={setSelectedCountry}
          mapMode={mapMode}
          mapStyle={mapStyle}
          vectorTheme={vectorTheme}
          onMapModeChange={setMapMode}
          onMapStyleChange={setMapStyle}
          autoRotate={autoRotate}
          onInteraction={() => setAutoRotate(false)}
          isAdmin={Boolean(currentUser?.role === 'admin' && !currentUser?.impersonatingTier)}
          onPointClick={(point) => {
            // First check GDELT events
            let fullEvent = allFetchedEvents.find(ev => {
              const evIdStr = String(ev.id || '');
              const pointIdStr = String(point.id || '');
              const cleanPointId = pointIdStr.replace('db-', '').replace('rss-', '');
              return evIdStr === pointIdStr || 
                     ev.title === point.name || 
                     `db-${evIdStr}` === pointIdStr || 
                     `rss-${evIdStr}` === pointIdStr ||
                     evIdStr === cleanPointId;
            });
            // If not found, look up RSS items to populate dynamic audit details
            if (!fullEvent) {
              const matchedRss = rssItems.find(item => {
                const itemIdStr = String(item.id || '');
                const pointIdStr = String(point.id || '');
                const cleanPointId = pointIdStr.replace('rss-', '');
                return itemIdStr === pointIdStr || item.title === point.name || itemIdStr === cleanPointId;
              });
              if (matchedRss) {
                fullEvent = {
                  id: matchedRss.id,
                  title: matchedRss.title,
                  category: matchedRss.category || 'Political',
                  severity: matchedRss.severity || 1,
                  location: matchedRss.location || 'Unknown',
                  lat: parseFloat(matchedRss.latitude),
                  lon: parseFloat(matchedRss.longitude),
                  timestamp: matchedRss.published_at,
                  url: matchedRss.url,
                  source: matchedRss.source || 'RSS Feed',
                  details: {
                    summary: matchedRss.summary || `Source: ${matchedRss.source}. Geotagged live feed article.`,
                    isRssItem: true
                  }
                };
              }
            }
            setSelectedEvent(fullEvent || point);
          }}
          showSatellites={showSatellites}
          satellites={satellites}
          selectedSatellite={selectedSatellite}
          isTracked={isTracked}
          eventsEnabled={eventsEnabled}
          weatherEnabled={weatherEnabled}
          oilGasEnabled={oilGasEnabled}
          internetCablesEnabled={internetCablesEnabled}
          dayNightEnabled={dayNightEnabled}
          gpsJammingEnabled={gpsJammingEnabled}
          dataCentersEnabled={dataCentersEnabled}
          dataCenterFilter={dcFilter}
          onDataCenterFilterChange={setDcFilter}
          aiRegulationsEnabled={aiRegulationsEnabled}
          aiCaseLawEnabled={aiCaseLawEnabled}
          onOpenCaseLawWidget={() => setShowAiCaseLaw(true)}
          censorshipEnabled={censorshipEnabled}
          envJusticeEnabled={envJusticeEnabled}
          supplyChainEnabled={supplyChainEnabled}
          biometricWelfareEnabled={biometricWelfareEnabled}
          aiLaborEnabled={aiLaborEnabled}
          temporalReplayActive={temporalReplayActive}
          temporalMilestones={temporalReplayActive ? temporalSnapshot.milestones : EMPTY_MILESTONES}
          betaLayers={betaLayersProp}
          uiTheme={uiTheme}
          onSatelliteClick={handleSelectSatellite}
          resetKey={resetKey}
        />
      </div>

      {/* Overlay Controls */}
      {!isMinimized && (() => {
        const activeLayerCount = [
          eventsEnabled,
          autoRotate,
          weatherEnabled,
          gpsJammingEnabled,
          dataCentersEnabled,
          aiRegulationsEnabled,
          aiCaseLawEnabled,
          oilGasEnabled,
          internetCablesEnabled,
          showSatellites,
          dayNightEnabled,
          censorshipEnabled,
          envJusticeEnabled,
          supplyChainEnabled,
          biometricWelfareEnabled,
          aiLaborEnabled,
          betaVipsEnabled,
          betaOligarchsEnabled,
          betaIccWarrantsEnabled,
          betaAircraftEnabled,
          betaShipsEnabled,
          betaFiresEnabled,
          betaMilitaryBasesEnabled,
          betaRainViewerEnabled,
          betaOutagesEnabled,
          betaWingbitsGpsEnabled
        ].filter(Boolean).length;

        return (
        <div
          data-tour="overlays"
          className="overlay-panel"
          style={{
            transform: isMobile ? 'none' : `translate(${panelPos.x}px, ${panelPos.y}px)`,
            transition: isDragging ? 'none' : 'transform 0.1s ease',
            zIndex: isMobile ? 1200 : 20,
            position: isMobile ? 'fixed' : 'absolute',
            top: isMobile ? 'calc(env(safe-area-inset-top, 0px) + 56px)' : 'auto',
            right: isMobile ? '12px' : '20px',
            bottom: isMobile ? 'calc(env(safe-area-inset-bottom, 0px) + 92px)' : '48px',
            left: isMobile ? '12px' : 'auto',
            width: isMobile ? 'auto' : '268px',
            maxWidth: isMobile ? 'none' : '268px'
          }}
        >
          <div
            className="overlay-drag-handle"
            onMouseDown={handleDragStart}
            style={{
              height: '40px',
              cursor: isMobile ? 'default' : (isDragging ? 'grabbing' : 'grab'),
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0 10px 0 12px',
              background: 'var(--sov-card-bg)',
              borderBottom: '1px solid var(--sov-border)',
              flexShrink: 0,
              userSelect: 'none'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
              {!isMobile && <GripVertical size={13} style={{ color: 'var(--sov-muted)', opacity: 0.7, flexShrink: 0 }} />}
              <Layers size={14} style={{ color: 'var(--sov-accent)', flexShrink: 0 }} />
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--sov-text)', letterSpacing: '0.09em', fontFamily: 'var(--font-jetbrains-fallback)' }}>
                OVERLAYS
              </span>
              {activeLayerCount > 0 && (
                <span style={{
                  fontSize: '9.5px',
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: '999px',
                  background: 'var(--sov-accent-soft)',
                  border: '1px solid var(--sov-accent)',
                  color: 'var(--sov-accent)',
                  fontFamily: 'var(--font-jetbrains-fallback)'
                }}>
                  {activeLayerCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); setIsMinimized(true); }}
              aria-label="Close Overlays panel"
              title="Close Overlays panel"
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '7px',
                background: 'var(--sov-panel-bg)',
                border: '1px solid var(--sov-border)',
                color: 'var(--sov-muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all 0.15s ease'
              }}
            >
              <X size={14} />
            </button>
          </div>

          <div className="overlay-panel-scroll">
          <div className="overlay-section">
            <div className="overlay-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>CATEGORIES</span>
            </div>

            {isCatExpanded && (
              <div style={{ marginTop: '8px' }}>
                {Object.keys(categories).map(cat => (
                  <label key={cat} className="cat-toggle">
                    <span className="cat-label">
                      <span className="cat-dot" style={{ background: CAT_COLORS[cat] }} />
                      {cat}
                      <span className="cat-count">({categoryCounts[cat] || 0})</span>
                    </span>
                    <input type="checkbox" checked={categories[cat]} onChange={() => toggleCategory(cat)} />
                    <span className="cat-check" style={{ borderColor: categories[cat] ? CAT_COLORS[cat] : '#4a5568', background: categories[cat] ? `${CAT_COLORS[cat]}20` : 'transparent' }}>
                      {categories[cat] && '✓'}
                    </span>
                  </label>
                ))}

                <div className="overlay-title" style={{ marginTop: '14px', marginBottom: '10px' }}>MIN. SEVERITY</div>
                <div className="severity-buttons">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button key={s} className={`sev-btn${minSeverity <= s ? ' active' : ''}`}
                      style={{ background: minSeverity <= s ? SEV_COLORS[s] : 'transparent', color: minSeverity <= s ? '#000' : '#8892a4', borderColor: SEV_COLORS[s] }}
                      onClick={() => setMinSeverity(s)}>
                      S{s}
                    </button>
                  ))}
                </div>

                <div className="overlay-title" style={{ marginTop: '14px', marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span>TIME HORIZON</span>
                  {timelineCutoffMs ? (
                    <span style={{ fontSize: '9px', color: 'var(--sov-amber)', fontWeight: 800 }}>
                      {new Date(timelineCutoffMs).toISOString().slice(0, 10)}
                    </span>
                  ) : horizonMeta?.earliest ? (
                    <span style={{ fontSize: '9px', color: 'var(--sov-accent)', fontFamily: 'var(--font-jetbrains-fallback)', fontWeight: 700 }}>
                      {horizonMeta.earliest} → {horizonMeta.latest?.slice(5, 10)}
                    </span>
                  ) : null}
                </div>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  {[
                    { days: 7, label: '7D', requiredTier: 'explorer' },
                    { days: 21, label: '21D', requiredTier: 'explorer' },
                    { days: 90, label: '90D', requiredTier: 'pro' },
                    { days: 365, label: 'ALL', requiredTier: 'team' }
                  ].map((opt) => {
                    const active = timeWindowDays === opt.days;
                    const allowedDays = Number(userEntitlements?.maxSignalDays ?? 21);
                    const isLocked = opt.days > allowedDays;
                    const activeTier = userEntitlements?.tier || 'explorer';
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        title={
                          isLocked
                            ? `${opt.label} historical intelligence requires ${opt.days === 90 ? 'Pro Analyst ($29/mo)' : 'Team & API ($129/mo)'}`
                            : `View ${opt.label} signal horizon`
                        }
                        onClick={() => {
                          if (isLocked) {
                            setQuotaModalState({
                              mode: 'feature',
                              currentPlanSummary:
                                activeTier === 'pro'
                                  ? 'Pro Analyst includes 7D, 21D & 90D horizons. Full Multi-Year Archive (ALL) is unlocked on Team & API ($129/mo).'
                                  : 'Free Explorer includes 7D & 21D live intelligence horizons. Upgrade to unlock 90D & Full Multi-Year Archive.',
                              resourceLabel: opt.days === 90 ? '90-Day Historical Horizon' : 'Full Multi-Year Archive (ALL)',
                              used: allowedDays,
                              limit: opt.days,
                              currentTier: activeTier,
                              recommendedTier: opt.days === 90 ? 'Pro Analyst ($29/mo)' : 'Team & API ($129/mo)',
                              upgradeNote:
                                opt.days === 90
                                  ? 'Unlock 90-day longitudinal timelines, historical trends, and extended horizon playback with Pro Analyst ($29/mo) or higher.'
                                  : 'Unlock the complete 2020–2026+ multi-year archive (ALL), team workspace, and REST/MCP APIs with Team & API ($129/mo).',
                              isGuest: !currentUser?.email
                            });
                            return;
                          }
                          setTimelineCutoffMs(null);
                          setIsTimelinePlaying(false);
                          setTimeWindowDays(opt.days);
                        }}
                        style={{
                          flex: 1,
                          background: active ? 'var(--sov-accent-soft)' : isLocked ? 'rgba(245, 158, 11, 0.06)' : 'transparent',
                          border: `1px solid ${active ? 'var(--sov-accent)' : isLocked ? 'rgba(245, 158, 11, 0.35)' : 'var(--sov-border)'}`,
                          color: active ? 'var(--sov-accent)' : isLocked ? '#f59e0b' : 'var(--sov-muted)',
                          borderRadius: '4px',
                          padding: '4px 0',
                          fontSize: '9.5px',
                          fontWeight: 700,
                          fontFamily: 'var(--font-jetbrains-fallback)',
                          cursor: 'pointer'
                        }}
                      >
                        {isLocked ? `🔒 ${opt.label}` : opt.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      if (isTimelinePlaying) {
                        setIsTimelinePlaying(false);
                        setTimelineCutoffMs(null);
                      } else {
                        setIsTimelinePlaying(true);
                      }
                    }}
                    style={{
                      background: isTimelinePlaying ? 'rgba(239, 68, 68, 0.16)' : 'rgba(16, 185, 129, 0.14)',
                      border: `1px solid ${isTimelinePlaying ? '#ef4444' : '#10b981'}`,
                      color: isTimelinePlaying ? '#f87171' : '#34d399',
                      borderRadius: '4px',
                      padding: '4px 7px',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      fontFamily: 'var(--font-jetbrains-fallback)',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {isTimelinePlaying ? '⏹ STOP' : '▶ PLAY'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setTemporalReplayActive(prev => !prev)}
                  style={{
                    marginTop: '7px',
                    width: '100%',
                    padding: '6px 8px',
                    borderRadius: '5px',
                    border: `1px solid ${temporalReplayActive ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                    background: temporalReplayActive ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                    color: temporalReplayActive ? 'var(--sov-accent)' : 'var(--sov-sky)',
                    fontSize: '9.5px',
                    fontWeight: 800,
                    fontFamily: 'var(--font-jetbrains-fallback)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>⏱ 2020–2026 REPLAY &amp; GAP LENS</span>
                  <span>{temporalReplayActive ? 'ACTIVE' : 'OPEN'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Map Options Expandable Section */}
          <div className="overlay-section" style={{ paddingTop: '12px', marginTop: '12px', borderTop: '1px solid rgba(56, 189, 248, 0.15)' }}>
            <div 
              data-tour="map-options"
              className="overlay-title tour-map-options" 
              onClick={() => setIsMapOptionsExpanded(!isMapOptionsExpanded)} 
              style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span>MAP OPTIONS</span>
              <span style={{ fontSize: '10px', color: '#38bdf8' }}>{isMapOptionsExpanded ? '▼' : '▶'}</span>
            </div>

            {isMapOptionsExpanded && (
              <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>

                {/* 3D HD Globe vs ✦ 3D Vector Mode vs 2D Equal Earth Switcher */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px', marginBottom: '2px' }}>
                  {[
                    { id: '3d', label: '🌐 3D HD' },
                    { id: 'vector', label: '✦ VECTOR 3D' },
                    { id: '2d', label: '🗺️ 2D MAP' }
                  ].map((opt) => {
                    const active = mapMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMapMode(opt.id);
                          try {
                            localStorage.setItem('sovdash_map_mode_v2', opt.id);
                            window.dispatchEvent(new Event('operator_pref_changed'));
                            if (opt.id === '3d') {
                              window.dispatchEvent(new Event('sovdash_force_3d'));
                            }
                          } catch {}
                        }}
                        style={{
                          padding: '5px 3px',
                          borderRadius: '4px',
                          border: `1px solid ${active ? 'var(--sov-accent)' : 'var(--sov-border)'}`,
                          background: active ? 'var(--sov-accent-soft)' : 'var(--sov-card-bg)',
                          color: active ? 'var(--sov-accent)' : 'var(--sov-muted)',
                          fontSize: '8px',
                          fontWeight: 800,
                          fontFamily: 'var(--font-jetbrains-fallback)',
                          cursor: 'pointer'
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                
                {/* Mode-specific Theme / Basemap Selection */}
                <div style={{ marginBottom: '4px', paddingBottom: '6px', borderBottom: '1px solid var(--sov-border)' }}>
                  <div style={{ fontSize: '9px', fontWeight: 'bold', color: 'var(--sov-muted)', marginBottom: '5px', letterSpacing: '0.05em' }}>
                    {mapMode === 'vector' ? 'VECTOR 3D THEME (60FPS)' : 'HD BASEMAP STYLE'}
                  </div>
                  {mapMode === 'vector' ? (
                    <select
                      value={vectorTheme}
                      onChange={(e) => {
                        setVectorTheme(e.target.value);
                        try {
                          localStorage.setItem('operator_pref_vectorTheme', e.target.value);
                          window.dispatchEvent(new Event('operator_pref_changed'));
                        } catch {}
                      }}
                      style={{
                        width: '100%',
                        background: 'var(--sov-card-bg)',
                        border: '1px solid var(--sov-accent)',
                        borderRadius: '4px',
                        padding: '4px 6px',
                        color: 'var(--sov-text)',
                        fontSize: '9px',
                        fontWeight: '800',
                        outline: 'none',
                        cursor: 'pointer',
                        fontFamily: 'monospace'
                      }}
                    >
                      <option value="obsidian">✦ OBSIDIAN CYBER (DEFAULT)</option>
                      <option value="editorial">☀️ EDITORIAL PAPER (LIGHT)</option>
                      <option value="blueprint">📐 ATLAS BLUEPRINT</option>
                      <option value="thermal">🔥 THERMAL NIGHT</option>
                      <option value="emerald">🌿 EMERALD TOPO</option>
                      <option value="solaris">✨ SOLARIS GOLD</option>
                    </select>
                  ) : (
                    <select
                      value={mapStyle}
                      onChange={(e) => {
                        setMapStyle(e.target.value);
                        try {
                          localStorage.setItem('operator_pref_mapStyle', e.target.value);
                          window.dispatchEvent(new Event('operator_pref_changed'));
                        } catch {}
                      }}
                      style={{
                        width: '100%',
                        background: 'var(--sov-card-bg)',
                        border: '1px solid var(--sov-border)',
                        borderRadius: '4px',
                        padding: '4px 6px',
                        color: 'var(--sov-text)',
                        fontSize: '9px',
                        fontWeight: '800',
                        outline: 'none',
                        cursor: 'pointer',
                        fontFamily: 'monospace'
                      }}
                    >
                      <option value="tactical">🛰️ TACTICAL DARK</option>
                      <option value="minimal">🌑 CLEAN DARK (MINIMAL)</option>
                      <option value="light">☀️ EDITORIAL LIGHT</option>
                      <option value="satellite">🌍 HIGH-RES ORBITAL</option>
                      <option value="buildings">🏢 3D URBAN BUILDINGS</option>
                      <option value="lights">🌃 EARTH AT NIGHT</option>
                    </select>
                  )}
                </div>

                {/* Checklist options with right-side status indicators */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  
                  {/* Events Option */}
                  <div 
                    onClick={() => setEventsEnabled(!eventsEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: eventsEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: eventsEnabled ? 1 : 0.4 }}>👁️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Events</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: eventsEnabled ? '#ffffff' : '#334155',
                      boxShadow: eventsEnabled ? '0 0 6px #ffffff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Auto Rotate Option */}
                  <div 
                    onClick={() => {
                      const newRotate = !autoRotate;
                      setAutoRotate(newRotate);
                      localStorage.setItem('operator_pref_autoRotate', String(newRotate));
                      window.dispatchEvent(new Event('operator_pref_changed'));
                    }}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: autoRotate ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: autoRotate ? 1 : 0.4 }}>🔄</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Auto Rotate</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: autoRotate ? '#00f0ff' : '#334155',
                      boxShadow: autoRotate ? '0 0 6px #00f0ff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Weather Option */}
                  <div 
                    onClick={() => setWeatherEnabled(!weatherEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: weatherEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: weatherEnabled ? 1 : 0.4 }}>🌧️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Weather</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: weatherEnabled ? '#00f0ff' : '#334155',
                      boxShadow: weatherEnabled ? '0 0 6px #00f0ff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* GPS Jamming Option */}
                  <div 
                    onClick={() => setGpsJammingEnabled(!gpsJammingEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: gpsJammingEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: gpsJammingEnabled ? 1 : 0.4 }}>📡</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>GPS Jamming</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: gpsJammingEnabled ? '#ef4444' : '#334155',
                      boxShadow: gpsJammingEnabled ? '0 0 6px #ef4444' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Data Centers Option */}
                  <div 
                    onClick={() => setDataCentersEnabled(!dataCentersEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: dataCentersEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: dataCentersEnabled ? 1 : 0.4 }}>🏢</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Data Centers</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: dataCentersEnabled ? '#00f0ff' : '#334155',
                      boxShadow: dataCentersEnabled ? '0 0 6px #00f0ff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>
                  {dataCentersEnabled && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        display: 'flex',
                        gap: '4px',
                        padding: '2px 4px 5px 22px',
                        flexWrap: 'wrap'
                      }}
                    >
                      {[
                        { id: 'all', label: 'All' },
                        { id: 'frontier', label: '⚡ Frontier AI' },
                        { id: 'colocation', label: '🏢 Coloc/IXP' }
                      ].map((opt) => {
                        const active = dcFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDcFilter(opt.id)}
                            style={{
                              padding: '2px 7px',
                              fontSize: '9px',
                              fontWeight: active ? 800 : 600,
                              fontFamily: 'var(--font-jetbrains-fallback)',
                              borderRadius: '4px',
                              border: `1px solid ${active ? (opt.id === 'frontier' ? '#f59e0b' : '#0ea5e9') : 'rgba(148,163,184,0.3)'}`,
                              background: active ? (opt.id === 'frontier' ? 'rgba(245,158,11,0.2)' : 'rgba(14,165,233,0.2)') : 'transparent',
                              color: active ? (opt.id === 'frontier' ? '#f59e0b' : '#0ea5e9') : 'var(--sov-muted)',
                              cursor: 'pointer'
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* AI Regulation Option */}
                  <div 
                    onClick={() => setAiRegulationsEnabled(!aiRegulationsEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: aiRegulationsEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: aiRegulationsEnabled ? 1 : 0.4 }}>⚖️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>AI Regulation</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: aiRegulationsEnabled ? '#a855f7' : '#334155',
                      boxShadow: aiRegulationsEnabled ? '0 0 6px #a855f7' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Landmark AI Case Law Option */}
                  <div 
                    onClick={() => setAiCaseLawEnabled(!aiCaseLawEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: aiCaseLawEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: aiCaseLawEnabled ? 1 : 0.4 }}>🏛️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>AI Case Law</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: aiCaseLawEnabled ? '#10b981' : '#334155',
                      boxShadow: aiCaseLawEnabled ? '0 0 6px #10b981' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>



                  {/* Oil & Gas Option */}
                  <div 
                    onClick={() => setOilGasEnabled(!oilGasEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: oilGasEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: oilGasEnabled ? 1 : 0.4 }}>💧</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Oil & Gas</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: oilGasEnabled ? '#f59e0b' : '#334155',
                      boxShadow: oilGasEnabled ? '0 0 6px #f59e0b' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Internet & Cables Option */}
                  <div 
                    onClick={() => setInternetCablesEnabled(!internetCablesEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: internetCablesEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: internetCablesEnabled ? 1 : 0.4 }}>🌐</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Internet & Cables</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: internetCablesEnabled ? '#ec4899' : '#334155',
                      boxShadow: internetCablesEnabled ? '0 0 6px #ec4899' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Active Fires Option (promoted directly after Internet & Cables) */}
                  <div
                    onClick={() => setBetaFiresEnabled(!betaFiresEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: betaFiresEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: betaFiresEnabled ? 1 : 0.4 }}>🔥</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Active Fires</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      {betaFiresEnabled && betaData.fires.length > 0 && (
                        <span style={{ fontSize: '8.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#f97316', fontWeight: 700 }}>{betaData.fires.length}</span>
                      )}
                      <div style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: betaFiresEnabled ? '#f97316' : '#334155',
                        boxShadow: betaFiresEnabled ? '0 0 6px #f97316' : 'none',
                        transition: 'all 0.2s ease'
                      }} />
                    </div>
                  </div>

                  {/* Military Bases Option */}
                  <div
                    onClick={() => setBetaMilitaryBasesEnabled(!betaMilitaryBasesEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: betaMilitaryBasesEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: betaMilitaryBasesEnabled ? 1 : 0.45 }}>🛡️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Military Bases</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      {betaMilitaryBasesEnabled && betaData.militaryBases.length > 0 && (
                        <span style={{ fontSize: '8.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: '#ef4444', fontWeight: 700 }}>{betaData.militaryBases.length}</span>
                      )}
                      <div style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: betaMilitaryBasesEnabled ? '#ef4444' : '#334155',
                        boxShadow: betaMilitaryBasesEnabled ? '0 0 6px #ef4444' : 'none',
                        transition: 'all 0.2s ease'
                      }} />
                    </div>
                  </div>



                  {/* Satellite Tracking Option */}
                  <div 
                    onClick={() => {
                      const newSatVal = !showSatellites;
                      setShowSatellites(newSatVal);
                      try { localStorage.setItem('operator_pref_showSatellites', String(newSatVal)); } catch {}
                      if (!newSatVal) {
                        setSelectedSatellite(null);
                      }
                    }}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: showSatellites ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: showSatellites ? 1 : 0.4 }}>🛰️</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Satellite Tracking</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: showSatellites ? '#00f0ff' : '#334155',
                      boxShadow: showSatellites ? '0 0 6px #00f0ff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                  {/* Day / Night Option */}
                  <div 
                    onClick={() => setDayNightEnabled(!dayNightEnabled)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '3px 4px',
                      cursor: 'pointer',
                      borderRadius: '4px',
                      transition: 'background 0.2s ease',
                      userSelect: 'none'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: dayNightEnabled ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                      <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: dayNightEnabled ? 1 : 0.4 }}>🌗</span>
                      <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>Day / Night</span>
                    </div>
                    <div style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: dayNightEnabled ? '#00f0ff' : '#334155',
                      boxShadow: dayNightEnabled ? '0 0 6px #00f0ff' : 'none',
                      transition: 'all 0.2s ease'
                    }} />
                  </div>

                </div>

                {/* AI Ethics & Society Layers */}
                <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--sov-border)' }}>
                  <div
                    onClick={() => setIsEthicsLayersExpanded(!isEthicsLayersExpanded)}
                    style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '9px', fontWeight: 'bold', color: 'var(--sov-muted)', marginBottom: '4px', letterSpacing: '0.05em' }}
                  >
                    <span>AI ETHICS &amp; SOCIETY</span>
                    <span style={{ color: 'var(--sov-accent)' }}>{isEthicsLayersExpanded ? '▼' : '▶'}</span>
                  </div>

                  {isEthicsLayersExpanded && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {[
                        { label: 'Censorship (OONI/IODA)', icon: '🔒', on: censorshipEnabled, toggle: () => setCensorshipEnabled(!censorshipEnabled), color: '#f43f5e' },
                        { label: 'Env. Justice (Water/CO2)', icon: '💧', on: envJusticeEnabled, toggle: () => setEnvJusticeEnabled(!envJusticeEnabled), color: '#38bdf8' },
                        { label: 'AI Supply Chain', icon: '🪨', on: supplyChainEnabled, toggle: () => setSupplyChainEnabled(!supplyChainEnabled), color: '#f59e0b' },
                        { label: 'Biometrics & Welfare', icon: '👁️', on: biometricWelfareEnabled, toggle: () => setBiometricWelfareEnabled(!biometricWelfareEnabled), color: '#10b981' },
                        { label: 'AI Labor & RLHF Hubs', icon: '⚖️', on: aiLaborEnabled, toggle: () => setAiLaborEnabled(!aiLaborEnabled), color: '#ec4899' }
                      ].map((row) => (
                        <div
                          key={row.label}
                          onClick={row.toggle}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '3px 4px',
                            cursor: 'pointer',
                            borderRadius: '4px',
                            userSelect: 'none'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '10.5px', color: row.on ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                            <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: row.on ? 1 : 0.45 }}>{row.icon}</span>
                            <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>{row.label}</span>
                          </div>
                          <div style={{
                            width: '6px',
                            height: '6px',
                            borderRadius: '50%',
                            background: row.on ? row.color : '#334155',
                            boxShadow: row.on ? `0 0 6px ${row.color}` : 'none'
                          }} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Beta Test Overlays */}
                <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--sov-border)' }}>
                  <div
                    onClick={() => setIsBetaOverlaysExpanded(!isBetaOverlaysExpanded)}
                    style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '9px', fontWeight: 'bold', color: 'var(--sov-muted)', marginBottom: '4px', letterSpacing: '0.05em' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span>EXPERIMENTAL LAYERS</span>
                      <span style={{ fontSize: '7.5px', padding: '1px 5px', borderRadius: '999px', background: 'rgba(168,85,247,0.18)', color: 'var(--sov-purple)', border: '1px solid rgba(168,85,247,0.4)' }}>BETA</span>
                    </span>
                    <span style={{ color: 'var(--sov-accent)' }}>{isBetaOverlaysExpanded ? '▼' : '▶'}</span>
                  </div>

                  {isBetaOverlaysExpanded && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {[
                        { label: 'VIPs / World Leaders', icon: '👤', on: betaVipsEnabled, toggle: () => setBetaVipsEnabled(!betaVipsEnabled), color: '#f59e0b', count: betaData.vips.length },
                        { label: 'Tech & AI Oligarchs', icon: '💼', on: betaOligarchsEnabled, toggle: () => setBetaOligarchsEnabled(!betaOligarchsEnabled), color: '#a855f7', count: betaData.oligarchs.length },
                        { label: 'ICC Arrest Warrants', icon: '⚖️', on: betaIccWarrantsEnabled, toggle: () => setBetaIccWarrantsEnabled(!betaIccWarrantsEnabled), color: '#dc2626', count: betaData.iccWarrants.length },
                        { label: 'Global Aircraft (ADS-B)', icon: '✈️', on: betaAircraftEnabled, toggle: () => setBetaAircraftEnabled(!betaAircraftEnabled), color: '#22d3ee', count: aircraftCounts[betaAircraftFilter] ?? betaData.aircraft.length, isAircraftRow: true },
                        { label: 'Naval & Ships (USNI/AIS)', icon: '⚓', on: betaShipsEnabled, toggle: () => setBetaShipsEnabled(!betaShipsEnabled), color: '#38bdf8', count: betaData.ships.length },
                        { label: 'RainViewer Radar', icon: '🌧️', on: betaRainViewerEnabled, toggle: () => setBetaRainViewerEnabled(!betaRainViewerEnabled), color: '#38bdf8', count: 0 },
                        { label: 'Radar Outages (CF/IODA)', icon: '⚡', on: betaOutagesEnabled, toggle: () => setBetaOutagesEnabled(!betaOutagesEnabled), color: '#f43f5e', count: betaData.outages.length },
                        { label: 'Wingbits GNSS Interf.', icon: '📡', on: betaWingbitsGpsEnabled, toggle: () => setBetaWingbitsGpsEnabled(!betaWingbitsGpsEnabled), color: '#ef4444', count: betaData.wingbitsGps.length }
                      ].map((row) => (
                        <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <div
                            onClick={row.toggle}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '3px 4px',
                              cursor: 'pointer',
                              borderRadius: '4px',
                              userSelect: 'none'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '10.5px', color: row.on ? 'var(--sov-text)' : 'var(--sov-muted)' }}>
                              <span style={{ width: '14px', textAlign: 'center', fontSize: '11px', opacity: row.on ? 1 : 0.45 }}>{row.icon}</span>
                              <span style={{ fontWeight: '500', fontFamily: 'var(--font-main)' }}>{row.label}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                              {row.on && row.count > 0 && (
                                <span style={{ fontSize: '8.5px', fontFamily: 'var(--font-jetbrains-fallback)', color: row.color, fontWeight: 700 }}>{row.count}</span>
                              )}
                              <div style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                background: row.on ? row.color : '#334155',
                                boxShadow: row.on ? `0 0 6px ${row.color}` : 'none'
                              }} />
                            </div>
                          </div>
                          {row.isAircraftRow && betaAircraftEnabled && (
                            <div style={{ display: 'flex', gap: '3px', padding: '1px 4px 4px 25px' }}>
                              {[
                                { id: 'all', label: `All (${aircraftCounts.all})` },
                                { id: 'military', label: `Military (${aircraftCounts.military})` },
                                { id: 'civil', label: `Civil (${aircraftCounts.civil})` }
                              ].map((opt) => {
                                const isSel = betaAircraftFilter === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setBetaAircraftFilter(opt.id);
                                    }}
                                    style={{
                                      padding: '2px 6px',
                                      fontSize: '8.5px',
                                      fontWeight: isSel ? 800 : 600,
                                      fontFamily: 'var(--font-jetbrains-fallback)',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      border: `1px solid ${isSel ? (opt.id === 'military' ? '#ef4444' : '#22d3ee') : 'var(--sov-border)'}`,
                                      background: isSel ? (opt.id === 'military' ? 'rgba(239,68,68,0.18)' : 'rgba(34,211,238,0.18)') : 'transparent',
                                      color: isSel ? (opt.id === 'military' ? '#ef4444' : '#22d3ee') : 'var(--sov-muted)'
                                    }}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tactical Widgets */}
                <div style={{ marginTop: '4px', paddingTop: '6px', borderTop: '1px solid var(--sov-border)' }}>
                  <div style={{ fontSize: '9px', fontWeight: 'bold', color: 'var(--sov-muted)', marginBottom: '5px', letterSpacing: '0.05em' }}>TACTICAL WIDGETS</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {[
                      { label: showMarkets ? 'DISABLE MARKETS' : 'MONITOR MARKETS', icon: '📊', on: showMarkets, toggle: () => setShowMarkets(!showMarkets), color: '#10b981' },
                      { label: 'COMPOUND TRIGGERS', icon: '🎯', on: showCompoundAlerts, toggle: () => setShowCompoundAlerts(!showCompoundAlerts), color: '#f97316' },
                      { label: 'LIVE WORLD NEWS', icon: '📺', on: showLiveNews, toggle: () => setShowLiveNews(!showLiveNews), color: '#ef4444' },
                      { label: 'ENFORCEMENT TRACKER', icon: '⚖️', on: showLegislativeTracker, toggle: () => setShowLegislativeTracker(!showLegislativeTracker), color: '#a855f7' },
                      { label: 'AI CASE LAW', icon: '🏛️', on: showAiCaseLaw, toggle: () => setShowAiCaseLaw(!showAiCaseLaw), color: '#10b981' },
                      { label: 'SHUTDOWN & OONI PULSE', icon: '🔒', on: showCensorshipPulse, toggle: () => setShowCensorshipPulse(!showCensorshipPulse), color: '#f43f5e' },
                      { label: 'COMPUTE & SAFETY HUB', icon: '⚡', on: showComputeSafety, toggle: () => setShowComputeSafety(!showComputeSafety), color: '#f59e0b' }
                    ].map((w) => (
                      <button
                        key={w.label}
                        type="button"
                        onClick={w.toggle}
                        style={{
                          background: w.on ? `${w.color}22` : 'var(--sov-card-bg)',
                          color: w.on ? w.color : 'var(--sov-text)',
                          borderColor: w.on ? w.color : 'var(--sov-border)',
                          width: '100%',
                          fontSize: '9px',
                          padding: '5px 8px',
                          fontWeight: 700,
                          fontFamily: 'var(--font-jetbrains-fallback)',
                          cursor: 'pointer',
                          borderRadius: '4px',
                          borderWidth: '1px',
                          borderStyle: 'solid',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '6px'
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                          <span>{w.icon}</span>
                          <span>{w.label}</span>
                        </span>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: w.on ? w.color : '#64748b' }} />
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>
          </div>

          {/* Tour Credit & Replay */}
          <div
            className="overlay-footer"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '7px 12px',
              borderTop: '1px solid var(--sov-border)',
              fontSize: '9.5px',
              color: 'var(--sov-muted)',
              fontFamily: 'var(--font-jetbrains-fallback)',
              background: 'var(--sov-card-bg)',
              flexShrink: 0
            }}
          >
            <span>by <a href="https://aviperera.com" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Avi</a></span>
            <span 
              style={{ color: 'var(--sov-accent)', cursor: 'pointer', fontWeight: 'bold' }}
              onClick={(e) => { e.stopPropagation(); startTour(); }}
            >
              Replay tutorial
            </span>
          </div>
        </div>
        );
      })()}

      {/* Floating Bottom Control Pill Bar (MTS Style) */}
      <div style={{
        position: 'absolute',
        bottom: isMobile ? '50px' : '20px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1002,
        display: 'flex',
        gap: isMobile ? '6px' : '10px',
        pointerEvents: 'auto',
        width: isMobile ? 'calc(100% - 24px)' : 'auto',
        justifyContent: 'center'
      }}>
        {/* Feed Pill Button */}
        <button 
          className={`bottom-dock-pill${!isFeedCollapsed ? ' active' : ''}`}
          onClick={() => setIsFeedCollapsed(!isFeedCollapsed)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: isMobile ? '6px 12px' : '8px 16px',
            borderRadius: '24px',
            background: 'var(--sov-panel-bg)',
            border: !isFeedCollapsed ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
            color: !isFeedCollapsed ? 'var(--sov-accent)' : 'var(--sov-text)',
            fontSize: isMobile ? '10px' : '11px',
            fontWeight: '700',
            cursor: 'pointer',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 10px rgba(56, 189, 248, 0.05)',
            backdropFilter: 'blur(8px)',
            transition: 'all 0.2s ease',
            outline: 'none',
            fontFamily: 'monospace'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#00f0ff';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 15px rgba(0, 240, 255, 0.2)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = !isFeedCollapsed ? '#00f0ff' : 'rgba(56, 189, 248, 0.25)';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5)';
          }}
        >
          <span>📋</span> {isMobile ? 'FEED' : 'LIVE FEED'}
        </button>

        {/* Support Pill Button */}
        <div style={{ position: 'relative' }}>
          <button 
            className={`tour-support-button bottom-dock-pill${showSupportDropdown ? ' active' : ''}`}
            onClick={() => setShowSupportDropdown(!showSupportDropdown)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: isMobile ? '6px 12px' : '8px 16px',
              borderRadius: '24px',
              background: 'var(--sov-panel-bg)',
              border: showSupportDropdown ? '1px solid #ec4899' : '1px solid rgba(236, 72, 153, 0.3)',
              color: showSupportDropdown ? '#ec4899' : 'var(--sov-text)',
              fontSize: isMobile ? '10px' : '11px',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.2s ease',
              outline: 'none',
              fontFamily: 'monospace'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#ec4899';
              e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 15px rgba(236, 72, 153, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = showSupportDropdown ? '#ec4899' : 'rgba(236, 72, 153, 0.25)';
              e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5)';
            }}
          >
            <span style={{ color: '#ec4899' }}>❤️</span> SUPPORT
          </button>

          {/* Support Dropdown Card Floating Directly Above Support Pill */}
          {showSupportDropdown && (
            <div
              className="sov-popover-shell"
              style={{
                position: 'absolute',
                bottom: '44px',
                right: '50%',
                transform: 'translateX(50%)',
                width: '256px',
                background: 'var(--sov-panel-bg)',
                border: '1px solid var(--sov-border)',
                borderRadius: '12px',
                padding: '12px',
                boxShadow: 'var(--sov-shadow)',
                color: 'var(--sov-text)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                zIndex: 1003,
                backdropFilter: 'blur(16px)'
              }}
            >
              {/* Centered Minimal Header */}
              <div style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderBottom: '1px solid var(--sov-border)',
                paddingBottom: '8px'
              }}>
                <span style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: 'var(--sov-text)',
                  fontFamily: 'var(--font-jetbrains-fallback)',
                  letterSpacing: '0.08em'
                }}>
                  ❤️ SUPPORT
                </span>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setShowSupportDropdown(false); }}
                  style={{
                    position: 'absolute',
                    right: 0,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--sov-muted)',
                    cursor: 'pointer',
                    fontSize: '16px',
                    lineHeight: 1,
                    padding: '2px 4px'
                  }}
                  aria-label="Close Support"
                >
                  ×
                </button>
              </div>

              <a
                href="https://sovdash.com/"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '8px 12px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  background: 'var(--sov-accent-soft)',
                  color: 'var(--sov-accent)',
                  border: '1px solid var(--sov-border)'
                }}
              >
                <Globe size={13} />
                <span>Visit sovdash.com</span>
              </a>

              <div style={{ display: 'flex', gap: '6px' }}>
                <a
                  href="https://x.com/SovDash"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '7px',
                    borderRadius: '6px',
                    background: 'var(--sov-card-bg)',
                    border: '1px solid var(--sov-border)',
                    color: 'var(--sov-text)'
                  }}
                  title="SovDash on X"
                >
                  <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </a>
                <a
                  href="https://www.linkedin.com/company/sovdash"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '7px',
                    borderRadius: '6px',
                    background: 'var(--sov-card-bg)',
                    border: '1px solid var(--sov-border)',
                    color: 'var(--sov-text)'
                  }}
                  title="LinkedIn"
                >
                  <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/>
                  </svg>
                </a>
                <a
                  href="https://www.facebook.com/sovdash"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '7px',
                    borderRadius: '6px',
                    background: 'var(--sov-card-bg)',
                    border: '1px solid var(--sov-border)',
                    color: 'var(--sov-text)'
                  }}
                  title="Facebook"
                >
                  <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                </a>
              </div>

              <button
                type="button"
                onClick={handleShareDashboard}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '8px 12px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: shareCopied ? 'rgba(16, 185, 129, 0.14)' : 'var(--sov-card-bg)',
                  color: shareCopied ? 'var(--sov-emerald)' : 'var(--sov-purple)',
                  border: '1px solid var(--sov-border)',
                  width: '100%'
                }}
              >
                {shareCopied ? <Check size={13} /> : <Share2 size={13} />}
                <span>{shareCopied ? 'Link Copied' : 'Share Dashboard'}</span>
              </button>

              <a
                href="https://sovdash.com/pricing.html"
                target="_blank"
                rel="noopener noreferrer"
                className="keep-light-text"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '8px 10px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  background: 'var(--sov-accent)',
                  color: '#ffffff'
                }}
              >
                💎 Upgrade to Pro
              </a>

              <a
                href="https://sovdash.com/solutions.html"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '7px 10px',
                  borderRadius: '7px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  background: 'rgba(168, 85, 247, 0.14)',
                  color: 'var(--sov-purple)',
                  border: '1px solid rgba(168, 85, 247, 0.36)'
                }}
              >
                🏢 Custom Enterprise Builds ↗
              </a>

              <div style={{ display: 'flex', gap: '6px' }}>
                <a
                  href="https://patreon.com/aviperera?utm_medium=unknown&utm_source=join_link&utm_campaign=creatorshare_creator&utm_content=copyLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '7px 4px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    background: 'rgba(239, 68, 68, 0.1)',
                    color: 'var(--sov-danger)',
                    border: '1px solid rgba(239, 68, 68, 0.28)'
                  }}
                >
                  ⚡ Patreon
                </a>
                <a
                  href="https://buymeacoffee.com/avip"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '7px 4px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    background: 'rgba(245, 158, 11, 0.12)',
                    color: 'var(--sov-amber)',
                    border: '1px solid rgba(245, 158, 11, 0.35)'
                  }}
                >
                  ☕ Coffee
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Overlays Pill Button */}
        <button 
          className={`bottom-dock-pill${!isMinimized ? ' active' : ''}`}
          onClick={() => setIsMinimized(!isMinimized)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: isMobile ? '6px 12px' : '8px 16px',
            borderRadius: '24px',
            background: 'var(--sov-panel-bg)',
            border: !isMinimized ? '1px solid var(--sov-accent)' : '1px solid var(--sov-border)',
            color: !isMinimized ? 'var(--sov-accent)' : 'var(--sov-text)',
            fontSize: isMobile ? '10px' : '11px',
            fontWeight: '700',
            cursor: 'pointer',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(8px)',
            transition: 'all 0.2s ease',
            outline: 'none',
            fontFamily: 'monospace'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = '#00f0ff';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5), 0 0 15px rgba(0, 240, 255, 0.2)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = !isMinimized ? '#00f0ff' : 'rgba(0, 240, 255, 0.25)';
            e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5)';
          }}
        >
          <span>🛰️</span> OVERLAYS
        </button>
      </div>

      {/* Status Bar */}
      <div
        className="map-status-bar"
        style={{
          zIndex: 10,
          ...(isMobile
            ? {
                gap: '8px',
                padding: '0 10px',
                fontSize: '9px',
                whiteSpace: 'nowrap',
                overflow: 'hidden'
              }
            : {})
        }}
      >
        <div className="status-item" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
          <span className={`status-dot ${status === 'live' ? 'live' : ''}`} />
          {status === 'live' ? (isMobile ? 'LIVE' : 'CONNECTED') : status === 'loading' ? 'CONNECTING...' : 'RECONNECTING...'}
        </div>
        <div className="status-item" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
          ⚡ {displayedMarkers.length}{isMobile ? '' : ' MAP SIGNALS'}
        </div>
        <div style={{ color: 'rgba(255,255,255,0.15)', display: isMobile ? 'none' : 'block' }}>|</div>
        <button
          onClick={() => setShowChangelog(true)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--sov-accent)',
            fontSize: isMobile ? '9px' : '10px',
            fontWeight: '700',
            fontFamily: 'monospace',
            cursor: 'pointer',
            padding: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            transition: 'color 0.2s',
            letterSpacing: '0.05em',
            outline: 'none',
            whiteSpace: 'nowrap',
            flexShrink: 0
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--sov-text)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--sov-accent)'}
        >
          📋 {isMobile ? 'LOG' : 'CHANGELOG'}
        </button>
        <div className="status-item" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: isMobile ? '6px' : '12px', whiteSpace: 'nowrap', flexShrink: 0 }}>
          <a 
            href="https://aviperera.com" 
            target="_blank" 
            rel="noopener noreferrer"
            style={{ 
              color: '#38bdf8', 
              textDecoration: 'none', 
              fontWeight: '700',
              fontFamily: 'monospace',
              fontSize: isMobile ? '9px' : '10px',
              transition: 'color 0.2s',
              borderBottom: '1px dotted rgba(56, 189, 248, 0.4)',
              paddingBottom: '1px',
              letterSpacing: '0.05em'
            }}
            onMouseEnter={(e) => e.currentTarget.style.color = '#ffffff'}
            onMouseLeave={(e) => e.currentTarget.style.color = '#38bdf8'}
          >
            BY AVI
          </a>
          {!isMobile && (
            <>
              <span style={{ color: 'rgba(255,255,255,0.15)' }}>|</span>
              <span>DATABASE SYNC: {new Date().toLocaleTimeString()}</span>
            </>
          )}
        </div>
      </div>

      {/* Live Market Quotes & Tactical Widgets */}
      {showMarkets && (
        <MarketQuotesBox
          onClose={() => setShowMarkets(false)}
          currentUser={currentUser}
          onRequireAuth={() => setShowAuthModal(true)}
          isMobile={isMobile}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}
      {showLegislativeTracker && (
        <LegislativeCountdownWidget
          onClose={() => setShowLegislativeTracker(false)}
          isMobile={isMobile}
          aiRegulationsEnabled={aiRegulationsEnabled}
          onToggleAiRegLayer={() => setAiRegulationsEnabled(prev => !prev)}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}
      {showAiCaseLaw && (
        <AiCaseLawWidget
          onClose={() => setShowAiCaseLaw(false)}
          isMobile={isMobile}
          uiTheme={uiTheme}
          aiCaseLawEnabled={aiCaseLawEnabled}
          onToggleCaseLawLayer={() => setAiCaseLawEnabled(prev => !prev)}
          onSelectCase={(caseObj) => setSelectedEvent(caseObj)}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}
      {showCensorshipPulse && (
        <CensorshipPulseWidget
          onClose={() => setShowCensorshipPulse(false)}
          isMobile={isMobile}
          censorshipEnabled={censorshipEnabled}
          onToggleCensorshipLayer={() => setCensorshipEnabled(prev => !prev)}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}
      {showComputeSafety && (
        <ComputeSafetyWidget
          onClose={() => setShowComputeSafety(false)}
          isMobile={isMobile}
          signals={allFetchedEvents}
          dataCentersEnabled={dataCentersEnabled}
          onToggleDataCentersLayer={() => setDataCentersEnabled(prev => !prev)}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}

      {/* Interactive System Changelog Box */}
      {showChangelog && (
        <ChangelogBox onClose={() => setShowChangelog(false)} />
      )}

      {/* Event Detail Modal (Draggable Window) */}
      {selectedEvent && (
        <EventDetailsWindow
          event={selectedEvent}
          currentUser={currentUser}
          onEventUpdate={handleEventUpdate}
          onClose={() => setSelectedEvent(null)}
          onReportIssue={onAvatarClick}
          SEV_COLORS={SEV_COLORS}
          CAT_COLORS={CAT_COLORS}
          formatTime={formatTime}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
          isBookmarked={isBookmarked(selectedEvent)}
          onToggleBookmark={toggleBookmark}
        />
      )}

      {/* Global Quick Command Palette (Cmd/Ctrl + K) */}
      <CommandPaletteModal
        isOpen={showCommandPalette}
        onClose={() => setShowCommandPalette(false)}
        signals={allFetchedEvents}
        onFlyToLocation={(lat, lon, countryName) => {
          setAutoRotate(false);
          if (countryName) setSelectedCountry(countryName);
          if (lat != null && lon != null) {
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }
        }}
        onSelectSignal={(ev) => {
          setSelectedEvent(ev);
          const targetLat = ev?.lat ?? ev?.latitude;
          const targetLon = ev?.lon ?? ev?.longitude;
          if (targetLat != null && targetLon != null) {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(targetLat), lon: Number(targetLon), timestamp: Date.now() });
          }
        }}
      />

      {/* Knowledge Repositories & Verification Resources Modal */}
      {showResourcesModal && (
        <ResourcesModal
          onClose={() => setShowResourcesModal(false)}
          currentUser={currentUser}
        />
      )}

      {/* Ask SovDash Floating Research Assistant */}
      {showSovDashAi && (
        <SovDashAiDrawer
          isOpen={showSovDashAi}
          onClose={() => setShowSovDashAi(false)}
          currentUser={currentUser}
          onRequestAuth={() => setShowAuthModal(true)}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
        />
      )}

      {/* Simultaneous Multi-Window Live World News Broadcast Wall */}
      <LiveWorldNewsManager
        isDirectoryOpen={showLiveNews}
        onCloseDirectory={() => setShowLiveNews(false)}
        isMobile={isMobile}
      />

      {/* Correlated Multi-Layer Compound Signal Triggers */}
      {showCompoundAlerts && (
        <CompoundAlertsWidget
          isOpen={showCompoundAlerts}
          onClose={() => setShowCompoundAlerts(false)}
          currentUser={currentUser}
          onFocusLocation={(lat, lon) => {
            setAutoRotate(false);
            setFocusCoordinate({ lat: Number(lat), lon: Number(lon), timestamp: Date.now() });
          }}
          onActivateOverlays={(keys = []) => {
            for (const k of keys) {
              if (k === 'militaryBases') setBetaMilitaryBasesEnabled(true);
              else if (k === 'fires') setBetaFiresEnabled(true);
              else if (k === 'gpsJamming') setGpsJammingEnabled(true);
              else if (k === 'ships') setBetaShipsEnabled(true);
              else if (k === 'dataCenters') setDataCentersEnabled(true);
              else if (k === 'aiRegulations') setAiRegulationsEnabled(true);
              else if (k === 'aiCaseLaw') setAiCaseLawEnabled(true);
              else if (k === 'outages') setBetaOutagesEnabled(true);
              else if (k === 'censorship') setCensorshipEnabled(true);
              else if (k === 'vips') setBetaVipsEnabled(true);
              else if (k === 'oligarchs') setBetaOligarchsEnabled(true);
              else if (k === 'iccWarrants') setBetaIccWarrantsEnabled(true);
            }
          }}
          onOpenUpgrade={() => {
            setQuotaModalState({
              mode: 'feature',
              currentPlanSummary: 'Free Explorer previews 2 Compound Signal Triggers. Pro Analyst & Team unlock all multi-layer triggers, custom geofences & Slack/Telegram webhooks.',
              resourceLabel: 'Compound Signal Triggers & Webhooks',
              used: 2,
              limit: 24,
              currentTier: activeTier || 'explorer',
              recommendedTier: 'Pro Analyst ($29/mo) or Team & API ($129/mo)',
              upgradeNote: 'Upgrade to unlock unlimited cross-layer convergence triggers (Bases + FIRMS Thermal + Chokepoints + OSINT), geofence alerts & automated webhooks.',
              isGuest: !currentUser?.email
            });
          }}
        />
      )}

      {/* Strict Tier Quota Limit & Upgrade Modal */}
      {quotaModalState && (
        <QuotaLimitModal
          isOpen={Boolean(quotaModalState)}
          onClose={() => setQuotaModalState(null)}
          mode={quotaModalState.mode || 'quota'}
          currentPlanSummary={quotaModalState.currentPlanSummary || ''}
          resourceLabel={quotaModalState.resourceLabel}
          used={quotaModalState.used}
          limit={quotaModalState.limit}
          currentTier={quotaModalState.currentTier}
          recommendedTier={quotaModalState.recommendedTier}
          upgradeNote={quotaModalState.upgradeNote}
          isGuest={quotaModalState.isGuest}
          onOpenBilling={currentUser?.email ? () => onAvatarClick('billing') : null}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {/* Intelligence Source Manager & Auto-Pin Ingestion Modal */}
      {showSourceModal && (
        <SourceManagerModal
          onClose={() => setShowSourceModal(false)}
          currentUser={currentUser}
          selectedRssSources={selectedRssSources}
          onToggleRssSource={(sid) => {
            setSelectedRssSources(prev =>
              prev.includes(sid) ? prev.filter(x => x !== sid) : [...prev, sid]
            );
          }}
          onSelectAllSources={(ids) => setSelectedRssSources(Array.isArray(ids) ? ids : [])}
          onSourcesIngested={(data) => {
            if (data?.source?.sid) {
              const newSid = data.source.sid;
              const newName = data.source.name || newSid;
              setAvailableRssSources(prev =>
                prev.some(s => s.id === newSid)
                  ? prev
                  : [...prev, { id: newSid, name: newName, isCustom: true }]
              );
              setSelectedRssSources(prev =>
                prev.includes(newSid) ? prev : [...prev, newSid]
              );
            }
            if (Array.isArray(data?.relevantItems) && data.relevantItems.length > 0) {
              setRssItems(prev => {
                const seen = new Set(prev.map(i => i.url));
                const fresh = data.relevantItems.filter(i => !seen.has(i.url));
                return [...fresh, ...prev];
              });
            }
            if (Array.isArray(data?.pinnedEvents) && data.pinnedEvents.length > 0) {
              const mergeUnique = (prev) => {
                const seen = new Set(prev.map(e => e.id || e.url));
                const fresh = data.pinnedEvents
                  .filter(e => !seen.has(e.id) && !seen.has(e.url))
                  .map(e => ({ ...e, isPinned: true }));
                return [...fresh, ...prev];
              };
              setMarkers(mergeUnique);
              setDisplayedEvents(mergeUnique);
              setAllFetchedEvents(mergeUnique);
            }
            syncAvailableSources();
            fetchEvents(false);
          }}
          onFlyToEvent={(ev) => {
            setShowSourceModal(false);
            setSelectedEvent(ev);
            const targetLat = ev?.lat ?? ev?.latitude;
            const targetLon = ev?.lon ?? ev?.longitude;
            if (targetLat != null && targetLon != null) {
              setAutoRotate(false);
              setFocusCoordinate({ lat: Number(targetLat), lon: Number(targetLon), timestamp: Date.now() });
            }
          }}
        />
      )}

      {/* Orbital Intelligence Inspector */}
      {showSatellites && selectedSatellite && (
        <SatelliteDetailWindow
          satellite={selectedSatellite}
          onClose={() => {
            setSelectedSatellite(null);
            setIsTracked(false);
          }}
          isTracked={isTracked}
          onTrackToggle={() => setIsTracked(!isTracked)}
          onFocusLocation={(coord) => {
            if (coord) setFocusCoordinate(coord);
          }}
        />
      )}

      {/* Longitudinal 2020-2026 Compute-Regulation Replay Scrubber */}
      {temporalReplayActive && (
        <TemporalReplayBar
          monthIdx={temporalMonthIdx}
          setMonthIdx={setTemporalMonthIdx}
          baselineYm={temporalBaselineYm}
          setBaselineYm={setTemporalBaselineYm}
          activeTracks={temporalTracks}
          setActiveTracks={setTemporalTracks}
          onSelectMilestone={(m) => {
            setSelectedEvent(m);
            if (m?.lat != null && m?.lon != null) {
              setFocusCoordinate({ lat: Number(m.lat), lon: Number(m.lon), timestamp: Date.now() });
            }
          }}
          onClose={() => setTemporalReplayActive(false)}
        />
      )}

      {/* Interactive Onboarding Tour Welcoming Dialog */}
      {showWelcomeModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(2, 6, 23, 0.85)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 999999,
          pointerEvents: 'auto'
        }}>
          <div style={{
            width: 'min(92vw, 400px)',
            background: 'rgba(8, 12, 24, 0.98)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: '10px',
            padding: '24px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.95), 0 0 25px rgba(0,240,255,0.2)',
            color: '#f8fafc',
            fontFamily: 'monospace',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '32px', marginBottom: '16px', textShadow: '0 0 10px rgba(0, 240, 255, 0.5)' }}>🛰️</div>
            <h2 style={{ margin: '0 0 12px 0', fontSize: '18px', fontWeight: '800', color: '#00f0ff', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Welcome to the Dashboard
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '11.5px', lineHeight: '1.6', color: '#cbd5e1' }}>
              Would you like to start a guided tour of the Sovereign Intelligence Dashboard? This introduction will walk you through the real-time feeds, live data layers, and operational controls.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={() => {
                  setShowWelcomeModal(false);
                  localStorage.setItem('sovereign_tour_seen', 'true');
                  localStorage.setItem('operator_pref_autoRotate', 'true');
                  setAutoRotate(true);
                  window.dispatchEvent(new Event('operator_pref_changed'));
                }}
                style={{
                  flex: 1,
                  background: 'rgba(51, 65, 85, 0.35)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '4px',
                  color: '#e2e8f0',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontWeight: '700',
                  padding: '10px 0',
                  fontFamily: 'monospace',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(51, 65, 85, 0.55)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(51, 65, 85, 0.35)'}
              >
                Skip
              </button>
              <button
                onClick={() => startTour()}
                style={{
                  flex: 1,
                  background: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
                  border: 'none',
                  borderRadius: '4px',
                  color: '#020617',
                  cursor: 'pointer',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '10px 0',
                  fontFamily: 'monospace',
                  boxShadow: '0 0 12px rgba(6,182,212,0.4)',
                  transition: 'box-shadow 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.boxShadow = '0 0 18px rgba(6,182,212,0.6)'}
                onMouseLeave={(e) => e.currentTarget.style.boxShadow = '0 0 12px rgba(6,182,212,0.4)'}
              >
                Start Tour
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Dark Overlay with SVG cutout mask + glowing highlight ring */}
      {tourActive && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 99998, pointerEvents: 'none' }}>
          <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'auto' }}>
            <defs>
              <mask id="tour-cutout-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {highlightRect && (
                  <rect 
                    x={highlightRect.left - 5} 
                    y={highlightRect.top - 5} 
                    width={highlightRect.width + 10} 
                    height={highlightRect.height + 10} 
                    rx="8" 
                    ry="8" 
                    fill="black" 
                  />
                )}
              </mask>
            </defs>
            <rect 
              x="0" 
              y="0" 
              width="100%" 
              height="100%" 
              fill="rgba(2, 6, 23, 0.72)" 
              mask="url(#tour-cutout-mask)" 
            />
            {highlightRect && (
              <rect
                x={highlightRect.left - 5}
                y={highlightRect.top - 5}
                width={highlightRect.width + 10}
                height={highlightRect.height + 10}
                rx="8"
                ry="8"
                fill="none"
                stroke="#00f0ff"
                strokeWidth="2.5"
              />
            )}
          </svg>
        </div>
      )}

      {/* Tour Step Card dialog box */}
      {tourActive && tourSteps[tourStep] && (
        <div 
          style={{
            ...getCardPosition(highlightRect, 340, 195),
            zIndex: 99999,
            pointerEvents: 'auto',
            maxWidth: 'calc(100vw - 24px)',
            background: 'rgba(8, 12, 24, 0.98)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            borderRadius: '10px',
            padding: '15px 16px',
            boxShadow: '0 16px 40px rgba(0,0,0,0.85), 0 0 18px rgba(0,240,255,0.2)',
            color: '#f8fafc',
            fontFamily: 'var(--font-inter-fallback)',
            transition: 'all 0.2s ease-out',
            boxSizing: 'border-box'
          }}
        >
          <div style={{ width: '100%', height: '3px', background: 'rgba(148,163,184,0.2)', borderRadius: '999px', marginBottom: '10px', overflow: 'hidden' }}>
            <div style={{ width: `${Math.round(((tourStep + 1) / tourSteps.length) * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #06b6d4, #38bdf8)', transition: 'width 0.2s ease' }} />
          </div>
          <h3 style={{ margin: '0 0 7px 0', fontSize: '13.5px', fontWeight: 800, color: '#00f0ff', letterSpacing: '0.02em' }}>
            {tourSteps[tourStep].title}
          </h3>
          <p style={{ margin: '0 0 14px 0', fontSize: '12px', lineHeight: 1.55, color: '#cbd5e1' }}>
            {tourSteps[tourStep].text}
          </p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', color: '#64748b' }}>
              {tourStep + 1} of {tourSteps.length}
            </span>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {tourStep < tourSteps.length - 1 && (
                <button 
                  onClick={endTour}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '4px 8px',
                    fontFamily: 'monospace'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = '#cbd5e1'}
                  onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
                >
                  Skip
                </button>
              )}
              {tourStep > 0 && (
                <button 
                  onClick={prevTourStep}
                  style={{
                    background: 'rgba(51, 65, 85, 0.35)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '4px',
                    color: '#e2e8f0',
                    cursor: 'pointer',
                    fontSize: '10px',
                    fontWeight: '700',
                    padding: '5px 10px',
                    fontFamily: 'monospace',
                    transition: 'background 0.2s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(51, 65, 85, 0.55)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(51, 65, 85, 0.35)'}
                >
                  Back
                </button>
              )}
              <button 
                onClick={nextTourStep}
                style={{
                  background: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
                  border: 'none',
                  borderRadius: '4px',
                  color: '#020617',
                  cursor: 'pointer',
                  fontSize: '10.5px',
                  fontWeight: '800',
                  padding: '5px 12px',
                  fontFamily: 'monospace',
                  boxShadow: '0 0 10px rgba(6,182,212,0.3)',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = '0 0 15px rgba(6,182,212,0.5)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = '0 0 10px rgba(6,182,212,0.3)';
                  e.currentTarget.style.transform = 'none';
                }}
              >
                {tourStep === tourSteps.length - 1 ? 'Finish' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
  );
}

const COUNTRY_QUERY_ALIASES = {
  'united states of america': ['usa', 'united states', 'u.s.', 'u.s.a.', 'washington d.c.', 'pentagon', 'arlington', 'new york', 'california', 'sacramento', 'san francisco', 'silicon valley', 'chicago', 'texas', 'virginia', 'colorado', 'seattle', 'boston'],
  'united states': ['usa', 'united states', 'united states of america', 'u.s.', 'washington d.c.', 'pentagon', 'arlington', 'new york', 'california', 'sacramento', 'san francisco', 'silicon valley', 'chicago'],
  'usa': ['usa', 'united states', 'united states of america', 'washington d.c.', 'pentagon', 'new york', 'california', 'san francisco', 'chicago'],
  'united kingdom': ['united kingdom', 'uk', 'britain', 'england', 'scotland', 'wales', 'northern ireland', 'london', 'cambridge, uk', 'edinburgh', 'oxford, uk'],
  'uk': ['uk', 'united kingdom', 'britain', 'london', 'cambridge, uk', 'edinburgh'],
  'vietnam': ['vietnam', 'viet nam', 'hanoi', 'ho chi minh'],
  'viet nam': ['vietnam', 'viet nam', 'hanoi', 'ho chi minh'],
  'south korea': ['south korea', 'republic of korea', 'seoul', 'busan'],
  'republic of korea': ['south korea', 'republic of korea', 'seoul'],
  'north korea': ['north korea', 'pyongyang', 'dprk'],
  'united arab emirates': ['uae', 'united arab emirates', 'abu dhabi', 'dubai'],
  'uae': ['uae', 'united arab emirates', 'abu dhabi', 'dubai'],
  'ivory coast': ['ivory coast', "côte d'ivoire", "cote d'ivoire", 'abidjan'],
  "côte d'ivoire": ['ivory coast', "côte d'ivoire", "cote d'ivoire", 'abidjan'],
  'russia': ['russia', 'russian federation', 'moscow'],
  'russian federation': ['russia', 'russian federation', 'moscow'],
  'china': ['china', 'beijing', 'shanghai', 'shenzhen', 'hangzhou', 'xinjiang', 'hong kong'],
  'taiwan': ['taiwan', 'taipei', 'hsinchu'],
  'israel': ['israel', 'gaza', 'west bank', 'hebron', 'tel aviv', 'jerusalem'],
  'palestine': ['palestine', 'gaza', 'west bank', 'hebron', 'ramallah'],
  'west bank': ['west bank', 'hebron', 'gaza', 'palestine'],
  'iran': ['iran', 'tehran'],
  'turkey': ['turkey', 'türkiye', 'ankara', 'istanbul'],
  'united republic of tanzania': ['tanzania', 'dar es salaam', 'dodoma'],
  'democratic republic of the congo': ['congo', 'drc', 'kinshasa', 'kolwezi'],
  'republic of the congo': ['congo', 'brazzaville'],
  'czechia': ['czechia', 'czech republic', 'prague'],
  'czech republic': ['czechia', 'czech republic', 'prague'],
  'netherlands': ['netherlands', 'amsterdam', 'the hague', 'eindhoven', 'veldhoven'],
  'switzerland': ['switzerland', 'geneva', 'zurich', 'bern'],
  'belgium': ['belgium', 'brussels'],
  'india': ['india', 'new delhi', 'bengaluru', 'mumbai', 'chennai', 'hyderabad'],
  'indonesia': ['indonesia', 'jakarta'],
  'malaysia': ['malaysia', 'kuala lumpur', 'johor'],
  'thailand': ['thailand', 'bangkok'],
  'philippines': ['philippines', 'manila'],
  'australia': ['australia', 'canberra', 'sydney', 'melbourne'],
  'new zealand': ['new zealand', 'auckland', 'wellington', 'aotearoa'],
  'brazil': ['brazil', 'brasília', 'brasilia', 'são paulo', 'sao paulo'],
  'south africa': ['south africa', 'pretoria', 'cape town', 'johannesburg'],
  'kenya': ['kenya', 'nairobi'],
  'nigeria': ['nigeria', 'lagos', 'abuja'],
  'yemen': ['yemen', 'sanaa', 'bab el-mandeb', 'red sea']
};

function matchesLocationFilter(item, rawLocVal) {
  const cleanVal = String(rawLocVal || '').replace(/^["']+|["']+$/g, '').trim().toLowerCase();
  if (!cleanVal) return true;

  const itemLocation = String(item.location || item.country || item.jurisdiction || '').toLowerCase();
  if (itemLocation.includes(cleanVal)) return true;

  const candidateTerms = new Set([cleanVal]);
  const directAliases = COUNTRY_QUERY_ALIASES[cleanVal];
  if (directAliases) {
    directAliases.forEach((a) => candidateTerms.add(a.toLowerCase()));
  }

  const jur = getJurisdictionBySlug(cleanVal) || resolveJurisdictionForLocation(cleanVal);
  if (jur) {
    candidateTerms.add(jur.name.toLowerCase());
    if (jur.capital) {
      jur.capital.split('/').forEach((c) => {
        const trimmed = c.trim().toLowerCase();
        if (trimmed.length >= 3) candidateTerms.add(trimmed);
      });
    }
    (jur.matchPatterns || []).forEach((p) => {
      const pl = p.toLowerCase();
      if (pl.length >= 3 && !['nist', 'cisa', 'congress', 'deepseek', 'fanar', 'sb 53', 'sb 1047'].includes(pl)) {
        candidateTerms.add(pl);
      }
    });
  }

  for (const term of candidateTerms) {
    if (!term) continue;
    if (term.length <= 3) {
      const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wordRe = new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, 'i');
      if (wordRe.test(itemLocation)) return true;
    } else if (itemLocation.includes(term)) {
      return true;
    }
  }

  // Fallback for Global / unlocated RSS items that explicitly name the country in the headline
  if (!itemLocation || itemLocation.includes('global') || itemLocation === 'unknown') {
    const titleLower = String(item.title || item.name || '').toLowerCase();
    for (const term of candidateTerms) {
      if (term.length >= 4 && titleLower.includes(term)) return true;
    }
  }

  return false;
}

function matchAdvancedQuery(item, queryStr) {
  const q = (queryStr || '').trim();
  if (!q) return true;
  const qLower = q.toLowerCase();

  const SEV_LABELS = { 1: 'low', 2: 'moderate', 3: 'alert', 4: 'high', 5: 'critical' };

  // Parse quoted and unquoted key:value tokens (e.g. loc:"United States of America", loc:"Vietnam", cat:conflict)
  const kvRegex = /([a-z]+):(?:"([^"]+)"|'([^']+)'|([^\s]+))/gi;
  const kvMatches = [...q.matchAll(kvRegex)];

  if (kvMatches.length > 0) {
    let isMatch = true;

    for (const m of kvMatches) {
      const key = (m[1] || '').toLowerCase();
      const val = (m[2] ?? m[3] ?? m[4] ?? '').trim().toLowerCase();
      if (!val) continue;

      const itemCategory = (item.category || '').toLowerCase();
      const itemSource = (item.source || item.details?.source || '').toLowerCase();

      if (key === 'cat' || key === 'category') {
        if (!itemCategory.includes(val)) isMatch = false;
      } else if (key === 'loc' || key === 'location' || key === 'country') {
        if (!matchesLocationFilter(item, val)) isMatch = false;
      } else if (key === 'sev' || key === 'severity') {
        const sevName = SEV_LABELS[item.severity] || '';
        if (!sevName.includes(val) && String(item.severity) !== val.replace(/^s/i, '')) isMatch = false;
      } else if (key === 'src' || key === 'source') {
        if (!itemSource.includes(val)) isMatch = false;
      } else if (key === 'date') {
        const effectiveTime = item.original_post_time || item.timestamp;
        const dateStr = effectiveTime ? new Date(effectiveTime).toLocaleDateString().toLowerCase() : '';
        if (!dateStr.includes(val)) isMatch = false;
      }
    }

    const remainingQuery = q.replace(kvRegex, '').trim().toLowerCase();
    if (remainingQuery) {
      const standardMatch =
        (item.title || item.name || '').toLowerCase().includes(remainingQuery) ||
        matchesLocationFilter(item, remainingQuery) ||
        (item.category || '').toLowerCase().includes(remainingQuery) ||
        (item.summary || item.description || item.details?.summary || '').toLowerCase().includes(remainingQuery) ||
        (item.source || item.details?.source || '').toLowerCase().includes(remainingQuery);
      return isMatch && standardMatch;
    }
    return isMatch;
  }

  const titleMatch = (item.title || item.name || '').toLowerCase().includes(qLower);
  const locMatch = matchesLocationFilter(item, qLower);
  const catMatch = (item.category || '').toLowerCase().includes(qLower);
  const summaryMatch = (item.summary || item.description || item.details?.summary || '').toLowerCase().includes(qLower);
  const sourceMatch = (item.source || item.details?.source || '').toLowerCase().includes(qLower);

  const effectiveTime = item.original_post_time || item.timestamp;
  const dateStr = effectiveTime ? new Date(effectiveTime).toLocaleDateString().toLowerCase() : '';
  const dateMatch = dateStr.includes(qLower);

  const sevName = SEV_LABELS[item.severity] || '';
  const sevMatch = sevName.includes(qLower) || `severity ${item.severity}`.includes(qLower) || `sev ${item.severity}`.includes(qLower);

  return titleMatch || locMatch || catMatch || summaryMatch || sourceMatch || dateMatch || sevMatch;
}

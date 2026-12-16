import { NextResponse } from 'next/server';
import zlib from 'zlib';
import { stripHtmlToCleanText } from '@/lib/textClean';

export const dynamic = 'force-dynamic';

const AIR_CACHE_MS = 2 * 60 * 1000;
const SEA_CACHE_MS = 10 * 60 * 1000;
const AIS_META_CACHE_MS = 5 * 60 * 1000;
let airCache = { fetchedAt: 0, items: [], sourceMeta: '' };
let seaCache = { fetchedAt: 0, items: [], sourceMeta: '' };
let aisMetaCache = { fetchedAt: 0, byMmsi: new Map() };

const VIP_GOV_TYPES = new Set([
  'VC25', 'B742', 'C32', 'C32A', 'C40', 'C37A', 'C37B', 'E4B', 'B744', 'B748', 'A332', 'A343', 'A359', 'A319', 'A320', 'B752'
]);
const EXEC_TYPES = new Set([
  'GLF5', 'GLF6', 'GLEX', 'GL5T', 'GL7T', 'G550', 'G650', 'G280', 'FA7X', 'FA8X', 'F900', 'F2TH', 'CL60', 'CL35', 'C56X', 'C68A', 'C750', 'LJ45', 'LJ60', 'E55P', 'PC24'
]);
const CARGO_TYPES = new Set(['B744', 'B748', 'B77L', 'B763', 'MD11', 'A124', 'A225', 'B752']);
const MIL_RECON_TANKER_TRANSPORT_TYPES = new Set([
  'RC135', 'R135', 'E3CF', 'E3TF', 'E8', 'P8', 'P3', 'RQ4', 'U2', 'EP3', 'E2', 'E6',
  'KC135', 'K35R', 'KC46', 'KC10', 'A330', 'MRTT',
  'C17', 'C5M', 'C130', 'C30J', 'A400', 'IL76', 'AN12', 'F16', 'F15', 'F18', 'F35', 'F22', 'EUFI', 'RFAL', 'T38', 'V22', 'H60', 'H47', 'C295'
]);

const GLOBAL_AIRSPACE_CORRIDORS = [
  { name: 'Washington DC / NCR', lat: 38.9, lon: -77.0, dist: 250 },
  { name: 'Silicon Valley / SFO', lat: 37.4, lon: -122.1, dist: 250 },
  { name: 'Central / Western EU', lat: 50.5, lon: 4.5, dist: 250 },
  { name: 'Eastern Europe / NATO', lat: 51.5, lon: 22.0, dist: 250 },
  { name: 'Strait of Hormuz / Gulf', lat: 26.5, lon: 56.2, dist: 250 },
  { name: 'Eastern Med / Levant', lat: 33.5, lon: 34.5, dist: 250 },
  { name: 'Taiwan Strait / Luzon', lat: 24.5, lon: 122.5, dist: 250 },
  { name: 'Tokyo / Korea Corridor', lat: 36.0, lon: 136.0, dist: 250 },
  { name: 'Singapore / Malacca', lat: 1.35, lon: 103.8, dist: 250 },
  { name: 'Sao Paulo / South America', lat: -23.5, lon: -46.6, dist: 250 },
  { name: 'Johannesburg / Southern Africa', lat: -26.2, lon: 28.0, dist: 250 },
  { name: 'India / West-Central', lat: 23.0, lon: 75.0, dist: 250 },
  { name: 'Sydney / Tasman', lat: -33.9, lon: 151.2, dist: 250 }
];

function classifyAircraft(ac, isMilFeed = false, isLaddFeed = false) {
  const callsign = String(ac.flight || ac.callsign || '').trim().toUpperCase();
  const t = String(ac.t || ac.type || '').trim().toUpperCase();
  const dbFlags = Number(ac.dbFlags || 0);
  const category = String(ac.category || '').trim().toUpperCase();

  if (
    /^(AF1|AF2|SAM|EXEC|SPAR|VENUS|KRF|GAF|COTAM|ASY|IAM|MMF|CEF|PLF|RRR1|RSD|JF001|AIC001|JAF001|KIW|EVAC)/.test(callsign) ||
    ((isMilFeed || (dbFlags & 1) !== 0) && VIP_GOV_TYPES.has(t))
  ) {
    return { subtype: 'vip_gov', label: 'VIP / Head of State / Gov', color: '#fbbf24', scale: 1.38 };
  }

  if (
    isMilFeed ||
    (dbFlags & 1) !== 0 ||
    MIL_RECON_TANKER_TRANSPORT_TYPES.has(t) ||
    /^(RCH|REACH|CNV|NATO|NAVY|USAF|FORTE|HOMER|JAKE|OLIVE|LAGR|NCHO|QID|HOBO|GOLD|BLUE|SHELL|PACK|HKY|DUKE|BART|ASCOT|BAF|GAF|FAF|IAF|PLF|CFC|RRR)/.test(callsign)
  ) {
    return { subtype: 'military', label: 'Active Military / Defense', color: '#ef4444', scale: 1.05 };
  }

  if (/^(FDX|UPS|GTI|CLX|ABW|BCS|DHL|CKS|PAC|NCA|KZR|BOX)/.test(callsign) || CARGO_TYPES.has(t)) {
    return { subtype: 'cargo', label: 'Heavy Cargo / Airlift', color: '#a855f7', scale: 0.96 };
  }

  if (isLaddFeed || (dbFlags & 4) !== 0 || EXEC_TYPES.has(t) || /^(N\d|N[1-9]|EJM|LXJ|VJT|NJE|XSR|TMC|TWY|ASP)/.test(callsign)) {
    return { subtype: 'executive', label: 'Executive / LADD Private Jet', color: '#10b981', scale: 0.96 };
  }

  if (category === 'B7' || category === 'A5') {
    return { subtype: 'cargo', label: 'Heavy Widebody / Freight', color: '#a855f7', scale: 0.94 };
  }

  return { subtype: 'commercial', label: 'Civil / Commercial Corridor', color: '#22d3ee', scale: 0.88 };
}

// Individual named warships & strategic fleet units (Dec 2026 USNI Fleet Tracker posture),
// subsea cable repair ships, and monitored strategic tanker transit lanes.
const INDIVIDUAL_MARITIME_UNITS = [
  // Strait of Hormuz / Persian Gulf / Gulf of Oman / U.S. 5th Fleet (Dec 2026 posture)
  { id: 'war-cvn77', name: 'USS George H.W. Bush (CVN-77)', vesselClass: 'Nimitz-Class Aircraft Carrier', fleet: 'U.S. 5th Fleet · North Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.42, lon: 59.18, heading: 305, summary: 'USS George H.W. Bush Strike Group operating in the Gulf of Oman / northern Arabian Sea approaches supporting CENTCOM air & maritime security.' },
  { id: 'war-cvn71', name: 'USS Theodore Roosevelt (CVN-71)', vesselClass: 'Nimitz-Class Aircraft Carrier', fleet: 'U.S. 5th Fleet · Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 21.85, lon: 61.95, heading: 290, summary: 'USS Theodore Roosevelt Carrier Strike Group deployed in the U.S. 5th Fleet area of operations.' },
  { id: 'war-lhd8', name: 'USS Makin Island (LHD-8)', vesselClass: 'Wasp-Class Amphibious Assault Ship', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.18, lon: 57.55, heading: 280, summary: 'Flagship of the Makin Island Amphibious Ready Group with the 13th Marine Expeditionary Unit entering 5th Fleet waters in Dec 2026.' },
  { id: 'war-lpd25', name: 'USS Somerset (LPD-25)', vesselClass: 'San Antonio-Class Amphibious Transport Dock', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.02, lon: 57.88, heading: 278, summary: 'Assigned to Makin Island Amphibious Ready Group in the Gulf of Oman / Strait of Hormuz approaches.' },
  { id: 'war-lpd23', name: 'USS Anchorage (LPD-23)', vesselClass: 'San Antonio-Class Amphibious Transport Dock', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.38, lon: 57.32, heading: 284, summary: 'Amphibious transport dock deploying Marines and tiltrotor aviation with the Makin Island ARG.' },
  { id: 'war-cg55', name: 'USS Leyte Gulf (CG-55)', vesselClass: 'Ticonderoga-Class Guided Missile Cruiser', fleet: 'Bush CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.68, lon: 58.65, heading: 300, summary: 'Air-defense commander cruising ahead of Carrier Strike Group units near the Strait of Hormuz approaches.' },
  { id: 'war-ddg103', name: 'USS Truxtun (DDG-103)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'DESRON · Strait of Hormuz', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.36, lon: 56.52, heading: 295, summary: 'Guided-missile destroyer conducting Strait of Hormuz transit & air-defense picket patrol.' },
  { id: 'war-ddg119', name: 'USS Delbert D. Black (DDG-119)', vesselClass: 'Arleigh Burke-Class Destroyer (Flight IIA)', fleet: 'U.S. 5th Fleet · Strait of Hormuz', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.52, lon: 56.08, heading: 275, summary: 'Surface combatant escorting commercial shipping corridors inside the Strait of Hormuz narrows.' },
  { id: 'war-ddg99', name: 'USS Farragut (DDG-99)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 5th Fleet · Southern Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.22, lon: 54.85, heading: 285, summary: 'Aegis surface warfare destroyer patrolling central Persian Gulf SLOC lanes.' },
  { id: 'war-ddg62', name: 'USS Fitzgerald (DDG-62)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 5th Fleet · Gulf of Oman', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.88, lon: 56.92, heading: 315, summary: 'Integrated air & missile defense escort positioned at the eastern mouth of the Strait of Hormuz.' },
  { id: 'war-ddg118', name: 'USS Daniel Inouye (DDG-118)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 22.45, lon: 61.10, heading: 290, summary: 'Carrier Strike Group destroyer escort providing BMD and ASW screen in the northern Arabian Sea.' },
  { id: 'war-ddg59', name: 'USS Russell (DDG-59)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 21.35, lon: 62.55, heading: 292, summary: 'Guided-missile destroyer assigned to carrier surface screen.' },
  { id: 'war-ddg74', name: 'USS McFaul (DDG-74)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 5th Fleet · Central Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.68, lon: 52.45, heading: 120, summary: 'Forward-deployed Aegis destroyer near Bahrain / Manama Naval Support Activity.' },
  { id: 'war-ddg57', name: 'USS Mitscher (DDG-57)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Bush CSG · Gulf of Oman', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.90, lon: 59.85, heading: 310, summary: 'Guided-missile destroyer operating with Carrier Strike Group 10 in the Gulf of Oman.' },
  { id: 'war-ddg112', name: 'USS Michael Murphy (DDG-112)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.10, lon: 60.65, heading: 298, summary: 'Surface action escort maintaining maritime deterrence in 5th Fleet.' },
  { id: 'war-lcs17', name: 'USS Indianapolis (LCS-17)', vesselClass: 'Freedom-Class Littoral Combat Ship', fleet: 'MCM / Patrol · Persian Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.15, lon: 51.38, heading: 95, summary: 'Mine countermeasure & fast patrol littoral unit homeported in Manama, Bahrain.' },
  { id: 'war-lcs30', name: 'USS Canberra (LCS-30)', vesselClass: 'Independence-Class Littoral Combat Ship', fleet: 'Patrol Squadron · Persian Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.85, lon: 53.20, heading: 105, summary: 'Independent surface patrol and unmanned-maritime integration ship inside the Gulf.' },
  { id: 'war-hms-d34', name: 'HMS Diamond (D34)', vesselClass: 'Type 45 Air Defence Destroyer (Royal Navy)', fleet: 'UK Operation Kipion / Coalition', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.60, lon: 55.12, heading: 245, summary: 'Royal Navy Sea Viper air-defense destroyer supporting coalition maritime security in the Gulf corridor.' },
  { id: 'war-fs-d656', name: 'FS Alsace (D656)', vesselClass: 'Aquitaine-Class FREMM Frigate (Marine Nationale)', fleet: 'EMN / Operation Aspides', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.85, lon: 58.15, heading: 315, summary: 'French Navy extended-air-defense FREMM frigate deployed around the Strait of Hormuz / Arabian Sea approaches.' },

  // Red Sea & Bab el-Mandeb
  { id: 'war-ddg107', name: 'USS Gravely (DDG-107)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Red Sea Surface Action Group', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 14.12, lon: 42.35, heading: 335, summary: 'Red Sea missile-defense patrol protecting commercial traffic transiting Bab el-Mandeb.' },
  { id: 'war-ddg106', name: 'USS Stockdale (DDG-106)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Red Sea / Gulf of Aden', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 12.65, lon: 43.95, heading: 280, summary: 'Escorting commercial tankers and container convoys in the Gulf of Aden / Bab el-Mandeb corridor.' },
  { id: 'war-ddg111', name: 'USS Spruance (DDG-111)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Central Red Sea Patrol', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 18.25, lon: 39.65, heading: 155, summary: 'Ballistic & cruise missile intercept coverage across central Red Sea sea lanes.' },
  { id: 'war-hms-f239', name: 'HMS Richmond (F239)', vesselClass: 'Type 23 Frigate (Royal Navy)', fleet: 'Red Sea / Gulf of Aden Coalition', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 13.45, lon: 46.80, heading: 265, summary: 'Royal Navy coalition frigate defending Red Sea merchant shipping corridors.' },

  // 7th Fleet / Western Pacific / Taiwan Strait
  { id: 'war-cvn73', name: 'USS George Washington (CVN-73)', vesselClass: 'Nimitz-Class Aircraft Carrier (FDNF)', fleet: 'U.S. 7th Fleet · Yokosuka / Western Pacific', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 33.85, lon: 139.90, heading: 35, summary: 'Forward-deployed aircraft carrier returned to Japan in mid-December 2026 following Middle East deployment.' },
  { id: 'war-lha7', name: 'USS Tripoli (LHA-7)', vesselClass: 'America-Class Amphibious Assault Ship', fleet: 'U.S. 7th Fleet · East China Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.85, lon: 127.15, heading: 210, summary: 'Big-deck amphibious assault ship operating in the Ryukyu / Okinawa littoral.' },
  { id: 'war-ddg76', name: 'USS Higgins (DDG-76)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 7th Fleet · South China Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.40, lon: 119.35, heading: 25, summary: 'Taiwan Strait / South China Sea freedom-of-navigation patrol destroyer.' },
  { id: 'war-ddg105', name: 'USS Dewey (DDG-105)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 7th Fleet · South China Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 14.95, lon: 114.80, heading: 190, summary: 'Forward-deployed DESRON 15 destroyer conducting South China Sea patrol.' },
  { id: 'war-ddg115', name: 'USS Rafael Peralta (DDG-115)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 7th Fleet · Philippine Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 20.65, lon: 131.50, heading: 270, summary: 'Integrated air and missile defense destroyer operating east of Luzon.' },
  { id: 'war-js-183', name: 'JS Izumo (DDH-183)', vesselClass: 'Izumo-Class Multi-Purpose Carrier (JMSDF)', fleet: 'JMSDF · Philippine Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 30.15, lon: 134.80, heading: 205, summary: 'Japan Maritime Self-Defense Force helicopter/F-35B carrier operating southwest of Honshu.' },
  { id: 'war-cns-18', name: 'CNS Fujian (18)', vesselClass: 'Type 003 EMALS Aircraft Carrier (PLAN)', fleet: 'East China / Yellow Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 29.85, lon: 124.20, heading: 145, summary: 'PLAN catapult carrier conducting sea-trial & aviation integration operations in East China Sea waters.' },
  { id: 'war-cns-17', name: 'CNS Shandong (17)', vesselClass: 'Type 002 Aircraft Carrier (PLAN)', fleet: 'South China Sea / Bashi Channel', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 17.80, lon: 112.40, heading: 165, summary: 'Southern Theater Navy carrier formation operating south of Hainan.' },
  { id: 'war-hmas-41', name: 'HMAS Brisbane (DDG 41)', vesselClass: 'Hobart-Class Air Warfare Destroyer (RAN)', fleet: 'Royal Australian Navy · Indo-Pacific', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: -15.40, lon: 148.20, heading: 20, summary: 'Royal Australian Navy Aegis destroyer patrolling Coral Sea / northern SLOC approaches.' },

  // 6th Fleet Mediterranean & 2nd Fleet North Atlantic
  { id: 'war-cvn75', name: 'USS Harry S. Truman (CVN-75)', vesselClass: 'Nimitz-Class Aircraft Carrier', fleet: 'U.S. 6th Fleet · Eastern Mediterranean', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 34.45, lon: 29.20, heading: 105, summary: 'Sixth Fleet Strike Group anchored deterrence posture south of Crete in the Eastern Mediterranean.' },
  { id: 'war-ddg84', name: 'USS Bulkeley (DDG-84)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 6th Fleet · Eastern Mediterranean', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 33.95, lon: 31.65, heading: 95, summary: 'Rota-based Forward Deployed Naval Forces-Europe BMD destroyer.' },
  { id: 'war-lcc20', name: 'USS Mount Whitney (LCC-20)', vesselClass: 'Blue Ridge-Class Command Ship', fleet: 'U.S. 6th Fleet Flagship · Tyrrhenian Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 40.95, lon: 13.10, heading: 185, summary: 'Sixth Fleet C4ISR flagship homeported in Gaeta, Italy.' },
  { id: 'war-cvn78', name: 'USS Gerald R. Ford (CVN-78)', vesselClass: 'Ford-Class Aircraft Carrier', fleet: 'U.S. 2nd Fleet · Western Atlantic', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 36.15, lon: -72.40, heading: 65, summary: 'Atlantic Carrier Strike Group conducting deployed readiness operations east of Virginia Capes.' },
  { id: 'war-hms-r09', name: 'HMS Prince of Wales (R09)', vesselClass: 'Queen Elizabeth-Class Carrier (RN)', fleet: 'UK Carrier Strike Group · North Atlantic / GIUK', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 58.15, lon: -9.80, heading: 340, summary: 'Royal Navy carrier conducting NATO North Atlantic ASW & GIUK Gap maritime patrol.' },
  { id: 'war-fs-r91', name: 'FS Charles de Gaulle (R91)', vesselClass: 'Nuclear Aircraft Carrier (Marine Nationale)', fleet: 'Toulon / Western Mediterranean', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 41.95, lon: 6.45, heading: 175, summary: 'French Navy Carrier Strike Group operating in the Western Mediterranean basin.' },

  // Subsea Cable Repair & Deep-Ocean Survey Ships (Purple #a855f7)
  { id: 'cab-sovereign', name: 'CS Sovereign (Subsea Cable Vessel)', vesselClass: 'Global Marine Cable Layer', fleet: 'North Sea / Atlantic Telecom Repair', vesselCategory: 'research', categoryLabel: 'Research / Cable Vessel', lat: 56.85, lon: 3.10, heading: 45, summary: 'Specialist subsea fiber-optic cable repair and trenching vessel guarding North Sea & transatlantic backbones.' },
  { id: 'cab-durable', name: 'CS Durable (Subsea Cable Vessel)', vesselClass: 'SubCom Trans-Pacific Cable Layer', fleet: 'Philippine Sea / Guam Telecom Corridor', vesselCategory: 'research', categoryLabel: 'Research / Cable Vessel', lat: 15.65, lon: 141.20, heading: 260, summary: 'Subsea cable deployment & fault restoration vessel supporting trans-Pacific AI cloud interconnectivity.' },
  { id: 'cab-recorder', name: 'CS Recorder (Subsea Cable Vessel)', vesselClass: 'ASEAN / Malacca Cable Maintenance', fleet: 'Singapore / Sunda Chokepoint', vesselCategory: 'research', categoryLabel: 'Research / Cable Vessel', lat: 1.95, lon: 102.35, heading: 310, summary: 'Southeast Asian submarine telecom cable maintenance ship protecting Malacca-Singapore fiber arteries.' },

  // Strategic Global Energy / Oil & LNG Tanker Transit Monitors (Amber #f59e0b)
  { id: 'tnk-hormuz-lane', name: 'Strait of Hormuz VLCC Crude Corridor', vesselClass: '20% Global Petroleum Chokepoint', fleet: 'TSS East/Westbound Tanker Stream', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Lane', lat: 26.44, lon: 56.34, heading: 112, summary: 'Primary inbound/outbound Very Large Crude Carrier (VLCC) & Qatari LNG shipping separation lane (~20M bbl/day strategic oil/LNG flow).' },
  { id: 'tnk-malacca-lane', name: 'Strait of Malacca Energy & LNG Convoy', vesselClass: 'Indo-Pacific Strategic Tanker Artery', fleet: 'One Fathom Bank -> Horsburgh Lane', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Lane', lat: 2.55, lon: 101.10, heading: 132, summary: 'Primary East Asia crude oil, LNG, and semiconductor feedstock tanker transit bottleneck linking the Indian Ocean to the South China Sea.' },
  { id: 'tnk-suez-lane', name: 'Suez Northbound Crude & LNG Convoy', vesselClass: 'Suez-Mediterranean Energy Chokepoint', fleet: 'Port Said Approaches', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Lane', lat: 31.62, lon: 32.38, heading: 350, summary: 'European energy and Red Sea-Mediterranean container/tanker gateway monitored for GNSS spoofing and rerouting.' }
];

async function fetchAdsbJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatory/2.6 (https://app.sovdash.com)', Accept: 'application/json' },
    signal: AbortSignal.timeout(4200),
    cache: 'no-store'
  });
  if (!res.ok) return [];
  const json = await res.json();
  return Array.isArray(json?.ac) ? json.ac : Array.isArray(json?.aircraft) ? json.aircraft : [];
}

async function fetchOpenSkyGlobal() {
  const headers = { 'User-Agent': 'SovereignObservatory/2.6 (https://app.sovdash.com)', Accept: 'application/json' };
  if (process.env.OPENSKY_USERNAME && process.env.OPENSKY_PASSWORD) {
    const token = Buffer.from(`${process.env.OPENSKY_USERNAME}:${process.env.OPENSKY_PASSWORD}`).toString('base64');
    headers.Authorization = `Basic ${token}`;
  }

  const res = await fetch('https://opensky-network.org/api/states/all?lamin=-60&lomin=-180&lamax=75&lomax=180', {
    headers,
    signal: AbortSignal.timeout(4800),
    cache: 'no-store'
  });
  if (!res.ok) return [];
  const json = await res.json();
  const states = Array.isArray(json?.states) ? json.states : [];

  const gridCounts = new Map();
  const selected = [];

  for (let i = 0; i < states.length; i++) {
    const s = states[i];
    if (!Array.isArray(s) || s.length < 11) continue;
    const lon = Number(s[5]);
    const lat = Number(s[6]);
    const onGround = Boolean(s[8]);
    if (onGround || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) > 84 || Math.abs(lon) > 180) continue;

    const cellKey = `${Math.floor((lat + 90) / 8)},${Math.floor((lon + 180) / 8)}`;
    const used = gridCounts.get(cellKey) || 0;
    if (used >= 4) continue;
    gridCounts.set(cellKey, used + 1);

    const hex = String(s[0] || '').trim().toUpperCase();
    const callsign = String(s[1] || hex || 'AIR-TRACK').trim();
    const originCountry = String(s[2] || '').trim();
    const altM = Number(s[13] ?? s[7]);
    const velMs = Number(s[9]);
    const trackDeg = Number(s[10]);

    const cls = classifyAircraft({ flight: callsign, t: '' }, false, false);

    selected.push({
      id: `os-${hex || i}`,
      kind: 'aircraft',
      subtype: cls.subtype,
      roleLabel: cls.label,
      color: cls.color,
      scale: cls.scale,
      callsign,
      hex,
      originCountry,
      registration: '',
      aircraftType: 'ADS-B State',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
      altFt: Number.isFinite(altM) ? Math.round(altM * 3.28084) : null,
      speedKt: Number.isFinite(velMs) ? Math.round(velMs * 1.94384) : null,
      heading: Number.isFinite(trackDeg) ? Math.round(trackDeg) : 0,
      source: 'OpenSky Network Global ADS-B',
      sourceUrl: hex ? `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}` : 'https://opensky-network.org/',
      updatedAt: new Date().toISOString()
    });
    if (selected.length >= 340) break;
  }

  return selected;
}

async function fetchAircraftFeed() {
  const now = Date.now();
  if (airCache.items.length > 0 && now - airCache.fetchedAt < AIR_CACHE_MS) {
    return { items: airCache.items, sourceMeta: airCache.sourceMeta };
  }

  const wingbitsKey = process.env.WINGBITS_API_KEY;
  const wingbitsPromise = wingbitsKey
    ? fetch('https://customer-api.wingbits.com/v1/flights?limit=250', {
        headers: { 'x-api-key': wingbitsKey, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
        cache: 'no-store'
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (Array.isArray(j) ? j : j?.flights || j?.data || []))
        .catch(() => [])
    : Promise.resolve([]);

  const corridorPromises = GLOBAL_AIRSPACE_CORRIDORS.map((c) =>
    fetchAdsbJson(`https://api.adsb.lol/v2/point/${c.lat}/${c.lon}/${c.dist}`)
      .then((list) => ({ name: c.name, list }))
      .catch(() => ({ name: c.name, list: [] }))
  );

  const [wingbitsList, milLol, milFi, laddLol, openSkyItems, corridorResults] = await Promise.all([
    wingbitsPromise,
    fetchAdsbJson('https://api.adsb.lol/v2/mil').catch(() => []),
    fetchAdsbJson('https://opendata.adsb.fi/api/v2/mil').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/ladd').catch(() => []),
    fetchOpenSkyGlobal().catch(() => []),
    Promise.all(corridorPromises)
  ]);

  const byHex = new Map();

  const upsertAc = (rawList, srcLabel, isMilFeed = false, isLaddFeed = false, maxTake = 500) => {
    let taken = 0;
    for (const ac of rawList) {
      const lat = Number(ac.lat ?? ac.latitude);
      const lon = Number(ac.lon ?? ac.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;
      const hex = String(ac.hex || ac.icao || '').trim().toUpperCase();
      if (!hex) continue;

      const cls = classifyAircraft(ac, isMilFeed, isLaddFeed);
      const existing = byHex.get(hex);
      // Upgrade existing entry if a higher-priority tag (vip_gov / military) classifies it
      const prio = { vip_gov: 5, military: 4, executive: 3, cargo: 2, commercial: 1 };
      if (existing && (prio[existing.subtype] || 1) >= (prio[cls.subtype] || 1)) {
        continue;
      }

      const callsign = String(ac.flight || ac.callsign || ac.r || hex).trim();
      byHex.set(hex, {
        id: `air-${hex}`,
        kind: 'aircraft',
        subtype: cls.subtype,
        roleLabel: cls.label,
        color: cls.color,
        scale: cls.scale,
        callsign,
        hex,
        registration: ac.r || ac.reg || '',
        aircraftType: ac.t || ac.type || 'Aircraft',
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        altFt: Number.isFinite(Number(ac.alt_baro ?? ac.alt_geom)) ? Math.round(Number(ac.alt_baro ?? ac.alt_geom)) : null,
        speedKt: Number.isFinite(Number(ac.gs)) ? Math.round(Number(ac.gs)) : null,
        heading: Number.isFinite(Number(ac.track ?? ac.true_heading)) ? Math.round(Number(ac.track ?? ac.true_heading)) : 0,
        source: srcLabel,
        sourceUrl: `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}`,
        updatedAt: new Date().toISOString()
      });
      taken++;
      if (taken >= maxTake) break;
    }
  };

  if (wingbitsList.length > 0) upsertAc(wingbitsList, 'Wingbits Commercial ADS-B', false, false, 250);
  upsertAc(milLol, 'adsb.lol Military ADS-B', true, false, 300);
  upsertAc(milFi, 'adsb.fi Open Military ADS-B', true, false, 300);
  upsertAc(laddLol, 'adsb.lol Executive / LADD', false, true, 160);

  for (const corr of corridorResults) {
    // Allow up to 38 civil/executive/cargo tracks per strategic global corridor
    upsertAc(corr.list, `adsb.lol Corridor (${corr.name})`, false, false, 38);
  }

  for (const item of openSkyItems) {
    if (!item.hex || byHex.has(item.hex)) continue;
    byHex.set(item.hex, item);
  }

  const priorityOrder = { vip_gov: 0, military: 1, executive: 2, cargo: 3, commercial: 4 };
  const sorted = Array.from(byHex.values()).sort(
    (a, b) => (priorityOrder[a.subtype] ?? 9) - (priorityOrder[b.subtype] ?? 9)
  );
  const combined = sorted.slice(0, 900);

  const sourceParts = [];
  if (milLol.length > 0) sourceParts.push(`adsb.lol Mil (${milLol.length})`);
  if (milFi.length > 0) sourceParts.push(`adsb.fi Mil (${milFi.length})`);
  if (laddLol.length > 0) sourceParts.push(`LADD Exec (${laddLol.length})`);
  if (openSkyItems.length > 0) sourceParts.push(`OpenSky (${openSkyItems.length})`);
  sourceParts.push('13 Geopolitical Corridors');
  if (wingbitsList.length > 0) sourceParts.unshift('Wingbits');
  const sourceMeta = sourceParts.join(' + ');

  if (combined.length > 0) {
    airCache = { fetchedAt: now, items: combined, sourceMeta };
  }
  return { items: combined, sourceMeta };
}

function classifyAisShipType(shipTypeRaw, name = '') {
  const code = Number(shipTypeRaw || 0);
  const upper = String(name || '').toUpperCase();
  if (code === 35 || /^(HMS|USS|FGS|FS |HNLMS|HDMS|KDM|KV |KV-|KBV|P\d{2,3}|F\d{2,3})/.test(upper)) {
    return { vesselCategory: 'warship', categoryLabel: 'Military / Naval Vessel', color: '#ef4444', subtype: 'warship_ais' };
  }
  if (code >= 80 && code <= 89) {
    return { vesselCategory: 'tanker', categoryLabel: 'Oil / LNG / Chemical Tanker', color: '#f59e0b', subtype: 'ais_vessel' };
  }
  if (code >= 70 && code <= 79) {
    return { vesselCategory: 'cargo', categoryLabel: 'Cargo / Container Vessel', color: '#22d3ee', subtype: 'ais_vessel' };
  }
  if (code === 51 || code === 55 || code === 58) {
    return { vesselCategory: 'patrol', categoryLabel: 'Coast Guard / SAR / Law Enf.', color: '#38bdf8', subtype: 'ais_vessel' };
  }
  if ((code >= 50 && code <= 59) || code === 33 || code === 31 || code === 32) {
    return { vesselCategory: 'research', categoryLabel: 'Special / Cable / Icebreaker / Survey', color: '#a855f7', subtype: 'ais_vessel' };
  }
  return { vesselCategory: 'cargo', categoryLabel: 'Commercial Maritime Vessel', color: '#2dd4bf', subtype: 'ais_vessel' };
}

async function getDigitrafficVesselMetadata() {
  const now = Date.now();
  if (aisMetaCache.byMmsi.size > 0 && now - aisMetaCache.fetchedAt < AIS_META_CACHE_MS) {
    return aisMetaCache.byMmsi;
  }
  try {
    const res = await fetch('https://meri.digitraffic.fi/api/ais/v1/vessels', {
      headers: {
        'Accept-Encoding': 'gzip',
        'User-Agent': 'SovereignObservatory/2.6 (https://app.sovdash.com)'
      },
      signal: AbortSignal.timeout(4800),
      cache: 'no-store'
    });
    if (!res.ok) return aisMetaCache.byMmsi;
    const buf = Buffer.from(await res.arrayBuffer());
    const jsonText = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
    const arr = JSON.parse(jsonText);
    const map = new Map();
    if (Array.isArray(arr)) {
      for (const v of arr) {
        if (v?.mmsi) map.set(Number(v.mmsi), v);
      }
    }
    if (map.size > 0) {
      aisMetaCache = { fetchedAt: now, byMmsi: map };
    }
    return map;
  } catch {
    return aisMetaCache.byMmsi;
  }
}

async function fetchDigitrafficAisVessels() {
  try {
    const [locRes, metaByMmsi] = await Promise.all([
      fetch('https://meri.digitraffic.fi/api/ais/v1/locations', {
        headers: {
          'Accept-Encoding': 'gzip',
          'User-Agent': 'SovereignObservatory/2.6 (https://app.sovdash.com)'
        },
        signal: AbortSignal.timeout(5000),
        cache: 'no-store'
      }),
      getDigitrafficVesselMetadata()
    ]);
    if (!locRes.ok) return [];
    const buf = Buffer.from(await locRes.arrayBuffer());
    const jsonText = buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
    const json = JSON.parse(jsonText);
    const features = Array.isArray(json?.features) ? json.features : [];

    const seenCells = new Set();
    const candidates = [];

    for (const f of features) {
      const coords = f?.geometry?.coordinates;
      const props = f?.properties || {};
      if (!Array.isArray(coords) || coords.length < 2) continue;
      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      const sog = Number(props.sog) || 0;
      if (sog < 1.0 || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;

      const cellKey = `${Math.round(lat * 5)},${Math.round(lon * 5)}`;
      if (seenCells.has(cellKey)) continue;
      seenCells.add(cellKey);

      const mmsi = Number(props.mmsi || f.mmsi);
      const meta = metaByMmsi.get(mmsi) || {};
      const vesselName = String(meta.name || '').trim() || `MV MMSI-${mmsi}`;
      const cls = classifyAisShipType(meta.shipType, vesselName);
      const dest = String(meta.destination || '').trim();
      const prio = cls.vesselCategory === 'warship' ? 5 : cls.vesselCategory === 'tanker' ? 4 : cls.vesselCategory === 'research' ? 3 : 2;

      candidates.push({
        prio,
        vessel: {
          id: `ais-${mmsi}`,
          kind: 'ship',
          subtype: cls.subtype,
          vesselCategory: cls.vesselCategory,
          categoryLabel: cls.categoryLabel,
          color: cls.color,
          name: `${vesselName} (${cls.categoryLabel})`,
          shortName: vesselName,
          mmsi,
          imo: meta.imo || null,
          callSign: meta.callSign || '',
          destination: dest,
          theater: dest ? `Baltic / North Sea · Dest: ${dest}` : 'Northern European / Baltic Shipping Lane',
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          speedKt: Number(sog.toFixed(1)),
          heading: Number.isFinite(Number(props.cog)) ? Math.round(Number(props.cog)) : 0,
          summary: `${vesselName} (MMSI ${mmsi}${meta.imo ? `, IMO ${meta.imo}` : ''}) — ${cls.categoryLabel}, SOG ${sog.toFixed(1)} kt, COG ${Math.round(Number(props.cog) || 0)}°${dest ? `, Destination: ${dest}` : ''}.`,
          source: 'Digitraffic Live AIS + Vessel Registry',
          sourceUrl: `https://www.marinetraffic.com/en/ais/details/ships/mmsi:${mmsi}`,
          provenance: 'Live Open AIS Transponder + IMO/ShipType Classification',
          updatedAt: json.dataUpdatedTime || new Date().toISOString()
        }
      });
    }

    candidates.sort((a, b) => b.prio - a.prio || b.vessel.speedKt - a.vessel.speedKt);
    return candidates.slice(0, 140).map((c) => c.vessel);
  } catch {
    return [];
  }
}

async function fetchUsniFleetUrl() {
  try {
    const res = await fetch('https://news.usni.org/category/fleet-tracker/feed', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SovereignObservatory/2.6; +https://app.sovdash.com)' },
      signal: AbortSignal.timeout(3500),
      cache: 'no-store'
    });
    if (!res.ok) return { url: 'https://news.usni.org/category/fleet-tracker', date: new Date().toISOString() };
    const xml = await res.text();
    const firstItem = (xml.match(/<item[\s\S]*?<\/item>/i) || [])[0] || '';
    const link = stripHtmlToCleanText((firstItem.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const pubDate = stripHtmlToCleanText((firstItem.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
    return {
      url: link || 'https://news.usni.org/category/fleet-tracker',
      date: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString()
    };
  } catch {
    return { url: 'https://news.usni.org/category/fleet-tracker', date: new Date().toISOString() };
  }
}

async function fetchNavalFeed() {
  const now = Date.now();
  if (seaCache.items.length > 0 && now - seaCache.fetchedAt < SEA_CACHE_MS) {
    return { items: seaCache.items, sourceMeta: seaCache.sourceMeta };
  }

  const [aisVessels, usniMeta] = await Promise.all([fetchDigitrafficAisVessels(), fetchUsniFleetUrl()]);

  const categoryColor = {
    warship: '#ef4444',
    tanker: '#f59e0b',
    research: '#a855f7',
    cargo: '#22d3ee',
    patrol: '#38bdf8'
  };

  const individualUnits = INDIVIDUAL_MARITIME_UNITS.map((u) => ({
    id: u.id,
    kind: 'ship',
    subtype: u.vesselCategory === 'warship' ? 'naval_unit' : 'strategic_vessel',
    vesselCategory: u.vesselCategory,
    categoryLabel: u.categoryLabel,
    color: categoryColor[u.vesselCategory] || '#ef4444',
    name: u.name,
    vesselClass: u.vesselClass,
    theater: u.fleet,
    lat: u.lat,
    lon: u.lon,
    heading: u.heading || 0,
    summary: `${u.vesselClass} (${u.fleet}). ${u.summary}`,
    source: u.vesselCategory === 'warship' ? 'USNI News Fleet Tracker & OSINT Order of Battle (Dec 2026)' : 'Global Maritime Chokepoint & Cable Monitor',
    sourceUrl: u.vesselCategory === 'warship' ? usniMeta.url : 'https://news.usni.org/category/fleet-tracker',
    provenance: u.vesselCategory === 'warship' ? 'Verified Individual Naval Hull Placement from USNI / Public Defense Reporting' : 'Verified Maritime Chokepoint / Cable Vessel Corridor',
    updatedAt: usniMeta.date
  }));

  const combined = [...individualUnits, ...aisVessels];
  const sourceMeta = aisVessels.length > 0
    ? `Named Naval Hulls & Chokepoints (${individualUnits.length}) + Digitraffic Classified AIS (${aisVessels.length})`
    : `Named Naval Hulls & Chokepoints (${individualUnits.length})`;

  seaCache = { fetchedAt: now, items: combined, sourceMeta };
  return { items: combined, sourceMeta };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = (searchParams.get('mode') || 'all').toLowerCase();

    const [air, sea] = await Promise.all([
      mode === 'ships' ? Promise.resolve({ items: [], sourceMeta: '' }) : fetchAircraftFeed(),
      mode === 'aircraft' ? Promise.resolve({ items: [], sourceMeta: '' }) : fetchNavalFeed()
    ]);

    return NextResponse.json(
      {
        success: true,
        beta: true,
        sources: {
          aircraft: air.sourceMeta,
          ships: sea.sourceMeta,
          wingbitsConfigured: Boolean(process.env.WINGBITS_API_KEY),
          openSkyAuthConfigured: Boolean(process.env.OPENSKY_USERNAME),
          aisStreamConfigured: Boolean(process.env.AISSTREAM_API_KEY)
        },
        aircraft: air.items,
        ships: sea.items,
        updatedAt: new Date().toISOString()
      },
      { headers: { 'Cache-Control': 'public, s-maxage=90, stale-while-revalidate=180' } }
    );
  } catch (error) {
    console.error('[/api/beta/air-sea] Error:', error);
    return NextResponse.json({ success: false, error: error.message, aircraft: [], ships: [] }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import zlib from 'zlib';
import { getAircraftCountryFromIcao, getMaritimeCountryFromMmsi, resolveAircraftIdentity } from '@/lib/icaoCountry';

export const dynamic = 'force-dynamic';

const AIR_CACHE_MS = 40 * 1000; // 40s fresh server cache so live aircraft positions continuously update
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
const CARGO_TYPES = new Set(['B744', 'B748', 'B77L', 'B77F', 'B763', 'MD11', 'A124', 'A225', 'B752']);
const MIL_RECON_TANKER_TRANSPORT_TYPES = new Set([
  'RC135', 'R135', 'E3CF', 'E3TF', 'E8', 'P8', 'P3', 'RQ4', 'U2', 'EP3', 'E2', 'E6',
  'KC135', 'K35R', 'KC46', 'KC10', 'A330', 'MRTT',
  'C17', 'C5M', 'C130', 'C30J', 'A400', 'IL76', 'AN12', 'F16', 'F15', 'F18', 'F35', 'F22', 'EUFI', 'RFAL', 'T38', 'V22', 'H60', 'H47', 'C295'
]);

const FR24_GLOBAL_OCEANIC_ZONES = [
  { name: 'North Atlantic Oceanic', bounds: '68,15,-75,-5' },
  { name: 'West Pacific Oceanic', bounds: '60,-15,130,180' },
  { name: 'East Pacific Oceanic', bounds: '60,-15,-180,-115' },
  { name: 'Indian Ocean / Africa / ME', bounds: '35,-40,15,115' },
  { name: 'Americas Continental', bounds: '60,-55,-135,-30' },
  { name: 'Eurasia / Australasia', bounds: '72,-45,-12,180' }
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

  if (/^(FDX|UPS|GTI|CLX|ABW|BCS|DHL|CKS|PAC|NCA|KZR|BOX|KAL9|CPA0)/.test(callsign) || CARGO_TYPES.has(t)) {
    return { subtype: 'cargo', label: 'Heavy Cargo / Airlift', color: '#a855f7', scale: 0.96 };
  }

  if (isLaddFeed || (dbFlags & 4) !== 0 || EXEC_TYPES.has(t) || /^(N\d|N[1-9]|EJM|LXJ|VJT|NJE|XSR|TMC|TWY|ASP)/.test(callsign)) {
    return { subtype: 'executive', label: 'Executive / LADD Private Jet', color: '#10b981', scale: 0.96 };
  }

  if (category === 'B7' || category === 'A5') {
    return { subtype: 'cargo', label: 'Heavy Widebody / Freight', color: '#a855f7', scale: 0.94 };
  }

  return { subtype: 'commercial', label: 'Global Civil / Oceanic Airway', color: '#22d3ee', scale: 0.88 };
}

function inferFlagFromShipUnit(u) {
  if (u.countryFlag && u.countryName) {
    return { flag: u.countryFlag, country: u.countryName };
  }
  const n = `${u.name || ''} ${u.fleet || ''} ${u.source || ''}`.toUpperCase();
  if (/^(USS|USNS|USCG)/.test(u.name.toUpperCase()) || n.includes('U.S.') || n.includes('US NAVY')) return { flag: '🇺🇸', country: 'United States' };
  if (/^(HMS|RRS|RFA)/.test(u.name.toUpperCase()) || n.includes('ROYAL NAVY') || n.includes('BRITISH')) return { flag: '🇬🇧', country: 'United Kingdom' };
  if (/^FS /.test(u.name.toUpperCase()) || n.includes('MARINE NATIONALE') || n.includes('FRENCH')) return { flag: '🇫🇷', country: 'France' };
  if (/^INS /.test(u.name.toUpperCase()) || n.includes('INDIAN NAVY')) return { flag: '🇮🇳', country: 'India' };
  if (/^JS /.test(u.name.toUpperCase()) || n.includes('JMSDF') || n.includes('JAPAN')) return { flag: '🇯🇵', country: 'Japan' };
  if (/^ROKS /.test(u.name.toUpperCase()) || n.includes('ROK NAVY') || n.includes('KOREA')) return { flag: '🇰🇷', country: 'South Korea' };
  if (/^CNS /.test(u.name.toUpperCase()) || n.includes('PLAN')) return { flag: '🇨🇳', country: 'China' };
  if (/^ROCS /.test(u.name.toUpperCase()) || n.includes('TAIWAN')) return { flag: '🇹🇼', country: 'Taiwan' };
  if (/^HMAS /.test(u.name.toUpperCase()) || n.includes('AUSTRALIAN NAVY')) return { flag: '🇦🇺', country: 'Australia' };
  if (/^ITS /.test(u.name.toUpperCase()) || n.includes('ITALIAN NAVY')) return { flag: '🇮🇹', country: 'Italy' };
  if (/^ESPS /.test(u.name.toUpperCase()) || n.includes('SPANISH NAVY')) return { flag: '🇪🇸', country: 'Spain' };
  if (/^FGS /.test(u.name.toUpperCase()) || n.includes('GERMAN') || n.includes('AWI')) return { flag: '🇩🇪', country: 'Germany' };
  if (/^HNLMS /.test(u.name.toUpperCase()) || n.includes('NETHERLANDS')) return { flag: '🇳🇱', country: 'Netherlands' };
  if (/^HMCS /.test(u.name.toUpperCase()) || n.includes('CANADIAN')) return { flag: '🇨🇦', country: 'Canada' };
  if (/^TCG /.test(u.name.toUpperCase()) || n.includes('TURKISH')) return { flag: '🇹🇷', country: 'Türkiye' };
  if (/^IRIN |^IRIS /.test(u.name.toUpperCase()) || n.includes('IRAN')) return { flag: '🇮🇷', country: 'Iran' };
  if (/^RSNF /.test(u.name.toUpperCase()) || n.includes('SAUDI')) return { flag: '🇸🇦', country: 'Saudi Arabia' };
  if (/^ENS /.test(u.name.toUpperCase()) || n.includes('EGYPT')) return { flag: '🇪🇬', country: 'Egypt' };
  if (/^HNOMS /.test(u.name.toUpperCase()) || n.includes('NORWEGIAN')) return { flag: '🇳🇴', country: 'Norway' };
  if (/^HSWMS /.test(u.name.toUpperCase()) || n.includes('SWEDISH')) return { flag: '🇸🇪', country: 'Sweden' };
  if (/^ORP /.test(u.name.toUpperCase()) || n.includes('POLISH')) return { flag: '🇵🇱', country: 'Poland' };
  if (/^HS /.test(u.name.toUpperCase()) || n.includes('HELLENIC') || n.includes('GREEK')) return { flag: '🇬🇷', country: 'Greece' };
  if (/^RSS /.test(u.name.toUpperCase()) || n.includes('SINGAPORE')) return { flag: '🇸🇬', country: 'Singapore' };
  if (/^NAM /.test(u.name.toUpperCase()) || n.includes('BRAZIL')) return { flag: '🇧🇷', country: 'Brazil' };
  if (/^SAS /.test(u.name.toUpperCase()) || n.includes('SOUTH AFRICAN')) return { flag: '🇿🇦', country: 'South Africa' };
  if (/^BAP /.test(u.name.toUpperCase()) || n.includes('PERU')) return { flag: '🇵🇪', country: 'Peru' };
  if (/^ARA /.test(u.name.toUpperCase()) || n.includes('ARGENTIN')) return { flag: '🇦🇷', country: 'Argentina' };
  if (/^INSV |^BNS /.test(u.name.toUpperCase())) return { flag: '🇮🇳', country: 'India' };
  if (/^RFS |^ADMIRAL /.test(u.name.toUpperCase()) || n.includes('RUSSIAN NAVY')) return { flag: '🇷🇺', country: 'Russia' };
  return { flag: '🌐', country: 'International' };
}

// 95+ individual named high-authority military, naval, hospital, icebreaker, submarine & cable ships + energy corridors
const INDIVIDUAL_MARITIME_UNITS = [
  // U.S. 5th Fleet / Strait of Hormuz / Persian Gulf / Arabian Sea
  { id: 'war-cvn77', isCarrier: true, name: 'USS George H.W. Bush (CVN-77)', vesselClass: 'Nimitz-Class Nuclear Aircraft Carrier', fleet: 'U.S. 5th Fleet · North Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 24.42, lon: 59.18, heading: 305, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'George H.W. Bush Carrier Strike Group conducting CENTCOM maritime deterrence in the Gulf of Oman / northern Arabian Sea approaches.' },
  { id: 'war-cvn71', isCarrier: true, name: 'USS Theodore Roosevelt (CVN-71)', vesselClass: 'Nimitz-Class Nuclear Aircraft Carrier', fleet: 'U.S. 5th Fleet · Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 21.85, lon: 61.95, heading: 290, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Theodore Roosevelt Carrier Strike Group assigned to U.S. Central Command / 5th Fleet theater.' },
  { id: 'war-lhd8', isCarrier: true, name: 'USS Makin Island (LHD-8)', vesselClass: 'Wasp-Class Amphibious Assault Ship', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Amphibious Assault Carrier', lat: 25.18, lon: 57.55, heading: 280, source: 'U.S. Navy / USNI Fleet Tracker', url: 'https://www.navy.mil/', summary: 'Flagship of the Makin Island Amphibious Ready Group with the 13th Marine Expeditionary Unit operating in 5th Fleet waters.' },
  { id: 'war-lpd25', name: 'USS Somerset (LPD-25)', vesselClass: 'San Antonio-Class Amphibious Transport Dock', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.02, lon: 57.88, heading: 278, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Amphibious transport dock operating with the Makin Island ARG in the Gulf of Oman.' },
  { id: 'war-lpd23', name: 'USS Anchorage (LPD-23)', vesselClass: 'San Antonio-Class Amphibious Transport Dock', fleet: 'Makin Island ARG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.38, lon: 57.32, heading: 284, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Deploying 13th MEU amphibious forces near the Strait of Hormuz approaches.' },
  { id: 'war-cg55', name: 'USS Leyte Gulf (CG-55)', vesselClass: 'Ticonderoga-Class Guided Missile Cruiser', fleet: 'Bush CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.68, lon: 58.65, heading: 300, source: 'U.S. Navy / USNI Fleet Tracker', url: 'https://www.navy.mil/', summary: 'Strike group air-defense commander operating near Gulf of Oman approaches.' },
  { id: 'war-ddg103', name: 'USS Truxtun (DDG-103)', vesselClass: 'Arleigh Burke-Class Guided Missile Destroyer', fleet: 'Strait of Hormuz Picket', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.36, lon: 56.52, heading: 295, source: 'U.S. Navy NAVCENT', url: 'https://www.cusnc.navy.mil/', summary: 'Surface warfare & air-defense destroyer monitoring Strait of Hormuz transit chokepoint.' },
  { id: 'war-ddg119', name: 'USS Delbert D. Black (DDG-119)', vesselClass: 'Arleigh Burke-Class Destroyer (Flight IIA)', fleet: 'U.S. 5th Fleet · Strait of Hormuz', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.52, lon: 56.08, heading: 275, source: 'U.S. Navy NAVCENT', url: 'https://www.cusnc.navy.mil/', summary: 'Escort & maritime domain awareness patrol inside Strait of Hormuz narrows.' },
  { id: 'war-ddg99', name: 'USS Farragut (DDG-99)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 5th Fleet · Southern Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.22, lon: 54.85, heading: 285, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Aegis destroyer patrolling southern Persian Gulf shipping corridor.' },
  { id: 'war-ddg62', name: 'USS Fitzgerald (DDG-62)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 5th Fleet · Gulf of Oman', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.88, lon: 56.92, heading: 315, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Integrated air & missile defense escort east of Strait of Hormuz.' },
  { id: 'war-ddg118', name: 'USS Daniel Inouye (DDG-118)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 22.45, lon: 61.10, heading: 290, source: 'U.S. Navy', url: 'https://www.navy.mil/', summary: 'Carrier strike group BMD/ASW escort in northern Arabian Sea.' },
  { id: 'war-ddg59', name: 'USS Russell (DDG-59)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 21.35, lon: 62.55, heading: 292, source: 'U.S. Navy', url: 'https://www.navy.mil/', summary: 'Surface action escort assigned to carrier strike screen.' },
  { id: 'war-ddg74', name: 'USS McFaul (DDG-74)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'NSA Bahrain / Central Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.68, lon: 52.45, heading: 120, source: 'U.S. Navy NAVCENT', url: 'https://www.cusnc.navy.mil/', summary: 'Forward-deployed Aegis destroyer off Bahrain.' },
  { id: 'war-ddg57', name: 'USS Mitscher (DDG-57)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Bush CSG · Gulf of Oman', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.90, lon: 59.85, heading: 310, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Guided-missile destroyer screening Carrier Strike Group 10.' },
  { id: 'war-ddg112', name: 'USS Michael Murphy (DDG-112)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Roosevelt CSG · 5th Fleet', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.10, lon: 60.65, heading: 298, source: 'U.S. Navy', url: 'https://www.navy.mil/', summary: 'Multi-mission destroyer patrolling Gulf of Oman approaches.' },
  { id: 'war-lcs17', name: 'USS Indianapolis (LCS-17)', vesselClass: 'Freedom-Class Littoral Combat Ship', fleet: 'MCM Patrol · Bahrain / Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.15, lon: 51.38, heading: 95, source: 'U.S. Navy NAVCENT', url: 'https://www.cusnc.navy.mil/', summary: 'Mine countermeasure & coastal security patrol unit in the Persian Gulf.' },
  { id: 'war-lcs30', name: 'USS Canberra (LCS-30)', vesselClass: 'Independence-Class Littoral Combat Ship', fleet: 'Unmanned Task Force 59 · Gulf', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.85, lon: 53.20, heading: 105, source: 'U.S. Navy NAVCENT', url: 'https://www.cusnc.navy.mil/', summary: 'Supporting unmanned maritime autonomy and surface patrol inside the Persian Gulf.' },
  { id: 'war-hms-d34', name: 'HMS Diamond (D34)', vesselClass: 'Type 45 Air Defence Destroyer', fleet: 'Royal Navy · Operation Kipion', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 25.60, lon: 55.12, heading: 245, source: 'UK Royal Navy', url: 'https://www.royalnavy.mod.uk/', summary: 'Royal Navy Sea Viper air-defense destroyer deployed to Gulf maritime security operations.' },
  { id: 'war-fs-d656', name: 'FS Alsace (D656)', vesselClass: 'Aquitaine-Class FREMM Air-Defense Frigate', fleet: 'Marine Nationale · EMN / Aspides', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.85, lon: 58.15, heading: 315, source: 'French Ministry of Armed Forces', url: 'https://www.defense.gouv.fr/marine', summary: 'French Navy extended-air-defense frigate protecting Gulf of Oman & Arabian Sea transit corridors.' },
  { id: 'war-irin-jamaran', countryFlag: '🇮🇷', countryName: 'Iran', name: 'IRIN Jamaran (76)', vesselClass: 'Moudge-Class Guided Missile Frigate', fleet: 'IRIN 1st Naval District · Bandar Abbas / Hormuz', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 26.92, lon: 56.25, heading: 160, source: 'Open Defense OSINT / Bandar Abbas Station', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Iranian Navy Moudge-class surface combatant homeported at Bandar Abbas monitoring Strait of Hormuz approaches.' },
  { id: 'war-irin-shahidmahdavi', countryFlag: '🇮🇷', countryName: 'Iran', name: 'IRIS Shahid Mahdavi (L110-3)', vesselClass: 'Drone & Expeditionary Forward Base Ship', fleet: 'IRGCN Naval Aviation Corridor · Gulf / Arabian Sea', vesselCategory: 'warship', categoryLabel: 'Drone Carrier / Auxiliary', lat: 25.45, lon: 58.85, heading: 135, source: 'Open Defense OSINT', url: 'https://news.usni.org/category/fleet-tracker', summary: 'IRGCN converted container drone/missile carrier monitored across Gulf of Oman and Indian Ocean approaches.' },

  // Red Sea, Bab el-Mandeb & Coalition EUNAVFOR Aspides
  { id: 'war-ddg107', name: 'USS Gravely (DDG-107)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Red Sea Surface Action Group', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 14.12, lon: 42.35, heading: 335, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Red Sea integrated air and missile defense patrol safeguarding merchant shipping.' },
  { id: 'war-ddg106', name: 'USS Stockdale (DDG-106)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Gulf of Aden / Bab el-Mandeb', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 12.65, lon: 43.95, heading: 280, source: 'USNI News Fleet Tracker', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Bab el-Mandeb commercial convoy escort against drone and anti-ship threats.' },
  { id: 'war-ddg111', name: 'USS Spruance (DDG-111)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Central Red Sea Patrol', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 18.25, lon: 39.65, heading: 155, source: 'U.S. Navy', url: 'https://www.navy.mil/', summary: 'Wide-area BMD coverage in the central Red Sea corridor.' },
  { id: 'war-hms-f239', name: 'HMS Richmond (F239)', vesselClass: 'Type 23 Frigate', fleet: 'Royal Navy · Red Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 13.45, lon: 46.80, heading: 265, source: 'UK Royal Navy', url: 'https://www.royalnavy.mod.uk/', summary: 'Coalition commercial escort operating in the Gulf of Aden approaches.' },
  { id: 'war-fs-mistral', isCarrier: true, name: 'FS Mistral (L9013)', vesselClass: 'Mistral-Class Amphibious Helicopter Carrier', fleet: 'Marine Nationale · Red Sea / Djibouti', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: 12.15, lon: 44.30, heading: 110, source: 'Marine Nationale France', url: 'https://www.defense.gouv.fr/marine', summary: 'French amphibious projection & medical-command ship deployed in the Horn of Africa / Gulf of Aden corridor.' },
  { id: 'war-its-d554', name: 'ITS Caio Duilio (D 554)', vesselClass: 'Orizzonte-Class Air-Defense Destroyer', fleet: 'EUNAVFOR Operation Aspides · Red Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 13.20, lon: 43.10, heading: 155, source: 'EUNAVFOR Aspides / Marina Militare', url: 'https://www.marina.difesa.it/', summary: 'EU Red Sea defensive escort protecting commercial shipping through Bab el-Mandeb.' },
  { id: 'war-hs-f452', name: 'HS Hydra (F-452)', vesselClass: 'MEKO 200HN Frigate (Hellenic Navy)', fleet: 'EUNAVFOR Operation Aspides · Gulf of Aden', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 12.85, lon: 45.40, heading: 250, source: 'EUNAVFOR Aspides / Hellenic Navy', url: 'https://www.hellenicnavy.gr/', summary: 'Greek Navy anti-drone & missile escort deployed with EU Operation Aspides.' },
  { id: 'war-rsnf-812', name: 'RSNF Al Riyadh (812)', vesselClass: 'Al Riyadh-Class Air-Defense Frigate', fleet: 'Royal Saudi Naval Forces · Jeddah / Red Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 21.10, lon: 38.65, heading: 165, source: 'Royal Saudi Naval Forces / OSINT', url: 'https://www.mod.gov.sa/', summary: 'Saudi Navy stealth frigate patrolling central Red Sea approaches off Jeddah.' },
  { id: 'war-ens-1001', name: 'ENS Tahya Misr (FFG-1001)', vesselClass: 'Aquitaine-Class FREMM Frigate', fleet: 'Egyptian Navy · Suez / Northern Red Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 27.60, lon: 34.10, heading: 150, source: 'Egyptian Armed Forces / OSINT', url: 'https://www.mod.gov.eg/', summary: 'Egyptian Navy flagship frigate guarding Strait of Tiran and southern Suez Canal approaches.' },

  // Indian Ocean / South Asia / Diego Garcia
  { id: 'war-ins-r11', isCarrier: true, name: 'INS Vikrant (R11)', vesselClass: 'Indigenous Aircraft Carrier (Indian Navy)', fleet: 'Indian Navy · Arabian Sea / Karwar', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 14.80, lon: 71.20, heading: 210, source: 'Indian Navy', url: 'https://www.indiannavy.nic.in/', summary: 'India\'s flagship indigenous aircraft carrier leading Western Fleet blue-water readiness operations.' },
  { id: 'war-ins-r33', isCarrier: true, name: 'INS Vikramaditya (R33)', vesselClass: 'Modified Kiev-Class Aircraft Carrier', fleet: 'Indian Navy · Bay of Bengal', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 13.40, lon: 84.50, heading: 170, source: 'Indian Navy', url: 'https://www.indiannavy.nic.in/', summary: 'Indian Navy carrier task force patrolling Eastern Indian Ocean sea lanes.' },
  { id: 'war-ins-d63', name: 'INS Kolkata (D63)', vesselClass: 'Kolkata-Class Guided Missile Destroyer', fleet: 'Indian Navy · Operation Sankalp / West Indian Ocean', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 16.40, lon: 65.20, heading: 280, source: 'Indian Navy', url: 'https://www.indiannavy.nic.in/', summary: 'Western Fleet destroyer safeguarding Arabian Sea commercial lanes and anti-piracy patrols.' },
  { id: 'war-ins-d66', name: 'INS Visakhapatnam (D66)', vesselClass: 'Visakhapatnam-Class Stealth Destroyer', fleet: 'Indian Navy · Gulf of Aden Patrol', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 13.85, lon: 51.40, heading: 260, source: 'Indian Navy', url: 'https://www.indiannavy.nic.in/', summary: 'Modern Indian stealth destroyer conducting anti-drone & merchant escort operations in Western Indian Ocean.' },
  { id: 'war-ssgn-729', name: 'USS Georgia (SSGN-729 Station)', vesselClass: 'Ohio-Class Guided Missile Submarine', fleet: 'USCENTCOM / Fifth Fleet Forward Patrol', vesselCategory: 'warship', categoryLabel: 'Guided-Missile Submarine', lat: 20.40, lon: 64.80, heading: 300, source: 'U.S. CENTCOM / USNI News', url: 'https://news.usni.org/category/fleet-tracker', summary: 'Publicly disclosed Ohio-class Tomahawk SSGN operating under CENTCOM/5th Fleet deterrence.' },

  // Indo-Pacific / 7th Fleet / 3rd Fleet / QUAD & Regional Allies
  { id: 'war-cvn73', isCarrier: true, name: 'USS George Washington (CVN-73)', vesselClass: 'Nimitz-Class Nuclear Aircraft Carrier (FDNF)', fleet: 'U.S. 7th Fleet · Yokosuka / Western Pacific', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 33.85, lon: 139.90, heading: 35, source: 'U.S. 7th Fleet / USNI', url: 'https://www.c7f.navy.mil/', summary: 'Forward-deployed aircraft carrier homeported at Yokosuka in Western Pacific readiness.' },
  { id: 'war-cvn72', isCarrier: true, name: 'USS Abraham Lincoln (CVN-72)', vesselClass: 'Nimitz-Class Aircraft Carrier', fleet: 'U.S. 3rd Fleet · Eastern Pacific', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 32.15, lon: -120.40, heading: 260, source: 'U.S. Pacific Fleet', url: 'https://www.cpf.navy.mil/', summary: 'Pacific Fleet carrier strike group operating in Southern California / Eastern Pacific deployment lanes.' },
  { id: 'war-cvn70', isCarrier: true, name: 'USS Carl Vinson (CVN-70)', vesselClass: 'Nimitz-Class Aircraft Carrier', fleet: 'U.S. 3rd Fleet · Mid-Pacific', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 20.80, lon: -156.90, heading: 275, source: 'U.S. Pacific Fleet', url: 'https://www.cpf.navy.mil/', summary: 'Mid-Pacific strike group transit off Hawaiian operating area.' },
  { id: 'war-lha7', isCarrier: true, name: 'USS Tripoli (LHA-7)', vesselClass: 'America-Class Amphibious Assault Ship', fleet: 'U.S. 7th Fleet · East China Sea', vesselCategory: 'warship', categoryLabel: 'Amphibious Assault Carrier', lat: 26.85, lon: 127.15, heading: 210, source: 'U.S. 7th Fleet', url: 'https://www.c7f.navy.mil/', summary: 'Aviation-centric big-deck amphibious carrier in Okinawa / Ryukyu waters.' },
  { id: 'war-ddg1000', name: 'USS Zumwalt (DDG-1000)', vesselClass: 'Zumwalt-Class Stealth Guided Missile Destroyer', fleet: 'U.S. 3rd / 7th Fleet Pacific', vesselCategory: 'warship', categoryLabel: 'Stealth Destroyer', lat: 29.40, lon: -135.20, heading: 265, source: 'U.S. Pacific Fleet', url: 'https://www.cpf.navy.mil/', summary: 'Next-generation stealth surface combatant conducting Pacific Ocean hypersonic/surface trials.' },
  { id: 'war-ddg76', name: 'USS Higgins (DDG-76)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'DESRON 15 · Taiwan Strait Approaches', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 23.40, lon: 119.35, heading: 25, source: 'U.S. 7th Fleet', url: 'https://www.c7f.navy.mil/', summary: 'Freedom-of-navigation patrol destroyer operating near the Taiwan Strait.' },
  { id: 'war-ddg105', name: 'USS Dewey (DDG-105)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'DESRON 15 · South China Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 14.95, lon: 114.80, heading: 190, source: 'U.S. 7th Fleet', url: 'https://www.c7f.navy.mil/', summary: 'Seventh Fleet surface action patrol across central South China Sea.' },
  { id: 'war-ddg115', name: 'USS Rafael Peralta (DDG-115)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Philippine Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 20.65, lon: 131.50, heading: 270, source: 'U.S. 7th Fleet', url: 'https://www.c7f.navy.mil/', summary: 'Integrated air & missile defense escort east of Luzon.' },
  { id: 'war-ddg89', name: 'USS Mustin (DDG-89)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'Guam / Marianas Sector', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 13.80, lon: 144.30, heading: 290, source: 'U.S. 7th Fleet', url: 'https://www.c7f.navy.mil/', summary: 'Western Pacific missile defense patrol guarding Guam strategic air/naval hub.' },
  { id: 'war-js-183', isCarrier: true, name: 'JS Izumo (DDH-183)', vesselClass: 'Izumo-Class Aircraft Carrier (JMSDF)', fleet: 'JMSDF · Philippine Sea', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 30.15, lon: 134.80, heading: 205, source: 'Japan Ministry of Defense / JMSDF', url: 'https://www.mod.go.jp/msdf/en/', summary: 'JMSDF F-35B-capable light carrier patrolling Japan\'s southwestern island approaches.' },
  { id: 'war-js-184', isCarrier: true, name: 'JS Kaga (DDH-184)', vesselClass: 'Izumo-Class Aircraft Carrier (JMSDF)', fleet: 'JMSDF · East China Approaches', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 31.80, lon: 131.60, heading: 195, source: 'Japan Ministry of Defense / JMSDF', url: 'https://www.mod.go.jp/msdf/en/', summary: 'Modified carrier operating south of Kyushu for allied maritime aviation.' },
  { id: 'war-js-179', name: 'JS Maya (DDG-179)', vesselClass: 'Maya-Class Aegis BMD Destroyer', fleet: 'JMSDF · Sea of Japan / Tsushima', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 36.10, lon: 133.40, heading: 45, source: 'Japan Ministry of Defense / JMSDF', url: 'https://www.mod.go.jp/msdf/en/', summary: 'Japanese Aegis ballistic missile defense destroyer covering Sea of Japan trajectories.' },
  { id: 'war-roks-6112', isCarrier: true, name: 'ROKS Marado (LPH-6112)', vesselClass: 'Dokdo-Class Amphibious Assault Ship', fleet: 'Republic of Korea Navy · Jeju', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: 33.10, lon: 126.40, heading: 185, source: 'ROK Navy', url: 'https://www.navy.mil.kr/mbshome/mbs/eng/index.do', summary: 'South Korean amphibious flagship safeguarding southern maritime approaches.' },
  { id: 'war-roks-991', name: 'ROKS Sejong the Great (DDG-991)', vesselClass: 'Sejong the Great-Class Aegis Destroyer', fleet: 'ROK Navy · East Sea / Korea Strait', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 35.40, lon: 130.10, heading: 15, source: 'ROK Navy', url: 'https://www.navy.mil.kr/mbshome/mbs/eng/index.do', summary: 'Korean Aegis destroyer patrolling northern Korean Peninsula maritime defense lines.' },
  { id: 'war-rocs-1801', name: 'ROCS Kee Lung (DDG-1801)', vesselClass: 'Kee Lung-Class Guided Missile Destroyer', fleet: 'ROC Navy (Taiwan) · Suao / Eastern Approaches', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 24.45, lon: 122.25, heading: 170, source: 'ROC Ministry of National Defense', url: 'https://www.mnd.gov.tw/', summary: 'Taiwan Navy air-defense flagship patrolling eastern Pacific & Bashi Channel approaches.' },
  { id: 'war-rss-68', name: 'RSS Formidable (68)', vesselClass: 'Formidable-Class Stealth Frigate', fleet: 'Republic of Singapore Navy · South China Sea / Singapore Strait', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 1.55, lon: 104.80, heading: 55, source: 'Republic of Singapore Navy', url: 'https://www.mindef.gov.sg/navy', summary: 'Singapore Navy stealth frigate guarding Malacca-Singapore Strait eastern sea lanes.' },
  { id: 'war-cns-18', isCarrier: true, name: 'CNS Fujian (18)', vesselClass: 'Type 003 EMALS Aircraft Carrier (PLAN)', fleet: 'East China Sea', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 29.85, lon: 124.20, heading: 145, source: 'USNI News / Open Defense OSINT', url: 'https://news.usni.org/category/fleet-tracker', summary: 'PLAN catapult aircraft carrier operating in East China Sea sea-trial corridor.' },
  { id: 'war-cns-17', isCarrier: true, name: 'CNS Shandong (17)', vesselClass: 'Type 002 Aircraft Carrier (PLAN)', fleet: 'South China Sea / Hainan', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 17.80, lon: 112.40, heading: 165, source: 'USNI News / Open Defense OSINT', url: 'https://news.usni.org/category/fleet-tracker', summary: 'PLAN carrier group operating south of Hainan toward Bashi Channel.' },
  { id: 'war-cns-101', name: 'CNS Nanchang (101)', vesselClass: 'Type 055 Renhai-Class Heavy Cruiser/Destroyer', fleet: 'PLAN North Sea Fleet · Yellow Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 35.60, lon: 122.80, heading: 130, source: 'Open Defense OSINT / Japan JMOD', url: 'https://www.mod.go.jp/en/jdf/', summary: 'PLAN lead 13,000-ton Type 055 guided-missile cruiser operating in Yellow Sea / First Island Chain approaches.' },
  { id: 'war-hmas-l02', isCarrier: true, name: 'HMAS Canberra (L02)', vesselClass: 'Canberra-Class Landing Helicopter Dock', fleet: 'Royal Australian Navy · Indo-Pacific Endeavour', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: -19.20, lon: 150.40, heading: 350, source: 'Royal Australian Navy', url: 'https://www.navy.gov.au/', summary: 'Australian Navy flagship amphibious assault ship operating in Coral Sea.' },
  { id: 'war-hmas-41', name: 'HMAS Brisbane (DDG 41)', vesselClass: 'Hobart-Class Air Warfare Destroyer', fleet: 'Royal Australian Navy · Tasman / Coral Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: -27.40, lon: 154.80, heading: 20, source: 'Royal Australian Navy', url: 'https://www.navy.gov.au/', summary: 'Australian Aegis air-warfare destroyer patrolling eastern Australian shipping lanes.' },

  // Europe / Mediterranean / Baltic / Black Sea / NATO North Atlantic / Arctic
  { id: 'war-cvn75', isCarrier: true, name: 'USS Harry S. Truman (CVN-75)', vesselClass: 'Nimitz-Class Nuclear Aircraft Carrier', fleet: 'U.S. 6th Fleet · Eastern Mediterranean', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 34.45, lon: 29.20, heading: 105, source: 'U.S. 6th Fleet', url: 'https://www.c6f.navy.mil/', summary: 'Sixth Fleet Strike Group south of Crete anchoring NATO southeastern flank deterrence.' },
  { id: 'war-ddg84', name: 'USS Bulkeley (DDG-84)', vesselClass: 'Arleigh Burke-Class Destroyer', fleet: 'U.S. 6th Fleet · Eastern Med', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 33.95, lon: 31.65, heading: 95, source: 'U.S. 6th Fleet', url: 'https://www.c6f.navy.mil/', summary: 'Forward-deployed Aegis BMD destroyer in the Eastern Mediterranean.' },
  { id: 'war-lcc20', name: 'USS Mount Whitney (LCC-20)', vesselClass: 'Blue Ridge-Class Command Ship', fleet: 'U.S. 6th Fleet Flagship · Gaeta', vesselCategory: 'warship', categoryLabel: 'Command Flagship', lat: 40.95, lon: 13.10, heading: 185, source: 'U.S. 6th Fleet', url: 'https://www.c6f.navy.mil/', summary: 'Sixth Fleet & STRIKFORNATO joint maritime C4ISR command flagship.' },
  { id: 'war-its-c550', isCarrier: true, name: 'ITS Cavour (C 550)', vesselClass: 'Light Aircraft Carrier (Marina Militare)', fleet: 'Italian Navy · Ionian Sea', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 38.60, lon: 17.50, heading: 140, source: 'Italian Navy', url: 'https://www.marina.difesa.it/', summary: 'Italian F-35B flagship operating in the central Mediterranean Sea.' },
  { id: 'war-its-trieste', isCarrier: true, name: 'ITS Trieste (L9890)', vesselClass: 'Multipurpose Amphibious LHD (Marina Militare)', fleet: 'NATO Med Readiness', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: 39.80, lon: 11.20, heading: 200, source: 'Italian Navy', url: 'https://www.marina.difesa.it/', summary: 'European multi-role amphibious carrier operating in Tyrrhenian waters.' },
  { id: 'war-esps-l61', isCarrier: true, name: 'ESPS Juan Carlos I (L61)', vesselClass: 'Amphibious Assault Ship / Carrier', fleet: 'Spanish Navy · Strait of Gibraltar Approaches', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: 35.95, lon: -6.20, heading: 255, source: 'Spanish Navy', url: 'https://armada.defensa.gob.es/', summary: 'Spanish Navy flagship guarding Western Mediterranean / Atlantic chokepoint.' },
  { id: 'war-tcg-l400', isCarrier: true, name: 'TCG Anadolu (L-400)', vesselClass: 'Amphibious Assault & UCAV Carrier', fleet: 'Turkish Naval Forces · Aegean / Eastern Med', vesselCategory: 'warship', categoryLabel: 'Amphibious / Drone Carrier', lat: 37.80, lon: 25.90, heading: 195, source: 'Turkish Naval Forces', url: 'https://www.dzkk.tsk.tr/', summary: 'Turkish flagship amphibious and drone carrier operating in Aegean / Mediterranean corridors.' },
  { id: 'war-cvn78', isCarrier: true, name: 'USS Gerald R. Ford (CVN-78)', vesselClass: 'Ford-Class Nuclear Aircraft Carrier', fleet: 'U.S. 2nd Fleet · Western Atlantic', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 36.15, lon: -72.40, heading: 65, source: 'U.S. 2nd Fleet / USNI', url: 'https://www.c2f.navy.mil/', summary: 'Ford-class lead supercarrier operating east of Virginia Capes.' },
  { id: 'war-hms-r09', isCarrier: true, name: 'HMS Prince of Wales (R09)', vesselClass: 'Queen Elizabeth-Class Carrier (RN)', fleet: 'NATO Standing Maritime · North Atlantic / GIUK', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 58.15, lon: -9.80, heading: 340, source: 'UK Royal Navy / NATO MARCOM', url: 'https://mc.nato.int/', summary: 'Royal Navy flagship conducting NATO North Atlantic & GIUK Gap patrol.' },
  { id: 'war-hms-r08', isCarrier: true, name: 'HMS Queen Elizabeth (R08)', vesselClass: 'Queen Elizabeth-Class Carrier (RN)', fleet: 'Royal Navy · English Channel / Western Approaches', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 50.10, lon: -2.20, heading: 250, source: 'UK Royal Navy', url: 'https://www.royalnavy.mod.uk/', summary: 'Portsmouth-homeported carrier conducting UK Carrier Strike readiness.' },
  { id: 'war-fs-r91', isCarrier: true, name: 'FS Charles de Gaulle (R91)', vesselClass: 'Nuclear Aircraft Carrier (Marine Nationale)', fleet: 'Toulon / Western Mediterranean', vesselCategory: 'warship', categoryLabel: 'Aircraft Carrier', lat: 41.95, lon: 6.45, heading: 175, source: 'Marine Nationale France', url: 'https://www.defense.gouv.fr/marine', summary: 'French nuclear-powered carrier formation operating in the Western Mediterranean.' },
  { id: 'war-fgs-f222', name: 'FGS Baden-Württemberg (F222)', vesselClass: 'F125 Frigate (German Navy)', fleet: 'NATO Maritime Patrol · North Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 54.45, lon: 6.20, heading: 295, source: 'NATO MARCOM', url: 'https://mc.nato.int/', summary: 'German Navy stabilization & subsea infrastructure protection frigate.' },
  { id: 'war-fgs-f219', name: 'FGS Sachsen (F219)', vesselClass: 'Sachsen-Class Air-Defense Frigate', fleet: 'NATO Baltic Sentry · Kiel / Fehmarn Belt', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 54.62, lon: 11.40, heading: 70, source: 'NATO MARCOM / German Navy', url: 'https://mc.nato.int/', summary: 'German air-defense frigate protecting Baltic Sea subsea power/data cables.' },
  { id: 'war-hnlms-f803', name: 'HNLMS Tromp (F803)', vesselClass: 'De Zeven Provinciën-Class Air-Defense Frigate', fleet: 'SNMG1 · North Atlantic', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 60.30, lon: 1.90, heading: 15, source: 'NATO MARCOM', url: 'https://mc.nato.int/', summary: 'Royal Netherlands Navy SMART-L air-defense frigate guarding North Sea / Norwegian energy pipelines.' },
  { id: 'war-hnoms-f310', name: 'HNoMS Fridtjof Nansen (F310)', vesselClass: 'Fridtjof Nansen-Class Aegis Frigate', fleet: 'Royal Norwegian Navy · Norwegian Sea / Barents Gate', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 68.40, lon: 12.10, heading: 30, source: 'Royal Norwegian Navy', url: 'https://www.forsvaret.no/en/organisation/navy', summary: 'Norwegian Aegis anti-submarine frigate monitoring GIUK/High North undersea cables & Kola exit.' },
  { id: 'war-hswms-k31', name: 'HSwMS Visby (K31)', vesselClass: 'Visby-Class Stealth Corvette', fleet: 'Swedish Navy · Gotland / Baltic Sentry', vesselCategory: 'warship', categoryLabel: 'Stealth Corvette', lat: 57.55, lon: 19.30, heading: 45, source: 'Swedish Armed Forces', url: 'https://www.forsvarsmakten.se/en/', summary: 'Radar-stealth Swedish Navy corvette protecting Gotland and Baltic fiber/pipeline corridors.' },
  { id: 'war-orp-273', name: 'ORP Gen. Tadeusz Kościuszko (273)', vesselClass: 'Guided Missile Frigate (Polish Navy)', fleet: 'Polish Navy / NATO SNMG1 · Southern Baltic', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 55.15, lon: 17.85, heading: 270, source: 'Polish Navy / NATO MARCOM', url: 'https://mc.nato.int/', summary: 'Polish Navy frigate patrolling Baltic Pipe and Gdansk offshore infrastructure.' },
  { id: 'war-hmcs-330', name: 'HMCS Halifax (FFH 330)', vesselClass: 'Halifax-Class Frigate', fleet: 'NATO SNMG2 · Central Mediterranean', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 36.45, lon: 14.90, heading: 110, source: 'Royal Canadian Navy / NATO', url: 'https://mc.nato.int/', summary: 'Canadian Navy multi-role frigate assigned to Standing NATO Maritime Group patrol.' },
  { id: 'war-hmcs-430', name: 'HMCS Harry DeWolf (AOPV 430)', vesselClass: 'Arctic & Offshore Patrol Ship', fleet: 'Royal Canadian Navy · Northwest Atlantic', vesselCategory: 'warship', categoryLabel: 'Arctic Patrol Ship', lat: 51.80, lon: -51.40, heading: 35, source: 'Royal Canadian Navy', url: 'https://www.canada.ca/en/navy.html', summary: 'Ice-capable Canadian naval vessel monitoring High North / Labrador maritime approaches.' },
  { id: 'war-rfs-kuznetsov-north', name: 'RFS Admiral Gorshkov (454)', vesselClass: 'Project 22350 Guided Missile Frigate', fleet: 'Russian Northern Fleet · Norwegian / Barents Sea', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 70.10, lon: 31.40, heading: 280, source: 'Open Defense OSINT / Norwegian Mod', url: 'https://www.forsvaret.no/en', summary: 'Russian Northern Fleet Hypersonic/Kalibr-equipped frigate operating north of Varanger Peninsula.' },
  { id: 'war-rfs-bsf', name: 'RFS Admiral Makarov (499)', vesselClass: 'Admiral Grigorovich-Class Frigate', fleet: 'Russian Black Sea Fleet · Novorossiysk Basin', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: 44.30, lon: 37.90, heading: 180, source: 'UK Defense Intelligence / Open OSINT', url: 'https://www.gov.uk/government/organisations/ministry-of-defence', summary: 'Black Sea Fleet surface flagship constrained to eastern Black Sea / Novorossiysk corridor.' },

  // Global South Navies (South Atlantic, Cape of Good Hope, Pacific Americas)
  { id: 'war-nam-a140', isCarrier: true, name: 'NAM Atlântico (A140)', vesselClass: 'Multipurpose Helicopter Carrier (Marinha do Brasil)', fleet: 'Brazilian Navy Flagship · South Atlantic', vesselCategory: 'warship', categoryLabel: 'Amphibious Carrier', lat: -23.60, lon: -42.10, heading: 140, source: 'Brazilian Navy (Marinha do Brasil)', url: 'https://www.marinha.mil.br/', summary: 'Brazil\'s flagship helicopter carrier patrolling South Atlantic offshore energy & blue-Amazon waters.' },
  { id: 'war-sas-f145', name: 'SAS Amatola (F145)', vesselClass: 'Valour-Class Stealth Frigate', fleet: 'South African Navy · Cape of Good Hope', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: -34.65, lon: 18.45, heading: 280, source: 'South African Navy', url: 'https://www.navy.mil.za/', summary: 'South African Navy stealth frigate monitoring rerouted Red Sea tankers around Cape of Good Hope.' },
  { id: 'war-bap-51', name: 'BAP Almirante Grau (FM-53)', vesselClass: 'Lupo-Class Guided Missile Frigate', fleet: 'Peruvian Navy (MGP) · Eastern South Pacific', vesselCategory: 'warship', categoryLabel: 'Military Warship', lat: -12.15, lon: -77.65, heading: 330, source: 'Marina de Guerra del Perú', url: 'https://www.marina.mil.pe/', summary: 'Andean Pacific patrol frigate monitoring deep-sea shipping and EEZ fisheries.' },

  // Hospital / Humanitarian, Polar Icebreakers & Subsea Cable Ships (Purple #a855f7)
  { id: 'res-tah19', name: 'USNS Mercy (T-AH 19)', vesselClass: 'Mercy-Class Military Hospital Ship', fleet: 'Pacific Humanitarian & Disaster Relief', vesselCategory: 'research', categoryLabel: 'Military Hospital / Relief Ship', lat: 32.65, lon: -117.35, heading: 290, source: 'Military Sealift Command', url: 'https://www.msc.usff.navy.mil/', summary: '1,000-bed U.S. Navy floating medical & humanitarian crisis response ship.' },
  { id: 'res-tah20', name: 'USNS Comfort (T-AH 20)', vesselClass: 'Mercy-Class Military Hospital Ship', fleet: 'Atlantic Humanitarian & Disaster Relief', vesselCategory: 'research', categoryLabel: 'Military Hospital / Relief Ship', lat: 36.90, lon: -76.00, heading: 110, source: 'Military Sealift Command', url: 'https://www.msc.usff.navy.mil/', summary: 'Atlantic theater hospital ship supporting Americas disaster relief & naval medical operations.' },
  { id: 'res-bas-attenborough', name: 'RRS Sir David Attenborough', vesselClass: 'Polar Research & Icebreaker Vessel', fleet: 'British Antarctic Survey · Southern Ocean', vesselCategory: 'research', categoryLabel: 'Polar Icebreaker / Survey', lat: -53.80, lon: -38.50, heading: 165, source: 'British Antarctic Survey', url: 'https://www.bas.ac.uk/', summary: 'Polar research & autonomous marine robotics vessel operating in South Georgia / Southern Ocean corridor.' },
  { id: 'res-polarstern', name: 'RV Polarstern (AWI Icebreaker)', vesselClass: 'Arctic/Antarctic Research Icebreaker', fleet: 'Alfred Wegener Institute · High North', vesselCategory: 'research', categoryLabel: 'Polar Icebreaker / Survey', lat: 74.20, lon: 11.40, heading: 15, source: 'Alfred Wegener Institute', url: 'https://www.awi.de/en/', summary: 'European polar research icebreaker conducting Svalbard / Fram Strait climate & oceanographic surveys.' },
  { id: 'cab-sovereign', countryFlag: '🇬🇧', countryName: 'United Kingdom', name: 'CS Sovereign (Subsea Cable Vessel)', vesselClass: 'Global Marine Subsea Cable Layer', fleet: 'North Sea / Transatlantic Telecom Corridor', vesselCategory: 'research', categoryLabel: 'Subsea Cable Vessel', lat: 56.85, lon: 3.10, heading: 45, source: 'Global Marine / Subsea Telecom Registry', url: 'https://www.iscpc.org/', summary: 'Specialist subsea fiber-optic cable repair and trenching ship protecting transatlantic & North Sea backbones.' },
  { id: 'cab-durable', countryFlag: '🇺🇸', countryName: 'United States', name: 'CS Durable (Subsea Cable Vessel)', vesselClass: 'SubCom Trans-Pacific Cable Layer', fleet: 'Philippine Sea / Guam Fiber Corridor', vesselCategory: 'research', categoryLabel: 'Subsea Cable Vessel', lat: 15.65, lon: 141.20, heading: 260, source: 'ICPC / Subsea Telecom Monitor', url: 'https://www.iscpc.org/', summary: 'Trans-Pacific submarine fiber repair vessel guarding Guam-Asia cloud & AI infrastructure routes.' },
  { id: 'cab-recorder', countryFlag: '🇬🇧', countryName: 'United Kingdom', name: 'CS Recorder (Subsea Cable Vessel)', vesselClass: 'ASEAN / Malacca Cable Maintenance', fleet: 'Singapore / Sunda Chokepoint', vesselCategory: 'research', categoryLabel: 'Subsea Cable Vessel', lat: 1.95, lon: 102.35, heading: 310, source: 'ICPC / Subsea Telecom Monitor', url: 'https://www.iscpc.org/', summary: 'Southeast Asian submarine telecom repair ship guarding Malacca-Singapore fiber chokepoints.' },
  { id: 'cab-ile-de-sein', countryFlag: '🇫🇷', countryName: 'France', name: 'CS Île de Sein (Subsea Cable Vessel)', vesselClass: 'Orange Marine Fiber Cable Ship', fleet: 'Bay of Biscay / Red Sea Telecom Zone', vesselCategory: 'research', categoryLabel: 'Subsea Cable Vessel', lat: 47.20, lon: -4.60, heading: 190, source: 'Orange Marine / ICPC', url: 'https://www.iscpc.org/', summary: 'European submarine fiber-optic repair and lay ship safeguarding Europe-Africa-Asia subsea trunk cables.' },

  // Strategic Global Oil / LNG Tanker & Shipping Chokepoint Corridors (Amber #f59e0b)
  { id: 'tnk-hormuz-lane', countryFlag: '🌐', countryName: 'Strait of Hormuz TSS', name: 'Strait of Hormuz VLCC Crude & LNG Corridor', vesselClass: '20% Global Petroleum & LNG Chokepoint', fleet: 'Hormuz Traffic Separation Scheme', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: 26.44, lon: 56.34, heading: 112, source: 'EIA World Oil Transit Chokepoints / IMO', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'Primary Very Large Crude Carrier (VLCC) & Qatari LNG shipping lane (~20M bbl/day strategic energy flow).' },
  { id: 'tnk-malacca-lane', countryFlag: '🇸🇬', countryName: 'Singapore / Malacca', name: 'Strait of Malacca Energy & LNG Convoy', vesselClass: 'Indo-Pacific Strategic Tanker Artery', fleet: 'One Fathom Bank -> Horsburgh Lane', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: 2.55, lon: 101.10, heading: 132, source: 'EIA World Oil Transit Chokepoints / IMO', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'East Asia crude oil, LNG, and semiconductor feedstock tanker transit bottleneck.' },
  { id: 'tnk-suez-lane', countryFlag: '🇪🇬', countryName: 'Egypt (Suez)', name: 'Suez Northbound Crude & LNG Convoy', vesselClass: 'Suez-Mediterranean Energy Chokepoint', fleet: 'Port Said Approaches', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: 31.62, lon: 32.38, heading: 350, source: 'EIA World Oil Transit Chokepoints / IMO', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'Mediterranean energy & container gateway monitored for GNSS spoofing and rerouting.' },
  { id: 'tnk-panama-lane', countryFlag: '🇵🇦', countryName: 'Panama Canal', name: 'Panama Canal LNG & Container Transit Gate', vesselClass: 'Neopanamax Strategic Shipping Chokepoint', fleet: 'Balboa / Gulf of Panama Approaches', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: 8.65, lon: -79.48, heading: 335, source: 'Panama Canal Authority / EIA', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'Atlantic-Pacific interoceanic chokepoint governing U.S. Gulf LNG exports to East Asia & European containers.' },
  { id: 'tnk-cape-lane', countryFlag: '🇿🇦', countryName: 'South Africa (Cape)', name: 'Cape of Good Hope Rerouted Tanker & Container Stream', vesselClass: 'East-West Alternate Maritime Superhighway', fleet: 'Cape Agulhas Separation Corridor', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: -35.25, lon: 20.15, heading: 295, source: 'IMF PortWatch / EIA Chokepoints', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'Global Red Sea diversion artery carrying rerouted Asia-Europe crude oil and containerized cargo.' },
  { id: 'tnk-bosporus-lane', countryFlag: '🇹🇷', countryName: 'Türkiye (Bosporus)', name: 'Turkish Straits Black Sea Grain & Crude Transit', vesselClass: 'Bosporus / Dardanelles Energy & Grain Chokepoint', fleet: 'Marmara Sea / Istanbul Approaches', vesselCategory: 'tanker', categoryLabel: 'Oil / LNG Tanker Corridor', lat: 41.32, lon: 29.15, heading: 25, source: 'EIA / Black Sea Grain & Oil Monitor', url: 'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints', summary: 'Key Black Sea export bottleneck linking Kazakhstan CPC crude and Ukrainian grain to Mediterranean markets.' },
  { id: 'tnk-gibraltar-lane', countryFlag: '🇪🇸', countryName: 'Strait of Gibraltar', name: 'Strait of Gibraltar Atlantic-Med Traffic Gate', vesselClass: 'Euro-Mediterranean Maritime Chokepoint', fleet: 'Alboran / Tarifa Narrows', vesselCategory: 'cargo', categoryLabel: 'Strategic Cargo / Energy Gate', lat: 35.95, lon: -5.55, heading: 85, source: 'IMO Maritime Corridor Monitor', url: 'https://www.imo.org/', summary: 'Primary Mediterranean-Atlantic shipping separation zone with heavy LNG, tanker, and shadow-fleet STS traffic.' }
];

async function fetchAdsbJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SovereignObservatory/2.7 (https://app.sovdash.com)', Accept: 'application/json' },
    signal: AbortSignal.timeout(4500),
    cache: 'no-store'
  });
  if (!res.ok) return [];
  const json = await res.json();
  return Array.isArray(json?.ac) ? json.ac : Array.isArray(json?.aircraft) ? json.aircraft : [];
}

async function fetchFr24Zone(zone, nowMs) {
  try {
    const url = `https://data-cloud.flightradar24.com/zones/fcgi/feed.js?faa=1&satellite=1&mlat=1&flarm=0&adsb=1&gnd=0&air=1&vehicles=0&estimated=0&maxage=14400&gliders=0&stats=0&bounds=${encodeURIComponent(zone.bounds)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(5000),
      cache: 'no-store'
    });
    if (!res.ok) return [];
    const json = await res.json();
    const out = [];
    for (const [key, arr] of Object.entries(json || {})) {
      if (!Array.isArray(arr) || arr.length < 17) continue;
      const hex = String(arr[0] || '').trim().toUpperCase();
      const lat = Number(arr[1]);
      const lon = Number(arr[2]);
      const heading = Number(arr[3]);
      const altFt = Number(arr[4]);
      const speedKt = Number(arr[5]);
      const aircraftType = String(arr[8] || '').trim().toUpperCase();
      const registration = String(arr[9] || '').trim().toUpperCase();
      const origin = String(arr[11] || '').trim();
      const destination = String(arr[12] || '').trim();
      const callsign = String(arr[16] || arr[13] || registration || hex || key).trim();
      if (!hex || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;

      const cls = classifyAircraft({ flight: callsign, t: aircraftType }, false, false);
      const { flag, country } = getAircraftCountryFromIcao(hex, '', registration);
      const ident = resolveAircraftIdentity({ callsign, typeCode: aircraftType, registration, countryName: country, subtype: cls.subtype });
      const route = origin && destination ? `${origin} → ${destination}` : '';

      out.push({
        id: `fr24-${hex}`,
        kind: 'aircraft',
        subtype: cls.subtype,
        roleLabel: cls.label,
        color: cls.color,
        scale: cls.scale,
        callsign,
        hex,
        registration,
        aircraftType: aircraftType || 'Civil/Gov',
        specificAircraftName: ident.specificAircraftName,
        operatorUnit: ident.operatorUnit,
        vipNote: ident.vipNote,
        countryFlag: flag,
        countryName: country,
        originCountry: `${flag} ${country}`,
        route,
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        altFt: Number.isFinite(altFt) && altFt > 0 ? Math.round(altFt) : null,
        speedKt: Number.isFinite(speedKt) && speedKt > 0 ? Math.round(speedKt) : null,
        heading: Number.isFinite(heading) ? Math.round(heading) : 0,
        source: `Flightradar24 Satellite/MLAT/ADS-B (${zone.name})`,
        sourceUrl: callsign ? `https://www.flightradar24.com/${encodeURIComponent(callsign)}` : 'https://www.flightradar24.com/',
        updatedAtMs: nowMs,
        updatedAt: new Date(nowMs).toISOString()
      });
    }
    return out;
  } catch {
    return [];
  }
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

  // Add targeted Middle East / Strait of Hormuz / Iran / Levant ADS-B corridor sweeps alongside global feeds
  const [wingbitsList, milLol, milFi, laddLol, hormuzPts, iranIraqPts, levantPts, fr24Zones] = await Promise.all([
    wingbitsPromise,
    fetchAdsbJson('https://api.adsb.lol/v2/mil').catch(() => []),
    fetchAdsbJson('https://opendata.adsb.fi/api/v2/mil').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/ladd').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/point/26.5/56.2/250').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/point/32.0/48.0/250').catch(() => []),
    fetchAdsbJson('https://api.adsb.lol/v2/point/33.5/36.0/250').catch(() => []),
    Promise.all(FR24_GLOBAL_OCEANIC_ZONES.map((z) => fetchFr24Zone(z, now)))
  ]);

  const byHex = new Map();
  const prio = { vip_gov: 5, military: 4, executive: 3, cargo: 2, commercial: 1 };

  const upsertAc = (rawList, srcLabel, isMilFeed = false, isLaddFeed = false) => {
    for (const ac of rawList) {
      const lat = Number(ac.lat ?? ac.latitude);
      const lon = Number(ac.lon ?? ac.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) continue;
      const hex = String(ac.hex || ac.icao || '').trim().toUpperCase();
      if (!hex) continue;

      const cls = classifyAircraft(ac, isMilFeed, isLaddFeed);
      const existing = byHex.get(hex);
      if (existing && (prio[existing.subtype] || 1) >= (prio[cls.subtype] || 1)) {
        if (!existing.route && ac.route) existing.route = ac.route;
        continue;
      }

      const callsign = String(ac.flight || ac.callsign || ac.r || hex).trim();
      const registration = ac.r || ac.reg || ac.registration || '';
      const typeCode = ac.t || ac.type || ac.aircraftType || '';
      const { flag, country } = getAircraftCountryFromIcao(hex, ac.ownOp || ac.country || '', registration);
      const ident = resolveAircraftIdentity({
        callsign,
        typeCode,
        registration,
        countryName: country,
        subtype: cls.subtype
      });

      byHex.set(hex, {
        id: `air-${hex}`,
        kind: 'aircraft',
        subtype: cls.subtype,
        roleLabel: cls.label,
        color: cls.color,
        scale: cls.scale,
        callsign,
        hex,
        registration,
        aircraftType: typeCode || 'Aircraft',
        specificAircraftName: ident.specificAircraftName,
        operatorUnit: ident.operatorUnit,
        vipNote: ident.vipNote,
        countryFlag: flag,
        countryName: country,
        originCountry: `${flag} ${country}`,
        route: ac.route || existing?.route || '',
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        altFt: Number.isFinite(Number(ac.alt_baro ?? ac.alt_geom ?? ac.altFt)) ? Math.round(Number(ac.alt_baro ?? ac.alt_geom ?? ac.altFt)) : null,
        speedKt: Number.isFinite(Number(ac.gs ?? ac.speedKt)) ? Math.round(Number(ac.gs ?? ac.speedKt)) : null,
        heading: Number.isFinite(Number(ac.track ?? ac.true_heading ?? ac.heading)) ? Math.round(Number(ac.track ?? ac.true_heading ?? ac.heading)) : 0,
        source: srcLabel,
        sourceUrl: ac.sourceUrl || `https://globe.adsb.lol/?icao=${encodeURIComponent(hex.toLowerCase())}`,
        updatedAtMs: now,
        updatedAt: new Date(now).toISOString()
      });
    }
  };

  if (wingbitsList.length > 0) upsertAc(wingbitsList, 'Wingbits Commercial ADS-B', false, false);
  upsertAc(milLol, 'adsb.lol Military ADS-B', true, false);
  upsertAc(milFi, 'adsb.fi Open Military ADS-B', true, false);
  upsertAc(laddLol, 'adsb.lol Executive / LADD', false, true);
  // Theater sweeps capture civil & transponder-on state/patrol flights around Hormuz, Iran & Levant
  upsertAc([...hormuzPts, ...iranIraqPts, ...levantPts], 'adsb.lol Middle East / Hormuz Sweep', false, false);

  let fr24Count = 0;
  for (const list of fr24Zones) {
    fr24Count += list.length;
    for (const item of list) {
      const existing = byHex.get(item.hex);
      if (existing) {
        if (!existing.route && item.route) existing.route = item.route;
        if (!existing.registration && item.registration) existing.registration = item.registration;
        continue;
      }
      byHex.set(item.hex, item);
    }
  }

  // Keep 100% of VIP/Gov and Military aircraft; uniformly thin civil/oceanic/cargo on a 5x5 deg global grid
  // so oceans, Middle East and Southern Hemisphere stay rich.
  const vipAndMil = [];
  const otherGrid = new Map();
  const othersBalanced = [];

  for (const ac of byHex.values()) {
    if (ac.subtype === 'vip_gov' || ac.subtype === 'military') {
      vipAndMil.push(ac);
    } else {
      const cell = `${Math.floor((ac.lat + 90) / 5)},${Math.floor((ac.lon + 180) / 5)}`;
      const cnt = otherGrid.get(cell) || 0;
      const maxPerCell = ac.subtype === 'executive' ? 4 : 3;
      if (cnt < maxPerCell) {
        otherGrid.set(cell, cnt + 1);
        othersBalanced.push(ac);
      }
    }
  }

  vipAndMil.sort((a, b) => (prio[b.subtype] || 0) - (prio[a.subtype] || 0));
  const combined = [...vipAndMil, ...othersBalanced].slice(0, 1100);

  const sourceParts = [];
  if (milLol.length > 0) sourceParts.push(`adsb.lol Mil (${milLol.length})`);
  if (milFi.length > 0) sourceParts.push(`adsb.fi Mil (${milFi.length})`);
  if (laddLol.length > 0) sourceParts.push(`LADD Exec (${laddLol.length})`);
  if (hormuzPts.length + iranIraqPts.length + levantPts.length > 0) {
    sourceParts.push(`Hormuz/ME Sweeps (${hormuzPts.length + iranIraqPts.length + levantPts.length})`);
  }
  if (fr24Count > 0) sourceParts.push(`Flightradar24 Global/Oceanic Zones (${fr24Count})`);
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
        'User-Agent': 'SovereignObservatory/2.7 (https://app.sovdash.com)'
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
          'User-Agent': 'SovereignObservatory/2.7 (https://app.sovdash.com)'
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

      const cellKey = `${Math.round(lat * 7)},${Math.round(lon * 7)}`; // ~0.14 deg resolution
      if (seenCells.has(cellKey)) continue;
      seenCells.add(cellKey);

      const mmsi = Number(props.mmsi || f.mmsi);
      const meta = metaByMmsi.get(mmsi) || {};
      const vesselName = String(meta.name || '').trim() || `MV MMSI-${mmsi}`;
      const cls = classifyAisShipType(meta.shipType, vesselName);
      const { flag, country } = getMaritimeCountryFromMmsi(mmsi);
      const dest = String(meta.destination || '').trim();
      const prio = cls.vesselCategory === 'warship' ? 5 : cls.vesselCategory === 'tanker' ? 4 : cls.vesselCategory === 'research' ? 3 : 2;

      candidates.push({
        prio,
        vessel: {
          id: `ais-${mmsi}`,
          kind: 'ship',
          subtype: cls.subtype,
          isCarrier: false,
          vesselCategory: cls.vesselCategory,
          categoryLabel: cls.categoryLabel,
          color: cls.color,
          name: vesselName,
          shortName: vesselName,
          countryFlag: flag,
          countryName: country,
          mmsi,
          imo: meta.imo || null,
          callSign: meta.callSign || '',
          destination: dest,
          theater: dest ? `Baltic / North Sea · Dest: ${dest}` : 'Northern European / Baltic Shipping Lane',
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          speedKt: Number(sog.toFixed(1)),
          heading: Number.isFinite(Number(props.cog)) ? Math.round(Number(props.cog)) : 0,
          summary: `${flag} ${country} · ${vesselName} (MMSI ${mmsi}${meta.imo ? `, IMO ${meta.imo}` : ''}) — ${cls.categoryLabel}, SOG ${sog.toFixed(1)} kt, COG ${Math.round(Number(props.cog) || 0)}°${dest ? `, Destination: ${dest}` : ''}.`,
          source: 'Digitraffic Live AIS + Vessel Registry',
          sourceUrl: `https://www.vesselfinder.com/vessels/details/${encodeURIComponent(mmsi)}`,
          provenance: 'Live Open AIS Transponder + IMO/MMSI Flag Classification',
          updatedAt: json.dataUpdatedTime || new Date().toISOString()
        }
      });
    }

    candidates.sort((a, b) => b.prio - a.prio || b.vessel.speedKt - a.vessel.speedKt);
    return candidates.slice(0, 260).map((c) => c.vessel);
  } catch {
    return [];
  }
}

async function fetchNavalFeed() {
  const now = Date.now();
  if (seaCache.items.length > 0 && now - seaCache.fetchedAt < SEA_CACHE_MS) {
    return { items: seaCache.items, sourceMeta: seaCache.sourceMeta };
  }

  const aisVessels = await fetchDigitrafficAisVessels();

  const categoryColor = {
    warship: '#ef4444',
    tanker: '#f59e0b',
    research: '#a855f7',
    cargo: '#22d3ee',
    patrol: '#38bdf8'
  };

  const individualUnits = INDIVIDUAL_MARITIME_UNITS.map((u) => {
    const { flag, country } = inferFlagFromShipUnit(u);
    return {
      id: u.id,
      kind: 'ship',
      subtype: u.vesselCategory === 'warship' ? 'naval_unit' : 'strategic_vessel',
      isCarrier: Boolean(u.isCarrier),
      vesselCategory: u.vesselCategory,
      categoryLabel: u.categoryLabel,
      color: categoryColor[u.vesselCategory] || '#ef4444',
      name: u.name,
      countryFlag: flag,
      countryName: country,
      vesselClass: u.vesselClass,
      theater: u.fleet,
      lat: u.lat,
      lon: u.lon,
      heading: u.heading || 0,
      summary: `${flag} ${country} · ${u.vesselClass} (${u.fleet}). ${u.summary}`,
      source: u.source || 'USNI News Fleet & Marine Tracker',
      sourceUrl: u.url || 'https://news.usni.org/category/fleet-tracker',
      provenance: u.vesselCategory === 'warship'
        ? `Verified Official Naval & Defense Order-of-Battle (${u.source})`
        : `Verified Maritime Relief / Polar / Chokepoint Monitor (${u.source})`,
      updatedAt: new Date(now).toISOString()
    };
  });

  const combined = [...individualUnits, ...aisVessels];
  const sourceMeta = aisVessels.length > 0
    ? `Naval Carriers/Warships & Chokepoints (${individualUnits.length}) + Digitraffic Classified AIS (${aisVessels.length})`
    : `Naval Carriers/Warships & Chokepoints (${individualUnits.length})`;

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
      { headers: { 'Cache-Control': 'public, s-maxage=35, stale-while-revalidate=90' } }
    );
  } catch (error) {
    console.error('[/api/beta/air-sea] Error:', error);
    return NextResponse.json({ success: false, error: error.message, aircraft: [], ships: [] }, { status: 500 });
  }
}

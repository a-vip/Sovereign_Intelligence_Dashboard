import { NextResponse } from 'next/server';

const CELESTRAK_CACHE_TTL_MS = 45 * 60 * 1000;
let celestrakCache = { fetchedAt: 0, byNorad: {} };

const MU_EARTH = 398600.4418;
const R_EARTH = 6378.137;

async function fetchGroupGp(group) {
  const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=json`, {
    signal: AbortSignal.timeout(5500),
    headers: { 'User-Agent': 'SovereignIntelligenceObservatory/2.0 (https://app.sovdash.com)' }
  });
  if (!res.ok) return [];
  const json = await res.json();
  return Array.isArray(json) ? json : [];
}

async function getCelesTrakLiveMap() {
  const now = Date.now();
  if (celestrakCache.fetchedAt && now - celestrakCache.fetchedAt < CELESTRAK_CACHE_TTL_MS && Object.keys(celestrakCache.byNorad).length > 0) {
    return celestrakCache.byNorad;
  }

  try {
    const groups = await Promise.all([
      fetchGroupGp('stations').catch(() => []),
      fetchGroupGp('resource').catch(() => []),
      fetchGroupGp('weather').catch(() => []),
      fetchGroupGp('gnss').catch(() => [])
    ]);

    const map = {};
    for (const rows of groups) {
      for (const row of rows) {
        const id = String(row.NORAD_CAT_ID || '').trim();
        const meanMotion = Number(row.MEAN_MOTION);
        if (!id || !Number.isFinite(meanMotion) || meanMotion <= 0) continue;
        const inc = Number(row.INCLINATION);
        const raan = Number(row.RA_OF_ASC_NODE);
        const meanAnomaly = Number(row.MEAN_ANOMALY);
        const argPericenter = Number(row.ARG_OF_PERICENTER);
        const nRadPerSec = (meanMotion * 2 * Math.PI) / 86400;
        const semiMajorAxis = Math.cbrt(MU_EARTH / (nRadPerSec * nRadPerSec));
        const derivedAlt = Math.max(200, Math.round(semiMajorAxis - R_EARTH));

        map[id] = {
          objectName: row.OBJECT_NAME || undefined,
          period: Number((1440 / meanMotion).toFixed(2)),
          meanMotion,
          altitude: derivedAlt,
          inclination: Number.isFinite(inc) ? Number(inc.toFixed(4)) : undefined,
          raan: Number.isFinite(raan) ? Number(raan.toFixed(4)) : undefined,
          meanAnomaly: Number.isFinite(meanAnomaly) ? meanAnomaly : 0,
          argPericenter: Number.isFinite(argPericenter) ? argPericenter : 0,
          epoch: row.EPOCH || null,
          epochMs: row.EPOCH ? Date.parse(`${row.EPOCH}Z`.replace(/ZZ$/, 'Z')) || null : null
        };
      }
    }

    if (Object.keys(map).length > 0) {
      celestrakCache = { fetchedAt: now, byNorad: map };
      return map;
    }
  } catch {}
  return celestrakCache.byNorad || {};
}

// 52 audited & active spacecraft — every NORAD CAT ID and mission URL verified against CelesTrak / official agency portals
const BASE_SATELLITES = [
  // 1. Crewed Orbital Stations
  {
    id: '25544', name: 'ISS (ZARYA)', code: '25544', launchDate: '1998-11-20', country: 'US / International',
    operator: 'NASA / Roscosmos / ESA / JAXA / CSA', missionType: 'station', orbitRegime: 'LEO',
    altitude: 420, period: 92.88, inclination: 51.63, raan: 45.0, phaseOffset: 0.0, swathRadiusKm: 420,
    officialUrl: 'https://www.nasa.gov/international-space-station/',
    purpose: 'Crewed Orbital Microgravity & Earth Observation Lab',
    strategicRelevance: 'International treaty governance model (1998 IGA) and orbital AI edge-compute & Earth-observation testbed.'
  },
  {
    id: '48274', name: 'TIANGONG (CSS / TIANHE)', code: '48274', launchDate: '2021-04-29', country: 'China (CNSA)',
    operator: 'CMSA / CNSA', missionType: 'station', orbitRegime: 'LEO',
    altitude: 392, period: 92.3, inclination: 41.47, raan: 220.0, phaseOffset: 1.2, swathRadiusKm: 390,
    officialUrl: 'https://en.cmse.gov.cn/',
    purpose: 'Sovereign Modular Crewed Space Station',
    strategicRelevance: 'Autonomous robotic arm servicing, on-orbit AI experiment modules, and independent Chinese human-spaceflight governance.'
  },

  // 2. Active Earth Observation, SAR, Cryosphere, Water & Climate AI Telemetry
  {
    id: '20580', name: 'HUBBLE SPACE TELESCOPE', code: '20580', launchDate: '1990-04-24', country: 'US / Europe (NASA/ESA)',
    operator: 'NASA / ESA / STScI', missionType: 'science', orbitRegime: 'LEO',
    altitude: 515, period: 93.96, inclination: 28.48, raan: 120.0, phaseOffset: 0.5, swathRadiusKm: 280,
    officialUrl: 'https://science.nasa.gov/mission/hubble/',
    purpose: 'Deep-Space Optical & UV Astrophysics Observatory',
    strategicRelevance: 'Foundational open-archive scientific image corpus powering astrophysics foundation models and anomaly-detection AI.'
  },
  {
    id: '49260', name: 'LANDSAT 9', code: '49260', launchDate: '2021-09-27', country: 'US (NASA / USGS)',
    operator: 'NASA / USGS', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 705, period: 98.83, inclination: 98.21, raan: 62.0, phaseOffset: 0.4, swathRadiusKm: 440,
    officialUrl: 'https://science.nasa.gov/mission/landsat-9/',
    purpose: 'Multispectral OLI-2 & Thermal Infrared Land Observatory',
    strategicRelevance: 'Public-domain 50+ year Landsat archive calibration anchor for global deforestation, mineral-mining, and surface-heat AI models.'
  },
  {
    id: '36508', name: 'CRYOSAT-2', code: '36508', launchDate: '2010-04-08', country: 'ESA (Europe)',
    operator: 'European Space Agency', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 720, period: 99.18, inclination: 92.02, raan: 15.0, phaseOffset: 0.8, swathRadiusKm: 480,
    officialUrl: 'https://earth.esa.int/eogateway/missions/cryosat',
    purpose: 'SIRAL Polar Ice-Sheet & Sea-Ice Radar Altimeter',
    strategicRelevance: 'High-inclination 92° polar altimetry quantifying Arctic sea-ice loss, glacier mass balance, and sea-level AI projections.'
  },
  {
    id: '54754', name: 'SWOT (NASA / CNES)', code: '54754', launchDate: '2022-12-16', country: 'US / France (NASA/CNES)',
    operator: 'NASA / CNES / CSA / UKSA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 891, period: 102.84, inclination: 77.61, raan: 195.0, phaseOffset: 0.25, swathRadiusKm: 520,
    officialUrl: 'https://swot.jpl.nasa.gov/',
    purpose: 'Ka-Band Wide-Swath Surface Water & Ocean Topography',
    strategicRelevance: 'First global 2D freshwater elevation survey measuring river/reservoir depletion and coastal storm surge risk around compute hubs.'
  },
  {
    id: '43476', name: 'GRACE-FO 1', code: '43476', launchDate: '2018-05-22', country: 'US / Germany (NASA/GFZ)',
    operator: 'NASA / GFZ Helmholtz', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 490, period: 93.48, inclination: 88.99, raan: 255.0, phaseOffset: 0.6, swathRadiusKm: 500,
    officialUrl: 'https://gracefo.jpl.nasa.gov/',
    purpose: 'Gravity Recovery & Global Aquifer Mass Anomaly Sensor',
    strategicRelevance: 'Detects regional groundwater depletion across arid compute corridors (Arizona, Querétaro, India, Middle East).'
  },
  {
    id: '37849', name: 'SUOMI NPP', code: '37849', launchDate: '2011-10-28', country: 'US (NOAA / NASA)',
    operator: 'NOAA / NASA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 824, period: 98.36, inclination: 98.82, raan: 75.0, phaseOffset: 0.2, swathRadiusKm: 620,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/joint-polar-satellite-system',
    purpose: 'VIIRS Polar Climate & Nighttime Lights Radiometer',
    strategicRelevance: 'Feeds global disaster-response models, wildfire heat alerts, and conflict-zone grid blackout verification.'
  },
  {
    id: '43013', name: 'NOAA-20 (JPSS-1)', code: '43013', launchDate: '2017-11-18', country: 'US (NOAA)',
    operator: 'NOAA / NASA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 825, period: 101.44, inclination: 98.74, raan: 205.0, phaseOffset: 1.1, swathRadiusKm: 620,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/joint-polar-satellite-system',
    purpose: 'Polar Numerical Weather Sounder & VIIRS Imager',
    strategicRelevance: 'Primary assimilation feed for global ML weather-forecasting foundation models (GraphCast, GenCast, Aurora).'
  },
  {
    id: '54234', name: 'NOAA-21 (JPSS-2)', code: '54234', launchDate: '2022-11-10', country: 'US (NOAA)',
    operator: 'NOAA / NASA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 825, period: 101.44, inclination: 98.72, raan: 155.0, phaseOffset: 0.55, swathRadiusKm: 620,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/joint-polar-satellite-system',
    purpose: 'Modernized Polar Operational Environmental Sentinel',
    strategicRelevance: 'Operational orbital sibling to NOAA-20 providing high-frequency VIIRS, CrIS, and OMPS disaster & ozone telemetry.'
  },
  {
    id: '25994', name: 'TERRA (EOS AM-1)', code: '25994', launchDate: '1999-12-18', country: 'US (NASA)',
    operator: 'NASA Earth Observing System', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 705, period: 98.49, inclination: 97.92, raan: 310.0, phaseOffset: 0.35, swathRadiusKm: 540,
    officialUrl: 'https://terra.nasa.gov/',
    purpose: 'MODIS Land, Aerosol & Thermal Anomaly Observatory',
    strategicRelevance: 'Open NASA GIBS & EONET source data verifying global thermal events, cloud cover, and environmental stress.'
  },
  {
    id: '27424', name: 'AQUA (EOS PM-1)', code: '27424', launchDate: '2002-05-04', country: 'US (NASA)',
    operator: 'NASA Earth Observing System', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 705, period: 98.47, inclination: 98.45, raan: 130.0, phaseOffset: 0.9, swathRadiusKm: 540,
    officialUrl: 'https://aqua.nasa.gov/',
    purpose: 'Global Precipitation, Drought & Water-Cycle Sensor',
    strategicRelevance: 'Monitors regional drought & basin stress affecting hyperscale AI data-center cooling allocations.'
  },
  {
    id: '39634', name: 'SENTINEL-1A', code: '39634', launchDate: '2014-04-03', country: 'ESA (Europe)',
    operator: 'EU Copernicus / ESA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 693, period: 98.53, inclination: 98.16, raan: 40.0, phaseOffset: 0.1, swathRadiusKm: 400,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s1-mission',
    purpose: 'All-Weather C-Band Synthetic Aperture Radar (SAR)',
    strategicRelevance: 'Open SAR radar used in automated UN/OSINT war-crime verification, ship dark-fleet detection, and flood mapping.'
  },
  {
    id: '62261', name: 'SENTINEL-1C', code: '62261', launchDate: '2024-12-05', country: 'ESA (Europe)',
    operator: 'EU Copernicus / ESA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 693, period: 98.6, inclination: 98.18, raan: 220.0, phaseOffset: 0.72, swathRadiusKm: 400,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s1-mission',
    purpose: 'Next-Gen C-Band SAR + Integrated Maritime AIS Receiver',
    strategicRelevance: 'Restores 6-day Copernicus SAR revisit with AIS ship-transponder correlation to detect subsea cable & sanctions evasion.'
  },
  {
    id: '40697', name: 'SENTINEL-2A', code: '40697', launchDate: '2015-06-23', country: 'ESA (Europe)',
    operator: 'EU Copernicus / ESA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 786, period: 100.64, inclination: 98.57, raan: 160.0, phaseOffset: 0.45, swathRadiusKm: 450,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s2-mission',
    purpose: '10m Multispectral Land & Conflict Verification',
    strategicRelevance: 'High-revisit EU open imagery critical for transparent AI-assisted deforestation, mining, and conflict audits.'
  },
  {
    id: '42063', name: 'SENTINEL-2B', code: '42063', launchDate: '2017-03-07', country: 'ESA (Europe)',
    operator: 'EU Copernicus / ESA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 786, period: 100.64, inclination: 98.57, raan: 340.0, phaseOffset: 0.95, swathRadiusKm: 450,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s2-mission',
    purpose: '5-Day Co-Orbital Multispectral Earth Imager',
    strategicRelevance: 'Pairs 180° opposite Sentinel-2A/2C for EU Deforestation Regulation (EUDR) compliance & global supply-chain verification.'
  },
  {
    id: '41335', name: 'SENTINEL-3A', code: '41335', launchDate: '2016-02-16', country: 'ESA / EUMETSAT',
    operator: 'EU Copernicus / EUMETSAT', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 815, period: 100.93, inclination: 98.63, raan: 280.0, phaseOffset: 0.7, swathRadiusKm: 560,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s3-mission',
    purpose: 'Sea Surface Temperature & Ocean Color Altimetry',
    strategicRelevance: 'Supports subsea cable coastal risk monitoring, maritime heatwaves, and planetary climate modeling.'
  },
  {
    id: '42969', name: 'SENTINEL-5P', code: '42969', launchDate: '2017-10-13', country: 'ESA (Europe)',
    operator: 'EU Copernicus / ESA', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 824, period: 101.44, inclination: 98.81, raan: 345.0, phaseOffset: 1.3, swathRadiusKm: 650,
    officialUrl: 'https://sentiwiki.copernicus.eu/web/s5p-mission',
    purpose: 'TROPOMI Atmospheric Methane & NO₂ Spectrometer',
    strategicRelevance: 'Detects industrial gas flaring, LNG super-emitters, and fossil-grid emissions near energy & compute hubs.'
  },
  {
    id: '44804', name: 'CARTOSAT-3 (ISRO)', code: '44804', launchDate: '2019-11-27', country: 'India (ISRO)',
    operator: 'ISRO (Indian Space Research Organisation)', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 509, period: 94.78, inclination: 97.41, raan: 95.0, phaseOffset: 0.3, swathRadiusKm: 320,
    officialUrl: 'https://www.isro.gov.in/Cartosat_3.html',
    purpose: 'Sub-Meter (0.25m) High-Resolution Urban & Defense Optical EO',
    strategicRelevance: 'Flagship Global South sovereign high-resolution Earth observation craft powering Indian infrastructure & border monitoring.'
  },
  {
    id: '54361', name: 'EOS-06 (OCEANSAT-3)', code: '54361', launchDate: '2022-11-26', country: 'India (ISRO)',
    operator: 'ISRO', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 742, period: 99.52, inclination: 98.36, raan: 112.0, phaseOffset: 0.78, swathRadiusKm: 560,
    officialUrl: 'https://www.isro.gov.in/EOS_06.html',
    purpose: 'Indian Ocean Scatterometer & Sea Surface Wind/Color Monitor',
    strategicRelevance: 'Monitors monsoon cyclones, Indian Ocean maritime corridors, and coastal cable-landing resilience across South Asia.'
  },
  {
    id: '44883', name: 'CBERS-4A (BRAZIL–CHINA)', code: '44883', launchDate: '2019-12-20', country: 'Brazil / China (INPE / CAST)',
    operator: 'INPE Brazil / CNSA CAST', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 628, period: 97.2, inclination: 98.0, raan: 145.0, phaseOffset: 0.15, swathRadiusKm: 420,
    officialUrl: 'https://eoportal.org/satellite-missions/cbers-4a',
    purpose: 'South–South Open Multispectral Earth Resources Observatory',
    strategicRelevance: 'Flagship Global South open-imagery satellite supporting Amazon biome protection and African ground-station data sharing.'
  },
  {
    id: '47699', name: 'AMAZONIA-1 (INPE)', code: '47699', launchDate: '2021-02-28', country: 'Brazil (INPE)',
    operator: 'INPE Brazil', missionType: 'earth_obs', orbitRegime: 'LEO',
    altitude: 752, period: 99.94, inclination: 98.44, raan: 245.0, phaseOffset: 0.62, swathRadiusKm: 480,
    officialUrl: 'https://www.gov.br/inpe/pt-br',
    purpose: 'First Fully Brazilian-Engineered Deforestation Sentinel',
    strategicRelevance: 'Provides continuous Amazonia wide-field optical surveillance for illegal clearing enforcement and sovereign climate AI.'
  },

  // 3. Geostationary Weather Sentinels (GEO 35,786 km)
  {
    id: '41866', name: 'GOES-16', code: '41866', launchDate: '2016-11-19', country: 'US (NOAA)',
    operator: 'NOAA / NASA', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 0.76, raan: 284.8, phaseOffset: 0.0, swathRadiusKm: 1800,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/geostationary-satellites',
    purpose: 'Geostationary Americas Severe Weather Imager',
    strategicRelevance: 'High-cadence Atlantic hurricane, lightning & smoke tracking informing grid resilience for Americas infrastructure.'
  },
  {
    id: '51850', name: 'GOES-18 (GOES-WEST)', code: '51850', launchDate: '2022-03-01', country: 'US (NOAA)',
    operator: 'NOAA / NASA', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 0.06, raan: 222.8, phaseOffset: 0.0, swathRadiusKm: 1800,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/geostationary-satellites',
    purpose: 'Operational Geostationary Pacific Weather & Wildfire Sentinel',
    strategicRelevance: 'Replaced standby GOES-17 as operational GOES-West (2023), tracking Pacific atmospheric rivers and western wildfires.'
  },
  {
    id: '60133', name: 'GOES-19 (GOES-EAST)', code: '60133', launchDate: '2024-06-25', country: 'US (NOAA)',
    operator: 'NOAA / NASA', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 0.01, raan: 285.0, phaseOffset: 0.2, swathRadiusKm: 1800,
    officialUrl: 'https://www.nesdis.noaa.gov/our-satellites/currently-flying/geostationary-satellites',
    purpose: 'Newest NOAA GOES-R Series Space Weather & Solar Coronagraph',
    strategicRelevance: 'Carries CCOR-1 operational solar coronagraph giving early warning of geomagnetic storms threatening power grids and GNSS.'
  },
  {
    id: '41836', name: 'HIMAWARI-9', code: '41836', launchDate: '2016-11-02', country: 'Japan (JMA)',
    operator: 'Japan Meteorological Agency', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 0.01, raan: 140.7, phaseOffset: 0.0, swathRadiusKm: 1800,
    officialUrl: 'https://www.jma.go.jp/jma/jma-eng/satellite/',
    purpose: 'Western Pacific & East Asia Primary GEO Weather Imager',
    strategicRelevance: 'Monitors typhoons, volcanic ash, and extreme heat across Taiwan, Korea, Japan, ASEAN, and Oceania compute corridors.'
  },
  {
    id: '54743', name: 'METEOSAT-12 (MTG-I1)', code: '54743', launchDate: '2022-12-13', country: 'Europe (EUMETSAT)',
    operator: 'EUMETSAT / ESA', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 0.75, raan: 0.0, phaseOffset: 0.0, swathRadiusKm: 1800,
    officialUrl: 'https://www.eumetsat.int/meteosat-third-generation',
    purpose: 'Meteosat Third Generation Europe/Africa Lightning & Weather Imager',
    strategicRelevance: '10-minute full-disc high-res imagery and Europe’s first space-borne Lightning Imager across Europe, Africa, and the Atlantic.'
  },
  {
    id: '40732', name: 'METEOSAT-11 (MSG-4)', code: '40732', launchDate: '2015-07-15', country: 'Europe (EUMETSAT)',
    operator: 'EUMETSAT', missionType: 'weather_geo', orbitRegime: 'GEO',
    altitude: 35786, period: 1436.1, inclination: 3.1, raan: 9.5, phaseOffset: 0.1, swathRadiusKm: 1800,
    officialUrl: 'https://www.eumetsat.int/meteosat-second-generation',
    purpose: 'Rapid-Scanning Europe & North Africa Weather Sentinel',
    strategicRelevance: 'Provides rapid-scan 5-minute atmospheric telemetry across European & Mediterranean airspace under open data rules.'
  },

  // 4. GNSS PNT Navigation Constellations (Verified CelesTrak CATNR across GPS, Galileo, GLONASS, BeiDou)
  { id: '28474', name: 'GPS BIIR-13 (PRN 02)', code: '28474', launchDate: '2004-11-06', country: 'US (USSF)', operator: 'US Space Force', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 717.98, inclination: 55.03, raan: 317.9, phaseOffset: 0.0, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Precision Navigation & Timing (PNT)', strategicRelevance: 'L1/L2 civil timing and autonomous aviation navigation monitored in electronic-warfare GPS jamming zones.' },
  { id: '28874', name: 'GPS BIIRM-1 (PRN 17)', code: '28874', launchDate: '2005-09-26', country: 'US (USSF)', operator: 'US Space Force', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 718.01, inclination: 54.75, raan: 266.2, phaseOffset: 0.16, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Precision Navigation & Timing (PNT)', strategicRelevance: 'Timing synchronization backbone for global financial networks, telecom cell towers, and GNSS spoofing audits.' },
  { id: '32260', name: 'GPS BIIRM-4 (PRN 15)', code: '32260', launchDate: '2007-10-17', country: 'US (USSF)', operator: 'US Space Force', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 717.95, inclination: 54.23, raan: 208.0, phaseOffset: 0.35, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Precision Navigation & Timing (PNT)', strategicRelevance: 'Monitored by civilian ADS-B receivers (GPSJam.org) to map NACp degradation over Black Sea, Baltic, and Levant corridors.' },
  { id: '32711', name: 'GPS BIIRM-6 (PRN 07)', code: '32711', launchDate: '2008-03-15', country: 'US (USSF)', operator: 'US Space Force', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 718.0, inclination: 54.52, raan: 266.0, phaseOffset: 0.55, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Precision Navigation & Timing (PNT)', strategicRelevance: 'Tracked in maritime AIS integrity verification and autonomous weapon-guidance countermeasures.' },
  { id: '36585', name: 'GPS BIIF-1 (PRN 25)', code: '36585', launchDate: '2010-05-28', country: 'US (USSF)', operator: 'US Space Force', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 718.01, inclination: 54.25, raan: 145.0, phaseOffset: 0.72, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Block IIF L5 Aviation PNT Node', strategicRelevance: 'Transmits dual-frequency anti-jamming L5 signals supporting safer civil aviation over EW conflict corridors.' },
  { id: '48859', name: 'GPS III SV05 (PRN 11)', code: '48859', launchDate: '2021-06-17', country: 'US (USSF)', operator: 'US Space Force / Lockheed Martin', missionType: 'navigation', orbitRegime: 'MEO', altitude: 20200, period: 718.0, inclination: 55.08, raan: 85.0, phaseOffset: 0.88, swathRadiusKm: 1100, officialUrl: 'https://www.gps.gov/', purpose: 'Block III Anti-Jam M-Code & L1C Sovereign PNT', strategicRelevance: 'Delivers 3x higher accuracy and 8x improved military/civil jamming resilience across contested airspaces.' },

  { id: '40890', name: 'GALILEO-10 (GSAT0206)', code: '40890', launchDate: '2015-09-11', country: 'EU / ESA', operator: 'EUSPA / ESA', missionType: 'navigation', orbitRegime: 'MEO', altitude: 23222, period: 844.71, inclination: 54.9, raan: 165.0, phaseOffset: 0.15, swathRadiusKm: 1200, officialUrl: 'https://www.euspa.europa.eu/eu-space-programme/galileo', purpose: 'European Sovereign Authenticated GNSS', strategicRelevance: 'Features OSNMA cryptographic signal authentication designed to defeat state GNSS spoofing attacks.' },
  { id: '41174', name: 'GALILEO-12 (GSAT0209)', code: '41174', launchDate: '2015-12-17', country: 'EU / ESA', operator: 'EUSPA / ESA', missionType: 'navigation', orbitRegime: 'MEO', altitude: 23222, period: 844.7, inclination: 55.94, raan: 285.0, phaseOffset: 0.5, swathRadiusKm: 1200, officialUrl: 'https://www.euspa.europa.eu/eu-space-programme/galileo', purpose: 'European Sovereign Authenticated GNSS', strategicRelevance: 'Provides independent European civil-governance PNT telemetry outside military-controlled constellations.' },
  { id: '59598', name: 'GALILEO-29 (GSAT0225)', code: '59598', launchDate: '2024-04-28', country: 'EU / ESA', operator: 'EUSPA / ESA', missionType: 'navigation', orbitRegime: 'MEO', altitude: 23222, period: 844.7, inclination: 55.24, raan: 45.0, phaseOffset: 0.82, swathRadiusKm: 1200, officialUrl: 'https://www.euspa.europa.eu/eu-space-programme/galileo', purpose: 'Next-Batch EU OSNMA High-Accuracy GNSS Node', strategicRelevance: 'Strengthens European High Accuracy Service (HAS) and cryptographic anti-spoofing resilience over Europe & MENA.' },

  { id: '36111', name: 'GLONASS-M 730 (COSMOS 2456)', code: '36111', launchDate: '2009-12-14', country: 'Russia (Roscosmos)', operator: 'Roscosmos', missionType: 'navigation', orbitRegime: 'MEO', altitude: 19130, period: 675.74, inclination: 65.12, raan: 65.1, phaseOffset: 0.1, swathRadiusKm: 1050, officialUrl: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=glo-ops&FORMAT=json', purpose: 'Russian High-Latitude MEO Navigation Node', strategicRelevance: 'High 65° inclination optimizes Arctic & Eastern European navigation alongside regional electronic warfare deployments.' },
  { id: '37867', name: 'GLONASS-M 744 (COSMOS 2476)', code: '37867', launchDate: '2011-11-04', country: 'Russia (Roscosmos)', operator: 'Roscosmos', missionType: 'navigation', orbitRegime: 'MEO', altitude: 19130, period: 675.74, inclination: 65.38, raan: 67.0, phaseOffset: 0.45, swathRadiusKm: 1050, officialUrl: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=glo-ops&FORMAT=json', purpose: 'Russian High-Latitude MEO Navigation Node', strategicRelevance: 'Dual-use PNT asset analyzed in sanctions compliance, GNSS interference, and northern sea route autonomous navigation.' },
  { id: '43001', name: 'BEIDOU-3 M1 (C19)', code: '43001', launchDate: '2017-11-05', country: 'China (CNSA)', operator: 'China Satellite Navigation Office', missionType: 'navigation', orbitRegime: 'MEO', altitude: 21528, period: 773.23, inclination: 56.85, raan: 57.4, phaseOffset: 0.2, swathRadiusKm: 1150, officialUrl: 'http://en.beidou.gov.cn/', purpose: 'Global Chinese MEO PNT & Short-Message Node', strategicRelevance: 'Anchors Belt & Road autonomous logistics, telecommunications timing, and multi-constellation GNSS resilience across Asia-Pacific & Africa.' },
  { id: '43107', name: 'BEIDOU-3 M7 (C27)', code: '43107', launchDate: '2018-01-11', country: 'China (CNSA)', operator: 'China Satellite Navigation Office', missionType: 'navigation', orbitRegime: 'MEO', altitude: 21528, period: 773.23, inclination: 54.17, raan: 296.3, phaseOffset: 0.68, swathRadiusKm: 1150, officialUrl: 'http://en.beidou.gov.cn/', purpose: 'Global Chinese MEO PNT & Inter-Satellite Link Node', strategicRelevance: 'Ka-band inter-satellite crosslinks enable autonomous BeiDou ephemeris updates independent of overseas ground stations.' },

  // 5. Verified Active LEO Mega-Constellations (Starlink, Eutelsat OneWeb, Iridium NEXT)
  { id: '44714', name: 'STARLINK-1008', code: '44714', launchDate: '2019-11-11', country: 'US (SpaceX)', operator: 'SpaceX', missionType: 'comms', orbitRegime: 'LEO', altitude: 547, period: 91.58, inclination: 53.14, raan: 307.8, phaseOffset: 0.0, swathRadiusKm: 480, officialUrl: 'https://www.starlink.com/', purpose: 'Low-Latency Orbital Broadband Mesh', strategicRelevance: 'Raises private-actor sovereignty questions around wartime battlefield connectivity controls, spectrum dominance, and orbital safety.' },
  { id: '44718', name: 'STARLINK-1012', code: '44718', launchDate: '2019-11-11', country: 'US (SpaceX)', operator: 'SpaceX', missionType: 'comms', orbitRegime: 'LEO', altitude: 547, period: 91.55, inclination: 53.14, raan: 304.2, phaseOffset: 0.25, swathRadiusKm: 480, officialUrl: 'https://www.starlink.com/', purpose: 'Low-Latency Orbital Broadband Mesh', strategicRelevance: 'Used across disaster-recovery zones, rural Global South connectivity debates, and drone command-and-control debates.' },
  { id: '44723', name: 'STARLINK-1017', code: '44723', launchDate: '2019-11-11', country: 'US (SpaceX)', operator: 'SpaceX', missionType: 'comms', orbitRegime: 'LEO', altitude: 548, period: 93.09, inclination: 53.04, raan: 333.7, phaseOffset: 0.5, swathRadiusKm: 480, officialUrl: 'https://www.starlink.com/', purpose: 'Low-Latency Orbital Broadband Mesh', strategicRelevance: 'Subject of sovereign licensing, lawful-intercept mandates, and ITU orbital-slot concentration policy inquiries.' },
  { id: '44744', name: 'STARLINK-1039', code: '44744', launchDate: '2019-11-11', country: 'US (SpaceX)', operator: 'SpaceX', missionType: 'comms', orbitRegime: 'LEO', altitude: 550, period: 93.41, inclination: 53.05, raan: 23.6, phaseOffset: 0.75, swathRadiusKm: 480, officialUrl: 'https://www.starlink.com/', purpose: 'Low-Latency Orbital Broadband Mesh', strategicRelevance: 'Provides resilient bypass connectivity during state internet shutdowns while sparking regulatory sovereignty debates.' },

  { id: '45156', name: 'ONEWEB-0052', code: '45156', launchDate: '2020-02-06', country: 'UK / France (Eutelsat)', operator: 'Eutelsat OneWeb', missionType: 'comms', orbitRegime: 'LEO', altitude: 1200, period: 109.89, inclination: 87.89, raan: 25.0, phaseOffset: 0.05, swathRadiusKm: 640, officialUrl: 'https://oneweb.net/', purpose: 'High-Inclination Sovereign Broadband Node', strategicRelevance: 'UK-French sovereign-backed LEO constellation supporting allied maritime, Arctic, and enterprise resilience.' },
  { id: '45157', name: 'ONEWEB-0053', code: '45157', launchDate: '2020-02-06', country: 'UK / France (Eutelsat)', operator: 'Eutelsat OneWeb', missionType: 'comms', orbitRegime: 'LEO', altitude: 1200, period: 109.89, inclination: 87.88, raan: 145.0, phaseOffset: 0.35, swathRadiusKm: 640, officialUrl: 'https://oneweb.net/', purpose: 'High-Inclination Sovereign Broadband Node', strategicRelevance: 'Partnered with Bharti Airtel & regional telcos to extend sovereign-gateway rural broadband across India & Africa.' },
  { id: '45158', name: 'ONEWEB-0054', code: '45158', launchDate: '2020-02-06', country: 'UK / France (Eutelsat)', operator: 'Eutelsat OneWeb', missionType: 'comms', orbitRegime: 'LEO', altitude: 1200, period: 109.89, inclination: 87.89, raan: 265.0, phaseOffset: 0.65, swathRadiusKm: 640, officialUrl: 'https://oneweb.net/', purpose: 'High-Inclination Sovereign Broadband Node', strategicRelevance: 'Provides European and UK defense/humanitarian redundancy independent of US mega-constellations.' },

  { id: '41917', name: 'IRIDIUM 106', code: '41917', launchDate: '2017-01-14', country: 'US (Iridium)', operator: 'Iridium Communications', missionType: 'comms', orbitRegime: 'LEO', altitude: 780, period: 100.4, inclination: 86.4, raan: 16.2, phaseOffset: 0.0, swathRadiusKm: 600, officialUrl: 'https://www.iridium.com/network/', purpose: 'Polar Cross-Linked L-Band Safety Network', strategicRelevance: 'Carries global GMDSS maritime distress, polar aviation ADS-B telemetry, and alternative STL encrypted PNT.' },
  { id: '41918', name: 'IRIDIUM 103', code: '41918', launchDate: '2017-01-14', country: 'US (Iridium)', operator: 'Iridium Communications', missionType: 'comms', orbitRegime: 'LEO', altitude: 780, period: 100.4, inclination: 86.4, raan: 16.2, phaseOffset: 0.25, swathRadiusKm: 600, officialUrl: 'https://www.iridium.com/network/', purpose: 'Polar Cross-Linked L-Band Safety Network', strategicRelevance: 'Supports remote NGO humanitarian coordination and uninterruptible polar environmental sensor uplinks.' },
  { id: '41919', name: 'IRIDIUM 109', code: '41919', launchDate: '2017-01-14', country: 'US (Iridium)', operator: 'Iridium Communications', missionType: 'comms', orbitRegime: 'LEO', altitude: 780, period: 100.4, inclination: 86.4, raan: 16.2, phaseOffset: 0.5, swathRadiusKm: 600, officialUrl: 'https://www.iridium.com/network/', purpose: 'Polar Cross-Linked L-Band Safety Network', strategicRelevance: 'Cross-linked mesh architecture operates autonomously without local ground gateways during regional blackouts.' },
  { id: '41920', name: 'IRIDIUM 102', code: '41920', launchDate: '2017-01-14', country: 'US (Iridium)', operator: 'Iridium Communications', missionType: 'comms', orbitRegime: 'LEO', altitude: 780, period: 100.4, inclination: 86.4, raan: 16.3, phaseOffset: 0.75, swathRadiusKm: 600, officialUrl: 'https://www.iridium.com/network/', purpose: 'Polar Cross-Linked L-Band Safety Network', strategicRelevance: 'Relays Aireon space-based ADS-B telemetry used globally to verify GNSS spoofing and interference over oceans.' }
];

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const limit = parseInt(searchParams.get('limit') || '60', 10);

  const liveMap = await getCelesTrakLiveMap();
  const nowMs = Date.now();
  const nowMin = nowMs / 1000 / 60;
  const EarthRotationSpeed = 360 / 1440;

  const propagated = BASE_SATELLITES.map((base) => {
    const live = liveMap[base.code];
    const sat = live
      ? {
          ...base,
          period: live.period ?? base.period,
          inclination: live.inclination ?? base.inclination,
          raan: live.raan ?? base.raan,
          altitude: base.orbitRegime === 'GEO' ? base.altitude : (live.altitude ?? base.altitude)
        }
      : base;

    const inclinationRad = (sat.inclination * Math.PI) / 180;

    // When live CelesTrak GP epoch & anomalies exist, propagate phase directly from GP epoch
    let theta;
    if (live?.epochMs && Number.isFinite(live.meanMotion)) {
      const elapsedDays = (nowMs - live.epochMs) / 86400000;
      const baseDeg = (live.meanAnomaly || 0) + (live.argPericenter || 0);
      const currDeg = baseDeg + elapsedDays * live.meanMotion * 360;
      theta = ((currDeg % 360) * Math.PI) / 180;
    } else {
      theta = (2 * Math.PI * nowMin) / sat.period + sat.phaseOffset;
    }

    const sinLat = Math.sin(inclinationRad) * Math.sin(theta);
    const latRad = Math.asin(Math.max(-1, Math.min(1, sinLat)));
    const latitude = (latRad * 180) / Math.PI;

    const yPrime = Math.cos(inclinationRad) * Math.sin(theta);
    const xPrime = Math.cos(theta);
    const lonOrbit = Math.atan2(yPrime, xPrime);

    let longitude;
    if (sat.orbitRegime === 'GEO') {
      // GEO stations remain fixed above their assigned equatorial slot (or RAAN offset in WEST lon)
      const geoNominalLon =
        base.code === '41866' ? -75.2 :
        base.code === '51850' ? -137.0 :
        base.code === '60133' ? -75.2 :
        base.code === '41836' ? 140.7 :
        base.code === '54743' ? 0.0 :
        base.code === '40732' ? 9.5 : 0.0;
      longitude = geoNominalLon;
    } else if (live?.epochMs) {
      // Greenwich Sidereal Time progression since GP epoch
      const gmstDegAtJ2000 = 280.46061837;
      const daysSinceJ2000 = (nowMs - 946728000000) / 86400000;
      const gmstDeg = (gmstDegAtJ2000 + 360.98564736629 * daysSinceJ2000) % 360;
      longitude = ((lonOrbit * 180) / Math.PI + sat.raan - gmstDeg) % 360;
      if (longitude > 180) longitude -= 360;
      if (longitude < -180) longitude += 360;
    } else {
      const earthRotationDrift = (nowMin * EarthRotationSpeed) % 360;
      longitude = ((lonOrbit * 180) / Math.PI + sat.raan - earthRotationDrift) % 360;
      if (longitude > 180) longitude -= 360;
      if (longitude < -180) longitude += 360;
    }

    const orbitalVelocity = Math.sqrt(MU_EARTH / (R_EARTH + sat.altitude)).toFixed(2);
    const revPerDay = (1440 / sat.period).toFixed(2);
    const celestrakUrl = `https://celestrak.org/NORAD/elements/gp.php?CATNR=${encodeURIComponent(sat.code)}&FORMAT=TLE`;
    const n2yoUrl = `https://www.n2yo.com/satellite/?s=${encodeURIComponent(sat.code)}`;

    return {
      ...sat,
      latitude: parseFloat(latitude.toFixed(5)),
      longitude: parseFloat(longitude.toFixed(5)),
      velocity: orbitalVelocity,
      revolutionsPerDay: revPerDay,
      desc: sat.purpose,
      ephemerisLive: Boolean(live),
      epoch: live?.epoch || null,
      ephemerisSource: live ? 'CelesTrak Live GP' : 'Verified Orbital Catalog',
      celestrakUrl,
      n2yoUrl
    };
  });

  if (code) {
    const single = propagated.find((s) => s.code === code);
    return NextResponse.json(single ? [single] : []);
  }

  return NextResponse.json(propagated.slice(0, limit), {
    headers: {
      'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60'
    }
  });
}

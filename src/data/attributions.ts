export interface AttributionEntry {
  name: string;
  url: string;
  role: string;
  license: string;
  legitimacyNote: string;
}

export interface AttributionGroup {
  id: string;
  title: string;
  items: AttributionEntry[];
}

export const LIVE_DATA_AND_MAP_GROUPS: AttributionGroup[] = [
  {
    id: 'hazards',
    title: 'Seismic, Tsunami & Multi-Hazard Telemetry',
    items: [
      {
        name: 'USGS Earthquake Hazards Program',
        url: 'https://earthquake.usgs.gov/',
        role: 'Global M2.5+ & M4.5+ seismic GeoJSON feeds',
        license: 'US Public Domain (17 U.S.C. § 105)',
        legitimacyNote:
          'Freely reusable with agency credit and non-endorsement notice; informational reference only.',
      },
      {
        name: 'GDACS (UN OCHA & European Commission JRC)',
        url: 'https://www.gdacs.org/',
        role: 'Cyclone, flood, volcano, tsunami & Red Alert humanitarian bulletins',
        license: 'UN / EC Public Coordination Data (CC BY 4.0 JRC reuse)',
        legitimacyNote:
          'Provided "as-is" for rapid situational awareness; never substitutes for national civil defense.',
      },
      {
        name: 'NASA EONET v3, FIRMS & Worldview (EOSDIS)',
        url: 'https://eonet.gsfc.nasa.gov/',
        role: 'Open wildfire/storm/volcano events, storm tracks & orbital imagery links',
        license: 'US Public Domain (NASA Open Data)',
        legitimacyNote:
          'Open for public visualization with NASA EOSDIS credit; implies no NASA endorsement.',
      },
      {
        name: 'NOAA NWS, PTWC & NTWC',
        url: 'https://www.tsunami.gov/',
        role: 'Active Tsunami Warnings, Watches, Advisories & Pacific/National Atom statements',
        license: 'US Public Domain (17 U.S.C. § 105)',
        legitimacyNote:
          'Public US Government weather & tsunami alerts with direct links to official NOAA bulletins.',
      },
    ],
  },
  {
    id: 'weather-geo',
    title: 'Meteorology, Air Quality & Place Search',
    items: [
      {
        name: 'Open-Meteo',
        url: 'https://open-meteo.com/',
        role: 'Global weather forecasts, wind vectors & multi-day outlooks',
        license: 'CC BY 4.0 · Non-Commercial Free Tier',
        legitimacyNote:
          'Free endpoint requires attribution and non-commercial use; commercial apps require an Open-Meteo plan.',
      },
      {
        name: 'Copernicus Atmosphere Monitoring Service (CAMS)',
        url: 'https://atmosphere.copernicus.eu/',
        role: 'Air Quality Index (AQI), PM2.5 & atmospheric composition via Open-Meteo',
        license: 'CC BY 4.0 · Copernicus Open Data',
        legitimacyNote:
          'Generated using Copernicus Atmosphere Monitoring Service information with required source credit.',
      },
      {
        name: 'GeoNames',
        url: 'https://www.geonames.org/',
        role: 'Worldwide city & settlement search via Open-Meteo Geocoding API',
        license: 'CC BY 4.0',
        legitimacyNote:
          'Geographic place-name dataset used under Creative Commons Attribution 4.0 terms.',
      },
    ],
  },
  {
    id: 'osint',
    title: 'Conflict, Security & Public Safety OSINT',
    items: [
      {
        name: 'UN News (Peace & Security RSS)',
        url: 'https://news.un.org/en/news/topic/peace-and-security',
        role: 'International conflict & humanitarian security dispatches',
        license: 'UN Public RSS · Attribution & Linkback',
        legitimacyNote:
          'Displays headline summaries with direct outbound links to official UN News articles.',
      },
      {
        name: 'BBC World News RSS',
        url: 'https://www.bbc.com/news/world',
        role: 'Global breaking conflict & public-incident headlines',
        license: 'Non-Commercial RSS · Outbound Linkback Only',
        legitimacyNote:
          'Headline-only situational feed linking directly to BBC News; full articles remain on BBC.',
      },
      {
        name: 'Google News Public RSS',
        url: 'https://news.google.com/',
        role: 'Real-time conflict & security event headline discovery',
        license: 'Informational Link Aggregation · Publisher Credit',
        legitimacyNote:
          'Links directly to original reporting publishers; non-commercial situational indexing only.',
      },
    ],
  },
  {
    id: 'basemaps-geoip',
    title: 'Base Maps, Tiles & Optional IP Lookup Fallback',
    items: [
      {
        name: 'OpenFreeMap & OpenMapTiles',
        url: 'https://openfreemap.org/',
        role: 'Primary vector basemap tiles & Positron styling',
        license: 'MIT (OpenFreeMap) · BSD / CC (OpenMapTiles)',
        legitimacyNote:
          'Freely hosted open vector tiles carrying mandatory OpenFreeMap & OpenMapTiles map attribution.',
      },
      {
        name: 'OpenStreetMap Contributors',
        url: 'https://www.openstreetmap.org/copyright',
        role: 'Underlying global geographic database & raster fallback tiles',
        license: 'ODbL 1.0 (Open Data Commons)',
        legitimacyNote:
          '© OpenStreetMap contributors credit mandatory; raster tiles used strictly as low-volume fallback.',
      },
      {
        name: 'ipwho.is',
        url: 'https://ipwho.is/',
        role: 'Optional one-time approximate IP fallback when GPS is declined',
        license: 'Free Tier (Rate-Capped) · No Scraping/Resale',
        legitimacyNote:
          'Invoked strictly on explicit user Find Me consent if browser geolocation is unavailable.',
      },
      {
        name: 'GeoJS & MaxMind GeoLite2',
        url: 'https://www.maxmind.com',
        role: 'Secondary approximate IP fallback lookup',
        license: 'CC BY-SA 4.0 (GeoLite2 Attribution Required)',
        legitimacyNote:
          'Includes GeoLite2 data created by MaxMind (maxmind.com); indicates approximate region only.',
      },
    ],
  },
];

export const OPEN_SOURCE_TECH_STACK: AttributionEntry[] = [
  {
    name: 'MapLibre GL JS',
    url: 'https://maplibre.org/',
    role: 'WebGL 2D Mercator & 3D Globe renderer',
    license: 'BSD-3-Clause',
    legitimacyNote: 'Open-source vector mapping engine.',
  },
  {
    name: 'Deck.gl',
    url: 'https://deck.gl/',
    role: 'Animated wind & storm vector overlays',
    license: 'MIT',
    legitimacyNote: 'Open-source WebGL visualization framework.',
  },
  {
    name: 'Leaflet',
    url: 'https://leafletjs.com/',
    role: '2D raster fallback canvas for non-WebGL browsers',
    license: 'BSD-2-Clause',
    legitimacyNote: 'Lightweight open-source fallback map engine.',
  },
  {
    name: 'React & Vite',
    url: 'https://react.dev/',
    role: 'Reactive component architecture & bundler',
    license: 'MIT',
    legitimacyNote: 'Open-source web application framework.',
  },
  {
    name: 'Tailwind CSS & Lucide Icons',
    url: 'https://lucide.dev/',
    role: 'Responsive utility styling & vector iconography',
    license: 'MIT / ISC',
    legitimacyNote: 'Open-source UI & icon libraries.',
  },
  {
    name: 'Fontsource (Inter & JetBrains Mono)',
    url: 'https://fontsource.org/',
    role: 'Self-hosted UI & tabular monospace typography',
    license: 'SIL Open Font License 1.1',
    legitimacyNote: 'Locally bundled open fonts.',
  },
  {
    name: 'Express & Google Firebase',
    url: 'https://firebase.google.com/',
    role: 'Server telemetry proxy, Auth & accountability storage',
    license: 'MIT (Express) · Firebase Terms',
    legitimacyNote: 'Authenticated disclaimer acknowledgment persistence.',
  },
];

export const SIDEBAR_ACTIVE_FEED_SUMMARY =
  'Open public feeds active: USGS GeoJSON, GDACS (UN OCHA/EC JRC), NASA (EONET v3, FIRMS, Worldview), NOAA (NWS, PTWC, NTWC), Open-Meteo + Copernicus CAMS + GeoNames, UN News / BBC / Google News OSINT, OpenFreeMap / OpenMapTiles / OpenStreetMap (ODbL), and ipwho.is / GeoJS (MaxMind GeoLite2) fallback.';

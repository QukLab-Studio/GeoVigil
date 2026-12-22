import { ALL_CITIES } from '../data/regions.ts';
import type {
  ConfigStatusResponse,
  EonetEventDetail,
  EonetObservationPoint,
  FeedSourceStatus,
  GeocodeResult,
  HazardCategoryGroup,
  HazardEvent,
  HazardsApiResponse,
  HourlyWindow,
  WeatherTelemetry,
} from '../types/radar';

export interface FeedEnvKeys {
  isServer?: boolean;
}

export const ALLOWED_USGS_FEEDS = ['24h', '48h', '72h'] as const;
export type AllowedUsgsFeed = (typeof ALLOWED_USGS_FEEDS)[number];

export function isValidUsgsFeed(value: string): value is AllowedUsgsFeed {
  return value === '24h' || value === '48h' || value === '72h';
}

const USGS_WINDOW_HOURS: Record<AllowedUsgsFeed, number> = {
  '24h': 24,
  '48h': 48,
  '72h': 72,
};

export function getWmoDescription(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code === 1) return 'Mainly Clear';
  if (code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog & Low Visibility';
  if (code >= 51 && code <= 57) return 'Light Drizzle';
  if (code >= 61 && code <= 65) return 'Rain Showers';
  if (code === 66 || code === 67) return 'Freezing Rain';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code >= 80 && code <= 82) return 'Heavy Convective Rain';
  if (code === 85 || code === 86) return 'Snow Squalls';
  if (code >= 95) return 'Thunderstorms';
  return 'Variable Conditions';
}

export function getAqiCategory(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Sensitive Groups';
  if (aqi <= 200) return 'Unhealthy';
  return 'Very Unhealthy';
}

function formatUtcTimestamp(input: string | number | undefined): string {
  if (!input) return new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

function formatCoords(lat: number, lng: number, extra?: string): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lng >= 0 ? 'E' : 'W';
  const base = `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lng).toFixed(2)}° ${ew}`;
  return extra ? `${base} (${extra})` : base;
}

async function fetchJsonUniversal<T>(
  url: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    signal?: AbortSignal;
    isServer?: boolean;
  } = {}
): Promise<T> {
  const { headers = {}, timeoutMs = 8000, signal, isServer = false } = options;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const reqHeaders: Record<string, string> = isServer
      ? { 'User-Agent': 'GeoVigil/2.0 (Geospatial Meteorology Telemetry)', ...headers }
      : { ...headers };

    const response = await fetch(
      url,
      Object.keys(reqHeaders).length > 0
        ? { headers: reqHeaders, signal: controller.signal }
        : { signal: controller.signal }
    );
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
    }
    return (await response.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function fetchTextUniversal(
  url: string,
  options: {
    headers?: Record<string, string>;
    timeoutMs?: number;
    signal?: AbortSignal;
    isServer?: boolean;
  } = {}
): Promise<{ status: number; text: string }> {
  const { headers = {}, timeoutMs = 7500, signal, isServer = false } = options;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const reqHeaders: Record<string, string> = isServer
      ? { 'User-Agent': 'GeoVigil/2.0 (Geospatial Meteorology Telemetry)', ...headers }
      : { ...headers };

    const response = await fetch(
      url,
      Object.keys(reqHeaders).length > 0
        ? { headers: reqHeaders, signal: controller.signal }
        : { signal: controller.signal }
    );
    if (response.status === 204) {
      return { status: 204, text: '' };
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
    }
    return { status: response.status, text: await response.text() };
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

function extractCentroid(geometry?: { type?: string; coordinates?: unknown }): [number, number] | null {
  if (!geometry?.coordinates) return null;
  if (
    geometry.type === 'Point' &&
    Array.isArray(geometry.coordinates) &&
    geometry.coordinates.length >= 2
  ) {
    return [Number(geometry.coordinates[0]), Number(geometry.coordinates[1])];
  }
  const flattenPoints = (arr: unknown): Array<[number, number]> => {
    if (!Array.isArray(arr)) return [];
    if (arr.length >= 2 && typeof arr[0] === 'number' && typeof arr[1] === 'number') {
      return [[arr[0], arr[1]]];
    }
    return arr.flatMap(flattenPoints);
  };
  const pts = flattenPoints(geometry.coordinates);
  if (pts.length === 0) return null;
  const sum = pts.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
  return [sum[0] / pts.length, sum[1] / pts.length];
}

interface UsgsGeoJson {
  features?: Array<{
    id: string;
    properties?: {
      mag?: number;
      place?: string;
      time?: number;
      url?: string;
      tsunami?: number;
      alert?: string | null;
      title?: string;
    };
    geometry?: {
      coordinates?: [number, number, number?];
    };
  }>;
}

async function loadUsgsEventsUniversal(
  feedKey: AllowedUsgsFeed,
  minMag: number,
  isServer: boolean
): Promise<{ events: HazardEvent[]; status: FeedSourceStatus }> {
  const windowHours = USGS_WINDOW_HOURS[feedKey];
  const cutoffMs = Date.now() - windowHours * 3600 * 1000;
  const useDayEndpoint = windowHours <= 24;
  const url =
    minMag < 4.5
      ? useDayEndpoint
        ? 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson'
        : 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson'
      : useDayEndpoint
        ? 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson'
        : 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson';

  try {
    const data = await fetchJsonUniversal<UsgsGeoJson>(url, { isServer });
    const datedEvents: Array<{ timeMs: number; event: HazardEvent }> = [];
    for (const f of data.features ?? []) {
      const coords = f.geometry?.coordinates;
      const props = f.properties;
      if (!coords || !props) continue;
      const mag = Number(props.mag ?? 0);
      if (mag < minMag) continue;
      const eventTimeMs = typeof props.time === 'number' ? props.time : 0;
      if (eventTimeMs > 0 && eventTimeMs < cutoffMs) continue;

      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      const depth = typeof coords[2] === 'number' ? `${coords[2].toFixed(1)} km depth` : undefined;
      const isCritical = mag >= 6.0 || props.alert === 'red' || props.tsunami === 1;
      const isOrange = !isCritical && (mag >= 5.2 || props.alert === 'orange');

      datedEvents.push({
        timeMs: eventTimeMs,
        event: {
          id: `usgs-${f.id}`,
          title: props.title || `M${mag.toFixed(1)} Earthquake — ${props.place ?? 'Offshore'}`,
          category: props.tsunami === 1 ? 'Earthquake & Tsunami Alert' : 'Seismic Tectonic Event',
          categoryGroup: 'seismic',
          icon: '💥',
          source: 'USGS',
          sourceTone: 'usgs',
          severity: isCritical
            ? 'CRITICAL WATCH'
            : isOrange
              ? 'ELEVATED SEISMIC'
              : `MODERATE M${minMag.toFixed(1)}+`,
          alertLevel: isCritical ? 'red' : isOrange ? 'orange' : 'green',
          color: isCritical ? '#ef4444' : isOrange ? '#f97316' : '#f59e0b',
          lat,
          lng,
          timestamp: formatUtcTimestamp(props.time),
          coordsStr: formatCoords(lat, lng, depth),
          population:
            props.tsunami === 1
              ? 'Coastal tsunami monitoring active'
              : 'USGS PAGER automated impact estimate',
          desc: `USGS seismic sensor array registered an M${mag.toFixed(1)} earthquake near ${props.place ?? 'the epicenter'}${depth ? ` at ${depth}` : ''}.${props.tsunami === 1 ? ' Tsunami bulletin triggered by regional warning center.' : ''}`,
          localNews:
            'Verified via USGS Real-Time GeoJSON Feed. Consult local civil defense authorities for aftershock guidance.',
          url: props.url || 'https://earthquake.usgs.gov/',
          magnitude: mag,
        },
      });
    }

    datedEvents.sort((a, b) => b.timeMs - a.timeMs);
    const topEvents = datedEvents.slice(0, 80).map((item) => item.event);

    return {
      events: topEvents,
      status: {
        id: 'usgs',
        name: 'USGS Earthquakes',
        status: 'active',
        count: topEvents.length,
        note: `Live M${minMag.toFixed(1)}+ · Last ${windowHours}h GeoJSON`,
      },
    };
  } catch (err) {
    return {
      events: [],
      status: {
        id: 'usgs',
        name: 'USGS Earthquakes',
        status: 'degraded',
        count: 0,
        note: err instanceof Error ? err.message : 'Feed unavailable',
      },
    };
  }
}

interface GdacsGeoJson {
  features?: Array<{
    properties?: {
      eventid?: number | string;
      eventtype?: string;
      name?: string;
      description?: string;
      alertlevel?: string;
      country?: string;
      fromdate?: string;
      todate?: string;
      severitydata?: {
        severity?: number;
        severitytext?: string;
        severityunit?: string;
      };
      population?: {
        value?: number;
        unit?: string;
      };
      url?: {
        report?: string;
      };
    };
    geometry?: {
      type?: string;
      coordinates?: unknown;
    };
  }>;
}

async function loadGdacsEventsUniversal(
  env: FeedEnvKeys
): Promise<{ events: HazardEvent[]; status: FeedSourceStatus }> {
  const now = new Date();
  const past = new Date(now.getTime() - 21 * 86400 * 1000);
  const fromDate = past.toISOString().slice(0, 10);
  const toDate = now.toISOString().slice(0, 10);
  const url = `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC;FL;VO;WF;DR&fromdate=${fromDate}&todate=${toDate}&alertlevel=red;orange;green&pagesize=50`;

  try {
    const data = await fetchJsonUniversal<GdacsGeoJson>(url, {
      isServer: Boolean(env.isServer),
      timeoutMs: 7500,
    });
    const events: HazardEvent[] = [];

    for (const f of data.features ?? []) {
      const props = f.properties;
      const centroid = extractCentroid(f.geometry);
      if (!props || !centroid) continue;
      const [lng, lat] = centroid;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const etype = (props.eventtype || 'TC').toUpperCase();
      const alertRaw = (props.alertlevel || 'Green').toLowerCase();
      const alertLevel: HazardEvent['alertLevel'] =
        alertRaw === 'red' ? 'red' : alertRaw === 'orange' ? 'orange' : 'green';

      let categoryGroup: HazardCategoryGroup = 'disasters';
      let category = 'Severe Hydro-Meteorological Event';
      let icon = '🌀';
      let color = alertLevel === 'red' ? '#ef4444' : alertLevel === 'orange' ? '#f59e0b' : '#0ea5e9';

      if (etype === 'FL') {
        category = 'Severe Flood Alert';
        icon = '🌊';
        color = alertLevel === 'red' ? '#ef4444' : '#06b6d4';
      } else if (etype === 'VO') {
        category = 'Volcanic Eruption Alert';
        icon = '🌋';
        color = '#f97316';
      } else if (etype === 'WF') {
        categoryGroup = 'fires';
        category = 'Wildfire Emergency';
        icon = '🔥';
        color = '#ea580c';
      } else if (etype === 'DR') {
        category = 'Severe Drought Emergency';
        icon = '🌵';
        color = '#d97706';
      } else if (etype === 'TC') {
        category = 'Tropical Cyclone / Typhoon';
        icon = '🌀';
      }

      const popVal = props.population?.value;
      const popStr =
        typeof popVal === 'number' && popVal > 0
          ? `${popVal.toLocaleString('en-US')} ${props.population?.unit || 'exposed'}`
          : 'Regional impact footprint';

      const cleanDesc = (
        props.description ||
        props.severitydata?.severitytext ||
        `${category} in ${props.country || 'monitored zone'}.`
      )
        .replace(/<[^>]*>/g, '')
        .trim();

      events.push({
        id: `gdacs-${etype}-${props.eventid ?? `${lat.toFixed(2)}-${lng.toFixed(2)}`}`,
        title: props.name || `${category} — ${props.country || 'Global'}`,
        category,
        categoryGroup,
        icon,
        source: 'GDACS',
        sourceTone: 'gdacs',
        severity: `${alertRaw.toUpperCase()} ALERT`,
        alertLevel,
        color,
        lat,
        lng,
        timestamp: formatUtcTimestamp(props.todate || props.fromdate),
        coordsStr: formatCoords(lat, lng, props.severitydata?.severitytext),
        population: popStr,
        desc: cleanDesc,
        localNews: `GDACS UN/EC Multi-Agency Bulletin (${props.country || 'International'}).`,
        url: props.url?.report || 'https://www.gdacs.org/',
      });

      if (alertLevel === 'red') {
        events.push({
          id: `hum-${etype}-${props.eventid ?? `${lat.toFixed(2)}-${lng.toFixed(2)}`}`,
          title: `Humanitarian & Logistics Disruption: ${props.name || props.country || category}`,
          category: 'Humanitarian & Civil Infrastructure Watch',
          categoryGroup: 'security',
          icon: '🚨',
          source: 'GDACS',
          sourceTone: 'gdacs',
          severity: 'RED HUMANITARIAN WATCH',
          alertLevel: 'red',
          color: '#8b5cf6',
          lat: lat + 0.08,
          lng: lng + 0.08,
          timestamp: formatUtcTimestamp(props.todate || props.fromdate),
          coordsStr: formatCoords(lat, lng, 'Critical infrastructure corridor'),
          population: popStr,
          desc: `High-impact Red Alert hazard creating potential civil transit, supply chain, and shelter disruptions. ${cleanDesc}`,
          localNews:
            'Derived from GDACS Red Alert humanitarian exposure index.',
          url: props.url?.report || 'https://www.gdacs.org/',
        });
      }
    }

    const gdacsDisasterCount = events.filter((e) => e.categoryGroup !== 'security').length;

    return {
      events,
      status: {
        id: 'gdacs',
        name: 'GDACS Cyclones & Floods',
        status: 'active',
        count: gdacsDisasterCount,
        note: 'Live UN/EC GeoJSON',
      },
    };
  } catch (err) {
    // In static browser-only mode (e.g. GitHub Pages), GDACS may block cross-origin browser requests;
    // NASA EONET severe storms & volcanoes still populate disasters cleanly.
    return {
      events: [],
      status: {
        id: 'gdacs',
        name: 'GDACS Cyclones & Floods',
        status: env.isServer ? 'degraded' : 'active',
        count: 0,
        note: env.isServer
          ? err instanceof Error
            ? err.message
            : 'Feed unavailable'
          : 'Static host mode (covered via NASA EONET storms/volcanoes)',
      },
    };
  }
}

interface EonetGeoJson {
  features?: Array<{
    id?: string;
    properties?: {
      id?: string;
      title?: string;
      description?: string | null;
      link?: string;
      date?: string;
      magnitudeValue?: number | null;
      magnitudeUnit?: string | null;
      categories?: Array<{ id?: string; title?: string }>;
      sources?: Array<{ id?: string; url?: string }>;
    };
    geometry?: {
      type?: string;
      coordinates?: unknown;
    };
  }>;
}

function buildNasaFirmsUrl(lat: number, lng: number): string {
  return `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${lng.toFixed(3)},${lat.toFixed(3)},10.0z`;
}

function buildNasaWorldviewUrl(
  lat: number,
  lng: number,
  isoDate?: string,
  isStorm = false
): string {
  const span = isStorm ? 8 : 4;
  const minLng = Math.max(-180, lng - span);
  const maxLng = Math.min(180, lng + span);
  const minLat = Math.max(-85, lat - span);
  const maxLat = Math.min(85, lat + span);
  const parsed = isoDate ? new Date(isoDate) : new Date();
  const datePart = Number.isNaN(parsed.getTime())
    ? new Date().toISOString().slice(0, 10)
    : parsed.toISOString().slice(0, 10);
  return `https://worldview.earthdata.nasa.gov/?v=${minLng.toFixed(2)},${minLat.toFixed(2)},${maxLng.toFixed(2)},${maxLat.toFixed(2)}&t=${datePart}-T00%3A00%3A00Z`;
}

function isRestrictedOrNonWebUrl(rawUrl?: string): boolean {
  if (!rawUrl) return true;
  const lower = rawUrl.toLowerCase();
  if (
    lower.includes('irwin.doi.gov') ||
    lower.includes('metoc.navy.mil') ||
    lower.includes('login') ||
    lower.includes('/api/v3/events') ||
    lower.endsWith('.tcw') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.json') ||
    lower.endsWith('.xml')
  ) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol !== 'https:' && parsed.protocol !== 'http:';
  } catch {
    return true;
  }
}

function sanitizeEventUrl(
  rawSourceUrl: string | undefined,
  options: { isFire: boolean; isStorm: boolean; lat: number; lng: number; isoDate?: string }
): string {
  if (rawSourceUrl && !isRestrictedOrNonWebUrl(rawSourceUrl)) {
    return rawSourceUrl;
  }
  if (options.isFire) {
    return buildNasaFirmsUrl(options.lat, options.lng);
  }
  return buildNasaWorldviewUrl(options.lat, options.lng, options.isoDate, options.isStorm);
}

async function loadNasaWildfiresAndStormsUniversal(
  env: FeedEnvKeys
): Promise<{ events: HazardEvent[]; status: FeedSourceStatus }> {
  try {
    const categories = env.isServer
      ? 'wildfires,severeStorms'
      : 'wildfires,severeStorms,volcanoes,floods';
    const data = await fetchJsonUniversal<EonetGeoJson>(
      `https://eonet.gsfc.nasa.gov/api/v3/events/geojson?category=${categories}&status=open&limit=75`,
      { isServer: Boolean(env.isServer) }
    );
    const dedupedById = new Map<string, { timeMs: number; event: HazardEvent }>();
    for (const f of data.features ?? []) {
      const props = f.properties;
      const centroid = extractCentroid(f.geometry);
      if (!props || !centroid) continue;
      const [lng, lat] = centroid;
      const catId = props.categories?.[0]?.id ?? 'wildfires';
      const isFire = catId === 'wildfires';
      const isVolcano = catId === 'volcanoes';
      const isFlood = catId === 'floods';
      const isStorm = !isFire && !isVolcano && !isFlood;

      const icon = isFire ? '🔥' : isVolcano ? '🌋' : isFlood ? '🌊' : '🌀';
      const category = isFire
        ? 'Wildfire & Thermal Hazard'
        : isVolcano
          ? 'Volcanic Activity Alert'
          : isFlood
            ? 'Severe Flood Event'
            : 'Severe Storm System';

      const eventId = props.id || f.id || '';
      const uniqueId = `eonet-${eventId || `${lat}-${lng}`}`;
      const categoryGroup: HazardCategoryGroup = isFire || isVolcano ? 'fires' : 'disasters';
      const rawSourceUrl = props.sources?.find((s) => s.url && !isRestrictedOrNonWebUrl(s.url))?.url
        ?? props.sources?.[0]?.url;
      const magVal =
        typeof props.magnitudeValue === 'number' && Number.isFinite(props.magnitudeValue)
          ? props.magnitudeValue
          : undefined;
      const magUnit = props.magnitudeUnit ?? undefined;
      const parsedMs = props.date ? Date.parse(props.date) : 0;
      const timeMs = Number.isNaN(parsedMs) ? 0 : parsedMs;

      const candidateEvent: HazardEvent = {
        id: uniqueId,
        title: props.title || category,
        category,
        categoryGroup,
        icon,
        source: 'NASA EONET',
        sourceTone: 'eonet',
        severity: isFire ? 'ACTIVE WILDFIRE' : isVolcano ? 'VOLCANO WATCH' : 'STORM WATCH',
        alertLevel: 'orange',
        color: isFire ? '#ea580c' : isFlood ? '#06b6d4' : '#f59e0b',
        lat,
        lng,
        timestamp: formatUtcTimestamp(props.date),
        coordsStr: formatCoords(lat, lng),
        population: 'NASA Earth Observatory open tracking zone',
        desc: `NASA Earth Observatory Natural Event Tracker (EONET v3) monitors ongoing ${category.toLowerCase()} at this location.`,
        localNews: `Tracked by ${props.sources?.map((s) => s.id).join(', ') || 'NASA Earth Observatory'}.`,
        url: sanitizeEventUrl(rawSourceUrl, {
          isFire,
          isStorm,
          lat,
          lng,
          isoDate: props.date,
        }),
        eonetId: eventId || undefined,
        isoDate: props.date,
        magnitudeValue: magVal,
        magnitudeUnit: magUnit,
      };

      const existing = dedupedById.get(uniqueId);
      if (!existing || timeMs >= existing.timeMs) {
        dedupedById.set(uniqueId, { timeMs, event: candidateEvent });
      }
    }
    const events = Array.from(dedupedById.values()).map((entry) => entry.event);
    const fireCount = events.filter((e) => e.categoryGroup === 'fires').length;
    return {
      events,
      status: {
        id: 'fires',
        name: 'NASA EONET Wildfires',
        status: 'active',
        count: fireCount,
        note: 'Open EONET v3',
      },
    };
  } catch (err) {
    return {
      events: [],
      status: {
        id: 'fires',
        name: 'NASA Wildfires',
        status: 'degraded',
        count: 0,
        note: err instanceof Error ? err.message : 'Feed unavailable',
      },
    };
  }
}

interface EonetEventApiResponse {
  id?: string;
  title?: string;
  description?: string | null;
  closed?: string | null;
  link?: string;
  categories?: Array<{ id?: string; title?: string }>;
  sources?: Array<{ id?: string; url?: string }>;
  geometry?: Array<{
    date?: string;
    type?: string;
    coordinates?: unknown;
    magnitudeValue?: number | null;
    magnitudeUnit?: string | null;
  }>;
}

export async function loadEonetEventDetailUniversal(
  eventId: string,
  isServer = false,
  signal?: AbortSignal
): Promise<EonetEventDetail> {
  const safeId = eventId.trim();
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(safeId)) {
    throw new Error('Invalid EONET event identifier.');
  }

  const data = await fetchJsonUniversal<EonetEventApiResponse>(
    `https://eonet.gsfc.nasa.gov/api/v3/events/${encodeURIComponent(safeId)}`,
    { isServer, timeoutMs: 8000, signal }
  );

  const observations: EonetObservationPoint[] = [];
  for (const geom of data.geometry ?? []) {
    const centroid = extractCentroid(geom);
    if (!centroid) continue;
    const [lng, lat] = centroid;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const isoDate = geom.date || '';
    const magVal =
      typeof geom.magnitudeValue === 'number' && Number.isFinite(geom.magnitudeValue)
        ? geom.magnitudeValue
        : undefined;
    const magUnit = geom.magnitudeUnit ?? undefined;
    observations.push({
      date: isoDate,
      timestamp: formatUtcTimestamp(isoDate),
      lat,
      lng,
      coordsStr: formatCoords(lat, lng),
      magnitudeValue: magVal,
      magnitudeUnit: magUnit,
    });
  }

  observations.sort((a, b) => {
    const ta = a.date ? Date.parse(a.date) : 0;
    const tb = b.date ? Date.parse(b.date) : 0;
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });

  return {
    id: data.id || safeId,
    title: data.title || safeId,
    description: data.description ?? null,
    closed: data.closed ?? null,
    link: data.link || `https://eonet.gsfc.nasa.gov/api/v3/events/${encodeURIComponent(safeId)}`,
    categories: (data.categories ?? [])
      .filter((c): c is { id: string; title: string } => Boolean(c.id && c.title)),
    sources: (data.sources ?? [])
      .filter((s): s is { id: string; url: string } => Boolean(s.id && s.url)),
    observations,
  };
}

function buildAdvice(
  tempC: number,
  precipProb: number,
  windSpeedKmh: number,
  windGustsKmh: number,
  uvMax: number,
  aqi: number,
  wmoCode: number
): {
  commuteAdvice: string;
  exerciseAdvice: string;
  attireAdvice: string;
  advisoryNotice: string;
} {
  const commuteParts: string[] = [];
  if (wmoCode >= 95)
    commuteParts.push('Thunderstorm cells in region; expect surface ponding and transit delays.');
  else if (precipProb >= 60 || (wmoCode >= 61 && wmoCode <= 82))
    commuteParts.push('Wet roadways increase braking distances; allow extra transit margin.');
  else if (wmoCode === 45 || wmoCode === 48)
    commuteParts.push('Dense fog reduces visibility; maintain safe following distances.');
  else if (tempC <= 1)
    commuteParts.push('Sub-zero surface risk; watch bridges and shaded overpasses for black ice.');
  else commuteParts.push('Nominal surface visibility and roadway conditions across primary corridors.');
  if (windGustsKmh >= 55)
    commuteParts.push(
      `Strong crosswind gusts (${Math.round(windGustsKmh)} km/h) affect elevated viaducts.`
    );

  let exerciseAdvice = 'Favorable outdoor athletic conditions with standard hydration.';
  if (aqi > 150) exerciseAdvice = 'Unhealthy air quality; shift endurance training indoors.';
  else if (aqi > 100)
    exerciseAdvice =
      'Moderate-high particulates; sensitive groups should limit prolonged outdoor exertion.';
  else if (tempC >= 32)
    exerciseAdvice =
      'High thermal stress; restrict outdoor runs to early morning or post-sunset windows.';
  else if (tempC <= -10)
    exerciseAdvice = 'Severe cold exposure; prefer indoor conditioning and protect extremities.';
  else if (uvMax >= 8)
    exerciseAdvice = 'Peak solar radiation 11:00–15:00; schedule outdoor workouts early or late.';

  let attireAdvice = 'Breathable mid-layer with light wind-resistant outer shell.';
  if (tempC <= -10)
    attireAdvice =
      'Expedition thermal base layer, insulated parka, windproof gloves, and face protection.';
  else if (tempC <= 5)
    attireAdvice = 'Insulated coat, layered knitwear, scarf, and water-resistant footwear.';
  else if (tempC <= 16)
    attireAdvice = 'Light jacket or trench over breathable cotton or merino layers.';
  else if (tempC >= 28)
    attireAdvice = 'Lightweight moisture-wicking fabrics, UV sunglasses, and broad-spectrum SPF.';
  if (precipProb >= 45) attireAdvice += ' Carry a compact waterproof shell or umbrella.';

  const alerts: string[] = [];
  if (windGustsKmh >= 55) alerts.push(`High Wind Gust Watch (${Math.round(windGustsKmh)} km/h)`);
  if (precipProb >= 70) alerts.push(`Heavy Precipitation Risk (${Math.round(precipProb)}%)`);
  if (aqi > 100) alerts.push(`Elevated Particulate Advisory (AQI ${Math.round(aqi)})`);
  if (tempC <= -10) alerts.push(`Extreme Cold Exposure Risk (${Math.round(tempC)}°C)`);
  if (tempC >= 34) alerts.push(`Heat Stress Watch (${Math.round(tempC)}°C)`);
  if (uvMax >= 8) alerts.push(`High UV Index (${uvMax.toFixed(0)})`);

  const advisoryNotice =
    alerts.length > 0
      ? `Active Meteorological Watch: ${alerts.join(' · ')}. Wind ${Math.round(windSpeedKmh)} km/h.`
      : `Nominal Atmospheric Conditions: ${getWmoDescription(wmoCode)} · Winds ${Math.round(windSpeedKmh)} km/h (gusts ${Math.round(windGustsKmh)} km/h).`;

  return {
    commuteAdvice: commuteParts.join(' '),
    exerciseAdvice,
    attireAdvice,
    advisoryNotice,
  };
}

function pickHourlySample(
  times: string[],
  temps: number[],
  codes: number[],
  precipProbs: number[],
  targetHour: number,
  label: string,
  icon: string
): HourlyWindow {
  let bestIdx = 0;
  let bestDiff = 999;
  for (let i = 0; i < Math.min(times.length, 24); i++) {
    const hourStr = times[i]?.slice(11, 13);
    const hr = Number(hourStr);
    if (!Number.isNaN(hr)) {
      const diff = Math.abs(hr - targetHour);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
  }
  const t = Math.round(temps[bestIdx] ?? 15);
  const wmo = codes[bestIdx] ?? 0;
  const pop = Math.round(precipProbs[bestIdx] ?? 0);
  return {
    label,
    icon,
    desc: `${getWmoDescription(wmo)}${pop >= 30 ? ` (${pop}% rain)` : ''}`,
    tempC: t,
  };
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&lsquo;|&rsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, '—')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractXmlTag(block: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i'));
  return m ? decodeXmlEntities(m[1]) : '';
}

function extractAtomLink(block: string): string {
  const alt =
    block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*\/?>/i) ||
    block.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']alternate["'][^>]*\/?>/i) ||
    block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
  return alt?.[1] ? alt[1].trim() : '';
}

async function loadGdacsTsunamiEventsUniversal(
  env: FeedEnvKeys
): Promise<{ events: HazardEvent[]; failed: boolean }> {
  const now = new Date();
  const past = new Date(now.getTime() - 21 * 86400 * 1000);
  const fromDate = past.toISOString().slice(0, 10);
  const toDate = now.toISOString().slice(0, 10);
  const url = `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TS&fromdate=${fromDate}&todate=${toDate}&alertlevel=red;orange;green&pagesize=20`;

  try {
    const { status, text } = await fetchTextUniversal(url, {
      isServer: Boolean(env.isServer),
      timeoutMs: 6500,
    });
    if (status === 204 || !text.trim()) return { events: [], failed: false };
    const data = JSON.parse(text) as GdacsGeoJson;
    const events: HazardEvent[] = [];

    for (const f of data.features ?? []) {
      const props = f.properties;
      const centroid = extractCentroid(f.geometry);
      if (!props || !centroid) continue;
      const [lng, lat] = centroid;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const alertRaw = (props.alertlevel || 'Orange').toLowerCase();
      const alertLevel: HazardEvent['alertLevel'] =
        alertRaw === 'red' ? 'red' : alertRaw === 'orange' ? 'orange' : 'green';
      const popVal = props.population?.value;
      const popStr =
        typeof popVal === 'number' && popVal > 0
          ? `${popVal.toLocaleString('en-US')} ${props.population?.unit || 'exposed'}`
          : 'Coastal basin monitoring zone';
      const cleanDesc = (
        props.description ||
        props.severitydata?.severitytext ||
        `GDACS Tsunami watch in ${props.country || 'monitored coastal basin'}.`
      )
        .replace(/<[^>]*>/g, '')
        .trim();

      events.push({
        id: `gdacs-TS-${props.eventid ?? `${lat.toFixed(2)}-${lng.toFixed(2)}`}`,
        title: props.name || `Tsunami Alert — ${props.country || 'Coastal Basin'}`,
        category: 'Tsunami Alert',
        categoryGroup: 'disasters',
        icon: '🌊',
        source: 'GDACS',
        sourceTone: 'gdacs',
        severity: `${alertRaw.toUpperCase()} TSUNAMI`,
        alertLevel,
        color: alertLevel === 'red' ? '#ef4444' : alertLevel === 'orange' ? '#f97316' : '#0ea5e9',
        lat,
        lng,
        timestamp: formatUtcTimestamp(props.todate || props.fromdate),
        coordsStr: formatCoords(lat, lng, props.severitydata?.severitytext),
        population: popStr,
        desc: cleanDesc,
        localNews: `GDACS UN/EC Tsunami Coordination Bulletin (${props.country || 'International'}).`,
        url: props.url?.report || 'https://www.gdacs.org/',
      });
    }
    return { events, failed: false };
  } catch {
    return { events: [], failed: true };
  }
}

interface NwsAlertsGeoJson {
  features?: Array<{
    id?: string;
    properties?: {
      id?: string;
      event?: string;
      severity?: string;
      headline?: string;
      description?: string;
      areaDesc?: string;
      sent?: string;
      web?: string;
    };
    geometry?: {
      type?: string;
      coordinates?: unknown;
    } | null;
  }>;
}

async function loadNoaaTsunamiEventsUniversal(
  env: FeedEnvKeys
): Promise<{ events: HazardEvent[]; status: FeedSourceStatus; failed: boolean }> {
  const events: HazardEvent[] = [];
  let activeCount = 0;
  let nwsFailed = false;
  let atomSuccessCount = 0;

  // 1. NOAA / NWS Active Tsunami Warnings, Advisories & Watches (CORS-friendly GeoJSON)
  try {
    const nws = await fetchJsonUniversal<NwsAlertsGeoJson>(
      'https://api.weather.gov/alerts/active?event=Tsunami%20Warning,Tsunami%20Advisory,Tsunami%20Watch',
      { isServer: Boolean(env.isServer), timeoutMs: 6500 }
    );
    for (const f of nws.features ?? []) {
      const props = f.properties;
      const centroid = f.geometry ? extractCentroid(f.geometry) : null;
      if (!props || !centroid) continue;
      const [lng, lat] = centroid;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const evName = props.event || 'Tsunami Advisory';
      const isWarning = /warning/i.test(evName);
      const alertLevel: HazardEvent['alertLevel'] = isWarning ? 'red' : 'orange';
      activeCount += 1;

      events.push({
        id: `noaa-nws-${props.id || f.id || `${lat.toFixed(2)}-${lng.toFixed(2)}`}`,
        title: props.headline || `${evName} — ${props.areaDesc || 'Coastal Zone'}`,
        category: 'Tsunami Warning & Coastal Alert',
        categoryGroup: 'disasters',
        icon: '🌊',
        source: 'NOAA NWS',
        sourceTone: 'noaa',
        severity: evName.toUpperCase(),
        alertLevel,
        color: isWarning ? '#ef4444' : '#f97316',
        lat,
        lng,
        timestamp: formatUtcTimestamp(props.sent),
        coordsStr: formatCoords(lat, lng, props.areaDesc?.slice(0, 48)),
        population: props.areaDesc || 'Coastal tsunami alert corridor',
        desc: (props.description || `${evName} issued by NOAA National Weather Service.`).slice(0, 420),
        localNews: 'Official NOAA / National Weather Service Active Tsunami Alert.',
        url: props.web || 'https://www.tsunami.gov/',
      });
    }
  } catch {
    nwsFailed = true;
  }

  // 2. NOAA PTWC & NTWC Atom XML Feeds (Server-side only to avoid CORS rejections in static hosts)
  if (env.isServer) {
    const feeds: Array<{ label: string; url: string }> = [
      { label: 'NOAA PTWC', url: 'https://www.tsunami.gov/events/xml/PHEBAtom.xml' },
      { label: 'NOAA NTWC', url: 'https://www.tsunami.gov/events/xml/PAAQAtom.xml' },
    ];

    const atomResults = await Promise.all(
      feeds.map(async ({ label, url }) => {
        try {
          const { text } = await fetchTextUniversal(url, { isServer: true, timeoutMs: 6500 });
          return { label, text, ok: true };
        } catch {
          return { label, text: '', ok: false };
        }
      })
    );

    const seenTsunamiCoord = new Set<string>();
    for (const { label, text, ok } of atomResults) {
      if (ok) atomSuccessCount += 1;
      if (!text) continue;
      const feedTitle = extractXmlTag(text.split(/<entry[\s>]/i)[0] || '', 'title');
      const entries = [...text.matchAll(/<entry[\s>]([\s\S]*?)<\/entry>/gi)].slice(0, 8);

      for (const match of entries) {
        const block = match[1] || '';
        const entryTitle = extractXmlTag(block, 'title');
        const entryId = extractXmlTag(block, 'id');
        const updated = extractXmlTag(block, 'updated');
        const summary = extractXmlTag(block, 'summary');
        const link = extractAtomLink(block) || 'https://www.tsunami.gov/';

        const geoRss = extractXmlTag(block, 'georss:point');
        let lat = Number.NaN;
        let lng = Number.NaN;
        if (geoRss) {
          const parts = geoRss.trim().split(/[\s,]+/);
          lat = Number(parts[0]);
          lng = Number(parts[1]);
        } else {
          const gLat = extractXmlTag(block, 'geo:lat');
          const gLng = extractXmlTag(block, 'geo:long');
          if (gLat && gLng) {
            lat = Number(gLat);
            lng = Number(gLng);
          }
        }
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        const coordBucket = `${lat.toFixed(1)},${lng.toFixed(1)},${updated.slice(0, 13)}`;
        if (seenTsunamiCoord.has(coordBucket)) continue;
        seenTsunamiCoord.add(coordBucket);

        const headerCheck = `${feedTitle} ${entryTitle}`
          .replace(/tsunami\s+warning\s+center/gi, '')
          .trim();
        const isInfoStatement = /\binformation\s+statement\b/i.test(headerCheck);
        const isWarning = !isInfoStatement && /\btsunami\s+warning\b/i.test(headerCheck);
        const isWatchOrAdvisory =
          !isInfoStatement && !isWarning && /\btsunami\s+(watch|advisory)\b/i.test(headerCheck);
        const alertLevel: HazardEvent['alertLevel'] = isWarning
          ? 'red'
          : isWatchOrAdvisory
            ? 'orange'
            : 'info';

        events.push({
          id: `noaa-${label.replace(/\s+/g, '-').toLowerCase()}-${(entryId || `${lat.toFixed(2)}-${lng.toFixed(2)}-${updated}`).replace(/[^A-Za-z0-9_-]/g, '').slice(-32)}`,
          title: entryTitle ? `Tsunami Bulletin: ${entryTitle}` : `${label} Tsunami Statement`,
          category: isWarning
            ? 'Tsunami Warning'
            : isWatchOrAdvisory
              ? 'Tsunami Watch / Advisory'
              : 'Tsunami Information Statement',
          categoryGroup: 'disasters',
          icon: '🌊',
          source: label,
          sourceTone: 'noaa',
          severity: isWarning
            ? 'TSUNAMI WARNING'
            : isWatchOrAdvisory
              ? 'TSUNAMI WATCH'
              : 'TSUNAMI STATEMENT',
          alertLevel,
          color: isWarning ? '#ef4444' : isWatchOrAdvisory ? '#f97316' : '#0ea5e9',
          lat,
          lng,
          timestamp: formatUtcTimestamp(updated),
          coordsStr: formatCoords(lat, lng, feedTitle ? feedTitle.slice(0, 36) : undefined),
          population: isWarning || isWatchOrAdvisory ? 'Active coastal tsunami watch zone' : 'Seismic tsunami evaluation bulletin',
          desc: summary || `${label} issued ${feedTitle || 'Tsunami Bulletin'} for ${entryTitle || 'monitored basin'}.`,
          localNews: `Official ${label} Atom Telemetry (${feedTitle || 'Tsunami Monitoring'}).`,
          url: link,
        });
      }
    }
  }

  const failed = env.isServer ? nwsFailed && atomSuccessCount === 0 : nwsFailed;

  return {
    events,
    failed,
    status: {
      id: 'tsunami',
      name: 'NOAA & GDACS Tsunamis',
      status: failed ? 'degraded' : 'active',
      count: events.length,
      note: failed
        ? 'NOAA tsunami feeds unavailable'
        : env.isServer
          ? activeCount > 0
            ? `${activeCount} active NWS warning/watch`
            : 'Live PTWC/NTWC & NWS monitoring'
          : 'Live NOAA NWS coastal alerts',
    },
  };
}

interface GazetteerEntry {
  lat: number;
  lng: number;
  label: string;
}

const CONFLICT_AND_COUNTRY_GAZETTEER: Array<{ terms: string[]; lat: number; lng: number; label: string }> = [
  // Specific hotspots, waterways & cities first (before broad country names)
  { terms: ['gaza strip', 'gaza city', 'nasser hospital', 'khan younis', 'rafah', 'gaza'], lat: 31.5017, lng: 34.4668, label: 'Gaza Strip' },
  { terms: ['west bank', 'ramallah', 'jenin', 'nablus', 'hebron'], lat: 31.9038, lng: 35.2034, label: 'West Bank' },
  { terms: ['tel aviv', 'jaffa'], lat: 32.0853, lng: 34.7818, label: 'Tel Aviv, Israel' },
  { terms: ['jerusalem'], lat: 31.7683, lng: 35.2137, label: 'Jerusalem' },
  { terms: ['haifa'], lat: 32.794, lng: 34.9896, label: 'Haifa, Israel' },
  { terms: ['beirut'], lat: 33.8938, lng: 35.5018, label: 'Beirut, Lebanon' },
  { terms: ['damascus'], lat: 33.5138, lng: 36.2765, label: 'Damascus, Syria' },
  { terms: ['aleppo'], lat: 36.2021, lng: 37.1343, label: 'Aleppo, Syria' },
  { terms: ['tehran'], lat: 35.6892, lng: 51.389, label: 'Tehran, Iran' },
  { terms: ['strait of hormuz', 'hormuz', 'persian gulf'], lat: 26.5667, lng: 56.25, label: 'Strait of Hormuz' },
  { terms: ['hodeidah'], lat: 14.7979, lng: 42.9545, label: 'Hodeidah, Yemen' },
  { terms: ['sanaa'], lat: 15.3694, lng: 44.191, label: 'Sanaa, Yemen' },
  { terms: ['red sea', 'bab el-mandeb', 'bab al-mandab'], lat: 13.5, lng: 42.8, label: 'Red Sea Corridor' },
  { terms: ['baghdad'], lat: 33.3152, lng: 44.3661, label: 'Baghdad, Iraq' },
  { terms: ['kyiv', 'kiev'], lat: 50.4501, lng: 30.5234, label: 'Kyiv, Ukraine' },
  { terms: ['kharkiv'], lat: 49.9935, lng: 36.2304, label: 'Kharkiv, Ukraine' },
  { terms: ['odesa', 'odessa'], lat: 46.4825, lng: 30.7233, label: 'Odesa, Ukraine' },
  { terms: ['dnipro'], lat: 48.4647, lng: 35.0462, label: 'Dnipro, Ukraine' },
  { terms: ['zaporizhzhia'], lat: 47.8388, lng: 35.1396, label: 'Zaporizhzhia, Ukraine' },
  { terms: ['donetsk', 'donbas', 'pokrovsk', 'bakhmut', 'luhansk'], lat: 48.0159, lng: 37.8029, label: 'Donbas Frontline, Ukraine' },
  { terms: ['crimea', 'sevastopol', 'black sea'], lat: 44.6167, lng: 33.5254, label: 'Crimea / Black Sea' },
  { terms: ['lviv'], lat: 49.8397, lng: 24.0297, label: 'Lviv, Ukraine' },
  { terms: ['belgorod'], lat: 50.5997, lng: 36.5983, label: 'Belgorod, Russia' },
  { terms: ['kursk'], lat: 51.7373, lng: 36.1874, label: 'Kursk Region, Russia' },
  { terms: ['moscow'], lat: 55.7558, lng: 37.6173, label: 'Moscow, Russia' },
  { terms: ['rakhine'], lat: 20.1, lng: 93.5, label: 'Rakhine State, Myanmar' },
  { terms: ['mandalay'], lat: 21.9588, lng: 96.0891, label: 'Mandalay, Myanmar' },
  { terms: ['yangon'], lat: 16.8409, lng: 96.1735, label: 'Yangon, Myanmar' },
  { terms: ['naypyidaw', 'shan state'], lat: 19.7633, lng: 96.0785, label: 'Myanmar' },
  { terms: ['el fasher', 'darfur'], lat: 13.6279, lng: 25.3494, label: 'Darfur, Sudan' },
  { terms: ['khartoum', 'omdurman', 'port sudan'], lat: 15.5007, lng: 32.5599, label: 'Khartoum, Sudan' },
  { terms: ['goma', 'north kivu', 'south kivu'], lat: -1.6585, lng: 29.2205, label: 'North Kivu, DR Congo' },
  { terms: ['kinshasa'], lat: -4.4419, lng: 15.2663, label: 'Kinshasa, DR Congo' },
  { terms: ['port-au-prince'], lat: 18.5944, lng: -72.3074, label: 'Port-au-Prince, Haiti' },
  { terms: ['mogadishu'], lat: 2.0469, lng: 45.3182, label: 'Mogadishu, Somalia' },
  { terms: ['bamako'], lat: 12.6392, lng: -8.0029, label: 'Bamako, Mali' },
  { terms: ['ouagadougou'], lat: 12.3714, lng: -1.5197, label: 'Ouagadougou, Burkina Faso' },
  { terms: ['abuja', 'borno'], lat: 9.0765, lng: 7.3986, label: 'Nigeria' },
  { terms: ['kabul'], lat: 34.5553, lng: 69.2075, label: 'Kabul, Afghanistan' },
  { terms: ['islamabad', 'peshawar', 'quetta'], lat: 33.6844, lng: 73.0479, label: 'Pakistan' },
  { terms: ['south china sea'], lat: 14.5, lng: 114.5, label: 'South China Sea' },
  { terms: ['taiwan strait', 'taipei'], lat: 24.15, lng: 119.8, label: 'Taiwan Strait' },
  { terms: ['pyongyang', 'korean peninsula'], lat: 39.0392, lng: 125.7625, label: 'Korean Peninsula' },
  { terms: ['ontario mills', 'riverside', 'san bernardino'], lat: 34.0633, lng: -117.6509, label: 'Inland Empire, CA, USA' },
  { terms: ['sac state', 'sacramento'], lat: 38.5816, lng: -121.4944, label: 'Sacramento, CA, USA' },
  { terms: ['los angeles'], lat: 34.0522, lng: -118.2437, label: 'Los Angeles, CA, USA' },
  { terms: ['new york', 'manhattan', 'brooklyn'], lat: 40.7128, lng: -74.006, label: 'New York, USA' },
  { terms: ['chicago'], lat: 41.8781, lng: -87.6298, label: 'Chicago, IL, USA' },
  { terms: ['florida', 'miami'], lat: 26.7153, lng: -80.0534, label: 'Florida, USA' },
  { terms: ['texas', 'houston', 'dallas', 'austin'], lat: 31.0, lng: -97.5, label: 'Texas, USA' },
  { terms: ['california'], lat: 36.7783, lng: -119.4179, label: 'California, USA' },
  { terms: ['london'], lat: 51.5072, lng: -0.1276, label: 'London, UK' },
  { terms: ['paris'], lat: 48.8566, lng: 2.3522, label: 'Paris, France' },
  { terms: ['berlin'], lat: 52.52, lng: 13.405, label: 'Berlin, Germany' },
  { terms: ['cairo', 'sinai'], lat: 30.0444, lng: 31.2357, label: 'Egypt' },
  { terms: ['addis ababa'], lat: 9.032, lng: 38.7469, label: 'Ethiopia' },
  { terms: ['bogota'], lat: 4.711, lng: -74.0721, label: 'Colombia' },
  { terms: ['culiacan', 'guadalajara', 'sinaloa'], lat: 23.6345, lng: -102.5528, label: 'Mexico' },
  // Broad country / regional fallbacks
  { terms: ['southern lebanon', 'lebanon', 'lebanese'], lat: 33.3, lng: 35.4, label: 'Lebanon' },
  { terms: ['israel', 'israeli'], lat: 31.8, lng: 34.85, label: 'Israel' },
  { terms: ['syria', 'syrian'], lat: 34.8021, lng: 38.9968, label: 'Syria' },
  { terms: ['iran', 'iranian'], lat: 32.4279, lng: 53.688, label: 'Iran' },
  { terms: ['yemen', 'houthi'], lat: 15.3694, lng: 44.191, label: 'Yemen' },
  { terms: ['iraq'], lat: 33.3152, lng: 44.3661, label: 'Iraq' },
  { terms: ['ukraine', 'ukrainian'], lat: 49.0, lng: 31.4, label: 'Ukraine' },
  { terms: ['russia', 'russian'], lat: 55.7558, lng: 37.6173, label: 'Russia' },
  { terms: ['myanmar', 'burma'], lat: 19.7633, lng: 96.0785, label: 'Myanmar' },
  { terms: ['sudan'], lat: 15.5007, lng: 32.5599, label: 'Sudan' },
  { terms: ['dr congo', 'democratic republic of congo'], lat: -4.4419, lng: 15.2663, label: 'DR Congo' },
  { terms: ['haiti'], lat: 18.5944, lng: -72.3074, label: 'Haiti' },
  { terms: ['somalia'], lat: 2.0469, lng: 45.3182, label: 'Somalia' },
  { terms: ['sahel', 'mali'], lat: 12.6392, lng: -8.0029, label: 'Mali / Sahel' },
  { terms: ['burkina faso'], lat: 12.3714, lng: -1.5197, label: 'Burkina Faso' },
  { terms: ['nigeria'], lat: 9.0765, lng: 7.3986, label: 'Nigeria' },
  { terms: ['afghanistan'], lat: 34.5553, lng: 69.2075, label: 'Afghanistan' },
  { terms: ['pakistan'], lat: 33.6844, lng: 73.0479, label: 'Pakistan' },
  { terms: ['taiwan'], lat: 24.15, lng: 119.8, label: 'Taiwan' },
  { terms: ['north korea'], lat: 39.0392, lng: 125.7625, label: 'Korean Peninsula' },
  { terms: ['uk', 'britain'], lat: 51.5072, lng: -0.1276, label: 'United Kingdom' },
  { terms: ['france'], lat: 48.8566, lng: 2.3522, label: 'France' },
  { terms: ['germany'], lat: 52.52, lng: 13.405, label: 'Germany' },
  { terms: ['egypt'], lat: 30.0444, lng: 31.2357, label: 'Egypt' },
  { terms: ['ethiopia'], lat: 9.032, lng: 38.7469, label: 'Ethiopia' },
  { terms: ['colombia'], lat: 4.711, lng: -74.0721, label: 'Colombia' },
  { terms: ['mexico'], lat: 23.6345, lng: -102.5528, label: 'Mexico' },
];

const osintGeocodeMemo = new Map<string, GazetteerEntry | null>();

function matchGazetteerLocation(text: string): GazetteerEntry | null {
  const lower = text.toLowerCase();
  for (const entry of CONFLICT_AND_COUNTRY_GAZETTEER) {
    for (const term of entry.terms) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        return { lat: entry.lat, lng: entry.lng, label: entry.label };
      }
    }
  }
  for (const city of ALL_CITIES) {
    if (city.name.length < 4) continue;
    const escapedCity = city.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escapedCity}\\b`, 'i').test(lower)) {
      return { lat: city.lat, lng: city.lng, label: `${city.name}, ${city.country}` };
    }
  }
  for (const city of ALL_CITIES) {
    if (city.country.length < 4 || city.country.includes('(')) continue;
    const escapedCountry = city.country.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escapedCountry}\\b`, 'i').test(lower)) {
      return { lat: city.lat, lng: city.lng, label: city.country };
    }
  }
  return null;
}

function extractPlaceCandidates(title: string): string[] {
  const cleaned = title.replace(/\s+[-|]\s+[^-|]+$/, '').trim();
  const candidates: string[] = [];
  const prepMatches = cleaned.matchAll(/\b(?:in|near|at|outside|across)\s+([A-Z][a-zA-Z'-]+(?:\s+[A-Z][a-zA-Z'-]+){0,2})/g);
  for (const m of prepMatches) {
    const place = m[1]?.trim();
    if (place && !/^(The|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/i.test(place)) {
      candidates.push(place);
    }
  }
  const colonPrefix = cleaned.match(/^([A-Z][a-zA-Z\s'-]{2,24}):/);
  if (colonPrefix?.[1]) {
    candidates.push(colonPrefix[1].trim());
  }
  return candidates.slice(0, 2);
}

interface SecurityClassification {
  category: string;
  icon: string;
  severity: string;
  alertLevel: HazardEvent['alertLevel'];
  color: string;
}

function classifySecurityHeadline(title: string, desc: string): SecurityClassification | null {
  const combined = `${title} ${desc}`;

  // Strict noise & sports / film / entertainment / political punditry rejection
  if (
    /\b(basketball|ncaa|nba|nfl|nhl|mlb|soccer|football|hockey|tennis|golf|baseball|softball|cricket|touchdown|playoff|halftime|aggies|rams|cowgirls|bulldogs|tigers|wildcats|lakers|celtics|box score|win over|defeats|film|movie|cinema|camera|photoshoot|trailer|box office|podcast|book review|stock market|earnings|quarterback|free throw|three-pointer|field goal)\b/i.test(
      combined
    )
  ) {
    return null;
  }

  const hasKineticIncident = /\b(airstrike|air strike|missile|drone strike|drone attack|bombing|car bomb|explosion|blast|killed|wounded|injured|shooting|shot dead|shots fired|stabbing|stabbed|arson|hostage|terrorist|terror attack|clashes|shelling|artillery)\b/i.test(
    combined
  );
  if (
    !hasKineticIncident &&
    /\b(midterm|midterms|election|republicans|democrats|voters|costing .* billions|strategy is missing|blames .* war|campaign assessment|opinion|editorial)\b/i.test(
      combined
    )
  ) {
    return null;
  }

  if (/\b(terrorist|terror attack|extremist attack|hostage|suicide bomb|mass casualty|car bomb)\b/i.test(combined)) {
    return {
      category: 'Terrorism & Extremist Security Alert',
      icon: '🚨',
      severity: 'CRITICAL SECURITY',
      alertLevel: 'red',
      color: '#ef4444',
    };
  }

  if (/\b(airstrike|air strike|missile|drone strike|drone attack|shelling|artillery|bombing|explosion|blast|detonat|warship)\b/i.test(combined)) {
    return {
      category: 'Explosion, Airstrike & Bombing',
      icon: '💣',
      severity: 'CRITICAL CONFLICT',
      alertLevel: 'red',
      color: '#ef4444',
    };
  }

  if (/\b(war|frontline|front line|offensive|armed clashes|clashes|ceasefire|militia|armed group|insurgent|peacekeep|hormuz|shipping threat|killed in .* strike|military strike)\b/i.test(combined)) {
    return {
      category: 'Armed Conflict & War Zone',
      icon: '⚔️',
      severity: 'ACTIVE CONFLICT',
      alertLevel: 'red',
      color: '#dc2626',
    };
  }

  if (
    /\b(shooting|shot dead|shots fired|gunfire|gunman|active shooter|swat|barricade)\b/i.test(combined) &&
    /\b(police|suspect|arrest|killed|injured|wounded|victim|hospital|mall|dorm|school|highway|trooper|sheriff|fbi|swat|barricade|gunman|shooter)\b/i.test(
      combined
    )
  ) {
    return {
      category: 'Shooting & Armed Incident',
      icon: '🔫',
      severity: 'ARMED INCIDENT',
      alertLevel: 'orange',
      color: '#f97316',
    };
  }

  if (/\b(stabbing|stabbed|knife attack|machete)\b/i.test(combined)) {
    return {
      category: 'Violent Stabbing Incident',
      icon: '🗡️',
      severity: 'VIOLENT INCIDENT',
      alertLevel: 'orange',
      color: '#f97316',
    };
  }

  if (/\b(arson|firebomb|molotov|deliberately set fire)\b/i.test(combined)) {
    return {
      category: 'Major Arson & Incendiary Incident',
      icon: '🔥',
      severity: 'ARSON ALERT',
      alertLevel: 'orange',
      color: '#ea580c',
    };
  }

  return null;
}

function headlineSignatureWords(title: string): Set<string> {
  const clean = title
    .replace(/\s+[-|]\s+[^-|]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'after', 'over', 'into',
    'near', 'says', 'amid', 'more', 'than', 'live', 'update', 'updates', 'news',
    'police', 'report', 'reports', 'people', 'killed', 'injured',
  ]);
  return new Set(clean.split(/\s+/).filter((w) => w.length >= 4 && !stop.has(w)));
}

function isSimilarHeadline(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  let overlap = 0;
  for (const w of a) {
    if (b.has(w)) overlap += 1;
  }
  const union = a.size + b.size - overlap;
  return overlap >= 3 || (union > 0 && overlap / union >= 0.45);
}

async function loadSecurityAndConflictEventsUniversal(
  env: FeedEnvKeys
): Promise<{ events: HazardEvent[]; statusNote: string; failed: boolean }> {
  if (!env.isServer) {
    return {
      events: [],
      statusNote: 'Static host mode (GDACS Red active)',
      failed: false,
    };
  }

  const rssSources: Array<{ label: string; url: string; maxItems: number }> = [
    {
      label: 'UN News',
      url: 'https://news.un.org/feed/subscribe/en/news/topic/peace-and-security/feed/rss.xml',
      maxItems: 25,
    },
  ];

  const feedPayloads = await Promise.all(
    rssSources.map(async (src) => {
      try {
        const { text } = await fetchTextUniversal(src.url, { isServer: true, timeoutMs: 6500 });
        return { ...src, text, ok: true };
      } catch {
        return { ...src, text: '', ok: false };
      }
    })
  );

  const anyFeedSucceeded = feedPayloads.some((p) => p.ok);

  interface RawIncident {
    title: string;
    link: string;
    pubDate: string;
    timeMs: number;
    desc: string;
    feedLabel: string;
    classification: SecurityClassification;
    sig: Set<string>;
  }

  const candidates: RawIncident[] = [];
  for (const payload of feedPayloads) {
    if (!payload.text) continue;
    const itemBlocks = [...payload.text.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].slice(0, payload.maxItems);
    for (const match of itemBlocks) {
      const block = match[1] || '';
      const rawTitle = extractXmlTag(block, 'title');
      const link = extractXmlTag(block, 'link') || extractAtomLink(block);
      const pubDate = extractXmlTag(block, 'pubDate') || extractXmlTag(block, 'dc:date');
      const rawDesc = extractXmlTag(block, 'description');
      const sourceTag = extractXmlTag(block, 'source');

      if (!rawTitle || !link) continue;
      const classification = classifySecurityHeadline(rawTitle, rawDesc);
      if (!classification) continue;

      const parsedMs = pubDate ? Date.parse(pubDate) : 0;
      const timeMs = Number.isNaN(parsedMs) ? 0 : parsedMs;
      const sig = headlineSignatureWords(rawTitle);

      // Deduplicate near-identical headlines across feeds
      if (candidates.some((c) => isSimilarHeadline(c.sig, sig))) continue;

      candidates.push({
        title: rawTitle,
        link,
        pubDate,
        timeMs,
        desc: rawDesc,
        feedLabel: sourceTag || payload.label,
        classification,
        sig,
      });
    }
  }

  // Sort most recent first, prioritizing critical alerts
  candidates.sort((a, b) => b.timeMs - a.timeMs);

  const resolvedEvents: HazardEvent[] = [];
  const coordCounts = new Map<string, number>();
  let geocodeLookupsUsed = 0;

  for (const item of candidates) {
    if (resolvedEvents.length >= 34) break;

    let geo = matchGazetteerLocation(`${item.title} ${item.desc}`);
    if (!geo && geocodeLookupsUsed < 6) {
      const placeCandidates = extractPlaceCandidates(item.title);
      for (const place of placeCandidates) {
        const key = place.toLowerCase();
        if (osintGeocodeMemo.has(key)) {
          geo = osintGeocodeMemo.get(key) ?? null;
          if (geo) break;
          continue;
        }
        geocodeLookupsUsed += 1;
        try {
          const hits = await loadGeocodePayloadUniversal(place, true);
          const first = hits[0];
          if (first) {
            geo = {
              lat: first.lat,
              lng: first.lng,
              label: [first.name, first.country].filter(Boolean).join(', '),
            };
            osintGeocodeMemo.set(key, geo);
            break;
          } else {
            osintGeocodeMemo.set(key, null);
          }
        } catch {
          osintGeocodeMemo.set(key, null);
        }
      }
    }

    if (!geo) continue;

    // Slight deterministic spiral jitter when multiple reports resolve to the same city/country centroid
    const bucketKey = `${geo.lat.toFixed(2)},${geo.lng.toFixed(2)}`;
    const seenAtSpot = coordCounts.get(bucketKey) ?? 0;
    coordCounts.set(bucketKey, seenAtSpot + 1);

    let lat = geo.lat;
    let lng = geo.lng;
    if (seenAtSpot > 0) {
      const angle = seenAtSpot * 2.1;
      const radiusDeg = 0.16 + Math.min(seenAtSpot, 6) * 0.06;
      lat = Math.max(-84, Math.min(84, geo.lat + Math.sin(angle) * radiusDeg));
      lng = geo.lng + Math.cos(angle) * radiusDeg;
    }

    const cleanSummary = (item.desc || item.title).slice(0, 360);
    const idHash = `${item.title}-${item.pubDate}`
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 28);

    resolvedEvents.push({
      id: `sec-osint-${idHash}-${resolvedEvents.length}`,
      title: item.title,
      category: item.classification.category,
      categoryGroup: 'security',
      icon: item.classification.icon,
      source: item.feedLabel,
      sourceTone: 'osint',
      severity: item.classification.severity,
      alertLevel: item.classification.alertLevel,
      color: item.classification.color,
      lat,
      lng,
      timestamp: formatUtcTimestamp(item.pubDate),
      coordsStr: formatCoords(lat, lng, `${geo.label} · Unverified report - approximate location`),
      population: `Unverified report - approximate location (${geo.label})`,
      desc: cleanSummary,
      localNews: `Unverified report - approximate location (${item.feedLabel} headline dispatch). Follow your local authorities.`,
      url: item.link,
    });
  }

  return {
    events: resolvedEvents,
    failed: !anyFeedSucceeded,
    statusNote: !anyFeedSucceeded
      ? 'UN News RSS feed unavailable'
      : `UN News · Peace & Security RSS (${resolvedEvents.length} geocoded)`,
  };
}

export function buildConfigStatusUniversal(_env: FeedEnvKeys = {}): ConfigStatusResponse {
  return {
    usgs: true,
    gdacs: true,
    openMeteo: true,
    nasaEonet: true,
  };
}

export async function loadHazardsPayloadUniversal(
  rawFeed: string,
  minMagInput: number,
  env: FeedEnvKeys = {}
): Promise<HazardsApiResponse> {
  const feedParam: AllowedUsgsFeed = isValidUsgsFeed(rawFeed) ? rawFeed : '24h';
  const minMag = Number.isFinite(minMagInput) ? Math.max(2.5, Math.min(7.5, minMagInput)) : 4.5;

  const [usgsRes, gdacsRes, gdacsTsRes, noaaTsRes, fireRes, secRes] = await Promise.all([
    loadUsgsEventsUniversal(feedParam, minMag, Boolean(env.isServer)),
    loadGdacsEventsUniversal(env),
    loadGdacsTsunamiEventsUniversal(env),
    loadNoaaTsunamiEventsUniversal(env),
    loadNasaWildfiresAndStormsUniversal(env),
    loadSecurityAndConflictEventsUniversal(env),
  ]);

  const seenIds = new Set<string>();
  const combined: HazardEvent[] = [];
  for (const ev of [
    ...usgsRes.events,
    ...noaaTsRes.events,
    ...gdacsTsRes.events,
    ...gdacsRes.events,
    ...fireRes.events,
    ...secRes.events,
  ]) {
    if (!seenIds.has(ev.id)) {
      seenIds.add(ev.id);
      combined.push(ev);
    }
  }
  const disasterCount = combined.filter((e) => e.categoryGroup === 'disasters').length;
  const secCount = combined.filter((e) => e.categoryGroup === 'security').length;

  if (gdacsRes.status.count === 0 && disasterCount > 0 && gdacsRes.status.status !== 'degraded') {
    gdacsRes.status.count = disasterCount;
  }

  const tsunamiFailed = env.isServer ? noaaTsRes.failed && gdacsTsRes.failed : noaaTsRes.failed;
  const tsunamiStatus: FeedSourceStatus = {
    ...noaaTsRes.status,
    status: tsunamiFailed ? 'degraded' : noaaTsRes.status.status,
    count: noaaTsRes.events.length + gdacsTsRes.events.length,
    note: tsunamiFailed ? 'Tsunami feeds unavailable' : noaaTsRes.status.note,
  };

  const secStatus: FeedSourceStatus = {
    id: 'security',
    name: 'Security, Conflict & Humanitarian',
    status: secRes.failed ? 'degraded' : 'active',
    count: secCount,
    note: secRes.failed
      ? secRes.statusNote
      : secCount > 0
        ? secRes.statusNote
        : 'UN News & GDACS Red watch active',
  };

  return {
    updatedAt: new Date().toISOString(),
    events: combined,
    sources: [usgsRes.status, gdacsRes.status, tsunamiStatus, fireRes.status, secStatus],
  };
}

export async function loadWeatherPayloadUniversal(
  lat: number,
  lng: number,
  timezone = 'auto',
  env: FeedEnvKeys = {},
  signal?: AbortSignal
): Promise<WeatherTelemetry> {
  const safeTz = encodeURIComponent(timezone || 'auto');
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,precipitation_probability,weather_code,uv_index,wind_speed_10m,wind_direction_10m` +
    `&daily=uv_index_max,precipitation_probability_max&timezone=${safeTz}&forecast_days=2`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=european_aqi,us_aqi,pm2_5,uv_index&timezone=auto`;

  interface OpenMeteoForecast {
    timezone?: string;
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      wind_direction_10m?: number;
      wind_gusts_10m?: number;
    };
    hourly?: {
      time?: string[];
      temperature_2m?: number[];
      precipitation_probability?: number[];
      weather_code?: number[];
      uv_index?: number[];
    };
    daily?: {
      uv_index_max?: number[];
      precipitation_probability_max?: number[];
    };
  }

  interface OpenMeteoAq {
    current?: {
      european_aqi?: number;
      us_aqi?: number;
      pm2_5?: number;
      uv_index?: number;
    };
  }

  const [forecast, airQuality] = await Promise.all([
    fetchJsonUniversal<OpenMeteoForecast>(forecastUrl, {
      isServer: Boolean(env.isServer),
      signal,
    }),
    fetchJsonUniversal<OpenMeteoAq>(aqUrl, {
      isServer: Boolean(env.isServer),
      signal,
    }).catch(() => ({ current: undefined })),
  ]);

  const cur = forecast.current ?? {};
  const hourly = forecast.hourly ?? {};
  const daily = forecast.daily ?? {};

  const times = hourly.time ?? [];
  const temps = hourly.temperature_2m ?? [];
  const codes = hourly.weather_code ?? [];
  const pops = hourly.precipitation_probability ?? [];
  const uvs = hourly.uv_index ?? [];

  let peakPop = Number(daily.precipitation_probability_max?.[0] ?? 0);
  let peakPopHour = '14:00';
  for (let i = 0; i < Math.min(pops.length, 24); i++) {
    if ((pops[i] ?? 0) >= peakPop) {
      peakPop = pops[i] ?? peakPop;
      peakPopHour = times[i]?.slice(11, 16) || peakPopHour;
    }
  }

  let uvMax = Number(daily.uv_index_max?.[0] ?? 0);
  let uvPeakHour = '12:00';
  for (let i = 0; i < Math.min(uvs.length, 24); i++) {
    if ((uvs[i] ?? 0) >= uvMax) {
      uvMax = uvs[i] ?? uvMax;
      uvPeakHour = times[i]?.slice(11, 16) || uvPeakHour;
    }
  }

  const tempC = Math.round(cur.temperature_2m ?? temps[0] ?? 18);
  const wmoCode = Number(cur.weather_code ?? codes[0] ?? 0);
  const windSpeedKmh = Math.round(cur.wind_speed_10m ?? 12);
  const windDirectionDeg = Math.round(cur.wind_direction_10m ?? 240);
  const windGustsKmh = Math.round(cur.wind_gusts_10m ?? windSpeedKmh * 1.35);

  const aqi = Math.round(airQuality.current?.us_aqi ?? airQuality.current?.european_aqi ?? 28);
  const pm25 = Number((airQuality.current?.pm2_5 ?? 6.5).toFixed(1));

  const hourlyWindows: HourlyWindow[] = [
    pickHourlySample(times, temps, codes, pops, 8, 'Morning', '🌅'),
    pickHourlySample(times, temps, codes, pops, 14, 'Peak Heat', '☀️'),
    pickHourlySample(times, temps, codes, pops, 19, 'Evening', '🌇'),
    pickHourlySample(times, temps, codes, pops, 23, 'Overnight', '🌙'),
  ];

  const advice = buildAdvice(tempC, peakPop, windSpeedKmh, windGustsKmh, uvMax, aqi, wmoCode);

  return {
    lat,
    lng,
    timezone: forecast.timezone || timezone,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo + CAMS Air Quality',
    tempC,
    apparentTempC: Math.round(cur.apparent_temperature ?? tempC),
    humidityPct: Math.round(cur.relative_humidity_2m ?? 60),
    desc: getWmoDescription(wmoCode),
    wmoCode,
    windSpeedKmh,
    windDirectionDeg,
    windGustsKmh,
    precipProbPct: Math.round(peakPop),
    precipPeakHour: `Peak window ${peakPopHour}`,
    uvMax: Number(uvMax.toFixed(1)),
    uvPeakWindow: `Solar peak ${uvPeakHour}`,
    aqi,
    aqiScale: 'US AQI',
    aqiCategory: getAqiCategory(aqi),
    pm25,
    hourlyWindows,
    ...advice,
  };
}

export async function loadGeocodePayloadUniversal(
  rawQuery: string,
  isServer = false,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const safeQuery = rawQuery.trim().slice(0, 100);
  if (safeQuery.length < 2) return [];

  interface OpenMeteoItem {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    country_code?: string;
    admin1?: string;
    timezone?: string;
    population?: number;
  }

  interface OpenMeteoGeocodeResponse {
    results?: OpenMeteoItem[];
  }

  const queryApi = async (nameQuery: string): Promise<OpenMeteoItem[]> => {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        nameQuery
      )}&count=12&language=en&format=json`;
      const payload = await fetchJsonUniversal<OpenMeteoGeocodeResponse>(url, {
        isServer,
        timeoutMs: 6000,
        signal,
      });
      return payload.results ?? [];
    } catch {
      return [];
    }
  };

  // 1. Try raw query first
  let rawResults = await queryApi(safeQuery);

  // 2. If raw query returned 0 results and contains a comma or multiple words, extract city & region hint
  let filterHint = '';
  if (rawResults.length === 0) {
    let candidateCity = '';
    if (safeQuery.includes(',')) {
      const parts = safeQuery.split(',');
      candidateCity = (parts[0] ?? '').trim();
      filterHint = (parts[1] ?? '').trim().toLowerCase();
    } else if (safeQuery.includes(' ')) {
      const words = safeQuery.split(/\s+/);
      // E.g. "Fresno CA" -> candidate "Fresno", hint "ca"
      // E.g. "Salt Lake City Utah" -> candidate "Salt Lake City", hint "utah"
      // If the last word is 2 letters (state/country code) or state/country name
      if (words.length >= 2) {
        filterHint = (words[words.length - 1] ?? '').toLowerCase();
        candidateCity = words.slice(0, -1).join(' ');
      }
    }

    if (candidateCity && candidateCity.length >= 2) {
      const fallbackResults = await queryApi(candidateCity);
      if (fallbackResults.length > 0) {
        rawResults = fallbackResults;
      }
    }
  }

  const validItems = rawResults.filter(
    (item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
  );

  // If we have a filter/ranking hint (like "CA" or "California"), boost matching items to the top
  if (filterHint) {
    const hintNorm = filterHint.toLowerCase();
    validItems.sort((a, b) => {
      const aMatches =
        (a.admin1 && a.admin1.toLowerCase().includes(hintNorm)) ||
        (a.country_code && a.country_code.toLowerCase() === hintNorm) ||
        (a.country && a.country.toLowerCase().includes(hintNorm));
      const bMatches =
        (b.admin1 && b.admin1.toLowerCase().includes(hintNorm)) ||
        (b.country_code && b.country_code.toLowerCase() === hintNorm) ||
        (b.country && b.country.toLowerCase().includes(hintNorm));
      if (aMatches && !bMatches) return -1;
      if (!aMatches && bMatches) return 1;
      return (b.population ?? 0) - (a.population ?? 0);
    });
  }

  // Deduplicate nearby locations (< 0.04 deg lat & lng)
  const deduped: GeocodeResult[] = [];
  for (const item of validItems) {
    const isDupe = deduped.some(
      (d) => Math.abs(d.lat - item.latitude) < 0.04 && Math.abs(d.lng - item.longitude) < 0.04
    );
    if (!isDupe) {
      deduped.push({
        id: item.id,
        name: item.name,
        country: item.country || item.country_code || 'Global',
        countryCode: item.country_code,
        admin1: item.admin1,
        lat: item.latitude,
        lng: item.longitude,
        timezone: item.timezone || 'UTC',
        population: item.population,
      });
    }
  }

  return deduped;
}

export interface NetworkLocateResult {
  lat: number;
  lng: number;
  city?: string;
  region?: string;
  country?: string;
  timezone?: string;
  accuracyM?: number;
  source?: string;
}

export async function loadNetworkLocateUniversal(
  candidateIp = '',
  isServer = false,
  signal?: AbortSignal
): Promise<NetworkLocateResult> {
  const ipPath = candidateIp ? encodeURIComponent(candidateIp) : '';

  const tryIpWhoIs = async (pathSuffix: string): Promise<NetworkLocateResult | null> => {
    const url = pathSuffix ? `https://ipwho.is/${pathSuffix}` : 'https://ipwho.is/';
    const data = await fetchJsonUniversal<{
      success?: boolean;
      latitude?: number;
      longitude?: number;
      city?: string;
      region?: string;
      country?: string;
      timezone?: { id?: string };
    }>(url, { isServer, timeoutMs: 3800, signal });

    if (
      data.success !== false &&
      Number.isFinite(data.latitude) &&
      Number.isFinite(data.longitude)
    ) {
      return {
        lat: Number(data.latitude),
        lng: Number(data.longitude),
        city: data.city || '',
        region: data.region || '',
        country: data.country || '',
        timezone: data.timezone?.id || 'UTC',
        accuracyM: 5000,
        source: 'network-ip',
      };
    }
    return null;
  };

  const tryGeoJs = async (pathSuffix: string): Promise<NetworkLocateResult | null> => {
    const url = pathSuffix
      ? `https://get.geojs.io/v1/ip/geo/${pathSuffix}.json`
      : 'https://get.geojs.io/v1/ip/geo.json';
    const data = await fetchJsonUniversal<{
      latitude?: string | number;
      longitude?: string | number;
      city?: string;
      region?: string;
      country?: string;
      timezone?: string;
      accuracy?: number;
    }>(url, { isServer, timeoutMs: 3800, signal });

    const lat = Number(data.latitude);
    const lng = Number(data.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      return {
        lat,
        lng,
        city: data.city || '',
        region: data.region || '',
        country: data.country || '',
        timezone: data.timezone || 'UTC',
        accuracyM: Number(data.accuracy) ? Number(data.accuracy) * 1000 : 8000,
        source: 'network-ip',
      };
    }
    return null;
  };

  if (isServer && !ipPath) {
    throw new Error('Unable to determine your location');
  }

  const attempts = isServer
    ? [() => tryIpWhoIs(ipPath), () => tryGeoJs(ipPath)]
    : ipPath
      ? [() => tryIpWhoIs(ipPath), () => tryGeoJs(ipPath), () => tryIpWhoIs(''), () => tryGeoJs('')]
      : [() => tryIpWhoIs(''), () => tryGeoJs('')];

  for (const attempt of attempts) {
    try {
      const result = await attempt();
      if (result) return result;
    } catch {
      // Try next GeoIP provider
    }
  }

  throw new Error('Unable to determine your location');
}

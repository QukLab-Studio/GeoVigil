import type {
  ConfigStatusResponse,
  EonetEventDetail,
  GeocodeResult,
  HazardsApiResponse,
  WeatherTelemetry,
} from '../types/radar';
import {
  type NetworkLocateResult,
  buildConfigStatusUniversal,
  loadEonetEventDetailUniversal,
  loadGeocodePayloadUniversal,
  loadHazardsPayloadUniversal,
  loadNetworkLocateUniversal,
  loadWeatherPayloadUniversal,
} from './publicFeeds';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const hazardsFallbackCache = new Map<string, CacheEntry<HazardsApiResponse>>();
const weatherFallbackCache = new Map<string, CacheEntry<WeatherTelemetry>>();
const geocodeFallbackCache = new Map<string, CacheEntry<GeocodeResult[]>>();
const eonetDetailFallbackCache = new Map<string, CacheEntry<EonetEventDetail>>();

const HAZARDS_TTL_MS = 45 * 1000;
const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 30 * 60 * 1000;
const EONET_DETAIL_TTL_MS = 2 * 60 * 1000;

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

function resolveApiUrl(relativeApiPath: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${relativeApiPath}` : relativeApiPath;
}

// Once we detect we are hosted on a pure static host (e.g. GitHub Pages where /api/* returns 404 or HTML),
// skip futile /api/* probes for the remainder of the session so every lookup is instant and console-clean.
let staticHostDetected = false;

async function tryApiJson<T>(relativeApiPath: string, signal?: AbortSignal): Promise<T | null> {
  if (staticHostDetected) return null;
  try {
    const res = await fetch(resolveApiUrl(relativeApiPath), signal ? { signal } : undefined);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || !contentType.includes('application/json')) {
      if (res.status === 404 || res.status === 405 || contentType.includes('text/html')) {
        staticHostDetected = true;
      }
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    staticHostDetected = true;
    return null;
  }
}

export async function fetchTelemetryConfigStatus(): Promise<ConfigStatusResponse> {
  const fromApi = await tryApiJson<ConfigStatusResponse>('/api/config/status');
  if (fromApi) return fromApi;
  return buildConfigStatusUniversal({ isServer: false });
}

export async function fetchTelemetryHazards(
  usgsFeed: string,
  minMag: number,
  forceRefresh = false
): Promise<HazardsApiResponse> {
  const params = new URLSearchParams({
    usgsFeed,
    minMag: String(minMag),
  });
  if (forceRefresh) {
    params.set('force', '1');
  }

  const fromApi = await tryApiJson<HazardsApiResponse>(`/api/hazards?${params.toString()}`);
  if (fromApi) return fromApi;

  const cacheKey = `${usgsFeed}:${minMag}`;
  const cached = hazardsFallbackCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const data = await loadHazardsPayloadUniversal(usgsFeed, minMag, { isServer: false });
  hazardsFallbackCache.set(cacheKey, {
    expiresAt: Date.now() + HAZARDS_TTL_MS,
    data,
  });
  return data;
}

export async function fetchTelemetryWeather(
  lat: number,
  lng: number,
  timezone?: string,
  signal?: AbortSignal
): Promise<WeatherTelemetry> {
  const tzParam = timezone ? `&timezone=${encodeURIComponent(timezone)}` : '';
  const fromApi = await tryApiJson<WeatherTelemetry>(
    `/api/weather?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}${tzParam}`,
    signal
  );
  if (fromApi) return fromApi;

  const tzKey = timezone || 'auto';
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${tzKey}`;
  const cached = weatherFallbackCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const data = await loadWeatherPayloadUniversal(lat, lng, tzKey, { isServer: false }, signal);
  weatherFallbackCache.set(cacheKey, {
    expiresAt: Date.now() + WEATHER_TTL_MS,
    data,
  });
  return data;
}

export async function fetchTelemetryGeocode(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const fromApi = await tryApiJson<{ results?: GeocodeResult[] }>(
    `/api/geocode?q=${encodeURIComponent(trimmed)}`,
    signal
  );
  if (fromApi && Array.isArray(fromApi.results)) {
    return fromApi.results;
  }

  const cacheKey = trimmed.toLowerCase();
  const cached = geocodeFallbackCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const results = await loadGeocodePayloadUniversal(trimmed, false, signal);
  geocodeFallbackCache.set(cacheKey, {
    expiresAt: Date.now() + GEOCODE_TTL_MS,
    data: results,
  });
  return results;
}

export async function fetchTelemetryNetworkLocate(
  signal?: AbortSignal
): Promise<NetworkLocateResult> {
  const fromApi = await tryApiJson<NetworkLocateResult>('/api/locate', signal);
  if (fromApi && Number.isFinite(fromApi.lat) && Number.isFinite(fromApi.lng)) {
    return fromApi;
  }

  return loadNetworkLocateUniversal('', false, signal);
}

export async function fetchEonetEventDetail(
  eventId: string,
  signal?: AbortSignal
): Promise<EonetEventDetail> {
  const safeId = eventId.trim();
  const fromApi = await tryApiJson<EonetEventDetail>(
    `/api/eonet-event?id=${encodeURIComponent(safeId)}`,
    signal
  );
  if (fromApi && Array.isArray(fromApi.observations)) {
    return fromApi;
  }

  const cached = eonetDetailFallbackCache.get(safeId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const detail = await loadEonetEventDetailUniversal(safeId, false, signal);
  eonetDetailFallbackCache.set(safeId, {
    expiresAt: Date.now() + EONET_DETAIL_TTL_MS,
    data: detail,
  });
  return detail;
}

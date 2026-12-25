import type {
  ConfigStatusResponse,
  EonetEventDetail,
  GeocodeResult,
  HazardsApiResponse,
  WeatherTelemetry,
} from '../types/radar';
import type { NetworkLocateResult } from './publicFeeds';

export const CONNECTION_ERROR_MESSAGE = 'Unable to load - check your connection and retry';

export class ApiRateLimitError extends Error {
  readonly cooldownRemainingSec?: number;

  constructor(message: string, cooldownRemainingSec?: number) {
    super(message);
    this.name = 'ApiRateLimitError';
    this.cooldownRemainingSec = cooldownRemainingSec;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

function resolveApiUrl(relativeApiPath: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${relativeApiPath}` : relativeApiPath;
}

async function fetchApiJson<T>(
  relativeApiPath: string,
  options?: { signal?: AbortSignal; allowLocateMessage?: boolean }
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(
      resolveApiUrl(relativeApiPath),
      options?.signal ? { signal: options.signal } : undefined
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    if (isJson) {
      try {
        const body = (await res.json()) as {
          error?: string;
          rateLimited?: boolean;
          cooldownRemainingSec?: number;
        };
        if (res.status === 429) {
          const waitSec =
            typeof body.cooldownRemainingSec === 'number' ? body.cooldownRemainingSec : undefined;
          const msg = body.rateLimited && waitSec
            ? `Manual refresh limited to once per minute. Please wait ${waitSec}s and retry.`
            : 'Too many requests. Please wait a minute and retry.';
          throw new ApiRateLimitError(msg, waitSec);
        }
        if (
          options?.allowLocateMessage &&
          res.status === 502 &&
          body.error === 'Unable to determine your location'
        ) {
          throw new Error('Unable to determine your location');
        }
      } catch (err) {
        if (
          err instanceof ApiRateLimitError ||
          (err instanceof Error && err.message === 'Unable to determine your location')
        ) {
          throw err;
        }
      }
    }
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  if (!isJson) {
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }
}

export async function fetchTelemetryConfigStatus(): Promise<ConfigStatusResponse> {
  return fetchApiJson<ConfigStatusResponse>('/api/config/status');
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

  return fetchApiJson<HazardsApiResponse>(`/api/hazards?${params.toString()}`);
}

export async function fetchTelemetryWeather(
  lat: number,
  lng: number,
  timezone?: string,
  signal?: AbortSignal
): Promise<WeatherTelemetry> {
  const tzParam = timezone ? `&timezone=${encodeURIComponent(timezone)}` : '';
  return fetchApiJson<WeatherTelemetry>(
    `/api/weather?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}${tzParam}`,
    { signal }
  );
}

export async function fetchTelemetryGeocode(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const payload = await fetchApiJson<{ results?: GeocodeResult[] }>(
    `/api/geocode?q=${encodeURIComponent(trimmed)}`,
    { signal }
  );
  return Array.isArray(payload.results) ? payload.results : [];
}

export async function fetchTelemetryNetworkLocate(
  signal?: AbortSignal
): Promise<NetworkLocateResult> {
  const data = await fetchApiJson<
    Partial<NetworkLocateResult> & { available?: boolean; error?: string }
  >('/api/locate', {
    signal,
    allowLocateMessage: true,
  });
  if (data.available === false || !Number.isFinite(data.lat) || !Number.isFinite(data.lng)) {
    throw new Error('Unable to determine your location');
  }
  return data as NetworkLocateResult;
}

export async function fetchEonetEventDetail(
  eventId: string,
  signal?: AbortSignal
): Promise<EonetEventDetail> {
  const safeId = eventId.trim();
  const data = await fetchApiJson<EonetEventDetail>(
    `/api/eonet-event?id=${encodeURIComponent(safeId)}`,
    { signal }
  );
  if (!Array.isArray(data.observations)) {
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }
  return data;
}

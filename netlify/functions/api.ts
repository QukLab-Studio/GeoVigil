import type {
  EonetEventDetail,
  GeocodeResult,
  HazardsApiResponse,
  WeatherTelemetry,
} from '../../src/types/radar';
import {
  type FeedEnvKeys,
  buildConfigStatusUniversal,
  isValidUsgsFeed,
  loadEonetEventDetailUniversal,
  loadGeocodePayloadUniversal,
  loadHazardsPayloadUniversal,
  loadNetworkLocateUniversal,
  loadWeatherPayloadUniversal,
} from '../../src/lib/publicFeeds';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

interface RateLimitEntry {
  windowStart: number;
  count: number;
}

// Note: In-memory caches and rate-limit records apply per server instance.
const MAX_MAP_ENTRIES = 500;
const API_RATE_LIMIT_MAX = 60;
const API_RATE_LIMIT_WINDOW_MS = 60 * 1000;

const hazardsCache = new Map<string, CacheEntry<HazardsApiResponse>>();
const lastForceByIp = new Map<string, number>();
const apiRateLimitByIp = new Map<string, RateLimitEntry>();
const weatherCache = new Map<string, CacheEntry<WeatherTelemetry>>();
const geocodeCache = new Map<string, CacheEntry<GeocodeResult[]>>();
const eonetDetailCache = new Map<string, CacheEntry<EonetEventDetail>>();

const HAZARDS_TTL_MS = 45 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 60 * 1000;
const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 30 * 60 * 1000;
const EONET_DETAIL_TTL_MS = 2 * 60 * 1000;

const ALLOWED_MIN_MAGS = new Set<number>([2.5, 4.5, 5.5]);

const ALLOWED_CORS_ORIGINS = new Set<string>([
  'https://geovigil.netlify.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function pruneExpiredCache<T>(map: Map<string, CacheEntry<T>>, now: number): void {
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) {
      map.delete(k);
    }
  }
}

function getFreshCache<T>(map: Map<string, CacheEntry<T>>, key: string, now: number): T | null {
  pruneExpiredCache(map, now);
  const entry = map.get(key);
  if (!entry || entry.expiresAt <= now) {
    if (entry) map.delete(key);
    return null;
  }
  return entry.data;
}

function setBoundedCache<T>(
  map: Map<string, CacheEntry<T>>,
  key: string,
  data: T,
  ttlMs: number,
  now: number
): void {
  pruneExpiredCache(map, now);
  if (map.has(key)) {
    map.delete(key);
  }
  while (map.size >= MAX_MAP_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
  map.set(key, { expiresAt: now + ttlMs, data });
}

function pruneExpiredTimestamps(map: Map<string, number>, maxAgeMs: number, now: number): void {
  for (const [k, ts] of map.entries()) {
    if (now - ts >= maxAgeMs) {
      map.delete(k);
    }
  }
}

function setBoundedTimestamp(
  map: Map<string, number>,
  key: string,
  now: number,
  maxAgeMs: number
): void {
  pruneExpiredTimestamps(map, maxAgeMs, now);
  if (map.has(key)) {
    map.delete(key);
  }
  while (map.size >= MAX_MAP_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
  map.set(key, now);
}

function consumeApiRateLimit(
  ipKey: string,
  now: number
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  for (const [k, entry] of apiRateLimitByIp.entries()) {
    if (now - entry.windowStart >= API_RATE_LIMIT_WINDOW_MS) {
      apiRateLimitByIp.delete(k);
    }
  }

  const existing = apiRateLimitByIp.get(ipKey);
  if (existing && now - existing.windowStart < API_RATE_LIMIT_WINDOW_MS) {
    if (existing.count >= API_RATE_LIMIT_MAX) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((API_RATE_LIMIT_WINDOW_MS - (now - existing.windowStart)) / 1000)
      );
      return { allowed: false, retryAfterSec };
    }
    apiRateLimitByIp.delete(ipKey);
    apiRateLimitByIp.set(ipKey, { windowStart: existing.windowStart, count: existing.count + 1 });
    return { allowed: true };
  }

  while (apiRateLimitByIp.size >= MAX_MAP_ENTRIES) {
    const oldestKey = apiRateLimitByIp.keys().next().value;
    if (oldestKey === undefined) break;
    apiRateLimitByIp.delete(oldestKey);
  }
  apiRateLimitByIp.set(ipKey, { windowStart: now, count: 1 });
  return { allowed: true };
}

function validateWeatherTimezone(raw: string | null | undefined): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (
    !trimmed ||
    trimmed.toLowerCase() === 'auto' ||
    trimmed.length > 64 ||
    /[\s?&=#\r\n]/.test(trimmed)
  ) {
    return 'auto';
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return trimmed;
  } catch {
    return 'auto';
  }
}

function getClientIpKey(req: Request): string {
  const rawForwarded =
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '';
  return rawForwarded.replace(/^::ffff:/, '').trim() || 'anonymous';
}

function getCorsHeaders(originHeader: string | null): Record<string, string> {
  if (!originHeader || !ALLOWED_CORS_ORIGINS.has(originHeader)) {
    return { Vary: 'Origin' };
  }
  return {
    'Access-Control-Allow-Origin': originHeader,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function getServerEnv(): FeedEnvKeys {
  return {
    isServer: true,
  };
}

function jsonResponse(
  body: unknown,
  status = 200,
  originHeader: string | null = null,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...getCorsHeaders(originHeader),
      ...extraHeaders,
    },
  });
}

export const config = {
  path: '/api/*',
  rateLimit: {
    action: 'rate_limit' as const,
    aggregateBy: ['ip' as const],
    windowLimit: 60,
    windowSize: 60,
  },
};

export default async function handler(req: Request): Promise<Response> {
  const originHeader = req.headers.get('origin');
  if (originHeader && !ALLOWED_CORS_ORIGINS.has(originHeader)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, null);
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...getCorsHeaders(originHeader),
      },
    });
  }

  const now = Date.now();
  const ipKey = getClientIpKey(req);
  const rateCheck = consumeApiRateLimit(ipKey, now);
  if (!rateCheck.allowed) {
    return jsonResponse(
      { error: 'Too many requests. Please wait before trying again.' },
      429,
      originHeader,
      { 'Retry-After': String(rateCheck.retryAfterSec) }
    );
  }

  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const env = getServerEnv();

  if (pathname.endsWith('/health')) {
    return jsonResponse({ ok: true, timestamp: new Date().toISOString() }, 200, originHeader);
  }

  if (pathname.endsWith('/config/status')) {
    return jsonResponse(buildConfigStatusUniversal(env), 200, originHeader);
  }

  if (pathname.endsWith('/hazards')) {
    const rawFeed = url.searchParams.get('usgsFeed')?.trim() || '24h';
    if (!isValidUsgsFeed(rawFeed)) {
      return jsonResponse(
        { error: 'Invalid usgsFeed. Allowed values: 24h, 48h, 72h.' },
        400,
        originHeader
      );
    }

    const rawMinMagParam = url.searchParams.get('minMag')?.trim() ?? '';
    const parsedMinMag = rawMinMagParam === '' ? 4.5 : Number(rawMinMagParam);
    if (!Number.isFinite(parsedMinMag) || !ALLOWED_MIN_MAGS.has(parsedMinMag)) {
      return jsonResponse(
        { error: 'Invalid minMag. Allowed values: 2.5, 4.5, 5.5.' },
        400,
        originHeader
      );
    }
    const minMag = parsedMinMag;

    const force = url.searchParams.get('force') === '1' || url.searchParams.get('force') === 'true';
    const cacheKey = `${rawFeed}:${minMag}`;
    const cached = getFreshCache(hazardsCache, cacheKey, now);

    if (force) {
      pruneExpiredTimestamps(lastForceByIp, FORCE_REFRESH_COOLDOWN_MS, now);
      const lastForceMs = lastForceByIp.get(ipKey) ?? 0;
      const elapsedMs = now - lastForceMs;
      if (lastForceMs > 0 && elapsedMs < FORCE_REFRESH_COOLDOWN_MS) {
        const cooldownRemainingSec = Math.max(
          1,
          Math.ceil((FORCE_REFRESH_COOLDOWN_MS - elapsedMs) / 1000)
        );
        if (cached) {
          return jsonResponse(
            {
              ...cached,
              rateLimited: true,
              cooldownRemainingSec,
            },
            200,
            originHeader
          );
        }
        return jsonResponse(
          {
            error: 'Manual refresh limited to once per minute. Please wait before trying again.',
            rateLimited: true,
            cooldownRemainingSec,
          },
          429,
          originHeader,
          { 'Retry-After': String(cooldownRemainingSec) }
        );
      }
      setBoundedTimestamp(lastForceByIp, ipKey, now, FORCE_REFRESH_COOLDOWN_MS);
    } else if (cached) {
      return jsonResponse(cached, 200, originHeader);
    }

    try {
      const payload = await loadHazardsPayloadUniversal(rawFeed, minMag, env);
      setBoundedCache(hazardsCache, cacheKey, payload, HAZARDS_TTL_MS, Date.now());
      return jsonResponse(payload, 200, originHeader);
    } catch {
      return jsonResponse(
        { error: 'Unable to load hazard feeds right now.' },
        502,
        originHeader
      );
    }
  }

  if (pathname.endsWith('/eonet-event')) {
    const rawId = url.searchParams.get('id')?.trim() || '';
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(rawId)) {
      return jsonResponse({ error: 'Valid EONET event ID is required.' }, 400, originHeader);
    }

    const cached = getFreshCache(eonetDetailCache, rawId, now);
    if (cached) {
      return jsonResponse(cached, 200, originHeader);
    }

    try {
      const detail = await loadEonetEventDetailUniversal(rawId, true);
      setBoundedCache(eonetDetailCache, rawId, detail, EONET_DETAIL_TTL_MS, Date.now());
      return jsonResponse(detail, 200, originHeader);
    } catch {
      return jsonResponse(
        { error: 'Unable to fetch event details.' },
        502,
        originHeader
      );
    }
  }

  if (pathname.endsWith('/weather')) {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    const timezone = validateWeatherTimezone(url.searchParams.get('timezone'));

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return jsonResponse(
        { error: 'Valid lat (-90..90) and lng (-180..180) coordinates are required.' },
        400,
        originHeader
      );
    }

    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${timezone}`;
    const cached = getFreshCache(weatherCache, cacheKey, now);
    if (cached) {
      return jsonResponse(cached, 200, originHeader);
    }

    try {
      const telemetry = await loadWeatherPayloadUniversal(lat, lng, timezone, env);
      setBoundedCache(weatherCache, cacheKey, telemetry, WEATHER_TTL_MS, Date.now());
      return jsonResponse(telemetry, 200, originHeader);
    } catch {
      return jsonResponse(
        { error: 'Unable to load weather telemetry.' },
        502,
        originHeader
      );
    }
  }

  if (pathname.endsWith('/geocode')) {
    const rawQuery = url.searchParams.get('q')?.trim() || '';
    if (rawQuery.length < 2) {
      return jsonResponse({ results: [] }, 200, originHeader);
    }

    const cacheKey = rawQuery.slice(0, 100).toLowerCase();
    const cached = getFreshCache(geocodeCache, cacheKey, now);
    if (cached) {
      return jsonResponse({ results: cached }, 200, originHeader);
    }

    try {
      const results = await loadGeocodePayloadUniversal(rawQuery, true);
      setBoundedCache(geocodeCache, cacheKey, results, GEOCODE_TTL_MS, Date.now());
      return jsonResponse({ results }, 200, originHeader);
    } catch {
      return jsonResponse(
        {
          results: [],
          error: 'Place search temporarily unavailable.',
        },
        502,
        originHeader
      );
    }
  }

  if (pathname.endsWith('/locate')) {
    const rawForwarded =
      req.headers.get('x-nf-client-connection-ip') ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      '';
    const candidateIp = rawForwarded.replace(/^::ffff:/, '').trim();
    const isLocal =
      !candidateIp ||
      candidateIp === '127.0.0.1' ||
      candidateIp === '::1' ||
      candidateIp.startsWith('10.') ||
      candidateIp.startsWith('192.168.');

    try {
      const located = await loadNetworkLocateUniversal(isLocal ? '' : candidateIp, true);
      return jsonResponse({ available: true, ...located }, 200, originHeader);
    } catch {
      return jsonResponse(
        { available: false, error: 'Unable to determine your location' },
        200,
        originHeader
      );
    }
  }

  return jsonResponse({ error: 'Not found' }, 404, originHeader);
}

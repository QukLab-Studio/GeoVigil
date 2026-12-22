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

const hazardsCache = new Map<string, CacheEntry<HazardsApiResponse>>();
const lastForceByIp = new Map<string, number>();
const weatherCache = new Map<string, CacheEntry<WeatherTelemetry>>();
const geocodeCache = new Map<string, CacheEntry<GeocodeResult[]>>();
const eonetDetailCache = new Map<string, CacheEntry<EonetEventDetail>>();

const HAZARDS_TTL_MS = 45 * 1000;
const FORCE_REFRESH_COOLDOWN_MS = 60 * 1000;
const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 30 * 60 * 1000;
const EONET_DETAIL_TTL_MS = 2 * 60 * 1000;

const ALLOWED_CORS_ORIGINS = new Set<string>([
  'https://geovigil.netlify.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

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

function jsonResponse(body: unknown, status = 200, originHeader: string | null = null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...getCorsHeaders(originHeader),
    },
  });
}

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
    const minMagRaw = Number(url.searchParams.get('minMag') ?? 4.5);
    const minMag = Number.isFinite(minMagRaw) ? Math.max(2.5, Math.min(7.5, minMagRaw)) : 4.5;
    const force = url.searchParams.get('force') === '1' || url.searchParams.get('force') === 'true';
    const cacheKey = `${rawFeed}:${minMag}`;
    const now = Date.now();

    const cached = hazardsCache.get(cacheKey);
    if (force) {
      const ipKey = getClientIpKey(req);
      const lastForceMs = lastForceByIp.get(ipKey) ?? 0;
      const elapsedMs = now - lastForceMs;
      if (lastForceMs > 0 && elapsedMs < FORCE_REFRESH_COOLDOWN_MS && cached) {
        const cooldownRemainingSec = Math.max(
          1,
          Math.ceil((FORCE_REFRESH_COOLDOWN_MS - elapsedMs) / 1000)
        );
        return jsonResponse(
          {
            ...cached.data,
            rateLimited: true,
            cooldownRemainingSec,
          },
          200,
          originHeader
        );
      }
      lastForceByIp.set(ipKey, now);
    } else if (cached && cached.expiresAt > now) {
      return jsonResponse(cached.data, 200, originHeader);
    }

    const payload = await loadHazardsPayloadUniversal(rawFeed, minMag, env);
    hazardsCache.set(cacheKey, {
      expiresAt: Date.now() + HAZARDS_TTL_MS,
      data: payload,
    });
    return jsonResponse(payload, 200, originHeader);
  }

  if (pathname.endsWith('/eonet-event')) {
    const rawId = url.searchParams.get('id')?.trim() || '';
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(rawId)) {
      return jsonResponse({ error: 'Valid EONET event ID is required.' }, 400, originHeader);
    }

    const cached = eonetDetailCache.get(rawId);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data, 200, originHeader);
    }

    try {
      const detail = await loadEonetEventDetailUniversal(rawId, true);
      eonetDetailCache.set(rawId, {
        expiresAt: Date.now() + EONET_DETAIL_TTL_MS,
        data: detail,
      });
      return jsonResponse(detail, 200, originHeader);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to fetch EONET event details' },
        502,
        originHeader
      );
    }
  }

  if (pathname.endsWith('/weather')) {
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    const timezone = url.searchParams.get('timezone')?.trim() || 'auto';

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
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data, 200, originHeader);
    }

    try {
      const telemetry = await loadWeatherPayloadUniversal(lat, lng, timezone, env);
      weatherCache.set(cacheKey, {
        expiresAt: Date.now() + WEATHER_TTL_MS,
        data: telemetry,
      });
      return jsonResponse(telemetry, 200, originHeader);
    } catch (err) {
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Unable to fetch upstream meteorological telemetry',
        },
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
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse({ results: cached.data }, 200, originHeader);
    }

    try {
      const results = await loadGeocodePayloadUniversal(rawQuery, true);
      geocodeCache.set(cacheKey, {
        expiresAt: Date.now() + GEOCODE_TTL_MS,
        data: results,
      });
      return jsonResponse({ results }, 200, originHeader);
    } catch (err) {
      return jsonResponse(
        {
          results: [],
          error: err instanceof Error ? err.message : 'Geocoding lookup unavailable',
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
      return jsonResponse(located, 200, originHeader);
    } catch {
      return jsonResponse({ error: 'Unable to determine your location' }, 502, originHeader);
    }
  }

  return jsonResponse({ error: 'Not found' }, 404, originHeader);
}

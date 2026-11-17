import type {
  EonetEventDetail,
  GeocodeResult,
  HazardsApiResponse,
  WeatherTelemetry,
} from '../../src/types/GeoVigil';
import {
  type FeedEnvKeys,
  buildConfigStatusUniversal,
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
const weatherCache = new Map<string, CacheEntry<WeatherTelemetry>>();
const geocodeCache = new Map<string, CacheEntry<GeocodeResult[]>>();
const eonetDetailCache = new Map<string, CacheEntry<EonetEventDetail>>();

const HAZARDS_TTL_MS = 45 * 1000;
const WEATHER_TTL_MS = 10 * 60 * 1000;
const GEOCODE_TTL_MS = 30 * 60 * 1000;
const EONET_DETAIL_TTL_MS = 2 * 60 * 1000;

function getServerEnv(): FeedEnvKeys {
  return {
    isServer: true,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const env = getServerEnv();

  if (pathname.endsWith('/health')) {
    return jsonResponse({ ok: true, timestamp: new Date().toISOString() });
  }

  if (pathname.endsWith('/config/status')) {
    return jsonResponse(buildConfigStatusUniversal(env));
  }

  if (pathname.endsWith('/hazards')) {
    const rawFeed = url.searchParams.get('usgsFeed') || '24h';
    const minMagRaw = Number(url.searchParams.get('minMag') ?? 4.5);
    const minMag = Number.isFinite(minMagRaw) ? Math.max(2.5, Math.min(7.5, minMagRaw)) : 4.5;
    const force = url.searchParams.get('force') === '1' || url.searchParams.get('force') === 'true';
    const cacheKey = `${rawFeed}:${minMag}`;

    const cached = hazardsCache.get(cacheKey);
    if (!force && cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data);
    }

    const payload = await loadHazardsPayloadUniversal(rawFeed, minMag, env);
    hazardsCache.set(cacheKey, {
      expiresAt: Date.now() + HAZARDS_TTL_MS,
      data: payload,
    });
    return jsonResponse(payload);
  }

  if (pathname.endsWith('/eonet-event')) {
    const rawId = url.searchParams.get('id')?.trim() || '';
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(rawId)) {
      return jsonResponse({ error: 'Valid EONET event ID is required.' }, 400);
    }

    const cached = eonetDetailCache.get(rawId);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data);
    }

    try {
      const detail = await loadEonetEventDetailUniversal(rawId, true);
      eonetDetailCache.set(rawId, {
        expiresAt: Date.now() + EONET_DETAIL_TTL_MS,
        data: detail,
      });
      return jsonResponse(detail);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to fetch EONET event details' },
        502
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
        400
      );
    }

    const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${timezone}`;
    const cached = weatherCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse(cached.data);
    }

    try {
      const telemetry = await loadWeatherPayloadUniversal(lat, lng, timezone, env);
      weatherCache.set(cacheKey, {
        expiresAt: Date.now() + WEATHER_TTL_MS,
        data: telemetry,
      });
      return jsonResponse(telemetry);
    } catch (err) {
      return jsonResponse(
        {
          error:
            err instanceof Error
              ? err.message
              : 'Unable to fetch upstream meteorological telemetry',
        },
        502
      );
    }
  }

  if (pathname.endsWith('/geocode')) {
    const rawQuery = url.searchParams.get('q')?.trim() || '';
    if (rawQuery.length < 2) {
      return jsonResponse({ results: [] });
    }

    const cacheKey = rawQuery.slice(0, 100).toLowerCase();
    const cached = geocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return jsonResponse({ results: cached.data });
    }

    try {
      const results = await loadGeocodePayloadUniversal(rawQuery, true);
      geocodeCache.set(cacheKey, {
        expiresAt: Date.now() + GEOCODE_TTL_MS,
        data: results,
      });
      return jsonResponse({ results });
    } catch (err) {
      return jsonResponse(
        {
          results: [],
          error: err instanceof Error ? err.message : 'Geocoding lookup unavailable',
        },
        502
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
      return jsonResponse(located);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Unable to determine network location.' },
        502
      );
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}

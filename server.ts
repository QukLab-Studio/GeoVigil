import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  EonetEventDetail,
  GeocodeResult,
  HazardsApiResponse,
  WeatherTelemetry,
} from './src/types/radar.ts';
import {
  buildConfigStatusUniversal,
  isValidUsgsFeed,
  loadEonetEventDetailUniversal,
  loadGeocodePayloadUniversal,
  loadHazardsPayloadUniversal,
  loadNetworkLocateUniversal,
  loadWeatherPayloadUniversal,
} from './src/lib/publicFeeds.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_PROD = process.env.NODE_ENV === 'production';

function resolveServerPort(isProd: boolean): number {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg?.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }

  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);

  if (!isProd && Number.isFinite(nginxPort) && envPort === nginxPort) {
    return Number.isFinite(defaultAppPort) && defaultAppPort > 0 ? defaultAppPort : 3000;
  }

  if (Number.isFinite(envPort) && envPort > 0) {
    return envPort;
  }

  return Number.isFinite(defaultAppPort) && defaultAppPort > 0 ? defaultAppPort : 3000;
}

const PORT = resolveServerPort(IS_PROD);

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
  ...(!IS_PROD ? ['http://localhost:3000', 'http://127.0.0.1:3000'] : []),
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

function validateWeatherTimezone(raw: unknown): string {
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

function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (
    rawForwarded?.split(',')[0]?.trim() ||
    (typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : '') ||
    req.socket.remoteAddress ||
    ''
  )
    .replace(/^::ffff:/, '')
    .trim();
}

const app = express();
app.use(express.json());

app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : null;
  res.setHeader('Vary', 'Origin');
  if (originHeader) {
    if (!ALLOWED_CORS_ORIGINS.has(originHeader)) {
      res.status(403).json({ error: 'Origin not allowed' });
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', originHeader);
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const ipKey = extractClientIp(req) || 'anonymous';
  const rateCheck = consumeApiRateLimit(ipKey, Date.now());
  if (!rateCheck.allowed) {
    res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
    res.status(429).json({ error: 'Too many requests. Please wait before trying again.' });
    return;
  }

  next();
});

app.get('/vendor/maplibre-gl-worker.mjs', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.resolve(__dirname, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'));
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/config/status', (_req: Request, res: Response) => {
  res.json(buildConfigStatusUniversal({ isServer: true }));
});

app.get('/api/hazards', async (req: Request, res: Response) => {
  const rawFeed = typeof req.query.usgsFeed === 'string' ? req.query.usgsFeed.trim() : '24h';
  if (!isValidUsgsFeed(rawFeed)) {
    res.status(400).json({ error: 'Invalid usgsFeed. Allowed values: 24h, 48h, 72h.' });
    return;
  }

  const rawMinMagParam = typeof req.query.minMag === 'string' ? req.query.minMag.trim() : '';
  const parsedMinMag = rawMinMagParam === '' ? 4.5 : Number(rawMinMagParam);
  if (!Number.isFinite(parsedMinMag) || !ALLOWED_MIN_MAGS.has(parsedMinMag)) {
    res.status(400).json({ error: 'Invalid minMag. Allowed values: 2.5, 4.5, 5.5.' });
    return;
  }
  const minMag = parsedMinMag;

  const forceRefresh = req.query.force === '1' || req.query.force === 'true';
  const cacheKey = `${rawFeed}:${minMag}`;
  const now = Date.now();

  const cached = getFreshCache(hazardsCache, cacheKey, now);
  if (forceRefresh) {
    const ipKey = extractClientIp(req) || 'anonymous';
    pruneExpiredTimestamps(lastForceByIp, FORCE_REFRESH_COOLDOWN_MS, now);
    const lastForceMs = lastForceByIp.get(ipKey) ?? 0;
    const elapsedMs = now - lastForceMs;
    if (lastForceMs > 0 && elapsedMs < FORCE_REFRESH_COOLDOWN_MS) {
      const cooldownRemainingSec = Math.max(
        1,
        Math.ceil((FORCE_REFRESH_COOLDOWN_MS - elapsedMs) / 1000)
      );
      if (cached) {
        res.json({
          ...cached,
          rateLimited: true,
          cooldownRemainingSec,
        });
        return;
      }
      res.setHeader('Retry-After', String(cooldownRemainingSec));
      res.status(429).json({
        error: 'Manual refresh limited to once per minute. Please wait before trying again.',
        rateLimited: true,
        cooldownRemainingSec,
      });
      return;
    }
    setBoundedTimestamp(lastForceByIp, ipKey, now, FORCE_REFRESH_COOLDOWN_MS);
  } else if (cached) {
    res.json(cached);
    return;
  }

  try {
    const payload = await loadHazardsPayloadUniversal(rawFeed, minMag, { isServer: true });
    setBoundedCache(hazardsCache, cacheKey, payload, HAZARDS_TTL_MS, Date.now());
    res.json(payload);
  } catch {
    res.status(502).json({ error: 'Unable to load hazard feeds right now.' });
  }
});

app.get('/api/eonet-event', async (req: Request, res: Response) => {
  const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(rawId)) {
    res.status(400).json({ error: 'Valid EONET event ID is required.' });
    return;
  }

  const now = Date.now();
  const cached = getFreshCache(eonetDetailCache, rawId, now);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const detail = await loadEonetEventDetailUniversal(rawId, true);
    setBoundedCache(eonetDetailCache, rawId, detail, EONET_DETAIL_TTL_MS, Date.now());
    res.json(detail);
  } catch {
    res.status(502).json({
      error: 'Unable to fetch event details.',
    });
  }
});

app.get('/api/weather', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const timezone = validateWeatherTimezone(req.query.timezone);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: 'Valid lat (-90..90) and lng (-180..180) coordinates are required.' });
    return;
  }

  const now = Date.now();
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${timezone}`;
  const cached = getFreshCache(weatherCache, cacheKey, now);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const telemetry = await loadWeatherPayloadUniversal(lat, lng, timezone, { isServer: true });
    setBoundedCache(weatherCache, cacheKey, telemetry, WEATHER_TTL_MS, Date.now());
    res.json(telemetry);
  } catch {
    res.status(502).json({
      error: 'Unable to load weather telemetry.',
    });
  }
});

app.get('/api/geocode', async (req: Request, res: Response) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (rawQuery.length < 2) {
    res.json({ results: [] });
    return;
  }

  const safeQuery = rawQuery.slice(0, 100);
  const cacheKey = safeQuery.toLowerCase();
  const now = Date.now();
  const cached = getFreshCache(geocodeCache, cacheKey, now);
  if (cached) {
    res.json({ results: cached });
    return;
  }

  try {
    const results = await loadGeocodePayloadUniversal(safeQuery, true);
    setBoundedCache(geocodeCache, cacheKey, results, GEOCODE_TTL_MS, Date.now());
    res.json({ results });
  } catch {
    res.status(502).json({
      results: [],
      error: 'Place search temporarily unavailable.',
    });
  }
});

app.get('/api/locate', async (req: Request, res: Response) => {
  // Check Cloud Run / App Engine / Proxy geo coordinate header if injected upstream
  const appEngineLatLng = req.headers['x-appengine-citylatlong'];
  if (typeof appEngineLatLng === 'string' && appEngineLatLng.includes(',')) {
    const [latStr, lngStr] = appEngineLatLng.split(',');
    const lat = Number(latStr);
    const lng = Number(lngStr);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      const city = typeof req.headers['x-appengine-city'] === 'string' ? req.headers['x-appengine-city'] : '';
      const country = typeof req.headers['x-appengine-country'] === 'string' ? req.headers['x-appengine-country'] : '';
      res.json({
        lat,
        lng,
        city,
        country,
        accuracyM: 5000,
        source: 'edge-header',
      });
      return;
    }
  }

  const forwarded = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const candidateIp = (
    rawForwarded?.split(',')[0]?.trim() ||
    (typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : '') ||
    req.socket.remoteAddress ||
    ''
  )
    .replace(/^::ffff:/, '')
    .trim();

  const isPrivateOrLocal =
    !candidateIp ||
    candidateIp === '127.0.0.1' ||
    candidateIp === '::1' ||
    candidateIp === '::' ||
    candidateIp === '0.0.0.0' ||
    candidateIp.startsWith('10.') ||
    candidateIp.startsWith('192.168.') ||
    candidateIp.startsWith('169.254.') ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(candidateIp) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(candidateIp) ||
    candidateIp.startsWith('fc') ||
    candidateIp.startsWith('fd') ||
    candidateIp.startsWith('fe80');

  try {
    const result = await loadNetworkLocateUniversal(isPrivateOrLocal ? '' : candidateIp, true);
    res.json({ available: true, ...result });
  } catch {
    res.status(200).json({ available: false, error: 'Unable to determine your location' });
  }
});

async function startServer() {
  if (!IS_PROD) {
    let viteMiddleware: ((req: Request, res: Response, next: NextFunction) => void) | null = null;
    let viteInitError: unknown = null;

    const viteReadyPromise = (async () => {
      try {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
          server: { middlewareMode: true, allowedHosts: true },
          appType: 'spa',
        });
        viteMiddleware = vite.middlewares as unknown as (
          req: Request,
          res: Response,
          next: NextFunction
        ) => void;
      } catch (err) {
        viteInitError = err;
        console.error('Failed to initialize Vite dev middleware:', err);
      }
    })();

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (!viteMiddleware && !viteInitError) {
        await viteReadyPromise;
      }
      if (viteInitError || !viteMiddleware) {
        res.status(500).send('Development bundler failed to initialize.');
        return;
      }
      viteMiddleware(req, res, next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GeoVigil Express server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

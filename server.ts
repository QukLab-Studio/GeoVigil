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
  ...(!IS_PROD ? ['http://localhost:3000', 'http://127.0.0.1:3000'] : []),
]);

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
  const minMagRaw = Number(req.query.minMag ?? 4.5);
  const minMag = Number.isFinite(minMagRaw) ? Math.max(2.5, Math.min(7.5, minMagRaw)) : 4.5;
  const forceRefresh = req.query.force === '1' || req.query.force === 'true';
  const cacheKey = `${rawFeed}:${minMag}`;
  const now = Date.now();

  const cached = hazardsCache.get(cacheKey);
  if (forceRefresh) {
    const ipKey = extractClientIp(req) || 'anonymous';
    const lastForceMs = lastForceByIp.get(ipKey) ?? 0;
    const elapsedMs = now - lastForceMs;
    if (lastForceMs > 0 && elapsedMs < FORCE_REFRESH_COOLDOWN_MS && cached) {
      const cooldownRemainingSec = Math.max(
        1,
        Math.ceil((FORCE_REFRESH_COOLDOWN_MS - elapsedMs) / 1000)
      );
      res.json({
        ...cached.data,
        rateLimited: true,
        cooldownRemainingSec,
      });
      return;
    }
    lastForceByIp.set(ipKey, now);
  } else if (cached && cached.expiresAt > now) {
    res.json(cached.data);
    return;
  }

  const payload = await loadHazardsPayloadUniversal(rawFeed, minMag, { isServer: true });
  hazardsCache.set(cacheKey, {
    expiresAt: Date.now() + HAZARDS_TTL_MS,
    data: payload,
  });
  res.json(payload);
});

app.get('/api/eonet-event', async (req: Request, res: Response) => {
  const rawId = typeof req.query.id === 'string' ? req.query.id.trim() : '';
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(rawId)) {
    res.status(400).json({ error: 'Valid EONET event ID is required.' });
    return;
  }

  const cached = eonetDetailCache.get(rawId);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  try {
    const detail = await loadEonetEventDetailUniversal(rawId, true);
    eonetDetailCache.set(rawId, {
      expiresAt: Date.now() + EONET_DETAIL_TTL_MS,
      data: detail,
    });
    res.json(detail);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to fetch EONET event details',
    });
  }
});

app.get('/api/weather', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const timezone =
    typeof req.query.timezone === 'string' && req.query.timezone.trim()
      ? req.query.timezone.trim()
      : 'auto';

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

  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)},${timezone}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  try {
    const telemetry = await loadWeatherPayloadUniversal(lat, lng, timezone, { isServer: true });
    weatherCache.set(cacheKey, {
      expiresAt: Date.now() + WEATHER_TTL_MS,
      data: telemetry,
    });
    res.json(telemetry);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to fetch upstream meteorological telemetry',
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
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ results: cached.data });
    return;
  }

  try {
    const results = await loadGeocodePayloadUniversal(safeQuery, true);
    geocodeCache.set(cacheKey, {
      expiresAt: Date.now() + GEOCODE_TTL_MS,
      data: results,
    });
    res.json({ results });
  } catch (err) {
    res.status(502).json({
      results: [],
      error: err instanceof Error ? err.message : 'Geocoding lookup unavailable',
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
    res.json(result);
  } catch {
    res.status(502).json({ error: 'Unable to determine your location' });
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

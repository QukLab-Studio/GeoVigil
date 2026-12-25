import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url&no-inline';
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { LineLayer, ScatterplotLayer } from '@deck.gl/layers';
import L from 'leaflet';

if (typeof window !== 'undefined') {
  const rawWorkerPath = import.meta.env.DEV
    ? '/vendor/maplibre-gl-worker.mjs'
    : maplibreWorkerUrl;
  if (rawWorkerPath) {
    maplibregl.setWorkerUrl(new URL(rawWorkerPath, window.location.href).href);
  }
}

import type {
  CityHub,
  HazardEvent,
  LayerVisibility,
  RadiusState,
  RulerPoint,
  ThemeMode,
  UserLocation,
  ViewMode,
  WeatherTelemetry,
} from '../types/radar';
import {
  ALL_CITIES,
  clampMercatorLat,
  computeBearingDeg,
  createGeodesicCircleRing,
  createGeodesicLineSegments,
  findHazardsNear,
  formatCardinal,
  getCityLocalTime,
  haversineKm,
} from '../data/regions';

const smoothEaseInOut = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

function canUseHoverPreview(compactLayout?: boolean): boolean {
  if (compactLayout) return false;
  if (typeof window === 'undefined') return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none), (pointer: coarse)').matches
  ) {
    return false;
  }
  return true;
}

export interface MapActionCommand {
  id: number;
  type: 'focus' | 'seeAll' | 'zoomIn' | 'zoomOut';
  lat?: number;
  lng?: number;
  zoom?: number;
}

interface RadarMapProps {
  currentCity: CityHub | null;
  probeCoords: { lat: number; lng: number; label: string } | null;
  userLocation?: UserLocation | null;
  theme: ThemeMode;
  viewMode: ViewMode;
  compactLayout?: boolean;
  activeRadius: RadiusState;
  layers: LayerVisibility;
  hazards: HazardEvent[];
  weather: WeatherTelemetry | null;
  calibratedTimeOffsetMs: number;
  command: MapActionCommand | null;
  rulerActive: boolean;
  rulerPoints: { pointA: RulerPoint | null; pointB: RulerPoint | null };
  onRulerMapClick: (lat: number, lng: number, label?: string) => void;
  onCancelRuler: () => void;
  onSelectCity: (city: CityHub) => void;
  onProbeCoordinate: (lat: number, lng: number, placeLabel?: string) => void;
  onSelectHazard: (hazard: HazardEvent) => void;
  onVisibleCitiesChange: (cityNames: string[]) => void;
}

interface WindSeed {
  kind: 'local' | 'cyclone' | 'arctic' | 'trade';
  baseAngle: number;
  baseDistDeg: number;
  baseLat: number;
  baseLng: number;
  phaseOffset: number;
  speedRate: number;
}

interface WindSegment {
  source: [number, number];
  target: [number, number];
  color: [number, number, number, number];
  headColor: [number, number, number, number];
}

const OPENFREEMAP_LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';

const PLACE_SETTLEMENT_LAYERS = [
  'label_city_capital',
  'label_city',
  'label_town',
  'label_village',
  'label_other',
] as const;

const NON_SETTLEMENT_CLASSES = new Set([
  'country',
  'state',
  'province',
  'continent',
  'ocean',
  'sea',
  'bay',
  'strait',
]);

interface HoveredSettlement {
  name: string;
  placeClass: string;
  lat: number;
  lng: number;
  x: number;
  y: number;
}

function queryRenderedSettlement(
  map: maplibregl.Map,
  point: { x: number; y: number }
): HoveredSettlement | null {
  const activeLayers = PLACE_SETTLEMENT_LAYERS.filter((id) => Boolean(map.getLayer(id)));
  if (activeLayers.length === 0) return null;

  const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
    [point.x - 6, point.y - 6],
    [point.x + 6, point.y + 6],
  ];

  let features: maplibregl.MapGeoJSONFeature[] = [];
  try {
    features = map.queryRenderedFeatures(bbox, { layers: activeLayers });
  } catch {
    return null;
  }

  for (const feat of features) {
    const props = (feat.properties ?? {}) as Record<string, unknown>;
    const placeClass = String(props.class ?? 'settlement').toLowerCase();
    if (NON_SETTLEMENT_CLASSES.has(placeClass)) continue;

    const rawName =
      props['name:en'] ??
      props['name_en'] ??
      props['name:latin'] ??
      props['name'] ??
      '';
    const name = String(rawName).trim();
    if (!name) continue;

    let lng: number;
    let lat: number;
    if (
      feat.geometry?.type === 'Point' &&
      Array.isArray(feat.geometry.coordinates) &&
      feat.geometry.coordinates.length >= 2
    ) {
      lng = Number(feat.geometry.coordinates[0]);
      lat = Number(feat.geometry.coordinates[1]);
    } else {
      const unprojected = map.unproject([point.x, point.y]);
      lng = unprojected.lng;
      lat = unprojected.lat;
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    return {
      name,
      placeClass,
      lat,
      lng,
      x: point.x,
      y: point.y,
    };
  }

  return null;
}

const INLINE_LIGHT_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osmRaster: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-light-raster',
      type: 'raster',
      source: 'osmRaster',
    },
  ],
};

// Deterministic seeded particles (zero Math.random() in render loop)
const WIND_SEEDS: WindSeed[] = Array.from({ length: 160 }, (_, i) => {
  const frac1 = (i * 0.61803398875) % 1;
  const frac2 = (i * 0.38196601125 + 0.17) % 1;
  const frac3 = (i * 0.7548776662 + 0.31) % 1;
  const kind: WindSeed['kind'] =
    i < 36 ? 'local' : i < 72 ? 'cyclone' : i < 100 ? 'arctic' : 'trade';
  return {
    kind,
    baseAngle: frac1 * Math.PI * 2,
    baseDistDeg: 0.7 + frac2 * 6.5,
    baseLat: -58 + frac1 * 124,
    baseLng: -175 + frac2 * 350,
    phaseOffset: frac3,
    speedRate: 0.14 + frac2 * 0.18,
  };
});

function getGlobeCanvasPadding(containerWidth: number, compactLayout = false): {
  topPad: number;
  bottomPad: number;
  horizPad: number;
} {
  const safeW = Math.max(240, containerWidth);
  return {
    topPad: safeW < 640 ? 78 : 52,
    bottomPad: compactLayout ? 44 : 26,
    horizPad: compactLayout ? 20 : 36,
  };
}

function getWorldOverviewLayout(
  containerWidth: number,
  containerHeight: number,
  vm: ViewMode,
  compactLayout = false,
  fovDeg = 36.87
): { zoom: number; center: [number, number] } {
  const safeW = Math.max(240, containerWidth);
  const safeH = Math.max(220, containerHeight);

  if (vm === '3D') {
    const { topPad, bottomPad, horizPad } = getGlobeCanvasPadding(safeW, compactLayout);
    const usableW = Math.max(140, safeW - horizPad);
    // Keep vertical sizing symmetric around canvas center so top & bottom HUD insets stay clear
    const symmetricVertPad = Math.max(topPad, bottomPad) * 2;
    const usableH = Math.max(140, safeH - symmetricVertPad);
    const limitingPx = Math.min(usableW, usableH);

    const targetScreenRadius = (limitingPx * 0.94) / 2;
    const fovRad = (Math.max(15, Math.min(75, fovDeg)) * Math.PI) / 180;
    const focalPx = (0.5 / Math.tan(fovRad / 2)) * safeH;
    const globeRadiusPx =
      (targetScreenRadius * targetScreenRadius +
        targetScreenRadius * Math.sqrt(targetScreenRadius * targetScreenRadius + focalPx * focalPx)) /
      focalPx;
    const overviewCenterLat = 15;
    const worldSize = globeRadiusPx * 2 * Math.PI * Math.cos((overviewCenterLat * Math.PI) / 180);
    const zoom = Math.max(0.15, Math.min(2.65, Number(Math.log2(worldSize / 512).toFixed(2))));
    return { zoom, center: [10, overviewCenterLat] };
  }

  const fitZoom = Math.log2(Math.max(320, safeW) / 512);
  return {
    zoom: Math.max(0.45, Math.min(1.65, Number(fitZoom.toFixed(2)))),
    center: [10, 18],
  };
}

function getCanvasGlobeOverviewRadius(
  containerWidth: number,
  containerHeight: number,
  compactLayout = false
): number {
  const safeW = Math.max(240, containerWidth);
  const safeH = Math.max(220, containerHeight);
  const { topPad, bottomPad, horizPad } = getGlobeCanvasPadding(safeW, compactLayout);
  const usableW = Math.max(140, safeW - horizPad);
  const usableH = Math.max(140, safeH - Math.max(topPad, bottomPad) * 2);
  return Math.max(76, Math.min(usableW, usableH) * 0.45);
}

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGL2RenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function computeWindSegments(
  timeSec: number,
  targetLat: number | null,
  targetLng: number | null,
  weather: WeatherTelemetry | null,
  hazards: HazardEvent[]
): WindSegment[] {
  const cyclone = hazards.find(
    (h) => h.categoryGroup === 'disasters' && /cyclone|typhoon|hurricane|storm/i.test(h.category + h.title)
  );
  const cycloneLat = cyclone?.lat ?? 14.6;
  const cycloneLng = cyclone?.lng ?? 121.0;

  const meteoFromDeg = weather?.windDirectionDeg ?? 250;
  const flowRad = (((meteoFromDeg + 180) % 360) * Math.PI) / 180;
  const speedScale = Math.max(0.45, Math.min(2.2, (weather?.windSpeedKmh ?? 18) / 22));
  const localDirLat = Math.cos(flowRad) * 0.55 * speedScale;
  const localDirLng = Math.sin(flowRad) * 0.7 * speedScale;

  const segments: WindSegment[] = [];

  for (let i = 0; i < WIND_SEEDS.length; i++) {
    const seed = WIND_SEEDS[i];
    if (seed.kind === 'local' && (targetLat === null || targetLng === null)) {
      continue;
    }
    const progress = (seed.phaseOffset + timeSec * seed.speedRate) % 1;
    const alpha = Math.round(215 * (1 - progress * 0.72));

    let lat = 0;
    let lng = 0;
    let dLat = 0;
    let dLng = 0;
    let rgb: [number, number, number] = [147, 197, 253];

    if (seed.kind === 'local' && targetLat !== null && targetLng !== null) {
      const spread = 1.6;
      const startLat = targetLat + Math.sin(seed.baseAngle) * (seed.baseDistDeg * 0.35);
      const startLng = targetLng + Math.cos(seed.baseAngle) * (seed.baseDistDeg * 0.45);
      lat = startLat + localDirLat * progress * spread;
      lng = startLng + localDirLng * progress * spread;
      dLat = localDirLat * 0.55;
      dLng = localDirLng * 0.55;
      rgb = [56, 189, 248];
    } else if (seed.kind === 'cyclone') {
      const ang = seed.baseAngle + progress * 2.4;
      const dist = seed.baseDistDeg * (1 - progress * 0.55);
      lat = cycloneLat + Math.sin(ang) * dist;
      lng = cycloneLng + Math.cos(ang) * dist * 1.15;
      dLat = -Math.cos(ang) * 0.55 - Math.sin(ang) * 0.22;
      dLng = Math.sin(ang) * 0.65 - Math.cos(ang) * 0.22;
      rgb = [245, 158, 11];
    } else if (seed.kind === 'arctic') {
      lat = 76 + (seed.phaseOffset - 0.5) * 8 - progress * 3.5;
      lng = 15 + (seed.baseAngle / (Math.PI * 2) - 0.5) * 40 - progress * 7;
      dLat = -0.45;
      dLng = -0.95;
      rgb = [103, 232, 249];
    } else {
      const beltDir = Math.abs(seed.baseLat) < 28 ? -1 : 1;
      lat = seed.baseLat + progress * 0.4 * (seed.baseLat >= 0 ? 1 : -1);
      lng = seed.baseLng + progress * 8 * beltDir;
      dLat = 0.08 * (seed.baseLat >= 0 ? 1 : -1);
      dLng = 1.35 * beltDir;
      rgb = [147, 197, 253];
    }

    const normLng = ((lng + 540) % 360) - 180;
    const normEndLng = ((lng + dLng + 540) % 360) - 180;
    const clampedLat = Math.max(-84, Math.min(84, lat));
    const clampedEndLat = Math.max(-84, Math.min(84, lat + dLat));

    if (Math.abs(normEndLng - normLng) > 180) continue;

    segments.push({
      source: [normLng, clampedLat],
      target: [normEndLng, clampedEndLat],
      color: [rgb[0], rgb[1], rgb[2], alpha],
      headColor: [rgb[0], rgb[1], rgb[2], Math.min(255, alpha + 35)],
    });
  }
  return segments;
}

function buildRadiiFeatureCollection(
  lat: number | null,
  lng: number | null,
  activeRadius: RadiusState
): GeoJSON.FeatureCollection {
  if (lat === null || lng === null) {
    return { type: 'FeatureCollection', features: [] };
  }
  const features: GeoJSON.Feature[] = [];
  const specs: Array<{ key: keyof RadiusState; meters: number; label: string; color: string }> = [
    { key: 'p3', meters: 50000, label: 'P3 · 50 km Regional Buffer', color: '#3b82f6' },
    { key: 'p2', meters: 25000, label: 'P2 · 25 km Metro Perimeter', color: '#f59e0b' },
    { key: 'p1', meters: 5000, label: 'P1 · 5 km Immediate Core', color: '#ef4444' },
  ];

  for (const s of specs) {
    if (!activeRadius[s.key]) continue;
    const ring = createGeodesicCircleRing(lat, lng, s.meters, 64);
    features.push({
      type: 'Feature',
      properties: { key: s.key, label: s.label, color: s.color },
      geometry: { type: 'Polygon', coordinates: [ring] },
    });
  }

  return { type: 'FeatureCollection', features };
}

function buildProbeCenterCollection(lat: number | null, lng: number | null): GeoJSON.FeatureCollection {
  if (lat === null || lng === null) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Point',
          coordinates: [lng, lat],
        },
      },
    ],
  };
}

function buildUserLocationCollection(
  userLocation: UserLocation | null | undefined,
  viewMode: ViewMode
): GeoJSON.FeatureCollection {
  if (!userLocation) {
    return { type: 'FeatureCollection', features: [] };
  }
  const lat = viewMode === '2D' ? clampMercatorLat(userLocation.lat).lat : userLocation.lat;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Point',
          coordinates: [userLocation.lng, lat],
        },
      },
    ],
  };
}

function buildRulerLineCollection(
  pointA: RulerPoint | null,
  targetB: { lat: number; lng: number } | null,
  viewMode: ViewMode
): GeoJSON.FeatureCollection {
  if (!pointA || !targetB) {
    return { type: 'FeatureCollection', features: [] };
  }
  const aLat = viewMode === '2D' ? clampMercatorLat(pointA.lat).lat : pointA.lat;
  const bLat = viewMode === '2D' ? clampMercatorLat(targetB.lat).lat : targetB.lat;
  const segments = createGeodesicLineSegments(aLat, pointA.lng, bLat, targetB.lng, 64);
  if (segments.length === 0) return { type: 'FeatureCollection', features: [] };
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'MultiLineString',
          coordinates: segments,
        },
      },
    ],
  };
}

function buildRulerPointsCollection(
  pointA: RulerPoint | null,
  pointB: RulerPoint | null,
  viewMode: ViewMode
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  if (pointA) {
    const aLat = viewMode === '2D' ? clampMercatorLat(pointA.lat).lat : pointA.lat;
    features.push({
      type: 'Feature',
      properties: { tag: 'A' },
      geometry: { type: 'Point', coordinates: [pointA.lng, aLat] },
    });
  }
  if (pointB) {
    const bLat = viewMode === '2D' ? clampMercatorLat(pointB.lat).lat : pointB.lat;
    features.push({
      type: 'Feature',
      properties: { tag: 'B' },
      geometry: { type: 'Point', coordinates: [pointB.lng, bLat] },
    });
  }
  return { type: 'FeatureCollection', features };
}

function hexToRgba(hex: string, alpha = 195): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 239;
  const g = parseInt(clean.slice(2, 4), 16) || 68;
  const b = parseInt(clean.slice(4, 6), 16) || 68;
  return [r, g, b, alpha];
}

export default memo(function RadarMap(props: RadarMapProps) {
  const [webglAvailable] = useState<boolean>(() => isWebGLSupported());
  const [workerFailed, setWorkerFailed] = useState(false);

  if (!webglAvailable || workerFailed) {
    return <LeafletFallbackMap {...props} />;
  }

  return <MapLibreDeckViewport {...props} onWorkerFailure={() => setWorkerFailed(true)} />;
});

interface MapLibreDeckViewportProps extends RadarMapProps {
  onWorkerFailure: () => void;
}

function MapLibreDeckViewport({
  currentCity,
  probeCoords,
  userLocation,
  theme,
  viewMode,
  compactLayout = false,
  activeRadius,
  layers,
  hazards,
  weather,
  calibratedTimeOffsetMs,
  command,
  rulerActive,
  rulerPoints,
  onRulerMapClick,
  onCancelRuler,
  onSelectCity,
  onProbeCoordinate,
  onSelectHazard,
  onVisibleCitiesChange,
  onWorkerFailure,
}: MapLibreDeckViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapLibreOverlay | null>(null);
  const overlayAttachedRef = useRef(false);
  const fallbackSwitchedRef = useRef(false);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const styleLoadedRef = useRef(false);
  const [hoverInfo, setHoverInfo] = useState<{ x: number; y: number; hazard: HazardEvent } | null>(null);
  const [hoveredSettlement, setHoveredSettlement] = useState<HoveredSettlement | null>(null);
  const hoveredSettlementRef = useRef<HoveredSettlement | null>(null);
  const hoveredHazardRef = useRef<HazardEvent | null>(null);
  const isDraggingRef = useRef(false);
  const lastTouchInputRef = useRef(false);
  const lockedTargetRef = useRef<{ lat: number; lng: number } | null>(null);
  const overviewActiveRef = useRef<boolean>(!probeCoords);
  const resizeFitTimerRef = useRef<number | null>(null);
  const lastReanchoredKeyRef = useRef<string | null>(null);
  const activeZoomGoalRef = useRef<number | null>(null);
  const [polarClampedNotice, setPolarClampedNotice] = useState(false);
  const [hoverRulerCoord, setHoverRulerCoord] = useState<{ lat: number; lng: number; x: number; y: number } | null>(null);
  const [rulerMidScreen, setRulerMidScreen] = useState<{ x: number; y: number } | null>(null);

  const applyZoomAroundLock = useCallback((map: maplibregl.Map, locked: boolean) => {
    if (locked) {
      map.scrollZoom.enable({ around: 'center' });
      map.touchZoomRotate.enable({ around: 'center' });
    } else {
      map.scrollZoom.enable();
      map.touchZoomRotate.enable();
      lastReanchoredKeyRef.current = null;
      activeZoomGoalRef.current = null;
    }
  }, []);

  const onProbeRef = useRef(onProbeCoordinate);
  onProbeRef.current = onProbeCoordinate;
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;
  const onSelectHazardRef = useRef(onSelectHazard);
  onSelectHazardRef.current = onSelectHazard;
  const onVisibleCitiesRef = useRef(onVisibleCitiesChange);
  onVisibleCitiesRef.current = onVisibleCitiesChange;
  const onWorkerFailureRef = useRef(onWorkerFailure);
  onWorkerFailureRef.current = onWorkerFailure;
  const onRulerMapClickRef = useRef(onRulerMapClick);
  onRulerMapClickRef.current = onRulerMapClick;
  const onCancelRulerRef = useRef(onCancelRuler);
  onCancelRulerRef.current = onCancelRuler;

  const latestPropsRef = useRef({
    theme,
    viewMode,
    compactLayout,
    probeCoords,
    activeRadius,
    userLocation,
    rulerActive,
    rulerPoints,
  });
  latestPropsRef.current = {
    theme,
    viewMode,
    compactLayout,
    probeCoords,
    activeRadius,
    userLocation,
    rulerActive,
    rulerPoints,
  };

  const filteredHazards = useMemo(() => {
    return hazards.filter((h) => {
      if (h.categoryGroup === 'seismic') return layers.seismic;
      if (h.categoryGroup === 'disasters') return layers.disasters;
      if (h.categoryGroup === 'fires') return layers.fires;
      if (h.categoryGroup === 'security') return layers.security;
      return true;
    });
  }, [hazards, layers]);

  const updateVisibleCities = useCallback((map: maplibregl.Map) => {
    try {
      const bounds = map.getBounds();
      const south = bounds.getSouth();
      const north = bounds.getNorth();
      const west = bounds.getWest();
      const east = bounds.getEast();
      const fullLngSpan = east - west >= 359;

      const visible = ALL_CITIES.filter((city) => {
        const checkLat = clampMercatorLat(city.lat).lat;
        const inLat = checkLat >= south && checkLat <= north;
        if (!inLat) return false;
        if (fullLngSpan) return true;
        let normLng = city.lng;
        while (normLng < west) normLng += 360;
        while (normLng > east) normLng -= 360;
        return normLng >= west && normLng <= east;
      }).map((c) => c.name);

      onVisibleCitiesRef.current(visible);
    } catch {
      onVisibleCitiesRef.current(ALL_CITIES.map((c) => c.name));
    }
  }, []);

  const updateRulerMidpointProject = useCallback((map: maplibregl.Map) => {
    const { rulerPoints: rp, viewMode: vm } = latestPropsRef.current;
    if (!rp.pointA || !rp.pointB) {
      setRulerMidScreen(null);
      return;
    }
    try {
      const segs = createGeodesicLineSegments(rp.pointA.lat, rp.pointA.lng, rp.pointB.lat, rp.pointB.lng, 16);
      const flat = segs.flat();
      const midCoord = flat[Math.floor(flat.length / 2)] ?? [rp.pointB.lng, rp.pointB.lat];
      const safeLat = vm === '2D' ? clampMercatorLat(midCoord[1]).lat : midCoord[1];
      const pt = map.project([midCoord[0], safeLat]);
      setRulerMidScreen({ x: pt.x, y: pt.y });
    } catch {
      setRulerMidScreen(null);
    }
  }, []);

  // Initialize MapLibre v6 + Deck.gl MapLibreOverlay
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialLayout = getWorldOverviewLayout(
      container.clientWidth,
      container.clientHeight,
      latestPropsRef.current.viewMode,
      latestPropsRef.current.compactLayout
    );

    const map = new maplibregl.Map({
      container,
      style: OPENFREEMAP_LIGHT_STYLE,
      center: initialLayout.center,
      zoom: initialLayout.zoom,
      minZoom: 0.1,
      maxZoom: 18,
      attributionControl: false,
    });
    map.scrollZoom.setWheelZoomRate(1 / 650);
    map.scrollZoom.setZoomRate(1 / 120);

    map.addControl(
      new maplibregl.AttributionControl({
        compact: window.innerWidth < 1280,
        customAttribution: [
          '© <a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a>',
          '© <a href="https://openmaptiles.org" target="_blank" rel="noopener noreferrer">OpenMapTiles</a>',
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
        ],
      }),
      'bottom-left'
    );

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      'bottom-right'
    );

    const resolveDeckCursor = ({ isDragging }: { isDragging?: boolean } = {}): string => {
      const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
      if (ra && (!rp.pointA || !rp.pointB)) {
        return 'crosshair';
      }
      if (isDragging || isDraggingRef.current) {
        return 'grabbing';
      }
      if (hoveredSettlementRef.current || hoveredHazardRef.current) {
        return 'default';
      }
      return 'grab';
    };

    const syncCanvasCursors = () => {
      const nextCursor = resolveDeckCursor({ isDragging: isDraggingRef.current });
      const canvas = map.getCanvas();
      if (canvas && canvas.style.cursor !== nextCursor) {
        canvas.style.cursor = nextCursor;
      }
      const canvasContainer = map.getCanvasContainer();
      if (canvasContainer && canvasContainer.style.cursor !== nextCursor) {
        canvasContainer.style.cursor = nextCursor;
      }
      const deckCanvas = container.querySelector<HTMLCanvasElement>('#deckgl-overlay');
      if (deckCanvas && deckCanvas.style.cursor !== nextCursor) {
        deckCanvas.style.cursor = nextCursor;
      }
    };

    const overlay = new MapLibreOverlay({
      interleaved: false,
      layers: [],
      getCursor: resolveDeckCursor,
      onError: () => {
        // Non-fatal Deck.gl layer/projection transition errors are suppressed from console noise
      },
    });

    const ensureSourcesAndProjection = () => {
      styleLoadedRef.current = true;
      const {
        viewMode: vm,
        probeCoords: pc,
        activeRadius: ar,
        userLocation: ul,
        rulerPoints: rp,
      } = latestPropsRef.current;
      const safeLat = pc ? (vm === '2D' ? clampMercatorLat(pc.lat).lat : pc.lat) : null;
      const safeLng = pc ? pc.lng : null;

      const targetProj = vm === '3D' ? 'globe' : 'mercator';
      const currentProj = map.getProjection()?.type ?? 'mercator';
      if (currentProj !== targetProj) {
        map.setProjection({ type: targetProj });
      }

      if (!map.getSource('radar-radii')) {
        map.addSource('radar-radii', {
          type: 'geojson',
          data: buildRadiiFeatureCollection(safeLat, safeLng, ar),
        });

        map.addLayer({
          id: 'radar-radii-fill',
          type: 'fill',
          source: 'radar-radii',
          paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': ['match', ['get', 'key'], 'p1', 0.12, 'p2', 0.06, 0.03],
          },
        });

        map.addLayer({
          id: 'radar-radii-outline',
          type: 'line',
          source: 'radar-radii',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['match', ['get', 'key'], 'p1', 2.0, 'p2', 1.6, 1.3],
            'line-dasharray': [3, 2],
            'line-opacity': 0.9,
          },
        });
      }

      if (!map.getSource('radar-probe-center')) {
        map.addSource('radar-probe-center', {
          type: 'geojson',
          data: buildProbeCenterCollection(safeLat, safeLng),
        });

        map.addLayer({
          id: 'radar-probe-dot',
          type: 'circle',
          source: 'radar-probe-center',
          paint: {
            'circle-radius': 3.5,
            'circle-color': '#06b6d4',
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 1.25,
          },
        });
      }

      if (!map.getSource('radar-user-location')) {
        map.addSource('radar-user-location', {
          type: 'geojson',
          data: buildUserLocationCollection(ul, vm),
        });

        map.addLayer({
          id: 'radar-user-location-halo',
          type: 'circle',
          source: 'radar-user-location',
          paint: {
            'circle-radius': 14,
            'circle-color': '#10b981',
            'circle-opacity': 0.28,
            'circle-stroke-color': '#34d399',
            'circle-stroke-width': 1,
          },
        });

        map.addLayer({
          id: 'radar-user-location-dot',
          type: 'circle',
          source: 'radar-user-location',
          paint: {
            'circle-radius': 6.5,
            'circle-color': '#10b981',
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 2.5,
          },
        });
      }

      if (!map.getSource('radar-ruler-line')) {
        map.addSource('radar-ruler-line', {
          type: 'geojson',
          data: buildRulerLineCollection(rp.pointA, rp.pointB, vm),
        });

        map.addLayer({
          id: 'radar-ruler-casing',
          type: 'line',
          source: 'radar-ruler-line',
          paint: {
            'line-color': 'rgba(15, 23, 42, 0.78)',
            'line-width': 4.5,
          },
        });

        map.addLayer({
          id: 'radar-ruler-stroke',
          type: 'line',
          source: 'radar-ruler-line',
          paint: {
            'line-color': '#f59e0b',
            'line-width': 2.5,
            'line-dasharray': [2, 1.5],
          },
        });
      }

      if (!map.getSource('radar-ruler-points')) {
        map.addSource('radar-ruler-points', {
          type: 'geojson',
          data: buildRulerPointsCollection(rp.pointA, rp.pointB, vm),
        });

        map.addLayer({
          id: 'radar-ruler-endpoints',
          type: 'circle',
          source: 'radar-ruler-points',
          paint: {
            'circle-radius': 6.5,
            'circle-color': '#f59e0b',
            'circle-stroke-color': '#ffffff',
            'circle-stroke-width': 2,
          },
        });
      }
    };

    map.on('style.load', ensureSourcesAndProjection);

    map.on('error', (ev: { error?: unknown }) => {
      const msg = ev?.error instanceof Error ? ev.error.message : String(ev?.error ?? '');
      if (/worker failed to load|failed to fetch worker script/i.test(msg)) {
        onWorkerFailureRef.current();
        return;
      }
      if (!styleLoadedRef.current && !fallbackSwitchedRef.current && ev?.error) {
        fallbackSwitchedRef.current = true;
        try {
          map.setStyle(INLINE_LIGHT_FALLBACK_STYLE);
        } catch {
          // Ignore style switch if map was already disposed
        }
      }
    });

    map.on('load', () => {
      if (!overlayAttachedRef.current) {
        map.addControl(overlay);
        overlayAttachedRef.current = true;
      }
      updateVisibleCities(map);
    });

    map.on('move', () => updateRulerMidpointProject(map));
    map.on('moveend', () => {
      updateVisibleCities(map);
      updateRulerMidpointProject(map);
    });

    map.on('zoomend', () => {
      activeZoomGoalRef.current = null;
      const target = lockedTargetRef.current;
      if (!target || isDraggingRef.current) return;
      const vm = latestPropsRef.current.viewMode;
      const safeLat = vm === '2D' ? clampMercatorLat(target.lat).lat : target.lat;
      const zoom = map.getZoom();
      const center = map.getCenter();
      const targetPt = map.project([target.lng, safeLat]);
      const centerPt = map.project([center.lng, center.lat]);
      const dx = Math.abs(targetPt.x - centerPt.x);
      const dy = Math.abs(targetPt.y - centerPt.y);

      let canCenterLat = vm === '3D' || zoom >= 2.3;
      if (canCenterLat && vm === '2D') {
        const bounds = map.getBounds();
        if (bounds.getNorth() >= 82 || bounds.getSouth() <= -82) {
          canCenterLat = false;
        }
      }

      const needsLng = dx > 8;
      const needsLat = canCenterLat && dy > 8;
      const zoomKey = `${target.lng.toFixed(4)}:${safeLat.toFixed(4)}:${zoom.toFixed(2)}`;
      if ((needsLng || needsLat) && lastReanchoredKeyRef.current !== zoomKey) {
        lastReanchoredKeyRef.current = zoomKey;
        const distPx = Math.hypot(needsLng ? dx : 0, needsLat ? dy : 0);
        const duration = Math.min(950, Math.max(600, Math.round(distPx * 1.8)));
        map.easeTo({
          center: [needsLng ? target.lng : center.lng, needsLat ? safeLat : center.lat],
          duration,
          easing: smoothEaseInOut,
          essential: true,
        });
      }
    });

    const handleCornerZoomClick = (ev: MouseEvent) => {
      const btn = (ev.target as HTMLElement | null)?.closest(
        '.maplibregl-ctrl-zoom-in, .maplibregl-ctrl-zoom-out'
      );
      if (!btn) return;
      overviewActiveRef.current = false;
      const target = lockedTargetRef.current;
      if (!target) return;
      ev.preventDefault();
      ev.stopPropagation();
      const delta = btn.classList.contains('maplibregl-ctrl-zoom-in') ? 1 : -1;
      const vm = latestPropsRef.current.viewMode;
      const safeLat = vm === '2D' ? clampMercatorLat(target.lat).lat : target.lat;
      const baseZoom = activeZoomGoalRef.current ?? map.getZoom();
      const nextZoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), baseZoom + delta));
      activeZoomGoalRef.current = nextZoom;
      lastReanchoredKeyRef.current = `${target.lng.toFixed(4)}:${safeLat.toFixed(4)}:${nextZoom.toFixed(2)}`;
      map.easeTo({
        center: [target.lng, safeLat],
        zoom: nextZoom,
        duration: 620,
        easing: smoothEaseInOut,
        essential: true,
      });
    };
    container.addEventListener('click', handleCornerZoomClick, true);

    const handleLockedWheelWhileOffCenter = (ev: WheelEvent) => {
      if (Math.abs(ev.deltaY) >= 1) {
        overviewActiveRef.current = false;
      }
      const target = lockedTargetRef.current;
      if (!target || isDraggingRef.current) return;
      if (Math.abs(ev.deltaY) < 1) return;
      const vm = latestPropsRef.current.viewMode;
      const safeLat = vm === '2D' ? clampMercatorLat(target.lat).lat : target.lat;
      const center = map.getCenter();
      const targetPt = map.project([target.lng, safeLat]);
      const centerPt = map.project([center.lng, center.lat]);
      const distPx = Math.hypot(targetPt.x - centerPt.x, targetPt.y - centerPt.y);
      if (distPx <= 12) return;
      ev.preventDefault();
      ev.stopPropagation();
      const stepDelta = Math.sign(-ev.deltaY) * Math.min(0.8, Math.max(0.25, Math.abs(ev.deltaY) / 220));
      const baseZoom = activeZoomGoalRef.current ?? map.getZoom();
      const nextZoom = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), baseZoom + stepDelta));
      activeZoomGoalRef.current = nextZoom;
      lastReanchoredKeyRef.current = `${target.lng.toFixed(4)}:${safeLat.toFixed(4)}:${nextZoom.toFixed(2)}`;
      map.easeTo({
        center: [target.lng, safeLat],
        zoom: nextZoom,
        duration: 580,
        easing: smoothEaseInOut,
        essential: true,
      });
    };
    container.addEventListener('wheel', handleLockedWheelWhileOffCenter, { capture: true, passive: false });

    const handleTouchOrPointerMark = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') {
        lastTouchInputRef.current = true;
        hoveredSettlementRef.current = null;
        hoveredHazardRef.current = null;
        setHoveredSettlement(null);
        setHoverInfo(null);
        setHoverRulerCoord(null);
      } else if (canUseHoverPreview(latestPropsRef.current.compactLayout)) {
        lastTouchInputRef.current = false;
      }
    };
    container.addEventListener('pointerdown', handleTouchOrPointerMark, true);
    container.addEventListener('pointermove', handleTouchOrPointerMark, true);

    const handleContainerTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length >= 2) {
        overviewActiveRef.current = false;
      }
    };
    container.addEventListener('touchstart', handleContainerTouchStart, { passive: true });

    map.on('dblclick', (ev) => {
      overviewActiveRef.current = false;
      const target = lockedTargetRef.current;
      if (!target) return;
      const { rulerActive: ra, rulerPoints: rp, viewMode: vm } = latestPropsRef.current;
      if (ra || (rp.pointA && rp.pointB)) return;
      ev.preventDefault();
      const safeLat = vm === '2D' ? clampMercatorLat(target.lat).lat : target.lat;
      const baseZoom = activeZoomGoalRef.current ?? map.getZoom();
      const nextZoom = Math.min(map.getMaxZoom(), baseZoom + 1);
      activeZoomGoalRef.current = nextZoom;
      lastReanchoredKeyRef.current = `${target.lng.toFixed(4)}:${safeLat.toFixed(4)}:${nextZoom.toFixed(2)}`;
      map.easeTo({
        center: [target.lng, safeLat],
        zoom: nextZoom,
        duration: 620,
        easing: smoothEaseInOut,
        essential: true,
      });
    });

    map.on('dragstart', () => {
      isDraggingRef.current = true;
      overviewActiveRef.current = false;
      activeZoomGoalRef.current = null;
      if (lockedTargetRef.current) {
        lockedTargetRef.current = null;
        applyZoomAroundLock(map, false);
      }
      hoveredSettlementRef.current = null;
      setHoveredSettlement(null);
      syncCanvasCursors();
    });

    map.on('dragend', () => {
      isDraggingRef.current = false;
      syncCanvasCursors();
    });

    map.on('mouseout', () => {
      hoveredSettlementRef.current = null;
      setHoveredSettlement(null);
      syncCanvasCursors();
    });

    map.on('mousemove', (e: maplibregl.MapMouseEvent) => {
      if (lastTouchInputRef.current || !canUseHoverPreview(latestPropsRef.current.compactLayout)) {
        if (hoveredSettlementRef.current) {
          hoveredSettlementRef.current = null;
          setHoveredSettlement(null);
        }
        return;
      }
      const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
      if (ra && rp.pointA && !rp.pointB) {
        setHoverRulerCoord({ lat: e.lngLat.lat, lng: e.lngLat.lng, x: e.point.x, y: e.point.y });
      }
      if (!isDraggingRef.current && styleLoadedRef.current) {
        const hit = queryRenderedSettlement(map, e.point);
        hoveredSettlementRef.current = hit;
        setHoveredSettlement((prev) => (!prev && !hit ? null : hit));
      }
      syncCanvasCursors();
    });

    map.on('contextmenu', (e: maplibregl.MapMouseEvent) => {
      const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
      if (ra || rp.pointA || rp.pointB) {
        e.preventDefault();
        setHoverRulerCoord(null);
        onCancelRulerRef.current();
      }
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      const { rulerActive: ra, rulerPoints: rp, viewMode: vm } = latestPropsRef.current;
      const mouseBtn = (e.originalEvent as MouseEvent | undefined)?.button;
      const isLeftOrTap = mouseBtn === undefined || mouseBtn === 0;
      const hitPlace = styleLoadedRef.current ? queryRenderedSettlement(map, e.point) : null;

      if (ra || (rp.pointA && rp.pointB)) {
        if (!isLeftOrTap) return;
        setHoverRulerCoord(null);
        onRulerMapClickRef.current(
          hitPlace ? hitPlace.lat : e.lngLat.lat,
          hitPlace ? hitPlace.lng : e.lngLat.lng,
          hitPlace?.name
        );
        return;
      }

      if (overlayAttachedRef.current) {
        try {
          const picked = overlay.pickObject({ x: e.point.x, y: e.point.y, radius: 10 });
          if (picked?.object) return;
        } catch {
          // Ignore pick if deck layer isn't initialized yet
        }
      }

      if (hitPlace) {
        onProbeRef.current(hitPlace.lat, hitPlace.lng, hitPlace.name);
        const safeLat = vm === '2D' ? clampMercatorLat(hitPlace.lat).lat : hitPlace.lat;
        const minSettlementZoom =
          vm === '3D'
            ? 4.2
            : hitPlace.placeClass === 'village' || hitPlace.placeClass === 'hamlet'
              ? 10.5
              : hitPlace.placeClass === 'town'
                ? 9.5
                : 8.5;
        const nextZoom = Math.min(map.getMaxZoom(), Math.max(map.getZoom(), minSettlementZoom));
        overviewActiveRef.current = false;
        lockedTargetRef.current = { lat: hitPlace.lat, lng: hitPlace.lng };
        lastReanchoredKeyRef.current = null;
        applyZoomAroundLock(map, true);
        map.stop();
        map.easeTo({
          center: [hitPlace.lng, safeLat],
          zoom: nextZoom,
          duration: 850,
          easing: smoothEaseInOut,
          essential: true,
        });
        return;
      }

      onProbeRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    const scheduleGlobeOverviewRefit = () => {
      if (resizeFitTimerRef.current !== null) {
        window.clearTimeout(resizeFitTimerRef.current);
      }
      resizeFitTimerRef.current = window.setTimeout(() => {
        resizeFitTimerRef.current = null;
        const { viewMode: vm, compactLayout: cl } = latestPropsRef.current;
        if (vm !== '3D' || !overviewActiveRef.current || isDraggingRef.current) return;
        const fit = getWorldOverviewLayout(
          container.clientWidth,
          container.clientHeight,
          '3D',
          cl,
          map.getVerticalFieldOfView()
        );
        if (Math.abs(map.getZoom() - fit.zoom) <= 0.03) return;
        const reduceMotion =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        map.easeTo({
          center: fit.center,
          zoom: fit.zoom,
          duration: reduceMotion ? 0 : 520,
          easing: smoothEaseInOut,
          essential: true,
        });
      }, 140);
    };

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
      scheduleGlobeOverviewRefit();
    });
    resizeObserver.observe(container);
    window.addEventListener('orientationchange', scheduleGlobeOverviewRefit);

    mapRef.current = map;
    overlayRef.current = overlay;

    return () => {
      if (resizeFitTimerRef.current !== null) {
        window.clearTimeout(resizeFitTimerRef.current);
        resizeFitTimerRef.current = null;
      }
      window.removeEventListener('orientationchange', scheduleGlobeOverviewRefit);
      container.removeEventListener('click', handleCornerZoomClick, true);
      container.removeEventListener('wheel', handleLockedWheelWhileOffCenter, true);
      container.removeEventListener('pointerdown', handleTouchOrPointerMark, true);
      container.removeEventListener('pointermove', handleTouchOrPointerMark, true);
      container.removeEventListener('touchstart', handleContainerTouchStart);
      resizeObserver.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      if (overlayAttachedRef.current) {
        try {
          map.removeControl(overlay);
        } catch {
          // Ignore cleanup errors
        }
        overlayAttachedRef.current = false;
      }
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
      styleLoadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Theme switch is handled instantaneously via CSS .map-dim-dark filter without reloading tiles or canceling animations

  // Sync 2D Mercator vs 3D Globe projection ONLY when viewMode changes (never cancel Locate Me flyTo!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    const pc = latestPropsRef.current.probeCoords;
    const locked = lockedTargetRef.current;
    map.setProjection({ type: viewMode === '3D' ? 'globe' : 'mercator' });

    if (viewMode === '3D') {
      setPolarClampedNotice(false);
      if (pc && map.getZoom() > 5.5) {
        overviewActiveRef.current = false;
        map.easeTo({
          center: [pc.lng, pc.lat],
          zoom: 2.5,
          duration: 800,
          easing: smoothEaseInOut,
          essential: true,
        });
      } else if (locked) {
        overviewActiveRef.current = false;
        map.easeTo({
          center: [locked.lng, locked.lat],
          duration: 650,
          easing: smoothEaseInOut,
          essential: true,
        });
      } else if (overviewActiveRef.current || !pc) {
        overviewActiveRef.current = true;
        const container = containerRef.current;
        const fit = getWorldOverviewLayout(
          container?.clientWidth ?? 1280,
          container?.clientHeight ?? 720,
          '3D',
          latestPropsRef.current.compactLayout,
          map.getVerticalFieldOfView()
        );
        map.easeTo({
          center: fit.center,
          zoom: fit.zoom,
          pitch: 0,
          bearing: 0,
          duration: 750,
          easing: smoothEaseInOut,
          essential: true,
        });
      }
    } else if (pc) {
      const clamped = clampMercatorLat(pc.lat);
      setPolarClampedNotice(clamped.clamped);
      if (clamped.clamped || locked) {
        overviewActiveRef.current = false;
        const target = locked ?? pc;
        const safeTargetLat = clampMercatorLat(target.lat).lat;
        map.easeTo({
          center: [target.lng, safeTargetLat],
          duration: 650,
          easing: smoothEaseInOut,
          essential: true,
        });
      }
    } else {
      setPolarClampedNotice(false);
      if (overviewActiveRef.current) {
        const container = containerRef.current;
        const fit = getWorldOverviewLayout(
          container?.clientWidth ?? 1280,
          container?.clientHeight ?? 720,
          '2D',
          latestPropsRef.current.compactLayout
        );
        map.easeTo({
          center: fit.center,
          zoom: fit.zoom,
          pitch: 0,
          bearing: 0,
          duration: 700,
          easing: smoothEaseInOut,
          essential: true,
        });
      }
    }
    map.triggerRepaint();
  }, [viewMode]);

  useEffect(() => {
    if (probeCoords !== null) return;
    lockedTargetRef.current = null;
    if (mapRef.current) {
      applyZoomAroundLock(mapRef.current, false);
    }
  }, [probeCoords, applyZoomAroundLock]);

  useEffect(() => {
    if (!canUseHoverPreview(compactLayout)) {
      hoveredSettlementRef.current = null;
      hoveredHazardRef.current = null;
      setHoveredSettlement(null);
      setHoverInfo(null);
      setHoverRulerCoord(null);
    }
  }, [compactLayout]);

  // Update GeoJSON Concentric Rings & Active Probe Pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoadedRef.current) return;
    const targetLat = probeCoords
      ? viewMode === '2D'
        ? clampMercatorLat(probeCoords.lat).lat
        : probeCoords.lat
      : null;
    const targetLng = probeCoords ? probeCoords.lng : null;

    const src = map.getSource('radar-radii') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(buildRadiiFeatureCollection(targetLat, targetLng, activeRadius));
    }

    const probeSrc = map.getSource('radar-probe-center') as maplibregl.GeoJSONSource | undefined;
    if (probeSrc) {
      probeSrc.setData(buildProbeCenterCollection(targetLat, targetLng));
    }
  }, [probeCoords, activeRadius, viewMode]);

  // Update User Geolocation Marker (GeoJSON Halo + High-Contrast Pulsing HTML Beacon)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (styleLoadedRef.current) {
      const src = map.getSource('radar-user-location') as maplibregl.GeoJSONSource | undefined;
      if (src) {
        src.setData(buildUserLocationCollection(userLocation, viewMode));
      }
    }

    userMarkerRef.current?.remove();
    userMarkerRef.current = null;

    if (!userLocation) return;

    const safeLat = viewMode === '2D' ? clampMercatorLat(userLocation.lat).lat : userLocation.lat;

    const wrapper = document.createElement('div');
    wrapper.className = 'relative flex items-center justify-center pointer-events-auto cursor-pointer';
    wrapper.style.zIndex = '10';
    wrapper.setAttribute('aria-label', 'Your detected location');
    wrapper.title = userLocation.accuracyM
      ? `Your Location (±${userLocation.accuracyM >= 1000 ? `${Math.round(userLocation.accuracyM / 1000)} km` : `${userLocation.accuracyM} m`})`
      : 'Your Location';

    const ring = document.createElement('span');
    ring.className =
      'absolute w-9 h-9 rounded-full bg-emerald-400/35 border border-emerald-400/80 motion-safe:animate-ping pointer-events-none';
    wrapper.appendChild(ring);

    const halo = document.createElement('span');
    halo.className =
      'absolute w-7 h-7 rounded-full bg-emerald-500/30 border border-emerald-300/80 pointer-events-none';
    wrapper.appendChild(halo);

    const dot = document.createElement('span');
    dot.className =
      'relative w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-[0_0_12px_rgba(16,185,129,0.95)]';
    wrapper.appendChild(dot);

    const tag = document.createElement('span');
    tag.className =
      'absolute -top-6 px-1.5 py-0.5 rounded bg-emerald-950/95 border border-emerald-400 text-[9px] font-mono-tabular font-bold text-emerald-200 shadow-md whitespace-nowrap pointer-events-none';
    tag.textContent = 'YOU';
    wrapper.appendChild(tag);

    wrapper.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
      if (ra || (rp.pointA && rp.pointB)) {
        setHoverRulerCoord(null);
        onRulerMapClickRef.current(userLocation.lat, userLocation.lng, 'My Location');
        return;
      }
      overviewActiveRef.current = false;
      lockedTargetRef.current = { lat: userLocation.lat, lng: userLocation.lng };
      lastReanchoredKeyRef.current = null;
      applyZoomAroundLock(map, true);
      map.flyTo({
        center: [userLocation.lng, safeLat],
        zoom: viewMode === '3D' ? 5.8 : 13,
        duration: 1100,
        curve: 1.15,
        easing: smoothEaseInOut,
        essential: true,
      });
    });

    const marker = new maplibregl.Marker({ element: wrapper, anchor: 'center' })
      .setLngLat([userLocation.lng, safeLat])
      .addTo(map);
    userMarkerRef.current = marker;
  }, [userLocation, viewMode]);

  // Update Ruler GeoJSON Source & Midpoint Screen Projection
  useEffect(() => {
    if (!rulerActive && !rulerPoints.pointA && !rulerPoints.pointB) {
      setHoverRulerCoord(null);
    }
    const map = mapRef.current;
    if (!map) return;

    const targetB = rulerPoints.pointB ?? (rulerActive && rulerPoints.pointA ? hoverRulerCoord : null);
    if (styleLoadedRef.current) {
      const lineSrc = map.getSource('radar-ruler-line') as maplibregl.GeoJSONSource | undefined;
      if (lineSrc) {
        lineSrc.setData(buildRulerLineCollection(rulerPoints.pointA, targetB, viewMode));
      }
      const ptsSrc = map.getSource('radar-ruler-points') as maplibregl.GeoJSONSource | undefined;
      if (ptsSrc) {
        ptsSrc.setData(buildRulerPointsCollection(rulerPoints.pointA, rulerPoints.pointB, viewMode));
      }
    }
    updateRulerMidpointProject(map);
  }, [rulerActive, rulerPoints, hoverRulerCoord, viewMode, updateRulerMidpointProject]);

  // Update Map Cursor during Ruler Mode & Settlement Hover
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextCursor =
      rulerActive && (!rulerPoints.pointA || !rulerPoints.pointB)
        ? 'crosshair'
        : isDraggingRef.current
          ? 'grabbing'
          : hoveredSettlementRef.current || hoveredHazardRef.current
            ? 'default'
            : 'grab';
    const canvas = map.getCanvas();
    if (canvas) canvas.style.cursor = nextCursor;
    const canvasContainer = map.getCanvasContainer();
    if (canvasContainer) canvasContainer.style.cursor = nextCursor;
    const deckCanvas = containerRef.current?.querySelector<HTMLCanvasElement>('#deckgl-overlay');
    if (deckCanvas) deckCanvas.style.cursor = nextCursor;
  }, [rulerActive, rulerPoints.pointA, rulerPoints.pointB, hoveredSettlement, hoverInfo]);

  // Handle imperative map commands ONLY when command changes (with essential: true so zoom always completes!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !command) return;
    const { viewMode: vm, probeCoords: pc } = latestPropsRef.current;

    if (command.type === 'focus') {
      overviewActiveRef.current = false;
      const rawLat = command.lat ?? pc?.lat ?? 18;
      const rawLng = command.lng ?? pc?.lng ?? 10;
      const clamped = vm === '2D' ? clampMercatorLat(rawLat) : { lat: rawLat, clamped: false };
      setPolarClampedNotice(clamped.clamped);
      const defaultFocusZoom = vm === '3D' ? 3.2 : 7.5;
      const targetZoom = Math.min(
        map.getMaxZoom(),
        command.zoom ?? Math.max(map.getZoom(), defaultFocusZoom)
      );
      lockedTargetRef.current = { lat: rawLat, lng: rawLng };
      lastReanchoredKeyRef.current = null;
      activeZoomGoalRef.current = null;
      applyZoomAroundLock(map, true);
      map.stop();
      if (command.zoom === undefined) {
        map.easeTo({
          center: [rawLng, clamped.lat],
          zoom: targetZoom,
          duration: 900,
          easing: smoothEaseInOut,
          essential: true,
        });
      } else {
        map.flyTo({
          center: [rawLng, clamped.lat],
          zoom: targetZoom,
          duration: 1200,
          curve: 1.15,
          easing: smoothEaseInOut,
          essential: true,
        });
      }
    } else if (command.type === 'seeAll') {
      setPolarClampedNotice(false);
      overviewActiveRef.current = true;
      lockedTargetRef.current = null;
      applyZoomAroundLock(map, false);
      const overviewLayout = getWorldOverviewLayout(
        containerRef.current?.clientWidth ?? 1280,
        containerRef.current?.clientHeight ?? 720,
        vm,
        latestPropsRef.current.compactLayout,
        map.getVerticalFieldOfView()
      );
      map.stop();
      map.flyTo({
        center: overviewLayout.center,
        zoom: overviewLayout.zoom,
        pitch: 0,
        bearing: 0,
        duration: 1050,
        curve: 1.15,
        easing: smoothEaseInOut,
        essential: true,
      });
    } else if (command.type === 'zoomIn' || command.type === 'zoomOut') {
      overviewActiveRef.current = false;
      const delta = command.type === 'zoomIn' ? 1 : -1;
      const locked = lockedTargetRef.current;
      if (locked) {
        const safeLat = vm === '2D' ? clampMercatorLat(locked.lat).lat : locked.lat;
        const baseZoom = activeZoomGoalRef.current ?? map.getZoom();
        const nextZoom = Math.min(
          map.getMaxZoom(),
          Math.max(map.getMinZoom(), baseZoom + delta)
        );
        activeZoomGoalRef.current = nextZoom;
        lastReanchoredKeyRef.current = `${locked.lng.toFixed(4)}:${safeLat.toFixed(4)}:${nextZoom.toFixed(2)}`;
        map.easeTo({
          center: [locked.lng, safeLat],
          zoom: nextZoom,
          duration: 620,
          easing: smoothEaseInOut,
          essential: true,
        });
      } else if (delta > 0) {
        map.zoomIn({ duration: 520, easing: smoothEaseInOut, essential: true });
      } else {
        map.zoomOut({ duration: 520, easing: smoothEaseInOut, essential: true });
      }
    }
  }, [command, applyZoomAroundLock]);

  // Render City Hub Markers (smaller compact hazard badge so city areas stay readable)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const city of ALL_CITIES) {
      const renderLat = viewMode === '2D' ? clampMercatorLat(city.lat).lat : city.lat;
      const nearby = findHazardsNear(city.lat, city.lng, filteredHazards, 160);
      const primaryHazard = nearby[0] ?? null;
      const isSelected = currentCity !== null && city.name === currentCity.name;
      const timeInfo = getCityLocalTime(city, calibratedTimeOffsetMs);

      const el = document.createElement('button');
      el.type = 'button';
      el.className =
        'focus-visible:outline-2 focus-visible:outline-cyan-400 rounded-full border-0 p-0 bg-transparent cursor-default';
      el.setAttribute(
        'aria-label',
        `${city.name}, ${city.country}. Local time ${timeInfo.shortTime}.${
          primaryHazard ? ` Active alert: ${primaryHazard.title}` : ''
        }`
      );
      if (canUseHoverPreview(compactLayout)) {
        el.title = `${city.flag} ${city.name} · ${timeInfo.shortTime}${
          primaryHazard ? ` · ${primaryHazard.source}: ${primaryHazard.title}` : ''
        }`;
      }

      if (primaryHazard) {
        const bubble = document.createElement('span');
        bubble.className =
          'flex items-center justify-center w-3 h-3 rounded-full border border-white/90 text-[7px] leading-none shadow-sm transition-transform [@media(hover:hover)]:hover:scale-110 motion-safe-pulse';
        bubble.style.backgroundColor = primaryHazard.color;
        bubble.style.boxShadow = `0 0 4px ${primaryHazard.color}`;
        bubble.textContent = primaryHazard.icon;
        el.appendChild(bubble);
      } else {
        const dot = document.createElement('span');
        dot.className = `block rounded-full border border-white transition-transform [@media(hover:hover)]:hover:scale-125 ${
          isSelected ? 'w-2 h-2 ring-1.5 ring-cyan-400' : 'w-1.5 h-1.5'
        }`;
        dot.style.backgroundColor = isSelected ? '#06b6d4' : '#3b82f6';
        dot.style.boxShadow = isSelected
          ? '0 0 6px rgba(6,182,212,0.85)'
          : '0 0 3px rgba(59,130,246,0.6)';
        el.appendChild(dot);
      }

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
        if (ra || (rp.pointA && rp.pointB)) {
          setHoverRulerCoord(null);
          onRulerMapClickRef.current(city.lat, city.lng, city.name);
          return;
        }
        onSelectCityRef.current(city);
        if (primaryHazard) {
          onSelectHazardRef.current(primaryHazard);
        }
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([city.lng, renderLat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [filteredHazards, currentCity, calibratedTimeOffsetMs, viewMode, compactLayout]);

  // Deck.gl Smaller Compact Hazard Markers + Live Wind Vectors
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const buildDeckLayers = (windSegments: WindSegment[]) => {
      const hazardLayer = new ScatterplotLayer<HazardEvent>({
        id: 'geovigil-hazards',
        data: filteredHazards,
        getPosition: (d) => [d.lng, viewMode === '2D' ? clampMercatorLat(d.lat).lat : d.lat],
        getFillColor: (d) => hexToRgba(d.color, 195),
        getLineColor: theme === 'light' ? [15, 23, 42, 220] : [255, 255, 255, 215],
        getRadius: (d) => {
          if (d.categoryGroup === 'seismic' && d.magnitude) {
            return Math.max(2200, d.magnitude * 900);
          }
          return d.alertLevel === 'red' ? 5000 : 3400;
        },
        radiusUnits: 'meters',
        radiusMinPixels: 2,
        radiusMaxPixels: 5.5,
        lineWidthMinPixels: 0.75,
        stroked: true,
        filled: true,
        pickable: true,
        onHover: (info) => {
          if (lastTouchInputRef.current || !canUseHoverPreview(latestPropsRef.current.compactLayout)) {
            hoveredHazardRef.current = null;
            setHoverInfo(null);
            return;
          }
          hoveredHazardRef.current = info.object ?? null;
          if (info.object) {
            setHoverInfo({ x: info.x, y: info.y, hazard: info.object });
          } else {
            setHoverInfo(null);
          }
        },
        onClick: (info) => {
          if (!info.object) return false;
          const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
          if (ra || (rp.pointA && rp.pointB)) {
            setHoverRulerCoord(null);
            onRulerMapClickRef.current(info.object.lat, info.object.lng, info.object.title);
            return true;
          }
          onSelectHazardRef.current(info.object);
          return true;
        },
      });

      if (!layers.windArrows || windSegments.length === 0) {
        return [hazardLayer];
      }

      const windLineLayer = new LineLayer<WindSegment>({
        id: 'geovigil-wind-vectors',
        data: windSegments,
        getSourcePosition: (d) => d.source,
        getTargetPosition: (d) => d.target,
        getColor: (d) => d.color,
        getWidth: 2,
        widthUnits: 'pixels',
        pickable: false,
      });

      const windHeadLayer = new ScatterplotLayer<WindSegment>({
        id: 'geovigil-wind-heads',
        data: windSegments,
        getPosition: (d) => d.target,
        getFillColor: (d) => d.headColor,
        getRadius: 2.5,
        radiusUnits: 'pixels',
        pickable: false,
      });

      return [windLineLayer, windHeadLayer, hazardLayer];
    };

    const resolveOverlayCursor = ({ isDragging }: { isDragging?: boolean } = {}): string => {
      const { rulerActive: ra, rulerPoints: rp } = latestPropsRef.current;
      if (ra && (!rp.pointA || !rp.pointB)) return 'crosshair';
      if (isDragging || isDraggingRef.current) return 'grabbing';
      if (hoveredSettlementRef.current || hoveredHazardRef.current) return 'default';
      return 'grab';
    };

    if (!layers.windArrows || prefersReducedMotion) {
      const staticWind = layers.windArrows
        ? computeWindSegments(0, probeCoords?.lat ?? null, probeCoords?.lng ?? null, weather, filteredHazards)
        : [];
      overlay.setProps({ layers: buildDeckLayers(staticWind), getCursor: resolveOverlayCursor });
      return;
    }

    let rafId = 0;
    let lastDraw = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      if (!document.hidden && now - lastDraw >= 33) {
        lastDraw = now;
        const elapsedSec = (now - startMs) / 1000;
        const wind = computeWindSegments(
          elapsedSec,
          probeCoords?.lat ?? null,
          probeCoords?.lng ?? null,
          weather,
          filteredHazards
        );
        overlay.setProps({ layers: buildDeckLayers(wind), getCursor: resolveOverlayCursor });
      }
      rafId = requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(tick);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [filteredHazards, layers.windArrows, probeCoords, weather, viewMode, theme]);

  const liveDistanceKm =
    rulerPoints.pointA && (rulerPoints.pointB || hoverRulerCoord)
      ? haversineKm(
          rulerPoints.pointA.lat,
          rulerPoints.pointA.lng,
          (rulerPoints.pointB ?? hoverRulerCoord)!.lat,
          (rulerPoints.pointB ?? hoverRulerCoord)!.lng
        )
      : null;
  const liveBearing =
    rulerPoints.pointA && (rulerPoints.pointB || hoverRulerCoord)
      ? computeBearingDeg(
          rulerPoints.pointA.lat,
          rulerPoints.pointA.lng,
          (rulerPoints.pointB ?? hoverRulerCoord)!.lat,
          (rulerPoints.pointB ?? hoverRulerCoord)!.lng
        )
      : null;

  return (
    <div className="relative z-0 isolate w-full h-full overflow-hidden">
      <div
        ref={containerRef}
        className={`w-full h-full map-stage-bg ${
          theme === 'light' ? 'bg-[#e2e8f0]' : 'map-dim-dark bg-[#111827]'
        }`}
        role="region"
        aria-label="Interactive global GeoVigil map"
      />

      {/* Live rubber-band tooltip while moving mouse after placing Point A */}
      {canUseHoverPreview(compactLayout) && rulerActive && rulerPoints.pointA && !rulerPoints.pointB && hoverRulerCoord && liveDistanceKm !== null && liveBearing !== null && (
        <div
          className="absolute z-30 pointer-events-none px-2.5 py-1 rounded-md bg-slate-950/95 border border-amber-500/70 text-[11px] font-mono-tabular text-amber-200 shadow-lg whitespace-nowrap"
          style={{
            left: Math.min(hoverRulerCoord.x + 14, (containerRef.current?.clientWidth ?? 400) - 180),
            top: Math.max(12, hoverRulerCoord.y - 34),
          }}
        >
          {liveDistanceKm.toFixed(1)} km · {(liveDistanceKm * 0.621371).toFixed(1)} mi · {Math.round(liveBearing)}° {formatCardinal(liveBearing)}
        </div>
      )}

      {/* Midpoint distance pill once A & B are placed */}
      {rulerPoints.pointA && rulerPoints.pointB && rulerMidScreen && liveDistanceKm !== null && liveBearing !== null && (
        <div
          className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-slate-950/95 border border-amber-400 text-[11px] font-mono-tabular font-bold text-amber-200 shadow-xl whitespace-nowrap"
          style={{
            left: Math.max(85, Math.min(rulerMidScreen.x, (containerRef.current?.clientWidth ?? 400) - 85)),
            top: Math.max(48, Math.min(rulerMidScreen.y, (containerRef.current?.clientHeight ?? 400) - 48)),
          }}
        >
          {liveDistanceKm.toFixed(1)} km · {(liveDistanceKm * 0.621371).toFixed(1)} mi ({Math.round(liveBearing)}° {formatCardinal(liveBearing)})
        </div>
      )}

      {polarClampedNotice && viewMode === '2D' && (
        <div
          role="status"
          className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-slate-900/95 border border-cyan-500/40 text-xs text-cyan-200 shadow-lg pointer-events-none whitespace-nowrap max-w-[92%] truncate"
        >
          Polar latitude clamped to 2D Mercator limit (±84.5°) · Switch to 3D Globe for true South Pole
        </div>
      )}

      {canUseHoverPreview(compactLayout) && hoveredSettlement && !hoverInfo && !(rulerActive && (!rulerPoints.pointA || !rulerPoints.pointB)) && (
        <div
          role="tooltip"
          className="absolute z-30 pointer-events-none px-2.5 py-1 rounded-md bg-slate-950/92 border border-cyan-500/50 shadow-lg text-[11px] text-slate-100 flex items-center gap-1.5 whitespace-nowrap"
          style={{
            left: Math.max(8, Math.min(hoveredSettlement.x + 14, (containerRef.current?.clientWidth ?? 400) - 200)),
            top: Math.max(54, hoveredSettlement.y - 34),
          }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-white">{hoveredSettlement.name}</span>
          <span className="text-[10px] uppercase tracking-wider text-cyan-300/90 font-mono-tabular">
            Click to inspect
          </span>
        </div>
      )}

      {canUseHoverPreview(compactLayout) && hoverInfo && !(rulerActive && (!rulerPoints.pointA || !rulerPoints.pointB)) && (
        <div
          role="tooltip"
          className="absolute z-30 pointer-events-none max-w-xs px-3 py-2 rounded-lg bg-slate-950/95 border border-slate-700 shadow-xl text-xs text-slate-100"
          style={{
            left: Math.max(8, Math.min(hoverInfo.x + 12, (containerRef.current?.clientWidth ?? 400) - 248)),
            top: Math.max(54, hoverInfo.y - 68),
          }}
        >
          <div className="font-semibold text-white truncate">
            <span aria-hidden="true">{hoverInfo.hazard.icon} </span>
            {hoverInfo.hazard.title}
          </div>
          <div className="text-slate-300 mt-0.5 font-mono-tabular">
            {hoverInfo.hazard.source} · {hoverInfo.hazard.severity}
          </div>
          {hoverInfo.hazard.sourceTone === 'osint' && (
            <div className="text-amber-300 mt-0.5 font-semibold">
              Unverified report - approximate location
            </div>
          )}
          <div className="text-cyan-300 mt-0.5">Click marker to inspect full bulletin</div>
        </div>
      )}
    </div>
  );
}

/**
 * Automatic non-WebGL Fallback Viewport with Light/Dark theme, smaller disaster markers,
 * Locate Me zoom, and interactive A-to-B distance ruler.
 */
function LeafletFallbackMap({
  currentCity,
  probeCoords,
  userLocation,
  theme,
  viewMode,
  compactLayout = false,
  activeRadius,
  layers,
  hazards,
  weather,
  calibratedTimeOffsetMs,
  command,
  rulerActive,
  rulerPoints,
  onRulerMapClick,
  onCancelRuler,
  onSelectCity,
  onProbeCoordinate,
  onSelectHazard,
  onVisibleCitiesChange,
}: RadarMapProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const windCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const globeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const circlesRef = useRef<L.Circle[]>([]);
  const markersRef = useRef<L.Marker[]>([]);
  const userMarkerRef = useRef<L.LayerGroup | null>(null);
  const rulerLayerRef = useRef<L.LayerGroup | null>(null);

  const globeRotRef = useRef({ rotX: -0.3, rotY: -2.2, targetX: -0.3, targetY: -2.2, radius: 220 });
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const lockedTargetRef = useRef<{ lat: number; lng: number } | null>(null);
  const overviewActiveRef = useRef<boolean>(!probeCoords);
  const isDraggingRef = useRef(false);

  const applyLeafletZoomLock = useCallback((map: L.Map, locked: boolean) => {
    map.options.scrollWheelZoom = locked ? 'center' : true;
    map.options.touchZoom = locked ? 'center' : true;
    map.options.doubleClickZoom = locked ? 'center' : true;
  }, []);

  const onProbeRef = useRef(onProbeCoordinate);
  onProbeRef.current = onProbeCoordinate;
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;
  const onSelectHazardRef = useRef(onSelectHazard);
  onSelectHazardRef.current = onSelectHazard;
  const onVisibleCitiesRef = useRef(onVisibleCitiesChange);
  onVisibleCitiesRef.current = onVisibleCitiesChange;
  const onRulerMapClickRef = useRef(onRulerMapClick);
  onRulerMapClickRef.current = onRulerMapClick;
  const onCancelRulerRef = useRef(onCancelRuler);
  onCancelRulerRef.current = onCancelRuler;

  const latestRef = useRef({ viewMode, compactLayout, probeCoords, rulerActive, rulerPoints });
  latestRef.current = { viewMode, compactLayout, probeCoords, rulerActive, rulerPoints };

  const filteredHazards = useMemo(() => {
    return hazards.filter((h) => {
      if (h.categoryGroup === 'seismic') return layers.seismic;
      if (h.categoryGroup === 'disasters') return layers.disasters;
      if (h.categoryGroup === 'fires') return layers.fires;
      if (h.categoryGroup === 'security') return layers.security;
      return true;
    });
  }, [hazards, layers]);

  // Initialize Leaflet
  useEffect(() => {
    const el = mapElRef.current;
    if (!el) return;

    const initialLeafletZoom = el.clientWidth < 640 ? 1 : 2;
    const map = L.map(el, {
      center: [15, 10],
      zoom: initialLeafletZoom,
      minZoom: 1,
      maxZoom: 18,
      worldCopyJump: true,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      noWrap: false,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const syncVisible = () => {
      const b = map.getBounds();
      const visible = ALL_CITIES.filter((c) => {
        const sLat = clampMercatorLat(c.lat).lat;
        return sLat >= b.getSouth() && sLat <= b.getNorth() && c.lng >= b.getWest() && c.lng <= b.getEast();
      }).map((c) => c.name);
      onVisibleCitiesRef.current(visible);
    };

    const resizeWindOnly = () => {
      const wc = windCanvasRef.current;
      if (!wc) return;
      wc.width = map.getSize().x;
      wc.height = map.getSize().y;
    };

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      resizeWindOnly();
    });
    ro.observe(el);

    map.on('dragstart', () => {
      isDraggingRef.current = true;
      if (lockedTargetRef.current) {
        lockedTargetRef.current = null;
        applyLeafletZoomLock(map, false);
      }
    });
    map.on('dragend', () => {
      isDraggingRef.current = false;
    });
    map.on('zoomend', () => {
      const target = lockedTargetRef.current;
      if (!target || isDraggingRef.current) return;
      const zoom = map.getZoom();
      if (zoom < 3) return;
      const bounds = map.getBounds();
      const canCenterLat = bounds.getNorth() < 82 && bounds.getSouth() > -82;
      const safeLat = clampMercatorLat(target.lat).lat;
      const c = map.getCenter();
      const centerPt = map.latLngToContainerPoint(c);
      const targetPt = map.latLngToContainerPoint([safeLat, target.lng]);
      const dx = Math.abs(centerPt.x - targetPt.x);
      const dy = Math.abs(centerPt.y - targetPt.y);
      const needsLng = dx > 8;
      const needsLat = canCenterLat && dy > 8;
      if (needsLng || needsLat) {
        map.panTo([needsLat ? safeLat : c.lat, needsLng ? target.lng : c.lng], {
          animate: true,
          duration: 0.65,
          easeLinearity: 0.18,
        });
      }
    });
    map.on('moveend', syncVisible);
    map.on('resize', resizeWindOnly);
    map.on('contextmenu', (e) => {
      const { rulerActive: ra, rulerPoints: rp } = latestRef.current;
      if (ra || rp.pointA || rp.pointB) {
        L.DomEvent.preventDefault(e.originalEvent);
        onCancelRulerRef.current();
      }
    });
    map.on('click', (e) => {
      const { rulerActive: ra, rulerPoints: rp } = latestRef.current;
      const btn = (e.originalEvent as MouseEvent | undefined)?.button;
      if (ra || (rp.pointA && rp.pointB)) {
        if (btn === undefined || btn === 0) {
          onRulerMapClickRef.current(e.latlng.lat, e.latlng.lng);
        }
        return;
      }
      onProbeRef.current(e.latlng.lat, e.latlng.lng);
    });

    resizeWindOnly();
    syncVisible();
    leafletMapRef.current = map;

    return () => {
      ro.disconnect();
      map.remove();
      leafletMapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (probeCoords !== null) return;
    lockedTargetRef.current = null;
    if (leafletMapRef.current) {
      applyLeafletZoomLock(leafletMapRef.current, false);
    }
  }, [probeCoords, applyLeafletZoomLock]);

  // Update radii circles
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    circlesRef.current.forEach((c) => map.removeLayer(c));
    circlesRef.current = [];
    if (!probeCoords) return;
    const safeLat = clampMercatorLat(probeCoords.lat).lat;

    const specs: Array<{ on: boolean; radius: number; color: string; fillOpacity: number }> = [
      { on: activeRadius.p1, radius: 5000, color: '#ef4444', fillOpacity: 0.08 },
      { on: activeRadius.p2, radius: 25000, color: '#f59e0b', fillOpacity: 0.04 },
      { on: activeRadius.p3, radius: 50000, color: '#3b82f6', fillOpacity: 0.02 },
    ];
    for (const s of specs) {
      if (!s.on) continue;
      const circle = L.circle([safeLat, probeCoords.lng], {
        radius: s.radius,
        color: s.color,
        weight: 1.8,
        dashArray: '5,5',
        fillColor: s.color,
        fillOpacity: s.fillOpacity,
      }).addTo(map);
      circlesRef.current.push(circle);
    }
  }, [probeCoords, activeRadius]);

  // Update User Geolocation pin in Leaflet fallback
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (!userLocation) return;
    const safeLat = clampMercatorLat(userLocation.lat).lat;
    const group = L.layerGroup().addTo(map);
    L.circleMarker([safeLat, userLocation.lng], {
      radius: 14,
      color: '#34d399',
      weight: 1,
      fillColor: '#10b981',
      fillOpacity: 0.25,
    }).addTo(group);
    L.circleMarker([safeLat, userLocation.lng], {
      radius: 6.5,
      color: '#ffffff',
      weight: 2.5,
      fillColor: '#10b981',
      fillOpacity: 1,
    })
      .bindTooltip('Your Device Location')
      .addTo(group);
    userMarkerRef.current = group;
  }, [userLocation]);

  // Update Ruler overlay in Leaflet fallback
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    if (rulerLayerRef.current) {
      map.removeLayer(rulerLayerRef.current);
      rulerLayerRef.current = null;
    }
    if (!rulerPoints.pointA && !rulerPoints.pointB) return;

    const group = L.layerGroup().addTo(map);
    if (rulerPoints.pointA) {
      const aLat = clampMercatorLat(rulerPoints.pointA.lat).lat;
      L.circleMarker([aLat, rulerPoints.pointA.lng], {
        radius: 6.5,
        color: '#ffffff',
        weight: 2,
        fillColor: '#f59e0b',
        fillOpacity: 1,
      })
        .bindTooltip('Point A')
        .addTo(group);
    }
    if (rulerPoints.pointA && rulerPoints.pointB) {
      const aLat = clampMercatorLat(rulerPoints.pointA.lat).lat;
      const bLat = clampMercatorLat(rulerPoints.pointB.lat).lat;
      L.circleMarker([bLat, rulerPoints.pointB.lng], {
        radius: 6.5,
        color: '#ffffff',
        weight: 2,
        fillColor: '#f59e0b',
        fillOpacity: 1,
      })
        .bindTooltip('Point B')
        .addTo(group);

      const segs = createGeodesicLineSegments(aLat, rulerPoints.pointA.lng, bLat, rulerPoints.pointB.lng, 48);
      for (const seg of segs) {
        const latLngs = seg.map(([lng, lat]) => [lat, lng] as [number, number]);
        L.polyline(latLngs, { color: '#f59e0b', weight: 3, dashArray: '6,4' }).addTo(group);
      }
    }
    rulerLayerRef.current = group;
  }, [rulerPoints]);

  // Render City + Reduced Hazard Markers
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    for (const city of ALL_CITIES) {
      const safeLat = clampMercatorLat(city.lat).lat;
      const nearby = findHazardsNear(city.lat, city.lng, filteredHazards, 160);
      const hazard = nearby[0] ?? null;
      const tInfo = getCityLocalTime(city, calibratedTimeOffsetMs);

      const icon = L.divIcon({
        className: 'bg-transparent border-0',
        html: hazard
          ? `<div style="cursor:default;width:13px;height:13px;border-radius:50%;background:${hazard.color};border:1px solid #fff;display:flex;align-items:center;justify-content:center;font-size:8px;">${hazard.icon}</div>`
          : `<div style="cursor:default;width:6px;height:6px;border-radius:50%;background:#3b82f6;border:1px solid #fff;"></div>`,
        iconSize: hazard ? [13, 13] : [6, 6],
        iconAnchor: hazard ? [6.5, 6.5] : [3, 3],
      });

      const m = L.marker([safeLat, city.lng], { icon }).addTo(map);
      if (canUseHoverPreview(compactLayout)) {
        m.bindTooltip(`${city.flag} ${city.name} · ${tInfo.shortTime}`);
      }
      m.on('click', () => {
        const { rulerActive: ra, rulerPoints: rp } = latestRef.current;
        if (ra || (rp.pointA && rp.pointB)) {
          onRulerMapClickRef.current(city.lat, city.lng, city.name);
          return;
        }
        onSelectCityRef.current(city);
        if (hazard) onSelectHazardRef.current(hazard);
      });
      markersRef.current.push(m);
    }

    for (const h of filteredHazards) {
      const safeLat = clampMercatorLat(h.lat).lat;
      const icon = L.divIcon({
        className: 'bg-transparent border-0',
        html: `<div style="width:5px;height:5px;border-radius:50%;background:${h.color};border:1px solid #fff;opacity:0.88;"></div>`,
        iconSize: [5, 5],
        iconAnchor: [2.5, 2.5],
      });
      const hm = L.marker([safeLat, h.lng], { icon }).addTo(map);
      if (canUseHoverPreview(compactLayout)) {
        hm.bindTooltip(
          h.sourceTone === 'osint'
            ? `${h.source}: ${h.title} (Unverified report - approximate location)`
            : `${h.source}: ${h.title}`
        );
      }
      hm.on('click', () => {
        const { rulerActive: ra, rulerPoints: rp } = latestRef.current;
        if (ra || (rp.pointA && rp.pointB)) {
          onRulerMapClickRef.current(h.lat, h.lng, h.title);
          return;
        }
        onSelectHazardRef.current(h);
      });
      markersRef.current.push(hm);
    }
  }, [filteredHazards, calibratedTimeOffsetMs, compactLayout]);

  // Handle imperative commands
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map || !command) return;
    const { viewMode: vm, probeCoords: pc } = latestRef.current;
    if (command.type === 'focus') {
      overviewActiveRef.current = false;
      const rawLat = command.lat ?? pc?.lat ?? 18;
      const rawLng = command.lng ?? pc?.lng ?? 10;
      const lat = clampMercatorLat(rawLat).lat;
      lockedTargetRef.current = { lat: rawLat, lng: rawLng };
      applyLeafletZoomLock(map, true);
      map.stop();
      map.flyTo([lat, rawLng], command.zoom ?? 7, { animate: true, duration: 0.95, easeLinearity: 0.18 });
      globeRotRef.current.targetX = -(rawLat * Math.PI) / 180;
      globeRotRef.current.targetY = -(rawLng * Math.PI) / 180;
      if (command.zoom && command.zoom >= 10) {
        globeRotRef.current.radius = Math.min(480, globeRotRef.current.radius + 70);
      }
    } else if (command.type === 'seeAll') {
      overviewActiveRef.current = true;
      lockedTargetRef.current = null;
      applyLeafletZoomLock(map, false);
      const overviewZoom = (mapElRef.current?.clientWidth ?? 1280) < 640 ? 1 : 2;
      map.stop();
      map.flyTo([15, 10], overviewZoom, { animate: true, duration: 1.0, easeLinearity: 0.18 });
      const canvas = globeCanvasRef.current;
      if (canvas?.parentElement) {
        globeRotRef.current.radius = getCanvasGlobeOverviewRadius(
          canvas.parentElement.clientWidth,
          canvas.parentElement.clientHeight,
          latestRef.current.compactLayout
        );
      }
    } else if (command.type === 'zoomIn') {
      overviewActiveRef.current = false;
      if (vm === '3D') {
        globeRotRef.current.radius = Math.min(480, globeRotRef.current.radius + 28);
      } else if (lockedTargetRef.current) {
        const safeLat = clampMercatorLat(lockedTargetRef.current.lat).lat;
        const nextZoom = Math.min(map.getMaxZoom(), map.getZoom() + 1);
        map.flyTo([safeLat, lockedTargetRef.current.lng], nextZoom, {
          animate: true,
          duration: 0.62,
          easeLinearity: 0.18,
        });
      } else {
        map.zoomIn(1);
      }
    } else if (command.type === 'zoomOut') {
      overviewActiveRef.current = false;
      if (vm === '3D') {
        globeRotRef.current.radius = Math.max(85, globeRotRef.current.radius - 28);
      } else if (lockedTargetRef.current) {
        const safeLat = clampMercatorLat(lockedTargetRef.current.lat).lat;
        const nextZoom = Math.max(map.getMinZoom(), map.getZoom() - 1);
        map.flyTo([safeLat, lockedTargetRef.current.lng], nextZoom, {
          animate: true,
          duration: 0.62,
          easeLinearity: 0.18,
        });
      } else {
        map.zoomOut(1);
      }
    }
  }, [command, applyLeafletZoomLock]);

  // Paused / non-random #windCanvas loop (active ONLY in 2D + windArrows enabled)
  useEffect(() => {
    const wc = windCanvasRef.current;
    const map = leafletMapRef.current;
    if (!wc || !map) return;
    const ctx = wc.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (viewMode !== '2D' || !layers.windArrows) {
      ctx.clearRect(0, 0, wc.width, wc.height);
      return;
    }

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, wc.width, wc.height);
      const segs = computeWindSegments(
        timeSec,
        probeCoords?.lat ?? null,
        probeCoords?.lng ?? null,
        weather,
        filteredHazards
      );
      for (const seg of segs) {
        const p1 = map.latLngToContainerPoint([seg.source[1], seg.source[0]]);
        const p2 = map.latLngToContainerPoint([seg.target[1], seg.target[0]]);
        if (p1.x < -20 || p1.x > wc.width + 20 || p1.y < -20 || p1.y > wc.height + 20) continue;
        ctx.strokeStyle = `rgba(${seg.color[0]},${seg.color[1]},${seg.color[2]},${seg.color[3] / 255})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    };

    if (prefersReducedMotion) {
      drawFrame(0);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const draw = (now: number) => {
      if (!document.hidden) {
        drawFrame((now - start) / 1000);
      }
      rafId = requestAnimationFrame(draw);
    };
    const handleVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(draw);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [viewMode, layers.windArrows, probeCoords, weather, filteredHazards]);

  // Touch + Pointer + Pinch 3D Globe Fallback Canvas
  useEffect(() => {
    if (viewMode !== '3D') return;
    const canvas = globeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = (forceOverviewFit = false) => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
      if (forceOverviewFit || overviewActiveRef.current) {
        globeRotRef.current.radius = getCanvasGlobeOverviewRadius(
          parent.clientWidth,
          parent.clientHeight,
          latestRef.current.compactLayout
        );
      }
    };
    resize(overviewActiveRef.current);
    const handleViewportChange = () => resize(false);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);

    let rafId = 0;
    const render = () => {
      if (!document.hidden) {
        const g = globeRotRef.current;
        g.rotX += (g.targetX - g.rotX) * 0.14;
        g.rotY += (g.targetY - g.rotY) * 0.14;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.beginPath();
        ctx.arc(cx, cy, g.radius, 0, Math.PI * 2);
        ctx.fillStyle = theme === 'light' ? '#dbeafe' : '#0c162e';
        ctx.fill();
        ctx.strokeStyle = theme === 'light' ? '#64748b' : '#334155';
        ctx.lineWidth = 2;
        ctx.stroke();

        for (const c of ALL_CITIES) {
          const phi = (c.lat * Math.PI) / 180;
          const theta = (c.lng * Math.PI) / 180;
          const x = Math.cos(phi) * Math.sin(theta);
          const y = Math.sin(phi);
          const z = Math.cos(phi) * Math.cos(theta);
          const x1 = x * Math.cos(g.rotY) - z * Math.sin(g.rotY);
          const z1 = x * Math.sin(g.rotY) + z * Math.cos(g.rotY);
          const y2 = y * Math.cos(g.rotX) - z1 * Math.sin(g.rotX);
          const z2 = y * Math.sin(g.rotX) + z1 * Math.cos(g.rotX);
          if (z2 <= 0) continue;
          const px = cx + x1 * g.radius;
          const py = cy - y2 * g.radius;
          const isSelectedCity = currentCity !== null && c.name === currentCity.name;
          ctx.beginPath();
          ctx.arc(px, py, isSelectedCity ? 4 : 2.2, 0, Math.PI * 2);
          ctx.fillStyle = isSelectedCity ? '#06b6d4' : '#3b82f6';
          ctx.fill();
          ctx.font = '11px Inter, sans-serif';
          ctx.fillStyle = theme === 'light' ? '#0f172a' : '#e2e8f0';
          ctx.fillText(c.name, px + 8, py + 3);
        }
      }
      rafId = requestAnimationFrame(render);
    };
    const handleVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    rafId = requestAnimationFrame(render);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, [viewMode, currentCity, theme]);

  return (
    <div className="relative z-0 isolate w-full h-full overflow-hidden">
      <div
        ref={mapElRef}
        className={`${theme === 'dark' ? 'leaflet-dark-tiles' : ''} w-full h-full ${viewMode === '3D' ? 'hidden' : 'block'}`}
      />
      <canvas
        ref={windCanvasRef}
        className={`absolute inset-0 pointer-events-none z-[400] ${viewMode === '3D' ? 'hidden' : 'block'}`}
      />
      {viewMode === '3D' && (
        <div className={`absolute inset-0 ${theme === 'light' ? 'bg-[#e2e8f0]' : 'bg-[#050811]'} flex items-center justify-center touch-none`}>
          <canvas
            ref={globeCanvasRef}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onPointerMove={(e) => {
              const prev = pointersRef.current.get(e.pointerId);
              if (!prev) return;
              const dx = e.clientX - prev.x;
              const dy = e.clientY - prev.y;
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              if (pointersRef.current.size === 2) {
                overviewActiveRef.current = false;
                const pts = Array.from(pointersRef.current.values());
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (pinchDistRef.current !== null) {
                  globeRotRef.current.radius = Math.max(
                    85,
                    Math.min(480, globeRotRef.current.radius + (dist - pinchDistRef.current) * 0.6)
                  );
                }
                pinchDistRef.current = dist;
              } else {
                overviewActiveRef.current = false;
                if (lockedTargetRef.current) {
                  lockedTargetRef.current = null;
                  if (leafletMapRef.current) applyLeafletZoomLock(leafletMapRef.current, false);
                }
                globeRotRef.current.targetY += dx * 0.006;
                globeRotRef.current.targetX = Math.max(
                  -1.45,
                  Math.min(1.45, globeRotRef.current.targetX + dy * 0.006)
                );
              }
            }}
            onPointerUp={(e) => {
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size < 2) pinchDistRef.current = null;
            }}
            onPointerCancel={(e) => {
              pointersRef.current.delete(e.pointerId);
              pinchDistRef.current = null;
            }}
            onWheel={(e) => {
              overviewActiveRef.current = false;
              globeRotRef.current.radius = Math.max(
                85,
                Math.min(480, globeRotRef.current.radius - e.deltaY * 0.2)
              );
            }}
          />
        </div>
      )}
    </div>
  );
}

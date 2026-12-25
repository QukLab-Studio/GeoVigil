import { ChevronDown, ChevronUp, CloudSun, Globe2, LocateFixed, Radar, Ruler, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AboutDisclaimerModal from './components/AboutDisclaimerModal';
import AuthGateModal from './components/AuthGateModal';
import CitiesInViewRibbon, { CitiesInViewList } from './components/CitiesInViewRibbon';
import DisasterLegend from './components/DisasterLegend';
import DisasterModal from './components/DisasterModal';
import ExitConfirmModal from './components/ExitConfirmModal';
import HeaderBar from './components/HeaderBar';
import LocationPromptModal, {
  type LocationConsentContext,
} from './components/LocationPromptModal';
import MapCitySearchBox from './components/MapCitySearchBox';
import MeteorologistPanel, { MeteorologistContent } from './components/MeteorologistPanel';
import QuickGuideTour from './components/QuickGuideTour';
import RadarMap, { type MapActionCommand } from './components/RadarMap';
import SidebarDrawer from './components/SidebarDrawer';
import TacticalRadarHud, { TacticalRadarLensContent } from './components/TacticalRadarHud';
import {
  ALL_CITIES,
  computeBearingDeg,
  findHazardsNear,
  formatCardinal,
  haversineKm,
} from './data/regions';
import {
  LOCAL_DISCLAIMER_VERSION,
  type LocalAccountabilityState,
  PREFS_STORAGE_KEY,
  clearAllLocalPersonalTraces,
  loadLocalAccountabilityState,
  saveLocalAccountabilityState,
} from './lib/accountability';
import {
  ApiRateLimitError,
  CONNECTION_ERROR_MESSAGE,
  fetchTelemetryConfigStatus,
  fetchTelemetryHazards,
  fetchTelemetryNetworkLocate,
  fetchTelemetryWeather,
} from './lib/telemetryClient';
import type {
  CityHub,
  ConfigStatusResponse,
  FeedSourceStatus,
  FontFamilyChoice,
  FontScale,
  GeocodeResult,
  HazardEvent,
  HazardRefreshMinutes,
  HazardsApiResponse,
  LayerVisibility,
  RadiusState,
  RulerState,
  ThemeMode,
  UserLocation,
  ViewMode,
  WeatherTelemetry,
} from './types/radar';

type MobileSheet = 'none' | 'lens' | 'weather' | 'cities';

const FONT_SCALE_PX: Record<FontScale, string> = {
  sm: '14px',
  md: '16px',
  lg: '17.5px',
  xl: '19px',
};

const FONT_FAMILY_CSS: Record<FontFamilyChoice, string> = {
  inter: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
  system: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  serif: "Georgia, Cambria, 'Times New Roman', Times, serif",
};

interface StoredUiPrefs {
  fontSize?: FontScale;
  fontFamily?: FontFamilyChoice;
  hudMinimized?: boolean;
  billboardSpeed?: number;
  hazardRefreshMin?: HazardRefreshMinutes;
}

function loadUiPrefs(): StoredUiPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredUiPrefs;
  } catch {
    return {};
  }
}

function formatDatetimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

function detectCompactLayout(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 1280) return true;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth <= 1400
  ) {
    return true;
  }
  return false;
}

export default function App() {
  const [initialPrefs] = useState<StoredUiPrefs>(() => loadUiPrefs());
  const [compactLayout, setCompactLayout] = useState<boolean>(() => detectCompactLayout());

  const [fontSize, setFontSize] = useState<FontScale>(() => initialPrefs.fontSize ?? 'md');
  const [fontFamily, setFontFamily] = useState<FontFamilyChoice>(
    () => initialPrefs.fontFamily ?? 'inter'
  );
  const [hudMinimized, setHudMinimized] = useState<boolean>(true);
  // Always start in daylight (Light) mode on every load
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [billboardSpeed, setBillboardSpeed] = useState<number>(() => {
    const s = initialPrefs.billboardSpeed ?? 1;
    return Math.max(1, Math.min(15, Number.isFinite(s) ? s : 1));
  });

  const [currentCity, setCurrentCity] = useState<CityHub | null>(null);
  const [probeCoords, setProbeCoords] = useState<{ lat: number; lng: number; label: string } | null>(
    null
  );
  const [isCustomProbe, setIsCustomProbe] = useState(false);
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationNotice, setLocationNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
    retryable?: boolean;
  } | null>(null);

  const [ruler, setRuler] = useState<RulerState>({
    active: false,
    pointA: null,
    pointB: null,
  });

  const [viewMode, setViewMode] = useState<ViewMode>('2D');
  const [activeRadius, setActiveRadius] = useState<RadiusState>({
    p1: true,
    p2: true,
    p3: true,
  });

  const [layers, setLayers] = useState<LayerVisibility>({
    windArrows: true,
    seismic: true,
    disasters: true,
    fires: true,
    security: true,
  });

  // Auto-synced to device clock by default
  const [isAutoSyncedTime, setIsAutoSyncedTime] = useState(true);
  const [calibratedTimeOffsetMs, setCalibratedTimeOffsetMs] = useState(0);
  const [timeInputValue, setTimeInputValue] = useState(() => formatDatetimeLocalValue(Date.now()));

  const [usgsFeed, setUsgsFeed] = useState('24h');
  const [minMag, setMinMag] = useState(4.5);
  const [hazardRefreshMin, setHazardRefreshMin] = useState<HazardRefreshMinutes>(() => {
    const val = initialPrefs.hazardRefreshMin;
    return val === 1 || val === 5 || val === 10 || val === 15 ? val : 5;
  });
  const [hazards, setHazards] = useState<HazardEvent[]>([]);
  const hazardsCountRef = useRef(0);
  hazardsCountRef.current = hazards.length;
  const [sources, setSources] = useState<FeedSourceStatus[]>([]);
  const [hazardsUpdatedAt, setHazardsUpdatedAt] = useState<string | null>(null);
  const [cooldownNotice, setCooldownNotice] = useState<string | null>(null);
  const [staleCheckNow, setStaleCheckNow] = useState(() => Date.now());
  const [configStatus, setConfigStatus] = useState<ConfigStatusResponse | null>(null);
  const [loadingHazards, setLoadingHazards] = useState(true);
  const [hazardsError, setHazardsError] = useState<string | null>(null);

  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRefreshNonce, setWeatherRefreshNonce] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [legendExpandNonce, setLegendExpandNonce] = useState(0);
  const [legendCollapseNonce, setLegendCollapseNonce] = useState(0);
  const [mapSearchOpen, setMapSearchOpen] = useState(false);
  const [mapSearchNonce, setMapSearchNonce] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [helpTourOpen, setHelpTourOpen] = useState(false);
  const [sessionGateCleared, setSessionGateCleared] = useState(false);
  const [localAck, setLocalAck] = useState<LocalAccountabilityState | null>(() =>
    loadLocalAccountabilityState()
  );
  const [locationConsentMode, setLocationConsentMode] = useState<
    'closed' | LocationConsentContext
  >('startup');
  const [meteoExpanded, setMeteoExpanded] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>('none');
  const [bottomDockMinimized, setBottomDockMinimized] = useState(true);
  const [selectedHazard, setSelectedHazard] = useState<HazardEvent | null>(null);
  const [visibleCityNames, setVisibleCityNames] = useState<string[]>(() =>
    ALL_CITIES.map((c) => c.name)
  );

  const [savingAck, setSavingAck] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [exitCleared, setExitCleared] = useState(false);
  const [exitCountdownSec, setExitCountdownSec] = useState(5);

  const commandIdRef = useRef(1);
  const [mapCommand, setMapCommand] = useState<MapActionCommand | null>(null);

  useEffect(() => {
    const syncLayout = () => {
      setCompactLayout(detectCompactLayout());
    };
    syncLayout();
    window.addEventListener('resize', syncLayout);
    const coarseMql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    if (coarseMql?.addEventListener) {
      coarseMql.addEventListener('change', syncLayout);
    }
    return () => {
      window.removeEventListener('resize', syncLayout);
      if (coarseMql?.removeEventListener) {
        coarseMql.removeEventListener('change', syncLayout);
      }
    };
  }, []);

  const sendMapCommand = useCallback((cmd: Omit<MapActionCommand, 'id'>) => {
    commandIdRef.current += 1;
    setMapCommand({ ...cmd, id: commandIdRef.current });
  }, []);

  const handleCloseSidebar = useCallback(() => setSidebarOpen(false), []);
  const handleCloseAbout = useCallback(() => setAboutOpen(false), []);
  const handleCloseHazard = useCallback(() => setSelectedHazard(null), []);

  const handleAcknowledgeAndContinue = useCallback(() => {
    setSavingAck(true);
    try {
      const savedLocal = saveLocalAccountabilityState();
      setLocalAck(savedLocal);
      setSessionGateCleared(true);
    } finally {
      setSavingAck(false);
    }
  }, []);

  const handleRequestExitApp = useCallback(() => {
    setSidebarOpen(false);
    setAboutOpen(false);
    setExitCleared(false);
    setExitCountdownSec(5);
    setExitConfirmOpen(true);
  }, []);

  const handleConfirmExitAndClearData = useCallback(() => {
    clearAllLocalPersonalTraces();
    setSidebarOpen(false);
    setAboutOpen(false);
    setSelectedHazard(null);
    setMapSearchOpen(false);
    setMobileSheet('none');
    setBottomDockMinimized(true);
    setMeteoExpanded(false);
    setHudMinimized(true);
    setCurrentCity(null);
    setProbeCoords(null);
    setIsCustomProbe(false);
    setUserLocation(null);
    setWeather(null);
    setWeatherError(null);
    setLoadingWeather(false);
    setLocationNotice(null);
    setRuler({ active: false, pointA: null, pointB: null });
    setTheme('light');
    setViewMode('2D');
    setLocationConsentMode('closed');
    setExitCountdownSec(5);
    setExitCleared(true);
    setExitConfirmOpen(true);
  }, []);

  useEffect(() => {
    if (!exitConfirmOpen || !exitCleared) return;

    const t4 = window.setTimeout(() => setExitCountdownSec(4), 1000);
    const t3 = window.setTimeout(() => setExitCountdownSec(3), 2000);
    const t2 = window.setTimeout(() => setExitCountdownSec(2), 3000);
    const t1 = window.setTimeout(() => setExitCountdownSec(1), 4000);
    const finishTimer = window.setTimeout(() => {
      clearAllLocalPersonalTraces();
      setExitCleared(false);
      setExitConfirmOpen(false);
      setSessionGateCleared(false);
      setLocalAck(null);
      setHelpTourOpen(false);
      setLocationConsentMode('startup');
      sendMapCommand({ type: 'seeAll' });
    }, 5000);

    return () => {
      window.clearTimeout(t4);
      window.clearTimeout(t3);
      window.clearTimeout(t2);
      window.clearTimeout(t1);
      window.clearTimeout(finishTimer);
    };
  }, [exitConfirmOpen, exitCleared, sendMapCommand]);

  const isGateCleared = Boolean(
    sessionGateCleared && localAck?.acknowledged && localAck.version === LOCAL_DISCLAIMER_VERSION
  );

  const handleAcknowledgeInAboutModal = useCallback(() => {
    setAboutOpen(false);
  }, []);

  // Apply theme & persist non-theme UI typography/HUD/billboard preferences
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.fontSize = FONT_SCALE_PX[fontSize] ?? '16px';
    root.style.setProperty('--app-font-family', FONT_FAMILY_CSS[fontFamily] ?? FONT_FAMILY_CSS.inter);
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          fontSize,
          fontFamily,
          hudMinimized,
          billboardSpeed,
          hazardRefreshMin,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [fontSize, fontFamily, hudMinimized, theme, billboardSpeed, hazardRefreshMin]);

  // Keep datetime-local calibration input aligned at minute boundaries without 1s App re-renders
  useEffect(() => {
    if (!isAutoSyncedTime) return;
    const syncMinute = () => {
      const nextMinuteStr = formatDatetimeLocalValue(Date.now());
      setTimeInputValue((prev) => (prev === nextMinuteStr ? prev : nextMinuteStr));
    };
    syncMinute();
    const timer = window.setInterval(syncMinute, 15000);
    return () => window.clearInterval(timer);
  }, [isAutoSyncedTime]);

  // Escape key cancels A-to-B distance ruler
  useEffect(() => {
    if (!ruler.active && !ruler.pointA && !ruler.pointB) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRuler({ active: false, pointA: null, pointB: null });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ruler.active, ruler.pointA, ruler.pointB]);

  // Fetch server / cloud capability status once
  useEffect(() => {
    let active = true;
    fetchTelemetryConfigStatus()
      .then((data) => {
        if (active && data) setConfigStatus(data);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch live global hazards via backend API proxy
  const fetchHazards = useCallback(
    async (forceRefresh = false) => {
      setLoadingHazards(true);
      setHazardsError(null);
      try {
        const data = await fetchTelemetryHazards(usgsFeed, minMag, forceRefresh);
        setHazards(data.events ?? []);
        setSources(data.sources ?? []);
        setHazardsUpdatedAt(data.updatedAt || new Date().toISOString());
        if (data.rateLimited) {
          const waitSec = data.cooldownRemainingSec ?? 60;
          setCooldownNotice(`Manual refresh limited to once per minute. Showing cached data (retry in ${waitSec}s).`);
        } else {
          setCooldownNotice(null);
        }
      } catch (err) {
        if (err instanceof ApiRateLimitError) {
          setCooldownNotice(err.message);
          if (hazardsCountRef.current === 0) {
            setHazardsError(err.message);
          }
        } else {
          setHazardsError(err instanceof Error ? err.message : CONNECTION_ERROR_MESSAGE);
        }
      } finally {
        setLoadingHazards(false);
      }
    },
    [usgsFeed, minMag]
  );

  useEffect(() => {
    void fetchHazards(false);
  }, [fetchHazards]);

  useEffect(() => {
    const intervalMs = hazardRefreshMin * 60 * 1000;
    const interval = window.setInterval(() => {
      void fetchHazards(false);
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [fetchHazards, hazardRefreshMin]);

  useEffect(() => {
    const timer = window.setInterval(() => setStaleCheckNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!cooldownNotice) return;
    const t = window.setTimeout(() => setCooldownNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [cooldownNotice]);

  // Fetch live weather & AQI for current probe coordinates (only when a city/coordinate is selected)
  useEffect(() => {
    if (!probeCoords) {
      setWeather(null);
      setWeatherError(null);
      setLoadingWeather(false);
      return;
    }

    const controller = new AbortController();
    setLoadingWeather(true);
    setWeatherError(null);

    const tzOpt = !isCustomProbe && currentCity ? currentCity.timezone : undefined;
    fetchTelemetryWeather(probeCoords.lat, probeCoords.lng, tzOpt, controller.signal)
      .then((data) => {
        setWeather(data);
        setLoadingWeather(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setWeatherError(err instanceof Error ? err.message : CONNECTION_ERROR_MESSAGE);
        setLoadingWeather(false);
      });

    return () => controller.abort();
  }, [probeCoords, isCustomProbe, currentCity, weatherRefreshNonce]);

  const handleSelectCity = useCallback(
    (city: CityHub) => {
      setCurrentCity(city);
      setProbeCoords({ lat: city.lat, lng: city.lng, label: city.name });
      setIsCustomProbe(false);
      setMapSearchOpen(false);
      sendMapCommand({ type: 'focus', lat: city.lat, lng: city.lng });
      if (detectCompactLayout()) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
    },
    [sendMapCommand]
  );

  const handleSelectGlobalPlace = useCallback(
    (place: GeocodeResult) => {
      const displayLabel = place.country ? `${place.name}, ${place.country}` : place.name;
      const matchedHub =
        ALL_CITIES.find(
          (c) => Math.hypot(c.lat - place.lat, c.lng - place.lng) < 0.2
        ) ?? null;
      setCurrentCity(matchedHub);
      setProbeCoords({ lat: place.lat, lng: place.lng, label: displayLabel });
      setIsCustomProbe(!matchedHub);
      setMapSearchOpen(false);
      sendMapCommand({
        type: 'focus',
        lat: place.lat,
        lng: place.lng,
        zoom: viewMode === '3D' ? 4.2 : 10,
      });
      if (detectCompactLayout()) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
    },
    [sendMapCommand, viewMode]
  );

  const handleProbeCoordinate = useCallback((lat: number, lng: number, placeLabel?: string) => {
    const normLng = ((((lng + 180) % 360) + 360) % 360) - 180;
    const clampedLat = Math.max(-90, Math.min(90, lat));

    const nearestHub = ALL_CITIES.map((c) => {
      const dLat = c.lat - clampedLat;
      const dLng = c.lng - normLng;
      return { city: c, approxDeg: Math.hypot(dLat, dLng) };
    }).sort((a, b) => a.approxDeg - b.approxDeg)[0];

    const trimmedPlaceLabel = placeLabel?.trim();
    if (trimmedPlaceLabel) {
      const lowerLabel = trimmedPlaceLabel.toLowerCase();
      const matchedHub =
        ALL_CITIES.find(
          (c) =>
            c.name.toLowerCase() === lowerLabel &&
            Math.hypot(c.lat - clampedLat, c.lng - normLng) < 0.6
        ) ?? (nearestHub && nearestHub.approxDeg < 0.08 ? nearestHub.city : null);

      if (matchedHub) {
        setCurrentCity(matchedHub);
        setProbeCoords({ lat: matchedHub.lat, lng: matchedHub.lng, label: matchedHub.name });
        setIsCustomProbe(false);
      } else {
        setCurrentCity(nearestHub && nearestHub.approxDeg < 0.35 ? nearestHub.city : null);
        setProbeCoords({ lat: clampedLat, lng: normLng, label: trimmedPlaceLabel });
        setIsCustomProbe(true);
      }
      setMapSearchOpen(false);
      if (detectCompactLayout()) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
      return;
    }

    if (nearestHub && nearestHub.approxDeg < 0.45) {
      setCurrentCity(nearestHub.city);
      setProbeCoords({ lat: clampedLat, lng: normLng, label: `Near ${nearestHub.city.name}` });
      setIsCustomProbe(true);
    } else {
      setCurrentCity(null);
      setProbeCoords({ lat: clampedLat, lng: normLng, label: 'Custom Probe' });
      setIsCustomProbe(true);
    }
  }, []);

  const executeLocateMe = useCallback(() => {
    setLocatingUser(true);
    setLocationNotice(null);

    const applyLocatedCoords = (coords: {
      lat: number;
      lng: number;
      accuracyM: number;
      source: 'gps' | 'network';
      city?: string;
      country?: string;
    }) => {
      const { lat, lng, accuracyM, source, city, country } = coords;
      setUserLocation({ lat, lng, accuracyM, updatedAt: Date.now() });

      const nearestHub = ALL_CITIES.map((c) => ({
        city: c,
        approxDeg: Math.hypot(c.lat - lat, c.lng - lng),
      })).sort((a, b) => a.approxDeg - b.approxDeg)[0];

      const areaName = [city, country].filter(Boolean).join(', ');
      const label = areaName
        ? `My Location (${areaName})`
        : nearestHub && nearestHub.approxDeg < 0.8
          ? `My Location (Near ${nearestHub.city.name})`
          : 'My Location';

      setCurrentCity(nearestHub && nearestHub.approxDeg < 0.35 ? nearestHub.city : null);
      setProbeCoords({ lat, lng, label });
      setActiveRadius({ p1: true, p2: true, p3: true });
      setIsCustomProbe(true);
      setMapSearchOpen(false);

      const targetZoom =
        source === 'gps'
          ? viewMode === '3D'
            ? 5.0
            : 9.2
          : viewMode === '3D'
            ? 4.6
            : 8.8;

      sendMapCommand({
        type: 'focus',
        lat,
        lng,
        zoom: targetZoom,
      });

      setLocatingUser(false);
      if (source === 'gps') {
        setLocationNotice({
          tone: 'ok',
          text: `Zoomed to your position (±${accuracyM} m)`,
        });
      } else {
        const kmText =
          accuracyM >= 1000 ? `±${Math.max(1, Math.round(accuracyM / 1000))} km` : `±${accuracyM} m`;
        setLocationNotice({
          tone: 'ok',
          text: areaName
            ? `Zoomed to ${areaName} (${kmText} network location)`
            : `Zoomed to detected network location (${kmText})`,
        });
      }

      if (detectCompactLayout()) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
    };

    const fallbackNetworkLocate = async () => {
      const controller = new AbortController();
      const abortTimer = window.setTimeout(() => controller.abort(), 7000);
      try {
        const data = await fetchTelemetryNetworkLocate(controller.signal);
        window.clearTimeout(abortTimer);
        if (!Number.isFinite(data.lat) || !Number.isFinite(data.lng)) {
          throw new Error('Invalid coordinates');
        }
        applyLocatedCoords({
          lat: data.lat,
          lng: data.lng,
          accuracyM: data.accuracyM ?? 5000,
          source: 'network',
          city: data.city,
          country: data.country,
        });
      } catch (err) {
        window.clearTimeout(abortTimer);
        setLocatingUser(false);
        setLocationNotice({
          tone: 'err',
          text: err instanceof Error && err.message ? err.message : CONNECTION_ERROR_MESSAGE,
          retryable: true,
        });
      }
    };

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      void fallbackNetworkLocate();
      return;
    }

    let settled = false;
    const hardTimeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      void fallbackNetworkLocate();
    }, 3800);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(hardTimeoutId);
        applyLocatedCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyM: Math.max(5, Math.round(pos.coords.accuracy || 25)),
          source: 'gps',
        });
      },
      () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(hardTimeoutId);
        void fallbackNetworkLocate();
      },
      { enableHighAccuracy: true, timeout: 3500, maximumAge: 60000 }
    );
  }, [sendMapCommand, viewMode]);

  const handleRequestLocateMe = useCallback(() => {
    if (locatingUser) return;
    setLocationConsentMode('locateMe');
  }, [locatingUser]);

  useEffect(() => {
    if (!locationNotice || locationNotice.tone !== 'ok') return;
    const t = window.setTimeout(() => setLocationNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [locationNotice]);

  // Distance Ruler A->B state transitions (Left-click cancels once placed)
  const handleToggleRuler = useCallback(() => {
    setMapSearchOpen(false);
    setRuler((prev) => {
      if (prev.active || prev.pointA || prev.pointB) {
        return { active: false, pointA: null, pointB: null };
      }
      return { active: true, pointA: null, pointB: null };
    });
    if (detectCompactLayout()) {
      setMobileSheet('none');
    }
  }, []);

  const handleRulerMapClick = useCallback((lat: number, lng: number, label?: string) => {
    const normLng = ((((lng + 180) % 360) + 360) % 360) - 180;
    const clampedLat = Math.max(-90, Math.min(90, lat));

    setRuler((prev) => {
      if (!prev.pointA) {
        return { active: true, pointA: { lat: clampedLat, lng: normLng, label }, pointB: null };
      }
      if (!prev.pointB) {
        return {
          active: true,
          pointA: prev.pointA,
          pointB: { lat: clampedLat, lng: normLng, label },
        };
      }
      // Left mouse click after A & B completes -> cancels the ruler!
      return { active: false, pointA: null, pointB: null };
    });
  }, []);

  const handleCancelRuler = useCallback(() => {
    setRuler({ active: false, pointA: null, pointB: null });
  }, []);

  const handleTimeInputChange = useCallback((value: string) => {
    setTimeInputValue(value);
    if (!value) return;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      setIsAutoSyncedTime(false);
      setCalibratedTimeOffsetMs(parsed.getTime() - Date.now());
    }
  }, []);

  const handleSyncDeviceClock = useCallback(() => {
    setIsAutoSyncedTime(true);
    setCalibratedTimeOffsetMs(0);
    setTimeInputValue(formatDatetimeLocalValue(Date.now()));
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleToggleRadius = useCallback((key: keyof RadiusState) => {
    setActiveRadius((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleResetApp = useCallback(() => {
    setViewMode('2D');
    setHudMinimized(true);
    setMeteoExpanded(false);
    setBottomDockMinimized(true);
    setSidebarOpen(false);
    setAboutOpen(false);
    setHelpTourOpen(false);
    setSelectedHazard(null);
    setMobileSheet('none');
    setLocationConsentMode('closed');
    setCurrentCity(null);
    setProbeCoords(null);
    setIsCustomProbe(false);
    setUserLocation(null);
    setWeather(null);
    setWeatherError(null);
    setLoadingWeather(false);
    setMapSearchOpen(false);
    setLocationNotice(null);
    setRuler({ active: false, pointA: null, pointB: null });
    setActiveRadius({ p1: true, p2: true, p3: true });
    setLayers({
      windArrows: true,
      seismic: true,
      disasters: true,
      fires: true,
      security: true,
    });
    setUsgsFeed('24h');
    setMinMag(4.5);
    setHazardRefreshMin(5);
    setIsAutoSyncedTime(true);
    setCalibratedTimeOffsetMs(0);
    setTimeInputValue(formatDatetimeLocalValue(Date.now()));
    setResetNonce((n) => n + 1);
    sendMapCommand({ type: 'seeAll' });
  }, [sendMapCommand]);

  const handleFocusHazardLocation = useCallback(
    (hazard: HazardEvent) => {
      setLayers((prev) =>
        prev[hazard.categoryGroup] ? prev : { ...prev, [hazard.categoryGroup]: true }
      );
      setCurrentCity(null);
      setProbeCoords({ lat: hazard.lat, lng: hazard.lng, label: hazard.title });
      setIsCustomProbe(true);
      setMapSearchOpen(false);
      sendMapCommand({
        type: 'focus',
        lat: hazard.lat,
        lng: hazard.lng,
        zoom: viewMode === '3D' ? 4.8 : 8.5,
      });
      if (detectCompactLayout()) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
    },
    [sendMapCommand, viewMode]
  );

  const handleSeeAllCountries = useCallback(() => {
    setLocationNotice(null);
    setMobileSheet('none');
    setMapSearchOpen(false);
    sendMapCommand({ type: 'seeAll' });
  }, [sendMapCommand]);

  const handleToggleMapSearch = useCallback(() => {
    setMapSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        setMapSearchNonce((n) => n + 1);
        setSidebarOpen(false);
        if (detectCompactLayout()) {
          setMobileSheet('none');
          setLegendCollapseNonce((n) => n + 1);
        }
      }
      return next;
    });
  }, []);

  const handleCenterFocus = useCallback(() => {
    if (probeCoords) {
      sendMapCommand({ type: 'focus', lat: probeCoords.lat, lng: probeCoords.lng });
    } else {
      sendMapCommand({ type: 'seeAll' });
    }
  }, [probeCoords, sendMapCommand]);

  const handleAllowLocationConsent = useCallback(() => {
    setLocationConsentMode('closed');
    executeLocateMe();
  }, [executeLocateMe]);

  const handleDismissLocationConsent = useCallback(() => {
    setLocationConsentMode('closed');
  }, []);

  const handleSelectHazard = useCallback((hazard: HazardEvent) => {
    setSelectedHazard(hazard);
  }, []);

  const handleTourTargetChange = useCallback((targetId: string | null) => {
    const isCompact = detectCompactLayout();

    if (targetId === null) {
      setSidebarOpen(false);
      setHudMinimized(true);
      setMeteoExpanded(false);
      setMobileSheet('none');
      setBottomDockMinimized(true);
      setLegendCollapseNonce((n) => n + 1);
      return;
    }

    if (targetId === 'radar-lens') {
      setSidebarOpen(false);
      setLegendCollapseNonce((n) => n + 1);
      setMeteoExpanded(false);
      if (isCompact) {
        setBottomDockMinimized(false);
        setMobileSheet('lens');
      } else {
        setHudMinimized(false);
      }
      return;
    }

    if (targetId === 'disaster-legend') {
      setSidebarOpen(false);
      setHudMinimized(true);
      setMeteoExpanded(false);
      setMobileSheet('none');
      setBottomDockMinimized(true);
      setLegendExpandNonce((n) => n + 1);
      return;
    }

    if (targetId === 'meteorologist-desk') {
      setSidebarOpen(false);
      setHudMinimized(true);
      setLegendCollapseNonce((n) => n + 1);
      if (isCompact) {
        setBottomDockMinimized(false);
        setMobileSheet('weather');
      } else {
        setMeteoExpanded(true);
      }
      return;
    }

    if (targetId === 'sidebar-drawer') {
      setHudMinimized(true);
      setLegendCollapseNonce((n) => n + 1);
      setMeteoExpanded(false);
      setMobileSheet('none');
      setBottomDockMinimized(true);
      setSidebarOpen(true);
      return;
    }

    setSidebarOpen(false);
    setHudMinimized(true);
    setLegendCollapseNonce((n) => n + 1);
    setMeteoExpanded(false);
    setMobileSheet('none');
    setBottomDockMinimized(true);
  }, []);

  const handleToggleHelpTour = useCallback(() => {
    setHelpTourOpen((prev) => {
      const next = !prev;
      if (next) {
        setSidebarOpen(false);
        setMapSearchOpen(false);
        setAboutOpen(false);
        setSelectedHazard(null);
        setMobileSheet('none');
      } else {
        handleTourTargetChange(null);
      }
      return next;
    });
  }, [handleTourTargetChange]);

  const handleChangeBillboardSpeed = useCallback((speed: number) => {
    setBillboardSpeed(Math.max(1, Math.min(15, speed)));
  }, []);

  const visibleHazards = useMemo(() => {
    return hazards.filter((h) => {
      if (h.categoryGroup === 'seismic') return layers.seismic;
      if (h.categoryGroup === 'disasters') return layers.disasters;
      if (h.categoryGroup === 'fires') return layers.fires;
      if (h.categoryGroup === 'security') return layers.security;
      return true;
    });
  }, [hazards, layers]);

  const nearby50Km = useMemo(
    () => (probeCoords ? findHazardsNear(probeCoords.lat, probeCoords.lng, visibleHazards, 50) : []),
    [probeCoords, visibleHazards]
  );

  const nearestRegionalHazard = useMemo(
    () =>
      probeCoords
        ? findHazardsNear(probeCoords.lat, probeCoords.lng, visibleHazards, 160)[0] ?? null
        : null,
    [probeCoords, visibleHazards]
  );

  const rulerSummary = useMemo(() => {
    if (!ruler.pointA || !ruler.pointB) return null;
    const km = haversineKm(ruler.pointA.lat, ruler.pointA.lng, ruler.pointB.lat, ruler.pointB.lng);
    const mi = km * 0.621371;
    const nm = km * 0.539957;
    const brg = computeBearingDeg(ruler.pointA.lat, ruler.pointA.lng, ruler.pointB.lat, ruler.pointB.lng);
    return { km, mi, nm, bearingText: `${Math.round(brg)}° ${formatCardinal(brg)}` };
  }, [ruler.pointA, ruler.pointB]);

  const effectiveOffsetMs = isAutoSyncedTime ? 0 : calibratedTimeOffsetMs;

  const degradedSources = useMemo(
    () => sources.filter((s) => s.status === 'degraded'),
    [sources]
  );

  const isHazardsStale = useMemo(() => {
    if (hazardsError) return true;
    if (!hazardsUpdatedAt) return false;
    const updatedMs = Date.parse(hazardsUpdatedAt);
    if (Number.isNaN(updatedMs)) return false;
    const staleThresholdMs = hazardRefreshMin * 60 * 1000 + 90 * 1000;
    return staleCheckNow - updatedMs > staleThresholdMs;
  }, [hazardsError, hazardsUpdatedAt, hazardRefreshMin, staleCheckNow]);

  return (
    <div className="app-shell-root h-[100dvh] w-full flex flex-col bg-[#070a12] text-slate-100 overflow-hidden select-none">
      <HeaderBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() =>
          setSidebarOpen((o) => {
            const next = !o;
            if (next) {
              setMapSearchOpen(false);
              if (detectCompactLayout()) {
                setMobileSheet('none');
              }
            }
            return next;
          })
        }
        viewMode={viewMode}
        onChangeViewMode={(mode) => setViewMode(mode)}
        onSeeAllCountries={handleSeeAllCountries}
        onResetApp={handleResetApp}
        onCenterMap={handleCenterFocus}
        mapSearchOpen={mapSearchOpen}
        onToggleMapSearch={handleToggleMapSearch}
        onLocateMe={handleRequestLocateMe}
        locatingUser={locatingUser}
        rulerActive={ruler.active}
        hasRulerMeasurement={Boolean(ruler.pointA && ruler.pointB)}
        onToggleRuler={handleToggleRuler}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        isAutoSyncedTime={isAutoSyncedTime}
        timeInputValue={timeInputValue}
        onTimeInputChange={handleTimeInputChange}
        onSyncDeviceClock={handleSyncDeviceClock}
        calibratedTimeOffsetMs={calibratedTimeOffsetMs}
        sources={sources}
        loadingHazards={loadingHazards}
        helpTourOpen={helpTourOpen}
        onToggleHelpTour={handleToggleHelpTour}
        onOpenAbout={() => setAboutOpen(true)}
        onExitApp={handleRequestExitApp}
      />

      <main className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
        {/* Interactive Map Stage (WebGL MapLibre + Deck.gl, or Automatic Leaflet Fallback) */}
        <div className="flex-1 min-h-0 relative overflow-hidden">
          <RadarMap
            currentCity={currentCity}
            probeCoords={probeCoords}
            userLocation={userLocation}
            theme={theme}
            viewMode={viewMode}
            compactLayout={compactLayout}
            activeRadius={activeRadius}
            layers={layers}
            hazards={hazards}
            weather={weather}
            calibratedTimeOffsetMs={effectiveOffsetMs}
            command={mapCommand}
            rulerActive={ruler.active}
            rulerPoints={{ pointA: ruler.pointA, pointB: ruler.pointB }}
            onRulerMapClick={handleRulerMapClick}
            onCancelRuler={handleCancelRuler}
            onSelectCity={handleSelectCity}
            onProbeCoordinate={handleProbeCoordinate}
            onSelectHazard={handleSelectHazard}
            onVisibleCitiesChange={setVisibleCityNames}
          />

          {/* Non-overlapping Top Map Overlay Architecture */}
          <div className="pointer-events-none absolute top-2 inset-x-2 bottom-2 xl:top-3.5 xl:inset-x-3.5 xl:bottom-3.5 z-30 flex flex-col gap-1.5 min-w-0">
            <div className="flex items-start gap-2.5 min-w-0 max-h-full">
              <div className="flex-1 min-w-0">
                <CitiesInViewRibbon
                  visibleCityNames={visibleCityNames}
                  currentCity={currentCity}
                  hazards={visibleHazards}
                  calibratedTimeOffsetMs={effectiveOffsetMs}
                  onSelectCity={handleSelectCity}
                  scrollSpeed={billboardSpeed}
                  onChangeScrollSpeed={handleChangeBillboardSpeed}
                />
              </div>

              {/* Desktop Web Right-Side Rail: Radar Lens HUD + Collapsible Disaster Legend */}
              {!compactLayout && (
                <div className="flex flex-col items-end gap-2 shrink-0 max-h-full overflow-y-auto no-scrollbar pointer-events-none">
                  <TacticalRadarHud
                    embedded
                    minimized={hudMinimized}
                    onToggleMinimize={() => setHudMinimized((m) => !m)}
                    probeCoords={probeCoords}
                    activeRadius={activeRadius}
                    onToggleRadius={handleToggleRadius}
                    onCenterFocus={handleCenterFocus}
                    onSeeAll={handleSeeAllCountries}
                    onZoomIn={() => sendMapCommand({ type: 'zoomIn' })}
                    onZoomOut={() => sendMapCommand({ type: 'zoomOut' })}
                    onLocateMe={handleRequestLocateMe}
                    locatingUser={locatingUser}
                    rulerActive={ruler.active}
                    hasRulerMeasurement={Boolean(ruler.pointA && ruler.pointB)}
                    onToggleRuler={handleToggleRuler}
                    nearbyThreats={nearby50Km}
                    onSelectHazard={(hazard) => setSelectedHazard(hazard)}
                  />

                  <DisasterLegend
                    layers={layers}
                    onToggleLayer={handleToggleLayer}
                    hazards={hazards}
                    sources={sources}
                    hazardsUpdatedAt={hazardsUpdatedAt}
                    isHazardsStale={isHazardsStale}
                    hazardsError={hazardsError}
                    onRetryHazards={() => void fetchHazards(true)}
                    onSelectHazard={(hazard) => setSelectedHazard(hazard)}
                    onFocusHazardLocation={handleFocusHazardLocation}
                    defaultExpanded={false}
                    resetNonce={resetNonce}
                    expandSignal={legendExpandNonce}
                    collapseSignal={legendCollapseNonce}
                  />
                </div>
              )}
            </div>

            {/* Mobile & Tablet (Portrait/Landscape) Collapsible Disaster Legend */}
            {compactLayout && (
              <div className="flex-1 min-h-0 flex justify-end items-start pointer-events-none">
                <DisasterLegend
                  layers={layers}
                  onToggleLayer={handleToggleLayer}
                  hazards={hazards}
                  sources={sources}
                  hazardsUpdatedAt={hazardsUpdatedAt}
                  isHazardsStale={isHazardsStale}
                  hazardsError={hazardsError}
                  onRetryHazards={() => void fetchHazards(true)}
                  onSelectHazard={(hazard) => setSelectedHazard(hazard)}
                  onFocusHazardLocation={handleFocusHazardLocation}
                  defaultExpanded={false}
                  compactMobile={true}
                  resetNonce={resetNonce}
                  expandSignal={legendExpandNonce}
                  collapseSignal={legendCollapseNonce}
                  onExpandChange={(expanded) => {
                    if (expanded) {
                      setMapSearchOpen(false);
                      setMobileSheet('none');
                    }
                  }}
                />
              </div>
            )}
          </div>

          {/* Floating Main Map City Search Box (opens only when Search is toggled) */}
          <MapCitySearchBox
            open={mapSearchOpen}
            focusNonce={mapSearchNonce}
            hazards={visibleHazards}
            calibratedTimeOffsetMs={effectiveOffsetMs}
            compactLayout={compactLayout}
            onClose={() => setMapSearchOpen(false)}
            onSelectCity={handleSelectCity}
            onSelectGlobalPlace={handleSelectGlobalPlace}
          />

          {/* Non-overlapping Status Banners (Distance Ruler, Location Notice, Feed Sync Warning) */}
          {(ruler.active ||
            ruler.pointA ||
            ruler.pointB ||
            locationNotice ||
            hazardsError ||
            degradedSources.length > 0 ||
            isHazardsStale ||
            cooldownNotice) && (
            <div
              className={`pointer-events-none absolute z-30 flex flex-col gap-1.5 ${
                compactLayout
                  ? 'top-[94px] inset-x-2 items-center sm:top-[56px] sm:left-3 sm:right-[156px] sm:items-start'
                  : 'top-[62px] left-3.5 right-[325px] items-start'
              }`}
            >
              {(ruler.active || ruler.pointA || ruler.pointB) && (
                <div
                  role="status"
                  className="pointer-events-auto max-w-full px-3 py-1.5 rounded-lg bg-slate-950/95 border border-amber-500/70 text-xs font-mono-tabular text-amber-100 shadow-xl backdrop-blur-md flex items-center gap-2.5"
                >
                  <Ruler className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                  {rulerSummary ? (
                    <span className="truncate">
                      <strong className="text-amber-300">
                        {rulerSummary.km.toFixed(1)} km
                      </strong>{' '}
                      · {rulerSummary.mi.toFixed(1)} mi · {rulerSummary.nm.toFixed(1)} nm ({rulerSummary.bearingText}) · Left-click map to cancel
                    </span>
                  ) : ruler.pointA ? (
                    <span className="truncate">
                      Point A set · Left-click map for Point B
                    </span>
                  ) : (
                    <span className="truncate">
                      Ruler Active · Left-click map to place Point A
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleCancelRuler}
                    aria-label="Cancel distance ruler"
                    className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-[10px] font-semibold cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {locationNotice && (
                <div
                  role="status"
                  className={`pointer-events-auto max-w-full sm:max-w-md px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 shadow-xl backdrop-blur-md ${
                    locationNotice.tone === 'ok'
                      ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
                      : 'bg-rose-950/90 border-rose-500/50 text-rose-100'
                  }`}
                >
                  <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{locationNotice.text}</span>
                  {locationNotice.retryable && (
                    <button
                      type="button"
                      onClick={executeLocateMe}
                      disabled={locatingUser}
                      className="underline font-semibold text-rose-100 hover:text-white cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLocationNotice(null)}
                    aria-label="Dismiss location notice"
                    className="text-slate-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {(hazardsError || degradedSources.length > 0 || isHazardsStale) && (
                <div
                  role="status"
                  className="pointer-events-auto max-w-full sm:max-w-lg bg-amber-950/90 border border-amber-500/50 text-amber-100 px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-3 shadow-lg"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {isHazardsStale && hazards.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-semibold shrink-0">
                        Out of date
                      </span>
                    )}
                    <span className="truncate">
                      {hazardsError
                        ? hazardsError
                        : degradedSources.length > 0
                          ? `Feed failed (${degradedSources.map((s) => s.name).join(', ')})`
                          : 'Hazard data is out of date'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchHazards(true)}
                    className="underline font-semibold text-amber-200 hover:text-white cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {cooldownNotice && (
                <div
                  role="status"
                  className="pointer-events-auto max-w-full sm:max-w-md bg-slate-950/95 border border-cyan-500/50 text-cyan-100 px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 shadow-lg"
                >
                  <span className="truncate">{cooldownNotice}</span>
                  <button
                    type="button"
                    onClick={() => setCooldownNotice(null)}
                    aria-label="Dismiss cooldown notice"
                    className="text-slate-300 hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop Web Meteorologist Desk (Docked in Flex Column BELOW Map) */}
        {!compactLayout && (
          <MeteorologistPanel
            currentCity={currentCity}
            probeCoords={probeCoords}
            isCustomProbe={isCustomProbe}
            weather={weather}
            loadingWeather={loadingWeather}
            weatherError={weatherError}
            onRetryWeather={() => setWeatherRefreshNonce((n) => n + 1)}
            calibratedTimeOffsetMs={effectiveOffsetMs}
            nearbyHazard={nearestRegionalHazard}
            onSelectHazard={(hazard) => setSelectedHazard(hazard)}
            expanded={meteoExpanded}
            onToggleExpand={() => setMeteoExpanded((e) => !e)}
          />
        )}

        {/* Mobile & Tablet Bottom Sheet Drawer (Portrait & Landscape) */}
        {compactLayout && !bottomDockMinimized && mobileSheet !== 'none' && (
          <div
            data-tour-id={
              mobileSheet === 'lens'
                ? 'radar-lens'
                : mobileSheet === 'weather'
                  ? 'meteorologist-desk'
                  : undefined
            }
            className={`absolute inset-x-0 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[min(680px,calc(100%-24px))] md:border-x bottom-[56px] z-30 bg-slate-950/98 backdrop-blur-xl border-t border-slate-700/80 rounded-t-2xl shadow-2xl flex flex-col ${
              mobileSheet === 'lens'
                ? 'max-h-[min(45dvh,calc(100%-64px))]'
                : 'max-h-[min(58dvh,calc(100%-64px))]'
            }`}
            role="region"
            aria-label={
              mobileSheet === 'lens'
                ? 'Tactical Radar Lens controls'
                : mobileSheet === 'weather'
                  ? 'Meteorologist weather outlook'
                  : 'Cities in current view'
            }
          >
            <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 truncate">
                {mobileSheet === 'lens'
                  ? 'Radar Lens'
                  : mobileSheet === 'weather'
                    ? `${probeCoords?.label ?? 'Global'} · Weather`
                    : `In View (${visibleCityNames.length})`}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet('none')}
                aria-label="Minimize panel"
                className="min-w-[36px] min-h-[36px] -my-1 -mr-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <ChevronDown className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 select-text">
              {mobileSheet === 'lens' && (
                <div className="p-2.5">
                  <TacticalRadarLensContent
                    compact
                    probeCoords={probeCoords}
                    activeRadius={activeRadius}
                    onToggleRadius={handleToggleRadius}
                    onCenterFocus={() => {
                      handleCenterFocus();
                      setMobileSheet('none');
                    }}
                    onSeeAll={handleSeeAllCountries}
                    onZoomIn={() => sendMapCommand({ type: 'zoomIn' })}
                    onZoomOut={() => sendMapCommand({ type: 'zoomOut' })}
                    onLocateMe={handleRequestLocateMe}
                    locatingUser={locatingUser}
                    rulerActive={ruler.active}
                    hasRulerMeasurement={Boolean(ruler.pointA && ruler.pointB)}
                    onToggleRuler={handleToggleRuler}
                    nearbyThreats={nearby50Km}
                    onSelectHazard={handleSelectHazard}
                  />
                </div>
              )}

              {mobileSheet === 'weather' && (
                <MeteorologistContent
                  currentCity={currentCity}
                  probeCoords={probeCoords}
                  isCustomProbe={isCustomProbe}
                  weather={weather}
                  loadingWeather={loadingWeather}
                  weatherError={weatherError}
                  onRetryWeather={() => setWeatherRefreshNonce((n) => n + 1)}
                  calibratedTimeOffsetMs={effectiveOffsetMs}
                  nearbyHazard={nearestRegionalHazard}
                  onSelectHazard={handleSelectHazard}
                />
              )}

              {mobileSheet === 'cities' && (
                <div className="p-3">
                  <CitiesInViewList
                    visibleCityNames={visibleCityNames}
                    currentCity={currentCity}
                    hazards={visibleHazards}
                    calibratedTimeOffsetMs={effectiveOffsetMs}
                    onSelectCity={handleSelectCity}
                    scrollSpeed={billboardSpeed}
                    onChangeScrollSpeed={handleChangeBillboardSpeed}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile & Tablet Minimized Bottom Menu Handle (Portrait & Landscape) */}
        {compactLayout && bottomDockMinimized && (
          <div className="pointer-events-none absolute bottom-2 inset-x-0 z-30 flex justify-center pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              onClick={() => setBottomDockMinimized(false)}
              aria-expanded={false}
              aria-label="Open bottom radar panels"
              className="pointer-events-auto min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/60 text-slate-200 hover:text-cyan-300 shadow-xl backdrop-blur-md flex items-center gap-2 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              <ChevronUp className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Radar Lens · Weather · In View</span>
            </button>
          </div>
        )}

        {/* Mobile & Tablet Bottom Navigation Bar (Portrait & Landscape) */}
        {compactLayout && !bottomDockMinimized && (
          <nav
            aria-label="Mobile and tablet radar panels"
            className="shrink-0 relative h-[56px] pb-[env(safe-area-inset-bottom)] bg-slate-950/96 border-t border-slate-800 grid grid-cols-[1fr_1fr_1fr_auto] z-30"
          >
            <button
              type="button"
              onClick={() => {
                setMapSearchOpen(false);
                setLegendCollapseNonce((n) => n + 1);
                setMobileSheet((s) => (s === 'lens' ? 'none' : 'lens'));
              }}
              aria-expanded={mobileSheet === 'lens'}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                mobileSheet === 'lens' ? 'text-cyan-400 bg-slate-900/80' : 'text-slate-300'
              }`}
            >
              <Radar className="w-4 h-4" aria-hidden="true" />
              <span>{mobileSheet === 'lens' ? 'Minimize' : 'Radar Lens'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMapSearchOpen(false);
                setLegendCollapseNonce((n) => n + 1);
                setMobileSheet((s) => (s === 'weather' ? 'none' : 'weather'));
              }}
              aria-expanded={mobileSheet === 'weather'}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                mobileSheet === 'weather' ? 'text-cyan-400 bg-slate-900/80' : 'text-slate-300'
              }`}
            >
              <CloudSun className="w-4 h-4" aria-hidden="true" />
              <span>{weather ? `${weather.tempC}°C Weather` : 'Weather'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMapSearchOpen(false);
                setLegendCollapseNonce((n) => n + 1);
                setMobileSheet((s) => (s === 'cities' ? 'none' : 'cities'));
              }}
              aria-expanded={mobileSheet === 'cities'}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                mobileSheet === 'cities' ? 'text-cyan-400 bg-slate-900/80' : 'text-slate-300'
              }`}
            >
              <Globe2 className="w-4 h-4" aria-hidden="true" />
              <span>In View ({visibleCityNames.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileSheet('none');
                setBottomDockMinimized(true);
              }}
              aria-label="Minimize bottom menu bar"
              title="Minimize bottom menu"
              className="w-10 min-h-[44px] border-l border-slate-800/80 flex items-center justify-center text-slate-400 hover:text-cyan-300 hover:bg-slate-900/70 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </main>

      <SidebarDrawer
        open={sidebarOpen}
        onClose={handleCloseSidebar}
        currentCity={currentCity}
        onSelectCity={handleSelectCity}
        onSelectGlobalPlace={handleSelectGlobalPlace}
        onSelectHazard={(hazard) => {
          setSelectedHazard(hazard);
          setLayers((prev) =>
            prev[hazard.categoryGroup] ? prev : { ...prev, [hazard.categoryGroup]: true }
          );
          setCurrentCity(null);
          setProbeCoords({ lat: hazard.lat, lng: hazard.lng, label: hazard.title });
          setIsCustomProbe(true);
          setMapSearchOpen(false);
          sendMapCommand({
            type: 'focus',
            lat: hazard.lat,
            lng: hazard.lng,
            zoom: viewMode === '3D' ? 4.8 : 8.5,
          });
          if (detectCompactLayout()) setSidebarOpen(false);
        }}
        onFocusHazardLocation={handleFocusHazardLocation}
        onLocateMe={handleRequestLocateMe}
        locatingUser={locatingUser}
        onResetApp={handleResetApp}
        resetNonce={resetNonce}
        layers={layers}
        onToggleLayer={handleToggleLayer}
        hazards={hazards}
        sources={sources}
        hazardsUpdatedAt={hazardsUpdatedAt}
        isHazardsStale={isHazardsStale}
        hazardsError={hazardsError}
        cooldownNotice={cooldownNotice}
        configStatus={configStatus}
        usgsFeed={usgsFeed}
        onChangeUsgsFeed={setUsgsFeed}
        minMag={minMag}
        onChangeMinMag={setMinMag}
        refreshIntervalMin={hazardRefreshMin}
        onChangeRefreshIntervalMin={setHazardRefreshMin}
        onRefreshFeeds={() => void fetchHazards(true)}
        loadingHazards={loadingHazards}
        isAutoSyncedTime={isAutoSyncedTime}
        calibratedTimeOffsetMs={effectiveOffsetMs}
        timeInputValue={timeInputValue}
        onTimeInputChange={handleTimeInputChange}
        onSyncDeviceClock={handleSyncDeviceClock}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        fontFamily={fontFamily}
        onChangeFontFamily={setFontFamily}
        theme={theme}
        onChangeTheme={setTheme}
        billboardSpeed={billboardSpeed}
        onChangeBillboardSpeed={handleChangeBillboardSpeed}
        onOpenAbout={() => setAboutOpen(true)}
      />

      <DisasterModal
        hazard={selectedHazard}
        onClose={handleCloseHazard}
        onFocusOnMap={(hazard) => {
          setCurrentCity(null);
          setProbeCoords({ lat: hazard.lat, lng: hazard.lng, label: hazard.title });
          setIsCustomProbe(true);
          setMapSearchOpen(false);
          sendMapCommand({ type: 'focus', lat: hazard.lat, lng: hazard.lng, zoom: 7 });
        }}
      />

      <AboutDisclaimerModal
        open={aboutOpen}
        onClose={handleCloseAbout}
        localAck={localAck}
        onAcknowledgeAndClose={handleAcknowledgeInAboutModal}
      />

      <AuthGateModal
        open={!isGateCleared}
        savingAck={savingAck}
        onAcknowledgeAndContinue={handleAcknowledgeAndContinue}
        onOpenFullDisclaimer={() => setAboutOpen(true)}
      />

      <LocationPromptModal
        open={isGateCleared && locationConsentMode !== 'closed'}
        mode={locationConsentMode === 'closed' ? 'locateMe' : locationConsentMode}
        locatingUser={locatingUser}
        onAllowLocate={handleAllowLocationConsent}
        onDismiss={handleDismissLocationConsent}
      />

      <ExitConfirmModal
        open={exitConfirmOpen}
        cleared={exitCleared}
        countdownSec={exitCountdownSec}
        userLocation={userLocation}
        probeCoords={probeCoords}
        ruler={ruler}
        onCancel={() => {
          if (!exitCleared) setExitConfirmOpen(false);
        }}
        onConfirmClearAndExit={handleConfirmExitAndClearData}
      />

      <QuickGuideTour
        open={isGateCleared && locationConsentMode === 'closed' && helpTourOpen}
        onTargetChange={handleTourTargetChange}
        onClose={() => {
          setHelpTourOpen(false);
          handleTourTargetChange(null);
        }}
      />
    </div>
  );
}

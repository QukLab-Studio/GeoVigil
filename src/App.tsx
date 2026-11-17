import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ChevronDown, CloudSun, Globe2, LocateFixed, GeoVigil, Ruler, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AboutDisclaimerModal from './components/AboutDisclaimerModal';
import AuthGateModal from './components/AuthGateModal';
import CitiesInViewRibbon, { CitiesInViewList } from './components/CitiesInViewRibbon';
import DisasterLegend from './components/DisasterLegend';
import DisasterModal from './components/DisasterModal';
import HeaderBar from './components/HeaderBar';
import LocationPromptModal, {
  type LocationConsentContext,
} from './components/LocationPromptModal';
import MapCitySearchBox from './components/MapCitySearchBox';
import MeteorologistPanel, { MeteorologistContent } from './components/MeteorologistPanel';
import GeoVigilMap, { type MapActionCommand } from './components/GeoVigilMap';
import SidebarDrawer from './components/SidebarDrawer';
import TacticalGeoVigilHud, { TacticalGeoVigilLensContent } from './components/TacticalGeoVigilHud';
import {
  ALL_CITIES,
  computeBearingDeg,
  findHazardsNear,
  formatCardinal,
  haversineKm,
} from './data/regions';
import {
  DISCLAIMER_VERSION,
  LOCAL_DISCLAIMER_VERSION,
  type LocalAccountabilityState,
  type UserAccountabilityState,
  clearLocalAccountabilityState,
  deleteUserAccountAndData,
  fetchUserAccountabilityRecord,
  formatFirebaseAuthError,
  loadLocalAccountabilityState,
  saveLocalAccountabilityState,
  saveUserAccountabilityRecord,
} from './lib/accountability';
import { auth, googleProvider } from './lib/firebase';
import {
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
} from './types/GeoVigil';

type MobileSheet = 'none' | 'lens' | 'weather' | 'cities';

const PREFS_STORAGE_KEY = 'GeoVigil_ui_prefs_v1';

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
  theme?: ThemeMode;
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

function formatUtcClock(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} UTC`;
}

function formatDeviceLocalClock(ms: number): string {
  const d = new Date(ms);
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    }).format(d);
  } catch {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }
}

export default function App() {
  const [initialPrefs] = useState<StoredUiPrefs>(() => loadUiPrefs());

  const [fontSize, setFontSize] = useState<FontScale>(() => initialPrefs.fontSize ?? 'md');
  const [fontFamily, setFontFamily] = useState<FontFamilyChoice>(
    () => initialPrefs.fontFamily ?? 'inter'
  );
  const [hudMinimized, setHudMinimized] = useState<boolean>(
    () => initialPrefs.hudMinimized ?? true
  );
  const [theme, setTheme] = useState<ThemeMode>(() => initialPrefs.theme ?? 'dark');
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
  const [locationNotice, setLocationNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null
  );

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
  const [utcClockText, setUtcClockText] = useState(() => formatUtcClock(Date.now()));
  const [deviceLocalTimeText, setDeviceLocalTimeText] = useState(() =>
    formatDeviceLocalClock(Date.now())
  );

  const [usgsFeed, setUsgsFeed] = useState('24h');
  const [minMag, setMinMag] = useState(4.5);
  const [hazardRefreshMin, setHazardRefreshMin] = useState<HazardRefreshMinutes>(() => {
    const val = initialPrefs.hazardRefreshMin;
    return val === 1 || val === 5 || val === 10 || val === 15 ? val : 5;
  });
  const [hazards, setHazards] = useState<HazardEvent[]>([]);
  const [sources, setSources] = useState<FeedSourceStatus[]>([]);
  const [configStatus, setConfigStatus] = useState<ConfigStatusResponse | null>(null);
  const [loadingHazards, setLoadingHazards] = useState(true);
  const [hazardsError, setHazardsError] = useState<string | null>(null);

  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherRefreshNonce, setWeatherRefreshNonce] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);
  const [mapSearchOpen, setMapSearchOpen] = useState(false);
  const [mapSearchNonce, setMapSearchNonce] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [localAck, setLocalAck] = useState<LocalAccountabilityState | null>(() =>
    loadLocalAccountabilityState()
  );
  const [locationConsentMode, setLocationConsentMode] = useState<
    'closed' | LocationConsentContext
  >('startup');
  const [meteoExpanded, setMeteoExpanded] = useState(true);
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>('none');
  const [selectedHazard, setSelectedHazard] = useState<HazardEvent | null>(null);
  const [visibleCityNames, setVisibleCityNames] = useState<string[]>(() =>
    ALL_CITIES.map((c) => c.name)
  );

  // Optional Firebase Auth, Cloud Accountability & Account Deletion State
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accountabilityRecord, setAccountabilityRecord] = useState<UserAccountabilityState | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [savingAck, setSavingAck] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [quotaUpgradeUrl, setQuotaUpgradeUrl] = useState<string | null>(null);
  const pendingAutoAckRef = useRef(false);

  const commandIdRef = useRef(1);
  const [mapCommand, setMapCommand] = useState<MapActionCommand | null>(null);

  const sendMapCommand = useCallback((cmd: Omit<MapActionCommand, 'id'>) => {
    commandIdRef.current += 1;
    setMapCommand({ ...cmd, id: commandIdRef.current });
  }, []);

  const handleCloseSidebar = useCallback(() => setSidebarOpen(false), []);
  const handleCloseAbout = useCallback(() => setAboutOpen(false), []);
  const handleCloseHazard = useCallback(() => setSelectedHazard(null), []);

  const loadAccountabilityForUser = useCallback(async (user: User, autoAcknowledge: boolean) => {
    setAuthError(null);
    setQuotaUpgradeUrl(null);
    try {
      const existing = await fetchUserAccountabilityRecord(user.uid);
      const upToDate =
        existing !== null &&
        existing.acknowledged &&
        existing.disclaimerVersion === DISCLAIMER_VERSION;

      if (!upToDate && autoAcknowledge && user.emailVerified) {
        const saved = await saveUserAccountabilityRecord(user, existing);
        setAccountabilityRecord(saved);
      } else {
        setAccountabilityRecord(existing);
      }
    } catch (err) {
      const parsed = formatFirebaseAuthError(err);
      setAuthError(parsed.message);
      setQuotaUpgradeUrl(parsed.quotaUpgradeUrl ?? null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setAuthUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        pendingAutoAckRef.current = false;
        setAccountabilityRecord(null);
        return;
      }

      if (!nextUser.emailVerified) {
        setAccountabilityRecord(null);
        return;
      }

      const localConfirmed = Boolean(loadLocalAccountabilityState()?.acknowledged);
      const shouldAutoAck = pendingAutoAckRef.current || localConfirmed;
      pendingAutoAckRef.current = false;
      void loadAccountabilityForUser(nextUser, shouldAutoAck);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadAccountabilityForUser]);

  const handleOptionalGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    setDeleteError(null);
    setQuotaUpgradeUrl(null);
    pendingAutoAckRef.current = Boolean(loadLocalAccountabilityState()?.acknowledged);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      pendingAutoAckRef.current = false;
      const parsed = formatFirebaseAuthError(err);
      setAuthError(parsed.message);
      setQuotaUpgradeUrl(parsed.quotaUpgradeUrl ?? null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleAcknowledgeAndContinue = useCallback(async () => {
    setSavingAck(true);
    setAuthError(null);
    setQuotaUpgradeUrl(null);
    try {
      const savedLocal = saveLocalAccountabilityState();
      setLocalAck(savedLocal);

      const current = auth.currentUser;
      if (current && current.emailVerified) {
        try {
          const saved = await saveUserAccountabilityRecord(current, accountabilityRecord);
          setAccountabilityRecord(saved);
        } catch {
          // Local acknowledgment already persisted cleanly; do not block map entry if cloud sync fails
        }
      }
    } finally {
      setSavingAck(false);
    }
  }, [accountabilityRecord]);

  const handleSignOutUser = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    setDeleteError(null);
    try {
      await signOut(auth);
      setAccountabilityRecord(null);
    } catch (err) {
      const parsed = formatFirebaseAuthError(err);
      setAuthError(parsed.message);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleExitApp = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    setDeleteError(null);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // Non-fatal; clear local session regardless
    } finally {
      clearLocalAccountabilityState();
      setLocalAck(null);
      setAccountabilityRecord(null);
      setSidebarOpen(false);
      setAboutOpen(false);
      setUserLocation(null);
      setLocationConsentMode('startup');
      setAuthBusy(false);
    }
  }, []);

  const handleDeleteAccountAndData = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      await deleteUserAccountAndData(current);
      clearLocalAccountabilityState();
      setLocalAck(null);
      setAccountabilityRecord(null);
      setAuthUser(null);
      setSidebarOpen(false);
      setAboutOpen(false);
      setUserLocation(null);
      setLocationConsentMode('startup');
    } catch (err) {
      const parsed = formatFirebaseAuthError(err);
      setDeleteError(parsed.message);
    } finally {
      setDeletingAccount(false);
    }
  }, []);

  const hasValidLocalAck = Boolean(
    localAck?.acknowledged && localAck.version === LOCAL_DISCLAIMER_VERSION
  );
  const isCloudAccountabilityVerified = Boolean(
    authReady &&
      authUser &&
      authUser.emailVerified &&
      accountabilityRecord &&
      accountabilityRecord.acknowledged &&
      accountabilityRecord.disclaimerVersion === DISCLAIMER_VERSION
  );
  const isGateCleared = hasValidLocalAck || isCloudAccountabilityVerified;

  const handleAcknowledgeInAboutModal = useCallback(() => {
    setAboutOpen(false);
    const current = auth.currentUser;
    if (current && current.emailVerified && accountabilityRecord?.acknowledged) {
      void saveUserAccountabilityRecord(current, accountabilityRecord)
        .then((saved) => setAccountabilityRecord(saved))
        .catch(() => {
          // Non-fatal silent refresh on re-acknowledgment
        });
    }
  }, [accountabilityRecord]);

  // Apply and persist UI theme, typography, HUD & billboard preferences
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
          theme,
          billboardSpeed,
          hazardRefreshMin,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [fontSize, fontFamily, hudMinimized, theme, billboardSpeed, hazardRefreshMin]);

  // Continuously auto-sync UTC + Device Local Clock
  useEffect(() => {
    const update = () => {
      const targetMs = Date.now() + (isAutoSyncedTime ? 0 : calibratedTimeOffsetMs);
      setUtcClockText(formatUtcClock(targetMs));
      setDeviceLocalTimeText(formatDeviceLocalClock(targetMs));
      if (isAutoSyncedTime) {
        const nextMinuteStr = formatDatetimeLocalValue(targetMs);
        setTimeInputValue((prev) => (prev === nextMinuteStr ? prev : nextMinuteStr));
      }
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [isAutoSyncedTime, calibratedTimeOffsetMs]);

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

  // Fetch live global hazards via backend proxy (or automatic public-feed fallback on static hosts)
  const fetchHazards = useCallback(
    async (forceRefresh = false) => {
      setLoadingHazards(true);
      setHazardsError(null);
      try {
        const data = await fetchTelemetryHazards(usgsFeed, minMag, forceRefresh);
        setHazards(data.events ?? []);
        setSources(data.sources ?? []);
      } catch (err) {
        setHazardsError(err instanceof Error ? err.message : 'Unable to reach live hazard feeds');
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
      void fetchHazards(true);
    }, intervalMs);
    return () => window.clearInterval(interval);
  }, [fetchHazards, hazardRefreshMin]);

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
        setWeatherError(err instanceof Error ? err.message : 'Weather feed unavailable');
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
      if (window.innerWidth < 768) {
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
      if (window.innerWidth < 768) {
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
      if (window.innerWidth < 768) {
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
      setIsCustomProbe(true);
      setMapSearchOpen(false);

      const targetZoom =
        source === 'gps'
          ? viewMode === '3D'
            ? 6.2
            : 13.5
          : viewMode === '3D'
            ? 5.0
            : 11;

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

      if (window.innerWidth < 768) {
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
      } catch {
        window.clearTimeout(abortTimer);
        setLocatingUser(false);
        setLocationNotice({
          tone: 'err',
          text: 'Unable to determine your location right now. Please allow location access or search your city.',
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
    if (!locationNotice) return;
    const t = window.setTimeout(() => setLocationNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [locationNotice]);

  // Distance Ruler A->B state transitions (Left-click cancels once placed)
  const handleToggleRuler = useCallback(() => {
    setRuler((prev) => {
      if (prev.active || prev.pointA || prev.pointB) {
        return { active: false, pointA: null, pointB: null };
      }
      return { active: true, pointA: null, pointB: null };
    });
    if (window.innerWidth < 768) {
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
    setMeteoExpanded(true);
    setSidebarOpen(false);
    setAboutOpen(false);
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
      if (window.innerWidth < 768) {
        setSidebarOpen(false);
        setMobileSheet('none');
      }
    },
    [sendMapCommand, viewMode]
  );

  const handleSeeAllCountries = useCallback(() => {
    setLocationNotice(null);
    setMobileSheet('none');
    setMapSearchOpen(true);
    setMapSearchNonce((n) => n + 1);
    sendMapCommand({ type: 'seeAll' });
  }, [sendMapCommand]);

  const handleToggleMapSearch = useCallback(() => {
    setMapSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        setMapSearchNonce((n) => n + 1);
        if (window.innerWidth < 768) {
          setMobileSheet('none');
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
    const wasStartup = locationConsentMode === 'startup';
    setLocationConsentMode('closed');
    if (wasStartup) {
      setMapSearchOpen(true);
      setMapSearchNonce((n) => n + 1);
    }
  }, [locationConsentMode]);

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

  return (
    <div className="app-shell-root h-[100dvh] w-full flex flex-col bg-[#070a12] text-slate-100 overflow-hidden select-none">
      <HeaderBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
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
        deviceLocalTimeText={deviceLocalTimeText}
        timeInputValue={timeInputValue}
        onTimeInputChange={handleTimeInputChange}
        onSyncDeviceClock={handleSyncDeviceClock}
        utcClockText={utcClockText}
        sources={sources}
        loadingHazards={loadingHazards}
        onOpenAbout={() => setAboutOpen(true)}
        signedInEmail={authUser?.email ?? null}
        onExitApp={() => void handleExitApp()}
      />

      <main className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
        {/* Interactive Map Stage (WebGL MapLibre + Deck.gl, or Automatic Leaflet Fallback) */}
        <div className="flex-1 min-h-0 relative overflow-hidden">
          <GeoVigilMap
            currentCity={currentCity}
            probeCoords={probeCoords}
            userLocation={userLocation}
            theme={theme}
            viewMode={viewMode}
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
            onSelectHazard={(hazard) => setSelectedHazard(hazard)}
            onVisibleCitiesChange={setVisibleCityNames}
          />

          <CitiesInViewRibbon
            visibleCityNames={visibleCityNames}
            currentCity={currentCity}
            hazards={visibleHazards}
            calibratedTimeOffsetMs={effectiveOffsetMs}
            onSelectCity={handleSelectCity}
            scrollSpeed={billboardSpeed}
            onChangeScrollSpeed={(s) => setBillboardSpeed(Math.max(1, Math.min(15, s)))}
            hudMinimized={hudMinimized}
          />

          {/* Desktop Right-Side Rail: GeoVigil Lens HUD + Collapsible Disaster Legend */}
          <div className="hidden md:flex flex-col items-end gap-2 absolute top-3.5 right-3.5 z-30 pointer-events-none max-h-[calc(100%-122px)] overflow-y-auto no-scrollbar">
            <TacticalGeoVigilHud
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
              onSelectHazard={(hazard) => setSelectedHazard(hazard)}
              onFocusHazardLocation={handleFocusHazardLocation}
              defaultExpanded={false}
              resetNonce={resetNonce}
            />
          </div>

          {/* Mobile Right-Side Collapsible Disaster Legend */}
          <div className="md:hidden absolute top-[54px] right-2 z-30 pointer-events-none">
            <DisasterLegend
              layers={layers}
              onToggleLayer={handleToggleLayer}
              hazards={hazards}
              onSelectHazard={(hazard) => setSelectedHazard(hazard)}
              onFocusHazardLocation={handleFocusHazardLocation}
              defaultExpanded={false}
              compactMobile={true}
              resetNonce={resetNonce}
            />
          </div>

          {/* Floating Main Map City Search Box (opens after every See All press) */}
          <MapCitySearchBox
            open={mapSearchOpen}
            focusNonce={mapSearchNonce}
            hazards={visibleHazards}
            calibratedTimeOffsetMs={effectiveOffsetMs}
            onClose={() => setMapSearchOpen(false)}
            onSelectCity={handleSelectCity}
            onSelectGlobalPlace={handleSelectGlobalPlace}
          />

          {/* Distance Ruler A->B Live Readout Banner */}
          {(ruler.active || ruler.pointA || ruler.pointB) && (
            <div
              role="status"
              className="absolute top-12 sm:top-16 left-1/2 -translate-x-1/2 z-30 max-w-[94%] px-3 py-1.5 rounded-lg bg-slate-950/95 border border-amber-500/70 text-xs font-mono-tabular text-amber-100 shadow-xl backdrop-blur-md flex items-center gap-2.5"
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
              className={`absolute ${
                ruler.active || ruler.pointA || ruler.pointB ? 'top-24 sm:top-28' : 'top-12 sm:top-16'
              } left-1/2 -translate-x-1/2 z-30 max-w-sm px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 shadow-xl backdrop-blur-md ${
                locationNotice.tone === 'ok'
                  ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-100'
                  : 'bg-rose-950/90 border-rose-500/50 text-rose-100'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{locationNotice.text}</span>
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

          {hazardsError && (
            <div
              role="status"
              className="absolute top-16 left-3.5 z-20 max-w-sm bg-amber-950/90 border border-amber-500/50 text-amber-100 px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-3 shadow-lg"
            >
              <span>Feed sync warning: {hazardsError}</span>
              <button
                type="button"
                onClick={() => void fetchHazards(true)}
                className="underline font-semibold text-amber-200 hover:text-white cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Desktop Meteorologist Desk (Docked in Flex Column BELOW Map) */}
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

        {/* Mobile Bottom Sheet Drawer (Optimized Compact Pop Box) */}
        {mobileSheet !== 'none' && (
          <div
            className={`md:hidden absolute inset-x-0 bottom-[56px] z-30 bg-slate-950/98 backdrop-blur-xl border-t border-slate-700/80 rounded-t-2xl shadow-2xl flex flex-col ${
              mobileSheet === 'lens' ? 'max-h-[45dvh]' : 'max-h-[58dvh]'
            }`}
            role="region"
            aria-label={
              mobileSheet === 'lens'
                ? 'Tactical GeoVigil Lens controls'
                : mobileSheet === 'weather'
                  ? 'Meteorologist weather outlook'
                  : 'Cities in current view'
            }
          >
            <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-400 truncate">
                {mobileSheet === 'lens'
                  ? 'GeoVigil Lens'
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
                  <TacticalGeoVigilLensContent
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
                    onSelectHazard={(hazard) => setSelectedHazard(hazard)}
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
                  onSelectHazard={(hazard) => setSelectedHazard(hazard)}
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
                    onChangeScrollSpeed={(s) => setBillboardSpeed(Math.max(1, Math.min(15, s)))}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Ergonomic Thumb-Zone Navigation Bar */}
        <nav
          aria-label="Mobile GeoVigil panels"
          className="md:hidden shrink-0 h-[56px] pb-[env(safe-area-inset-bottom)] bg-slate-950/96 border-t border-slate-800 grid grid-cols-3 z-30"
        >
          <button
            type="button"
            onClick={() => setMobileSheet((s) => (s === 'lens' ? 'none' : 'lens'))}
            aria-expanded={mobileSheet === 'lens'}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              mobileSheet === 'lens' ? 'text-cyan-400 bg-slate-900/80' : 'text-slate-300'
            }`}
          >
            <GeoVigil className="w-4 h-4" aria-hidden="true" />
            <span>{mobileSheet === 'lens' ? 'Minimize' : 'GeoVigil Lens'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileSheet((s) => (s === 'weather' ? 'none' : 'weather'))}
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
            onClick={() => setMobileSheet((s) => (s === 'cities' ? 'none' : 'cities'))}
            aria-expanded={mobileSheet === 'cities'}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
              mobileSheet === 'cities' ? 'text-cyan-400 bg-slate-900/80' : 'text-slate-300'
            }`}
          >
            <Globe2 className="w-4 h-4" aria-hidden="true" />
            <span>In View ({visibleCityNames.length})</span>
          </button>
        </nav>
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
          if (window.innerWidth < 768) setSidebarOpen(false);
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
        deviceLocalTimeText={deviceLocalTimeText}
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
        onChangeBillboardSpeed={(s) => setBillboardSpeed(Math.max(1, Math.min(15, s)))}
        onOpenAbout={() => setAboutOpen(true)}
        userEmail={authUser?.email ?? null}
        accountabilityRecord={accountabilityRecord}
        onSignOut={() => void handleSignOutUser()}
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
        userEmail={authUser?.email ?? null}
        emailVerified={Boolean(authUser?.emailVerified)}
        accountabilityRecord={accountabilityRecord}
        localAck={localAck}
        authBusy={authBusy}
        authError={authError}
        deletingAccount={deletingAccount}
        deleteError={deleteError}
        onGoogleSignIn={handleOptionalGoogleSignIn}
        onAcknowledgeAndClose={handleAcknowledgeInAboutModal}
        onSignOut={() => void handleSignOutUser()}
        onDeleteAccount={handleDeleteAccountAndData}
      />

      <AuthGateModal
        open={!isGateCleared}
        authReady={authReady}
        user={authUser}
        savingAck={savingAck}
        authError={authError}
        quotaUpgradeUrl={quotaUpgradeUrl}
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
    </div>
  );
}

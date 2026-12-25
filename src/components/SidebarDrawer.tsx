import {
  AlertTriangle,
  ChevronDown,
  Clock,
  Crosshair,
  Globe,
  Info,
  Loader2,
  LocateFixed,
  Mail,
  MapPin,
  Moon,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sun,
  Type,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTACT_EMAIL,
  DEVELOPER_NAME,
  EFFECTIVE_DATE,
  INDEPENDENCE_STATEMENT,
  LIABILITY_STATEMENT,
  PRIVACY_POLICY_URL,
  PUBLISHER_NAME,
  TERMS_URL,
} from '../lib/accountability';
import { CONNECTION_ERROR_MESSAGE, fetchTelemetryGeocode } from '../lib/telemetryClient';
import type {
  CityHub,
  ConfigStatusResponse,
  FeedSourceStatus,
  FontFamilyChoice,
  FontScale,
  GeocodeResult,
  HazardEvent,
  HazardRefreshMinutes,
  LayerVisibility,
  ThemeMode,
} from '../types/radar';
import { SIDEBAR_ACTIVE_FEED_SUMMARY } from '../data/attributions';
import { REGIONS_DATA, findHazardsNear, getCityLocalTime } from '../data/regions';

interface SidebarDrawerProps {
  open: boolean;
  onClose: () => void;
  currentCity: CityHub | null;
  onSelectCity: (city: CityHub) => void;
  onSelectGlobalPlace: (place: GeocodeResult) => void;
  onSelectHazard: (hazard: HazardEvent) => void;
  onFocusHazardLocation: (hazard: HazardEvent) => void;
  onLocateMe: () => void;
  locatingUser: boolean;
  onResetApp: () => void;
  resetNonce?: number;
  layers: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  hazards: HazardEvent[];
  sources: FeedSourceStatus[];
  hazardsUpdatedAt?: string | null;
  isHazardsStale?: boolean;
  hazardsError?: string | null;
  cooldownNotice?: string | null;
  configStatus: ConfigStatusResponse | null;
  usgsFeed: string;
  onChangeUsgsFeed: (feed: string) => void;
  minMag: number;
  onChangeMinMag: (mag: number) => void;
  refreshIntervalMin: HazardRefreshMinutes;
  onChangeRefreshIntervalMin: (minutes: HazardRefreshMinutes) => void;
  onRefreshFeeds: () => void;
  loadingHazards: boolean;
  isAutoSyncedTime: boolean;
  calibratedTimeOffsetMs: number;
  timeInputValue: string;
  onTimeInputChange: (value: string) => void;
  onSyncDeviceClock: () => void;
  fontSize: FontScale;
  onChangeFontSize: (scale: FontScale) => void;
  fontFamily: FontFamilyChoice;
  onChangeFontFamily: (family: FontFamilyChoice) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  billboardSpeed: number;
  onChangeBillboardSpeed: (speed: number) => void;
  onOpenAbout: () => void;
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FONT_SIZE_OPTIONS: Array<{ id: FontScale; label: string }> = [
  { id: 'sm', label: 'Small' },
  { id: 'md', label: 'Default' },
  { id: 'lg', label: 'Large' },
  { id: 'xl', label: 'XL' },
];

const FONT_FAMILY_OPTIONS: Array<{ id: FontFamilyChoice; label: string }> = [
  { id: 'inter', label: 'Inter' },
  { id: 'system', label: 'System' },
  { id: 'mono', label: 'Mono' },
  { id: 'serif', label: 'Serif' },
];

const REFRESH_INTERVAL_OPTIONS: HazardRefreshMinutes[] = [1, 5, 10, 15];

function getEventsForSource(srcId: string, hazards: HazardEvent[]): HazardEvent[] {
  switch (srcId) {
    case 'usgs':
      return hazards.filter((h) => h.sourceTone === 'usgs');
    case 'gdacs':
      return hazards.filter((h) => h.sourceTone === 'gdacs' || (h.sourceTone === 'eonet' && h.categoryGroup === 'disasters'));
    case 'tsunami':
      return hazards.filter((h) => h.sourceTone === 'noaa' || /tsunami/i.test(h.category));
    case 'fires':
      return hazards.filter((h) => h.sourceTone === 'eonet' && h.categoryGroup === 'fires');
    case 'security':
      return hazards.filter((h) => h.categoryGroup === 'security');
    default:
      return [];
  }
}

export default function SidebarDrawer({
  open,
  onClose,
  currentCity,
  onSelectCity,
  onSelectGlobalPlace,
  onSelectHazard,
  onFocusHazardLocation,
  onLocateMe,
  locatingUser,
  onResetApp,
  resetNonce = 0,
  layers,
  onToggleLayer,
  hazards,
  sources,
  hazardsUpdatedAt = null,
  isHazardsStale = false,
  hazardsError = null,
  cooldownNotice = null,
  configStatus,
  usgsFeed,
  onChangeUsgsFeed,
  minMag,
  onChangeMinMag,
  refreshIntervalMin,
  onChangeRefreshIntervalMin,
  onRefreshFeeds,
  loadingHazards,
  isAutoSyncedTime,
  calibratedTimeOffsetMs,
  timeInputValue,
  onTimeInputChange,
  onSyncDeviceClock,
  fontSize,
  onChangeFontSize,
  fontFamily,
  onChangeFontFamily,
  theme,
  onChangeTheme,
  billboardSpeed,
  onChangeBillboardSpeed,
  onOpenAbout,
}: SidebarDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [globalResults, setGlobalResults] = useState<GeocodeResult[]>([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const [globalSearchError, setGlobalSearchError] = useState<string | null>(null);
  const [geocodeRetryNonce, setGeocodeRetryNonce] = useState(0);
  const [expandedRegions, setExpandedRegions] = useState<Record<string, boolean>>({});
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (resetNonce > 0) {
      setExpandedRegions({});
      setExpandedSources({});
    }
  }, [resetNonce]);

  useEffect(() => {
    if (!open) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      setExpandedRegions({});
      setExpandedSources({});
      setSearchQuery('');
    }
  }, [open]);

  // CRITICAL: Only depend on [open] so 1-second clock re-renders NEVER steal focus back to the X button!
  useEffect(() => {
    if (!open) return;
    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const rawTrimmed = searchQuery.trim();
  const normalizedQuery = useMemo(() => normalizeSearchText(searchQuery), [searchQuery]);
  const queryTokens = useMemo(
    () => (normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : []),
    [normalizedQuery]
  );

  // Debounced global location search via backend /api/geocode proxy
  useEffect(() => {
    if (rawTrimmed.length < 2) {
      setGlobalResults([]);
      setSearchingGlobal(false);
      setGlobalSearchError(null);
      return;
    }

    const controller = new AbortController();
    setSearchingGlobal(true);
    setGlobalSearchError(null);

    const timer = window.setTimeout(() => {
      fetchTelemetryGeocode(rawTrimmed, controller.signal)
        .then((results) => {
          setGlobalResults(results);
          setSearchingGlobal(false);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setGlobalSearchError(err instanceof Error ? err.message : CONNECTION_ERROR_MESSAGE);
          setSearchingGlobal(false);
        });
    }, 260);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [rawTrimmed, geocodeRetryNonce]);

  const filteredRegions = useMemo(() => {
    const entries = Object.entries(REGIONS_DATA);
    if (!normalizedQuery) return entries;

    return entries
      .map(([regionName, group]) => {
        const regionNorm = normalizeSearchText(regionName);
        const regionMatches = queryTokens.every((tok) => regionNorm.includes(tok));
        const capitals = regionMatches
          ? group.capitals
          : group.capitals.filter((c) => {
              const haystack = normalizeSearchText(
                `${c.name} ${c.country} ${c.regionName} ${c.localNews}`
              );
              return queryTokens.every((tok) => haystack.includes(tok));
            });
        return [regionName, { ...group, capitals }] as const;
      })
      .filter(([, group]) => group.capitals.length > 0);
  }, [normalizedQuery, queryTokens]);

  const matchingHazards = useMemo(() => {
    if (rawTrimmed.length < 2) return [];
    return hazards
      .filter((h) => {
        const haystack = normalizeSearchText(
          `${h.title} ${h.category} ${h.source} ${h.severity} ${h.desc}`
        );
        return queryTokens.every((tok) => haystack.includes(tok));
      })
      .slice(0, 5);
  }, [hazards, rawTrimmed.length, queryTokens]);

  const totalDisplayedCities = useMemo(
    () => filteredRegions.reduce((sum, [, g]) => sum + g.capitals.length, 0),
    [filteredRegions]
  );

  const [drawerNowMs, setDrawerNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setDrawerNowMs(Date.now());
    const id = window.setInterval(() => setDrawerNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  const calibSummary = useMemo(() => {
    const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Device Time';
    const offsetMin = -new Date().getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const hrs = Math.floor(Math.abs(offsetMin) / 60);
    const mins = Math.abs(offsetMin) % 60;
    const utcStr = `UTC${sign}${hrs}${mins > 0 ? `:${String(mins).padStart(2, '0')}` : ''}`;
    if (isAutoSyncedTime || Math.abs(calibratedTimeOffsetMs) < 1500) {
      let localStr: string;
      try {
        localStr = new Intl.DateTimeFormat(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZoneName: 'short',
        }).format(new Date(drawerNowMs));
      } catch {
        localStr = new Date(drawerNowMs).toTimeString().slice(0, 8);
      }
      return `${utcStr} · ${tzName} · Auto-Synced (${localStr})`;
    }
    const deltaHrs = (calibratedTimeOffsetMs / 3600000).toFixed(1);
    return `${utcStr} · Manual calibration (${Number(deltaHrs) >= 0 ? '+' : ''}${deltaHrs}h offset)`;
  }, [isAutoSyncedTime, calibratedTimeOffsetMs, drawerNowMs]);

  const toggleRegion = (name: string) => {
    setExpandedRegions((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleSource = (sourceId: string) => {
    setExpandedSources((prev) => ({ ...prev, [sourceId]: !prev[sourceId] }));
  };

  const handleExpandAllRegions = () => {
    const next: Record<string, boolean> = {};
    for (const regionName of Object.keys(REGIONS_DATA)) {
      next[regionName] = true;
    }
    setExpandedRegions(next);
  };

  const handleCollapseAllRegions = () => {
    const next: Record<string, boolean> = {};
    for (const regionName of Object.keys(REGIONS_DATA)) {
      next[regionName] = false;
    }
    setExpandedRegions(next);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const firstCity = filteredRegions[0]?.[1].capitals[0];
    if (firstCity) {
      onSelectCity(firstCity);
      return;
    }
    if (globalResults[0]) {
      onSelectGlobalPlace(globalResults[0]);
      return;
    }
    if (matchingHazards[0]) {
      onSelectHazard(matchingHazards[0]);
    }
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[1px] z-40"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        id="sidebarDrawer"
        data-tour-id="sidebar-drawer"
        aria-label="GeoVigil Console Settings"
        aria-hidden={!open}
        className={`fixed top-0 bottom-0 left-0 w-full max-w-[375px] bg-slate-950/98 backdrop-blur-xl border-r border-slate-800 z-50 flex flex-col shadow-2xl transition-transform duration-200 ease-out select-text ${
          open ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-sm font-bold text-white tracking-wide">
            GeoVigil Settings &amp; Search
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings drawer"
            className="min-w-[42px] min-h-[42px] -mr-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* Quick Location Search + One-Click Locate Me */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="citySearchInput" className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Global Location &amp; Search
              </label>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onResetApp}
                  title="Reset view back to default full world map"
                  className="px-2 py-1 rounded-md bg-slate-900 border border-slate-700 hover:bg-slate-800 hover:border-cyan-500/60 text-[11px] font-semibold text-slate-200 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={onLocateMe}
                  disabled={locatingUser}
                  title="Find & zoom to your live position"
                  className="px-2 py-1 rounded-md bg-emerald-600/20 border border-emerald-500/45 hover:bg-emerald-600/35 disabled:opacity-60 text-[11px] font-semibold text-emerald-200 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LocateFixed className={`w-3 h-3 ${locatingUser ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{locatingUser ? 'Finding...' : 'Find Me'}</span>
                </button>
              </div>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="citySearchInput"
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search any city, country, region, or alert..."
                className="w-full min-h-[42px] bg-slate-900 border border-slate-700/90 rounded-lg pl-9 pr-9 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Live Global Place Search Results */}
            {rawTrimmed.length >= 2 && (
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Global Place Lookup</span>
                    {globalSearchError && globalResults.length > 0 && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        Out of date
                      </span>
                    )}
                  </span>
                  {searchingGlobal && (
                    <span className="flex items-center gap-1 text-slate-300 font-mono-tabular">
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      <span>Searching</span>
                    </span>
                  )}
                </div>

                {globalSearchError && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-200 flex items-center justify-between gap-2">
                    <span className="leading-snug">{globalSearchError}</span>
                    <button
                      type="button"
                      onClick={() => setGeocodeRetryNonce((n) => n + 1)}
                      className="underline font-semibold text-amber-100 hover:text-white cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {globalResults.length > 0 ? (
                  <div className="space-y-1">
                    {globalResults.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => onSelectGlobalPlace(place)}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-slate-950/75 hover:bg-blue-600/25 border border-slate-800 hover:border-blue-500/60 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <span className="min-w-0 flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                          <span className="min-w-0 block">
                            <span className="text-xs font-semibold text-white block truncate">
                              {place.name}
                            </span>
                            <span className="text-[11px] text-slate-400 block truncate">
                              {[place.admin1, place.country].filter(Boolean).join(', ')}
                            </span>
                          </span>
                        </span>
                        <span className="font-mono-tabular text-[10px] text-cyan-300 shrink-0">
                          {place.lat.toFixed(2)}, {place.lng.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : !searchingGlobal && !globalSearchError ? (
                  <p className="text-[11px] text-slate-400 px-1">
                    No global city coordinates matched &ldquo;{rawTrimmed}&rdquo;.
                  </p>
                ) : null}

                {matchingHazards.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                      Matching Active Alerts ({matchingHazards.length})
                    </div>
                    {matchingHazards.map((hz) => (
                      <button
                        key={hz.id}
                        type="button"
                        onClick={() => onSelectHazard(hz)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <span className="truncate text-slate-100">
                          <span aria-hidden="true">{hz.icon} </span>
                          {hz.title}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-rose-300 shrink-0">
                          {hz.source}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 8-Region Global Accordion */}
          <section className="space-y-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Monitored Regional Hubs</span>
                <span className="font-mono-tabular">{totalDisplayedCities} HUBS</span>
              </div>
              {!normalizedQuery && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleExpandAllRegions}
                    aria-label="Expand all regional hub lists"
                    className="min-h-[30px] px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/50 text-[11px] font-semibold text-cyan-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Expand All
                  </button>
                  <button
                    type="button"
                    onClick={handleCollapseAllRegions}
                    aria-label="Collapse all regional hub lists"
                    className="min-h-[30px] px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Collapse All
                  </button>
                </div>
              )}
            </div>

            {filteredRegions.length === 0 ? (
              <p className="text-xs text-slate-400 py-1">
                No preset regional hubs match &ldquo;{searchQuery}&rdquo; — select a result in Global Place Lookup above.
              </p>
            ) : (
              <div className="space-y-1.5">
                {filteredRegions.map(([regionName, group]) => {
                  const isOpen = Boolean(normalizedQuery) || Boolean(expandedRegions[regionName]);
                  return (
                    <div
                      key={regionName}
                      className="bg-slate-900/90 border border-slate-800 rounded-lg overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleRegion(regionName)}
                        className="w-full min-h-[40px] px-3 py-1.5 flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-100 hover:bg-slate-800/80 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: group.color }}
                            aria-hidden="true"
                          />
                          <span>{regionName}</span>
                        </span>
                        <span className="flex items-center gap-2 text-slate-400 font-mono-tabular">
                          <span>{group.capitals.length}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>

                      {isOpen && (
                        <div className="px-2 pb-2 pt-1 border-t border-slate-800/80 bg-slate-950/60 space-y-1">
                          {group.capitals.map((city) => {
                            const isSelected = currentCity !== null && city.name === currentCity.name;
                            const timeInfo = getCityLocalTime(city, calibratedTimeOffsetMs);
                            const nearby = findHazardsNear(city.lat, city.lng, hazards, 160);
                            const primaryHazard = nearby[0] ?? null;

                            return (
                              <button
                                key={city.name}
                                type="button"
                                onClick={() => onSelectCity(city)}
                                aria-pressed={isSelected}
                                className={`w-full min-h-[38px] px-2.5 py-1 rounded-md text-xs flex items-center justify-between gap-2 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                                  isSelected
                                    ? 'bg-blue-600/25 border border-blue-500 text-white font-semibold'
                                    : 'border border-transparent text-slate-300 hover:bg-slate-800/90 hover:text-white'
                                }`}
                              >
                                <span className="truncate">
                                  <span aria-hidden="true">{city.flag} </span>
                                  {city.name}
                                </span>
                                <span className="flex items-center gap-2 shrink-0">
                                  {primaryHazard && (
                                    <span
                                      title={`${primaryHazard.source}: ${primaryHazard.title}`}
                                      aria-label={`Active hazard: ${primaryHazard.title}`}
                                    >
                                      {primaryHazard.icon}
                                    </span>
                                  )}
                                  <span className="font-mono-tabular text-[11px] text-cyan-300">
                                    {timeInfo.shortTime}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Auto-Synced World Clock Time Reference */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="drawerTimeInput" className="text-xs font-semibold text-cyan-400">
                World Clock Calibration
              </label>
              <span
                className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded uppercase ${
                  isAutoSyncedTime
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {isAutoSyncedTime ? 'Device Auto-Sync' : 'Manual Offset'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="drawerTimeInput"
                type="datetime-local"
                value={timeInputValue}
                onChange={(e) => onTimeInputChange(e.target.value)}
                className="flex-1 min-h-[38px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-mono-tabular text-slate-100 focus:outline-none focus:border-cyan-400 select-text"
              />
              <button
                type="button"
                onClick={onSyncDeviceClock}
                className="min-h-[38px] px-3 rounded-lg bg-slate-800 hover:bg-blue-600 border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Sync Now
              </button>
            </div>
            <div className="text-[11px] font-mono-tabular text-cyan-300">{calibSummary}</div>
          </section>

          {/* User Display & Typography Settings (Font Size & Font Family) */}
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                <Type className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Display &amp; Typography</span>
              </span>
              {(fontSize !== 'md' || fontFamily !== 'inter') && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeFontSize('md');
                    onChangeFontFamily('inter');
                  }}
                  className="text-[11px] text-slate-300 hover:text-white underline cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] text-slate-400">Theme Mode</span>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Theme mode selection">
                <button
                  type="button"
                  aria-pressed={theme === 'dark'}
                  onClick={() => onChangeTheme('dark')}
                  className={`min-h-[36px] rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-blue-600/30 border-blue-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dark Mode</span>
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'light'}
                  onClick={() => onChangeTheme('light')}
                  className={`min-h-[36px] rounded-md border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-blue-600/30 border-blue-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Light Mode</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">In-View Billboard Speed</span>
                <span className="font-mono-tabular font-semibold text-cyan-300">{billboardSpeed} / 15</span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                step={1}
                value={billboardSpeed}
                onChange={(e) => onChangeBillboardSpeed(Number(e.target.value))}
                aria-label="In View cities billboard speed 1 to 15"
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] text-slate-400">Font Size</span>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Font size selection">
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={fontSize === opt.id}
                    onClick={() => onChangeFontSize(opt.id)}
                    className={`min-h-[34px] rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      fontSize === opt.id
                        ? 'bg-blue-600/30 border-blue-500 text-white font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] text-slate-400">Font Typeface</span>
              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Font typeface selection">
                {FONT_FAMILY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={fontFamily === opt.id}
                    onClick={() => onChangeFontFamily(opt.id)}
                    className={`min-h-[34px] rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      fontFamily === opt.id
                        ? 'bg-blue-600/30 border-blue-500 text-white font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* All 5 Wired Hazard & Intelligence Layers */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Hazard &amp; Intelligence Layers
            </h3>
            <div className="space-y-1.5">
              <label
                htmlFor="layerWindArrows"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="layerWindArrows"
                    type="checkbox"
                    checked={layers.windArrows}
                    onChange={() => onToggleLayer('windArrows')}
                    className="w-4 h-4 accent-cyan-500 cursor-pointer"
                  />
                  <span>Wind &amp; Storm Direction Vectors</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-cyan-400">VECTORS</span>
              </label>

              <label
                htmlFor="layerSeismic"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="layerSeismic"
                    type="checkbox"
                    checked={layers.seismic}
                    onChange={() => onToggleLayer('seismic')}
                    className="w-4 h-4 accent-red-500 cursor-pointer"
                  />
                  <span>USGS Earthquakes (M{minMag.toFixed(1)}+)</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-rose-400">SEISMIC</span>
              </label>

              <label
                htmlFor="layerDisasters"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="layerDisasters"
                    type="checkbox"
                    checked={layers.disasters}
                    onChange={() => onToggleLayer('disasters')}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                  <span>Storms, Floods &amp; Tsunamis</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-amber-400">STORMS</span>
              </label>

              <label
                htmlFor="layerFires"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="layerFires"
                    type="checkbox"
                    checked={layers.fires}
                    onChange={() => onToggleLayer('fires')}
                    className="w-4 h-4 accent-orange-500 cursor-pointer"
                  />
                  <span>NASA FIRMS / EONET Wildfires</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-orange-400">THERMAL</span>
              </label>

              <label
                htmlFor="layerSecurity"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-2 text-xs text-slate-100 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="layerSecurity"
                    type="checkbox"
                    checked={layers.security}
                    onChange={() => onToggleLayer('security')}
                    className="w-4 h-4 accent-violet-500 cursor-pointer"
                  />
                  <span>Security, Conflict &amp; Humanitarian</span>
                </span>
                <span className="font-mono-tabular text-[10px] text-violet-400">SECURITY</span>
              </label>
            </div>
          </section>

          {/* Server-Managed Telemetry Feed Parameters & Status */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Telemetry Proxy &amp; Sources
            </h3>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="usgsFeedSelect" className="block text-[11px] text-slate-300 mb-1">
                    USGS Window
                  </label>
                  <select
                    id="usgsFeedSelect"
                    value={usgsFeed}
                    onChange={(e) => onChangeUsgsFeed(e.target.value)}
                    className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="24h">24 Hours</option>
                    <option value="48h">48 Hours</option>
                    <option value="72h">72 Hours</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="minMagSelect" className="block text-[11px] text-slate-300 mb-1">
                    Min Magnitude
                  </label>
                  <select
                    id="minMagSelect"
                    value={minMag}
                    onChange={(e) => onChangeMinMag(Number(e.target.value))}
                    className="w-full min-h-[38px] bg-slate-950 border border-slate-700 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value={2.5}>M2.5+</option>
                    <option value={4.5}>M4.5+</option>
                    <option value={5.5}>M5.5+</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 flex items-center gap-1.5 font-medium">
                    <Clock className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                    <span>Auto-Refresh Timer</span>
                  </span>
                  <span className="font-mono-tabular text-[10px] text-cyan-300">
                    Every {refreshIntervalMin} min{refreshIntervalMin === 5 ? ' (Default)' : ''}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Disaster telemetry auto-refresh timer"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {REFRESH_INTERVAL_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      aria-pressed={refreshIntervalMin === mins}
                      onClick={() => onChangeRefreshIntervalMin(mins)}
                      className={`min-h-[32px] rounded-md border text-[11px] font-mono-tabular font-semibold transition-colors cursor-pointer ${
                        refreshIntervalMin === mins
                          ? 'bg-blue-600/30 border-blue-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                      }`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
                <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] font-mono-tabular">
                  <span className="text-slate-400">Hazard Feeds Status</span>
                  <span className={isHazardsStale ? 'text-amber-300 font-semibold' : 'text-cyan-300'}>
                    {hazardsUpdatedAt
                      ? `Updated ${(() => {
                          try {
                            return new Intl.DateTimeFormat(undefined, {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false,
                            }).format(new Date(hazardsUpdatedAt));
                          } catch {
                            return hazardsUpdatedAt;
                          }
                        })()}`
                      : loadingHazards
                        ? 'Updating...'
                        : 'No timestamp'}
                  </span>
                </div>

                {(hazardsError || isHazardsStale || sources.some((s) => s.status === 'degraded')) && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-2.5 py-2 text-[11px] text-amber-200 flex items-start justify-between gap-2 leading-snug">
                    <span className="flex items-start gap-1.5 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {hazardsError
                          ? hazardsError
                          : sources.some((s) => s.status === 'degraded')
                            ? `One or more hazard feeds failed (${sources
                                .filter((s) => s.status === 'degraded')
                                .map((s) => s.name)
                                .join(', ')}).`
                            : 'Hazard telemetry is out of date.'}
                        {isHazardsStale && hazards.length > 0 ? ' Shown data is out of date.' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshFeeds}
                      disabled={loadingHazards}
                      className="underline font-semibold text-amber-100 hover:text-white cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {sources.map((src) => {
                  const statusTone =
                    src.status === 'active'
                      ? 'text-emerald-400'
                      : src.status === 'degraded'
                        ? 'text-amber-300'
                        : 'text-slate-400';
                  const statusSymbol =
                    src.status === 'active'
                      ? '● Live'
                      : src.status === 'degraded'
                        ? '▲ Failed'
                        : '○ Standby';
                  const sourceEvents = getEventsForSource(src.id, hazards);
                  const isOpen = Boolean(expandedSources[src.id]);

                  return (
                    <div
                      key={src.id}
                      className="rounded-lg border border-slate-800/80 bg-slate-950/60 overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleSource(src.id)}
                        className="w-full px-2.5 py-2 text-xs flex items-center justify-between gap-2 text-left hover:bg-slate-800/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-slate-200 font-medium truncate">
                            {src.name}
                          </span>
                          <span className="block text-[11px] text-slate-400 truncate">
                            {src.note}
                          </span>
                        </span>

                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-right font-mono-tabular">
                            <span className={`block text-[11px] font-semibold ${statusTone}`}>
                              {statusSymbol}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              {sourceEvents.length} events
                            </span>
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>

                      {isOpen && (
                        <div className="border-t border-slate-800/80 bg-slate-900/50 px-2 py-2 space-y-1.5">
                          <div className="flex items-center justify-between px-1 text-[10px] uppercase tracking-wider text-slate-400">
                            <span>Click event to zoom &amp; focus location</span>
                            <span className="font-mono-tabular">{sourceEvents.length}</span>
                          </div>

                          {sourceEvents.length === 0 ? (
                            <p className="text-[11px] text-slate-400 px-1 py-1">
                              No active events reported for this source in the selected window.
                            </p>
                          ) : (
                            <div className="max-h-[220px] overflow-y-auto space-y-1.5 pr-0.5">
                              {sourceEvents.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="flex items-stretch rounded-md bg-slate-950/90 border border-slate-800 hover:border-cyan-500/60 transition-colors overflow-hidden"
                                >
                                  <button
                                    type="button"
                                    onClick={() => onFocusHazardLocation(ev)}
                                    title={`Zoom map to ${ev.title} (${ev.coordsStr})`}
                                    className="flex-1 min-w-0 px-2 py-1.5 text-left hover:bg-slate-800/70 transition-colors cursor-pointer"
                                  >
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span className="text-[11px] font-semibold text-slate-100 truncate">
                                        <span aria-hidden="true">{ev.icon} </span>
                                        {ev.title}
                                      </span>
                                      <Crosshair
                                        className="w-3 h-3 text-cyan-400 shrink-0"
                                        aria-hidden="true"
                                      />
                                    </div>

                                    <div className="mt-0.5 flex items-center gap-1 text-[10px] text-cyan-300 font-mono-tabular truncate">
                                      <MapPin className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                      <span className="truncate">{ev.coordsStr}</span>
                                    </div>

                                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                                      <span
                                        className={
                                          ev.alertLevel === 'red'
                                            ? 'text-rose-400 font-semibold'
                                            : ev.alertLevel === 'orange'
                                              ? 'text-amber-300 font-semibold'
                                              : 'text-emerald-400 font-semibold'
                                        }
                                      >
                                        {ev.severity}
                                      </span>
                                      <span className="text-slate-400 truncate">{ev.timestamp}</span>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onSelectHazard(ev)}
                                    aria-label={`Inspect details for ${ev.title}`}
                                    title="Open full event bulletin"
                                    className="w-8 shrink-0 border-l border-slate-800 flex items-center justify-center text-slate-400 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors cursor-pointer"
                                  >
                                    <Info className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {configStatus && (
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-[11px] text-slate-300 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="leading-relaxed">
                    {SIDEBAR_ACTIVE_FEED_SUMMARY}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onRefreshFeeds}
                disabled={loadingHazards}
                className="w-full min-h-[40px] rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingHazards ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{loadingHazards ? 'Refreshing Live Feeds...' : 'Refresh Live Telemetry'}</span>
              </button>
              {cooldownNotice && (
                <p className="text-[11px] text-amber-300 font-mono-tabular text-center">
                  {cooldownNotice}
                </p>
              )}
            </div>
          </section>

          {/* About App & Standard Liability Disclaimer Card */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-2 pb-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">GeoVigil · {PUBLISHER_NAME}</span>
              <span className="text-[10px] font-mono-tabular text-cyan-300">By {DEVELOPER_NAME}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[10px] font-mono-tabular text-slate-300">
                Free · Web &amp; Android · {EFFECTIVE_DATE}
              </span>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 transition-colors underline underline-offset-2"
              >
                <Mail className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>{CONTACT_EMAIL}</span>
              </a>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Sources &amp; Third-Party Tools: <strong className="text-slate-200">USGS</strong>,{' '}
              <strong className="text-slate-200">GDACS</strong>,{' '}
              <strong className="text-slate-200">NASA EONET</strong>,{' '}
              <strong className="text-slate-200">NOAA</strong>,{' '}
              <strong className="text-slate-200">Open-Meteo.com</strong>,{' '}
              <strong className="text-slate-200">OpenFreeMap / OpenStreetMap</strong>,{' '}
              <strong className="text-slate-200">UN News</strong>,{' '}
              <strong className="text-slate-200">ipwho.is / GeoJS</strong>,{' '}
              <strong className="text-slate-200">MapLibre / Deck.gl / Leaflet</strong>.
            </p>
            <p className="text-[11px] text-amber-200/90 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2 leading-relaxed">
              {LIABILITY_STATEMENT}
            </p>
            <p className="text-[11px] text-slate-300 leading-snug">
              {INDEPENDENCE_STATEMENT}
            </p>
            <div className="flex items-center justify-between gap-3 text-[11px] px-0.5">
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
              >
                Privacy Policy
              </a>
              <a
                href={TERMS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
              >
                Terms
              </a>
            </div>
            <button
              type="button"
              onClick={onOpenAbout}
              className="w-full min-h-[38px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>About App &amp; Full Disclaimer</span>
            </button>
          </section>
        </div>
      </aside>
    </>
  );
}

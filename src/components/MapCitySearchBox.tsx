import { Globe, Loader2, MapPin, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_CITIES, findHazardsNear, getCityLocalTime } from '../data/regions';
import { CONNECTION_ERROR_MESSAGE, fetchTelemetryGeocode } from '../lib/telemetryClient';
import type { CityHub, GeocodeResult, HazardEvent } from '../types/radar';
import { useViewportTooltip } from './ViewportTooltip';

interface MapCitySearchBoxProps {
  open: boolean;
  focusNonce: number;
  hazards: HazardEvent[];
  calibratedTimeOffsetMs: number;
  compactLayout?: boolean;
  onClose: () => void;
  onSelectCity: (city: CityHub) => void;
  onSelectGlobalPlace: (place: GeocodeResult) => void;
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

export default function MapCitySearchBox({
  open,
  focusNonce,
  hazards,
  calibratedTimeOffsetMs,
  compactLayout = false,
  onClose,
  onSelectCity,
  onSelectGlobalPlace,
}: MapCitySearchBoxProps) {
  const [query, setQuery] = useState('');
  const [globalResults, setGlobalResults] = useState<GeocodeResult[]>([]);
  const [searchingGlobal, setSearchingGlobal] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [autoSelectOnArrival, setAutoSelectOnArrival] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;
  const onSelectGlobalRef = useRef(onSelectGlobalPlace);
  onSelectGlobalRef.current = onSelectGlobalPlace;

  // Reset query & auto-focus whenever opened
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setGlobalResults([]);
    setSearchError(null);
    setHighlightIndex(0);
    setAutoSelectOnArrival(false);

    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, focusNonce]);

  const rawTrimmed = query.trim();
  const normalizedQuery = useMemo(() => normalizeSearchText(query), [query]);
  const tokens = useMemo(
    () => (normalizedQuery ? normalizedQuery.split(' ').filter(Boolean) : []),
    [normalizedQuery]
  );

  // Instant search across all monitored regional hubs with multi-field matching
  const matchingHubs = useMemo(() => {
    if (tokens.length === 0) return [];
    return ALL_CITIES.filter((c) => {
      const hay = normalizeSearchText(`${c.name} ${c.country} ${c.regionName} ${c.localNews}`);
      return tokens.every((tok) => hay.includes(tok));
    }).slice(0, 8);
  }, [tokens]);

  const totalResultsCount = matchingHubs.length + globalResults.length;

  // Keep highlight index bounded
  useEffect(() => {
    setHighlightIndex((prev) => {
      if (totalResultsCount === 0) return 0;
      return Math.max(0, Math.min(prev, totalResultsCount - 1));
    });
  }, [totalResultsCount]);

  const activeControllerRef = useRef<AbortController | null>(null);

  // Execute global search
  const performGlobalSearch = useCallback((searchTerm: string, autoSelect = false) => {
    activeControllerRef.current?.abort();
    if (searchTerm.length < 2) {
      setGlobalResults([]);
      setSearchingGlobal(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    setSearchingGlobal(true);
    setSearchError(null);

    fetchTelemetryGeocode(searchTerm, controller.signal)
      .then((results) => {
        if (activeControllerRef.current !== controller) return;
        setGlobalResults(results);
        setSearchingGlobal(false);
        if (autoSelect && results[0]) {
          onSelectGlobalRef.current(results[0]);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (activeControllerRef.current !== controller) return;
        setSearchError(err instanceof Error ? err.message : CONNECTION_ERROR_MESSAGE);
        setSearchingGlobal(false);
      });
  }, []);

  // Debounced live global geocode search
  useEffect(() => {
    if (!open || rawTrimmed.length < 2) {
      activeControllerRef.current?.abort();
      setGlobalResults([]);
      setSearchingGlobal(false);
      setSearchError(null);
      setAutoSelectOnArrival(false);
      return;
    }

    const timer = window.setTimeout(() => {
      performGlobalSearch(rawTrimmed, autoSelectOnArrival);
    }, 240);

    return () => {
      window.clearTimeout(timer);
      activeControllerRef.current?.abort();
    };
  }, [open, rawTrimmed, performGlobalSearch, autoSelectOnArrival]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalResultsCount > 0) {
        setHighlightIndex((prev) => (prev + 1) % totalResultsCount);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalResultsCount > 0) {
        setHighlightIndex((prev) => (prev - 1 + totalResultsCount) % totalResultsCount);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      // 1. If user highlighted a specific matching hub or top hub exists
      if (highlightIndex < matchingHubs.length && matchingHubs[highlightIndex]) {
        onSelectCity(matchingHubs[highlightIndex]);
        return;
      }

      // 2. If user highlighted a specific global result
      const globalIdx = highlightIndex - matchingHubs.length;
      if (globalIdx >= 0 && globalResults[globalIdx]) {
        onSelectGlobalPlace(globalResults[globalIdx]);
        return;
      }

      // 3. Fallback: if matching hub available
      if (matchingHubs[0]) {
        onSelectCity(matchingHubs[0]);
        return;
      }

      // 4. Fallback: if global results available
      if (globalResults[0]) {
        onSelectGlobalPlace(globalResults[0]);
        return;
      }

      // 5. If user hits Enter while query is typed but search has not resolved yet, trigger immediate search & auto-select
      if (rawTrimmed.length >= 2) {
        setAutoSelectOnArrival(true);
        setSearchingGlobal(true);
        performGlobalSearch(rawTrimmed, true);
      }
    }
  };

  return (
    <>
    <section
      aria-label="Search for a city on map"
      className={`pointer-events-auto absolute z-30 bg-slate-950/95 backdrop-blur-md border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden flex flex-col select-text ${
        compactLayout
          ? 'top-[94px] inset-x-2 max-h-[calc(100%-102px)] sm:top-[56px] sm:left-3 sm:right-auto sm:w-[min(400px,calc(100%-156px))] sm:max-h-[calc(100%-68px)]'
          : 'top-[62px] left-3.5 right-auto w-[min(410px,calc(100%-325px))] max-h-[calc(100%-76px)]'
      }`}
    >
      <div className="px-3 py-2 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-400">
          <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Search City &amp; Locations</span>
        </span>
        <button
          type="button"
          onClick={() => {
            hideTip();
            onClose();
          }}
          aria-label="Close city search box"
          {...tipHandlers('Close city search')}
          className="w-6 h-6 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-2.5 space-y-2 flex-1 min-h-0 flex flex-col">
        <div className="relative shrink-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="mapCitySearchInput"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setAutoSelectOnArrival(false);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search any city, state, or country on map..."
            className="w-full min-h-[40px] bg-slate-900 border border-slate-700/90 rounded-lg pl-9 pr-9 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear city search input"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {rawTrimmed.length >= 1 && (
          <div className="flex-1 min-h-0 max-h-[290px] sm:max-h-[320px] xl:max-h-[340px] overflow-y-auto space-y-2 pr-0.5">
            {/* Instant Monitored Regional Cities */}
            {matchingHubs.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                  <span>Monitored Regional Cities ({matchingHubs.length})</span>
                  <span className="text-[9px] text-cyan-400/80 lowercase">instant</span>
                </div>
                {matchingHubs.map((city, idx) => {
                  const tInfo = getCityLocalTime(city, calibratedTimeOffsetMs);
                  const primaryHazard = findHazardsNear(city.lat, city.lng, hazards, 160)[0] ?? null;
                  const isHighlighted = idx === highlightIndex;

                  return (
                    <button
                      key={`${city.name}-${city.country}`}
                      type="button"
                      onClick={() => onSelectCity(city)}
                      className={`w-full min-h-[42px] px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer border ${
                        isHighlighted
                          ? 'bg-blue-600/30 border-blue-400 text-white'
                          : 'bg-slate-900/90 hover:bg-blue-600/20 border-slate-800 hover:border-blue-500/50 text-slate-200'
                      }`}
                    >
                      <span className="min-w-0 truncate text-xs font-semibold">
                        <span aria-hidden="true">{city.flag} </span>
                        {city.name}
                        <span className="text-slate-400 font-normal"> · {city.country}</span>
                      </span>
                      <span className="flex items-center gap-1.5 shrink-0 font-mono-tabular text-[11px] text-cyan-300">
                        {primaryHazard && <span aria-hidden="true">{primaryHazard.icon}</span>}
                        <span>{tInfo.shortTime}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Global / Worldwide Place Search Results */}
            {rawTrimmed.length >= 2 && (
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-cyan-400 px-1">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3 h-3" aria-hidden="true" />
                    <span>Worldwide Map Locations</span>
                    {searchError && globalResults.length > 0 && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 normal-case">
                        Out of date
                      </span>
                    )}
                  </span>
                  {searchingGlobal && (
                    <span className="flex items-center gap-1 text-slate-300">
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      <span>{autoSelectOnArrival ? 'Locating...' : 'Searching...'}</span>
                    </span>
                  )}
                </div>

                {searchError && (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-2.5 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
                    <span className="leading-snug">{searchError}</span>
                    <button
                      type="button"
                      onClick={() => performGlobalSearch(rawTrimmed, false)}
                      className="underline font-semibold text-amber-100 hover:text-white cursor-pointer shrink-0"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {globalResults.length > 0 ? (
                  <div className="space-y-1">
                    {globalResults.map((place, gIdx) => {
                      const absoluteIdx = matchingHubs.length + gIdx;
                      const isHighlighted = absoluteIdx === highlightIndex;

                      return (
                        <button
                          key={`${place.id}-${place.lat}-${place.lng}`}
                          type="button"
                          onClick={() => onSelectGlobalPlace(place)}
                          className={`w-full min-h-[42px] px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer border ${
                            isHighlighted
                              ? 'bg-blue-600/30 border-blue-400 text-white'
                              : 'bg-slate-900/90 hover:bg-blue-600/20 border-slate-800 hover:border-blue-500/50 text-slate-200'
                          }`}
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
                      );
                    })}
                  </div>
                ) : searchingGlobal ? (
                  <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-cyan-300 bg-slate-900/70 border border-slate-800 rounded-lg">
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>
                      {autoSelectOnArrival
                        ? `Locating "${rawTrimmed}" on map...`
                        : `Searching worldwide map for "${rawTrimmed}"...`}
                    </span>
                  </div>
                ) : matchingHubs.length === 0 && !searchError ? (
                  <div className="p-2 text-xs text-slate-400 bg-slate-900/40 rounded-lg border border-slate-800/80">
                    {`No cities found matching "${rawTrimmed}". Try searching by city name, state, or country.`}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
    {tooltipPortal}
    </>
  );
}

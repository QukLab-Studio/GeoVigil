import { Clock, Pause, Play } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { CityHub, HazardEvent } from '../types/radar';
import { ALL_CITIES, findHazardsNear, getCityLocalTime, sortCitiesCapitalsFirst } from '../data/regions';
import { useViewportTooltip } from './ViewportTooltip';

interface CitiesInViewProps {
  visibleCityNames: string[];
  currentCity: CityHub | null;
  hazards: HazardEvent[];
  calibratedTimeOffsetMs: number;
  onSelectCity: (city: CityHub) => void;
  scrollSpeed: number;
  onChangeScrollSpeed: (speed: number) => void;
}

export const CitiesInViewList = memo(function CitiesInViewList({
  visibleCityNames,
  currentCity,
  hazards,
  calibratedTimeOffsetMs,
  onSelectCity,
  scrollSpeed,
  onChangeScrollSpeed,
}: CitiesInViewProps) {
  const citiesInView = useMemo(() => {
    const set = new Set(visibleCityNames);
    return sortCitiesCapitalsFirst(ALL_CITIES.filter((c) => set.has(c.name)));
  }, [visibleCityNames]);

  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs">
        <span className="text-slate-300 font-medium">Billboard Stroll Speed</span>
        <div className="flex items-center gap-1.5 font-mono-tabular">
          <select
            aria-label="Billboard stroll speed level 1 to 15"
            value={scrollSpeed}
            onChange={(e) => onChangeScrollSpeed(Number(e.target.value))}
            className="bg-slate-800 border border-slate-700 text-cyan-300 font-bold text-xs rounded px-2 py-1 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            {Array.from({ length: 15 }, (_, idx) => idx + 1).map((lvl) => (
              <option key={lvl} value={lvl} className="bg-slate-950 text-white">
                {lvl}x
              </option>
            ))}
          </select>
        </div>
      </div>

      {citiesInView.length === 0 ? (
        <p className="text-xs text-slate-400 py-2">
          No monitored capital hubs in the current viewport bounds. Zoom out or select &ldquo;See All&rdquo;.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {citiesInView.map((city) => {
            const t = getCityLocalTime(city, calibratedTimeOffsetMs);
            const nearby = findHazardsNear(city.lat, city.lng, hazards, 160);
            const primaryHazard = nearby[0] ?? null;
            const isSelected = currentCity !== null && city.name === currentCity.name;

            return (
              <button
                key={city.name}
                type="button"
                onClick={() => {
                  hideTip();
                  onSelectCity(city);
                }}
                className={`w-full min-h-[46px] px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  isSelected
                    ? 'bg-blue-600/25 border-blue-500 text-white'
                    : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">
                    <span aria-hidden="true">{city.flag} </span>
                    {city.name}
                    <span className="text-slate-400 font-normal"> · {city.country}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-tabular">
                    {t.shortDate} · {city.utcOffset}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {primaryHazard && (
                    <span
                      className="text-sm"
                      {...tipHandlers(`${primaryHazard.source}: ${primaryHazard.title}`)}
                      aria-label={`Active hazard: ${primaryHazard.title}`}
                    >
                      {primaryHazard.icon}
                    </span>
                  )}
                  <span className="font-mono-tabular text-xs font-semibold text-cyan-300">
                    {t.shortTime}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {tooltipPortal}
    </div>
  );
});

const CitiesInViewRibbon = memo(function CitiesInViewRibbon({
  visibleCityNames,
  currentCity,
  hazards,
  calibratedTimeOffsetMs,
  onSelectCity,
  scrollSpeed,
  onChangeScrollSpeed,
}: CitiesInViewProps) {
  const citiesInView = useMemo(() => {
    const set = new Set(visibleCityNames);
    return sortCitiesCapitalsFirst(ALL_CITIES.filter((c) => set.has(c.name)));
  }, [visibleCityNames]);

  const [paused, setPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [minuteKey, setMinuteKey] = useState(() => Math.floor(Date.now() / 60000));
  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = Math.floor(Date.now() / 60000);
      setMinuteKey((prev) => (prev === next ? prev : next));
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const preparedEntries = useMemo(() => {
    void minuteKey;
    return citiesInView.map((city) => {
      const t = getCityLocalTime(city, calibratedTimeOffsetMs);
      const nearby = findHazardsNear(city.lat, city.lng, hazards, 160);
      const primaryHazard = nearby[0] ?? null;
      const shortTip = `${city.name}, ${city.country} · ${t.shortTime} (${city.utcOffset})${
        primaryHazard ? ` · ${primaryHazard.title}` : ''
      }`;
      return {
        city,
        shortTime: t.shortTime,
        primaryHazard,
        shortTip,
      };
    });
  }, [citiesInView, hazards, calibratedTimeOffsetMs, minuteKey]);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const unitRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const unitWidthRef = useRef(0);
  const speedRef = useRef(scrollSpeed);
  speedRef.current = scrollSpeed;
  const isPausedRef = useRef(paused || hoverPaused);
  isPausedRef.current = paused || hoverPaused;

  // Duplicate minimal copies so few cities in view form a seamless strolling ribbon without excessive redundancy
  const repeatCopies = citiesInView.length <= 1 ? 2 : citiesInView.length <= 4 ? 3 : 2;

  useEffect(() => {
    const measure = () => {
      if (unitRef.current) {
        const nextWidth = unitRef.current.getBoundingClientRect().width;
        if (nextWidth > 0) {
          unitWidthRef.current = nextWidth;
        }
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (unitRef.current) ro.observe(unitRef.current);
    return () => ro.disconnect();
  }, [preparedEntries, repeatCopies]);

  useEffect(() => {
    offsetRef.current = 0;
    if (trackRef.current) {
      trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
    }
  }, [citiesInView.length]);

  useEffect(() => {
    if (citiesInView.length === 0) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const unitWidth = unitWidthRef.current || unitRef.current?.getBoundingClientRect().width || 0;
      if (!isPausedRef.current && unitWidth > 0 && trackRef.current) {
        // Level 1 (slowest) = 14 px/s, Level 15 (fastest) = 210 px/s
        const pxPerSec = 14 + (Math.max(1, Math.min(15, speedRef.current)) - 1) * 14;
        offsetRef.current = (offsetRef.current + pxPerSec * dt) % unitWidth;
        trackRef.current.style.transform = `translate3d(-${offsetRef.current.toFixed(3)}px, 0, 0)`;
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [citiesInView.length]);

  return (
    <>
      <div
        data-tour-id="billboard"
        className="pointer-events-auto w-full min-w-0 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-950/90 backdrop-blur-md border border-slate-800/90 shadow-lg overflow-hidden"
        role="region"
        aria-label="Monitored cities billboard in current map view"
      >
        {/* Fixed Billboard Header & Speed 1..15 Controller */}
        <div className="flex items-center gap-1.5 font-mono-tabular whitespace-nowrap shrink-0 pr-2 border-r border-slate-800">
          <Clock className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span className="text-[10px] sm:text-[11px] font-bold text-cyan-400">
            IN VIEW ({citiesInView.length})
          </span>

          <button
            type="button"
            onClick={() => {
              hideTip();
              setPaused((p) => !p);
            }}
            {...tipHandlers(paused ? 'Resume billboard' : 'Pause billboard')}
            aria-label={paused ? 'Resume billboard stroll' : 'Pause billboard stroll'}
            className="w-5 h-5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            {paused ? (
              <Play className="w-2.5 h-2.5" aria-hidden="true" />
            ) : (
              <Pause className="w-2.5 h-2.5" aria-hidden="true" />
            )}
          </button>

          <select
            aria-label="Billboard stroll speed level 1 to 15"
            value={scrollSpeed}
            onChange={(e) => {
              hideTip();
              onChangeScrollSpeed(Number(e.target.value));
            }}
            {...tipHandlers('Billboard scroll speed (1x–15x)')}
            className="bg-slate-900 border border-slate-700/80 rounded px-1.5 py-0.5 text-cyan-300 font-bold text-[10px] focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            {Array.from({ length: 15 }, (_, idx) => idx + 1).map((lvl) => (
              <option key={lvl} value={lvl} className="bg-slate-950 text-white">
                {lvl}x
              </option>
            ))}
          </select>
        </div>

        {/* Continuous Seamless Billboard Marquee Track */}
        {citiesInView.length === 0 ? (
          <span className="text-xs text-slate-400 whitespace-nowrap truncate">
            Pan out or select See All to display global hubs
          </span>
        ) : (
          <div
            className="flex-1 min-w-0 overflow-hidden"
            onMouseEnter={() => setHoverPaused(true)}
            onMouseLeave={() => setHoverPaused(false)}
            onFocus={() => setHoverPaused(true)}
            onBlur={() => setHoverPaused(false)}
          >
            <div
              ref={trackRef}
              className="flex items-center w-max will-change-transform"
              style={{ backfaceVisibility: 'hidden' }}
            >
              {Array.from({ length: repeatCopies }, (_, copyIdx) => (
                <div
                  key={copyIdx}
                  ref={copyIdx === 0 ? unitRef : undefined}
                  aria-hidden={copyIdx > 0}
                  className="flex items-center gap-1.5 pr-1.5 shrink-0"
                >
                  {preparedEntries.map(({ city, shortTime, primaryHazard, shortTip }) => {
                    const isSelected = currentCity !== null && city.name === currentCity.name;

                    return (
                      <button
                        key={`${copyIdx}-${city.name}`}
                        type="button"
                        tabIndex={copyIdx === 0 ? 0 : -1}
                        onClick={() => {
                          hideTip();
                          onSelectCity(city);
                        }}
                        aria-pressed={isSelected}
                        {...tipHandlers(shortTip)}
                        className={`px-2 py-0.5 rounded-md border text-[11px] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                          isSelected
                            ? 'bg-blue-600/30 border-blue-400 text-white font-semibold'
                            : 'bg-slate-900/80 border-slate-800 text-slate-200 hover:bg-blue-600/20 hover:border-blue-500/60 hover:text-white'
                        }`}
                      >
                        <span aria-hidden="true">{city.flag}</span>
                        <span>{city.name}</span>
                        {primaryHazard && (
                          <span aria-label={`Alert: ${primaryHazard.title}`}>
                            {primaryHazard.icon}
                          </span>
                        )}
                        <span className="font-mono-tabular text-[10px] text-cyan-300">{shortTime}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {tooltipPortal}
    </>
  );
});

export default CitiesInViewRibbon;

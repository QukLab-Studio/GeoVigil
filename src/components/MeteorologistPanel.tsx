import { AlertTriangle, ChevronUp, RefreshCw } from 'lucide-react';
import type { CityHub, HazardEvent, WeatherTelemetry } from '../types/radar';
import { getCityLocalTime } from '../data/regions';

interface MeteorologistProps {
  currentCity: CityHub | null;
  probeCoords: { lat: number; lng: number; label: string } | null;
  isCustomProbe: boolean;
  weather: WeatherTelemetry | null;
  loadingWeather: boolean;
  weatherError: string | null;
  onRetryWeather: () => void;
  calibratedTimeOffsetMs: number;
  nearbyHazard: (HazardEvent & { distanceKm: number }) | null;
  onSelectHazard: (hazard: HazardEvent) => void;
}

interface MeteorologistPanelProps extends MeteorologistProps {
  expanded: boolean;
  onToggleExpand: () => void;
}

function getAqiTone(aqi: number): { colorClass: string; label: string } {
  if (aqi <= 50) return { colorClass: 'text-emerald-400', label: 'Good' };
  if (aqi <= 100) return { colorClass: 'text-amber-300', label: 'Moderate' };
  if (aqi <= 150) return { colorClass: 'text-orange-400', label: 'Sensitive Groups' };
  return { colorClass: 'text-rose-400', label: 'Unhealthy' };
}

function getProbeFormattedTime(timezone: string, calibratedTimeOffsetMs: number): string {
  try {
    const dt = new Date(Date.now() + calibratedTimeOffsetMs);
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return fmt.format(dt);
  } catch {
    return new Date(Date.now() + calibratedTimeOffsetMs).toUTCString().slice(0, 22);
  }
}

export function MeteorologistContent({
  currentCity,
  probeCoords,
  isCustomProbe,
  weather,
  loadingWeather,
  weatherError,
  onRetryWeather,
  nearbyHazard,
  onSelectHazard,
}: MeteorologistProps) {
  if (!probeCoords) {
    return (
      <div className="p-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 text-xs sm:text-sm text-slate-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>
            No city or coordinate selected. Press <strong className="text-white">See All</strong> to search any city, select a hub marker on the map, or click anywhere on the globe to inspect local weather and air quality telemetry.
          </span>
        </div>
      </div>
    );
  }

  if (loadingWeather && !weather) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 p-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 h-44 animate-pulse" />
        ))}
      </div>
    );
  }

  if (weatherError && !weather) {
    return (
      <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-amber-950/35 border-t border-amber-500/40 text-xs text-amber-100">
        <span>{weatherError}</span>
        <button
          type="button"
          onClick={onRetryWeather}
          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  if (!weather) return null;

  const aqiTone = getAqiTone(weather.aqi);
  const uvTone =
    weather.uvMax >= 8 ? 'text-rose-400' : weather.uvMax >= 5 ? 'text-amber-300' : 'text-emerald-400';

  return (
    <div className="space-y-2">
      {weatherError && (
        <div
          role="status"
          className="mx-4 mt-4 px-3 py-2 rounded-xl bg-amber-950/45 border border-amber-500/45 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-amber-200 uppercase text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 shrink-0">
              Out of date
            </span>
            <span className="truncate">{weatherError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryWeather}
            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 p-4">
      {/* 1. Hourly Weather Progression */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
          Hourly Weather Progression
        </h3>
        <div className="space-y-1.5">
          {weather.hourlyWindows.map((win) => (
            <div
              key={win.label}
              className="flex items-center justify-between gap-2 bg-slate-950/75 px-2.5 py-1.5 rounded-md text-xs"
            >
              <span className="font-semibold text-slate-100 w-24 shrink-0">
                <span aria-hidden="true">{win.icon} </span>
                {win.label}
              </span>
              <span className="text-slate-400 truncate flex-1">{win.desc}</span>
              <span className="font-mono-tabular font-bold text-sky-300 shrink-0">{win.tempC}°C</span>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Environmental & Bio Indices */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
          Environmental &amp; Bio Indices
        </h3>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 bg-slate-950/75 px-2.5 py-2 rounded-md">
            <div>
              <div className="text-xs text-slate-200">Precipitation Risk</div>
              <div className="text-[11px] text-slate-400">{weather.precipPeakHour}</div>
            </div>
            <div className="font-mono-tabular text-sm font-bold text-sky-300">
              {weather.precipProbPct}%
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-slate-950/75 px-2.5 py-2 rounded-md">
            <div>
              <div className="text-xs text-slate-200">UV Index (Max Solar)</div>
              <div className="text-[11px] text-slate-400">{weather.uvPeakWindow}</div>
            </div>
            <div className={`font-mono-tabular text-sm font-bold ${uvTone}`}>
              {weather.uvMax.toFixed(1)}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-slate-950/75 px-2.5 py-2 rounded-md">
            <div className="min-w-0">
              <div className="text-xs text-slate-200">Air Quality ({weather.aqiScale})</div>
              <div className="text-[11px] text-slate-400 truncate">
                PM2.5: {weather.pm25} µg/m³{weather.aqiStation ? ` · ${weather.aqiStation}` : ''}
              </div>
            </div>
            <div className={`font-mono-tabular text-xs font-bold shrink-0 ${aqiTone.colorClass}`}>
              {weather.aqi} · {aqiTone.label}
            </div>
          </div>
        </div>
        <div className="pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
          >
            Weather data by Open-Meteo.com
          </a>
        </div>
      </div>

      {/* 3. Lifestyle & Commuter Guidance */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
          Lifestyle &amp; Commuter Guidance
        </h3>
        <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
          <div>
            <strong className="text-slate-100">Commuting: </strong>
            <span>{weather.commuteAdvice}</span>
          </div>
          <div>
            <strong className="text-slate-100">Outdoor Athletics: </strong>
            <span>{weather.exerciseAdvice}</span>
          </div>
          <div>
            <strong className="text-slate-100">Attire &amp; Gear: </strong>
            <span>{weather.attireAdvice}</span>
          </div>
        </div>
      </div>

      {/* 4. Alerts & Regional Agency Network */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
        <div className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
            Alerts &amp; Local Agency Desk
          </h3>

          <div className="bg-amber-500/10 border border-amber-500/35 rounded-lg p-2.5 text-xs text-amber-100 leading-relaxed">
            {weather.advisoryNotice}
          </div>

          {nearbyHazard && (
            <button
              type="button"
              onClick={() => onSelectHazard(nearbyHazard)}
              className="w-full text-left bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 rounded-lg p-2.5 text-xs text-rose-100 flex items-start gap-2 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  {nearbyHazard.source}: {nearbyHazard.title}
                </div>
                <div className="text-[11px] text-rose-200/80 font-mono-tabular">
                  {Math.round(nearbyHazard.distanceKm)} km from focus · Click for full report
                </div>
              </div>
            </button>
          )}
        </div>

        <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/80 space-y-0.5">
          {!isCustomProbe && currentCity && (
            <div className="truncate">Monitoring Desk: {currentCity.localNews}</div>
          )}
          <div>
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
            >
              Weather data by Open-Meteo.com
            </a>{' '}
            · {weather.timezone}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

export default function MeteorologistPanel(props: MeteorologistPanelProps) {
  const {
    currentCity,
    probeCoords,
    isCustomProbe,
    weather,
    calibratedTimeOffsetMs,
    expanded,
    onToggleExpand,
  } = props;

  const titleLabel = !probeCoords
    ? 'Global Overview — Select a city or click map for local outlook'
    : isCustomProbe || !currentCity
      ? `${probeCoords.label} (${probeCoords.lat.toFixed(2)}°, ${probeCoords.lng.toFixed(2)}°) — Coordinate Outlook`
      : `${currentCity.name}, ${currentCity.country} (${currentCity.regionName}) — Situational Weather Outlook`;

  const dateTimeStr = !probeCoords
    ? 'No target selected'
    : isCustomProbe || !currentCity
      ? weather
        ? getProbeFormattedTime(weather.timezone, calibratedTimeOffsetMs)
        : 'UTC'
      : getCityLocalTime(currentCity, calibratedTimeOffsetMs).fullString;

  const aqiTone = weather ? getAqiTone(weather.aqi) : null;

  return (
    <section
      data-tour-id="meteorologist-desk"
      aria-label="Meteorologist Desk"
      className="flex flex-col shrink-0 bg-slate-950/96 border-t border-slate-800 z-20 shadow-[0_-10px_28px_rgba(0,0,0,0.45)]"
    >
      <div className="w-full h-[42px] px-4 bg-slate-900/75 hover:bg-slate-900 border-b border-slate-800/80 flex items-center justify-between gap-3 transition-colors">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          aria-controls="meteoPanelBody"
          className="flex-1 min-w-0 h-full flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-600 text-white px-2 py-0.5 rounded shrink-0">
              Meteorologist Desk
            </span>
            <span className="text-xs sm:text-sm font-semibold text-white truncate">
              {titleLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono-tabular text-xs shrink-0">
            <span className="text-cyan-300 hidden lg:inline">{dateTimeStr}</span>
            {props.weatherError && (
              <span className="text-amber-300 font-semibold">
                {weather ? 'Out of date' : 'Connection error'}
              </span>
            )}
            {weather && (
              <>
                <span className="text-slate-200">
                  {weather.tempC}°C · {weather.desc}
                </span>
                {aqiTone && (
                  <span className={`${aqiTone.colorClass} font-semibold`}>
                    AQI {weather.aqi} ({aqiTone.label})
                  </span>
                )}
              </>
            )}
            <ChevronUp
              className={`w-4 h-4 text-slate-300 transition-transform ${expanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </div>
        </button>
        {props.weatherError && (
          <button
            type="button"
            onClick={props.onRetryWeather}
            className="shrink-0 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        )}
        {weather && (
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-block shrink-0 text-[11px] text-cyan-300 hover:text-cyan-200 underline underline-offset-2 whitespace-nowrap"
          >
            Weather data by Open-Meteo.com
          </a>
        )}
      </div>

      {expanded && (
        <div id="meteoPanelBody" className="max-h-[42dvh] overflow-y-auto bg-slate-950/95">
          <MeteorologistContent {...props} />
        </div>
      )}
    </section>
  );
}

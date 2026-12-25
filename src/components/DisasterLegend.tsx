import { AlertTriangle, ChevronDown, ChevronUp, Crosshair, Info, Layers, MapPin } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FeedSourceStatus, HazardEvent, LayerVisibility } from '../types/radar';
import { useViewportTooltip } from './ViewportTooltip';

interface DisasterLegendProps {
  layers: LayerVisibility;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  hazards: HazardEvent[];
  sources?: FeedSourceStatus[];
  hazardsUpdatedAt?: string | null;
  isHazardsStale?: boolean;
  hazardsError?: string | null;
  onRetryHazards?: () => void;
  onSelectHazard?: (hazard: HazardEvent) => void;
  onFocusHazardLocation?: (hazard: HazardEvent) => void;
  defaultExpanded?: boolean;
  compactMobile?: boolean;
  resetNonce?: number;
  expandSignal?: number;
  collapseSignal?: number;
  onExpandChange?: (expanded: boolean) => void;
}

function formatLegendUpdatedAt(iso: string | null | undefined): string {
  if (!iso) return 'Pending';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return 'Pending';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(parsed));
  } catch {
    return new Date(parsed).toISOString().slice(11, 19) + ' UTC';
  }
}

function getEventsForSource(srcKey: string, hazards: HazardEvent[]): HazardEvent[] {
  switch (srcKey) {
    case 'seismic':
      return hazards.filter((h) => h.categoryGroup === 'seismic');
    case 'disasters':
      return hazards.filter((h) => h.categoryGroup === 'disasters');
    case 'fires':
      return hazards.filter((h) => h.categoryGroup === 'fires');
    case 'security':
      return hazards.filter((h) => h.categoryGroup === 'security');
    default:
      return [];
  }
}

export default function DisasterLegend({
  layers,
  onToggleLayer,
  hazards,
  sources = [],
  hazardsUpdatedAt = null,
  isHazardsStale = false,
  hazardsError = null,
  onRetryHazards,
  onSelectHazard,
  onFocusHazardLocation,
  defaultExpanded = true,
  compactMobile = false,
  resetNonce = 0,
  expandSignal = 0,
  collapseSignal = 0,
  onExpandChange,
}: DisasterLegendProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({});
  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();

  useEffect(() => {
    if (resetNonce > 0) {
      setExpandedLayers({});
      setExpanded(defaultExpanded);
    }
  }, [resetNonce, defaultExpanded]);

  useEffect(() => {
    if (expandSignal > 0) {
      setExpanded(true);
    }
  }, [expandSignal]);

  useEffect(() => {
    if (collapseSignal > 0) {
      setExpandedLayers({});
      setExpanded(false);
    }
  }, [collapseSignal]);

  const counts = useMemo(() => {
    let seismic = 0;
    let disasters = 0;
    let fires = 0;
    let security = 0;
    for (const h of hazards) {
      if (h.categoryGroup === 'seismic') seismic += 1;
      else if (h.categoryGroup === 'disasters') disasters += 1;
      else if (h.categoryGroup === 'fires') fires += 1;
      else if (h.categoryGroup === 'security') security += 1;
    }
    return { seismic, disasters, fires, security };
  }, [hazards]);

  const activeLayerCount = Object.values(layers).filter(Boolean).length;
  const degradedSources = useMemo(
    () => sources.filter((s) => s.status === 'degraded'),
    [sources]
  );
  const updatedTimeLabel = useMemo(
    () => formatLegendUpdatedAt(hazardsUpdatedAt),
    [hazardsUpdatedAt]
  );
  const hasFeedIssue = Boolean(hazardsError) || degradedSources.length > 0 || isHazardsStale;

  const toggleLayerAccordion = (key: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const layerItems: Array<{
    key: keyof LayerVisibility;
    label: string;
    detail: string;
    icon: string;
    color: string;
    accentClass: string;
    countText: string;
    hasDropdown: boolean;
  }> = [
    {
      key: 'seismic',
      label: 'Earthquakes (USGS)',
      detail: 'M4.5+ · Red M6+/Tsunami',
      icon: '💥',
      color: '#ef4444',
      accentClass: 'accent-red-500',
      countText: String(counts.seismic),
      hasDropdown: true,
    },
    {
      key: 'disasters',
      label: 'Storms, Floods & Tsunamis',
      detail: 'GDACS · EONET · NOAA PTWC/NWS',
      icon: '🌀',
      color: '#0ea5e9',
      accentClass: 'accent-sky-500',
      countText: String(counts.disasters),
      hasDropdown: true,
    },
    {
      key: 'fires',
      label: 'Wildfires & Volcanoes',
      detail: 'NASA EONET v3',
      icon: '🔥',
      color: '#ea580c',
      accentClass: 'accent-orange-500',
      countText: String(counts.fires),
      hasDropdown: true,
    },
    {
      key: 'security',
      label: 'Security, Conflict & Alerts',
      detail: 'UN News · GDACS Red',
      icon: '🚨',
      color: '#8b5cf6',
      accentClass: 'accent-violet-500',
      countText: String(counts.security),
      hasDropdown: true,
    },
    {
      key: 'windArrows',
      label: 'Wind & Storm Vectors',
      detail: 'Live directional flow',
      icon: '💨',
      color: '#38bdf8',
      accentClass: 'accent-cyan-500',
      countText: layers.windArrows ? 'ON' : 'OFF',
      hasDropdown: false,
    },
  ];

  if (!expanded) {
    return (
      <>
        <section
          data-tour-id="disaster-legend"
          aria-label="Disaster and Intelligence Layers Legend (Collapsed)"
          className="pointer-events-auto bg-slate-950/92 backdrop-blur-md border border-slate-800 hover:border-cyan-500/50 rounded-xl shadow-xl transition-colors"
        >
          <button
            type="button"
            onClick={() => {
              hideTip();
              setExpanded(true);
              onExpandChange?.(true);
            }}
            aria-expanded={false}
            {...tipHandlers('Expand Disaster & Intelligence Layers Legend')}
            className="min-h-[34px] px-2.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-slate-100 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">Legend</span>
            {hasFeedIssue && (
              <AlertTriangle
                className="w-3.5 h-3.5 text-amber-400 shrink-0"
                aria-label="Feed issue or stale hazard data"
              />
            )}
            <span className="font-mono-tabular text-[11px] text-cyan-300">
              {activeLayerCount}/5
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
          </button>
        </section>
        {tooltipPortal}
      </>
    );
  }

  return (
    <>
      <section
        data-tour-id="disaster-legend"
        aria-label="Disaster and Intelligence Layers Legend"
        className={`pointer-events-auto bg-slate-950/92 backdrop-blur-md border border-slate-800 hover:border-blue-500/50 rounded-xl shadow-2xl overflow-hidden flex flex-col transition-colors ${
          compactMobile
            ? 'w-[268px] max-w-full max-h-full'
            : 'w-[298px] shrink-0 max-h-[min(460px,calc(100dvh-160px))]'
        }`}
      >
        {/* Collapsible Header */}
        <button
          type="button"
          onClick={() => {
            hideTip();
            setExpanded(false);
            setExpandedLayers({});
            onExpandChange?.(false);
          }}
          aria-expanded={true}
          {...tipHandlers('Collapse Disaster Legend')}
          className="w-full px-3 py-2 bg-slate-900/90 border-b border-slate-800/90 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-800/70 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 shrink-0"
        >
        <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-slate-100 min-w-0">
          <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="truncate">Disaster Legend</span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono-tabular text-[11px] text-cyan-300">
            {activeLayerCount}/5 ON
          </span>
          <ChevronUp className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
        </span>
      </button>

      {/* Hazard Data Sources, Last-Updated & Feed Warning Header */}
      <div className="px-3 py-1.5 bg-slate-900/60 border-b border-slate-800/80 text-[10px] space-y-1 shrink-0">
        <div className="flex items-center justify-between gap-2 text-slate-300 font-mono-tabular">
          <span className="truncate text-slate-400">USGS · GDACS · EONET · NOAA · UN News</span>
          <span className={isHazardsStale ? 'text-amber-300 font-semibold shrink-0' : 'text-cyan-300 shrink-0'}>
            {hazardsUpdatedAt
              ? `${isHazardsStale ? 'Out of date · ' : 'Updated '}${updatedTimeLabel}`
              : 'Loading...'}
          </span>
        </div>
        {hasFeedIssue && (
          <div className="flex items-start justify-between gap-2 text-amber-300 leading-snug">
            <div className="flex items-start gap-1.5 min-w-0">
              <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {hazardsError
                  ? hazardsError
                  : degradedSources.length > 0
                    ? `Feed unavailable: ${degradedSources.map((s) => s.name).join(', ')}`
                    : 'Hazard data is out of date.'}
              </span>
            </div>
            {hazardsError && onRetryHazards && (
              <button
                type="button"
                onClick={onRetryHazards}
                className="underline font-semibold text-amber-200 hover:text-white cursor-pointer shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Legend Body */}
      <div className="p-2.5 space-y-2 overflow-y-auto">
        <div className="space-y-1.5">
          {layerItems.map((item) => {
            const active = layers[item.key];
            const isLayerExpanded = Boolean(expandedLayers[item.key]);
            const sourceEvents = item.hasDropdown ? getEventsForSource(item.key, hazards) : [];

            return (
              <div
                key={item.key}
                className={`rounded-lg border transition-colors ${
                  active
                    ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-slate-100'
                    : 'bg-slate-950/60 border-slate-800/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="px-2 py-1.5 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => onToggleLayer(item.key)}
                      className={`w-3.5 h-3.5 shrink-0 cursor-pointer ${item.accentClass}`}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
                      style={{ backgroundColor: item.color, opacity: active ? 1 : 0.4 }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold leading-tight truncate">
                        <span aria-hidden="true" className="mr-1">
                          {item.icon}
                        </span>
                        {item.label}
                      </span>
                      <span className="block text-[10px] text-slate-400 truncate">
                        {item.detail}
                      </span>
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono-tabular text-[11px] font-semibold text-cyan-300">
                      {item.countText}
                    </span>
                    {item.hasDropdown && (
                      <button
                        type="button"
                        onClick={(e) => {
                          hideTip();
                          toggleLayerAccordion(item.key, e);
                        }}
                        aria-label={`Toggle dropdown for ${item.label}`}
                        {...tipHandlers(isLayerExpanded ? 'Collapse event list' : 'Expand event list')}
                        className="w-6 h-6 rounded hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${isLayerExpanded ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>

                {/* Dropdown Event List showing 3 and scroll bar for more (similar to sidebar sources) */}
                {item.hasDropdown && isLayerExpanded && (
                  <div className="border-t border-slate-800/80 bg-slate-950/90 px-2 py-2 space-y-1">
                    <div className="flex items-center justify-between px-1 text-[10px] uppercase tracking-wider text-slate-400">
                      <span>Click to zoom &amp; focus</span>
                      <span className="font-mono-tabular">{sourceEvents.length}</span>
                    </div>

                    {sourceEvents.length === 0 ? (
                      <p className="text-[10px] text-slate-400 px-1 py-1">
                        No active events reported in this window.
                      </p>
                    ) : (
                      <div className="max-h-[170px] overflow-y-auto space-y-1 pr-0.5">
                        {sourceEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="flex items-stretch rounded-md bg-slate-900/90 border border-slate-800 hover:border-cyan-500/60 transition-colors overflow-hidden text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                hideTip();
                                onFocusHazardLocation?.(ev);
                              }}
                              {...tipHandlers(`Zoom to ${ev.title} (${ev.coordsStr})`)}
                              className="flex-1 min-w-0 px-2 py-1 text-left hover:bg-slate-800/70 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-semibold text-slate-100 truncate">
                                  <span aria-hidden="true">{ev.icon} </span>
                                  {ev.title}
                                </span>
                                <Crosshair className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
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
                              onClick={() => {
                                hideTip();
                                onSelectHazard?.(ev);
                              }}
                              aria-label={`Inspect details for ${ev.title}`}
                              {...tipHandlers('Open full event bulletin')}
                              className="w-7 shrink-0 border-l border-slate-800 flex items-center justify-center text-slate-400 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors cursor-pointer"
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

        {/* Severity & Map Pin Symbology Reference */}
        <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-[10px] text-slate-300">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#ef4444]" aria-hidden="true" />
              <span>Critical</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#f97316]" aria-hidden="true" />
              <span>Elevated</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#f59e0b]" aria-hidden="true" />
              <span>Moderate</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#8b5cf6]" aria-hidden="true" />
              <span>Watch</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-cyan-500 border border-white" aria-hidden="true" />
              <span>Probe</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 border border-white" aria-hidden="true" />
              <span>Your Pin</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 border border-white" aria-hidden="true" />
              <span>City Hub</span>
            </span>
          </div>
        </div>
      </div>
      </section>
      {tooltipPortal}
    </>
  );
}

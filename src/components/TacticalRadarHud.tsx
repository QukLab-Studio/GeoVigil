import {
  ChevronDown,
  ChevronUp,
  Crosshair,
  Globe2,
  LocateFixed,
  Minus,
  Plus,
  Radar,
  Ruler,
} from 'lucide-react';
import type { HazardEvent, RadiusState } from '../types/radar';
import { useViewportTooltip } from './ViewportTooltip';

interface TacticalRadarProps {
  probeCoords: { lat: number; lng: number; label: string } | null;
  activeRadius: RadiusState;
  onToggleRadius: (key: keyof RadiusState) => void;
  onCenterFocus: () => void;
  onSeeAll: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe: () => void;
  locatingUser?: boolean;
  rulerActive: boolean;
  hasRulerMeasurement: boolean;
  onToggleRuler: () => void;
  nearbyThreats: Array<HazardEvent & { distanceKm: number }>;
  onSelectHazard: (hazard: HazardEvent) => void;
  compact?: boolean;
  onMinimizeClick?: () => void;
}

interface TacticalRadarHudProps extends TacticalRadarProps {
  minimized: boolean;
  onToggleMinimize: () => void;
  embedded?: boolean;
}

export function TacticalRadarLensContent({
  probeCoords,
  activeRadius,
  onToggleRadius,
  onCenterFocus,
  onSeeAll,
  onZoomIn,
  onZoomOut,
  onLocateMe,
  locatingUser = false,
  rulerActive,
  hasRulerMeasurement,
  onToggleRuler,
  nearbyThreats,
  onSelectHazard,
  compact = false,
  onMinimizeClick,
}: TacticalRadarProps) {
  const nearest = nearbyThreats[0] ?? null;
  const isRulerOn = rulerActive || hasRulerMeasurement;
  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();

  return (
    <>
      <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {/* Header + Live Coordinates */}
      {!compact ? (
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800/90">
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-slate-100 min-w-0">
            <Radar className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Radar Lens</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tabular text-[11px] text-cyan-300">
              {probeCoords
                ? `${probeCoords.lat.toFixed(2)}, ${probeCoords.lng.toFixed(2)}`
                : 'Global View'}
            </span>
            {onMinimizeClick && (
              <button
                type="button"
                onClick={() => {
                  hideTip();
                  onMinimizeClick();
                }}
                {...tipHandlers('Minimize Radar Lens')}
                aria-label="Minimize Radar Lens HUD"
                className="w-6 h-6 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular bg-slate-900/70 border border-slate-800/80 rounded-lg px-2.5 py-1">
          <span className="text-slate-300 truncate">
            Focus: <strong className="text-white">{probeCoords ? probeCoords.label : 'None Selected'}</strong>
          </span>
          <span className="text-cyan-300 shrink-0">
            {probeCoords
              ? `${probeCoords.lat.toFixed(2)}°, ${probeCoords.lng.toFixed(2)}°`
              : 'World'}
          </span>
        </div>
      )}

      {/* Unified Compact 6-Button Toolbar */}
      <div className="grid grid-cols-6 gap-1">
        <button
          type="button"
          onClick={() => {
            hideTip();
            onLocateMe();
          }}
          disabled={locatingUser}
          {...tipHandlers('Find & zoom to my position')}
          aria-label="Find my position"
          className="min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/50 hover:bg-emerald-600/35 disabled:opacity-60 text-[10px] font-semibold text-emerald-200 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <LocateFixed className={`w-3.5 h-3.5 ${locatingUser ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span className="leading-none whitespace-nowrap">{locatingUser ? '...' : 'Find Me'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hideTip();
            onCenterFocus();
          }}
          {...tipHandlers('Center Focus on Active Target')}
          className="min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg bg-slate-900 border border-slate-700/90 hover:border-blue-500 hover:bg-slate-800 text-[10px] font-semibold text-slate-100 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <Crosshair className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span className="leading-none">Focus</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hideTip();
            onSeeAll();
          }}
          {...tipHandlers('Fit Global Overview')}
          className="min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg bg-slate-900 border border-slate-700/90 hover:border-blue-500 hover:bg-slate-800 text-[10px] font-semibold text-slate-100 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <Globe2 className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
          <span className="leading-none">World</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hideTip();
            onToggleRuler();
          }}
          aria-pressed={isRulerOn}
          {...tipHandlers('Measure Distance A to B')}
          className={`min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg border text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
            isRulerOn
              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
              : 'bg-slate-900 border-slate-700/90 hover:border-blue-500 hover:bg-slate-800 text-slate-100'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="leading-none">Ruler</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hideTip();
            onZoomIn();
          }}
          {...tipHandlers('Zoom In')}
          aria-label="Zoom In"
          className="min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg bg-slate-900 border border-slate-700/90 hover:border-blue-500 hover:bg-slate-800 text-[10px] font-semibold text-slate-100 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="leading-none">In</span>
        </button>

        <button
          type="button"
          onClick={() => {
            hideTip();
            onZoomOut();
          }}
          {...tipHandlers('Zoom Out')}
          aria-label="Zoom Out"
          className="min-h-[38px] md:min-h-[34px] px-1 py-1 rounded-lg bg-slate-900 border border-slate-700/90 hover:border-blue-500 hover:bg-slate-800 text-[10px] font-semibold text-slate-100 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="leading-none">Out</span>
        </button>
      </div>

      {/* Concentric Geodesic Radii Selector */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-400 px-0.5">
          <span>Geodesic Radii</span>
          <span className="text-cyan-400 font-mono-tabular">5 / 25 / 50 km</span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            aria-pressed={activeRadius.p1}
            onClick={() => onToggleRadius('p1')}
            className={`min-h-[36px] md:min-h-[34px] rounded-lg border px-1.5 py-1 text-center font-mono-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeRadius.p1
                ? 'bg-red-500/20 border-red-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <div className="text-[11px] font-bold leading-tight">5 km · P1</div>
          </button>

          <button
            type="button"
            aria-pressed={activeRadius.p2}
            onClick={() => onToggleRadius('p2')}
            className={`min-h-[36px] md:min-h-[34px] rounded-lg border px-1.5 py-1 text-center font-mono-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeRadius.p2
                ? 'bg-amber-500/20 border-amber-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <div className="text-[11px] font-bold leading-tight">25 km · P2</div>
          </button>

          <button
            type="button"
            aria-pressed={activeRadius.p3}
            onClick={() => onToggleRadius('p3')}
            className={`min-h-[36px] md:min-h-[34px] rounded-lg border px-1.5 py-1 text-center font-mono-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              activeRadius.p3
                ? 'bg-blue-500/20 border-blue-500 text-white'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <div className="text-[11px] font-bold leading-tight">50 km · P3</div>
          </button>
        </div>
      </div>

      {/* Live Proximity Threat Strip */}
      <div className="flex items-center justify-between gap-2 bg-slate-950/90 border border-slate-800/80 rounded-lg px-2.5 py-1.5 font-mono-tabular text-[11px]">
        {!compact && (
          <span className="text-slate-300 truncate min-w-0">
            Target:{' '}
            <strong className="text-white font-semibold">
              {probeCoords ? probeCoords.label : 'None Selected'}
            </strong>
          </span>
        )}
        <span className={compact ? 'w-full flex items-center justify-between gap-2' : 'shrink-0'}>
          {compact && <span className="text-slate-400 uppercase text-[10px]">50 km Perimeter</span>}
          {!probeCoords ? (
            <span className="text-slate-400">Pick city or map</span>
          ) : nearest ? (
            <button
              type="button"
              onClick={() => {
                hideTip();
                onSelectHazard(nearest);
              }}
              className="text-rose-400 hover:text-rose-300 font-semibold underline decoration-rose-400/50 underline-offset-2 cursor-pointer truncate"
              {...tipHandlers(`Inspect ${nearest.title} (${Math.round(nearest.distanceKm)} km)`)}
            >
              {nearbyThreats.length} active alert{nearbyThreats.length > 1 ? 's' : ''}
            </button>
          ) : (
            <strong className="text-emerald-400 font-semibold">0 alerts within 50km</strong>
          )}
        </span>
      </div>
      </div>
      {tooltipPortal}
    </>
  );
}


export default function TacticalRadarHud({
  minimized,
  onToggleMinimize,
  embedded = false,
  ...props
}: TacticalRadarHudProps) {
  const { tipHandlers, hideTip, tooltipPortal } = useViewportTooltip();

  if (minimized) {
    return (
      <>
        <section
          aria-label="Tactical Radar Lens HUD (Minimized)"
          className={`pointer-events-auto items-center gap-1.5 bg-slate-950/92 backdrop-blur-md border border-slate-800 hover:border-cyan-500/50 rounded-xl px-2.5 py-1.5 shadow-xl transition-colors shrink-0 ${
            embedded ? 'flex' : 'hidden xl:flex absolute top-3.5 right-3.5 z-20'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              hideTip();
              onToggleMinimize();
            }}
            aria-expanded={false}
            {...tipHandlers('Expand Radar Lens')}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-100 hover:text-white cursor-pointer"
          >
            <Radar className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Lens</span>
            <span className="font-mono-tabular text-[11px] text-cyan-300">
              {props.probeCoords
                ? `${props.probeCoords.lat.toFixed(1)}, ${props.probeCoords.lng.toFixed(1)}`
                : 'World'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideTip();
              props.onLocateMe();
            }}
            disabled={props.locatingUser}
            {...tipHandlers('Find & zoom to my position')}
            aria-label="Find my position"
            className="px-2 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/50 hover:bg-emerald-600/35 text-emerald-200 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${props.locatingUser ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{props.locatingUser ? 'Finding...' : 'Find Me'}</span>
          </button>
        </section>
        {tooltipPortal}
      </>
    );
  }

  return (
    <section
      data-tour-id="radar-lens"
      aria-label="Tactical Radar Lens HUD"
      className={`pointer-events-auto flex-col w-[288px] bg-slate-950/92 backdrop-blur-md border border-slate-800 hover:border-blue-500/50 rounded-xl p-3 shadow-2xl transition-colors shrink-0 ${
        embedded ? 'flex' : 'hidden xl:flex absolute top-3.5 right-3.5 z-20'
      }`}
    >
      <TacticalRadarLensContent {...props} onMinimizeClick={onToggleMinimize} />
    </section>
  );
}

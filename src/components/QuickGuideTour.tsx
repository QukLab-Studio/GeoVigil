import { ChevronLeft, ChevronRight, HelpCircle, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type CardPlacement = 'bottom' | 'top' | 'left' | 'right';

interface TourStep {
  targetId: string;
  badge: string;
  title: string;
  description: string;
  placement: CardPlacement;
}

const TOUR_STEPS: readonly TourStep[] = [
  {
    targetId: 'find-me',
    badge: '1 / 12 · Part 1 · Location & Radar',
    title: 'Find Me & 5 / 25 / 50 km Rings',
    description:
      'Tap Find Me (or Allow & Zoom In on start) to locate your position and display the 3 concentric threat radar rings (5 km, 25 km, and 50 km). You can zoom out or back in anytime using scroll, pinch, or + / -.',
    placement: 'bottom',
  },
  {
    targetId: 'see-all',
    badge: '2 / 12 · Part 1 · Full Overview',
    title: 'See All Countries',
    description:
      'Tap See All to zoom back out to the full global overview fitting every country and monitored hub inside your screen.',
    placement: 'bottom',
  },
  {
    targetId: 'center',
    badge: '3 / 12 · Part 1 · Focus Target',
    title: 'Center on Active Location',
    description:
      'Tap Center anytime to re-focus the map onto your current location, selected city, or pinned coordinate.',
    placement: 'bottom',
  },
  {
    targetId: 'search',
    badge: '4 / 12 · Part 1 · Global Lookup',
    title: 'Search Any Location',
    description:
      'Tap Search to look up any monitored regional hub, city, state, or country worldwide and inspect local conditions.',
    placement: 'bottom',
  },
  {
    targetId: 'reset',
    badge: '5 / 12 · Part 1 · Restore Defaults',
    title: 'Reset Map & Probes',
    description:
      'Tap Reset to clear active location probes, measurements, and selections and return to the default world view.',
    placement: 'bottom',
  },
  {
    targetId: 'projection',
    badge: '6 / 12 · Part 1 · Projection Mode',
    title: '2D Map or 3D Globe',
    description:
      'Switch anytime between the flat 2D Map and the interactive 3D Globe.',
    placement: 'bottom',
  },
  {
    targetId: 'billboard',
    badge: '7 / 12 · Part 2 · Live Ticker',
    title: 'In View Scrolling Billboard',
    description:
      'Shows monitored cities inside the current map view with live local times and active nearby hazard icons. Use Pause/Play or the 1x–15x selector to adjust scroll speed, or click any city chip to focus.',
    placement: 'bottom',
  },
  {
    targetId: 'radar-lens',
    badge: '8 / 12 · Part 2 · Tactical Controls',
    title: 'Radar Lens & Geodesic Radii',
    description:
      'Provides quick Focus, World, Find Me, A-to-B distance Ruler, and + / - zoom controls. Toggle the 5 km (P1), 25 km (P2), and 50 km (P3) perimeter rings or tap the alert summary to inspect nearby hazards.',
    placement: 'left',
  },
  {
    targetId: 'disaster-legend',
    badge: '9 / 12 · Part 2 · Hazard Layers',
    title: 'Disaster Legend & Live Feeds',
    description:
      'Toggle Earthquakes, Storms/Floods/Tsunamis, Wildfires/Volcanoes, Security Alerts, and Wind Vectors. Expand any category row to zoom to individual live events, check USGS/GDACS/EONET/NOAA freshness, and read severity colors.',
    placement: 'left',
  },
  {
    targetId: 'meteorologist-desk',
    badge: '10 / 12 · Part 2 · Weather Outlook',
    title: 'Bottom Meteorologist Desk',
    description:
      'Displays a 4-column local weather outlook for any selected city or map coordinate: Hourly Weather Progression, Environmental & Bio Indices (precip risk, UV, US AQI), Lifestyle Guidance, and Alerts powered by Open-Meteo.com.',
    placement: 'top',
  },
  {
    targetId: 'sidebar-drawer',
    badge: '11 / 12 · Part 3 · Settings & Hubs',
    title: 'Settings & Search Sidebar',
    description:
      'Open the left drawer anytime to search places globally, browse 250 monitored regional hubs, calibrate the World Clock, switch Light/Dark mode and font scale, adjust USGS feed thresholds, or read About & Terms.',
    placement: 'right',
  },
  {
    targetId: 'exit-app',
    badge: '12 / 12 · Part 3 · Safe Exit',
    title: 'Exit App & Clear Personal Data',
    description:
      'Tap Exit App when finished to review active pins, coordinates, and saved preferences and clear all browser session traces before leaving. Press Help anytime to turn this guide ON or OFF.',
    placement: 'bottom',
  },
];

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface QuickGuideTourProps {
  open: boolean;
  onClose: () => void;
  onTargetChange?: (targetId: string | null) => void;
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
}

function computeCardPosition(
  targetRect: RectBox | null,
  placement: CardPlacement,
  viewport: { w: number; h: number },
  cardWidth: number,
  cardHeight: number
): { left: number; top: number } {
  const margin = 12;
  const gap = 14;
  const topSafe = 60;
  const bottomSafe = 12;
  const maxLeft = Math.max(margin, viewport.w - cardWidth - margin);
  const maxTop = Math.max(topSafe, viewport.h - cardHeight - bottomSafe);

  if (!targetRect) {
    return {
      left: clamp((viewport.w - cardWidth) / 2, margin, maxLeft),
      top: clamp(72, topSafe, maxTop),
    };
  }

  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetRight = targetRect.left + targetRect.width;
  const targetBottom = targetRect.top + targetRect.height;

  if (placement === 'left') {
    const leftSideSpace = targetRect.left - gap - margin;
    if (leftSideSpace >= cardWidth) {
      return {
        left: targetRect.left - gap - cardWidth,
        top: clamp(targetRect.top, topSafe, maxTop),
      };
    }
    const aboveSpace = targetRect.top - gap - topSafe;
    if (aboveSpace >= cardHeight) {
      return {
        left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
        top: targetRect.top - gap - cardHeight,
      };
    }
    const belowSpace = viewport.h - bottomSafe - (targetBottom + gap);
    if (belowSpace >= cardHeight) {
      return {
        left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
        top: targetBottom + gap,
      };
    }
    return {
      left: clamp((viewport.w - cardWidth) / 2, margin, maxLeft),
      top: targetRect.top > viewport.h / 2 ? topSafe : maxTop,
    };
  }

  if (placement === 'right') {
    const rightSideSpace = viewport.w - margin - (targetRight + gap);
    if (rightSideSpace >= cardWidth) {
      return {
        left: targetRight + gap,
        top: clamp(targetRect.top + 56, topSafe, maxTop),
      };
    }
    return {
      left: maxLeft,
      top: maxTop,
    };
  }

  if (placement === 'top') {
    const aboveTop = targetRect.top - gap - cardHeight;
    if (aboveTop >= topSafe) {
      return {
        left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
        top: aboveTop,
      };
    }
    return {
      left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
      top: topSafe,
    };
  }

  const belowTop = targetBottom + gap;
  if (belowTop + cardHeight <= viewport.h - bottomSafe) {
    return {
      left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
      top: clamp(belowTop, topSafe, maxTop),
    };
  }
  return {
    left: clamp(targetCenterX - cardWidth / 2, margin, maxLeft),
    top: clamp(targetRect.top - gap - cardHeight, topSafe, maxTop),
  };
}

export default function QuickGuideTour({
  open,
  onClose,
  onTargetChange,
}: QuickGuideTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [helpBtnRect, setHelpBtnRect] = useState<RectBox | null>(null);
  const [cardHeight, setCardHeight] = useState(244);
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1280, h: 800 }
  );

  const cardRef = useRef<HTMLDivElement | null>(null);
  const onTargetChangeRef = useRef(onTargetChange);
  onTargetChangeRef.current = onTargetChange;

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    } else {
      setTargetRect(null);
      setHelpBtnRect(null);
    }
  }, [open]);

  const activeStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (!open) return;
    onTargetChangeRef.current?.(activeStep.targetId);
  }, [open, activeStep.targetId]);

  const measureRects = useCallback(() => {
    if (!open || typeof document === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    if (cardRef.current) {
      const ch = cardRef.current.getBoundingClientRect().height;
      if (ch > 0) {
        setCardHeight(ch);
      }
    }

    const el = document.querySelector<HTMLElement>(`[data-tour-id="${activeStep.targetId}"]`);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTargetRect({ left: r.left, top: r.top, width: r.width, height: r.height });
      }
    } else {
      setTargetRect(null);
    }

    const helpEl = document.querySelector<HTMLElement>('[data-tour-id="help-toggle"]');
    if (helpEl) {
      const hr = helpEl.getBoundingClientRect();
      if (hr.width > 0 && hr.height > 0) {
        setHelpBtnRect({ left: hr.left, top: hr.top, width: hr.width, height: hr.height });
      }
    }
  }, [open, activeStep.targetId]);

  useEffect(() => {
    if (!open) return;

    const el = document.querySelector<HTMLElement>(`[data-tour-id="${activeStep.targetId}"]`);
    if (el && el.closest('[role="toolbar"]')) {
      try {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      } catch {
        // Ignore smooth scroll unsupported
      }
    }

    measureRects();
    const t0 = window.setTimeout(measureRects, 60);
    const t1 = window.setTimeout(measureRects, 180);
    const t2 = window.setTimeout(measureRects, 320);

    const scrollParent = el?.closest('[role="toolbar"]');
    const onScrollOrResize = () => {
      window.requestAnimationFrame(measureRects);
    };

    const ro = new ResizeObserver(onScrollOrResize);
    if (el) ro.observe(el);
    if (cardRef.current) ro.observe(cardRef.current);

    window.addEventListener('resize', onScrollOrResize);
    scrollParent?.addEventListener('scroll', onScrollOrResize, { passive: true });

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener('resize', onScrollOrResize);
      scrollParent?.removeEventListener('scroll', onScrollOrResize);
    };
  }, [open, activeStep.targetId, measureRects]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIndex((i) => (i < TOUR_STEPS.length - 1 ? i + 1 : i));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((i) => (i > 0 ? i - 1 : 0));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const pad = 4;
  const spotlightLeft = targetRect ? clamp(targetRect.left - pad, 2, viewport.w - 4) : 0;
  const spotlightTop = targetRect ? clamp(targetRect.top - pad, 2, viewport.h - 4) : 0;
  const spotlightWidth = targetRect
    ? Math.min(viewport.w - spotlightLeft - 2, targetRect.width + pad * 2)
    : 0;
  const spotlightHeight = targetRect
    ? Math.min(viewport.h - spotlightTop - 2, targetRect.height + pad * 2)
    : 0;

  const cardWidth = Math.min(368, Math.max(264, viewport.w - 24));
  const { left: cardLeft, top: cardTop } = computeCardPosition(
    targetRect,
    activeStep.placement,
    viewport,
    cardWidth,
    cardHeight
  );

  return (
    <div
      className="fixed inset-0 z-[65] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      aria-describedby="quick-guide-desc"
    >
      {/* Click outside card turns tutorial OFF cleanly */}
      <div
        className={`fixed inset-0 ${targetRect ? 'bg-transparent' : 'bg-slate-950/70 backdrop-blur-[1px]'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Live Spotlight Cutout around highlighted control or panel */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed rounded-lg border-2 border-cyan-400 pointer-events-none transition-all duration-150"
          style={{
            left: spotlightLeft,
            top: spotlightTop,
            width: spotlightWidth,
            height: spotlightHeight,
            boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.68)',
          }}
        />
      )}

      {/* Keep header Help button directly clickable to toggle tutorial OFF */}
      {helpBtnRect && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Turn off step-by-step tutorial"
          className="fixed rounded-lg border-2 border-cyan-300/80 bg-transparent cursor-pointer z-[67] focus-visible:outline-2 focus-visible:outline-cyan-400"
          style={{
            left: helpBtnRect.left - 2,
            top: helpBtnRect.top - 2,
            width: helpBtnRect.width + 4,
            height: helpBtnRect.height + 4,
          }}
        />
      )}

      {/* Quick Guide Step Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: cardLeft,
          top: cardTop,
          width: cardWidth,
        }}
        className="fixed z-[68] max-h-[calc(100dvh-72px)] overflow-y-auto bg-slate-950 border border-cyan-500/60 rounded-xl shadow-2xl p-4 space-y-3 select-text transition-all duration-150"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-cyan-400">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{activeStep.badge}</span>
            </div>
            <h2 id="quick-guide-title" className="text-sm font-bold text-white leading-snug">
              {activeStep.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Turn off Help tutorial"
            className="min-w-[32px] min-h-[32px] -mr-1 -mt-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p id="quick-guide-desc" className="text-xs text-slate-300 leading-relaxed">
          {activeStep.description}
        </p>

        {/* Step Progress Bar (12 steps) */}
        <div className="flex items-center gap-1">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.targetId}
              type="button"
              aria-label={`Step ${idx + 1}: ${s.title}`}
              aria-current={idx === stepIndex ? 'step' : undefined}
              onClick={() => setStepIndex(idx)}
              className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                idx <= stepIndex ? 'bg-cyan-400' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            />
          ))}
        </div>

        {/* Navigation Controls */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/90">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Turn Off
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="min-h-[36px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isLast ? 'Done' : 'Next'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

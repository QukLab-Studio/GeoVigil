import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Globe2,
  Info,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Radio,
  RefreshCw,
  RotateCcw,
  Ruler,
  Search,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import type { FeedSourceStatus, ThemeMode, ViewMode } from '../types/radar';

interface HeaderBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  onSeeAllCountries: () => void;
  onResetApp: () => void;
  onCenterMap: () => void;
  mapSearchOpen: boolean;
  onToggleMapSearch: () => void;
  onLocateMe: () => void;
  locatingUser: boolean;
  rulerActive: boolean;
  hasRulerMeasurement: boolean;
  onToggleRuler: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAutoSyncedTime: boolean;
  deviceLocalTimeText: string;
  timeInputValue: string;
  onTimeInputChange: (value: string) => void;
  onSyncDeviceClock: () => void;
  utcClockText: string;
  sources: FeedSourceStatus[];
  loadingHazards: boolean;
  onOpenAbout: () => void;
  onExitApp: () => void;
}

export default function HeaderBar({
  sidebarOpen,
  onToggleSidebar,
  viewMode,
  onChangeViewMode,
  onSeeAllCountries,
  onResetApp,
  onCenterMap,
  mapSearchOpen,
  onToggleMapSearch,
  onLocateMe,
  locatingUser,
  rulerActive,
  hasRulerMeasurement,
  onToggleRuler,
  theme,
  onToggleTheme,
  isAutoSyncedTime,
  deviceLocalTimeText,
  timeInputValue,
  onTimeInputChange,
  onSyncDeviceClock,
  utcClockText,
  sources,
  loadingHazards,
  onOpenAbout,
  onExitApp,
}: HeaderBarProps) {
  const anyActive = sources.some((s) => s.status === 'active');
  const allDegraded = sources.length > 0 && sources.every((s) => s.status === 'degraded');

  const feedLabel = loadingHazards
    ? 'SYNCING FEEDS'
    : allDegraded
      ? 'FEED DEGRADED'
      : anyActive
        ? 'LIVE FEEDS'
        : 'STANDBY';

  const feedTone = loadingHazards
    ? 'text-cyan-300'
    : allDegraded
      ? 'text-amber-300'
      : 'text-emerald-400';

  const dotTone = loadingHazards
    ? 'bg-cyan-400'
    : allDegraded
      ? 'bg-amber-400'
      : 'bg-emerald-400';

  const isRulerOn = rulerActive || hasRulerMeasurement;

  const toolbarScrollRef = useRef<HTMLDivElement | null>(null);
  const toolbarTrackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  // Viewport-clamped tooltip state (prevents native title tips from overflowing screen edges)
  const [tipState, setTipState] = useState<{ text: string; el: HTMLElement } | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number; ready: boolean }>({
    left: 8,
    top: 58,
    ready: false,
  });
  const tooltipElRef = useRef<HTMLDivElement | null>(null);
  const touchHoldTimerRef = useRef<number | null>(null);
  const autoHideTimerRef = useRef<number | null>(null);

  const clearTipTimers = useCallback(() => {
    if (touchHoldTimerRef.current !== null) {
      window.clearTimeout(touchHoldTimerRef.current);
      touchHoldTimerRef.current = null;
    }
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
  }, []);

  const hideTip = useCallback(() => {
    clearTipTimers();
    setTipState(null);
  }, [clearTipTimers]);

  const showTip = useCallback(
    (el: HTMLElement, text: string, autoHideMs?: number) => {
      clearTipTimers();
      setTipPos((prev) => ({ ...prev, ready: false }));
      setTipState({ text, el });
      if (autoHideMs) {
        autoHideTimerRef.current = window.setTimeout(() => {
          setTipState(null);
          autoHideTimerRef.current = null;
        }, autoHideMs);
      }
    },
    [clearTipTimers]
  );

  useEffect(() => {
    return () => clearTipTimers();
  }, [clearTipTimers]);

  useLayoutEffect(() => {
    if (!tipState || !tooltipElRef.current) return;
    const margin = 8;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const anchorRect = tipState.el.getBoundingClientRect();
    const tipRect = tooltipElRef.current.getBoundingClientRect();
    const tipWidth = tipRect.width;
    const tipHeight = tipRect.height;

    const idealLeft = anchorRect.left + anchorRect.width / 2 - tipWidth / 2;
    const clampedLeft = Math.max(
      margin,
      Math.min(Math.round(idealLeft), vw - tipWidth - margin)
    );

    let top = Math.round(anchorRect.bottom + 6);
    if (top + tipHeight > vh - margin) {
      top = Math.max(margin, Math.round(anchorRect.top - tipHeight - 6));
    }

    setTipPos({ left: clampedLeft, top, ready: true });
  }, [tipState]);

  useEffect(() => {
    if (!tipState) return;
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideTip();
    };
    const onDismiss = () => hideTip();
    const onOutsidePointerDown = (e: globalThis.PointerEvent) => {
      if (e.target instanceof Node && !tipState.el.contains(e.target)) {
        hideTip();
      }
    };
    window.addEventListener('keydown', onEscape);
    window.addEventListener('resize', onDismiss);
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => {
      window.removeEventListener('keydown', onEscape);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('pointerdown', onOutsidePointerDown, true);
    };
  }, [tipState, hideTip]);

  const tipHandlers = useCallback(
    (text: string) => ({
      onPointerEnter: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'touch') {
          showTip(e.currentTarget, text);
        }
      },
      onPointerLeave: (e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== 'touch') {
          hideTip();
        }
      },
      onTouchStart: (e: TouchEvent<HTMLElement>) => {
        const target = e.currentTarget;
        clearTipTimers();
        touchHoldTimerRef.current = window.setTimeout(() => {
          showTip(target, text, 2400);
          touchHoldTimerRef.current = null;
        }, 260);
      },
      onTouchEnd: () => {
        if (touchHoldTimerRef.current !== null) {
          window.clearTimeout(touchHoldTimerRef.current);
          touchHoldTimerRef.current = null;
        }
      },
      onTouchMove: () => clearTipTimers(),
      onTouchCancel: () => hideTip(),
      onFocus: (e: FocusEvent<HTMLElement>) => {
        try {
          if (e.currentTarget.matches(':focus-visible')) {
            showTip(e.currentTarget, text);
          }
        } catch {
          // Ignore selector errors in older environments
        }
      },
      onBlur: () => hideTip(),
    }),
    [clearTipTimers, hideTip, showTip]
  );

  const syncToolbarArrows = useCallback(() => {
    const scrollEl = toolbarScrollRef.current;
    const trackEl = toolbarTrackRef.current;
    if (!scrollEl || !trackEl) return;

    const items = Array.from(
      trackEl.querySelectorAll<HTMLElement>('[data-toolbar-item="true"]')
    );
    const gap = window.innerWidth >= 1280 ? 8 : 6;
    const itemsWidth =
      items.reduce((sum, item) => sum + item.offsetWidth, 0) +
      Math.max(0, items.length - 1) * gap;

    const overflowing = itemsWidth > scrollEl.clientWidth + 2;
    setHasHorizontalOverflow(overflowing);

    if (!overflowing) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }

    setCanScrollLeft(scrollEl.scrollLeft > 3);
    setCanScrollRight(scrollEl.scrollLeft + scrollEl.clientWidth < scrollEl.scrollWidth - 3);
  }, []);

  useEffect(() => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    syncToolbarArrows();

    const ro = new ResizeObserver(syncToolbarArrows);
    ro.observe(el);
    if (toolbarTrackRef.current) {
      ro.observe(toolbarTrackRef.current);
    }
    const handleScroll = () => {
      syncToolbarArrows();
      hideTip();
    };
    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', syncToolbarArrows);
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', syncToolbarArrows);
    };
  }, [syncToolbarArrows, hideTip]);

  const scrollToolbar = useCallback((direction: 'left' | 'right') => {
    const scrollEl = toolbarScrollRef.current;
    const trackEl = toolbarTrackRef.current;
    if (!scrollEl || !trackEl) return;

    const items = Array.from(
      trackEl.querySelectorAll<HTMLElement>('[data-toolbar-item="true"]')
    );
    if (items.length === 0) return;

    const scrollRect = scrollEl.getBoundingClientRect();
    const viewportCenterX = scrollRect.left + scrollRect.width / 2;
    let closestIdx = 0;
    let minDistance = Infinity;
    items.forEach((item, idx) => {
      const itemRect = item.getBoundingClientRect();
      const itemCenterX = itemRect.left + itemRect.width / 2;
      const dist = Math.abs(itemCenterX - viewportCenterX);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = idx;
      }
    });

    const targetIdx =
      direction === 'left'
        ? Math.max(0, closestIdx - 1)
        : Math.min(items.length - 1, closestIdx + 1);
    const targetItem = items[targetIdx];
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const targetRect = targetItem.getBoundingClientRect();
    const delta = targetRect.left + targetRect.width / 2 - viewportCenterX;

    const targetLeft =
      targetIdx === 0
        ? 0
        : targetIdx === items.length - 1
          ? maxScroll
          : Math.max(0, Math.min(maxScroll, Math.round(scrollEl.scrollLeft + delta)));

    scrollEl.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  }, []);

  const centerToolbarItem = useCallback(
    (el: HTMLElement) => {
      if (!hasHorizontalOverflow) return;
      const scrollEl = toolbarScrollRef.current;
      if (!scrollEl) return;
      const scrollRect = scrollEl.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const delta = elRect.left + elRect.width / 2 - (scrollRect.left + scrollRect.width / 2);
      const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
      const targetLeft = Math.max(0, Math.min(maxScroll, Math.round(scrollEl.scrollLeft + delta)));
      scrollEl.scrollTo({ left: targetLeft, behavior: 'smooth' });
    },
    [hasHorizontalOverflow]
  );

  const actionBtnBaseClass =
    'h-[34px] px-2 sm:px-2.5 rounded-lg border text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 lg:flex-1 lg:min-w-[76px] lg:max-w-[118px] snap-center lg:snap-none cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 transition-colors';

  const tooltipPortal =
    tipState && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={tooltipElRef}
            role="tooltip"
            style={{ left: tipPos.left, top: tipPos.top }}
            className={`fixed z-[70] pointer-events-none max-w-[calc(100vw-16px)] px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-slate-700/90 text-slate-100 text-[11px] font-medium leading-snug text-center shadow-xl backdrop-blur-md transition-opacity duration-100 ${
              tipPos.ready ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {tipState.text}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <header className="h-[52px] shrink-0 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-1.5 sm:px-3.5 flex items-center justify-between gap-1 sm:gap-3 z-40">
        {/* Left Zone: Hamburger + Brand */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              hideTip();
              onToggleSidebar();
            }}
            aria-expanded={sidebarOpen}
            aria-controls="sidebarDrawer"
            aria-label={sidebarOpen ? 'Close settings and regions drawer' : 'Open settings and regions drawer'}
            {...tipHandlers(sidebarOpen ? 'Close settings & regions menu' : 'Open settings & regions menu')}
            className="min-w-[36px] min-h-[36px] sm:min-w-[38px] sm:min-h-[38px] rounded-lg bg-slate-900 border border-slate-700/80 text-slate-100 hover:bg-slate-800 hover:border-cyan-500/60 focus-visible:outline-2 focus-visible:outline-cyan-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideTip();
              onOpenAbout();
            }}
            aria-label="Open About and Legal Disclaimer"
            {...tipHandlers('GeoVigil · About & Legal Disclaimer')}
            className="font-mono-tabular font-extrabold text-[10px] sm:text-xs leading-[1.05] tracking-wide text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md shadow-sm flex flex-col items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <span>Geo</span>
            <span>Vigil</span>
          </button>
        </div>

        {/* Center Zone: Mobile Left/Right Arrow Carousel + Standardized Buttons (Stretches to occupy middle on PC) */}
        <div className="flex-1 min-w-0 flex items-center justify-center gap-1 lg:px-3">
          <button
            type="button"
            onClick={() => {
              hideTip();
              scrollToolbar('left');
            }}
            disabled={!canScrollLeft}
            aria-label="Previous toolbar buttons"
            {...tipHandlers('Scroll controls left')}
            className={`${
              hasHorizontalOverflow ? 'flex' : 'flex lg:hidden'
            } min-w-[24px] sm:min-w-[28px] h-[34px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200 items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400`}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div
            ref={toolbarScrollRef}
            className={`flex-1 min-w-0 overflow-x-auto no-scrollbar scroll-smooth ${
              hasHorizontalOverflow ? 'snap-x snap-proximity' : ''
            }`}
            role="toolbar"
            aria-label="Map projection and focus controls"
          >
            <div
              ref={toolbarTrackRef}
              className={`relative flex items-center gap-1.5 w-max mx-auto lg:w-full lg:max-w-[920px] lg:justify-between xl:gap-2 ${
                hasHorizontalOverflow ? 'px-[calc(50%-46px)] lg:px-0' : ''
              }`}
            >
              <div
                data-toolbar-item="true"
                className="h-[34px] flex items-center bg-slate-900/90 border border-slate-800 rounded-lg p-0.5 gap-0.5 shrink-0 snap-center lg:snap-none"
                role="group"
                aria-label="Projection mode"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    hideTip();
                    centerToolbarItem(e.currentTarget.parentElement ?? e.currentTarget);
                    onChangeViewMode('2D');
                  }}
                  aria-pressed={viewMode === '2D'}
                  {...tipHandlers('Switch to 2D flat map')}
                  className={`h-[28px] px-1.5 sm:px-2.5 rounded-md text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                    viewMode === '2D'
                      ? 'bg-blue-600/25 text-sky-200 border border-blue-500/50'
                      : 'text-slate-300 hover:text-white border border-transparent'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">2D</span>
                  <span className="hidden sm:inline">2D Map</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    hideTip();
                    centerToolbarItem(e.currentTarget.parentElement ?? e.currentTarget);
                    onChangeViewMode('3D');
                  }}
                  aria-pressed={viewMode === '3D'}
                  {...tipHandlers('Switch to 3D globe')}
                  className={`h-[28px] px-1.5 sm:px-2.5 rounded-md text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                    viewMode === '3D'
                      ? 'bg-blue-600/25 text-sky-200 border border-blue-500/50'
                      : 'text-slate-300 hover:text-white border border-transparent'
                  }`}
                >
                  <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">3D</span>
                  <span className="hidden sm:inline">3D Globe</span>
                </button>
              </div>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onToggleMapSearch();
                }}
                aria-pressed={mapSearchOpen}
                aria-label="Toggle pop-out city search dialogue"
                {...tipHandlers('Open pop-out city and location search')}
                className={`${actionBtnBaseClass} ${
                  mapSearchOpen
                    ? 'bg-blue-600/25 border-blue-500/60 text-sky-200'
                    : 'bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-cyan-500/60 hover:bg-slate-800'
                }`}
              >
                <Search className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>Search</span>
              </button>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onLocateMe();
                }}
                disabled={locatingUser}
                aria-label="Find and zoom to my current position"
                {...tipHandlers('Find & zoom to your live position')}
                className={`${actionBtnBaseClass} bg-emerald-600/20 border-emerald-500/50 text-emerald-200 hover:text-white hover:bg-emerald-600/35 disabled:opacity-60`}
              >
                <LocateFixed className={`w-3.5 h-3.5 shrink-0 ${locatingUser ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="sm:hidden">{locatingUser ? 'Find...' : 'Locate'}</span>
                <span className="hidden sm:inline">{locatingUser ? 'Finding...' : 'Find Me'}</span>
              </button>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onToggleRuler();
                }}
                aria-pressed={isRulerOn}
                aria-label="Toggle distance ruler A to B"
                {...tipHandlers('Measure geodesic distance from A to B (Left-click after B cancels)')}
                className={`${actionBtnBaseClass} ${
                  isRulerOn
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-blue-500/60 hover:bg-slate-800'
                }`}
              >
                <Ruler className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ruler</span>
              </button>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onSeeAllCountries();
                }}
                aria-label="Fit all countries and monitored hubs in view"
                {...tipHandlers('Fit all countries and monitored hubs in view')}
                className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-blue-500/60 hover:bg-slate-800`}
              >
                <Globe2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">All</span>
                <span className="hidden sm:inline">See All</span>
              </button>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onResetApp();
                }}
                aria-label="Reset app to default world overview"
                {...tipHandlers('Reset view back to default full world map')}
                className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-cyan-500/60 hover:bg-slate-800`}
              >
                <RotateCcw className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                data-toolbar-item="true"
                onClick={(e) => {
                  hideTip();
                  centerToolbarItem(e.currentTarget);
                  onCenterMap();
                }}
                {...tipHandlers('Center map on selected focus coordinates')}
                className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-blue-500/60 hover:bg-slate-800`}
              >
                <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                <span>Center</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              hideTip();
              scrollToolbar('right');
            }}
            disabled={!canScrollRight}
            aria-label="Next toolbar buttons"
            {...tipHandlers('Scroll controls right')}
            className={`${
              hasHorizontalOverflow ? 'flex' : 'flex lg:hidden'
            } min-w-[24px] sm:min-w-[28px] h-[34px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200 items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400`}
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Right Zone: Synced Clock + Feeds + Light/Dark Toggle + About/Disclaimer */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="hidden 2xl:flex items-center gap-1.5 bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 font-mono-tabular text-[11px]">
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase whitespace-nowrap ${
                isAutoSyncedTime
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {isAutoSyncedTime ? 'AUTO-SYNC' : 'MANUAL'}
            </span>
            <input
              id="headerTimeInput"
              aria-label="Local reference clock"
              type="datetime-local"
              value={timeInputValue}
              onChange={(e) => onTimeInputChange(e.target.value)}
              {...tipHandlers('Auto-synced to your device clock — edit to calibrate manually')}
              className="bg-slate-950 border border-slate-700 text-slate-100 rounded px-1.5 py-0.5 text-[11px] focus:outline-none focus:border-cyan-400 select-text"
            />
            {!isAutoSyncedTime && (
              <button
                type="button"
                onClick={() => {
                  hideTip();
                  onSyncDeviceClock();
                }}
                {...tipHandlers('Re-sync clock to device time')}
                className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Sync</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono-tabular text-[11px] shrink-0">
            <div className={`hidden lg:flex items-center gap-1.5 ${feedTone} font-semibold whitespace-nowrap`}>
              <span className={`w-2 h-2 rounded-full ${dotTone} motion-safe-pulse`} aria-hidden="true" />
              <Radio className="w-3.5 h-3.5 sm:hidden" aria-hidden="true" />
              <span>{feedLabel}</span>
            </div>

            <div
              className="hidden sm:flex flex-col items-end leading-tight whitespace-nowrap"
              {...tipHandlers(
                isAutoSyncedTime
                  ? 'Auto-synchronized with device local time'
                  : 'Manual clock calibration active'
              )}
            >
              <span className="text-[11px] font-semibold text-cyan-300">{deviceLocalTimeText}</span>
              <span className="text-[9px] text-slate-400">{utcClockText}</span>
            </div>
          </div>

          {/* Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={() => {
              hideTip();
              onToggleTheme();
            }}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-pressed={theme === 'light'}
            {...tipHandlers(theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode')}
            className="min-w-[32px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 text-slate-200 hover:text-cyan-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-sky-400" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              hideTip();
              onOpenAbout();
            }}
            aria-label="Open About and Legal Terms"
            {...tipHandlers('About, Credits & Legal Terms')}
            className="min-w-[32px] min-h-[34px] sm:min-w-[36px] sm:min-h-[36px] px-1.5 sm:px-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 text-slate-200 hover:text-cyan-300 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline text-[11px] font-semibold whitespace-nowrap">
              About &amp; Terms
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              hideTip();
              onExitApp();
            }}
            aria-label="Exit App and Clear Personal Data"
            {...tipHandlers('Exit App & Clear Personal Data Traces')}
            className="min-w-[32px] h-[34px] sm:min-w-[36px] sm:h-[36px] px-1.5 sm:px-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 hover:border-rose-500 hover:bg-rose-900/40 text-rose-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-rose-400 font-semibold text-xs"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">Exit App</span>
          </button>
        </div>
      </header>
      {tooltipPortal}
    </>
  );
}

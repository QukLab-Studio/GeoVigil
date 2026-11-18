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
  User,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  signedInEmail?: string | null;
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
  signedInEmail,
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
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncToolbarArrows = useCallback(() => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    const el = toolbarScrollRef.current;
    if (!el) return;
    syncToolbarArrows();

    const ro = new ResizeObserver(syncToolbarArrows);
    ro.observe(el);
    if (el.firstElementChild) {
      ro.observe(el.firstElementChild);
    }
    el.addEventListener('scroll', syncToolbarArrows, { passive: true });
    window.addEventListener('resize', syncToolbarArrows);
    return () => {
      ro.disconnect();
      el.removeEventListener('scroll', syncToolbarArrows);
      window.removeEventListener('resize', syncToolbarArrows);
    };
  }, [syncToolbarArrows]);

  const scrollToolbar = useCallback((direction: 'left' | 'right') => {
    const el = toolbarScrollRef.current;
    const row = el?.firstElementChild as HTMLElement | null;
    if (!el || !row) return;

    const items = Array.from(row.children) as HTMLElement[];
    if (items.length === 0) return;

    const elRect = el.getBoundingClientRect();
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targets = items.map((item) => {
      const r = item.getBoundingClientRect();
      const itemCenterInContent = el.scrollLeft + (r.left - elRect.left) + r.width / 2;
      return Math.max(0, Math.min(maxScroll, Math.round(itemCenterInContent - el.clientWidth / 2)));
    });

    let nextLeft: number | undefined;
    if (direction === 'right') {
      nextLeft = targets.find((t) => t > el.scrollLeft + 8);
      if (nextLeft === undefined) nextLeft = maxScroll;
    } else {
      for (let i = targets.length - 1; i >= 0; i -= 1) {
        if (targets[i] < el.scrollLeft - 8) {
          nextLeft = targets[i];
          break;
        }
      }
      if (nextLeft === undefined) nextLeft = 0;
    }

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({
      left: nextLeft,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, []);

  const hasHorizontalOverflow = canScrollLeft || canScrollRight;
  const actionBtnBaseClass =
    'h-[34px] px-2 sm:px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 lg:flex-1 lg:min-w-[76px] lg:max-w-[118px] snap-center cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 transition-colors';

  return (
    <header className="h-[52px] shrink-0 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 px-1.5 sm:px-3.5 flex items-center justify-between gap-1.5 sm:gap-3 z-40">
      {/* Left Zone: Hamburger + Brand */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="sidebarDrawer"
          aria-label={sidebarOpen ? 'Close settings and regions drawer' : 'Open settings and regions drawer'}
          className="min-w-[40px] min-h-[40px] md:min-w-[38px] md:min-h-[38px] rounded-lg bg-slate-900 border border-slate-700/80 text-slate-100 hover:bg-slate-800 hover:border-cyan-500/60 focus-visible:outline-2 focus-visible:outline-cyan-400 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          title="GeoVigil · About & Legal Disclaimer"
          aria-label="Open About and Legal Disclaimer"
          className="font-mono-tabular font-extrabold text-[11px] sm:text-xs leading-[1.05] tracking-wide text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 px-2 py-1 rounded-md shadow-sm flex flex-col items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          <span>Geo</span>
          <span>Vigil</span>
        </button>
      </div>

      {/* Center Zone: Mobile Left/Right Arrow Carousel + Standardized Buttons (Stretches to occupy middle on PC) */}
      <div className="flex-1 min-w-0 flex items-center justify-center gap-1 lg:px-3">
        <button
          type="button"
          onClick={() => scrollToolbar('left')}
          disabled={!canScrollLeft}
          aria-label="Previous toolbar buttons"
          title="Scroll controls left"
          className={`${
            hasHorizontalOverflow ? 'flex' : 'flex lg:hidden'
          } min-w-[28px] h-[34px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200 items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400`}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <div
          ref={toolbarScrollRef}
          className="flex-1 min-w-0 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-proximity"
          role="toolbar"
          aria-label="Map projection and focus controls"
        >
          <div className="flex items-center gap-1.5 w-max mx-auto lg:w-full lg:max-w-[920px] lg:justify-between xl:gap-2">
            <button
              type="button"
              onClick={() => onChangeViewMode('2D')}
              aria-pressed={viewMode === '2D'}
              title="Switch to 2D Mercator map"
              className={`${actionBtnBaseClass} ${
                viewMode === '2D'
                  ? 'bg-blue-600/25 border-blue-500/60 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-cyan-500/60 hover:bg-slate-800'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>2D Map</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeViewMode('3D')}
              aria-pressed={viewMode === '3D'}
              title="Switch to 3D Globe view"
              className={`${actionBtnBaseClass} ${
                viewMode === '3D'
                  ? 'bg-blue-600/25 border-blue-500/60 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-cyan-500/60 hover:bg-slate-800'
              }`}
            >
              <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>3D Globe</span>
            </button>

            <button
              type="button"
              onClick={onToggleMapSearch}
              aria-pressed={mapSearchOpen}
              title="Open pop-out city and location search"
              aria-label="Toggle pop-out city search dialogue"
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
              onClick={onLocateMe}
              disabled={locatingUser}
              title="Find & zoom to your live position"
              aria-label="Find and zoom to my current position"
              className={`${actionBtnBaseClass} bg-emerald-600/20 border-emerald-500/50 text-emerald-200 hover:text-white hover:bg-emerald-600/35 disabled:opacity-60`}
            >
              <LocateFixed className={`w-3.5 h-3.5 shrink-0 ${locatingUser ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{locatingUser ? 'Finding...' : 'Find Me'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRuler}
              aria-pressed={isRulerOn}
              title="Measure geodesic distance from A to B (Left-click after B cancels)"
              aria-label="Toggle distance ruler A to B"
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
              onClick={onSeeAllCountries}
              title="Fit all countries and monitored hubs in view"
              className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-blue-500/60 hover:bg-slate-800`}
            >
              <Globe2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>See All</span>
            </button>

            <button
              type="button"
              onClick={onResetApp}
              title="Reset view back to default full world map"
              aria-label="Reset app to default world overview"
              className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-cyan-500/60 hover:bg-slate-800`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={onCenterMap}
              title="Center map on selected focus coordinates"
              className={`${actionBtnBaseClass} bg-slate-900 border-slate-800 text-slate-200 hover:text-white hover:border-blue-500/60 hover:bg-slate-800`}
            >
              <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Center</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollToolbar('right')}
          disabled={!canScrollRight}
          aria-label="Next toolbar buttons"
          title="Scroll controls right"
          className={`${
            hasHorizontalOverflow ? 'flex' : 'flex lg:hidden'
          } min-w-[28px] h-[34px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none text-slate-200 items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400`}
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Right Zone: Synced Clock + Feeds + Light/Dark Toggle + About/Disclaimer */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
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
            title="Auto-synced to your device clock — edit to calibrate manually"
            className="bg-slate-950 border border-slate-700 text-slate-100 rounded px-1.5 py-0.5 text-[11px] focus:outline-none focus:border-cyan-400 select-text"
          />
          {!isAutoSyncedTime && (
            <button
              type="button"
              onClick={onSyncDeviceClock}
              title="Re-sync clock to device time"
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
            title={isAutoSyncedTime ? 'Auto-synchronized with device local time' : 'Manual clock calibration active'}
          >
            <span className="text-[11px] font-semibold text-cyan-300">{deviceLocalTimeText}</span>
            <span className="text-[9px] text-slate-400">{utcClockText}</span>
          </div>
        </div>

        {/* Light / Dark Mode Switch */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-pressed={theme === 'light'}
          className="min-w-[36px] min-h-[36px] rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/60 hover:bg-slate-800 text-slate-200 hover:text-cyan-300 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-sky-400" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          title={
            signedInEmail
              ? `Account & Legal: ${signedInEmail}`
              : 'Account & Legal · Optional Sign in with Google'
          }
          aria-label={
            signedInEmail
              ? `Account & disclaimer (${signedInEmail})`
              : 'Account & legal disclaimer (optional Google sign-in)'
          }
          className={`min-w-[36px] min-h-[36px] px-2 rounded-lg bg-slate-900 border hover:border-cyan-500/60 hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
            signedInEmail
              ? 'border-emerald-500/40 text-emerald-300'
              : 'border-slate-800 text-slate-200 hover:text-cyan-300'
          }`}
        >
          {signedInEmail ? (
            <>
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-[11px] font-mono-tabular max-w-[130px] truncate">
                {signedInEmail}
              </span>
            </>
          ) : (
            <>
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-[11px] font-semibold whitespace-nowrap">
                Account
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onExitApp}
          title="Exit App (Reset Acknowledgment & Session)"
          aria-label="Exit App and Reset Session"
          className="min-w-[36px] h-[36px] px-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 hover:border-rose-500 hover:bg-rose-900/40 text-rose-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-rose-400 font-semibold text-xs"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden xl:inline">Exit App</span>
        </button>

      </div>
    </header>
  );
}

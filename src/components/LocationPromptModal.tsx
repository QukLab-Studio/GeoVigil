import { Globe2, LocateFixed, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

export type LocationConsentContext = 'startup' | 'locateMe';

interface LocationPromptModalProps {
  open: boolean;
  mode: LocationConsentContext;
  locatingUser: boolean;
  onAllowLocate: () => void;
  onDismiss: () => void;
}

export default function LocationPromptModal({
  open,
  mode,
  locatingUser,
  onAllowLocate,
  onDismiss,
}: LocationPromptModalProps) {
  const allowBtnRef = useRef<HTMLButtonElement | null>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!open) return;
    const rafId = window.requestAnimationFrame(() => {
      allowBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismissRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const isStartup = mode === 'startup';

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-consent-title"
        aria-describedby="location-consent-desc"
        className="w-full max-w-[445px] max-h-[92dvh] flex flex-col bg-slate-950 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden select-text"
      >
        {/* Dialog Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/50 text-emerald-300 flex items-center justify-center shrink-0">
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="location-consent-title"
              className="text-sm sm:text-base font-bold text-white truncate"
            >
              {isStartup ? 'Zoom In to Your Location?' : 'Allow One-Time Location Lookup?'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={isStartup ? 'Keep full world map view' : 'Cancel location lookup'}
            className="min-w-[36px] min-h-[36px] -mr-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Dialog Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p id="location-consent-desc">
            {isStartup
              ? 'GeoVigil is showing the full global overview. Allow a one-time location lookup to zoom in with 5 / 25 / 50 km threat radar rings, live weather, air quality, and nearby hazards?'
              : 'You selected Find Me. Please confirm whether GeoVigil may request your current position once to center the map with 5 / 25 / 50 km threat radar rings and load local conditions.'}
          </p>

          <div className="pt-3 border-t border-slate-800/90 space-y-2 text-[11px] sm:text-xs text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <span>Location Data Notice</span>
            </div>
            <ul className="space-y-1.5 text-slate-400 list-disc pl-4 leading-snug">
              <li>
                <strong className="text-slate-200">One-Time Lookup Only:</strong> Requests your
                coordinates once when you allow it — GeoVigil does not track you continuously or
                in the background.
              </li>
              <li>
                <strong className="text-slate-200">How Location Is Used:</strong> We do not save
                your location. It is sent to our server and weather provider to fetch local
                conditions, and hosting providers may keep technical logs.
              </li>
              <li>
                <strong className="text-slate-200">GPS &amp; IP Fallback:</strong> Uses device GPS
                first. If GPS is unavailable, your IP address is sent to{' '}
                <strong className="text-slate-200">ipwho.is</strong> or{' '}
                <strong className="text-slate-200">GeoJS</strong> for an approximate location.
              </li>
            </ul>
          </div>
        </div>

        {/* Dialog Actions */}
        <div className="px-4 sm:px-5 py-3 bg-slate-900/90 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            {isStartup && <Globe2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />}
            <span>{isStartup ? 'Keep Full Map' : 'Cancel'}</span>
          </button>

          <button
            ref={allowBtnRef}
            type="button"
            onClick={onAllowLocate}
            disabled={locatingUser}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <LocateFixed
              className={`w-4 h-4 shrink-0 ${locatingUser ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {locatingUser
                ? 'Finding...'
                : isStartup
                  ? 'Allow & Zoom In'
                  : 'Allow & Find Me'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

import { CheckCircle2, LocateFixed, LogOut, MapPin, ShieldAlert, Trash2, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { LIABILITY_STATEMENT, hasStoredBrowserPrefs } from '../lib/accountability';
import type { RulerState, UserLocation } from '../types/radar';

interface ExitConfirmModalProps {
  open: boolean;
  cleared?: boolean;
  countdownSec?: number;
  userLocation: UserLocation | null;
  probeCoords: { lat: number; lng: number; label: string } | null;
  ruler: RulerState;
  onCancel: () => void;
  onConfirmClearAndExit: () => void;
}

export default function ExitConfirmModal({
  open,
  cleared = false,
  countdownSec = 5,
  userLocation,
  probeCoords,
  ruler,
  onCancel,
  onConfirmClearAndExit,
}: ExitConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!open || cleared) return;
    const rafId = window.requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancelRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, cleared]);

  if (!open) return null;

  if (cleared) {
    return (
      <div className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
        <div
          role="status"
          aria-live="polite"
          aria-labelledby="exit-cleared-title"
          aria-describedby="exit-cleared-desc"
          className="w-full max-w-[400px] max-h-[92dvh] overflow-y-auto bg-slate-950 border border-emerald-500/60 rounded-2xl shadow-2xl select-text p-5 sm:p-6 text-center space-y-3"
        >
          <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>

          <h2
            id="exit-cleared-title"
            className="text-base sm:text-lg font-bold text-white"
          >
            All Traces and Data Cleared
          </h2>

          <p id="exit-cleared-desc" className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Your GPS coordinates, focused locations, distance ruler pins, and browser storage traces have been removed.
          </p>

          <div className="pt-1 text-xs font-mono-tabular font-semibold text-emerald-300">
            Exiting in {countdownSec}s...
          </div>
        </div>
      </div>
    );
  }

  const hasRulerPins = Boolean(ruler.active || ruler.pointA || ruler.pointB);
  const hasStoredPrefs = hasStoredBrowserPrefs();

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exit-confirm-title"
        aria-describedby="exit-confirm-desc"
        className="w-full max-w-[460px] max-h-[92dvh] flex flex-col bg-slate-950 border border-rose-500/60 rounded-2xl shadow-2xl overflow-hidden select-text"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-300 flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="exit-confirm-title"
              className="text-sm sm:text-base font-bold text-white truncate"
            >
              Exit &amp; Clear Personal Data?
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel exit and stay on map"
            className="min-w-[36px] min-h-[36px] -mr-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p id="exit-confirm-desc" className="text-xs leading-relaxed">
            Exiting will clear your active session pins, coordinates, and saved browser settings
            (display preferences and disclaimer acknowledgment) from this browser:
          </p>

          <p className="text-[11px] text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg p-2.5 leading-relaxed">
            {LIABILITY_STATEMENT}
          </p>

          <div className="space-y-2">
            {/* Live GPS / Network Location Trace */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <LocateFixed
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    userLocation ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    GPS / Network Location
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-400 truncate">
                    {userLocation
                      ? `${userLocation.lat.toFixed(4)}°, ${userLocation.lng.toFixed(4)}° (±${userLocation.accuracyM} m)`
                      : 'No live position stored in memory'}
                  </div>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                  userLocation
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {userLocation ? 'Will Clear' : 'Clean'}
              </span>
            </div>

            {/* Probed Coordinates & Ruler */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <MapPin
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    probeCoords || hasRulerPins ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Focused Coordinates &amp; Ruler Pins
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {probeCoords
                      ? `${probeCoords.label}${hasRulerPins ? ' + Distance Ruler pins' : ''}`
                      : hasRulerPins
                        ? 'Distance Ruler pins active'
                        : 'No coordinate pins placed'}
                  </div>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                  probeCoords || hasRulerPins
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {probeCoords || hasRulerPins ? 'Will Clear' : 'Clean'}
              </span>
            </div>

            {/* Local Storage & Session Traces */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <ShieldAlert
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    hasStoredPrefs ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Browser Storage &amp; Acknowledgment
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Local acknowledgment, session storage &amp; display settings
                  </div>
                </div>
              </div>
              <span
                className={`text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                  hasStoredPrefs
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}
              >
                {hasStoredPrefs ? 'Will Wipe' : 'Clean'}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-amber-200 bg-amber-950/30 border border-amber-500/35 rounded-lg p-2.5 leading-snug">
            Note: If your browser previously granted geolocation permission to this site, you may also revoke site location permission in your browser&apos;s address bar settings at any time.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 bg-slate-900/90 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirmClearAndExit}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Clear All Traces &amp; Exit</span>
          </button>
        </div>
      </div>
    </div>
  );
}

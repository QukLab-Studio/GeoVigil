import { FileText, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LOCAL_DISCLAIMER_VERSION } from '../lib/accountability';

interface AuthGateModalProps {
  open: boolean;
  savingAck: boolean;
  onAcknowledgeAndContinue: () => void | Promise<void>;
  onOpenFullDisclaimer: () => void;
}

export default function AuthGateModal({
  open,
  savingAck,
  onAcknowledgeAndContinue,
  onOpenFullDisclaimer,
}: AuthGateModalProps) {
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAcceptedTerms(false);
      setLocalError(null);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      aria-live="polite"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-gate-title"
        aria-describedby="auth-gate-desc"
        className="w-full max-w-[475px] bg-slate-950 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col select-text"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-label="GeoVigil"
              className="font-mono-tabular font-extrabold text-[11px] leading-[1.05] tracking-wide text-white bg-gradient-to-r from-blue-600 to-cyan-500 px-2.5 py-1 rounded-md shadow-sm flex flex-col items-center justify-center shrink-0"
            >
              <span>Geo</span>
              <span>Vigil</span>
            </span>
            <div className="min-w-0">
              <h1 id="auth-gate-title" className="text-sm sm:text-base font-bold text-white truncate">
                Accountability &amp; Usage Gate
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                By CLaw · &copy; QukLab.Studio · <span className="font-mono-tabular">{LOCAL_DISCLAIMER_VERSION}</span>
              </p>
            </div>
          </div>

          <span className="w-8 h-8 rounded-lg bg-cyan-950/50 border border-cyan-500/40 text-cyan-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <p id="auth-gate-desc" className="text-xs text-slate-300 leading-relaxed">
            GeoVigil runs locally in your browser without user accounts or cloud databases. Confirm the quick-reference &amp; personal accountability terms below to enter the map.
          </p>

          {/* Legal Accountability Summary */}
          <div className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Quick-Reference &amp; Liability Notice</span>
              </span>
              <button
                type="button"
                onClick={onOpenFullDisclaimer}
                className="text-[11px] font-semibold text-cyan-300 hover:text-white underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <FileText className="w-3 h-3" aria-hidden="true" />
                <span>Full Terms</span>
              </button>
            </div>

            <ul className="space-y-1 text-[11px] text-slate-200 list-disc pl-4 leading-snug">
              <li>
                <strong className="text-white">Quick Reference Only:</strong> Not certified for
                real-time emergencies, disaster response, or evacuation decisions.
              </li>
              <li>
                <strong className="text-white">Personal Accountability &amp; Privacy:</strong>{' '}
                Developer (<strong className="text-white">CLaw</strong>) &amp;{' '}
                <strong className="text-white">QukLab.Studio</strong> store no accounts or personal
                data;{' '}
                <strong className="text-amber-200">
                  all accountability—including clearing your GPS/location traces via Exit App—rests
                  strictly with you
                </strong>
                .
              </li>
              <li>
                <strong className="text-white">Official Authorities:</strong> Always consult
                local government authorities and emergency services.
              </li>
            </ul>
          </div>

          {/* Explicit Acknowledgment Checkbox */}
          <label
            htmlFor="ackDisclaimerCheckbox"
            className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 cursor-pointer transition-colors"
          >
            <input
              id="ackDisclaimerCheckbox"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => {
                setAcceptedTerms(e.target.checked);
                setLocalError(null);
              }}
              className="mt-0.5 w-4 h-4 accent-cyan-500 cursor-pointer shrink-0"
            />
            <span className="text-[11px] sm:text-xs text-slate-200 leading-snug">
              I acknowledge that GeoVigil is a quick-reference tool only, accept full personal
              accountability for its usage and clearing any personal data traces upon exit, and will
              consult local government authorities.
            </span>
          </label>

          {localError && (
            <div
              role="alert"
              className="bg-rose-950/60 border border-rose-500/50 rounded-lg px-3 py-2 text-xs text-rose-100"
            >
              <p>{localError}</p>
            </div>
          )}

          <button
            type="button"
            disabled={!acceptedTerms || savingAck}
            onClick={() => {
              if (!acceptedTerms) {
                setLocalError('Please check the acknowledgment box above before entering.');
                return;
              }
              void onAcknowledgeAndContinue();
            }}
            className="w-full min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer"
          >
            {savingAck ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {savingAck ? 'Entering Radar...' : 'Acknowledge & Enter Map'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

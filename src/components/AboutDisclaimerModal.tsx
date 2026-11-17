import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Code2,
  Copyright,
  Database,
  ExternalLink,
  Globe2,
  Layers,
  Loader2,
  LogOut,
  Mail,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  LIVE_DATA_AND_MAP_GROUPS,
  OPEN_SOURCE_TECH_STACK,
} from '../data/attributions';
import type { LocalAccountabilityState, UserAccountabilityState } from '../lib/accountability';

const PRIMARY_DATA_SOURCE_LINKS = [
  {
    name: 'USGS',
    description: 'Earthquake Hazards Program seismic GeoJSON telemetry',
    url: 'https://earthquake.usgs.gov',
  },
  {
    name: 'GDACS',
    description: 'UN OCHA & European Commission multi-hazard disaster alerts',
    url: 'https://www.gdacs.org',
  },
  {
    name: 'NASA EONET',
    description: 'Earth Observatory Natural Event Tracker wildfires, storms & tracks',
    url: 'https://eonet.gsfc.nasa.gov',
  },
  {
    name: 'UN News',
    description: 'United Nations Peace & Security RSS situational dispatches',
    url: 'https://news.un.org',
  },
] as const;

interface AboutDisclaimerModalProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string | null;
  emailVerified?: boolean;
  accountabilityRecord?: UserAccountabilityState | null;
  localAck?: LocalAccountabilityState | null;
  authBusy?: boolean;
  authError?: string | null;
  deletingAccount?: boolean;
  deleteError?: string | null;
  onGoogleSignIn?: () => Promise<void>;
  onAcknowledgeAndClose?: () => void;
  onSignOut?: () => void;
  onDeleteAccount?: () => Promise<void>;
}

export default function AboutDisclaimerModal({
  open,
  onClose,
  userEmail,
  emailVerified = false,
  accountabilityRecord,
  localAck,
  authBusy = false,
  authError = null,
  deletingAccount = false,
  deleteError = null,
  onGoogleSignIn,
  onAcknowledgeAndClose,
  onSignOut,
  onDeleteAccount,
}: AboutDisclaimerModalProps) {
  const ackBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmDeleteOpen(false);
      return;
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const rafId = window.requestAnimationFrame(() => {
      ackBtnRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  const formattedAckTime = accountabilityRecord?.updatedAtIso
    ? (() => {
        try {
          return new Date(accountabilityRecord.updatedAtIso).toLocaleString();
        } catch {
          return accountabilityRecord.updatedAtIso;
        }
      })()
    : null;

  const formattedLocalAckTime = localAck?.timestamp
    ? (() => {
        try {
          return new Date(localAck.timestamp).toLocaleString();
        } catch {
          return localAck.timestamp;
        }
      })()
    : null;

  const handleMandatoryAcknowledge = () => {
    if (onAcknowledgeAndClose) {
      onAcknowledgeAndClose();
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 select-none"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        className="w-full max-w-[640px] bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col select-text"
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-label="Risk Radar"
              className="font-mono-tabular font-extrabold text-[11px] leading-[1.05] tracking-wide text-white bg-gradient-to-r from-blue-600 to-cyan-500 px-2.5 py-1 rounded shadow-sm flex flex-col items-center justify-center shrink-0"
            >
              <span>Risk</span>
              <span>Radar</span>
            </span>
            <h2 id="about-modal-title" className="text-sm sm:text-base font-bold text-white truncate">
              About &amp; Legal Disclaimer
            </h2>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed select-text">
          {userEmail ? (
            <section className="bg-emerald-950/25 border border-emerald-500/35 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {accountabilityRecord?.acknowledged
                        ? 'Accountability Acknowledged'
                        : emailVerified
                          ? 'Signed-In Verified Email'
                          : 'Signed-In Account'}
                    </span>
                  </div>
                  <div className="text-xs font-mono-tabular font-semibold text-white truncate">
                    {userEmail}
                  </div>
                  {formattedAckTime ? (
                    <div className="text-[10px] text-slate-400">
                      Recorded v{accountabilityRecord?.disclaimerVersion} · {formattedAckTime}
                    </div>
                  ) : formattedLocalAckTime ? (
                    <div className="text-[10px] text-slate-400">
                      Local {localAck?.version} · {formattedLocalAckTime}
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  )}

                  {onDeleteAccount && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOpen(true)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-600 border border-red-500 text-[11px] font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Account &amp; Data</span>
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : (
            <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {localAck?.acknowledged
                        ? `Guest Session · Acknowledged (${localAck.version})`
                        : 'Guest Session · Optional Account'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formattedLocalAckTime
                      ? `Local acknowledgment recorded ${formattedLocalAckTime}`
                      : 'Sign in with Google optionally to link and manage your cloud accountability record.'}
                  </div>
                </div>

                {onGoogleSignIn && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void onGoogleSignIn()}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer transition-colors shadow-sm"
                  >
                    {authBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <span className="w-4 h-4 rounded-full bg-white flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 24 24" className="w-3 h-3" aria-hidden="true">
                          <path
                            fill="#EA4335"
                            d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.07H12z"
                          />
                          <path
                            fill="#4285F4"
                            d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.3-2.56c-.9.6-2.05.96-3.32.96-2.55 0-4.72-1.72-5.49-4.04H3.1v2.64A9.99 9.99 0 0 0 12 22z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M6.51 13.94A5.99 5.99 0 0 1 6.2 12c0-.67.12-1.33.31-1.94V7.42H3.1A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.1 4.58l3.41-2.64z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 6.02c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.03 14.7 2 12 2A9.99 9.99 0 0 0 3.1 7.42l3.41 2.64C7.28 7.74 9.45 6.02 12 6.02z"
                          />
                        </svg>
                      </span>
                    )}
                    <span>{authBusy ? 'Signing In...' : 'Sign in with Google'}</span>
                  </button>
                )}
              </div>

              {authError && (
                <p role="alert" className="text-[11px] text-rose-300">
                  {authError}
                </p>
              )}
            </section>
          )}

          {/* App & Attribution */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>About Application</span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Risk Radar is a global situational reference application visualizing meteorology, air quality indices, and public multi-hazard advisories across 2D Mercator and 3D Globe projections.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 flex flex-col justify-between">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Developer
                  </span>
                  <strong className="text-white font-semibold">CLaw</strong>
                </div>
                <div className="mt-2 inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-[10px] font-mono-tabular font-bold text-emerald-300">
                  <Sparkles className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span>Revision 1.0</span>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 flex flex-col justify-between">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5 flex items-center gap-1">
                    <Copyright className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                    <span>Studio / Copyright</span>
                  </span>
                  <strong className="text-white font-semibold">QukLab.Studio</strong>
                </div>
                <div className="mt-2">
                  <a
                    href="mailto:quklab.studio@gmail.com"
                    className="inline-flex items-center gap-1.5 text-[11px] text-cyan-300 hover:text-cyan-200 transition-colors underline underline-offset-2 break-all"
                  >
                    <Mail className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                    <span>quklab.studio@gmail.com</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 flex items-start gap-2 text-xs">
              <Award className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                  Credits &amp; Appreciation
                </span>
                <span className="text-slate-200 leading-relaxed">
                  With sincere gratitude to <strong className="text-white">Google</strong>, scientific agencies, humanitarian coordination teams, open cartographers, and <strong className="text-white">all contributors</strong> who keep meteorological, geophysical, and open mapping datasets accessible to the public.
                </span>
              </div>
            </div>
          </section>

          {/* Primary Data Sources Quick Links */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Data Sources</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRIMARY_DATA_SOURCE_LINKS.map((src) => (
                <a
                  key={src.name}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-slate-950/80 hover:bg-slate-900 border border-slate-800 hover:border-cyan-500/60 rounded-lg p-2.5 flex items-start justify-between gap-2 transition-colors group"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {src.name}
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">
                      {src.description}
                    </p>
                  </div>
                  <ExternalLink
                    className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </section>

          {/* Live Data, Basemap & OSINT Contributors */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Live Data Feeds, Basemaps &amp; Usage Legitimacy</span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Every active upstream feed, basemap provider, OSINT headline wire, and fallback lookup service integrated into Risk Radar is listed below alongside its licensing basis and attribution terms.
            </p>

            <div className="space-y-3">
              {LIVE_DATA_AND_MAP_GROUPS.map((group) => (
                <div
                  key={group.id}
                  className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-3 space-y-2.5"
                >
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    {group.title}
                  </h3>
                  <ul className="divide-y divide-slate-800/80">
                    {group.items.map((item) => (
                      <li key={item.name} className="py-2 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-cyan-300 transition-colors underline underline-offset-2"
                          >
                            <span>{item.name}</span>
                            <ExternalLink className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                          </a>
                          <span className="text-[10px] font-mono-tabular text-emerald-300">
                            {item.license}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">
                          {item.role}
                        </p>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {item.legitimacyNote}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Open-Source Tech Stack */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Open-Source Tech Stack &amp; Infrastructure</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {OPEN_SOURCE_TECH_STACK.map((tech) => (
                <div
                  key={tech.name}
                  className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <a
                      href={tech.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-cyan-300 transition-colors underline underline-offset-2"
                    >
                      <span>{tech.name}</span>
                      <ExternalLink className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                    </a>
                    <span className="text-[10px] font-mono-tabular text-slate-400 shrink-0">
                      {tech.license}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {tech.role}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Standard Liability & Emergency Disclaimer */}
          <section className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Standard Disclaimer &amp; User Accountability</span>
            </div>

            <ul className="space-y-2 text-xs text-slate-200 list-disc pl-4">
              <li>
                <strong className="text-white">Quick Reference Tool Only:</strong> Risk Radar is provided strictly as an informational quick-reference visualization tool. It is <strong className="text-amber-200">not intended or certified to be taken for real-time emergency situations</strong>, disaster response, evacuation decisions, or life-safety operations.
              </li>
              <li>
                <strong className="text-white">No Developer Liability:</strong> The developer (<strong className="text-white">CLaw</strong>), <strong className="text-white">QukLab.Studio</strong>, and contributors are not responsible or liable for the user&apos;s reliance on displayed information, upstream data delays, or any resulting damages or outcomes. <strong className="text-amber-200">All accountability rests solely with the user.</strong>
              </li>
              <li>
                <strong className="text-white">Consult Official Authorities:</strong> During any active weather event, seismic tremor, wildfire, flood, tsunami, or civil emergency, users are strongly advised to refer to <strong className="text-white">local government authorities</strong>, official national meteorological services, and municipal civil defense agencies.
              </li>
              <li>
                <strong className="text-white">No Location Tracking or Storage:</strong> Selecting <strong className="text-white">Find Me</strong> always requests explicit user consent before performing a one-time position lookup only. Risk Radar <strong className="text-amber-200">never conducts continuous or background GPS tracking</strong> and never stores or logs user coordinates in any database.
              </li>
              <li>
                <strong className="text-white">Open-Data &amp; Non-Commercial Scope:</strong> Public weather, air-quality, geocoding (Open-Meteo, CAMS, GeoNames), and RSS OSINT feeds operate under free non-commercial attribution terms; any future commercial redistribution requires applicable provider licensing. Map data &copy; OpenStreetMap contributors (ODbL); IP fallback may include GeoLite2 data created by MaxMind (maxmind.com).
              </li>
            </ul>
          </section>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span>&copy; {new Date().getFullYear()} QukLab.Studio · By CLaw</span>
            <span className="inline-block px-1.5 py-0.2 rounded bg-emerald-950/70 border border-emerald-500/30 text-[10px] font-mono-tabular text-emerald-300">
              Rev 1.0
            </span>
          </div>
          <button
            ref={ackBtnRef}
            type="button"
            onClick={handleMandatoryAcknowledge}
            className="min-h-[40px] px-5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shadow-md transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            Acknowledge &amp; Close
          </button>
        </div>

        {/* Delete Account & Data Confirmation Dialog */}
        {confirmDeleteOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-account-dialog-title"
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-[420px] bg-slate-950 border border-rose-500/60 rounded-2xl shadow-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-start gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-300 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="space-y-1 min-w-0">
                  <h3
                    id="delete-account-dialog-title"
                    className="text-sm font-bold text-white"
                  >
                    Delete Account &amp; Data?
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    This permanently deletes your Firebase Auth user (<strong className="text-white">{userEmail}</strong>), removes any stored accountability record in Firestore, and clears your local session state. This cannot be undone.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div
                  role="alert"
                  className="bg-rose-950/60 border border-rose-500/50 rounded-lg px-3 py-2 text-xs text-rose-100"
                >
                  {deleteError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    if (onDeleteAccount) {
                      void onDeleteAccount();
                    }
                  }}
                  className="min-h-[38px] px-4 rounded-lg bg-red-700 hover:bg-red-600 border border-red-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {deletingAccount ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {deletingAccount ? 'Deleting Account...' : 'Confirm Delete Account & Data'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


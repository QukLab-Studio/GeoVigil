import {
  Award,
  CheckCircle2,
  Code2,
  Copyright,
  Database,
  ExternalLink,
  Globe2,
  Layers,
  Mail,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  LIVE_DATA_AND_MAP_GROUPS,
  OPEN_SOURCE_TECH_STACK,
} from '../data/attributions';
import type { LocalAccountabilityState } from '../lib/accountability';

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
  localAck?: LocalAccountabilityState | null;
  onAcknowledgeAndClose?: () => void;
}

export default function AboutDisclaimerModal({
  open,
  onClose,
  localAck,
  onAcknowledgeAndClose,
}: AboutDisclaimerModalProps) {
  const ackBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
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
              aria-label="GeoVigil"
              className="font-mono-tabular font-extrabold text-[11px] leading-[1.05] tracking-wide text-white bg-gradient-to-r from-blue-600 to-cyan-500 px-2.5 py-1 rounded shadow-sm flex flex-col items-center justify-center shrink-0"
            >
              <span>Geo</span>
              <span>Vigil</span>
            </span>
            <h2 id="about-modal-title" className="text-sm sm:text-base font-bold text-white truncate">
              About &amp; Legal Disclaimer
            </h2>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed select-text">
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {localAck?.acknowledged
                  ? `Local-Only Session · Acknowledged (${localAck.version})`
                  : 'Local-Only Session · No Accounts or Cloud Storage'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {formattedLocalAckTime
                ? `Local accountability recorded ${formattedLocalAckTime}. Use Exit App in the header to clear GPS and browser traces before leaving.`
                : 'No personal accounts or remote user databases are used. Use Exit App in the header to clear GPS and local traces before leaving.'}
            </div>
          </section>

          {/* App & Attribution */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>About Application</span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              GeoVigil is a global situational reference application visualizing meteorology, air quality indices, and public multi-hazard advisories across 2D Mercator and 3D Globe projections.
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
              Every active upstream feed, basemap provider, OSINT headline wire, and fallback lookup service integrated into GeoVigil is listed below alongside its licensing basis and attribution terms.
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
                <strong className="text-white">Quick Reference Tool Only:</strong> GeoVigil is provided strictly as an informational quick-reference visualization tool. It is <strong className="text-amber-200">not intended or certified to be taken for real-time emergency situations</strong>, disaster response, evacuation decisions, or life-safety operations.
              </li>
              <li>
                <strong className="text-white">No Developer Liability:</strong> The developer (<strong className="text-white">CLaw</strong>), <strong className="text-white">QukLab.Studio</strong>, and contributors are not responsible or liable for the user&apos;s reliance on displayed information, upstream data delays, or any resulting damages or outcomes. <strong className="text-amber-200">All accountability rests solely with the user.</strong>
              </li>
              <li>
                <strong className="text-white">Consult Official Authorities:</strong> During any active weather event, seismic tremor, wildfire, flood, tsunami, or civil emergency, users are strongly advised to refer to <strong className="text-white">local government authorities</strong>, official national meteorological services, and municipal civil defense agencies.
              </li>
              <li>
                <strong className="text-white">No Location Tracking or Storage:</strong> Selecting <strong className="text-white">Find Me</strong> always requests explicit user consent before performing a one-time position lookup only. GeoVigil <strong className="text-amber-200">never conducts continuous or background GPS tracking</strong>, never stores user coordinates in any remote database, and prompts you to clear temporary GPS and session traces when using <strong className="text-white">Exit App</strong>.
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
      </div>
    </div>
  );
}


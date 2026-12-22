import {
  CheckCircle2,
  Code2,
  Copyright,
  Database,
  ExternalLink,
  FileText,
  Globe2,
  Layers,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  LIVE_DATA_AND_MAP_GROUPS,
  OPEN_SOURCE_TECH_STACK,
} from '../data/attributions';
import {
  APP_WEB_URL,
  CONTACT_EMAIL,
  DEVELOPER_NAME,
  EFFECTIVE_DATE,
  LIABILITY_STATEMENT,
  LOCAL_DISCLAIMER_VERSION,
  PRIVACY_POLICY_URL,
  PUBLISHER_COUNTRY,
  PUBLISHER_NAME,
  SUPPORT_HOURS,
  TERMS_URL,
  WEBSITE_URL,
  type LocalAccountabilityState,
} from '../lib/accountability';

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
    name: 'NOAA',
    description: 'National Weather Service, PTWC & NTWC tsunami feeds',
    url: 'https://www.tsunami.gov',
  },
  {
    name: 'Open-Meteo.com',
    description: 'Global weather forecasts, air quality (CAMS) & GeoNames search',
    url: 'https://open-meteo.com',
  },
  {
    name: 'UN News',
    description: 'United Nations Peace & Security RSS headline dispatches',
    url: 'https://news.un.org/en/news/topic/peace-and-security',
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
        className="w-full max-w-[660px] bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col select-text"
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
              About, Legal &amp; Data Sources
            </h2>
          </div>
          <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
            Effective {EFFECTIVE_DATE}
          </span>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed select-text">
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {localAck?.acknowledged
                    ? `Notice Acknowledged (${localAck.version})`
                    : `Notice Pending (${LOCAL_DISCLAIMER_VERSION})`}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-white underline underline-offset-2"
                >
                  <span>Privacy Policy</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href={TERMS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-white underline underline-offset-2"
                >
                  <span>Terms</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
            <div className="text-[11px] text-slate-400">
              {formattedLocalAckTime
                ? `Acknowledged ${formattedLocalAckTime}. Display settings and this acknowledgment are saved in browser storage.`
                : 'GeoVigil saves display settings and the disclaimer acknowledgment in browser storage.'}
            </div>
          </section>

          {/* App & Publisher Details */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Code2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>About GeoVigil</span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              GeoVigil is a free global weather, air quality and hazard reference map for web and
              Android, with no ads, no subscriptions, no in-app purchases, no paid licensing, no AI
              features, no push notifications, and no user accounts.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Publisher &amp; Developer
                </span>
                <div className="text-white font-semibold">
                  {PUBLISHER_NAME}, {PUBLISHER_COUNTRY}
                </div>
                <div className="text-[11px] text-slate-300">
                  Developer: <strong className="text-white">{DEVELOPER_NAME}</strong>
                </div>
                <div className="text-[11px] text-slate-400">
                  Platforms: Web &amp; Android only
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Copyright className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                  <span>Contact &amp; Data Protection</span>
                </span>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="inline-flex items-center gap-1.5 text-[11px] text-cyan-300 hover:text-cyan-200 transition-colors underline underline-offset-2 break-all"
                >
                  <Mail className="w-3 h-3 text-cyan-400 shrink-0" aria-hidden="true" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
                <div className="text-[11px] text-slate-400 leading-snug">
                  Support: {SUPPORT_HOURS}. Replies within 3 business days; verified data deletion
                  completed within 7 business days.
                </div>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1.5 text-[11px] text-slate-300 leading-relaxed">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <a
                  href={APP_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-white underline underline-offset-2"
                >
                  <span>Web App: geovigil.netlify.app</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
                <a
                  href={WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-white underline underline-offset-2"
                >
                  <span>Publisher Site: quklabstudio.netlify.app</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
              <p className="text-slate-400">
                <strong className="text-slate-200">Data Flows:</strong> Coordinates and place
                searches are sent through our Netlify server to Open-Meteo (weather, air quality,
                place search). If you ask for your location and GPS is unavailable, your IP address
                is sent to ipwho.is or GeoJS for an approximate location. Map tiles come from
                OpenFreeMap and OpenStreetMap, which receive your IP address. Hazard data comes from
                USGS, GDACS, NASA EONET and NOAA; headlines from UN News. Hosting providers may keep
                technical logs. GeoVigil saves display settings and the disclaimer acknowledgment in
                browser storage.
              </p>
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

          {/* Live Data, Basemap & Dispatches */}
          <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-2 text-cyan-400 text-xs font-bold uppercase tracking-wider">
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Live Data Feeds, Basemaps &amp; Attributions</span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Upstream public feeds, basemap providers, headline wire, and IP geolocation fallback
              providers integrated into GeoVigil are listed below with their attribution basis.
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
              <span>Open-Source Tech Stack</span>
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

          {/* Liability & Legal Policies */}
          <section className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Disclaimer &amp; Legal Notice</span>
            </div>

            <p className="text-xs text-slate-100 leading-relaxed">
              {LIABILITY_STATEMENT}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-4 text-[11px]">
              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-white underline underline-offset-2"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Privacy Policy</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
              <a
                href={TERMS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-white underline underline-offset-2"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Terms of Use</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-5 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>&copy; {PUBLISHER_NAME} · {DEVELOPER_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>{LOCAL_DISCLAIMER_VERSION}</span>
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


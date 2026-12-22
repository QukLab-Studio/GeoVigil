import { Activity, Crosshair, ExternalLink, Loader2, MapPin, Radio, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchEonetEventDetail } from '../lib/telemetryClient';
import type { EonetEventDetail, HazardEvent } from '../types/radar';

interface DisasterModalProps {
  hazard: HazardEvent | null;
  onClose: () => void;
  onFocusOnMap: (hazard: HazardEvent) => void;
}

function getSafeExternalUrl(raw: string): string | null {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function getSourceBadgeClass(tone: HazardEvent['sourceTone']): string {
  switch (tone) {
    case 'usgs':
      return 'bg-red-700 text-white';
    case 'gdacs':
      return 'bg-orange-700 text-white';
    case 'eonet':
      return 'bg-sky-700 text-white';
    case 'noaa':
      return 'bg-cyan-700 text-white';
    case 'osint':
      return 'bg-violet-700 text-white';
  }
}

function getOfficialSourceLabel(safeUrl: string): string {
  try {
    const parsed = new URL(safeUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('firms.modaps.eosdis.nasa.gov')) return 'Open in NASA FIRMS';
    if (host.includes('worldview.earthdata.nasa.gov')) return 'Open in NASA Worldview';
    if (host.includes('tsunami.gov') || host.includes('weather.gov')) return 'Open NOAA Bulletin';
    if (host.includes('news.un.org')) return 'Open UN Dispatch';
  } catch {
    // Fallback to default label
  }
  return 'Open Official Source';
}

function extractEonetId(hazard: HazardEvent | null): string | null {
  if (!hazard) return null;
  if (hazard.eonetId && /^[A-Za-z0-9_-]{3,40}$/.test(hazard.eonetId)) {
    return hazard.eonetId;
  }
  if (hazard.sourceTone === 'eonet' && hazard.id.startsWith('eonet-')) {
    const candidate = hazard.id.slice('eonet-'.length);
    if (/^EONET_[A-Za-z0-9_-]+$/.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function formatMagnitude(value?: number, unit?: string): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const formattedVal = Number.isInteger(value) ? value.toLocaleString('en-US') : value.toFixed(1);
  return unit ? `${formattedVal} ${unit}` : formattedVal;
}

export default function DisasterModal({ hazard, onClose, onFocusOnMap }: DisasterModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [eonetDetail, setEonetDetail] = useState<EonetEventDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailRetryNonce, setDetailRetryNonce] = useState(0);

  const eonetId = useMemo(() => extractEonetId(hazard), [hazard]);

  useEffect(() => {
    if (!hazard) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [hazard]);

  useEffect(() => {
    setEonetDetail(null);
    setDetailError(null);
  }, [eonetId]);

  useEffect(() => {
    setDetailError(null);
    if (!eonetId) {
      setLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    setLoadingDetail(true);

    fetchEonetEventDetail(eonetId, controller.signal)
      .then((detail) => {
        setEonetDetail(detail);
        setLoadingDetail(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDetailError(
          err instanceof Error ? err.message : 'Unable to load - check your connection and retry'
        );
        setLoadingDetail(false);
      });

    return () => {
      controller.abort();
    };
  }, [eonetId, detailRetryNonce]);

  const magnitudeSummary = useMemo(() => {
    if (eonetDetail?.observations.length) {
      const withMag = eonetDetail.observations.filter(
        (o) => typeof o.magnitudeValue === 'number' && Number.isFinite(o.magnitudeValue)
      );
      if (withMag.length > 0) {
        const latest = withMag[0];
        const peak = withMag.reduce((best, cur) =>
          (cur.magnitudeValue ?? 0) > (best.magnitudeValue ?? 0) ? cur : best
        );
        return {
          latest: formatMagnitude(latest.magnitudeValue, latest.magnitudeUnit),
          peak:
            peak.magnitudeValue !== latest.magnitudeValue
              ? formatMagnitude(peak.magnitudeValue, peak.magnitudeUnit)
              : null,
        };
      }
    }
    const baseMag = formatMagnitude(hazard?.magnitudeValue, hazard?.magnitudeUnit);
    return baseMag ? { latest: baseMag, peak: null } : null;
  }, [eonetDetail, hazard?.magnitudeValue, hazard?.magnitudeUnit]);

  if (!hazard) return null;

  const safeUrl = getSafeExternalUrl(hazard.url);
  const safeFallbackUrl = hazard.fallbackUrl ? getSafeExternalUrl(hazard.fallbackUrl) : null;
  const officialBtnLabel = safeUrl ? getOfficialSourceLabel(safeUrl) : 'Open Official Source';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-event-title"
        className="w-full max-w-[580px] bg-slate-950 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 border-b border-slate-800 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5 font-mono-tabular">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${getSourceBadgeClass(
                  hazard.sourceTone
                )}`}
              >
                {hazard.source}
              </span>
              <span
                className={`text-xs font-bold ${
                  hazard.alertLevel === 'red'
                    ? 'text-rose-400'
                    : hazard.alertLevel === 'orange'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {hazard.severity}
              </span>
              {eonetId && (
                <span className="text-[10px] font-semibold text-cyan-300">
                  {eonetId}
                </span>
              )}
            </div>
            <h2 id="modal-event-title" className="text-base sm:text-lg font-bold text-white leading-snug">
              <span aria-hidden="true">{hazard.icon} </span>
              {hazard.title}
            </h2>
            {hazard.sourceTone === 'osint' && (
              <p className="mt-1 text-[11px] font-semibold text-amber-300">
                Unverified report - approximate location
              </p>
            )}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close hazard details modal"
            className="min-w-[44px] min-h-[44px] -mt-1 -mr-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-sm text-slate-300 leading-relaxed">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3 font-mono-tabular text-xs">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                Event Category
              </span>
              <strong className="text-slate-100">{hazard.category}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                Detected Timestamp
              </span>
              <strong className="text-slate-100">{hazard.timestamp}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                Geographic Coordinates
              </span>
              <strong className="text-slate-100">{hazard.coordsStr}</strong>
            </div>
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                {magnitudeSummary ? 'Recorded Magnitude' : 'Exposure Scope'}
              </span>
              <strong className="text-slate-100">
                {magnitudeSummary
                  ? magnitudeSummary.peak
                    ? `${magnitudeSummary.latest} (Peak: ${magnitudeSummary.peak})`
                    : magnitudeSummary.latest
                  : hazard.population}
              </strong>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-1">
              Incident Breakdown &amp; Situational Outlook
            </h3>
            <p className="text-sm text-slate-300">
              {eonetDetail?.description ? eonetDetail.description : hazard.desc}
            </p>
          </div>

          {eonetId && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>NASA EONET v3 Track &amp; Magnitude Log</span>
                </h3>
                {eonetDetail && (
                  <span className="font-mono-tabular text-[10px] font-semibold text-slate-300">
                    {eonetDetail.closed ? 'CLOSED' : 'ACTIVE'} · {eonetDetail.observations.length}{' '}
                    {eonetDetail.observations.length === 1 ? 'observation' : 'observations'}
                  </span>
                )}
              </div>

              {loadingDetail && !eonetDetail ? (
                <div className="py-3 flex items-center gap-2 text-xs text-slate-300">
                  <Loader2 className="w-4 h-4 text-cyan-400 animate-spin shrink-0" aria-hidden="true" />
                  <span>Loading EONET v3 track coordinates &amp; magnitude timeline...</span>
                </div>
              ) : (
                <>
                  {detailError && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-950/40 border border-amber-500/40 px-2.5 py-2 text-xs text-amber-200">
                      <span>
                        {eonetDetail ? `Out of date · ${detailError}` : detailError}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailRetryNonce((n) => n + 1)}
                        className="underline font-semibold text-amber-100 hover:text-white cursor-pointer shrink-0"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  {eonetDetail && eonetDetail.observations.length > 0 ? (
                <div className="max-h-[180px] overflow-y-auto space-y-1.5 pr-1">
                  {eonetDetail.observations.map((obs, idx) => {
                    const obsMag = formatMagnitude(obs.magnitudeValue, obs.magnitudeUnit);
                    return (
                      <div
                        key={`${obs.date}-${obs.lat}-${obs.lng}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/90 border border-slate-800 px-2.5 py-1.5 text-xs font-mono-tabular"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-slate-100">
                              {obs.timestamp}
                            </span>
                            {obsMag && (
                              <span className="text-[11px] font-bold text-amber-300">
                                {obsMag}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-cyan-300 truncate">
                            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{obs.coordsStr}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            onFocusOnMap({ ...hazard, lat: obs.lat, lng: obs.lng });
                            onClose();
                          }}
                          title={`Focus map on ${obs.coordsStr}`}
                          aria-label={`Focus map on observation at ${obs.coordsStr}`}
                          className="min-w-[32px] min-h-[32px] rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                  ) : !detailError ? (
                    <p className="text-xs text-slate-400">
                      No additional observation points reported for this event.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          )}

          <div className="bg-cyan-950/25 border border-cyan-500/30 rounded-lg p-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300 mb-1">
              Regional Monitoring &amp; Agency Notice
            </h3>
            <p className="text-xs text-slate-200">{hazard.localNews}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Radio className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>
              {hazard.sourceTone === 'osint'
                ? `Feed: ${hazard.source} (Unverified report - approximate location)`
                : `Telemetry Feed: ${hazard.source}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onFocusOnMap(hazard);
                onClose();
              }}
              className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>Focus Map</span>
            </button>

            {safeFallbackUrl && safeFallbackUrl !== safeUrl && (
              <a
                href={safeFallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Open direct regional publisher link (may be geo-restricted in some regions)"
                className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Direct Publisher</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
              </a>
            )}

            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>{officialBtnLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

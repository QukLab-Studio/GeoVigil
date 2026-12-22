export const DISCLAIMER_VERSION = '2026.2';
export const LOCAL_DISCLAIMER_VERSION = 'v2026.2';
export const LOCAL_ACK_STORAGE_KEY = 'geovigil_accountability_ack_v1';
export const PREFS_STORAGE_KEY = 'geovigil_ui_prefs_v1';

export const PUBLISHER_NAME = 'QukLab.Studio';
export const PUBLISHER_COUNTRY = 'Republic of Singapore';
export const DEVELOPER_NAME = 'CLaw';
export const CONTACT_EMAIL = 'quklab.studio@gmail.com';
export const APP_WEB_URL = 'https://geovigil.netlify.app/';
export const WEBSITE_URL = 'https://quklabstudio.netlify.app/';
export const PRIVACY_POLICY_URL = 'https://quklabstudio.netlify.app/privacy-policy.html';
export const TERMS_URL = 'https://quklabstudio.netlify.app/terms.html';
export const EFFECTIVE_DATE = '22 December 2026';
export const SUPPORT_HOURS = 'Monday to Friday, 09:00-18:00 SGT, excluding Singapore public holidays';

export const LIABILITY_STATEMENT =
  'GeoVigil is a free reference tool. Information may be delayed, incomplete or wrong. It is not an official warning or emergency service. Do not rely on it for safety or evacuation decisions; follow your local authorities. To the extent the law allows, our liability is limited. Nothing here excludes liability that cannot be excluded by law.';

export const ACCOUNTABILITY_STATEMENT =
  'I understand GeoVigil is a reference tool only and I will follow local authorities.';

export interface LocalAccountabilityState {
  acknowledged: boolean;
  version: string;
  timestamp: string;
}

export function loadLocalAccountabilityState(): LocalAccountabilityState | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalAccountabilityState>;
    if (
      parsed.acknowledged === true &&
      typeof parsed.version === 'string' &&
      parsed.version === LOCAL_DISCLAIMER_VERSION &&
      typeof parsed.timestamp === 'string' &&
      parsed.timestamp.length > 0
    ) {
      return {
        acknowledged: true,
        version: parsed.version,
        timestamp: parsed.timestamp,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalAccountabilityState(): LocalAccountabilityState {
  const next: LocalAccountabilityState = {
    acknowledged: true,
    version: LOCAL_DISCLAIMER_VERSION,
    timestamp: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(LOCAL_ACK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors while preserving in-memory session state
  }
  return next;
}

export function clearLocalAccountabilityState(): void {
  try {
    window.localStorage.removeItem(LOCAL_ACK_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function clearAllLocalPersonalTraces(): void {
  try {
    window.localStorage.removeItem(LOCAL_ACK_STORAGE_KEY);
    window.localStorage.removeItem(PREFS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }
}

export function hasStoredBrowserPrefs(): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(LOCAL_ACK_STORAGE_KEY) ||
        window.localStorage.getItem(PREFS_STORAGE_KEY)
    );
  } catch {
    return false;
  }
}

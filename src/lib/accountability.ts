export const DISCLAIMER_VERSION = '2026.1';
export const LOCAL_DISCLAIMER_VERSION = 'v2026.1';
export const LOCAL_ACK_STORAGE_KEY = 'geovigil_accountability_ack_v1';
export const PREFS_STORAGE_KEY = 'geovigil_ui_prefs_v1';
export const ACCOUNTABILITY_STATEMENT =
  'I acknowledge GeoVigil is a quick-reference tool only, assume full personal accountability for its use and clearing any personal data traces upon exit, and will consult local government authorities during emergencies.';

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

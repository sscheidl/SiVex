/**
 * Minimaler SCORM-1.2-Adapter (wie SiVex-Labkit, docs/MEBIS.md):
 * Meldet sich beim LMS an (LMSInitialize) und beim Verlassen ab (LMSFinish).
 * Es werden KEINE Noten, Fortschritte, Antworten oder personenbezogenen Daten gelesen oder
 * geschrieben. Ohne LMS (Webserver, lokale Datei) geschieht nichts; der Standalone-Betrieb
 * bleibt unverändert.
 */
interface Scorm12Api { LMSInitialize(arg: ''): string; LMSFinish(arg: ''): string }

function findApi(start: Window | null): Scorm12Api | null {
  let win: Window | null = start;
  for (let i = 0; win && i < 12; i++) {
    try {
      const api = (win as unknown as { API?: Scorm12Api }).API;
      if (api && typeof api.LMSInitialize === 'function') return api;
    } catch { return null; } // fremde Herkunft: nicht weitersuchen
    if (!win.parent || win.parent === win) break;
    win = win.parent;
  }
  return null;
}

export interface ScormState { available: boolean; initialized: boolean; finished: boolean }

export function connectScorm(root: Window = window): ScormState {
  const state: ScormState = { available: false, initialized: false, finished: false };
  let api: Scorm12Api | null = null;
  try { api = findApi(root) ?? (root.opener ? findApi(root.opener as Window) : null); } catch { api = null; }
  state.available = !!api;
  if (api) {
    try { state.initialized = String(api.LMSInitialize('')) === 'true'; } catch { state.initialized = false; }
  }
  const finish = () => {
    if (!api || !state.initialized || state.finished) return;
    state.finished = true;
    try { api.LMSFinish(''); } catch { /* LMS nicht erreichbar */ }
  };
  // Kommt die Seite in den Back-Forward-Cache (persisted), kann sie unverändert zurückkehren:
  // dann nicht abmelden, sonst liefe sie ohne gültige LMS-Sitzung weiter.
  root.addEventListener('pagehide', (e: PageTransitionEvent) => { if (!e.persisted) finish(); });
  root.addEventListener('beforeunload', finish);
  return state;
}

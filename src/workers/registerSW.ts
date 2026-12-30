// Service worker registration. PWA updates activate on next load, never mid-session.

import { registerSW as registerVirtualSW } from 'virtual:pwa-register';

let registered = false;

export function registerSW(): void {
  if (registered) return;
  registered = true;
  try {
    registerVirtualSW({
      immediate: true,
      onNeedRefresh() {
        // Show a non-blocking cue; activation happens on next load (§10).
        console.info('[FORMOS] Update available — will activate on next reload.');
      },
      onOfflineReady() {
        console.info('[FORMOS] Ready to work offline.');
      },
      onRegisterError(err) {
        console.warn('[FORMOS] SW registration failed (app still works online):', err);
      },
    });
  } catch (e) {
    console.warn('[FORMOS] SW unavailable:', e);
  }
}
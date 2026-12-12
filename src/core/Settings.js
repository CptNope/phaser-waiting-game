// Player settings, persisted in localStorage. Read anywhere with
// Settings.get(); change with Settings.set({ ... }) which saves and notifies.
import { Storage } from './Storage.js';

// Reduced motion follows the system setting until the player picks.
const prefersReduced = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
// Spanish-speaking browsers start in Spanish (Settings → Language changes it).
const browserLang = (() => { try { return /^es\b/i.test(navigator.language) ? 'es' : 'en'; } catch { return 'en'; } })();
const DEFAULTS = { lang: browserLang, music: 0.35, sfx: 0.7, tutorialDone: false, vibrate: true, colorblind: false,
  largeText: false, reducedMotion: prefersReduced, leaderOptIn: false, leaderName: '' };
let current = { ...DEFAULTS, ...(Storage.loadSettings() || {}) };
const listeners = new Set();

export const Settings = {
  get() { return current; },
  set(patch) {
    current = { ...current, ...patch };
    Storage.saveSettings(current);
    for (const fn of listeners) fn(current);
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  /** Text size multiplier: 1.2 with Larger text on. */
  textScale() { return current.largeText ? 1.2 : 1; },
  /** False with Reduced motion on: skip shakes, bursts, bobbing and pulsing. */
  motion() { return !current.reducedMotion; },
};

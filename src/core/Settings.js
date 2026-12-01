// Player settings, persisted in localStorage. Read anywhere with
// Settings.get(); change with Settings.set({ ... }) which saves and notifies.
import { Storage } from './Storage.js';

const DEFAULTS = { music: 0.35, sfx: 0.7, tutorialDone: false, vibrate: true, colorblind: false };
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
};

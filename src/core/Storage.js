// Lightweight persistence: localStorage cache + JSON export/import.
const KEY_PLAN = 'waiting-game.floorplan';
const KEY_GUESTS = 'waiting-game.guests';
const KEY_MENU = 'waiting-game.menu';
const KEY_NPCS = 'waiting-game.npcs';
const KEY_COMPONENTS = 'waiting-game.components';
const KEY_CAREER = 'waiting-game.career';
const KEY_SETTINGS = 'waiting-game.settings';

export const Storage = {
  loadPlan() {
    try {
      const raw = localStorage.getItem(KEY_PLAN);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  savePlan(plan) {
    try { localStorage.setItem(KEY_PLAN, JSON.stringify(plan)); } catch {}
  },
  /** Forget the saved plan, so the built-in default is used again. */
  clearPlan() {
    try { localStorage.removeItem(KEY_PLAN); } catch {}
  },
  loadGuests() {
    try {
      const raw = localStorage.getItem(KEY_GUESTS);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveGuests(guests) {
    try { localStorage.setItem(KEY_GUESTS, JSON.stringify(guests)); } catch {}
  },
  loadNPCs() {
    try {
      const raw = localStorage.getItem(KEY_NPCS);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveNPCs(npcs) {
    try { localStorage.setItem(KEY_NPCS, JSON.stringify(npcs)); } catch {}
  },
  loadComponents() {
    try {
      const raw = localStorage.getItem(KEY_COMPONENTS);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveComponents(data) {
    try { localStorage.setItem(KEY_COMPONENTS, JSON.stringify(data)); } catch {}
  },
  loadMenu() {
    try {
      const raw = localStorage.getItem(KEY_MENU);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveMenu(items) {
    try { localStorage.setItem(KEY_MENU, JSON.stringify(items)); } catch {}
  },

  /** Career save (day, money, ratings, upgrades) — see data/career.js. */
  loadCareer() {
    try {
      const raw = localStorage.getItem(KEY_CAREER);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveCareer(career) {
    try { localStorage.setItem(KEY_CAREER, JSON.stringify(career)); } catch {}
  },
  clearCareer() {
    try { localStorage.removeItem(KEY_CAREER); } catch {}
  },
  /** Player settings (volumes, tutorial) — see core/Settings.js. */
  loadSettings() {
    try {
      const raw = localStorage.getItem(KEY_SETTINGS);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  saveSettings(settings) {
    try { localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings)); } catch {}
  },

  /**
   * Everything this game keeps in the browser (career, achievements, daily
   * bests, settings, editor work) as one file, for moving a save to another
   * device or keeping a backup.
   */
  exportProgress() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('waiting-game.')) data[k] = localStorage.getItem(k);
      }
    } catch { /* storage blocked */ }
    return { game: 'waiting-game', kind: 'progress', version: 1, saved: new Date().toISOString(), data };
  },
  /** Checks an exported progress file; returns its entry count or throws. */
  checkProgress(file) {
    if (!file || file.game !== 'waiting-game' || file.kind !== 'progress' || typeof file.data !== 'object' || !file.data)
      throw new Error('That isn\'t a Waiting Game progress file.');
    const keys = Object.keys(file.data).filter(k => k.startsWith('waiting-game.') && typeof file.data[k] === 'string');
    if (!keys.length) throw new Error('That progress file is empty.');
    return keys.length;
  },
  /** Replaces this browser's saves with an exported progress file. */
  importProgress(file) {
    this.checkProgress(file);
    const old = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('waiting-game.')) old.push(k); }
    for (const k of old) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(file.data)) if (k.startsWith('waiting-game.') && typeof v === 'string') localStorage.setItem(k, v);
  },

  downloadJSON(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  // Returns a Promise<parsed> from a user-picked file.
  pickJSON() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json,.json';
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) return reject(new Error('No file selected'));
        const reader = new FileReader();
        reader.onload = () => {
          try { resolve(JSON.parse(reader.result)); }
          catch (e) { reject(e); }
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
      };
      input.click();
    });
  },

  // Returns a Promise<dataURL string> from a user-picked image file.
  pickImage() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (!file) return reject(new Error('No file selected'));
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }
};

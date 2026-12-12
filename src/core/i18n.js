// Translations. The game is written in English; other languages are a
// dictionary keyed by the English text (src/i18n/<lang>.js), applied where
// text reaches the screen: every Phaser Text object's setText() goes through
// translate(). So code keeps writing English, and nothing that compares
// strings in game logic changes.
//
// A dictionary has:
//   exact     { 'English text': 'translation' }
//   patterns  [[/^English with (\d+) (.+)$/, 'translation with $1 $2'], …]
//             (a function replacement gets the match and tr(): translate a
//             captured piece, e.g. a dish name; returning null passes)
// Text is matched whole first, then line by line, then piece by piece
// around ' · ' and '  •  ' separators, with any leading emoji kept as is.
// Anything with no entry stays English; in the browser console,
// `__i18nMissing` lists what was shown untranslated (handy for translators).
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { Settings } from './Settings.js';
import { ES } from '../i18n/es.js';

export const LANGUAGES = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
];
const DICTS = { es: ES };

const cache = new Map();
const missing = new Set();
if (typeof window !== 'undefined') window.__i18nMissing = missing;

/** The current language id ('en', 'es'). */
export const lang = () => (DICTS[Settings.get().lang] ? Settings.get().lang : 'en');

// ' · ' between two words ("a  · b" and "Week 1: · b" are list markers, not separators).
const SEPARATORS = [/  •  /, /  ·  /, /(?<=[^\s:]) · (?=\S)/, /(?<=[^\s:]) • (?=\S)/];
// Emoji, symbols, digits-free punctuation and spaces at the start of a line.
const LEAD = /^([^\p{L}\p{N}"'¡¿$(]+)/u;

function translateWith(dict, s) {
  if (typeof s !== 'string' || !s.trim()) return s;
  if (Object.prototype.hasOwnProperty.call(dict.exact, s)) return dict.exact[s];
  const key = s;
  if (cache.has(key)) return cache.get(key);
  let out = null;
  if (s.includes('\n')) out = s.split('\n').map(l => translateWith(dict, l)).join('\n');
  else {
    const sep = SEPARATORS.find(x => x.test(s));
    if (sep) out = s.split(sep).map(p => translateWith(dict, p)).join(sep.source.replace(/\(\?<?[=!][^)]*\)/g, ''));
    else {
      const lead = s.match(LEAD)?.[1] || '';
      const body = s.slice(lead.length);
      const trail = body.match(/[\s”]+$/)?.[0] || '';
      const core = trail ? body.slice(0, -trail.length) : body;
      if (lead && Object.prototype.hasOwnProperty.call(dict.exact, core)) out = lead + dict.exact[core] + trail;
      else {
        for (const [re, rep] of dict.patterns) {
          const m = core.match(re);
          if (!m) continue;
          const tr = (x) => translateWith(dict, x);
          const r = typeof rep === 'function' ? rep(m, tr) : core.replace(re, rep);
          if (r == null) continue;   // a function can pass
          out = lead + r + trail;
          break;
        }
      }
      // "Known label: anything" (a story choice and what it does): split there first.
      if (out === null) {
        const m = core.match(/^([^:]{2,60}): (.+)$/);
        if (m && Object.prototype.hasOwnProperty.call(dict.exact, m[1])) out = lead + dict.exact[m[1]] + ': ' + translateWith(dict, m[2]) + trail;
      }
      // Several sentences: translate each.
      if (out === null) {
        const sentences = core.split(/(?<=[.!?…”])\s+(?=[A-Z"“¡¿(])/);
        if (sentences.length > 1) out = lead + sentences.map(x => translateWith(dict, x)).join(' ') + trail;
      }
      // Last, the broad patterns ("Label: text").
      if (out === null) {
        for (const [re, rep] of dict.fallback || []) {
          const m = core.match(re);
          if (!m) continue;
          const r = rep(m, (x) => translateWith(dict, x));
          if (r == null) continue;
          out = lead + r + trail;
          break;
        }
      }
      if (out === null && /\p{L}{2}/u.test(core)) missing.add(core);
    }
  }
  if (out === null) out = s;
  if (cache.size > 4000) cache.clear();
  cache.set(key, out);
  return out;
}

/** Translate English UI text into the current language (unchanged in English). */
export function translate(s) {
  const d = DICTS[lang()];
  if (!d || s == null) return s;
  if (Array.isArray(s)) return s.map(x => translateWith(d, x));
  return translateWith(d, String(s));
}

/** Short form for code that builds text outside a Text object (prompts, titles). */
export const t = translate;

// Every Text object translates as it's set. A Text with `noTranslate = true`
// (names people typed, for instance) is left alone.
const setText = Phaser.GameObjects.Text.prototype.setText;
Phaser.GameObjects.Text.prototype.setText = function (value) {
  return setText.call(this, this.noTranslate ? value : translate(value));
};

Settings.onChange(() => cache.clear());

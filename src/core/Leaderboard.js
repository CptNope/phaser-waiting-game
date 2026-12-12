// The Daily Challenge leaderboard (server/leaderboard/index.php).
// Off unless LEADERBOARD_URL (src/config.js) is set AND the player has
// opted in under Settings with a name. Sends only the date, that name and
// the shift's score, guests served, walk-outs and best combo.
import { LEADERBOARD_URL } from '../config.js';
import { Settings } from './Settings.js';

const TIMEOUT_MS = 6000;

async function call(url, opts = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...opts, signal: ctl.signal, cache: 'no-store', credentials: 'omit' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
    return body;
  } finally { clearTimeout(t); }
}

/** Letters, digits, spaces, _ and -; 2-16 of them (the server checks too). */
export function cleanName(n) {
  const s = String(n || '').replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 16);
  return s.length >= 2 ? s : null;
}

export const Leaderboard = {
  /** Is there a leaderboard to post to at all? */
  available: () => !!LEADERBOARD_URL,
  /** Has this player opted in (with a name)? */
  enabled: () => !!LEADERBOARD_URL && !!Settings.get().leaderOptIn && !!cleanName(Settings.get().leaderName),
  name: () => cleanName(Settings.get().leaderName),

  /** Today's top ten: { date, count, top: [{ rank, name, score, … }] }. */
  top(date) {
    return call(`${LEADERBOARD_URL}?date=${encodeURIComponent(date)}`);
  },

  /** Posts a result; resolves to { rank, best, count, top }. */
  submit(date, { score, served, angry, combo }) {
    return call(LEADERBOARD_URL, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, name: this.name(), score, served, angry, combo }),
    });
  },
};

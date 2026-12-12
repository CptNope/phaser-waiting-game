// Story choices: some career weeks open with a decision from the owner,
// shown in the Shop before the week's first day. The choice shapes that
// week: who comes in on which day, what you're paid, how the staff feel.
//
// A choice's effects:
//   money       paid (or, negative, spent) when you choose
//   morale      added to every hired staff member's morale when you choose
//   raise       added to every current staff member's daily wage, for good
//   week        { cfg, mods } for every day of the week
//   days        { <weekday 0-6>: { cfg, mods, pay, stars, note } } for one day
//               (0 = Monday … 6 = Sunday); `pay` is paid after that shift,
//               `stars` added to that day's rating, `note` shown at the start
//
// cfg keys multiply (partyMult, shiftMult) or replace (lunchShare,
// dateChance, familyChance, bigParties, criticForce) what dayConfig() makes;
// mods multiply modsFor()'s tipMult, patienceMult and eatMult.
const weekOf = (day) => Math.floor((day - 1) / 7) + 1;   // as in calendar.js (no import: calendar imports this file)

export const STORIES = {
  blogger: {
    title: 'A food blogger calls',
    text: 'Mina writes the city\'s busiest food blog. She wants to bring her followers for a tasting on Wednesday.',
    options: [
      { id: 'host', label: 'Host the tasting ($60)', desc: 'Wednesday: 35% more guests, and they\'re patient. The rest of the week: 10% more.',
        money: -60, week: { cfg: { partyMult: 1.1 } }, days: { 2: { cfg: { partyMult: 1.35 / 1.1 }, mods: { patienceMult: 1.1 }, note: 'Mina\'s followers are coming for the tasting.' } } },
      { id: 'charge', label: 'Charge her (+$40)', desc: 'Money now, but word gets round: tips 5% lower all week.',
        money: 40, week: { mods: { tipMult: 0.95 } } },
      { id: 'decline', label: 'Decline politely', desc: 'A normal week.' },
    ],
  },
  catering: {
    title: 'A catering job',
    text: 'An office down the street wants lunch for their whole floor on Thursday, served here.',
    options: [
      { id: 'take', label: 'Take the job', desc: 'Thursday: a lunch rush with 40% more parties. $200 paid after the shift.',
        days: { 3: { cfg: { partyMult: 1.4, lunchShare: 0.85 }, pay: 200, note: 'The catering lunch is today. Brace for the noon rush.' } } },
      { id: 'refer', label: 'Send them to a friend (+$30)', desc: 'A referral fee and a normal week.', money: 30 },
    ],
  },
  festival: {
    title: 'The street food festival',
    text: 'The festival is on our block this weekend. A booth out front costs $150.',
    options: [
      { id: 'booth', label: 'Rent the booth ($150)', desc: 'Friday and Saturday: 25% more guests and tips 10% higher.',
        money: -150, days: { 4: { cfg: { partyMult: 1.25 }, mods: { tipMult: 1.1 }, note: 'Festival weekend! The booth is bringing people in.' },
                             5: { cfg: { partyMult: 1.25 }, mods: { tipMult: 1.1 }, note: 'Festival weekend! The booth is bringing people in.' } } },
      { id: 'skip', label: 'Skip it', desc: 'A normal, quieter weekend.' },
    ],
  },
  raise: {
    title: 'The team asks for a raise',
    text: 'Your longest-serving staff have been talking. They want to be paid like the restaurant\'s doing well, because it is.',
    options: [
      { id: 'raise', label: 'Give everyone a raise', desc: 'Every current staff member earns $4 more a day, for good. Morale +20.',
        raise: 4, morale: 20 },
      { id: 'bonus', label: 'A one-off bonus ($80)', desc: 'Morale +10 now.', money: -80, morale: 10 },
      { id: 'no', label: 'Not right now', desc: 'Morale −12.', morale: -12 },
    ],
  },
  teamday: {
    title: 'A night off?',
    text: 'After the awards, the owner suggests closing early on Monday and taking the whole team out to dinner.',
    options: [
      { id: 'close', label: 'Close early Monday ($60)', desc: 'Monday\'s shift is 40% shorter with fewer guests. Morale +20.',
        money: -60, morale: 20, days: { 0: { cfg: { shiftMult: 0.6, partyMult: 0.6 }, note: 'Closing early tonight: team dinner after the shift.' } } },
      { id: 'open', label: 'Stay open', desc: 'A normal week.' },
    ],
  },
  charity: {
    title: 'A charity night',
    text: 'The food bank asks if we\'ll give Wednesday\'s tips to their winter drive.',
    options: [
      { id: 'give', label: 'Give Wednesday\'s tips', desc: 'No tips on Wednesday, but the town notices: +½ star for that day.',
        days: { 2: { mods: { tipMult: 0 }, stars: 0.5, note: 'Charity night: tonight\'s tips go to the food bank.' } } },
      { id: 'donate', label: 'Donate $50 instead', desc: 'A normal week.', money: -50 },
    ],
  },
  wedding: {
    title: 'A wedding party',
    text: 'A couple who had their first date here want their rehearsal dinner with us on Saturday.',
    options: [
      { id: 'yes', label: 'Book it', desc: 'Saturday: big parties and 30% more guests, a little less patient. $250 after the shift.',
        days: { 5: { cfg: { partyMult: 1.3, bigParties: true, dateChance: 0.5 }, mods: { patienceMult: 0.9 }, pay: 250, note: 'The rehearsal dinner is tonight. Big tables, big night.' } } },
      { id: 'no', label: 'We\'re too small for it', desc: 'A normal week.' },
    ],
  },
};

/** Which story a week opens with: weeks 3, 5, 7, 9 and 11, then every other week from a rotation. */
const FIXED = { 3: 'blogger', 5: 'catering', 7: 'festival', 9: 'raise', 11: 'teamday' };
const LATER = ['charity', 'catering', 'wedding', 'festival', 'blogger', 'raise'];

export function storyForWeek(n) {
  if (FIXED[n]) return FIXED[n];
  if (n > 11 && n % 2 === 1) return LATER[((n - 13) / 2) % LATER.length];
  return null;
}

/** The chosen option for this week, if the week had a story and it was answered. */
export function chosenOption(c) {
  const st = c?.week?.story && STORIES[c.week.story];
  return st?.options.find(o => o.id === c.week.choice) || null;
}

/** A week waiting for its decision (the Shop asks). */
export const needsChoice = (c) => !!(c?.week?.story && STORIES[c.week.story] && !c.week.choice);

/** Applies a choice's immediate effects and records it. */
export function makeChoice(c, optionId) {
  const st = STORIES[c.week?.story];
  const o = st?.options.find(x => x.id === optionId);
  if (!o) return null;
  c.week.choice = o.id;
  if (o.money) c.money += o.money;
  for (const s of c.staff || []) {
    if (o.morale) s.morale = Math.max(0, Math.min(100, s.morale + o.morale));
    if (o.raise) s.raise = (s.raise || 0) + o.raise;
  }
  c.storyLog = [...(c.storyLog || []), { week: c.week.n, story: c.week.story, choice: o.id }].slice(-30);
  return o;
}

/**
 * The story's effect on one career day: { cfg, mods, pay, stars, note }.
 * Empty when the day's week had no story or a choice with nothing that day.
 */
export function storyDay(c, day = c?.day) {
  const o = c?.week && weekOf(day) === c.week.n ? chosenOption(c) : null;
  const out = { cfg: {}, mods: {}, pay: 0, stars: 0, note: null, title: null };
  if (!o) return out;
  out.title = STORIES[c.week.story].title;
  const merge = (part) => {
    if (!part) return;
    for (const [k, v] of Object.entries(part.cfg || {})) out.cfg[k] = (k === 'partyMult' || k === 'shiftMult') ? (out.cfg[k] ?? 1) * v : v;
    for (const [k, v] of Object.entries(part.mods || {})) out.mods[k] = (out.mods[k] ?? 1) * v;
    out.pay += part.pay || 0;
    out.stars += part.stars || 0;
    out.note = part.note || out.note;
  };
  merge(o.week);
  merge(o.days?.[(day - 1) % 7]);
  return out;
}

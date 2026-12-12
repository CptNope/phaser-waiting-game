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
//   visit       { guest, day }: a recurring guest (STORY_GUESTS) comes in that day
//   next        { weeks, story, if?, else? }: a follow-up story that many weeks on;
//               `if` is 'guest:happy' / 'guest:upset' (how their last visit went)
//               or a flag, and picks `story`, else `else` (or nothing)
//   flag        sets c.storyFlags[flag]
//   standing    { day, weeks, pay, cfg, mods, note, visit }: a weekly arrangement
//               on one weekday for the next `weeks` weeks
//
// cfg keys multiply (partyMult, shiftMult) or replace (lunchShare,
// dateChance, familyChance, bigParties, criticForce) what dayConfig() makes;
// mods multiply modsFor()'s tipMult, patienceMult and eatMult.
const weekOf = (day) => Math.floor((day - 1) / 7) + 1;   // as in calendar.js (no import: calendar imports this file)

/**
 * Recurring guests: people from the story who come in, and remember how it
 * went last time. `arrive` and `leave` lines are picked by their last visit.
 */
export const STORY_GUESTS = {
  mina: {
    name: 'Mina', title: 'the food blogger', charName: 'Hana', size: 2, partner: 'Felix', they: 'She',
    arrive: { first: 'Mina from the food blog just walked in, phone already out.', happy: 'Mina\'s back. She liked it last time.', upset: 'Mina\'s back. Last time didn\'t go well: make this one count.' },
    leave: { happy: 'Mina: "This is going on the blog. In a good way."', upset: 'Mina: "Hm. Noted."' },
  },
  priya: {
    name: 'Priya', title: 'the office manager', charName: 'Priya', size: 4, they: 'Her team',
    arrive: { first: 'Priya from the office down the street is here with her team.', happy: 'Priya\'s team is back for lunch.', upset: 'Priya\'s team is back. They had to wait last time.' },
    leave: { happy: 'Priya: "Same time next week?"', upset: 'Priya: "We\'ll have to be back at our desks sooner next time."' },
  },
  couple: {
    name: 'Jules', title: 'and Sam, the wedding couple', charName: 'Grace', size: 2, partner: 'Sam', kind: 'date', they: 'They',
    arrive: { first: 'Jules and Sam, the couple getting married, are here.', happy: 'Jules and Sam are back, holding hands at the door.', upset: 'Jules and Sam are back. Let\'s do better than last time.' },
    leave: { happy: 'Jules: "Just like our first date."', upset: 'Sam: "Well. It was busy."' },
  },
};

export const STORIES = {
  blogger: {
    title: 'A food blogger calls',
    text: 'Mina writes the city\'s busiest food blog. She wants to bring her followers for a tasting on Wednesday.',
    options: [
      { id: 'host', label: 'Host the tasting ($60)', desc: 'Wednesday: 35% more guests, and they\'re patient. Mina comes too: look after her. The rest of the week: 10% more.',
        money: -60, week: { cfg: { partyMult: 1.1 } }, visit: { guest: 'mina', day: 2 },
        next: { weeks: 3, if: 'mina:happy', story: 'blogger_feature', else: 'blogger_grudge' },
        days: { 2: { cfg: { partyMult: 1.35 / 1.1 }, mods: { patienceMult: 1.1 }, note: 'Mina\'s followers are coming for the tasting.' } } },
      { id: 'charge', label: 'Charge her (+$40)', desc: 'Money now, but word gets round: tips 5% lower all week.',
        money: 40, week: { mods: { tipMult: 0.95 } }, flag: 'mina_charged' },
      { id: 'decline', label: 'Decline politely', desc: 'A normal week.' },
    ],
  },
  catering: {
    title: 'A catering job',
    text: 'An office down the street wants lunch for their whole floor on Thursday, served here.',
    options: [
      { id: 'take', label: 'Take the job', desc: 'Thursday: a lunch rush with 40% more parties, Priya\'s team among them. $200 paid after the shift.',
        visit: { guest: 'priya', day: 3 }, next: { weeks: 3, if: 'priya:happy', story: 'catering_standing' },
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
      { id: 'yes', label: 'Book it', desc: 'Saturday: big parties and 30% more guests, a little less patient, Jules and Sam among them. $250 after the shift.',
        visit: { guest: 'couple', day: 5 }, next: { weeks: 4, if: 'couple:happy', story: 'anniversary' },
        days: { 5: { cfg: { partyMult: 1.3, bigParties: true, dateChance: 0.5 }, mods: { patienceMult: 0.9 }, pay: 250, note: 'The rehearsal dinner is tonight. Big tables, big night.' } } },
      { id: 'no', label: 'We\'re too small for it', desc: 'A normal week.' },
    ],
  },

  // Follow-ups: these only come up after an earlier choice (`next`).
  blogger_feature: {
    title: 'Mina\'s best-of list',
    text: 'Mina\'s post about the tasting went round the city. She wants to come back on Tuesday with a photographer for her Best of the City list.',
    options: [
      { id: 'shoot', label: 'Welcome the photographer', desc: 'Tuesday: Mina visits again. All week: 15% more guests.',
        week: { cfg: { partyMult: 1.15 } }, visit: { guest: 'mina', day: 1 }, flag: 'best_of',
        days: { 1: { note: 'Mina and her photographer come in today.' } } },
      { id: 'quiet', label: 'Keep it low-key', desc: 'A thank-you and a normal week.' },
    ],
  },
  blogger_grudge: {
    title: 'A harsh review',
    text: 'Mina\'s write-up of the tasting was not kind: "slow, distracted service". Fewer people are booking this week.',
    options: [
      { id: 'invite', label: 'Invite her back, on us ($30)', desc: 'This week 10% fewer guests. Friday: Mina comes back to give you another chance.',
        money: -30, week: { cfg: { partyMult: 0.9 } }, visit: { guest: 'mina', day: 4 },
        next: { weeks: 4, if: 'mina:happy', story: 'blogger_update' },
        days: { 4: { note: 'Mina is giving us a second chance tonight.' } } },
      { id: 'ignore', label: 'Let the food speak for itself', desc: 'This week 10% fewer guests.', week: { cfg: { partyMult: 0.9 } } },
    ],
  },
  blogger_update: {
    title: 'An updated review',
    text: 'Mina added a line to her old post: "Went back. Wonderful. I was wrong." The phone hasn\'t stopped.',
    options: [
      { id: 'thanks', label: 'Send her a thank-you note', desc: 'All week: 15% more guests and tips 5% higher.', week: { cfg: { partyMult: 1.15 }, mods: { tipMult: 1.05 } }, flag: 'best_of' },
    ],
  },
  catering_standing: {
    title: 'A standing order',
    text: 'Priya\'s office loved the catering lunch. They\'d like to come in every Thursday for the next four weeks.',
    options: [
      { id: 'sign', label: 'Sign them up', desc: 'Every Thursday for four weeks: a 25% bigger lunch rush with Priya\'s team, $120 after the shift.',
        standing: { day: 3, weeks: 4, pay: 120, cfg: { partyMult: 1.25, lunchShare: 0.8 }, visit: 'priya', note: 'Priya\'s office is in for their Thursday lunch.' } },
      { id: 'once', label: 'Just the once was enough', desc: 'A normal week.' },
    ],
  },
  anniversary: {
    title: 'A first anniversary',
    text: 'Jules and Sam want to mark their first month married where it began, on Friday.',
    options: [
      { id: 'flowers', label: 'Corner table and flowers ($20)', desc: 'Friday: Jules and Sam come in and tip double if it goes well.',
        money: -20, visit: { guest: 'couple', day: 4, vip: true }, days: { 4: { note: 'Jules and Sam\'s anniversary dinner is tonight. Flowers are on the corner table.' } } },
      { id: 'plain', label: 'Book them a table', desc: 'Friday: Jules and Sam come in.', visit: { guest: 'couple', day: 4 } },
    ],
  },
};

/** Which story a week opens with: weeks 3, 5, 7, 9 and 11, then every other week from a rotation. */
const FIXED = { 3: 'blogger', 5: 'catering', 7: 'festival', 9: 'raise', 11: 'teamday' };
const LATER = ['charity', 'catering', 'wedding', 'festival', 'blogger', 'raise'];

/** Is a follow-up's condition met? 'guest:happy' / 'guest:upset' (their last visit) or a flag. */
export function storyCondition(c, cond) {
  if (!cond) return true;
  const [guest, how] = cond.split(':');
  if (how) return c?.guestMemory?.[guest]?.last === how;
  return !!c?.storyFlags?.[cond];
}

export function storyForWeek(n, c = null) {
  // A follow-up from an earlier choice comes first.
  const q = (c?.storyQueue || []).find(e => e.week === n);
  if (q) return storyCondition(c, q.if) ? q.story : (q.else || null);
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
  if (o.flag) (c.storyFlags ??= {})[o.flag] = true;
  if (o.next) {
    // Follow-ups land on even weeks (the regular stories are on odd ones); never two in one week.
    c.storyQueue ??= [];
    let week = c.week.n + o.next.weeks;
    while (c.storyQueue.some(e => e.week === week)) week += 2;
    c.storyQueue.push({ ...o.next, week });
    c.storyQueue = c.storyQueue.filter(e => e.week > c.week.n);
  }
  if (o.standing) {
    const from = c.week.n + 1;
    c.standing = [...(c.standing || []).filter(s => s.to >= c.week.n), { ...o.standing, from, to: from + o.standing.weeks - 1, story: c.week.story }];
  }
  return o;
}

/**
 * The story's effect on one career day: { cfg, mods, pay, stars, note }.
 * Empty when the day's week had no story or a choice with nothing that day.
 */
export function storyDay(c, day = c?.day) {
  const o = c?.week && weekOf(day) === c.week.n ? chosenOption(c) : null;
  const out = { cfg: {}, mods: {}, pay: 0, stars: 0, note: null, title: null, visit: null };
  const wd = (day - 1) % 7;
  // Standing arrangements (a weekly lunch order) on their weekday.
  for (const st of c?.standing || []) {
    const w = weekOf(day);
    if (w < st.from || w > st.to || st.day !== wd) continue;
    for (const [k, v] of Object.entries(st.cfg || {})) out.cfg[k] = (k === 'partyMult' || k === 'shiftMult') ? (out.cfg[k] ?? 1) * v : v;
    for (const [k, v] of Object.entries(st.mods || {})) out.mods[k] = (out.mods[k] ?? 1) * v;
    out.pay += st.pay || 0;
    out.note = st.note || out.note;
    out.title = out.title || 'A standing order';
    if (st.visit) out.visit = { guest: st.visit };
  }
  if (!o) return out;
  out.title = STORIES[c.week.story].title;
  if (o.visit && o.visit.day === wd) out.visit = o.visit;
  const merge = (part) => {
    if (!part) return;
    for (const [k, v] of Object.entries(part.cfg || {})) out.cfg[k] = (k === 'partyMult' || k === 'shiftMult') ? (out.cfg[k] ?? 1) * v : v;
    for (const [k, v] of Object.entries(part.mods || {})) out.mods[k] = (out.mods[k] ?? 1) * v;
    out.pay += part.pay || 0;
    out.stars += part.stars || 0;
    out.note = part.note || out.note;
  };
  merge(o.week);
  merge(o.days?.[wd]);
  return out;
}

/** After a recurring guest's visit: how it went, for the next time (and for follow-ups). */
export function rememberGuest(c, guest, happy, day) {
  const m = ((c.guestMemory ??= {})[guest] ??= { visits: 0 });
  m.visits++;
  m.last = happy ? 'happy' : 'upset';
  m.day = day;
  return m;
}

/** The line a recurring guest says on arriving or leaving, by how their last visit went. */
export function guestLine(c, guest, when, happy = null) {
  const g = STORY_GUESTS[guest];
  if (!g) return '';
  if (when === 'leave') return g.leave[happy ? 'happy' : 'upset'];
  const m = c?.guestMemory?.[guest];
  return g.arrive[m?.visits ? m.last : 'first'];
}

// The cards that pause or end a shift: pause menu, results, the day card, the daily card and the legend.
// Mixed into GameScene at the bottom of scenes/Game.js; `this` is the scene.
import { SCENARIOS, medalCounts, STATS, MEDAL_ICON, scenarioStat, medalFor, saveScenarioResult, tierText } from '../data/scenarios.js';
import { runFranchiseDay, restaurantName } from '../data/franchise.js';
import { storyDay } from '../data/story.js';
import { Leaderboard } from '../core/Leaderboard.js';
import { CLOSE_MORALE } from './latenight.js';
import { IDLE_FRAMES, IDLE_FRAME_DOWN } from '../data/catalog.js';
import { saveCareer, rating, starString, finishDay } from '../data/career.js';
import { endOfDay } from '../data/staff.js';
import { weekdayOf, recordDayForWeek, goalText, goalProgress, goalMet } from '../data/calendar.js';
import { Sfx } from '../core/Sfx.js';
import { BEST_KEY } from './shared.js';

export const CardsMixin = {
  /**
   * Pause: freezes this scene (clock, tweens, walkers, cook timers) and puts
   * the pause card over it.
   */
  openPause() {
    if (!this.shiftActive || this.scene.isPaused()) return;
    Sfx.play('click');
    this.scene.pause();
    const buttons = [{ label: 'Resume', value: 'resume', primary: true }];
    if (this.mode === 'career') buttons.push({ label: 'Show the tutorial tips again', value: 'tutorial' });
    buttons.push({ label: 'What the markers mean', value: 'legend' });
    if (this.players?.length === 1) buttons.push({ label: 'Add a second waiter (arrow keys + Enter)', value: 'coop' });
    buttons.push({ label: this.mode === 'career' ? 'Restart this day' : 'Restart shift', value: 'restart' });
    buttons.push({ label: 'Quit to menu', value: 'menu' });
    this.scene.launch('Overlay', {
      resume: 'Game',
      title: 'Paused',
      body: this.mode === 'career'
        ? `${weekdayOf(this.career.day)}, day ${this.career.day}${this.theme ? `  ·  ${this.theme.name}` : ''}  ·  $${this.score} so far  ·  ${starString(rating(this.career))}` +
          (this.career.week ? `\nWeek ${this.career.week.n}: ` + this.career.week.goals.map(g => `${goalMet(g) ? '✓' : '·'} ${goalText(g)}`).join('   ') : '')
        : this.mode === 'daily' ? `Daily Challenge ${this.dailyKey}  ·  $${this.score} so far`
        : this.mode === 'scenario' ? `${this.scenario.icon} ${this.scenario.name}  ·  ${this.scenarioProgress()}`
        : `Free shift  ·  $${this.score} so far`,
      settings: true,
      buttons,
      escValue: 'resume',
      onChoose: (v) => {
        if (v === 'menu') this.scene.start('Menu');
        else if (v === 'restart') this.scene.restart(this.mode === 'scenario' ? { mode: 'scenario', scenario: this.scenario.id } : undefined);
        else if (v === 'tutorial') this.events.emit('tutorial-restart');
        else if (v === 'coop') this.time.delayedCall(50, () => this.joinPlayerTwo({ keyboard: true }));
        else if (v === 'legend') this.time.delayedCall(30, () => this.showLegend());
      }
    });
  },

  endShift() {
    if (!this.shiftActive) return;
    this.shiftActive = false;
    Sfx.setIntensity(0);
    for (const g of this.guests) this.clearGuestUI(g);
    for (const m of this.tableMarkers.values()) m.c.destroy();
    this.tableMarkers.clear();
    this.waitingGroups = [];
    this.barWaitingGroups = [];
    for (const p of this.players || []) {
      this.usePlayer(p);
      this.waiter.anims.stop();
      this.waiter.setTexture(this.look.idle, IDLE_FRAMES[this.waiter.facing] ?? IDLE_FRAME_DOWN);
      this.targetGfx?.clear();
      this.targetLabel?.setVisible(false);
    }
    this.usePlayer(this.players?.[0]);
    this.arrowGfx?.clear();
    this.arrowTexts?.forEach(t => t.setVisible(false));
    this.hintText.setText('').setVisible(false);
    this.updateHUD();
    this.events.emit('tut', 'shiftOver');
    this.tutorial?.finish();
    this.trayIcons?.forEach(i => i.setVisible(false));
    if (this.mode === 'career') this.showDayResults();
    else if (this.mode === 'daily') this.showDailyResults();
    else if (this.mode === 'scenario') this.showScenarioResults();
    else this.showResults();
  },

  /**
   * Career end-of-day card: records the day (rating, money), then on to the
   * upgrade shop for the next one.
   */
  showDayResults() {
    const c = this.career;
    const day = c.day;
    const satisfaction = this.satisfaction.length
      ? this.satisfaction.reduce((a, b) => a + b, 0) / this.satisfaction.length : null;
    c.reviews = [...this.reviews.map(r => ({ ...r, day })), ...(c.reviews || [])].slice(0, 30);
    // The week's story choice can pay for a day (catering) or lift its rating.
    const story = storyDay(c, day);
    if (story.pay) c.money += story.pay;
    const stars = finishDay(c, { served: this.served, angry: this.angry, earned: this.score, satisfaction, review: this.criticReview, bonusStars: story.stars });
    // This week's goals (data/calendar.js); the week's last day pays out.
    const weekReport = recordDayForWeek(c, day, {
      served: this.served, earned: this.score, upsells: this.upsells, stars,
      newRegulars: this.newRegulars.length, bestCombo: this.bestCombo, angry: this.angry,
      reservations: this.resStats?.onTime || 0, specials: this.specialsSold, tips: this.tipsEarned, wrongDishes: this.wrongServed,
    });
    // The franchise: managed restaurants earn their day too.
    const fran = Object.keys(c.franchise?.managers || {}).length ? runFranchiseDay(c, day) : null;
    // Wages, morale and experience for the staff you employ.
    // A spotless close lifts everyone's morale a little.
    if (this.closingResult?.all) for (const s of c.staff || []) s.morale = Math.min(100, s.morale + CLOSE_MORALE);
    const dl = this.deliveryDay();   // moves the app rating, so before the save
    const payroll = endOfDay(c, stars, this.staffWork || {});
    saveCareer(c);
    const unlocked = this.shiftAchievements({ stars, day, restaurants: c.unlocked?.length || 1,
      managers: Object.keys(c.franchise?.managers || {}).length, prestige: c.prestige || 0, perfectWeek: weekReport?.perfect });
    Sfx.play('fanfare');
    const lines = [
      `${starString(stars)}  today`,
      `Earned $${this.score}  ·  Served ${this.served}  ·  Left unhappy ${this.angry}`,
    ];
    if (story.pay) lines.push(`${story.title}: paid $${story.pay}`);
    const sv = this.storyVisitLine();
    if (sv) lines.push(sv);
    if (story.stars) lines.push(`The town noticed: +${story.stars === 0.5 ? '½' : story.stars} ★ today`);
    if (this.phoneBooked || this.phoneMissed) lines.push(`Phone: ${this.phoneBooked || 0} booked` + (this.phoneMissed ? ` · ${this.phoneMissed} missed` : ''));
    if (this.upsells) lines.push(`Desserts and extra rounds sold: ${this.upsells}`);
    if (this.special) lines.push(`Today's special, ${this.itemName(this.special)}: ${this.specialsSold} sold`);
    if (this.lateServed) lines.push(`Late-night guests served: ${this.lateServed} (tips ×1.15)`);
    if (this.sunsetTips) lines.push(`Sunset checks: ${this.sunsetTips} (tips ×1.1)`);
    if (this.puddlesMopped) lines.push(`Wet floor mopped: ${this.puddlesMopped} times, +$${this.puddlesMopped * 2}`);
    const pr = this.pairStats;
    if (pr && pr.right + pr.wrong) lines.push(`Wine pairings: ${pr.right} right, ${pr.wrong} not quite`);
    const ov = this.ovenStats;
    if (ov?.pulled || ov?.burnt) lines.push(`Oven: ${ov.pulled} pulled, ${ov.golden} golden` + (ov.burnt ? ` · ${ov.burnt} burnt` : ''));
    const mx = this.mixStats;
    if (mx?.mixed) lines.push(`Drinks mixed by hand: ${mx.mixed} · ${mx.craft} perfect` + (mx.off ? ` · ${mx.off} off` : ''));
    if (dl) lines.push(`Delivery: ${dl.done}/${dl.total} orders, $${dl.paid} after the app's cut, today ${dl.avg.toFixed(1)}★ · app rating ${dl.rating}★`);
    const cr = this.closingResult;
    if (cr) lines.push(`Closing: ${cr.done}/${cr.total} jobs, +$${cr.pay}` + (cr.all ? ' · a spotless close, staff morale +3' : ''));
    if (this.hawkSold || this.hawkMissed) lines.push(`Sold in the stands: ${this.hawkSold}` + (this.hawkMissed ? ` · ${this.hawkMissed} fans gave up` : '') + `  ·  Final: home ${this.parkScore.home}, away ${this.parkScore.away}`);
    if (this.buffetServed) lines.push(`Buffet plates: ${this.buffetServed}  ·  Pans restocked: ${this.pansRestocked}`);
    if (this.takeoutServed) lines.push(`Takeout orders handed over: ${this.takeoutServed}`);
    if (this.takeoutLost) lines.push(`Walked past a full takeout line: ${this.takeoutLost}`);
    if (this.bestCombo >= 3) lines.push(`Best combo: ${this.bestCombo}`);
    if (this.eventsSeen.length) lines.push(`Today: ${this.eventsSeen.join(' · ')}`);
    if (this.criticReview != null) lines.push(`Food critic's review: ${starString(this.criticReview)}`);
    const rs = this.resStats;
    if (rs && rs.onTime + rs.late + rs.noShow) lines.push(`Reservations: ${rs.onTime} seated on time` + (rs.late ? ` · ${rs.late} kept waiting` : '') + (rs.noShow ? ` · ${rs.noShow} no-show` : ''));
    if (this.newRegulars.length) lines.push(`New regular${this.newRegulars.length > 1 ? 's' : ''}: ${this.newRegulars.join(', ')}`);
    if (this.incidents) lines.push(`Allergic reactions: ${this.incidents}`);
    if (payroll.wages) lines.push(`Staff wages: −$${payroll.wages}`);
    if (fran) lines.push(`Franchise: ${fran.total >= 0 ? '+' : '−'}$${Math.abs(fran.total)}  (` +
      fran.lines.filter(l => l.stars != null).map(l => `${restaurantName(l.id)} $${l.earned} ${l.stars}★${l.note ? ', ' + l.note : ''}`).join(' · ') + ')');
    if (c.prestige) lines.push(`Prestige ★${c.prestige}`);
    lines.push(...payroll.news);
    lines.push(`Restaurant rating ${rating(c).toFixed(1)} ★  ·  Bank $${c.money}`);
    if (this.reviews.length) lines.push(`${this.reviews.length} new review${this.reviews.length > 1 ? 's' : ''} in the Journal`);
    if (weekReport) {
      lines.push(`— Week ${weekReport.n} done: ${weekReport.met} of ${weekReport.total} goals —`);
      for (const g of weekReport.goals) lines.push(`${g.met ? '✓' : '✗'}  ${g.text}`);
      lines.push(weekReport.reward ? `Bonus: $${weekReport.reward}${weekReport.perfect ? ' (perfect week!)' : ''}` : 'No bonus this week.');
    } else if (c.week) {
      lines.push(`Week ${c.week.n}: ` + c.week.goals.map(g => `${goalMet(g) ? '✓' : '·'} ${goalText(g)} (${goalProgress(g)})`).join('  '));
    }
    lines.push(...unlocked);
    this.mobileControls?.setVisible(false);
    this.scene.pause();
    this.scene.launch('Overlay', {
      kind: 'day',   // end-of-shift cards carry a kind (tests look for it)
      title: `${weekdayOf(day)}, day ${day} done!`,
      body: lines.join('\n'),
      buttons: [
        { label: `Upgrades & Day ${c.day}`, value: 'shop', primary: true },
        { label: 'Menu', value: 'menu' },
      ],
      escValue: 'menu',
      onChoose: (v) => this.scene.start(v === 'shop' ? 'Shop' : 'Menu')
    });
  },

  /** A plain-words key to everything drawn over the floor. */
  showLegend() {
    if (!this.shiftActive || this.scene.isPaused()) return;
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Game',
      title: 'What the markers mean',
      bodyAlign: 'left',
      body: [
        'Each table with guests has ONE marker in the middle, showing the most urgent thing it needs (a number = how many guests):',
        '   !   yellow — ready to order: walk up and serve',
        '   $   green — wants the check',
        '   a dish, blue edge — their order is ready at the pass or on your tray: bring it',
        '   a dessert, pink edge — just finished: offer dessert before the ring runs out',
        '   · · ·   grey — the kitchen or bar is on it; nothing to do yet',
        'The ring around a marker is the table\'s patience (its least patient guest). Visiting resets it. When it\'s nearly empty the marker shakes.',
        'Small tickets on the table show what each guest ordered, with any special request.',
        'Bar guests are the bartender\'s; guests in the lobby show their wait as a blue bar.',
        'Staff wear name badges: RUNNER carries food, BUSSER clears tables and spills, MANAGER calms impatient tables.',
        'A RESERVED card holds a table for a booking (top right: BOOKINGS). Keep it clean; booked parties are seated first.',
        'With a line at the host stand, walk up to it to choose who the host seats next.',
      ].join('\n'),
      buttons: [{ label: 'Got it', value: 'ok', primary: true }],
      escValue: 'ok',
    });
  },

  /** Where the scenario's goal stands: "7 parties served (gold: 10)". */
  scenarioProgress() {
    const sc = this.scenario;
    const st = STATS[sc.goal.stat];
    const v = scenarioStat(sc, this);
    const gold = sc.tiers[sc.tiers.length - 1].at;
    return st.money ? `$${v} ${st.label} (gold: $${gold})` : `${v} ${st.label} (gold: ${gold})`;
  },

  /** Scenario card: the medal won, every tier's target, best so far. */
  showScenarioResults() {
    const sc = this.scenario;
    const value = scenarioStat(sc, this);
    const medal = medalFor(sc, value, this.angry);
    const prev = saveScenarioResult(sc.id, medal, value);
    const c = medalCounts();
    const unlocked = this.shiftAchievements({ medal, allScenarios: c.gold + c.silver + c.bronze >= SCENARIOS.length });
    const st = STATS[sc.goal.stat];
    const lines = [
      medal ? `${MEDAL_ICON[medal]}  ${medal[0].toUpperCase() + medal.slice(1)} medal!` : 'No medal this time.',
      sc.goal.stat === 'served' ? `Served ${this.served}  ·  Left unhappy ${this.angry}`
        : `${st.money ? `$${value}` : value} ${st.label}  ·  Served ${this.served}  ·  Left unhappy ${this.angry}`,
      ...sc.tiers.map(t => `${MEDAL_ICON[t.medal]}  ${tierText(sc, t)}${medalFor({ ...sc, tiers: [t] }, value, this.angry) ? '  ✓' : ''}`),
    ];
    if (prev.medal || prev.best) lines.push(`Before: ${prev.medal ? MEDAL_ICON[prev.medal] + ' ' : ''}best ${st.money ? '$' : ''}${prev.best}`);
    lines.push(...unlocked);
    if (medal === 'gold') Sfx.play('fanfare');
    this.mobileControls?.setVisible(false);
    this.scene.pause();
    this.scene.launch('Overlay', {
      kind: 'results',
      title: `${sc.icon}  ${sc.name}`,
      body: lines.join('\n'),
      buttons: [
        { label: 'Try again', value: 'again', primary: true },
        { label: 'More scenarios', value: 'list' },
        { label: 'Menu', value: 'menu' },
      ],
      escValue: 'list',
      onChoose: (v) => {
        if (v === 'again') this.scene.restart({ mode: 'scenario', scenario: sc.id });
        else if (v === 'list') this.scene.start('Scenarios');
        else this.scene.start('Menu');
      }
    });
  },

  /** Daily Challenge card: today's score, best today, and a shareable line. */
  showDailyResults(copied = false, refresh = false) {
    const key = `waiting-game.daily.${this.dailyKey}`;
    if (!copied && !refresh) {
      this._dailyCopied = false;
      this.startDailyBoard();
      this._dailyUnlocked = this.shiftAchievements();
      try {
        this._dailyBest = Number(localStorage.getItem(key)) || 0;
        if (this.score > this._dailyBest) localStorage.setItem(key, String(this.score));
      } catch { this._dailyBest = 0; }
    }
    const isBest = this.score > this._dailyBest;
    const share = `Waiting Game daily ${this.dailyKey}: $${this.score} · ${this.served} served · ${this.angry} unhappy · best combo ${this.bestCombo}` +
      (this.criticReview != null ? ` · critic ${starString(this.criticReview)}` : '') + `\n${location.origin}${location.pathname}`;
    const lines = [
      `Earned $${this.score}  ·  Served ${this.served}  ·  Left unhappy ${this.angry}`,
      isBest ? 'Your best today!' : `Your best today: $${this._dailyBest}`,
    ];
    if (this.upsells) lines.push(`Desserts and extra rounds sold: ${this.upsells}`);
    if (this.bestCombo >= 3) lines.push(`Best combo: ${this.bestCombo}`);
    if (this.eventsSeen.length) lines.push(`Today: ${this.eventsSeen.join(' · ')}`);
    if (this.criticReview != null) lines.push(`Food critic's review: ${starString(this.criticReview)}`);
    lines.push(...this.dailyBoardLines());
    lines.push(...this._dailyUnlocked);
    if (copied) lines.push('Copied! Paste it anywhere to share.');
    this.mobileControls?.setVisible(false);
    this.scene.pause();
    this.scene.launch('Overlay', {
      kind: 'results',
      title: `Daily Challenge ${this.dailyKey}`,
      body: lines.join('\n'),
      buttons: [
        { label: 'Copy my result', value: 'copy', primary: true },
        { label: 'Try again', value: 'again' },
        { label: 'Menu', value: 'menu' },
      ],
      escValue: 'menu',
      onChoose: (v) => {
        if (v === 'copy') {
          navigator.clipboard?.writeText(share).catch(() => {});
          this._dailyCopied = true;
          this.showDailyResults(true);
        } else if (v === 'again') this.scene.restart({ mode: 'daily' });
        else this.scene.start('Menu');
      }
    });
  },

  /**
   * The daily leaderboard (core/Leaderboard.js), if this copy has one: post
   * the result when the player has opted in, otherwise just read the board.
   * The card redraws when the answer comes back.
   */
  startDailyBoard() {
    this._board = null;
    if (!Leaderboard.available()) return;
    const post = Leaderboard.enabled();
    this._board = { status: 'loading', post };
    const req = post
      ? Leaderboard.submit(this.dailyKey, { score: this.score, served: this.served, angry: this.angry, combo: this.bestCombo })
      : Leaderboard.top(this.dailyKey);
    req.then((r) => { this._board = { status: 'ok', post, ...r }; })
      .catch(() => { this._board = { status: 'error', post }; })
      .finally(() => {
        const g = this.game.scene;
        const ov = g.isActive('Overlay') && g.getScene('Overlay');
        if (ov && ov.scene.settings.data?.kind === 'results' && /^Daily/.test(ov.scene.settings.data.title || '')) {
          g.stop('Overlay');
          this.showDailyResults(this._dailyCopied, true);
        }
      });
  },

  dailyBoardLines() {
    const b = this._board;
    if (!b) return [];
    if (b.status === 'loading') return [b.post ? 'Posting to the daily leaderboard…' : 'Loading the daily leaderboard…'];
    if (b.status === 'error') return ['The daily leaderboard is out of reach right now.'];
    const out = [`— Today's board: ${b.count} player${b.count === 1 ? '' : 's'}${b.rank ? `, you're #${b.rank}` : ''} —`];
    for (const r of (b.top || []).slice(0, 5)) out.push(`${r.rank}. ${r.name}  $${r.score}  ·  ${r.served} served`);
    if (!b.post) out.push('Join the board in Settings to post your score.');
    return out;
  },

  /**
   * End-of-shift card. Used to be a hint line — which hint() then wiped
   * after three seconds, leaving a frozen restaurant and no way to play
   * again short of reloading the page.
   */
  showResults() {
    const w = this.scale.width, h = this.scale.height;
    let best = 0;
    try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { /* private mode */ }
    const isBest = this.score > best;
    if (isBest) { try { localStorage.setItem(BEST_KEY, String(this.score)); } catch { /* ignore */ } }

    const pw = Math.min(360, w - 32), ph = 250;
    const cx = w / 2, cy = h / 2;
    const objs = [];
    objs.push(this.add.rectangle(0, 0, w, h, 0x0b0b10, 0.6).setOrigin(0).setDepth(3000).setInteractive());
    objs.push(this.add.rectangle(cx, cy, pw, ph, 0x2b2b39, 1).setStrokeStyle(2, 0xffe9a8).setDepth(3001));
    const txt = (y, str, size, color, bold) => objs.push(this.add.text(cx, cy + y, str, {
      fontFamily: 'system-ui', fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal', align: 'center'
    }).setOrigin(0.5).setDepth(3002));
    txt(-95, 'Shift over!', 24, '#ffe9a8', true);
    txt(-55, `Score ${this.score}`, 30, '#ffffff', true);
    txt(-20, isBest ? 'New best!' : `Best ${best}`, 14, isBest ? '#9aff9a' : '#8fb6ff', isBest);
    txt(12, `Served ${this.served}   ·   Left angry ${this.angry}`, 15, '#e6e6f0');
    if (this.upsells) txt(34, `Desserts and extra rounds sold ${this.upsells}`, 13, '#ff9ad5');
    const unlocked = this.shiftAchievements();
    if (unlocked.length) txt(-122, unlocked[0].length > 60 ? '🏆 New achievements! See the Journal.' : unlocked[0], 13, '#9aff9a', true);
    const btn = (x, label, cb) => {
      const bg = this.add.rectangle(x, cy + 75, 140, 44, 0x3a3a4d, 1).setStrokeStyle(2, 0x8fb6ff)
        .setDepth(3002).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, cy + 75, label, { fontFamily: 'system-ui', fontSize: '16px', color: '#e6e6f0', fontStyle: 'bold' })
        .setOrigin(0.5).setDepth(3003);
      bg.on('pointerover', () => bg.setFillStyle(0x4a4a5e));
      bg.on('pointerout', () => bg.setFillStyle(0x3a3a4d));
      bg.on('pointerup', cb);
      objs.push(bg, t);
    };
    btn(cx - 76, 'Play again', () => this.scene.restart());
    btn(cx + 76, 'Menu', () => this.scene.start('Menu'));
    if (!this._touchUI) txt(112, 'Enter / Space to play again · Esc for menu', 12, '#6b6b7a');
    this.uiOnly(objs);
    // Controls stay live under the card otherwise; hide them.
    this.mobileControls?.setVisible(false);
  },
};

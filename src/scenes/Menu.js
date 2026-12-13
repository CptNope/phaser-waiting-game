import { SCENARIOS, MEDAL_ICON, medalCounts } from '../data/scenarios.js';
import * as Phaser from 'https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js';
import { loadCareer, newCareer, saveCareer, rating, starString, todayKey } from '../data/career.js';
import { Settings } from '../core/Settings.js';
import { Sfx } from '../core/Sfx.js';
import { Pad } from '../core/Gamepad.js';
import { Storage } from '../core/Storage.js';
import { ensureEditor, isEditor } from './editors.js';
import { Leaderboard, cleanName } from '../core/Leaderboard.js';
import { keyBindings, keyLabel, padBindings } from '../core/Keys.js';
import { DEFAULT_FLOOR_PLAN } from '../data/defaults.js';
import { restaurantById, planFor } from '../data/restaurants.js';
import { ACHIEVEMENTS, loadAchievements } from '../data/achievements.js';
import { UIButton, FocusGroup, pixelText, artImage, onRelayout, C, BODY_FONT } from '../ui/Widgets.js';
import { drawRestaurant, walkLoop } from '../ui/Backdrop.js';
import { LANGUAGES, lang } from '../core/i18n.js';

/**
 * Title screen: the player's restaurant going about its day behind the
 * menu, the logo, and one column of big buttons (keyboard, mouse, touch
 * and controller all work: arrows / stick to move, Enter / A to pick).
 */
export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create(data) {
    const { width, height } = this.scale;
    // A re-layout after a resize skips the entrance animation, so the
    // buttons are there and tappable straight away.
    const again = !!data?.relayout;
    // A settings card to reopen after a restart (Settings → Accessibility …).
    if (data?.open) this.time.delayedCall(0, () => ({ settings: () => this.openSettings(), access: () => this.openAccessibility(), board: () => this.openLeaderboardSettings() })[data.open]?.());
    this.cameras.main.setBackgroundColor('#1b1b22');
    const career = loadCareer();
    const restaurant = restaurantById(career?.restaurant);
    this.drawBackdrop(restaurant);

    const wide = width >= 900;
    const cx = wide ? Math.round(width * 0.3) : Math.round(width / 2);
    const cw = Math.min(420, width - 36);
    // A darker band behind the menu column keeps the text readable.
    const band = this.add.graphics();
    band.fillStyle(0x14141b, wide ? 0.72 : 0.6).fillRect(cx - cw / 2 - 28, 0, cw + 56, height);
    band.fillStyle(0x14141b, 0.35).fillRect(cx - cw / 2 - 40, 0, 12, height).fillRect(cx + cw / 2 + 28, 0, 12, height);

    // ---- Logo
    const logoH = Phaser.Math.Clamp(Math.round(height * 0.2), 84, 150);
    const logoY = Math.max(16, Math.round(height * 0.04));
    const logo = this.add.container(cx, logoY + logoH / 2);
    const ref = artImage(this, 'ui/logo');
    if (ref) {
      const im = this.add.image(0, 0, ref.key);
      const k = Math.max(1, Math.floor(Math.min(cw / im.width, logoH / im.height)));
      im.setScale(Math.min(k, cw / im.width, logoH / im.height));
      logo.add(im);
    } else {
      const big = Math.min(Math.round(logoH * 0.5), Math.round(cw / 4.3));
      const top = pixelText(this, 0, -big * 0.42, 'WAITING', Math.round(big * 0.62), C.cream);
      const bottom = pixelText(this, 0, big * 0.32, 'GAME', big, C.cream);
      for (const t of [top, bottom]) t.setShadow(0, Math.round(big / 10), '#a83f5c', 0, false, true);
      // A little cloche beside GAME, drawn in the same chunky pixels.
      const g = this.add.graphics({ x: -bottom.width / 2 - big * 0.55, y: big * 0.42 });
      const u = Math.max(2, Math.round(big / 14));
      g.fillStyle(0x1b1b22, 1).fillRect(-5 * u, -1 * u, 10 * u, 2 * u).fillRect(-4 * u, -5 * u, 8 * u, 4 * u).fillRect(-1 * u, -7 * u, 2 * u, 2 * u);
      g.fillStyle(0xd2d3dc, 1).fillRect(-4 * u, -1 * u + 1, 8 * u, u).fillRect(-3 * u, -4 * u, 6 * u, 3 * u).fillRect(-u / 2, -6 * u, u, u);
      g.fillStyle(0xffffff, 0.8).fillRect(-2 * u, -4 * u, u, u);
      logo.add([g, top, bottom]);
    }
    const tagline = pixelText(this, cx, logoY + logoH + 6, 'a cozy waiting-tables sim', Phaser.Math.Clamp(Math.round(height * 0.026), 13, 17), C.blue, { bold: false });

    // ---- Buttons
    let dailyBest = 0;
    try { dailyBest = Number(localStorage.getItem(`waiting-game.daily.${todayKey()}`)) || 0; } catch { /* ignore */ }
    const got = Object.keys(loadAchievements().unlocked).length;
    const items = [];
    if (career) {
      items.push({ label: 'Continue', sub: `${restaurant.name} · Day ${career.day} · ${starString(rating(career))} · $${career.money}`, icon: 'career', primary: true,
        action: () => this.go(career.day === 1 || !career.history.length ? 'Game' : 'Shop', { mode: 'career' }) });
    } else {
      items.push({ label: 'Start Career', sub: 'Run The Corner Bistro, one day at a time', icon: 'career', primary: true,
        action: () => { saveCareer(newCareer()); this.go('Game', { mode: 'career' }); } });
    }
    items.push({ label: 'Daily Challenge', sub: dailyBest ? `Your best today: $${dailyBest}` : 'The same day for everyone', icon: 'daily', action: () => this.go('Game', { mode: 'daily' }) });
    const medals = medalCounts();
    const won = medals.gold + medals.silver + medals.bronze;
    items.push({ label: 'Scenarios', sub: won ? `${MEDAL_ICON.gold} ${medals.gold}  ${MEDAL_ICON.silver} ${medals.silver}  ${MEDAL_ICON.bronze} ${medals.bronze} of ${SCENARIOS.length}` : `${SCENARIOS.length} challenges with medals`, icon: 'scenarios', action: () => this.go('Scenarios') });
    items.push({ label: 'Free Shift', sub: 'Your guest roster, no stakes', icon: 'free', action: () => this.go('Game', { mode: 'free' }) });
    items.push({ label: 'Journal', sub: `${got}/${ACHIEVEMENTS.length} achievements · reviews`, icon: 'journal', action: () => this.go('Journal') });
    items.push({ label: 'Settings', icon: 'settings', action: () => this.openSettings() });

    const small = [
      { label: 'Floor Plan', icon: 'floorplan', action: () => this.go('FloorPlanEditor') },
      { label: 'Components', icon: 'components', action: () => this.go('ComponentEditor') },
      { label: 'Guests & Staff', icon: 'guests', action: () => this.go('GuestEditor') },
      { label: 'Menu Items', icon: 'menu', action: () => this.go('MenuEditor') },
    ];
    if (career) small.push({ label: 'New Career', action: () => this.confirmNewCareer() });

    const footerH = 30;
    const smallCols = width < 520 ? 2 : 3;
    const smallRows = Math.ceil(small.length / smallCols);
    const top = tagline.y + 22;
    const avail = height - top - footerH - 22;
    let bh = Phaser.Math.Clamp(Math.round(height * 0.082), 40, 58);
    let ph = Math.round(bh * 1.18);
    let sh = Math.round(bh * 0.72);
    const need = () => ph + (items.length - 1) * bh + items.length * 10 + 18 + smallRows * (sh + 8);
    while (need() > avail && bh > 34) { bh -= 2; ph = Math.round(bh * 1.18); sh = Math.max(30, Math.round(bh * 0.72)); }
    const all = [];
    let y = top;
    items.forEach((it, i) => {
      const h = i === 0 ? ph : bh;
      const b = new UIButton(this, { x: cx, y: y + h / 2, w: cw, h, label: it.label, sub: it.sub && h >= 44 ? it.sub : null,
        icon: it.icon, primary: it.primary, onClick: it.action });
      all.push(b);
      y += h + 10;
    });
    y += 6;
    pixelText(this, cx, y, 'WORKSHOP', 11, C.dim, { bold: true }).setAlpha(0.9);
    y += 12;
    const sw = (cw - 8 * (smallCols - 1)) / smallCols;
    small.forEach((it, i) => {
      const col = i % smallCols, row = Math.floor(i / smallCols);
      const rowCount = Math.min(smallCols, small.length - row * smallCols);
      const rowW = rowCount * sw + (rowCount - 1) * 8;
      const x = cx - rowW / 2 + sw / 2 + col * (sw + 8);
      all.push(new UIButton(this, { x, y: y + row * (sh + 8) + sh / 2, w: sw, h: sh, label: it.label, icon: it.icon, size: Math.max(12, Math.round(sh * 0.38)), onClick: it.action }));
    });

    const narrow = width < 700;
    const hint = narrow ? 'Drag left side to move · tap to serve · ≡ pause'
      : (() => { const k = keyBindings(); return `${[k.up, k.left, k.down, k.right].map(keyLabel).join('')} / arrows move · ${keyLabel(k.interact)} or Space serves · Esc pauses · controller ready`; })();
    this.hintText = this.add.text(cx, height - footerH / 2 - 2, hint, { fontFamily: BODY_FONT, fontSize: narrow ? '12px' : '13px', color: '#8f8fa8', align: 'center', wordWrap: { width: cw + 40 } }).setOrigin(0.5);

    // Spatial: the d-pad goes to the nearest button that way, so the
    // Workshop grid works left / right as well as up / down.
    this.focusGroup = new FocusGroup(this, all, { spatial: true });
    this._padHint = false;

    // ---- Entrance: logo drops in, buttons slide up one after another.
    if (!again && !Settings.motion()) {
      for (const o of [logo, tagline, ...all]) { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, duration: 300 }); }
    } else if (!again) {
      logo.setAlpha(0).y -= 24;
      this.tweens.add({ targets: logo, alpha: 1, y: logo.y + 24, duration: 520, ease: 'Back.out' });
      tagline.setAlpha(0);
      this.tweens.add({ targets: tagline, alpha: 1, duration: 400, delay: 250 });
      all.forEach((b, i) => {
        b.setAlpha(0); b.y += 14;
        this.tweens.add({ targets: b, alpha: 1, y: b.y - 14, duration: 260, delay: 200 + i * 45, ease: 'Quad.out' });
      });
    }
    if (Settings.motion()) this.tweens.add({ targets: logo, y: '+=4', duration: 2400, delay: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.input.on('pointerdown', () => Sfx.unlock());
    this.input.keyboard.on('keydown', () => Sfx.unlock());
    // Re-lay out on resize / rotation.
    onRelayout(this, () => this.scene.restart({ relayout: true }));
  }

  /** The career's restaurant (or your Bistro), drifting slowly behind the menu. */
  drawBackdrop(restaurant) {
    const { width, height } = this.scale;
    let plan = Storage.loadPlan() || DEFAULT_FLOOR_PLAN;
    if (restaurant.theme) { try { plan = planFor(restaurant) || plan; } catch { /* keep the Bistro */ } }
    const { world, actors, width: pw, height: ph } = drawRestaurant(this, plan);
    walkLoop(this, actors, [{ x: 2, y: 15 }, { x: 21, y: 15 }, { x: 21, y: 10 }, { x: 6, y: 10 }, { x: 6, y: 15 }]);
    // Show most of the room, always covering the screen, centred on the
    // dining room, and drift sideways within whatever room is left.
    const s = Math.max(width / pw, height / ph) * 1.06;
    world.setScale(s);
    const clampX = (x) => Phaser.Math.Clamp(x, width - pw * s, 0);
    const clampY = (y) => Phaser.Math.Clamp(y, height - ph * s, 0);
    world.x = clampX(width / 2 - 12.5 * 48 * s);
    world.y = clampY(height / 2 - 13 * 48 * s);
    const left = clampX(world.x - Math.max(30, width * 0.06));
    if (left !== world.x && Settings.motion()) this.tweens.add({ targets: world, x: left, duration: 24000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // Dim it so the menu reads first.
    this.add.rectangle(0, 0, width, height, 0x14141b, 0.42).setOrigin(0);
  }

  /** Arrow keys / stick / A on the controller. */
  update() {
    if (!this.scene.isPaused()) this.focusGroup?.update();
    // Once a controller shows up, the footer names its buttons.
    if (!this._padHint && Pad.count() && this.hintText?.active) {
      this._padHint = true;
      const p = padBindings(), g = (n) => Pad.glyph(n);
      this.hintText.setText(`Controller: stick moves · ${g(p.interact)} serves · ${g(p.pause)} pauses · ${g(p.zoomOut)} / ${g(p.zoomIn)} zoom · ${g('b')} back`);
    }
  }

  go(key, data) {
    Sfx.play('click');
    if (!isEditor(key)) { this.scene.start(key, data); return; }
    // Editors load on first use.
    this.hintText?.setText('Opening the editor…');
    ensureEditor(this.game, key).then(() => this.scene.start(key, data))
      .catch(() => this.hintText?.setText('Couldn\'t load the editor. Check your connection and try again.'));
  }

  confirmNewCareer() {
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Menu',
      title: 'Start a new career?',
      body: 'Your current restaurant — its day, rating, bank and upgrades — will be wiped.',
      buttons: [{ label: 'Keep my restaurant', value: 'no', primary: true }, { label: 'Start over at Day 1', value: 'yes' }],
      escValue: 'no',
      onChoose: (v) => {
        if (v !== 'yes') return;
        saveCareer(newCareer());
        this.go('Game', { mode: 'career' });
      }
    });
  }

  openSettings() {
    this.scene.pause();
    const lb = Leaderboard.available();
    this.scene.launch('Overlay', {
      resume: 'Menu',
      title: 'Settings',
      settings: true,
      toggles: [],
      buttons: [
        { label: 'Done', value: 'done', primary: true },
        { label: `🌐 Language / Idioma: ${LANGUAGES.find(l => l.id === lang())?.name}`, value: 'lang' },
        { label: 'Controls: keyboard & controller', value: 'controls' },
        { label: 'Accessibility', value: 'access' },
        ...(lb ? [{ label: `Daily leaderboard: ${Leaderboard.enabled() ? `on, as ${Leaderboard.name()}` : 'off'}`, value: 'board' }] : []),
        { label: 'Export progress (backup file)', value: 'export' },
        { label: 'Import progress', value: 'import' },
        { label: Settings.get().tutorialDone ? 'Show the tutorial again on the next shift' : 'Tutorial is on for your next shift', value: 'tutorial' },
      ],
      escValue: 'done',
      onChoose: (v) => {
        if (v === 'tutorial') Settings.set({ tutorialDone: false });
        if (v === 'lang') {
          const i = LANGUAGES.findIndex(l => l.id === lang());
          Settings.set({ lang: LANGUAGES[(i + 1) % LANGUAGES.length].id });
          document.documentElement.lang = lang();
          this.scene.restart({ relayout: true, open: 'settings' });
          return;
        }
        if (v === 'controls') { this.scene.stop('Overlay'); this.scene.start('Controls', { back: 'Menu' }); return; }
        if (v === 'access') { this.scene.restart({ relayout: true, open: 'access' }); return; }
        if (v === 'board') { this.scene.restart({ relayout: true, open: 'board' }); return; }
        if (v === 'export') {
          Storage.downloadJSON(Storage.exportProgress(), `waiting-game-progress-${new Date().toISOString().slice(0, 10)}.json`);
          this.scene.restart();
          return;
        }
        if (v === 'import') { this.importProgress(); return; }
        this.scene.restart();
      }
    });
  }

  /** Settings → Accessibility: each row a button, so keyboards and controllers can reach it. */
  openAccessibility() {
    const s = Settings.get();
    const onOff = (v) => (v ? 'On' : 'Off');
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Menu', title: 'Accessibility',
      body: 'Reduced motion skips screen shake, bursts and confetti, and stops markers and the logo from pulsing or bobbing. ' +
        'It starts on if your device asks for less motion.',
      buttons: [
        { label: 'Done', value: 'done', primary: true },
        { label: `Larger text: ${onOff(s.largeText)}`, value: 'largeText' },
        { label: `Reduced motion: ${onOff(s.reducedMotion)}`, value: 'reducedMotion' },
        { label: `Colour-blind friendly colours: ${onOff(s.colorblind)}`, value: 'colorblind' },
        { label: `Vibration / rumble: ${onOff(s.vibrate)}`, value: 'vibrate' },
      ],
      escValue: 'done',
      onChoose: (v) => {
        if (v !== 'done') { Settings.set({ [v]: !Settings.get()[v] }); Sfx.play('click'); }
        this.scene.restart({ relayout: true, open: v === 'done' ? 'settings' : 'access' });
      },
    });
  }

  /** Settings → Daily leaderboard: opt in with a name, or out. */
  openLeaderboardSettings() {
    const on = Leaderboard.enabled();
    this.scene.pause();
    this.scene.launch('Overlay', {
      resume: 'Menu', title: 'Daily leaderboard',
      body: (on ? `You're on today's board as ${Leaderboard.name()}.` : 'Post your Daily Challenge results to the shared board?') +
        '\n\nOnly the date, the name you choose and the shift\'s score, guests served, walk-outs and best combo are sent. ' +
        'Pick a name that isn\'t your real one if you like.',
      buttons: [
        { label: 'Done', value: 'done', primary: true },
        on ? { label: 'Stop posting my scores', value: 'off' } : { label: 'Join with a name', value: 'on' },
        ...(on ? [{ label: `Change my name (${Leaderboard.name()})`, value: 'name' }] : []),
      ],
      escValue: 'done',
      onChoose: (v) => {
        if (v === 'on' || v === 'name') {
          const pick = cleanName(window.prompt('Your name on the daily leaderboard (2-16 letters, numbers, spaces, _ or -):', Leaderboard.name() || ''));
          if (pick) Settings.set({ leaderName: pick, leaderOptIn: true });
        } else if (v === 'off') Settings.set({ leaderOptIn: false });
        this.scene.restart({ relayout: true, open: v === 'done' ? 'settings' : 'board' });
      },
    });
  }

  /** Pick a progress file, confirm, then replace this browser's saves with it. */
  importProgress() {
    this.scene.restart();
    Storage.pickJSON().then((file) => {
      let n;
      try { n = Storage.checkProgress(file); } catch (e) { this.flashNote(e.message); return; }
      const menu = this.scene.get('Menu');
      menu.scene.pause();
      menu.scene.launch('Overlay', {
        resume: 'Menu', title: 'Import progress?',
        body: `This replaces the career, achievements, settings and editor work in this browser with the file's ${n} saved entries` +
          (file.saved ? ` (saved ${String(file.saved).slice(0, 10)})` : '') + '. Export first if you want to keep what is here.',
        buttons: [{ label: 'Replace my progress', value: 'yes', primary: true }, { label: 'Cancel', value: 'no' }],
        escValue: 'no',
        onChoose: (v) => {
          if (v === 'yes') {
            try { Storage.importProgress(file); } catch (e) { menu.scene.restart(); menu.time.delayedCall(50, () => menu.flashNote(e.message)); return; }
            window.location.reload();
            return;
          }
          menu.scene.restart();
        }
      });
    }).catch(() => { /* picker closed */ });
  }

  /** A short message across the bottom of the title screen. */
  flashNote(msg) {
    const w = this.scale.width, h = this.scale.height;
    const t = pixelText(this, w / 2, h - 46, msg, 14, C.cream, { bold: false, wrap: w - 40 }).setDepth(50);
    this.tweens.add({ targets: t, alpha: 0, delay: 3500, duration: 600, onComplete: () => t.destroy() });
  }

}

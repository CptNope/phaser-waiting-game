// Service worker for Waiting Game PWA.
// Caches the app shell and game assets for offline play.
const CACHE = 'waiting-game-v61';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './src/main.js',
  './src/scenes/Boot.js',
  './src/scenes/Menu.js',
  './src/scenes/FloorPlanEditor.js',
  './src/scenes/ComponentEditor.js',
  './src/scenes/GuestEditor.js',
  './src/scenes/MenuEditor.js',
  './src/scenes/Game.js',
  './src/game/reservations.js',
  './src/game/takeout.js',
  './src/game/shared.js',
  './src/game/staff.js',
  './src/game/hud.js',
  './src/game/coop.js',
  './src/game/events.js',
  './src/game/cards.js',
  './src/game/phone.js',
  './src/game/buffet.js',
  './src/game/latenight.js',
  './src/game/delivery.js',
  './src/game/mixing.js',
  './src/game/ballpark.js',
  './src/game/storyguests.js',
  './src/game/campers.js',
  './src/game/oven.js',
  './src/game/pairing.js',
  './src/game/weather.js',
  './src/game/sunset.js',
  './src/data/weather.js',
  './src/data/scenarios.js',
  './src/core/i18n.js',
  './src/i18n/es.js',
  './src/data/drinks.js',
  './src/data/story.js',
  './src/data/franchise.js',
  './src/config.js',
  './src/core/Leaderboard.js',
  './src/scenes/Shop.js',
  './src/scenes/Overlay.js',
  './src/scenes/Journal.js',
  './src/scenes/Scenarios.js',
  './src/scenes/Controls.js',
  './src/scenes/editors.js',
  './src/core/Keys.js',
  './src/data/defaults.js',
  './src/data/catalog.js',
  './src/data/assetIndex.js',
  './src/data/art.js',
  './src/data/artNames.js',
  './src/data/menu.js',
  './src/data/career.js',
  './src/data/achievements.js',
  './src/data/reviews.js',
  './src/data/restaurants.js',
  './src/data/calendar.js',
  './src/data/staff.js',
  './src/data/characterGenerator.js',
  './src/core/Storage.js',
  './src/core/Palette.js',
  './src/core/MobileControls.js',
  './src/core/AppearanceCompositor.js',
  './src/core/ComponentSprites.js',
  './src/core/GuestGen.js',
  './src/core/Sfx.js',
  './src/core/Settings.js',
  './src/core/Tutorial.js',
  './src/core/Gamepad.js',
  './src/ui/Widgets.js',
  './src/ui/Backdrop.js',
  './game-assets/fonts/pixelify-sans-400.woff2',
  './game-assets/fonts/pixelify-sans-700.woff2',
  './game-assets/art/cache.json',
  './game-assets/asset-index.json',
  './game-assets/default-menu.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      // 'reload' skips the browser's HTTP cache, which can hold old copies of
      // our files for a few minutes after a deploy.
      await cache.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
      const manifest = await cache.match('./game-assets/art/cache.json');
      await cache.addAll(await manifest.json());
      await cache.add('https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.esm.min.js').catch(() => {});
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // Network-first for modules, cache fallback. Our own code and data
  // (HTML, JS, JSON) are revalidated with the server every time ('no-cache'
  // sends If-None-Match, so unchanged files cost a 304), so a fix reaches
  // players on the next load instead of after the HTTP cache expires.
  const url = new URL(req.url);
  // Other sites (the leaderboard) go straight to the network, never the cache;
  // the one exception is the Phaser library from its CDN, needed offline.
  if (url.origin !== self.location.origin && !url.hostname.endsWith('jsdelivr.net')) return;
  const code = url.origin === self.location.origin && (/\.(js|json|html)$/.test(url.pathname) || url.pathname.endsWith('/'));
  e.respondWith(
    fetch(code ? new Request(req, { cache: 'no-cache' }) : req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});

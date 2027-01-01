/* 오프라인 사용을 위한 간단한 서비스 워커 (화면은 최신 우선, 나머지 파일은 캐시 우선) */
const CACHE = 'mathdoctor-3.4.0';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css?v=3.4.0', './css/board.css?v=3.4.0', './css/place.css?v=3.4.0', './css/lab.css?v=3.4.0', './css/game.css?v=3.4.0', './css/quest.css?v=3.4.0', './css/coach.css?v=3.4.0', './css/marble.css?v=3.4.0', './css/code.css?v=3.4.0', './css/arcade.css?v=3.4.0',
  ...['standards-data', 'util', 'standards', 'problems-core', 'problems-num', 'problems-other', 'figures', 'comp', 'app', 'cloud', 'quest', 'wb', 'inknet', 'ink', 'ai', 'coach', 'boardcoach', 'inkboard', 'code', 'arcade', 'board', 'place', 'lab', 'game', 'marble', 'sheet', 'diagnose', 'about', 'main'].map((f) => `./js/${f}.js?v=3.4.0`),
  ...['boss_data', 'boss_geo', 'boss_num', 'boss_rel', 'doctor_cheer', 'doctor_point', 'doctor_think', 'doctor_wave', 'hero', 'house1', 'house2', 'house3', 'hundred', 'ic_about', 'ic_arcade', 'ic_board', 'ic_coach', 'ic_code', 'ic_diagnose', 'ic_game', 'ic_lab', 'ic_marble', 'ic_place', 'ic_quest', 'ic_sheet', 'ic_std', 'pizza_top', 'star', 'ten', 'unit'].map((f) => `./assets/3d/${f}.webp`),
  './vendor/blockly/blockly.min.js', './vendor/blockly/ko.js', './vendor/blockly/media/sprites.svg',
  './assets/icon-192.png', './assets/icon-512.png', './assets/photos/mascot.jpg',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
// 3.2.1까지는 저장해 둔 옛 화면을 먼저 보여 줬어요. 그런 기기는 새 버전으로 한 번 자동 새로고침해요.
const LEGACY = /^mathdoctor-3\.(0\.|1\.|2\.[01]$)/;
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('mathdoctor-') && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (old.some((k) => LEGACY.test(k))) {
      // 여기서 기다리면 새 화면 요청과 서로 맞물려 멈출 수 있어 기다리지 않아요.
      (await self.clients.matchAll({ type: 'window' })).forEach((c) => c.navigate(c.url).catch(() => {}));
    }
  })());
});
const save = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) return;
  // 화면(HTML)은 인터넷이 되면 항상 최신으로, 안 될 때만 저장해 둔 것으로 보여 줘요.
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((res) => save(e.request, res)).catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))));
    return;
  }
  // 나머지 파일은 주소에 버전이 붙어 있어 저장해 둔 것을 먼저 써요.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => save(e.request, res))));
});

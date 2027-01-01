/* 오프라인 사용을 위한 간단한 서비스 워커 (캐시 우선, 실패 시 네트워크) */
const CACHE = 'mathdoctor-3.2.1';
const ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css?v=3.2.1', './css/board.css?v=3.2.1', './css/place.css?v=3.2.1', './css/lab.css?v=3.2.1', './css/game.css?v=3.2.1', './css/quest.css?v=3.2.1', './css/coach.css?v=3.2.1', './css/marble.css?v=3.2.1', './css/code.css?v=3.2.1', './css/arcade.css?v=3.2.1',
  ...['standards-data', 'util', 'standards', 'problems-core', 'problems-num', 'problems-other', 'figures', 'comp', 'app', 'quest', 'wb', 'ai', 'coach', 'boardcoach', 'code', 'arcade', 'board', 'place', 'lab', 'game', 'marble', 'sheet', 'diagnose', 'about', 'main'].map((f) => `./js/${f}.js?v=3.2.1`),
  ...['boss_data', 'boss_geo', 'boss_num', 'boss_rel', 'doctor_cheer', 'doctor_point', 'doctor_think', 'doctor_wave', 'hero', 'house1', 'house2', 'house3', 'hundred', 'ic_about', 'ic_arcade', 'ic_board', 'ic_coach', 'ic_code', 'ic_diagnose', 'ic_game', 'ic_lab', 'ic_marble', 'ic_place', 'ic_quest', 'ic_sheet', 'ic_std', 'pizza_top', 'star', 'ten', 'unit'].map((f) => `./assets/3d/${f}.webp`),
  './vendor/blockly/blockly.min.js', './vendor/blockly/ko.js', './vendor/blockly/media/sprites.svg',
  './assets/icon-192.png', './assets/icon-512.png', './assets/photos/mascot.jpg',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.startsWith('/api/')) return; // AI 상태 확인은 캐시하지 않아요
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});

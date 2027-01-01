/*
 * TT (TAMTK · 탐특) — 서비스 워커 (앱 셸만 캐시)
 * ---------------------------------------------------------------------
 * · 캐시하는 것: index.html · style.css · app.js · web-bridge.js · 아이콘 · manifest (앱 셸)
 * · 절대 캐시하지 않는 것: 실시간 충전기 상태(Worker · /api/), 카카오맵 SDK/타일,
 *   GitHub API 등 다른 출처의 모든 요청. (실시간 상태는 항상 새로 받는다)
 * · 페이지(document) 요청은 네트워크 우선 → 새 배포가 바로 반영된다. 오프라인일 때만 캐시로 연다.
 * · 정적 자산은 캐시 우선 + 뒤에서 조용히 새 버전으로 갱신한다.
 */
var CACHE = 'tt-shell-v1.0.4';
var SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './web-bridge.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (er) { return; }

  // 같은 출처(GitHub Pages)의 앱 셸만 다룬다. Worker·카카오·외부 API 는 손대지 않는다.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') >= 0) return;

  // 페이지 열기: 네트워크 우선, 실패 시 캐시
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // 정적 자산: 캐시 우선 + 백그라운드 갱신
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () { return hit; });
      if (hit) {
        e.waitUntil(net.catch(function () {}));
        return hit;
      }
      return net;
    })
  );
});

/*
 * TT (TAMTK · 탐특) — 웹 브리지 (iPhone Safari PWA / 모바일 브라우저)
 * ---------------------------------------------------------------------
 * Android 앱의 Kotlin AndroidBridge 가 하던 일을 브라우저 API 로 대신한다.
 *   · 실시간 충전기 상태 조회 → Cloudflare Worker 프록시(tt-web-worker/worker.js) → evchargerkorea.com
 *       (evchargerkorea.com 은 CORS 헤더가 없어서 브라우저에서 직접 부를 수 없다)
 *   · 내 위치 → navigator.geolocation
 *   · 공유 → app.js 의 navigator.share 경로를 그대로 쓴다 (여기서는 정의하지 않음)
 *   · 클립보드 복사, 지도/전화 링크 열기 → 브라우저 API
 *   · 출발 감시 → 앱이 화면에 떠 있는 동안 30초마다 상태를 확인해 알림·소리로 알려 준다
 *                (iOS Safari PWA 는 백그라운드에서 타이머가 멈추거나 늦춰진다)
 */
(function () {
  'use strict';

  /* =====================================================================
   * ★★★ 배포 설정 — 고쳐야 할 곳은 이 한 줄뿐이다. ★★★
   *   tt-web-worker/worker.js 를 Cloudflare 에 올린 뒤 그 주소를 여기에 넣는다.
   *   끝에 / 없이.  예) 'https://tt-proxy.your-name.workers.dev'
   *   비워 두면 지도·1·2·3순위·상세 화면은 그대로 쓰고, 실시간 상태 자리에만
   *   '서버 주소가 아직 설정되지 않았어요' 안내가 보인다.
   * ===================================================================== */
  var WORKER_BASE_URL = 'https://tt-proxy.hueeya2.workers.dev';

  var ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
  var CHUNK = 6;                       // StationApi.kt 와 같은 묶음 크기
  var HOME_ID = 'EC280122';
  var GEO_HINT_KEY = 'ev.web.geo.v1';  // 위치를 한 번이라도 받았으면 '1'
  var POLL_MS = 30000;
  var FETCH_TIMEOUT_MS = 12000;

  var geoState = 'unknown';            // 'granted' | 'denied' | 'prompt' | 'unknown'
  var currentWatch = null;
  var watchTimer = null;
  var audioCtx = null;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function workerBase() { return String(WORKER_BASE_URL || '').replace(/\/+$/, ''); }
  function workerConfigured() { return /^https?:\/\/[^\s]+$/i.test(workerBase()); }

  /* ===================== 실시간 상태 조회 (Worker 프록시) ===================== */
  function fetchJsonWithTimeout(url, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        if (ctl) { try { ctl.abort(); } catch (e) {} }
        reject(new Error('timeout'));
      }, ms);
      var opts = { cache: 'no-store', headers: { 'Accept': 'application/json' } };
      if (ctl) opts.signal = ctl.signal;
      fetch(url, opts).then(function (r) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (!r.ok) { reject(new Error('HTTP ' + r.status)); return; }
        r.json().then(resolve, function () { reject(new Error('JSON 오류')); });
      }, function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error((e && e.message) || '네트워크 오류'));
      });
    });
  }

  /**
   * StationApi.fetchStations(ids: String): String 과 같은 계약.
   * 성공: '{"ok":true,"statusAt":..,"stations":[...]}' 문자열로 resolve
   * 실패: Error 로 reject.  ID 는 6개씩 나눠 요청하고 합친다.
   */
  function fetchStations(idsStr) {
    return new Promise(function (resolve, reject) {
      var seen = {};
      var clean = String(idsStr || '').split(',')
        .map(function (s) { return s.trim(); })
        .filter(function (s) {
          if (!ID_RE.test(s) || seen[s]) return false;
          seen[s] = true;
          return true;
        });
      if (!clean.length) { reject(new Error('충전소 ID가 없어요')); return; }
      if (!workerConfigured()) { reject(new Error('worker-not-configured')); return; }

      var chunks = [];
      for (var i = 0; i < clean.length; i += CHUNK) chunks.push(clean.slice(i, i + CHUNK));

      var stations = [];
      var statusAt = 0;
      var okCount = 0;
      var lastError = '네트워크 오류';
      var chain = Promise.resolve();

      chunks.forEach(function (chunk) {
        chain = chain.then(function () {
          var url = workerBase() + '/api/stations?ids=' + encodeURIComponent(chunk.join(','));
          return fetchJsonWithTimeout(url, FETCH_TIMEOUT_MS).then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.error) || 'source error');
            okCount++;
            if (Number(j.statusAt) > statusAt) statusAt = Number(j.statusAt);
            if (j.stations && j.stations.length) stations = stations.concat(j.stations);
          }).catch(function (e) {
            lastError = (e && e.message) || lastError;
          });
        });
      });

      chain.then(function () {
        if (!okCount) { reject(new Error(lastError)); return; }
        resolve(JSON.stringify({ ok: true, statusAt: statusAt, stations: stations }));
      });
    });
  }

  /* ===================== 내 위치 ===================== */
  function primeGeoPermission() {
    try {
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: 'geolocation' }).then(function (st) {
          geoState = st.state || 'unknown';
          try { st.onchange = function () { geoState = st.state || 'unknown'; }; } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function locationGranted() {
    if (geoState === 'granted') return true;
    if (geoState === 'denied') return false;
    return lsGet(GEO_HINT_KEY) === '1';
  }

  function emitLocation(j) {
    var raw = JSON.stringify(j);
    setTimeout(function () {
      try { if (typeof window.__ttOnLocation === 'function') window.__ttOnLocation(raw); } catch (e) {}
    }, 0);
  }

  /** MainActivity.getMyLocation() 과 같은 계약 — 한 번 받아 window.__ttOnLocation 으로 넘긴다. */
  function getMyLocation() {
    if (!navigator.geolocation) { emitLocation({ ok: false, err: 'none' }); return; }
    var settled = false;
    function done(j) { if (settled) return; settled = true; emitLocation(j); }
    try {
      navigator.geolocation.getCurrentPosition(function (g) {
        geoState = 'granted';
        lsSet(GEO_HINT_KEY, '1');
        done({ ok: true, lat: g.coords.latitude, lng: g.coords.longitude });
      }, function (err) {
        var code = err && err.code;
        var e = (code === 1) ? 'denied' : 'fail';
        if (e === 'denied') { geoState = 'denied'; lsDel(GEO_HINT_KEY); }
        done({ ok: false, err: e });
      }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 });
    } catch (e) {
      done({ ok: false, err: 'fail' });
    }
  }

  /* ===================== 클립보드 · 링크 ===================== */
  function legacyCopy(text) {
    var ok = false;
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, text.length); } catch (e) {}
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) { ok = false; }
    return !!ok;
  }

  /** 동기 boolean 을 돌려줘야 해서(AndroidBridge.copyText 와 같은 계약) execCommand 를 먼저 쓴다. */
  function copyText(text) {
    text = String(text == null ? '' : text);
    var ok = legacyCopy(text);
    if (!ok && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text).catch(function () {});
        ok = true;
      } catch (e) {}
    }
    return ok;
  }

  function openUrl(url) {
    var u = String(url || '').trim();
    if (!u) return;
    var scheme = (u.split(':')[0] || '').toLowerCase();
    if (!/^(https?|tel|mailto)$/.test(scheme)) return;
    if (scheme === 'tel') { try { window.location.href = u; } catch (e) {} return; }
    // 'noopener' 를 windowFeatures 로 넘기면 window.open 이 null 을 돌려줘서 새 탭이 아닌
    // 현재 창 이동으로 폴백하게 된다(iOS Safari). 새 탭으로 열고 opener 만 끊는다.
    var w = null;
    try { w = window.open(u, '_blank'); } catch (e) { w = null; }
    if (w) { try { w.opener = null; } catch (e) {} }
    else { try { window.location.href = u; } catch (e) {} }
  }

  /* ===================== 출발 감시 (앱이 열려 있는 동안) ===================== */
  var ST_TEXT = {
    '1': '통신 이상', '2': '충전 가능', '3': '충전 중', '4': '운영 중지', '5': '점검 중'
  };
  function stText(code) { return ST_TEXT[String(code)] || '상태 미확인'; }

  function unlockAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume();
    } catch (e) {}
  }

  function beep() {
    try {
      unlockAudio();
      if (!audioCtx) return;
      var t0 = audioCtx.currentTime;
      for (var i = 0; i < 2; i++) {
        var o = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.value = i === 0 ? 880 : 1175;
        var s = t0 + i * 0.28;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.22, s + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.24);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(s);
        o.stop(s + 0.26);
      }
    } catch (e) {}
  }

  var alertTimer = null;
  function showInAppAlert(title, body) {
    try {
      var el = document.getElementById('ttWebAlert');
      if (!el) {
        el = document.createElement('div');
        el.id = 'ttWebAlert';
        el.className = 'ttweb-alert';
        el.setAttribute('role', 'alert');
        el.innerHTML = '<b></b><span></span><button type="button" aria-label="알림 닫기">×</button>';
        el.querySelector('button').addEventListener('click', function () { el.classList.remove('on'); });
        document.body.appendChild(el);
      }
      el.querySelector('b').textContent = title;
      el.querySelector('span').textContent = body;
      el.classList.add('on');
      if (alertTimer) clearTimeout(alertTimer);
      alertTimer = setTimeout(function () { el.classList.remove('on'); }, 9000);
    } catch (e) {}
  }

  function webNotify(title, body) {
    // 1) OS 알림 — 홈 화면 PWA(iOS 16.4+)·안드로이드 Chrome 에서 권한을 허용했을 때
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        var n = new Notification(title, {
          body: body,
          icon: 'icons/icon-192.png',
          badge: 'icons/icon-192.png',
          tag: 'tt-trip',
          renotify: true
        });
        n.onclick = function () { try { window.focus(); n.close(); } catch (e) {} };
      }
    } catch (e) {}
    // 2) 항상: 앱 안 배너 + 알림음 (화면이 켜져 있을 때 확실히 눈에 띄게)
    beep();
    showInAppAlert(title, body);
  }

  function ensureNotificationPermission() {
    try {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'default' && typeof Notification.requestPermission === 'function') {
        var p = Notification.requestPermission();
        if (p && typeof p.then === 'function') p.catch(function () {});
      }
    } catch (e) {}
  }

  function pollWatch() {
    var w = currentWatch;
    if (!w) return;
    w.polledAt = Date.now();
    fetchStations(w.sid).then(function (raw) {
      if (currentWatch !== w) return;
      var j;
      try { j = JSON.parse(raw); } catch (e) { return; }
      var st = (j && j.stations && j.stations[0]) || null;
      if (!st || !st.ch || !st.ch.length) return;
      var code = String(st.ch[0][3]);
      if (w.lastStatus === null) { w.lastStatus = code; return; }
      if (code !== w.lastStatus) {
        var from = stText(w.lastStatus);
        var to = stText(code);
        w.lastStatus = code;
        webNotify('충전소 상태가 바뀌었어요', w.name + ' · ' + from + ' → ' + to);
      }
    }).catch(function () {});
  }

  function checkArrival() {
    var w = currentWatch;
    if (!w || w.arrived) return;
    if (Date.now() >= w.endAt) {
      w.arrived = true;
      webNotify('도착 시간이에요', w.name + ' — 아래에서 도착 결과를 남겨 주세요');
    }
  }

  /** MainActivity.startTripWatch(minutes, stationId, stationName) 과 같은 계약. */
  function startTripWatch(minutes, stationId, stationName) {
    stopTripWatch();
    var mins = Math.max(1, Math.min(180, Number(minutes) || 10));
    var sid = String(stationId || '').trim() || HOME_ID;
    var name = String(stationName || '').trim() || '계양산 공영주차장';
    currentWatch = {
      sid: sid, name: name, mins: mins,
      endAt: Date.now() + mins * 60000,
      lastStatus: null, arrived: false, polledAt: 0
    };
    unlockAudio();
    ensureNotificationPermission();
    pollWatch();
    watchTimer = setInterval(function () {
      if (!currentWatch) return;
      checkArrival();
      if (Date.now() - currentWatch.polledAt >= POLL_MS - 1000) pollWatch();
    }, 3000);
  }

  function stopTripWatch() {
    if (watchTimer) { clearInterval(watchTimer); watchTimer = null; }
    currentWatch = null;
  }

  /* ===================== Worker 미설정 안내 ===================== */
  function showConfigNotice() {
    var el = document.getElementById('cfgWarn');
    if (!el) return;
    el.textContent = '실시간 충전기 상태 서버(Cloudflare Worker) 주소가 아직 설정되지 않았어요. ' +
      'tt-web-worker/worker.js 를 배포한 뒤 web-bridge.js 의 WORKER_BASE_URL 에 주소를 넣으면 지도·1·2·3순위·상세의 실시간 상태가 켜져요. ' +
      '지금도 지도·1·2·3순위·상세 화면·요금 계산은 그대로 쓸 수 있어요.';
    el.hidden = false;
  }

  /* ===================== 공개 API (app.js 의 getBridge() 가 부른다) ===================== */
  window.TTWeb = {
    configured: workerConfigured,
    fetchStations: fetchStations,
    getMyLocation: getMyLocation,
    locationGranted: locationGranted,
    copyText: copyText,
    openUrl: openUrl,
    notifyStatus: function (title, body) { webNotify(String(title || 'TT'), String(body || '')); },
    ensureNotificationPermission: ensureNotificationPermission,
    startTripWatch: startTripWatch,
    stopTripWatch: stopTripWatch
  };

  /* ===================== 부팅: 권한 상태 확인 · 안내 · 서비스 워커 ===================== */
  function boot() {
    primeGeoPermission();
    if (!workerConfigured()) showConfigNotice();
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') return;
        if (!currentWatch) return;
        checkArrival();
        if (Date.now() - currentWatch.polledAt >= 5000) pollWatch();
      });
    } catch (e) {}
    try {
      if (document.readyState === 'complete') registerSW();
      else window.addEventListener('load', registerSW);
    } catch (e) {}
  }

  function registerSW() {
    try {
      if (!('serviceWorker' in navigator)) return;
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

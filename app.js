(function () {
  'use strict';

  /* ===================== helpers ===================== */
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function mdhm(ts) { var d = new Date(ts); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hhmm(ts); }
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function durText(min) {
    min = Math.max(0, Math.round(min));
    if (min < 1) return '방금';
    if (min < 60) return min + '분';
    if (min < 1440) { var h = Math.floor(min / 60), m = min % 60; return h + '시간' + (m ? ' ' + m + '분' : ''); }
    return Math.floor(min / 1440) + '일';
  }
  function mmss(ms) {
    ms = Math.max(0, ms);
    var t = Math.floor(ms / 1000), m = Math.floor(t / 60), s = t % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function hms(ms) {
    var t = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  /* 받침 유무에 따라 '으로' / '로' */
  function roOf(word) {
    var s = String(word || '').trim();
    if (!s) return '으로';
    var c = s.charCodeAt(s.length - 1);
    if (c < 0xAC00 || c > 0xD7A3) return '으로';
    return ((c - 0xAC00) % 28) ? '으로' : '로';
  }

  /* ===================== app constants ===================== */
  var APP_VERSION = '1.0.4';
  var RELEASES_PAGE = 'https://github.com/hueeya2/Tomtk/releases';
  var LATEST_API = 'https://api.github.com/repos/hueeya2/Tomtk/releases/latest';
  var HOME_LAT = 37.547302, HOME_LNG = 126.7265684;      // 계양산 공영주차장 (기본 지도 중심)
  var HOME_ID = 'EC280122';

  /* 타임특가 운영사(이지차저) 급속 충전소 — 2027-01-01 ezcharger.net 공식 목록 + evchargerkorea.com 실시간 API 로 교차 확인한 실제 충전소만 담았다. */
  var CATALOG = [
    { id: 'EC280122', nm: '계양산 공영주차장', addr: '인천광역시 계양구 계양산로102번길 4', lat: 37.547302, lng: 126.7265684, kw: 200, n: 1, busi: '이지차저', also: ['ST282408'] },
    { id: 'EC280103', nm: '계산체육공원 공영주차장', addr: '인천광역시 계양구 주부토로 570', lat: 37.5443986, lng: 126.7289883, kw: 200, n: 2, busi: '이지차저' },
    { id: 'EC280104', nm: '계양문화회관 부설주차장', addr: '인천광역시 계양구 계양산로35번길 11', lat: 37.5460711, lng: 126.7181464, kw: 200, n: 1, busi: '이지차저' },
    { id: 'EC280124', nm: '임학 공영주차장', addr: '인천광역시 계양구 화산로 15', lat: 37.5487844, lng: 126.7350894, kw: 200, n: 1, busi: '이지차저' },
    { id: 'EC280115', nm: '계산3 공영주차장', addr: '인천광역시 계양구 계산동 1075', lat: 37.535252, lng: 126.736326, kw: 100, n: 1, busi: '이지차저' },
    { id: 'EC280120', nm: '계산4 공영주차장', addr: '인천광역시 계양구 도두리로6번길 23', lat: 37.5319233, lng: 126.7350788, kw: 100, n: 3, busi: '이지차저' },
    { id: 'EC280107', nm: '인천광역시농업기술센터', addr: '인천광역시 계양구 살라리로2번길 33', lat: 37.5336736, lng: 126.7440998, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280123', nm: '서운산업단지 공영주차장', addr: '인천광역시 계양구 서운동 210-3', lat: 37.5357578, lng: 126.7538789, kw: 200, n: 1, busi: '이지차저' },
    { id: 'EC280113', nm: '계양역 공영주차장', addr: '인천광역시 계양구 다남로 24', lat: 37.570542619, lng: 126.73801613, kw: 100, n: 4, busi: '이지차저' },
    { id: 'EC280112', nm: '갈현체육공원', addr: '인천광역시 계양구 갈현동 68', lat: 37.5776676, lng: 126.7285631, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280180', nm: '삼산농산물도매시장 주차장 1', addr: '인천광역시 부평구 영성동로 46', lat: 37.520547, lng: 126.750143, kw: 100, n: 26, busi: '이지차저' },
    { id: 'EC280091', nm: '청천천 공영주차장', addr: '인천광역시 부평구 평천로 226', lat: 37.5165889, lng: 126.7157206, kw: 100, n: 12, busi: '이지차저' },
    { id: 'EC280089', nm: '맑은내공원 주차장', addr: '인천광역시 부평구 청천동 68-24', lat: 37.5204573, lng: 126.6917923, kw: 100, n: 6, busi: '이지차저' },
    { id: 'EC280110', nm: '인천서해소방서', addr: '인천광역시 서해구 서곶로 292', lat: 37.543365, lng: 126.677298, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280005', nm: '신트리공원', addr: '인천광역시 부평구 신트리로 21', lat: 37.505927, lng: 126.7236047, kw: 100, n: 4, busi: '이지차저' },
    { id: 'EC280158', nm: '부평아이파크오피스텔 지하 램프측', addr: '인천광역시 부평구 길주로364번길 9', lat: 37.5081423, lng: 126.7028862, kw: 50, n: 1, busi: '이지차저' },
    { id: 'EC280157', nm: '부평아이파크오피스텔 102동', addr: '인천광역시 부평구 길주로364번길 9', lat: 37.5081423, lng: 126.7028862, kw: 50, n: 1, busi: '이지차저' },
    { id: 'EC410156', nm: '오정산업단지 공영주차장', addr: '경기도 부천시 오정구 산업로7번길 64', lat: 37.531062504, lng: 126.77938641, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280109', nm: '검단소방서', addr: '인천광역시 검단구 당하동 1320-8', lat: 37.5937123, lng: 126.6831963, kw: 100, n: 4, busi: '이지차저' },
    { id: 'EC280090', nm: '부개역 공영주차장', addr: '인천광역시 부평구 부개동 206-1', lat: 37.4890728, lng: 126.7393723, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280129', nm: '대화빌딩 앞 주차장', addr: '인천광역시 서해구 석남동 518-5', lat: 37.5065864, lng: 126.6709345, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280101', nm: '신거북시장 주차장', addr: '인천광역시 서해구 석남동 548-7', lat: 37.5033816, lng: 126.6749075, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC410157', nm: '원종공영주차장', addr: '경기도 부천시 오정구 소사로 774', lat: 37.525075183, lng: 126.80521539, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC410158', nm: '비둘기공원 공영주차장', addr: '경기도 부천시 원미구 신흥로45번길 36', lat: 37.488259677, lng: 126.77502458, kw: 100, n: 2, busi: '이지차저' },
    { id: 'EC280108', nm: '검단 복지회관', addr: '인천광역시 검단구 완정로92번길 18', lat: 37.6003111, lng: 126.6653908, kw: 100, n: 6, busi: '이지차저' },
    { id: 'EC410151', nm: '안현철골공영주차장', addr: '경기도 광명시 오리로 701', lat: 37.461821481, lng: 126.87339223, kw: 100, n: 2, busi: '이지차저' }
  ];

  var TYPE_TEXT = {
    '01': 'DC차데모', '02': 'AC완속', '03': 'DC차데모+AC3상', '04': 'DC콤보', '05': 'DC차데모+DC콤보',
    '06': 'DC차데모+AC3상+DC콤보', '07': 'AC3상', '08': 'DC콤보(완속)', '09': 'NACS', '10': 'DC콤보+NACS'
  };
  var ST = {
    '1': { t: '통신 이상', c: 'bad' },
    '2': { t: '충전 가능', c: 'ok' },
    '3': { t: '충전 중', c: 'warn' },
    '4': { t: '운영 중지', c: 'bad' },
    '5': { t: '점검 중', c: 'bad' },
    '9': { t: '상태 미확인', c: 'mute' }
  };
  function stInfo(code) { return ST[String(code)] || ST['9']; }
  function kstMs(s) {
    s = String(s || '');
    if (s.length < 12) return null;
    var y = parseInt(s.slice(0, 4), 10), mo = parseInt(s.slice(4, 6), 10) - 1, d = parseInt(s.slice(6, 8), 10);
    var h = parseInt(s.slice(8, 10), 10), mi = parseInt(s.slice(10, 12), 10), se = parseInt(s.slice(12, 14) || '0', 10) || 0;
    var t = Date.UTC(y, mo, d, h - 9, mi, se);
    return isNaN(t) ? null : t;
  }

  /* ===================== state ===================== */
  var FAV_KEY = 'ev.fav.v1';       // ['EC280122', null, null]
  var TT_KEY = 'ev.tt.v1';         // { 'EC280124': true }  → 지도에서 타임특가 표시 끔
  var CAT_KEY = 'ev.cat.v1';       // 사용자가 ID 로 추가한 충전소
  var MAP_KEY = 'ev.map.v1';       // 마지막 지도 중심·줌
  var GRP_KEY = 'ev.groups.v2';    // 마지막 실시간 상태 캐시
  var DIST_KEY = 'ev.distMode.v1'; // 거리 기준 탭: 'me' 내 위치 | 'home' 우리집
  var HOME_PT_KEY = 'ev.home.v1';  // 우리집 좌표 {lat,lng,at}
  var ME_PT_KEY = 'ev.me.v1';      // 마지막 GPS 위치 {lat,lng,at}

  var favs = [null, null, null];
  var ttOff = {};
  var custom = [];
  var GROUPS = {};                 // stationId -> normalized group (live)
  var LAST_STATUS_AT = 0;
  var FETCHED_AT = 0;
  var IS_STALE = false;
  var IS_ERR = false;
  var BUSY = false;
  var DETAIL_ID = null;            // 지금 상세 화면에 열린 충전소 id
  var DETAIL_IDS = [];             // 상세 화면이 조회하는 id 목록 (계양산: [EC280122, ST282408])
  var CUR_KW = 200;                // 상세 화면 충전기 출력
  var CHANGE = null;               // {at, from, to} 출발 감시 중 상태 변화
  var MAP = { z: 13, lat: HOME_LAT, lng: HOME_LNG, me: null };
  var distMode = 'me';             // 거리 기준: 'me' 내 위치 | 'home' 우리집
  var homePt = null;               // 우리집 좌표 {lat,lng,at} (ev.home.v1)
  var GPS = { state: 'idle', purpose: null, err: '', at: 0 };   // state: idle | pending | ok | err

  function allStations() { return CATALOG.concat(custom); }
  function stationById(id) {
    if (!id) return null;
    var i;
    for (i = 0; i < CATALOG.length; i++) if (CATALOG[i].id === id) return CATALOG[i];
    for (i = 0; i < custom.length; i++) if (custom[i].id === id) return custom[i];
    return null;
  }
  function idsOfStation(st) {
    if (!st) return [];
    return st.also && st.also.length ? [st.id].concat(st.also) : [st.id];
  }
  function distM(lat1, lng1, lat2, lng2) {
    var R = 6371000, p1 = lat1 * Math.PI / 180, p2 = lat2 * Math.PI / 180;
    var dp = p2 - p1, dl = (lng2 - lng1) * Math.PI / 180;
    var x = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function distText(m) {
    if (m == null || !isFinite(m)) return '';
    if (m < 1000) return Math.round(m) + 'm';
    return (m / 1000).toFixed(m < 10000 ? 1 : 0) + 'km';
  }
  function fromHome(st) { return distM(st.lat, st.lng, HOME_LAT, HOME_LNG); }
  /* 거리 기준(내 위치 | 우리집) — 기준 좌표가 없으면 null. 계양산 0m 로 대신하지 않는다. */
  function basisPt() { return (distMode === 'home') ? homePt : MAP.me; }
  function basisDist(st) {
    var b = basisPt();
    if (!b || typeof st.lat !== 'number' || typeof st.lng !== 'number') return null;
    return distM(st.lat, st.lng, b.lat, b.lng);
  }
  function sortDist(st) { var d = basisDist(st); return d == null ? fromHome(st) : d; }
  function mapStations() {
    var out = [], src = allStations();
    for (var i = 0; i < src.length; i++) if (!ttOff[src[i].id]) out.push(src[i]);
    return out;
  }

  /* ===================== persistence ===================== */
  function saveFavs() { lsSet(FAV_KEY, JSON.stringify(favs)); }
  function saveTT() { lsSet(TT_KEY, JSON.stringify(ttOff)); }
  function saveCustom() { lsSet(CAT_KEY, JSON.stringify(custom)); }
  function saveMap() { lsSet(MAP_KEY, JSON.stringify({ z: MAP.z, lat: MAP.lat, lng: MAP.lng })); }

  function loadState() {
    var raw = lsGet(FAV_KEY);
    if (raw === null) {
      favs = [HOME_ID, null, null];     // 1순위: 계양산 공영주차장
      saveFavs();
    } else {
      try {
        var f = JSON.parse(raw);
        if (f && f.length) {
          for (var i = 0; i < 3; i++) favs[i] = (f[i] && typeof f[i] === 'string') ? f[i] : null;
        }
      } catch (e) { favs = [HOME_ID, null, null]; }
    }
    try {
      var t = JSON.parse(lsGet(TT_KEY) || '{}');
      ttOff = (t && typeof t === 'object') ? t : {};
    } catch (e) { ttOff = {}; }
    try {
      var c = JSON.parse(lsGet(CAT_KEY) || '[]');
      if (c && c.length) {
        for (var k = 0; k < c.length; k++) {
          var s = c[k];
          if (s && s.id && typeof s.lat === 'number' && typeof s.lng === 'number') custom.push(s);
        }
      }
    } catch (e) { custom = []; }
    // 저장된 즐겨찾기 중 목록에 없는 id 정리
    for (var q = 0; q < 3; q++) if (favs[q] && !stationById(favs[q])) favs[q] = null;
    // 지도 기억값
    try {
      var m = JSON.parse(lsGet(MAP_KEY) || 'null');
      if (m && m.z >= 6 && m.z <= 17 && typeof m.lat === 'number' && typeof m.lng === 'number') {
        MAP.z = Math.round(m.z); MAP.lat = m.lat; MAP.lng = m.lng;
      }
    } catch (e) {}
    // 거리 기준(내 위치 | 우리집) + 저장 좌표 불러오기
    distMode = (lsGet(DIST_KEY) === 'home') ? 'home' : 'me';
    homePt = null;
    try {
      var h = JSON.parse(lsGet(HOME_PT_KEY) || 'null');
      if (h && typeof h.lat === 'number' && typeof h.lng === 'number' && isFinite(h.lat) && isFinite(h.lng)) {
        homePt = { lat: h.lat, lng: h.lng, at: h.at || 0 };
      }
    } catch (e) { homePt = null; }
    try {
      var p = JSON.parse(lsGet(ME_PT_KEY) || 'null');
      if (p && typeof p.lat === 'number' && typeof p.lng === 'number' && isFinite(p.lat) && isFinite(p.lng)) {
        MAP.me = { lat: p.lat, lng: p.lng };
        GPS.at = p.at || 0;
      }
    } catch (e) {}
  }
  function loadCache() {
    try {
      var c = JSON.parse(lsGet(GRP_KEY) || 'null');
      if (c && c.groups) {
        GROUPS = c.groups;
        LAST_STATUS_AT = c.statusAt || 0;
        FETCHED_AT = c.at || 0;
        IS_STALE = 'boot';
      }
    } catch (e) {}
  }
  function saveCache() {
    try { lsSet(GRP_KEY, JSON.stringify({ at: FETCHED_AT, statusAt: LAST_STATUS_AT, groups: GROUPS })); } catch (e) {}
  }

  /* ===================== live data (web bridge: web-bridge.js → Cloudflare Worker) ===================== */
  function getBridge() {
    try { return window.TTWeb || null; } catch (e) { return null; }
  }
  function requestStationsRaw(idsStr) {
    return new Promise(function (resolve, reject) {
      var wb = getBridge();
      if (!wb || typeof wb.fetchStations !== 'function') { reject(new Error('no bridge')); return; }
      wb.fetchStations(idsStr).then(resolve, reject);
    });
  }

  /* evchargerkorea.com 원본 JSON → 앱이 쓰는 그룹 목록 */
  function normalizeSource(j) {
    var arr = (j && j.stations) || [];
    var groups = [];
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if (!s || !s.id) continue;
      var chargers = [];
      var chs = s.ch || [];
      for (var c = 0; c < chs.length; c++) {
        var ch = chs[c];
        if (!ch || ch.length < 8) continue;
        var st = String(ch[3]);
        chargers.push({
          no: String(ch[0]),
          type: TYPE_TEXT[String(ch[1])] || String(ch[1]),
          kw: ch[2],
          status: st,
          statusText: stInfo(st).t,
          startedAt: kstMs(ch[4]),
          endedAt: kstMs(ch[5]),
          updatedAt: ch[7] ? Number(ch[7]) : null
        });
      }
      var du = s.du || {};
      var kwMax = 0;
      for (var q = 0; q < chargers.length; q++) {
        var kwv = parseInt(chargers[q].kw, 10);
        if (!isNaN(kwv) && kwv > kwMax) kwMax = kwv;
      }
      groups.push({
        stationId: String(s.id), busi: s.busi || '', name: s.nm || '', addr: s.addr || '',
        lat: (typeof s.lat === 'number') ? s.lat : null, lng: (typeof s.lng === 'number') ? s.lng : null,
        tel: s.tel || '', kw: kwMax, count: chargers.length,
        freeParking: s.free === 'Y', use: s.use || '', floor: s.floor || '',
        avgFastMin: du.f || null, avgFastSource: du.fg ? '전국 평균' : '이 충전소 기록', chargers: chargers
      });
    }
    if (!groups.length) throw new Error('no station in source response');
    LAST_STATUS_AT = Number(j.statusAt) || LAST_STATUS_AT;
    return groups;
  }

  /* ===================== which ids to fetch ===================== */
  function refreshIds() {
    var ids = [], seen = {}, i;
    function add(id) { if (id && !seen[id]) { seen[id] = true; ids.push(id); } }
    var ms = mapStations();
    for (i = 0; i < ms.length; i++) add(ms[i].id);
    for (i = 0; i < 3; i++) {
      if (!favs[i]) continue;
      var st = stationById(favs[i]);
      if (!st) continue;
      var e = idsOfStation(st);
      for (var k = 0; k < e.length; k++) add(e[k]);
    }
    if (DETAIL_ID && stationById(DETAIL_ID)) {
      var de = idsOfStation(stationById(DETAIL_ID));
      for (i = 0; i < de.length; i++) add(de[i]);
    }
    return ids;
  }

  function refreshNow() {
    if (BUSY) return Promise.resolve();
    var ids = refreshIds();
    if (!ids.length) { renderAll(); return Promise.resolve(); }
    BUSY = true;
    var b1 = $('homeRefresh'), b2 = $('refreshBtn');
    if (b1) { b1.classList.add('spin'); b1.disabled = true; }
    if (b2) { b2.classList.add('spin'); b2.disabled = true; }
    return requestStationsRaw(ids.join(','))
      .then(function (raw) {
        var j = (typeof raw === 'string') ? JSON.parse(raw) : raw;
        if (!j || !j.ok) throw new Error((j && j.error) || 'source error');
        applyGroups(normalizeSource(j));
      })
      .catch(function () {
        IS_STALE = true;
        if (!Object.keys(GROUPS).length) IS_ERR = true;
        renderAll();
      })
      .then(function () {
        BUSY = false;
        if (b1) { b1.classList.remove('spin'); b1.disabled = false; }
        if (b2) { b2.classList.remove('spin'); b2.disabled = false; }
      });
  }

  function applyGroups(list) {
    for (var i = 0; i < list.length; i++) GROUPS[list[i].stationId] = list[i];
    FETCHED_AT = Date.now();
    IS_STALE = false;
    IS_ERR = false;
    // 출발 감시 중 상태 변화 감지 (상세 화면의 충전소 기준)
    var p = detailGroups()[0];
    if (p && p.chargers && p.chargers.length) {
      var nowSt = String(p.chargers[0].status);
      var t = getTrip();
      if (t && CHANGE === null && prevPrimary !== null && prevPrimary !== nowSt) {
        CHANGE = { at: Date.now(), from: prevPrimary, to: nowSt };
      }
      prevPrimary = nowSt;
    }
    saveCache();
    renderAll();
  }
  var prevPrimary = null;

  /* ===================== map (Kakao Maps JS SDK v2 + CustomOverlay 핀) ===================== */
  var KAKAO_JS_KEY = '33823d0216012e86deeed01b56ea5e51';
  var KAKAO_SDK_URL = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KAKAO_JS_KEY + '&autoload=false';
  var KMAP = { map: null, ok: false, state: 'idle', lastTry: 0, meOv: null };
  var kov = {};                       // stationId -> { ov, el, sig }
  var mapEl = null, kmapEl = null;

  /* OSM 슬리피 줌(z 6~17) ↔ 카카오 지도 레벨(1 확대 ~ 14 축소). 카카오 3레벨 ≈ 1px = 1m. */
  function kakaoLevelFromZ(z) { return clamp(20 - z, 1, 14); }
  function zFromKakaoLevel(l) { return clamp(20 - l, 6, 17); }

  function pinColor(id, now) {
    if (!inTTWindow(now || new Date())) return 'red';       // 특가 대기 중
    var g = GROUPS[id];
    if (!g || !g.chargers || !g.chargers.length) return 'unknown';
    for (var i = 0; i < g.chargers.length; i++) if (String(g.chargers[i].status) === '2') return 'sky';
    return 'amber';
  }
  var PIN_TEXT = { sky: '빈 자리 있음', amber: '충전 중·혼잡', red: '타임특가 대기', unknown: '상태 확인 중' };
  function favRank(id) { var i = favs.indexOf(id); return i >= 0 ? (i + 1) : 0; }

  function setMapFallback(on) {
    var fb = $('mapFallback'), ctl = $('mapCtl'), lg = $('mapLegend');
    if (fb) fb.hidden = !on;
    if (ctl) ctl.hidden = !!on;
    if (lg) lg.hidden = !!on;
    if (mapEl) mapEl.classList.toggle('kmap-wait', !!on);
  }

  function mapNote(msg) {
    var el = $('mapNote');
    if (!el) return;
    if (msg) { el.textContent = msg; el.hidden = false; } else { el.hidden = true; el.textContent = ''; }
  }

  function updateZoomBtns() {
    var zi = $('zoomIn'), zo = $('zoomOut');
    var lvl = (KMAP.ok && KMAP.map) ? KMAP.map.getLevel() : kakaoLevelFromZ(MAP.z);
    if (zi) zi.disabled = !KMAP.ok || lvl <= 3;
    if (zo) zo.disabled = !KMAP.ok || lvl >= 14;
  }

  /* 카카오 SDK 스크립트 로드 → v3 로드(kakao.maps.load) → 지도 생성. 실패하면 조용한 안내로 폴백. */
  function initKakaoMap() {
    if (KMAP.ok || KMAP.state === 'loading') return;
    KMAP.state = 'loading';
    KMAP.lastTry = Date.now();
    var settled = false;
    function fail() {
      if (settled || KMAP.ok) return;
      settled = true;
      KMAP.state = 'error';
      setMapFallback(true);
    }
    function boot() {
      if (settled || KMAP.ok) return;
      var k = window.kakao;
      if (!(k && k.maps && typeof k.maps.load === 'function')) { fail(); return; }
      try {
        k.maps.load(function () {
          if (settled || KMAP.ok) return;
          try {
            createKakaoMap();
            settled = true;
            KMAP.state = 'ok';
            setMapFallback(false);
          } catch (e) { fail(); }
        });
      } catch (e) { fail(); }
    }
    setTimeout(fail, 12000);
    var k0 = window.kakao;
    if (k0 && k0.maps && typeof k0.maps.load === 'function') { boot(); return; }
    var s = document.createElement('script');
    s.src = KAKAO_SDK_URL;
    s.async = true;
    s.onload = function () { boot(); };
    s.onerror = function () { fail(); };
    document.head.appendChild(s);
  }

  function kakaoRetryIfNeeded() {
    if (KMAP.ok || KMAP.state === 'loading') return;
    if (Date.now() - KMAP.lastTry < 15000) return;
    KMAP.state = 'idle';
    initKakaoMap();
  }

  function createKakaoMap() {
    if (!kmapEl) kmapEl = $('kakaoMap');
    if (!kmapEl) throw new Error('no kakao map container');
    var k = window.kakao;
    if (!(k && k.maps && typeof k.maps.Map === 'function')) throw new Error('no kakao maps');
    var map = new k.maps.Map(kmapEl, {
      center: new k.maps.LatLng(MAP.lat, MAP.lng),
      level: kakaoLevelFromZ(MAP.z)
    });
    try { map.setMinLevel(3); map.setMaxLevel(14); } catch (e) {}
    KMAP.map = map;
    KMAP.ok = true;
    try {
      k.maps.event.addListener(map, 'idle', function () {
        try {
          var c = map.getCenter();
          MAP.lat = c.getLat(); MAP.lng = c.getLng();
          MAP.z = zFromKakaoLevel(map.getLevel());
          saveMap(); updateZoomBtns();
        } catch (e) {}
      });
      k.maps.event.addListener(map, 'zoom_changed', updateZoomBtns);
    } catch (e) {}
    updateZoomBtns();
    renderMap();
  }

  function kmapRelayout() {
    if (KMAP.ok && KMAP.map) { try { KMAP.map.relayout(); } catch (e) {} }
  }

  function zoomBy(d) {
    if (!KMAP.ok || !KMAP.map) return;
    var cur = KMAP.map.getLevel();
    var next = clamp(cur - d, 3, 14);          // d=+1 → 확대(레벨 감소)
    if (next === cur) return;
    KMAP.map.setLevel(next);
    updateZoomBtns();
  }

  function placeMeOverlay() {
    if (!KMAP.ok || !KMAP.map || !window.kakao) return;
    if (KMAP.meOv) { try { KMAP.meOv.setMap(null); } catch (e) {} KMAP.meOv = null; }
    if (!MAP.me) return;
    var el = document.createElement('span');
    el.className = 'ov-me';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i></i>';
    KMAP.meOv = new window.kakao.maps.CustomOverlay({
      map: KMAP.map,
      position: new window.kakao.maps.LatLng(MAP.me.lat, MAP.me.lng),
      content: el,
      xAnchor: 0.5, yAnchor: 0.5,
      zIndex: 30,
      clickable: false
    });
  }

  function makePinEl(st, col, rank) {
    var el = document.createElement('button');
    el.type = 'button';
    el.className = 'pin ' + col + (rank ? ' fav' : '');
    el.setAttribute('data-pin', st.id);
    el.setAttribute('aria-label', st.nm + ' · ' + PIN_TEXT[col]);
    el.innerHTML = '<span class="pin-b">TT</span>' + (rank ? '<span class="pin-r r' + rank + '">' + rank + '</span>' : '');
    el.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      openStation(st.id);
    });
    return el;
  }

  function renderPins() {
    if (!KMAP.ok || !KMAP.map || !window.kakao) return;
    var list = mapStations(), now = new Date(), want = {}, i;
    var k = window.kakao;
    for (i = 0; i < list.length; i++) {
      var st = list[i];
      if (typeof st.lat !== 'number' || typeof st.lng !== 'number') continue;
      var col = pinColor(st.id, now), rank = favRank(st.id), sig = col + '|' + rank;
      want[st.id] = sig;
      var cur = kov[st.id];
      if (cur && cur.sig === sig) continue;
      if (cur) { try { cur.ov.setMap(null); } catch (e) {} }
      var el = makePinEl(st, col, rank);
      var ov = new k.maps.CustomOverlay({
        map: KMAP.map,
        position: new k.maps.LatLng(st.lat, st.lng),
        content: el,
        xAnchor: 0.5, yAnchor: 0.5,
        clickable: true,
        zIndex: rank ? (14 - rank) : 2
      });
      kov[st.id] = { ov: ov, el: el, sig: sig };
    }
    for (var id in kov) {
      if (!want[id]) { try { kov[id].ov.setMap(null); } catch (e) {} delete kov[id]; }
    }
    updateZoomBtns();
  }

  function renderMap() {
    if (!KMAP.ok) return;
    renderPins();
    placeMeOverlay();
  }

  /* purpose: 'map' ◎ 버튼(지도 이동) | 'dist' 거리 기준(조용히) | 'home' 우리집 GPS 저장 */
  var gpsTimer = null;
  function locateMe() {
    mapNote('내 위치 확인 중…');
    requestLocation('map');
  }
  function requestLocation(purpose) {
    purpose = purpose || 'dist';
    GPS.purpose = purpose;
    GPS.state = 'pending';
    GPS.err = '';
    if (gpsTimer) clearTimeout(gpsTimer);
    gpsTimer = setTimeout(function () {
      gpsTimer = null;
      if (GPS.state !== 'pending') return;
      var wasMap = GPS.purpose === 'map';
      GPS.state = 'err'; GPS.err = 'timeout'; GPS.purpose = null;
      if (wasMap) mapNote('위치를 받지 못했어요. 잠시 뒤 다시 눌러 주세요');
      renderFavs(); renderHomeSheet();
    }, 20000);
    renderFavs(); renderHomeSheet();
    var ab = getBridge();
    if (ab && typeof ab.getMyLocation === 'function') {
      try { ab.getMyLocation(); return; } catch (e) {}
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (g) {
        onLocation({ ok: true, lat: g.coords.latitude, lng: g.coords.longitude }, purpose);
      }, function (err) {
        onLocation({ ok: false, err: (err && err.code === 1) ? 'denied' : 'fail' }, purpose);
      }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    } else {
      onLocation({ ok: false, err: 'none' }, purpose);
    }
  }
  window.__ttOnLocation = function (raw) {
    var j = null;
    try { j = (typeof raw === 'string') ? JSON.parse(raw) : raw; } catch (e) { j = null; }
    var purpose = GPS.purpose || 'map';
    onLocation(j, purpose);
  };
  function onLocation(j, purpose) {
    purpose = purpose || GPS.purpose || 'map';
    if (gpsTimer) { clearTimeout(gpsTimer); gpsTimer = null; }
    if (!j || !j.ok) {
      GPS.state = 'err';
      GPS.err = (j && j.err) || 'fail';
      GPS.purpose = null;
      if (purpose === 'map') {
        mapNote(GPS.err === 'denied' ? '위치 권한을 허용해 주세요 (브라우저·기기 설정)' : '위치를 받지 못했어요. 잠시 뒤 다시 눌러 주세요');
      } else if (purpose === 'home') {
        homeMsg(GPS.err === 'denied' ? '위치 권한을 허용해 주세요 (브라우저·기기 설정)' : 'GPS 위치를 받지 못했어요. 잠시 뒤 다시 시도해 주세요');
      }
      renderFavs(); renderHomeSheet();
      return;
    }
    if (typeof j.lat !== 'number' || typeof j.lng !== 'number') return;
    MAP.me = { lat: j.lat, lng: j.lng };
    GPS.state = 'ok'; GPS.err = ''; GPS.purpose = null; GPS.at = Date.now();
    lsSet(ME_PT_KEY, JSON.stringify({ lat: j.lat, lng: j.lng, at: GPS.at }));

    if (purpose === 'home') {
      saveHomePt(j.lat, j.lng);
      saveDistMode('home');
      homeMsg('현재 GPS를 우리집으로 저장했어요 (' + j.lat.toFixed(5) + ', ' + j.lng.toFixed(5) + ')');
      if (KMAP.ok && KMAP.map) placeMeOverlay();
      renderHomeSheet(); renderAll();
      return;
    }
    if (purpose === 'map') {
      MAP.lat = j.lat; MAP.lng = j.lng;
      if (MAP.z < 14) MAP.z = 14;
      saveMap();
      if (!KMAP.ok || !KMAP.map) { mapNote('내 위치를 받았어요 — 카카오맵이 열리면 그 위치로 이동할게요'); renderFavs(); return; }
      try {
        placeMeOverlay();
        if (KMAP.map.getLevel() > 6) KMAP.map.setLevel(6);
        KMAP.map.panTo(new window.kakao.maps.LatLng(j.lat, j.lng));
        updateZoomBtns();
      } catch (e) {}
      mapNote('');
      renderFavs();
      return;
    }
    // purpose === 'dist' — 지도는 건드리지 않고 거리만 조용히 갱신
    if (KMAP.ok && KMAP.map) placeMeOverlay();
    renderFavs();
  }

  function bindMap() {
    mapEl = $('map'); kmapEl = $('kakaoMap');
    if (!mapEl) return;
    var zi = $('zoomIn'), zo = $('zoomOut'), lb = $('locBtn');
    if (zi) zi.addEventListener('click', function () { zoomBy(1); });
    if (zo) zo.addEventListener('click', function () { zoomBy(-1); });
    if (lb) lb.addEventListener('click', locateMe);
    var tmr = null;
    window.addEventListener('resize', function () {
      if (tmr) clearTimeout(tmr);
      tmr = setTimeout(kmapRelayout, 180);
    });
    window.addEventListener('online', kakaoRetryIfNeeded);
    setMapFallback(false);
    updateZoomBtns();
    initKakaoMap();
  }

  /* ===================== 타임특가 시간 (전역 창) ===================== */
  var CFG_KEYS = { normal: 'ev.rate.normal', event: 'ev.rate.event', start: 'ev.win.start', end: 'ev.win.end' };
  var CFG_DEFAULT = { normal: 348, event: 250, start: '22:00', end: '07:00' };
  function toMin(t) { var p = String(t || '').split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || '0', 10); }
  function readCfg() {
    var n = parseInt(lsGet(CFG_KEYS.normal), 10);
    var e = parseInt(lsGet(CFG_KEYS.event), 10);
    var s = lsGet(CFG_KEYS.start), en = lsGet(CFG_KEYS.end);
    if (!(n > 0 && n <= 5000)) n = CFG_DEFAULT.normal;
    if (!(e > 0 && e <= 5000)) e = CFG_DEFAULT.event;
    if (!/^\d{2}:\d{2}$/.test(s || '')) s = CFG_DEFAULT.start;
    if (!/^\d{2}:\d{2}$/.test(en || '')) en = CFG_DEFAULT.end;
    return { normal: n, event: e, start: s, end: en };
  }
  function inEvent(d, start, end) {
    var now = d.getHours() * 60 + d.getMinutes();
    var s = toMin(start), e = toMin(end);
    if (s === e) return false;
    if (s < e) return now >= s && now < e;
    return now >= s || now < e;
  }
  function inTTWindow(d) { var c = readCfg(); return inEvent(d, c.start, c.end); }
  function msToStart(d, start) {
    var s = toMin(start);
    var next = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(s / 60), s % 60, 0, 0);
    if (next.getTime() <= d.getTime()) next = new Date(next.getTime() + 86400000);
    return next.getTime() - d.getTime();
  }
  function ttState(now) {
    var cfg = readCfg();
    if (inEvent(now, cfg.start, cfg.end)) {
      var e = toMin(cfg.end);
      var endDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(e / 60), e % 60, 0, 0);
      if (endDt.getTime() <= now.getTime()) endDt = new Date(endDt.getTime() + 86400000);
      return { on: true, ms: endDt.getTime() - now.getTime(), endExample: lsGet(CFG_KEYS.end) === null };
    }
    return { on: false, ms: msToStart(now, cfg.start), endExample: false };
  }

  /* ===================== 홈: 카운트다운 pill ===================== */
  function renderPill() {
    var el = $('ttPill'), tx = $('ttPillTx');
    if (!el || !tx) return;
    var st = ttState(new Date());
    if (st.on) {
      el.className = 'ttpill on';
      tx.textContent = '탐특 중 · ' + hms(st.ms) + ' 남음' + (st.endExample ? ' (종료 예시값)' : '');
    } else {
      el.className = 'ttpill';
      tx.textContent = '탐특까지 ' + hms(st.ms);
    }
  }

  /* ===================== 홈: 자동 추천 배너 ===================== */
  function availOf(id) {
    var g = GROUPS[id];
    if (!g || !g.chargers || !g.chargers.length) return null;
    var free = 0, tot = g.chargers.length, first = g.chargers[0];
    for (var i = 0; i < tot; i++) if (String(g.chargers[i].status) === '2') free++;
    return { free: free, total: tot, ok: free > 0, first: first, group: g };
  }
  function primaryBusyWord(a) {
    if (!a || !a.first) return '사용 중';
    var s = String(a.first.status);
    if (s === '3') return '충전 중';
    if (s === '5') return '점검 중';
    if (s === '4') return '운영 중지';
    if (s === '1') return '통신 이상';
    return '사용 중';
  }

  function renderRec() {
    var box = $('recCard'), ic = $('recIc'), ti = $('recTitle'), su = $('recSub'), ar = $('recArrow');
    if (!box) return;
    var cls = 'rec neutral', icon = 'TT', title = '', sub = '', act = '', arrow = '›';
    var f1 = favs[0] ? stationById(favs[0]) : null;

    if (!f1) {
      title = '1순위 충전소를 골라 주세요';
      sub = '자주 가는 곳을 1순위로 두면 상태를 먼저 알려 드려요.';
      act = 'pick:0';
    } else {
      var a1 = availOf(f1.id);
      if (!a1) {
        title = f1.nm + ' 상태 확인 중…';
        sub = IS_ERR ? '실시간 상태를 불러오지 못했어요. 새로고침을 눌러 주세요.' : '실시간 상태를 불러오는 중이에요.';
        act = 'open:' + f1.id;
      } else if (a1.ok) {
        cls = 'rec ok'; icon = 'OK';
        title = '1순위 비어 있어요 · 출발 OK!';
        sub = f1.nm + ' · ' + a1.free + '/' + a1.total + ' 충전 가능';
        act = 'open:' + f1.id;
      } else {
        var word = primaryBusyWord(a1);
        var rec = null, recRank = 0;
        for (var i = 1; i < 3; i++) {
          if (!favs[i]) continue;
          var ai = availOf(favs[i]);
          if (ai && ai.ok) { rec = stationById(favs[i]); recRank = i + 1; break; }
        }
        if (rec) {
          cls = 'rec go'; icon = String(recRank); arrow = '→';
          title = '1순위 ' + word + '! 지금 비어 있는 ' + recRank + '순위 ' + rec.nm + roOf(rec.nm) + ' 갈까요?';
          var ar2 = availOf(rec.id);
          sub = rec.nm + ' · ' + (ar2 ? ar2.free + '/' + ar2.total + ' 충전 가능' : '빈 자리 있음') + ' — 눌러서 상세 보기';
          act = 'open:' + rec.id;
        } else if (!favs[1]) {
          cls = 'rec nudge'; icon = '!';
          title = '1순위 ' + word + '!';
          sub = '2순위 즐겨찾기를 등록해 두면 자동 안내해요.';
          act = 'pick:1';
        } else if (!favs[2]) {
          cls = 'rec nudge'; icon = '!';
          title = '1·2순위 모두 ' + word + '!';
          sub = '3순위를 등록해 두면 빈 자리를 자동으로 안내해요.';
          act = 'pick:2';
        } else {
          title = '1·2·3순위 모두 지금은 비어 있지 않아요';
          sub = '잠시 뒤 새로고침하면 바뀔 수 있어요. 1순위: ' + word;
          act = 'open:' + f1.id;
        }
      }
    }
    box.className = cls;
    box.setAttribute('data-act', act);
    ic.textContent = icon;
    if (cls === 'rec ok') ti.innerHTML = esc(title).replace('출발 OK!', '<span class="nw">출발 OK!</span>');
    else ti.textContent = title;
    su.textContent = sub;
    ar.textContent = arrow;
  }

  /* ===================== 홈: 즐겨찾기 1·2·3순위 카드 ===================== */
  function groupTag(g) {
    var free = 0, charging = 0, bad = false, badText = '';
    for (var i = 0; i < g.chargers.length; i++) {
      var s = String(g.chargers[i].status);
      if (s === '2') free++;
      else if (s === '3') charging++;
      else { bad = true; badText = stInfo(s).t; }
    }
    if (free > 0) return { c: 'ok', t: '충전 가능 ' + free + '/' + g.chargers.length };
    if (charging > 0) return { c: 'warn', t: '충전 중 ' + charging + '/' + g.chargers.length };
    if (bad) return { c: 'bad', t: badText };
    return { c: 'mute', t: '상태 미확인' };
  }

  function renderFavs() {
    renderDistBar();
    var box = $('favList');
    if (!box) return;
    var html = '';
    for (var i = 0; i < 3; i++) {
      var st = favs[i] ? stationById(favs[i]) : null;
      if (!st) {
        html += '<button type="button" class="favempty" data-pick="' + i + '">' +
          '<span class="favplus" aria-hidden="true">＋</span><span>' + (i + 1) + '순위 충전소 선택</span></button>';
        continue;
      }
      var ids = idsOfStation(st);
      var lines = '';
      for (var k = 0; k < ids.length; k++) {
        var g = GROUPS[ids[k]];
        if (!g || !g.chargers || !g.chargers.length) {
          lines += '<div class="fline"><span class="tag mute">확인 중</span><span class="fline-tx">' +
            esc(ids[k] === st.id ? (st.busi + ' ' + st.kw + 'kW ' + (st.n || 1) + '기') : ids[k]) + '</span></div>';
          continue;
        }
        var tg = groupTag(g);
        var gname = (g.busi || '') + ' ' + g.kw + 'kW ' + g.chargers.length + '기';
        lines += '<div class="fline"><span class="tag ' + tg.c + '">' + esc(tg.t) + '</span><span class="fline-tx">' + esc(gname) + '</span></div>';
      }
      var dd = basisDist(st);
      var fdist = (dd == null) ? '' : '<span class="fdist">· ' + esc(distText(dd)) + '</span>';
      html += '<div class="favcard" role="button" tabindex="0" data-open="' + esc(st.id) + '">' +
        '<div class="frank r' + (i + 1) + '" aria-hidden="true">' + (i + 1) + '</div>' +
        '<div class="fmain">' +
        '<div class="fh"><h3>' + esc(st.nm) + '</h3>' +
        '<button class="fedit" type="button" data-pick="' + i + '">변경</button></div>' +
        '<p class="fmeta"><span class="faddr">' + esc(st.addr) + '</span>' + fdist + '</p>' +
        lines +
        '</div></div>';
    }
    box.innerHTML = html;
  }

  /* ===================== 홈: 거리 기준 탭 (내 위치 | 우리집) ===================== */
  function saveDistMode(m) {
    distMode = (m === 'home') ? 'home' : 'me';
    lsSet(DIST_KEY, distMode);
  }
  function saveHomePt(lat, lng) {
    if (typeof lat !== 'number' || typeof lng !== 'number' || !isFinite(lat) || !isFinite(lng)) return;
    homePt = { lat: lat, lng: lng, at: Date.now() };
    lsSet(HOME_PT_KEY, JSON.stringify(homePt));
  }
  /* 앱을 열 때 '내 위치' 기준이면 조용히 GPS를 확인한다. 권한이 없으면 팝업 없이 안내만. */
  function autoLocate() {
    if (GPS.state === 'pending') return;
    var ab = getBridge();
    if (ab && typeof ab.locationGranted === 'function') {
      var granted = false;
      try { granted = !!ab.locationGranted(); } catch (e) { granted = false; }
      if (!granted) {
        // 권한이 없으면 팝업을 띄우지 않는다. (마지막 GPS 가 있으면 그 기준 거리는 그대로 보여 준다)
        GPS.state = 'err'; GPS.err = 'denied'; GPS.purpose = null; renderFavs();
        return;
      }
    }
    requestLocation('dist');
  }
  function renderDistBar() {
    var seg = $('distSeg');
    if (seg) {
      Array.prototype.forEach.call(seg.querySelectorAll('button[data-dm]'), function (b) {
        var on = b.getAttribute('data-dm') === distMode;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    var act = $('distAct');
    if (!act) return;
    if (distMode === 'home') {
      act.disabled = false;
      act.className = 'distact' + (homePt ? '' : ' need');
      act.textContent = homePt ? '우리집 변경' : '우리집 설정';
      act.setAttribute('aria-label', homePt ? '우리집 위치 변경' : '우리집 위치 저장');
    } else if (GPS.state === 'pending') {
      act.disabled = true;
      act.className = 'distact';
      act.textContent = '위치 확인 중…';
      act.setAttribute('aria-label', '내 위치 확인 중');
    } else if (GPS.err === 'denied') {
      act.disabled = false;
      act.className = 'distact need';
      act.textContent = '위치 권한 필요';
      act.setAttribute('aria-label', '내 위치 권한 허용 후 다시 확인');
    } else if (GPS.err) {
      act.disabled = false;
      act.className = 'distact need';
      act.textContent = '위치 다시 확인';
      act.setAttribute('aria-label', '내 위치 다시 확인');
    } else if (!MAP.me) {
      act.disabled = false;
      act.className = 'distact';
      act.textContent = '위치 확인';
      act.setAttribute('aria-label', '내 위치 확인');
    } else {
      act.disabled = false;
      act.className = 'distact';
      act.textContent = '위치 갱신';
      act.setAttribute('aria-label', '내 위치 새로 확인');
    }
  }
  function setDistMode(m) {
    saveDistMode(m);
    renderAll();
    if (distMode === 'me') {
      requestLocation('dist');
    } else if (!homePt) {
      openHomeSheet();
    }
    if (openSheetId === 'sheetPick') renderPickList();
  }
  function onDistAct() {
    if (distMode === 'home') { openHomeSheet(); return; }
    if (GPS.state === 'pending') return;
    requestLocation('dist');
  }
  var homeMsgTimer = null;
  function homeMsg(t) {
    var el = $('homeMsg');
    if (!el) return;
    el.textContent = t || '';
    if (homeMsgTimer) clearTimeout(homeMsgTimer);
    if (t) homeMsgTimer = setTimeout(function () { var m = $('homeMsg'); if (m) m.textContent = ''; }, 5000);
  }
  function fillHomeStationSelect() {
    var sel = $('homeStation');
    if (!sel) return;
    var src = allStations().slice().sort(function (a, b) { return fromHome(a) - fromHome(b); });
    var html = '<option value="">충전소 고르기…</option>';
    for (var i = 0; i < src.length; i++) html += '<option value="' + esc(src[i].id) + '">' + esc(src[i].nm) + '</option>';
    sel.innerHTML = html;
    sel.value = '';
  }
  function renderHomeSheet() {
    var cur = $('homeCur');
    if (!cur) return;
    if (homePt) {
      cur.innerHTML = '<span class="pc-label">지금 우리집</span><b>' + homePt.lat.toFixed(5) + ', ' + homePt.lng.toFixed(5) + '</b>' +
        '<small>' + (homePt.at ? mdhm(homePt.at) + ' 저장' : '저장됨') + '</small>' +
        '<div class="pickcur-acts"><button type="button" class="warn" data-hmclear="1">우리집 위치 지우기</button></div>';
    } else {
      cur.innerHTML = '<span class="pc-label">우리집 위치가 아직 없어요</span><b>아래 방법 중 하나로 한 번만 정해 주세요</b>';
    }
    var gs = $('homeGpsSub');
    if (gs) {
      gs.textContent = (GPS.state === 'pending' && GPS.purpose === 'home')
        ? 'GPS 확인 중…'
        : (MAP.me ? '최근 GPS ' + MAP.me.lat.toFixed(4) + ', ' + MAP.me.lng.toFixed(4) + ' · 누르면 새로 확인해 저장'
                  : '누르면 현재 GPS를 한 번 확인해서 저장해요');
    }
    var cs = $('homeCenterSub');
    if (cs) cs.textContent = '지금 지도 중심 ' + MAP.lat.toFixed(5) + ', ' + MAP.lng.toFixed(5);
  }
  function openHomeSheet() {
    fillHomeStationSelect();
    homeMsg('');
    renderHomeSheet();
    showSheet('sheetHome');
  }

  /* ===================== 홈: 전체 렌더 ===================== */
  function renderAll() {
    renderPill();
    renderPins();
    renderRec();
    renderFavs();
    if (DETAIL_ID && !$('detailView').hidden) renderDetail();
  }

  /* ===================== 시트(공용) ===================== */
  var openSheetId = null;
  function showSheet(id) {
    closeSheet();
    openSheetId = id;
    $('sheetShade').hidden = false;
    $(id).hidden = false;
  }
  function closeSheet() {
    if (openSheetId) { $(openSheetId).hidden = true; }
    openSheetId = null;
    $('sheetShade').hidden = true;
  }

  /* ===================== 충전소 고르기 시트 ===================== */
  var pickSlot = 1;
  function firstEmptySlot() { for (var i = 0; i < 3; i++) if (!favs[i]) return i; return 2; }

  function openPicker(slot) {
    pickSlot = clamp(slot, 0, 2);
    $('pickTitle').textContent = (pickSlot + 1) + '순위 충전소 고르기';
    $('pickSearch').value = '';
    $('pickHint').innerHTML = '타임특가 운영사(이지차저) 급속 충전소만 모았어요. 줄 오른쪽 <b>특가</b> 스위치로 지도 표시를 켜고 끌 수 있어요.';
    renderPickCur();
    renderPickList();
    showSheet('sheetPick');
  }

  function renderPickCur() {
    var el = $('pickCur');
    var cur = favs[pickSlot] ? stationById(favs[pickSlot]) : null;
    if (!cur) { el.innerHTML = '<div class="pc-label">지금 ' + (pickSlot + 1) + '순위는 비어 있어요 — 아래에서 충전소를 골라 주세요.</div>'; return; }
    var acts = '';
    if (pickSlot > 0) acts += '<button type="button" data-move="-1">▲ 위로 (' + pickSlot + '순위로)</button>';
    if (pickSlot < 2) acts += '<button type="button" data-move="1">▼ 아래로 (' + (pickSlot + 2) + '순위로)</button>';
    acts += '<button type="button" class="warn" data-clear="1">이 자리 비우기</button>';
    el.innerHTML = '<div class="pc-label">지금 ' + (pickSlot + 1) + '순위</div><b>' + esc(cur.nm) + '</b>' +
      '<div class="pickcur-acts">' + acts + '</div>';
  }

  function pickerMatches(q) {
    q = String(q || '').trim().toLowerCase();
    var src = allStations().slice().sort(function (a, b) { return sortDist(a) - sortDist(b); });
    if (!q) return src;
    var out = [];
    for (var i = 0; i < src.length; i++) {
      var s = src[i];
      if (String(s.nm).toLowerCase().indexOf(q) >= 0 || String(s.addr).toLowerCase().indexOf(q) >= 0 ||
        String(s.id).toLowerCase().indexOf(q) >= 0) out.push(s);
    }
    return out;
  }

  function idCandidate(q) {
    q = String(q || '').trim().toUpperCase();
    if (/^\d{6}$/.test(q)) return 'EC' + q;
    if (/^EC\d{6}$/.test(q)) return q;
    if (/^[A-Z]{1,4}\d{5,8}$/.test(q)) return q;
    return null;
  }

  function renderPickList() {
    var box = $('pickList');
    if (!box) return;
    var q = $('pickSearch').value || '';
    var list = pickerMatches(q);
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var st = list[i];
      var g = GROUPS[st.id];
      var stat = '';
      if (g && g.chargers && g.chargers.length) {
        var tg = groupTag(g);
        stat = '<span class="pstat"><span class="tag ' + tg.c + '">' + esc(tg.t) + '</span></span>';
      } else {
        stat = '<span class="pstat"><span class="tag mute">확인 중</span></span>';
      }
      var isOn = !ttOff[st.id];
      var pdd = basisDist(st);
      html += '<div class="prow' + (favs[pickSlot] === st.id ? ' current' : '') + '">' +
        '<button class="pmain" type="button" data-set="' + esc(st.id) + '">' +
        '<b>' + esc(st.nm) + '<span class="pkw">' + esc(String(st.kw)) + 'kW</span></b>' +
        '<small>' + esc(st.addr) + (pdd == null ? '' : ' · ' + esc(distText(pdd))) + '</small>' +
        stat +
        '</button>' +
        '<button class="ttsw' + (isOn ? ' on' : '') + '" type="button" data-tt="' + esc(st.id) + '" aria-pressed="' + (isOn ? 'true' : 'false') + '" aria-label="' + esc(st.nm + ' 타임특가 지도 표시') + '">' +
        '<i aria-hidden="true"></i><span>' + (isOn ? '특가 ON' : '특가 OFF') + '</span></button>' +
        '</div>';
    }
    var cand = idCandidate(q);
    if (cand && !stationById(cand)) {
      html += '<button class="pickadd" type="button" data-addid="' + esc(cand) + '">' +
        '‘' + esc(cand) + '’ ID로 추가<small>환경부 실시간 데이터에서 찾아 이름·좌표를 확인한 뒤 추가해요</small></button>';
    }
    if (!html) html = '<p class="picknone">검색 결과가 없어요. 이름 일부(예: <b>임학</b>)나 충전소 ID(예: <b>EC280124</b>)로 찾아보세요.</p>';
    box.innerHTML = html;
  }

  function addStationById(id) {
    var hint = $('pickHint');
    hint.textContent = id + ' 확인 중… (환경부 데이터 조회)';
    requestStationsRaw(id).then(function (raw) {
      var j = (typeof raw === 'string') ? JSON.parse(raw) : raw;
      if (!j || !j.ok) throw new Error((j && j.error) || 'not found');
      var arr = j.stations || [];
      var s = null;
      for (var i = 0; i < arr.length; i++) if (String(arr[i].id).toUpperCase() === id) { s = arr[i]; break; }
      if (!s && arr.length === 1) s = arr[0];
      if (!s) throw new Error('not found');
      var chs = s.ch || [];
      var kw = 0, n = 0;
      for (var c = 0; c < chs.length; c++) {
        n++;
        var v = parseInt(chs[c][2], 10);
        if (!isNaN(v) && v > kw) kw = v;
      }
      var st = {
        id: String(s.id), nm: String(s.nm || s.id).replace(/\s*\(급\)\s*$/, ''), addr: s.addr || '',
        lat: Number(s.lat), lng: Number(s.lng), kw: kw || 50, n: n || 1, busi: s.busi || '운영사'
      };
      if (!isFinite(st.lat) || !isFinite(st.lng)) throw new Error('no coords');
      if (!stationById(st.id)) { custom.push(st); saveCustom(); }
      GROUPS[st.id] = null;
      delete GROUPS[st.id];
      hint.innerHTML = '<b>' + esc(st.nm) + '</b> 추가됨 · ' + esc(st.addr);
      // 새로 받은 응답으로 상태도 바로 채워 둔다
      try { applyGroups(normalizeSource(j)); } catch (e2) {}
      renderPickCur();
      renderPickList();
    }).catch(function () {
      hint.innerHTML = '‘' + esc(id) + '’ 을(를) 찾지 못했어요. ID를 다시 확인해 주세요. (예: EC280124)';
    });
  }

  function setFav(slot, id) {
    for (var i = 0; i < 3; i++) if (favs[i] === id) favs[i] = null;
    favs[slot] = id;
    saveFavs();
    closeSheet();
    renderAll();
    refreshNow();
  }
  function clearFav(slot) {
    favs[slot] = null; saveFavs();
    renderPickCur(); renderPickList();
    renderAll();
  }
  function moveFav(slot, dir) {
    var to = slot + dir;
    if (to < 0 || to > 2) return;
    var cur = favs[slot];
    if (!cur) { pickSlot = to; }
    else {
      // 빈 자리는 건너뛰며 한 칸 이동
      favs[slot] = favs[to]; favs[to] = cur;
      pickSlot = to;
    }
    saveFavs();
    $('pickTitle').textContent = (pickSlot + 1) + '순위 충전소 고르기';
    renderPickCur(); renderPickList();
    renderAll();
  }

  /* ===================== 타임특가 시간 설정 시트 ===================== */
  function openTTSheet() {
    var cfg = readCfg();
    $('ttStart').value = cfg.start;
    $('ttEnd').value = cfg.end;
    var f1 = favs[0] ? stationById(favs[0]) : null;
    $('ttWho').innerHTML = (f1 ? '<b>' + esc(f1.nm) + '</b> · ' : '') +
      '지금 설정: <b>' + esc(cfg.start) + ' ~ ' + esc(cfg.end) + '</b>' +
      (lsGet(CFG_KEYS.end) === null ? ' (종료 시각은 예시값)' : '');
    showSheet('sheetTT');
  }
  function saveTTSettings() {
    var s = $('ttStart').value, e = $('ttEnd').value;
    if (!/^\d{2}:\d{2}$/.test(s || '') || !/^\d{2}:\d{2}$/.test(e || '')) return;
    if (s === e) { $('ttWho').textContent = '시작과 종료 시각이 같으면 타임특가 시간이 없어요. 다르게 정해 주세요.'; return; }
    lsSet(CFG_KEYS.start, s);
    lsSet(CFG_KEYS.end, e);
    ssDel('ev.ratePick');
    syncCfgInputs();
    closeSheet();
    renderDeal(); renderCalc(); renderPill(); renderPins();
  }

  /* ===================== 새 버전 확인 ===================== */
  function cmpVer(a, b) {
    function p(v) { return String(v || '').replace(/^v/i, '').split(/[.\-+]/).map(function (x) { return parseInt(x, 10) || 0; }); }
    var x = p(a), y = p(b);
    for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); }
    return 0;
  }
  function openReleases() {
    var ab = getBridge();
    if (ab && typeof ab.openUrl === 'function') { try { ab.openUrl(RELEASES_PAGE); return; } catch (e) {} }
    try { window.open(RELEASES_PAGE, '_blank'); } catch (e) {}
  }
  function checkUpdate() {
    var msg = $('updMsg');
    msg.hidden = false;
    msg.textContent = '새 버전 확인 중… (지금 v' + APP_VERSION + ')';
    var done = false;
    setTimeout(function () { if (!done) { done = true; } }, 6000);
    fetch(LATEST_API, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        done = true;
        var tag = String((j && j.tag_name) || '');
        if (tag && cmpVer(tag, APP_VERSION) > 0) {
          msg.textContent = '새 버전 ' + tag + ' 있어요! 릴리스 페이지를 열게요…';
        } else {
          msg.textContent = '최신 버전 v' + APP_VERSION + ' 을 쓰고 있어요';
        }
        if (tag && cmpVer(tag, APP_VERSION) > 0) openReleases();
      })
      .catch(function () {
        done = true;
        msg.textContent = '지금 v' + APP_VERSION + ' · 확인이 안 돼서 릴리스 페이지를 열지 않았어요';
      });
  }

  /* ===================== 상세 화면 · 충전기 상태 ===================== */
  function detailGroups() {
    var out = [];
    for (var i = 0; i < DETAIL_IDS.length; i++) { var g = GROUPS[DETAIL_IDS[i]]; if (g) out.push(g); }
    return out;
  }
  function unitSub(g, c, now) {
    var st = String(c.status);
    if (st === '3') {
      var s = c.startedAt;
      var txt = '충전 중';
      if (s) {
        var el = Math.max(0, Math.round((now - s) / 60000));
        txt = (el < 1 ? '방금 ' : durText(el) + '째 ') + '충전 중';
        var avg = g.avgFastMin ? Number(g.avgFastMin) : 0;
        if (avg) {
          var left = avg - el;
          txt += left > 3 ? ' · 약 ' + durText(left) + ' 남음 (보통 ' + durText(avg) + ' 기준 짐작)' : ' · 곧 끝날 수 있어요';
        }
      }
      return txt;
    }
    if (st === '2') {
      if (c.endedAt) {
        var e = Math.round((now - c.endedAt) / 60000);
        if (e >= 0 && e < 60 * 24 * 14) return durText(e) + ' 전 마지막 충전 끝남';
      }
      return '지금 꽂으면 바로 충전';
    }
    if (st === '1') return '충전기 통신 이상 — 실제 상태와 다를 수 있어요';
    if (st === '4' || st === '5') {
      if (c.updatedAt) {
        var d = Math.floor((now - c.updatedAt) / 86400000);
        if (d >= 1) return d + '일째 ' + stInfo(st).t;
      }
      return '지금은 이용할 수 없어요';
    }
    return '운영사 상태를 확인할 수 없어요';
  }

  function renderHero() {
    var big = $('heroBig'), line = $('heroLine'), skEl = $('heroSk'), meta = $('heroMeta');
    var dg = detailGroups();
    var primary = dg[0];
    if (!primary) {
      if (IS_ERR) {
        big.textContent = '확인 실패';
        line.textContent = '실시간 상태를 불러오지 못했어요. 새로고침을 눌러 주세요.';
        skEl.textContent = '';
        meta.textContent = '연결 오류';
      } else {
        big.textContent = '확인 중';
        line.textContent = '실시간 상태를 불러오는 중…';
        skEl.textContent = '';
        meta.textContent = '환경부 데이터 · 약 2~5분 지연 가능';
      }
      return;
    }
    var now = Date.now();
    if (primary.chargers && primary.chargers.length) {
      var c = primary.chargers[0];
      var st = stInfo(c.status);
      big.textContent = st.t;
      line.textContent = c.no + '번 ' + c.type + ' ' + c.kw + 'kW · ' + unitSub(primary, c, now);
    } else {
      big.textContent = '상태 없음';
      line.textContent = '충전기 정보를 받지 못했어요.';
    }
    var extra = '';
    for (var i = 1; i < dg.length; i++) {
      var g = dg[i];
      var av = 0, n = g.chargers.length;
      for (var k = 0; k < n; k++) if (String(g.chargers[k].status) === '2') av++;
      extra += (extra ? ' · ' : '') + g.busi + ' ' + g.kw + 'kW ' + n + '기 · ' + av + '/' + n + ' 충전 가능';
    }
    skEl.textContent = extra;

    var baseTs = LAST_STATUS_AT || FETCHED_AT;
    var when = baseTs ? hhmm(baseTs) : '';
    if (IS_STALE === 'boot') meta.textContent = (when ? when + ' 기준 · ' : '') + '저장된 값 불러옴 · 최신 상태 확인 중…';
    else if (IS_STALE) meta.textContent = (when ? when + ' 기준 · ' : '') + '새로고침 실패 — 마지막 저장값';
    else meta.textContent = (when ? when + ' 기준 · ' : '') + '환경부 데이터 · 약 2~5분 지연 가능';
  }

  function renderGroups() {
    var box = $('groups');
    var tag = $('statusTag');
    var dg = detailGroups();
    if (!dg.length) {
      box.innerHTML = '<p class="empty">' + (IS_ERR ? '실시간 상태를 불러오지 못했어요. 새로고침을 눌러 보세요.' : '충전기 상태를 불러오는 중…') + '</p>';
      tag.textContent = '';
      return;
    }
    var now = Date.now();
    var html = '';
    var avail = 0, total = 0;
    dg.forEach(function (g) {
      var name = g.busi + ' ' + g.kw + 'kW 급속 ' + g.chargers.length + '기';
      html += '<div class="group"><div class="group-h"><h3>' + esc(name) + '</h3><span class="kw">' + esc(g.use || '') + '</span></div>';
      g.chargers.forEach(function (c) {
        var st = stInfo(c.status);
        total++; if (String(c.status) === '2') avail++;
        html += '<div class="unit"><div class="unit-top"><span class="unit-no">' + esc(c.no) + '번</span>' +
          '<span class="unit-spec">' + esc(c.type) + ' · ' + esc(c.kw) + 'kW</span>' +
          '<span class="tag ' + st.c + '">' + esc(st.t) + '</span></div>' +
          '<p class="unit-sub">' + esc(unitSub(g, c, now)) + '</p></div>';
      });
      html += '</div>';
    });
    box.innerHTML = html || '<p class="empty">충전기 정보가 비어 있어요.</p>';
    tag.textContent = total ? (avail + '/' + total + ' 충전 가능') : '';
    var h2 = $('statusH2');
    if (h2) h2.textContent = '충전기 ' + (total || '') + '기 상태';
  }

  /* ===================== 상세 화면 · 출발 감시 ===================== */
  var TRIP_KEY = 'ev.trip';
  var MIN_KEY = 'ev.travelMin';
  function getTrip() {
    try {
      var r = JSON.parse(lsGet(TRIP_KEY) || 'null');
      if (r && r.start && r.mins) { if (!r.sid) r.sid = HOME_ID; return r; }
    } catch (e) {}
    return null;
  }
  function setTrip(t) {
    if (t) lsSet(TRIP_KEY, JSON.stringify(t)); else lsDel(TRIP_KEY);
  }
  function detailTrip() {
    var t = getTrip();
    if (!t) return null;
    return (t.sid === (DETAIL_ID || HOME_ID)) ? t : null;
  }
  function getTravelMin() {
    var v = parseInt(lsGet(MIN_KEY), 10);
    if (!(v > 0)) v = 10;
    if ([5, 10, 15, 20].indexOf(v) < 0) v = 10;
    return v;
  }
  function paintTravelChips() {
    var v = getTravelMin();
    Array.prototype.forEach.call($('travelChips').querySelectorAll('button'), function (b) {
      b.classList.toggle('on', Number(b.getAttribute('data-min')) === v);
    });
  }
  function renderTripLive() {
    var el = $('tripLive');
    var t = detailTrip();
    if (!t) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    var dg = detailGroups();
    var p = dg[0];
    var st = (p && p.chargers && p.chargers.length) ? String(p.chargers[0].status) : null;
    var who = p ? (p.busi + ' ' + p.kw + 'kW') : '충전기';
    var txt;
    if (st === '2') txt = '지금 ' + who + '는 비어 있어요';
    else if (st === '3') txt = '지금 ' + who + '는 충전 중이에요 — 헛걸음 위험!';
    else txt = '지금 ' + who + ': ' + stInfo(st).t;
    if (CHANGE && CHANGE.at > t.start) txt += ' (방금 ' + hhmm(CHANGE.at) + '에 바뀜)';
    el.textContent = txt;
    el.className = 'trip-live' + (st === '2' ? ' ok' : (st === '3' ? ' warn' : (st && st !== '2' ? ' bad' : '')));
  }
  function tickTrip() {
    var t = detailTrip();
    if (!t) return;
    var total = t.mins * 60000;
    var el = Math.max(0, Date.now() - t.start);
    if (el < total) {
      $('tripLabel').textContent = '도착까지 남은 시간';
      $('tripBig').textContent = mmss(total - el);
      $('tripElapsed').textContent = '출발 후 ' + mmss(el) + ' · 남은 시간 ' + Math.ceil((total - el) / 60000) + '분';
      $('tripBar').style.width = (el / total * 100).toFixed(1) + '%';
    } else {
      var over = el - total;
      $('tripLabel').textContent = '도착 시간이에요';
      $('tripBig').textContent = '도착!';
      $('tripElapsed').textContent = '도착 후 ' + mmss(over) + ' 경과 · 아래에서 결과를 남겨 주세요';
      $('tripBar').style.width = '100%';
    }
  }
  function renderTrip() {
    var t = detailTrip();
    $('tripIdle').hidden = !!t;
    $('tripActive').hidden = !t;
    if (t) tickTrip();
    renderTripLive();
  }
  function notifyWatchStart(mins, sid, name) {
    var ab = getBridge();
    if (!ab) return;
    try {
      if (typeof ab.startTripWatch === 'function') ab.startTripWatch(Number(mins) || 10, String(sid || HOME_ID), String(name || ''));
      else if (typeof ab.ensureNotificationPermission === 'function') ab.ensureNotificationPermission();
    } catch (e) {}
  }
  function notifyWatchStop() {
    var ab = getBridge();
    if (!ab) return;
    try { if (typeof ab.stopTripWatch === 'function') ab.stopTripWatch(); } catch (e) {}
  }
  function startTrip() {
    var mins = getTravelMin();
    var sid = DETAIL_ID || HOME_ID;
    var st = stationById(sid);
    var nm = st ? st.nm : ((detailGroups()[0] && detailGroups()[0].name) || '충전소');
    setTrip({ start: Date.now(), mins: mins, sid: sid });
    CHANGE = null;
    renderTrip();
    refreshNow();
    notifyWatchStart(mins, sid, nm);
  }
  function cancelTrip() {
    setTrip(null);
    CHANGE = null;
    renderTrip();
    notifyWatchStop();
  }

  /* ===================== 상세 화면 · 도착 결과 로그 ===================== */
  var LOG_PREFIX = 'ev.log.';
  var RESULT = {
    ok: { label: '충전 성공', cls: 'ok' },
    fail: { label: '헛걸음 (선점됨)', cls: 'bad' },
    bad: { label: '점검·고장', cls: 'warn' }
  };
  function readLogs() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf(LOG_PREFIX) !== 0) continue;
        try {
          var v = JSON.parse(localStorage.getItem(k));
          if (v && v.t && v.r && RESULT[v.r]) { v.key = k; if (!v.s) v.s = HOME_ID; out.push(v); }
        } catch (e) {}
      }
    } catch (e) {}
    out.sort(function (a, b) { return b.t - a.t; });
    return out;
  }
  function logsFor(id) {
    return readLogs().filter(function (l) { return l.s === id; });
  }
  function logResult(r) {
    var trip = detailTrip();
    var rec = { t: Date.now(), r: r };
    if (trip) rec.m = trip.mins;
    var sidNow = DETAIL_ID || HOME_ID;
    if (sidNow !== HOME_ID) rec.s = sidNow;
    var key = LOG_PREFIX + rec.t + '.' + Math.random().toString(36).slice(2, 7);
    lsSet(key, JSON.stringify(rec));
    if (trip) { setTrip(null); CHANGE = null; notifyWatchStop(); }
    renderTrip();
    renderChart();
    var toast = $('resultToast');
    toast.textContent = '저장했어요 · ' + hhmm(rec.t) + ' ' + RESULT[r].label + (rec.m ? ' (출발 ' + rec.m + '분)' : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.textContent = ''; }, 5000);
  }
  var toastTimer = null;
  function deleteLog(key) {
    lsDel(key);
    renderChart();
  }

  /* ===================== 상세 화면 · 시간대별 차트 ===================== */
  var dayState = 'wd';
  function isWeekendDay(d) { var g = d.getDay(); return g === 0 || g === 6; }
  function bucketsFor(logs, dayType) {
    var bk = [];
    for (var i = 0; i < 24; i++) bk.push({ ok: 0, fail: 0, bad: 0, total: 0 });
    logs.forEach(function (l) {
      var d = new Date(l.t);
      var we = isWeekendDay(d);
      if ((dayType === 'we') !== we) return;
      var b = bk[d.getHours()];
      b.total++;
      if (l.r === 'ok') b.ok++; else if (l.r === 'fail') b.fail++; else b.bad++;
    });
    return bk;
  }
  function failOf(b) { return b.fail + b.bad; }
  function rateOf(b) { return b.total ? Math.round(failOf(b) / b.total * 100) : 0; }

  function renderChart() {
    var logs = logsFor(DETAIL_ID || HOME_ID);
    var bk = bucketsFor(logs, dayState);
    var totalAll = 0, okAll = 0, failAll = 0, badAll = 0;
    bk.forEach(function (b) { totalAll += b.total; okAll += b.ok; failAll += b.fail; badAll += b.bad; });
    var sumEl = $('chartSummary');
    if (!totalAll) {
      sumEl.innerHTML = (dayState === 'we' ? '주말 ' : '평일 ') + '기록이 아직 없어요. 도착 결과를 남기면 여기에 쌓여요.';
    } else {
      var rate = Math.round((failAll + badAll) / totalAll * 100);
      sumEl.innerHTML = '<b>' + totalAll + '회</b> 방문 · 헛걸음률 <b>' + rate + '%</b> — 성공 ' + okAll + ' · 헛걸음 ' + failAll + ' · 점검·고장 ' + badAll;
    }

    var max = 1;
    bk.forEach(function (b) { if (b.total > max) max = b.total; });
    var H = 86;
    var nowH = new Date().getHours();
    var html = '';
    for (var h = 0; h < 24; h++) {
      var b = bk[h];
      var segs;
      if (!b.total) {
        segs = '<i class="seg-fill zero" style="height:2px"></i>';
      } else {
        segs = '';
        if (b.ok) segs += '<i class="seg-fill ok" style="height:' + Math.max(3, Math.round(b.ok / max * H)) + 'px"></i>';
        if (b.bad) segs += '<i class="seg-fill warn" style="height:' + Math.max(3, Math.round(b.bad / max * H)) + 'px"></i>';
        if (b.fail) segs += '<i class="seg-fill fail" style="height:' + Math.max(3, Math.round(b.fail / max * H)) + 'px"></i>';
      }
      html += '<div class="col' + (h === nowH ? ' now' : '') + '" title="' + h + '시"><div class="stack">' + segs + '</div><span class="hx">' + ((h % 3 === 0 || h === 23) ? h : '') + '</span></div>';
    }
    $('chartBars').innerHTML = html;

    var hs = $('hourStats');
    var rows = [];
    for (var hh = 0; hh < 24; hh++) if (bk[hh].total) rows.push([hh, bk[hh]]);
    rows.sort(function (a, b) {
      var r = rateOf(b[1]) - rateOf(a[1]);
      if (r !== 0) return r;
      if (b[1].total !== a[1].total) return b[1].total - a[1].total;
      return a[0] - b[0];
    });
    hs.innerHTML = rows.slice(0, 6).map(function (x) {
      var b = x[1];
      return '<div class="hstat"><b>' + x[0] + '시</b><span>방문 ' + b.total + '회 · 헛걸음률 ' + rateOf(b) + '%</span></div>';
    }).join('');

    var wrap = $('recentWrap');
    if (!logs.length) {
      wrap.innerHTML = '<p class="empty">아직 기록이 없어요. 위 <b>도착 결과</b> 버튼(충전 성공 · 헛걸음 · 점검·고장)을 누르면 여기에 쌓여요.</p>';
    } else {
      var rowsHtml = logs.slice(0, 6).map(function (l) {
        var rr = RESULT[l.r];
        var d = new Date(l.t);
        return '<div class="recent-row"><span class="tag ' + rr.cls + '">' + esc(rr.label) + '</span>' +
          '<span class="when">' + mdhm(l.t) + ' (' + DOW[d.getDay()] + ')</span>' +
          (l.m ? '<span class="after">출발 ' + esc(l.m) + '분 후</span>' : '<span class="after"></span>') +
          '<button class="del" type="button" data-del="' + esc(l.key) + '" aria-label="이 기록 삭제"><svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>';
      }).join('');
      wrap.innerHTML = '<p class="recent-h">최근 기록' + (logs.length > 6 ? ' · 전체 ' + logs.length + '개' : '') + '</p>' + rowsHtml;
    }
  }

  /* ===================== 상세 화면 · 요금 계산 ===================== */
  var MEMO_KEY = 'ev.memo.card';
  var MEMO_DEFAULT = '삼성 iD EV: 전기차 충전요금 50%·70% 결제일할인 · 월 30,000원 한도';
  var KWH_KEY = 'ev.kwh';
  var PICK_KEY = 'ev.ratePick';
  var CAR_KEY = 'ev.car.v1';
  var PCT_KEY = 'ev.pct';
  var CMODE_KEY = 'ev.calcMode';

  var CAR_PRESETS = [
    { id: 'ioniq5', name: '아이오닉 5', kwh: 84, kw: 350 },
    { id: 'ioniq6', name: '아이오닉 6', kwh: 77.4, kw: 350 },
    { id: 'ev6', name: '기아 EV6', kwh: 77.4, kw: 350 },
    { id: 'ev6_84', name: '기아 EV6 (84kWh)', kwh: 84, kw: 350 },
    { id: 'ev3', name: '기아 EV3', kwh: 81.4, kw: 120 },
    { id: 'ev9', name: '기아 EV9', kwh: 99.8, kw: 350 },
    { id: 'kona', name: '코나 일렉트릭', kwh: 64.8, kw: 100 },
    { id: 'niro', name: '니로 EV', kwh: 64.8, kw: 85 },
    { id: 'ray', name: '레이 EV', kwh: 35.2, kw: 100 },
    { id: 'casper', name: '캐스퍼 일렉트릭', kwh: 49, kw: 120 },
    { id: 'model3', name: '테슬라 모델 3', kwh: 60, kw: 170 },
    { id: 'modely', name: '테슬라 모델 Y', kwh: 78.4, kw: 250 },
    { id: 'custom', name: '직접 입력', kwh: null, kw: null }
  ];

  var kwh = 40;
  var curPct = 30, tgtPct = 80;
  var carDraft = null;

  function fmtKwh(v) {
    var r = Math.round(Number(v) * 10) / 10;
    return (Math.abs(r - Math.round(r)) < 0.05) ? String(Math.round(r)) : r.toFixed(1);
  }
  function readCar() {
    try {
      var c = JSON.parse(lsGet(CAR_KEY) || 'null');
      if (c && c.kwh >= 10 && c.kwh <= 250 && c.kw >= 10 && c.kw <= 600) {
        return { id: String(c.id || 'custom'), name: String(c.name || '내 차'), kwh: Number(c.kwh), kw: Number(c.kw) };
      }
    } catch (e) {}
    return null;
  }
  function saveCar(c) { lsSet(CAR_KEY, JSON.stringify(c)); }
  function readCalcMode(car) {
    if (!car) return 'kwh';
    return lsGet(CMODE_KEY) === 'kwh' ? 'kwh' : 'pct';
  }
  function readPctState() {
    try {
      var p = JSON.parse(lsGet(PCT_KEY) || 'null');
      if (p && typeof p.cur === 'number' && typeof p.tgt === 'number' && p.cur >= 0 && p.cur < p.tgt && p.tgt <= 100) {
        curPct = Math.round(p.cur / 5) * 5;
        tgtPct = Math.round(p.tgt / 5) * 5;
        if (tgtPct <= curPct) { curPct = 30; tgtPct = 80; }
      }
    } catch (e) {}
  }
  function setPct(cur, tgt, save) {
    cur = Math.max(0, Math.min(95, Math.round(Number(cur) / 5) * 5));
    tgt = Math.max(5, Math.min(100, Math.round(Number(tgt) / 5) * 5));
    if (tgt <= cur) {
      if (cur >= 95) { cur = 90; tgt = 95; } else { tgt = cur + 5; }
    }
    curPct = cur; tgtPct = tgt;
    if (save) lsSet(PCT_KEY, JSON.stringify({ cur: curPct, tgt: tgtPct }));
    renderCalc();
  }
  function setKwh(v, save) {
    v = Math.round(Number(v) / 5) * 5;
    if (!(v >= 10)) v = 10;
    if (v > 90) v = 90;
    kwh = v;
    if (save) ssSet(KWH_KEY, String(v));
    renderCalc();
  }
  function currentPick(cfg, now) {
    var pick = ssGet(PICK_KEY);
    if (pick !== 'event' && pick !== 'normal') pick = inEvent(now, cfg.start, cfg.end) ? 'event' : 'normal';
    return pick;
  }

  /* 충전 속도 곡선(대략): 10~50% 최대, 50~70% 85%, 70~80% 62%, 80~90% 38%, 90%+ 20% */
  function socFactor(p) {
    if (p < 10) return 0.55;
    if (p < 50) return 1.0;
    if (p < 70) return 0.85;
    if (p < 80) return 0.62;
    if (p < 90) return 0.38;
    return 0.2;
  }
  function chargeMinutes(car, fromPct, toPct) {
    if (!car) return null;
    var eff = Math.min(CUR_KW, Math.max(20, Number(car.kw) || CUR_KW));
    var minutes = 0;
    var perPct = car.kwh / 100;
    var a = Math.floor(fromPct), b = Math.ceil(toPct);
    for (var p = a; p < b; p++) {
      var segLo = Math.max(p, fromPct), segHi = Math.min(p + 1, toPct);
      if (segHi <= segLo) continue;
      minutes += (perPct * (segHi - segLo)) / (eff * socFactor(p + 0.5)) * 60;
    }
    return minutes;
  }
  function timeText(min) {
    if (min == null || !isFinite(min)) return '';
    if (min < 1) return '1분 미만';
    var m = Math.max(1, Math.round(min));
    if (m < 60) return '약 ' + m + '분';
    var h = Math.floor(m / 60), r = m % 60;
    return '약 ' + h + '시간' + (r ? ' ' + r + '분' : '');
  }

  function renderCarPresets() {
    var box = $('carPresets');
    var html = '';
    for (var i = 0; i < CAR_PRESETS.length; i++) {
      var p = CAR_PRESETS[i];
      var spec = p.kwh == null ? '배터리·출력 직접 입력' : (fmtKwh(p.kwh) + ' kWh · ' + p.kw + ' kW');
      var on = carDraft && carDraft.id === p.id;
      html += '<button class="carpick' + (on ? ' on' : '') + '" type="button" data-car="' + esc(p.id) + '">' +
        '<b>' + esc(p.name) + '</b><small>' + esc(spec) + '</small></button>';
    }
    box.innerHTML = html;
  }
  function fillCarForm(car) {
    carDraft = car ? { id: car.id, name: car.name, kwh: car.kwh, kw: car.kw } : null;
    $('carNameIn').value = car ? car.name : '';
    $('carKwh').value = car ? car.kwh : '';
    $('carKw').value = car ? car.kw : '';
    $('carNote').textContent = '모델을 고르면 배터리·출력이 채워지고 직접 고칠 수 있어요. 저장한 설정은 이 기기에만 남아요.';
    renderCarPresets();
  }
  function openCarPanel(open) {
    $('carBody').hidden = !open;
    $('carBox').classList.toggle('open', !!open);
    $('carHead').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var car = readCar();
      fillCarForm(car);
      if (!car) $('carNote').textContent = '아직 고른 차가 없어요. 위에서 내 차를 고르거나 직접 입력해 주세요.';
    }
  }
  function renderCarBox(car) {
    $('carName').textContent = car ? car.name : '내 차 설정';
    $('carMeta').textContent = car
      ? ('배터리 ' + fmtKwh(car.kwh) + ' kWh · 최대 급속 ' + car.kw + ' kW')
      : '차를 고르면 배터리 %로 바로 계산해요';
  }

  function renderCalc() {
    var cfg = readCfg();
    var now = new Date();
    var auto = inEvent(now, cfg.start, cfg.end) ? 'event' : 'normal';
    var pick = currentPick(cfg, now);
    var car = readCar();
    var calcMode = readCalcMode(car);

    $('calcNow').innerHTML = '지금 ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ' · ' +
      (auto === 'event' ? '<b>타임특가 시간</b>' : '일반 시간');
    $('calcTag').textContent = auto === 'event' ? '타임특가 진행 중' : cfg.start + ' 시작';

    renderCarBox(car);

    Array.prototype.forEach.call($('calcModeSeg').querySelectorAll('button'), function (b) {
      var m = b.getAttribute('data-mode');
      b.classList.toggle('on', m === calcMode);
      b.classList.toggle('off', m === 'pct' && !car);
    });
    $('pctPane').hidden = calcMode !== 'pct';
    $('kwhPane').hidden = calcMode !== 'kwh';

    Array.prototype.forEach.call($('rateSeg').querySelectorAll('button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-r') === pick);
    });

    var rate = pick === 'event' ? cfg.event : cfg.normal;
    var rateName = pick === 'event' ? '타임특가 단가' : '일반 단가';
    var needKwh = 0, minutes = null, pctText = '', timeNote = '';

    if (calcMode === 'pct' && car) {
      $('curVal').textContent = curPct;
      $('tgtVal').textContent = tgtPct;
      var cr = $('curRange'), tr = $('tgtRange');
      if (Number(cr.value) !== curPct) cr.value = curPct;
      if (Number(tr.value) !== tgtPct) tr.value = tgtPct;
      cr.style.setProperty('--p', curPct + '%');
      tr.style.setProperty('--p', tgtPct + '%');
      Array.prototype.forEach.call($('pctChips').querySelectorAll('button'), function (b) {
        b.classList.toggle('on', Number(b.getAttribute('data-cur')) === curPct && Number(b.getAttribute('data-tgt')) === tgtPct);
      });
      needKwh = (tgtPct - curPct) / 100 * car.kwh;
      minutes = chargeMinutes(car, curPct, tgtPct);
      pctText = car.name + ' ' + curPct + '→' + tgtPct + '%';
      timeNote = CUR_KW + 'kW 급속' + (tgtPct > 80 ? ' · 80% 이상 저하 반영' : ' 기준');
    } else {
      Array.prototype.forEach.call($('kwhChips').querySelectorAll('button'), function (b) {
        b.classList.toggle('on', Number(b.getAttribute('data-kwh')) === kwh);
      });
      $('kwhVal').textContent = kwh;
      var rg = $('kwhRange');
      if (Number(rg.value) !== kwh) rg.value = kwh;
      rg.style.setProperty('--p', ((kwh - 10) / 80 * 100).toFixed(0) + '%');
      needKwh = kwh;
      if (car) {
        var startP = 20;
        var endP = Math.min(100, startP + needKwh / car.kwh * 100);
        minutes = chargeMinutes(car, startP, endP);
        pctText = car.name + ' 기준';
        timeNote = CUR_KW + 'kW 급속 · 20%에서 출발 가정';
      }
    }

    var cost = Math.round(needKwh * rate);
    $('calcCost').textContent = cost.toLocaleString('ko-KR');

    var evCost = Math.round(needKwh * cfg.event);
    var nCost = Math.round(needKwh * cfg.normal);
    var sub = '타임특가 ' + evCost.toLocaleString('ko-KR') + '원 · 일반 ' + nCost.toLocaleString('ko-KR') + '원';
    if (cfg.event < cfg.normal) sub += ' · ' + (nCost - evCost).toLocaleString('ko-KR') + '원 아껴요';
    $('calcSub').textContent = sub;

    var needText = '필요 ' + fmtKwh(needKwh) + ' kWh';
    if (minutes != null) needText += ' · ' + timeText(minutes) + ' (' + timeNote + ')';
    else needText += ' · 내 차를 설정하면 충전 시간도 알려 드려요';
    $('calcNeed').textContent = needText;

    $('calcRate').textContent = fmtKwh(needKwh) + ' kWh × ' + rate.toLocaleString('ko-KR') + '원/kWh (' +
      rateName + ')' + (pctText ? ' · ' + pctText : '');

    var pn = $('pctNote');
    if (pn) pn.textContent = CUR_KW + 'kW 급속 기준으로, 80%를 넘으면 충전 속도가 줄어드는 것까지 반영했어요.';
  }

  function renderDeal() {
    var cfg = readCfg();
    var now = new Date();
    var el = $('dealBadge');
    var sub = $('heroSub');
    var st = stationById(DETAIL_ID || HOME_ID);
    if (sub) sub.textContent = (st ? st.nm : '충전소') + ' · ' + (st && st.busi ? st.busi + ' ' : '') + cfg.start + ' 타임특가';
    if (inEvent(now, cfg.start, cfg.end)) {
      el.className = 'deal on';
      el.innerHTML = '<i class="pulse" aria-hidden="true"></i>타임특가 진행 중';
    } else {
      el.className = 'deal';
      var ms = msToStart(now, cfg.start);
      var mins = Math.max(1, Math.round(ms / 60000));
      var h = Math.floor(mins / 60), m = mins % 60;
      el.innerHTML = '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>' +
        esc(cfg.start) + ' 타임특가 시작까지 ' + (h > 0 ? h + '시간 ' + m + '분' : m + '분');
    }
  }

  function syncCfgInputs() {
    var cfg = readCfg();
    $('inEvent').value = cfg.event;
    $('inNormal').value = cfg.normal;
    $('inStart').value = cfg.start;
    $('inEnd').value = cfg.end;
  }

  /* ===================== 상세 화면 · 길찾기/문의/공유 ===================== */
  var PHONE_ICON = '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  var CHEV_ICON = '<svg class="glyph end" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';

  function renderLinks(st) {
    if (!st) return;
    var nv = $('naverLink'), ggl = $('googleLink');
    if (nv) nv.href = 'https://map.naver.com/p/search/' + encodeURIComponent(st.nm);
    var ns = $('naverSub'); if (ns) ns.textContent = '목적지 검색 · ' + st.nm;
    if (ggl) ggl.href = 'https://maps.google.com/?q=' + st.lat + ',' + st.lng;
    var gs = $('googleSub'); if (gs) gs.textContent = st.lat + ', ' + st.lng;
    var at = $('addrText'); if (at) at.textContent = st.addr || '';
  }
  function renderCallRows() {
    var box = $('callRows');
    if (!box) return;
    var dg = detailGroups();
    var html = '';
    for (var i = 0; i < dg.length; i++) {
      var g = dg[i];
      var tel = String(g.tel || '').replace(/[^0-9]/g, '');
      if (!tel) continue;
      html += '<a class="lrow" href="tel:' + tel + '">' + PHONE_ICON +
        '<span class="lbody"><b>' + esc(g.busi || '운영사') + ' 고객센터</b><small>' + esc(g.tel) + ' · ' + esc(String(g.kw)) + 'kW 급속 ' + g.chargers.length + '기</small></span>' +
        CHEV_ICON + '</a>';
    }
    if (!html) {
      var st = stationById(DETAIL_ID);
      var t2 = st && String(st.busi).indexOf('이지') >= 0 ? '15443332' : '';
      if (t2) html = '<a class="lrow" href="tel:' + t2 + '">' + PHONE_ICON + '<span class="lbody"><b>이지차저 고객센터</b><small>1544-3332</small></span>' + CHEV_ICON + '</a>';
    }
    if (html) box.innerHTML = html;
  }

  function detailName() {
    var st = stationById(DETAIL_ID);
    if (st) return st.nm;
    var g = detailGroups()[0];
    return g ? String(g.name || '').replace(/\s*\(급\)\s*$/, '') : '충전소';
  }
  function shareTitle() { return detailName(); }
  function shareText() {
    var st = stationById(DETAIL_ID);
    if (!st) return '';
    return st.nm + '\n' + (st.addr || '') +
      '\n네이버지도: https://map.naver.com/p/search/' + encodeURIComponent(st.nm) +
      '\n구글지도: https://maps.google.com/?q=' + st.lat + ',' + st.lng;
  }
  var shareToastTimer = null;
  function shareSay(msg) {
    var el = $('shareToast');
    if (!el) return;
    el.textContent = msg;
    if (shareToastTimer) clearTimeout(shareToastTimer);
    shareToastTimer = setTimeout(function () { el.textContent = ''; }, 4000);
  }
  function shareToCarApp() {
    var ab = getBridge();
    if (ab && typeof ab.shareDestination === 'function') {
      try {
        ab.shareDestination(shareTitle(), shareText());
        shareSay('공유 시트에서 Kia 앱(기아 커넥트)을 골라 주세요');
        return;
      } catch (e) {}
    }
    if (navigator.share) {
      navigator.share({ title: shareTitle(), text: shareText() }).then(function () {
        shareSay('공유했어요');
      }).catch(function () {});
      return;
    }
    if (ab && typeof ab.copyText === 'function') {
      try {
        if (ab.copyText(shareText())) {
          shareSay('공유 시트를 열 수 없어 목적지를 복사했어요');
          return;
        }
      } catch (e) {}
    }
    shareSay('공유할 수 있는 앱이 없어요');
  }

  /* ===================== 상세 화면 렌더 ===================== */
  function renderDetail() {
    var st = stationById(DETAIL_ID);
    if (!st) return;
    var cfg = readCfg();
    var crumb = $('dCrumb');
    if (crumb) crumb.textContent = st.nm;
    var kick = $('heroKicker');
    if (kick) kick.textContent = (st.busi || '') + ' ' + CUR_KW + 'kW 급속 ' + (st.n || 1) + '기';
    renderLinks(st);
    renderHero();
    renderGroups();
    renderTrip();
    renderTripLive();
    renderChart();
    renderCalc();
    renderDeal();
    renderCallRows();
  }

  function openStation(id) {
    var st = stationById(id);
    if (!st) return;
    DETAIL_ID = id;
    DETAIL_IDS = idsOfStation(st);
    CUR_KW = st.kw || 200;
    prevPrimary = null;
    CHANGE = null;
    closeSheet();
    mapNote('');
    $('homeView').hidden = true;
    $('detailView').hidden = false;
    try { history.pushState({ st: id }, '', '#st=' + encodeURIComponent(id)); } catch (e) {}
    window.scrollTo(0, 0);
    renderDetail();
    refreshNow();
  }
  function showHome() {
    $('detailView').hidden = true;
    $('homeView').hidden = false;
    DETAIL_ID = null; DETAIL_IDS = []; prevPrimary = null; CHANGE = null;
    window.scrollTo(0, 0);
    kmapRelayout();            // 상세에 가 있는 동안 숨겨졌던 카카오맵 크기를 되돌린다(중심·줌 유지)
    renderAll();
    refreshNow();
  }
  function goBackHome() {
    if (history.state && history.state.st) { history.back(); return; }
    showHome();
  }

  /* ===================== 이벤트 ===================== */
  function bind() {
    $('homeRefresh').addEventListener('click', function () { refreshNow(); kakaoRetryIfNeeded(); });
    $('refreshBtn').addEventListener('click', function () { refreshNow(); });
    $('backHome').addEventListener('click', goBackHome);
    window.addEventListener('popstate', function () {
      if (!$('detailView').hidden) showHome();
    });

    // 지도 위 카운트다운 pill
    $('ttPill').addEventListener('click', openTTSheet);

    // 거리 기준 탭 (내 위치 | 우리집) + 우리집 위치 저장 시트
    $('distSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-dm]') : null;
      if (!b) return;
      setDistMode(b.getAttribute('data-dm'));
    });
    $('distAct').addEventListener('click', onDistAct);
    $('homeClose').addEventListener('click', closeSheet);
    $('homeGps').addEventListener('click', function () {
      if (GPS.state === 'pending') return;
      homeMsg('GPS 확인 중…');
      requestLocation('home');
    });
    $('homeCenter').addEventListener('click', function () {
      saveHomePt(MAP.lat, MAP.lng);
      saveDistMode('home');
      homeMsg('지도 중심을 우리집으로 저장했어요 (' + MAP.lat.toFixed(5) + ', ' + MAP.lng.toFixed(5) + ')');
      renderHomeSheet(); renderAll();
    });
    $('homeStation').addEventListener('change', function (e) {
      var st = stationById(e.target.value);
      if (!st) return;
      saveHomePt(st.lat, st.lng);
      saveDistMode('home');
      homeMsg('‘' + st.nm + '’ 위치를 우리집 기준으로 저장했어요');
      renderHomeSheet(); renderAll();
    });
    $('homeCur').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('[data-hmclear]') : null;
      if (!c) return;
      homePt = null;
      lsDel(HOME_PT_KEY);
      homeMsg('우리집 위치를 지웠어요');
      renderHomeSheet(); renderAll();
    });

    // 자동 추천 배너
    $('recCard').addEventListener('click', function () {
      var act = $('recCard').getAttribute('data-act') || '';
      if (act.indexOf('open:') === 0) openStation(act.slice(5));
      else if (act.indexOf('pick:') === 0) openPicker(Number(act.slice(5)) || 0);
    });

    // 즐겨찾기 카드
    $('favList').addEventListener('click', function (e) {
      var p = e.target.closest ? e.target.closest('[data-pick]') : null;
      if (p) { openPicker(Number(p.getAttribute('data-pick'))); return; }
      var c = e.target.closest ? e.target.closest('[data-open]') : null;
      if (c) openStation(c.getAttribute('data-open'));
    });
    $('favList').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var c = e.target.closest ? e.target.closest('[data-open]') : null;
      if (c) { e.preventDefault(); openStation(c.getAttribute('data-open')); }
    });
    $('addStBtn').addEventListener('click', function () { openPicker(firstEmptySlot()); });

    // 시트 공용
    $('sheetShade').addEventListener('click', closeSheet);
    $('pickClose').addEventListener('click', closeSheet);
    $('ttClose').addEventListener('click', closeSheet);

    // 충전소 고르기 시트
    $('pickSearch').addEventListener('input', renderPickList);
    $('pickList').addEventListener('click', function (e) {
      var t = e.target;
      var tt = t.closest ? t.closest('[data-tt]') : null;
      if (tt) {
        var id = tt.getAttribute('data-tt');
        if (ttOff[id]) delete ttOff[id]; else ttOff[id] = true;
        saveTT(); renderPickList(); renderPins(); renderFavs();
        return;
      }
      var add = t.closest ? t.closest('[data-addid]') : null;
      if (add) { addStationById(add.getAttribute('data-addid')); return; }
      var set = t.closest ? t.closest('[data-set]') : null;
      if (set) { setFav(pickSlot, set.getAttribute('data-set')); return; }
    });
    $('pickCur').addEventListener('click', function (e) {
      var mv = e.target.closest ? e.target.closest('[data-move]') : null;
      if (mv) { moveFav(pickSlot, Number(mv.getAttribute('data-move'))); return; }
      var cl = e.target.closest ? e.target.closest('[data-clear]') : null;
      if (cl) clearFav(pickSlot);
    });

    // 타임특가 시간 설정 시트
    $('ttSave').addEventListener('click', saveTTSettings);
    $('ttOpenDetail').addEventListener('click', function () {
      closeSheet();
      var id = favs[0] || HOME_ID;
      openStation(id);
      var det = $('rateDetails');
      if (det) { det.open = true; setTimeout(function () { try { det.scrollIntoView({ block: 'center' }); } catch (e) {} }, 80); }
    });

    // 새 버전 확인
    $('updBtn').addEventListener('click', checkUpdate);

    // travel chips
    $('travelChips').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-min]') : null;
      if (!b) return;
      var v = Number(b.getAttribute('data-min'));
      lsSet(MIN_KEY, String(v));
      paintTravelChips();
      var t = detailTrip();
      if (t) { t.mins = v; setTrip(t); renderTrip(); }
    });
    $('startBtn').addEventListener('click', startTrip);
    $('tripCancel').addEventListener('click', cancelTrip);

    // results
    Array.prototype.forEach.call(document.querySelectorAll('.result'), function (b) {
      b.addEventListener('click', function () { logResult(b.getAttribute('data-r')); });
    });

    // day seg
    $('daySeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-d]') : null;
      if (!b) return;
      dayState = b.getAttribute('data-d');
      ssSet('ev.daySeg', dayState);
      Array.prototype.forEach.call($('daySeg').querySelectorAll('button'), function (x) {
        x.classList.toggle('on', x.getAttribute('data-d') === dayState);
      });
      renderChart();
    });

    // delete log
    $('recentWrap').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-del]') : null;
      if (!b) return;
      deleteLog(b.getAttribute('data-del'));
    });

    // my car settings
    $('carHead').addEventListener('click', function () {
      openCarPanel($('carBody').hidden);
    });
    $('carPresets').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-car]') : null;
      if (!b) return;
      var id = b.getAttribute('data-car');
      var p = null;
      for (var i = 0; i < CAR_PRESETS.length; i++) if (CAR_PRESETS[i].id === id) p = CAR_PRESETS[i];
      if (!p) return;
      if (p.id === 'custom') {
        carDraft = { id: 'custom', name: '', kwh: null, kw: null };
        $('carNameIn').value = '';
        $('carKwh').value = '';
        $('carKw').value = '';
        renderCarPresets();
        $('carNote').textContent = '배터리 용량과 최대 급속 출력을 직접 입력해 주세요.';
        $('carKwh').focus();
      } else {
        carDraft = { id: p.id, name: p.name, kwh: p.kwh, kw: p.kw };
        $('carNameIn').value = p.name;
        $('carKwh').value = p.kwh;
        $('carKw').value = p.kw;
        renderCarPresets();
        $('carNote').textContent = '값은 직접 고쳐도 돼요. 저장하면 이 기기에만 남아요.';
      }
    });
    $('carSave').addEventListener('click', function () {
      if (!carDraft) {
        $('carNote').textContent = '먼저 위에서 내 차를 골라 주세요.';
        return;
      }
      var k = parseFloat($('carKwh').value);
      var w = parseFloat($('carKw').value);
      if (!(k >= 10 && k <= 250)) {
        $('carNote').textContent = '배터리 용량을 10~250 kWh 사이로 입력해 주세요.';
        $('carKwh').focus();
        return;
      }
      if (!(w >= 10 && w <= 600)) {
        $('carNote').textContent = '최대 급속 출력을 10~600 kW 사이로 입력해 주세요.';
        $('carKw').focus();
        return;
      }
      var preset = null;
      for (var i = 0; i < CAR_PRESETS.length; i++) if (CAR_PRESETS[i].id === carDraft.id) preset = CAR_PRESETS[i];
      var id = carDraft.id;
      if (id === 'ev6' && Math.abs(k - 84) < 0.6) id = 'ev6_84';
      if (id === 'ev6_84' && Math.abs(k - 77.4) < 0.6) id = 'ev6';
      var name = ($('carNameIn').value || '').trim();
      if (!name) name = (preset && preset.id !== 'custom') ? preset.name : '내 차';
      saveCar({ id: id, name: name, kwh: k, kw: w });
      lsSet(CMODE_KEY, 'pct');
      carDraft = null;
      openCarPanel(false);
      renderCalc();
    });
    $('carClear').addEventListener('click', function () {
      lsDel(CAR_KEY);
      lsSet(CMODE_KEY, 'kwh');
      carDraft = null;
      openCarPanel(false);
      renderCalc();
    });

    // calc mode seg
    $('calcModeSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-mode]') : null;
      if (!b) return;
      var mode = b.getAttribute('data-mode');
      if (mode === 'pct' && !readCar()) {
        openCarPanel(true);
        $('carNote').textContent = '먼저 내 차를 골라 저장하면 % 모드로 계산할 수 있어요.';
        return;
      }
      lsSet(CMODE_KEY, mode);
      renderCalc();
    });

    // % mode
    $('pctChips').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-cur]') : null;
      if (!b) return;
      setPct(Number(b.getAttribute('data-cur')), Number(b.getAttribute('data-tgt')), true);
    });
    $('curRange').addEventListener('input', function (e) { setPct(e.target.value, tgtPct, true); });
    $('tgtRange').addEventListener('input', function (e) { setPct(curPct, e.target.value, true); });

    // kwh chips
    $('kwhChips').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-kwh]') : null;
      if (!b) return;
      setKwh(Number(b.getAttribute('data-kwh')), true);
    });
    $('kwhRange').addEventListener('input', function (e) { setKwh(e.target.value, true); });

    // rate seg
    $('rateSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-r]') : null;
      if (!b) return;
      ssSet(PICK_KEY, b.getAttribute('data-r'));
      renderCalc();
    });

    // settings inputs
    $('inEvent').addEventListener('change', function (e) {
      var v = parseInt(e.target.value, 10);
      if (v > 0 && v <= 5000) lsSet(CFG_KEYS.event, String(v)); else e.target.value = readCfg().event;
      renderCalc(); renderDeal();
    });
    $('inNormal').addEventListener('change', function (e) {
      var v = parseInt(e.target.value, 10);
      if (v > 0 && v <= 5000) lsSet(CFG_KEYS.normal, String(v)); else e.target.value = readCfg().normal;
      renderCalc(); renderDeal();
    });
    function onTime(key) {
      return function (e) {
        var v = e.target.value;
        if (/^\d{2}:\d{2}$/.test(v || '')) { lsSet(key, v); ssDel(PICK_KEY); } else e.target.value = readCfg()[key === CFG_KEYS.start ? 'start' : 'end'];
        renderCalc(); renderDeal(); renderPill(); renderPins();
      };
    }
    $('inStart').addEventListener('change', onTime(CFG_KEYS.start));
    $('inEnd').addEventListener('change', onTime(CFG_KEYS.end));
    $('resetCfg').addEventListener('click', function () {
      lsDel(CFG_KEYS.normal); lsDel(CFG_KEYS.event); lsDel(CFG_KEYS.start); lsDel(CFG_KEYS.end);
      ssDel(PICK_KEY);
      syncCfgInputs(); renderCalc(); renderDeal(); renderPill(); renderPins();
    });

    $('copyAddr').addEventListener('click', copyAddress);
    $('addrText').addEventListener('click', selectAddr);
    $('shareCarBtn').addEventListener('click', shareToCarApp);

    // memo
    var memoTimer = null;
    $('cardMemo').addEventListener('input', function (e) {
      var v = e.target.value;
      if (memoTimer) clearTimeout(memoTimer);
      memoTimer = setTimeout(function () { lsSet(MEMO_KEY, v); }, 500);
    });
    $('cardMemo').addEventListener('blur', function (e) { lsSet(MEMO_KEY, e.target.value); });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        refreshNow(); tickSlow(); kmapRelayout(); kakaoRetryIfNeeded();
        if (distMode === 'me' && GPS.state !== 'pending' && Date.now() - GPS.at > 120000) requestLocation('dist');
      }
    });
  }

  var copyTimer = null;
  function copyAddress() {
    var text = $('addrText').textContent.trim();
    var btn = $('copyAddr'), st = $('copyState');
    function done(ok) {
      if (ok) { st.textContent = '복사됨!'; btn.classList.add('done'); }
      else { st.textContent = '길게 눌러 복사'; btn.classList.remove('done'); }
      if (copyTimer) clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { st.textContent = '복사'; btn.classList.remove('done'); }, 2800);
    }
    function fallback() {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
      done(!!ok);
    }
    var ab = getBridge();
    if (ab && typeof ab.copyText === 'function') {
      var ok = false;
      try { ok = !!ab.copyText(text); } catch (e) { ok = false; }
      if (ok) { done(true); return; }
    }
    fallback();
  }
  function selectAddr() {
    try {
      var el = $('addrText');
      var range = document.createRange();
      range.selectNodeContents(el);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
  }

  /* ===================== 주기 갱신 ===================== */
  function tick() {
    tickTrip();
    renderPill();
  }
  function tickSlow() {
    if (document.visibilityState !== 'visible') return;
    renderDeal();
    renderCalc();
    renderPill();
    renderPins();
    kakaoRetryIfNeeded();
    refreshNow();
  }

  /* ===================== init ===================== */
  function init() {
    loadState();
    loadCache();
    syncCfgInputs();
    var memo = lsGet(MEMO_KEY);
    $('cardMemo').value = (memo === null ? MEMO_DEFAULT : memo);
    var savedK = parseInt(ssGet(KWH_KEY), 10);
    kwh = (savedK >= 10 && savedK <= 90) ? Math.round(savedK / 5) * 5 : 40;
    readPctState();
    renderCarPresets();
    paintTravelChips();

    var savedDay = ssGet('ev.daySeg');
    dayState = (savedDay === 'we' || savedDay === 'wd') ? savedDay : (isWeekendDay(new Date()) ? 'we' : 'wd');
    Array.prototype.forEach.call($('daySeg').querySelectorAll('button'), function (x) {
      x.classList.toggle('on', x.getAttribute('data-d') === dayState);
    });

    bind();
    bindMap();
    renderMap();
    renderDetailDefaults();
    renderAll();
    refreshNow();
    if (distMode === 'me') autoLocate();

    setInterval(tick, 1000);
    setInterval(tickSlow, 30000);
  }
  /* 상세 화면은 숨어 있지만, 처음 한 번 기본값(계양산 기준)으로 그려 둔다 */
  function renderDetailDefaults() {
    DETAIL_IDS = idsOfStation(stationById(HOME_ID));
    renderChart();
    renderCalc();
    renderDeal();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

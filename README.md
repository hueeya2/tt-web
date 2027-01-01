# TT (TAMTK · 탐특) — 웹앱(PWA) v1.0.4

Android v1.0.4 와 **같은 화면·같은 기능**을 아이폰 Safari 홈 화면 앱(PWA)과 모바일 브라우저에서 쓰는 웹 번들입니다.
정적 파일만으로 동작하고, GitHub Pages(`https://hueeya2.github.io/tt-web/`)에 올려 씁니다.

## 폴더 구성

| 파일 | 내용 |
| --- | --- |
| `index.html` | v1.0.4 화면 그대로 + iOS PWA 메타 태그(manifest, apple-touch-icon, standalone, viewport-fit=cover) |
| `style.css` | v1.0.4 스타일 그대로 + 세이프 에어리어(`env(safe-area-inset-*)`) · Worker 미설정 안내 · 웹 알림 토스트 |
| `app.js` | v1.0.4 로직 그대로. Kotlin `AndroidBridge` 호출만 `window.TTWeb`(web-bridge.js)로 연결 |
| `web-bridge.js` | **웹 브리지** — Worker 경유 실시간 조회, `navigator.geolocation`, 클립보드, 공유/링크, 출발 감시(앱이 열려 있는 동안) |
| `sw.js` | 서비스 워커 — 앱 셸만 캐시, 실시간 상태·외부 요청은 절대 캐시하지 않음 |
| `manifest.webmanifest` | `name: "TT"`, `short_name: "TT"`, `display: "standalone"`, `theme_color/background_color: #0284C7` |
| `icons/` | `apple-touch-icon.png`(180) · `icon-192.png` · `icon-512.png` — Android 런처 아트(TT + 노란 번개) 그대로 |
| `README.md` | 이 문서 |

Cloudflare Worker(`worker.js`)는 웹사이트가 서빙하지 않도록 이 저장소 밖 `tt-web-worker/worker.js` 에 따로 둡니다(대시보드에 붙여넣는 용도).

## 배포 1 — GitHub Pages

1. 이 폴더를 `hueeya2/tt-web` `main` 브랜치 루트에 올립니다. (이미 push 완료)
2. 저장소 Settings → Pages → Source: **Deploy from a branch**, Branch: `main`, Folder: `/ (root)`.
   (또는 API: `POST /repos/hueeya2/tt-web/pages` `{"source":{"branch":"main","path":"/"}}`)
3. 잠시 뒤 `https://hueeya2.github.io/tt-web/` 이 열립니다.

## 배포 2 — 카카오맵 도메인 등록 (필수)

지도는 v1.0.4 와 같은 **카카오맵 JavaScript SDK v2** 입니다.
카카오 개발자 콘솔 앱 ID `1720649` → **앱 설정 → 플랫폼 → Web 플랫폼**에

```
https://hueeya2.github.io
```

를 추가해야 지도 타일이 뜹니다. (앱키 `33823d0216012e86deeed01b56ea5e51` 는 공개 JS 키로 `app.js` 에 그대로 들어 있음)
도메인이 빠지면 지도 자리에만 "카카오맵 로딩 대기" 안내가 뜨고 추천 배너·1·2·3순위·상세는 정상 동작합니다.

## 배포 3 — Cloudflare Worker (실시간 상태 프록시)

`evchargerkorea.com/api/stations` 는 CORS 헤더가 없어 브라우저에서 직접 부를 수 없습니다. 무료 Worker 가 대신 불러 줍니다.

1. <https://dash.cloudflare.com> → **Workers & Pages → Create → Create Worker** → 이름 예: `tt-proxy`.
2. **Edit code** → `tt-web-worker/worker.js` 내용을 통째로 붙여넣고 **Deploy**.
3. 발급 주소(예: `https://tt-proxy.내이름.workers.dev`)를 복사.
4. `tt-web/web-bridge.js` 맨 위의 **딱 한 줄**을 고칩니다:

   ```js
   var WORKER_BASE_URL = 'https://tt-proxy.내이름.workers.dev';
   ```

5. 커밋·push → Pages 반영(1분 내).

Worker 는 허용한 읽기 전용 경로(`/api/stations?ids=...`)만 프록시하고, 응답은 Cloudflare 엣지에 **15초**만 캐시(`cf.cacheTtl: 15`)합니다. 비밀값은 없습니다.

> `WORKER_BASE_URL` 이 비어 있으면 앱은 죽지 않고, 홈 상단에 노란 안내("실시간 충전기 상태 서버 주소가 아직 설정되지 않았어요")만 띄우며 지도·1·2·3순위·상세·요금 계산은 그대로 쓸 수 있습니다.

## 아이폰에 설치

1. Safari 로 `https://hueeya2.github.io/tt-web/` 열기 → **공유 → 홈 화면에 추가**.
2. 홈 화면의 **TT** 아이콘으로 열면 주소창 없는 standalone 앱으로 뜹니다.
3. 처음 내 위치를 쓸 때 위치 권한을 허용하고, 출발하기를 처음 누를 때 알림 권한을 허용합니다.

### iOS 웹앱의 한계 (UI에도 안내 문구 있음)

- **출발 감시 알림은 앱이 화면에 떠 있는 동안에만** 울립니다(앱 안 배너 + 소리 + 가능하면 OS 알림). iOS Safari PWA 는 백그라운드 타이머를 멈추거나 늦추기 때문입니다. Android 앱의 포그라운드 서비스(30초 폴링)와 달리 화면이 꺼지면 알림이 없습니다.
- OS 알림(Notification API)은 iOS 16.4+ **홈 화면 앱**에서만 됩니다. Safari 탭에서는 앱 안 배너·소리만 울립니다.
- 한 번도 위치를 받은 적이 없으면 앱을 열 때 권한 팝업을 띄우지 않고 "위치 권한 필요" 로 기다립니다(v1.0.4 Android 와 같은 동작). 버튼을 누르면 권한 팝업이 뜹니다.

## v1.0.4 와 같은 점

- 타임특가 운영사(이지차저) **급속 충전소 26곳**(`CATALOG` 그대로 — ezcharger.net 공식 목록과 evchargerkorea.com 으로 교차 확인한 목록이 `app.js` 에 정적으로 내장)
- 핀 색: 특가 대기 **빨강**, 특가 시간 빈 자리 **하늘색**, 충전 중·혼잡 **주황**
- `1 · 2 · 3` 순위 녹색 계단 배지, 상단 중앙 카운트다운 pill, 스마트 자동 추천 배너
- 거리 기준 탭 `[내 위치 | 우리집]` (`navigator.geolocation` 사용, 좌표는 `localStorage`)
- `%` 계산기 · 내 차 설정(하드코딩 기본값 없음) · 24시간 헛걸음 차트 · 도착 결과 기록
- 네이버 지도 / 구글 지도 / 주소 복사 / `navigator.share` 공유(없으면 복사 폴백) / `tel:` 고객센터
- `localStorage` 키 이름도 v1.0.4 와 동일 (`ev.fav.v1`, `ev.tt.v1`, `ev.cat.v1`, `ev.map.v1`, `ev.groups.v2`, `ev.distMode.v1`, `ev.home.v1`, `ev.me.v1`, …)

## 문제 확인

- **지도가 안 뜸**: 카카오 콘솔 Web 플랫폼에 `https://hueeya2.github.io` 등록 여부 확인.
- **상태가 "확인 실패"**: `web-bridge.js` 의 `WORKER_BASE_URL` 이 채워졌는지, Worker 를 Deploy 했는지 확인. Worker 주소를 브라우저에서 직접 열면 `{"ok":true,"service":"tt-proxy",...}` 가 보입니다.
- **Worker CORS**: 허용 출처는 `https://hueeya2.github.io` 와 `http://localhost:*` 뿐입니다. 다른 도메인으로 옮기면 `tt-web-worker/worker.js` 의 `ALLOWED_ORIGINS` 에 추가하세요.
- **새 버전이 안 보임**: 서비스 워커는 페이지 요청을 네트워크 우선으로 처리하므로, 새로고침 한두 번이면 반영됩니다. `sw.js` 의 `CACHE` 이름을 올리면 이전 셸 캐시가 정리됩니다.

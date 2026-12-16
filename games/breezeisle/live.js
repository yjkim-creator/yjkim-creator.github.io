// 지금 플레이 중 집계(쿵쿵랩 게임 공통). Google Analytics 측정 프로토콜로 "켜져 있음" 신호만 보냅니다.
// 넣는 법: <script src="live.js" data-game="<slug>"></script>  (apply_live.py 가 넣어 줍니다)
// 보내는 것: 게임 이름, 앱/웹 구분과 OS, 처음 켤 때 만들어 기기에 저장하는 무작위 기기 번호, 세션 번호, 켜져 있던 시간.
// 보내지 않는 것: 광고 ID, 이름·이메일, 랭킹 별명, 위치. 화면이 보일 때만 1분마다 한 번 보냅니다.
// 인터넷이 없거나 실패하면 조용히 넘어갑니다. 게임에는 아무 영향이 없습니다.
(function () {
  'use strict';
  var MID = 'G-M7Q8LN0FLS';
  var SECRET = 'L86CUR5ARh-7j9R0WuOtcA';
  var EVERY = 60000;          // 신호 간격
  var NEW_SESSION = 1800000;  // 30분 넘게 안 보였으면 새 세션
  var me = document.currentScript;
  var game = (me && me.getAttribute('data-game')) || '';
  if (!SECRET || !game || window.__kkLive) return;
  window.__kkLive = true;
  // 스크린샷·시연·시험·자동 검사 때는 보내지 않는다.
  if (/shot=|demo|test|debug|fakead/.test(location.hash + location.search) || navigator.webdriver) return;
  // 검색·검사 로봇(구글 봇, 라이트하우스, 머리 없는 브라우저 등)은 세지 않는다.
  if (/bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|pagespeed|preview|facebookexternalhit|yeti/i.test(navigator.userAgent || '')) return;

  // 기기 번호: 처음 켤 때 무작위로 만들어 이 게임의 저장소에 둔다(광고 ID 아님). 고유 기기 수를 세는 데만 쓴다.
  // 저장소를 못 쓰면(사생활 모드 등) 이번 실행에만 쓰는 임시 번호로 대신한다.
  // 웹판은 모든 게임이 한 주소(github.io)를 쓰므로 게임마다 키를 따로 둔다(게임끼리 번호를 나누지 않게).
  var CID_KEY = 'kk-live-cid-' + game;
  var cid = '';
  try { cid = localStorage.getItem(CID_KEY) || ''; } catch (e) { /* 저장소 없음 */ }
  if (!/^\d+\.\d+$/.test(cid)) {
    cid = (Math.floor(Math.random() * 2147483646) + 1) + '.' + Math.floor(Date.now() / 1000);
    try { localStorage.setItem(CID_KEY, cid); } catch (e) { /* 저장소 없음 */ }
  }
  var ua = navigator.userAgent || '';
  var os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  var isWeb = location.protocol === 'https:' && /\.github\.io$/.test(location.hostname);
  var platform = (isWeb ? 'web_' : 'app_') + os;
  var osName = os === 'ios' ? 'iOS' : os === 'android' ? 'Android' : 'Other';
  // 현황판 '지금' 칸은 폰만 센다: PC 브라우저(github.io) 신호는 화면 이름 끝에 @web 을 붙여 따로 거른다(집계 때 떼어 냄).
  // 원스토어판은 원스토어 앱 안에서 github.io 페이지를 그대로 열므로 폰 웹은 앱처럼 센다(2026-12-16).
  var screen = isWeb && os === 'desktop' ? game + '@web' : game;
  var url = 'https://www.google-analytics.com/mp/collect?measurement_id=' + MID + '&api_secret=' + SECRET;

  var sid = 0, last = 0, hiddenAt = 0, timer = 0;
  function send(name) {
    var now = Date.now();
    if (!sid) sid = Math.floor(now / 1000);
    var eng = last ? Math.min(now - last, EVERY) : 1;
    last = now;
    var body = JSON.stringify({
      client_id: cid,
      non_personalized_ads: true,
      user_properties: { game: { value: game }, platform: { value: platform } },
      // 현황판의 iOS·Android·웹 나누기용: GA 기본 측정기준 '운영체제'(operatingSystem)·'브라우저'(browser=app/web)로 들어간다.
      device: { category: os === 'desktop' ? 'desktop' : 'mobile', operating_system: osName, browser: isWeb ? 'web' : 'app' },
      events: [{ name: name, params: { game: game, platform: platform, page_title: screen, screen_name: screen, session_id: String(sid), engagement_time_msec: eng } }],
    });
    try {
      fetch(url, { method: 'POST', body: body, mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (e) { /* 오래된 웹뷰 */ }
  }
  function start() {
    if (timer) return;
    var now = Date.now();
    if (hiddenAt && now - hiddenAt > NEW_SESSION) sid = 0;
    last = 0;
    send('live_ping');
    timer = setInterval(function () { send('live_ping'); }, EVERY);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = 0;
    hiddenAt = Date.now();
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if (!document.hidden) start();
})();

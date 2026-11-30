// 지금 플레이 중 집계(쿵쿵랩 게임 공통). Google Analytics 측정 프로토콜로 "켜져 있음" 신호만 보냅니다.
// 넣는 법: <script src="live.js" data-game="<slug>"></script>  (apply_live.py 가 넣어 줍니다)
// 보내는 것: 게임 이름, 앱/웹 구분과 OS, 켤 때마다 새로 만드는 임시 번호(저장 안 함), 세션 번호, 켜져 있던 시간.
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

  // 임시 번호: 게임을 켤 때마다 새로 만들고 기기에 저장하지 않는다(같은 사람을 다음에 알아볼 수 없음).
  var cid = Math.floor(Math.random() * 2147483647) + '.' + Math.floor(Date.now() / 1000);
  var ua = navigator.userAgent || '';
  var os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  var isWeb = location.protocol === 'https:' && /\.github\.io$/.test(location.hostname);
  var platform = (isWeb ? 'web_' : 'app_') + os;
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
      events: [{ name: name, params: { game: game, platform: platform, page_title: game, screen_name: game, session_id: String(sid), engagement_time_msec: eng } }],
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

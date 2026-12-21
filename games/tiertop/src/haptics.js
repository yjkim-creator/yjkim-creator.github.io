/* 짧은 진동(햅틱) 피드백. 게임마다 src/haptics.js 로 복사해 쓴다.
 * <script src="src/haptics.js" data-game="slug" data-sound="#soundBtn" data-style="svg"></script>
 *   data-sound : 소리 버튼 선택자. 그 바로 옆에 '진동' 토글을 붙인다(다시 그려져도 다시 붙는다).
 *   data-style : svg | emoji | text | text-b   (소리 버튼 모양에 맞춘다)
 *   data-off-class / data-on-class : 꺼짐·켜짐일 때 붙일 클래스(기본 off / 없음)
 * 진동을 못 쓰는 곳(아이폰, 데스크톱, 막힌 WebView)에서는 아무것도 하지 않고 버튼도 만들지 않는다.
 * 게임 코드는 window.Haptics && Haptics.buzz('tick'|'good'|'big') 만 부른다. 알림·재촉용으로 쓰지 않는다. */
(function () {
  'use strict';
  var me = document.currentScript;
  var ds = (me && me.dataset) || {};
  var KEY = (ds.game || 'game') + '-haptics';
  // 12-19 손맛: Android 앱은 KKNative.vibe(세기 조절 가능한 진동), 그 밖에는 navigator.vibrate.
  var nat = function () { return window.KKNative && typeof window.KKNative.vibe === 'function'; };
  var can = nat() || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');
  var on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* 기본은 켬 */ }

  // [길이ms, 세기(1~255, 0=쉼)] 짝. 짧고 또렷하게, 큰 일만 길게.
  var PATTERN = {
    tap: [13, 90],
    tick: [12, 110],
    trim: [16, 150],
    good: [14, 255, 26, 0, 12, 170],
    combo: [14, 255, 22, 0, 14, 230, 22, 0, 22, 255],
    big: [40, 255, 50, 0, 34, 190, 50, 0, 70, 255],
    fail: [70, 255, 40, 0, 120, 140],
  };
  var GAP = { tap: 60, tick: 90, trim: 60, good: 60, combo: 60 };
  var last = -1e9;
  var lastBig = -1e9;

  var lang = String(navigator.language || 'en').slice(0, 2).toLowerCase();
  var WORDS = { ko: ['진동', '켜짐', '꺼짐'], ja: ['振動', 'オン', 'オフ'], en: ['Vibration', 'On', 'Off'] };
  var W = WORDS[lang] || WORDS.en;

  function fire(p) {
    if (nat()) { try { window.KKNative.vibe(p.join(',')); return true; } catch (e) { /* 아래로 */ } }
    if (typeof navigator.vibrate !== 'function') return false;
    var seq = [];
    for (var i = 0; i < p.length; i += 2) {
      var ms = p[i], amp = p[i + 1];
      if (seq.length % 2 === (amp > 0 ? 0 : 1)) seq.push(ms); else seq[seq.length - 1] += ms;
    }
    try { return navigator.vibrate(seq.length === 1 ? seq[0] : seq) !== false; } catch (e) { return false; }
  }

  function buzz(kind) {
    if (!can || !on || document.hidden) return false;
    var now = Date.now();
    if (kind === 'big' || kind === 'fail') {
      if (now - lastBig < 500) return false;
      lastBig = now;
    } else {
      if (now - last < (GAP[kind] || 100) || now - lastBig < 300) return false;
    }
    last = now;
    return fire(PATTERN[kind] || PATTERN.good);
  }

  var SHAPE = 'style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"';
  function icon(onNow, size, cls) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') +
      ' style="width:' + size.w + ';height:' + size.h + '">' +
      '<rect x="8" y="4" width="8" height="16" rx="2" ' + SHAPE + '/>' +
      (onNow ? '<path d="M4.5 9v6M19.5 9v6" ' + SHAPE + '/>' : '<path d="M4 4l16 16" ' + SHAPE + '/>') + '</svg>';
  }

  // data-onoff 가 있으면 '진동 ON/OFF' 처럼 옆 소리 버튼과 같은 꼴로 쓴다.
  function label() { return W[0] + ' ' + (ds.onoff !== undefined ? (on ? 'ON' : 'OFF') : (on ? W[1] : W[2])); }

  var buttons = [];
  function paint(b) {
    var style = b.getAttribute('data-hstyle');
    if (style === 'emoji') b.textContent = on ? '📳' : '📴';
    else if (style === 'text') b.textContent = label();
    else if (style === 'text-b') b.innerHTML = '<b>' + label() + '</b><small>&nbsp;</small>';
    else b.innerHTML = icon(on, { w: b._hw || '22px', h: b._hh || '22px' }, b._hc || '');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', W[0]);
    b.title = label();
    var offC = ds.offClass === undefined ? 'off' : ds.offClass;
    var onC = ds.onClass || '';
    if (offC) b.classList.toggle(offC, !on);
    if (onC) b.classList.toggle(onC, on);
  }
  function paintAll() {
    buttons = buttons.filter(function (b) { return b.isConnected; });
    buttons.forEach(paint);
  }

  function set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* 저장이 막혀도 이번 실행 동안은 따른다 */ }
    paintAll();
  }

  // 소리 버튼의 클래스를 물려받아 같은 모양으로 만든다. 소리 상태를 뜻하는 클래스만 뺀다.
  // data-keep 에 적은 클래스는 빼지 않는다(그 클래스에 모양이 걸려 있는 게임).
  var DROP = ['sound', 'sound-btn', 'snd', 'mute', 'muted', 'off', 'on'];
  var KEEP = String(ds.keep || '').split(/\s+/);
  function inherit(cls) {
    return String(cls).split(/\s+/).filter(function (c) { return c && (DROP.indexOf(c) < 0 || KEEP.indexOf(c) >= 0); }).join(' ');
  }
  function ensure() {
    if (!can || !ds.sound) return;
    var list = document.querySelectorAll(ds.sound);
    for (var i = 0; i < list.length; i += 1) {
      var s = list[i];
      var nx = s.nextElementSibling;
      if (nx && nx.classList.contains('kk-vib')) continue;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = (inherit(s.className) + ' kk-vib').trim();
      b.setAttribute('data-hstyle', ds.style || 'svg');
      var si = s.querySelector('svg');
      if (si) {
        var r = si.getBoundingClientRect();
        if (r.width > 4) { b._hw = r.width + 'px'; b._hh = r.height + 'px'; }
        b._hc = si.getAttribute('class') || '';
      }
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        set(!on);
        if (on) { last = -1e9; buzz('good'); }
      });
      paint(b);
      buttons.push(b);
      s.insertAdjacentElement('afterend', b);
    }
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    (window.requestAnimationFrame || setTimeout)(function () { queued = false; ensure(); });
  }
  function start() {
    ensure();
    if (can && ds.sound && window.MutationObserver) new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  window.Haptics = {
    buzz: buzz,
    set: set,
    get on() { return on; },
    get can() { return can; },
  };
})();

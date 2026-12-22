// 12-17 새 디자인: 그림 아이콘(art/ic_*.webp)으로 이모지 바꾸기 + 언어 고르기(한국어·English·日本語)
(function () {
  'use strict';
  var A = 'art/';
  var MAP = { '🪙': 'ic_coin', '🏆': 'nav_trophy', '🛒': 'nav_shop', '📋': 'nav_missions', '🧽': 'nav_garage', '🪪': 'ic_license', '🎁': 'ic_gift', '📮': 'ic_mail',
    '⚡': 'tk_bolt', '🛡️': 'ic_shield', '🛡': 'ic_shield', '💠': 'ic_shield', '🔧': 'ic_wrench', '🚀': 'ic_rocket', '💨': 'ic_wind', '🛞': 'ic_tire',
    '🔥': 'ic_exhaust', '💡': 'ic_neon', '🔊': 'sys_audio', '🎵': 'ic_music', '📳': 'ic_vib', '🔒': 'ic_lock', '📅': 'ic_calendar', '⭐': 'ic_star', '🌐': 'ic_globe', '⚙️': 'sys_gear' };   // 12-22 3팩 메뉴·시스템 아이콘
  var keys = Object.keys(MAP).sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp('(' + keys.join('|') + ')\uFE0F?', 'g');
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, OPTION: 1, CANVAS: 1, TITLE: 1 };
  function swap(node) {
    var t = node.nodeValue; if (!t) return; RE.lastIndex = 0; if (!RE.test(t)) return; RE.lastIndex = 0;
    var p = node.parentNode; if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-noei]'))) return;
    var frag = document.createDocumentFragment(), last = 0, m;
    while ((m = RE.exec(t))) {
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      var im = document.createElement('img'); im.className = 'ei'; im.alt = m[1]; im.draggable = false;
      im.src = A + MAP[m[1]] + '.webp'; frag.appendChild(im); last = m.index + m[0].length;
    }
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    p.replaceChild(frag, node);
  }
  function walk(root) {
    if (!root || !root.parentNode && root !== document.body) return;
    if (root.nodeType === 3) return swap(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(swap);
  }
  var busy = false, queue = [];
  function flush() { busy = false; var q = queue; queue = []; q.forEach(walk); }
  function start() {
    walk(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { if (m.type === 'characterData') queue.push(m.target); else m.addedNodes.forEach(function (x) { queue.push(x); }); });
      if (!busy) { busy = true; (window.queueMicrotask || setTimeout)(flush); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    addLang();
  }

  // ── 언어 ──
  var cur = (document.documentElement.lang || 'en').slice(0, 2);
  var NAME = { ko: '한국어', en: 'English', ja: '日本語' };
  var T = { ko: { t: '언어', c: '닫기' }, en: { t: 'Language', c: 'Close' }, ja: { t: '言語', c: '閉じる' } }[cur] || { t: 'Language', c: 'Close' };
  var prevBack = null;
  function closeLang() { var v = document.querySelector('.nsLangVeil'); if (v) { v.remove(); window.appBack = prevBack; return true; } return false; }
  function pickLang() {
    if (document.querySelector('.nsLangVeil')) return;
    var v = document.createElement('div'); v.className = 'nsLangVeil';
    var b = document.createElement('div'); b.className = 'nsLangBox'; v.appendChild(b);
    var h = document.createElement('h3'); h.textContent = '🌐 ' + T.t; b.appendChild(h);
    ['ko', 'en', 'ja'].forEach(function (l) {
      var x = document.createElement('button'); x.className = 'btn ghost' + (l === cur ? ' on' : ''); x.textContent = NAME[l]; x.lang = l;
      x.onclick = function () {
        if (l === cur) { closeLang(); return; }
        try { localStorage.setItem('ns-lang', l); } catch (e) {}
        location.reload();
      };
      b.appendChild(x);
    });
    var c = document.createElement('button'); c.className = 'tgl'; c.textContent = '✕ ' + T.c; c.onclick = closeLang; b.appendChild(c);
    v.addEventListener('pointerdown', function (e) { if (e.target === v) closeLang(); });
    document.body.appendChild(v);
    prevBack = window.appBack; window.appBack = function () { closeLang(); return true; };
  }
  window.nsPickLang = pickLang;
  function addLang() {
    document.querySelectorAll('.toggles').forEach(function (row) {
      if (row.querySelector('.nsLang')) return;
      var b = document.createElement('button'); b.className = 'tgl nsLang'; b.type = 'button'; b.textContent = '🌐 ' + NAME[cur];
      b.addEventListener('click', function (e) { e.stopPropagation(); pickLang(); });
      row.appendChild(b);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

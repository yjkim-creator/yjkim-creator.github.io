// 접이식 메뉴(≡) — 웹 게임 공용(2026-12-16). 원본: AppFactory/shared/menu/menu.js
// apply_menu.py 가 게임 src/menu.js 로 복사하고 index.html 끝에 설정 줄(kk-menu)을 넣는다.
//
// 왜: 매일 미션·업적·룰렛·우편함·출석·진동·광고 제거 단추가 위쪽 줄에 하나씩 붙으면서
//     좁은 폰(360dp)·큰 글씨에서 오른쪽 화면 밖으로 잘리고, 떠 있는 단추끼리 겹쳤다.
// 어떻게: 게임의 위쪽 아이콘 줄(box) 자리에 '≡ 메뉴' 단추 하나만 남기고, 줄 자체를 그 단추 아래에
//     펼쳐지는 큰 목록(한 줄 52px, 아이콘 + 이름)으로 바꾼다. 원래 단추는 그대로 살아 있으므로
//     게임·공용 모듈(소리 아이콘 바꾸기, 빨간 점, 진동 붙이기)이 하던 일은 바뀌지 않는다.
//     닫혀 있을 때도 목록은 화면에 '배치'는 되어 있고 보이지만 않는다(visibility) — 다른 모듈이
//     기준 단추의 위치(offsetParent·크기)를 읽어도 그대로 동작한다.
//   - 광고 제거 단추([data-noads-top])는 메뉴에 넣지 않고 ≡ 옆에 둔다(첫 화면에 잘 보이게, 12-02 규칙).
//   - 떠 있는 모음(과녁)·우편함 단추(corner/below)도 목록 안으로 모은다(absorb).
//   - 메뉴 안 단추에 빨간 점이 있으면 ≡ 에도 빨간 점.
//   - 안드로이드 뒤로 가기(window.appBack)·바깥 누르기·Esc 로 닫힌다.
//
// 설정: kkMenu.setup({
//   box: '.tools',                 // 접을 아이콘 줄(여러 화면이면 '|' 로 여러 개). 'parent:#mute' = 그 단추의 부모. 보이는 것마다 따로 ≡ 를 단다.
//   make: { at: 'tr', top: 10, side: 10 },   // box 가 없는 게임: 새 ≡ 를 모서리에 띄우고 absorb 한 단추만 넣는다.
//   items: '[data-kkib-open]|#b-sound|.kk-vib',   // box 대신: 이 단추들만 골라 목록으로(첫 단추 자리에 ≡)
//   absorb: '[data-kkx-open]|[data-kkib-open]',   // 목록으로 모을 떠 있는 단추
//   keep: '#hintBtn',              // box 안에 있어도 목록에 넣지 않고 줄에 남길 것(쓰지 않으면 광고 제거만)
//   stay: '.kk-vib|#mute',         // 눌러도 목록을 닫지 않는 켜기/끄기 단추(소리·진동)
//   theme: { panel, text, accent, line, font },
//   names: { '#mute': {ko:'소리', en:'Sound'} },  // 이름이 없는 단추에 붙일 이름
// })
(function () {
  'use strict';
  if (window.kkMenu) return;
  const L = (navigator.language || 'en').toLowerCase();
  const LANG = L.startsWith('ko') ? 'ko' : L.startsWith('ja') ? 'ja' : 'en';
  const T = { ko: { menu: '메뉴', close: '닫기' }, en: { menu: 'Menu', close: 'Close' }, ja: { menu: 'メニュー', close: '閉じる' } }[LANG];
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const DOT = '.kkx-dot,.kkib-dot,.kkat-dot,.dot,.badge-dot,[class*="-dot"],[data-dot]';
  let cfg = null;
  let openFor = null;   // 지금 펼친 box
  let veil = null;

  const split = (s) => String(s || '').split('|').map((x) => x.trim()).filter(Boolean);
  const all = (s) => { const out = []; for (let q of split(s)) { const up = q.startsWith('parent:'); if (up) q = q.slice(7); try { document.querySelectorAll(q).forEach((e) => { if (up) e = e.parentElement; if (e && out.indexOf(e) < 0) out.push(e); }); } catch (e) { /* */ } } return out; };
  const matches = (el, s) => split(s).some((q) => { try { return el.matches(q) || !!el.closest(q); } catch (e) { return false; } });
  const shown = (el) => { if (!el || !el.isConnected) return false; const cs = getComputedStyle(el); if (cs.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const pick = (o) => (o && typeof o === 'object' ? (o[LANG] || o.en || o.ko || '') : String(o || ''));

  function css() {
    if (document.getElementById('kkm-css')) return;
    const th = Object.assign({ panel: '#ffffff', text: '#222', accent: '#3a7', line: 'rgba(0,0,0,.1)', font: 'system-ui,-apple-system,sans-serif' }, cfg.theme || {});
    const s = document.createElement('style');
    s.id = 'kkm-css';
    s.textContent = `
.kkm-open{position:relative;overflow:visible!important}
.kkm-open svg{width:58%;height:58%;max-width:24px;max-height:24px;display:block;margin:auto;pointer-events:none}
.kkm-open .kkm-dot{position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:#ff3b30;box-shadow:0 0 0 2px #fff;pointer-events:none}
.kkm-corner{position:fixed;z-index:40;width:48px;height:48px;border-radius:50%;border:0;padding:0;background:${th.panel};color:${th.text};box-shadow:0 3px 10px rgba(0,0,0,.25);cursor:pointer}
.kkm-veil{position:fixed;inset:0;z-index:2147482980;background:rgba(0,0,0,.28);animation:kkmIn .14s ease-out}
.kkm-box.kkm-on{position:fixed!important;z-index:2147482990!important;display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;align-items:stretch!important;justify-content:flex-start!important;gap:6px!important;
  width:min(300px,calc(100vw - 24px))!important;max-width:none!important;min-width:0!important;height:auto!important;max-height:calc(100vh - var(--kkm-top,60px) - 16px)!important;overflow:auto!important;
  margin:0!important;padding:10px!important;box-sizing:border-box!important;background:${th.panel}!important;border-radius:18px!important;box-shadow:0 10px 30px rgba(0,0,0,.3)!important;border:0!important;
  top:var(--kkm-top,60px)!important;bottom:auto!important;left:var(--kkm-left,auto)!important;right:var(--kkm-right,auto)!important;transform:none!important;
  visibility:hidden!important;opacity:0!important;pointer-events:none!important;transition:opacity .14s ease-out}
.kkm-box.kkm-on.kkm-show{visibility:visible!important;opacity:1!important;pointer-events:auto!important}
.kkm-box.kkm-on>*{position:relative!important;inset:auto!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;transform:none!important;float:none!important;
  width:100%!important;max-width:none!important;min-width:0!important;height:auto!important;min-height:52px!important;margin:0!important;flex:none!important;order:0!important;
  align-items:center!important;justify-content:flex-start!important;gap:12px!important;padding:6px 14px!important;box-sizing:border-box!important;
  border:0!important;border-radius:14px!important;box-shadow:none!important;background:rgba(127,127,127,.12)!important;color:${th.text}!important;
  font:700 16px/1.25 ${th.font}!important;text-align:left!important;letter-spacing:0!important;text-transform:none!important;white-space:nowrap!important;overflow:hidden!important;cursor:pointer}
.kkm-box.kkm-on>*:not([hidden]):not([style*="display: none"]){display:flex!important}
.kkm-box.kkm-on>* svg{width:24px!important;height:24px!important;max-width:24px!important;max-height:24px!important;flex:none!important;margin:0!important}
.kkm-box.kkm-on>*>i:empty:not([class*="dot"]){display:none!important}
.kkm-box.kkm-on>* img{width:26px!important;height:26px!important;flex:none!important;margin:0!important;object-fit:contain}
.kkm-box.kkm-on>[data-kkm-label]::after{content:attr(data-kkm-label);position:static!important;inset:auto!important;width:auto!important;height:auto!important;transform:none!important;background:none!important;border:0!important;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;font:700 16px/1.25 ${th.font}}
.kkm-box.kkm-on>* .kkx-dot,.kkm-box.kkm-on>* .kkib-dot{position:static!important;order:9;margin-left:auto!important;flex:none}
.kkm-bar{display:inline-flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center;gap:8px;flex:none;margin:0;padding:0;background:none;border:0}
.kkm-keep{position:relative!important;inset:auto!important;top:auto!important;left:auto!important;right:auto!important;bottom:auto!important;z-index:auto!important;transform:none!important;margin:0!important;flex:none!important}
@keyframes kkmIn{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.kkm-box.kkm-on,.kkm-veil{transition:none;animation:none}}`;
    document.head.appendChild(s);
  }

  // 메뉴 안 각 단추에 보일 이름을 단다. 글자가 없거나 그림 글자(이모지) 한두 개뿐이면 aria-label 을 뒤에 붙인다.
  function label(box) {
    for (const el of box.children) {
      if (el.classList.contains('kkm-open')) continue;
      let name = '';
      for (const sel in (cfg.names || {})) { try { if (el.matches(sel)) name = pick(cfg.names[sel]); } catch (e) { /* */ } }
      name = name || el.getAttribute('aria-label') || el.title || '';
      const txt = (el.innerText || el.textContent || '').trim();
      const iconOnly = !txt || [...txt].length <= 3;
      if (name && iconOnly) el.setAttribute('data-kkm-label', name);
      else el.removeAttribute('data-kkm-label');
    }
  }
  function hasDot(box) {
    for (const d of box.querySelectorAll(DOT)) {
      const btn = d.closest('button,[role=button],a') || d;
      if (btn.classList.contains('kkm-open')) continue;
      const cs = getComputedStyle(d);
      if (cs.display !== 'none' && getComputedStyle(btn).display !== 'none' && d.getBoundingClientRect().width > 0) return true;
    }
    return false;
  }
  function anyItem(box) {
    for (const el of box.children) if (!el.classList.contains('kkm-open') && getComputedStyle(el).display !== 'none') return true;
    return false;
  }

  function place(box, btn) {
    const r = btn.getBoundingClientRect();
    const vw = innerWidth;
    box.style.setProperty('--kkm-top', Math.round(Math.max(8, r.bottom + 8)) + 'px');
    // 목록 너비(CSS 와 같은 식)로 왼쪽 끝을 정해 화면 안에 둔다: 오른쪽 단추면 오른쪽 끝을 맞추고, 넘치면 밀어 넣는다.
    const w = Math.min(300, vw - 24);
    let left = r.left + r.width / 2 > vw / 2 ? r.right - w : r.left;
    left = Math.max(12, Math.min(vw - w - 12, left));
    box.style.setProperty('--kkm-left', Math.round(left) + 'px');
    box.style.setProperty('--kkm-right', 'auto');
  }
  function open(box) {
    if (openFor) close();
    const btn = box._kkmBtn;
    if (!btn) return;
    label(box);
    place(box, btn);
    veil = document.createElement('div');
    veil.className = 'kkm-veil';
    veil.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); close(); });
    document.body.appendChild(veil);
    box.classList.add('kkm-show');
    btn.setAttribute('aria-expanded', 'true');
    openFor = box;
  }
  function close() {
    if (!openFor) return false;
    openFor.classList.remove('kkm-show');
    if (openFor._kkmBtn) openFor._kkmBtn.setAttribute('aria-expanded', 'false');
    openFor = null;
    if (veil) { veil.remove(); veil = null; }
    return true;
  }

  function makeBtn(box, like) {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', T.menu);
    b.setAttribute('aria-haspopup', 'true');
    b.setAttribute('aria-expanded', 'false');
    b.title = T.menu;
    b.innerHTML = ICON;
    if (like) {
      // 줄에 있던 단추와 같은 모양(클래스·크기)으로
      b.className = (cfg.cls || like.className.split(/\s+/).filter((c) => c && !/^(kk-vib|on|off|active|muted|kkib-btn|kkx-btn|kkx-corner|kkm-keep|kkm-open)$/.test(c)).join(' ')) + ' kkm-open';
      const r = like.getBoundingClientRect();
      if (r.width > 0 && !cfg.cls) { b.style.width = Math.round(Math.max(r.width, 40)) + 'px'; b.style.height = Math.round(Math.max(r.height, 40)) + 'px'; b.style.padding = '0'; b.style.flex = 'none'; b.style.minWidth = '0'; }
    } else b.className = 'kkm-open kkm-corner';
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (openFor === box) close(); else open(box); });
    b._kkmBox = box;
    box._kkmBtn = b;
    return b;
  }

  function firstLike(box) {
    for (const el of box.children) if (!el.classList.contains('kkm-open') && el.matches('button,[role=button],a') && shown(el)) return el;
    return box.querySelector('button');
  }

  // 줄(box) 하나를 메뉴로 바꾼다.
  function adopt(box) {
    const like = firstLike(box);
    if (!like) return false;
    const b = makeBtn(box, like);
    // ≡ 와 줄에 남길 단추(광고 제거 등)를 한 칸(.kkm-bar)에 — 격자 머리줄에서도 칸 하나만 쓴다.
    const bar = document.createElement('span');
    bar.className = 'kkm-bar';
    bar.appendChild(b);
    box.insertAdjacentElement('beforebegin', bar);
    box._kkmBar = bar;
    box.classList.add('kkm-box', 'kkm-on');
    box.setAttribute('role', 'menu');
    return true;
  }
  let made = null;   // make 방식: 새로 만든 box
  function makeBox() {
    if (made && made.isConnected) return made;
    made = document.createElement('div');
    made.className = 'kkm-box kkm-on';
    made.setAttribute('role', 'menu');
    document.body.appendChild(made);
    const b = makeBtn(made, null);
    const m = cfg.make || {};
    const at = m.at || 'tr';
    const ins = (v) => `calc(${v}px + env(safe-area-inset-${at[0] === 't' ? 'top' : 'bottom'}, 0px))`;
    const side = (v) => `calc(${v}px + env(safe-area-inset-${at[1] === 'l' ? 'left' : 'right'}, 0px))`;
    b.style[at[0] === 't' ? 'top' : 'bottom'] = ins(m.top != null ? m.top : 10);
    b.style[at[1] === 'l' ? 'left' : 'right'] = side(m.side != null ? m.side : 10);
    document.body.appendChild(b);
    return made;
  }

  // items 방식: 머리줄에 제목 등이 섞여 있어 줄째로 접을 수 없는 게임. 고른 단추만 새 목록으로 옮기고
  // 첫 단추가 있던 자리에 ≡ 를 둔다. 게임이 머리줄을 다시 그리면 새 단추를 다시 옮기고 옛 것은 버린다.
  let ibox = null;
  function itemsBox() {
    const loose = all(cfg.items).filter((e) => !e.closest('.kkm-box') && !e.closest('.kkm-bar') && !e.classList.contains('kkm-open'));
    if (!ibox) {
      ibox = document.createElement('div');
      ibox.className = 'kkm-box kkm-on';
      ibox.setAttribute('role', 'menu');
    }
    if (!ibox.isConnected) document.body.appendChild(ibox);
    // 머리줄이 다시 그려져 원래 자리가 사라진 옛 단추는 버린다(새 단추가 대신 들어온다)
    for (const el of [...ibox.children]) if (el._kkmFrom && !el._kkmFrom.isConnected) el.remove();
    const first = loose.find((e) => shown(e));
    let bar = ibox._kkmBar;
    // ≡ 자리는 처음 정한 곳(머리줄)을 지킨다. 머리줄이 다시 그려져 ≡ 가 떨어져 나갔을 때만 새 첫 단추 앞으로.
    if (first && (!bar || !bar.isConnected)) {
      if (!ibox._kkmBtn) makeBtn(ibox, first);
      if (!bar) { bar = document.createElement('span'); bar.className = 'kkm-bar'; bar.appendChild(ibox._kkmBtn); ibox._kkmBar = bar; }
      first.insertAdjacentElement('beforebegin', bar);
    }
    if (!bar || !bar.isConnected) return null;
    for (const el of loose) { el._kkmFrom = el.parentElement; ibox.appendChild(el); }
    return ibox;
  }

  function sync() {
    if (!cfg) return;
    let boxes = [];
    if (cfg.items) { const b = itemsBox(); if (b) boxes.push(b); }
    if (cfg.box) {
      for (const box of all(cfg.box)) {
        if (box.classList.contains('kkm-on') && box._kkmBtn && box._kkmBtn.isConnected) { boxes.push(box); continue; }
        if (!box.isConnected || (getComputedStyle(box).display === 'none')) continue;
        if (adopt(box)) boxes.push(box);
      }
    }
    if (cfg.make) boxes.push(makeBox());
    if (!boxes.length) return;
    // 지금 보이는 ≡ 의 box(여러 화면이면 보이는 것)
    const target = boxes.find((b) => b._kkmBtn && shown(b._kkmBtn)) || boxes[0];
    // 떠 있는 단추를 목록으로
    for (const el of all(cfg.absorb)) {
      if (el.closest('.kkm-box') === target || el.classList.contains('kkm-open')) continue;
      if (el.closest('.kkm-box')) continue;   // 다른 화면의 메뉴에 이미 들어감
      target.appendChild(el);
    }
    // box 안 단추 중 줄에 남길 것(광고 제거 + keep)은 ≡ 바로 뒤로
    for (const box of boxes) {
      const btn = box._kkmBtn;
      if (!btn) continue;
      const keep = [...box.querySelectorAll('[data-noads-top]')].concat(cfg.keep ? all(cfg.keep).filter((e) => box.contains(e)) : []);
      if (box._kkmBar) box._kkmBar.querySelectorAll('.kkm-keep').forEach((k) => { if (keep.indexOf(k) < 0) keep.push(k); });
      if (!cfg.make && box === target) for (const k of all('[data-noads-top]')) if (!k.closest('.kkm-box') && !k.closest('.kkm-bar') && keep.indexOf(k) < 0) keep.push(k);
      // 머리줄을 다시 그리는 게임은 noads.js 가 그때마다 광고 제거 단추를 새로 만든다. 줄에는 하나만 남긴다.
      const ads = keep.filter((k) => k.hasAttribute('data-noads-top'));
      for (const k of ads.slice(1)) { keep.splice(keep.indexOf(k), 1); k.remove(); }
      for (const k of keep) {
        if (box === made) { k.classList.add('kkm-keep'); continue; }
        const bar = box._kkmBar;
        if (!bar) continue;
        if (k.parentElement !== bar) { k.classList.add('kkm-keep'); bar.appendChild(k); }
        // 다른 모듈이 기준 단추 크기로 정한 너비·높이를 ≡ 크기로 맞춘다
        const w = btn.style.width, h = btn.style.height;
        if (w && k.style.getPropertyValue('width') !== w) { k.style.setProperty('width', w, 'important'); k.style.setProperty('height', h, 'important'); k.style.setProperty('min-width', '0', 'important'); k.style.setProperty('padding', '0', 'important'); }
      }
      // ≡ 표시: 목록에 보일 것이 있을 때만, 빨간 점
      const any = anyItem(box);
      btn.style.display = any ? '' : 'none';
      let d = btn.querySelector('.kkm-dot');
      const dot = any && hasDot(box);
      if (dot && !d) { d = document.createElement('i'); d.className = 'kkm-dot'; btn.appendChild(d); }
      if (!dot && d) d.remove();
      if (openFor === box) { label(box); place(box, btn); }
      if (!btn.isConnected || !shown(btn)) { if (openFor === box) close(); }
    }
  }

  // 안드로이드 뒤로 가기(원스토어 onBackPressed·앱의 appBack): 목록이 열려 있으면 목록만 닫는다.
  // 게임이 나중에 appBack 을 새로 정해도 다시 감싼다.
  function wrapBack() {
    const cur = window.appBack;
    if (cur && cur._kkm) return;
    const w = function () { if (close()) return true; return typeof cur === 'function' ? cur.apply(this, arguments) : false; };
    w._kkm = true;
    window.appBack = w;
  }
  let queued = false;
  function later() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; try { sync(); wrapBack(); } catch (e) { /* */ } }, 120);
  }

  // 목록 안 단추를 누르면 그 단추가 할 일을 한 뒤 목록을 닫는다(켜기/끄기 단추는 열어 둔다).
  window.addEventListener('click', (e) => {
    if (!openFor) return;
    const t = e.target;
    if (!t || !t.closest) return;
    const box = t.closest('.kkm-box');
    if (box !== openFor) return;
    const item = [...box.children].find((c) => c.contains(t));
    if (!item) return;
    if (cfg && cfg.stay && matches(item, cfg.stay)) { setTimeout(() => label(box), 60); return; }
    setTimeout(close, 0);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openFor) { close(); } });

  window.kkMenu = {
    setup(c) {
      cfg = Object.assign({ absorb: '[data-kkx-open].kkx-corner|[data-kkib-open].kkib-corner', stay: '.kk-vib' }, c || {});
      const hs = document.querySelector('script[src*="haptics.js"]');
      if (hs && hs.dataset.sound) cfg.stay = cfg.stay + '|' + hs.dataset.sound;
      css();
      // 안드로이드 뒤로 가기: 목록이 열려 있으면 목록만 닫는다.
      wrapBack();
      try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* */ }
      window.addEventListener('resize', () => { later(); if (openFor) close(); });
      setInterval(later, 700);
      later();
    },
    open() { const b = document.querySelector('.kkm-box.kkm-on'); if (b) open(b); },
    close,
    get isOpen() { return !!openFor; },
  };
})();

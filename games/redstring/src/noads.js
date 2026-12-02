// 광고 제거(한 번 사면 영구) 공용 처리. 게임 폴더 src/noads.js 로 복사해 쓴다(원본: AppFactory/shared/iap/noads.js).
// window.kkNoAds
//   owned()        산 적 있으면 true(이 기기에 저장, 앱 시작 때 스토어 기록으로 다시 맞춤)
//   available()    지금 이 화면에서 살 수 있는지(원스토어 앱·Play 앱·iOS 앱 안에서만, 일반 브라우저는 false)
//   price()        스토어가 알려 준 가격 글자(못 받았으면 '')
//   canRestore()   따로 '구매 복원' 단추가 필요한지(Play·iOS). 원스토어는 사기 단추가 이미 산 것을 알아서 복원한다.
//   buy(cb)        cb('ok' | 'restored' | 'cancel' | 'pending' | 'fail')
//   restore(cb)    cb('restored' | 'none' | 'fail')
//   onChange(f)    산 상태나 가격이 바뀌면 f(owned)
// 네이티브(Play IapBridge.java, iOS IapBridge.swift)는 window.KKIAP { available, price, buy, restore, sync } 를 주고,
// 결과는 window.kkNoAds._done(kind, status), 산 상태는 window.kkNoAds._set(bool), 가격은 _price(str) 로 알린다.
// 원스토어 웹은 index.html 의 원스토어 스크립트가 kkNoAds._provider({ buy, price }) 로 등록한다.
(function () {
  if (window.kkNoAds) return;
  // 웹(원스토어)은 모든 게임이 같은 주소(github.io)를 써서 저장소를 함께 쓰므로 게임마다 따로 저장한다.
  const me = document.currentScript;
  const game = (me && me.dataset.game) || (location.pathname.split('/').filter(Boolean).slice(-2, -1)[0] || 'game');
  const KEY = 'kk-noads-v1:' + game;
  // 보상형(2배·3배)을 광고 없이 주는 게임만 data-rewards="1" 을 단다(층층·Nitro). 나머지는 '중간 광고 없음'만 말한다.
  const REWARDS = !!(me && me.dataset.rewards === '1');
  const subs = [];
  let owned = false;
  try { owned = localStorage.getItem(KEY) === '1'; } catch (e) { /* 저장소가 막혀도 진행 */ }
  let web = null; // 원스토어 웹 제공자
  let priceText = '';
  const waiting = { buy: null, restore: null };
  const native = () => (window.KKIAP && typeof window.KKIAP.buy === 'function' ? window.KKIAP : null);
  const tell = () => subs.slice().forEach((f) => { try { f(owned); } catch (e) { /* */ } });
  function set(v) {
    v = !!v;
    if (v === owned) return;
    owned = v;
    try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* */ }
    tell();
  }
  function finish(kind, status) {
    const cb = waiting[kind];
    waiting[kind] = null;
    if (status === 'ok' || status === 'restored') set(true);
    if (cb) { try { cb(status); } catch (e) { /* */ } }
  }
  window.kkNoAds = {
    owned: () => owned,
    available() {
      const n = native();
      if (n) { try { return !!n.available(); } catch (e) { return false; } }
      return !!web;
    },
    price() {
      const n = native();
      if (n) { try { return String(n.price() || priceText || ''); } catch (e) { return priceText; } }
      return priceText;
    },
    canRestore: () => !!native(),
    buy(cb) {
      if (owned) { if (cb) cb('restored'); return; }
      if (waiting.buy) return; // 이미 결제 창이 떠 있음
      waiting.buy = cb || null;
      const n = native();
      try {
        if (n) { n.buy(); return; }
        if (web) { web.buy((s) => finish('buy', s)); return; }
      } catch (e) { /* 아래 */ }
      finish('buy', 'fail');
    },
    restore(cb) {
      if (waiting.restore) return;
      waiting.restore = cb || null;
      const n = native();
      try { if (n) { n.restore(); return; } } catch (e) { /* */ }
      finish('restore', owned ? 'restored' : 'none');
    },
    onChange(f) { if (typeof f === 'function') subs.push(f); },
    _set: set,
    _done: finish,
    _price(p, cur) {
      p = String(p || '');
      // 원스토어는 숫자만 줄 수 있다 → 통화 기호를 붙인다.
      if (/^\d+(\.\d+)?$/.test(p)) {
        try { p = new Intl.NumberFormat(navigator.language || 'ko-KR', { style: 'currency', currency: cur || 'KRW', maximumFractionDigits: cur && cur !== 'KRW' ? 2 : 0 }).format(Number(p)); } catch (e) { /* 그대로 */ }
      }
      priceText = p;
      tell();
    },
    _provider(p) { web = p || null; tell(); },
    mount,
  };

  // ── 상점에 넣는 '광고 제거' 칸. 게임이 kkNoAds.mount(빈 요소, { lang: 'ko'|'en'|'ja' }) 로 부른다.
  // 모양은 게임 CSS 가 .kkna, .kkna-row, .kkna-tx, .kkna-buy, .kkna-foot, .kkna-restore, .kkna-msg 로 꾸민다.
  const TEXT = {
    ko: { title: '광고 제거', desc: '중간 광고가 사라지고, 2·3배 보상을 광고 없이 바로 받아요. 한 번 사면 계속 유지돼요.',
      desc0: '게임 중간에 나오는 광고가 사라져요. 한 번 사면 계속 유지돼요.', open: '🚫 광고 제거', close: '닫기',
      done: '✓ 구매함', doneDesc: '고마워요! 이제 광고 없이 즐길 수 있어요.', buy: '구매', restore: '구매 복원', tip: '이미 샀다면 같은 단추를 누르면 복원돼요.', keep: '구매는 Google Play·App Store 계정에 남아요. 앱을 지웠다 다시 설치해도 “구매 복원”으로 되찾을 수 있어요.',
      ok: '광고를 제거했어요. 고마워요!', restored: '구매를 복원했어요.', none: '복원할 구매 내역이 없어요.', pending: '결제를 확인하고 있어요. 끝나면 광고가 사라져요.',
      fail: '결제를 마치지 못했어요. 잠시 후 다시 해 주세요.', cancel: '' },
    en: { title: 'Remove ads', desc: 'No more ads between games, and 2×/3× rewards come instantly without watching an ad. Buy once, keep it forever.',
      desc0: 'No more ads between games. Buy once, keep it forever.', open: '🚫 No Ads', close: 'Close',
      done: '✓ Purchased', doneDesc: 'Thank you! Enjoy the game ad-free.', buy: 'Buy', restore: 'Restore purchase', tip: 'Already bought it? Tap the same button to restore.', keep: 'Your purchase is saved to your Google Play / App Store account. If you reinstall, use Restore purchase to get it back.',
      ok: 'Ads removed. Thank you!', restored: 'Purchase restored.', none: 'No purchase to restore.', pending: 'Payment is being confirmed. Ads will go away once it completes.',
      fail: 'The purchase did not go through. Please try again later.', cancel: '' },
    ja: { title: '広告を削除', desc: 'ゲームの​合間の​広告が​なくなり、​2〜3倍の​ごほうびも​広告なしで​すぐに​もらえます。​一度​買えば​ずっと​有効です。',
      desc0: 'ゲームの​合間の​広告が​なくなります。​一度​買えば​ずっと​有効です。', open: '🚫 広告なし', close: '閉じる',
      done: '✓ 購入済み', doneDesc: 'ありがとうございます！​広告なしで​お楽しみください。', buy: '購入', restore: '購入を復元', tip: 'すでに​購入済みなら、​同じ​ボタンで​復元できます。', keep: '購入は​Google Play・​App Storeの​アカウントに​保存されます。​再インストールしても​「購入を復元」で​戻せます。',
      ok: '広告を削除しました。ありがとうございます！', restored: '購入を復元しました。', none: '復元できる購入がありません。', pending: '支払いを​確認しています。​完了すると​広告が​なくなります。',
      fail: '購入を​完了できませんでした。​しばらくしてから​もう一度​お試しください。', cancel: '' },
  };
  const boxes = [];
  let busy = '';
  let note = '';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function paint(box) {
    const el = box.el;
    const t = TEXT[box.lang] || TEXT.en;
    const api = window.kkNoAds;
    if (!owned && !api.available()) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    const btn = owned ? `<button class="kkna-buy ${box.buyClass || ''}" disabled>${esc(t.done)}</button>`
      : `<button class="kkna-buy ${box.buyClass || ''}" data-kkna="buy" ${busy ? 'disabled' : ''}>${busy === 'buy' ? '…' : esc(api.price() || t.buy)}</button>`;
    const foot = owned ? '' : api.canRestore()
      ? `<button class="kkna-restore" data-kkna="restore" ${busy ? 'disabled' : ''}>${busy === 'restore' ? '…' : esc(t.restore)}</button>`
      : `<small class="kkna-tip">${esc(t.tip)}</small>`;
    el.innerHTML = `<div class="kkna-row"><div class="kkna-tx"><b>${esc(t.title)}</b><small>${esc(owned ? t.doneDesc : (REWARDS ? t.desc : t.desc0))}</small></div>${btn}</div>`
      + (foot || note ? `<div class="kkna-foot">${foot}${note ? `<span class="kkna-msg">${esc(note)}</span>` : ''}</div>` : '')
      + (!owned && api.canRestore() ? `<small class="kkna-keep" style="display:block;margin-top:6px;font-size:11.5px;opacity:.7;line-height:1.4">${esc(t.keep)}</small>` : '');
  }
  function paintAll() {
    for (let i = boxes.length - 1; i >= 0; i -= 1) {
      if (!boxes[i].el.isConnected) boxes.splice(i, 1);
      else paint(boxes[i]);
    }
  }
  subs.push(paintAll);
  function mount(el, opts) {
    if (!el) return;
    opts = opts || {};
    const old = boxes.find((b) => b.el === el);
    const box = old || { el };
    box.lang = opts.lang || 'en';
    try { el.setAttribute('lang', box.lang); } catch (e) { /* 무시 */ }
    box.buyClass = opts.buyClass || '';
    if (!old) {
      boxes.push(box);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kkna]');
        if (!b || b.disabled) return;
        e.stopPropagation();
        const kind = b.dataset.kkna;
        const t = TEXT[box.lang] || TEXT.en;
        busy = kind;
        note = '';
        paintAll();
        const end = (status) => { busy = ''; note = t[status] || ''; paintAll(); if (opts.onResult) opts.onResult(status); };
        if (kind === 'buy') window.kkNoAds.buy(end);
        else window.kkNoAds.restore(end);
      });
    }
    note = '';
    paint(box);
  }
  // ── 상점이 없는 게임용: '광고 제거' 단추와 창.
  // 게임 화면의 [data-noads-open] 단추(없으면 랭킹 단추 [data-rank-open] 옆에 자동으로 만든 단추)를 누르면 창이 뜬다.
  // 살 수 있을 때(앱 안 + 스토어에 상품 있음)만 보이고, 이미 샀으면 숨긴다. 일반 브라우저에서는 안 보인다.
  // 게임이 일본어를 지원할 때만(script data-langs="ko,en,ja") 일본어. 아니면 게임처럼 영어로 맞춘다.
  const LANGS = ((me && me.dataset.langs) || 'ko,en').split(',');
  const LANG = (() => { const l = (navigator.language || 'en').toLowerCase(); return l.startsWith('ko') ? 'ko' : (l.startsWith('ja') && LANGS.indexOf('ja') >= 0) ? 'ja' : 'en'; })();
  const CSS = `
.kkns{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5);font-family:system-ui,-apple-system,sans-serif}
.kkns-card{width:min(380px,100%);background:#fffdf8;color:#2b2622;border-radius:18px;padding:16px 16px 12px;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.kkns .kkna-row{display:flex;align-items:center;gap:12px}
.kkns .kkna-tx{flex:1;min-width:0}
.kkns .kkna-tx b{display:block;font-size:18px;font-weight:900}
.kkns .kkna-tx small{display:block;font-size:13px;opacity:.75;margin-top:4px;line-height:1.4;text-wrap:pretty}
.kkns .kkna-buy{flex:none;min-width:88px;min-height:44px;padding:0 14px;border:0;border-radius:12px;background:#ff5a7a;color:#fff;font-weight:900;font-size:15px}
.kkns .kkna-buy:disabled{background:#eee6dc;color:#2b2622}
.kkns .kkna-foot{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px}
.kkns .kkna-restore{min-height:34px;padding:0 4px;border:0;background:none;color:#3a6fd8;font-size:14px;font-weight:800;text-decoration:underline}
.kkns .kkna-tip,.kkns .kkna-msg{font-size:12px;opacity:.8}
.kkns .kkna-msg{opacity:1;font-weight:800;color:#d23a5a}
.kkns-close{display:block;width:100%;min-height:42px;margin-top:12px;border:0;border-radius:12px;background:#eee6dc;color:#2b2622;font-size:15px;font-weight:800}
.kkna small,.kkna-tip,.kkna-msg{text-wrap:pretty}
.kkna[lang=ko] small,.kkna[lang=ko] .kkna-tip,.kkna[lang=ko] .kkna-msg{word-break:keep-all}
.kkna[lang=ja] small,.kkna[lang=ja] .kkna-tip,.kkna[lang=ja] .kkna-msg{word-break:keep-all;overflow-wrap:anywhere}
.kkns .kkna[lang=ja] .kkna-tx small,.kkns .kkna[lang=ja] small{word-break:keep-all!important;overflow-wrap:anywhere}
.kkns .kkna[lang=ko] .kkna-tx small,.kkns .kkna[lang=ko] small{word-break:keep-all!important}
[data-noads-top] svg text{stroke:none!important;stroke-width:0!important}
[data-noads-open][hidden]{display:none!important}`;
  function openSheet(lang) {
    lang = TEXT[lang] ? lang : LANG;
    if (!document.getElementById('kkns-css')) {
      const st = document.createElement('style');
      st.id = 'kkns-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const old = document.querySelector('.kkns');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.className = 'kkns';
    wrap.innerHTML = `<div class="kkns-card" role="dialog" aria-modal="true"><div class="kkna"></div><button class="kkns-close" type="button">${esc(TEXT[lang].close)}</button></div>`;
    const close = () => wrap.remove();
    wrap.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === wrap || e.target.closest('.kkns-close')) close(); });
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup'].forEach((ev) => wrap.addEventListener(ev, (e) => e.stopPropagation()));
    document.body.appendChild(wrap);
    mount(wrap.querySelector('.kkna'), { lang });
  }
  window.kkNoAds.open = openSheet;
  const AUTO = 'data-noads-auto';
  function showOpeners() {
    const on = !owned && window.kkNoAds.available();
    document.querySelectorAll('[data-noads-open]').forEach((b) => { b.hidden = !on; });
  }
  // 첫 화면 위쪽 아이콘 줄(소리·진동 단추 옆)에 'AD 금지' 아이콘 단추. 기준 단추는 script 의 data-noads-near(기본 .kk-vib).
  const NEAR = (me && me.dataset.noadsNear) || '.kk-vib';
  const WHERE = (me && me.dataset.noadsWhere) || 'afterend';  // 진동 단추 뒤(앞에 넣으면 진동 단추가 다시 생기는 게임이 있다)
  const ICON = '<svg viewBox="0 0 24 24" width="64%" height="64%" aria-hidden="true" style="display:block;margin:auto;pointer-events:none">'
    + '<text x="12" y="15.3" text-anchor="middle" font-size="8.6" font-weight="900" fill="currentColor" stroke="none" font-family="system-ui,-apple-system,sans-serif">AD</text>'
    + '<circle cx="12" cy="12" r="9.6" fill="none" stroke="#ff4d5e" stroke-width="2.3"/>'
    + '<line x1="5.2" y1="18.8" x2="18.8" y2="5.2" stroke="#ff4d5e" stroke-width="2.3"/></svg>';
  // 기준 단추: data-noads-near 를 '|' 로 여러 개 줄 수 있다. 기본은 진동 단추, 없으면(아이폰) 소리 단추(haptics.js 의 data-sound).
  function anchorEl() {
    const hs = document.querySelector('script[src*="haptics.js"]');
    const list = ((me && me.dataset.noadsNear) || ('.kk-vib' + (hs && hs.dataset.sound ? '|' + hs.dataset.sound : ''))).split('|');
    for (const sel of list) { try { const a = document.querySelector(sel.trim()); if (a) return a; } catch (e) { /* */ } }
    return null;
  }
  // where="below": 기준 단추 바로 아래에 떠 있는 단추(머리줄에 자리가 없는 게임).
  function placeBelow(b, a) {
    const r = a.getBoundingClientRect();
    const vis = !!a.offsetParent && r.width > 0;
    b.style.display = vis ? '' : 'none';
    if (!vis) return;
    b.style.position = 'fixed';
    b.style.top = Math.round(r.bottom + 8) + 'px';
    b.style.left = Math.round(r.left + (r.width - parseFloat(b.style.width || r.width)) / 2) + 'px';
    b.style.zIndex = '20';
  }
  function addTopIcon() {
    const a = anchorEl();
    let b = document.querySelector('[data-noads-top]');
    if (b) { if (WHERE === 'below' && a) placeBelow(b, a); return; }
    if (!a) return;
    b = document.createElement('button');
    b.type = 'button';
    b.className = (me && me.dataset.noadsClass) || (a.className.split(/\s+/).filter(function (c) { return c && c !== 'kk-vib'; })[0] || '');
    b.setAttribute('data-noads-open', '');
    b.setAttribute('data-noads-top', '');
    b.setAttribute(AUTO, '');
    b.setAttribute('aria-label', TEXT[LANG].title);
    b.title = TEXT[LANG].title;
    b.innerHTML = ICON;
    const r = a.getBoundingClientRect();
    if (r.width > 0) { b.style.width = Math.round(r.width) + 'px'; b.style.height = Math.round(r.height) + 'px'; b.style.padding = '0'; b.style.flex = 'none'; }
    if (WHERE === 'below') { document.body.appendChild(b); placeBelow(b, a); window.addEventListener('resize', later); }
    else a.insertAdjacentElement(WHERE, b);
  }
  function addOpeners() {
    if (!owned && window.kkNoAds.available()) addTopIcon();
    if (document.querySelector('[data-noads-open]:not([' + AUTO + '])') || !window.kkNoAds.available() || owned) { showOpeners(); return; }
    document.querySelectorAll('button[data-rank-open]').forEach((r) => {
      const n = r.nextElementSibling;
      if (n && n.hasAttribute(AUTO)) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = r.className;
      b.setAttribute('style', r.getAttribute('style') || '');
      b.setAttribute('data-noads-open', '');
      b.setAttribute(AUTO, '');
      b.textContent = TEXT[LANG].open;
      b.style.whiteSpace = 'nowrap';
      r.insertAdjacentElement('afterend', b);
    });
    showOpeners();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-noads-open]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    openSheet(b.dataset.lang || LANG);
  }, true);
  let queued = false;
  const later = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; addOpeners(); }, 60); };
  subs.push(later);
  const watch = () => { try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* */ } later(); };
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);

  // 네이티브 앱: 앱이 먼저 읽어 둔 구매 기록·가격을 다시 보내 달라고 한다.
  try { const n = native(); if (n && typeof n.sync === 'function') n.sync(); } catch (e) { /* */ }
})();

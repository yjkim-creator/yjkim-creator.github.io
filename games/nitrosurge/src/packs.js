// 재화·힌트 묶음(소모성)과 첫 구매 꾸러미 — 웹 게임 공용. 원본: AppFactory/shared/iap/packs.js
// 네이티브(Play IapBridge.java, iOS IapBridge.swift)의 window.KKIAP { packs, packBuy, packAck } 를 쓴다.
// 일반 브라우저·원스토어에서는 아무것도 보이지 않는다(available() 가 false).
//
// 게임 쪽 쓰는 법(noads.js 다음에 이 파일을 넣고):
//   kkPacks.setup({
//     unit: { ko: '별', en: 'stars', ja: '星' }, icon: '⭐', kind: 'currency' | 'hint',
//     items: [{ id: 'pack_s', amount: 120 }, { id: 'pack_m', amount: 600, tag: '+10%' }, ...],
//     starter: { id: 'starter', amount: 800 },          // 없으면 생략. 광고 제거가 함께 들어 있다.
//     grant(amount, id) { 재화 += amount; 저장 },        // 반드시 저장까지 끝낸 뒤 돌아온다
//   });
//   items 의 한 줄에 name/desc {ko,en,ja}·icon·hide() 를 주면 '바로 받는 상품'(차·영구 효과 등)으로 보인다(amount 는 1 이상, grant(amount, id) 에서 id 로 나눈다).
//   kkPacks.open()  → 사기 창.  kkPacks.available() → 살 수 있는지(단추를 보일지).
// 결제 → 네이티브가 _grant(id, 거래번호) → grant() 로 재화를 주고 거래번호를 기록 → packAck 로 스토어에 '줬음' 알림.
// 같은 거래번호가 다시 와도(앱이 꺼졌다 켜짐) 한 번만 준다.
(function () {
  'use strict';
  if (window.kkPacks) return;
  const me = document.currentScript;
  const game = (me && me.dataset.game) || (location.pathname.split('/').filter(Boolean).slice(-2, -1)[0] || 'game');
  const LANGS = ((me && me.dataset.langs) || 'ko,en').split(',');
  const LANG = (() => { const l = (navigator.language || 'en').toLowerCase(); return l.startsWith('ko') ? 'ko' : (l.startsWith('ja') && LANGS.indexOf('ja') >= 0) ? 'ja' : 'en'; })();
  const native = () => (window.KKIAP && typeof window.KKIAP.packBuy === 'function' ? window.KKIAP : null);
  const KEY = 'kkpacks:' + game;

  // 받침이 있으면 '은', 없으면 '는'
  const eun = (w) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '은' : '는'; };
  const TEXT = {
    ko: {
      title: (u) => u + ' 상점', starter: '첫 구매 꾸러미', starterDesc: (n, u) => `광고 제거 + ${u} ${n}개. 한 번만 살 수 있어요.`,
      bonus: '덤', close: '닫기', have: (f, b, u) => `오늘 무료 ${f}개 · 산 ${u} ${b}개 남음 (무료는 매일 다시 채워져요)`, ok: (n, u) => `${u} ${n}개를 받았어요. 고마워요!`, okItem: (n) => `${n} 완료! 고마워요!`, perm: '바로 받기·2배 같은 영구 상품은 같은 계정으로 다시 설치하면 자동으로 돌아와요.', pending: '결제를 확인하고 있어요. 끝나면 바로 들어와요.',
      fail: '결제를 마치지 못했어요. 잠시 후 다시 해 주세요.', busy: '…',
      ad: (u) => `광고 보고 ${u} 1개 받기`, adDesc: (n) => `오늘 ${n}번 더 받을 수 있어요`, adBtn: '광고 보기', adOk: (u) => `${u} 1개를 받았어요!`, adFail: '광고를 끝까지 봐야 받을 수 있어요.',
      keep: (u) => `${u}${eun(u)} 이 기기에만 저장돼요. 앱을 지우거나 기기를 바꾸면 남은 ${u}${eun(u)} 되찾을 수 없어요. 광고 제거(꾸러미 포함)는 “구매 복원”으로 되찾을 수 있어요.`,
    },
    en: {
      title: (u) => u.charAt(0).toUpperCase() + u.slice(1) + ' shop', starter: 'Starter pack', starterDesc: (n, u) => `Remove ads + ${n} ${u}. One time only.`,
      bonus: 'bonus', close: 'Close', have: (f, b, u) => `Free today: ${f} · Bought ${u}: ${b} (free ones refill every day)`, ok: (n, u) => `You got ${n} ${u}. Thank you!`, okItem: (n) => `${n}: done. Thank you!`, perm: 'Permanent items (cars, 2x coins) come back automatically when you reinstall with the same account.', pending: 'Payment is being confirmed. It will arrive once it completes.',
      fail: 'The purchase did not go through. Please try again later.', busy: '…',
      ad: (u) => `Watch an ad for 1 more`, adDesc: (n) => `${n} more today`, adBtn: 'Watch', adOk: (u) => `You got 1 more!`, adFail: 'Watch the whole ad to get it.',
      keep: (u) => `${u.charAt(0).toUpperCase() + u.slice(1)} are saved on this device only. If you delete the app or change devices, remaining ${u} cannot be recovered. Remove ads (including the starter pack) can be recovered with Restore purchase.`,
    },
    ja: {
      title: (u) => u + 'ショップ', starter: 'はじめてパック', starterDesc: (n, u) => `広告なし＋​${u}${n}個。​1回だけ​購入できます。`,
      bonus: 'おまけ', close: '閉じる', have: (f, b, u) => `今日の無料 ${f}個・​購入した${u} ${b}個​（無料分は​毎日補充）`, ok: (n, u) => `${u}を​${n}個​受け取りました。​ありがとうございます！`, okItem: (n) => `${n}​完了！​ありがとうございます！`, perm: '車や​コイン2倍などの​永久アイテムは、​同じアカウントで​再インストールすると​自動で​戻ります。', pending: '決済を​確認しています。​完了すると​すぐ届きます。',
      fail: '購入できませんでした。​しばらくしてから​もう一度​お試しください。', busy: '…',
      ad: (u) => `広告を見て${u}を1個もらう`, adDesc: (n) => `今日はあと${n}回`, adBtn: '広告を見る', adOk: (u) => `${u}を1個​受け取りました！`, adFail: '広告を最後まで見ると​もらえます。',
      keep: (u) => `${u}は​この端末にだけ​保存されます。​アプリを​削除したり​端末を​替えたりすると、​残りの${u}は​戻せません。​広告なし​（パックを含む）は​「購入を復元」で​戻せます。`,
    },
  };
  const T = TEXT[LANG];

  let conf = null;
  let prices = {};
  let busy = '';
  let msg = '';
  let wrap = null;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* 저장 못 해도 진행 */ } }
  const fmt = (n) => { try { return Number(n).toLocaleString(); } catch (e) { return String(n); } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const unit = () => (conf && conf.unit && (conf.unit[LANG] || conf.unit.en)) || '';
  const owned = () => !!(window.kkNoAds && window.kkNoAds.owned && window.kkNoAds.owned());

  function ids() {
    if (!conf) return [];
    const list = conf.items.map((i) => i.id);
    if (conf.starter) list.push(conf.starter.id || 'starter');
    return list;
  }

  // 재화 숫자 옆에 '＋' 단추를 붙인다(conf.near: 'css선택자|css선택자'). 화면이 다시 그려져도 다시 붙인다.
  function plusButtons() {
    if (!conf || !conf.near || !api.available()) return;
    conf.near.split('|').forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        const inside = !!conf.nearInside;  // true 면 그 요소 안 끝에 붙인다(줄 배치를 깨지 않게)
        const nx = inside ? el.lastElementChild : el.nextElementSibling;
        if (nx && nx.classList && nx.classList.contains('kkps-plus')) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'kkps-plus'; b.textContent = '＋';
        b.setAttribute('aria-label', T.title(unit()));
        b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); open(); });
        if (inside) el.appendChild(b); else el.insertAdjacentElement('afterend', b);
      });
    });
  }
  let watching = false;
  function watch() {
    if (watching || !conf || !conf.near) return;
    watching = true;
    if (!document.getElementById('kkps-plus-css')) {
      const st = document.createElement('style'); st.id = 'kkps-plus-css';
      st.textContent = '.kkps-plus{display:inline-grid;white-space:nowrap;place-items:center;width:28px;height:28px;margin-left:6px;padding:0;border:2px solid currentColor;border-radius:50%;background:#ff5a7a;color:#fff;font:900 18px/1 system-ui,sans-serif;vertical-align:middle;cursor:pointer;flex:none}';
      document.head.appendChild(st);
    }
    let t = 0;
    new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; plusButtons(); }, 60); }).observe(document.body, { childList: true, subtree: true });
    plusButtons();
  }

  // ── 힌트(도움) 지갑: conf.kind === 'hint' 인 게임. 앱 안(살 수 있을 때)에서만 하루 무료 개수 + 산 개수로 센다.
  //    웹·원스토어처럼 살 수 없는 곳에서는 예전처럼 제한이 없다(hintLeft = Infinity).
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function hintState() {
    const d = load();
    if (d.day !== today()) { d.day = today(); d.used = 0; d.ad = 0; }
    d.bought = d.bought | 0; d.used = d.used | 0;
    return d;
  }
  function hintLeft() {
    if (!conf || conf.kind !== 'hint' || !api.available()) return Infinity;
    const d = hintState();
    return Math.max(0, (conf.free | 0) - d.used) + d.bought;
  }
  function useHint() {
    if (!conf || conf.kind !== 'hint' || !api.available()) return true;
    const d = hintState();
    if (d.used < (conf.free | 0)) d.used += 1;
    else if (d.bought > 0) d.bought -= 1;
    else { open(); return false; }
    save(d);
    try { document.dispatchEvent(new CustomEvent('kkpacks')); } catch (e) { /* 무시 */ }
    return true;
  }

  // ── 광고 보고 힌트 1개(보상형 광고). 힌트 게임에서 하루 AD_DAY 번까지. 광고 제거를 산 사람에겐 보이지 않는다.
  const AD_DAY = 5;
  function adRewardReady() {
    if (!conf || conf.kind !== 'hint' || owned()) return false;
    try { return !!(window.AndroidAds && typeof window.AndroidAds.showRewarded === 'function' && window.AndroidAds.rewardedReady && window.AndroidAds.rewardedReady()); } catch (e) { return false; }
  }
  function adLeft() { const d = hintState(); return Math.max(0, AD_DAY - (d.ad | 0)); }
  function watchAd() {
    if (busy || !adRewardReady() || adLeft() <= 0) return;
    busy = 'ad'; msg = ''; paint();
    let settled = false;
    // 앱이 끝내 결과를 알려 주지 않아도 단추가 영영 잠기지 않게 2분 뒤 풀어 준다.
    const timer = setTimeout(() => finish(false), 120000);
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (window.__tiertopOnReward === finish) window.__tiertopOnReward = null;
      if (busy === 'ad') busy = '';
      if (ok) {
        const d = hintState();
        d.ad = (d.ad | 0) + 1; d.bought = (d.bought | 0) + 1;
        save(d);
        msg = T.adOk(unit());
        try { document.dispatchEvent(new CustomEvent('kkpacks')); } catch (e) { /* 무시 */ }
      } else msg = T.adFail;
      paint();
    };
    window.__tiertopOnReward = finish;
    try { window.AndroidAds.showRewarded(); } catch (e) { finish(false); }
  }

  const api = {
    hintLeft, useHint,
    setup(c) {
      conf = c;
      const n = native();
      if (n) { try { n.packs(ids().join(',')); } catch (e) { /* 무시 */ } }
    },
    available() { return !!(native() && conf && Object.keys(prices).length); },
    open,
    // 네이티브가 부른다
    _info(map) { prices = Object.assign({}, prices, map || {}); paint(); watch(); plusButtons(); try { document.dispatchEvent(new CustomEvent('kkpacks')); } catch (e) { /* 무시 */ } },
    _grant(id, token) {
      const d = load();
      d.done = d.done || [];
      if (d.done.indexOf(token) < 0 && conf) {
        let amount = 0, named = '';
        if (conf.starter && id === (conf.starter.id || 'starter')) amount = conf.starter.amount || 0;
        else { const it = conf.items.find((i) => i.id === id); amount = it ? it.amount : 0; if (it && it.name) named = it.name[LANG] || it.name.en || ''; }
        if (amount > 0) {
          if (conf.kind === 'hint' && !conf.grant) { d.bought = (d.bought | 0) + amount; }
          else { try { conf.grant(amount, id); } catch (e) { return; } } // 저장을 못 했으면 끝내지 않는다(다음에 다시 온다)
          msg = named ? T.okItem(named) : T.ok(fmt(amount), unit());
        }
        d.done.push(token);
        if (d.done.length > 200) d.done = d.done.slice(-200);
        save(d);
      }
      busy = '';
      paint();
      try { document.dispatchEvent(new CustomEvent('kkpacks')); } catch (e) { /* 무시 */ }
      const n = native();
      if (n && n.packAck) { try { n.packAck(token); } catch (e) { /* 무시 */ } }
    },
    _done(status) {
      busy = '';
      msg = status === 'pending' ? T.pending : status === 'cancel' ? '' : T.fail;
      paint();
    },
  };
  window.kkPacks = api;

  const CSS = `
.kkps{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.5);font-family:system-ui,-apple-system,sans-serif}
.kkps-card{width:min(380px,100%);max-height:100%;overflow:auto;background:#fffdf8;color:#2b2622;border-radius:18px;padding:16px 16px 12px;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.kkps h3{margin:0 0 10px;font-size:19px;font-weight:900}
.kkps-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid #efe6da}
.kkps-row:first-of-type{border-top:0}
.kkps-ic{flex:none;width:40px;text-align:center;font-size:26px}
.kkps-tx{flex:1;min-width:0}
.kkps-tx b{display:block;font-size:16px;font-weight:900}
.kkps-tx small{display:block;font-size:12px;opacity:.75;margin-top:2px;line-height:1.35;text-wrap:pretty}
.kkps-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:8px;background:#ffe3a3;color:#7a4a00;font-size:11px;font-weight:900;vertical-align:2px}
.kkps-buy{flex:none;min-width:84px;min-height:42px;padding:0 12px;border:0;border-radius:12px;background:#ff5a7a;color:#fff;font-weight:900;font-size:15px}
.kkps-buy:disabled{opacity:.6}
.kkps-starter{background:#fff4dc;border-radius:12px;padding:10px;border:0;margin-bottom:4px}
.kkps-have{margin:-4px 0 8px;font-size:12.5px;font-weight:700;opacity:.8}
.kkps-msg{margin:8px 0 0;font-size:13px;font-weight:800;color:#d23a5a}
.kkps-keep{margin:10px 0 0;font-size:11.5px;opacity:.7;line-height:1.45;text-wrap:pretty}
.kkps-card[lang=ko] small,.kkps-card[lang=ko] .kkps-keep{word-break:keep-all}
.kkps-card[lang=ja] small,.kkps-card[lang=ja] .kkps-keep,.kkps-card[lang=ja] .kkps-have,.kkps-card[lang=ja] .kkps-msg{word-break:keep-all;overflow-wrap:anywhere}
.kkps-close{display:block;width:100%;min-height:42px;margin-top:12px;border:0;border-radius:12px;background:#eee6dc;color:#2b2622;font-size:15px;font-weight:800}`;

  function row(id, icon, name, desc, tag, cls) {
    const p = prices[id];
    if (!p) return '';
    return `<div class="kkps-row ${cls || ''}"><div class="kkps-ic">${icon}</div><div class="kkps-tx"><b>${esc(name)}${tag ? `<span class="kkps-tag">${esc(tag)}</span>` : ''}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</div>`
      + `<button class="kkps-buy" type="button" data-kkps="${esc(id)}" ${busy ? 'disabled' : ''}>${busy === id ? T.busy : esc(p)}</button></div>`;
  }

  function paint() {
    if (!wrap || !conf) return;
    const u = unit();
    const icon = esc(conf.icon || '🪙');
    let h = `<h3>${esc(T.title(u))}</h3>`;
    if (conf.kind === 'hint') {
      const d = hintState();
      const free = Math.max(0, (conf.free | 0) - d.used);
      h += `<p class="kkps-have">${esc(T.have(free, d.bought, u))}</p>`;
      if (adRewardReady() && adLeft() > 0) {
        h += `<div class="kkps-row kkps-starter"><div class="kkps-ic">🎬</div><div class="kkps-tx"><b>${esc(T.ad(u))}</b><small>${esc(T.adDesc(adLeft()))}</small></div>`
          + `<button class="kkps-buy" type="button" data-kkad="1" ${busy ? 'disabled' : ''}>${busy === 'ad' ? T.busy : esc(T.adBtn)}</button></div>`;
      }
    }
    if (conf.starter && !owned()) {
      h += row(conf.starter.id || 'starter', '🎁', T.starter, T.starterDesc(fmt(conf.starter.amount), u), '', 'kkps-starter');
    }
    for (const it of conf.items) {
      if (typeof it.hide === 'function') { let hid = false; try { hid = !!it.hide(); } catch (e) { /* 무시 */ } if (hid) continue; }
      if (it.name) { h += row(it.id, esc(it.icon || icon), it.name[LANG] || it.name.en || '', it.desc ? (it.desc[LANG] || it.desc.en || '') : '', it.tag || '', ''); continue; }
      const k = fmt(it.amount);
      const name = LANG === 'en' ? `${k} ${u}` : LANG === 'ja' ? `${u}${k}個` : `${u} ${k}개`;
      h += row(it.id, icon, name, '', it.tag || '', '');
    }
    if (msg) h += `<p class="kkps-msg">${esc(msg)}</p>`;
    const permNote = conf.items.some((i) => /^perm_/.test(i.id)) ? ' ' + T.perm : '';
    h += `<p class="kkps-keep">${esc(T.keep(u) + permNote)}</p><button class="kkps-close" type="button">${esc(T.close)}</button>`;
    wrap.querySelector('.kkps-card').innerHTML = h;
  }

  function close() { if (wrap) { wrap.remove(); wrap = null; } }

  function open() {
    if (!conf) return;
    if (!document.getElementById('kkps-css')) {
      const st = document.createElement('style'); st.id = 'kkps-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    close();
    msg = '';
    if (busy === 'ad') busy = '';
    wrap = document.createElement('div');
    wrap.className = 'kkps';
    wrap.innerHTML = `<div class="kkps-card" role="dialog" aria-modal="true" lang="${LANG}"></div>`;
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap || (e.target.closest && e.target.closest('.kkps-close'))) { close(); return; }
      if (e.target.closest && e.target.closest('[data-kkad]')) { watchAd(); return; }
      const b = e.target.closest && e.target.closest('[data-kkps]');
      if (!b || busy) return;
      const n = native();
      if (!n) return;
      busy = b.getAttribute('data-kkps');
      msg = '';
      paint();
      try { n.packBuy(busy); } catch (err) { api._done('fail'); }
    });
    document.body.appendChild(wrap);
    paint();
    // 보상형 광고가 아직 받아지는 중이면, 창이 열려 있는 동안 잠깐 다시 보고 준비되면 광고 줄을 보여 준다.
    if (conf.kind === 'hint' && !owned() && !adRewardReady()) {
      const mine = wrap; let tries = 0;
      const poll = setInterval(() => {
        tries++;
        if (wrap !== mine || tries > 15) { clearInterval(poll); return; }
        if (adRewardReady()) { clearInterval(poll); paint(); }
      }, 2000);
    }
    const n = native();
    if (n && !Object.keys(prices).length) { try { n.packs(ids().join(',')); } catch (e) { /* 무시 */ } }
  }
})();

// 쿵쿵랩 재방문 기능 묶음(12-12). 자동 생성: AppFactory/shared/extras/apply_extras.py — 원본 shared/extras/web/*.js 를 고칠 것.
// 재방문 묶음(12-12) 웹 공용 — 기기(앱) 기능 감싸기. 원본: AppFactory/shared/extras/web/native.js
// apply_extras.py 가 native.js + core.js + 기능 파일들을 이어 붙여 게임 src/extras.js 하나로 넣는다.
//
// 앱(네이티브)이 주는 것:
//   Android  window.KKNative.review() / share(text) / notifyAsk() / notifyPlan(JSON 글자) / notifyOff() / rate()
//   rate('별점 남기기', 12-16)는 그 다리가 든 빌드에서만: Android KKNative.rate, iOS window.kkNativeRate 표시
//   iOS      window.webkit.messageHandlers.kkNative.postMessage({ cmd, text, items })   ← cmd 가 꼭 있어야 새 기능으로 간다
//            (같은 이름 kkNative 가 햅틱·Game Center 메시지에도 쓰여 모든 iOS 앱에 있다 → 아이용 앱이면 없는 것으로 본다)
//   답       window.kkNativeCb(name, value)   예: ('notify', true)
//   보상형 광고(이미 있는 것): window.AndroidAds.showRewarded() / rewardedReady(), 결과는 window.__tiertopOnReward(ok)
// 일반 웹·원스토어 웹에서는 available 이 false 이고, 기기 기능 단추(알림·리뷰·광고)는 모두 숨긴다.
(function () {
  'use strict';
  const X = (window.KKX = window.KKX || {});
  if (X.native) return;
  // 옛 iOS 빌드도 kkNative 처리기(햅틱·Game Center)는 있지만 cmd 를 처리하지 못한다 → 새 다리를 넣은 빌드가 다는 표시(kkNativeExtras)가 있을 때만 쓴다.
  const ios = () => { try { return (window.kkNativeExtras && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kkNative) || null; } catch (e) { return null; } };
  const and = () => (window.KKNative && typeof window.KKNative.review === 'function' ? window.KKNative : null);
  const kids = () => !!(X.cfg && X.cfg.kids);
  const post = (cmd, extra) => {
    const h = ios();
    if (!h) return false;
    try { h.postMessage(Object.assign({ cmd }, extra || {})); return true; } catch (e) { return false; }
  };
  const waits = {};
  // 앱이 답할 때 부른다. 다른 모듈도 X.native.on(name, f) 으로 들을 수 있다.
  const prevCb = window.kkNativeCb;
  window.kkNativeCb = function (name, value) {
    const list = waits[name] || [];
    waits[name] = list.filter((w) => !w.once);
    list.forEach((w) => { try { w.f(value); } catch (e) { /* */ } });
    if (typeof prevCb === 'function') { try { prevCb(name, value); } catch (e) { /* */ } }
  };
  const listen = (name, f, once) => { (waits[name] = waits[name] || []).push({ f, once }); };

  X.native = {
    // 아이용 앱(kids)에서는 기기 기능을 아예 쓰지 않는다.
    get available() { return !kids() && !!(and() || ios()); },
    get os() { return and() ? 'android' : ios() ? 'ios' : 'web'; },
    review() {
      if (kids()) return false;
      const a = and();
      if (a) { try { a.review(); return true; } catch (e) { return false; } }
      return post('review');
    },
    // '별점 남기기' 단추를 보여 줄 수 있는 빌드인지(옛 빌드·웹판·아이용은 false → 단추 숨김)
    get canRate() {
      if (kids()) return false;
      const a = and();
      if (a) return typeof a.rate === 'function';
      return !!(ios() && window.kkNativeRate);
    },
    rate() {
      if (!this.canRate) return false;
      const a = and();
      if (a) { try { a.rate(); return true; } catch (e) { return false; } }
      return post('rate');
    },
    share(text) {
      if (kids()) return false;
      const a = and();
      if (a && typeof a.share === 'function') { try { a.share(String(text)); return true; } catch (e) { return false; } }
      return post('share', { text: String(text) });
    },
    // 기기 알림 권한을 묻는다. cb(true|false). 앱이 끝내 답하지 않으면 3분 뒤 false.
    notifyAsk(cb) {
      if (kids() || !this.available) { if (cb) cb(false); return; }
      let done = false;
      const fin = (v) => { if (done) return; done = true; clearTimeout(t); if (cb) cb(v === true || v === 'true'); };
      const t = setTimeout(() => fin(false), 180000);   // 권한 창을 오래 두어도 답을 받게 3분
      listen('notify', fin, true);
      const a = and();
      if (a && typeof a.notifyAsk === 'function') { try { a.notifyAsk(); } catch (e) { fin(false); } return; }
      if (!post('notifyAsk')) fin(false);
    },
    // items: [{ at: 밀리초, title, body }] — 앱이 전에 예약한 것을 지우고 이것으로 바꾼다.
    notifyPlan(items) {
      if (kids() || !this.available) return false;
      const list = (items || []).filter((i) => i && i.at > Date.now() && i.title).map((i) => ({ at: Math.floor(i.at), title: String(i.title), body: String(i.body || '') }));
      const a = and();
      if (a && typeof a.notifyPlan === 'function') { try { a.notifyPlan(JSON.stringify(list)); return true; } catch (e) { return false; } }
      return post('notifyPlan', { items: list });
    },
    notifyOff() {
      if (kids() || !this.available) return false;
      const a = and();
      if (a && typeof a.notifyOff === 'function') { try { a.notifyOff(); return true; } catch (e) { return false; } }
      return post('notifyOff');
    },
    on(name, f) { listen(name, f, false); },
    // ---- 보상형 광고: 앱 안 + 광고 준비됨 + 광고 제거 안 삼 + 아이용 아님
    noAds() { try { return !!(window.kkNoAds && window.kkNoAds.owned()); } catch (e) { return false; } },
    adReady() {
      if (kids() || this.noAds()) return false;
      try {
        const A = window.AndroidAds;
        if (!A || typeof A.showRewarded !== 'function') return false;
        return typeof A.rewardedReady === 'function' ? !!A.rewardedReady() : true;
      } catch (e) { return false; }
    },
    // cb(true) 는 광고를 끝까지 봤을 때만. 앱이 답하지 않아도 2분 뒤 풀린다(packs.js 와 같은 약속).
    showAd(cb) {
      if (!this.adReady()) { cb(false); return; }
      let settled = false;
      const timer = setTimeout(() => finish(false), 120000);
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (window.__tiertopOnReward === finish) window.__tiertopOnReward = null;
        cb(!!ok);
      };
      window.__tiertopOnReward = finish;
      try { if (window.appFlush) window.appFlush(); window.AndroidAds.showRewarded(); } catch (e) { finish(false); }
    },
  };
})();

// 재방문 묶음(12-12) 웹 공용 — 바탕(저장·이벤트·모음 창·알림·리뷰 규칙). 원본: AppFactory/shared/extras/web/core.js
// 기능 파일(missions·achieve·roulette·giftbox·share)은 KKX.feature(이름, {...}) 로 이 바탕에 붙는다.
//
// 게임 쪽(apply_extras.py 가 넣는다):
//   KKX.setup({
//     game: 'lanternlink', kids: false,
//     features: ['missions','achieve','roulette','giftbox','share','notify','review'],
//     unit: { ko, en, ja }, icon: '💡',
//     grant(n) { …저장까지 끝내고 실제 준 수(숫자) }, // false·throw 면 받지 않은 것으로 둔다
//     label(n) { return '30분치' },                    // (선택) 수량 글
//     usable() { return true },                         // (선택) 보상을 지금 받을 수 있는지(힌트 게임은 앱 안에서만)
//     near, where, corner, offset, cls, home(),         // 모음 단추 자리(inbox.js 와 같은 방식)
//     theme: { bg, panel, text, mute, accent, accentText, line, font },
//     missions: {...}, achieve: {...}, roulette: {...}, giftbox: {...}, share: {...},
//   });
//   KKX.ev('clear', 1)      한 일 세기(판 끝·깨기 등)
//   KKX.best('score', n)    이번 판 기록(오늘 최고·전체 최고). 전체 최고를 넘으면 '좋은 순간'
//   KKX.good('big')         좋은 순간(리뷰 요청 후보)
//   KKX.open(tab)  KKX.close()
(function () {
  'use strict';
  const X = (window.KKX = window.KKX || {});
  if (X.setup) return;
  const NAV = navigator.language || '';
  const LANG = /^ja/i.test(NAV) ? 'ja' : /^ko/i.test(NAV) ? 'ko' : 'en';
  const SHOT = /shot=|demo/.test(location.hash + location.search);
  const DAY = 86400000;
  const TEXT = {
    ko: {
      title: '오늘의 보너스', close: '닫기', appOnly: '보상은 앱에서 받을 수 있어요', got: (s) => `${s} 받았어요!`, fail: '지금은 받을 수 없어요. 잠시 뒤 다시 해 주세요.',
      clock: '기기 시계가 바뀐 것 같아요. 시계를 맞추면 다시 받을 수 있어요.',
      nTitle: '알림을 받을까요?', nBody: '출석 도장을 찍을 수 있을 때(저녁 7시)와 선물 상자가 가득 찼을 때만 알려 드려요. 하루 2번까지, 밤 9시~아침 9시에는 울리지 않아요.',
      nYes: '받기', nNo: '괜찮아요', nOn: '🔔 알림 켜짐', nOff: '🔕 알림 꺼짐', rate: '⭐ 별점 남기기',
      pAttend: '출석 도장을 찍을 수 있어요', pAttendB: '오늘의 출석 선물이 기다리고 있어요.', pGift: '선물 상자가 가득 찼어요', pGiftB: '들러서 선물을 받아 가세요.',
    },
    en: {
      title: 'Daily Bonus', close: 'Close', appOnly: 'Rewards can be claimed in the app', got: (s) => `Got ${s}!`, fail: 'Could not claim right now. Please try again.',
      clock: 'Your device clock seems to have changed. Set it back to claim again.',
      nTitle: 'Get reminders?', nBody: 'We only remind you when your daily stamp is ready (7 pm) and when the gift box is full. At most 2 a day, never between 9 pm and 9 am.',
      nYes: 'Yes please', nNo: 'No thanks', nOn: '🔔 Reminders on', nOff: '🔕 Reminders off', rate: '⭐ Rate this game',
      pAttend: 'Your daily stamp is ready', pAttendB: "Today's check-in gift is waiting.", pGift: 'Your gift box is full', pGiftB: 'Drop by to collect it.',
    },
    ja: {
      title: '今日のボーナス', close: '閉じる', appOnly: '報酬はアプリで受け取れます', got: (s) => `${s} を受け取りました!`, fail: '今は受け取れません。少ししてからもう一度お試しください。',
      clock: '端末の時計が変わったようです。時計を戻すと受け取れます。',
      nTitle: '通知を受け取りますか?', nBody: '出席スタンプが押せるとき(夜7時)とギフトボックスがいっぱいのときだけお知らせします。1日2回まで、夜9時〜朝9時は鳴りません。',
      nYes: '受け取る', nNo: '今はいい', nOn: '🔔 通知オン', nOff: '🔕 通知オフ', rate: '⭐ レビューを書く',
      pAttend: '出席スタンプが押せます', pAttendB: '今日の出席プレゼントが待っています。', pGift: 'ギフトボックスがいっぱいです', pGiftB: '受け取りに来てください。',
    },
  };
  const T = TEXT[LANG];
  const pick = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || v.ko || '') : (v == null ? '' : String(v)));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };
  const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  let cfg = null;
  let KEY = '';
  let st = null;
  const feats = {};
  const subs = {};
  const fresh = () => ({ v: 1, first: 0, seen: 0, days: 0, lastDay: '', cnt: {}, best: {}, d: { day: '', c: {}, b: {} }, f: {} });
  function load() {
    const s = fresh();
    try { Object.assign(s, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) { /* 처음 */ }
    ['cnt', 'best', 'f'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    if (!s.d || typeof s.d !== 'object') s.d = { day: '', c: {}, b: {} };
    st = s;
  }
  function save() { if (SHOT) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장이 막혀도 게임은 돈다 */ } }
  const now = () => Date.now();
  // 기기 시계를 되돌리면(마지막으로 본 시각보다 5분 넘게 이르면) 받기를 멈춘다. 앞으로 돌리는 것은 막지 못한다(서버 시각 없음).
  const rewound = () => st.seen > 0 && now() + 5 * 60000 < st.seen;
  function touch() {
    const t = now();
    if (!st.first) st.first = t;
    if (!rewound()) st.seen = Math.max(st.seen, t);
    const k = dayKey(t);
    if (st.d.day !== k && !rewound()) {
      st.d = { day: k, c: {}, b: {} };
      if (st.lastDay !== k) { st.lastDay = k; st.days += 1; st.cnt.days = st.days; }
      emit('day', k);
    }
  }
  const on = (name, f) => { (subs[name] = subs[name] || []).push(f); };
  function emit(name, a, b) { (subs[name] || []).slice().forEach((f) => { try { f(a, b); } catch (e) { /* */ } }); }
  const has = (f) => !!cfg && (cfg.features || []).indexOf(f) >= 0 && (!cfg.kids || ['missions', 'achieve', 'giftbox'].indexOf(f) >= 0);

  // ---- 보상
  const usable = () => !cfg.usable || !!safe(cfg.usable, false);
  const fmt = (n) => (cfg.label ? safe(() => cfg.label(n), String(n)) : `${cfg.icon || '🎁'} ${Number(n).toLocaleString()}`);
  const gotText = (n) => (cfg.label ? `${cfg.icon || '🎁'} ${pick(cfg.unit)} ${fmt(n)}` : `${cfg.icon || '🎁'} ${pick(cfg.unit)} ${Number(n).toLocaleString()}`);
  // 보상 주기: 게임이 저장까지 끝내고 준 수를 돌려준다. 못 주면 false.
  function give(n) {
    if (SHOT || rewound() || !usable()) return false;
    let r = false;
    try { r = cfg.grant(Math.max(0, Math.floor(n))); } catch (e) { r = false; }
    if (r === false || r == null) return false;
    emit('granted', n);
    return true;
  }

  // ---- 이벤트
  const last = {}; // 이번 실행에서 마지막으로 알린 기록(공유 글에 쓴다)
  let onceKey = '';
  // 같은 판 끝이 두 번 불릴 수 있는 게임(이어 하기·되돌리기)용: 같은 열쇠면 false.
  const once = (k) => { k = String(k); if (k === onceKey) return false; onceKey = k; return true; };
  function ev(name, n) {
    if (!cfg || SHOT) return;
    n = Number(n == null ? 1 : n) || 0;
    touch();
    st.cnt[name] = (st.cnt[name] || 0) + n;
    st.d.c[name] = (st.d.c[name] || 0) + n;
    save();
    emit('ev', name, n);
    if (name === 'clear' && st.cnt.clear === 3) good('clear3');
    later();
  }
  function best(name, n) {
    if (!cfg || SHOT) return;
    n = Number(n) || 0;
    touch();
    last[name] = n;
    if (n > (st.d.b[name] || 0)) st.d.b[name] = n;
    const prev = st.best[name] || 0;
    if (n > prev) st.best[name] = n;
    save();
    emit('best', name, n);
    if (n > prev && prev > 0) good('best');
    later();
  }

  // ---- 리뷰 요청: 앱 안, 설치 3일 뒤부터, 1년 3번, 60일 간격, 좋은 순간에만(보상·별점 유도 없음)
  function good(kind) {
    if (!cfg || !has('review') || !X.native.available || SHOT) return;
    const r = (st.f.review = st.f.review || { at: [] });
    const t = now();
    r.at = (r.at || []).filter((a) => a > t - 365 * DAY);
    if (t - st.first < 3 * DAY || r.at.length >= 3 || (r.at.length && t - Math.max(...r.at) < 60 * DAY) || rewound()) return;
    r.at.push(t);
    save();
    // 결과 화면이 먼저 보이도록 조금 뒤에 부른다.
    setTimeout(() => X.native.review(), 1200);
    emit('review', kind);
  }

  // ---- 알림: 첫 출석을 받은 뒤 설명 창 → '받기'일 때만 권한을 묻는다. 화면을 떠날 때 다음 알림을 다시 짠다.
  const QUIET = (h) => h >= 21 || h < 9;
  function notifyOn() { return !!(st.f.notify && st.f.notify.on); }
  function plan() {
    if (!has('notify') || !X.native.available || !notifyOn()) return;
    const items = [];
    const t = now();
    const tm = new Date(t);
    // 다음 날 19시: 출석 도장
    const next = new Date(tm.getFullYear(), tm.getMonth(), tm.getDate() + 1, 19, 0, 0).getTime();
    items.push({ at: next, title: pick(cfg.title) || document.title, body: `${T.pAttend} · ${T.pAttendB}` });
    // 선물 상자가 가득 차는 때(밤이면 아침 9시 반으로 미룬다)
    const full = feats.giftbox && feats.giftbox.fullAt ? safe(() => feats.giftbox.fullAt(), 0) : 0;
    if (full && full > t + 30 * 60000) {
      let at = full;
      const d = new Date(at);
      if (QUIET(d.getHours())) {
        const base = d.getHours() >= 21 ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate());
        at = base.getTime() + 9.5 * 3600000;
      }
      // 같은 날 두 개가 한 시간 안에 겹치면 하나만
      if (Math.abs(at - next) > 3600000) items.push({ at, title: pick(cfg.title) || document.title, body: `${T.pGift} · ${T.pGiftB}` });
    }
    X.native.notifyPlan(items.filter((i) => !QUIET(new Date(i.at).getHours())).sort((a, b) => a.at - b.at).slice(0, 2));
  }
  function askNotify() {
    if (!has('notify') || !X.native.available || SHOT) return;
    const n = (st.f.notify = st.f.notify || {});
    if (n.asked) return;
    n.asked = true;
    save();
    modal(`<h2>🔔 ${esc(T.nTitle)}</h2><p class="kkx-sub">${esc(T.nBody)}</p>`, [
      { id: 'yes', text: T.nYes, go: true, fn() { X.native.notifyAsk((ok) => { n.on = !!ok; save(); if (ok) plan(); paint(); }); } },
      { id: 'no', text: T.nNo, fn() { n.on = false; save(); } },
    ]);
  }
  function toggleNotify() {
    const n = (st.f.notify = st.f.notify || {});
    if (n.on) { n.on = false; save(); X.native.notifyOff(); paint(); return; }
    n.asked = true;
    X.native.notifyAsk((ok) => { n.on = !!ok; save(); if (ok) plan(); paint(); });
  }

  // ---- 모음 창
  let root = null;
  let tab = '';
  let msg = '';
  let prevBack = null;
  // 보상을 받을 수 없는 곳(힌트 게임의 웹판: 힌트가 무제한)에서는 모음 단추·창을 아예 띄우지 않는다(attend.js 와 같음).
  const tabs = () => (!usable() ? [] : Object.keys(feats).filter((k) => has(k) && feats[k].tab && (!feats[k].show || safe(feats[k].show, false))));
  function css() {
    if (document.getElementById('kkx-css')) return;
    const th = Object.assign({ bg: 'rgba(10,14,28,.6)', panel: '#1F2A4F', text: '#EEF3FC', mute: '#9FB0D3', accent: '#FFC857', accentText: '#1B2440', line: 'rgba(255,255,255,.12)', font: 'inherit' }, cfg.theme || {});
    const s = document.createElement('style');
    s.id = 'kkx-css';
    s.textContent = `
.kkx{position:fixed;inset:0;z-index:2147482995;display:flex;align-items:center;justify-content:center;background:${th.bg};font-family:${th.font};-webkit-user-select:none;user-select:none;animation:kkxIn .16s ease-out}
@keyframes kkxIn{from{opacity:0}to{opacity:1}}
.kkx .kkx-p{box-sizing:border-box;width:min(92vw,400px);max-height:min(88vh,640px);display:flex;flex-direction:column;background:${th.panel};color:${th.text};border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:14px 12px 12px;border:1px solid ${th.line}}
.kkx h2{margin:0;font-size:18px;text-align:center}
.kkx .kkx-sub{margin:4px 0 10px;text-align:center;font-size:13px;color:${th.mute};line-height:1.45}
.kkx .kkx-tabs{display:flex;gap:4px;margin:10px 0 8px}
.kkx .kkx-tabs button{flex:1;min-width:0;min-height:40px;padding:4px 2px;font-size:13px;border-radius:10px;position:relative;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kkx .kkx-tabs button.on{background:${th.accent};color:${th.accentText}}
.kkx .kkx-b{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;min-height:120px}
.kkx .kkx-msg{min-height:18px;margin:8px 0 0;text-align:center;font-size:13px;font-weight:700}
.kkx .kkx-row{display:flex;gap:8px;margin-top:8px}
.kkx button{flex:1;font:inherit;font-weight:700;font-size:15px;border:0;border-radius:12px;min-height:44px;padding:8px 10px;cursor:pointer;background:${th.line};color:${th.text}}
.kkx button.kkx-go{background:${th.accent};color:${th.accentText}}
.kkx button:disabled{opacity:.45;cursor:default}
.kkx button.kkx-rate{min-height:48px}
.kkx .kkx-li{display:flex;align-items:center;gap:8px;padding:8px 4px;border-top:1px solid ${th.line}}
.kkx .kkx-li:first-child{border-top:0}
.kkx .kkx-li .kkx-ic{font-size:22px;width:30px;text-align:center;flex:none}
.kkx .kkx-li .kkx-tx{flex:1;min-width:0;font-size:14px;line-height:1.3}
.kkx .kkx-li .kkx-tx small{display:block;color:${th.mute};font-size:12px}
.kkx .kkx-li button{flex:none;min-width:76px;min-height:40px;font-size:13px;padding:6px 8px}
.kkx .kkx-bar{height:6px;border-radius:3px;background:${th.line};margin-top:4px;overflow:hidden}
.kkx .kkx-bar i{display:block;height:100%;background:${th.accent}}
.kkx .kkx-done{color:${th.mute};font-size:13px;flex:none;min-width:76px;text-align:center}
.kkx .kkx-note{font-size:11px;color:${th.mute};text-align:center;margin:6px 0 0;line-height:1.4}
.kkx .kkx-dot,.kkx-btn .kkx-dot{position:absolute;top:2px;right:2px;width:9px;height:9px;border-radius:50%;background:#ff3b30;box-shadow:0 0 0 2px #fff;pointer-events:none}
.kkx-btn{position:relative;overflow:visible!important}
.kkx-btn svg{width:58%;height:58%;max-width:26px;max-height:26px;display:block;margin:auto;pointer-events:none}
.kkx-corner{position:fixed;z-index:30;width:44px;height:44px;border-radius:50%;border:0;background:${th.panel};color:${th.text};box-shadow:0 3px 10px rgba(0,0,0,.25);padding:0;cursor:pointer}
.kkx-share{display:inline-flex;align-items:center;justify-content:center;gap:6px;font:inherit;font-weight:700;font-size:15px;border:0;border-radius:12px;min-height:44px;padding:8px 16px;cursor:pointer;background:${th.accent};color:${th.accentText};margin:8px auto 0}
`;
    document.head.appendChild(s);
    emit('css', th);
  }
  function anyReady() { return tabs().some((k) => feats[k].ready && safe(feats[k].ready, false)); }
  function paint() {
    if (!root || !st) return;
    touch();
    const list = tabs();
    if (list.indexOf(tab) < 0) tab = list[0] || '';
    const f = feats[tab];
    let body = '';
    if (f) body = safe(() => f.paint(), '');
    const tb = list.length > 1 ? `<div class="kkx-tabs" role="tablist">${list.map((k) => `<button role="tab" data-kkx="tab:${k}" class="${k === tab ? 'on' : ''}">${esc(pick(feats[k].tab))}${feats[k].ready && safe(feats[k].ready, false) ? '<i class="kkx-dot"></i>' : ''}</button>`).join('')}</div>` : '';
    const warn = rewound() ? T.clock : !usable() ? T.appOnly : '';
    const bell = has('notify') && X.native.available ? `<button data-kkx="bell">${esc(notifyOn() ? T.nOn : T.nOff)}</button>` : '';
    // '별점 남기기'(12-16): 설정 줄(알림 켜기/끄기 옆)에 둔다. 누르면 스토어 앱 페이지만 열고 보상·유도 문구는 없다. 웹판·옛 빌드는 숨김.
    const rate = has('review') && X.native.canRate ? `<div class="kkx-row"><button data-kkx="rate" class="kkx-rate">${esc(T.rate)}</button></div>` : '';
    root.innerHTML = `<div class="kkx-p" role="dialog" aria-label="${esc(T.title)}"><h2>🎯 ${esc(T.title)}</h2>${tb}<div class="kkx-b">${body}</div>
<p class="kkx-msg">${esc(msg || warn)}</p>${rate}<div class="kkx-row">${bell}<button data-kkx="close">${esc(T.close)}</button></div></div>`;
    dots();
  }
  const acts = {};
  function act(name, fn) { acts[name] = fn; }
  function build() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'kkx';
    // 게임의 '아무 데나 톡' 입력이 뒤에서 반응하지 않게 막고, 바깥을 누르면 닫는다.
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'wheel'].forEach((e) => root.addEventListener(e, (v) => {
      v.stopPropagation();
      if (e !== 'click') return;
      if (v.target === root) { close(); return; }
      const b = v.target.closest && v.target.closest('[data-kkx]');
      if (!b || b.disabled) return;
      const a = b.getAttribute('data-kkx');
      const i = a.indexOf(':');
      const k = i < 0 ? a : a.slice(0, i);
      const arg = i < 0 ? '' : a.slice(i + 1);
      if (k === 'close') close();
      else if (k === 'tab') { tab = arg; msg = ''; paint(); }
      else if (k === 'bell') toggleNotify();
      else if (k === 'rate') { X.native.rate(); emit('rate'); }
      else if (acts[k]) acts[k](arg, b);
    }));
    document.body.appendChild(root);
    prevBack = window.appBack;
    window.appBack = () => { close(); return true; };
  }
  function open(t) {
    if (!cfg) return;
    css();
    load();
    if (t) tab = t;
    msg = '';
    build();
    paint();
  }
  function close() {
    if (!root) return;
    root.remove();
    root = null;
    window.appBack = prevBack;
    prevBack = null;
    emit('close');
    dots();
  }
  // 작은 확인 창(알림 설명 등). 단추: [{ text, go, fn }]
  function modal(html, buttons) {
    css();
    const m = document.createElement('div');
    m.className = 'kkx';
    m.innerHTML = `<div class="kkx-p" role="dialog">${html}<div class="kkx-row">${buttons.map((b, i) => `<button data-i="${i}" class="${b.go ? 'kkx-go' : ''}">${esc(b.text)}</button>`).join('')}</div></div>`;
    const prev = window.appBack;
    const done = () => { m.remove(); window.appBack = prev; };
    window.appBack = () => { done(); return true; };
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'wheel'].forEach((e) => m.addEventListener(e, (v) => {
      v.stopPropagation();
      if (e !== 'click') return;
      const b = v.target.closest && v.target.closest('[data-i]');
      if (!b) return;
      done();
      const it = buttons[+b.getAttribute('data-i')];
      if (it && it.fn) it.fn();
    }));
    document.body.appendChild(m);
    return m;
  }

  // ---- 모음 단추(inbox.js 의 봉투 단추와 같은 자리 규칙)
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>';
  function anchor() {
    for (const sel of String(cfg.near || '[data-kkib-open]').split('|')) {
      let el = null;
      try { el = document.querySelector(sel); } catch (e) { el = null; }
      if (el && (el.offsetParent || getComputedStyle(el).position === 'fixed')) return el;
    }
    return null;
  }
  function dots() {
    const on = !!cfg && anyReady();
    document.querySelectorAll('[data-kkx-open]').forEach((b) => {
      let d = b.querySelector('.kkx-dot');
      if (on && !d) { d = document.createElement('i'); d.className = 'kkx-dot'; b.appendChild(d); }
      if (!on && d) d.remove();
    });
  }
  function placeCorner(b) {
    const c = cfg.corner || 'tr';
    const ins = (s) => `calc(${(cfg.offset && cfg.offset[s] != null ? cfg.offset[s] : 10)}px + env(safe-area-inset-${s}, 0px))`;
    b.style.top = c[0] === 't' ? ins('top') : 'auto';
    b.style.bottom = c[0] === 'b' ? ins('bottom') : 'auto';
    b.style.left = c[1] === 'l' ? ins('left') : 'auto';
    b.style.right = c[1] === 'r' ? ins('right') : 'auto';
    b.style.display = !cfg.home || safe(cfg.home, false) ? '' : 'none';
  }
  function button() {
    if (!tabs().length) { document.querySelectorAll('[data-kkx-open]').forEach((b) => b.remove()); return; }
    const where = cfg.where || 'afterend';
    let b = document.querySelector('[data-kkx-open]');
    if (b && where === 'corner') { placeCorner(b); return; }
    if (b && b.isConnected) return;
    const a = where === 'corner' ? null : anchor();
    if (where !== 'corner' && !a) return;
    b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-kkx-open', '');
    b.setAttribute('aria-label', T.title);
    b.title = T.title;
    // btnText 가 있으면 글자 단추(서랍 메뉴 안 등), 없으면 둥근 과녁 아이콘
    b.innerHTML = cfg.btnText ? `🎯 ${esc(pick(cfg.btnText))}` : ICON;
    if (where === 'corner') {
      b.className = 'kkx-btn kkx-corner';
      document.body.appendChild(b);
      placeCorner(b);
    } else {
      b.className = 'kkx-btn ' + (cfg.cls || a.className.split(/\s+/).filter((c) => c && !/^(kk-vib|on|off|active|kkib-btn)$/.test(c))[0] || '');
      const r = a.getBoundingClientRect();
      if (r.width > 0 && !cfg.cls) { b.style.width = Math.round(r.width) + 'px'; b.style.height = Math.round(r.height) + 'px'; b.style.padding = '0'; b.style.flex = 'none'; b.style.minWidth = '0'; }
      a.insertAdjacentElement(where, b);
    }
    dots();
  }
  let queued = false;
  function later() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; if (!cfg) return; button(); dots(); Object.keys(feats).forEach((k) => { if (has(k) && feats[k].tick) safe(feats[k].tick, null); }); }, 80);
  }

  X.setup = function (c) {
    cfg = X.cfg = Object.assign({ features: [] }, c);
    KEY = 'kk-extras-' + cfg.game;
    load();
    touch();
    save();
    Object.keys(feats).forEach((k) => { if (has(k) && feats[k].init) safe(() => feats[k].init(cfg[k] || {}), null); });
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest && e.target.closest('[data-kkx-open]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      open();
    }, true);
    // 출석(attend.js 의 kkattend, 자체 출석은 apply_extras 가 같은 이벤트를 보낸다)을 처음 받으면 알림 설명 창.
    document.addEventListener('kkattend', () => setTimeout(askNotify, 900));
    // 자체 출석(층층·Nitro)은 이 파일보다 먼저 켜질 때 받으므로 표시만 남긴다.
    if (window.__kkxAttend) setTimeout(askNotify, 2500);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { plan(); } else { touch(); later(); } });
    const go = () => {
      css();
      try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* */ }
      window.addEventListener('resize', later);
      later();
      setInterval(later, 2000);
      // 시간이 흐르며 바뀌는 칸(선물 상자)만 열려 있을 때 5초마다 다시 그린다. 룰렛이 도는 중에는 그리지 않는다.
      setInterval(() => {
        if (!root || !feats[tab] || !feats[tab].live) return;
        if (Object.keys(feats).some((k) => feats[k].busy && safe(feats[k].busy, false))) return;
        paint();
      }, 5000);
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  };
  X.feature = function (name, f) { feats[name] = f; };
  X.ev = ev;
  X.once = once;
  X.last = last;
  X.best = best;
  X.good = good;
  X.open = open;
  X.close = close;
  X.paint = paint;
  X.act = act;
  X.on = on;
  X.modal = modal;
  X.askNotify = askNotify;
  X.plan = plan;
  X.util = { LANG, T, pick, esc, safe, dayKey, hash, rng, now, rewound, give, fmt, gotText, usable, has, SHOT, save, touch,
    get st() { return st; }, setMsg(m) { msg = m; }, get tab() { return tab; } };
  Object.defineProperty(X, 'isOpen', { get: () => !!root });
})();

// 매일 미션 3개(재방문 묶음 12-12). 날짜로 3개를 고른다(다시 켜도 같음). 각각 받기 + 셋 다 받으면 보너스.
// 설정: missions: { pay: 3, bonus: 5, pool: [{ id, ev, kind: 'count'|'best', need: [3, 5], icon, text: { ko: '{n}판 하기', en, ja } }] }
//   kind 'count' 는 오늘 KKX.ev(ev) 합계, 'best' 는 오늘 KKX.best(ev, n) 의 가장 큰 값.
(function () {
  'use strict';
  const X = window.KKX;
  if (!X || !X.feature) return;
  const U = X.util;
  const TEXT = {
    ko: { tab: '미션', sub: '매일 새 미션 3개. 셋 다 하면 보너스!', claim: '받기', got: '받음', all: (s) => `셋 다 받으면 보너스 ${s}`, allGo: (s) => `보너스 ${s} 받기`, allDone: '오늘 미션 끝! 내일 새 미션이 와요' },
    en: { tab: 'Missions', sub: '3 new missions every day. Finish all for a bonus!', claim: 'Claim', got: 'Done', all: (s) => `Claim all three for a ${s} bonus`, allGo: (s) => `Claim bonus ${s}`, allDone: 'All done! New missions tomorrow' },
    ja: { tab: 'ミッション', sub: '毎日新しいミッション3つ。全部でボーナス!', claim: '受け取る', got: '済み', all: (s) => `3つ受け取るとボーナス ${s}`, allGo: (s) => `ボーナス ${s} を受け取る`, allDone: '今日のミッション完了!明日また新しいミッション' },
  };
  const T = TEXT[U.LANG];
  let c = null;

  function today() {
    const st = U.st;
    U.touch();
    const day = st.d.day;
    let m = st.f.mis;
    if (!m || m.day !== day) {
      const r = U.rng(U.hash(`${X.cfg.game}|mis|${day}`));
      const pool = c.pool.slice();
      const list = [];
      while (list.length < 3 && pool.length) {
        const p = pool.splice(Math.floor(r() * pool.length), 1)[0];
        const needs = [].concat(p.need);
        list.push({ id: p.id, need: needs[Math.floor(r() * needs.length)] });
      }
      m = st.f.mis = { day, list, got: list.map(() => false), all: false };
      U.save();
    }
    return m;
  }
  const def = (id) => c.pool.find((p) => p.id === id) || {};
  function have(it) {
    const p = def(it.id);
    const d = U.st.d;
    const v = p.kind === 'best' ? (d.b[p.ev] || 0) : (d.c[p.ev] || 0);
    return Math.min(it.need, v);
  }
  function view() {
    const m = today();
    return m.list.map((it, i) => ({ it, i, p: def(it.id), have: have(it), got: m.got[i] }));
  }
  function ready() {
    if (!U.usable() || U.rewound()) return false;
    const m = today();
    return view().some((v) => !v.got && v.have >= v.it.need) || (m.got.every(Boolean) && !m.all);
  }
  function paint() {
    const m = today();
    const rows = view().map((v) => {
      const t = U.pick(v.p.text).replace('{n}', Number(v.it.need).toLocaleString());
      const done = v.have >= v.it.need;
      const btn = v.got ? `<span class="kkx-done">✔ ${U.esc(T.got)}</span>`
        : `<button class="${done ? 'kkx-go' : ''}" data-kkx="mis:${v.i}" ${done && U.usable() ? '' : 'disabled'}>${U.esc(done ? `${T.claim} ${U.fmt(c.pay)}` : `${Number(v.have).toLocaleString()}/${Number(v.it.need).toLocaleString()}`)}</button>`;
      return `<div class="kkx-li" data-kkx-mission="${U.esc(v.it.id)}"><span class="kkx-ic">${v.p.icon || '🎯'}</span><span class="kkx-tx">${U.esc(t)}<div class="kkx-bar"><i style="width:${Math.round((v.have / v.it.need) * 100)}%"></i></div></span>${btn}</div>`;
    }).join('');
    const allGot = m.got.every(Boolean);
    const foot = m.all ? `<p class="kkx-note">${U.esc(T.allDone)}</p>`
      : allGot ? `<div class="kkx-row"><button class="kkx-go" data-kkx="misall" ${U.usable() ? '' : 'disabled'}>${U.esc(T.allGo(U.fmt(c.bonus)))}</button></div>`
        : `<p class="kkx-note">${U.esc(T.all(U.fmt(c.bonus)))}</p>`;
    return `<p class="kkx-sub">${U.esc(T.sub)}</p>${rows}${foot}`;
  }
  X.feature('missions', {
    tab: { ko: TEXT.ko.tab, en: TEXT.en.tab, ja: TEXT.ja.tab },
    init(conf) {
      c = Object.assign({ pay: 1, bonus: 2, pool: [] }, conf);
      X.act('mis', (i) => {
        const m = today();
        const v = view()[+i];
        if (!v || v.got || v.have < v.it.need || U.rewound()) return;
        if (!U.give(c.pay)) { U.setMsg(U.T.fail); X.paint(); return; }
        m.got[+i] = true;
        U.save();
        U.setMsg(U.T.got(U.gotText(c.pay)));
        X.paint();
      });
      X.act('misall', () => {
        const m = today();
        if (m.all || !m.got.every(Boolean) || U.rewound()) return;
        if (!U.give(c.bonus)) { U.setMsg(U.T.fail); X.paint(); return; }
        m.all = true;
        U.st.cnt.allDone = (U.st.cnt.allDone || 0) + 1;
        U.save();
        U.setMsg(U.T.got(U.gotText(c.bonus)));
        X.paint();
      });
    },
    show() { return c && c.pool.length >= 3; },
    ready,
    paint,
  });
})();

// 업적(재방문 묶음 12-12): 게임 기록(세기·최고 기록)에서 단계별 10~20개. 단계를 채우면 받기 단추.
// 설정: achieve: { pay: [1, 2, 4], list: [{ key: 'play', src: 'cnt'|'best', tiers: [5, 25, 100], icon: '🎮', text: { ko: '{n}판 하기', en, ja }, pay: [..] }] }
//   src 'cnt' 는 KKX.ev(key) 누적(기본 제공: days 들른 날, allDone 미션 다 한 날, spins 룰렛, gifts 선물 상자),
//   'best' 는 KKX.best(key, n) 의 전체 최고.
(function () {
  'use strict';
  const X = window.KKX;
  if (!X || !X.feature) return;
  const U = X.util;
  const TEXT = {
    ko: { tab: '업적', sub: (a, b) => `업적 ${a}/${b} · 단계를 채우면 보상을 받아요`, claim: '받기', got: '받음' },
    en: { tab: 'Trophies', sub: (a, b) => `Trophies ${a}/${b} · Reach each tier for a reward`, claim: 'Claim', got: 'Done' },
    ja: { tab: '実績', sub: (a, b) => `実績 ${a}/${b} · 段階を達成すると報酬`, claim: '受け取る', got: '済み' },
  };
  const T = TEXT[U.LANG];
  let c = null;
  let all = [];
  function value(a) {
    const st = U.st;
    return a.src === 'best' ? (st.best[a.key] || 0) : (st.cnt[a.key] || 0);
  }
  function list() {
    const got = (U.st.f.ach && U.st.f.ach.got) || [];
    return all.map((a) => { const v = Math.min(a.need, value(a)); return Object.assign({}, a, { have: v, done: v >= a.need, got: got.indexOf(a.id) >= 0 }); });
  }
  const ready = () => U.usable() && !U.rewound() && list().some((a) => a.done && !a.got);
  function paint() {
    const l = list();
    // 받을 것 → 진행 중 → 받은 것 순서. 같은 줄(key)에서는 다음 단계 하나만 진행 중으로 보인다.
    const shown = l.filter((a) => a.got || a.done || !l.some((b) => b.key === a.key && !b.done && b.tier < a.tier));
    const rank = (a) => (a.done && !a.got ? 0 : !a.done ? 1 : 2);
    shown.sort((a, b) => rank(a) - rank(b));
    const rows = shown.map((a) => {
      const t = U.pick(a.text).replace('{n}', Number(a.need).toLocaleString());
      const btn = a.got ? `<span class="kkx-done">✔ ${U.esc(T.got)}</span>`
        : a.done ? `<button class="kkx-go" data-kkx="ach:${U.esc(a.id)}" ${U.usable() ? '' : 'disabled'}>${U.esc(`${T.claim} ${U.fmt(a.pay)}`)}</button>`
          : `<span class="kkx-done">${Number(a.have).toLocaleString()}/${Number(a.need).toLocaleString()}</span>`;
      return `<div class="kkx-li" data-kkx-ach="${U.esc(a.id)}"><span class="kkx-ic">${a.icon || '🏅'}</span><span class="kkx-tx">${U.esc(t)}<small>${'★'.repeat(a.tier + 1)}${'☆'.repeat(Math.max(0, a.tiers - a.tier - 1))}</small>${a.done ? '' : `<div class="kkx-bar"><i style="width:${Math.round((a.have / a.need) * 100)}%"></i></div>`}</span>${btn}</div>`;
    }).join('');
    return `<p class="kkx-sub">${U.esc(T.sub(l.filter((a) => a.got).length, l.length))}</p>${rows}`;
  }
  X.feature('achieve', {
    tab: { ko: TEXT.ko.tab, en: TEXT.en.tab, ja: TEXT.ja.tab },
    init(conf) {
      c = Object.assign({ pay: [1, 2, 4], list: [] }, conf);
      all = [];
      c.list.forEach((g) => g.tiers.forEach((need, tier) => {
        const pay = (g.pay || c.pay)[Math.min(tier, (g.pay || c.pay).length - 1)];
        all.push({ id: `${g.key}_${need}`, key: g.key, src: g.src || 'cnt', need, tier, tiers: g.tiers.length, icon: g.icon, text: g.text, pay });
      }));
      X.act('ach', (id) => {
        const a = list().find((x) => x.id === id);
        if (!a || !a.done || a.got || U.rewound()) return;
        if (!U.give(a.pay)) { U.setMsg(U.T.fail); X.paint(); return; }
        const f = (U.st.f.ach = U.st.f.ach || { got: [] });
        f.got.push(id);
        U.save();
        U.setMsg(U.T.got(U.gotText(a.pay)));
        X.paint();
      });
    },
    show() { return all.length > 0; },
    ready,
    paint,
    list,
  });
})();

// 행운 룰렛(재방문 묶음 12-12): 하루 1번 무료. 그 뒤엔 앱 안에서 보상형 광고로 하루 3번까지(사용자가 단추를 눌렀을 때만).
// 광고 제거를 산 사람은 광고 없이 1번 더. 웹(브라우저·원스토어 웹)은 무료 1번만. 칸별 확률을 룰렛 아래에 보여 준다.
// 설정: roulette: { slices: [{ n: 5, w: 30 }, …8칸], ads: 3 }   n = 보상 수량, w = 비중(확률 = w / 합)
(function () {
  'use strict';
  const X = window.KKX;
  if (!X || !X.feature) return;
  const U = X.util;
  const TEXT = {
    ko: { tab: '룰렛', sub: '하루 한 번 무료로 돌려요', spin: '돌리기', free: '무료로 돌리기', extra: '한 번 더 (광고 제거 혜택)', ad: (n) => `광고 보고 돌리기 (${n}번 남음)`, adBusy: '광고를 불러오는 중…', adWait: '광고 준비 중이에요. 잠시 뒤 다시 열어 주세요', adFail: '광고를 끝까지 봐야 돌릴 수 있어요.', none: '오늘은 다 돌렸어요. 내일 또 만나요!', odds: '확률', big: '대박!' },
    en: { tab: 'Spin', sub: 'One free spin every day', spin: 'Spin', free: 'Free spin', extra: 'One more (ad-free perk)', ad: (n) => `Watch an ad to spin (${n} left)`, adBusy: 'Loading ad…', adWait: 'Ad not ready yet. Try again in a moment', adFail: 'Watch the whole ad to spin.', none: 'No spins left today. See you tomorrow!', odds: 'Odds', big: 'Jackpot!' },
    ja: { tab: 'ルーレット', sub: '1日1回無料で回せます', spin: '回す', free: '無料で回す', extra: 'もう1回(広告なし特典)', ad: (n) => `広告を見て回す(残り${n}回)`, adBusy: '広告を読み込み中…', adWait: '広告を準備中です。少し後でもう一度', adFail: '広告を最後まで見ると回せます。', none: '今日はもう回せません。また明日!', odds: '確率', big: '大当たり!' },
  };
  const T = TEXT[U.LANG];
  let c = null;
  let angle = 0;
  let shown = 0; // 화면에 그려 둔 각도(다시 그릴 때 이 각도에서 시작해 angle 로 돈다)
  let spinning = false;
  let busy = false;

  function today() {
    U.touch();
    const st = U.st;
    let r = st.f.rl;
    if (!r || r.day !== st.d.day) { r = st.f.rl = { day: st.d.day, free: 0, extra: 0, ad: 0 }; U.save(); }
    return r;
  }
  const native = () => X.native.available;
  // 광고 SDK 가 없는 앱(조수 웅덩이 등 광고 없는 앱)은 '광고 보고 돌리기'를 아예 내지 않는다
  const adSdk = () => { try { const A = window.AndroidAds; return !!(A && typeof A.showRewarded === 'function'); } catch (e) { return false; } };
  // 지금 돌릴 수 있는 방법: 'free' | 'extra' | 'ad' | ''
  function mode() {
    const r = today();
    if (U.rewound() || !U.usable()) return '';
    if (r.free < 1) return 'free';
    if (native() && X.native.noAds() && r.extra < 1) return 'extra';
    if (native() && !X.native.noAds() && adSdk() && r.ad < c.ads) return 'ad';
    return '';
  }
  const ready = () => mode() === 'free' || mode() === 'extra';
  function total() { return c.slices.reduce((a, s) => a + s.w, 0); }
  function roll() {
    let x = Math.random() * total();
    for (let i = 0; i < c.slices.length; i += 1) { x -= c.slices[i].w; if (x < 0) return i; }
    return c.slices.length - 1;
  }
  function wheel() {
    const n = c.slices.length;
    const step = 360 / n;
    const th = X.cfg.theme || {};
    const a = th.accent || '#FFC857';
    const b = th.line || 'rgba(255,255,255,.18)';
    const g = c.slices.map((s, i) => `${i % 2 ? b : a} ${i * step}deg ${(i + 1) * step}deg`).join(',');
    const labels = c.slices.map((s, i) => `<span style="position:absolute;left:50%;top:50%;transform:rotate(${i * step + step / 2}deg) translateY(-74px) rotate(${-(i * step + step / 2)}deg) translate(-50%,-50%);transform-origin:0 0;font-size:12px;font-weight:800;white-space:nowrap;color:${i % 2 ? (th.text || '#fff') : (th.accentText || '#1B2440')}">${U.esc(U.fmt(s.n))}</span>`).join('');
    return `<div style="position:relative;width:200px;height:200px;margin:4px auto 6px">
<div style="position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border-left:11px solid transparent;border-right:11px solid transparent;border-top:18px solid ${th.text || '#fff'};z-index:2;filter:drop-shadow(0 2px 2px rgba(0,0,0,.4))"></div>
<div class="kkx-wheel" style="position:absolute;inset:0;border-radius:50%;background:conic-gradient(${g});border:4px solid ${th.text || '#fff'};box-sizing:border-box;transform:rotate(${shown}deg);transition:transform 2.6s cubic-bezier(.17,.67,.21,1)">${labels}</div>
<div style="position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:${th.panel || '#1F2A4F'};border:3px solid ${th.text || '#fff'};box-sizing:border-box"></div></div>`;
  }
  function paint() {
    const m = mode();
    const sum = total();
    const odds = c.slices.map((s) => ({ n: s.n, p: s.w / sum })).reduce((acc, s) => { const f = acc.find((x) => x.n === s.n); if (f) f.p += s.p; else acc.push(Object.assign({}, s)); return acc; }, [])
      .sort((a, b) => a.n - b.n).map((s) => `${U.fmt(s.n)} ${(s.p * 100).toFixed(s.p < 0.1 ? 1 : 0)}%`).join(' · ');
    const wait = m === 'ad' && !busy && !X.native.adReady();   // 광고가 아직 안 들어왔으면 누를 수 없게(누르고 실패 안내를 보지 않게)
    const label = busy ? T.adBusy : wait ? T.adWait : m === 'free' ? T.free : m === 'extra' ? T.extra : m === 'ad' ? T.ad(c.ads - today().ad) : T.none;
    const btn = `<div class="kkx-row"><button class="${m === 'free' || m === 'extra' ? 'kkx-go' : ''}" data-kkx="spin" ${m && !spinning && !busy && !wait ? '' : 'disabled'}>${U.esc(spinning ? '…' : label)}</button></div>`;
    return `<p class="kkx-sub">${U.esc(T.sub)}</p>${wheel()}${btn}<p class="kkx-note">${U.esc(T.odds)}: ${U.esc(odds)}</p>`;
  }
  function spin(kind) {
    const r = today();
    const i = roll();
    const s = c.slices[i];
    // 보상은 바로 준다(돌아가는 중에 창을 닫아도 잃지 않게). 모양은 그 칸에서 멈춘다.
    if (!U.give(s.n)) { U.setMsg(U.T.fail); X.paint(); return; }
    if (kind === 'free') r.free += 1; else if (kind === 'extra') r.extra += 1; else r.ad += 1;
    U.st.cnt.spins = (U.st.cnt.spins || 0) + 1;
    U.save();
    const step = 360 / c.slices.length;
    const want = (360 - (i * step + step / 2)) % 360;
    angle = Math.ceil(angle / 360) * 360 + 360 * 5 + want;
    spinning = true;
    U.setMsg('');
    X.paint();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const w = document.querySelector('.kkx .kkx-wheel');
      if (w) w.style.transform = `rotate(${angle}deg)`;
      shown = angle;
    }));
    const big = s.n >= Math.max(...c.slices.map((x) => x.n));
    setTimeout(() => {
      spinning = false;
      shown = angle;
      U.setMsg((big ? `🎉 ${T.big} ` : '') + U.T.got(U.gotText(s.n)));
      if (X.isOpen && U.tab === 'roulette') X.paint();
      if (big) X.good('big');
    }, 2700);
  }
  X.feature('roulette', {
    tab: { ko: TEXT.ko.tab, en: TEXT.en.tab, ja: TEXT.ja.tab },
    init(conf) {
      c = Object.assign({ ads: 3, slices: [] }, conf);
      X.act('spin', () => {
        const m = mode();
        if (!m || spinning || busy) return;
        if (m !== 'ad') { spin(m); return; }
        busy = true;
        X.paint();
        X.native.showAd((ok) => {
          busy = false;
          if (ok && mode() === 'ad') spin('ad');
          else { U.setMsg(T.adFail); X.paint(); }
        });
      });
    },
    show() { return c && c.slices.length >= 4 && U.usable(); },
    ready,
    paint,
    busy: () => spinning,
  });
})();

// 선물 상자(재방문 묶음 12-12): 마지막으로 받은 뒤 지난 시간만큼 쌓인다(10분부터, 8시간에서 멈춤).
// 앱 안 + 보상형 광고 준비됨이면 '광고 보고 2배'와 '그냥 받기'를 같은 크기로 나란히(광고는 누를 때만).
// 광고 제거를 산 사람은 광고 없이 2배. 아이용(kids)·웹은 '받기' 하나.
// 설정: giftbox: { rate: 1, cap: 8, min: 10 }   rate = 한 시간에 쌓이는 수량(소수 가능, 받을 때 내림, 최소 1)
(function () {
  'use strict';
  const X = window.KKX;
  if (!X || !X.feature) return;
  const U = X.util;
  const H = 3600000;
  const TEXT = {
    ko: { tab: '선물', sub: (h) => `들르지 않은 동안 선물이 쌓여요 (10분부터, ${h}시간까지)`, claim: '받기', ad2: '광고 보고 2배', free2: '2배 받기 (광고 제거 혜택)', wait: (m) => `${m}분 뒤에 열 수 있어요`, full: '가득 찼어요!', filling: (p) => `${p}% 찼어요`, adFail: '광고를 끝까지 봐야 2배로 받을 수 있어요.', inside: (s) => `지금 상자 안: ${s}` },
    en: { tab: 'Gift', sub: (h) => `Gifts pile up while you're away (from 10 min, up to ${h} h)`, claim: 'Claim', ad2: 'Watch ad for 2x', free2: 'Claim 2x (ad-free perk)', wait: (m) => `Opens in ${m} min`, full: 'The box is full!', filling: (p) => `${p}% full`, adFail: 'Watch the whole ad to get 2x.', inside: (s) => `In the box: ${s}` },
    ja: { tab: 'ギフト', sub: (h) => `離れている間にギフトがたまります(10分から${h}時間まで)`, claim: '受け取る', ad2: '広告を見て2倍', free2: '2倍で受け取る(広告なし特典)', wait: (m) => `あと${m}分で開けられます`, full: 'いっぱいです!', filling: (p) => `${p}% たまりました`, adFail: '広告を最後まで見ると2倍になります。', inside: (s) => `箱の中: ${s}` },
  };
  const T = TEXT[U.LANG];
  let c = null;
  let busy = false;
  function box() {
    const st = U.st;
    if (!st.f.gb) { st.f.gb = { at: U.now() - H }; U.save(); } // 처음엔 1시간치를 담아 둔다(환영 선물)
    return st.f.gb;
  }
  function view() {
    const t = U.now();
    const at = box().at;
    const ms = U.rewound() || at > t ? 0 : Math.min(c.cap * H, t - at);
    const amount = ms < c.min * 60000 ? 0 : Math.max(1, Math.floor((c.rate * ms) / H));
    return { ms, amount, full: ms >= c.cap * H, pct: Math.floor((ms / (c.cap * H)) * 100), waitMin: Math.ceil(Math.max(0, c.min * 60000 - ms) / 60000) };
  }
  const ready = () => U.usable() && view().amount > 0;
  function paint() {
    const v = view();
    const n = X.native;
    const kids = !!X.cfg.kids;
    const perk = !kids && n.available && n.noAds();
    const ad = !kids && n.available && !perk && n.adReady();
    const ok = v.amount > 0 && U.usable() && !busy;
    const state = v.amount > 0 ? (v.full ? T.full : T.filling(v.pct)) : T.wait(v.waitMin);
    const btns = perk ? `<button class="kkx-go" data-kkx="gift:2" ${ok ? '' : 'disabled'}>${U.esc(T.free2)}</button>`
      : ad ? `<button class="kkx-go" data-kkx="gift:1" ${ok ? '' : 'disabled'}>${U.esc(T.claim)}</button><button class="kkx-go" data-kkx="gift:ad" ${ok ? '' : 'disabled'}>${U.esc(T.ad2)}</button>`
        : `<button class="kkx-go" data-kkx="gift:1" ${ok ? '' : 'disabled'}>${U.esc(T.claim)}</button>`;
    return `<p class="kkx-sub">${U.esc(T.sub(c.cap))}</p>
<div style="text-align:center;font-size:64px;line-height:1.1;margin:6px 0 2px;${v.amount ? '' : 'filter:grayscale(.7);opacity:.6'}">🎁</div>
<p class="kkx-sub" style="margin:0 0 4px;font-size:15px;font-weight:700">${U.esc(T.inside(v.amount ? U.fmt(v.amount) : '—'))}</p>
<div class="kkx-bar" style="height:8px;margin:0 8px"><i style="width:${Math.max(3, v.pct)}%"></i></div>
<p class="kkx-note">${U.esc(state)}</p><div class="kkx-row">${btns}</div>`;
  }
  function claim(mult) {
    const v = view();
    if (v.amount <= 0 || U.rewound()) return;
    const n = v.amount * mult;
    if (!U.give(n)) { U.setMsg(U.T.fail); X.paint(); return; }
    box().at = U.now();
    U.st.cnt.gifts = (U.st.cnt.gifts || 0) + 1;
    U.save();
    U.setMsg(U.T.got(U.gotText(n)));
    X.paint();
  }
  X.feature('giftbox', {
    tab: { ko: TEXT.ko.tab, en: TEXT.en.tab, ja: TEXT.ja.tab },
    live: true,
    init(conf) {
      c = Object.assign({ rate: 1, cap: 8, min: 10 }, conf);
      X.act('gift', (arg) => {
        if (busy) return;
        if (arg === '1') { claim(1); return; }
        if (arg === '2') { if (X.native.available && X.native.noAds() && !X.cfg.kids) claim(2); return; }
        if (arg === 'ad') {
          busy = true;
          X.paint();
          X.native.showAd((ok) => { busy = false; if (ok) claim(2); else { U.setMsg(T.adFail); X.paint(); } });
        }
      });
    },
    show() { return !!c && U.usable(); },
    ready,
    paint,
    busy: () => busy,
    // 가득 차는 시각(알림 예약용)
    fullAt() { return box().at + c.cap * H; },
  });
})();

// 결과 화면 '공유' 단추(재방문 묶음 12-12). 앱 안이면 기기 공유 창(KKX.native.share), 아니면 navigator.share, 둘 다 없으면 숨김.
// 설정: share: { near: '#result .btns', where: 'beforeend', text() { return '점수 글' }, url: 'https://…', cls: '' }
//   near 가 보일 때만 단추를 붙인다(결과 화면이 다시 그려지면 다시 붙인다). 아이용 앱에는 넣지 않는다.
(function () {
  'use strict';
  const X = window.KKX;
  if (!X || !X.feature) return;
  const U = X.util;
  const TEXT = { ko: { share: '공유' }, en: { share: 'Share' }, ja: { share: 'シェア' } };
  const T = TEXT[U.LANG];
  const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  let c = null;
  const can = () => X.native.available || typeof navigator.share === 'function';
  function text() {
    // msg 는 {n} 자리에 이번 실행의 마지막 기록(KKX.best(key, n))을 넣는다. 기록이 없으면 plain.
    const v = c.key ? X.last[c.key] : undefined;
    const t = c.text ? U.safe(() => c.text(), '') : v != null && c.msg ? U.pick(c.msg).replace('{n}', Number(v).toLocaleString()) : U.pick(c.plain);
    return t || document.title;
  }
  function go() {
    const body = text();
    const url = c.url || location.href.split('#')[0].split('?')[0];
    if (X.native.available) { X.native.share(`${body}\n${url}`); X.ev('share'); return; }
    try { navigator.share({ title: document.title, text: body, url }).then(() => X.ev('share'), () => { /* 닫음 */ }); } catch (e) { /* 막힘 */ }
  }
  function tick() {
    if (!c || !c.near || !can()) return;
    for (const sel of String(c.near).split('|')) {
      let a = null;
      try { a = document.querySelector(sel); } catch (e) { a = null; }
      if (!a || !(a.offsetParent || getComputedStyle(a).position === 'fixed')) continue;
      const host = (c.where || 'beforeend') === 'beforeend' || c.where === 'afterbegin' ? a : a.parentElement;
      if (host && host.querySelector(':scope > [data-kkx-share]')) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-kkx-share', '');
      b.className = c.cls || 'kkx-share';
      b.innerHTML = `${ICON}<span>${U.esc(T.share)}</span>`;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); go(); });
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'].forEach((n) => b.addEventListener(n, (e) => e.stopPropagation()));
      a.insertAdjacentElement(c.where || 'beforeend', b);
      return;
    }
  }
  X.feature('share', {
    init(conf) { c = Object.assign({}, conf); },
    tick,
    go,
  });
})();

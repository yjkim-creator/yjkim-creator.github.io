// 7일 출석 보상 웹 공용 모듈 (쿵쿵랩 웹 게임). 원본: AppFactory/shared/attend/attend.js → 게임 src/attend.js 로 복사(apply_attend.py).
// 하루 한 번(기기 날짜 기준) 첫 화면에 작은 창을 띄워 도장을 찍고 보상을 준다. 7칸을 다 채우면 다음 날 1칸부터 다시.
// 빠진 날이 있어도 칸은 이어진다(벌칙 없음). 저장은 이 기기 localStorage('kk-attend-{game}').
//
// 게임 쪽:
//   kkAttend.setup({
//     game: 'lanternlink',
//     unit: { ko: '힌트', en: 'hints', ja: 'ヒント' }, icon: '💡',
//     rewards: [1, 1, 2, 1, 2, 2, 5],            // 1~7일째 수량(7일째가 큰 보상)
//     label(day, n) { return '…' },              // (선택) 칸에 쓸 글. 없으면 '💡 2'
//     grant(day, n) { …저장까지 끝내고 },         // false 를 돌려주거나 throw 하면 도장을 찍지 않는다
//     when() { return true },                    // (선택) 지금 출석을 쓸 수 있는지(예: 앱 안에서만 힌트가 세어질 때)
//     home() { return true },                    // (선택) 지금 창을 띄워도 되는 첫 화면인지
//     theme: { panel, text, mute, accent, accentText, line, bg, font },
//   });
//   kkAttend.open()  kkAttend.enabled()  kkAttend.canClaim()
(function () {
  'use strict';
  if (window.kkAttend) return;
  const NAV = navigator.language || '';
  const LANG = /^ja/i.test(NAV) ? 'ja' : /^ko/i.test(NAV) ? 'ko' : 'en';
  const SHOT = /shot=|demo/.test(location.hash + location.search);
  const TEXT = {
    ko: { title: '출석 도장', sub: '매일 들러서 도장을 찍어요. 7일째엔 큰 선물!', day: (d) => `${d}일째`, claim: '도장 찍고 받기', done: '오늘 도장을 찍었어요. 내일 또 만나요!', got: (s) => `${s} 받았어요!`, close: '닫기', fail: '지금은 받을 수 없어요. 잠시 뒤 다시 해 주세요.' },
    en: { title: 'Daily Stamps', sub: 'Visit every day to collect stamps. Big gift on day 7!', day: (d) => `Day ${d}`, claim: 'Stamp & claim', done: 'Stamped for today. See you tomorrow!', got: (s) => `Got ${s}!`, close: 'Close', fail: 'Could not claim right now. Please try again.' },
    ja: { title: '出席スタンプ', sub: '毎日来てスタンプを集めよう。7日目は大きなプレゼント!', day: (d) => `${d}日目`, claim: 'スタンプを押して受け取る', done: '今日のスタンプを押しました。また明日!', got: (s) => `${s} を受け取りました!`, close: '閉じる', fail: '今は受け取れません。少ししてからもう一度お試しください。' },
  };
  const T = TEXT[LANG];
  const pick = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || v.ko || '') : (v || ''));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };

  let cfg = null;
  let KEY = '';
  let st = { day: '', n: 0, pop: '', at: 0 };
  function load() { try { st = Object.assign({ day: '', n: 0, pop: '', at: 0 }, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) { /* 처음 */ } st.n = Math.max(0, Math.min(7, st.n | 0)); }
  function save() { if (SHOT) return; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 저장이 막혀도 게임은 돈다 */ } }

  const enabled = () => !!cfg && (!cfg.when || !!safe(cfg.when, false));
  // 기기 시계를 되돌리면(마지막으로 받은 시각보다 이르면) 받지 못한다. 앞으로 돌리는 것은 막지 못한다(서버 시각 없음).
  const fresh = () => st.day !== today() && !(st.at > Date.now());
  const canClaim = () => { load(); return enabled() && fresh(); };
  // 오늘 찍을 칸(1~7). 7칸을 다 채웠으면 1칸부터 다시.
  const nextSlot = () => (st.n >= 7 ? 1 : st.n + 1);
  const amount = (d) => Math.max(0, Math.floor(Number(cfg.rewards[d - 1]) || 0));
  const label = (d) => (cfg.label ? safe(() => cfg.label(d, amount(d)), '') : `${cfg.icon || '🎁'} ${amount(d).toLocaleString()}`);
  const gotText = (d) => `${cfg.icon || '🎁'} ${pick(cfg.unit)} ${cfg.label ? label(d) : amount(d).toLocaleString()}`;

  let root = null;
  let prevBack = null;
  function css() {
    if (document.getElementById('kkat-css')) return;
    const th = Object.assign({ bg: 'rgba(10,14,28,.6)', panel: '#1F2A4F', text: '#EEF3FC', mute: '#9FB0D3', accent: '#FFC857', accentText: '#1B2440', line: 'rgba(255,255,255,.12)', font: 'inherit' }, cfg.theme || {});
    const s = document.createElement('style');
    s.id = 'kkat-css';
    s.textContent = `
.kkat{position:fixed;inset:0;z-index:2147482980;display:flex;align-items:center;justify-content:center;background:${th.bg};font-family:${th.font};-webkit-user-select:none;user-select:none;animation:kkatIn .16s ease-out}
@keyframes kkatIn{from{opacity:0}to{opacity:1}}
.kkat .kkat-p{box-sizing:border-box;width:min(92vw,400px);background:${th.panel};color:${th.text};border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 14px 12px;border:1px solid ${th.line}}
.kkat h2{margin:0;font-size:19px;text-align:center}
.kkat .kkat-sub{margin:4px 0 12px;text-align:center;font-size:13px;color:${th.mute};line-height:1.4}
.kkat .kkat-g{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.kkat .kkat-c{position:relative;box-sizing:border-box;min-height:64px;border-radius:12px;border:2px solid ${th.line};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px 2px;text-align:center}
.kkat .kkat-c small{font-size:11px;color:${th.mute};font-weight:700}
.kkat .kkat-c b{font-size:14px;font-variant-numeric:tabular-nums;line-height:1.2;word-break:keep-all}
.kkat .kkat-c.kkat-big{grid-column:span 2;border-color:${th.accent}}
.kkat .kkat-c.kkat-big b{font-size:17px}
.kkat .kkat-c.kkat-now{border-color:${th.accent};background:${th.accent};color:${th.accentText}}
.kkat .kkat-c.kkat-now small{color:${th.accentText};opacity:.85}
.kkat .kkat-c.kkat-got{opacity:.55}
.kkat .kkat-c.kkat-got::after{content:'✔';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;color:${th.accent};text-shadow:0 1px 3px rgba(0,0,0,.35)}
.kkat .kkat-msg{min-height:20px;margin:10px 0 0;text-align:center;font-size:14px;font-weight:700}
.kkat .kkat-row{display:flex;gap:8px;margin-top:10px}
.kkat button{flex:1;font:inherit;font-weight:700;font-size:15px;border:0;border-radius:12px;min-height:48px;padding:10px 12px;cursor:pointer;background:${th.line};color:${th.text}}
.kkat button.kkat-go{flex:2;background:${th.accent};color:${th.accentText}}`;
    document.head.appendChild(s);
  }
  function paint(msg) {
    load();
    const claimable = enabled() && fresh();
    const slot = claimable ? nextSlot() : 0;
    // 보이는 칸: 오늘 찍을 칸이 1이면 지난 7칸은 비워서 새로 시작하는 모습으로.
    const filled = claimable ? (slot === 1 ? 0 : st.n) : st.n;
    let cells = '';
    for (let d = 1; d <= 7; d += 1) {
      const cls = ['kkat-c', d === 7 ? 'kkat-big' : '', d <= filled ? 'kkat-got' : '', d === slot ? 'kkat-now' : ''].filter(Boolean).join(' ');
      cells += `<div class="${cls}"><small>${esc(T.day(d))}</small><b>${esc(label(d))}</b></div>`;
    }
    root.innerHTML = `<div class="kkat-p" role="dialog" aria-label="${esc(T.title)}"><h2>📅 ${esc(T.title)}</h2><p class="kkat-sub">${esc(T.sub)}</p>
<div class="kkat-g">${cells}</div><p class="kkat-msg">${esc(msg || (claimable ? '' : T.done))}</p>
<div class="kkat-row">${claimable ? `<button class="kkat-go" data-kkat="claim">${esc(T.claim)}</button>` : ''}<button data-kkat="close">${esc(T.close)}</button></div></div>`;
  }
  function claim() {
    load();
    if (!enabled() || !fresh()) return;
    const d = nextSlot();
    let ok = true;
    try { if (cfg.grant(d, amount(d)) === false) ok = false; } catch (e) { ok = false; }
    if (!ok) { paint(T.fail); return; }
    st.day = today();
    st.at = Date.now();
    st.n = d;
    save();
    paint(T.got(gotText(d)));
    try { document.dispatchEvent(new CustomEvent('kkattend', { detail: { day: d, amount: amount(d) } })); } catch (e) { /* */ }
  }
  function open() {
    if (!cfg) return;
    css();
    if (!root) {
      root = document.createElement('div');
      root.className = 'kkat';
      // 게임의 '화면 아무 데나 톡' 입력이 뒤에서 반응하지 않게 막고, 바깥을 누르면 닫는다.
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'wheel'].forEach((ev) => root.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev !== 'click') return;
        if (e.target === root) { close(); return; }
        const b = e.target.closest && e.target.closest('[data-kkat]');
        if (!b) return;
        if (b.getAttribute('data-kkat') === 'close') close();
        else claim();
      }));
      document.body.appendChild(root);
      prevBack = window.appBack;
      window.appBack = () => { close(); return true; };
    }
    paint();
  }
  function close() {
    if (!root) return;
    root.remove();
    root = null;
    window.appBack = prevBack;
    prevBack = null;
  }
  // 하루 한 번, 첫 화면이고 다른 창이 없을 때 띄운다.
  function maybePop() {
    if (!cfg || root || SHOT) return;
    load();
    if (st.pop === today() || !canClaim()) return;
    if (cfg.home && !safe(cfg.home, false)) return;
    if (document.querySelector('.kk-rank,.kkib,.kkns,.kkps')) return;
    st.pop = today();
    save();
    open();
  }

  window.kkAttend = {
    setup(c) {
      cfg = Object.assign({ rewards: [1, 1, 1, 1, 1, 1, 3] }, c);
      KEY = 'kk-attend-' + cfg.game;
      load();
      const go = () => { setTimeout(maybePop, 1800); setInterval(maybePop, 2000); };
      if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    },
    open, close, enabled, canClaim,
    get isOpen() { return !!root; },
  };
})();

// 공지사항·우편함 웹 공용 모듈 (쿵쿵랩 웹 게임). 원본: AppFactory/shared/inbox/inbox.js → 게임 src/inbox.js 로 복사(apply_inbox.py).
// 서버는 랭킹과 같은 Firebase kungkunglab-rank Firestore(REST). 별지기 Unity KKInbox.cs 와 같은 칸을 읽는다.
//   inbox/{앱}/notices/{id}             누구나 읽기 — 공지
//   inbox/{앱}/mail/{id}                누구나 읽기 — 모두에게 보내는 우편(보상)
//   inbox/{앱}/users/{uid}/mail/{id}    본인만 읽기 — 랭킹에 참여해 익명 로그인한 사람에게만(새 로그인은 하지 않음)
// 문서 칸: t·b {ko,en,ja} 제목·본문, from·to 기간, os all/ios/android/web/app, minVer, pin, pop(켤 때 한 번), r {보상: 수량}, url.
// 쓰기는 운영 도구(inbox_admin.py)만. 읽음·받음은 이 기기(localStorage)에 적는다.
//
// 게임 쪽:
//   kkInbox.setup({
//     app: 'tiertop',                                     // Firestore 앱 이름
//     rewards: { stars: { ko: '별', en: 'stars', ja: '星', icon: '⭐' } },   // 이 게임이 아는 보상 이름
//     grant(name, n) { ... 저장까지 끝내고 true },         // 모르는 이름이면 false
//     near: '.kk-vib|#sound', where: 'afterend',          // 봉투 단추를 붙일 곳(첫 번째로 보이는 것). where: afterend·beforebegin·below·corner
//     corner: 'tr', home() { return true },               // 붙일 곳이 없을 때 화면 모서리. home(): 지금 첫 화면인지(켤 때 공지 띄우기)
//     theme: { panel, text, mute, accent, accentText, line, bg, font },
//     version: '1.5.0',                                   // 알면(minVer 판단). 모르면 minVer 글은 숨긴다
//     usable(name) { return true },                       // (선택) 이 보상을 지금 받아 쓸 수 있는지
//     links: false,                                       // 바깥 주소(url) 단추를 숨긴다(아이용 앱)
//   rewards 의 각 항목에 fmt(n) 을 주면 수량을 그 글로 보인다(예: '30분치').
//   });
//   kkInbox.open()  kkInbox.refresh()  kkInbox.unread()
(function () {
  'use strict';
  if (window.kkInbox) return;
  const CONFIG = { apiKey: 'AIzaSyDIyZn6P40oPDt-Hhn5K-KxErH6AgUApFc', projectId: 'kungkunglab-rank' };
  const DOCS = `https://firestore.googleapis.com/v1/projects/${CONFIG.projectId}/databases/(default)/documents`;
  const NAV = navigator.language || '';
  const LANG = /^ja/i.test(NAV) ? 'ja' : /^ko/i.test(NAV) ? 'ko' : 'en';
  const SHOT = /shot=|demo/.test(location.hash + location.search);
  const EVERY = 30 * 60 * 1000; // 서버는 30분에 한 번만 읽는다(무료 요금제 하루 읽기 5만 건)
  const TEXT = {
    ko: {
      title: '공지·우편함', notices: '공지', mail: '우편함', none: '새 소식이 없어요', noMail: '받은 우편이 없어요', close: '닫기',
      claim: '받기', claimed: '받음', claimAll: '모두 받기', got: (s) => `${s} 받았어요!`, offline: '인터넷에 연결되면 소식을 볼 수 있어요.',
      needNet: '인터넷에 연결된 뒤 받을 수 있어요', until: (d) => `${d}까지`, more: '자세히 보기', loading: '불러오는 중…', attend: '📅 출석',
      personal: '나에게 온 우편', unknown: '앱을 업데이트하면 받을 수 있어요', appOnly: '앱에서 받을 수 있어요',
    },
    en: {
      title: 'News & Mail', notices: 'News', mail: 'Mail', none: 'No news yet', noMail: 'No mail yet', close: 'Close',
      claim: 'Claim', claimed: 'Claimed', claimAll: 'Claim all', got: (s) => `Got ${s}!`, offline: 'Connect to the internet to see news.',
      needNet: 'Connect to the internet to claim', until: (d) => `until ${d}`, more: 'More', loading: 'Loading…', attend: '📅 Stamps',
      personal: 'For you', unknown: 'Update the app to claim this', appOnly: 'Claim this in the app',
    },
    ja: {
      title: 'お知らせ・メール', notices: 'お知らせ', mail: 'メール', none: 'お知らせはありません', noMail: 'メールはありません', close: '閉じる',
      claim: '受け取る', claimed: '受取済み', claimAll: 'すべて受け取る', got: (s) => `${s} を受け取りました!`, offline: 'インターネットに接続するとお知らせを見られます。',
      needNet: 'インターネット接続後に受け取れます', until: (d) => `${d}まで`, more: 'くわしく', loading: '読み込み中…', attend: '📅 出席',
      personal: 'あなたへ', unknown: 'アプリを更新すると受け取れます', appOnly: 'アプリで受け取れます',
    },
  };
  const T = TEXT[LANG];
  const pick = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || v.ko || '') : (v || ''));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ua = navigator.userAgent || '';
  const OS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  // 웹판(원스토어 포함)은 github.io 주소에서 돈다. 앱(Play·iOS)은 앱 안의 파일·자체 주소로 연다(live.js 와 같은 판단).
  const IS_WEB = location.protocol === 'https:' && /\.github\.io$/.test(location.hostname);

  let cfg = null;
  let KEY = '';
  let local = { read: [], popped: [], claimed: [], at: 0, n: [], m: [], u: [] };
  let srvSkew = null;     // 서버 시각 - 기기 시각(이번 실행에서 서버에 닿았을 때만 알 수 있다)
  let busy = false;
  let online = false;     // 이번 실행에서 서버 목록을 받았는지
  const subs = [];

  function load() {
    try { local = Object.assign({ read: [], popped: [], claimed: [], at: 0, n: [], m: [], u: [] }, JSON.parse(localStorage.getItem(KEY) || '{}') || {}); } catch (e) { /* 처음 */ }
  }
  function save() { if (SHOT) return; try { localStorage.setItem(KEY, JSON.stringify(local)); } catch (e) { /* 저장이 막혀도 게임은 돈다 */ } }
  const now = () => Date.now() + (srvSkew || 0);

  // ---------- 서버
  function timed(url, opt, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = setTimeout(() => ctl && ctl.abort(), ms || 8000);
    return fetch(url, Object.assign({}, opt, { signal: ctl && ctl.signal })).finally(() => clearTimeout(t));
  }
  async function json(url, opt) {
    const r = await timed(url, opt);
    if (!r.ok) throw new Error(`http ${r.status}`);
    return r.json();
  }
  function val(v) {
    if (!v) return undefined;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('timestampValue' in v) return Date.parse(v.timestampValue);
    if ('mapValue' in v) { const o = {}; const f = (v.mapValue && v.mapValue.fields) || {}; Object.keys(f).forEach((k) => { o[k] = val(f[k]); }); return o; }
    return undefined;
  }
  // runQuery 는 결과마다 서버 시각(readTime)을 함께 준다 → 기기 시계를 되돌려 지난 우편을 받는 일을 막는다.
  async function query(parent, coll, token) {
    const head = { 'Content-Type': 'application/json' };
    if (token) head.Authorization = `Bearer ${token}`;
    const rows = await json(`${DOCS}/${parent}:runQuery`, {
      method: 'POST', headers: head,
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coll }], limit: 100 } }),
    });
    const out = [];
    (rows || []).forEach((row) => {
      if (row.readTime) srvSkew = Date.parse(row.readTime) - Date.now();
      if (!row.document) return;
      const f = row.document.fields || {};
      const id = row.document.name.split('/').pop();
      const it = { id, kind: coll === 'notices' ? 'n' : 'm', t: val(f.t) || {}, b: val(f.b) || {}, from: val(f.from) || 0, to: val(f.to) || 0, os: val(f.os) || 'all', minVer: val(f.minVer) || '', pin: !!val(f.pin), pop: !!val(f.pop), r: val(f.r) || null, url: val(f.url) || '' };
      out.push(it);
    });
    return out;
  }
  // 개인 우편: 랭킹(leaderboard.js)에 참여해 둔 익명 계정이 있을 때만. 새 계정은 만들지 않는다.
  async function personalToken() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem('kk-rank-profile') || '{}') || {}; } catch (e) { return null; }
    if (!p.agreed || !p.refresh || !p.uid) return null;
    const out = await json(`https://securetoken.googleapis.com/v1/token?key=${CONFIG.apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(p.refresh)}`,
    });
    return out && out.id_token ? { uid: out.user_id || p.uid, token: out.id_token } : null;
  }
  let pending = null;
  function refresh(force) {
    if (pending) return pending;
    pending = fetchAll(force).finally(() => { pending = null; });
    return pending;
  }
  async function fetchAll(force) {
    if (!cfg || busy || SHOT) return;
    if (typeof navigator.onLine === 'boolean' && !navigator.onLine) return;
    if (!force && Date.now() - local.at < EVERY && Date.now() >= local.at) return;
    busy = true;
    try {
      const base = `inbox/${cfg.app}`;
      const [n, m] = await Promise.all([query(base, 'notices'), query(base, 'mail')]);
      let u = [];
      try {
        const pt = await personalToken();
        if (pt) u = (await query(`${base}/users/${pt.uid}`, 'mail', pt.token)).map((x) => Object.assign(x, { personal: true }));
      } catch (e) { u = local.u || []; }
      local.n = n; local.m = m; local.u = u; local.at = Date.now();
      online = true;
      prune();
      save();
      changed();
    } catch (e) { /* 인터넷이 없거나 서버가 안 되면 다음에 다시 */ } finally { busy = false; }
  }
  // 서버에서 사라진 글의 기록은 지운다(기록이 끝없이 쌓이지 않게).
  function prune() {
    // 목록이 잘렸을 수 있으면(100개) 지우지 않는다(빠진 우편의 '받음' 기록을 잃으면 다시 받을 수 있다).
    if ([local.n, local.m, local.u].some((x) => (x || []).length >= 100)) return;
    const keep = new Set([].concat(local.n, local.m, local.u).map(keyOf));
    ['read', 'popped', 'claimed'].forEach((k) => { local[k] = (local[k] || []).filter((x) => keep.has(x)); });
  }
  const keyOf = (it) => (it.personal ? 'u:' : (it.kind || (it.r ? 'm' : 'n')) + ':') + it.id;
  function cmpVer(a, b) {
    const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i += 1) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
    return 0;
  }
  function visible(it) {
    const t = now();
    if (it.from && it.from > t) return false;
    if (it.to && it.to <= t) return false;
    const os = it.os || 'all';
    if (os === 'ios' && OS !== 'ios') return false;
    if (os === 'android' && OS !== 'android') return false;
    if (os === 'web' && !IS_WEB) return false;
    if (os === 'app' && IS_WEB) return false;
    if (it.minVer && (!cfg.version || cmpVer(cfg.version, it.minVer) < 0)) return false;
    return true;
  }
  const notices = () => (local.n || []).filter(visible).sort((a, b) => (a.pin !== b.pin ? (a.pin ? -1 : 1) : b.from - a.from));
  const mails = () => [].concat(local.u || [], local.m || []).filter(visible).sort((a, b) => (a.personal !== b.personal ? (a.personal ? -1 : 1) : b.from - a.from));
  const known = (it) => !!it.r && Object.keys(it.r).length > 0 && Object.keys(it.r).every((k) => cfg.rewards && cfg.rewards[k]);
  // 이 기기에서 지금 받아 쓸 수 있는 보상인지(예: 힌트는 앱 안에서만 수가 센다). 아니면 받기 단추 대신 안내만.
  const usable = (it) => known(it) && (!cfg.usable || Object.keys(it.r).every((k) => { try { return !!cfg.usable(k); } catch (e) { return false; } }));
  const isClaimed = (it) => local.claimed.indexOf(keyOf(it)) >= 0;
  const isRead = (it) => local.read.indexOf(keyOf(it)) >= 0 || local.popped.indexOf(keyOf(it)) >= 0;
  function unread() {
    if (!cfg) return 0;
    return notices().filter((n) => !isRead(n)).length
      + mails().filter((m) => (m.r && usable(m) ? !isClaimed(m) : !isRead(m))).length;
  }
  function changed() { paintDots(); subs.forEach((f) => { try { f(); } catch (e) { /* */ } }); if (root) paint(); }

  // ---------- 받기
  function rewardText(r) {
    return Object.keys(r || {}).map((k) => {
      const d = (cfg.rewards && cfg.rewards[k]) || {};
      const n = Number(r[k]) || 0;
      return `${d.icon || '🎁'} ${pick(d) || k} ${typeof d.fmt === 'function' ? d.fmt(n) : n.toLocaleString()}`;
    }).join(' · ');
  }
  // 받기는 이번 실행에서 서버 시각을 본 뒤에만(캐시만 있으면 먼저 서버를 한 번 읽는다).
  async function ready() {
    if (online && srvSkew !== null) return true;
    await refresh(true);
    if (online && srvSkew !== null) return true;
    toast(T.needNet);
    return false;
  }
  function claim(it) {
    if (!it || !it.r || isClaimed(it) || !usable(it)) return false;
    if (!online || srvSkew === null) return false;
    if (!visible(it)) return false;
    let ok = true;
    Object.keys(it.r).forEach((k) => {
      const n = Math.floor(Number(it.r[k]) || 0);
      if (n <= 0) return;
      try { if (cfg.grant(k, n) === false) ok = false; } catch (e) { ok = false; }
    });
    if (!ok) return false;
    local.claimed.push(keyOf(it));
    if (local.read.indexOf(keyOf(it)) < 0) local.read.push(keyOf(it));
    save();
    return true;
  }

  // ---------- 화면
  let root = null;
  let tab = 'n';
  let openId = '';
  let prevBack = null;
  let toastEl = null;
  function css() {
    if (document.getElementById('kkib-css')) return;
    const th = Object.assign({ bg: 'rgba(10,14,28,.6)', panel: '#1F2A4F', text: '#EEF3FC', mute: '#9FB0D3', accent: '#FFC857', accentText: '#1B2440', line: 'rgba(255,255,255,.12)', font: 'inherit' }, cfg.theme || {});
    const s = document.createElement('style');
    s.id = 'kkib-css';
    s.textContent = `
.kkib-btn{position:relative;overflow:visible!important}
.kkib-btn::after{content:'';position:absolute;left:50%;top:50%;width:48px;height:48px;transform:translate(-50%,-50%)}
.kkib-btn svg{width:58%;height:58%;max-width:26px;max-height:26px;display:block;margin:auto;pointer-events:none}
.kkib-btn .kkib-dot,.kkib-dot{position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:#ff3b30;box-shadow:0 0 0 2px #fff;pointer-events:none}
.kkib-corner{position:fixed;z-index:30;width:44px;height:44px;border-radius:50%;border:0;background:${th.panel};color:${th.text};box-shadow:0 3px 10px rgba(0,0,0,.25);padding:0;cursor:pointer}
.kkib{position:fixed;inset:0;z-index:2147482990;display:flex;align-items:center;justify-content:center;background:${th.bg};font-family:${th.font};-webkit-user-select:none;user-select:none;animation:kkibIn .16s ease-out}
@keyframes kkibIn{from{opacity:0}to{opacity:1}}
.kkib .kkib-p{box-sizing:border-box;width:min(92vw,420px);max-height:min(84vh,680px);display:flex;flex-direction:column;background:${th.panel};color:${th.text};border-radius:18px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:16px 14px 12px;border:1px solid ${th.line}}
.kkib h2{margin:0 0 10px;font-size:19px;text-align:center}
.kkib .kkib-tabs{display:flex;gap:6px;margin-bottom:10px}
.kkib button{font:inherit;font-weight:700;border:0;border-radius:12px;cursor:pointer;min-height:48px;padding:10px 12px;background:${th.line};color:${th.text};font-size:15px}
.kkib .kkib-tabs button{flex:1;position:relative}
.kkib .kkib-tabs button.on,.kkib button.kkib-go{background:${th.accent};color:${th.accentText}}
.kkib .kkib-tabs .kkib-dot{top:8px;right:10px}
.kkib ul{list-style:none;margin:0;padding:0;overflow-y:auto;flex:1;min-height:90px;-webkit-overflow-scrolling:touch}
.kkib li{border-bottom:1px solid ${th.line};padding:2px 0}
.kkib .kkib-row{display:flex;align-items:center;gap:8px;min-height:48px;cursor:pointer;padding:4px 2px}
.kkib .kkib-row .kkib-t{flex:1;min-width:0}
.kkib .kkib-row b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kkib .kkib-row small{display:block;font-size:12px;color:${th.mute};margin-top:2px}
.kkib .kkib-row .kkib-new{width:8px;height:8px;border-radius:50%;background:#ff3b30;flex:none}
.kkib .kkib-row button{flex:none;min-width:72px;font-size:14px;padding:8px 10px}
.kkib .kkib-row button[disabled]{opacity:.5;cursor:default}
.kkib .kkib-body{white-space:pre-line;font-size:14px;line-height:1.55;padding:2px 4px 12px;color:${th.text};-webkit-user-select:text;user-select:text}
.kkib .kkib-body a{color:${th.accent};font-weight:700}
.kkib .kkib-msg{text-align:center;color:${th.mute};padding:28px 8px;font-size:14px;white-space:pre-line}
.kkib .kkib-foot{display:flex;gap:8px;margin-top:10px}
.kkib .kkib-foot button{flex:1}
.kkib-toast{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483001;background:rgba(20,20,30,.92);color:#fff;padding:10px 16px;border-radius:12px;font:600 14px/1.4 system-ui,sans-serif;max-width:86vw;text-align:center;pointer-events:none}`;
    document.head.appendChild(s);
  }
  function toast(msg) {
    if (toastEl) toastEl.remove();
    toastEl = document.createElement('div');
    toastEl.className = 'kkib-toast';
    toastEl.textContent = msg;
    document.body.appendChild(toastEl);
    const me = toastEl;
    setTimeout(() => { if (toastEl === me) { me.remove(); toastEl = null; } }, 2200);
  }
  const fmtDate = (ms) => { try { return new Date(ms).toLocaleDateString(LANG === 'ko' ? 'ko-KR' : LANG === 'ja' ? 'ja-JP' : 'en-US', { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  function item(it, isMail) {
    const k = keyOf(it);
    const open = openId === k;
    const fresh = isMail && it.r && usable(it) ? !isClaimed(it) : !isRead(it);
    let right = '';
    if (isMail && it.r) {
      if (!usable(it)) right = '';
      else if (isClaimed(it)) right = `<button disabled>${esc(T.claimed)}</button>`;
      else right = `<button class="kkib-go" data-kkib="claim" data-k="${esc(k)}">${esc(T.claim)}</button>`;
    }
    const sub = [isMail && it.r ? rewardText(it.r) : '', it.personal ? T.personal : '', it.to ? T.until(fmtDate(it.to)) : fmtDate(it.from)].filter(Boolean).join(' · ');
    const body = open ? `<div class="kkib-body">${esc(pick(it.b))}${it.url && cfg.links !== false && /^https:\/\//.test(it.url) ? `\n<a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(T.more)}</a>` : ''}${isMail && it.r && !known(it) ? `\n${esc(T.unknown)}` : isMail && it.r && !usable(it) ? `\n${esc(T.appOnly)}` : ''}</div>` : '';
    return `<li><div class="kkib-row" data-kkib="open" data-k="${esc(k)}">${fresh ? '<i class="kkib-new"></i>' : ''}<div class="kkib-t"><b>${it.pin ? '📌 ' : ''}${esc(pick(it.t))}</b><small>${esc(sub)}</small></div>${right}</div>${body}</li>`;
  }
  function paint() {
    if (!root) return;
    const ns = notices();
    const ms = mails();
    const nDot = ns.some((n) => !isRead(n));
    const mDot = ms.some((m) => (m.r && usable(m) ? !isClaimed(m) : !isRead(m)));
    const list = tab === 'n' ? ns : ms;
    const empty = !local.at && !online ? (busy ? T.loading : T.offline) : (tab === 'n' ? T.none : T.noMail);
    const canAll = tab === 'm' && ms.some((m) => m.r && usable(m) && !isClaimed(m));
    const att = window.kkAttend && typeof kkAttend.enabled === 'function' && kkAttend.enabled();
    root.innerHTML = `<div class="kkib-p" role="dialog" aria-label="${esc(T.title)}"><h2>${esc(T.title)}</h2>
<div class="kkib-tabs"><button data-kkib="tn" class="${tab === 'n' ? 'on' : ''}">${esc(T.notices)}${nDot ? '<i class="kkib-dot"></i>' : ''}</button><button data-kkib="tm" class="${tab === 'm' ? 'on' : ''}">${esc(T.mail)}${mDot ? '<i class="kkib-dot"></i>' : ''}</button></div>
${list.length ? `<ul>${list.map((x) => item(x, tab === 'm')).join('')}</ul>` : `<div class="kkib-msg">${esc(empty)}</div>`}
<div class="kkib-foot">${canAll ? `<button class="kkib-go" data-kkib="all">${esc(T.claimAll)}</button>` : ''}${att ? `<button data-kkib="attend">${esc(T.attend)}</button>` : ''}<button data-kkib="close">${esc(T.close)}</button></div></div>`;
  }
  function find(k) { return [].concat(local.n || [], local.m || [], local.u || []).find((x) => keyOf(x) === k); }
  function act(a, k) {
    if (a === 'close') { close(); return; }
    if (a === 'tn' || a === 'tm') { tab = a === 'tn' ? 'n' : 'm'; openId = ''; paint(); return; }
    if (a === 'attend') { close(); try { kkAttend.open(); } catch (e) { /* */ } return; }
    if (a === 'open') {
      openId = openId === k ? '' : k;
      const it = find(k);
      if (it && local.read.indexOf(k) < 0) { local.read.push(k); save(); }
      changed();
      return;
    }
    if (a === 'claim') {
      ready().then((ok) => {
        const it = ok && find(k);
        if (it && claim(it)) { toast(T.got(rewardText(it.r))); changed(); }
      });
      return;
    }
    if (a === 'all') ready().then((ok) => { if (ok) claimAll(); });
  }
  function claimAll() {
    {
      const got = {};
      mails().forEach((m) => { if (m.r && usable(m) && !isClaimed(m) && claim(m)) Object.keys(m.r).forEach((x) => { got[x] = (got[x] || 0) + Number(m.r[x]); }); });
      if (Object.keys(got).length) toast(T.got(rewardText(got)));
      changed();
    }
  }
  function open(which) {
    if (!cfg) return;
    css();
    if (which === 'm' || which === 'n') tab = which;
    else tab = notices().some((n) => !isRead(n)) || !mails().some((m) => m.r && known(m) && !isClaimed(m)) ? 'n' : 'm';
    if (!root) {
      root = document.createElement('div');
      root.className = 'kkib';
      // 게임의 '화면 아무 데나 톡' 입력이 뒤에서 반응하지 않게 막고, 바깥을 누르면 닫는다.
      ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'wheel'].forEach((ev) => root.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev !== 'click') return;
        if (e.target === root) { close(); return; }
        const b = e.target.closest && e.target.closest('[data-kkib]');
        if (b) act(b.getAttribute('data-kkib'), b.getAttribute('data-k'));
      }));
      document.body.appendChild(root);
      prevBack = window.appBack;
      window.appBack = () => { close(); return true; };
    }
    paint();
    refresh();
  }
  function close() {
    if (!root) return;
    root.remove();
    root = null;
    openId = '';
    window.appBack = prevBack;
    prevBack = null;
  }

  // ---------- 봉투 단추
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3.8 7l8.2 6 8.2-6"/></svg>';
  function anchor() {
    const list = String(cfg.near || '.kk-vib').split('|');
    for (const sel of list) {
      let el = null;
      try { el = document.querySelector(sel); } catch (e) { el = null; }
      if (el && (el.offsetParent || getComputedStyle(el).position === 'fixed')) return el;
    }
    return null;
  }
  function paintDots() {
    const on = unread() > 0;
    document.querySelectorAll('[data-kkib-open]').forEach((b) => {
      let d = b.querySelector('.kkib-dot');
      if (on && !d) { d = document.createElement('i'); d.className = 'kkib-dot'; b.appendChild(d); }
      if (!on && d) d.remove();
    });
  }
  function placeBelow(b, a) {
    const r = a.getBoundingClientRect();
    const vis = !!a.offsetParent && r.width > 0;
    b.style.display = vis ? '' : 'none';
    if (!vis) return;
    b.style.position = 'fixed';
    b.style.top = Math.round(r.bottom + 8) + 'px';
    b.style.left = Math.round(r.left + (r.width - b.offsetWidth) / 2) + 'px';
    b.style.zIndex = '20';
  }
  function placeCorner(b) {
    const c = cfg.corner || 'tr';
    const ins = (s) => `calc(${(cfg.offset && cfg.offset[s]) || 10}px + env(safe-area-inset-${s}, 0px))`;
    b.style.top = c[0] === 't' ? ins('top') : 'auto';
    b.style.bottom = c[0] === 'b' ? ins('bottom') : 'auto';
    b.style.left = c[1] === 'l' ? ins('left') : 'auto';
    b.style.right = c[1] === 'r' ? ins('right') : 'auto';
    const show = !cfg.home || safe(cfg.home);
    b.style.display = show ? '' : 'none';
  }
  const safe = (f) => { try { return !!f(); } catch (e) { return false; } };
  function button() {
    const where = cfg.where || 'afterend';
    let b = document.querySelector('[data-kkib-open]');
    const a = where === 'corner' ? null : anchor();
    if (b && where === 'below' && a) { placeBelow(b, a); return; }
    if (b && where === 'corner') { placeCorner(b); return; }
    if (b && (where === 'below' || b.isConnected)) { if (where === 'below' && !a) b.style.display = 'none'; return; }
    if (where !== 'corner' && !a) return;
    b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('data-kkib-open', '');
    b.setAttribute('aria-label', T.title);
    b.title = T.title;
    b.innerHTML = ICON;
    if (where === 'corner') {
      b.className = 'kkib-btn kkib-corner';
      document.body.appendChild(b);
      placeCorner(b);
    } else {
      b.className = 'kkib-btn ' + (cfg.cls || a.className.split(/\s+/).filter((c) => c && c !== 'kk-vib' && c !== 'on' && c !== 'off' && c !== 'active')[0] || '');
      const r = a.getBoundingClientRect();
      if (r.width > 0) { b.style.width = Math.round(r.width) + 'px'; b.style.height = Math.round(r.height) + 'px'; b.style.padding = '0'; b.style.flex = 'none'; b.style.minWidth = '0'; }
      if (where === 'below') { document.body.appendChild(b); placeBelow(b, a); } else a.insertAdjacentElement(where, b);
    }
    paintDots();
  }
  let queued = false;
  const later = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; if (cfg) { button(); maybePop(); } }, 80); };

  // 켤 때 띄울 공지(pop): 첫 화면일 때 한 번만.
  let popDone = false;
  function maybePop() {
    // 캐시가 오래됐으면 서버 응답을 받은 뒤에 판단한다(새로 올린 공지를 놓치지 않게).
    if (popDone || root || !local.at || SHOT || (!online && Date.now() - local.at >= EVERY)) return;
    if (cfg.home && !safe(cfg.home)) return;
    if (document.querySelector('.kk-rank,.kkns,.kkps,.kkat')) return;
    const it = notices().find((n) => n.pop && local.popped.indexOf(keyOf(n)) < 0);
    popDone = true;
    if (!it) return;
    local.popped.push(keyOf(it));
    save();
    openId = keyOf(it);
    open('n');
  }

  window.kkInbox = {
    setup(c) {
      cfg = Object.assign({}, c);
      KEY = 'kk-inbox-' + cfg.app;
      load();
      if (document.head) css(); else document.addEventListener('DOMContentLoaded', css);
      document.addEventListener('click', (e) => {
        const b = e.target && e.target.closest && e.target.closest('[data-kkib-open]');
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        open();
      }, true);
      const watch = () => {
        try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* */ }
        window.addEventListener('resize', later);
        later();
        setTimeout(() => refresh(), 1500);
        setInterval(later, 1500);
      };
      if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
      window.addEventListener('online', () => refresh());
    },
    open, close, refresh: () => refresh(true), unread,
    onChange(f) { subs.push(f); },
    get isOpen() { return !!root; },
    lang: LANG,
  };
})();

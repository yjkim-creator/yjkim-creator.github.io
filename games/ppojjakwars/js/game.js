/*
 * 뽀짝 대작전 — 화면, 조작, 온라인 연결
 * 화면: 로딩 → (처음이면) 첫 설정 → 홈
 *       홈에서 랭크 대전 / 자유 대전 / 친구 대전 / 봇 연습, 아래 메뉴로 순위표·미션·프로필·설정
 */
(() => {
  'use strict';
  const S = window.Sim, R = window.Render, Bot = window.Bot, UI = window.UI, Meta = window.Meta, Rank = window.Rank, Sound = window.Sound;
  const I18N = window.I18N, T = I18N.T, TH = UI.TH, M = Meta.M;
  const CFG = window.PPOJJAK_CONFIG || {};
  const CFG_APP = window.PPOJJAK_CONFIG || {};
  const VERSION = 6; // 6: 관전·비밀번호 방·친구·클랜·팀 랭크·스킨이 생겼어요
  const APP_VERSION = CFG_APP.APP_VERSION || '1.3.0', APP_BUILD = CFG_APP.BUILD || 0;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // ---------- 화면 크기 ----------
  let SW = 400, SH = 800, scale = 1, dpr = 1, safeTop = 0, safeBot = 0, padX = 0;
  const TOP_H = 48, PANEL_H = 150, DOCK_H = 70;
  function resize() {
    const cap = M.set.quality === 'low' ? 1.5 : M.set.quality === 'mid' ? 2 : 2.5;
    dpr = Math.min(window.devicePixelRatio || 1, cap);
    // 화면 맞춤: 폰은 폭 400 기준, 태블릿처럼 넓은 화면은 기준 폭을 넓혀 세로 공간을 지키고,
    // 가로로 긴 화면(컴퓨터 미리보기)은 가운데 세로 기둥으로 보여 줘요
    const ww = window.innerWidth, ch = window.innerHeight;
    const cw = ww / ch > 0.8 ? Math.round(ch * 0.5625) : ww;
    padX = Math.round((ww - cw) / 2);
    SW = Math.max(400, Math.min(560, Math.round(cw / ch * 720))); scale = cw / SW; SH = ch / scale;
    BW = Math.min(96, Math.floor((SW - GX - 24) / 4));
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; canvas.style.left = padX + 'px';
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    const st = document.getElementById('safe');
    if (st) { const cs = getComputedStyle(st); safeTop = (parseFloat(cs.paddingTop) || 0) / scale; safeBot = (parseFloat(cs.paddingBottom) || 0) / scale; }
    view.ox = 0; view.oy = TOP_H + safeTop; view.w = SW; view.h = SH - view.oy - PANEL_H - safeBot;
    clampCam();
    if (nameInput) placeNameInput();
  }

  // ---------- 설정 적용 ----------
  function applySettings() {
    Sound.sfxOn = M.set.sfx; Sound.setVolume(M.set.sfxVol, M.set.musicVol); Sound.setMusicOn(M.set.music);
    UI.setQuality(M.set.quality);
    R.setColorblind(M.set.cb); UI.setTextScale({ l: 1.12, xl: 1.24 }[M.set.text] || 1);
    for (const k of S.UNIT_KINDS) R.NAMES[k] = T('u_' + k);
    for (const k of S.BUILD_KINDS) R.NAMES[k] = T('b_' + k);
    // 진영마다 유닛 이름이 달라요 (긴 이름은 정보칸, 짧은 이름은 버튼)
    for (const f of S.FAC_IDS) { R.FNAMES[f] = {}; R.SNAMES[f] = {}; for (const k of S.UNIT_KINDS) { R.FNAMES[f][k] = T('un_' + f + '_' + k); R.SNAMES[f][k] = T('us_' + f + '_' + k); } }
  }
  function buzz(strong) {
    if (!M.set.vibe) return;
    try { const Hp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics; if (Hp && Hp.impact) { Hp.impact({ style: strong ? 'HEAVY' : 'LIGHT' }); return; } } catch (e) { /* 무시 */ }
    if (navigator.vibrate) navigator.vibrate(strong ? 40 : 8);
  }

  // ---------- 상태 ----------
  let screen = 'splash', enterAt = 0, trans = null, sheet = null, attendShown = false, homeFoe = null;
  let mode = 'bot';      // bot | host | guest
  let kind = 'bot';      // bot | tut | rank | free | friend | rank-bot | free-bot
  let g = null, st = null, me = 0, bots = [], paused = false, time = 0;
  let selected = new Set(), placing = null, ghost = null, fx = [], toast = null, resultInfo = null, againBusy = false;
  const view = { cam: { x: 0, y: 0 }, z: 0.75, flip: false, ox: 0, oy: 0, w: 400, h: 600 };
  let searchT = 0, netStatus = '', opp = null, vsT = 0, matchStats = null, tut = null, shake = 0;
  let roster = null, lastSetup = null, searchSize = 1;
  let chatLog = [], chatTo = 'all', chatInput = null;
  let replay = null, repParts = null, queueInfo = null, rematchInfo = null; // 다시보기 중이면 {rec, i, speed, pause, done} // 팀전 자리 목록과 마지막 봇전 준비
  const teamOf = (i) => (st && st.players && st.players[i] && st.players[i].team !== undefined ? st.players[i].team : i);
  const myTeam = () => teamOf(me);
  let emoteOpen = false, bubbles = [], peerWait = null, reconnecting = null;
  let lb = null, lbLoading = false, friend = { code: '', input: '', err: '', waiting: false };
  const scrollY = {};
  let botLevel = M.level;
  // 친구·클랜·방 목록·관전 상태
  const soc = { tab: 'friends', ctab: 'chat', friends: null, reqs: [], code: '', max: 50, freqN: 0, clan: undefined, find: null, top: null, asked: {}, unread: 0, ctag: '', invite: null };
  let rooms = null, live = null, roomsTab = 'rooms', watchersN = 0, watchInfo = null, rankSize = 1, lbKind = '1v1';
  const isWatch = () => kind === 'watch' || kind === 'spec';
  const myTScore = () => (M.rank && M.rank.tscore) || Rank.START;
  let emoTimes = [];

  function say(text, col) { toast = { text, col: col || TH.cream, life: 2.6 }; }
  function addFx(k, x, y, extra) { fx.push(Object.assign({ k, x, y, life: 0.6, max: 0.6, seed: Math.random() * 6 }, extra || {})); }
  const since = () => time - enterAt;

  // 화면 바꾸기 (살짝 어두워졌다 밝아져요)
  function go(next, instant) {
    sheet = null; emoteOpen = false; chatOpen = false; hideChatField();
    if (nameInput && next !== 'onboard') hideNameInput();
    if (instant || !trans) { trans = instant ? null : { t: 0, to: next, from: screen, swapped: false }; if (instant) { screen = next; enterAt = time; onEnter(next); } }
    else if (trans.swapped) trans = { t: 0, to: next, from: screen, swapped: false }; // 앞 전환이 이미 화면을 바꿨으면 새로 시작해요 (안 그러면 그 화면에 머물러요)
    else trans.to = next;
    Sound.play('whoosh');
  }
  function onEnter(s) {
    scrollY[s] = 0;
    // 배너 광고는 홈·로비 화면에서만 (전투·상대 찾기·결과 화면에는 없어요)
    if (window.Ads) window.Ads.banner(s === 'home' ? 'bn_home' : ['rank', 'missions', 'profile', 'history', 'achv', 'social', 'rooms', 'pass'].includes(s) ? 'bn_lobby' : null);
    if (s === 'home' || s === 'rank' || s === 'missions' || s === 'profile' || s === 'settings' || s === 'shop' || s === 'achv' || s === 'history' || s === 'onboard' || s === 'social' || s === 'rooms' || s === 'pass') Sound.setMusic('home');
    if (s === 'rank') loadBoard();
    if (s === 'social' && Net.can() && M.onboarded) { socNet({ t: 'friend', op: 'list' }); socNet({ t: 'clan', op: 'mine' }); }
    if (s === 'rooms') loadRooms();
    if (s === 'home' && soc.invite && time - soc.invite.at < 90) { const iv = soc.invite; soc.invite = null; setTimeout(() => { if (screen === 'home' && !sheet && !trans) openSheet('invited', iv); }, 500); }
    if (s === 'profile' || s === 'home') Net.refreshMe();
    if (s === 'home' && M.onboarded && !attendShown && Meta.attendState().can) {
      attendShown = true;
      setTimeout(() => { if (screen === 'home' && !sheet && !trans) openSheet('attend'); }, 700);
    }
    if (s === 'onboard') showNameInput();
  }
  // 문의하기: 메일 주소는 출시 전에 config.js 에 넣어요. 버전·기기 정보를 제목·본문에 붙여요
  function contactUs() {
    const to = CFG_APP.CONTACT_EMAIL;
    if (!to) { say(T('contact_soon'), TH.mute); return; }
    const plat = (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || 'web';
    const sub = `[${T('title')} ${APP_VERSION}] ${T('s_contact')}`;
    const body = `\n\n---\nversion ${APP_VERSION} (${APP_BUILD}) · ${plat} · ${navigator.userAgent || ''}`;
    try { window.location.href = `mailto:${to}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`; } catch (e) { say(to, TH.cream); }
  }
  // 약관 글: 낱말 단위로 줄 수를 미리 세요 (UI.wrap 과 같은 방식)
  function lineCount(text, size, w, weight) { return UI.lines(ctx, text, w, size, weight || 600).length; }
  // 연결 끊김 알림 · 오류 화면
  let netOff = typeof navigator !== 'undefined' && navigator.onLine === false, errBox = null, lastErrAt = -99;
  try {
    window.addEventListener('offline', () => { netOff = true; });
    window.addEventListener('online', () => { if (netOff) say(T('net_on'), TH.mint); netOff = false; });
    const onErr = (msg) => {
      msg = String(msg || '');
      if (/ResizeObserver|Script error\.?$/.test(msg)) return;
      try { console.error('[pj]', msg); } catch (e) { /* 무시 */ }
      if (time - lastErrAt < 20) return; // 너무 자주 띄우지 않아요
      lastErrAt = time; errBox = { t0: time };
      try { Meta.saveNow(); } catch (e) { /* 무시 */ }
    };
    window.addEventListener('error', (e) => onErr(e && (e.message || (e.error && e.error.message))));
    window.addEventListener('unhandledrejection', (e) => onErr(e && e.reason && (e.reason.message || e.reason)));
    window.__pjErr = onErr;
  } catch (e) { /* 무시 */ }
  function drawErrBox() {
    buttons = [];
    ctx.fillStyle = 'rgba(8,5,24,0.72)'; ctx.fillRect(0, 0, SW, SH);
    const w = SW - 48, h = 214, x = 24, y = SH / 2 - h / 2;
    UI.glass(ctx, x, y, w, h, 26, { solid: 'rgba(30,24,66,0.98)', border: 'rgba(255,143,184,0.6)', lw: 1.6 });
    hot(0, 0, SW, SH, () => {});
    ctx.save(); ctx.translate(SW / 2, y + 46); R.critter(ctx, M.fac, 22, false); ctx.restore();
    txt(T('err_t'), SW / 2, y + 92, 18, TH.cream, 'center', 900, { maxW: w - 30 });
    UI.wrap(ctx, T('err_d'), SW / 2, y + 118, w - 40, 12, TH.mute, 17, 'center', 700);
    const bw = (w - 46) / 2;
    btn(x + 16, y + h - 58, bw, 42, T('err_go'), { style: 'glass', size: 14, r: 21, on: () => { errBox = null; } });
    btn(x + 30 + bw, y + h - 58, bw, 42, T('err_home'), { style: 'gold', size: 14, r: 21, on: () => { errBox = null; try { Meta.saveNow(); } catch (e) { /* 무시 */ } try { window.location.reload(); } catch (e) { go('home'); } } });
  }
  function drawNetBanner() {
    const tx = T('net_off'), w = Math.min(SW - 24, UI.measure(ctx, tx, 12, 800) + 40), x = SW / 2 - w / 2, y = SH - safeBot - (screen === 'play' ? 40 : DOCK_H + 48);
    UI.glass(ctx, x, y, w, 30, 15, { shadow: false, solid: 'rgba(60,24,48,0.92)', border: 'rgba(255,123,138,0.6)' });
    R.circle(ctx, x + 16, y + 15, 4, TH.red);
    txt(tx, x + 26, y + 15.5, 12, TH.cream, 'left', 800, { maxW: w - 34 });
  }
  function openSheet(name, data) { sheet = { name, t0: time, data: data || {} }; Sound.play('open'); if (name === 'name') showNameInput(); }
  function closeSheet() { if (sheet && sheet.name === 'invite' && friend.waiting) { sheet = null; openSheet('friend'); return; } if (sheet && sheet.name === 'name') hideNameInput(); if (sheet && sheet.name === 'friend') { Net.raw({ t: 'cancel' }); friend.waiting = false; } sheet = null; Sound.play('closeS'); }

  // ---------- 게임 시작 ----------
  function newMatchStats() { return { built: 0, tanks: 0, air: 0, research: 0, cheer: 0, tl: [], nextT: 0 }; }
  // 전적에 남길 같은 편·상대 (이름, 진영, 봇이면 난이도)
  function rosterSides() {
    const myT = myTeam(), us = [], them = [];
    const list = roster || [{ seat: 0, team: 0, me: true }, Object.assign({ seat: 1, team: 1 }, opp || {})];
    for (const r of list) {
      if (r.me) continue;
      const pl = st && st.players[r.seat];
      const o = { n: r.name || '?', f: (pl && pl.fac) || r.fac || '', av: r.av | 0, b: r.bot ? 1 + (r.lv | 0) : 0 };
      ((r.team === undefined ? r.seat & 1 : r.team) === myT ? us : them).push(o);
    }
    return { us, them };
  }
  // 다시보기 기록: 처음 상태(seed·진영·맵)와 모든 명령
  function replayRecord() {
    return { v: 1, size: g.size, facs: g.players.map((p) => p.fac), map: g.map | 0, seed: g.seed, inc: g.incomeMul.slice(), log: g.log, steps: g.steps, me,
      kind, at: Date.now(), roster: (roster || []).map((r) => ({ seat: r.seat, team: r.team, name: r.me ? M.name || T('me') : r.name, av: r.me ? M.av : r.av | 0, bot: !!r.bot, lv: r.lv | 0, fac: r.fac })) };
  }
  // 웹소켓 한 번에 64KB까지라 나눠서 보내요
  function sendReplay(rec) {
    const str = JSON.stringify(rec), CH = 48000, n = Math.ceil(str.length / CH);
    if (n > 12) return; // 너무 긴 판은 호스트 기기에만 남겨요
    for (let i = 0; i < n; i++) Net.send({ t: 'rep', i, n, s: str.slice(i * CH, (i + 1) * CH) });
  }
  let pendingRepHist = '';
  function onRepPart(d) {
    if (!repParts || repParts.n !== d.n) repParts = { n: d.n | 0, parts: [] };
    if (d.i >= 0 && d.i < repParts.n) repParts.parts[d.i] = String(d.s || '');
    if (repParts.parts.filter((x) => x !== undefined).length < repParts.n) return;
    try {
      const rec = JSON.parse(repParts.parts.join(''));
      if (rec && rec.v === 1 && Array.isArray(rec.log)) {
        rec.me = me;
        const id = Meta.saveReplay(rec);
        if (id && pendingRepHist) Meta.histSet(pendingRepHist, { rep: id });
        if (resultInfo && id) resultInfo.rep = id;
      }
    } catch (e) { /* 무시 */ }
    repParts = null;
  }
  // 다시보기 시작
  function startReplay(id) {
    const rec = Meta.loadReplay(id);
    if (!rec) { say(T('rep_gone'), TH.red); return; }
    mode = 'bot'; kind = 'replay'; me = rec.me | 0;
    g = S.createGame({ size: rec.size, facs: rec.facs, map: rec.map, seed: rec.seed });
    if (rec.inc) g.incomeMul = rec.inc.slice();
    bots = []; tut = null; st = g;
    roster = (rec.roster && rec.roster.length ? rec.roster : rec.facs.map((f, i) => ({ seat: i, team: i & 1, name: '?', fac: f }))).map((r) => Object.assign({}, r, { me: r.seat === me }));
    opp = Object.assign({}, roster.find((r) => r.team !== (me & 1)) || {});
    replay = { rec, id, i: 0, speed: 1, pause: false, done: false };
    M.astat.replay++; Meta.save(); Meta.checkAchv();
    beginPlay();
  }
  function stepReplay(dt) {
    const r = replay;
    if (r.pause || r.done) return;
    acc += dt * r.speed;
    let n = 0;
    while (acc >= DT && n < 5 * r.speed) {
      while (r.i < r.rec.log.length && r.rec.log[r.i][0] <= g.steps) { const [, p, c] = r.rec.log[r.i++]; S.command(g, p, c); }
      S.step(g, DT);
      handleEvents(g.events);
      acc -= DT; n++;
      if (g.over || g.steps > r.rec.steps + 60) { r.done = true; acc = 0; Sound.play(g.winner === myTeam() ? 'win' : 'lose'); break; }
    }
  }
  // 전투 기록: 5초마다 양쪽 군대 크기(인구 기준)와 캔 별사탕을 적어 둬요
  function sampleTimeline(force) {
    if (!matchStats || !st || !st.ents) return;
    if (!force && st.time < matchStats.nextT) return;
    matchStats.nextT = st.time + 5;
    const army = [0, 0];
    for (const e of st.ents) { if (e.cls !== 'u' || e.kind === 'worker') continue; const tm = teamOf(e.owner); if (tm === 0 || tm === 1) army[tm] += S.UNITS[e.kind].supply; }
    const mined = [0, 0];
    st.players.forEach((p, i) => { const tm = teamOf(i); if (tm === 0 || tm === 1) mined[tm] += Math.floor(p.mined); });
    matchStats.tl.push({ t: st.time, a: army, m: mined });
    if (matchStats.tl.length > 400) matchStats.tl.splice(1, 1);
  }
  const MAP_KEYS = ['map_meadow', 'map_golden', 'map_snow'];
  const randMap = () => Math.floor(Math.random() * S.MAPS.length);
  const mapName = (i) => T(MAP_KEYS[i] || 'map_meadow');
  const basesOf = (s) => (S.MAPS[(s && s.map) | 0] || S.MAPS[0]).bases;
  // 봇전 준비: 인원(1·2·3), 아군 봇과 상대 봇 난이도, 관전
  function botSetupFromMeta() {
    const size = [1, 2, 3].includes(M.botSize) ? M.botSize : 1;
    return { size, ally: (M.botAlly || []).slice(0, size - 1), foe: (M.botFoe || []).slice(0, size), me: M.botMe | 0, watch: !!M.botWatch };
  }
  function startBotMatch(lv, k, msg, setup) {
    mode = 'bot'; me = 0; kind = k || 'bot';
    // 튜토리얼·온라인 대신 하는 봇전은 늘 1대1이에요
    if (kind !== 'bot' || !setup) setup = { size: 1, ally: [], foe: [lv], me: lv, watch: false };
    if (setup.watch) kind = 'watch';
    lastSetup = setup;
    const size = setup.size, n = size * 2;
    const lvOf = (i) => (i === 0 ? setup.me : i & 1 ? setup.foe[(i - 1) >> 1] : setup.ally[(i >> 1) - 1]);
    const lvs = Array.from({ length: n }, (_, i) => Math.max(0, Math.min(2, lvOf(i) | 0)));
    const foeLv = lvs.filter((_, i) => i & 1);
    botLevel = Math.round(foeLv.reduce((a, b) => a + b, 0) / foeLv.length);
    // 진영: 나는 고른 진영, 첫 상대는 다른 진영, 나머지는 돌아가며 섞어요
    const fac1 = otherFac(M.fac);
    const order = [M.fac, fac1].concat(S.FAC_IDS.filter((f) => f !== M.fac && f !== fac1));
    const facs = Array.from({ length: n }, (_, i) => (i < 2 ? order[i] : order[(i + Math.floor(Math.random() * 3)) % 3]));
    const map = kind === 'tut' ? 0 : ((kind === 'bot' || kind === 'watch') && M.map >= 0 ? M.map : randMap());
    g = S.createGame({ size, facs, map, log: kind !== 'tut', skins: kind === 'watch' ? [] : [Meta.mySkin(M.fac)] });
    bots = [];
    if (kind !== 'tut') for (let i = 0; i < n; i++) if (i !== 0 || kind === 'watch') bots.push(Bot.createBot(g, i, lvs[i]));
    st = g;
    const lvName = (l) => [T('bot_easy'), T('bot_normal'), T('bot_hard')][l];
    roster = facs.map((f, i) => {
      const b = bots.find((x) => x.p === i);
      if (i === 0 && kind !== 'watch') return { seat: 0, team: 0, me: true, name: M.name || T('me'), av: M.av, frame: M.frame, fac: f };
      return { seat: i, team: i & 1, bot: true, lv: lvs[i], fac: f, style: b ? b.style : '', av: FAC_AV[f], name: 'Bot · ' + lvName(lvs[i]), me: i === 0 };
    });
    const firstFoe = roster[1];
    opp = kind === 'tut' ? { name: T('tutorial'), av: FAC_AV[fac1], bot: true, lv, fac: fac1, style: '' } : Object.assign({}, firstFoe);
    if (kind === 'tut') {
      // 첫 판은 3분 안에 이길 수 있게: 짓기·만들기 2배 빠르고, 상대 본진은 이미 많이 낡았어요 (상대는 공격하지 않아요)
      g.boost = { 0: 2 };
      const eb = g.ents.find((e) => e.owner === 1 && e.kind === 'base'); if (eb) eb.hp = Math.round(eb.maxhp * 0.35);
      tut = { step: 0, t: 0 }; beginPlay();
    }
    else { tut = null; showVS(); }
    if (msg) say(msg, TH.gold1);
  }

  function showVS() { go('vs'); vsT = 0; Sound.play('match'); }

  function beginPlay() {
    if (screen !== 'play') go('play');
    UI.clearParts();
    paused = false; selected.clear(); placing = null; ghost = null; fx = []; resultInfo = null; bubbles = []; peerWait = null; emoteOpen = false;
    if (kind !== 'replay') replay = null;
    chatOpen = false; chatPop = null; chatTo = (Net.size | 0) > 1 && isOnline() ? 'team' : 'all'; pingMode = false; pings = []; groups = [[], [], []]; groupAssign = false;
    matchStats = newMatchStats();
    view.flip = myTeam() === 1;
    view.z = 0.75;
    const base = (st.bases || basesOf(st))[me] || basesOf(st)[0];
    centerOn(base.x, base.y - (myTeam() === 0 ? 120 : -120));
    acc = 0;
    Sound.setMusic('battle_' + ((st.players[me] && st.players[me].fac) || 'ham'));
    const no = ++matchNo;
    if ((st.map | 0) === 1 && kind !== 'tut') setTimeout(() => { if (screen === 'play' && no === matchNo) say(T('gold_tip'), TH.gold1); }, 4000);
  }

  function centerOn(x, y) {
    const vx = view.flip ? S.W - x : x, vy = view.flip ? S.H - y : y;
    view.cam.x = vx - view.w / view.z / 2; view.cam.y = vy - view.h / view.z / 2;
    clampCam();
  }
  function clampCam() {
    const vw = view.w / view.z, vh = view.h / view.z;
    view.cam.x = Math.max(-60, Math.min(S.W - vw + 60, view.cam.x));
    view.cam.y = Math.max(-60, Math.min(S.H - vh + 60, view.cam.y));
  }

  function issue(c) {
    if (!st || st.over) return false;
    if (isWatch() || kind === 'replay') return false; // 관전·다시보기 중엔 손댈 수 없어요
    if (mode === 'guest') { Net.send({ t: 'cmd', c }); return true; }
    return S.command(g, me, c);
  }

  // ---------- 온라인 ----------
  const Net = {
    ws: null, open: false, role: null, key: null, sendT: 0, pend: [], snapAt: 0, queue: [], idleT: null, inMatch: false, buffered: null, gotHello: null, intentional: false, retries: 0,
    can() { return !!CFG.SERVER_URL; },
    ensure(then) {
      if (!this.can()) return false;
      clearTimeout(this.idleT);
      if (then) this.queue.push(then);
      if (this.ws && this.open) { this.flush(); return true; }
      if (this.ws) return true;
      try { this.ws = new WebSocket(CFG.SERVER_URL); } catch (e) { this.ws = null; return false; }
      this.open = false; this.intentional = false;
      this.ws.onopen = () => {
        this.open = true;
        this.raw({ t: 'hello', id: M.secret, name: M.name, av: M.av, fac: M.fac });
        this.flush();
      };
      this.ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this.onMsg(m); };
      this.ws.onclose = () => { const was = this.open; this.ws = null; this.open = false; this.queue = []; if (!this.intentional) this.onDrop(was); };
      this.ws.onerror = () => { netStatus = T('conn_fail'); };
      return true;
    },
    flush() { const q = this.queue; this.queue = []; for (const f of q) f(); },
    raw(m) { if (this.ws && this.open) this.ws.send(JSON.stringify(m)); },
    send(d) { this.raw({ t: 'relay', d }); },
    sendAll(d) { this.raw({ t: 'relay', d, all: true }); },
    close() { this.intentional = true; if (this.ws) { try { this.ws.close(); } catch (e) { /* 무시 */ } } this.ws = null; this.open = false; this.inMatch = false; },
    // 메뉴에서는 할 일이 끝나면 20초 뒤 연결을 닫아요 (열어 두면 서버 요금이 계속 나가요)
    idle() {
      clearTimeout(this.idleT);
      // 자유·친구 대전 결과 화면에서는 재대결을 기다리느라 조금 더 열어 둬요
      const keep = screen === 'result' && resultInfo && (resultInfo.kind === 'free' || resultInfo.kind === 'friend');
      this.idleT = setTimeout(() => { if (keepNet()) { this.idle(); return; } if (!this.inMatch && screen !== 'search' && !(sheet && sheet.name === 'friend' && friend.waiting) && !(screen === 'result' && rematchInfo && rematchInfo.asked)) this.close(); }, keep ? 45000 : 20000);
    },
    refreshMe() { if (this.can() && M.onboarded) this.ensure(() => this.idle()); },
    onDrop(wasOpen) {
      if (kind === 'spec' && (screen === 'play' || screen === 'vs')) { this.inMatch = false; watchInfo = null; kind = 'bot'; mode = 'bot'; paused = false; say(T('conn_fail'), '#ffb0b0'); go('home'); return; }
      if (screen === 'social' || screen === 'rooms') return;
      if (screen === 'search') { fallbackToBot(T('conn_fail')); return; }
      if (sheet && sheet.name === 'friend') { friend.waiting = false; friend.err = T('conn_fail'); return; }
      if ((screen === 'play' || screen === 'vs') && this.inMatch && this.key) {
        // 잠깐 끊겼으면 다시 붙어서 같은 판을 이어가요
        if (!reconnecting) reconnecting = { t0: time, tries: 0 };
        reconnecting.tries++;
        if (time - reconnecting.t0 > 18 || reconnecting.tries > 6) { reconnecting = null; this.inMatch = false; finish(-3); return; }
        setTimeout(() => this.ensure(() => this.raw({ t: 'resume', key: this.key })), 1000 + reconnecting.tries * 500);
      }
      void wasOpen;
    },
    onMsg(m) {
      switch (m.t) {
        case 'me': {
          const before = M.rank;
          M.rank = Object.assign({}, m.p, { rank: m.rank, season: m.season ? m.season.id : '' });
          Meta.notePeak(m.p);
          soc.ctag = m.ctag || ''; soc.freqN = m.freq | 0; if (m.trank !== undefined) M.rank.trank = m.trank;
          if (before && before.season && m.season && before.season !== m.season.id) say(T('season', { m: m.season.m, mn: T.month(m.season.m) }), TH.gold1);
          Meta.checkAchv(); Meta.save();
          { const sc = Meta.claimSeason(M.rank.last); if (sc) { say(T('season_paid', { n: sc }), TH.gold1); Sound.play('coin'); } }
          break;
        }
        case 'top': lb = { list: m.list, me: m.me, season: m.season, at: time, kind: m.kind || '1v1' }; lbLoading = false; this.idle(); break;
        case 'room': friend.code = m.code; friend.waiting = true; friend.room = { size: m.size || 1, coop: !!m.coop, n: m.n || 1, names: m.names || [], host: m.host !== false, title: m.title || '', lock: !!m.lock, pub: !!m.pub, watch: !!m.watch, w: m.w | 0, pw: m.pw || '', watching: !!m.watching }; friend.needPw = ''; friend.err = ''; break;
        case 'err':
          if (m.why === 'noroom') { friend.err = T('friend_noroom'); Sound.play('deny'); }
          else if (m.why === 'version') { friend.err = T('friend_version'); Sound.play('deny'); }
          else if (m.why === 'noresume') { reconnecting = null; if (screen === 'play') finish(-3); }
          else if (m.why === 'roomfull') { friend.err = T('friend_full'); Sound.play('deny'); }
          else if (m.why === 'pw') { const again = !!friend.needPw && friend.pwTried; friend.needPw = friend.needPw || friend.lastCode || friend.input; friend.pwIn = ''; friend.pwTried = false; friend.waiting = false; if (!sheet || sheet.name !== 'friend') openSheet('friend'); friend.err = again ? T('err_pw') : ''; if (again) Sound.play('deny'); }
          else if (m.why === 'pwlimit') ferr(T('err_pwlimit'));
          else if (m.why === 'nowatch') ferr(T('ferr_nowatch'));
          else if (m.why === 'watchfull') ferr(T('err_watchfull'));
          else if (m.why === 'nogame') ferr(T('ferr_nogame'));
          else if (m.why === 'busy') ferr(T('ferr_busy'));
          else if (m.why === 'roomgone') { friend.err = T('friend_gone'); friend.waiting = false; friend.room = null; Sound.play('deny'); }
          break;
        case 'match': {
          this.role = m.role; this.key = m.key; this.inMatch = true; this.gotHello = {}; this.buffered = null;
          kind = m.mode === 'rank' ? 'rank' : m.mode === 'friend' ? 'friend' : 'free';
          opp = Object.assign({ bot: false }, m.opp);
          me = m.seat !== undefined ? m.seat | 0 : m.role === 'host' ? 0 : 1; mode = m.role;
          this.size = m.size === 2 || m.size === 3 ? m.size : 1;
          roster = (m.seats || [{}, {}]).map((c, i) => (i === me ? { seat: i, team: i & 1, me: true, name: M.name || T('me'), av: M.av, frame: M.frame, fac: M.fac, pid: c.pid || '' }
            : c.bot ? { seat: i, team: i & 1, bot: true, lv: 1, name: 'Bot · ' + T('bot_normal'), av: 0, fac: '' }
              : { seat: i, team: i & 1, name: c.name || '?', av: c.av || 0, fac: c.fac || 'ham', score: c.score, pid: c.pid || '' }));
          if (this.size === 1 && !m.seats) roster = null;
          chatLog = []; friend.room = null; watchInfo = null; watchersN = 0; queueInfo = null; rematchInfo = null; chatOpen = false; chatUnread = 0;
          netStatus = T('found');
          sheet = null; friend.waiting = false;
          this.map = m.role === 'host' ? randMap() : null;
          this.send({ t: 'hello', fac: M.fac, v: VERSION, map: this.map, skin: Meta.mySkin(M.fac) });
          showVS();
          break;
        }
        case 'resumed': reconnecting = null; say(T('reconnected'), TH.mint); break;
        case 'wait': if ((this.size | 0) <= 1 || m.seat === 0 || m.seat === undefined) peerWait = { until: time + (m.s || 20) }; else say(T('seat_wait', { n: seatName(m.seat) }), TH.mute); break;
        case 'back': peerWait = null; say(T('opp_back'), TH.mint); break;
        case 'left': peerWait = null; this.onLeft(m.seat); break;
        case 'chat': onChat(m); break;
        case 'queue': queueInfo = { n: m.n | 0, need: m.need | 0, fill: typeof m.fill === 'number' ? m.fill : -1, at: time }; break;
        case 'rematch': rematchInfo = Object.assign(rematchInfo || {}, { n: m.n | 0, need: m.need | 0 }); if (screen === 'result' && !rematchInfo.asked) say(T('rematch_ask'), TH.gold1); break;
        case 'chat_err': onChatErr(m); break;
        case 'reported': say(T('reported'), TH.mint); break;
        case 'deleted':
          if (m.ok) {
            // 새 익명 번호로 바꿔요: 다음에 접속하면 처음 만나는 사람처럼 시작해요
            M.secret = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
            soc.clan = null; soc.friends = null; soc.reqs = []; soc.code = ''; Meta.saveNow(); this.close(); say(T('delme_ok'), TH.mint);
          } else say(T(m.why === 'ingame' ? 'delme_ingame' : 'conn_fail'), '#ffb0b0');
          break;
        case 'rated': onRated(m); break;
        case 'friends': case 'freq': case 'friend_ok': case 'friend_err': case 'invite': case 'clan': case 'clan_err': case 'clanchat': case 'rooms': case 'live': case 'watching': case 'watchers': case 'watchend': onSocial(m); break;
        case 'relay': if (m.d) this.onRelay(m.d, m.from === undefined ? (this.role === 'host' ? 1 : 0) : m.from | 0); break;
      }
    },
    onRelay(d, from) {
      if (d.t === 'hello' && this.role === 'host') { this.gotHello[from] = d; if (roster && roster[from]) roster[from].fac = d.fac; if (from === 1 && opp) opp.fac = d.fac; maybeStartOnline(); }
      else if (d.t === 'hello' && this.role === 'guest') { if (from === 0 && d.map >= 0 && d.map < S.MAPS.length) this.map = d.map | 0; }
      else if (d.t === 'snap' && this.role === 'guest') {
        if (from !== 0) return;
        if (screen === 'vs') { this.buffered = d.s; return; }
        if (screen === 'search' || (screen !== 'play' && screen !== 'result')) return;
        this.applySnap(d.s);
      } else if (d.t === 'gg' && screen === 'play' && (this.size | 0) <= 1 && kind !== 'spec') {
        if (g) { g.over = true; g.winner = myTeam(); }
        finish(myTeam());
      } else if (d.t === 'cmd' && mode === 'host' && g) {
        // 사람이 앉은 자리의 명령만 받아요 (봇이 이어받은 자리는 봇이 해요)
        if (from > 0 && from < g.players.length && !bots.some((b) => b.p === from)) S.command(g, from, d.c);
      } else if (d.t === 'rep' && from === 0 && this.role === 'guest') { onRepPart(d);
      } else if (d.t === 'ping' && !isBlocked(from) && teamOf(from) === myTeam() && from !== me) { addPing(+d.x, +d.y, from);
      } else if (d.t === 'emo' && M.set.emote && !isBlocked(from)) {
        showBubble(from, d.i | 0);
      }
    },
    applySnap(s) {
      const shown = new Map();
      if (st && st.ents) for (const e of st.ents) shown.set(e.id, posOf(e));
      const ns = S.fromSnapshot(s);
      for (const e of ns.ents) { const p = shown.get(e.id); e.fx0 = p ? p.x : e.x; e.fy0 = p ? p.y : e.y; }
      this.snapAt = performance.now();
      handleEvents(ns.events);
      st = ns;
      for (const id of Array.from(selected)) if (!st.byId.has(id)) selected.delete(id);
      if (st.over && screen === 'play') finish(st.winner);
    },
    onLeft(seat) {
      if (seat === undefined) seat = me === 0 ? 1 : 0;
      const size = this.size | 0;
      if (size > 1) {
        // 팀전: 손님이 나가면 호스트가 그 자리를 봇으로 채워요. 호스트가 나가면 판이 끝나요
        if (roster && roster[seat]) { roster[seat].bot = true; roster[seat].left = true; }
        if (seat === 0 && mode === 'guest') { if (screen === 'play' && st && !st.over) finish(-4); else if (screen === 'vs') fallbackToBot(T('host_left')); return; }
        if (mode === 'host' && g && !g.over && !bots.some((b) => b.p === seat)) bots.push(Bot.createBot(g, seat, 1));
        if (mode === 'host' && screen === 'vs') this.gotHello[seat] = this.gotHello[seat] || { fac: '' };
        say(T('seat_left_bot', { n: seatName(seat) }), TH.gold1);
        if (screen === 'vs') maybeStartOnline();
        return;
      }
      if (screen === 'vs' || screen === 'search') { fallbackToBot(T('no_opp')); return; }
      if (screen !== 'play') return;
      if (kind === 'free' && mode === 'host' && g && !g.over) {
        bots = [Bot.createBot(g, 1, 1)];
        if (opp) opp.style = bots[0].style;
        mode = 'bot'; kind = 'free-bot'; this.close();
        say(T('opp_left_bot'), TH.gold1);
      } else if (st && !st.over) {
        if (g) { g.over = true; g.winner = myTeam(); }
        finish(myTeam(), { oppLeft: true });
      }
    },
  };
  // 방·관전 오류: 친구 방 창이 열려 있으면 창에, 아니면 알림으로
  function ferr(text) { if (sheet && sheet.name === 'friend') friend.err = text; else say(text, '#ffb0b0'); Sound.play('deny'); }
  const seatName = (i) => (roster && roster[i] ? (roster[i].me ? T('me') : roster[i].name) : '?');
  const isBlocked = (seat) => !!(roster && roster[seat] && roster[seat].pid && (M.blocked || []).includes(roster[seat].pid));

  // ---------- 채팅 (온라인 대전만) ----------
  // 팀 채팅·전체 채팅, 정해진 빠른 말 12개, 이모티콘. 욕은 앱에서 먼저 막고 서버가 한 번 더 막아요
  let chatOpen = false, chatPop = null, chatUnread = 0, chatMuteUntil = 0, chatField = null, chatRect = null, chatShown = false, chatQPage = 0;
  const isOnline = () => (mode === 'host' || mode === 'guest') && kind !== 'replay';
  const chatText = (c) => (c.q !== null && c.q !== undefined ? T('quick' + c.q) : c.text || '');
  function onChat(m) {
    const seat = m.seat | 0;
    if (seat !== me && (isBlocked(seat) || M.set.chat === false)) return;
    const c = { seat, name: seat === me ? M.name || T('me') : roster && roster[seat] ? roster[seat].name : String(m.name || '?'), text: typeof m.text === 'string' ? m.text : '', q: Number.isInteger(m.q) ? m.q : null, team: !!m.team, at: time };
    chatLog.push(c); if (chatLog.length > 40) chatLog.shift();
    if (seat !== me) { if (!chatOpen) chatUnread++; chatPop = { c, life: 4.5 }; Sound.play('emote'); }
  }
  function onChatErr(m) {
    if (m.why === 'slow') say(T('chat_slow'), TH.mute);
    else if (m.why === 'muted') { chatMuteUntil = Date.now() + (m.s | 0) * 1000; say(T('chat_muted', { s: m.s | 0 }), TH.red); }
    else if (m.why === 'bad') { if (m.s) chatMuteUntil = Date.now() + m.s * 1000; say(m.s ? T('chat_bad_mute', { s: m.s | 0 }) : T('chat_bad', { n: m.strikes | 0 }), TH.red); Sound.play('deny'); }
  }
  // 앱에서 걸린 욕: 30분 안에 3번째부터 1분 → 5분 → 30분 못 써요 (서버도 따로 세요)
  function localStrike() {
    const now = Date.now();
    M.chatStrikes = (M.chatStrikes || []).filter((x) => now - x < 30 * 60 * 1000); M.chatStrikes.push(now);
    const n = M.chatStrikes.length, mute = n >= 3 ? [60, 300, 1800][Math.min(n - 3, 2)] : 0;
    if (mute) M.chatMute = now + mute * 1000;
    Meta.save();
    say(mute ? T('chat_bad_mute', { s: mute }) : T('chat_bad', { n }), TH.red); Sound.play('deny');
  }
  function mutedLeft() { return Math.max(0, Math.ceil((Math.max(chatMuteUntil, M.chatMute || 0) - Date.now()) / 1000)); }
  function sendChatText(text) {
    text = Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, 60).join('');
    if (!text) return false;
    if (M.set.chat === false) { say(T('chat_off_now'), TH.mute); return false; }
    const ml = mutedLeft(); if (ml) { say(T('chat_muted', { s: ml }), TH.red); return false; }
    if (window.Profanity && !window.Profanity.check(text).ok) { localStrike(); return false; }
    Net.raw({ t: 'chat', to: chatTo, text });
    return true;
  }
  function sendQuick(q) { Net.raw({ t: 'chat', to: chatTo, q }); }
  function openChat() {
    if (!isOnline()) { emoteOpen = !emoteOpen; return; }
    if (chatOpen) { chatOpen = false; hideChatField(); return; }
    if (!M.chatRulesOk) { openSheet('chatrules'); return; }
    chatOpen = true; chatUnread = 0; emoteOpen = false;
  }
  function chatFieldAt(x, y, w, h) {
    if (!chatField) {
      chatField = document.createElement('input');
      chatField.type = 'text'; chatField.maxLength = 60; chatField.autocomplete = 'off'; chatField.spellcheck = false; chatField.enterKeyHint = 'send';
      Object.assign(chatField.style, { position: 'fixed', zIndex: 6, border: 'none', outline: 'none', background: 'transparent', color: '#fff7ea', fontWeight: '700', fontFamily: UI.FONT, padding: '0 12px', margin: '0', boxSizing: 'border-box' });
      chatField.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { if (sendChatText(chatField.value)) chatField.value = ''; } });
      document.body.appendChild(chatField);
    }
    chatShown = true;
    const ml = mutedLeft();
    chatField.placeholder = ml ? T('chat_muted', { s: ml }) : M.set.chat === false ? T('chat_off_now') : T('chat_hint');
    chatField.disabled = !!ml || M.set.chat === false;
    const same = chatRect && chatRect.x === x && chatRect.y === y && chatRect.s === scale && chatField.style.display === 'block';
    chatRect = { x, y, w, h, s: scale };
    if (!same) Object.assign(chatField.style, { display: 'block', left: x * scale + padX + 'px', top: y * scale + 'px', width: w * scale + 'px', height: h * scale + 'px', fontSize: Math.round(14 * scale) + 'px' });
  }
  function hideChatField() { if (chatField && chatField.style.display !== 'none') { chatField.blur(); chatField.style.display = 'none'; } }
  function drawChat() {
    const team = (Net.size | 0) > 1;
    const h = 318, y = SH - PANEL_H - safeBot - h - 6, x = 8, w = SW - 16;
    UI.glass(ctx, x, y, w, h, 20, { solid: 'rgba(18,14,44,0.95)', border: 'rgba(255,213,107,0.4)' });
    hot(x, y, w, h, () => {});
    if (team) {
      btn(x + 10, y + 8, 76, 28, T('chat_team'), { style: chatTo === 'team' ? 'gold' : 'glass', size: 11, r: 12, extra: { chat: 'team' }, on: () => { chatTo = 'team'; } });
      btn(x + 92, y + 8, 76, 28, T('chat_all'), { style: chatTo === 'all' ? 'gold' : 'glass', size: 11, r: 12, extra: { chat: 'all' }, on: () => { chatTo = 'all'; } });
    } else txt(T('chat_title'), x + 14, y + 22, 13, TH.gold1, 'left', 900);
    btn(x + w - 44, y + 8, 34, 28, '×', { size: 16, r: 12, style: 'dark', extra: { chat: 'close' }, on: () => { chatOpen = false; hideChatField(); } });
    // 대화 기록 (사람이 쓴 줄을 누르면 가리기·신고)
    const lines = chatLog.slice(-5);
    if (!lines.length) txt(M.set.chat === false ? T('chat_off_now') : T('chat_empty'), x + w / 2, y + 90, 11, TH.dim, 'center', 700);
    lines.forEach((c, i) => {
      const ly = y + 44 + i * 20, rel = c.seat === me ? 0 : teamOf(c.seat) === myTeam() ? 1 : 2;
      const col = ['#8ff0b0', '#8fd0ff', '#ff9cc6'][rel];
      const head = `${c.team ? `[${T('chat_team')}] ` : ''}${c.name}:`;
      txt(head, x + 14, ly + 9, 11, col, 'left', 900, { maxW: 110 });
      const nw = Math.min(110, UI.measure(ctx, head, 11, 900));
      txt(chatText(c), x + 20 + nw, ly + 9, 11, TH.cream, 'left', 700, { maxW: w - nw - 40 });
      if (c.seat !== me && roster && roster[c.seat] && !roster[c.seat].bot) hot(x + 8, ly, w - 16, 19, () => openSheet('player', { seat: c.seat }));
    });
    // 빠른 말 (6개씩 두 쪽)
    const qy = y + 150, qw = (w - 28) / 3;
    for (let i = 0; i < 6; i++) {
      const q = chatQPage * 6 + i;
      btn(x + 10 + (i % 3) * (qw + 4), qy + Math.floor(i / 3) * 34, qw, 30, T('quick' + q), { size: 10, r: 12, style: 'glass', extra: { q }, on: () => sendQuick(q) });
    }
    btn(x + w - 70, qy + 70, 60, 26, chatQPage ? '◀' : '▶', { size: 11, r: 12, style: 'dark', extra: { chat: 'page' }, on: () => { chatQPage = 1 - chatQPage; } });
    // 이모티콘
    const ew = (w - 90) / 6;
    for (let i = 0; i < 6; i++) btn(x + 10 + i * (ew + 2), qy + 70, ew, 26, T('emo' + i), { size: 9, r: 11, style: 'glass', extra: { emo: i }, on: () => { sendEmote(i); chatOpen = true; } });
    // 직접 쓰기
    const fy = y + h - 52;
    txt(T('chat_note'), x + w / 2, fy - 12, 9, TH.dim, 'center', 700, { maxW: w - 20 });
    UI.glass(ctx, x + 10, fy, w - 84, 40, 20, { shadow: false, border: 'rgba(255,213,107,0.5)' });
    chatFieldAt(x + 10, fy, w - 84, 40);
    btn(x + w - 68, fy, 58, 40, T('send'), { style: 'gold', size: 13, r: 18, extra: { chat: 'send' }, on: () => { if (chatField && sendChatText(chatField.value)) chatField.value = ''; } });
  }
  function drawChatPop() {
    if (!chatPop || chatOpen) return;
    const c = chatPop.c, y = SH - PANEL_H - safeBot - 40;
    ctx.globalAlpha = Math.min(1, chatPop.life * 2);
    const s = `${c.team ? `[${T('chat_team')}] ` : ''}${c.name}: ${chatText(c)}`;
    const w = Math.min(SW - 24, UI.measure(ctx, s, 12, 800) + 28);
    UI.glass(ctx, 12, y, w, 30, 15, { shadow: false, solid: 'rgba(18,14,44,0.85)' });
    txt(s, 26, y + 15.5, 12, teamOf(c.seat) === myTeam() ? '#bfe4ff' : '#ffc6de', 'left', 800, { maxW: w - 28 });
    ctx.globalAlpha = 1;
  }

  // ---------- 미니맵 핑 (같은 팀에게만) ----------
  let pingMode = false, pings = [], lastPingAt = -9;
  function addPing(x, y, from) {
    if (!isFinite(x) || !isFinite(y)) return;
    x = Math.max(0, Math.min(S.W, x)); y = Math.max(0, Math.min(S.H, y));
    const col = from === me ? '#ffd56b' : '#5ab8ff';
    addFx('ping', x, y, { col }); addFx('ping', x, y, { col, life: 1.4, max: 1.4 });
    pings.push({ x, y, col, life: 4 }); if (pings.length > 8) pings.shift();
    Sound.play('emote');
    if (from !== me) say(T('ping_from', { n: seatName(from) }), '#9fd4ff');
  }
  function sendPing(x, y) {
    pingMode = false;
    if (time - lastPingAt < 1.2) { say(T('ping_wait'), TH.mute); return; }
    lastPingAt = time;
    x = Math.round(x); y = Math.round(y);
    addPing(x, y, me);
    if (isOnline()) Net.sendAll({ t: 'ping', x, y });
  }

  // ---------- 부대 지정 (1·2·3) ----------
  let groups = [[], [], []], groupAssign = false, groupTap = { i: -1, t: 0 };
  function groupAlive(i) { return groups[i].filter((id) => { const e = st.byId && st.byId.get(id); return e && e.owner === me && !e.dead; }); }
  function groupSave(i) {
    const ids = Array.from(selected).filter((id) => { const e = st.byId.get(id); return e && e.owner === me && e.cls === 'u'; });
    groupAssign = false;
    if (!ids.length) { say(T('grp_need'), TH.mute); return; }
    groups[i] = ids; say(T('grp_saved', { n: i + 1, c: ids.length }), TH.mint); Sound.play('select');
  }
  function groupRecall(i) {
    const ids = groupAlive(i); groups[i] = ids;
    if (!ids.length) { say(T('grp_empty', { n: i + 1 }), TH.mute); return; }
    const now = performance.now();
    if (groupTap.i === i && now - groupTap.t < 400) { let x = 0, y = 0; for (const id of ids) { const e = st.byId.get(id); x += e.x; y += e.y; } centerOn(x / ids.length, y / ids.length); }
    selected = new Set(ids); placing = null; ghost = null; Sound.play('select');
    groupTap = { i, t: now };
  }
  function drawGroups() {
    const y = view.oy + 8; let x = 8;
    for (let i = 0; i < 3; i++) {
      const n = groupAlive(i).length;
      btn(x, y, 40, 30, '', { style: groupAssign ? 'gold' : n ? 'dark' : 'glass', r: 12, extra: { grp: i }, on: () => (groupAssign ? groupSave(i) : groupRecall(i)) });
      txt(String(i + 1), x + 13, y + 15.5, 13, groupAssign ? '#3a2004' : TH.cream, 'center', 900);
      txt(n ? String(n) : '·', x + 29, y + 16, 10, groupAssign ? '#3a2004' : n ? TH.gold1 : TH.dim, 'center', 800);
      x += 44;
    }
    btn(x, y, 40, 30, groupAssign ? '×' : '+', { style: groupAssign ? 'danger' : 'glass', r: 12, size: 15, extra: { grp: 'set' }, on: () => { groupAssign = !groupAssign; if (groupAssign) say(T('grp_pick'), TH.gold1); } });
  }

  // ---------- 다시보기 조작 ----------
  function exitReplay() { replay = null; kind = 'bot'; Sound.setMusic('home'); go('history'); }
  function drawReplayPanel() {
    const y0 = SH - PANEL_H - safeBot, r = replay, rec = r.rec;
    const gp = ctx.createLinearGradient(0, y0, 0, SH);
    gp.addColorStop(0, 'rgba(30,24,66,0.97)'); gp.addColorStop(1, 'rgba(14,10,36,0.99)');
    ctx.fillStyle = gp; ctx.fillRect(0, y0, SW, PANEL_H + safeBot);
    ctx.fillStyle = 'rgba(255,213,107,0.6)'; ctx.fillRect(0, y0, SW, 1.5);
    hot(0, y0, SW, PANEL_H + safeBot, () => {});
    const cur = Math.floor(g.steps * DT), tot = Math.floor(rec.steps * DT);
    txt(T('replay'), 18, y0 + 20, 13, TH.gold1, 'left', 900);
    txt(`${fmtDur(cur)} / ${fmtDur(tot)}`, SW - 18, y0 + 20, 12, TH.mute, 'right', 800);
    UI.bar(ctx, 18, y0 + 34, SW - 36, 8, Math.min(1, g.steps / Math.max(1, rec.steps)), TH.gold1, '#7a5a10');
    const bw = (SW - 36 - 18) / 4, by = y0 + 54;
    btn(18, by, bw, 46, '', { style: 'gold', r: 14, extra: { rep: 'play' }, icon: ico(r.pause || r.done ? 'play' : 'stop', 10, '#3a2004'), on: () => { if (r.done) startReplay(r.id); else r.pause = !r.pause; } });
    btn(18 + (bw + 6), by, bw, 46, `${r.speed}×`, { size: 17, r: 14, extra: { rep: 'speed' }, on: () => { r.speed = r.speed >= 4 ? 1 : r.speed * 2; } });
    btn(18 + 2 * (bw + 6), by, bw, 46, '', { r: 14, extra: { rep: 'view' }, icon: ico('eye', 10, TH.cream), on: () => {
      me = (me + 1) % g.players.length; view.flip = myTeam() === 1; selected.clear();
      const b = basesOf(st)[me]; if (b) centerOn(b.x, b.y - (myTeam() === 0 ? 120 : -120));
      say(T('rep_view', { n: seatName(me) }), TH.cream);
    } });
    btn(18 + 3 * (bw + 6), by, bw, 46, T('rep_exit'), { size: 13, r: 14, extra: { rep: 'exit' }, on: () => exitReplay() });
    txt(`${T('rep_view', { n: seatName(me) })} · ${facName(st.players[me].fac)}`, SW / 2, by + 64, 11, TH.dim, 'center', 700, { maxW: SW - 40 });
    if (r.done) {
      const cy = view.oy + view.h / 2 - 70;
      UI.glass(ctx, 40, cy, SW - 80, 140, 24, { solid: 'rgba(30,24,66,0.95)', border: TH.gold1 });
      txt(T('rep_end'), SW / 2, cy + 30, 18, TH.gold0, 'center', 900);
      txt(g.winner === myTeam() ? T('rep_won', { n: seatName(me) }) : T('rep_lost', { n: seatName(me) }), SW / 2, cy + 56, 13, TH.cream, 'center', 800, { maxW: SW - 100 });
      btn(56, cy + 78, (SW - 124) / 2, 46, T('rep_again'), { style: 'gold', size: 14, extra: { rep: 'again' }, on: () => startReplay(r.id) });
      btn(68 + (SW - 124) / 2, cy + 78, (SW - 124) / 2, 46, T('rep_exit'), { size: 14, extra: { rep: 'exit2' }, on: () => exitReplay() });
    }
  }

  function maybeStartOnline() {
    if (screen !== 'vs' || vsT < 2.2) return;
    const size = Net.size | 0 || 1;
    if (mode === 'host') {
      // 사람이 앉은 자리에서 인사(진영)가 다 오면 시작해요. 6초가 지나면 받은 것만으로 시작
      const people = roster ? roster.filter((r) => !r.bot && !r.me).map((r) => r.seat) : [1];
      if (!people.every((sI) => Net.gotHello[sI]) && vsT < 6) return;
      const facs = [M.fac], skins = [Meta.mySkin(M.fac)];
      for (let i = 1; i < size * 2; i++) {
        const h = Net.gotHello[i], r = roster && roster[i];
        let f = (h && h.fac) || (r && !r.bot && r.fac) || S.FAC_IDS[(S.FAC_IDS.indexOf(M.fac) + i) % 3];
        if (!S.FAC_IDS.includes(f)) f = otherFac(M.fac);
        if (size === 1 && f === M.fac) f = otherFac(M.fac); // 1대1은 진영이 겹치지 않게
        facs.push(f);
        skins.push(h && h.fac === f && typeof h.skin === 'string' ? h.skin : ''); // 진영이 바뀌었으면 스킨은 빼요
        if (r) r.fac = f;
      }
      g = S.createGame({ size, facs, map: Net.map | 0, log: true, skins });
      // 사람이 없는 자리(처음부터 빈자리, 인사가 안 온 자리)는 봇이 맡아요
      bots = [];
      for (let i = 1; i < size * 2; i++) { const r = roster && roster[i]; if (r ? r.bot || !Net.gotHello[i] : !Net.gotHello[i]) { bots.push(Bot.createBot(g, i, 1)); if (r) r.bot = true; } }
      st = g;
      beginPlay();
      say(T('online_start'), TH.sky);
    } else if ((mode === 'guest' || mode === 'spec') && Net.buffered) {
      st = S.fromSnapshot(Net.buffered); Net.buffered = null;
      if (roster) st.players.forEach((p, i) => { if (roster[i]) roster[i].fac = p.fac; });
      beginPlay();
      say(T('online_start'), TH.sky);
    }
  }

  // size: 인원 (1·2·3). 랭크 2대2·3대3은 팀 점수로 따로 매겨요
  function startOnline(m, size) {
    size = size === 2 || size === 3 ? size : 1;
    searchSize = size;
    if (!Net.can()) {
      fallbackLocal(m, size, m === 'rank' ? T('no_server_rank') : T('no_server'));
      return;
    }
    kind = m; go('search'); searchT = 0; netStatus = T('connecting'); queueInfo = null;
    if (!Net.ensure(() => { netStatus = T('searching'); Net.raw({ t: 'find', v: VERSION, mode: m, size }); })) fallbackToBot(T('conn_fail'));
  }
  // 온라인이 안 되면 봇과 해요. 팀전이면 같은 인원으로 봇 팀전을 열어요 (기록은 봇전으로)
  function fallbackLocal(m, size, msg) {
    if (size > 1) startBotMatch(botLevel, 'bot', msg, { size, ally: Array(size - 1).fill(1), foe: Array(size).fill(1), me: 1, watch: false });
    else startBotMatch(botLevel, m === 'rank' ? 'rank-bot' : 'free-bot', msg);
  }
  function fallbackToBot(msg) {
    const wasRank = kind === 'rank';
    Net.raw({ t: 'cancel' }); Net.close();
    fallbackLocal(wasRank ? 'rank' : 'free', searchSize, wasRank && msg === T('no_opp') ? T('no_opp_rank') : msg);
  }

  // 팀 랭크는 사람만 모아요 (봇으로 채우지 않아요). 그래서 조금 더 기다려요
  const searchWait = () => (CFG.MATCH_WAIT || 20) + (searchSize > 1 ? (kind === 'rank' ? 40 : 12) : 0);
  function posOf(e) {
    if ((mode !== 'guest' && mode !== 'spec') || e.fx0 === undefined) return e;
    const k = Math.min(1, (performance.now() - Net.snapAt) / 110);
    return { x: e.fx0 + (e.x - e.fx0) * k, y: e.fy0 + (e.y - e.fy0) * k };
  }

  // ---------- 진행 ----------
  let acc = 0, matchNo = 0;
  const DT = 1 / 30;
  function update(dt) {
    time += dt;
    Sound.tick();
    UI.stepParts(dt);
    if (trans) {
      trans.t += dt;
      if (!trans.swapped && trans.t >= 0.14) { trans.swapped = true; screen = trans.to; enterAt = time; onEnter(screen); }
      if (trans.t >= 0.38) trans = null;
    }
    for (const f of fx) f.life -= dt;
    fx = fx.filter((f) => f.life > 0);
    for (const b of bubbles) b.life -= dt;
    bubbles = bubbles.filter((b) => b.life > 0);
    if (toast) { toast.life -= dt; if (toast.life <= 0) toast = null; }
    if (chatPop) { chatPop.life -= dt; if (chatPop.life <= 0) chatPop = null; }
    for (const p of pings) p.life -= dt;
    if (pings.length) pings = pings.filter((p) => p.life > 0);
    shake = Math.max(0, shake - dt * 3);
    if (screen === 'splash') { if (since() > 1.6 && !trans) go(M.onboarded ? 'home' : 'onboard'); return; }
    if (screen === 'search') {
      searchT += dt;
      if (searchT > searchWait()) fallbackToBot(T('no_opp'));
      return;
    }
    if (screen === 'vs') {
      vsT += dt;
      if (mode === 'bot') { if (vsT > 2.0) beginPlay(); }
      else maybeStartOnline();
      if (kind === 'spec') { if (screen === 'vs' && vsT > (watchInfo ? watchInfo.delay : 3) + 25) { Net.raw({ t: 'unwatch' }); Net.inMatch = false; watchInfo = null; kind = 'bot'; mode = 'bot'; say(T('watch_nodata'), '#ffb0b0'); go('rooms'); } return; }
      if (vsT > 15 && mode !== 'bot') fallbackToBot(T('no_opp'));
      return;
    }
    if (screen !== 'play') return;
    if (kind === 'replay' && replay) { stepReplay(dt); for (const id of Array.from(selected)) if (!g.byId.has(id)) selected.delete(id); return; }
    if (tut) stepTutorial(dt);
    sampleTimeline();
    if ((paused && mode === 'bot') || mode === 'guest' || mode === 'spec' || (g && g.over)) return;
    if (mode === 'host' && (peerWait || reconnecting)) return; // 상대나 내가 잠깐 끊기면 기다려요
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 5) {
      for (const b of bots) Bot.step(g, b, DT);
      S.step(g, DT);
      handleEvents(g.events);
      if (mode === 'host') for (const ev of g.events) if (ev.t !== 'hit' && Net.pend.length < 40) Net.pend.push(ev);
      acc -= DT; n++;
      if (g.over) { finish(g.winner); break; }
    }
    if (mode === 'host') {
      Net.sendT += dt;
      if (Net.sendT >= 0.1 || g.over) { Net.sendT = 0; const snap = S.snapshot(g); snap.v = Net.pend; Net.pend = []; Net.send({ t: 'snap', s: snap }); }
    }
    for (const id of Array.from(selected)) if (!g.byId.has(id)) selected.delete(id);
  }

  function handleEvents(evs) {
    for (const ev of evs) {
      if (ev.t === 'die') {
        addFx('puff', ev.x, ev.y);
        const pl = st && st.players[ev.owner], fac = pl ? pl.fac : 'ham';
        if (ev.cls === 'u') Sound.play('die_' + fac);
        else if (ev.cls === 'b') {
          const big = ev.kind === 'base';
          addFx('debris', ev.x, ev.y, { life: big ? 1.1 : 0.8, max: big ? 1.1 : 0.8, big, col: (R.PAL[fac] || R.PAL.ham).wall });
          Sound.play(big ? 'collapse' : 'boom');
          const mine = ev.owner === me, ally = !mine && teamOf(ev.owner) === teamOf(me);
          if (M.set.shake) shake = Math.max(shake, mine ? (big ? 1 : 0.6) : ally ? 0.4 : (big ? 0.7 : 0.3));
          if (mine) buzz(true); else if (big) buzz(false);
        }
      } else if (ev.t === 'hit') { if (UI.quality !== 'low') Sound.play('hit'); } else if (ev.t === 'boom') { addFx('boom', ev.x, ev.y); Sound.play('boom'); }
      else if (ev.owner === me && kind !== 'spec') {
        if (ev.t === 'trained') { Sound.play('train_' + ((st.players[ev.owner] && st.players[ev.owner].fac) || 'ham')); addFx('text', ev.x, ev.y, { text: T('appear', { u: R.uName(ev.kind, st.players[ev.owner] ? st.players[ev.owner].fac : 'ham') }), col: '#ffffff', life: 1, max: 1 }); if (ev.kind === 'tank' && matchStats) matchStats.tanks++; if (S.UNITS[ev.kind] && S.UNITS[ev.kind].air && matchStats) matchStats.air++; }
        else if (ev.t === 'cheer') { if (matchStats) matchStats.cheer++; addFx('text', ev.x, ev.y - 20, { text: '♪ ' + T('cheer') + '!', col: '#ffd56b', life: 1.2, max: 1.2 }); if (ev.owner === me) say(T('cheer_go'), TH.gold1); }
        else if (ev.t === 'research') { if (matchStats) matchStats.research++; Sound.play('built'); say(T('r_finished', { r: T('r_' + ev.k) }), TH.gold1); addFx('text', ev.x, ev.y, { text: '★ ' + T('r_' + ev.k), col: '#ffd56b', life: 1.4, max: 1.4 }); }
        else if (ev.t === 'built') { Sound.play('built'); say(T('done_b', { b: R.NAMES[ev.kind] }), TH.mint); if (matchStats) matchStats.built++; }
        else if (ev.t === 'attacked') { Sound.play('alert'); buzz(true); say(T('under_attack'), TH.red); }
        else if (ev.t === 'buildfail') { Sound.play('deny'); say(T(ev.why), '#ffb0b0'); }
      }
    }
  }

  function finish(winner, o) {
    if (screen === 'result' || (trans && trans.to === 'result')) return;
    o = o || {};
    if (kind === 'spec') {
      // 관전: 기록·보상 없이 결과만 보여 줘요
      sampleTimeline(true);
      resultInfo = { win: false, lost: false, spec: true, ended: winner === -5, kind: 'spec', size: Math.max(1, (st && st.size) | 0), winner, roster: roster ? roster.slice() : null, t: st ? st.time : 0, tl: matchStats ? matchStats.tl.slice() : [], me: 0, p: Object.assign({}, st && st.players[0]), delta: null, at: time, coins: 0, missions: [], achv: [] };
      Net.raw({ t: 'unwatch' }); Net.inMatch = false; watchInfo = null; Net.idle();
      M.astat.watch++; Meta.save(); resultInfo.achv = Meta.checkAchv();
      Sound.play('win'); Sound.setMusic(null); UI.clearParts(); paused = false;
      go('result');
      return;
    }
    const win = winner === myTeam();
    const p = st.players[me];
    const lost = winner === -3 || winner === -4;
    sampleTimeline(true);
    const size = Math.max(1, st.size | 0);
    resultInfo = { win, lost, hostLeft: winner === -4, kind, size, winner, roster: roster ? roster.slice() : null, t: st.time, tl: matchStats ? matchStats.tl.slice() : [], me: myTeam(), p: Object.assign({}, p), delta: null, scoreBefore: kind === 'rank' && (st.size | 0) > 1 ? myTScore() : (M.rank ? M.rank.score : Rank.START), oppLeft: !!o.oppLeft, at: time, coins: 0, missions: [], achv: [] };
    const online = kind === 'rank' || kind === 'free' || kind === 'friend';
    if (online) {
      if (!lost) Net.raw({ t: 'result', win });
      if (kind === 'rank' && !lost) resultInfo.pending = true;
      Net.inMatch = false;
      const ri = resultInfo;
      if (!ri.pending) Net.idle();
      setTimeout(() => { if (ri.pending) { ri.pending = false; ri.err = true; Net.idle(); } }, 12000);
    }
    // 다시보기: 명령 기록이 있으면(봇전·호스트) 이 기기에 남기고, 팀원·상대에게도 나눠 줘요
    let repId = '';
    if (!lost && g && g.log && kind !== 'tut') {
      const rec = replayRecord();
      repId = Meta.saveReplay(rec);
      if (mode === 'host') sendReplay(rec);
    }
    if (kind === 'watch') { M.astat.watch++; Meta.save(); resultInfo.achv = Meta.checkAchv(); }
    if (!lost && kind !== 'watch') {
      const sides = rosterSides();
      const ms = matchStats || {};
      const rec = Meta.recordMatch({ size, kind: kind === 'free-bot' ? 'bot' : kind, level: botLevel, win, time: st.time, kills: p.killed, mined: p.mined, built: ms.built || 0, tanks: ms.tanks || 0, air: ms.air || 0, research: ms.research || 0, cheer: ms.cheer || 0,
        fac: p.fac, map: st.map | 0, us: sides.us, them: sides.them, rep: repId, key: Net.key || '' });
      Object.assign(resultInfo, rec);
      resultInfo.histId = rec.hid; resultInfo.rep = repId;
      if (mode === 'guest') pendingRepHist = rec.hid;
    }
    if (tut && kind === 'tut') {
      M.tutDone = true;
      // 첫 승리 선물: 코인 300 + 사탕 테두리 (한 번만)
      if (win && !M.tutGift) { M.tutGift = 1; M.coins += 300; if (!M.ownedFrames.includes('candy')) M.ownedFrames.push('candy'); resultInfo.gift = { coins: 300, fast: st.time <= 180 }; }
      Meta.save(); resultInfo.achv = resultInfo.achv.concat(Meta.checkAchv());
    }
    tut = null;
    Sound.play(win ? 'win' : 'lose'); buzz(true);
    Sound.setMusic(null);
    buzz(true);
    UI.clearParts();
    if (win) UI.confetti(SW, 90, Meta.deco('win'), SH);
    go('result');
    if (window.Ads) window.Ads.onGameOver({ kind, size, online });
  }

  function onRated(m) {
    if (!resultInfo) return;
    resultInfo.pending = false;
    if (m.void) { resultInfo.void = true; }
    else if (m.err) { resultInfo.err = true; }
    else {
      const before = resultInfo.scoreBefore, team = !!m.team, after = team ? (m.p.tscore | 0) || Rank.START : m.p.score;
      resultInfo.delta = m.delta; resultInfo.after = after; resultInfo.deltaAt = time; resultInfo.team = team;
      M.rank = Object.assign({}, M.rank || {}, m.p);
      if (resultInfo.histId) Meta.histSet(resultInfo.histId, { d: m.delta, after });
      if (!team) Meta.notePeak(m.p);
      const tb = Rank.tierIndex(before), ta = Rank.tierIndex(after);
      if (ta > tb) { resultInfo.tierUp = true; setTimeout(() => { Sound.play('tierup'); UI.confetti(SW, 60); }, 900); }
      else if (ta < tb) resultInfo.tierDown = true;
      resultInfo.achv = resultInfo.achv.concat(Meta.checkAchv());
      Meta.save();
    }
    Net.idle();
  }

  // ---------- 튜토리얼 ----------
  function stepTutorial(dt) {
    const s = tut, mine = st.ents.filter((e) => e.owner === me);
    s.t += dt;
    const has = (k) => mine.some((e) => e.kind === k);
    const next = () => { s.step++; s.t = 0; Sound.play('coin'); UI.burst(SW / 2, view.oy + 40, 14, ['#ffd56b', '#ffffff']); };
    switch (s.step) {
      case 0: if (Array.from(selected).some((id) => { const e = st.byId.get(id); return e && e.owner === me && e.kind === 'worker'; })) next(); break;
      case 1: if (placing && placing.kind === 'house') next(); break;
      case 2: if (has('house')) next(); break;
      case 3: if (has('barracks')) next(); break;
      case 4: if (mine.filter((e) => e.kind === 'soldier').length >= 3) next(); break;
      case 5: { const base = basesOf(st)[me]; if (mine.some((e) => e.cls === 'u' && e.kind !== 'worker' && Math.abs(e.y - base.y) > 380)) next(); break; }
      case 6: if (s.t > 4 && !s.said) { s.said = true; M.tutDone = true; Meta.save(); say(T('t_done'), TH.gold1); } break;
    }
    if (st.players[me].cand < 60 && s.step < 5) st.players[me].cand += 40 * dt; // 튜토리얼 중에는 별사탕을 조금 더 줘요
    // 3분이 지나도 못 끝냈으면 우리 군대가 조금 더 세게 때려요 (막히지 않게)
    if (st.time > 170 && !s.help) { s.help = true; st.players[me].up.atk = 1; say(T('t_help'), TH.gold1); }
  }
  function tutTarget() {
    if (!tut || tut.step > 6) return null;
    const y0 = SH - PANEL_H - safeBot;
    switch (tut.step) {
      case 6: { const eb = st.ents.find((e) => e.owner !== me && e.kind === 'base'); if (!eb || !tut.said) return null; const p = R.toScreen(view, eb.x, eb.y); if (p.x < view.ox || p.x > view.ox + view.w || p.y < view.oy + 130 || p.y > view.oy + view.h) return null; return { x: p.x, y: p.y, r: 46 }; }
      case 0: { const w = st.ents.find((e) => e.owner === me && e.kind === 'worker'); if (!w) return null; const p = R.toScreen(view, w.x, w.y); return { x: p.x, y: p.y, r: 22 }; }
      case 1: { const s = slot(0, y0); return { x: s.x + 34, y: s.y + 30, r: 34 }; }
      case 2: return ghost && ghost.ok ? { x: slot(0, y0).x + 70, y: slot(0, y0).y + 30, r: 44 } : null;
      case 3: { const s = slot(1, y0); return selected.size ? { x: s.x + 34, y: s.y + 30, r: 34 } : null; }
      case 4: { const b = st.ents.find((e) => e.owner === me && e.kind === 'barracks'); if (!b) return null; if (b.built && selected.has(b.id)) { const s = slot(0, y0); return { x: s.x + 34, y: s.y + 30, r: 34 }; } const p = R.toScreen(view, b.x, b.y); return { x: p.x, y: p.y, r: 36 }; }
      case 5: { if (!selected.size) { const s = slot(0, y0); return { x: s.x + 34, y: s.y + 30, r: 34 }; } return { x: SW / 2, y: view.oy + 70, r: 40 }; }
      default: return null;
    }
  }

  // ---------- 그리기 도우미 ----------
  let buttons = [], yOff = 0, clipArea = null;
  function txt(s, x, y, size, color, align, weight, o) { UI.txt(ctx, s, x, y, size, color, align, weight, o); }
  function keyOf(x, y, w, h) { return `${screen}|${sheet ? sheet.name : ''}|${Math.round(x)},${Math.round(y)},${Math.round(w)},${Math.round(h)}`; }
  function reg(x, y, w, h, on, extra) {
    const ry = y - yOff;
    if (clipArea && (ry + h < clipArea.y || ry > clipArea.y + clipArea.h)) return null;
    // 스크롤 칸 밖으로 나간 부분은 누를 수 없게 잘라요 (위 탭을 누를 때 가려진 버튼이 눌리지 않게)
    let y0 = ry, h0 = h;
    if (clipArea) { const top = Math.max(ry, clipArea.y), bot = Math.min(ry + h, clipArea.y + clipArea.h); y0 = top; h0 = Math.max(0, bot - top); if (h0 < 6) return null; }
    const b = Object.assign({ x, y: y0, w, h: h0, on, key: keyOf(x, y, w, h), fy: ry, fh: h }, extra || {});
    buttons.push(b);
    return b;
  }
  function isPressed(x, y, w, h) { return press && !press.moved && press.key === keyOf(x, y, w, h); }
  // 버튼: style = gold | mint | pink | sky | lilac | danger | glass | dark
  // 한 줄에 다 안 들어가면 낱말 사이에서 두 줄로 나눠 써요 (영어 긴 이름용)
  // 너무 길면 끝을 … 로 줄여요 (글자를 아주 작게 만들지 않으려고)
  function ellip(s, size, weight, maxW) {
    if (UI.measure(ctx, s, size, weight) <= maxW) return s;
    const a = Array.from(s); while (a.length > 1 && UI.measure(ctx, a.join('') + '…', size, weight) > maxW) a.pop();
    return a.join('').trim() + '…';
  }
  function txt2(s, x, y, size, col, weight, maxW, lh) {
    if (UI.measure(ctx, s, size, weight) <= maxW || s.indexOf(' ') < 0) { txt(s, x, y, size, col, 'center', weight, { maxW }); return 1; }
    const words = s.split(' '); let best = 1, bestD = 1e9;
    for (let i = 1; i < words.length; i++) { const d = Math.abs(UI.measure(ctx, words.slice(0, i).join(' '), size, weight) - UI.measure(ctx, words.slice(i).join(' '), size, weight)); if (d < bestD) { bestD = d; best = i; } }
    const l = lh || UI.sz(size) * 1.05;
    txt(words.slice(0, best).join(' '), x, y - l / 2, size, col, 'center', weight, { maxW });
    txt(words.slice(best).join(' '), x, y + l / 2, size, col, 'center', weight, { maxW });
    return 2;
  }
  function btn(x, y, w, h, label, o) {
    o = o || {};
    const en = o.enabled !== false;
    const r = o.r === undefined ? Math.min(18, h / 2) : o.r;
    const fg = UI.btnFace(ctx, x, y, w, h, r, o.style || 'glass', isPressed(x, y, w, h), en);
    const k = isPressed(x, y, w, h) ? 0.96 : 1;
    ctx.save(); const cx = x + w / 2, cy = y + h / 2; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    if (!en) ctx.globalAlpha = 0.45;
    // 아이콘·글자·작은 글자를 한 덩어리로 보고 버튼 가운데에 놓아요
    const ls = label ? UI.sz(o.size || 14) : 0, ss = o.sub ? UI.sz(11) : 0;
    const gap = o.icon && label ? 3 : 0, sgap = o.sub ? 2 : 0;
    let ih = o.icon ? (o.icon.ih || (label ? 18 : 0)) : 0;
    const room = h - 6 - ls - ss - gap - sgap;
    let ik = 1;
    if (o.icon && label && ih > room) { ik = Math.max(0.55, room / ih); ih *= ik; }
    const G = ih + gap + ls + sgap + ss;
    const top = y + (h - G) / 2;
    const cxm = x + w / 2;
    if (o.icon) {
      const icy = label || o.sub ? top + ih / 2 : y + h / 2;
      ctx.save();
      if (ik !== 1) { ctx.translate(cxm, icy); ctx.scale(ik, ik); ctx.translate(-cxm, -icy); }
      o.icon(cxm, icy); ctx.restore();
    }
    const ly = top + ih + gap + ls / 2;
    if (label) txt(label, o.align === 'left' ? x + (o.pad || 16) : cxm, o.align === 'left' && !o.icon && !o.sub ? y + h / 2 : ly, o.size || 14, o.fg || fg, o.align || 'center', o.weight || 800, { maxW: w - 10 });
    if (o.sub) txt(o.sub, cxm, top + ih + gap + ls + sgap + ss / 2, 11, o.subCol || (o.style && UI.STYLES[o.style] && !UI.STYLES[o.style].glass ? fg : TH.gold1), 'center', 700, { maxW: w - 8 });
    ctx.restore();
    reg(x, y, w, h, en ? () => { Sound.play('tap'); if (o.on) o.on(); } : () => { Sound.play('deny'); if (o.why) say(o.why, '#ffb0b0'); }, Object.assign({ label }, o.extra));
  }
  function hot(x, y, w, h, on) { reg(x, y, w, h, on); }

  function iconUnit(k, fac, size) { const f = (cx, cy) => { ctx.save(); ctx.translate(cx, cy + 2); R.unitSprite(ctx, k, fac, size || 12, time, {}); ctx.restore(); }; f.ih = (size || 12) * 2.9; return f; }
  function iconBld(k, fac, size) { const f = (cx, cy) => { ctx.save(); ctx.translate(cx, cy + 4); R.buildingSprite(ctx, k, fac, size || 14, time, {}); ctx.restore(); }; f.ih = (size || 14) * 2.2; return f; }
  function heartIcon(cx, cy) { ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = TH.pink; ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-12, 0, -10, -10, 0, -4); ctx.bezierCurveTo(10, -10, 12, 0, 0, 8); ctx.fill(); ctx.restore(); }
  function ico(name, size, col) { const f = (cx, cy) => UI.icon(ctx, name, cx, cy, size || 9, col || TH.cream); f.ih = (size || 9) * 2; return f; }
  heartIcon.ih = 16;
  // 동전과 숫자를 한 덩어리로 가운데에 놓아요
  function coinTag(cx, cy, n, size, col, cr) {
    const tw = UI.measure(ctx, n, size, 900), gw = cr * 2 + 4 + tw, lx = cx - gw / 2;
    UI.coin(ctx, lx + cr, cy, cr); txt(n, lx + cr * 2 + 4, cy, size, col, 'left', 900);
  }

  // 들어올 때 차례로 떠오르는 효과
  function rise(i, fn) {
    const k = UI.ease.back((since() - i * 0.05) / 0.4);
    const a = Math.max(0, Math.min(1, (since() - i * 0.05) / 0.25));
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, (1 - k) * 26); fn(); ctx.restore();
  }

  function coinPill(x, y) {
    UI.glass(ctx, x, y, 92, 32, 16, { shadow: false });
    coinTag(x + 46, y + 16, String(M.coins), 14, TH.gold0, 9);
    hot(x, y, 92, 32, () => { Sound.play('tap'); go('shop'); });
  }

  function header(title, backTo) {
    const y = safeTop + 10;
    if (backTo) btn(14, y, 44, 40, '', { icon: ico('back', 10), r: 14, on: () => go(backTo) });
    txt(title, backTo ? 68 : 20, y + 21, 22, TH.cream, 'left', 900, { shadow: 'rgba(0,0,0,0.4)' });
    coinPill(SW - 106, y + 4);
    return y + 56;
  }

  const DOCK = [['home', 'home', 'nav_home'], ['rank', 'rank', 'nav_rank'], ['social', 'friend', 'nav_social'], ['missions', 'mission', 'nav_mission'], ['profile', 'profile', 'nav_profile'], ['settings', 'settings', 'nav_settings']];
  function dock() {
    const y = SH - safeBot - DOCK_H - 6, x = 12, w = SW - 24;
    UI.glass(ctx, x, y, w, DOCK_H, 24, { solid: 'rgba(18,14,44,0.82)' });
    const n = DOCK.length, cw = w / n;
    const daily = Meta.daily(); const claimable = daily.list.some((m) => m.have >= m.goal && !m.got);
    DOCK.forEach(([scr, ic, lab], i) => {
      const cx = x + cw * i + cw / 2, active = screen === scr;
      if (active) { const gg = ctx.createRadialGradient(cx, y + 26, 2, cx, y + 26, 30); gg.addColorStop(0, 'rgba(255,213,107,0.35)'); gg.addColorStop(1, 'rgba(255,213,107,0)'); ctx.fillStyle = gg; ctx.fillRect(cx - 34, y, 68, DOCK_H); }
      const pr = isPressed(x + cw * i, y, cw, DOCK_H);
      UI.icon(ctx, ic, cx, y + 24 + (pr ? 1 : 0), active ? 11 : 10, active ? TH.gold1 : TH.mute);
      txt(T(lab), cx, y + 49, 11, active ? TH.gold0 : TH.dim, 'center', active ? 800 : 700);
      if (scr === 'missions' && (claimable || Meta.passClaimable())) R.circle(ctx, cx + 13, y + 14, 5, TH.red);
      if (scr === 'social' && (soc.freqN || soc.unread || (soc.clan && soc.clan.reqs && soc.clan.reqs.length))) R.circle(ctx, cx + 13, y + 14, 5, TH.red);
      hot(x + cw * i, y, cw, DOCK_H, () => { if (!active) { Sound.play('tap'); go(scr); } });
    });
    return y;
  }

  function seasonLeft() {
    const se = Rank.seasonOf(); const ms = se.endsAt - Date.now();
    const d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), mi = Math.floor(ms % 3600000 / 60000);
    return { se, text: d > 0 ? T('season_left', { d, h }) : T('season_left_h', { h, mi }) };
  }
  function myScore() { return M.rank ? M.rank.score : Rank.START; }
  function facName(f) { return T('fac_' + f); }
  // 상대 진영: 내 진영과 다른 두 진영 중 하나를 골라요
  function otherFac(f) { const o = S.FAC_IDS.filter((x) => x !== f); return o[Math.floor(Math.random() * o.length)]; }
  const FAC_AV = { ham: 3, pen: 9, bun: 14 };

  // ---------- 로딩 ----------
  function drawSplash() {
    UI.sky(ctx, SW, SH, time);
    const k = UI.ease.back(since() / 0.7);
    ctx.save(); ctx.translate(SW / 2, SH * 0.38); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); ctx.globalAlpha = Math.min(1, since() * 3);
    logo(0, 0, 1);
    ctx.restore();
    const p = Math.min(1, since() / 1.4);
    UI.bar(ctx, SW / 2 - 110, SH * 0.62, 220, 10, UI.ease.inOut(p));
    txt(T('loading') + '.'.repeat(1 + Math.floor(time * 3) % 3), SW / 2, SH * 0.62 + 30, 13, TH.mute, 'center', 700);
    // 처음 땅 그림을 미리 만들어 두면 게임이 바로 떠요
    if (since() > 0.3 && !drawSplash.warm) { drawSplash.warm = true; R.drawWorld(ctx, S.createGame({}), { cam: { x: 0, y: 0 }, z: 0.001, flip: false, ox: 0, oy: 0, w: 1, h: 1 }, { t: 0, me: 0, selected: new Set(), fx: [], font: UI.FONT }); }
  }

  function logo(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const t1 = T('title');
    ctx.font = `900 50px ${UI.FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // 글자가 하늘 배경에 묻히지 않게: 뒤에 은은한 어두운 그늘, 아래로 두꺼운 입체 그림자, 진한 테두리 두 겹
    const tw = ctx.measureText(t1).width;
    const halo = ctx.createRadialGradient(0, 4, 10, 0, 4, tw * 0.75);
    halo.addColorStop(0, 'rgba(18,10,46,0.45)'); halo.addColorStop(1, 'rgba(18,10,46,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.ellipse(0, 4, tw * 0.75, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 15; ctx.strokeStyle = '#1b1240'; ctx.strokeText(t1, 0, 6); ctx.fillStyle = '#1b1240'; ctx.fillText(t1, 0, 6);
    ctx.lineWidth = 14; ctx.strokeStyle = '#2a1d55'; ctx.strokeText(t1, 0, 0);
    ctx.lineWidth = 6; ctx.strokeStyle = '#9a3d14'; ctx.strokeText(t1, 0, 0);
    const gr = ctx.createLinearGradient(0, -24, 0, 24); gr.addColorStop(0, '#ffe45a'); gr.addColorStop(0.5, '#ffad2a'); gr.addColorStop(1, '#ff6a2a');
    ctx.fillStyle = gr; ctx.fillText(t1, 0, 0);
    // 윗부분에 살짝 광택
    ctx.save(); ctx.beginPath(); ctx.rect(-tw, -40, tw * 2, 34); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillText(t1, 0, 0); ctx.restore();
    // 빛줄기: 글자 위로 밝은 띠가 지나가요
    if (UI.quality !== 'low') {
      const k = (time * 0.4) % 2.2;
      if (k < 1) {
        const w = tw;
        const sx = -w / 2 - 60 + k * (w + 120);
        const sg = ctx.createLinearGradient(sx - 30, 0, sx + 30, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.45)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillText(t1, 0, 0);
      }
    }
    R.star(ctx, -ctx.measureText(t1).width / 2 - 8, -22, 9, '#ffe08a', time); R.star(ctx, ctx.measureText(t1).width / 2 + 6, 18, 7, '#ff9cc6', -time);
    txt(T('subtitle'), 0, 44, 14, TH.cream, 'center', 800, { stroke: '#2a1d55', sw: 5 });
    ctx.restore();
  }

  // ---------- 첫 설정 (닉네임, 아바타, 진영) ----------
  let nameInput = null;
  function showNameInput() {
    if (!nameInput) {
      nameInput = document.createElement('input');
      nameInput.type = 'text'; nameInput.maxLength = 10; nameInput.autocomplete = 'off'; nameInput.spellcheck = false;
      Object.assign(nameInput.style, { position: 'fixed', zIndex: 5, border: 'none', outline: 'none', background: 'transparent', color: '#fff7ea', textAlign: 'center', fontWeight: '800', fontFamily: UI.FONT, padding: '0', margin: '0' });
      nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });
      document.body.appendChild(nameInput);
    }
    nameInput.value = M.name || '';
    nameInput.style.display = 'block';
    nameRect = null;
  }
  let nameRect = null;
  function placeNameInput() {
    if (!nameInput || !nameRect) return;
    Object.assign(nameInput.style, { left: nameRect.x * scale + padX + 'px', top: nameRect.y * scale + 'px', width: nameRect.w * scale + 'px', height: nameRect.h * scale + 'px', fontSize: Math.round(18 * scale) + 'px' });
  }
  function hideNameInput() { if (nameInput) { nameInput.blur(); nameInput.style.display = 'none'; } }
  function nameField(x, y, w, h) {
    UI.glass(ctx, x, y, w, h, h / 2, { border: 'rgba(255,213,107,0.7)', lw: 1.6, shadow: false });
    const same = nameRect && nameRect.x === x && nameRect.y === y;
    nameRect = { x, y, w, h };
    if (!same) placeNameInput();
    if (nameInput) nameInput.style.visibility = sheet && sheet.name !== 'name' ? 'hidden' : '';
    if (nameInput && !nameInput.value && document.activeElement !== nameInput) txt(T('name_rule'), x + w / 2, y + h / 2, 15, TH.dim, 'center', 700);
    UI.icon(ctx, 'edit', x + w - 22, y + h / 2, 8, TH.gold1);
    hot(x, y, w, h, () => { if (nameInput) nameInput.focus(); });
  }
  function readName() { const n = Rank.validName(nameInput ? nameInput.value : ''); return n && (!window.Profanity || window.Profanity.okName(n)) ? n : ''; }

  function drawOnboard() {
    UI.sky(ctx, SW, SH, time, { hillY: 0.9 });
    let y = safeTop + 40;
    rise(0, () => { txt(T('onboard_title'), SW / 2, y + 10, 30, TH.gold0, 'center', 900, { shadow: 'rgba(0,0,0,0.5)' }); });
    y += 54;
    rise(1, () => { txt(T('onboard_name'), SW / 2, y, 14, TH.mute, 'center', 700); });
    nameField(60, y + 16, SW - 120, 50);
    y += 96;
    rise(2, () => { txt(T('onboard_avatar'), SW / 2, y, 14, TH.mute, 'center', 700); });
    const avs = M.ownedAv.slice(0, 4);
    avs.forEach((a, i) => {
      const cx = SW / 2 + (i - 1.5) * 78, cy = y + 52;
      const sel = M.av === a;
      if (sel) { ctx.save(); ctx.shadowColor = TH.gold1; ctx.shadowBlur = 18; R.circle(ctx, cx, cy, 33, 'rgba(255,213,107,0.25)'); ctx.restore(); }
      UI.avatar(ctx, a, cx, cy + (sel ? Math.sin(time * 4) * 2 : 0), 30, sel ? 'gold' : '', time);
      hot(cx - 34, cy - 34, 68, 68, () => { M.av = a; Meta.save(); Sound.play('select'); UI.burst(cx, cy, 10, ['#ffd56b', '#ffffff']); });
    });
    y += 116;
    rise(3, () => { txt(T('onboard_fac'), SW / 2, y, 14, TH.mute, 'center', 700); });
    const facTwo = S.FAC_IDS.some((f) => UI.measure(ctx, facName(f), 13, 800) > 104), facLines = Math.max(2, ...S.FAC_IDS.map((f) => lineCount(T('fac_tip_' + f), 10.5, 112 - 14))), facH = 124 + (facTwo ? 14 : 0) + facLines * UI.sz(13) + 4;
    S.FAC_IDS.forEach((f, i) => {
      const w = 112, h = facH, x = SW / 2 - w * 1.5 - 10 + i * (w + 10), yy = y + 16;
      const sel = M.fac === f;
      UI.glass(ctx, x, yy, w, h, 22, { border: sel ? TH.gold1 : TH.line2, lw: sel ? 2 : 1 });
      ctx.save(); ctx.translate(x + w / 2, yy + 70); ctx.scale(i === 2 ? -1 : 1, 1); R.unitSprite(ctx, 'soldier', f, 24, time, { seed: i, atk: sel && Math.sin(time * 5) > 0.7, moving: sel }); ctx.restore();
      const nl = txt2(facName(f), x + w / 2, yy + 106 + (facTwo ? 6 : 0), 13, sel ? TH.gold0 : TH.mute, 800, w - 8);
      UI.wrap(ctx, T('fac_tip_' + f), x + w / 2, yy + 124 + (facTwo ? 14 : 0), w - 14, 10.5, sel ? TH.cream : TH.mute, UI.sz(13), 'center', 600);
      hot(x, yy, w, h, () => { M.fac = f; Meta.save(); Sound.play('select'); });
    });
    y += facH + 26;
    const goY = Math.min(y + 8, SH - safeBot - 124);
    btn(50, goY, SW - 100, 58, T('onboard_go'), {
      style: 'gold', size: 19, r: 29,
      on: () => {
        const n = readName();
        if (!n) { say(T('name_bad'), '#ffb0b0'); Sound.play('deny'); return; }
        M.name = n; M.onboarded = true; Meta.saveNow(); hideNameInput();
        go('home');
        setTimeout(() => openSheet(M.permSeen ? 'tutq' : 'perm'), 450);
      },
    });
    // 시작하면 약관·개인정보처리방침에 동의하는 거예요 (눌러서 읽을 수 있어요)
    const ay = goY + 70;
    txt(T('ob_agree'), SW / 2, ay + 6, 10, TH.dim, 'center', 700, { maxW: SW - 40 });
    const l1 = T('s_terms'), l2 = T('s_privacy'), w1 = UI.measure(ctx, l1, 11, 800) + 20, w2 = UI.measure(ctx, l2, 11, 800) + 20;
    btn(SW / 2 - w1 - 4, ay + 16, w1, 24, l1, { style: 'glass', size: 11, r: 12, on: () => openSheet('legal', { doc: 'terms' }) });
    btn(SW / 2 + 4, ay + 16, w2, 24, l2, { style: 'glass', size: 11, r: 12, on: () => openSheet('legal', { doc: 'privacy' }) });
  }

  // ---------- 홈 ----------
  function drawHome() {
    UI.sky(ctx, SW, SH, time, { hillY: 0.5 });
    const top = safeTop + 10;
    // 프로필 칩
    rise(0, () => {
      UI.glass(ctx, 14, top, 214, 54, 27, { shadow: false });
      UI.avatar(ctx, M.av, 41, top + 27, 21, M.frame, time);
      txt(M.name || '-', 70, top + 18, 15, TH.cream, 'left', 800, { maxW: 110 });
      const sc = myScore();
      UI.tierBadge(ctx, Rank.tierIndex(sc), 80, top + 38, 8, time, { flat: true, shine: false });
      txt(`${T('t' === 'x' ? '' : 'score')} ${sc}`, 93, top + 38.5, 11, TH.gold1, 'left', 800);
      hot(14, top, 214, 54, () => { Sound.play('tap'); go('profile'); });
    });
    rise(0, () => coinPill(SW - 106, top + 11));
    // 시즌 패스
    rise(1, () => {
      btn(SW - 152, top + 11, 40, 32, '', { r: 16, style: 'lilac', icon: (cx, cy) => R.star(ctx, cx, cy, 9, '#ffffff', time * 0.3), extra: { passbtn: 1 }, on: () => go('pass') });
      if (Meta.passClaimable()) R.circle(ctx, SW - 116, top + 13, 5, TH.red);
    });

    const dockY = SH - safeBot - DOCK_H - 6;
    const rowY = dockY - 16 - 104;
    const rankY = rowY - 12 - 92;
    const banY = rankY - 12 - 32;
    const logoY = top + 104;

    // 로고와 마스코트
    logo(SW / 2, logoY + Math.sin(time * 1.6) * 3, 0.82);
    const stageY = (logoY + 60 + banY) / 2 + 14;
    if (banY - logoY > 150) {
      const glow = ctx.createRadialGradient(SW / 2, stageY + 30, 10, SW / 2, stageY + 30, 170);
      glow.addColorStop(0, 'rgba(255,200,230,0.28)'); glow.addColorStop(1, 'rgba(255,200,230,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, stageY - 150, SW, 360);
      ctx.save(); ctx.translate(SW / 2, stageY + 48); ctx.scale(1, 0.14);
      const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, 160); sh.addColorStop(0, 'rgba(10,6,30,0.45)'); sh.addColorStop(1, 'rgba(10,6,30,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, 160, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      if (!homeFoe || homeFoe === M.fac) homeFoe = otherFac(M.fac);
      const other = homeFoe;
      ctx.save(); ctx.translate(SW / 2 - 70, stageY + 40 + Math.sin(time * 3) * 2); R.unitSprite(ctx, 'soldier', M.fac, 30, time, { seed: 1, atk: Math.sin(time * 1.3) > 0.92 }); ctx.restore();
      ctx.save(); ctx.translate(SW / 2 + 70, stageY + 40 + Math.sin(time * 3 + 1) * 2); ctx.scale(-1, 1); R.unitSprite(ctx, 'soldier', other, 30, time, { seed: 2, atk: Math.sin(time * 1.3 + 2) > 0.92 }); ctx.restore();
      ctx.save(); ctx.translate(SW / 2 - 128, stageY + 46); R.unitSprite(ctx, 'worker', M.fac, 16, time, { seed: 3 }); ctx.restore();
      ctx.save(); ctx.translate(SW / 2 + 128, stageY + 46); ctx.scale(-1, 1); R.unitSprite(ctx, 'worker', other, 16, time, { seed: 4 }); ctx.restore();
      R.star(ctx, SW / 2, stageY + 8, 12 + Math.sin(time * 4) * 2, '#ffd56b', time);
      if (Math.random() < 0.05 && UI.quality !== 'low') UI.burst(SW / 2 + (Math.random() - 0.5) * 60, stageY, 1, ['#ffe9a0', '#ffffff', '#ffc2d6'], { speed: 30, g: -20, life: 1.6, size: 3 });
    }

    // 시즌 띠
    rise(2, () => {
      const sl = seasonLeft();
      const label = `${T('season', { m: sl.se.m, mn: T.month(sl.se.m) })} · ${sl.text}`;
      const w = UI.measure(ctx, label, 12, 800) + 38;
      UI.glass(ctx, SW / 2 - w / 2, banY, w, 30, 15, { shadow: false, border: 'rgba(255,213,107,0.45)' });
      R.star(ctx, SW / 2 - w / 2 + 17, banY + 15, 6, TH.gold1, time);
      txt(label, SW / 2 + 8, banY + 15, 12, TH.gold0, 'center', 800);
    });

    // 랭크 대전 (큰 금빛 카드)
    rise(3, () => {
      const x = 16, w = SW - 32, h = 92;
      const pr = isPressed(x, rankY, w, h);
      UI.btnFace(ctx, x, rankY, w, h, 24, 'gold', pr, true);
      ctx.save(); if (pr) { ctx.translate(SW / 2, rankY + h / 2); ctx.scale(0.96, 0.96); ctx.translate(-SW / 2, -rankY - h / 2); }
      UI.icon(ctx, 'trophy', x + 40, rankY + h / 2, 15, '#7a4a0c');
      txt(T('mode_rank'), x + 72, rankY + 34, 22, '#3a2004', 'left', 900);
      txt(T('mode_rank_sub'), x + 72, rankY + 60, 12, '#6a4410', 'left', 700);
      const sc = myScore(), ti = Rank.tierIndex(sc), tier = Rank.TIERS[ti];
      UI.tierBadge(ctx, ti, x + w - 56, rankY + 38, 20, time);
      txt(`${I18N.lang === 'ko' ? tier.ko : tier.en} ${sc}`, x + w - 56, rankY + 72, 11, '#4a2c06', 'center', 800);
      ctx.restore();
      reg(x, rankY, w, h, () => { Sound.play('tap'); openSheet('ranksize'); });
    });

    // 자유 / 친구 / 봇
    const cards = [
      ['mode_free', 'mode_free_sub', 'sword', 'sky', () => openSheet('freesize')],
      ['mode_friend', 'mode_friend_sub', 'friend', 'pink', () => { friend = { code: '', input: '', err: Net.can() ? '' : T('friend_need_server'), waiting: false, size: 1, coop: false }; openSheet('friend'); }],
      ['mode_bot', 'mode_bot_sub', 'bot', 'mint', () => openSheet('botpick')],
    ];
    const cw = (SW - 32 - 20) / 3;
    cards.forEach(([t1, t2, ic, sty, on], i) => {
      rise(4 + i, () => {
        const x = 16 + i * (cw + 10);
        const pr = isPressed(x, rowY, cw, 104);
        UI.btnFace(ctx, x, rowY, cw, 104, 22, 'glass', pr, true);
        ctx.save(); if (pr) { ctx.translate(x + cw / 2, rowY + 52); ctx.scale(0.96, 0.96); ctx.translate(-x - cw / 2, -rowY - 52); }
        const S2 = UI.STYLES[sty];
        const gg = ctx.createLinearGradient(0, rowY + 14, 0, rowY + 54); gg.addColorStop(0, S2.a); gg.addColorStop(1, S2.c);
        ctx.beginPath(); ctx.arc(x + cw / 2, rowY + 34, 20, 0, Math.PI * 2); ctx.fillStyle = gg; ctx.fill();
        UI.icon(ctx, ic, x + cw / 2, rowY + 34, 9, S2.fg);
        txt(T(t1), x + cw / 2, rowY + 70, 14, TH.cream, 'center', 800, { maxW: cw - 8 });
        txt(T(t2), x + cw / 2, rowY + 88, 10, TH.mute, 'center', 600, { maxW: cw - 8 });
        ctx.restore();
        reg(x, rowY, cw, 104, () => { Sound.play('tap'); on(); });
      });
    });
    dock();
  }

  // ---------- 순위표 ----------
  const SAMPLE_NAMES = ['별사탕장인', '펭귄대장', '햄찌사령관', '말랑전략가', '뽀짝러', '쿠키방패', '새총명사수', '대포수레왕', '꼬마장군', '구름여행자', '솜사탕', '달빛펭귄', '해바라기씨', '얼음성주인', '도토리부자'];
  function sampleBoard() {
    const list = SAMPLE_NAMES.map((n, i) => { const score = 1880 - i * 47 - (i * i) % 13; const w = 40 - i * 2 + (i % 3), l = 12 + i; return { rank: i + 1, name: n, av: (i * 5) % 12, score, tier: Rank.tierOf(score).id, w, l }; });
    // 서버가 없을 땐 가짜 순위를 보여 주지 않아요(스토어 정책·오해 방지). '준비 중' 안내만.
    return { list: Net.can() ? list : [], me: 0, sample: true, season: Rank.seasonOf() };
  }
  function loadBoard() {
    if (!Net.can()) { lb = sampleBoard(); return; }
    lbLoading = true;
    Net.ensure(() => Net.raw(lbKind === 'team' ? { t: 'top', kind: 'team' } : { t: 'top' }));
    setTimeout(() => { if (lbLoading) { lbLoading = false; if (!lb) lb = sampleBoard(); } }, 6000);
  }
  function drawRank() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('leaderboard'));
    const sl = seasonLeft();
    txt(`${T('season', { m: sl.se.m, mn: T.month(sl.se.m) })} · ${sl.text}`, 20, y, 12, TH.gold1, 'left', 800, { maxW: SW - 190 });
    btn(SW - 164, y - 13, 82, 26, T('season_rw'), { style: 'gold', size: 10, r: 12, on: () => openSheet('seasonrw') });
    btn(SW - 76, y - 13, 60, 26, T('clan'), { style: 'glass', size: 10, r: 12, on: () => { soc.tab = 'clan'; go('social'); } });
    y += 18;
    [['1v1', 'lb_1v1'], ['team', 'lb_team']].forEach(([kk, lab], i) => btn(16 + i * 112, y, 104, 30, T(lab), { style: lbKind === kk ? 'gold' : 'glass', size: 12, r: 15, extra: { lbk: kk }, on: () => { if (lbKind === kk) return; lbKind = kk; lb = null; scrollY.rank = 0; loadBoard(); } }));
    y += 40;
    const dockY = SH - safeBot - DOCK_H - 6;
    const data = lb && (lb.sample || (lb.kind || '1v1') === lbKind) ? lb : null;
    if (!data) { txt(lbLoading ? T('lb_loading') : T('lb_empty'), SW / 2, SH * 0.4, 14, TH.mute, 'center', 700); dock(); return; }
    if (data.sample) { UI.wrap(ctx, T('lb_sample'), SW / 2, y + 4, SW - 60, 11, TH.pink, 15); y += 24; }
    const list = data.list;
    if (!list.length && !data.sample) { txt(T('lb_empty'), SW / 2, SH * 0.4, 14, TH.mute, 'center', 700); }
    // 1~3위 시상대
    const podY = y + 8;
    const pod = [[1, SW / 2 - 118, 48], [0, SW / 2, 62], [2, SW / 2 + 118, 38]];
    for (const [i, cx, ph] of pod) {
      const p = list[i]; if (!p) continue;
      rise(i, () => {
        const baseY = podY + 196, top = baseY - ph, r = i === 0 ? 32 : 27;
        const gcol = ['#ffe08a', '#e6ecff', '#ffc9a0'][i];
        const gg = ctx.createLinearGradient(0, top, 0, baseY); gg.addColorStop(0, gcol); gg.addColorStop(1, 'rgba(255,255,255,0.05)');
        ctx.save(); ctx.globalAlpha *= 0.6; R.rrect(ctx, cx - 52, top, 104, ph, 14); ctx.fillStyle = gg; ctx.fill(); ctx.restore();
        txt(String(i + 1), cx, top + ph / 2 + 1, i === 0 ? 28 : 22, '#ffffff', 'center', 900, { shadow: 'rgba(0,0,0,0.45)' });
        txt(String(p.score), cx, top - 10, 11, TH.gold1, 'center', 800);
        txt(p.name, cx, top - 27, 12, TH.cream, 'center', 800, { maxW: 108 });
        const ay = top - 44 - r;
        UI.avatar(ctx, p.av, cx, ay, r, i === 0 ? 'gold' : 'tier:' + p.tier, time);
        if (i === 0) UI.icon(ctx, 'trophy', cx, ay - r - 12 + Math.sin(time * 3) * 2, 8, TH.gold1);
      });
    }
    y = podY + 206;
    // 나머지 목록 (위아래로 밀 수 있어요)
    const tsc = myTScore();
    const myRow = !data.sample && M.rank ? (lbKind === 'team' ? { rank: data.me, name: M.name, av: M.av, score: tsc, tier: Rank.tierOf(tsc).id, w: M.rank.tw | 0, l: M.rank.tl | 0 }
      : { rank: data.me, name: M.name, av: M.av, score: M.rank.score, tier: Rank.tierOf(M.rank.score).id, w: M.rank.w, l: M.rank.l }) : null;
    const listBottom = dockY - (myRow ? 74 : 10);
    clipArea = { y, h: listBottom - y };
    const rows = list.slice(3);
    const rowH = 54;
    const maxScroll = Math.max(0, rows.length * (rowH + 6) - clipArea.h);
    scrollY.rank = Math.max(0, Math.min(maxScroll, scrollY.rank || 0));
    ctx.save(); ctx.beginPath(); ctx.rect(0, clipArea.y, SW, clipArea.h); ctx.clip();
    yOff = scrollY.rank; ctx.translate(0, -yOff);
    rows.forEach((p, i) => { const ry = y + i * (rowH + 6); if (ry - yOff > listBottom || ry + rowH - yOff < y) return; rankRow(p, ry, rowH, false); });
    ctx.restore(); yOff = 0; clipArea = null;
    scrollMax.rank = maxScroll; scrollArea.rank = { y, h: listBottom - y };
    if (myRow) rankRow(myRow, dockY - 66, 58, true);
    dock();
  }
  const scrollMax = {}, scrollArea = {};
  function rankRow(p, y, h, mine) {
    UI.glass(ctx, 16, y, SW - 32, h, 18, { shadow: false, border: mine ? TH.gold1 : TH.line2, lw: mine ? 1.6 : 1, solid: mine ? 'rgba(80,60,20,0.5)' : undefined });
    txt(p.rank ? String(p.rank) : T('lb_out'), 44, y + h / 2, p.rank ? 16 : 10, mine ? TH.gold0 : TH.mute, 'center', 900);
    UI.avatar(ctx, p.av, 88, y + h / 2, 18, '', time);
    txt(p.name, 116, y + h / 2 - 8, 14, TH.cream, 'left', 800, { maxW: 140 });
    const tot = (p.w || 0) + (p.l || 0);
    txt(`${p.w || 0}${T('wins')} ${p.l || 0}${T('losses')} · ${tot ? Math.round(p.w / tot * 100) : 0}%`, 116, y + h / 2 + 10, 11, TH.dim, 'left', 700);
    const ti = Rank.TIERS.findIndex((x) => x.id === p.tier);
    UI.tierBadge(ctx, Math.max(0, ti), SW - 92, y + h / 2, 12, time, { shine: false, flat: true });
    txt(String(p.score), SW - 70, y + h / 2 + 1, 15, TH.gold0, 'left', 900);
  }

  // ---------- 오늘의 미션 ----------
  function drawMissions() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('missions'));
    const d = Meta.daily();
    const ms = Meta.msToNextDay();
    txt(T('mission_reset', { h: Math.floor(ms / 3600000), m: Math.floor(ms % 3600000 / 60000) }), 20, y, 12, TH.gold1, 'left', 800, { maxW: SW - 184 });
    btn(SW - 152, y - 14, 136, 28, T('pass') + ' · ' + T('pass_lv', { n: Meta.passState().lv }), { style: 'lilac', size: 11, r: 14, extra: { passbtn: 1 }, on: () => go('pass') });
    if (Meta.passClaimable()) R.circle(ctx, SW - 20, y - 12, 5, TH.red);
    y += 20;
    d.list.forEach((m, i) => {
      rise(i, () => {
        const yy = y + i * 92, h = 82;
        const done = m.have >= m.goal;
        UI.glass(ctx, 16, yy, SW - 32, h, 20, { border: done && !m.got ? TH.gold1 : TH.line2, lw: done && !m.got ? 1.8 : 1 });
        const ic = { play: 'sword', win: 'trophy', kill: 'sword', mine: 'shop', build: 'home', tank: 'bot', online: 'friend' }[m.id] || 'mission';
        const gg = ctx.createLinearGradient(0, yy + 18, 0, yy + 62); gg.addColorStop(0, '#efe8ff'); gg.addColorStop(1, '#7a62e0');
        ctx.beginPath(); ctx.arc(50, yy + h / 2, 22, 0, Math.PI * 2); ctx.fillStyle = gg; ctx.fill();
        UI.icon(ctx, ic, 50, yy + h / 2, 9, '#22144a');
        txt(T(m.key, { n: m.goal }), 84, yy + 24, 14, TH.cream, 'left', 800, { maxW: 180 });
        UI.bar(ctx, 84, yy + 44, 170, 10, m.have / m.goal, TH.lilac, '#7a62e0');
        txt(`${Math.floor(m.have)} / ${m.goal}`, 84, yy + 66, 11, TH.dim, 'left', 700);
        if (m.got) btn(SW - 104, yy + 22, 76, 38, T('claimed'), { enabled: false, style: 'glass', size: 12 });
        else btn(SW - 104, yy + 22, 76, 38, '', { style: done ? 'gold' : 'glass', enabled: done, why: T('m_' + m.id, { n: m.goal }), icon: (cx, cy) => coinTag(cx, cy, `+${m.reward}`, 13, done ? '#4a2c06' : TH.cream, 7), on: () => { const c = Meta.claim(m); if (c) { Sound.play('coin'); UI.burst(SW - 66, yy + 41, 16, ['#ffd56b', '#fff3c0']); say(T('coins_got', { n: c }), TH.gold1); } } });
      });
    });
    y += d.list.length * 92 + 16;
    // 시즌 보상 안내
    rise(4, () => {
      UI.glass(ctx, 16, y, SW - 32, 160, 20, {});
      txt(T('season_rewards'), 32, y + 22, 15, TH.gold0, 'left', 900);
      UI.wrap(ctx, T('season_rewards_d'), 32, y + 44, SW - 70, 11, TH.mute, 15, 'left');
      Rank.TIERS.forEach((tr, i) => {
        const cx = 40 + i * ((SW - 80) / 6), cy = y + 96;
        UI.tierBadge(ctx, i, cx, cy, 13, time, { shine: false });
        txt(I18N.lang === 'ko' ? tr.ko : tr.en, cx, cy + 24, 10, TH.cream, 'center', 700);
        txt(`+${[50, 100, 150, 250, 400, 600, 1000][i]}`, cx, cy + 40, 10, TH.gold1, 'center', 800);
      });
    });
    dock();
  }

  // ---------- 프로필 ----------
  function fmtDate(at) { const d = new Date(at); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; }
  function fmtWhen(at) { const d = new Date(at); return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function histModeLabel(h) {
    const m = h.kind === 'rank' ? T('mode_rank') : h.kind === 'friend' ? T('mode_friend') : h.kind === 'free' ? T('mode_free') : h.kind === 'rank-bot' ? T('mode_rankbot') : h.kind === 'tut' ? T('tutorial') : T('mode_bot');
    return `${m} · ${h.size}${T('vs_n')}${h.size}`;
  }
  function winPill(x, y, win) {
    R.rrect(ctx, x, y, 36, 22, 11); ctx.fillStyle = win ? 'rgba(120,224,178,0.25)' : 'rgba(255,123,138,0.22)'; ctx.fill();
    txt(win ? T('res_win') : T('res_lose'), x + 18, y + 11.5, 10, win ? TH.mint : TH.red, 'center', 900, { maxW: 34 });
  }
  function histMini(h, yy) {
    winPill(30, yy + 8, h.win);
    ctx.save(); ctx.translate(82, yy + 22); R.critter(ctx, h.fac, 8, false); ctx.restore();
    txt(histModeLabel(h), 98, yy + 14, 12, TH.cream, 'left', 800, { maxW: 150 });
    const foes = h.them.map((o) => o.n).join(', ');
    txt(`${'vs'} ${foes}`, 98, yy + 30, 10, TH.dim, 'left', 700, { maxW: 150 });
    if (h.d !== null && h.d !== undefined) txt(`${h.d > 0 ? '+' : ''}${h.d}`, SW - 84, yy + 20, 13, h.d > 0 ? TH.mint : TH.red, 'right', 900);
    if (Meta.hasReplay(h.rep)) btn(SW - 74, yy + 6, 42, 30, '', { style: 'dark', r: 12, icon: ico('play', 7, TH.gold1), on: () => startReplay(h.rep) });
  }
  function drawProfile() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    const y0 = header(T('profile'));
    const dockY = SH - safeBot - DOCK_H - 6;
    clipArea = { y: y0, h: dockY - y0 - 6 };
    ctx.save(); ctx.beginPath(); ctx.rect(0, clipArea.y, SW, clipArea.h); ctx.clip();
    yOff = scrollY.profile || 0; ctx.translate(0, -yOff);
    let y = y0;
    const rk = M.rank;
    // 큰 카드
    rise(0, () => {
      UI.glass(ctx, 16, y, SW - 32, 150, 24, { border: 'rgba(255,213,107,0.45)' });
      UI.avatar(ctx, M.av, 72, y + 62, 42, M.frame, time);
      btn(46, y + 108, 52, 26, T('change'), { size: 11, r: 13, on: () => openSheet('avatar') });
      txt(T('tt_' + Meta.deco('title')), 128, y + 15, 10, TH.gold1, 'left', 800, { maxW: SW - 240 });
      txt(M.name, 128, y + 36, 20, TH.cream, 'left', 900, { maxW: 150 });
      btn(128 + Math.min(150, UI.measure(ctx, M.name, 20, 900)) + 6, y + 20, 30, 26, '', { r: 14, icon: ico('edit', 7, TH.gold1), on: () => openSheet('name') });
      txt(ellip(facName(M.fac), 11, 700, 100), 128, y + 60, 12, TH.mute, 'left', 700, { maxW: 100 });
      // 대표 업적 배지 (누르면 바꿀 수 있어요)
      {
        const bx = 128 + Math.min(100, UI.measure(ctx, ellip(facName(M.fac), 11, 700, 100), 12, 700)) + 10;
        const lab = M.badge ? T('a_' + M.badge) : T('badge_pick_s');
        const bw = Math.min(SW - 110 - bx, UI.measure(ctx, lab, 10, 800) + 32);
        R.rrect(ctx, bx, y + 50, bw, 20, 10); ctx.fillStyle = M.badge ? 'rgba(255,213,107,0.22)' : 'rgba(255,255,255,0.08)'; ctx.fill();
        UI.icon(ctx, 'trophy', bx + 14, y + 60, 5, M.badge ? TH.gold1 : TH.dim);
        txt(ellip(lab, 9.5, 800, bw - 30), bx + 23, y + 60, 10, M.badge ? TH.gold0 : TH.dim, 'left', 800, { maxW: bw - 30 });
        hot(bx, y + 46, bw, 28, () => { Sound.play('tap'); openSheet('badge'); });
      }
      const sc = myScore(), ti = Rank.tierIndex(sc), tier = Rank.TIERS[ti];
      UI.tierBadge(ctx, ti, SW - 66, y + 50, 26, time);
      txt(I18N.lang === 'ko' ? tier.ko : tier.en, SW - 66, y + 92, 13, tier.col, 'center', 900);
      txt(`${T('score')} ${sc}`, 128, y + 86, 14, TH.gold0, 'left', 900);
      UI.bar(ctx, 128, y + 104, SW - 128 - 100, 9, Rank.tierProgress(sc), tier.col, tier.deep);
      const nxt = Rank.TIERS[ti + 1];
      txt(nxt ? T('next_tier', { n: nxt.min - sc }) : T('top_tier'), 128, y + 126, 11, TH.dim, 'left', 700);
    });
    y += 164;
    // 이번 시즌 전적
    rise(1, () => {
      UI.glass(ctx, 16, y, SW - 32, 112, 20, {});
      txt(T('season_record'), 32, y + 20, 13, TH.gold0, 'left', 900);
      if (!rk) { UI.wrap(ctx, T('offline_profile'), SW / 2, y + 62, SW - 80, 12, TH.mute, 16); return; }
      const tot = rk.w + rk.l, wr = tot ? rk.w / tot : 0;
      // 승률 고리
      const cx = 70, cy = y + 66;
      ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.stroke();
      const k = Math.min(1, since() / 0.8) * wr;
      if (k > 0) { const gg = ctx.createLinearGradient(cx - 30, cy, cx + 30, cy); gg.addColorStop(0, TH.mint); gg.addColorStop(1, TH.sky); ctx.beginPath(); ctx.arc(cx, cy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.strokeStyle = gg; ctx.stroke(); }
      ctx.lineCap = 'butt';
      txt(`${Math.round(wr * 100)}%`, cx, cy - 2, 15, TH.cream, 'center', 900);
      txt(T('winrate'), cx, cy + 14, 9, TH.dim, 'center', 700);
      const cells = [[T('record'), `${rk.w}${T('wins')} ${rk.l}${T('losses')}`], [T('best'), String(rk.best)], [T('streak'), String(Math.max(0, rk.streak || 0))], [T('best_streak'), String(rk.bestStreak || 0)]];
      cells.forEach(([a, b], i) => { const x = 130 + (i % 2) * 120, yy = y + 46 + Math.floor(i / 2) * 36; txt(b, x, yy, 16, TH.cream, 'left', 900); txt(a, x, yy + 16, 10, TH.dim, 'left', 700); });
      if (rk.last) txt(`${T('last_season')}: ${(Rank.TIERS.find((x) => x.id === rk.last.tier) || {})[I18N.lang === 'ko' ? 'ko' : 'en'] || '-'}`, SW - 32, y + 20, 11, TH.lilac, 'right', 800);
    });
    y += 126;
    // 팀 랭크 (2대2·3대3)
    rise(2, () => {
      UI.glass(ctx, 16, y, SW - 32, 72, 20, {});
      txt(T('team_rank'), 32, y + 20, 13, TH.gold0, 'left', 900);
      if (!rk) { txt(T('offline_profile'), SW / 2, y + 48, 11, TH.mute, 'center', 700, { maxW: SW - 80 }); return; }
      const ts = myTScore(), ti = Rank.tierIndex(ts);
      UI.tierBadge(ctx, ti, 46, y + 48, 12, time, { flat: true, shine: false });
      txt(`${I18N.lang === 'ko' ? Rank.TIERS[ti].ko : Rank.TIERS[ti].en} ${ts}`, 66, y + 48.5, 15, TH.cream, 'left', 900);
      txt(`${rk.tw | 0}${T('wins')} ${rk.tl | 0}${T('losses')} · ${T('best')} ${rk.tbest || ts}`, SW - 32, y + 48.5, 12, TH.mute, 'right', 800);
      if (rk.trank) txt(T('rank_n', { n: rk.trank }), SW - 32, y + 20, 11, TH.gold1, 'right', 800);
    });
    y += 86;
    // 봇과 자유 대전 기록
    rise(2, () => {
      UI.glass(ctx, 16, y, SW - 32, 84, 20, {});
      txt(T('bot_record'), 32, y + 20, 13, TH.gold0, 'left', 900);
      [T('bot_easy'), T('bot_normal'), T('bot_hard')].forEach((n, i) => { const x = 32 + i * 92; txt(`${M.bot[i][0]}${T('wins')} ${M.bot[i][1]}${T('losses')}`, x, y + 48, 14, TH.cream, 'left', 800); txt(n, x, y + 66, 10, TH.dim, 'left', 700); });
      txt(T('free_record'), SW - 32, y + 20, 11, TH.mute, 'right', 800);
      txt(`${M.free[0]}${T('wins')} ${M.free[1]}${T('losses')}`, SW - 32, y + 48, 14, TH.cream, 'right', 800);
    });
    y += 98;
    // 최고 도달 랭크: 역대 최고와 시즌별 최고
    rise(3, () => {
      const seasons = Object.keys(M.seasons || {}).sort().reverse().slice(0, 6);
      const h = 92 + (seasons.length ? 50 : 0);
      UI.glass(ctx, 16, y, SW - 32, h, 20, {});
      txt(T('peak_title'), 32, y + 20, 13, TH.gold0, 'left', 900);
      const pk = M.peak || (rk ? { score: rk.best, tier: Rank.tierOf(rk.best).id, season: rk.season } : null);
      if (!pk) { txt(T('peak_none'), SW / 2, y + 58, 12, TH.dim, 'center', 700); }
      else {
        const pi = Math.max(0, Rank.TIERS.findIndex((x) => x.id === pk.tier)), pt = Rank.TIERS[pi];
        UI.tierBadge(ctx, pi, 54, y + 58, 20, time);
        txt(I18N.lang === 'ko' ? pt.ko : pt.en, 86, y + 50, 16, pt.col, 'left', 900);
        txt(`${T('score')} ${pk.score}`, 86, y + 70, 12, TH.cream, 'left', 800);
        const cur = Rank.TIERS[Rank.tierIndex(myScore())];
        txt(T('peak_now', { t: I18N.lang === 'ko' ? cur.ko : cur.en }), SW - 32, y + 50, 11, TH.mute, 'right', 700);
        if (pk.season || pk.at) txt(pk.at ? fmtDate(pk.at) : pk.season, SW - 32, y + 70, 11, TH.dim, 'right', 700);
      }
      if (seasons.length) {
        const cw = (SW - 64) / Math.max(3, seasons.length);
        seasons.forEach((k, i) => {
          const v = M.seasons[k], ti2 = Math.max(0, Rank.TIERS.findIndex((x) => x.id === v.tier)), tt = Rank.TIERS[ti2];
          const x = 32 + i * cw;
          R.rrect(ctx, x, y + 88, cw - 6, 44, 12); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
          txt(k.slice(2).replace('-', '.'), x + (cw - 6) / 2, y + 100, 9, TH.dim, 'center', 700);
          txt(I18N.lang === 'ko' ? tt.ko : tt.en, x + (cw - 6) / 2, y + 115, 11, tt.col, 'center', 900, { maxW: cw - 10 });
          txt(String(v.best), x + (cw - 6) / 2, y + 127, 9, TH.mute, 'center', 700);
        });
      }
      y += h + 14;
    });
    // 진영별·모드별 승률
    rise(4, () => {
      UI.glass(ctx, 16, y, SW - 32, 232, 20, {});
      txt(T('stat_fac'), 32, y + 20, 13, TH.gold0, 'left', 900);
      const wr = (a) => { const t = a[0] + a[1]; return t ? a[0] / t : 0; };
      S.FAC_IDS.forEach((f, i) => {
        const a = M.fstat[f] || [0, 0], yy = y + 44 + i * 28;
        ctx.save(); ctx.translate(40, yy + 4); R.critter(ctx, f, 8, false); ctx.restore();
        txt(ellip(facName(f), 10, 800, 100), 56, yy, 11, TH.cream, 'left', 800, { maxW: 100 });
        UI.bar(ctx, 162, yy - 4, SW - 162 - 120, 8, wr(a), f === 'ham' ? '#ffb36b' : f === 'pen' ? '#8fd0ff' : '#86d46b', 'rgba(0,0,0,0.25)');
        txt(`${a[0]}${T('wins')} ${a[1]}${T('losses')} · ${Math.round(wr(a) * 100)}%`, SW - 32, yy, 11, TH.mute, 'right', 700);
      });
      txt(T('stat_mode'), 32, y + 136, 13, TH.gold0, 'left', 900);
      const ms = M.mstat;
      const modes = [['mode_bot', [ms.bot[0] + ms.rankbot[0], ms.bot[1] + ms.rankbot[1]]], ['mode_rank', ms.rank], ['mode_free', [ms.free[0] + ms.friend[0], ms.free[1] + ms.friend[1]]], ['team_games', ms.team]];
      modes.forEach(([k, a], i) => {
        const x = 32 + (i % 2) * ((SW - 64) / 2), yy = y + 162 + Math.floor(i / 2) * 34;
        txt(T(k), x, yy, 11, TH.mute, 'left', 700);
        txt(`${a[0]}${T('wins')} ${a[1]}${T('losses')}  ${Math.round(wr(a) * 100)}%`, x, yy + 16, 13, TH.cream, 'left', 800);
      });
      y += 246;
    });
    // 전적 / 업적 / 상점 바로가기
    const got = Object.keys(M.achv).filter((k) => Meta.ACHV.some((a) => a.id === k)).length;
    const bw3 = (SW - 32 - 16) / 3;
    btn(16, y, bw3, 52, T('history'), { style: 'sky', size: 14, r: 18, on: () => { histFilter = 'all'; go('history'); } });
    btn(16 + bw3 + 8, y, bw3, 52, `${T('achievements')}`, { sub: `${got}/${Meta.ACHV.length}`, style: 'lilac', size: 13, r: 18, on: () => go('achv') });
    btn(16 + (bw3 + 8) * 2, y, bw3, 52, T('shop'), { style: 'pink', size: 14, r: 18, on: () => go('shop') });
    y += 66;
    // 최근 경기 (전체는 전적에서)
    const recent = M.history.slice(0, 5);
    UI.glass(ctx, 16, y, SW - 32, 44 + Math.max(1, recent.length) * 44, 20, {});
    txt(T('recent_games'), 32, y + 20, 13, TH.gold0, 'left', 900);
    if (M.history.length) { txt(T('see_all'), SW - 32, y + 20, 11, TH.sky, 'right', 800); hot(SW - 110, y + 4, 94, 32, () => { Sound.play('tap'); histFilter = 'all'; go('history'); }); }
    if (!recent.length) txt(T('no_recent'), SW / 2, y + 60, 12, TH.dim, 'center', 700);
    recent.forEach((h, i) => histMini(h, y + 40 + i * 44));
    y += 56 + Math.max(1, recent.length) * 44;
    ctx.restore();
    scrollMax.profile = Math.max(0, y + yOff - (dockY - 6)); scrollArea.profile = clipArea;
    yOff = 0; clipArea = null;
    dock();
  }

  // ---------- 전적 ----------
  let histFilter = 'all';
  function histRows() {
    const all = M.history;
    let list = histFilter === 'all' ? all : histFilter === 'rank' ? all.filter((h) => h.kind === 'rank') : histFilter === 'online' ? all.filter((h) => h.kind === 'free' || h.kind === 'friend') : histFilter === 'team' ? all.filter((h) => h.size > 1) : all.filter((h) => h.kind === 'bot' || h.kind === 'rank-bot' || h.kind === 'tut');
    // 랭크 전적은 서버(Firestore)에 저장돼요. 이 기기에 없는 판(다른 기기에서 한 판)도 보여 줘요
    if (histFilter === 'rank' || histFilter === 'all') {
      const srv = (M.rank && M.rank.recent) || [];
      const extra = srv.filter((r) => r.at && !all.some((h) => h.kind === 'rank' && Math.abs(h.at - r.at) < 180000)).map((r) => ({
        id: 'srv' + r.at, at: r.at, kind: 'rank', size: 1, fac: r.fac || '', us: [], them: [{ n: r.opp, f: r.ofac || '', av: r.oav | 0 }], win: r.r === 'w', dur: r.dur | 0, d: r.d, after: r.after, rep: '', srv: true }));
      list = list.concat(extra).sort((a, b) => b.at - a.at);
    }
    return list;
  }
  function drawHistory() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y0 = header(T('history'), 'profile');
    const tabs = [['all', 'h_all'], ['rank', 'mode_rank'], ['online', 'h_online'], ['bot', 'h_bots'], ['team', 'team_games']];
    const tw = (SW - 32 - 4 * 6) / 5;
    tabs.forEach(([k, lab], i) => btn(16 + i * (tw + 6), y0, tw, 32, T(lab), { style: histFilter === k ? 'gold' : 'glass', size: 11, r: 16, on: () => { histFilter = k; scrollY.history = 0; } }));
    y0 += 44;
    const bottom = SH - safeBot - 10;
    clipArea = { y: y0, h: bottom - y0 };
    ctx.save(); ctx.beginPath(); ctx.rect(0, clipArea.y, SW, clipArea.h); ctx.clip();
    yOff = scrollY.history || 0; ctx.translate(0, -yOff);
    const rows = histRows();
    const RH = 96;
    if (!rows.length) txt(T('no_recent'), SW / 2, y0 + 60, 13, TH.dim, 'center', 700);
    rows.forEach((h, i) => {
      const yy = y0 + i * (RH + 8);
      if (yy - yOff > bottom || yy + RH - yOff < y0) return;
      UI.glass(ctx, 16, yy, SW - 32, RH, 18, { shadow: false, border: h.win ? 'rgba(120,224,178,0.35)' : 'rgba(255,123,138,0.3)' });
      winPill(28, yy + 10, h.win);
      txt(histModeLabel(h) + (h.srv ? ' · ' + T('h_server') : ''), 72, yy + 21, 12, TH.cream, 'left', 800, { maxW: 170 });
      txt(fmtWhen(h.at), SW - 30, yy + 21, 10, TH.dim, 'right', 700);
      // 내 진영 + 같은 편 / 상대
      if (h.fac) { ctx.save(); ctx.translate(40, yy + 56); R.critter(ctx, h.fac, 9, false); ctx.restore(); }
      const nm = (o) => o.n + (o.b ? '' : '');
      const usTxt = h.us.length ? T('h_us') + ' ' + h.us.map(nm).join(', ') : T('h_solo');
      txt(usTxt, 62, yy + 46, 10, '#8fd0ff', 'left', 700, { maxW: SW - 150 });
      txt('vs' + ' ' + h.them.map(nm).join(', '), 62, yy + 62, 10, '#ff9cc6', 'left', 700, { maxW: SW - 150 });
      // 상대 진영 점
      h.them.slice(0, 3).forEach((o, k) => { if (o.f) { ctx.save(); ctx.translate(SW - 96 + k * 18, yy + 58); R.critter(ctx, o.f, 6, false); ctx.restore(); } });
      txt(`${T('h_dur')} ${fmtDur(h.dur || 0)}` + (h.map !== undefined && !h.srv ? ` · ${mapName(h.map)}` : ''), 28, yy + 84, 10, TH.mute, 'left', 700);
      if (h.d !== null && h.d !== undefined) txt(`${h.d > 0 ? '+' : ''}${h.d}${h.after ? ` → ${h.after}` : ''}`, SW / 2 + 30, yy + 84, 11, h.d > 0 ? TH.mint : TH.red, 'center', 900);
      if (Meta.hasReplay(h.rep)) btn(SW - 104, yy + 70, 76, 24, T('rep_watch'), { style: 'gold', size: 10, r: 12, on: () => startReplay(h.rep) });
      else if (!h.srv) txt(T('rep_none'), SW - 30, yy + 84, 9, TH.dim, 'right', 700);
    });
    const yEnd = y0 + rows.length * (RH + 8);
    ctx.restore();
    scrollMax.history = Math.max(0, yEnd - bottom); scrollArea.history = clipArea;
    yOff = 0; clipArea = null;
  }

  // ---------- 업적 ----------
  function drawAchv() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    const y0 = header(T('achievements'), 'profile');
    const bottom = SH - safeBot - 10;
    clipArea = { y: y0, h: bottom - y0 };
    ctx.save(); ctx.beginPath(); ctx.rect(0, clipArea.y, SW, clipArea.h); ctx.clip();
    yOff = scrollY.achv || 0; ctx.translate(0, -yOff);
    let y = y0;
    // 분류마다 제목, 그 밑에 진행도·달성 날짜·대표로 걸기
    let yy = y;
    for (const cat of Meta.ACHV_CATS) {
      const list = Meta.ACHV.filter((a) => a.cat === cat);
      const done = list.filter((a) => M.achv[a.id]).length;
      if (yy - yOff < bottom && yy + 30 - yOff > y0) { txt(T('ac_' + cat), 22, yy + 14, 14, TH.gold0, 'left', 900); txt(`${done}/${list.length}`, SW - 22, yy + 14, 11, TH.mute, 'right', 800); }
      yy += 30;
      for (const a of list) {
        const got = !!M.achv[a.id], pr = Meta.achvProgress(a), isBadge = M.badge === a.id;
        if (!(yy - yOff > bottom || yy + 74 - yOff < y0)) {
          UI.glass(ctx, 16, yy, SW - 32, 70, 18, { shadow: false, border: isBadge ? TH.gold1 : got ? 'rgba(255,213,107,0.6)' : TH.line2, lw: isBadge ? 2 : 1 });
          ctx.save(); ctx.globalAlpha *= got ? 1 : 0.45;
          const gg = ctx.createLinearGradient(0, yy + 14, 0, yy + 52); gg.addColorStop(0, got ? '#fff3c0' : '#d0c8e8'); gg.addColorStop(1, got ? '#e39a2d' : '#6a6090');
          ctx.beginPath(); ctx.arc(46, yy + 33, 19, 0, Math.PI * 2); ctx.fillStyle = gg; ctx.fill();
          UI.icon(ctx, 'trophy', 46, yy + 33, 9, got ? '#5a3406' : '#2a2448');
          ctx.restore();
          txt(T('a_' + a.id), 76, yy + 18, 13, got ? TH.cream : TH.mute, 'left', 800, { maxW: 180 });
          txt(T('a_' + a.id + '_d'), 76, yy + 35, 10, TH.dim, 'left', 600, { maxW: 180 });
          if (got) txt(T('a_got', { d: fmtDate(M.achv[a.id]) }), 76, yy + 54, 10, TH.mint, 'left', 800);
          else { UI.bar(ctx, 76, yy + 50, 120, 7, pr.k, TH.gold1, 'rgba(0,0,0,0.3)'); txt(`${Math.floor(pr.have)}/${pr.goal}`, 204, yy + 54, 9, TH.mute, 'left', 700); }
          UI.coin(ctx, SW - 74, yy + 20, 7); txt(String(a.reward), SW - 62, yy + 20.5, 12, got ? TH.gold1 : TH.dim, 'left', 800);
          if (got) btn(SW - 98, yy + 36, 70, 26, isBadge ? T('badge_on') : T('badge_set'), { style: isBadge ? 'gold' : 'glass', size: 10, r: 13, on: () => { Meta.setBadge(isBadge ? '' : a.id); } });
        }
        yy += 78;
      }
      yy += 6;
    }
    y = yy;

    ctx.restore();
    scrollMax.achv = Math.max(0, y - bottom); scrollArea.achv = clipArea;
    yOff = 0; clipArea = null;
  }

  // ---------- 상점 ----------
  // 탭: 추천 · 스킨 · 꾸미기 · 이모티콘 · 재화. 파는 것은 모두 겉모습뿐이에요 (능력치는 누구나 같아요)
  let shopTab = 'rec', decoSub = 'av', buyAsk = null; // buyAsk: 보석 상품은 두 번 눌러야 사요 {key, t}
  const SHOP_TABS = [['rec', 'st_rec'], ['skin', 'st_skin'], ['deco', 'st_deco'], ['emo', 'st_emo'], ['cur', 'st_cur']];
  const DECO_SUBS = ['av', 'frame', 'title', 'win', 'trail', 'flag'];
  function gemTag(cx, cy, n, size, col, gr) {
    const tw = UI.measure(ctx, n, size, 900), gw = gr * 2 + 4 + tw, lx = cx - gw / 2;
    UI.gem(ctx, lx + gr, cy, gr); txt(n, lx + gr * 2 + 4, cy, size, col, 'left', 900);
  }
  function gemPill(x, y) {
    UI.glass(ctx, x, y, 78, 32, 16, { shadow: false });
    gemTag(x + 39, y + 16, String(M.gems | 0), 14, '#e6dcff', 8);
    hot(x, y, 78, 32, () => { Sound.play('tap'); if (screen !== 'shop') go('shop'); shopTab = 'cur'; scrollY.shop = 0; });
  }
  const sayNo = (gem) => { Sound.play('deny'); say(T(gem ? 'not_enough_gem' : 'not_enough'), '#ffb0b0'); };
  // 값 단추: 코인·보석 값을 보여 줘요. 보석 상품은 한 번 더 눌러야 사요
  function priceBtn(x, y, w, h, price, gem, key, doBuy, o) {
    o = o || {};
    const can = Meta.canPay(price, gem), size = o.size || 11, oy = yOff;
    const finish = () => { if (doBuy()) { Sound.play('coin'); UI.burst(x + w / 2, y - 18 - oy, 18, gem ? ['#d9c9ff', '#ffffff', '#b98cff'] : ['#ffd56b', '#ffffff', '#ff9cc6']); say(T('bought'), TH.mint); } else sayNo(gem); };
    if (buyAsk && buyAsk.key === key && time - buyAsk.t < 3) { btn(x, y, w, h, T('buy_sure'), { style: 'pink', size: Math.min(size, 10), r: o.r || 10, extra: Object.assign({ buy: key }, o.extra), on: () => { buyAsk = null; finish(); } }); return; }
    btn(x, y, w, h, '', { style: can ? (gem ? 'lilac' : 'gold') : 'glass', r: o.r || 10, extra: Object.assign({ buy: key }, o.extra), icon: (cx, cy) => (gem ? gemTag : coinTag)(cx, cy, String(price), size, can ? (gem ? '#22144a' : '#4a2c06') : TH.cream, o.cr || 5), on: () => {
      if (!can) return sayNo(gem);
      if (gem) { buyAsk = { key, t: time }; return; }
      finish();
    } });
  }
  // 이미 가진 것: 쓰기 / 쓰는 중 (유닛 스킨은 다시 누르면 벗어요)
  function ownBtn(x, y, w, h, cat, id, o) {
    o = o || {};
    const eq = Meta.wearing(cat, id), tog = cat === 'uskin';
    btn(x, y, w, h, eq ? (tog ? T('wear_off') : T('equipped')) : T('equip'), { style: eq ? 'glass' : 'mint', size: o.size || 10, r: o.r || 10, enabled: tog || !eq, extra: Object.assign({ wear: cat + ':' + id }, o.extra), on: () => { Meta.wear(cat, id); if (cat === 'av') Net.refreshMe(); Sound.play('select'); } });
  }
  function itemName(cat, id) {
    if (cat === 'av') return T('ds_av');
    if (cat === 'frame') return T(String(id).startsWith('tier:') ? 'fr_tier' : 'fr_' + id);
    if (cat === 'skin') return T('skin_' + String(id).split(':')[1]);
    if (cat === 'uskin') { const [k, pal] = String(id).split(':'); return T('us_' + pal) + ' ' + T('us_' + M.fac + '_' + k); }
    if (cat === 'emopack') return T('emo_pack_' + id);
    return T({ title: 'tt_', win: 'wf_', trail: 'tr_', flag: 'fl_' }[cat] + id);
  }
  const PAPER = ['#ffd56b', '#ff8fb8', '#78e0b2', '#8fd0ff', '#b9a6ff', '#ffffff'];
  // 상품 미리보기 (s 는 대략 반지름)
  function drawItem(cat, id, cx, cy, s) {
    ctx.save();
    if (cat === 'av') UI.avatar(ctx, id, cx, cy, s, '', time);
    else if (cat === 'frame') UI.avatar(ctx, M.av, cx, cy, s, id, time);
    else if (cat === 'skin') { const [f, sid] = String(id).split(':'); ctx.translate(cx, cy - s * 0.05); R.unitSprite(ctx, 'soldier', f, s * 0.66, time, { seed: 3, skin: sid }); }
    else if (cat === 'uskin') { const [k, pal] = String(id).split(':'); ctx.translate(cx, cy - s * 0.05); R.unitSprite(ctx, k, M.fac, s * 0.66, time, { seed: 2, skin: 'u' + pal }); }
    else if (cat === 'emopack') { UI.sticker(ctx, Meta.EMO_PACKS[id] + 4, cx - s * 0.36, cy + s * 0.12, s * 0.5, time); UI.sticker(ctx, Meta.EMO_PACKS[id] + 1, cx + s * 0.42, cy - s * 0.2, s * 0.42, time); }
    else if (cat === 'title') {
      const w = s * 3.1, two = UI.measure(ctx, T('tt_' + id), 10, 900) > w - 18, h = Math.max(two ? 30 : 20, s * (two ? 1.1 : 0.8));
      const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, '#fff0b8'); g.addColorStop(1, '#e39a2d');
      R.rrect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fillStyle = g; ctx.fill();
      R.star(ctx, cx - w / 2 + 2, cy, h * 0.42, '#ffffff', time * 0.6); R.star(ctx, cx + w / 2 - 2, cy, h * 0.42, '#ffffff', -time * 0.6);
      txt2(T('tt_' + id), cx, cy, 10, '#4a2c06', 900, w - 18);
    }
    else if (cat === 'win') {
      ctx.beginPath(); ctx.rect(cx - s * 1.7, cy - s * 1.25, s * 3.4, s * 2.5); ctx.clip();
      UI.icon(ctx, 'trophy', cx, cy + s * 0.2, s * 0.42, TH.gold1);
      if (id === 'firework') {
        for (let b = 0; b < 2; b++) { const ph = (time * 0.6 + b * 0.5) % 1, bx = cx + (b ? s * 0.8 : -s * 0.8), by = cy - s * 0.55 + b * s * 0.2; ctx.globalAlpha = 1 - ph; for (let k = 0; k < 8; k++) { const a = k * 0.785; R.circle(ctx, bx + Math.cos(a) * ph * s * 0.8, by + Math.sin(a) * ph * s * 0.8, 2.2, PAPER[b * 2 + (k & 1)]); } }
      } else {
        for (let k = 0; k < 9; k++) {
          const ph = (time * 0.45 + k * 0.137) % 1, x = cx + (((k * 0.37) % 1) - 0.5) * s * 3 + Math.sin(time * 2 + k) * 3, y = cy - s * 1.25 + ph * s * 2.5;
          ctx.globalAlpha = 1 - ph * 0.5;
          if (id === 'star') R.star(ctx, x, y, 4, k % 3 ? '#ffd56b' : '#ffffff', time + k);
          else if (id === 'heart') window.Art.heart(ctx, x, y, 4, k % 2 ? '#ff5d8f' : '#ffc2d6');
          else if (id === 'snow') R.circle(ctx, x, y, 2.4, '#ffffff');
          else if (id === 'gold') UI.coin(ctx, x, y, 4);
          else { ctx.save(); ctx.translate(x, y); ctx.rotate(time * 3 + k); ctx.fillStyle = PAPER[k % 6]; ctx.fillRect(-3, -2, 6, 4); ctx.restore(); }
        }
      }
    }
    else if (cat === 'trail') {
      const ph = (time * 0.6) % 1, at = (q) => [cx - s * 1.3 + q * s * 2.6, cy + s * 0.3 - Math.sin(q * Math.PI) * s * 0.8];
      const [x, y] = at(ph), [bx, by] = at(Math.max(0, ph - 0.22));
      if (id) R.trail(ctx, id, x, y, bx, by, 2.6, time);
      R.circle(ctx, x, y, 6, '#fffaf0'); R.circle(ctx, x, y, 2.8, 'rgba(255,200,120,0.9)');
      UI.icon(ctx, 'sword', cx - s * 1.2, cy + s * 0.55, s * 0.22, TH.dim);
    }
    else if (cat === 'flag') { ctx.translate(cx + s * 0.25, cy + s * 0.55); R.buildingSprite(ctx, 'base', M.fac, s * 0.8, time, { skin: Meta.mySkin(M.fac) }); if (id) R.baseFlag(ctx, id, s * 0.8, time); }
    ctx.restore();
  }
  // 칸 하나: 미리보기 · 이름 · 단추 (price 가 0 이고 안 가졌으면 패스 전용)
  function itemCell(x, y, w, h, it, o) {
    o = o || {};
    const own = Meta.owns(it.cat, it.id), eq = own && Meta.wearing(it.cat, it.id);
    UI.glass(ctx, x, y, w, h, 16, { shadow: false, border: eq ? TH.gold1 : o.hl || TH.line2, lw: eq ? 1.8 : 1 });
    const pr = Math.min(26, w * 0.24);
    drawItem(it.cat, it.id, x + w / 2, y + 12 + pr * 1.25, pr);
    if (!own && !o.noLock) UI.lockIcon(ctx, x + w - 13, y + 13, 5);
    txt(o.name || itemName(it.cat, it.id), x + w / 2, y + h - 40, 10, TH.cream, 'center', 800, { maxW: w - 8 });
    if (o.was) { const ow = UI.measure(ctx, String(o.was), 9, 700); txt(String(o.was), x + w / 2, y + h - 52 + 0, 9, TH.dim, 'center', 700); ctx.strokeStyle = TH.dim; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + w / 2 - ow / 2 - 2, y + h - 52); ctx.lineTo(x + w / 2 + ow / 2 + 2, y + h - 52); ctx.stroke(); }
    const bx = x + 6, by = y + h - 28, bw = w - 12;
    if (own) ownBtn(bx, by, bw, 22, it.cat, it.id);
    else if (!it.price) btn(bx, by, bw, 22, T('pass_only'), { style: 'lilac', size: 9, r: 10, on: () => go('pass') });
    else priceBtn(bx, by, bw, 22, o.price || it.price, it.gem, it.cat + ':' + it.id + (o.price ? ':sale' : ''), () => Meta.buyItem(it.cat, it.id, o.price));
  }
  function grid(y, items, cols, h, o) {
    const cw = (SW - 32 - (cols - 1) * 8) / cols;
    items.forEach((it, i) => itemCell(16 + (i % cols) * (cw + 8), y + Math.floor(i / cols) * (h + 8), cw, h, it, o && o(it)));
    return y + Math.ceil(items.length / cols) * (h + 8);
  }
  function secHead(y, title, sub) {
    txt(title, 18, y + 8, 14, TH.gold0, 'left', 900);
    if (sub) txt(sub, SW - 18, y + 8, 10, TH.dim, 'right', 700, { maxW: SW - 40 - UI.measure(ctx, title, 14, 900) - 10 });
    return y + 22;
  }
  function giftBox(cx, cy, s) {
    ctx.save(); ctx.translate(cx, cy + Math.sin(time * 3) * 1.5); ctx.rotate(Math.sin(time * 2) * 0.05);
    const g = ctx.createLinearGradient(0, -s, 0, s); g.addColorStop(0, '#ff9cc6'); g.addColorStop(1, '#e8508a');
    R.rrect(ctx, -s * 0.85, -s * 0.2, s * 1.7, s * 1.05, s * 0.15); ctx.fillStyle = g; ctx.fill();
    R.rrect(ctx, -s, -s * 0.55, s * 2, s * 0.42, s * 0.12); ctx.fillStyle = '#ffb3d1'; ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-s * 0.14, -s * 0.55, s * 0.28, s * 1.4);
    for (const d of [-1, 1]) { ctx.save(); ctx.scale(d, 1); ctx.beginPath(); ctx.ellipse(s * 0.32, -s * 0.72, s * 0.3, s * 0.18, -0.4, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.restore(); }
    R.star(ctx, s * 0.95, -s * 0.95, s * 0.22, '#ffffff', time);
    ctx.restore();
  }
  // 결제 플러그인이 붙기 전(Billing.ready=false)에는 유료 상품을 아예 보여 주지 않아요(스토어 정책)
  const PAY = () => !!(window.Billing && window.Billing.ready);
  function payNow(id) {
    const B = window.Billing;
    if (!B) { say(T('pay_soon'), TH.lilac); return; }
    B.buy(id).then((r) => { if (!r || !r.ok) { Sound.play('deny'); say(T('pay_soon'), TH.lilac); } });
  }

  function shopRec(y) {
    // 광고 무료 상자
    const A = window.Ads, left = A ? A.leftToday('rw_box') : 0, can = !!(A && A.can('rw_box'));
    UI.glass(ctx, 16, y, SW - 32, 84, 20, { shadow: false, border: 'rgba(255,213,107,0.55)', lw: 1.4 });
    giftBox(52, y + 44, 22);
    txt(T('box_t'), 86, y + 22, 15, TH.gold0, 'left', 900);
    txt(T('box_d'), 86, y + 42, 11, TH.mute, 'left', 700, { maxW: SW - 86 - 116 });
    txt(left ? T('box_left', { n: left }) : T('box_none'), 86, y + 62, 10, left ? TH.mint : TH.dim, 'left', 800, { maxW: SW - 86 - 116 });
    const oy = yOff;
    btn(SW - 110, y + 24, 80, 36, T('box_open'), { style: can ? 'gold' : 'glass', size: 13, r: 18, enabled: can, why: left ? T('ad_soon') : T('box_none'), extra: { freebox: 1 }, on: async () => {
      if (!(await A.show('rw_box'))) return;
      const r = Meta.openFreeBox();
      Sound.play('coin'); UI.burst(52, y + 44 - oy, 24, ['#ffd56b', '#ffffff', '#ff9cc6', '#b98cff']);
      say(r.item ? T('box_item', { n: itemName(r.item.cat, r.item.id) }) : r.gems ? T('box_gems', { n: r.gems }) : T('box_coins', { n: r.coins }), TH.gold1);
    } });
    y += 96;
    // 오늘의 상품 (매일 0시에 바뀌어요)
    const ms = Meta.msToNextDay();
    y = secHead(y, T('deal_t'), T('deal_left', { t: `${Math.floor(ms / 3600000)}:${String(Math.floor(ms % 3600000 / 60000)).padStart(2, '0')}` }));
    const deals = Meta.todayDeals();
    y = grid(y, deals, 3, 150, (it) => ({ price: it.sale, was: it.price, hl: 'rgba(255,143,184,0.55)' }));
    deals.forEach((it, i) => { const cw = (SW - 48) / 3, x = 16 + i * (cw + 8); R.rrect(ctx, x + 6, y - 158 + 6, 46, 16, 8); ctx.fillStyle = '#ff5d8f'; ctx.fill(); txt('-30%', x + 29, y - 158 + 14, 9, '#ffffff', 'center', 900); });
    y += 4;
    // 첫 구매 특가 (결제 자리)
    const B = window.Billing;
    if (PAY() && !(B && B.owned('starter'))) {
      UI.glass(ctx, 16, y, SW - 32, 76, 20, { shadow: false, border: 'rgba(185,166,255,0.7)', lw: 1.4, solid: 'rgba(122,82,255,0.16)' });
      UI.gem(ctx, 44, y + 30, 13); ctx.save(); ctx.translate(44, y + 58); R.unitSprite(ctx, 'soldier', M.fac, 9, time, { seed: 2, skin: 'ugold' }); ctx.restore();
      txt(T('starter_t'), 70, y + 22, 15, '#e6dcff', 'left', 900);
      const tw = UI.measure(ctx, T('starter_t'), 15, 900);
      R.rrect(ctx, 76 + tw, y + 13, UI.measure(ctx, T('starter_tag'), 9, 900) + 14, 18, 9); ctx.fillStyle = '#ff5d8f'; ctx.fill();
      txt(T('starter_tag'), 83 + tw, y + 22, 9, '#ffffff', 'left', 900);
      txt(T('starter_d'), 70, y + 46, 11, TH.mute, 'left', 700, { maxW: SW - 70 - 116 });
      btn(SW - 110, y + 20, 80, 36, B ? B.price('starter') : '', { style: 'lilac', size: 13, r: 18, extra: { iap: 'starter' }, on: () => payNow('starter') });
      y += 88;
    }
    // 묶음 상품 (게임 안 보석으로)
    y = secHead(y, T('bundle_t'));
    for (const b of Meta.BUNDLES) {
      const st2 = Meta.bundleState(b.id);
      UI.glass(ctx, 16, y, SW - 32, 70, 18, { shadow: false });
      b.items.slice(0, 4).forEach(([c, id], i) => drawItem(c, id, 40 + i * 30, y + 26, 13));
      txt(T('bd_' + b.id), 30, y + 54, 12, TH.cream, 'left', 900, { maxW: SW - 160 });
      txt(T('bundle_n', { n: b.items.length }), 30 + Math.min(SW - 160, UI.measure(ctx, T('bd_' + b.id), 12, 900)) + 8, y + 54, 10, TH.dim, 'left', 700);
      if (st2.all) txt(T('bundle_all'), SW - 36, y + 35, 12, TH.mint, 'right', 800);
      else priceBtn(SW - 110, y + 18, 80, 34, b.price, true, 'bd:' + b.id, () => Meta.buyBundle(b.id), { size: 13, r: 17, cr: 7 });
      y += 78;
    }
    txt(T('fair_note'), SW / 2, y + 8, 10, TH.dim, 'center', 700, { maxW: SW - 40 });
    return y + 24;
  }
  function shopSkins(y) {
    const cw = (SW - 32 - 18) / 4;
    S.FAC_IDS.forEach((f) => {
      y = secHead(y, facName(f));
      const list = [{ cat: 'skin', id: f + ':', price: 0, base: 1 }].concat(Meta.SKINS.filter((s) => s.fac === f).map((s) => ({ cat: 'skin', id: f + ':' + s.id, price: s.price, gem: !!s.gem })));
      list.forEach((it, i) => {
        const x = 16 + (i % 4) * (cw + 6), ty = y + Math.floor(i / 4) * 108;
        if (it.base) {
          const eq = !M.skin[f];
          UI.glass(ctx, x, ty, cw, 102, 16, { shadow: false, border: eq ? TH.gold1 : TH.line2, lw: eq ? 1.8 : 1 });
          ctx.save(); ctx.translate(x + cw / 2, ty + 38); R.unitSprite(ctx, 'soldier', f, 17, time, { seed: 1 }); ctx.restore();
          txt(T('skin_basic'), x + cw / 2, ty + 66, 10, TH.cream, 'center', 800, { maxW: cw - 6 });
          btn(x + 6, ty + 74, cw - 12, 22, eq ? T('equipped') : T('equip'), { style: eq ? 'glass' : 'mint', size: 10, r: 10, enabled: !eq, extra: { skin: f + ':' }, on: () => { Meta.wearSkin(f, ''); Sound.play('select'); } });
        } else itemCell(x, ty, cw, 102, it, { name: T('skin_' + it.id.split(':')[1]) });
      });
      y += Math.ceil(list.length / 4) * 108 + 6;
    });
    txt(T('skin_d'), SW / 2, y + 2, 10, TH.dim, 'center', 700, { maxW: SW - 40 });
    y += 22;
    y = secHead(y, T('uskin_t'));
    txt(T('uskin_d'), 18, y + 2, 10, TH.dim, 'left', 700, { maxW: SW - 36 });
    y += 16;
    y = grid(y, Meta.DECO.uskin.map((d) => ({ cat: 'uskin', id: d.id, price: d.price, gem: !!d.gem })), 3, 128);
    return y;
  }
  function shopDeco(y) {
    const n = DECO_SUBS.length, cw = (SW - 32 - (n - 1) * 5) / n;
    DECO_SUBS.forEach((k, i) => btn(16 + i * (cw + 5), y, cw, 30, T('ds_' + k), { style: decoSub === k ? 'mint' : 'glass', size: 11, r: 15, extra: { decosub: k }, on: () => { decoSub = k; scrollY.shop = 0; } }));
    y += 40;
    const d = { title: 'deco_d_title', win: 'deco_d_win', trail: 'deco_d_trail', flag: 'deco_d_flag' }[decoSub];
    if (d) { txt(T(d), 18, y + 2, 10, TH.dim, 'left', 700, { maxW: SW - 36 }); y += 16; }
    if (decoSub === 'av') {
      S.FAC_IDS.forEach((f, fi) => {
        y = secHead(y, facName(f));
        const items = []; for (let a = fi * 6; a < fi * 6 + 6; a++) items.push({ cat: 'av', id: a, price: Meta.AV_PRICE[a] });
        y = grid(y, items, 3, 112, () => ({ noLock: true, name: ' ' }));
      });
      return y;
    }
    if (decoSub === 'frame') {
      const fr = Meta.FRAMES.map((f) => ({ cat: 'frame', id: f.id, price: f.price, gem: !!f.gem }));
      y = grid(y, fr, 3, 118);
      if (M.rank && M.rank.last) {
        // 지난 시즌 티어 테두리 (랭크전 보상)
        const id = 'tier:' + M.rank.last.tier, cw3 = (SW - 48) / 3, eq = M.frame === id;
        UI.glass(ctx, 16, y, cw3, 118, 16, { shadow: false, border: eq ? TH.gold1 : TH.line2 });
        UI.avatar(ctx, M.av, 16 + cw3 / 2, y + 44, 26, id, time);
        txt(T('fr_tier'), 16 + cw3 / 2, y + 78, 10, TH.cream, 'center', 800, { maxW: cw3 - 8 });
        btn(22, y + 90, cw3 - 12, 22, eq ? T('equipped') : T('equip'), { style: eq ? 'glass' : 'mint', size: 10, r: 10, enabled: !eq, on: () => { M.frame = id; Meta.save(); Sound.play('select'); } });
        y += 126;
      }
      return y;
    }
    return grid(y, Meta.DECO[decoSub].map((x) => ({ cat: decoSub, id: x.id, price: x.price, gem: !!x.gem })), 3, decoSub === 'title' ? 96 : 124, () => (decoSub === 'title' ? { name: ' ' } : null));
  }
  let emoPick = -1;
  function shopEmos(y) {
    txt(T('emo_slots'), 18, y + 6, 12, TH.gold0, 'left', 900);
    txt(T('emo_slots_d'), SW - 18, y + 6, 10, TH.dim, 'right', 700, { maxW: SW - 150 });
    const sw = (SW - 32 - 25) / 6;
    M.emoSlots.forEach((id, i) => {
      const x = 16 + i * (sw + 5), yy = y + 18, sel = emoPick === i;
      UI.glass(ctx, x, yy, sw, sw, 14, { shadow: false, border: sel ? TH.gold1 : TH.line2, lw: sel ? 2 : 1, solid: sel ? 'rgba(255,213,107,0.18)' : undefined });
      UI.sticker(ctx, id, x + sw / 2, yy + sw / 2, sw * 0.36, time);
      hot(x, yy, sw, sw, () => { emoPick = sel ? -1 : i; Sound.play('tap'); });
    });
    y += sw + 32;
    txt(emoPick >= 0 ? T('emo_pick') : T('emo_all'), 18, y + 4, 12, emoPick >= 0 ? TH.gold1 : TH.mute, 'left', 800);
    y += 18;
    for (const [pack, base] of [['base', 0], ['pen', 12], ['bun', 24]]) {
      const have = pack === 'base' || Meta.owns('emopack', pack);
      txt(T('emo_pack_' + pack), 18, y + 12, 13, TH.cream, 'left', 900);
      if (!have) {
        const it = Meta.itemOf('emopack', pack);
        txt(T('emo_pack_d'), 18 + UI.measure(ctx, T('emo_pack_' + pack), 13, 900) + 8, y + 12, 10, TH.dim, 'left', 700);
        priceBtn(SW - 106, y, 90, 24, it.price, it.gem, 'emopack:' + pack, () => Meta.buyItem('emopack', pack), { r: 12 });
      }
      y += 30;
      for (let j = 0; j < 12; j++) {
        const i = base + j, x = 16 + (j % 6) * (sw + 5), yy = y + Math.floor(j / 6) * (sw + 5);
        const own = M.emos.includes(i), on = M.emoSlots.includes(i);
        UI.glass(ctx, x, yy, sw, sw, 14, { shadow: false, border: on ? TH.gold1 : TH.line2 });
        ctx.save(); if (!own) ctx.globalAlpha *= 0.35; UI.sticker(ctx, i, x + sw / 2, yy + sw / 2, sw * 0.34, time); ctx.restore();
        if (!own) UI.lockIcon(ctx, x + sw - 11, yy + 11, 4.5);
        hot(x, yy, sw, sw, () => {
          if (!own) { say(pack === 'base' ? T('emo_locked') : T('emo_pack_d'), TH.lilac); Sound.play('deny'); return; }
          const slot = emoPick >= 0 ? emoPick : M.emoSlots.indexOf(i) >= 0 ? -1 : 5;
          if (slot < 0) { say(T('emo_already'), TH.mute); return; }
          Meta.setEmoSlot(slot, i); emoPick = -1; Sound.play('select');
        });
      }
      y += 2 * (sw + 5) + 10;
    }
    return y;
  }
  function gemPile(cx, cy, n) {
    const pos = [[0, 0], [-10, 5], [10, 5], [0, 9], [-18, 10], [18, 10]].slice(0, n);
    for (let i = pos.length - 1; i >= 0; i--) UI.gem(ctx, cx + pos[i][0], cy + pos[i][1], 11 - i * 0.6);
  }
  function shopCur(y) {
    const B = window.Billing, P = B ? B.PRODUCTS : {};
    if (PAY()) {
    y = secHead(y, T('gem_packs'));
    const ids = ['gems_80', 'gems_500', 'gems_1200', 'gems_2600'], cw = (SW - 40) / 2;
    ids.forEach((id, i) => {
      const p = P[id] || { gems: 0 }, x = 16 + (i % 2) * (cw + 8), yy = y + Math.floor(i / 2) * 126;
      UI.glass(ctx, x, yy, cw, 118, 18, { shadow: false, border: 'rgba(185,166,255,0.5)' });
      gemPile(x + cw / 2, yy + 30, i + 2);
      txt(String(p.gems), x + cw / 2, yy + 62, 18, '#e6dcff', 'center', 900);
      if (p.bonus) { const t2 = T('gem_bonus', { n: p.bonus }), bw = UI.measure(ctx, t2, 9, 900) + 12; R.rrect(ctx, x + cw - bw - 6, yy + 6, bw, 16, 8); ctx.fillStyle = '#ff5d8f'; ctx.fill(); txt(t2, x + cw - bw / 2 - 6, yy + 14, 9, '#ffffff', 'center', 900); }
      btn(x + 10, yy + 80, cw - 20, 28, B ? B.price(id) : '', { style: 'lilac', size: 13, r: 14, extra: { iap: id }, on: () => payNow(id) });
    });
    y += 2 * 126 + 4;
    }
    y = secHead(y, T('coin_ex'));
    Meta.COIN_PACKS.forEach((c, i) => {
      UI.glass(ctx, 16, y, SW - 32, 52, 16, { shadow: false });
      UI.coin(ctx, 40, y + 26, 11); txt('+' + c.coins, 58, y + 27, 15, TH.gold0, 'left', 900);
      priceBtn(SW - 110, y + 10, 84, 32, c.gems, true, 'cx:' + i, () => Meta.buyCoins(i), { size: 13, r: 16, cr: 7 });
      y += 60;
    });
    // 광고 보고 코인
    const A = window.Ads, can = !!(A && A.can('rw_free'));
    btn(16, y, SW - 32, 44, T('free_coins30'), { style: 'glass', size: 13, enabled: can, why: T('ad_soon'), extra: { freecoins: 1 }, on: async () => { if (await A.show('rw_free')) { M.coins += 30; Meta.save(); Sound.play('coin'); say(T('coins_got', { n: 30 }), TH.gold1); } } });
    y += 54;
    // 광고 제거 · 프리미엄 패스 (결제 자리)
    if (PAY()) {
    UI.glass(ctx, 16, y, SW - 32, 60, 16, { shadow: false });
    txt(T('noads_t'), 32, y + 20, 14, TH.cream, 'left', 900); txt(T('noads_d'), 32, y + 40, 10, TH.dim, 'left', 600, { maxW: SW - 160 });
    if (M.noAds) txt(T('owned'), SW - 36, y + 30, 12, TH.mint, 'right', 800);
    else btn(SW - 112, y + 13, 86, 34, B ? B.price('no_ads') : '', { style: 'lilac', size: 13, r: 17, extra: { iap: 'no_ads' }, on: () => payNow('no_ads') });
    y += 68;
    }
    UI.glass(ctx, 16, y, SW - 32, 60, 16, { shadow: false, border: 'rgba(255,213,107,0.45)' });
    R.star(ctx, 38, y + 30, 11, '#ffd56b', time * 0.3);
    txt(T('pass_link'), 56, y + 20, 14, TH.gold0, 'left', 900); txt(T('pass_link_d'), 56, y + 40, 10, TH.dim, 'left', 600, { maxW: SW - 180 });
    btn(SW - 112, y + 13, 86, 34, T('pass'), { style: 'gold', size: 13, r: 17, on: () => go('pass') });
    y += 72;
    if (PAY()) btn(SW / 2 - 70, y, 140, 30, T('restore'), { style: 'glass', size: 11, r: 15, on: () => { if (B) B.restore().then(() => say(T('pay_soon'), TH.lilac)); } });
    y += 40;
    txt(T('pay_note'), SW / 2, y + 2, 10, TH.dim, 'center', 700, { maxW: SW - 40 });
    txt(T('fair_note'), SW / 2, y + 20, 10, TH.dim, 'center', 700, { maxW: SW - 40 });
    return y + 36;
  }
  function drawShop() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('shop'), 'home');
    gemPill(SW - 190, safeTop + 14);
    if (!SHOP_TABS.some((t) => t[0] === shopTab)) shopTab = { av: 'deco', frame: 'deco', skin: 'skin', emo: 'emo' }[shopTab] || 'rec';
    const n = SHOP_TABS.length, tw = (SW - 32 - (n - 1) * 5) / n;
    SHOP_TABS.forEach(([tb, lab], i) => btn(16 + i * (tw + 5), y, tw, 34, T(lab), { style: shopTab === tb ? 'gold' : 'glass', size: 12, r: 17, extra: { shoptab: tb }, on: () => { shopTab = tb; scrollY.shop = 0; emoPick = -1; buyAsk = null; } }));
    y += 46;
    scrollBegin('shop', y, SH - safeBot - 8 - y);
    if (shopTab === 'skin') y = shopSkins(y);
    else if (shopTab === 'deco') y = shopDeco(y);
    else if (shopTab === 'emo') y = shopEmos(y);
    else if (shopTab === 'cur') y = shopCur(y);
    else y = shopRec(y);
    scrollEnd('shop', y + 10);
  }

  // ---------- 설정 ----------
  function drawSettings() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    const y0 = header(T('settings'));
    const dockY = SH - safeBot - DOCK_H - 6;
    clipArea = { y: y0, h: dockY - y0 - 6 };
    ctx.save(); ctx.beginPath(); ctx.rect(0, clipArea.y, SW, clipArea.h); ctx.clip();
    yOff = scrollY.settings || 0; ctx.translate(0, -yOff);
    let y = y0;
    const toggle = (label, key, after) => {
      const on = M.set[key];
      UI.glass(ctx, 16, y, SW - 32, 52, 16, { shadow: false });
      txt(label, 32, y + 26, 14, TH.cream, 'left', 800, { maxW: SW - 132 });
      const sx = SW - 86, sy = y + 13;
      const gg = ctx.createLinearGradient(sx, 0, sx + 52, 0); gg.addColorStop(0, on ? TH.mint : 'rgba(255,255,255,0.12)'); gg.addColorStop(1, on ? '#2fae7a' : 'rgba(255,255,255,0.08)');
      R.rrect(ctx, sx, sy, 52, 26, 13); ctx.fillStyle = gg; ctx.fill();
      R.circle(ctx, on ? sx + 39 : sx + 13, sy + 13, 10, '#ffffff');
      hot(16, y, SW - 32, 52, () => { M.set[key] = !on; Meta.save(); Sound.play('tap'); if (after) after(); applySettings(); });
      y += 60;
    };
    const seg = (label, key, opts, after) => {
      UI.glass(ctx, 16, y, SW - 32, 86, 16, { shadow: false });
      txt(label, 32, y + 22, 14, TH.cream, 'left', 800);
      const bw = (SW - 64 - (opts.length - 1) * 8) / opts.length;
      opts.forEach(([v, lab], i) => btn(32 + i * (bw + 8), y + 40, bw, 34, lab, { style: (key === 'lang' ? I18N.lang : key === 'text' ? M.set.text || 'n' : M.set[key]) === v ? 'gold' : 'glass', size: 13, r: 17, on: () => { after(v); Meta.save(); applySettings(); } }));
      y += 94;
    };
    const row = (label, sub, right, on) => {
      UI.glass(ctx, 16, y, SW - 32, 56, 16, { shadow: false });
      txt(label, 32, y + (sub ? 20 : 28), 14, TH.cream, 'left', 800);
      if (sub) txt(sub, 32, y + 39, 11, TH.dim, 'left', 600, { maxW: SW - 150 });
      if (right) txt(right, SW - 36, y + 28, 12, TH.lilac, 'right', 800);
      if (on) hot(16, y, SW - 32, 56, () => { Sound.play('tap'); on(); });
      y += 64;
    };
    // 음량: 10칸, 눌러서 바로 맞추거나 −·＋로 한 칸씩
    const vol = (label, key, test) => {
      UI.glass(ctx, 16, y, SW - 32, 56, 16, { shadow: false });
      const v = Math.round((M.set[key] === undefined ? 0.7 : M.set[key]) * 10);
      txt(label, 32, y + 28, 13, TH.cream, 'left', 800, { maxW: 92 });
      const x0 = 124, x1 = SW - 104, cw = (x1 - x0) / 10;
      for (let i = 0; i < 10; i++) { R.rrect(ctx, x0 + i * cw + 1.5, y + 20, cw - 3, 16, 5); ctx.fillStyle = i < v ? TH.gold1 : 'rgba(255,255,255,0.14)'; ctx.fill(); }
      const set = (n) => { M.set[key] = Math.max(0, Math.min(10, n)) / 10; Meta.save(); applySettings(); test(); };
      hot(x0, y + 8, x1 - x0, 40, (p) => set(Math.ceil(((p && p.x !== undefined ? p.x : x1) - x0) / cw)));
      btn(x1 + 8, y + 10, 34, 36, '−', { style: 'glass', size: 18, r: 12, on: () => set(v - 1) });
      btn(x1 + 46, y + 10, 34, 36, '+', { style: 'glass', size: 18, r: 12, on: () => set(v + 1) });
      y += 64;
    };
    toggle(T('s_sound'), 'sfx');
    if (M.set.sfx) vol(T('s_sfx_vol'), 'sfxVol', () => Sound.play('train_' + (M.fac || 'ham')));
    toggle(T('s_music'), 'music');
    if (M.set.music) vol(T('s_music_vol'), 'musicVol', () => {});
    toggle(T('s_vibe'), 'vibe', () => { if (M.set.vibe) buzz(false); });
    toggle(T('s_shake'), 'shake');
    toggle(T('s_emote'), 'emote');
    toggle(T('s_chat'), 'chat');
    toggle(T('s_fog'), 'fog');
    // 보기 편하게: 색약 모드·움직임 줄이기·글자 크기
    toggle(T('s_cb'), 'cb');
    toggle(T('s_calm'), 'calm');
    seg(T('s_text'), 'text', [['n', T('ts_n')], ['l', T('ts_l')], ['xl', T('ts_xl')]], (v) => { M.set.text = v; });
    seg(T('s_quality'), 'quality', [['high', T('q_high')], ['mid', T('q_mid')], ['low', T('q_low')]], (v) => { M.set.quality = v; setTimeout(resize, 0); });
    seg(T('s_lang'), 'lang', [['ko', T('lang_ko')], ['en', T('lang_en')]], (v) => { I18N.set(v); });
    row(T('s_notify'), T('s_notify_d'), T('soon'), () => say(T('s_notify_d'), TH.mute));
    row(T('s_account'), T('s_account_d'), T('soon'), () => say(T('coming'), TH.mute));
    row(T('s_reset_tut'), '', '', () => { startBotMatch(0, 'tut'); });
    row(T('s_chat_rules'), '', '', () => openSheet('chatrules', { view: 1 }));
    row(T('s_unblock'), T('s_unblock_d', { n: (M.blocked || []).length }), '', () => { M.blocked = []; Meta.save(); say(T('unblock_all_ok'), TH.mint); });
    if (PAY()) row(T('s_noads'), T('noads_d'), M.noAds ? T('owned') : (window.Billing ? window.Billing.price('no_ads') : ''), () => { if (!M.noAds) { shopTab = 'cur'; go('shop'); } });
    row(T('s_data'), T('s_data_d'), '', null);
    if (Net.can()) row(T('s_delme'), T('s_delme_d'), '›', () => openSheet('delme'));
    txt(T('s_info'), 22, y + 10, 13, TH.gold0, 'left', 900); y += 22;
    row(T('s_privacy'), '', '›', () => openSheet('legal', { doc: 'privacy' }));
    if (window.Ads && window.Ads.privacyRequired) row(I18N.lang === 'en' ? 'Privacy options' : '개인정보 옵션', I18N.lang === 'en' ? 'Change ad consent' : '광고 동의를 다시 골라요', '›', () => window.Ads.privacyOptions());
    row(T('s_terms'), '', '›', () => openSheet('legal', { doc: 'terms' }));
    row(T('s_contact'), T('s_contact_d'), '›', contactUs);
    row(T('s_credits'), '', '›', () => openSheet('credits'));
    row(T('s_version'), '', `${APP_VERSION} (${APP_BUILD}) · ${Net.can() ? (netOff ? 'offline' : T('online')) : 'offline'}`, null);
    ctx.restore();
    scrollMax.settings = Math.max(0, y + yOff - (dockY - 6)); scrollArea.settings = clipArea;
    yOff = 0; clipArea = null;
    dock();
  }

  // ---------- 상대 찾기 ----------
  function drawSearch() {
    UI.sky(ctx, SW, SH, time, { hillY: 0.86 });
    const cy = SH * 0.38;
    for (let i = 0; i < 4; i++) {
      const k = ((time * 0.6 + i / 4) % 1);
      ctx.beginPath(); ctx.arc(SW / 2, cy, 40 + k * 140, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = `rgba(255,213,107,${0.5 * (1 - k)})`; ctx.stroke();
    }
    UI.avatar(ctx, M.av, SW / 2, cy, 44, M.frame, time);
    txt(T(kind === 'rank' ? 'mode_rank' : 'mode_free') + (searchSize > 1 ? ` · ${searchSize}${T('vs_n')}${searchSize}` : ''), SW / 2, cy - 90, 16, TH.gold1, 'center', 900);
    txt(netStatus || T('searching'), SW / 2, cy + 86, 20, TH.cream, 'center', 900, { shadow: 'rgba(0,0,0,0.4)' });
    const el = Math.floor(searchT);
    txt(`0:${String(el).padStart(2, '0')}`, SW / 2, cy + 114, 14, TH.mute, 'center', 800);
    const left = Math.max(0, Math.ceil(searchWait() - searchT));
    txt(T('search_left', { s: left }), SW / 2, cy + 140, 12, TH.dim, 'center', 700);
    // 대기열: 몇 명 모였는지, 봇으로 채워 시작하기까지 몇 초
    if (queueInfo && queueInfo.need > 1) {
      txt(T('queue_n', { n: Math.min(queueInfo.n, queueInfo.need), need: queueInfo.need }), SW / 2, cy + 164, 13, TH.gold1, 'center', 800);
      if (queueInfo.fill >= 0) txt(T('queue_fill', { s: Math.max(0, Math.ceil(queueInfo.fill - (time - queueInfo.at))) }), SW / 2, cy + 184, 11, TH.mute, 'center', 700);
    }
    if (kind === 'rank') { UI.tierBadge(ctx, Rank.tierIndex(searchSize > 1 ? myTScore() : myScore()), SW / 2 + 40, cy + 34, 13, time, { flat: true }); if (searchSize > 1) txt(T('team_rank_wait'), SW / 2, cy + 206, 11, TH.dim, 'center', 700, { maxW: SW - 60 }); }
    btn(SW / 2 - 90, SH - safeBot - 110, 180, 50, T('cancel'), { style: 'glass', size: 16, on: () => { Net.raw({ t: 'cancel' }); Net.close(); go('home'); } });
  }

  // ---------- VS 화면 ----------
  function vsCard(side, info, k) {
    const x = side === 0 ? -SW * (1 - k) + 20 : SW * (1 - k) + SW / 2 + 10;
    const y = SH * 0.30;
    const w = SW / 2 - 30;
    UI.glass(ctx, x, y, w, 230, 24, { border: side === 0 ? 'rgba(143,208,255,0.6)' : 'rgba(255,143,184,0.6)', lw: 1.6 });
    UI.avatar(ctx, info.av || 0, x + w / 2, y + 62, 40, info.frame || '', time);
    txt(info.name || '-', x + w / 2, y + 124, 16, TH.cream, 'center', 900, { maxW: w - 16 });
    if (info.title) txt(T('tt_' + info.title), x + w / 2, y + 144, 10, TH.gold1, 'center', 800, { maxW: w - 16 });
    if (info.bot) {
      txt(facName(info.fac || 'pen'), x + w / 2, y + 150, 11, TH.mute, 'center', 700);
      UI.icon(ctx, 'bot', x + w / 2, y + 180, 12, TH.mint);
      if (info.style) txt(`${T('bot_style')} · ${T('style_' + info.style)}`, x + w / 2, y + 208, 12, TH.gold1, 'center', 800, { maxW: w - 16 });
    }
    else {
      const sc = info.score || Rank.START, ti = Rank.tierIndex(sc);
      UI.tierBadge(ctx, ti, x + w / 2, y + 176, 18, time);
      txt(`${I18N.lang === 'ko' ? Rank.TIERS[ti].ko : Rank.TIERS[ti].en} · ${sc}`, x + w / 2, y + 210, 12, TH.gold1, 'center', 800);
    }
  }
  // 팀전 VS: 왼쪽 우리 팀, 오른쪽 상대 팀을 한 줄씩 쌓아요
  function vsTeams(k) {
    const myT = myTeam();
    for (const side of [0, 1]) {
      const team = side === 0 ? myT : 1 - myT;
      const list = roster.filter((r) => r.team === team);
      const w = SW / 2 - 30, x = side === 0 ? -SW * (1 - k) + 20 : SW * (1 - k) + SW / 2 + 10;
      const rowH = list.length > 2 ? 72 : 96, y0 = SH * 0.30;
      txt(T(team === myT && !isWatch() ? 'team_us' : side === 0 ? 'team_a' : 'team_b'), x + w / 2, y0 - 12, 13, side === 0 ? '#8fd0ff' : '#ff9cc6', 'center', 900);
      list.forEach((r, i) => {
        const y = y0 + i * (rowH + 8);
        UI.glass(ctx, x, y, w, rowH, 18, { border: r.me ? TH.gold1 : side === 0 ? 'rgba(143,208,255,0.6)' : 'rgba(255,143,184,0.6)', lw: r.me ? 2 : 1.4 });
        const ar = Math.min(24, rowH * 0.3);
        UI.avatar(ctx, r.av || 0, x + 12 + ar, y + rowH / 2, ar, r.frame || '', time);
        const tx = x + 20 + ar * 2;
        txt(r.me ? (M.name || T('me')) : r.name, tx, y + rowH / 2 - 8, 13, TH.cream, 'left', 900, { maxW: w - (tx - x) - 8 });
        txt(facName(r.fac) + (r.style ? ' · ' + T('style_' + r.style) : ''), tx, y + rowH / 2 + 12, 10, r.me ? TH.gold1 : TH.mute, 'left', 700, { maxW: w - (tx - x) - 8 });
      });
    }
  }
  function vsMap() {
    if (mode === 'bot' && g) return g.map | 0;
    if ((mode === 'host' || mode === 'guest') && Net.map !== null && Net.map !== undefined) return Net.map | 0;
    return null;
  }
  // 내 꾸미기 (유닛 스킨·발사체 꼬리·본진 깃발): 관전·다시보기에서는 빼요
  function myLook() {
    if (kind === 'watch' || kind === 'spec' || kind === 'tut' || mode === 'spec') return {};
    return { uskins: Meta.myUskins(), trail: Meta.deco('trail'), flag: Meta.deco('flag') };
  }
  function drawVS() {
    UI.sky(ctx, SW, SH, time, { hillY: 0.88 });
    const k = UI.ease.back(vsT / 0.5);
    const meInfo = { name: M.name, av: M.av, frame: M.frame, score: myScore(), bot: false, title: Meta.deco('title') };
    if (roster && (roster.length > 2 || isWatch())) vsTeams(k);
    else { vsCard(0, meInfo, k); vsCard(1, opp || { name: '?', av: 0 }, k); }
    const vk = UI.ease.back((vsT - 0.35) / 0.4);
    if (vk > 0) {
      ctx.save(); ctx.translate(SW / 2, SH * 0.30 + 62); ctx.scale(vk, vk); ctx.rotate(Math.sin(time * 3) * 0.05);
      R.star(ctx, 0, 0, 40, '#ffd56b', time * 0.5); txt(T('vs'), 0, 2, 30, '#3a2004', 'center', 900);
      ctx.restore();
    }
    const tsz = roster ? roster.length / 2 : 1;
    const label = (kind === 'rank' ? T('mode_rank') : kind === 'friend' ? T('mode_friend') : kind === 'free' ? T('mode_free') : kind === 'watch' ? T('mode_watch') : kind === 'spec' ? T('spec_mode') : T('mode_bot')) + (tsz > 1 ? ` · ${tsz}${T('vs_n')}${tsz}` : '');
    txt(label, SW / 2, SH * 0.22, 18, TH.gold0, 'center', 900, { shadow: 'rgba(0,0,0,0.5)' });
    const mp = vsMap();
    if (mp !== null) {
      UI.glass(ctx, SW / 2 - 90, SH * 0.22 + 18, 180, 30, 15, { shadow: false, border: 'rgba(255,255,255,0.25)' });
      UI.icon(ctx, 'map', SW / 2 - 66, SH * 0.22 + 33, 9, TH.mint);
      txt(mapName(mp), SW / 2 + 8, SH * 0.22 + 34, 13, TH.cream, 'center', 800, { maxW: 140 });
    }
    if (vsT > 1.2) txt(T('ready'), SW / 2, SH * 0.30 + 270, 22, TH.cream, 'center', 900, { shadow: 'rgba(0,0,0,0.5)' });
    if (vsT < 0.05 && !drawVS.burst) { drawVS.burst = true; }
    if (vsT > 0.4 && vsT < 0.45) UI.burst(SW / 2, SH * 0.30 + 62, 20, ['#ffd56b', '#ffffff', '#ff9cc6'], { speed: 200 });
  }

  // ---------- 게임 화면 ----------
  function drawPlay() {
    const sx = shake > 0 ? (Math.random() - 0.5) * 6 * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * 6 * shake : 0;
    ctx.save(); ctx.translate(sx, sy);
    const fogOn = M.set.fog !== false && !isWatch() && kind !== 'replay' && kind !== 'tut';
    R.drawWorld(ctx, st, view, Object.assign({ t: time, me, selected, fx, ghost, box: boxRect, font: UI.FONT, posOf: mode === 'guest' || mode === 'spec' ? posOf : null, fog: fogOn, lowfx: UI.quality === 'low' }, myLook()));
    ctx.restore();
    // 가장자리를 살짝 어둡게 (고급스러운 느낌)
    if (UI.quality === 'high') {
      const vg = ctx.createRadialGradient(SW / 2, view.oy + view.h / 2, view.h * 0.35, SW / 2, view.oy + view.h / 2, view.h * 0.75);
      vg.addColorStop(0, 'rgba(20,12,50,0)'); vg.addColorStop(1, 'rgba(20,12,50,0.28)');
      ctx.fillStyle = vg; ctx.fillRect(0, view.oy, SW, view.h);
    }
    drawTopHud();
    if (replay) drawReplayPanel(); else drawPanel();
    const mm = minimapRect();
    UI.glass(ctx, mm.x - 4, mm.y - 4, mm.w + 8, mm.h + 8, 10, { shadow: false, solid: 'rgba(18,14,44,0.7)' });
    R.drawMinimap(ctx, st, mm, view, me, fogOn);
    for (const p of pings) {
      const kx = mm.w / S.W, ky = mm.h / S.H, px = view.flip ? mm.x + (S.W - p.x) * kx : mm.x + p.x * kx, py = view.flip ? mm.y + (S.H - p.y) * ky : mm.y + p.y * ky;
      ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, 3 + (1 - (p.life % 1)) * 6, 0, Math.PI * 2); ctx.stroke();
    }
    buttons.push({ x: mm.x, y: mm.y, w: mm.w, h: mm.h, on: null, minimap: true, key: 'mm' });
    btn(mm.x - 44, mm.y, 36, 32, '+', { size: 18, style: 'dark', r: 12, on: () => zoomBy(1.2) });
    btn(mm.x - 44, mm.y + 38, 36, 32, '−', { size: 18, style: 'dark', r: 12, on: () => zoomBy(1 / 1.2) });
    if (isOnline() && (Net.size | 0) > 1) btn(mm.x - 44, mm.y + 76, 36, 32, '', { style: pingMode ? 'gold' : 'dark', r: 12, icon: ico('ping', 8, pingMode ? '#3a2004' : TH.cream), on: () => { pingMode = !pingMode; if (pingMode) say(T('ping_tap'), TH.gold1); } });
    if (!replay && !isWatch() && !tut) drawGroups();
    // 말풍선 (이모티콘)
    for (const b of bubbles) {
      const mine = b.who === me;
      const bx = mine ? 70 : SW - 160, by = mine ? SH - PANEL_H - safeBot - 54 : view.oy + 14;
      ctx.save(); ctx.globalAlpha = Math.min(1, b.life * 2); const k = UI.ease.back((3 - b.life) / 0.3); ctx.translate(bx, by); ctx.scale(k, k);
      UI.glass(ctx, 0, 0, 96, 36, 18, { solid: mine ? 'rgba(60,110,160,0.85)' : 'rgba(150,60,110,0.85)', shadow: false });
      UI.avatar(ctx, b.av, 18, 18, 13, '', time);
      UI.sticker(ctx, b.i, 62, 18, 15, time);
      ctx.restore();
    }
    if (chatOpen && isOnline()) drawChat(); else if (emoteOpen) drawEmoteBar();
    drawChatPop();
    if (toast) {
      ctx.globalAlpha = Math.min(1, toast.life * 2);
      const w = Math.min(SW - 30, UI.measure(ctx, toast.text, 15, 800) + 36);
      UI.glass(ctx, SW / 2 - w / 2, view.oy + 22, w, 36, 18, { shadow: false, solid: 'rgba(18,14,44,0.82)' });
      txt(toast.text, SW / 2, view.oy + 40.5, 15, toast.col, 'center', 800, { maxW: w - 20 });
      ctx.globalAlpha = 1;
    }
    if (placing) txt(T('tap_spot'), SW / 2, view.oy + view.h - 18, 14, '#ffffff', 'center', 800, { stroke: 'rgba(30,20,60,0.8)' });
    if (tut) drawTutorial();
    if (peerWait || reconnecting) {
      ctx.fillStyle = 'rgba(14,10,36,0.55)'; ctx.fillRect(0, view.oy, SW, view.h);
      const s = peerWait ? Math.max(0, Math.ceil(peerWait.until - time)) : 0;
      txt(reconnecting ? T('reconnecting') : T('opp_wait', { s }), SW / 2, view.oy + view.h / 2, 18, TH.cream, 'center', 900, { shadow: 'rgba(0,0,0,0.6)' });
      for (let i = 0; i < 3; i++) R.circle(ctx, SW / 2 - 20 + i * 20, view.oy + view.h / 2 + 30, 5 + Math.max(0, Math.sin(time * 5 - i)) * 3, TH.gold1);
    }
    if (paused) drawPause();
  }

  function drawTutorial() {
    if (tut.step > 7) return;
    const msg = tut.step <= 6 ? T('t' + (tut.step + 1)) : '';
    if (msg) {
      const w = SW - 36, y = view.oy + 64;
      UI.glass(ctx, 18, y, w, 58, 18, { solid: 'rgba(40,24,90,0.9)', border: TH.gold1, lw: 1.6 });
      ctx.save(); ctx.translate(46, y + 29); R.critter(ctx, M.fac, 13, false); ctx.restore();
      UI.wrap(ctx, msg, 18 + w / 2 + 18, y + 22, w - 90, 13, TH.cream, 17, 'center', 800);
      btn(18, y + 64, 64, 26, T('t_skip'), { size: 10, r: 12, style: 'dark', on: () => { tut.step = 6; tut.t = 10; } });
    }
    // 시간과 적 본진 체력: 3분 안에 이기는 게 목표예요
    {
      const tm = Math.floor(st.time), ok = st.time <= 180, eb = st.ents.find((e) => e.owner !== me && e.kind === 'base');
      const cx = SW - 18 - 118, cy = view.oy + 64 + (tut.step <= 6 ? 96 : 0);
      UI.glass(ctx, cx, cy, 118, eb && tut.step >= 5 ? 46 : 28, 14, { solid: 'rgba(40,24,90,0.85)', border: ok ? TH.gold1 : TH.line });
      txt('⏱ ' + Math.floor(tm / 60) + ':' + String(tm % 60).padStart(2, '0') + ' / 3:00', cx + 59, cy + 15, 12, ok ? TH.cream : TH.mute, 'center', 800);
      if (eb && tut.step >= 5) { txt(T('t_base'), cx + 10, cy + 34, 10, TH.mute, 'left', 700, { maxW: 40 }); UI.bar(ctx, cx + 52, cy + 30, 56, 7, eb.hp / eb.maxhp, TH.red, '#8a2f3a'); }
    }
    const tg = tutTarget();
    if (tg) {
      const pulse = 1 + Math.sin(time * 6) * 0.12;
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * pulse, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = TH.gold1; ctx.stroke();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * pulse + 6, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,213,107,0.4)'; ctx.stroke();
      // 손가락 화살표
      ctx.save(); ctx.translate(tg.x + tg.r * 0.7, tg.y - tg.r * 0.7 - 10 + Math.sin(time * 6) * 4); ctx.rotate(Math.PI * 0.75);
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(10, 4); ctx.lineTo(3, 4); ctx.lineTo(3, 16); ctx.lineTo(-3, 16); ctx.lineTo(-3, 4); ctx.lineTo(-10, 4); ctx.closePath();
      ctx.fillStyle = TH.gold1; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#4a2c06'; ctx.stroke();
      ctx.restore();
    }
  }

  function minimapRect() { return { x: SW - 80, y: view.oy + 10, w: 66, h: 110 }; }

  function zoomBy(k) {
    const cx = view.cam.x + view.w / view.z / 2, cy = view.cam.y + view.h / view.z / 2;
    view.z = Math.max(0.45, Math.min(1.3, view.z * k));
    view.cam.x = cx - view.w / view.z / 2; view.cam.y = cy - view.h / view.z / 2;
    clampCam();
  }

  function drawTopHud() {
    const y = safeTop;
    const g2 = ctx.createLinearGradient(0, 0, 0, y + TOP_H);
    g2.addColorStop(0, 'rgba(18,14,44,0.96)'); g2.addColorStop(1, 'rgba(30,24,66,0.92)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, SW, y + TOP_H);
    ctx.fillStyle = 'rgba(255,213,107,0.35)'; ctx.fillRect(0, y + TOP_H - 1, SW, 1);
    const pl = st.players[me];
    R.rrect(ctx, 8, y + 9, 84, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    R.star(ctx, 24, y + 24, 10, '#ff9ad5', 0.2);
    txt(String(Math.floor(pl.cand)), 40, y + 24.5, 16, TH.cream, 'left', 900);
    R.rrect(ctx, 98, y + 9, 84, 30, 15); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    ctx.save(); ctx.translate(116, y + 26); R.critter(ctx, pl.fac, 8, false); ctx.restore();
    const full = pl.used >= pl.cap && pl.cap < S.MAX_SUPPLY;
    txt(`${pl.used}/${pl.cap}`, 130, y + 24.5, 15, full ? TH.red : TH.cream, 'left', 900);
    const tm = Math.floor(st.time);
    txt(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`, 222, y + 19, 14, TH.gold0, 'center', 800);
    const tag0 = kind === 'replay' ? T('replay') : kind === 'spec' ? T('spec_mode') : kind === 'watch' ? T('watch_mode') : kind === 'rank' ? T('mode_rank') : kind === 'friend' ? T('mode_friend') : kind === 'free' ? T('mode_free') : kind === 'tut' ? T('tutorial') : T('mode_bot');
    const tag = watchersN > 0 && (isOnline() || kind === 'spec') ? `${tag0} · ${T('watchers_n', { n: watchersN })}` : tag0;
    txt(tag, 222, y + 36, 9, kind === 'rank' ? TH.gold1 : kind === 'spec' ? TH.sky : TH.mute, 'center', 800, { maxW: 70 });
    if (kind !== 'replay' && kind !== 'spec') btn(SW - 138, y + 7, 40, 34, '', { style: chatOpen ? 'gold' : 'dark', r: 14, icon: ico('chat', 8, chatOpen ? '#3a2004' : TH.cream), on: () => openChat() });
    if (chatUnread && !chatOpen) { R.circle(ctx, SW - 102, y + 10, 7, TH.red); txt(String(Math.min(9, chatUnread)), SW - 102, y + 10.5, 9, '#ffffff', 'center', 900); }
    btn(SW - 94, y + 7, 40, 34, '', { style: 'dark', r: 14, icon: ico(M.set.sfx ? 'sound' : 'mute', 8, TH.cream), on: () => { M.set.sfx = !M.set.sfx; M.set.music = M.set.sfx; Meta.save(); applySettings(); } });
    btn(SW - 50, y + 7, 40, 34, '', { style: 'dark', r: 14, icon: ico('pause', 8, TH.cream), on: () => { paused = !paused; Sound.play('open'); } });
  }

  // 이모티콘: 상점에서 고른 6개를 한 줄에. 6초에 3번까지만 보낼 수 있어요
  function drawEmoteBar() {
    const y = SH - PANEL_H - safeBot - 56;
    UI.glass(ctx, 10, y, SW - 20, 48, 20, { solid: 'rgba(18,14,44,0.9)' });
    const bw = (SW - 32) / 6, slots = (M.emoSlots && M.emoSlots.length ? M.emoSlots : [0, 1, 2, 3, 4, 5]).slice(0, 6);
    slots.forEach((id, i) => {
      const x = 16 + i * bw;
      btn(x, y + 6, bw - 4, 36, '', { style: 'glass', r: 14, extra: { emo: id }, on: () => sendEmote(id) });
      UI.sticker(ctx, id, x + (bw - 4) / 2, y + 24, 13, time);
    });
  }
  function showBubble(who, i) {
    const r = roster && roster[who];
    const av = who === me ? M.av : r ? r.av | 0 : (opp ? opp.av || 0 : 0);
    bubbles = bubbles.filter((b) => b.who !== who);
    bubbles.push({ who, i: Math.max(0, Math.min(Meta.EMO_ALL - 1, i | 0)), av, life: 3 });
    Sound.play('emote');
  }
  function sendEmote(i) {
    emoteOpen = false;
    emoTimes = emoTimes.filter((t) => time - t < 6);
    if (emoTimes.length >= 3) { say(T('emo_slow'), TH.mute); Sound.play('deny'); return; }
    emoTimes.push(time);
    showBubble(me, i);
    if (mode === 'host' || mode === 'guest') Net.sendAll({ t: 'emo', i });
    else if (opp && opp.bot && Math.random() < 0.6) setTimeout(() => { if (screen === 'play') showBubble(1 - me, Math.floor(Math.random() * 12)); }, 900 + Math.random() * 900);
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(14,10,36,0.6)'; ctx.fillRect(0, 0, SW, SH);
    if (paused === 'help') {
      const w = SW - 40, h = 560, x = 20, y = Math.max(safeTop + 8, (SH - 560) / 2);
      UI.glass(ctx, x, y, w, h, 26, { solid: 'rgba(30,24,66,0.96)', border: TH.gold1 });
      txt(T('help_title'), SW / 2, y + 38, 20, TH.gold0, 'center', 900);
      let ly = y + 66;
      for (let i = 1; i <= 10; i++) {
        R.star(ctx, x + 26, ly + 8, 6, i % 2 ? '#ffd56b' : '#ff9ad5');
        ly += UI.wrap(ctx, T('help_' + i), x + 42, ly + 8, w - 64, 12.5, TH.cream, 16, 'left', 700) * 16 + 10;
      }
      btn(x + 30, y + h - 66, w - 60, 48, T('back'), { style: 'gold', size: 16, on: () => { paused = true; } });
      return;
    }
    const w = SW - 60, h = 330, x = 30, y = SH * 0.24;
    UI.glass(ctx, x, y, w, h, 26, { solid: 'rgba(30,24,66,0.95)', border: TH.gold1 });
    txt(kind === 'spec' ? T('spec_mode') : mode === 'bot' ? T('pause') : T('pause_online'), SW / 2, y + 40, 20, TH.gold0, 'center', 900);
    btn(x + 30, y + 74, w - 60, 54, T('resume'), { style: 'gold', size: 17, on: () => { paused = false; } });
    btn(x + 30, y + 140, (w - 70) / 2, 46, T('s_music') + ' ' + (M.set.music ? T('on') : T('off')), { size: 12, on: () => { M.set.music = !M.set.music; Meta.save(); applySettings(); } });
    btn(x + 40 + (w - 70) / 2, y + 140, (w - 70) / 2, 46, T('s_sound') + ' ' + (M.set.sfx ? T('on') : T('off')), { size: 12, on: () => { M.set.sfx = !M.set.sfx; Meta.save(); applySettings(); } });
    const confirm = paused === 'confirm';
    btn(x + 30, y + 202, w - 60, 44, T('help_title'), { size: 15, on: () => { paused = 'help'; } });
    if (kind === 'spec') { btn(x + 30, y + 258, w - 60, 48, T('watch_leave'), { style: 'danger', size: 15, on: () => leaveSpectate() }); return; }
    btn(x + 30, y + 258, w - 60, 48, confirm ? T('surrender_q') : T('surrender'), { style: confirm ? 'danger' : 'glass', size: 15, on: () => {
      if (!confirm) { paused = 'confirm'; return; }
      paused = false;
      const teamGame = (Net.size | 0) > 1 && (mode === 'guest' || mode === 'host');
      if (teamGame && mode === 'guest') Net.raw({ t: 'leave' }); // 팀전 손님: 내 자리는 봇이 이어받고 나는 진 걸로
      else if (mode === 'guest' || mode === 'host') Net.send({ t: 'gg' });
      if (g) { g.over = true; g.winner = 1 - myTeam(); }
      if (mode === 'host' && g) { const snap = S.snapshot(g); snap.v = []; Net.send({ t: 'snap', s: snap }); } // 손님들도 끝난 걸 알게
      finish(1 - myTeam());
    } });
  }

  // 아래 패널: 선택한 것에 따라 버튼이 바뀌어요
  let BW = 68; const BH = 60, GX = 104;
  function slot(i, y0) { return { x: GX + (i % 4) * (BW + 4), y: y0 + 12 + Math.floor(i / 4) * (BH + 6) }; }
  function tile(x, y, w, h, label, o) { btn(x, y, w, h, label, Object.assign({ style: 'glass', r: 14, size: o && o.size || 12 }, o)); }
  function drawPanel() {
    const y0 = SH - PANEL_H - safeBot;
    const gp = ctx.createLinearGradient(0, y0, 0, SH);
    gp.addColorStop(0, 'rgba(30,24,66,0.97)'); gp.addColorStop(1, 'rgba(14,10,36,0.99)');
    ctx.fillStyle = gp; ctx.fillRect(0, y0, SW, PANEL_H + safeBot);
    const hl = ctx.createLinearGradient(0, 0, SW, 0); hl.addColorStop(0, 'rgba(255,213,107,0)'); hl.addColorStop(0.5, 'rgba(255,213,107,0.8)'); hl.addColorStop(1, 'rgba(255,213,107,0)');
    ctx.fillStyle = hl; ctx.fillRect(0, y0, SW, 1.5);
    const pl = st.players[me];
    const sel = Array.from(selected).map((id) => st.byId.get(id)).filter(Boolean);
    const mine = sel.filter((e) => e.owner === me);
    const sl = (i) => slot(i, y0);
    const infoX = 10;
    const portrait = () => { UI.glass(ctx, infoX + 14, y0 + 12, 72, 72, 22, { shadow: false, solid: 'rgba(255,255,255,0.04)' }); };

    if (placing) {
      const k = placing.kind, bs = S.BUILDS[k];
      portrait(); iconBld(k, pl.fac, 22)(infoX + 50, y0 + 46);
      txt(R.NAMES[k], infoX + 50, y0 + 98, 14, TH.cream, 'center', 800);
      UI.coin; R.star(ctx, infoX + 30, y0 + 118, 6, '#ff9ad5'); txt(String(S.costOf(pl.fac, k)), infoX + 42, y0 + 118.5, 12, TH.pink, 'left', 800);
      let s = sl(0);
      btn(s.x, s.y, BW * 2 + 4, BH, T('build_here'), { size: 15, style: ghost && ghost.ok ? 'mint' : 'glass', enabled: !!(ghost && ghost.ok), why: ghost ? T(ghost.why) : T('tap_first'), on: confirmBuild });
      s = sl(2);
      tile(s.x, s.y, BW * 2 + 4, BH, T('cancel'), { size: 15, on: () => { placing = null; ghost = null; } });
      return;
    }

    if (!sel.length) {
      txt(T('what'), infoX + 50, y0 + 30, 14, TH.gold0, 'center', 900, { maxW: 84 });
      txt(T('what2'), infoX + 50, y0 + 56, 11, TH.mute, 'center', 600, { maxW: 84 });
      txt(T('what3'), infoX + 50, y0 + 72, 11, TH.mute, 'center', 600, { maxW: 84 });
      const own = st.ents.filter((e) => e.owner === me && e.cls === 'u');
      const army = own.filter((u) => u.kind !== 'worker'), workers = own.filter((u) => u.kind === 'worker');
      const idleW = workers.filter((u) => u.order && u.order.t === 'idle');
      const items = [
        [T('army_all'), iconUnit('soldier', pl.fac, 8), army.length > 0, () => selectList(army)],
        [T('workers_all'), iconUnit('worker', pl.fac, 8), workers.length > 0, () => selectList(workers)],
        [T('idle_workers'), iconUnit('worker', pl.fac, 8), mode !== 'guest' && idleW.length > 0, () => selectList(idleW), mode === 'guest' ? '' : String(idleW.length)],
        [T('see_base'), iconBld('base', pl.fac, 12), true, () => { const b = st.ents.find((e) => e.owner === me && e.kind === 'base') || st.ents.find((e) => e.owner === me && e.cls === 'b'); if (b) { centerOn(b.x, b.y); selected = new Set([b.id]); } }],
      ];
      items.forEach(([l, ic, en, on, sub], i) => { const s = sl(i); tile(s.x, s.y, BW, BH, l, Object.assign({ icon: ic, enabled: en, on, size: 10 }, sub ? { sub, subCol: TH.mint } : {})); });
      return;
    }

    const first = sel[0];
    portrait();
    if (first.cls === 'u') iconUnit(first.kind, st.players[first.owner].fac, 20)(infoX + 50, y0 + 42);
    else iconBld(first.kind, st.players[first.owner].fac, 22)(infoX + 50, y0 + 46);
    const fnm = first.cls === 'u' ? R.uName(first.kind, st.players[first.owner].fac) : R.NAMES[first.kind];
    const nm = sel.length > 1 ? `${first.cls === 'u' ? R.uShort(first.kind, st.players[first.owner].fac) : fnm} +${sel.length - 1}` : fnm;
    txt(nm, infoX + 50, y0 + 98, 13, first.owner === me ? TH.cream : TH.red, 'center', 800, { maxW: 96 });
    if (sel.length === 1) { UI.bar(ctx, infoX + 16, y0 + 112, 68, 6, first.hp / first.maxhp, TH.mint, '#2fae7a'); txt(`${Math.ceil(first.hp)} / ${first.maxhp}`, infoX + 50, y0 + 128, 10, TH.dim, 'center', 700); }
    if (first.owner !== me) {
      txt(T('enemy') + ' · ' + facName(st.players[first.owner].fac), gx(), y0 + 30, 12, TH.red, 'left', 800);
      const s = sl(4);
      tile(s.x, s.y, BW, BH, T('deselect'), { size: 11, on: () => selected.clear() });
      return;
    }

    if (first.cls === 'b') {
      const b = first, bs = S.BUILDS[b.kind];
      let i = 0;
      if (!b.built) {
        txt(T('building', { p: Math.floor(b.prog * 100) }), GX + 4, y0 + 26, 14, TH.cream, 'left', 800);
        UI.bar(ctx, GX + 4, y0 + 40, 200, 8, b.prog, TH.gold1, TH.gold2);
      } else if (bs.trains) {
        for (const k of bs.trains) {
          const us = S.UNITS[k], s = sl(i++), uc = S.costOf(pl.fac, k);
          const why = pl.cand < uc ? T('need_cand') : pl.used + us.supply > pl.cap ? (pl.cap >= S.MAX_SUPPLY ? T('pop_max') : T('pop_full')) : b.queue.length >= 5 ? T('queue_full') : '';
          tile(s.x, s.y, BW, BH, R.uShort(k, pl.fac), { icon: iconUnit(k, pl.fac, k === 'tank' ? 7 : 9), sub: String(uc), subCol: TH.pink, enabled: !why, why, size: 11, on: () => { if (issue({ t: 'train', bid: b.id, kind: k })) Sound.play('cmd'); } });
        }
        if (b.kind === 'workshop') {
          for (const rk of S.RESEARCH_KINDS) {
            const rs = S.RESEARCH[rk], s = sl(i++), have = pl.up && pl.up[rk];
            const busy = b.rs === rk, other = st.ents.some((e) => e.owner === me && e.cls === 'b' && e.rs === rk && e !== b);
            const why = have ? T('r_done') : busy ? T('r_busy', { p: Math.floor((b.rprog !== undefined ? b.rprog : b.rt / rs.time) * 100) }) : other ? T('r_elsewhere') : b.rs ? T('r_one') : pl.cand < rs.cost ? T('need_cand') : '';
            tile(s.x, s.y, BW, BH, T('r_' + rk), { icon: rk === 'atk' ? ico('sword', 10, TH.gold1) : heartIcon, sub: have ? '✓' : busy ? Math.floor((b.rprog !== undefined ? b.rprog : b.rt / rs.time) * 100) + '%' : String(rs.cost), subCol: have ? TH.mint : busy ? TH.gold1 : TH.pink, enabled: !why, why, size: 11, on: () => { if (issue({ t: 'research', bid: b.id, k: rk })) Sound.play('cmd'); } });
          }
        }
      } else if (b.kind === 'house') {
        txt(T('house_info'), GX + 4, y0 + 26, 14, TH.cream, 'left', 800);
      } else if (b.kind === 'tower') {
        txt(T('tower_info'), GX + 4, y0 + 26, 13, TH.cream, 'left', 700);
      }
      if (b.built && b.queue && b.queue.length) {
        const qy = y0 + 12 + BH + 8;
        b.queue.forEach((k, qi) => {
          const qx = GX + 4 + qi * 30;
          R.rrect(ctx, qx, qy, 26, 26, 8); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
          iconUnit(k, pl.fac, 7)(qx + 13, qy + 10);
          if (qi === 0) { const qp = b.qprog !== undefined ? b.qprog : b.qt / S.timeOf(pl.fac, k); ctx.fillStyle = TH.gold1; ctx.fillRect(qx, qy + 24, 26 * qp, 3); }
        });
      }
      const s1 = sl(6), s2 = sl(7);
      if (!b.built || (b.queue && b.queue.length) || b.rs) tile(s1.x, s1.y, BW, BH, b.built ? T('cancel_one') : T('cancel_build'), { size: 10, on: () => issue({ t: 'cancel', bid: b.id }) });
      tile(s2.x, s2.y, BW, BH, T('deselect'), { size: 10, on: () => selected.clear() });
      return;
    }

    const workers = mine.filter((u) => u.kind === 'worker');
    if (workers.length === mine.length) {
      ['house', 'barracks', 'workshop', 'tower', 'base', 'nest'].forEach((k, i) => {
        const bs = S.BUILDS[k], s = sl(i), bc = S.costOf(pl.fac, k);
        const lock = bs.needs && !S.hasBuilt(st, me, bs.needs);
        const why = lock ? T('need_barracks') : pl.cand < bc ? T('need_cand') : '';
        tile(s.x, s.y, BW, BH, R.NAMES[k], { icon: iconBld(k, pl.fac, k === 'base' ? 7 : 9), sub: String(bc), subCol: TH.pink, enabled: !why, why, size: 11, on: () => { placing = { kind: k }; ghost = null; Sound.play('select'); } });
      });
    } else {
      txt(T('tip_ground'), GX + 4, y0 + 24, 12, TH.cream, 'left', 700);
      txt(T('tip_enemy'), GX + 4, y0 + 42, 12, TH.cream, 'left', 700);
      const sc = sl(4), cheerLeft = pl.cheerAt !== undefined ? Math.max(0, Math.ceil(pl.cheerAt - st.time)) : (pl.cheerLeft || 0);
      tile(sc.x, sc.y, BW, BH, T('cheer'), { icon: (cx, cy) => R.star(ctx, cx, cy, 8, cheerLeft ? 'rgba(255,213,107,0.4)' : '#ffd56b'), sub: cheerLeft ? cheerLeft + T('sec') : T('cheer_ready'), subCol: cheerLeft ? TH.cream : TH.gold1, enabled: !cheerLeft, why: T('cheer_wait', { n: cheerLeft }), size: 11, on: () => { if (issue({ t: 'cheer', ids: mine.map((u) => u.id) })) Sound.play('built'); } });
      const s = sl(5);
      tile(s.x, s.y, BW, BH, T('to_base'), { size: 10, on: () => { const b = st.ents.find((e) => e.owner === me && e.kind === 'base'); if (b) { issue({ t: 'move', ids: mine.map((u) => u.id), x: b.x, y: b.y + (myTeam() === 0 ? -110 : 110) }); Sound.play('cmd'); } } });
    }
    const s6 = sl(6), s7 = sl(7);
    tile(s6.x, s6.y, BW, BH, T('stop'), { size: 11, on: () => { issue({ t: 'stop', ids: mine.map((u) => u.id) }); Sound.play('cmd'); } });
    tile(s7.x, s7.y, BW, BH, T('deselect'), { size: 10, on: () => selected.clear() });
  }
  function gx() { return GX + 4; }

  function selectList(list) {
    selected = new Set(list.map((e) => e.id));
    if (list.length) Sound.play('select');
  }

  function confirmBuild() {
    if (!placing || !ghost || !ghost.ok) return;
    const workers = Array.from(selected).map((id) => st.byId.get(id)).filter((e) => e && e.owner === me && e.kind === 'worker');
    if (issue({ t: 'build', ids: workers.map((w) => w.id), kind: placing.kind, x: ghost.x, y: ghost.y })) {
      Sound.play('cmd'); addFx('ping', ghost.x, ghost.y, { col: R.relCol(0) });
      placing = null; ghost = null;
    } else { Sound.play('deny'); say(T('cant_build'), '#ffb0b0'); }
  }

  // ---------- 결과 ----------
  const isWatchKind = (k) => k === 'watch' || k === 'spec';
  function drawResult() {
    if (st) R.drawWorld(ctx, st, view, { t: time, me, selected: new Set(), fx, ghost: null, font: UI.FONT, posOf: mode === 'guest' || mode === 'spec' ? posOf : null, lowfx: UI.quality === 'low' });
    ctx.fillStyle = 'rgba(14,10,36,0.72)'; ctx.fillRect(0, 0, SW, SH);
    const r = resultInfo;
    if (!r) return;
    const y = Math.max(safeTop + 30, SH * 0.14);
    const sn = since();
    const k = UI.ease.back(sn / 0.5);
    const happy = r.win && !r.spec, sad = !r.win && !r.spec && !r.lost && !r.oppLeft && !r.hostLeft;
    // 이기면 리본 뒤로 빛줄기가 빙글빙글, 지면 비가 톡톡
    if (happy && UI.quality !== 'low' && !M.set.calm) {
      ctx.save(); ctx.translate(SW / 2, y + 30); ctx.rotate(time * 0.35); ctx.globalAlpha = 0.22 * Math.min(1, sn / 0.6);
      const rl = 120 + 220 * UI.ease.out(sn / 0.8);
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-rl * 0.13, -rl); ctx.lineTo(rl * 0.13, -rl); ctx.closePath(); ctx.fillStyle = i & 1 ? '#ffe9a8' : '#ffd56b'; ctx.fill(); }
      ctx.restore();
    } else if (sad && UI.quality !== 'low' && !M.set.calm) {
      ctx.save(); ctx.strokeStyle = 'rgba(170,190,255,0.28)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 22; i++) { const q = (time * (0.55 + (i % 5) * 0.07) + i * 0.137) % 1, x = ((i * 97) % 100) / 100 * SW; ctx.beginPath(); ctx.moveTo(x, q * SH * 0.62 - 10); ctx.lineTo(x - 3, q * SH * 0.62 + 6); ctx.stroke(); }
      ctx.restore();
    }
    // 리본: 이기면 '뽕' 튀어나오고, 지면 위에서 내려와 대롱대롱
    ctx.save();
    if (sad) { const q = Math.min(1, sn / 0.55); ctx.translate(SW / 2, y + 30 - (1 - UI.ease.out(q)) * 120); ctx.rotate(Math.sin(sn * 5) * 0.09 * Math.max(0, 1 - sn / 2.2)); }
    else { ctx.translate(SW / 2, y + 30); ctx.scale(k, k); }
    const rc = r.win ? ['#fff0b8', '#ffcf5c', '#e39a2d'] : ['#e8e0ff', '#a99bdb', '#6a5aa8'];
    const rg = ctx.createLinearGradient(0, -26, 0, 26); rg.addColorStop(0, rc[0]); rg.addColorStop(0.5, rc[1]); rg.addColorStop(1, rc[2]);
    ctx.beginPath(); ctx.moveTo(-150, -24); ctx.lineTo(150, -24); ctx.lineTo(135, 0); ctx.lineTo(150, 24); ctx.lineTo(-150, 24); ctx.lineTo(-135, 0); ctx.closePath(); ctx.fillStyle = rg; ctx.fill();
    const title = r.hostLeft ? T('res_host_left') : r.lost ? T('res_drop') : r.oppLeft ? T('res_opp_left') : r.ended ? T('watch_ended') : isWatchKind(r.kind) ? T(r.winner === 0 ? 'team_a_won' : 'team_b_won') : r.win ? T('res_win') : T('res_lose');
    txt(title, 0, 1, r.lost || r.oppLeft ? 20 : 30, r.win ? '#4a2c06' : '#2a1a50', 'center', 900);
    ctx.restore();
    // 별 셋이 하나씩 '톡톡톡'
    if (r.win) for (let i = 0; i < 3; i++) {
      const order = [1, 0, 2][i], ks = UI.ease.back((sn - 0.35 - order * 0.16) / 0.3);
      if (ks <= 0) continue;
      if (!r.starPop) r.starPop = [0, 0, 0];
      if (!r.starPop[i] && ks > 0.5) { r.starPop[i] = 1; Sound.play('pop'); }
      R.star(ctx, SW / 2 + (i - 1) * 44, y - 18 - (i === 1 ? 10 : 0), (i === 1 ? 18 : 13) * ks, '#ffd56b', time * (i - 1) * 0.3);
    }
    // 카드
    const cy = y + 70, ch = 320;
    UI.glass(ctx, 24, cy, SW - 48, ch, 26, { solid: 'rgba(30,24,66,0.92)', border: r.win ? TH.gold1 : TH.line });
    // 우리 친구들: 이기면 차례로 폴짝폴짝 만세, 지면 눈물 글썽
    const crew = ['worker', 'soldier', 'shooter'], fac = r.p.fac;
    crew.forEach((kd, i) => {
      const ox = SW / 2 + (i - 1) * 62, pop = UI.ease.back((sn - 0.25 - i * 0.12) / 0.35);
      if (pop <= 0) return;
      let jy = 0, rot = 0, sq = 0;
      if (happy && !M.set.calm) { const ph = (time * 2.2 + i * 0.33) % 1; jy = -Math.max(0, Math.sin(ph * Math.PI * 2)) * 14; sq = ph > 0.5 ? Math.sin((ph - 0.5) * Math.PI * 2) * 0.08 : 0; }
      else if (sad) rot = Math.sin(time * 1.6 + i) * 0.05;
      ctx.save(); ctx.translate(ox, cy + 66 + jy); ctx.rotate(rot); ctx.scale(pop * (i === 1 ? 1 : 0.86), pop * (i === 1 ? 1 : 0.86));
      if (i === 2) ctx.scale(-1, 1);
      R.unitSprite(ctx, kd, fac, 26, time, { state: 'idle', seed: i, expr: happy ? 'joy' : sad ? 'sad' : '', squash: sq, noShadow: !!jy });
      ctx.restore();
      if (happy && jy < -10 && UI.quality !== 'low') R.star(ctx, ox + 18, cy + 40 + jy, 4, '#fff3a6', time * 4);
    });
    const tm = Math.floor(r.t);
    txt(T('res_time', { m: Math.floor(tm / 60), s: tm % 60 }), SW / 2, cy + 112, 13, TH.mute, 'center', 700);
    txt(T('res_stats', { k: r.p.killed, l: r.p.lost, c: Math.floor(r.p.mined) }), SW / 2, cy + 132, 12, TH.mute, 'center', 700, { maxW: SW - 80 });
    // 랭크 점수
    let ly = cy + 168;
    if (r.kind === 'rank' && !r.lost) {
      if (r.pending) { txt(T('rank_pending'), SW / 2, ly, 14, TH.gold1, 'center', 800); }
      else if (r.void) txt(T('rank_void'), SW / 2, ly, 12, TH.mute, 'center', 700, { maxW: SW - 80 });
      else if (r.err) txt(T('rank_err'), SW / 2, ly, 12, TH.red, 'center', 700);
      else if (r.delta !== null) {
        const kk = Math.min(1, (time - r.deltaAt) / 1.0);
        const shown = Math.round(r.scoreBefore + r.delta * UI.ease.out(kk));
        const ti = Rank.tierIndex(shown);
        UI.tierBadge(ctx, ti, SW / 2 - 70, ly + 4, 18, time);
        txt(String(shown), SW / 2 - 40, ly - 4, 24, TH.cream, 'left', 900);
        txt(`${r.delta > 0 ? '+' : ''}${r.delta}`, SW / 2 + 50, ly - 4, 18, r.delta > 0 ? TH.mint : TH.red, 'left', 900);
        UI.bar(ctx, SW / 2 - 40, ly + 16, 130, 7, Rank.tierProgress(shown), Rank.TIERS[ti].col, Rank.TIERS[ti].deep);
        if (r.tierUp && kk >= 1) txt(T('tier_up'), SW / 2, ly + 40, 16, TH.gold1, 'center', 900, { shadow: 'rgba(255,200,90,0.6)', blur: 12 });
        else if (r.tierDown && kk >= 1) txt(T('tier_down'), SW / 2, ly + 40, 13, TH.mute, 'center', 700);
      }
      ly += 58;
    } else if (r.kind === 'rank-bot') { txt(T('bot_no_rank'), SW / 2, ly, 12, TH.mute, 'center', 700); ly += 30; }
    // 보상
    if (r.coins || r.xp || r.gift) {
      const items = [[[r.coins ? T('coins_got', { n: Math.round(r.coins * UI.ease.out((sn - 0.6) / 0.9)) }) : '', r.xp ? T('xp_got', { n: r.xp }) : ''].filter(Boolean).join(' · '), TH.gold1]];
      if (r.gift) items.unshift(['🎁 ' + T('tut_gift', { n: r.gift.coins }), TH.pink]);
      if (r.passUp) items.push(['★ ' + T('pass_up', { n: Meta.passState().lv }), TH.lilac]);
      for (const m of r.missions || []) items.push(['✓ ' + T(m.key, { n: m.goal }), TH.lilac]);
      for (const a of r.achv || []) items.push(['★ ' + T('a_' + a.id), TH.gold0]);
      items.slice(0, r.kind === 'rank' ? 2 : 3).forEach(([s, c], i) => { const ka = Math.max(0, Math.min(1, (since() - 0.6 - i * 0.25) / 0.3)); ctx.globalAlpha = ka; txt(s, SW / 2, ly + i * 20, 12, c, 'center', 800, { maxW: SW - 80 }); ctx.globalAlpha = 1; });
    }
    const by = cy + ch - 70;
    const againKind = r.kind;
    btn(40, by, (SW - 90) / 2, 52, againKind === 'spec' ? T('watch_more') : T('again'), { style: 'gold', size: 16, on: async () => {
      if (againBusy) return;
      // 봇전 '다시 하기'만 전면 광고 규칙(ads.js onAgain)을 거쳐요
      if (window.Ads && window.Ads.onAgain && (againKind === 'bot' || againKind === 'free-bot')) {
        againBusy = true;
        try { await window.Ads.onAgain({ kind: againKind, size: r.size, online: r.online }); } catch (e) { /* 무시 */ }
        againBusy = false;
        if (screen !== 'result' || resultInfo !== r) return;
      }
      if (againKind === 'spec') { roomsTab = 'live'; go('rooms'); }
      else if (againKind === 'rank' || againKind === 'rank-bot') startOnline('rank', r.size);
      else if (againKind === 'free' || againKind === 'free-bot') startOnline('free', r.size);
      else if (againKind === 'friend') { go('home'); setTimeout(() => { friend = { code: '', input: '', err: '', waiting: false, size: r.size || 1, coop: false }; openSheet('friend'); }, 400); }
      else startBotMatch(botLevel, 'bot', null, lastSetup);
    } });
    btn(50 + (SW - 90) / 2, by, (SW - 90) / 2, 52, T('home'), { style: 'glass', size: 16, on: () => go('home') });
    // 재대결·다시보기·광고 보고 코인 2배 (카드 아래 한 줄)
    const extra = [];
    if ((r.kind === 'free' || r.kind === 'friend') && !r.lost && Net.open && Net.key) {
      const ri = rematchInfo || {};
      extra.push([ri.asked ? T('rematch_wait', { n: ri.n | 0, need: ri.need | 0 }) : T('rematch') + (ri.n ? ` ${ri.n}/${ri.need}` : ''), ri.asked ? 'glass' : 'sky', () => { if (rematchInfo && rematchInfo.asked) return; rematchInfo = Object.assign(rematchInfo || { n: 0, need: 0 }, { asked: true }); Net.raw({ t: 'rematch' }); Net.idle(); }, true, 'rematch']);
    }
    if ((r.kind === 'rank' || r.kind === 'free' || r.kind === 'friend') && !r.lost && Net.can() && r.roster && r.roster.some((x) => !x.me && !x.bot)) extra.push([T('add_friend'), 'pink', () => openSheet('addfriend', { roster: r.roster, sent: {} }), true, 'addfriend']);
    if (r.rep && Meta.hasReplay(r.rep)) extra.push([T('rep_watch'), 'glass', () => startReplay(r.rep), true, 'rep']);
    if (r.coins && window.Ads) extra.push([r.doubled ? T('ad_doubled') : T('ad_double'), 'glass', async () => { if (r.doubled) return; if (await window.Ads.show('rw_double')) { M.coins += r.coins; r.doubled = true; Meta.save(); Sound.play('coin'); say(T('coins_got', { n: r.coins }), TH.gold1); } }, !r.doubled && window.Ads.can('rw_double', { used: r.doubled }), 'ad']);
    const ry = cy + ch + 10;
    if (extra.length) {
      const ew = (SW - 48 - (extra.length - 1) * 8) / extra.length;
      extra.forEach(([lab, sty, on, en, id], i) => btn(24 + i * (ew + 8), ry, ew, 38, lab, { style: sty, size: 12, r: 16, enabled: en, why: T('ad_soon'), extra: { res: id }, on }));
    }
    drawTimeline(r, ry + (extra.length ? 48 : 2));
    drawTierUp(r);
  }

  // 등급이 오르면 화면 가운데에 새 배지가 '짠' (화면을 누르면 닫혀요)
  function drawTierUp(r) {
    if (!r.tierUp || r.tuDone || r.delta === null || r.delta === undefined) return;
    const tu = time - r.deltaAt - 1;
    if (tu < 0) return;
    if (tu > 3.2) { r.tuDone = true; return; }
    const fade = Math.min(1, tu / 0.25) * Math.min(1, (3.2 - tu) / 0.35);
    const ti = Rank.tierIndex(r.after), tier = Rank.TIERS[ti], old = Math.max(0, ti - 1);
    const cx = SW / 2, cy = SH * 0.42;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(10,6,30,0.78)'; ctx.fillRect(0, 0, SW, SH);
    if (UI.quality !== 'low' && !M.set.calm) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(time * 0.5); ctx.globalAlpha = fade * 0.3;
      for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -SW * 0.75); ctx.lineTo(22, -SW * 0.75); ctx.closePath(); ctx.fillStyle = i & 1 ? tier.col : '#ffffff'; ctx.fill(); }
      ctx.restore();
    }
    // 옛 배지는 작아지며 사라지고, 새 배지가 튀어나와요
    if (tu < 0.5) { const q = 1 - tu / 0.5; ctx.save(); ctx.globalAlpha = fade * q; UI.tierBadge(ctx, old, cx, cy, 44 * q + 8, time); ctx.restore(); }
    const kb = UI.ease.back((tu - 0.35) / 0.45);
    if (kb > 0) {
      ctx.save(); ctx.globalAlpha = fade * 0.5; R.circle(ctx, cx, cy, 70 * kb + Math.sin(time * 4) * 4, tier.col); ctx.restore();
      UI.tierBadge(ctx, ti, cx, cy, 52 * kb, time);
      for (let i = 0; i < 6; i++) { const a = time * 1.2 + i * Math.PI / 3, d = 96 * kb; R.star(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 7, i & 1 ? '#fff3a6' : tier.col, time * 2 + i); }
    }
    const kt = UI.ease.out((tu - 0.6) / 0.4);
    if (kt > 0) {
      ctx.globalAlpha = fade * kt;
      txt(T('tier_up'), cx, cy + 104 + (1 - kt) * 16, 26, TH.gold0, 'center', 900, { shadow: 'rgba(255,200,90,0.7)', blur: 16 });
      txt(I18N.lang === 'ko' ? tier.ko : tier.en, cx, cy + 138 + (1 - kt) * 16, 18, tier.col, 'center', 900);
    }
    ctx.restore();
    hot(0, 0, SW, SH, () => { r.tuDone = true; });
  }

  function drawTimeline(r, y0) {
    const tl = r.tl || [];
    const h = Math.min(150, SH - safeBot - 14 - y0);
    if (tl.length < 2 || h < 100) return;
    const ka = Math.max(0, Math.min(1, (since() - 0.4) / 0.4));
    ctx.save(); ctx.globalAlpha = ka;
    UI.glass(ctx, 24, y0, SW - 48, h, 22, { solid: 'rgba(30,24,66,0.88)', border: TH.line });
    txt(T('tl_title'), 42, y0 + 22, 13, TH.gold0, 'left', 900);
    const meI = r.me | 0, opI = 1 - meI;
    // 범례
    const tmG = (r.size | 0) > 1;
    R.circle(ctx, SW - 150, y0 + 21, 4, TH.mint); txt(T(tmG ? 'tl_us' : 'tl_me'), SW - 142, y0 + 22, 11, TH.cream, 'left', 700, { maxW: 50 });
    R.circle(ctx, SW - 92, y0 + 21, 4, TH.pink); txt(T(tmG ? 'tl_them' : 'tl_opp'), SW - 84, y0 + 22, 11, TH.cream, 'left', 700, { maxW: 50 });
    const gx = 50, gy = y0 + 38, gw = SW - 48 - 46, gh = h - 62;
    const tMax = Math.max(1, tl[tl.length - 1].t);
    let aMax = 4;
    for (const s of tl) aMax = Math.max(aMax, s.a[0], s.a[1]);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 2; i++) { const yy = gy + gh * i / 2; ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke(); }
    txt(String(aMax), gx - 6, gy + 4, 9, TH.dim, 'right', 700);
    txt('0', gx - 6, gy + gh + 3, 9, TH.dim, 'right', 700);
    const X = (t) => gx + gw * t / tMax, Y = (a) => gy + gh - gh * a / aMax;
    const reveal = Math.min(1, Math.max(0, (since() - 0.5) / 1.2));
    const upto = Math.max(2, Math.ceil(tl.length * reveal));
    for (const [idx, col] of [[opI, TH.pink], [meI, TH.mint]]) {
      ctx.beginPath();
      tl.slice(0, upto).forEach((s, i) => { const x = X(s.t), yy = Y(s.a[idx]); if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); });
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();
      const last = tl[upto - 1];
      R.circle(ctx, X(last.t), Y(last.a[idx]), 3.5, col);
    }
    // 아래 줄: 캔 별사탕 비교
    const fin = tl[tl.length - 1];
    txt(T(tmG ? 'tl_mined_team' : 'tl_mined', { a: fin.m[meI], b: fin.m[opI] }), gx + gw / 2, y0 + h - 10, 11, TH.mute, 'center', 700, { maxW: gw - 84 });
    const tm = Math.floor(tMax);
    txt(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}`, gx + gw, gy + gh + 12, 9, TH.dim, 'right', 700);
    ctx.restore();
  }

  // ---------- 아래에서 올라오는 창 ----------
  function drawSheet() {
    const s = sheet;
    const k = UI.ease.out((time - s.t0) / 0.28);
    ctx.fillStyle = `rgba(8,5,24,${0.6 * k})`; ctx.fillRect(0, 0, SW, SH);
    hot(0, 0, SW, SH, () => { if (s.name !== 'tutq' && s.name !== 'perm') closeSheet(); });
    const h = { legal: Math.min(SH - safeTop - safeBot - 40, 680), perm: 430, attend: 372, botpick: 560, friend: 440, avatar: 420, name: 230, tutq: 230, credits: 220, badge: 470, freesize: 230, player: 316, chatrules: 390, seasonrw: 500, ranksize: 260, invited: 220, invite: 440, unfriend: 210, clanmake: 440, clanedit: 440, clanview: 400, clanmem: 310, clanleave: 230, delme: 200, passbuy: Math.round(UI.sz(12) / 12 * 310), addfriend: 380 }[s.name] || 260;
    const y = SH - safeBot - h - 10 + (1 - k) * (h + 40);
    UI.glass(ctx, 10, y, SW - 20, h, 28, { solid: 'rgba(30,24,66,0.97)', border: 'rgba(255,213,107,0.5)' });
    R.rrect(ctx, SW / 2 - 22, y + 8, 44, 5, 3); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    hot(10, y, SW - 20, h, () => {}); // 창 안을 눌러도 닫히지 않게
    const P = { x: 26, y: y + 26, w: SW - 52 };
    if (s.name === 'attend') {
      const as = Meta.attendState();
      txt(T('attend_title'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      txt(T('attend_sub', { n: as.n + (as.can ? 1 : 0) }), SW / 2, P.y + 34, 12, TH.mute, 'center', 700);
      const bw = (P.w - 18) / 4, bh = 92;
      Meta.ATTEND.forEach((c, i) => {
        const row = i < 4 ? 0 : 1, col = i < 4 ? i : i - 4;
        const w = i === 6 ? bw * 2 + 6 : bw;
        const x = P.x + col * (bw + 6), yy = P.y + 52 + row * (bh + 8);
        const done = as.can ? as.idx : (as.n === 0 ? 0 : ((as.n - 1) % 7) + 1);
        const got = i < done;
        const today = as.can && i === as.idx;
        UI.glass(ctx, x, yy, w, bh, 16, { shadow: false, solid: today ? 'rgba(255,213,107,0.18)' : 'rgba(255,255,255,0.05)', border: today ? TH.gold1 : TH.line2, lw: today ? 2 : 1 });
        txt(T('attend_day', { n: i + 1 }), x + w / 2, yy + 16, 11, today ? TH.gold0 : TH.mute, 'center', 800);
        if (i === 6) { R.star(ctx, x + w / 2 - 46, yy + 50, 16, '#ffd56b', time * 0.6); UI.coin(ctx, x + w / 2 - 14, yy + 50, 11); }
        else UI.coin(ctx, x + w / 2, yy + 48, 11);
        txt(`+${c}`, x + w / 2 + (i === 6 ? 26 : 0), yy + (i === 6 ? 52 : 76), i === 6 ? 18 : 13, TH.gold1, 'center', 900);
        if (got) { ctx.fillStyle = 'rgba(14,10,36,0.55)'; R.rrect(ctx, x, yy, w, bh, 16); ctx.fill(); R.circle(ctx, x + w / 2, yy + 50, 15, TH.mint); txt('✓', x + w / 2, yy + 51, 16, '#0f3b2a', 'center', 900); }
      });
      const cy = P.y + 52 + 2 * (bh + 8) + 4;
      if (as.can) btn(P.x, cy, P.w, 50, T('attend_claim', { n: Meta.ATTEND[as.idx] }), { style: 'gold', size: 16, on: () => { const c = Meta.claimAttend(); if (c) { Sound.play('coin'); UI.burst(SW / 2, cy, 24, ['#ffd56b', '#fff3c0', '#ff9cc6']); say(T('coins_got', { n: c }), TH.gold1); } } });
      else btn(P.x, cy, P.w, 50, T('attend_tomorrow'), { style: 'glass', size: 14, on: () => closeSheet() });
    } else if (s.name === 'botpick') {
      // 봇전 준비: 인원 → 자리마다 난이도(눌러서 바꿔요) → 맵 → 시작
      const su = botSetupFromMeta();
      const LV = [['bot_easy', 'mint'], ['bot_normal', 'sky'], ['bot_hard', 'pink']];
      txt(T('bot_setup'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      txt(T('team_size'), P.x + 4, P.y + 38, 12, TH.mute, 'left', 800);
      const sw3 = (P.w - 12) / 3;
      [1, 2, 3].forEach((n, i) => {
        const on = su.size === n;
        btn(P.x + i * (sw3 + 6), P.y + 48, sw3, 40, `${n}${T('vs_n')}${n}`, { style: on ? 'gold' : 'glass', size: 15, r: 14, extra: { size: n }, on: () => { M.botSize = n; Meta.save(); } });
      });
      const seatTile = (x, y, w, lv, label, onTap, extra) => {
        const [key, sty] = LV[lv];
        btn(x, y, w, 56, '', { style: sty, r: 16, extra, on: onTap });
        const S2 = UI.STYLES[sty];
        txt(T(key), x + w / 2, y + 22, w > 90 ? 15 : 13, S2.fg, 'center', 900, { maxW: w - 8 });
        txt(label, x + w / 2, y + 42, 10, S2.fg, 'center', 700, { maxW: w - 8 });
      };
      const cyc = (arr, i) => { const a = (M[arr] || []).slice(); a[i] = ((a[i] | 0) + 1) % 3; M[arr] = a; Meta.save(); Sound.play('tap'); };
      const tw = (P.w - (su.size - 1) * 6) / su.size;
      // 우리 팀
      txt(T('team_us'), P.x + 4, P.y + 108, 12, '#8fd0ff', 'left', 800);
      txt(T('tap_level'), P.x + P.w - 4, P.y + 108, 10, TH.dim, 'right', 700);
      for (let i = 0; i < su.size; i++) {
        const x = P.x + i * (tw + 6), y = P.y + 118;
        if (i === 0 && !su.watch) {
          UI.glass(ctx, x, y, tw, 56, 16, { shadow: false, border: TH.gold1, lw: 2 });
          UI.avatar(ctx, M.av, x + (tw > 90 ? 26 : tw / 2), y + (tw > 90 ? 28 : 22), tw > 90 ? 17 : 14, M.frame, time);
          txt(M.name || T('me'), tw > 90 ? x + 50 : x + tw / 2, y + (tw > 90 ? 22 : 46), 13, TH.cream, tw > 90 ? 'left' : 'center', 900, { maxW: tw > 90 ? tw - 56 : tw - 8 });
          if (tw > 90) txt(facName(M.fac), x + 50, y + 40, 10, TH.gold1, 'left', 700, { maxW: tw - 56 });
        } else if (i === 0) seatTile(x, y, tw, su.me, 'Bot', () => { M.botMe = ((M.botMe | 0) + 1) % 3; Meta.save(); Sound.play('tap'); }, { seat: 'me' });
        else seatTile(x, y, tw, su.ally[i - 1] | 0, 'Bot', () => cyc('botAlly', i - 1), { seat: 'a' + i });
      }
      // 상대 팀
      txt(T('team_them'), P.x + 4, P.y + 194, 12, '#ff9cc6', 'left', 800);
      for (let i = 0; i < su.size; i++) seatTile(P.x + i * (tw + 6), P.y + 204, tw, su.foe[i] | 0, 'Bot', () => cyc('botFoe', i), { seat: 'f' + i });
      // 맵
      txt(T('pick_map'), P.x + 4, P.y + 280, 12, TH.mute, 'left', 800);
      const cw = (P.w - 18) / 4;
      [-1, 0, 1, 2].forEach((mi, i) => {
        const cx = P.x + i * (cw + 6), cy = P.y + 290, sel = (M.map | 0) === mi || (mi === -1 && !(M.map >= 0));
        btn(cx, cy, cw, 46, '', { style: sel ? 'gold' : 'glass', r: 14, extra: { map: mi }, on: () => { M.map = mi; Meta.save(); } });
        const col = mi < 0 ? null : R.THEMES ? R.THEMES[mi].base : '#bfe6a3';
        if (col) { R.circle(ctx, cx + cw / 2, cy + 15, 8, col); if (R.groundOf) { const gimg = R.groundOf(mi), e = R.EDGE || 0, gw = gimg.width, gh = gimg.height, fx = e / (S.W + e * 2) * gw, fy = e / (S.H + e * 2) * gh; ctx.save(); ctx.beginPath(); ctx.arc(cx + cw / 2, cy + 15, 8, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(gimg, fx + (gw - fx * 2) * 0.1, fy + (gh - fy * 2) * 0.38, (gw - fx * 2) * 0.8, (gh - fy * 2) * 0.24, cx + cw / 2 - 12, cy + 7, 24, 16); ctx.restore(); } ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx + cw / 2, cy + 15, 8, 0, Math.PI * 2); ctx.stroke(); }
        else txt('?', cx + cw / 2, cy + 16, 15, sel ? '#3a2004' : TH.cream, 'center', 900);
        txt2(mi < 0 ? T('map_random') : mapName(mi), cx + cw / 2, cy + 36, 10, sel ? '#3a2004' : TH.cream, 800, cw - 6);
      });
      // 관전
      const wy = P.y + 346;
      btn(P.x, wy, P.w, 40, '', { style: 'glass', r: 14, extra: { watch: 1 }, on: () => { M.botWatch = !M.botWatch; Meta.save(); Sound.play('tap'); } });
      R.rrect(ctx, P.x + 12, wy + 11, 18, 18, 5); ctx.fillStyle = su.watch ? TH.gold1 : 'rgba(255,255,255,0.12)'; ctx.fill();
      if (su.watch) txt('✓', P.x + 21, wy + 21, 13, '#3a2004', 'center', 900);
      txt(T('watch_mode'), P.x + 40, wy + 15, 12, TH.cream, 'left', 800, { maxW: P.w - 52 });
      txt(T('watch_d'), P.x + 40, wy + 30, 9, TH.dim, 'left', 700, { maxW: P.w - 52 });
      btn(P.x, P.y + 396, P.w, 52, T('start_battle'), { style: 'gold', size: 17, extra: { start: 1 }, on: () => { const setup = botSetupFromMeta(); M.level = setup.foe[0] | 0; Meta.save(); sheet = null; startBotMatch(M.level, 'bot', null, setup); } });
      const rec = `${T('rec_1v1')} · ${LV.map(([kk], i) => `${T(kk)} ${M.bot[i][0]}-${M.bot[i][1]}`).join(' · ')}`;
      txt(rec, SW / 2, P.y + 460, 10, TH.dim, 'center', 700, { maxW: P.w });
      txt(T('rec_team', { w: (M.team || [0, 0])[0], l: (M.team || [0, 0])[1] }), SW / 2, P.y + 460 + UI.sz(10) + 4, 10, TH.dim, 'center', 700, { maxW: P.w });
      btn(P.x + P.w / 2 - 90, P.y + 490, 180, 34, T('tutorial_again'), { style: 'glass', size: 12, on: () => { sheet = null; startBotMatch(0, 'tut'); } });
    } else if (s.name === 'friend') {
      // 친구 방: 인원·협동·목록 공개·비밀번호·관전 허용을 고르고 방을 열어요. 빈자리는 봇이 채워요
      txt(T('friend_title'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      if (friend.err) txt(friend.err, SW / 2, P.y + 32, 12, TH.pink, 'center', 700, { maxW: P.w });
      const room = friend.room;
      const keypad = (y0, onDigit, onBack, onOk) => {
        const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫', 'OK'];
        const kw = (P.w - 11 * 4) / 12;
        keys.forEach((kk, i) => btn(P.x + i * (kw + 4), y0, kw, 40, kk, { size: kk === 'OK' ? 10 : 14, r: 10, style: kk === 'OK' ? 'gold' : 'glass', enabled: Net.can(), why: T('friend_need_server'), on: () => { if (kk === '⌫') onBack(); else if (kk === 'OK') onOk(); else onDigit(kk); } }));
      };
      if (friend.waiting && friend.code) {
        Array.from(friend.code).forEach((c, i) => { const bx = SW / 2 - 110 + i * 56; UI.glass(ctx, bx, P.y + 48, 48, 62, 14, { shadow: false, border: TH.gold1 }); txt(c, bx + 24, P.y + 80, 32, TH.gold0, 'center', 900); });
        const size = room ? room.size : friend.size || 1, coop = room ? room.coop : !!friend.coop;
        const cap = coop ? size : size * 2, n = room ? room.n : 1;
        txt(`${size}${T('vs_n')}${size}${coop ? ' · ' + T('coop') : ''} · ${T('room_n', { n, cap })}`, SW / 2, P.y + 130, 13, TH.cream, 'center', 800);
        const names = room && room.names && room.names.length ? room.names : [M.name || T('me')];
        const nw = (P.w - 12) / 3;
        for (let i = 0; i < cap && i < 6; i++) {
          const x = P.x + (i % 3) * (nw + 6), yy = P.y + 146 + Math.floor(i / 3) * 34;
          const who = names[i];
          UI.glass(ctx, x, yy, nw, 28, 12, { shadow: false, solid: who ? 'rgba(255,213,107,0.14)' : 'rgba(255,255,255,0.04)', border: who ? TH.gold1 : TH.line2 });
          txt(who || T('seat_bot'), x + nw / 2, yy + 14.5, 11, who ? TH.cream : TH.dim, 'center', 800, { maxW: nw - 10 });
        }
        if (room && room.watching) {
          txt(T('watch_wait'), SW / 2, P.y + 230, 12, TH.sky, 'center', 800, { maxW: P.w });
          for (let i = 0; i < 3; i++) R.circle(ctx, SW / 2 - 16 + i * 16, P.y + 250, 3 + Math.max(0, Math.sin(time * 5 - i)) * 2, TH.sky);
          btn(P.x, P.y + 316, P.w, 46, T('cancel'), { size: 14, on: () => closeSheet() });
        } else {
          const host = !room || room.host;
          txt(host ? T('room_host_d') : T('room_guest_d'), SW / 2, P.y + 230, 11, TH.mute, 'center', 700, { maxW: P.w });
          for (let i = 0; i < 3; i++) R.circle(ctx, SW / 2 - 16 + i * 16, P.y + 248, 3 + Math.max(0, Math.sin(time * 5 - i)) * 2, TH.gold1);
          if (host && cap > 2) btn(P.x, P.y + 262, P.w, 46, T('room_start'), { style: 'gold', size: 15, enabled: n >= 2, why: T('room_need2'), on: () => Net.raw({ t: 'room', op: 'start' }) });
          const pwTxt = room && room.pw ? ` ${T('room_pw', { pw: room.pw })}` : '';
          btn(P.x, P.y + 316, (P.w - 10) / 2, 46, T('friend_share'), { style: host && cap > 2 ? 'glass' : 'gold', size: 14, on: () => shareText(`${T('title')} ${T('friend_code')}: ${friend.code}${pwTxt}`, friend.code) });
          btn(P.x + (P.w + 10) / 2, P.y + 316, (P.w - 10) / 2, 46, T('cancel'), { size: 14, on: () => closeSheet() });
          if (host) {
            btn(P.x, P.y + 370, (P.w - 10) / 2, 40, T('invite_friends'), { style: 'pink', size: 12, r: 14, on: () => { openSheet('invite', { sent: {} }); socNet({ t: 'friend', op: 'list' }); } });
            const info = [room && room.pw ? T('room_pw', { pw: room.pw }) : room && room.lock ? T('opt_pw') : '', room && room.pub ? T('opt_pub') : '', room && room.watch ? T('watchers_n', { n: room.w | 0 }) : ''].filter(Boolean).join(' · ');
            txt(info || T('room_private'), P.x + (P.w + 10) / 2 + (P.w - 10) / 4, P.y + 390, 11, room && room.pw ? TH.gold1 : TH.mute, 'center', 800, { maxW: (P.w - 10) / 2 });
          }
        }
      } else if (friend.needPw) {
        // 비밀번호 방: 숫자 4자리를 넣어요
        txt(T('pw_enter', { c: friend.needPw }), SW / 2, P.y + 52, 13, TH.cream, 'center', 800, { maxW: P.w });
        for (let i = 0; i < 4; i++) { const bx = SW / 2 - 98 + i * 50; UI.glass(ctx, bx, P.y + 72, 42, 50, 12, { shadow: false, border: i === friend.pwIn.length ? TH.gold1 : TH.line2 }); if (friend.pwIn[i]) R.circle(ctx, bx + 21, P.y + 97, 6, TH.gold0); }
        keypad(P.y + 140, (d) => { if (friend.pwIn.length < 4) friend.pwIn += d; }, () => { friend.pwIn = friend.pwIn.slice(0, -1); }, () => {
          if (friend.pwIn.length !== 4) return;
          friend.err = ''; friend.pwTried = true; const code = friend.needPw, pw = friend.pwIn;
          Net.ensure(() => Net.raw(friend.watchJoin ? { t: 'room', op: 'watch', code, pw } : { t: 'room', op: 'join', code, pw, v: VERSION }));
          friend.pwIn = '';
        });
        btn(P.x, P.y + 200, P.w, 44, T('back'), { size: 14, on: () => { friend.needPw = ''; friend.pwIn = ''; friend.err = ''; friend.watchJoin = false; } });
      } else {
        const sw3 = (P.w - 12) / 3;
        [1, 2, 3].forEach((n, i) => btn(P.x + i * (sw3 + 6), P.y + 44, sw3, 38, `${n}${T('vs_n')}${n}`, { style: (friend.size || 1) === n ? 'gold' : 'glass', size: 14, r: 14, extra: { fsize: n }, on: () => { friend.size = n; if (n === 1) friend.coop = false; } }));
        check(P.x, P.y + 88, !!friend.coop, T('coop_d'), '', { w: P.w, enabled: (friend.size || 1) > 1, why: T('coop_need_team'), extra: { coop: 1 }, on: () => { friend.coop = !friend.coop; Sound.play('tap'); } });
        // 방 설정: 목록에 공개 · 비밀번호 · 관전 허용
        const ow = (P.w - 12) / 3;
        [['pub', 'opt_pub'], ['lockPw', 'opt_pw'], ['watch', 'opt_watch']].forEach(([key, lab], i) => {
          const on = key === 'watch' ? friend.watch !== false : !!friend[key];
          btn(P.x + i * (ow + 6), P.y + 130, ow, 36, (on ? '✓ ' : '') + T(lab), { style: on ? 'gold' : 'glass', size: 11, r: 12, extra: { ropt: key }, on: () => {
            if (key === 'watch') friend.watch = friend.watch === false;
            else friend[key] = !friend[key];
            if (key === 'lockPw' && friend.lockPw) friend.pw = String(1000 + Math.floor(Math.random() * 9000));
          } });
        });
        btn(P.x, P.y + 174, P.w, 48, T('friend_create') + (friend.lockPw && friend.pw ? ` · ${T('room_pw', { pw: friend.pw })}` : ''), { style: 'gold', size: 15, enabled: Net.can(), why: T('friend_need_server'), on: () => {
          friend.err = ''; const size = friend.size || 1, coop = size > 1 && !!friend.coop;
          const o = { t: 'room', op: 'create', v: VERSION, size, coop, pub: !!friend.pub, watch: friend.watch !== false, pw: friend.lockPw ? friend.pw : '' };
          Net.ensure(() => Net.raw(o));
        } });
        txt(T('friend_enter'), SW / 2, P.y + 236, 12, TH.mute, 'center', 700);
        for (let i = 0; i < 4; i++) { const bx = SW / 2 - 98 + i * 50; UI.glass(ctx, bx, P.y + 248, 42, 46, 12, { shadow: false, border: i === friend.input.length ? TH.gold1 : TH.line2 }); txt(friend.input[i] || '', bx + 21, P.y + 271, 24, TH.cream, 'center', 900); }
        keypad(P.y + 304, (d) => { if (friend.input.length < 4) friend.input += d; }, () => { friend.input = friend.input.slice(0, -1); }, () => {
          if (friend.input.length !== 4) return;
          friend.err = ''; const code = friend.input; friend.lastCode = code;
          Net.ensure(() => Net.raw({ t: 'room', op: 'join', code, v: VERSION }));
        });
        btn(P.x, P.y + 354, (P.w - 10) / 2, 44, T('rooms_live'), { style: 'sky', size: 13, on: () => { sheet = null; roomsTab = 'rooms'; go('rooms'); } });
        btn(P.x + (P.w + 10) / 2, P.y + 354, (P.w - 10) / 2, 44, T('close'), { size: 14, on: () => closeSheet() });
      }
    } else if (s.name === 'ranksize') {
      txt(T('mode_rank'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      txt(T('rank_size_d'), SW / 2, P.y + 34, 11, TH.mute, 'center', 700, { maxW: P.w });
      const sw3 = (P.w - 12) / 3;
      [1, 2, 3].forEach((n, i) => btn(P.x + i * (sw3 + 6), P.y + 54, sw3, 72, `${n}${T('vs_n')}${n}`, { style: i === 0 ? 'gold' : 'sky', size: 19, r: 16, sub: `${T('score')} ${n === 1 ? myScore() : myTScore()}`, extra: { rsize: n }, on: () => { sheet = null; rankSize = n; startOnline('rank', n); } }));
      UI.wrap(ctx, T('rank_team_d'), SW / 2, P.y + 146, P.w - 10, 11, TH.dim, 15, 'center', 700);
      btn(P.x, P.y + 182, P.w, 44, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'invited') {
      const d = s.data;
      UI.avatar(ctx, (d.from && d.from.av) | 0, SW / 2, P.y + 30, 24, '', time);
      txt(T('invite_t', { n: (d.from && d.from.name) || '?' }), SW / 2, P.y + 72, 15, TH.cream, 'center', 900, { maxW: P.w });
      txt(`${d.size || 1}${T('vs_n')}${d.size || 1}${d.coop ? ' · ' + T('coop') : ''}`, SW / 2, P.y + 94, 12, TH.gold1, 'center', 800);
      btn(P.x, P.y + 116, (P.w - 10) / 2, 50, T('decline'), { size: 14, on: () => { sheet = null; } });
      btn(P.x + (P.w + 10) / 2, P.y + 116, (P.w - 10) / 2, 50, T('join'), { style: 'gold', size: 15, on: () => {
        const code = String(d.code || '');
        friend = { code: '', input: code, err: '', waiting: false, size: d.size || 1, coop: !!d.coop, lastCode: code };
        sheet = null; openSheet('friend');
        Net.ensure(() => Net.raw({ t: 'room', op: 'join', code, v: VERSION }));
      } });
    } else if (s.name === 'invite') {
      txt(T('invite_friends'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      const fl = (soc.friends || []).filter((f) => f.on).sort((a, b) => (a.game ? 1 : 0) - (b.game ? 1 : 0));
      if (!soc.friends) txt(T('lb_loading'), SW / 2, P.y + 90, 13, TH.mute, 'center', 700);
      else if (!fl.length) UI.wrap(ctx, T('invite_none'), SW / 2, P.y + 80, P.w - 20, 12, TH.mute, 17, 'center', 700);
      fl.slice(0, 6).forEach((f, i) => {
        const yy = P.y + 34 + i * 52;
        UI.glass(ctx, P.x, yy, P.w, 46, 14, { shadow: false });
        UI.avatar(ctx, f.av | 0, P.x + 24, yy + 23, 15, '', time);
        txt(f.name || '?', P.x + 46, yy + 17, 13, TH.cream, 'left', 800, { maxW: P.w - 140 });
        txt(f.game ? T('f_ingame') : T('f_online'), P.x + 46, yy + 33, 10, f.game ? TH.gold1 : TH.mint, 'left', 700);
        const sent = s.data.sent && s.data.sent[f.id];
        btn(P.x + P.w - 82, yy + 8, 74, 30, sent ? T('invite_sent') : T('invite'), { style: sent ? 'glass' : 'pink', size: 12, r: 12, enabled: !f.game && !sent, why: f.game ? T('f_ingame') : '', extra: { inv: f.id }, on: () => { socNet({ t: 'friend', op: 'invite', id: f.id }); s.data.sent[f.id] = true; } });
      });
      btn(P.x, P.y + 354, P.w, 44, T('back'), { size: 14, on: () => { openSheet('friend'); } });
    } else if (s.name === 'unfriend') {
      const f = s.data.f || {};
      txt(T('unfriend_q', { n: f.name || '?' }), SW / 2, P.y + 30, 15, TH.cream, 'center', 900, { maxW: P.w });
      txt(T('unfriend_d'), SW / 2, P.y + 56, 11, TH.mute, 'center', 700, { maxW: P.w });
      btn(P.x, P.y + 84, (P.w - 10) / 2, 48, T('cancel'), { size: 14, on: () => closeSheet() });
      btn(P.x + (P.w + 10) / 2, P.y + 84, (P.w - 10) / 2, 48, T('unfriend'), { style: 'danger', size: 14, on: () => { socNet({ t: 'friend', op: 'remove', id: f.id }); sheet = null; } });
    } else if (s.name === 'addfriend') {
      txt(T('add_friend_t'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      const people = (s.data.roster || []).filter((r) => r && !r.me && !r.bot);
      if (!people.length) txt(T('add_friend_none'), SW / 2, P.y + 80, 12, TH.mute, 'center', 700);
      people.slice(0, 5).forEach((r, i) => {
        const yy = P.y + 34 + i * 50;
        UI.glass(ctx, P.x, yy, P.w, 44, 14, { shadow: false });
        UI.avatar(ctx, r.av | 0, P.x + 24, yy + 22, 14, '', time);
        txt(r.name || '?', P.x + 46, yy + 22.5, 13, TH.cream, 'left', 800, { maxW: P.w - 150 });
        const sent = s.data.sent[r.seat];
        btn(P.x + P.w - 96, yy + 7, 88, 30, sent ? T('fok_sent_s') : T('add_friend'), { style: sent ? 'glass' : 'pink', size: 11, r: 12, enabled: !sent, extra: { addseat: r.seat }, on: () => { socNet({ t: 'friend', op: 'addseat', seat: r.seat }); s.data.sent[r.seat] = true; } });
      });
      btn(P.x, P.y + 300, P.w, 44, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'clanmake' || s.name === 'clanedit') {
      const d = s.data, make = s.name === 'clanmake';
      txt(T(make ? 'clan_make' : 'clan_manage'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      let yy = P.y + 34;
      if (make) {
        fieldAt('cname', P.x, yy, P.w - 112, 42, { max: 12, ph: T('clan_name_ph') });
        fieldAt('ctag', P.x + P.w - 104, yy, 104, 42, { max: 4, ph: T('clan_tag_ph') });
      } else {
        fieldAt('cdesc', P.x, yy, P.w, 42, { max: 40, ph: T('clan_desc_ph') });
        if (!d.init) { fieldSet('cdesc', d.desc || ''); d.init = true; }
      }
      yy += 52;
      txt(T('clan_mark'), P.x + 4, yy + 6, 11, TH.mute, 'left', 800); yy += 16;
      const mw = (P.w - 5 * 6) / 6;
      for (let i = 0; i < 12; i++) {
        const x = P.x + (i % 6) * (mw + 6), y2 = yy + Math.floor(i / 6) * (mw + 6), sel = d.mark === i;
        UI.glass(ctx, x, y2, mw, mw, 12, { shadow: false, border: sel ? TH.gold1 : TH.line2, lw: sel ? 2 : 1, solid: sel ? 'rgba(255,213,107,0.18)' : undefined });
        UI.clanMark(ctx, i, x + mw / 2, y2 + mw / 2, mw * 0.32);
        hot(x, y2, mw, mw, () => { d.mark = i; Sound.play('tap'); });
      }
      yy += 2 * (mw + 6) + 4;
      check(P.x, yy, !!d.open, T('clan_open_t'), T('clan_open_d'), { w: P.w, extra: { copen: 1 }, on: () => { d.open = !d.open; } });
      yy += 52;
      txt(T('clan_min'), P.x + 4, yy + 6, 11, TH.mute, 'left', 800); yy += 16;
      const MINS = [0, 1100, 1300, 1500], qw = (P.w - 18) / 4;
      MINS.forEach((v, i) => btn(P.x + i * (qw + 6), yy, qw, 32, v ? v + '+' : T('clan_min_none'), { style: (d.min | 0) === v ? 'gold' : 'glass', size: 11, r: 12, extra: { cmin: v }, on: () => { d.min = v; } }));
      yy += 44;
      btn(P.x, yy, (P.w - 10) / 2, 48, T('cancel'), { size: 14, on: () => closeSheet() });
      btn(P.x + (P.w + 10) / 2, yy, (P.w - 10) / 2, 48, T(make ? 'clan_make_go' : 'save'), { style: 'gold', size: 14, extra: { csave: 1 }, on: () => {
        if (make) {
          const name = fieldVal('cname'), tag = fieldVal('ctag');
          if (Array.from(name).length < 2) { say(T('cerr_name'), '#ffb0b0'); Sound.play('deny'); return; }
          if (Array.from(tag.replace(/[^0-9A-Za-z가-힣]/g, '')).length < 2) { say(T('cerr_tag'), '#ffb0b0'); Sound.play('deny'); return; }
          if (window.Profanity && (!window.Profanity.okName(name) || !window.Profanity.okName(tag))) { say(T('cerr_bad'), '#ffb0b0'); Sound.play('deny'); return; }
          socNet({ t: 'clan', op: 'create', name, tag, mark: d.mark, open: !!d.open, min: d.min | 0 }); blurFields();
        } else {
          const desc = fieldVal('cdesc');
          if (desc && window.Profanity && !window.Profanity.check(desc).ok) { say(T('cerr_bad'), '#ffb0b0'); Sound.play('deny'); return; }
          socNet({ t: 'clan', op: 'edit', open: !!d.open, min: d.min | 0, mark: d.mark, desc }); sheet = null; say(T('saved'), TH.mint);
        }
      } });
    } else if (s.name === 'clanview') {
      const c = s.data.c;
      if (!c) txt(T('lb_loading'), SW / 2, P.y + 90, 13, TH.mute, 'center', 700);
      else {
        UI.clanMark(ctx, c.mark | 0, SW / 2, P.y + 34, 26);
        txt(`${c.name} [${c.tag}]`, SW / 2, P.y + 80, 17, TH.cream, 'center', 900, { maxW: P.w });
        txt(`${T('clan_mem_n', { n: c.n | 0, max: c.max | 0 })} · ${T('clan_pts')} ${c.pts | 0} · ${c.rank ? T('rank_n', { n: c.rank }) : T('lb_out')}`, SW / 2, P.y + 102, 11, TH.gold1, 'center', 800, { maxW: P.w });
        txt(`${c.open ? T('clan_open') : T('clan_closed')}${c.min ? ' · ' + T('clan_min_n', { n: c.min }) : ''}`, SW / 2, P.y + 120, 11, TH.mute, 'center', 700);
        let yy = P.y + 136;
        if (c.desc) yy += UI.wrap(ctx, c.desc, SW / 2, yy + 6, P.w - 20, 11, TH.cream, 15, 'center', 700) * 15 + 6;
        (c.members || []).slice(0, 5).forEach((mm, i) => {
          const ry = yy + i * 24;
          txt(`${T('role_' + mm.role)} · ${mm.name}`, P.x + 10, ry + 10, 11, mm.role === 'member' ? TH.mute : TH.gold1, 'left', 800, { maxW: P.w - 80 });
          txt(String(mm.pts | 0), P.x + P.w - 10, ry + 10, 11, TH.gold0, 'right', 800);
        });
      }
      const by = P.y + 300;
      btn(P.x, by, (P.w - 10) / 2, 48, T('close'), { size: 14, on: () => closeSheet() });
      if (c) {
        const lab = soc.clan ? T('clan_in_other') : s.data.asked ? T('clan_asked_s') : c.open ? T('clan_join') : T('clan_ask');
        btn(P.x + (P.w + 10) / 2, by, (P.w - 10) / 2, 48, lab, { style: 'gold', size: 14, enabled: !soc.clan && !s.data.asked && (c.n | 0) < (c.max | 0), why: soc.clan ? T('cerr_inclan') : s.data.asked ? T('clan_asked') : T('cerr_full'), extra: { cjoin: c.id }, on: () => socNet({ t: 'clan', op: 'join', id: c.id }) });
      }
    } else if (s.name === 'clanmem') {
      const mm = s.data.m, c = soc.clan;
      if (!c || !mm) { sheet = null; return; }
      UI.avatar(ctx, mm.av | 0, SW / 2, P.y + 30, 24, '', time);
      txt(mm.name || '?', SW / 2, P.y + 70, 16, TH.cream, 'center', 900);
      txt(`${T('role_' + mm.role)} · ${T('clan_pts')} ${mm.pts | 0}`, SW / 2, P.y + 90, 11, TH.gold1, 'center', 800);
      let yy = P.y + 108;
      if (c.role === 'leader') {
        btn(P.x, yy, (P.w - 10) / 2, 44, mm.role === 'elder' ? T('role_to_member') : T('role_to_elder'), { size: 12, on: () => { socNet({ t: 'clan', op: 'role', id: mm.id }); sheet = null; } });
        btn(P.x + (P.w + 10) / 2, yy, (P.w - 10) / 2, 44, s.data.lead ? T('lead_sure') : T('lead_give'), { style: s.data.lead ? 'danger' : 'glass', size: 12, on: () => { if (!s.data.lead) { s.data.lead = true; return; } socNet({ t: 'clan', op: 'role', id: mm.id, lead: true }); sheet = null; } });
        yy += 52;
      }
      btn(P.x, yy, P.w, 44, s.data.kick ? T('kick_sure') : T('kick'), { style: 'danger', size: 13, on: () => { if (!s.data.kick) { s.data.kick = true; return; } socNet({ t: 'clan', op: 'kick', id: mm.id }); sheet = null; } });
      btn(P.x, yy + 52, P.w, 44, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'clanleave') {
      const c = soc.clan;
      if (!c) { sheet = null; return; }
      txt(T('clan_leave_q', { n: c.name }), SW / 2, P.y + 30, 15, TH.cream, 'center', 900, { maxW: P.w });
      UI.wrap(ctx, T(c.role === 'leader' ? ((c.n | 0) > 1 ? 'clan_leave_lead' : 'clan_leave_last') : 'clan_leave_d'), SW / 2, P.y + 58, P.w - 10, 11, TH.mute, 15, 'center', 700);
      btn(P.x, P.y + 100, (P.w - 10) / 2, 48, T('cancel'), { size: 14, on: () => closeSheet() });
      btn(P.x + (P.w + 10) / 2, P.y + 100, (P.w - 10) / 2, 48, T('clan_leave'), { style: 'danger', size: 14, on: () => { socNet({ t: 'clan', op: 'leave' }); sheet = null; } });
    } else if (s.name === 'delme') {
      // 서버에 저장된 내 기록(이름·전적·친구·클랜·채팅)을 지워요
      txt(T('delme_q'), SW / 2, P.y + 26, 15, TH.cream, 'center', 900, { maxW: P.w });
      UI.wrap(ctx, T('delme_d'), SW / 2, P.y + 54, P.w - 10, 11, TH.mute, 15, 'center', 700);
      btn(P.x, P.y + 100, (P.w - 10) / 2, 48, T('cancel'), { size: 14, on: () => closeSheet() });
      btn(P.x + (P.w + 10) / 2, P.y + 100, (P.w - 10) / 2, 48, T('delme_go'), { style: 'danger', size: 14, on: () => { sheet = null; socNet({ t: 'delete_me' }); } });
    } else if (s.name === 'passbuy') {
      // 프리미엄 패스: 결제는 출시 때 연결해요 (지금은 안내만)
      txt(T('pass_prem'), SW / 2, P.y + 10, 18, TH.lilac, 'center', 900);
      let ly = P.y + 40;
      const lh1 = Math.round(UI.sz(12) * 1.35), lh2 = Math.round(UI.sz(11) * 1.35);
      for (let i = 1; i <= 3; i++) { R.star(ctx, P.x + 12, ly + 8, 5, TH.lilac); ly += UI.wrap(ctx, T('passbuy_' + i), P.x + 26, ly + 8, P.w - 34, 12, TH.cream, lh1, 'left', 700) * lh1 + 8; }
      UI.wrap(ctx, T('passbuy_soon'), SW / 2, ly + 10, P.w - 20, 11, TH.dim, lh2, 'center', 700);
      btn(P.x, P.y + Math.round(UI.sz(12) / 12 * 310) - 84, P.w, 46, T('close'), { style: 'gold', size: 14, on: () => closeSheet() });
    } else if (s.name === 'freesize') {
      txt(T('mode_free'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      txt(T('free_size_d'), SW / 2, P.y + 34, 11, TH.mute, 'center', 700, { maxW: P.w });
      const sw3 = (P.w - 12) / 3;
      [1, 2, 3].forEach((n, i) => btn(P.x + i * (sw3 + 6), P.y + 54, sw3, 66, `${n}${T('vs_n')}${n}`, { style: i === 0 ? 'gold' : 'sky', size: 19, r: 16, extra: { size: n }, on: () => { sheet = null; startOnline('free', n); } }));
      btn(P.x, P.y + 136, P.w, 44, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'badge') {
      // 대표 배지: 받은 업적 하나를 프로필에 걸어요
      txt(T('badge_pick'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      const got = Meta.ACHV.filter((a) => M.achv[a.id]);
      if (!got.length) UI.wrap(ctx, T('badge_none'), SW / 2, P.y + 90, P.w - 20, 13, TH.mute, 18, 'center', 700);
      const cw = (P.w - 12) / 3;
      got.slice(0, 24).forEach((a, i) => {
        const x = P.x + (i % 3) * (cw + 6), yy = P.y + 36 + Math.floor(i / 3) * 40, on = M.badge === a.id;
        btn(x, yy, cw, 34, '★ ' + T('a_' + a.id), { style: on ? 'gold' : 'glass', size: 10, r: 12, extra: { badge: a.id }, on: () => { Meta.setBadge(a.id); Sound.play('select'); } });
      });
      btn(P.x, P.y + 384, (P.w - 10) / 2, 46, T('badge_off'), { size: 13, on: () => { Meta.setBadge(''); Sound.play('tap'); } });
      btn(P.x + (P.w + 10) / 2, P.y + 384, (P.w - 10) / 2, 46, T('close'), { style: 'gold', size: 14, on: () => closeSheet() });
    } else if (s.name === 'player') {
      // 상대 가리기·신고 (채팅 줄을 누르면 열려요)
      const cm = s.data.clan || null;
      const seat = s.data.seat | 0, r = cm ? { pid: cm.pid, name: cm.name, av: 0 } : roster && roster[seat];
      if (!r) { sheet = null; return; }
      UI.avatar(ctx, r.av | 0, SW / 2, P.y + 30, 24, '', time);
      txt(r.name || '?', SW / 2, P.y + 70, 16, TH.cream, 'center', 900);
      const blocked = cm ? (M.blocked || []).includes(r.pid) : isBlocked(seat);
      btn(P.x, P.y + 88, P.w, 46, blocked ? T('unblock') : T('block'), { size: 14, enabled: !!r.pid, why: T('block_need_id'), on: () => {
        const pid = r.pid; M.blocked = (M.blocked || []).filter((x) => x !== pid); if (!blocked) M.blocked.push(pid);
        if (!blocked && !cm) chatLog = chatLog.filter((c) => c.seat !== seat);
        Meta.save(); say(T(blocked ? 'unblocked' : 'blocked_ok', { n: r.name }), TH.mint); sheet = null;
      } });
      txt(T('report_why'), SW / 2, P.y + 152, 12, TH.mute, 'center', 700);
      const RW = [['bad', 'rep_bad'], ['spam', 'rep_spam'], ['name', 'rep_name'], ['grief', 'rep_grief']];
      const rw = (P.w - 18) / 4;
      RW.forEach(([w, k], i) => btn(P.x + i * (rw + 6), P.y + 164, rw, 42, T(k), { size: 11, r: 12, style: 'danger', extra: { report: w }, on: () => { if (cm) socNet({ t: 'clan', op: 'report', id: r.pid, why: w }); else Net.raw({ t: 'report', seat, why: w }); sheet = null; } }));
      txt(T('report_d'), SW / 2, P.y + 222, 10, TH.dim, 'center', 700, { maxW: P.w });
      btn(P.x, P.y + 236, P.w, 44, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'chatrules') {
      txt(T('chat_rules_t'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      let ly = P.y + 38;
      for (let i = 1; i <= 5; i++) { R.star(ctx, P.x + 10, ly + 8, 5, TH.gold1); ly += UI.wrap(ctx, T('chat_rule' + i), P.x + 24, ly + 8, P.w - 30, 12, TH.cream, 16, 'left', 700) * 16 + 8; }
      if (s.data.view) btn(P.x, P.y + 304, P.w, 46, T('close'), { style: 'gold', size: 14, on: () => closeSheet() });
      else {
        btn(P.x, P.y + 304, (P.w - 10) / 2, 46, T('cancel'), { size: 14, on: () => closeSheet() });
        btn(P.x + (P.w + 10) / 2, P.y + 304, (P.w - 10) / 2, 46, T('chat_agree'), { style: 'gold', size: 14, on: () => { M.chatRulesOk = true; Meta.save(); sheet = null; if (screen === 'play' && isOnline()) { chatOpen = true; chatUnread = 0; } } });
      }
    } else if (s.name === 'seasonrw') {
      // 시즌 보상: 시즌이 끝날 때 도달한 단계만큼 코인을 받아요
      const sl = seasonLeft(), cur = Rank.tierIndex(myScore());
      txt(T('season_rw_t'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      txt(`${T('season', { m: sl.se.m, mn: T.month(sl.se.m) })} · ${sl.text}`, SW / 2, P.y + 32, 11, TH.gold1, 'center', 800);
      Rank.TIERS.forEach((tr, i) => {
        const yy = P.y + 46 + i * 38, on = i === cur && !!M.rank;
        UI.glass(ctx, P.x, yy, P.w, 32, 12, { shadow: false, solid: on ? 'rgba(255,213,107,0.16)' : 'rgba(255,255,255,0.04)', border: on ? TH.gold1 : TH.line2 });
        UI.tierBadge(ctx, i, P.x + 20, yy + 16, 9, time, { flat: true, shine: false });
        txt(I18N.lang === 'ko' ? tr.ko : tr.en, P.x + 38, yy + 16.5, 13, TH.cream, 'left', 800);
        txt(`${tr.min}+`, P.x + 120, yy + 16.5, 10, TH.dim, 'left', 700);
        if (on) txt(T('now_here'), P.x + 170, yy + 16.5, 10, TH.gold1, 'left', 900);
        UI.coin(ctx, P.x + P.w - 64, yy + 16, 7);
        txt(String(Meta.SEASON_COINS[i]), P.x + P.w - 52, yy + 16.5, 13, TH.gold1, 'left', 900);
      });
      const by = P.y + 46 + Rank.TIERS.length * 38 + 4;
      txt(M.rank ? T('season_rw_d') : T('season_rw_none'), SW / 2, by + 8, 10, TH.mute, 'center', 700, { maxW: P.w });
      btn(P.x, by + 22, P.w, 40, T('ad_season'), { size: 12, r: 14, enabled: !M.seasonBoost && !!(window.Ads && window.Ads.can('rw_season')), why: T('ad_soon'), on: async () => { if (window.Ads && await window.Ads.show('rw_season')) { M.seasonBoost = true; Meta.save(); say(T('ad_season_ok'), TH.gold1); } } });
      btn(P.x, by + 70, P.w, 42, T('close'), { style: 'gold', size: 14, on: () => closeSheet() });
    } else if (s.name === 'avatar') {
      txt(T('avatar'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      for (let a = 0; a < Rank.AVATARS; a++) {
        const cx = P.x + 28 + (a % 6) * ((P.w - 56) / 5), cy = P.y + 74 + Math.floor(a / 6) * 92;
        const own = M.ownedAv.includes(a), sel = M.av === a;
        if (sel) { ctx.save(); ctx.shadowColor = TH.gold1; ctx.shadowBlur = 16; R.circle(ctx, cx, cy, 28, 'rgba(255,213,107,0.25)'); ctx.restore(); }
        UI.avatar(ctx, a, cx, cy, 24, sel ? M.frame : '', time, { lock: !own });
        if (!own) coinTag(cx, cy + 36, String(Meta.AV_PRICE[a]), 10, TH.gold1, 5);
        hot(cx - 28, cy - 28, 56, 74, () => { if (own) { M.av = a; Meta.save(); Net.refreshMe(); Sound.play('select'); UI.burst(cx, cy, 10, ['#ffd56b', '#ffffff']); } else { sheet = null; shopTab = 'deco'; decoSub = 'av'; go('shop'); } });
      }
      btn(P.x, P.y + 340, P.w, 46, T('close'), { size: 14, on: () => closeSheet() });
    } else if (s.name === 'name') {
      txt(T('nickname'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      nameField(P.x + 20, P.y + 40, P.w - 40, 50);
      txt(T('name_rule'), SW / 2, P.y + 106, 11, TH.dim, 'center', 700);
      btn(P.x, P.y + 130, (P.w - 10) / 2, 50, T('cancel'), { size: 15, on: () => closeSheet() });
      btn(P.x + (P.w + 10) / 2, P.y + 130, (P.w - 10) / 2, 50, T('save'), { style: 'gold', size: 15, on: () => { const n = readName(); if (!n) { say(T('name_bad'), '#ffb0b0'); Sound.play('deny'); return; } M.name = n; Meta.save(); closeSheet(); Net.close(); Net.refreshMe(); } });
    } else if (s.name === 'tutq') {
      ctx.save(); ctx.translate(SW / 2, P.y + 34); R.critter(ctx, M.fac, 22, Math.sin(time * 2) > 0.95); ctx.restore();
      UI.wrap(ctx, T('tut_q'), SW / 2, P.y + 82, P.w - 20, 15, TH.cream, 20, 'center', 800);
      btn(P.x, P.y + 130, (P.w - 10) / 2, 52, T('tut_no'), { size: 15, on: () => { sheet = null; } });
      btn(P.x + (P.w + 10) / 2, P.y + 130, (P.w - 10) / 2, 52, T('tut_yes'), { style: 'gold', size: 15, on: () => { sheet = null; startBotMatch(0, 'tut'); } });
    } else if (s.name === 'legal') {
      // 약관·개인정보처리방침: 화면에 맞게 쪽을 나눠 보여 줘요
      const L = (window.LEGAL && (window.LEGAL[I18N.lang] || window.LEGAL.ko)) || null, doc = L && L[s.data.doc];
      const hh = Math.min(SH - safeTop - safeBot - 40, 680);
      if (!doc) { txt(T('soon'), SW / 2, P.y + 40, 14, TH.mute, 'center', 800); btn(P.x, P.y + hh - 84, P.w, 46, T('close'), { size: 14, on: () => closeSheet() }); return; }
      txt(doc.title, SW / 2, P.y + 10, 18, TH.gold0, 'center', 900, { maxW: P.w });
      txt(doc.when, SW / 2, P.y + 32, 11, TH.mute, 'center', 700, { maxW: P.w });
      const top = P.y + 70, bottom = P.y + hh - 96, tw = P.w - 8;
      if (!s.data.pages || s.data.pw !== tw || s.data.ph !== bottom - top || s.data.ts !== UI.sz(12)) {
        // 한 쪽에 들어가는 만큼 절을 담아요 (너무 긴 절은 혼자 한 쪽)
        const pages = [[]]; let used = 0;
        doc.body.forEach(([hd, tx]) => { const need = UI.sz(13) + 12 + lineCount(tx, 12, tw) * Math.round(UI.sz(12) * 1.5) + 14; if (used + need > bottom - top && pages[pages.length - 1].length) { pages.push([]); used = 0; } pages[pages.length - 1].push([hd, tx]); used += need; });
        s.data.pages = pages; s.data.ts = UI.sz(12); s.data.pw = tw; s.data.ph = bottom - top; s.data.pg = Math.min(s.data.pg || 0, pages.length - 1);
      }
      const pg = s.data.pg || 0, pages = s.data.pages;
      ctx.save(); ctx.beginPath(); ctx.rect(P.x - 4, top - 4, P.w + 8, bottom - top + 8); ctx.clip();
      let yy = top;
      const lh = Math.round(UI.sz(12) * 1.5);
      for (const [hd, tx] of pages[pg]) { txt(hd, P.x + 4, yy + 8, 13, TH.cream, 'left', 900, { maxW: tw }); yy += UI.sz(13) + 12; const n = UI.wrap(ctx, tx, P.x + 4, yy + 6, tw, 12, TH.mute, lh, 'left', 600); yy += (n || 1) * lh + 14; }
      ctx.restore();
      txt(`${pg + 1} / ${pages.length}`, SW / 2, P.y + hh - 76, 12, TH.dim, 'center', 800);
      const bw = (P.w - 20) / 3;
      btn(P.x, P.y + hh - 62, bw, 44, T('pg_prev'), { size: 13, enabled: pg > 0, on: () => { s.data.pg = pg - 1; } });
      btn(P.x + bw + 10, P.y + hh - 62, bw, 44, T('close'), { size: 14, on: () => closeSheet() });
      btn(P.x + 2 * (bw + 10), P.y + hh - 62, bw, 44, T('pg_next'), { size: 13, enabled: pg < pages.length - 1, on: () => { s.data.pg = pg + 1; } });
    } else if (s.name === 'perm') {
      // 처음 한 번: 무엇을 왜 쓰는지 알려 줘요 (권한 창은 실제로 필요할 때 기기가 띄워요)
      txt(T('perm_t'), SW / 2, P.y + 12, 18, TH.gold0, 'center', 900);
      [['globe', 'perm_net'], ['ping', 'perm_vibe'], ['eye', 'perm_ad'], ['list', 'perm_save']].forEach(([ic, k], i) => {
        const yy = P.y + 44 + i * 78;
        UI.glass(ctx, P.x, yy, P.w, 68, 18, { shadow: false, solid: 'rgba(255,255,255,0.06)', border: 'rgba(255,255,255,0.12)' });
        R.circle(ctx, P.x + 32, yy + 34, 20, 'rgba(255,213,107,0.16)');
        UI.icon(ctx, ic, P.x + 32, yy + 34, 10, TH.gold1);
        txt(T(k), P.x + 62, yy + 20, 14, TH.cream, 'left', 900, { maxW: P.w - 72 });
        UI.wrap(ctx, T(k + '_d'), P.x + 62, yy + 40, P.w - 74, 11, TH.mute, 15, 'left', 600);
      });
      btn(P.x, P.y + 362, P.w, 48, T('perm_ok'), { style: 'gold', size: 15, on: () => { M.permSeen = true; Meta.saveNow(); sheet = null; if (!M.tutDone) setTimeout(() => openSheet('tutq'), 250); } });
    } else if (s.name === 'credits') {
      txt(T('s_credits'), SW / 2, P.y + 10, 18, TH.gold0, 'center', 900);
      UI.wrap(ctx, T('credits'), SW / 2, P.y + 56, P.w - 20, 13, TH.cream, 20, 'center', 700);
      btn(P.x, P.y + 130, P.w, 48, T('close'), { size: 14, on: () => closeSheet() });
    }
  }

  // ---------- 글 입력칸 (캔버스 위에 진짜 입력칸을 겹쳐요) ----------
  const fields = {};
  let fieldsShown = new Set();
  function fieldAt(id, x, y, w, h, o) {
    o = o || {};
    let f = fields[id];
    if (!f) {
      const el = document.createElement('input');
      el.type = 'text'; el.autocomplete = 'off'; el.spellcheck = false;
      Object.assign(el.style, { position: 'fixed', zIndex: 6, border: 'none', outline: 'none', background: 'transparent', color: '#fff7ea', fontWeight: '700', fontFamily: UI.FONT, padding: '0 12px', margin: '0', boxSizing: 'border-box', display: 'none' });
      f = fields[id] = { el, rect: null, enter: null, upper: false };
      el.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && f.enter) f.enter(); });
      el.addEventListener('input', () => { if (!f.upper) return; const v = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== el.value) el.value = v; });
      document.body.appendChild(el);
    }
    f.enter = o.enter || null; f.upper = !!o.upper;
    f.el.maxLength = o.max || 30; f.el.placeholder = o.ph || ''; f.el.enterKeyHint = o.hint || 'done';
    UI.glass(ctx, x, y, w, h, Math.min(16, h / 2), { shadow: false, solid: 'rgba(255,255,255,0.07)', border: document.activeElement === f.el ? TH.gold1 : TH.line2 });
    fieldsShown.add(id);
    const same = f.rect && f.rect.x === x && f.rect.y === y && f.rect.w === w && f.rect.s === scale && f.el.style.display === 'block';
    f.rect = { x, y, w, h, s: scale };
    if (!same) Object.assign(f.el.style, { display: 'block', left: x * scale + padX + 'px', top: y * scale + 'px', width: w * scale + 'px', height: h * scale + 'px', fontSize: Math.round(14 * scale) + 'px' });
    return f.el;
  }
  const fieldVal = (id) => (fields[id] ? fields[id].el.value.replace(/\s+/g, ' ').trim() : '');
  const fieldSet = (id, v) => { if (fields[id]) fields[id].el.value = v; };
  function hideFields(all) {
    for (const id in fields) {
      if (!all && fieldsShown.has(id)) continue;
      const el = fields[id].el;
      if (el.style.display !== 'none') { el.blur(); el.style.display = 'none'; }
    }
  }
  function blurFields() { for (const id in fields) if (document.activeElement === fields[id].el) fields[id].el.blur(); }

  // 목록 화면을 위아래로 밀기
  function scrollBegin(key, y, h) {
    clipArea = { y, h };
    scrollY[key] = Math.max(0, Math.min(scrollMax[key] || 0, scrollY[key] || 0));
    ctx.save(); ctx.beginPath(); ctx.rect(0, y, SW, h); ctx.clip();
    yOff = scrollY[key]; ctx.translate(0, -yOff);
  }
  function scrollEnd(key, yEnd) {
    ctx.restore();
    scrollMax[key] = Math.max(0, yEnd - (clipArea.y + clipArea.h)); scrollArea[key] = clipArea;
    yOff = 0; clipArea = null;
  }
  const inView = (yy, h) => !clipArea || (yy - yOff < clipArea.y + clipArea.h && yy + h - yOff > clipArea.y);
  function check(x, y, on, label, sub, o) {
    o = o || {};
    const w = o.w || P_W(), h = sub ? 44 : 36;
    btn(x, y, w, h, '', { style: 'glass', r: 14, enabled: o.enabled, why: o.why, extra: o.extra, on: o.on });
    R.rrect(ctx, x + 12, y + h / 2 - 9, 18, 18, 5); ctx.fillStyle = on ? TH.gold1 : 'rgba(255,255,255,0.12)'; ctx.fill();
    if (on) txt('✓', x + 21, y + h / 2 + 1, 13, '#3a2004', 'center', 900);
    txt(label, x + 40, y + (sub ? 15 : h / 2 + 0.5), 12, o.enabled === false ? TH.dim : TH.cream, 'left', 800, { maxW: w - 50 });
    if (sub) txt(sub, x + 40, y + 31, 9, TH.dim, 'left', 700, { maxW: w - 50 });
  }
  const P_W = () => SW - 52;
  function agoText(at) {
    const m = Math.max(0, Math.floor((Date.now() - (at || 0)) / 60000));
    if (!at) return '-';
    if (m < 60) return T('ago_m', { n: Math.max(1, m) });
    if (m < 60 * 24) return T('ago_h', { n: Math.floor(m / 60) });
    return T('ago_d', { n: Math.floor(m / 1440) });
  }
  function shareText(text, copy) {
    try {
      const Sh = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (Sh && Sh.share) { Sh.share({ text }); return; }
      if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(copy || text).then(() => say(T('copied'), TH.mint)).catch(() => {});
    } catch (e) { /* 무시 */ }
  }

  // ---------- 서버에서 온 친구·클랜·관전 소식 ----------
  function onSocial(m) {
    switch (m.t) {
      case 'friends': soc.friends = m.list || []; soc.reqs = m.reqs || []; soc.code = m.code || ''; soc.max = m.max || 50; soc.freqN = soc.reqs.length; break;
      case 'freq': soc.freqN++; say(T('freq_got', { n: m.name || '?' }), TH.pink); Sound.play('open'); if (screen === 'social') Net.raw({ t: 'friend', op: 'list' }); break;
      case 'friend_ok': say(T('fok_' + m.op, { n: m.name || '?' }), TH.mint); if (m.op !== 'invited' && m.op !== 'sent') Net.raw({ t: 'friend', op: 'list' }); break;
      case 'friend_err': say(T('ferr_' + m.why), '#ffb0b0'); Sound.play('deny'); break;
      case 'invite':
        if (screen === 'play' || screen === 'vs' || screen === 'search' || (sheet && sheet.name === 'friend' && friend.waiting)) { say(T('invite_toast', { n: (m.from && m.from.name) || '?' }), TH.pink); soc.invite = Object.assign({ at: time }, m); }
        else openSheet('invited', m);
        break;
      case 'clan': onClan(m); break;
      case 'clan_err': say(m.why === 'min' ? T('cerr_min', { n: m.min | 0 }) : T('cerr_' + m.why), '#ffb0b0'); Sound.play('deny'); break;
      case 'clanchat':
        if (soc.clan && m.line) {
          soc.clan.chat = (soc.clan.chat || []).concat([m.line]).slice(-60);
          if (!(screen === 'social' && soc.tab === 'clan' && soc.ctab === 'chat') && !m.line.me) soc.unread++;
        }
        break;
      case 'rooms': rooms = { list: m.list || [], at: time }; break;
      case 'live': live = { list: m.list || [], at: time }; break;
      case 'watching': startSpectate(m); break;
      case 'watchers': watchersN = m.n | 0; break;
      case 'watchend':
        if (kind === 'spec' && watchInfo) {
          watchInfo.ended = true;
          setTimeout(() => { if (kind === 'spec' && (screen === 'play' || screen === 'vs')) finish(st && st.over ? st.winner : -5); }, 4000);
        }
        break;
    }
  }
  function onClan(m) {
    if (m.op === 'mine') {
      soc.clan = m.c || null; soc.ctag = soc.clan ? soc.clan.tag : '';
      if (m.made) { say(T('clan_made'), TH.gold1); Sound.play('coin'); }
      else if (m.joined) { say(T('clan_joined', { n: soc.clan ? soc.clan.name : '' }), TH.gold1); Sound.play('coin'); }
      else if (m.left) say(T('clan_left_ok'), TH.mute);
      else if (m.kicked) say(T('clan_kicked'), '#ffb0b0');
      if (soc.clan && sheet && (sheet.name === 'clanmake' || sheet.name === 'clanview' || sheet.name === 'clanedit')) sheet = null;
      if (!soc.clan && sheet && (sheet.name === 'clanmem' || sheet.name === 'clanedit' || sheet.name === 'clanleave')) sheet = null;
      if (!soc.clan && !soc.top) Net.raw({ t: 'clan', op: 'top' });
    } else if (m.op === 'find') soc.find = m.list || [];
    else if (m.op === 'top') soc.top = { list: m.list || [], me: m.me | 0, season: m.season };
    else if (m.op === 'view') { if (sheet && sheet.name === 'clanview') { sheet.data.c = m.c; sheet.data.asked = !!m.asked; } }
    else if (m.op === 'asked') { soc.asked[m.id] = true; say(T('clan_asked'), TH.mint); if (sheet && sheet.name === 'clanview') sheet.data.asked = true; }
  }
  const socNet = (m) => { if (!Net.ensure(() => Net.raw(m))) say(T('conn_fail'), '#ffb0b0'); };
  const keepNet = () => screen === 'social' || screen === 'rooms' || (sheet && (sheet.name === 'invite' || sheet.name === 'invited'));
  function addByCode() {
    const c = fieldVal('fadd').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length !== 6) { say(T('ferr_code'), '#ffb0b0'); Sound.play('deny'); return; }
    if (c === soc.code) { say(T('ferr_self'), '#ffb0b0'); return; }
    socNet({ t: 'friend', op: 'add', code: c }); fieldSet('fadd', ''); blurFields();
  }

  // ---------- 관전 (다른 사람 판을 조금 늦게 봐요) ----------
  function startSpectate(m) {
    mode = 'spec'; kind = 'spec'; me = 0;
    Net.role = 'guest'; Net.key = m.key; Net.inMatch = true; Net.size = m.size === 2 || m.size === 3 ? m.size : 1; Net.buffered = null; Net.gotHello = {};
    watchInfo = { key: m.key, mode: m.mode, delay: m.delay | 0, ended: false, t0: time };
    roster = (m.seats || [{}, {}]).map((c, i) => (c.bot ? { seat: i, team: i & 1, bot: true, lv: 1, name: 'Bot · ' + T('bot_normal'), av: 0, fac: '' }
      : { seat: i, team: i & 1, name: c.name || '?', av: c.av | 0, fac: c.fac || 'ham', score: c.score, pid: c.pid || '' }));
    opp = Object.assign({}, roster[1] || {});
    chatLog = []; chatOpen = false; sheet = null; friend.waiting = false; friend.room = null; queueInfo = null; rematchInfo = null;
    showVS();
  }
  function leaveSpectate() {
    Net.raw({ t: 'unwatch' }); Net.inMatch = false; watchInfo = null;
    kind = 'bot'; mode = 'bot'; paused = false;
    Net.idle(); go('rooms');
  }

  // ---------- 사교 화면: 친구 · 클랜 ----------
  function drawSocial() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('nav_social'));
    const dockY = SH - safeBot - DOCK_H - 6;
    [['friends', 'tab_friends', soc.freqN], ['clan', 'clan', soc.unread]].forEach(([tb, lab, dot], i) => {
      btn(16 + i * 104, y, 96, 34, T(lab), { style: soc.tab === tb ? 'gold' : 'glass', size: 13, r: 17, extra: { stab: tb }, on: () => { soc.tab = tb; scrollY.social = 0; if (tb === 'clan' && soc.ctab === 'chat') soc.unread = 0; if (tb === 'clan' && !soc.clan && !soc.top) socNet({ t: 'clan', op: 'top' }); } });
      if (dot && soc.tab !== tb) R.circle(ctx, 16 + i * 104 + 90, y + 4, 5, TH.red);
    });
    btn(SW - 124, y, 108, 34, T('rooms_live'), { style: 'sky', size: 12, r: 17, icon: null, on: () => { roomsTab = 'rooms'; go('rooms'); } });
    y += 46;
    if (!Net.can()) { UI.wrap(ctx, T('social_offline'), SW / 2, y + 60, SW - 60, 13, TH.mute, 18, 'center', 700); dock(); return; }
    if (!Net.open && since() > 6) {
      UI.wrap(ctx, T('conn_fail'), SW / 2, y + 60, SW - 60, 13, TH.mute, 18, 'center', 700);
      btn(SW / 2 - 70, y + 90, 140, 44, T('retry'), { style: 'gold', size: 14, on: () => { enterAt = time; onEnter('social'); } });
      dock(); return;
    }
    if (soc.tab === 'friends') drawFriends(y, dockY); else drawClan(y, dockY);
    dock();
  }

  function drawFriends(y, bottom) {
    UI.glass(ctx, 16, y, SW - 32, 62, 18, { shadow: false, border: 'rgba(255,213,107,0.4)' });
    txt(T('my_code'), 32, y + 19, 11, TH.mute, 'left', 800);
    txt(soc.code || '······', 32, y + 42, 22, TH.gold0, 'left', 900);
    btn(SW - 120, y + 13, 88, 36, T('friend_share'), { style: 'gold', size: 12, r: 14, enabled: !!soc.code, why: T('lb_loading'), on: () => shareText(T('fcode_share', { c: soc.code }), soc.code) });
    y += 72;
    fieldAt('fadd', 16, y, SW - 132, 40, { max: 6, ph: T('fadd_ph'), upper: true, enter: addByCode });
    btn(SW - 108, y, 92, 40, T('fadd'), { style: 'sky', size: 13, r: 14, on: addByCode });
    y += 52;
    scrollBegin('social', y, bottom - y - 6);
    let yy = y;
    if (soc.reqs.length) {
      txt(T('freq_title', { n: soc.reqs.length }), 22, yy + 8, 12, TH.pink, 'left', 900); yy += 22;
      for (const r of soc.reqs) {
        if (inView(yy, 52)) {
          UI.glass(ctx, 16, yy, SW - 32, 52, 16, { shadow: false, border: 'rgba(255,156,198,0.5)' });
          UI.avatar(ctx, r.av | 0, 42, yy + 26, 16, '', time);
          txt(r.name || '?', 66, yy + 19, 13, TH.cream, 'left', 800, { maxW: SW - 250 });
          txt(agoText(r.at), 66, yy + 36, 10, TH.dim, 'left', 700);
          btn(SW - 172, yy + 10, 72, 32, T('accept'), { style: 'mint', size: 12, r: 12, extra: { freq: r.id }, on: () => socNet({ t: 'friend', op: 'accept', id: r.id }) });
          btn(SW - 94, yy + 10, 66, 32, T('decline'), { size: 12, r: 12, on: () => socNet({ t: 'friend', op: 'decline', id: r.id }) });
        }
        yy += 58;
      }
      yy += 6;
    }
    const list = soc.friends;
    txt(T('friends_n', { n: list ? list.length : 0, max: soc.max }), 22, yy + 8, 12, TH.gold0, 'left', 900); yy += 22;
    if (!list) txt(T('lb_loading'), SW / 2, yy + 30, 13, TH.mute, 'center', 700);
    else if (!list.length) { UI.wrap(ctx, T('friends_none'), SW / 2, yy + 26, SW - 70, 12, TH.mute, 17, 'center', 700); yy += 80; }
    else {
      const sorted = list.slice().sort((a, b) => (b.on ? 1 : 0) - (a.on ? 1 : 0) || (b.score | 0) - (a.score | 0));
      for (const f of sorted) {
        if (inView(yy, 60)) {
          UI.glass(ctx, 16, yy, SW - 32, 60, 16, { shadow: false });
          UI.avatar(ctx, f.av | 0, 44, yy + 30, 18, '', time);
          R.circle(ctx, 57, yy + 43, 5, f.on ? (f.game ? TH.gold1 : TH.mint) : '#6b6688');
          txt(f.name || '?', 72, yy + 21, 14, TH.cream, 'left', 800, { maxW: SW - 250 });
          const ti = Rank.TIERS.findIndex((x) => x.id === f.tier);
          UI.tierBadge(ctx, Math.max(0, ti), 79, yy + 41, 7, time, { flat: true, shine: false });
          txt(`${f.score | 0} · ${f.on ? (f.game ? T('f_ingame') : T('f_online')) : T('f_seen', { t: agoText(f.seen) })}`, 90, yy + 41.5, 10, f.on ? TH.gold1 : TH.dim, 'left', 700, { maxW: SW - 268 });
          if (f.on && f.game) btn(SW - 160, yy + 14, 76, 32, T('watch'), { style: 'sky', size: 11, r: 12, icon: null, extra: { fwatch: f.id }, on: () => socNet({ t: 'friend', op: 'watch', id: f.id }) });
          btn(SW - 76, yy + 14, 48, 32, '×', { r: 12, size: 16, extra: { fdel: f.id }, on: () => openSheet('unfriend', { f }) });
        }
        yy += 66;
      }
    }
    scrollEnd('social', yy);
  }

  function clanRow(c, yy, on) {
    UI.glass(ctx, 16, yy, SW - 32, 58, 16, { shadow: false, border: c.mine ? TH.gold1 : TH.line2 });
    if (c.rank) txt(String(c.rank), 34, yy + 29, 13, c.rank <= 3 ? TH.gold1 : TH.mute, 'center', 900);
    UI.clanMark(ctx, c.mark | 0, c.rank ? 64 : 42, yy + 29, 16);
    const x0 = c.rank ? 88 : 66;
    txt(`${c.name} [${c.tag}]`, x0, yy + 21, 13, TH.cream, 'left', 800, { maxW: SW - x0 - 96 });
    txt(`${T('clan_mem_n', { n: c.n | 0, max: 30 })} · ${c.open ? T('clan_open') : T('clan_closed')}${c.min ? ' · ' + c.min + '+' : ''}`, x0, yy + 40, 10, TH.dim, 'left', 700, { maxW: SW - x0 - 96 });
    txt(String(c.pts | 0), SW - 34, yy + 24, 15, TH.gold0, 'right', 900);
    txt(T('clan_pts'), SW - 34, yy + 42, 9, TH.dim, 'right', 700);
    if (on) hot(16, yy, SW - 32, 58, on);
  }
  function openClanView(id) { openSheet('clanview', { id, c: null, asked: !!soc.asked[id] }); socNet({ t: 'clan', op: 'view', id }); }

  function drawClan(y, bottom) {
    const c = soc.clan;
    if (c === undefined) { txt(T('lb_loading'), SW / 2, y + 60, 13, TH.mute, 'center', 700); return; }
    if (!c) {
      UI.glass(ctx, 16, y, SW - 32, 86, 18, { shadow: false, border: 'rgba(185,166,255,0.5)' });
      txt(T('clan_none_t'), 32, y + 22, 14, TH.lilac, 'left', 900);
      UI.wrap(ctx, T('clan_none_d'), 32, y + 44, SW - 190, 10.5, TH.mute, 14, 'left', 700);
      btn(SW - 136, y + 24, 104, 40, T('clan_make'), { style: 'gold', size: 13, r: 14, on: () => { openSheet('clanmake', { mark: Math.floor(Math.random() * 12), open: true, min: 0 }); } });
      y += 96;
      const doFind = () => { const q = fieldVal('cfind'); if (!q) { soc.find = null; return; } socNet({ t: 'clan', op: 'find', q }); blurFields(); };
      fieldAt('cfind', 16, y, SW - 132, 40, { max: 12, ph: T('clan_find_ph'), hint: 'search', enter: doFind });
      btn(SW - 108, y, 92, 40, T('find'), { style: 'sky', size: 13, r: 14, on: doFind });
      y += 50;
      const showFind = !!soc.find;
      txt(showFind ? T('clan_found', { n: soc.find.length }) : T('clan_top'), 22, y + 8, 12, TH.gold0, 'left', 900);
      if (showFind) btn(SW - 86, y - 4, 70, 24, T('clan_top_s'), { size: 10, r: 12, on: () => { soc.find = null; fieldSet('cfind', ''); } });
      y += 22;
      const rows = showFind ? soc.find : soc.top ? soc.top.list : null;
      scrollBegin('social', y, bottom - y - 6);
      let yy = y;
      if (!rows) txt(T('lb_loading'), SW / 2, yy + 30, 13, TH.mute, 'center', 700);
      else if (!rows.length) { txt(showFind ? T('clan_found_none') : T('clan_top_none'), SW / 2, yy + 30, 12, TH.mute, 'center', 700); yy += 60; }
      else for (const r of rows) { if (inView(yy, 58)) clanRow(showFind ? Object.assign({}, r, { rank: 0 }) : r, yy, () => { Sound.play('tap'); openClanView(r.id); }); yy += 64; }
      scrollEnd('social', yy);
      return;
    }
    // 내 클랜
    UI.glass(ctx, 16, y, SW - 32, 88, 20, { border: 'rgba(255,213,107,0.45)' });
    UI.clanMark(ctx, c.mark | 0, 50, y + 44, 26);
    txt(c.name, 88, y + 22, 17, TH.cream, 'left', 900, { maxW: SW - 210 });
    txt(`[${c.tag}] · ${T('role_' + c.role)}`, 88, y + 43, 11, TH.gold1, 'left', 800, { maxW: SW - 210 });
    txt(`${T('clan_pts')} ${c.pts | 0} · ${c.rank ? T('rank_n', { n: c.rank }) : T('lb_out')} · ${T('clan_mem_n', { n: c.n | 0, max: c.max | 0 })}`, 88, y + 64, 10, TH.mute, 'left', 700, { maxW: SW - 210 });
    if (c.role === 'leader') btn(SW - 108, y + 12, 80, 30, T('clan_manage'), { style: 'gold', size: 11, r: 12, on: () => openSheet('clanedit', { open: c.open, min: c.min | 0, mark: c.mark | 0, desc: c.desc || '' }) });
    btn(SW - 108, y + 48, 80, 28, T('clan_leave'), { size: 10, r: 12, on: () => openSheet('clanleave') });
    y += 98;
    const reqN = (c.reqs || []).length;
    [['chat', 'clan_chat'], ['mem', 'clan_members'], ['top', 'clan_top_s']].forEach(([tb, lab], i) => {
      const w = (SW - 32 - 12) / 3;
      btn(16 + i * (w + 6), y, w, 32, T(lab), { style: soc.ctab === tb ? 'gold' : 'glass', size: 12, r: 16, extra: { ctab: tb }, on: () => { soc.ctab = tb; scrollY.social = 0; if (tb === 'chat') soc.unread = 0; if (tb === 'top') socNet({ t: 'clan', op: 'top' }); } });
      if (tb === 'mem' && reqN && soc.ctab !== 'mem') R.circle(ctx, 16 + i * (w + 6) + w - 8, y + 4, 5, TH.red);
      if (tb === 'chat' && soc.unread && soc.ctab !== 'chat') R.circle(ctx, 16 + i * (w + 6) + w - 8, y + 4, 5, TH.red);
    });
    y += 42;
    if (soc.ctab === 'chat') {
      soc.unread = 0;
      const inY = bottom - 50;
      UI.glass(ctx, 16, y, SW - 32, inY - y - 8, 16, { shadow: false, solid: 'rgba(14,10,36,0.45)' });
      const lines = (c.chat || []).filter((l) => !(l.pid && (M.blocked || []).includes(l.pid))).slice(-40);
      let ly = inY - 22;
      if (!lines.length) txt(T('clan_chat_none'), SW / 2, (y + inY) / 2, 12, TH.dim, 'center', 700);
      ctx.save(); ctx.beginPath(); ctx.rect(16, y + 4, SW - 32, inY - y - 16); ctx.clip();
      for (let i = lines.length - 1; i >= 0 && ly > y; i--) {
        const l = lines[i];
        if (l.sys) {
          const who = l.text.slice(1), k = { '+': 'csys_join', '-': 'csys_leave', '×': 'csys_kick', '★': 'csys_lead' }[l.text[0]] || '';
          txt(k ? T(k, { n: who }) : l.text, SW / 2, ly, 10, TH.lilac, 'center', 700, { maxW: SW - 60 });
          ly -= 20; continue;
        }
        const head = `${l.me ? T('me') : l.name}`;
        txt(head, 28, ly, 11, l.me ? TH.gold1 : '#8fd0ff', 'left', 900, { maxW: 90 });
        const hw = Math.min(90, UI.measure(ctx, head, 11, 900)) + 8;
        txt(l.text, 28 + hw, ly, 12, TH.cream, 'left', 700, { maxW: SW - 104 - hw });
        txt(fmtWhenShort(l.at), SW - 28, ly, 9, TH.dim, 'right', 700);
        if (!l.me && l.pid) hot(20, ly - 11, SW - 40, 22, () => openSheet('player', { clan: { pid: l.pid, name: l.name } }));
        ly -= 22;
      }
      ctx.restore();
      const send = () => { const tx = fieldVal('cchat'); if (!tx) return; if (sendClanChat(tx)) fieldSet('cchat', ''); };
      fieldAt('cchat', 16, inY, SW - 108, 42, { max: 60, ph: T('chat_hint'), hint: 'send', enter: send });
      btn(SW - 86, inY, 70, 42, T('send'), { style: 'gold', size: 13, r: 14, on: send });
      return;
    }
    scrollBegin('social', y, bottom - y - 6);
    let yy = y;
    if (soc.ctab === 'mem') {
      if (reqN) {
        txt(T('clan_reqs', { n: reqN }), 22, yy + 8, 12, TH.pink, 'left', 900); yy += 22;
        for (const r of c.reqs) {
          if (inView(yy, 52)) {
            UI.glass(ctx, 16, yy, SW - 32, 52, 16, { shadow: false, border: 'rgba(255,156,198,0.5)' });
            UI.avatar(ctx, r.av | 0, 42, yy + 26, 16, '', time);
            txt(r.name || '?', 66, yy + 19, 13, TH.cream, 'left', 800, { maxW: SW - 250 });
            txt(`${T('score')} ${r.score | 0}`, 66, yy + 36, 10, TH.dim, 'left', 700);
            btn(SW - 172, yy + 10, 72, 32, T('accept'), { style: 'mint', size: 12, r: 12, extra: { creq: r.id }, on: () => socNet({ t: 'clan', op: 'accept', id: r.id }) });
            btn(SW - 94, yy + 10, 66, 32, T('decline'), { size: 12, r: 12, on: () => socNet({ t: 'clan', op: 'reject', id: r.id }) });
          }
          yy += 58;
        }
        yy += 6;
      }
      if (c.desc) { yy += UI.wrap(ctx, c.desc, SW / 2, yy + 8, SW - 60, 11, TH.mute, 15, 'center', 700) * 15 + 8; }
      for (const mm of c.members || []) {
        if (inView(yy, 54)) {
          UI.glass(ctx, 16, yy, SW - 32, 54, 16, { shadow: false, border: mm.me ? TH.gold1 : TH.line2 });
          UI.avatar(ctx, mm.av | 0, 42, yy + 27, 16, '', time);
          R.circle(ctx, 54, yy + 39, 4.5, mm.on ? TH.mint : '#6b6688');
          txt(mm.name || '?', 66, yy + 19, 13, TH.cream, 'left', 800, { maxW: SW - 230 });
          txt(`${T('role_' + mm.role)} · ${T('score')} ${mm.score | 0}`, 66, yy + 37, 10, mm.role === 'member' ? TH.dim : TH.gold1, 'left', 700, { maxW: SW - 230 });
          txt(String(mm.pts | 0), SW - 34, yy + 22, 14, TH.gold0, 'right', 900);
          txt(T('clan_pts'), SW - 34, yy + 39, 9, TH.dim, 'right', 700);
          if (!mm.me && (c.role === 'leader' || (c.role === 'elder' && mm.role === 'member'))) hot(16, yy, SW - 32, 54, () => { Sound.play('tap'); openSheet('clanmem', { m: mm }); });
        }
        yy += 60;
      }
      txt(T('clan_pts_d'), SW / 2, yy + 10, 10, TH.dim, 'center', 700, { maxW: SW - 50 }); yy += 30;
    } else {
      const rows = soc.top ? soc.top.list : null;
      if (!rows) txt(T('lb_loading'), SW / 2, yy + 30, 13, TH.mute, 'center', 700);
      else if (!rows.length) { txt(T('clan_top_none'), SW / 2, yy + 30, 12, TH.mute, 'center', 700); yy += 60; }
      else for (const r of rows) { if (inView(yy, 58)) clanRow(Object.assign({}, r, { mine: r.id === c.id }), yy, r.id === c.id ? null : () => { Sound.play('tap'); openClanView(r.id); }); yy += 64; }
    }
    scrollEnd('social', yy);
  }
  function fmtWhenShort(at) { const d = new Date(at || 0); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
  // 클랜 채팅도 경기 채팅처럼 앱에서 먼저 욕을 막아요
  function sendClanChat(text) {
    text = Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, 60).join('');
    if (!text) return false;
    if (M.set.chat === false) { say(T('chat_off_now'), TH.mute); return false; }
    const ml = mutedLeft(); if (ml) { say(T('chat_muted', { s: ml }), TH.red); return false; }
    if (window.Profanity && !window.Profanity.check(text).ok) { localStrike(); return false; }
    if (!M.chatRulesOk) { openSheet('chatrules'); return false; }
    socNet({ t: 'clan', op: 'chat', text });
    return true;
  }

  // ---------- 방 목록 · 관전 목록 ----------
  function loadRooms() { if (roomsTab === 'rooms') socNet({ t: 'rooms', v: VERSION }); else socNet({ t: 'live' }); }
  function drawRooms() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('rooms_live'), 'social');
    [['rooms', 'room_list'], ['live', 'live_list']].forEach(([tb, lab], i) => btn(16 + i * 112, y, 104, 34, T(lab), { style: roomsTab === tb ? 'gold' : 'glass', size: 13, r: 17, extra: { rtab: tb }, on: () => { roomsTab = tb; scrollY.rooms = 0; loadRooms(); } }));
    btn(SW - 104, y, 88, 34, T('refresh'), { size: 12, r: 17, on: () => loadRooms() });
    y += 46;
    const bottom = SH - safeBot - (roomsTab === 'rooms' ? 74 : 12);
    if (!Net.can()) { UI.wrap(ctx, T('social_offline'), SW / 2, y + 60, SW - 60, 13, TH.mute, 18, 'center', 700); return; }
    const data = roomsTab === 'rooms' ? rooms : live;
    scrollBegin('rooms', y, bottom - y);
    let yy = y;
    if (!data) txt(T('lb_loading'), SW / 2, yy + 40, 13, TH.mute, 'center', 700);
    else if (!data.list.length) { UI.wrap(ctx, T(roomsTab === 'rooms' ? 'rooms_none' : 'live_none'), SW / 2, yy + 40, SW - 70, 12, TH.mute, 17, 'center', 700); yy += 90; }
    else if (roomsTab === 'rooms') {
      for (const r of data.list) {
        if (inView(yy, 70)) {
          UI.glass(ctx, 16, yy, SW - 32, 70, 18, { shadow: false });
          txt(r.title || T('room_title_def', { n: r.host || '?' }), 30, yy + 21, 14, TH.cream, 'left', 900, { maxW: SW - 190 });
          if (r.lock) UI.lockIcon(ctx, 30 + Math.min(SW - 190, UI.measure(ctx, r.title || T('room_title_def', { n: r.host || '?' }), 14, 900)) + 12, yy + 21, 6);
          txt(`${r.size}${T('vs_n')}${r.size}${r.coop ? ' · ' + T('coop') : ''} · ${T('room_n', { n: r.n, cap: r.cap })} · ${r.host || ''}`, 30, yy + 42, 10, TH.mute, 'left', 700, { maxW: SW - 190 });
          if (r.watch) { UI.icon(ctx, 'eye', 34, yy + 58, 5, TH.dim); txt(T('watch_ok'), 44, yy + 58.5, 9, TH.dim, 'left', 700); }
          const full = r.n >= r.cap;
          btn(SW - 146, yy + 18, 64, 34, T('join'), { style: 'gold', size: 12, r: 12, enabled: !full, why: T('friend_full'), extra: { rjoin: r.code }, on: () => joinRoom(r.code, r.lock) });
          btn(SW - 76, yy + 18, 50, 34, '', { style: 'sky', r: 12, enabled: !!r.watch, why: T('ferr_nowatch'), icon: ico('eye', 7, '#10304e'), extra: { rwatch: r.code }, on: () => watchRoom(r.code, r.lock) });
        }
        yy += 78;
      }
    } else {
      for (const gm of data.list) {
        if (inView(yy, 78)) {
          UI.glass(ctx, 16, yy, SW - 32, 78, 18, { shadow: false, border: gm.mode === 'rank' ? 'rgba(255,213,107,0.45)' : TH.line2 });
          const lab = T(gm.mode === 'rank' ? 'mode_rank' : gm.mode === 'friend' ? 'mode_friend' : 'mode_free') + ` · ${gm.size}${T('vs_n')}${gm.size}`;
          txt(lab, 30, yy + 20, 13, gm.mode === 'rank' ? TH.gold1 : TH.cream, 'left', 900, { maxW: SW - 170 });
          const tm = gm.t | 0;
          txt(`${Math.floor(tm / 60)}:${String(tm % 60).padStart(2, '0')} · ${T('score')} ${gm.score | 0} · ${T('watchers_n', { n: gm.w | 0 })}`, 30, yy + 38, 10, TH.mute, 'left', 700, { maxW: SW - 170 });
          const nm = (i) => gm.names[i] || 'Bot';
          const half = gm.names.length / 2;
          const a = [], b = [];
          gm.names.forEach((_, i) => (i & 1 ? b : a).push(nm(i)));
          txt(`${a.join(', ')}  ${'vs'}  ${b.join(', ')}`, 30, yy + 58, 10, TH.cream, 'left', 700, { maxW: SW - 170 });
          void half;
          gm.facs.slice(0, 2).forEach((f, k) => { if (f) { ctx.save(); ctx.translate(SW - 150 + k * 20, yy + 22); R.critter(ctx, f, 7, false); ctx.restore(); } });
          btn(SW - 100, yy + 22, 74, 36, T('watch'), { style: 'sky', size: 12, r: 12, icon: null, extra: { lwatch: gm.key }, on: () => socNet({ t: 'watch', key: gm.key }) });
        }
        yy += 86;
      }
    }
    scrollEnd('rooms', yy);
    if (roomsTab === 'rooms') {
      btn(16, SH - safeBot - 64, SW - 32, 52, T('friend_create'), { style: 'gold', size: 15, on: () => { friend = { code: '', input: '', err: '', waiting: false, size: 1, coop: false, pub: true, lockPw: false, watch: true }; openSheet('friend'); } });
    }
  }
  function joinRoom(code, lock) {
    friend = Object.assign({ code: '', input: code, err: '', waiting: false, size: 1, coop: false }, { needPw: lock ? code : '', pwIn: '' });
    openSheet('friend');
    if (!lock) Net.ensure(() => Net.raw({ t: 'room', op: 'join', code, v: VERSION }));
  }
  function watchRoom(code, lock) {
    friend = { code: '', input: code, err: '', waiting: false, size: 1, coop: false, needPw: lock ? code : '', pwIn: '', watchJoin: true };
    openSheet('friend');
    if (!lock) Net.ensure(() => Net.raw({ t: 'room', op: 'watch', code }));
  }

  // ---------- 시즌 패스 ----------
  const rewardName = (r) => (!r ? '' : r.c ? T('coins_n', { n: r.c }) : r.emo !== undefined ? T('stk' + r.emo) : r.skin ? T('skin_' + r.skin.split(':')[1]) : '');
  function passReward(r, x, y, sz) {
    if (!r) return;
    if (r.c) coinTag(x, y, String(r.c), 12, TH.gold1, sz * 0.55);
    else if (r.emo !== undefined) UI.sticker(ctx, r.emo, x, y, sz, time);
    else if (r.skin) { const [f, id] = r.skin.split(':'); ctx.save(); ctx.translate(x, y + 3); R.critter(ctx, f, sz * 0.85, false, id); ctx.restore(); }
  }
  function claimPassCell(lv, prem, x, y) {
    const got = Meta.claimPass(lv, prem);
    if (!got) { Sound.play('deny'); return; }
    Sound.play('coin'); UI.burst(x, y, 16, ['#ffd56b', '#ffffff', '#c9b6ff']);
    say(T('pass_got', { n: rewardName(got) }), TH.gold1);
  }
  function drawPass() {
    UI.sky(ctx, SW, SH, time, { hills: false });
    let y = header(T('pass'), 'missions');
    const ps = Meta.passState(), sl = seasonLeft(), maxed = ps.lv >= Meta.PASS_LV;
    UI.glass(ctx, 16, y, SW - 32, 92, 22, { border: 'rgba(255,213,107,0.5)' });
    txt(T('pass_lv', { n: ps.lv }), 32, y + 24, 20, TH.gold0, 'left', 900);
    txt(sl.text, SW - 32, y + 24, 11, TH.gold1, 'right', 800, { maxW: 150 });
    UI.bar(ctx, 32, y + 44, SW - 64, 10, maxed ? 1 : ps.into / ps.need, TH.gold1, '#a8741c');
    txt(maxed ? T('pass_max') : T('pass_xp', { a: ps.into, b: ps.need }), 32, y + 72, 11, TH.mute, 'left', 700);
    txt(T('pass_how'), SW - 32, y + 72, 10, TH.dim, 'right', 700, { maxW: SW - 170 });
    y += 102;
    UI.glass(ctx, 16, y, SW - 32, 52, 18, { shadow: false, solid: 'rgba(185,166,255,0.12)', border: TH.lilac });
    txt(T('pass_prem'), 32, y + 19, 14, TH.lilac, 'left', 900);
    txt(ps.prem ? T('pass_prem_on') : T('pass_prem_d'), 32, y + 37, 10, TH.dim, 'left', 700, { maxW: SW - 170 });
    if (!ps.prem && PAY()) btn(SW - 118, y + 10, 90, 32, T('pass_open'), { style: 'lilac', size: 12, r: 14, on: () => openSheet('passbuy') });
    y += 62;
    const cw = (SW - 32 - 58 - 6) / 2, fx0 = 16 + 52, px0 = fx0 + cw + 6;
    txt(T('pass_free'), fx0 + cw / 2, y + 8, 11, TH.mute, 'center', 800);
    txt(T('pass_prem'), px0 + cw / 2, y + 8, 11, TH.lilac, 'center', 800);
    y += 20;
    const bottom = SH - safeBot - 10;
    scrollBegin('pass', y, bottom - y);
    const RH = 60;
    let yy = y;
    for (const x of Meta.PASS) {
      if (inView(yy, RH)) {
        const reach = x.lv <= ps.lv;
        R.circle(ctx, 38, yy + RH / 2, 16, reach ? TH.gold1 : 'rgba(255,255,255,0.12)');
        txt(String(x.lv), 38, yy + RH / 2 + 1, 13, reach ? '#3a2004' : TH.mute, 'center', 900);
        [[x.free, false, fx0], [x.prem, true, px0]].forEach(([r, prem, cx]) => {
          const got = (prem ? M.pass.pgot : M.pass.got).includes(x.lv);
          const locked = prem && !ps.prem;
          const can = reach && !got && !locked;
          UI.glass(ctx, cx, yy, cw, RH, 14, { shadow: false, solid: can ? 'rgba(255,213,107,0.16)' : 'rgba(255,255,255,0.04)', border: can ? TH.gold1 : prem ? 'rgba(185,166,255,0.4)' : TH.line2 });
          passReward(r, cx + 26, yy + 25, 14);
          txt(rewardName(r), cx + 26, yy + 50, 9, TH.mute, 'center', 700, { maxW: 50 });
          if (got) { R.circle(ctx, cx + cw - 22, yy + RH / 2, 11, TH.mint); txt('✓', cx + cw - 22, yy + RH / 2 + 1, 12, '#0f3b2a', 'center', 900); }
          else if (can) btn(cx + cw - 62, yy + 15, 54, 30, T('pass_claim'), { style: 'gold', size: 11, r: 12, extra: { pass: x.lv, prem }, on: () => claimPassCell(x.lv, prem, cx + 26, yy + 25 - yOff) });
          else if (locked || !reach) UI.lockIcon(ctx, cx + cw - 22, yy + RH / 2, 7);
        });
      }
      yy += RH + 6;
    }
    scrollEnd('pass', yy);
  }

  function shareCode(code) {
    const text = `${T('title')} ${T('friend_code')}: ${code}`;
    try {
      const Sh = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (Sh && Sh.share) { Sh.share({ text }); return; }
      if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
      if (navigator.clipboard) { navigator.clipboard.writeText(code).then(() => say(T('copied'), TH.mint)).catch(() => {}); }
    } catch (e) { /* 무시 */ }
  }

  // 메뉴끼리 옮길 때는 새 화면이 옆에서 스르륵 밀려 들어와요 (홈으로 돌아갈 땐 반대쪽에서)
  const MENU_DEPTH = { home: 0, rank: 1, missions: 1, profile: 1, shop: 1, settings: 1, social: 1, rooms: 1, pass: 1, achv: 2, history: 2 };
  function transSlide() {
    if (!trans || M.set.calm) return null;
    const df = MENU_DEPTH[trans.from], dt2 = MENU_DEPTH[trans.to];
    if (df === undefined || dt2 === undefined) return null;
    const dir = dt2 >= df ? 1 : -1;
    if (!trans.swapped) { const q = UI.ease.inOut(trans.t / 0.14); return { ox: -dir * 26 * q, a: 1 - 0.5 * q }; }
    const q = UI.ease.out((trans.t - 0.14) / 0.24);
    return { ox: dir * 46 * (1 - q), a: 0.5 + 0.5 * q };
  }
  function render() {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    buttons = []; chatShown = false; fieldsShown = new Set();
    const slide = trans ? transSlide() : null;
    if (slide && slide.ox) { ctx.fillStyle = '#1b1440'; ctx.fillRect(0, 0, SW, SH); ctx.setTransform(scale * dpr, 0, 0, scale * dpr, slide.ox * scale * dpr, 0); }
    switch (screen) {
      case 'splash': drawSplash(); break;
      case 'onboard': drawOnboard(); break;
      case 'home': drawHome(); break;
      case 'rank': drawRank(); break;
      case 'missions': drawMissions(); break;
      case 'profile': drawProfile(); break;
      case 'achv': drawAchv(); break;
      case 'history': drawHistory(); break;
      case 'shop': drawShop(); break;
      case 'settings': drawSettings(); break;
      case 'search': drawSearch(); break;
      case 'vs': drawVS(); break;
      case 'play': drawPlay(); break;
      case 'result': drawResult(); break;
      case 'social': drawSocial(); break;
      case 'rooms': drawRooms(); break;
      case 'pass': drawPass(); break;
    }
    if (slide && slide.ox) {
      // 미는 동안에도 버튼이 보이는 자리에서 눌리게
      for (const bt of buttons) bt.x += slide.ox;
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      ctx.fillStyle = `rgba(14,10,36,${(1 - slide.a) * 0.9})`; ctx.fillRect(0, 0, SW, SH);
    }
    if (sheet) { buttons = []; fieldsShown = new Set(); drawSheet(); }
    hideFields(false);
    if (!chatShown || sheet || paused) hideChatField();
    UI.drawParts(ctx);
    if (toast && screen !== 'play') {
      ctx.globalAlpha = Math.min(1, toast.life * 2);
      const w = Math.min(SW - 30, UI.measure(ctx, toast.text, 14, 800) + 36);
      UI.glass(ctx, SW / 2 - w / 2, safeTop + 74, w, 36, 18, { shadow: false, solid: 'rgba(18,14,44,0.9)' });
      txt(toast.text, SW / 2, safeTop + 92.5, 14, toast.col, 'center', 800, { maxW: w - 20 });
      ctx.globalAlpha = 1;
    }
    if (trans && !slide) {
      const a = trans.t < 0.14 ? trans.t / 0.14 : 1 - (trans.t - 0.14) / 0.24;
      ctx.fillStyle = `rgba(14,10,36,${Math.max(0, Math.min(1, a)) * 0.9})`; ctx.fillRect(0, 0, SW, SH);
    }
    if (netOff && screen !== 'splash' && screen !== 'onboard' && !(screen === 'play' && mode === 'bot')) drawNetBanner();
    if (errBox) drawErrBox();
  }

  // ---------- 입력 ----------
  const pointers = new Map();
  let press = null, boxRect = null, pinch = null, lastTap = { t: 0, kind: '', id: 0 };

  function local(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; }
  function inGameArea(p) { return p.y >= view.oy && p.y <= view.oy + view.h; }
  // 손가락 맞춤: 작은 버튼은 보이는 크기보다 넓게(화면에서 44px 정도) 눌려요. 정확히 누른 버튼이 먼저예요
  function hitButton(p) {
    const minT = 44 / (scale || 1);
    let near = null, nd = 1e9;
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w)), dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h));
      if (dx === 0 && dy === 0) return near && Math.min(b.w, b.h) >= 80 ? near : b;
      const sx = Math.min(10, Math.max(0, (minT - b.w) / 2)), sy = Math.min(10, Math.max(0, (minT - b.h) / 2));
      if (dx <= sx && dy <= sy) { const d = dx + dy; if (d < nd) { nd = d; near = b; } }
    }
    return near;
  }
  const scrollable = () => !sheet && ['rank', 'profile', 'achv', 'settings', 'history', 'social', 'rooms', 'pass', 'shop'].includes(screen);

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sound.init();
    if (!Sound.music && screen !== 'play') Sound.setMusic('home');
    if (nameInput && document.activeElement === nameInput) nameInput.blur();
    blurFields();
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pointers.size === 2 && screen === 'play') {
      const [a, b] = Array.from(pointers.values());
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z };
      press = null; boxRect = null;
      return;
    }
    const btn0 = hitButton(p);
    press = { start: p, last: p, t: performance.now(), moved: false, btn: btn0, key: btn0 ? btn0.key : null, box: false };
    if (screen === 'play' && !btn0 && inGameArea(p) && !paused && !sheet) {
      press.lp = setTimeout(() => { if (press && !press.moved) { press.box = true; buzz(false); boxRect = { x: p.x, y: p.y, w: 0, h: 0 }; } }, 380);
    }
  }, { passive: false });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = local(e);
    pointers.set(e.pointerId, p);
    if (pinch && pointers.size >= 2) {
      const [a, b] = Array.from(pointers.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const target = Math.max(0.45, Math.min(1.3, pinch.z * d / pinch.d));
      zoomBy(target / view.z);
      return;
    }
    if (!press) return;
    const dx = p.x - press.last.x, dy = p.y - press.last.y;
    if (!press.moved && Math.hypot(p.x - press.start.x, p.y - press.start.y) > 9) { press.moved = true; clearTimeout(press.lp); }
    if (press.box) {
      boxRect = { x: Math.min(press.start.x, p.x), y: Math.min(press.start.y, p.y), w: Math.abs(p.x - press.start.x), h: Math.abs(p.y - press.start.y) };
    } else if (press.moved && screen === 'play' && !sheet && (!press.btn || !press.btn.minimap) && inGameArea(press.start)) {
      view.cam.x -= dx / view.z; view.cam.y -= dy / view.z; clampCam();
    } else if (press.moved && scrollable()) {
      scrollY[screen] = Math.max(0, Math.min(scrollMax[screen] || 0, (scrollY[screen] || 0) - dy));
    }
    press.last = p;
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; press = null; return; }
    if (!press) return;
    clearTimeout(press.lp);
    const p = local(e);
    const pr = press; press = null;
    if (pr.box) { boxSelect(boxRect); boxRect = null; return; }
    if (pr.moved) return;
    const b = hitButton(p);
    if (b) {
      if (b.minimap) { minimapJump(p); return; }
      if (b.on) b.on(p);
      return;
    }
    if (screen === 'play' && !paused && !sheet && inGameArea(p)) { if (emoteOpen) { emoteOpen = false; return; } worldTap(p); }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); press = null; pinch = null; boxRect = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (screen === 'play') zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1);
    else if (scrollable()) scrollY[screen] = Math.max(0, Math.min(scrollMax[screen] || 0, (scrollY[screen] || 0) + e.deltaY * 0.5));
  }, { passive: false });

  function minimapJump(p) {
    const r = minimapRect();
    const vx = (p.x - r.x) / r.w * S.W, vy = (p.y - r.y) / r.h * S.H;
    if (pingMode) { sendPing(view.flip ? S.W - vx : vx, view.flip ? S.H - vy : vy); return; }
    view.cam.x = vx - view.w / view.z / 2; view.cam.y = vy - view.h / view.z / 2; clampCam();
  }

  function pick(w) {
    let best = null, bd = Infinity;
    const slack = 14 / view.z;
    for (const e of st.ents) {
      const pp = posOf(e);
      // 공중 유닛은 그림이 위로 떠 있어서, 그려진 자리로 맞춰 골라요
      const ay = e.air ? (view.flip ? R.AIR_ALT : -R.AIR_ALT) : 0;
      const d = Math.hypot(pp.x - w.x, pp.y + ay - (e.cls === 'u' ? w.y + e.r * 0.2 : w.y));
      if (d < e.r + slack && d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    for (const r of st.res) {
      const d = Math.hypot(r.x - w.x, r.y - w.y);
      if (d < r.r + slack && d < bd) { bd = d; best = r; }
    }
    return best;
  }

  function worldTap(p) {
    const w = R.toWorld(view, p.x, p.y);
    if (pingMode) { sendPing(w.x, w.y); return; }
    if (replay) { const hit = pick(w); selected = hit && hit.cls !== 'r' ? new Set([hit.id]) : new Set(); return; }
    if (placing) {
      const why = S.canPlace(st, me, placing.kind, w.x, w.y);
      ghost = { kind: placing.kind, x: w.x, y: w.y, ok: !why && st.players[me].cand >= S.costOf(st.players[me].fac, placing.kind), why: why || T('need_cand') };
      return;
    }
    const hit = pick(w);
    const sel = Array.from(selected).map((id) => st.byId.get(id)).filter((e) => e && e.owner === me);
    const selUnits = sel.filter((e) => e.cls === 'u');
    if (hit && hit.cls !== 'r' && hit.owner === me) {
      const now = performance.now();
      if (hit.cls === 'u' && now - lastTap.t < 350 && lastTap.kind === hit.kind) {
        selectList(st.ents.filter((e) => e.owner === me && e.kind === hit.kind && onScreen(e)));
      } else { selected = new Set([hit.id]); Sound.play('select'); }
      lastTap = { t: now, kind: hit.kind, id: hit.id };
      return;
    }
    if (hit && hit.cls !== 'r') {
      if (selUnits.length) { issue({ t: 'attack', ids: selUnits.map((u) => u.id), target: hit.id }); addFx('ping', hit.x, hit.y, { col: R.relCol(2) }); Sound.play('cmd'); }
      else { selected = new Set([hit.id]); Sound.play('select'); }
      return;
    }
    if (hit && hit.cls === 'r') {
      const ws = selUnits.filter((u) => u.kind === 'worker');
      if (ws.length) { issue({ t: 'gather', ids: ws.map((u) => u.id), res: hit.id }); addFx('ping', hit.x, hit.y, { col: '#ff9ad5' }); Sound.play('cmd'); return; }
    }
    if (selUnits.length) {
      const army = selUnits.some((u) => u.kind !== 'worker');
      issue({ t: 'move', a: army, ids: selUnits.map((u) => u.id), x: w.x, y: w.y });
      addFx('ping', w.x, w.y, { col: army ? '#ffb03d' : R.relCol(0) });
      Sound.play('cmd');
      return;
    }
    const bld = sel.find((e) => e.cls === 'b' && e.built && S.BUILDS[e.kind].trains && e.kind !== 'base');
    if (bld) { issue({ t: 'rally', bid: bld.id, x: w.x, y: w.y }); addFx('ping', w.x, w.y, { col: '#7ec8ff' }); say(T('rally'), '#ffffff'); return; }
    selected.clear();
  }

  function onScreen(e) {
    const p = R.toScreen(view, e.x, e.y);
    return p.x >= view.ox && p.x <= view.ox + view.w && p.y >= view.oy && p.y <= view.oy + view.h;
  }

  function boxSelect(b) {
    if (!b) return;
    const inBox = st.ents.filter((e) => {
      if (e.owner !== me || e.cls !== 'u') return false;
      const pp = posOf(e);
      const p = R.toScreen(view, pp.x, pp.y);
      if (e.air) p.y -= R.AIR_ALT * view.z;
      return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
    });
    const army = inBox.filter((u) => u.kind !== 'worker');
    selectList(army.length ? army : inBox);
  }

  window.addEventListener('keydown', (e) => {
    if (screen !== 'play') return;
    const step = 40 / view.z;
    if (e.key === 'ArrowLeft') view.cam.x -= step; else if (e.key === 'ArrowRight') view.cam.x += step;
    else if (e.key === 'ArrowUp') view.cam.y -= step; else if (e.key === 'ArrowDown') view.cam.y += step;
    else if (e.key === 'Escape') { placing = null; ghost = null; selected.clear(); pingMode = false; groupAssign = false; }
    else if (/^[1-3]$/.test(e.key) && !replay) { const i = +e.key - 1; if (e.ctrlKey || e.metaKey || e.shiftKey) groupSave(i); else groupRecall(i); e.preventDefault(); }
    else if (e.key === 'Enter' && isOnline()) { if (!chatOpen) openChat(); else if (chatField) chatField.focus(); }
    clampCam();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play' && mode === 'bot') paused = true;
    if (Sound.ac) { if (document.hidden) Sound.ac.suspend(); else Sound.ac.resume(); }
  });
  window.addEventListener('resize', resize);
  // 안드로이드 뒤로 가기 버튼
  try {
    const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (App && App.addListener) App.addListener('backButton', () => {
      if (sheet) closeSheet();
      else if (screen === 'play' && chatOpen) { chatOpen = false; hideChatField(); }
      else if (screen === 'play' && replay) exitReplay();
      else if (screen === 'play') paused = paused === 'help' ? true : paused ? false : true;
      else if (screen === 'achv' || screen === 'shop' || screen === 'history') go(screen === 'shop' ? 'home' : 'profile');
      else if (screen !== 'home' && screen !== 'vs') go('home');
      else if (App.exitApp) App.exitApp();
    });
  } catch (e) { /* 무시 */ }

  // ---------- 루프 ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // 한 프레임에서 오류가 나도 게임이 멈추지 않게 다음 프레임을 꼭 예약해요
    requestAnimationFrame(loop);
    try { update(dt); render(); }
    catch (e) {
      if (window.__pjErr) window.__pjErr(e && e.message);
      try { ctx.globalAlpha = 1; ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0); drawErrBox(); } catch (e2) { /* 무시 */ }
    }
  }
  applySettings();
  resize();
  enterAt = 0;
  if (window.Ads) window.Ads.init();
  requestAnimationFrame(loop);

  // 자동 시험용
  window.__pj = {
    get screen() { return screen; }, get st() { return st; }, get me() { return me; }, get mode() { return mode; }, get kind() { return kind; },
    get sheet() { return sheet && sheet.name; }, get result() { return resultInfo; }, get buttons() { return buttons; }, get tut() { return tut; }, get lb() { return lb; }, get view() { return view; },
    startBot: (lv) => startBotMatch(lv, 'bot'), scrollTo: (f) => { for (const k in scrollMax) scrollY[k] = scrollMax[k] * f; }, get scrollMax() { return scrollMax; }, startSetup: (lv, setup, auto) => { startBotMatch(lv, 'bot', null, setup); if (auto) bots.push(Bot.createBot(g, 0, lv)); }, tutorial: () => startBotMatch(0, 'tut'), online: (m) => startOnline(m || 'free'), go: (s) => go(s, true), open: (n, d) => openSheet(n, d), err: () => { errBox = { t0: time }; }, errOff: () => { errBox = null; }, get toast() { return toast && toast.life > 0 ? toast.text : ''; }, net: (v) => { netOff = v; }, close: () => { sheet = null; },
    issue: (c) => issue(c), tick: (s) => update(s), tapAt: (x, y) => worldTap({ x, y }), render: () => render(), get selected() { return selected; }, pause: (v) => { paused = v; },
    setPlacing: (k) => { placing = { kind: k }; }, confirm: () => confirmBuild(), finish: (w) => finish(w), emote: (i) => sendEmote(i), M, Net,
    friendCreate: () => Net.ensure(() => Net.raw({ t: 'room', op: 'create', v: VERSION })), friendJoin: (code) => Net.ensure(() => Net.raw({ t: 'room', op: 'join', code, v: VERSION })), get friend() { return friend; },
    press: (label) => { const b = buttons.find((x) => x.label === label); if (b) b.on(); }, apply: () => applySettings(), get trans() { return trans; },
    openWith: (n, d) => openSheet(n, d), startReplay: (id) => startReplay(id), get replay() { return replay; }, openChat: () => openChat(), get chatOpen() { return chatOpen; }, get chatLog() { return chatLog; },
    groupSave: (i) => groupSave(i), groupRecall: (i) => groupRecall(i), get groups() { return groups; }, ping: (x, y) => sendPing(x, y), get pings() { return pings; }, get queue() { return queueInfo; }, get rematch() { return rematchInfo; },
    sendChat: (t) => sendChatText(t), setRoster: (r) => { roster = r; },
    soc, get rooms() { return rooms; }, get live() { return live; }, fieldSet: (id, v) => fieldSet(id, v), fieldVal: (id) => fieldVal(id), addByCode: () => addByCode(),
    get watchInfo() { return watchInfo; }, get watchersN() { return watchersN; }, leaveSpectate: () => leaveSpectate(), joinRoom: (c, l) => joinRoom(c, l), watchRoom: (c, l) => watchRoom(c, l), sendClanChat: (t) => sendClanChat(t),
    get lbKind() { return lbKind; }, set lbKind(v) { lbKind = v; }, VERSION, get shopTab() { return shopTab; }, set shopTab(v) { shopTab = v; }, get decoSub() { return decoSub; }, set decoSub(v) { decoSub = v; }, get gems() { return M.gems; }, onMsg: (m) => Net.onMsg(m),
  };
})();

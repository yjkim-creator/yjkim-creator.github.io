/*
 * 뽀짝 대작전 — 기기에 저장되는 기록 (프로필, 통계, 오늘의 미션, 업적, 코인, 상점)
 * 랭크 점수만 서버에 있고, 나머지는 이 기기에 저장돼요.
 */
(function (root) {
  'use strict';
  const Rank = root.Rank;
  const KEY = 'pj_meta_v2';

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function rid() {
    const a = new Uint8Array(16);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(a); else for (let i = 0; i < 16; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  const fresh = () => ({
    secret: rid(), name: '', av: 0, frame: '', fac: 'ham', level: 1, map: -1, botSize: 1, botAlly: [1, 1], botFoe: [1, 1, 1], botMe: 1, onboarded: false, tutDone: false, tutGift: 0,
    coins: 100, ownedAv: [0, 1, 6, 7, 12, 13], ownedFrames: [''],
    stats: { games: 0, wins: 0, kills: 0, mined: 0, built: 0, tanks: 0, friend: 0, fastWin: 0 },
    bot: [[0, 0], [0, 0], [0, 0]], free: [0, 0], botRank: [0, 0],
    rank: null, // 서버에서 받은 마지막 랭크 기록 (오프라인에서도 보여 주려고 기억해요)
    achv: {}, daily: null, attend: { n: 0, last: '' }, seasonPaid: '', set: { sfx: true, music: true, sfxVol: 0.8, musicVol: 0.6, vibe: true, quality: 'high', shake: true, emote: true, notify: false, chat: true, fog: true, cb: false, calm: false, text: 'n' },
    blocked: [], // 채팅을 가린 상대 (기기에만 기억해요)
    chatStrikes: [], chatMute: 0, chatRulesOk: false, noAds: false, // 채팅 경고·잠깐 막힘, 채팅 규칙 동의, 광고 제거(결제 자리만)
    team: [0, 0], // 팀전 승패
    history: [], // 전적: 최근 100판 (이 기기)
    fstat: { ham: [0, 0], pen: [0, 0], bun: [0, 0] }, // 진영별 승패
    mstat: { bot: [0, 0], rankbot: [0, 0], free: [0, 0], friend: [0, 0], rank: [0, 0], team: [0, 0] }, // 모드별 승패
    astat: { air: 0, research: 0, cheer: 0, watch: 0, replay: 0, botStreak: 0, bestBotStreak: 0, win3: 0, win2: 0, online: 0, comeback: 0 },
    peak: null, // 역대 최고 랭크 {score, tier, season, at} (서버 기록을 받아 둬요)
    seasons: {}, // 시즌별 최고 {season: {best, tier, w, l}}
    badge: '', // 프로필에 거는 대표 업적
    repIds: [], // 이 기기에 남긴 다시보기 (최근 12판)
    skin: { ham: '', pen: '', bun: '' }, ownedSkins: [], // 진영별로 입힌 스킨, 가진 스킨 ('ham:choco' 꼴)
    emos: [0, 1, 2, 3, 4, 5], emoSlots: [0, 1, 2, 3, 4, 5], // 가진 이모티콘, 경기 중 바에 거는 6개
    pass: { season: '', xp: 0, got: [], pgot: [], prem: false }, // 시즌 패스: 경험치, 받은 칸(무료·프리미엄), 프리미엄 여부
    gems: 30, // 보석: 처음 30개 선물. 광고 무료 상자로도 조금씩 모여요 (실제 결제는 출시 때 연결)
    owned: { title: ['newbie'], win: ['paper'], trail: [''], flag: [''], uskin: [], emopack: [] }, // 꾸미기 아이템
    deco: { title: 'newbie', win: 'paper', trail: '', flag: '' }, // 지금 쓰는 꾸미기
    uskin: {}, // 유닛 스킨: {유닛 종류: 'gold'|'candy'|'shadow'} (내 유닛에만, 모든 진영 공통)
    deal: { day: '', items: [] }, // 오늘의 상품 (매일 바뀌어요)
    iap: {}, permSeen: false, // 한 번만 사는 결제 상품 (출시 때 연결), 첫 실행 안내를 봤는지
  });

  const M = load() || fresh();
  // 옛 버전 기록이 있으면 진영과 난이도를 이어 써요
  try {
    const oldFac = JSON.parse(localStorage.getItem('pj_fac') || 'null'); if (oldFac && !load()) M.fac = oldFac;
    const oldLv = JSON.parse(localStorage.getItem('pj_level') || 'null'); if (oldLv !== null && !load()) M.level = oldLv;
  } catch (e) { /* 무시 */ }
  const base = fresh();
  for (const k in base) if (M[k] === undefined) M[k] = base[k];
  for (const k in base.set) if (M.set[k] === undefined) M.set[k] = base.set[k];
  for (const k in base.stats) if (M.stats[k] === undefined) M.stats[k] = base.stats[k];
  for (const k in base.astat) if (M.astat[k] === undefined) M.astat[k] = base.astat[k];
  for (const k in base.mstat) if (!M.mstat[k]) M.mstat[k] = [0, 0];
  for (const k in base.fstat) if (!M.fstat[k]) M.fstat[k] = [0, 0];
  for (const k in base.skin) if (M.skin[k] === undefined) M.skin[k] = '';
  for (const k in base.owned) if (!Array.isArray(M.owned[k])) M.owned[k] = base.owned[k].slice();
  for (const k in base.deco) if (M.deco[k] === undefined) M.deco[k] = base.deco[k];
  // 세 번째 진영이 생기기 전 기록이면 그 진영 기본 얼굴 둘을 넣어 줘요 (예전 이름 frogAv도 같은 뜻)
  if (!M.bunAv && !M.frogAv) { for (const i of [12, 13]) if (!M.ownedAv.includes(i)) M.ownedAv.push(i); }
  M.bunAv = 1; delete M.frogAv;
  // 세 번째 진영이 개구리 악단에서 토끼 악단으로 바뀌었어요: 예전 기록의 이름을 옮겨요
  if (M.fac === 'frog') M.fac = 'bun';
  if (M.fstat.frog) { M.fstat.bun[0] += M.fstat.frog[0] | 0; M.fstat.bun[1] += M.fstat.frog[1] | 0; delete M.fstat.frog; }
  for (const [a, b] of [['frog10', 'bun10'], ['frog50', 'bun50']]) if (M.achv[a]) { M.achv[b] = M.achv[b] || M.achv[a]; delete M.achv[a]; if (M.badge === a) M.badge = b; }
  for (const h of M.history) if (h.fac === 'frog') h.fac = 'bun';
  if (!['ham', 'pen', 'bun'].includes(M.fac)) M.fac = 'ham';

  let saveT = null;
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* 무시 */ } }, 120); }
  function saveNow() { clearTimeout(saveT); try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* 무시 */ } }

  // ---------- 오늘의 미션 (한국 시간 자정에 바뀌어요) ----------
  const POOL = [
    { id: 'play', key: 'm_play', n: [2, 3], reward: 40 },
    { id: 'win', key: 'm_win', n: [1, 2], reward: 60 },
    { id: 'kill', key: 'm_kill', n: [30, 50], reward: 50 },
    { id: 'mine', key: 'm_mine', n: [1500, 3000], reward: 40 },
    { id: 'build', key: 'm_build', n: [5, 8], reward: 40 },
    { id: 'tank', key: 'm_tank', n: [2, 4], reward: 50 },
    { id: 'online', key: 'm_online', n: [1, 1], reward: 60 },
  ];
  function dayKey(now) { const k = new Date((now || Date.now()) + 9 * 3600 * 1000); return k.toISOString().slice(0, 10); }
  function msToNextDay(now) { const t = now || Date.now(); const k = t + 9 * 3600 * 1000; return 86400000 - (k % 86400000); }
  function seeded(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }
  function daily() {
    const day = dayKey();
    if (!M.daily || M.daily.day !== day) {
      const rnd = seeded(Array.from(day + M.secret.slice(0, 6)).reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) & 0x7fffffff);
      const pool = POOL.slice(); const list = [];
      while (list.length < 3) { const i = Math.floor(rnd() * pool.length); const p = pool.splice(i, 1)[0]; list.push({ id: p.id, key: p.key, goal: p.n[Math.floor(rnd() * p.n.length)], reward: p.reward, have: 0, got: false }); }
      M.daily = { day, list }; save();
    }
    return M.daily;
  }
  function bump(id, n) { const d = daily(); let changed = []; for (const m of d.list) if (m.id === id && !m.got && m.have < m.goal) { const was = m.have; m.have = Math.min(m.goal, m.have + n); if (was < m.goal && m.have >= m.goal) changed.push(m); } save(); return changed; }
  function claim(m) { if (m.got || m.have < m.goal) return 0; m.got = true; M.coins += m.reward; addXp(40); save(); return m.reward; }

  // ---------- 출석 보상 (하루 한 번, 7일마다 한 바퀴) ----------
  const ATTEND = [30, 40, 50, 60, 80, 100, 200];
  function attendState() { const a = M.attend || (M.attend = { n: 0, last: '' }); return { n: a.n, idx: a.n % 7, can: a.last !== dayKey() }; }
  function claimAttend() {
    const s = attendState(); if (!s.can) return 0;
    const c = ATTEND[s.idx]; M.coins += c; M.attend.n++; M.attend.last = dayKey(); save(); return c;
  }

  // ---------- 시즌 보상 (지난 시즌 가장 높았던 등급만큼 코인, 시즌마다 한 번) ----------
  const SEASON_COINS = [50, 100, 150, 250, 400, 600, 1000];
  function claimSeason(last) {
    if (!last || !last.season || M.seasonPaid === last.season) return 0;
    const i = Math.max(0, Rank.TIERS.findIndex((t) => t.id === last.tier));
    // 광고 보상(rw_season)을 받아 뒀으면 50% 더 줘요
    const c = M.seasonBoost ? Math.round(SEASON_COINS[i] * 1.5) : SEASON_COINS[i];
    M.seasonPaid = last.season; M.seasonBoost = false; M.coins += c; save();
    return c;
  }

  // ---------- 업적 ----------
  // goal과 have로 진행도를 보여 줘요. cat: 처음·전투·진영·팀전·랭크·모드
  const rk = () => M.rank || {};
  const peakScore = () => Math.max((M.peak && M.peak.score) || 0, rk().best || 0);
  const facW = (f) => (M.fstat[f] || [0, 0])[0];
  const onlineN = () => M.astat.online | 0;
  const A = (id, cat, reward, goal, have) => ({ id, cat, reward, goal, have, test: () => have() >= goal });
  const ACHV = [
    A('tut', 'start', 50, 1, () => (M.tutDone ? 1 : 0)),
    A('first_win', 'start', 50, 1, () => M.stats.wins),
    A('games10', 'start', 80, 10, () => M.stats.games),
    A('games100', 'start', 300, 100, () => M.stats.games),
    A('games500', 'start', 800, 500, () => M.stats.games),
    A('friend', 'start', 60, 1, () => M.stats.friend),
    A('watch', 'start', 40, 1, () => M.astat.watch),
    A('replay', 'start', 40, 1, () => M.astat.replay),
    A('kill100', 'battle', 80, 100, () => M.stats.kills),
    A('kill1000', 'battle', 300, 1000, () => M.stats.kills),
    A('kill5000', 'battle', 800, 5000, () => M.stats.kills),
    A('mine', 'battle', 120, 20000, () => M.stats.mined),
    A('build50', 'battle', 100, 50, () => M.stats.built),
    A('tank20', 'battle', 100, 20, () => M.stats.tanks),
    A('air20', 'battle', 120, 20, () => M.astat.air),
    A('research10', 'battle', 120, 10, () => M.astat.research),
    A('cheer10', 'battle', 100, 10, () => M.astat.cheer),
    A('fast', 'battle', 150, 1, () => M.stats.fastWin),
    A('ham10', 'faction', 150, 10, () => facW('ham')),
    A('pen10', 'faction', 150, 10, () => facW('pen')),
    A('bun10', 'faction', 150, 10, () => facW('bun')),
    A('allfac', 'faction', 200, 3, () => ['ham', 'pen', 'bun'].filter((f) => facW(f) > 0).length),
    A('ham50', 'faction', 400, 50, () => facW('ham')),
    A('pen50', 'faction', 400, 50, () => facW('pen')),
    A('bun50', 'faction', 400, 50, () => facW('bun')),
    A('team1', 'team', 80, 1, () => M.team[0]),
    A('team20', 'team', 300, 20, () => M.team[0]),
    A('win2', 'team', 100, 1, () => M.astat.win2),
    A('win3', 'team', 150, 1, () => M.astat.win3),
    A('hard', 'mode', 150, 1, () => M.bot[2][0]),
    A('hard10', 'mode', 400, 10, () => M.bot[2][0]),
    A('botstreak5', 'mode', 200, 5, () => M.astat.bestBotStreak),
    A('online10', 'mode', 150, 10, onlineN),
    A('online100', 'mode', 600, 100, onlineN),
    A('rank_win', 'rank', 100, 1, () => rk().w || M.mstat.rank[0]),
    A('rank10', 'rank', 150, 10, () => (M.mstat.rank[0] + M.mstat.rank[1])),
    A('rank50', 'rank', 400, 50, () => (M.mstat.rank[0] + M.mstat.rank[1])),
    A('streak5', 'rank', 200, 5, () => rk().bestStreak || 0),
    A('petal', 'rank', 100, Rank.TIERS[2].min, peakScore),
    A('berry', 'rank', 150, Rank.TIERS[3].min, peakScore),
    A('star', 'rank', 300, Rank.TIERS[4].min, peakScore),
    A('rainbow', 'rank', 500, Rank.TIERS[5].min, peakScore),
    A('crown', 'rank', 800, Rank.TIERS[6].min, peakScore),
  ];
  const ACHV_CATS = ['start', 'battle', 'faction', 'team', 'mode', 'rank'];
  // 진행도 0~1, 지금 값, 목표
  function achvProgress(a) { const h = Math.max(0, +a.have() || 0); return { k: Math.min(1, h / a.goal), have: Math.min(h, a.goal), goal: a.goal }; }
  function checkAchv() {
    const got = [];
    for (const a of ACHV) if (!M.achv[a.id] && a.test()) { M.achv[a.id] = Date.now(); M.coins += a.reward; got.push(a); }
    if (got.length) save();
    return got;
  }
  function setBadge(id) { if (id && !M.achv[id]) return false; M.badge = id || ''; save(); return true; }

  // ---------- 최고 도달 랭크 ----------
  // 서버가 보내 준 기록(peak, seasons)을 받아 두고, 오프라인에서도 보여 줘요
  function notePeak(p) {
    if (!p) return;
    const sc = Math.max(p.best || 0, p.score || 0);
    const cand = p.peak && p.peak.score >= sc ? p.peak : { score: sc, tier: Rank.tierOf(sc).id, season: (Rank.seasonOf().id), at: Date.now() };
    if (!M.peak || cand.score > M.peak.score) M.peak = Object.assign({}, cand);
    if (p.seasons) for (const k in p.seasons) { const v = p.seasons[k]; if (!M.seasons[k] || v.best >= M.seasons[k].best) M.seasons[k] = Object.assign({}, v); }
    const cur = Rank.seasonOf().id;
    if (p.games > 0 && (!M.seasons[cur] || sc > M.seasons[cur].best)) M.seasons[cur] = { best: sc, tier: Rank.tierOf(sc).id, w: p.w | 0, l: p.l | 0 };
    if (p.last && p.last.season && !M.seasons[p.last.season]) M.seasons[p.last.season] = { best: p.last.score, tier: p.last.tier, w: 0, l: 0 };
    save();
  }

  // ---------- 다시보기 (이 기기에 최근 12판) ----------
  const REP = 'pj_rep_';
  function saveReplay(rec) {
    const id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    const str = JSON.stringify(rec);
    for (let tries = 0; tries < 6; tries++) {
      try { localStorage.setItem(REP + id, str); break; } catch (e) {
        // 저장 공간이 모자라면 가장 오래된 다시보기부터 지워요
        const old = M.repIds.shift(); if (!old) return ''; try { localStorage.removeItem(REP + old); } catch (e2) { /* 무시 */ }
        if (tries === 5) return '';
      }
    }
    M.repIds.push(id);
    while (M.repIds.length > 12) { const old = M.repIds.shift(); try { localStorage.removeItem(REP + old); } catch (e) { /* 무시 */ } }
    for (const h of M.history) if (h.rep && !M.repIds.includes(h.rep)) h.rep = '';
    save();
    return id;
  }
  function loadReplay(id) {
    let r = null; try { r = JSON.parse(localStorage.getItem(REP + id) || 'null'); } catch (e) { return null; }
    // 예전 개구리 악단 다시보기는 토끼 악단으로 보여 줘요 (능력치는 같아요)
    if (r && r.facs) r.facs = r.facs.map((f) => (f === 'frog' ? 'bun' : f));
    if (r && r.roster) for (const x of r.roster) if (x && x.fac === 'frog') x.fac = 'bun';
    return r;
  }
  function hasReplay(id) { return !!id && M.repIds.includes(id); }

  // ---------- 상점 ----------
  const AV_PRICE = [0, 0, 150, 150, 200, 300, 0, 0, 150, 150, 200, 300, 0, 0, 150, 150, 200, 300];
  const FRAMES = [
    { id: '', price: 0 }, { id: 'gold', price: 400 }, { id: 'candy', price: 250 }, { id: 'leaf', price: 250 }, { id: 'night', price: 350 },
  ];
  function buyAv(i) { if (M.ownedAv.includes(i)) return true; if (M.coins < AV_PRICE[i]) return false; M.coins -= AV_PRICE[i]; M.ownedAv.push(i); save(); return true; }
  function buyFrame(id) { const f = FRAMES.find((x) => x.id === id); if (!f) return false; if (M.ownedFrames.includes(id)) return true; if (!pay(f.price, f.gem)) return false; M.ownedFrames.push(id); save(); return true; }

  // ---------- 진영 스킨 (색만 바뀌어요, 능력치는 같아요) ----------
  // price 가 0 이면 시즌 패스로만 받아요
  // gem 이 true 면 보석으로 사요
  const SKINS = [
    { fac: 'ham', id: 'choco', price: 800 }, { fac: 'ham', id: 'berry', price: 1200 }, { fac: 'ham', id: 'mango', price: 1000 }, { fac: 'ham', id: 'ninja', price: 60, gem: true }, { fac: 'ham', id: 'royal', price: 120, gem: true }, { fac: 'ham', id: 'snow', price: 0 },
    { fac: 'pen', id: 'sunset', price: 800 }, { fac: 'pen', id: 'night', price: 1200 }, { fac: 'pen', id: 'cherry', price: 1000 }, { fac: 'pen', id: 'ice', price: 60, gem: true }, { fac: 'pen', id: 'royal', price: 120, gem: true }, { fac: 'pen', id: 'mint', price: 0 },
    { fac: 'bun', id: 'cocoa', price: 800 }, { fac: 'bun', id: 'peach', price: 1200 }, { fac: 'bun', id: 'lilac', price: 1000 }, { fac: 'bun', id: 'mocha', price: 60, gem: true }, { fac: 'bun', id: 'royal', price: 120, gem: true }, { fac: 'bun', id: 'sky', price: 0 },
  ];
  const skinKey = (fac, id) => fac + ':' + id;
  const ownsSkin = (fac, id) => !id || M.ownedSkins.includes(skinKey(fac, id));
  function buySkin(fac, id) {
    const sk = SKINS.find((x) => x.fac === fac && x.id === id);
    if (!sk || !sk.price) return false;
    if (ownsSkin(fac, id)) return true;
    if (!pay(sk.price, sk.gem)) return false;
    M.ownedSkins.push(skinKey(fac, id)); save(); return true;
  }
  function wearSkin(fac, id) { if (!ownsSkin(fac, id)) return false; M.skin[fac] = id || ''; save(); return true; }
  const mySkin = (fac) => (M.skin[fac] && ownsSkin(fac, M.skin[fac]) ? M.skin[fac] : '');

  // ---------- 이모티콘 (12개 중 6개를 경기 중 바에 걸어요) ----------
  const EMO_N = 12;
  function setEmoSlot(slot, id) {
    if (!M.emos.includes(id) || slot < 0 || slot > 5) return false;
    const j = M.emoSlots.indexOf(id);
    if (j >= 0) M.emoSlots[j] = M.emoSlots[slot];
    M.emoSlots[slot] = id; save(); return true;
  }

  // ---------- 꾸미기 상점 (모두 겉모습만 바뀌어요. 능력치·속도·생산에는 아무 영향이 없어요) ----------
  function canPay(price, gem) { return gem ? M.gems >= price : M.coins >= price; }
  function pay(price, gem) { if (!canPay(price, gem)) return false; if (gem) M.gems -= price; else M.coins -= price; return true; }
  // 새 테두리 (gem: 보석)
  FRAMES.push({ id: 'heart', price: 300 }, { id: 'flower', price: 300 }, { id: 'ice', price: 450 }, { id: 'fire', price: 30, gem: true }, { id: 'rainbow', price: 50, gem: true }, { id: 'crown', price: 80, gem: true });
  const DECO = {
    title: [{ id: 'newbie', price: 0 }, { id: 'cuddle', price: 200 }, { id: 'snack', price: 200 }, { id: 'speed', price: 400 }, { id: 'wall', price: 400 }, { id: 'star', price: 600 }, { id: 'moon', price: 50, gem: true }, { id: 'king', price: 40, gem: true }, { id: 'legend', price: 80, gem: true }],
    win: [{ id: 'paper', price: 0 }, { id: 'star', price: 400 }, { id: 'heart', price: 400 }, { id: 'snow', price: 500 }, { id: 'firework', price: 40, gem: true }, { id: 'gold', price: 60, gem: true }],
    trail: [{ id: '', price: 0 }, { id: 'spark', price: 300 }, { id: 'heart', price: 350 }, { id: 'bubble', price: 350 }, { id: 'rainbow', price: 40, gem: true }],
    flag: [{ id: '', price: 0 }, { id: 'star', price: 300 }, { id: 'heart', price: 300 }, { id: 'flower', price: 350 }, { id: 'moon', price: 30, gem: true }, { id: 'crown', price: 40, gem: true }],
    // 유닛 스킨: 고른 유닛 한 종류만 색이 바뀌어요 (어느 진영으로 해도 같이 적용)
    uskin: [{ id: 'worker:shadow', price: 400 }, { id: 'scout:shadow', price: 500 }, { id: 'shooter:candy', price: 500 }, { id: 'soldier:gold', price: 600 }, { id: 'flyer:candy', price: 30, gem: true }, { id: 'tank:gold', price: 40, gem: true }],
    // 이모티콘 팩: 펭귄·토끼 얼굴로 12개씩 (번호 12~23, 24~35)
    emopack: [{ id: 'pen', price: 600 }, { id: 'bun', price: 30, gem: true }],
  };
  const EMO_PACKS = { pen: 12, bun: 24 };
  const EMO_ALL = 36;
  // 하나로 묶어 다루기: cat = 'av' | 'frame' | 'skin' | 'title' | 'win' | 'trail' | 'flag' | 'uskin' | 'emopack'
  function itemOf(cat, id) {
    if (cat === 'av') return AV_PRICE[id] !== undefined ? { cat, id, price: AV_PRICE[id] } : null;
    if (cat === 'frame') { const f = FRAMES.find((x) => x.id === id); return f ? { cat, id, price: f.price, gem: !!f.gem } : null; }
    if (cat === 'skin') { const [fac, sid] = String(id).split(':'); const k = SKINS.find((x) => x.fac === fac && x.id === sid); return k && k.price ? { cat, id, price: k.price, gem: !!k.gem } : null; }
    const d = DECO[cat] && DECO[cat].find((x) => x.id === id);
    return d ? { cat, id, price: d.price, gem: !!d.gem } : null;
  }
  function owns(cat, id) {
    if (cat === 'av') return M.ownedAv.includes(id);
    if (cat === 'frame') return M.ownedFrames.includes(id);
    if (cat === 'skin') { const [fac, sid] = String(id).split(':'); return ownsSkin(fac, sid); }
    return !!M.owned[cat] && M.owned[cat].includes(id);
  }
  function grant(cat, id) {
    if (owns(cat, id)) return;
    if (cat === 'av') M.ownedAv.push(id);
    else if (cat === 'frame') M.ownedFrames.push(id);
    else if (cat === 'skin') M.ownedSkins.push(id);
    else {
      M.owned[cat].push(id);
      if (cat === 'emopack' && EMO_PACKS[id] !== undefined) for (let i = 0; i < 12; i++) if (!M.emos.includes(EMO_PACKS[id] + i)) M.emos.push(EMO_PACKS[id] + i);
    }
  }
  // price 를 주면 그 값으로 사요 (오늘의 상품 할인)
  function buyItem(cat, id, price) {
    const it = itemOf(cat, id); if (!it) return false;
    if (owns(cat, id)) return true;
    if (!pay(price === undefined ? it.price : price, it.gem)) return false;
    grant(cat, id); save(); return true;
  }
  function wear(cat, id) {
    if (!owns(cat, id)) return false;
    if (cat === 'av') M.av = id;
    else if (cat === 'frame') M.frame = id;
    else if (cat === 'skin') { const [fac, sid] = String(id).split(':'); M.skin[fac] = sid; }
    else if (cat === 'uskin') { const [k, pal] = String(id).split(':'); M.uskin[k] = M.uskin[k] === pal ? '' : pal; }
    else if (M.deco[cat] !== undefined) M.deco[cat] = id;
    save(); return true;
  }
  function wearing(cat, id) {
    if (cat === 'av') return M.av === id;
    if (cat === 'frame') return M.frame === id;
    if (cat === 'skin') { const [fac, sid] = String(id).split(':'); return (M.skin[fac] || '') === sid; }
    if (cat === 'uskin') { const [k, pal] = String(id).split(':'); return M.uskin[k] === pal; }
    return M.deco[cat] === id;
  }
  const deco = (cat) => (M.deco[cat] && owns(cat, M.deco[cat]) ? M.deco[cat] : cat === 'title' ? 'newbie' : cat === 'win' ? 'paper' : '');
  const myUskins = () => { const o = {}; for (const k in M.uskin) if (M.uskin[k] && owns('uskin', k + ':' + M.uskin[k])) o[k] = 'u' + M.uskin[k]; return o; };
  // 살 수 있는 모든 꾸미기 (시즌 패스 전용은 빼요)
  function catalog() {
    const out = [];
    AV_PRICE.forEach((p, i) => { if (p) out.push({ cat: 'av', id: i, price: p }); });
    for (const f of FRAMES) if (f.price) out.push({ cat: 'frame', id: f.id, price: f.price, gem: !!f.gem });
    for (const k of SKINS) if (k.price) out.push({ cat: 'skin', id: k.fac + ':' + k.id, price: k.price, gem: !!k.gem });
    for (const c in DECO) for (const d of DECO[c]) if (d.price) out.push({ cat: c, id: d.id, price: d.price, gem: !!d.gem });
    return out;
  }
  // 오늘의 상품: 날짜로 섞어 아직 없는 것 3개를 30% 싸게 (하루 동안 그대로)
  const DEAL_OFF = 0.3;
  function todayDeals() {
    const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    if (M.deal.day !== day || !Array.isArray(M.deal.items)) {
      let seed = 0; for (const ch of day + M.secret) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const pool = catalog().filter((x) => !owns(x.cat, x.id));
      const pick = [];
      // 코인 둘, 보석 하나를 먼저 노려요
      for (const wantGem of [false, false, true]) {
        const c = pool.filter((x) => !!x.gem === wantGem && !pick.includes(x));
        const from = c.length ? c : pool.filter((x) => !pick.includes(x));
        if (from.length) pick.push(from[Math.floor(rnd() * from.length)]);
      }
      M.deal = { day, items: pick.map((x) => ({ cat: x.cat, id: x.id })) };
      save();
    }
    return M.deal.items.map((d) => { const it = itemOf(d.cat, d.id); return it ? Object.assign({}, it, { sale: Math.max(1, Math.round(it.price * (1 - DEAL_OFF))) }) : null; }).filter(Boolean);
  }
  // 보석 묶음 (게임 안 보석으로 사는 묶음, 따로 사는 것보다 싸요)
  const BUNDLES = [
    { id: 'party', price: 60, items: [['frame', 'heart'], ['win', 'heart'], ['trail', 'heart'], ['flag', 'heart']] },
    { id: 'royal', price: 280, items: [['skin', 'ham:royal'], ['skin', 'pen:royal'], ['skin', 'bun:royal'], ['frame', 'crown'], ['title', 'king']] },
    { id: 'emo', price: 50, items: [['emopack', 'pen'], ['emopack', 'bun']] },
  ];
  function bundleState(id) {
    const b = BUNDLES.find((x) => x.id === id); if (!b) return null;
    const left = b.items.filter(([c, i]) => !owns(c, i)).length;
    return { b, left, all: left === 0 };
  }
  function buyBundle(id) {
    const s2 = bundleState(id); if (!s2 || s2.all) return false;
    if (!pay(s2.b.price, true)) return false;
    for (const [c, i] of s2.b.items) grant(c, i);
    save(); return true;
  }
  // 보석으로 코인 바꾸기
  const COIN_PACKS = [{ coins: 500, gems: 20 }, { coins: 1500, gems: 50 }, { coins: 4000, gems: 120 }];
  function buyCoins(i) { const c = COIN_PACKS[i]; if (!c || !pay(c.gems, true)) return false; M.coins += c.coins; save(); return true; }
  // 광고 무료 상자: 코인이나 보석, 가끔 아직 없는 싼 꾸미기 하나
  function openFreeBox(rand) {
    const r = rand || Math.random;
    const roll = r();
    if (roll < 0.1) {
      const pool = catalog().filter((x) => !x.gem && x.price <= 400 && !owns(x.cat, x.id));
      if (pool.length) { const x = pool[Math.floor(r() * pool.length)]; grant(x.cat, x.id); save(); return { item: x }; }
    }
    if (roll < 0.42) { const n = 3 + Math.floor(r() * 6); M.gems += n; save(); return { gems: n }; }
    const n = 40 + Math.floor(r() * 7) * 10; M.coins += n; save(); return { coins: n };
  }

  // ---------- 시즌 패스 (랭크 시즌과 같이 매달 1일에 새로 시작) ----------
  // 30칸, 칸마다 경험치 100. 무료 칸은 누구나, 프리미엄 칸은 프리미엄 패스가 있어야 받아요 (결제는 출시 때 연결)
  const PASS_LV = 30, PASS_XP = 100;
  const PASS = Array.from({ length: PASS_LV }, (_, i) => {
    const lv = i + 1;
    const free = lv === 10 ? { emo: 6 } : lv === 20 ? { emo: 7 } : lv === 30 ? { c: 300 } : { c: lv % 5 === 0 ? 60 : 25 };
    const prem = { 5: { emo: 8 }, 10: { skin: 'ham:snow' }, 15: { emo: 9 }, 20: { skin: 'pen:mint' }, 25: { emo: 10 }, 28: { emo: 11 }, 30: { skin: 'bun:sky' } }[lv] || { c: 60 };
    return { lv, free, prem };
  });
  function grantPass(r) {
    if (!r) return;
    if (r.c) M.coins += r.c;
    if (r.emo !== undefined && !M.emos.includes(r.emo)) M.emos.push(r.emo);
    if (r.skin && !M.ownedSkins.includes(r.skin)) M.ownedSkins.push(r.skin);
  }
  // 시즌이 바뀌면 받을 수 있었는데 안 받은 칸을 모두 넣어 주고 새로 시작해요. 돌려준 보상 개수를 알려 줘요
  function passState() {
    const cur = Rank.seasonOf().id, P = M.pass;
    let rolled = 0;
    if (P.season !== cur) {
      if (P.season) {
        const lv = Math.min(PASS_LV, Math.floor(P.xp / PASS_XP));
        for (const x of PASS) if (x.lv <= lv) {
          if (!P.got.includes(x.lv)) { grantPass(x.free); rolled++; }
          if (P.prem && !P.pgot.includes(x.lv)) { grantPass(x.prem); rolled++; }
        }
      }
      M.pass = { season: cur, xp: 0, got: [], pgot: [], prem: false };
      save();
    }
    const xp = M.pass.xp, lv = Math.min(PASS_LV, Math.floor(xp / PASS_XP));
    return { lv, xp, into: lv >= PASS_LV ? PASS_XP : xp % PASS_XP, need: PASS_XP, prem: M.pass.prem, rolled };
  }
  function addXp(n) { passState(); const before = Math.floor(M.pass.xp / PASS_XP); M.pass.xp = Math.min(PASS_LV * PASS_XP, M.pass.xp + Math.max(0, n | 0)); save(); return Math.floor(M.pass.xp / PASS_XP) - before; }
  function claimPass(lv, prem) {
    const ps = passState(), x = PASS[lv - 1];
    if (!x || lv > ps.lv) return null;
    const list = prem ? M.pass.pgot : M.pass.got;
    if (prem && !M.pass.prem) return null;
    if (list.includes(lv)) return null;
    list.push(lv); grantPass(prem ? x.prem : x.free); save();
    return prem ? x.prem : x.free;
  }
  function passClaimable() { const ps = passState(); let n = 0; for (const x of PASS) if (x.lv <= ps.lv) { if (!M.pass.got.includes(x.lv)) n++; if (ps.prem && !M.pass.pgot.includes(x.lv)) n++; } return n; }

  // 경기 결과를 기록해요. kind: 'bot' | 'rank-bot' | 'free' | 'friend' | 'rank' | 'tut'
  function recordMatch(o) {
    const S = M.stats;
    S.games++; if (o.win) S.wins++;
    S.kills += o.kills || 0; S.mined += o.mined || 0; S.built += o.built || 0; S.tanks += o.tanks || 0;
    if (o.win && o.time < 360) S.fastWin++;
    if ((o.size | 0) > 1) M.team[o.win ? 0 : 1]++;
    if (o.kind === 'bot' || o.kind === 'tut') M.bot[o.level || 0][o.win ? 0 : 1]++;
    else if (o.kind === 'rank-bot') M.botRank[o.win ? 0 : 1]++;
    else if (o.kind === 'free' || o.kind === 'friend') M.free[o.win ? 0 : 1]++;
    if (o.kind === 'friend') S.friend++;
    // 전적과 진영별·모드별 승률
    const AS = M.astat, wi = o.win ? 0 : 1;
    AS.air += o.air || 0; AS.research += o.research || 0; AS.cheer += o.cheer || 0;
    if (o.fac && M.fstat[o.fac]) M.fstat[o.fac][wi]++;
    const mk = o.kind === 'rank-bot' ? 'rankbot' : o.kind === 'tut' ? 'bot' : M.mstat[o.kind] ? o.kind : 'bot';
    M.mstat[mk][wi]++;
    if ((o.size | 0) > 1) { M.mstat.team[wi]++; if (o.win) AS['win' + Math.min(3, o.size)]++; }
    if (o.kind === 'rank' || o.kind === 'free' || o.kind === 'friend') AS.online++;
    if (o.kind === 'bot') { AS.botStreak = o.win ? AS.botStreak + 1 : 0; AS.bestBotStreak = Math.max(AS.bestBotStreak, AS.botStreak); }
    const hid = Date.now().toString(36);
    M.history.unshift({ id: hid, at: Date.now(), kind: o.kind, size: o.size | 0 || 1, lv: o.level | 0, fac: o.fac || M.fac, map: o.map | 0, us: o.us || [], them: o.them || [], win: !!o.win, dur: Math.round(o.time || 0), d: null, after: null, rep: o.rep || '', key: o.key || '' });
    if (M.history.length > 100) M.history.length = 100;
    const done = [];
    done.push(...bump('play', 1));
    if (o.win) done.push(...bump('win', 1));
    done.push(...bump('kill', o.kills || 0), ...bump('mine', Math.floor(o.mined || 0)), ...bump('build', o.built || 0), ...bump('tank', o.tanks || 0));
    if (o.kind === 'rank' || o.kind === 'free' || o.kind === 'friend') done.push(...bump('online', 1));
    const coins = o.win ? 20 : 8;
    M.coins += coins;
    // 시즌 패스 경험치: 온라인 대전은 더 많이, 튜토리얼은 없어요
    const onl = o.kind === 'rank' || o.kind === 'free' || o.kind === 'friend';
    const xp = o.kind === 'tut' ? 0 : onl ? (o.win ? 60 : 35) : (o.win ? 30 : 15);
    const passUp = addXp(xp);
    save();
    return { coins, xp, passUp, missions: done, achv: checkAchv(), hid };
  }

  function histSet(id, o) { const h = M.history.find((x) => x.id === id); if (h) { Object.assign(h, o); save(); } return h; }
  root.Meta = { M, save, ACHV_CATS, achvProgress, setBadge, notePeak, saveReplay, loadReplay, hasReplay, histSet, saveNow, daily, claim, ATTEND, attendState, claimAttend, SEASON_COINS, claimSeason, msToNextDay, ACHV, checkAchv, AV_PRICE, FRAMES, buyAv, buyFrame, recordMatch,
    SKINS, ownsSkin, buySkin, wearSkin, mySkin, EMO_N, EMO_ALL, EMO_PACKS, setEmoSlot, canPay, DECO, itemOf, owns, buyItem, wear, wearing, deco, myUskins, catalog, todayDeals, DEAL_OFF, BUNDLES, bundleState, buyBundle, COIN_PACKS, buyCoins, openFreeBox, PASS, PASS_LV, PASS_XP, passState, addXp, claimPass, passClaimable, reset: () => { localStorage.removeItem(KEY); } };
})(typeof self !== 'undefined' ? self : this);

/*
 * 뽀짝 대작전 — 게임 규칙(시뮬레이션)
 * 화면과 분리된 순수 로직이라 브라우저, 앱, 서버(Node) 어디서나 돌아가요.
 * 두 진영: 햄찌 연합(ham) / 펭귄 원정대(pen). 자원: 별사탕.
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Sim = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const W = 1200, H = 2000;
  const MAX_SUPPLY = 100;
  const GAP = 30; // 건물·별사탕 사이 최소 간격 (유닛 한 마리가 지나갈 만큼)
  let CUR = null; // 지금 돌리는 판 (moveTo 가 막힌 길을 돌아갈 때 써요)
  const CARRY = 5;
  const MINE_TIME = 1.3;

  // aa: 공중 유닛을 맞힐 수 있어요. air: 하늘을 날아요 (대공 유닛·망루만 맞힐 수 있어요).
  // bonus: 특정 상대에게 더 아픈 공격. heal: 아군 치료. aura: 둘레 아군 강화 (토끼 합창단).
  const UNITS = {
    worker: { hp: 45, speed: 78, dmg: 4, range: 14, cd: 1.1, cost: 50, time: 9, supply: 1, r: 11, sight: 120 },
    soldier: { hp: 100, speed: 80, dmg: 10, range: 16, cd: 0.9, cost: 50, time: 13, supply: 1, r: 13, sight: 210 },
    shooter: { hp: 80, speed: 74, dmg: 15, range: 125, cd: 1.0, cost: 75, time: 15, supply: 1, r: 12, sight: 220, aa: true, bonus: { flyer: 1.5 } },
    scout: { hp: 78, speed: 125, dmg: 7, range: 16, cd: 0.7, cost: 50, time: 10, supply: 1, r: 11, sight: 250, bonus: { worker: 2, tank: 3, support: 1.5 } },
    support: { hp: 60, speed: 76, dmg: 0, range: 95, cd: 1.0, cost: 75, time: 16, supply: 1, r: 11, sight: 220, heal: 10 },
    tank: { hp: 200, speed: 52, dmg: 24, splash: 32, range: 175, cd: 2.8, cost: 150, time: 22, supply: 3, r: 19, sight: 230, bonus: { b: 1.4 } },
    flyer: { hp: 95, speed: 112, dmg: 9, range: 95, cd: 0.85, cost: 100, time: 18, supply: 2, r: 13, sight: 250, air: true, aa: true, bonus: { flyer: 1.3 } },
  };
  const BUILDS = {
    base: { hp: 1500, cost: 400, time: 50, r: 50, supply: 10, trains: ['worker'] },
    house: { hp: 350, cost: 100, time: 18, r: 26, supply: 8 },
    barracks: { hp: 700, cost: 150, time: 25, r: 36, trains: ['soldier', 'shooter', 'scout', 'support'] },
    workshop: { hp: 700, cost: 200, time: 30, r: 36, trains: ['tank'], needs: 'barracks' },
    tower: { hp: 450, cost: 125, time: 20, r: 22, dmg: 12, range: 165, cd: 0.9, aa: true },
    nest: { hp: 650, cost: 175, time: 28, r: 34, trains: ['flyer'], needs: 'barracks' },
  };
  // 진영마다 다른 플레이 방식
  //  햄찌 연합: 싸고 빨리 뽑지만 유닛이 조금 약해요.
  //  펭귄 원정대: 건물이 튼튼하고, 내 건물 근처 얼음길에서 빨라져요. 확장(새 본진)이 비싸고 느려요.
  //  토끼 악단: 유닛이 비싸지만 강하고, 합창단 노래가 둘레 아군을 강하게 해요. 응원을 더 자주 써요.
  const FACTIONS = {
    ham: { unitCost: 0.85, unitTime: 0.85, unitHp: 0.86, unitDmg: 1, bldHp: 1, baseCost: 1, baseTime: 1, cheerCd: 40 },
    pen: { unitCost: 1, unitTime: 1, unitHp: 1.04, unitDmg: 1, bldHp: 1.25, baseCost: 1.25, baseTime: 1.3, cheerCd: 40, ice: { range: 230, speed: 1.22, worker: 1.08 } },
    bun: { unitCost: 1.1, unitTime: 1.05, unitHp: 1.15, unitDmg: 1.12, bldHp: 1, baseCost: 1, baseTime: 1, cheerCd: 30, choir: { range: 140, dmg: 1.25, speed: 1.1 } },
  };
  const FAC_IDS = Object.keys(FACTIONS);
  const facOf = (g, p) => FACTIONS[g.players[p].fac] || FACTIONS.ham;
  function costOf(fac, kind) {
    const F = FACTIONS[fac] || FACTIONS.ham;
    if (UNITS[kind]) return kind === 'worker' ? UNITS[kind].cost : Math.round(UNITS[kind].cost * F.unitCost / 5) * 5;
    if (BUILDS[kind]) return kind === 'base' ? Math.round(BUILDS[kind].cost * F.baseCost / 5) * 5 : BUILDS[kind].cost;
    return 0;
  }
  function timeOf(fac, kind) {
    const F = FACTIONS[fac] || FACTIONS.ham;
    if (UNITS[kind]) return kind === 'worker' ? UNITS[kind].time : UNITS[kind].time * F.unitTime;
    return BUILDS[kind].time * (kind === 'base' ? F.baseTime : 1);
  }
  function hpOf(fac, kind) {
    const F = FACTIONS[fac] || FACTIONS.ham;
    if (UNITS[kind]) return Math.round(UNITS[kind].hp * (kind === 'worker' ? 1 : F.unitHp));
    return Math.round(BUILDS[kind].hp * F.bldHp);
  }
  // a가 t를 때릴 수 있나요? (공중은 대공만)
  function canHit(a, t) {
    const ta = t.cls === 'u' && UNITS[t.kind].air;
    const st = a.cls === 'b' ? BUILDS[a.kind] : UNITS[a.kind];
    if (!st || !st.dmg) return false;
    return ta ? !!st.aa : true;
  }
  // 공방에서 하는 연구 (한 번씩만). 군대 유닛(일꾼 빼고)에 적용돼요.
  const RESEARCH = {
    atk: { cost: 150, time: 40, mul: 1.2 },
    hp: { cost: 150, time: 40, mul: 1.25 },
  };
  const RESEARCH_KINDS = Object.keys(RESEARCH);
  // 응원: 고른 군대가 6초 동안 빨라지고 더 자주 공격해요. 40초마다 한 번.
  const CHEER = { dur: 6, cd: 40, speed: 1.4, rate: 0.8 };
  const UNIT_KINDS = Object.keys(UNITS);
  const BUILD_KINDS = Object.keys(BUILDS);
  const START_BASES = [{ x: 600, y: 1780 }, { x: 600, y: 220 }];
  const EXPANSIONS = [{ x: 170, y: 1000, side: -1 }, { x: 1030, y: 1000, side: 1 }];
  const GOLD_CARRY = 8;
  // 맵 3장. 모두 가운데 점을 기준으로 뒤집으면 같은 모양이라 양쪽이 공평해요.
  const MAPS = [
    { id: 'meadow', bases: START_BASES, exps: EXPANSIONS, gold: [] },
    { id: 'golden', bases: START_BASES,
      exps: [{ x: 190, y: 1330, side: -1 }, { x: 1010, y: 670, side: 1 }],
      gold: [{ x: 530, y: 1000 }, { x: 670, y: 1000 }, { x: 600, y: 935 }, { x: 600, y: 1065 }] },
    { id: 'snow', bases: [{ x: 330, y: 1780 }, { x: 870, y: 220 }],
      exps: [{ x: 170, y: 1060, side: -1 }, { x: 1030, y: 940, side: 1 }, { x: 1030, y: 1620, side: 1 }, { x: 170, y: 380, side: -1 }],
      gold: [] },
  ];

  // 팀전 자리: 팀 0은 아래쪽, 팀 1은 위쪽. 플레이어 번호 p의 팀은 p % 2, 팀 안 순서는 p >> 1 이에요.
  // 1대1은 맵마다 정한 자리를 그대로 쓰고, 2대2·3대3은 아래·위 줄에 나란히 서요 (가운데 점 기준 대칭이라 공평해요).
  const TEAM_X = { 2: [330, 870], 3: [200, 600, 1000] };
  const TEAM_EXPS = {
    2: [{ x: 170, y: 1450, side: -1 }, { x: 1030, y: 550, side: 1 }],
    3: [{ x: 170, y: 1450, side: -1 }, { x: 1030, y: 550, side: 1 }, { x: 1030, y: 1450, side: 1 }, { x: 170, y: 550, side: -1 }],
  };
  function layout(mapId, size) {
    const map = MAPS[Math.max(0, Math.min(MAPS.length - 1, mapId | 0))];
    size = Math.max(1, Math.min(3, size | 0));
    if (size === 1) return { bases: map.bases, exps: map.exps };
    const bases = [];
    for (let p = 0; p < size * 2; p++) {
      const x = TEAM_X[size][p >> 1];
      bases.push((p & 1) ? { x: W - x, y: 220 } : { x, y: 1780 });
    }
    const exps = map.exps.slice();
    for (const e of TEAM_EXPS[size]) if (!exps.some((o) => Math.hypot(o.x - e.x, o.y - e.y) < 320)) exps.push(e);
    return { bases, exps };
  }
  const teamOf = (g, p) => (g.players[p] ? g.players[p].team : p & 1);
  const ally = (g, a, b) => a === b || teamOf(g, a) === teamOf(g, b);

  const d2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };
  const dist = (a, b) => Math.sqrt(d2(a, b));

  // ---------------- 게임 만들기 ----------------
  function createGame(opts) {
    opts = opts || {};
    const size = Math.max(1, Math.min(3, opts.size | 0 || 1)), n = size * 2;
    const facs = [];
    for (let p = 0; p < n; p++) {
      const f = (opts.facs && opts.facs[p]) || (p === 0 ? opts.fac0 : p === 1 ? opts.fac1 : null);
      facs.push(FACTIONS[f] ? f : FAC_IDS[p % FAC_IDS.length]);
    }
    const g = {
      W, H, time: 0, nextId: 1, ents: [], res: [], projs: [], events: [],
      byId: new Map(), resById: new Map(),
      players: facs.map((f, p) => mkPlayer(f, p & 1)), size,
      incomeMul: facs.map(() => 1), winner: -1, over: false,
      // 같은 seed와 같은 명령이면 같은 판이 나와요 (다시보기가 이걸로 돌아가요)
      seed: (opts.seed >>> 0) || ((Math.random() * 4294967296) >>> 0) || 1, steps: 0,
      log: opts.log ? [] : null,
    };
    g.rs = g.seed;
    // 꾸미기(스킨)는 그림만 바꿔요. 능력치는 같아요
    g.players.forEach((pl, p) => { const sk = opts.skins && opts.skins[p]; pl.skin = typeof sk === 'string' && /^[a-z0-9]{1,10}$/.test(sk) ? sk : ''; });
    const map = MAPS[Math.max(0, Math.min(MAPS.length - 1, opts.map | 0))];
    const lay = layout(MAPS.indexOf(map), size);
    g.map = MAPS.indexOf(map); g.bases = lay.bases; g.exps = lay.exps;
    for (let p = 0; p < n; p++) {
      const b = lay.bases[p];
      addBuilding(g, 'base', p, b.x, b.y, true);
      // 본진 뒤쪽(맵 가장자리 쪽)으로 별사탕 7개
      const dir = (p & 1) ? -1 : 1;
      for (let i = 0; i < 7; i++) {
        const a = (20 + i * 23.3) * Math.PI / 180;
        addRes(g, b.x + Math.cos(a) * 165, b.y + dir * Math.sin(a) * 150, 1500);
      }
      for (let i = 0; i < 4; i++) {
        const u = addUnit(g, 'worker', p, b.x - 45 + i * 30, b.y - dir * 70);
        u.order = { t: 'gather', res: null, phase: 'go' };
      }
    }
    // 가운데 양옆 확장 자리
    for (const e of lay.exps) {
      for (let i = 0; i < 6; i++) {
        const a = (-70 + i * 28) * Math.PI / 180;
        addRes(g, e.x + e.side * Math.cos(a) * 120, e.y + Math.sin(a) * 130, 1500);
      }
    }
    // 황금 별사탕: 한 번에 더 많이 캐지만 양이 적고 맵 한가운데에 있어요
    for (const p of map.gold) addRes(g, p.x, p.y, 1000).gold = 1;
    recount(g);
    return g;
  }

  function mkPlayer(fac, team) {
    return { fac, team: team | 0, cand: 75, used: 0, cap: 0, lost: 0, killed: 0, mined: 0, attackedT: -99, up: { atk: 0, hp: 0 }, cheerAt: 0 };
  }

  function addUnit(g, kind, owner, x, y) {
    const st = UNITS[kind], hp = hpOf(g.players[owner].fac, kind);
    const u = {
      id: g.nextId++, cls: 'u', kind, owner, x, y, hp, maxhp: hp, r: st.r, air: !!st.air,
      order: { t: 'idle' }, cd: 0, fast: 0, buff: 0, carry: 0, face: teamOf(g, owner) === 0 ? 1 : -1, atkT: -9, mineT: 0, scanT: 0, tgt: 0, home: null,
    };
    g.ents.push(u); g.byId.set(u.id, u);
    return u;
  }

  function addBuilding(g, kind, owner, x, y, built) {
    const st = BUILDS[kind], hp = hpOf(g.players[owner].fac, kind);
    const b = {
      id: g.nextId++, cls: 'b', kind, owner, x, y, r: st.r, maxhp: hp,
      hp: built ? hp : hp * 0.1, built: !!built, prog: built ? 1 : 0,
      queue: [], qt: 0, cd: 0, rally: null, atkT: -9, face: 1, rs: null, rt: 0,
    };
    g.ents.push(b); g.byId.set(b.id, b);
    return b;
  }

  function addRes(g, x, y, amt) {
    const r = { id: g.nextId++, cls: 'r', x, y, amt, max: amt, r: 16 };
    g.res.push(r); g.resById.set(r.id, r);
    return r;
  }

  // ---------------- 도우미 ----------------
  function recount(g) {
    for (const pl of g.players) { pl.used = 0; pl.cap = 0; }
    for (const e of g.ents) {
      const pl = g.players[e.owner];
      if (e.cls === 'u') pl.used += UNITS[e.kind].supply;
      else {
        if (e.built && BUILDS[e.kind].supply) pl.cap += BUILDS[e.kind].supply;
        for (const k of e.queue) pl.used += UNITS[k].supply;
      }
    }
    for (const pl of g.players) pl.cap = Math.min(MAX_SUPPLY, pl.cap);
  }

  function hasBuilt(g, p, kind) {
    return g.ents.some((e) => e.owner === p && e.cls === 'b' && e.kind === kind && e.built);
  }

  function nearestOwnBase(g, u) {
    let best = null, bd = Infinity;
    for (const e of g.ents) {
      if (e.cls !== 'b' || e.owner !== u.owner || e.kind !== 'base' || !e.built) continue;
      const d = d2(e, u);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  function nearestRes(g, from, maxD, load) {
    let best = null, bd = Infinity;
    const md = maxD ? maxD * maxD : Infinity;
    for (const r of g.res) {
      if (r.amt <= 0) continue;
      const d = d2(r, from);
      if (d > md) continue;
      const score = d + (load ? (load.get(r.id) || 0) * 900 : 0);
      if (score < bd) { bd = score; best = r; }
    }
    return best;
  }

  function gatherLoad(g, owner) {
    const m = new Map();
    for (const e of g.ents) {
      if (e.cls === 'u' && e.owner === owner && e.order.t === 'gather' && e.order.res) {
        m.set(e.order.res, (m.get(e.order.res) || 0) + 1);
      }
    }
    return m;
  }

  function canPlace(g, p, kind, x, y) {
    const st = BUILDS[kind];
    if (!st) return 'bad';
    if (x < st.r + 10 || y < st.r + 10 || x > W - st.r - 10 || y > H - st.r - 10) return '맵 밖이에요';
    // 건물 사이에는 유닛이 지나갈 길(30)을 남겨요. 꽉 붙여 지으면 안에서 나온 유닛이 갇혀요
    for (const e of g.ents) {
      if (e.cls !== 'b') continue;
      if (dist(e, { x, y }) < e.r + st.r + GAP) return '다른 건물과 겹쳐요';
    }
    for (const r of g.res) {
      if (r.amt > 0 && dist(r, { x, y }) < r.r + st.r + (kind === 'base' ? 40 : GAP)) return '별사탕과 겹쳐요';
    }
    if (kind !== 'base') {
      let near = false;
      for (const e of g.ents) {
        if (e.cls === 'b' && e.owner === p && dist(e, { x, y }) < 430) { near = true; break; }
      }
      if (!near) return '내 건물 근처에만 지을 수 있어요';
    } else {
      for (const e of g.ents) {
        if (e.cls === 'b' && !ally(g, e.owner, p) && dist(e, { x, y }) < 350) return '적 건물과 너무 가까워요';
      }
    }
    if (st.needs && !hasBuilt(g, p, st.needs)) return '막사가 먼저 필요해요';
    return '';
  }

  // 판마다 정해진 난수 (mulberry32). 다시보기가 똑같이 흘러가게 해요
  function rnd(g) {
    let t = (g.rs = (g.rs + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---------------- 명령 ----------------
  function command(g, p, c) {
    if (!c || g.over) return false;
    // 좌표는 0.1 단위로 맞춰요 (다시보기 기록이 작아지고, 기록과 실제가 똑같아져요)
    if (isFinite(c.x) || isFinite(c.y)) { c = Object.assign({}, c); if (isFinite(c.x)) c.x = Math.round(c.x * 10) / 10; if (isFinite(c.y)) c.y = Math.round(c.y * 10) / 10; }
    if (g.log) g.log.push([g.steps, p, JSON.parse(JSON.stringify(c))]);
    const pl = g.players[p];
    const mine = (id) => { const e = g.byId.get(id); return e && e.owner === p ? e : null; };
    const units = Array.isArray(c.ids) ? c.ids.slice(0, 120).map(mine).filter((e) => e && e.cls === 'u') : [];

    switch (c.t) {
      case 'move': {
        if (!isFinite(c.x) || !isFinite(c.y)) return false;
        const n = units.length, cols = Math.ceil(Math.sqrt(n));
        units.forEach((u, i) => {
          const ox = ((i % cols) - (cols - 1) / 2) * 30;
          const oy = (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * 30;
          const x = clampX(c.x + ox), y = clampY(c.y + oy);
          u.home = null;
          u.order = (c.a && u.kind !== 'worker') ? { t: 'amove', x, y } : { t: 'move', x, y };
        });
        return units.length > 0;
      }
      case 'attack': {
        const t = g.byId.get(c.target);
        if (!t || ally(g, t.owner, p)) return false;
        let n = 0;
        for (const u of units) {
          u.home = null;
          if (canHit(u, t)) { u.order = { t: 'attack', target: t.id }; n++; }
          else if (u.kind !== 'worker') u.order = { t: 'amove', x: clampX(t.x), y: clampY(t.y) };
        }
        return units.length > 0;
      }
      case 'gather': {
        const r = g.resById.get(c.res);
        if (!r) return false;
        const load = gatherLoad(g, p);
        let ok = false;
        for (const u of units) {
          if (u.kind !== 'worker') continue;
          const pick = nearestRes(g, r, 220, load) || r;
          load.set(pick.id, (load.get(pick.id) || 0) + 1);
          u.order = { t: 'gather', res: pick.id, phase: u.carry > 0 ? 'return' : 'go' };
          ok = true;
        }
        return ok;
      }
      case 'stop': {
        for (const u of units) { u.order = { t: 'idle' }; u.home = null; }
        return units.length > 0;
      }
      case 'build': {
        const st = BUILDS[c.kind];
        if (!st || !isFinite(c.x) || !isFinite(c.y)) return false;
        const workers = units.filter((u) => u.kind === 'worker');
        if (!workers.length) return false;
        if (canPlace(g, p, c.kind, c.x, c.y)) return false;
        const bc = costOf(pl.fac, c.kind);
        if (pl.cand < bc) return false;
        let w = workers[0], bd = Infinity;
        for (const u of workers) { const d = d2(u, c); if (d < bd) { bd = d; w = u; } }
        pl.cand -= bc;
        w.order = { t: 'build', kind: c.kind, x: c.x, y: c.y };
        return true;
      }
      case 'train': {
        const b = mine(c.bid);
        if (!b || b.cls !== 'b' || !b.built) return false;
        const st = BUILDS[b.kind];
        if (!st.trains || st.trains.indexOf(c.kind) < 0) return false;
        const us = UNITS[c.kind];
        if (b.queue.length >= 5) return false;
        const uc = costOf(pl.fac, c.kind);
        if (pl.cand < uc) return false;
        if (pl.used + us.supply > pl.cap) return false;
        pl.cand -= uc;
        b.queue.push(c.kind);
        recount(g);
        return true;
      }
      case 'cheer': {
        if (g.time < pl.cheerAt) return false;
        const army = units.filter((u) => u.kind !== 'worker');
        if (!army.length) return false;
        for (const u of army) u.fast = CHEER.dur;
        pl.cheerAt = g.time + facOf(g, p).cheerCd;
        const c = army[0];
        (g.cmdEv || (g.cmdEv = [])).push({ t: 'cheer', owner: c.owner, x: c.x, y: c.y, n: army.length });
        return true;
      }
      case 'research': {
        const b = mine(c.bid);
        const rk = RESEARCH[c.k];
        if (!b || b.cls !== 'b' || !b.built || b.kind !== 'workshop' || !rk) return false;
        if (b.rs || pl.up[c.k]) return false;
        if (g.ents.some((e) => e.owner === b.owner && e.cls === 'b' && e.rs === c.k)) return false;
        if (pl.cand < rk.cost) return false;
        pl.cand -= rk.cost; b.rs = c.k; b.rt = 0;
        return true;
      }
      case 'cancel': {
        const b = mine(c.bid);
        if (!b || b.cls !== 'b') return false;
        if (b.built && !b.queue.length && b.rs) {
          pl.cand += RESEARCH[b.rs].cost; b.rs = null; b.rt = 0;
          return true;
        }
        if (!b.built) {
          pl.cand += Math.floor(costOf(pl.fac, b.kind) * 0.75);
          b.hp = 0; b.cancelled = true;
          return true;
        }
        if (!b.queue.length) return false;
        const k = b.queue.pop();
        pl.cand += costOf(pl.fac, k);
        if (!b.queue.length) b.qt = 0;
        recount(g);
        return true;
      }
      case 'rally': {
        const b = mine(c.bid);
        if (!b || b.cls !== 'b' || !isFinite(c.x) || !isFinite(c.y)) return false;
        b.rally = { x: clampX(c.x), y: clampY(c.y) };
        return true;
      }
    }
    return false;
  }

  const clampX = (x) => Math.max(20, Math.min(W - 20, x));
  const clampY = (y) => Math.max(20, Math.min(H - 20, y));

  // ---------------- 한 틱 진행 ----------------
  function step(g, dt) {
    if (g.over) return;
    g.steps = (g.steps | 0) + 1; CUR = g;
    g.time += dt;
    g.events.length = 0;
    if (g.cmdEv && g.cmdEv.length) { for (const ev of g.cmdEv) g.events.push(ev); g.cmdEv.length = 0; } // 명령으로 생긴 알림은 다음 틱에 보여요

    for (const e of g.ents) {
      if (e.hp <= 0) continue;
      if (e.cls === 'b') updBuilding(g, e, dt);
      else updUnit(g, e, dt);
    }
    updProjs(g, dt);
    separate(g, dt);

    // 죽은 것 정리
    let removed = false;
    for (const e of g.ents) {
      if (e.hp > 0) continue;
      removed = true;
      g.byId.delete(e.id);
      if (!e.cancelled) {
        g.players[e.owner].lost++;
        if (e.killer !== undefined && !ally(g, e.killer, e.owner)) g.players[e.killer].killed++;
      }
      g.events.push({ t: 'die', x: e.x, y: e.y, owner: e.owner, cls: e.cls, kind: e.kind });
    }
    if (removed) g.ents = g.ents.filter((e) => e.hp > 0);
    if (g.res.some((r) => r.amt <= 0)) {
      for (const r of g.res) if (r.amt <= 0) g.resById.delete(r.id);
      g.res = g.res.filter((r) => r.amt > 0);
    }
    recount(g);

    // 승패
    // 승패: 한 팀의 건물이 모두 없어지면 끝나요. winner는 이긴 팀 번호(1대1이면 플레이어 번호와 같아요).
    const alive = [false, false];
    for (const e of g.ents) if (e.cls === 'b') alive[teamOf(g, e.owner)] = true;
    if (!alive[0] || !alive[1]) {
      g.over = true;
      g.winner = alive[0] ? 0 : alive[1] ? 1 : -1;
      g.events.push({ t: 'over', winner: g.winner });
    }
  }

  function updBuilding(g, b, dt) {
    const st = BUILDS[b.kind], fac = g.players[b.owner].fac;
    if (g.boost && g.boost[b.owner]) dt *= g.boost[b.owner]; // 튜토리얼에서만: 짓기·만들기가 빨라요
    if (!b.built) {
      const bt = timeOf(fac, b.kind);
      b.prog += dt / bt;
      b.hp = Math.min(b.maxhp, b.hp + b.maxhp * 0.9 * dt / bt);
      if (b.prog >= 1) {
        b.prog = 1; b.built = true;
        g.events.push({ t: 'built', owner: b.owner, kind: b.kind, x: b.x, y: b.y });
      }
      return;
    }
    if (b.rs) {
      b.rt += dt;
      if (b.rt >= RESEARCH[b.rs].time) {
        const k = b.rs, pl = g.players[b.owner];
        pl.up[k] = 1; b.rs = null; b.rt = 0;
        if (k === 'hp') for (const e of g.ents) if (e.owner === b.owner && e.cls === 'u' && e.kind !== 'worker') { e.maxhp = Math.round(e.maxhp * RESEARCH.hp.mul); e.hp = Math.min(e.maxhp, e.hp * RESEARCH.hp.mul); }
        g.events.push({ t: 'research', owner: b.owner, k, x: b.x, y: b.y });
      }
    }
    if (b.queue.length) {
      b.qt += dt;
      const k = b.queue[0];
      if (b.qt >= timeOf(fac, k)) {
        b.qt = 0;
        b.queue.shift();
        spawnFrom(g, b, k);
      }
    }
    if (st.dmg) {
      b.cd -= dt;
      if (b.cd <= 0) {
        const t = findTarget(g, b, st.range + 10, true);
        if (t) {
          b.cd = st.cd; b.atkT = g.time;
          g.projs.push(proj(b, t, { spd: 420, dmg: st.dmg, splash: 0, owner: b.owner, k: 1, h0: 40 }));
        }
      }
    }
  }

  function spawnFrom(g, b, kind) {
    const center = { x: W / 2, y: H / 2 };
    const goal = b.rally || center;
    const a = Math.atan2(goal.y - b.y, goal.x - b.x) + (rnd(g) - 0.5) * 0.8;
    // 새 유닛은 건물 문 앞(내 화면에서 건물 아래쪽)에서 나와요. 맵 끝이라 자리가 없으면 가는 쪽 옆으로
    const door = teamOf(g, b.owner) === 0 ? 1 : -1, ur = UNITS[kind].r;
    const side = goal.x >= b.x ? 1 : -1;
    let sx = b.x + side * b.r * (0.15 + rnd(g) * 0.35), sy = b.y + door * (b.r + ur * 0.6 + 4);
    if (sy < ur + 22 || sy > H - ur - 22) { sx = b.x + side * (b.r + ur + 4); sy = b.y + door * b.r * 0.35; if (sx < ur + 22 || sx > W - ur - 22) { sx = b.x + Math.cos(a) * (b.r + 16); sy = b.y + Math.sin(a) * (b.r + 16); } }
    const u = addUnit(g, kind, b.owner, sx, sy);
    if (kind !== 'worker' && g.players[b.owner].up.hp) { u.maxhp = Math.round(u.maxhp * RESEARCH.hp.mul); u.hp = u.maxhp; }
    u.face = Math.cos(a) >= 0 ? 1 : -1;
    if (kind === 'worker') {
      u.order = { t: 'gather', res: null, phase: 'go' };
    } else if (b.rally) {
      u.order = { t: 'amove', x: b.rally.x + (rnd(g) - 0.5) * 40, y: b.rally.y + (rnd(g) - 0.5) * 40 };
    } else {
      u.order = { t: 'move', x: b.x + Math.cos(a) * (b.r + 70) + (rnd(g) - 0.5) * 50, y: b.y + Math.sin(a) * (b.r + 70) + (rnd(g) - 0.5) * 50 };
    }
    g.events.push({ t: 'trained', owner: b.owner, kind, x: u.x, y: u.y });
  }

  function findTarget(g, from, range, isB) {
    let best = null, bs = Infinity;
    const rr = range * range * 1.0;
    const fst = isB ? BUILDS[from.kind] : UNITS[from.kind];
    const hitsAir = !!fst.aa;
    for (const e of g.ents) {
      if (ally(g, e.owner, from.owner) || e.hp <= 0) continue;
      if (e.air && !hitsAir) continue;
      const d = d2(e, from) - e.r * e.r;
      if (d > rr) continue;
      const score = d + (e.cls === 'b' ? 40000 : 0) + (e.cls === 'u' && e.kind === 'worker' ? 8000 : 0);
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  }

  function moveTo(u, x, y, dt, arrive) {
    let dx = x - u.x, dy = y - u.y;
    let d = Math.sqrt(dx * dx + dy * dy);
    if (d <= arrive) { u.det = null; u.pd = null; return true; }
    if (!u.air && CUR) {
      // 1.5초마다 목표에 얼마나 가까워졌는지 봐요. 거의 안 가까워졌으면 건물 사이에 끼인 거예요
      u.pt = (u.pt || 0) + dt;
      if (u.pt >= 1.5) {
        const same = u.ptx !== undefined && Math.abs(u.ptx - x) + Math.abs(u.pty - y) < 40;
        if (same && u.pd != null && u.pd - d < 6 && !u.det && touchingSolid(CUR, u)) u.det = detour(CUR, u, x, y);
        u.pd = d; u.pt = 0; u.ptx = x; u.pty = y;
      }
      if (u.det) {
        u.det.life -= dt;
        const ex = u.det.x - u.x, ey = u.det.y - u.y, ed = Math.sqrt(ex * ex + ey * ey);
        if (ed < 6 || u.det.life <= 0) u.det = null;
        else { dx = ex; dy = ey; d = ed; x = u.det.x; y = u.det.y; }
      }
    }
    const s = Math.min(d, UNITS[u.kind].speed * (u.fast > 0 ? CHEER.speed : 1) * (u.spd || 1) * dt);
    u.x += (dx / d) * s; u.y += (dy / d) * s;
    if (Math.abs(dx) > 2) u.face = dx > 0 ? 1 : -1;
    return false;
  }

  function touchingSolid(g, u) {
    for (const s of g.ents) if (s.cls === 'b' && (s.x - u.x) ** 2 + (s.y - u.y) ** 2 < (s.r + u.r + 6) ** 2) return true;
    for (const s of g.res) if (s.amt > 0 && (s.x - u.x) ** 2 + (s.y - u.y) ** 2 < (s.r + u.r + 6) ** 2) return true;
    return false;
  }

  // 막힌 유닛이 갈 수 있는 옆길 한 점을 골라요: 건물을 뚫지 않고, 목표에 가장 가까워지는 곳
  function detour(g, u, gx, gy) {
    const solids = g.ents.filter((e) => e.cls === 'b' && (e.x - u.x) ** 2 + (e.y - u.y) ** 2 < 260 * 260).concat(g.res.filter((r) => r.amt > 0 && (r.x - u.x) ** 2 + (r.y - u.y) ** 2 < 260 * 260));
    const blocked = (px, py) => {
      const vx = px - u.x, vy = py - u.y, L2 = vx * vx + vy * vy || 1;
      for (const s of solids) {
        const rr = s.r + u.r - 1;
        if ((px - s.x) ** 2 + (py - s.y) ** 2 < (rr + 4) ** 2) return true;
        const t = Math.max(0, Math.min(1, ((s.x - u.x) * vx + (s.y - u.y) * vy) / L2));
        if (t <= 0) continue; // 지금 붙어 있는 건물에서 멀어지는 길은 괜찮아요
        const cx = u.x + vx * t - s.x, cy = u.y + vy * t - s.y;
        if (cx * cx + cy * cy < rr * rr) return true;
      }
      return false;
    };
    let best = null, bv = Infinity;
    for (const R of [50, 90, 140]) for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, px = clampX(u.x + Math.cos(a) * R), py = clampY(u.y + Math.sin(a) * R);
      if (blocked(px, py)) continue;
      const v = Math.hypot(gx - px, gy - py) + R * 0.25;
      if (v < bv) { bv = v; best = { x: px, y: py, life: 0.6 + R / 80 }; }
    }
    return best;
  }

  function damage(g, t, dmg, owner) {
    if (t.hp <= 0) return;
    t.hp -= dmg;
    if (t.hp <= 0) t.killer = owner;
    const pl = g.players[t.owner];
    if (g.time - pl.attackedT > 6) {
      pl.attackedT = g.time;
      g.events.push({ t: 'attacked', owner: t.owner, x: t.x, y: t.y });
    }
    g.events.push({ t: 'hit', x: t.x, y: t.y });
  }

  function engage(g, u, t, dt) {
    const st = UNITS[u.kind];
    const reach = st.range + t.r + u.r;
    const d = dist(u, t);
    if (d > reach) { moveTo(u, t.x, t.y, dt, reach - 2); return; }
    u.face = t.x >= u.x ? 1 : -1;
    if (u.cd > 0) return;
    u.cd = st.cd * (u.fast > 0 ? CHEER.rate : 1); u.atkT = g.time;
    let dmg = u.kind !== 'worker' && g.players[u.owner].up.atk ? st.dmg * RESEARCH.atk.mul : st.dmg;
    if (u.kind !== 'worker') dmg *= facOf(g, u.owner).unitDmg;
    if (u.buff > 0) dmg *= FACTIONS.bun.choir.dmg;
    if (st.bonus) dmg *= st.bonus[t.cls === 'b' ? 'b' : t.kind] || 1;
    if (st.range > 40) {
      const k = u.kind === 'tank' ? 2 : u.kind === 'flyer' ? 3 : 0;
      g.projs.push(proj(u, t, { spd: u.kind === 'tank' ? 300 : 430, dmg, splash: st.splash || 0, owner: u.owner, k, h0: u.air ? AIR_H : 10 }));
    } else {
      damage(g, t, dmg, u.owner);
    }
  }

  function updUnit(g, u, dt) {
    const st = UNITS[u.kind];
    u.cd -= dt;
    if (u.fast > 0) u.fast -= dt;
    if (u.buff > 0) u.buff -= dt;
    // 펭귄 얼음길과 토끼 합창
    u.auraT = (u.auraT || 0) - dt;
    if (u.auraT <= 0) {
      u.auraT = 0.4 + rnd(g) * 0.1;
      const F = facOf(g, u.owner);
      let spd = 1;
      if (F.ice && !u.air) {
        // 일꾼은 얼음길에서 조금만 빨라져요 (채집이 너무 빨라지지 않게)
        for (const e of g.ents) if (e.cls === 'b' && e.owner === u.owner && d2(e, u) < (F.ice.range + e.r) ** 2) { spd = u.kind === 'worker' ? F.ice.worker : F.ice.speed; break; }
      }
      u.ice = spd > 1 ? 1 : 0;
      if (F.choir && u.kind === 'support') {
        const rr = F.choir.range * F.choir.range;
        for (const e of g.ents) if (e.cls === 'u' && ally(g, e.owner, u.owner) && e !== u && e.kind !== 'worker' && d2(e, u) < rr) e.buff = 0.6;
        u.singT = g.time;
      }
      u.spd = spd;
    }
    if (u.buff > 0) u.spd = Math.max(u.spd || 1, FACTIONS.bun.choir.speed);
    if (st.heal && supportAct(g, u, st, dt)) return;
    const o = u.order;
    switch (o.t) {
      case 'move':
        if (moveTo(u, o.x, o.y, dt, 6)) u.order = { t: 'idle' };
        break;
      case 'attack': {
        const t = g.byId.get(o.target);
        if (!t || t.hp <= 0 || !canHit(u, t)) { u.order = { t: 'idle' }; break; }
        engage(g, u, t, dt);
        break;
      }
      case 'amove': {
        const t = st.dmg ? scan(g, u, dt) : null;
        if (t) engage(g, u, t, dt);
        else if (moveTo(u, o.x, o.y, dt, 14)) u.order = { t: 'idle' };
        break;
      }
      case 'gather':
        workerGather(g, u, o, dt);
        break;
      case 'build': {
        const bst = BUILDS[o.kind];
        if (!moveTo(u, o.x, o.y, dt, bst.r + u.r + 4)) break;
        const why = canPlace(g, u.owner, o.kind, o.x, o.y);
        if (why) {
          g.players[u.owner].cand += costOf(g.players[u.owner].fac, o.kind);
          g.events.push({ t: 'buildfail', owner: u.owner, why });
        } else {
          addBuilding(g, o.kind, u.owner, o.x, o.y, false);
          g.events.push({ t: 'placed', owner: u.owner, kind: o.kind, x: o.x, y: o.y });
        }
        u.order = { t: 'gather', res: null, phase: 'go' };
        break;
      }
      default: { // idle
        if (u.kind === 'worker' || !st.dmg) break;
        const t = scan(g, u, dt);
        if (t) {
          if (!u.home) u.home = { x: u.x, y: u.y };
          if (dist(u, u.home) > 320) { u.order = { t: 'move', x: u.home.x, y: u.home.y }; u.home = null; u.tgt = 0; break; }
          engage(g, u, t, dt);
        } else if (u.home) {
          if (moveTo(u, u.home.x, u.home.y, dt, 8)) u.home = null;
        }
      }
    }
    void st;
  }

  // 치료사: 다친 아군을 찾아 고쳐 줘요 (토끼 합창단은 치료 대신 노래).
  function supportAct(g, u, st, dt) {
    if (facOf(g, u.owner).choir) return false;
    if (u.order.t === 'move' || u.order.t === 'attack') return false;
    let best = null, bv = 1;
    const rr = (st.sight) * (st.sight);
    for (const e of g.ents) {
      if (e.cls !== 'u' || !ally(g, e.owner, u.owner) || e === u || e.hp >= e.maxhp) continue;
      if (d2(e, u) > rr) continue;
      const v = e.hp / e.maxhp;
      if (v < bv) { bv = v; best = e; }
    }
    if (!best) return false;
    const reach = st.range + best.r + u.r;
    if (dist(u, best) > reach) { moveTo(u, best.x, best.y, dt, reach - 4); return true; }
    u.face = best.x >= u.x ? 1 : -1;
    if (u.cd > 0) return true;
    u.cd = st.cd; u.atkT = g.time;
    best.hp = Math.min(best.maxhp, best.hp + st.heal);
    g.events.push({ t: 'heal', x: best.x, y: best.y, owner: u.owner });
    return true;
  }

  function scan(g, u, dt) {
    let t = u.tgt ? g.byId.get(u.tgt) : null;
    if (t && (t.hp <= 0 || d2(t, u) > Math.pow(UNITS[u.kind].sight + 80, 2))) t = null;
    u.scanT -= dt;
    if (u.scanT <= 0 || !t) {
      u.scanT = 0.3 + rnd(g) * 0.1;
      const n = findTarget(g, u, UNITS[u.kind].sight);
      if (n && (!t || (t.cls === 'b' && n.cls === 'u'))) t = n;
    }
    u.tgt = t ? t.id : 0;
    return t;
  }

  function workerGather(g, u, o, dt) {
    if (u.carry > 0) o.phase = 'return';
    if (o.phase === 'return') {
      const b = nearestOwnBase(g, u);
      if (!b) { u.order = { t: 'idle' }; return; }
      const reach = b.r + u.r + 4;
      if (dist(u, b) <= reach) {
        const pl = g.players[u.owner];
        const amt = u.carry * g.incomeMul[u.owner];
        pl.cand += amt; pl.mined += amt;
        u.carry = 0; o.phase = 'go';
      } else moveTo(u, b.x, b.y, dt, reach);
      return;
    }
    let r = o.res ? g.resById.get(o.res) : null;
    if (!r || r.amt <= 0) {
      const b = nearestOwnBase(g, u);
      r = nearestRes(g, o.res && o.lx ? { x: o.lx, y: o.ly } : (b || u), 600, gatherLoad(g, u.owner));
      if (!r) { u.order = { t: 'idle' }; return; }
      o.res = r.id;
    }
    o.lx = r.x; o.ly = r.y;
    const reach = r.r + u.r + 3;
    if (dist(u, r) > reach) { u.mineT = 0; moveTo(u, r.x, r.y, dt, reach); return; }
    u.mineT += dt;
    if (u.mineT >= MINE_TIME) {
      const take = Math.min(r.gold ? GOLD_CARRY : CARRY, r.amt);
      r.amt -= take; u.carry = take; u.mineT = 0; o.phase = 'return';
    }
  }

  // 투사체: 땅 위 높이 h(그림용)가 쏜 쪽 높이에서 맞을 쪽 높이로 바뀌어요. 공중 유닛은 AIR_H만큼 떠 있어요.
  const AIR_H = 34;
  function proj(from, t, o) {
    const d0 = Math.max(1, Math.hypot(t.x - from.x, t.y - from.y));
    const h1 = t.cls === 'u' ? (t.air ? AIR_H : 8) : 14;
    return Object.assign({ x: from.x, y: from.y, tid: t.id, tx: t.x, ty: t.y, d0, h1, h: o.h0 }, o);
  }
  function updProjs(g, dt) {
    for (const pr of g.projs) {
      const t = g.byId.get(pr.tid);
      if (t && t.hp > 0) { pr.tx = t.x; pr.ty = t.y; }
      const dx = pr.tx - pr.x, dy = pr.ty - pr.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const s = pr.spd * dt;
      if (d <= s + 4) {
        pr.done = true;
        if (pr.splash) {
          for (const e of g.ents) {
            if (ally(g, e.owner, pr.owner) || e.hp <= 0 || e.air) continue;
            if (dist(e, { x: pr.tx, y: pr.ty }) <= pr.splash + e.r) damage(g, e, pr.dmg * (e.cls === 'b' ? 1.4 : 1), pr.owner);
          }
          g.events.push({ t: 'boom', x: pr.tx, y: pr.ty });
        } else if (t && t.hp > 0) {
          damage(g, t, pr.dmg, pr.owner);
        }
      } else { pr.x += dx / d * s; pr.y += dy / d * s; }
      if (pr.h1 !== undefined) pr.h = pr.h1 + (pr.h0 - pr.h1) * Math.min(1, Math.max(0, d - s) / pr.d0);
    }
    g.projs = g.projs.filter((p) => !p.done);
  }

  function separate(g, dt) {
    const us = g.ents.filter((e) => e.cls === 'u' && !e.air);
    // 공중 유닛은 땅의 것과 부딪히지 않고, 저희끼리만 살짝 벌어져요
    const fl = g.ents.filter((e) => e.cls === 'u' && e.air);
    for (let i = 0; i < fl.length; i++) {
      const a = fl[i];
      for (let j = i + 1; j < fl.length; j++) {
        const b = fl[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        if (d >= min) continue;
        const push = (min - d) * 0.3, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
      a.x = clampX(a.x); a.y = clampY(a.y);
    }
    const solids = g.ents.filter((e) => e.cls === 'b').concat(g.res);
    for (let i = 0; i < us.length; i++) {
      const a = us[i];
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r - 2;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        if (d >= min) continue;
        // 일꾼끼리는 살짝만 밀어요 (채집할 때 뭉치지 않게)
        const k = (a.kind === 'worker' && b.kind === 'worker') ? 0.25 : 0.5;
        const push = (min - d) * k;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
      for (const s of solids) {
        const dx = a.x - s.x, dy = a.y - s.y;
        const min = a.r + s.r;
        if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        if (d < min) {
          a.x = s.x + dx / d * min; a.y = s.y + dy / d * min;
          // 가는 길이 건물에 막히면 옆으로 비켜 돌아가요 (건물 뒤로 가려다 멈추지 않게)
          const o = a.order;
          if (o && o.x !== undefined && s.cls === 'b') {
            const nx = dx / d, ny = dy / d, gx = o.x - a.x, gy = o.y - a.y;
            if (gx * nx + gy * ny < 0) {
              let tx = -ny, ty = nx;
              if (tx * gx + ty * gy < 0) { tx = -tx; ty = -ty; }
              const sp = UNITS[a.kind].speed * dt * 0.9;
              a.x += tx * sp; a.y += ty * sp;
            }
          }
        }
      }
      a.x = clampX(a.x); a.y = clampY(a.y);
    }
  }

  // ---------------- 네트워크용 압축 ----------------
  // 호스트가 게스트에게 보내는 화면 상태 (0.1초마다)
  function snapshot(g) {
    const ents = g.ents.map((e) => e.cls === 'u'
      ? [e.id, 0, UNIT_KINDS.indexOf(e.kind), e.owner, Math.round(e.x), Math.round(e.y), Math.ceil(e.hp), e.face, e.carry > 0 ? 1 : 0, Math.round((g.time - e.atkT) * 10), (e.fast > 0 ? 1 : 0) | (e.buff > 0 ? 2 : 0) | (e.ice ? 4 : 0) | (e.singT && g.time - e.singT < 0.6 ? 8 : 0)]
      : [e.id, 1, BUILD_KINDS.indexOf(e.kind), e.owner, Math.round(e.x), Math.round(e.y), Math.ceil(e.hp), e.built ? 1 : 0, Math.round(e.prog * 100),
        e.queue.map((k) => UNIT_KINDS.indexOf(k)), e.queue.length ? Math.round(e.qt / timeOf(g.players[e.owner].fac, e.queue[0]) * 100) : 0, Math.round((g.time - e.atkT) * 10),
        e.rs ? RESEARCH_KINDS.indexOf(e.rs) : -1, e.rs ? Math.round(e.rt / RESEARCH[e.rs].time * 100) : 0]);
    return {
      t: Math.round(g.time * 10) / 10,
      e: ents,
      r: g.res.map((r) => [r.id, Math.round(r.x), Math.round(r.y), r.amt, r.gold ? 1 : 0]),
      m: g.map | 0,
      z: g.size || 1,
      p: g.players.map((p) => [Math.floor(p.cand), p.used, p.cap, p.fac, p.killed, p.lost, Math.floor(p.mined), (p.up.atk ? 1 : 0) | (p.up.hp ? 2 : 0), Math.max(0, Math.ceil(p.cheerAt - g.time)), p.skin || '']),
      j: g.projs.map((p) => [Math.round(p.x), Math.round(p.y), p.k, Math.round(p.h || 0)]),
      v: g.events.filter((ev) => ev.t !== 'hit').slice(0, 20),
      w: g.over ? g.winner : -2,
    };
  }

  // 게스트 쪽에서 스냅샷을 화면용 상태로 풀기 (그리기 코드가 그대로 쓸 수 있는 모양)
  function fromSnapshot(s) {
    const facs = s.p.map((a) => a[3]);
    const ents = s.e.map((a) => a[1] === 0
      ? { id: a[0], cls: 'u', kind: UNIT_KINDS[a[2]], owner: a[3], x: a[4], y: a[5], hp: a[6], maxhp: hpOf(facs[a[3]], UNIT_KINDS[a[2]]), r: UNITS[UNIT_KINDS[a[2]]].r, air: !!UNITS[UNIT_KINDS[a[2]]].air, face: a[7], carry: a[8], atkAgo: a[9] / 10, fast: (a[10] & 1) ? 1 : 0, buff: (a[10] & 2) ? 1 : 0, ice: (a[10] & 4) ? 1 : 0, sing: (a[10] & 8) ? 1 : 0, order: { t: 'idle' } }
      : { id: a[0], cls: 'b', kind: BUILD_KINDS[a[2]], owner: a[3], x: a[4], y: a[5], hp: a[6], maxhp: hpOf(facs[a[3]], BUILD_KINDS[a[2]]), r: BUILDS[BUILD_KINDS[a[2]]].r, built: !!a[7], prog: a[8] / 100, queue: a[9].map((i) => UNIT_KINDS[i]), qprog: a[10] / 100, atkAgo: a[11] / 10, face: 1,
        rs: a[12] >= 0 ? RESEARCH_KINDS[a[12]] || null : null, rprog: (a[13] || 0) / 100 });
    const ups = s.p.map((a) => a[7] | 0);
    for (const e of ents) if (e.cls === 'u' && e.kind !== 'worker' && (ups[e.owner] & 2)) e.maxhp = Math.round(e.maxhp * RESEARCH.hp.mul);
    const byId = new Map(ents.map((e) => [e.id, e]));
    const res = s.r.map((a) => ({ id: a[0], cls: 'r', x: a[1], y: a[2], amt: a[3], max: a[4] ? 1000 : 1500, gold: a[4] | 0, r: 16 }));
    const size = s.z || 1, lay = layout(s.m | 0, size);
    return {
      W, H, time: s.t, map: s.m | 0, size, bases: lay.bases, exps: lay.exps, ents, byId, res, resById: new Map(res.map((r) => [r.id, r])),
      players: s.p.map((a, i) => ({ team: i & 1, cand: a[0], used: a[1], cap: a[2], fac: a[3], killed: a[4], lost: a[5], mined: a[6], up: { atk: (a[7] & 1) ? 1 : 0, hp: (a[7] & 2) ? 1 : 0 }, cheerLeft: a[8] || 0, skin: typeof a[9] === 'string' ? a[9] : '' })),
      projs: s.j.map((a) => ({ x: a[0], y: a[1], k: a[2], h: a[3] || 0 })),
      events: s.v || [], over: s.w !== -2, winner: s.w, remote: true,
    };
  }

  return {
    W, H, UNITS, BUILDS, UNIT_KINDS, BUILD_KINDS, MAX_SUPPLY, EXPANSIONS, START_BASES, MAPS, RESEARCH, RESEARCH_KINDS, CHEER, FACTIONS, FAC_IDS, AIR_H, layout, ally,
    costOf, timeOf, hpOf, canHit, createGame, addUnit, // addUnit: 시험용
    step, command, canPlace, snapshot, fromSnapshot, hasBuilt,
  };
});

/*
 * 뽀짝 대작전 — 봇 (상대가 없을 때)
 * 사람과 똑같은 명령(Sim.command)만 써요. 맵을 훔쳐보는 것 말고 반칙은 없어요.
 * 난이도: 0 쉬움, 1 보통, 2 어려움 (어려움은 채집 효율이 조금 더 좋아요)
 */
(function (root, factory) {
  const m = factory(root.Sim || (typeof require === 'function' ? require('./sim.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Bot = m;
})(typeof self !== 'undefined' ? self : this, function (Sim) {
  'use strict';

  const LEVELS = [
    { think: 1.6, income: 0.8, workers: 10, barracks: 1, firstAttack: 330, firstSize: 12, grow: 3, workshop: false, towers: 0, expand: false },
    { think: 1.0, income: 1.0, workers: 15, barracks: 2, firstAttack: 240, firstSize: 10, grow: 4, workshop: true, towers: 1, expand: false },
    { think: 0.6, income: 1.15, workers: 18, barracks: 3, firstAttack: 190, firstSize: 9, grow: 5, workshop: true, towers: 2, expand: true },
  ];

  // 봇 성격: 판마다 하나를 골라서 매번 다른 상대처럼 느껴지게 해요
  const STYLES = {
    balanced: {},
    rush: { workers: -4, firstAttack: -60, firstSize: -3, barracks: 1, meleeBias: 1.4 },
    turtle: { firstAttack: 80, firstSize: 5, towers: 2, alwaysTowers: true, tankBias: 1.6 },
    greedy: { workers: 5, firstAttack: 50, firstSize: 3, expandAt: 260, expand: true },
    sky: { firstAttack: 40, firstSize: 2, nestAt: 170, airBias: 2.2 },
  };
  const STYLE_IDS = Object.keys(STYLES);

  function createBot(g, p, level, style) {
    const base = LEVELS[Math.max(0, Math.min(2, level | 0))];
    if (!STYLES[style]) style = STYLE_IDS[Math.floor(Math.random() * STYLE_IDS.length)];
    const S2 = STYLES[style];
    const L = Object.assign({}, base, {
      workers: Math.max(6, base.workers + (S2.workers || 0)),
      firstAttack: Math.max(120, base.firstAttack + (S2.firstAttack || 0)),
      firstSize: Math.max(4, base.firstSize + (S2.firstSize || 0)),
      barracks: base.barracks + (S2.barracks || 0),
      towers: base.towers + (S2.towers || 0),
      expand: base.expand || (!!S2.expand && (level | 0) >= 1),
      expandAt: S2.expandAt || 400,
      alwaysTowers: !!S2.alwaysTowers,
      meleeBias: S2.meleeBias || 1, tankBias: S2.tankBias || 1,
      nestAt: S2.nestAt || 200, airBias: S2.airBias || 1,
    });
    g.incomeMul[p] = L.income;
    return { p, L, level: level | 0, style, t: 1, wave: 0, attackSize: L.firstSize, attacking: false, lastAttackT: -99, buildT: 0, regroupT: 0, harassT: 150 + Math.random() * 60, harass: [] };
  }

  function step(g, bot, dt) {
    if (g.over) return;
    bot.t -= dt;
    if (bot.t > 0) return;
    bot.t = bot.L.think * (0.8 + Math.random() * 0.4);
    think(g, bot);
  }

  function think(g, bot) {
    const p = bot.p, L = bot.L, me = g.players[p];
    const S = Sim;
    const mine = g.ents.filter((e) => e.owner === p);
    const units = mine.filter((e) => e.cls === 'u');
    const workers = units.filter((u) => u.kind === 'worker');
    const army = units.filter((u) => u.kind !== 'worker');
    const blds = mine.filter((e) => e.cls === 'b');
    const count = (k, builtOnly) => blds.filter((b) => b.kind === k && (!builtOnly || b.built)).length;
    const bases = blds.filter((b) => b.kind === 'base' && b.built);
    const home = bases[0] || blds[0];
    if (!home) return;
    const myTeam = me.team !== undefined ? me.team : (p & 1);
    const enemyDir = myTeam === 0 ? -1 : 1;
    const foe = (o) => o !== undefined && o >= 0 && !S.ally(g, o, p);
    const cmd = (c) => S.command(g, p, c);
    const pendingBuild = (k) => workers.some((w) => w.order.t === 'build' && w.order.kind === k);

    // 1) 노는 일꾼은 채집
    const idle = workers.filter((w) => w.order.t === 'idle');
    if (idle.length) {
      let near = null, bd = Infinity;
      for (const r of g.res) { const d = (r.x - home.x) ** 2 + (r.y - home.y) ** 2; if (d < bd) { bd = d; near = r; } }
      if (near) cmd({ t: 'gather', ids: idle.map((w) => w.id), res: near.id });
    }

    // 2) 일꾼 생산
    const wantWorkers = L.workers + (bases.length - 1) * 8;
    if (workers.length < wantWorkers) {
      for (const b of bases) {
        if (b.queue.length < 1 && me.cand >= 50) cmd({ t: 'train', bid: b.id, kind: 'worker' });
      }
    }

    // 3) 건설
    const builder = workers.find((w) => w.order.t === 'gather' && w.carry === 0) || workers[0];
    const cost = (k) => S.costOf(me.fac, k);
    // 적 구성 살피기 (공중이 있으면 대공을 늘려요)
    const foes = g.ents.filter((e) => foe(e.owner) && e.cls === 'u' && e.kind !== 'worker');
    const foeN = (k) => foes.filter((u) => u.kind === k).length;
    const foeAir = foes.filter((u) => u.air).length;
    const aaN = army.filter((u) => S.UNITS[u.kind].aa).length;
    const tryBuild = (kind, near, radius) => {
      if (!builder || me.cand < cost(kind)) return false;
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const rr = radius * (0.7 + Math.random() * 0.6);
        let x = near.x + Math.cos(a) * rr, y = near.y + Math.sin(a) * rr * 0.8;
        // 별사탕 반대쪽(맵 가운데 쪽)에 짓도록
        if ((y - near.y) * enemyDir < -20 && kind !== 'base') y = near.y + Math.abs(y - near.y) * enemyDir;
        if (!S.canPlace(g, p, kind, x, y)) return cmd({ t: 'build', ids: [builder.id], kind, x, y });
      }
      return false;
    };
    const unbuiltHouse = blds.some((b) => b.kind === 'house' && !b.built) || pendingBuild('house');
    // 앞에서부터 차례로 시도하고, 지을 자리가 없으면 다음 것으로 넘어가요
    const nB = count('barracks');
    const plans = [
      [me.cap < S.MAX_SUPPLY && me.cap - me.used <= 4 + count('barracks', true) * 2 && !unbuiltHouse, () => tryBuild('house', home, 170)],
      [nB < L.barracks && !pendingBuild('barracks') && workers.length >= 7 + Math.min(2, nB) * 2, () => tryBuild('barracks', home, 190)],
      [L.workshop && g.time > (L.nestAt < 200 ? 140 : 180) && count('workshop') < 1 && !pendingBuild('workshop') && S.hasBuilt(g, p, 'barracks'), () => tryBuild('workshop', home, 200)],
      [bot.level >= 1 && g.time > L.nestAt && count('nest') < 1 && !pendingBuild('nest') && S.hasBuilt(g, p, 'barracks') && count('barracks', true) >= 2, () => tryBuild('nest', home, 210)],
      [foeAir >= 2 && count('tower') < L.towers + 2 && !pendingBuild('tower') && g.time - me.attackedT < 40, () => tryBuild('tower', { x: home.x, y: home.y + enemyDir * 90 }, 90)],
      [L.expand && g.time > L.expandAt && bases.length < 2 && count('base') < 2 && !pendingBuild('base') && me.cand >= cost('base'), () => {
        const spot = (g.exps || S.EXPANSIONS).slice().sort((a, b) => ((a.x - home.x) ** 2 + (a.y - home.y) ** 2) - ((b.x - home.x) ** 2 + (b.y - home.y) ** 2))[0];
        const x = spot.x - spot.side * 10, y = spot.y;
        return !S.canPlace(g, p, 'base', x, y) && cmd({ t: 'build', ids: [builder.id], kind: 'base', x, y });
      }],
      [me.cand > 450 && nB < Math.min(5, L.barracks + 2) && !pendingBuild('barracks'), () => tryBuild('barracks', home, 200)],
      [count('tower') < L.towers && (L.alwaysTowers ? g.time > 150 : g.time - me.attackedT < 30) && !pendingBuild('tower'), () => tryBuild('tower', { x: home.x, y: home.y + enemyDir * 120 }, 80)],
    ];
    for (const [ok, fn] of plans) if (ok && builder && fn()) break;

    // 4) 군대 생산 (근접 50%, 원거리 35%, 대포 15%)
    for (const b of blds) {
      if (!b.built || b.queue.length >= 2) continue;
      if (b.kind === 'barracks') {
        // 바라는 비율과 지금 수를 비교해서 가장 모자란 걸 뽑아요
        const n = army.length;
        const want = {
          soldier: 3 * L.meleeBias + foeN('shooter') * 0.3,
          shooter: 2.4 + foeAir * 1.6 + foeN('scout') * 0.2,
          scout: n >= 3 ? 0.6 + foeN('tank') * 0.5 + (bot.style === 'rush' ? 0.6 : 0) : 0,
          support: n >= 5 ? 0.9 : 0,
        };
        let kind = 'soldier', best = -Infinity;
        const tot = Object.values(want).reduce((a, v) => a + v, 0);
        for (const k in want) {
          if (!want[k]) continue;
          const have = army.filter((u) => u.kind === k).length;
          const gap = want[k] / tot * (n + 1) - have;
          if (gap > best) { best = gap; kind = k; }
        }
        if (me.cand >= cost(kind) + (workers.length < wantWorkers ? 25 : 0)) cmd({ t: 'train', bid: b.id, kind });
      } else if (b.kind === 'nest') {
        const fl = army.filter((u) => u.kind === 'flyer').length;
        // 상대 대공이 많으면 비행을 덜 뽑아요
        const foeAA = foes.filter((u) => S.UNITS[u.kind].aa).length;
        const share = L.airBias * (foeAA > army.length * 0.8 ? 0.5 : 1);
        if (fl < 1 + army.length * share / 6 && me.cand >= cost('flyer')) cmd({ t: 'train', bid: b.id, kind: 'flyer' });
      } else if (b.kind === 'workshop') {
        const tanks = army.filter((u) => u.kind === 'tank').length;
        if (!b.rs && army.length >= 6) {
          const rk = !me.up.atk ? 'atk' : !me.up.hp ? 'hp' : null;
          if (rk && me.cand >= S.RESEARCH[rk].cost + 50) cmd({ t: 'research', bid: b.id, k: rk });
        }
        if (tanks < 1 + army.length * L.tankBias / 6 && me.cand >= cost('tank')) cmd({ t: 'train', bid: b.id, kind: 'tank' });
      }
    }

    // 사람처럼 싸우기 (보통·어려움): 원거리는 약한 적을 함께 노리고, 불리하면 물러났다가 다시 모여요
    const val = (e) => (e.cls === 'b' ? (e.kind === 'tower' ? 220 : 0) : S.costOf(g.players[e.owner].fac, e.kind)) * Math.max(0.15, e.hp / e.maxhp);
    const focus = () => {
      if (bot.level < 1 || !army.length) return;
      const ranged = army.filter((u) => S.UNITS[u.kind].range >= 90 && !S.UNITS[u.kind].heal);
      if (ranged.length < 2) return;
      const cx = ranged.reduce((s, u) => s + u.x, 0) / ranged.length, cy = ranged.reduce((s, u) => s + u.y, 0) / ranged.length;
      let best = null, bs = -Infinity;
      for (const e of g.ents) {
        if (!foe(e.owner) || e.cls !== 'u' || e.hp <= 0) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d > 230) continue;
        const st = S.UNITS[e.kind];
        // 곧 쓰러질 적, 응원단, 사수를 먼저. 가까울수록 좋아요
        const sc = (1 - e.hp / e.maxhp) * 2 + (st.heal ? 1.6 : 0) + (e.kind === 'shooter' ? 0.6 : 0) + (e.kind === 'tank' ? 0.5 : 0) - d / 260 - e.hp / 400;
        if (sc > bs) { bs = sc; best = e; }
      }
      if (!best) return;
      const ids = ranged.filter((u) => S.canHit(u, best) && (u.order.t !== 'attack' || u.order.target !== best.id) && Math.hypot(u.x - best.x, u.y - best.y) < S.UNITS[u.kind].range + best.r + 6).map((u) => u.id);
      if (ids.length) cmd({ t: 'attack', ids, target: best.id });
    };
    const fightOdds = (cx, cy) => {
      let mineV = 0, theirs = 0;
      for (const u of army) if ((u.x - cx) ** 2 + (u.y - cy) ** 2 < 330 * 330) mineV += val(u);
      for (const e of g.ents) {
        if (!foe(e.owner) || e.hp <= 0) continue;
        if (e.cls === 'u' && e.kind === 'worker') continue;
        if (e.cls === 'b' && e.kind !== 'tower') continue;
        if ((e.x - cx) ** 2 + (e.y - cy) ** 2 < 360 * 360) theirs += val(e);
      }
      return { mineV, theirs };
    };

    // 5) 방어: 내 건물 근처에 적이 오면 모두 출동
    let threat = null;
    // 내 건물뿐 아니라 가까운 아군 건물이 맞아도 도와줘요
    const guard = g.ents.filter((e) => e.cls === 'b' && S.ally(g, e.owner, p) && (e.owner === p || (e.x - home.x) ** 2 + (e.y - home.y) ** 2 < 700 * 700));
    for (const e of g.ents) {
      if (!foe(e.owner) || e.cls !== 'u') continue;
      for (const b of guard) {
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < 420 * 420) { threat = e; break; }
      }
      if (threat) break;
    }
    const armySupply = army.reduce((s, u) => s + S.UNITS[u.kind].supply, 0);
    // 공중 위협은 대공 유닛만 막을 수 있어요. 대공이 없으면 막기 대신 하던 일을 계속해요.
    if (threat && (!threat.air || aaN > 0)) {
      const defenders = army.filter((u) => u.order.t !== 'attack' && (!threat.air || S.UNITS[u.kind].aa));
      if (defenders.length) cmd({ t: 'move', a: true, ids: defenders.map((u) => u.id), x: threat.x, y: threat.y });
      focus();
      if (!threat.air) { bot.attacking = false; return; }
    }

    // 6) 공격
    // 인구가 거의 꽉 찼으면 더 모을 수 없으니 바로 나가요 (안 그러면 기다리기만 하다 비겨요)
    const maxed = me.used >= Math.min(S.MAX_SUPPLY, me.cap) - 4 && me.cap >= 40;
    // 오래 끌면(12분 넘게) 덜 모여도 나가고, 물러나지 않아요
    const late = g.time > 720;
    bot.attackSize = Math.min(bot.attackSize, Math.max(L.firstSize, S.MAX_SUPPLY - 30));
    const ready = g.time >= L.firstAttack && g.time >= bot.regroupT && (armySupply >= bot.attackSize || (maxed && armySupply >= 12) || (late && armySupply >= Math.min(bot.attackSize, 24)));
    if (ready && !bot.attacking) {
      bot.attacking = true;
      bot.wave++;
      bot.attackSize += L.grow;
      bot.lastAttackT = g.time;
    }
    if (bot.attacking) {
      const target = nearestEnemyBuilding(g, p, home);
      if (!target) return;
      const ids = army.filter((u) => !bot.harass.includes(u.id) && !(threat && threat.air && S.UNITS[u.kind].aa)).filter((u) => u.order.t === 'idle' || u.order.t === 'move' || (u.order.t === 'amove' && g.time - bot.lastAttackT > 8)).map((u) => u.id);
      if (ids.length) cmd({ t: 'move', a: true, ids, x: target.x, y: target.y });
      // 적 기지 가까이 가면 응원으로 한 번 힘을 내요 (쉬움 봇은 안 써요)
      if (bot.level >= 1 && g.time >= (g.players[p].cheerAt || 0) && army.some((u) => (u.x - target.x) ** 2 + (u.y - target.y) ** 2 < 320 * 320)) cmd({ t: 'cheer', ids: army.map((u) => u.id) });
      if (army.length <= 2) bot.attacking = false;
      // 앞선 무리가 크게 불리하면 물러나서 다시 모여요 (한 판에 몇 번만)
      if (bot.level >= 1 && army.length >= 3) {
        const front = army.slice().sort((a, b) => ((a.x - target.x) ** 2 + (a.y - target.y) ** 2) - ((b.x - target.x) ** 2 + (b.y - target.y) ** 2)).slice(0, Math.max(3, Math.ceil(army.length / 2)));
        const fx = front.reduce((s, u) => s + u.x, 0) / front.length, fy = front.reduce((s, u) => s + u.y, 0) / front.length;
        const o = fightOdds(fx, fy);
        const awayFromHome = (fx - home.x) ** 2 + (fy - home.y) ** 2 > 500 * 500;
        if (!late && awayFromHome && o.theirs > o.mineV * (bot.level >= 2 ? 1.45 : 1.8) && o.theirs > 250 && (bot.retreats || 0) < 4) {
          bot.retreats = (bot.retreats || 0) + 1;
          bot.attacking = false; bot.regroupT = g.time + 22; bot.attackSize = Math.max(bot.attackSize, armySupply + 3);
          cmd({ t: 'move', ids: army.map((u) => u.id), x: home.x, y: home.y + enemyDir * 230 });
          bot.retreatT = g.time;
          return;
        }
      }
      focus();
      return;
    }

    // 견제 (어려움 봇, 또는 서두르기 성격): 정찰병 몇 마리로 상대 일꾼을 괴롭히고, 다치면 돌아와요
    if ((bot.level >= 2 || (bot.level >= 1 && bot.style === 'rush')) && g.time >= bot.harassT) {
      const alive = bot.harass.map((id) => g.byId.get(id)).filter((u) => u && u.hp > 0);
      if (!alive.length) {
        const scouts = army.filter((u) => u.kind === 'scout' && u.order.t !== 'attack').slice(0, 3);
        const eb = nearestEnemyBuilding(g, p, home);
        if (scouts.length >= 2 && eb) {
          let rr = null, rd = Infinity;
          for (const r of g.res) { const d = (r.x - eb.x) ** 2 + (r.y - eb.y) ** 2; if (d < rd) { rd = d; rr = r; } }
          const tx = rr ? (rr.x + eb.x) / 2 : eb.x, ty = rr ? (rr.y + eb.y) / 2 : eb.y;
          bot.harass = scouts.map((u) => u.id);
          cmd({ t: 'move', a: true, ids: bot.harass, x: tx, y: ty });
        }
        bot.harassT = g.time + 70 + Math.random() * 40;
      }
    }
    if (bot.harass.length) {
      const alive = bot.harass.map((id) => g.byId.get(id)).filter((u) => u && u.hp > 0);
      const hurt = alive.filter((u) => u.hp < u.maxhp * 0.4);
      if (hurt.length) { cmd({ t: 'move', ids: hurt.map((u) => u.id), x: home.x, y: home.y + enemyDir * 200 }); bot.harass = alive.filter((u) => !hurt.includes(u)).map((u) => u.id); }
      else bot.harass = alive.map((u) => u.id);
      // 일꾼이 근처에 있으면 일꾼을 먼저 노려요
      for (const u of alive) {
        if (hurt.includes(u)) continue;
        let w = null, wd = 160 * 160;
        for (const e of g.ents) if (foe(e.owner) && e.kind === 'worker') { const d = (e.x - u.x) ** 2 + (e.y - u.y) ** 2; if (d < wd) { wd = d; w = e; } }
        if (w && (u.order.t !== 'attack' || u.order.target !== w.id)) cmd({ t: 'attack', ids: [u.id], target: w.id });
      }
    }

    // 7) 평소엔 본진 앞에 모여 있기
    const rally = { x: home.x + (Math.random() - 0.5) * 60, y: home.y + enemyDir * 230 };
    const loose = army.filter((u) => u.order.t === 'idle' && !bot.harass.includes(u.id) && ((u.x - rally.x) ** 2 + (u.y - rally.y) ** 2) > 140 * 140);
    if (loose.length) cmd({ t: 'move', a: true, ids: loose.map((u) => u.id), x: rally.x, y: rally.y });
  }

  function nearestEnemyBuilding(g, p, from) {
    let best = null, bd = Infinity;
    for (const e of g.ents) {
      if (e.cls !== 'b' || e.owner === undefined || e.owner < 0 || Sim.ally(g, e.owner, p)) continue;
      const d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  return { createBot, step, LEVELS, STYLES: STYLE_IDS };
});

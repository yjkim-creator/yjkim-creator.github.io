// 공책 골프의 규칙: 코스 생성, 공 물리, 타수와 기록. DOM 없이 브라우저와 node 테스트가 함께 쓴다.
// 좌표 단위는 모눈 한 칸이다. 코스는 W x H 칸이고 바깥 테두리는 항상 벽이다.
(function (root) {
  const W = 9;
  const H = 15;
  // 12-16 확장: ICE(수정테이프, 잘 미끄러짐)와 SLOPE_*(화살표 경사, 그쪽으로 공을 민다).
  const TILE = { WALL: 0, FLOOR: 1, SAND: 2, WATER: 3, BUMPER: 4, ICE: 5, SLOPE_N: 6, SLOPE_E: 7, SLOPE_S: 8, SLOPE_W: 9 };
  const SLOPE_DIR = { 6: [0, -1], 7: [1, 0], 8: [0, 1], 9: [-1, 0] };
  // 바닥 마찰(정지 직전 2.2)보다 약해서 공이 경사 위에 멈춰 있다가 저절로 굴러가지는 않는다.
  const SLOPE_ACC = 1.9;
  const BALL_R = 0.26;
  const CUP_R = 0.42;
  const BUMPER_R = 0.36;
  const MAX_SPEED = 17;
  const MIN_SPEED = 1.4;
  const CUP_SPEED = 8; // 이보다 빠르면 컵 위를 지나친다.
  const DT = 1 / 120;
  const SUB = 4;
  const STROKE_CAP = 8; // 이 타수까지 못 넣으면 공을 집어 들고 다음 홀로 간다.
  const HOLES_PER_DAY = 6;
  const MAX_STEPS = 120 * 20; // 한 번 친 공은 20초 안에 반드시 멈춘다.

  function hashString(text) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 코스 ----------

  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const tileOf = (hole, cx, cy) => (inside(cx, cy) ? hole.grid[cy * W + cx] : TILE.WALL);
  const tileAt = (hole, x, y) => tileOf(hole, Math.floor(x), Math.floor(y));
  const solid = (t) => t === TILE.WALL;
  const walkable = (t) => t === TILE.FLOOR || t === TILE.SAND || t === TILE.ICE || !!SLOPE_DIR[t];

  // 길은 2x2 칸 덩어리를 이어 파서 만든다. 길 위에는 벽, 물, 범퍼를 두지 않으므로
  // 공이 지나갈 폭 2칸짜리 통로가 티에서 컵까지 언제나 열려 있다.
  // opt(없으면 예전과 똑같은 코스): { sand, ice, slope: 덩어리 수, wet: 물 확률 더하기 }
  function generateHole(seed, tier, opt) {
    const r = rng(seed);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const grid = new Array(W * H).fill(TILE.WALL);
    const onPath = new Array(W * H).fill(false);
    const level = Math.max(0, Math.min(9, tier | 0));

    const carve = (x, y, path) => {
      if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return;
      grid[y * W + x] = TILE.FLOOR;
      if (path) onPath[y * W + x] = true;
    };
    const block = (x, y) => {
      carve(x, y, true); carve(x + 1, y, true); carve(x, y + 1, true); carve(x + 1, y + 1, true);
    };

    const legs = Math.min(4, 1 + Math.floor(level / 3) + ri(0, 1));
    const points = [{ x: ri(1, W - 3), y: H - 3 }];
    for (let i = 1; i <= legs; i += 1) {
      const last = i === legs;
      const span = (H - 4) / legs;
      const y = last ? ri(1, 2) : Math.max(2, Math.round(H - 3 - span * i + ri(-1, 1)));
      const prev = points[i - 1];
      let x = ri(1, W - 3);
      for (let tries = 0; tries < 6 && Math.abs(x - prev.x) < 2; tries += 1) x = ri(1, W - 3);
      points.push({ x, y });
    }

    let turns = 0;
    let lastDir = null;
    const go = (dir) => {
      if (lastDir && dir !== lastDir) turns += 1;
      lastDir = dir;
    };
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      block(p.x, p.y);
      if (i === 0) continue;
      const a = points[i - 1];
      const horizontalFirst = r() < 0.5;
      const moveX = (y) => {
        if (a.x === p.x) return;
        go('h');
        for (let x = Math.min(a.x, p.x); x <= Math.max(a.x, p.x); x += 1) block(x, y);
      };
      const moveY = (x) => {
        if (a.y === p.y) return;
        go('v');
        for (let y = Math.min(a.y, p.y); y <= Math.max(a.y, p.y); y += 1) block(x, y);
      };
      if (horizontalFirst) { moveX(a.y); moveY(p.x); } else { moveY(a.x); moveX(p.y); }
    }

    // 길 옆에 붙은 빈터. 물웅덩이와 범퍼는 여기에만 놓인다.
    const pathCells = [];
    onPath.forEach((v, i) => { if (v) pathCells.push(i); });
    const rooms = ri(1, 2) + Math.floor(level / 3);
    for (let n = 0; n < rooms; n += 1) {
      const base = pathCells[ri(0, pathCells.length - 1)];
      const bx = (base % W) + ri(-3, 2);
      const by = Math.floor(base / W) + ri(-3, 2);
      const w = ri(2, 3);
      const h = ri(2, 3);
      for (let y = by; y < by + h; y += 1) for (let x = bx; x < bx + w; x += 1) carve(x, y, false);
    }

    const spare = [];
    grid.forEach((t, i) => { if (t === TILE.FLOOR && !onPath[i]) spare.push(i); });
    const waterChance = opt && opt.wet ? Math.min(0.85, 0.15 + level * 0.08 + opt.wet) : Math.min(0.75, 0.15 + level * 0.08);
    const bumpers = [];
    for (const i of spare) {
      const roll = r();
      if (roll < waterChance) grid[i] = TILE.WATER;
      else if (roll < waterChance + 0.12 && bumpers.length < 3) {
        grid[i] = TILE.BUMPER;
        bumpers.push({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 });
      }
    }

    const sandPatches = level >= 1 ? ri(0, 1 + Math.floor(level / 3)) : 0;
    for (let n = 0; n < sandPatches; n += 1) {
      const start = pathCells[ri(0, pathCells.length - 1)];
      const sx = start % W;
      const sy = Math.floor(start / W);
      for (let y = sy; y < sy + 2; y += 1) {
        for (let x = sx; x < sx + 2; x += 1) if (inside(x, y) && onPath[y * W + x]) grid[y * W + x] = TILE.SAND;
      }
    }

    // 새 바닥은 따로 뽑은 난수로 길 위에만 깐다. 예전 코스(opt 없음)의 난수 순서는 그대로다.
    if (opt && (opt.sand || opt.ice || opt.slope)) {
      const r2 = rng((seed ^ 0x5bd1e995) >>> 0);
      const r2i = (a, b) => a + Math.floor(r2() * (b - a + 1));
      const patch = (tile, w, h) => {
        const start = pathCells[r2i(0, pathCells.length - 1)];
        const sx = start % W;
        const sy = Math.floor(start / W);
        for (let y = sy; y < sy + h; y += 1) {
          for (let x = sx; x < sx + w; x += 1) if (inside(x, y) && onPath[y * W + x]) grid[y * W + x] = tile;
        }
      };
      for (let n = 0; n < (opt.sand | 0); n += 1) patch(TILE.SAND, 2, 2);
      for (let n = 0; n < (opt.ice | 0); n += 1) patch(TILE.ICE, r2i(2, 3), r2i(2, 3));
      for (let n = 0; n < (opt.slope | 0); n += 1) patch(TILE.SLOPE_N + r2i(0, 3), 2, r2i(2, 3));
    }

    const tee = { x: points[0].x + 1, y: points[0].y + 1 };
    const end = points[points.length - 1];
    const cup = { x: end.x + 1, y: end.y + 1 };
    // 티와 컵 둘레 네 칸은 깨끗한 바닥으로 둔다.
    for (const p of [tee, cup]) {
      for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) grid[(p.y + dy) * W + p.x + dx] = TILE.FLOOR;
    }
    const hole = { grid, tee, cup, par: 3, bumpers, turns, seed: seed >>> 0, tier: level };
    // 파는 단순한 봇이 실제로 쳐 본 타수로 정한다. 사람은 벽을 맞혀 더 줄일 수 있다.
    const bot = playHoleWithBot(hole, 6);
    hole.par = Math.max(2, Math.min(5, bot === null ? 5 : bot));
    return hole;
  }

  function dailyHole(date, index) {
    return generateHole(hashString(`daily:${date}:${index}`), Math.min(9, index + 1));
  }

  // 31층부터 수정테이프, 46층부터 화살표 경사도 섞인다(30층까지는 예전 코스 그대로).
  function ladderHole(level) {
    const opt = level > 45 ? { ice: 1, slope: 1 } : level > 30 ? { ice: 1 } : undefined;
    return generateHole(hashString(`ladder:${level}`), Math.min(9, Math.floor(level / 3)), opt);
  }

  // ---------- 공책 투어: 공책 5권 x 9홀, 홀마다 별 0~3개 ----------

  const TOUR_HOLES = 9;
  const BOOKS = [
    { id: 'practice', tier: [0, 2], opt: undefined },
    { id: 'sand', tier: [2, 4], opt: { sand: 2 } },
    { id: 'pond', tier: [3, 5], opt: { wet: 0.2 } },
    { id: 'ice', tier: [3, 6], opt: { ice: 2 } },
    { id: 'slope', tier: [4, 7], opt: { slope: 2, ice: 1 } },
  ];
  const BOOK_NEED = [0, 14, 32, 52, 74]; // 그 공책이 열리는 데 필요한 별(전부 135개)
  // 봇이 4타 안에 넣는 코스만 골라 둔 덧붙임 번호(tools: 아래 tourSalt로 다시 만들 수 있다).
  const TOUR_SALT = [[0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,1,0,0],[0,0,0,1,0,0,0,0,0],[1,0,0,1,0,1,1,0,0],[1,1,0,2,3,1,1,0,6]];

  function tourSeed(book, i, salt) {
    return hashString(`tour:${BOOKS[book].id}:${i}:${salt}`);
  }
  function tourTier(book, i) {
    const t = BOOKS[book].tier;
    return t[0] + Math.round(((t[1] - t[0]) * i) / (TOUR_HOLES - 1));
  }
  function tourHole(book, i) {
    const b = Math.max(0, Math.min(BOOKS.length - 1, book | 0));
    const h = Math.max(0, Math.min(TOUR_HOLES - 1, i | 0));
    return generateHole(tourSeed(b, h, (TOUR_SALT[b] && TOUR_SALT[b][h]) || 0), tourTier(b, h), BOOKS[b].opt);
  }
  // 덧붙임 번호 찾기(개발용): 봇 파가 2~4이고 새 바닥이 실제로 깔린 첫 번호.
  function tourSalt(book, i) {
    for (let salt = 0; salt < 400; salt += 1) {
      const hole = generateHole(tourSeed(book, i, salt), tourTier(book, i), BOOKS[book].opt);
      const bot = playHoleWithBot(hole, 6);
      if (bot === null || bot > 4) continue;
      const o = BOOKS[book].opt || {};
      const has = (t) => hole.grid.some((v) => (t === 'slope' ? !!SLOPE_DIR[v] : v === t));
      if (o.ice && !has(TILE.ICE)) continue;
      if (o.slope && !has('slope')) continue;
      if (o.sand && !has(TILE.SAND)) continue;
      if (o.wet && !has(TILE.WATER)) continue;
      return salt;
    }
    return 0;
  }

  // 파 이하 3개, 파+1 2개, 그보다 많아도 넣으면 1개, 집어 들면 0개.
  function starsFor(strokes, par) {
    if (strokes > STROKE_CAP) return 0;
    if (strokes <= par) return 3;
    if (strokes === par + 1) return 2;
    return 1;
  }
  const tourKey = (book, i) => `${book}:${i}`;
  function tourStars(state, book) {
    let n = 0;
    for (const [k, v] of Object.entries((state.tour && state.tour.stars) || {})) {
      if (book === undefined || k.split(':')[0] === String(book)) n += v;
    }
    return n;
  }
  function bookOpen(state, book) {
    return book >= 0 && book < BOOKS.length && tourStars(state) >= BOOK_NEED[book];
  }
  function tourHoleOpen(state, book, i) {
    if (!bookOpen(state, book) || i < 0 || i >= TOUR_HOLES) return false;
    return i === 0 || state.tour.stars[tourKey(book, i - 1)] !== undefined;
  }
  function bookDone(state, book) {
    // 완주 = 아홉 홀을 모두 넣음(집어 든 홀은 별 0개라 빠진다).
    for (let i = 0; i < TOUR_HOLES; i += 1) if (!(state.tour.stars[tourKey(book, i)] >= 1)) return false;
    return true;
  }

  // ---------- 공 모음 ----------

  const BALLS = [
    { id: 'basic' },
    { id: 'eraser', stars: 6 },
    { id: 'button', stars: 15 },
    { id: 'marble', stars: 30 },
    { id: 'tennis', stars: 50 },
    { id: 'smile', stars: 75 },
    { id: 'melon', stars: 100 },
    { id: 'gold', stars: 135 },
    { id: 'star', aces: 1 },
    { id: 'rainbow', rounds: 7 },
    { id: 'basket', floor: 20 },
    { id: 'donut', floor: 50 },
  ];
  function ballOpen(state, ball) {
    const b = typeof ball === 'string' ? BALLS.find((x) => x.id === ball) : ball;
    if (!b) return false;
    if (b.stars) return tourStars(state) >= b.stars;
    if (b.aces) return state.stats.aces >= b.aces;
    if (b.rounds) return state.stats.rounds >= b.rounds;
    if (b.floor) return state.ladder.best >= b.floor; // 기록 화면의 '계단 최고'와 같은 수
    return true;
  }
  // 새로 열렸지만 아직 알려 주지 않은 공 id들.
  function newBalls(state) {
    return BALLS.filter((b) => ballOpen(state, b) && state.balls.seen.indexOf(b.id) < 0).map((b) => b.id);
  }

  // ---------- 물리 ----------

  function newBall(x, y) {
    return { x, y, vx: 0, vy: 0 };
  }

  function speedFor(power) {
    const p = Math.max(0, Math.min(1, power));
    return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * p;
  }

  function launch(ball, angle, power) {
    const s = speedFor(power);
    return { x: ball.x, y: ball.y, vx: Math.cos(angle) * s, vy: Math.sin(angle) * s };
  }

  function friction(tile, speed) {
    if (tile === TILE.SAND) return 9 + 2.4 * speed;
    if (tile === TILE.ICE) return 0.7 + 0.16 * speed;
    return 2.2 + 0.55 * speed;
  }

  // 공을 DT만큼 움직인다. 결과: 'roll' | 'stop' | 'cup' | 'water'. events에 부딪힘을 넣는다.
  function step(hole, ball, events) {
    const h = DT / SUB;
    for (let s = 0; s < SUB; s += 1) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed === 0) return 'stop';
      const under = tileAt(hole, ball.x, ball.y);
      const next = Math.max(0, speed - friction(under, speed) * h);
      ball.vx *= next / speed;
      ball.vy *= next / speed;
      const sl = SLOPE_DIR[under];
      if (sl && next > 0) { ball.vx += sl[0] * SLOPE_ACC * h; ball.vy += sl[1] * SLOPE_ACC * h; }
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      collideWalls(hole, ball, events);
      collideBumpers(hole, ball, events);

      const dc = Math.hypot(ball.x - hole.cup.x, ball.y - hole.cup.y);
      if (dc < CUP_R) {
        if (next < CUP_SPEED && dc < CUP_R - BALL_R * 0.4) {
          ball.x = hole.cup.x; ball.y = hole.cup.y; ball.vx = 0; ball.vy = 0;
          return 'cup';
        }
        if (next < CUP_SPEED) {
          // 컵 가장자리에서는 살짝 안쪽으로 끌린다.
          ball.vx += ((hole.cup.x - ball.x) / dc) * 6 * h;
          ball.vy += ((hole.cup.y - ball.y) / dc) * 6 * h;
        }
      }
      if (tileAt(hole, ball.x, ball.y) === TILE.WATER) return 'water';
      if (next < 0.06) { ball.vx = 0; ball.vy = 0; return 'stop'; }
    }
    return 'roll';
  }

  function collideWalls(hole, ball, events) {
    const R = BALL_R;
    for (let cy = Math.floor(ball.y - R); cy <= Math.floor(ball.y + R); cy += 1) {
      for (let cx = Math.floor(ball.x - R); cx <= Math.floor(ball.x + R); cx += 1) {
        if (!solid(tileOf(hole, cx, cy))) continue;
        const px = Math.max(cx, Math.min(ball.x, cx + 1));
        const py = Math.max(cy, Math.min(ball.y, cy + 1));
        let dx = ball.x - px;
        let dy = ball.y - py;
        let d = Math.hypot(dx, dy);
        if (d >= R) continue;
        if (d === 0) { // 중심이 벽 안에 들어간 드문 경우: 칸 중심의 반대쪽으로 민다.
          dx = ball.x - (cx + 0.5); dy = ball.y - (cy + 0.5); d = Math.hypot(dx, dy) || 1;
        }
        const nx = dx / d;
        const ny = dy / d;
        ball.x = px + nx * R;
        ball.y = py + ny * R;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= 1.72 * vn * nx;
          ball.vy -= 1.72 * vn * ny;
          if (events && -vn > 1) events.push({ type: 'wall', speed: -vn });
        }
      }
    }
  }

  function collideBumpers(hole, ball, events) {
    for (const b of hole.bumpers) {
      const dx = ball.x - b.x;
      const dy = ball.y - b.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d >= BALL_R + BUMPER_R) continue;
      const nx = dx / d;
      const ny = dy / d;
      ball.x = b.x + nx * (BALL_R + BUMPER_R);
      ball.y = b.y + ny * (BALL_R + BUMPER_R);
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 2.15 * vn * nx;
        ball.vy -= 2.15 * vn * ny;
        const s = Math.hypot(ball.vx, ball.vy);
        if (s > MAX_SPEED) { ball.vx *= MAX_SPEED / s; ball.vy *= MAX_SPEED / s; }
        if (events) events.push({ type: 'bumper', speed: -vn });
      }
    }
  }

  // 한 타를 끝까지 굴린다. 물에 빠지면 친 자리로 돌아간다.
  function simulate(hole, from, angle, power, keepPath) {
    const ball = launch(from, angle, power);
    const path = keepPath ? [{ x: ball.x, y: ball.y }] : null;
    const events = [];
    let result = 'roll';
    let steps = 0;
    while (result === 'roll' && steps < MAX_STEPS) {
      result = step(hole, ball, events);
      steps += 1;
      if (path && steps % 3 === 0) path.push({ x: ball.x, y: ball.y });
    }
    if (result === 'roll') result = 'stop';
    const end = result === 'water' ? { x: from.x, y: from.y } : { x: ball.x, y: ball.y };
    return { result, x: end.x, y: end.y, splash: result === 'water' ? { x: ball.x, y: ball.y } : null, events, steps, path };
  }

  // ---------- 길찾기 도우미 (테스트와 스크린샷용) ----------

  function distanceField(hole) {
    const dist = new Array(W * H).fill(Infinity);
    const start = Math.floor(hole.cup.y) * W + Math.floor(hole.cup.x);
    const queue = [start];
    dist[start] = 0;
    for (let q = 0; q < queue.length; q += 1) {
      const i = queue[q];
      const x = i % W;
      const y = Math.floor(i / W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inside(nx, ny)) continue;
        const j = ny * W + nx;
        if (dist[j] !== Infinity || !walkable(hole.grid[j])) continue;
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    }
    return dist;
  }

  function clearLine(hole, a, b) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(2, Math.ceil(len * 6));
    const ox = (-(b.y - a.y) / (len || 1)) * (BALL_R + 0.04);
    const oy = ((b.x - a.x) / (len || 1)) * (BALL_R + 0.04);
    for (let k = 0; k <= n; k += 1) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const y = a.y + ((b.y - a.y) * k) / n;
      for (const [sx, sy] of [[0, 0], [ox, oy], [-ox, -oy]]) {
        if (!walkable(tileAt(hole, x + sx, y + sy))) return false;
      }
      for (const bp of hole.bumpers) if (Math.hypot(x - bp.x, y - bp.y) < BALL_R + BUMPER_R + 0.05) return false;
    }
    return true;
  }

  // 바닥에서 거리 d를 굴러가게 하는 힘. 바닥 마찰만으로 계산한 근사다.
  function powerFor(distance) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      let v = speedFor(mid);
      let d = 0;
      while (v > 0.06) { d += v * DT; v -= friction(TILE.FLOOR, v) * DT; }
      if (d < distance) lo = mid; else hi = mid;
    }
    return hi;
  }

  // 보이는 칸 중 컵에 가장 가까운 곳을 겨냥하는 단순한 봇.
  function botShot(hole, ball, dist) {
    const field = dist || distanceField(hole);
    const target = { x: hole.cup.x, y: hole.cup.y };
    let best = Infinity;
    if (clearLine(hole, ball, hole.cup)) {
      best = -1;
    } else {
      for (let i = 0; i < W * H; i += 1) {
        if (field[i] === Infinity) continue;
        const c = { x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 };
        if (field[i] >= best) continue;
        if (!clearLine(hole, ball, c)) continue;
        best = field[i];
        target.x = c.x; target.y = c.y;
      }
    }
    const d = Math.hypot(target.x - ball.x, target.y - ball.y);
    const want = best === -1 ? d + 0.25 : d;
    const angle = Math.atan2(target.y - ball.y, target.x - ball.x);
    let power = powerFor(want);
    let safe = null;
    // 모래를 지나면 덜 굴러가므로 실제로 굴려 보며 힘을 몇 번 맞춘다. 물에 빠지는 힘은 쓰지 않는다.
    for (let k = 0; k < 6; k += 1) {
      const out = simulate(hole, ball, angle, power, false);
      if (out.result === 'cup') return { angle, power };
      if (out.result === 'water') { power *= 0.7; continue; }
      safe = power;
      const got = (out.x - ball.x) * Math.cos(angle) + (out.y - ball.y) * Math.sin(angle);
      if (got > want - 0.5 || power >= 1) break;
      power = Math.min(1, power * Math.min(1.8, Math.sqrt(want / Math.max(0.3, got))));
    }
    return { angle, power: safe === null ? power : safe };
  }

  function playHoleWithBot(hole, limit) {
    const field = distanceField(hole);
    let ball = { x: hole.tee.x, y: hole.tee.y };
    for (let strokes = 1; strokes <= limit; strokes += 1) {
      const shot = botShot(hole, ball, field);
      const out = simulate(hole, ball, shot.angle, shot.power, false);
      if (out.result === 'cup') return strokes;
      ball = { x: out.x, y: out.y };
    }
    return null;
  }

  // ---------- 타수와 기록 ----------

  function dateKey(d) {
    const date = d instanceof Date ? d : new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  }

  function newDaily(date) {
    return { date, hole: 0, scores: [], strokes: 0, ball: null, done: false };
  }

  function newState(date) {
    return {
      v: 1,
      mode: 'daily',
      sound: true,
      coached: false,
      daily: newDaily(date || dateKey()),
      ladder: { level: 1, strokes: 0, ball: null, best: 1, underPar: 0 },
      tour: { book: 0, hole: 0, strokes: 0, ball: null, stars: {} },
      balls: { sel: 'basic', seen: ['basic'] },
      history: {},
      stats: { rounds: 0, aces: 0, holes: 0, bestToPar: null },
    };
  }

  const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
  const intIn = (n, lo, hi, fallback) => (Number.isInteger(n) && n >= lo && n <= hi ? n : fallback);
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function cleanBall(b) {
    if (!b || !isNum(b.x) || !isNum(b.y) || b.x <= 0 || b.y <= 0 || b.x >= W || b.y >= H) return null;
    return { x: b.x, y: b.y };
  }

  // 저장값이 깨져 있어도 쓸 수 있는 부분만 살린다.
  function sanitize(raw, today) {
    const base = newState(today);
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return base;
    const s = base;
    s.mode = raw.mode === 'ladder' || raw.mode === 'tour' ? raw.mode : 'daily';
    s.sound = raw.sound !== false;
    s.coached = raw.coached === true;

    const d = raw.daily;
    if (d && typeof d === 'object' && d.date === today) {
      const scores = Array.isArray(d.scores) ? d.scores.filter((n) => Number.isInteger(n) && n >= 1 && n <= STROKE_CAP + 1).slice(0, HOLES_PER_DAY) : [];
      s.daily = {
        date: today,
        scores,
        hole: scores.length,
        strokes: scores.length >= HOLES_PER_DAY ? 0 : intIn(d.strokes, 0, STROKE_CAP, 0),
        ball: scores.length >= HOLES_PER_DAY ? null : cleanBall(d.ball),
        done: scores.length >= HOLES_PER_DAY,
      };
      if (s.daily.strokes === 0) s.daily.ball = null;
    }

    const l = raw.ladder;
    if (l && typeof l === 'object') {
      s.ladder.level = intIn(l.level, 1, 99999, 1);
      s.ladder.strokes = intIn(l.strokes, 0, STROKE_CAP, 0);
      s.ladder.ball = s.ladder.strokes ? cleanBall(l.ball) : null;
      s.ladder.best = Math.max(s.ladder.level, intIn(l.best, 1, 99999, 1));
      s.ladder.underPar = intIn(l.underPar, 0, 99999, 0);
    }

    const t = raw.tour;
    if (t && typeof t === 'object') {
      if (t.stars && typeof t.stars === 'object') {
        for (const [k, v] of Object.entries(t.stars)) {
          const m = /^(\d):(\d)$/.exec(k);
          if (m && +m[1] < BOOKS.length && +m[2] < TOUR_HOLES && Number.isInteger(v) && v >= 0 && v <= 3) s.tour.stars[k] = v;
        }
      }
      s.tour.book = intIn(t.book, 0, BOOKS.length - 1, 0);
      s.tour.hole = intIn(t.hole, 0, TOUR_HOLES - 1, 0);
      s.tour.strokes = intIn(t.strokes, 0, STROKE_CAP, 0);
      s.tour.ball = s.tour.strokes ? cleanBall(t.ball) : null;
    }
    const bl = raw.balls;
    if (bl && typeof bl === 'object') {
      const ids = BALLS.map((b) => b.id);
      if (Array.isArray(bl.seen)) s.balls.seen = ['basic', ...bl.seen.filter((id) => id !== 'basic' && ids.indexOf(id) >= 0)];
      if (ids.indexOf(bl.sel) >= 0) s.balls.sel = bl.sel;
    }

    if (raw.history && typeof raw.history === 'object') {
      for (const [key, rec] of Object.entries(raw.history)) {
        if (!DATE_RE.test(key) || !rec || !Number.isInteger(rec.strokes) || !Number.isInteger(rec.par)) continue;
        if (rec.strokes < 1 || rec.strokes > 200 || rec.par < 1 || rec.par > 60) continue;
        s.history[key] = { strokes: rec.strokes, par: rec.par, aces: intIn(rec.aces, 0, HOLES_PER_DAY, 0) };
      }
    }

    const st = raw.stats;
    if (st && typeof st === 'object') {
      s.stats.rounds = intIn(st.rounds, 0, 1e7, 0);
      s.stats.aces = intIn(st.aces, 0, 1e7, 0);
      s.stats.holes = intIn(st.holes, 0, 1e8, 0);
      s.stats.bestToPar = Number.isInteger(st.bestToPar) && Math.abs(st.bestToPar) < 100 ? st.bestToPar : null;
    }
    // 저장값이 열리지 않은 자리를 가리키면 처음 홀로 돌린다.
    if (!tourHoleOpen(s, s.tour.book, s.tour.hole)) { s.tour.book = 0; s.tour.hole = 0; s.tour.strokes = 0; s.tour.ball = null; }
    if (!ballOpen(s, s.balls.sel)) s.balls.sel = 'basic';
    s.balls.seen = s.balls.seen.filter((id, k, a) => a.indexOf(id) === k && ballOpen(s, id));
    return s;
  }

  function rollDay(state, today) {
    if (state.daily.date === today) return state;
    return { ...state, daily: newDaily(today) };
  }

  function currentHole(state) {
    if (state.mode === 'tour') return tourHole(state.tour.book, state.tour.hole);
    return state.mode === 'ladder' ? ladderHole(state.ladder.level) : dailyHole(state.daily.date, Math.min(state.daily.hole, HOLES_PER_DAY - 1));
  }

  function roundPar(date) {
    let total = 0;
    for (let i = 0; i < HOLES_PER_DAY; i += 1) total += dailyHole(date, i).par;
    return total;
  }

  // 한 타의 결과를 상태에 반영한다. 돌려주는 holeOut은 홀이 끝났을 때만 채워진다.
  function applyShot(state, outcome, hole) {
    const s = JSON.parse(JSON.stringify(state));
    const cur = s.mode === 'ladder' ? s.ladder : s.mode === 'tour' ? s.tour : s.daily;
    if (s.mode === 'daily' && s.daily.done) return { state: s, holeOut: null };

    cur.strokes += outcome.result === 'water' ? 2 : 1;
    const holed = outcome.result === 'cup';
    const capped = !holed && cur.strokes >= STROKE_CAP;
    if (!holed && !capped) {
      cur.ball = { x: outcome.x, y: outcome.y };
      return { state: s, holeOut: null };
    }

    const strokes = holed ? cur.strokes : STROKE_CAP + 1;
    const holeOut = { strokes, par: hole.par, ace: holed && strokes === 1, pickedUp: capped, roundDone: false };
    s.stats.holes += 1;
    if (holeOut.ace) s.stats.aces += 1;
    cur.strokes = 0;
    cur.ball = null;

    if (s.mode === 'tour') {
      const { book, hole: i } = s.tour;
      const key = tourKey(book, i);
      const stars = starsFor(strokes, hole.par);
      const before = s.tour.stars[key];
      const wasDone = bookDone(s, book);
      const openBefore = BOOKS.map((_, b) => bookOpen(s, b));
      s.tour.stars[key] = Math.max(before === undefined ? 0 : before, stars);
      holeOut.tour = {
        book, hole: i, stars, prev: before === undefined ? null : before,
        last: i === TOUR_HOLES - 1,
        sticker: !wasDone && bookDone(s, book),
        opened: BOOKS.map((_, b) => b).filter((b) => !openBefore[b] && bookOpen(s, b)),
      };
      if (i < TOUR_HOLES - 1) s.tour.hole = i + 1;
    } else if (s.mode === 'ladder') {
      if (strokes <= hole.par) s.ladder.underPar += 1;
      s.ladder.level += 1;
      s.ladder.best = Math.max(s.ladder.best, s.ladder.level);
    } else {
      s.daily.scores.push(strokes);
      s.daily.hole = s.daily.scores.length;
      if (s.daily.scores.length >= HOLES_PER_DAY) {
        s.daily.done = true;
        const total = s.daily.scores.reduce((a, b) => a + b, 0);
        const par = roundPar(s.daily.date);
        const aces = s.daily.scores.filter((n) => n === 1).length;
        s.history[s.daily.date] = { strokes: total, par, aces };
        s.stats.rounds += 1;
        const toPar = total - par;
        if (s.stats.bestToPar === null || toPar < s.stats.bestToPar) s.stats.bestToPar = toPar;
        holeOut.roundDone = true;
        holeOut.total = total;
        holeOut.roundPar = par;
      }
    }
    return { state: s, holeOut };
  }

  // 계단 코스 이정표: 10층마다. 방금 깬 층이 이정표면 hit, 아니면 다음 이정표와 남은 층.
  const LADDER_STEP = 10;
  function ladderGoal(cleared) {
    const n = Math.max(0, Math.floor(cleared));
    const next = (Math.floor(n / LADDER_STEP) + 1) * LADDER_STEP;
    return { hit: n > 0 && n % LADDER_STEP === 0, next, left: next - n };
  }

  // 오늘을 뺀 지난 라운드 중 가장 좋은 (타수 - 파). 없으면 null.
  function bestBefore(history, date) {
    let best = null;
    for (const [key, rec] of Object.entries(history || {})) {
      if (key === date || !rec) continue;
      const tp = rec.strokes - rec.par;
      if (Number.isFinite(tp) && (best === null || tp < best)) best = tp;
    }
    return best;
  }

  // 오늘이나 어제까지 끊기지 않고 이어진 라운드 날 수.
  function streak(history, today) {
    const d = new Date(`${today}T12:00:00`);
    if (!history[today]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (history[dateKey(d)]) { n += 1; d.setDate(d.getDate() - 1); }
    return n;
  }

  // 타수와 파의 차이를 이름으로. 'ace' 'eagle' 'birdie' 'par' 'bogey' 'double' 'over' 'pickup'
  function scoreName(strokes, par) {
    if (strokes > STROKE_CAP) return 'pickup';
    if (strokes === 1) return 'ace';
    const diff = strokes - par;
    if (diff <= -2) return 'eagle';
    if (diff === -1) return 'birdie';
    if (diff === 0) return 'par';
    if (diff === 1) return 'bogey';
    if (diff === 2) return 'double';
    return 'over';
  }

  const logic = {
    TOUR_HOLES, BOOKS, BOOK_NEED, BALLS, SLOPE_DIR, tourHole, tourSalt, starsFor, tourKey, tourStars, bookOpen, tourHoleOpen, bookDone, ballOpen, newBalls,
    W, H, TILE, BALL_R, CUP_R, BUMPER_R, MAX_SPEED, STROKE_CAP, HOLES_PER_DAY,
    hashString, rng, generateHole, dailyHole, ladderHole, tileAt, tileOf, ladderGoal, bestBefore, LADDER_STEP,
    newBall, launch, speedFor, step, simulate,
    distanceField, clearLine, powerFor, botShot, playHoleWithBot,
    dateKey, newState, sanitize, rollDay, currentHole, roundPar, applyShot, streak, scoreName,
  };

  if (typeof module !== 'undefined') module.exports = logic;
  else root.Logic = logic;
})(typeof window !== 'undefined' ? window : globalThis);

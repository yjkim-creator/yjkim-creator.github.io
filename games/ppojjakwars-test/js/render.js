/*
 * 뽀짝 대작전 — 그리기
 * 모든 캐릭터와 건물은 코드로 그린 오리지널 그림이에요 (외부 이미지 없음).
 * 햄찌 연합: 주황 햄스터 / 펭귄 원정대: 남색 펭귄 / 토끼 악단: 하얀 토끼 (그림은 art.js)
 */
(function (root) {
  'use strict';
  const S = root.Sim;

  const A = root.Art;
  // 진영 색: 그림 모듈(art.js)의 색을 그대로 써요
  const PAL = A.PAL;
  PAL.ham.name = '햄찌 연합'; PAL.pen.name = '펭귄 원정대'; PAL.bun.name = '토끼 악단';

  const NAMES = {
    worker: '일꾼', soldier: '방패병', shooter: '새총수', scout: '정찰병', support: '지원병', tank: '대포수레', flyer: '비행병',
    base: '본진', house: '집', barracks: '막사', workshop: '공방', tower: '망루', nest: '비행장',
  };
  // 진영마다 다른 유닛 이름 (game.js가 글자 파일에서 채워요)
  const FNAMES = {}, SNAMES = {};
  function uName(kind, fac) { return (FNAMES[fac] && FNAMES[fac][kind]) || NAMES[kind] || kind; }
  function uShort(kind, fac) { return (SNAMES[fac] && SNAMES[fac][kind]) || NAMES[kind] || kind; }

  // 공중 유닛은 땅에서 이만큼 위에 떠 있어요 (화면 기준, 배율 1일 때 픽셀)
  const AIR_ALT = 34;

  function circle(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function ellipse(ctx, x, y, rx, ry, fill, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  const rrect = A.rrect, star = A.star;

  function critter(ctx, fac, r, blink, skin) { A.critter(ctx, PAL[fac] ? fac : 'ham', r, blink, skin); }

  // 색약 모드: 나·아군·적을 초록/파랑/빨강 대신 하늘/노랑/주황으로, 적 고리는 점선으로 보여 줘요
  let CB = false;
  const RELN = ['#3ddc84', '#4aa8ff', '#ff5d6c'], RELB = ['#56b4e9', '#f0e442', '#e69f00'];
  const relCol = (i) => (CB ? RELB : RELN)[i];
  function setColorblind(on) { CB = !!on; }
  const enemyDash = (ctx, rel) => { if (CB && rel === 2) ctx.setLineDash([4, 3]); };
  // 유닛 한 마리. opt: { state: idle|walk|atk|hurt|dead, k, moving, atk, carry, blink, seed, sing, noShadow }
  // state를 주지 않으면 moving/atk와 시간 t로 알아서 골라요 (메뉴 화면의 그림용)
  function unitSprite(ctx, kind, fac, r, t, opt) {
    opt = opt || {};
    if (!PAL[fac]) fac = 'ham';
    let state = opt.state, k = opt.k;
    if (!state) {
      if (opt.atk) { state = 'atk'; k = 1; }
      else if (opt.moving) { state = 'walk'; k = Math.floor(t * 8 + (opt.seed || 0)) & 3; }
      else state = 'idle';
    }
    if (kind === 'flyer' && state !== 'dead') {
      // 공중 유닛은 늘 날갯짓해요
      if (state === 'idle' || state === 'walk') { state = 'walk'; k = Math.floor(t * 10 + (opt.seed || 0)) & 3; }
    }
    if (state === 'idle') k = 0;
    if (kind === 'support' && fac === 'pen' && state === 'idle') k = Math.floor(t * 3 + (opt.seed || 0)) % 3;
    if (kind === 'support' && fac === 'bun' && opt.sing) k = Math.floor(t * 3 + (opt.seed || 0)) % 3;
    if (!opt.noShadow && kind !== 'flyer') ellipse(ctx, 0, r * 0.95, r * (kind === 'tank' ? 1.15 : 0.82), r * 0.22, 'rgba(0,0,0,0.14)');
    const idleBob = state === 'idle' ? Math.sin(t * 3 + (opt.seed || 0)) * r * 0.03 : 0;
    ctx.save();
    ctx.translate(0, idleBob);
    // 걸을 때 통통 (발끝을 기준으로 눌렸다 늘어났다), 때릴 때 앞으로 한 발, 기를 모을 땐 살짝 뒤로
    if (kind !== 'flyer' && kind !== 'tank' && state === 'walk') { const q = (k & 1) ? 1 : -1; ctx.translate(0, r * 0.9); ctx.scale(1 + 0.045 * q, 1 - 0.05 * q); ctx.translate(0, -r * 0.9); }
    else if (state === 'atk' && kind !== 'tank') { if (k === 1) { ctx.translate(r * 0.14, 0); ctx.scale(1.05, 0.96); } else { ctx.translate(-r * 0.06, 0); ctx.rotate(-0.06); } }
    else if (state === 'atk') { if (k === 1) { ctx.translate(-r * 0.08, 0); ctx.scale(1.04, 0.97); } }
    if (opt.squash) { ctx.translate(0, r * 0.9); ctx.scale(1 + opt.squash, 1 - opt.squash); ctx.translate(0, -r * 0.9); }
    A.unit(ctx, kind, fac, r, { state, k: k || 0, carry: !!opt.carry, blink: !!opt.blink && state === 'idle', sing: !!opt.sing, skin: opt.skin || '', expr: opt.expr || '' });
    ctx.restore();
  }

  // ---------- 건물 ----------
  function buildingSprite(ctx, kind, fac, r, t, opt) {
    if (!PAL[fac]) fac = 'ham';
    A.building(ctx, kind, fac, r, t || 0, opt && opt.skin);
  }

  // ---------- 바닥과 배경 (맵마다 다른 테마) ----------
  // 0 별사탕 들판(봄): 개울·다리·꽃밭, 가장자리 산울타리, 버섯집·둥근 나무, 꽃잎이 날려요
  // 1 황금 언덕(가을): 밀밭·건초 더미·호박, 가장자리 단풍 숲, 낙엽이 날려요
  // 2 눈꽃 마을(겨울): 눈 더미·발자국·얼음 연못, 가장자리 눈 덮인 숲, 이글루·눈사람, 눈이 내려요
  // 바닥 장식은 옅게 칠해서 유닛·건물·자원이 늘 먼저 보여요. 키 큰 소품은 맵 가장자리에만, 본진·자원 근처는 비워요.
  const THEMES = [
    { id: 'meadow', base: '#bfe6a3', fill: '#7fb86a', mini: '#bfe6a3', tuft: '#8fcf72', edge: ['#6fae5c', '#82c06c', '#93cf7a'], edgeHi: '#b5e39a', cloud: 'rgba(40,80,40,0.07)' },
    { id: 'golden', base: '#f2d7a0', fill: '#c98a4a', mini: '#f2d7a0', tuft: '#d8a65a', edge: ['#d9672f', '#e98b3a', '#f2b63f', '#c9502f'], edgeHi: '#ffd27a', cloud: 'rgba(110,60,20,0.07)' },
    { id: 'snow', base: '#eaf3fa', fill: '#a9c6dc', mini: '#e4eff8', tuft: '#b9d4e6', edge: ['#5f8f86', '#6fa197', '#7fb0a4'], edgeHi: '#ffffff', cloud: 'rgba(60,90,140,0.06)' },
  ];
  const EDGE = 90; // 맵 밖으로 그리는 가장자리 폭
  const grounds = [];
  const mkRnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // 본진·확장·자원 자리 (모든 인원 수) → 그 근처엔 키 큰 소품을 두지 않아요
  const keepCache = [];
  function keepOut(mapId) {
    if (keepCache[mapId]) return keepCache[mapId];
    const pts = [];
    try {
      for (const size of [1, 2, 3]) {
        const g = S.createGame({ map: mapId, size });
        for (const e of g.ents) pts.push({ x: e.x, y: e.y });
        for (const r of g.res) pts.push({ x: r.x, y: r.y });
        for (const e of g.exps || []) pts.push({ x: e.x, y: e.y });
      }
    } catch (e) { /* 맵 정보를 못 읽어도 그리기는 계속 */ }
    return (keepCache[mapId] = pts);
  }
  const nearKeep = (pts, x, y, r) => pts.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < r * r);

  function blob(g, x, y, r, cols, hi, rnd) {
    // 위에서 내려다본 둥근 덤불·나무 꼭대기 (뒤집어도 어색하지 않아요)
    ellipse(g, x + r * 0.12, y + r * 0.18, r * 1.02, r * 0.95, 'rgba(0,0,0,0.12)');
    circle(g, x, y, r, cols[0]);
    circle(g, x - r * 0.18, y - r * 0.15, r * 0.78, cols[1] || cols[0]);
    circle(g, x - r * 0.32, y - r * 0.3, r * 0.42, cols[2] || cols[1] || cols[0]);
    if (hi) { g.save(); g.globalAlpha = 0.35; circle(g, x - r * 0.42, y - r * 0.42, r * 0.18, hi); g.restore(); }
    if (rnd && rnd() < 0.3) for (let i = 0; i < 3; i++) circle(g, x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * 0.08, cols[3] || '#ff6f8f');
  }

  function makeGround(mapId) {
    const th = THEMES[mapId] || THEMES[0];
    const k = 0.5, W = S.W, H = S.H;
    const c = document.createElement('canvas');
    c.width = (W + EDGE * 2) * k; c.height = (H + EDGE * 2) * k;
    const g = c.getContext('2d');
    g.scale(k, k); g.translate(EDGE, EDGE);
    const rnd = mkRnd(7 + mapId * 101);
    g.fillStyle = th.fill; g.fillRect(-EDGE, -EDGE, W + EDGE * 2, H + EDGE * 2);
    g.fillStyle = th.base; g.fillRect(0, 0, W, H);
    const skip = (x, y) => (mapId === 0 && y > 930 && y < 1070) || (mapId !== 0 && (x - 600) ** 2 / 4 + (y - 1000) ** 2 < 180 * 180 * 0.6);
    const keep = keepOut(mapId);

    // 부드러운 얼룩 (밝고 어두운 땅)
    for (let i = 0; i < 150; i++) ellipse(g, rnd() * W, rnd() * H, 40 + rnd() * 90, 20 + rnd() * 50, mapId === 2 ? 'rgba(150,190,220,0.12)' : 'rgba(255,255,255,0.12)', rnd() * 3);
    for (let i = 0; i < 40; i++) ellipse(g, rnd() * W, rnd() * H, 60 + rnd() * 120, 30 + rnd() * 60, mapId === 0 ? 'rgba(90,150,70,0.06)' : mapId === 1 ? 'rgba(170,110,40,0.06)' : 'rgba(110,150,190,0.06)', rnd() * 3);

    if (mapId === 0) {
      // 잔디 깎은 줄무늬 (아주 옅게)
      g.save(); g.globalAlpha = 0.07; g.fillStyle = '#ffffff';
      for (let i = -H; i < W + H; i += 120) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 60, 0); g.lineTo(i + 60 - H * 0.5, H); g.lineTo(i - H * 0.5, H); g.closePath(); g.fill(); }
      g.restore();
      // 가운데 개울과 다리, 연잎과 징검돌
      const yA = (x) => 960 + Math.sin(x * 0.012) * 18, yB = (x) => 1040 + Math.sin(x * 0.012) * 18;
      g.fillStyle = 'rgba(160,210,150,0.9)';
      g.beginPath(); g.moveTo(0, yA(0) - 10); for (let x = 0; x <= W; x += 40) g.lineTo(x, yA(x) - 10); for (let x = W; x >= 0; x -= 40) g.lineTo(x, yB(x) + 10); g.closePath(); g.fill();
      g.fillStyle = 'rgba(126,200,227,0.75)';
      g.beginPath(); g.moveTo(0, yA(0)); for (let x = 0; x <= W; x += 40) g.lineTo(x, yA(x)); for (let x = W; x >= 0; x -= 40) g.lineTo(x, yB(x)); g.closePath(); g.fill();
      g.fillStyle = 'rgba(170,225,245,0.6)';
      g.beginPath(); g.moveTo(0, yA(0) + 14); for (let x = 0; x <= W; x += 40) g.lineTo(x, yA(x) + 14); for (let x = W; x >= 0; x -= 40) g.lineTo(x, yB(x) - 14); g.closePath(); g.fill();
      for (let i = 0; i < 18; i++) {
        const x = rnd() * W; if (Math.abs(x - 360) < 80 || Math.abs(x - 840) < 80) continue;
        const y = (yA(x) + yB(x)) / 2 + (rnd() - 0.5) * 50;
        if (rnd() < 0.6) { ellipse(g, x, y, 11, 8, '#7cc477'); g.fillStyle = 'rgba(126,200,227,0.9)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 11, -0.3, 0.3); g.closePath(); g.fill(); if (rnd() < 0.35) circle(g, x + 3, y - 2, 3, '#ffb3cf'); }
        else { ellipse(g, x, y, 12, 8, '#c9d3cf'); ellipse(g, x - 2, y - 2, 9, 5, '#e3ebe7'); }
      }
      g.fillStyle = '#d9b48a';
      for (const bx of [360, 840]) { rrect(g, bx - 55, 955, 110, 95, 10); g.fill(); }
      g.strokeStyle = '#b48a5c'; g.lineWidth = 4;
      for (const bx of [360, 840]) for (let y = 965; y < 1045; y += 16) { g.beginPath(); g.moveTo(bx - 50, y); g.lineTo(bx + 50, y); g.stroke(); }
      g.fillStyle = '#a8784a'; for (const bx of [360, 840]) for (const dx of [-58, 52]) { rrect(g, bx + dx, 950, 6, 105, 3); g.fill(); }
      // 클로버 무더기
      for (let i = 0; i < 70; i++) {
        const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue;
        for (let j = 0; j < 7; j++) { const a = rnd() * 6.28, d = rnd() * 22; for (let q = 0; q < 3; q++) circle(g, x + Math.cos(a) * d + Math.cos(q * 2.1) * 3, y + Math.sin(a) * d + Math.sin(q * 2.1) * 3, 3, 'rgba(110,180,90,0.45)'); }
      }
      // 꽃밭 (몇 군데 몰려 피어요) + 흩어진 꽃
      const cols = ['#ffffff', '#ffd1e8', '#fff3a0', '#d6c8ff', '#ffb3c7'];
      const flower = (x, y, col, s) => { for (let j = 0; j < 5; j++) { const a = j * 1.256; circle(g, x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 3 * s, col); } circle(g, x, y, 2.5 * s, '#ffcf4a'); };
      // 꽃밭은 본진·자원 근처를 피하고, 살짝 흐리게 그려서 자원(꽃별)과 헷갈리지 않게 해요
      g.save(); g.globalAlpha = 0.7;
      for (let p = 0; p < 16; p++) {
        const cx = rnd() * W, cy = rnd() * H; if (skip(cx, cy) || nearKeep(keep, cx, cy, 170)) continue;
        const col = cols[(rnd() * cols.length) | 0];
        ellipse(g, cx, cy, 40, 26, 'rgba(255,255,255,0.12)');
        for (let i = 0; i < 18; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 36; flower(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, rnd() < 0.75 ? col : cols[(rnd() * cols.length) | 0], 0.7 + rnd() * 0.35); }
      }
      for (let i = 0; i < 200; i++) { const x = rnd() * W, y = rnd() * H; if (skip(x, y) || nearKeep(keep, x, y, 70)) continue; flower(x, y, cols[(rnd() * cols.length) | 0], 0.85); }
      g.restore();
      // 작은 돌
      for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue; ellipse(g, x, y, 6 + rnd() * 4, 4 + rnd() * 2, '#c8cfc2'); ellipse(g, x - 1.5, y - 1.5, 4, 2.4, '#e2e7dc'); }
    } else if (mapId === 1) {
      // 밀밭 (가장자리 쪽에 비스듬한 이랑)
      for (let p = 0; p < 14; p++) {
        const cx = rnd() < 0.5 ? 60 + rnd() * 260 : W - 60 - rnd() * 260, cy = 120 + rnd() * (H - 240);
        if (skip(cx, cy) || nearKeep(keep, cx, cy, 150)) continue;
        const w = 120 + rnd() * 90, h = 80 + rnd() * 60, rot = (rnd() - 0.5) * 0.5;
        g.save(); g.translate(cx, cy); g.rotate(rot);
        g.fillStyle = 'rgba(232,190,100,0.55)'; rrect(g, -w / 2, -h / 2, w, h, 18); g.fill();
        g.strokeStyle = 'rgba(200,150,60,0.45)'; g.lineWidth = 3;
        for (let y = -h / 2 + 10; y < h / 2 - 6; y += 12) { g.beginPath(); g.moveTo(-w / 2 + 10, y); g.lineTo(w / 2 - 10, y); g.stroke(); }
        g.restore();
      }
      // 가운데 황금 언덕
      for (let i = 4; i >= 0; i--) ellipse(g, 600, 1000 + i * 4, 190 - i * 22, 130 - i * 16, ['#e2b35c', '#ebc46e', '#f3d27f', '#f8de92', '#fde9ad'][4 - i]);
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(600, 1000, 150, 100, 0, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
      // 흙길 자국 (옅게)
      g.strokeStyle = 'rgba(190,140,80,0.16)'; g.lineWidth = 26; g.lineCap = 'round';
      g.beginPath(); g.moveTo(600, 200); g.bezierCurveTo(420, 560, 780, 700, 600, 880); g.stroke();
      g.beginPath(); g.moveTo(600, 1800); g.bezierCurveTo(780, 1440, 420, 1300, 600, 1120); g.stroke();
      // 낙엽
      const cols = ['#e8743b', '#f0a03c', '#c9502f', '#f6c445'];
      for (let i = 0; i < 240; i++) {
        const x = rnd() * W, y = rnd() * H; if (skip(x, y) || nearKeep(keep, x, y, 60)) continue;
        g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.globalAlpha = 0.8;
        g.fillStyle = cols[(rnd() * cols.length) | 0];
        g.beginPath(); g.ellipse(0, 0, 6, 3.2, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      // 낙엽 무더기
      for (let i = 0; i < 18; i++) { const x = rnd() * W, y = rnd() * H; if (skip(x, y) || nearKeep(keep, x, y, 140)) continue; for (let j = 0; j < 14; j++) { g.save(); g.translate(x + (rnd() - 0.5) * 34, y + (rnd() - 0.5) * 20); g.rotate(rnd() * 6.28); g.fillStyle = cols[(rnd() * cols.length) | 0]; g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, Math.PI * 2); g.fill(); g.restore(); } }
      // 도토리
      for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue; ellipse(g, x, y, 4, 5, '#b9783f'); ellipse(g, x, y - 3.5, 4.6, 2.4, '#7a4a25'); }
    } else {
      // 눈 더미 (부드러운 언덕)
      for (let i = 0; i < 34; i++) {
        const x = rnd() * W, y = rnd() * H; if (skip(x, y) || nearKeep(keep, x, y, 130)) continue;
        const rx = 44 + rnd() * 60, ry = 20 + rnd() * 16;
        ellipse(g, x, y + 4, rx, ry, 'rgba(150,185,215,0.16)'); ellipse(g, x, y, rx * 0.95, ry * 0.85, 'rgba(250,253,255,0.6)');
      }
      // 가운데 얼어붙은 연못과 스케이트 자국
      ellipse(g, 600, 1000, 206, 126, '#bcdcef');
      ellipse(g, 600, 1000, 200, 120, '#cfe8f6');
      ellipse(g, 600, 1000, 186, 108, '#e3f3fc');
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.lineCap = 'round';
      for (const [x, y, l] of [[520, 960, 60], [610, 1030, 80], [660, 975, 40]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.25); g.stroke(); }
      g.strokeStyle = 'rgba(160,200,225,0.55)'; g.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(600 + (rnd() - 0.5) * 120, 1000 + (rnd() - 0.5) * 50, 60 + rnd() * 70, 25 + rnd() * 30, rnd(), rnd() * 3, rnd() * 3 + 3); g.stroke(); }
      // 발자국 길
      for (let tr = 0; tr < 7; tr++) {
        let x = rnd() * W, y = rnd() * H, a = rnd() * 6.28;
        for (let s = 0; s < 22; s++) {
          a += (rnd() - 0.5) * 0.5; x += Math.cos(a) * 16; y += Math.sin(a) * 16;
          if (skip(x, y) || x < 0 || x > W || y < 0 || y > H) break;
          const side = s & 1 ? 1 : -1, nx = -Math.sin(a) * 5 * side, ny = Math.cos(a) * 5 * side;
          ellipse(g, x + nx, y + ny, 3.4, 2.2, 'rgba(140,175,205,0.35)', a);
        }
      }
      // 눈송이 반짝이
      for (let i = 0; i < 260; i++) { const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue; circle(g, x, y, 2 + rnd() * 2.5, 'rgba(255,255,255,0.95)'); }
      for (let i = 0; i < 26; i++) {
        const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue;
        ellipse(g, x, y + 8, 18, 6, 'rgba(120,160,200,0.15)');
        circle(g, x, y, 12, '#ffffff'); circle(g, x - 8, y + 3, 8, '#f5fbff');
      }
    }
    // 풀포기 (눈밭에선 마른 풀)
    g.strokeStyle = th.tuft; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let i = 0; i < (mapId === 2 ? 120 : 300); i++) {
      const x = rnd() * W, y = rnd() * H; if (skip(x, y)) continue;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 9); g.moveTo(x, y); g.lineTo(x + 3, y - 10); g.stroke();
    }
    // 맵 가장자리: 안쪽은 살짝 어둡게, 바깥은 빽빽한 숲·산울타리 (둥근 꼭대기만 보여서 화면을 뒤집어도 자연스러워요)
    g.save(); g.globalAlpha = 0.12; g.fillStyle = th.fill;
    g.fillRect(0, 0, W, 14); g.fillRect(0, H - 14, W, 14); g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H);
    g.restore();
    const ring = [];
    for (let x = -EDGE; x <= W + EDGE; x += 34) { ring.push([x, -EDGE * 0.45]); ring.push([x, H + EDGE * 0.45]); }
    for (let y = -EDGE; y <= H + EDGE; y += 34) { ring.push([-EDGE * 0.45, y]); ring.push([W + EDGE * 0.45, y]); }
    for (const [x, y] of ring) {
      const r = 26 + rnd() * 18, cols = th.edge.slice().sort(() => rnd() - 0.5);
      blob(g, x + (rnd() - 0.5) * 16, y + (rnd() - 0.5) * 16, r, cols, th.edgeHi, mapId === 0 ? rnd : null);
      if (mapId === 2) { circle(g, x - r * 0.25, y - r * 0.25, r * 0.5, 'rgba(255,255,255,0.85)'); circle(g, x + r * 0.2, y + r * 0.1, r * 0.25, 'rgba(255,255,255,0.7)'); }
    }
    // 안쪽 테두리를 따라 작은 덤불 (맵 안 18px까지만)
    for (let i = 0; i < 120; i++) {
      const sideK = (rnd() * 4) | 0, u = rnd();
      const x = sideK === 0 ? u * W : sideK === 1 ? u * W : sideK === 2 ? 4 : W - 4;
      const y = sideK === 0 ? 4 : sideK === 1 ? H - 4 : u * H;
      if (nearKeep(keep, x, y, 120)) continue;
      blob(g, x, y, 10 + rnd() * 6, th.edge, th.edgeHi, null);
      if (mapId === 2) circle(g, x - 3, y - 3, 6, 'rgba(255,255,255,0.85)');
    }
    return c;
  }

  // ---------- 가장자리 소품 (키가 있어서 늘 똑바로 서게 따로 그려요) ----------
  const PROP_KINDS = [
    ['shroom', 'tree', 'shroom', 'bush', 'tree', 'well'],
    ['hay', 'maple', 'pumpkin', 'maple', 'hay', 'scare'],
    ['pine', 'igloo', 'pine', 'snowman', 'pine', 'cabin'],
  ];
  const propSprites = {};
  const props = [];
  function propSprite(kind) {
    if (propSprites[kind]) return propSprites[kind];
    const s = 2, w = 90, h = 110;
    const c = document.createElement('canvas'); c.width = w * s; c.height = h * s;
    const g = c.getContext('2d'); g.scale(s, s); g.translate(w / 2, h - 12);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const sh = (rx) => ellipse(g, 0, 2, rx, rx * 0.32, 'rgba(0,0,0,0.16)');
    const ol = 'rgba(70,40,40,0.35)';
    if (kind === 'tree') {
      sh(26); g.fillStyle = '#9a6a43'; rrect(g, -5, -30, 10, 32, 4); g.fill();
      circle(g, 0, -52, 28, '#6fb25c'); circle(g, -12, -46, 18, '#7fc26a'); circle(g, 12, -58, 18, '#8bcf74'); circle(g, -6, -64, 12, '#a6df8b');
      for (const [x, y] of [[-10, -50], [9, -42], [4, -66]]) circle(g, x, y, 3, '#ff7f9f');
    } else if (kind === 'bush') {
      sh(24); circle(g, -10, -14, 14, '#6fb25c'); circle(g, 10, -14, 14, '#79bd64'); circle(g, 0, -22, 15, '#86c86f');
      for (const [x, y] of [[-8, -20], [6, -24], [12, -12]]) circle(g, x, y, 3, '#ffd34d');
    } else if (kind === 'shroom') {
      sh(22); g.fillStyle = '#fff4e6'; rrect(g, -13, -30, 26, 32, 8); g.fill(); g.strokeStyle = ol; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#a8784a'; rrect(g, -5, -16, 10, 18, 5); g.fill(); circle(g, 8, -18, 3.5, '#9fd8ff');
      g.fillStyle = '#ff6f8f'; g.beginPath(); g.ellipse(0, -30, 26, 20, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
      for (const [x, y, r] of [[-12, -36, 4], [3, -42, 5], [14, -33, 3.5]]) circle(g, x, y, r, '#ffffff');
    } else if (kind === 'well') {
      sh(22); g.fillStyle = '#c9d1d6'; rrect(g, -18, -18, 36, 20, 8); g.fill(); g.strokeStyle = ol; g.lineWidth = 1.5; g.stroke();
      ellipse(g, 0, -18, 18, 6, '#6fb7d8'); g.fillStyle = '#9a6a43'; g.fillRect(-16, -46, 4, 28); g.fillRect(12, -46, 4, 28);
      g.fillStyle = '#ff8f6b'; g.beginPath(); g.moveTo(-24, -42); g.lineTo(0, -58); g.lineTo(24, -42); g.closePath(); g.fill(); g.stroke();
    } else if (kind === 'maple') {
      sh(26); g.fillStyle = '#8a5a35'; rrect(g, -5, -30, 10, 32, 4); g.fill();
      circle(g, 0, -52, 28, '#d9672f'); circle(g, -13, -45, 18, '#e98b3a'); circle(g, 12, -58, 18, '#f2b63f'); circle(g, -5, -66, 12, '#ffd27a');
    } else if (kind === 'hay') {
      sh(28); g.fillStyle = '#f0c35c'; rrect(g, -26, -30, 52, 32, 12); g.fill(); g.strokeStyle = 'rgba(160,110,30,0.6)'; g.lineWidth = 1.6; g.stroke();
      for (let x = -20; x <= 20; x += 8) { g.beginPath(); g.moveTo(x, -27); g.lineTo(x + 2, -2); g.stroke(); }
      g.strokeStyle = '#b5652e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-26, -16); g.lineTo(26, -16); g.stroke();
    } else if (kind === 'pumpkin') {
      sh(20); for (const [x, r] of [[-9, 11], [9, 11], [0, 13]]) ellipse(g, x, -12, r, 12, '#f28a2e');
      g.strokeStyle = 'rgba(160,70,20,0.5)'; g.lineWidth = 1.5; for (const x of [-6, 6]) { g.beginPath(); g.moveTo(x, -22); g.quadraticCurveTo(x * 1.3, -12, x, -2); g.stroke(); }
      g.fillStyle = '#5f8a3a'; rrect(g, -2, -30, 4, 9, 2); g.fill(); ellipse(g, 6, -27, 6, 3, '#7fae4a', -0.4);
    } else if (kind === 'scare') {
      sh(16); g.strokeStyle = '#8a5a35'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(-22, -38); g.lineTo(22, -38); g.stroke();
      g.fillStyle = '#7fb0e0'; rrect(g, -12, -44, 24, 26, 6); g.fill(); circle(g, 0, -56, 10, '#f6dcae');
      g.fillStyle = '#c9502f'; g.beginPath(); g.ellipse(0, -63, 15, 5, 0, 0, Math.PI * 2); g.fill(); rrect(g, -8, -74, 16, 12, 5); g.fill();
      circle(g, -3.5, -56, 1.5, '#5a3a2a'); circle(g, 3.5, -56, 1.5, '#5a3a2a');
    } else if (kind === 'pine') {
      sh(24); g.fillStyle = '#7a5235'; g.fillRect(-4, -14, 8, 16);
      for (const [y, w] of [[-14, 26], [-34, 21], [-52, 15]]) {
        g.fillStyle = '#4f8a7c'; g.beginPath(); g.moveTo(-w, y); g.lineTo(0, y - 30); g.lineTo(w, y); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-w * 0.55, y - 13); g.lineTo(0, y - 30); g.lineTo(w * 0.55, y - 13); g.quadraticCurveTo(0, y - 8, -w * 0.55, y - 13); g.fill();
      }
    } else if (kind === 'igloo') {
      sh(30); g.fillStyle = '#f4faff'; g.beginPath(); g.ellipse(0, 0, 30, 30, 0, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(120,160,200,0.6)'; g.lineWidth = 1.4; g.stroke();
      for (const y of [-10, -20]) { g.beginPath(); g.moveTo(-Math.sqrt(900 - y * y), y); g.lineTo(Math.sqrt(900 - y * y), y); g.stroke(); }
      g.fillStyle = '#6e8fb0'; g.beginPath(); g.ellipse(12, 0, 9, 13, 0, Math.PI, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,214,120,0.9)'; g.beginPath(); g.ellipse(12, 0, 6, 9, 0, Math.PI, 0); g.closePath(); g.fill();
    } else if (kind === 'snowman') {
      sh(16); circle(g, 0, -12, 14, '#ffffff'); circle(g, 0, -33, 10, '#ffffff');
      g.strokeStyle = 'rgba(120,160,200,0.6)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, -12, 14, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(0, -33, 10, 0, Math.PI * 2); g.stroke();
      circle(g, -3.5, -35, 1.6, '#3a3a4a'); circle(g, 3.5, -35, 1.6, '#3a3a4a');
      g.fillStyle = '#ff8a3d'; g.beginPath(); g.moveTo(0, -32); g.lineTo(9, -30); g.lineTo(0, -29.5); g.closePath(); g.fill();
      g.fillStyle = '#e8506a'; rrect(g, -11, -26, 22, 5, 2.5); g.fill(); rrect(g, 4, -26, 5, 12, 2.5); g.fill();
      g.fillStyle = '#3a4a6a'; rrect(g, -8, -50, 16, 8, 2); g.fill(); rrect(g, -11, -43, 22, 3, 1.5); g.fill();
    } else if (kind === 'cabin') {
      sh(30); g.fillStyle = '#a86e45'; rrect(g, -26, -30, 52, 32, 4); g.fill(); g.strokeStyle = ol; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = 'rgba(90,50,30,0.4)'; for (let y = -24; y < 0; y += 7) { g.beginPath(); g.moveTo(-24, y); g.lineTo(24, y); g.stroke(); }
      g.fillStyle = 'rgba(255,214,120,0.95)'; rrect(g, -18, -22, 12, 11, 2); g.fill(); g.fillStyle = '#6b4128'; rrect(g, 6, -20, 12, 22, 3); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-32, -28); g.lineTo(0, -54); g.lineTo(32, -28); g.quadraticCurveTo(0, -22, -32, -28); g.fill();
      g.fillStyle = '#8a8f9a'; g.fillRect(14, -52, 7, 14); circle(g, 17, -56, 4, 'rgba(255,255,255,0.8)');
    }
    return (propSprites[kind] = { c, w, h, ay: h - 12 });
  }
  function propsOf(mapId) {
    if (props[mapId]) return props[mapId];
    const out = [], keep = keepOut(mapId), rnd = mkRnd(31 + mapId * 977), kinds = PROP_KINDS[mapId] || PROP_KINDS[0];
    const W = S.W, H = S.H, spots = [];
    for (let y = 120; y < H - 60; y += 95) { spots.push([30 + rnd() * 22, y + rnd() * 30]); spots.push([W - 30 - rnd() * 22, y + rnd() * 30]); }
    for (let x = 110; x < W - 90; x += 105) { spots.push([x + rnd() * 30, 46 + rnd() * 16]); spots.push([x + rnd() * 30, H - 22 - rnd() * 14]); }
    for (const [x, y] of spots) {
      if (nearKeep(keep, x, y, 125) || rnd() < 0.25) continue;
      if (mapId === 0 && y > 900 && y < 1100) continue;
      out.push({ x, y, kind: kinds[(rnd() * kinds.length) | 0], s: 0.75 + rnd() * 0.3 });
    }
    // 판 바깥 띠(숲 앞)에도 소품을 세워요. 바깥이라 유닛·자원을 가릴 일이 없어요
    const outer = [];
    for (let y = 150; y < H - 80; y += 120) { outer.push([-30 - rnd() * 14, y + rnd() * 50]); outer.push([W + 30 + rnd() * 14, y + rnd() * 50]); }
    for (let x = 90; x < W - 60; x += 130) { outer.push([x + rnd() * 50, -14 - rnd() * 8]); outer.push([x + rnd() * 50, H + 40 + rnd() * 10]); }
    for (const [x, y] of outer) {
      if (rnd() < 0.3 || nearKeep(out, x, y, 70)) continue;
      out.push({ x, y, kind: kinds[(rnd() * kinds.length) | 0], s: 0.7 + rnd() * 0.3 });
    }
    out.sort((p, q) => p.y - q.y);
    return (props[mapId] = out);
  }
  function drawProps(ctx, v, mapId) {
    const list = propsOf(mapId);
    for (let i = 0; i < list.length; i++) {
      const p = list[v.flip ? list.length - 1 - i : i];
      const q = toScreen(v, p.x, p.y), sp = propSprite(p.kind), k = v.z * p.s;
      if (q.x < v.ox - sp.w * k || q.x > v.ox + v.w + sp.w * k || q.y < v.oy - 10 || q.y > v.oy + v.h + sp.h * k) continue;
      ctx.drawImage(sp.c, q.x - (sp.w / 2) * k, q.y - sp.ay * k, sp.w * k, sp.h * k);
    }
  }

  // ---------- 움직이는 배경: 구름 그림자·개울 물결·나비·반짝임 (땅 위, 유닛 아래) ----------
  function drawGroundFx(ctx, v, mapId, t, low) {
    const th = THEMES[mapId] || THEMES[0], W = S.W, H = S.H;
    if (!low) {
      for (let i = 0; i < 4; i++) {
        const x = ((t * 9 + i * 520) % (W + 700)) - 350, y = ((i * 613 + 300) % H) + Math.sin(t * 0.05 + i) * 60;
        const p = toScreen(v, x, y);
        ellipse(ctx, p.x, p.y, 210 * v.z, 120 * v.z, th.cloud, 0.3);
        ellipse(ctx, p.x + 120 * v.z, p.y - 30 * v.z, 140 * v.z, 80 * v.z, th.cloud, 0.3);
      }
    }
    if (mapId === 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2 * v.z; ctx.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const x = ((i * 97 + t * 26) % (W + 40)) - 20, y = 1000 + Math.sin(x * 0.012) * 18 + ((i * 37) % 50) - 25;
        if (Math.abs(x - 360) < 64 || Math.abs(x - 840) < 64) continue;
        const a = toScreen(v, x, y), b = toScreen(v, x + 14, y);
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (!low) for (let i = 0; i < 6; i++) {
        const cx = (i * 211 + 140) % W, cy = (i * 331 + 260) % H;
        const x = cx + Math.sin(t * 0.4 + i) * 120, y = cy + Math.sin(t * 0.31 + i * 2) * 90;
        const p = toScreen(v, x, y), f = Math.abs(Math.sin(t * 9 + i)) * 0.8 + 0.2, s = 4 * v.z;
        const col = ['#ffd1e8', '#fff3a0', '#d6c8ff', '#ffffff'][i % 4];
        ellipse(ctx, p.x - s * f, p.y, s * f, s * 0.8, col); ellipse(ctx, p.x + s * f, p.y, s * f, s * 0.8, col);
        circle(ctx, p.x, p.y, 1.1 * v.z, '#6a4a5a');
      }
    } else if (mapId === 2 && !low) {
      for (let i = 0; i < 26; i++) {
        const x = (i * 263 + 70) % W, y = (i * 419 + 130) % H, a = Math.sin(t * 2.4 + i * 1.7);
        if (a < 0.55) continue;
        const p = toScreen(v, x, y);
        ctx.globalAlpha = (a - 0.55) * 2.2; star(ctx, p.x, p.y, 4 * v.z, '#ffffff', t + i); ctx.globalAlpha = 1;
      }
    } else if (mapId === 1 && !low) {
      // 언덕 위를 지나는 따뜻한 햇살
      const p = toScreen(v, 600, 1000), r = 200 * v.z;
      ctx.globalAlpha = 0.12 + 0.05 * Math.sin(t * 0.8);
      ellipse(ctx, p.x, p.y, r, r * 0.62, '#fff3c4');
      ctx.globalAlpha = 1;
    }
  }

  // ---------- 날씨 (화면 위에 아주 작고 옅게) ----------
  function drawWeather(ctx, v, mapId, t) {
    const n = mapId === 2 ? 46 : mapId === 1 ? 13 : 16;
    const cx = v.cam.x * v.z * 0.35, cy = v.cam.y * v.z * 0.35; // 카메라를 따라 살짝 흘러요
    for (let i = 0; i < n; i++) {
      const sp = mapId === 2 ? 18 + (i % 5) * 6 : 22 + (i % 4) * 7;
      const sx = ((i * 9173) % 1000) / 1000, sy = ((i * 7331) % 1000) / 1000;
      let x = (sx * (v.w + 60) + t * (mapId === 2 ? 6 : 16) + Math.sin(t * 0.7 + i) * 18 - cx) % (v.w + 60);
      let y = (sy * (v.h + 60) + t * sp - cy) % (v.h + 60);
      if (x < 0) x += v.w + 60; if (y < 0) y += v.h + 60;
      x += v.ox - 30; y += v.oy - 30;
      if (mapId === 2) {
        ctx.globalAlpha = 0.55 + (i % 3) * 0.12; circle(ctx, x, y, 1.4 + (i % 3) * 0.7, '#ffffff');
      } else {
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (1 + (i % 3) * 0.4) + i); ctx.globalAlpha = 0.7;
        if (mapId === 0) ellipse(ctx, 0, 0, 3.2, 2, i % 3 ? '#ffc4d8' : '#ffffff');
        else ellipse(ctx, 0, 0, 4.4, 2.2, ['#e8743b', '#f0a03c', '#f6c445'][i % 3]);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
  function groundOf(mapId) { mapId = Math.max(0, Math.min(THEMES.length - 1, mapId | 0)); return grounds[mapId] || (grounds[mapId] = makeGround(mapId)); }

  // ---------- 화면 좌표 변환 ----------
  // view: { cam:{x,y}, z, flip, ox, oy }  (ox,oy는 화면 안의 게임 영역 시작점)
  function toScreen(v, x, y) {
    const vx = v.flip ? S.W - x : x, vy = v.flip ? S.H - y : y;
    return { x: v.ox + (vx - v.cam.x) * v.z, y: v.oy + (vy - v.cam.y) * v.z };
  }
  function toWorld(v, sx, sy) {
    const vx = (sx - v.ox) / v.z + v.cam.x, vy = (sy - v.oy) / v.z + v.cam.y;
    return v.flip ? { x: S.W - vx, y: S.H - vy } : { x: vx, y: vy };
  }

  // ---------- 움직임 기억 (걷기·맞기·쓰러짐을 고르려고) ----------
  const DEATH_T = 0.8;
  const AN = { map: new Map(), dead: [], stTime: -1, map0: -1, frame: 0, bhp: new Map(), sparks: [], bursts: [] };
  const SPARK_T = 0.26, BURST_T = 0.7, MAX_SPARKS = 36;
  function trackAnim(st, o, t, v) {
    const posOf = o.posOf || ((e) => e);
    if (st.time < AN.stTime - 1 || (st.map | 0) !== AN.map0) { AN.map.clear(); AN.dead.length = 0; AN.bhp.clear(); AN.sparks.length = 0; AN.bursts.length = 0; }
    AN.stTime = st.time; AN.map0 = st.map | 0;
    const f = ++AN.frame;
    for (const e of st.ents) {
      if (e.cls !== 'u') continue;
      const p = posOf(e);
      let a = AN.map.get(e.id);
      if (!a) { a = { x: p.x, y: p.y, ph: (e.id * 0.37) % 4, hp: e.hp, hurtT: -9, moveT: -9, state: 'idle', k: 0, bornT: AN.frame > 2 ? t : -9 }; AN.map.set(e.id, a); }
      const moved = Math.hypot(p.x - a.x, p.y - a.y);
      if (moved > 0.05 && moved < 60) { a.ph += moved / (e.r * 1.05); a.moveT = t; }
      a.x = p.x; a.y = p.y;
      if (e.hp < a.hp - 0.01) { a.hurtT = t; if (!o.lowfx && AN.sparks.length < MAX_SPARKS) AN.sparks.push({ x: p.x, y: p.y - (e.air ? AIR_ALT : e.r * 0.4), t0: t, s: Math.min(1.4, 0.7 + (a.hp - e.hp) / 25), seed: (e.id * 1.7 + t * 13) % 6.28 }); }
      a.hp = e.hp;
      a.seen = f;
      a.kind = e.kind; a.r = e.r; a.air = !!e.air; a.owner = e.owner; a.face = (e.face || 1) * (v.flip ? -1 : 1);
      const atkAgo = e.atkAgo !== undefined ? e.atkAgo : (st.time - (e.atkT === undefined ? -9 : e.atkT));
      if (t - a.hurtT < 0.14) { a.state = 'hurt'; a.k = 0; }
      else if (atkAgo >= 0 && atkAgo < 0.3) { a.state = 'atk'; a.k = atkAgo < 0.18 ? 1 : 0; }
      else if (t - a.moveT < 0.15) { a.state = 'walk'; a.k = Math.floor(a.ph) & 3; }
      else { a.state = 'idle'; a.k = 0; }
    }
    for (const [id, a] of AN.map) {
      if (a.seen === f) continue;
      AN.map.delete(id);
      const pl = st.players[a.owner];
      if (pl && a.kind && !o.lowfx) AN.bursts.push({ x: a.x, y: a.y - (a.air ? AIR_ALT : a.r * 0.4), t0: t, r: a.r, col: (PAL[pl.fac] || PAL.ham).body, col2: (PAL[pl.fac] || PAL.ham).accent2, seed: id % 7 });
      if (pl && a.kind) AN.dead.push({ dead: true, cls: 'u', id, x: a.x, y: a.y, kind: a.kind, fac: pl.fac, skin: pl.skin || '', r: a.r, face: a.face, air: a.air, t0: t, age: 0 });
    }
    for (const d of AN.dead) d.age = t - d.t0;
    if (AN.dead.length && AN.dead[0].age > DEATH_T) AN.dead = AN.dead.filter((d) => d.age <= DEATH_T);
    // 건물도 맞으면 살짝 흔들리고 번쩍여요
    for (const e of st.ents) {
      if (e.cls !== 'b') continue;
      const b = AN.bhp.get(e.id);
      if (!b) { AN.bhp.set(e.id, { hp: e.hp, hurtT: -9, seen: f, built: !!e.built, doneT: -9 }); continue; }
      if (e.built && !b.built) b.doneT = t; // 다 지어지면 '뿅' 하고 커져요
      b.built = !!e.built;
      if (e.built && e.hp < b.hp - 0.01) { b.hurtT = t; if (!o.lowfx && AN.sparks.length < MAX_SPARKS) AN.sparks.push({ x: e.x + ((e.id * 37 + f * 11) % 21 - 10) * e.r * 0.05, y: e.y - e.r * (0.3 + ((f * 7) % 5) * 0.1), t0: t, s: 1, seed: (f * 0.9) % 6.28 }); }
      b.hp = e.hp; b.seen = f;
    }
    if (AN.bhp.size > 400) for (const [id, b] of AN.bhp) if (b.seen !== f) AN.bhp.delete(id);
    if (AN.sparks.length && t - AN.sparks[0].t0 > SPARK_T) AN.sparks = AN.sparks.filter((q) => t - q.t0 <= SPARK_T);
    if (AN.bursts.length && t - AN.bursts[0].t0 > BURST_T) AN.bursts = AN.bursts.filter((q) => t - q.t0 <= BURST_T);
    return { get: (id) => AN.map.get(id) || { state: 'idle', k: 0 }, dead: AN.dead, bhurt: (id) => { const b = AN.bhp.get(id); return b ? t - b.hurtT : 9; }, bdone: (id) => { const b = AN.bhp.get(id); return b ? t - b.doneT : 9; } };
  }

  // ---------- 꾸미기: 발사체 꼬리·본진 깃발 (겉모습만) ----------
  const RAINBOW = ['#ff6b6b', '#ffb84d', '#ffe066', '#6fe0aa', '#5fb7ff', '#b98cff'];
  function trail(ctx, kind, x0, y0, x1, y1, z, t) {
    ctx.save();
    for (let i = 1; i <= 4; i++) {
      const k = i / 5, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      ctx.globalAlpha = 0.85 * (1 - k);
      const s = (3.2 - k * 1.6) * z;
      if (kind === 'spark') star(ctx, x, y, s * 1.2, i & 1 ? '#fff3a6' : '#ffffff', t * 6 + i);
      else if (kind === 'heart') A.heart(ctx, x, y, s * 1.1, i & 1 ? '#ff7aa6' : '#ffb3cc');
      else if (kind === 'bubble') { ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.lineWidth = Math.max(0.8, 0.9 * z); ctx.strokeStyle = '#bfefff'; ctx.stroke(); }
      else if (kind === 'rainbow') circle(ctx, x, y, s, RAINBOW[(i + Math.floor(t * 8)) % RAINBOW.length]);
    }
    ctx.restore();
  }
  // 본진 지붕 위 작은 깃발 (내 본진에만)
  function baseFlag(ctx, kind, r, t) {
    ctx.save();
    // 본진 왼쪽에 높이 세우고, 천은 바깥(왼쪽)으로 날려요
    ctx.translate(-r * 0.82, 0); ctx.scale(-1, 1);
    const px = 0, top = -r * 1.9, bot = -r * 0.5;
    ctx.strokeStyle = '#5a3418'; ctx.lineWidth = Math.max(1.2, r * 0.05); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, bot); ctx.lineTo(px, top); ctx.stroke();
    circle(ctx, px, top, r * 0.05, '#ffd23f');
    const w = r * 0.74, hh = r * 0.48, wv = Math.sin(t * 4) * r * 0.05;
    const col = { star: '#5fb7ff', heart: '#ff7aa6', flower: '#6fe0aa', moon: '#3a2f7a', crown: '#7b3fe4' }[kind] || '#ff7a2f';
    ctx.beginPath(); ctx.moveTo(px, top + r * 0.04); ctx.quadraticCurveTo(px + w * 0.5, top + wv, px + w, top + hh * 0.5 + wv);
    ctx.quadraticCurveTo(px + w * 0.5, top + hh + wv, px, top + hh); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.03); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.stroke();
    const cx = px + w * 0.42, cy = top + hh * 0.5 + wv * 0.6, s = hh * 0.32;
    if (kind === 'star') star(ctx, cx, cy, s, '#ffffff', 0);
    else if (kind === 'heart') A.heart(ctx, cx, cy, s, '#ffffff');
    else if (kind === 'flower') { for (let i = 0; i < 5; i++) { const a = i * 1.2566 + t; circle(ctx, cx + Math.cos(a) * s * 0.55, cy + Math.sin(a) * s * 0.55, s * 0.42, '#ffffff'); } circle(ctx, cx, cy, s * 0.35, '#ffd23f'); }
    else if (kind === 'moon') { circle(ctx, cx, cy, s * 0.8, '#ffe9a0'); circle(ctx, cx + s * 0.35, cy - s * 0.2, s * 0.7, col); }
    else if (kind === 'crown') { ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.6); ctx.lineTo(cx - s, cy - s * 0.4); ctx.lineTo(cx - s * 0.5, cy + s * 0.05); ctx.lineTo(cx, cy - s * 0.7); ctx.lineTo(cx + s * 0.5, cy + s * 0.05); ctx.lineTo(cx + s, cy - s * 0.4); ctx.lineTo(cx + s, cy + s * 0.6); ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill(); }
    ctx.restore();
  }
  function drawWorld(ctx, st, v, o) {
    const mapId = st.map | 0;
    const ground = groundOf(mapId);
    ctx.save();
    ctx.beginPath(); ctx.rect(v.ox, v.oy, v.w, v.h); ctx.clip();
    ctx.fillStyle = (THEMES[mapId] || THEMES[0]).fill; ctx.fillRect(v.ox, v.oy, v.w, v.h);
    ctx.save();
    ctx.translate(v.ox - v.cam.x * v.z, v.oy - v.cam.y * v.z);
    ctx.scale(v.z, v.z);
    if (v.flip) { ctx.translate(S.W, S.H); ctx.scale(-1, -1); }
    ctx.drawImage(ground, -EDGE, -EDGE, S.W + EDGE * 2, S.H + EDGE * 2);
    ctx.restore();

    const t = o.t;
    drawGroundFx(ctx, v, mapId, t, !!o.lowfx);
    drawProps(ctx, v, mapId);
    const anim = trackAnim(st, o, t, v);
    const items = [];
    const air = [];
    const pos = (e) => (e.dead ? e : o.posOf ? o.posOf(e) : e);
    // 전장의 안개: 우리 편이 보는 곳 밖의 적 유닛은 그리지 않아요 (적 건물은 처음부터 알려진 것으로 봐요)
    const vis = o.fog ? visionOf(st, o.me, pos) : null;
    const seen = (e) => !vis || e.cls === 'r' || e.cls === 'b' || relOf(st, e.owner, o.me) !== 2 || vis.sees(pos(e).x, pos(e).y, e.r || 0);
    for (const r of st.res) items.push(r);
    for (const e of st.ents) if (seen(e)) (e.cls === 'u' && e.air ? air : items).push(e);
    for (const d of anim.dead) if (!vis || d.cls !== 'u' || vis.sees(d.x, d.y, d.r || 0) || relOf(st, d.owner, o.me) !== 2) (d.air ? air : items).push(d);
    const sy = (e) => toScreen(v, pos(e).x, pos(e).y).y;
    items.sort((a, b) => sy(a) - sy(b));
    air.sort((a, b) => sy(a) - sy(b));
    const altPx = AIR_ALT * v.z;

    // 선택 표시 (발밑)
    for (const e of st.ents) {
      if (!o.selected.has(e.id)) continue;
      const p = toScreen(v, pos(e).x, pos(e).y);
      const rl = relOf(st, e.owner, o.me); ctx.strokeStyle = relCol(rl); ctx.lineWidth = 2.5; enemyDash(ctx, rl);
      ctx.beginPath(); ctx.ellipse(p.x, p.y + e.r * v.z * 0.65, e.r * v.z * 1.15, e.r * v.z * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }

    // 공중 유닛 그림자 (땅에)
    for (const e of air) {
      const p = toScreen(v, pos(e).x, pos(e).y);
      const fade = e.dead ? Math.max(0, 1 - e.age / DEATH_T) : 1;
      ellipse(ctx, p.x, p.y + e.r * v.z * 0.55, e.r * v.z * 0.9 * fade, e.r * v.z * 0.3 * fade, 'rgba(0,0,0,0.16)');
      if ((st.size | 0) > 1 && !e.dead && st.players[e.owner]) { ctx.save(); ctx.globalAlpha = 0.7; ctx.strokeStyle = relCol(relOf(st, e.owner, o.me)); enemyDash(ctx, relOf(st, e.owner, o.me)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(p.x, p.y + e.r * v.z * 0.55, e.r * v.z * 0.95, e.r * v.z * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    }

    const drawOne = (e) => {
      const pp = pos(e);
      const p = toScreen(v, pp.x, pp.y);
      const m = e.r * v.z * 3;
      if (p.x < v.ox - m || p.x > v.ox + v.w + m || p.y < v.oy - m - altPx || p.y > v.oy + v.h + m) return;
      const lift = e.cls === 'u' && e.air ? altPx + Math.sin(t * 2.2 + e.id) * 2.5 * v.z : 0;
      ctx.save();
      ctx.translate(p.x, p.y - lift);
      ctx.scale(v.z, v.z);
      if (e.cls === 'r') {
        const k = 0.55 + 0.45 * (e.amt / (e.max || 1500));
        ellipse(ctx, 0, 10, 16, 6, 'rgba(0,0,0,0.12)');
        const cols = e.gold ? ['#ffc933', '#ffe27a', '#ffb31a'] : ['#ff9ad5', '#ffd84d', '#8ee6c9'];
        if (e.gold) { ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 3 + e.id); circle(ctx, 0, -4, 24 * k, '#fff2b0'); ctx.restore(); }
        star(ctx, -6, 2, 12 * k, cols[e.id % 3], 0.2);
        star(ctx, 7, -3, 10 * k, cols[(e.id + 1) % 3], -0.3);
        star(ctx, 0, -10, 9 * k, cols[(e.id + 2) % 3], 0.5);
        circle(ctx, 3, -13, 2, 'rgba(255,255,255,0.9)');
      } else if (e.dead) {
        // 쓰러지는 모습: 옆으로 눕고 흐려지며, 작은 별이 올라가요
        const a = e.age / DEATH_T;
        ctx.save();
        ctx.scale(e.face, 1);
        ctx.globalAlpha = Math.max(0, 1 - a * a);
        ctx.translate(0, e.r * 0.5 + (e.air ? a * altPx / v.z * 0.8 : 0));
        ctx.rotate(-Math.min(1, a * 3) * (e.kind === 'tank' ? 0.35 : 1.2));
        ctx.translate(0, -e.r * 0.5);
        unitSprite(ctx, e.kind, e.fac, e.r, t, { state: 'dead', k: 0, noShadow: true, skin: e.skin });
        ctx.restore();
        ctx.globalAlpha = Math.max(0, 1 - a);
        star(ctx, 0, -e.r * (1.2 + a * 1.8), e.r * 0.35, '#fff3a6', a * 4);
        ctx.globalAlpha = 1;
      } else {
        const fac = st.players[e.owner].fac, skin0 = st.players[e.owner].skin || '';
        // 유닛 스킨은 내 유닛에만 (겉모습만 바뀌어요)
        const skin = e.cls === 'u' && e.owner === o.me && o.uskins && o.uskins[e.kind] ? o.uskins[e.kind] : skin0;
        const face = (e.face || 1) * (v.flip ? -1 : 1);
        if (e.cls === 'u') {
          const an = anim.get(e.id);
          // 팀전에선 발밑 고리로 나(초록)·아군(파랑)·적(빨강)을 구분해요
          if ((st.size | 0) > 1 && !e.air) { const rel = relOf(st, e.owner, o.me); ctx.save(); ctx.globalAlpha = 0.75; ctx.strokeStyle = relCol(rel); enemyDash(ctx, rel); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, e.r * 0.92, e.r * 0.95, e.r * 0.34, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
          // 노래·얼음길·버프 표시 (뒤집지 않고 그려요)
          if (e.buff > 0) { ctx.save(); ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6 + e.id); ellipse(ctx, 0, e.r * 0.9, e.r * 1.25, e.r * 0.42, 'rgba(255,143,176,0.7)'); ctx.restore(); }
          if (e.ice > 0 && !e.air && an.state === 'walk') { for (let i = 0; i < 2; i++) { const x = -face * (e.r * 0.9 + i * 6); ellipse(ctx, x, e.r * 0.95, 4 - i, 1.6, 'rgba(200,240,255,0.9)'); } }
          if (e.fast > 0) { ctx.save(); ctx.globalAlpha = 0.5 + 0.25 * Math.sin(t * 10 + e.id); ellipse(ctx, 0, e.r * 0.9, e.r * 1.3, e.r * 0.45, 'rgba(255,213,107,0.55)'); for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(255,240,180,0.8)'; ctx.fillRect(-face * e.r * 1.2 - face * i * 5 - (face < 0 ? 7 - i : 0), -e.r * 0.3 + i * 5, 7 - i, 2); } ctx.restore(); }
          ctx.save();
          // 막 나온 유닛은 '뿅' 하고 튀어나와요
          const born = t - (an.bornT === undefined ? -9 : an.bornT);
          if (born >= 0 && born < 0.35) { const q = born / 0.35, c = 1.9, kk = 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); ctx.translate(0, e.r * 0.9); ctx.scale(Math.max(0.2, kk), Math.max(0.2, kk)); ctx.translate(0, -e.r * 0.9); }
          ctx.scale(face, 1);
          const blink = ((t + e.id * 0.37) % 3.3) < 0.12;
          const low = e.hp < e.maxhp * 0.3;
          unitSprite(ctx, e.kind, fac, e.r, t, { state: an.state, k: an.k, carry: e.carry > 0, blink, seed: e.id, sing: e.sing > 0, noShadow: !!e.air, skin, expr: low && an.state === 'idle' ? 'worry' : '' });
          ctx.restore();
          // 체력이 얼마 안 남으면 땀방울이 송골송골
          if (low && !o.lowfx) { const q = (t * 1.3 + e.id * 0.21) % 1; ctx.save(); ctx.globalAlpha = q < 0.8 ? 1 : (1 - q) * 5; const sx = -face * e.r * 0.55, sy = -e.r * (0.95 - q * 0.35); ctx.beginPath(); ctx.moveTo(sx, sy - e.r * 0.22); ctx.quadraticCurveTo(sx + e.r * 0.13, sy, sx, sy + e.r * 0.06); ctx.quadraticCurveTo(sx - e.r * 0.13, sy, sx, sy - e.r * 0.22); ctx.fillStyle = '#8fd8ff'; ctx.fill(); ctx.strokeStyle = 'rgba(40,90,140,0.6)'; ctx.lineWidth = 0.8; ctx.stroke(); ctx.restore(); }
          if (e.buff > 0) { ctx.font = `bold ${Math.round(e.r * 0.8)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ff6fa0'; ctx.fillText('♪', e.r * 0.9, -e.r * (1.3 + ((t * 1.5 + e.id * 0.3) % 1) * 0.6)); }
        } else {
          ctx.scale(face < 0 && !v.flip ? 1 : 1, 1);
          if (!e.built) {
            // 지어지는 중: 비계와 함께 아래부터 차올라요
            ctx.globalAlpha = 0.5 + 0.5 * e.prog;
            const s = 0.7 + 0.3 * e.prog;
            ctx.scale(s, s);
          }
          const doneAgo = e.built ? anim.bdone(e.id) : 9;
          if (doneAgo < 0.45) { const q = doneAgo / 0.45, kk = 1 + Math.sin(q * Math.PI * 2.5) * 0.12 * (1 - q); ctx.translate(0, e.r * 0.5); ctx.scale(1 / kk, kk); ctx.translate(0, -e.r * 0.5); }
          else if (e.built && e.queue && e.queue.length && e.kind !== 'tower') { const kk = 1 + 0.018 * Math.sin(t * 9 + e.id); ctx.translate(0, e.r * 0.5); ctx.scale(2 - kk, kk); ctx.translate(0, -e.r * 0.5); }
          const hurtAgo = e.built ? anim.bhurt(e.id) : 9;
          if (hurtAgo < 0.16) { const q = 1 - hurtAgo / 0.16; ctx.translate(Math.sin(t * 90 + e.id) * 1.6 * q, 0); ctx.scale(1 + 0.04 * q, 1 - 0.04 * q); }
          buildingSprite(ctx, e.kind, fac, e.r, t, { skin });
          if (e.kind === 'base' && e.owner === o.me && o.flag && e.built) baseFlag(ctx, o.flag, e.r, t);
          if (hurtAgo < 0.12) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28 * (1 - hurtAgo / 0.12); buildingSprite(ctx, e.kind, fac, e.r, t, { skin }); ctx.restore(); }
          ctx.globalAlpha = 1;
          if (!e.built) {
            ctx.strokeStyle = 'rgba(122,75,42,0.85)'; ctx.lineWidth = 2;
            const w = e.r * 0.9, h = e.r * 1.1;
            ctx.strokeRect(-w, -h + e.r * 0.4, w * 2, h);
            ctx.beginPath(); ctx.moveTo(-w, e.r * 0.4); ctx.lineTo(w, -h + e.r * 0.4); ctx.moveTo(w, e.r * 0.4); ctx.lineTo(-w, -h + e.r * 0.4); ctx.stroke();
          } else if (e.queue && e.queue.length && e.hp >= e.maxhp * 0.45 && !o.lowfx) {
            // 일하는 중: 굴뚝에서 몽글몽글 하얀 김
            for (let i = 0; i < 2; i++) { const q = (t * 0.9 + i / 2 + e.id * 0.17) % 1; circle(ctx, e.r * 0.45 + Math.sin(q * 5 + i) * 3, -e.r * (1.0 + q * 0.9), 3 + q * 5, `rgba(255,255,255,${0.55 * (1 - q)})`); }
          }
          if (e.built && e.hp < e.maxhp * 0.45) {
            // 많이 다친 건물은 연기가 나요
            for (let i = 0; i < 3; i++) { const q = (t * 0.6 + i / 3 + e.id * 0.13) % 1; circle(ctx, -e.r * 0.3 + Math.sin(q * 6 + i) * 4, -e.r * (0.5 + q * 1.1), 4 + q * 6, `rgba(90,80,80,${0.45 * (1 - q)})`); }
          }
        }
      }
      ctx.restore();

      // 체력/진행 막대
      if (e.cls !== 'r' && !e.dead) {
        const show = o.selected.has(e.id) || e.hp < e.maxhp - 0.5 || (e.cls === 'b' && !e.built);
        if (show) {
          const w = Math.max(22, e.r * 1.8 * v.z), y = p.y - lift - e.r * v.z * (e.cls === 'b' ? 1.65 : 1.75);
          ctx.fillStyle = 'rgba(40,40,60,0.55)'; ctx.fillRect(p.x - w / 2 - 1, y - 1, w + 2, 6);
          const hp = Math.max(0, e.hp / e.maxhp);
          const rel = relOf(st, e.owner, o.me);
          ctx.fillStyle = CB ? RELB[rel] : rel === 0 ? (hp > 0.5 ? '#5ee06b' : hp > 0.25 ? '#ffc23d' : '#ff5d5d') : rel === 1 ? '#5ab8ff' : '#ff6b81';
          ctx.fillRect(p.x - w / 2, y, w * hp, 4);
          if (e.cls === 'b' && !e.built) { ctx.fillStyle = '#7ec8ff'; ctx.fillRect(p.x - w / 2, y + 5, w * e.prog, 3); }
          if (e.cls === 'b' && e.built && e.queue && e.queue.length && e.owner === o.me) {
            const qp = e.qprog !== undefined ? e.qprog : e.qt / S.timeOf(st.players[e.owner].fac, e.queue[0]);
            ctx.fillStyle = '#ffd84d'; ctx.fillRect(p.x - w / 2, y + 5, w * Math.min(1, qp), 3);
          }
        }
      }
    };
    for (const e of items) drawOne(e);

    // 투사체 (땅 → 공중 높이를 이어 줘요)
    for (const pr of st.projs) {
      const p = toScreen(v, pr.x, pr.y);
      const h = (pr.h || 0) * v.z;
      const y = p.y - h;
      if (pr.k === 2) { circle(ctx, p.x, y, 6 * v.z, '#5a4a4a'); circle(ctx, p.x - 1.5 * v.z, y - 1.5 * v.z, 2 * v.z, 'rgba(255,255,255,0.5)'); }
      else if (pr.k === 1) { star(ctx, p.x, y, 4.5 * v.z, '#ffe27a', t * 8); }
      else if (pr.k === 3) { circle(ctx, p.x, y, 4 * v.z, '#ffffff'); circle(ctx, p.x, y, 2.2 * v.z, '#bfefff'); }
      else { circle(ctx, p.x, y, 3.5 * v.z, '#fffaf0'); circle(ctx, p.x, y, 1.6 * v.z, 'rgba(255,200,120,0.9)'); }
      if (o.trail && pr.owner === o.me && pr.tx !== undefined && !o.lowfx) {
        const dx = pr.tx - pr.x, dy = pr.ty - pr.y, dl = Math.hypot(dx, dy) || 1;
        const bk = toScreen(v, pr.x - dx / dl * 22, pr.y - dy / dl * 22);
        trail(ctx, o.trail, p.x, y, bk.x, bk.y - h, v.z, t);
      }
    }

    // 공중 유닛은 투사체와 땅 위의 모든 것보다 위에 그려요
    for (const e of air) drawOne(e);

    if (vis) drawFog(ctx, v, vis);
    if (!o.lowfx && !o.noWeather) drawWeather(ctx, v, mapId, t);

    // 맞을 때 튀는 별빛, 쓰러질 때 퍼지는 진영 색 별
    for (const q of anim.sparks || AN.sparks) {
      const k = (t - q.t0) / SPARK_T; if (k < 0 || k > 1) continue;
      const p = toScreen(v, q.x, q.y), z = v.z * q.s;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = Math.max(1, 2.2 * z * (1 - k)); ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = q.seed + i * 1.571, r0 = (3 + k * 6) * z, r1 = (6 + k * 13) * z; ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0); ctx.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1); }
      ctx.stroke();
      circle(ctx, p.x, p.y, (4 - k * 3) * z, 'rgba(255,255,255,0.9)');
    }
    for (const q of AN.bursts) {
      const k = (t - q.t0) / BURST_T; if (k < 0 || k > 1) continue;
      const p = toScreen(v, q.x, q.y), z = v.z * Math.max(0.8, q.r / 14);
      ctx.globalAlpha = Math.max(0, 1 - k * 1.1);
      const e1 = 1 - (1 - k) * (1 - k);
      for (let i = 0; i < 6; i++) { const a = q.seed + i * 1.047, d = (6 + e1 * 22) * z; star(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.8 - k * 8 * z, (4.2 - k * 2.5) * z, i & 1 ? q.col : q.col2, a + k * 3); }
      if (k < 0.35) { ctx.globalAlpha = 0.5 * (1 - k / 0.35); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, (8 + k * 40) * z, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;

    // 효과
    for (const f of o.fx) {
      const p = toScreen(v, f.x, f.y);
      const k = 1 - f.life / f.max;
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      if (f.k === 'puff') {
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + f.seed; circle(ctx, p.x + Math.cos(a) * k * 22 * v.z, p.y + Math.sin(a) * k * 18 * v.z, (8 - k * 5) * v.z, '#ffffff'); }
      } else if (f.k === 'boom') {
        circle(ctx, p.x, p.y, (14 + k * 34) * v.z, 'rgba(255,190,90,0.55)');
      } else if (f.k === 'debris') {
        // 건물이 무너질 때: 먼지 고리, 튀는 조각, 별
        const e1 = 1 - (1 - k) * (1 - k), z = v.z * (f.big ? 1.5 : 1);
        ctx.globalAlpha = Math.max(0, 0.6 * (1 - k));
        ctx.strokeStyle = 'rgba(255,240,220,0.9)'; ctx.lineWidth = 4 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(p.x, p.y + 10 * z, (20 + e1 * 70) * z, (8 + e1 * 26) * z, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = Math.max(0, f.life / f.max);
        for (let i = 0; i < 9; i++) { const a = f.seed + i * 0.698, d = e1 * (30 + (i % 3) * 14) * z, hy = Math.sin(k * Math.PI) * (26 + (i % 4) * 8) * z; ctx.save(); ctx.translate(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.5 - hy); ctx.rotate(a + k * 8); ctx.fillStyle = i % 3 === 0 ? (f.col || '#c99256') : i % 3 === 1 ? '#8f6a4a' : '#fff1dc'; ctx.fillRect(-4 * z, -3 * z, 8 * z, 6 * z); ctx.restore(); }
        for (let i = 0; i < 5; i++) { const a = f.seed * 2 + i * 1.257, d = (10 + e1 * 46) * z; star(ctx, p.x + Math.cos(a) * d, p.y - 20 * z + Math.sin(a) * d * 0.6 - k * 20 * z, (6 - k * 4) * z, '#fff3a6', a + k * 4); }
      } else if (f.k === 'ping') {
        ctx.strokeStyle = f.col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, (6 + k * 20) * v.z, (3 + k * 10) * v.z, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (f.k === 'text') {
        ctx.font = `800 ${Math.round(14 * Math.max(0.8, v.z))}px ${o.font}`; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(60,40,60,0.7)'; ctx.strokeText(f.text, p.x, p.y - k * 24);
        ctx.fillStyle = f.col; ctx.fillText(f.text, p.x, p.y - k * 24);
      }
      ctx.globalAlpha = 1;
    }

    // 건설 자리 미리보기
    if (o.ghost) {
      const gh = o.ghost;
      const p = toScreen(v, gh.x, gh.y);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(v.z, v.z); ctx.globalAlpha = 0.6;
      buildingSprite(ctx, gh.kind, st.players[o.me].fac, S.BUILDS[gh.kind].r, t, { skin: st.players[o.me].skin });
      ctx.restore();
      ctx.strokeStyle = gh.ok ? relCol(0) : relCol(2); ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(p.x, p.y, S.BUILDS[gh.kind].r * v.z, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }

    // 상자 선택
    if (o.box) {
      ctx.fillStyle = 'rgba(61,220,132,0.15)'; ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 2;
      const b = o.box; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
    ctx.restore();
  }

  // 우리 편(나+아군)이 보는 곳: 유닛은 시야만큼, 건물은 260
  function visionOf(st, me, pos) {
    const src = [];
    for (const e of st.ents) {
      if (relOf(st, e.owner, me) === 2) continue;
      const r = e.cls === 'u' ? ((S.UNITS[e.kind] && S.UNITS[e.kind].sight) || 200) : e.cls === 'b' ? (e.built ? 260 : 160) : 0;
      if (r) { const p = pos ? pos(e) : e; src.push(p.x, p.y, r); }
    }
    return {
      src,
      sees(x, y, pad) {
        for (let i = 0; i < src.length; i += 3) { const dx = x - src[i], dy = y - src[i + 1], rr = src[i + 2] + pad; if (dx * dx + dy * dy <= rr * rr) return true; }
        return false;
      },
    };
  }
  let fogCv = null, fogDot = null;
  // 안개는 1/4 크기 캔버스에 그리고 늘려 붙여요 (가장자리는 원래 흐릿해서 티가 안 나고, 그리는 양은 1/16)
  const FOG_K = 0.25;
  function drawFog(ctx, v, vis) {
    const w = Math.ceil(v.w), h = Math.ceil(v.h), fw = Math.max(1, Math.ceil(w * FOG_K)), fh = Math.max(1, Math.ceil(h * FOG_K));
    if (!fogCv) { fogCv = document.createElement('canvas'); }
    if (fogCv.width !== fw || fogCv.height !== fh) { fogCv.width = fw; fogCv.height = fh; }
    if (!fogDot) {
      fogDot = document.createElement('canvas'); fogDot.width = fogDot.height = 32;
      const c = fogDot.getContext('2d'), gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
    }
    const f = fogCv.getContext('2d');
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, fw, fh);
    f.fillStyle = 'rgba(16,12,40,0.5)'; f.fillRect(0, 0, fw, fh);
    f.globalCompositeOperation = 'destination-out';
    const s = vis.src;
    for (let i = 0; i < s.length; i += 3) {
      const p = toScreen(v, s[i], s[i + 1]), r = s[i + 2] * v.z * 1.08;
      if (p.x + r < v.ox || p.x - r > v.ox + w || p.y + r < v.oy || p.y - r > v.oy + h) continue;
      f.drawImage(fogDot, (p.x - v.ox - r) * FOG_K, (p.y - v.oy - r) * FOG_K, r * 2 * FOG_K, r * 2 * FOG_K);
    }
    f.globalCompositeOperation = 'source-over';
    const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fogCv, 0, 0, fw, fh, v.ox, v.oy, fw / FOG_K, fh / FOG_K);
    ctx.imageSmoothingEnabled = sm;
  }

  // 나·아군·적 구분 (팀전에서 아군은 파랑)
  function relOf(st, owner, me) {
    if (owner === me) return 0;
    const ps = st.players || [], a = ps[owner], b = ps[me];
    if (a && b && a.team !== undefined && a.team === b.team) return 1;
    return 2;
  }
  function drawMinimap(ctx, st, rect, v, me, fog) {
    const vis = fog ? visionOf(st, me, null) : null;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; rrect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 8); ctx.fill();
    const mapId = st.map | 0;
    ctx.fillStyle = (THEMES[mapId] || THEMES[0]).mini; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    const kx = rect.w / S.W, ky = rect.h / S.H;
    const M = (x, y) => v.flip ? { x: rect.x + (S.W - x) * kx, y: rect.y + (S.H - y) * ky } : { x: rect.x + x * kx, y: rect.y + y * ky };
    if (mapId === 0) {
      ctx.fillStyle = 'rgba(126,200,227,0.8)';
      const r1 = M(0, 960), r2 = M(S.W, 1040);
      ctx.fillRect(Math.min(r1.x, r2.x), Math.min(r1.y, r2.y), Math.abs(r2.x - r1.x), Math.abs(r2.y - r1.y));
    } else {
      const c = M(600, 1000);
      ctx.fillStyle = mapId === 1 ? 'rgba(240,190,90,0.8)' : 'rgba(170,215,240,0.9)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, 190 * kx, 120 * ky, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (const r of st.res) { const p = M(r.x, r.y); ctx.fillStyle = r.gold ? '#e6a400' : '#ff9ad5'; ctx.fillRect(p.x - 1, p.y - 1, 2.5, 2.5); }
    for (const e of st.ents) {
      if (vis && e.cls === 'u' && relOf(st, e.owner, me) === 2 && !vis.sees(e.x, e.y, e.r || 0)) continue;
      const p = M(e.x, e.y);
      ctx.fillStyle = CB ? ['#2b8fd6', '#e0d020', '#e07800'][relOf(st, e.owner, me)] : ['#2fbf5f', '#3a9cff', '#ff4f5e'][relOf(st, e.owner, me)];
      const s = e.cls === 'b' ? 5 : 2.5;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    // 보이는 범위
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.x + v.cam.x * kx, rect.y + v.cam.y * ky, v.w / v.z * kx, v.h / v.z * ky);
    ctx.restore();
  }

  root.Render = { trail, baseFlag, setColorblind, relCol, groundOf, EDGE, PAL, NAMES, FNAMES, SNAMES, uName, uShort, AIR_ALT, THEMES, unitSprite, buildingSprite, critter, star, rrect, circle, ellipse, drawWorld, drawMinimap, visionOf, toScreen, toWorld };
})(typeof self !== 'undefined' ? self : this);

/* 배달 게임: 썰매에서 선물을 떨어뜨려 굴뚝에 쏙! */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  let cv, cx, W = 0, H = 0, DPR = 1, u = 1;
  let state = 'ready'; // ready | play | pause | over
  let houses = [], gifts = [], pops = [], flakes = [], stars = [], obs = [];
  let lastLevel = 1, obsCool = 0;
  let score = 0, hearts = 3, sack = 15, combo = 0, bestCombo = 0, hits = 0, misses = 0;
  let time = 0, level = 1, nextGap = 0, dropCool = 0, revived = false, shake = 0;
  let best = +Store.get('sr_best') || 0;
  if (!isFinite(best) || best < 0) best = 0;
  let overAt = 0;
  const OVER_WAIT = 600; // 게임이 끝난 직후의 연타가 버튼을 누르지 않게 해요
  let sledX = 0, sledY = 0, groundY = 0;

  const MAX_SACK = 20;

  function init() {
    cv = $('gameCanvas'); cx = cv.getContext('2d');
    $('bestScore').textContent = `최고 기록 ${best.toLocaleString('ko-KR')}점`;
    $('gameStartBtn').addEventListener('click', start);
    $('gameAgainBtn').addEventListener('click', () => { if (performance.now() - overAt >= OVER_WAIT) start(); });
    $('gamePauseBtn').addEventListener('click', pause);
    $('gameResumeBtn').addEventListener('click', resume);
    $('gameQuitBtn').addEventListener('click', () => { endGame(true); });
    $('gameReviveBtn').addEventListener('click', revive);
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (state === 'play') drop(); });
    resize();
    resetScene();
  }

  function resize() {
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    W = r.width; H = r.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    u = Math.max(W > H ? 0.72 : 0.55, Math.min(H / 600, W / 380, 2.2));
    groundY = H - 26 * u;
    sledX = Math.max(70 * u, Math.min(W * 0.3, 160 * u));
    sledY = Math.max(78 * u, 50 + 30 * u, H * 0.2, groundY - Math.min(470 * u, 560));
    for (const f of flakes) { f.x = Math.random() * W; f.y = Math.random() * H; }
    stars = [];
    for (let i = 0; i < 40; i++) stars.push({ x: Math.random() * W, y: Math.random() * H * 0.55, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6 });
    if (state !== 'play') draw(performance.now());
  }

  function resetScene() {
    houses = []; gifts = []; pops = []; obs = [];
    flakes = [];
    for (let i = 0; i < 40; i++) flakes.push({ x: Math.random() * (W || 300), y: Math.random() * (H || 500), r: Math.random() * 2 + 0.6, s: 20 + Math.random() * 40 });
    let x = sledX + 60 * u;
    while (x < W + 300 * u) { const h = makeHouse(x, false); houses.push(h); x += h.w + gap(); }
    nextGap = 0;
  }

  function speed() { return (150 + (level - 1) * 16) * u; }
  function gap() { return (Math.max(30, 110 - level * 8) + Math.random() * 90) * u; }

  function makeHouse(x, allowStar) {
    const w = (88 + Math.random() * 46) * u;
    const maxBody = Math.max(50 * u, groundY - sledY - 150 * u);
    const bodyH = Math.min(maxBody, (60 + Math.random() * 80) * u);
    const roofH = (30 + Math.random() * 14) * u;
    const cw = 28 * u;
    const cxRel = w * (0.22 + Math.random() * 0.5);
    const colors = ['#f2c48d', '#9cc9f0', '#f4a6a6', '#b6e2b0', '#e8d3f6', '#ffe08a'];
    const roofs = ['#c0392b', '#2e5aa8', '#3c8d5a', '#7a3e1d', '#8e44ad'];
    const starP = Math.min(0.55, 0.3 + level * 0.04);
    const h = {
      x, w, bodyH, roofH, cw, cxRel, ph: Math.random() * 6.283,
      wall: colors[Math.floor(Math.random() * colors.length)],
      roof: roofs[Math.floor(Math.random() * roofs.length)],
      star: allowStar && Math.random() < starP,
      gold: false,
      done: false, failed: false, lit: Math.random() < 0.6, snowman: Math.random() < 0.2,
    };
    if (allowStar && !h.star && Math.random() < 0.22) h.gold = true;
    return h;
  }
  function bodyTop(h) { return groundY - h.bodyH; }
  function chimneyTop(h) { return bodyTop(h) - h.roofH * 0.9 - 8 * u; }
  function chimneyX(h) { return h.x + h.cxRel; }
  function roofY(h, x) {
    const l = h.x - 6 * u, r = h.x + h.w + 6 * u, mid = h.x + h.w / 2, top = bodyTop(h);
    if (x < l || x > r) return null;
    const f = x < mid ? (x - l) / (mid - l) : (r - x) / (r - mid);
    return top - h.roofH * f;
  }

  function start() {
    Sound.unlock();
    state = 'play';
    score = 0; hearts = 3; sack = 15; combo = 0; bestCombo = 0; hits = 0; misses = 0;
    time = 0; level = 1; dropCool = 0; revived = false; lastLevel = 1; obsCool = 6;
    resize();
    resetScene();
    $('gameStart').hidden = true; $('gameOver').hidden = true; $('gamePaused').hidden = true;
    $('gameHud').hidden = false; $('gamePauseBtn').hidden = false;
    updateHud();
    Sound.jingle();
    setTimeout(() => { if (state === 'play') Sound.music.start(); }, 2600);
  }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    Sound.music.stop();
    $('gamePaused').hidden = false;
  }
  function resume() {
    if (state !== 'pause') return;
    state = 'play';
    $('gamePaused').hidden = true;
    Sound.music.start();
  }
  // 한 판에 한 번, 그냥 이어할 수 있어요 (아이용 앱이라 광고를 넣지 않아요)
  function revive() {
    if (state !== 'over' || revived || performance.now() - overAt < OVER_WAIT) return;
    revived = true;
    hearts = Math.max(hearts, 1); sack = Math.max(sack, 0) + 8;
    gifts = [];
    houses.forEach((h) => { if (h.star && !h.done) h.star = false; });
    state = 'play';
    Sound.music.start();
    $('gameOver').hidden = true; $('gameHud').hidden = false; $('gamePauseBtn').hidden = false;
    updateHud();
  }

  function drop() {
    if (dropCool > 0 || sack <= 0) { if (sack <= 0) App.toast('선물 자루가 비었어요!', 1200); return; }
    sack--; dropCool = 0.22;
    gifts.push({ x: sledX + 4 * u, y: sledY + 14 * u, vy: 40 * u, rot: 0, c: ['#e8423f', '#3fbf7f', '#7fb3ff', '#ffd166'][Math.floor(Math.random() * 4)] });
    Sound.drop();
    updateHud();
  }

  function pop(x, y, text, color, size) { pops.push({ x, y, text, color: color || '#ffd166', size: size || 18, t: 0 }); }

  function updateHud() {
    if ($('hudHearts').dataset.k !== String(hearts)) { $('hudHearts').dataset.k = String(hearts); $('hudHearts').innerHTML = App.ic('heart').repeat(Math.max(0, hearts)) + App.ic('heart-empty').repeat(Math.max(0, 3 - hearts)); }
    $('hudSack').innerHTML = App.ic('gift') + ' ' + sack;
    $('hudScore').textContent = score.toLocaleString('ko-KR') + '점';
    $('hudLevel').textContent = 'Lv.' + level;
  }

  function hurt() {
    hearts--; combo = 0; shake = 0.3;
    Sound.hurt(); App.vibrate(80);
    updateHud();
  }

  function step(dt) {
    time += dt;
    level = 1 + Math.floor(time / 20);
    const v = speed();
    if (level !== lastLevel) {
      lastLevel = level;
      pop(W / 2, H * 0.36, `레벨 ${level}! 더 빨라져요`, '#7fd3ff', 24);
      if (level === 3) pop(W / 2, H * 0.36 + 28 * u, '새와 눈구름을 조심해요!', '#ffffff', 16);
      Sound.star(); updateHud();
    }
    dropCool = Math.max(0, dropCool - dt);
    // 장애물 (레벨 3부터)
    if (level >= 3) {
      obsCool -= dt;
      if (obsCool <= 0) {
        obsCool = Math.max(2.4, 5.2 - level * 0.3) + Math.random() * 2;
        const bird = Math.random() < 0.55;
        const top = sledY + 52 * u, bot = Math.min(...houses.map((h) => chimneyTop(h))) - 40 * u;
        if (isFinite(bot) && bot > top + 10 * u) {
          obs.push({ bird, x: W + 40 * u, y: top + Math.random() * (bot - top), w: (bird ? 44 : 58) * u, h: (bird ? 24 : 28) * u, sp: bird ? 1.5 : 0.75, t: Math.random() * 6 });
        }
      }
    }
    for (const o of obs) { o.x -= v * o.sp * dt; o.t += dt; }
    obs = obs.filter((o) => o.x > -80 * u);
    shake = Math.max(0, shake - dt);
    // 집 이동
    for (const h of houses) h.x -= v * dt;
    // 놓친 별 집
    for (const h of houses) {
      if (h.star && !h.done && !h.failed && chimneyX(h) + h.cw / 2 < sledX - 6 * u) {
        h.failed = true;
        pop(chimneyX(h), chimneyTop(h) - 20 * u, '앗, 놓쳤어요!', '#ff8a87', 16);
        hurt();
      }
    }
    houses = houses.filter((h) => h.x + h.w > -40 * u);
    let last = houses[houses.length - 1];
    if (!last || last.x + last.w + (nextGap || (nextGap = gap())) < W + 40 * u) {
      const nx = last ? last.x + last.w + nextGap : W + 20 * u;
      houses.push(makeHouse(nx, true));
      nextGap = 0;
    }
    // 선물 떨어짐
    const g = 980 * u;
    for (const gf of gifts) {
      const py = gf.y;
      gf.vy += g * dt; gf.y += gf.vy * dt; gf.rot += dt * 3;
      if (gf.dead) continue;
      let blocked = null;
      for (const o of obs) {
        if (Math.abs(gf.x - o.x) < o.w / 2 + 6 * u && Math.abs(gf.y - o.y) < o.h / 2 + 6 * u) { blocked = o; break; }
      }
      if (blocked) {
        gf.dead = true; gf.landed = true; gf.vx = -220 * u; gf.vy = -160 * u;
        misses++; combo = 0;
        Sound.bump();
        pop(gf.x, gf.y + 30 * u, blocked.bird ? '앗! 새가 막았어요' : '구름에 쏙!', '#ffffff', 15);
        updateHud();
        continue;
      }
      for (const h of houses) {
        const top = chimneyTop(h), chx = chimneyX(h);
        if (py < top && gf.y >= top && Math.abs(gf.x - chx) <= h.cw / 2 - 2 * u) {
          gf.dead = true; gf.hit = true;
          const perfect = Math.abs(gf.x - chx) < h.cw * 0.18;
          combo++; hits++; bestCombo = Math.max(bestCombo, combo);
          let pts = 10 + 5 * Math.min(combo - 1, 10) + (perfect ? 5 : 0);
          if (h.star && !h.done && !h.failed) { pts += 25; sack++; Sound.star(); pop(chx, top - 46 * u, '착한 아이 집!', '#fff', 15); }
          else if (h.gold && !h.done) { pts *= 2; sack += 2; Sound.gold(); pop(chx, top - 46 * u, '황금 굴뚝! 점수 2배', '#ffe08a', 15); }
          else Sound.hit(combo);
          h.done = true;
          sack = Math.min(MAX_SACK, sack + 1);
          if (hits % 15 === 0 && hearts < 3) { hearts++; pop(chx, top - 66 * u, '하트 +1', '#ff9ecb', 18); }
          score += pts;
          pop(chx, top - 22 * u, (perfect ? '완벽! ' : '') + '+' + pts, '#ffd166', perfect ? 22 : 18);
          if (combo > 0 && combo % 5 === 0) pop(W / 2, H * 0.42, `${combo}콤보!`, '#ff8a87', 28);
          App.vibrate(15);
          updateHud();
          break;
        }
        const ry = roofY(h, gf.x);
        if (ry !== null && gf.y >= ry) {
          gf.dead = true; gf.landed = true; gf.y = ry; gf.vy = -120 * u;
          missGift();
          break;
        }
      }
      if (!gf.dead && gf.y >= groundY) { gf.dead = true; gf.landed = true; gf.vy = -80 * u; missGift(); }
    }
    gifts = gifts.filter((gf) => gf.y < H + 40 * u && !(gf.hit) && (!gf.landed || (gf.fade = (gf.fade || 0) + dt) < 0.6));
    for (const gf of gifts) if (gf.landed) gf.x += (gf.vx ? gf.vx : -v) * dt;
    for (const p of pops) { p.t += dt; p.y -= 30 * u * dt; }
    pops = pops.filter((p) => p.t < 1.1);
    if (hearts <= 0 || (sack <= 0 && gifts.every((gf) => gf.dead))) endGame(false);
  }

  function missGift() {
    misses++; combo = 0;
    Sound.miss();
    updateHud();
  }

  function endGame(quit) {
    state = 'over'; overAt = quit ? 0 : performance.now();
    App.hideToast();
    pops = []; obs = [];
    Sound.music.stop();
    $('gamePaused').hidden = true; $('gamePauseBtn').hidden = true; $('gameHud').hidden = true;
    const isBest = score > best;
    if (isBest) { best = score; Store.set('sr_best', String(best)); }
    $('bestScore').textContent = `최고 기록 ${best.toLocaleString('ko-KR')}점`;
    const rank = score >= 900 ? ['산타의 오른팔!', 'santa'] : score >= 500 ? ['베테랑 배달 요정', 'elf'] : score >= 200 ? ['썰매 조수', 'deer'] : ['꼬마 눈사람 배달부', 'snowman'];
    $('overEmoji').innerHTML = App.ic(rank[1]);
    $('overTitle').textContent = isBest && score > 0 ? '새 최고 기록!' : rank[0];
    $('overScore').textContent = score.toLocaleString('ko-KR') + '점';
    $('overDetail').textContent = `${isBest && score > 0 ? rank[0] + '\n' : ''}배달 성공 ${hits}개, 최고 콤보 ${bestCombo}번\n최고 기록 ${best.toLocaleString('ko-KR')}점`;
    $('gameReviveBtn').hidden = quit || revived;
    $('gameOver').hidden = false;
    if (isBest && score > 0) App.confetti(70);
    if (!quit) Sound.over();
  }

  // ---------- 그리기 ----------
  function draw(t) {
    if (!cx || W < 10) return;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    let sx = 0, sy = 0;
    if (shake > 0) { sx = (Math.random() - 0.5) * 8 * shake; sy = (Math.random() - 0.5) * 8 * shake; }
    cx.translate(sx, sy);
    const sky = cx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1636'); sky.addColorStop(0.6, '#24397f'); sky.addColorStop(1, '#3d5aa8');
    cx.fillStyle = sky; cx.fillRect(-10, -10, W + 20, H + 20);
    for (const s of stars) {
      cx.globalAlpha = 0.5 + 0.5 * Math.sin(t / 600 + s.p);
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(s.x, s.y, s.r, 0, 6.283); cx.fill();
    }
    cx.globalAlpha = 1;
    // 달
    const mx = W * 0.7, my = Math.max(80 * u, 72);
    cx.fillStyle = 'rgba(255,240,190,0.25)'; cx.beginPath(); cx.arc(mx, my, 40 * u, 0, 6.283); cx.fill();
    cx.fillStyle = '#fff2c4'; cx.beginPath(); cx.arc(mx, my, 26 * u, 0, 6.283); cx.fill();
    // 먼 언덕
    cx.fillStyle = '#2c4690';
    cx.beginPath(); cx.moveTo(0, groundY);
    // 화면 x마다 '세상 좌표'로 높이를 구해서, 언덕이 끊김 없이 부드럽게 흘러가요
    const scroll = time * 20 * u;
    for (let x = -20; x <= W + 20; x += 12) cx.lineTo(x, groundY - 50 * u - Math.sin((x + scroll) / (90 * u)) * 26 * u - Math.sin((x + scroll) / (37 * u)) * 6 * u);
    cx.lineTo(W, groundY); cx.closePath(); cx.fill();

    for (const h of houses) drawHouse(h, t);
    for (const o of obs) drawObs(o);
    // 땅 (눈)
    cx.fillStyle = '#eef4ff'; cx.fillRect(-10, groundY, W + 20, H - groundY + 20);
    cx.fillStyle = '#d6e2fb'; cx.fillRect(-10, groundY, W + 20, 4 * u);

    // 떨어지는 선물
    for (const gf of gifts) {
      cx.save(); cx.translate(gf.x, gf.y); cx.rotate(gf.rot);
      if (gf.landed) cx.globalAlpha = Math.max(0, 1 - (gf.fade || 0) / 0.6);
      drawGift(cx, 0, 0, 15 * u, gf.c);
      cx.restore();
    }
    // 썰매
    const bob = Math.sin(t / 260) * 4 * u;
    drawSled(sledX, sledY + bob, u * 1.25, t);
    // 조준선
    if (state === 'play' || state === 'ready') {
      cx.setLineDash([4 * u, 6 * u]); cx.strokeStyle = 'rgba(255,255,255,0.22)'; cx.lineWidth = 1.5;
      cx.beginPath(); cx.moveTo(sledX + 4 * u, sledY + 26 * u); cx.lineTo(sledX + 4 * u, groundY); cx.stroke(); cx.setLineDash([]);
    }
    // 눈
    cx.fillStyle = 'rgba(255,255,255,0.8)';
    for (const f of flakes) { cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fill(); }
    // 점수 글자
    for (const p of pops) {
      cx.globalAlpha = Math.max(0, Math.min(1, (1.1 - p.t) / 0.45));
      cx.font = `900 ${Math.round(p.size * Math.max(0.8, u))}px system-ui, sans-serif`;
      cx.textAlign = 'center';
      if (p.text.length > 6) {
        const tw = cx.measureText(p.text).width + 18 * u, th = p.size * Math.max(0.8, u) + 10 * u;
        cx.fillStyle = 'rgba(16,24,64,0.82)';
        cx.beginPath();
        if (cx.roundRect) cx.roundRect(p.x - tw / 2, p.y - th * 0.78, tw, th, th / 2); else cx.rect(p.x - tw / 2, p.y - th * 0.78, tw, th);
        cx.fill();
      }
      cx.lineWidth = 4; cx.strokeStyle = 'rgba(0,0,0,0.45)'; cx.strokeText(p.text, p.x, p.y);
      cx.fillStyle = p.color; cx.fillText(p.text, p.x, p.y);
    }
    cx.globalAlpha = 1;
    cx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function drawGift(c, x, y, s, color) {
    c.fillStyle = color; c.fillRect(x - s / 2, y - s / 2, s, s);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(x - s / 2, y + s * 0.25, s, s * 0.25);
    c.fillStyle = '#fff'; c.fillRect(x - s * 0.09, y - s / 2, s * 0.18, s); c.fillRect(x - s / 2, y - s * 0.09, s, s * 0.18);
    // 리본 매듭: 상자 위 가운데에 꽉 찬 고리 두 개
    const by = y - s / 2;
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(x, by); c.quadraticCurveTo(x - s * 0.5, by - s * 0.45, x - s * 0.32, by - s * 0.05); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x, by); c.quadraticCurveTo(x + s * 0.5, by - s * 0.45, x + s * 0.32, by - s * 0.05); c.closePath(); c.fill();
    c.beginPath(); c.arc(x, by, s * 0.11, 0, 6.283); c.fill();
  }

  function drawHouse(h, t) {
    const top = bodyTop(h);
    const x = h.x, w = h.w;
    // 굴뚝
    const chx = chimneyX(h), ct = chimneyTop(h);
    if (h.gold && !h.done) {
      const gl = cx.createRadialGradient(chx, ct, 2, chx, ct, 38 * u);
      gl.addColorStop(0, 'rgba(255,214,107,0.65)'); gl.addColorStop(1, 'rgba(255,214,107,0)');
      cx.fillStyle = gl; cx.beginPath(); cx.arc(chx, ct, 38 * u, 0, 6.283); cx.fill();
    }
    cx.fillStyle = h.gold && !h.done ? '#e9b62f' : '#8f4a2c';
    cx.fillRect(chx - h.cw / 2, ct, h.cw, top - ct);
    cx.fillStyle = h.gold && !h.done ? '#ffd66b' : '#6e3820';
    cx.fillRect(chx - h.cw / 2 - 3 * u, ct - 2 * u, h.cw + 6 * u, 7 * u);
    cx.fillStyle = '#1a0e08';
    cx.fillRect(chx - h.cw / 2 + 2 * u, ct - 1 * u, h.cw - 4 * u, 3 * u);
    cx.fillStyle = '#fff'; cx.fillRect(chx - h.cw / 2 - 3 * u, ct - 5 * u, h.cw + 6 * u, 3 * u);
    // 벽
    cx.fillStyle = h.wall; cx.fillRect(x, top, w, h.bodyH + 2);
    // 지붕
    cx.fillStyle = h.roof;
    cx.beginPath(); cx.moveTo(x - 6 * u, top); cx.lineTo(x + w / 2, top - h.roofH); cx.lineTo(x + w + 6 * u, top); cx.closePath(); cx.fill();
    cx.strokeStyle = '#fff'; cx.lineWidth = 4 * u; cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(x - 6 * u, top); cx.lineTo(x + w / 2, top - h.roofH); cx.lineTo(x + w + 6 * u, top); cx.stroke();
    // 창문, 문
    const win = Math.min(18 * u, h.bodyH * 0.3);
    const wy = top + h.bodyH * 0.22;
    cx.fillStyle = h.lit ? '#ffd166' : '#41527f';
    cx.fillRect(x + w * 0.16, wy, win, win);
    cx.fillRect(x + w * 0.84 - win, wy, win, win);
    cx.strokeStyle = 'rgba(0,0,0,0.25)'; cx.lineWidth = 1.5;
    cx.strokeRect(x + w * 0.16, wy, win, win); cx.strokeRect(x + w * 0.84 - win, wy, win, win);
    const dw = 18 * u, dh = Math.min(30 * u, h.bodyH * 0.5);
    cx.fillStyle = '#6b3d1e'; cx.fillRect(x + w / 2 - dw / 2, groundY - dh, dw, dh);
    cx.fillStyle = '#ffd166'; cx.beginPath(); cx.arc(x + w / 2 + dw * 0.25, groundY - dh / 2, 1.8 * u, 0, 6.283); cx.fill();
    // 반짝 전구
    for (let i = 0; i < 6; i++) {
      const fx = x + w * (i + 0.5) / 6;
      cx.fillStyle = ['#e8423f', '#3fbf7f', '#ffd166', '#7fb3ff'][(i + Math.floor(t / 400)) % 4];
      cx.beginPath(); cx.arc(fx, top + 4 * u, 2.6 * u, 0, 6.283); cx.fill();
    }
    // 눈사람
    if (h.snowman && h.w > 100 * u) {
      const sx = x + w + 2 * u;
      cx.fillStyle = '#fff';
      cx.beginPath(); cx.arc(sx, groundY - 9 * u, 9 * u, 0, 6.283); cx.arc(sx, groundY - 23 * u, 6 * u, 0, 6.283); cx.fill();
      cx.fillStyle = '#e8423f'; cx.fillRect(sx - 6 * u, groundY - 18 * u, 12 * u, 2.5 * u);
    }
    // 별 (선물 기다리는 집) / 결과
    const by = ct - 30 * u + Math.sin(t / 250 + h.ph) * 3 * u; // 집마다 고정된 위상이라 흘러가도 떨리지 않아요
    h._by = by;
    if (h.star && !h.done && !h.failed) {
      drawStar(chx, by, 13 * u);
    } else if (h.gold && !h.done) {
      // 황금 굴뚝: 별과 다른 금화 모양 배지
      const r = 15 * u;
      const cg = cx.createLinearGradient(0, by - r, 0, by + r);
      cg.addColorStop(0, '#fff1a8'); cg.addColorStop(0.5, '#ffcf4a'); cg.addColorStop(1, '#d99a12');
      cx.fillStyle = 'rgba(255,209,102,0.3)'; cx.beginPath(); cx.arc(chx, by, r * 1.5, 0, 6.283); cx.fill();
      cx.fillStyle = cg; cx.strokeStyle = '#a8700c'; cx.lineWidth = 2 * u;
      cx.beginPath(); cx.arc(chx, by, r, 0, 6.283); cx.fill(); cx.stroke();
      cx.strokeStyle = 'rgba(255,255,255,0.7)'; cx.lineWidth = 1.2 * u;
      cx.beginPath(); cx.arc(chx, by, r * 0.78, 0, 6.283); cx.stroke();
      cx.font = `900 ${Math.round(12 * u)}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = '#8a4b00'; cx.fillText('×2', chx, by + 0.5 * u);
      cx.textBaseline = 'alphabetic';
    } else if (h.done) {
      drawHeart(chx, by, 10 * u, '#ff5a7a', '#ffd1dc');
    } else if (h.failed) {
      drawHeart(chx, by, 10 * u, '#7d88a8', '#aab3cc');
      cx.strokeStyle = '#1b2550'; cx.lineWidth = 2 * u; cx.beginPath(); cx.moveTo(chx - 1 * u, by - 7 * u); cx.lineTo(chx + 3 * u, by - 1 * u); cx.lineTo(chx - 2 * u, by + 3 * u); cx.stroke();
    }
  }

  function drawObs(o) {
    cx.save(); cx.translate(o.x, o.y);
    if (o.bird) {
      // 왼쪽으로 날아가는 동그란 파랑새
      const flap = Math.sin(o.t * 14);
      cx.scale(1.35, 1.35);
      const k = u;
      // 꼬리
      cx.fillStyle = '#3d7fd6';
      cx.beginPath(); cx.moveTo(10 * k, -2 * k); cx.lineTo(22 * k, -8 * k); cx.lineTo(20 * k, 2 * k); cx.lineTo(23 * k, 6 * k); cx.lineTo(10 * k, 4 * k); cx.closePath(); cx.fill();
      // 몸
      const bg = cx.createLinearGradient(0, -12 * k, 0, 12 * k);
      bg.addColorStop(0, '#8cc8ff'); bg.addColorStop(1, '#4a8fe0');
      cx.fillStyle = bg;
      cx.beginPath(); cx.ellipse(0, 0, 13 * k, 11 * k, 0, 0, 6.283); cx.fill();
      // 배
      cx.fillStyle = '#fff3d6';
      cx.beginPath(); cx.ellipse(-3 * k, 4 * k, 8 * k, 6 * k, -0.2, 0, 6.283); cx.fill();
      // 볼터치와 눈
      cx.fillStyle = 'rgba(255,140,160,0.7)'; cx.beginPath(); cx.ellipse(-7 * k, 1 * k, 2.6 * k, 1.8 * k, 0, 0, 6.283); cx.fill();
      cx.fillStyle = '#1e1a2e'; cx.beginPath(); cx.arc(-6 * k, -3.5 * k, 2.2 * k, 0, 6.283); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-6.7 * k, -4.3 * k, 0.8 * k, 0, 6.283); cx.fill();
      // 부리
      cx.fillStyle = '#ffb347';
      cx.beginPath(); cx.moveTo(-12 * k, -2 * k); cx.lineTo(-18 * k, 0); cx.lineTo(-12 * k, 2 * k); cx.closePath(); cx.fill();
      // 날개 (퍼덕퍼덕)
      cx.fillStyle = '#2f6fc4';
      cx.beginPath(); cx.moveTo(-1 * k, -2 * k);
      cx.quadraticCurveTo(6 * k, (-16 - 6 * flap) * k, 14 * k, (-10 - 8 * flap) * k);
      cx.quadraticCurveTo(10 * k, 2 * k, -1 * k, -2 * k); cx.fill();
    } else {
      cx.fillStyle = 'rgba(235,242,255,0.95)';
      for (const [dx, dy, r] of [[-18, 4, 11], [-4, -4, 15], [12, 2, 12], [24, 6, 8], [0, 8, 12]]) { cx.beginPath(); cx.arc(dx * u, dy * u, r * u, 0, 6.283); cx.fill(); }
      cx.fillStyle = '#6c7fb5';
      cx.beginPath(); cx.arc(-6 * u, 2 * u, 1.8 * u, 0, 6.283); cx.arc(6 * u, 2 * u, 1.8 * u, 0, 6.283); cx.fill();
      cx.strokeStyle = '#6c7fb5'; cx.lineWidth = 1.5 * u;
      cx.beginPath(); cx.arc(0, 5 * u, 3 * u, 0.2, Math.PI - 0.2); cx.stroke();
    }
    cx.restore();
  }

  function drawHeart(x, y, r, c1, c2) {
    cx.save(); cx.translate(x, y);
    cx.fillStyle = c1;
    cx.beginPath();
    cx.moveTo(0, r * 0.9);
    cx.bezierCurveTo(-r * 1.6, -r * 0.1, -r * 0.7, -r * 1.3, 0, -r * 0.45);
    cx.bezierCurveTo(r * 0.7, -r * 1.3, r * 1.6, -r * 0.1, 0, r * 0.9);
    cx.fill();
    cx.fillStyle = c2; cx.beginPath(); cx.ellipse(-r * 0.45, -r * 0.45, r * 0.22, r * 0.14, -0.6, 0, 6.283); cx.fill();
    cx.restore();
  }

  function drawStar(x, y, r) {
    cx.save(); cx.translate(x, y);
    cx.fillStyle = 'rgba(255,209,102,0.3)'; cx.beginPath(); cx.arc(0, 0, r * 1.6, 0, 6.283); cx.fill();
    cx.fillStyle = '#ffd166'; cx.strokeStyle = '#fff'; cx.lineWidth = 1.5;
    cx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      cx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    cx.closePath(); cx.fill(); cx.stroke();
    cx.restore();
  }

  function drawSled(x, y, s, t) {
    Art.drawSleigh(cx, x, y, 138 * s, false, Math.sin(t / 400) * 0.03);
  }

  function frame(dt, t, isCurrent) {
    if (!isCurrent) { if (state === 'play') pause(); return; }
    if (W < 10) return;
    for (const f of flakes) { f.y += f.s * dt; f.x += Math.sin(t / 900 + f.r * 4) * 9 * dt; if (f.y > H) { f.y = -5; f.x = Math.random() * W; } if (f.x < 0) f.x += W; if (f.x > W) f.x -= W; }
    if (state === 'play') step(dt);
    else if (state === 'ready' || state === 'over') { for (const h of houses) h.x -= 40 * u * dt; if (houses.length && houses[0].x + houses[0].w < -40 * u) { houses.shift(); } const l = houses[houses.length - 1]; if (!l || l.x + l.w < W + 20 * u) houses.push(makeHouse((l ? l.x + l.w : W) + gap(), false)); time += dt * 0.2; }
    draw(t);
  }

  App.register('game', {
    init, resize, frame,
    show() { requestAnimationFrame(() => { resize(); if (!houses.length) resetScene(); }); },
    hide() { if (state === 'play') pause(); Sound.music.stop(); },
    pause,
  });
  window.Game = { get state() { return state; }, get score() { return score; } };
  if (window.DEV) Game._test = { drop, get houses() { return houses; }, get gifts() { return gifts; }, get sledX() { return sledX; }, get sledY() { return sledY; }, get u() { return u; }, speed, chimneyX, chimneyTop, get hits() { return hits; }, get misses() { return misses; }, skip(sec) { time = sec; obsCool = 0.3; } };
})();

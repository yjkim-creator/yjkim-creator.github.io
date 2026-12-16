/*
 * 꺼억! 개구리 (Burpy Frog)
 * 한 손가락 아케이드: 개구리 머리가 시계추처럼 흔들리고, 탭하면 혀가 쭉 나가요.
 * 벌레를 먹으면 배가 불러오고, 배가 꽉 차면 "꺼억~" 트림 방울이 화면의 벌레를 싹 터뜨려요.
 * 벌은 먹으면 입술이 퉁퉁 부어요(하트 -1). 배고픔이 바닥나도 끝.
 * 그림은 전부 코드로 그렸어요 (외부 이미지 없음).
 */
(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const FONT = 'system-ui, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

  // ---------- 화면 크기 ----------
  let W = 400, H = 720, scale = 1, dpr = 1, safeTop = 0, safeBottom = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cw = window.innerWidth, ch = window.innerHeight;
    W = 400;
    H = Math.max(620, Math.min(900, (ch / cw) * W));
    scale = Math.min(cw / W, ch / H);
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    const safeEl = document.getElementById('safe');
    const cs = safeEl ? getComputedStyle(safeEl) : null;
    safeTop = cs ? (parseFloat(cs.paddingTop) || 0) / scale : 0;
    // 아래 홈 표시줄(아이폰)·제스처 막대(안드로이드) 위로 개구리와 트림 게이지를 올려요
    safeBottom = cs ? Math.min(40, (parseFloat(cs.paddingBottom) || 0) / scale) : 0;
    frog.x = W / 2;
    frog.y = H - 130 - safeBottom;
  }

  // ---------- 유틸 ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } },
  };

  // ---------- 소리 (ElevenLabs 녹음, 없으면 코드 합성) ----------
  const Sound = {
    ac: null,
    on: store.get('bf_sound', true),
    init() {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ac = new AC();
      }
      // iOS 는 전화·광고 뒤 'interrupted' 가 되기도 해요. running 이 아니면 깨워요.
      if (this.ac && this.ac.state !== 'running') { try { const pr = this.ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* 무시 */ } }
    },
    tone(f1, f2, dur, type = 'sine', vol = 0.2, delay = 0) {
      if (!this.on || !this.ac) return;
      const t0 = this.ac.currentTime + delay;
      const o = this.ac.createOscillator();
      const g = this.ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(this.ac.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    },
    // 녹음 소리(kk-sfx.js)를 먼저 틀고, 못 틀면(아직 안 풀림 등) 합성 소리.
    rec(name, o) { if (!this.on) return true; return !!(window.kkSample && window.kkSample(name, o)); },
    slurp() { if (this.rec('slurp', { pitch: 1.15 + Math.random() * 0.1 })) return; this.tone(260, 900, 0.11, 'triangle', 0.12); },
    miss() { if (this.rec('miss')) return; this.tone(500, 380, 0.12, 'triangle', 0.08); },
    gulp(combo) { if (this.rec('gulp', { pitch: 0.9 + Math.min(combo, 20) * 0.025 })) return; const b = 180 + Math.min(combo, 20) * 12; this.tone(b, b * 0.55, 0.13, 'sine', 0.3); },
    chime() { if (this.rec('chime')) return; this.tone(880, 880, 0.12, 'triangle', 0.14); this.tone(1320, 1320, 0.2, 'triangle', 0.14, 0.08); },
    heart() { if (this.rec('heart')) return; this.tone(660, 990, 0.18, 'sine', 0.18); this.tone(990, 1320, 0.2, 'sine', 0.12, 0.1); },
    sting() { if (this.rec('sting')) return; this.tone(950, 260, 0.35, 'sawtooth', 0.1); },
    burp() {
      if (this.rec('burp', { pitch: 0.62 })) { this.rec('bubble', { delay: 0.45, pitch: 1.1 }); return; }
      if (!this.on || !this.ac) return;
      const t0 = this.ac.currentTime;
      const o = this.ac.createOscillator();
      const lfo = this.ac.createOscillator();
      const lg = this.ac.createGain();
      const g = this.ac.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(120, t0);
      o.frequency.exponentialRampToValueAtTime(65, t0 + 0.55);
      lfo.frequency.value = 28; lg.gain.value = 30;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
      o.connect(g).connect(this.ac.destination);
      o.start(t0); lfo.start(t0); o.stop(t0 + 0.65); lfo.stop(t0 + 0.65);
      this.tone(1200, 1600, 0.08, 'sine', 0.08, 0.55);
    },
    pop() { if (this.rec('pop', { pitch: 0.9 + Math.random() * 0.4, vol: 0.8 })) return; this.tone(700 + Math.random() * 500, 1400, 0.06, 'sine', 0.08); },
    over() { if (this.rec('over')) return; this.tone(420, 110, 0.7, 'triangle', 0.18); },
  };

  // ---------- 진동 ----------
  function buzz(strong) {
    try {
      const Hap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
      if (Hap && Hap.impact) { const pr = Hap.impact({ style: strong ? 'HEAVY' : 'LIGHT' }); if (pr && pr.catch) pr.catch(() => {}); return; }
    } catch (e) { /* 무시 */ }
    if (navigator.vibrate) navigator.vibrate(strong ? 60 : 12);
  }

  // ---------- 게임 상태 ----------
  const BELLY_MAX = 8;
  const frog = { x: 200, y: 590, angle: 0, swingT: 0, blinkT: 2, blinking: 0, stungT: 0, burpT: 0, squash: 0, gulpT: 0 };
  const tongue = { state: 'idle', len: 0, angle: 0, caught: null };
  let bugs = [], texts = [], sparks = [], bubbles = [], clouds = [];
  let state = 'title'; // title | play | over
  let paused = false;
  let score = 0, best = store.get('bf_best', 0), hearts = 3, hunger = 100, belly = 0, combo = 0, bestCombo = 0;
  let playTime = 0, level = 0, spawnT = 0, shakeT = 0, flashT = 0, overReason = '', revived = false, overT = 0;
  let newBest = false;
  let time = 0;

  for (let i = 0; i < 4; i++) clouds.push({ x: rand(0, 400), y: rand(70, 260), s: rand(0.6, 1.1), v: rand(6, 14) });

  function mouth() {
    return { x: frog.x, y: frog.y - 18 };
  }

  function resetGame() {
    bugs = []; texts = []; sparks = []; bubbles = [];
    score = 0; hearts = 3; hunger = 100; belly = 0; combo = 0; bestCombo = 0;
    playTime = 0; level = 0; spawnT = 0.4; revived = false; newBest = false;
    tongue.state = 'idle'; tongue.len = 0; tongue.caught = null;
    frog.swingT = 0; frog.stungT = 0; frog.burpT = 0;
    state = 'play';
  }

  // ---------- 벌레 ----------
  function spawnBug() {
    const beeChance = Math.min(0.34, 0.1 + level * 0.025);
    const r = Math.random();
    let type = 'fly';
    if (r < beeChance) type = 'bee';
    else if (r < beeChance + 0.07) type = 'firefly';
    else if (r < beeChance + 0.095 && hearts < 3) type = 'heart';
    const fromLeft = Math.random() < 0.5;
    const speed = rand(55, 105) * (1 + Math.min(level, 12) * 0.08) * (type === 'firefly' ? 1.25 : 1);
    const top = 80 + safeTop;
    const bottom = frog.y - 170;
    bugs.push({
      type,
      x: fromLeft ? -30 : W + 30,
      baseY: rand(top, bottom),
      y: 0,
      vx: fromLeft ? speed : -speed,
      amp: rand(8, type === 'firefly' ? 40 : 26),
      freq: rand(1.5, 3.2),
      phase: rand(0, Math.PI * 2),
      r: type === 'bee' ? 15 : type === 'firefly' ? 11 : 12,
      caught: false,
      dead: false,
      t: 0,
    });
  }

  function updateBugs(dt) {
    for (const b of bugs) {
      b.t += dt;
      if (b.caught) continue;
      b.x += b.vx * dt;
      b.y = b.baseY + Math.sin(b.phase + b.t * b.freq) * b.amp;
      if (b.x < -60 || b.x > W + 60) b.dead = true;
    }
    bugs = bugs.filter((b) => !b.dead);
  }

  // ---------- 혀 ----------
  function fireTongue() {
    if (tongue.state !== 'idle') return;
    tongue.state = 'out';
    tongue.len = 0;
    tongue.angle = frog.angle;
    tongue.caught = null;
    Sound.slurp();
  }

  function tongueTip() {
    const m = mouth();
    return { x: m.x + Math.sin(tongue.angle) * tongue.len, y: m.y - Math.cos(tongue.angle) * tongue.len };
  }

  function updateTongue(dt) {
    if (tongue.state === 'out') {
      tongue.len += 1500 * dt;
      const tip = tongueTip();
      for (const b of bugs) {
        if (b.caught) continue;
        const dx = tip.x - b.x, dy = tip.y - b.y;
        if (dx * dx + dy * dy < (b.r + 11) * (b.r + 11)) {
          b.caught = true;
          tongue.caught = b;
          tongue.state = 'back';
          break;
        }
      }
      if (tongue.state === 'out' && (tip.x < -10 || tip.x > W + 10 || tip.y < safeTop - 10)) {
        tongue.state = 'back';
      }
    } else if (tongue.state === 'back') {
      tongue.len -= 1700 * dt;
      if (tongue.caught) {
        const tip = tongueTip();
        tongue.caught.x = tip.x; tongue.caught.y = tip.y;
      }
      if (tongue.len <= 0) {
        tongue.len = 0;
        tongue.state = 'idle';
        if (tongue.caught) swallow(tongue.caught);
        else missed();
        tongue.caught = null;
      }
    }
  }

  function addText(x, y, text, color, size = 22) {
    texts.push({ x, y, text, color, size, life: 1 });
  }

  function addSparks(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(60, 220);
      sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.8), color, r: rand(2, 4.5) });
    }
  }

  function mult() { return 1 + Math.floor(combo / 5); }

  function swallow(b) {
    b.dead = true;
    bugs = bugs.filter((x) => x !== b);
    const m = mouth();
    frog.gulpT = 0.25;
    if (b.type === 'bee') {
      hearts -= 1;
      combo = 0;
      frog.stungT = 1.5;
      shakeT = 0.35;
      flashT = 0.25;
      Sound.sting();
      buzz(true);
      addText(m.x, m.y - 60, '따끔!!', '#e8434b', 30);
      if (hearts <= 0) { gameOver('벌에 쏘여 입술이 퉁퉁 부었어요'); }
      return;
    }
    combo += 1;
    bestCombo = Math.max(bestCombo, combo);
    let pts = 1, food = 12, fill = 1;
    if (b.type === 'firefly') { pts = 5; food = 30; fill = 2; Sound.chime(); addSparks(m.x, m.y - 10, '#ffd84a', 14); }
    else if (b.type === 'heart') { pts = 2; food = 15; hearts = Math.min(3, hearts + 1); Sound.heart(); addText(m.x + 40, m.y - 40, '하트 +1', '#ff5d8f', 20); }
    else Sound.gulp(combo);
    const gained = pts * mult();
    score += gained;
    hunger = Math.min(100, hunger + food);
    belly += fill;
    buzz(false);
    addText(m.x, m.y - 50, '+' + gained, b.type === 'firefly' ? '#f5a623' : '#ffffff', b.type === 'firefly' ? 28 : 22);
    if (combo > 0 && combo % 5 === 0) addText(m.x, m.y - 90, '콤보 x' + mult() + '!', '#7b5cff', 24);
    if (belly >= BELLY_MAX) burp();
  }

  function missed() {
    if (state !== 'play') return;
    combo = 0;
    hunger = Math.max(0, hunger - 4);
    Sound.miss();
    const m = mouth();
    addText(m.x + rand(-20, 20), m.y - 50, '헛방!', '#7a8aa0', 18);
  }

  function burp() {
    belly = 0;
    const m = mouth();
    bubbles.push({ x: m.x, y: m.y - 10, r: 18, vy: -300, life: 1.6 });
    frog.burpT = 0.7;
    shakeT = 0.2;
    hunger = Math.min(100, hunger + 15);
    Sound.burp();
    buzz(true);
    addText(m.x, m.y - 110, '꺼억~!', '#3aa655', 40);
  }

  function updateBubbles(dt) {
    for (const bb of bubbles) {
      bb.life -= dt;
      bb.y += bb.vy * dt;
      bb.r = Math.min(150, bb.r + 260 * dt);
      for (const b of bugs) {
        if (b.caught || b.dead) continue;
        const dx = b.x - bb.x, dy = b.y - bb.y;
        if (dx * dx + dy * dy < (bb.r + b.r) * (bb.r + b.r)) {
          b.dead = true;
          const pts = (b.type === 'bee' ? 3 : b.type === 'firefly' ? 5 : 2) * mult();
          score += pts;
          addText(b.x, b.y, '+' + pts, '#9be7ff', 18);
          addSparks(b.x, b.y, b.type === 'bee' ? '#ffcf33' : '#bff3ff', 8);
          Sound.pop();
        }
      }
    }
    bubbles = bubbles.filter((bb) => bb.life > 0 && bb.y + bb.r > -20);
    bugs = bugs.filter((b) => !b.dead);
  }

  function gameOver(reason) {
    if (state !== 'play') return;
    state = 'over';
    overReason = reason;
    overT = 0;
    tongue.state = 'idle'; tongue.len = 0; tongue.caught = null; // 혀를 넣고 잠들어요
    newBest = score > best;
    if (newBest) { best = score; store.set('bf_best', best); }
    Sound.over();
    buzz(true);
    if (window.Ads) window.Ads.onGameOver();
  }

  // '다시 하기': 조건이 맞으면 전면 광고(ads.js 규칙) 뒤에 새 판.
  let retrying = false;
  async function retry() {
    if (retrying) return;
    retrying = true;
    try { if (window.Ads && window.Ads.onRetry) await window.Ads.onRetry(); } catch (e) { /* 무시 */ }
    retrying = false;
    last = performance.now();
    if (state === 'over') resetGame();
  }

  async function revive() {
    if (!window.Ads || revived) return;
    const ok = await window.Ads.showRewarded();
    if (!ok) return;
    revived = true;
    hearts = 1;
    hunger = 60;
    bugs = bugs.filter((b) => b.type !== 'bee');
    tongue.state = 'idle'; tongue.len = 0; tongue.caught = null;
    state = 'play';
  }

  // ---------- 업데이트 ----------
  function update(dt) {
    time += dt;
    for (const c of clouds) { c.x += c.v * dt; if (c.x > W + 80) { c.x = -80; c.y = rand(70, 260); } }

    // 눈 깜빡임
    frog.blinkT -= dt;
    if (frog.blinkT <= 0) { frog.blinking = 0.14; frog.blinkT = rand(2, 4.5); }
    frog.blinking = Math.max(0, frog.blinking - dt);
    frog.stungT = Math.max(0, frog.stungT - dt);
    frog.burpT = Math.max(0, frog.burpT - dt);
    frog.gulpT = Math.max(0, frog.gulpT - dt);
    shakeT = Math.max(0, shakeT - dt);
    flashT = Math.max(0, flashT - dt);

    for (const t of texts) { t.life -= dt * 1.1; t.y -= 40 * dt; }
    texts = texts.filter((t) => t.life > 0);
    for (const s of sparks) { s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; }
    sparks = sparks.filter((s) => s.life > 0);

    if (state === 'title') {
      frog.angle = Math.sin(time * 1.4) * 0.6;
      return;
    }
    if (state === 'over') { overT += dt; updateBubbles(dt); return; }

    // play
    playTime += dt;
    level = Math.floor(playTime / 15);
    const swingSpeed = Math.min(4.2, 1.7 + level * 0.2);
    if (tongue.state === 'idle') {
      frog.swingT += dt * swingSpeed;
      frog.angle = Math.sin(frog.swingT) * 1.22;
    }
    hunger -= Math.min(10, 3.2 + level * 0.55) * dt;
    if (hunger <= 0) { hunger = 0; gameOver('배가 고파서 쿨쿨 잠들었어요'); return; }

    spawnT -= dt;
    if (spawnT <= 0) {
      spawnBug();
      spawnT = Math.max(0.32, 1.05 - level * 0.07) * rand(0.7, 1.3);
    }
    updateBugs(dt);
    updateTongue(dt);
    updateBubbles(dt);
  }

  // ---------- 그리기 도우미 ----------
  function circle(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function ellipse(x, y, rx, ry, fill, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align = 'center', stroke = null, weight = '800') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (stroke) { ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  // ---------- 배경 ----------
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#bfe9ff');
    g.addColorStop(0.55, '#fdf3ff');
    g.addColorStop(1, '#fff6e5');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 해님
    const sx = W - 70, sy = 120 + safeTop;
    circle(sx, sy, 46, 'rgba(255,214,102,0.35)');
    circle(sx, sy, 34, '#ffd666');
    circle(sx - 11, sy - 3, 3.2, '#7a5230');
    circle(sx + 11, sy - 3, 3.2, '#7a5230');
    ellipse(sx - 18, sy + 7, 6, 4, '#ffab91');
    ellipse(sx + 18, sy + 7, 6, 4, '#ffab91');
    ctx.beginPath(); ctx.arc(sx, sy + 5, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.5; ctx.stroke();

    // 구름
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y + safeTop);
      ctx.scale(c.s, c.s);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.arc(24, -10, 26, 0, Math.PI * 2);
      ctx.arc(50, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(0, 0, 50, 20);
      ctx.restore();
    }

    // 부들 (양옆)
    const waterTop = frog.y + 10;
    for (const [bx, h, s] of [[22, 150, 1], [48, 110, -1], [W - 28, 140, -1], [W - 54, 100, 1]]) {
      ctx.strokeStyle = '#5fae5a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, waterTop + 10); ctx.quadraticCurveTo(bx + s * 8, waterTop - h / 2, bx + s * 4, waterTop - h); ctx.stroke();
      ellipse(bx + s * 4, waterTop - h + 22, 7, 20, '#a0673f');
      ctx.strokeStyle = '#7cc46f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, waterTop + 10); ctx.quadraticCurveTo(bx - s * 22, waterTop - h / 3, bx - s * 30, waterTop - h * 0.55); ctx.stroke();
    }

    // 연못
    const wg = ctx.createLinearGradient(0, waterTop, 0, H);
    wg.addColorStop(0, '#8fdcdc');
    wg.addColorStop(1, '#5cbcc9');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(0, waterTop);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, waterTop + Math.sin(x * 0.05 + time * 1.5) * 4);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = waterTop + 40 + i * 22;
      const x = ((i * 97 + time * 18) % (W + 80)) - 40;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke();
    }

    // 연잎
    ctx.save();
    ctx.translate(frog.x, frog.y + 44);
    ctx.fillStyle = '#4fae5b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 28, 0, 0.12 * Math.PI, 2.05 * Math.PI);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3f9550'; ctx.lineWidth = 2;
    for (let a = 0.3; a < 6; a += 0.9) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 80, Math.sin(a) * 24); ctx.stroke(); }
    ctx.restore();
    // 연꽃
    drawLotus(W - 70, waterTop + 70);
  }

  function drawLotus(x, y) {
    ellipse(x, y + 6, 30, 9, '#4fae5b');
    for (const [dx, rot] of [[-10, -0.5], [10, 0.5], [0, 0]]) {
      ellipse(x + dx, y - 6, 8, 16, '#ffb3cf', rot);
    }
    circle(x, y - 2, 4, '#ffe28a');
  }

  // ---------- 개구리 ----------
  function drawFrog() {
    const { x, y } = frog;
    const bellyFill = belly / BELLY_MAX;
    const gulp = frog.gulpT > 0 ? Math.sin((frog.gulpT / 0.25) * Math.PI) : 0;
    const burp = frog.burpT > 0 ? Math.sin((frog.burpT / 0.7) * Math.PI) : 0;
    const breathe = Math.sin(time * 3) * 1.5;
    const tilt = frog.angle * 0.22;

    ctx.save();
    ctx.translate(x, y + 30);
    ctx.rotate(tilt);
    ctx.translate(0, -30);

    // 그림자
    ellipse(0, 40, 60, 10, 'rgba(0,0,0,0.12)');
    // 뒷다리
    ellipse(-48, 28, 22, 14, '#5cc46a', -0.3);
    ellipse(48, 28, 22, 14, '#5cc46a', 0.3);
    ellipse(-60, 38, 14, 6, '#4aa858');
    ellipse(60, 38, 14, 6, '#4aa858');
    // 몸
    const bw = 58 + bellyFill * 14 + gulp * 4 + burp * 6;
    const bh = 46 + bellyFill * 8 + breathe + gulp * 3;
    ellipse(0, 8, bw, bh, '#6fd27c');
    // 배
    ellipse(0, 20, bw * 0.62, bh * 0.62, '#e9f9c8');
    if (bellyFill > 0) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 20, bw * 0.62, bh * 0.62, 0, 0, Math.PI * 2); ctx.clip();
      const fillTop = 20 + bh * 0.62 - bellyFill * bh * 1.24;
      ctx.fillStyle = 'rgba(255,190,120,0.45)';
      ctx.fillRect(-bw, fillTop, bw * 2, bh * 2);
      ctx.restore();
    }
    // 앞발
    ellipse(-28, 44, 13, 7, '#5cc46a');
    ellipse(28, 44, 13, 7, '#5cc46a');

    // 눈 (눈은 조준 방향을 바라봐요)
    const look = { x: Math.sin(frog.angle) * 5, y: -Math.cos(frog.angle) * 4 };
    for (const s of [-1, 1]) {
      const ex = s * 27, ey = -36;
      circle(ex, ey, 21, '#6fd27c');
      if (frog.stungT > 0) {
        // X 눈
        ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex - 7, ey - 7); ctx.lineTo(ex + 7, ey + 7); ctx.moveTo(ex + 7, ey - 7); ctx.lineTo(ex - 7, ey + 7); ctx.stroke();
      } else if (frog.blinking > 0 || state === 'over') {
        ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, ey + 2, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else {
        circle(ex, ey, 15, '#ffffff');
        circle(ex + look.x, ey + look.y, 9, '#2b2b2b');
        circle(ex + look.x - 3, ey + look.y - 3, 3.2, '#ffffff');
      }
    }
    // 볼터치
    ellipse(-38, 2, 10, 6, 'rgba(255,120,150,0.55)');
    ellipse(38, 2, 10, 6, 'rgba(255,120,150,0.55)');

    // 입
    if (frog.stungT > 0) {
      // 퉁퉁 부은 입술
      const puff = 1 + Math.sin(time * 18) * 0.05;
      ellipse(0, -14, 20 * puff, 11 * puff, '#ff6b81');
      ellipse(0, -14, 12, 3, '#c9405a');
      // 눈물
      circle(-36, -18 + ((time * 40) % 20), 3.5, '#7fd3ff');
      circle(36, -18 + ((time * 40 + 10) % 20), 3.5, '#7fd3ff');
    } else if (tongue.state !== 'idle' || burp > 0) {
      ellipse(0, -16, 12 + burp * 8, 8 + burp * 8, '#8a2f45');
    } else if (state === 'over') {
      ctx.strokeStyle = '#2b5f33'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, -6, 8, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    } else {
      ctx.strokeStyle = '#2b5f33'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-7, -20, 7, 0.1 * Math.PI, 0.9 * Math.PI); ctx.arc(7, -20, 7, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    }
    ctx.restore();

    // 잠든 Z (배고픔으로 게임오버)
    if (state === 'over' && overReason.indexOf('잠') >= 0) {
      for (let i = 0; i < 3; i++) {
        const k = (time * 0.6 + i / 3) % 1;
        text('z', x + 40 + k * 30, y - 60 - k * 50, 14 + k * 14, `rgba(80,100,160,${1 - k})`);
      }
    }
  }

  function drawAim() {
    if (state !== 'play' || tongue.state !== 'idle') return;
    const m = mouth();
    ctx.save();
    ctx.setLineDash([4, 9]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,107,129,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m.x + Math.sin(frog.angle) * 30, m.y - Math.cos(frog.angle) * 30);
    ctx.lineTo(m.x + Math.sin(frog.angle) * 130, m.y - Math.cos(frog.angle) * 130);
    ctx.stroke();
    ctx.restore();
  }

  function drawTongue() {
    if (tongue.state === 'idle') return;
    const m = mouth();
    const tip = tongueTip();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e8506e';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = '#ff7f98';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    circle(tip.x, tip.y, 10, '#ff7f98');
    circle(tip.x - 3, tip.y - 3, 3, 'rgba(255,255,255,0.7)');
  }

  // ---------- 벌레 그리기 ----------
  function drawBug(b) {
    const flap = Math.sin(b.t * 40) * 0.5 + 0.5;
    const dir = b.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(dir, 1);
    if (b.type === 'fly') {
      ellipse(-3, -10, 8, 11 * (0.5 + flap * 0.5), 'rgba(220,240,255,0.85)', -0.4);
      ellipse(4, -10, 8, 11 * (0.5 + flap * 0.5), 'rgba(220,240,255,0.85)', 0.4);
      circle(0, 0, 11, '#4b4f63');
      circle(6, -3, 4.5, '#ffffff'); circle(7, -3, 2.4, '#111');
      circle(-1, -3, 4.5, '#ffffff'); circle(0, -3, 2.4, '#111');
      ellipse(3, 5, 3, 1.5, 'rgba(255,150,170,0.8)');
    } else if (b.type === 'firefly') {
      const glow = 0.5 + Math.sin(b.t * 8) * 0.25;
      circle(-6, 2, 20, `rgba(255,230,90,${0.35 * glow})`);
      ellipse(-2, -9, 7, 10 * (0.5 + flap * 0.5), 'rgba(255,255,230,0.85)', -0.4);
      ellipse(4, -9, 7, 10 * (0.5 + flap * 0.5), 'rgba(255,255,230,0.85)', 0.4);
      circle(-7, 2, 7, '#fff07a');
      circle(2, 0, 8, '#8a6d3b');
      circle(6, -2, 3.6, '#fff'); circle(7, -2, 1.8, '#111');
      // 반짝이
      ctx.fillStyle = '#fff6b0';
      ctx.beginPath(); ctx.arc(-14, -12, 2, 0, Math.PI * 2); ctx.fill();
    } else if (b.type === 'heart') {
      ellipse(0, 1, 12, 11, '#ff6f9c');
      ctx.strokeStyle = '#7a2f4b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-1, -9); ctx.lineTo(-1, 11); ctx.stroke();
      drawHeartShape(-6, 2, 3.4, '#ffe0ea');
      drawHeartShape(5, 4, 3, '#ffe0ea');
      circle(10, -2, 6, '#3a2a35');
      circle(12, -4, 2.2, '#fff');
    } else if (b.type === 'bee') {
      ellipse(-4, -13, 8, 11 * (0.5 + flap * 0.5), 'rgba(230,245,255,0.9)', -0.4);
      ellipse(4, -13, 8, 11 * (0.5 + flap * 0.5), 'rgba(230,245,255,0.9)', 0.4);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#ffcf33'; ctx.fillRect(-16, -12, 32, 24);
      ctx.fillStyle = '#3a2f2f';
      ctx.fillRect(-9, -12, 5, 24); ctx.fillRect(0, -12, 5, 24);
      ctx.restore();
      // 침
      ctx.fillStyle = '#3a2f2f';
      ctx.beginPath(); ctx.moveTo(-15, -3); ctx.lineTo(-24, 0); ctx.lineTo(-15, 3); ctx.fill();
      // 화난 눈
      circle(10, -2, 4.5, '#fff'); circle(11, -1.5, 2.3, '#111');
      ctx.strokeStyle = '#3a2f2f'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(5, -9); ctx.lineTo(14, -6); ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeartShape(x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.8, y - s * 0.4, x - s * 0.9, y - s * 1.7, x, y - s * 0.6);
    ctx.bezierCurveTo(x + s * 0.9, y - s * 1.7, x + s * 1.8, y - s * 0.4, x, y + s * 0.9);
    ctx.fill();
  }

  function drawBubbles() {
    for (const bb of bubbles) {
      const a = Math.min(1, bb.life);
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(bb.x - bb.r * 0.3, bb.y - bb.r * 0.3, bb.r * 0.1, bb.x, bb.y, bb.r);
      g.addColorStop(0, 'rgba(255,255,255,0.15)');
      g.addColorStop(0.8, 'rgba(180,240,255,0.25)');
      g.addColorStop(1, 'rgba(140,220,255,0.6)');
      circle(bb.x, bb.y, bb.r, g);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2); ctx.stroke();
      ellipse(bb.x - bb.r * 0.4, bb.y - bb.r * 0.45, bb.r * 0.18, bb.r * 0.1, 'rgba(255,255,255,0.8)', -0.6);
      ctx.restore();
    }
  }

  function drawEffects() {
    for (const s of sparks) { ctx.globalAlpha = Math.max(0, s.life * 1.5); circle(s.x, s.y, s.r, s.color); }
    ctx.globalAlpha = 1;
    for (const t of texts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.6));
      const pop = 1 + Math.max(0, t.life - 0.8) * 1.5;
      text(t.text, t.x, t.y, t.size * pop, t.color, 'center', 'rgba(60,40,60,0.75)');
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 화면 UI ----------
  const ui = { sound: null, retry: null, revive: null, privacy: null };

  function drawSoundButton() {
    const r = { x: W - 54, y: 14 + safeTop, w: 40, h: 40 };
    ui.sound = r;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    rrect(r.x, r.y, r.w, r.h, 12); ctx.fill();
    const cx = r.x + 17, cy = r.y + 20;
    ctx.fillStyle = '#5a6b8c';
    ctx.beginPath(); ctx.moveTo(cx - 8, cy - 5); ctx.lineTo(cx - 3, cy - 5); ctx.lineTo(cx + 3, cy - 11); ctx.lineTo(cx + 3, cy + 11); ctx.lineTo(cx - 3, cy + 5); ctx.lineTo(cx - 8, cy + 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a6b8c'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    if (Sound.on) {
      ctx.beginPath(); ctx.arc(cx + 5, cy, 6, -0.9, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 5, cy, 11, -0.9, 0.9); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(cx + 8, cy - 6); ctx.lineTo(cx + 18, cy + 6); ctx.moveTo(cx + 18, cy - 6); ctx.lineTo(cx + 8, cy + 6); ctx.stroke();
    }
  }

  function drawHUD() {
    const top = 14 + safeTop;
    // 하트
    for (let i = 0; i < 3; i++) {
      drawHeartShape(28 + i * 30, top + 22, 9, i < hearts ? '#ff5d7e' : 'rgba(120,120,140,0.3)');
    }
    // 점수
    text(String(score), W / 2, top + 24, 40, '#ffffff', 'center', '#5a4a6b');
    if (combo >= 2) text(`콤보 ${combo}` + (mult() > 1 ? `  x${mult()}` : ''), W / 2, top + 58, 16, '#7b5cff', 'center', '#ffffff');

    // 배고픔 게이지
    const bx = 20, by = top + 78, bw = W - 40, bh = 14;
    // 해님·구름 위에서도 읽히도록 반투명 바탕을 깔아요.
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; rrect(bx - 8, by - 7, bw + 16, bh + 30, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; rrect(bx, by, bw, bh, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(107,91,123,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
    const hp = hunger / 100;
    ctx.fillStyle = hp > 0.5 ? '#7ed957' : hp > 0.25 ? '#ffc23d' : '#ff6b6b';
    if (hp > 0) { rrect(bx + 2, by + 2, Math.max(10, (bw - 4) * hp), bh - 4, 5); ctx.fill(); }
    text('배고픔', bx + 6, by + bh + 12, 12, '#5a4a6b', 'left', null, '800');
    text('Lv.' + (level + 1), bx + bw - 4, by + bh + 12, 12, '#5a4a6b', 'right', null, '800');
    if (state === 'play' && hp < 0.25 && Math.sin(time * 10) > 0) text('배고파요!', W / 2, by + bh + 12, 13, '#ff5d5d', 'center', '#fff', '800');

    // 트림 게이지 (개구리 아래)
    const gy = frog.y + 86;
    const dotW = 18;
    const total = BELLY_MAX * dotW;
    for (let i = 0; i < BELLY_MAX; i++) {
      const filled = i < belly;
      circle(W / 2 - total / 2 + dotW / 2 + i * dotW, gy, 6, filled ? '#ffb86b' : 'rgba(255,255,255,0.55)');
    }
    text('트림 게이지', W / 2, gy + 18, 12, 'rgba(40,70,90,0.75)', 'center', null, '700');
  }

  function drawTitle() {
    const cy = H * 0.3 + safeTop;
    const bob = Math.sin(time * 2) * 6;
    text('꺼억!', W / 2, cy - 40 + bob, 68, '#ffdc5e', 'center', '#5a4a6b');
    text('개구리', W / 2, cy + 30 + bob, 54, '#6fd27c', 'center', '#2f5d3a');

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    rrect(40, cy + 80, W - 80, 136, 20); ctx.fill();
    const rows = [
      ['fly', '파리', '+1점'],
      ['firefly', '반딧불', '+5점'],
      ['bee', '벌', '먹으면 따끔!'],
    ];
    rows.forEach(([type, name, desc], i) => {
      const y = cy + 106 + i * 38;
      drawBug({ type, x: 86, y, vx: 1, t: time + i, r: 12 });
      text(name, 118, y, 17, '#5a4a6b', 'left', null, '800');
      text(desc, W - 64, y, 16, type === 'bee' ? '#e8434b' : '#7b5cff', 'right', null, '800');
    });
    text('배가 꽉 차면 꺼억~ 트림 방울이 벌레를 싹!', W / 2, cy + 238, 14, '#4a6b7b', 'center', 'rgba(255,255,255,0.9)', '700');

    const a = 0.6 + Math.sin(time * 4) * 0.4;
    ctx.globalAlpha = a;
    text('탭해서 시작', W / 2, frog.y - 120, 26, '#ffffff', 'center', '#e8506e');
    ctx.globalAlpha = 1;
    if (best > 0) text('최고 점수 ' + best, W / 2, frog.y - 86, 15, '#6b5b7b', 'center', 'rgba(255,255,255,0.9)', '700');
  }

  function drawGameOver() {
    const t = Math.min(1, overT * 3);
    ctx.fillStyle = `rgba(50,40,70,${0.35 * t})`;
    ctx.fillRect(0, 0, W, H);
    const pw = W - 60, ph = 300;
    const px = 30, py = H * 0.18 + safeTop + (1 - t) * 40;
    ctx.globalAlpha = t;
    ctx.fillStyle = '#fffaf2';
    rrect(px, py, pw, ph, 26); ctx.fill();
    ctx.strokeStyle = '#ffd1dc'; ctx.lineWidth = 4; ctx.stroke();
    text('게임 오버', W / 2, py + 42, 32, '#e8506e', 'center');
    text(overReason, W / 2, py + 80, 15, '#7a6a8a', 'center', null, '700');
    text(String(score), W / 2, py + 132, 56, '#5a4a6b', 'center');
    text(newBest ? '새 최고 기록!' : '최고 ' + best, W / 2, py + 176, 16, newBest ? '#f5a623' : '#8a7a9a', 'center', null, '800');
    text('최대 콤보 ' + bestCombo, W / 2, py + 200, 14, '#8a7a9a', 'center', null, '700');

    // 부활 버튼이 있으면 두 버튼을 패널 안에 나란히 (작은 화면에서 개구리와 겹치지 않게)
    const canRevive = !revived && window.Ads && window.Ads.rewardedAvailable();
    const bh = 52, by = py + ph - bh - 26;
    ui.revive = null;
    if (canRevive) {
      const gap = 12, bw2 = (pw - 48 - gap) / 2, bx = px + 24;
      ui.retry = { x: bx, y: by, w: bw2, h: bh };
      ui.revive = { x: bx + bw2 + gap, y: by, w: bw2, h: bh };
      ctx.fillStyle = '#6fd27c'; rrect(ui.retry.x, by, bw2, bh, 26); ctx.fill();
      text('다시 하기', ui.retry.x + bw2 / 2, by + bh / 2, 19, '#ffffff', 'center', '#3f9550');
      ctx.fillStyle = '#ffc23d'; rrect(ui.revive.x, by, bw2, bh, 26); ctx.fill();
      text('광고 보고 부활', ui.revive.x + bw2 / 2, by + bh / 2, 16, '#ffffff', 'center', '#c98a00');
    } else {
      const bw = 180;
      ui.retry = { x: W / 2 - bw / 2, y: by, w: bw, h: bh };
      ctx.fillStyle = '#6fd27c'; rrect(ui.retry.x, by, bw, bh, 26); ctx.fill();
      text('다시 하기', W / 2, by + bh / 2, 22, '#ffffff', 'center', '#3f9550');
    }
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(50,40,70,0.4)';
    ctx.fillRect(0, 0, W, H);
    text('잠깐 쉬는 중', W / 2, H * 0.4, 34, '#ffffff', 'center', '#5a4a6b');
    text('탭해서 계속', W / 2, H * 0.4 + 46, 20, '#ffffff', 'center', '#5a4a6b');
  }

  function render() {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.save();
    if (shakeT > 0) ctx.translate(rand(-6, 6) * shakeT * 3, rand(-6, 6) * shakeT * 3);
    drawBackground();
    drawAim();
    for (const b of bugs) drawBug(b);
    drawTongue();
    drawFrog();
    drawBubbles();
    drawEffects();
    ctx.restore();
    if (flashT > 0) { ctx.fillStyle = `rgba(255,80,90,${flashT})`; ctx.fillRect(0, 0, W, H); }

    if (state === 'title') drawTitle();
    ui.privacy = null;
    if (state === 'title' && window.Ads && window.Ads.privacyOptionsRequired && window.Ads.privacyOptionsRequired()) {
      // 유럽 등: 광고 동의를 다시 고르는 버튼 (Google 요구)
      ui.privacy = { x: 14, y: 14 + safeTop, w: 118, h: 36 };
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; rrect(ui.privacy.x, ui.privacy.y, ui.privacy.w, ui.privacy.h, 18); ctx.fill();
      text('개인정보 선택', ui.privacy.x + ui.privacy.w / 2, ui.privacy.y + 18, 14, '#5a4a6b', 'center', null, '800');
    }
    if (state === 'play' || state === 'over') drawHUD();
    if (state === 'over') drawGameOver();
    if (paused) drawPaused();
    drawSoundButton();
  }

  // ---------- 입력 ----------
  function inRect(p, r) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    Sound.init();
    const rect = canvas.getBoundingClientRect();
    const p = { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
    if (window.Ads && window.Ads.busy) return; // 광고가 떠 있는 동안은 입력을 받지 않아요
    if (state === 'title' && inRect(p, ui.privacy)) { window.Ads.showPrivacyOptions(); return; }
    if (inRect(p, ui.sound)) {
      Sound.on = !Sound.on;
      store.set('bf_sound', Sound.on);
      return;
    }
    if (paused) { paused = false; last = performance.now(); return; }
    if (state === 'title') { resetGame(); return; }
    if (state === 'play') { fireTongue(); return; }
    if (state === 'over' && overT > 0.6) {
      if (inRect(p, ui.revive)) { revive(); return; }
      if (inRect(p, ui.retry)) { retry(); }
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    if (window.Ads && window.Ads.busy) return;
    Sound.init();
    if (paused) { paused = false; return; }
    if (state === 'title') resetGame();
    else if (state === 'play') fireTongue();
    else if (state === 'over' && overT > 0.6) retry();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'play') paused = true;
    // 합성 소리 장치도 백그라운드에서 쉬었다가 돌아오면 다시 켜요
    if (Sound.ac) { try { const pr = document.hidden ? Sound.ac.suspend() : Sound.ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* 무시 */ } }
  });
  window.addEventListener('resize', resize);

  // ---------- 루프 ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // 광고가 떠 있는 동안에는 게임 시간이 흐르지 않아요
    if (!paused && !(window.Ads && window.Ads.busy)) update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resize();
  if (window.Ads) window.Ads.init();
  requestAnimationFrame(loop);

  // 테스트용 (자동 검사에서 사용)
  window.__burpy = {
    get state() { return state; }, get score() { return score; }, get hearts() { return hearts; },
    get belly() { return belly; }, get bugs() { return bugs.length; },
    debug() { return { angle: frog.angle, idle: tongue.state === 'idle', m: mouth(), bugs: bugs.map((b) => ({ x: b.x, y: b.y, vx: b.vx, type: b.type, caught: b.caught })), playTime, hunger }; },
    tap() { if (state === 'title') resetGame(); else if (state === 'play') fireTongue(); else if (state === 'over') resetGame(); },
  };
})();

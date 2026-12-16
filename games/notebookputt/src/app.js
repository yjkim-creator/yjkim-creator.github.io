// 공책 골프 화면. 지키는 약속:
// 1) localStorage는 try/catch로 감싼다. 2) window.appFlush는 앱이 가려질 때 저장한다.
// 3) window.appBack은 뒤로 갈 화면이 있으면 처리하고 true를 돌려준다.
// 4) 주소가 #shot=번호이면 그 번호의 대표 화면을 그린다(스토어 스크린샷용).
(function () {
  const KEY = 'notebook-putt-v1';
  const L = Logic;
  const shotMatch = /#shot=(\d+)/.exec(location.hash);
  const SHOT = shotMatch ? Number(shotMatch[1]) : 0;
  const ko = /^ko\b/i.test(navigator.language || '');

  const TEXT = ko ? {
    daily: '오늘의 6홀', ladder: '계단 코스', hole: '홀', par: '파', strokes: '타수', floor: '층',
    hint: '화면 어디서든 끌어서 겨냥하고, 놓으면 칩니다', water: '퐁당! 1타 벌점, 친 자리에서 다시',
    next: '다음 홀', nextFloor: '다음 층', result: '스코어카드 보기', records: '기록', close: '닫기',
    roundDone: '오늘 라운드 끝', tomorrow: '내일은 새 코스 6홀이 그려집니다', goLadder: '계단 코스 치기',
    total: '합계', rounds: '라운드', aces: '홀인원', best: '최고 성적', ladderBest: '계단 최고', streakDays: '이어진 날',
    shots: (n) => `${n}타`, underPar: (n) => `파 이하 ${n}홀`, legend: ['파보다 적게', '파', '파보다 많이'], floorN: (n) => `${n}층`, pickup: '공을 집어 들었어요', sound: '소리', months: (y, m) => `${y}년 ${m}월`,
    days: ['일', '월', '화', '수', '목', '금', '토'], prev: '이전 달', nextMonth: '다음 달',
    names: { ace: '홀인원!', eagle: '이글!', birdie: '버디!', par: '파', bogey: '보기', double: '더블 보기', over: '오버', pickup: '다음엔 꼭' },
    milestone: (n) => `🎉 ${n}층 돌파!`, toMilestone: (next, left) => `다음 이정표 ${next}층까지 ${left}층`,
    newBestRound: (prev) => `🎉 새 최고 라운드! (지난 최고 ${prev})`, sameBest: '지난 최고 기록과 같아요', toBest: (prev, n) => `지난 최고 ${prev}까지 ${n}타`,
    tour: '공책 투어', short: ['오늘 6홀', '계단', '투어'], map: '지도', tourMap: '투어 지도', bookN: (n) => `${n}권`, holeOf: (n) => `${n}번 홀`,
    books: [
      { name: '연습장', tip: '기본 코스로 손을 풀어요.' },
      { name: '모래 공책', tip: '모래밭에 들어가면 공이 금방 멈춰요.' },
      { name: '연못 공책', tip: '물웅덩이가 많아요. 퐁당 조심!' },
      { name: '수정테이프 공책', tip: '하얀 수정테이프 위에서는 공이 멀리 미끄러져요.' },
      { name: '비탈 공책', tip: '주황 화살표 칸은 공을 화살표 쪽으로 밀어요.' },
    ],
    locked: (n) => `별 ${n}개를 모으면 열려요`, starsAll: (a, b) => `별 ${a} / ${b}`, replay: '↻ 이 홀 다시',
    sticker: (name) => `🎉 ${name} 완주! 스티커를 받았어요`, opened: (name) => `📖 ${name}이 열렸어요`, newBall: (name) => `새 공을 얻었어요: ${name}`,
    starBest: (n) => `이 홀 최고 별 ${n}개`, balls: '공 모음', stickers: '스티커', tourStars: '투어 별', inUse: '쓰는 중',
    ballNames: { basic: '기본 공', eraser: '지우개', button: '단추', marble: '구슬', tennis: '테니스공', smile: '스마일', melon: '수박', gold: '금빛 공', star: '별 공', rainbow: '무지개', basket: '농구공', donut: '도넛' },
    need: { stars: (n) => `별 ${n}개`, aces: (n) => `홀인원 ${n}번`, rounds: (n) => `오늘의 코스 ${n}번`, floor: (n) => `계단 ${n}층` },
  } : {
    daily: "Today's 6", ladder: 'Ladder', hole: 'Hole', par: 'Par', strokes: 'Strokes', floor: 'Floor',
    hint: 'Drag anywhere to aim, release to putt', water: 'Splash! +1 penalty, replay from your spot',
    next: 'Next hole', nextFloor: 'Next floor', result: 'See scorecard', records: 'Records', close: 'Close',
    roundDone: "Today's round is in", tomorrow: 'Six new holes get drawn tomorrow', goLadder: 'Play the ladder',
    total: 'Total', rounds: 'Rounds', aces: 'Aces', best: 'Best round', ladderBest: 'Ladder best', streakDays: 'Days in a row',
    shots: (n) => `${n} ${n === 1 ? 'stroke' : 'strokes'}`, underPar: (n) => `${n} at or under par`, legend: ['Under par', 'Even', 'Over par'], floorN: (n) => `Floor ${n}`, pickup: 'Ball picked up', sound: 'Sound',
    months: (y, m) => new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' }),
    days: ['S', 'M', 'T', 'W', 'T', 'F', 'S'], prev: 'Previous month', nextMonth: 'Next month',
    names: { ace: 'Hole in one!', eagle: 'Eagle!', birdie: 'Birdie!', par: 'Par', bogey: 'Bogey', double: 'Double bogey', over: 'Over par', pickup: 'Next time' },
    milestone: (n) => `🎉 Floor ${n} cleared!`, toMilestone: (next, left) => `${left} more to floor ${next}`,
    newBestRound: (prev) => `🎉 New best round! (was ${prev})`, sameBest: 'Tied your best round', toBest: (prev, n) => `${n} off your best (${prev})`,
    tour: 'Tour', short: ['Today', 'Ladder', 'Tour'], map: 'Map', tourMap: 'Tour map', bookN: (n) => `Book ${n}`, holeOf: (n) => `Hole ${n}`,
    books: [
      { name: 'Scratch Pad', tip: 'Warm up on simple holes.' },
      { name: 'Sandy Notes', tip: 'Sand stops the ball fast.' },
      { name: 'Pond Notes', tip: 'Lots of puddles. Mind the splash!' },
      { name: 'Correction Tape', tip: 'The ball glides far on white tape.' },
      { name: 'Hillside Notes', tip: 'Orange arrow tiles push the ball their way.' },
    ],
    locked: (n) => `Collect ${n} stars to open`, starsAll: (a, b) => `Stars ${a} / ${b}`, replay: '↻ Replay hole',
    sticker: (name) => `🎉 ${name} complete! Sticker earned`, opened: (name) => `📖 ${name} is open`, newBall: (name) => `New ball: ${name}`,
    starBest: (n) => `Best on this hole: ${n} ★`, balls: 'Balls', stickers: 'Stickers', tourStars: 'Tour stars', inUse: 'In use',
    ballNames: { basic: 'Classic', eraser: 'Eraser', button: 'Button', marble: 'Marble', tennis: 'Tennis', smile: 'Smiley', melon: 'Melon', gold: 'Gold', star: 'Star', rainbow: 'Rainbow', basket: 'Basketball', donut: 'Donut' },
    need: { stars: (n) => `${n} stars`, aces: (n) => `${n} ${n === 1 ? 'ace' : 'aces'}`, rounds: (n) => `${n} daily rounds`, floor: (n) => `Ladder floor ${n}` },
  };
  const BOOK_ICON = ['✏️', '🏖️', '🦆', '⛸️', '⛰️'];
  const STAR_MAX = L.BOOKS.length * L.TOUR_HOLES * 3;
  document.documentElement.lang = ko ? 'ko' : 'en';
  // 스토어 스크린샷은 412px 폭 폰 화면으로 찍힌다. 창 없는 브라우저는 더 넓게 열리므로 그 폭에 맞춘다.
  if (SHOT && innerWidth > 412) document.body.style.width = '412px';

  // ---------- 저장 ----------

  const today = () => (SHOT ? '2026-11-03' : L.dateKey(new Date()));
  function load() {
    try { return L.sanitize(JSON.parse(localStorage.getItem(KEY)), today()); } catch { return L.newState(today()); }
  }
  function save() {
    if (SHOT) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장이 막힌 환경에서도 앱은 돌아간다. */ }
  }

  let state = load();

  // ---------- 소리 ----------

  let audio = null;
  function ctx() {
    if (!state.sound) return null;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      return audio;
    } catch { return null; }
  }
  function tone(freq, to, dur, type, vol, delay) {
    const a = ctx();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, from, to, vol) {
    const a = ctx();
    if (!a) return;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = buf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(from, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(to, a.currentTime + dur);
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    src.connect(f).connect(g).connect(a.destination);
    src.start();
  }
  const sfx = {
    tap: () => tone(1400, 900, 0.04, 'square', 0.03),
    putt: (p) => { noise(0.05, 4000, 1500, 0.25); tone(520 + p * 300, 300, 0.08, 'triangle', 0.12); },
    wall: (s) => tone(180 + Math.min(s, 15) * 14, 120, 0.07, 'triangle', Math.min(0.18, 0.03 + s * 0.012)),
    bumper: () => { tone(620, 980, 0.12, 'sine', 0.14); tone(930, 1400, 0.1, 'sine', 0.05, 0.02); },
    water: () => { noise(0.45, 2200, 200, 0.35); tone(400, 90, 0.3, 'sine', 0.1); },
    cup: () => { tone(320, 110, 0.14, 'sine', 0.2); tone(784, 784, 0.18, 'triangle', 0.09, 0.16); tone(1047, 1047, 0.3, 'triangle', 0.09, 0.26); },
    ace: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.08, 0.15 + i * 0.08)),
    star: (i) => tone(880 + (i || 0) * 220, 1320 + (i || 0) * 220, 0.16, 'triangle', 0.08),
    unlock: () => [659, 880, 1175].forEach((f, i) => tone(f, f, 0.2, 'sine', 0.08, i * 0.09)),
  };

  // ---------- 화면 뼈대 ----------

  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="page">
      <div class="rings" aria-hidden="true"></div>
      <header class="top">
        <div class="tabs" role="tablist">
          <button class="tab" data-mode="daily" role="tab"><span class="long">${TEXT.daily}</span><span class="short">${TEXT.short[0]}</span></button>
          <button class="tab" data-mode="ladder" role="tab"><span class="long">${TEXT.ladder}</span><span class="short">${TEXT.short[1]}</span></button>
          <button class="tab" data-mode="tour" role="tab"><span class="long">${TEXT.tour}</span><span class="short">${TEXT.short[2]}</span></button>
        </div>
        <button class="icon" id="soundBtn" aria-label="${TEXT.sound}"></button>
        <button class="icon" id="recBtn" aria-label="${TEXT.records}">
          <svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2.3"/></svg>
        </button>
      </header>
      <section class="cards">
        <div class="card hole-card"><small id="holeLabel"></small><b id="holeNum"></b></div>
        <div class="card"><small>${TEXT.par}</small><b id="parNum"></b></div>
        <div class="card strokes-card"><small>${TEXT.strokes}</small><div class="dots" id="dots"></div></div>
      </section>
      <div class="mini" id="mini"></div>
      <div class="board" id="board"><canvas id="cv"></canvas><div class="toast" id="toast"></div><button class="mull" id="mullBtn" hidden></button></div>
      <p class="hint" id="hint">${TEXT.hint}</p>
    </div>
    <div class="sheet hidden" id="sheet"></div>
    <div class="records hidden" id="records"></div>`;

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const cv = $('cv');
  const g = cv.getContext('2d');

  // ---------- 진행 ----------

  let hole = L.currentHole(state);
  let ball = null; // 굴러가는 공
  let rest = null; // 멈춘 공 자리
  let shotFrom = null;
  let undoSnap = null; // 마지막 한 타를 되돌릴 자리(홀이 끝나지 않은 타만)
  // 12-02 '다시 치기'(앱 안에서만): 방금 친 한 타를 없던 일로. 하루 무료 3번 + 산 다시 치기.
  const MULL = { ko: '↩ 다시 치기', en: '↩ Retake', ja: '↩ 打ち直し' };
  function mullOn() { return !!(window.kkPacks && Number.isFinite(kkPacks.hintLeft())); }
  function mullPaint() {
    const b = document.getElementById('mullBtn');
    if (!b) return;
    const show = mullOn() && !!undoSnap && !ball;
    b.hidden = !show;
    if (show) b.textContent = `${ko ? MULL.ko : MULL.en} · ${kkPacks.hintLeft()}`;
  }
  if (window.kkPacks) {
    kkPacks.setup({ kind: 'hint', free: 3, unit: { ko: '다시 치기', en: 'retakes', ja: '打ち直し' }, icon: '↩️',
      items: [{ id: 'hint_s', amount: 10 }, { id: 'hint_l', amount: 40, tag: '+33%' }] });
    document.addEventListener('kkpacks', mullPaint);
  }
  let aim = null;
  let trail = [];
  let splash = null;
  let sinking = 0;
  let pendingOut = null;
  let steps = 0;
  let layer = null;
  let cell = 30;
  let recordMonth = null;

  const cur = () => (state.mode === 'ladder' ? state.ladder : state.mode === 'tour' ? state.tour : state.daily);
  function resetBall() {
    const c = cur();
    rest = c.ball ? { ...c.ball } : { x: hole.tee.x, y: hole.tee.y };
    ball = null; trail = []; aim = null; sinking = 0;
  }
  resetBall();

  function setMode(mode) {
    if (state.mode === mode || ball) return;
    sfx.tap();
    state = { ...state, mode };
    undoSnap = null;
    hole = L.currentHole(state);
    resetBall();
    save();
    layout();
    refresh();
    if (mode === 'tour' && !Object.keys(state.tour.stars).length) openMap();
  }

  // ---------- 그리기 ----------

  function layout() {
    const box = board.getBoundingClientRect();
    cell = Math.max(10, Math.floor(Math.min((box.width - 8) / L.W, (box.height - 8) / L.H)));
    const dpr = window.devicePixelRatio || 1;
    cv.style.width = `${cell * L.W}px`;
    cv.style.height = `${cell * L.H}px`;
    cv.width = Math.round(cell * L.W * dpr);
    cv.height = Math.round(cell * L.H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    layer = drawCourse(hole, cell, dpr);
    draw();
  }

  function jitter(seed, i) {
    const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  }

  // 코스는 홀마다 한 번만 그려 두고 매 프레임 복사한다.
  function drawCourse(h, c, dpr) {
    const off = document.createElement('canvas');
    off.width = Math.round(c * L.W * dpr);
    off.height = Math.round(c * L.H * dpr);
    const o = off.getContext('2d');
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    const Wp = c * L.W;
    const Hp = c * L.H;
    o.fillStyle = '#fffdf6';
    o.fillRect(0, 0, Wp, Hp);
    o.strokeStyle = '#d5e2f3';
    o.lineWidth = 1;
    for (let x = 0; x <= L.W * 2; x += 1) { o.beginPath(); o.moveTo((x * c) / 2 + 0.5, 0); o.lineTo((x * c) / 2 + 0.5, Hp); o.globalAlpha = x % 2 ? 0.45 : 1; o.stroke(); }
    for (let y = 0; y <= L.H * 2; y += 1) { o.beginPath(); o.moveTo(0, (y * c) / 2 + 0.5); o.lineTo(Wp, (y * c) / 2 + 0.5); o.globalAlpha = y % 2 ? 0.45 : 1; o.stroke(); }
    o.globalAlpha = 1;

    const T = L.TILE;
    for (let y = 0; y < L.H; y += 1) {
      for (let x = 0; x < L.W; x += 1) {
        const t = L.tileOf(h, x, y);
        const px = x * c;
        const py = y * c;
        if (t === T.WALL) {
          o.fillStyle = '#e9eef7';
          o.fillRect(px, py, c, c);
          o.save();
          o.beginPath(); o.rect(px, py, c, c); o.clip();
          o.strokeStyle = '#4d6da3';
          o.lineWidth = 1.3;
          for (let k = -c; k < c * 2; k += c / 4) { o.beginPath(); o.moveTo(px + k, py + c); o.lineTo(px + k + c, py); o.stroke(); }
          o.restore();
        } else if (t === T.SAND) {
          o.fillStyle = '#f6e3a8';
          o.fillRect(px, py, c, c);
          o.fillStyle = '#c99a2e';
          for (let k = 0; k < 9; k += 1) {
            o.beginPath();
            o.arc(px + (0.5 + jitter(h.seed + x * 31 + y, k) * 0.85) * c, py + (0.5 + jitter(h.seed + y * 17 + x, k + 9) * 0.85) * c, c * 0.04, 0, 7);
            o.fill();
          }
        } else if (t === T.ICE) {
          // 수정테이프: 하얀 띠 위에 옅은 파란 결
          o.fillStyle = '#f7fbff';
          o.fillRect(px, py, c, c);
          o.strokeStyle = '#a9cdee';
          o.lineWidth = 1.4;
          for (let k = 0; k < 2; k += 1) {
            o.beginPath();
            o.moveTo(px + c * (0.2 + k * 0.35), py + c * 0.78);
            o.lineTo(px + c * (0.45 + k * 0.35), py + c * 0.22);
            o.stroke();
          }
        } else if (L.SLOPE_DIR[t]) {
          const [dx, dy] = L.SLOPE_DIR[t];
          o.fillStyle = '#ffeed6';
          o.fillRect(px, py, c, c);
          o.strokeStyle = '#e08a2e';
          o.lineWidth = Math.max(1.6, c * 0.07);
          o.lineCap = 'round';
          o.lineJoin = 'round';
          const cx = px + c / 2;
          const cy = py + c / 2;
          for (const off of [-0.16, 0.14]) {
            const ax = cx + dx * c * off;
            const ay = cy + dy * c * off;
            const s2 = c * 0.18;
            o.beginPath();
            o.moveTo(ax - dx * s2 - dy * s2, ay - dy * s2 + dx * s2);
            o.lineTo(ax, ay);
            o.lineTo(ax - dx * s2 + dy * s2, ay - dy * s2 - dx * s2);
            o.stroke();
          }
        } else if (t === T.WATER) {
          o.fillStyle = '#bfe3f7';
          o.fillRect(px, py, c, c);
          o.strokeStyle = '#3d8fd1';
          o.lineWidth = 1.5;
          for (let row = 0; row < 2; row += 1) {
            o.beginPath();
            const yy = py + c * (0.35 + row * 0.35);
            for (let k = 0; k <= 8; k += 1) {
              const xx = px + c * 0.12 + (k / 8) * c * 0.76;
              const yv = yy + Math.sin(k * 1.6 + row) * c * 0.06;
              if (k) o.lineTo(xx, yv); else o.moveTo(xx, yv);
            }
            o.stroke();
          }
        }
      }
    }

    // 벽과 바닥의 경계를 손으로 그은 볼펜 선처럼 긋는다.
    o.strokeStyle = '#1f2f4d';
    o.lineCap = 'round';
    o.lineWidth = Math.max(2, c * 0.09);
    let n = 0;
    const wall = (x, y) => L.tileOf(h, x, y) === T.WALL;
    for (let y = 0; y < L.H; y += 1) {
      for (let x = 0; x < L.W; x += 1) {
        if (wall(x, y)) continue;
        const edges = [];
        if (wall(x, y - 1)) edges.push([x, y, x + 1, y]);
        if (wall(x, y + 1)) edges.push([x, y + 1, x + 1, y + 1]);
        if (wall(x - 1, y)) edges.push([x, y, x, y + 1]);
        if (wall(x + 1, y)) edges.push([x + 1, y, x + 1, y + 1]);
        for (const [x1, y1, x2, y2] of edges) {
          n += 1;
          const j = c * 0.035;
          o.beginPath();
          o.moveTo(x1 * c + jitter(h.seed, n) * j, y1 * c + jitter(h.seed, n + 1) * j);
          o.quadraticCurveTo(((x1 + x2) / 2) * c + jitter(h.seed, n + 2) * j * 2, ((y1 + y2) / 2) * c + jitter(h.seed, n + 3) * j * 2, x2 * c + jitter(h.seed, n + 4) * j, y2 * c + jitter(h.seed, n + 5) * j);
          o.stroke();
        }
      }
    }

    for (const b of h.bumpers) {
      o.fillStyle = '#ffd9d3';
      o.strokeStyle = '#d9473c';
      o.lineWidth = Math.max(2, c * 0.08);
      o.beginPath(); o.arc(b.x * c, b.y * c, L.BUMPER_R * c, 0, 7); o.fill(); o.stroke();
      o.beginPath(); o.arc(b.x * c, b.y * c, L.BUMPER_R * c * 0.45, 0, 7); o.stroke();
    }

    // 티 자리 표시
    o.strokeStyle = '#d9473c';
    o.lineWidth = 2;
    const tx = h.tee.x * c;
    const ty = h.tee.y * c;
    const s = c * 0.22;
    o.beginPath(); o.moveTo(tx - s, ty - s); o.lineTo(tx + s, ty + s); o.moveTo(tx + s, ty - s); o.lineTo(tx - s, ty + s); o.stroke();

    // 컵
    o.fillStyle = '#1f2f4d';
    o.beginPath(); o.ellipse(h.cup.x * c, h.cup.y * c, L.CUP_R * c, L.CUP_R * c * 0.92, 0, 0, 7); o.fill();
    o.fillStyle = '#0d1628';
    o.beginPath(); o.ellipse(h.cup.x * c, h.cup.y * c + 1, L.CUP_R * c * 0.7, L.CUP_R * c * 0.6, 0, 0, 7); o.fill();
    return off;
  }

  function drawFlag(t) {
    const c = cell;
    const x = hole.cup.x * c + c * 0.05;
    const y = hole.cup.y * c;
    g.strokeStyle = '#1f2f4d';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - c * 1.15); g.stroke();
    const wave = Math.sin(t / 260) * c * 0.06;
    g.fillStyle = '#e2574c';
    g.beginPath();
    g.moveTo(x, y - c * 1.15);
    g.quadraticCurveTo(x + c * 0.35, y - c * 1.05 + wave, x + c * 0.62, y - c * 0.97);
    g.quadraticCurveTo(x + c * 0.3, y - c * 0.88 - wave, x, y - c * 0.72);
    g.closePath();
    g.fill();
  }

  function drawBall(p, scale) {
    const c = cell;
    paintBall(g, p.x * c, p.y * c, L.BALL_R * c * scale, state.balls.sel, Math.max(1.6, c * 0.06));
  }

  // 공 모음: 같은 크기의 동그라미에 무늬만 다르게 그린다(충돌 크기는 모두 같다).
  function paintBall(o, x, y, r, id, lw) {
    const P = Math.PI;
    const circle = (cx, cy, rr) => { o.beginPath(); o.arc(cx, cy, rr, 0, 7); };
    const line = (w, col) => { o.lineWidth = w; o.strokeStyle = col; o.lineCap = 'round'; };
    o.save();
    o.fillStyle = 'rgba(31,47,77,0.18)';
    o.beginPath(); o.ellipse(x + r * 0.25, y + r * 0.35, r, r * 0.8, 0, 0, 7); o.fill();
    const base = { basic: '#ffffff', eraser: '#f6a5b8', button: '#e2574c', tennis: '#d6e84a', smile: '#ffd54a', melon: '#4caf50', star: '#2a3f73', basket: '#e8822e', donut: '#d9a35b', rainbow: '#ffffff' }[id];
    if (id === 'marble') {
      const gr = o.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      gr.addColorStop(0, '#d8f3ff'); gr.addColorStop(1, '#2f7fd1');
      o.fillStyle = gr;
    } else if (id === 'gold') {
      const gr = o.createLinearGradient(x - r, y - r, x + r, y + r);
      gr.addColorStop(0, '#fff3b0'); gr.addColorStop(0.5, '#f0b81c'); gr.addColorStop(1, '#b07800');
      o.fillStyle = gr;
    } else o.fillStyle = base || '#ffffff';
    circle(x, y, r); o.fill();
    o.save();
    circle(x, y, r); o.clip();
    if (id === 'basic') {
      o.fillStyle = '#c9d6ea'; circle(x + r * 0.25, y + r * 0.25, r * 0.35); o.fill();
    } else if (id === 'eraser') {
      o.fillStyle = '#3d6fc4'; o.fillRect(x - r, y - r * 0.28, r * 2, r * 0.56);
    } else if (id === 'button') {
      line(r * 0.1, 'rgba(90,20,20,0.55)'); circle(x, y, r * 0.66); o.stroke();
      o.fillStyle = '#5a1a14';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { circle(x + sx * r * 0.24, y + sy * r * 0.24, r * 0.12); o.fill(); }
    } else if (id === 'marble') {
      line(r * 0.18, 'rgba(255,255,255,0.75)'); o.beginPath(); o.arc(x + r * 0.15, y + r * 0.05, r * 0.55, 0.5, 2.7); o.stroke();
    } else if (id === 'tennis') {
      line(r * 0.16, '#ffffff');
      o.beginPath(); o.arc(x - r * 1.2, y, r * 0.9, -0.9, 0.9); o.stroke();
      o.beginPath(); o.arc(x + r * 1.2, y, r * 0.9, P - 0.9, P + 0.9); o.stroke();
    } else if (id === 'smile') {
      o.fillStyle = '#1f2f4d';
      circle(x - r * 0.3, y - r * 0.2, r * 0.12); o.fill();
      circle(x + r * 0.3, y - r * 0.2, r * 0.12); o.fill();
      line(r * 0.13, '#1f2f4d'); o.beginPath(); o.arc(x, y + r * 0.02, r * 0.45, 0.22 * P, 0.78 * P); o.stroke();
    } else if (id === 'melon') {
      line(r * 0.17, '#1f6e2a');
      for (let k = -2; k <= 2; k += 1) { o.beginPath(); o.moveTo(x + k * r * 0.45, y - r); o.quadraticCurveTo(x + k * r * 0.62, y, x + k * r * 0.45, y + r); o.stroke(); }
    } else if (id === 'gold' || id === 'star') {
      const n = id === 'gold' ? 4 : 5;
      const R = id === 'gold' ? r * 0.36 : r * 0.66;
      const ri = id === 'gold' ? r * 0.1 : r * 0.28;
      const cx = id === 'gold' ? x - r * 0.28 : x;
      const cy = id === 'gold' ? y - r * 0.28 : y + r * 0.04;
      o.fillStyle = id === 'gold' ? '#ffffff' : '#ffd54a';
      o.beginPath();
      for (let k = 0; k < n * 2; k += 1) {
        const a = -P / 2 + (k * P) / n;
        const rr = k % 2 ? ri : R;
        if (k) o.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else o.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      o.closePath(); o.fill();
    } else if (id === 'rainbow') {
      const cols = ['#e2574c', '#f39c34', '#f7d24a', '#5cbf6a', '#3d8fd1', '#8a5bd1'];
      cols.forEach((col, k) => { o.fillStyle = col; o.beginPath(); o.moveTo(x, y); o.arc(x, y, r, (k * P) / 3 - P / 2, ((k + 1) * P) / 3 - P / 2); o.closePath(); o.fill(); });
    } else if (id === 'basket') {
      line(r * 0.1, '#3a2210');
      o.beginPath(); o.moveTo(x - r, y); o.lineTo(x + r, y); o.moveTo(x, y - r); o.lineTo(x, y + r); o.stroke();
      o.beginPath(); o.arc(x - r * 1.05, y, r * 0.75, -1.1, 1.1); o.stroke();
      o.beginPath(); o.arc(x + r * 1.05, y, r * 0.75, P - 1.1, P + 1.1); o.stroke();
    } else if (id === 'donut') {
      o.fillStyle = '#ff8fb5'; circle(x, y, r * 0.8); o.fill();
      const sp = ['#ffffff', '#5cbf6a', '#3d8fd1', '#f7d24a'];
      for (let k = 0; k < 7; k += 1) {
        const a = k * 0.9 + 0.3;
        o.fillStyle = sp[k % 4];
        circle(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.08); o.fill();
      }
      o.fillStyle = '#fffdf6'; circle(x, y, r * 0.26); o.fill();
      line(Math.max(0.8, r * 0.06), '#1f2f4d'); circle(x, y, r * 0.26); o.stroke();
    }
    if (id !== 'basic' && id !== 'gold') { o.fillStyle = 'rgba(255,255,255,0.55)'; circle(x - r * 0.38, y - r * 0.38, r * 0.16); o.fill(); }
    o.restore();
    o.strokeStyle = '#1f2f4d';
    o.lineWidth = lw;
    circle(x, y, r); o.stroke();
    o.restore();
  }

  function aimVector() {
    if (!aim) return null;
    const dx = aim.x - aim.x0;
    const dy = aim.y - aim.y0;
    const len = Math.hypot(dx, dy);
    if (len < 14) return null;
    return { angle: Math.atan2(-dy, -dx), power: Math.min(1, len / (cell * 4.6)) };
  }

  function drawAim(v) {
    const c = cell;
    const p = rest;
    const reach = (1.2 + v.power * 5.2) * c;
    const ux = Math.cos(v.angle);
    const uy = Math.sin(v.angle);
    const hot = v.power > 0.75;
    g.strokeStyle = hot ? '#d9473c' : '#2f5da8';
    g.fillStyle = g.strokeStyle;
    const dots = Math.round(4 + v.power * 9);
    for (let k = 1; k <= dots; k += 1) {
      const d = (k / dots) * reach;
      g.beginPath(); g.arc(p.x * c + ux * d, p.y * c + uy * d, Math.max(1.6, c * 0.07), 0, 7); g.fill();
    }
    const ex = p.x * c + ux * (reach + c * 0.35);
    const ey = p.y * c + uy * (reach + c * 0.35);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(ex - ux * c * 0.4 - uy * c * 0.25, ey - uy * c * 0.4 + ux * c * 0.25);
    g.lineTo(ex, ey);
    g.lineTo(ex - ux * c * 0.4 + uy * c * 0.25, ey - uy * c * 0.4 - ux * c * 0.25);
    g.stroke();
    // 힘 눈금: 공 둘레의 호
    g.strokeStyle = hot ? 'rgba(217,71,60,0.55)' : 'rgba(47,93,168,0.45)';
    g.lineWidth = Math.max(3, c * 0.12);
    g.beginPath();
    g.arc(p.x * c, p.y * c, c * 0.62, v.angle + Math.PI - Math.PI * v.power, v.angle + Math.PI + Math.PI * v.power);
    g.stroke();
  }

  function draw(t) {
    const now = t || 0;
    const c = cell;
    g.clearRect(0, 0, c * L.W, c * L.H);
    if (layer) g.drawImage(layer, 0, 0, c * L.W, c * L.H);

    if (trail.length > 1) {
      g.strokeStyle = 'rgba(47,93,168,0.55)';
      g.lineWidth = Math.max(1.5, c * 0.05);
      g.setLineDash([c * 0.18, c * 0.14]);
      g.beginPath();
      trail.forEach((p, i) => (i ? g.lineTo(p.x * c, p.y * c) : g.moveTo(p.x * c, p.y * c)));
      g.stroke();
      g.setLineDash([]);
    }

    if (splash) {
      const k = Math.min(1, (now - splash.t) / 700);
      g.strokeStyle = `rgba(61,143,209,${1 - k})`;
      g.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        g.beginPath(); g.arc(splash.x * c, splash.y * c, c * (0.2 + k * 0.6 + i * 0.18), 0, 7); g.stroke();
      }
    }

    const p = ball || rest;
    if (!sinking) drawFlag(now);
    if (p && sinking < 1) drawBall(p, 1 - sinking * 0.6);

    if (!ball && !pendingOut && !state.coached && !SHOT && !(state.mode === 'daily' && state.daily.done)) {
      const pulse = (Math.sin(now / 300) + 1) / 2;
      g.strokeStyle = `rgba(217,71,60,${0.25 + pulse * 0.4})`;
      g.lineWidth = 2;
      g.beginPath(); g.arc(rest.x * c, rest.y * c, c * (0.45 + pulse * 0.25), 0, 7); g.stroke();
    }

    const v = aimVector();
    if (v && !ball) drawAim(v);
  }

  // ---------- 진행 루프 ----------

  let lastT = 0;
  let acc = 0;
  function frame(t) {
    const dt = Math.min(0.05, (t - (lastT || t)) / 1000);
    lastT = t;
    if (ball) {
      acc += dt;
      const events = [];
      let result = 'roll';
      while (acc >= 1 / 120 && result === 'roll') {
        acc -= 1 / 120;
        result = L.step(hole, ball, events);
        steps += 1;
        if (steps % 3 === 0) trail.push({ x: ball.x, y: ball.y });
        if (steps >= 120 * 20 && result === 'roll') result = 'stop';
      }
      if (trail.length > 160) trail.splice(0, trail.length - 160);
      let walls = 0;
      for (const e of events) {
        if (e.type === 'bumper') sfx.bumper();
        else if (walls < 2) { sfx.wall(e.speed); walls += 1; }
      }
      if (result !== 'roll') finishShot(result, t);
    }
    if (sinking > 0 && sinking < 1) sinking = Math.min(1, sinking + dt * 4);
    draw(t);
    requestAnimationFrame(frame);
  }

  function finishShot(result, t) {
    const at = { x: ball.x, y: ball.y };
    const outcome = result === 'water' ? { result, x: shotFrom.x, y: shotFrom.y } : { result, x: at.x, y: at.y };
    ball = null;
    acc = 0;
    if (result === 'water') {
      splash = { x: at.x, y: at.y, t };
      sfx.water();
      toast(TEXT.water);
      trail = [];
    }
    if (result === 'cup') { sinking = 0.01; sfx.cup(); if (!SHOT) window.Haptics && Haptics.buzz('good'); }
    const before = JSON.parse(JSON.stringify(state));
    const { state: next, holeOut } = L.applyShot(state, outcome, hole);
    undoSnap = holeOut ? null : { state: before, at: { ...shotFrom } }; // 12-02 다시 치기(앱 안 힌트)
    state = next;
    save();
    rest = { x: outcome.x, y: outcome.y };
    if (result === 'cup') rest = { x: hole.cup.x, y: hole.cup.y };
    if (holeOut) {
      pendingOut = holeOut;
      try { if (window.KKX && KKX.ev) { if (!SHOT) { KKX.ev('play'); if (!holeOut.pickedUp) KKX.ev('clear'); if (!holeOut.pickedUp && holeOut.strokes <= holeOut.par) KKX.ev('par'); if (holeOut.ace) KKX.ev('ace'); if (holeOut.roundDone) KKX.ev('round'); if (state.mode === 'ladder') KKX.best('floor', state.ladder.level - 1); } } } catch (e) { /* 재방문 묶음 */ }
      try { if (window.KKX && KKX.best && holeOut.tour && !SHOT) KKX.best('star', L.tourStars(state)); } catch (e) { /* 재방문 묶음 */ }
      const fresh = L.newBalls(state);
      if (fresh.length) {
        holeOut.newBalls = fresh;
        state = { ...state, balls: { ...state.balls, seen: [...state.balls.seen, ...fresh] } };
        save();
      }
      if (holeOut.ace) { sfx.ace(); if (!SHOT) window.Haptics && Haptics.buzz('big'); }
      setTimeout(() => showHoleOut(holeOut), result === 'cup' ? 650 : 250);
    }
    refresh();
  }

  // ---------- 입력 ----------

  board.addEventListener('pointerdown', (e) => {
    if (ball || pendingOut || !sheet.classList.contains('hidden') || (state.mode === 'daily' && state.daily.done)) return;
    aim = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    try { board.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트에는 포인터가 없을 수 있다. */ }
  });
  board.addEventListener('pointermove', (e) => {
    if (!aim) return;
    aim.x = e.clientX;
    aim.y = e.clientY;
  });
  const release = () => {
    const v = aimVector();
    aim = null;
    if (!v || ball) return;
    shotFrom = { ...rest };
    ball = L.launch(rest, v.angle, v.power);
    steps = 0;
    acc = 0;
    trail = [{ x: rest.x, y: rest.y }];
    splash = null;
    sfx.putt(v.power);
    if (!state.coached) { state = { ...state, coached: true }; $('hint').classList.add('gone'); }
  };
  board.addEventListener('pointerup', release);
  board.addEventListener('pointercancel', () => { aim = null; });

  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode === 'tour' && state.mode === 'tour' && !ball && !pendingOut) { sfx.tap(); openMap(); return; }
    setMode(b.dataset.mode);
  }));
  $('mini').addEventListener('click', () => { if (state.mode === 'tour' && !ball && !pendingOut) { sfx.tap(); openMap(); } });
  $('recBtn').addEventListener('click', () => { sfx.tap(); openRecords(); });
  ['pointerdown', 'mousedown', 'touchstart'].forEach((ev) => $('mullBtn').addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
  $('mullBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!undoSnap || ball || !mullOn()) return;
    if (!kkPacks.useHint()) return;
    state = undoSnap.state;
    rest = { ...undoSnap.at };
    undoSnap = null;
    trail = [];
    sfx.tap();
    save();
    refresh();
  });
  $('soundBtn').addEventListener('click', () => {
    state = { ...state, sound: !state.sound };
    save();
    sfx.tap();
    refresh();
  });

  // ---------- 상단 정보 ----------

  const SPEAKER = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>';
  function refresh() {
    mullPaint();
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.mode));
    $('soundBtn').innerHTML = `${SPEAKER}${state.sound ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
    $('soundBtn').setAttribute('aria-pressed', String(state.sound));
    const c = cur();
    // 결과 카드가 떠 있는 동안에는 상태가 이미 다음 홀(층)로 넘어가 있으므로, 방금 끝낸 홀(층)을 보여 준다.
    const back = pendingOut ? 1 : 0;
    if (state.mode === 'ladder') {
      $('holeLabel').textContent = TEXT.floor;
      $('holeNum').textContent = String(state.ladder.level - back);
    } else if (state.mode === 'tour') {
      const t = pendingOut && pendingOut.tour ? pendingOut.tour : state.tour;
      $('holeLabel').textContent = TEXT.bookN(t.book + 1);
      $('holeNum').innerHTML = `${t.hole + 1}<i>/${L.TOUR_HOLES}</i>`;
    } else {
      $('holeLabel').textContent = TEXT.hole;
      $('holeNum').innerHTML = `${Math.min(state.daily.hole + 1 - back, L.HOLES_PER_DAY)}<i>/${L.HOLES_PER_DAY}</i>`;
    }
    $('parNum').textContent = String(hole.par);
    const strokes = pendingOut ? Math.min(pendingOut.strokes, L.STROKE_CAP) : c.strokes;
    if (pendingOut) $('parNum').textContent = String(pendingOut.par);
    $('dots').innerHTML = Array.from({ length: L.STROKE_CAP }, (_, i) => `<span class="${i < strokes ? 'on' : ''}${i === hole.par - 1 ? ' par' : ''}"></span>`).join('');

    if (state.mode === 'daily') {
      const cells = [];
      for (let i = 0; i < L.HOLES_PER_DAY; i += 1) {
        const s = state.daily.scores[i];
        const p = L.dailyHole(state.daily.date, i).par;
        const cls = s === undefined ? (i === state.daily.hole ? 'now' : '') : L.scoreName(s, p);
        cells.push(`<span class="${cls}">${s === undefined ? '' : Math.min(s, L.STROKE_CAP)}</span>`);
      }
      $('mini').innerHTML = cells.join('');
    } else if (state.mode === 'tour') {
      const t = state.tour;
      const now = pendingOut && pendingOut.tour ? pendingOut.tour.hole : t.hole;
      const cells = [];
      for (let i = 0; i < L.TOUR_HOLES; i += 1) {
        const v = t.stars[L.tourKey(t.book, i)];
        cells.push(`<span class="tstar${i === now ? ' now' : ''}">${v === undefined ? '' : '★'.repeat(v) + '<s>' + '★'.repeat(3 - v) + '</s>'}</span>`);
      }
      $('mini').innerHTML = `${cells.join('')}<button class="mapbtn" type="button" aria-label="${TEXT.tourMap}">📖 ${TEXT.map}</button>`;
    } else {
      $('mini').innerHTML = `<em>${TEXT.ladderBest} ${TEXT.floorN(state.ladder.best)} · ${TEXT.underPar(state.ladder.underPar)}</em>`;
    }
    $('mini').classList.toggle('tourmini', state.mode === 'tour');
    $('hint').classList.toggle('gone', state.coached);
    if (state.mode === 'daily' && state.daily.done && !pendingOut) showRound();
    else if (sheet.dataset.kind === 'round') closeSheet();
    if (sheet.dataset.kind === 'map' && state.mode !== 'tour') closeSheet();
  }

  let toastTimer = 0;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---------- 결과 카드 ----------

  const sheet = $('sheet');
  function openSheet(kind, html) {
    sheet.dataset.kind = kind;
    sheet.innerHTML = `<div class="paper-card">${html}</div>`;
    sheet.classList.remove('hidden');
  }
  function closeSheet() {
    sheet.classList.add('hidden');
    sheet.dataset.kind = '';
  }

  function stamp(name, sub) {
    return `<div class="stamp ${name}"><span>${TEXT.names[name]}</span><small>${sub}</small></div>`;
  }

  function showHoleOut(out) {
    const name = L.scoreName(out.strokes, out.par);
    const sub = out.pickedUp ? TEXT.pickup : `${TEXT.shots(out.strokes)} · ${TEXT.par} ${out.par}`;
    const label = state.mode === 'ladder' ? TEXT.nextFloor : out.roundDone ? TEXT.result : TEXT.next;
    let goal = '';
    if (state.mode === 'ladder') {
      const g = L.ladderGoal(state.ladder.level - 1);
      goal = `<p class="note goal${g.hit ? ' hit' : ''}">${g.hit ? TEXT.milestone(state.ladder.level - 1) : TEXT.toMilestone(g.next, g.left)}</p>`;
      if (g.hit && !out.ace) setTimeout(sfx.ace, 120);
      if (g.hit && !SHOT) window.Haptics && Haptics.buzz('big');
    }
    let extra = '';
    let buttons = `<button class="primary" id="goNext">${label}</button>`;
    if (out.tour) {
      const tt = out.tour;
      extra += `<div class="stars-row" aria-label="${tt.stars} / 3">${[0, 1, 2].map((k) => `<i class="${k < tt.stars ? 'on' : ''}" style="--d:${0.25 + k * 0.18}s">★</i>`).join('')}</div>`;
      if (tt.prev !== null && tt.prev > tt.stars) extra += `<p class="note goal">${TEXT.starBest(tt.prev)}</p>`;
      if (tt.sticker) extra += `<p class="note goal hit">${TEXT.sticker(TEXT.books[tt.book].name)}</p><div class="sticker big b${tt.book}">${BOOK_ICON[tt.book]}</div>`;
      for (const b of tt.opened) extra += `<p class="note goal hit">${TEXT.opened(TEXT.books[b].name)}</p>`;
      buttons = tt.last
        ? `<button class="primary" id="goMap">${TEXT.tourMap}</button><button class="ghost" id="goReplay">${TEXT.replay}</button>`
        : `<button class="primary" id="goNext">${TEXT.next}</button><div class="btn-row"><button class="ghost" id="goReplay">${TEXT.replay}</button><button class="ghost" id="goMap">📖 ${TEXT.map}</button></div>`;
      if (!SHOT) {
        for (let k = 0; k < tt.stars; k += 1) setTimeout(() => sfx.star(k), 250 + k * 180);
        if (tt.sticker || tt.opened.length) setTimeout(sfx.unlock, 250 + tt.stars * 180 + 120);
      }
    }
    if (out.newBalls) {
      extra += out.newBalls.map((id) => `<p class="note goal hit newball"><canvas class="ballprev" data-ball="${id}" width="44" height="44"></canvas>${TEXT.newBall(TEXT.ballNames[id])}</p>`).join('');
      if (!SHOT && !(out.tour && (out.tour.sticker || out.tour.opened.length))) setTimeout(sfx.unlock, 700);
    }
    openSheet('hole', `${stamp(name, sub)}${goal}${extra}${buttons}`);
    paintPreviews(sheet);
    if ($('goNext')) $('goNext').addEventListener('click', () => advance(true));
    if ($('goMap')) $('goMap').addEventListener('click', () => {
      advance(true);
      // 공책을 끝냈으면 다음에 칠 수 있는 공책을 펼쳐 보인다.
      const tt = out.tour;
      let b = tt ? tt.book : undefined;
      if (tt && tt.last && tt.book + 1 < L.BOOKS.length && L.bookOpen(state, tt.book + 1)) b = tt.book + 1;
      openMap(b);
    });
    if ($('goReplay')) $('goReplay').addEventListener('click', () => advance(true, 'replay'));
  }

  // 작은 캔버스(data-ball)에 공 그림을 그린다.
  function paintPreviews(root) {
    root.querySelectorAll('canvas[data-ball]').forEach((cvs) => {
      const dpr = window.devicePixelRatio || 1;
      const S = Number(cvs.getAttribute('width')) / 2; // 화면 크기(css px)
      cvs.style.width = `${S}px`;
      cvs.style.height = `${S}px`;
      cvs.width = Math.round(S * dpr);
      cvs.height = Math.round(S * dpr);
      const o = cvs.getContext('2d');
      o.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintBall(o, S / 2, S * 0.47, S * 0.36, cvs.dataset.ball, Math.max(1.2, S * 0.05));
    });
  }

  // byButton: '다음' 단추를 눌렀을 때만 true(뒤로 가기는 false).
  // to: 'replay' 이면 공책 투어에서 방금 친 홀을 다시 친다.
  function advance(byButton, to) {
    if (!pendingOut) return;
    const out = pendingOut;
    sfx.tap();
    pendingOut = null;
    closeSheet();
    if (to === 'replay' && out.tour) {
      state = { ...state, tour: { ...state.tour, book: out.tour.book, hole: out.tour.hole, strokes: 0, ball: null } };
      save();
    }
    hole = L.currentHole(state);
    resetBall();
    layout();
    refresh();
    // 전면 광고는 판이 끝나고 '다음 층' 또는 오늘 코스의 '결과'로 넘어갈 때만. 오늘의 코스 중간 홀 사이·뒤로 가기에서는 띄우지 않는다.
    if (byButton === true && (state.mode === 'ladder' || state.mode === 'tour' || out.roundDone) && window.onestoreAd) window.onestoreAd.atBreak();
  }

  function scorecard(date, scores) {
    let head = '';
    let pars = '';
    let row = '';
    let parTotal = 0;
    for (let i = 0; i < L.HOLES_PER_DAY; i += 1) {
      const p = L.dailyHole(date, i).par;
      parTotal += p;
      const s = scores[i];
      head += `<th>${i + 1}</th>`;
      pars += `<td>${p}</td>`;
      row += `<td><span class="${s === undefined ? '' : L.scoreName(s, p)}">${s === undefined ? '' : s}</span></td>`;
    }
    const total = scores.reduce((a, b) => a + b, 0);
    return `<table class="scorecard"><tr><th></th>${head}<th>${TEXT.total}</th></tr>
      <tr><th>${TEXT.par}</th>${pars}<td>${parTotal}</td></tr>
      <tr class="me"><th>${TEXT.strokes}</th>${row}<td><b>${total || ''}</b></td></tr></table>`;
  }

  const toParText = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);

  function showRound() {
    if (sheet.dataset.kind === 'round') return;
    const d = state.daily;
    const rec = state.history[d.date];
    const toPar = rec ? rec.strokes - rec.par : 0;
    const prev = rec ? L.bestBefore(state.history, d.date) : null;
    const vsBest = prev === null ? '' : toPar < prev ? TEXT.newBestRound(toParText(prev)) : toPar === prev ? TEXT.sameBest : TEXT.toBest(toParText(prev), toPar - prev);
    openSheet('round', `
      <p class="eyebrow">${d.date}</p>
      <h2>${TEXT.roundDone}</h2>
      <div class="big-score">${toParText(toPar)}<small>${rec ? TEXT.shots(rec.strokes) : ''}</small></div>
      ${vsBest ? `<p class="note goal${prev !== null && toPar < prev ? ' hit' : ''}">${vsBest}</p>` : ''}
      ${scorecard(d.date, d.scores)}
      <p class="note">${TEXT.tomorrow} · ${TEXT.streakDays} ${L.streak(state.history, d.date)}</p>
      <button class="primary" id="goLadder">${TEXT.goLadder}</button>
      <button class="ghost" id="goRec">${TEXT.records}</button>
      <button class="ghost" data-rank-open>${/^en/i.test(navigator.language || '') ? '🏆 Leaderboard' : '🏆 전국 랭킹'}</button>`);
    $('goLadder').addEventListener('click', () => setMode('ladder'));
    $('goRec').addEventListener('click', () => { sfx.tap(); openRecords(); });
  }

  // ---------- 공책 투어 지도 ----------

  let mapBook = 0;
  function openMap(book) {
    if (book !== undefined) mapBook = book;
    else mapBook = state.tour.book;
    const b = mapBook;
    const total = L.tourStars(state);
    const open = L.bookOpen(state, b);
    const info = TEXT.books[b];
    let grid = '';
    for (let i = 0; i < L.TOUR_HOLES; i += 1) {
      const can = L.tourHoleOpen(state, b, i);
      const v = state.tour.stars[L.tourKey(b, i)];
      const here = state.tour.book === b && state.tour.hole === i;
      grid += `<button class="th${here ? ' here' : ''}" data-h="${i}" ${can ? '' : 'disabled'}><b>${can ? i + 1 : '🔒'}</b><span>${v === undefined ? '' : '★'.repeat(v) + '<s>' + '★'.repeat(3 - v) + '</s>'}</span></button>`;
    }
    openSheet('map', `
      <p class="eyebrow">${TEXT.tourMap} · ${TEXT.starsAll(total, STAR_MAX)}</p>
      <div class="month book-nav">
        <button class="icon" id="bPrev" aria-label="${TEXT.prev}" ${b === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <h3><span class="bicon">${BOOK_ICON[b]}</span>${TEXT.bookN(b + 1)} ${info.name}</h3>
        <button class="icon" id="bNext" aria-label="${TEXT.nextMonth}" ${b === L.BOOKS.length - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <p class="note book-tip">${open ? info.tip : TEXT.locked(L.BOOK_NEED[b])}</p>
      <div class="tour-grid${open ? '' : ' shut'}">${grid}</div>
      <p class="note book-stars">${TEXT.starsAll(L.tourStars(state, b), L.TOUR_HOLES * 3)}${L.bookDone(state, b) ? ` · ${BOOK_ICON[b]} ${TEXT.stickers}` : ''}</p>
      <button class="ghost" id="mapClose">${TEXT.close}</button>`);
    $('bPrev').addEventListener('click', () => { if (mapBook > 0) { sfx.tap(); openMap(mapBook - 1); } });
    $('bNext').addEventListener('click', () => { if (mapBook < L.BOOKS.length - 1) { sfx.tap(); openMap(mapBook + 1); } });
    $('mapClose').addEventListener('click', () => { sfx.tap(); closeSheet(); });
    sheet.querySelectorAll('.th').forEach((el) => el.addEventListener('click', () => playTour(b, Number(el.dataset.h))));
  }

  function playTour(book, i) {
    if (!L.tourHoleOpen(state, book, i) || ball) return;
    sfx.tap();
    const same = state.tour.book === book && state.tour.hole === i;
    state = { ...state, mode: 'tour', tour: same ? state.tour : { ...state.tour, book, hole: i, strokes: 0, ball: null } };
    undoSnap = null;
    closeSheet();
    hole = L.currentHole(state);
    resetBall();
    save();
    layout();
    refresh();
  }

  // ---------- 기록 ----------

  const records = $('records');
  function openRecords(month) {
    const now = new Date(`${today()}T12:00:00`);
    recordMonth = month || recordMonth || { y: now.getFullYear(), m: now.getMonth() + 1 };
    const { y, m } = recordMonth;
    const first = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    let cells = TEXT.days.map((d) => `<i>${d}</i>`).join('');
    for (let i = 0; i < first; i += 1) cells += '<span></span>';
    for (let d = 1; d <= days; d += 1) {
      const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const rec = state.history[key];
      const isToday = key === today();
      if (rec) {
        const tp = rec.strokes - rec.par;
        cells += `<span class="day done ${tp < 0 ? 'under' : tp === 0 ? 'even' : 'over'}${isToday ? ' today' : ''}" style="--r:${(L.hashString(key) % 17) - 8}deg"><em>${d}</em><b>${toParText(tp)}</b>${rec.aces ? '<s>★</s>' : ''}</span>`;
      } else {
        cells += `<span class="day${isToday ? ' today' : ''}"><em>${d}</em></span>`;
      }
    }
    const st = state.stats;
    records.innerHTML = `
      <div class="rec-head">
        <h2>${TEXT.records}</h2>
        <button class="icon" id="recClose" aria-label="${TEXT.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </div>
      <div class="stats">
        <div><b>${st.rounds}</b><small>${TEXT.rounds}</small></div>
        <div><b>${st.bestToPar === null ? '–' : toParText(st.bestToPar)}</b><small>${TEXT.best}</small></div>
        <div><b>${st.aces}</b><small>${TEXT.aces}</small></div>
        <div><b>${state.ladder.best}</b><small>${TEXT.ladderBest}</small></div>
        <div><b>${L.streak(state.history, today())}</b><small>${TEXT.streakDays}</small></div>
        <div><b>${L.tourStars(state)}</b><small>${TEXT.tourStars}</small></div>
      </div>
      <button class="ghost" data-rank-open style="width:100%;margin:6px 0 10px">${/^en/i.test(navigator.language || '') ? '🏆 Leaderboard' : '🏆 전국 랭킹'}</button>
      <div class="month">
        <button class="icon" id="mPrev" aria-label="${TEXT.prev}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
        <h3>${TEXT.months(y, m)}</h3>
        <button class="icon" id="mNext" aria-label="${TEXT.nextMonth}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
      </div>
      <div class="cal">${cells}</div>
      <p class="legend"><span class="under">●</span> ${TEXT.legend[0]} <span class="even">●</span> ${TEXT.legend[1]} <span class="over">●</span> ${TEXT.legend[2]} <s>★</s> ${TEXT.aces}</p>
      <h3 class="rec-sub">${TEXT.balls}</h3>
      <div class="ballgrid">${L.BALLS.map((bl) => {
        const has = L.ballOpen(state, bl);
        const on = state.balls.sel === bl.id;
        const k = ['stars', 'aces', 'rounds', 'floor'].find((x) => bl[x]);
        const sub = on ? TEXT.inUse : has || !k ? TEXT.ballNames[bl.id] : TEXT.need[k](bl[k]);
        return `<button class="bslot${on ? ' on' : ''}${has ? '' : ' locked'}" data-ball="${bl.id}" ${has ? '' : 'disabled'}><canvas data-ball="${bl.id}" width="64" height="64"></canvas><small>${sub}</small></button>`;
      }).join('')}</div>
      <h3 class="rec-sub">${TEXT.stickers}</h3>
      <div class="stickers">${L.BOOKS.map((_, b) => (L.bookDone(state, b)
        ? `<div class="sticker b${b}" title="${TEXT.books[b].name}">${BOOK_ICON[b]}</div>`
        : '<div class="sticker empty">?</div>')).join('')}</div>`;
    paintPreviews(records);
    records.querySelectorAll('.bslot').forEach((el) => el.addEventListener('click', () => {
      const id = el.dataset.ball;
      if (!L.ballOpen(state, id) || state.balls.sel === id) return;
      sfx.tap();
      state = { ...state, balls: { ...state.balls, sel: id } };
      save();
      const top = records.scrollTop;
      openRecords(recordMonth);
      records.scrollTop = top;
    }));
    records.classList.remove('hidden');
    $('recClose').addEventListener('click', closeRecords);
    $('mPrev').addEventListener('click', () => { sfx.tap(); openRecords(m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }); });
    $('mNext').addEventListener('click', () => { sfx.tap(); openRecords(m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 }); });
  }
  function closeRecords() {
    records.classList.add('hidden');
    recordMonth = null;
  }

  // ---------- 앱 수명 ----------

  window.appFlush = save;
  window.appBack = () => {
    if (!records.classList.contains('hidden')) { closeRecords(); return true; }
    if (pendingOut) { advance(); return true; }
    if (sheet.dataset.kind === 'map') { closeSheet(); return true; }
    if (state.mode === 'ladder' || state.mode === 'tour') { setMode('daily'); return true; }
    return false;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(); return; }
    const d = today();
    if (state.daily.date !== d && !ball) {
      state = L.rollDay(state, d);
      if (state.mode === 'daily') { hole = L.currentHole(state); resetBall(); layout(); }
      refresh();
      save();
    }
  });
  window.addEventListener('resize', () => layout());

  // ---------- 스토어 스크린샷 ----------

  function demoState() {
    const s = L.newState('2026-11-03');
    s.coached = true;
    s.sound = false;
    return s;
  }

  function setupShot(n) {
    state = demoState();
    if (n === 1) {
      state.daily.scores = [3, 2, 4, 3];
      state.daily.hole = 4;
      hole = L.currentHole(state);
      resetBall();
      layout();
      const v = L.botShot(hole, rest);
      const len = (cell * 4.6) * Math.max(0.35, v.power);
      const box = board.getBoundingClientRect();
      aim = { x0: box.left + 50, y0: box.top + 50, x: box.left + 50 - Math.cos(v.angle) * len, y: box.top + 50 - Math.sin(v.angle) * len };
    } else if (n === 2) {
      state.mode = 'ladder';
      state.ladder = { level: 14, strokes: 1, ball: null, best: 14, underPar: 9 };
      hole = L.currentHole(state);
      resetBall();
      layout();
      const v = L.botShot(hole, rest);
      const sim = L.simulate(hole, rest, v.angle, v.power, true);
      trail = sim.path;
      rest = { x: sim.x, y: sim.y };
    } else if (n === 3) {
      state.daily.scores = [3, 2, 4];
      state.daily.hole = 3;
      hole = L.currentHole(state);
      resetBall();
      layout();
      trail = L.simulate(hole, hole.tee, L.botShot(hole, hole.tee).angle, L.botShot(hole, hole.tee).power, true).path;
      rest = { x: hole.cup.x, y: hole.cup.y };
      sinking = 1;
      pendingOut = { strokes: 1, par: hole.par, ace: true, pickedUp: false, roundDone: false };
      // 실제 게임처럼 결과 카드가 뜰 때는 기록이 이미 다음 홀로 넘어가 있다.
      state.daily.scores = [3, 2, 4, 1];
      state.daily.hole = 4;
      showHoleOut(pendingOut);
    } else if (n >= 5 && n <= 8) {
      // 12-16 공책 투어 화면: 5 지도, 6 비탈 공책 홀, 7 홀 결과(별·스티커·새 공), 8 공 모음
      for (let b = 0; b < 4; b += 1) for (let i = 0; i < L.TOUR_HOLES; i += 1) state.tour.stars[L.tourKey(b, i)] = (b * 7 + i) % 5 === 0 ? 2 : 3;
      for (let i = 0; i < 3; i += 1) state.tour.stars[L.tourKey(4, i)] = 3;
      state.stats = { rounds: 9, aces: 3, holes: 120, bestToPar: -2 };
      state.ladder.best = 24;
      state.balls = { sel: n === 6 ? 'marble' : 'tennis', seen: L.BALLS.map((b) => b.id) };
      state.mode = 'tour';
      state.tour.book = n === 6 ? 4 : 3;
      state.tour.hole = n === 6 ? 3 : 8;
      hole = L.currentHole(state);
      resetBall();
      layout();
      if (n === 5) openMap(3);
      else if (n === 6) {
        const v = L.botShot(hole, rest);
        const sim = L.simulate(hole, rest, v.angle, v.power, true);
        trail = sim.path;
        rest = { x: sim.x, y: sim.y };
      } else if (n === 7) {
        rest = { x: hole.cup.x, y: hole.cup.y };
        sinking = 1;
        pendingOut = { strokes: 2, par: hole.par, ace: false, pickedUp: false, roundDone: false, tour: { book: 3, hole: 8, stars: 3, prev: null, last: true, sticker: true, opened: [4] }, newBalls: ['melon'] };
        showHoleOut(pendingOut);
      } else openRecords({ y: 2026, m: 11 });
    } else {
      const base = new Date('2026-11-03T12:00:00');
      for (let i = 0; i <= 26; i += 1) {
        if (i % 7 === 3 || i === 12) continue;
        const d = new Date(base);
        d.setDate(base.getDate() - i);
        const key = L.dateKey(d);
        const r = L.hashString(key);
        state.history[key] = { strokes: 18 + (r % 7) - 3, par: 18, aces: r % 5 === 0 ? 1 : 0 };
      }
      state.stats = { rounds: 22, aces: 5, holes: 190, bestToPar: -3 };
      state.ladder.best = 23;
      hole = L.currentHole(state);
      resetBall();
      layout();
      openRecords({ y: 2026, m: 10 });
    }
    refresh();
    draw(0);
  }

  if (SHOT) {
    requestAnimationFrame(() => setupShot(SHOT));
  } else {
    refresh();
    requestAnimationFrame(() => { layout(); requestAnimationFrame(frame); });
  }
})();

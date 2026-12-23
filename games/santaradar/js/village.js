/* 북극 마을: 착한 아이 측정기, 순록 친구들, 준비 현황 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  const DEER = [
    { name: '번개발', mark: 'bolt', trait: '제일 빠름', color: '#b0703f', acc: '#ffd166', lines: ['번개처럼 슝! 오늘도 1등이야!', '달리기 시합 할래? 내가 이길걸!', '바람보다 빠르게 선물을 배달해 줄게!'] },
    { name: '솜뭉치', mark: 'fluff', trait: '털이 폭신', color: '#d9b48a', acc: '#ff9ecb', lines: ['쓰다듬어 줘서 고마워! 폭신폭신~', '추운 날엔 내 옆에 붙어\u00a0있으면 따뜻해!', '내 털은 눈보다 부드러워!'] },
    { name: '반짝별', mark: 'star', trait: '밤길 안내', color: '#9a5a2e', acc: '#7fd3ff', lines: ['내 별 목걸이가 길을 밝혀 줄게', '구름 속에서도 길을 잃지 않아!', '오늘 밤 하늘엔 별이 가득하겠다!'] },
    { name: '콩닥이', mark: 'heart', trait: '겁쟁이 용사', color: '#c28455', acc: '#3fbf7f', lines: ['처, 천둥은 무섭지만... 그래도 갈 거야!', '두근두근! 첫 배달은 늘 떨려!', '너랑 있으면 하나도 안 무서워!'] },
    { name: '눈꽃이', mark: 'flake', trait: '점프 대장', color: '#8c5530', acc: '#ffffff', lines: ['폴짝! 지붕 위도 문제없어!', '높이 뛰면 하늘이 더 가까워져!', '눈꽃처럼 사뿐히 내려앉을게!'] },
    { name: '꿀잠이', mark: 'cap', trait: '낮잠 대장', color: '#a7744a', acc: '#b08cff', lines: ['하암... 5분만 더 잘게...', '배달 끝나면 같이 낮잠 자자!', '꿈속에서도 썰매를 끌었어!'] },
  ];

  const FLY = ['응원 고마워! 하늘 위에서 힘이 불끈 나!', '지금 열심히 썰매 끄는 중이야,\u00a0슝~', '구름 위라서 조금 춥지만 신나!', '다음 굴뚝까지 금방 갈게!'];
  const SLEEP = ['쿨쿨... 배달 다 했어...', '하암, 내년에도 같이 날자!', '당근 먹는 꿈 꾸는 중이야~'];
  const SCAN_MSG = [
    '양치질도 잘하고 인사도 잘하는 최고의 어린이! 산타\u00a0명단에 별표 쾅!',
    '오늘 한 착한 일이 산타 마을까지 소문났어요! 순록들이\u00a0박수\u00a0쳐요.',
    '착한 마음이 반짝반짝! 선물 자루에 이름이 쏙 들어갔어요.',
    '밥도 냠냠, 양치도 쓱쓱! 착한 아이 명단에 쏙 들어갔어요.',
    '동생, 친구와 사이좋게 지내는 멋진 어린이! 산타가 엄지척!',
    '정리정돈 실력이 대단해요! 요정들이 배우고 싶대요.',
  ];

  // ---------- 순록 그림 ----------
  function drawDeer(cv, d, wink) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = 64 * dpr; cv.height = 64 * dpr;
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, 64, 64);
    // 뿔
    c.strokeStyle = '#6b3d1e'; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(22, 20); c.lineTo(16, 6); c.moveTo(18, 12); c.lineTo(11, 10); c.moveTo(17, 9); c.lineTo(20, 3);
    c.moveTo(42, 20); c.lineTo(48, 6); c.moveTo(46, 12); c.lineTo(53, 10); c.moveTo(47, 9); c.lineTo(44, 3);
    c.stroke();
    // 귀
    c.fillStyle = d.color;
    c.beginPath(); c.ellipse(15, 26, 7, 4, -0.5, 0, 6.283); c.ellipse(49, 26, 7, 4, 0.5, 0, 6.283); c.fill();
    // 얼굴
    c.beginPath(); c.ellipse(32, 34, 16, 17, 0, 0, 6.283); c.fill();
    c.fillStyle = '#f3dcc0'; c.beginPath(); c.ellipse(32, 42, 10, 8, 0, 0, 6.283); c.fill();
    // 눈
    c.fillStyle = '#2a1a10';
    if (wink) { c.lineWidth = 2; c.strokeStyle = '#2a1a10'; c.beginPath(); c.moveTo(22, 31); c.lineTo(28, 31); c.moveTo(36, 31); c.lineTo(42, 31); c.stroke(); }
    else { c.beginPath(); c.arc(25, 31, 3, 0, 6.283); c.arc(39, 31, 3, 0, 6.283); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(26, 30, 1, 0, 6.283); c.arc(40, 30, 1, 0, 6.283); c.fill(); }
    // 코 (검은 코)
    c.fillStyle = '#3a2210'; c.beginPath(); c.ellipse(32, 40, 4, 3, 0, 0, 6.283); c.fill();
    // 볼
    c.fillStyle = 'rgba(255,120,140,0.45)'; c.beginPath(); c.arc(20, 39, 3, 0, 6.283); c.arc(44, 39, 3, 0, 6.283); c.fill();
    // 입
    c.strokeStyle = '#3a2210'; c.lineWidth = 1.5; c.beginPath(); c.arc(32, 44, 3, 0.2, Math.PI - 0.2); c.stroke();
    // 목도리 / 장식
    c.fillStyle = d.acc; c.fillRect(19, 51, 26, 5);
    c.beginPath(); c.arc(32, 59, 3.2, 0, 6.283); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 1; c.strokeRect(19, 51, 26, 5);
    drawMark(c, d.mark);
  }

  // 순록마다 다른 표시: 번개 무늬, 솜털, 별 목걸이, 하트, 눈꽃, 수면 모자
  function drawMark(c, m) {
    c.save();
    if (m === 'bolt') {
      c.fillStyle = '#ffd166'; c.strokeStyle = '#a8700c'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(33, 17); c.lineTo(28, 25); c.lineTo(32, 25); c.lineTo(30, 31); c.lineTo(36, 22); c.lineTo(32, 22); c.closePath(); c.fill(); c.stroke();
    } else if (m === 'fluff') {
      c.fillStyle = '#fff8ee';
      for (const [x, y, r] of [[27, 19, 4.5], [32, 16, 5], [37, 19, 4.5], [32, 21, 4]]) { c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); }
    } else if (m === 'star') {
      c.fillStyle = '#ffe66b'; c.strokeStyle = '#c8961a'; c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.4 : 5.4; c.lineTo(32 + Math.cos(a) * r, 59 + Math.sin(a) * r); }
      c.closePath(); c.fill(); c.stroke();
    } else if (m === 'heart') {
      c.fillStyle = '#ff5a7a';
      c.beginPath(); c.moveTo(32, 26); c.bezierCurveTo(26, 22, 27, 17, 32, 20); c.bezierCurveTo(37, 17, 38, 22, 32, 26); c.fill();
      c.fillStyle = '#9fd8ff'; c.beginPath(); c.moveTo(47, 24); c.quadraticCurveTo(50, 29, 47, 31); c.quadraticCurveTo(44, 29, 47, 24); c.fill();
    } else if (m === 'flake') {
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(32 - Math.cos(a) * 5, 21 - Math.sin(a) * 5); c.lineTo(32 + Math.cos(a) * 5, 21 + Math.sin(a) * 5); }
      c.stroke();
    } else if (m === 'cap') {
      c.fillStyle = '#8f6ae0';
      c.beginPath(); c.moveTo(21, 21); c.quadraticCurveTo(30, 4, 46, 8); c.quadraticCurveTo(40, 12, 43, 20); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(47, 9, 3.2, 0, 6.283); c.fill();
      c.fillRect(20, 19, 24, 4);
    }
    c.restore();
  }

  function phaseNow() {
    const now = Clock.now();
    const R = (window.Radar && Radar.route) || Route.scheduleFor(now);
    return Route.stateAt(R, now).phase;
  }
  function deerIntro() {
    const ph = phaseNow();
    if (ph === 'flying') return '지금은 다들 썰매를 끌고 하늘을 나는 중이에요! 눌러서\u00a0응원해\u00a0줘요.';
    if (ph === 'after') return '배달을 마치고 돌아온 순록들이 꿀잠 자는 중이에요. 쉿!';
    return '순록 친구들이 출발을 기다리고 있어요!';
  }
  function initDeer() {
    const box = $('deerList');
    const say = document.createElement('div'); say.className = 'deer-say'; say.id = 'deerSay'; say.setAttribute('role', 'status');
    say.textContent = deerIntro();
    DEER.forEach((d, i) => {
      const b = document.createElement('button'); b.className = 'deer';
      b.setAttribute('aria-label', `${d.name}, ${d.trait}`);
      const cv = document.createElement('canvas'); drawDeer(cv, d, false);
      const nm = document.createElement('div'); nm.className = 'd-name'; nm.textContent = d.name;
      const tr = document.createElement('div'); tr.className = 'd-trait'; tr.textContent = d.trait;
      b.appendChild(cv); b.appendChild(nm); b.appendChild(tr);
      let li = 0;
      b.addEventListener('click', () => {
        b.classList.remove('bounce'); void b.offsetWidth; b.classList.add('bounce');
        drawDeer(cv, d, true); setTimeout(() => drawDeer(cv, d, false), 400);
        const h = document.createElement('span'); h.className = 'heart-pop'; h.innerHTML = App.ic('heart');
        b.appendChild(h); setTimeout(() => h.remove(), 1000);
        say.dataset.talked = '1';
        const ph = phaseNow();
        const pool = ph === 'flying' ? FLY : ph === 'after' ? SLEEP : d.lines;
        say.textContent = `${d.name}: "${pool[(li++ + i) % pool.length]}"`;
        Sound.bell(880 + i * 110);
        App.vibrate(10);
      });
      box.appendChild(b);
    });
    box.parentNode.insertBefore(say, box);
  }

  // ---------- 착한 아이 측정기 ----------
  function initScanner() {
    const sc = $('scanner'), ring = $('scanRing');
    const LEN = 327;
    let raf = 0, t0 = 0, tick = 0, auto = false;
    const DUR = 2400;
    function reset() {
      cancelAnimationFrame(raf); raf = 0;
      sc.classList.remove('scanning');
      ring.style.strokeDashoffset = LEN;
    }
    function run() {
      const f = Math.min(1, (performance.now() - t0) / DUR);
      ring.style.strokeDashoffset = LEN * (1 - f);
      if (performance.now() - tick > 120) { tick = performance.now(); Sound.scanTick(); }
      if (f >= 1) { finish(); return; }
      raf = requestAnimationFrame(run);
    }
    function finish() {
      reset();
      ring.style.strokeDashoffset = 0;
      const score = 92 + Math.floor(Math.random() * 9);
      $('scanScore').textContent = score + '%';
      $('scanMsg').textContent = SCAN_MSG[Math.floor(Math.random() * SCAN_MSG.length)];
      $('scanResult').hidden = false;
      $('scanHint').textContent = '한 번 더 해 볼까요? 꾹 눌러요';
      Sound.success(); App.confetti(50); App.vibrate([30, 40, 30]);
      $('scanResult').scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    sc.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Sound.unlock();
      try { sc.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
      $('scanResult').hidden = true;
      $('scanHint').textContent = '측정 중... 손가락을 떼지 마세요!';
      sc.classList.add('scanning');
      t0 = performance.now(); tick = 0; auto = false;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(run);
    });
    // 키보드나 화면 읽기로 누르면 손을 떼지 않아도 끝까지 재요
    sc.addEventListener('click', (e) => {
      if (e.detail !== 0 || raf) return;
      Sound.unlock();
      $('scanResult').hidden = true;
      $('scanHint').textContent = '측정 중... 조금만 기다려요!';
      sc.classList.add('scanning');
      t0 = performance.now(); tick = 0; auto = true;
      raf = requestAnimationFrame(run);
    });
    const cancel = () => {
      if (!raf || auto) return;
      reset();
      $('scanHint').textContent = '앗, 너무 빨리 뗐어요! 다시 꾹 눌러요';
    };
    sc.addEventListener('pointerup', cancel);
    sc.addEventListener('pointercancel', cancel);
    sc.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---------- 준비 현황 ----------
  function renderPrep() {
    const now = Clock.now();
    const R = (window.Radar && Radar.route) || Route.scheduleFor(now);
    const S = Route.stateAt(R, now);
    const start = Date.UTC(R.year, 9, 25);
    const p = Math.max(0.03, Math.min(1, (now - start) / (R.depart - start)));
    let rows;
    if (S.phase === 'before') {
      rows = [
        ['gift|선물 포장', Math.pow(p, 0.8)],
        ['book|착한 아이 명단 확인', Math.pow(p, 0.5)],
        ['sleigh|썰매 점검', Math.pow(p, 1.2)],
        ['deer|순록 비행 훈련', Math.pow(p, 1.5)],
      ];
    } else if (S.phase === 'flying') {
      rows = [
        ['gift|선물 배달', S.gifts / R.totalGifts],
        ['compass|지나온 길', S.km / R.totalKm],
        ['deer|순록 체력', 1 - 0.7 * (S.km / R.totalKm)],
        ['cookie|산타 배부름', Math.min(1, 0.2 + S.gifts / R.totalGifts)],
      ];
    } else {
      rows = [
        ['gift|선물 배달', 1], ['sleigh|썰매 차고에 넣기', 1], ['bed|순록 꿀잠', 1], ['tree|내년 준비 시작', 0.02],
      ];
    }
    const pt = S.phase === 'before' ? ['clipboard', '북극 마을 준비 현황'] : S.phase === 'flying' ? ['sleigh', '산타 배달 현황'] : ['village', '배달 끝! 북극 마을 소식'];
    $('prepTitle').innerHTML = App.ic(pt[0]) + ' ' + pt[1];
    const box = $('prepList'); box.textContent = '';
    rows.forEach(([label, v]) => {
      const pct = Math.round(Math.max(0, Math.min(1, v)) * 100);
      const row = document.createElement('div'); row.className = 'prep-row';
      const top = document.createElement('div'); top.className = 'prep-top';
      const a = document.createElement('span'); const lp = label.split('|'); a.innerHTML = App.ic(lp[0]) + ' '; a.appendChild(document.createTextNode(lp[1]));
      const b = document.createElement('b'); b.textContent = pct + '%';
      top.appendChild(a); top.appendChild(b);
      const bar = document.createElement('div'); bar.className = 'bar';
      const i = document.createElement('i'); i.style.width = pct + '%';
      bar.appendChild(i);
      row.appendChild(top); row.appendChild(bar);
      box.appendChild(row);
    });
  }

  // 출발·도착처럼 산타 상태가 바뀌면 순록 말도 새로 해요
  let lastPhase = '';
  function refreshSay() {
    const say = $('deerSay'), ph = phaseNow();
    if (ph !== lastPhase) { lastPhase = ph; delete say.dataset.talked; }
    if (!say.dataset.talked) { const t = deerIntro(); if (say.textContent !== t) say.textContent = t; }
  }

  let lastPrep = 0;
  App.register('village', {
    init() { initDeer(); initScanner(); renderPrep(); },
    show() { renderPrep(); refreshSay(); },
    frame(dt, t, cur) { if (cur && t - lastPrep > 1000) { lastPrep = t; renderPrep(); refreshSay(); } },
  });
})();

/* 찌그럭 랩 — screens, HUD, touch + keyboard input, ads bridge */
(function (root) {
  'use strict';
  const doc = root.document;
  const $ = (id) => doc.getElementById(id);
  const { CARS, PAINTS } = root.CarModel;
  const { MAPS } = root.CrashWorld;
  const { Game, SCENARIOS, CHALLENGES, UPGRADES } = root.CrashGame;
  if (root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform()) document.documentElement.classList.add('app');
  const SCREENS = ['menu', 'tests', 'challenges', 'events', 'maps', 'garage', 'settings', 'howto'];

  const won = (n) => '₩' + Math.round(n).toLocaleString('ko-KR');
  const fmt = (n, d) => (n == null || isNaN(n)) ? '-' : (d ? n.toFixed(d) : Math.round(n).toString());

  // scenario pictograms (car = yellow box, obstacle = grey)
  const CARR = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r || 0})"><rect x="-9" y="-5" width="18" height="10" rx="3" fill="#ffcc00" stroke="#000" stroke-width="1.5"/><rect x="2" y="-4" width="4" height="8" rx="1" fill="#1b1d21"/></g>`;
  const ARR = (x1, x2, y) => `<path d="M${x1} ${y}H${x2}" stroke="#ffcc00" stroke-width="2" stroke-dasharray="3 3"/><path d="M${x2} ${y - 4}l5 4-5 4z" fill="#ffcc00"/>`;
  const ICONS = {
    wall: CARR(30, 29) + ARR(42, 70, 29) + '<rect x="96" y="6" width="10" height="46" fill="#8a8f98" stroke="#000"/>',
    offset: CARR(30, 40) + ARR(42, 70, 40) + '<rect x="96" y="4" width="10" height="38" fill="#8a8f98" stroke="#000"/>',
    pole: CARR(30, 29) + ARR(42, 76, 29) + '<circle cx="100" cy="29" r="5" fill="#8a8f98" stroke="#000"/>',
    headon: CARR(26, 29) + ARR(38, 50, 29) + CARR(108, 29, 180) + '<path d="M84 29H70" stroke="#ffcc00" stroke-width="2" stroke-dasharray="3 3"/><path d="M70 25l-5 4 5 4z" fill="#ffcc00"/>',
    tbone: CARR(30, 29) + ARR(42, 74, 29) + '<g transform="translate(100 29) rotate(90)"><rect x="-9" y="-5" width="18" height="10" rx="3" fill="#8a8f98" stroke="#000" stroke-width="1.5"/></g>',
    rear: CARR(30, 29) + ARR(42, 70, 29) + '<rect x="84" y="24" width="18" height="10" rx="3" fill="#8a8f98" stroke="#000" stroke-width="1.5"/>',
    roll: CARR(26, 36) + ARR(38, 56, 36) + '<path d="M62 44 96 26v18z" fill="#8a8f98" stroke="#000"/><path d="M100 18a10 10 0 1 1-2 14" stroke="#ffcc00" stroke-width="2" fill="none"/>',
    drop: '<path d="M30 4h60M84 4v14" stroke="#8a8f98" stroke-width="3"/>' + CARR(84, 26, 20) + '<path d="M84 36v10" stroke="#ffcc00" stroke-width="2" stroke-dasharray="3 3"/><path d="M80 46l4 5 4-5z" fill="#ffcc00"/><path d="M20 54h100" stroke="#8a8f98" stroke-width="3"/>'
  };
  const MAPICON = {
    yard: '<rect x="8" y="40" width="104" height="14" fill="#8a8f98"/><path d="M70 40 96 24v16z" fill="#ffcc00" stroke="#000"/><rect x="14" y="16" width="8" height="24" fill="#5c626c"/>',
    highway: '<path d="M10 54 50 6h20l40 48z" fill="#4a4f58"/><path d="M60 10v6M60 24v8M60 40v10" stroke="#ffcc00" stroke-width="3"/>',
    hills: '<path d="M4 54c20-30 30-30 46-10s28-34 66-24v34z" fill="#8a6a3e" stroke="#000"/><path d="M38 44 58 30v14z" fill="#ffcc00" stroke="#000"/>',
    city: '<rect x="8" y="20" width="16" height="34" fill="#c9c4b8" stroke="#000"/><rect x="28" y="6" width="20" height="48" fill="#8a96a8" stroke="#000"/><rect x="52" y="26" width="18" height="28" fill="#d9b48a" stroke="#000"/><rect x="74" y="14" width="16" height="40" fill="#a9b6a8" stroke="#000"/><rect x="94" y="30" width="18" height="24" fill="#c9c4b8" stroke="#000"/><path d="M4 54h112" stroke="#ffcc00" stroke-width="3"/>',
    mountain: '<path d="M2 56 60 6l58 50z" fill="#4f7a4a" stroke="#000"/><path d="M60 6 48 18l12-2 10 4z" fill="#f2f2f2"/><path d="M20 50c30-8 40-14 56-10s20-12 4-16-30-2-26-10" stroke="#3a3f46" stroke-width="5" fill="none"/>',
    desert: '<path d="M2 56c18-14 34-14 52 0s34-18 64-6v6z" fill="#d9b77a" stroke="#000"/><rect x="74" y="14" width="30" height="24" fill="#a8673f" stroke="#000"/><path d="M28 50V30M28 38h-6v-6M28 34h6v-6" stroke="#4f8a3c" stroke-width="4" fill="none"/>',
    snow: '<path d="M2 56c24-22 40-22 60-6s36-14 56-6v12z" fill="#eef3f8" stroke="#000"/><ellipse cx="74" cy="52" rx="30" ry="4" fill="#a9d3ea"/><path d="M24 40 32 22l8 18zM96 34l6-14 6 14z" fill="#2f5e44" stroke="#000"/>',
    arena: '<ellipse cx="60" cy="38" rx="54" ry="18" fill="#8a7350" stroke="#000" stroke-width="2"/><ellipse cx="60" cy="38" rx="54" ry="18" fill="none" stroke="#ffcc00" stroke-width="4" stroke-dasharray="8 6"/><path d="M6 30C10 10 110 10 114 30" stroke="#3a4250" stroke-width="8" fill="none"/>',
    stunt: '<rect x="2" y="50" width="116" height="6" fill="#8a8f98"/><path d="M8 50 40 32v18z" fill="#ffcc00" stroke="#000"/><rect x="50" y="38" width="22" height="12" rx="2" fill="#2fa36b" stroke="#000"/><path d="M80 32l32 18H80z" fill="#c9c2b4" stroke="#000"/><path d="M40 28c14-16 30-16 42 0" stroke="#fff" stroke-dasharray="3 3" fill="none"/>'
  };
  const EVGROUPS = [
    { id: 'derby', name: '데몰리션 더비', desc: '상대 차를 모두 망가뜨리면 이겨요' },
    { id: 'destroy', name: '파괴 점수', desc: '정해진 시간 동안 피해 금액을 최대한 쌓아요' },
    { id: 'stunt', name: '스턴트 쇼', desc: '점프, 공중제비, 착지로 점수를 모아요' }
  ];

  let game;
  const ui = {
    screen: 'menu', sc: SCENARIOS[0].id, speed: 64, gIdx: 0, gPaint: null, from: 'menu',
    resultsShown: 0, pendingReward: null
  };
  root.CrumpleUI = ui;

  function show(id) {
    for (const s of SCREENS) $(s).classList.toggle('hide', s !== id);
    ui.screen = id;
    refreshCoins();
  }
  function refreshCoins() { doc.querySelectorAll('.cv').forEach(e => { e.textContent = (game.save.coins || 0).toLocaleString('ko-KR'); }); }
  function carName(id) { const c = CARS.find(x => x.id === id); return c ? `${c.name} · ${c.type}` : '-'; }

  // ---------- navigation ----------
  function go(id) {
    game.audio.unlock(); game.audio.click();
    if (id === 'garage') { ui.from = ui.screen; openGarage(); return; }
    if (id === 'tests') buildTests();
    if (id === 'challenges') buildChallenges();
    if (id === 'events') buildEvents();
    if (id === 'maps') buildMaps();
    if (id === 'settings') { buildSettings(); $('sPrivRow').classList.toggle('hide', !(root.DuetAds && root.DuetAds.privacyOptionsRequired())); }
    if (id === 'menu' && game.state === 'menu' && game.player && game.player.spec.id !== game.save.car) game.showcase(game.save.car);
    show(id);
  }
  doc.addEventListener('click', (e) => {
    const t = e.target.closest('[data-go]');
    if (t) go(t.getAttribute('data-go'));
  });

  // ---------- crash tests ----------
  function buildTests() {
    const g = $('scGrid');
    g.innerHTML = SCENARIOS.map(s => `<button class="card${s.id === ui.sc ? ' sel' : ''}" data-sc="${s.id}"><svg viewBox="0 0 120 58">${ICONS[s.icon]}</svg><div class="n">${s.name}</div><div class="d">${s.desc}</div></button>`).join('');
    g.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { ui.sc = b.dataset.sc; game.audio.click(); buildTests(); });
    const sc = SCENARIOS.find(s => s.id === ui.sc);
    const vals = sc.heights || sc.speeds;
    if (!vals.includes(ui.speed)) ui.speed = sc.heights ? 20 : (vals.includes(64) ? 64 : vals[1]);
    $('spdLbl').textContent = sc.heights ? '떨어뜨릴 높이' : '충돌 속도';
    $('spdChips').innerHTML = vals.map(v => `<button class="chip${v === ui.speed ? ' sel' : ''}" data-v="${v}">${v}${sc.heights ? 'm' : 'km/h'}</button>`).join('');
    $('spdChips').querySelectorAll('[data-v]').forEach(b => b.onclick = () => { ui.speed = +b.dataset.v; game.audio.click(); buildTests(); });
    $('tCar').textContent = carName(game.save.car);
  }
  $('testGo').onclick = () => { startMode({ type: 'test', scenario: ui.sc, speed: ui.speed }); };

  // ---------- challenges ----------
  function buildChallenges() {
    const st = game.save.stars;
    let tot = 0;
    const list = CHALLENGES.filter(c => !c.group);
    let h = '', n = 0;
    for (const map of MAPS) {
      const cs = list.filter(c => c.map === map.id);
      if (!cs.length) continue;
      const got = cs.reduce((a, c) => a + (st[c.id] || 0), 0);
      h += `<div class="gh">${map.name}<small>★ ${got}/${cs.length * 3}</small></div>`;
      h += cs.map(c => { n++; return chCard(c, n); }).join('');
    }
    for (const c of list) tot += st[c.id] || 0;
    $('chGrid').innerHTML = h;
    $('chSum').textContent = `모은 별 ${tot} / ${list.length * 3}`;
    $('chGrid').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => startMode({ type: 'challenge', challenge: b.dataset.ch }));
  }

  function chCard(c, n) {
    const s = game.save.stars[c.id] || 0;
    const best0 = game.save.best[c.id], best = typeof best0 === "number" ? Math.round(best0 * 10) / 10 : best0;
    const map = MAPS.find(m => m.id === c.map);
    return `<button class="card" data-ch="${c.id}"><div class="row"><span class="n" style="flex:1">${n ? n + '. ' : ''}${c.name}</span><span class="stars">${'<b>★</b>'.repeat(s)}${'★'.repeat(3 - s)}</span></div><div class="d">${c.goal}</div><div class="d">${map.name} · ${c.time}초${best != null ? ` · 최고 ${best}${c.unit}` : ''}</div></button>`;
  }
  function buildEvents() {
    let h = '';
    for (const g of EVGROUPS) {
      h += `<div class="gh">${g.name}<small>${g.desc}</small></div>`;
      h += CHALLENGES.filter(c => c.group === g.id).map(c => chCard(c, 0)).join('');
    }
    $('evGrid').innerHTML = h;
    $('evGrid').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => startMode({ type: 'challenge', challenge: b.dataset.ch }));
    $('eCar').textContent = carName(game.save.car);
  }

  // ---------- free drive maps ----------
  function buildMaps() {
    $('mapGrid').innerHTML = MAPS.map(m => `<button class="card" data-map="${m.id}"><svg viewBox="0 0 120 58">${MAPICON[m.id]}</svg><div class="n">${m.name}</div><div class="d">${m.desc}</div></button>`).join('');
    $('mapGrid').querySelectorAll('[data-map]').forEach(b => b.onclick = () => startMode({ type: 'free', map: b.dataset.map }));
    $('mCar').textContent = carName(game.save.car);
  }

  // ---------- garage ----------
  const MAXS = { mass: 14000, power: 520, top: 95, stiff: 1.8 };
  function openGarage() {
    ui.gIdx = Math.max(0, CARS.findIndex(c => c.id === game.save.car));
    show('garage');
    renderGarage(true);
  }
  function renderGarage(scroll) {
    const c = CARS[ui.gIdx];
    const owned = game.owns(c.id);
    ui.gPaint = game.paintId(c.id);
    game.showcase(c.id, owned ? null : ui.gPaint);
    const sp = game.specFor(c.id);
    $('gName').textContent = c.name;
    $('gType').textContent = `${ui.gIdx + 1}/${CARS.length} · ` + c.type + (owned ? (game.save.car === c.id ? ' · 사용 중' : ' · 보유') : ` · ${c.price.toLocaleString('ko-KR')} 코인`);
    $('gStrip').innerHTML = CARS.map((x, i) => `<button class="cchip${i === ui.gIdx ? ' sel' : ''}${game.owns(x.id) ? '' : ' lock'}" data-i="${i}">${game.owns(x.id) ? '' : '🔒 '}${x.name}</button>`).join('');
    $('gStrip').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { ui.gIdx = +b.dataset.i; game.audio.click(); renderGarage(); });
    const selChip = $('gStrip').querySelector('.sel');
    if (selChip && selChip.scrollIntoView) try { selChip.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    const bar = (k, v, max, txt) => `<div class="stat">${k}<i><b style="width:${Math.max(4, Math.min(100, v / max * 100))}%"></b></i><span>${txt}</span></div>`;
    $('gStats').innerHTML = bar('무게', Math.sqrt(c.mass), Math.sqrt(MAXS.mass), c.mass.toLocaleString('ko-KR') + 'kg') + bar('출력', sp.power, MAXS.power, Math.round(sp.power * 1.36) + '마력') +
      bar('최고 속도', sp.topSpeed, MAXS.top, Math.round(sp.topSpeed * 3.6) + 'km/h') + bar('단단함', sp.stiff, MAXS.stiff, sp.stiff >= 1.5 ? '아주 튼튼' : sp.stiff >= 1.2 ? '튼튼' : sp.stiff >= 0.95 ? '보통' : '약함');
    if (owned) {
      $('gUpg').innerHTML = `<div class="lbl" style="margin:10px 0 4px">업그레이드</div>` + UPGRADES.map(u => {
        const lv = game.upgLevel(c.id, u.id), cost = game.upgradeCost(c.id, u.id);
        const pips = [0, 1, 2].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
        const btn = lv >= 3 ? `<button class="btn sm" disabled>최고 단계</button>` : `<button class="btn sm${game.save.coins >= cost ? ' y' : ''}" data-u="${u.id}"${game.save.coins >= cost ? '' : ' disabled'}>${cost.toLocaleString('ko-KR')} 코인</button>`;
        return `<div class="upg"><span>${u.name}</span><span class="pips">${pips}</span>${btn}</div>`;
      }).join('');
      $('gUpg').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { if (game.buyUpgrade(c.id, b.dataset.u)) { const u = UPGRADES.find(x => x.id === b.dataset.u); toast(`${u.name} ${game.upgLevel(c.id, u.id)}단계`); } game.audio.click(); renderGarage(); });
    } else $('gUpg').innerHTML = `<p class="note" style="margin:8px 0 0">사면 엔진, 차체, 타이어를 업그레이드할 수 있어요.</p>`;
    $('gPaints').innerHTML = PAINTS.map(p => `<button class="sw${p.id === ui.gPaint ? ' sel' : ''}" data-p="${p.id}" title="${p.name}" aria-label="${p.name}" style="background:#${p.c.toString(16).padStart(6, '0')}"></button>`).join('');
    $('gPaints').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { game.selectPaint(b.dataset.p, c.id); game.audio.click(); renderGarage(); });
    const act = $('gAct');
    if (owned) { act.textContent = game.save.car === c.id ? '사용 중' : '이 차 쓰기'; act.disabled = game.save.car === c.id; }
    else { act.textContent = `${c.price.toLocaleString('ko-KR')} 코인에 사기`; act.disabled = game.save.coins < c.price; }
    $('gTrial').classList.toggle('hide', owned);
    refreshCoins();
  }
  $('gPrev').onclick = () => { ui.gIdx = (ui.gIdx + CARS.length - 1) % CARS.length; game.audio.click(); renderGarage(); };
  $('gNext').onclick = () => { ui.gIdx = (ui.gIdx + 1) % CARS.length; game.audio.click(); renderGarage(); };
  $('gAct').onclick = () => {
    const c = CARS[ui.gIdx];
    if (game.owns(c.id)) game.selectCar(c.id);
    else if (game.buyCar(c.id)) toast(`${c.name} 구입!`);
    game.audio.click();
    renderGarage();
  };
  $('gTrial').onclick = () => {
    const c = CARS[ui.gIdx];
    showRewarded('trial', (ok) => {
      if (!ok) return;
      game.trialCar = c.id;
      message('시승 준비 완료', `${c.name}을(를) 다음 한 판 동안 타 볼 수 있어요. 충돌 실험, 도전 과제, 자유 주행 중 하나를 골라 주세요.`, [['좋아요', () => { show('menu'); }]]);
    });
  };
  $('gBack').onclick = () => { game.audio.click(); game.showcase(game.save.car); show(ui.from && ui.from !== 'garage' ? ui.from : 'menu'); if (ui.from === 'tests') buildTests(); if (ui.from === 'maps') buildMaps(); if (ui.from === 'events') buildEvents(); };

  // ---------- settings ----------
  function buildSettings() {
    const s = game.save.settings;
    $('sQ').querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.v === s.quality));
    $('sBtn').querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.v === s.btn));
    $('sSnd').classList.toggle('on', s.sound); $('sSlow').classList.toggle('on', s.autoSlow); $('sVib').classList.toggle('on', s.vibrate);
  }
  $('sQ').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const q = +b.dataset.v; if (q === game.save.settings.quality) return;
    game.save.settings.quality = q; game.persist();
    message('그래픽 품질', '바뀐 품질은 다시 불러온 뒤 적용돼요. 지금 다시 불러올까요?', [['다시 불러오기', () => root.location.reload()], ['나중에', () => {}]]);
    buildSettings();
  };
  $('sBtn').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; game.save.settings.btn = +b.dataset.v; game.persist(); applyBtn(); buildSettings(); };
  $('sSnd').onclick = () => { const s = game.save.settings; s.sound = !s.sound; game.audio.setOn(s.sound); game.persist(); buildSettings(); };
  $('sSlow').onclick = () => { const s = game.save.settings; s.autoSlow = !s.autoSlow; game.persist(); buildSettings(); };
  $('sVib').onclick = () => { const s = game.save.settings; s.vibrate = !s.vibrate; game.persist(); buildSettings(); if (s.vibrate) game.vibrate(40); };
  $('sPriv').onclick = () => { if (root.DuetAds) root.DuetAds.showPrivacyOptions(); };
  $('sReset').onclick = () => message('저장 기록 지우기', '코인, 산 차, 별이 모두 처음으로 돌아가요. 지울까요?', [['지우기', () => {
    const keep = game.save.settings;
    game.save = { coins: 300, owned: ['kong', 'sona'], car: 'sona', paint: 'red', paints: {}, upg: {}, stars: {}, best: {}, results: 0, settings: keep };
    game.persist(); game.showcase('sona'); refreshCoins(); toast('기록을 지웠어요');
  }], ['취소', () => {}]]);
  // button size: the player's pick, shrunk on narrow screens so the left and right control groups never touch
  function applyBtn() {
    const want = +game.save.settings.btn || 1;
    const W = root.innerWidth || 390;
    const H = root.innerHeight || 844;
    let b = Math.max(0.7, Math.min(want, (W - 40) / 348));
    // short landscape: keep room between the groups for the 'turn upright' button
    if (W > H && H <= 500) b = Math.min(b, Math.max(0.8, (W - 194) / 348));
    doc.documentElement.style.setProperty('--btn', b.toFixed(3));
    doc.documentElement.style.setProperty('--btnf', Math.min(1, b).toFixed(3));
    // the 'turn upright' button sits between the two control groups when there is room, else above them
    const t = $('touch'); if (t) t.classList.toggle('fixUp', W - 24 - 348 * b < 170);
  }
  root.addEventListener('resize', () => { try { applyBtn(); } catch (e) {} });

  // ---------- messages / toast ----------
  function message(title, body, btns) {
    $('mTitle').textContent = title; $('mBody').textContent = body;
    const box = $('mBtns'); box.innerHTML = '';
    btns.forEach(([label, fn], i) => {
      const b = doc.createElement('button'); b.className = 'btn' + (i === 0 ? ' y' : ''); b.textContent = label;
      b.onclick = () => { $('msgOv').classList.add('hide'); fn(); };
      box.appendChild(b);
    });
    $('msgOv').classList.remove('hide');
  }
  let toastT = 0;
  function toast(t, ms) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('show'), ms || 1300); }

  // ---------- ads (Android bridge or web demo) ----------
  const rewardCbs = {};
  root.onRewardedResult = function (kind, ok) { const cb = rewardCbs[kind]; delete rewardCbs[kind]; if (cb) cb(!!ok); };
  root.onInterstitialClosed = function () { if (ui.afterInter) { const f = ui.afterInter; ui.afterInter = null; f(); } };
  const inApp = () => doc.documentElement.classList.contains('app');
  function showRewarded(kind, cb) {
    if (rewardCbs[kind]) return; // 광고가 뜨기 전에 두 번 눌러도 한 번만
    const A = root.AndroidAds;
    if (A && A.isRewardedReady && !A.isRewardedReady()) { toast('지금은 광고를 불러올 수 없어요. 잠시 뒤 다시 해 주세요', 1800); return; }
    rewardCbs[kind] = cb;
    game.audio.silence();
    if (A && A.showRewarded) { try { A.showRewarded(kind); return; } catch (e) {} }
    if (inApp()) { root.onRewardedResult(kind, false); return; } // 앱에서는 가짜 광고 화면을 절대 쓰지 않아요
    demoAd('광고가 끝나면 보상을 드려요', () => root.onRewardedResult(kind, true));
  }
  function showInterstitial(after) {
    ui.afterInter = after;
    if (root.AndroidAds && root.AndroidAds.showInterstitial) { try { root.AndroidAds.showInterstitial(); return; } catch (e) {} }
    if (inApp()) { root.onInterstitialClosed(); return; }
    demoAd('전면 광고 자리', () => root.onInterstitialClosed());
  }
  function demoAd(text, done) {
    $('adT').textContent = text;
    const c = $('adC'), close = $('adClose');
    let n = 3; c.textContent = `${n}초 뒤 닫을 수 있어요`; close.disabled = true;
    $('adOv').classList.remove('hide');
    const iv = setInterval(() => { n--; if (n <= 0) { clearInterval(iv); c.textContent = '실제 앱에서는 이 자리에 광고가 나와요'; close.disabled = false; } else c.textContent = `${n}초 뒤 닫을 수 있어요`; }, 1000);
    close.onclick = () => { $('adOv').classList.add('hide'); done(); };
  }

  // ---------- starting modes ----------
  function startMode(mode) {
    game.audio.unlock(); game.audio.click();
    for (const s of SCREENS) $(s).classList.add('hide');
    $('resOv').classList.add('hide');
    try { game.start(mode); } catch (e) { console.error(e); message('오류', '이 모드를 여는 중에 문제가 생겼어요. 메뉴로 돌아갈게요.', [['확인', toMenu]]); return; }
    ui.lastMode = mode;
    enterPlayUI();
    if (mode.type === 'test') toast(game.scenario.name, 1500);
    if (mode.type === 'challenge') toast(game.challenge.name, 1500);
    if (mode.type === 'free') toast(game.map.name, 1500);
  }
  function enterPlayUI() {
    $('hud').classList.remove('hide');
    const manual = game.mode.type !== 'test';
    $('touch').classList.toggle('hide', !manual);
    $('objective').classList.toggle('hide', game.mode.type === 'free');
    $('pRepair').classList.toggle('hide', game.mode.type !== 'free');
    $('pauseOv').classList.add('hide');
  }
  function toMenu() {
    const coins = game.freeDriveCoins();
    $('hud').classList.add('hide'); $('touch').classList.add('hide'); $('pauseOv').classList.add('hide'); $('resOv').classList.add('hide');
    $('replayBar').classList.add('hide'); $('replayTag').classList.add('hide');
    game.start({ type: 'menu' });
    show('menu');
    if (coins > 0) setTimeout(() => toast(`+${coins} 코인`), 200);
  }

  // ---------- results ----------
  function renderResult(r) {
    const box = $('resBox');
    let h = '';
    if (r.kind === 'test') {
      const gtxt = { A: '아주 안전', B: '안전', C: '보통', D: '위험', E: '매우 위험' }[r.grade];
      h += `<div class="res-head"><div class="grade">${r.grade}</div><div><h3>${r.title}</h3><div class="sub">${r.car} · ${r.speedLabel}</div><div class="sub" style="color:var(--txt)">탑승자 충격 등급: ${gtxt}</div></div></div>`;
      h += `<div class="sgrid"><div><small>최대 충격</small><b>${r.g} G</b></div><div><small>차 피해율</small><b>${r.dmg}%</b></div><div><small>수리 견적</small><b>${won(r.cost)}</b></div><div><small>떨어진 부품 · 깨진 유리</small><b>${r.parts}개 · ${r.glass}장</b></div></div>`;
    } else {
      const nameUnit = r.metric == null ? '기록 없음' : `${typeof r.metric === 'number' ? Math.round(r.metric * 10) / 10 : r.metric}${r.unit}`;
      const dv = r.derby ? `<div class="sub" style="color:${r.win ? 'var(--ok,#4cd17a)' : 'var(--txt)'};font-weight:900">${r.win ? '우승! 마지막까지 살아남았어요' : r.lost ? '내 차가 먼저 망가졌어요' : '시간이 끝났어요'}</div>` : '';
      h += `<h3>${r.title}</h3><div class="sub">${r.goal}</div>${dv}<div class="bigstars">${'<b>★</b>'.repeat(r.stars)}${'★'.repeat(3 - r.stars)}</div>`;
      h += `<div class="sgrid"><div><small>내 기록</small><b>${nameUnit}</b></div><div><small>별 기준</small><b style="font-size:14px">${r.thresholds.join(' / ')}${r.unit}</b></div><div><small>차 피해율</small><b>${r.dmg}%</b></div><div><small>최대 충격</small><b>${r.g} G</b></div></div>`;
      if (r.stars === 0) h += `<p class="note">아쉬워요. ${r.lower ? '목표 숫자보다 작게' : r.thresholds[0] + r.unit + ' 이상이면'} 별 하나를 받아요.</p>`;
    }
    h += `<div class="earn"><span class="coin"></span>+${r.coins} 코인</div>`;
    h += `<div class="res-btns"><div class="btns"><button class="btn y" id="rsReplay">리플레이 보기</button></div><div class="btns2"><button class="btn" id="rsAgain">다시 하기</button><button class="btn" id="rsDouble"${r.coins > 0 ? '' : ' disabled'}>광고 보고 코인 2배</button></div><div class="btns2"><button class="btn" id="rsNext">${r.kind === 'test' ? '다른 실험' : '다른 과제'}</button><button class="btn" id="rsMenu">메뉴</button></div></div>`;
    box.innerHTML = h;
    $('rsReplay').disabled = !game.canReplay();
    $('rsReplay').onclick = () => { if (game.startReplay()) { $('resOv').classList.add('hide'); } };
    $('rsDouble').onclick = () => showRewarded('double', (ok) => { if (ok && !r.doubled) { r.doubled = true; game.awardCoins(r.coins); game.persist(); toast(`+${r.coins} 코인`); $('rsDouble').disabled = true; $('rsDouble').textContent = '2배 받았어요'; } });
    const leave = (fn) => () => { maybeInterstitial(fn); };
    $('rsAgain').onclick = leave(() => startMode(ui.lastMode));
    $('rsNext').onclick = leave(() => { $('resOv').classList.add('hide'); $('hud').classList.add('hide'); $('touch').classList.add('hide'); game.start({ type: 'menu' }); go(r.kind === 'test' ? 'tests' : r.group ? 'events' : 'challenges'); });
    $('rsMenu').onclick = toMenu; // 메뉴로 나갈 때는 전면 광고 없음(다시 하기·다음 판에서만)
  }
  function maybeInterstitial(fn) {
    ui.resultsShown++;
    if (ui.resultsShown % 3 === 0) showInterstitial(fn); else fn();
  }

  // ---------- HUD per frame ----------
  const zoneEls = {};
  function zoneColor(v) {
    v = Math.max(0, Math.min(1, v));
    const r = Math.round(76 + (255 - 76) * Math.min(1, v * 2)), g = Math.round(209 - (209 - 75) * Math.max(0, v * 2 - 1) - 30 * Math.min(1, v * 2));
    return `rgb(${r},${Math.max(60, g)},${Math.round(122 - 80 * v)})`;
  }
  let hudT = 0, fixT = 0, lastState = '';
  function hud(rdt) {
    const P = game.player;
    if (game.state !== lastState) { onState(game.state, lastState); lastState = game.state; }
    if (!P || game.state === 'menu') return;
    hudT += rdt;
    if (hudT < 0.07) return;
    hudT = 0;
    $('hSpd').textContent = Math.round(Math.abs(P.veh.speed) * 3.6);
    $('hDmg').textContent = P.damagePct() + '%';
    $('hCost').textContent = won(P.cost);
    const z = P.zone;
    zoneEls.zF.style.fill = zoneColor(z.front); zoneEls.zB.style.fill = zoneColor(z.rear);
    zoneEls.zL.style.fill = zoneColor(z.left); zoneEls.zR.style.fill = zoneColor(z.right); zoneEls.zT.style.fill = zoneColor(z.top);
    $('slowtag').classList.toggle('hide', !(game.timeScale < 0.6 && game.state === 'play'));
    $('bSlow').classList.toggle('on', game.userSlow);
    $('bReplay').disabled = !game.canReplay();
    $('bReplay').style.opacity = game.canReplay() ? 1 : 0.4;
    const m = game.mode;
    if (m.type === 'challenge' && game.challenge) {
      const ch = game.challenge;
      const left = Math.max(0, ch.time - (game.chT || 0));
      $('oT').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      const mv = game.chMetric;
      const stars = game.starsFor(ch, mv);
      $('oM').textContent = `${mv == null ? '-' : (typeof mv === 'number' && !Number.isInteger(mv) ? mv.toFixed(1) : mv)}${ch.unit}  ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
      $('oG').textContent = ch.goal;
    } else if (m.type === 'test' && game.scenario) {
      $('oT').textContent = game.scenario.name;
      $('oM').textContent = game.scenario.id === 'drop' ? `${game.dropH}m` : `${m.speed}km/h`;
      $('oG').textContent = game.testDone ? '결과 정리 중' : game.impactT != null ? `최대 충격 ${Math.round(P.body.peakG)} G` : game.dropHold ? '준비되면 떨어뜨리기를 누르세요' : game.scenario.id === 'drop' ? '떨어지는 중' : '자동으로 달려가요';
    }
    $('bDrop').classList.toggle('hide', !(game.dropHold && game.state === 'play'));
    // flipped / stuck helper
    if (game.state === 'play' && m.type !== 'test') {
      const up = P.model.group.up.clone().applyQuaternion(P.body.quat);
      const stuck = (up.y < 0.35 || (P.veh.onGroundWheels === 0 && Math.abs(P.veh.speed) < 0.5 && P.body.groundContacts > 0)) && P.body.vel.length() < 1.2;
      fixT = stuck ? fixT + 0.07 : 0;
      $('tFix').classList.toggle('hide', fixT < 1.2);
    } else $('tFix').classList.add('hide');
  }

  function onState(s, prev) {
    if (s === 'result' && game.lastResult) {
      $('touch').classList.add('hide');
      setTimeout(() => { if (game.state === 'result') { renderResult(game.lastResult); $('resOv').classList.remove('hide'); refreshCoins(); } }, 650);
    }
    if (s === 'replay') { $('replayBar').classList.remove('hide'); $('replayTag').classList.remove('hide'); $('touch').classList.add('hide'); $('hud').classList.add('hide'); }
    if (prev === 'replay') {
      $('replayBar').classList.add('hide'); $('replayTag').classList.add('hide');
      if (s === 'result') { $('resOv').classList.remove('hide'); }
      else { $('hud').classList.remove('hide'); if (game.mode.type !== 'test') $('touch').classList.remove('hide'); }
    }
  }

  // ---------- touch controls ----------
  function hold(id, on, off) {
    const el = $(id);
    const down = (e) => { e.preventDefault(); el.classList.add('on'); game.audio.unlock(); on(); if (el.setPointerCapture && e.pointerId != null) try { el.setPointerCapture(e.pointerId); } catch (x) {} };
    const up = (e) => { e.preventDefault(); el.classList.remove('on'); off(); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', () => { el.classList.remove('on'); off(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  hold('tL', () => game.setInput('left', true), () => game.setInput('left', false));
  hold('tR', () => game.setInput('right', true), () => game.setInput('right', false));
  hold('tGas', () => game.setInput('gas', true), () => game.setInput('gas', false));
  hold('tBrk', () => game.setInput('brake', true), () => game.setInput('brake', false));
  hold('tHand', () => game.setInput('hand', true), () => game.setInput('hand', false));
  $('tFix').onclick = () => { game.resetPlayer(); fixT = 0; $('tFix').classList.add('hide'); };

  $('bCam').onclick = () => { const m = game.cycleCamera(); toast(['뒤 따라가기', '보닛 시점', '멀리서 따라가기', '자유 회전'][m], 800); };
  $('bSlow').onclick = () => { game.userSlow = !game.userSlow; };
  $('bReplay').onclick = () => { game.startReplay(); };
  $('bPause').onclick = () => openPause();
  function openPause() {
    if (game.state !== 'play') return;
    game.pause(true);
    $('pSub').textContent = game.mode.type === 'test' ? game.scenario.name : game.mode.type === 'challenge' ? game.challenge.name : game.map.name;
    $('pauseOv').classList.remove('hide');
  }
  $('pResume').onclick = () => { game.audio.unlock(); $('pauseOv').classList.add('hide'); game.pause(false); };
  $('pRestart').onclick = () => { $('pauseOv').classList.add('hide'); startMode(ui.lastMode); };
  $('pRepair').onclick = () => { $('pauseOv').classList.add('hide'); const n = game.freeDriveCoins(); game.pause(false); game.repairPlayer(); if (n) toast(`+${n} 코인`); };
  $('pMenu').onclick = () => { $('pauseOv').classList.add('hide'); toMenu(); };
  $('rSlow').onclick = () => { game.replaySlow = !game.replaySlow; $('rSlow').classList.toggle('y', game.replaySlow); };
  $('rClose').onclick = () => game.stopReplay();
  // orbit drag on the canvas
  let drag = null;
  function bindCanvas(cv) {
    cv.addEventListener('pointerdown', (e) => { if (game.state === 'play' || game.state === 'result' || game.state === 'paused') drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: 0 }; });
    root.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 8) game.orbitDrag(dx, dy);
      drag.x = e.clientX; drag.y = e.clientY;
    });
    root.addEventListener('pointerup', (e) => { if (drag && e.pointerId === drag.id) drag = null; });
    cv.addEventListener('wheel', (e) => { if (game.camMode === 3) game.orbit.dist = Math.max(4, Math.min(30, game.orbit.dist + e.deltaY * 0.01)); }, { passive: true });
  }

  function dropNow() { if (game.dropNow()) $('bDrop').classList.add('hide'); }
  $('bDrop').onclick = (e) => { if (e && e.preventDefault) e.preventDefault(); dropNow(); };
  // ---------- keyboard ----------
  const KEYMAP = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand' };
  root.addEventListener('keydown', (e) => {
    if (!game) return;
    if (game.dropHold && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (!e.repeat) dropNow(); return; }
    const k = KEYMAP[e.code];
    if (k) { game.setInput(k, true); e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.code === 'KeyR') game.resetPlayer();
    else if (e.code === 'KeyC' && game.state === 'play') $('bCam').onclick();
    else if (e.code === 'KeyT') game.userSlow = !game.userSlow;
    else if (e.code === 'KeyP') { if (game.state === 'replay') game.stopReplay(); else game.startReplay(); }
    else if (e.code === 'Escape') { if (game.state === 'paused') $('pResume').onclick(); else if (game.state === 'replay') game.stopReplay(); else openPause(); }
  });
  // app went to the background: pause a running game and silence audio
  root.onAndroidPause = function () {
    try { if (game.state === 'play') openPause(); const c = game.audio && game.audio.ctx; if (c && c.state === 'running') c.suspend().catch(() => {}); } catch (e) {}
  };
  // Android back button: returns true when the game handled it, false to let the app close
  root.onAndroidBack = function () {
    try {
      if (!$('adOv').classList.contains('hide')) return true;
      if (game.state === 'replay') { game.stopReplay(); return true; }
      if (!$('resOv').classList.contains('hide')) { $('rsMenu').onclick(); return true; }
      if (game.state === 'paused') { $('pResume').onclick(); return true; }
      if (game.state === 'play') { openPause(); return true; }
      if (ui.screen !== 'menu') { go('menu'); return true; }
    } catch (e) {}
    return false;
  };
  root.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k && game) game.setInput(k, false); });
  root.addEventListener('blur', () => { if (!game) return; for (const k of ['gas', 'brake', 'left', 'right', 'hand']) game.setInput(k, false); });

  // ---------- boot ----------
  function boot() {
    const cv = $('gl');
    try { game = new Game(cv); }
    catch (e) { console.error(e); $('loading').classList.add('hide'); $('nogl').classList.remove('hide'); return; }
    root.crumple = game;
    ['zF', 'zB', 'zL', 'zR', 'zT'].forEach(id => zoneEls[id] = $(id));
    applyBtn();
    bindCanvas(cv);
    game.on('coins', refreshCoins);
    game.on('toast', (t) => toast(t, 1700));
    game.start({ type: 'menu' });
    $('loading').classList.add('hide');
    show('menu');
    root.addEventListener('resize', () => game.resize());
    // 뒤로 가거나 광고가 떠 있는 동안: 게임을 멈추고 소리 장치도 쉬게 해요
    doc.addEventListener('visibilitychange', () => {
      const c = game.audio && game.audio.ctx;
      if (doc.hidden) { game.audio.silence(); if (game.state === 'play') openPause(); if (c) c.suspend().catch(() => {}); }
      else if (c) c.resume().catch(() => {});
    });
    let last = performance.now();
    const loop = (now) => {
      root.requestAnimationFrame(loop);
      if (doc.hidden) { last = now; return; } // 숨은 동안(광고 포함) 물리·AI 를 돌리지 않아요
      // 한 번만: 게임 중 10초 넘게 평균 30fps 아래면 그래픽을 낮출지 물어요
      if (game.state === 'play' && !ui.slowChecked && game.quality > 0) {
        ui.playT = (ui.playT || 0) + Math.min(0.1, (now - last) / 1000);
        if (ui.playT > 10) { ui.slowChecked = true; if (game.fps < 30) { openPause(); message('화면이 조금 느려요', '그래픽을 낮음으로 바꾸면 더 부드러워져요. 바꾸면 게임을 다시 불러와요. 설정에서 언제든 바꿀 수 있어요.', [['낮음으로 바꾸기', () => { game.setQuality(0); root.location.reload(); }], ['그대로 하기', () => {}]]); } }
      }
      const rdt = Math.min(0.1, (now - last) / 1000); last = now;
      try { game.frame(now); hud(rdt); }
      catch (e) { console.error(e); if (!ui.errShown) { ui.errShown = true; message('문제가 생겼어요', '게임 화면을 그리는 중 오류가 났어요. 메뉴로 돌아갈게요.', [['확인', () => { ui.errShown = false; toMenu(); }]]); } }
    };
    root.requestAnimationFrame(loop);
    // replay progress bar
    game.on('replayTick', (r) => { $('rProg').style.width = Math.min(100, r.t / Math.max(0.01, r.len) * 100) + '%'; });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(window);

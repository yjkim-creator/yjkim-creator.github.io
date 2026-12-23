/* 레이더 탭: 지구본 + 산타 위치 + 기록 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DEG = 180 / Math.PI;

  let cv, cx, box, W = 0, H = 0, DPR = 1;
  let projection, path, land, graticule;
  let rot = [0, -60], zoom = 1, follow = true, snapped = false;
  let sFlip = false, sAng = 0, sAngT = 0, dbg = null, hit = null;
  let R = null, S = null, lastK = -1, lastPhase = '', logOld = true, lastUi = 0, lastDraw = 0, bubbleUntil = 0, lastSched = 0;
  let prepIdx = 0;

  const PREP = [
    '요정들이 선물을 포장하고 있어요',
    '순록들이 당근을 먹으며 힘을 내는\u00a0중',
    '산타가 착한 어린이 명단을 확인\u00a0중',
    '썰매에 반짝반짝 광을 내는\u00a0중',
    '산타가 세계 지도를 펴 놓고 길을 살피는\u00a0중',
  ];

  function josaRo(word) {
    const c = word.charCodeAt(word.length - 1);
    if (c < 0xac00 || c > 0xd7a3) return word + '로';
    const jong = (c - 0xac00) % 28;
    return word + (jong === 0 || jong === 8 ? '로' : '으로');
  }
  function josaEseo(word) { return word + '에서'; }

  function init() {
    cv = $('globe'); cx = cv.getContext('2d'); box = $('globeBox');
    land = topojson.feature(LAND_TOPO, LAND_TOPO.objects.land);
    graticule = d3.geoGraticule10();
    projection = d3.geoOrthographic().clipAngle(90).precision(0.6);
    path = d3.geoPath(projection, cx);
    resize();
    bindPointer();
    $('zoomIn').addEventListener('click', () => { zoom = Math.min(4, zoom * 1.35); Sound.tap(); });
    $('zoomOut').addEventListener('click', () => { zoom = Math.max(0.75, zoom / 1.35); Sound.tap(); });
    $('followBtn').addEventListener('click', () => { setFollow(true); Sound.tap(); });
    $('rehearsalBtn').addEventListener('click', () => {
      if (Clock.rehearsal) { App.stopRehearsal(true); return; }
      App.startRehearsal();
    });
    setFollow(true);
    initHomePicker();
  }

  function setFollow(on) {
    follow = on;
    const b = $('followBtn');
    b.classList.toggle('on', on);
    b.dataset.k = '';
    showFollow();
  }
  // 날고 있을 때는 늘, 북극에 있을 때는 지구본을 돌렸을 때만 보여요
  function showFollow() {
    const b = $('followBtn'), fly = !!S && S.phase === 'flying';
    const label = fly ? (follow ? '산타 따라가는 중' : '산타 따라가기') : '산타 보기';
    b.hidden = !fly && follow;
    if (b.dataset.k !== label) { b.dataset.k = label; b.innerHTML = App.ic('target') + ' ' + label; }
  }

  function resize() {
    if (!box) return;
    const r = box.getBoundingClientRect();
    W = Math.max(50, r.width); H = Math.max(50, r.height);
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  }

  // ---------- 손가락 조작 ----------
  function bindPointer() {
    const pts = new Map();
    let moved = 0, pinch0 = 0, zoom0 = 1, downAt = null;
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      downAt = { x: e.clientX, y: e.clientY };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = zoom;
      }
    });
    cv.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) {
          if (follow) setFollow(false);
          const k = 70 / (Math.min(W, H) / 2 * zoom);
          rot[0] += dx * k;
          rot[1] = Math.max(-89, Math.min(89, rot[1] - dy * k));
        }
      } else if (pts.size === 2) {
        moved += 10;
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) zoom = Math.max(0.75, Math.min(4, zoom0 * d / pinch0));
      }
    });
    const up = (e) => {
      if (pts.size === 1 && moved <= 6 && downAt) tapAt(e.clientX, e.clientY);
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch0 = 0;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch0 = 0; });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom = Math.max(0.75, Math.min(4, zoom * (e.deltaY < 0 ? 1.12 : 0.89))); }, { passive: false });
  }

  function isVisible(lon, lat) {
    const c = projection.invert([W / 2, H / 2]);
    if (!c) return false;
    return d3.geoDistance([lon, lat], c) < Math.PI / 2 - 0.02;
  }

  function tapAt(clientX, clientY) {
    if (!R) return;
    const r = cv.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    // 산타를 눌렀는지
    if (S && isVisible(S.lon, S.lat)) {
      const p = projection([S.lon, S.lat]);
      const onSleigh = hit && x > hit.x0 - 6 && x < hit.x0 + hit.w + 6 && y > hit.y0 - 6 && y < hit.y0 + hit.h + 6;
      if (onSleigh || (S.phase === 'flying' && p && Math.hypot(p[0] - x, p[1] - y) < 30)) {
        Sound.sleigh();
        showBubble(santaTalk(), 3500);
        return;
      }
    }
    let best = null, bd = 24;
    for (const s of R.stops) {
      if (!isVisible(s.lon, s.lat)) continue;
      const p = projection([s.lon, s.lat]);
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) {
      const t = Clock.now();
      const done = t >= best.arr;
      showBubble(`${best.name} · ${App.timeStr(best.arr, true)} ${done ? '배달 완료' : '도착 예정'}`, 3500);
      Sound.tap();
    }
  }

  const TALK = ['호호호! 메리 크리스마스!', '착한 어린이는 일찍 자야지~', '썰매가 오늘따라 빠르구나!', '쿠키는 초코칩이 최고란다', '순록들아, 조금만 더 힘내렴!', '선물 자루가 아직 무겁구나, 호호!'];
  let talkI = 0;
  function santaTalk() {
    if (S && S.phase === 'before') return '호호호! 지금은 출발 준비 중이란다!';
    if (S && S.phase === 'after') return '쿨쿨... 올해 배달 끝! 내년에 또 만나자';
    return TALK[(talkI++) % TALK.length];
  }

  function showBubble(text, ms) {
    const b = $('globeBubble');
    b.textContent = text; b.hidden = false;
    b.classList.toggle('low', !!S && S.phase !== 'flying'); // 북극의 산타를 가리지 않게
    bubbleUntil = performance.now() + (ms || 3000);
  }

  // ---------- 태양 위치 (밤 그림자) ----------
  function antiSolar(t) {
    const d = new Date(t);
    const start = Date.UTC(d.getUTCFullYear(), 0, 0);
    const N = (t - start) / 864e5;
    const decl = -23.44 * Math.cos(2 * Math.PI * (N + 10) / 365);
    const h = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    const subLon = -(h - 12) * 15;
    return [((subLon + 180 + 540) % 360) - 180, -decl];
  }

  // ---------- 그리기 ----------
  function draw(t) {
    const w = W, h = H;
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.clearRect(0, 0, w, h);
    const rad = Math.min(w, h) / 2 * 0.9 * zoom;
    projection.translate([w / 2, h / 2]).scale(rad).rotate([rot[0], rot[1], 0]);

    // 빛무리
    const halo = cx.createRadialGradient(w / 2, h / 2, rad * 0.95, w / 2, h / 2, rad * 1.12);
    halo.addColorStop(0, 'rgba(120,170,255,0.35)');
    halo.addColorStop(1, 'rgba(120,170,255,0)');
    cx.fillStyle = halo;
    cx.beginPath(); cx.arc(w / 2, h / 2, rad * 1.12, 0, 6.283); cx.fill();

    // 바다
    const sea = cx.createRadialGradient(w / 2 - rad * 0.35, h / 2 - rad * 0.4, rad * 0.1, w / 2, h / 2, rad);
    sea.addColorStop(0, '#3f7fd6'); sea.addColorStop(1, '#123a80');
    cx.beginPath(); path({ type: 'Sphere' }); cx.fillStyle = sea; cx.fill();

    cx.beginPath(); path(graticule); cx.strokeStyle = 'rgba(255,255,255,0.09)'; cx.lineWidth = 0.7; cx.stroke();

    // 땅
    cx.beginPath(); path(land);
    cx.fillStyle = '#e6f2ea'; cx.fill();
    cx.strokeStyle = 'rgba(80,140,120,0.55)'; cx.lineWidth = 0.6; cx.stroke();

    // 밤
    const anti = antiSolar(Clock.now());
    [[90, 0.3], [85, 0.14], [80, 0.12]].forEach(([r, a]) => {
      cx.beginPath(); path(d3.geoCircle().center(anti).radius(r)());
      cx.fillStyle = `rgba(4,10,52,${a})`; cx.fill();
    });

    if (R && S) {
      const k = S.k;
      // 앞으로 갈 길 (점선)
      if (S.phase !== 'after') {
        const ahead = R.pts.slice(Math.max(1, k + 1), Math.min(R.pts.length, k + 40)).map((p) => [p.lon, p.lat]);
        if (S.phase === 'flying') ahead.unshift([S.lon, S.lat]);
        if (ahead.length > 1) {
          cx.beginPath(); path({ type: 'LineString', coordinates: ahead });
          cx.setLineDash([3, 5]); cx.strokeStyle = 'rgba(255,255,255,0.45)'; cx.lineWidth = 1.2; cx.stroke(); cx.setLineDash([]);
        }
      }
      // 지나온 길
      const trail = R.pts.slice(0, k + 1).map((p) => [p.lon, p.lat]);
      if (S.phase === 'flying') trail.push([S.lon, S.lat]);
      if (trail.length > 1) {
        const old = trail.slice(0, Math.max(1, trail.length - 8));
        if (old.length > 1) {
          cx.beginPath(); path({ type: 'LineString', coordinates: old });
          cx.strokeStyle = 'rgba(255,209,102,0.22)'; cx.lineWidth = 1; cx.stroke();
        }
        const recent = trail.slice(Math.max(0, trail.length - 9));
        if (S.phase !== 'after' && recent.length > 1) {
          cx.beginPath(); path({ type: 'LineString', coordinates: recent });
          cx.strokeStyle = 'rgba(255,209,102,0.95)'; cx.lineWidth = 2.4; cx.stroke();
        }
      }
      // 도시 점
      const nowT = Clock.now();
      for (const s of R.stops) {
        if (!isVisible(s.lon, s.lat)) continue;
        const p = projection([s.lon, s.lat]);
        const done = nowT >= s.arr;
        if (done) {
          cx.fillStyle = 'rgba(255,209,102,0.35)';
          cx.beginPath(); cx.arc(p[0], p[1], 5, 0, 6.283); cx.fill();
          cx.fillStyle = '#ffd166';
          cx.beginPath(); cx.arc(p[0], p[1], 2.4, 0, 6.283); cx.fill();
        } else {
          cx.fillStyle = 'rgba(255,255,255,0.75)';
          cx.beginPath(); cx.arc(p[0], p[1], 1.5, 0, 6.283); cx.fill();
        }
      }
      // 북극 마을
      if (isVisible(0, 90)) {
        const p = projection([0, 90]);
        drawVillage(p[0], p[1], Math.max(0.7, Math.min(1.3, rad / 160)));
      }
      // 산타
      if (isVisible(S.lon, S.lat)) {
        const p = projection([S.lon, S.lat]);
        let ang = 0, flip = false;
        if (S.phase === 'flying' && S.flying) {
          const ahead = Route.stateAt(R, nowT + 90e3);
          const q = projection([ahead.lon, ahead.lat]);
          if (q) {
            const dx = q[0] - p[0], dy = q[1] - p[1];
            // 거의 위아래로 날 때 좌우가 번갈아 뒤집히지 않도록 여유를 두고, 기울기는 부드럽게 따라가요
            if (Math.abs(dx) > 4) sFlip = dx < 0;
            if (Math.hypot(dx, dy) > 0.5) sAngT = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, Math.abs(dx))));
          }
        }
        if (S.phase === 'flying') {
          sAng += (sAngT - sAng) * 0.08;
          ang = sAng; flip = sFlip;
        } else { sAng = 0; sAngT = 0; }
        const sc = Math.max(0.75, Math.min(1.25, rad / 150));
        const bob = Math.sin(t / 300) * 2;
        // 레이더 고리
        const pulse = (t / 1400) % 1;
        if (S.phase === 'flying') {
          cx.strokeStyle = `rgba(255,90,86,${1 - pulse})`;
          cx.lineWidth = 2.4;
          cx.beginPath(); cx.arc(p[0], p[1], 8 + pulse * 26, 0, 6.283); cx.stroke();
        }
        // 썰매는 위치 점 위쪽에 띄워서 그 아래 도시와 마을이 가려지지 않게 해요
        const parked = S.phase !== 'flying';
        let ox = 0, oy = -26 * sc;
        if (parked) { ox = 24 * sc; oy = -30 * sc; }
        drawSleigh(cx, p[0] + ox, p[1] + oy + bob, ang, flip, sc, t, S.phase === 'after');
        // 그려진 썰매 자리: 눌렀는지 볼 때 써요
        const sw = 92 * sc, sh = 46 * sc, sx = p[0] + ox;
        hit = { x0: sx - sw * (flip ? 0.73 : 0.27), y0: p[1] + oy - sh * 0.62, w: sw, h: sh };
        dbg = { x: p[0], y: p[1], ang, flip, hit };
        if (!parked) {
          cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(p[0], p[1], 5, 0, 6.283); cx.fill();
          cx.fillStyle = '#ff3b3b'; cx.beginPath(); cx.arc(p[0], p[1], 3.4, 0, 6.283); cx.fill();
        }
      }
      // 우리 집 표시: 점 아래에 "우리 집" 이름표 (썰매는 점 위쪽에 그려져서 겹치지 않아요)
      const hs = homeStop();
      if (hs && isVisible(hs.lon, hs.lat)) {
        const p = projection([hs.lon, hs.lat]);
        // 금색 집 모양 핀 (산타 위치의 빨간 점과 헷갈리지 않게)
        cx.save(); cx.translate(p[0], p[1]); cx.scale(1.6, 1.6); cx.translate(-p[0], -p[1]);
        cx.fillStyle = '#ffd166'; cx.strokeStyle = '#fff'; cx.lineWidth = 1.6;
        cx.beginPath(); cx.moveTo(p[0], p[1] - 7); cx.lineTo(p[0] + 6, p[1] - 1); cx.lineTo(p[0] + 4, p[1] - 1); cx.lineTo(p[0] + 4, p[1] + 5);
        cx.lineTo(p[0] - 4, p[1] + 5); cx.lineTo(p[0] - 4, p[1] - 1); cx.lineTo(p[0] - 6, p[1] - 1); cx.closePath(); cx.stroke(); cx.fill();
        cx.fillStyle = '#b0541e'; cx.fillRect(p[0] - 1.3, p[1] + 1, 2.6, 4);
        cx.restore();
        cx.font = '700 13px system-ui, sans-serif';
        const label = '우리 집';
        const tw = cx.measureText(label).width + 14;
        const bx = p[0] - tw / 2, by = p[1] + 16;
        cx.fillStyle = 'rgba(255,255,255,0.96)';
        
        if (cx.roundRect) { cx.beginPath(); cx.roundRect(bx, by, tw, 22, 11); cx.fill(); } else cx.fillRect(bx, by, tw, 22);
        cx.fillStyle = '#1b2550'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillText(label, p[0], by + 11.5);
        cx.textAlign = 'start'; cx.textBaseline = 'alphabetic';
      }
    }
  }

  function drawVillage(x, y, s) {
    cx.save(); cx.translate(x, y); cx.scale(s, s);
    // 집
    cx.fillStyle = '#7a3e1d'; cx.fillRect(-12, -8, 16, 11);
    cx.fillStyle = '#e8423f';
    cx.beginPath(); cx.moveTo(-14, -8); cx.lineTo(-4, -16); cx.lineTo(6, -8); cx.closePath(); cx.fill();
    cx.fillStyle = '#fff'; cx.fillRect(-14, -9, 20, 2);
    cx.fillStyle = '#ffd166'; cx.fillRect(-8, -5, 4, 4);
    // 사탕 기둥
    cx.fillStyle = '#fff'; cx.fillRect(8, -16, 3, 19);
    cx.fillStyle = '#e8423f';
    for (let i = 0; i < 4; i++) cx.fillRect(8, -15 + i * 5, 3, 2);
    cx.beginPath(); cx.arc(9.5, -17, 2.5, 0, 6.283); cx.fillStyle = '#ffd166'; cx.fill();
    cx.restore();
  }

  // 썰매 그림 (오른쪽을 보는 모습 기준)
  function drawSleigh(c, x, y, ang, flip, s, t, asleep) {
    const g0 = c.createRadialGradient(x, y, 2, x, y, 34 * s);
    g0.addColorStop(0, 'rgba(255,230,150,0.3)'); g0.addColorStop(1, 'rgba(255,230,150,0)');
    c.fillStyle = g0; c.beginPath(); c.arc(x, y, 34 * s, 0, 6.283); c.fill();
    Art.drawSleigh(c, x, y, 92 * s, flip, ang);
    if (asleep) {
      c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif';
      c.fillText('z', x + 10 * s, y - 30 * s - (t / 200 % 6)); c.fillText('Z', x + 16 * s, y - 37 * s - (t / 260 % 6));
    }
  }

  // ---------- 글자 정보 ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  function setCountdown(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    $('cdD').textContent = Math.floor(s / 86400);
    $('cdH').textContent = pad(Math.floor(s % 86400 / 3600));
    $('cdM').textContent = pad(Math.floor(s % 3600 / 60));
    $('cdS').textContent = pad(s % 60);
  }

  function setIco(el, n) { if (el.dataset.ic !== n) { el.dataset.ic = n; el.innerHTML = App.ic(n); } }
  // '자동': 이 기기 시간으로 25일 0시부터, 같은 시간대의 마지막 도시 배달이 끝날 때까지
  function autoHome(R) {
    const from = new Date(R.year, 11, 25, 0, 0, 0).getTime();
    const off = -new Date(from).getTimezoneOffset() / 60;
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* 모르면 시차로만 */ }
    const korea = off === 9 && (!tz || /Seoul|Pyongyang|ROK/.test(tz)); // 일본도 같은 시간대라 이름까지 봐요
    const near = R.stops.filter((s) => (korea ? KR.includes(s.name) : s.off === off));
    const to = near.length ? Math.max(...near.map((s) => s.arr)) + Route.STAY : from + 55 * 60e3;
    return { from, to, korea };
  }
  // 산타가 우리 동네에 오는 때와 떠나는 때
  function homeTimes(R) {
    const hs = homeCity ? R.stops.find((s) => s.name === homeCity) : null;
    return hs ? { from: hs.arr, to: hs.arr + Route.STAY } : autoHome(R);
  }
  function leftStr(ms) {
    const m = Math.max(1, Math.ceil(ms / 60e3)), h = Math.floor(m / 60);
    return [h ? h + '시간' : '', m % 60 ? m % 60 + '분' : ''].filter(Boolean).join(' ');
  }
  function waitTip(ms) {
    return `산타가 ${leftStr(ms)} 뒤에 와요. ${ms <= 4 * 3600e3 ? '이제 잘 준비를 해요!' : '기다리는 동안 산타를 따라가 봐요!'}`;
  }
  function doneTip(now, from) {
    return now < from + 12 * 3600e3 ? '아침에 트리 밑을 확인해 봐요' : '메리 크리스마스! 즐거운 하루 보내요';
  }

  // ---------- 우리 동네 고르기 ----------
  const KR = ['서울', '인천', '대전', '대구', '광주', '부산', '제주'];
  let homeCity = '';
  try { homeCity = Store.get('sr_home') || ''; } catch (e) { homeCity = ''; }
  function homeStop() { return homeCity && R ? R.stops.find((s) => s.name === homeCity) || null : null; }
  function initHomePicker() {
    const sel = $('homeCity');
    const R0 = Route.build(2026);
    const names = R0.stops.map((s) => s.name);
    const add = (parent, v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; parent.appendChild(o); };
    add(sel, '', '자동 (이 기기 시간)');
    const g1 = document.createElement('optgroup'); g1.label = '우리나라';
    KR.filter((n) => names.includes(n)).forEach((n) => add(g1, n, n));
    sel.appendChild(g1);
    const g2 = document.createElement('optgroup'); g2.label = '세계 도시 (가나다순)';
    names.filter((n) => !KR.includes(n)).sort((a, b) => a.localeCompare(b, 'ko')).forEach((n) => add(g2, n, n));
    sel.appendChild(g2);
    if (!names.includes(homeCity)) homeCity = '';
    sel.value = homeCity;
    sel.addEventListener('change', () => {
      homeCity = sel.value;
      Store.set('sr_home', homeCity);
      Sound.tap();
      lastUi = 0;
      const hs = homeStop();
      if (hs) { rotTo(hs); showBubble(`우리 동네는 ${hs.name}! 지구본에 \u2018우리\u00a0집\u2019 이름표를 붙였어요`, 2500); }
    });
  }
  function rotTo(s) {
    setFollow(false);
    rot = [-s.lon, -Math.max(-55, Math.min(60, s.lat))];
  }
  function dayLabel(t) {
    const d = new Date(t);
    const md = `${d.getMonth() + 1}월\u00a0${d.getDate()}일`;
    if (d.getHours() === 0) return `${md}\u00a00시\u00a0${String(d.getMinutes()).padStart(2, '0')}분`;
    return `${md}\u00a0${App.timeStr(t)}`;
  }

  function updateUi(now) {
    const tag = $('statusTag'), big = $('statusBig'), small = $('statusSmall');
    const rehearsing = !!Clock.rehearsal, replay = rehearsing && Clock.rehearsal.replay;
    $('countdown').hidden = S.phase !== 'before';
    tag.classList.toggle('live', S.phase === 'flying');
    if (S.phase === 'before') {
      tag.textContent = '북극 마을 · 출발 준비 중';
      big.textContent = '산타 출발까지';
      setCountdown(R.depart - now);
      small.textContent = `${App.timeStr(R.depart, true)} 출발 · ${PREP[prepIdx % PREP.length]}`;
      $('subTitle').textContent = '산타가 출발 준비를 하고 있어요';
    } else if (S.phase === 'flying') {
      tag.textContent = replay ? '올해 비행 다시 보는 중' : rehearsing ? '리허설 비행 중' : '실시간 추적 중';
      if (S.delivering) {
        big.textContent = `${josaEseo(S.at.name)} 선물 배달 중!`;
        small.textContent = S.at.fact || Route.genericLine(S.at.i);
      } else if (S.next && S.next.pole) {
        big.textContent = '북극 마을로 돌아가는 중';
        small.textContent = '모든 선물을 다 나눠 줬어요. 순록들이 집으로 신나게 달려가요!';
      } else {
        big.textContent = `${josaRo(S.next.name)} 날아가는 중`;
        small.textContent = S.at.pole ? '북극 마을을 떠났어요! 첫 배달지로 출발!' : `방금 ${S.at.name} 배달을 끝냈어요. ${Route.genericLine(S.at.i + 3)}`;
      }
      $('subTitle').textContent = replay ? '올해 비행을 빠르게 다시 보기' : rehearsing ? '리허설: 실제 비행을 빠르게 미리 보기' : '지금 산타가 하늘을 날고 있어요!';
    } else {
      tag.textContent = '배달 완료';
      big.textContent = '모든 선물 배달 끝!';
      small.textContent = '산타는 북극에서 푹 자는 중이에요. 내년에 또 만나요!';
      $('subTitle').textContent = '올해 배달을 모두 마쳤어요';
    }

    $('stGifts').textContent = App.unit(S.gifts, '개');
    $('stKm').textContent = Math.round(S.km).toLocaleString('ko-KR') + 'km';
    $('stCookies').textContent = App.unit(S.gifts / 2500, '개');
    showFollow();
    const nl = $('stNextLabel'), nv = $('stNext'), ni = $('stNextIco');
    if (S.phase === 'before') { nl.textContent = '첫 도착지'; nv.textContent = R.stops[0].name; setIco(ni, 'pin'); }
    else if (S.phase === 'after') { nl.textContent = '지금 있는 곳'; nv.textContent = '북극 마을'; setIco(ni, 'village'); }
    else if (S.delivering) { nl.textContent = '지금 있는 곳'; nv.textContent = S.at.name; setIco(ni, 'pin'); }
    else {
      nl.textContent = '다음 도착지';
      nv.textContent = `${S.next.name} · ${leftStr(S.next.arr - now)} 뒤`;
      setIco(ni, 'pin');
    }

    // 우리 동네
    const tip = $('homeTip');
    const hs = homeStop();
    if (hs) {
      const deliverEnd = hs.arr + Route.STAY;
      const atHome = now >= hs.arr && now < deliverEnd;
      $('homeTitle').textContent = now >= deliverEnd ? `${hs.name} 배달 완료` : atHome ? `지금 ${hs.name}에 왔어요!` : `${hs.name} 도착 예상`;
      $('homeTime').textContent = now >= deliverEnd ? `${dayLabel(hs.arr)}에 다녀갔어요` : atHome ? '선물 내려놓는 중' : `${dayLabel(hs.arr)} 무렵`;
      if (now >= deliverEnd) tip.textContent = doneTip(now, hs.arr);
      else if (atHome) tip.textContent = '쉿! 산타가 바로 우리 동네에 있어요. 눈을 꼭 감아요!';
      else if (S.phase === 'flying') tip.textContent = waitTip(hs.arr - now);
      else tip.textContent = '산타는 아이들이 잠든 집에만 들러요. 일찍 자야 해요!';
    } else {
      const { from: home, to: homeDone, korea } = autoHome(R);
      const hm = new Date(home);
      const homeLabel = `${hm.getMonth() + 1}월\u00a0${hm.getDate()}일\u00a00시(자정)`;
      $('homeTime').textContent = now >= homeDone ? `${homeLabel}쯤 다녀갔어요` : now >= home ? (korea ? '지금 우리나라에 선물 배달 중이에요' : '지금 우리 동네 근처를 돌고 있어요') : `${homeLabel} 무렵`;
      $('homeTitle').textContent = now >= homeDone ? '우리 동네 배달 완료' : now >= home ? '우리 동네 배달 중' : '우리 동네 도착 예상';
      if (now >= home && now < homeDone) tip.textContent = `${homeLabel}부터 ${korea ? '우리나라' : '우리 동네 근처'} 곳곳을 돌고 있어요. 꿈나라에서 기다려요!`;
      else if (now >= home) tip.textContent = doneTip(now, home);
      else if (S.phase === 'flying') tip.textContent = waitTip(home - now);
      else tip.textContent = '산타는 아이들이 잠든 집에만 들러요. 일찍 자야 해요!';
    }

    const rb = rehearsing ? ['stop', replay ? '다시 보기 그만하기' : '미리 보기 그만하기'] : S.phase === 'after' ? ['replay', '올해 비행 다시 보기'] : ['sparkle', '리허설 비행 보기'];
    if ($('rehearsalBtn').dataset.k !== rb[1]) { $('rehearsalBtn').dataset.k = rb[1]; $('rehearsalBtn').innerHTML = App.ic(rb[0]) + ' ' + rb[1]; }
    $('rehearsalBtn').hidden = !rehearsing && S.phase === 'flying';
  }

  function updateLog() {
    const ul = $('logList');
    ul.textContent = '';
    if (S.phase === 'before') {
      const li = document.createElement('li');
      li.innerHTML = '<span class="empty">산타가 출발하면 여기에 배달&nbsp;기록이 쌓여요.</span>';
      ul.appendChild(li);
      return;
    }
    const upto = Math.min(S.k, R.pts.length - 1);
    const from = 0;
    let lastDay = '';
    for (let i = upto; i >= from; i--) {
      const p = R.pts[i];
      const dd = new Date(p.arr);
      const day = `${dd.getMonth() + 1}월 ${dd.getDate()}일`;
      if (day !== lastDay) {
        lastDay = day;
        const dl = document.createElement('li'); dl.className = 'day'; dl.textContent = day;
        ul.appendChild(dl);
      }
      const li = document.createElement('li');
      const tm = document.createElement('time'); tm.textContent = App.timeStr(p.arr);
      const body = document.createElement('div'); body.className = 'lg-body';
      const city = document.createElement('span'); city.className = 'lg-city';
      if (p.pole) {
        city.textContent = p.end ? '북극 마을 도착' : '북극 마을 출발';
        body.appendChild(city);
        body.appendChild(document.createTextNode(p.end ? '올해 배달 끝! 순록들은\u00a0꿀잠' : '썰매가 하늘로\u00a0붕!'));
      } else {
        city.textContent = p.name;
        body.appendChild(city);
        body.appendChild(document.createTextNode(`선물 ${App.unit(p.gifts, '개')} 배달`));
      }
      li.appendChild(tm); li.appendChild(body);
      ul.appendChild(li);
    }
  }

  // ---------- 매 프레임 ----------
  function frame(dt, t, isCurrent) {
    const now = Clock.now();
    if (!R || (!Clock.rehearsal && t - lastSched > 10000)) {
      lastSched = t;
      const nr = Clock.rehearsal ? Clock.rehearsal.R : Route.scheduleFor(now);
      if (!R || nr.year !== R.year) { R = nr; lastK = -1; }
    }
    S = Route.stateAt(R, now);
    if (S.phase !== lastPhase) {
      // 산타가 출발하면 다시 따라가요
      if (lastPhase === 'before' && S.phase === 'flying') setFollow(true);
      lastPhase = S.phase; logOld = true;
    }
    // 목표 회전
    if (follow) {
      let tl, tp;
      if (S.phase === 'flying') { tl = -S.lon; tp = -Math.max(-55, Math.min(60, S.lat)); }
      else { rot[0] = (rot[0] + 2 * dt) % 360; tl = rot[0]; tp = -62; }
      const d = ((tl - rot[0]) % 360 + 540) % 360 - 180;
      const k = snapped ? Math.min(1, dt * 2.5) : 1;
      snapped = true;
      rot[0] += d * k; rot[1] += (tp - rot[1]) * k;
    }
    if (!isCurrent) return;
    if (S.k !== lastK || logOld) {
      logOld = false;
      if (lastK >= 0 && S.phase === 'flying' && S.at && !S.at.pole && S.k === lastK + 1) {
        Sound.bell(1175);
        if (homeCity && S.at.name === homeCity) {
          showBubble(`우리 동네 ${S.at.name}에 산타가 왔어요!`, 5000);
          App.confetti(60); Sound.jingle();
        } else if (S.at.fact) showBubble(`${S.at.name}: ${S.at.fact}`, 4500);
      }
      lastK = S.k;
      updateLog();
    }
    if (t - lastUi > 250) {
      lastUi = t;
      if (Math.floor(t / 5000) !== prepIdx) prepIdx = Math.floor(t / 5000);
      updateUi(now);
    }
    if (bubbleUntil && performance.now() > bubbleUntil) { $('globeBubble').hidden = true; bubbleUntil = 0; }
    if (t - lastDraw >= 30) { lastDraw = t; draw(t); }
  }

  function onRehearsal(on) {
    R = null; lastK = -1;
    $('globeBubble').hidden = true; bubbleUntil = 0;
    setFollow(true);
    resize(); // 리허설 막대 자리만큼 지구본 크기가 달라져요
    if (on) { zoom = Math.max(zoom, 1); App.show('radar'); $('tab-radar').scrollTop = 0; }
  }

  App.register('radar', {
    init,
    resize,
    frame,
    onRehearsal,
    show() { requestAnimationFrame(() => { resize(); lastUi = 0; }); },
    hide() { },
  });
  window.Radar = { get state() { return S; }, get route() { return R; }, homeTimes };
  if (window.DEV) Object.defineProperty(Radar, '_dbg', { get() { return dbg; } });
})();

/*
 * 뽀짝 대작전 — 캐릭터·건물 그림 (코드로 그린 오리지널)
 * 햄찌 연합(주황 햄스터) / 펭귄 원정대(남색 펭귄) / 토끼 악단(하얀 토끼)
 *
 * 모든 그림은 반지름 1 기준으로 그리고, 화면 배율에 맞춰 한 번만 캔버스에 구워 두었다가 다시 써요.
 * 구울 때 바깥 테두리(스티커 같은 외곽선)와 그림자·빛을 함께 넣어서 작은 폰에서도 또렷하게 보여요.
 * 유닛의 원점은 몸 가운데이고, 오른쪽을 보는 모습이에요. 땅은 y = +0.95 근처예요.
 */
(function (root) {
  'use strict';

  const PAL = {
    ham: {
      body: '#f5a95b', shade: '#d47f3a', light: '#ffd6a3', belly: '#fff3df', ear: '#e58a4e', inner: '#ffb3c4', nose: '#ff8fa3',
      line: '#5a3418', accent: '#ff7a2f', accent2: '#ffd23f', cloth: '#e85d3a', cloth2: '#ffcf4a', metal: '#c9c2b8', wood: '#a8703f', wood2: '#7a4b2a',
      wall: '#e7bb85', wall2: '#c99256', roof: '#b5653a', roof2: '#8f4a28', door: '#6b3e26', trim: '#fff1dc', glass: '#fff6c8', flag: '#ff7a2f',
      leaf: '#6cc36b', leaf2: '#3f8f3f', shot: '#8a5a3c',
    },
    pen: {
      body: '#33496f', shade: '#1f2d4b', light: '#5b77a6', belly: '#ffffff', ear: '#33496f', inner: '#ffffff', nose: '#ffa53d',
      line: '#121a30', accent: '#3d9bff', accent2: '#9fe0ff', cloth: '#3d9bff', cloth2: '#ff5d73', metal: '#d8ecff', wood: '#8fb7d8', wood2: '#5a86ad',
      wall: '#f2faff', wall2: '#c4def2', roof: '#9fd3ff', roof2: '#5fa9e6', door: '#4a7fb0', trim: '#d9efff', glass: '#e8fbff', flag: '#3d9bff',
      leaf: '#bfe6ff', leaf2: '#7fb7e6', shot: '#ffffff',
    },
    bun: {
      body: '#f8f3fc', shade: '#d3c4e6', light: '#ffffff', belly: '#fff8ee', ear: '#f8f3fc', inner: '#ffb3c8', nose: '#ff7fa8',
      line: '#3b2c55', accent: '#ff8fb0', accent2: '#ffd23f', cloth: '#9b5de5', cloth2: '#ffd23f', metal: '#f2c14e', wood: '#b07a4a', wood2: '#7a5232',
      wall: '#fff1dc', wall2: '#f0cfa0', roof: '#9b5de5', roof2: '#7d4cc0', door: '#6b4a2a', trim: '#fff7c8', glass: '#fff3b0', flag: '#9b5de5',
      leaf: '#6cc36b', leaf2: '#3f8f3f', shot: '#ffd23f',
    },
  };
  const OUTLINE = { ham: '#4a2810', pen: '#0d1426', bun: '#3a2b52' };
  // 꾸미기(스킨): 진영마다 색을 바꾼 옷 3벌. 모양과 능력치는 그대로예요
  const SKINS = {
    ham: {
      choco: { out: '#2e1a0c', pal: { body: '#9a6a48', shade: '#74492e', light: '#c79a74', ear: '#83553a', cloth: '#5b3a8a', cloth2: '#ffd23f', accent: '#ff8fb0', flag: '#ff8fb0', roof: '#5b3a8a', roof2: '#41286a' } },
      snow: { out: '#5a5048', pal: { body: '#fbf7f2', shade: '#ddd2c6', light: '#ffffff', ear: '#efe4d8', cloth: '#5fb7ff', cloth2: '#ffffff', accent: '#5fb7ff', flag: '#5fb7ff', roof: '#8fd0ff', roof2: '#5fa9e6', wall: '#f8f2ea' } },
      berry: { out: '#4a1030', pal: { body: '#ffb3c8', shade: '#e8849f', light: '#ffd9e4', ear: '#f08fae', cloth: '#d6336c', cloth2: '#7ee081', accent: '#d6336c', flag: '#d6336c', roof: '#d6336c', roof2: '#a8204e', leaf: '#7ee081' } },
    },
    pen: {
      sunset: { out: '#2a0f1a', pal: { body: '#a8455e', shade: '#7c2c42', light: '#d0708a', ear: '#a8455e', nose: '#ffd23f', cloth: '#ff9f43', cloth2: '#ffd23f', accent: '#ff9f43', flag: '#ff9f43', roof: '#ffb38a', roof2: '#e8845a' } },
      mint: { out: '#0c2a24', pal: { body: '#2f8f7c', shade: '#1d6658', light: '#5cc0aa', ear: '#2f8f7c', cloth: '#7ee8c8', cloth2: '#ffffff', accent: '#3dd6b0', flag: '#3dd6b0', roof: '#a9f0dc', roof2: '#62cdb0' } },
      night: { out: '#05060f', pal: { body: '#1c1f33', shade: '#0e1020', light: '#3a3f63', ear: '#1c1f33', belly: '#e6e9ff', nose: '#ffd23f', cloth: '#7b5cff', cloth2: '#ffd23f', accent: '#b9a6ff', flag: '#7b5cff', roof: '#4b3fa8', roof2: '#33297a', glass: '#fff6a0' } },
    },
    bun: {
      cocoa: { out: '#2a1a12', pal: { body: '#c9a27e', shade: '#a07a58', light: '#e3c6a8', ear: '#c9a27e', cloth: '#4f8a3c', cloth2: '#ffd23f', accent: '#ff8fb0', flag: '#4f8a3c', roof: '#4f8a3c', roof2: '#386a2a' } },
      peach: { out: '#4a2418', pal: { body: '#ffd2b8', shade: '#f0a988', light: '#ffeadc', ear: '#ffd2b8', cloth: '#ff7a59', cloth2: '#fff1a8', accent: '#ff7a59', flag: '#ff7a59', roof: '#ff9a7a', roof2: '#e8704e' } },
      sky: { out: '#132a4a', pal: { body: '#cfe6ff', shade: '#9fc4ec', light: '#f0f7ff', ear: '#cfe6ff', inner: '#ffc2dc', cloth: '#3d7bff', cloth2: '#ffe066', accent: '#3d7bff', flag: '#3d7bff', roof: '#7aa8ff', roof2: '#4f7fe0' } },
      lilac: { out: '#2a1748', pal: { body: '#e6d6ff', shade: '#c0a8ee', light: '#f6efff', ear: '#e6d6ff', inner: '#ffb3d9', cloth: '#8a5cff', cloth2: '#ffe066', accent: '#8a5cff', flag: '#8a5cff', roof: '#a98bff', roof2: '#7a5ae0' } },
      mocha: { out: '#1f130c', pal: { body: '#7a5a46', shade: '#5a402f', light: '#a07e66', ear: '#7a5a46', inner: '#e8b49a', cloth: '#f2e2c4', cloth2: '#c8893d', accent: '#c8893d', flag: '#c8893d', roof: '#9a6a4a', roof2: '#6f4a32', wall: '#e6d2b6' } },
    },
  };
  // 새 진영 스킨 (색만 바뀌어요)
  Object.assign(SKINS.ham, {
    mango: { out: '#4a2a00', pal: { body: '#ffc23d', shade: '#e09a1a', light: '#ffe08a', ear: '#f0a82a', cloth: '#3dbb6a', cloth2: '#ffffff', accent: '#3dbb6a', flag: '#3dbb6a', roof: '#3dbb6a', roof2: '#2a8f4e', leaf: '#3dbb6a' } },
    ninja: { out: '#0a0a12', pal: { body: '#5a5a6e', shade: '#3c3c4e', light: '#7e7e94', ear: '#4a4a5c', cloth: '#1d1d2b', cloth2: '#ff4d6d', accent: '#ff4d6d', flag: '#ff4d6d', roof: '#2b2b3d', roof2: '#1a1a28', wall: '#8a8aa0' } },
  });
  Object.assign(SKINS.pen, {
    cherry: { out: '#3a0a18', pal: { body: '#d94a6e', shade: '#ab3050', light: '#f27a98', ear: '#d94a6e', nose: '#ffd23f', cloth: '#ffffff', cloth2: '#7ee081', accent: '#ff9cc6', flag: '#ff9cc6', roof: '#ffb3c8', roof2: '#e8849f' } },
    ice: { out: '#0e3048', pal: { body: '#9ee0ff', shade: '#6cbbe6', light: '#d4f4ff', ear: '#9ee0ff', belly: '#ffffff', nose: '#5fb7ff', cloth: '#ffffff', cloth2: '#5fb7ff', accent: '#5fb7ff', flag: '#ffffff', roof: '#d4f4ff', roof2: '#9ee0ff', glass: '#ffffff' } },
  });
  // 왕실 스킨: 진영마다 같은 금빛·보랏빛
  const ROYAL = { cloth: '#7b3fe4', cloth2: '#ffd23f', accent: '#ffd23f', flag: '#7b3fe4', roof: '#7b3fe4', roof2: '#5a26b8', trim: '#ffe9a0', metal: '#ffd23f', glass: '#fff6a0' };
  SKINS.ham.royal = { out: '#3a1d00', pal: Object.assign({ body: '#ffb36b', shade: '#e08a3e', light: '#ffd9b0' }, ROYAL) };
  SKINS.pen.royal = { out: '#0c0a24', pal: Object.assign({ body: '#2a2f5e', shade: '#1a1e44', light: '#4a5290' }, ROYAL) };
  SKINS.bun.royal = { out: '#2a1636', pal: Object.assign({ body: '#fff6fb', shade: '#e8d0ee', light: '#ffffff', inner: '#ffb3d9' }, ROYAL) };
  // 유닛 스킨 (한 종류 유닛에만, 진영 상관없이 같은 색)
  const USKIN = {
    ugold: { out: '#5a3a00', pal: { body: '#ffd24a', shade: '#e0a51e', light: '#fff0a0', ear: '#f0b832', cloth: '#fff3c0', cloth2: '#e39a2d', accent: '#ffffff', metal: '#fff3c0', wood: '#e0a51e', wood2: '#a87412' } },
    ucandy: { out: '#5a1040', pal: { body: '#ffc4e1', shade: '#f094c0', light: '#ffe6f2', ear: '#ffb0d6', cloth: '#7ee8e0', cloth2: '#ffe066', accent: '#ff5da2', metal: '#ffffff', wood: '#ff9cc6', wood2: '#e86aa6' } },
    ushadow: { out: '#05030c', pal: { body: '#46405e', shade: '#2e2a42', light: '#6a6390', ear: '#3a3550', belly: '#8a84b0', cloth: '#1c1830', cloth2: '#b9a6ff', accent: '#b9a6ff', metal: '#8a84b0', wood: '#2e2a42', wood2: '#1c1830' } },
  };
  for (const f in SKINS) Object.assign(SKINS[f], USKIN);
  // 잠깐 그 진영 색을 스킨 색으로 바꿔 그려요 (그리는 함수들이 PAL[fac] 를 그때그때 읽어요)
  function withSkin(fac, skin, fn) {
    const sk = skin && SKINS[fac] && SKINS[fac][skin];
    if (!sk) return fn();
    const p0 = PAL[fac], o0 = OUTLINE[fac];
    PAL[fac] = Object.assign({}, p0, sk.pal); OUTLINE[fac] = sk.out || o0;
    try { return fn(); } finally { PAL[fac] = p0; OUTLINE[fac] = o0; }
  }

  // ---------- 기본 도형 ----------
  function circle(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function ellipse(ctx, x, y, rx, ry, fill, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function star(ctx, x, y, r, fill, rot) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.5 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function line(ctx, pts, w, col, cap) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  // 둥근 몸에 빛과 그림자를 넣어요 (구울 때만 쓰니 그라데이션도 괜찮아요)
  function shaded(ctx, x, y, rx, ry, base, shade, light, rot) {
    const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry) * 1.05);
    g.addColorStop(0, light); g.addColorStop(0.45, base); g.addColorStop(1, shade);
    ellipse(ctx, x, y, rx, ry, g, rot);
  }
  function lin(ctx, x0, y0, x1, y1, a, b) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function shine(ctx, x, y, rx, ry, a) { ellipse(ctx, x, y, rx, ry, `rgba(255,255,255,${a || 0.55})`, -0.5); }

  // ---------- 얼굴 ----------
  // expr: happy | blink | angry | hurt | dead | sing
  function eyes(ctx, fac, expr, P) {
    const big = false;
    const E = fac === 'ham' ? [[0.16, -0.3], [0.56, -0.32]] : fac === 'pen' ? [[0.2, -0.4], [0.56, -0.4]] : [[0.14, -0.36], [0.52, -0.38]];
    const er = big ? 0.15 : 0.12;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const [x, y] = E[i];
      if (big) { circle(ctx, x, y, 0.24, P.body); circle(ctx, x + 0.02, y, 0.19, '#ffffff'); }
      if (expr === 'joy') {
        // 웃는 눈 ^ ^
        ctx.beginPath(); ctx.arc(x, y + 0.05, er * 0.95, Math.PI * 1.15, Math.PI * 1.85); ctx.lineWidth = 0.075; ctx.strokeStyle = '#2a1e1e'; ctx.stroke();
        continue;
      }
      if (expr === 'sad') {
        // 축 처진 눈 + 눈물
        ctx.beginPath(); ctx.arc(x, y - 0.03, er * 0.9, Math.PI * 0.15, Math.PI * 0.85); ctx.lineWidth = 0.07; ctx.strokeStyle = '#2a1e1e'; ctx.stroke();
        if (i === 1) { ctx.beginPath(); ctx.moveTo(x + 0.02, y + 0.06); ctx.quadraticCurveTo(x + 0.11, y + 0.2, x + 0.02, y + 0.24); ctx.quadraticCurveTo(x - 0.07, y + 0.2, x + 0.02, y + 0.06); ctx.fillStyle = '#8fd8ff'; ctx.fill(); }
        continue;
      }
      if (expr === 'blink' || expr === 'sing') {
        ctx.beginPath(); ctx.arc(x, y + 0.03, er * 0.9, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 0.07; ctx.strokeStyle = '#2a1e1e'; ctx.stroke();
      } else if (expr === 'hurt') {
        const s = i === 0 ? 1 : -1;
        line(ctx, [x - 0.09 * s, y - 0.08, x + 0.06 * s, y, x - 0.09 * s, y + 0.08], 0.065, '#2a1e1e');
      } else if (expr === 'dead') {
        line(ctx, [x - 0.08, y - 0.08, x + 0.08, y + 0.08], 0.06, '#2a1e1e'); line(ctx, [x + 0.08, y - 0.08, x - 0.08, y + 0.08], 0.06, '#2a1e1e');
      } else {
        ellipse(ctx, x + 0.02, y, er * 0.85, er * 1.08, '#2a1e1e');
        circle(ctx, x - 0.015, y - 0.05, er * 0.36, '#ffffff');
        circle(ctx, x + 0.05, y + 0.04, er * 0.16, 'rgba(255,255,255,0.8)');
        if (expr === 'worry') {
          // 걱정 눈썹: 가운데가 올라가요
          const s = i === 0 ? 1 : -1;
          line(ctx, [x - 0.1 * s, y - er * 1.3, x + 0.08 * s, y - er * 1.75], 0.05, fac === 'pen' ? '#ffffff' : P.line);
        }
        if (expr === 'angry') {
          // 눈썹: 가운데로 내려가요
          const s = i === 0 ? -1 : 1;
          line(ctx, [x - 0.12 * s * -1 - 0.0, y - er * 1.6 - (i === 0 ? 0.04 : 0.0), x + 0.1, y - er * 1.2 + (i === 0 ? 0.03 : -0.02) * 1], 0.055, fac === 'pen' ? '#ffffff' : P.line);
        }
      }
    }
  }
  function mouth(ctx, fac, expr, P) {
    if (fac === 'pen') {
      // 부리 (열리면 공격·노래)
      const open = expr === 'angry' || expr === 'sing' || expr === 'hurt' || expr === 'joy';
      poly(ctx, [0.62, -0.28, 0.98, -0.2, 0.62, -0.12], P.nose);
      poly(ctx, [0.62, -0.28, 0.98, -0.2, 0.62, -0.2], '#ffc477');
      if (open) poly(ctx, [0.62, -0.14, 0.9, -0.08, 0.62, -0.02], '#e07d20');
      ellipse(ctx, 0.5, -0.08, 0.11, 0.07, 'rgba(255,120,150,0.45)');
      return;
    }
    if (fac === 'ham') {
      ellipse(ctx, 0.44, -0.12, 0.2, 0.15, P.belly);
      ellipse(ctx, 0.5, -0.17, 0.07, 0.05, P.nose);
      ellipse(ctx, 0.7, -0.05, 0.16, 0.11, 'rgba(255,120,140,0.5)');
      if (expr === 'angry' || expr === 'hurt' || expr === 'sing') ellipse(ctx, 0.46, -0.03, 0.07, 0.06, '#8a2f3a');
      else if (expr === 'joy') { ctx.beginPath(); ctx.arc(0.43, -0.07, 0.09, 0, Math.PI); ctx.closePath(); ctx.fillStyle = '#8a2f3a'; ctx.fill(); ellipse(ctx, 0.43, -0.0, 0.045, 0.025, '#ff8fb0'); }
      else if (expr === 'sad' || expr === 'worry') { ctx.beginPath(); ctx.arc(0.42, 0.0, 0.06, Math.PI + 0.3, Math.PI * 2 - 0.3); ctx.lineWidth = 0.04; ctx.strokeStyle = '#6b3e26'; ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(0.42, -0.08, 0.06, 0.2, Math.PI - 0.2); ctx.lineWidth = 0.04; ctx.strokeStyle = '#6b3e26'; ctx.stroke(); }
      // 앞니
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0.42, -0.08, 0.06, 0.06);
      return;
    }
    // 토끼: 분홍 코, ω 입, 수염
    ellipse(ctx, 0.58, -0.1, 0.24, 0.17, P.belly);
    ellipse(ctx, 0.7, 0.02, 0.15, 0.1, 'rgba(255,130,170,0.5)');
    ellipse(ctx, 0.02, -0.12, 0.12, 0.08, 'rgba(255,130,170,0.35)');
    poly(ctx, [0.6, -0.24, 0.74, -0.24, 0.67, -0.15], P.nose);
    circle(ctx, 0.64, -0.23, 0.02, 'rgba(255,255,255,0.8)');
    if (expr === 'angry' || expr === 'sing' || expr === 'hurt' || expr === 'joy') {
      ellipse(ctx, 0.66, -0.04, 0.07, expr === 'sing' || expr === 'joy' ? 0.09 : 0.06, '#8a2f3a');
      ellipse(ctx, 0.66, 0.0, 0.04, 0.025, '#ff8fb0');
    } else if (expr === 'sad' || expr === 'worry') {
      ctx.lineWidth = 0.035; ctx.strokeStyle = P.line;
      ctx.beginPath(); ctx.arc(0.665, -0.02, 0.05, Math.PI + 0.3, Math.PI * 2 - 0.3); ctx.stroke();
    } else {
      ctx.lineWidth = 0.035; ctx.strokeStyle = P.line;
      ctx.beginPath(); ctx.arc(0.62, -0.1, 0.045, 0.1, Math.PI - 0.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(0.71, -0.1, 0.045, 0.1, Math.PI - 0.1); ctx.stroke();
    }
    // 앞니
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0.635, -0.075, 0.05, 0.045);
    // 수염
    for (const [y0, y1] of [[-0.15, -0.22], [-0.11, -0.09]]) line(ctx, [0.8, y0, 1.02, y1], 0.022, 'rgba(90,70,120,0.6)');
  }

  // ---------- 몸 ----------
  // st: { leg: 걸음 위상(0~1, 없으면 서 있기), expr, tadpole }
  function feet(ctx, fac, P, leg, front) {
    const ph = leg === undefined ? -1 : leg;
    const sw = ph < 0 ? 0 : Math.sin(ph * Math.PI * 2);
    const lift = ph < 0 ? 0 : Math.max(0, Math.cos(ph * Math.PI * 2));
    const col = fac === 'pen' ? '#ffa53d' : fac === 'bun' ? P.shade : P.ear;
    const pts = front ? [[0.3 + sw * 0.22, 0.88 - lift * 0.1]] : [[-0.25 - sw * 0.22, 0.9 - (ph < 0 ? 0 : Math.max(0, -Math.cos(ph * Math.PI * 2))) * 0.1]];
    for (const [x, y] of pts) {
      if (fac === 'bun') { ellipse(ctx, x + 0.08, y, 0.32, 0.12, '#efe6f7'); ellipse(ctx, x + 0.06, y + 0.04, 0.24, 0.06, col); circle(ctx, x + 0.3, y + 0.03, 0.035, P.inner); }
      else if (fac === 'pen') { poly(ctx, [x - 0.18, y + 0.08, x + 0.28, y + 0.08, x + 0.22, y - 0.06, x - 0.1, y - 0.08], col); }
      else ellipse(ctx, x + 0.04, y, 0.22, 0.12, col);
    }
  }
  function body(ctx, fac, P, st) {
    const expr = st.expr || 'happy';
    feet(ctx, fac, P, st.leg, false);
    if (fac === 'ham') {
      // 귀
      circle(ctx, -0.42, -0.84, 0.3, P.ear); circle(ctx, -0.42, -0.84, 0.16, P.inner);
      circle(ctx, 0.32, -0.9, 0.3, P.ear); circle(ctx, 0.32, -0.9, 0.16, P.inner);
      // 꼬리
      circle(ctx, -0.98, 0.25, 0.12, P.ear);
      shaded(ctx, 0, 0, 1, 0.98, P.body, P.shade, P.light);
      // 볼주머니와 배
      ellipse(ctx, 0.1, 0.32, 0.6, 0.55, P.belly);
      ellipse(ctx, 0.58, -0.02, 0.32, 0.26, P.belly);
      // 등 줄무늬
      ellipse(ctx, -0.55, -0.35, 0.22, 0.1, 'rgba(160,90,40,0.35)', -0.6);
      ellipse(ctx, -0.7, -0.08, 0.2, 0.08, 'rgba(160,90,40,0.3)', -0.3);
      shine(ctx, -0.35, -0.55, 0.22, 0.12, 0.45);
    } else if (fac === 'pen') {
      // 날개 (뒤)
      ellipse(ctx, -0.82, 0.12, 0.2, 0.48, P.shade, 0.35);
      shaded(ctx, 0, 0, 0.92, 1.04, P.body, P.shade, P.light);
      // 하트 모양 얼굴 가면과 배
      ellipse(ctx, 0.25, -0.38, 0.38, 0.32, P.belly);
      ellipse(ctx, 0.52, -0.36, 0.3, 0.3, P.belly);
      ellipse(ctx, 0.16, 0.36, 0.58, 0.58, P.belly);
      ellipse(ctx, 0.0, 0.62, 0.45, 0.3, 'rgba(180,210,240,0.45)');
      shine(ctx, -0.35, -0.6, 0.22, 0.12, 0.35);
    } else {
      // 긴 귀 (뒤 귀) → 꼬리 → 몸 → 앞 귀
      const ew = st.ear !== undefined ? st.ear : st.leg !== undefined ? Math.sin(st.leg * Math.PI * 2) : 0;
      bunEar(ctx, P, 'back', ew);
      circle(ctx, -0.95, 0.32, 0.2, '#ffffff'); circle(ctx, -0.98, 0.28, 0.1, '#f4eefa');
      shaded(ctx, 0, 0.02, 0.98, 0.95, P.body, P.shade, P.light);
      ellipse(ctx, 0.16, 0.38, 0.6, 0.5, P.belly);
      // 등 무늬 (연보라 점)
      ellipse(ctx, -0.55, -0.25, 0.2, 0.14, 'rgba(180,150,215,0.45)', -0.4);
      shine(ctx, -0.35, -0.5, 0.24, 0.12, 0.5);
      bunEar(ctx, P, 'front', -ew);
    }
    eyes(ctx, fac, expr, P);
    mouth(ctx, fac, expr, P);
    if (!st.tadpole) feet(ctx, fac, P, st.leg, true);
  }
  // 앞발 (무기를 쥐는 손)
  function paw(ctx, fac, P, x, y) {
    if (fac === 'pen') ellipse(ctx, x, y, 0.16, 0.24, P.shade, -0.6);
    else if (fac === 'bun') { circle(ctx, x, y, 0.14, '#efe6f7'); circle(ctx, x + 0.05, y + 0.03, 0.05, P.inner); }
    else circle(ctx, x, y, 0.13, P.ear);
  }

  // ---------- 모자·장비 ----------
  function hardHat(ctx, col, col2) {
    ctx.beginPath(); ctx.arc(0, -0.62, 0.6, Math.PI, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = col2; rrect(ctx, -0.78, -0.66, 1.62, 0.15, 0.07); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; rrect(ctx, -0.32, -1.12, 0.12, 0.42, 0.05); ctx.fill();
  }
  function helmetAcorn(ctx) {
    ctx.beginPath(); ctx.arc(0.02, -0.66, 0.62, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#8f5a2e'; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(60,30,10,0.45)'; ctx.lineWidth = 0.05;
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 0.15, -1.3); ctx.lineTo(i * 0.15 + 0.3, -0.6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * 0.15, -1.3); ctx.lineTo(i * 0.15 - 0.3, -0.6); ctx.stroke(); }
    ctx.restore();
    line(ctx, [0.02, -1.26, 0.12, -1.42], 0.08, '#6b3e26');
  }
  function knitCap(ctx, col, col2, pom) {
    ctx.beginPath(); ctx.arc(0, -0.66, 0.56, Math.PI, 0); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = col2; rrect(ctx, -0.6, -0.72, 1.2, 0.16, 0.08); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.04;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 0.18, -0.74); ctx.lineTo(i * 0.16, -1.12); ctx.stroke(); }
    if (pom) circle(ctx, -0.04, -1.24, 0.15, pom);
  }
  function shako(ctx, col, col2) {
    // 악단 모자
    ctx.fillStyle = col; rrect(ctx, -0.42, -1.5, 0.84, 0.6, 0.08); ctx.fill();
    ctx.fillStyle = col2; ctx.fillRect(-0.42, -1.06, 0.84, 0.1);
    ellipse(ctx, 0, -0.94, 0.52, 0.1, '#2d1f3f');
    circle(ctx, 0, -1.28, 0.1, col2);
    ctx.beginPath(); ctx.moveTo(0.05, -1.5); ctx.quadraticCurveTo(0.35, -1.95, 0.2, -1.7); ctx.quadraticCurveTo(0.0, -1.85, 0.05, -1.5); ctx.fillStyle = '#ff8fb0'; ctx.fill();
  }
  function goggles(ctx, y, col) {
    ctx.fillStyle = col; ctx.fillRect(-0.9, y - 0.05, 1.7, 0.1);
    circle(ctx, 0.2, y, 0.15, '#c8e8ff'); circle(ctx, 0.56, y, 0.15, '#c8e8ff');
    ctx.lineWidth = 0.05; ctx.strokeStyle = '#6b5a4a'; ctx.beginPath(); ctx.arc(0.2, y, 0.15, 0, Math.PI * 2); ctx.arc(0.56, y, 0.15, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, 0.16, y - 0.05, 0.04, '#ffffff'); circle(ctx, 0.52, y - 0.05, 0.04, '#ffffff');
  }
  function scarf(ctx, col, col2, flap) {
    ctx.fillStyle = col; rrect(ctx, -0.7, -0.06, 1.35, 0.2, 0.1); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.55, 0.0); ctx.lineTo(-0.95 - flap * 0.1, 0.25 + flap * 0.08); ctx.lineTo(-0.75 - flap * 0.1, 0.38); ctx.lineTo(-0.42, 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col2; ctx.fillRect(-0.3, -0.06, 0.08, 0.2); ctx.fillRect(0.1, -0.06, 0.08, 0.2);
  }
  // 토끼 귀: 뒤 귀는 왼쪽으로 눕고, 앞 귀는 곧게 서요. wob는 걸을 때 살짝 흔들려요.
  function bunEar(ctx, P, which, wob) {
    const back = which === 'back';
    ctx.save(); ctx.translate(back ? -0.36 : 0.12, -0.7); ctx.rotate((back ? -0.42 : 0.12) + (wob || 0) * 0.08);
    ellipse(ctx, 0, -0.5, 0.21, 0.58, back ? '#e9def4' : P.body);
    ellipse(ctx, 0.02, -0.48, 0.1, 0.42, P.inner);
    if (!back) ellipse(ctx, -0.07, -0.72, 0.05, 0.16, 'rgba(255,255,255,0.7)');
    ctx.restore();
  }
  // 토끼는 모자 위로 귀가 쏙 나와요: 모자를 쓴 다음, 모자 꼭대기(top)보다 위쪽만 귀를 다시 그려요
  function hat(ctx, fac, fn, top) {
    fn();
    if (fac !== 'bun') return;
    ctx.save(); ctx.beginPath(); ctx.rect(-3, -4, 6, 4 + (top === undefined ? -1.0 : top)); ctx.clip();
    bunEar(ctx, PAL.bun, 'back', 0); bunEar(ctx, PAL.bun, 'front', 0);
    ctx.restore();
  }
  function candy(ctx, x, y, s) { star(ctx, x, y, s, '#ff9ad5', 0.2); star(ctx, x, y, s * 0.5, '#ffe27a', 0.2); }

  // ---------- 유닛별 그림 ----------
  // f: { state: idle|walk|atk|hurt|dead, k: 걸음/동작 단계(0~3), carry }
  function drawUnit(ctx, kind, fac, f) {
    const P = PAL[fac];
    const st = f.state;
    const expr = st === 'dead' ? 'dead' : st === 'hurt' ? 'hurt' : st === 'atk' ? 'angry' : f.expr ? f.expr : f.blink ? 'blink' : (kind === 'support' && fac === 'bun' && f.sing) ? 'sing' : 'happy';
    const walkPh = st === 'walk' ? f.k / 4 : undefined;
    const bob = st === 'walk' ? -Math.abs(Math.sin(f.k / 4 * Math.PI * 2)) * 0.07 : 0;
    const strike = st === 'atk' && f.k === 1, wind = st === 'atk' && f.k === 0;
    ctx.save();
    ctx.translate(0, bob);
    if (st === 'hurt') { ctx.translate(-0.08, 0.04); ctx.scale(1.06, 0.92); }

    if (kind === 'tank') { siege(ctx, fac, P, f, expr, strike, wind); ctx.restore(); return; }
    if (kind === 'flyer') { flyer(ctx, fac, P, f, expr, strike, wind); ctx.restore(); return; }
    if (kind === 'scout') { scout(ctx, fac, P, f, expr, strike, wind); ctx.restore(); return; }

    if (kind === 'worker') {
      const tad = false;
      if (fac === 'bun') { ctx.translate(0.05, 0.06); ctx.scale(0.94, 0.94); }
      // 뒤에 메는 것
      if (fac === 'ham') { ellipse(ctx, -0.75, 0.15, 0.32, 0.38, '#c99256'); ellipse(ctx, -0.75, 0.05, 0.22, 0.12, '#a8703f'); }
      if (fac === 'pen') { ctx.fillStyle = '#8fb7d8'; rrect(ctx, -1.25, 0.55, 0.8, 0.22, 0.08); ctx.fill(); line(ctx, [-0.5, 0.62, -0.2, 0.2], 0.05, '#5a86ad'); }
      if (fac === 'bun') {
        // 등에 멘 당근 바구니
        for (const [x, a] of [[-1.02, -0.3], [-0.82, 0.05], [-0.62, 0.3]]) { ctx.save(); ctx.translate(x, -0.12); ctx.rotate(a); ellipse(ctx, -0.06, -0.2, 0.07, 0.16, '#6cc36b', -0.4); ellipse(ctx, 0.06, -0.22, 0.06, 0.15, '#4f9a3c', 0.4); ctx.restore(); }
        ctx.fillStyle = '#c99256'; rrect(ctx, -1.2, -0.12, 0.78, 0.62, 0.14); ctx.fill();
        ctx.strokeStyle = '#a0703f'; ctx.lineWidth = 0.035; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-1.18, 0.04 + i * 0.15); ctx.lineTo(-0.44, 0.04 + i * 0.15); ctx.stroke(); }
        line(ctx, [-0.45, -0.05, -0.05, -0.25], 0.06, '#a0703f');
      }
      body(ctx, fac, P, { leg: walkPh, expr, tadpole: tad, wig: st === 'walk' ? Math.sin(f.k / 4 * Math.PI * 2) : 0 });
      if (fac === 'ham') {
        // 볼주머니가 볼록 (나를 때)
        if (f.carry) { ellipse(ctx, 0.62, -0.02, 0.36, 0.3, P.belly); ellipse(ctx, 0.7, -0.05, 0.14, 0.1, 'rgba(255,150,200,0.6)'); }
        hardHat(ctx, '#ffd23f', '#f0a800');
      } else if (fac === 'pen') {
        knitCap(ctx, '#3d9bff', '#ffffff', '#ff5d73');
        scarf(ctx, '#ff5d73', '#ffffff', st === 'walk' ? f.k % 2 : 0);
      } else {
        // 아기 토끼: 작은 버킷 모자
        hat(ctx, fac, () => { ctx.fillStyle = '#ffd23f'; rrect(ctx, -0.45, -1.05, 0.9, 0.36, 0.12); ctx.fill(); ellipse(ctx, 0, -0.7, 0.66, 0.12, '#f0b400'); ctx.fillStyle = '#ff8fb0'; ctx.fillRect(-0.45, -0.82, 0.9, 0.08); }, -1.02);
      }
      // 연장 (곡괭이 / 삽 / 뜰채)
      const sw = st === 'atk' ? (strike ? 0.9 : -0.5) : st === 'walk' ? Math.sin(f.k / 4 * Math.PI * 2) * 0.15 : 0;
      ctx.save(); ctx.translate(0.55, 0.15); ctx.rotate(sw);
      if (fac === 'ham') { line(ctx, [0, 0, 0.45, -0.75], 0.1, P.wood2); ctx.beginPath(); ctx.moveTo(0.15, -0.85); ctx.quadraticCurveTo(0.5, -0.95, 0.75, -0.55); ctx.lineWidth = 0.12; ctx.strokeStyle = '#9aa3ad'; ctx.stroke(); }
      else if (fac === 'pen') { line(ctx, [0, 0, 0.4, -0.7], 0.09, '#5a86ad'); poly(ctx, [0.3, -0.72, 0.58, -0.98, 0.72, -0.78, 0.48, -0.56], '#d8ecff'); }
      else { line(ctx, [0, 0, 0.32, -0.62], 0.08, P.wood); ctx.save(); ctx.translate(0.36, -0.7); ctx.rotate(0.45); ctx.fillStyle = '#c9d2dc'; rrect(ctx, -0.13, -0.32, 0.26, 0.3, 0.1); ctx.fill(); ellipse(ctx, -0.04, -0.22, 0.04, 0.09, 'rgba(255,255,255,0.7)'); ctx.restore(); }
      ctx.restore();
      paw(ctx, fac, P, 0.55, 0.15);
      if (f.carry) candy(ctx, fac === 'ham' ? -0.75 : fac === 'pen' ? -0.85 : -0.82, fac === 'ham' ? -0.35 : fac === 'pen' ? 0.35 : -0.25, 0.34);
    } else if (kind === 'soldier') {
      // 뒤 무기
      const wa = wind ? -1.1 : strike ? 0.6 : st === 'walk' ? -0.35 + Math.sin(f.k / 4 * Math.PI * 2) * 0.1 : -0.35;
      if (fac !== 'bun') {
        ctx.save(); ctx.translate(-0.1, 0.0); ctx.rotate(wa);
        if (fac === 'ham') { line(ctx, [0, 0, 0, -1.15], 0.12, '#8a5a3c'); poly(ctx, [-0.12, -1.0, 0, -1.45, 0.12, -1.0], '#dfe6ee'); line(ctx, [-0.2, -0.3, 0.2, -0.3], 0.1, '#ffd23f'); }
        else { line(ctx, [0, 0.1, 0, -1.2], 0.1, '#5a86ad'); poly(ctx, [-0.13, -1.15, 0, -1.65, 0.13, -1.15], '#bfefff'); poly(ctx, [-0.06, -1.2, 0, -1.55, 0.03, -1.2], '#ffffff'); }
        ctx.restore();
      }
      body(ctx, fac, P, { leg: walkPh, expr });
      if (fac === 'ham') {
        helmetAcorn(ctx);
        // 나뭇잎 방패
        ctx.save(); ctx.translate(0.72 + (strike ? 0.15 : 0), 0.3); ctx.rotate(0.15);
        ellipse(ctx, 0, 0, 0.42, 0.6, P.leaf); ellipse(ctx, -0.08, -0.05, 0.25, 0.42, '#8fd98a');
        line(ctx, [0, -0.55, 0, 0.58], 0.06, P.leaf2); for (const k of [-0.25, 0, 0.25]) line(ctx, [0, k, 0.28, k - 0.18], 0.04, P.leaf2), line(ctx, [0, k, -0.28, k - 0.18], 0.04, P.leaf2);
        ctx.restore();
      } else if (fac === 'pen') {
        knitCap(ctx, '#2a6fd6', '#9fe0ff', null);
        ctx.fillStyle = '#9fe0ff'; ctx.fillRect(-0.06, -1.25, 0.12, 0.25);
        // 육각 얼음 방패
        ctx.save(); ctx.translate(0.74 + (strike ? 0.15 : 0), 0.28);
        const hx = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; hx.push(Math.cos(a) * 0.46, Math.sin(a) * 0.56); }
        poly(ctx, hx, 'rgba(170,225,255,0.95)');
        const hx2 = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; hx2.push(Math.cos(a) * 0.3, Math.sin(a) * 0.38); }
        poly(ctx, hx2, '#e6f8ff');
        line(ctx, [-0.18, -0.25, 0.1, 0.05], 0.05, '#ffffff');
        ctx.restore();
      } else {
        hat(ctx, fac, () => shako(ctx, '#9b5de5', '#ffd23f'), -1.48);
        // 북 (배에 메요)
        ctx.save(); ctx.translate(0.45, 0.45);
        ctx.fillStyle = '#e8505b'; rrect(ctx, -0.42, -0.3, 0.84, 0.6, 0.12); ctx.fill();
        ellipse(ctx, 0, -0.3, 0.42, 0.13, '#fff7e6'); ellipse(ctx, 0, -0.3, 0.32, 0.08, '#f1e4c8');
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 0.05; ctx.beginPath();
        for (let i = 0; i < 4; i++) { ctx.moveTo(-0.42 + i * 0.28, -0.2); ctx.lineTo(-0.28 + i * 0.28, 0.25); ctx.moveTo(-0.14 + i * 0.28, -0.2); ctx.lineTo(-0.28 + i * 0.28, 0.25); }
        ctx.stroke();
        ctx.restore();
        // 북채
        const a1 = wind ? -1.2 : strike ? 0.5 : -0.6;
        for (const [x, d] of [[0.2, 0], [0.7, 0.4]]) { ctx.save(); ctx.translate(x, -0.05); ctx.rotate(a1 + d); line(ctx, [0, 0, 0, -0.62], 0.07, '#f2e3c4'); circle(ctx, 0, -0.66, 0.1, '#ffffff'); ctx.restore(); }
      }
      if (fac !== 'bun') paw(ctx, fac, P, 0.62, 0.32);
    } else if (kind === 'shooter') {
      body(ctx, fac, P, { leg: walkPh, expr });
      if (fac === 'ham') {
        // 빨간 머리띠와 씨앗 화살통
        ctx.fillStyle = '#e8364f'; rrect(ctx, -0.92, -0.66, 1.82, 0.16, 0.08); ctx.fill();
        poly(ctx, [-0.88, -0.6, -1.25, -0.4 + (st === 'walk' ? (f.k % 2) * 0.08 : 0), -1.15, -0.3, -0.85, -0.52], '#e8364f');
        ctx.fillStyle = '#a8703f'; rrect(ctx, -1.05, -0.25, 0.3, 0.75, 0.1); ctx.fill();
        for (let i = 0; i < 3; i++) ellipse(ctx, -0.98 + i * 0.09, -0.3, 0.05, 0.09, '#5b4636');
        // 새총
        ctx.save(); ctx.translate(0.72, 0.1);
        line(ctx, [0, 0.45, 0.05, 0, -0.12, -0.38], 0.1, P.wood2); line(ctx, [0.05, 0, 0.26, -0.35], 0.1, P.wood2);
        const pull = wind ? -0.35 : strike ? 0.15 : -0.1;
        line(ctx, [-0.12, -0.38, pull, -0.12, 0.26, -0.35], 0.05, '#ff6b81');
        if (!strike) circle(ctx, pull, -0.12, 0.07, '#5b4636');
        ctx.restore();
        paw(ctx, fac, P, 0.75, 0.38);
      } else if (fac === 'pen') {
        // 귀마개와 눈덩이 양동이
        ctx.fillStyle = '#ff5d73'; ctx.beginPath(); ctx.arc(-0.05, -0.62, 0.6, Math.PI * 1.05, Math.PI * 1.95); ctx.lineWidth = 0.08; ctx.strokeStyle = '#ff5d73'; ctx.stroke();
        circle(ctx, -0.6, -0.42, 0.17, '#ffffff'); circle(ctx, -0.6, -0.42, 0.1, '#ffd0d8');
        ctx.fillStyle = '#5fa9e6'; rrect(ctx, -1.05, 0.15, 0.42, 0.5, 0.08); ctx.fill();
        circle(ctx, -0.92, 0.12, 0.12, '#ffffff'); circle(ctx, -0.74, 0.1, 0.11, '#ffffff');
        // 던지는 팔
        const a = wind ? -2.4 : strike ? 0.5 : -0.2;
        ctx.save(); ctx.translate(-0.2, 0.05); ctx.rotate(a);
        ellipse(ctx, 0, -0.32, 0.14, 0.34, P.shade);
        if (!strike) { circle(ctx, 0, -0.68, 0.16, '#ffffff'); circle(ctx, -0.04, -0.72, 0.06, '#e6f3ff'); }
        ctx.restore();
      } else {
        // 깃털 모자와 피리
        hat(ctx, fac, () => {
          ctx.beginPath(); ctx.ellipse(0.0, -0.75, 0.6, 0.17, -0.1, 0, Math.PI * 2); ctx.fillStyle = '#7d4cc0'; ctx.fill();
          ctx.beginPath(); ctx.arc(0.0, -0.8, 0.38, Math.PI, 0); ctx.fillStyle = '#9b5de5'; ctx.fill();
          ctx.beginPath(); ctx.moveTo(-0.2, -0.95); ctx.quadraticCurveTo(-0.85, -1.5, -0.6, -1.0); ctx.quadraticCurveTo(-0.45, -0.9, -0.2, -0.95); ctx.fillStyle = '#ffd23f'; ctx.fill();
        }, -1.16);
        // 피리: 입에 대고 불어요
        ctx.save(); ctx.translate(0.5, -0.32); ctx.rotate(wind ? -0.25 : strike ? 0.1 : 0);
        ctx.fillStyle = '#c9a26b'; rrect(ctx, 0, -0.06, 0.95, 0.12, 0.06); ctx.fill();
        for (let i = 0; i < 4; i++) circle(ctx, 0.25 + i * 0.18, 0, 0.03, '#5b4636');
        ellipse(ctx, 0.98, 0, 0.06, 0.11, '#e0bb80');
        ctx.restore();
        paw(ctx, fac, P, 0.65, -0.2); paw(ctx, fac, P, 1.0, -0.22);
        if (strike) { ctx.font = 'bold 0.5px sans-serif'; ctx.fillStyle = '#ffd23f'; ctx.fillText('♪', 1.25, -0.5); }
      }
    } else if (kind === 'support') {
      if (fac === 'pen') {
        // 코코아 수레를 밀어요
        ctx.save(); ctx.translate(0.95, 0.35);
        ctx.fillStyle = '#c4def2'; rrect(ctx, -0.35, -0.35, 0.95, 0.6, 0.12); ctx.fill();
        ctx.fillStyle = '#ff5d73'; ctx.fillRect(-0.35, -0.35, 0.95, 0.12);
        circle(ctx, -0.12, 0.35, 0.16, '#5a86ad'); circle(ctx, 0.42, 0.35, 0.16, '#5a86ad');
        circle(ctx, -0.12, 0.35, 0.06, '#d8ecff'); circle(ctx, 0.42, 0.35, 0.06, '#d8ecff');
        ctx.fillStyle = '#ffffff'; rrect(ctx, -0.02, -0.72, 0.36, 0.38, 0.08); ctx.fill();
        ellipse(ctx, 0.16, -0.72, 0.18, 0.06, '#7a4b2a');
        ctx.beginPath(); ctx.arc(0.36, -0.55, 0.1, -Math.PI / 2, Math.PI / 2); ctx.lineWidth = 0.05; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        const sm = (f.k || 0) * 0.08;
        ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.moveTo(0.1, -0.8); ctx.quadraticCurveTo(-0.05 + sm, -1.0, 0.12, -1.15); ctx.quadraticCurveTo(0.3 - sm, -1.3, 0.15, -1.45); ctx.lineWidth = 0.05; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.globalAlpha = 1;
        ctx.restore();
        line(ctx, [0.3, 0.1, 0.62, 0.05], 0.07, '#5a86ad');
      }
      body(ctx, fac, P, { leg: walkPh, expr });
      if (fac === 'ham') {
        // 간호 모자와 해바라기 지팡이
        ctx.fillStyle = '#ffffff'; rrect(ctx, -0.42, -1.18, 0.84, 0.4, 0.1); ctx.fill();
        ctx.fillStyle = '#ff5d73'; ctx.fillRect(-0.06, -1.12, 0.12, 0.28); ctx.fillRect(-0.15, -1.04, 0.3, 0.12);
        ctx.save(); ctx.translate(0.7, 0.4); ctx.rotate(strike ? 0.25 : wind ? -0.2 : 0);
        line(ctx, [0, 0.4, 0, -1.15], 0.09, '#4f9a3c');
        ellipse(ctx, -0.16, -0.5, 0.18, 0.08, '#6cc36b', 0.5);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; ellipse(ctx, Math.cos(a) * 0.3, -1.25 + Math.sin(a) * 0.3, 0.16, 0.08, '#ffd23f', a); }
        circle(ctx, 0, -1.25, 0.2, '#7a4b2a'); circle(ctx, -0.05, -1.3, 0.06, '#9b6a43');
        ctx.restore();
        paw(ctx, fac, P, 0.7, 0.25);
        if (strike) for (let i = 0; i < 3; i++) heart(ctx, 1.05 + i * 0.22, -1.45 - i * 0.18, 0.12, '#ff7fa8');
      } else if (fac === 'pen') {
        ctx.fillStyle = '#ffffff'; rrect(ctx, -0.5, -1.1, 1.0, 0.36, 0.1); ctx.fill();
        ctx.fillStyle = '#7a4b2a'; ctx.fillRect(-0.5, -0.86, 1.0, 0.08);
        paw(ctx, fac, P, 0.62, 0.05);
        if (strike) for (let i = 0; i < 2; i++) heart(ctx, 1.1 + i * 0.25, -0.9 - i * 0.3, 0.12, '#ff7fa8');
      } else {
        // 합창단: 나비넥타이와 악보
        poly(ctx, [0.05, -0.05, -0.25, -0.2, -0.25, 0.1], '#e8364f'); poly(ctx, [0.05, -0.05, 0.35, -0.2, 0.35, 0.1], '#e8364f'); circle(ctx, 0.05, -0.05, 0.07, '#ffd23f');
        ctx.save(); ctx.translate(0.75, 0.25); ctx.rotate(-0.25);
        ctx.fillStyle = '#9b5de5'; rrect(ctx, -0.32, -0.25, 0.64, 0.5, 0.06); ctx.fill();
        ctx.fillStyle = '#fff7e6'; ctx.fillRect(-0.28, -0.21, 0.27, 0.42); ctx.fillRect(0.01, -0.21, 0.27, 0.42);
        ctx.strokeStyle = '#b9a8d0'; ctx.lineWidth = 0.02; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-0.25, -0.13 + i * 0.09); ctx.lineTo(0.25, -0.13 + i * 0.09); ctx.stroke(); }
        ctx.restore();
        paw(ctx, fac, P, 0.5, 0.42); paw(ctx, fac, P, 1.0, 0.25);
        if (f.sing || strike) { ctx.font = 'bold 0.55px sans-serif'; ctx.fillStyle = '#9b5de5'; ctx.fillText('♪', 0.85, -1.0 - (f.k || 0) * 0.06); ctx.fillStyle = '#ff8fb0'; ctx.fillText('♫', 1.25, -0.6 + (f.k || 0) * 0.05); }
      }
    }
    ctx.restore();
  }
  function heart(ctx, x, y, s, col) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.2, x - s * 0.6, y - s * 1.2, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.2, x + s * 1.4, y - s * 0.2, x, y + s * 0.9);
    ctx.fillStyle = col; ctx.fill();
  }

  // 정찰: 쳇바퀴 / 배 미끄럼 / 콩콩이
  function scout(ctx, fac, P, f, expr, strike, wind) {
    const st = f.state;
    const spin = (st === 'walk' ? f.k : 0) * Math.PI / 8;
    if (fac === 'ham') {
      ctx.save(); ctx.translate(0, -0.05);
      // 쳇바퀴
      ctx.lineWidth = 0.14; ctx.strokeStyle = '#ff9f43'; ctx.beginPath(); ctx.arc(0, 0, 1.05, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 0.05; ctx.strokeStyle = '#ffd23f';
      for (let i = 0; i < 8; i++) { const a = spin + i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.98, Math.sin(a) * 0.98); ctx.lineTo(Math.cos(a) * 1.12, Math.sin(a) * 1.12); ctx.stroke(); }
      line(ctx, [-0.6, 0.95, 0, 0.2, 0.6, 0.95], 0.1, '#a8703f');
      ctx.save(); ctx.scale(0.8, 0.8); ctx.translate(0.05, 0.08);
      body(ctx, fac, P, { leg: st === 'walk' ? f.k / 4 : undefined, expr });
      goggles(ctx, -0.62, '#6b3e26');
      ctx.restore();
      ctx.restore();
      if (strike) star(ctx, 1.15, -0.1, 0.25, '#ffe27a', 0.3);
    } else if (fac === 'pen') {
      // 배로 미끄러지는 펭귄과 썰매판
      ctx.save(); ctx.translate(0, 0.35);
      ctx.fillStyle = '#ff5d73'; rrect(ctx, -1.2, 0.25, 2.3, 0.22, 0.11); ctx.fill();
      ctx.beginPath(); ctx.moveTo(1.1, 0.25); ctx.quadraticCurveTo(1.45, 0.2, 1.3, -0.05); ctx.lineWidth = 0.1; ctx.strokeStyle = '#ff5d73'; ctx.stroke();
      ctx.save(); ctx.rotate(Math.PI / 2 - 0.15); ctx.scale(0.75, 0.9);
      ctx.restore();
      shaded(ctx, -0.05, -0.05, 1.05, 0.48, P.body, P.shade, P.light);
      ellipse(ctx, 0.05, 0.12, 0.85, 0.28, P.belly);
      // 머리
      ctx.save(); ctx.translate(0.78, -0.38); ctx.scale(0.62, 0.62);
      circle(ctx, 0, 0, 0.75, P.body); ellipse(ctx, 0.25, -0.05, 0.5, 0.45, P.belly);
      ctx.save(); ctx.translate(-0.2, 0.25); eyes(ctx, 'pen', expr, P); mouth(ctx, 'pen', expr, P); ctx.restore();
      goggles(ctx, -0.25, '#3d9bff');
      ctx.restore();
      ellipse(ctx, -1.0, -0.1, 0.25, 0.1, P.shade, 0.3);
      if (st === 'walk') for (let i = 0; i < 3; i++) ellipse(ctx, -1.35 - i * 0.25, 0.4 - i * 0.04, 0.1, 0.04, 'rgba(255,255,255,0.8)');
      ctx.restore();
      if (strike) star(ctx, 1.4, 0.0, 0.25, '#bfefff', 0.3);
    } else {
      // 콩콩이(스프링 막대)를 탄 토끼: 걸을 때 통통 튀어요
      const hop = st === 'walk' ? Math.abs(Math.sin(f.k / 4 * Math.PI * 2)) : 0;
      ctx.save(); ctx.translate(0.05, -hop * 0.32);
      // 스프링
      ctx.lineWidth = 0.07; ctx.strokeStyle = '#ff8fb0'; ctx.beginPath();
      const sy0 = 0.5, sy1 = 0.88 + hop * 0.12;
      for (let i = 0; i <= 6; i++) { const y = sy0 + (sy1 - sy0) * i / 6; ctx.lineTo(i % 2 ? 0.16 : -0.12, y); }
      ctx.stroke();
      line(ctx, [0.02, sy1, 0.02, 0.98 + hop * 0.12], 0.08, '#6b7480'); ellipse(ctx, 0.02, 1.0 + hop * 0.12, 0.12, 0.05, '#4a5260');
      line(ctx, [0.02, 0.52, 0.02, 0.15], 0.09, '#b8c0c8');
      line(ctx, [-0.32, 0.46, 0.38, 0.46], 0.09, '#ffd23f');
      ctx.save(); ctx.translate(-0.14, -0.26); ctx.scale(0.76, 0.76);
      body(ctx, fac, P, { expr, ear: hop * 2 - 1 });
      goggles(ctx, -0.42, '#9b5de5');
      ctx.restore();
      line(ctx, [0.02, 0.15, 0.02, -0.05], 0.09, '#b8c0c8');
      line(ctx, [-0.2, 0.12, 0.42, 0.12], 0.08, '#e8364f'); circle(ctx, -0.2, 0.12, 0.06, '#e8364f'); circle(ctx, 0.42, 0.12, 0.06, '#e8364f');
      paw(ctx, fac, P, 0.36, 0.14);
      ctx.restore();
      if (strike) star(ctx, 1.0, -0.5, 0.25, '#ffd23f', 0.3);
    }
  }

  // 공성: 대포수레 / 고드름 투석기 / 나팔차
  function siege(ctx, fac, P, f, expr, strike, wind) {
    const st = f.state;
    const rot = (st === 'walk' ? f.k : 0) * Math.PI / 6;
    const recoil = strike ? -0.15 : 0;
    ctx.save(); ctx.translate(recoil, 0);
    const wheel = (x, y, r) => {
      circle(ctx, x, y, r, fac === 'pen' ? '#5a86ad' : fac === 'bun' ? '#7a5232' : '#5a4038');
      circle(ctx, x, y, r * 0.72, fac === 'pen' ? '#d8ecff' : '#cfb48a');
      ctx.lineWidth = r * 0.14; ctx.strokeStyle = fac === 'pen' ? '#5a86ad' : '#7a5232';
      for (let i = 0; i < 3; i++) { const a = rot + i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); ctx.lineTo(x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7); ctx.stroke(); }
      circle(ctx, x, y, r * 0.18, '#ffd23f');
    };
    if (fac === 'ham') {
      // 나무 수레
      ctx.fillStyle = lin(ctx, 0, -0.3, 0, 0.5, '#c9915a', '#8f5a2e'); rrect(ctx, -1.0, -0.25, 1.7, 0.72, 0.18); ctx.fill();
      ctx.strokeStyle = 'rgba(80,40,10,0.45)'; ctx.lineWidth = 0.04; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-1.0 + i * 0.42, -0.2); ctx.lineTo(-1.0 + i * 0.42, 0.42); ctx.stroke(); }
      // 대포
      ctx.save(); ctx.translate(0.25, -0.35); ctx.rotate(-0.18 + (wind ? -0.08 : 0));
      ctx.fillStyle = lin(ctx, 0, -0.22, 0, 0.22, '#7c7c8c', '#3e3e4c'); rrect(ctx, -0.25, -0.2, 1.15, 0.4, 0.16); ctx.fill();
      ellipse(ctx, 0.92, 0, 0.12, 0.24, '#2b2b36'); ctx.fillStyle = '#ffd23f'; ctx.fillRect(0.55, -0.21, 0.08, 0.42);
      if (strike) { ellipse(ctx, 1.25, 0, 0.32, 0.22, '#ffd56b'); ellipse(ctx, 1.15, 0, 0.18, 0.12, '#ffffff'); }
      ctx.restore();
      wheel(-0.6, 0.48, 0.34); wheel(0.35, 0.48, 0.34);
      ctx.save(); ctx.translate(-0.5, -0.55); ctx.scale(0.5, 0.5); body(ctx, fac, P, { expr }); hardHat(ctx, '#e8364f', '#b0283a'); ctx.restore();
    } else if (fac === 'pen') {
      // 얼음 투석기
      ctx.fillStyle = lin(ctx, 0, -0.2, 0, 0.5, '#e6f5ff', '#9fc8e8'); rrect(ctx, -1.05, -0.15, 1.85, 0.6, 0.14); ctx.fill();
      line(ctx, [-0.2, -0.15, 0.1, -0.75, 0.4, -0.15], 0.12, '#5a86ad');
      const arm = wind ? -0.9 : strike ? 0.9 : -0.35;
      ctx.save(); ctx.translate(0.1, -0.7); ctx.rotate(arm);
      line(ctx, [-0.95, 0, 0.35, 0], 0.11, '#8fb7d8');
      ellipse(ctx, -0.95, -0.1, 0.22, 0.12, '#5a86ad');
      if (!strike) { poly(ctx, [-1.1, -0.16, -0.9, -0.85, -0.78, -0.16], '#bfefff'); poly(ctx, [-1.02, -0.18, -0.92, -0.65, -0.86, -0.18], '#ffffff'); }
      ctx.restore();
      wheel(-0.65, 0.45, 0.3); wheel(0.45, 0.45, 0.3);
      ctx.save(); ctx.translate(-0.65, -0.5); ctx.scale(0.5, 0.5); body(ctx, fac, P, { expr }); knitCap(ctx, '#3d9bff', '#ffffff', '#ff5d73'); ctx.restore();
    } else {
      // 우렁찬 나팔차
      ctx.fillStyle = lin(ctx, 0, -0.2, 0, 0.5, '#b78bea', '#7d4cc0'); rrect(ctx, -1.05, -0.2, 1.8, 0.66, 0.2); ctx.fill();
      ctx.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) circle(ctx, -0.8 + i * 0.45, 0.1, 0.07, '#ffd23f');
      ctx.save(); ctx.translate(0.0, -0.45); ctx.rotate(-0.15 + (wind ? -0.1 : 0));
      ctx.beginPath(); ctx.moveTo(-0.4, -0.08); ctx.lineTo(0.7, -0.12); ctx.quadraticCurveTo(1.15, -0.55, 1.25, -0.6); ctx.lineTo(1.25, 0.5); ctx.quadraticCurveTo(1.15, 0.45, 0.7, 0.12); ctx.lineTo(-0.4, 0.08); ctx.closePath();
      ctx.fillStyle = lin(ctx, 0, -0.6, 0, 0.5, '#ffe58a', '#e0a21c'); ctx.fill();
      ellipse(ctx, 1.25, -0.05, 0.12, 0.55, '#b07a10');
      ctx.beginPath(); ctx.arc(-0.2, -0.3, 0.22, 0, Math.PI * 2); ctx.lineWidth = 0.07; ctx.strokeStyle = '#e0a21c'; ctx.stroke();
      if (strike) { ctx.lineWidth = 0.07; ctx.strokeStyle = 'rgba(255,230,140,0.9)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(1.3, -0.05, 0.35 + i * 0.22, -0.7, 0.7); ctx.stroke(); } }
      ctx.restore();
      wheel(-0.6, 0.45, 0.32); wheel(0.4, 0.45, 0.32);
      ctx.save(); ctx.translate(-0.65, -0.6); ctx.scale(0.5, 0.5); body(ctx, fac, P, { expr }); hat(ctx, fac, () => shako(ctx, '#9b5de5', '#ffd23f'), -1.48); ctx.restore();
    }
    ctx.restore();
  }

  // 공중: 민들레 낙하병 / 갈매기 편대 / 나비 기병
  // 날개짓 단계는 f.k (0~3). 공중 유닛은 그림자 없이 그리고, 그림자는 땅에 따로 그려요.
  function flyer(ctx, fac, P, f, expr, strike, wind) {
    const fl = Math.sin(f.k / 4 * Math.PI * 2);
    if (fac === 'ham') {
      // 민들레 솜털 낙하산
      ctx.save(); ctx.translate(0, -1.25 + fl * 0.04);
      for (let i = 0; i < 18; i++) {
        const a = Math.PI + i / 17 * Math.PI;
        const x = Math.cos(a) * 1.0, y = Math.sin(a) * 0.75;
        line(ctx, [0, 0.15, x * 0.9, y * 0.9], 0.03, 'rgba(255,255,255,0.9)');
        circle(ctx, x, y, 0.15, '#ffffff');
      }
      ellipse(ctx, 0, -0.35, 0.8, 0.4, 'rgba(255,255,255,0.9)');
      ellipse(ctx, 0, -0.42, 0.5, 0.22, '#fffbe6');
      line(ctx, [-0.6, 0.0, -0.25, 1.0], 0.03, '#c9b89a'); line(ctx, [0.6, 0.0, 0.25, 1.0], 0.03, '#c9b89a'); line(ctx, [0, 0.15, 0, 0.95], 0.05, '#8fbf6a');
      ctx.restore();
      ctx.save(); ctx.translate(0, 0.15); ctx.scale(0.72, 0.72);
      body(ctx, fac, P, { leg: 0.25 + fl * 0.1, expr });
      goggles(ctx, -0.62, '#6b3e26');
      ctx.restore();
      // 씨앗 폭탄
      if (!strike) { ellipse(ctx, 0.55, 0.55, 0.12, 0.17, '#5b4636'); ellipse(ctx, 0.53, 0.5, 0.05, 0.1, '#efe3cf'); }
      else star(ctx, 0.6, 0.8, 0.25, '#ffe27a', 0.2);
    } else if (fac === 'pen') {
      // 갈매기 (뒤 날개 → 몸 → 앞 날개)
      const wingY = -0.45 + fl * 0.45;
      ctx.beginPath(); ctx.moveTo(-0.2, -0.1); ctx.quadraticCurveTo(-0.6, wingY - 0.4, -1.45, wingY); ctx.quadraticCurveTo(-0.7, wingY + 0.05, -0.1, 0.12); ctx.fillStyle = '#d6dde6'; ctx.fill();
      ellipse(ctx, 0.05, 0.05, 1.05, 0.42, '#ffffff');
      ellipse(ctx, -0.1, 0.2, 0.8, 0.2, '#eef2f6');
      poly(ctx, [-0.95, -0.05, -1.45, -0.2, -1.35, 0.15, -0.95, 0.15], '#b8c4d0');
      circle(ctx, 0.95, -0.15, 0.34, '#ffffff');
      circle(ctx, 1.05, -0.22, 0.06, '#222');
      poly(ctx, [1.22, -0.18, 1.62, -0.06, 1.22, 0.0], '#ffc93d'); circle(ctx, 1.42, -0.06, 0.04, '#e8364f');
      // 탄 펭귄
      ctx.save(); ctx.translate(0.05, -0.55); ctx.scale(0.5, 0.5); body(ctx, 'pen', P, { expr });
      // 비행 모자
      ctx.beginPath(); ctx.arc(0, -0.62, 0.62, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#7a4b2a'; ctx.fill();
      goggles(ctx, -0.72, '#7a4b2a');
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(0.1, -0.05); ctx.quadraticCurveTo(-0.3, wingY - 0.55, -1.2, wingY - 0.15); ctx.quadraticCurveTo(-0.4, wingY + 0.05, 0.2, 0.15); ctx.fillStyle = '#f2f5f8'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.9, wingY - 0.12); ctx.lineTo(-1.2, wingY - 0.15); ctx.lineTo(-0.95, wingY + 0.0); ctx.fillStyle = '#5b6b7a'; ctx.fill();
      if (strike) { circle(ctx, 1.75, 0.05, 0.16, '#ffffff'); circle(ctx, 1.71, 0.01, 0.06, '#e6f3ff'); }
    } else {
      // 나비 (뒤 날개 → 몸 → 토끼 기수 → 앞 날개). 날개짓은 날개를 세로로 접었다 펴요.
      const open = 0.35 + 0.65 * (fl + 1) / 2;
      const wings = (dx, dy, c1, c2, c3) => {
        ctx.save(); ctx.translate(dx, dy); ctx.scale(1, open);
        ellipse(ctx, -0.45, -0.62, 0.62, 0.5, c1, -0.45); ellipse(ctx, -0.45, -0.6, 0.4, 0.3, c2, -0.45);
        circle(ctx, -0.7, -0.78, 0.1, '#ffd23f'); circle(ctx, -0.32, -0.88, 0.07, '#ffffff');
        ctx.restore();
        ctx.save(); ctx.translate(dx, dy); ctx.scale(1, 0.6 + open * 0.4);
        ellipse(ctx, -0.42, 0.22, 0.42, 0.3, c3, 0.45); ellipse(ctx, -0.42, 0.22, 0.24, 0.16, c2, 0.45);
        ctx.restore();
      };
      wings(-0.12, -0.02, '#d17ad6', '#ffd1ea', '#a98be0');
      // 몸통과 더듬이
      ellipse(ctx, 0.05, 0.02, 0.72, 0.15, '#4a3560');
      for (let i = 0; i < 4; i++) ellipse(ctx, -0.45 + i * 0.25, 0.02, 0.03, 0.12, '#6e5590');
      circle(ctx, 0.78, -0.02, 0.17, '#4a3560'); circle(ctx, 0.84, -0.07, 0.05, '#ffffff');
      ctx.lineWidth = 0.03; ctx.strokeStyle = '#4a3560';
      ctx.beginPath(); ctx.moveTo(0.82, -0.15); ctx.quadraticCurveTo(0.95, -0.5, 1.15, -0.55); ctx.stroke(); circle(ctx, 1.15, -0.55, 0.06, '#ff8fb0');
      ctx.beginPath(); ctx.moveTo(0.78, -0.16); ctx.quadraticCurveTo(0.82, -0.55, 0.98, -0.66); ctx.stroke(); circle(ctx, 0.98, -0.66, 0.06, '#ff8fb0');
      // 토끼 기수 (빨간 목도리)
      ctx.save(); ctx.translate(0.15, -0.5); ctx.scale(0.5, 0.5); body(ctx, 'bun', P, { expr, ear: fl });
      ctx.fillStyle = '#e8364f'; rrect(ctx, -0.9, -0.15, 1.8, 0.18, 0.08); ctx.fill();
      poly(ctx, [-0.85, -0.1, -1.4, -0.3 + fl * 0.1, -1.3, 0.1, -0.85, 0.05], '#e8364f');
      ctx.restore();
      wings(0.08, 0.02, '#ff9ad5', '#ffe3f1', '#c39bff');
      if (strike) { ctx.font = 'bold 0.55px sans-serif'; ctx.fillStyle = '#ffd23f'; ctx.fillText('♪', 1.0, 0.2); }
    }
  }

  // ---------- 아바타·작은 머리 (기존 UI용) ----------
  function critter(ctx, fac, r, blink, skin) {
    if (!PAL[fac]) fac = 'ham';
    withSkin(fac, skin, () => {
      ctx.save(); ctx.scale(r, r);
      body(ctx, fac, PAL[fac], { expr: blink ? 'blink' : 'happy' });
      ctx.restore();
    });
  }

  // ---------- 굽기 (외곽선 포함) ----------
  let makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cache = new Map();
  let cacheBytes = 0;
  const BOX = {
    worker: [-1.9, -2.1, 1.6, 1.25], soldier: [-1.5, -2.2, 1.6, 1.25], shooter: [-1.5, -2.0, 1.9, 1.25], scout: [-1.8, -2.25, 1.8, 1.4],
    support: [-1.3, -2.0, 1.9, 1.25], tank: [-1.4, -1.6, 2.0, 1.0], flyer: [-1.8, -2.4, 1.9, 1.25],
  };
  // 화면에서의 반지름(픽셀)을 몇 단계로 묶어 구워 둔 그림을 다시 써요. 조금 크게 구워서 줄여 그리니 또렷해요.
  const BUCKETS = [6, 8, 10, 13, 16, 20, 25, 31, 38, 47, 58, 72];
  function bucket(px) { for (const v of BUCKETS) if (px <= v) return v; return 72; }
  function bake(key, box, px, outlineCol, draw, flash) {
    let c = cache.get(key);
    if (c) return c;
    const pad = 3;
    const w = Math.ceil((box[2] - box[0]) * px) + pad * 2, h = Math.ceil((box[3] - box[1]) * px) + pad * 2;
    const a = makeCanvas(w, h), g = a.getContext('2d');
    g.translate(pad - box[0] * px, pad - box[1] * px); g.scale(px, px);
    draw(g);
    c = makeCanvas(w, h);
    const o = c.getContext('2d');
    // 바깥 테두리: 8방향으로 밀어 찍고 진하게 물들여요
    const d = Math.max(1, Math.min(3, px * 0.075));
    for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; o.drawImage(a, Math.cos(an) * d, Math.sin(an) * d); }
    o.globalCompositeOperation = 'source-in'; o.fillStyle = outlineCol; o.fillRect(0, 0, w, h);
    o.globalCompositeOperation = 'source-over'; o.drawImage(a, 0, 0);
    if (flash) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(255,235,235,0.38)'; o.fillRect(0, 0, w, h); o.globalCompositeOperation = 'source-over'; }
    c.ox = pad - box[0] * px; c.oy = pad - box[1] * px; c.px = px;
    cache.set(key, c); cacheBytes += w * h * 4;
    if (cacheBytes > 48e6) { cache.clear(); cacheBytes = 0; }
    return c;
  }
  function scaleOf(ctx) {
    const m = ctx.getTransform && ctx.getTransform();
    if (m && isFinite(m.a)) return Math.sqrt(m.a * m.a + m.b * m.b) || 1;
    return 2;
  }
  // 그 자리에 유닛을 그려요 (ctx는 원점이 유닛 가운데, 반지름 r 단위로 쓸 크기)
  function unit(ctx, kind, fac, r, f) {
    const px = bucket(scaleOf(ctx) * r);
    const flash = f.state === 'hurt';
    const sk = f.skin && SKINS[fac] && SKINS[fac][f.skin] ? f.skin : '';
    const key = `u|${kind}|${fac}|${sk}|${f.state}|${f.k || 0}|${f.carry ? 1 : 0}|${f.blink ? 1 : 0}|${f.sing ? 1 : 0}|${f.expr || ''}|${px}`;
    const c = cache.get(key) || withSkin(fac, sk, () => bake(key, BOX[kind] || BOX.soldier, px, OUTLINE[fac], (g) => drawUnit(g, kind, fac, f), flash));
    ctx.drawImage(c, -c.ox * r / px, -c.oy * r / px, c.width * r / px, c.height * r / px);
  }

  // ---------- 건물 ----------
  // 반지름 1 기준. 땅은 y = +0.5 근처, 위로 1.3쯤까지 올라가요.
  function drawBuilding(ctx, kind, fac) {
    const P = PAL[fac];
    const door = (x, y, w, h) => { ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h + w / 2); ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fillStyle = P.door; ctx.fill(); ellipse(ctx, x + w * 0.25, y - h * 0.45, w * 0.07, w * 0.07, '#ffd23f'); };
    const window_ = (x, y, s) => { circle(ctx, x, y, s, P.wood2); circle(ctx, x, y, s * 0.75, P.glass); line(ctx, [x - s * 0.7, y, x + s * 0.7, y], s * 0.15, P.wood2); line(ctx, [x, y - s * 0.7, x, y + s * 0.7], s * 0.15, P.wood2); };
    if (fac === 'ham') hamBuilding(ctx, kind, P, door, window_);
    else if (fac === 'pen') penBuilding(ctx, kind, P, door, window_);
    else bunBuilding(ctx, kind, P, door, window_);
  }
  function hamBuilding(ctx, kind, P, door, win) {
    const mound = (rx, ry, y) => { shaded(ctx, 0, y, rx, ry, P.wall, P.wall2, '#fbe3bd'); };
    const thatch = (cx, cy, rx, ry) => {
      shaded(ctx, cx, cy, rx, ry, P.roof, P.roof2, '#e08a55');
      ctx.strokeStyle = 'rgba(90,40,10,0.35)'; ctx.lineWidth = 0.035;
      for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(cx + i * rx * 0.2, cy - ry * 0.7); ctx.lineTo(cx + i * rx * 0.24, cy + ry * 0.9); ctx.stroke(); }
    };
    if (kind === 'base') {
      // 큰 굴 마을 회관: 둥근 언덕 + 짚 지붕 + 해바라기
      ctx.save(); ctx.beginPath(); ctx.rect(-1.2, -2, 2.4, 2.4); ctx.clip();
      mound(1.0, 0.95, 0.4); ctx.restore();
      ctx.fillStyle = P.wall2; ctx.fillRect(-1.0, 0.38, 2.0, 0.12);
      thatch(0, -0.42, 0.85, 0.42);
      // 굴뚝
      ctx.fillStyle = '#9b6a43'; rrect(ctx, 0.42, -0.95, 0.22, 0.4, 0.05); ctx.fill();
      door(0, 0.45, 0.5, 0.62);
      win(-0.58, 0.0, 0.16); win(0.6, 0.02, 0.16);
      // 해바라기 장식
      for (const [x, s] of [[-0.88, 0.22], [0.92, 0.18]]) {
        line(ctx, [x, 0.5, x, 0.05], 0.05, '#4f9a3c');
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; ellipse(ctx, x + Math.cos(a) * s * 0.75, -0.05 + Math.sin(a) * s * 0.75, s * 0.42, s * 0.2, '#ffd23f', a); }
        circle(ctx, x, -0.05, s * 0.45, '#7a4b2a');
      }
      ctx.fillStyle = '#fff3df'; rrect(ctx, -0.36, -0.1, 0.72, 0.2, 0.06); ctx.fill();
      ellipse(ctx, 0, -0.0, 0.08, 0.06, '#ff7a2f');
    } else if (kind === 'house') {
      mound(0.9, 0.75, 0.42);
      thatch(0, -0.25, 0.78, 0.36);
      ellipse(ctx, 0, -0.62, 0.1, 0.12, '#6b3e26');
      door(-0.15, 0.48, 0.38, 0.5);
      win(0.45, 0.08, 0.14);
      // 작은 화분
      ctx.fillStyle = '#c95f3a'; rrect(ctx, 0.55, 0.32, 0.22, 0.18, 0.04); ctx.fill(); circle(ctx, 0.66, 0.26, 0.1, P.leaf);
    } else if (kind === 'barracks') {
      // 통나무 훈련소
      ctx.fillStyle = lin(ctx, 0, -0.4, 0, 0.5, '#c9915a', '#8f5a2e'); rrect(ctx, -0.95, -0.35, 1.9, 0.88, 0.12); ctx.fill();
      ctx.strokeStyle = 'rgba(80,40,10,0.4)'; ctx.lineWidth = 0.04;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-0.95, -0.18 + i * 0.2); ctx.lineTo(0.95, -0.18 + i * 0.2); ctx.stroke(); }
      for (const y of [-0.18, 0.02, 0.22, 0.42]) { circle(ctx, -0.95, y, 0.09, '#d9a46c'); circle(ctx, 0.95, y, 0.09, '#d9a46c'); }
      poly(ctx, [-1.1, -0.3, 0, -1.05, 1.1, -0.3], P.roof);
      poly(ctx, [-1.1, -0.3, 0, -1.05, 0, -0.88, -0.86, -0.3], P.roof2);
      // 방패 간판
      ellipse(ctx, 0, -0.5, 0.2, 0.25, P.leaf); line(ctx, [0, -0.72, 0, -0.28], 0.04, P.leaf2);
      door(0, 0.52, 0.48, 0.58);
      // 과녁
      circle(ctx, 0.62, 0.1, 0.17, '#ffffff'); circle(ctx, 0.62, 0.1, 0.12, '#e8364f'); circle(ctx, 0.62, 0.1, 0.06, '#ffffff');
      line(ctx, [-0.75, 0.5, -0.65, -0.05], 0.05, '#7a4b2a'); poly(ctx, [-0.7, -0.08, -0.58, -0.25, -0.57, -0.05], '#dfe6ee');
    } else if (kind === 'workshop') {
      ctx.fillStyle = lin(ctx, 0, -0.4, 0, 0.5, '#e7bb85', '#c99256'); rrect(ctx, -0.95, -0.4, 1.9, 0.92, 0.12); ctx.fill();
      poly(ctx, [-1.05, -0.35, -0.55, -0.95, 0.05, -0.35], P.roof); poly(ctx, [-0.05, -0.35, 0.45, -0.95, 1.05, -0.35], P.roof);
      poly(ctx, [-1.05, -0.35, -0.55, -0.95, -0.55, -0.8, -0.85, -0.35], P.roof2);
      ctx.fillStyle = '#9b6a43'; rrect(ctx, 0.62, -1.1, 0.22, 0.45, 0.04); ctx.fill();
      ctx.fillStyle = P.door; rrect(ctx, -0.75, -0.05, 0.62, 0.57, 0.08); ctx.fill();
      ctx.strokeStyle = '#a8703f'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.75, 0.25); ctx.lineTo(-0.13, 0.25); ctx.moveTo(-0.44, -0.05); ctx.lineTo(-0.44, 0.52); ctx.stroke();
      win(0.45, 0.08, 0.17);
      // 공구
      line(ctx, [0.2, 0.45, 0.42, 0.3], 0.05, '#7a4b2a'); ctx.fillStyle = '#9aa3ad'; ctx.fillRect(0.38, 0.22, 0.14, 0.1);
    } else if (kind === 'tower') {
      // 해바라기 망루: 나무 기둥 위 오두막
      ctx.fillStyle = '#9b6a43'; ctx.fillRect(-0.45, -0.7, 0.14, 1.2); ctx.fillRect(0.31, -0.7, 0.14, 1.2);
      line(ctx, [-0.38, 0.4, 0.38, -0.4], 0.08, '#7a4b2a'); line(ctx, [0.38, 0.4, -0.38, -0.4], 0.08, '#7a4b2a');
      ctx.fillStyle = lin(ctx, 0, -1.25, 0, -0.6, '#e7bb85', '#c99256'); rrect(ctx, -0.6, -1.25, 1.2, 0.6, 0.1); ctx.fill();
      ctx.fillStyle = '#6b3e26'; ctx.fillRect(-0.6, -0.82, 1.2, 0.1);
      ellipse(ctx, 0, -1.42, 0.78, 0.32, P.leaf); ellipse(ctx, -0.15, -1.5, 0.45, 0.16, '#8fd98a');
    } else if (kind === 'nest') {
      // 민들레 비행장: 풀밭 발판과 바람자루
      ellipse(ctx, 0, 0.25, 1.0, 0.42, '#8fd98a'); ellipse(ctx, 0, 0.2, 0.8, 0.32, '#b6eaa8');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.05; ctx.setLineDash([0.12, 0.1]); ctx.beginPath(); ctx.ellipse(0, 0.2, 0.55, 0.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ellipse(ctx, 0, 0.2, 0.14, 0.06, '#ffd23f');
      line(ctx, [-0.75, 0.35, -0.75, -0.9], 0.07, '#7a4b2a');
      for (const [x, y] of [[0.45, 0.05], [0.7, 0.3], [-0.4, 0.38]]) { line(ctx, [x, y, x, y - 0.4], 0.035, '#4f9a3c'); circle(ctx, x, y - 0.48, 0.12, '#ffffff'); }
      ctx.fillStyle = '#c99256'; rrect(ctx, 0.35, -0.55, 0.55, 0.38, 0.08); ctx.fill(); poly(ctx, [0.3, -0.52, 0.62, -0.82, 0.95, -0.52], P.roof);
    }
  }
  function penBuilding(ctx, kind, P, door, win) {
    const igloo = (rx, ry, y) => {
      shaded(ctx, 0, y, rx, ry, '#f4fbff', '#b9d8ee', '#ffffff');
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(120,170,210,0.55)'; ctx.lineWidth = 0.035;
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-rx, y - ry + i * ry * 0.38); ctx.lineTo(rx, y - ry + i * ry * 0.38); ctx.stroke(); }
      for (let i = 0; i < 5; i++) for (let j = -3; j <= 3; j++) { const x = j * rx * 0.3 + (i % 2) * rx * 0.15; ctx.beginPath(); ctx.moveTo(x, y - ry + i * ry * 0.38); ctx.lineTo(x, y - ry + (i + 1) * ry * 0.38); ctx.stroke(); }
      ctx.restore();
    };
    const iceDoor = (x, y, w, h) => { ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h + w / 2); ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fillStyle = '#4a7fb0'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y - h + w / 2, w / 2 + 0.06, Math.PI, 0); ctx.lineWidth = 0.08; ctx.strokeStyle = '#d9efff'; ctx.stroke(); };
    const crystal = (x, y, s) => { poly(ctx, [x, y - s * 1.6, x + s * 0.5, y - s * 0.3, x, y, x - s * 0.5, y - s * 0.3], '#9fe0ff'); poly(ctx, [x, y - s * 1.6, x + s * 0.18, y - s * 0.4, x, y - s * 0.1], '#ffffff'); };
    if (kind === 'base') {
      ctx.save(); ctx.beginPath(); ctx.rect(-1.3, -2, 2.6, 2.5); ctx.clip(); igloo(1.0, 1.0, 0.45); ctx.restore();
      ctx.fillStyle = '#c4def2'; ctx.fillRect(-1.0, 0.42, 2.0, 0.1);
      // 얼음 탑
      ctx.fillStyle = lin(ctx, 0, -1.2, 0, -0.3, '#e6f8ff', '#9fd3ff'); rrect(ctx, -0.22, -1.1, 0.44, 0.7, 0.08); ctx.fill();
      crystal(0, -1.05, 0.2);
      iceDoor(0, 0.48, 0.5, 0.6);
      crystal(-0.85, 0.45, 0.2); crystal(0.88, 0.45, 0.16);
      ctx.fillStyle = '#3d9bff'; rrect(ctx, -0.5, -0.12, 1.0, 0.16, 0.06); ctx.fill();
      star(ctx, 0, -0.04, 0.09, '#ffffff', 0);
    } else if (kind === 'house') {
      ctx.save(); ctx.beginPath(); ctx.rect(-1.2, -2, 2.4, 2.5); ctx.clip(); igloo(0.88, 0.85, 0.45); ctx.restore();
      // 입구 굴
      ellipse(ctx, 0.15, 0.35, 0.42, 0.26, '#e6f3fb'); ctx.beginPath(); ctx.ellipse(0.25, 0.45, 0.22, 0.2, 0, Math.PI, 0); ctx.fillStyle = '#4a7fb0'; ctx.fill();
      circle(ctx, -0.45, -0.05, 0.12, '#fff6c8');
      // 눈사람 장식
      circle(ctx, 0.75, 0.38, 0.14, '#ffffff'); circle(ctx, 0.75, 0.2, 0.1, '#ffffff'); circle(ctx, 0.78, 0.18, 0.02, '#222'); poly(ctx, [0.8, 0.21, 0.9, 0.23, 0.8, 0.25], '#ffa53d');
    } else if (kind === 'barracks') {
      // 얼음 벽돌 훈련소
      ctx.fillStyle = lin(ctx, 0, -0.5, 0, 0.5, '#f4fbff', '#c4def2'); rrect(ctx, -0.98, -0.45, 1.96, 0.98, 0.1); ctx.fill();
      ctx.strokeStyle = 'rgba(120,170,210,0.6)'; ctx.lineWidth = 0.035;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-0.98, -0.2 + i * 0.24); ctx.lineTo(0.98, -0.2 + i * 0.24); ctx.stroke(); for (let j = 0; j < 5; j++) { const x = -0.98 + j * 0.45 + (i % 2) * 0.22; ctx.beginPath(); ctx.moveTo(x, -0.2 + i * 0.24); ctx.lineTo(x, -0.44 + i * 0.24); ctx.stroke(); } }
      // 톱니 성벽
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#e6f3fb'; ctx.fillRect(-0.95 + i * 0.42, -0.62, 0.26, 0.2); }
      iceDoor(0, 0.53, 0.46, 0.6);
      crystal(-0.62, 0.5, 0.18); crystal(0.62, 0.5, 0.18);
      ctx.fillStyle = '#3d9bff'; poly(ctx, [-0.2, -0.3, 0.2, -0.3, 0.2, -0.05, 0, 0.05, -0.2, -0.05], '#3d9bff'); star(ctx, 0, -0.15, 0.08, '#ffffff', 0);
    } else if (kind === 'workshop') {
      ctx.fillStyle = lin(ctx, 0, -0.5, 0, 0.5, '#eef8ff', '#b9d8ee'); rrect(ctx, -0.95, -0.42, 1.9, 0.94, 0.14); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1.02, -0.38); ctx.quadraticCurveTo(0, -1.05, 1.02, -0.38); ctx.closePath(); ctx.fillStyle = '#9fd3ff'; ctx.fill();
      for (let i = -3; i <= 3; i++) poly(ctx, [i * 0.25 - 0.06, -0.42, i * 0.25 + 0.06, -0.42, i * 0.25, -0.25 - (i % 2 ? 0 : 0.08)], '#e6f8ff');
      ctx.fillStyle = '#4a7fb0'; rrect(ctx, -0.72, -0.05, 0.6, 0.57, 0.08); ctx.fill();
      ctx.strokeStyle = '#9fd3ff'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(-0.72, 0.2); ctx.lineTo(-0.12, 0.2); ctx.stroke();
      // 얼음 녹이는 난로
      ctx.fillStyle = '#5a86ad'; rrect(ctx, 0.25, 0.05, 0.45, 0.45, 0.08); ctx.fill(); ellipse(ctx, 0.47, 0.3, 0.12, 0.08, '#ffb347');
      ctx.fillStyle = '#5a86ad'; ctx.fillRect(0.4, -0.75, 0.13, 0.8);
    } else if (kind === 'tower') {
      // 얼음 등대 망루
      ctx.fillStyle = lin(ctx, -0.35, 0, 0.35, 0, '#ffffff', '#b9d8ee'); poly(ctx, [-0.38, 0.5, -0.26, -0.75, 0.26, -0.75, 0.38, 0.5], lin(ctx, -0.38, 0, 0.38, 0, '#ffffff', '#b9d8ee'));
      ctx.fillStyle = '#3d9bff'; ctx.fillRect(-0.33, 0.0, 0.66, 0.12); ctx.fillRect(-0.29, -0.4, 0.58, 0.1);
      ctx.fillStyle = '#d9efff'; rrect(ctx, -0.48, -1.18, 0.96, 0.46, 0.1); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.55, -1.14); ctx.quadraticCurveTo(0, -1.7, 0.55, -1.14); ctx.closePath(); ctx.fillStyle = '#5fa9e6'; ctx.fill();
      crystal(0, -1.5, 0.12);
    } else if (kind === 'nest') {
      // 얼음 활주로와 갈매기 횃대
      ctx.fillStyle = '#d9efff'; rrect(ctx, -1.0, 0.0, 2.0, 0.48, 0.2); ctx.fill();
      ctx.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) ctx.fillRect(-0.85 + i * 0.38, 0.2, 0.22, 0.07);
      ctx.fillStyle = '#5a86ad'; ctx.fillRect(0.5, -1.0, 0.1, 1.1);
      ctx.fillStyle = '#c4def2'; rrect(ctx, 0.25, -1.15, 0.6, 0.18, 0.06); ctx.fill();
      ctx.fillStyle = lin(ctx, 0, -0.6, 0, 0.0, '#f4fbff', '#c4def2'); rrect(ctx, -0.85, -0.55, 0.85, 0.6, 0.12); ctx.fill();
      ctx.beginPath(); ctx.arc(-0.42, -0.55, 0.43, Math.PI, 0); ctx.fillStyle = '#9fd3ff'; ctx.fill();
      circle(ctx, -0.42, -0.25, 0.1, '#fff6c8');
    }
  }
  function bunBuilding(ctx, kind, P, door, win) {
    // 꽃이 핀 둥근 풀밭 받침
    const pad = (rx, ry, y) => {
      shaded(ctx, 0, y, rx, ry, '#9ad97a', '#5fae4f', '#c8f0a8');
      for (const [fx, fy, c] of [[-0.75, 0.08, '#ffffff'], [0.72, 0.12, '#ffd23f'], [-0.45, 0.32, '#ff9ad5'], [0.4, 0.35, '#ffffff']]) { circle(ctx, fx * rx, y + fy * ry * 2 - ry * 0.3, 0.06, c); circle(ctx, fx * rx, y + fy * ry * 2 - ry * 0.3, 0.025, '#ffb03a'); }
    };
    // 땅에 심은 당근 (잎과 주황 머리만 보여요)
    const carrot = (x, y, s) => {
      ellipse(ctx, x - 0.06 * s, y - 0.28 * s, 0.07 * s, 0.22 * s, '#6cc36b', -0.35); ellipse(ctx, x + 0.06 * s, y - 0.3 * s, 0.07 * s, 0.24 * s, '#4f9a3c', 0.35); ellipse(ctx, x, y - 0.34 * s, 0.06 * s, 0.22 * s, '#7ad46b');
      ellipse(ctx, x, y - 0.04 * s, 0.16 * s, 0.1 * s, '#ff8a2f'); ellipse(ctx, x - 0.04 * s, y - 0.07 * s, 0.06 * s, 0.03 * s, '#ffb36b');
    };
    const shroom = (x, y, w, h, cap, dots) => {
      ctx.fillStyle = lin(ctx, x - w / 2, 0, x + w / 2, 0, '#fff8e6', '#e6d6b0'); rrect(ctx, x - w / 2, y - h, w, h, w * 0.25); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, y - h, w * 0.95, w * 0.62, 0, Math.PI, 0); ctx.closePath(); ctx.fillStyle = cap; ctx.fill();
      for (const [dx, dy, s] of dots) circle(ctx, x + dx * w, y - h + dy * w, s * w, '#ffffff');
    };
    const note = (x, y, s, col) => { ctx.font = `bold ${s}px sans-serif`; ctx.fillStyle = col; ctx.fillText('♪', x, y); };
    if (kind === 'base') {
      // 꽃밭 위의 큰 버섯 공연장
      pad(1.05, 0.42, 0.3);
      shroom(0, 0.4, 1.05, 0.75, '#9b5de5', [[-0.4, -0.3, 0.12], [0.2, -0.45, 0.1], [0.55, -0.2, 0.08], [-0.1, -0.15, 0.07]]);
      ctx.fillStyle = '#7d4cc0'; ctx.beginPath(); ctx.ellipse(0, -0.35, 1.0, 0.16, 0, 0, Math.PI); ctx.fill();
      door(0, 0.42, 0.42, 0.52);
      win(-0.33, -0.05, 0.12); win(0.33, -0.05, 0.12);
      // 갈대
      carrot(-0.92, 0.42, 1.1); carrot(-0.7, 0.48, 0.9); carrot(0.9, 0.44, 1.0);
      note(-0.7, -0.85, 0.42, '#ffd23f'); note(0.55, -1.0, 0.36, '#ff8fb0');
    } else if (kind === 'house') {
      pad(0.92, 0.36, 0.36);
      shroom(-0.05, 0.42, 0.72, 0.58, '#e8364f', [[-0.35, -0.3, 0.13], [0.25, -0.4, 0.1], [0.5, -0.15, 0.08]]);
      door(-0.05, 0.42, 0.3, 0.4);
      win(0.2, -0.0, 0.09);
      circle(ctx, 0.7, 0.32, 0.1, '#ffd23f'); circle(ctx, 0.7, 0.32, 0.04, '#ff8fb0');
    } else if (kind === 'barracks') {
      // 나무 울타리 연습장 + 북 간판
      pad(1.02, 0.4, 0.32);
      ctx.fillStyle = lin(ctx, 0, -0.5, 0, 0.5, '#f3d3a3', '#c99256'); rrect(ctx, -0.85, -0.45, 1.7, 0.92, 0.18); ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,30,0.45)'; ctx.lineWidth = 0.05; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(-0.78 + i * 0.195, -0.42); ctx.lineTo(-0.78 + i * 0.195, 0.45); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-0.98, -0.4); ctx.quadraticCurveTo(0, -1.0, 0.98, -0.4); ctx.closePath(); ctx.fillStyle = '#9b5de5'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-0.98, -0.4); ctx.quadraticCurveTo(0, -1.0, 0.98, -0.4); ctx.lineWidth = 0.08; ctx.strokeStyle = '#7d4cc0'; ctx.stroke();
      ctx.fillStyle = '#e8505b'; rrect(ctx, -0.22, -0.72, 0.44, 0.3, 0.06); ctx.fill(); ellipse(ctx, 0, -0.72, 0.22, 0.06, '#fff7e6');
      door(0, 0.48, 0.42, 0.5);
      note(0.45, -0.05, 0.36, '#9b5de5');
    } else if (kind === 'workshop') {
      // 나무 그루터기 악기 공방
      pad(1.0, 0.38, 0.34);
      ctx.fillStyle = lin(ctx, -0.8, 0, 0.8, 0, '#c9915a', '#8f5a2e'); rrect(ctx, -0.8, -0.55, 1.6, 1.0, 0.16); ctx.fill();
      ellipse(ctx, 0, -0.55, 0.8, 0.22, '#e8c08a'); ctx.strokeStyle = '#b07a4a'; ctx.lineWidth = 0.03;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.ellipse(0, -0.55, 0.8 * i / 4, 0.22 * i / 4, 0, 0, Math.PI * 2); ctx.stroke(); }
      door(-0.3, 0.42, 0.4, 0.5);
      // 작은 나팔 간판
      ctx.save(); ctx.translate(0.35, -0.05); ctx.rotate(-0.3);
      poly(ctx, [-0.2, -0.04, 0.15, -0.05, 0.32, -0.18, 0.32, 0.18, 0.15, 0.05, -0.2, 0.04], '#f2c14e');
      ctx.restore();
      ellipse(ctx, 0.55, -0.85, 0.08, 0.3, '#4fae5a', 0.3);
    } else if (kind === 'tower') {
      // 나무 다리 위 버섯 망루
      line(ctx, [-0.2, 0.5, -0.15, -0.8], 0.12, '#a8703f'); line(ctx, [0.2, 0.5, 0.15, -0.8], 0.12, '#a8703f');
      line(ctx, [-0.18, 0.1, 0.18, -0.25], 0.06, '#7a4b2a'); line(ctx, [0.18, 0.1, -0.18, -0.25], 0.06, '#7a4b2a');
      ellipse(ctx, 0, -0.9, 0.62, 0.2, '#c99256'); ellipse(ctx, 0, -0.94, 0.55, 0.14, '#e7bb85');
      carrot(0.42, 0.52, 0.8);
      ctx.fillStyle = '#e6d6b0'; rrect(ctx, -0.35, -1.3, 0.7, 0.4, 0.1); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -1.3, 0.5, 0.28, 0, Math.PI, 0); ctx.fillStyle = '#9b5de5'; ctx.fill();
      circle(ctx, -0.18, -1.45, 0.06, '#ffffff'); circle(ctx, 0.15, -1.4, 0.05, '#ffffff');
    } else if (kind === 'nest') {
      // 꽃밭 이착륙장과 당근밭
      pad(1.05, 0.45, 0.25);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.05; ctx.setLineDash([0.12, 0.1]); ctx.beginPath(); ctx.ellipse(-0.1, 0.22, 0.55, 0.22, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      line(ctx, [0.8, 0.35, 0.8, -0.85], 0.06, '#7a4b2a'); ctx.fillStyle = '#9b5de5'; rrect(ctx, 0.5, -0.95, 0.3, 0.22, 0.04); ctx.fill(); heart(ctx, 0.65, -0.86, 0.07, '#ffd1ea');
      carrot(0.62, 0.42, 0.8); carrot(0.92, 0.38, 0.7);
      circle(ctx, -0.1, 0.22, 0.12, '#ffd23f');
      ellipse(ctx, -0.65, 0.05, 0.18, 0.1, '#ff8fb0'); circle(ctx, -0.65, 0.02, 0.06, '#ffd23f');
    }
  }
  // 움직이는 장식 (깃발, 연기, 톱니 등): 굽지 않고 매번 그려요
  function buildingAnim(ctx, kind, fac, t) {
    const P = PAL[fac];
    const flag = (x, y, h, col) => {
      line(ctx, [x, y, x, y - h], 0.05, '#6b5a4a');
      const w = Math.sin(t * 4) * 0.06;
      ctx.beginPath(); ctx.moveTo(x, y - h); ctx.quadraticCurveTo(x + 0.22, y - h + 0.02 + w, x + 0.42, y - h + 0.08 + w); ctx.lineTo(x, y - h + 0.28); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    if (kind === 'base') {
      if (fac === 'ham') { flag(-0.25, -0.75, 0.55, P.flag); smoke(ctx, 0.53, -0.98, t); }
      else if (fac === 'pen') { flag(0.0, -1.35, 0.5, P.flag); sparkle(ctx, -0.55, -0.45, t); }
      else { notesFloat(ctx, 0.1, -1.0, t); }
    } else if (kind === 'barracks') {
      if (fac === 'ham') flag(0.0, -1.0, 0.42, P.flag);
      else if (fac === 'pen') flag(0.78, -0.6, 0.45, P.flag);
      else flag(0.0, -0.95, 0.42, P.flag);
    } else if (kind === 'workshop') {
      if (fac === 'ham') smoke(ctx, 0.73, -1.12, t);
      else if (fac === 'pen') smoke(ctx, 0.46, -0.78, t);
      // 톱니
      ctx.save(); ctx.translate(fac === 'bun' ? 0.45 : 0.75, fac === 'bun' ? 0.15 : 0.32); ctx.rotate(t * 1.5);
      for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillStyle = '#9aa3ad'; ctx.fillRect(-0.04, -0.2, 0.08, 0.08); }
      circle(ctx, 0, 0, 0.14, '#b8c0c8'); circle(ctx, 0, 0, 0.05, '#6b7480');
      ctx.restore();
    } else if (kind === 'nest') {
      // 바람자루
      if (fac === 'ham') {
        const w = Math.sin(t * 3) * 0.08;
        ctx.beginPath(); ctx.moveTo(-0.75, -0.9); ctx.lineTo(-0.3, -0.82 + w); ctx.lineTo(-0.3, -0.68 + w); ctx.lineTo(-0.75, -0.7); ctx.closePath(); ctx.fillStyle = '#ff7a2f'; ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-0.6, -0.86 + w * 0.3, 0.1, 0.17);
      } else if (fac === 'pen') {
        const on = (Math.sin(t * 3) + 1) / 2;
        circle(ctx, 0.55, -1.12, 0.12 + on * 0.04, `rgba(255,230,120,${0.5 + on * 0.5})`);
      } else {
        // 나비가 맴돌아요
        const a = t * 2.2, x = -0.2 + Math.cos(a) * 0.45, y = -0.6 + Math.sin(a) * 0.15, o = 0.4 + 0.6 * Math.abs(Math.sin(t * 9));
        ellipse(ctx, x - 0.07, y - 0.04, 0.09, 0.08 * o, '#ff9ad5', -0.3); ellipse(ctx, x + 0.07, y - 0.04, 0.09, 0.08 * o, '#c39bff', 0.3); ellipse(ctx, x, y, 0.025, 0.07, '#4a3560');
      }
    }
  }
  function smoke(ctx, x, y, t) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.5 + i / 3) % 1;
      circle(ctx, x + Math.sin(p * 6 + i) * 0.06, y - p * 0.6, 0.07 + p * 0.1, `rgba(240,240,240,${0.7 * (1 - p)})`);
    }
  }
  function sparkle(ctx, x, y, t) { const a = (Math.sin(t * 3) + 1) / 2; star(ctx, x, y, 0.06 + a * 0.06, `rgba(255,255,255,${0.4 + a * 0.6})`, t); }
  function notesFloat(ctx, x, y, t) {
    ctx.font = 'bold 0.32px sans-serif';
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.4 + i * 0.5) % 1;
      ctx.fillStyle = i ? `rgba(255,143,176,${1 - p})` : `rgba(255,210,63,${1 - p})`;
      ctx.fillText(i ? '♫' : '♪', x + Math.sin(p * 5 + i) * 0.2 + i * 0.3, y - p * 0.7);
    }
  }
  const BBOX = { base: [-1.3, -1.7, 1.35, 0.95], house: [-1.15, -1.0, 1.15, 0.95], barracks: [-1.2, -1.15, 1.2, 0.95], workshop: [-1.15, -1.2, 1.15, 0.95], tower: [-0.95, -1.85, 0.95, 0.95], nest: [-1.15, -1.3, 1.15, 0.95] };
  function building(ctx, kind, fac, r, t, skin) {
    const px = bucket(scaleOf(ctx) * r);
    ellipse(ctx, 0, r * 0.55, r * 1.08, r * 0.36, 'rgba(0,0,0,0.15)');
    const sk = skin && SKINS[fac] && SKINS[fac][skin] ? skin : '';
    const key = `b|${kind}|${fac}|${sk}|${px}`;
    const c = cache.get(key) || withSkin(fac, sk, () => bake(key, BBOX[kind] || BBOX.house, px, OUTLINE[fac], (g) => drawBuilding(g, kind, fac)));
    ctx.drawImage(c, -c.ox * r / px, -c.oy * r / px, c.width * r / px, c.height * r / px);
    ctx.save(); ctx.scale(r, r); withSkin(fac, sk, () => buildingAnim(ctx, kind, fac, t)); ctx.restore();
  }

  root.Art = {
    PAL, OUTLINE, SKINS, withSkin, circle, ellipse, rrect, star, heart, critter, drawUnit, drawBuilding, unit, building,
    setCanvasMaker(fn) { makeCanvas = fn; }, clearCache() { cache.clear(); cacheBytes = 0; }, get cacheBytes() { return cacheBytes; }, get cacheSize() { return cache.size; },
  };
})(typeof self !== 'undefined' ? self : this);

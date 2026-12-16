/*
 * 뽀짝 대작전 — 화면 꾸미기 도구 (색, 유리 패널, 버튼, 아바타, 등급 배지, 반짝이 효과)
 * 귀여움은 지키면서 깊은 밤하늘 + 금빛 테두리로 고급스럽게 맞췄어요.
 */
(function (root) {
  'use strict';
  const R = root.Render, Rank = root.Rank;
  const FONT = '"Pretendard", "SUIT", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, -apple-system, "Malgun Gothic", sans-serif';

  const TH = {
    bg0: '#120f2a', bg1: '#221c4d', bg2: '#3d3080', horizon: '#ff9fb8',
    glass: 'rgba(255,255,255,0.075)', glass2: 'rgba(255,255,255,0.13)', line: 'rgba(255,226,170,0.30)', line2: 'rgba(255,255,255,0.10)',
    gold0: '#fff3c9', gold1: '#ffd56b', gold2: '#e79e32', goldTxt: '#4a2c06',
    cream: '#fff7ea', mute: '#c3b9e6', dim: '#8f86b8', pink: '#ff8fb8', mint: '#78e0b2', sky: '#8fd0ff', red: '#ff7b8a', lilac: '#b9a6ff',
    panel: 'rgba(24,20,52,0.92)',
  };
  const STYLES = {
    gold: { a: '#fff0b8', b: '#ffcf5c', c: '#e39a2d', fg: '#4a2c06', glow: 'rgba(255,200,90,0.45)' },
    mint: { a: '#c9ffe4', b: '#6fe0aa', c: '#2fae7a', fg: '#0f3d2a', glow: 'rgba(110,224,170,0.35)' },
    pink: { a: '#ffe0ee', b: '#ff9cc6', c: '#e0558f', fg: '#4a1030', glow: 'rgba(255,140,190,0.35)' },
    sky: { a: '#e2f4ff', b: '#92d2ff', c: '#4a98e0', fg: '#0c2c4a', glow: 'rgba(130,200,255,0.35)' },
    lilac: { a: '#efe8ff', b: '#bba8ff', c: '#7a62e0', fg: '#22144a', glow: 'rgba(180,160,255,0.35)' },
    danger: { a: '#ffe0e3', b: '#ff8e99', c: '#d94557', fg: '#4a0c14', glow: 'rgba(255,120,130,0.3)' },
    glass: { glass: true, fg: '#fff7ea' },
    dark: { dark: true, fg: '#fff7ea' },
  };

  const ease = {
    out: (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3),
    back: (t) => { t = Math.max(0, Math.min(1, t)); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    inOut: (t) => { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  };

  let quality = 'high';
  function setQuality(q) { quality = q; }

  // 글자 크기 설정: 작은 글자일수록 더 크게 (큰 제목은 조금만)
  let tScale = 1;
  function setTextScale(k) { tScale = k || 1; }
  const sz = (size) => (tScale === 1 ? size : Math.round(size * (size <= 16 ? tScale : 1 + (tScale - 1) * 0.5) * 2) / 2);
  const VC = new Map();
  function vOff(ctx) {
    const f = ctx.font; let v = VC.get(f);
    if (v === undefined) {
      // 잉크 높이는 지금 기준선에 따라 달라져요. 반드시 'alphabetic' 기준으로 재요
      const bl = ctx.textBaseline; ctx.textBaseline = 'alphabetic';
      const m = ctx.measureText('가H');
      ctx.textBaseline = bl;
      const px = parseFloat((/(\d+(?:\.\d+)?)px/.exec(f) || [0, 0])[1]) || 0;
      const a = m && m.actualBoundingBoxAscent, d = (m && m.actualBoundingBoxDescent) || 0;
      v = typeof a === 'number' && a > 0 ? (a - d) / 2 : null;
      // 이상한 값(측정 미지원, 글꼴 미로딩)이면 대체값: 한글 잉크 가운데는 대략 글자 크기의 0.36배 위
      if (px && (v === null || v < px * 0.2 || v > px * 0.55)) v = px * 0.36;
      if (VC.size > 300) VC.clear();
      VC.set(f, v);
    }
    return v;
  }
  // 글꼴이 늦게 들어오면 처음 잰 값이 틀릴 수 있어요. 글꼴이 바뀌면 다시 재요
  try { if (root.document && document.fonts) { const reset = () => VC.clear(); document.fonts.ready.then(reset); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', reset); } } catch (e) {}
  function txt(ctx, s, x, y, size, color, align, weight, o) {
    o = o || {};
    size = sz(size);
    ctx.font = `${weight || 800} ${size}px ${FONT}`;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (o.maxW) { let fs = size; while (fs > 8 && ctx.measureText(s).width > o.maxW) { fs -= 1; ctx.font = `${weight || 800} ${fs}px ${FONT}`; } }
    // 'middle'은 글꼴마다 위아래로 치우쳐 보여요. 한글·대문자 잉크의 가운데를 y에 맞춰요
    if (ctx.textBaseline === 'middle') { const v = vOff(ctx); if (v !== null) { ctx.textBaseline = 'alphabetic'; y += v; } }
    if (o.shadow && quality !== 'low') { ctx.save(); ctx.shadowColor = o.shadow; ctx.shadowBlur = o.blur || 8; ctx.shadowOffsetY = o.dy === undefined ? 2 : o.dy; ctx.fillStyle = color; ctx.fillText(s, x, y); ctx.restore(); ctx.textBaseline = 'middle'; return; }
    if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || Math.max(3, size / 5); ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
    ctx.textBaseline = 'middle';
  }
  function measure(ctx, s, size, weight) { ctx.font = `${weight || 800} ${sz(size)}px ${FONT}`; return ctx.measureText(s).width; }

  // 여러 줄 글자 (너비에 맞춰 줄바꿈)
  function wrap(ctx, s, x, y, w, size, color, lh, align, weight) {
    const out = lines(ctx, s, w, size, weight);
    out.forEach((l, i) => txt(ctx, l, x, y + i * (lh || size * 1.4), size, color, align || 'center', weight || 700));
    return out.length;
  }
  // 줄 나누기만 해요 (그리지 않아요). 높이를 미리 셀 때 써요
  function lines(ctx, s, w, size, weight) {
    ctx.font = `${weight || 700} ${sz(size)}px ${FONT}`;
    const out = [];
    for (const para of String(s).split('\n')) {
      // 띄어쓰기 단위로 줄을 나눠요. 한 낱말이 너무 길 때만 글자 단위로 끊어요.
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (ctx.measureText(t).width <= w) { line = t; continue; }
        if (line) out.push(line);
        line = '';
        for (const ch of Array.from(word)) {
          const t2 = line + ch;
          if (ctx.measureText(t2).width > w && line) { out.push(line); line = ch; } else line = t2;
        }
      }
      out.push(line);
    }
    return out;
  }

  // ---------- 배경: 깊은 밤하늘, 반짝이는 별, 오로라, 언덕 ----------
  const STARS = []; for (let i = 0; i < 90; i++) STARS.push({ x: Math.random(), y: Math.random() * 0.75, r: 0.4 + Math.random() * 1.3, p: Math.random() * 6, s: 0.6 + Math.random() * 1.6 });
  function sky(ctx, W, H, t, o) {
    o = o || {};
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, TH.bg0); g.addColorStop(0.45, TH.bg1); g.addColorStop(0.8, TH.bg2); g.addColorStop(1, '#6a4a9a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (quality !== 'low') {
      // 오로라
      for (let i = 0; i < 3; i++) {
        const cx = W * (0.2 + i * 0.32) + Math.sin(t * 0.15 + i * 2) * 40, cy = H * (0.18 + i * 0.07);
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.55);
        const col = ['rgba(255,150,200,', 'rgba(140,170,255,', 'rgba(150,255,210,'][i];
        rg.addColorStop(0, col + '0.16)'); rg.addColorStop(1, col + '0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      }
    }
    for (const s of STARS) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(t * s.s + s.p));
      ctx.globalAlpha = a; ctx.fillStyle = '#fffbe8';
      ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (o.hills !== false) {
      const hy = H * (o.hillY || 0.78);
      const hg = ctx.createLinearGradient(0, hy - 60, 0, H);
      hg.addColorStop(0, '#3b2f73'); hg.addColorStop(1, '#1d1840');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, hy);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, hy - 26 * Math.sin(x / W * Math.PI * 1.3 + 0.6) - 10 * Math.sin(x / 37));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      const hg2 = ctx.createLinearGradient(0, hy, 0, H);
      hg2.addColorStop(0, '#2a2258'); hg2.addColorStop(1, '#120f2a');
      ctx.fillStyle = hg2;
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, hy + 40);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, hy + 30 - 22 * Math.sin(x / W * Math.PI * 2 + 2));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  }

  // ---------- 유리 패널 ----------
  function glass(ctx, x, y, w, h, r, o) {
    o = o || {};
    ctx.save();
    if (quality !== 'low' && o.shadow !== false) { ctx.shadowColor = 'rgba(5,3,20,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; }
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, o.top || 'rgba(255,255,255,0.13)'); g.addColorStop(1, o.bottom || 'rgba(255,255,255,0.05)');
    R.rrect(ctx, x, y, w, h, r); ctx.fillStyle = o.solid || 'rgba(30,24,66,0.55)'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = o.lw || 1.2; ctx.strokeStyle = o.border || TH.line; ctx.stroke();
    ctx.restore();
  }

  // ---------- 버튼 ----------
  function btnFace(ctx, x, y, w, h, r, style, pressed, enabled) {
    const S = STYLES[style] || STYLES.glass;
    const k = pressed ? 0.96 : 1;
    const cx = x + w / 2, cy = y + h / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    if (!enabled) ctx.globalAlpha = 0.45;
    if (S.glass || S.dark) {
      glass(ctx, x, y, w, h, r, { solid: S.dark ? 'rgba(14,11,36,0.75)' : 'rgba(40,32,86,0.55)', shadow: !pressed });
    } else {
      if (quality !== 'low' && !pressed) { ctx.shadowColor = S.glow; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5; }
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, S.a); g.addColorStop(0.55, S.b); g.addColorStop(1, S.c);
      R.rrect(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
      ctx.shadowColor = 'transparent';
      // 윗부분 윤기
      ctx.save(); R.rrect(ctx, x, y, w, h, r); ctx.clip();
      const sh = ctx.createLinearGradient(0, y, 0, y + h * 0.5);
      sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh; R.rrect(ctx, x + 3, y + 2, w - 6, h * 0.48, Math.max(2, r - 3)); ctx.fill();
      ctx.restore();
      R.rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
    }
    ctx.restore();
    return S.fg;
  }

  // ---------- 아바타 ----------
  const AV_BG = ['#ffd9a8', '#ffc2d6', '#c9f0c0', '#ffe08a', '#d6c8ff', '#ffe9b0', '#bfe3ff', '#cfd6ff', '#c9f0e0', '#ffd2e0', '#e0d0ff', '#fff0b0',
    '#d8f5b0', '#bff0d8', '#ffe0f0', '#e6f7a0', '#c8e8ff', '#ffd9b8'];
  function accessory(ctx, kind, r, t) {
    ctx.save();
    if (kind === 1) { // 리본
      ctx.translate(-r * 0.15, -r * 0.95);
      R.ellipse(ctx, -r * 0.22, 0, r * 0.22, r * 0.14, '#ff5f8f', -0.4); R.ellipse(ctx, r * 0.22, 0, r * 0.22, r * 0.14, '#ff5f8f', 0.4); R.circle(ctx, 0, 0, r * 0.09, '#ffd1df');
    } else if (kind === 2) { // 새싹
      ctx.translate(0, -r * 1.05);
      ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.moveTo(0, r * 0.2); ctx.lineTo(0, -r * 0.05); ctx.stroke();
      R.ellipse(ctx, -r * 0.14, -r * 0.1, r * 0.16, r * 0.08, '#7ad46b', -0.5); R.ellipse(ctx, r * 0.14, -r * 0.12, r * 0.16, r * 0.08, '#8ee07a', 0.5);
    } else if (kind === 3) { // 꽃
      ctx.translate(r * 0.5, -r * 0.75);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + t * 0.4; R.circle(ctx, Math.cos(a) * r * 0.13, Math.sin(a) * r * 0.13, r * 0.1, '#ffffff'); }
      R.circle(ctx, 0, 0, r * 0.08, '#ffcf5c');
    } else if (kind === 4) { // 고깔모자
      ctx.translate(-r * 0.05, -r * 0.95); ctx.rotate(-0.15);
      ctx.beginPath(); ctx.moveTo(-r * 0.3, r * 0.12); ctx.lineTo(0, -r * 0.55); ctx.lineTo(r * 0.3, r * 0.12); ctx.closePath();
      const g = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.1); g.addColorStop(0, '#9b8cff'); g.addColorStop(1, '#6a58e0'); ctx.fillStyle = g; ctx.fill();
      R.star(ctx, 0, -r * 0.2, r * 0.09, '#ffe08a'); R.circle(ctx, 0, -r * 0.57, r * 0.08, '#ffd1df');
    } else if (kind === 5) { // 왕관
      ctx.translate(-r * 0.05, -r * 0.98);
      ctx.beginPath(); ctx.moveTo(-r * 0.32, r * 0.12); ctx.lineTo(-r * 0.32, -r * 0.14); ctx.lineTo(-r * 0.16, r * 0.0); ctx.lineTo(0, -r * 0.22); ctx.lineTo(r * 0.16, r * 0.0); ctx.lineTo(r * 0.32, -r * 0.14); ctx.lineTo(r * 0.32, r * 0.12); ctx.closePath();
      const g = ctx.createLinearGradient(0, -r * 0.22, 0, r * 0.12); g.addColorStop(0, '#fff3c0'); g.addColorStop(1, '#e8a23a'); ctx.fillStyle = g; ctx.fill();
      R.circle(ctx, 0, r * 0.02, r * 0.05, '#ff5f8f');
    }
    ctx.restore();
  }
  function frameRing(ctx, frame, x, y, r, t) {
    ctx.save();
    if (!frame) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.stroke(); ctx.restore(); return; }
    let a = '#fff3c0', b = '#e79e32';
    if (frame === 'candy') { a = '#ffffff'; b = '#ff7fb0'; }
    else if (frame === 'leaf') { a = '#c9ffb8'; b = '#3f9a4a'; }
    else if (frame === 'night') { a = '#9fb4ff'; b = '#2a2272'; }
    else if (frame === 'heart') { a = '#ffd0e0'; b = '#ff5d8f'; }
    else if (frame === 'flower') { a = '#fff6c0'; b = '#7ad46b'; }
    else if (frame === 'ice') { a = '#ffffff'; b = '#5fb7ff'; }
    else if (frame === 'fire') { a = '#ffe066'; b = '#ff4d2a'; }
    else if (frame === 'crown') { a = '#fff0b8'; b = '#b8860b'; }
    else if (frame.startsWith('tier:')) { const ti = Rank.TIERS.find((x) => x.id === frame.slice(5)) || Rank.TIERS[0]; a = ti.col; b = ti.deep; }
    let g = ctx.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, a); g.addColorStop(1, b);
    if (frame === 'rainbow') { g = ctx.createLinearGradient(x - r, y, x + r, y); ['#ff6b6b', '#ffb84d', '#ffe066', '#6fe0aa', '#5fb7ff', '#b98cff'].forEach((c, i) => g.addColorStop(i / 5, c)); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(2.5, r * 0.14); ctx.strokeStyle = g; ctx.stroke();
    if (frame === 'heart') { for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2 + t * 0.4; R.heart ? R.heart(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.11, '#ff5d8f') : root.Art.heart(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.11, '#ff5d8f'); } }
    if (frame === 'flower') { for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2 - Math.PI / 2; const fx = x + Math.cos(an) * r, fy = y + Math.sin(an) * r; for (let k = 0; k < 5; k++) R.circle(ctx, fx + Math.cos(k * 1.2566) * r * 0.06, fy + Math.sin(k * 1.2566) * r * 0.06, r * 0.055, i % 2 ? '#ffb3d9' : '#ffffff'); R.circle(ctx, fx, fy, r * 0.04, '#ffd23f'); } }
    if (frame === 'ice') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.035); for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2 + 0.3; const fx = x + Math.cos(an) * r, fy = y + Math.sin(an) * r, q = r * 0.1; ctx.beginPath(); for (let k = 0; k < 3; k++) { const b2 = k * Math.PI / 3; ctx.moveTo(fx - Math.cos(b2) * q, fy - Math.sin(b2) * q); ctx.lineTo(fx + Math.cos(b2) * q, fy + Math.sin(b2) * q); } ctx.stroke(); } }
    if (frame === 'fire') { for (let i = 0; i < 9; i++) { const an = i / 9 * Math.PI * 2 + t * 0.6; const fx = x + Math.cos(an) * r, fy = y + Math.sin(an) * r, fl = r * (0.12 + 0.04 * Math.sin(t * 9 + i * 2)); ctx.beginPath(); ctx.moveTo(fx, fy - fl * 1.6); ctx.quadraticCurveTo(fx + fl, fy, fx, fy + fl * 0.6); ctx.quadraticCurveTo(fx - fl, fy, fx, fy - fl * 1.6); ctx.fillStyle = i % 2 ? '#ffb84d' : '#ff6a2a'; ctx.fill(); } }
    if (frame === 'rainbow') { for (let i = 0; i < 3; i++) { const an = i / 3 * Math.PI * 2 + t * 0.7; R.star(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.11, '#ffffff', an); } }
    if (frame === 'crown') { const s = r * 0.32, cy = y - r - s * 0.15; ctx.beginPath(); ctx.moveTo(x - s, cy + s * 0.45); ctx.lineTo(x - s * 1.05, cy - s * 0.5); ctx.lineTo(x - s * 0.5, cy - s * 0.05); ctx.lineTo(x, cy - s * 0.75); ctx.lineTo(x + s * 0.5, cy - s * 0.05); ctx.lineTo(x + s * 1.05, cy - s * 0.5); ctx.lineTo(x + s, cy + s * 0.45); ctx.closePath(); const cg = ctx.createLinearGradient(x, cy - s, x, cy + s); cg.addColorStop(0, '#fff3c0'); cg.addColorStop(1, '#e39a2d'); ctx.fillStyle = cg; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.03); ctx.strokeStyle = '#a86a10'; ctx.stroke(); R.circle(ctx, x, cy + s * 0.12, s * 0.16, '#ff5d8f'); }
    if (frame === 'candy') { for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2 + t * 0.3; R.circle(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.05, i % 2 ? '#ff7fb0' : '#ffffff'); } }
    if (frame === 'night' || frame === 'gold' || frame.startsWith('tier:')) { for (let i = 0; i < 4; i++) { const an = i / 4 * Math.PI * 2 + t * 0.5; R.star(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.12, frame === 'night' ? '#ffe9a0' : '#ffffff', an); } }
    if (frame === 'leaf') { for (let i = 0; i < 3; i++) { const an = -Math.PI / 2 + (i - 1) * 0.5; R.ellipse(ctx, x + Math.cos(an) * r, y + Math.sin(an) * r, r * 0.16, r * 0.08, '#7ad46b', an); } }
    ctx.restore();
  }
  function avatar(ctx, av, x, y, r, frame, t, o) {
    o = o || {};
    av = Math.max(0, Math.min(AV_BG.length - 1, av | 0));
    const fac = av < 6 ? 'ham' : av < 12 ? 'pen' : 'bun';
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, AV_BG[av]);
    ctx.fillStyle = g; ctx.fill();
    ctx.clip();
    ctx.translate(x - r * 0.08, y + r * 0.22);
    const cr = r * 0.62;
    R.critter(ctx, fac, cr, o.blink || (Math.sin((t || 0) * 0.9 + av) > 0.985));
    accessory(ctx, av % 6, cr, t || 0);
    ctx.restore();
    frameRing(ctx, frame || '', x, y, r, t || 0);
    if (o.lock) {
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(14,10,36,0.55)'; ctx.fill(); ctx.restore();
      lockIcon(ctx, x, y, r * 0.35);
    }
  }
  function lockIcon(ctx, x, y, s) {
    ctx.save(); ctx.strokeStyle = '#fff7ea'; ctx.lineWidth = s * 0.22;
    ctx.beginPath(); ctx.arc(x, y - s * 0.25, s * 0.45, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#fff7ea'; R.rrect(ctx, x - s * 0.7, y - s * 0.25, s * 1.4, s * 1.05, s * 0.2); ctx.fill();
    ctx.restore();
  }

  // ---------- 등급 배지 ----------
  function tierBadge(ctx, ti, x, y, r, t, o) {
    o = o || {};
    const T = Rank.TIERS[Math.max(0, Math.min(Rank.TIERS.length - 1, ti))];
    ctx.save(); ctx.translate(x, y);
    if (quality !== 'low' && !o.flat) { ctx.shadowColor = T.col; ctx.shadowBlur = r * 0.8; }
    // 보석 모양 방패
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.02); }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, T.col); g.addColorStop(1, T.deep);
    ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    const rim = ctx.createLinearGradient(0, -r, 0, r); rim.addColorStop(0, '#fff6d0'); rim.addColorStop(1, '#c58a24');
    ctx.strokeStyle = rim; ctx.stroke();
    // 안쪽 무늬
    const e = r * 0.5, W = '#ffffff';
    if (T.id === 'bean') { R.ellipse(ctx, 0, 0, e * 0.7, e * 0.95, '#fff4e0', 0.5); R.ellipse(ctx, e * 0.1, -e * 0.1, e * 0.2, e * 0.4, 'rgba(255,255,255,0.8)', 0.5); }
    else if (T.id === 'sprout') { R.ellipse(ctx, -e * 0.4, -e * 0.1, e * 0.5, e * 0.25, W, -0.5); R.ellipse(ctx, e * 0.4, -e * 0.2, e * 0.5, e * 0.25, W, 0.5); ctx.fillStyle = W; ctx.fillRect(-e * 0.07, -e * 0.1, e * 0.14, e * 0.8); }
    else if (T.id === 'petal') { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 - Math.PI / 2; R.circle(ctx, Math.cos(a) * e * 0.45, Math.sin(a) * e * 0.45, e * 0.32, W); } R.circle(ctx, 0, 0, e * 0.25, '#ffd56b'); }
    else if (T.id === 'berry') { R.circle(ctx, -e * 0.3, e * 0.15, e * 0.4, W); R.circle(ctx, e * 0.3, e * 0.15, e * 0.4, W); R.ellipse(ctx, 0, -e * 0.45, e * 0.35, e * 0.15, '#bdf0a8'); }
    else if (T.id === 'starlight') { R.star(ctx, 0, 0, e * 0.95, W, Math.sin(t || 0) * 0.1); }
    else if (T.id === 'rainbow') { ['#ff8e99', '#ffd56b', '#78e0b2', '#8fd0ff'].forEach((c, i) => { ctx.beginPath(); ctx.arc(0, e * 0.4, e * (0.95 - i * 0.2), Math.PI, 0); ctx.lineWidth = e * 0.18; ctx.strokeStyle = c; ctx.stroke(); }); }
    else if (T.id === 'crown') { ctx.beginPath(); ctx.moveTo(-e * 0.8, e * 0.45); ctx.lineTo(-e * 0.8, -e * 0.35); ctx.lineTo(-e * 0.4, e * 0.05); ctx.lineTo(0, -e * 0.6); ctx.lineTo(e * 0.4, e * 0.05); ctx.lineTo(e * 0.8, -e * 0.35); ctx.lineTo(e * 0.8, e * 0.45); ctx.closePath(); ctx.fillStyle = W; ctx.fill(); }
    // 반짝임
    if (o.shine !== false && quality !== 'low') {
      const k = ((t || 0) * 0.5) % 2;
      if (k < 1) {
        ctx.save();
        ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.02); } ctx.closePath(); ctx.clip();
        const sx = -r * 1.5 + k * r * 3;
        const sg = ctx.createLinearGradient(sx - r * 0.3, 0, sx + r * 0.3, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.6)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg; ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function bar(ctx, x, y, w, h, p, a, b) {
    R.rrect(ctx, x, y, w, h, h / 2); ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
    if (p > 0) {
      const ww = Math.max(h, w * Math.min(1, p));
      const g = ctx.createLinearGradient(x, 0, x + ww, 0); g.addColorStop(0, a || TH.gold1); g.addColorStop(1, b || TH.gold2);
      R.rrect(ctx, x, y, ww, h, h / 2); ctx.fillStyle = g; ctx.fill();
      R.rrect(ctx, x + 1, y + 1, ww - 2, h * 0.4, h * 0.2); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    }
  }

  function coin(ctx, x, y, r) {
    const g = ctx.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, '#fff3c0'); g.addColorStop(1, '#e39a2d');
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = r * 0.15; ctx.strokeStyle = '#c9801c'; ctx.stroke();
    R.star(ctx, x, y, r * 0.5, '#fff8de');
  }

  // 보석 (게임 안 재화)
  function gem(ctx, x, y, r) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(-r, -r * 0.3); ctx.lineTo(-r * 0.5, -r * 0.85); ctx.lineTo(r * 0.5, -r * 0.85); ctx.lineTo(r, -r * 0.3); ctx.lineTo(0, r); ctx.closePath();
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#d9c9ff'); g.addColorStop(1, '#7a52ff');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.13); ctx.strokeStyle = '#4a2fb0'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, -r * 0.3); ctx.lineTo(r, -r * 0.3); ctx.moveTo(-r * 0.35, -r * 0.3); ctx.lineTo(0, r * 0.9); ctx.lineTo(r * 0.35, -r * 0.3); ctx.lineWidth = Math.max(0.6, r * 0.07); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.55); ctx.lineTo(-r * 0.25, -r * 0.7); ctx.lineWidth = Math.max(0.8, r * 0.12); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.restore();
  }

  // 작은 그림 아이콘 (메뉴 아래 줄)
  function icon(ctx, name, x, y, s, col) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = s * 0.14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (name === 'play') { ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.7); ctx.lineTo(s * 0.7, 0); ctx.lineTo(-s * 0.45, s * 0.7); ctx.closePath(); ctx.fill(); }
    else if (name === 'stop') { R.rrect(ctx, -s * 0.55, -s * 0.6, s * 0.38, s * 1.2, s * 0.1); ctx.fill(); R.rrect(ctx, s * 0.17, -s * 0.6, s * 0.38, s * 1.2, s * 0.1); ctx.fill(); }
    else if (name === 'ping') { ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.5, Math.PI, 0); ctx.lineTo(0, s * 0.8); ctx.closePath(); ctx.fill(); }
    else if (name === 'eye') { ctx.beginPath(); ctx.ellipse(0, 0, s * 0.85, s * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.fill(); }
    else if (name === 'list') { for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.7, i * s * 0.5); ctx.lineTo(s * 0.7, i * s * 0.5); ctx.stroke(); } }
    else if (name === 'home') { ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.05); ctx.lineTo(0, -s * 0.8); ctx.lineTo(s * 0.8, -s * 0.05); ctx.stroke(); R.rrect(ctx, -s * 0.55, -s * 0.15, s * 1.1, s * 0.85, s * 0.15); ctx.stroke(); }
    else if (name === 'map') { ctx.beginPath(); ctx.moveTo(-s * 0.85, -s * 0.55); ctx.lineTo(-s * 0.3, -s * 0.8); ctx.lineTo(s * 0.3, -s * 0.55); ctx.lineTo(s * 0.85, -s * 0.8); ctx.lineTo(s * 0.85, s * 0.55); ctx.lineTo(s * 0.3, s * 0.8); ctx.lineTo(-s * 0.3, s * 0.55); ctx.lineTo(-s * 0.85, s * 0.8); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.8); ctx.lineTo(-s * 0.3, s * 0.55); ctx.moveTo(s * 0.3, -s * 0.55); ctx.lineTo(s * 0.3, s * 0.8); ctx.stroke(); }
    else if (name === 'rank') { R.rrect(ctx, -s * 0.8, -s * 0.05, s * 0.45, s * 0.75, s * 0.08); ctx.fill(); R.rrect(ctx, -s * 0.22, -s * 0.6, s * 0.45, s * 1.3, s * 0.08); ctx.fill(); R.rrect(ctx, s * 0.36, -s * 0.3, s * 0.45, s * 1.0, s * 0.08); ctx.fill(); }
    else if (name === 'mission') { R.rrect(ctx, -s * 0.65, -s * 0.8, s * 1.3, s * 1.55, s * 0.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.32, -s * 0.05); ctx.lineTo(-s * 0.08, s * 0.2); ctx.lineTo(s * 0.35, -s * 0.3); ctx.stroke(); }
    else if (name === 'profile') { ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.38, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, s * 0.55, s * 0.7, s * 0.42, 0, Math.PI, 0); ctx.fill(); }
    else if (name === 'settings') { for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(-s * 0.13, -s * 0.85, s * 0.26, s * 0.4); ctx.restore(); } ctx.lineWidth = s * 0.3; ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.stroke(); }
    else if (name === 'shop') { ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.3); ctx.lineTo(s * 0.7, -s * 0.3); ctx.lineTo(s * 0.55, s * 0.75); ctx.lineTo(-s * 0.55, s * 0.75); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.35, Math.PI, 0); ctx.stroke(); }
    else if (name === 'trophy') { ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.75); ctx.lineTo(s * 0.55, -s * 0.75); ctx.lineTo(s * 0.42, -s * 0.05); ctx.quadraticCurveTo(0, s * 0.35, -s * 0.42, -s * 0.05); ctx.closePath(); ctx.fill(); ctx.fillRect(-s * 0.1, s * 0.1, s * 0.2, s * 0.4); R.rrect(ctx, -s * 0.4, s * 0.48, s * 0.8, s * 0.25, s * 0.06); ctx.fill(); }
    else if (name === 'back') { ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.6); ctx.lineTo(-s * 0.3, 0); ctx.lineTo(s * 0.3, s * 0.6); ctx.stroke(); }
    else if (name === 'chat') { R.rrect(ctx, -s * 0.8, -s * 0.65, s * 1.6, s * 1.1, s * 0.35); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.4); ctx.lineTo(-s * 0.5, s * 0.85); ctx.lineTo(s * 0.05, s * 0.42); ctx.fill(); }
    else if (name === 'pause') { R.rrect(ctx, -s * 0.5, -s * 0.6, s * 0.35, s * 1.2, s * 0.1); ctx.fill(); R.rrect(ctx, s * 0.15, -s * 0.6, s * 0.35, s * 1.2, s * 0.1); ctx.fill(); }
    else if (name === 'sound') { ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.25); ctx.lineTo(-s * 0.35, -s * 0.25); ctx.lineTo(s * 0.05, -s * 0.65); ctx.lineTo(s * 0.05, s * 0.65); ctx.lineTo(-s * 0.35, s * 0.25); ctx.lineTo(-s * 0.7, s * 0.25); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(s * 0.15, 0, s * 0.45, -0.8, 0.8); ctx.stroke(); }
    else if (name === 'mute') { ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.25); ctx.lineTo(-s * 0.35, -s * 0.25); ctx.lineTo(s * 0.05, -s * 0.65); ctx.lineTo(s * 0.05, s * 0.65); ctx.lineTo(-s * 0.35, s * 0.25); ctx.lineTo(-s * 0.7, s * 0.25); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.3); ctx.lineTo(s * 0.8, s * 0.3); ctx.moveTo(s * 0.8, -s * 0.3); ctx.lineTo(s * 0.3, s * 0.3); ctx.stroke(); }
    else if (name === 'friend') { ctx.beginPath(); ctx.arc(-s * 0.3, -s * 0.3, s * 0.3, 0, Math.PI * 2); ctx.arc(s * 0.35, -s * 0.25, s * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(-s * 0.3, s * 0.5, s * 0.55, s * 0.35, 0, Math.PI, 0); ctx.ellipse(s * 0.4, s * 0.5, s * 0.45, s * 0.32, 0, Math.PI, 0); ctx.fill(); }
    else if (name === 'bot') { R.rrect(ctx, -s * 0.65, -s * 0.45, s * 1.3, s * 1.05, s * 0.3); ctx.fill(); ctx.fillRect(-s * 0.05, -s * 0.85, s * 0.1, s * 0.4); ctx.beginPath(); ctx.arc(0, -s * 0.85, s * 0.12, 0, Math.PI * 2); ctx.fill(); R.circle(ctx, -s * 0.25, 0, s * 0.13, 'rgba(20,16,48,0.85)'); R.circle(ctx, s * 0.25, 0, s * 0.13, 'rgba(20,16,48,0.85)'); }
    else if (name === 'sword') { ctx.save(); ctx.rotate(-Math.PI / 4); R.rrect(ctx, -s * 0.11, -s * 0.9, s * 0.22, s * 1.25, s * 0.1); ctx.fill(); ctx.fillRect(-s * 0.4, s * 0.3, s * 0.8, s * 0.14); ctx.fillRect(-s * 0.08, s * 0.4, s * 0.16, s * 0.4); ctx.restore(); }
    else if (name === 'edit') { ctx.save(); ctx.rotate(Math.PI / 4); R.rrect(ctx, -s * 0.15, -s * 0.8, s * 0.3, s * 1.2, s * 0.06); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * 0.15, s * 0.5); ctx.lineTo(0, s * 0.8); ctx.lineTo(s * 0.15, s * 0.5); ctx.fill(); ctx.restore(); }
    else if (name === 'globe') { ctx.beginPath(); ctx.arc(0, 0, s * 0.75, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.32, s * 0.75, 0, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.75, 0); ctx.lineTo(s * 0.75, 0); ctx.stroke(); }
    ctx.restore();
  }

  // ---------- 반짝이, 꽃가루 ----------
  const parts = [];
  function burst(x, y, n, cols, o) {
    o = o || {};
    const lim = quality === 'low' ? 0.3 : quality === 'mid' ? 0.6 : 1;
    n = Math.ceil(n * lim);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (o.speed || 120) * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), g: o.g === undefined ? 260 : o.g, life: (o.life || 0.8) * (0.6 + Math.random() * 0.6), max: 0, col: cols[i % cols.length], kind: o.kind || 'star', r: (o.size || 4) * (0.6 + Math.random() * 0.8), rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10 });
    }
    for (const p of parts) if (!p.max) p.max = p.life;
  }
  // 승리 연출: style 로 모양이 바뀌어요 (paper 기본, star, heart, snow, firework, gold)
  function confetti(W, n, style, H) {
    const cols = ['#ffd56b', '#ff8fb8', '#78e0b2', '#8fd0ff', '#b9a6ff', '#ffffff'];
    const lim = quality === 'low' ? 0.3 : quality === 'mid' ? 0.6 : 1;
    const rnd = Math.random;
    if (style === 'firework') {
      const H2 = H || W * 1.8;
      for (let b = 0; b < 6; b++) {
        const cx = W * (0.15 + rnd() * 0.7), cy = H2 * (0.12 + rnd() * 0.3), col = cols[b % 5], m = Math.round(22 * lim);
        for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2, sp = 90 + rnd() * 60; parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 60, life: 1.6 + rnd() * 0.6, max: 2.2, col, kind: 'dot', r: 4, rot: 0, vr: 0, wait: b * 0.35 }); }
      }
      return;
    }
    for (let i = 0; i < n * lim; i++) {
      const p = { x: rnd() * W, y: -20 - rnd() * 200, vx: (rnd() - 0.5) * 60, vy: 60 + rnd() * 90, g: 30, life: 4 + rnd() * 2, max: 6, col: cols[i % cols.length], kind: 'paper', r: 4 + rnd() * 3, rot: rnd() * 6, vr: (rnd() - 0.5) * 8 };
      if (style === 'star') { p.kind = 'star'; p.col = i % 3 ? '#ffd56b' : '#ffffff'; p.r = 5 + rnd() * 4; }
      else if (style === 'heart') { p.kind = 'heart'; p.col = ['#ff5d8f', '#ff8fb8', '#ffc2d6'][i % 3]; p.r = 5 + rnd() * 4; }
      else if (style === 'snow') { p.kind = 'dot'; p.col = '#ffffff'; p.vy = 30 + rnd() * 40; p.g = 4; p.r = 3 + rnd() * 4; p.life = 5 + rnd() * 2; p.max = 7; p.snow = 1; }
      else if (style === 'gold') { p.kind = 'coin'; p.r = 6 + rnd() * 3; }
      parts.push(p);
    }
  }
  function stepParts(dt) {
    for (const p of parts) { if (p.wait > 0) { p.wait -= dt; continue; } p.life -= dt; if (p.snow) p.vx = Math.sin(p.life * 2 + p.r) * 20; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.kind === 'paper') p.vx += Math.sin(p.life * 4 + p.r) * 30 * dt; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  }
  function drawParts(ctx) {
    for (const p of parts) {
      if (p.wait > 0) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 2));
      if (p.kind === 'heart') root.Art.heart(ctx, p.x, p.y, p.r, p.col);
      else if (p.kind === 'coin') { ctx.save(); ctx.translate(p.x, p.y); ctx.scale(Math.abs(Math.sin(p.rot)) * 0.8 + 0.2, 1); coin(ctx, 0, 0, p.r); ctx.restore(); }
      else if (p.kind === 'paper') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.sin(p.rot * 1.3)) + 0.2); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
      else if (p.kind === 'dot') R.circle(ctx, p.x, p.y, p.r * 0.6, p.col);
      else R.star(ctx, p.x, p.y, p.r, p.col, p.rot);
    }
    ctx.globalAlpha = 1;
  }
  function clearParts() { parts.length = 0; }

  // ---------- 그림 이모티콘 12개 ----------
  // 둥근 스티커 위에 진영 친구 얼굴과 기호를 그려요. 말은 이모티콘 이름으로 아래에 붙어요
  const STK = ['#ffe08a', '#ffb3c8', '#ffd56b', '#bfe6ff', '#ffc9e0', '#ffcf9e', '#fff1a8', '#d9f7c8', '#ffb38a', '#e6dcff', '#cfe6ff', '#e0d8f0'];
  // 12~23 은 펭귄 팩, 24~35 는 토끼 팩: 같은 표정을 그 진영 얼굴로 그려요
  const PACK_BG = ['', '#bfe0ff', '#ffd6ec'];
  function sticker(ctx, i, x, y, r, t, fac) {
    const A = root.Art;
    i = Math.max(0, Math.min(35, i | 0)); t = t || 0;
    const pack = Math.floor(i / 12); i %= 12;
    fac = pack ? (pack === 1 ? 'pen' : 'bun') : fac || 'ham';
    ctx.save(); ctx.translate(x, y);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, pack ? PACK_BG[pack] : STK[i]);
    if (pack && [1, 2, 5, 7, 8, 9].includes(i)) {
      // 기호만 있던 이모티콘은 팩에선 얼굴이 함께 나와요
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.strokeStyle = '#ffffff'; ctx.stroke();
      ctx.save(); ctx.translate(-r * 0.2, r * 0.22); R.critter(ctx, fac, r * 0.42, false); ctx.restore();
      ctx.restore();
      ctx.save(); ctx.translate(x + r * 0.42, y - r * 0.38); ctx.scale(0.5, 0.5);
      sticker(ctx, i, 0, 0, r, t, 'ham', true);
      ctx.restore();
      return;
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    const face = (dx, dy, s) => { ctx.save(); ctx.translate(dx * r, dy * r); R.critter(ctx, fac, r * s, i === 11 || (i === 10 && false)); ctx.restore(); };
    const bob = Math.sin(t * 6) * r * 0.05;
    const tx = (s, dx, dy, size, col) => { ctx.font = `900 ${Math.round(r * size)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = r * 0.12; ctx.strokeStyle = '#ffffff'; ctx.strokeText(s, dx * r, dy * r); ctx.fillStyle = col; ctx.fillText(s, dx * r, dy * r); };
    const drop = (dx, dy, s, col) => { ctx.beginPath(); ctx.moveTo(dx * r, (dy - s) * r); ctx.quadraticCurveTo((dx + s * 0.8) * r, (dy + s * 0.2) * r, dx * r, (dy + s * 0.6) * r); ctx.quadraticCurveTo((dx - s * 0.8) * r, (dy + s * 0.2) * r, dx * r, (dy - s) * r); ctx.fillStyle = col; ctx.fill(); };
    switch (i) {
      case 0: face(0, 0.12, 0.5); ctx.save(); ctx.translate(r * 0.55, -r * 0.2 + bob); ctx.rotate(Math.sin(t * 8) * 0.4); R.circle(ctx, 0, 0, r * 0.16, '#ffd6a3'); ctx.restore(); for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(r * 0.55, -r * 0.2, r * (0.28 + k * 0.12), -1.2, -0.3); ctx.strokeStyle = '#e39a2d'; ctx.lineWidth = r * 0.06; ctx.stroke(); } break;
      case 1: A.heart(ctx, 0, bob * 0.5, r * 0.62 * (1 + Math.sin(t * 7) * 0.05), '#ff5d8f'); break;
      case 2: A.star(ctx, 0, bob, r * 0.62, '#ffb21e', t * 0.5); for (let k = 0; k < 3; k++) A.star(ctx, Math.cos(k * 2.1 + t) * r * 0.75, Math.sin(k * 2.1 + t) * r * 0.75, r * 0.12, '#ffffff', 0); break;
      case 3: face(-0.08, 0.14, 0.5); drop(0.5, -0.35, 0.22, '#6fc3ff'); tx('!', -0.55, -0.45, 0.7, '#ff4d6d'); break;
      case 4: face(0, 0.16, 0.48); A.heart(ctx, -r * 0.55, -r * 0.45 + bob, r * 0.2, '#ff7aa6'); A.heart(ctx, r * 0.55, -r * 0.5 - bob, r * 0.16, '#ff7aa6'); break;
      case 5: icon(ctx, 'sword', -r * 0.12, bob, r * 0.5, '#7a4a0c'); ctx.save(); ctx.scale(-1, 1); icon(ctx, 'sword', -r * 0.12, -bob, r * 0.5, '#2f5fae'); ctx.restore(); tx('1+', 0, 0.62, 0.36, '#ff7a2f'); break;
      case 6: face(0, 0.2, 0.46); tx('ㅋㅋ', 0, -0.55 + bob / r, 0.42, '#ff7a2f'); break;
      case 7: for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + t * 0.6; R.circle(ctx, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.24, '#ff9cc6'); } R.circle(ctx, 0, 0, r * 0.2, '#ffd23f'); break;
      case 8: { const fl = 1 + Math.sin(t * 12) * 0.06; ctx.save(); ctx.scale(fl, 2 - fl); ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.bezierCurveTo(r * 0.55, -r * 0.2, r * 0.55, r * 0.55, 0, r * 0.6); ctx.bezierCurveTo(-r * 0.55, r * 0.55, -r * 0.55, -r * 0.1, -r * 0.15, -r * 0.35); ctx.closePath(); ctx.fillStyle = '#ff6a2a'; ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -r * 0.15); ctx.bezierCurveTo(r * 0.3, r * 0.1, r * 0.28, r * 0.5, 0, r * 0.55); ctx.bezierCurveTo(-r * 0.28, r * 0.5, -r * 0.3, r * 0.15, 0, -r * 0.15); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.restore(); break; }
      case 9: icon(ctx, 'trophy', 0, -r * 0.18 + bob, r * 0.42, '#e39a2d'); tx('GG', 0, 0.52, 0.36, '#7a4a0c'); break;
      case 10: face(0, 0.14, 0.5); drop(-0.32, 0.12 + Math.abs(Math.sin(t * 3)) * 0.15, 0.14, '#5fb7ff'); drop(0.3, 0.12 + Math.abs(Math.sin(t * 3 + 1)) * 0.15, 0.14, '#5fb7ff'); break;
      case 11: face(-0.1, 0.18, 0.46); tx('z', 0.45, -0.25 - Math.abs(Math.sin(t * 2)) * 0.1, 0.3, '#7b5cff'); tx('Z', 0.62, -0.58 - Math.abs(Math.sin(t * 2 + 1)) * 0.1, 0.4, '#7b5cff'); break;
    }
    ctx.restore();
  }
  // ---------- 클랜 문양 12개 (색 6가지 × 기호) ----------
  const MARK_COL = [['#ffd56b', '#e39a2d'], ['#ff9cc6', '#d6336c'], ['#8fd0ff', '#3d7bff'], ['#9be7c4', '#2f8f7c'], ['#c9b6ff', '#7b5cff'], ['#ffb38a', '#e8704e']];
  const MARK_SYM = ['star', 'heart', 'sword', 'trophy', 'friend', 'globe'];
  function clanMark(ctx, m, x, y, r) {
    m = Math.max(0, Math.min(11, m | 0));
    const [c0, c1] = MARK_COL[m % 6], sym = MARK_SYM[(m + Math.floor(m / 6)) % 6];
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.9, -r * 0.9, r * 0.9, -r * 0.35); ctx.quadraticCurveTo(r * 0.85, r * 0.55, 0, r); ctx.quadraticCurveTo(-r * 0.85, r * 0.55, -r * 0.9, -r * 0.35); ctx.quadraticCurveTo(-r * 0.9, -r * 0.9, 0, -r); ctx.closePath();
    const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, c0); g.addColorStop(1, c1);
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(1.2, r * 0.1); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    if (sym === 'star') root.Art.star(ctx, 0, -r * 0.05, r * 0.48, '#ffffff', 0);
    else if (sym === 'heart') root.Art.heart(ctx, 0, -r * 0.02, r * 0.45, '#ffffff');
    else icon(ctx, sym, 0, -r * 0.05, r * 0.42, '#ffffff');
    ctx.restore();
  }

  root.UI = { setTextScale, sz, FONT, TH, sticker, clanMark, STYLES, ease, txt, measure, wrap, lines, sky, glass, btnFace, avatar, frameRing, lockIcon, tierBadge, bar, coin, gem, icon, burst, confetti, stepParts, drawParts, clearParts, setQuality, get quality() { return quality; }, AV_BG };
})(typeof self !== 'undefined' ? self : this);

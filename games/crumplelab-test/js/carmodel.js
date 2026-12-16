/* 찌그럭 랩 — car specs, procedural car meshes and soft-body style deformation */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3;

  // ---- original car line-up (names and shapes are our own) ----
  const CARS = [
    { id: 'kong', name: '콩콩', type: '경차 해치백', price: 0, mass: 920, power: 62, topSpeed: 44, grip: 1.0, stiff: 0.85, drive: 'fwd',
      L: 3.65, W: 1.64, yb: 0.36, yBelt: 0.92, yHood: 0.86, yRoof: 1.52, yTrunk: 1.0, zWs: 0.85, zRoofF: 0.3, zRoofR: -1.25, zRw: -1.62,
      nose: 0.14, tail: 0.1, wb: 1.18, track: 0.68, wr: 0.31, value: 14000000, hatch: true },
    { id: 'sona', name: '소나기', type: '중형 세단', price: 0, mass: 1460, power: 125, topSpeed: 58, grip: 1.0, stiff: 1.0, drive: 'fwd',
      L: 4.8, W: 1.84, yb: 0.36, yBelt: 0.95, yHood: 0.9, yRoof: 1.45, yTrunk: 0.98, zWs: 1.0, zRoofF: 0.35, zRoofR: -0.95, zRw: -1.55,
      nose: 0.16, tail: 0.1, wb: 1.42, track: 0.79, wr: 0.33, value: 32000000, trunk: true, bpillar: true },
    { id: 'bawi', name: '바위', type: '대형 SUV', price: 1500, mass: 2050, power: 165, topSpeed: 55, grip: 0.98, stiff: 1.25, drive: 'awd',
      L: 4.85, W: 1.96, yb: 0.48, yBelt: 1.12, yHood: 1.08, yRoof: 1.82, yTrunk: 1.7, zWs: 1.12, zRoofF: 0.55, zRoofR: -1.95, zRw: -2.25,
      nose: 0.14, tail: 0.16, wb: 1.45, track: 0.84, wr: 0.39, value: 52000000, bpillar: true, rack: true },
    { id: 'jim', name: '짐꾼', type: '픽업 트럭', price: 2500, mass: 2250, power: 180, topSpeed: 52, grip: 0.95, stiff: 1.35, drive: 'rwd',
      L: 5.3, W: 1.95, yb: 0.52, yBelt: 1.14, yHood: 1.12, yRoof: 1.86, yTrunk: 1.16, zWs: 1.25, zRoofF: 0.75, zRoofR: -0.45, zRw: -0.55,
      nose: 0.1, tail: 0.04, wb: 1.7, track: 0.84, wr: 0.4, value: 45000000, pickup: true },
    { id: 'bun', name: '번개', type: '스포츠 쿠페', price: 4000, mass: 1340, power: 340, topSpeed: 82, grip: 1.15, stiff: 0.95, drive: 'rwd',
      L: 4.45, W: 1.92, yb: 0.26, yBelt: 0.8, yHood: 0.74, yRoof: 1.2, yTrunk: 0.86, zWs: 0.62, zRoofF: -0.05, zRoofR: -0.75, zRw: -1.5,
      nose: 0.16, tail: 0.06, wb: 1.36, track: 0.8, wr: 0.33, value: 98000000, trunk: true, spoiler: true },
    { id: 'tong', name: '통통', type: '승합 밴', price: 3000, mass: 2350, power: 120, topSpeed: 46, grip: 0.92, stiff: 1.1, drive: 'rwd',
      L: 5.0, W: 1.98, yb: 0.42, yBelt: 1.15, yHood: 1.05, yRoof: 2.15, yTrunk: 2.08, zWs: 1.75, zRoofF: 1.25, zRoofR: -2.4, zRw: -2.48,
      nose: 0.18, tail: 0.06, wb: 1.6, track: 0.84, wr: 0.36, value: 38000000, bpillar: true, van: true },
    { id: 'miri', name: '미리', type: '박스형 경차', price: 300, mass: 880, power: 52, topSpeed: 40, grip: 0.97, stiff: 0.8, drive: 'fwd',
      L: 3.4, W: 1.6, yb: 0.34, yBelt: 0.95, yHood: 0.85, yRoof: 1.72, yTrunk: 1.6, zWs: 1.0, zRoofF: 0.62, zRoofR: -1.3, zRw: -1.38,
      nose: 0.12, tail: 0.08, wb: 1.15, track: 0.67, wr: 0.3, value: 12000000, van: true, paint: 'mint' },
    { id: 'taxi', name: '달려', type: '택시', price: 600, mass: 1480, power: 120, topSpeed: 56, grip: 1.0, stiff: 1.0, drive: 'fwd',
      L: 4.8, W: 1.84, yb: 0.36, yBelt: 0.95, yHood: 0.9, yRoof: 1.45, yTrunk: 0.98, zWs: 1.0, zRoofF: 0.35, zRoofR: -0.95, zRw: -1.55,
      nose: 0.16, tail: 0.1, wb: 1.42, track: 0.79, wr: 0.33, value: 30000000, trunk: true, bpillar: true, sign: true, paint: 'taxi' },
    { id: 'wagon', name: '길쭉이', type: '왜건', price: 800, mass: 1550, power: 130, topSpeed: 56, grip: 1.0, stiff: 1.0, drive: 'fwd',
      L: 4.9, W: 1.84, yb: 0.36, yBelt: 0.95, yHood: 0.9, yRoof: 1.48, yTrunk: 1.42, zWs: 1.0, zRoofF: 0.35, zRoofR: -1.95, zRw: -2.15,
      nose: 0.16, tail: 0.1, wb: 1.45, track: 0.79, wr: 0.33, value: 34000000, hatch: true, bpillar: true, rack: true, paint: 'brown' },
    { id: 'mini', name: '꼬마', type: '소형 SUV', price: 1000, mass: 1400, power: 110, topSpeed: 52, grip: 1.0, stiff: 1.1, drive: 'fwd',
      L: 4.25, W: 1.8, yb: 0.44, yBelt: 1.05, yHood: 1.0, yRoof: 1.65, yTrunk: 1.55, zWs: 1.0, zRoofF: 0.45, zRoofR: -1.55, zRw: -1.8,
      nose: 0.14, tail: 0.14, wb: 1.3, track: 0.78, wr: 0.36, value: 28000000, hatch: true, bpillar: true, paint: 'teal' },
    { id: 'retro', name: '동글이', type: '클래식 쿠페', price: 1200, mass: 950, power: 45, topSpeed: 36, grip: 0.9, stiff: 0.75, drive: 'rwd',
      L: 4.1, W: 1.62, yb: 0.38, yBelt: 0.9, yHood: 0.9, yRoof: 1.5, yTrunk: 1.0, zWs: 0.65, zRoofF: 0.05, zRoofR: -0.95, zRw: -1.4,
      nose: 0.3, tail: 0.3, wb: 1.2, track: 0.66, wr: 0.33, value: 20000000, trunk: true, paint: 'pink' },
    { id: 'mpv', name: '오순도순', type: '미니밴', price: 1800, mass: 2000, power: 150, topSpeed: 52, grip: 1.0, stiff: 1.05, drive: 'fwd',
      L: 5.1, W: 1.98, yb: 0.4, yBelt: 1.05, yHood: 0.98, yRoof: 1.8, yTrunk: 1.72, zWs: 1.35, zRoofF: 0.75, zRoofR: -2.15, zRw: -2.25,
      nose: 0.16, tail: 0.08, wb: 1.52, track: 0.84, wr: 0.35, value: 42000000, van: true, bpillar: true, paint: 'silver' },
    { id: 'police', name: '번쩍', type: '순찰차', price: 2000, mass: 1600, power: 190, topSpeed: 66, grip: 1.05, stiff: 1.1, drive: 'rwd',
      L: 4.9, W: 1.88, yb: 0.36, yBelt: 0.95, yHood: 0.9, yRoof: 1.46, yTrunk: 0.98, zWs: 1.0, zRoofF: 0.35, zRoofR: -0.95, zRw: -1.6,
      nose: 0.16, tail: 0.1, wb: 1.45, track: 0.8, wr: 0.34, value: 40000000, trunk: true, bpillar: true, lightbar: true, paint: 'navy' },
    { id: 'rally', name: '흙먼지', type: '랠리카', price: 3200, mass: 1230, power: 220, topSpeed: 60, grip: 1.2, stiff: 0.95, drive: 'awd',
      L: 4.1, W: 1.8, yb: 0.38, yBelt: 0.9, yHood: 0.86, yRoof: 1.45, yTrunk: 1.0, zWs: 0.95, zRoofF: 0.35, zRoofR: -1.1, zRw: -1.65,
      nose: 0.14, tail: 0.1, wb: 1.28, track: 0.78, wr: 0.33, value: 45000000, hatch: true, spoiler: true, paint: 'blue' },
    { id: 'ev', name: '반짝', type: '전기 세단', price: 3500, mass: 1900, power: 260, topSpeed: 64, grip: 1.05, stiff: 1.05, drive: 'awd',
      L: 4.75, W: 1.88, yb: 0.34, yBelt: 0.93, yHood: 0.82, yRoof: 1.44, yTrunk: 0.98, zWs: 1.1, zRoofF: 0.2, zRoofR: -1.15, zRw: -1.65,
      nose: 0.14, tail: 0.1, wb: 1.45, track: 0.8, wr: 0.34, value: 60000000, trunk: true, paint: 'white' },
    { id: 'amb', name: '삐뽀', type: '구급차', price: 3500, mass: 3200, power: 150, topSpeed: 44, grip: 0.95, stiff: 1.15, drive: 'rwd',
      L: 5.6, W: 2.05, yb: 0.46, yBelt: 1.15, yHood: 1.08, yRoof: 2.5, yTrunk: 2.45, zWs: 1.9, zRoofF: 1.45, zRoofR: -2.4, zRw: -2.48,
      nose: 0.16, tail: 0.05, wb: 1.75, track: 0.88, wr: 0.38, value: 80000000, van: true, bpillar: true, lightbar: true, paint: 'white' },
    { id: 'muscle', name: '우르릉', type: '머슬카', price: 4500, mass: 1700, power: 330, topSpeed: 72, grip: 1.0, stiff: 1.05, drive: 'rwd',
      L: 4.95, W: 1.95, yb: 0.3, yBelt: 0.85, yHood: 0.82, yRoof: 1.32, yTrunk: 0.92, zWs: 0.7, zRoofF: 0.05, zRoofR: -1.0, zRw: -1.7,
      nose: 0.1, tail: 0.08, wb: 1.45, track: 0.82, wr: 0.34, value: 70000000, trunk: true, spoiler: true, paint: 'orange' },
    { id: 'box', name: '상자', type: '탑차 트럭', price: 5000, mass: 6500, power: 200, topSpeed: 34, grip: 0.85, stiff: 1.6, drive: 'rwd',
      L: 7.2, W: 2.3, yb: 0.6, yBelt: 1.35, yHood: 1.3, yRoof: 3.1, yTrunk: 3.05, zWs: 2.95, zRoofF: 2.5, zRoofR: -3.2, zRw: -3.28,
      nose: 0.14, tail: 0.04, wb: 2.3, track: 0.98, wr: 0.48, value: 70000000, van: true, bpillar: true, wideTire: true, paint: 'white' },
    { id: 'limo', name: '길다란', type: '리무진', price: 5500, mass: 2700, power: 220, topSpeed: 58, grip: 1.0, stiff: 1.1, drive: 'rwd',
      L: 6.6, W: 1.95, yb: 0.34, yBelt: 0.95, yHood: 0.9, yRoof: 1.46, yTrunk: 0.98, zWs: 1.9, zRoofF: 1.25, zRoofR: -1.9, zRw: -2.45,
      nose: 0.16, tail: 0.1, wb: 2.3, track: 0.82, wr: 0.34, value: 150000000, trunk: true, bpillar: true, paint: 'black' },
    { id: 'dump', name: '흙돌이', type: '덤프트럭', price: 6500, mass: 9000, power: 280, topSpeed: 30, grip: 0.9, stiff: 1.8, drive: 'rwd',
      L: 7.4, W: 2.4, yb: 0.75, yBelt: 1.55, yHood: 1.55, yRoof: 2.9, yTrunk: 2.2, zWs: 2.85, zRoofF: 2.4, zRoofR: 1.4, zRw: 1.3,
      nose: 0.1, tail: 0.04, wb: 2.4, track: 1.0, wr: 0.55, value: 110000000, pickup: true, wideTire: true, paint: 'yellow' },
    { id: 'bus', name: '부릉', type: '시내버스', price: 8000, mass: 11500, power: 220, topSpeed: 27, grip: 0.85, stiff: 1.7, drive: 'rwd',
      L: 11, W: 2.5, yb: 0.45, yBelt: 1.25, yHood: 1.2, yRoof: 3.05, yTrunk: 3.0, zWs: 5.05, zRoofF: 4.75, zRoofR: -5.1, zRw: -5.18,
      nose: 0.1, tail: 0.06, wb: 3.4, track: 1.05, wr: 0.5, value: 250000000, van: true, wideTire: true, paint: 'green' },
    { id: 'fire', name: '불끄미', type: '소방차', price: 9000, mass: 14000, power: 300, topSpeed: 30, grip: 0.85, stiff: 1.8, drive: 'rwd',
      L: 8.6, W: 2.45, yb: 0.6, yBelt: 1.45, yHood: 1.4, yRoof: 3.0, yTrunk: 2.95, zWs: 3.9, zRoofF: 3.5, zRoofR: -3.9, zRw: -3.98,
      nose: 0.12, tail: 0.05, wb: 2.8, track: 1.02, wr: 0.5, value: 400000000, van: true, bpillar: true, rack: true, lightbar: true, wideTire: true, paint: 'red' },
    { id: 'super', name: '칼바람', type: '슈퍼카', price: 9000, mass: 1450, power: 520, topSpeed: 95, grip: 1.25, stiff: 0.9, drive: 'awd',
      L: 4.55, W: 2.0, yb: 0.22, yBelt: 0.8, yHood: 0.74, yRoof: 1.12, yTrunk: 0.9, zWs: 0.45, zRoofF: -0.25, zRoofR: -1.0, zRw: -1.75,
      nose: 0.12, tail: 0.05, wb: 1.36, track: 0.84, wr: 0.34, value: 300000000, trunk: true, spoiler: true, paint: 'purple' },
    { id: 'monster', name: '거인', type: '몬스터 트럭', price: 10000, mass: 4200, power: 450, topSpeed: 45, grip: 1.1, stiff: 1.6, drive: 'awd',
      L: 5.6, W: 2.6, yb: 1.35, yBelt: 1.95, yHood: 1.92, yRoof: 2.6, yTrunk: 1.95, zWs: 1.3, zRoofF: 0.8, zRoofR: -0.4, zRw: -0.5,
      nose: 0.1, tail: 0.04, wb: 1.75, track: 1.2, wr: 0.82, value: 150000000, pickup: true, wideTire: true, susp: 0.55, paint: 'green' }
  ];
  CARS.sort((a, b) => a.price - b.price);
  const DEF_PAINT = { kong: 'yellow', sona: 'red', bawi: 'black', jim: 'silver', bun: 'red', tong: 'white' };
  for (const c of CARS) if (!c.paint) c.paint = DEF_PAINT[c.id] || 'red';
  for (const c of CARS) {
    c.comY = c.yb + 0.24 + (c.yRoof - 1.45) * 0.18;
    c.suspRest = c.susp || 0.3;
    c.big = c.mass > 5000;
    c.wheelRadius = c.wr;
    c.maxSteer = 0.62;
    c.drag = (c.id === 'bun' || c.id === 'super') ? 0.33 : c.van ? 0.55 * Math.max(1, c.W * c.yRoof / 4.3) : 0.43;
    c.downforce = c.id === 'bun' ? 0.9 : c.id === 'super' ? 1.4 : 0.15;
    c.rollLift = c.yRoof > 2.4 ? 0.36 : c.yRoof > 1.7 ? 0.28 : 0.2;
    c.tireW = c.wideTire ? Math.min(0.5, 0.24 + c.wr * 0.35) : 0.24;
    const ay = c.wr + c.suspRest - 0.075 - c.comY;
    c.wheels = [
      { x: c.track, y: ay, z: c.wb }, { x: -c.track, y: ay, z: c.wb },
      { x: c.track, y: ay, z: -c.wb }, { x: -c.track, y: ay, z: -c.wb }
    ];
  }

  const PAINTS = [
    { id: 'red', name: '불꽃 빨강', c: 0xd62a2a }, { id: 'blue', name: '바다 파랑', c: 0x1f5fd1 },
    { id: 'yellow', name: '병아리 노랑', c: 0xf2c218 }, { id: 'white', name: '눈 하양', c: 0xe9ecef },
    { id: 'black', name: '먹 검정', c: 0x202327 }, { id: 'green', name: '숲 초록', c: 0x2f8f4e },
    { id: 'orange', name: '귤 주황', c: 0xf07a1a }, { id: 'silver', name: '은빛', c: 0xa7adb5 },
    { id: 'taxi', name: '택시 노랑', c: 0xf5b400 }, { id: 'navy', name: '밤하늘 남색', c: 0x1b2a4a },
    { id: 'pink', name: '벚꽃 분홍', c: 0xe87aa6 }, { id: 'purple', name: '포도 보라', c: 0x6d3fc4 },
    { id: 'teal', name: '청록', c: 0x16958e }, { id: 'brown', name: '밤색', c: 0x6b4630 },
    { id: 'mint', name: '민트', c: 0x8fd8c0 }, { id: 'lime', name: '라임', c: 0x9ad11e }
  ];

  // ---- seeded random ----
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  function profile(s) {
    const L2 = s.L / 2;
    const pts = [
      [L2, s.yHood - s.nose], [L2 - 0.32, s.yHood], [s.zWs, s.yHood + 0.03], [s.zRoofF, s.yRoof], [s.zRoofR, s.yRoof]
    ];
    if (s.pickup) pts.push([s.zRoofR - 0.04, s.yBelt + 0.05], [s.zRw, s.yTrunk], [-L2 + 0.05, s.yTrunk], [-L2, s.yTrunk - s.tail]);
    else pts.push([s.zRw, s.yTrunk + 0.03], [-L2 + 0.28, s.yTrunk], [-L2, s.yTrunk - s.tail]);
    pts.reverse(); // ascending z
    return function top(z) {
      if (z <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        if (z <= pts[i][0]) {
          const t = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1);
          const st = t * t * (3 - 2 * t);
          return lerp(pts[i - 1][1], pts[i][1], lerp(t, st, 0.35));
        }
      }
      return pts[pts.length - 1][1];
    };
  }

  // ---- per-car look (all original) ----
  const has = (id, list) => list.indexOf(id) >= 0;
  function lookFor(s) {
    const id = s.id;
    const boxy = has(id, ['jim', 'monster', 'tong', 'miri', 'bawi', 'box', 'dump', 'bus', 'fire', 'amb', 'mpv']);
    return {
      rim: id === 'monster' ? 'deep' : has(id, ['bus', 'box', 'dump', 'fire', 'amb', 'tong', 'jim']) ? 'steel' : has(id, ['taxi', 'police', 'mpv', 'miri', 'kong', 'wagon']) ? 'cover'
        : has(id, ['bun', 'super', 'muscle', 'rally', 'ev']) ? 'sport' : id === 'retro' ? 'chrome' : 'spoke5',
      rimDark: has(id, ['super', 'rally', 'monster', 'muscle']),
      light: has(id, ['retro', 'kong']) ? 'round' : has(id, ['ev', 'super', 'bun']) ? 'slim' : boxy ? 'square' : 'wrap',
      grille: id === 'ev' ? 'closed' : has(id, ['super', 'bun', 'muscle']) ? 'intake' : has(id, ['jim', 'monster', 'bawi', 'dump', 'fire', 'box']) ? 'slats'
        : id === 'retro' ? 'chrome' : id === 'bus' ? 'bus' : 'mesh',
      bumper: has(id, ['jim', 'monster', 'dump', 'box', 'fire', 'rally', 'bawi', 'mini', 'tong', 'bus', 'amb']) ? 'black' : id === 'retro' ? 'chrome' : 'body',
      clad: has(id, ['bawi', 'mini', 'rally', 'jim', 'monster', 'wagon']),
      stripe: id === 'amb' ? 0xd62a2a : id === 'fire' ? 0xf4f4f4 : id === 'bus' ? 0xf2c218 : id === 'taxi' ? 0x222222 : null,
      racing: has(id, ['muscle', 'rally']) ? (id === 'rally' ? 0xf4f4f4 : 0x15161a) : null,
      doorCol: id === 'police' ? 0xf2f2f2 : null,
      seat: id === 'limo' ? 0xb89a72 : has(id, ['super', 'bun']) ? 0x8a2222 : id === 'retro' ? 0x7a4a2a : id === 'bus' ? 0x2a5aa8 : 0x3a3d42,
      blackRoof: has(id, ['mini', 'kong', 'ev']),
      ladder: id === 'fire'
    };
  }

  // colors
  const C = (h) => new THREE.Color(h);
  const C_UNDER = C(0x1b1d20), C_TRIM = C(0x101113), C_DARK = C(0x26282c), C_CHROME = C(0xdfe4ea), C_RUBBER = C(0x161718), C_GUN = C(0x4a4e55),
    C_WELL = C(0x0c0d0e), C_LENS = C(0xffffff), C_REFL = C(0x8a9098), C_INT = C(0x2b2d31), C_DASH = C(0x1c1d20), C_MIRROR = C(0x9fb4c2), C_BEDLINER = C(0x2c2d30);
  const shade = (c, k) => new THREE.Color(c).multiplyScalar(k);

  // material slots for detail meshes (game.mats.list)
  const M_PAINT = 0, M_MATTE = 1, M_CHROME = 2, M_PLATE = 3, M_HEAD = 4, M_TAIL = 5, M_GLASS = 6, M_AMBER = 7, M_RED = 8, M_BLUE = 9;

  // ---- tiny geometry builder: merges primitives with vertex colours and material groups ----
  const _m4 = new THREE.Matrix4(), _e = new THREE.Euler(), _qq = new THREE.Quaternion(), _sv = new V3(), _pv = new V3(), _gv = new V3();
  class GB {
    constructor() { this.p = []; this.c = []; this.t = []; }
    add(g, mi, col, o) {
      o = o || {};
      const pos = o.pos || [0, 0, 0], rot = o.rot || [0, 0, 0], sc = o.scale || [1, 1, 1];
      _m4.compose(_pv.set(pos[0], pos[1], pos[2]), _qq.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _sv.set(sc[0], sc[1], sc[2]));
      const flip = _m4.determinant() < 0;
      const pa = g.attributes.position, base = this.p.length / 3;
      const cc = col && col.isColor ? col : C(col == null ? 0xffffff : col);
      for (let i = 0; i < pa.count; i++) {
        _gv.fromBufferAttribute(pa, i);
        if (o.pre) o.pre(_gv);
        _gv.applyMatrix4(_m4);
        if (o.fn) o.fn(_gv);
        this.p.push(_gv.x, _gv.y, _gv.z);
        const k = o.colFn ? o.colFn(_gv, cc) : cc;
        this.c.push(k.r, k.g, k.b);
      }
      const ix = g.index ? g.index.array : null, n = ix ? ix.length : pa.count;
      for (let i = 0; i < n; i += 3) {
        const a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2;
        if (flip) this.t.push(base + a, base + c, base + b, mi); else this.t.push(base + a, base + b, base + c, mi);
      }
      g.dispose();
      return this;
    }
    box(w, h, d, mi, col, o, seg) { return this.add(new THREE.BoxGeometry(w, h, d, seg ? seg[0] : 1, seg ? seg[1] : 1, seg ? seg[2] : 1), mi, col, o); }
    cyl(r1, r2, h, n, mi, col, o, open) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n, 1, !!open), mi, col, o); }
    get empty() { return this.t.length === 0; }
    build(shared) {
      const n = this.t.length / 4, order = [];
      for (let i = 0; i < n; i++) order.push(i);
      order.sort((a, b) => (this.t[a * 4 + 3] - this.t[b * 4 + 3]) || (a - b));
      const idx = [], geo = new THREE.BufferGeometry();
      let cur = -1, start = 0;
      for (let k = 0; k < order.length; k++) {
        const i = order[k], mi = this.t[i * 4 + 3];
        if (mi !== cur) { if (cur >= 0) geo.addGroup(start, idx.length - start, cur); cur = mi; start = idx.length; }
        idx.push(this.t[i * 4], this.t[i * 4 + 1], this.t[i * 4 + 2]);
      }
      if (cur >= 0) geo.addGroup(start, idx.length - start, cur);
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.userData = shared ? { shared: true } : { orig: new Float32Array(this.p) };
      return geo;
    }
  }

  // wheel arches
  function archRadius(s) { return s.wr + 0.07; }
  function archAt(s, z) {
    const ra = archRadius(s);
    let best = null;
    for (const w of [s.wb, -s.wb]) {
      const dz = z - w;
      if (Math.abs(dz) < ra) { const y = s.wr + Math.sqrt(ra * ra - dz * dz); if (best == null || y > best) best = y; }
    }
    return best;
  }

  // ring at z: list of [x, y, kind, flag]; flag: 'arch' (wheel-well inside), 'lip'
  function ring(s, z, top) {
    const L2 = s.L / 2;
    const endT = Math.max(0, (Math.abs(z) - (L2 - 0.4)) / 0.4);
    const hw = s.W / 2 * (1 - 0.1 * endT * endT);
    const tz = top(z);
    const ybot = s.yb + 0.06 * endT;
    const yTL = Math.min(s.yBelt, tz);
    const cabinT = clamp((tz - s.yBelt) / (s.yRoof - s.yBelt), 0, 1);
    const hwTop = hw * lerp(0.97, s.van ? 0.92 : 0.8, cabinT);
    const r = Math.min(0.12, (yTL - ybot) * 0.4);
    const bulge = 0.015 + 0.03 * cabinT;
    const yMid = lerp(ybot + r, yTL, 0.55);
    // stripe band between yMid and the belt
    const ys1 = lerp(yMid, yTL, 0.25), ys2 = lerp(yMid, yTL, 0.62);
    const side = [
      [hw * 0.5, ybot, 'under'],
      [hw * 0.7, ybot, 'underW'],
      [hw - r, ybot, 'paintL'],
      [hw - r * 0.29, ybot + r * 0.29, 'paintL'],
      [hw, ybot + r, 'paintL'],
      [hw, yMid, 'paint'],
      [hw, ys1, 'paint'], [hw, ys1, 'stripe'], [hw, ys2, 'stripe'], [hw, ys2, 'paint'],
      [hw, yTL, 'paintB'],
      [hw * 0.985, yTL, 'upperB'],
      [lerp(hw * 0.985, hwTop, 0.5), lerp(yTL, tz, 0.5), 'upper'],
      [lerp(hw * 0.985, hwTop, 0.9), lerp(yTL, tz, 0.9), 'upperF'],
      [hwTop, tz, 'upperT'],
      [hwTop, tz, 'roofE'],
      [hwTop * 0.86, tz + bulge * 0.4, 'roofP'],
      [hwTop * 0.5, tz + bulge * 0.8, 'roof']
    ];
    const arch = archAt(s, z);
    if (arch != null) {
      const ay = Math.min(arch, yTL - 0.08, yMid + 0.12);
      for (let i = 1; i <= 5; i++) {
        const v = side[i];
        if (v[1] < ay) { v[1] = ay; v[3] = i <= 3 ? 'arch' : 'lip'; }
      }
    }
    const verts = [[0, ybot, 'under']];
    for (const p of side) verts.push(p);
    verts.push([0, tz + bulge, 'roof']);
    for (let i = side.length - 1; i >= 0; i--) verts.push([-side[i][0], side[i][1], side[i][2], side[i][3]]);
    return verts;
  }

  function windowRanges(s) {
    const bp = s.bpillar ? (s.zRoofF + s.zRoofR) / 2 + 0.05 : null;
    const sideMax = s.zWs - 0.1, pillars = [];
    const cab = { amb: 1.35, box: 1.35, fire: 2.0 }[s.id];
    const sideMin = cab ? sideMax - cab : s.zRw + 0.12;
    const span = sideMax - sideMin;
    if (span > 2.6) { const n = Math.round(span / 1.15); for (let i = 1; i < n; i++) pillars.push(sideMin + span * i / n); }
    return { sideMin, sideMax, pillars, bp, wsMin: s.zRoofF + 0.03, wsMax: s.zWs - 0.02, rwMin: s.id === 'box' || s.id === 'fire' ? 99 : s.zRw + 0.05, rwMax: s.id === 'box' || s.id === 'fire' ? 99 : s.zRoofR - 0.05 };
  }
  // window id for the quad between ring vertices with kinds ka/kb at zc (0 = body)
  function quadWindow(s, wr, zc, ka, kb, x) {
    const pair = (a, b) => (ka === a && kb === b) || (ka === b && kb === a);
    if (pair('upperB', 'upper') || pair('upper', 'upperF')) {
      if (s.pickup && zc < s.zRw) return 0;
      if (zc > wr.sideMin && zc < wr.sideMax) {
        if (wr.bp != null && Math.abs(zc - wr.bp) < 0.08) return 0;
        for (const p of wr.pillars) if (Math.abs(zc - p) < 0.06) return 0;
        return x > 0 ? 3 : 4;
      }
      return 0;
    }
    if (pair('roofP', 'roof') || pair('roof', 'roof')) {
      if (zc > wr.wsMin && zc < wr.wsMax) return 1;
      if (!s.pickup && zc > wr.rwMin && zc < wr.rwMax) return 2;
    }
    return 0;
  }

  function zSamples(s) {
    const L2 = s.L / 2, n = 34;
    let zs = [];
    for (let i = 0; i <= n; i++) zs.push(-L2 + s.L * i / n);
    const keys = [s.zWs, s.zRoofF, s.zRoofR, s.zRw, s.zWs - 0.1, s.zRw + 0.12, L2 - 0.32, -L2 + 0.28, s.zWs + 0.06, s.zRw - 0.06];
    if (s.bpillar) { const bp = (s.zRoofF + s.zRoofR) / 2 + 0.05; keys.push(bp - 0.08, bp + 0.08); }
    { const w0 = windowRanges(s); keys.push(w0.sideMin); for (const p of w0.pillars) keys.push(p - 0.06, p + 0.06); }
    const ra = archRadius(s);
    for (const w of [s.wb, -s.wb]) {
      keys.push(w - ra - 0.012, w + ra + 0.012);
      for (let k = -4; k <= 4; k++) keys.push(w + ra * 0.985 * Math.sin(k / 4 * Math.PI / 2));
    }
    zs = zs.concat(keys.filter(k => k > -L2 + 0.05 && k < L2 - 0.05)).sort((a, b) => a - b);
    const out = [];
    for (const z of zs) if (!out.length || z - out[out.length - 1] > 0.03) out.push(z);
    if (out[out.length - 1] < L2 - 1e-6) out[out.length - 1] = L2;
    return out;
  }

  function vertColor(s, look, z, v, paintC, wr) {
    const kind = v[2], flag = v[3];
    if (flag === 'arch') return C_WELL;
    if (kind === 'under' || kind === 'underW') return C_UNDER;
    if (flag === 'lip' && look.clad) return C_DARK;
    if (kind === 'paintL' && look.clad) return C_DARK;
    if (kind === 'stripe' && look.stripe != null) return C(look.stripe);
    const inSide = z > wr.sideMin - 0.03 && z < wr.sideMax + 0.03 && !(s.pickup && z < s.zRw);
    if ((kind === 'upperF' || kind === 'upperT') && inSide) return C_TRIM;
    if (s.pickup && z < s.zRw - 0.03 && (kind === 'roof' || kind === 'roofP' || kind === 'roofE')) return C_BEDLINER;
    if (look.blackRoof && z < s.zRoofF + 0.02 && z > s.zRoofR - 0.02 && (kind === 'roof' || kind === 'roofP' || kind === 'roofE')) return C(0x15161a);
    if (look.racing != null && (kind === 'roof') && Math.abs(v[0]) < 0.25 && !(s.pickup && z < s.zRw)) return C(look.racing);
    return paintC;
  }

  function buildBody(s, paint, look) {
    const top = profile(s);
    const zs = zSamples(s);
    const wr = windowRanges(s);
    const pos = [], col = [], win = [], kinds = [], zAt = [];
    let ringLen = 0;
    const paintC = new THREE.Color(paint);
    const rings = [];
    for (const z of zs) {
      const r = ring(s, z, top);
      rings.push(r);
      ringLen = r.length;
      for (const v of r) {
        pos.push(v[0], v[1] - s.comY, z);
        const c = vertColor(s, look, z, v, paintC, wr);
        col.push(c.r, c.g, c.b);
        win.push(0);
        kinds.push(v[2]);
        zAt.push(z);
      }
    }
    const lists = [[], [], [], [], []]; // body, ws, rw, sl, sr
    // keep every triangle facing outward from the car's centre line (arch lifts can fold quads)
    let cyMid = 0; for (let k = 1; k < pos.length; k += 3) cyMid += pos[k]; cyMid /= (pos.length / 3);
    const pushOut = (L, p, q, r) => {
      const ax = pos[p*3], ay = pos[p*3+1], az = pos[p*3+2];
      const ux = pos[q*3]-ax, uy = pos[q*3+1]-ay, uz = pos[q*3+2]-az;
      const vx = pos[r*3]-ax, vy = pos[r*3+1]-ay, vz = pos[r*3+2]-az;
      const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz;
      const cx = (pos[p*3]+pos[q*3]+pos[r*3]) / 3, cy = (pos[p*3+1]+pos[q*3+1]+pos[r*3+1]) / 3 - cyMid;
      if (nx*cx + ny*cy < 0) L.push(p, r, q); else L.push(p, q, r);
    };
    const R = zs.length;
    for (let i = 0; i < R - 1; i++) {
      const zc = (zs[i] + zs[i + 1]) / 2;
      for (let j = 0; j < ringLen; j++) {
        const j2 = (j + 1) % ringLen;
        const a = i * ringLen + j, b = i * ringLen + j2;
        const c = (i + 1) * ringLen + j, d = (i + 1) * ringLen + j2;
        const wid = quadWindow(s, wr, zc, rings[i][j][2], rings[i][j2][2], rings[i][j][0] + rings[i][j2][0]);
        pushOut(lists[wid], a, c, b); pushOut(lists[wid], b, c, d);
        if (wid) for (const k of [a, b, c, d]) win[k] = win[k] || wid;
      }
    }
    // caps
    const capFor = (ri, front) => {
      const base = ri * ringLen;
      let cy = 0;
      for (let j = 0; j < ringLen; j++) cy += pos[(base + j) * 3 + 1];
      cy /= ringLen;
      const ci = pos.length / 3;
      pos.push(0, cy, zs[ri] + (front ? 0.02 : -0.02));
      const c = front ? C_DARK : paintC;
      col.push(c.r, c.g, c.b); win.push(0); kinds.push('cap'); zAt.push(zs[ri]);
      for (let j = 0; j < ringLen; j++) {
        const a = base + j, b = base + (j + 1) % ringLen;
        { const ux = pos[a*3]-pos[ci*3], uy = pos[a*3+1]-pos[ci*3+1], vx = pos[b*3]-pos[ci*3], vy = pos[b*3+1]-pos[ci*3+1];
          const nz = ux*vy - uy*vx; // normal z of (ci, a, b)
          if ((nz > 0) === front) lists[0].push(ci, a, b); else lists[0].push(ci, b, a); }
      }
    };
    capFor(R - 1, true); capFor(0, false);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const idx = [], ranges = [];
    for (let k = 0; k < 5; k++) { ranges.push([idx.length, lists[k].length]); for (const v of lists[k]) idx.push(v); }
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.userData = { orig: new Float32Array(pos), origCol: new Float32Array(col), win: new Uint8Array(win), kinds, zAt, ranges };
    return { geo, top, zs };
  }

  // body groups: body (mat 0) + one per window; broken side windows vanish, broken front/rear glass turns crazed
  function setGlassGroups(geo, glass) {
    const r = geo.userData.ranges, keys = [null, 'ws', 'rw', 'sl', 'sr'];
    geo.clearGroups();
    let cur = null;
    for (let k = 0; k < 5; k++) {
      const [start, count] = r[k];
      if (!count) continue;
      let mi = 0;
      if (k > 0) { const broken = glass && glass[keys[k]]; mi = broken ? (k <= 2 ? 2 : -1) : 1; }
      if (mi < 0) { cur = null; continue; }
      if (cur && cur.materialIndex === mi && cur.start + cur.count === start) cur.count += count;
      else { geo.addGroup(start, count, mi); cur = geo.groups[geo.groups.length - 1]; }
    }
  }

  function gridPanel(nx, nz, fn, colFn, us, vs) { // fn(u,v)-> [x,y,z]; optional colours and custom u/v stops
    us = us || Array.from({ length: nx + 1 }, (_, i) => i / nx);
    vs = vs || Array.from({ length: nz + 1 }, (_, j) => j / nz);
    const pos = [], idx = [], col = [];
    const NX = us.length - 1, NZ = vs.length - 1;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const p = fn(us[i], vs[j]); pos.push(p[0], p[1], p[2]);
      if (colFn) { const c = colFn(us[i], vs[j], i, j, NX, NZ); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (colFn) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.userData = { orig: new Float32Array(pos) };
    return g;
  }
  // stops with thin seam strips at the edges
  const SEAM = (n, e) => { const a = [0, e]; for (let i = 1; i < n; i++) a.push(e + (1 - 2 * e) * i / n); a.push(1 - e, 1); return a; };
  const seamCol = (base, dark) => (u, v, i, j, NX, NZ) => (i === 0 || j === 0 || i === NX || j === NZ) ? dark : base;

  function boxGeo(w, h, d, sx, sy, sz, cx, cy, cz) {
    const g = new THREE.BoxGeometry(w, h, d, sx || 1, sy || 1, sz || 1);
    g.translate(cx, cy, cz);
    g.userData = { orig: new Float32Array(g.attributes.position.array) };
    return g;
  }

  // ---- shared wheel (tyre + rim) geometry, axle along x, rim face toward +x ----
  function wheelGeo(r, tw, style, dark) {
    const gb = new GB();
    // tyre: lathe with rounded shoulders
    const prof = [];
    const ri = r * 0.64, sh = Math.min(0.05, tw * 0.22);
    const P = (rad, x) => prof.push(new THREE.Vector2(rad, x));
    P(ri, -tw / 2 + 0.005); P(r * 0.9, -tw / 2); P(r - sh * 0.35, -tw / 2 + sh * 0.35); P(r, -tw / 2 + sh);
    P(r, tw / 2 - sh); P(r - sh * 0.35, tw / 2 - sh * 0.35); P(r * 0.9, tw / 2); P(ri, tw / 2 - 0.005);
    const lat = new THREE.LatheGeometry(prof, 22);
    // lathe spins around y; points' y is our axle offset -> rotate so axle = x
    gb.add(lat, M_MATTE, C_RUBBER, { rot: [0, 0, -Math.PI / 2] });
    // tread grooves (two dark rings)
    const face = tw / 2 - 0.012, rimC = dark ? C_GUN : C_CHROME;
    // inner barrel (dark) so the wheel never looks hollow
    gb.cyl(ri, ri, tw - 0.02, 16, M_MATTE, C_DARK, { rot: [0, 0, Math.PI / 2] }, true);
    gb.cyl(ri * 0.98, ri * 0.98, 0.01, 16, M_MATTE, C(0x111214), { rot: [0, 0, Math.PI / 2], pos: [-0.01, 0, 0] });
    const rr = ri * 0.97;
    if (style === 'steel') {
      gb.cyl(rr, rr, 0.03, 16, M_CHROME, C(0xb9bec5), { rot: [0, 0, Math.PI / 2], pos: [face - 0.02, 0, 0] });
      gb.cyl(rr * 0.42, rr * 0.5, 0.06, 12, M_CHROME, C(0x8d939b), { rot: [0, 0, Math.PI / 2], pos: [face, 0, 0] });
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; gb.cyl(0.018, 0.018, 0.05, 6, M_MATTE, C_DARK, { rot: [0, 0, Math.PI / 2], pos: [face - 0.005, Math.cos(a) * rr * 0.68, Math.sin(a) * rr * 0.68] }); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; gb.cyl(0.012, 0.012, 0.04, 6, M_CHROME, C_CHROME, { rot: [0, 0, Math.PI / 2], pos: [face + 0.03, Math.cos(a) * rr * 0.3, Math.sin(a) * rr * 0.3] }); }
    } else if (style === 'cover') {
      gb.cyl(rr, rr * 0.92, 0.04, 18, M_CHROME, C(0xc9ced4), { rot: [0, 0, Math.PI / 2], pos: [face - 0.01, 0, 0] });
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; gb.box(0.012, rr * 0.5, 0.045, M_MATTE, C(0x3a3d42), { pos: [face + 0.012, Math.cos(a) * rr * 0.6, Math.sin(a) * rr * 0.6], rot: [a, 0, 0] }); }
      gb.cyl(rr * 0.25, rr * 0.25, 0.05, 12, M_CHROME, C_CHROME, { rot: [0, 0, Math.PI / 2], pos: [face + 0.01, 0, 0] });
    } else if (style === 'chrome') {
      gb.cyl(rr, rr * 0.7, 0.05, 20, M_CHROME, C_CHROME, { rot: [0, 0, Math.PI / 2], pos: [face - 0.005, 0, 0] });
      gb.add(new THREE.SphereGeometry(rr * 0.45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M_CHROME, C_CHROME, { rot: [0, 0, -Math.PI / 2], pos: [face + 0.01, 0, 0], scale: [1, 0.5, 1] });
    } else {
      // spoked alloy: rim lip, spokes, hub
      const n = style === 'sport' ? 10 : style === 'deep' ? 6 : 5;
      const sw = style === 'sport' ? 0.035 : style === 'deep' ? 0.11 : 0.075;
      gb.add(new THREE.TorusGeometry(rr * 0.95, 0.018, 6, 22), M_CHROME, rimC, { rot: [0, Math.PI / 2, 0], pos: [face - 0.005, 0, 0] });
      gb.cyl(rr * 0.96, rr * 0.96, 0.02, 20, M_MATTE, C(0x15161a), { rot: [0, 0, Math.PI / 2], pos: [face - 0.07, 0, 0] });
      for (let k = 0; k < n; k++) {
        const a = k / n * Math.PI * 2;
        gb.box(0.045, rr * 0.82, sw, M_CHROME, rimC, { pos: [face - 0.02, Math.cos(a) * rr * 0.46, Math.sin(a) * rr * 0.46], rot: [a, 0, 0] });
      }
      gb.cyl(rr * 0.24, rr * 0.27, 0.06, 12, M_CHROME, rimC, { rot: [0, 0, Math.PI / 2], pos: [face - 0.005, 0, 0] });
      gb.cyl(rr * 0.1, rr * 0.1, 0.07, 8, M_CHROME, C(0x8a9098), { rot: [0, 0, Math.PI / 2], pos: [face, 0, 0] });
    }
    return gb.build(true);
  }

  function plateTexture() {
    try {
      const d = root.document; if (!d) return null;
      const cv = d.createElement('canvas'); cv.width = 256; cv.height = 64;
      const x = cv.getContext('2d'); if (!x) return null;
      x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, 256, 64);
      x.strokeStyle = '#222'; x.lineWidth = 4; x.strokeRect(3, 3, 250, 58);
      x.fillStyle = '#16181a'; x.font = 'bold 42px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('12찌 3456', 128, 34);
      const t = new THREE.CanvasTexture(cv);
      return t;
    } catch (e) { return null; }
  }

  // Shared materials are created by the game (needs envMap); here we accept a mats object
  function buildCar(spec, paintHex, mats, quality, opts) {
    opts = opts || {};
    const s = spec;
    const look = lookFor(s);
    const group = new THREE.Group();
    // small details hidden on far-away cars (fewer draw calls on phones)
    const lod = new THREE.Group(); group.add(lod);
    const LODT = { mirror: 1, interior: 1, wells: 1, grille: 1, rearpanel: 1 };
    const body = buildBody(s, paintHex, look);
    setGlassGroups(body.geo, null);
    const bodyMesh = new THREE.Mesh(body.geo, mats.bodyList || mats.body);
    bodyMesh.castShadow = quality > 0; bodyMesh.receiveShadow = false;
    group.add(bodyMesh);
    const top = body.top;
    const L2 = s.L / 2, hw = s.W / 2, cy = -s.comY;
    const paintC = C(paintHex);
    const L = mats.list;
    const parts = [];
    const addPart = (o) => {
      const mesh = new THREE.Mesh(o.geo, o.mat || L);
      mesh.castShadow = quality > 0 && o.shadow !== false && !({ mirror: 1, light: 1, lightbar: 1, sign: 1 })[o.type];
      const home = LODT[o.type] ? lod : group;
      home.add(mesh);
      const p = Object.assign({ mesh, home, detached: false, dmg: 0, center: o.center, size: o.size, mass: o.mass || 15 }, o);
      p.hp = o.hp * (0.8 + 0.45 * Math.random());
      parts.push(p);
      return p;
    };
    const addFixed = (geo, type, center, size, shadow) => {
      const m = new THREE.Mesh(geo, L);
      m.castShadow = quality > 0 && !!shadow;
      const home = LODT[type] ? lod : group;
      home.add(m);
      parts.push({ mesh: m, home, fixed: true, detached: false, dmg: 0, center, size, hp: 99, type });
      return m;
    };
    const bumperC = look.bumper === 'black' ? C_DARK : look.bumper === 'chrome' ? C_CHROME : paintC;
    const bumperM = look.bumper === 'chrome' ? M_CHROME : look.bumper === 'black' ? M_MATTE : M_PAINT;
    const big = s.L > 6.5;

    // ---- bumpers (wrap around the corners, plate on them) ----
    const bw = s.W * 0.99, bh = big ? 0.34 : 0.24, by = s.yb + 0.12 + cy;
    for (const fr of [1, -1]) {
      const gb = new GB();
      const zc = fr * (L2 - 0.02);
      gb.box(bw, bh, 0.22, bumperM, bumperC, {
        pos: [0, by, zc],
        fn: (v) => { const k = clamp((Math.abs(v.x) - bw * 0.34) / (bw * 0.16), 0, 1); v.z -= fr * k * k * 0.2; v.x *= 1 - k * 0.02; if (v.y < by) v.z -= fr * 0.03; }
      }, [10, 2, 1]);
      gb.box(bw * 0.86, 0.05, 0.16, M_MATTE, C_TRIM, { pos: [0, by - bh / 2 - 0.02, zc - fr * 0.03] });
      if (look.bumper !== 'black') gb.box(bw * 0.7, 0.035, 0.03, M_MATTE, C_TRIM, { pos: [0, by + 0.02, zc + fr * 0.1] });
      gb.box(0.52, 0.11, 0.012, M_PLATE, 0xffffff, { pos: [0, by + (fr > 0 ? -0.01 : 0.05), zc + fr * 0.117], rot: [0, fr > 0 ? 0 : Math.PI, 0] });
      if (fr > 0 && look.light !== 'square') for (const sd of [1, -1]) gb.cyl(0.045, 0.045, 0.02, 10, M_HEAD, C(0xfff3d6), { rot: [Math.PI / 2, 0, 0], pos: [sd * bw * 0.36, by - 0.03, zc + 0.105] });
      if (fr < 0) for (const sd of (s.id === 'super' || s.id === 'muscle' ? [1, -1] : [1])) gb.cyl(0.04, 0.045, 0.16, 10, M_CHROME, C_CHROME, { rot: [Math.PI / 2, 0, 0], pos: [sd * hw * 0.55, by - bh / 2 + 0.02, zc - 0.07] });
      addPart({ name: fr > 0 ? '앞범퍼' : '뒷범퍼', type: fr > 0 ? 'bumperF' : 'bumperR', geo: gb.build(), center: new V3(0, by, fr * L2), size: [bw, bh, 0.2], hp: 0.42, mass: 12, price: fr > 0 ? 600000 : 550000 });
    }

    // ---- front fascia: grille, light housings ----
    {
      const gb = new GB();
      const fy = s.yHood - s.nose - 0.1 + cy, fz = L2 + 0.005;
      const gw = s.W * (look.grille === 'bus' ? 0.8 : 0.46), gh = Math.max(0.12, Math.min(0.3, (s.yHood - s.yb) * 0.32));
      const gy = Math.min(fy, by + bh / 2 + gh / 2 + 0.03);
      if (look.grille === 'closed') {
        gb.box(gw, 0.05, 0.03, M_PAINT, C_TRIM, { pos: [0, gy + gh * 0.2, fz] });
      } else if (look.grille === 'intake') {
        gb.box(s.W * 0.6, gh * 0.8, 0.03, M_MATTE, C_TRIM, { pos: [0, by + 0.02, fz + 0.1] });
        gb.box(gw * 0.6, 0.06, 0.03, M_MATTE, C_TRIM, { pos: [0, gy + gh * 0.25, fz] });
      } else {
        gb.box(gw, gh, 0.04, M_MATTE, C(0x0d0e10), { pos: [0, gy, fz] });
        if (look.grille === 'slats' || look.grille === 'chrome' || look.grille === 'bus') {
          const n = look.grille === 'bus' ? 2 : 3;
          for (let i = 0; i < n; i++) gb.box(gw * 0.96, 0.025, 0.03, M_CHROME, look.grille === 'bus' ? C_GUN : C_CHROME, { pos: [0, gy - gh / 2 + gh * (i + 1) / (n + 1), fz + 0.025] });
        } else {
          for (let i = 0; i < 6; i++) gb.box(0.012, gh * 0.9, 0.03, M_MATTE, C(0x2a2c30), { pos: [-gw / 2 + gw * (i + 0.5) / 6, gy, fz + 0.015] });
        }
        // frame
        const fc = look.grille === 'chrome' || look.grille === 'slats' ? C_CHROME : C(0x1a1b1e);
        const fm = fc === C_CHROME ? M_CHROME : M_PAINT;
        gb.box(gw + 0.04, 0.025, 0.04, fm, fc, { pos: [0, gy + gh / 2, fz + 0.01] });
        gb.box(gw + 0.04, 0.025, 0.04, fm, fc, { pos: [0, gy - gh / 2, fz + 0.01] });
        gb.box(0.025, gh, 0.04, fm, fc, { pos: [gw / 2 + 0.01, gy, fz + 0.01] });
        gb.box(0.025, gh, 0.04, fm, fc, { pos: [-gw / 2 - 0.01, gy, fz + 0.01] });
        if (!big) gb.box(0.09, 0.05, 0.02, M_CHROME, C_CHROME, { pos: [0, gy + 0.005, fz + 0.04] }); // badge
      }
      // dark housings behind the headlights
      const hy = s.yHood - s.nose - 0.06 + cy;
      for (const sd of [1, -1]) gb.box(look.light === 'slim' ? 0.56 : 0.42, look.light === 'slim' ? 0.08 : 0.17, 0.02, M_PAINT, C(0x121316), { pos: [sd * (hw - 0.3), hy, L2 - 0.01] });
      addFixed(gb.build(), 'grille', new V3(0, gy, L2), [gw, gh, 0.04]);
    }
    // ---- rear panel details: reflectors, badge, bus/van door lines ----
    {
      const gb = new GB();
      const ry = s.yTrunk - s.tail - 0.1 + cy;
      gb.box(0.14, 0.04, 0.02, M_CHROME, C_CHROME, { pos: [0, ry - 0.02, -L2 - 0.005] });
      for (const sd of [1, -1]) gb.box(0.08, 0.03, 0.02, M_TAIL, C(0xff5050), { pos: [sd * hw * 0.8, by + bh / 2 + 0.03, -L2 - 0.003] });
      if (s.van && s.yRoof > 1.9) {
        gb.box(0.03, (s.yRoof - s.yb) * 0.75, 0.015, M_PAINT, C_TRIM, { pos: [0, (s.yb + s.yRoof) / 2 + cy + 0.05, -L2 - 0.006] });
        for (const sd of [1, -1]) gb.box(0.03, 0.12, 0.04, M_CHROME, C_CHROME, { pos: [sd * 0.12, (s.yb + s.yBelt) / 2 + cy + 0.2, -L2 - 0.02] });
      }
      addFixed(gb.build(), 'rearpanel', new V3(0, ry, -L2), [s.W * 0.5, 0.1, 0.04]);
    }

    // ---- hood with panel seams (and stripes) ----
    const stripeFn = (base, isRace) => (u, v, i, j, NX, NZ) => {
      if (i === 0 || j === 0 || i === NX || j === NZ) return shade(base, 0.35);
      if (isRace != null) { const x = Math.abs(u * 2 - 1); if (x < 0.27) return C(isRace); }
      return base;
    };
    const hz0 = s.zWs + 0.08, hz1 = L2 - 0.3;
    const hoodUs = [0, 0.015, 0.1, 0.2, 0.3, 0.365, 0.4, 0.45, 0.5, 0.55, 0.6, 0.635, 0.7, 0.8, 0.9, 0.985, 1];
    const hood = gridPanel(0, 0, (u, v) => {
      const x = (u * 2 - 1) * hw * 0.9, z = lerp(hz0, hz1, v);
      return [x, top(z) + 0.012 + 0.025 * (1 - (x / hw) * (x / hw)) + cy, z];
    }, stripeFn(paintC, look.racing), hoodUs, SEAM(6, 0.02));
    addPart({ name: '보닛', type: 'hood', geo: hood, mat: mats.panel, center: new V3(0, top((hz0 + hz1) / 2) + cy, (hz0 + hz1) / 2), size: [s.W * 0.9, 0.08, hz1 - hz0], hp: 0.55, mass: 18, price: 900000, double: true });
    if (s.trunk) {
      const tz0 = -L2 + 0.25, tz1 = s.zRw - 0.06;
      const tg = gridPanel(0, 0, (u, v) => { const x = (u * 2 - 1) * hw * 0.88, z = lerp(tz0, tz1, v); return [x, top(z) + 0.012 + 0.02 * (1 - (x / hw) * (x / hw)) + cy, z]; }, stripeFn(paintC, look.racing), hoodUs, SEAM(3, 0.03));
      addPart({ name: '트렁크', type: 'trunk', geo: tg, mat: mats.panel, center: new V3(0, top((tz0 + tz1) / 2) + cy, (tz0 + tz1) / 2), size: [s.W * 0.88, 0.08, tz1 - tz0], hp: 0.5, mass: 14, price: 700000 });
    }

    // ---- doors: seams, handle; mirrors with glass ----
    const ra = archRadius(s);
    const bp = s.bpillar ? (s.zRoofF + s.zRoofR) / 2 + 0.05 : s.zRw + 0.35;
    let dz0 = s.van ? s.zWs - 1.0 : bp + 0.03, dz1 = s.zWs + 0.04;
    dz1 = Math.min(dz1, s.wb - ra - 0.02); dz0 = Math.max(dz0, -s.wb + ra + 0.02);
    if (dz1 - dz0 < 0.5) { dz0 = Math.min(dz0, dz1 - 0.5); }
    const doorC = look.doorCol != null ? C(look.doorCol) : paintC;
    const dy0 = s.yb + 0.1, dy1 = s.yBelt - 0.03;
    for (const sd of [1, -1]) {
      const g = gridPanel(0, 0, (u, v) => [sd * (hw + 0.012), lerp(dy0, dy1, v) + cy, lerp(dz0, dz1, u)],
        (u, v, i, j, NX, NZ) => (i === 0 || j === 0 || i === NX || j === NZ) ? C_TRIM : (look.stripe != null && v > 0.55 && v < 0.75 ? C(look.stripe) : (look.clad && v < 0.22 ? C_DARK : doorC)),
        SEAM(5, 0.012), [0, 0.012, 0.2, 0.22, 0.4, 0.55, 0.75, 0.9, 0.988, 1]);
      if (sd < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
      // handle: merge a small chrome bar into the door
      const hgb = new GB();
      hgb.box(0.02, 0.035, 0.16, M_CHROME, C_CHROME, { pos: [sd * (hw + 0.025), dy1 - 0.1 + cy, dz0 + 0.14] });
      const door = mergeInto(g, hgb, mats);
      addPart({ name: sd > 0 ? '왼쪽 문' : '오른쪽 문', type: sd > 0 ? 'doorL' : 'doorR', geo: door, mat: L, center: new V3(sd * hw, (s.yb + s.yBelt) / 2 + cy, (dz0 + dz1) / 2), size: [0.08, s.yBelt - s.yb, dz1 - dz0], hp: 0.5, mass: 22, price: 800000, side: sd, z0: dz0, z1: dz1 });
      // mirror: stalk, housing, glass facing back
      const mx = sd * (hw + 0.11), my = s.yBelt + 0.08 + cy, mz = s.zWs - 0.12;
      const mgb = new GB();
      mgb.box(0.12, 0.03, 0.05, M_MATTE, C_DARK, { pos: [sd * (hw + 0.04), my - 0.04, mz + 0.02] });
      mgb.box(0.2, 0.13, 0.1, M_PAINT, big ? C_DARK : paintC, { pos: [mx, my, mz], fn: (v) => { if (v.z > mz) { v.x = mx + (v.x - mx) * 0.85; v.y = my + (v.y - my) * 0.85; } } });
      mgb.box(0.17, 0.1, 0.01, M_CHROME, C_MIRROR, { pos: [mx, my, mz - 0.052] });
      if (big) mgb.box(0.04, 0.3, 0.04, M_MATTE, C_DARK, { pos: [mx + sd * 0.06, my + 0.12, mz] });
      addPart({ name: '사이드미러', type: 'mirror', geo: mgb.build(), center: new V3(mx, my, mz), size: [0.2, 0.12, 0.1], hp: 0.12, mass: 1.5, price: 250000 });
    }

    // ---- lights ----
    for (const sd of [1, -1]) {
      const hy = s.yHood - s.nose - 0.06 + cy, hx = sd * (hw - 0.3);
      const hg = new GB();
      if (look.light === 'round') {
        hg.cyl(0.085, 0.085, 0.05, 16, M_HEAD, C_LENS, { rot: [Math.PI / 2, 0, 0], pos: [hx, hy, L2 - 0.005] });
        hg.add(new THREE.TorusGeometry(0.09, 0.012, 6, 16), M_CHROME, C_CHROME, { pos: [hx, hy, L2 + 0.02] });
        hg.cyl(0.03, 0.03, 0.03, 8, M_AMBER, C(0xffb24a), { rot: [Math.PI / 2, 0, 0], pos: [hx + sd * 0.15, hy - 0.02, L2 - 0.01] });
      } else if (look.light === 'slim') {
        hg.box(0.5, 0.055, 0.05, M_HEAD, C_LENS, { pos: [hx, hy, L2 - 0.005], rot: [0, -sd * 0.15, 0] });
        hg.box(0.16, 0.02, 0.03, M_AMBER, C(0xffb24a), { pos: [hx + sd * 0.12, hy - 0.035, L2 - 0.005], rot: [0, -sd * 0.15, 0] });
      } else if (look.light === 'square') {
        hg.box(0.3, 0.15, 0.05, M_HEAD, C_LENS, { pos: [hx, hy, L2 - 0.005] });
        hg.box(0.32, 0.01, 0.055, M_CHROME, C_REFL, { pos: [hx, hy, L2 - 0.004] });
        hg.box(0.08, 0.15, 0.05, M_AMBER, C(0xffb24a), { pos: [hx + sd * 0.2, hy, L2 - 0.008] });
      } else {
        hg.box(0.36, 0.11, 0.05, M_HEAD, C_LENS, { pos: [hx, hy, L2 - 0.005], fn: (v) => { if (v.x * sd > Math.abs(hx) + 0.08) v.z -= 0.06; } }, [3, 1, 1]);
        hg.box(0.1, 0.02, 0.054, M_CHROME, C_REFL, { pos: [hx - sd * 0.06, hy, L2 - 0.004] });
        hg.box(0.08, 0.04, 0.03, M_AMBER, C(0xffb24a), { pos: [hx + sd * 0.17, hy - 0.04, L2 - 0.03] });
      }
      addPart({ name: '전조등', type: 'light', geo: hg.build(), center: new V3(hx, hy, L2), size: [0.36, 0.11, 0.06], hp: 0.06, mass: 1, price: 350000, glass: true, shadow: false });
      const ty = s.yTrunk - s.tail - 0.1 + cy, tx = sd * (hw - 0.28);
      const tg = new GB();
      if (look.light === 'slim') {
        tg.box(hw - 0.05, 0.05, 0.04, M_TAIL, C(0xff3030), { pos: [sd * (hw - 0.05) / 2, ty + 0.03, -L2 + 0.012] });
      } else if (look.light === 'round') {
        tg.cyl(0.07, 0.07, 0.04, 14, M_TAIL, C(0xff3030), { rot: [Math.PI / 2, 0, 0], pos: [tx, ty, -L2 + 0.012] });
        tg.cyl(0.035, 0.035, 0.045, 10, M_TAIL, C(0xffffff), { rot: [Math.PI / 2, 0, 0], pos: [tx - sd * 0.13, ty, -L2 + 0.012] });
      } else {
        const tall = look.light === 'square' && s.yRoof > 1.9;
        const th = tall ? 0.36 : 0.11, tw = tall ? 0.16 : 0.36;
        tg.box(tw, th, 0.04, M_TAIL, C(0xff3030), { pos: [tx + (tall ? sd * 0.08 : 0), ty + (tall ? 0.08 : 0), -L2 + 0.012], fn: (v) => { if (!tall && v.x * sd > Math.abs(tx) + 0.08) v.z += 0.05; } }, [3, 1, 1]);
        tg.box(tall ? tw : 0.1, tall ? 0.07 : th * 0.8, 0.045, M_TAIL, C(0xffffff), { pos: [tx - (tall ? -sd * 0.08 : sd * 0.11), ty + (tall ? -0.06 : 0), -L2 + 0.01] });
      }
      addPart({ name: '후미등', type: 'light', geo: tg.build(), center: new V3(tx, ty, -L2), size: [0.34, 0.1, 0.06], hp: 0.06, mass: 1, price: 200000, glass: true, shadow: false });
    }
    if (s.sign) {
      const sy = s.yRoof + 0.12 + cy, sz = (s.zRoofF + s.zRoofR) / 2;
      const gb = new GB();
      gb.box(0.62, 0.2, 0.22, M_AMBER, C(0xfff0b0), { pos: [0, sy, sz], fn: (v) => { if (v.y > sy) v.x *= 0.85; } });
      gb.box(0.66, 0.03, 0.26, M_MATTE, C_DARK, { pos: [0, sy - 0.11, sz] });
      addPart({ name: '택시 표시등', type: 'sign', geo: gb.build(), center: new V3(0, sy, sz), size: [0.62, 0.2, 0.22], hp: 0.18, mass: 2, price: 200000, shadow: false });
    }
    if (s.lightbar) {
      const ly = s.yRoof + 0.08 + cy, lz = s.van ? s.zRoofF - 0.25 : (s.zRoofF + s.zRoofR) / 2 + 0.1;
      for (const sd of [1, -1]) {
        const gb = new GB();
        gb.box(0.5, 0.12, 0.24, sd > 0 ? M_RED : M_BLUE, 0xffffff, { pos: [sd * 0.27, ly, lz], fn: (v) => { if (v.y > ly) v.z *= 0.9; } }, [2, 1, 1]);
        gb.box(0.52, 0.03, 0.26, M_MATTE, C_DARK, { pos: [sd * 0.27, ly - 0.07, lz] });
        addPart({ name: '경광등', type: 'lightbar', geo: gb.build(), center: new V3(sd * 0.27, ly, lz), size: [0.5, 0.12, 0.24], hp: 0.14, mass: 3, price: 400000, glass: true, shadow: false });
      }
    }
    if (s.spoiler) {
      const gb = new GB();
      const sy = s.yTrunk + 0.16 + cy, sz = -L2 + 0.18;
      gb.box(s.W * 0.8, 0.035, 0.26, M_PAINT, s.id === 'bun' ? paintC : C_TRIM, { pos: [0, sy, sz], fn: (v) => { if (v.z < sz) v.y += 0.02; } }, [6, 1, 1]);
      for (const sd of [1, -1]) gb.box(0.04, 0.16, 0.14, M_MATTE, C_DARK, { pos: [sd * s.W * 0.3, sy - 0.08, sz + 0.02] });
      addPart({ name: '스포일러', type: 'spoiler', geo: gb.build(), center: new V3(0, sy, sz), size: [s.W * 0.8, 0.12, 0.26], hp: 0.25, mass: 4, price: 900000 });
    }
    if (s.rack) {
      for (const sd of [1, -1]) {
        const len = look.ladder ? Math.min(5.5, s.L * 0.65) : 1.8;
        const gb = new GB();
        const rx = sd * hw * (look.ladder ? 0.3 : 0.62), ry = s.yRoof + 0.07 + cy, rz = (s.zRoofF + s.zRoofR) / 2 - (look.ladder ? 0.6 : 0);
        gb.box(0.05, 0.05, len, look.ladder ? M_CHROME : M_MATTE, look.ladder ? C(0xcfd4d9) : C_DARK, { pos: [rx, ry + (look.ladder ? 0.1 : 0), rz] }, [1, 1, 8]);
        for (const e of [-0.42, 0.42]) gb.box(0.06, 0.08, 0.08, M_MATTE, C_DARK, { pos: [rx, ry - 0.03, rz + e * len] });
        if (look.ladder && sd > 0) for (let k = 0; k < 12; k++) gb.box(hw * 0.6, 0.03, 0.03, M_CHROME, C(0xcfd4d9), { pos: [0, ry + 0.1, rz - len / 2 + len * (k + 0.5) / 12] });
        addPart({ name: look.ladder ? '사다리' : '루프랙', type: 'rack', geo: gb.build(), center: new V3(rx, ry, rz), size: [0.05, 0.05, len], hp: 0.3, mass: look.ladder ? 20 : 3, price: look.ladder ? 900000 : 150000 });
      }
    }
    if (s.pickup) {
      // bed side walls (part of body visually)
      for (const sd of [1, -1]) {
        const gb = new GB();
        const bl = -s.zRw + L2 - 0.1;
        gb.box(0.07, 0.34, bl, M_PAINT, paintC, { pos: [sd * (hw - 0.035), s.yTrunk + 0.16 + cy, (s.zRw - L2) / 2 + 0.03] }, [1, 2, 8]);
        gb.box(0.09, 0.025, bl, M_MATTE, C_DARK, { pos: [sd * (hw - 0.035), s.yTrunk + 0.34 + cy, (s.zRw - L2) / 2 + 0.03] }, [1, 1, 8]);
        const m = new THREE.Mesh(gb.build(), L);
        m.castShadow = quality > 0;
        group.add(m); parts.push({ mesh: m, fixed: true, detached: false, dmg: 0, center: new V3(sd * hw, s.yTrunk + cy, (s.zRw - L2) / 2), size: [0.06, 0.3, 2], hp: 99, type: 'bedwall' });
      }
      // tailgate (detachable)
      const gb = new GB();
      gb.box(s.W - 0.12, 0.34, 0.06, M_PAINT, paintC, { pos: [0, s.yTrunk + 0.16 + cy, -L2 + 0.04] }, [6, 2, 1]);
      gb.box(0.2, 0.04, 0.02, M_CHROME, C_CHROME, { pos: [0, s.yTrunk + 0.26 + cy, -L2 + 0.005] });
      addPart({ name: '적재함 문', type: 'tailgate', geo: gb.build(), center: new V3(0, s.yTrunk + 0.16 + cy, -L2), size: [s.W - 0.12, 0.34, 0.06], hp: 0.45, mass: 18, price: 500000 });
    }

    // ---- interior: floor, door cards, dashboard, steering wheel, seats, headliner ----
    if (!(opts.lowDetail)) {
      const gb = new GB();
      const ci0 = Math.max(-L2 + 0.45, s.pickup ? s.zRoofR + 0.02 : s.zRw + 0.05), ci1 = Math.min(L2 - 0.45, s.zWs - 0.05);
      const clen = ci1 - ci0, cz = (ci0 + ci1) / 2;
      const iw = hw - 0.09, fy = s.yb + 0.14 + cy;
      const seatC = C(look.seat), seatD = shade(look.seat, 0.7);
      gb.box(iw * 2, 0.03, clen, M_MATTE, C_INT, { pos: [0, fy, cz] });
      for (const sd of [1, -1]) gb.box(0.04, s.yBelt - s.yb - 0.15, clen, M_MATTE, C(0x3a3c40), { pos: [sd * iw, (fy + s.yBelt + cy) / 2 - 0.01, cz] });
      const roofLen = Math.max(0.3, s.zRoofF - s.zRoofR - 0.1);
      gb.box(hw * 0.8 * 1.75, 0.02, roofLen, M_MATTE, C(0xb9b4aa), { pos: [0, s.yRoof - 0.07 + cy, (s.zRoofF + s.zRoofR) / 2] });
      // driver row
      const dzEye = s.zRoofF + 0.05;
      const dashZ = Math.min(ci1 - 0.1, dzEye + 0.7), dashY = s.yBelt - 0.08 + cy;
      gb.box(iw * 2 - 0.02, 0.22, 0.4, M_MATTE, C_DASH, { pos: [0, dashY, dashZ], fn: (v) => { if (v.y > dashY && v.z < dashZ) v.z += 0.12; } });
      const dx = 0.36 * (s.W / 1.8);
      const swZ = dashZ - 0.28, swY = dashY + 0.06;
      gb.add(new THREE.TorusGeometry(0.17, 0.022, 6, 16), M_MATTE, C(0x141517), { pos: [dx, swY, swZ], rot: [-0.45, 0, 0] });
      gb.box(0.05, 0.05, 0.25, M_MATTE, C(0x141517), { pos: [dx, swY - 0.02, swZ + 0.12], rot: [-0.45, 0, 0] });
      gb.box(0.26, 0.02, 0.02, M_MATTE, C(0x141517), { pos: [dx, swY, swZ], rot: [-0.45, 0, 0] });
      gb.box(0.18, 0.04, 0.12, M_CHROME, C(0x5a6068), { pos: [0, dashY + 0.02, dashZ - 0.19] }); // centre screen
      const seat = (x, z, w) => {
        const sy0 = fy + 0.26;
        const zb = z - 0.3;
        const roofY = (zb >= s.zRoofR ? s.yRoof : zb <= s.zRw ? s.yTrunk : s.yTrunk + (s.yRoof - s.yTrunk) * (zb - s.zRw) / (s.zRoofR - s.zRw)) + cy;
        const k = Math.max(0.35, Math.min(1, (roofY - 0.16 - sy0) / 0.82));
        gb.box(w, 0.12, 0.5, M_MATTE, seatC, { pos: [x, sy0, z] });
        gb.box(w, 0.62 * k, 0.12, M_MATTE, seatC, { pos: [x, sy0 + 0.02 + 0.31 * k, z - 0.26], rot: [-0.18, 0, 0] });
        if (w < 0.8) gb.box(w * 0.55, 0.18 * k, 0.1, M_MATTE, seatD, { pos: [x, sy0 + 0.02 + 0.62 * k + 0.09 * k, z - 0.26 - 0.13 * k], rot: [-0.18, 0, 0] });
        gb.box(w * 0.8, 0.22, 0.3, M_MATTE, C_INT, { pos: [x, fy + 0.11, z + 0.02] });
      };
      const frontZ = dzEye - 0.15 + 0.2;
      if (s.id === 'bus') {
        seat(dx, frontZ, 0.5);
        for (let z = frontZ - 1.6; z > ci0 + 0.4; z -= 0.85) for (const sd of [1, -1]) seat(sd * (iw - 0.33), z, 0.6);
        // poles
        for (let z = frontZ - 1.2; z > ci0 + 0.6; z -= 2.2) gb.cyl(0.02, 0.02, s.yRoof - s.yb - 0.2, 6, M_CHROME, C(0xe2c23a), { pos: [0, (s.yb + s.yRoof) / 2 + cy, z] });
      } else {
        for (const sd of [1, -1]) seat(sd * dx, frontZ, 0.5);
        let z = frontZ - 0.95;
        const rows = s.id === 'limo' ? 1 : (s.van && clen > 3.2 ? 2 : 1);
        for (let r = 0; r < rows && z > ci0 + 0.3 && !(s.pickup); r++, z -= 0.9) seat(0, z, iw * 2 - 0.12);
        if (s.id === 'limo') { gb.box(iw * 2 - 0.2, 0.32, 0.12, M_MATTE, C_DASH, { pos: [0, fy + 0.5, frontZ - 0.55] }); seat(0, ci0 + 0.45, iw * 2 - 0.12); }
      }
      if (s.id === 'amb' || s.id === 'box' || s.id === 'fire') gb.box(iw * 2 - 0.1, (s.yRoof - s.yb) * 0.85, 0.04, M_MATTE, C(0x3a3c40), { pos: [0, (s.yb + s.yRoof) / 2 + cy, windowRanges(s).sideMin - 0.06] });
      addFixed(gb.build(), 'interior', new V3(0, fy, cz), [iw * 2, s.yBelt - s.yb, clen], false);
    }

    // ---- wheel wells: dark liners so the arch reads as a well, not a hole ----
    {
      const gw = new GB(), ra = archRadius(s), ww = Math.min(hw - 0.05, s.tireW + 0.2);
      for (const wz of [s.wb, -s.wb]) for (const sd of [1, -1]) {
        const cg = new THREE.CylinderGeometry(ra - 0.01, ra - 0.01, ww, 12, 1, true, 0, Math.PI);
        const ix = cg.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
        gw.add(cg, M_MATTE, C(0x141517), { pos: [sd * (hw - 0.02 - ww / 2), s.wr + cy, wz], rot: [0, 0, Math.PI / 2] });
      }
      addFixed(gw.build(), 'wells', new V3(0, s.wr + cy, 0), [s.W, ra, s.wb * 2 + ra * 2], false);
    }

    // ---- wheels ----
    const wheels = [];
    const visTrack = Math.max(s.track, hw - s.tireW / 2 - 0.035);
    for (let i = 0; i < 4; i++) {
      const w = s.wheels[i];
      const g = new THREE.Group();
      const spinG = new THREE.Group();
      const wm = new THREE.Mesh(mats.wheelGeo(s.wr, s.tireW, look.rim, look.rimDark), L);
      wm.castShadow = quality > 0;
      if (w.x < 0) wm.scale.x = -1;
      spinG.add(wm);
      g.add(spinG);
      g.position.set(w.x, w.y - s.suspRest + 0.075, w.z);
      group.add(g);
      wheels.push({ g, spin: spinG, detached: false, dx: (w.x > 0 ? 1 : -1) * (visTrack - s.track) });
    }

    // collision sample points (local, relative COM)
    const pts = [];
    const add = (x, y, z) => pts.push(new V3(x, y + cy, z));
    for (const sd of [1, -1]) {
      add(sd * hw, s.yb, L2 - 0.05); add(sd * hw, s.yb, -L2 + 0.05);
      add(sd * hw, s.yBelt - 0.05, L2 - 0.1); add(sd * hw, s.yBelt - 0.05, -L2 + 0.1);
      add(sd * hw, s.yb + 0.1, 0); add(sd * hw, s.yBelt, 0);
      const rx = sd * hw * (s.van ? 0.9 : 0.78);
      add(rx, s.yRoof, s.zRoofF); add(rx, s.yRoof, s.zRoofR);
    }
    add(0, s.yHood - s.nose, L2); add(0, s.yTrunk - s.tail, -L2); add(0, s.yRoof + 0.02, (s.zRoofF + s.zRoofR) / 2);
    add(0, s.yb, s.wb + 0.5); add(0, s.yb, -s.wb - 0.5);
    if (s.pickup) { add(hw, s.yTrunk + 0.3, -L2 + 0.1); add(-hw, s.yTrunk + 0.3, -L2 + 0.1); }

    return { group, lod, bodyMesh, body: body.geo, parts, wheels, pts, spec: s };
  }

  // merge a builder's geometry into an indexed coloured panel (returns new geometry with groups)
  function mergeInto(panel, gb, mats) {
    const out = new GB();
    const pp = panel.attributes.position.array, pc = panel.attributes.color.array, ix = panel.index.array;
    for (let i = 0; i < pp.length; i++) out.p.push(pp[i]);
    for (let i = 0; i < pc.length; i++) out.c.push(pc[i]);
    for (let i = 0; i < ix.length; i += 3) out.t.push(ix[i], ix[i + 1], ix[i + 2], M_PAINT);
    const base = out.p.length / 3;
    for (let i = 0; i < gb.p.length; i++) out.p.push(gb.p[i]);
    for (let i = 0; i < gb.c.length; i++) out.c.push(gb.c[i]);
    for (let i = 0; i < gb.t.length; i += 4) out.t.push(gb.t[i] + base, gb.t[i + 1] + base, gb.t[i + 2] + base, gb.t[i + 3]);
    panel.dispose();
    return out.build();
  }

  // ---------- deformation ----------
  const _v = new V3(), _o = new V3();
  // deform one position array in place; returns total displacement applied
  function deformArray(arr, orig, ev, cap, seedBase) {
    const R = ev.rad, R2 = R * 1.45;
    const px = ev.p.x, py = ev.p.y, pz = ev.p.z, dx = ev.d.x, dy = ev.d.y, dz = ev.d.z;
    let moved = 0;
    for (let i = 0, n = arr.length / 3; i < n; i++) {
      const ix = i * 3;
      const ax = arr[ix] - px, ay = arr[ix + 1] - py, az = arr[ix + 2] - pz;
      const dist = Math.sqrt(ax * ax + ay * ay + az * az);
      if (dist > R2) continue;
      let f, amt;
      if (dist < R) {
        const t = 1 - dist / R;
        f = t * t * (3 - 2 * t);
        amt = ev.amt * f;
      } else {
        const t = (dist - R) / (R2 - R);
        amt = -ev.amt * 0.1 * Math.sin(t * Math.PI); // small outward buckle ring
      }
      // crinkle noise
      const h1 = hash(i * 7919 + ev.seed) - 0.5, h2 = hash(i * 104729 + ev.seed * 3) - 0.5, h3 = hash(i * 1299709 + ev.seed * 7) - 0.5;
      let nx = arr[ix] + dx * amt + h1 * Math.abs(amt) * 0.35;
      let ny = arr[ix + 1] + dy * amt + h2 * Math.abs(amt) * 0.35;
      let nz = arr[ix + 2] + dz * amt + h3 * Math.abs(amt) * 0.35;
      // cap total push along d
      const tx = nx - orig[ix], ty = ny - orig[ix + 1], tz = nz - orig[ix + 2];
      const along = tx * dx + ty * dy + tz * dz;
      if (along > cap) { const k = along - cap; nx -= dx * k; ny -= dy * k; nz -= dz * k; }
      const tot2 = (nx - orig[ix]) ** 2 + (ny - orig[ix + 1]) ** 2 + (nz - orig[ix + 2]) ** 2;
      if (tot2 > cap * cap * 1.6) { const s = cap * 1.26 / Math.sqrt(tot2); nx = orig[ix] + (nx - orig[ix]) * s; ny = orig[ix + 1] + (ny - orig[ix + 1]) * s; nz = orig[ix + 2] + (nz - orig[ix + 2]) * s; }
      moved += Math.abs(nx - arr[ix]) + Math.abs(ny - arr[ix + 1]) + Math.abs(nz - arr[ix + 2]);
      arr[ix] = nx; arr[ix + 1] = ny; arr[ix + 2] = nz;
    }
    return moved;
  }

  function capFor(spec, d) {
    const ext = Math.abs(d.x) * spec.W / 2 + Math.abs(d.y) * (spec.yRoof - spec.yb) / 2 + Math.abs(d.z) * spec.L / 2;
    return Math.min(1.0, ext * 0.62);
  }

  root.CarModel = { CARS, PAINTS, buildCar, deformArray, capFor, hash, wheelGeo, setGlassGroups, plateTexture, lookFor };
})(typeof window !== 'undefined' ? window : globalThis);

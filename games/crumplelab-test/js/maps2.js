/* 찌그럭 랩 — more maps: city, mountain road, desert, snow field, arena, stunt park */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const CW = root.CrashWorld;
  const H = CW.helpers;
  const { addBox, addProp, textures, stdMat, smooth, canvasTex, noise, makeTerrain } = H;

  // ---------- small helpers ----------
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // sample a slow height function once into a grid, then read it back with bilinear filtering
  function cachedHeight(fn, half, step) {
    const n = Math.round(half * 2 / step) + 1;
    let grid = null;
    const build = () => {
      grid = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) grid[j * n + i] = fn(-half + i * step, -half + j * step);
    };
    const f = (x, z) => {
      if (!grid) build();
      const gx = (x + half) / step, gz = (z + half) / step;
      if (gx < 0 || gz < 0 || gx >= n - 1 || gz >= n - 1) return fn(x, z);
      const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * n + i;
      const a = grid[k] + (grid[k + 1] - grid[k]) * fx, b = grid[k + n] + (grid[k + n + 1] - grid[k + n]) * fx;
      return a + (b - a) * fz;
    };
    f.slow = fn;
    return f;
  }

  const TX = {};
  function tex2() {
    if (TX.ok) return TX;
    TX.window = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#4b5a6b'; g.fillRect(12, 14, 40, 34);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(12, 14, 40, 8);
      g.fillStyle = '#bdb9b1'; g.fillRect(0, 56, w, 8);
    });
    TX.sand = canvasTex(256, 256, (g, w, h) => {
      noise(g, w, h, '#d9b77a', 55, 3200);
      g.strokeStyle = 'rgba(160,120,70,0.25)'; g.lineWidth = 2;
      for (let i = 0; i < 9; i++) { g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 6); g.stroke(); }
    });
    TX.snow = canvasTex(256, 256, (g, w, h) => noise(g, w, h, '#eef3f8', 30, 2500));
    TX.ice = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#a9d3ea'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.2;
      for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
    });
    TX.rock = canvasTex(128, 128, (g, w, h) => {
      noise(g, w, h, '#a8673f', 70, 1600);
      g.fillStyle = 'rgba(90,45,25,0.35)'; for (let y = 6; y < h; y += 14) g.fillRect(0, y, w, 3);
    });
    TX.dash = canvasTex(8, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f1efe6'; g.fillRect(0, 0, w, h / 2); });
    TX.yellow = canvasTex(8, 8, (g, w, h) => { g.fillStyle = '#e8b923'; g.fillRect(0, 0, w, h); });
    TX.crowd = canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = '#3a4250'; g.fillRect(0, 0, w, h);
      const cols = ['#e64b3c', '#f2c218', '#3b7dd8', '#f5f5f5', '#2fa36b', '#e8833a'];
      for (let i = 0; i < 520; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(Math.random() * w, Math.random() * h, 3, 4); }
    });
    TX.ok = true;
    return TX;
  }

  // merge many boxes into one mesh (one draw call); each box: {x,y,z,w,h,d,yaw,c:[r,g,b],win}
  function boxBatch(game, list, mat, solid, kind) {
    const pos = [], nor = [], uv = [], col = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const b of list) {
      const g = new THREE.BoxGeometry(b.w, b.h, b.d);
      const u = g.attributes.uv;
      for (let i = 0; i < 24; i++) {
        let su = 1, sv = 1;
        if (i < 8) { su = b.d / 4; sv = b.h / 3.5; } else if (i < 16) { su = 0; sv = 0; } else { su = b.w / 4; sv = b.h / 3.5; }
        if (b.win === false) { su = 0; sv = 0; }
        u.setXY(i, i >= 8 && i < 16 || b.win === false ? 0.08 : u.getX(i) * su, i >= 8 && i < 16 || b.win === false ? 0.95 : u.getY(i) * sv);
      }
      m4.compose(new THREE.Vector3(b.x, b.y + b.h / 2, b.z), q.setFromAxisAngle(up, b.yaw || 0), new THREE.Vector3(1, 1, 1));
      g.applyMatrix4(m4);
      const ng = g.toNonIndexed();
      const P = ng.attributes.position, N = ng.attributes.normal, U = ng.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(U.getX(i), U.getY(i));
        const c = b.c || [1, 1, 1]; col.push(c[0], c[1], c[2]);
      }
      g.dispose(); ng.dispose();
      if (solid) game.world.addStatic({ x: b.x, z: b.z, w: b.w, d: b.d, yaw: b.yaw || 0, y0: b.y, y1: b.y + b.h, kind: b.kind || kind || 'wall', friction: 0.45 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = game.quality > 0; mesh.receiveShadow = game.quality > 0;
    game.mapGroup.add(mesh);
    return mesh;
  }

  // instanced trees: kind 'round' | 'pine' | 'cactus'; also adds thin static trunks
  function instTrees(game, pts, kind) {
    if (!pts.length) return;
    const n = pts.length;
    const trunkGeo = kind === 'cactus' ? new THREE.CylinderGeometry(0.32, 0.36, 3.6, 8) : new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6);
    const crownGeo = kind === 'pine' ? new THREE.ConeGeometry(1.9, 5, 7) : kind === 'cactus' ? new THREE.CylinderGeometry(0.22, 0.24, 1.6, 7) : new THREE.IcosahedronGeometry(2.1, 0);
    const trunkMat = stdMat({ color: kind === 'cactus' ? 0x4f8a3c : 0x6b4a2b });
    const crownMat = stdMat({ color: kind === 'pine' ? (game.map.id === 'snow' ? 0x2f5e44 : 0x2e6a3d) : kind === 'cactus' ? 0x4f8a3c : 0x3f7a3a, flatShading: true });
    const T = new THREE.InstancedMesh(trunkGeo, trunkMat, n), C = new THREE.InstancedMesh(crownGeo, crownMat, kind === 'cactus' ? n * 2 : n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
    let ci = 0;
    pts.forEach((pt, i) => {
      const y = game.world.ground(pt.x, pt.z), sc = pt.s || 1;
      if (kind === 'cactus') {
        m.compose(p.set(pt.x, y + 1.8 * sc, pt.z), q.set(0, 0, 0, 1), s.set(sc, sc, sc)); T.setMatrixAt(i, m);
        for (const sd of [1, -1]) {
          q.setFromAxisAngle(Y, pt.r || 0);
          const off = new THREE.Vector3(sd * 0.75 * sc, (1.7 + (sd > 0 ? 0.3 : 0)) * sc, 0).applyQuaternion(q);
          m.compose(p.set(pt.x + off.x, y + off.y, pt.z + off.z), q, s.set(sc, sc, sc)); C.setMatrixAt(ci++, m);
        }
        game.world.addStatic({ x: pt.x, z: pt.z, r: 0.35 * sc, y0: y, y1: y + 3.6 * sc, kind: 'tree' });
      } else {
        m.compose(p.set(pt.x, y + 1.2 * sc, pt.z), q.set(0, 0, 0, 1), s.set(sc, sc, sc)); T.setMatrixAt(i, m);
        const cy = kind === 'pine' ? 4.4 : 3.6;
        m.compose(p.set(pt.x, y + cy * sc, pt.z), q.setFromAxisAngle(Y, i * 1.7), s.set(sc, sc * (kind === 'pine' ? 1.1 : 0.95), sc)); C.setMatrixAt(ci++, m);
        game.world.addStatic({ x: pt.x, z: pt.z, r: 0.3 * sc, y0: y, y1: y + 6.5 * sc, kind: 'tree' });
      }
    });
    C.count = ci;
    T.castShadow = C.castShadow = game.quality > 1;
    T.frustumCulled = C.frustumCulled = false;
    game.mapGroup.add(T, C);
  }

  // instanced poles (lamps, sign posts) with statics
  function instPoles(game, pts, r, h, color) {
    if (!pts.length) return;
    const geo = new THREE.CylinderGeometry(r, r * 1.15, h, 8);
    const I = new THREE.InstancedMesh(geo, stdMat({ color: color || 0x6b7077, metalness: 0.5, roughness: 0.45 }), pts.length);
    const lampGeo = new THREE.BoxGeometry(0.35, 0.18, 1.3);
    const L = new THREE.InstancedMesh(lampGeo, stdMat({ color: 0x40454c, emissive: 0xfff2c8, emissiveIntensity: 0.25 }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    pts.forEach((pt, i) => {
      const y = game.world.ground(pt.x, pt.z);
      m.compose(p.set(pt.x, y + h / 2, pt.z), q.set(0, 0, 0, 1), s); I.setMatrixAt(i, m);
      q.setFromAxisAngle(Y, pt.yaw || 0);
      const off = new THREE.Vector3(0, 0, 0.6).applyQuaternion(q);
      m.compose(p.set(pt.x + off.x, y + h - 0.1, pt.z + off.z), q, s); L.setMatrixAt(i, m);
      game.world.addStatic({ x: pt.x, z: pt.z, r: r + 0.02, y0: y, y1: y + h, kind: 'pole' });
    });
    I.castShadow = game.quality > 1;
    I.frustumCulled = L.frustumCulled = false;
    game.mapGroup.add(I, L);
  }

  // a ramp mesh: rises from 0 to h over z0→z1 (or falls if flip), width w, centred on x; optional yaw about (x,zc)
  function rampMesh(game, x, z0, z1, w, h, flip, y0, mat) {
    const g = new THREE.BufferGeometry();
    const zA = flip ? z1 : z0, zB = flip ? z0 : z1;
    const v = [-w / 2, 0, zA, w / 2, 0, zA, w / 2, h, zB, -w / 2, h, zB, -w / 2, 0, zB, w / 2, 0, zB];
    const idx = flip ? [0, 2, 1, 0, 3, 2, 2, 5, 1, 0, 4, 3, 3, 4, 5, 3, 5, 2] : [0, 1, 2, 0, 2, 3, 1, 5, 2, 0, 3, 4, 3, 5, 4, 3, 2, 5];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.position.set(x, y0 || 0, 0); m.castShadow = m.receiveShadow = game.quality > 0;
    game.mapGroup.add(m);
    return m;
  }
  // ramp height contribution helper used by height functions (same shape as rampMesh)
  function rampH(x, z, cx, z0, z1, w, h, flip) {
    if (Math.abs(x - cx) > w / 2 || z < z0 || z > z1) return 0;
    const t = (z - z0) / (z1 - z0);
    return h * (flip ? 1 - t : t);
  }

  // road ribbon following a polyline (array of {x,z}), lifted over the terrain
  function roadRibbon(game, pts, width, heightFn, lift) {
    const T = textures();
    const pos = [], uv = [], idx = [];
    let len = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const nx = dz, nz = -dx;
      if (i > 0) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      for (const sd of [-1, 1]) {
        const x = pts[i].x + nx * sd * width / 2, z = pts[i].z + nz * sd * width / 2;
        pos.push(x, heightFn(x, z) + (lift || 0.05), z);
        uv.push(sd < 0 ? 0 : 1, len / 6);
      }
      if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const t = T.asphalt.clone(); t.needsUpdate = true; t.repeat.set(1, 1);
    const mat = stdMat({ map: t, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(g, mat); m.receiveShadow = game.quality > 0;
    game.mapGroup.add(m);
    // centre dashes
    const pos2 = [], uv2 = [], idx2 = []; len = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if (i > 0) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      for (const sd of [-1, 1]) { const x = pts[i].x + dz * sd * 0.1, z = pts[i].z - dx * sd * 0.1; pos2.push(x, heightFn(x, z) + (lift || 0.05) + 0.02, z); uv2.push(sd < 0 ? 0 : 1, len / 7); }
      if (i > 0) { const k = i * 2; idx2.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv2, 2)); g2.setIndex(idx2);
    const dt = tex2().dash.clone(); dt.needsUpdate = true;
    game.mapGroup.add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ map: dt, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })));
    return m;
  }

  function flatLine(game, x, z, len, alongX, mat, w) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(w || 0.2, len), mat);
    l.rotation.x = -Math.PI / 2; if (alongX) l.rotation.z = Math.PI / 2;
    l.position.set(x, 0.014, z); game.mapGroup.add(l);
    return l;
  }

  // ============ CITY ============
  const ROADS = [-180, -120, -60, 0, 60, 120, 180];
  const BLOCKS = [-150, -90, -30, 30, 90, 150];
  const city = {
    id: 'city', name: '도심 거리', desc: '빌딩 숲 사이 교차로. 신호 없는 차들과 주차된 차가 가득해요',
    sky: [0x86b6e2, 0xe9e4da], fog: [0xd9dbd8, 110, 430],
    height(x, z) { const e = Math.max(Math.abs(x), Math.abs(z)); return e > 205 ? (e - 205) * 0.6 : 0; },
    spawn: { pos: [-63.5, -170], yaw: 0 },
    build(game) {
      const T = textures(), X = tex2(), R = rng(7);
      const asp = T.asphalt.clone(); asp.needsUpdate = true; asp.repeat.set(90, 90);
      const g = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), stdMat({ map: asp, roughness: 0.88 }));
      g.rotation.x = -Math.PI / 2; g.receiveShadow = game.quality > 0; game.mapGroup.add(g);
      // sidewalks (one merged, visual only)
      const walks = [], blds = [], park = [];
      const pal = [[0.95, 0.93, 0.88], [0.86, 0.8, 0.72], [0.72, 0.76, 0.82], [0.9, 0.78, 0.66], [0.78, 0.84, 0.8], [0.98, 0.9, 0.82], [0.66, 0.68, 0.72]];
      const parkBlocks = new Set(['-30,30', '90,-90']), lotBlock = '-90,-90', plaza = '30,-150';
      for (const bx of BLOCKS) for (const bz of BLOCKS) {
        const key = bx + ',' + bz;
        walks.push({ x: bx, y: 0, z: bz, w: 44, h: 0.08, d: 44, c: parkBlocks.has(key) ? [0.55, 0.75, 0.45] : [0.78, 0.78, 0.76], win: false });
        if (parkBlocks.has(key)) { for (let i = 0; i < 9; i++) park.push({ x: bx - 15 + (i % 3) * 15 + (R() - 0.5) * 4, z: bz - 15 + Math.floor(i / 3) * 15 + (R() - 0.5) * 4, s: 0.9 + R() * 0.5 }); continue; }
        if (key === lotBlock || key === plaza) continue;
        const pat = R();
        const lots = pat < 0.3 ? [[0, 0, 36, 36]] : pat < 0.65 ? [[-9.5, 0, 17, 36], [9.5, 0, 17, 36]] : [[-9.5, -9.5, 17, 17], [9.5, -9.5, 17, 17], [-9.5, 9.5, 17, 17], [9.5, 9.5, 17, 17]];
        for (const [ox, oz, w, d] of lots) {
          const tall = 8 + Math.floor(R() * (Math.abs(bx) + Math.abs(bz) < 120 ? 40 : 22));
          blds.push({ x: bx + ox, y: 0, z: bz + oz, w, h: tall, d, c: pal[(R() * pal.length) | 0] });
        }
      }
      const walkMat = stdMat({ vertexColors: true, roughness: 0.95 });
      boxBatch(game, walks, walkMat, false);
      // perimeter wall of buildings
      for (const s of [-1, 1]) {
        for (let i = -4; i <= 4; i++) {
          blds.push({ x: s * 197, y: 0, z: i * 44, w: 14, h: 18 + ((i * 7 + 9) % 5) * 6, d: 44, c: pal[(i + 9) % pal.length] });
          blds.push({ x: i * 44, y: 0, z: s * 197, w: 44, h: 18 + ((i * 5 + 3) % 5) * 6, d: 14, c: pal[(i + 12) % pal.length] });
        }
      }
      const bmat = stdMat({ map: X.window, vertexColors: true, roughness: 0.75 });
      boxBatch(game, blds, bmat, true, 'building');
      // road markings
      const dm = X.dash.clone(); dm.needsUpdate = true; dm.repeat.set(1, 376 / 7);
      const dashMat = new THREE.MeshBasicMaterial({ map: dm, transparent: true });
      const yel = new THREE.MeshBasicMaterial({ color: 0xe8b923 });
      for (const r of ROADS) {
        if (r === 0 || r === 120) { for (const sx of [-0.18, 0.18]) flatLine(game, r + sx, 0, 376, false, yel, 0.14); for (const sx of [-3.8, 3.8]) flatLine(game, r + sx, 0, 376, false, dashMat, 0.15); }
        else flatLine(game, r, 0, 376, false, dashMat, 0.16);
        flatLine(game, 0, r, 376, true, dashMat, 0.16);
      }
      // lamp posts
      const lamps = [];
      for (const r of ROADS) for (let t = -170; t <= 170; t += 40) {
        if (ROADS.some(q => Math.abs(q - t) < 10)) continue;
        lamps.push({ x: r + 7.6, z: t, yaw: -Math.PI / 2 }); lamps.push({ x: t, z: r - 7.6, yaw: 0 });
      }
      instPoles(game, lamps, 0.13, 6.5);
      instTrees(game, park, 'round');
      // parking lot block with parked cars
      game.parkedSpots = [];
      const [lx, lz] = lotBlock.split(',').map(Number);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
      for (let i = 0; i < 6; i++) {
        game.parkedSpots.push({ x: lx - 15 + i * 6, z: lz - 9, yaw: 0 });
        flatLine(game, lx - 18 + i * 6, lz - 9, 5.5, false, lineMat, 0.12);
      }
      // a few kerbside parked cars along the spawn avenue
      for (const z of [-140, -100, -40, 20]) game.parkedSpots.push({ x: -54.5, z, yaw: Math.PI });
      // plaza props: cones, barrels, crates and water barriers
      const [px, pz] = plaza.split(',').map(Number);
      for (let i = 0; i < 12; i++) addProp(game, 'barrel', px - 4 + (i % 4) * 0.75, pz - 6 + Math.floor(i / 4) * 0.75);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r; c++) for (let k = 0; k < 2; k++) addProp(game, 'crate', px + 6 + c * 1.05 + r * 0.52, pz + 4 + k * 1.05, 0, r);
      for (let i = 0; i < 8; i++) addProp(game, 'cone', px - 12 + i * 3, pz + 12);
      // road works at an intersection
      for (let i = 0; i < 6; i++) addProp(game, 'water', -60 + (i - 2.5) * 2, 60, 0);
      for (let i = 0; i < 8; i++) addProp(game, 'cone', 55 + i * 1.2, -60 + (i % 2) * 2);
      game.trafficLanes = [
        { x: -2.2, dir: 1, wrap: 172 }, { x: -5.6, dir: 1, wrap: 172 }, { x: 2.2, dir: -1, wrap: 172 }, { x: 5.6, dir: -1, wrap: 172 },
        { x: 117.8, dir: 1, wrap: 172 }, { x: 122.2, dir: -1, wrap: 172 },
        { x: -2.2, dir: 1, wrap: 172, ax: 'x', at: 60 }, { x: 2.2, dir: -1, wrap: 172, ax: 'x', at: 60 }
      ];
    }
  };

  // ============ MOUNTAIN ROAD ============
  const SP = []; // spiral road polyline
  (function () {
    const th0 = -Math.PI / 2, turns = 3 * Math.PI, N = 260;
    for (let i = 0; i <= N; i++) {
      const t = i / N, th = th0 + t * turns, r = 232 - 172 * t;
      SP.push({ x: r * Math.cos(th), z: r * Math.sin(th), r, t });
    }
    SP.push({ x: SP[N].x * 0.6, z: SP[N].z * 0.6, r: 36, t: 1 });
  })();
  const mtnBase = r => 3 + 70 * smooth((250 - r) / 190);
  function nearestSpiral(x, z) {
    let best = 1e9, bi = 0, bu = 0;
    for (let i = 0; i < SP.length - 1; i++) {
      const a = SP[i], b = SP[i + 1];
      const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz;
      let u = ((x - a.x) * vx + (z - a.z) * vz) / l2; u = Math.max(0, Math.min(1, u));
      const dx = a.x + vx * u - x, dz = a.z + vz * u - z, d = dx * dx + dz * dz;
      if (d < best) { best = d; bi = i; bu = u; }
    }
    const a = SP[bi], b = SP[bi + 1];
    return { d: Math.sqrt(best), r: a.r + (b.r - a.r) * bu, i: bi, u: bu };
  }
  const mountainSlow = (x, z) => {
    const r = Math.hypot(x, z);
    let base = mtnBase(r) + Math.sin(x * 0.05) * Math.cos(z * 0.043) * 2.2 * smooth((r - 60) / 30);
    if (r < 60) base = mtnBase(60);
    // summit kicker toward -z, then a cliff and a valley below it
    if (Math.abs(x) < 5 && z < -34 && z > -56) base += (-z - 34) / 22 * 4.2;
    if (z < -57 && Math.abs(x) < 34) base -= 20 * smooth((-z - 57) / 5) * (1 - smooth((-z - 92) / 14)) * (1 - smooth((Math.abs(x) - 20) / 14));
    const n = nearestSpiral(x, z);
    const roadH = mtnBase(Math.max(60, n.r));
    const w = smooth((n.d - 5.5) / 9);
    let h = roadH * (1 - w) + base * w;
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > 280) h += (e - 280) * 0.8;
    return h;
  };
  const mountainH = cachedHeight(mountainSlow, 300, 2);
  const mountain = {
    id: 'mountain', name: '산길', desc: '산을 빙글빙글 오르는 좁은 도로. 정상에서 뛰어내릴 수 있어요',
    sky: [0x6aa4d8, 0xe6eef2], fog: [0xd7e2ea, 130, 520],
    height: mountainH,
    spawn: { pos: [SP[2].x, SP[2].z], yaw: Math.atan2(SP[4].x - SP[2].x, SP[4].z - SP[2].z) },
    build(game) {
      const T = textures(), R = rng(11);
      H.heightMesh(game, mountainH, 600, game.quality === 0 ? 150 : 220, T.grass, 110, (x, z, h) => {
        const n = h > 55 ? [0.85, 0.85, 0.8] : [1, 1, 1];
        return n;
      });
      roadRibbon(game, SP, 8, mountainH, 0.06);
      // guardrails on the outer edge of the spiral
      const rail = stdMat({ color: 0xb8bec6, metalness: 0.6, roughness: 0.35 });
      const rails = [];
      for (let i = 4; i < SP.length - 3; i += 2) {
        const a = SP[i], b = SP[i + 2] || SP[i + 1];
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, rr = Math.hypot(mx, mz) || 1;
        const ox = mx / rr * 4.6, oz = mz / rr * 4.6;
        const x = mx + ox, z = mz + oz, len = Math.hypot(b.x - a.x, b.z - a.z);
        const y = Math.min(mountainH(a.x + ox, a.z + oz), mountainH(b.x + ox, b.z + oz));
        const yaw = Math.atan2(b.x - a.x, b.z - a.z);
        const hTop = Math.max(mountainH(a.x + ox, a.z + oz), mountainH(b.x + ox, b.z + oz)) + 0.75;
        rails.push({ x, y: hTop - 0.42, z, w: 0.14, h: 0.32, d: len + 0.2, yaw, c: [0.75, 0.78, 0.82], win: false });
        game.world.addStatic({ x, z, w: 0.3, d: len, yaw, y0: y - 0.3, y1: hTop, kind: 'rail', friction: 0.35 });
      }
      boxBatch(game, rails, stdMat({ vertexColors: true, metalness: 0.5, roughness: 0.4 }), false);
      // trees away from the road
      const trees = [];
      for (let i = 0; i < 260 && trees.length < (game.quality === 0 ? 110 : 170); i++) {
        const a = R() * 6.28, r = 70 + R() * 200, x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (nearestSpiral(x, z).d < 10) continue;
        trees.push({ x, z, s: 0.9 + R() * 0.7 });
      }
      instTrees(game, trees, 'pine');
      // summit: hazard stripe on the kicker, cone ring
      const top = mountainH(0, -55.4);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.6), stdMat({ map: T.hazard })); st.rotation.x = -Math.PI / 2; st.position.set(0, top + 0.03, -55.4); game.mapGroup.add(st);
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; addProp(game, 'cone', Math.cos(a) * 16 + 22, Math.sin(a) * 16 + 4); }
      for (let i = 0; i < 8; i++) addProp(game, 'tire', SP[60].x + (i % 4) * 1.0, SP[60].z + Math.floor(i / 4) * 1.0);
      for (let i = 0; i < 6; i++) addProp(game, 'barrel', SP[130].x + (i % 3) * 0.7, SP[130].z + Math.floor(i / 3) * 0.7);
      game.parkedSpots = [{ x: -8, z: -14, yaw: 0.4 }, { x: 8, z: -18, yaw: -0.3 }];
    }
  };

  // ============ DESERT ============
  const desertSlow = (x, z) => {
    let h = Math.sin(x * 0.018 + 1.3) * 3.2 + Math.cos(z * 0.022) * 2.6 + Math.sin((x - z) * 0.045) * 1.2;
    // flat salt pan around the start
    h *= smooth((Math.hypot(x + 20, z + 90) - 45) / 50);
    // dune jumps in a row
    for (const [cx, cz] of [[60, -40], [60, 10], [60, 60]]) { const d = Math.hypot(x - cx, (z - cz) * 1.6); if (d < 18) h = Math.max(h, 5.5 * (1 - d / 18) * (z < cz ? 1 : 0.55)); }
    // big ramp on the salt pan
    h = Math.max(h, rampH(x, z, -20, -70, -45, 10, 4.2));
    if (Math.abs(x + 20) < 5 && z >= -45 && z < -43.5) h = Math.max(h, 4.2 * (1 - (z + 45) / 1.5));
    // mesas
    for (const [cx, cz, r, ht] of [[-120, 80, 26, 30], [140, 140, 34, 38], [-150, -150, 22, 26]]) { const d = Math.hypot(x - cx, z - cz); if (d < r + 3) h = Math.max(h, d < r ? ht : ht * (1 - (d - r) / 3)); }
    // mesa ramp up the first mesa (from the south-east)
    { const px = x + 120, pz = z - 80; if (Math.abs(px) < 6 && pz < -20 && pz > -120) h = Math.max(h, 30 * smooth((pz + 120) / 100) * (1 - smooth((Math.abs(px) - 4) / 2))); }
    const e = Math.max(Math.abs(x), Math.abs(z)); if (e > 255) h += (e - 255) * 0.9;
    return h;
  };
  const desertH = cachedHeight(desertSlow, 300, 2);
  const desert = {
    id: 'desert', name: '사막', desc: '모래 언덕 점프, 바위 고원, 넓은 소금 평원',
    sky: [0x5ea1df, 0xf3dcb4], fog: [0xf0dcbb, 150, 600],
    height: desertH,
    spawn: { pos: [-20, -120], yaw: 0 },
    build(game) {
      const T = textures(), X = tex2(), R = rng(21);
      H.heightMesh(game, desertH, 600, game.quality === 0 ? 150 : 220, X.sand, 90, (x, z, h) => {
        if (h > 12) return [0.85, 0.55, 0.38];
        const pan = 1 - smooth((Math.hypot(x + 20, z + 90) - 40) / 30);
        return [1 - pan * 0.05, 1 - pan * 0.02, 1 + pan * 0.08];
      });
      const st = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.6), stdMat({ map: T.hazard })); st.rotation.x = -Math.PI / 2; st.position.set(-20, 4.23, -45.3); game.mapGroup.add(st);
      const cacti = [];
      for (let i = 0; i < 160 && cacti.length < 70; i++) {
        const x = (R() - 0.5) * 480, z = (R() - 0.5) * 480;
        if (Math.hypot(x + 20, z + 90) < 50 || desertH(x, z) > 8 || Math.abs(x - 60) < 22) continue;
        cacti.push({ x, z, s: 0.8 + R() * 0.6, r: R() * 6.28 });
      }
      instTrees(game, cacti, 'cactus');
      // rocks
      const rocks = [];
      for (let i = 0; i < 40; i++) {
        const x = (R() - 0.5) * 460, z = (R() - 0.5) * 460; if (Math.hypot(x + 20, z + 90) < 55 || Math.abs(x - 60) < 22) continue;
        const s = 1 + R() * 2.5; rocks.push({ x, y: desertH(x, z) - 0.3, z, w: s * 1.4, h: s, d: s * 1.2, yaw: R() * 3, c: [0.72, 0.45, 0.3], win: false });
      }
      boxBatch(game, rocks, stdMat({ map: X.rock, vertexColors: true, flatShading: true }), true, 'rock');
      // old shed + barrels on the pan
      addBox(game, 20, 0, -100, 10, 4, 7, stdMat({ color: 0x9b8366 }));
      for (let i = 0; i < 10; i++) addProp(game, 'barrel', 12 + (i % 5) * 0.75, -92 + Math.floor(i / 5) * 0.75);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - r; c++) addProp(game, 'crate', -40 + c * 1.05 + r * 0.52, -110, 0, r);
      for (let i = 0; i < 12; i++) addProp(game, 'tire', 0 + (i % 6) * 1.0, -60 + Math.floor(i / 6) * 1.0);
      game.parkedSpots = [{ x: -5, z: -20, yaw: Math.PI / 2 }, { x: -5, z: -12, yaw: Math.PI / 2 }, { x: -5, z: -4, yaw: Math.PI / 2 }];
    }
  };

  // ============ SNOW FIELD ============
  const LAKE = { x: 40, z: 40, r: 55 };
  const snowSlow = (x, z) => {
    let h = Math.sin(x * 0.02) * 5 + Math.cos(z * 0.016 + 0.7) * 6 + Math.sin((x + z) * 0.04) * 1.6;
    h *= smooth((Math.hypot(x + 60, z + 110) - 30) / 50);
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
    if (dl < LAKE.r + 25) h = h * smooth((dl - LAKE.r) / 25) - 0.4 * (1 - smooth((dl - LAKE.r) / 6));
    if (dl < LAKE.r) h = -0.4;
    // ski jump hill west of the lake: drive up from the west, fly off the kicker onto the ice
    if (x > -225 && x < -36.5) {
      let hs = x < -130 ? 24 * smooth((x + 225) / 95) : 24 * smooth((-x - 40) / 90);
      if (x > -54 && x < -38) hs += 2.4 * (x + 54) / 16;
      else if (x >= -38) hs += 2.4 * (1 - (x + 38) / 1.5);
      const w = smooth((Math.abs(z - 40) - 10) / 14);
      if (hs > h) h = hs * (1 - w) + h * w;
    }
    const e = Math.max(Math.abs(x), Math.abs(z)); if (e > 255) h += (e - 255) * 0.9;
    return h;
  };
  const snowH = cachedHeight(snowSlow, 300, 2);
  const snow = {
    id: 'snow', name: '설원', desc: '미끄러운 눈길과 꽁꽁 언 호수, 스키 점프대',
    sky: [0x9fbfdc, 0xf2f5f8], fog: [0xe9eef3, 100, 430],
    height: snowH,
    spawn: { pos: [-60, -120], yaw: 0.25 },
    friction: 0.62,
    frictionAt(x, z) { return Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r ? 0.22 : 0.62; },
    build(game) {
      const X = tex2(), R = rng(31), T = textures();
      H.heightMesh(game, snowH, 600, game.quality === 0 ? 150 : 220, X.snow, 80, (x, z) => (Math.abs(z - 40) < 10 && x < -36 && x > -225) ? [0.8, 0.85, 0.93] : [1, 1, 1]);
      const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r, 48), stdMat({ map: X.ice, roughness: 0.15, metalness: 0.1 }));
      ice.rotation.x = -Math.PI / 2; ice.position.set(LAKE.x, -0.37, LAKE.z); ice.receiveShadow = game.quality > 0; game.mapGroup.add(ice);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 20), stdMat({ map: T.hazard })); st.rotation.x = -Math.PI / 2; st.position.set(-38.2, snowH(-38.2, 40) + 0.05, 40); game.mapGroup.add(st);
      const pines = [];
      for (let i = 0; i < 300 && pines.length < (game.quality === 0 ? 110 : 170); i++) {
        const x = (R() - 0.5) * 480, z = (R() - 0.5) * 480;
        if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 6 || Math.hypot(x + 60, z + 110) < 35 || (Math.abs(z - 40) < 18 && x < -30 && x > -235)) continue;
        pines.push({ x, z, s: 0.9 + R() * 0.7 });
      }
      instTrees(game, pines, 'pine');
      // cabins
      const wood = stdMat({ color: 0x7a4f2e });
      for (const [x, z] of [[-110, -150], [-20, -150], [120, -60]]) {
        addBox(game, x, snowH(x, z) - 0.2, z, 8, 4, 6, wood);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.4, 4), stdMat({ color: 0xf4f7fb })); roof.rotation.y = Math.PI / 4; roof.position.set(x, snowH(x, z) + 5, z); roof.scale.z = 0.8; game.mapGroup.add(roof);
      }
      // snowmen-ish barrels and cones on the ice
      for (let i = 0; i < 16; i++) addProp(game, 'cone', LAKE.x - 20 + (i % 8) * 5, LAKE.z - 10 + Math.floor(i / 8) * 20);
      for (let i = 0; i < 8; i++) addProp(game, 'barrel', LAKE.x + (i % 4) * 0.7, LAKE.z + Math.floor(i / 4) * 0.7);
      game.parkedSpots = [{ x: LAKE.x + 20, z: LAKE.z + 5, yaw: 0.7 }, { x: LAKE.x - 15, z: LAKE.z + 15, yaw: 2.2 }];
    }
  };

  // ============ CRASH ARENA ============
  const AR = { a: 70, b: 46 };
  const arena = {
    id: 'arena', name: '충돌 경기장', desc: '벽으로 둘러싸인 흙 경기장. 데몰리션 더비 전용',
    sky: [0x23324d, 0x9a7f6a], fog: [0x6a5d58, 120, 380],
    height(x, z) {
      let h = 0;
      h = Math.max(h, rampH(x, z, 0, -8, 4, 7, 1.6), rampH(x, z, 0, 4, 10, 7, 1.6, true));
      const e = Math.hypot(x / AR.a, z / AR.b);
      if (e > 1.12) h += (e - 1.12) * 40;
      return h;
    },
    spawn: { pos: [0, -AR.b + 8], yaw: 0 },
    build(game) {
      const T = textures(), X = tex2();
      const dirt = T.dirt.clone(); dirt.needsUpdate = true; dirt.repeat.set(30, 30);
      const fl = new THREE.Mesh(new THREE.CircleGeometry(1, 64), stdMat({ map: dirt }));
      fl.scale.set(AR.a + 6, AR.b + 6, 1); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = game.quality > 0; game.mapGroup.add(fl);
      const out = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), stdMat({ color: 0x4a4a44 })); out.rotation.x = -Math.PI / 2; out.position.y = -0.05; game.mapGroup.add(out);
      // wall ring: concrete blocks with tyre bumpers
      const segs = 48, walls = [], stands = [];
      for (let i = 0; i < segs; i++) {
        const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2;
        const x0 = Math.cos(a0) * AR.a, z0 = Math.sin(a0) * AR.b, x1 = Math.cos(a1) * AR.a, z1 = Math.sin(a1) * AR.b;
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, len = Math.hypot(x1 - x0, z1 - z0) + 0.3, yaw = Math.atan2(x1 - x0, z1 - z0);
        const n = Math.hypot(mx / (AR.a * AR.a), mz / (AR.b * AR.b)); const nx = mx / (AR.a * AR.a) / n, nz = mz / (AR.b * AR.b) / n;
        walls.push({ x: mx + nx * 0.6, y: 0, z: mz + nz * 0.6, w: 1.2, h: 1.6, d: len, yaw, c: i % 2 ? [0.95, 0.76, 0.1] : [0.15, 0.15, 0.15], win: false, kind: 'barrier' });
        stands.push({ x: mx + nx * 9, y: 0, z: mz + nz * 9, w: 12, h: 6, d: len + 0.6, yaw, c: [0.42, 0.45, 0.5], win: false });
      }
      boxBatch(game, walls, stdMat({ vertexColors: true, roughness: 0.7 }), true, 'barrier');
      boxBatch(game, stands, stdMat({ vertexColors: true, roughness: 0.9 }), false);
      // crowd strip on the stands
      const crowd = X.crowd.clone(); crowd.needsUpdate = true; crowd.repeat.set(16, 1);
      const cg = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
      const cm = new THREE.Mesh(cg, stdMat({ map: crowd, side: THREE.BackSide, roughness: 1 }));
      cm.scale.set(AR.a + 7, 4, AR.b + 7); cm.position.y = 6.5; game.mapGroup.add(cm);
      // floodlights
      instPoles(game, [[AR.a + 14, 0], [-AR.a - 14, 0], [0, AR.b + 14], [0, -AR.b - 14]].map(([x, z]) => ({ x, z, yaw: Math.atan2(-x, -z) })), 0.4, 22, 0x555a60);
      // centre mound
      const mound = stdMat({ color: 0x9a8160, roughness: 0.9 });
      rampMesh(game, 0, -8, 4, 7, 1.6, false, 0, mound);
      rampMesh(game, 0, 4, 10, 7, 1.6, true, 0, mound);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.5), stdMat({ map: T.hazard })); st.rotation.x = -Math.PI / 2; st.position.set(0, 1.62, 3.75); game.mapGroup.add(st);
      for (let i = 0; i < 10; i++) addProp(game, 'tire', -30 + (i % 5), 15 + Math.floor(i / 5));
      for (let i = 0; i < 8; i++) addProp(game, 'barrel', 30 + (i % 4) * 0.7, -15 + Math.floor(i / 4) * 0.7);
      game.parkedSpots = [];
    }
  };

  // ============ STUNT PARK ============
  const STUNT_RAMPS = [
    // x, z0, z1, w, h, flip
    [0, -60, -38, 10, 4.5], [0, -38, -37, 10, 4.5, true],          // bus jump kicker
    [0, 2, 14, 10, 3.2, true], [0, -8, 2, 10, 3.2],                 // landing
    [-60, -40, -15, 8, 3.0], [-60, -15, -14, 8, 3.0, true],         // small kicker
    [-60, -2, 10, 8, 2.6, true], [-60, -10, -2, 8, 2.6],
    [60, -50, -20, 9, 7.0], [60, -20, -19, 9, 7.0, true],           // mega kicker
    [60, 30, 60, 12, 5.5, true], [60, 18, 30, 12, 5.5]
  ];
  const stuntH = (x, z) => {
    let h = 0;
    for (const r of STUNT_RAMPS) h = Math.max(h, rampH(x, z, r[0], r[1], r[2], r[3], r[4], r[5]));
    // quarter pipes along the north wall
    if (z > 120) h = Math.max(h, (z - 120) * (z - 120) * 0.025);
    // rollover log
    if (Math.abs(x + 110) < 0.8 && z > -40 && z < 40) h = Math.max(h, Math.sqrt(0.64 - (x + 110) * (x + 110)));
    // banked corners
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > 150) h = Math.max(h, (e - 150) * 0.7);
    return h;
  };
  const stunt = {
    id: 'stunt', name: '스턴트 공원', desc: '버스 뛰어넘기, 초대형 점프대, 하프파이프',
    sky: [0x7cc0f0, 0xfbe7c6], fog: [0xf4e3c8, 140, 520],
    height: stuntH,
    spawn: { pos: [0, -120], yaw: 0 },
    build(game) {
      const T = textures();
      H.groundPlane(game, 600, T.concrete, 100);
      const rmat = stdMat({ color: 0xd9cfbd, roughness: 0.8 }), hz = stdMat({ map: T.hazard });
      for (const r of STUNT_RAMPS) if (r[2] - r[1] > 2) {
        rampMesh(game, r[0], r[1], r[2], r[3], r[4], r[5], 0, rmat);
        const st = new THREE.Mesh(new THREE.PlaneGeometry(r[3], 0.5), hz); st.rotation.x = -Math.PI / 2;
        st.position.set(r[0], r[4] + 0.02, r[5] ? r[1] + 0.25 : r[2] - 0.25); game.mapGroup.add(st);
      }
      // quarter pipe mesh
      const qg = new THREE.PlaneGeometry(300, 40, 1, 20); qg.rotateX(-Math.PI / 2);
      const P = qg.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i) + 140; P.setZ(i, z); P.setY(i, stuntH(0, z)); }
      qg.computeVertexNormals();
      const qm = new THREE.Mesh(qg, stdMat({ color: 0xb9c3cc, roughness: 0.7 })); qm.receiveShadow = game.quality > 0; game.mapGroup.add(qm);
      // banked edge visuals for the other three sides
      for (const [rx, rz, ry] of [[0, -165, 0], [165, 0, Math.PI / 2], [-165, 0, -Math.PI / 2]]) {
        const bg = new THREE.PlaneGeometry(330, 30, 1, 1); bg.rotateX(-Math.PI / 2); bg.rotateY(ry); bg.translate(rx, 0, rz);
        const BP = bg.attributes.position; for (let i = 0; i < BP.count; i++) BP.setY(i, stuntH(BP.getX(i) * 0.999, BP.getZ(i) * 0.999));
        bg.computeVertexNormals();
        game.mapGroup.add(new THREE.Mesh(bg, stdMat({ color: 0xa9b0b6, side: THREE.DoubleSide })));
      }
      // rollover log
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 80, 12, 1, false, Math.PI / 2, Math.PI), stdMat({ map: T.hazard }));
      log.rotation.x = Math.PI / 2; log.position.set(-110, 0, 0); game.mapGroup.add(log);
      // flags and cones
      for (let i = 0; i < 20; i++) addProp(game, 'cone', -30 + (i % 10) * 6, 60 + Math.floor(i / 10) * 8);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4 - r; c++) for (let k = 0; k < 2; k++) addProp(game, 'crate', 100 + c * 1.05 + r * 0.52, -80 + k * 1.05, 0, r);
      for (let i = 0; i < 12; i++) addProp(game, 'tire', -100 + (i % 6), 80 + Math.floor(i / 6));
      // the buses you jump over
      game.parkedSpots = [];
      for (let i = 0; i < 3; i++) game.parkedSpots.push({ x: 0, z: -30 + i * 3.4, yaw: Math.PI / 2, car: 'bus' });
      instPoles(game, [[-150, -150], [150, -150], [-150, 150], [150, 150], [0, -150]].map(([x, z]) => ({ x, z })), 0.3, 16);
    }
  };

  for (const m of [city, mountain, desert, snow, arena, stunt]) {
    m.terrain = makeTerrain(m.height, m.friction || (m.id === 'desert' ? 0.82 : 0.95));
    if (m.frictionAt) m.terrain.frictionAt = m.frictionAt;
    CW.MAPS.push(m);
  }
  CW.ARENA = AR;
  CW.paths = { mountain: SP };
})(typeof window !== 'undefined' ? window : globalThis);

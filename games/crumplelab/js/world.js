/* 찌그럭 랩 — maps: terrain, scenery, obstacles, props */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3;
  const { Body } = root.CrashPhys;

  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  function makeTerrain(heightFn, friction) {
    return {
      height: heightFn,
      friction: friction || 0.95,
      normal(x, z, out) {
        const e = 0.08;
        const hx = heightFn(x + e, z) - heightFn(x - e, z), hz = heightFn(x, z + e) - heightFn(x, z - e);
        return out.set(-hx, 2 * e, -hz).normalize();
      },
      maxNear(x, z, r) {
        return Math.max(heightFn(x, z), heightFn(x + r, z), heightFn(x - r, z), heightFn(x, z + r), heightFn(x, z - r));
      }
    };
  }

  // ---- procedural textures ----
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (repeat) t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 4;
    return t;
  }
  function noise(g, w, h, base, amp, n) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = Math.floor((Math.random() - 0.5) * amp);
      g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
      const s = 1 + Math.random() * 3;
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }
  const TEX = {};
  function textures() {
    if (TEX.ok) return TEX;
    TEX.concrete = canvasTex(256, 256, (g, w, h) => {
      noise(g, w, h, '#9a9c9e', 60, 2600);
      g.strokeStyle = 'rgba(60,62,66,0.55)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
      g.strokeStyle = 'rgba(40,40,40,0.25)'; g.lineWidth = 1;
      for (let i = 0; i < 3; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    });
    TEX.asphalt = canvasTex(256, 256, (g, w, h) => noise(g, w, h, '#3b3d40', 50, 3200));
    TEX.grass = canvasTex(256, 256, (g, w, h) => {
      noise(g, w, h, '#5c8a3c', 70, 3000);
      for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${40 + Math.random() * 30},${90 + Math.random() * 60},30,0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 4); }
    });
    TEX.dirt = canvasTex(256, 256, (g, w, h) => noise(g, w, h, '#8a7350', 70, 3000));
    TEX.road = canvasTex(256, 512, (g, w, h) => {
      noise(g, w, h, '#36383b', 45, 4000);
      const lane = w / 24; // road texture spans 24m across
      g.fillStyle = '#e8e4d8';
      // edges
      g.fillRect(lane * 1.4, 0, lane * 0.18, h); g.fillRect(w - lane * 1.58, 0, lane * 0.18, h);
      // median yellow double
      g.fillStyle = '#e8b923'; g.fillRect(w / 2 - lane * 0.75, 0, lane * 0.12, h); g.fillRect(w / 2 + lane * 0.63, 0, lane * 0.12, h);
      // lane dashes
      g.fillStyle = '#e8e4d8';
      for (const x of [w / 2 - lane * 4.4, w / 2 + lane * 4.3]) for (let y = 0; y < h; y += h / 2) g.fillRect(x, y, lane * 0.13, h / 4);
    });
    TEX.hazard = canvasTex(128, 32, (g, w, h) => {
      g.fillStyle = '#f2c218'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b';
      for (let x = -h; x < w; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, h); g.lineTo(x + 12 + h, 0); g.lineTo(x + h, 0); g.fill(); }
    });
    TEX.markings = canvasTex(512, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(242,194,24,0.9)';
      g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
    });
    TEX.crate = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#b07a3e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6e4a22'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
      g.beginPath(); g.moveTo(4, 4); g.lineTo(w - 4, h - 4); g.stroke();
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(80,50,20,0.25)'; g.fillRect(0, i * 11, w, 1); }
    });
    TEX.ok = true;
    return TEX;
  }

  function stdMat(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.9, metalness: 0 }, o)); }

  // ---- shared scenery helpers ----
  function addBox(game, x, y, z, w, h, d, mat, yaw, opts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z); m.rotation.y = yaw || 0;
    m.castShadow = game.quality > 0; m.receiveShadow = game.quality > 0;
    game.mapGroup.add(m);
    if (!opts || opts.solid !== false) game.world.addStatic({ x, z, w, d, yaw: yaw || 0, y0: y, y1: y + h, kind: (opts && opts.kind) || 'wall', friction: 0.45 });
    return m;
  }
  function addPole(game, x, z, r, h, mat, kind) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat);
    m.position.set(x, game.world.ground(x, z) + h / 2, z); m.castShadow = game.quality > 0;
    game.mapGroup.add(m);
    const y0 = game.world.ground(x, z);
    game.world.addStatic({ x, z, r, y0, y1: y0 + h, kind: kind || 'pole' });
    return m;
  }
  function addTree(game, x, z, s) {
    s = s || 1;
    const y = game.world.ground(x, z);
    const trunk = new THREE.Mesh(game.shared.trunkGeo, game.shared.trunkMat);
    trunk.position.set(x, y + 1.2 * s, z); trunk.scale.setScalar(s); game.mapGroup.add(trunk);
    const crown = new THREE.Mesh(game.shared.crownGeo, game.shared.crownMat);
    crown.position.set(x, y + 3.6 * s, z); crown.scale.setScalar(s * (0.9 + Math.random() * 0.3)); crown.castShadow = game.quality > 1;
    game.mapGroup.add(crown);
    game.world.addStatic({ x, z, r: 0.3 * s, y0: y, y1: y + 6 * s, kind: 'tree' });
  }

  function groundPlane(game, size, tex, rep, y) {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rep, rep);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), stdMat({ map: t, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.y = y || 0; m.receiveShadow = game.quality > 0;
    game.mapGroup.add(m);
    return m;
  }

  function heightMesh(game, heightFn, size, seg, tex, rep, colorFn) {
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    const cols = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = heightFn(x, z);
      p.setY(i, h);
      const c = colorFn ? colorFn(x, z, h) : [1, 1, 1];
      cols.push(c[0], c[1], c[2]);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rep, rep);
    const m = new THREE.Mesh(g, stdMat({ map: t, vertexColors: true, roughness: 0.95 }));
    m.receiveShadow = game.quality > 0;
    game.mapGroup.add(m);
    return m;
  }

  // ---- props ----
  function addProp(game, type, x, z, yaw, yOff) {
    const S = game.shared;
    const defs = {
      cone: { size: [0.42, 0.72, 0.42], mass: 4, mesh: S.cone, rest: 0.3 },
      barrel: { size: [0.62, 0.9, 0.62], mass: 35, mesh: S.barrel, rest: 0.2 },
      crate: { size: [1, 1, 1], mass: 55, mesh: S.crate, rest: 0.15 },
      water: { size: [1.9, 0.85, 0.55], mass: 260, mesh: S.water, rest: 0.1 },
      tire: { size: [0.9, 0.36, 0.9], mass: 12, mesh: S.tirestack, rest: 0.5 }
    }[type];
    const y = game.world.ground(x, z) + defs.size[1] / 2 + 0.01 + (yOff || 0);
    const b = new Body({ kind: 'prop', mass: defs.mass, size: defs.size, pos: new V3(x, y, z), yaw: yaw || 0, restitution: defs.rest, friction: 0.55, angDamp: 0.15 });
    b.sleeping = true;
    game.world.add(b);
    const m = defs.mesh.clone();
    m.traverse(o => { o.castShadow = game.quality > 1; });
    game.mapGroup.add(m);
    const prop = { body: b, mesh: m, type, start: b.pos.clone(), knocked: false };
    game.props.push(prop);
    game.bodyMeshes.set(b.id, m);
    return prop;
  }

  // ---------------- maps ----------------
  const MAPS = [
    {
      id: 'yard', name: '충돌 시험장', desc: '벽, 기둥, 점프대, 전복 램프, 주차된 차가 있는 넓은 실험장',
      sky: [0x8ec5ef, 0xdfeef7], fog: [0xcfe3ee, 120, 520],
      height(x, z) {
        let h = 0;
        // kicker ramp lane x=80
        if (Math.abs(x - 80) < 4.5) {
          if (z > 10 && z < 30) h = Math.max(h, (z - 10) / 20 * 2.6);
          if (z >= 30 && z < 31.5) h = Math.max(h, 2.6 * (1 - (z - 30) / 1.5));
          // landing table: gentle up-slope, then long down-slope
          if (z > 36 && z <= 44) h = Math.max(h, (z - 36) / 8 * 2.2);
          if (z > 44 && z < 66) h = Math.max(h, (66 - z) / 22 * 2.2);
        }
        // corkscrew rollover ramp: only under the left wheels of a car in lane x=40
        if (x > 40.3 && x < 42.3) {
          if (z > 12 && z < 26) h = Math.max(h, (z - 12) / 14 * 2.1);
          if (z >= 26 && z < 26.4) h = Math.max(h, 2.1 * (1 - (z - 26) / 0.4));
        }
        // low berm around the edges
        const e = Math.max(Math.abs(x), Math.abs(z));
        if (e > 205) h = Math.max(h, (e - 205) * 0.6);
        return h;
      },
      spawn: { pos: [0, -120], yaw: 0 },
      build(game) {
        const T = textures(), S = game.shared;
        groundPlane(game, 700, T.concrete, 120);
        // berm visuals
        // ramps
        const rampMat = stdMat({ color: 0xc9c2b4, roughness: 0.8 });
        const rampStripe = stdMat({ map: T.hazard, roughness: 0.7 });
        // build ramp meshes explicitly
        const ramp = (x, z0, z1, w, h, flip) => {
          const g = new THREE.BufferGeometry();
          const zA = flip ? z1 : z0, zB = flip ? z0 : z1;
          const v = [-w / 2, 0, zA, w / 2, 0, zA, w / 2, h, zB, -w / 2, h, zB, -w / 2, 0, zB, w / 2, 0, zB];
          const idx = flip ? [0, 2, 1, 0, 3, 2, 2, 5, 1, 0, 4, 3, 3, 4, 5, 3, 5, 2] : [0, 1, 2, 0, 2, 3, 1, 5, 2, 0, 3, 4, 3, 5, 4, 3, 2, 5];
          g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
          const m = new THREE.Mesh(g, rampMat); m.position.x = x; m.castShadow = m.receiveShadow = game.quality > 0;
          game.mapGroup.add(m);
          const st = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), rampStripe);
          st.position.set(x, h + 0.01, flip ? z0 + 0.25 : z1 - 0.25); st.rotation.x = -Math.PI / 2; game.mapGroup.add(st);
        };
        ramp(80, 10, 30, 9, 2.6); ramp(80, 36, 44, 9, 2.2); ramp(80, 44, 66, 9, 2.2, true);
        ramp(41.3, 12, 26, 2.0, 2.1);
        // concrete crash wall (lane x=0)
        const wallMat = stdMat({ color: 0xbfbfbb, roughness: 0.85 });
        addBox(game, 0, 0, 62, 16, 2.6, 2.2, wallMat);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(16, 0.6), stdMat({ map: T.hazard }));
        face.position.set(0, 2.3, 60.88); face.rotation.y = Math.PI; game.mapGroup.add(face);
        // sign block
        // test pole lane x=-30
        addPole(game, -30, 62, 0.3, 6, stdMat({ color: 0x8a8f96, metalness: 0.6, roughness: 0.4 }));
        const polePad = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 20), stdMat({ map: T.hazard }));
        polePad.position.set(-30, 0.05, 62); game.mapGroup.add(polePad);
        // lane markings
        const laneMat = new THREE.MeshBasicMaterial({ color: 0xf2c218 });
        for (const x of [0, -30, -60, 40, 80]) for (const sx of [-2.6, 2.6]) {
          const l = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 255), laneMat); l.rotation.x = -Math.PI / 2; l.position.set(x + sx, 0.012, -70); game.mapGroup.add(l);
        }
        // guard walls along lanes start area
        // parked cars row (x=120)
        game.parkedSpots = [];
        for (let i = 0; i < 6; i++) game.parkedSpots.push({ x: 120, z: -30 + i * 7.5, yaw: -Math.PI / 2 });
        // cones slalom
        for (let i = 0; i < 14; i++) addProp(game, 'cone', 20 + (i % 2 ? 1.5 : -1.5), -110 + i * 6);
        // cone wall / barrel pyramid
        for (let i = 0; i < 10; i++) addProp(game, 'barrel', -80 + (i % 5) * 0.75, 20 + Math.floor(i / 5) * 0.75);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r; c++) for (let k = 0; k < 2; k++) addProp(game, 'crate', 60 + c * 1.05 + r * 0.52, -90 + k * 1.05, 0, r * 1.0);
        for (let i = 0; i < 6; i++) addProp(game, 'water', -15 + (i - 2.5) * 2.0, 90, 0);
        for (let i = 0; i < 10; i++) addProp(game, 'cone', -100 + (i % 5) * 1.0, -60 + Math.floor(i / 5) * 1.2);
        // drop pad
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.05, 32), stdMat({ map: T.hazard }));
        pad.position.set(-100, 0.03, 20 + 40); game.mapGroup.add(pad);
        // crane tower near drop pad
        const steel = stdMat({ color: 0xf2c218, metalness: 0.3, roughness: 0.6 });
        addBox(game, -110, 0, 60, 1.2, 55, 1.2, steel);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(12, 0.8, 0.8), steel); boom.position.set(-104, 55, 60); game.mapGroup.add(boom);
        // buildings / backdrop
        const bmat = stdMat({ color: 0xe6e3dc, roughness: 0.8 }), bdark = stdMat({ color: 0x3a3f46, roughness: 0.6 });
        addBox(game, -150, 0, 150, 60, 14, 26, bmat);
        const band = new THREE.Mesh(new THREE.BoxGeometry(60.2, 1.4, 26.2), stdMat({ map: T.hazard })); band.position.set(-150, 12.5, 150); game.mapGroup.add(band);
        addBox(game, 150, 0, 160, 34, 22, 20, bdark);
        addBox(game, 170, 0, -150, 40, 9, 30, bmat);
        // light masts
        const mast = stdMat({ color: 0x6b7077, metalness: 0.5, roughness: 0.5 });
        for (const [x, z] of [[-45, -60], [60, -60], [-45, 100], [60, 100], [140, 20], [-140, 20]]) addPole(game, x, z, 0.25, 18, mast); // kept off the test lanes
        // perimeter trees
        for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2; addTree(game, Math.cos(a) * 225 + (Math.random() - 0.5) * 8, Math.sin(a) * 225 + (Math.random() - 0.5) * 8, 1.2 + Math.random() * 0.6); }
      }
    },
    {
      id: 'highway', name: '고속도로', desc: '차들이 달리는 긴 고속도로. 중앙분리대와 가드레일이 있어요',
      sky: [0x7fb8e8, 0xf3e9d8], fog: [0xe8e2d4, 150, 600],
      height(x, z) {
        const ax = Math.abs(x);
        let h = 0;
        if (ax > 14) h = Math.min(4, (ax - 14) * 0.25) + Math.sin(z * 0.01 + x * 0.02) * 0.6 * smooth((ax - 20) / 20);
        return h;
      },
      spawn: { pos: [-2.4, -400], yaw: 0 },
      build(game) {
        const T = textures(), S = game.shared;
        heightMesh(game, MAPS[1].height, 900, game.quality === 0 ? 60 : 110, T.grass, 160, (x, z, h) => Math.abs(x) < 13 ? [0.7, 0.7, 0.62] : [1, 1, 1]);
        // road stretched along z
        const roadT = T.road.clone(); roadT.needsUpdate = true; roadT.repeat.set(1, 2600 / 48);
        const road = new THREE.Mesh(new THREE.PlaneGeometry(24, 2600), stdMat({ map: roadT, roughness: 0.85 }));
        road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = game.quality > 0; game.mapGroup.add(road);
        // median barrier (segments)
        const conc = stdMat({ color: 0xc8c6c0 });
        const rail = stdMat({ color: 0xb8bec6, metalness: 0.6, roughness: 0.35 });
        for (let z = -1290; z < 1290; z += 60) {
          addBox(game, 0, 0, z + 30, 0.6, 0.85, 60, conc, 0, { kind: 'barrier' });
          for (const sx of [-10.6, 10.6]) addBox(game, sx, 0.35, z + 30, 0.15, 0.4, 60, rail, 0, { kind: 'rail' });
        }
        {
          const n = Math.ceil(2580 / 4) * 2, I = new THREE.InstancedMesh(S.postGeo, S.postMat, n), m4 = new THREE.Matrix4();
          let k = 0;
          for (let z = -1290; z < 1290; z += 4) for (const sx of [-10.75, 10.75]) { m4.makeTranslation(sx, 0.4, z); I.setMatrixAt(k++, m4); }
          I.count = k; I.frustumCulled = false; game.mapGroup.add(I);
        }
        // overpass
        for (const z of [-150, 350, 900]) {
          const deck = new THREE.Mesh(new THREE.BoxGeometry(60, 1.4, 12), conc);
          deck.position.set(0, 7.5, z); deck.castShadow = game.quality > 0; game.mapGroup.add(deck);
          for (const x of [-13.5, 13.5, -0.0]) addBox(game, x, 0, z, x === 0 ? 0.9 : 1.4, 7, x === 0 ? 3 : 1.4, conc, 0, { kind: 'pillar' });
        }
        // signs
        for (const z of [-600, 100, 700]) {
          addPole(game, -12.6, z, 0.18, 6.5, rail);
          const sign = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 0.1), stdMat({ color: 0x1f6e3d }));
          sign.position.set(-11, 6.5, z); game.mapGroup.add(sign);
        }
        // trees
        for (let i = 0; i < 90; i++) { const sd = Math.random() < 0.5 ? -1 : 1; const x = sd * (24 + Math.random() * 150); const z = (Math.random() - 0.5) * 2400; addTree(game, x, z, 1 + Math.random() * 0.8); }
        // a few cones on the shoulder (work zone)
        for (let i = 0; i < 12; i++) addProp(game, 'cone', -8.8, 200 + i * 5);
        for (let i = 0; i < 6; i++) addProp(game, 'water', -8.6, 270 + i * 2.1, 0);
        game.trafficLanes = [{ x: -2.1, dir: 1 }, { x: -5.8, dir: 1 }, { x: 2.1, dir: -1 }, { x: 5.8, dir: -1 }];
      }
    },
    {
      id: 'hills', name: '점프 언덕', desc: '언덕과 큰 점프대, 절벽이 있는 오프로드 공원',
      sky: [0x6fa8dc, 0xf6dcc0], fog: [0xe9d9c4, 140, 560],
      height(x, z) {
        let h = Math.sin(x * 0.021) * 4 + Math.cos(z * 0.017) * 5 + Math.sin((x + z) * 0.037) * 1.8;
        // flat start area
        const d0 = Math.hypot(x, z + 100);
        h *= smooth((d0 - 25) / 45);
        // plateau with cliff (north-east)
        const px = x - 90, pz = z - 120, top = 22;
        const pd = Math.max(Math.abs(px) - 40, Math.abs(pz) - 50);
        if (pd <= 0) h = top;
        else {
          h = Math.max(h, top - pd * 3.2); // steep cliff faces
          if (pz < -50 && pz > -150) { // approach road from the south
            const hr = top * (pz + 150) / 100;
            const ex = Math.abs(px) - 8;
            h = Math.max(h, ex <= 0 ? hr : hr - ex * 1.6);
          }
        }
        // mega ramp in front of start
        if (Math.abs(x) < 5) {
          if (z > -60 && z < -30) h = Math.max(h, (z + 60) / 30 * 5.5);
          if (z >= -30 && z < -28) h = Math.max(h, 5.5 * (1 - (z + 30) / 2));
          if (z > -16 && z <= -6) h = Math.max(h, (z + 16) / 10 * 4.5);
          if (z > -6 && z < 26) h = Math.max(h, (26 - z) / 32 * 4.5);
        }
        // side kicker
        if (Math.abs(x + 60) < 4 && z > -40 && z < -26) h = Math.max(h, (z + 40) / 14 * 2.4);
        const e = Math.max(Math.abs(x), Math.abs(z));
        if (e > 255) h += (e - 255) * 0.8;
        return h;
      },
      spawn: { pos: [0, -100], yaw: 0 },
      build(game) {
        const T = textures();
        heightMesh(game, MAPS[2].height, 640, game.quality === 0 ? 128 : 192, T.dirt, 100, (x, z, h) => {
          if ((Math.abs(x) < 5.5 && z > -61 && z < 27) || (Math.abs(x + 60) < 4.5 && z > -41 && z < -25)) return [0.62, 0.64, 0.72];
          const g = Math.min(1, Math.max(0, (h - 2) / 18));
          return [0.85 + g * 0.1, 0.95 - g * 0.15, 0.75 - g * 0.1];
        });
        const ramps = stdMat({ map: T.hazard, roughness: 0.7 });
        const st = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.6), ramps); st.rotation.x = -Math.PI / 2; st.position.set(0, 5.52, -30.3); game.mapGroup.add(st);
        for (let i = 0; i < 70; i++) { const x = (Math.random() - 0.5) * 480, z = (Math.random() - 0.5) * 480; if (Math.hypot(x, z + 100) < 40 || Math.abs(x) < 8) continue; addTree(game, x, z, 1 + Math.random()); }
        for (let i = 0; i < 12; i++) addProp(game, 'tire', -20 + (i % 4) * 1.0, -70 + Math.floor(i / 4) * 1.0, 0, 0);
        for (let i = 0; i < 8; i++) addProp(game, 'barrel', 25 + (i % 4) * 0.7, -80 + Math.floor(i / 4) * 0.7);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r; c++) addProp(game, 'crate', 0 + c * 1.05 + r * 0.52, 70, 0, r * 1.0);
      }
    }
  ];
  for (const m of MAPS) m.terrain = makeTerrain(m.height, m.id === 'hills' ? 0.85 : 0.95);

  function sharedAssets(game) {
    const T = textures();
    const S = {};
    S.trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6);
    S.trunkMat = stdMat({ color: 0x6b4a2b });
    S.crownGeo = new THREE.IcosahedronGeometry(2.1, 0);
    S.crownMat = stdMat({ color: 0x3f7a3a, flatShading: true });
    S.postGeo = new THREE.BoxGeometry(0.12, 0.8, 0.12);
    S.postMat = stdMat({ color: 0x8b9097, metalness: 0.4 });
    // cone
    const cone = new THREE.Group();
    const cm = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.68, 14), stdMat({ color: 0xff6a13, roughness: 0.6 }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.135, 0.12, 14), stdMat({ color: 0xf3f3f3 })); band.position.y = 0.06;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), stdMat({ color: 0x222222 })); base.position.y = -0.34;
    cone.add(cm, band, base); S.cone = cone;
    const barrel = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16), stdMat({ color: 0x2a5fb8, roughness: 0.5, metalness: 0.3 }));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, 16), stdMat({ color: 0x1d3f7a })); ring.position.y = 0.2;
    const ring2 = ring.clone(); ring2.position.y = -0.2;
    barrel.add(bm, ring, ring2); S.barrel = barrel;
    S.crate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stdMat({ map: T.crate }));
    const water = new THREE.Group();
    const wm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.55), stdMat({ color: 0xe8442e, roughness: 0.6 }));
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 0.56), stdMat({ color: 0xf5f5f5 })); ws.position.y = 0.18;
    water.add(wm, ws); S.water = water;
    const ts = new THREE.Group();
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 8, 16), stdMat({ color: 0x1b1b1d })); t.rotation.x = Math.PI / 2; t.position.y = -0.09 + i * 0.18; ts.add(t); }
    S.tirestack = ts;
    return S;
  }

  root.CrashWorld = { MAPS, makeTerrain, textures, sharedAssets, addProp, helpers: { addBox, addPole, addTree, groundPlane, heightMesh, addProp, textures, stdMat, smooth, canvasTex, noise, makeTerrain } };
})(typeof window !== 'undefined' ? window : globalThis);

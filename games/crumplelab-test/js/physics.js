/* 찌그럭 랩 — rigid body physics (cars, props, debris)
   Units: metres, kilograms, seconds. Y is up. */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const GRAV = 9.81;
  const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _q = new Q();
  const UP = new V3(0, 1, 0), FWD = new V3(0, 0, 1), RIGHT = new V3(1, 0, 0);

  let nextId = 1;

  class Body {
    constructor(o) {
      this.id = nextId++;
      this.kind = o.kind || 'prop';
      this.mass = o.mass;
      this.invMass = o.mass > 0 ? 1 / o.mass : 0;
      const w = o.size[0], h = o.size[1], l = o.size[2];
      this.size = o.size.slice();
      const m = o.mass, k = o.inertiaScale || 1;
      this.invI = new V3(12 / (m * (h * h + l * l) * k), 12 / (m * (w * w + l * l) * k), 12 / (m * (w * w + h * h) * k));
      this.pos = new V3().copy(o.pos || new V3());
      this.vel = new V3();
      this.quat = new Q();
      if (o.quat) this.quat.copy(o.quat); else this.quat.setFromAxisAngle(UP, o.yaw || 0);
      this.ang = new V3();
      this.force = new V3();
      this.torque = new V3();
      // collision sample points (local, relative to centre of mass)
      if (o.points) this.pts = o.points.map(p => p.clone());
      else {
        const off = o.offset || new V3();
        this.pts = [];
        for (let i = 0; i < 8; i++) this.pts.push(new V3((i & 1 ? 1 : -1) * w / 2, (i & 2 ? 1 : -1) * h / 2, (i & 4 ? 1 : -1) * l / 2).add(off));
      }
      this.wpts = this.pts.map(() => new V3());
      this.restitution = o.restitution != null ? o.restitution : 0.12;
      this.friction = o.friction != null ? o.friction : 0.6;
      this.sleeping = false;
      this.sleepTimer = 0;
      this.collides = o.collides !== false;   // collides with other bodies
      this.groundContacts = 0;
      this.lastDv = new V3();
      this.gHist = [0, 0, 0, 0, 0, 0, 0];
      this.peakG = 0;
      this.shape = { cx: 0, cz: 0, fx: 0, fz: 1, ef: 1, er: 1, y0: 0, y1: 1 };
      this.removed = false;
      this.userData = o.userData || {};
      this.linDamp = o.linDamp || 0;
      this.angDamp = o.angDamp != null ? o.angDamp : 0.05;
    }
    wake() { this.sleeping = false; this.sleepTimer = 0; }
    // world inverse inertia times vector (in place into out)
    invIW(v, out) {
      _q.copy(this.quat).invert();
      out.copy(v).applyQuaternion(_q);
      out.x *= this.invI.x; out.y *= this.invI.y; out.z *= this.invI.z;
      return out.applyQuaternion(this.quat);
    }
    pointVel(pw, out) {
      _e.subVectors(pw, this.pos);
      return out.crossVectors(this.ang, _e).add(this.vel);
    }
    applyImpulse(J, pw) {
      if (this.invMass === 0) return;
      this.vel.addScaledVector(J, this.invMass);
      _e.subVectors(pw, this.pos);
      _d.crossVectors(_e, J);
      this.invIW(_d, _c);
      this.ang.add(_c);
    }
    addForceAt(F, pw) {
      this.force.add(F);
      _e.subVectors(pw, this.pos);
      _d.crossVectors(_e, F);
      this.torque.add(_d);
    }
    updateWorld() {
      let miny = 1e9, maxy = -1e9;
      for (let i = 0; i < this.pts.length; i++) {
        const w = this.wpts[i].copy(this.pts[i]).applyQuaternion(this.quat).add(this.pos);
        if (w.y < miny) miny = w.y;
        if (w.y > maxy) maxy = w.y;
      }
      // heading frame
      _a.copy(FWD).applyQuaternion(this.quat);
      let fx = _a.x, fz = _a.z, len = Math.hypot(fx, fz);
      if (len < 0.35) { _a.copy(UP).applyQuaternion(this.quat); fx = _a.x; fz = _a.z; len = Math.hypot(fx, fz); }
      if (len < 1e-4) { fx = 0; fz = 1; len = 1; }
      fx /= len; fz /= len;
      const rx = fz, rz = -fx;
      let fmin = 1e9, fmax = -1e9, rmin = 1e9, rmax = -1e9;
      for (let i = 0; i < this.wpts.length; i++) {
        const p = this.wpts[i];
        const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
        const pf = dx * fx + dz * fz, pr = dx * rx + dz * rz;
        if (pf < fmin) fmin = pf; if (pf > fmax) fmax = pf;
        if (pr < rmin) rmin = pr; if (pr > rmax) rmax = pr;
      }
      const s = this.shape;
      const mf = (fmin + fmax) / 2, mr = (rmin + rmax) / 2;
      s.cx = this.pos.x + fx * mf + rx * mr;
      s.cz = this.pos.z + fz * mf + rz * mr;
      s.fx = fx; s.fz = fz; s.ef = (fmax - fmin) / 2; s.er = (rmax - rmin) / 2;
      s.y0 = miny; s.y1 = maxy;
      s.rad = Math.hypot(s.ef, s.er);
    }
  }

  // static obstacle: oriented box (yaw only) or cylinder
  function makeStatic(o) {
    const yaw = o.yaw || 0;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    return {
      id: nextId++, static: true, kind: o.kind || 'wall', circle: !!o.r,
      r: o.r || 0, cx: o.x, cz: o.z, fx, fz, ef: (o.d || 0) / 2, er: (o.w || 0) / 2,
      y0: o.y0 != null ? o.y0 : 0, y1: o.y1 != null ? o.y1 : (o.h || 1),
      rad: o.r ? o.r : Math.hypot((o.d || 0) / 2, (o.w || 0) / 2),
      friction: o.friction != null ? o.friction : 0.5, userData: o.userData || {}
    };
  }

  // ---------- 2D SAT between two oriented rects ----------
  const satOut = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0 };
  function rectCorners(s, out) {
    const rx = s.fz, rz = -s.fx;
    let k = 0;
    for (const a of [1, -1]) for (const b of [1, -1]) {
      out[k++] = s.cx + s.fx * s.ef * a + rx * s.er * b;
      out[k++] = s.cz + s.fz * s.ef * a + rz * s.er * b;
    }
    return out;
  }
  const cA = new Float64Array(8), cB = new Float64Array(8);
  function satRect(A, B) { // normal points from B to A
    const axes = [[A.fx, A.fz, 0], [A.fz, -A.fx, 0], [B.fx, B.fz, 1], [B.fz, -B.fx, 1]];
    const dx = A.cx - B.cx, dz = A.cz - B.cz;
    let best = 1e9, bnx = 0, bnz = 0, bown = 0;
    for (const [lx, lz, own] of axes) {
      const ra = A.ef * Math.abs(A.fx * lx + A.fz * lz) + A.er * Math.abs(A.fz * lx - A.fx * lz);
      const rb = B.ef * Math.abs(B.fx * lx + B.fz * lz) + B.er * Math.abs(B.fz * lx - B.fx * lz);
      const d = dx * lx + dz * lz;
      const ov = ra + rb - Math.abs(d);
      if (ov <= 0) return null;
      if (ov < best) { best = ov; const sg = d >= 0 ? 1 : -1; bnx = lx * sg; bnz = lz * sg; bown = own; }
    }
    satOut.nx = bnx; satOut.nz = bnz; satOut.depth = best;
    // contact point: deepest vertex
    if (bown === 1) { // axis from B face: A's vertex most along -n
      rectCorners(A, cA);
      let m = 1e9, px = 0, pz = 0;
      for (let i = 0; i < 4; i++) { const v = cA[i * 2] * bnx + cA[i * 2 + 1] * bnz; if (v < m) { m = v; px = cA[i * 2]; pz = cA[i * 2 + 1]; } }
      // average with second deepest if nearly equal (edge contact)
      let m2 = 1e9, qx = px, qz = pz;
      for (let i = 0; i < 4; i++) { const x = cA[i * 2], z = cA[i * 2 + 1]; if (x === px && z === pz) continue; const v = x * bnx + z * bnz; if (v < m2) { m2 = v; qx = x; qz = z; } }
      if (m2 - m < 0.12) { px = (px + qx) / 2; pz = (pz + qz) / 2; }
      satOut.px = px + bnx * best * 0.5; satOut.pz = pz + bnz * best * 0.5;
    } else {
      rectCorners(B, cB);
      let m = -1e9, px = 0, pz = 0;
      for (let i = 0; i < 4; i++) { const v = cB[i * 2] * bnx + cB[i * 2 + 1] * bnz; if (v > m) { m = v; px = cB[i * 2]; pz = cB[i * 2 + 1]; } }
      let m2 = -1e9, qx = px, qz = pz;
      for (let i = 0; i < 4; i++) { const x = cB[i * 2], z = cB[i * 2 + 1]; if (x === px && z === pz) continue; const v = x * bnx + z * bnz; if (v > m2) { m2 = v; qx = x; qz = z; } }
      if (m - m2 < 0.12) { px = (px + qx) / 2; pz = (pz + qz) / 2; }
      satOut.px = px - bnx * best * 0.5; satOut.pz = pz - bnz * best * 0.5;
    }
    return satOut;
  }
  function satCircle(A, C) { // rect A vs circle C, normal from C to A
    const dx = C.cx - A.cx, dz = C.cz - A.cz;
    const rx = A.fz, rz = -A.fx;
    const lf = dx * A.fx + dz * A.fz, lr = dx * rx + dz * rz;
    const cf = Math.max(-A.ef, Math.min(A.ef, lf)), cr = Math.max(-A.er, Math.min(A.er, lr));
    const qx = A.cx + A.fx * cf + rx * cr, qz = A.cz + A.fz * cf + rz * cr;
    let nx = qx - C.cx, nz = qz - C.cz, d = Math.hypot(nx, nz);
    if (d > C.r) return null;
    if (d < 1e-5) { // centre inside rect: push out along shortest axis
      const pf = A.ef - Math.abs(lf), pr = A.er - Math.abs(lr);
      if (pf < pr) { const s = lf > 0 ? -1 : 1; nx = A.fx * s; nz = A.fz * s; satOut.depth = pf + C.r; }
      else { const s = lr > 0 ? -1 : 1; nx = rx * s; nz = rz * s; satOut.depth = pr + C.r; }
    } else { nx /= d; nz /= d; satOut.depth = C.r - d; }
    satOut.nx = nx; satOut.nz = nz;
    satOut.px = C.cx + nx * C.r; satOut.pz = C.cz + nz * C.r;
    return satOut;
  }

  // ---------- impulse solver ----------
  const _n = new V3(), _p = new V3(), _vr = new V3(), _t = new V3(), _J = new V3(), _ra = new V3(), _rb = new V3(), _x = new V3();
  function effMass(b, r, n) {
    if (!b || b.invMass === 0) return 0;
    _x.crossVectors(r, n);
    b.invIW(_x, _x);
    _x.cross(r);
    return b.invMass + n.dot(_x);
  }
  function relVel(A, B, p, out) {
    A.pointVel(p, out);
    if (B && B.invMass !== undefined && !B.static) { B.pointVel(p, _t); out.sub(_t); }
    return out;
  }
  // returns closing speed (positive) or 0
  function resolveContact(A, B, p, n, depth, restitution, mu, posFactor, maxDv, slop) {
    const Bdyn = B && !B.static ? B : null;
    _ra.subVectors(p, A.pos);
    if (Bdyn) _rb.subVectors(p, Bdyn.pos);
    relVel(A, Bdyn, p, _vr);
    const vn = _vr.dot(n);
    let closing = 0, jn = 0;
    const k = effMass(A, _ra, n) + (Bdyn ? effMass(Bdyn, _rb, n) : 0);
    if (vn < 0 && k > 0) {
      closing = -vn;
      const e = closing > 1.5 ? restitution : 0;
      jn = -(1 + e) * vn / k;
      // crumple: a car can't stop instantly, its structure collapses over several steps
      if (maxDv && closing > maxDv) jn = Math.min(jn, maxDv / k);
      _J.copy(n).multiplyScalar(jn);
      A.applyImpulse(_J, p);
      if (Bdyn) { _J.negate(); Bdyn.applyImpulse(_J, p); }
      // friction
      relVel(A, Bdyn, p, _vr);
      _t.copy(_vr).addScaledVector(n, -_vr.dot(n));
      const vt = _t.length();
      if (vt > 1e-4) {
        _t.multiplyScalar(1 / vt);
        const kt = effMass(A, _ra, _t) + (Bdyn ? effMass(Bdyn, _rb, _t) : 0);
        let jt = vt / kt;
        if (jt > mu * jn) jt = mu * jn;
        _J.copy(_t).multiplyScalar(-jt);
        A.applyImpulse(_J, p);
        if (Bdyn) { _J.negate(); Bdyn.applyImpulse(_J, p); }
      }
    }
    // positional correction
    const sl = slop || 0.005;
    if (depth > sl) {
      const corr = Math.min(depth - sl, 0.25) * (posFactor || 0.6);
      const ia = A.invMass, ib = Bdyn ? Bdyn.invMass : 0, sum = ia + ib;
      if (sum > 0) {
        A.pos.addScaledVector(n, corr * ia / sum);
        if (Bdyn) Bdyn.pos.addScaledVector(n, -corr * ib / sum);
      }
    }
    return { closing, jn };
  }

  // ---------- world ----------
  class World {
    constructor(terrain) {
      this.terrain = terrain; // {height(x,z), normal(x,z,out), friction}
      this.bodies = [];
      this.statics = [];
      this.cars = [];
      this.time = 0;
      this.events = [];      // impact events for this frame
      this.scrapes = [];     // sliding contacts (sparks)
      this.dt = 1 / 120;
    }
    add(b) { this.bodies.push(b); if (b.updateWorld) b.updateWorld(); return b; }
    addStatic(o) {
      const s = makeStatic(o); this.statics.push(s);
      // coarse grid so big maps with many buildings stay cheap
      const G = this.grid || (this.grid = new Map()), C = 24;
      const x0 = Math.floor((s.cx - s.rad) / C), x1 = Math.floor((s.cx + s.rad) / C);
      const z0 = Math.floor((s.cz - s.rad) / C), z1 = Math.floor((s.cz + s.rad) / C);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) { (this.bigStatics || (this.bigStatics = [])).push(s); return s; }
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        const k = x * 4096 + z; let a = G.get(k); if (!a) G.set(k, a = []); a.push(s);
      }
      return s;
    }
    remove(b) { b.removed = true; const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }
    ground(x, z) { return this.terrain.height(x, z); }

    step(dt) {
      this.time += dt;
      const bodies = this.bodies;
      // forces
      for (const car of this.cars) if (!car.body.removed) car.applyForces(this, dt);
      // integrate velocities
      for (const b of bodies) {
        if (b.sleeping || b.invMass === 0) { b.force.set(0, 0, 0); b.torque.set(0, 0, 0); continue; }
        b.lastDv.copy(b.vel);
        b.vel.addScaledVector(b.force, b.invMass * dt);
        b.vel.y -= GRAV * dt;
        b.invIW(b.torque, _a);
        b.ang.addScaledVector(_a, dt);
        if (b.linDamp) b.vel.multiplyScalar(1 - b.linDamp * dt);
        b.ang.multiplyScalar(1 - b.angDamp * dt);
        const am = b.ang.length();
        if (am > 30) b.ang.multiplyScalar(30 / am);
        b.force.set(0, 0, 0); b.torque.set(0, 0, 0);
        b.updateWorld();
      }
      // collisions
      this.collideGround(dt);
      this.collideStatics();
      this.collideBodies();
      // integrate positions
      for (const b of bodies) {
        if (b.sleeping || b.invMass === 0) continue;
        b.pos.addScaledVector(b.vel, dt);
        const w = b.ang;
        _q.set(w.x * dt * 0.5, w.y * dt * 0.5, w.z * dt * 0.5, 0).multiply(b.quat);
        b.quat.x += _q.x; b.quat.y += _q.y; b.quat.z += _q.z; b.quat.w += _q.w;
        b.quat.normalize();
        // g-force tracking (excluding gravity)
        _a.subVectors(b.vel, b.lastDv); _a.y += GRAV * dt;
        const g = _a.length() / dt / GRAV;
        b.gHist.shift(); b.gHist.push(g);
        let gs = 0; for (let k = 0; k < b.gHist.length; k++) gs += b.gHist[k];
        const avg = gs / b.gHist.length; // ~60 ms pulse average, like a crash-test sensor filter
        if (avg > b.peakG) b.peakG = avg;
        b.curG = avg;
        // sleep
        if (b.kind !== 'car') {
          if (b.vel.lengthSq() < 0.02 && b.ang.lengthSq() < 0.02 && b.groundContacts > 0) {
            b.sleepTimer += dt;
            if (b.sleepTimer > 0.8) { b.sleeping = true; b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); }
          } else b.sleepTimer = 0;
        }
        // fell out of world
        if (b.pos.y < -200) { b.pos.y = -200; b.vel.set(0, 0, 0); b.sleeping = true; }
      }
    }

    collideGround() {
      const T = this.terrain;
      for (const b of this.bodies) {
        if (b.sleeping || b.invMass === 0) continue;
        b.groundContacts = 0;
        // quick reject
        const gh = T.height(b.pos.x, b.pos.z);
        if (b.shape.y0 > gh + 3 && b.shape.y0 > T.maxNear(b.pos.x, b.pos.z, b.shape.rad) + 0.05) continue;
        let deepest = 0, deepIdx = -1;
        for (let i = 0; i < b.wpts.length; i++) {
          const p = b.wpts[i];
          const h = T.height(p.x, p.z);
          if (p.y < h) {
            T.normal(p.x, p.z, _n);
            const depth = (h - p.y) * _n.y;
            b.groundContacts++;
            const mu = (T.frictionAt ? T.frictionAt(p.x, p.z) : (T.friction || 0.7)) * b.friction / 0.6;
            const r = resolveContact(b, null, p, _n, depth, b.restitution, mu, 0.35, b.kind === 'car' ? 7 : 0, 0.005);
            if (r.closing > 2.2) this.events.push({ a: b, b: null, p: p.clone(), n: _n.clone(), speed: r.closing, j: r.jn, ground: true });
            if (depth > deepest) { deepest = depth; deepIdx = i; }
            // scraping sparks for car body points
            if (b.kind === 'car' || b.kind === 'part') {
              b.pointVel(p, _vr);
              const sl = Math.hypot(_vr.x, _vr.z);
              if (sl > 4 && Math.random() < 0.25) this.scrapes.push({ p: p.clone(), v: _vr.clone(), body: b });
            }
          }
        }
      }
    }

    collideStatics() {
      for (const b of this.bodies) {
        if (b.sleeping || !b.collides || b.invMass === 0) continue;
        const A = b.shape;
        const G = this.grid; if (!G) continue;
        const stamp = this._stamp = (this._stamp || 0) + 1, C = 24;
        const x0 = Math.floor((A.cx - A.rad) / C), x1 = Math.floor((A.cx + A.rad) / C);
        const z0 = Math.floor((A.cz - A.rad) / C), z1 = Math.floor((A.cz + A.rad) / C);
        const cand = this._cand || (this._cand = []); cand.length = 0;
        if (this.bigStatics) for (const s of this.bigStatics) cand.push(s);
        for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
          const a = G.get(x * 4096 + z); if (!a) continue;
          for (const s of a) if (s._st !== stamp) { s._st = stamp; cand.push(s); }
        }
        for (const s of cand) {
          const dx = A.cx - s.cx, dz = A.cz - s.cz, rr = A.rad + s.rad;
          if (dx * dx + dz * dz > rr * rr) continue;
          if (A.y1 < s.y0 || A.y0 > s.y1) continue;
          const r = s.circle ? satCircle(A, s) : satRect(A, s);
          if (!r) continue;
          this.contactPair(b, s, r);
        }
      }
    }

    collideBodies() {
      const bs = this.bodies;
      for (let i = 0; i < bs.length; i++) {
        const a = bs[i];
        if (!a.collides) continue;
        for (let j = i + 1; j < bs.length; j++) {
          const c = bs[j];
          if (!c.collides) continue;
          if (a.sleeping && c.sleeping) continue;
          if ((a.kind === 'part' && c.kind === 'part')) continue;
          const A = a.shape, B = c.shape;
          const dx = A.cx - B.cx, dz = A.cz - B.cz, rr = A.rad + B.rad;
          if (dx * dx + dz * dz > rr * rr) continue;
          if (A.y1 < B.y0 || A.y0 > B.y1) continue;
          const r = satRect(A, B);
          if (!r) continue;
          if (a.sleeping) a.wake();
          if (c.sleeping) c.wake();
          this.contactPair(a, c, r);
        }
      }
    }

    // A is dynamic, B dynamic body or static; r is SAT result (normal from B to A)
    contactPair(a, B, r) {
      const A = a.shape, S = B.static ? B : B.shape;
      const vOv = Math.min(A.y1, S.y1) - Math.max(A.y0, S.y0);
      let n, depth, p;
      const aAbove = (A.y0 + A.y1) > (S.y0 + S.y1);
      if (vOv < r.depth * 0.8 && vOv < 0.6) {
        // vertical contact (landing on top / underneath)
        n = _n.set(0, aAbove ? 1 : -1, 0);
        depth = vOv;
        const y = aAbove ? S.y1 : S.y0;
        p = _p.set(r.px, y, r.pz);
        // snap the contact point onto A's footprint centre-ish to avoid huge torque
        p.x = (p.x + A.cx) / 2; p.z = (p.z + A.cz) / 2;
      } else {
        n = _n.set(r.nx, 0, r.nz);
        depth = r.depth;
        const y0 = Math.max(A.y0, S.y0), y1 = Math.min(A.y1, S.y1);
        p = _p.set(r.px, (y0 + y1) / 2, r.pz);
      }
      const e = Math.min(a.restitution, B.restitution != null ? B.restitution : 0.1) ;
      const mu = Math.min(a.friction, B.friction != null ? B.friction : 0.5);
      const carHit = a.kind === 'car' || (!B.static && B.kind === 'car');
      const res = resolveContact(a, B.static ? null : B, p, n, depth, e + 0.03, mu, 0.7, carHit ? 5.5 : 0, carHit ? 0.22 : 0.01);
      if (res.closing > 1.6) {
        this.events.push({ a, b: B, p: p.clone(), n: n.clone(), speed: res.closing, j: res.jn });
      }
      if (res.closing < 3 && (a.kind === 'car')) {
        // grinding sparks
        a.pointVel(p, _vr);
        if (!B.static) { B.pointVel(p, _t); _vr.sub(_t); }
        if (_vr.lengthSq() > 25 && Math.random() < 0.3) this.scrapes.push({ p: p.clone(), v: _vr.clone(), body: a });
      }
    }
  }

  // ---------- vehicle (raycast suspension) ----------
  class Vehicle {
    constructor(spec, body) {
      this.spec = spec;
      this.body = body;
      body.kind = 'car';
      body.userData.vehicle = this;
      this.steer = 0; this.steerIn = 0; this.throttle = 0; this.brake = 0; this.handbrake = false;
      this.engineHealth = 1;
      this.reverse = false;
      this.wheels = spec.wheels.map((w, i) => ({
        i, anchor: new V3(w.x, w.y, w.z), front: w.z > 0, radius: spec.wheelRadius,
        rest: spec.suspRest, comp: 0, prevComp: 0, grounded: false, spin: 0, spinVel: 0,
        detached: false, toe: 0, camber: 0, slip: 0, center: new V3(w.x, w.y - spec.suspRest, w.z), contact: new V3(), load: 0
      }));
      const m = body.mass;
      this.k = m * GRAV / 4 / 0.075;
      this.c = 2 * 0.42 * Math.sqrt(this.k * m / 4);
      this.ai = null;
      this.airTime = 0;
      this.onGroundWheels = 0;
      this.speed = 0;
    }
    applyForces(world, dt) {
      const b = this.body, sp = this.spec, T = world.terrain;
      if (b.sleeping) b.wake();
      const up = _a.copy(UP).applyQuaternion(b.quat);
      const fwd = _b.copy(FWD).applyQuaternion(b.quat);
      const vel = b.vel;
      const fspeed = vel.dot(fwd);
      this.speed = fspeed;
      // steering smoothing
      const maxSteer = sp.maxSteer / (1 + Math.abs(fspeed) / 18);
      const target = this.steerIn * maxSteer;
      this.steer += (target - this.steer) * Math.min(1, dt * 8);
      let grounded = 0;
      const mu = (T.frictionAt ? T.frictionAt(b.pos.x, b.pos.z) : (T.friction || 0.95)) * sp.grip;
      const driven = sp.drive === 'awd' ? 4 : 2;
      // engine force total
      let drive = 0;
      const power = sp.power * 1000 * Math.max(0.15, this.engineHealth);
      const throttle = this.throttle;
      if (throttle > 0) {
        drive = Math.min(sp.mass * 9 * sp.grip, power / Math.max(4, Math.abs(fspeed))) * throttle;
        if (fspeed > sp.topSpeed) drive *= 0.1;
      } else if (throttle < 0) {
        drive = Math.max(-sp.mass * 4, -power * 0.5 / Math.max(4, Math.abs(fspeed))) * -throttle;
        if (fspeed < -12) drive = 0;
      }
      // anti-roll
      const comps = this.wheels.map(w => w.comp);
      for (const w of this.wheels) {
        w.grounded = false;
        if (w.detached) continue;
        const aw = _c.copy(w.anchor).applyQuaternion(b.quat).add(b.pos);
        if (up.y < 0.15) { w.comp = 0; w.center.set(w.anchor.x, w.anchor.y - w.rest, w.anchor.z); continue; }
        const h = T.height(aw.x, aw.z);
        const t = (aw.y - h) / up.y;
        const L = t - w.radius;
        if (L >= w.rest) {
          w.prevComp = w.comp = 0;
          w.center.set(w.anchor.x, w.anchor.y - w.rest, w.anchor.z);
          w.spin += w.spinVel * dt; w.spinVel *= 0.995;
          continue;
        }
        let comp = w.rest - L;
        const compVel = (comp - w.prevComp) / dt;
        w.prevComp = comp; w.comp = comp;
        let Fs = this.k * comp + this.c * compVel;
        if (comp > w.rest * 0.9) Fs += this.k * 6 * (comp - w.rest * 0.9);
        // anti-roll bar
        const other = this.wheels[w.i ^ 1];
        if (other && !other.detached) Fs += this.k * 0.5 * (comp - comps[w.i ^ 1]);
        if (Fs < 0) Fs = 0;
        if (Fs > sp.mass * GRAV * 6) Fs = sp.mass * GRAV * 6;
        w.grounded = true; grounded++;
        w.load = Fs;
        const cp = w.contact.copy(aw).addScaledVector(up, -t);
        w.center.set(w.anchor.x, w.anchor.y - Math.max(0.02, L), w.anchor.z);
        T.normal(cp.x, cp.z, _n);
        // spring force along car up
        _J.copy(up).multiplyScalar(Fs);
        b.addForceAt(_J, cp);
        // tyre frame
        const st = (w.front ? this.steer : 0) + w.toe;
        _d.copy(fwd);
        if (st !== 0) { _q.setFromAxisAngle(up, st); _d.applyQuaternion(_q); }
        _d.addScaledVector(_n, -_d.dot(_n)).normalize();
        _t.crossVectors(_n, _d); // left side direction
        b.pointVel(cp, _vr);
        const vlong = _vr.dot(_d), vlat = _vr.dot(_t);
        const N = Fs;
        let latMu = mu, longMu = mu;
        const rear = !w.front;
        if (this.handbrake && rear) latMu *= 0.42;
        // lateral
        const alpha = Math.atan2(vlat, Math.abs(vlong) + 2.2);
        let Flat = -latMu * N * Math.tanh(alpha * 6.5);
        // longitudinal
        let Flong = 0;
        const isDriven = sp.drive === 'awd' || (sp.drive === 'rwd' ? rear : !rear);
        if (isDriven) Flong += drive / driven;
        let brakeF = 0;
        if (this.brake > 0) brakeF = sp.mass * 9 * this.brake / 4;
        if (this.handbrake && rear) brakeF = Math.max(brakeF, sp.mass * 7 / 2);
        if (brakeF > 0) {
          const stopF = Math.abs(vlong) * (sp.mass / 4) / dt * 0.6;
          Flong -= Math.sign(vlong) * Math.min(brakeF, stopF);
        }
        Flong -= vlong * sp.mass * 0.012; // rolling resistance
        // friction circle
        const lim = mu * N * 1.05;
        const tot = Math.hypot(Flat, Flong);
        w.slip = Math.min(1, Math.abs(vlat) / 6 + (brakeF > 0 && Math.abs(vlong) > 3 ? 0.3 : 0) + (tot > lim ? 0.5 : 0));
        if (tot > lim) { const s = lim / tot; Flat *= s; Flong *= s; }
        _J.copy(_t).multiplyScalar(Flat).addScaledVector(_d, Flong);
        // apply tyre forces a bit above the contact patch to tame roll
        _x.copy(cp).addScaledVector(up, sp.rollLift);
        b.addForceAt(_J, _x);
        w.spinVel = vlong / w.radius;
        if (this.handbrake && rear) w.spinVel = 0;
        w.spin += w.spinVel * dt;
      }
      this.onGroundWheels = grounded;
      if (grounded === 0) this.airTime += dt; else this.airTime = 0;
      // aero drag + downforce
      const v2 = vel.lengthSq();
      if (v2 > 0.01) {
        const vm = Math.sqrt(v2);
        _J.copy(vel).multiplyScalar(-sp.drag * vm);
        b.force.add(_J);
        if (grounded > 0) b.force.addScaledVector(up, -sp.downforce * v2);
      }
      // gentle self-righting assist only when almost stopped on its side and player asks (handled by game)
    }
  }

  root.CrashPhys = { Body, World, Vehicle, makeStatic, satRect, satCircle, GRAV };
})(typeof window !== 'undefined' ? window : globalThis);

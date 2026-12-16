/* 찌그럭 랩 — a drivable, deformable car (physics + mesh + damage state) */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const { Body, Vehicle } = root.CrashPhys;
  const { buildCar, deformArray, capFor, hash, setGlassGroups } = root.CarModel;
  const _q = new Q(), _v = new V3(), _w = new V3(), _m = new THREE.Matrix4();

  const BROKEN_SIDE = new THREE.Color(0x08090b), BROKEN_WS = new THREE.Color(0x9fb0b8), BAY = new THREE.Color(0x26282c), INTERIOR = new THREE.Color(0x15161a);
  let seedCounter = 1;
  const BAYK = new Set(['roof', 'roofE', 'roofP', 'upper', 'upperF', 'upperT', 'upperB', 'paintB']);

  class Car {
    constructor(game, spec, paint, pos, yaw, opts) {
      opts = opts || {};
      this.game = game;
      this.spec = spec;
      this.paint = paint;
      this.isPlayer = !!opts.player;
      this.label = opts.label || spec.name;
      const model = this.model = buildCar(spec, paint, game.mats, game.quality, { lowDetail: game.quality === 0 && !opts.player });
      const body = this.body = new Body({
        kind: 'car', mass: spec.mass, size: [spec.W, spec.yRoof - spec.yb, spec.L], pos, yaw,
        points: model.pts, inertiaScale: 1.15, restitution: 0.08, friction: 0.55, angDamp: 0.08
      });
      body.userData.car = this;
      this.veh = new Vehicle(spec, body);
      game.world.add(body);
      game.world.cars.push(this.veh);
      game.scene.add(model.group);
      this.zone = { front: 0, rear: 0, left: 0, right: 0, top: 0 };
      this.cost = 0;
      this.partsLost = 0;
      this.glass = { ws: false, rw: false, sl: false, sr: false };
      this.log = [];
      this.dirty = new Set();
      this.totalCrush = 0;
      this.maxImpact = 0;
      this.hits = 0;
      this.colAttr = model.body.attributes.color;
      this.base = this.snapshot();
      this.baseTime = 0;
      this.rollAcc = 0; this.rolls = 0; this.lastUp = new V3(0, 1, 0);
      this.sync();
    }

    get pos() { return this.body.pos; }
    speedKmh() { return Math.abs(this.veh.speed) * 3.6; }

    geos() {
      const out = [this.model.body];
      for (const p of this.model.parts) if (!p.detached) out.push(p.mesh.geometry);
      return out;
    }

    // ---------- damage ----------
    onImpact(ev, nWorld, otherMass, otherIsStatic) {
      const s = this.spec, b = this.body;
      if (ev.speed < 2.2) return;
      _q.copy(b.quat).invert();
      const pl = _v.copy(ev.p).sub(b.pos).applyQuaternion(_q).clone();
      const dl = _w.copy(nWorld).applyQuaternion(_q).normalize().clone();
      let massF = 1;
      if (!otherIsStatic && otherMass) massF = Math.max(0.35, Math.min(1.6, Math.sqrt(otherMass / s.mass)));
      if (ev.ground) massF = 0.75;
      const eff = (ev.speed - 2.2) * massF;
      let amt = Math.min(0.95, eff * 0.034 / s.stiff);
      if (amt < 0.012) return;
      // move the point onto the car surface region it hit (clamp into bounding box)
      const L2 = s.L / 2, hw = s.W / 2;
      pl.x = Math.max(-hw, Math.min(hw, pl.x));
      pl.z = Math.max(-L2, Math.min(L2, pl.z));
      pl.y = Math.max(s.yb - s.comY, Math.min(s.yRoof - s.comY + 0.05, pl.y));
      const rad = Math.min(1.45, 0.5 + ev.speed * 0.028 + amt * 0.4);
      const e = { t: this.game.simTime, type: 'deform', p: pl, d: dl, amt, rad, seed: (seedCounter++ * 7717) | 0 };
      this.log.push(e);
      this.applyDeform(e);
      this.hits++;
      this.maxImpact = Math.max(this.maxImpact, ev.speed);
      // zone bookkeeping (where on the car)
      const ax = Math.abs(pl.x) / hw, az = Math.abs(pl.z) / L2, ay = (pl.y + s.comY - s.yb) / (s.yRoof - s.yb);
      let zone;
      if (ay > 0.82 && dl.y < -0.4) zone = 'top';
      else if (az > ax * 1.1) zone = pl.z > 0 ? 'front' : 'rear';
      else zone = pl.x > 0 ? 'left' : 'right';
      this.zone[zone] = Math.min(1, this.zone[zone] + amt / 0.75);
      this.totalCrush += amt;
      this.cost += Math.round(amt * s.value * 0.22 / 10000) * 10000;
      // engine health from front crush (all our cars are front engined except none)
      this.veh.engineHealth = Math.max(0, 1 - this.zone.front * 1.05 - this.zone.top * 0.2);
      // glass
      this.checkGlass(e, ev.speed);
      // parts
      this.checkParts(e, ev);
      // wheel alignment / detach
      this.checkWheels(e, ev);
      if (this.cost > s.value) this.cost = s.value;
    }

    applyDeform(e) {
      const cap = capFor(this.spec, e.d);
      const geos = this.geos();
      for (const g of geos) {
        const arr = g.attributes.position.array;
        deformArray(arr, g.userData.orig, e, cap, e.seed);
        g.attributes.position.needsUpdate = true;
        this.dirty.add(g);
      }
      // collision points deform too (crumple zones shorten the car)
      const pts = this.body.pts;
      if (!this._ptsArr) {
        this._ptsArr = new Float32Array(pts.length * 3);
        this._ptsOrig = new Float32Array(pts.length * 3);
        pts.forEach((p, i) => { this._ptsOrig[i * 3] = p.x; this._ptsOrig[i * 3 + 1] = p.y; this._ptsOrig[i * 3 + 2] = p.z; });
        this._ptsArr.set(this._ptsOrig);
      }
      const pa = this._ptsArr;
      pts.forEach((p, i) => { pa[i * 3] = p.x; pa[i * 3 + 1] = p.y; pa[i * 3 + 2] = p.z; });
      deformArray(pa, this._ptsOrig, { p: e.p, d: e.d, amt: e.amt * 0.8, rad: e.rad, seed: e.seed }, cap * 0.85, e.seed);
      pts.forEach((p, i) => p.set(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]));
    }

    checkGlass(e, speed) {
      const s = this.spec;
      const wins = {
        ws: new V3(0, (s.yBelt + s.yRoof) / 2 - s.comY, (s.zWs + s.zRoofF) / 2),
        rw: new V3(0, (s.yTrunk + s.yRoof) / 2 - s.comY, (s.zRw + s.zRoofR) / 2),
        sl: new V3(s.W / 2, (s.yBelt + s.yRoof) / 2 - s.comY, (s.zWs + s.zRw) / 2),
        sr: new V3(-s.W / 2, (s.yBelt + s.yRoof) / 2 - s.comY, (s.zWs + s.zRw) / 2)
      };
      for (const k in wins) {
        if (this.glass[k]) continue;
        if (s.pickup && k === 'rw' && false) continue;
        const d = wins[k].distanceTo(e.p);
        const reach = e.rad + (k === 'sl' || k === 'sr' ? 1.0 : 0.7);
        const hit = d < reach ? e.amt * (1 - d / reach) : 0;
        const thr = (k === 'ws' ? 0.1 : 0.07) + (hash(e.seed + k.charCodeAt(0)) * 0.05);
        if (hit > thr || (speed > 16 && d < reach * 0.8)) {
          const ge = { t: this.game.simTime, type: 'glass', win: k, p: wins[k].clone() };
          this.log.push(ge);
          this.applyGlass(ge, true);
        }
      }
    }

    applyGlass(ge, fx) {
      this.glass[ge.win] = true;
      const id = { ws: 1, rw: 2, sl: 3, sr: 4 }[ge.win];
      const win = this.model.body.userData.win, col = this.colAttr.array;
      const c = ge.win === 'ws' || ge.win === 'rw' ? BROKEN_WS : BROKEN_SIDE;
      for (let i = 0; i < win.length; i++) if (win[i] === id) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      this.colAttr.needsUpdate = true;
      setGlassGroups(this.model.body, this.glass);
      if (fx) {
        const wp = ge.p.clone().applyQuaternion(this.body.quat).add(this.body.pos);
        this.game.fx.glass(wp, this.body.vel, ge.win === 'ws' ? 90 : 60);
        this.game.audio.glass(wp);
      }
    }

    checkParts(e, ev) {
      for (let i = 0; i < this.model.parts.length; i++) {
        const p = this.model.parts[i];
        if (p.detached || p.fixed) continue;
        const d = p.center.distanceTo(e.p);
        const reach = e.rad + Math.max(...p.size) * 0.5;
        if (d > reach) continue;
        p.dmg += e.amt * (1 - d / reach) * 1.4;
        if (p.dmg > p.hp) {
          const de = { t: this.game.simTime, type: 'detach', part: i, vel: null };
          this.log.push(de);
          this.detachPart(i, e, ev);
          de.debrisId = p.debrisId;
        }
      }
    }

    detachPart(i, e, ev, replay) {
      const p = this.model.parts[i];
      if (p.detached) return;
      p.detached = true;
      this.partsLost++;
      this.cost += p.price || 0;
      const g = this.game, b = this.body;
      const s = this.spec;
      if (p.type === 'hood') this.paintRegion(v => BAYK.has(v.kind), v => v.z > s.zWs + 0.05 && v.z < s.L / 2 - 0.25, BAY);
      if (p.type === 'trunk') this.paintRegion(v => BAYK.has(v.kind), v => v.z < s.zRw - 0.05 && v.z > -s.L / 2 + 0.25, BAY);
      if (p.type === 'doorL' || p.type === 'doorR') this.paintRegion(v => (v.kind === 'paint' || v.kind === 'paintB' || v.kind === 'paintL' || v.kind === 'stripe') && Math.sign(v.x) === p.side, v => v.z > p.z0 && v.z < p.z1 && v.y > s.yb + 0.05 - s.comY, INTERIOR);
      if (p.glass) {
        const wp = p.center.clone().applyQuaternion(b.quat).add(b.pos);
        p.mesh.visible = false;
        if (!replay) { g.fx.glass(wp, b.vel, 30); g.audio.glass(wp, 0.5); }
        return;
      }
      if (replay) return; // replay places the mesh itself
      // spawn debris body
      const wc = p.center.clone().applyQuaternion(b.quat).add(b.pos);
      const sz = p.size.map(x => Math.max(0.1, x));
      const db = new root.CrashPhys.Body({ kind: 'part', mass: p.mass, size: sz, pos: wc, quat: b.quat, restitution: 0.25, friction: 0.5, angDamp: 0.2 });
      b.pointVel(wc, db.vel);
      if (e) {
        const push = e.d.clone().applyQuaternion(b.quat).multiplyScalar(-(1.5 + Math.random() * 3));
        db.vel.add(push); db.vel.y += 1.5 + Math.random() * 2.5;
        db.ang.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12);
      }
      db.collides = p.mass > 10;
      g.world.add(db);
      p.debrisId = db.id;
      g.addDebris(db, p, this);
    }

    paintRegion(kindTest, posTest, color) {
      const ud = this.model.body.userData, col = this.colAttr.array, orig = ud.orig;
      const v = { kind: '', x: 0, y: 0, z: 0 };
      for (let i = 0; i < ud.kinds.length; i++) {
        v.kind = ud.kinds[i]; v.x = orig[i * 3]; v.y = orig[i * 3 + 1]; v.z = ud.zAt[i];
        if (ud.win[i]) continue;
        if (kindTest(v) && posTest(v)) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
      }
      this.colAttr.needsUpdate = true;
    }

    checkWheels(e, ev) {
      const s = this.spec;
      for (let i = 0; i < 4; i++) {
        const w = this.veh.wheels[i];
        if (w.detached) continue;
        const wp = new V3(s.wheels[i].x, s.wheels[i].y - 0.2, s.wheels[i].z);
        const d = wp.distanceTo(e.p);
        const reach = e.rad + 0.35;
        if (d > reach) continue;
        const hit = e.amt * (1 - d / reach);
        w.toe += (hash(e.seed + i * 31) - 0.5) * hit * 0.5;
        w.toe = Math.max(-0.25, Math.min(0.25, w.toe));
        w.dmg = (w.dmg || 0) + hit;
        if (w.dmg > 0.42 + hash(e.seed * 13 + i) * 0.2 && ev.speed > 9) {
          const de = { t: this.game.simTime, type: 'wheel', wheel: i };
          this.log.push(de);
          this.detachWheel(i, e);
          de.debrisId = this.model.wheels[i].debrisId;
        }
      }
    }

    detachWheel(i, e, replay) {
      const w = this.veh.wheels[i], mw = this.model.wheels[i];
      if (w.detached) return;
      w.detached = true; mw.detached = true;
      this.partsLost++;
      this.cost += 450000;
      if (replay) return;
      const g = this.game, b = this.body;
      const lc = mw.g.position.clone();
      const wc = lc.applyQuaternion(b.quat).add(b.pos);
      const r = this.spec.wr;
      const db = new root.CrashPhys.Body({ kind: 'part', mass: 22, size: [0.26, r * 2, r * 2], pos: wc, quat: b.quat, restitution: 0.35, friction: 0.7, angDamp: 0.05 });
      b.pointVel(wc, db.vel);
      if (e) { db.vel.addScaledVector(e.d.clone().applyQuaternion(b.quat), -2.5); db.vel.y += 2; }
      db.ang.set(this.veh.wheels[i].spinVel || 6, Math.random() * 2, 0).applyQuaternion(b.quat);
      g.world.add(db);
      mw.debrisId = db.id;
      mw.mesh = mw.g; mw.center = new V3(); mw.wheel = true;
      g.addDebris(db, mw, this);
    }

    // ---------- snapshots for replay ----------
    snapshot() {
      const m = this.model;
      return {
        body: new Float32Array(m.body.attributes.position.array),
        col: new Float32Array(this.colAttr.array),
        parts: m.parts.map(p => ({ arr: new Float32Array(p.mesh.geometry.attributes.position.array), detached: p.detached, visible: p.mesh.visible, dmg: p.dmg })),
        wheels: this.veh.wheels.map(w => ({ detached: w.detached, toe: w.toe, dmg: w.dmg || 0 })),
        pts: this.body.pts.map(p => p.clone()),
        glass: Object.assign({}, this.glass), zone: Object.assign({}, this.zone),
        cost: this.cost, partsLost: this.partsLost, totalCrush: this.totalCrush, eh: this.veh.engineHealth
      };
    }
    restore(sn, live) {
      const m = this.model;
      m.body.attributes.position.array.set(sn.body); m.body.attributes.position.needsUpdate = true; this.dirty.add(m.body);
      this.colAttr.array.set(sn.col); this.colAttr.needsUpdate = true;
      m.parts.forEach((p, i) => {
        const ps = sn.parts[i];
        p.mesh.geometry.attributes.position.array.set(ps.arr);
        p.mesh.geometry.attributes.position.needsUpdate = true; this.dirty.add(p.mesh.geometry);
        p.detached = ps.detached; p.mesh.visible = ps.visible; p.dmg = ps.dmg;
        this.placePart(p, live);
      });
      this.veh.wheels.forEach((w, i) => { const ws = sn.wheels[i]; w.detached = ws.detached; w.toe = ws.toe; w.dmg = ws.dmg; m.wheels[i].detached = ws.detached; this.placeWheel(i, live); });
      this.body.pts.forEach((p, i) => p.copy(sn.pts[i]));
      this.glass = Object.assign({}, sn.glass); this.zone = Object.assign({}, sn.zone);
      setGlassGroups(m.body, this.glass);
      this.cost = sn.cost; this.partsLost = sn.partsLost; this.totalCrush = sn.totalCrush; this.veh.engineHealth = sn.eh;
    }
    // put a part's mesh back on the car (attached) or leave it on its debris holder
    placePart(p, live) {
      if (!p.detached || p.glass) {
        const home = p.home || this.model.group; if (p.mesh.parent !== home) { home.add(p.mesh); p.mesh.position.set(0, 0, 0); p.mesh.quaternion.identity(); }
      } else if (live && p.holder) {
        if (p.mesh.parent !== p.holder) { p.holder.add(p.mesh); p.mesh.position.copy(p.center).negate(); p.mesh.quaternion.identity(); }
      }
    }
    placeWheel(i, live) {
      const mw = this.model.wheels[i];
      if (!mw.detached) { if (mw.g.parent !== this.model.group) this.model.group.add(mw.g); mw.g.quaternion.identity(); }
      else if (live && mw.holder && mw.g.parent !== mw.holder) { mw.holder.add(mw.g); mw.g.position.set(0, 0, 0); mw.g.quaternion.identity(); }
    }
    // bake log entries older than t into the base snapshot (keeps replay window bounded)
    bake(t) {
      if (!this.log.length || this.log[0].t >= t) return;
      // temporarily switch to base state, apply old events, store, then restore live state
      const live = this.snapshot();
      this.restore(this.base, false);
      while (this.log.length && this.log[0].t < t) this.applyLogged(this.log.shift(), false);
      this.base = this.snapshot();
      this.restore(live, true);
      this.baseTime = t;
    }
    applyLogged(e, fx) {
      if (e.type === 'deform') this.applyDeform(e);
      else if (e.type === 'glass') this.applyGlass(e, fx);
      else if (e.type === 'detach') {
        const p = this.model.parts[e.part];
        if (p.glass) { p.detached = true; p.mesh.visible = false; if (fx) { const wp = p.center.clone().applyQuaternion(this.body.quat).add(this.body.pos); this.game.fx.glass(wp, this.body.vel, 30); } }
        else { this.detachPart(e.part, null, null, true); this.placePart(p, true); }
      } else if (e.type === 'wheel') { this.detachWheel(e.wheel, null, true); this.placeWheel(e.wheel, true); }
    }

    // ---------- per-frame visual sync ----------
    sync() {
      const g = this.model.group, b = this.body;
      g.position.copy(b.pos); g.quaternion.copy(b.quat);
      const s = this.spec;
      for (let i = 0; i < 4; i++) {
        const mw = this.model.wheels[i], w = this.veh.wheels[i];
        if (mw.detached) continue;
        mw.g.position.copy(w.center); mw.g.position.x += mw.dx || 0;
        const st = (w.front ? this.veh.steer : 0) + w.toe;
        mw.g.rotation.set(0, st, 0);
        mw.spin.rotation.x = w.spin;
      }
      if (this.dirty.size) { for (const geo of this.dirty) geo.computeVertexNormals(); this.dirty.clear(); }
      // roll counting
      const up = _v.set(0, 1, 0).applyQuaternion(b.quat);
      const a = this.lastUp.angleTo(up);
      if (a < 1) this.rollAcc += a;
      this.lastUp.copy(up);
      if (this.rollAcc > Math.PI * 2) { this.rollAcc -= Math.PI * 2; this.rolls++; }
      if (this.veh.onGroundWheels >= 3 && up.y > 0.9) this.rollAcc = 0;
    }

    damagePct() {
      const z = this.zone;
      const v = (z.front + z.rear + z.left + z.right + z.top) / 3.2 + this.partsLost * 0.025;
      return Math.min(100, Math.round(v * 100));
    }

    dispose() {
      const g = this.game;
      g.scene.remove(this.model.group);
      g.world.remove(this.body);
      const i = g.world.cars.indexOf(this.veh); if (i >= 0) g.world.cars.splice(i, 1);
      this.model.group.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    }
  }

  root.Car = Car;
})(typeof window !== 'undefined' ? window : globalThis);

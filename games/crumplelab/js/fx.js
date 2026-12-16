/* 찌그럭 랩 — particles, skid marks and synthesized sound */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3;

  const VS = `
    attribute float size; attribute float alpha; attribute vec3 color;
    varying float vA; varying vec3 vC;
    uniform float scale;
    void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0);
      gl_PointSize = size * scale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`;
  const FS = `
    varying float vA; varying vec3 vC; uniform float soft;
    void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c)*2.0; if(d>1.0) discard;
      float a = mix(1.0 - step(0.85, d), 1.0 - d*d, soft); gl_FragColor = vec4(vC, a * vA); }`;

  class Particles {
    constructor(scene, cap, opts) {
      this.cap = cap; this.n = 0;
      this.pos = new Float32Array(cap * 3); this.vel = new Float32Array(cap * 3);
      this.col = new Float32Array(cap * 3); this.alpha = new Float32Array(cap); this.size = new Float32Array(cap);
      this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.s0 = new Float32Array(cap); this.s1 = new Float32Array(cap);
      this.grav = opts.grav != null ? opts.grav : 9.8; this.drag = opts.drag || 0; this.bounce = opts.bounce || 0;
      this.ground = opts.ground;
      const g = this.geo = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
      g.setDrawRange(0, 0);
      this.mat = new THREE.ShaderMaterial({
        vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
        blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { scale: { value: 600 }, soft: { value: opts.soft ? 1 : 0 } }
      });
      this.points = new THREE.Points(g, this.mat);
      this.points.frustumCulled = false;
      this.points.renderOrder = opts.order || 2;
      scene.add(this.points);
      this.fadeIn = !!opts.fadeIn;
    }
    emit(p, v, color, size0, size1, life) {
      let i;
      if (this.n < this.cap) i = this.n++;
      else { i = Math.floor(Math.random() * this.cap); }
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.vel[i * 3] = v.x; this.vel[i * 3 + 1] = v.y; this.vel[i * 3 + 2] = v.z;
      this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
      this.s0[i] = size0; this.s1[i] = size1; this.life[i] = 0; this.max[i] = life;
      this.size[i] = size0; this.alpha[i] = 1;
    }
    update(dt, groundFn) {
      let n = this.n;
      for (let i = 0; i < n; i++) {
        this.life[i] += dt;
        if (this.life[i] >= this.max[i]) { // swap remove
          n--; this.copy(n, i); i--; continue;
        }
        const i3 = i * 3;
        this.vel[i3 + 1] -= this.grav * dt;
        if (this.drag) { const k = 1 - this.drag * dt; this.vel[i3] *= k; this.vel[i3 + 1] *= k; this.vel[i3 + 2] *= k; }
        this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
        if (groundFn && this.bounce >= 0) {
          const h = groundFn(this.pos[i3], this.pos[i3 + 2]) + 0.02;
          if (this.pos[i3 + 1] < h) { this.pos[i3 + 1] = h; this.vel[i3 + 1] *= -this.bounce; this.vel[i3] *= 0.6; this.vel[i3 + 2] *= 0.6; }
        }
        const t = this.life[i] / this.max[i];
        this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
        this.alpha[i] = this.fadeIn ? Math.min(1, t * 6) * (1 - t) : (1 - t * t);
      }
      this.n = n;
      const g = this.geo;
      g.setDrawRange(0, n);
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      g.attributes.alpha.needsUpdate = true; g.attributes.size.needsUpdate = true;
    }
    copy(from, to) {
      if (from === to) return;
      for (let k = 0; k < 3; k++) { this.pos[to * 3 + k] = this.pos[from * 3 + k]; this.vel[to * 3 + k] = this.vel[from * 3 + k]; this.col[to * 3 + k] = this.col[from * 3 + k]; }
      this.life[to] = this.life[from]; this.max[to] = this.max[from]; this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from];
      this.size[to] = this.size[from]; this.alpha[to] = this.alpha[from];
    }
    clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
    setScale(px) { this.mat.uniforms.scale.value = px; }
  }

  const _p = new V3(), _v = new V3();
  const C = (h) => new THREE.Color(h);
  const SPARK = [C(0xfff1a8), C(0xffc44d), C(0xff8a1f)], GLASS = [C(0xdff3ff), C(0xb9d8e6), C(0xffffff)];
  const SMOKE = C(0x55595e), DUST = C(0xb9a98c), FIRE = [C(0xff9b2f), C(0xffd25a), C(0xff5a1f)], CHIP = [C(0x2b2e33), C(0x5d6066)];

  class FX {
    constructor(scene, groundFn, quality) {
      this.groundFn = groundFn;
      this.mult = quality === 0 ? 0.45 : quality === 1 ? 0.8 : 1;
      this.sparks = new Particles(scene, 700, { additive: true, grav: 9.8, drag: 0.6, bounce: 0.3, order: 4 });
      this.glassP = new Particles(scene, 900, { grav: 9.8, drag: 0.3, bounce: 0.25, order: 3 });
      this.chips = new Particles(scene, 300, { grav: 9.8, drag: 0.2, bounce: 0.2, order: 3 });
      this.smoke = new Particles(scene, 260, { grav: -0.6, drag: 1.2, soft: true, fadeIn: true, order: 5, bounce: -1 });
      this.fire = new Particles(scene, 200, { additive: true, grav: -2.5, drag: 1.5, soft: true, order: 6, bounce: -1 });
      this.dust = new Particles(scene, 300, { grav: -0.2, drag: 1.6, soft: true, fadeIn: true, order: 5, bounce: -1 });
      this.all = [this.sparks, this.glassP, this.chips, this.smoke, this.fire, this.dust];
      // skid marks
      const cap = quality === 0 ? 300 : 900;
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
      this.skidMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      this.skid = new THREE.InstancedMesh(g, this.skidMat, cap);
      this.skid.count = 0; this.skid.frustumCulled = false; this.skidCap = cap; this.skidI = 0;
      scene.add(this.skid);
      this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new V3();
    }
    rnd(a) { return (Math.random() - 0.5) * a; }
    spark(p, v, n) {
      n = Math.round(n * this.mult);
      for (let i = 0; i < n; i++) {
        _v.set(v.x * 0.4 + this.rnd(6), Math.random() * 4 + 0.5, v.z * 0.4 + this.rnd(6));
        this.sparks.emit(p, _v, SPARK[i % 3], 0.09, 0.02, 0.25 + Math.random() * 0.5);
      }
    }
    glass(p, v, n) {
      n = Math.round(n * this.mult);
      for (let i = 0; i < n; i++) {
        _p.set(p.x + this.rnd(0.8), p.y + this.rnd(0.4), p.z + this.rnd(0.8));
        _v.set(v.x * 0.6 + this.rnd(7), Math.random() * 4.5, v.z * 0.6 + this.rnd(7));
        this.glassP.emit(_p, _v, GLASS[i % 3], 0.06 + Math.random() * 0.05, 0.05, 1.6 + Math.random() * 1.5);
      }
    }
    debris(p, v, n) {
      n = Math.round(n * this.mult);
      for (let i = 0; i < n; i++) {
        _v.set(v.x * 0.5 + this.rnd(6), Math.random() * 4, v.z * 0.5 + this.rnd(6));
        this.chips.emit(p, _v, CHIP[i % 2], 0.07 + Math.random() * 0.06, 0.06, 2 + Math.random() * 2);
      }
    }
    puff(p, n, big) {
      n = Math.max(1, Math.round(n * this.mult));
      for (let i = 0; i < n; i++) {
        _p.set(p.x + this.rnd(1), p.y + this.rnd(0.4), p.z + this.rnd(1));
        _v.set(this.rnd(2), 0.6 + Math.random(), this.rnd(2));
        this.dust.emit(_p, _v, DUST, big ? 1.2 : 0.7, big ? 4.5 : 2.6, 1.4 + Math.random() * 1.2);
      }
    }
    engineSmoke(p, heavy) {
      _v.set(this.rnd(0.6), 1.2 + Math.random(), this.rnd(0.6));
      const c = heavy ? C(0x2b2d30) : SMOKE;
      this.smoke.emit(p, _v, c, 0.5, heavy ? 3.6 : 2.4, 2.2 + Math.random());
    }
    flame(p) {
      _v.set(this.rnd(0.8), 1.5 + Math.random() * 1.5, this.rnd(0.8));
      _p.set(p.x + this.rnd(0.5), p.y, p.z + this.rnd(0.5));
      this.fire.emit(_p, _v, FIRE[Math.floor(Math.random() * 3)], 0.7, 0.15, 0.45 + Math.random() * 0.4);
    }
    tyreSmoke(p) {
      _v.set(this.rnd(1), 0.5 + Math.random() * 0.5, this.rnd(1));
      this.smoke.emit(p, _v, C(0xd9dadc), 0.4, 2.2, 1.0 + Math.random() * 0.6);
    }
    skidAt(a, b, w) {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len < 0.05 || len > 3) return;
      this._q.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(dx, dz));
      _p.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.02, (a.z + b.z) / 2);
      this._s.set(w, 1, len + 0.04);
      this._m.compose(_p, this._q, this._s);
      this.skid.setMatrixAt(this.skidI, this._m);
      this.skidI = (this.skidI + 1) % this.skidCap;
      this.skid.count = Math.min(this.skidCap, this.skid.count + 1);
      this.skid.instanceMatrix.needsUpdate = true;
    }
    clearSkids() { this.skid.count = 0; this.skidI = 0; }
    update(dt) { for (const s of this.all) s.update(dt, this.groundFn); }
    clear() { for (const s of this.all) s.clear(); }
    setScale(px) { for (const s of this.all) s.setScale(px); }
  }

  // ---------- sound ----------
  class Audio {
    constructor() { this.ctx = null; this.on = true; this.vol = 0.8; this.lastCrash = 0; }
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = this.on ? this.vol : 0; this.master.connect(c.destination);
      // noise buffer
      const len = c.sampleRate * 1.5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
      // engine
      this.eo1 = c.createOscillator(); this.eo1.type = 'sawtooth';
      this.eo2 = c.createOscillator(); this.eo2.type = 'square';
      this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 600; this.ef.Q.value = 2;
      this.eg = c.createGain(); this.eg.gain.value = 0;
      const g2 = c.createGain(); g2.gain.value = 0.5;
      this.eo1.connect(this.ef); this.eo2.connect(g2); g2.connect(this.ef); this.ef.connect(this.eg); this.eg.connect(this.master);
      this.eo1.start(); this.eo2.start();
      // tyre squeal
      this.sq = c.createBufferSource(); this.sq.buffer = buf; this.sq.loop = true;
      this.sqf = c.createBiquadFilter(); this.sqf.type = 'bandpass'; this.sqf.frequency.value = 1300; this.sqf.Q.value = 7;
      this.sqg = c.createGain(); this.sqg.gain.value = 0;
      this.sq.connect(this.sqf); this.sqf.connect(this.sqg); this.sqg.connect(this.master); this.sq.start();
      // scrape
      this.sc = c.createBufferSource(); this.sc.buffer = buf; this.sc.loop = true;
      this.scf = c.createBiquadFilter(); this.scf.type = 'bandpass'; this.scf.frequency.value = 2600; this.scf.Q.value = 2;
      this.scg = c.createGain(); this.scg.gain.value = 0;
      this.sc.connect(this.scf); this.scf.connect(this.scg); this.scg.connect(this.master); this.sc.start();
    }
    setOn(on) { this.on = on; if (this.master) this.master.gain.value = on ? this.vol : 0; }
    engine(rpm01, load, rate) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime, r = rate || 1;
      const f = (38 + rpm01 * 120) * r;
      this.eo1.frequency.setTargetAtTime(f, t, 0.05); this.eo2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
      this.ef.frequency.setTargetAtTime(300 + rpm01 * 1400 + load * 400, t, 0.06);
      this.eg.gain.setTargetAtTime(0.05 + load * 0.08 + rpm01 * 0.05, t, 0.08);
    }
    squeal(a) { if (this.ctx) this.sqg.gain.setTargetAtTime(Math.min(0.22, a * 0.25), this.ctx.currentTime, 0.05); }
    scrape(a) { if (this.ctx) this.scg.gain.setTargetAtTime(Math.min(0.25, a * 0.3), this.ctx.currentTime, 0.04); }
    silence() { if (!this.ctx) return; const t = this.ctx.currentTime; this.eg.gain.setTargetAtTime(0, t, 0.05); this.sqg.gain.setTargetAtTime(0, t, 0.05); this.scg.gain.setTargetAtTime(0, t, 0.05); }
    burst(dur, type, freq, q, gain, rate) {
      const c = this.ctx, t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate || 1;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master);
      s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    }
    crash(intensity, slow) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCrash < 0.05) return;
      this.lastCrash = now;
      const k = Math.min(1, intensity), r = slow ? 0.55 : 1;
      // 녹음한 소리가 있으면 그걸 써요(ElevenLabs). 없으면 아래 합성음
      if (root.kkSample && this.on) {
        if (root.kkSample('crash', { pitch: r * (0.9 + Math.random() * 0.2), vol: (0.45 + k * 0.55) * this.vol })) { root.kkSample('crash2', { pitch: r * (0.85 + Math.random() * 0.3), vol: (0.3 + k * 0.5) * this.vol, delay: 0.03 }); return; }
      }
      this.burst(0.35 + k * 0.6, 'lowpass', 900 * r, 0.7, 0.5 + k * 0.6, r);
      // thump
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(90 * r, t); o.frequency.exponentialRampToValueAtTime(35 * r, t + 0.3);
      const g = c.createGain(); g.gain.setValueAtTime(0.6 * k + 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.45);
      // metal clangs
      for (let i = 0; i < 2 + Math.round(k * 3); i++) this.burst(0.25 + Math.random() * 0.5 * k, 'bandpass', (300 + Math.random() * 900) * r, 14, 0.25 + k * 0.25, r);
    }
    glass(p, k) {
      if (!this.ctx) return;
      if (root.kkSample && this.on && root.kkSample('glass', { pitch: 0.95 + Math.random() * 0.15, vol: 0.7 * (k || 1) * this.vol })) return;
      const c = this.ctx, t = c.currentTime;
      this.burst(0.5, 'highpass', 3200, 0.8, 0.22 * (k || 1));
      for (let i = 0; i < 6; i++) {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2600 + Math.random() * 3800;
        const g = c.createGain(); const st = t + Math.random() * 0.35;
        g.gain.setValueAtTime(0.0001, t); g.gain.setValueAtTime(0.06 * (k || 1), st); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.12);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(st + 0.15);
      }
    }
    click() { if (!this.ctx) return; if (root.kkSample && this.on && root.kkSample('click', { vol: 0.6 * this.vol })) return; this.burst(0.05, 'highpass', 2000, 1, 0.15); }
  }

  root.CrashFX = { FX, Audio, Particles };
})(typeof window !== 'undefined' ? window : globalThis);

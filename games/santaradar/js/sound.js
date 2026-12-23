/* 소리: 파일 없이 Web Audio로 직접 만들어요. */
(function () {
  'use strict';
  const VOL = 0.5;
  let ctx = null, master = null;
  let on = Store.get('sr_sound') !== 'off';

  function ensure() {
    if (!on || document.hidden) return null; // 앱이 뒤에 있을 때는 소리를 내지 않아요
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = VOL;
        master.connect(ctx.destination);
      }
      if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {});
    } catch (e) { return null; }
    return ctx;
  }

  function tone(freq, t0, dur, type, vol, slideTo) {
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime + t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + t0 + dur);
    g.gain.setValueAtTime(0.0001, c.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, c.currentTime + t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t0 + dur);
    o.connect(g); g.connect(master);
    o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + dur + 0.05);
  }
  function bell(freq, t0, vol) {
    tone(freq, t0 || 0, 0.9, 'sine', vol || 0.22);
    tone(freq * 2.01, t0 || 0, 0.5, 'sine', (vol || 0.22) * 0.35);
    tone(freq * 3.02, t0 || 0, 0.25, 'triangle', (vol || 0.22) * 0.15);
  }
  function noise(t0, dur, vol, hp) {
    const c = ensure(); if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 3000;
    const g = c.createGain(); g.gain.value = vol || 0.1;
    s.connect(f); f.connect(g); g.connect(master);
    s.start(c.currentTime + t0);
  }

  // 썰매 방울 소리
  function sleigh() { for (let i = 0; i < 6; i++) noise(i * 0.07, 0.08, 0.06, 6000); bell(1568, 0, 0.08); }
  // 짧은 캐럴 한 소절 (옛 민요 멜로디, 저작권 기간이 끝난 곡)
  function jingle() {
    const E = 659, G = 784, C = 523, D = 587;
    const notes = [[E, 0], [E, .2], [E, .4], [E, .7], [E, .9], [E, 1.1], [E, 1.4], [G, 1.6], [C, 1.8], [D, 2.0], [E, 2.25]];
    notes.forEach(([f, t]) => bell(f, t, 0.16));
    sleigh();
  }
  // 게임 배경음: 옛 캐럴(저작권 기간 끝난 곡) 후렴을 작은 종소리로 반복
  const MEL = (() => {
    const N = { C: 523, D: 587, E: 659, F: 698, G: 784, G3: 392, C3: 262, F3: 349 };
    const seq = [
      ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', .5], ['E', 4],
      ['F', 1], ['F', 1], ['F', 1.5], ['F', .5], ['F', 1], ['E', 1], ['E', 1], ['E', .5], ['E', .5], ['E', 1], ['D', 1], ['D', 1], ['E', 1], ['D', 2], ['G', 2],
      ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['E', 1], ['E', 2], ['E', 1], ['G', 1], ['C', 1.5], ['D', .5], ['E', 4],
      ['F', 1], ['F', 1], ['F', 1.5], ['F', .5], ['F', 1], ['E', 1], ['E', 1], ['E', .5], ['E', .5], ['G', 1], ['G', 1], ['F', 1], ['D', 1], ['C', 4],
    ];
    let t = 0; const out = [];
    for (const [n, d] of seq) { out.push([N[n], t, d]); t += d; }
    return { notes: out, len: t };
  })();
  const music = {
    timer: 0, start0: 0, idx: 0, loop: 0, beat: 0.27,
    start() {
      const c = ensure(); if (!c || this.timer) return;
      this.start0 = c.currentTime + 0.1; this.idx = 0; this.loop = 0;
      this.timer = setInterval(() => this.tick(), 120);
      this.tick();
    },
    stop() { clearInterval(this.timer); this.timer = 0; },
    tick() {
      if (!on || !ctx) { this.stop(); return; }
      const ahead = ctx.currentTime + 0.4;
      for (;;) {
        const [f, b] = MEL.notes[this.idx];
        const at = this.start0 + (this.loop * MEL.len + b) * this.beat;
        if (at > ahead) break;
        const rel = at - ctx.currentTime;
        if (rel > -0.05) {
          tone(f, Math.max(0, rel), 0.35, 'triangle', 0.045);
          if (b % 2 === 0) tone(f / 2, Math.max(0, rel), 0.3, 'sine', 0.03);
        }
        this.idx++;
        if (this.idx >= MEL.notes.length) { this.idx = 0; this.loop++; }
      }
    },
  };

  const S = {
    get on() { return on; },
    toggle() {
      on = !on;
      Store.set('sr_sound', on ? 'on' : 'off');
      if (on) {
        ensure();
        if (master) master.gain.value = VOL;
        bell(1047, 0, 0.2);
        if (window.Game && Game.state === 'play') music.start();
      } else {
        music.stop();
        if (master) master.gain.value = 0; // 이미 예약된 소리도 바로 조용해져요
      }
      return on;
    },
    // 앱이 뒤로 가면 소리를 멈추고, 돌아오면 이어요
    background(hidden) {
      if (!ctx) return;
      if (hidden) ctx.suspend().catch(() => {});
      else ensure();
    },
    unlock() { ensure(); },
    tap() { tone(880, 0, 0.08, 'triangle', 0.12); },
    bell(f) { bell(f || 1047); },
    jingle,
    sleigh,
    drop() { tone(700, 0, 0.18, 'sine', 0.12, 300); },
    hit(combo) { const b = 784 * Math.pow(1.06, Math.min(combo || 0, 10)); bell(b, 0, 0.2); bell(b * 1.5, 0.08, 0.14); },
    star() { [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, i * 0.07, 0.14)); },
    miss() { tone(200, 0, 0.25, 'triangle', 0.18, 90); noise(0, 0.15, 0.05, 800); },
    hurt() { tone(330, 0, 0.18, 'square', 0.08, 160); tone(250, 0.15, 0.3, 'square', 0.08, 110); },
    over() { [784, 659, 523, 392].forEach((f, i) => bell(f, i * 0.18, 0.16)); },
    scanTick() { tone(1200, 0, 0.05, 'square', 0.04); },
    success() { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.09, 0.15)); },
    whoosh() { noise(0, 0.6, 0.08, 1500); tone(400, 0, 0.6, 'sine', 0.05, 1600); },
    pop() { tone(500, 0, 0.12, 'sine', 0.15, 1100); },
    music,
    gold() { [1319, 1760, 2093, 2637].forEach((f, i) => bell(f, i * 0.05, 0.13)); },
    bump() { tone(260, 0, 0.12, 'square', 0.06, 180); noise(0, 0.12, 0.05, 1200); },
  };
  window.Sound = S;
})();

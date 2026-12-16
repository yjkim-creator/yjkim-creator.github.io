/*
 * 뽀짝 대작전 — 소리 (효과음 + 배경음악)
 * 모든 소리는 코드로 만들어요. 소리 파일이 없어서 용량이 거의 0이에요.
 */
(function (root) {
  'use strict';
  const SAMPLE = {
    hit: { r: 0.2, v: 0.6 }, die_ham: { p: 1.5, v: 0.7 }, die_pen: { p: 0.9 }, die_bun: { p: 1.2, v: 0.7 },
    train_ham: { s: 'train', p: 1.2 }, train_pen: { s: 'train', p: 0.85 }, train_bun: { s: 'train', p: 1.4 },
    pop: { r: 0.2 }, collapse: { v: 0.9 },
  };
  const Sound = {
    ac: null, master: null, sfxOn: true, musicOn: true, last: {}, music: null, sfxVol: 0.8, musicVol: 0.6,
    init() {
      if (!this.ac) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        this.ac = new AC();
        this.master = this.ac.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ac.destination);
        this.musicBus = this.ac.createGain(); this.musicBus.gain.value = 0.0001; this.musicBus.connect(this.master);
        this.sfxBus = this.ac.createGain(); this.sfxBus.gain.value = this.sfxVol; this.sfxBus.connect(this.master);
      }
      if (this.ac.state === 'suspended') this.ac.resume();
    },
    tone(f1, f2, dur, type, vol, delay, bus) {
      if (!this.ac) return;
      const t0 = this.ac.currentTime + (delay || 0);
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(bus || this.sfxBus || this.master); o.start(t0); o.stop(t0 + dur + 0.05);
    },
    // 짧은 잡음 (쿵, 와르르): 버퍼를 한 번 만들어 다시 써요
    noise(dur, vol, delay, lp) {
      if (!this.ac) return;
      if (!this.nbuf) { const n = this.ac.sampleRate; this.nbuf = this.ac.createBuffer(1, n, n); const d = this.nbuf.getChannelData(0); let x = 1; for (let i = 0; i < n; i++) { x = (x * 16807) % 2147483647; d[i] = (x / 2147483647) * 2 - 1; } }
      const t0 = this.ac.currentTime + (delay || 0);
      const src = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
      src.buffer = this.nbuf; f.type = 'lowpass'; f.frequency.value = lp || 900;
      g.gain.setValueAtTime(vol || 0.1, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(g).connect(this.sfxBus || this.master); src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
    },
    play(name) {
      if (!this.sfxOn || !this.ac) return;
      const now = performance.now();
      const gap = name === 'hit' ? 110 : name.startsWith('die_') ? 70 : 80;
      if (this.last[name] && now - this.last[name] < gap) return;
      this.last[name] = now;
      // ElevenLabs 녹음 소리(kk-sfx.js) 먼저, 못 틀면 아래 합성 소리. 진영별 생산음은 같은 소리를 높낮이로 나눠요.
      if (root.kkSample) {
        const o = SAMPLE[name] || {};
        if (root.kkSample(o.s || name, { pitch: (o.p || 1) * (o.r ? 1 + (Math.random() - 0.5) * o.r : 1), vol: this.sfxVol / 0.8 * (o.v || 1) })) return;
      }
      switch (name) {
        case 'tap': this.tone(880, 1180, 0.05, 'sine', 0.06); break;
        case 'open': this.tone(520, 780, 0.09, 'triangle', 0.07); this.tone(780, 1040, 0.08, 'sine', 0.04, 0.05); break;
        case 'closeS': this.tone(700, 480, 0.08, 'triangle', 0.06); break;
        case 'select': this.tone(660, 880, 0.06, 'triangle', 0.08); break;
        case 'cmd': this.tone(520, 700, 0.07, 'sine', 0.1); break;
        case 'deny': this.tone(300, 200, 0.15, 'square', 0.04); break;
        case 'train': this.tone(700, 1050, 0.12, 'triangle', 0.1); break;
        case 'built': this.tone(523, 523, 0.1, 'triangle', 0.12); this.tone(784, 784, 0.16, 'triangle', 0.12, 0.09); break;
        case 'pop': this.tone(900, 300, 0.12, 'sine', 0.06); break;
        case 'boom': this.tone(160, 60, 0.25, 'sawtooth', 0.05); this.noise(0.25, 0.07, 0, 900); break;
        case 'alert': this.tone(880, 660, 0.15, 'square', 0.05); this.tone(880, 660, 0.15, 'square', 0.05, 0.2); break;
        case 'coin': this.tone(1320, 1320, 0.07, 'square', 0.04); this.tone(1760, 1760, 0.12, 'square', 0.04, 0.07); break;
        case 'match': [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.18, 'triangle', 0.1, i * 0.07)); break;
        case 'whoosh': this.tone(300, 1200, 0.18, 'sine', 0.04); break;
        case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f, 0.24, 'triangle', 0.13, i * 0.12)); [1046, 1318, 1568].forEach((f) => this.tone(f, f, 0.6, 'sine', 0.06, 0.66)); this.noise(0.12, 0.05, 0.66, 3000); break;
        case 'lose': [440, 392, 330, 262].forEach((f, i) => this.tone(f, f * 0.98, 0.28, 'triangle', 0.11, i * 0.16)); break;
        case 'tierup': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, f, 0.3, 'sine', 0.1, i * 0.08)); break;
        // 맞을 때: 작고 둥근 톡
        case 'hit': this.tone(520 + Math.random() * 120, 240, 0.05, 'sine', 0.035); this.noise(0.04, 0.02, 0, 1800); break;
        // 쓰러질 때: 진영마다 다른 소리 (햄찌 찍, 펭귄 꽥, 토끼 뿅)
        case 'die_ham': this.tone(1500, 2300, 0.05, 'sine', 0.05); this.tone(2100, 900, 0.09, 'sine', 0.04, 0.05); break;
        case 'die_pen': this.tone(420, 300, 0.09, 'square', 0.025); this.tone(380, 260, 0.1, 'square', 0.022, 0.08); break;
        case 'die_bun': this.tone(300, 1300, 0.12, 'triangle', 0.06); this.tone(1300, 1600, 0.06, 'sine', 0.03, 0.11); break;
        // 건물 무너짐: 낮은 쿵 + 와르르 + 반짝
        case 'collapse': this.tone(120, 40, 0.5, 'sine', 0.16); this.noise(0.55, 0.12, 0, 700); this.noise(0.3, 0.06, 0.18, 1400); [1046, 1318, 1568].forEach((f, i) => this.tone(f, f, 0.18, 'triangle', 0.04, 0.35 + i * 0.07)); break;
        // 진영별 생산 소리
        case 'train_ham': this.tone(760, 1140, 0.08, 'triangle', 0.09); this.tone(1140, 1520, 0.07, 'sine', 0.05, 0.07); break;
        case 'train_pen': this.tone(520, 700, 0.09, 'square', 0.035); this.tone(700, 940, 0.09, 'triangle', 0.07, 0.08); break;
        case 'train_bun': [784, 988, 1175].forEach((f, i) => this.tone(f, f * 1.01, 0.08, 'triangle', 0.07, i * 0.05)); break;
        case 'emote': this.tone(990, 1320, 0.08, 'sine', 0.06); this.tone(1320, 1580, 0.08, 'sine', 0.05, 0.07); break;
      }
    },
    // ---------- 배경음악: 부드러운 오르골 + 낮은 패드, 아주 작게 ----------
    SONGS: {
      home: { bpm: 84, root: 60, prog: [[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [7, 11, 14, 17]], mel: [12, 16, 19, 16, 14, 12, 11, 7] },
      battle: { bpm: 112, root: 57, prog: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [7, 10, 14, 17]], mel: [12, 15, 19, 17, 15, 12, 10, 12] },
      // 진영별 전투곡: 햄찌는 통통 튀는 장조, 펭귄은 시원한 단조 행진, 토끼는 3박자 왈츠
      battle_ham: { bpm: 120, root: 60, lead: 'square', lv: 0.012, drum: 1, prog: [[0, 4, 7, 12], [5, 9, 12, 16], [7, 11, 14, 19], [0, 4, 7, 12]], mel: [12, 16, 19, 16, 21, 19, 16, 14] },
      battle_pen: { bpm: 108, root: 55, lead: 'triangle', lv: 0.02, drum: 1, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 7]], mel: [12, 10, 15, 12, 19, 17, 15, 14] },
      battle_bun: { bpm: 126, root: 62, lead: 'sine', lv: 0.024, bar: 6, prog: [[0, 4, 7, 11], [2, 5, 9, 12], [-3, 0, 4, 7], [-5, -1, 2, 7]], mel: [12, 11, 12, 16, 14, 12, 9, 7] },
    },
    setMusic(name) {
      if (!this.ac) return;
      if (this.music && this.music.name === name) return;
      this.music = name ? { name, step: 0, next: this.ac.currentTime + 0.1 } : null;
      const target = name && this.musicOn ? 0.5 * this.musicVol + 0.0001 : 0.0001;
      this.musicBus.gain.cancelScheduledValues(this.ac.currentTime);
      this.musicBus.gain.setTargetAtTime(target, this.ac.currentTime, 0.6);
    },
    setMusicOn(on) { this.musicOn = on; if (this.ac) { this.musicBus.gain.setTargetAtTime(on && this.music ? 0.5 * this.musicVol + 0.0001 : 0.0001, this.ac.currentTime, 0.3); } },
    // 음량 (0~1). 효과음과 배경음을 따로 조절해요
    setVolume(sfx, music) {
      if (sfx !== undefined) this.sfxVol = Math.max(0, Math.min(1, sfx));
      if (music !== undefined) this.musicVol = Math.max(0, Math.min(1, music));
      if (!this.ac) return;
      this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ac.currentTime, 0.05);
      this.musicBus.gain.setTargetAtTime(this.musicOn && this.music ? 0.5 * this.musicVol + 0.0001 : 0.0001, this.ac.currentTime, 0.1);
    },
    tick() {
      if (!this.ac || !this.music || !this.musicOn) return;
      const S = this.SONGS[this.music.name]; if (!S) return;
      const beat = 60 / S.bpm / 2; // 8분음표
      const f = (n) => 440 * Math.pow(2, (n - 69) / 12);
      while (this.music.next < this.ac.currentTime + 0.4) {
        const st = this.music.step, t = this.music.next - this.ac.currentTime;
        const bar = S.bar || 8;
        const chord = S.prog[Math.floor(st / bar) % S.prog.length];
        if (st % bar === 0) for (const n of chord.slice(0, 3)) this.tone(f(S.root + n - 12), f(S.root + n - 12), beat * bar, 'sine', 0.025, t, this.musicBus);
        const arp = S.bar === 6 ? chord[[0, 1, 2, 1, 2, 1][st % 6]] : chord[st % 4];
        this.tone(f(S.root + arp + 12), f(S.root + arp + 12) * 0.999, beat * 1.6, 'triangle', 0.018, t, this.musicBus);
        if (st % 2 === 0 && st % (bar * 2) >= bar) { const m = S.mel[(st / 2) % S.mel.length]; this.tone(f(S.root + m + 12), f(S.root + m + 12), beat * 1.8, S.lead || 'sine', S.lv || 0.022, t, this.musicBus); }
        // 아주 작은 북: 첫 박은 낮게 통, 셋째 박은 가볍게 착
        if (S.drum && st % 4 === 0) this.tone(st % 8 === 0 ? 110 : 90, 45, 0.12, 'sine', 0.035, t, this.musicBus);
        this.music.step++; this.music.next += beat;
      }
    },
  };
  root.Sound = Sound;
})(typeof self !== 'undefined' ? self : this);

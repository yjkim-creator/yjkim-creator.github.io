/* 찌그럭 랩 — game loop, modes, camera, replay */
(function (root) {
  'use strict';
  const THREE = root.THREE;
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  const { World } = root.CrashPhys;
  const { CARS, PAINTS } = root.CarModel;
  const { MAPS, sharedAssets } = root.CrashWorld;
  const { FX, Audio } = root.CrashFX;
  const Car = root.Car;

  const STEP = 1 / 120;
  const _v = new V3(), _w = new V3(), _q = new Q(), _q2 = new Q();

  // ---------------- crash test scenarios ----------------
  const SCENARIOS = [
    { id: 'wall', name: '정면 벽 충돌', icon: 'wall', desc: '콘크리트 벽에 정면으로 부딪혀요', speeds: [30, 50, 64, 90, 130, 180] },
    { id: 'offset', name: '부분 정면 충돌', icon: 'offset', desc: '차 앞쪽 40%만 벽 모서리에 걸려요', speeds: [30, 50, 64, 90, 130, 180] },
    { id: 'pole', name: '전봇대 충돌', icon: 'pole', desc: '좁은 기둥이 차 앞을 파고들어요', speeds: [30, 50, 64, 90, 130, 180] },
    { id: 'headon', name: '차 대 차 정면', icon: 'headon', desc: '마주 오는 SUV와 같은 속도로 정면 충돌', speeds: [30, 50, 64, 90, 130] },
    { id: 'tbone', name: '측면 충돌', icon: 'tbone', desc: '서 있는 차 옆구리를 들이받아요', speeds: [30, 50, 64, 90, 130] },
    { id: 'rear', name: '후방 추돌', icon: 'rear', desc: '서 있는 차 뒤를 들이받아요', speeds: [30, 50, 64, 90, 130] },
    { id: 'roll', name: '전복 램프', icon: 'roll', desc: '한쪽 바퀴만 램프를 타고 뒤집혀요', speeds: [60, 80, 100, 130] },
    { id: 'drop', name: '낙하 실험', icon: 'drop', desc: '크레인에서 차를 떨어뜨려요', heights: [10, 20, 35, 55] }
  ];

  // ---------------- challenges ----------------
  const CHALLENGES = [
    { id: 'wallhit', name: '첫 충돌 실험', map: 'yard', time: 60, goal: '정면 벽에 최대한 빠르게 부딪히기', unit: 'km/h', stars: [40, 70, 100], metric: g => Math.round(g.stat.wallKmh), end: g => g.stat.wallKmh > 20 },
    { id: 'pole60', name: '정밀 기둥 충돌', map: 'yard', time: 75, goal: '전봇대에 시속 60km에 가깝게 부딪히기', unit: 'km/h 차이', stars: [12, 6, 2], lower: true, metric: g => g.stat.poleKmh ? Math.round(Math.abs(g.stat.poleKmh - 60) * 10) / 10 : null, end: g => g.stat.poleKmh > 8 },
    { id: 'wreck', name: '견적 폭탄', map: 'yard', time: 90, goal: '90초 안에 차 피해율 높이기', unit: '%', stars: [30, 60, 85], metric: g => g.player.damagePct() },
    { id: 'parts', name: '부품 사냥', map: 'yard', time: 90, goal: '부품을 최대한 많이 떨어뜨리기', unit: '개', stars: [3, 6, 10], metric: g => g.player.partsLost },
    { id: 'rolls', name: '데굴데굴', map: 'yard', time: 90, goal: '전복 램프나 점프대에서 차를 굴리기', unit: '바퀴', stars: [1, 2, 3], metric: g => g.player.rolls },
    { id: 'bowling', name: '콘 볼링', map: 'yard', time: 75, goal: '콘·드럼·상자를 쓰러뜨리기', unit: '개', stars: [8, 18, 30], metric: g => g.stat.knocked },
    { id: 'traffic', name: '고속도로 대혼란', map: 'highway', time: 90, goal: '달리는 차를 들이받기', unit: '대', stars: [2, 4, 7], metric: g => g.stat.trafficHit },
    { id: 'air', name: '날아라', map: 'hills', time: 90, goal: '한 번에 오래 공중에 떠 있기', unit: '초', stars: [1.5, 2.5, 3.5], metric: g => Math.round(g.stat.bestAir * 10) / 10 },
    { id: 'parking', name: '주차장 도미노', map: 'yard', time: 75, goal: '주차된 차를 최대한 많이 들이받기', unit: '대', stars: [2, 4, 6], metric: g => g.stat.parkedHit },
    { id: 'headon', name: '정면 대결', map: 'yard', time: 45, goal: '마주 오는 SUV와 정면으로 부딪혀 충격 G 높이기', unit: 'G', stars: [25, 40, 55], metric: g => Math.round(g.stat.headonG), end: g => g.stat.headonG > 5, setup: 'headonDrive' },
    { id: 'tough', name: '조심 운전', map: 'highway', time: 60, goal: '피해율 20% 미만으로 멀리 달리기', unit: 'km', stars: [1.0, 1.6, 2.2], metric: g => Math.round(g.stat.dist / 100) / 10, end: g => g.player.damagePct() >= 20, fail: g => g.player.damagePct() >= 20 },
    { id: 'cliff', name: '절벽 다이브', map: 'hills', time: 120, goal: '언덕 위 절벽에서 뛰어내려 큰 충격 만들기', unit: 'km/h', stars: [40, 60, 80], metric: g => Math.round(g.stat.groundHitKmh) },
    // city
    { id: 'cityrush', name: '교차로 대소동', map: 'city', time: 90, goal: '도심을 달리는 차를 최대한 많이 들이받기', unit: '대', stars: [2, 4, 7], metric: g => g.stat.trafficHit },
    { id: 'citylot', name: '주차장 습격', map: 'city', time: 75, goal: '주차된 차를 최대한 많이 들이받기', unit: '대', stars: [2, 5, 8], metric: g => g.stat.parkedHit },
    // mountain
    { id: 'summit', name: '정상까지 질주', map: 'mountain', time: 150, goal: '구불구불한 산길을 올라 정상에 빨리 도착하기', unit: '초', stars: [130, 95, 75], lower: true, metric: g => g.stat.summitT, end: g => g.stat.summitT != null, noTraffic: true },
    { id: 'mtndive', name: '정상 다이브', map: 'mountain', time: 90, spawn: { pos: [0, 20], yaw: Math.PI }, goal: '정상 점프대에서 절벽 아래로 뛰어내려 큰 충격 만들기', unit: 'km/h', stars: [60, 90, 120], metric: g => Math.round(g.stat.groundHitKmh) },
    // desert
    { id: 'dunes', name: '모래 언덕 점프', map: 'desert', time: 90, goal: '모래 언덕과 점프대에서 오래 날기', unit: '초', stars: [1.2, 2, 2.8], metric: g => Math.round(g.stat.bestAir * 10) / 10 },
    { id: 'mesa', name: '고원 낙하', map: 'desert', time: 150, goal: '바위 고원에 올라가 뛰어내리기', unit: 'km/h', stars: [40, 60, 80], metric: g => Math.round(g.stat.groundHitKmh) },
    // snow
    { id: 'icedrift', name: '빙판 드리프트', map: 'snow', time: 60, goal: '언 호수 위에서 미끄러지며 달린 시간', unit: '초', stars: [5, 12, 20], metric: g => Math.round(g.stat.iceDrift * 10) / 10 },
    { id: 'skijump', name: '스키 점프', map: 'snow', time: 90, spawn: { pos: [-150, 40], yaw: Math.PI / 2 }, goal: '언덕 꼭대기에서 출발해 점프대에서 멀리 날기', unit: 'm', stars: [15, 25, 35], metric: g => Math.round(g.stat.bestJump) },
    { id: 'icebowl', name: '얼음 볼링', map: 'snow', time: 75, goal: '호수 위 콘과 드럼을 쓰러뜨리기', unit: '개', stars: [6, 14, 20], metric: g => g.stat.knocked },
    // stunt park
    { id: 'busjump', name: '버스 뛰어넘기', map: 'stunt', time: 90, goal: '점프대에서 버스를 넘어 멀리 날기', unit: 'm', stars: [18, 26, 34], metric: g => Math.round(g.stat.bestJump) },
    { id: 'flips', name: '공중제비', map: 'stunt', time: 120, goal: '공중에서 차를 빙글 돌리기', unit: '바퀴', stars: [1, 2, 3], metric: g => g.stat.bestFlips },
    // events
    { id: 'derby3', group: 'derby', name: '입문 더비', map: 'arena', time: 150, goal: '상대 3대를 모두 망가뜨리기. 내 차가 먼저 망가지면 끝', unit: '대', stars: [1, 2, 3], derby: 3, aggro: 0.75, playerBias: 1.3, setup: 'derby', metric: g => g.stat.wrecked, end: g => g.derbyOver(), fail: g => g.playerWrecked(), coins: m => m * 40 },
    { id: 'derby5', group: 'derby', name: '데몰리션 더비', map: 'arena', time: 180, goal: '상대 5대를 모두 망가뜨리기', unit: '대', stars: [2, 4, 5], derby: 5, setup: 'derby', metric: g => g.stat.wrecked, end: g => g.derbyOver(), fail: g => g.playerWrecked(), coins: m => m * 45 },
    { id: 'derbybig', group: 'derby', name: '대형차 더비', map: 'arena', time: 180, goal: '트럭, 버스, 소방차 4대와 맞붙기. 무거운 차가 유리해요', unit: '대', stars: [1, 3, 4], derby: 4, big: true, aggro: 0.85, playerBias: 1.3, aiWreck: 50, setup: 'derby', metric: g => g.stat.wrecked, end: g => g.derbyOver(), fail: g => g.playerWrecked(), coins: m => m * 70 },
    { id: 'derbysnow', group: 'derby', name: '빙판 더비', map: 'snow', time: 150, goal: '언 호수 위에서 4대와 밀어내기. 호수 밖으로 밀려나도 탈락', unit: '대', stars: [1, 2, 4], derby: 4, aggro: 1.15, ringOut: { x: 40, z: 40, r: 57 }, playerBias: 1.1, setup: 'derby', ice: true, metric: g => g.stat.wrecked, end: g => g.derbyOver(), fail: g => g.playerWrecked(), coins: m => m * 50 },
    { id: 'destroycity', group: 'destroy', name: '도심 파괴왕', map: 'city', time: 120, goal: '2분 동안 다른 차와 물건에 피해를 최대한 많이 주기', unit: '만원', stars: [1500, 5000, 12000], metric: g => g.destroyScore(), coins: m => Math.min(400, Math.round(m / 50)) },
    { id: 'destroyhw', group: 'destroy', name: '고속도로 파괴왕', map: 'highway', time: 120, goal: '달리는 차들에 피해를 최대한 많이 주기', unit: '만원', stars: [1500, 5000, 12000], metric: g => g.destroyScore(), coins: m => Math.min(400, Math.round(m / 50)) },
    { id: 'destroyyard', group: 'destroy', name: '시험장 쑥대밭', map: 'yard', time: 90, goal: '주차된 차와 물건을 모조리 부수기', unit: '만원', stars: [800, 2500, 6000], metric: g => g.destroyScore(), coins: m => Math.min(300, Math.round(m / 50)) },
    { id: 'stuntpark', group: 'stunt', name: '스턴트 쇼', map: 'stunt', time: 120, goal: '점프, 공중제비, 착지로 점수 모으기', unit: '점', stars: [800, 2500, 5000], metric: g => g.stat.stunt, coins: m => Math.min(400, Math.round(m / 20)) },
    { id: 'stunthills', group: 'stunt', name: '언덕 스턴트', map: 'hills', time: 120, goal: '언덕과 큰 점프대에서 점수 모으기', unit: '점', stars: [600, 2000, 4000], metric: g => g.stat.stunt, coins: m => Math.min(400, Math.round(m / 20)) },
    { id: 'stuntdesert', group: 'stunt', name: '사막 스턴트', map: 'desert', time: 120, goal: '모래 언덕과 고원에서 점수 모으기', unit: '점', stars: [600, 2000, 4000], metric: g => g.stat.stunt, coins: m => Math.min(400, Math.round(m / 20)) }
  ];

  const SAVE_KEY = 'crumplelab_save_v1';
  function loadSave() { try { const s = JSON.parse(root.localStorage.getItem(SAVE_KEY)); if (s && typeof s === 'object') return s; } catch (e) {} return null; }
  function writeSave(d) { try { root.localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) {} }

  class AIDriver {
    constructor(game, car, o) { this.game = game; this.car = car; this.ax = 'z'; this.at = 0; Object.assign(this, o); this.crashed = false; this.stopT = 0; this.hitByPlayer = false; this.revT = 0; this.stuckT = 0; this.pickT = 0; this.target = null; this.wrecked = false; this.flipT = 0; }
    isWrecked() {
      const c = this.car, ch = this.game.challenge;
      if (ch && ch.ringOut && this.game.outOfRing(c)) return true;
      return c.damagePct() >= ((ch && ch.aiWreck) || 82) || c.veh.engineHealth <= 0.06 || this.flipT > 4;
    }
    update(dt) {
      const car = this.car, veh = car.veh, b = car.body;
      if (this.parked) { veh.throttle = 0; veh.brake = 1; veh.handbrake = true; return; }
      if (this.kind === 'derby') return this.derby(dt);
      if (!this.crashed && (car.totalCrush > 0.25 || car.partsLost > 1 || veh.engineHealth < 0.7)) this.crashed = true;
      if (this.crashed) { this.stopT += dt; veh.throttle = 0; veh.steerIn *= 0.95; veh.brake = this.stopT > 0.8 ? 0.5 : 0; return; }
      // follow lane (lanes run along z, or along x when ax === 'x')
      const X = this.ax === 'x';
      const along = X ? b.pos.x : b.pos.z;
      const tAlong = along + this.dir * 16, tAcross = X ? this.at + this.laneX : this.laneX;
      const tx = X ? tAlong : tAcross, tz = X ? tAcross : tAlong;
      _q.copy(b.quat).invert();
      const lc = _v.set(tx - b.pos.x, 0, tz - b.pos.z).applyQuaternion(_q);
      const ang = Math.atan2(lc.x, lc.z);
      veh.steerIn = Math.max(-1, Math.min(1, ang * 2.2));
      let target = this.speed;
      // keep distance to the car ahead in the lane
      for (const o of this.game.ais) {
        if (o === this || o.parked || o.ax !== this.ax) continue;
        const op = o.car.body.pos;
        const dz = ((X ? op.x : op.z) - along) * this.dir;
        const dx = X ? op.z - b.pos.z : op.x - b.pos.x;
        if (dz > 0 && dz < 28 && Math.abs(dx) < 2) target = Math.min(target, Math.max(0, o.car.veh.speed * 0.95 - (28 - dz) * 0.2));
      }
      if (this.blocked) target = 0;
      const err = target - veh.speed;
      veh.throttle = Math.max(0, Math.min(1, err * 0.25 + 0.15));
      veh.brake = err < -2 ? Math.min(1, -err * 0.1) : (this.blocked ? 1 : 0);
      if (this.wrap) {
        const lim = this.wrap === true ? 1180 : this.wrap;
        if (along * this.dir > lim) { if (!this.teleport(-(lim - 25) * this.dir)) this.blocked = true; }
      }
    }
    teleport(t) {
      const p = this.game.player, X = this.ax === 'x';
      if (p && Math.abs((X ? p.body.pos.x : p.body.pos.z) - t) < 90) return false;
      const b = this.car.body;
      const x = X ? t : this.laneX, z = X ? this.at + this.laneX : t;
      b.pos.set(x, this.game.world.ground(x, z) + this.car.spec.comY + 0.1, z);
      const yaw = X ? (this.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (this.dir > 0 ? 0 : Math.PI);
      b.quat.setFromAxisAngle(new V3(0, 1, 0), yaw);
      b.vel.set(X ? this.dir * this.speed : 0, 0, X ? 0 : this.dir * this.speed); b.ang.set(0, 0, 0);
      this.blocked = false;
      return true;
    }
    derby(dt) {
      const g = this.game, car = this.car, veh = car.veh, b = car.body;
      const up = _w.set(0, 1, 0).applyQuaternion(b.quat).y;
      this.flipT = up < 0.3 && veh.speed * veh.speed < 4 ? this.flipT + dt : 0;
      if (!this.wrecked && this.isWrecked()) { this.wrecked = true; g.onWrecked && g.onWrecked(this); }
      if (this.wrecked || g.state !== 'play') { veh.throttle = 0; veh.brake = 0.6; veh.steerIn = 0; return; }
      if ((g.chT || 0) < 2.5) { veh.throttle = 0; veh.brake = 1; veh.steerIn = 0; return; } // a short head start for the player
      this.pickT -= dt;
      const alive = g.derbyAlive();
      if (!this.target || this.pickT <= 0 || !alive.includes(this.target)) {
        const others = alive.filter(c => c !== car).map(c => ({ c, d: c.body.pos.distanceTo(b.pos) * (c === g.player ? ((g.challenge && g.challenge.playerBias) || 0.8) : 1) }));
        others.sort((a, c) => a.d - c.d);
        this.target = others.length ? others[Math.min(others.length - 1, Math.random() < 0.7 ? 0 : 1)].c : null;
        this.pickT = 2.5 + Math.random() * 2;
      }
      if (!this.target) { veh.throttle = 0; veh.brake = 1; return; }
      _q.copy(b.quat).invert();
      const lc = _v.copy(this.target.body.pos).sub(b.pos).applyQuaternion(_q);
      const ang = Math.atan2(lc.x, lc.z);
      if (this.revT > 0) {
        this.revT -= dt; veh.throttle = -1; veh.brake = 0; veh.steerIn = -Math.sign(ang || 1); veh.handbrake = false; return;
      }
      const cap = Math.min(car.spec.topSpeed * 0.62, 24) * (this.aggro || 1);
      veh.steerIn = Math.max(-1, Math.min(1, ang * 2));
      veh.throttle = Math.abs(veh.speed) < cap ? 1 : 0.2;
      veh.brake = 0; veh.handbrake = Math.abs(ang) > 1.3 && veh.speed > 6;
      if (Math.abs(veh.speed) < 1.2) this.stuckT += dt; else this.stuckT = 0;
      if (this.stuckT > 1.1 || (Math.abs(ang) > 2.4 && veh.speed < 4)) { this.revT = 1.0 + Math.random() * 0.6; this.stuckT = 0; }
    }
  }

  // car pools for background traffic / parked cars
  const TRAFFIC_IDS = ['kong', 'sona', 'taxi', 'wagon', 'mini', 'bawi', 'jim', 'mpv', 'tong', 'ev', 'box', 'bus', 'police', 'miri'];
  const PARKED_IDS = ['kong', 'sona', 'taxi', 'wagon', 'mini', 'bawi', 'jim', 'mpv', 'tong', 'ev', 'retro', 'miri', 'muscle'];
  const DERBY_IDS = ['sona', 'taxi', 'wagon', 'bawi', 'jim', 'police', 'mpv', 'muscle', 'tong', 'retro', 'mini', 'limo'];
  const DERBY_BIG = ['box', 'dump', 'bus', 'fire', 'amb', 'monster'];
  const carById = id => CARS.find(c => c.id === id) || CARS.find(c => c.id === 'sona');

  // per-car upgrades: engine / armor / tyres, each 0..3
  const UPGRADES = [
    { id: 'eng', name: '엔진', desc: '힘과 최고 속도', icon: 'eng' },
    { id: 'arm', name: '차체 보강', desc: '덜 찌그러지고 덜 망가져요', icon: 'arm' },
    { id: 'tire', name: '타이어', desc: '접지력', icon: 'tire' }
  ];
  function upgradeCost(spec, lvl) { return Math.round((150 + spec.price * 0.18) * (lvl + 1) / 10) * 10; }
  function applyUpgrades(spec, u) {
    if (!u || !(u.eng || u.arm || u.tire)) return spec;
    const s = Object.assign({}, spec);
    s.power = spec.power * (1 + 0.14 * (u.eng || 0));
    s.topSpeed = spec.topSpeed * (1 + 0.05 * (u.eng || 0));
    s.stiff = spec.stiff * (1 + 0.16 * (u.arm || 0));
    s.grip = spec.grip * (1 + 0.06 * (u.tire || 0));
    return s;
  }

  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      const sv = loadSave();
      this.save = Object.assign({ coins: 300, owned: ['kong', 'sona'], car: 'sona', paint: 'red', paints: {}, upg: {}, stars: {}, best: {}, results: 0, settings: {} }, sv || {});
      if (!this.save.paints) this.save.paints = {};
      if (!this.save.upg) this.save.upg = {};
      this.save.owned = this.save.owned.filter(id => CARS.some(c => c.id === id));
      if (!CARS.some(c => c.id === this.save.car)) this.save.car = 'sona';
      this.save.settings = Object.assign({ quality: -1, sound: true, autoSlow: true, vibrate: true, btn: 1 }, this.save.settings || {});
      if (this.save.settings.quality < 0) this.save.settings.quality = this.guessQuality();
      this.quality = this.save.settings.quality;
      this.audio = new Audio();
      this.audio.setOn(this.save.settings.sound);
      this.state = 'menu';
      this.timeScale = 1; this.slowmoT = 0; this.userSlow = false;
      this.simTime = 0;
      this.props = []; this.debris = []; this.cars = []; this.ais = [];
      this.bodyMeshes = new Map();
      this.frames = []; this.fxLog = [];
      this.camMode = 0; this.orbit = { yaw: 0, pitch: 0.35, dist: 9, user: false };
      this.input = { steer: 0, left: false, right: false, gas: false, brake: false, hand: false, steerAxis: 0 };
      this.shake = 0;
      this.listeners = {};
      this.initRenderer();
      this.lastT = performance.now();
      this.acc = 0;
      this.fps = 60; this.frameN = 0;
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, a) { (this.listeners[ev] || []).forEach(f => f(a)); }
    persist() { writeSave(this.save); }

    guessQuality() {
      const ua = (root.navigator && navigator.userAgent) || '';
      const mobile = /Android|iPhone|iPad|Mobile/i.test(ua);
      const cores = (root.navigator && navigator.hardwareConcurrency) || 4;
      if (!mobile) return 2;
      if (/iPhone|iPad/i.test(ua)) return 1; // 아이폰은 코어 수가 적게 잡혀도 충분히 빨라요
      const mem = root.navigator && navigator.deviceMemory;
      if (mem && mem <= 4) return 0; // 메모리 적은 안드로이드는 낮음
      return cores >= 8 ? 1 : 0;
    }

    // ---------------- renderer / scene ----------------
    initRenderer() {
      const q = this.quality;
      let r;
      try {
        r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: q > 0, powerPreference: 'high-performance' });
      } catch (e) {
        this.noGL = true;
        throw e;
      }
      r.setPixelRatio(Math.min(root.devicePixelRatio || 1, q === 2 ? 2 : q === 1 ? 1.5 : 1));
      // colours are authored as plain hex, so we keep linear output (no sRGB brightening)
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.0;
      r.shadowMap.enabled = q > 0;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer = r;
      const scene = this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
      this.camera.position.set(6, 3, -120);
      // lights
      this.hemi = new THREE.HemisphereLight(0xdbeeff, 0x5b5546, 0.6);
      scene.add(this.hemi);
      const sun = this.sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
      sun.position.set(40, 70, 25);
      sun.castShadow = q > 0;
      const ss = q === 2 ? 2048 : 1024;
      sun.shadow.mapSize.set(ss, ss);
      const sc = sun.shadow.camera; sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 200;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
      scene.add(sun); scene.add(sun.target);
      // sky dome
      this.skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: new THREE.Color(0x8ec5ef) }, bot: { value: new THREE.Color(0xdfeef7) } },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float t = clamp(vP.y*1.6+0.05,0.0,1.0); gl_FragColor = vec4(mix(bot, top, t), 1.0); }'
      });
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 12), this.skyMat);
      this.sky.renderOrder = -1;
      scene.add(this.sky);
      scene.fog = new THREE.Fog(0xcfe3ee, 120, 520);
      // env map for paint reflections
      this.envMap = null;
      if (q > 0) {
        try {
          const pm = new THREE.PMREMGenerator(r);
          const es = new THREE.Scene();
          const em = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.ShaderMaterial({
            side: THREE.BackSide,
            vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'varying vec3 vP; void main(){ float t = vP.y; vec3 sky = mix(vec3(0.85,0.9,0.95), vec3(0.35,0.55,0.85), clamp(t,0.0,1.0)); vec3 gr = vec3(0.25,0.24,0.22); vec3 c = t > 0.0 ? sky : gr; float sun = pow(max(dot(vP, normalize(vec3(0.5,0.7,0.3))),0.0), 64.0); gl_FragColor = vec4(c + sun*4.0, 1.0); }'
          }));
          es.add(em);
          this.envMap = pm.fromScene(es, 0.02).texture;
          pm.dispose();
        } catch (e) { this.envMap = null; }
      }
      this.makeMats();
      this.shared = sharedAssets(this);
      this.fx = new FX(scene, (x, z) => this.world ? this.world.ground(x, z) : 0, q);
      this.resize();
    }

    makeMats() {
      const env = this.envMap;
      const paintCache = {};
      const geoCache = {};
      const M = (o) => new THREE.MeshStandardMaterial(o);
      this.mats = {
        body: M({ vertexColors: true, metalness: 0.35, roughness: 0.3, envMap: env, envMapIntensity: 0.9 }),
        paintFor: (hex) => paintCache[hex] || (paintCache[hex] = M({ color: hex, metalness: 0.35, roughness: 0.3, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide })),
        plastic: M({ color: 0x24262a, roughness: 0.65, metalness: 0.05 }),
        grille: M({ color: 0x0e0f11, roughness: 0.5, metalness: 0.4 }),
        headlight: M({ color: 0xfff7e6, emissive: 0xfff0c8, emissiveIntensity: 0.55, roughness: 0.1, metalness: 0.2, envMap: env }),
        taillight: M({ color: 0xb3121b, emissive: 0x8a0b12, emissiveIntensity: 0.6, roughness: 0.2 }),
        tire: M({ color: 0x151515, roughness: 0.92 }),
        sign: M({ color: 0xffe9a8, emissive: 0xffc640, emissiveIntensity: 0.6, roughness: 0.4 }),
        lightRed: M({ color: 0xff2a2a, emissive: 0xff1010, emissiveIntensity: 0.9, roughness: 0.3 }),
        lightBlue: M({ color: 0x2a6bff, emissive: 0x1050ff, emissiveIntensity: 0.9, roughness: 0.3 }),
        rim: M({ color: 0xc6cbd1, roughness: 0.28, metalness: 0.85, envMap: env }),
        tireGeo: (r) => { const k = 't' + r; if (!geoCache[k]) { geoCache[k] = new THREE.CylinderGeometry(r, r, 0.24, 20); geoCache[k].userData.shared = true; } return geoCache[k]; },
        rimGeo: (r) => { const k = 'r' + r; if (!geoCache[k]) { geoCache[k] = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.25, 10); geoCache[k].userData.shared = true; } return geoCache[k]; },
        wheelGeo: (r, tw, style, dark) => { const k = ['w', r, tw, style, dark ? 1 : 0].join(':'); return geoCache[k] || (geoCache[k] = root.CarModel.wheelGeo(r, tw, style, dark)); }
      };
      const m = this.mats;
      const VC = (o) => M(Object.assign({ vertexColors: true }, o));
      const plateTex = root.CarModel.plateTexture();
      m.panel = VC({ metalness: 0.35, roughness: 0.3, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide });
      m.glass = M({ color: 0x1d2c36, metalness: 0.7, roughness: 0.06, envMap: env, envMapIntensity: 1.3, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
      m.glassCrack = M({ color: 0xc9d5dc, metalness: 0.1, roughness: 0.55, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
      m.bodyList = [m.body, m.glass, m.glassCrack];
      m.list = [
        m.panel,
        VC({ metalness: 0.0, roughness: 0.82, side: THREE.DoubleSide }),
        VC({ metalness: 0.9, roughness: 0.22, envMap: env, envMapIntensity: 1.1 }),
        plateTex ? M({ map: plateTex, roughness: 0.5, metalness: 0.1 }) : M({ color: 0xf2f2ee, roughness: 0.5 }),
        VC({ emissive: 0xfff0c8, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.2, envMap: env }),
        VC({ emissive: 0x8a0b12, emissiveIntensity: 0.55, roughness: 0.2 }),
        m.glass,
        VC({ emissive: 0x7a3c00, emissiveIntensity: 0.5, roughness: 0.25 }),
        M({ color: 0xff3030, emissive: 0xff1010, emissiveIntensity: 0.9, roughness: 0.3 }),
        M({ color: 0x3a74ff, emissive: 0x1050ff, emissiveIntensity: 0.9, roughness: 0.3 })
      ];
    }

    setQuality(q) {
      this.save.settings.quality = q; this.persist();
      this.emit('reload');
    }

    resize() {
      const w = this.canvas.clientWidth || root.innerWidth || 800, h = this.canvas.clientHeight || root.innerHeight || 450;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.fov = w < h ? 75 : 62;
      this.camera.updateProjectionMatrix();
      this.fx.setScale(h * this.renderer.getPixelRatio() * 0.9);
      this.vw = w; this.vh = h;
    }

    // ---------------- sessions ----------------
    teardown() {
      this.dropHold = null; this.removeDropCable();
      for (const c of this.cars) c.dispose();
      this.cars = []; this.ais = []; this.player = null;
      if (this.mapGroup) { this.scene.remove(this.mapGroup); this.mapGroup.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
      for (const d of this.debris) this.scene.remove(d.holder);
      this.debris = []; this.props = []; this.bodyMeshes.clear();
      this.fx.clear(); this.fx.clearSkids();
      this.frames = []; this.fxLog = [];
      this.world = null;
    }

    loadMap(mapId) {
      const map = MAPS.find(m => m.id === mapId) || MAPS[0];
      this.map = map;
      this.world = new World(map.terrain);
      this.mapGroup = new THREE.Group();
      this.scene.add(this.mapGroup);
      this.parkedSpots = []; this.trafficLanes = [];
      map.build(this);
      this.mergeStatic();
      this.skyMat.uniforms.top.value.setHex(map.sky[0]);
      this.skyMat.uniforms.bot.value.setHex(map.sky[1]);
      this.scene.fog.color.setHex(map.fog[0]); this.scene.fog.near = map.fog[1]; this.scene.fog.far = map.fog[2];
      this.renderer.setClearColor(map.fog[0]);
    }

    // merge plain static scenery meshes (same material, same 120 m chunk) into one draw call each
    mergeStatic() {
      const skip = new Set();
      for (const p of this.props) p.mesh.traverse(o => skip.add(o));
      const groups = new Map();
      this.mapGroup.updateMatrixWorld(true);
      for (const o of this.mapGroup.children) {
        if (!o.isMesh || o.isInstancedMesh || o.children.length || skip.has(o) || !o.visible) continue;
        const m = o.material, g = o.geometry;
        if (Array.isArray(m) || m.map || m.transparent || !g.attributes.normal || g.attributes.position.count > 4000 || g.morphAttributes.position) continue;
        const key = m.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '') + (g.attributes.color ? 'c' : '') + '|' + Math.floor(o.position.x / 120) + ',' + Math.floor(o.position.z / 120);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      }
      const nm = new THREE.Matrix3();
      for (const list of groups.values()) {
        if (list.length < 2) continue;
        const parts = list.map(o => o.geometry.index ? o.geometry.toNonIndexed() : o.geometry);
        let n = 0; for (const g of parts) n += g.attributes.position.count;
        const hasC = !!parts[0].attributes.color;
        const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = hasC ? new Float32Array(n * 3) : null;
        const v = new V3();
        let k = 0;
        list.forEach((o, i) => {
          const g = parts[i], P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
          nm.getNormalMatrix(o.matrixWorld);
          for (let j = 0; j < P.count; j++, k++) {
            v.fromBufferAttribute(P, j).applyMatrix4(o.matrixWorld); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
            v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z;
            if (col) { col[k * 3] = C.getX(j); col[k * 3 + 1] = C.getY(j); col[k * 3 + 2] = C.getZ(j); }
          }
          if (g !== o.geometry) g.dispose();
          this.mapGroup.remove(o);
          if (!o.geometry.userData.shared) o.geometry.dispose();
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, list[0].material);
        mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
        this.mapGroup.add(mesh);
      }
    }

    spawnCar(spec, paint, x, z, yaw, opts) {
      const y = this.world.ground(x, z) + spec.comY + 0.05;
      const c = new Car(this, spec, paint, new V3(x, y, z), yaw, opts);
      this.cars.push(c);
      return c;
    }

    // mode: {type:'free'|'test'|'challenge'|'menu', map, scenario, speed, challenge}
    start(mode) {
      this.teardown();
      this.mode = mode;
      this.simTime = 0;
      this.stat = { wallKmh: 0, poleKmh: 0, knocked: 0, trafficHit: 0, parkedHit: 0, bestAir: 0, headonG: 0, dist: 0, groundHitKmh: 0, impactKmh: 0, firstImpact: null, maxG: 0, wrecked: 0, stunt: 0, bestJump: 0, bestFlips: 0, iceDrift: 0, summitT: null };
      this.derbyCars = []; this._jump = null;
      this.timeScale = 1; this.slowmoT = 0; this.userSlow = false;
      this.cruise = null; this.dropHold = null; this.removeDropCable(); this.testDone = false; this.endT = 0; this._air = 0; this.chT = 0; this.impactT = null; this.preImpactKmh = 0; this.bigHit = null; this._headonPending = null; this.headonCar = null;
      const ch = mode.type === 'challenge' ? CHALLENGES.find(c => c.id === mode.challenge) : null;
      this.challenge = ch;
      const mapId = mode.type === 'test' || mode.type === 'menu' ? 'yard' : ch ? ch.map : mode.map;
      this.loadMap(mapId);
      const baseSpec = carById(mode.car || this.trialCar || this.save.car);
      const spec = this.specFor(baseSpec.id);
      if (mode.type !== 'menu') this.trialCar = null;
      const paint = this.paintHex(baseSpec.id);
      const sp = (ch && ch.spawn) || this.map.spawn;
      if (mode.type === 'menu') {
        this.player = this.spawnCar(spec, paint, 0, -120, Math.PI * 0.15, { player: true });
        this.player.veh.handbrake = true; this.player.veh.brake = 1;
      } else if (mode.type === 'test') {
        this.setupTest(spec, paint, mode);
      } else {
        this.player = this.spawnCar(spec, paint, sp.pos[0], sp.pos[1], sp.yaw, { player: true });
        if (ch && ch.setup === 'headonDrive') this.setupHeadonDrive();
      }
      // extra cars
      if (mode.type !== 'test' && mode.type !== 'menu') {
        const pool = PARKED_IDS.filter(id => id !== spec.id);
        const maxParked = this.quality === 0 ? 6 : 12;
        (this.parkedSpots || []).slice(0, maxParked).forEach((s, i) => {
          const ps = carById(s.car || pool[(i * 5 + 3) % pool.length]);
          const c = this.spawnCar(ps, (PAINTS.find(p => p.id === ps.paint) || PAINTS[(i * 3 + 1) % PAINTS.length]).c, s.x, s.z, s.yaw, { label: s.car === 'bus' ? '버스' : '주차된 차' });
          this.ais.push(new AIDriver(this, c, { parked: true, kind: 'parked' }));
        });
        if (this.trafficLanes && this.trafficLanes.length && !(ch && ch.noTraffic)) this.spawnTraffic();
        if (ch && ch.setup === 'derby') this.setupDerby(ch);
      }
      this.frames = []; this.lastRec = -1;
      this.camSnap = true;
      this.state = mode.type === 'menu' ? 'menu' : 'play';
      this.emit('start', mode);
    }

    spawnTraffic() {
      const lanes = this.trafficLanes;
      const city = this.map.id === 'city';
      const n = city ? (this.quality === 0 ? 6 : 10) : (this.quality === 0 ? 6 : 9);
      const P = this.player ? this.player.body.pos : new V3();
      for (let i = 0; i < n; i++) {
        const ln = lanes[i % lanes.length];
        const spec = carById(TRAFFIC_IDS[(i * 5 + 2) % TRAFFIC_IDS.length]);
        const X = ln.ax === 'x';
        const span = ln.wrap ? ln.wrap * 2 - 40 : 1100;
        let t = ln.wrap ? -ln.wrap + 20 + ((i * 0.618 + (X ? 0.3 : 0)) % 1) * span : -300 + (i / n) * 1100 + (ln.dir > 0 ? 60 : 0);
        const x = X ? t : ln.x, z = X ? (ln.at || 0) + ln.x : t;
        if (Math.hypot(x - P.x, z - P.z) < 25) t += 50 * (ln.dir > 0 ? 1 : -1);
        const sx = X ? t : ln.x, sz = X ? (ln.at || 0) + ln.x : t;
        const yaw = X ? (ln.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (ln.dir > 0 ? 0 : Math.PI);
        const c = this.spawnCar(spec, (PAINTS.find(p => p.id === spec.paint) || PAINTS[(i * 3 + 2) % PAINTS.length]).c, sx, sz, yaw, { label: '도로 위 차' });
        const speed = city ? 11 + (i % 3) * 1.5 : (Math.abs(ln.x) < 4 ? 30 : 24) + (i % 3) * 1.5;
        c.body.vel.set(X ? ln.dir * speed : 0, 0, X ? 0 : ln.dir * speed);
        this.ais.push(new AIDriver(this, c, { laneX: ln.x, dir: ln.dir, speed, wrap: ln.wrap || true, kind: 'traffic', ax: X ? 'x' : 'z', at: ln.at || 0 }));
      }
    }

    setupDerby(ch) {
      const n = this.quality === 0 ? Math.min(ch.derby, 4) : ch.derby;
      const ids = ch.big ? DERBY_BIG : DERBY_IDS;
      let cx = 0, cz = 0, a = 60, b = 38;
      if (ch.ice) { cx = 40; cz = 40; a = b = 42; }
      const P = this.player;
      // player starts on the rim facing the centre
      const pa = -Math.PI / 2;
      const px = cx + Math.cos(pa) * a, pz = cz + Math.sin(pa) * b;
      P.body.pos.set(px, this.world.ground(px, pz) + P.spec.comY + 0.05, pz);
      P.body.quat.setFromAxisAngle(new V3(0, 1, 0), Math.atan2(cx - px, cz - pz));
      this.derbyCars = [];
      for (let i = 0; i < n; i++) {
        const ang = pa + (i + 1) / (n + 1) * Math.PI * 2;
        const x = cx + Math.cos(ang) * a, z = cz + Math.sin(ang) * b;
        const spec = carById(ids[(i * 3 + (ch.big ? 0 : 1)) % ids.length]);
        const c = this.spawnCar(spec, PAINTS[(i * 5 + 2) % PAINTS.length].c, x, z, Math.atan2(cx - x, cz - z), { label: spec.name });
        const ai = new AIDriver(this, c, { kind: 'derby', aggro: (0.85 + (i % 3) * 0.1) * (ch.aggro || 1) });
        ai.pickT = 0.8 + i * 0.3;
        this.ais.push(ai);
        this.derbyCars.push(ai);
      }
      this.derbyN = n;
    }
    derbyAlive() {
      const out = this.derbyCars.filter(a => !a.wrecked).map(a => a.car);
      if (this.player && !this.playerWrecked()) out.push(this.player);
      return out;
    }
    onWrecked(ai) {
      this.stat.wrecked++;
      if (this.state === 'play') this.emit('toast', `${ai.car.spec.name} 탈락! (${this.stat.wrecked}/${this.derbyN})`);
    }
    outOfRing(c) {
      const r = this.challenge.ringOut, p = c.body.pos;
      return Math.hypot(p.x - r.x, p.z - r.z) > r.r;
    }
    derbyOver() { return this.derbyCars.length > 0 && this.derbyCars.every(a => a.wrecked); }
    playerWrecked() {
      const P = this.player; if (!P) return false;
      if (this.chT < 8) return false; // a short grace period after the start
      if (P.damagePct() >= 90 || (P.veh.engineHealth <= 0.04 && P.damagePct() >= 60)) return true;
      if (this.challenge && this.challenge.ringOut && this.outOfRing(P)) return true;
      return false;
    }
    destroyScore() {
      let won = 0;
      for (const c of this.cars) if (c !== this.player) won += c.cost || 0;
      won += this.stat.knocked * 80000;
      return Math.round(won / 10000);
    }

    setupHeadonDrive() {
      const o = this.spawnCar(carById('bawi'), PAINTS[3].c, -60, 160, Math.PI, { label: 'SUV' });
      this.player.body.pos.set(-60, this.player.spec.comY + 0.05, -80);
      this.player.body.quat.setFromAxisAngle(new V3(0, 1, 0), 0);
      const ai = new AIDriver(this, o, { laneX: -60, dir: -1, speed: 16, kind: 'headon' });
      this.ais.push(ai);
      this.headonCar = o;
    }

    setupTest(spec, paint, mode) {
      const sc = SCENARIOS.find(s => s.id === mode.scenario) || SCENARIOS[0];
      this.scenario = sc;
      const v = (mode.speed || 50) / 3.6;
      const L2 = spec.L / 2;
      const start = (x, zFront, yaw) => {
        const p = this.spawnCar(spec, paint, x, zFront, yaw || 0, { player: true });
        return p;
      };
      let p;
      // run-up: about 4 seconds of driving at test speed before the impact (40 m to 200 m)
      const D = Math.max(40, Math.min(200, v * 4));
      const DH = Math.max(40, Math.min(145, v * 4)); // head-on: each car's own run-up
      this.runUp = sc.id === 'headon' ? DH : D;
      if (sc.id === 'wall') { p = start(0, 60.9 - L2 - D); this.cruise = { v, x: 0 }; }
      else if (sc.id === 'offset') { const x = 8 + spec.W * 0.1; p = start(x, 60.9 - L2 - D); this.cruise = { v, x }; }
      else if (sc.id === 'pole') { p = start(-30, 62 - L2 - D); this.cruise = { v, x: -30 }; }
      else if (sc.id === 'headon') {
        p = start(-60, 40 - L2 - DH);
        const suv = carById('bawi');
        const o = this.spawnCar(suv, PAINTS[3].c, -60, 40 + suv.L / 2 + DH, Math.PI, { label: 'SUV' });
        o.body.vel.set(0, 0, -v);
        this.ais.push(new AIDriver(this, o, { laneX: -60, dir: -1, speed: v, kind: 'test', cruise: true }));
        this.cruise = { v, x: -60 };
      } else if (sc.id === 'tbone' || sc.id === 'rear') {
        p = start(-60, 40 - L2 - D);
        const t = carById('sona');
        const o = this.spawnCar(t, PAINTS[3].c, -60, sc.id === 'tbone' ? 40 + t.W / 2 : 40 + t.L / 2, sc.id === 'tbone' ? Math.PI / 2 : 0, { label: '표적 차' });
        this.ais.push(new AIDriver(this, o, { parked: true, kind: 'target' }));
        o.veh.handbrake = false;
        this.cruise = { v, x: -60 };
      } else if (sc.id === 'roll') { p = start(40, 12 - L2 - D); this.cruise = { v, x: 40, until: 27 }; }
      else if (sc.id === 'drop') {
        const h = mode.speed || 20;
        p = start(-100, 60);
        p.body.pos.y += h;
        const ax = new V3(1, 0, 0.3).normalize();
        p.body.quat.setFromAxisAngle(ax, 0.35 + Math.random() * 0.25).premultiply(_q.setFromAxisAngle(new V3(0, 1, 0), Math.random() * 6.28));
        p.body.vel.set(0, 0, 0); p.body.ang.set(0, 0, 0);
        this.dropH = h;
        // the car hangs from the crane until the player presses the drop button
        this.dropHold = { pos: p.body.pos.clone(), quat: p.body.quat.clone(), t: 0 };
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 60, 6), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 }));
        this.scene.add(cable); this.dropCable = cable;
      }
      this.player = p;
      if (this.cruise) {
        // the car leaves the start line already at test speed (like a crash-test tow sled)
        p.body.vel.set(0, 0, v);
        for (const w of p.veh.wheels) w.spinVel = v / w.radius;
      }
      this.testT = 0;
    }

    // ---------------- input ----------------
    setInput(k, v) { this.input[k] = v; if (v) this.audio.unlock(); }

    applyPlayerInput(dt) {
      const p = this.player; if (!p) return;
      const veh = p.veh, inp = this.input;
      if (this.state !== 'play') { veh.throttle = 0; veh.brake = 0.3; return; }
      if (this.cruise && !this.cruise.done) {
        const err = this.cruise.v - veh.speed;
        veh.throttle = Math.max(0, Math.min(1, err * 0.5 + 0.2));
        veh.brake = 0; veh.handbrake = false;
        // hold the lane (except roll test, which must stay straight)
        _q.copy(p.body.quat).invert();
        const lc = _v.set(this.cruise.x - p.body.pos.x, 0, 20).applyQuaternion(_q);
        veh.steerIn = Math.max(-1, Math.min(1, Math.atan2(lc.x, lc.z) * 2));
        return;
      }
      if (this.mode.type === 'test') { veh.throttle = 0; veh.brake = this.testDone ? 0.4 : 0; veh.steerIn = 0; return; }
      let s = inp.steerAxis;
      if (inp.left) s += 1;   // our physics: +steer turns toward the car's +x (screen left from behind)
      if (inp.right) s -= 1;
      veh.steerIn = Math.max(-1, Math.min(1, s));
      const fwd = veh.speed;
      if (inp.gas && !inp.brake) { veh.throttle = 1; veh.brake = 0; }
      else if (inp.brake && !inp.gas) {
        if (fwd > 1.2) { veh.brake = 1; veh.throttle = 0; }
        else { veh.brake = 0; veh.throttle = -1; }
      } else { veh.throttle = 0; veh.brake = inp.gas && inp.brake ? 1 : 0.02; }
      veh.handbrake = inp.hand;
      // arcade air control: steer rolls the car, gas/brake pitch it (for stunts)
      if (veh.onGroundWheels === 0 && p.body.groundContacts === 0 && this.mode.type !== 'menu') {
        const pitch = (inp.gas ? 1 : 0) - (inp.brake ? 1 : 0), roll = -veh.steerIn;
        if (pitch || roll) {
          // capped so the car turns at most about one turn per second on each axis
          const la = _v.copy(p.body.ang).applyQuaternion(_q2.copy(p.body.quat).invert());
          const ax = pitch && la.x * pitch < 5 ? pitch * 6 : 0, az = roll && la.z * roll < 5.5 ? roll * 7.5 : 0;
          if (ax || az) p.body.ang.add(_w.set(ax, 0, az).applyQuaternion(p.body.quat).multiplyScalar(dt));
        }
      }
    }

    resetPlayer() {
      const p = this.player; if (!p || this.state !== 'play') return;
      const b = p.body;
      const f = _v.set(0, 0, 1).applyQuaternion(b.quat); f.y = 0;
      const yaw = f.lengthSq() > 0.01 ? Math.atan2(f.x, f.z) : 0;
      b.quat.setFromAxisAngle(new V3(0, 1, 0), yaw);
      b.pos.y = this.world.ground(b.pos.x, b.pos.z) + p.spec.comY + 0.6;
      b.vel.set(0, 0, 0); b.ang.set(0, 0, 0);
      p.rollAcc = 0;
      this._jump = null; this._air = -0.6; // a reset drop is not a stunt
    }

    repairPlayer() {
      if (!this.player) return;
      const old = this.player, b = old.body;
      const pos = b.pos.clone();
      const f = _v.set(0, 0, 1).applyQuaternion(b.quat); f.y = 0;
      const yaw = f.lengthSq() > 0.01 ? Math.atan2(f.x, f.z) : 0;
      old.dispose();
      this.cars.splice(this.cars.indexOf(old), 1);
      this.player = this.spawnCar(old.spec, old.paint, pos.x, pos.z, yaw, { player: true });
      this.frames = []; this.fxLog = []; this.bigHit = null;
      this.camSnap = true;
    }

    // ---------------- main loop ----------------
    frame(now) {
      let rdt = Math.min(0.1, (now - this.lastT) / 1000);
      this.lastT = now;
      if (rdt <= 0) rdt = 1 / 60;
      this.fps = this.fps * 0.95 + (1 / rdt) * 0.05;
      if (this.state === 'replay') this.updateReplay(rdt);
      else if (this.world && this.state !== 'paused') this.updateLive(rdt);
      this.updateCamera(rdt);
      this.fx.update(rdt * (this.state === 'replay' ? this.replaySpeed : this.timeScale));
      this.updateSun();
      const cp = this.camera.position;
      for (const c of this.cars) { const m = c.model; if (m && m.lod) m.lod.visible = c === this.player || m.group.position.distanceToSquared(cp) < 1600; }
      this.renderer.render(this.scene, this.camera);
      this.frameN++;
    }

    updateLive(rdt) {
      // slow motion
      if (this.slowmoT > 0) { this.slowmoT -= rdt; }
      const target = this.userSlow ? 0.25 : this.slowmoT > 0 ? 0.22 : 1;
      this.timeScale += (target - this.timeScale) * Math.min(1, rdt * 8);
      const dt = rdt * this.timeScale;
      this.acc += dt;
      let steps = 0;
      const playing = this.state === 'play';
      while (this.acc >= STEP && steps < 8) {
        this.applyPlayerInput(STEP);
        for (const a of this.ais) a.update(STEP);
        this.world.step(STEP);
        if (this.dropHold && this.player) this.holdDrop(STEP);
        this.simTime += STEP;
        this.processEvents();
        this.acc -= STEP; steps++;
      }
      if (steps >= 8) this.acc = 0;
      // visuals
      for (const c of this.cars) c.sync();
      for (const pr of this.props) { const m = pr.mesh, b = pr.body; m.position.copy(b.pos); m.quaternion.copy(b.quat); if (!pr.knocked && (b.pos.distanceTo(pr.start) > 1.2 || new V3(0, 1, 0).applyQuaternion(b.quat).y < 0.5)) { pr.knocked = true; this.stat.knocked++; } }
      for (const d of this.debris) { d.holder.position.copy(d.body.pos); d.holder.quaternion.copy(d.body.quat); }
      this.carEffects(rdt, dt);
      if (playing) { this.record(); this.modeUpdate(rdt, dt); }
      if (this.state === 'menu' && this.player) { this.player.veh.handbrake = true; }
    }

    processEvents() {
      const W = this.world;
      const byCar = new Map();
      for (const e of W.events) {
        const A = e.a, B = e.b;
        const carA = A.userData.car, carB = B && !B.static ? B.userData.car : null;
        if (carA) { if (!byCar.has(carA)) byCar.set(carA, []); byCar.get(carA).push({ e, n: e.n, other: B }); }
        if (carB) { if (!byCar.has(carB)) byCar.set(carB, []); byCar.get(carB).push({ e, n: e.n.clone().negate(), other: A }); }
        this.eventEffects(e, carA, carB);
        this.eventStats(e, carA, carB);
      }
      for (const [car, list] of byCar) {
        list.sort((a, b) => b.e.speed - a.e.speed);
        for (let i = 0; i < Math.min(2, list.length); i++) {
          const it = list[i];
          const other = it.other;
          const om = other && !other.static ? other.mass : 0;
          this.deformWithMemory(car, it.e, it.n, om, !other || other.static);
        }
      }
      W.events.length = 0;
      // scrapes → sparks
      let scr = 0;
      for (const s of W.scrapes) {
        const sp = Math.hypot(s.v.x, s.v.z);
        if (sp > 4) { this.fx.spark(s.p, s.v, 3); scr = Math.max(scr, sp / 20); }
      }
      if (W.scrapes.length) this.scrapeLevel = Math.max(this.scrapeLevel || 0, scr);
      W.scrapes.length = 0;
    }

    deformWithMemory(car, e, n, otherMass, isStatic) {
      // crumpling makes many contacts in a row: only deform by the excess over a recent hit nearby
      const mem = car._mem || (car._mem = []);
      const t = this.simTime;
      while (mem.length && t - mem[0].t > 0.3) mem.shift();
      _q.copy(car.body.quat).invert();
      const pl = _v.copy(e.p).sub(car.body.pos).applyQuaternion(_q);
      let near = null;
      for (const m of mem) if (m.p.distanceTo(pl) < 1.3) { near = m; break; }
      if (near) {
        if (e.speed <= near.speed + 1.5) return;
        const keep = e.speed;
        const ev = Object.assign({}, e, { speed: 2.2 + (e.speed - near.speed) });
        near.speed = keep; near.t = t;
        car.onImpact(ev, n, otherMass, isStatic);
        return;
      }
      mem.push({ t, p: pl.clone(), speed: e.speed });
      car.onImpact(e, n, otherMass, isStatic);
    }

    eventEffects(e, carA, carB) {
      const sp = e.speed;
      if (sp < 3) return;
      const playerInvolved = (carA && carA.isPlayer) || (carB && carB.isPlayer);
      const car = carA || carB;
      const v = e.a.vel;
      if (car) {
        if (sp > 4) { this.fx.spark(e.p, v, Math.min(40, sp * 2)); }
        if (sp > 7) this.fx.debris(e.p, v, Math.min(25, sp));
        if (e.ground && sp > 5) this.fx.puff(e.p, 3, sp > 12);
        const k = Math.min(1.2, sp / 22) * (playerInvolved ? 1 : 0.6);
        if (sp > 3.5) this.audio.crash(k, this.timeScale < 0.5);
        if (playerInvolved) {
          this.shake = Math.max(this.shake, Math.min(1, sp / 25));
          if (sp > 6 && this.save.settings.vibrate) this.vibrate(Math.min(120, sp * 5));
          if (sp > 13 && this.save.settings.autoSlow && this.slowmoT <= 0 && this.mode.type !== 'menu') this.slowmoT = 1.3;
          if (!this.bigHit || sp > this.bigHit.speed || this.simTime - this.bigHit.t > 3) this.bigHit = { p: e.p.clone(), t: this.simTime, speed: sp };
        }
      } else if (sp > 4) {
        this.fx.puff(e.p, 1, false);
      }
      this.fxLog.push({ t: this.simTime, p: e.p.clone(), v: v.clone(), sp, car: !!car, ground: !!e.ground, player: !!playerInvolved });
    }

    eventStats(e, carA, carB) {
      const st = this.stat, P = this.player;
      const pA = carA === P, pB = carB === P;
      if (!pA && !pB) return;
      const other = pA ? e.b : e.a;
      const kmh = e.speed * 3.6;
      if (other && other.static) {
        if (other.kind === 'wall' && Math.abs(other.cx) < 1 && Math.abs(other.cz - 62) < 2) st.wallKmh = Math.max(st.wallKmh, kmh);
        if (other.kind === 'pole' && Math.abs(other.cx + 30) < 0.5 && Math.abs(other.cz - 62) < 0.5 && !st.poleKmh && kmh > 8) st.poleKmh = kmh;
      }
      if (e.ground) st.groundHitKmh = Math.max(st.groundHitKmh, kmh);
      const oc = other && !other.static && other.userData ? other.userData.car : null;
      if (oc) {
        const ai = this.ais.find(a => a.car === oc);
        if (ai && !ai.hitByPlayer && kmh > 10) {
          ai.hitByPlayer = true;
          if (ai.kind === 'traffic') st.trafficHit++;
          if (ai.kind === 'parked') st.parkedHit++;
        }
        if (oc === this.headonCar) { this._headonPending = 0.25; }
      }
      if (!e.ground && kmh > 8 && !st.firstImpact) st.firstImpact = { t: this.simTime, kmh: Math.max(kmh, Math.abs(P.veh.speed) * 3.6) };
    }

    carEffects(rdt, dt) {
      const P = this.player;
      let squeal = 0;
      for (const c of this.cars) {
        const veh = c.veh, b = c.body;
        // skid marks + tyre smoke
        for (const w of veh.wheels) {
          if (!w.grounded || w.detached) { w._lastSkid = null; continue; }
          const sliding = w.slip > 0.45 && b.vel.lengthSq() > 16;
          if (sliding) {
            const cp = w.contact.clone();
            if (w._lastSkid) this.fx.skidAt(w._lastSkid, cp, 0.22);
            w._lastSkid = cp;
            if (Math.random() < 0.25 * this.timeScale && this.quality > 0) this.fx.tyreSmoke(cp);
            if (c === P) squeal = Math.max(squeal, w.slip);
          } else w._lastSkid = null;
        }
        // engine smoke / fire
        if (veh.engineHealth < 0.45 && Math.random() < (0.5 - veh.engineHealth) * 0.6 * this.timeScale) {
          const s = c.spec;
          const hp = _v.set(0, s.yHood - s.comY + 0.1, s.L / 2 - 0.6).applyQuaternion(b.quat).add(b.pos);
          this.fx.engineSmoke(hp, veh.engineHealth < 0.2);
          if (veh.engineHealth < 0.12 && Math.random() < 0.6) this.fx.flame(hp);
        }
      }
      // player sounds
      if (P && this.state === 'play') {
        const sp = Math.abs(P.veh.speed);
        const gearSpan = P.spec.topSpeed / 5;
        const gear = Math.min(4, Math.floor(sp / gearSpan));
        const rpm = Math.min(1, (sp - gear * gearSpan) / gearSpan * 0.85 + 0.12 + (P.veh.throttle > 0 && sp < 2 ? 0.2 : 0));
        this.audio.engine(P.veh.engineHealth > 0.05 ? rpm : 0, Math.abs(P.veh.throttle), this.timeScale < 0.6 ? 0.6 : 1);
        this.audio.squeal(squeal * Math.min(1, sp / 10));
        this.scrapeLevel = (this.scrapeLevel || 0) * 0.9;
        this.audio.scrape(this.scrapeLevel);
      } else this.audio.silence();
    }

    vibrate(ms) {
      try {
        const H = root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Haptics;
        if (H) { H.impact({ style: ms > 60 ? 'HEAVY' : 'MEDIUM' }).catch(() => {}); return; }
        if (root.AndroidApp && root.AndroidApp.vibrate) root.AndroidApp.vibrate(ms | 0);
        else if (root.navigator && navigator.vibrate) navigator.vibrate(ms | 0);
      } catch (e) {}
    }

    // ---------------- mode logic ----------------
    modeUpdate(rdt, dt) {
      const P = this.player, st = this.stat, veh = P.veh;
      // air time
      const airborne = veh.onGroundWheels === 0 && P.body.groundContacts === 0;
      if (airborne) {
        if (!this._jump) this._jump = { x: P.body.pos.x, z: P.body.pos.z, pitch: 0, roll: 0, spin: 0 };
        this._air = (this._air || 0) + dt; st.bestAir = Math.max(st.bestAir, this._air);
        _q.copy(P.body.quat).invert();
        const la = _v.copy(P.body.ang).applyQuaternion(_q);
        this._jump.pitch += la.x * dt; this._jump.roll += la.z * dt; this._jump.spin += la.y * dt;
      } else {
        if (this._jump && this._air > 0.45) this.landJump(this._air, this._jump);
        this._jump = null; this._air = 0;
      }
      if (this.map.id === 'snow' && this.map.frictionAt(P.body.pos.x, P.body.pos.z) < 0.3 && Math.abs(veh.speed) > 4 && veh.wheels.some(w => w.grounded && w.slip > 0.4)) st.iceDrift += dt;
      if (this.map.id === 'mountain' && st.summitT == null && Math.hypot(P.body.pos.x, P.body.pos.z) < 58 && P.body.pos.y > 68) st.summitT = Math.round(this.chT || this.simTime);
      if (veh.speed > 0) st.dist += veh.speed * dt;
      st.maxG = Math.max(st.maxG, P.body.curG || 0);
      if (this._headonPending != null) { this._headonPending -= dt; st.headonG = Math.max(st.headonG, P.body.peakG); if (this._headonPending <= 0) this._headonPending = null; }
      if (this.mode.type === 'test') this.testUpdate(rdt, dt);
      if (this.mode.type === 'challenge') this.challengeUpdate(rdt, dt);
    }

    landJump(air, j) {
      const P = this.player, st = this.stat;
      const dist = Math.hypot(P.body.pos.x - j.x, P.body.pos.z - j.z);
      st.bestJump = Math.max(st.bestJump, dist);
      const T = Math.PI * 2 * 0.85;
      const flips = Math.floor(Math.abs(j.pitch) / T) + Math.floor(Math.abs(j.roll) / T);
      const spins = Math.floor(Math.abs(j.spin) / (Math.PI * 0.9));
      st.bestFlips = Math.max(st.bestFlips, flips);
      const up = _w.set(0, 1, 0).applyQuaternion(P.body.quat).y;
      const clean = up > 0.7;
      let pts = Math.round(air * 120 + dist * 4 + flips * 450 + spins * 120);
      if (clean && air > 0.8) pts = Math.round(pts * 1.5);
      st.stunt += pts;
      if (air > 0.8 || flips) {
        const parts = [`${air.toFixed(1)}초`, `${Math.round(dist)}m`];
        if (flips) parts.push(`공중제비 ${flips}`);
        if (spins) parts.push(`회전 ${spins}`);
        if (clean) parts.push('깔끔한 착지');
        if (this.challenge && this.challenge.group === 'stunt') this.emit('toast', `${parts.join(' · ')}  +${pts}점`);
        else if (air > 1.2) this.emit('toast', parts.join(' · '));
      }
    }

    holdDrop(dt) {
      const H = this.dropHold, b = this.player.body;
      H.t += dt;
      // a slow, small sway on the cable
      _q.setFromAxisAngle(_w.set(1, 0, 0.4).normalize(), Math.sin(H.t * 1.3) * 0.03);
      b.pos.copy(H.pos); b.quat.copy(H.quat).premultiply(_q);
      b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); b.peakG = 0;
      if (this.dropCable) { const top = _w.set(0, 1.1, 0).applyQuaternion(b.quat).add(b.pos); this.dropCable.position.set(top.x, top.y + 30, top.z); }
    }

    removeDropCable() {
      if (!this.dropCable) return;
      this.scene.remove(this.dropCable); this.dropCable.geometry.dispose(); this.dropCable.material.dispose(); this.dropCable = null;
    }

    // player released the car from the crane
    dropNow() {
      if (!this.dropHold || this.state !== 'play' || !this.player) return false;
      this.dropHold = null;
      this.removeDropCable();
      const b = this.player.body;
      b.ang.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      b.wake && b.wake();
      this.testT = 0;
      this.audio.click && this.audio.click();
      return true;
    }

    testUpdate(rdt, dt) {
      const P = this.player, sc = this.scenario;
      if (this.dropHold) return;
      this.testT += dt;
      if (this.cruise && !this.cruise.done) {
        if (!this.preImpactKmh || this.testT < 0.2) this.preImpactKmh = Math.abs(P.veh.speed) * 3.6;
        if (Math.abs(P.veh.speed) * 3.6 > (this.preImpactKmh || 0)) this.preImpactKmh = Math.abs(P.veh.speed) * 3.6;
        const hit = this.stat.firstImpact || (P.body.peakG > 6 && this.testT > 0.3);
        const passedRamp = this.cruise.until && P.body.pos.z > this.cruise.until;
        if (hit || passedRamp || this.testT > (this.runUp || 30) / Math.max(5, this.cruise.v) + 5) { this.cruise.done = true; this.impactT = this.testT; P.body.peakG = Math.max(P.body.peakG, 0); }
      }
      if (sc.id === 'drop' && !this.impactT && P.body.groundContacts > 0) this.impactT = this.testT;
      if (this.impactT != null && !this.testDone) {
        const settle = Math.abs(P.veh.speed) < 0.6 && P.body.ang.length() < 0.4;
        if ((this.testT - this.impactT > 1.2 && settle) || this.testT - this.impactT > 6) {
          this.testDone = true;
          this.finishTest();
        }
      }
    }

    finishTest() {
      const P = this.player, sc = this.scenario;
      const g = Math.round(P.body.peakG);
      const dmg = P.damagePct();
      const glass = Object.values(P.glass).filter(Boolean).length;
      const grade = g < 25 ? 'A' : g < 38 ? 'B' : g < 50 ? 'C' : g < 62 ? 'D' : 'E';
      const kmh = sc.id === 'drop' ? Math.round(Math.sqrt(2 * 9.81 * this.dropH) * 3.6) : Math.round(this.preImpactKmh || this.mode.speed);
      const coins = Math.max(10, Math.round(dmg * 1.2 + kmh * 0.4 + P.partsLost * 6));
      const res = { kind: 'test', title: sc.name, car: P.spec.name, kmh, g, dmg, parts: P.partsLost, glass, cost: P.cost, grade, coins, speedLabel: sc.id === 'drop' ? `${this.dropH}m 낙하 (착지 시속 ${kmh}km)` : `시속 ${kmh}km` };
      this.awardCoins(coins);
      this.save.results = (this.save.results || 0) + 1;
      this.persist();
      this.lastResult = res;
      this.state = 'result';
      this.emit('result', res);
    }

    challengeUpdate(rdt, dt) {
      const ch = this.challenge;
      this.chT = (this.chT || 0) + dt;
      if (this.simTime < 0.05) this.chT = 0;
      const left = ch.time - this.chT;
      const m = ch.metric(this);
      this.chMetric = m;
      let over = left <= 0 || (ch.fail && ch.fail(this));
      if (!over && ch.end && ch.end(this)) { this.endT = (this.endT || 0) + rdt; if (this.endT > 1.6) over = true; }
      if (over && this.state === 'play') this.finishChallenge();
    }

    starsFor(ch, m) {
      if (m == null || isNaN(m)) return 0;
      let s = 0;
      for (let i = 0; i < 3; i++) if (ch.lower ? m <= ch.stars[i] : m >= ch.stars[i]) s = i + 1;
      return s;
    }

    finishChallenge() {
      const ch = this.challenge;
      let m = ch.metric(this);
      if (ch.id === 'tough' && this.player.damagePct() >= 20) m = Math.round(this.stat.dist / 100) / 10; // keep distance until the crash
      const stars = this.starsFor(ch, m);
      const prev = this.save.stars[ch.id] || 0;
      const coins = Math.max(0, stars - prev) * 60 + stars * 10 + (ch.coins && m != null ? Math.max(0, Math.round(ch.coins(m))) : 0);
      if (stars > prev) this.save.stars[ch.id] = stars;
      const best = this.save.best[ch.id];
      if (m != null && (best == null || (ch.lower ? m < best : m > best))) this.save.best[ch.id] = m;
      this.awardCoins(coins);
      this.save.results = (this.save.results || 0) + 1;
      this.persist();
      const res = { kind: 'challenge', group: ch.group || null, derby: !!ch.derby, win: !!ch.derby && this.derbyOver() && !this.playerWrecked(), lost: !!ch.derby && this.playerWrecked(), title: ch.name, goal: ch.goal, metric: m, unit: ch.unit, stars, prev, coins, thresholds: ch.stars, lower: !!ch.lower, dmg: this.player.damagePct(), cost: this.player.cost, parts: this.player.partsLost, g: Math.round(this.player.body.peakG) };
      this.lastResult = res;
      this.state = 'result';
      this.emit('result', res);
    }

    awardCoins(n) { this.save.coins = (this.save.coins || 0) + n; this.emit('coins', this.save.coins); }

    // ---------------- replay ----------------
    record() {
      if (this.simTime - this.lastRec < 1 / 30) return;
      this.lastRec = this.simTime;
      const objs = [];
      for (const b of this.world.bodies) objs.push(b.id, b.pos.x, b.pos.y, b.pos.z, b.quat.x, b.quat.y, b.quat.z, b.quat.w);
      const wheels = this.cars.map(c => c.veh.wheels.map(w => [w.center.y, w.spin]));
      const steer = this.cars.map(c => c.veh.steer);
      this.frames.push({ t: this.simTime, objs: new Float32Array(objs), wheels, steer });
      const keep = 9;
      while (this.frames.length && this.simTime - this.frames[0].t > keep) this.frames.shift();
      while (this.fxLog.length && this.simTime - this.fxLog[0].t > keep + 1) this.fxLog.shift();
      if (this.frames.length && this.frameN % 30 === 0) { const t0 = this.frames[0].t; for (const c of this.cars) c.bake(t0); }
    }

    canReplay() { return this.frames.length > 20; }

    startReplay() {
      if (!this.canReplay() || this.state === 'replay') return false;
      this.prevState = this.state;
      this.state = 'replay';
      const t0 = this.frames[0].t;
      for (const c of this.cars) c.bake(t0);
      this.liveSnaps = this.cars.map(c => c.snapshot());
      for (const c of this.cars) c.restore(c.base, false);
      this.replayCursor = this.cars.map(() => 0);
      this.replayT = t0;
      this.replayFxI = this.fxLog.findIndex(f => f.t >= t0);
      if (this.replayFxI < 0) this.replayFxI = this.fxLog.length;
      // start a bit before the big crash if there was one
      const big = this.bigHit && this.bigHit.t >= t0 ? this.bigHit : null;
      this.replayFocus = big ? big.p.clone() : this.player.body.pos.clone();
      this.replayStart = big ? Math.max(t0, big.t - 1.8) : Math.max(t0, this.frames[this.frames.length - 1].t - 6);
      this.replaySpeed = 1;
      this.replayCam = 0; this.replayCamT = 0;
      this.fx.clear();
      this.audio.silence();
      this.replayT = this.replayStart;
      this.applyReplayFrame(this.replayT, true);
      this.emit('replay', true);
      return true;
    }

    applyReplayFrame(t) {
      const F = this.frames;
      let i = 0;
      while (i < F.length - 2 && F[i + 1].t <= t) i++;
      const a = F[i], b = F[Math.min(F.length - 1, i + 1)];
      const k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0;
      const mapA = this._idx(a), mapB = this._idx(b);
      for (const [id, ia] of mapA) {
        const ib = mapB.has(id) ? mapB.get(id) : ia;
        const A = a.objs, B = mapB.has(id) ? b.objs : a.objs;
        const pos = _v.set(A[ia + 1] + (B[ib + 1] - A[ia + 1]) * k, A[ia + 2] + (B[ib + 2] - A[ia + 2]) * k, A[ia + 3] + (B[ib + 3] - A[ia + 3]) * k);
        _q.set(A[ia + 4], A[ia + 5], A[ia + 6], A[ia + 7]); _q2.set(B[ib + 4], B[ib + 5], B[ib + 6], B[ib + 7]);
        _q.slerp(_q2, k);
        const obj = this.objForId(id);
        if (obj) { obj.position.copy(pos); obj.quaternion.copy(_q); }
      }
      // car wheels
      this.cars.forEach((c, ci) => {
        const wa = a.wheels[ci], st = a.steer[ci];
        if (!wa) return;
        c.model.wheels.forEach((mw, wi) => {
          if (mw.detached) return;
          mw.g.position.set(c.spec.wheels[wi].x, wa[wi][0], c.spec.wheels[wi].z);
          mw.g.rotation.set(0, (c.veh.wheels[wi].front ? st : 0) + c.veh.wheels[wi].toe, 0);
          mw.spin.rotation.x = wa[wi][1];
        });
        // logged damage up to t
        while (this.replayCursor[ci] < c.log.length && c.log[this.replayCursor[ci]].t <= t) { c.applyLogged(c.log[this.replayCursor[ci]], true); this.replayCursor[ci]++; }
        if (c.dirty.size) { for (const g of c.dirty) g.computeVertexNormals(); c.dirty.clear(); }
      });
    }
    _idx(f) {
      if (f._m) return f._m;
      const m = new Map();
      for (let i = 0; i < f.objs.length; i += 8) m.set(Math.round(f.objs[i]), i);
      return (f._m = m);
    }
    objForId(id) {
      for (const c of this.cars) if (c.body.id === id) return c.model.group;
      return this.bodyMeshes.get(id) || null;
    }

    updateReplay(rdt) {
      const F = this.frames;
      if (!F.length) { this.stopReplay(); return; }
      const end = Math.min(F[F.length - 1].t, this.bigHit ? Math.max(this.bigHit.t + 3.5, this.replayStart + 5) : 1e9);
      const nearBig = this.bigHit && this.replayT > this.bigHit.t - 0.35 && this.replayT < this.bigHit.t + 1.1;
      const sp = this.replaySlow ? 0.2 : nearBig ? 0.3 : 1;
      this.replaySpeed += (sp - this.replaySpeed) * Math.min(1, rdt * 5);
      const prevT = this.replayT;
      if (this.replayT < this.replayStart) this.replayT = Math.min(this.replayStart, this.replayT + rdt * 8);
      else this.replayT += rdt * this.replaySpeed;
      // fx & sounds from the log
      while (this.replayFxI < this.fxLog.length && this.fxLog[this.replayFxI].t <= this.replayT) {
        const f = this.fxLog[this.replayFxI++];
        if (f.t < this.replayStart - 0.05) continue;
        if (f.car && f.sp > 4) { this.fx.spark(f.p, f.v, Math.min(40, f.sp * 2)); if (f.sp > 7) this.fx.debris(f.p, f.v, Math.min(25, f.sp)); }
        if (f.ground && f.sp > 5) this.fx.puff(f.p, 3, f.sp > 12);
        if (f.sp > 3.5 && f.player) this.audio.crash(Math.min(1.2, f.sp / 22), this.replaySpeed < 0.5);
      }
      this.applyReplayFrame(this.replayT);
      this.replayCamT += rdt;
      if (this.replayCamT > 2.6) { this.replayCamT = 0; this.replayCam = (this.replayCam + 1) % 4; }
      if (this.replayT >= end) this.stopReplay();
      this.emit('replayTick', { t: this.replayT - F[0].t, len: end - F[0].t, slow: this.replaySpeed < 0.6 });
    }

    stopReplay() {
      if (this.state !== 'replay') return;
      this.cars.forEach((c, i) => {
        // finish applying remaining log so geometry state equals live
        c.restore(this.liveSnaps[i], true);
        c.sync();
      });
      for (const d of this.debris) { d.holder.position.copy(d.body.pos); d.holder.quaternion.copy(d.body.quat); }
      for (const pr of this.props) { pr.mesh.position.copy(pr.body.pos); pr.mesh.quaternion.copy(pr.body.quat); }
      this.fx.clear();
      this.state = this.prevState === 'result' ? 'result' : 'play';
      this.lastT = performance.now();
      this.emit('replay', false);
    }

    addDebris(db, part, car) {
      const holder = new THREE.Group();
      holder.position.copy(db.pos); holder.quaternion.copy(db.quat);
      this.scene.add(holder);
      holder.add(part.mesh);
      part.mesh.position.copy(part.center).negate();
      part.mesh.quaternion.identity();
      part.holder = holder;
      this.debris.push({ body: db, holder, part, car });
      this.bodyMeshes.set(db.id, holder);
      this.fx.debris(db.pos, db.vel, 6);
      if (this.debris.length > 46) {
        const old = this.debris.shift();
        this.world.remove(old.body);
        this.scene.remove(old.holder);
        this.bodyMeshes.delete(old.body.id);
      }
    }

    // ---------------- camera ----------------
    cycleCamera() { this.camMode = (this.camMode + 1) % 4; this.camSnap = true; this.orbit.user = false; return this.camMode; }

    updateCamera(rdt) {
      const cam = this.camera, P = this.player;
      if (!P) return;
      const b = P.body;
      const target = _w.copy(b.pos);
      if (this.state === 'menu') {
        this.orbit.yaw += rdt * 0.25;
        const d = Math.max(8.5, P.spec.L * 1.25 + 3), hy = 1.6 * Math.max(1, P.spec.yRoof / 1.5);
        cam.position.set(b.pos.x + Math.sin(this.orbit.yaw) * d, b.pos.y + hy, b.pos.z + Math.cos(this.orbit.yaw) * d);
        cam.lookAt(b.pos.x, b.pos.y + 0.2 + (P.spec.yRoof - 1.5) * 0.3, b.pos.z);
        return;
      }
      if (this.state === 'replay') {
        const f = this.replayFocus;
        const pc = this.player.model.group.position;
        const look = _v.copy(pc).lerp(f, 0.3);
        const presets = [[7, 1.1, 0.6], [-6, 2.4, -2.5], [2.5, 0.6, 9], [0, 9, 0.1]];
        if (this.replayCam === 3) {
          // chase-style follow
          _q.copy(this.player.model.group.quaternion);
          const back = new V3(0, 2.2, -7.5).applyQuaternion(_q); back.y = Math.abs(back.y) + 1.2;
          cam.position.lerp(pc.clone().add(back), Math.min(1, rdt * 3));
        } else {
          const sz = Math.max(1, this.player.spec.L / 4.6), p = presets[this.replayCam].map(v => v * sz);
          const g = this.world.ground(f.x + p[0], f.z + p[2]);
          cam.position.set(f.x + p[0], Math.max(g + 0.4, f.y + p[1]), f.z + p[2]);
        }
        cam.lookAt(look.x, look.y + 0.3, look.z);
        return;
      }
      const fwd = _v.set(0, 0, 1).applyQuaternion(b.quat);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.05) fwd.copy(this._lastFwd || new V3(0, 0, 1)); else fwd.normalize();
      // when moving backwards fast keep looking along travel
      this._lastFwd = (this._lastFwd || fwd.clone()).lerp(fwd, Math.min(1, rdt * 3)).normalize();
      const lf = this._lastFwd;
      let desired, look;
      const sh = this.shake; this.shake *= Math.pow(0.02, rdt);
      if (this.camMode === 0 || this.camMode === 2) {
        const far = this.camMode === 2;
        const dist = (far ? 11 : 6.2) + P.spec.L * 0.35, h = (far ? 4.2 : 2.1) + (P.spec.yRoof - 1.4);
        desired = new V3(target.x - lf.x * dist, target.y + h, target.z - lf.z * dist);
        const g = this.world.ground(desired.x, desired.z) + 0.6;
        if (desired.y < g) desired.y = g;
        look = new V3(target.x + lf.x * 2, target.y + 0.8, target.z + lf.z * 2);
        if (this.camSnap) cam.position.copy(desired);
        else cam.position.lerp(desired, Math.min(1, rdt * 5));
      } else if (this.camMode === 1) {
        const s = P.spec;
        const lp = new V3(0.36 * (s.W / 1.8), s.yBelt + 0.38 - s.comY, s.zRoofF + 0.05);
        desired = lp.applyQuaternion(b.quat).add(b.pos);
        cam.position.copy(desired);
        look = new V3(0, s.yBelt + 0.2 - s.comY, s.zRoofF + 12).applyQuaternion(b.quat).add(b.pos);
      } else {
        // orbit
        const o = this.orbit;
        if (!o.user) o.yaw = Math.atan2(-lf.x, -lf.z);
        const d = o.dist;
        desired = new V3(target.x + Math.sin(o.yaw) * Math.cos(o.pitch) * d, target.y + Math.sin(o.pitch) * d + 0.5, target.z + Math.cos(o.yaw) * Math.cos(o.pitch) * d);
        const g = this.world.ground(desired.x, desired.z) + 0.4;
        if (desired.y < g) desired.y = g;
        cam.position.lerp(desired, this.camSnap ? 1 : Math.min(1, rdt * 8));
        look = target.clone().add(new V3(0, 0.6, 0));
      }
      this.camSnap = false;
      if (sh > 0.01) { cam.position.x += (Math.random() - 0.5) * sh * 0.5; cam.position.y += (Math.random() - 0.5) * sh * 0.4; }
      cam.lookAt(look);
    }
    orbitDrag(dx, dy) {
      if (this.camMode !== 3) { this.camMode = 3; }
      const o = this.orbit; o.user = true;
      o.yaw -= dx * 0.008; o.pitch = Math.max(0.05, Math.min(1.35, o.pitch + dy * 0.006));
    }

    updateSun() {
      const P = this.player; if (!P) return;
      const p = this.state === 'replay' ? P.model.group.position : P.body.pos;
      this.sun.position.set(p.x + 40, p.y + 70, p.z + 25);
      this.sun.target.position.copy(p);
      this.sky.position.copy(this.camera.position);
    }

    pause(on) {
      if (on && this.state === 'play') { this.state = 'paused'; this.audio.silence(); }
      else if (!on && this.state === 'paused') { this.state = 'play'; this.lastT = performance.now(); }
    }

    // ---------------- garage helpers ----------------
    showcase(id, paintId) {
      if (this.state !== 'menu' || !this.world) return;
      const spec = this.specFor(carById(id).id);
      const paint = paintId ? (PAINTS.find(p => p.id === paintId) || PAINTS[0]).c : this.paintHex(spec.id);
      if (this.player) { this.player.dispose(); this.cars.splice(this.cars.indexOf(this.player), 1); }
      this.player = this.spawnCar(spec, paint, 0, -120, 0, { player: true });
      this.player.veh.handbrake = true; this.player.veh.brake = 1;
    }
    freeDriveCoins() {
      const P = this.player; if (!P || !this.mode || this.mode.type !== 'free') return 0;
      const n = Math.min(200, Math.round(P.cost / 150000) + P.partsLost * 3);
      if (n > 0) { this.awardCoins(n); this.persist(); }
      return n;
    }
    owns(id) { return this.save.owned.includes(id); }
    buyCar(id) {
      const c = CARS.find(x => x.id === id);
      if (!c || this.owns(id) || this.save.coins < c.price) return false;
      this.save.coins -= c.price; this.save.owned.push(id); this.save.car = id; this.persist(); this.emit('coins', this.save.coins);
      return true;
    }
    selectCar(id) { if (!this.owns(id)) return false; this.save.car = id; this.persist(); return true; }
    selectPaint(id, carId) { this.save.paints[carId || this.save.car] = id; this.persist(); }
    paintId(carId) { return this.save.paints[carId] || carById(carId).paint || 'red'; }
    paintHex(carId) { const id = this.paintId(carId); return (PAINTS.find(p => p.id === id) || PAINTS[0]).c; }
    specFor(carId) { return applyUpgrades(carById(carId), this.save.upg[carId]); }
    upgLevel(carId, k) { return (this.save.upg[carId] || {})[k] || 0; }
    upgradeCost(carId, k) { return upgradeCost(carById(carId), this.upgLevel(carId, k)); }
    buyUpgrade(carId, k) {
      const lvl = this.upgLevel(carId, k); if (lvl >= 3 || !this.owns(carId)) return false;
      const cost = this.upgradeCost(carId, k); if (this.save.coins < cost) return false;
      this.save.coins -= cost;
      const u = this.save.upg[carId] || (this.save.upg[carId] = {}); u[k] = lvl + 1;
      this.persist(); this.emit('coins', this.save.coins);
      return true;
    }
  }

  root.CrashGame = { UPGRADES, carById,  Game, SCENARIOS, CHALLENGES };
})(typeof window !== 'undefined' ? window : globalThis);

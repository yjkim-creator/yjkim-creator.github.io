/* 앱 뼈대: 시계, 탭, 알림, 눈, 리허설 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  // ---------- 시계 ----------
  // 개발할 때(127.0.0.1) 주소 뒤에 ?now=2026-12-24T16:00:00Z 를 붙이면 그 시각으로 시험할 수 있어요.
  const Clock = {
    offset: 0,
    rehearsal: null,
    init() {
      const p = window.DEV && new URLSearchParams(location.search).get('now');
      if (p) { const t = Date.parse(p); if (!isNaN(t)) this.offset = t - Date.now(); }
    },
    real() { return Date.now() + this.offset; },
    now() {
      const r = this.rehearsal;
      if (!r) return this.real();
      const f = (performance.now() - r.start) / r.len;
      if (f >= 1) return r.to;
      return r.from + (r.to - r.from) * f;
    },
  };

  // ---------- 숫자/시간 표시 ----------
  function ic(name, cls) { return `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="#i-${name}"/></svg>`; }
  function korNum(n) {
    n = Math.max(0, Math.floor(n));
    if (n >= 1e8) {
      const eok = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4);
      return eok.toLocaleString('ko-KR') + '억' + (man ? '\u00a0' + man.toLocaleString('ko-KR') + '만' : '');
    }
    if (n >= 1e4) {
      const man = Math.floor(n / 1e4), rest = n % 1e4;
      return man.toLocaleString('ko-KR') + '만' + (rest ? '\u00a0' + rest.toLocaleString('ko-KR') : '');
    }
    return n.toLocaleString('ko-KR');
  }
  // 단위 붙이기: "2,500개", "10만 개", "4억 7,141만 개"
  function unit(n, u) {
    const s = korNum(n);
    return /[만억]$/.test(s) ? s + '\u00a0' + u : s + u;
  }
  function timeStr(t, withDate) {
    const d = new Date(t);
    const h = d.getHours(), m = d.getMinutes();
    const ap = h >= 21 ? '밤' : h < 6 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : '저녁';
    const hh = h % 12 === 0 ? 12 : h % 12;
    const s = h === 0 ? (m === 0 ? '0시(자정)' : `0시 ${m}분`) : `${ap} ${hh}시${m ? ' ' + m + '분' : ''}`;
    return withDate ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${s}` : s;
  }

  // ---------- 알림/색종이 ----------
  let toastTimer = 0;
  function toast(msg, ms) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2200);
  }
  function hideToast() { clearTimeout(toastTimer); $('toast').classList.remove('show'); }
  const calm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function confetti(n) {
    if (calm) return;
    const box = $('confetti');
    const colors = ['#e8423f', '#ffd166', '#3fbf7f', '#7fb3ff', '#ffffff', '#ff9ecb'];
    for (let i = 0; i < (n || 60); i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
      c.style.animationDelay = (Math.random() * 0.4) + 's';
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(c);
      setTimeout(() => c.remove(), 3800);
    }
  }
  function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 진동 없음 */ } }

  // ---------- 눈 내리는 배경 ----------
  const Snow = {
    flakes: [], cv: null, cx: null, w: 0, h: 0, active: true,
    init() {
      this.cv = $('snow'); this.cx = this.cv.getContext('2d');
      this.resize();
      for (let i = 0; i < 70; i++) this.flakes.push(this.make(true));
    },
    make(any) {
      return { x: Math.random() * this.w, y: any ? Math.random() * this.h : -5, r: 0.8 + Math.random() * 2.2, s: 12 + Math.random() * 30, d: Math.random() * 6 };
    },
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = innerWidth; this.h = innerHeight;
      this.cv.width = this.w * dpr; this.cv.height = this.h * dpr;
      this.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    step(dt, t) {
      const c = this.cx;
      c.clearRect(0, 0, this.w, this.h);
      if (!this.active) return;
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (const f of this.flakes) {
        f.y += f.s * dt;
        f.x += Math.sin(t / 1000 + f.d) * 8 * dt;
        if (f.y > this.h + 5) Object.assign(f, this.make(false));
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.283); c.fill();
      }
    },
  };

  // ---------- 탭 ----------
  const tabs = {};
  let current = 'radar';
  function register(name, mod) { tabs[name] = mod; }
  function show(name) {
    if (name === current) return;
    if (tabs[current] && tabs[current].hide) tabs[current].hide();
    current = name;
    $('confetti').textContent = '';
    document.querySelectorAll('.tab').forEach((s) => s.classList.toggle('active', s.id === 'tab-' + name));
    document.querySelectorAll('.tab-btn').forEach((b) => { const on = b.dataset.tab === name; b.classList.toggle('active', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    Snow.active = name !== 'game' && !calm;
    document.body.classList.toggle('on-game', name === 'game');
    document.body.classList.toggle('on-radar', name === 'radar');
    if (tabs[name] && tabs[name].show) tabs[name].show();
  }

  // ---------- 리허설 비행 ----------
  function startRehearsal() {
    const R = Route.scheduleFor(Clock.real());
    // 올해 비행이 끝난 뒤에는 리허설이 아니라 다시 보기예요
    const replay = Route.stateAt(R, Clock.real()).phase === 'after';
    Clock.rehearsal = { replay, start: performance.now(), len: 150e3, from: replay ? R.depart + 1 : R.depart - 15 * 60e3, to: R.ret + 5 * 60e3, R };
    $('rehearsalText').textContent = replay ? '올해 비행 다시 보기' : '리허설 비행 중';
    $('rehearsalBar').hidden = false;
    document.body.classList.add('rehearsing');
    Sound.jingle();
    if (tabs.radar && tabs.radar.onRehearsal) tabs.radar.onRehearsal(true);
  }
  function stopRehearsal(silent) {
    const replay = Clock.rehearsal && Clock.rehearsal.replay;
    document.body.classList.remove('rehearsing');
    Clock.rehearsal = null;
    $('rehearsalBar').hidden = true;
    if (tabs.radar && tabs.radar.onRehearsal) tabs.radar.onRehearsal(false);
    if (!silent) toast(replay ? '다시 보기가 끝났어요. 내년에 또 만나요!' : '리허설이 끝났어요. 진짜 비행은 크리스마스 이브에!');
  }

  // ---------- 앞에 뜨는 창 (끝내기 확인, 개인정보 안내) ----------
  let dialog = null, dialogFrom = null;
  function openDialog(id, focusId) {
    if (dialog) return;
    dialog = $(id); dialogFrom = document.activeElement;
    $('confetti').textContent = '';
    dialog.hidden = false; $('app').inert = $('rehearsalBar').inert = true;
    $(focusId).focus();
  }
  function closeDialog() {
    if (!dialog) return;
    dialog.hidden = true; dialog = null; $('app').inert = $('rehearsalBar').inert = false;
    if (dialogFrom && dialogFrom.focus) dialogFrom.focus();
  }

  // ---------- 시작 ----------
  let last = 0;
  function loop(t) {
    if (window.DEV && window.__freeze) { last = t; requestAnimationFrame(loop); return; } // 화면 캡처 시험용
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    Snow.step(dt, t);
    if (Clock.rehearsal) {
      const r = Clock.rehearsal;
      const f = Math.min(1, (performance.now() - r.start) / r.len);
      $('rehearsalText').textContent = `${r.replay ? '올해 비행 다시 보기' : '리허설 비행 중'} · ${Math.round(f * 100)}%`;
      if (f >= 1) stopRehearsal(false);
    }
    for (const k in tabs) if (tabs[k].frame) tabs[k].frame(dt, t, k === current);
    requestAnimationFrame(loop);
  }

  function start() {
    Clock.init();
    Snow.init();
    document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => { Sound.tap(); show(b.dataset.tab); }));
    const sb = $('soundBtn');
    const gsb = $('gameSoundBtn');
    const showSound = () => [sb, gsb].forEach((b) => { b.innerHTML = App.ic(Sound.on ? 'sound' : 'mute'); b.setAttribute('aria-label', Sound.on ? '소리 끄기' : '소리 켜기'); });
    const flip = () => { Sound.toggle(); showSound(); };
    showSound();
    sb.addEventListener('click', flip);
    gsb.addEventListener('click', flip);
    $('exitNo').addEventListener('click', closeDialog);
    $('privacyClose').addEventListener('click', closeDialog);
    $('privacyOpen').addEventListener('click', () => { if (!$('privacyFrame').getAttribute('src')) $('privacyFrame').src = 'privacy.html#app'; openDialog('privacyBox', 'privacyClose'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDialog(); });
    $('privacyFrame').addEventListener('load', () => { try { $('privacyFrame').contentWindow.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDialog(); }); } catch (e) { /* 닫기 단추로 닫아요 */ } });
    $('rehearsalStop').addEventListener('click', () => stopRehearsal(true));
    document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
    window.addEventListener('resize', () => { Snow.resize(); for (const k in tabs) if (tabs[k].resize) tabs[k].resize(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && tabs.game && tabs.game.pause) tabs.game.pause(); Sound.background(document.hidden); });
    // 한 화면이 고장 나도 다른 화면은 열리게 따로 시작해요
    for (const k in tabs) if (tabs[k].init) { try { tabs[k].init(); } catch (e) { console.warn(k, e); delete tabs[k]; } }
    if (calm) Snow.active = false;
    if (tabs.radar && tabs.radar.show) tabs.radar.show();
    // 안드로이드 뒤로 가기: 레이더가 아닌 탭이면 레이더로, 레이더에서는 끝낼지 물어봐요
    try {
      const AppPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
      if (AppPlugin) {
        $('exitYes').addEventListener('click', () => AppPlugin.exitApp());
        AppPlugin.addListener('backButton', () => {
          if (dialog) closeDialog();
          else if (current !== 'radar') show('radar');
          else openDialog('exitAsk', 'exitNo');
        });
      }
    } catch (e) { /* 웹에서는 없음 */ }
    requestAnimationFrame(loop);
  }

  window.App = { ic, start, register, show, toast, hideToast, confetti, vibrate, korNum, unit, timeStr, startRehearsal, stopRehearsal, get current() { return current; } };
  window.Clock = Clock;
})();

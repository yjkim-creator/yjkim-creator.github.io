/*
 * 광고 (AdMob) — 보상형·전면 광고 흐름
 * ------------------------------------------------------------
 * 광고 ID는 config.js 의 ADS 에 있어요. 지금은 구글이 공개한 "테스트 광고 ID"라서 돈이 나가거나 들어오지 않아요.
 * 출시 직전에 AdMob 콘솔에서 만든 실제 ID로 바꾸고 ADS.TEST 를 false 로 해요.
 *
 * 어디서 어떻게 보이나요
 *   - 앱(안드로이드·아이폰): @capacitor-community/admob 플러그인이 있으면 진짜 AdMob 테스트 광고가 떠요
 *   - 웹 미리보기: 플러그인이 없으니 "테스트 광고" 화면을 대신 띄워서 흐름(보상·닫기)을 그대로 보여 줘요
 *   - 그 밖(자동 시험 등): 광고를 띄우지 않아요
 *
 * 자리 (PLACES)
 *   보상형 (보고 싶은 사람만 눌러요)
 *     rw_double   결과 화면: 이번 판 코인 2배                    (봇전·온라인 모두, 판마다 1번)
 *     rw_free     상점: 무료 코인 30                              (하루 5번)
 *     rw_season   시즌 보상 화면: 시즌 보상 +50%                  (시즌마다 1번)
 *   전면 (화면이 바뀌는 틈에만)
 *     it_bot      봇전이 끝난 뒤 결과 화면으로 가기 전            (봇전 3판마다, 3분 간격, 처음 5판은 안 띄움)
 *                 랭크(봇과 붙은 랭크 판 포함)·자유·친구 대전, 팀전, 튜토리얼, 관전, 다시보기 뒤에는 절대 안 띄워요
 *   배너 (ADS.BANNER 가 true 일 때만, 전투 화면에는 없어요)
 *     bn_home     홈 화면 아래 메뉴 위
 *     bn_lobby    순위표·미션·프로필·전적·업적 화면
 *   금지: 경기 중(play), 상대 찾기, VS 화면, 랭크·팀전 결과 직후 전면광고
 *
 * 광고 제거 상품 (noads): 사면 전면·배너가 사라지고, 보상형은 계속 고를 수 있어요.
 *
 * 앱에 붙이는 법 (SETUP_KO.md 에도 있어요)
 *   1) npm i @capacitor-community/admob && npx cap sync
 *   2) AndroidManifest.xml 의 com.google.android.gms.ads.APPLICATION_ID, iOS Info.plist 의 GADApplicationIdentifier
 *      (지금은 테스트 앱 ID가 들어 있어요)
 *   3) 한국·유럽 사용자 동의(UMP) 창은 init() 에서 먼저 띄워요. 아이폰은 추적 허용(ATT)도 물어요
 */
(function () {
  'use strict';

  const CFG = (window.PPOJJAK_CONFIG && window.PPOJJAK_CONFIG.ADS) || {};
  const PLACES = {
    rw_double: { type: 'rewarded', perMatch: 1 },
    rw_free: { type: 'rewarded', perDay: 5 },
    rw_box: { type: 'rewarded', perDay: 3 }, // 상점 무료 상자
    rw_season: { type: 'rewarded', perSeason: 1 },
    // 쿵쿵랩 전면 규칙: '다시 하기'를 누를 때만, 앱 켜고 60초 뒤부터, 마지막 광고(보상형 포함)에서 90초 간격
    it_bot: { type: 'interstitial', gapSec: 90, firstSec: 60 },
    bn_home: { type: 'banner' },
    bn_lobby: { type: 'banner' },
  };
  // 전면광고를 띄워도 되는 판 종류 (봇전만)
  const IT_KINDS = ['bot', 'free-bot']; // 랭크에서 상대가 없어 봇과 붙은 판(rank-bot)도 랭크라서 빼요

  const st = { startedAt: Date.now(), botGames: 0, games: 0, lastIt: 0, banner: '', day: '', used: {}, busy: false };
  // 하루 횟수는 앱을 껐다 켜도 이어져요
  try { const sv = JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem('pj_ads')) || 'null'); if (sv && typeof sv.day === 'string' && sv.used && typeof sv.used === 'object') { st.day = sv.day; st.used = sv.used; } } catch (e) { /* 무시 */ }
  const keepUsed = () => { try { localStorage.setItem('pj_ads', JSON.stringify({ day: st.day, used: st.used })); } catch (e) { /* 무시 */ } };
  const meta = () => (window.Meta ? window.Meta.M : {});
  const today = () => new Date().toISOString().slice(0, 10);
  const ko = () => !window.I18N || window.I18N.lang !== 'en';
  const plugin = () => { try { const C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.AdMob; } catch (e) { return null; } };
  const platform = () => { try { return window.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android'; } catch (e) { return 'android'; } };
  const idOf = (type) => ((CFG[platform()] || {})[type]) || '';
  // 웹 미리보기인지 (진짜 브라우저에서만 가짜 광고 화면을 그려요)
  const realDom = () => typeof HTMLElement !== 'undefined' && typeof document !== 'undefined' && document.body && document.body instanceof HTMLElement;

  // ---------- 웹 미리보기용 "테스트 광고" 화면 ----------
  function webAd(kind) {
    return new Promise((resolve) => {
      const need = kind === 'rewarded' ? 5 : 3; // 보상형은 5초 끝까지 보면 보상, 전면은 3초 뒤 닫을 수 있어요
      const el = document.createElement('div');
      el.setAttribute('role', 'dialog');
      el.style.cssText = 'position:fixed;inset:0;z-index:50;background:linear-gradient(#3d2b8a,#1b1240);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff7ea;font-family:' + ((window.UI && window.UI.FONT) || 'sans-serif') + ';text-align:center;user-select:none;touch-action:none';
      el.innerHTML =
        '<div style="position:absolute;top:calc(env(safe-area-inset-top,0px) + 14px);left:16px;font-size:12px;font-weight:800;background:#ffd56b;color:#3a2600;border-radius:8px;padding:3px 8px">' + (ko() ? '테스트 광고' : 'Test ad') + '</div>' +
        '<button data-x style="position:absolute;top:calc(env(safe-area-inset-top,0px) + 8px);right:10px;width:44px;height:44px;border-radius:22px;border:1px solid rgba(255,255,255,0.35);background:rgba(0,0,0,0.25);color:#fff;font-size:20px;font-weight:900">✕</button>' +
        '<div style="font-size:54px;line-height:1">🎬</div>' +
        '<div style="font-size:22px;font-weight:900;margin-top:16px">' + (ko() ? (kind === 'rewarded' ? '보상형 테스트 광고예요' : '전면 테스트 광고예요') : (kind === 'rewarded' ? 'Rewarded test ad' : 'Interstitial test ad')) + '</div>' +
        '<div style="font-size:14px;opacity:0.75;margin-top:8px;max-width:280px">' + (ko() ? '앱에서는 이 자리에 AdMob 테스트 광고가 나와요' : 'In the app, an AdMob test ad shows here') + '</div>' +
        '<div style="width:220px;height:10px;border-radius:5px;background:rgba(255,255,255,0.15);margin-top:28px;overflow:hidden"><div data-bar style="height:100%;width:0;background:#ffd56b;border-radius:5px"></div></div>' +
        '<div data-msg style="font-size:14px;font-weight:800;margin-top:12px;min-height:20px"></div>' +
        '<button data-ok style="display:none;margin-top:18px;height:50px;padding:0 28px;border-radius:25px;border:none;background:#ffd56b;color:#3a2600;font-size:17px;font-weight:900"></button>';
      document.body.appendChild(el);
      const bar = el.querySelector('[data-bar]'), msg = el.querySelector('[data-msg]'), ok = el.querySelector('[data-ok]'), x = el.querySelector('[data-x]');
      const t0 = performance.now(); let done = false, closed = false;
      const end = (got) => { if (closed) return; closed = true; clearInterval(iv); el.remove(); resolve(got); };
      const iv = setInterval(() => {
        const s = (performance.now() - t0) / 1000;
        bar.style.width = Math.min(100, (s / need) * 100) + '%';
        const left = Math.max(0, Math.ceil(need - s));
        if (!done) msg.textContent = kind === 'rewarded' ? (ko() ? `${left}초 뒤 보상을 받아요` : `Reward in ${left}s`) : (ko() ? `${left}초 뒤 닫을 수 있어요` : `Close in ${left}s`);
        if (!done && s >= need) {
          done = true;
          msg.textContent = kind === 'rewarded' ? (ko() ? '끝까지 봤어요!' : 'Done!') : '';
          ok.textContent = kind === 'rewarded' ? (ko() ? '보상 받기' : 'Get reward') : (ko() ? '닫기' : 'Close');
          ok.style.display = 'block';
        }
      }, 100);
      ok.onclick = () => end(kind === 'rewarded' ? done : true);
      // 보상형을 일찍 닫으면 보상이 없어요 (진짜 광고와 같아요). 전면은 3초가 지나야 닫혀요
      x.onclick = () => { if (kind === 'rewarded' || done) end(kind === 'rewarded' ? done : true); };
    });
  }

  // ---------- 앱: AdMob 플러그인 ----------
  let nativeReady = false;
  const listen = (A, ev, fn) => { try { const h = A.addListener(ev, fn); return h; } catch (e) { return null; } };
  const drop = (hs) => hs.forEach((h) => { try { if (h && h.remove) h.remove(); else if (h && h.then) h.then((x) => x && x.remove && x.remove()); } catch (e) { /* 무시 */ } });
  async function nativeRewarded(A) {
    let got = false;
    return new Promise((resolve) => {
      const hs = [];
      const fin = (v) => { drop(hs); resolve(v); };
      hs.push(listen(A, 'onRewardedVideoAdReward', () => { got = true; }));
      hs.push(listen(A, 'onRewardedVideoAdDismissed', () => fin(got)));
      hs.push(listen(A, 'onRewardedVideoAdFailedToLoad', () => fin(false)));
      hs.push(listen(A, 'onRewardedVideoAdFailedToShow', () => fin(false)));
      (async () => {
        try {
          await A.prepareRewardVideoAd({ adId: idOf('rewarded'), isTesting: !!CFG.TEST });
          const r = await A.showRewardVideoAd();
          if (r && (r.amount !== undefined || r.type)) got = true;
        } catch (e) { fin(false); }
      })();
      setTimeout(() => fin(got), 120000); // 혹시 닫힘 소식이 안 오면
    });
  }
  // showInterstitial() 은 광고가 '뜰 때' 끝나요. 닫힐 때까지 기다려야 새 판이 광고 뒤에서 시작되지 않아요.
  async function nativeInterstitial(A) {
    try { await A.prepareInterstitial({ adId: idOf('interstitial'), isTesting: !!CFG.TEST }); } catch (e) { return false; }
    return new Promise((resolve) => {
      const hs = [];
      let shown = false, over = false;
      const fin = () => { if (over) return; over = true; drop(hs); resolve(shown); };
      hs.push(listen(A, 'interstitialAdDismissed', fin));
      hs.push(listen(A, 'interstitialAdFailedToShow', fin));
      setTimeout(fin, 600000); // 닫힘 소식이 끝내 안 오면
      A.showInterstitial().then(() => { shown = true; }, fin);
    });
  }
  // 녹음 효과음(kk-sfx)도 광고 동안 멈춰요
  const sfxPause = (on) => { try { if (window.kkSfxPause) window.kkSfxPause(on); } catch (e) { /* 무시 */ } };

  const Ads = {
    PLACES,
    sdk: false, // 광고를 띄울 수 있으면 true
    mode: '', // 'native' | 'web' | ''
    get busy() { return st.busy; },
    privacyRequired: false,
    // 유럽 등: 설정의 '개인정보 옵션'에서 광고 동의를 다시 골라요 (Google UMP 요구)
    async privacyOptions() {
      const A = plugin(); if (!A || st.busy || !A.showPrivacyOptionsForm) return;
      st.busy = true;
      try { await A.showPrivacyOptionsForm(); } catch (e) { /* 무시 */ }
      st.busy = false;
      if (!nativeReady) { try { const c = await A.requestConsentInfo(); if (c && c.canRequestAds) { await A.initialize({ initializeForTesting: !!CFG.TEST }); nativeReady = true; this.sdk = true; this.mode = 'native'; } } catch (e) { /* 무시 */ } }
    },

    async init() {
      const A = plugin();
      if (A) {
        try {
          // 순서: Google 동의(UMP, 필요한 지역만) → 아이폰 추적 허용(ATT) → 초기화
          let c = null;
          if (A.requestConsentInfo) { c = await A.requestConsentInfo(); if (c && c.isConsentFormAvailable && c.status === 'REQUIRED' && A.showConsentForm) c = (await A.showConsentForm()) || (await A.requestConsentInfo()); }
          this.privacyRequired = !!(c && c.privacyOptionsRequirementStatus === 'REQUIRED');
          if (platform() === 'ios' && A.trackingAuthorizationStatus) { const t = await A.trackingAuthorizationStatus(); if (t && t.status === 'notDetermined' && A.requestTrackingAuthorization) await A.requestTrackingAuthorization(); }
          if (c && c.canRequestAds === false) return; // 동의 전에는 광고를 부르지 않아요
          await A.initialize({ initializeForTesting: !!CFG.TEST });
          nativeReady = true; this.sdk = true; this.mode = 'native';
        } catch (e) { this.sdk = false; }
        return;
      }
      if (CFG.WEB_PREVIEW !== false && realDom()) { this.sdk = true; this.mode = 'web'; }
    },

    // 광고 제거를 샀으면 전면·배너는 안 나와요
    get noAds() { return !!meta().noAds; },

    // 이 자리에서 지금 광고를 띄울 수 있나요?
    can(place, o) {
      const p = PLACES[place];
      if (!p || st.busy) return false;
      if (p.type !== 'rewarded' && this.noAds) return false;
      if (p.type === 'banner' && !CFG.BANNER) return false;
      if (p.perDay) { if (st.day !== today()) { st.day = today(); st.used = {}; } if ((st.used[place] | 0) >= p.perDay) return false; }
      if (p.perMatch && o && o.used) return false;
      return this.sdk;
    },
    rewardedAvailable(place) { return this.can(place || 'rw_free'); },
    leftToday(place) { const p = PLACES[place]; if (!p || !p.perDay) return 0; if (st.day !== today()) return p.perDay; return Math.max(0, p.perDay - (st.used[place] | 0)); },

    // 보상형: 끝까지 보면 true
    async show(place) {
      if (!this.can(place)) return false;
      st.busy = true;
      const snd = window.Sound && window.Sound.ac;
      try { if (snd) snd.suspend(); } catch (e) { /* 무시 */ }
      sfxPause(true);
      let got = false;
      try {
        const A = nativeReady && plugin();
        got = A ? await nativeRewarded(A) : this.mode === 'web' ? await webAd('rewarded') : false;
      } finally {
        st.busy = false;
        try { if (snd) snd.resume(); } catch (e) { /* 무시 */ }
        sfxPause(false);
      }
      st.lastIt = Date.now(); // 보상형 뒤에도 90초는 전면 광고 쉬어요
      if (got) { if (st.day !== today()) { st.day = today(); st.used = {}; } st.used[place] = (st.used[place] | 0) + 1; keepUsed(); }
      return got;
    },
    async showRewarded() { return this.show('rw_free'); },

    // 경기가 끝날 때마다 불려요. 이제 여기서는 광고를 띄우지 않고 판 수만 세요.
    async onGameOver(o) {
      o = o || {};
      st.games++;
      if (IT_KINDS.includes(o.kind) && (o.size | 0) <= 1 && !o.online) st.botGames++;
      return false;
    },

    // 결과 화면 '다시 하기'를 눌렀을 때 불려요. 봇전만, 규칙에 맞으면 전면 광고를 보여 주고 끝나면 돌아와요.
    async onAgain(o) {
      o = o || {};
      if (!IT_KINDS.includes(o.kind) || (o.size | 0) > 1 || o.online) return false;
      const p = PLACES.it_bot, now = Date.now();
      if (now - st.startedAt < p.firstSec * 1000 || now - st.lastIt < p.gapSec * 1000) return false;
      if (!this.can('it_bot')) return false;
      st.busy = true;
      const snd = window.Sound && window.Sound.ac;
      try { if (snd) snd.suspend(); } catch (e) { /* 무시 */ }
      sfxPause(true);
      let shown = false;
      try {
        const A = nativeReady && plugin();
        shown = A ? await nativeInterstitial(A) : this.mode === 'web' ? await webAd('interstitial') : false;
      } finally {
        st.busy = false;
        try { if (snd) snd.resume(); } catch (e) { /* 무시 */ }
        sfxPause(false);
      }
      if (shown) st.lastIt = Date.now();
      return shown;
    },

    // 배너: 홈·로비 화면에서만. 다른 화면이면 숨겨요 (ADS.BANNER 가 true 일 때만)
    banner(place) {
      const want = place && PLACES[place] && PLACES[place].type === 'banner' && this.can(place) && this.mode === 'native' ? place : '';
      if (want === st.banner) return;
      st.banner = want;
      const A = plugin();
      if (!A) return;
      try {
        if (want) A.showBanner({ adId: idOf('banner'), adSize: 'ADAPTIVE_BANNER', position: 'BOTTOM_CENTER', margin: 76, isTesting: !!CFG.TEST });
        else A.hideBanner();
      } catch (e) { /* 무시 */ }
    },
  };

  window.Ads = Ads;
})();

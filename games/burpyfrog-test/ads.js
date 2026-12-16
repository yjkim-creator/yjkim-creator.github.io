/*
 * 광고 (AdMob, @capacitor-community/admob 플러그인 8.5.1)
 * ------------------------------------------------------------
 * 지금은 Google 공식 테스트 광고 ID 만 들어 있어요. 실제 ID 는 AdMob 에서 앱·광고 단위를 만든 뒤
 * 아래 IDS 와 AndroidManifest.xml(APPLICATION_ID)·Info.plist(GADApplicationIdentifier) 에 넣고 TESTING 을 false 로.
 *
 * 쿵쿵랩 전면 광고 규칙(다른 앱 AdsBridge 와 같음):
 *  - '다시 하기'를 누를 때만 (게임 오버 순간에는 안 띄움)
 *  - 앱을 켜고 60초가 지난 뒤부터
 *  - 마지막 광고(전면·보상형)가 닫히고 90초가 지나야 다음 전면
 * 보상형: 게임 오버 화면의 '광고 보고 부활'(한 판에 한 번).
 * 플러그인의 show 호출은 광고가 '뜰 때'(보상형은 보상 받을 때) 끝나므로, 닫힘 이벤트까지 기다려요.
 * 광고가 떠 있는 동안 Ads.busy 가 true 라서 게임 시간이 멈춰요.
 * 웹 미리보기(브라우저)에서는 플러그인이 없으니 아무것도 안 하고 게임은 그대로 돌아가요.
 */
(function () {
  'use strict';

  const TESTING = false; // 출시: 실제 광고 ID
  const IDS = {
    android: {
      interstitial: 'ca-app-pub-8019830922029104/9339484026', // burpyfrog_interstitial
      rewarded: 'ca-app-pub-8019830922029104/6713320686', // burpyfrog_rewarded
    },
    ios: {
      interstitial: 'ca-app-pub-8019830922029104/1385485735', // burpyfrog_ios_interstitial
      rewarded: 'ca-app-pub-8019830922029104/2642727083', // burpyfrog_ios_rewarded
    },
  };
  const FIRST_MS = 60 * 1000;
  const GAP_MS = 90 * 1000;
  const RETRY_MS = 30 * 1000; // 불러오기 실패(광고 없음) 뒤 다시 시도까지
  const MAX_AD_MS = 10 * 60 * 1000; // 닫힘 소식이 끝내 안 오면 이만큼 뒤 풀어요

  const startedAt = Date.now();
  let lastAdAt = 0;
  let ready = false;
  let privacyRequired = false;
  const slot = {
    inter: { ready: false, loading: false, failedAt: 0 },
    reward: { ready: false, loading: false, failedAt: 0 },
  };
  let busy = false;

  function plugin() {
    const cap = window.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
    return (cap.Plugins && cap.Plugins.AdMob) || null;
  }
  function ids() {
    const p = window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : 'android';
    return IDS[p === 'ios' ? 'ios' : 'android'];
  }
  const quiet = (pr) => (pr && pr.catch ? pr.catch(() => null) : pr);

  async function load(kind) {
    const A = plugin(); const s = slot[kind];
    if (!A || !ready || s.ready || s.loading || Date.now() - s.failedAt < RETRY_MS) return;
    s.loading = true;
    try {
      if (kind === 'inter') await A.prepareInterstitial({ adId: ids().interstitial, isTesting: TESTING });
      else await A.prepareRewardVideoAd({ adId: ids().rewarded, isTesting: TESTING });
      s.ready = true;
    } catch (e) { s.ready = false; s.failedAt = Date.now(); }
    s.loading = false;
  }

  // 광고를 띄우고, 닫히거나(또는 못 띄우거나) 할 때까지 기다려요. 결과: { shown, rewarded }
  function present(A, kind) {
    return new Promise((resolve) => {
      const ev = kind === 'inter'
        ? { done: ['interstitialAdDismissed', 'interstitialAdFailedToShow'], reward: null }
        : { done: ['onRewardedVideoAdDismissed', 'onRewardedVideoAdFailedToShow'], reward: 'onRewardedVideoAdReward' };
      const hs = [];
      let rewarded = false, shown = false, over = false;
      const fin = () => {
        if (over) return; over = true;
        hs.forEach((h) => { try { if (h && h.then) h.then((x) => x && x.remove && x.remove()).catch(() => {}); else if (h && h.remove) h.remove(); } catch (e) { /* 무시 */ } });
        resolve({ shown, rewarded });
      };
      const on = (name, fn) => { try { hs.push(A.addListener(name, fn)); } catch (e) { /* 무시 */ } };
      ev.done.forEach((n) => on(n, fin));
      if (ev.reward) on(ev.reward, () => { rewarded = true; });
      setTimeout(fin, MAX_AD_MS);
      (async () => {
        try {
          if (kind === 'inter') await A.showInterstitial();
          else { const r = await A.showRewardVideoAd(); if (r && (r.amount > 0 || r.type)) rewarded = true; }
          shown = true;
        } catch (e) { fin(); } // 끝까지 안 보고 닫음(REWARDED_AD_CANCELLED)·못 띄움
      })();
    });
  }

  async function startAds(A) {
    await A.initialize({ initializeForTesting: TESTING });
    ready = true;
    load('inter');
    load('reward');
  }

  const Ads = {
    get busy() { return busy; },

    async init() {
      const A = plugin(); if (!A) return;
      try {
        // iOS: 앱이 화면에 올라온 뒤 추적 허용 창(ATT)을 물어야 무시되지 않아요
        if (document.visibilityState !== 'visible') await new Promise((r) => document.addEventListener('visibilitychange', r, { once: true }));
        await new Promise((r) => setTimeout(r, 600));
        await quiet(A.trackingAuthorizationStatus && A.trackingAuthorizationStatus().then((s) => {
          if (s && s.status === 'notDetermined') return A.requestTrackingAuthorization();
          return null;
        }));
        // Google 동의(UMP): 필요한 지역(유럽 등)에서만 창이 떠요
        let info = await quiet(A.requestConsentInfo && A.requestConsentInfo());
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') {
          info = (await quiet(A.showConsentForm())) || (await quiet(A.requestConsentInfo()));
        }
        privacyRequired = !!(info && info.privacyOptionsRequirementStatus === 'REQUIRED');
        if (info && info.canRequestAds === false) return; // 동의 전에는 광고를 부르지 않아요
        await startAds(A);
      } catch (e) { ready = false; }
    },

    // 유럽 등에서 동의를 다시 고를 수 있게 하는 '개인정보 선택' 버튼을 보여야 하나요?
    privacyOptionsRequired() { return privacyRequired && !!plugin(); },
    async showPrivacyOptions() {
      const A = plugin(); if (!A || busy) return;
      busy = true;
      try { await A.showPrivacyOptionsForm(); } catch (e) { /* 무시 */ }
      busy = false;
      // 동의를 새로 했으면 이제 광고를 시작해요
      if (!ready) { const info = await quiet(A.requestConsentInfo()); if (info && info.canRequestAds) { try { await startAds(A); } catch (e) { /* 무시 */ } } }
    },

    // 게임 오버 순간에는 광고를 띄우지 않아요(규칙). 남겨 둔 연결 지점.
    onGameOver() {},

    // '다시 하기'를 누를 때 불려요. 조건이 맞으면 전면 광고를 보여 주고, 닫히면 돌아와요.
    async onRetry() {
      const A = plugin(); if (!A || !ready || busy) return;
      const now = Date.now();
      if (now - startedAt < FIRST_MS || now - lastAdAt < GAP_MS) return;
      if (!slot.inter.ready) { load('inter'); return; }
      busy = true;
      slot.inter.ready = false;
      try { const r = await present(A, 'inter'); if (r.shown) lastAdAt = Date.now(); } finally { busy = false; }
      load('inter');
    },

    // true 면 게임 오버 화면에 '광고 보고 부활' 버튼이 생겨요. (매 프레임 불려도 불러오기는 한 번만)
    rewardedAvailable() {
      if (!plugin() || !ready) return false;
      if (!slot.reward.ready) load('reward');
      return slot.reward.ready;
    },

    // 보상형 광고를 보고 보상을 받았으면 true (광고가 닫힌 뒤에 돌아와요).
    async showRewarded() {
      const A = plugin(); if (!A || !slot.reward.ready || busy) return false;
      busy = true;
      slot.reward.ready = false;
      let ok = false;
      try { const r = await present(A, 'reward'); ok = r.rewarded; lastAdAt = Date.now(); } finally { busy = false; }
      load('reward');
      return ok;
    },
  };

  window.Ads = Ads;
})();

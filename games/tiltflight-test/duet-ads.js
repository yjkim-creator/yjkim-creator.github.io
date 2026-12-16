/* 원스토어 웹판: AdMob 대신 원스토어 쉼 구간 전면 광고. 보상형 광고는 없다(버튼이 안 보이거나 '준비 중'). */
(function () {
  'use strict';
  function brk() { try { if (window.onestoreAd) window.onestoreAd.atBreak(); } catch (e) { /* 무시 */ } }
  const Ads = {
    busy: false,
    init() {},
    privacyOptionsRequired() { return false; },
    showPrivacyOptions() {},
    onGameOver() {},
    async onRetry() { brk(); },
    rewardedAvailable() { return false; },
    async showRewarded() { return false; },
  };
  window.DuetAds = Ads;
  if (!window.Ads) window.Ads = Ads;
})();

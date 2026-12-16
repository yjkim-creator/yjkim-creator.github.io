/* 쿵쿵랩 듀엣 앱 공용: 안드로이드 뒤로 가기·앱 멈춤.
 * 예전 WebView 앱이 쓰던 window.onAndroidBack()(true 면 게임이 처리함)·window.onAndroidPause() 를 그대로 불러요.
 * 게임이 처리하지 않으면 앱을 끄지 않고 홈으로 내려요. */
(function () {
  const A = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) || null;
  const app = A(); if (!app) return;
  app.addListener('backButton', () => {
    let handled = false;
    try {
      if (typeof window.onAndroidBack === 'function') handled = !!window.onAndroidBack();
      else if (typeof window.appBack === 'function') handled = !!window.appBack();
    } catch (e) { /* 무시 */ }
    if (!handled) app.minimizeApp().catch(() => {});
  });
  app.addListener('pause', () => { try { const f = window.onAndroidPause || window.appPause; if (typeof f === 'function') f(); } catch (e) { /* 무시 */ } });
})();

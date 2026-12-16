/* 쿵쿵랩 듀엣 앱용 읽어 주기 연결층.
 * 안드로이드 WebView 에는 speechSynthesis 가 없어서, 예전 WebView 앱이 쓰던 window.AndroidTTS 를
 * Capacitor 읽어 주기 플러그인(@capacitor-community/text-to-speech, 기기 안 TTS, 인터넷 안 씀)으로 이어 줘요.
 * iOS 도 같은 플러그인을 써서 목소리가 한국어로 고정돼요. */
(function () {
  const P = () => (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech) || null;
  if (!P() || window.AndroidTTS) return;
  let rate = 1, pitch = 1.2;
  // 한국어 목소리가 없는 기기면 ready=false: 게임이 자막 등 다른 방법을 쓰게 해요
  let ready = true;
  try { P().isLanguageSupported({ lang: 'ko-KR' }).then((r) => { ready = !!(r && r.supported); }).catch(() => {}); } catch (e) { /* 무시 */ }
  window.AndroidTTS = {
    speak(t) { const p = P(); if (!p || !t || !ready) return; p.stop().catch(() => {}).then(() => p.speak({ text: String(t), lang: 'ko-KR', rate, pitch, volume: 1, category: 'playback' }).catch(() => {})); },
    stop() { const p = P(); if (p) p.stop().catch(() => {}); },
    setRate(r) { rate = +r || 1; },
    setPitch(v) { pitch = +v || 1; },
    isReady() { return ready; },
  };
  // 말랑한글처럼 window.HangulNative.speak(text, rate) 를 쓰는 게임용
  if (!window.HangulNative) window.HangulNative = {
    speak(t, r) { rate = Math.max(0.5, Math.min(1.5, +r || 1)); pitch = 1.1; window.AndroidTTS.speak(String(t || '').slice(0, 200)); },
    stop() { window.AndroidTTS.stop(); },
    isReady() { return ready; },
    packStatus() { return '{}'; }, // 스토어 앱에는 큰 콘텐츠 팩이 아직 없어요
    fetchPack() {},
  };
  // 앱이 뒤로 가면 읽기를 멈춰요
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.AndroidTTS.stop(); });
})();

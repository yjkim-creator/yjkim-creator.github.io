// ElevenLabs 녹음 효과음 재생 층(자체 소리 코드를 쓰는 게임용). Sfx 라이브러리 게임은 sfx-samples.js 를 쓴다.
// 앞에 sounds.js 가 window.SFX_SAMPLES = { 이름: 'data:audio/mpeg;base64,...' } 와 (선택) window.SFX_GAIN 을 정한다.
// 게임 코드는 소리를 낼 때 window.kkSample(이름, { pitch, vol, delay }) 를 먼저 부른다.
// true 면 녹음 소리를 틀었으니 합성 소리를 건너뛰고, false 면(소리 없음·아직 안 풀림) 예전 합성 소리를 낸다.
// 소리 끄기 검사는 게임 쪽에서 한다. file:// 웹뷰에서도 되도록 fetch 대신 base64 를 직접 푼다.
(function () {
  window.kkSample = () => false;
  const src = window.SFX_SAMPLES || {};
  const gains = window.SFX_GAIN || {};
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !Object.keys(src).length) return;
  let ctx = null, out = null;
  const buffers = {};
  const toBytes = (uri) => {
    const bin = atob(uri.slice(uri.indexOf(',') + 1));
    const a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) a[i] = bin.charCodeAt(i);
    return a.buffer;
  };
  const quiet = (p) => { if (p && p.catch) p.catch(() => {}); };
  function ensure() {
    if (!ctx) {
      ctx = new AC();
      out = ctx.createGain();
      out.gain.value = 0.9;
      out.connect(ctx.destination);
      for (const name of Object.keys(src)) {
        try { quiet(ctx.decodeAudioData(toBytes(src[name]), (b) => { buffers[name] = b; }, () => {})); } catch { /* 한 소리가 망가져도 나머지는 푼다. */ }
      }
    }
    // iOS 는 전화·잠금 뒤 'interrupted' 가 된다. running 이 아니면 깨운다.
    if (ctx.state !== 'running' && !document.hidden) quiet(ctx.resume());
    return ctx;
  }
  const safeEnsure = () => { try { ensure(); } catch { /* 소리 장치가 없어도 게임은 계속 */ } };
  for (const type of ['pointerdown', 'touchstart', 'keydown']) addEventListener(type, safeEnsure, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    try { quiet(document.hidden ? ctx.suspend() : ctx.resume()); } catch { /* 무시 */ }
  });
  // 광고 동안 멈추기(뽀짝 대작전 ads.js 가 불러요)
  let held = false;
  window.kkSfxPause = function (on) {
    held = !!on;
    if (!ctx) return;
    try { quiet(on ? ctx.suspend() : ctx.resume()); } catch { /* 무시 */ }
  };
  window.kkSample = function (name, o) {
    o = o || {};
    const b = buffers[name];
    if (!b || held) return held;
    try {
      const c = ensure();
      if (!c || c.state !== 'running') return false;
      const node = c.createBufferSource();
      node.buffer = b;
      node.playbackRate.value = Math.max(0.5, Math.min(2, o.pitch || 1));
      const g = c.createGain();
      g.gain.value = Math.max(0, Math.min(1.5, (o.vol == null ? 1 : o.vol) * (gains[name] == null ? 0.6 : gains[name])));
      node.connect(g); g.connect(out);
      node.onended = () => g.disconnect();
      node.start(c.currentTime + Math.max(0, o.delay || 0));
      return true;
    } catch { return false; }
  };
})();

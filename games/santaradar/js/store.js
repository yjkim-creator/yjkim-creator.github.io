/* 저장소: 저장이 막혔거나 꽉 차도 앱이 멈추지 않게 감싸요. 못 저장하면 앱을 끌 때까지만 기억해요. */
(function () {
  'use strict';
  const mem = {};
  window.Store = {
    get(k) {
      if (k in mem) return mem[k];
      try { return localStorage.getItem(k); } catch (e) { return null; }
    },
    set(k, v) {
      mem[k] = v;
      try { localStorage.setItem(k, v); return true; } catch (e) { return false; }
    },
  };
  // 시험용 기능(?now=, 게임 시험 함수)은 개발할 때 여는 주소에서만 켜요. 앱은 localhost 라서 꺼져 있어요.
  window.DEV = location.hostname === '127.0.0.1';
})();

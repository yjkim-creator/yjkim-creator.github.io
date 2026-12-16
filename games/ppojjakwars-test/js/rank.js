/*
 * 뽀짝 대작전 랭크 규칙 (서버와 앱이 같은 파일을 써요)
 * server/rank.js 와 www/js/rank.js 는 똑같아야 해요. (server/test.js 가 확인해요)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rank = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const START = 1000;

  // 등급: 점수가 오를수록 한 칸씩 올라가요
  const TIERS = [
    { id: 'bean', min: 0, ko: '콩알', en: 'Bean', col: '#c9a97c', deep: '#8a6a44' },
    { id: 'sprout', min: 1000, ko: '새싹', en: 'Sprout', col: '#86d46b', deep: '#3f8a3a' },
    { id: 'petal', min: 1150, ko: '꽃잎', en: 'Petal', col: '#ff9cc6', deep: '#c24f86' },
    { id: 'berry', min: 1300, ko: '열매', en: 'Berry', col: '#ff7a7a', deep: '#b8323c' },
    { id: 'starlight', min: 1450, ko: '별빛', en: 'Starlight', col: '#ffd45c', deep: '#b9822a' },
    { id: 'rainbow', min: 1600, ko: '무지개', en: 'Rainbow', col: '#a99bff', deep: '#5a48c8' },
    { id: 'crown', min: 1800, ko: '왕관', en: 'Crown', col: '#ffe08a', deep: '#a8740e' },
  ];

  function tierIndex(score) {
    let i = 0;
    for (let k = 0; k < TIERS.length; k++) if (score >= TIERS[k].min) i = k;
    return i;
  }
  function tierOf(score) { return TIERS[tierIndex(score)]; }
  // 다음 등급까지 얼마나 왔는지 (0~1)
  function tierProgress(score) {
    const i = tierIndex(score);
    if (i >= TIERS.length - 1) return 1;
    const a = TIERS[i].min, b = TIERS[i + 1].min;
    return Math.max(0, Math.min(1, (score - a) / (b - a)));
  }

  // 엘로 점수: 강한 상대를 이기면 많이, 약한 상대를 이기면 조금 올라요
  function delta(my, opp, won, games) {
    const K = games < 10 ? 40 : 24; // 처음 10판은 빨리 제자리를 찾아요
    const expect = 1 / (1 + Math.pow(10, (opp - my) / 400));
    let d = Math.round(K * ((won ? 1 : 0) - expect));
    if (won && d < 1) d = 1;
    if (!won && d > -1) d = -1;
    if (!won && my + d < 0) d = -my;
    return d;
  }

  // 시즌: 한국 시간 기준 매달 1일에 바뀌어요
  function seasonOf(now) {
    const k = new Date((now || Date.now()) + 9 * 3600 * 1000);
    const y = k.getUTCFullYear(), m = k.getUTCMonth();
    const end = Date.UTC(y, m + 1, 1) - 9 * 3600 * 1000;
    return { id: `${y}-${String(m + 1).padStart(2, '0')}`, y, m: m + 1, endsAt: end };
  }
  // 새 시즌이 되면 점수를 시작 점수 쪽으로 절반 당겨요
  function seasonReset(score) { return Math.round(START + (score - START) / 2); }

  // 닉네임: 2~10글자, 보이지 않는 문자와 꺾쇠 등은 빼요
  function cleanName(s) {
    s = String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, 10).join('');
  }
  function validName(s) { const c = cleanName(s); return Array.from(c).length >= 2 ? c : ''; }

  const AVATARS = 18;
  return { START, TIERS, tierIndex, tierOf, tierProgress, delta, seasonOf, seasonReset, cleanName, validName, AVATARS };
});

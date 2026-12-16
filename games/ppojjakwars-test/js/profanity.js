/*
 * 뽀짝 대작전 — 욕설 막기 (앱과 서버가 같은 파일을 써요)
 * ------------------------------------------------------------
 * 가리지 않고 아예 막아요. check(글) 이 { ok:false } 를 돌려주면 보내지 않아요.
 * 잡는 것
 *   - 한국어 욕과 비하 말 (시발·씨발·병신·새끼·좆·존나·지랄·느금마 등과 그 변형)
 *   - 초성만 쓴 욕 (ㅅㅂ, ㅂㅅ, ㅅㄲ, ㅈㄴ …) 과 초성·글자를 섞은 욕 (시ㅂ, ㅅ발)
 *   - 띄어쓰기·점·숫자·특수문자를 끼운 욕 (시 발, 시.발, 시1발, 병!신)
 *   - 자모를 풀어 쓴 욕 (ㅅㅣㅂㅏㄹ), 늘여 쓴 욕 (시이이발, fuuuck)
 *   - 영어 자판으로 친 한글 욕 (tlqkf, qudtls), 숫자 은어 (c8, 18놈)
 *   - 영어 욕 (fuck, shit, bitch …)
 * 서버는 이 파일의 복사본(server/profanity.js)으로 한 번 더 걸러요. 두 파일은 같아야 해요.
 */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Profanity = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const isSyl = (c) => c >= '가' && c <= '힣';
  const isJamo = (c) => c >= 'ㄱ' && c <= 'ㅣ';
  const isCons = (c) => c >= 'ㄱ' && c <= 'ㅎ';
  const isVowel = (c) => c >= 'ㅏ' && c <= 'ㅣ';

  // 풀어 쓴 자모(ㅅㅣㅂㅏㄹ)를 글자(시발)로 다시 모아요
  function compose(s) {
    const a = Array.from(s);
    let out = '';
    for (let i = 0; i < a.length; i++) {
      const c = a[i], ci = CHO.indexOf(c), vi = i + 1 < a.length ? JUNG.indexOf(a[i + 1]) : -1;
      if (ci >= 0 && vi >= 0) {
        let ji = 0, used = 2;
        const n2 = a[i + 2], n3 = a[i + 3];
        if (n2 && JONG.indexOf(n2) > 0 && !(n3 && JUNG.indexOf(n3) >= 0)) { ji = JONG.indexOf(n2); used = 3; }
        out += String.fromCharCode(0xac00 + (ci * 21 + vi) * 28 + ji);
        i += used - 1;
      } else out += c;
    }
    return out;
  }
  const choOf = (c) => (isSyl(c) ? CHO[Math.floor((c.charCodeAt(0) - 0xac00) / 588)] : c);

  // 숫자·기호를 비슷한 영어 글자로 (f4ck, sh!t, b1tch)
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'l', '+': 't' };

  // 괜찮은 낱말 (욕처럼 보이지만 아니에요). 검사 전에 지워요
  const SAFE_KO = ['시발점', '시발역', '시바견', '시바이누', '시바 견', '새끼손가락', '새끼발가락', '새끼줄', '고양이새끼', '강아지새끼', '병신년', '십팔번', '발레'];

  const F = '[이으]*'; // 늘여 쓰기 (시이이발)
  const KO = [
    // 시발 계열
    `[시씨씌쒸쉬싀쓰씹]${F}[발빨벌뻘팔펄빠바봘밸벨뱔]`, '씨[부뷰]랄', '[시씨]부[럴랄]', '[싯씻]팔', '쓉', '십[새쌔할알]', '씹', '쌍[욕놈년]', '썅', '쌰앙?[년놈]',
    // 병신 계열
    `[병븅빙븽뷩뵹벙]${F}[신싄쉰씬딱]`, '등신', 'ㅄ',
    // 새끼 계열
    '개[새쌔섀쉐]', '[새쌔쎄섀][끼키퀴]', '[색섹쌕]끼', '개[색섹]', '쉐[끼키]', '씹새', '개[같갓]', '개소리', '개지랄', '개[년놈]', '개쓰레기',
    // 좆·존나 계열
    '[좆좃줫]', '좇같', '존[나니내네]', '졸[라나]', '조까',
    // 지랄·닥쳐·꺼져
    '지[랄럴]', '찌랄', '닥[쳐치처]', '꺼[져저]', '뒈[져졌질지]', '뒤[져질]래', '뒤져라', '염병', '옘병', '엿[먹머]',
    // 부모 욕과 비하
    '느[금검]', '느[개그]비', '니[애에]미', '니[애에]비', '니미', '[애에]미[뒤없]', '[애에]비[뒤없]', '[엠앰]창', '호로[새자놈]', '후레[자새]',
    '걸레[년같]', '창[녀년]', '화냥', '미친[놈년넘새것]', '또라이', '찐따', '애자[새같]', '틀딱', '한남충', '김치녀', '[썅씹]년', '[쌍잡]놈',
  ].map((p) => new RegExp(p));
  // 초성 욕 (글자와 섞어 쓴 것 포함: 시ㅂ, ㅅ발)
  const CHO_BAD = ['ㅅㅂ', 'ㅆㅂ', 'ㅅㅃ', 'ㅂㅅ', 'ㅄ', 'ㅅㄲ', 'ㄱㅅㄲ', 'ㅈㄴ', 'ㅈㄹ', 'ㅁㅊ', 'ㅆㄹㄱ', 'ㄴㄱㅁ', 'ㄲㅈ', 'ㄷㅊ', 'ㅈㄲ', 'ㅆㄴ'];
  // 영어 욕 (같은 글자 반복을 하나로 줄인 뒤 봐요)
  const EN = ['fuck', 'fuk', 'fck', 'fack', 'fuq', 'phuck', 'shit', 'shyt', 'bitch', 'biatch', 'ashole', 'cunt', 'dick', 'pusy', 'niga', 'niger', 'nigr', 'retard', 'whore', 'slut', 'bastard', 'wtf', 'stfu', 'gtfo', 'motherfu', 'kys',
    // 영어 자판으로 친 한글 욕 (시발 = tlqkf, 병신 = qudtls …) 과 소리 나는 대로 쓴 것
    'tlqkf', 'tlqk', 'qudtls', 'qudtl', 'rotorl', 'wlfkf', 'whssk', 'whfk', 'ekrcu', 'rjwu', 'tlvkf', 'ssibal', 'sibal', 'shibal', 'sibbal', 'ssival', 'ssibar', 'byungsin', 'byungshin', 'gaesaeki', 'gaesaekki', 'jonna', 'jotna', 'jiral', 'seki', 'saeki'];
  const EN_RAW = ['nigg', 'fagot', 'faggot'];
  // 숫자 은어 (c8, 시8, 18놈)
  const MIX = [/(c|씨|시|ㅆ|ㅅ|씹)8/, /18(놈|새|련)/, /(시|씨|ㅅ|ㅆ)(bal|val|bar|팔)/, /(병|븅)(sin|shin)/, /(개|gae)(sae|새)(ki|끼)/];

  // 글 정리: 전각·호환 문자 풀기, 보이지 않는 글자 지우기, 소문자
  function base(text) {
    let s = String(text || '');
    // 낱자(ㅅ ㅂ ㅄ)는 그대로 두고 나머지만 NFKC 로 풀어요 (전각 글자, 조합용 자모 → 글자)
    try { s = s.replace(/[^\u3131-\u318e]+/g, (seg) => seg.normalize('NFKC')); } catch (e) { /* 오래된 기기 */ }
    s = s.replace(/[\u200b-\u200f\u2060-\u206f\ufeff\u00ad\u034f\u115f\u1160\u3164\uffa0]/g, '');
    s = s.replace(/[\u0300-\u036f]/g, '');
    // NFKC 는 ㅅ·ㅂ 같은 낱자를 다른 부호(조합용 자모)로 바꿔요. 다시 보통 낱자로 돌려요
    s = s.replace(/[\u1100-\u1112]/g, (c) => CHO[c.charCodeAt(0) - 0x1100])
      .replace(/[\u1161-\u1175]/g, (c) => JUNG[c.charCodeAt(0) - 0x1161])
      .replace(/[\u11a8-\u11c2]/g, (c) => JONG[c.charCodeAt(0) - 0x11a7] || '');
    return s.toLowerCase();
  }
  // 띄어 쓴 낱말을 묶어요: 한두 글자짜리 조각(시 발, f u c k)은 옆 조각과 붙여 봐요.
  // "다시 바꿔"처럼 긴 낱말끼리는 붙이지 않아서 엉뚱하게 걸리지 않아요.
  function groups(tokens, short) {
    const out = [];
    let cur = null, prevShort = false;
    for (const t of tokens) {
      if (!t) continue;
      const sh = Array.from(t).length <= short;
      if (cur !== null && (sh || prevShort)) cur += t;
      else { if (cur !== null) out.push(cur); cur = t; }
      prevShort = sh;
    }
    if (cur !== null) out.push(cur);
    return out;
  }

  function check(text) {
    const s0 = base(text);
    if (!s0.trim()) return { ok: true };
    const words = s0.split(/\s+/);
    // 1) 한글: 낱말마다 한글만 남기고(숫자·기호·영어를 끼운 욕) 자모는 모아서 글자로
    const koWords = groups(words.map((w) => compose(Array.from(w).filter((c) => isSyl(c) || isJamo(c)).join(''))), 1);
    for (let k of koWords) {
      for (const w of SAFE_KO) k = k.split(w.replace(/\s/g, '')).join('');
      // 홀로 남은 모음(ㅡ ㅣ)은 사이에 끼운 것이니 빼고도 봐요
      const noV = Array.from(k).filter((c) => !isVowel(c)).join('');
      for (const re of KO) if (re.test(noV) || re.test(k)) return { ok: false, why: 'ko' };
      // 2) 초성: 자음만 이어진 덩어리, 또는 글자와 자음을 섞은 짧은 덩어리
      if (consRunBad(k) || mixedCho(k)) return { ok: false, why: 'cho' };
    }
    // ㅗ 만 쓴 낱말 (손가락 욕)
    for (const w of words) { const j = Array.from(w).filter((c) => isJamo(c)).join(''); if (j && /^ㅗ+$/.test(j) && !/[가-힣a-z0-9]/.test(w)) return { ok: false, why: 'cho' }; }
    // 3) 영어: 숫자·기호를 글자로 바꾸고, 글자 아닌 것은 지우고, 반복을 줄여요
    const enWords = groups(words.map((w) => Array.from(w).map((c) => (LEET[c] !== undefined ? LEET[c] : c)).join('').replace(/[^a-z]/g, '')), 2);
    for (const en of enWords) {
      const enC = en.replace(/(.)\1+/g, '$1');
      for (const w of EN) if (enC.includes(w.replace(/(.)\1+/g, '$1'))) return { ok: false, why: 'en' };
      for (const w of EN_RAW) if (en.includes(w)) return { ok: false, why: 'en' };
    }
    // 4) 숫자 은어 (기호만 지운 낱말에서)
    const mixWords = groups(words.map((w) => w.replace(/[.,~!?·\-_*+=/\\|'"`^:;()[\]{}<>@#$%&]/g, '')), 1);
    for (const m of mixWords) for (const re of MIX) if (re.test(m)) return { ok: false, why: 'mix' };
    return { ok: true };
  }
  // 자음만 이어진 덩어리 안에 초성 욕이 있는지
  function consRunBad(k) {
    let run = '';
    for (const c of Array.from(k).concat([''])) {
      if (isCons(c)) run += c;
      else { if (run && CHO_BAD.some((w) => run.includes(w))) return true; run = ''; }
    }
    return false;
  }
  // 글자+자음 섞어 쓰기 (시ㅂ, ㅅ발, 병ㅅ, ㅂ신): 2~3칸 창 안에 웃음이 아닌 자음과 글자가 함께 있을 때만 봐요
  function mixedCho(k) {
    const a = Array.from(k);
    const LAUGH = 'ㅋㅎㄷㅇ';
    for (let i = 0; i < a.length; i++) {
      for (const n of [2, 3]) {
        const win = a.slice(i, i + n);
        if (win.length < n) continue;
        if (!win.some((c) => isCons(c) && !LAUGH.includes(c))) continue;
        if (!win.some((c) => isSyl(c))) continue;
        if (CHO_BAD.includes(win.map(choOf).join(''))) return true;
      }
    }
    return false;
  }

  // 이름에도 같은 검사를 써요
  const okName = (name) => check(name).ok;
  return { check, okName, compose, _base: base };
});

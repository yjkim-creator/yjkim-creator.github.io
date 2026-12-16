/*
 * 뽀짝 대작전 — 결제 자리 (아직 실제 결제는 연결하지 않았어요)
 *
 * 출시할 때:
 *  1. Play Console 에서 아래 PRODUCTS 의 id 로 인앱 상품을 만들어요 (가격은 콘솔에서 정해요)
 *  2. 결제 플러그인 설치: 예) npm install @capgo/native-purchases  → npx cap sync
 *  3. 아래 buy() 안의 TODO 자리에서 플러그인으로 구매하고,
 *     **서버에서 영수증을 확인한 뒤에만** grant() 로 아이템을 줘요 (기기만 믿으면 쉽게 속아요)
 *  4. 화면에 보이는 가격은 스토어가 알려 주는 현지 가격(priceString)으로 바꿔요
 *
 * 지금은 buy() 가 언제나 { ok: false, reason: 'soon' } 을 돌려줘요. 아무것도 주지 않아요.
 */
(function () {
  'use strict';
  // kind: gems(보석 주기) | offer(묶음) | noads | pass
  const PRODUCTS = {
    gems_80: { kind: 'gems', gems: 80, ko: '₩1,200', en: '$0.99' },
    gems_500: { kind: 'gems', gems: 500, bonus: 50, ko: '₩5,900', en: '$4.99' },
    gems_1200: { kind: 'gems', gems: 1200, bonus: 200, ko: '₩12,000', en: '$9.99' },
    gems_2600: { kind: 'gems', gems: 2600, bonus: 600, ko: '₩25,000', en: '$19.99' },
    starter: { kind: 'offer', once: true, gems: 300, items: [['uskin', 'soldier:gold'], ['frame', 'crown']], ko: '₩1,200', en: '$0.99' },
    no_ads: { kind: 'noads', once: true, ko: '₩3,900', en: '$2.99' },
    pass_prem: { kind: 'pass', ko: '₩5,500', en: '$4.49' },
  };
  const lang = () => (window.I18N && window.I18N.lang === 'en' ? 'en' : 'ko');
  const Billing = {
    PRODUCTS,
    ready: false, // 결제 플러그인이 연결되면 true
    price(id) { const p = PRODUCTS[id]; return p ? p[lang()] : ''; },
    // 한 번만 살 수 있는 상품을 이미 샀나요?
    owned(id) { const M = window.Meta && window.Meta.M; return !!(M && M.iap && M.iap[id]); },
    async buy(id) {
      if (!PRODUCTS[id]) return { ok: false, reason: 'unknown' };
      // TODO(출시): 결제 플러그인 → 서버 영수증 확인 → grant(id)
      return { ok: false, reason: 'soon' };
    },
    // TODO(출시): 이전 구매 복원 (기기를 바꿨을 때)
    async restore() { return { ok: false, reason: 'soon' }; },
  };
  window.Billing = Billing;
})();

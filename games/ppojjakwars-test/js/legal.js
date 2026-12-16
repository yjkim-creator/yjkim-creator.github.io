/*
 * 뽀짝 대작전 — 개인정보처리방침·이용약관 초안 (게임 안 화면과 www/legal/*.html 이 같은 글을 써요)
 * [ ] 로 둘러싼 자리는 출시 전에 꼭 채워요. 법률 전문가 검토를 권해요.
 */
(function (root) {
  'use strict';
  const L = {
    ko: {
      privacy: { title: '개인정보처리방침', when: '시행일: 2026-12-14', body: [
        ['1. 누가 처리하나요', '「뽀짝 대작전」(이하 "게임")은 쿵쿵랩(KungKung Lab)(이하 "개발자")이 만들고 운영해요. 문의: 각 스토어의 개발자 연락처(이메일) 또는 https://yjkim-creator.github.io/'],
        ['2. 모으는 정보', '· 기기에서 만든 무작위 식별 번호(이름·전화번호가 아니에요)\n· 닉네임, 고른 아바타·진영\n· 랭크 점수, 대전 기록, 친구 코드와 친구 목록, 클랜 정보와 클랜 채팅(최근 일부)\n· 대전 중 채팅·이모티콘(상대에게 전달만 하고 서버에 남기지 않아요. 다만 누군가를 신고하면 검토를 위해 그 사람이 쓴 최근 채팅 몇 줄이 신고와 함께 저장돼요)\n· 광고를 위해 Google AdMob 이 모으는 정보: 광고 식별자, 기기·앱 정보, 대략적인 위치(IP 기준) 등'],
        ['3. 쓰는 곳', '· 온라인 대전 연결, 랭킹·친구·클랜 기능\n· 욕설 걸러 내기와 부정 행위 막기\n· 광고 보여 주기와 광고 횟수 조절\n· 오류를 고치고 게임을 낫게 만들기'],
        ['4. 기기에만 남는 정보', '코인·보석·꾸미기·설정·다시보기 같은 진행 기록은 이 기기에 저장돼요. 앱을 지우면 함께 지워져요.'],
        ['5. 다른 곳에 맡기거나 넘기는 정보', '· Google AdMob(광고): https://policies.google.com/privacy\n· Google Cloud(게임 서버 운영, 일본 도쿄 리전)\n· (판매를 시작하면) Google Play·App Store 결제: 결제 정보는 각 스토어가 처리하고, 개발자는 구매 내역만 받아요\n법에 따른 요청이 아니면 이 밖의 곳에 팔거나 넘기지 않아요.'],
        ['6. 맞춤 광고 선택', '처음 실행할 때 동의 창이 뜰 수 있어요. 휴대폰 설정에서 광고 ID 를 재설정하거나 맞춤 광고를 끌 수 있어요(안드로이드: 설정 > Google > 광고).'],
        ['7. 보관 기간과 지우기', '서버 기록(닉네임·랭크 점수·친구·클랜·내가 쓴 클랜 채팅)은 게임의 설정 > \'내 서버 기록 지우기\'를 누르면 바로 지워져요. 지우지 않으면 서비스를 운영하는 동안 보관하고, 서비스를 끝내면 모두 지워요. 신고 기록은 검토가 끝나면 지워요. 앱을 쓸 수 없다면 게임 안 친구 코드(친구 화면)와 함께 각 스토어의 개발자 연락처(이메일) 또는 https://yjkim-creator.github.io/로 알려 주세요. 7일 안에 지우고 알려 드려요.'],
        ['8. 아이들', '만 14세 미만 이용자는 보호자의 동의를 받고 이용해 주세요. 보호자가 요청하면 아이의 기록을 지워요.'],
        ['9. 안전하게 지키는 방법', '서버와 주고받는 내용은 암호화(TLS)해요. 서버 접근은 개발자만 할 수 있어요.'],
        ['10. 바뀌면', '이 방침이 바뀌면 게임 안 공지와 이 페이지로 알려 드려요.'],
      ] },
      terms: { title: '이용약관', when: '시행일: 2026-12-14', body: [
        ['1. 약관의 뜻', '이 약관은 「뽀짝 대작전」을 이용할 때 지켜야 할 약속이에요. 게임을 시작하면 이 약관에 동의한 것으로 봐요.'],
        ['2. 계정', '따로 가입하지 않고 기기에 저장된 기록으로 이용해요. 앱을 지우거나 기기를 바꾸면 기록이 사라질 수 있어요.'],
        ['3. 게임 안 재화와 아이템', '코인·보석·꾸미기 아이템은 게임 안에서만 쓰는 것이고 현금으로 바꿀 수 없어요. 상점 아이템은 모두 겉모습만 바꾸고 승패에 영향을 주지 않아요.'],
        ['4. 결제와 환불 (출시 후)', '유료 상품은 Google Play 또는 App Store 결제로 사요. 환불은 각 스토어 환불 정책과 관련 법(전자상거래법 등)을 따라요. 이미 쓴 보석이나 받은 아이템은 환불이 어려울 수 있어요. 지금은 유료 상품을 팔지 않아요. 판매를 시작하면 산 뒤 7일 안에 쓰지 않은 상품은 스토어 환불 절차로 청약철회할 수 있어요.'],
        ['5. 광고', '게임에는 광고가 있어요. 보상형 광고는 원할 때만 봐요. 랭크전에는 전면 광고가 나오지 않아요.'],
        ['6. 하면 안 되는 일', '· 욕설·괴롭힘·혐오 표현\n· 부정 프로그램, 버그 악용, 게임 변조\n· 다른 사람인 척하거나 남의 기록을 건드리는 일\n이런 일이 있으면 채팅 제한, 랭크 기록 삭제, 이용 제한을 할 수 있어요.'],
        ['7. 서비스 변경·중단', '점검이나 사정에 따라 온라인 기능이 잠시 멈추거나 바뀔 수 있어요. 큰 변경은 미리 알려 드려요.'],
        ['8. 책임', '개발자의 고의나 큰 잘못이 아닌 일(통신 장애, 기기 문제 등)로 생긴 손해에는 책임이 제한돼요.'],
        ['9. 문의', '각 스토어의 개발자 연락처(이메일) 또는 https://yjkim-creator.github.io/ 로 연락 주세요.'],
      ] },
    },
    en: {
      privacy: { title: 'Privacy Policy', when: 'Effective: 2026-12-14', body: [
        ['1. Who we are', '"Ppojjak Wars" (the "Game") is made and run by KungKung Lab (the "Developer"). Contact: the developer contact on each store page or https://yjkim-creator.github.io/'],
        ['2. What we collect', '· A random ID created on your device (not your name or phone number)\n· Nickname, chosen avatar and faction\n· Rank score, match history, friend code and friend list, clan info and recent clan chat\n· In-match chat and stickers (relayed to other players, not stored on the server; when you report someone, their last few chat lines are saved with the report for review)\n· Data collected by Google AdMob for ads: advertising ID, device and app info, approximate location (from IP)'],
        ['3. How we use it', '· Online matches, ranking, friends and clans\n· Filtering bad words and preventing cheating\n· Showing ads and limiting how often they appear\n· Fixing bugs and improving the Game'],
        ['4. Data kept only on your device', 'Coins, gems, cosmetics, settings and replays are stored on your device and are removed when you uninstall the app.'],
        ['5. Service providers', '· Google AdMob (ads): https://policies.google.com/privacy\n· Google Cloud (game servers, Tokyo region)\n· (Once sales begin) Google Play / App Store billing: the store processes payments; we only receive purchase records\nWe do not sell your data.'],
        ['6. Ad choices', 'A consent window may appear on first launch. You can reset your advertising ID or opt out of personalized ads in your phone settings.'],
        ['7. Retention and deletion', 'Server records (nickname, rank points, friends, clan and the clan chat you wrote) are deleted right away when you tap Settings > "Delete my server data" in the Game. Otherwise they are kept while the service runs and all deleted when it ends. Report records are deleted after review. If you cannot use the app, contact us through the developer contact on the store page with your friend code (Friends screen). We delete within 7 days.'],
        ['8. Children', 'Players under 14 (or the age required in your country) should play with a parent’s consent. Parents can ask us to delete a child’s data.'],
        ['9. Security', 'Traffic to our servers is encrypted (TLS), and only the Developer can access the servers.'],
        ['10. Changes', 'We will announce changes in the Game and on this page.'],
      ] },
      terms: { title: 'Terms of Service', when: 'Effective: 2026-12-14', body: [
        ['1. Agreement', 'These terms apply when you play "Ppojjak Wars". By starting the Game you agree to them.'],
        ['2. Accounts', 'There is no sign-up; your progress is stored on your device. Uninstalling or changing devices may lose it.'],
        ['3. Virtual items', 'Coins, gems and cosmetics have no cash value and can only be used in the Game. Shop items are cosmetic and never affect who wins.'],
        ['4. Purchases and refunds (after launch)', 'Paid items are bought through Google Play or the App Store. Refunds follow the store policy and applicable law. Spent gems and received items may not be refundable. No paid items are sold yet. Once sales begin, unused items can be refunded within 7 days of purchase through the store refund process.'],
        ['5. Ads', 'The Game shows ads. Rewarded ads are always optional, and ranked matches never show interstitial ads.'],
        ['6. Not allowed', '· Abuse, harassment or hate speech\n· Cheats, exploits or modified clients\n· Impersonation or tampering with others’ records\nWe may restrict chat, remove rank records or limit access.'],
        ['7. Changes to the service', 'Online features may pause or change for maintenance. We will give notice of major changes.'],
        ['8. Liability', 'Except for intentional acts or gross negligence, the Developer’s liability for damages (network outages, device issues, etc.) is limited.'],
        ['9. Contact', 'Contact us through the developer contact on each store page or https://yjkim-creator.github.io/'],
      ] },
    },
  };
  root.LEGAL = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof self !== 'undefined' ? self : this);

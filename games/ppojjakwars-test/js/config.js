/*
 * 온라인 대전 서버 주소
 * 서버(server/ 폴더)를 올린 뒤 그 주소를 넣으세요. 예: 'wss://ppojjak.example.com'
 * 비워 두면 랭크·자유 대전을 눌러도 바로 봇과 붙고, 랭크 점수는 걸리지 않아요. 친구 대전은 서버가 있어야 해요.
 */
window.PPOJJAK_CONFIG = {
  SERVER_URL: 'wss://ppojjak-server-158522436960.asia-northeast1.run.app', // Cloud Run (kungkunglab-rank, asia-northeast1)
  MATCH_WAIT: 20, // 이 시간(초) 안에 상대가 없으면 봇전으로 넘어가요

  // 앱 정보 (설정 화면 아래 버전·문의하기에 쓰여요)
  APP_VERSION: '1.3.0',
  BUILD: 13,
  CONTACT_EMAIL: '', // 출시 전에 문의 받을 메일 주소를 넣어 주세요. 비워 두면 "출시 전에 넣어요"라고 보여요
  PRIVACY_URL: 'https://yjkim-creator.github.io/apps/ppojjakwars/privacy.html', // 쿵쿵랩 관례 주소 (게시 전) // 스토어에 적을 개인정보처리방침 주소 (www/legal/privacy.html 을 올린 주소)
  TERMS_URL: 'https://yjkim-creator.github.io/apps/ppojjakwars/terms.html',

  // 광고 (AdMob). 지금은 구글이 공개한 "테스트 광고 ID"예요. 출시 직전에만 실제 ID로 바꾸고 TEST를 false로 해요
  ADS: {
    TEST: false, // 출시: 실제 광고 ID
    BANNER: false, // 배너는 아직 끔 (보상형·전면만 써요)
    WEB_PREVIEW: true, // 웹 미리보기에서는 가짜 "테스트 광고" 화면으로 흐름을 보여 줘요
    android: {
      app: 'ca-app-pub-8019830922029104~3779714785',
      rewarded: 'ca-app-pub-8019830922029104/8110162836',
      interstitial: 'ca-app-pub-8019830922029104/6988652852',
      banner: '', // 배너 안 씀
    },
    ios: {
      app: 'ca-app-pub-8019830922029104~1964216023',
      rewarded: 'ca-app-pub-8019830922029104/5811302551',
      interstitial: 'ca-app-pub-8019830922029104/4945456793',
      banner: '', // 배너 안 씀
    },
  },
};

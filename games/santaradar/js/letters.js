/* 소원 편지: 이 폰에만 저장하고, 산타의 답장(재미용)을 보여 줘요. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KEY = 'sr_letters';
  let stamp = 'snowman';
  const STAMP_NAME = { snowman: '눈사람', tree: '트리', star: '별', deer: '순록', cookie: '쿠키' };
  const OLD = { '⛄': 'snowman', '🎄': 'tree', '⭐': 'star', '🦌': 'deer', '🍪': 'cookie' };
  let letters = [];

  // 답장은 세 가지예요. 낱말 목록은 빠지는 말이 꼭 있어서, 모르는 편지에는 늘 차분하게 답해요.
  // 1) 속상하거나 무서운 이야기: 다정한 답장  2) 분명한 선물 부탁: 신나는 답장  3) 나머지 모두: 차분한 답장
  const HELLO = /^(안녕하세요|안녕)(?=[!.~,\s]|$)[!.~,\s]*/;
  // "산타 인형" 처럼 물건 이름일 수 있으면 빼지 않고, 부르는 말일 때만 빼요
  const SANTA = /^((사랑하는|존경하는)\s*)?산타(\s*(할아버지|할아버님)(?=께(?!서)|에게|[,!~.\s]|$)|\s*님(?=께(?!서)|에게|[,!~.\s]|$)|야(?=[,!~.\s]|$)|(?=께(?!서)|에게|\s*[,!~.]|\s+(저는|저도|저|나는|나|제가|내가)\s|$))(께|에게)?[,!~.\s]*/;
  // 물건을 받고 싶다는 말만 선물 부탁으로 봐요. "버려 주세요", "낫게 해 주세요" 같은 부탁은 아니에요.
  const WANT = /(((^|\s|선물)받|갖|가지)고\s*(싶|십|시[퍼포])\S{0,4}|사\s*(줘|주세요|주셔)\S?|(부탁\s*(해|드려|드립니다)|원해)요?)[.!~\s]*$/;
  const GIVE = /(\S)\s*(주세요|주세여|줘요?|주셔요)[.!~\s]*$/;
  const VERB_END = /[아어여해려겨켜쳐셔져워와줘내네게가서러혀펴꿔춰써떠놔봐둬돼혼]/;
  const PEOPLE = /(엄마|아빠|부모|가족|할머니|할아버지|동생|친구|언니|오빠|누나|(^|\s)형아?|선생님|이모|삼촌|고모)/;
  const PERSON_WANT = new RegExp(PEOPLE.source + '\\S{0,2}\\s*((받|갖|가지)고|(좀\\s*)?(주세요|줘))');
  // 이런 말이 있으면 선물 부탁처럼 보여도 축하하지 않고 차분하게 답해요
  const CAREFUL = /(엄마|아빠|할머니|할아버지|(^|\s)형|누나|언니|오빠|삼촌|이모|고모|선생님|아저씨|아줌마|애들|친구들?|동생)(이|가|은|는|도|랑|한테\s*맞)(\s|$)|수면제|농약|(^|\s)(약|연고|밥|피|멍|총|칼)([을도]?\s|$)|자는\s*약|먹을\s*(거|것)|밧줄|폭탄|폭파|수류탄|진짜\s*총|담배|소주(\s|$|를|나)|맥주|시체|전쟁|고아(원|예|이에|가|$)|외톨이|귀신(\s*$)|[병등]신|새끼|씨발|시발|뒤[지져]|디[졌져]|하늘로|안\s*줘|가[둬두]|쫓겨|^집을?\s*(갖|주세요|사)|맴매|허리띠|교도소|감옥|뽀뽀|치마|새\s*(다리|눈|팔)|심장|얼굴|세상|석탄|(엄마|아빠)를|다시(\s|$)|없는\s*(애|아이)|쓰레기|거지|노예|피해자|인질|샌드백|(^|\s)짐이|괴물이|거짓말|살인|죄인|였는데|못난이(?!\s*인형)|바보|멍청|행복|평화|용기|자유|희망|마음|시간|소원권|면도칼|커터칼|쥐약|락스|부탄\s*가스|라이터|본드|필요\s*없/;
  // 선물 부탁 말고 함께 적어도 괜찮은 말: 인사, 고마움, 자기소개, 착한 일. 문장 전체가 맞을 때만이에요.
  const KIND = new RegExp('^(산타\\s*할아버지\\s*)?(그리고|그래서)?\\s*(정말|진짜|너무|항상|늘)?\\s*(' + [
    '고마워요?', '고맙습니다', '감사합니다', '감사해요', '사랑해요?', '사랑합니다', '메리\\s*크리스마스\\S{0,3}', '안녕\\S{0,5}', '건강하세요', '조심히\\s*오세요', '좋은\\s*하루\\s*\\S{0,5}', '제발요?', '부탁\\S{0,5}', '산타\\s*할아버지께?',
    // "저는 ○○예요" 는 나이, 학년, 착한 아이일 때만 (○○이 이름 칸과 같을 때는 pickWish 에서 봐요)
    '((저는|나는|제가)\\s*)?(이제\\s*)?(\\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열\\S?|[일이삼사오육]|초등학교\\s*\\S)\\s*(살|학년)(이에요|예요|이예요|입니다|이야|인데요?)',
    '(저는|나는)\\s*착한\\s*(아이|어린이)(이에요|예요|입니다|이야|야)',
    '(저는?|나는?)?\\s*(동생|친구|언니|오빠|누나|형)(이?랑|하고|과|와)(도)?\\s*사이좋게\\s*(지냈|놀았|지낼게)\\S{0,2}',
    '(저는?|나는?)?\\s*(양치|숙제|공부|심부름)(도|를)?\\s*(잘\\s*)?하고\\s*(양치|숙제|공부|심부름)(도|를)?\\s*(잘\\s*|다\\s*)?(했어요?|할게요?)',
    '(저는?|제가|나는?)?\\s*(올해|오늘|매일)?(는|도|에도|에는)?\\s*(착한\\s*일|양치|숙제|심부름|공부)(도|을|를)?\\s*(정말\\s*)?(많이|잘|다|열심히|매일)?\\s*(했어요?|할게요?|해요|했습니다)',
    '(저는?|제가|나는?)?\\s*(올해|오늘|매일)?(는|도|에도|에는)?\\s*((엄마|아빠|선생님|부모님)\\s*)?(말|밥)(도|을)?\\s*잘\\s*(들었|들을게|먹었|먹을게)\\S{0,2}',
    '(저는?|제가|나는?)?\\s*(올해|앞으로)?(는|도|에도|에는)?\\s*착하게\\s*(지냈|지낼게|살았|살게)\\S{0,2}',
    '(저는?|나는?)?\\s*\\S{1,8}[을를]\\s*(정말|아주|제일)?\\s*좋아해요?', '(힘들|춥|배고프)지\\s*않으세요', '(쿠키|우유|과자)?\\s*(도|를|랑)?\\s*(맛있게\\s*)?드세요', '(\\S+에서\\s*)?(안\\s*울|울지\\s*않)았어요', '(동생|친구|언니|오빠|누나|형)(이?랑|하고|과|와)(도)?\\s*안\\s*싸[울웠]\\S{0,3}',
    '(\\S{1,3}색|빨간|파란|노란|하얀|까만)(색|거|걸)?(이요|요|으로요?|로요?)?',
  ].join('|') + ')[.!?~\\s]*$');
  function isGift(s) {
    if (/않|말고|못|싫/.test(s.replace(/싫어하는|지 않게|못난이 인형/g, '')) || PERSON_WANT.test(s)) return false;
    const g = GIVE.exec(s);
    if (!WANT.test(s) && !(g && !VERB_END.test(g[1]))) return false;
    // "주세요", "갖고 싶어요" 앞의 물건이 아는 물건일 때만
    const thing = s.replace(WANT, (m) => (/^선물/.test(m) ? '선물' : '')).replace(/(사\s*)?(주세요|주세여|줘요?|주셔요)[.!~\s]*$/, '').replace(/^(.*\S)(을|를|도)(\s*(꼭|좀|많이|하나|한\s*개))*\s*$/, '$1').trim();
    return (ENDS_TOY.test(thing) || ENDS_TOY.test(thing.replace(/[이가]$/, ''))) && !BAD_THING.test(thing) && fineWords(thing);
  }
  // 문장이나 인사말이 아니라 물건 이름만 짧게 쓴 편지 ("레고 자동차")
  const TALK = /^(메리|해피|크리스마스|성탄|사랑|고마|감사|안녕|하이(\s|$)|헬로(\s|$)|hi\b|hello|merry)|바보|멍청|똥|(요|여|니다|한다|된다|[았었였했갔왔]다|[았었였했갔왔졌있없싫많같좋않][아어]|파|퍼|해|야|줘|[일할갈올줄될있없을니]까|죠|네|거든|음|[때혼]림|함|ㅋ|ㅎ|ㅠ|ㅜ)$/i;
  // 낱말만 적으면 뜻을 알기 어려워서, 아는 장난감이나 물건일 때만 소원으로 봐요. 모르면 차분한 답장이에요.
  const TOYS = '(?:인형|로봇|로보트|레고|블록|자동차|자전거|킥보드|씽씽|스케이트|인라인|보드|기차|비행기|버스|트럭|소방차|경찰차|드론|헬기|배낭|공룡|장난감|게임기?|닌텐도|스위치|플스|피규어|카드|메카드|팽이|딱지|퍼즐|구슬|슬라임|클레이|점토|찰흙|물감|색연필|크레파스|크레용|스티커|책|공|축구|야구|농구|풍선|요요|연|썰매|텐트|미끄럼|세트|키트|왕관|드레스|옷|신발|운동화|구두|축구화|가방|모자|장갑|목도리|시계|핸드폰|휴대폰|스마트폰|아이폰|아이패드|태블릿|컴퓨터|노트북|이어폰|카메라|피아노|기타|우쿨렐레|바이올린|과자|까까|사탕|초콜릿|초코|케이크|아이스크림|젤리|쿠키|빵|치킨|피자|강아지|고양이|햄스터|토끼|고래|티니핑|포켓몬|피카츄|뽀로로|타요|헬로키티|또봇|카봇|짱구|산리오|쿠로미|시나모롤|집|선물|지갑|필통|연필|망원경|현미경|트램[펄폴]린|장난감\\s*[총칼]|칼\\s*장난감|물총|오리|도구|붓|미니카|안경|양말|수영복|일기장|가운|놀이|지팡이|마이크|아이패드|ipad|변신\\s*벨트|요술봉|마법봉|팔찌|목걸이|반지|머리띠|머리핀|우산|장화|잠옷|이불|베개|침대|책상|의자|컵|텀블러|저금통|오르골|북|실로폰|하모니카|리코더|줄넘기|배트|글러브|라켓|킥볼|탱탱볼|농구대|골대|보드게임|마술\\s*상자|비눗방울|주사위|체스|바둑|장기|콘솔|헤드폰|에어팟|워치|라디오|텔레비전|펭귄|곰돌이|곰|공주|인어|유니콘|병아리|금붕어|물고기|앵무새|판다|사자|호랑이|떡볶이|떡|귤|딸기|과일|스케치북|공책|색종이|미끄럼틀|닌자고|하우스|화장대|유모차|도복|마카|사인펜|만화책|동화책|그림책|식물|화분|꽃|나무시계|장식|트리|눈사람)';
  // 아는 물건 이름으로 끝나야 해요: "강아지" 는 되고 "강아지 실종" 은 안 돼요
  const ENDS_TOY = new RegExp(TOYS + '(\\s*(세트|셋트|장난감|들|한\\s*개|두\\s*개|하나|둘|많이|[1-9]\\d*\\s*개|좀|꼭))*$', 'i');
  const BAD_THING = /없는|빈\s|난\s*집|타는\s|마지막|팔고|훔|납치|범인|도둑\s*맞|무덤|죄|산소에|맞지|떠난|무지개\s*간|안\s*무서운/;
  // "때리는 로봇", "산소에 놓을 꽃" 처럼 꾸미는 말에는 사연이 있을 수 있어서, 아는 꾸밈말만 괜찮아요
  const TAIL = /(는|은|운|한|던|든|된|긴|른|을|를|갈|줄|낼|할|쓸|릴)$/;
  const FINE = /^(무서운|무시무시한|귀여운|새로운|매운|커다란|작은|좋은|착한|튼튼한|빠른|따뜻한|포근한|신기한|재미있는|재밌는|멋있는|맛있는|반짝이는|반짝거리는|말하는|움직이는|날아다니는|날아가는|노래하는|춤추는|변신하는|목욕하는|도망치는|배고픈|잡는|싫어하는|나는|줄|또한|긴|저는|나는|친한|특별한|비싼|한)$/;
  const fineWords = (t) => t.split(/\s+/).slice(0, -1).every((x) => !TAIL.test(x) || FINE.test(x));
  function isThing(s) {
    return s.length <= 15 && ENDS_TOY.test(s) && !BAD_THING.test(s) && fineWords(s) && !/[?]/.test(s) && !TALK.test(s) && !PEOPLE.test(s) && !/^(나|저|난|전|내가|제가)\s|(^|\s)(이제|너무|진짜|정말|왜|언제|어디|안|못|그만|끝)(\s|$)/.test(s) && !/[가를을는은]\s|\S이\s/.test(s) && s.split(' ').length <= 4;
  }
  // 마침표 없이 이어 써도 "요" 뒤에서 나눠요
  const sentences = (t) => (t.replace(/(요|니다|이야)[ \t]+/g, '$1\n').match(/[^.!?~\n]+[.!?~]*/g) || []).map((x) => x.trim()).filter(Boolean);

  const SAD = new RegExp([
    '자살', '자해', '죽(이[고려면는]|인|여|었|엇|고|으|어|을|는|게|겠|지)', '주거(버|요|라|\\s|$)', '살고\\s*싶지', '살기\\s*시', '손목(?!\\s*시계)', '태어나지', '쓸모',
    '없어[졌지]', '없애', '없으면\\s*좋', '사라[졌지]', '하늘\\s*나라', '하늘에서', '천국', '지옥', '무지개\\s*다리', '돌아가[셨셔셧시신]', '세상을?\\s*떠', '잃어\\s*버', '잊어\\s*버',
    '아[파픈팠프플]', '아야해', '다[쳤친쳐]', '부러[졌지뜨]', '입원', '수술', '병원(?!\\s*놀이)', '병이', '교통사고', '(^|\\s)암(이|에|으로)',
    '때[리려렸렷린릴림]', '맞고\\s*(왔|와|있|다|살|싶지)', '맞아서', '맞았어', '학대', '폭력', '발로\\s*[찼차]', '꼬집', '만[져졌]', '몸을', '비밀', '따라와', '잠[그갔궜]', '안\\s*열어', '욕(해|하|을|했)',
    '놀[려렸림]', '놀리', '괴롭', '왕따', '따돌', '무시', '싸[우워웠운울]', '싸어', '혼[내냈네나났날]', '벌\\s*(을\\s*)?[받주]', '소리\\s*(를\\s*)?[지질]', '(^|\\s)술(\\s|을|만|에|이|도)', '가출', '집을?\\s*나[갔가]', '도망', '뺏', '(^|\\s)(칼|독약?)(\\s|을|로)',
    '싫[어다은]', '시러', '미[워웠운움]', '밉', '슬[퍼프픈펐픔]', '무[서섭]', '외로', '외롭', '힘[들드]', '우울', '속상', '불안', '걱정', '짜증', '(^|\\s)화[가를]?\\s*(많이\\s*)?[나났내]', '(^|\\s)[우]울?(어요|었|고 있|고\\s*싶)', '눈물',
    '혼자', '(사랑|관심|칭찬|위로|용서|인정|보호|이해)\\s*(을\\s*|를\\s*)?(좀\\s*)?(받|주세요|해\\s*(주세요|줘))', '심심', '친구가?\\s*없', '한\\s*명도', '아무도', '빼고\\s*놀', '못생', '뚱뚱', '나쁜\\s*아이', '헤어[졌지져]', '이혼', '버려', '버림', '버리고\\s*(갔|떠|가)', '못\\s*(만|봐|봤|먹)', '안\\s*(놀아|사랑|와요|좋아)', '망했', '굶', '배[가도]?\\s*고[파프픈팠]', '춥|추워',
  ].join('|'));
  // 겉모습만 비슷한 즐거운 말은 빼고 살펴봐요
  const HAPPY = /아프리카|아파트|아플리케|배고픈\s*애벌레|목욕|해수욕|나무\s*시계|무시무시\S*|놀려고|혼자서?도?\s*(잘|신발|할)|심심하지\s*않|안\s*(힘들|아프|무섭|춥)게|(힘들|무섭|아프|춥|밉|화내|싸우|울)지\s*(않|마|안|말고)|((코로나|감기|바이러스|전쟁|미세먼지)\S*\s*)(다\s*)?(사라|없어)[졌지]\S*|배고프(지|시)|걱정\s*(마|하지)|(거|것|걸|음식|채소|야채)[을를]?\s*싫어하는|안\s*싸[우울웠]\S*|만져\s*보|장난감\s*칼|칼\s*장난감|비밀\s*(일기|기지|상자|번호)|춥지/g;
  const TOY = /(무서운|싸우는|싫어하는|미운|혼자|도망치는|다친|눈물\s*(나는|흘리는))(?=\s)/g;
  function isSad(text) {
    return sentences(text).some((s) => {
      let t = s.replace(HAPPY, ' ');
      if (isGift(s)) t = t.replace(TOY, ' '); // "무서운 공룡 장난감 갖고 싶어요"
      return SAD.test(t);
    });
  }

  // 선물 부탁이면 그 문장을, 아니면 빈 글자를 돌려줘요
  // 이름 칸에도 속상한 말을 쓸 수 있어요. 이름 같을 때만 다듬어서 돌려주고, 아니면 빈 글자예요.
  const NOT_NAME = /살려|구해|^고아$|나쁜|버린|혼난|못난|미친|맞음|\bhelp|\bkill|^die$|^sos$|fuck|shit|도와|바보|멍청|새끼|[병등]신|[씨시]발|개색|외톨이|노예|맞는|맞았|우는|없[음어는]|보고\s*싶|거지|쓰레기|투명|괴물|죽/i;
  function cleanName(raw) {
    const n = raw.replace(/^\s*(저는|나는)\s+/, '').replace(/\(?\s*(만\s*)?\d+\s*(살|학년|세)\s*\)?/g, ' ').replace(/^\s*(\d+|[가-힣]+)\s*(살|학년)\s+/, '').replace(/[^가-힣A-Za-z\u00c0-\u024f\s-]/g, '').replace(/(이에요|예요|입니다)$/, '').replace(/\s+/g, ' ').trim();
    if (!n || NOT_NAME.test(n) || isSad(n)) return '';
    if (/^[가-힣]{1,3}$/.test(n) || /^[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f\s-]{0,19}$/.test(n)) return n;
    return /^[가-힣A-Za-z ]{1,7}$/.test(n) && !/(요|다|줘|해|싶어|싫어)$/.test(n) && !CAREFUL.test(n) ? n : '';
  }

  function pickWish(text, name = '') {
    let t = text.replace(/["“”ㅎㅋ]/g, '').replace(/[^\S\n]+/g, ' ').trim();
    for (let i = 0; i < 2; i++) t = t.replace(HELLO, '').replace(SANTA, '');
    const sents = sentences(t);
    let w = sents.find((s) => isGift(s) && !/[?]$/.test(s));
    // 이름 칸에 쓴 이름으로 하는 자기소개는 괜찮아요
    const me = (s) => {
      const x = s.replace(/[.!~\s]+$/, '').replace(/^(저는|나는|(제|내)\s*이름은)\s*((\d+|[가-힣]+)\s*(살|학년)\s*)?/, '').replace(/(이에요|예요|이예요|입니다|이야|야)$/, '');
      return x !== s && x.length > 1 && name.length > 1 && (x.endsWith(name) || name.endsWith(x)); // "김지우" 와 "지우"
    };
    // 나머지 문장까지 모두 안심할 수 있을 때만 축하해요
    if (sents.some((s) => CAREFUL.test(s.replace(/장난감\s*[총칼]|[총칼]\s*장난감|물\s*총/g, '')) || (!isGift(s) && sents.length > 1 && !KIND.test(s) && !me(s) && !isThing(s.replace(/[.!~\s]+$/, '').replace(/이?요$/, ''))))) return '';
    if (!w && sents.length === 1) {
      const bare = sents[0].replace(/[.!~\s]+$/, '').replace(/이요$|([드트차형봇책])요$/, '$1');
      if (isThing(bare)) w = bare;
    }
    if (!w) return '';
    w = w.replace(/^(저는|제가|나는|내가)\s*/, '').replace(/[.!~]+$/, '');
    if (w.length > 30) {
      const cut = w.slice(0, 30);
      const sp = cut.lastIndexOf(' ');
      w = (sp > 12 ? cut.slice(0, sp) : cut) + '…';
    }
    return w;
  }
  // 받침이 있으면 "이라는", 없으면 "라는"
  function raneun(w) {
    const h = (w.match(/[가-힣]/g) || []).pop();
    const last = w.replace(/[^0-9A-Za-z가-힣]+$/, '').slice(-1);
    return h && last === h && (h.charCodeAt(0) - 0xac00) % 28 ? '이라는' : '라는';
  }

  // 어떤 이야기인지 모를 때의 답장: 소원이라고 하거나 축하하지 않아요
  const CALM = [
    (n) => `${n}에게,\n편지 잘 받았단다. 한 글자 한 글자 소중히 읽었어. 기쁜 일도 속상한 일도, 네가 믿는 어른에게 이야기해 보렴. 산타\u00a0할아버지는 네가 참 소중하단다.\n- 산타\u00a0할아버지`,
    (n) => `${n}에게,\n북극 마을까지 이야기를 들려줘서 고맙구나. 천천히 두 번 읽었단다. 혹시 도움이 필요한 일이 있으면, 가족이나 선생님처럼 믿을 수 있는 어른에게 꼭 말해 주렴.\n- 산타\u00a0할아버지`,
  ];
  const GENTLE = (n) => `${n}에게,\n마음속 이야기를 솔직하게 들려줘서 고맙구나. 산타\u00a0할아버지가 멀리서 꼭 안아 줄게. 속상하거나 걱정되는 일이 있으면, 가족이나 선생님처럼 믿을 수 있는 어른에게도 꼭 이야기해 주렴.\n- 산타\u00a0할아버지`;

  const REPLIES = [
    (n, w) => `${n}에게,\n편지 잘 받았단다! "${w}"${raneun(w)} 소원은 북극 마을 커다란 장부에 또박또박 적어 두었단다. 편지를 보내 줘서 고마워. 호호호!\n- 산타\u00a0할아버지`,
    (n, w) => `사랑하는 ${n}에게,\n요정들이 네 편지를 읽고 박수를 쳤단다! "${w}"${raneun(w)} 소원, 잘 읽었단다. 메리 크리스마스!\n- 북극에서, 산타`,
    (n, w) => `${n}에게,\n편지가 순록 썰매 우체국에 무사히 도착했어! "${w}"${raneun(w)} 소원, 산타\u00a0할아버지가 꼭 기억할게. 가족들에게도 고맙다고 말해 주렴.\n- 산타\u00a0할아버지`,
    (n, w, st) => `${n}에게,\n예쁜 ${STAMP_NAME[st] || ''} 우표까지 붙여 줬구나! "${w}"${raneun(w)} 소원을 읽자마자 산타\u00a0할아버지 마음이 따뜻해졌단다.\n- 산타`,
    (n, w) => `반가운 ${n}에게,\n순록 친구들이 네 편지를 먼저 보겠다고 줄을 섰단다. "${w}"${raneun(w)} 소원은 산타\u00a0할아버지가 잘 기억해 둘게.\n- 산타와 순록들`,
  ];

  const MAX = 100;
  function clean(l) {
    if (!l || typeof l !== 'object' || typeof l.wish !== 'string' || typeof l.reply !== 'string' || !isFinite(l.t) || typeof l.t !== 'number') return null;
    const st = OLD[l.stamp] || l.stamp;
    return {
      name: typeof l.name === 'string' ? l.name : '', wish: l.wish, reply: l.reply, t: l.t,
      replyAt: typeof l.replyAt === 'number' && isFinite(l.replyAt) ? l.replyAt : l.t,
      stamp: Object.prototype.hasOwnProperty.call(STAMP_NAME, st) ? st : 'snowman',
    };
  }
  function load() {
    let a = [];
    try { a = JSON.parse(Store.get(KEY) || '[]'); } catch (e) { a = []; }
    letters = Array.isArray(a) ? a.map(clean).filter(Boolean) : [];
  }
  function save() { return Store.set(KEY, JSON.stringify(letters)); }

  let waitTimer = 0, armed = null, askedAt = 0; // armed: "한 번 더 누르면" 을 기다리는 편지
  function render() {
    const ul = $('letterList');
    ul.textContent = '';
    $('letterEmpty').hidden = letters.length > 0;
    const now = Clock.real();
    letters.forEach((l, idx) => {
      const li = document.createElement('li'); li.className = 'letter-item';
      const head = document.createElement('div'); head.className = 'li-head';
      const left = document.createElement('span');
      const d = new Date(l.t);
      left.textContent = `${l.name || '익명'} · ${d.getMonth() + 1}월 ${d.getDate()}일`;
      const st = document.createElement('span'); st.className = 'li-stamp'; st.innerHTML = App.ic(l.stamp);
      head.appendChild(left); head.appendChild(st);
      const wish = document.createElement('div'); wish.className = 'li-wish'; wish.textContent = l.wish;
      li.appendChild(head); li.appendChild(wish);
      const rep = document.createElement('div');
      if (now >= l.replyAt) { rep.className = 'li-reply'; rep.textContent = l.reply; }
      else { rep.className = 'li-reply wait'; rep.textContent = '순록 우체부가 북극으로 편지를 배달하고 있어요... 곧 답장이 와요!'; }
      li.appendChild(rep);
      const del = document.createElement('button'); del.className = 'li-del'; del.textContent = armed === l ? '한 번 더 누르면 지워져요' : '편지 지우기';
      del.addEventListener('click', () => {
        if (armed === l && performance.now() - askedAt < 500) return; // 두 번 톡톡 눌러도 바로 지우지 않아요
        if (armed !== l) {
          armed = l; askedAt = performance.now(); render();
          const again = $('letterList').querySelectorAll('.li-del')[idx]; if (again) again.focus({ preventScroll: true });
          setTimeout(() => { if (armed === l && performance.now() - askedAt > 2900) { armed = null; render(); } }, 3000);
          return;
        }
        armed = null;
        letters.splice(idx, 1); save(); render();
      });
      li.appendChild(del);
      ul.appendChild(li);
    });
    // 기다리는 답장이 있으면 도착할 때 다시 그려요
    clearTimeout(waitTimer);
    const waits = letters.map((l) => l.replyAt - now).filter((d) => d > 0);
    if (waits.length) waitTimer = setTimeout(render, Math.min(...waits, 10000) + 50);
  }

  let sentAt = -Infinity;
  function send() {
    if (performance.now() - sentAt < 1200) return;
    const name = $('lName').value.trim().slice(0, 12);
    const wish = $('lWish').value.trim().slice(0, 200);
    if (wish.length < 2) { App.toast('소원을 두 글자 이상 적어 주세요'); $('lWish').focus(); return; }
    if (letters.length >= MAX) { App.toast('편지함이 가득 찼어요. 오래된 편지를 지우고 보내 주세요', 3200); return; }
    const called = cleanName(name), n = called || '착한 어린이';
    const sad = isSad(wish) || isSad(name), w = sad || (/[가-힣A-Za-z]/.test(name) && !called) ? '' : pickWish(wish, called);
    const pool = w ? REPLIES : CALM;
    let reply = sad ? GENTLE(n) : pool[Math.floor(Math.random() * pool.length)](n, w, stamp);
    try {
      // 리허설 중이어도 답장은 진짜 시각에 맞춰 써요
      const now = Clock.real();
      const R = Route.scheduleFor(now);
      if (w && Route.stateAt(R, now).phase === 'flying') {
        const home = Radar.homeTimes(R);
        const line = now < home.from ? '얼른 자야 산타가 들를\u00a0수\u00a0있어!' : now < home.to ? '지금 너희 동네 하늘이란다. 눈을 꼭 감으렴!' : '너희 동네에는 벌써 다녀갔단다. 메리 크리스마스!';
        reply = reply.replace(/\n- [^\n]*$/, `\n이 답장은 선물을 배달하다가 썰매 위에서 쓴단다. ${line}\n- 하늘 위 썰매에서, 산타`);
      }
    } catch (e) { /* 그대로 */ }
    const t0 = Clock.real();
    letters.unshift({ name, wish, stamp, t: t0, replyAt: t0 + 6000, reply });
    sentAt = performance.now();
    const kept = save();
    const fl = $('flyingLetter');
    fl.hidden = true; void fl.offsetWidth; fl.hidden = false;
    setTimeout(() => { fl.hidden = true; }, 2300);
    Sound.whoosh();
    App.toast(kept ? '편지가 북극으로 날아가요!' : '편지를 보냈어요! 저장 공간이 부족해서 앱을 끄면 사라져요', kept ? 2200 : 3500);
    $('lWish').value = ''; $('lCount').textContent = '0 / 200';
    if (document.activeElement) document.activeElement.blur();
    render();
    setTimeout(() => {
      render();
      if (w) Sound.success(); else Sound.bell(784);
      if (App.current === 'letter') {
        if (w) App.confetti(40); // 분명한 선물 부탁일 때만 축하해요
        const rep = document.querySelector('#letterList .li-reply');
        if (rep) rep.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        App.toast('산타\u00a0할아버지의 답장이 도착했어요!', 2600);
      }
    }, 6100);
  }

  function init() {
    load();
    $('lWish').addEventListener('input', () => { $('lCount').textContent = `${$('lWish').value.length} / 200`; });
    $('stamps').querySelectorAll('.stamp').forEach((b) => b.addEventListener('click', () => {
      stamp = b.dataset.s;
      $('stamps').querySelectorAll('.stamp').forEach((x) => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      Sound.pop();
    }));
    $('sendLetterBtn').addEventListener('click', send);
    render();
  }

  App.register('letter', { init, show: render });
})();

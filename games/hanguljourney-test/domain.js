// 안드로이드 앱의 domain 패키지와 같은 규칙을 쓰는 웹판 학습 로직.

export const CHO = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
export const JUNG = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"];
export const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

const BASE = 0xac00;
const LAST = 0xd7a3;

export function compose(cho, jung, jong = "") {
  const c = CHO.indexOf(cho);
  const v = JUNG.indexOf(jung);
  const t = JONG.indexOf(jong);
  if (c < 0 || v < 0 || t < 0) throw new Error(`조합할 수 없는 자모: ${cho} ${jung} ${jong}`);
  return String.fromCharCode(BASE + (c * 21 + v) * 28 + t);
}

export function decompose(syllable) {
  const code = syllable.charCodeAt(0);
  if (syllable.length !== 1 || code < BASE || code > LAST) return null;
  const offset = code - BASE;
  return {
    cho: CHO[Math.floor(offset / 588)],
    jung: JUNG[Math.floor((offset % 588) / 28)],
    jong: JONG[offset % 28],
  };
}

const letter = (glyph, sound, word, emoji) => ({ glyph, sound, word, emoji });
const word = (text, emoji) => ({ text, emoji });
const sentence = (text, emoji) => ({ text, tokens: text.split(" "), emoji });
const reading = (text, sound, emoji) => ({ text, sound, emoji });
const page = (text, emoji) => ({ text, emoji });
const quiz = (prompt, answer, ...wrong) => ({ prompt, answer, wrong });

export const CONSONANTS = [
  letter("ㄱ", "기역", "고양이", "🐱"),
  letter("ㄴ", "니은", "나비", "🦋"),
  letter("ㄷ", "디귿", "달", "🌙"),
  letter("ㄹ", "리을", "라면", "🍜"),
  letter("ㅁ", "미음", "모자", "🎩"),
  letter("ㅂ", "비읍", "바나나", "🍌"),
  letter("ㅅ", "시옷", "사자", "🦁"),
  letter("ㅇ", "이응", "오리", "🦆"),
  letter("ㅈ", "지읒", "자동차", "🚗"),
  letter("ㅊ", "치읓", "치즈", "🧀"),
  letter("ㅋ", "키읔", "코끼리", "🐘"),
  letter("ㅌ", "티읕", "토끼", "🐰"),
  letter("ㅍ", "피읖", "포도", "🍇"),
  letter("ㅎ", "히읗", "호랑이", "🐯"),
];

export const DOUBLE_CONSONANTS = [
  letter("ㄲ", "쌍기역", "꽃", "🌸"),
  letter("ㄸ", "쌍디귿", "딸기", "🍓"),
  letter("ㅃ", "쌍비읍", "빵", "🍞"),
  letter("ㅆ", "쌍시옷", "쌀", "🍚"),
  letter("ㅉ", "쌍지읒", "짜장면", "🍜"),
];

export const VOWELS = [
  letter("ㅏ", "아", "아기", "👶"),
  letter("ㅑ", "야", "야구", "⚾"),
  letter("ㅓ", "어", "거북이", "🐢"),
  letter("ㅕ", "여", "여우", "🦊"),
  letter("ㅗ", "오", "오리", "🦆"),
  letter("ㅛ", "요", "요리", "🍳"),
  letter("ㅜ", "우", "우유", "🥛"),
  letter("ㅠ", "유", "귤", "🍊"),
  letter("ㅡ", "으", "그림", "🎨"),
  letter("ㅣ", "이", "비", "☔"),
];

export const COMPOUND_VOWELS = [
  letter("ㅐ", "애", "개", "🐶"),
  letter("ㅔ", "에", "게", "🦀"),
  letter("ㅒ", "얘", "얘기", "💬"),
  letter("ㅖ", "예", "시계", "⏰"),
  letter("ㅘ", "와", "사과", "🍎"),
  letter("ㅝ", "워", "원숭이", "🐵"),
  letter("ㅟ", "위", "가위", "✂️"),
  letter("ㅙ", "왜", "돼지", "🐷"),
  letter("ㅚ", "외", "열쇠", "🔑"),
  letter("ㅞ", "웨", "스웨터", "👕"),
  letter("ㅢ", "의", "의자", "💺"),
];

const consonantLesson = (...glyphs) => ({ kind: "letters", letters: CONSONANTS.filter((l) => glyphs.includes(l.glyph)) });
const doubleLesson = (...glyphs) => ({ kind: "letters", letters: DOUBLE_CONSONANTS.filter((l) => glyphs.includes(l.glyph)) });
const vowelLesson = (...glyphs) => ({ kind: "letters", letters: VOWELS.filter((l) => glyphs.includes(l.glyph)) });
const compoundLesson = (...glyphs) => ({ kind: "letters", letters: COMPOUND_VOWELS.filter((l) => glyphs.includes(l.glyph)) });
const syllableLesson = (consonants, vowels) => ({ kind: "syllables", consonants: [...consonants], vowels: [...vowels] });
const batchimLesson = (...words) => ({ kind: "batchim", words });
const wordLesson = (...words) => ({ kind: "words", words });
const sentenceLesson = (...sentences) => ({ kind: "sentences", sentences });
const readingLesson = (...readings) => ({ kind: "readings", readings });
const storyLesson = (pages, check) => ({ kind: "story", pages, quiz: check });
const lesson =(id, title, sticker, content) => ({ id, title, sticker, content });

export const COURSES = [
  {
    title: "자음 마을",
    lessons: [
      lesson("c1", "ㄱ ㄴ ㄷ", "🐱", consonantLesson("ㄱ", "ㄴ", "ㄷ")),
      lesson("c2", "ㄹ ㅁ ㅂ", "🍌", consonantLesson("ㄹ", "ㅁ", "ㅂ")),
      lesson("c3", "ㅅ ㅇ ㅈ", "🦁", consonantLesson("ㅅ", "ㅇ", "ㅈ")),
      lesson("c4", "ㅊ ㅋ ㅌ", "🐘", consonantLesson("ㅊ", "ㅋ", "ㅌ")),
      lesson("c5", "ㅍ ㅎ", "🐯", consonantLesson("ㅍ", "ㅎ")),
    ],
  },
  {
    title: "모음 바다",
    lessons: [
      lesson("v1", "ㅏ ㅑ ㅓ ㅕ", "🐢", vowelLesson("ㅏ", "ㅑ", "ㅓ", "ㅕ")),
      lesson("v2", "ㅗ ㅛ ㅜ ㅠ", "🦆", vowelLesson("ㅗ", "ㅛ", "ㅜ", "ㅠ")),
      lesson("v3", "ㅡ ㅣ", "🎨", vowelLesson("ㅡ", "ㅣ")),
    ],
  },
  {
    title: "글자 공방",
    lessons: [
      lesson("s1", "가 나 다", "🔨", syllableLesson("ㄱㄴㄷ", "ㅏㅗㅜㅣ")),
      lesson("s2", "라 마 바", "🎀", syllableLesson("ㄹㅁㅂ", "ㅏㅓㅗㅣ")),
      lesson("s3", "사 아 자", "🎈", syllableLesson("ㅅㅇㅈ", "ㅏㅜㅡㅣ")),
      lesson("s4", "차 카 타 파 하", "🎁", syllableLesson("ㅊㅋㅌㅍㅎ", "ㅏㅗㅜㅣ")),
    ],
  },
  {
    title: "쌍자음 마을",
    lessons: [
      lesson("d1", "ㄲ ㄸ ㅃ", "🍓", doubleLesson("ㄲ", "ㄸ", "ㅃ")),
      lesson("d2", "ㅆ ㅉ", "🍜", doubleLesson("ㅆ", "ㅉ")),
      lesson("d3", "까 따 빠", "🍞", syllableLesson("ㄲㄸㅃㅆㅉ", "ㅏㅗㅜㅣ")),
    ],
  },
  {
    title: "겹모음 바다",
    lessons: [
      lesson("e1", "ㅐ ㅔ ㅒ ㅖ", "🦀", compoundLesson("ㅐ", "ㅔ", "ㅒ", "ㅖ")),
      lesson("e2", "ㅘ ㅝ ㅟ", "🐵", compoundLesson("ㅘ", "ㅝ", "ㅟ")),
      lesson("e3", "ㅙ ㅚ ㅞ ㅢ", "🐷", compoundLesson("ㅙ", "ㅚ", "ㅞ", "ㅢ")),
      lesson("e4", "개 계 과 귀", "🐶", syllableLesson("ㄱㅅㅎ", "ㅐㅖㅘㅟ")),
    ],
  },
  {
    title: "받침 동굴",
    lessons: [
      lesson("b1", "받침 ㄴ", "⛰️", batchimLesson(word("산", "⛰️"), word("눈", "👀"), word("손", "✋"), word("문", "🚪"))),
      lesson("b2", "받침 ㅁ ㅇ", "🐻", batchimLesson(word("곰", "🐻"), word("밤", "🌰"), word("공", "⚽"), word("종", "🔔"))),
      lesson("b3", "받침 ㄹ ㅂ", "⭐", batchimLesson(word("달", "🌙"), word("별", "⭐"), word("말", "🐴"), word("밥", "🍚"), word("집", "🏠"))),
      lesson("b4", "받침 ㄱ ㅅ", "🥁", batchimLesson(word("약", "💊"), word("국", "🍲"), word("북", "🥁"), word("옷", "👕"), word("붓", "🖌️"))),
      lesson("b5", "받침 ㅈ ㅊ", "💡", batchimLesson(word("낮", "☀️"), word("꽃", "🌸"), word("빛", "💡"))),
      lesson("b6", "받침 ㅌ ㅍ", "🍃", batchimLesson(word("밭", "🌾"), word("잎", "🍃"), word("숲", "🌲"))),
      lesson("b7", "소리가 넘어가요", "🎵", readingLesson(reading("꽃이", "꼬치", "🌸"), reading("옷이", "오시", "👕"), reading("밥을", "바블", "🍚"), reading("음악", "으막", "🎵"), reading("손이", "소니", "✋"))),
    ],
  },
  {
    title: "낱말 숲",
    lessons: [
      lesson("w1", "동물", "🦊", wordLesson(word("고양이", "🐱"), word("사자", "🦁"), word("토끼", "🐰"), word("오리", "🦆"), word("여우", "🦊"), word("호랑이", "🐯"), word("코끼리", "🐘"), word("거북이", "🐢"))),
      lesson("w2", "먹을거리", "🍓", wordLesson(word("사과", "🍎"), word("바나나", "🍌"), word("포도", "🍇"), word("딸기", "🍓"), word("수박", "🍉"), word("우유", "🥛"), word("치즈", "🧀"), word("당근", "🥕"))),
      lesson("w3", "탈것", "🚀", wordLesson(word("기차", "🚂"), word("버스", "🚌"), word("택시", "🚕"), word("자전거", "🚲"), word("비행기", "✈️"), word("자동차", "🚗"), word("로켓", "🚀"), word("트럭", "🚚"))),
      lesson("w4", "우리 주변", "🎒", wordLesson(word("모자", "🎩"), word("우산", "☂️"), word("가방", "🎒"), word("시계", "⏰"), word("연필", "✏️"), word("안경", "👓"), word("신발", "👟"), word("열쇠", "🔑"))),
      lesson("w5", "가족", "👪", wordLesson(word("엄마", "👩"), word("아빠", "👨"), word("아기", "👶"), word("할머니", "👵"), word("할아버지", "👴"), word("가족", "👪"))),
      lesson("w6", "색깔", "💛", wordLesson(word("빨강", "❤️"), word("파랑", "💙"), word("노랑", "💛"), word("초록", "💚"), word("보라", "💜"), word("검정", "⬛"))),
      lesson("w7", "날씨", "🌈", wordLesson(word("구름", "☁️"), word("바람", "🌬️"), word("무지개", "🌈"), word("번개", "⚡"), word("안개", "🌫️"), word("눈사람", "⛄"))),
      lesson("w8", "기분", "😄", wordLesson(word("기뻐요", "😄"), word("슬퍼요", "😢"), word("화나요", "😠"), word("놀라요", "😲"), word("졸려요", "😴"), word("무서워요", "😱"))),
    ],
  },
  {
    title: "문장 하늘",
    lessons: [
      lesson("t1", "두 낱말 문장", "🐦", sentenceLesson(sentence("고양이가 자요", "🐱"), sentence("아기가 웃어요", "👶"), sentence("새가 날아요", "🐦"), sentence("물고기가 헤엄쳐요", "🐟"), sentence("꽃이 피어요", "🌸"))),
      lesson("t2", "세 낱말 문장", "📖", sentenceLesson(sentence("나는 사과를 먹어요", "🍎"), sentence("형이 공을 차요", "⚽"), sentence("우리는 버스를 타요", "🚌"), sentence("엄마가 책을 읽어요", "📖"), sentence("비가 주룩주룩 내려요", "☔"))),
      lesson("t3", "우리 이야기", "🎈", sentenceLesson(sentence("범이가 공을 차요", "⚽"), sentence("토리가 책을 읽어요", "📖"), sentence("범이가 기차를 타요", "🚂"), sentence("토리가 꽃을 받아요", "💐"), sentence("범이와 토리가 함께 놀아요", "🎈"))),
    ],
  },
  {
    title: "이야기 섬",
    lessons: [
      lesson("r1", "공을 찾아요", "⚽", storyLesson(
        [page("범이가 공을 찼어요.", "⚽"), page("공이 데굴데굴 굴러갔어요.", "💨"), page("토끼가 공을 보았어요.", "🐰"), page("토끼가 공을 가져다주었어요.", "🐇"), page("범이가 말했어요. 고마워!", "😄")],
        quiz("공을 찾아 준 동물은 누구일까요?", "토끼", "고양이", "오리"))),
      lesson("r2", "비 오는 날", "☔", storyLesson(
        [page("아침에 비가 주룩주룩 내렸어요.", "🌧️"), page("토리는 우산을 들고 나갔어요.", "☂️"), page("오리가 물웅덩이에서 놀고 있었어요.", "🦆"), page("토리도 참방참방 뛰었어요.", "👟"), page("비가 그치고 무지개가 떴어요.", "🌈")],
        quiz("비가 그치고 무엇이 떴나요?", "무지개", "달", "별"))),
      lesson("r3", "별을 세는 밤", "🌙", storyLesson(
        [page("밤이 되었어요.", "🌙"), page("범이와 토리가 창문을 열었어요.", "🏠"), page("하늘에 별이 반짝반짝 빛나요.", "⭐"), page("둘은 별을 세다가 잠이 들었어요.", "😴"), page("내일은 어떤 여행을 떠날까요?", "🗺️")],
        quiz("하늘에서 반짝반짝 빛난 것은 무엇일까요?", "별", "구름", "비행기"))),
    ],
  },
];

export const LESSONS = COURSES.flatMap((course) => course.lessons);
const ALL_LETTERS = [...CONSONANTS, ...DOUBLE_CONSONANTS, ...VOWELS, ...COMPOUND_VOWELS];
const ALL_WORDS = LESSONS.flatMap((l) => l.content.words ?? []);
const ALL_SENTENCES = LESSONS.flatMap((l) => l.content.sentences ?? []);
const ALL_READINGS = LESSONS.flatMap((l) => l.content.readings ?? []);

export const lessonById = (id) => LESSONS.find((l) => l.id === id) ?? null;

export function lessonAfter(id) {
  const index = LESSONS.findIndex((l) => l.id === id);
  return index < 0 ? null : LESSONS[index + 1] ?? null;
}

/** 나이에 따른 난이도. 안드로이드 AgeLevel 과 같다. */
export const LEVELS = {
  SPROUT: { id: "SPROUT", label: "새싹반", ages: "3~4살", emoji: "🌱", choices: 2, items: 4, review: 1, coverage: 0.35, stray: 0.6, openCourses: 0, memory: 3, summary: "보기 2개 · 짧은 레슨 · 따라 쓰기 넉넉하게" },
  BUD: { id: "BUD", label: "꽃잎반", ages: "5~6살", emoji: "🌷", choices: 3, items: 6, review: 2, coverage: 0.5, stray: 0.45, openCourses: 0, memory: 4, summary: "보기 3개 · 보통 레슨" },
  BLOOM: { id: "BLOOM", label: "열매반", ages: "7살 이상", emoji: "🍎", choices: 4, items: 8, review: 3, coverage: 0.6, stray: 0.4, openCourses: 3, memory: 6, summary: "보기 4개 · 긴 레슨 · 자음·모음·글자 공방 바로 열림" },
};
export const AGES = [3, 4, 5, 6, 7, 8];
export const levelOf = (age) => (age <= 4 ? LEVELS.SPROUT : age <= 6 ? LEVELS.BUD : LEVELS.BLOOM);

/** 아이가 고르는 동물 친구. 안드로이드 Avatar 와 같다. */
export const AVATARS = [
  { id: "TIGER", emoji: "🐯", color: "#ff9f1c" },
  { id: "BUNNY", emoji: "🐰", color: "#ff6fa5" },
  { id: "BEAR", emoji: "🐻", color: "#c0804a" },
  { id: "PANDA", emoji: "🐼", color: "#2bb39a" },
  { id: "FOX", emoji: "🦊", color: "#ff7a45" },
  { id: "CAT", emoji: "🐱", color: "#e8a500" },
  { id: "DOG", emoji: "🐶", color: "#4d96ff" },
  { id: "KOALA", emoji: "🐨", color: "#9b6bde" },
];
export const MAX_KIDS = 4;
export const MAX_NAME = 8;

/** 이름 끝에 받침이 있으면 "아", 없으면 "야"를 붙인다. 한글 이름이 아니면 그대로 부른다. */
export function callName(name) {
  const parts = decompose(name.length ? name[name.length - 1] : "");
  if (!parts) return name;
  return name + (parts.jong ? "아" : "야");
}

export const cleanName = (raw) =>
  [...String(raw).replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim().replace(/\s+/g, " ")].slice(0, MAX_NAME).join("").trim();

/** 손상된 항목은 건너뛴다. */
export function decodeKids(raw) {
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.flatMap((k) => {
      const name = cleanName(k?.name ?? "");
      if (typeof k?.id !== "string" || !k.id || !name) return [];
      const age = Math.min(8, Math.max(3, Number.isInteger(k.age) ? k.age : 5));
      const avatar = AVATARS.some((a) => a.id === k.avatar) ? k.avatar : "TIGER";
      return [{ id: k.id, name, age, avatar }];
    });
  } catch {
    return [];
  }
}

export const openLessonCount = (level) =>
  COURSES.slice(0, level.openCourses).reduce((sum, course) => sum + course.lessons.length, 0);
const CONSONANT_POOL = CONSONANTS.map((l) => l.glyph);
const VOWEL_POOL = VOWELS.map((l) => l.glyph);
const DOUBLE_POOL = DOUBLE_CONSONANTS.map((l) => l.glyph);
const COMPOUND_POOL = COMPOUND_VOWELS.map((l) => l.glyph);
const BATCHIM_POOL = ["ㄱ", "ㄴ", "ㄹ", "ㅁ", "ㅂ", "ㅅ", "ㅇ", "ㅈ", "ㅊ", "ㅌ", "ㅍ"];
// 소리로는 구별할 수 없는 모음은 듣기 문제의 보기에 함께 내지 않는다.
const SAME_SOUND = [["ㅐ", "ㅔ"], ["ㅒ", "ㅖ"], ["ㅙ", "ㅚ", "ㅞ"]];

export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

let planLevel = LEVELS.BUD;

function choices(answer, pool, random) {
  const wrong = shuffled([...new Set(pool)].filter((c) => c !== answer), random).slice(0, planLevel.choices - 1);
  return shuffled([...wrong, answer], random);
}

const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

function order(tokens, emoji, joiner, random) {
  let pool = shuffled(tokens, random);
  while (sameList(pool, tokens)) pool = shuffled(tokens, random);
  const text = tokens.join(joiner);
  return { type: "order", tokens, pool, emoji, item: text, speech: text };
}

const orderWord = (w, random) => order([...w.text], w.emoji, "", random);
const orderSentence = (s, random) => order(s.tokens, s.emoji, " ", random);

function letterPool(l) {
  if (CONSONANTS.includes(l)) return CONSONANT_POOL;
  if (VOWELS.includes(l)) return VOWEL_POOL;
  if (DOUBLE_CONSONANTS.includes(l)) return [...CONSONANT_POOL, ...DOUBLE_POOL];
  const twins = SAME_SOUND.find((group) => group.includes(l.glyph)) ?? [];
  return [...VOWEL_POOL, ...COMPOUND_POOL].filter((glyph) => !twins.includes(glyph));
}

function listenLetter(l, random) {
  return { type: "listen", answer: l.glyph, item: l.glyph, speech: l.sound, choices: choices(l.glyph, letterPool(l), random) };
}

const readQuestion = (r, pool, random) => ({
  type: "read",
  text: r.text,
  sound: r.sound,
  emoji: r.emoji,
  item: r.text,
  speech: "어떻게 읽을까요?",
  choices: choices(r.sound, pool, random),
});

const readingIntro = (r) => ({
  type: "intro",
  letter: { glyph: r.text, sound: r.sound, word: r.text, emoji: r.emoji },
  item: null,
  speech: r.text,
});

const picture = (w, pool, random) => ({
  type: "picture",
  word: w,
  item: w.text,
  speech: "이건 뭘까요?",
  choices: choices(w.text, pool, random),
});

function build(target, consonants, vowels, random) {
  const parts = decompose(target);
  return {
    type: "build",
    target,
    item: target,
    speech: target,
    choOptions: choices(parts.cho, consonants, random),
    jungOptions: choices(parts.jung, vowels, random),
    jongOptions: parts.jong ? choices(parts.jong, BATCHIM_POOL, random) : [],
  };
}

function planLetters(content, random) {
  const learn = content.letters.flatMap((l) => [
    { type: "intro", letter: l, item: null, speech: `${l.sound}. ${l.word}` },
    { type: "trace", target: l.glyph, item: l.glyph, speech: l.sound },
  ]);
  // 새싹반은 확인 문제를 두 개만 내서 레슨을 짧게 한다.
  const checks = planLevel === LEVELS.SPROUT ? 2 : content.letters.length;
  return [...learn, ...shuffled(content.letters, random).slice(0, checks).map((l) => listenLetter(l, random))];
}

function planSyllables(content, random) {
  const all = content.consonants.flatMap((c) => content.vowels.map((v) => compose(c, v)));
  const picked = shuffled(all, random).slice(0, planLevel.items);
  // 앞 절반은 글자 만들기, 그다음은 듣고 찾기, 마지막 하나는 따라 쓰기다.
  const builds = Math.floor(picked.length / 2);
  return picked.map((syllable, index) => {
    if (index < builds) return build(syllable, content.consonants, content.vowels, random);
    if (index < picked.length - 1) return { type: "listen", answer: syllable, item: syllable, speech: syllable, choices: choices(syllable, all, random) };
    return { type: "trace", target: syllable, item: syllable, speech: syllable };
  });
}

function planBatchim(content, random) {
  const texts = content.words.map((w) => w.text);
  const count = planLevel === LEVELS.SPROUT ? 2 : content.words.length;
  const builds = shuffled(content.words, random).slice(0, count).map((w) => build(w.text, CONSONANT_POOL, VOWEL_POOL, random));
  return [...builds, ...shuffled(content.words, random).slice(0, count).map((w) => picture(w, texts, random))];
}

function planWords(content, random) {
  const texts = content.words.map((w) => w.text);
  const picked = shuffled(content.words, random).slice(0, planLevel.items);
  const half = Math.ceil(picked.length / 2);
  return [
    ...picked.slice(0, half).map((w) => picture(w, texts, random)),
    ...picked.slice(half).map((w) => orderWord(w, random)),
  ];
}

function planReadings(content, random) {
  const sounds = content.readings.map((r) => r.sound);
  return [
    ...content.readings.map(readingIntro),
    ...shuffled(content.readings, random).map((r) => readQuestion(r, sounds, random)),
  ];
}

/** 이야기는 틀려도 별이 줄지 않도록 복습 키(item)를 두지 않는다. */
function planStory(content, random) {
  const { prompt, answer, wrong } = content.quiz;
  return [
    ...content.pages.map((p) => ({ type: "page", page: p, item: null, speech: p.text })),
    { type: "quiz", prompt, answer, item: null, speech: prompt, choices: shuffled([answer, ...shuffled(wrong, random).slice(0, Math.max(1, planLevel.choices - 1))], random) },
  ];
}

/** 저장된 복습 키를 문제로 되살린다. 커리큘럼에서 사라진 항목이면 null이다. */
export function reviewQuestion(item, random = Math.random) {
  const l = ALL_LETTERS.find((x) => x.glyph === item);
  if (l) return listenLetter(l, random);
  const r = ALL_READINGS.find((x) => x.text === item);
  if (r) return readQuestion(r, ALL_READINGS.map((x) => x.sound), random);
  const w = ALL_WORDS.find((x) => x.text === item);
  if (w) {
    const same = ALL_WORDS.map((x) => x.text).filter((t) => t.length === w.text.length);
    return picture(w, same, random);
  }
  const s = ALL_SENTENCES.find((x) => x.text === item);
  if (s) return orderSentence(s, random);
  const parts = decompose(item);
  if (!parts) return null;
  const neighbours = VOWEL_POOL.map((v) => compose(parts.cho, v, parts.jong));
  return { type: "listen", answer: item, item, speech: item, choices: choices(item, neighbours, random) };
}

export function planLesson(target, review = [], random = Math.random, level = LEVELS.BUD) {
  planLevel = level;
  const content = target.content;
  const planners = {
    letters: planLetters,
    syllables: planSyllables,
    batchim: planBatchim,
    words: planWords,
    sentences: (c, r) => shuffled(c.sentences, r).slice(0, planLevel.items).map((s) => orderSentence(s, r)),
    readings: planReadings,
    story: planStory,
  };
  const questions = planners[content.kind](content, random);
  const asked = new Set(questions.map((q) => q.item));
  const extra = review.filter((item) => !asked.has(item)).slice(0, level.review)
    .map((item) => reviewQuestion(item, random)).filter(Boolean);
  planLevel = LEVELS.BUD;
  return [...questions, ...extra];
}

export const newSession = (target, questions) => ({ lesson: target, questions, index: 0, mistakes: 0, missed: new Set(), streak: 0 });

const STREAK_CHEER = 3;

/** 연속 정답을 센다. 이번 정답으로 특별 칭찬을 할 차례면 true다. 글자 소개는 문제가 아니라 세지 않는다. */
export function recordRight(session) {
  if (session.questions[session.index].type === "intro") return false;
  session.streak += 1;
  return session.streak % STREAK_CHEER === 0;
}

export function recordWrong(session) {
  const item = session.questions[session.index].item;
  if (item === null) return;
  session.mistakes += 1;
  session.missed.add(item);
  session.streak = 0;
}

export function starsFor(session) {
  if (session.mistakes === 0) return 3;
  return session.mistakes <= 2 ? 2 : 1;
}

const REVIEW_CORRECT_NEEDED = 2;

export const emptyProgress = () => ({ stars: {}, review: {}, allOpen: false });

/** 높은 반은 앞쪽 코스가 처음부터 열려 있어 아는 단계는 건너뛸 수 있다. */
export function isUnlocked(progress, target, level = LEVELS.BUD) {
  if (progress.allOpen || target.id in progress.stars) return true;
  const index = LESSONS.indexOf(target);
  if (index < openLessonCount(level)) return true;
  return index === 0 || LESSONS[index - 1].id in progress.stars;
}

export const nextLesson = (progress) => LESSONS.find((l) => !(l.id in progress.stars)) ?? null;

export const reviewItems = (progress) =>
  Object.entries(progress.review).sort((a, b) => b[1] - a[1]).map(([item]) => item);

export function afterLesson(progress, session) {
  const clean = new Set(session.questions.map((q) => q.item).filter((i) => i !== null && !session.missed.has(i)));
  const review = {};
  for (const [item, left] of Object.entries(progress.review)) {
    const remaining = clean.has(item) ? left - 1 : left;
    if (remaining > 0) review[item] = remaining;
  }
  for (const item of session.missed) review[item] = REVIEW_CORRECT_NEEDED;
  const id = session.lesson.id;
  return {
    ...progress,
    stars: { ...progress.stars, [id]: Math.max(progress.stars[id] ?? 0, starsFor(session)) },
    review,
  };
}

/** 별을 모을수록 자라는 친구. 저장하지 않고 별 개수에서 계산한다. */
export const BUDDY_STAGES = [
  { stars: 0, emoji: "🥚", name: "알" },
  { stars: 3, emoji: "🐣", name: "아기 병아리" },
  { stars: 15, emoji: "🐥", name: "병아리" },
  { stars: 45, emoji: "🐓", name: "수탉" },
  { stars: 90, emoji: "🐉", name: "용" },
];

export function buddyOf(progress) {
  const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
  const reached = BUDDY_STAGES.filter((s) => s.stars <= total);
  const stage = reached[reached.length - 1];
  const next = BUDDY_STAGES[BUDDY_STAGES.indexOf(stage) + 1] ?? null;
  const percent = next ? ((total - stage.stars) / (next.stars - stage.stars)) * 100 : 100;
  return { stage, next, left: next ? next.stars - total : 0, percent };
}

const MEMORY_PAIRS = 4;

const letterPair = (l) => ({ item: l.glyph, label: l.word, emoji: l.emoji });
const wordPair = (w) => ({ item: w.text, label: w.text, emoji: w.emoji });

function lessonPairs(target) {
  const { letters = [], words = [] } = target.content;
  return [...letters.map(letterPair), ...words.map(wordPair)];
}

/** 끝낸 레슨에서 짝 맞추기 카드를 고른다. 복습 중인 항목이 먼저 나온다. */
export function memoryPairs(progress, random = Math.random, count = MEMORY_PAIRS) {
  const done = LESSONS.filter((l) => l.id in progress.stars).flatMap(lessonPairs);
  const review = reviewItems(progress);
  const ordered = [
    ...done.filter((p) => review.includes(p.item)),
    ...shuffled(done, random),
    ...shuffled(CONSONANTS.map(letterPair), random),
  ];
  const picked = [];
  for (const pair of ordered) {
    if (picked.length === count) break;
    if (!picked.some((p) => p.label === pair.label || p.emoji === pair.emoji)) picked.push(pair);
  }
  return picked;
}

export function memoryCards(pairs, random = Math.random) {
  return shuffled(pairs.flatMap((p) => [
    { pair: p.item, face: p.label, picture: false },
    { pair: p.item, face: p.emoji, picture: true },
  ]), random);
}

/** 놀이에서 맞힌 항목도 복습 목록에서 한 번 차감한다. */
export function afterMemoryGame(progress, items) {
  const review = {};
  for (const [item, left] of Object.entries(progress.review)) {
    const remaining = items.includes(item) ? left - 1 : left;
    if (remaining > 0) review[item] = remaining;
  }
  return { ...progress, review };
}

const isCountMap = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(Number.isInteger);

/** 손상된 기록은 앱을 멈추는 대신 처음 상태로 돌아간다. */
export function decodeProgress(raw) {
  try {
    const json = JSON.parse(raw);
    if (!isCountMap(json.stars) || !isCountMap(json.review)) return emptyProgress();
    return { stars: json.stars, review: json.review, allOpen: json.allOpen === true };
  } catch {
    return emptyProgress();
  }
}

const BRUSH_CELLS = 4;

function dilate(source, size) {
  const result = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!source[y * size + x]) continue;
      const bottom = Math.min(y + BRUSH_CELLS, size - 1);
      const right = Math.min(x + BRUSH_CELLS, size - 1);
      for (let ny = Math.max(y - BRUSH_CELLS, 0); ny <= bottom; ny++) {
        for (let nx = Math.max(x - BRUSH_CELLS, 0); nx <= right; nx++) result[ny * size + nx] = 1;
      }
    }
  }
  return result;
}

function rasterize(stroke, size, target) {
  stroke.forEach(([x, y], index) => {
    const [px, py] = stroke[index - 1] ?? [x, y];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x - px), Math.abs(y - py)) * size));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const cellX = Math.floor((px + (x - px) * t) * size);
      const cellY = Math.floor((py + (y - py) * t) * size);
      if (cellX >= 0 && cellX < size && cellY >= 0 && cellY < size) target[cellY * size + cellX] = 1;
    }
  });
}

/** 0..1로 정규화한 획이 글자 모양을 얼마나 덮었는지 격자 단위로 잰다. */
export function scoreTrace(mask, size, strokes, level = LEVELS.BUD) {
  const drawn = new Uint8Array(size * size);
  strokes.forEach((stroke) => rasterize(stroke, size, drawn));
  const count = (cells) => cells.reduce((sum, cell) => sum + (cell ? 1 : 0), 0);
  const glyphCells = count(mask);
  const drawnCells = count(drawn);
  if (glyphCells === 0) return { coverage: 1, stray: 0, passes: true };
  if (drawnCells === 0) return { coverage: 0, stray: 0, passes: false };
  const brushed = dilate(drawn, size);
  const nearGlyph = dilate(mask, size);
  let covered = 0;
  let strayed = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] && brushed[i]) covered++;
    if (drawn[i] && !nearGlyph[i]) strayed++;
  }
  const coverage = covered / glyphCells;
  const stray = strayed / drawnCells;
  return { coverage, stray, passes: coverage >= level.coverage && stray <= level.stray };
}

import {
  AGES, AVATARS, COURSES, LESSONS, MAX_KIDS, MAX_NAME, afterLesson, callName, cleanName, decodeKids, levelOf, afterMemoryGame, buddyOf, compose, decodeProgress, decompose, emptyProgress, isUnlocked,
  lessonAfter, memoryCards, memoryPairs, newSession, nextLesson, planLesson, recordRight, recordWrong, reviewItems,
  scoreTrace, starsFor,
} from "./domain.js";
import {
  ATTEND_REWARDS, MISSION_ALL_BONUS, MISSION_REWARD, allMissionsGot, anyReady, attendView, badgesView, claimAllBonus, claimAttend, claimBadge,
  claimGiftBox, claimMission, decodeFun, emptyFun, giftBoxView, missionsView, recordFun, refreshFun,
} from "./fun.js";

/** 저장된 프로필에 화면용 값(색, 부르는 말, 반)을 붙인다. */
function decorate(kid) {
  const avatar = AVATARS.find((a) => a.id === kid.avatar) ?? AVATARS[0];
  return { ...kid, emoji: avatar.emoji, color: avatar.color, call: callName(kid.name), level: levelOf(kid.age) };
}
const PRAISES = ["잘했어요!", "맞았어요!", "딩동댕!", "멋져요!"];
const CELEBRATIONS = ["🌟", "🎉", "🎈", "🍀", "🎊"];
const CONFETTI_COLORS = ["#ffcd3c", "#52a8ff", "#ff7b8f", "#36c27a", "#b38cff"];
const CONFETTI_SMALL = 14;
const CONFETTI_BIG = 40;
const CONFETTI_MILLIS = 1500;
const CELEBRATE_MILLIS = 1000;
const CELEBRATE_WITH_ECHO_MILLIS = 2200;
const MASK_SIZE = 64;
const GLYPH_SCALE = 0.82;
const MAX_TRACE_ATTEMPTS = 3;
const FLIP_BACK_MILLIS = 900;
const GLYPH_FONT = '800 {size}px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

const root = document.getElementById("app");

const storage = {
  loadKids() {
    try {
      return decodeKids(localStorage.getItem("hangul_journey_kids") ?? "[]");
    } catch {
      return [];
    }
  },
  saveKids(kids) {
    try {
      localStorage.setItem("hangul_journey_kids", JSON.stringify(kids.map(({ id, name, age, avatar }) => ({ id, name, age, avatar }))));
    } catch {
      state.storageFailed = true;
    }
  },
  remove(id) {
    try {
      localStorage.removeItem(`hangul_journey_${id}`);
    } catch {
      // 지우지 못해도 프로필 목록에서 빠지면 다시 보이지 않는다.
    }
  },
  load(id) {
    try {
      const raw = localStorage.getItem(`hangul_journey_${id}`);
      return raw ? decodeProgress(raw) : emptyProgress();
    } catch {
      return emptyProgress();
    }
  },
  save(id, progress) {
    try {
      localStorage.setItem(`hangul_journey_${id}`, JSON.stringify(progress));
    } catch {
      state.storageFailed = true;
    }
  },
  // 오늘의 놀이(출석·할 일·선물 상자·특별 스티커) 기록. 아이마다 따로.
  loadFun(id) {
    try {
      return decodeFun(localStorage.getItem(`hangul_journey_fun_${id}`) ?? "{}");
    } catch {
      return emptyFun();
    }
  },
  saveFun(id, fun) {
    try {
      localStorage.setItem(`hangul_journey_fun_${id}`, JSON.stringify(fun));
    } catch {
      state.storageFailed = true;
    }
  },
  removeFun(id) {
    try {
      localStorage.removeItem(`hangul_journey_fun_${id}`);
    } catch {
      // 지우지 못해도 프로필이 없으면 쓰이지 않는다.
    }
  },
};

const savedKids = storage.loadKids().map(decorate);
const state = {
  screen: "profiles",
  kids: savedKids,
  child: savedKids[0] ?? null,
  editing: null,
  progress: Object.fromEntries(savedKids.map((c) => [c.id, storage.load(c.id)])),
  fun: Object.fromEntries(savedKids.map((c) => [c.id, storage.loadFun(c.id)])),
  session: null,
  result: null,
  gate: null,
  celebrating: false,
  storageFailed: false,
  speechAvailable: true,
};

const VOICES = window.HJ_VOICES ?? {};
/** 문장부호 뒤에서 나누고 끝 마침표를 뗀다. tools/voice_lines.mjs 의 splitSpeech 와 같다. */
// 뒤를 보는 정규식(lookbehind)은 Safari 16.4 미만에서 문법 오류라 쓰지 않는다.
const splitSpeech = (text) => text.replace(/([.!?])\s+/g, "$1\n").split("\n").map((part) => part.trim().replace(/\.$/, "")).filter(Boolean);
const VOICE_MS = window.HJ_VOICE_MS ?? {};
const speechMillis = (text) => splitSpeech(text).reduce((sum, part) => sum + (VOICE_MS[VOICES[part]] ?? 0), 0);

/** 미리 녹음한 사람 목소리를 이어서 재생한다. 녹음이 없는 말만 기기 음성 합성으로 읽는다. */
const speech = {
  voice: null,
  queue: [],
  current: null,
  // 오디오 요소 하나를 다시 쓴다. Safari 는 첫 터치에서 한 번 재생을 허락받은 요소만 계속 재생해 준다.
  player: typeof Audio === "function" ? new Audio() : null,
  unlocked: false,
  unlock() {
    if (this.unlocked || !this.player) return;
    this.unlocked = true;
    const p = this.player;
    p.muted = true;
    p.src = "audio/sfx/pop.mp3";
    p.play().then(() => { p.pause(); p.muted = false; }).catch(() => { p.muted = false; });
  },
  init() {
    if (Object.keys(VOICES).length) return;
    if (!("speechSynthesis" in window)) {
      state.speechAvailable = false;
      return;
    }
    const pick = () => {
      const voices = speechSynthesis.getVoices();
      this.voice = voices.find((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ko")) ?? null;
      const known = voices.length > 0;
      const available = !known || this.voice !== null;
      if (available !== state.speechAvailable) {
        state.speechAvailable = available;
        if (state.screen === "profiles") render();
      }
    };
    pick();
    speechSynthesis.addEventListener?.("voiceschanged", pick);
  },
  cancel() {
    this.queue = [];
    if (this.current) {
      this.current.onended = null;
      this.current.onerror = null;
      this.current.pause();
      this.current = null;
    }
    window.speechSynthesis?.cancel();
  },
  speak(text) {
    this.cancel();
    const parts = splitSpeech(text);
    if (parts.length && parts.every((part) => part in VOICES)) {
      this.queue = parts.map((part) => `audio/voices/${VOICES[part]}`);
      this.next();
      return;
    }
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ko-KR";
    utterance.rate = 0.85;
    if (this.voice) utterance.voice = this.voice;
    speechSynthesis.speak(utterance);
  },
  next() {
    const src = this.queue.shift();
    if (!src) return;
    const clip = this.player ?? new Audio();
    clip.muted = false;
    clip.src = src;
    this.current = clip;
    const go = () => {
      if (this.current === clip) this.next();
    };
    clip.onended = go;
    clip.onerror = go;
    clip.play().catch(() => { /* 첫 터치 전에는 브라우저가 소리를 막을 수 있다 */ });
  },
};

/** 효과음(audio/sfx). 같은 소리가 겹쳐도 끊기지 않도록 매번 새로 만든다. */
const sound = {
  volume: { right: 0.85, wrong: 0.8, fanfare: 0.8, pop: 0.7, sparkle: 0.8 },
  unlock() {
    speech.unlock();
  },
  play(name, rate = 1) {
    try {
      const clip = new Audio(`audio/sfx/${name}.mp3`);
      clip.volume = this.volume[name] ?? 0.7;
      clip.playbackRate = rate;
      clip.preservesPitch = false;
      clip.webkitPreservesPitch = false;
      clip.play().catch(() => {});
    } catch {
      // 소리가 나지 않아도 학습은 그대로 이어진다.
    }
  },
  // 연속으로 맞힐수록 소리가 조금씩 높아진다.
  right(streak) {
    this.play("right", 2 ** (Math.min(streak, 6) / 24));
  },
  wrong() {
    this.play("wrong");
  },
  fanfare() {
    this.play("fanfare");
  },
  pop() {
    this.play("pop");
  },
  sparkle() {
    this.play("sparkle");
  },
};

const pick = (items) => items[Math.floor(Math.random() * items.length)];

function confetti(count) {
  const pieces = Array.from({ length: count }, () => el("i", {
    style: `left:${Math.random() * 100}%;background:${pick(CONFETTI_COLORS)};animation-delay:${Math.random() * 0.25}s;--drift:${(Math.random() - 0.5) * 140}px`,
  }));
  const layer = el("div", { class: "confetti", "aria-hidden": "true" }, ...pieces);
  root.append(layer);
  setTimeout(() => layer.remove(), CONFETTI_MILLIS);
}

function replay(node, animation) {
  node.classList.remove(animation);
  void node.offsetWidth;
  node.classList.add(animation);
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "style") node.style.cssText = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "disabled") node.disabled = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}

const button = (props, ...children) => el("button", { type: "button", ...props }, ...children);
const progressOf = (kid) => state.progress[kid.id] ?? emptyProgress();
const childProgress = () => progressOf(state.child);

function updateProgress(child, progress) {
  state.progress[child.id] = progress;
  storage.save(child.id, progress);
}

// ── 오늘의 놀이: 기록 읽기·쓰기와 이벤트 세기
const now = () => Date.now();
/** 날이 바뀌었으면 오늘 할 일을 새로 고른 기록(저장까지). */
function funOf(kid) {
  const before = state.fun[kid.id] ?? emptyFun();
  const fresh = refreshFun(before, now(), kid.id, Object.keys(progressOf(kid).stars).length > 0);
  if (JSON.stringify(fresh) !== JSON.stringify(before)) updateFun(kid, fresh);
  return fresh;
}
function updateFun(kid, fun) {
  state.fun[kid.id] = fun;
  storage.saveFun(kid.id, fun);
}
/** 할 일 이벤트를 센다(lesson, right, perfect, memory, album, buddy). */
function track(ev, n = 1) {
  if (!state.child) return;
  updateFun(state.child, recordFun(funOf(state.child), ev, n));
}
/** 반짝 별(출석·할 일·선물·특별 스티커 보상)도 레슨 별과 함께 친구를 키운다. */
function buddyFor(kid) {
  const progress = progressOf(kid);
  const bonus = (state.fun[kid.id] ?? emptyFun()).bonus;
  return buddyOf({ ...progress, stars: { ...progress.stars, "~bonus": bonus } });
}
const grownOf = (kid) => buddyFor(kid).next === null;

function go(screen) {
  state.screen = screen;
  render();
}

function back() {
  state.session = null;
  state.celebrating = false;
  speech.cancel();
  if (state.screen === "kidform") {
    go(state.editing ? "parent" : "profiles");
    return;
  }
  go(["journey", "gate", "parent", "profiles"].includes(state.screen) ? "profiles" : "journey");
}

const stars = (count, cls = "") =>
  el("div", { class: `stars ${cls}`, "aria-label": `별 ${count}개` },
    ...[0, 1, 2].map((i) => el("span", { class: i < count ? "star on" : "star" }, "★")));

const header = (title, ...trailing) =>
  el("header", { class: "header" },
    button({ class: "back", onclick: back, "aria-label": "뒤로", "data-test": "back" }, "‹"),
    el("h1", {}, title),
    ...trailing);

const speakButton = (text) =>
  button({ class: "speak", onclick: () => speech.speak(text), "aria-label": "다시 듣기", "data-test": "speak" }, "🔊");

function answerButton(text, test, onPick, large = true) {
  const node = button({ class: large ? "answer large" : "answer", "data-test": test }, text);
  node.addEventListener("click", () => onPick(node));
  return node;
}

function selectKid(kid) {
  state.child = kid;
  // iPadOS는 첫 음성을 사용자 터치 안에서 시작해야 이후 재생을 허용한다.
  speech.speak("출발! 한글 여행을 떠나요!");
  sound.unlock();
  go("journey");
}

const avatarBadge = (emoji, color, cls = "") =>
  el("span", { class: `avatar ${cls}`, style: `--accent:${color}` }, emoji);

function profilesView() {
  const cards = state.kids.map((kid) => {
    const progress = progressOf(kid);
    return button({ class: "kid-card candy", style: `--accent:${kid.color}`, "data-test": `child_${kid.id}`, onclick: () => selectKid(kid) },
      avatarBadge(kid.emoji, kid.color),
      el("strong", {}, kid.name),
      el("small", {}, `${kid.level.emoji} ${kid.level.label} · ${kid.age}살`),
      el("small", {}, `⭐ ${Object.keys(progress.stars).length} / ${LESSONS.length}`));
  });
  if (state.kids.length < MAX_KIDS) {
    cards.push(button({ class: "kid-card add candy", "data-test": "add_kid", onclick: () => openKidForm(null) },
      el("span", { class: "plus" }, "+"),
      el("strong", {}, "아이 추가")));
  }
  return el("main", { class: "center" },
    el("div", { class: "mascot bob" }, "🐣"),
    el("h1", { class: "title" }, "꼬마 한글 여행"),
    el("p", { class: "subtitle" }, state.kids.length ? "오늘은 누가 떠날까요?" : "반가워요! 함께 떠날 아이를 등록해 주세요"),
    el("div", { class: cards.length === 1 ? "kid-grid single" : "kid-grid" }, ...cards),
    state.speechAvailable ? null : el("p", { class: "warning" }, "이 기기에서 한국어 음성을 찾지 못했어요. 설정의 손쉬운 사용 > 읽기 및 말하기 > 음성에서 한국어를 받아 주세요."),
    button({ class: "chip candy small", "data-test": "parent", onclick: openGate }, "🔒 보호자"));
}

function openKidForm(kid) {
  if (!kid && state.kids.length >= MAX_KIDS) return;
  state.editing = kid;
  go("kidform");
}

function kidFormView() {
  const editing = state.editing;
  const taken = new Set(state.kids.filter((k) => k.id !== editing?.id).map((k) => k.avatar));
  const form = {
    name: editing?.name ?? "",
    age: editing?.age ?? null,
    avatar: editing?.avatar ?? (AVATARS.find((a) => !taken.has(a.id)) ?? AVATARS[0]).id,
  };
  const color = () => AVATARS.find((a) => a.id === form.avatar).color;
  const badge = avatarBadge("", color(), "big");
  const input = el("input", {
    class: "name-input", maxlength: String(MAX_NAME), placeholder: "예: 하늘", autocomplete: "off", "data-test": "kid_name", "aria-label": "이름",
  });
  input.value = form.name;
  const summary = el("p", { class: "note center-text", "data-test": "level_summary" });
  const save = button({ class: "kid wide candy", "data-test": "kid_save" }, editing ? "저장" : "출발!");
  const ages = el("div", { class: "age-grid" });
  const avatars = el("div", { class: "avatar-grid" });

  function refresh() {
    const accent = color();
    badge.textContent = AVATARS.find((a) => a.id === form.avatar).emoji;
    badge.style.setProperty("--accent", accent);
    input.style.setProperty("--accent", accent);
    const level = form.age ? levelOf(form.age) : null;
    summary.textContent = level ? `${level.emoji} ${level.label} (${level.ages})\n${level.summary}` : "";
    [...ages.children].forEach((node) => {
      const on = Number(node.dataset.age) === form.age;
      node.classList.toggle("on", on);
      node.style.setProperty("--accent", accent);
    });
    [...avatars.children].forEach((node) => node.classList.toggle("on", node.dataset.avatar === form.avatar));
    const ready = cleanName(input.value) !== "" && form.age !== null;
    save.disabled = !ready;
    save.style.setProperty("--accent", ready ? "var(--leaf)" : "var(--locked)");
  }

  AGES.forEach((age) => ages.append(button({
    class: "age candy", "data-age": String(age), "data-test": `age_${age}`,
    onclick() {
      form.age = age;
      input.blur();
      refresh();
    },
  }, age === AGES[AGES.length - 1] ? `${age}살+` : `${age}살`)));
  AVATARS.forEach((a) => avatars.append(button({
    class: "avatar-pick candy", "data-avatar": a.id, "data-test": `avatar_${a.id}`, style: `--accent:${a.color}`,
    onclick() {
      form.avatar = a.id;
      refresh();
    },
  }, a.emoji)));
  input.addEventListener("input", refresh);
  save.addEventListener("click", () => saveKid(input.value, form.age, form.avatar, editing));
  refresh();

  return el("div", { class: "screen" },
    header(editing ? "아이 정보 고치기" : "아이 등록"),
    el("main", { class: "scroll form" },
      badge,
      el("h3", { class: "label" }, "이름"), input,
      el("h3", { class: "label" }, "나이"), ages, summary,
      el("h3", { class: "label" }, "동물 친구"), avatars,
      save));
}

function saveKid(rawName, age, avatar, editing) {
  const name = cleanName(rawName);
  if (!name || !AGES.includes(age)) return;
  if (editing) {
    state.kids = state.kids.map((k) => (k.id === editing.id ? decorate({ id: k.id, name, age, avatar }) : k));
    if (state.child?.id === editing.id) state.child = state.kids.find((k) => k.id === editing.id);
    storage.saveKids(state.kids);
    state.editing = null;
    go("parent");
    return;
  }
  if (state.kids.length >= MAX_KIDS) return;
  let id;
  do id = `k${Math.floor(Math.random() * 9e9 + 1e9)}`; while (state.kids.some((k) => k.id === id));
  const kid = decorate({ id, name, age, avatar });
  state.kids = [...state.kids, kid];
  state.progress[id] = emptyProgress();
  storage.saveKids(state.kids);
  selectKid(kid);
}

function deleteKid(kid) {
  state.kids = state.kids.filter((k) => k.id !== kid.id);
  delete state.progress[kid.id];
  delete state.fun[kid.id];
  storage.saveKids(state.kids);
  storage.remove(kid.id);
  storage.removeFun(kid.id);
  if (state.child?.id === kid.id) state.child = state.kids[0] ?? null;
}

function buddyBand(buddy) {
  const face = el("span", { class: "buddy-face" }, buddy.stage.emoji);
  const hello = buddy.next ? `별을 ${buddy.left}개 더 모으면 내가 자라!` : "네 덕분에 다 자랐어! 고마워!";
  return button({
    class: "buddy",
    "data-test": "buddy",
    onclick() {
      replay(face, "hop");
      speech.speak(`안녕! ${hello}`);
      sound.sparkle();
      track("buddy");
    },
  },
  face,
  el("span", { class: "buddy-info" },
    el("strong", {}, `내 친구 ${buddy.stage.name}`),
    el("span", { class: "progress" }, el("span", { style: `width:${buddy.percent}%;background:${state.child.color}` })),
    el("small", {}, buddy.next ? `별 ${buddy.left}개 더 모으면 자라요` : "다 자랐어요!")));
}

function journeyView() {
  const progress = childProgress();
  const next = nextLesson(progress);
  const buddy = buddyFor(state.child);
  let position = 0;
  const sections = COURSES.map((course) => el("section", {},
    el("h2", { class: "course-pill", style: `--accent:${state.child.color}` }, course.title),
    ...course.lessons.map((lesson) => {
      const unlocked = isUnlocked(progress, lesson, state.child.level);
      const earned = progress.stars[lesson.id] ?? 0;
      const place = ["left", "middle", "right", "middle"][position++ % 4];
      const circle = ["stop-circle", unlocked ? "" : "locked", lesson === next ? "next" : "", earned ? "done" : ""].join(" ");
      return el("div", { class: `stop ${place}` },
        button({
          class: "stop-button",
          disabled: !unlocked,
          "data-test": `lesson_${lesson.id}`,
          "data-next": lesson === next ? "true" : "false",
          style: `--accent:${state.child.color}`,
          onclick: () => startLesson(lesson),
        },
        el("span", { class: circle }, unlocked ? lesson.sticker : "🔒",
          lesson === next ? el("span", { class: "stop-buddy" }, buddy.stage.emoji) : null),
        el("span", { class: "stop-title" }, lesson.title),
        earned ? stars(earned, "small") : null));
    })));
  return el("div", { class: "screen" },
    header(`${state.child.emoji} ${state.child.name}의 여행`,
      button({ class: "chip candy small", "aria-label": "짝 맞추기", "data-test": "memory", onclick: () => go("memory") }, "🃏"),
      button({ class: "chip candy small", "data-test": "stickers", onclick: openAlbum }, `🎁 ${Object.keys(progress.stars).length}`)),
    buddyBand(buddy),
    todayBand(),
    el("main", { class: "scroll journey" }, ...sections));
}

function startLesson(lesson) {
  const progress = childProgress();
  if (!isUnlocked(progress, lesson, state.child.level)) return;
  state.session = newSession(lesson, planLesson(lesson, reviewItems(progress), Math.random, state.child.level));
  state.celebrating = false;
  go("lesson");
}

function onCorrect(echo = null) {
  if (state.celebrating) return;
  state.celebrating = true;
  const session = state.session;
  if (session.questions[session.index]?.type !== "intro") track("right");
  const cheer = recordRight(session);
  const praise = cheer ? "정말 잘한다! 최고야!" : pick(PRAISES);
  speech.speak(echo ? `${echo}. ${praise}` : praise);
  sound.right(session.streak);
  confetti(cheer ? CONFETTI_BIG : CONFETTI_SMALL);
  root.append(el("div", { class: "celebrate", "aria-hidden": "true" }, pick(CELEBRATIONS)));
  setTimeout(() => {
    if (state.session !== session) return;
    state.celebrating = false;
    nextQuestion();
  }, Math.max(echo || cheer ? CELEBRATE_WITH_ECHO_MILLIS : CELEBRATE_MILLIS, speechMillis(echo ? `${echo}. ${praise}` : praise) + 350));
}

function onWrong(node) {
  recordWrong(state.session);
  speech.speak("다시 해 볼까요?");
  sound.wrong();
  replay(node, "shake");
  root.querySelector(".streak")?.remove();
}

function nextQuestion() {
  const session = state.session;
  if (session.index < session.questions.length - 1) {
    session.index += 1;
    render();
    return;
  }
  const before = buddyFor(state.child).stage;
  updateProgress(state.child, afterLesson(childProgress(), session));
  const after = buddyFor(state.child).stage;
  track("lesson");
  if (starsFor(session) >= 3) track("perfect");
  state.result = {
    lesson: session.lesson,
    stars: starsFor(session),
    next: lessonAfter(session.lesson.id),
    grew: after === before ? null : after,
    opened: false,
  };
  state.session = null;
  go("result");
}

const prompt = (text) => el("h2", { class: "prompt" }, text);

function introView(question) {
  const { letter } = question;
  return [
    el("div", { class: letter.glyph.length > 1 ? "big-glyph long" : "big-glyph", style: `color:${state.child.color}` }, letter.glyph),
    el("div", { class: "letter-sound" }, letter.sound),
    el("div", { class: "emoji" }, letter.emoji),
    el("div", { class: "letter-word" }, letter.word),
    el("div", { class: "row" },
      speakButton(question.speech),
      button({ class: "kid leaf", "data-test": "understood", onclick: () => onCorrect() }, "알았어요")),
  ];
}

function choicesView(options, answer, echo = null, large = true) {
  return el("div", { class: "choices" }, ...options.map((choice) =>
    answerButton(choice, `choice_${choice}`, (node) => {
      if (choice === answer) {
        onCorrect(echo);
      } else {
        node.disabled = true;
        onWrong(node);
      }
    }, large)));
}

function listenView(question) {
  return [prompt("소리를 듣고 찾아요"), speakButton(question.speech), choicesView(question.choices, question.answer)];
}

function pictureView(question) {
  return [
    prompt("이건 뭘까요?"),
    el("div", { class: "emoji huge" }, question.word.emoji),
    choicesView(question.choices, question.word.text, question.word.text, false),
  ];
}

function readView(question) {
  return [
    prompt(question.speech),
    el("div", { class: "emoji" }, question.emoji),
    el("div", { class: "read-text", style: `color:${state.child.color}` }, question.text),
    choicesView(question.choices, question.sound, question.text),
  ];
}

function pageView(question) {
  return [
    el("div", { class: "emoji huge" }, question.page.emoji),
    el("p", { class: "story-text" }, question.page.text),
    el("div", { class: "row" },
      speakButton(question.speech),
      button({ class: "kid leaf", "data-test": "next_page", onclick: nextQuestion }, "다음")),
  ];
}

function quizView(question) {
  return [
    prompt(question.prompt),
    speakButton(question.speech),
    choicesView(question.choices, question.answer, null, false),
  ];
}

function buildView(question) {
  const parts = decompose(question.target);
  const steps = [
    { label: "첫소리", answer: parts.cho, options: question.choOptions },
    { label: "가운데 소리", answer: parts.jung, options: question.jungOptions },
  ];
  if (question.jongOptions.length) steps.push({ label: "받침", answer: parts.jong, options: question.jongOptions });

  const preview = el("div", { class: "build-preview", style: `color:${state.child.color}` }, "?");
  const label = el("h3", { class: "step-label" });
  const options = el("div", { class: "options" });

  function showStep(done) {
    preview.textContent = [null, parts.cho, compose(parts.cho, parts.jung), question.target][done] ?? "?";
    const step = steps[done];
    if (!step) return;
    label.textContent = step.label;
    options.replaceChildren(...step.options.map((option) =>
      answerButton(option, `part_${option}`, (node) => {
        if (option === step.answer) {
          showStep(done + 1);
          if (done + 1 === steps.length) {
            options.replaceChildren();
            label.textContent = "";
            onCorrect();
          }
        } else {
          node.disabled = true;
          onWrong(node);
        }
      })));
  }
  showStep(0);

  return [
    prompt("글자를 만들어요"),
    el("div", { class: "row" }, speakButton(question.speech), el("span", { class: "build-target" }, question.target)),
    preview, label, options,
  ];
}

function orderView(question) {
  let placed = 0;
  const slots = question.tokens.map(() => el("div", { class: "slot" }));
  const highlight = () => slots.forEach((slot, index) => slot.classList.toggle("current", index === placed));
  highlight();
  const pool = el("div", { class: "pool" }, ...question.pool.map((token) =>
    answerButton(token, `token_${token}`, (node) => {
      if (token === question.tokens[placed]) {
        slots[placed].textContent = token;
        placed += 1;
        highlight();
        node.remove();
        if (placed === question.tokens.length) onCorrect(question.speech);
      } else {
        onWrong(node);
      }
    }, false)));
  return [
    prompt("순서대로 눌러요"),
    el("div", { class: "emoji" }, question.emoji),
    speakButton(question.speech),
    el("div", { class: "slots", style: `--accent:${state.child.color}` }, ...slots),
    pool,
  ];
}

function drawGlyph(context, text, side) {
  context.font = GLYPH_FONT.replace("{size}", String(side * GLYPH_SCALE));
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, side / 2, side / 2);
}

function glyphMask(text) {
  const canvas = document.createElement("canvas");
  canvas.width = MASK_SIZE;
  canvas.height = MASK_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  drawGlyph(context, text, MASK_SIZE);
  const { data } = context.getImageData(0, 0, MASK_SIZE, MASK_SIZE);
  const mask = new Uint8Array(MASK_SIZE * MASK_SIZE);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3] > 128 ? 1 : 0;
  return mask;
}

function traceView(question) {
  const heading = prompt("글자 위를 손가락으로 따라 써요");
  const canvas = el("canvas", { class: "trace", "data-test": "trace_canvas" });
  const mask = glyphMask(question.target);
  const strokes = [];
  let current = null;
  let attempts = 0;

  function resize() {
    const side = canvas.clientWidth;
    if (!side) return;
    // 아이패드처럼 페이지를 키워 보여 줄 때도 또렷하게 그리도록 확대 배율을 곱한다.
    const ratio = (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1);
    canvas.width = side * ratio;
    canvas.height = side * ratio;
    draw();
  }

  function draw() {
    const context = canvas.getContext("2d");
    const side = canvas.width;
    context.clearRect(0, 0, side, side);
    context.fillStyle = "#E4DCCB";
    drawGlyph(context, question.target, side);
    context.strokeStyle = state.child.color;
    context.lineWidth = side * 0.06;
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const stroke of current ? [...strokes, current] : strokes) {
      context.beginPath();
      stroke.forEach(([x, y], index) => context[index ? "lineTo" : "moveTo"](x * side, y * side));
      if (stroke.length === 1) context.lineTo(stroke[0][0] * side, stroke[0][1] * side);
      context.stroke();
    }
  }

  const point = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
  };
  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    current = [point(event)];
    draw();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!current) return;
    current.push(point(event));
    draw();
  });
  const finish = () => {
    if (current) strokes.push(current);
    current = null;
    draw();
  };
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
  requestAnimationFrame(resize);

  return [
    heading,
    canvas,
    el("div", { class: "row trace-actions" },
      speakButton(question.speech),
      button({
        class: "kid muted",
        "data-test": "trace_clear",
        onclick() {
          strokes.length = 0;
          draw();
        },
      }, "지우기"),
      button({
        class: "kid leaf",
        "data-test": "trace_done",
        onclick() {
          attempts += 1;
          // 따라 쓰기는 틀림으로 세지 않고, 세 번째에는 통과시킨다.
          if (scoreTrace(mask, MASK_SIZE, strokes, state.child.level).passes || attempts >= MAX_TRACE_ATTEMPTS) {
            onCorrect();
          } else {
            heading.textContent = "조금 더 따라 써 볼까요?";
            speech.speak(heading.textContent);
            strokes.length = 0;
            draw();
          }
        },
      }, "다 썼어요")),
  ];
}

const QUESTION_VIEWS = {
  intro: introView, listen: listenView, picture: pictureView, build: buildView, order: orderView, trace: traceView,
  read: readView, page: pageView, quiz: quizView,
};

function lessonView() {
  const session = state.session;
  const question = session.questions[session.index];
  speech.speak(question.speech);
  const percent = (session.index / session.questions.length) * 100;
  return el("div", { class: "screen" },
    el("header", { class: "header" },
      button({ class: "back", onclick: back, "aria-label": "뒤로", "data-test": "back" }, "‹"),
      el("div", { class: "progress" }, el("div", { style: `width:${percent}%;background:${state.child.color}` })),
      session.streak >= 2 ? el("span", { class: "streak" }, `🔥 ${session.streak}`) : null),
    el("main", { class: "scroll lesson" }, ...QUESTION_VIEWS[question.type](question)));
}

function openGift() {
  state.result.opened = true;
  sound.fanfare();
  render();
  confetti(CONFETTI_BIG);
}

function giftView() {
  speech.speak("선물이 왔어요! 눌러 보세요.");
  return el("main", { class: "center" },
    el("h1", { class: "title" }, "선물이 왔어요!"),
    stars(state.result.stars, "large"),
    button({ class: "gift", "aria-label": "선물 열기", "data-test": "open_gift", onclick: openGift }, "🎁"),
    el("p", { class: "subtitle" }, "눌러 보세요"));
}

function resultView() {
  if (!state.result.opened) return giftView();
  const { lesson, next, grew } = state.result;
  speech.speak(`참 잘했어요! 스티커를 받았어요.${grew ? " 친구도 자랐어요!" : ""}`);
  return el("main", { class: "center" },
    el("h1", { class: "title" }, "참 잘했어요!"),
    stars(state.result.stars, "large"),
    el("div", { class: "emoji huge pop" }, lesson.sticker),
    el("p", { class: "subtitle" }, `${lesson.title} 스티커를 받았어요`),
    grew ? el("p", { class: "grew", "data-test": "buddy_grew" }, el("span", { class: "pop" }, grew.emoji), ` 친구가 자랐어요! 이제 ${grew.name}`) : null,
    state.storageFailed ? el("p", { class: "warning" }, "기록을 저장하지 못했어요. 저장 공간이나 개인정보 보호 브라우징을 확인해 주세요.") : null,
    next ? button({ class: "kid wide", style: `background:${state.child.color}`, "data-test": "next_lesson", onclick: () => startLesson(next) }, "다음으로 가기") : null,
    button({ class: "outline wide", "data-test": "to_journey", onclick: back }, "여행 지도로"));
}

function stickersView() {
  const earned = childProgress().stars;
  return el("div", { class: "screen" },
    header(`${state.child.name}의 스티커`),
    el("main", { class: "scroll album" }, ...COURSES.map((course) => {
      const owned = course.lessons.filter((lesson) => lesson.id in earned).length;
      return el("section", {},
        el("h2", {}, course.title, " ", el("small", {}, `${owned} / ${course.lessons.length}`)),
        el("div", { class: "sticker-grid" }, ...course.lessons.map((lesson) => {
          const has = lesson.id in earned;
          return el("div", { class: "sticker-cell" },
            el("div", { class: has ? "sticker owned" : "sticker" }, has ? lesson.sticker : "?"),
            has ? el("span", { class: "sticker-name" }, lesson.title) : null);
        })));
    }), badgeSection()));
}

function memoryView() {
  const progress = childProgress();
  const pairs = memoryPairs(progress, Math.random, state.child.level.memory);
  const cards = memoryCards(pairs);
  const child = state.child;
  const found = new Set();
  const heading = prompt("같은 짝을 찾아요");
  let opened = [];

  const finish = () => {
    updateProgress(child, afterMemoryGame(childProgress(), pairs.map((p) => p.item)));
    track("memory");
    heading.textContent = "다 찾았어요!";
    speech.speak(heading.textContent);
    sound.fanfare();
    confetti(CONFETTI_BIG);
    board.after(button({ class: "kid wide", style: `background:${child.color}`, "data-test": "memory_again", onclick: render }, "한 번 더"));
  };

  const board = el("div", { class: pairs.length > 4 ? "memory many" : "memory" }, ...cards.map((card) => {
    const node = button({ class: "memory-card", "data-test": `card_${card.face}` }, "?");
    const show = (visible) => {
      node.textContent = visible ? card.face : "?";
      node.classList.toggle("open", visible);
      node.classList.toggle("picture", visible && card.picture);
    };
    node.addEventListener("click", () => {
      if (opened.length === 2 || found.has(card.pair) || opened.some((o) => o.node === node)) return;
      show(true);
      sound.pop();
      opened.push({ node, card, show });
      if (!card.picture) speech.speak(card.face);
      if (opened.length < 2) return;
      const [first, second] = opened;
      if (first.card.pair === second.card.pair) {
        found.add(card.pair);
        opened = [];
        if (found.size === pairs.length) finish();
        else sound.right(found.size);
      } else {
        setTimeout(() => {
          first.show(false);
          second.show(false);
          opened = [];
        }, FLIP_BACK_MILLIS);
      }
    });
    return node;
  }));

  return el("div", { class: "screen" },
    header("짝 맞추기"),
    el("main", { class: "scroll lesson" }, heading, board));
}


// ── 오늘의 놀이 화면: 출석 도장 · 오늘 할 일 3개 · 선물 상자 · 특별 스티커로 가기
// 아이용: 광고·알림·공유·서버 전송 없음. 말은 이미 녹음된 칭찬만 쓴다(새 녹음이 필요 없게).
const BADGE_TOTAL = badgesView(emptyFun(), emptyProgress(), false).length;
const REWARD_CHEERS = ["참 잘했어요!", "멋져요!", "딩동댕!", "최고야!"];

function todayBand() {
  const kid = state.child;
  const fun = funOf(kid);
  const ready = anyReady(fun, progressOf(kid), grownOf(kid), now());
  return button({ class: ready ? "today-band candy ready" : "today-band candy", style: `--accent:${kid.color}`, "data-test": "today", onclick: () => go("today") },
    el("span", { class: "today-icon" }, "🎈"),
    el("strong", {}, "오늘의 놀이"),
    el("span", { class: "today-stars", "aria-label": `반짝 별 ${fun.bonus}개` }, `⭐ ${fun.bonus}`),
    ready ? el("i", { class: "today-dot", "aria-label": "받을 선물이 있어요" }) : null);
}

/** 보상을 받았을 때: 효과음·꽃가루·칭찬 + '⭐ +n' 이 떠오른다. 친구가 자라면 함께 알려 준다. */
function rewardFx(amount, grewFrom) {
  const grew = grewFrom && buddyFor(state.child).stage !== grewFrom ? buddyFor(state.child).stage : null;
  sound.fanfare();
  confetti(amount >= 2 ? CONFETTI_BIG : CONFETTI_SMALL);
  speech.speak(grew ? "참 잘했어요! 친구도 자랐어요!" : pick(REWARD_CHEERS));
  const toast = el("div", { class: "fun-toast pop", "data-test": "fun_toast" }, `⭐ +${amount}`, grew ? el("small", {}, ` ${grew.emoji} 친구가 자랐어요!`) : null);
  root.append(toast);
  setTimeout(() => toast.remove(), 1600);
}

function claimWith(fn) {
  const kid = state.child;
  const before = buddyFor(kid).stage;
  const result = fn(funOf(kid));
  if (!result) return;
  updateFun(kid, result.fun);
  render();
  rewardFx(result.amount, before);
}

function attendSection(fun, t) {
  const att = attendView(fun, t);
  const cells = ATTEND_REWARDS.map((amount, i) => {
    const day = i + 1;
    const got = day <= att.filled;
    const cls = ["stamp", day === 7 ? "big" : "", got ? "got" : "", day === att.slot ? "now" : ""].filter(Boolean).join(" ");
    return el("div", { class: cls, style: `--accent:${state.child.color}` },
      el("small", {}, `${day}일`),
      got ? el("span", { class: "stamp-mark" }, state.child.emoji) : el("b", {}, `⭐${amount}`));
  });
  return el("section", { class: "fun-card" },
    el("h2", {}, "📅 출석 도장"),
    el("div", { class: "stamps" }, ...cells),
    att.claimable
      ? button({ class: "kid wide candy", style: `--accent:${state.child.color}`, "data-test": "attend_claim", onclick: () => claimWith((f) => claimAttend(f, now())) }, "도장 찍기")
      : el("p", { class: "fun-note" }, "오늘 도장을 찍었어요. 내일 또 만나요!"));
}

function missionSection(fun, t) {
  const rows = missionsView(fun).map((m) => el("div", { class: m.got ? "mission got" : "mission", "data-test": `mission_${m.id}` },
    el("span", { class: "mission-emoji" }, m.emoji),
    el("span", { class: "mission-info" },
      el("strong", {}, m.text),
      el("span", { class: "progress" }, el("span", { style: `width:${(m.have / m.need) * 100}%;background:${state.child.color}` }))),
    m.got
      ? el("span", { class: "mission-done", "aria-label": "받았어요" }, "✔")
      : m.done
        ? button({ class: "mission-claim candy", style: "--accent:var(--sun)", "data-test": `mission_claim_${m.id}`, onclick: () => claimWith((f) => claimMission(f, m.id, now())) }, `⭐${MISSION_REWARD} 받기`)
        : el("span", { class: "mission-count" }, `${m.have}/${m.need}`)));
  const allGot = allMissionsGot(fun);
  const bonus = fun.mis.all
    ? el("p", { class: "fun-note" }, `🎉 오늘 할 일을 다 했어요! ⭐${MISSION_ALL_BONUS} 받았어요`)
    : allGot
      ? button({ class: "kid wide candy", style: "--accent:var(--leaf)", "data-test": "mission_bonus", onclick: () => claimWith((f) => claimAllBonus(f, now())) }, `셋 다 했어요! ⭐${MISSION_ALL_BONUS} 더 받기`)
      : el("p", { class: "fun-note" }, `셋 다 하면 ⭐${MISSION_ALL_BONUS} 더!`);
  void t;
  return el("section", { class: "fun-card" }, el("h2", {}, "🎯 오늘 할 일"), ...rows, bonus);
}

function giftSection(fun, t) {
  const g = giftBoxView(fun, t);
  return el("section", { class: "fun-card gift-card" },
    el("h2", {}, "🎁 선물 상자"),
    el("div", { class: "giftbox-row" },
      button({ class: g.ready ? "giftbox ready" : "giftbox", disabled: !g.ready, "aria-label": "선물 상자 열기", "data-test": "gift_open", onclick: () => claimWith((f) => claimGiftBox(f, now())) }, "🎁"),
      el("span", { class: "giftbox-info" },
        el("strong", {}, g.full ? "가득 찼어요!" : g.ready ? `⭐ ${g.amount}개가 들어 있어요` : "선물이 모이고 있어요"),
        el("span", { class: "progress" }, el("span", { style: `width:${Math.max(4, g.percent)}%;background:var(--sun)` })),
        el("small", {}, g.ready ? "상자를 눌러 열어요" : "조금 뒤에 다시 와요"))));
}

function todayView() {
  const kid = state.child;
  const fun = funOf(kid);
  const t = now();
  const got = fun.badges.length;
  return el("div", { class: "screen" },
    header("오늘의 놀이", el("span", { class: "today-stars big", "data-test": "fun_stars" }, `⭐ ${fun.bonus}`)),
    el("main", { class: "scroll today" },
      attendSection(fun, t),
      missionSection(fun, t),
      giftSection(fun, t),
      button({ class: "outline wide badge-link", "data-test": "badges", onclick: openAlbum }, `🏅 특별 스티커 ${got} / ${BADGE_TOTAL}`)));
}

function openAlbum() {
  track("album");
  go("stickers");
}

function badgeSection() {
  const kid = state.child;
  const list = badgesView(funOf(kid), progressOf(kid), grownOf(kid));
  return el("section", { "data-test": "badge_album" },
    el("h2", {}, "🏅 특별 스티커 ", el("small", {}, `${list.filter((b) => b.got).length} / ${list.length}`)),
    el("div", { class: "sticker-grid" }, ...list.map((b) => {
      if (b.done && !b.got) {
        return button({ class: "sticker-cell", "data-test": `badge_${b.id}`, onclick: () => claimWith((f) => claimBadge(f, b.id, progressOf(kid), grownOf(kid))) },
          el("div", { class: "sticker ready" }, b.emoji),
          el("span", { class: "sticker-name ready" }, `눌러서 ⭐${b.reward}`));
      }
      return el("div", { class: "sticker-cell", "data-test": `badge_${b.id}` },
        el("div", { class: b.got ? "sticker owned" : "sticker" }, b.got ? b.emoji : "?"),
        el("span", { class: "sticker-name" }, b.got ? b.name : `${b.name} ${b.have}/${b.need}`));
    })));
}

function openGate() {
  newGate();
  go("gate");
}

function newGate() {
  const digit = () => 6 + Math.floor(Math.random() * 4);
  state.gate = { a: digit(), b: digit() };
}

function gateView() {
  const failed = state.gateFailed;
  state.gateFailed = false;
  const input = el("input", { class: "gate-input", inputmode: "numeric", maxlength: "3", autocomplete: "off", "data-test": "gate_input", "aria-label": "답" });
  const submit = () => {
    if (Number(input.value) === state.gate.a * state.gate.b) {
      go("parent");
    } else {
      newGate();
      state.gateFailed = true;
      render();
    }
  };
  return el("div", { class: "screen" },
    header("보호자 확인"),
    el("main", { class: "scroll gate" },
      el("p", { class: "subtitle" }, "보호자만 풀어 주세요"),
      el("h1", { class: "title" }, `${state.gate.a} × ${state.gate.b} = ?`),
      input,
      failed ? el("p", { class: "warning" }, "다시 입력해 주세요") : null,
      button({ class: "kid wide", style: "background:var(--sky)", "data-test": "gate_submit", onclick: submit }, "확인")));
}

function confirm(title, text, action, test) {
  const dialog = el("div", { class: "dialog-back" },
    el("div", { class: "dialog", role: "dialog" },
      el("h2", {}, title),
      el("p", {}, text),
      el("div", { class: "row" },
        button({ class: "link", onclick: () => dialog.remove() }, "취소"),
        button({
          class: "link danger",
          "data-test": test,
          onclick() {
            action();
            render();
          },
        }, "확인"))));
  root.append(dialog);
}

function parentView() {
  const reports = state.kids.map((kid) => {
    const progress = progressOf(kid);
    const review = reviewItems(progress);
    const total = Object.values(progress.stars).reduce((a, b) => a + b, 0);
    const toggle = el("input", { type: "checkbox", role: "switch", "data-test": `all_open_${kid.id}` });
    toggle.checked = progress.allOpen;
    toggle.addEventListener("change", () => updateProgress(kid, { ...progressOf(kid), allOpen: toggle.checked }));
    return el("section", { class: "report" },
      el("div", { class: "report-head" },
        avatarBadge(kid.emoji, kid.color, "small"),
        el("div", {}, el("h2", { style: `color:${kid.color}` }, kid.name), el("p", { class: "note" }, `${kid.age}살 · ${kid.level.emoji} ${kid.level.label}`)),
        button({ class: "chip candy small", "data-test": `edit_${kid.id}`, onclick: () => openKidForm(kid) }, "고치기")),
      el("p", {}, `완료 ${Object.keys(progress.stars).length} / ${LESSONS.length} · 별 ${total}개`),
      el("p", { class: "note" }, `반짝 별 ${(state.fun[kid.id] ?? emptyFun()).bonus}개 · 특별 스티커 ${(state.fun[kid.id] ?? emptyFun()).badges.length} / ${BADGE_TOTAL}`),
      el("p", { class: "note" }, kid.level.summary),
      el("p", { class: "note" }, review.length ? `복습 중: ${review.slice(0, 8).join(", ")}` : "복습할 항목이 없어요"),
      el("label", { class: "switch-row" }, el("span", {}, "모든 단계 열기"), toggle),
      el("div", { class: "row left" },
        button({ class: "link danger", "data-test": `reset_${kid.id}`, onclick: () => confirm(`${kid.name}의 기록을 지울까요?`, "별, 스티커, 복습 목록이 모두 지워지고 되돌릴 수 없어요.", () => { updateProgress(kid, emptyProgress()); updateFun(kid, emptyFun()); }, "reset_confirm") }, "기록 지우기"),
        button({ class: "link danger", "data-test": `delete_${kid.id}`, onclick: () => confirm(`${kid.name}을(를) 삭제할까요?`, "프로필과 별, 스티커, 복습 목록이 모두 지워지고 되돌릴 수 없어요.", () => deleteKid(kid), "delete_confirm") }, "아이 삭제")));
  });
  return el("div", { class: "screen" },
    header("보호자"),
    el("main", { class: "scroll parent" },
      ...(reports.length ? reports : [el("p", { class: "note" }, "등록된 아이가 없어요. 첫 화면에서 아이를 추가해 주세요.")]),
      el("p", { class: "note" }, "아이 이름과 나이, 학습 기록은 이 기기 안에만 저장되고 밖으로 보내지 않아요."),
      el("p", { class: "note" }, "글꼴: 주아체 (SIL Open Font License 1.1)")));
}

const SCREENS = {
  profiles: profilesView, kidform: kidFormView, journey: journeyView, lesson: lessonView, result: resultView,
  stickers: stickersView, memory: memoryView, gate: gateView, parent: parentView, today: todayView,
};

function render() {
  root.replaceChildren(SCREENS[state.screen]());
  root.querySelector("[data-next='true']")?.scrollIntoView({ block: "center" });
}

speech.init();
render();
// 첫 터치에서 소리를 열어 둔다(Safari 자동 재생 제한).
document.addEventListener("pointerdown", () => speech.unlock(), { once: true, capture: true });

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
// 저장 공간을 브라우저가 임의로 비우지 않도록 요청한다. 거절돼도 앱은 그대로 동작한다.
navigator.storage?.persist?.().catch(() => {});

if (new URLSearchParams(location.search).has("test")) {
  window.__hangul = { state, startLesson, nextQuestion, LESSONS, updateProgress, render, selectKid, saveKid, go, track, updateFun, funOf };
}

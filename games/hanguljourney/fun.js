// 오늘의 놀이: 7일 출석 도장, 오늘 할 일 3개, 선물 상자, 특별 스티커(업적). 화면 없이 계산만 한다(app.js 가 그린다).
// 아이용 규칙: 광고·알림·리뷰·공유·서버 전송 없음. 저장은 이 기기, 아이(프로필)마다 따로(hangul_journey_fun_<id>).
// 보상은 '반짝 별'(bonus) — 레슨 별과 함께 친구를 키운다. 레슨 별(progress.stars)은 건드리지 않는다.

export const ATTEND_REWARDS = [1, 1, 1, 2, 1, 1, 3];
export const MISSION_REWARD = 1;
export const MISSION_ALL_BONUS = 2;
export const GIFT_MIN_MS = 10 * 60 * 1000;
export const GIFT_CAP_MS = 8 * 60 * 60 * 1000;
// 기기 시계를 이만큼 넘게 되돌리면 받기를 멈춘다(앞으로 돌리는 것은 막지 못한다: 서버 시각 없음).
const FUN_REWIND_MS = 5 * 60 * 1000;

/** 오늘 할 일 후보. 세 묶음에서 하나씩 고른다(배우기 · 맞히기 · 놀기). */
export const MISSIONS = [
  { id: "lesson1", group: 0, emoji: "📖", text: "레슨 1개 끝내기", ev: "lesson", need: 1 },
  { id: "lesson2", group: 0, emoji: "📚", text: "레슨 2개 끝내기", ev: "lesson", need: 2 },
  { id: "right10", group: 1, emoji: "✅", text: "정답 10번 맞히기", ev: "right", need: 10 },
  { id: "right20", group: 1, emoji: "💯", text: "정답 20번 맞히기", ev: "right", need: 20 },
  { id: "perfect1", group: 1, emoji: "⭐", text: "레슨에서 별 3개 받기", ev: "perfect", need: 1 },
  { id: "memory1", group: 2, emoji: "🃏", text: "짝 맞추기 한 판 하기", ev: "memory", need: 1, needsLesson: true },
  { id: "album1", group: 2, emoji: "🎁", text: "스티커 앨범 보기", ev: "album", need: 1 },
  { id: "buddy1", group: 2, emoji: "🐣", text: "내 친구에게 인사하기", ev: "buddy", need: 1 },
];

/** 특별 스티커(업적). 단계마다 보상 별이 늘어난다. key 는 세는 값(badgeCounts 참고). */
export const BADGES = [
  { id: "lesson_1", key: "lessons", need: 1, emoji: "🌱", name: "첫 걸음", reward: 1 },
  { id: "lesson_10", key: "lessons", need: 10, emoji: "🌿", name: "레슨 10개", reward: 2 },
  { id: "lesson_25", key: "lessons", need: 25, emoji: "🌳", name: "레슨 25개", reward: 3 },
  { id: "lesson_40", key: "lessons", need: 40, emoji: "🏰", name: "여행 완주", reward: 3 },
  { id: "perfect_3", key: "perfect", need: 3, emoji: "⭐", name: "별 셋 3번", reward: 1 },
  { id: "perfect_10", key: "perfect", need: 10, emoji: "🌟", name: "별 셋 10번", reward: 2 },
  { id: "perfect_25", key: "perfect", need: 25, emoji: "💫", name: "별 셋 25번", reward: 3 },
  { id: "memory_1", key: "memory", need: 1, emoji: "🃏", name: "첫 짝 맞추기", reward: 1 },
  { id: "memory_10", key: "memory", need: 10, emoji: "🧩", name: "짝 맞추기 10판", reward: 2 },
  { id: "memory_30", key: "memory", need: 30, emoji: "🎴", name: "짝 맞추기 30판", reward: 3 },
  { id: "days_3", key: "days", need: 3, emoji: "📅", name: "출석 3일", reward: 1 },
  { id: "days_7", key: "days", need: 7, emoji: "🗓️", name: "출석 7일", reward: 2 },
  { id: "days_30", key: "days", need: 30, emoji: "🏆", name: "출석 30일", reward: 3 },
  { id: "today_1", key: "allDone", need: 1, emoji: "🎯", name: "오늘 할 일 다 했어요", reward: 1 },
  { id: "today_7", key: "allDone", need: 7, emoji: "🎖️", name: "오늘 할 일 7번", reward: 2 },
  { id: "right_100", key: "right", need: 100, emoji: "✅", name: "정답 100개", reward: 1 },
  { id: "right_500", key: "right", need: 500, emoji: "🧠", name: "정답 500개", reward: 3 },
  { id: "buddy_max", key: "grown", need: 1, emoji: "🐉", name: "친구가 다 자랐어요", reward: 3 },
];

export const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const emptyFun = () => ({
  bonus: 0,
  seen: 0,
  att: { day: "", n: 0, at: 0 },
  mis: { day: "", ids: [], p: {}, got: [], all: false },
  gift: { at: 0 },
  badges: [],
  cnt: {},
});

const funNum = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const funStrs = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === "string") : []);

export function decodeFun(raw) {
  const fun = emptyFun();
  try {
    const j = JSON.parse(raw);
    if (!j || typeof j !== "object") return fun;
    fun.bonus = funNum(j.bonus);
    fun.seen = funNum(j.seen);
    if (j.att) fun.att = { day: String(j.att.day ?? ""), n: Math.min(7, funNum(j.att.n)), at: funNum(j.att.at) };
    if (j.mis) {
      const p = {};
      for (const [k, v] of Object.entries(j.mis.p ?? {})) p[k] = funNum(v);
      fun.mis = { day: String(j.mis.day ?? ""), ids: funStrs(j.mis.ids).filter((id) => MISSIONS.some((m) => m.id === id)), p, got: funStrs(j.mis.got), all: j.mis.all === true };
    }
    if (j.gift) fun.gift = { at: funNum(j.gift.at) };
    fun.badges = funStrs(j.badges);
    for (const [k, v] of Object.entries(j.cnt ?? {})) fun.cnt[k] = funNum(v);
  } catch {
    // 처음이거나 깨진 값이면 빈 기록으로 시작한다.
  }
  return fun;
}

const funClone = (fun) => JSON.parse(JSON.stringify(fun));

/** 시계를 되돌렸는지(마지막으로 본 시각보다 많이 이르면). */
export const rewound = (fun, now) => fun.seen > 0 && now + FUN_REWIND_MS < fun.seen;

/** 본 시각을 앞으로만 적고, 날이 바뀌었으면 오늘 할 일을 새로 고른다. 선물 상자는 처음 볼 때 1시간치를 담아 둔다. */
export function refreshFun(fun, now, kidId, hasLesson) {
  const next = funClone(fun);
  if (!rewound(fun, now)) next.seen = Math.max(fun.seen, now);
  if (!next.gift.at) next.gift.at = now - 60 * 60 * 1000;
  const day = dayKey(now);
  if (next.mis.day !== day && !rewound(fun, now)) {
    next.mis = { day, ids: pickMissions(day, kidId, hasLesson), p: {}, got: [], all: false };
  }
  return next;
}

function funHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 날짜와 아이로 정해지는 오늘 할 일 3개(다시 켜도 같다). 레슨을 하나도 안 끝냈으면 짝 맞추기는 뺀다. */
export function pickMissions(day, kidId, hasLesson = true) {
  return [0, 1, 2].map((group) => {
    const pool = MISSIONS.filter((m) => m.group === group && (hasLesson || !m.needsLesson));
    return pool[funHash(`${day}|${kidId}|${group}`) % pool.length].id;
  });
}

export const missionById = (id) => MISSIONS.find((m) => m.id === id) ?? null;

/** 할 일 이벤트(lesson, right, perfect, memory, album, buddy)를 센다. 누적 값(cnt)도 함께 늘린다. */
export function recordFun(fun, ev, n = 1) {
  const next = funClone(fun);
  next.cnt[ev] = funNum((next.cnt[ev] ?? 0) + n);
  for (const id of next.mis.ids) {
    const m = missionById(id);
    if (m && m.ev === ev) next.mis.p[id] = Math.min(m.need, funNum((next.mis.p[id] ?? 0) + n));
  }
  return next;
}

export function missionsView(fun) {
  return fun.mis.ids.map(missionById).filter(Boolean).map((m) => {
    const have = Math.min(m.need, fun.mis.p[m.id] ?? 0);
    return { ...m, have, done: have >= m.need, got: fun.mis.got.includes(m.id) };
  });
}

export const allMissionsGot = (fun) => fun.mis.ids.length === 3 && fun.mis.ids.every((id) => fun.mis.got.includes(id));

/** 할 일 보상 받기. 셋 다 받으면 보너스는 따로(claimAllBonus). */
export function claimMission(fun, id, now) {
  if (rewound(fun, now) || fun.mis.day !== dayKey(now)) return null;
  const m = missionsView(fun).find((x) => x.id === id);
  if (!m || !m.done || m.got) return null;
  const next = funClone(fun);
  next.mis.got.push(id);
  next.bonus += MISSION_REWARD;
  return { fun: next, amount: MISSION_REWARD };
}

export function claimAllBonus(fun, now) {
  if (rewound(fun, now) || fun.mis.day !== dayKey(now) || fun.mis.all || !allMissionsGot(fun)) return null;
  const next = funClone(fun);
  next.mis.all = true;
  next.bonus += MISSION_ALL_BONUS;
  next.cnt.allDone = funNum((next.cnt.allDone ?? 0) + 1);
  return { fun: next, amount: MISSION_ALL_BONUS };
}

/** 출석: 오늘 찍을 칸(1~7). 7칸을 다 채우면 다음엔 1칸부터. 빠진 날이 있어도 벌칙 없이 이어진다. */
export function attendView(fun, now) {
  const claimable = fun.att.day !== dayKey(now) && !(fun.att.at > now) && !rewound(fun, now);
  const slot = claimable ? (fun.att.n >= 7 ? 1 : fun.att.n + 1) : 0;
  const filled = claimable && slot === 1 ? 0 : fun.att.n;
  return { claimable, slot, filled };
}

export function claimAttend(fun, now) {
  const v = attendView(fun, now);
  if (!v.claimable) return null;
  const next = funClone(fun);
  const amount = ATTEND_REWARDS[v.slot - 1];
  next.att = { day: dayKey(now), n: v.slot, at: now };
  next.bonus += amount;
  next.cnt.days = funNum((next.cnt.days ?? 0) + 1);
  return { fun: next, amount, slot: v.slot };
}

/** 선물 상자: 마지막으로 연 뒤 10분부터 쌓이고 8시간에서 멈춘다. 10분~2시간 1개, ~5시간 2개, 그 뒤 3개. */
export function giftBoxView(fun, now) {
  const at = fun.gift.at || now;
  const ms = rewound(fun, now) || at > now ? 0 : Math.min(GIFT_CAP_MS, now - at);
  const amount = ms < GIFT_MIN_MS ? 0 : ms < 2 * 3600e3 ? 1 : ms < 5 * 3600e3 ? 2 : 3;
  return { ms, amount, ready: amount > 0, full: ms >= GIFT_CAP_MS, percent: Math.round((ms / GIFT_CAP_MS) * 100), waitMs: Math.max(0, GIFT_MIN_MS - ms) };
}

export function claimGiftBox(fun, now) {
  const v = giftBoxView(fun, now);
  if (!v.ready) return null;
  const next = funClone(fun);
  next.gift.at = now;
  next.bonus += v.amount;
  next.cnt.gifts = funNum((next.cnt.gifts ?? 0) + 1);
  return { fun: next, amount: v.amount };
}

/** 특별 스티커가 세는 값. 레슨 수·별 셋 레슨 수·친구 성장은 학습 기록(progress)에서 바로 계산한다. */
export function badgeCounts(fun, progress, grown) {
  const stars = Object.values(progress.stars);
  return {
    lessons: stars.length,
    perfect: stars.filter((s) => s >= 3).length,
    memory: fun.cnt.memory ?? 0,
    days: fun.cnt.days ?? 0,
    allDone: fun.cnt.allDone ?? 0,
    right: fun.cnt.right ?? 0,
    grown: grown ? 1 : 0,
  };
}

export function badgesView(fun, progress, grown) {
  const c = badgeCounts(fun, progress, grown);
  return BADGES.map((b) => {
    const have = Math.min(b.need, c[b.key] ?? 0);
    return { ...b, have, done: have >= b.need, got: fun.badges.includes(b.id) };
  });
}

export function claimBadge(fun, id, progress, grown) {
  const b = badgesView(fun, progress, grown).find((x) => x.id === id);
  if (!b || !b.done || b.got) return null;
  const next = funClone(fun);
  next.badges.push(id);
  next.bonus += b.reward;
  return { fun: next, amount: b.reward };
}

/** 지금 받을 수 있는 것이 있는지(여행 지도의 '오늘의 놀이' 단추 점). */
export function anyReady(fun, progress, grown, now) {
  if (attendView(fun, now).claimable || giftBoxView(fun, now).ready) return true;
  if (fun.mis.day === dayKey(now) && missionsView(fun).some((m) => m.done && !m.got)) return true;
  if (fun.mis.day === dayKey(now) && allMissionsGot(fun) && !fun.mis.all) return true;
  return badgesView(fun, progress, grown).some((b) => b.done && !b.got);
}

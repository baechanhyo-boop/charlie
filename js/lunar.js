/* =========================================================
 * lunar.js — 음양력 변환 + 간지(干支) 유틸
 * 기준 데이터: 1900-01-31(음력 1900년 1월 1일) ~ 2100년
 * ========================================================= */

const LUNAR_INFO = [
  0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2, // 1900-1909
  0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977, // 1910-1919
  0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970, // 1920-1929
  0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950, // 1930-1939
  0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557, // 1940-1949
  0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0, // 1950-1959
  0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0, // 1960-1969
  0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b5a0,0x195a6, // 1970-1979
  0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570, // 1980-1989
  0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0, // 1990-1999
  0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5, // 2000-2009
  0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930, // 2010-2019
  0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530, // 2020-2029
  0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45, // 2030-2039
  0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0, // 2040-2049
  0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06b20,0x1a6c4,0x0aae0, // 2050-2059
  0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4, // 2060-2069
  0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0, // 2070-2079
  0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160, // 2080-2089
  0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a2d0,0x0d150,0x0f252, // 2090-2099
  0x0d520 // 2100
];

const STEMS = ['갑','을','병','정','무','기','경','신','임','계'];
const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
const STEMS_H = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES_H = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const ZODIAC = ['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지'];

function leapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
function leapDays(y) {
  if (!leapMonth(y)) return 0;
  return (LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29;
}
function monthDays(y, m) {
  return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29;
}
function lunarYearDays(y) {
  let sum = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0;
  return sum + leapDays(y);
}

function daysBetween(y1, m1, d1, y2, m2, d2) {
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86400000);
}

/** 양력 → 음력. 반환 {year, month, day, isLeap} */
function solar2lunar(sy, sm, sd) {
  if (sy < 1901 || sy > 2099) throw new Error('지원 범위(1901~2099)를 벗어났습니다.');
  let offset = daysBetween(1900, 1, 31, sy, sm, sd);
  if (offset < 0) throw new Error('1900-01-31 이전 날짜는 지원하지 않습니다.');
  let year = 1900;
  let temp = 0;
  for (; year < 2101 && offset > 0; year++) {
    temp = lunarYearDays(year);
    offset -= temp;
  }
  if (offset < 0) { offset += temp; year--; }

  const leap = leapMonth(year);
  let isLeap = false;
  let month = 1;
  for (; month < 13 && offset > 0; month++) {
    if (leap > 0 && month === leap + 1 && !isLeap) {
      --month; isLeap = true; temp = leapDays(year);
    } else {
      temp = monthDays(year, month);
    }
    if (isLeap && month === leap + 1) isLeap = false;
    offset -= temp;
    if (isLeap && month === leap) { /* 윤달 유지 */ }
  }
  if (offset === 0 && leap > 0 && month === leap + 1) {
    if (isLeap) { isLeap = false; } else { isLeap = true; --month; }
  }
  if (offset < 0) { offset += temp; --month; }
  return { year, month, day: offset + 1, isLeap };
}

/** 음력 → 양력. 반환 {year, month, day} */
function lunar2solar(ly, lm, ld, isLeap) {
  if (ly < 1900 || ly > 2100) throw new Error('지원 범위를 벗어났습니다.');
  const leap = leapMonth(ly);
  if (isLeap && leap !== lm) isLeap = false; // 해당 해에 그 윤달이 없으면 평달 처리
  let offset = 0;
  for (let y = 1900; y < ly; y++) offset += lunarYearDays(y);
  for (let m = 1; m < lm; m++) {
    offset += monthDays(ly, m);
    if (leap === m) offset += leapDays(ly);
  }
  if (isLeap) offset += monthDays(ly, lm);
  offset += ld - 1;
  const base = Date.UTC(1900, 0, 31);
  const t = new Date(base + offset * 86400000);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

/* ---------- 간지 유틸 ---------- */
function yearStemIdx(lunarYear) { return (lunarYear - 4) % 10; }
function yearBranchIdx(lunarYear) { return (lunarYear - 4) % 12; }
function ganzhiName(stemIdx, branchIdx, hanja) {
  return hanja ? STEMS_H[stemIdx] + BRANCHES_H[branchIdx]
               : STEMS[stemIdx] + BRANCHES[branchIdx];
}

/** 시각(0~23시, 분) → 시지 index (子=0). 23시 이후는 야자시로 子. */
function hourBranchIdx(hour, minute) {
  const t = hour + minute / 60;
  if (t >= 23 || t < 1) return 0; // 子
  return Math.floor((t + 1) / 2) % 12;
}

/** 율리우스 적일 (그레고리력) */
function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
    Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/** 일주 간지 index(0~59). 검증 기준: 2000-01-01 = 戊午(54) */
function dayGanzhiIdx(y, m, d) {
  return ((jdn(y, m, d) + 49) % 60 + 60) % 60;
}

/* ---------- 참고용 사주 (절기 근사) ---------- */
// 각 월의 절입일 근사치 (경계 ±1일 오차 가능): [월, 일, 월지index]
const JEOLGI_APPROX = [
  [2, 4, 2],  // 입춘 → 寅월
  [3, 6, 3],  // 경칩 → 卯월
  [4, 5, 4],  // 청명 → 辰월
  [5, 6, 5],  // 입하 → 巳월
  [6, 6, 6],  // 망종 → 午월
  [7, 7, 7],  // 소서 → 未월
  [8, 8, 8],  // 입추 → 申월
  [9, 8, 9],  // 백로 → 酉월
  [10, 8, 10],// 한로 → 戌월
  [11, 7, 11],// 입동 → 亥월
  [12, 7, 0], // 대설 → 子월
  [1, 6, 1],  // 소한 → 丑월
];

/** 참고 사주 4주 계산 (월주는 절입 근사 — 경계일 ±1일 오차 가능) */
function fourPillars(sy, sm, sd, hour, minute) {
  // 년주: 입춘(2/4 근사) 기준
  let py = sy;
  if (sm < 2 || (sm === 2 && sd < 4)) py = sy - 1;
  const ys = (py - 4) % 10, yb = (py - 4) % 12;

  // 월지: 절기 경계를 일수로 비교해 가장 최근 절기를 찾음
  let mb = 1;
  const doy = jdn(sy, sm, sd);
  let best = null;
  for (const [jm, jd_, b] of JEOLGI_APPROX) {
    for (const yy of [sy - 1, sy]) {
      const j = jdn(yy, jm, jd_);
      if (j <= doy && (best === null || j > best.j)) best = { j, b };
    }
  }
  mb = best ? best.b : 1;
  // 월간: 오호둔 — 년간에 따른 寅월 천간
  const yinStemByYear = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0]; // 甲己→丙, 乙庚→戊, 丙辛→庚, 丁壬→壬, 戊癸→甲
  const yinStem = yinStemByYear[ys];
  const monthOrder = (mb - 2 + 12) % 12; // 寅=0
  const ms = (yinStem + monthOrder) % 10;

  // 일주
  const dgz = dayGanzhiIdx(sy, sm, sd);
  const ds = dgz % 10, db = dgz % 12;

  // 시주
  const hb = hourBranchIdx(hour, minute);
  const hs = ((ds % 5) * 2 + hb) % 10;

  return {
    year: { stem: ys, branch: yb },
    month: { stem: ms, branch: mb },
    day: { stem: ds, branch: db },
    hour: { stem: hs, branch: hb },
  };
}

if (typeof module !== 'undefined') {
  module.exports = { solar2lunar, lunar2solar, leapMonth, monthDays,
    yearStemIdx, yearBranchIdx, ganzhiName, hourBranchIdx, dayGanzhiIdx,
    fourPillars, STEMS, BRANCHES, STEMS_H, BRANCHES_H, ZODIAC };
}

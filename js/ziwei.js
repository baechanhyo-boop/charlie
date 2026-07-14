/* =========================================================
 * ziwei.js — 자미두수 명반(命盤) 계산 엔진
 * 지지 index: 子=0, 丑=1, 寅=2 … 亥=11
 * ========================================================= */

const PALACE_NAMES = ['명궁','형제궁','부처궁','자녀궁','재백궁','질액궁',
                      '천이궁','노복궁','관록궁','전택궁','복덕궁','부모궁'];

const FIVE_ELEMENT_BUREAU = {
  2: { name: '수이국(水二局)', num: 2, element: '수(水)' },
  3: { name: '목삼국(木三局)', num: 3, element: '목(木)' },
  4: { name: '금사국(金四局)', num: 4, element: '금(金)' },
  5: { name: '토오국(土五局)', num: 5, element: '토(土)' },
  6: { name: '화육국(火六局)', num: 6, element: '화(火)' },
};

// 표준 납음오행표 (60갑자 순서, 금=4 화=6 목=3 토=5 수=2 국수 매핑)
const NAYIN_STD = [
  4,4, // 甲子 乙丑 해중금
  6,6, // 丙寅 丁卯 노중화
  3,3, // 戊辰 己巳 대림목
  5,5, // 庚午 辛未 노방토
  4,4, // 壬申 癸酉 검봉금
  6,6, // 甲戌 乙亥 산두화
  2,2, // 丙子 丁丑 간하수
  5,5, // 戊寅 己卯 성두토
  4,4, // 庚辰 辛巳 백랍금
  3,3, // 壬午 癸未 양류목
  2,2, // 甲申 乙酉 천중수
  5,5, // 丙戌 丁亥 옥상토
  6,6, // 戊子 己丑 벽력화
  3,3, // 庚寅 辛卯 송백목
  2,2, // 壬辰 癸巳 장류수
  4,4, // 甲午 乙未 사중금
  6,6, // 丙申 丁酉 산하화
  3,3, // 戊戌 己亥 평지목
  5,5, // 庚子 辛丑 벽상토
  4,4, // 壬寅 癸卯 금박금
  6,6, // 甲辰 乙巳 복등화
  2,2, // 丙午 丁未 천하수
  5,5, // 戊申 己酉 대역토
  4,4, // 庚戌 辛亥 차천금
  3,3, // 壬子 癸丑 상자목
  2,2, // 甲寅 乙卯 대계수
  5,5, // 丙辰 丁巳 사중토
  6,6, // 戊午 己未 천상화
  3,3, // 庚申 辛酉 석류목
  2,2, // 壬戌 癸亥 대해수
];

// 생년 천간 → [화록, 화권, 화과, 화기]
const SIHUA_TABLE = {
  0: ['염정','파군','무곡','태양'], // 甲
  1: ['천기','천량','자미','태음'], // 乙
  2: ['천동','천기','문창','염정'], // 丙
  3: ['태음','천동','천기','거문'], // 丁
  4: ['탐랑','태음','우필','천기'], // 戊
  5: ['무곡','탐랑','천량','문곡'], // 己
  6: ['태양','무곡','태음','천동'], // 庚
  7: ['거문','태양','문곡','문창'], // 辛
  8: ['천량','자미','좌보','무곡'], // 壬
  9: ['파군','거문','태음','탐랑'], // 癸
};
const SIHUA_NAMES = ['화록','화권','화과','화기'];

// 오호둔: 년간 → 寅월(寅궁) 천간
const TIGER_STEM = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0];

/** 궁 지지 idx → 궁 천간 idx */
function palaceStem(yearStem, branchIdx) {
  const start = TIGER_STEM[yearStem]; // 寅궁 천간
  const offset = (branchIdx - 2 + 12) % 12;
  return (start + offset) % 10;
}

/** 명궁/신궁 지지 계산. lunarMonth: 1~12(윤달 보정 후), hourIdx: 子=0 */
function mingShenBranch(lunarMonth, hourIdx) {
  const monthPalace = (2 + lunarMonth - 1) % 12;     // 寅부터 정월
  const ming = (monthPalace - hourIdx + 12) % 12;    // 역행
  const shen = (monthPalace + hourIdx) % 12;         // 순행
  return { ming, shen };
}

/** 오행국 결정: 명궁의 간지 납음 */
function bureau(yearStem, mingBranch) {
  const stem = palaceStem(yearStem, mingBranch);
  // 60갑자 index: 천간과 지지 동시 만족
  let gz = -1;
  for (let i = 0; i < 60; i++) {
    if (i % 10 === stem && i % 12 === mingBranch) { gz = i; break; }
  }
  const num = NAYIN_STD[gz];
  return { ...FIVE_ELEMENT_BUREAU[num], stem, gz };
}

/** 자미성 위치 */
function ziweiPos(bureauNum, lunarDay) {
  const x = Math.ceil(lunarDay / bureauNum);        // 배수
  const r = x * bureauNum - lunarDay;               // 빌린 날수
  let pos = 2 + (x - 1);                            // 寅 기준
  if (r % 2 === 1) pos -= r; else pos += r;
  return ((pos % 12) + 12) % 12;
}

/** 14주성 배치 → { branchIdx: [별이름...] } */
function placeMainStars(ziwei) {
  const stars = {};
  const put = (b, name) => {
    const k = ((b % 12) + 12) % 12;
    (stars[k] = stars[k] || []).push(name);
  };
  // 자미계 (역행)
  put(ziwei, '자미');
  put(ziwei - 1, '천기');
  put(ziwei - 3, '태양');
  put(ziwei - 4, '무곡');
  put(ziwei - 5, '천동');
  put(ziwei - 8, '염정');
  // 천부계 (순행)
  const tianfu = (16 - ziwei) % 12;
  put(tianfu, '천부');
  put(tianfu + 1, '태음');
  put(tianfu + 2, '탐랑');
  put(tianfu + 3, '거문');
  put(tianfu + 4, '천상');
  put(tianfu + 5, '천량');
  put(tianfu + 6, '칠살');
  put(tianfu + 10, '파군');
  return stars;
}

/** 보좌·살성 배치 */
function placeMinorStars(yearStem, yearBranch, lunarMonth, hourIdx) {
  const stars = {};
  const put = (b, name) => {
    const k = ((b % 12) + 12) % 12;
    (stars[k] = stars[k] || []).push(name);
  };
  // 문창(戌 역행), 문곡(辰 순행) — 시 기준
  put(10 - hourIdx, '문창');
  put(4 + hourIdx, '문곡');
  // 좌보(辰 순행), 우필(戌 역행) — 월 기준
  put(4 + (lunarMonth - 1), '좌보');
  put(10 - (lunarMonth - 1), '우필');
  // 녹존 — 년간
  const LUCUN = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0]; // 甲→寅 乙→卯 丙戊→巳 丁己→午 庚→申 辛→酉 壬→亥 癸→子
  const lucun = LUCUN[yearStem];
  put(lucun, '녹존');
  put(lucun + 1, '경양');
  put(lucun - 1, '타라');
  // 천괴/천월 — 년간
  const KUI = [1, 0, 11, 11, 1, 0, 1, 6, 3, 3];
  const YUE = [7, 8, 9, 9, 7, 8, 7, 2, 5, 5];
  put(KUI[yearStem], '천괴');
  put(YUE[yearStem], '천월');
  // 화성/령성 — 년지 그룹 + 시 순행
  let fireStart, bellStart;
  if ([2, 6, 10].includes(yearBranch)) { fireStart = 1; bellStart = 3; }      // 寅午戌
  else if ([8, 0, 4].includes(yearBranch)) { fireStart = 2; bellStart = 10; } // 申子辰
  else if ([5, 9, 1].includes(yearBranch)) { fireStart = 3; bellStart = 10; } // 巳酉丑
  else { fireStart = 9; bellStart = 10; }                                     // 亥卯未
  put(fireStart + hourIdx, '화성');
  put(bellStart + hourIdx, '령성');
  // 지겁(亥 순행)/지공(亥 역행) — 시 기준
  put(11 + hourIdx, '지겁');
  put(11 - hourIdx, '지공');
  // 천마 — 년지 삼합
  const MA = { 8: 2, 0: 2, 4: 2, 2: 8, 6: 8, 10: 8, 5: 11, 9: 11, 1: 11, 11: 5, 3: 5, 7: 5 };
  put(MA[yearBranch], '천마');
  // 홍란/천희 — 년지
  const hongluan = (3 - yearBranch + 12) % 12;
  put(hongluan, '홍란');
  put(hongluan + 6, '천희');
  return stars;
}

/**
 * 명반 전체 계산
 * @param {object} p { lunarYear, lunarMonth, lunarDay, isLeap, hourIdx, gender('남'|'여') }
 */
function buildChart(p) {
  let month = p.lunarMonth;
  let leapNote = null;
  if (p.isLeap) {
    // 윤달: 15일까지는 본달, 16일부터는 다음 달로 취급 (통용 규칙)
    if (p.lunarDay > 15) month = (month % 12) + 1;
    leapNote = `윤${p.lunarMonth}월생 — ${p.lunarDay <= 15 ? '본달(' + p.lunarMonth + '월)' : '다음 달(' + month + '월)'}로 절환하여 계산 (유파에 따라 다를 수 있음)`;
  }
  const ys = ((p.lunarYear - 4) % 10 + 10) % 10;
  const yb = ((p.lunarYear - 4) % 12 + 12) % 12;

  const { ming, shen } = mingShenBranch(month, p.hourIdx);
  const bu = bureau(ys, ming);
  const zw = ziweiPos(bu.num, p.lunarDay);
  const mains = placeMainStars(zw);
  const minors = placeMinorStars(ys, yb, month, p.hourIdx);

  // 12궁 이름 배치: 명궁에서 역행(반시계 = index 감소 방향... 실제로는 지지 순서상 -1씩)
  const palaceOf = {};   // branchIdx → 궁이름
  const branchOfPalace = {}; // 궁이름 → branchIdx
  for (let i = 0; i < 12; i++) {
    const b = ((ming - i) % 12 + 12) % 12;
    palaceOf[b] = PALACE_NAMES[i];
    branchOfPalace[PALACE_NAMES[i]] = b;
  }

  // 생년사화: 별이름 → 사화, 그리고 별이 위치한 궁 찾기
  const sihuaStars = SIHUA_TABLE[ys];
  const findStar = (name) => {
    for (let b = 0; b < 12; b++) {
      if ((mains[b] || []).includes(name) || (minors[b] || []).includes(name)) return b;
    }
    return -1;
  };
  const sihua = SIHUA_NAMES.map((nm, i) => {
    const star = sihuaStars[i];
    const b = findStar(star);
    return { type: nm, star, branch: b, palace: b >= 0 ? palaceOf[b] : null };
  });

  // 대한: 양남음녀 순행 / 음남양녀 역행
  const yangYear = ys % 2 === 0;
  const forward = (yangYear && p.gender === '남') || (!yangYear && p.gender === '여');
  const daxian = [];
  for (let i = 0; i < 12; i++) {
    const b = ((ming + (forward ? i : -i)) % 12 + 12) % 12;
    daxian.push({
      order: i + 1,
      branch: b,
      palace: palaceOf[b],
      startAge: bu.num + 10 * i,
      endAge: bu.num + 10 * i + 9,
    });
  }

  // 12궁 궁간 (branchIdx → 천간 idx)
  const stems = [];
  for (let b = 0; b < 12; b++) stems[b] = palaceStem(ys, b);

  return {
    input: p,
    __stems: stems,
    yearStem: ys, yearBranch: yb,
    effectiveMonth: month, leapNote,
    ming, shen, bureau: bu,
    ziwei: zw, mains, minors,
    palaceOf, branchOfPalace,
    sihua, forward, daxian,
  };
}

/** 궁이 공궁(주성 없음)일 때 대궁 차용 */
function starsAt(chart, branch, allowBorrow) {
  const own = chart.mains[branch] || [];
  if (own.length > 0 || !allowBorrow) return { stars: own, borrowed: false };
  const opp = (branch + 6) % 12;
  return { stars: chart.mains[opp] || [], borrowed: true };
}

if (typeof module !== 'undefined') {
  module.exports = { buildChart, starsAt, PALACE_NAMES, SIHUA_TABLE, SIHUA_NAMES, palaceStem };
}

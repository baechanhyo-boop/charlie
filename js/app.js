/* =========================================================
 * app.js — UI 글루 코드
 * ========================================================= */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // 주요 도시 경도 (진태양시 보정용)
  const CITY_LON = {
    '서울': 126.98, '부산': 129.08, '대구': 128.60, '인천': 126.71,
    '광주': 126.85, '대전': 127.38, '울산': 129.31, '세종': 127.29,
    '수원': 127.03, '창원': 128.68, '전주': 127.15, '청주': 127.49,
    '제주': 126.53, '춘천': 127.73, '강릉': 128.90, '포항': 129.36,
  };

  const TIME_SLOTS = { '새벽': [4, 0], '오전': [10, 0], '오후': [15, 30], '밤': [21, 30] };

  function trueSolarTime(hour, minute, city, year) {
    let lon = 135; // 기본: 보정 없음 (표준시 그대로)
    let corrected = false;
    for (const key of Object.keys(CITY_LON)) {
      if (city && city.includes(key)) { lon = CITY_LON[key]; corrected = true; break; }
    }
    let total = hour * 60 + minute + (lon - 135) * 4;
    let note = corrected ? `${city} 경도 보정 ${Math.round((lon - 135) * 4)}분 적용` : null;
    // 한국 서머타임: 1987-05-10~10-11, 1988-05-08~10-09 (여기선 연 단위 근사 경고만)
    if (year === 1987 || year === 1988) {
      note = (note ? note + ' / ' : '') + `${year}년은 서머타임 시행 연도 — 5~10월생이면 1시간을 빼야 할 수 있습니다`;
    }
    let dayShift = 0;
    if (total < 0) { total += 1440; dayShift = -1; }
    if (total >= 1440) { total -= 1440; dayShift = 1; }
    return { hour: Math.floor(total / 60), minute: Math.round(total % 60), note, dayShift };
  }

  function toggleTimeMode() {
    const unknown = $('#time-unknown').checked;
    $('#birth-time').disabled = unknown;
    $('#time-slot').disabled = !unknown;
  }

  function collectInput() {
    const calType = $('input[name="cal"]:checked').value;
    const dateStr = $('#birth-date').value;
    if (!dateStr) throw new Error('생년월일을 입력해 주세요.');
    const [y, m, d] = dateStr.split('-').map(Number);
    const gender = $('input[name="gender"]:checked').value;
    const city = $('#birth-city').value.trim();
    const isLeapInput = $('#leap-month').checked;

    let hour, minute, timeUnknown = false;
    if ($('#time-unknown').checked) {
      const slot = $('#time-slot').value;
      [hour, minute] = TIME_SLOTS[slot];
      timeUnknown = true;
    } else {
      const t = $('#birth-time').value || '00:30';
      [hour, minute] = t.split(':').map(Number);
    }
    return { calType, y, m, d, hour, minute, gender, city, isLeapInput, timeUnknown };
  }

  function compute(inp) {
    const notes = [];
    // 진태양시 보정 (양력 날짜 기준으로만 적용)
    const tst = trueSolarTime(inp.hour, inp.minute, inp.city, inp.y);
    if (tst.note) notes.push(tst.note);

    let solar, lunar;
    if (inp.calType === 'solar') {
      let sy = inp.y, sm = inp.m, sd = inp.d;
      if (tst.dayShift !== 0) {
        const t = new Date(Date.UTC(sy, sm - 1, sd + tst.dayShift));
        sy = t.getUTCFullYear(); sm = t.getUTCMonth() + 1; sd = t.getUTCDate();
        notes.push('진태양시 보정으로 날짜가 하루 이동했습니다.');
      }
      solar = { year: sy, month: sm, day: sd };
      lunar = solar2lunar(sy, sm, sd);
      if (inp.isLeapInput) notes.push('양력 입력에서는 윤달 체크가 무시됩니다.');
    } else {
      lunar = { year: inp.y, month: inp.m, day: inp.d, isLeap: inp.isLeapInput };
      solar = lunar2solar(inp.y, inp.m, inp.d, inp.isLeapInput);
      if (inp.isLeapInput && leapMonth(inp.y) !== inp.m) {
        notes.push(`${inp.y}년에는 윤${inp.m}월이 없어 평달로 계산했습니다.`);
        lunar.isLeap = false;
      }
    }

    const hourIdx = hourBranchIdx(tst.hour, tst.minute);
    if (inp.timeUnknown) notes.push('출생 시각 미상 — 대략적 시간대의 대표 시각으로 계산했으므로 명궁·신궁이 실제와 다를 수 있습니다. 시가 바뀌면 명반 전체가 달라집니다.');
    if (tst.hour >= 23 || tst.hour < 1) notes.push('자시(子時) 출생 — 야자시/조자시 구분은 유파에 따라 다르며, 여기서는 통용 규칙(모두 子시, 당일 일자)을 따랐습니다.');

    const chart = buildChart({
      lunarYear: lunar.year, lunarMonth: lunar.month, lunarDay: lunar.day,
      isLeap: !!lunar.isLeap, hourIdx, gender: inp.gender,
    });
    if (chart.leapNote) notes.push(chart.leapNote);

    const fp = fourPillars(solar.year, solar.month, solar.day, tst.hour, tst.minute);
    return { chart, solar, lunar, fp, notes, tst, hourIdx };
  }

  /* ---------- 명반 렌더링 ---------- */
  // 4x4 그리드에서 지지별 위치 (row, col)
  const GRID_POS = {
    5: [0, 0], 6: [0, 1], 7: [0, 2], 8: [0, 3],
    4: [1, 0], 9: [1, 3],
    3: [2, 0], 10: [2, 3],
    2: [3, 0], 1: [3, 1], 0: [3, 2], 11: [3, 3],
  };

  function renderChart(res) {
    const { chart, solar, lunar, fp, hourIdx } = res;
    const cur = AN.currentDaxian(chart);
    let cells = '';
    for (let b = 0; b < 12; b++) {
      const [r, c] = GRID_POS[b];
      const mains = (chart.mains[b] || []).map(nm => {
        const s = chart.sihua.find(x => x.star === nm && x.branch === b);
        return `<span class="star main">${nm}${s ? `<i class="sh sh-${s.type}">${s.type[1]}</i>` : ''}</span>`;
      }).join('');
      const minors = (chart.minors[b] || []).map(nm => {
        const s = chart.sihua.find(x => x.star === nm && x.branch === b);
        return `<span class="star minor">${nm}${s ? `<i class="sh sh-${s.type}">${s.type[1]}</i>` : ''}</span>`;
      }).join('');
      const dx = chart.daxian.find(d => d.branch === b);
      const isMing = b === chart.ming;
      const isCur = dx && dx.order === cur.order;
      cells += `<div class="cell${isMing ? ' ming' : ''}${isCur ? ' current-dx' : ''}" style="grid-row:${r + 1};grid-column:${c + 1}">
        <div class="cell-head"><span class="gz">${STEMS_H[chart.__stems[b]]}${BRANCHES_H[b]}</span>
        <span class="pname">${chart.palaceOf[b]}${b === chart.shen ? '<em class="shen">身</em>' : ''}</span></div>
        <div class="stars">${mains}${minors || ''}</div>
        <div class="dx-age">${dx ? dx.startAge + '~' + dx.endAge : ''}</div>
      </div>`;
    }
    const gz = (p) => STEMS_H[p.stem] + BRANCHES_H[p.branch];
    const center = `<div class="center" style="grid-row:2/4;grid-column:2/4">
      <h2>命盤</h2>
      <p>양력 ${solar.year}.${solar.month}.${solar.day} / 음력 ${lunar.year}년 ${lunar.isLeap ? '윤' : ''}${lunar.month}월 ${lunar.day}일 ${BRANCHES[hourIdx]}시 (${chart.input.gender})</p>
      <p>${STEMS[chart.yearStem]}${BRANCHES[chart.yearBranch]}년 ${ZODIAC[chart.yearBranch]}띠 · <b>${chart.bureau.name}</b> · 대한 ${chart.forward ? '순행' : '역행'}</p>
      <p class="sihua-line">${chart.sihua.map(s => `<i class="sh sh-${s.type}">${s.type}</i>${s.star}`).join(' ')}</p>
      <p class="pillars">참고 사주: ${gz(fp.year)}년 ${gz(fp.month)}월 ${gz(fp.day)}일 ${gz(fp.hour)}시 <small>(월주 절입 근사)</small></p>
    </div>`;
    $('#chart').innerHTML = cells + center;
    $('#chart-wrap').classList.remove('hidden');
  }

  /* ---------- 이벤트 ---------- */
  function selectedSections() {
    const keys = $$('.chip.on').map(c => c.dataset.key);
    return keys.length ? keys : Object.keys(AN.SECTIONS);
  }

  function run() {
    try {
      const inp = collectInput();
      const res = compute(inp);
      renderChart(res);
      let noteHtml = res.notes.length
        ? `<div class="notes"><b>불확실성·전제 안내</b><ul>${res.notes.map(n => `<li>${n}</li>`).join('')}</ul></div>` : '';
      $('#report').innerHTML = noteHtml + AN.render(res.chart, selectedSections());
      $('#report').classList.remove('hidden');
      $('#chart-wrap').scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      alert(e.message);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    // 칩 토글
    $$('.chip').forEach(chip => chip.addEventListener('click', () => {
      if (chip.dataset.key === 'all') {
        const turnOn = !$$('.chip:not([data-key=all])').every(c => c.classList.contains('on'));
        $$('.chip:not([data-key=all])').forEach(c => c.classList.toggle('on', turnOn));
      } else {
        chip.classList.toggle('on');
      }
    }));
    $('#time-unknown').addEventListener('change', toggleTimeMode);
    $('#analyze-btn').addEventListener('click', run);
    toggleTimeMode();
  });
})();

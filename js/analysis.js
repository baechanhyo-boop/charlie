/* =========================================================
 * analysis.js — 명반 → 분석 리포트 생성
 * (브라우저 전용: lunar.js, ziwei.js, texts.js 이후 로드)
 * ========================================================= */

const AN = (() => {

  const B = BRANCHES;        // 한글 지지
  const BH = BRANCHES_H;     // 한자 지지
  const SH = STEMS_H;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function palaceLabel(chart, branch) {
    const stem = SH[chart.__stems[branch]];
    return `${chart.palaceOf[branch]}(${stem}${BH[branch]}·${B[branch]}궁)`;
  }

  /** 궁의 주성 목록(공궁이면 대궁 차용) + 표시 문자열 */
  function mainsOf(chart, branch) {
    const own = chart.mains[branch] || [];
    if (own.length) return { stars: own, borrowed: false, label: own.join('·') };
    const opp = chart.mains[(branch + 6) % 12] || [];
    return { stars: opp, borrowed: true, label: opp.length ? opp.join('·') + ' (대궁 차용)' : '공궁' };
  }

  function minorsOf(chart, branch) { return chart.minors[branch] || []; }

  /** 해당 궁에 있는 생년사화 배지 */
  function sihuaBadges(chart, branch) {
    return chart.sihua.filter(s => s.branch === branch)
      .map(s => `${s.star} ${s.type}`);
  }

  function starSentences(stars, field) {
    return stars.map(nm => {
      const t = STAR[nm];
      if (!t) return '';
      return `<b>${nm}</b>(${t.keyword}): ${t[field]}`;
    }).filter(Boolean);
  }

  const NOW_YEAR = new Date().getFullYear();

  /** 세는나이 */
  function koreanAge(chart, year) { return year - chart.input.lunarYear + 1; }
  function yearOfAge(chart, age) { return chart.input.lunarYear + age - 1; }

  function currentDaxian(chart) {
    const age = koreanAge(chart, NOW_YEAR);
    return chart.daxian.find(d => age >= d.startAge && age <= d.endAge) || chart.daxian[0];
  }

  /* ---------- 섹션 1: 명반의 뼈대 ---------- */
  function secFrame(chart) {
    const m = mainsOf(chart, chart.ming);
    const minors = minorsOf(chart, chart.ming);
    let html = `<h3>① 명반의 뼈대</h3>`;
    html += `<p><b>명궁(命宮)</b>은 <b>${palaceLabel(chart, chart.ming)}</b>에 서며, 주성은 <b>${m.label}</b>입니다.`;
    if (m.borrowed) html += ` 명궁이 공궁(주성 없음)이라 대궁(천이궁)의 별을 빌려 봅니다 — 환경과 바깥 인연의 영향이 큰 명입니다.`;
    if (minors.length) html += ` 명궁에 함께 앉은 보좌·살성: ${minors.join(', ')}.`;
    html += `</p>`;
    if (chart.shen === chart.ming) {
      html += `<p><b>신궁(身宮)</b>이 명궁과 같은 자리입니다(자시생 특유). 겉과 속, 초년과 후년의 지향이 일치해 인생의 방향이 한 우물로 모입니다 — 잘 풀리면 집중, 안 풀리면 시야가 좁아지는 양날의 검입니다.</p>`;
    } else {
      html += `<p><b>신궁(身宮)</b>은 ${palaceLabel(chart, chart.shen)}에 있습니다. 중년 이후 삶의 무게중심이 이 궁의 주제로 이동합니다.</p>`;
    }
    html += `<p><b>오행국</b>: <b>${chart.bureau.name}</b>. ${BUREAU_TEXT[chart.bureau.num]} 대한(10년 운)은 ${chart.bureau.num}세부터 시작하며, 이 명반은 <b>${chart.forward ? '순행' : '역행'}</b>합니다.</p>`;
    html += `<p><b>생년 사화(四化)</b> — ${SH[chart.yearStem]}간(干) 기준:</p><ul>`;
    for (const s of chart.sihua) {
      const meaning = SIHUA_MEANING[s.type];
      const inPalace = s.palace ? (SIHUA_IN_PALACE[s.palace] || {})[s.type] : null;
      html += `<li><b>${s.star} ${s.type}</b> → ${s.palace ? palaceLabel(chart, s.branch) : '반내 미배치'}. ${meaning}.` +
        (inPalace ? ` <b>${s.palace}</b>에 들었으니: ${inPalace}.` : '') + `</li>`;
    }
    html += `</ul>`;
    const ji = chart.sihua[3];
    if (ji.palace) {
      html += `<p class="warn">특히 <b>${ji.star} 화기</b>가 <b>${ji.palace}</b>에 앉은 것이 이 명반의 급소입니다. 이 궁의 주제가 평생 반복되는 시험 문제로 출제됩니다.</p>`;
    }
    return html;
  }

  /* ---------- 섹션 2: 타고난 성격 ---------- */
  function secPersonality(chart) {
    const m = mainsOf(chart, chart.ming);
    const fude = mainsOf(chart, chart.branchOfPalace['복덕궁']);
    const minors = minorsOf(chart, chart.ming);
    let html = `<h3>② 타고난 성격</h3>`;
    if (!m.stars.length) {
      html += `<p>명궁이 완전한 공궁이라 환경 적응형의 인생입니다.</p>`;
      return html;
    }
    html += `<h4>겉모습 (남이 보는 나)</h4><ul>` +
      starSentences(m.stars, 'outer').map(s => `<li>${s}</li>`).join('') +
      starSentences(m.stars, 'seen').map(s => `<li>${s}</li>`).join('') + `</ul>`;
    html += `<h4>속마음 (나만 아는 나)</h4><ul>` +
      starSentences(m.stars, 'inner').map(s => `<li>${s}</li>`).join('') + `</ul>`;
    if (fude.stars.length) {
      html += `<p>정신세계를 관장하는 <b>복덕궁</b>에는 <b>${fude.label}</b>이 있어, 혼자 있을 때의 내면 풍경은 이 별들의 색을 띱니다: ` +
        fude.stars.map(nm => STAR[nm] ? STAR[nm].inner : '').filter(Boolean).join(' ') + `</p>`;
    }
    html += `<h4>강점</h4><ul>` + starSentences(m.stars, 'strength').map(s => `<li>${s}</li>`).join('') + `</ul>`;
    html += `<h4>약점</h4><ul>` + starSentences(m.stars, 'weakness').map(s => `<li>${s}</li>`).join('') + `</ul>`;
    if (minors.length) {
      html += `<h4>명궁의 보좌·살성이 더하는 색</h4><ul>` +
        minors.map(nm => MINOR_TEXT[nm] ? `<li>${MINOR_TEXT[nm]}</li>` : '').join('') + `</ul>`;
    }
    return html;
  }

  /* ---------- 대한 한 구간 서술 ---------- */
  function describeDaxian(chart, d, depth) {
    const m = mainsOf(chart, d.branch);
    const minors = minorsOf(chart, d.branch);
    const badges = sihuaBadges(chart, d.branch);
    const y1 = yearOfAge(chart, d.startAge), y2 = yearOfAge(chart, d.endAge);
    let html = `<div class="dx"><h4>${d.startAge}세~${d.endAge}세 (${y1}~${y2}년) — ${palaceLabel(chart, d.branch)} 대한</h4>`;
    html += `<p>${DAXIAN_PALACE_THEME[d.palace]}</p>`;
    if (m.stars.length) {
      html += `<p>이 궁을 지키는 별은 <b>${m.label}</b>: ` +
        m.stars.map(nm => STAR[nm] ? STAR[nm].daxian : '').filter(Boolean).join(' ') + `</p>`;
    }
    if (badges.length) {
      html += `<p class="badge-line">이 궁에 생년 ${badges.join(', ')}이(가) 앉아 있어 이 10년의 강도가 배가됩니다.` +
        (badges.some(b => b.includes('화기')) ? ' <b>화기가 걸린 대한</b> — 이 시기의 시련이 인생 전체의 숙제를 압축해 보여줍니다.' : '') + `</p>`;
    }
    if (depth === 'deep') {
      if (minors.length) {
        html += `<p>동궁한 보좌·살성: ` + minors.map(nm => MINOR_TEXT[nm] || nm).join(' / ') + `</p>`;
      }
      // 대한 사화 (궁간 기준)
      const stem = chart.__stems[d.branch];
      const dsh = SIHUA_TABLE_REF[stem];
      html += `<p><b>대한 사화(${SH[stem]}간)</b>:</p><ul>`;
      ['화록', '화권', '화과', '화기'].forEach((t, i) => {
        const star = dsh[i];
        let b = -1;
        for (let k = 0; k < 12; k++) {
          if ((chart.mains[k] || []).includes(star) || (chart.minors[k] || []).includes(star)) { b = k; break; }
        }
        if (b >= 0) {
          html += `<li>대한 ${t}: <b>${star}</b> → ${palaceLabel(chart, b)} — ${t === '화기' ? '이 10년의 함정이 걸리는 자리' : t === '화록' ? '이 10년의 기회가 열리는 자리' : t === '화권' ? '이 10년 동안 힘이 실리는 자리' : '이 10년의 명예·귀인이 오는 자리'}.</li>`;
        }
      });
      html += `</ul>`;
    }
    html += `</div>`;
    return html;
  }

  /* ---------- 섹션 3: 과거 ---------- */
  function secPast(chart) {
    const cur = currentDaxian(chart);
    let html = `<h3>③ 과거 — 지나온 대한의 흐름</h3>`;
    html += `<p>현재 세는나이 <b>${koreanAge(chart, NOW_YEAR)}세</b>. ${chart.bureau.num}세부터 대한이 ${chart.forward ? '순행' : '역행'}으로 흘러왔습니다.</p>`;
    for (const d of chart.daxian) {
      if (d.order >= cur.order) break;
      html += describeDaxian(chart, d, 'brief');
    }
    if (cur.order === 1) html += `<p>아직 첫 대한 안에 있어 과거 대한 서술은 생략합니다.</p>`;
    return html;
  }

  /* ---------- 섹션 4: 현재 ---------- */
  function secPresent(chart) {
    const cur = currentDaxian(chart);
    let html = `<h3>④ 현재 대한 — 지금 인생의 주제</h3>`;
    html += describeDaxian(chart, cur, 'deep');
    // 올해 유년
    const age = koreanAge(chart, NOW_YEAR);
    const yb = ((NOW_YEAR - 4) % 12 + 12) % 12;
    const ji = chart.sihua[3];
    html += `<p><b>올해(${NOW_YEAR}년, ${age}세)</b> 유년 태세는 ${palaceLabel(chart, yb)}을 지나갑니다.`;
    if (ji.branch === yb) html += ` <b>생년 화기궁과 겹치는 해</b> — 올해는 그 궁의 주제(${ji.palace})에서 무리한 확장을 삼가는 것이 좋습니다.`;
    else if (ji.branch === (yb + 6) % 12) html += ` 생년 화기궁을 정면으로 충(沖)하는 해 — ${ji.palace} 관련 이슈가 수면 위로 올라올 수 있습니다.`;
    html += `</p>`;
    return html;
  }

  /* ---------- 섹션 5: 미래 ---------- */
  function secFuture(chart) {
    const cur = currentDaxian(chart);
    let html = `<h3>⑤ 미래 — 다음 두 대한과 결실기</h3>`;
    const nexts = chart.daxian.filter(d => d.order > cur.order).slice(0, 2);
    for (const d of nexts) html += describeDaxian(chart, d, 'deep');
    // 결실기 추정: 생년 화록이 앉은 궁 / 관록·재백궁을 지나는 대한
    const lu = chart.sihua[0];
    const fruits = chart.daxian.filter(d =>
      d.branch === lu.branch || d.palace === '관록궁' || d.palace === '재백궁');
    if (fruits.length) {
      const list = fruits.map(d => `${d.startAge}~${d.endAge}세(${yearOfAge(chart, d.startAge)}~${yearOfAge(chart, d.endAge)}년, ${d.palace}${d.branch === lu.branch ? ' — 생년 화록궁' : ''})`).join(', ');
      html += `<p><b>인생의 결실기</b>: 생년 화록(${lu.star})이 앉은 궁과 재백·관록궁을 지나는 대한이 수확기입니다 → <b>${list}</b>. 이 구간에 들어오는 기회는 놓치지 말고, 이전 대한은 그 준비 기간으로 쓰는 것이 이 명반의 정석입니다.</p>`;
    }
    return html;
  }

  /* ---------- 섹션 6: 세부 운세 ---------- */
  function secDetails(chart) {
    let html = `<h3>⑥ 세부 운세</h3>`;
    const P = (name) => {
      const b = chart.branchOfPalace[name];
      return { b, m: mainsOf(chart, b), minors: minorsOf(chart, b), badges: sihuaBadges(chart, b) };
    };
    const block = (title, name, field, extra) => {
      const p = P(name);
      let h = `<h4>${title} — ${palaceLabel(chart, p.b)}${p.m.borrowed ? ' (공궁 → 대궁 차용)' : ''}</h4>`;
      if (p.m.stars.length) h += `<ul>` + starSentences(p.m.stars, field).map(s => `<li>${s}</li>`).join('') + `</ul>`;
      if (p.badges.length) h += `<p class="badge-line">이 궁의 생년 사화: <b>${p.badges.join(', ')}</b> — ${p.badges.map(bd => {
        const type = bd.split(' ')[1];
        return (SIHUA_IN_PALACE[name] || {})[type] || '';
      }).filter(Boolean).join(' / ')}</p>`;
      const bad = p.minors.filter(x => ['경양','타라','화성','령성','지공','지겁'].includes(x));
      const good = p.minors.filter(x => ['좌보','우필','문창','문곡','천괴','천월','녹존','천마'].includes(x));
      if (good.length) h += `<p>돕는 별: ${good.map(x => MINOR_TEXT[x]).join(' ')}</p>`;
      if (bad.length) h += `<p class="warn">흔드는 별: ${bad.map(x => MINOR_TEXT[x]).join(' ')}</p>`;
      if (extra) h += extra;
      return h;
    };

    // 재물
    let extraWealth = '';
    const lucunB = Object.keys(chart.minors).find(k => chart.minors[k].includes('녹존'));
    if (lucunB !== undefined) extraWealth += `<p>녹존이 ${palaceLabel(chart, +lucunB)}에 있어, 이 궁의 주제와 연결된 수입원이 평생의 곳간입니다.</p>`;
    html += block('재물운', '재백궁', 'wealth', extraWealth);

    // 건강
    const jib = P('질액궁');
    let extraHealth = '';
    const ji = chart.sihua[3];
    if (ji.palace === '질액궁') extraHealth += `<p class="warn">생년 화기가 질액궁에 들어 건강이 평생의 제1 과제입니다. 정기검진을 미루지 마세요.</p>`;
    extraHealth += `<p>나이대별로는 질액궁·화기궁을 지나는 대한(` +
      chart.daxian.filter(d => d.palace === '질액궁' || d.branch === ji.branch)
        .map(d => `${d.startAge}~${d.endAge}세`).join(', ') +
      `)에 몸의 경고가 집중되기 쉽습니다.</p>`;
    html += block('건강운', '질액궁', 'health', extraHealth);

    // 배우자
    let extraSp = '';
    for (let b2 = 0; b2 < 12; b2++) {
      const mm = chart.minors[b2] || [];
      if (mm.includes('홍란') && chart.palaceOf[b2]) {
        extraSp += `<p>홍란이 ${palaceLabel(chart, b2)}에 있어 혼인·경사의 기운은 이 궁의 시기·주제와 함께 움직입니다.</p>`;
        break;
      }
    }
    html += block('배우자운', '부처궁', 'spouse', extraSp);

    // 자식
    html += block('자식운', '자녀궁', 'children');

    // 불안의 근원
    const fu = P('복덕궁');
    let hFu = `<h4>불안과 고난의 근본 원인 — 복덕궁 ${palaceLabel(chart, fu.b)} & 화기</h4>`;
    if (fu.m.stars.length) {
      hFu += `<p>복덕궁의 <b>${fu.m.label}</b>은 당신 마음의 기본 배경음입니다: ` +
        fu.m.stars.map(nm => STAR[nm] ? STAR[nm].inner : '').filter(Boolean).join(' ') + `</p>`;
    }
    if (ji.palace) {
      hFu += `<p>그리고 <b>${ji.star} 화기</b>가 ${ji.palace}에 앉아, ${(SIHUA_IN_PALACE[ji.palace] || {})['화기'] || '그 궁의 주제가 반복적으로 시험에 듭니다'}. 불안의 뿌리를 다스리려면 이 주제를 회피하지 말고 시스템(문서화·검진·정기 점검)으로 관리해야 합니다.</p>`;
    }
    html += hFu;
    return html;
  }

  /* ---------- 섹션 7: 조심할 시기와 결정 ---------- */
  function secTiming(chart) {
    const ji = chart.sihua[3];
    let html = `<h3>⑦ 조심해야 할 시기와 결정</h3>`;
    const risky = [];
    for (let y = NOW_YEAR; y <= NOW_YEAR + 15; y++) {
      const yb = ((y - 4) % 12 + 12) % 12;
      const reasons = [];
      if (yb === ji.branch) reasons.push(`생년 화기(${ji.star})궁과 태세 동궁`);
      if (yb === (ji.branch + 6) % 12) reasons.push(`생년 화기궁을 충(沖)`);
      // 대한 교체 해
      const age = koreanAge(chart, y);
      const dx = chart.daxian.find(d => d.startAge === age);
      if (dx) reasons.push(`대한 교체기(${dx.palace} 대한 진입) — 운의 판이 바뀌는 과도기`);
      if (reasons.length) risky.push({ y, age, reasons });
    }
    if (risky.length) {
      html += `<p>앞으로 15년 중 아래 해는 <b>큰 계약·투자·이직·보증</b> 같은 되돌리기 어려운 결정을 한 템포 늦추는 것이 좋습니다:</p><ul>`;
      for (const r of risky) html += `<li><b>${r.y}년(${r.age}세)</b> — ${r.reasons.join(' / ')}</li>`;
      html += `</ul>`;
    }
    html += `<p>구체적 지침:</p><ul>`;
    if (ji.palace === '부모궁' || ji.palace === '전택궁') {
      html += `<li><b>문서·계약</b>: 화기가 문서 관련 궁(${ji.palace})에 걸려 있어, 계약서·등기·보증 관련 실수가 이 명반의 대표적 함정입니다. 모든 서류는 제3자 검토를 거치고, 남의 빚보증은 평생 금물입니다.</li>`;
    } else {
      html += `<li><b>문서·계약</b>: 위 위험 연도에는 계약 조건을 서면으로 명확히 하고 구두 약속에 의존하지 마세요.</li>`;
    }
    html += `<li><b>투자</b>: ${ji.palace === '재백궁' ? '화기가 재백궁에 있어 "잃지 않는 투자"가 원칙 — 레버리지·몰빵은 이 명이 가장 크게 다치는 길입니다.' : '재백궁 대한과 위험 연도가 겹치는 해에는 신규 투자보다 기존 자산 정리가 우선입니다.'}</li>`;
    html += `<li><b>이직·창업</b>: 대한 교체기 첫 1년은 새 판의 규칙이 아직 안 보이는 시기 — 결심은 하되 실행은 교체기 2년 차 이후가 안전합니다.</li>`;
    html += `<li><b>건강</b>: 질액궁 대한·화기 충 연도에 건강검진을 몰아서 배치하세요. 이 명반에서 병은 "갑자기"가 아니라 "미뤄서" 옵니다.</li>`;
    html += `</ul>`;
    return html;
  }

  const SECTIONS = {
    frame: { title: '① 명반의 뼈대', fn: secFrame },
    personality: { title: '② 타고난 성격', fn: secPersonality },
    past: { title: '③ 과거 (대한 흐름)', fn: secPast },
    present: { title: '④ 현재 대한', fn: secPresent },
    future: { title: '⑤ 미래와 결실기', fn: secFuture },
    details: { title: '⑥ 세부 운세', fn: secDetails },
    timing: { title: '⑦ 조심할 시기·결정', fn: secTiming },
  };

  function render(chart, keys) {
    return keys.map(k => SECTIONS[k] ? `<section class="report-sec">${SECTIONS[k].fn(chart)}</section>` : '').join('');
  }

  return { render, SECTIONS, currentDaxian, koreanAge };
})();

/* 대한 사화 계산에 쓰는 참조 (ziwei.js의 SIHUA_TABLE와 동일) */
const SIHUA_TABLE_REF = {
  0: ['염정','파군','무곡','태양'],
  1: ['천기','천량','자미','태음'],
  2: ['천동','천기','문창','염정'],
  3: ['태음','천동','천기','거문'],
  4: ['탐랑','태음','우필','천기'],
  5: ['무곡','탐랑','천량','문곡'],
  6: ['태양','무곡','태음','천동'],
  7: ['거문','태양','문곡','문창'],
  8: ['천량','자미','좌보','무곡'],
  9: ['파군','거문','태음','탐랑'],
};

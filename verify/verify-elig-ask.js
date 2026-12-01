/* 자격 확인 도우미 — 눌러서 실제로 되는가 (2026-09-17 · 노션 AI-1)
   짝은 elig-ask.js · app.js(reqRow·openEligAsk) · style.css 끝 묶음

   🔴 글자만 보는 검사(test-collector 「자격 묻기」 절)는 **무엇을 물을 수 있나**까지만 안다.
      값이 저장되고 줄 색이 바뀌는지는 브라우저로만 잴 수 있다.

   이 검사가 정말로 막는 것 넷:
     · 적어도 안 풀리는 줄에 **단추가 붙는 것** — 학생이 적었는데 화면이 그대로다
     · 미확인 줄을 **여기 다시 나열하는 것** — 위 자격 블록이 이미 보여 준다(두 번 그려 화면이 배로 길어졌다)
     · 저장해도 **위 자격 블록이 안 바뀌는 것** — 눈금은 거기 있다
     · 적은 값이 **그 공고에만 남는 것** — 프로필에 저장돼 다른 공고에도 쓰여야 한다
     · 공고 팝업을 **갈아치우는 것** — 적는 동안에도 보던 공고가 그대로 있어야 한다

   🔴 공고 id 를 박지 않는다 — 마감되면 목록에서 내려가 그때부터 검사가 죽는다.
      `askableForSch` 가 비지 않은 공고를 그때그때 고르고, 하나도 없으면 건너뛴다고 알린다.
   🔴 판정을 베끼지 않는다 — 앱의 `requirementMatch`·`askableForSch` 를 그대로 불러 쓴다.
   🔴 PORT 를 반드시 준다 — 8123 은 다른 워크트리 서버일 수 있다. */
const { chromium } = require('playwright-core');
const { assertOwnServer, dismissNotify } = require('./onboard-helper.js');

const PORT = process.env.PORT || 8123;
const EXE = process.env.CHROME_PATH;

/* 온보딩 **선택 칸을 비워 둔** 학생 — 이 기능이 있는 이유가 이 상태다 */
const PROFILE = {
  school: '한국외국어대학교', campus: '서울', track: 'humanities', major: '경영학과',
  year: 3, status: '재학',
  gpa: null, credits: null, bracket: null, birthYear: null,
  nationality: null, region: null, regionCity: null,
  flags: [], scholarships: [],
  common: { studentId: '', birth: '', phone: '', email: '', bank: '', account: '' },
};

let pass = 0; const fails = [];
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fails.push(name + (extra ? ` — ${extra}` : '')); console.log(`  ✕ ${name}${extra ? ` — ${extra}` : ''}`); }
};

async function seed(page) {
  await page.evaluate((prof) => {
    localStorage.setItem('handaejang.v1', JSON.stringify({
      profile: prof, consent: { sensitive: false }, applications: [], saved: [],
    }));
    localStorage.removeItem('handaejang.resume');
  }, PROFILE);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#bottom-nav:not([hidden])');
  await dismissNotify(page);
}

(async () => {
  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: EXE });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'networkidle' });
  await seed(page);

  console.log('\n■ 자격 확인 도우미');

  /* ── 대상 고르기 — 물을 칸이 둘 이상인 공고를 쓴다(칸 하나짜리는 저장 뒤
     단추가 사라지는 것만 보게 돼 '남은 칸' 경로를 못 잰다) ── */
  const target = await page.evaluate(() => {
    const hit = allScholarships()
      .map((s) => ({ id: s.id, ask: askableForSch(s, state.profile) }))
      .filter((x) => x.ask.length >= 1);
    return hit.length ? hit[0] : null;
  });
  if (!target) {
    console.log('  ⓘ 물을 칸이 있는 공고가 하나도 없어 건너뜁니다 (마감으로 목록이 비었을 수 있습니다)');
    await browser.close();
    process.exit(0);
  }

  await page.evaluate((id) => openDetail(id), target.id);
  await page.waitForSelector('#detail-sheet:not([hidden])');

  /* ① 입구는 **자격 블록 아래 한 줄** 하나다 (2026-09-18 개발자 지시).
     🔴 줄마다 단추를 달지 않는다 — 아래 한 줄이 같은 일을 해서 중복이었다. */
  const entry = await page.evaluate(() => ({
    one: document.querySelectorAll('#detail-sheet [data-elig-open]').length,
    perLine: document.querySelectorAll('#detail-sheet .r-elig [data-elig-ask]').length,
    label: (document.querySelector('[data-elig-open]') || {}).textContent || '',
  }));
  ok('입구는 자격 블록 아래 한 줄이다', entry.one === 1, `${entry.one}개`);
  ok('  줄마다 단추를 달지 않는다 (중복)', entry.perLine === 0, `${entry.perLine}개`);
  ok('  맞춰 볼 자격 수를 말한다 (2026-11-15 · 예전 「미확인 자격」 — 개발자 결정 11-02)', /맞춰 볼 자격/.test(entry.label) && !/미확인/.test(entry.label), entry.label.trim());

  /* ② 누르면 공고 팝업 **안에서** 펼쳐진다 (팝업을 갈아치우지 않는다) */
  const titleBefore = await page.evaluate(() =>
    (document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '');
  await page.click('#detail-sheet [data-elig-open]');
  await page.waitForSelector('#detail-sheet .elig-ask-on');
  const stillThere = await page.evaluate(() =>
    (document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '');
  ok('펼쳐도 보던 공고가 그대로 있다 (팝업을 갈아치우지 않는다)',
    !!titleBefore && stillThere === titleBefore, `${titleBefore} → ${stillThere}`);
  const opened = await page.evaluate(() => ({
    head: (document.querySelector('.elig-ask-head') || {}).textContent || '',
    lines: document.querySelectorAll('.elig-ask-lines li').length,
    inputs: document.querySelectorAll('[data-elig-field]').length,
    save: !!document.querySelector('[data-elig-save]'),
  }));
  ok('  펼친 머리줄도 같은 것을 말한다', /맞춰 볼 자격/.test(opened.head), opened.head.trim());
  ok('  미확인 줄을 여기 다시 나열하지 않는다 (위 자격 블록이 이미 보여 준다)',
    opened.lines === 0, `${opened.lines}줄`);
  ok('  물을 칸이 그려져 있다', opened.inputs > 0, `${opened.inputs}칸`);
  ok('  저장 단추가 있다', opened.save);
  /* 🔴 닫는 길이 둘이다 (2026-09-18 개발자 지시) — 머리줄 화살표와 「나중에 하기」 */
  const ways = await page.evaluate(() => ({
    later: !!document.querySelector('.elig-ask-later'),
    chev: document.querySelectorAll('.elig-ask .elig-chev').length,
  }));
  ok('  「나중에 하기」 로도 접을 수 있다', ways.later);
  ok('  화살표 아이콘이 있다 (글자 아님)', ways.chev === 1, `${ways.chev}개`);

  /* 「나중에 하기」 를 눌러도 접힌다 — 그리고 다시 펼 수 있어야 한다 */
  await page.click('.elig-ask-later');
  await page.waitForTimeout(400);
  const byLater = await page.evaluate(() => ({
    on: !!document.querySelector('.elig-ask-on'),
    one: !!document.querySelector('[data-elig-open]'),
  }));
  ok('  「나중에 하기」 를 누르면 접힌다', !byLater.on && byLater.one);
  await page.click('#detail-sheet [data-elig-open]');
  await page.waitForSelector('#detail-sheet .elig-ask-on');

  /* 🔴 앱이 하는 말을 늘리지 않는다 — 시트에 설명·약속 문장이 없어야 한다 */
  const sheetText = await page.evaluate(() => document.querySelector('.elig-ask').innerText);
  ok('  장담하는 문장이 없다 (받을 수 있는지 / 알 수 있어요)',
    !/받을 수 있는지|알 수 있어요|정확해져/.test(sheetText));
  ok('  다른 공고에 적용된다는 안내를 넣지 않았다 (2026-09-17 개발자 결정)',
    !/다른 공고/.test(sheetText));

  /* 눈금은 **위 자격 블록**이다 — 저장하면 거기 줄이 ✓·✕ 로 바뀌어야 한다 */
  const eligRows = () => page.evaluate(() => [...document.querySelectorAll('#detail-sheet .r-elig')]
    .map((li) => ({ t: li.textContent.trim(), cls: li.className })));
  const before = { rows: await eligRows(),
    n: await page.evaluate(() => (document.querySelector('.elig-ask-head b') || {}).textContent) };
  ok('  숫자와 판정 없는 줄 수가 같다',
    String(before.rows.filter((r) => /r-req/.test(r.cls)).length) === String(before.n),
    `숫자 ${before.n} · 판정 없는 줄 ${before.rows.filter((r) => /r-req/.test(r.cls)).length}`);

  /* ④ 적고 저장하면 그 줄이 **자리를 지키며 색만** 바뀐다 */
  const filled = await page.evaluate(() => {
    const VAL = { gpa: '4.0', credits: '18', bracket: '3', birthYear: '2003',
      nationality: 'korean', major: '경영학과', regionCity: '동대문구', region: '서울', parentRegion: '서울', originRegion: '서울' };
    const els = [...document.querySelectorAll('[data-elig-field]')];
    els.forEach((el) => { el.value = VAL[el.dataset.eligField] || '1'; });
    /* 🔴 처지 칸도 **같이** 답해야 「물을 것이 없다」가 된다 — 여기를 빠뜨리면
       스칼라만 채우고 "남은 칸 0" 이라 부르게 된다(처지 종류가 늘자 실제로 그랬다). */
    for (const k of new Set([...document.querySelectorAll('[data-elig-trait]')]
      .map((b) => b.dataset.eligTrait))) {
      document.querySelector(`[data-elig-trait="${k}"][data-elig-val="0"]`).click();
    }
    return els.map((el) => el.dataset.eligField);
  });
  await page.click('[data-elig-save]');
  await page.waitForTimeout(400);

  const after = { rows: await eligRows(),
    n: await page.evaluate(() => (document.querySelector('.elig-ask-head b') || {}).textContent),
    saveBtn: await page.evaluate(() => !!document.querySelector('[data-elig-save]')),
    later: await page.evaluate(() => !!document.querySelector('.elig-ask-later')),
    /* 「물을 칸」은 스칼라 입력칸 + 처지 칸이다 — 한쪽만 세면 남아 있는데 없다고 부른다 */
    inputs: await page.evaluate(() => document.querySelectorAll('[data-elig-field]').length
      + new Set([...document.querySelectorAll('[data-elig-trait]')].map((b) => b.dataset.eligTrait)).size) };
  ok('저장하면 위 자격 블록의 그 줄이 판정된다 (눈금은 거기 있다)',
    after.rows.filter((r) => /r-ok|r-bad/.test(r.cls)).length
      > before.rows.filter((r) => /r-ok|r-bad/.test(r.cls)).length,
    `판정된 줄 ${before.rows.filter((r) => /r-ok|r-bad/.test(r.cls)).length} → ${after.rows.filter((r) => /r-ok|r-bad/.test(r.cls)).length}`);
  ok('  줄의 차례가 그대로다',
    after.rows.map((r) => r.t.replace(/^[✓✕]\s*/, '')).join('|')
      === before.rows.map((r) => r.t.replace(/^[✓✕]\s*/, '')).join('|'));
  ok('  미확인 숫자가 줄었다', Number(after.n) < Number(before.n), `${before.n} → ${after.n}`);
  ok('  물을 칸이 없으면 아래 줄을 통째로 없앤다 (「나중에 하기」만 남으면 안 된다)',
    after.inputs > 0 ? (after.saveBtn && after.later) : (!after.saveBtn && !after.later),
    `남은 칸 ${after.inputs} · 저장 ${after.saveBtn} · 나중에 ${after.later}`);

  /* ⑤ 적은 값은 **프로필에** 남는다 — 그래서 다른 공고에도 쓰인다 */
  const saved = await page.evaluate((keys) => {
    const p = JSON.parse(localStorage.getItem('handaejang.v1')).profile;
    return keys.map((k) => [k, p[k]]);
  }, filled);
  ok('적은 값이 프로필에 저장된다', saved.every(([, v]) => v !== null && v !== undefined && v !== ''),
    saved.map(([k, v]) => `${k}=${v}`).join(' '));
  ok('  숫자 칸은 숫자로 저장된다 (글자로 넣으면 판정이 안 된다)',
    saved.filter(([k]) => ['gpa', 'credits', 'bracket', 'birthYear'].includes(k))
      .every(([, v]) => typeof v === 'number'),
    saved.map(([k, v]) => `${k}:${typeof v}`).join(' '));

  /* ⑥ 다시 열면 그 칸은 안 묻는다 — 같은 값을 두 번 묻지 않는다 */
  const again = await page.evaluate((id) => {
    const sch = allScholarships().find((s) => s.id === id);
    return askableForSch(sch, state.profile);
  }, target.id);
  ok('이미 적은 칸은 다시 묻지 않는다', again.every((k) => !filled.includes(k)),
    `다시 묻는 칸: ${JSON.stringify(again)}`);

  /* ⑦ 접으면 공고는 그대로 있고 한 줄로 돌아간다 */
  await page.click('[data-elig-close]');
  await page.waitForTimeout(400);
  const closed = await page.evaluate(() => ({
    on: !!document.querySelector('.elig-ask-on'),
    one: !!document.querySelector('[data-elig-open]'),
    title: (document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '',
  }));
  /* 🔴 물을 것이 남았으면 한 줄로, 다 적었으면 **자리를 없앤다** — 눌러도 빈 칸만
     나오는 단추를 남기지 않는다. 위에서 칸을 다 채웠으므로 여기서는 사라지는 쪽이다. */
  ok('접으면 펼침이 닫힌다', !closed.on);
  ok('  다 적었으면 단추 자리도 없앤다 (눌러도 빈 칸뿐인 단추를 남기지 않는다)',
    after.inputs > 0 ? closed.one : !closed.one,
    `남은 칸 ${after.inputs} · 단추 ${closed.one}`);
  ok('  그래도 공고는 그대로다', closed.title === titleBefore, closed.title);

  /* ⑧ 국가장학금 신청 항목 (2026-10-15 · 노션 G-14 결정 ②) — 프로필에 없는 '행동'을 예/아니요로 묻고, 그 답이 위 자격 블록의 줄을 판정한다.
     🔴 공고 id 를 박지 않는다 — 그 항목을 물을 수 있는 공고를 그때그때 고른다(없으면 건너뛴다고 알린다).
     세 상태를 본다: 안 답함 → 표시 없음(r-req) · 「예」 → ✓(r-ok) · 「아니요」 → ✕(r-bad). 프로필은 매번 새로 심는다. */
  const KOSAF_ROW = '국가장학금[^.]{0,24}신청|지원\\s?구간 통지';
  const kosafTarget = await page.evaluate(() => {
    const hit = allScholarships().map((s) => ({ id: s.id, ask: askableForSch(s, state.profile) }))
      .find((x) => x.ask.includes('trait:kosafApplied'));
    return hit ? hit.id : null;
  });
  if (!kosafTarget) console.log('  ⓘ 국가장학금 신청을 물을 공고가 없어 ⑧ 을 건너뜁니다 (마감으로 목록이 비었을 수 있습니다)');
  else {
    const kosafRows = () => page.evaluate((re) => [...document.querySelectorAll('#detail-sheet .r-elig')]
      .filter((li) => new RegExp(re).test(li.textContent)).map((li) => li.className), KOSAF_ROW);
    const answer = async (val) => {
      await seed(page);
      await page.evaluate((id) => openDetail(id), kosafTarget);
      await page.waitForSelector('#detail-sheet:not([hidden])');
      const before = await kosafRows();
      await page.click('#detail-sheet [data-elig-open]');
      await page.waitForSelector('#detail-sheet .elig-ask-on');
      const label = await page.evaluate(() => [...document.querySelectorAll('.elig-ask-yn > span')].map((s) => s.textContent));
      await page.click(`[data-elig-trait="kosafApplied"][data-elig-val="${val}"]`);
      await page.click('[data-elig-save]');
      await page.waitForTimeout(400);
      const after = await kosafRows();
      const saved = await page.evaluate(() => (JSON.parse(localStorage.getItem('handaejang.v1')).profile.traits || {}).kosafApplied);
      return { before, after, label, saved };
    };
    const yes = await answer('1');
    ok('국가장학금 신청 — 묻기 상자에 「이번 학기 국가장학금 신청」 항목이 뜬다 (기존 처지 항목과 같은 예/아니요 알약)',
      yes.label.includes('이번 학기 국가장학금 신청'), yes.label.join(' / '));
    ok('  답하기 전에는 그 줄에 표시가 없다', yes.before.length > 0 && yes.before.every((c) => /r-req/.test(c)), yes.before.join(' / ') || '줄 없음');
    ok('  「예」 로 저장하면 그 줄이 ✓ 가 된다', yes.after.some((c) => /r-ok/.test(c)) && !yes.after.some((c) => /r-bad/.test(c)), yes.after.join(' / ') || '줄 없음');
    ok('  답이 프로필 traits 에 true 로 남는다', yes.saved === true, String(yes.saved));
    const no = await answer('0');
    ok('  「아니요」 로 저장하면 그 줄이 ✕ 가 된다', no.after.some((c) => /r-bad/.test(c)) && !no.after.some((c) => /r-ok/.test(c)), no.after.join(' / ') || '줄 없음');
    ok('  답이 프로필 traits 에 false 로 남는다', no.saved === false, String(no.saved));
  }

  /* ⑨ 지금 주소에 산 지 (2026-11-13 · 선조치 후 보고) — 값이 숫자인 선택 칸(선택지 = RESIDENCE_SPANS · 저장값 = 칸의 하한 개월).
     🔴 데이터 파일을 고치지 않고 **화면 안에서만** 표본 공고 하나를 상시 제도 목록 끝에 붙여 잰다(마감·실데이터에 안 기댄다) — 판정은 앱 그대로 */
  const RESID_LINE = '선발 공고일 기준 옹진군에 주민등록을 두고 3년 이상 연속적으로 실거주 하고 있는 자';
  const residAnswer = async (val) => {
    await page.evaluate((prof) => {
      localStorage.setItem('handaejang.v1', JSON.stringify({ profile: prof, consent: { sensitive: false }, applications: [], saved: [] }));
      localStorage.removeItem('handaejang.resume');
    }, Object.assign({}, PROFILE, { region: '인천', regionCity: '옹진군' }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#bottom-nav:not([hidden])');
    await dismissNotify(page);
    await page.evaluate((line) => {
      NATIONAL_SCHOLARSHIPS.push(Object.assign({}, NATIONAL_SCHOLARSHIPS[0], { id: 'zz-resid-probe', name: '거주 기간 표본', program: false, eligibility: {}, eligibilityLines: [line] }));
      openDetail('zz-resid-probe');
    }, RESID_LINE);
    await page.waitForSelector('#detail-sheet:not([hidden])');
    const row = () => page.evaluate(() => [...document.querySelectorAll('#detail-sheet .r-elig')].filter((li) => /옹진군/.test(li.textContent)).map((li) => li.className));
    const before = await row();
    await page.click('#detail-sheet [data-elig-open]');
    await page.waitForSelector('#detail-sheet .elig-ask-on');
    const sel = await page.evaluate(() => {
      const s = document.querySelector('select[data-elig-field="residenceMonths"]');
      return s ? { label: s.closest('.elig-ask-row').querySelector('span').textContent, opts: [...s.options].map((o) => `${o.value}:${o.textContent}`) } : null;
    });
    if (sel) await page.selectOption('select[data-elig-field="residenceMonths"]', val);
    await page.click('[data-elig-save]');
    await page.waitForTimeout(400);
    const after = await row();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('handaejang.v1')).profile.residenceMonths);
    return { before, sel, after, saved };
  };
  const r36 = await residAnswer('36');
  const wantOpts = await page.evaluate(() => [':'].concat(RESIDENCE_SPANS.map((x) => `${x.months}:${x.label}`)));
  ok('거주 기간 — 시·군이 맞은 `3년 이상 연속 실거주` 줄에 「지금 주소 거주 기간」 선택 칸이 뜬다 (선택지 = RESIDENCE_SPANS)',
    !!r36.sel && r36.sel.label === '지금 주소 거주 기간' && JSON.stringify(r36.sel.opts) === JSON.stringify(wantOpts), JSON.stringify(r36.sel));
  ok('  답하기 전에는 그 줄에 표시가 없다 (시·군만 맞으면 모름)', r36.before.length > 0 && r36.before.every((c) => /r-req/.test(c)), r36.before.join(' / ') || '줄 없음');
  ok('  「3~5년」 으로 저장하면 그 줄이 ✓ 가 되고 프로필에 숫자 36 으로 남는다', r36.after.some((c) => /r-ok/.test(c)) && r36.saved === 36, `${r36.after.join(' / ')} · ${JSON.stringify(r36.saved)}`);
  const r0 = await residAnswer('0');
  /* 🔴 모자라도 ✕ 는 아니다 (2026-11-13 리뷰) — 질문은 「지금 주소」, 요건은 「옹진군에 산 지」라 같은 군 안에서 이사한 학생은 더 오래 살았을 수 있다 */
  ok('  「1년 미만」 으로 저장해도 ✕ 가 아니라 모름(표시 없음)이고 0 으로 남는다 (0 은 답이다 — 비운 것과 다르다)', r0.after.length > 0 && r0.after.every((c) => !/r-bad|r-ok/.test(c)) && r0.saved === 0, `${r0.after.join(' / ')} · ${JSON.stringify(r0.saved)}`);

  /* ⑩ 보여 줄 자격 줄이 0개면 질문도 칸도 없다 (2026-11-15 개발자 제보 "지원자격을 못읽은경우에도 내용 없는 지원자격 칸이 있음").
     저장된 줄이 전부 화면에서 걸러지는 공고(서류 안내·※ 예외 조각)에서도 그 줄의 낱말(선원)로 질문 거리가 잡혀
     「지원 자격 — 미확인 자격 0」 만 남은 빈 칸이 그려졌다(실측 4건). 표본은 화면 안에서만 붙인다(실데이터에 안 기댄다) */
  const emptyBox = await page.evaluate(() => {
    NATIONAL_SCHOLARSHIPS.push(Object.assign({}, NATIONAL_SCHOLARSHIPS[0], { id: 'zz-empty-elig', name: '빈 자격 칸 표본', program: false, eligibility: {},
      eligibilityLines: ['※순직·장해선원 및 해양수산청의 승·하선 공인을 받은 경우 생략가능'] }));
    const sch = findSch('zz-empty-elig');
    openDetail('zz-empty-elig');
    const sheet = document.querySelector('#detail-sheet');
    return { askable: askableForSch(sch, state.profile).length, shown: requirementLines(sch, null, { all: true }).length,
      box: !!sheet.querySelector('.sheet-verdict'), ask: !!sheet.querySelector('.elig-ask'), title: /빈 자격 칸 표본/.test(sheet.textContent) };
  });
  ok('빈 자격 칸 — 표본이 그 처지다(질문 거리는 잡히는데 화면에 보일 자격 줄은 0개)', emptyBox.askable > 0 && emptyBox.shown === 0 && emptyBox.title, JSON.stringify(emptyBox));
  ok('  그러면 「지원 자격」 칸도 「미확인 자격 0」 버튼도 그리지 않는다', !emptyBox.box && !emptyBox.ask, JSON.stringify(emptyBox));

  /* ⑪ 시트가 옆으로 끌리지 않는다 (2026-11-15 개발자 제보 "글이 오른쪽 화면을 넘어가는 경우 … 화면 전체가 함께 움직임").
     끊을 데 없는 긴 낱말(주소 · 띄어쓰기 없는 한글 파일 이름)이 목록 칸을 밀어 시트 폭이 793/390 까지 늘었다 — 줄이 접혀야 한다 */
  const wide = await page.evaluate(() => {
    openDetail('zz-resid-probe');
    const sheet = document.querySelector('#detail-sheet');
    const ul = sheet.querySelector('.reason-list');
    if (!ul) return null;
    for (const t of ['https://example.com/' + 'a'.repeat(300), '2026학년도2학기복지장학금개인정보이용및제공동의서'.repeat(4) + '.hwp']) {
      const li = document.createElement('li'); li.textContent = t; ul.appendChild(li);
    }
    return { sw: sheet.scrollWidth, cw: sheet.clientWidth };
  });
  ok('가로 넘침 — 긴 주소·띄어쓰기 없는 파일 이름이 든 줄이 있어도 시트 폭이 화면 폭을 넘지 않는다', !!wide && wide.sw <= wide.cw, JSON.stringify(wide));

  /* ⑫ AI 클릭 질문 (6-2 · 2026-11-30 · 설계 docs/designs/ai-click-questions.md) — 6번 AI 가 카드 자격 줄마다 낸 질문(cardRead.asks)이
     엔진이 모름으로 두고 **엔진이 묻지 않는** 줄에만 같은 상자에 뜬다. 표본은 화면 안에서만 붙인다(실데이터에 안 기댄다) */
  const AI_L1 = '본교 미래설계 프로그램 수료자', AI_L3 = '본교 행복관 입주 학생', AI_L2 = '평점 3.0 이상';
  const aiOpen = async (traits) => {
    await page.evaluate((prof) => {
      localStorage.setItem('handaejang.v1', JSON.stringify({ profile: prof, consent: { sensitive: false }, applications: [], saved: [] }));
      localStorage.removeItem('handaejang.resume');
    }, Object.assign({}, PROFILE, { traits }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#bottom-nav:not([hidden])');
    await dismissNotify(page);
    await page.evaluate(([l1, l2, l3]) => {
      const opts = [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'no' }, { label: '잘 모르겠어요', verdict: 'unknown' }];
      const lines = [l1, l2, l3];
      NATIONAL_SCHOLARSHIPS.push(Object.assign({}, NATIONAL_SCHOLARSHIPS[0], { id: 'zz-ai-ask', name: 'AI 질문 표본', program: false, eligibility: {}, eligibilityLines: lines,
        cardRead: { eligibility: lines, asks: [
          { line: l1, q: '미래설계 프로그램을 수료했나요?', options: opts, fact: null, quote: l1 },
          { line: l2, q: '평점이 3.0 이상인가요?', options: opts, fact: null, quote: l2 },
          { line: l3, q: '행복관에 사나요?', options: [{ label: '예', verdict: 'yes' }, { label: '아니요', verdict: 'unknown' }, { label: '잘 모르겠어요', verdict: 'unknown' }], fact: 'trait:dorm', quote: l3 }] } }));
      openDetail('zz-ai-ask');
    }, [AI_L1, AI_L2, AI_L3]);
    await page.waitForSelector('#detail-sheet:not([hidden])');
  };
  const aiRow = (re) => page.evaluate((src) => [...document.querySelectorAll('#detail-sheet .r-elig')].filter((li) => new RegExp(src).test(li.textContent)).map((li) => li.className).join(' '), re);
  await aiOpen({});
  const aiN = await page.evaluate(() => (document.querySelector('[data-elig-open] b') || {}).textContent);
  await page.click('#detail-sheet [data-elig-open]');
  await page.waitForSelector('#detail-sheet .elig-ask-on');
  const aiBox = await page.evaluate(() => {
    const box = document.querySelector('#detail-sheet .elig-ask-on');
    return { text: box.innerText, ai: [...box.querySelectorAll('[data-elig-ai]')].map((b) => b.textContent.trim()),
      traitQ: [...box.querySelectorAll('.elig-ask-yn > span')].map((s) => s.textContent) };
  });
  ok('AI 질문 — 「맞춰 볼 자격 n」 이 AI 질문 줄까지 센다(평점 칸 1 + AI 질문 2 = 3)', aiN === '3', aiN);
  ok('  펼치면 AI 질문 문구와 보기 셋(예·아니요·잘 모르겠어요)이 보인다', /미래설계 프로그램을 수료했나요\?/.test(aiBox.text) && JSON.stringify(aiBox.ai.slice(0, 3)) === JSON.stringify(['예', '아니요', '잘 모르겠어요']), JSON.stringify(aiBox));
  ok('  엔진이 묻는 줄(평점 — 평점 칸이 뜬다)에는 AI 질문이 안 붙는다', !/평점이 3\.0 이상인가요/.test(aiBox.text), aiBox.text);
  ok('  처지에 이은 질문은 AI 문구가 아니라 앱 표준 질문(처지 이름표)으로 묻는다', !/행복관에 사나요/.test(aiBox.text) && aiBox.traitQ.some((t) => /기숙사/.test(t)), JSON.stringify(aiBox.traitQ));
  ok('  화면에 「모름」·「적용됨」 글자가 없다', !/모름|적용됨/.test(aiBox.text), aiBox.text);
  await page.click('#detail-sheet [data-elig-ai][data-elig-opt="0"]');
  await page.click('[data-elig-save]');
  await page.waitForTimeout(400);
  const aiAfter = { row: await aiRow('미래설계'), saved: await page.evaluate(() => JSON.parse(localStorage.getItem('handaejang.v1')).profile.lineAnswers) };
  ok('  「예」를 누르고 저장하면 그 줄이 ✓ 가 되고 답은 공고별로 남는다', /r-ok/.test(aiAfter.row) && aiAfter.saved && aiAfter.saved['zz-ai-ask'] && aiAfter.saved['zz-ai-ask'][AI_L1] === '예', JSON.stringify(aiAfter));
  await aiOpen({ dorm: true });
  const dormDone = { row: await aiRow('행복관'), n: await page.evaluate(() => (document.querySelector('[data-elig-open] b') || {}).textContent) };
  ok('  처지 답(기숙사 예)이 이미 있으면 묻지 않고 그 줄을 푼다(✓ · 남은 질문 2)', /r-ok/.test(dormDone.row) && dormDone.n === '2', JSON.stringify(dormDone));

  /* ⑬ 목록에서 빠진 공고의 AI 질문 답은 앱을 열 때 지운다 (2026-12-01 개발자 지시 — 안 지우면 폰에 쌓인다). 목록에 있는 공고·담아 둔 공고의 답은 남는다.
     공고 id 는 박지 않는다 — 지금 실린 등록 공고 하나를 화면에서 고른다 */
  const liveId = await page.evaluate(() => (registeredList[0] || {}).id || '');
  await page.evaluate(([prof, id]) => {
    const la = { 'zz-gone-notice': { 줄: '예' }, 'zz-kept-saved': { 줄: '예' }, 'act:https://gone.example/1': { 줄: '예' } };
    if (id) la[id] = { 줄: '아니요' };
    localStorage.setItem('handaejang.v1', JSON.stringify({ profile: Object.assign({}, prof, { lineAnswers: la }), consent: { sensitive: false }, applications: [], saved: [{ id: 'zz-kept-saved', at: Date.now() }] }));
    localStorage.removeItem('handaejang.resume');
  }, [PROFILE, liveId]);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#bottom-nav:not([hidden])');
  await page.waitForFunction(() => typeof registeredList !== 'undefined' && registeredList.length > 0 && liveActivities && Array.isArray(liveActivities.items), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const pruned = await page.evaluate(() => Object.keys((JSON.parse(localStorage.getItem('handaejang.v1')).profile.lineAnswers) || {}).sort());
  ok('답 정리 — 목록에서 빠진 장학 공고·활동 글의 답은 지워지고 · 실려 있는 공고와 담아 둔 공고의 답은 남는다',
    !!liveId && JSON.stringify(pruned) === JSON.stringify([liveId, 'zz-kept-saved'].sort()), JSON.stringify({ liveId, pruned }));

  console.log(`\n${fails.length ? `✕ 실패 ${fails.length}건` : `✓ 전부 통과 (${pass}항목)`}`);
  fails.forEach((f) => console.log(`   - ${f}`));
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('드라이버가 넘어졌습니다:', e.message); process.exit(1); });

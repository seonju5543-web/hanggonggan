/* 양식 채우기 — 원본 쪽 그림 위에 답 얹기 (양식 5단계 · 시안 B/C · 2026-10-31 · formfill.js)

   재는 것: ① 빈칸을 찾은 PDF 에만 「양식 채우기」 단추가 선다(찾지 못한 파일은 단추가 없다 — 칸을 지어내지 않는다)
           ② 화면: 쪽 그림 수·칸 수가 로봇 장부(fields.json)와 같다 · 학적정보 칸이 먼저 채워진다 · 아래 탭이 숨는다
           ③ 목록에서 고치면 그림 위도 같이 바뀌고 되돌리기가 뜨며 기기 장부(state.formFills)에 남는다 · 되돌리면 학적정보 값으로
           ④ 남은 칸 알약이 빈 칸 수를 말한다 · 폰에선 서랍(손잡이로 펼침) · 넓은 폭에선 사이드바 · 인쇄 CSS 가 쪽 그림만 남긴다
   🔴 공고 id 를 박지 않는다 — 로봇 장부(data/forms-pdf/index.json + fields.json)에서 빈칸 있는 공고를 그때그때 고른다.
      고를 것이 없으면 **실패로** 찍는다(조용히 건너뛰면 빈 화면을 상대로 초록불 — verify-kosaf 선발공고문 절의 교훈).
   🔴 학적정보 자동 채움은 **지어내지 않는다** — 프로필에 없는 칸(주소 등)은 빈 채로 남아 '남은 칸'에 들어간다.
   실행: 앱을 띄우고(python3 -m http.server <포트>) CHROME_PATH=... PORT=<포트> node verify/verify-formfill.js */
const { chromium } = require('playwright-core');
const { assertOwnServer, dismissNotify } = require('./onboard-helper.js');
const PORT = process.env.PORT || 8123;   // 워크트리마다 서버 포트가 다르다 — 박아 두면 남의 코드를 잰다

let fail = 0;
const eq = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) { fail++; console.log(`  ✕ ${label}\n      받은 값: ${JSON.stringify(got)}\n      기대 값: ${JSON.stringify(want)}`); }
  else console.log(`  ✓ ${label}`);
};

const PROFILE = {
  name: '김한장', school: '한국외국어대학교', campus: '', track: 'humanities', major: '영어학과',
  year: 3, status: '재학', gpa: 3.2, bracket: 6, credits: 14, region: '서울', parentRegion: '서울',
  regionCity: '강서구', parentRegionCity: '강서구',
  nationality: 'korean', birthYear: 2004, flags: [], cert: false, exchange: false,
  common: { studentId: '202412345', phone: '010-1234-5678', birth: '2004-03-01', email: 'kim@example.com', bank: '국민은행', account: '123-45-67890' },
};

(async () => {
  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true });
  let page = await ctx.newPage();
  const errors = [];
  /* 오류 듣기는 탭마다 — ⑤ 에서 새 탭으로 다시 켤 때도 같은 것을 단다(빠지면 「콘솔 오류 없음」이 새 탭을 못 본다) */
  const watch = (pg) => {
    pg.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text()); });
  };
  watch(page);
  await page.addInitScript((p) => {
    localStorage.setItem('handaejang.v1', JSON.stringify({ profile: p, applications: [] }));
    localStorage.removeItem('handaejang.resume');
  }, PROFILE);
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#screen-home:not([hidden])', { timeout: 8000 });
  await dismissNotify(page);
  await page.waitForTimeout(1500);

  console.log('■ ① 빈칸을 찾은 PDF 에만 「양식 채우기」 단추');
  /* 대상은 로봇 장부에서 고른다 — 앱이 아는 공고(allScholarships) 가운데 fields.json 에 빈칸이 있는 첫 파일 */
  const target = await page.evaluate(async () => {
    const idx = await (await fetch('data/forms-pdf/index.json', { cache: 'no-store' })).json();
    let noField = null;
    for (const id of Object.keys(idx.items || {})) {
      const s = allScholarships().find((x) => x.id === id);
      /* 「신청 준비 시작」 단추는 마감 전·신청 절차가 있는 공고에만 열린다 — 끝난 공고를 고르면 ① 이 헛돈다(2026-11-16 · 선원가족 요강이 10-30 마감으로 읽혀 닫혔다) */
      if (!s || dday(s.deadline).days < 0 || s.noApply) continue;
      const r = await fetch(`data/forms-pdf/${id}/fields.json`, { cache: 'no-store' });
      if (!r.ok) { noField = noField || { id }; continue; }
      const fj = await r.json();
      const rel = Object.keys(fj.files).find((k) => fj.files[k].fields.length);
      if (!rel) { noField = noField || { id }; continue; }
      const F = fj.files[rel];
      const auto = F.fields.filter((f) => f.key);
      return { id, rel, pages: F.pages.length, n: F.fields.length, keyed: auto.length, keys: auto.map((f) => f.key), labels: F.fields.map((f) => f.label), nameKeyed: F.fields.filter((f) => f.label === '이름' && f.key === 'name').length, noField };
    }
    return null;
  });
  eq('검사할 공고가 있다 (빈칸을 찾은 신청서 PDF — 없으면 이 검사는 무의미하다)', !!target, true);
  if (!target) { await browser.close(); process.exit(1); }
  console.log(`   · ${target.id} · ${target.rel} · ${target.pages}쪽 · 빈칸 ${target.n}(학적정보 ${target.keyed})`);
  await page.evaluate((id) => openDetail(id), target.id);
  await page.waitForSelector('#detail-sheet.show', { timeout: 4000 });
  await page.waitForTimeout(400);
  const applyBtn = await page.$('#detail-sheet .btn-primary');
  eq('상세 시트에 「신청 준비 시작」 단추가 있다', /신청 준비/.test(applyBtn ? await applyBtn.textContent() : ''), true);
  await applyBtn.click();
  await page.waitForSelector('.fill-slot', { timeout: 4000 });
  await page.waitForTimeout(1200);   // fields.json 도착
  const slots = await page.$$eval('.fill-slot', (e) => e.map((x) => ({ file: x.dataset.file, hidden: x.hidden, btn: !!x.querySelector('.fill-open') })));
  eq('「원본 양식 그대로 보기」 줄마다 단추 자리가 있다', slots.length > 0, true);
  eq('🔴 빈칸을 찾은 파일에만 단추가 선다 (못 찾은 파일은 자리가 숨는다 — 칸을 지어내지 않는다)',
    slots.every((s) => (s.file.endsWith(target.rel) ? (!s.hidden && s.btn) : true)) && slots.filter((s) => !s.hidden).every((s) => s.btn), true);
  const btnText = await page.$eval(`.fill-slot[data-file$="${target.rel}"] .fill-open`, (b) => b.textContent);
  /* 2026-11-20 개발자 "ㅇㅇ 지워" — 단추 안 작은 글씨(빈칸 n개 · 학적정보로 n개 먼저)를 뺐다. 빈칸 수는 화면 안 「남은 칸 n」이 말한다(아래 ②) */
  eq('  단추 글자는 「양식 채우기」 한 마디(작은 글씨 없음)', btnText.trim(), '양식 채우기');

  console.log('\n■ ② 화면 — 쪽 그림 위 칸 · 학적정보로 먼저 채움');
  await page.click(`.fill-slot[data-file$="${target.rel}"] .fill-open`);
  await page.waitForSelector('#screen-formfill:not([hidden])', { timeout: 4000 });
  await page.waitForTimeout(600);
  const scr = await page.evaluate(() => ({
    pages: document.querySelectorAll('#fill-pages .fillp-page').length,
    fields: document.querySelectorAll('#fill-pages .fillp-field').length,
    list: document.querySelectorAll('#fill-list li').length,
    imgs: [...document.querySelectorAll('#fill-pages img')].map((i) => i.getAttribute('src')),
    navHidden: document.querySelector('#bottom-nav').hidden,
    sheetOpen: document.querySelector('#detail-sheet').classList.contains('show'),
    scale: getComputedStyle(document.querySelector('#fill-pages .fillp-page')).getPropertyValue('--ffpt').trim(),
    byLabel: [...document.querySelectorAll('#fill-pages .fillp-field')].map((e) => [e.getAttribute('aria-label'), e.value]),
    left: document.querySelector('#fill-left').textContent,
    title: document.querySelector('#fill-title').textContent,
  }));
  eq('쪽 그림 수가 장부와 같다', scr.pages, target.pages);
  eq('칸 수가 장부와 같다 (그림 위 · 목록 둘 다)', [scr.fields, scr.list], [target.n, target.n]);
  eq('  쪽 그림은 그 공고 폴더의 WebP 다', scr.imgs.every((s) => s.startsWith(`data/forms-pdf/${target.id}/`) && /\.(webp|png)$/.test(s)), true);
  eq('  아래 탭이 숨고 시트는 닫혀 있다', [scr.navHidden, scr.sheetOpen], [true, false]);
  eq('  글자 크기는 쪽 그림 폭을 따라간다 (--ffpt 가 쪽마다 계산돼 있다)', /^\d*\.?\d+px$/.test(scr.scale) && scr.scale !== '1px', true);
  eq('  화면 머리에 공고 이름이 있다', scr.title.length > 0, true);
  const nameVals = scr.byLabel.filter(([l]) => l === '이름').map(([, v]) => v);
  /* 🔴 「이름」 칸이라고 다 학생 이름이 아니다(2026-12-01 실측 — 삼성꿈장학재단 신청서: 3쪽은 학생 이름(key name) · 5쪽은 학생이 아닌 사람의 이름(key 없음)).
     장부가 학생 이름이라 한 칸(key name)만 채워지고, 나머지 「이름」 칸은 비어 있어야 한다 — 남의 이름 칸에 학생 이름을 지어 넣지 않는다 */
  if (target.labels.includes('이름')) eq('🔴 학생 이름 칸(장부의 key name)은 학적정보 이름으로 먼저 채워지고 · 그 밖의 「이름」 칸은 비어 있다',
    [nameVals.filter((v) => v === PROFILE.name).length, nameVals.filter((v) => v !== PROFILE.name).every((v) => v === '')], [target.nameKeyed, true]);
  const emptyKeyed = await page.evaluate(() => [...document.querySelectorAll('#fill-pages .fillp-field')].filter((e) => !e.value).length);
  const leftN = Number((scr.left.match(/\d+/) || [0])[0]);
  eq('「남은 칸」 알약이 빈 칸 수를 말한다', scr.left.startsWith('남은 칸') ? leftN : (scr.left === '다 채웠어요' ? 0 : -1), emptyKeyed);
  eq('  학적정보에 없는 칸은 비워 둔다 — 지어내지 않는다', scr.byLabel.filter(([l]) => l === '주소').every(([, v]) => v === ''), true);

  console.log('\n■ ③ 목록에서 고치면 그림 위도 바뀐다 · 되돌리기 · 기기 장부');
  /* 폰 폭에서 목록은 접힌 서랍 안이다 — 학생처럼 손잡이를 눌러 펼친 뒤 고친다(2026-11-16 · 칸이 적은 양식은 서랍이 안 굴러
     접힌 채로는 「되돌리기」를 누를 수 없다 · 예전 대상은 목록이 길어 접힌 서랍 안을 굴려 우연히 눌렸다) · ④ 는 접힌 서랍에서 시작하므로 끝에 다시 접는다 */
  await page.click('#fill-handle');
  await page.waitForTimeout(400);
  const fid = await page.$eval('#fill-list .fill-pin', (e) => e.dataset.fid);
  const before = await page.$eval(`#fill-pages .fillp-field[data-fid="${fid}"]`, (e) => e.value);
  await page.fill('#fill-list .fill-pin', '홍길동');
  await page.waitForTimeout(400);
  const after = await page.evaluate((fid) => ({
    over: document.querySelector(`#fill-pages .fillp-field[data-fid="${fid}"]`).value,
    undo: !document.querySelector(`#fill-list .fill-undo[data-fid="${fid}"]`).hidden,
    saved: (JSON.parse(localStorage.getItem('handaejang.v1')).formFills || {}),
  }), fid);
  eq('목록 칸을 고치면 그림 위 칸이 같은 값이 된다', after.over, '홍길동');
  eq('  자동으로 채운 값과 다르면 「되돌리기」가 뜬다', after.undo, true);
  eq('  기기 장부(state.formFills)에 공고·파일·칸으로 남는다', Object.values(after.saved).some((f) => f[fid] === '홍길동'), true);
  await page.click(`#fill-list .fill-undo[data-fid="${fid}"]`);
  await page.waitForTimeout(300);
  eq('  되돌리면 학적정보 값으로 돌아오고 단추가 숨는다',
    await page.evaluate((fid) => [document.querySelector(`#fill-pages .fillp-field[data-fid="${fid}"]`).value, document.querySelector(`#fill-list .fill-undo[data-fid="${fid}"]`).hidden], fid), [before, true]);
  /* 그림 위에서 고쳐도 목록이 따라온다 */
  await page.fill(`#fill-pages .fillp-field[data-fid="${fid}"]`, '이한장');
  await page.waitForTimeout(300);
  eq('그림 위 칸을 고치면 목록 칸이 같은 값이 된다', await page.$eval(`#fill-list .fill-pin[data-fid="${fid}"]`, (e) => e.value), '이한장');
  await page.click('#fill-handle');
  await page.waitForTimeout(400);

  console.log('\n■ ④ 폰은 서랍 · 넓은 폭은 사이드바 · 인쇄는 쪽 그림만');
  const drawer = await page.evaluate(() => { const p = document.querySelector('#fill-panel'); const r = p.getBoundingClientRect(); return { pos: getComputedStyle(p).position, open: p.classList.contains('open'), top: Math.round(r.top), vh: window.innerHeight, handle: getComputedStyle(document.querySelector('#fill-handle')).display }; });
  eq('폰(390px)에서 칸 목록은 아래 서랍이다 (접힌 채 · 손잡이만 보인다)', [drawer.pos, drawer.open, drawer.handle !== 'none', drawer.top > drawer.vh * 0.8], ['fixed', false, true, true]);
  await page.click('#fill-handle');
  await page.waitForTimeout(400);
  /* 🔴 서랍 높이는 칸 수만큼(최대 62vh) — 「화면 60% 위로 올라온다」로 재면 칸이 적은 공고를 고른 날 정상인데 빨갛다(2026-11-21 · 로봇 데이터만 바뀐 커밋에서 빨간불).
     칸 수와 상관없이 「끝까지 올라왔다」로 잰다: 숨김 이동(translateY)이 0 · 바닥이 화면 바닥 · 접혔을 때보다 위 */
  eq('  손잡이를 누르면 펼쳐진다 (끝까지 올라온다 — 칸 수와 상관없이)', await page.evaluate((closedTop) => { const p = document.querySelector('#fill-panel'); const r = p.getBoundingClientRect(); const m = new DOMMatrixReadOnly(getComputedStyle(p).transform);
    return [p.classList.contains('open'), Math.round(m.m42) === 0, Math.abs(Math.round(r.bottom) - window.innerHeight) <= 1, Math.round(r.top) < closedTop]; }, drawer.top), [true, true, true, true]);
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.waitForTimeout(400);
  const wide = await page.evaluate(() => { const p = document.querySelector('#fill-panel').getBoundingClientRect(); const g = document.querySelector('#fill-pages').getBoundingClientRect(); return { side: p.left > g.left + g.width - 2, pos: getComputedStyle(document.querySelector('#fill-panel')).position, handle: getComputedStyle(document.querySelector('#fill-handle')).display }; });
  eq('넓은 폭(1024px)에서는 오른쪽 사이드바다 (손잡이 없음)', [wide.side, wide.pos, wide.handle], [true, 'sticky', 'none']);
  const css = await page.evaluate(async () => (await (await fetch('style.css', { cache: 'no-store' })).text()));
  const printBlock = (css.match(/@media print \{[\s\S]*?\n\}/) || [''])[0];
  eq('인쇄 CSS 가 쪽 그림만 남기고 쪽마다 넘긴다 (결정 4 · 브라우저 인쇄 → PDF)', [/fill-pages/.test(printBlock), /break-after: page/.test(printBlock), /#bottom-nav/.test(printBlock)], [true, true, true]);
  eq('  「인쇄 · PDF 저장」 단추가 있다', await page.$eval('#btn-fill-print', (b) => b.textContent.trim()), '인쇄 · PDF 저장');
  eq('  화면 어디에도 「신청 완료」라 적지 않는다 (운영 원칙 1)', /신청 완료|제출 완료/.test(await page.$eval('#screen-formfill', (e) => e.innerText)), false);
  await page.click('#btn-fill-back');
  await page.waitForTimeout(400);
  eq('뒤로 가면 양식 화면이 닫히고 아래 탭이 돌아온다', await page.evaluate(() => [document.querySelector('#screen-formfill').hidden, document.querySelector('#bottom-nav').hidden]), [true, false]);

  console.log('\n■ ⑤ 쓰다가 나가도 남고 「이어서 쓰기」로 그대로 돌아온다 (2026-11-21 개발자 지시)');
  /* 🔴 치자마자(디바운스 0.25초 안) 뒤로 가도 남는가 — 고친 것을 되돌리면(ffFlush 를 뒤로 가기에서 빼면) 빨개진다 */
  await page.setViewportSize({ width: 390, height: 900 });
  await page.click(`.fill-slot[data-file$="${target.rel}"] .fill-open`).catch(() => {});
  if (await page.$('#screen-formfill[hidden]')) await page.evaluate(([id, rel]) => { const sch = fillTargetFor(id); return loadFormFields(sch).then(() => openFormFill(sch, `${id}/${rel}`)); }, [target.id, target.rel]);
  await page.waitForSelector('#screen-formfill:not([hidden])', { timeout: 4000 });
  /* 치기와 나가기를 한 순간에 — 디바운스(0.25초) 안에 나간다. 따로 누르면 그 사이 타이머가 먼저 돌아 고친 것이 빠져도 초록이다(red-green 으로 확인) */
  await page.evaluate((fid) => {
    resumeSave({ fill: null, fillOpen: null });   // 앞 단계가 남긴 기록을 비운다 — 아래 「장부에 적힌다」가 이 나가기의 저장만 재게(리뷰 2026-11-21)
    const el = document.querySelector(`#fill-pages .fillp-field[data-fid="${fid}"]`);
    el.value = '이어쓸값';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#btn-fill-back').click();
  }, fid);
  const kept = await page.evaluate((fid) => ({
    saved: Object.values(JSON.parse(localStorage.getItem('handaejang.v1')).formFills || {}).some((f) => f[fid] === '이어쓸값'),
    fill: (JSON.parse(localStorage.getItem('handaejang.resume') || '{}').fill || {}).schId || null,
  }), fid);
  eq('치자마자 뒤로 가도 쓴 값이 기기 장부에 남는다', kept.saved, true);
  eq('  이어보기 장부에 그 양식(공고)이 적힌다', kept.fill, target.id);
  /* 다시 켜기 = 같은 브라우저의 새 탭(기기 저장소는 같다) — 첫 탭의 시작 준비(프로필 심기·장부 비우기)는 그 탭에만 걸려 있어 새 탭에서는 안 돈다 */
  const page1 = page;
  page = await ctx.newPage();
  watch(page);
  await page1.close();
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#screen-home:not([hidden])', { timeout: 8000 });
  await dismissNotify(page);
  await page.waitForTimeout(1500);
  eq('다시 켜면 홈 히어로에 「이어서 쓰기」 줄이 있다', await page.evaluate(() => !document.querySelector('#hero-lines [data-k="draft"]').hidden), true);
  await page.evaluate(() => openHeroLine('draft'));
  await page.waitForSelector('#btn-hero-draft', { timeout: 4000 });
  await page.click('#btn-hero-draft');
  await page.waitForSelector('#screen-formfill:not([hidden])', { timeout: 6000 });
  await page.waitForTimeout(500);
  eq('  「이어서 쓰기」를 누르면 그 양식이 쓴 값 그대로 열린다', await page.$eval(`#fill-pages .fillp-field[data-fid="${fid}"]`, (e) => e.value), '이어쓸값');
  await page.click('#btn-fill-back');

  eq('콘솔 오류 없음', errors, []);
  await browser.close();
  console.log(fail ? `\n✕ 실패 ${fail}건` : '\n✓ 양식 채우기 검증 통과');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

/* 손짓과 움직임 검증 (2026-09-09) — 짝은 interactions.js · style.css 끝 묶음

   개발자 지적에서 시작한 작업이다: *"인스타그램과 달리 사람냄새가 안나 … 정적이고 ai스럽다."*
   넣은 것 셋을 여기서 지킨다(원래 넷 — ③ 마감 막대는 2026-09-11 개발자 지시로 뺐다):
     ① 당겨서 새로고침   ② 저장할 때 튕김과 진동   ④ 기다리는 동안의 뼈대
   ③ 자리는 이제 **막대가 되돌아오지 않는 것**과 **카드의 D-DAY 글자가 dday() 와 같은 것**을 지킨다.

   이 검사가 **정말로 막는 것**은 겉모습이 아니라 아래 넷이다:
     · 카드가 마감을 **두 가지로 말하는 것** — 막대가 되살아나거나 글자가 dday 와 어긋나는 것
     · 뼈대가 **굳는 것** — 못 받아 왔을 때 '불러오는 중'만 영영 보이는 상태
     · 당겨서 새로고침이 **시트를 뚫는 것** — 알림 동의 시트는 검사를 세 번 넘어뜨린 자리다
     · `.app` 에 transform 이 걸려 **하단 탭이 함께 밀리는 것** (fixed 가 죽는다)

   🔴 공고 id 를 박지 않는다 — 마감된 공고는 목록에서 내려가 그때부터 검사가 죽는다.
   🔴 판정을 베끼지 않는다 — 앱의 `dday`·`ddayWords` 를 그대로 불러 확인한다. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
const { assertOwnServer, dismissNotify, webfontBanner, bootGone } = require('./onboard-helper.js');
const inter = require('../interactions.js');

const PORT = process.env.PORT || 8123;
const EXE = process.env.CHROME_PATH;

const PROFILE = {
  school: '한국외국어대학교', campus: null, track: 'humanities', major: '',
  year: 3, status: '재학', gpa: 3.5, bracket: 5, flags: [], nationality: 'korean',
  region: '서울', parentRegion: '서울', birthYear: 2004,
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
  await bootGone(page);
  /* 알림 동의 시트는 부팅 2.9초 뒤에 떠서 이 누름을 가릴 수 있다 — 기본 시한(30초)을 다 기다리다 넘어지던 것(2026-12-23).
     짧게(4초) 눌러 보고, 막히면 시트를 내린 뒤 다시 누른다(세 번까지 · 셋째도 막히면 그 오류 그대로). 준비 단계만 튼튼하게 — 검사는 그대로 */
  for (let i = 0; ; i++) {
    try { await page.click('.nav-item[data-nav="home"]', { timeout: 4000 }); break; }
    catch (e) { if (i >= 2) throw e; await dismissNotify(page); }
  }
  await page.waitForSelector('#screen-home:not([hidden])');
  await page.waitForTimeout(250);
  await dismissNotify(page);
}

(async () => {
  /* ── ⓪ 브라우저가 필요 없는 것부터 — 막대가 되돌아오지 않았는가 (2026-09-11) ─────
     개발자 지시: "빨간색 마감 인터렉션 바를 지우고 마감 D-DAY 카운트만 남겨놓기".
     red-green: interactions.js 에 deadlineMeter 를 다시 만들거나 app.js 가 그것을 부르면 여기서 빨간불. */
  console.log('\n■ 마감 막대가 없다 (브라우저 없이)');
  const appSrc = require('./app-source.cjs').appSource();
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
  ok('interactions.js 가 막대 함수를 내보내지 않는다', !('deadlineMeter' in inter) && !('deadlineMeterHtml' in inter));
  ok('app.js 가 막대를 부르지 않는다', !/deadlineMeterHtml|dl-meter/.test(appSrc));
  ok('style.css 에 막대 규칙이 없다', !/\.dl-meter\s*[{,]/.test(cssSrc));
  ok('카드의 마감 글자는 dday() 의 label 그대로다 (D-DAY · D-n · 마감)',
    /function ddayWords\(d\) \{[\s\S]*?return d\.label;/.test(appSrc));

  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: EXE });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,           // 손짓 검사라 터치가 있는 기기여야 한다
    isMobile: true,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('CONSOLE: ' + m.text());
  });

  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
  await seed(page);
  await page.waitForTimeout(1400);          // 홈 합계의 countUp(900ms)이 멈출 때까지

  /* ── ① 카드의 마감 글자 — 화면 (2026-09-11) ─────────────────────────────
     🔴 앱의 `dday`·`ddayWords` 를 그대로 불러 '이 카드에 떠야 할 글자'를 만들고 실제와 대조한다.
        검사가 규칙을 따로 갖고 있으면 앱이 바뀔 때 조용히 갈라진다. */
  console.log('\n■ 카드의 D-DAY 글자 — 화면');
  await page.click('.nav-item[data-nav="explore"]');
  await page.waitForTimeout(400);

  const dueAudit = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#explore-list .sch-card')];
    let checked = 0, urgentOk = 0, urgentBad = 0; const wrong = [];
    for (const c of cards) {
      const sch = findSch(c.dataset.detail);
      if (!sch) continue;
      const d = dday(sch.deadline);
      const want = sch.program ? '상시 제도' : ddayWords(d);
      const el = c.querySelector('.sch-due');
      const got = el ? el.textContent.trim() : '';
      checked++;
      if (got !== want) wrong.push(`${sch.id} 기대='${want}' 실제='${got}'`);
      const shouldUrgent = !sch.program && d.days >= 0 && d.days <= 7;
      /* 마감을 모르면 마감 글자 자체가 없다(2026-11-15 · 예전 「기한 확인 중」) — 그때는 빨강일 수도 없다 */
      if (el ? el.classList.contains('urgent') === shouldUrgent : (!shouldUrgent && want === '')) urgentOk++; else urgentBad++;
      /* 맨 윗줄(적합도 자리)에 마감이 올라가면 안 된다 — 개발자 지시 */
      if (c.querySelector('.sch-top .sch-due')) wrong.push(`${sch.id} 마감이 맨 윗줄(적합도 자리)에 있다`);
      if (c.querySelector('.dl-meter')) wrong.push(`${sch.id} 막대가 되살아났다`);
    }
    return { cards: cards.length, checked, urgentOk, urgentBad, wrong };
  });
  ok('탐색에 카드가 있다', dueAudit.cards > 0, `${dueAudit.cards}장`);
  ok('마감 글자가 앱의 dday 와 한 글자도 안 어긋난다 (맨 윗줄에도 없고 막대도 없다)',
    dueAudit.wrong.length === 0, dueAudit.wrong.slice(0, 3).join(' · '));
  ok('7일 안쪽만 빨강(urgent) 이다', dueAudit.urgentBad === 0, `${dueAudit.urgentBad}장 어긋남`);

  /* 🔴 **픽스처를 주입해서 잰다** — 지금 데이터에 D-DAY·D-3 공고가 없을 수도 있다.
     그러면 위 대조가 '마감·D-20' 만 보고 통과한다. 조용한 검사는 통과가 아니라 무력해진 것이다. */
  const fixture = await page.evaluate(() => {
    const keep = registeredList.slice();
    /* 🔴 `toISOString()` 을 쓰지 말 것 — 그건 **UTC 날짜**이고 앱의 dday 는 폰의 오늘(현지)을 본다.
       한국 시간 자정~오전 9시에는 UTC 가 아직 어제라 픽스처가 하루씩 밀려 'D-DAY 인데 마감'
       이라는 **가짜 빨간불**이 났다(2026-09-12 00:12 KST 실측 3건). CI 는 UTC 라 아무도 못 봤다.
       `sv-SE` 는 현지 날짜를 YYYY-MM-DD 로 준다. */
    const iso = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('sv-SE');
    registeredList = keep.concat([
      { id: 'fixture-d0', name: '검사용 오늘 마감', provider: '검사', type: '교외', amount: '검사', amountValue: 0, deadline: iso(0) },
      { id: 'fixture-d3', name: '검사용 사흘 뒤 마감', provider: '검사', type: '교외', amount: '검사', amountValue: 0, deadline: iso(3) },
      { id: 'fixture-d20', name: '검사용 스무날 뒤 마감', provider: '검사', type: '교외', amount: '검사', amountValue: 0, deadline: iso(20) },
      { id: 'fixture-program', name: '검사용 상시 제도 (마감일 있음)', provider: '검사', type: '교외', amount: '검사', amountValue: 0, program: true, deadline: iso(3) },
    ]);
    renderExplore();
    const read = (id) => {
      const c = document.querySelector(`.sch-card[data-detail="${id}"]`);
      const el = c && c.querySelector('.sch-due');
      return { rendered: !!c, text: el ? el.textContent.trim() : '', urgent: !!(el && el.classList.contains('urgent')),
        color: el ? getComputedStyle(el).color : '', meter: !!(c && c.querySelector('.dl-meter')) };
    };
    const out = { d0: read('fixture-d0'), d3: read('fixture-d3'), d20: read('fixture-d20'), program: read('fixture-program') };
    registeredList = keep; renderExplore();
    return out;
  });
  ok('검사용 카드 넷이 실제로 그려졌다', [fixture.d0, fixture.d3, fixture.d20, fixture.program].every((x) => x.rendered));
  ok('오늘 마감은 D-DAY', fixture.d0.text === 'D-DAY', fixture.d0.text);
  ok('사흘 뒤는 D-3 · 빨강', fixture.d3.text === 'D-3' && fixture.d3.urgent, `${fixture.d3.text} urgent=${fixture.d3.urgent}`);
  ok('  빨간색이다 (--red #8f3a2e)', fixture.d3.color === 'rgb(143, 58, 46)', fixture.d3.color);
  ok('스무날 뒤는 D-20 · 빨강 아님', fixture.d20.text === 'D-20' && !fixture.d20.urgent, `${fixture.d20.text} urgent=${fixture.d20.urgent}`);
  ok('상시 제도는 마감일이 있어도 "상시 제도"', fixture.program.text === '상시 제도' && !fixture.program.urgent, fixture.program.text);
  ok('어느 카드에도 막대가 없다', ![fixture.d0, fixture.d3, fixture.d20, fixture.program].some((x) => x.meter));

  /* ── ② 저장할 때 튕김 ─────────────────────────────────────────────── */
  console.log('\n■ 저장 튕김');
  /* 🔴 목록이 비어 있으면 `$eval` 이 **그대로 예외를 던져** browser.close() 도 통과/실패
     요약도 안 나온다 — CLAUDE.md 가 verify-essay-ui 사례로 이미 경고한 유형이다.
     없으면 건너뛴다고 말하고 넘어간다(조용히 통과하지 않는다). */
  const saveId = await page.$eval('#explore-list .save-btn', (e) => e.dataset.save).catch(() => null);
  if (!saveId) {
    fails.push('탐색에 저장 단추가 없어 튕김을 재지 못했다 — 데이터나 화면을 확인할 것');
    console.log('  ✕ 저장 단추를 못 찾아 이 절을 재지 못했습니다');
  } else {
  const sel = `#explore-list .save-btn[data-save="${saveId}"]`;
  await page.click(sel);
  await page.waitForTimeout(60);
  ok('담으면 튕김 표시가 붙는다', await page.$eval(sel, (e) => e.classList.contains('pop')));
  ok('담긴 상태가 된다', await page.$eval(sel, (e) => e.getAttribute('aria-pressed') === 'true'));

  /* 🔴 해제까지 축하하듯 튕기면 무슨 일이 일어났는지 흐려진다 — 담을 때만 튕긴다 */
  await page.click(sel);
  await page.waitForTimeout(60);
  ok('해제할 때는 튕기지 않는다', await page.$eval(sel, (e) => !e.classList.contains('pop')));

  /* 연달아 두 번 담아도 두 번 다 튕겨야 한다(클래스를 한 번만 붙이면 두 번째가 조용하다) */
  await page.click(sel); await page.waitForTimeout(500);   // 애니메이션이 끝날 만큼
  await page.click(sel); await page.waitForTimeout(60);    // 해제
  await page.click(sel); await page.waitForTimeout(60);    // 다시 담기
  ok('연달아 담아도 매번 튕긴다', await page.$eval(sel, (e) => e.classList.contains('pop')));
  }

  /* ── ③ 뼈대 ───────────────────────────────────────────────────────────
     🔴 **정식 등록 목록에는 뼈대를 두지 않는다** — 2026-09-09 실측: `allScholarships()` 가
        data.js 의 상시 제도 6종을 동기로 먼저 내주므로 그 목록은 받아오기 중에도 비지 않는다.
        (처음에 "공고 오기 전 홈이 '없음'이라고 말한다"고 보고 뼈대를 넣었다가, 재 보고 걷어냈다.)
        기다림이 실제로 보이는 곳은 실시간 공고 구역 하나다 — 거기를 지킨다. */
  /* 🔴 **재는 자리를 옮겼다** (2026-09-12 · 노션 UI-16 → 2026-09-17 칸 합침). 실시간 공고는
     '전체' 목록 아래가 아니라 **'교내' 칸**에서만 그려진다(UI-16 이 '우리 학교' 칸으로 뺐고,
     2026-09-17 개발자 지시로 그 칸을 '교내'에 합쳤다). 뜻은 그대로다 — 기다리는 동안 뼈대,
     빈손이면 '없어요'. 필터를 안 옮기면 이 절이 통째로 빈손을 잰다. */
  /* 🔴 **자리가 홈으로 바뀌었다** (2026-09-18 개발자 지시 — 교내 칸에 외부 장학금이 섞여
     보여서 게시판 글을 홈으로 옮겼다). 그리는 함수도 `renderExplore` → `renderHome` 이다.
     ⚠️ 자리를 안 옮기면 이 절이 통째로 **빈손을 잰다**(옛 자리에는 아무것도 안 그려진다). */
  console.log('\n■ 기다리는 동안의 뼈대 (홈)');
  const skel = await page.evaluate(() => {
    const keep = liveNotices;
    const read = () => document.querySelector('#live-notices');

    liveNotices = null; renderHome();                       // 아직 안 온 상태
    const during = {
      skeleton: !!read().querySelector('.skel-list'),
      head: /게시판 공고/.test(read().textContent),
      lie: /없음/.test(read().textContent),
      reader: read().querySelector('.sr-only')?.textContent || '',
    };

    /* 받았는데 빈손 — 2026-11-15 결정 1 부터 이 구역은 「카드로 안 그리는 정식 공고」(feedOnlyFormal — 기한·자격을 다 모름)도 싣는다.
       빈손을 재려면 그 공고도 잠시 비운다(규칙은 앱의 feedOnlyFormal 그대로) */
    const keepReg = registeredList;
    registeredList = registeredList.filter((s) => !feedOnlyFormal(s, state.profile));
    liveNotices = { items: [], updatedAt: null }; renderHome();      // 받았는데 빈손
    const after = {
      skeleton: !!read().querySelector('.skel-list'),
      /* 🔴 2026-09-10 페이스리프트로 빈 상태 말투를 '없어요' 하나로 모았다
         (같은 '없다'를 없음/없어요/없습니다 세 가지로 말하고 있었다).
         재는 뜻은 그대로다 — **빈손으로 끝났으면 '없다'고 말한다**(뼈대가 굳지 않는다). */
      empty: /없어요|없음/.test(read().textContent),
    };

    registeredList = keepReg;
    liveNotices = keep; renderHome();
    return { during, after };
  });
  ok('공고가 오기 전에는 뼈대를 보여 준다', skel.during.skeleton);
  ok('그때도 구역 머리말은 자리를 지킨다 (없다가 갑자기 나타나지 않는다)', skel.during.head);
  ok('그때 "없음" 이라고 말하지 않는다 (없는 게 아니라 안 온 것이다)', !skel.during.lie);
  ok('낭독기에도 상태를 말한다', /불러오는/.test(skel.during.reader), skel.during.reader);
  ok('받아오기가 끝나면 뼈대가 걷힌다', !skel.after.skeleton);
  ok('빈손으로 끝났으면 "없음" 이 맞는 답이다 (뼈대가 굳지 않는다)', skel.after.empty);

  /* 🔴 못 받아 와도 뼈대가 굳으면 안 된다 — loadNotices 가 실패해도 빈 문서를 넣는지 본다.
     🔴 **보고 있는 화면이 홈이어야 한다** (2026-09-18 코드 리뷰가 잡았다).
        `loadNotices` 는 끝나고 `rerenderVisible()` 로 **지금 보이는 화면만** 다시 그린다.
        게시판 글은 2026-09-18 에 홈으로 옮겨졌으므로, 탐색 화면에 선 채로 재면 홈이
        다시 그려지지 않아 `#live-notices` 가 **앞 블록이 남긴 것 그대로**다 —
        그러면 `stuck` 이 늘 false 라 `loadNotices` 를 되돌려도 통과하는 무력한 관문이 된다.
        (2026-09-17 에도 같은 이유로 한 번 무력해졌다. 자리가 바뀌면 여기도 같이 옮긴다.) */
  await page.click('.nav-item[data-nav="home"]');
  await page.waitForSelector('#screen-home:not([hidden])');
  await page.waitForTimeout(300);
  const failClears = await page.evaluate(async () => {
    const keep = liveNotices;
    liveNotices = null;
    const realFetch = window.fetch;
    window.fetch = () => Promise.reject(new Error('오프라인 흉내'));
    await loadNotices();
    window.fetch = realFetch;
    const stuck = !!document.querySelector('#live-notices .skel-list');
    liveNotices = keep; renderHome();
    return stuck;
  });
  ok('받아오기가 실패해도 뼈대가 굳지 않는다', failClears === false);

  /* ── ④ 당겨서 새로고침 ────────────────────────────────────────────── */
  console.log('\n■ 당겨서 새로고침');
  await page.click('.nav-item[data-nav="home"]');
  await page.waitForSelector('#screen-home:not([hidden])');
  await page.waitForTimeout(300);

  ok('설치돼 있다', await page.evaluate(() => typeof installPullToRefresh === 'function'));

  /* 🔴 `.app` 에 transform 이 걸리면 그 안의 `position: fixed`(하단 탭·시트·도우미 단추)가
     화면이 아니라 `.app` 을 기준으로 자리를 잡아 함께 밀린다. 옮기는 것은 보이는 화면 하나뿐. */
  const navBefore = await page.$eval('#bottom-nav', (e) => e.getBoundingClientRect().top);
  /* 🔴 여기서 화면을 탭하지 말 것 — 카드를 눌러 **상세 시트가 열리고**, 그러면
     당겨서 새로고침이 (올바르게) 막혀 검사가 스스로 빨간불을 만든다. 실제로 그랬다. */
  await page.evaluate(() => appScrollTo(0));
  await dismissNotify(page);                       // 그새 다시 떴을 수 있다
  const dragged = await page.evaluate(async () => {
    const send = (type, y) => {
      const t = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: y });
      document.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    send('touchstart', 120);
    await new Promise((r) => setTimeout(r, 30));
    send('touchmove', 200);
    await new Promise((r) => setTimeout(r, 30));
    const screen = document.querySelector('.screen:not([hidden])');
    const out = {
      screenMoved: /translateY\(/.test(screen.style.transform),
      appUntouched: !document.querySelector('.app').style.transform,
      spinner: !!document.querySelector('.ptr'),
      spinnerOutsideApp: !document.querySelector('.app .ptr'),
    };
    send('touchend', 200);
    return out;
  });
  ok('당기면 보이는 화면이 따라 내려온다', dragged.screenMoved);
  ok('.app 에는 transform 을 걸지 않는다 (하단 탭·시트가 fixed 다)', dragged.appUntouched);
  ok('뱅뱅이가 생긴다', dragged.spinner);
  ok('뱅뱅이는 #app 바깥에 있다', dragged.spinnerOutsideApp);
  await page.waitForTimeout(900);                  // 되돌아올 시간
  const navAfter = await page.$eval('#bottom-nav', (e) => e.getBoundingClientRect().top);
  ok('하단 탭은 제자리에 있었다', Math.abs(navAfter - navBefore) < 2, `${navBefore} → ${navAfter}`);

  /* 🔴 **300ms 안에 두 번 당겨도 화면이 굳지 않는다** (2026-09-09 코드 리뷰가 재현한 버그).
     되돌리기 타이머가 조건 없이 화면 참조를 놓아 버려서, 두 번째 당김이 참조를 잃고
     `.screen` 이 내려간 채 영영 굳었다 — 탭을 옮겼다 와도 그대로였다. */
  const doublePull = await page.evaluate(async () => {
    const send = (type, y, id) => {
      const t = new Touch({ identifier: id, target: document.body, clientX: 195, clientY: y });
      document.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    appScrollTo(0);
    /* 🔴 순서가 이 검사의 전부다 — 되돌리기 타이머(300ms)가 **두 번째 당김이 아직 손가락을
       붙이고 있는 동안** 터져야 버그가 드러난다. 두 번째를 먼저 끝내 버리면 아무 일도
       안 일어나서 검사가 조용히 통과한다(처음에 그렇게 만들었다가 red-green 에서 걸렸다). */
    send('touchstart', 120, 11); await new Promise((r) => setTimeout(r, 20));
    send('touchmove', 180, 11);  await new Promise((r) => setTimeout(r, 20));
    send('touchend', 180, 11);   await new Promise((r) => setTimeout(r, 60));   // 타이머 예약됨
    send('touchstart', 120, 12); await new Promise((r) => setTimeout(r, 20));
    send('touchmove', 180, 12);
    await new Promise((r) => setTimeout(r, 400));   // ← 여기서 앞 타이머가 터진다 (손가락은 아직 위에)
    send('touchend', 180, 12);
    await new Promise((r) => setTimeout(r, 900));
    const screen = document.querySelector('.screen:not([hidden])');
    return screen.style.transform || '';
  });
  ok('연달아 두 번 당겨도 화면이 내려간 채 굳지 않는다', doublePull === '', `남은 값: "${doublePull}"`);

  /* 🔴 **끌어서 옮기는 마스코트에서 시작한 손짓은 우리 것이 아니다** (같은 리뷰가 재현).
     그 단추를 아래로 끌면 화면 전체가 같이 내려왔고, 더 끌면 새로고침까지 갔다. */
  const fabDrag = await page.evaluate(async () => {
    const fab = document.querySelector('.chat-fab, #btn-chat-fab');
    if (!fab) return { skipped: true };
    appScrollTo(0);
    const send = (type, y) => {
      const t = new Touch({ identifier: 13, target: fab, clientX: 320, clientY: y });
      fab.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    send('touchstart', 600); await new Promise((r) => setTimeout(r, 20));
    send('touchmove', 680);  await new Promise((r) => setTimeout(r, 20));
    const screen = document.querySelector('.screen:not([hidden])');
    const moved = /translateY\(/.test(screen.style.transform);
    send('touchend', 680);
    await new Promise((r) => setTimeout(r, 600));
    return { skipped: false, moved };
  });
  if (fabDrag.skipped) console.log('  · 도우미 단추가 없어 건너뜁니다');
  else ok('도우미 단추를 끌어도 화면이 따라 내려오지 않는다', fabDrag.moved === false);

  /* 뱅뱅이가 화면 한가운데에 있는가 — 두 번 가운데 맞춤하면 15px 치우친다 */
  const centered = await page.evaluate(() => {
    const s = document.querySelector('.ptr');
    if (!s) return null;
    const r = s.getBoundingClientRect();
    return Math.abs((r.left + r.width / 2) - window.innerWidth / 2);
  });
  ok('뱅뱅이가 화면 한가운데에 있다', centered !== null && centered < 2, `중심에서 ${centered}px`);

  /* 🔴 시트가 떠 있으면 시작조차 하지 않는다 — 알림 동의 시트는 브라우저 검사를
     세 번 넘어뜨린 자리다(2026-09-07). 그 위에서 당기면 시트 뒤 목록이 움직여 보인다. */
  const blockedBySheet = await page.evaluate(async () => {
    const sheet = document.querySelector('#detail-sheet');
    const back = document.querySelector('#sheet-backdrop');
    sheet.hidden = false; back.hidden = false;
    appScrollTo(0);
    const send = (type, y) => {
      const t = new Touch({ identifier: 2, target: document.body, clientX: 195, clientY: y });
      document.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    send('touchstart', 120);
    await new Promise((r) => setTimeout(r, 30));
    send('touchmove', 220);
    await new Promise((r) => setTimeout(r, 30));
    const screen = document.querySelector('.screen:not([hidden])');
    const moved = /translateY\(/.test(screen.style.transform);
    send('touchend', 220);
    sheet.hidden = true; back.hidden = true;
    return moved;
  });
  ok('시트가 떠 있으면 당겨도 화면이 안 움직인다', blockedBySheet === false);

  /* 새로고침이 실제로 데이터를 다시 받는가 — 화면 복귀와 **같은 함수**를 쓴다 */
  ok('새로고침 함수가 하나로 모여 있다 (화면 복귀와 공용)',
    await page.evaluate(() => typeof refreshAllData === 'function'));
  const refreshed = await page.evaluate(async () => {
    const before = registeredList.length;
    registeredList = [];
    await refreshAllData();
    return { before, after: registeredList.length };
  });
  ok('새로고침하면 공고를 다시 받아 온다',
    refreshed.after > 0 && refreshed.after === refreshed.before,
    `${refreshed.before} → ${refreshed.after}`);

  /* ── ⑤ 움직임을 줄인 학생 ─────────────────────────────────────────── */
  /* ══ 그림자는 '떠 있는 것'에만 (2026-09-12 · 노션 UI-9) ═══════════════════════
     개발자 지적: "그림자가 과해서 생성된 뒤 손보지 않은 인상을 준다."
     2026-09-10 페이스리프트가 목록 카드의 그림자는 이미 껐지만, 화면에 **놓여 있는** 것들에
     남아 있었다(실측 · 390px): 홈 5개(아바타·히어로 패널·주 버튼·FAB·알림 배지) ·
     온보딩 5개(로고·기능 카드 3장·버튼).
     🔴 규칙: 떠 있는 것 넷(하단 내비 · 도우미 FAB · 시트 · 토스트)과 **주 버튼**만 그림자를 갖는다.
        알림 배지의 `--cutout` 은 그림자가 아니라 **종 아이콘에서 배지를 떼어 내는 테두리**다.
     ⚠️ 이 검사는 이름표를 세지 않고 **화면에 그려진 것**을 훑는다 — CSS 를 고쳐 놓고
        다른 곳에 새 그림자를 붙이면 여기서 걸린다. */
  console.log('\n■ 그림자는 떠 있는 것에만 (UI-9)');
  const shadowScan = async (label, nav) => {
    if (nav) { await page.click(`.nav-item[data-nav="${nav}"]`); await page.waitForTimeout(500); }
    return page.evaluate(() => {
      /* 떠 있는 것 · 주 버튼 · 기능적 테두리(알림 배지의 cutout)만 허용한다.
         · `ptr` = 당겨서 새로고침 뱅뱅이(interactions.js) — 내용 위에 떠서 따라 내려온다
         · `sort-menu` = 정렬 팝오버 — 목록 위에 뜬다(2026-09-12 코드 리뷰가 빠진 것을 짚었다)
         ⚠️ `bottom-nav` 는 뺐다 — 그 줄의 그림자는 **안쪽 실선**(inset)이라 아래 걸러내기에
            이미 걸린다. 목록에 남겨 두면 '허용했다'고 잘못 읽힌다. */
      const ALLOW = ['chat-fab', 'sheet', 'toast', 'btn-primary', 'btn-white', 'bell-badge', 'ptr', 'sort-menu'];
      const bad = [];
      for (const el of document.querySelectorAll('*')) {
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (!r.width || !r.height || cs.visibility === 'hidden') continue;
        const sh = cs.boxShadow;
        if (!sh || sh === 'none' || /inset/.test(sh)) continue;
        const cls = typeof el.className === 'string' ? el.className.split(/\s+/) : [];
        if (ALLOW.some((a) => cls.includes(a) || el.id === a)) continue;
        bad.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${cls[0] || ''}`);
      }
      return [...new Set(bad)];
    });
  };
  /* 🔴 **훑은 것이 있는지부터** 본다 — 빈 화면을 훑고 '그림자 없음'이라고 말하면 그건
     통과가 아니라 무력해진 것이다(2026-09-12 코드 리뷰가 floor 가 없다고 짚었다). */
  const homeBad = await shadowScan('홈');
  ok('홈 — 훑은 요소가 충분히 많다', (await page.evaluate(() => document.querySelectorAll('#screen-home *').length)) > 30);
  ok('홈 — 떠 있지 않은 것에 그림자가 없다', homeBad.length === 0, JSON.stringify(homeBad));
  for (const [label, nav] of [['장학금 찾기', 'explore'], ['대외활동·공모전', 'activities'], ['신청내역', 'applications'], ['MY', 'my']]) {
    const bad = await shadowScan(label, nav);
    ok(`${label} — 떠 있지 않은 것에 그림자가 없다`, bad.length === 0, JSON.stringify(bad));
  }
  /* 🔴 **상태도 훑는다** — 정렬 팝오버·시트·토스트는 열어야 화면에 있다. 안 열면 그 안의
     그림자는 검사에 영영 안 보인다(코드 리뷰가 sort-menu 로 실증). */
  await page.click('.nav-item[data-nav="explore"]'); await page.waitForTimeout(400);
  await page.click('#explore-sort-btn'); await page.waitForTimeout(300);
  ok('정렬 팝오버를 연 상태에서도', (await shadowScan('정렬 팝오버')).length === 0,
    JSON.stringify(await shadowScan('정렬 팝오버')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('.nav-item[data-nav="home"]'); await page.waitForTimeout(400);

  /* ══ 마스코트가 마지막 줄을 가리지 않는다 (2026-09-12 · 노션 UI-7 뒷부분) ═══════
     개발자 지적: "탭바 바로 위에 떠서 목록 마지막 항목을 가린다."
     실측(390px · 바닥까지 스크롤): 홈·장학금 찾기·MY 세 화면에서 마지막 요소가 마스코트에
     덮여 있었다 — `.app` 의 아래 여백 88px 이 **하단 내비만** 피하는 값이었기 때문이다.
     🔴 마스코트를 끌어 옮길 수는 있지만 **처음 자리**가 기본값이다 — 아무것도 안 만진
        학생이 매번 가려진 화면을 본다. */
  console.log('\n■ 마스코트가 마지막 줄을 가리지 않는다 (UI-7)');
  for (const [label, nav] of [['홈', 'home'], ['장학금 찾기', 'explore'], ['MY', 'my']]) {
    await page.click(`.nav-item[data-nav="${nav}"]`); await page.waitForTimeout(400);
    /* 🔴 **한 번 내려서는 바닥에 못 닿는다** (2026-09-18 실측으로 드러났다).
       화면을 켠 직후에는 카드가 아직 자라는 중이라 `scrollTo(문서높이)` 가 그때의 높이로
       멈춘다 — 실측: 바닥에서 **108px 모자란 자리**에 섰고, 그래서 마지막 줄이 마스코트에
       걸린 것처럼 보였다(앱은 멀쩡했다 · `.app` 아래 여백 148px 은 제대로 먹고 있었다).
       이 절이 오래 빨간불이던 진짜 원인이 이것이다 — **더 안 움직일 때까지** 내린다. */
    await page.evaluate(async () => {
      let last = -1;
      for (let i = 0; i < 8 && Math.round(appScroller().scrollTop) !== last; i++) {
        last = Math.round(appScroller().scrollTop);
        appScrollTo(appScroller().scrollHeight);
        await new Promise((r) => setTimeout(r, 250));
      }
    });
    await page.waitForTimeout(350);
    const covered = await page.evaluate(() => {
      const fab = document.querySelector('.chat-fab').getBoundingClientRect();
      const hit = (r) => !(r.right < fab.left || r.left > fab.right || r.bottom < fab.top || r.top > fab.bottom);
      return [...document.querySelectorAll('.screen:not([hidden]) .sch-card, .screen:not([hidden]) .my-card, .screen:not([hidden]) p')]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight && r.bottom > 0 && hit(r); })
        .map((e) => (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 22));
    });
    ok(`${label} — 바닥까지 내려도 가려진 줄이 없다`, covered.length === 0, JSON.stringify(covered));
    /* 🔴 **문서는 굴러가지 않는다 — #app 만 굴러간다** (2026-10-04 · 개발자 제보: 아이폰에서
       끝까지 올려 밀었더니 하단 탭이 화면 한가운데로 떠올랐다). iOS 26 사파리는 문서가 굴러갈 때
       fixed 요소를 엉뚱한 높이에 그린다 — 크롬에선 그 버그가 재현되지 않으므로, 비켜 가는
       **조건**(문서 스크롤 0 · 실제로 굴러간 것은 #app)과 탭이 바닥에 붙어 있는지를 잰다. */
    const still = await page.evaluate(() => {
      const nav = document.querySelector('#bottom-nav').getBoundingClientRect();
      return { docY: document.scrollingElement.scrollTop, appY: appScroller().scrollTop,
        docTall: document.scrollingElement.scrollHeight > innerHeight + 1,
        appTall: appScroller().scrollHeight > appScroller().clientHeight + 1, navGap: Math.round(innerHeight - nav.bottom) };
    });
    ok(`${label} — 바닥까지 내려도 문서는 그대로다 (굴러간 것은 #app)`,
      still.docY === 0 && !still.docTall && (!still.appTall || still.appY > 0), JSON.stringify(still));
    ok(`${label} — 하단 탭이 화면 바닥에 붙어 있다`, still.navGap === 0, JSON.stringify(still));
  }
  await page.click('.nav-item[data-nav="home"]'); await page.waitForTimeout(300);

  /* 🔴 **시트가 뜨면 뒤 화면이 잠긴다** (2026-11-15 개발자 제보 — "공고 카드를 눌렀을 때 공고 내용이 아니라 뒤의 카드 나열 화면이 스크롤된다").
     시트는 #app 안에 있고 굴러가는 것도 #app 이라, 시트 내용이 짧거나 끝에 닿으면 아이폰에서는 손짓이 뒤 목록으로 넘어간다.
     크롬은 fixed 요소의 손짓을 #app 으로 넘기지 않아 그 증상이 재현되지 않는다 — 그래서 비켜 가는 **조건**을 잰다:
     시트가 보이는 동안 #app 은 사용자 손짓으로 굴러가지 않고(overflow-y: hidden) 위치는 그대로이며, 닫으면 다시 굴러간다. */
  console.log('\n■ 시트가 뜨면 뒤 화면이 잠긴다');
  {
    await page.click('.nav-item[data-nav="explore"]'); await page.waitForTimeout(400);
    await page.waitForSelector('#explore-list .sch-card');
    const lock = await page.evaluate(async () => {
      const app = appScroller();
      const ov = () => getComputedStyle(app).overflowY;
      appScrollTo(200);
      const before = { ov: ov(), y: Math.round(app.scrollTop) };
      document.querySelector('#explore-list .sch-card').click();
      await new Promise((r) => setTimeout(r, 500));
      const open = { ov: ov(), y: Math.round(app.scrollTop), sheet: !document.querySelector('#detail-sheet').hidden };
      closeSheet();
      await new Promise((r) => setTimeout(r, 500));
      return { before, open, after: { ov: ov(), y: Math.round(app.scrollTop) } };
    });
    ok('시트가 열려 있는 동안 #app 은 굴러가지 않는다 (overflow-y: hidden)', lock.open.sheet && lock.open.ov === 'hidden', JSON.stringify(lock));
    ok('잠그고 풀어도 목록 위치는 그대로다', lock.before.y > 0 && lock.open.y === lock.before.y && lock.after.y === lock.before.y, JSON.stringify(lock));
    ok('시트를 닫으면 다시 굴러간다', lock.before.ov === 'auto' && lock.after.ov === 'auto', JSON.stringify(lock));
    await page.click('.nav-item[data-nav="home"]'); await page.waitForTimeout(300);
  }

  console.log('\n■ 움직임 줄이기를 켠 학생');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('#screen-home:not([hidden])');
  await dismissNotify(page);
  await page.waitForTimeout(300);
  const reduced = await page.evaluate(() => {
    const el = document.createElement('div');
    el.className = 'skel';
    document.body.appendChild(el);
    const dur = getComputedStyle(el).animationDuration;
    el.remove();
    return dur;
  });
  ok('뼈대 반짝임이 꺼진다', /^0(\.0+)?0?1?m?s$/.test(reduced) || parseFloat(reduced) < 0.01, reduced);

  console.log('\n' + (errors.length ? 'ERRORS:\n' + errors.join('\n') : 'ERRORS: none'));
  /* 폭에 민감한 항목이 있다 — 글꼴이 안 실린 환경이면 그 사실을 먼저 말한다.
     🔴 browser.close() **앞**이어야 한다 — 닫은 뒤에는 page 가 죽어 조용히 빈 문자열이 된다. */
  const wfBanner = fails.length ? await webfontBanner(page) : '';
  await browser.close();
  if (wfBanner) console.log(wfBanner);
  console.log(`\n통과 ${pass} · 실패 ${fails.length}`);
  if (fails.length || errors.length) {
    if (fails.length) console.log('실패:\n - ' + fails.join('\n - '));
    process.exit(1);
  }
  console.log('✓ 손짓과 움직임 전부 통과');
})();

/* 첫 실행 화면 · 이어보기 검증 (2026-09-09 · 노션 원문 목록 4번)

   무엇을 지키는 검사인가 — 설계서(docs/designs/first-run-and-resume.md)의 약속이다.
   전부 2026-09-09에 앱을 띄워 **실측한 결함**이라, 되돌리면 여기서 빨간불이 난다:
     ① 프로필이 있는 학생이 다시 켜면 **어느 시점에도 환영 화면이 안 보인다**
        (예전엔 app.js 가 올 때까지 그게 화면이었다 — 2.5초 늦추자 2.5초 내내 '시작하기')
     ② 탐색 탭에서 나갔다 오면 **탐색 탭**이다 (예전엔 늘 홈)
     ③ 그때 **스크롤이 남의 화면에 안 붙는다** (예전엔 홈인데 282px 내려가 있었다)
     ④ 창(4시간)을 넘기면 홈이지만 **쓰던 신청서는 안 버린다** → 홈에 '신청서 마저 쓰기' 줄
     ⑤ 쓰던 신청서를 열면 **답이 그대로** 돌아온다 (크레딧을 낸 AI 초안도 같은 칸이다)
     ⑥ 알림(`?sch=`)으로 열면 이어보기가 **손을 뗀다**
     ⑦ 학생이 쓴 글이 **기기 밖으로 안 나간다**
     ⑧ 시작 중에 오류가 나도 부팅 화면이 **스스로 걷힌다** (예전엔 '시작하기'에 갇혔다)

   🔴 공고 id 를 박지 않는다 — 마감되면 그때부터 검사가 죽는다. 앱이 아는 것에서 고른다.
   🔴 온보딩 단계 번호·포트·브라우저 경로도 박지 않는다(onboard-helper 를 쓴다). */
const { chromium } = require('playwright-core');
const { assertOwnServer, dismissNotify } = require('./onboard-helper.js');

const PORT = process.env.PORT || 8123;
const EXE = process.env.CHROME_PATH;
const URLBASE = `http://localhost:${PORT}/index.html`;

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
const shown = (page) => page.evaluate(() => ['onboarding', 'home', 'explore', 'applications', 'my']
  .filter((n) => { const el = document.getElementById('screen-' + n); return el && !el.hidden; }).join(',') || '(없음)');

/* 프로필을 심고 다시 연다 — 온보딩을 매번 밟지 않으려고. `resume` 은 이어보기 장부다. */
async function seed(page, resume) {
  await page.evaluate(([prof, rs]) => {
    localStorage.setItem('handaejang.v1', JSON.stringify({
      profile: prof, consent: { sensitive: false }, applications: [], saved: [],
    }));
    if (rs) localStorage.setItem('handaejang.resume', JSON.stringify(rs));
    else localStorage.removeItem('handaejang.resume');
  }, [PROFILE, resume || null]);
}

/* 🔴 **살아 있는 탭에서 장부를 심고 새로고침하면 안 된다** (2026-09-09 이 검사를 짜며 겪음):
   앱은 나갈 때(`pagehide`) '마지막으로 본 시각'을 지금으로 찍는데 — 그게 맞는 동작이다 —
   새로고침도 그 경로를 타므로 **심어 둔 옛 시각이 지금으로 덮인다.** 그래서 '5시간 전'을
   심어도 늘 '방금'이 되어 창 판정을 영영 못 잰다.
   대신 **새 탭**에 넣고 연다: 덮어쓸 앱이 아직 없다. */
async function openWith(ctx, resume) {
  const p = await ctx.newPage();
  await p.addInitScript(([prof, rs]) => {
    localStorage.setItem('handaejang.v1', JSON.stringify({
      profile: prof, consent: { sensitive: false }, applications: [], saved: [],
    }));
    if (rs) localStorage.setItem('handaejang.resume', JSON.stringify(rs));
    else localStorage.removeItem('handaejang.resume');
  }, [PROFILE, resume || null]);
  await p.goto(URLBASE, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1600);
  return p;
}

(async () => {
  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).split('\n')[0]));

  await page.goto(URLBASE, { waitUntil: 'networkidle' });
  await seed(page);

  /* ── ① 다시 켤 때 환영 화면이 스치지도 않는다 ─────────────────────────
     app.js 를 늦춰 **앱 코드가 오기 전의 화면**을 본다. 이게 실측된 원래 증상이다. */
  console.log('\n■ ① 다시 켜도 환영 화면이 안 보인다');
  {
    /* 🔴 **서비스워커를 막은 새 판**에서 잰다 (2026-09-09 · CI 가 잡아냈다).
       이 블록은 app.js 를 늦춰 '앱 코드가 오기 전의 화면'을 보는 것이 전부인데, 앞 판이
       등록해 둔 서비스워커가 살아 있으면 **캐시에서 app.js 를 즉시 내주어 늦추기가 무시된다.**
       그러면 앱은 곧바로 뜨고 '환영 화면이 안 뜬다'는 아무것도 안 재고 통과한다 —
       빨간불보다 나쁜 **거짓 초록불**이다. ⑧번이 같은 함정에 걸렸던 것과 같은 자리다. */
    const slowCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await slowCtx.addInitScript((prof) => localStorage.setItem('handaejang.v1', JSON.stringify({
      profile: prof, consent: { sensitive: false }, applications: [], saved: [],
    })), PROFILE);
    const slow = await slowCtx.newPage();
    await slow.route('**/app.js', async (r) => { await new Promise((x) => setTimeout(x, 1800)); await r.continue(); });
    await slow.goto(URLBASE, { waitUntil: 'commit' }).catch(() => {});
    /* DOM 이 생기기 전에 재면 전부 '안 보임'이라 아무것도 못 잰다 — 부팅 화면이 붙기를 기다린다 */
    await slow.waitForSelector('#boot', { state: 'attached', timeout: 5000 }).catch(() => {});
    /* 🔴 부팅 화면이 떠 있는지도 **이 안에서** 본다 — 반복이 끝난 뒤에 재면 그새 app.js 가
       도착해 걷혀 있어, 멀쩡한 앱에서도 빨간불이 난다(짜면서 실제로 그랬다). */
    let sawOnboarding = false;
    let sawBoot = false;
    for (let i = 0; i < 6; i++) {
      await slow.waitForTimeout(200);
      const s = await shown(slow).catch(() => '');
      if (s.includes('onboarding')) sawOnboarding = true;
      if (await slow.isVisible('#boot').catch(() => false)) sawBoot = true;
    }
    /* 🔴 부팅 화면을 한 번도 못 봤다면 **늦추기가 안 먹은 것**이다 — 그 판에서는 위의
       '환영 화면이 안 뜬다'도 아무것도 안 잰 셈이라, 통과로 넘기면 거짓 초록불이 된다. */
    ok('그 사이 부팅 화면이 떠 있다 (안 보이면 늦추기가 안 먹은 것)', sawBoot);
    ok('앱 코드가 오기 전에 환영 화면이 안 뜬다', sawBoot && !sawOnboarding);
    /* 🔴 고정 2.5초 뒤 한 번 재면 **느린 실행 기계에서 걷히는 중에 잰다** — 2026-09-30 같은 커밋이
       main 에서는 초록, 기본 브랜치에서는 이 한 줄만 빨강이었다(a6900ed). 걷히기를 **기다리되
       시한을 둔다**.
       🔴 boot.js 의 안전장치(BOOT_TIMEOUT_MS 6초)는 덮개를 **걷지 않는다** — '다시 시도'를 띄울 뿐이다.
          그래서 시한을 길게 잡아도 app.js 가 영영 안 오는 판이 통과하지는 않는다(그 판은 아래 ⑧이 잰다).
          정상(2026-10-04 켤 때마다 인트로): 늦춘 1.8초 + 첫 데이터가 다 와서 한 번 그리기 + 손이 빈 것 확인
          + 인트로 1.7초 + 페이드 0.4초 ≈ 4.5~5초. 느린 실행 기계 여유를 둬 8초. */
    const bootGone = await slow.waitForSelector('#boot', { state: 'hidden', timeout: 8000 }).then(() => true, () => false);
    ok('앱 코드가 오면 부팅 화면이 걷힌다', bootGone);
    ok('그리고 홈이다', (await shown(slow)) === 'home');
    await slow.close();
    await slowCtx.close();
  }

  /* ── ②③ 하던 탭과 스크롤로 돌아온다 ─────────────────────────────── */
  console.log('\n■ ②③ 하던 탭·스크롤 그대로');
  await page.goto(URLBASE, { waitUntil: 'networkidle' });
  await dismissNotify(page);
  await page.click('.nav-item[data-nav="explore"]');
  await page.waitForTimeout(600);
  await page.evaluate(() => appScrollTo(300));
  await page.waitForTimeout(400);
  /* 🔴 **`visibilitychange` 를 그냥 쏘면 아무 일도 안 난다** (2026-09-09 코드 리뷰):
     앱의 처리는 `document.visibilityState === 'hidden'` 일 때만 도는데, 이벤트만 쏘면
     그 값은 여전히 'visible' 이라 곧바로 돌아간다. 그러면 이 검사는 새로고침 때의
     `pagehide` 덕에 **통과하는 것처럼 보이고, 정작 휴대폰에서만 쓰이는 경로는 한 번도
     안 재게 된다.** 값을 바꿔 두고 쏜다. */
  const savedOnHide = await page.evaluate(async () => {
    localStorage.removeItem('handaejang.resume');
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 200));
    const book = localStorage.getItem('handaejang.resume');
    delete document.visibilityState;   // 원래대로
    return book;
  });
  ok('앱이 숨는 순간에 장부가 적힌다 (휴대폰 경로)',
    !!savedOnHide && JSON.parse(savedOnHide).screen === 'explore', String(savedOnHide).slice(0, 60));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  ok('탐색 탭에서 나갔다 오면 탐색 탭이다', (await shown(page)) === 'explore', await shown(page));
  const y = await page.evaluate(() => appScroller().scrollTop);
  ok('보던 자리로 돌아온다 (0이 아니다)', y > 50, `scrollY=${y}`);

  /* 홈으로 옮겨 두고 다시 열면 홈이어야 한다 — 스크롤이 남의 화면에 안 붙는지 함께 본다 */
  await page.click('.nav-item[data-nav="home"]');
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  ok('홈으로 옮겨 두면 홈이다', (await shown(page)) === 'home', await shown(page));
  ok('홈의 스크롤이 탐색 탭 것을 물려받지 않는다', (await page.evaluate(() => appScroller().scrollTop)) < 50);

  /* ── ④⑤ 창을 넘겨도 쓰던 신청서는 안 버린다 ───────────────────────
     실제 공고 id 를 앱에서 고른다(박지 않는다). 양식이 붙은 등록 공고 하나면 된다. */
  console.log('\n■ ④⑤ 쓰던 신청서는 창을 넘겨도 남는다');
  /* 🔴 양식이 붙었다고 다 되는 게 아니다 — **글자를 칠 칸이 있는** 공고를 골라야 한다.
     처음엔 그냥 첫 번째를 집었는데 제주 동의서는 체크만 있는 양식이라 칠 칸이 0개였고,
     '친 글이 돌아온다'가 조용히 건너뛰어졌다(검사가 아무 말 없이 무력해지는 자리다). */
  const target = await page.evaluate(() => {
    const hasTyping = (tpl) => (tpl && tpl.sections || []).some((sec) =>
      (sec.fields || []).some((f) => !f.type || f.type === 'text' || f.type === 'textarea'));
    const list = (typeof registeredList !== 'undefined' ? registeredList : []).filter((s) => s.formId);
    const hit = list.find((s) => hasTyping(FORM_TEMPLATES[s.formId]));
    return hit ? { id: hit.id, name: hit.name } : null;
  });
  if (!target) {
    console.log('  · 글자를 칠 칸이 있는 등록 양식이 없어 ④⑤를 건너뜁니다');
  } else {
    const FIVE_H = 5 * 3600e3;
    const stale = await openWith(ctx, {
      v: 1, at: Date.now() - FIVE_H, screen: 'explore', scroll: {},
      form: { schId: target.id, ans: {}, stage: 'q', at: Date.now() - FIVE_H },
    });
    await dismissNotify(stale);
    ok('5시간 만에 열면 홈으로 간다', (await shown(stale)) === 'home', await shown(stale));
    /* 🔴 2026-11-20 승인 시안 「가리키는 마스코트」 — 홈의 「쓰던 신청서」 띠(#home-resume)를 없애고 히어로의 「이어서 쓰기」 줄이 그 일을 한다.
       줄 → 「이어서 쓰기」 시트(어느 공고인지) → 「이어서 쓰기」 버튼 → 신청서. 띠가 되살아나지 않았는지도 같이 본다 */
    ok('홈의 「쓰던 신청서」 띠는 없다 (이어서 쓰기 줄로 옮김)', (await stale.$('#home-resume')) === null);
    const draftLine = '#hero-lines .hero-ln[data-k="draft"]';
    ok("히어로에 '이어서 쓰기' 줄이 보인다", await stale.isVisible(draftLine).catch(() => false));
    await stale.click(draftLine);
    await stale.waitForTimeout(1200);
    const sub = await stale.textContent('#detail-sheet .hero-draft-card').catch(() => '');
    ok('그 줄이 어느 공고인지 말한다', String(sub).includes(target.name.slice(0, 6)), sub && String(sub).slice(0, 40));

    await stale.click('#btn-hero-draft');
    await stale.waitForTimeout(1400);
    ok('눌러서 신청서로 들어간다', await stale.isVisible('#btn-ff-generate').catch(() => false));

    /* 학생이 친 글이 실제로 장부에 남는지 — 그리고 창 안(5분)이면 그 신청서가 바로 열리는지.
       🔴 장부는 앱이 스스로 적은 것을 읽는다(우리가 심지 않는다) — 심으면 '적는 쪽'이 죽어도 통과한다. */
    const typed = await stale.evaluate(() => {
      const el = document.querySelector('#detail-sheet textarea, #detail-sheet input[type="text"]');
      if (!el) return false;
      el.value = '이어보기 검사가 친 글';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    });
    ok('신청서에 칠 칸이 있다 (없으면 아래 검사가 조용히 건너뛴다)', typed);
    if (typed) {
      await stale.waitForTimeout(1400);   // 디바운스(700ms)보다 길게
      const book = await stale.evaluate(() => localStorage.getItem('handaejang.resume'));
      ok('치는 동안 장부에 적힌다 (아무것도 안 눌러도)', String(book).includes('이어보기 검사가 친 글'));

      const fresh = await openWith(ctx, JSON.parse(book));
      await dismissNotify(fresh);
      ok('5분 안에 오면 쓰던 신청서가 바로 열린다', await fresh.isVisible('#btn-ff-generate').catch(() => false));
      const back = await fresh.evaluate(() => [...document.querySelectorAll('#detail-sheet textarea, #detail-sheet input[type="text"]')]
        .some((e) => e.value === '이어보기 검사가 친 글'));
      ok('친 글이 그대로 돌아와 있다', back);
      await fresh.close();
    }
    await stale.close();
  }

  /* ── ⑥ 알림으로 열면 이어보기가 손을 뗀다 ─────────────────────────── */
  console.log('\n■ ⑥ 알림이 이어보기를 이긴다');
  if (target) {
    await seed(page, { v: 1, at: Date.now() - 60e3, screen: 'my', scroll: {} });
    await page.goto(`${URLBASE}?sch=${encodeURIComponent(target.id)}`, { waitUntil: 'networkidle' });
    /* notifyHandleLaunch 는 1.6초 뒤에 돌고 그 뒤 공고 목록이 와야 시트가 뜬다 — 고정 2.6초는 로컬에선 넉넉하고 CI 러너에선 모자랐다
       (2026-10-16 verify-ui: 로컬 통과·클라우드만 세 번 연속 실패 · 바로 아래 느린 회선 변형은 6초를 기다려 통과). 시간이 아니라 **시트가 뜨는 것**을 기다린다. */
    const opened = await page.waitForSelector('#detail-sheet', { state: 'visible', timeout: 8000 }).then(() => true).catch(() => false);
    const s = await shown(page);
    ok('마지막 탭(MY)으로 가지 않는다', s !== 'my', s);
    ok('그 공고가 열린다', opened);

    /* 🔴 **회선이 느린 폰**을 재현한다 (2026-09-09 개발자 지적: "알림을 눌렀는데 장학금-전체
       페이지로 이동이 되고 해당 공고로 바로 이동되지는 않아"). 공고 목록은 따로 받아 오는
       것이라, 예전에는 그게 늦으면 `findSch` 가 한 번 실패하고 곧장 탐색 탭으로 갔다.
       빠른 회선에서는 절대 안 걸리므로 **늦춰서 재현하지 않으면 이 검사는 아무것도 못 잡는다.** */
    /* 🔴 **시계(2.5초 늦추고 6초 기다리기)로 재지 않는다** (2026-12-22 — 이 줄이 작업 브랜치에서만 빨갛던 것을 캐다 알아냄).
       실측 셋: ① 같은 창(ctx)에는 앞 단계가 깐 서비스워커가 있어 page.route 가 목록 요청을 **한 번도 못 봤다**(늦추기 0회 — 회선을 늦춘 적이 없다)
       ② 서비스워커를 막고 늦춰도 지금 앱은 덮개가 걷힌 뒤(이 컴퓨터에서 5.8~7.2초)에야 공고를 찾기 시작해서, 2.5초·6초 늦춘 목록은 이미 와 있었다 —
          '늦은 목록을 기다리는 길'(notify.js notifyHandleLaunch 의 tryOpen)을 한 번도 안 지났다
       ③ 그래서 이 줄이 잰 것은 '6초 안에 부팅이 끝나는가'뿐이었고, 시트가 뜨는 데 기본 브랜치·작업 브랜치 모두 5.5~8.6초가 걸려(같은 컴퓨터 · 서비스워커 막고 셋씩 잼) 컴퓨터가 바쁘면 둘 다 빨갰다.
       → 서비스워커를 막은 새 창에서, 앱이 **공고를 한 번 찾다가 못 찾을 때까지** 목록을 붙잡는다(시계가 아니라 앱의 상태로 — 느린 컴퓨터에서도 같은 순간).
         그다음 시트가 뜨기를 기다리고(시한은 넉넉히), 그동안 탐색 탭으로 새면 실패다 — 2026-09-09 결함(한 번 못 찾으면 곧장 탐색 탭)이 되살아나면 여기서 빨개진다. */
    const slowCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await slowCtx.addInitScript(([prof, schId]) => {
      localStorage.setItem('handaejang.v1', JSON.stringify({ profile: prof, consent: { sensitive: false }, applications: [], saved: [] }));
      localStorage.setItem('handaejang.resume', JSON.stringify({ v: 1, at: Date.now() - 60e3, screen: 'my', scroll: {} }));
      /* 앱이 **알림의 그 공고**를 찾다가 못 찾은 횟수 — 목록을 언제 풀어 줄지 아는 신호. findSch 가 없으면 hookOk=false 로 남아 아래 줄이 빨개진다(조용히 건너뛰지 않는다) */
      window.__schMiss = 0; window.__schHookOk = false;
      document.addEventListener('DOMContentLoaded', () => {
        const orig = window.findSch;
        if (typeof orig !== 'function') return;
        window.__schHookOk = true;
        window.findSch = function (id) { const r = orig.apply(this, arguments); if (!r && id === schId) window.__schMiss++; return r; };
      });
    }, [PROFILE, target.id]);
    const slowNet = await slowCtx.newPage();
    let held = 0;
    await slowNet.route('**/data/registered.json', async (r) => {
      held++;
      const until = Date.now() + 30000;
      while (Date.now() < until && !(await slowNet.evaluate(() => window.__schMiss || 0).catch(() => 0))) {
        await new Promise((x) => setTimeout(x, 100));
      }
      await r.continue().catch(() => {});
    });
    await slowNet.goto(`${URLBASE}?sch=${encodeURIComponent(target.id)}`, { waitUntil: 'commit' }).catch(() => {});
    let leaked = false; let slowOpened = false;
    for (const until = Date.now() + 40000; Date.now() < until;) {
      if (String(await shown(slowNet).catch(() => '')).includes('explore')) { leaked = true; break; }
      if (await slowNet.isVisible('#detail-sheet').catch(() => false)) { slowOpened = true; break; }
      await slowNet.waitForTimeout(200);
    }
    const probe = await slowNet.evaluate(() => ({ hook: window.__schHookOk, miss: window.__schMiss })).catch(() => ({}));
    ok('목록이 늦은 순간을 정말 만들었다 (목록 요청을 붙잡았고 · 앱이 그동안 공고를 못 찾았다)',
      held >= 1 && probe.hook === true && probe.miss >= 1, `붙잡은 요청 ${held} · findSch 걸이 ${probe.hook} · 못 찾은 횟수 ${probe.miss}`);
    ok('공고 목록이 늦게 와도 그 공고가 열린다 (탐색 탭으로 안 샌다)',
      slowOpened && !leaked, leaked ? '탐색 탭으로 샜다' : await shown(slowNet));
    await slowCtx.close();
  }

  /* ── ⑦ 학생이 쓴 글은 기기 밖으로 안 나간다 ──────────────────────── */
  console.log('\n■ ⑦ 쓴 글이 기기 밖으로 안 나간다');
  {
    const bodies = [];
    await page.route('**/*', async (route) => {
      const r = route.request();
      const host = new URL(r.url()).host;
      if (!host.startsWith('localhost')) bodies.push(r.postData() || r.url());
      await route.continue().catch(() => {});
    });
    await seed(page, {
      v: 1, at: Date.now() - 60e3, screen: 'home', scroll: {},
      form: { schId: (target && target.id) || 'x', ans: { secret: '주민등록번호 900101-1234567' }, stage: 'q', at: Date.now() },
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1800);
    ok('바깥으로 나간 요청에 쓴 글이 없다', !bodies.some((b) => String(b).includes('900101')), `요청 ${bodies.length}건`);
    await page.unroute('**/*');
  }

  /* ── ⑧ 시작 중에 오류가 나도 부팅 화면이 걷힌다 ───────────────────── */
  console.log('\n■ ⑧ 오류가 나도 갇히지 않는다');
  {
    /* 🔴 **서비스워커를 막은 새 판**에서 잰다. 이 검사는 app.js 를 가로채 일부러 던지게
       하는데, 앞선 검사들이 등록해 둔 서비스워커가 살아 있으면 캐시에서 멀쩡한 app.js 를
       내주어 가로채기가 통째로 무시된다 — 앱은 정상으로 뜨고 검사만 조용히 거짓이 된다. */
    const brokeCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await brokeCtx.addInitScript((prof) => localStorage.setItem('handaejang.v1', JSON.stringify({
      profile: prof, consent: { sensitive: false }, applications: [], saved: [],
    })), PROFILE);
    const broke = await brokeCtx.newPage();
    await broke.route('**/app.js', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: 'throw new Error("일부러 낸 오류");' }));
    await broke.goto(URLBASE, { waitUntil: 'commit' }).catch(() => {});
    /* 고정 시간으로 재지 않는다 — 시한(6초)을 고치면 검사가 조용히 어긋난다 */
    const failShown = await broke.waitForSelector('#boot-fail:not([hidden])', { timeout: 12000 })
      .then(() => true).catch(() => false);
    ok('환영 화면에 갇히지 않는다', !(await shown(broke)).includes('onboarding'), await shown(broke));
    ok('무슨 일인지 말하고 다시 시도하게 한다', failShown);
    await broke.close();
    await brokeCtx.close();
  }

  /* ── ⑨ 데이터 초기화 뒤에도 앱이 돈다 (2026-09-09 코드 리뷰) ──
     🔴 '데이터 초기화' 가 빈 상태를 **제 손으로 다시 적고** 있어서, 그 뒤에 늘어난 칸
        (`saved`·`consent`·`updatedAt`)이 빠졌다. 초기화한 뒤 **앱을 끄지 않고** 그 자리에서
        온보딩을 다시 마치면 `state.saved` 가 undefined 라 화면을 그릴 때마다
        `Cannot read properties of undefined (reading 'some')` 가 났다.
        앱을 껐다 켜면 `loadState` 가 메워 주기 때문에 **눈으로 재현하기 가장 어려운 유형**이다 —
        개발자는 '가끔 이상하다'로만 겪는다. 그래서 사람 눈이 아니라 여기서 잡는다.
     ⚠️ 새로고침하면 안 된다 — 새로고침이 증상을 지운다. 그 자리에서 이어서 눌러야 한다. */
  console.log('\n■ ⑨ 데이터 초기화 뒤에도 앱이 돈다');
  {
    const ctx9 = await browser.newContext({ viewport: { width: 400, height: 860 } });
    const p9 = await ctx9.newPage();
    const e9 = [];
    p9.on('pageerror', (e) => e9.push(e.message));
    p9.on('dialog', async (d) => { await d.accept(); });
    await p9.addInitScript((prof) => {
      localStorage.setItem('handaejang.v1', JSON.stringify({
        profile: prof, applications: [], saved: [], consent: { sensitive: false }, updatedAt: null }));
    }, PROFILE);
    await p9.goto(URLBASE, { waitUntil: 'load' });
    await p9.waitForTimeout(2600);
    await dismissNotify(p9).catch(() => {});

    await p9.click('[data-nav="my"]');
    await p9.waitForTimeout(600);
    await p9.click('#btn-reset');
    await p9.waitForTimeout(500);
    await p9.click('.wp-go');
    await p9.waitForTimeout(1000);
    ok('초기화하면 온보딩으로 간다', (await shown(p9)) === 'onboarding', await shown(p9));

    const shape = await p9.evaluate(() => ({
      saved: Array.isArray(state.saved), apps: Array.isArray(state.applications),
      consent: !!state.consent, keys: Object.keys(state).sort().join(','),
    }));
    ok('초기화 뒤 상태에 칸이 다 있다 (saved 가 undefined 가 아니다)',
      shape.saved && shape.apps && shape.consent, JSON.stringify(shape));

    /* 🔴 새로고침 없이 **그 자리에서** 화면을 그려 본다 — 이게 실제로 죽던 자리다 */
    e9.length = 0;
    const drew = await p9.evaluate(() => {
      try {
        state.profile = { school: '경희대학교', campus: '서울캠퍼스', track: 'engineering', major: '컴퓨터공학과',
          year: 3, status: '재학', gpa: 4.0, bracket: 4, region: '서울', flags: [], common: {} };
        saveState(); renderHome(); renderExplore(); renderMy(); renderApplications();
        return 'ok';
      } catch (err) { return String(err && err.message); }
    });
    ok('초기화 뒤 화면을 그려도 죽지 않는다', drew === 'ok', drew);
    ok('  그때 페이지 오류도 없다', e9.length === 0, e9.slice(0, 2).join(' | '));
    await ctx9.close();
  }

  /* ── ⑩ 공용 기기 — 초기화할 때 서류까지 지울지 학생이 고른다 (2026-11-15 · 은서 · 남은 개인정보 위험) ──
     🔴 초기화는 프로필만 지우고 서류 보관함(증명서 스캔)은 남겼다 — 공용 기기에서는 가장 민감한 것이 그대로 남는다.
        기본은 그대로 남긴다(증명서는 다시 떼기 어렵다 · 09-11 휴지통 결정) · 체크하면 서류와 휴지통까지 **영구히** 지운다. */
  console.log('\n■ ⑩ 초기화 — 체크하면 서류 보관함·휴지통까지, 안 하면 서류는 그대로');
  for (const tick of [false, true]) {
    const ctxA = await browser.newContext({ viewport: { width: 400, height: 860 } });
    const pa = await ctxA.newPage();
    await pa.addInitScript((prof) => {
      localStorage.setItem('handaejang.v1', JSON.stringify({ profile: prof, applications: [], saved: [], consent: { sensitive: false }, updatedAt: null }));
    }, PROFILE);
    await pa.goto(URLBASE, { waitUntil: 'load' });
    await pa.waitForTimeout(2600);
    await dismissNotify(pa).catch(() => {});
    await pa.evaluate(async () => {
      await walletPut('transcript', new File(['x'], 'a.pdf', { type: 'application/pdf' }));
      await walletPut('family', new File(['y'], 'b.pdf', { type: 'application/pdf' }));
      await walletDeleteSlot('family');
    });
    const count = () => pa.evaluate(async () => [await walletTx('readonly', (st) => st.count()), await trashTx('readonly', (st) => st.count())]);
    const before = await count();
    await pa.click('[data-nav="my"]');
    await pa.waitForTimeout(600);
    await pa.click('#btn-reset');
    await pa.waitForTimeout(500);
    const hasBox = await pa.$('#wp-wipe-docs');
    if (tick && hasBox) await hasBox.click();
    await pa.click('.wp-go');
    await pa.waitForTimeout(1200);
    const after = await count();
    if (tick) ok('체크하면 서류 보관함과 휴지통이 비고, 초기화 창에 그 선택칸이 있다', !!hasBox && before.join() === '1,1' && after.join() === '0,0', `${before} → ${after}`);
    else ok('체크하지 않으면 서류 보관함·휴지통은 그대로다(기본 — 증명서는 다시 떼기 어렵다)', before.join() === '1,1' && after.join() === '1,1', `${before} → ${after}`);
    await ctxA.close();
  }

  ok('콘솔 오류 없음', errors.length === 0, errors.slice(0, 2).join(' | '));

  await browser.close();
  console.log(`\n${fails.length ? '✕' : '✓'} 통과 ${pass} · 실패 ${fails.length}`);
  if (fails.length) { fails.forEach((f) => console.log(`   - ${f}`)); process.exit(1); }
})();

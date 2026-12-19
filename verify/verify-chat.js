/* 장학금 도우미(챗봇) 브라우저 검증 (Playwright)
   확인 항목
   ① 홈에 진입점이 있고, '한 번에 모두 신청하기' 버튼을 가리지 않는다
   ② 떠 있는 버튼은 온보딩 중에는 안 보이고, 온보딩이 끝나면 보인다
   ③ 도우미가 열리고 추천 질문·직접 입력 둘 다 답한다
   ④ 🔴 **정직 검사** — 모르는 질문에 지어내지 않고 "못 찾았다"고 말한다
   ⑤ 🔴 **정직 검사** — 금액 답에 앱이 모르는 숫자가 섞이지 않는다(원문 확인 안내)
   ⑥ 답에 나온 공고 카드를 누르면 기존 상세 화면이 열리고 도우미는 닫힌다
   ⑦ 쓸어내려 닫기 — 대화가 중간이면 스크롤, 맨 위·머리말이면 닫기 (스크롤을 뺏지 않는다)
   ⑧ AI가 꺼져 있는 동안에는 바깥으로 나가는 요청이 **0건**이다
   ⑨ 질문에 스크립트를 넣어도 그대로 실행되지 않는다(XSS)
   ⑩ 공고 한 건의 칸(원문 링크·자격·마감)을 이름·「그거」로 물으면 상세 시트와 같은 값으로 답한다 · 오타 인사·사용법 (2026-11-20)
   ⑪ 입력 칸을 눌러도·키보드가 올라와도 레이아웃이 어긋나지 않는다 (2026-11-20 개발자 제보)
   실행: python3 -m http.server 8123 & 후 node verify/verify-chat.js */
const { chromium } = require('playwright-core');
const PORT = process.env.PORT || 8123;   // 워크트리마다 서버 포트가 다르다 — 박아 두면 남의 코드를 잰다
const { nextUntil, assertOwnServer, onboardBasic: onboard, dismissNotify } = require('./onboard-helper.js');
const EXE = (process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome');
const IGNORE_CONSOLE = /Failed to load resource|does not support the Push API in incognito/;
const BASE = `http://localhost:${PORT}`;

let fail = 0;
const ok = (cond, label, extra) => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + label + (cond || extra === undefined ? '' : ' → ' + JSON.stringify(extra)));
  if (!cond) fail++;
};


/* 알림 동의 시트는 온보딩이 끝나고 **2.9초 뒤에** 뜬다(app.js). 그래서 온보딩 직후에 한 번
   보고 없으면 넘어가면, 검사 도중에 시트가 뒤늦게 떠서 화면을 덮고 그때부터 클릭이 전부 막힌다
   (verify-registered.js가 이 문제로 오래 빨간불이었다 — CLAUDE.md 14차 세션 기록).
   그래서 **뜰 때까지 기다렸다가** 치운다. */

async function ask(page, q) {
  await page.fill('#chat-input', q);
  await page.press('#chat-input', 'Enter');
  await page.waitForTimeout(350);
  return page.textContent('#chat-log .chat-row.bot:last-child');
}

(async () => {
  /* 🔴 재기 전에 **이 서버가 내 앱인지** 확인한다 — 아니면 여기서 멈춘다.
     이 저장소는 작업 폴더를 여러 개 두고 쓰는데, 8123 에 다른 폴더의 서버가 떠 있으면
     그 옛 앱을 재고도 아무도 모른다(빨간불이든 **가짜 초록불이든**). 규칙은 onboard-helper 한 곳. */
  await assertOwnServer(PORT);
  const browser = await chromium.launch({ executablePath: EXE });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();

  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE_CONSOLE.test(m.text())) errors.push('CONSOLE: ' + m.text()); });

  /* ⑧ 바깥으로 나가는 요청을 전부 적어 둔다 — AI가 꺼져 있으면 0건이어야 한다 */
  const outbound = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) outbound.push(u);
  });

  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });

  console.log('\n[1] 진입점과 자리');
  ok(await page.isHidden('#btn-chat-fab'), '온보딩 중에는 떠 있는 버튼이 안 보인다');
  await onboard(page);
  await dismissNotify(page);
  ok(await page.isVisible('#btn-chat-fab'), '온보딩이 끝나면 마스코트가 보인다');
  /* 도우미로 들어가는 길은 마스코트 하나뿐이다 — 홈의 진입줄은 2026-08-17에 없앴다 */
  ok(await page.locator('#home-ask').count() === 0, '홈 진입줄은 없앴다(길은 마스코트 하나)');

  /* 히어로에서 누르는 자리(금액 — 금액 상세가 열린다)를 가리지 않는가 — 두 요소의 자리를 실제로 재서 확인.
     예전엔 '한 번에 신청' 버튼(#btn-apply-all)을 쟀다 — 그 버튼은 2026-11-19 에 없앴다 */
  const applyBox = await page.locator('#hero-amount').boundingBox();
  const fabBox = await page.locator('#btn-chat-fab').boundingBox();
  const overlaps = fabBox.y < applyBox.y + applyBox.height && fabBox.y + fabBox.height > applyBox.y;
  ok(!overlaps, '떠 있는 버튼이 히어로 금액과 겹치지 않는다');
  const navBox = await page.locator('#bottom-nav').boundingBox();
  ok(fabBox.y + fabBox.height <= navBox.y + 1, '떠 있는 버튼이 하단 탭을 가리지 않는다', { fab: fabBox.y + fabBox.height, nav: navBox.y });

  console.log('\n[2] 열고 묻기');
  await page.click('#btn-chat-fab');
  await page.waitForSelector('#chat-sheet:not([hidden])');
  ok(true, '마스코트를 누르면 도우미가 열린다');
  const chipCount = await page.locator('.chat-chip').count();
  ok(chipCount >= 3, '추천 질문이 보인다', { chipCount });

  await page.click('.chat-chip:nth-child(1)');
  await page.waitForTimeout(350);
  const first = await page.textContent('#chat-log .chat-row.bot:last-child');
  ok(first && first.length > 10, '추천 질문에 답한다', (first || '').slice(0, 60));

  const dl = await ask(page, '마감 임박한 거 알려줘');
  ok(/마감|기한|없어요/.test(dl), '마감 질문에 마감 이야기로 답한다', dl.slice(0, 70));

  const docs = await ask(page, '서류 뭐 준비해?');
  ok(/서류|증명서|찾지 못했어요/.test(docs), '서류 질문에 서류 이야기로 답한다', docs.slice(0, 70));

  console.log('\n[3] 🔴 정직 — 모르면 모른다고 한다');
  const unknown = await ask(page, '쿼카 사육 지원금 있어?');
  ok(/못 알아들었|찾지 못|없어요|못 찾/.test(unknown), '모르는 질문에 "못 찾았다"고 답한다', unknown.slice(0, 80));
  ok(!/원\s*\)?$|\d{3,}만원/.test(unknown.replace(/\s/g, '')) || /확인/.test(unknown),
    '모르는 질문에 금액을 지어내지 않는다');

  const amount = await ask(page, '얼마 받을 수 있어?');
  const honest = /원문|확인|없어요/.test(amount);
  ok(honest, '금액 답에 "원문 확인" 안내가 함께 나온다', amount.slice(0, 90));

  console.log('\n[3-1] 말귀 — 같은 뜻 다른 말 · 초성 · 오타 · 앞 대화 기억');
  /* 규칙 자체를 직접 재는 편이 화면 글자로 재는 것보다 정확하다 */
  const lang = await page.evaluate(() => ({
    /* ① 같은 뜻 다른 말 — '기숙사비'를 물으면 '생활관'까지 함께 찾는다 */
    synonym: chatExpandWords(['기숙사비']).includes('생활관'),
    /* ③ 초성 — 'ㅎㄱㅈㅎㅈㄷ'이 '한국장학재단'의 초성과 같은가 */
    chosung: chatChosung('한국장학재단') === 'ㅎㄱㅈㅎㅈㄷ',
    /* ③ 오타 하나는 봐주고, 두 개는 안 봐준다 */
    typo1: chatNear('장학재단', '장학제단'),
    typo2: chatNear('장학재단', '장확제단'),
    /* 너무 짧은 낱말에는 오타 봐주기를 쓰지 않는다(엉뚱한 게 걸린다) */
    typoShort: chatNear('국장', '국정'),
  }));
  ok(lang.synonym, "'기숙사비'를 물으면 '생활관'도 함께 찾는다");
  ok(lang.chosung, '초성으로도 찾을 수 있다 (한국장학재단 → ㅎㄱㅈㅎㅈㄷ)');
  ok(lang.typo1 && !lang.typo2, '오타 하나는 봐주고 두 개는 안 봐준다', lang);
  ok(!lang.typoShort, '짧은 낱말에는 오타 봐주기를 쓰지 않는다');

  /* ② 되묻기 — 못 찾으면 비슷한 후보를 눌러 볼 수 있게 준다
     🔴 **이름을 박지 않는다** (2026-08-30). 예전에는 `조병두 장학`을 박아 뒀는데 그 공고가
     데이터에서 사라지자(실시간 공고는 60일마다 갈린다) 이 항목이 조용히 빨간불이 됐다 —
     '공고 id를 박지 말 것'과 같은 계열이다. 지금은 **살아 있는 공고 이름에 오타를 하나
     내서** 물어본다. 데이터가 어떻게 바뀌어도 재현된다. */
  const typoQ = await page.evaluate(() => {
    const names = chatMatches().map((m) => m.sch.name)
      .concat((chatNotices() || []).map((n) => n.title));
    for (const n of names) {
      const w = String(n).replace(/\[[^\]]*\]/g, ' ').split(/\s+/)
        .find((x) => /^[가-힣]{3,6}(재단|장학회|문화재단)?$/.test(x) && x.length >= 3);
      if (!w) continue;
      /* 한 글자만 바꾼다 — 오타 봐주기가 살아 있으면 되묻어야 한다 */
      const ch = w[1] === '아' ? '어' : '아';
      return { typo: w.slice(0, 1) + ch + w.slice(2), word: w };
    }
    return null;
  });
  if (!typoQ) console.log('  · 오타를 낼 만한 공고 이름이 없어 되묻기 항목을 건너뜁니다');
  const clarified = typoQ ? await ask(page, `${typoQ.typo} 장학`) : '';
  const askChips = await page.locator('#chat-log .chat-asks .chat-chip').count();
  if (typoQ) {
    /* 2026-11-20 — 말귀(chat-nlu.js)가 오타를 **알아듣고 바로 답하는 것**도 맞다. 단 그 답이 원래 이름(오타 전 낱말)에
       대한 것이어야 한다 — 엉뚱한 답·빈 답은 여전히 빨간불. */
    ok(/이 중 하나인가요|찾았어요/.test(clarified) || askChips > 0 || clarified.includes(typoQ.word),
      `딱 안 맞아도 비슷한 후보를 되묻거나 원래 이름으로 알아듣는다 (물어본 말: ${typoQ.typo} · 원래: ${typoQ.word})`, clarified.slice(0, 60));
  }

  /* ④ 앞 대화 기억 — 공고 하나를 물은 뒤 "그거 서류 뭐야?"가 통하는가 */
  const one = await page.evaluate(() => {
    const m = chatApplyable()[0];
    return m ? m.sch.name : null;
  });
  if (one) {
    await ask(page, one);
    const follow = await ask(page, '그거 서류 뭐야?');
    ok(follow.includes(one.slice(0, 6)) || /서류/.test(follow),
      '"그거 서류 뭐야?"가 앞에서 말한 공고를 가리킨다', follow.slice(0, 70));
  } else {
    ok(false, '앞 대화 기억을 시험할 공고가 있다');
  }

  /* ⑥ 답에서 바로 다음 행동 */
  await ask(page, '서류 뭐 준비해?');
  /* ⚠️ 대화에는 앞선 답들의 버튼도 남아 있다 — **마지막 답의** 버튼을 눌러야 한다.
     (`#chat-log .chat-act:last-child`는 앞 답의 버튼도 함께 걸린다) */
  const lastBot = page.locator('#chat-log .chat-row.bot').last();
  const acts = await lastBot.locator('.chat-act').count();
  ok(acts > 0, '답에서 바로 다음 행동으로 갈 수 있다', { acts });
  const wallet = lastBot.locator('.chat-act[data-act="wallet"]');
  ok(await wallet.count() > 0, "서류 답에는 '보관함 열기'가 붙는다");
  await wallet.click();
  await page.waitForTimeout(700);
  ok(await page.isVisible('#screen-my'), '행동 버튼을 누르면 그 화면으로 간다');
  await page.click('#btn-chat-fab');
  await page.waitForSelector('#chat-sheet:not([hidden])');

  /* ⑦ 못 알아들은 질문을 기기 안에 세어 둔다 (밖으로는 안 보낸다) */
  await ask(page, 'ㅁㄴㅇㄹ 쿼카 사육');
  const missed = await page.evaluate(() => Object.keys(chatMissReport()).length);
  ok(missed > 0, '못 알아들은 질문을 기기 안에 세어 둔다', { missed });

  console.log('\n[4] 카드 → 상세 화면');
  await ask(page, '지금 뭐 신청할 수 있어?');
  const cardCount = await page.locator('#chat-log .sch-card').count();
  if (cardCount > 0) {
    await page.click('#chat-log .sch-card:last-child');
    await page.waitForTimeout(600);
    ok(await page.isVisible('#detail-sheet'), '답에 나온 공고를 누르면 상세가 열린다');
    ok(await page.isHidden('#chat-sheet'), '상세가 열리면 도우미는 닫힌다');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  } else {
    ok(false, '답에 공고 카드가 나온다', { cardCount });
  }

  console.log('\n[5] 대화 목록 스크롤 (시트를 뺏기지 않는가)');
  await page.click('#btn-chat-fab');
  await page.waitForSelector('#chat-sheet:not([hidden])');
  for (let i = 0; i < 4; i++) await ask(page, '지금 뭐 신청할 수 있어?');  // 목록을 길게 만든다
  /* 🔴 마우스가 아니라 **손가락으로 끄는 동작**을 재현해야 한다.
     13차 세션의 학교 검색 스크롤 사고가 이것 때문이었다 — mousedown으로만 검사해서
     '손가락으로 끌면 목록이 안 내려간다'를 한 번도 재현하지 못한 채 통과시켰다.
     Touch는 브라우저 안에서 만들어야 identifier·target이 제대로 붙는다. */
  const sheetEl = page.locator('#chat-sheet');
  /* 아래로 끄는 동작 한 번. sel = 손가락이 닿는 곳, top = 대화 목록을 맨 위에 둘지 */
  const dragDown = (sel, top) => page.evaluate(({ sel, top }) => {
    const log = document.querySelector('#chat-log');
    log.scrollTop = top ? 0 : Math.max(1, Math.floor(log.scrollHeight - log.clientHeight));
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const fire = (type, y) => {
      const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent(type, {
        touches: type === 'touchend' ? [] : [t],
        targetTouches: type === 'touchend' ? [] : [t],
        changedTouches: [t], bubbles: true, cancelable: true,
      }));
    };
    fire('touchstart', r.top + 20);
    fire('touchmove', r.top + 160);           // 아래로 140px 끌기
    fire('touchend', r.top + 160);
    return log.scrollTop;
  }, { sel, top });

  /* 🔴 진짜 지켜야 하는 것 — 대화가 중간에 있을 때 끌면 **스크롤이지 닫기가 아니다.**
     예전에 도우미에 쓸어내려 닫기를 안 붙였던 이유가 이것이었다(시트의 scrollTop이 늘 0이라
     대화를 올려 보려 할 때마다 닫혔다). 지금은 손가락 아래 스크롤 영역까지 보고 판단한다. */
  const midScroll = await dragDown('#chat-log', false);
  ok(midScroll > 0, '대화 목록이 실제로 스크롤된 상태를 만들었다', { midScroll });
  await page.waitForTimeout(400);
  ok(await sheetEl.isVisible(), '대화가 중간일 때 아래로 끌어도 닫히지 않는다(스크롤을 뺏지 않는다)');

  /* 그리고 개발자 지시(2026-08-21) — ✕ 말고 쓸어내려서도 닫혀야 한다 */
  await dragDown('#chat-log', true);
  await page.waitForTimeout(500);
  ok(!(await sheetEl.isVisible()), '대화가 맨 위일 때 아래로 끌면 닫힌다');

  await page.click('#btn-chat-fab');
  await page.waitForSelector('#chat-sheet:not([hidden])');
  await dragDown('.chat-head', false);        // 머리말은 스크롤 영역이 아니다 — 언제나 닫혀야 한다
  await page.waitForTimeout(500);
  ok(!(await sheetEl.isVisible()), '머리말을 아래로 끌면 대화 위치와 무관하게 닫힌다');
  await page.click('#btn-chat-fab');
  await page.waitForSelector('#chat-sheet:not([hidden])');

  console.log('\n[5-1] 🔴 마스코트 — 짧게 누르면 열리고, 끌면 바로 옮겨진다');
  await page.evaluate(() => { const s = document.querySelector('#chat-sheet'); if (s && !s.hidden) chatClose(); });
  await page.waitForTimeout(350);
  ok(await page.locator('#btn-chat-fab .mascot').count() > 0, '떠 있는 버튼이 마스코트로 바뀌었다');
  /* 마스코트 이름은 개발자가 정한 것이라 코드가 마음대로 바꾸면 안 된다 */
  const mascotName = (await page.textContent('#chat-title, .chat-title')) || '';
  ok(mascotName.trim() === '대장님', "마스코트 이름이 '대장님'이다", mascotName.trim());
  /* 인사말 문구는 개발자가 직접 고른 것이라 코드가 바꾸면 안 된다 (2026-08-17) */
  const greet = await page.textContent('#chat-log .chat-row.bot');
  ok(greet.includes('저는 대장님이에요'), '인사말에서 이름을 말한다(개발자 지정 문구)', greet.slice(0, 40));
  /* 🔴 글자 그대로 잠근다 (2026-12-19) — 위 줄은 「저는 대장님이에요」 조각만 봐서, 안내 글 정리(커밋 a22c86776)가 가운데 문장과 느낌표를
     지웠을 때도 초록이었다(대장님은 2026-08-29 지시로 그대로 둔다 — 그 뒤 되살렸다). 2026-08-17 개발자가 고른 문구(커밋 c9dea7b2c) 전체와
     한 글자도 다르지 않아야 한다. 앱 소스에서 읽지 않고 여기 글자로 둔다 — 앱을 바꾸면 검사도 같이 따라가 버린다. */
  const GREETING_0817 = '안녕하세요, 저는 대장님이에요! 이 앱에 있는 공고와 서류 정보로 답해 드려요. 무엇이 궁금하세요?';
  const greetText = ((await page.textContent('#chat-log .chat-row.bot .chat-text')) || '').trim();
  ok(greetText === GREETING_0817, '인사말이 2026-08-17 개발자 문구와 글자 그대로다', greetText.slice(0, 60));

  /* 손가락 동작을 흉내 내는 도우미 — pointer 이벤트를 직접 만들어 보낸다 */
  const press = (opts) => page.evaluate(async ({ hold, dx, dy }) => {
    const fab = document.querySelector('#btn-chat-fab');
    const r = fab.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const send = (type, cx, cy) => fab.dispatchEvent(new PointerEvent(type, {
      pointerId: 1, clientX: cx, clientY: cy, button: 0, bubbles: true, cancelable: true,
    }));
    fab.setPointerCapture = () => {};       // 가짜 이벤트에는 진짜 포인터가 없다
    fab.releasePointerCapture = () => {};
    send('pointerdown', x, y);
    await new Promise((res) => setTimeout(res, hold));
    if (dx || dy) { send('pointermove', x + dx, y + dy); await new Promise((res) => setTimeout(res, 40)); }
    send('pointerup', x + (dx || 0), y + (dy || 0));
    await new Promise((res) => setTimeout(res, 350));
    const after = fab.getBoundingClientRect();
    return { sheetOpen: !document.querySelector('#chat-sheet').hidden, left: after.left, top: after.top };
  }, opts);

  const before = await page.locator('#btn-chat-fab').boundingBox();
  const tap = await press({ hold: 90, dx: 0, dy: 0 });
  ok(tap.sheetOpen, '짧게 누르면 도우미가 열린다');
  ok(Math.abs(tap.left - before.x) < 2 && Math.abs(tap.top - before.y) < 2, '짧게 눌렀을 때는 자리가 안 움직인다');

  /* 🔴 2026-09-06 개발자 지시 — "그냥 손가락으로 바로바로 이동시킬 수 있었으면 해."
     기다리는 시간 없이(hold: 0) 끄는 그 순간부터 따라와야 한다. 이 항목이 초록불이면서
     `hold` 를 늘려야만 옮겨지면 지시가 되돌아간 것이다. */
  await page.evaluate(() => chatClose());
  await page.waitForTimeout(350);
  const quick = await press({ hold: 0, dx: -260, dy: -220 });     // 누르자마자 왼쪽 위로 끌기
  ok(!quick.sheetOpen, '끌어서 옮긴 뒤에는 도우미가 열리지 않는다(옮기려던 것이지 열려던 게 아니다)');
  ok(Math.abs(quick.top - before.y) > 40, '꾹 누르지 않아도 끄는 즉시 옮겨진다', { 전: before.y, 후: quick.top });
  ok(quick.left < before.x - 40, '떼면 가까운 쪽 가장자리에 붙는다', { 전: before.x, 후: quick.left });

  /* ⚠️ 그렇다고 손 떨림이 끌기가 되면 안 된다 — 그러면 버튼이 안 눌리는 것처럼 느껴진다 */
  const placedAfterQuick = await page.locator('#btn-chat-fab').boundingBox();
  const wobble = await press({ hold: 90, dx: 4, dy: 3 });
  ok(wobble.sheetOpen, '살짝 흔들려도(4px) 여전히 열린다');
  ok(Math.abs(wobble.left - placedAfterQuick.x) < 2 && Math.abs(wobble.top - placedAfterQuick.y) < 2,
    '살짝 흔들린 것으로는 자리가 안 움직인다', { 전: placedAfterQuick, 후: { left: wobble.left, top: wobble.top } });
  await page.evaluate(() => chatClose());
  await page.waitForTimeout(350);

  /* 꾹 누른 뒤 끄는 것도 그대로 옮겨져야 한다 — 누르는 버릇이 남은 학생이 막히면 안 된다 */
  const held = await press({ hold: 500, dx: 240, dy: 120 });
  ok(!held.sheetOpen && held.left > placedAfterQuick.x + 40,
    '꾹 눌렀다가 끄는 옛 손버릇도 그대로 옮겨진다', { 전: placedAfterQuick.x, 후: held.left });

  /* 🔴 기다림을 없애면 '누르지 않은 움직임'까지 끌기가 될 수 있다 — 마우스로 그냥 지나가는 것.
     누른 적이 없으면 아무리 멀리 움직여도 마스코트는 제자리에 있어야 한다. */
  const heldBox = await page.locator('#btn-chat-fab').boundingBox();
  const hover = await page.evaluate(async () => {
    const fab = document.querySelector('#btn-chat-fab');
    const r = fab.getBoundingClientRect();
    for (let i = 1; i <= 6; i++) {
      fab.dispatchEvent(new PointerEvent('pointermove', {
        pointerId: 9, clientX: r.left - i * 40, clientY: r.top - i * 30, bubbles: true, cancelable: true,
      }));
      await new Promise((res) => setTimeout(res, 20));
    }
    await new Promise((res) => setTimeout(res, 200));
    const after = fab.getBoundingClientRect();
    return { left: after.left, top: after.top, lifted: fab.classList.contains('lifted') };
  });
  ok(!hover.lifted && Math.abs(hover.left - heldBox.x) < 2 && Math.abs(hover.top - heldBox.y) < 2,
    '누르지 않고 지나가기만 하면 마스코트가 따라오지 않는다', { 전: heldBox, 후: hover });

  /* 하단 탭을 덮어 버리면 학생이 앱을 못 옮겨 다닌다 */
  const low = await press({ hold: 0, dx: 0, dy: 900 });
  const navBox2 = await page.locator('#bottom-nav').boundingBox();
  const fabBox2 = await page.locator('#btn-chat-fab').boundingBox();
  ok(fabBox2.y + fabBox2.height <= navBox2.y + 1, '아무리 아래로 끌어도 하단 탭을 덮지 않는다',
    { fab: fabBox2.y + fabBox2.height, nav: navBox2.y });
  ok(fabBox2.x >= 0 && fabBox2.x + fabBox2.width <= 390, '화면 밖으로 나가지 않는다', fabBox2);

  /* 옮긴 자리가 기억되는가 — 앱을 다시 열어도 그대로여야 한다.
     🔴 **다시 열기 전에 홈으로 옮겨 둔다** (2026-09-09). 이 검사는 앞에서 도우미의
        '행동 버튼'을 눌러 MY 화면으로 갔고(202줄) 돌아온 적이 없다. 예전에는 앱이 다시 열 때
        무조건 홈으로 가서 그게 가려져 있었는데, 이어보기가 생기면서 **하던 화면(MY)으로**
        돌아온다 — 앱이 맞고 이 검사의 가정이 낡은 것이다. 어디에 있는지를 검사가 정한다. */
  await page.click('.nav-item[data-nav="home"]');
  await page.waitForSelector('#screen-home:not([hidden])');
  const placed = await page.locator('#btn-chat-fab').boundingBox();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#screen-home:not([hidden])');
  await page.waitForTimeout(600);
  const after = await page.locator('#btn-chat-fab').boundingBox();
  ok(Math.abs(after.x - placed.x) < 3 && Math.abs(after.y - placed.y) < 3,
    '앱을 다시 열어도 옮긴 자리를 기억한다', { 옮긴자리: placed, 다시연뒤: after });
  await dismissNotify(page);

  console.log('\n[6] 🔴 AI가 꺼져 있는 동안 바깥 통신 0건');
  const aiOff = await page.evaluate(() => typeof chatAiConfigured === 'function' && !chatAiConfigured());
  ok(aiOff, 'AI 자리는 꺼져 있다(endpoint 비어 있음)');
  const external = outbound.filter((u) => !/cdn\.jsdelivr\.net/.test(u));  // 글꼴은 원래부터 쓰던 것
  ok(external.length === 0, 'AI가 꺼진 동안 바깥으로 나간 요청이 없다', external.slice(0, 3));

  /* ============================================================
     [6-1] 🔴 AI를 켰을 때 — 지어낸 답이 화면에 못 올라오는가
     진짜 API 없이 **가짜 AI 서버**를 세워, 일부러 지어낸 응답을 돌려주고
     앱의 검사(chatVerifyAI)가 그걸 막는지 본다. 이게 이 앱의 정직 원칙을
     AI를 켠 뒤에도 지키는 마지막 관문이다.
     ============================================================ */
  console.log('\n[6-1] 🔴 AI 켠 상태 — 지어낸 답 차단 (가짜 서버)');
  const FAKE = 'https://fake-chat-test.workers.dev/ask';
  let sent = null;
  let reply = { picks: [], needSource: true };
  await page.route('https://fake-chat-test.workers.dev/**', async (route) => {
    try { sent = JSON.parse(route.request().postData() || '{}'); } catch (e) { sent = null; }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) });
  });
  await page.evaluate((url) => { CHAT_CONFIG.endpoint = url; }, FAKE);
  await page.evaluate(() => { if (document.querySelector('#chat-sheet').hidden) chatOpen(); });
  await page.waitForSelector('#chat-sheet:not([hidden])');
  ok(await page.evaluate(() => chatAiConfigured()), '가짜 서버로 AI를 켰다');

  /* ⓐ 서버가 '근거 없다'고 하면 안내봇 답으로 되돌아간다 */
  const a1 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(/못 알아들었|찾지 못|이 중 하나인가요/.test(a1), 'needSource면 AI 답을 버리고 안내봇 답을 낸다', a1.slice(0, 60));

  /* 🔴 프로필이 서버로 새지 않는가.
     ⚠️ **본문을 문자열로 훑으면 안 된다** (2026-08-24 교정). 예전 검사는
     `body.includes('한국외국어대학교')`로 판정해서, **장학금 이름·주관기관에 들어 있는 학교명**을
     학생의 학교로 잘못 셌다(`유흥수 장학금 (한국외대 융합일본지역학부)`, provider `한국외국어대학교`).
     그건 공고의 공개 정보라 당연히 나가야 하는 값이고, 그걸 누수로 세면 **영영 빨간불**이 된다.
     늘 실패하는 검사는 나중에 진짜 실패를 가린다.
     그래서 '무엇이 들어 있나'가 아니라 **'어떤 칸이 나가나'**를 본다 — 나가도 되는 칸을 못박고
     그 밖의 칸이 하나라도 붙으면 실패한다. 프로필 칸이 새로 붙는 순간 여기서 잡힌다. */
  ok(sent !== null, 'AI가 실제로 불렸다(요청이 나갔다)');
  const ALLOWED_TOP = ['q', 'items'];
  const ALLOWED_ITEM = ['id', 'name', 'provider', 'amount', 'period', 'summary',
                        'deadline', 'sourceUrl', 'quotes'];
  const topExtra = Object.keys(sent || {}).filter((k) => !ALLOWED_TOP.includes(k));
  const itemExtra = [...new Set((sent && sent.items || [])
    .flatMap((it) => Object.keys(it)).filter((k) => !ALLOWED_ITEM.includes(k)))];
  ok(topExtra.length === 0, '🔴 요청에 정해진 칸(질문·공고) 말고는 아무것도 없다', topExtra);
  ok(itemExtra.length === 0, '🔴 공고 칸에 공개 정보 말고는 아무것도 없다', itemExtra);
  /* 프로필 값 자체가 어딘가에 실려 나가지 않는지도 본다 — 칸 이름을 바꿔 숨겨도 잡힌다.
     학교명은 공고의 공개 정보라 여기서 뺀다(위 주석). */
  const body = JSON.stringify(sent || {});
  const leaked = ['이선주', '3.8', 'gpa', 'bracket', 'flags', 'account', 'resident']
    .filter((k) => body.includes(k));
  ok(leaked.length === 0, '🔴 이름·성적·소득·계좌가 서버로 나가지 않는다', leaked);
  ok(Array.isArray(sent && sent.items) && sent.items.every((i) => i.id && Array.isArray(i.quotes)),
    '보내는 것은 공고 공개 정보와 인용 문장뿐이다');

  /* ⓑ 앱에 없는 공고를 지어내면 통째로 막는다 */
  reply = { picks: [{ id: 'reg-존재하지-않는-공고', quotes: [0] }], lead: '찾았어요!', needSource: false };
  const a2 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(!/찾았어요!/.test(a2), '앱에 없는 공고를 고르면 AI 답을 버린다', a2.slice(0, 60));

  /* ⓒ 진짜 공고를 골랐지만 **없는 금액을 지어낸** 경우 — 그 줄만 버린다
     🔴 인용을 검사하려면 **원문이 실제로 있는 후보**를 골라야 한다. items[0]을 그냥 쓰면
     원문 없는 공고가 걸려 인용이 0개로 나오고, 그걸 '앱이 막았다'로 오해하게 된다
     (2026-08-21에 실제로 이 항목이 오래 빨간불이었던 원인). 후보에 원문 있는 것이 하나도
     없으면 그건 앱 쪽 문제이므로 **여기서 실패로 잡는다.** */
  const quoted = sent.items.find((i) => i.quotes.length);
  ok(!!quoted, '원문 인용이 있는 후보를 AI에게 보낸다', { 후보: sent.items.length, 원문있음: sent.items.filter((i) => i.quotes.length).length });
  ok(sent.items[0].quotes.length > 0, '원문 있는 후보가 목록 앞쪽에 온다(AI가 고를 것이 있다)');
  const realId = (quoted || sent.items[0]).id;
  reply = { picks: [{ id: realId, quotes: [0] }], lead: '최대 987654원을 받을 수 있어요', needSource: false };
  const a3 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(!/987654/.test(a3), '🔴 앱이 모르는 금액이 들어간 문장은 화면에 안 나간다', a3.slice(0, 80));
  ok(/원문/.test(a3), '대신 원문 인용으로 답한다', a3.slice(0, 80));

  /* ⓓ 인용 번호를 범위 밖으로 지어내도 그 인용만 사라진다 */
  reply = { picks: [{ id: realId, quotes: [99] }], lead: '', needSource: false };
  const a4 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(a4.length > 5, '인용 번호가 엉뚱해도 답은 나온다(근거 카드는 진짜)');

  /* ⓔ 정상 응답 — AI 표시와 원문 인용이 함께 나온다 */
  reply = { picks: [{ id: realId, quotes: [0] }], lead: '이 공고가 가장 가까워요', needSource: false };
  const a5 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(/이 공고가 가장 가까워요/.test(a5), '숫자가 없는 요약은 그대로 쓴다');
  ok(await page.locator('#chat-log .chat-ai-tag').count() > 0, 'AI가 만든 답이라고 표시한다');
  ok(await page.locator('#chat-log .chat-quote').count() > 0, '원문 인용 블록이 함께 나온다');

  /* 서버가 통째로 죽어도 앱은 멀쩡해야 한다 */
  await page.route('https://fake-chat-test.workers.dev/**', (route) => route.abort());
  const a6 = await ask(page, '쿼카 사육 지원금 있어?');
  ok(a6.length > 5, 'AI 서버가 죽어도 안내봇 답이 나간다', a6.slice(0, 50));
  await page.evaluate(() => { CHAT_CONFIG.endpoint = ''; });   // 다시 꺼 둔다

  console.log('\n[7] 질문에 스크립트를 넣어도 실행되지 않는다');
  await page.evaluate(() => { window.__xss = false; if (document.querySelector('#chat-sheet').hidden) chatOpen(); });
  await page.waitForSelector('#chat-sheet:not([hidden])');
  await page.waitForTimeout(300);
  await ask(page, '<img src=x onerror="window.__xss=true">');
  const xss = await page.evaluate(() => window.__xss);
  ok(xss === false, '질문 속 스크립트가 실행되지 않는다');
  const raw = await page.locator('#chat-log .chat-row.me').last().textContent();
  ok(raw.includes('<img'), '질문은 글자 그대로 보인다');

  console.log('\n[7-1] 공고 한 건의 칸 묻기 · 인사·사용법 (2026-11-20 개발자 지시)');
  /* 대상 공고는 **지금 화면에 있는 것**에서 고른다(id·이름을 박지 않는다) — 이름이 다른 공고와 겹치지 않고
     원문 주소가 있는 정식 등록 하나. 링크는 앱이 상세 시트에서 쓰는 것(sourceLink)과 **같은 주소**여야 한다. */
  const tgt = await page.evaluate(() => {
    const ms = getMatches().filter((m) => !m.sch.program && m.sch.sourceKind !== 'kosaf');
    for (const m of ms) {
      const name = m.sch.name;
      const href = safeUrl(sourceLink(m.sch, 'detail').href);
      if (!href) continue;
      const lines = requirementLines(m.sch, null, { all: true });
      const r = chatPickEntry(`${name} 원문 링크`);
      if (r && r.entry && r.entry.key === 'r:' + m.sch.id) return { name, href, lines: lines.length, deadline: m.sch.deadline || '' };
    }
    return null;
  });
  if (tgt) {
    await page.evaluate(() => { if (document.querySelector('#chat-sheet').hidden) chatOpen(); });
    await page.waitForSelector('#chat-sheet:not([hidden])');
    await ask(page, `${tgt.name} 원문 링크 뭐야?`);
    const linkHref = await page.locator('#chat-log .chat-row.bot').last().locator('.chat-links a').first().getAttribute('href').catch(() => null);
    ok(linkHref === tgt.href, '「○○ 원문 링크」에 상세 시트와 같은 주소를 준다', { 받은: linkHref, 기대: tgt.href });
    const elig = await ask(page, '그거 지원 자격 알려줘');
    ok(tgt.lines ? /지원 자격/.test(elig) : /정리해 두지 못했어요|지원 자격/.test(elig), '「그거 지원 자격」은 앞에서 말한 공고의 자격을 답한다', elig.slice(0, 80));
    const dl = await ask(page, '그거 마감 언제까지야');
    ok(tgt.deadline ? dl.includes(tgt.deadline) : /마감|기간|정리해 두지 못했어요/.test(dl), '「그거 마감」은 그 공고의 마감일을 글자 그대로 말한다', { 기대: tgt.deadline, 받은: dl.slice(0, 80) });
  } else {
    ok(false, '칸 묻기를 시험할 공고가 있다(원문 주소가 있는 정식 등록)');
  }
  const hello = await ask(page, '안녕하세여');
  ok(/대장님|반가워|여기 있어요/.test(hello), '오타 섞인 인사에도 인사로 답한다', hello.slice(0, 50));
  const how = await ask(page, '서류함 어케 써');
  ok(/서류함/.test(how) && !/못 알아들었/.test(how), '앱 사용법을 오타·줄임말로 물어도 답한다', how.slice(0, 50));
  const quokka = await ask(page, '쿼카 사육 지원금 있어?');
  ok(/못 알아들었|찾지 못|없어요|못 찾/.test(quokka), '지식이 늘어도 모르는 질문은 여전히 "못 찾았다"', quokka.slice(0, 60));

  console.log('\n[7-2] 입력 칸 레이아웃 — 눌렀을 때 · 키보드가 올라왔을 때 (2026-11-20 개발자 제보)');
  /* 실측 원인: 입력 칸 49px(줄 높이) · 보내기 44px 이 윗선만 맞아 아래가 어긋났고, 키보드가 올라와도 시트는
     화면 높이(dvh) 그대로라 키보드 뒤로 들어갔다. 키보드는 헤드리스에 없으므로 visualViewport 를 줄여 흉내 낸다. */
  await page.tap('#chat-input');
  await page.waitForTimeout(200);
  const align = await page.evaluate(() => {
    const a = document.querySelector('#chat-input').getBoundingClientRect();
    const b = document.querySelector('.chat-send').getBoundingClientRect();
    return { inH: Math.round(a.height), btnH: Math.round(b.height), dMid: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) };
  });
  ok(align.inH === align.btnH && align.dMid < 1, '눌렀을 때 입력 칸과 보내기 단추의 높이·가운데가 같다', align);
  const kb = await page.evaluate(() => {
    const real = Object.getOwnPropertyDescriptor(window, 'visualViewport');
    const fake = { height: innerHeight - 336, width: innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'visualViewport', { value: fake, configurable: true });
    const rect = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    chatFitKeyboard();
    const open = { vv: [0, fake.height], sheet: rect('#chat-sheet'), head: rect('.chat-head'), input: rect('#chat-input') };
    fake.offsetTop = 120; chatFitKeyboard();                      // 사파리가 보이는 칸을 밀어 올린 경우
    const panned = { vv: [120, 120 + fake.height], sheet: rect('#chat-sheet'), input: rect('#chat-input') };
    /* 🔴 실기기(아이폰 홈 화면 앱 · 2026-11-20 개발자 화면 녹화)에서는 키보드가 올라오면 **innerHeight 도 같이 줄었다** —
       '가린 높이 = innerHeight − 보이는 칸'으로 재던 첫 수리가 0 을 얻어 아무것도 안 했고, 시트는 dvh(키보드 무관) 그대로
       78% 높이라 아래(추천 칩·입력 칸)가 키보드 뒤로 들어가 사파리가 화면을 밀어 올렸다. 그 경우를 따로 흉내 낸다. */
    const realIH = Object.getOwnPropertyDescriptor(window, 'innerHeight');
    const fullH = innerHeight;
    fake.height = fullH; fake.offsetTop = 0; chatFitKeyboard();          // 키보드 닫힌 상태를 한 번 본다(기준 높이)
    Object.defineProperty(window, 'innerHeight', { get: () => fullH - 336, configurable: true });
    fake.height = fullH - 336; fake.offsetTop = 0; chatFitKeyboard();
    const shrunk = { vv: [0, fake.height], sheet: rect('#chat-sheet'), head: rect('.chat-head'), input: rect('#chat-input'), chips: getComputedStyle(document.querySelector('#chat-chips')).display };
    if (realIH) Object.defineProperty(window, 'innerHeight', realIH); else delete window.innerHeight;
    fake.height = innerHeight; fake.offsetTop = 0; chatFitKeyboard();   // 키보드가 내려감
    const closed = { sheet: rect('#chat-sheet'), inline: document.querySelector('#chat-sheet').style.bottom + document.querySelector('#chat-sheet').style.top };
    if (real) Object.defineProperty(window, 'visualViewport', real); else delete window.visualViewport;
    return { open, panned, shrunk, closed };
  });
  const inside = (box, vv) => box.top >= vv[0] - 1 && box.bottom <= vv[1] + 1;
  ok(inside(kb.open.sheet, kb.open.vv) && inside(kb.open.input, kb.open.vv) && inside(kb.open.head, kb.open.vv),
    '키보드가 올라오면 시트(머리말·입력 칸까지)가 보이는 칸 안에 들어온다', kb.open);
  ok(inside(kb.panned.sheet, kb.panned.vv) && inside(kb.panned.input, kb.panned.vv), '사파리가 화면을 밀어 올려도 보이는 칸 안이다', kb.panned);
  ok(inside(kb.shrunk.sheet, kb.shrunk.vv) && inside(kb.shrunk.head, kb.shrunk.vv) && inside(kb.shrunk.input, kb.shrunk.vv) && kb.shrunk.chips === 'none',
    '🔴 아이폰처럼 화면 높이(innerHeight)까지 같이 줄어도 시트가 보이는 칸 안이고 추천 칩 줄은 접힌다', kb.shrunk);
  ok(kb.closed.inline === '' && kb.closed.sheet.bottom >= 843, '키보드가 내려가면 원래 자리로 돌아간다', kb.closed);

  console.log('\n[7-3] 대화 창 위에서 손가락을 밀어도 뒤 화면이 따라 올라가지 않는다 (2026-11-20 개발자 제보 · 아이폰 스크린샷)');
  /* 키보드가 떠 있는 아이폰은 시트의 머리말·빈 자리·입력 줄에서 위로 밀면 **화면 전체**가 밀려 올라갔다(입력 칸 자리에 커서만 떠 남음).
     허용하는 손짓은 셋뿐 — 대화 목록이 그 방향으로 더 굴러갈 수 있을 때 · 추천 칩 줄·입력 칸의 가로 밀기 · 아래로 쓸어 닫기(enableSheetSwipe 가 따로 받는다).
     진짜 손가락은 헤드리스에 없으므로 TouchEvent 를 보내고 브라우저 기본 동작(스크롤)을 막았는지(defaultPrevented)를 본다. */
  await page.evaluate(() => { if (document.querySelector('#chat-sheet').hidden) chatOpen(); });
  await page.waitForSelector('#chat-sheet:not([hidden])');
  for (let i = 0; i < 3; i++) await ask(page, '지금 뭐 신청할 수 있어?');   // 대화 목록을 굴러갈 만큼 길게
  const swipe = await page.evaluate(() => {
    const send = (el, x0, y0, x1, y1) => {
      const mk = (x, y) => new Touch({ identifier: 7, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [mk(x0, y0)], targetTouches: [mk(x0, y0)], changedTouches: [mk(x0, y0)] }));
      const mv = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [mk(x1, y1)], targetTouches: [mk(x1, y1)], changedTouches: [mk(x1, y1)] });
      el.dispatchEvent(mv);
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [mk(x1, y1)] }));
      return mv.defaultPrevented;
    };
    const log = document.querySelector('#chat-log');
    const head = document.querySelector('.chat-head');
    const form = document.querySelector('#chat-form');
    const chips = document.querySelector('#chat-chips');
    const out = {};
    out.headUp = send(head, 200, 300, 200, 200);                         // 머리말에서 위로
    out.formUp = send(form, 200, 800, 200, 700);                         // 입력 줄에서 위로
    log.scrollTop = 0;
    out.logUpMid = send(log, 200, 600, 200, 500);                        // 목록 맨 위에서 위로 밀기 = 아래 내용 보기(굴러가야 한다)
    log.scrollTop = log.scrollHeight;
    out.logUpEnd = send(log, 200, 600, 200, 500);                        // 목록 맨 아래에서 위로 = 더 갈 데가 없다(뒤 화면이 끌려가면 안 된다)
    out.logDownEnd = send(log, 200, 500, 200, 600);                      // 맨 아래에서 아래로 = 위 내용 보기(굴러가야 한다)
    out.chipsSide = send(chips, 300, 740, 150, 740);                     // 칩 줄 가로(세로 흔들림 0 — 아래로 흔들리면 쓸어 닫기가 받는다)
    out.scrollable = log.scrollHeight > log.clientHeight + 5;
    return out;
  });
  ok(swipe.scrollable, '대화 목록이 굴러갈 만큼 길다(시험 조건)', swipe);
  ok(swipe.headUp && swipe.formUp, '머리말·입력 줄에서 위로 밀면 브라우저 스크롤을 막는다(뒤 화면이 안 올라간다)', swipe);
  ok(swipe.logUpEnd, '대화 목록이 끝까지 내려가 있으면 더 밀어도 뒤 화면으로 넘어가지 않는다', swipe);
  ok(!swipe.logUpMid && !swipe.logDownEnd, '대화 목록은 갈 데가 있으면 그대로 굴러간다(대화 확인은 된다)', swipe);
  ok(!swipe.chipsSide, '추천 칩 줄의 가로 밀기는 막지 않는다', swipe);

  console.log('\n[8] 콘솔 오류');
  ok(errors.length === 0, '콘솔·페이지 오류 없음', errors.slice(0, 3));

  await page.screenshot({ path: `${__dirname}/shot-chat.png` });
  await browser.close();

  console.log(fail === 0 ? '\n✅ 도우미 검증 통과' : `\n❌ 실패 ${fail}건`);
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

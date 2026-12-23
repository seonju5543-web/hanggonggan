/* 커뮤니티 화면 검사 — [7] 대화방  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [7] 대화방 — 주기적으로 묻고, 닫으면 멈춘다 · 과팅 방의 안전 세 줄 · 신고 시트(까닭을 미리 고르지 않는다)
         · (R2) 대화 목록은 탭이 아니라 머리줄 대화 단추 → #screen-crooms(‹ 로 돌아오면 초점은 그 단추) · 못 받음 · 빈 꼴(갈 곳 둘)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[6] 을 마친 학생(FILL.verified·board·gating — 성인 확인 · 과팅 프로필) — 로그인한 채 켜고 커뮤니티를 연다. 방 41 의 안 읽은 말 1 은 그대로(이 파일이 읽는다).
   🔴 대화의 새 검사(R6 · CH-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-chat.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, HOSTILE, received, st, rpcs, lastRpc, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 대화방', fill: ['verified', 'board', 'gating'], minSent: 10 }, async ({ onPort, newPage, settle, shot, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    console.log('\n[7] 대화방');
    {
      /* 대화는 탭이 아니다(D1) — 머리줄 대화 단추 → 대화 목록 화면(#screen-crooms · S1 · CH-11 의 자리).
         아이폰처럼 누른 단추에 초점이 안 가도(스크립트로 누름 · 초점은 문서 맨 앞) ‹ 로 돌아오면 초점이 그 단추로 — 누른 단추를 scNav 에 넘긴다(R1 검토 반영의 from) */
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-chat').click(); });
      await page.waitForTimeout(700);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('crooms-h').textContent, document.activeElement && document.activeElement.id, document.querySelectorAll('#crooms-body .sc-room-row').length,
        document.getElementById('bottom-nav').hidden, document.querySelector('.nav-item.active').dataset.nav]),
        ['crooms', '대화', 'crooms-h', 2, false, 'community'], '🔴 머리줄 대화 단추를 누르면 대화 목록 화면이 열린다(탭이 아니다) · 제목에 초점 · 아래 탭은 보이고 「커뮤니티」가 켜진 채');
      ok(/디자이너 구해요/.test(await page.innerText('#crooms-body')), '대화 목록에 방이 보인다');
      ok(await page.isVisible('.nav-item[data-nav="community"] .nav-dot'), '안 읽은 말이 있으면 아래 탭에 점이 뜬다');
      eq([await page.$eval('#crooms-body .sc-room-row .sc-room-unread', (e) => e.textContent.replace(/\s+/g, ' ').trim()), await page.evaluate(() => [document.getElementById('sc-chat').getAttribute('aria-label'), document.getElementById('sc-chat-n').textContent])],
        ['안 읽은 말 1', ['대화, 안 읽은 말 1', '1']], '🔴 안 읽은 말이 **몇 개인지** 방 줄에 적히고 머리줄 대화 단추에도 숫자가 뜬다(낭독기 「대화, 안 읽은 말 1」)');
      await page.click('#screen-crooms .sub-back');
      await page.waitForTimeout(500);
      eq(await page.evaluate(() => [currentScreen, document.activeElement && document.activeElement.id]), ['community', 'sc-chat'],
        '🔴 ‹ 로 돌아오면 커뮤니티 그대로 · 초점은 대화 단추로(누른 단추를 넘긴다 — 아이폰은 누른 단추에 초점을 주지 않는다)');
      await page.click('#sc-chat');
      await page.waitForTimeout(700);
    }
    await page.click('#crooms-body .sc-room-row');
    await page.waitForTimeout(800);
    eq(await page.evaluate(() => [document.getElementById('sc-chat-n').hidden, document.getElementById('sc-chat').getAttribute('aria-label'), !document.querySelector('#crooms-body .sc-room-row[data-room="41"] .sc-room-unread')]),
      [true, '대화', true], '… 방을 열어 읽으면 머리줄 숫자와 (방 밑에 깔린) 대화 목록 줄의 숫자가 바로 사라진다');
    ok((await page.innerText('#sc-msgs')).includes(HOSTILE) && await page.evaluate(() => !window.__xss && document.querySelectorAll('#sc-msgs img').length === 0), '🔴 남이 보낸 말의 태그가 요소가 되지 않는다');
    ok(/나래 · 가람\(나\)/.test(await page.innerText('#sc-room-who')), '방에 누가 있는지 닉네임으로 보인다');
    await shot(page, 'room');
    eq(await page.evaluate(() => { const vis = (e) => !!e.offsetParent; return [document.querySelectorAll('#sc-msgs .sc-msg').length, document.querySelectorAll('#sc-msgs .sc-msg-who').length, [...document.querySelectorAll('#sc-msgs [data-sc="report"]')].filter(vis).length]; }),
      [2, 1, 1], '🔴 같은 사람이 이어서 한 말은 한 묶음 — 이름은 맨 위에 한 번, 「신고」는 맨 아래에 한 번(전에는 말풍선마다 다 붙었다)');
    ok(await page.$eval('#sc-msg-go', (b) => b.disabled), '빈 말은 못 보낸다는 것이 단추에 보인다');
    await page.click('[data-sc="room-leave"]');
    await page.waitForTimeout(300);
    eq([rpcs('room_leave').length, await page.$eval('[data-sc="room-leave"]', (b) => b.textContent.trim())], [0, '한 번 더 누르면 나가요'], '🔴 「나가기」는 한 번 눌러서는 나가지 않는다(되돌릴 수 없는 일 — 두 번 눌러야 한다)');
    await page.fill('#sc-msg-in', '010-1111-2222 로 연락 주세요');
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(300);
    eq(rpcs('room_send').length, 0, '연락처를 적으면 한 번 멈춰 세운다(바로 안 나간다)');
    await page.fill('#sc-msg-in', '반갑습니다');
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(500);
    eq(lastRpc('room_send') && lastRpc('room_send').body, { p_room: 41, p_body: '반갑습니다' }, '말하기 — 방 번호와 말만 보낸다');
    const pollsBefore = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    await page.waitForTimeout(4600);
    eq(await page.$$eval('#sc-msgs .sc-msg-body', (els) => els.filter((e) => e.textContent === '반갑습니다').length), 1, '🔴 보낸 말은 다음 확인 뒤에도 한 번만 보인다(진짜 번호로 돌아온 내 말이 한 번 더 붙던 결함 — 리뷰 12번)');
    const pollsOpen = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    ok(pollsOpen > pollsBefore, '방이 열려 있는 동안 새 말을 주기적으로 묻는다', [pollsBefore, pollsOpen]);
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(700);
    const pollsClosed = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    await page.waitForTimeout(5000);
    eq(received.filter((r) => r.path === '/rest/v1/room_messages_v').length, pollsClosed, '🔴 방을 닫으면 더 묻지 않는다');
    /* 말을 줄이는 회차가 지우면 안 되는 말 — 만남 안전 · 신고(2026-12-06 말 다듬기 리뷰). 펼치기 전 글이라 textContent 로 잰다 */
    await page.click('.sc-room-row[data-room="42"]');
    await page.waitForTimeout(800);
    {
      const lines = await page.$$eval('#detail-sheet .sc-safety li', (li) => li.map((x) => x.textContent.trim()));
      ok(lines.length === 3 && /사람 많은 곳/.test(lines[0]) && /친구 한 명에게 미리 알려요/.test(lines[1]) && /학교·성인 여부만 확인해요/.test(lines[2]) && /보증하지 않아요/.test(lines[2]),
        '🔴 과팅 대화방에는 「만나기 전에 확인할 것」 세 줄이 있다(만날 곳 · 친구에게 알리기 · 앱이 확인하는 것의 끝)', lines);
    }
    await page.click('#sc-msgs [data-sc="report"]:visible');
    await page.waitForTimeout(300);
    {
      const t = await sheetText(page);
      ok(/세 명이 신고하면/.test(t) && /차단/.test(t), '🔴 신고 시트가 「세 명이 신고하면」 먼저 내려간다는 것과 차단 단추를 보인다', t);
    }
    /* 🔴 신고 까닭은 미리 골라 두지 않는다(재설계 S8 · 2026-12-19 R0) — 전에는 첫 까닭 「욕설·비방」이 골라진 채 열려, 고르지 않고 보내면 그 까닭으로 나갔다 */
    eq(await page.evaluate(() => {
      const g = document.getElementById('sc-rreason'), send = document.querySelector('#detail-sheet [data-sc="report-send"]');
      const box = g && g.closest('[role="group"]'), name = box && document.getElementById(box.getAttribute('aria-labelledby') || '');
      return [g ? g.querySelectorAll('.chip.active, [aria-pressed="true"]').length : -1, send ? send.getAttribute('aria-disabled') : 'no-button', name ? name.textContent.trim() : null];
    }), [0, 'true', '까닭'], '🔴 신고 시트는 까닭이 하나도 골라지지 않은 채 열리고 「신고 보내기」는 꺼져 있다(aria-disabled) · 까닭 묶음에 이름이 있다');
    {
      const n0 = rpcs('report_create').length;
      await page.click('#detail-sheet [data-sc="report-send"]', { force: true });   // 꺼진 단추 — 눌러 본다(aria-disabled 는 자동 누름이 기다리므로 force)
      await page.waitForTimeout(300);
      eq([rpcs('report_create').length - n0, await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('#sc-rreason')))], [0, true],
        '… 고르기 전에 눌러도 요청이 나가지 않고 · 초점이 까닭 칩으로 간다');
      if (await page.$('#sc-rreason')) {
        await page.click('#sc-rreason .chip[data-v="광고·도배"]');
        eq(await page.$eval('#detail-sheet [data-sc="report-send"]', (b) => b.getAttribute('aria-disabled')), null, '… 까닭을 고르면 켜진다');
        await page.click('#detail-sheet [data-sc="report-send"]');
        await page.waitForTimeout(600);
      }
      const rc = lastRpc('report_create');
      eq([rpcs('report_create').length - n0, rc && rc.body.p_reason, rc && rc.body.p_type], [1, '광고·도배', 'message'], '… 고른 까닭으로 한 번 나간다');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    {
      /* 대화 목록을 못 받았으면 까닭 + 다시 불러오기(빈 것과 다른 얼굴 · S9) · 방이 하나도 없으면 무엇이 비었는지 + 갈 곳 둘(CH-11) — 「팀 모집 보기」는 그 탭으로 */
      st.failView = 'rooms_v';
      await page.evaluate(() => { sc.rooms = null; sc.page.crooms.draw({}); });
      await page.waitForTimeout(700);
      const failed = await page.innerText('#crooms-body');
      st.noRooms = true;
      if (await page.$('#crooms-body [data-sc="retry"]')) await page.click('#crooms-body [data-sc="retry"]');
      await page.waitForTimeout(700);
      const empty = await page.innerText('#crooms-body');
      if (await page.$('#crooms-body [data-sc="go-tab"][data-v="team"]')) await page.click('#crooms-body [data-sc="go-tab"][data-v="team"]');
      await page.waitForTimeout(900);
      const went = await page.evaluate(() => [currentScreen, sc.tab, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim(), sc.nav.length,
        !!document.activeElement && document.activeElement.matches('.sc-tabs .sc-tab[aria-selected="true"]')]);
      st.noRooms = false;
      eq([/문제가 생겼어요/.test(failed) && /다시 불러오기/.test(failed) && !/아직 대화방이 없어요/.test(failed), /아직 대화방이 없어요/.test(empty) && /팀 모집 보기/.test(empty) && /과팅 보기/.test(empty), went],
        [true, true, ['community', 'team', '팀 모집', 0, true]], '🔴 대화 목록을 못 받으면 「없어요」가 아니라 까닭과 다시 불러오기 · 방이 없으면 「아직 대화방이 없어요」 + 「팀 모집 보기」·「과팅 보기」 · 누르면 그 탭으로(초점도 그 탭 — 숨은 화면의 단추에 남아 문서 맨 앞으로 떨어지지 않게 · R2 검토)');
      await page.evaluate(() => { sc.rooms = null; return scLoadRooms(); });
    }

    await ctx.close();
});

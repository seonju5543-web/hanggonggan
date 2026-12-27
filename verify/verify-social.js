/* 커뮤니티 · 팀 모집 · 과팅 · 지갑 — 앱(브라우저) 검증  (2026-11-28 · 2026-12-23 분야별 여덟 파일로 나눔)
   ─────────────────────────────────────────────────────────────────────
   서버 표의 규칙은 verify-social-sql.mjs(진짜 Postgres)가, 서버 프로그램은 verify-social-server.mjs 가 본다.
   이 검사는 **앱이 실제로 무엇을 그리고 무엇을 보내는가**다 — 앱 사본을 띄우고 가짜 Supabase·가짜 커뮤니티
   서버를 세워 요청을 전부 받아 적는다.

   🔴 한 파일이 화면 검사 워크플로의 드라이버 시한(300초)을 넘어 분야별로 나눴다(검사는 하나도 빼지 않았다 — 나눈 까닭·파일 목록은 verify/social-harness.js).
        이 파일 [1]~[3] · [9] · [9-1] · [11] · [12]   ·   verify-social-board.js [4] 게시판   ·   verify-social-team.js [5] 팀 모집   ·   verify-social-gating.js [6] 과팅
        verify-social-chat.js [7] 대화방   ·   verify-social-wallet.js [8] 지갑   ·   verify-social-parts.js [13] 공용 부품   ·   verify-social-news.js [14] 새 소식

   보는 것(이 파일)
     [1] 꺼져 있으면(저장소 그대로) 탭 다섯 칸 그대로 · 커뮤니티 요청 0건
     [2] 켜져 있어도 화면을 열기 전에는 요청 0건 · 로그인 전에는 문턱만(머리줄 토큰 알약·대화 단추도 숨는다)
     [3] 학교 확인(메일) → 닉네임 — 보내는 칸이 정해진 것뿐 · 저장하지 않는 것·가릴 것을 말한다
         · (재설계 R2) 위 탭은 셋 · 탭 아래 상태 줄은 '지금 할 일' 하나(과팅 탭은 문턱 카드가 대신) · 닉네임·학교 줄은 머리에서 지갑 시트 맨 밑으로(D5) ·
           머리줄 대화 단추(학교 확인 뒤 · 안 읽은 말 숫자 · 44px) · 탭은 화살표·Home·End
     [9] 「신청 준비」 앞의 문 — 토큰을 쓴 뒤에 이어진다 · (R2) 모자라면 공고 화면을 떠나지 않고 지갑 시트로(「돌아가기」)
     [9-1] 결제·본인확인 창에서 돌아오면 하던 곳으로(#community/<탭> · 지갑은 지갑 시트) — 휴대폰에서 본인확인 창을 거쳐 되돌아와도(가짜 포트원)
     [10] 🔴 어떤 요청에도 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 — 나눈 파일마다 그 파일이 보낸 요청 전부로(runSocial · 이 파일은 [11]·[12] 까지)
     [11] 키보드가 오르면 글 화면의 댓글 줄이 키보드 바로 위에(keyboard-fit.js · 가짜 visualViewport 로 셈만) · 홈 막대 여백을 뺀다(CDP 안전 영역 흉내) ·
          🔴 게시판 표를 못 받아도 공고 시트에서 연 글의 댓글이 닉네임으로 나가지 않는다(R1 검토 · 다음에 열면 다시 받는다)
     [12] (R2 검토) 커뮤니티를 처음 열 때 — 공고 시트 「전체 보기」·밖에서 고른 탭을 이 기기에 기억한 탭·칩으로 덮지 않는다(저장이 막힌 기기에서도)
          · (재설계 R4) 「전체 보기」는 공고 모아 보기 화면(#screen-cref — [5] 에서도 · ‹ = 그 공고 시트 · 알약 「이야기 쓰기」)

   🔴 [3]→[9]→[9-1] 은 한 페이지로 이어 돈다. [4]~[8] 이 서버에 남긴 것은 [9] 앞에서 FILL 로 채운다(social-harness.js).
      [1]·[2] 는 문 — 꺼진 판(저장소 그대로) 사본은 이 파일만 띄운다.

   실행: CHROME_PATH=... node verify/verify-social.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { fs, path, ok, eq, TOKEN, received, st, social, rpcs, lastRpc, boardsReq, setStr, FILL, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 문·복귀·키보드', off: true, minSent: 30 }, async ({ onPort, offPort, onDir, errors, newPage, settle, shot, sheetText }) => {
    /* ───────────── [1] 꺼져 있으면 ───────────── */
    console.log('\n[1] 꺼져 있으면(저장소 그대로) 앱은 지금 그대로다');
    {
      const { ctx, page } = await newPage(false);
      const asked = [];
      page.on('request', (r) => { if (!r.url().startsWith(`http://localhost:${offPort}/`)) asked.push(r.url()); });
      await page.goto(`http://localhost:${offPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      eq(await page.$$eval('#bottom-nav .nav-item', (b) => b.map((x) => x.dataset.nav)), ['home', 'explore', 'activities', 'applications', 'my'], '아래 탭은 다섯 칸 그대로다(커뮤니티 단추가 없다)');
      ok(await page.evaluate(() => socialConfigured() === false && document.getElementById('screen-community').hidden), 'socialConfigured() 가 false · 커뮤니티 화면은 숨어 있다');
      const went = await page.evaluate(() => { let n = 0; socialApplyGate({ id: 's' }, () => { n++; }); socialSheetAttach({ kind: 'activity', id: 'a', title: 't' }); return [n, tmCardFoot({ id: 'a' })]; }).catch((e) => String(e));
      eq(went, [1, ''], '「신청 준비」 문은 그대로 지나가고 · 활동 카드 아랫줄은 빈 글자다');
      eq(asked.filter((u) => /supabase|workers\.dev|localhost/.test(u)), [], '🔴 로그인 서버·커뮤니티 서버로 나간 요청이 0건이다');
      await ctx.close();
    }

    /* ───────────── [2] 켜져 있어도 ───────────── */
    console.log('\n[2] 켜져 있어도 — 화면을 열기 전에는 묻지 않는다 · 로그인 전에는 문턱만');
    {
      const { ctx, page } = await newPage(false);
      await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      eq(await page.$$eval('#bottom-nav .nav-item', (b) => b.map((x) => x.dataset.nav)), ['home', 'explore', 'activities', 'applications', 'community', 'my'], '아래 탭에 「커뮤니티」가 MY 앞에 생긴다');
      eq(social().length, 0, '🔴 앱을 켠 것만으로는 커뮤니티 요청이 0건이다');
      await page.click('.nav-item[data-nav="community"]');
      await page.waitForTimeout(400);
      ok(/로그인하면 커뮤니티를 볼 수 있어요/.test(await page.innerText('#community-body')), '로그인 전에는 로그인 문턱만 보인다');
      eq(await page.evaluate(() => [document.getElementById('sc-purse').hidden, document.getElementById('sc-chat').hidden]), [true, true], '… 머리줄의 토큰 알약·대화 단추도 둘 다 숨는다(S1)');
      eq(social().length, 0, '… 로그인 전에는 여전히 0건');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(over <= 0, '탭 여섯 칸이 390px 화면을 넘치지 않는다', over);
      await ctx.close();
    }

    /* ───────────── [3]·[9]·[9-1] 로그인한 학생 — 한 페이지로 이어 돈다 ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    eq(social().length, 0, '(로그인한 채 켜도 커뮤니티 화면을 열기 전에는 0건)');

    console.log('\n[3] 학교 확인(메일) → 닉네임');
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    ok(rpcs('member_me').length === 1 && rpcs('wallet_me').length >= 1, '화면을 열면 내 확인 상태와 지갑을 한 번 묻는다', [rpcs('member_me').length, rpcs('wallet_me').length]);
    ok(/글쓰기·팀 지원은 학교 확인 뒤에 돼요/.test(await page.innerText('#community-body')), '확인 전에는 안내 줄과 「학교 확인」 단추가 보인다');
    eq(await page.evaluate(() => [document.querySelectorAll('#community-body .sc-note').length, document.querySelectorAll('#community-body [data-sc="verify"]').length, !document.getElementById('sc-purse').hidden, document.getElementById('sc-chat').hidden]),
      [1, 1, true, true], '🔴 학교 확인 전 — 탭 아래 상태 줄은 「지금 할 일」 하나뿐 · 토큰 알약은 보이고 대화 단추는 숨는다(방이 생길 수 없다 · S1)');
    eq(await page.evaluate(() => { const f = document.getElementById('sc-fab'); return [!!f, !!f && f.hidden, !!f && f.parentElement && f.parentElement.id]; }), [true, true, 'app'],
      '🔴 (R3) 가운데 쓰기 알약은 켜진 앱에만 생기고(#app 바로 밑 — 화면을 당겨도 함께 밀리지 않는다) · 학교 확인 전에는 숨는다(그 자리의 주 단추는 상태 줄 「학교 확인」 — 화면마다 채운 주 단추 하나)');
    {
      /* 과팅 탭에서는 상태 줄 대신 문턱 카드가 그 일을 한다 — 「학교 확인」 단추가 둘 겹치지 않는다(S1 · GT-06) ·
         (재설계 R7 · GT-06) 카드는 줄 셋 「학교 확인 · 성인 확인 · 과팅 프로필」 — 지금 할 줄(학교 확인)만 진하게 + 「확인하기」 · 뒤 두 줄은 단추 없음 · 설명 문장 없음 */
      await page.click('.sc-tabs .sc-tab:has-text("과팅")');
      await page.waitForTimeout(400);
      eq(await page.evaluate(() => [document.querySelectorAll('#community-body .sc-note').length,
        [...document.querySelectorAll('#sc-pane .gt-step')].map((li) => [li.querySelector('.gt-step-name').firstChild.textContent.trim(), li.classList.contains('now'), [...li.querySelectorAll('button')].map((b) => b.textContent.trim()).join('')]),
        document.querySelectorAll('#community-body [data-sc="verify"]').length, document.querySelectorAll('#sc-pane .sc-lead, #sc-pane .sc-card-title').length]),
        [0, [['학교 확인', true, '확인하기'], ['성인 확인', false, ''], ['과팅 프로필', false, '']], 1, 0], '🔴 과팅 탭 — 위 상태 줄은 그리지 않고 문턱 카드 하나(줄 셋 · 학교 확인만 「확인하기」)가 말한다(단추가 겹치지 않는다 · 설명 문장 없음)');
      await page.click('.sc-tabs .sc-tab:has-text("게시판")');
      await page.waitForTimeout(400);
    }
    await page.click('[data-sc="verify"]');
    await page.waitForTimeout(300);
    await shot(page, 'verify');
    /* 말을 줄이는 회차가 지우면 안 되는 말 — 무엇을 저장하지 않고 무엇을 지우는가(개인정보 · 2026-12-06 말 다듬기 리뷰) */
    ok(/이메일 주소는 저장하지 않아요/.test(await sheetText(page)), '🔴 학교 메일 확인 시트가 이메일 주소를 저장하지 않는다고 말한다');
    await page.click('#sc-vmode .chip[data-v="doc"]');
    await page.waitForTimeout(300);
    {
      const t = await sheetText(page);
      ok(/주민등록번호·학번은 가리고/.test(t) && /사진은 바로 지워요/.test(t), '🔴 학생증·재학증명서로 바꾸면 주민등록번호·학번을 가리라는 말과 사진을 바로 지운다는 말이 있다', t);
    }
    await page.click('#sc-vmode .chip[data-v="mail"]');
    await page.waitForTimeout(300);
    await page.fill('#sc-email', 'Me@Hufs.ac.kr');
    await page.click('[data-sc="mail-send"]');
    await page.waitForTimeout(400);
    const sendReq = received.filter((r) => r.path === '/worker/verify/send').pop();
    eq(sendReq && [Object.keys(sendReq.body), sendReq.body.email, sendReq.auth], [['email'], 'me@hufs.ac.kr', 'Bearer ' + TOKEN], '인증 번호 받기 — 보내는 것은 이메일 하나(소문자로) · 내 로그인 토큰으로');
    await page.fill('#sc-code', '123456');
    await page.click('[data-sc="mail-check"]');
    await page.waitForTimeout(600);
    eq(Object.keys((received.filter((r) => r.path === '/worker/verify/check').pop() || {}).body || {}), ['code'], '번호 확인 — 보내는 것은 번호 하나');
    ok(await page.isVisible('#sc-nick'), '확인이 끝나면 닉네임 정하기가 뜬다');
    eq(await page.evaluate(() => ((document.querySelector('#sc-todo .sc-note span') || {}).textContent || '').trim()), '닉네임이 아직 없어요',
      '🔴 … 그 밑 상태 줄도 바로 「닉네임이 아직 없어요」로(닉네임 시트를 그냥 내려도 「학교 확인 뒤에」가 남지 않는다 · R2 검토)');
    eq(await page.inputValue('#sc-dept'), '영어통번역학과', '학과 칸은 내 프로필의 학과로 미리 채워진다(보내기 전 · 고칠 수 있다)');
    await page.fill('#sc-nick', '가람');
    await page.click('[data-sc="profile-save"]');
    await page.waitForTimeout(600);
    eq(lastRpc('member_set_profile') && lastRpc('member_set_profile').body, { p_nickname: '가람', p_dept: '영어통번역학과' }, '닉네임 저장 — 보내는 칸은 닉네임·학과 둘뿐');
    ok(!/가람 · 한국외국어대학교/.test(await page.innerText('#community-body')) && !(await page.$('#community-body .sc-me')) && !(await page.$('#sc-todo .sc-note')),
      '🔴 머리 아래 닉네임·학교 줄이 없다(S1 · D5 — 지갑 시트 맨 밑 작은 줄로) · 확인을 마치면 상태 줄도 사라진다');
    await page.click('#sc-purse');
    await page.waitForTimeout(400);
    {
      const t = await sheetText(page);
      ok(/가람 · 한국외국어대학교/.test(t) && await page.isVisible('#detail-sheet .sc-who [data-sc="edit-me"]') && await page.isVisible('#detail-sheet .sc-who [data-sc="blocks-open"]'),
        '… 내 닉네임·학교와 「수정」·「차단한 사람」은 지갑 시트 맨 밑 작은 줄에 있다(D5 임시 자리 — MY 「커뮤니티」 줄이 정해지기 전)', t);
      await page.click('#detail-sheet .sc-who [data-sc="edit-me"]');
      await page.waitForTimeout(300);
      const inEdit = await page.evaluate(() => [!!document.getElementById('sc-nick'), document.getElementById('sc-nick') && document.getElementById('sc-nick').value, !!document.querySelector('#detail-sheet [data-sc="back"]')]);
      await page.click('#detail-sheet [data-sc="back"]').catch(() => {});
      await page.waitForTimeout(400);
      eq([inEdit, await page.evaluate(() => !!document.querySelector('#detail-sheet.show [data-sc-wallet]'))], [[true, '가람', true], true],
        '… 「수정」은 지갑 시트를 닉네임 시트로 갈아 끼우고(시트 위 시트 없음) 「돌아가기」가 지갑 시트로');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    eq(await page.$$eval('.sc-tabs [role="tab"]', (t) => t.map((x) => x.textContent.trim() + (x.getAttribute('aria-selected') === 'true' ? '*' : ''))), ['게시판*', '팀 모집', '과팅'],
      '🔴 위 탭 — 글자 탭 셋(게시판 · 팀 모집 · 과팅 — 대화·지갑은 탭이 아니다 · D1·D4) · 고른 칸 하나에만 표시');
    ok(await page.evaluate(() => !document.querySelector('.sc-tabs .chip') && getComputedStyle(document.querySelector('.sc-tab.active')).borderBottomColor !== getComputedStyle(document.querySelector('.sc-tab:not(.active)')).borderBottomColor),
      '… 고른 탭에만 밑줄이 그어진다(아래 칩 줄과 모양이 다르다 — 두 줄의 위계)');
    eq(await page.evaluate(() => { const b = document.getElementById('sc-chat'), n = document.getElementById('sc-chat-n'), r = b.getBoundingClientRect(), p = document.getElementById('sc-purse').getBoundingClientRect();
      return [!b.hidden, b.getAttribute('aria-label'), !n.hidden && n.textContent, n.getAttribute('aria-hidden'), Math.round(r.width) >= 44 && Math.round(r.height) >= 44, r.right <= innerWidth && r.left > p.right - 1]; }),
      [true, '대화, 안 읽은 말 1', '1', 'true', true, true], '🔴 머리줄 대화 단추 — 학교 확인 뒤에 보이고 · 안 읽은 말 수가 숫자로(낭독기에는 단추 이름 「대화, 안 읽은 말 1」 · 숫자는 건너뛴다) · 누르는 자리 44px · 알약 오른쪽 · 화면 안');
    eq(await page.evaluate(() => ['1', '9', '120'].map((u) => { sc.rooms = [{ id: 1, unread: Number(u), closed_at: null }, { id: 2, unread: 5, closed_at: '2026-12-01' }]; scDrawChat(); return [document.getElementById('sc-chat-n').textContent, document.getElementById('sc-chat').getAttribute('aria-label')]; })),
      [['1', '대화, 안 읽은 말 1'], ['9', '대화, 안 읽은 말 9'], ['99+', '대화, 안 읽은 말 120']], '… 숫자는 99 까지 · 넘으면 99+(낭독기는 진짜 수) · 닫힌 방(지난 대화)은 세지 않는다');
    await page.evaluate(() => { sc.rooms = null; return scLoadRooms(); });
    {
      /* 탭은 키보드로 — 고른 탭만 Tab 차례(tabindex 0) · 화살표·Home·End 로 옮기면 바로 골라진다(WAI-ARIA 탭 · WIG A3 · R2) */
      await page.focus('.sc-tabs .sc-tab[aria-selected="true"]');
      const at = () => page.evaluate(() => [sc.tab, document.activeElement && document.activeElement.dataset.v, [...document.querySelectorAll('.sc-tabs .sc-tab')].map((t) => t.tabIndex)]);
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); const a = await at();
      await page.keyboard.press('End'); await page.waitForTimeout(300); const b = await at();
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); const c = await at();
      await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); const d = await at();
      await page.keyboard.press('Home'); await page.waitForTimeout(300); const e = await at();
      eq([a, b, c, d, e], [['team', 'team', [-1, 0, -1]], ['gating', 'gating', [-1, -1, 0]], ['board', 'board', [0, -1, -1]], ['gating', 'gating', [-1, -1, 0]], ['board', 'board', [0, -1, -1]]],
        '🔴 위 탭은 화살표·Home·End 로 옮기고 옮긴 탭이 바로 골라진다 · 고른 탭만 Tab 차례(나머지 tabindex -1)');
      await page.waitForTimeout(300);
    }

    /* ───────────── (나눈 판 · 2026-12-23) [4]~[8] 은 제 파일로 옮겼다(verify-social-board·team·gating·chat·wallet.js) ─────────────
       한 파일이던 때 [9] 는 그 절들 뒤에 같은 페이지·같은 서버에서 돌았다 — 그 절들이 서버에 남긴 것(추천 · 성인 확인 · 과팅 프로필 · 대화)을
       그대로 채우고(FILL · 앱이 보낸 요청으로 세지 않는다) 페이지가 아는 내 상태만 다시 받아 이어 간다(한 파일이던 때 [6] 이 scLoadMe 로 받았다) */
    FILL.board(); FILL.gating(); FILL.chat();
    await page.evaluate(() => scLoadMe());

    console.log('\n[9] 「신청 준비」 앞의 문');
    const prep = await page.evaluate(() => {
      const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:'));
      window.__prepId = s.id;
      applyTo(s);
      return s.id;
    });
    await page.waitForTimeout(900);
    ok(/신청 준비 시작/.test(await sheetText(page)) && /토큰 1개 · 같은 공고는 다시 쓰지 않아요/.test(await sheetText(page)), '🔴 토큰을 쓰게 켜 두면 신청 준비 앞에 값이 먼저 보인다(값 줄 — 토큰 1개 · 같은 공고는 다시 쓰지 않아요)', prep);
    eq(await page.evaluate(() => [((document.querySelector('#detail-sheet .sc-now') || {}).textContent || '').trim(), ((document.getElementById('sc-apply-go') || {}).textContent || '').trim(), (document.querySelector('#detail-sheet .sc-cost') || {}).nextElementSibling === document.getElementById('sc-apply-go')]),
      ['지금 30', '토큰 1개 쓰고 시작', true], '🔴 (R3 · W17 · S11) 머리 구석 「지금 30」 · 값 줄은 단추 바로 위 · 단추는 「토큰 1개 쓰고 시작」(사라지는 값은 「쓰고」)');
    eq(rpcs('token_unlock').length, 0, '… 누르기 전에는 나가지 않는다');
    await shot(page, 'apply-gate');
    await page.click('#sc-apply-go');
    await page.waitForTimeout(900);
    eq(lastRpc('token_unlock') && lastRpc('token_unlock').body, { p_key: 'apply.prep', p_ref: String(prep).slice(0, 120) }, '값 내기 — 값 이름과 공고 번호만 보낸다');
    ok(!/같은 공고는 다시 쓰지 않아요/.test(await sheetText(page)), '값을 낸 뒤에는 신청 준비가 이어진다(토큰 안내가 사라진다)');
    await page.evaluate(() => { closeSheet(); });
    await page.waitForTimeout(400);
    const before = rpcs('token_unlock').length;
    await page.evaluate(() => applyTo(allScholarships().find((x) => x.id === window.__prepId)));
    await page.waitForTimeout(900);
    eq(rpcs('token_unlock').length, before, '🔴 같은 공고는 두 번 내지 않는다(이미 낸 것을 서버에서 읽는다)');
    {
      /* 모자라면 — 시트를 닫지 않고 그 자리(W07 · R3): 단추는 값 글자 그대로 꺼진 꼴(눌러도 요청 없이 「토큰 받는 법」으로) · 그 밑 「1개 모자라요 · 토큰 받는 법 ›」.
         「토큰 받는 법」은 공고 화면을 떠나지 않고 이 시트를 지갑 시트로 갈아 끼운다 · 「돌아가기」가 이 시트로(W11 · S11 W07 (b)) */
      await page.evaluate(() => closeSheet());
      await page.click('.nav-item[data-nav="explore"]');
      await page.waitForTimeout(600);
      st.free = 0; st.unlocked = false;
      await page.evaluate(() => scLoadWallet());
      await page.evaluate(() => applyTo(allScholarships().find((x) => x.id === window.__prepId)));
      await page.waitForTimeout(900);
      const gate = await sheetText(page);
      const t0 = rpcs('token_unlock').length;
      await page.click('#sc-apply-go', { force: true });   // 꺼진 단추 — 눌러 본다
      await page.waitForTimeout(300);
      const off = await page.evaluate(() => [document.getElementById('sc-apply-go').getAttribute('aria-disabled'), document.getElementById('sc-apply-go').textContent.trim(), !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-short [data-sc="short-earn"]')]);
      eq([/토큰 1개 필요 · 지금 0개/.test(gate) && /1개 모자라요/.test(gate), off, rpcs('token_unlock').length - t0], [true, ['true', '토큰 1개 쓰고 시작', true], 0],
        '🔴 (R3 · W07) 모자라면 값 줄 「토큰 1개 필요 · 지금 0개」 · 단추는 값 글자 그대로 꺼진 꼴 · 눌러도 요청 0 · 초점은 「토큰 받는 법」 · 그 밑 「1개 모자라요」');
      if (await page.$('#detail-sheet [data-sc="short-earn"]')) await page.click('#detail-sheet [data-sc="short-earn"]');
      await page.waitForTimeout(700);
      const inWallet = [await page.evaluate(() => [currentScreen, !!document.querySelector('#detail-sheet.show [data-sc-wallet]')]), (await sheetText(page)).replace(/\n+/g, ' ')];
      if (await page.$('#detail-sheet [data-sc="back"]')) await page.click('#detail-sheet [data-sc="back"]');
      await page.waitForTimeout(900);
      const back = await sheetText(page);
      st.free = 30; st.unlocked = true;
      await page.evaluate(async () => { closeSheet(); await scLoadWallet(); });
      await page.waitForTimeout(400);
      eq([/토큰 받는 법/.test(gate), inWallet[0], /0\s*토큰/.test(inWallet[1]) && /돌아가기/.test(inWallet[1]), /신청 준비 시작/.test(back)], [true, ['explore', true], true, true],
        '🔴 토큰이 모자라면 「토큰 받는 법 ›」이 그 자리에 지갑 시트를 띄운다(공고 화면을 떠나지 않는다) · 「돌아가기」가 신청 준비 시트로');
    }

    /* 결제·본인확인 창에서 돌아오면 하던 탭으로(재설계 R0 · synthesis 9절 12 · GT-06) — 전에는 늘 지갑이라 과팅 문턱에서 성인 확인을 하고 와도 지갑이 열렸다 */
    console.log('\n[9-1] 결제·본인확인 창에서 돌아오면 하던 탭으로');
    {
      /* 창 — 「앱으로 돌아가기」가 그 탭을 가리킨다. 밖으로 가는 요청(글꼴·결제사 스크립트)은 끊는다 · 포트원 값이 비어 「준비 중이에요」에서 멈추지만 돌아갈 곳은 그 전에 정한다 */
      const pp = await ctx.newPage();
      pp.on('pageerror', (e) => errors.push('PAGEERROR(결제 창): ' + e.message));
      await pp.route(/^https:\/\//, (r) => r.abort());
      const backOf = async (q) => { await pp.goto(`http://localhost:${onPort}/social-pay.html?${q}`, { waitUntil: 'load' }); return pp.$eval('#sp-back', (a) => a.getAttribute('href')); };
      eq([await backOf('mode=idv'), await backOf('mode=idv&back=wallet'), await backOf('mode=idv&back=%3Cb%3Eboard'), await backOf('mode=pay&order=o-1')],
        ['index.html#community/gating', 'index.html#community/wallet', 'index.html#community/gating', 'index.html#community/wallet'],
        '🔴 결제·본인확인 창의 「앱으로 돌아가기」 — 본인확인은 시작한 탭(과팅 · 지갑에서 왔으면 지갑) · 결제는 지갑 · 모르는 이름은 받지 않는다');
      await pp.close();
      /* 휴대폰 — 본인확인 창은 화면을 통째로 넘겼다가 넘긴 주소(redirectUrl)로 되돌아온다(social-pay.js idvHere · R0 검토). 위처럼 처음 연 창만 보면
         그 주소가 back 을 잃어도(예전 `?mode=idv`) 초록이라, 지갑에서 토큰을 사려다 본인확인을 한 학생이 휴대폰에서 과팅으로 돌아가도 못 잡았다.
         🔴 포트원 값·스크립트는 가짜다(이름에 fake — 진짜 열쇠·주소 없음). 이 창에만 넣어 앱 쪽은 그대로 · 서비스워커는 막는다(가로채면 route 가 못 본다) */
      const payPage = `http://localhost:${onPort}/social-pay.html`;
      const FAKE_PORTONE = { storeId: 'store-fake-for-verify', idvChannelKey: 'channel-key-fake-for-verify' };
      const payCfg = setStr(setStr(fs.readFileSync(path.join(onDir, 'social-config.js'), 'utf8'), 'storeId', FAKE_PORTONE.storeId), 'idvChannelKey', FAKE_PORTONE.idvChannelKey);
      if (!payCfg.includes(`storeId: '${FAKE_PORTONE.storeId}'`) || !payCfg.includes(`idvChannelKey: '${FAKE_PORTONE.idvChannelKey}'`)) throw new Error('social-config.js 의 portone 값을 바꾸지 못했습니다 — 파일 모양이 바뀐 것 같습니다');
      const FAKE_PORTONE_SDK = 'window.PortOne = { requestIdentityVerification: async (a) => { (window.__fakePortoneCalls = window.__fakePortoneCalls || []).push(a); return { code: "FAKE_CLOSED", message: "" }; } };';
      const { ctx: ictx, page: ip } = await newPage(true, { serviceWorkers: 'block' });
      await ip.route(/^https:\/\//, (r) => (new URL(r.request().url()).hostname === 'cdn.portone.io' ? r.fulfill({ contentType: 'text/javascript', body: FAKE_PORTONE_SDK }) : r.abort()));
      await ip.route(/\/social-config\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: payCfg }));
      await ip.goto(`${payPage}?mode=idv&back=wallet`, { waitUntil: 'load' });
      await ip.click('#sp-go', { timeout: 5000 }).catch(() => {});   // 「본인확인 시작」 — 값이 안 들어가 「준비 중이에요」에서 멈추면 단추가 없다 → 아래가 빨개진다
      await ip.waitForFunction(() => (window.__fakePortoneCalls || []).length > 0, null, { timeout: 5000 }).catch(() => {});
      eq(((await ip.evaluate(() => window.__fakePortoneCalls || []))[0] || {}).redirectUrl, `${payPage}?mode=idv&back=wallet`,
        '🔴 휴대폰 본인확인 — 지갑에서 연 창이 결제사에 넘기는 「되돌아올 주소」(redirectUrl)에 back=wallet 이 실린다(빠지면 휴대폰에서 과팅으로 돌아간다)');
      /* 결제사는 그 주소에 번호를 붙여 되돌려 보낸다 — 창은 그 번호로 서버에 묻고, 주소창에서 번호만 지운다(back 은 남아 새로고침해도 지갑) */
      const sentBefore = received.length;
      await ip.goto(`${payPage}?mode=idv&back=wallet&identityVerificationId=fake-idv-return-1`, { waitUntil: 'load' });
      for (let i = 0; i < 25 && !received.slice(sentBefore).some((r) => r.path === '/worker/idv/confirm'); i++) await ip.waitForTimeout(200);
      eq(await ip.evaluate(() => [document.getElementById('sp-back').getAttribute('href'), location.search]), ['index.html#community/wallet', '?mode=idv&back=wallet'],
        '🔴 … 번호를 달고 되돌아오면 「앱으로 돌아가기」는 지갑 · 주소창에서는 번호만 지우고 back=wallet 은 남긴다');
      eq(received.slice(sentBefore).filter((r) => r.path === '/worker/idv/confirm').map((r) => r.body), [{ identityVerificationId: 'fake-idv-return-1' }],
        '… 되돌아온 번호로 서버에 한 번 묻는다(성인인지는 서버가 결제사에 직접 묻는다)');
      /* (2026-12-27 · 웹 규칙 Co5·A7) 실패로 되돌아와도 다시 시작할 단추가 있다 · 제목과 글이 한 알림 칸에 */
      await ip.goto(`${payPage}?mode=idv&back=wallet&code=FAKE_FAIL`, { waitUntil: 'load' });
      await ip.waitForTimeout(400);
      eq(await ip.evaluate(() => [document.getElementById('sp-title').textContent, document.getElementById('sp-go').hidden, document.getElementById('sp-go').textContent,
        !!document.querySelector('[role="status"] #sp-title') && !!document.querySelector('[role="status"] #sp-text')]), ['본인확인을 마치지 못했어요', false, '본인확인 시작', true],
        '🔴 본인확인 창을 거쳐 실패로 되돌아오면 까닭과 함께 「본인확인 시작」이 다시 선다(전에는 앱으로 돌아가는 길뿐) · 제목까지 한 알림 칸');
      /* 결제 창 — 실패로 되돌아옴 · 주문을 못 받음 · 확인이 끊김(🔴 끊긴 뒤 새로고침해도 「결제하기」가 아니라 그 결제를 다시 확인한다 — 두 번 결제 막기) */
      const payCfg2 = setStr(payCfg, 'payChannelKey', 'pay-key-fake-for-verify');
      let orderDown = false, confirmDown = false;
      await ip.route(/\/social-config\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: payCfg2 }));
      await ip.route(/\/rest\/v1\/token_orders/, (r) => (orderDown ? r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'ord_f', tokens: 30, amount_krw: 3000, status: 'ready' }]) })));
      const asked = [];
      await ip.route(/\/worker\/pay\/confirm$/, (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
        asked.push(r.request().postDataJSON()); return confirmDown ? r.abort() : r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, status: 'paid' }) }); });
      const seen = () => ip.evaluate(() => [document.getElementById('sp-title').textContent, document.getElementById('sp-go').hidden ? '' : document.getElementById('sp-go').textContent, new URLSearchParams(location.search).get('paymentId')]);
      const at = async (q) => { await ip.goto(`${payPage}?mode=pay&order=ord_f${q}`, { waitUntil: 'load' }); await ip.waitForTimeout(500); return seen(); };
      const failBack = await at('&code=FAKE_FAIL');
      orderDown = true;
      const noOrder = await at('&code=FAKE_FAIL');
      orderDown = false;
      await ip.click('#sp-go'); await ip.waitForTimeout(500);
      const again = await seen();
      confirmDown = true;
      const cut = await at('&paymentId=pay_fake1');
      await ip.reload({ waitUntil: 'load' }); await ip.waitForTimeout(500);
      const cutReload = await seen();
      confirmDown = false;
      await ip.click('#sp-go'); await ip.waitForTimeout(500);
      const finished = await seen();
      eq([failBack, noOrder, again], [['결제를 마치지 못했어요', '결제하기', null], ['결제를 마치지 못했어요', '다시 불러오기', null], ['결제를 마치지 못했어요', '결제하기', null]],
        '🔴 결제 창에서 실패로 되돌아오면 「결제하기」가 다시 선다 · 주문을 못 받았으면(끊김) 「주문을 찾지 못했어요」가 아니라 「다시 불러오기」');
      eq([cut, cutReload, finished, [...new Set(asked.map((a) => `${a.paymentId}/${a.orderId}`))]], [['결제를 확인하지 못했어요', '다시 확인', 'pay_fake1'], ['결제를 확인하지 못했어요', '다시 확인', 'pay_fake1'], ['토큰이 들어왔어요', '', null], ['pay_fake1/ord_f']],
        '🔴 결제 확인이 끊기면 「다시 확인」 · 새로고침해도 결제하기로 돌아가지 않는다(결제 번호를 주소에 남긴다) · 확인되면 번호를 지운다');
      await ictx.close();
      /* 앱 — 돌아온 주소(#community/<탭>)로 그 탭을 열고 주소창에서 지운다. 같은 주소의 # 만 바꾸면 새로 안 읽히므로 ?b= 로 판을 가른다 */
      const ap = await ctx.newPage();
      ap.on('pageerror', (e) => errors.push('PAGEERROR(돌아옴): ' + e.message));
      let nth = 0;
      const openBack = async (hash) => {
        await ap.goto(`http://localhost:${onPort}/?b=${++nth}${hash}`, { waitUntil: 'domcontentloaded' });
        await settle(ap);
        return ap.evaluate(() => [currentScreen, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim(), location.hash,
          !!document.querySelector('#detail-sheet.show [data-sc-wallet]')]);
      };
      eq(await openBack('#community/gating'), ['community', '과팅', '', false], '🔴 본인확인에서 돌아오면(#community/gating) 과팅 탭이 열리고 주소창에서 지워진다(전에는 늘 지갑)');
      /* 지갑은 이제 탭이 아니다(D4) — 결제(#community/wallet)·옛 주소(맨 #community)·모르는 이름은 커뮤니티(기억한 탭)를 열고 지갑 시트를 띄운다(W11 · W14 「결제 뒤 지갑으로」).
         🔴 탭은 '셋 중 아무거나'가 아니라 **기억한 탭** — 바로 앞 #community/gating 복귀가 이 기기에 과팅을 기억시켰다(R2 검토: 느슨하면 되살리기가 깨져도 초록) */
      for (const [h, label] of [['#community/wallet', '결제·지갑에서 연 본인확인에서(#community/wallet)'], ['#community', '옛 주소로(맨 #community)'], ['#community/zzz', '모르는 이름으로(#community/zzz)']]) {
        eq(await openBack(h), ['community', '과팅', '', true], `🔴 … ${label} 돌아오면 커뮤니티(기억한 탭 — 과팅)를 열고 지갑 시트를 띄운다 · 주소창에서 지운다`);
      }
      eq(await ap.evaluate(() => [scIdvUrl('gating'), scIdvUrl('wallet'), scIdvUrl(), scIdvUrl('<b>board')]),
        ['social-pay.html?mode=idv&back=gating', 'social-pay.html?mode=idv&back=wallet', 'social-pay.html?mode=idv&back=gating', 'social-pay.html?mode=idv&back=gating'],
        '… 본인확인 창 주소는 연 쪽이 말한 곳을 싣는다(지갑에서 토큰을 사려다 왔으면 지갑 · 그 밖은 과팅 · 모르는 글자는 과팅)');
      /* 지갑에서 토큰을 사려다(충전 시트의 「결제」 pack-buy · 재설계 R9b W14 — 옛 지갑 전체 묶음 buy-pack 은 없앴다) 성인 확인으로 간 학생 — 「본인확인 하러 가기」가 지갑으로 돌아오는 주소를 싣는다(GT-06 · W14 · 지갑이 탭이 아니라 '지금 탭'으로는 모른다) */
      eq(await ap.evaluate(() => {
        const wasIdv = window.socialIdvConfigured, wasMe = sc.me;
        window.socialIdvConfigured = () => true;
        sc.me = Object.assign({}, sc.me || { nickname: '가람' }, { adult: false });
        const b = document.createElement('button'); b.dataset.sc = 'pack-buy'; b.dataset.key = 'pack-x';
        scClick(b);
        const fromWallet = (document.querySelector('#detail-sheet [data-sc="idv-go"]') || {}).dataset || {};
        scAdultOpen();
        const fromGating = (document.querySelector('#detail-sheet [data-sc="idv-go"]') || {}).dataset || {};
        window.socialIdvConfigured = wasIdv; sc.me = wasMe; closeSheet();
        return [fromWallet.back || null, fromGating.back || null, scIdvUrl(fromWallet.back)];
      }), ['wallet', 'gating', 'social-pay.html?mode=idv&back=wallet'], '🔴 지갑에서 토큰을 사려다 성인 확인으로 가면 본인확인 뒤 지갑으로 돌아온다(back=wallet) · 과팅 문턱에서 가면 과팅으로');
      await ap.close();
    }

    await ctx.close();

    /* ───────────── [11] 키보드 (재설계 R1 · synthesis S5-6) ───────────── */
    console.log('\n[11] 키보드가 오르면 글 화면의 댓글 줄이 키보드 바로 위에 — 보이는 칸(visualViewport)에 #app 을 맞춘다(keyboard-fit.js)');
    {
      /* 🔴 브라우저에는 화면 키보드가 없다 — visualViewport 를 가짜로 바꿔 '보이는 칸이 줄었다'를 흉내 낸다(셈만 본다 · 실기기 손맛은 못 잰다).
         앱 파일이 실리기 전에 바꿔야 그 파일들이 이 가짜에 귀를 기울인다(addInitScript) */
      const { ctx: kctx, page: kp } = await newPage(true);
      await kp.addInitScript(() => {
        const vv = new EventTarget();
        Object.assign(vv, { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
        Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
        window.__vv = vv;
      });
      await kp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(kp);
      /* 커뮤니티를 한 번도 안 연 채 공고 시트의 「이야기」에서 글을 연다 — 🔴 게시판 표를 안 받은 채 그리면 「익명으로」 칸이 안 생겨
         댓글이 닉네임으로 나갔다(R1 에서 찾음 · cmShowPost 가 게시판 표를 같이 받는다) */
      await kp.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); });
      await kp.waitForTimeout(900);
      await kp.click('#detail-sheet .sc-attach-row[data-cm="open"]');
      await kp.waitForTimeout(900);
      eq(await kp.evaluate(() => [currentScreen, !!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked]), ['cpost', true],
        '🔴 커뮤니티를 열기 전 공고 시트에서 처음 연 글에도 「익명으로」가 켜진 채 있다(게시판 표를 같이 받는다 — 없으면 댓글이 닉네임으로 나갔다)');
      {
        /* 🔴 게시판 표를 한 번 못 받으면(R1 검토 — 실패 응답에서는 그 길이 그대로 열려 있었다: [] 로 굳어 「익명으로」 칸 없이 댓글 줄이 그려지고
           댓글이 p_anon:false(닉네임)로 나갔다 · [] 는 참이라 다시 받지도 않았다) — 댓글 줄 대신 까닭 + 다시 불러오기 · 다음에 열면 다시 받는다 */
        const back = async () => { await kp.click('#screen-cpost .sub-back'); await kp.waitForTimeout(1000); };
        const row = async () => { await kp.click('#detail-sheet .sc-attach-row[data-cm="open"]'); await kp.waitForTimeout(900); };
        await back();
        await kp.evaluate(() => cmReset());   // 게시판 표를 아직 모르는 때로 — 커뮤니티를 열기 전 공고 시트에서 처음 여는 것과 같다
        const cc0 = rpcs('comment_create').length, br0 = boardsReq();
        st.failView = 'cm_boards_v';
        await row();
        const typed = !!(await kp.$('#cm-cmt-in'));
        if (typed) { await kp.fill('#cm-cmt-in', '닉네임으로 나가면 안 돼요'); await kp.click('#cm-cmt-form button[type="submit"]'); await kp.waitForTimeout(500); }
        eq([await kp.evaluate(() => [currentScreen, document.getElementById('cpost-body').innerText.includes('본문'), /다시 불러오기/.test(document.getElementById('cpost-foot').innerText)]),
          typed, rpcs('comment_create').slice(cc0).map((r) => r.body && r.body.p_anon), boardsReq() - br0],
        [['cpost', true, true], false, [], 1],
        '🔴 공고 시트에서 연 글 — 게시판 표를 못 받으면 댓글 줄 대신 까닭과 「다시 불러오기」(익명 칸 없는 줄로 닉네임 댓글이 나가지 않는다 · 글은 그대로 보인다)');
        await back();
        await row();
        eq([await kp.evaluate(() => [!!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked, document.getElementById('cpost-sub').textContent]), boardsReq() - br0],
          [[true, '한국외국어대학교'], 2], '🔴 … 못 받음을 굳히지 않는다 — 다음에 글을 열면 게시판 표를 다시 받아 「익명으로」가 켜진 채 보인다(머리 둘째 줄도 그 게시판의 범위)');
        /* 댓글 줄 자리의 「다시 불러오기」 — 게시판 표만 다시 받아 그 자리에서 쓸 수 있는 줄로 · 보내면 익명 */
        await kp.evaluate(() => cmReset());
        st.failView = 'cm_boards_v';
        await kp.evaluate(() => sc.page.cpost.draw({}));
        await kp.waitForTimeout(800);
        const failed = await kp.evaluate(() => [!document.getElementById('cm-cmt-in'), !!document.querySelector('#cpost-foot [data-cm="boards-retry"]')]);
        if (failed[1]) { await kp.click('#cpost-foot [data-cm="boards-retry"]'); await kp.waitForTimeout(600); }   // 단추가 없으면(되돌아간 판) 넘어지지 않고 아래 줄이 빨개진다
        const anonOn = await kp.evaluate(() => !!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked);
        if (await kp.$('#cm-cmt-in')) { await kp.fill('#cm-cmt-in', '익명으로 달아요'); await kp.click('#cm-cmt-form button[type="submit"]'); await kp.waitForTimeout(600); }
        eq([failed, anonOn, boardsReq() - br0, lastRpc('comment_create') && lastRpc('comment_create').body], [[true, true], true, 4, { p_post: 11, p_body: '익명으로 달아요', p_anon: true, p_parent: null }],
          '… 댓글 줄 자리의 「다시 불러오기」를 누르면 게시판 표만 다시 받아 그 자리에서 쓸 수 있는 줄로 바뀌고 · 보낸 댓글은 익명이다');
        /* 🔴 칸이 없을 때 — '익명이 안 되는 게시판'이라고 아는 때만 닉네임(그 밖에는 익명으로 보내 서버가 가린다 · 댓글·글쓰기 공용 cmAnonPicked) */
        eq(await kp.evaluate(() => [cmAnonPicked(null, null), cmAnonPicked(null, { anon_ok: true }), cmAnonPicked(null, { anon_ok: false }), cmAnonPicked({ checked: false }, { anon_ok: true }), cmAnonPicked({ checked: true }, null)]),
          [true, true, false, false, true], '🔴 … 「익명으로」 칸이 없으면 익명이 안 되는 게시판일 때만 닉네임으로 보낸다(게시판을 모르면 익명 — 익명이 기본)');
      }
      const kb = (h, top) => kp.evaluate(([h, top]) => { __vv.height = h; __vv.offsetTop = top; __vv.dispatchEvent(new Event('resize')); }, [h, top]);
      const fit = () => kp.evaluate(() => { const app = document.getElementById('app'), f = document.getElementById('cpost-foot'); return [app.classList.contains('kbd-open'), app.style.height, app.style.top, Math.round(f.getBoundingClientRect().bottom)]; });
      const full = await kp.evaluate(() => innerHeight);
      await kp.focus('#cm-cmt-in');
      await kp.waitForTimeout(60);
      await kb(full - 380, 0);
      eq(await fit(), [true, `${full - 380}px`, '0px', full - 380], '🔴 댓글 칸에 쓰는 중 보이는 칸이 줄면(키보드) #app 이 그 높이가 되고 댓글 줄 바닥이 키보드 위 끝에 선다');
      {
        /* 홈 막대(아래 안전 영역 34px)를 CDP 로 흉내 낸다 — 키보드가 없으면 아래 줄이 그만큼 띄우고, 키보드가 오르면 그 여백을 뺀다
           (R1 검토 — 남기면 댓글 칸과 키보드 사이에 빈 띠 · 대장님 .chat-sheet.kbd-open .chat-form 과 같은 짝 · 보통 검사 화면은 안전 영역이 0 이라 못 잡았다) */
        const cdp = await kctx.newCDPSession(kp);
        const inset = (bottom) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom } });
        const footPad = () => kp.evaluate(() => getComputedStyle(document.getElementById('cpost-foot')).paddingBottom);
        await inset(34);
        const padKbd = await footPad();     // 키보드가 오른 채(kbd-open)
        await kb(full - 40, 0);             // 키보드가 아니다(주소창이 접힌 정도) — kbd-open 이 풀린다
        const padRest = await footPad();
        await inset(0);
        await kb(full - 380, 0);            // 다시 키보드 — 아래 줄들이 이어서 쓴다
        eq([padKbd, padRest], ['8px', '42px'], '🔴 아래 고정 줄은 키보드가 없으면 홈 막대만큼 띄우고(8 + 34px) · 키보드가 오르면 그 여백을 뺀다(8px — 키보드 위에 빈 띠가 없다)');
      }
      await kb(full - 380, 120);
      eq((await fit()).slice(0, 3), [true, `${full - 380}px`, '120px'], '… 브라우저가 화면을 밀었으면(offsetTop) 그만큼 따라 내린다(머리줄이 위로 잘리지 않게)');
      await kb(full - 40, 0);
      eq((await fit())[0], false, '… 주소창이 접힌 정도(80px 이하)는 키보드로 보지 않는다');
      await kb(full - 380, 0);
      await kp.evaluate(() => document.activeElement.blur());
      await kb(full, 0);
      await kp.waitForTimeout(250);
      eq((await fit()).slice(0, 3), [false, '', ''], '… 키보드가 내려가면 되돌린다(남기면 다음 화면이 짧게 잘린다)');
      /* 다른 화면에서는 건드리지 않는다 — 목록 위 쓰기 시트에서 키보드가 올라도 #app 은 그대로 */
      await kp.focus('#cm-cmt-in');
      await kb(full - 380, 0);
      await kp.click('#screen-cpost .sub-back');
      await kp.waitForTimeout(400);
      eq((await kp.evaluate(() => [document.getElementById('app').classList.contains('kbd-open'), document.getElementById('app').style.height])), [false, ''], '… 키보드가 오른 채 글 화면을 떠나도 바로 되돌린다');
      await kb(full, 0);
      await kp.evaluate(() => closeSheet());   // 돌아오면서 다시 뜬 공고 시트
      await kp.waitForTimeout(400);
      await kp.click('.nav-item[data-nav="community"]');
      await kp.waitForTimeout(900);
      /* 목록 위에 뜬 시트의 입력칸(「게시판 ›」 → 「게시판 만들기」의 이름 칸) — 시트는 제 자리에서 키보드를 받는다 · #app 은 그대로.
         (R3 — 쓰기는 이제 시트가 아니라 쓰기 화면이라 키보드 맞춤을 받는다: 아래 줄) */
      await kp.click('[data-cm="board-sheet"]');
      await kp.waitForTimeout(400);
      await kp.click('#detail-sheet [data-cm="board-new"]');
      await kp.waitForTimeout(400);
      await kp.focus('#cm-bname');
      await kb(full - 380, 0);
      eq((await kp.evaluate(() => [document.getElementById('app').classList.contains('kbd-open'), document.getElementById('app').style.height])), [false, ''], '… 글·방·쓰기 화면이 아니면(목록 위 시트) #app 을 건드리지 않는다');
      await kb(full, 0);
      await kp.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); closeSheet(); });
      await kp.waitForTimeout(400);
      /* (R3 · S7) 쓰기 화면은 전체 화면이라 키보드 맞춤을 받는다 — 칸에 쓰는 중 키보드가 오르면 #app 이 보이는 칸이 되고 머리줄(X · 올리기)은 위에 붙은 채 */
      await kp.click('#sc-fab');
      await kp.waitForTimeout(500);
      await kp.focus('#cm-title');
      await kp.waitForTimeout(60);
      await kb(full - 380, 0);
      const wk = await kp.evaluate(() => { const app = document.getElementById('app'), h = document.querySelector('#screen-cwrite .sc-page-head').getBoundingClientRect(); return [currentScreen, app.classList.contains('kbd-open'), app.style.height, Math.round(h.top) >= 0 && Math.round(h.bottom) <= innerHeight]; });
      eq(wk, ['cwrite', true, `${full - 380}px`, true], '🔴 (R3) 쓰기 화면에서 키보드가 오르면 #app 이 보이는 칸에 맞춰지고 머리줄(X · 올리기)은 화면 위에 그대로 보인다');
      await kb(full, 0);
      await kctx.close();
    }

    /* ───────────── [12] 커뮤니티를 처음 열 때 — 부른 쪽이 정한 탭·칩을 기억한 것으로 덮지 않는다 (R2 검토) ───────────── */
    console.log('\n[12] 커뮤니티를 열기 전 공고 시트 「전체 보기」·탭 바꾸기 — 부른 쪽이 정한 탭·칩 그대로');
    {
      /* 🔴 그 세션에서 커뮤니티를 처음 그릴 때는 이 기기에 기억한 탭·칩을 되살린다(S2 · BD-14). 그런데 공고 시트 「이야기」의 「전체 보기」가 정한
         '공고 이야기' 보기(cm.pick 'ref')까지 덮어 **인기 목록**에 떨어졌다 · 저장이 막힌 기기에서는 scGoTab 이 고른 탭도 게시판으로 덮였다(R2 검토).
         돌아온 주소(sc.backTo)를 되살린 뒤에 쓰는 것과 같은 약속 — 부른 쪽이 정한 것이 이긴다 */
      const { ctx: rctx, page: rp } = await newPage(true);
      await rp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp);
      const from = await rp.evaluate(() => currentScreen);
      const sid = await rp.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); return s ? String(s.id) : null; });
      await rp.waitForTimeout(900);
      const r0 = received.length;
      const hasAll = !!(await rp.$('#detail-sheet .sc-attach [data-cm="ref-all"]'));
      if (hasAll) await rp.click('#detail-sheet .sc-attach [data-cm="ref-all"]');
      await rp.waitForTimeout(1200);
      const refAsked = received.slice(r0).some((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)ref_kind=eq\.scholarship(?:&|$)/.test(r.query) && r.query.includes('ref_id=eq.' + sid));
      /* (재설계 R4 · BD-05) 「전체 보기」는 이제 커뮤니티 탭이 아니라 공고 모아 보기 화면이다 — 커뮤니티를 처음 그리는 길을 지나지 않으므로 기억한 탭·칩을 덮지도 덮이지도 않는다 ·
         공고 시트는 내려가고 초점은 그 화면 제목 · ‹ 면 그 공고 시트가 원래 화면 위에 다시 뜬다 */
      const inRef = await rp.evaluate((id) => [currentScreen, document.getElementById('cref-h').textContent === String((allScholarships().find((x) => String(x.id) === id) || {}).name), sc.tab, cm.pick,
        document.getElementById('detail-sheet').classList.contains('show'), !!document.activeElement && document.activeElement.id === 'cref-h'], sid);
      if (await rp.$('#screen-cref:not([hidden]) .sub-back')) await rp.click('#screen-cref .sub-back');
      await rp.waitForTimeout(1100);
      eq([hasAll, inRef, refAsked, await rp.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sc-attach') || { dataset: {} }).dataset.refKind || null])],
        [true, ['cref', true, 'board', 'hot', false, true], true, [from, true, 'scholarship']],
        '🔴 커뮤니티를 열기 전 공고 시트 「이야기」의 「전체 보기」 — 공고 모아 보기 화면(그 공고로 묻는다 · 머리 = 그 공고 이름 · 기억한 탭·칩은 그대로) · 공고 시트는 내려가고 초점은 화면 제목 · ‹ 면 그 공고 시트가 원래 화면 위에 다시');
      /* 같은 기기의 새 창 — 저장이 막힌 기기에서 밖에서 탭을 바꿔 커뮤니티를 처음 연다(활동 시트 「팀원 모집 전체 보기」 같은 길) */
      const rp2 = await rctx.newPage();
      rp2.on('pageerror', (e) => errors.push('PAGEERROR(밖에서 탭): ' + e.message));
      await rp2.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp2);
      await rp2.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
        try { scGoTab('team'); } finally { Storage.prototype.setItem = set; }
      });
      await rp2.waitForTimeout(1200);
      eq(await rp2.evaluate(() => [currentScreen, sc.tab, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim()]), ['community', 'team', '팀 모집'],
        '🔴 … 저장이 막힌 기기에서도 밖에서 고른 탭(팀 모집)으로 열린다(기억한 탭 「게시판」으로 덮지 않는다)');
      await rctx.close();
    }
});

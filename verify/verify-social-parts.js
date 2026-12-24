/* 커뮤니티 화면 검사 — [13] 공용 부품  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [13] 공용 부품(재설계 R3 · synthesis S7~S14) — 쓰기 알약 · 메뉴·신고 · 값 표시·모자람 · 두 번 누르기·확인 · 당겨서 새로고침 · 대화 상자 · 빈 꼴 ·
          (R3 검토) 찾은 결함의 잠금 — 쓰기 화면이 지갑 전체에 다녀와도 산다 · 올리는 중 X · 알약 두 번 · 칩을 따르는 알약 글자 · 로그아웃 뒤 알약 없음
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[12] 를 마친 학생(FILL.verified·board·gating·chat·prep) — 절이 스스로 새 컨텍스트를 연다(한 파일이던 때와 같다).
   🔴 여러 분야가 같이 쓰는 부품의 새 검사는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-parts.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, received, st, now, rpcs, lastRpc, swipeDown, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 공용 부품', fill: ['verified', 'board', 'gating', 'chat', 'prep'], minSent: 40 }, async ({ onPort, errors, newPage, settle }) => {
    /* ───────────── [13] 공용 부품 (재설계 R3 · synthesis S7~S14) ───────────── */
    console.log('\n[13] 공용 부품 — 쓰기 알약 · 메뉴·신고 · 값 표시·모자람 · 두 번 누르기·확인 · 당겨서 새로고침 · 대화 상자 · 빈 꼴');
    {
      const { ctx: cctx, page: cp } = await newPage(true);
      cp.on('pageerror', (e) => errors.push('PAGEERROR([13]): ' + e.message));
      const dataAsked = [];
      cp.on('request', (r) => { if (/\/data\//.test(r.url())) dataAsked.push(r.url()); });
      await cp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(cp);
      await cp.click('.nav-item[data-nav="community"]');
      await cp.waitForTimeout(1200);
      if (await cp.evaluate(() => sc.tab !== 'board')) { await cp.click('.sc-tabs .sc-tab[data-v="board"]'); await cp.waitForTimeout(700); }
      if (await cp.evaluate(() => cm.pick !== 'hot')) { await cp.click('#cm-boards .chip[data-v="hot"]'); await cp.waitForTimeout(700); }
      {
        /* (S3) 목록 한 줄 — 목록 항목으로 감싼다(낭독기 「목록, n개 항목」) · 섞인 목록(인기)에서만 맨 위에 게시판 이름 · 메타는 0 아닌 숫자만 · 읽는 글자(--text-sub) */
        const hot = await cp.evaluate(() => { const rows = [...document.querySelectorAll('#cm-list .sc-post')];
          return [rows.length > 0 && rows.every((b) => b.parentElement.getAttribute('role') === 'listitem' && b.parentElement.parentElement.getAttribute('role') === 'list'),
            (rows[0].querySelector('.sc-row-ctx') || {}).textContent, getComputedStyle(rows[0].querySelector('.sc-post-meta')).color === getComputedStyle(document.documentElement).getPropertyValue('--text-sub').trim().replace(/^#(..)(..)(..)$/, (m, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`)]; });
        st.manyPosts = 3;
        await cp.click('#cm-boards .chip:has-text("자유게시판")');
        await cp.waitForTimeout(700);
        const board = await cp.evaluate(() => { const f = document.querySelector('#cm-list .sc-post[data-id="101"]'); return [!!document.querySelector('#cm-list .sc-row-ctx'), f && f.querySelector('.sc-post-meta').textContent.replace(/\s+/g, ' ').trim()]; });
        eq([hot, board[0], /댓글 0|추천 0/.test(board[1] || ''), /추천 2/.test(board[1] || '')], [[true, '자유게시판', true], false, false, true],
          '🔴 (S3) 목록 줄은 목록 항목 · 인기(섞인 목록)에서만 맨 위 게시판 이름 · 메타 글자는 --text-sub · 0 인 숫자는 안 보인다(「댓글 0」 없음 · 「추천 2」는 보임)');
      }
      {
        /* (S7 · D3) 가운데 쓰기 알약 — 가운데 · 마스코트·토스트와 같은 높이(아래 탭 위) · 마스코트와 겹치지 않는다(390 · 320) · 목록을 굴려도 화면 안 · 알림이 떠 있는 동안 숨는다 ·
           다른 화면(홈)·글 화면에서는 없다 */
        st.manyPosts = 30;
        await cp.evaluate(() => { cm.posts = null; cmRender(); });
        await cp.waitForTimeout(800);
        const geo = () => cp.evaluate(() => {
          const f = document.getElementById('sc-fab'), m = document.getElementById('btn-chat-fab');
          const was = m.hidden; m.hidden = false;
          const a = f.getBoundingClientRect(), b = m.getBoundingClientRect();
          m.hidden = was;
          const cross = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          return [Math.abs((a.left + a.right) / 2 - innerWidth / 2) <= 1, Math.abs(a.bottom - b.bottom) <= 1, cross, Math.round(a.height) >= 48, a.bottom <= innerHeight && a.top >= 0];
        });
        const g390 = await geo();
        await cp.evaluate(() => appScrollTo(1000));
        await cp.waitForTimeout(150);
        const scrolled = await geo();
        await cp.setViewportSize({ width: 320, height: 700 });
        await cp.waitForTimeout(300);
        const g320 = await geo();
        await cp.setViewportSize({ width: 390, height: 900 });
        await cp.evaluate(() => appScrollTo(0));
        await cp.evaluate(() => toast('시험 알림'));
        await cp.waitForTimeout(400);
        const inToast = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).visibility);
        await cp.waitForTimeout(3000);
        const afterToast = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).visibility);
        await cp.click('.nav-item[data-nav="home"]');
        await cp.waitForTimeout(400);
        const onHome = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).display);
        await cp.click('.nav-item[data-nav="community"]');
        await cp.waitForTimeout(900);
        await cp.evaluate(() => cmOpenPost(11));
        await cp.waitForTimeout(600);
        const onPost = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).display);
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
        st.manyPosts = 0;
        eq([g390, scrolled, g320, inToast, afterToast, onHome, onPost],
          [[true, true, 0, true, true], [true, true, 0, true, true], [true, true, 0, true, true], 'hidden', 'visible', 'none', 'none'],
          '🔴 (S7 · D3) 쓰기 알약 — 가운데 · 바닥이 마스코트와 같은 높이 · 마스코트와 겹침 0(390 · 320) · 48px · 굴려도 화면 안 · 알림이 떠 있는 동안 숨고 내려가면 다시 · 홈·글 화면에서는 없다');
      }
      {
        /* (S8 · CH-14) 신고 시트 — 첫 줄 「운영자가 확인해요 · 상대에게 알리지 않아요」 · 고른 까닭 밑에 뜻 한 줄(SC_REPORT_HINT — 까닭마다 있다) · 차단 단추 「이 사람 차단」 ·
           두 단추 사이를 띄운다 · 보내면 보던 화면 그대로 + 알림 끝 「차단」(누르면 그 사람을 막는다) */
        await cp.evaluate(() => cmOpenPost(11));
        await cp.waitForTimeout(600);
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        await cp.click('#detail-sheet [data-sc="report"][data-type="post"]');
        await cp.waitForTimeout(300);
        const r0 = await cp.evaluate(() => { const send = document.querySelector('#detail-sheet [data-sc="report-send"]'), blk = document.querySelector('#detail-sheet [data-sc="block"]');
          return [((document.querySelector('#detail-sheet .sc-lead') || {}).innerText || '').replace(/\s+/g, ' ').trim(), document.getElementById('sc-rhint').hidden, blk && blk.textContent.trim(),
            !!(send && blk) && Math.round(blk.getBoundingClientRect().top - send.getBoundingClientRect().bottom) >= 8,
            SC_REPORT_REASONS.length === Object.keys(SC_REPORT_HINT).length && SC_REPORT_REASONS.every((r) => !!SC_REPORT_HINT[r])]; });
        await cp.click('#sc-rreason .chip[data-v="광고·도배"]');
        const hint = await cp.evaluate(() => [document.getElementById('sc-rhint').hidden, document.getElementById('sc-rhint').textContent]);
        await cp.click('#detail-sheet [data-sc="report-send"]');
        await cp.waitForTimeout(500);
        const after = await cp.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#toast .toast-head') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || '')]);
        const b0 = rpcs('block_by_target').length;
        if (await cp.$('#toast .toast-undo')) await cp.click('#toast .toast-undo');
        await cp.waitForTimeout(600);
        eq([r0, hint, after, rpcs('block_by_target').length - b0, (lastRpc('block_by_target') || {}).body],
          [['운영자가 확인해요 · 상대에게 알리지 않아요 세 명이 신고하면 그 전에 내려가요.', true, '이 사람 차단', true, true], [false, '홍보하거나 같은 말을 되풀이해요'], ['cpost', false, '신고를 보냈어요', '차단'], 1, { p_type: 'post', p_id: 11 }],
          '🔴 (S8 · CH-14) 신고 — 첫 줄 「상대에게 알리지 않아요」 · 고른 까닭 밑 뜻 한 줄(까닭마다 있다) · 「이 사람 차단」 · 두 단추 사이 8px 이상 · 보내면 글 화면 그대로 + 알림 「차단」 → 누르면 그 사람을 막는다');
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (S8 · BD-04) 내 글의 ⋮ — 고치기 · 끌어올리기 · 토큰 3 · 지우기(맨 아래 · 빨강) · 닫기. 모자라면 끌어올리기는 흐린 꼴 + 「2개 모자라요」 + 「토큰 받는 법」 줄 —
           눌러도 요청 없이 그 줄로 초점(W07 · 메뉴 안에서) */
        const items = () => cp.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => [b.textContent.replace(/\s+/g, ' ').trim(), b.classList.contains('danger'), b.getAttribute('aria-disabled') === 'true']));
        await cp.evaluate(() => cmOpenPost(12));
        await cp.waitForTimeout(600);
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        const full = await items();
        await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(400);
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        const shortItems = await items();
        const b0 = rpcs('post_bump').length;
        await cp.click('#detail-sheet [data-cm="bump"]', { force: true });
        await cp.waitForTimeout(250);
        const bumpPress = [rpcs('post_bump').length - b0, await cp.evaluate(() => !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-menu [data-sc="short-earn"]'))];
        await cp.evaluate(() => closeSheet());
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
        eq([full, shortItems, bumpPress],
          [[['고치기', false, false], ['끌어올리기 · 토큰 3', false, false], ['지우기', true, false], ['닫기', false, false]],
            [['고치기', false, false], ['끌어올리기 · 토큰 3 · 2개 모자라요', false, true], ['토큰 받는 법', false, false], ['지우기', true, false], ['닫기', false, false]], [0, true]],
          '🔴 (S8 · BD-04) 내 글 ⋮ — 고치기 · 끌어올리기 · 토큰 3 · 지우기(빨강 · 맨 아래) · 닫기 · 모자라면 끌어올리기는 흐린 꼴(「2개 모자라요」) + 「토큰 받는 법」 줄 · 눌러도 요청 0 · 초점은 그 줄');
      }
      {
        /* (S11) 단추 글자 한 곳 scCommitLabel — 동사 둘(맡기고 · 쓰고) · 무료 횟수 · 값 0 */
        eq(await cp.evaluate(() => [scCommitLabel('team_apply', 3, '지원'), scCommitLabel('team_scout', 3, '제안'), scCommitLabel('review.read', 3, '전체 보기'), scCommitLabel('match.extra', 5, '신청'),
          scCommitLabel('gating_open', 0, '열기', '글 열기'), scCommitLabel('team_apply', 0, '지원')]),
          ['토큰 3개 맡기고 지원', '무료 1번 쓰고 제안', '토큰 3개 쓰고 전체 보기', '토큰 5개 쓰고 신청', '글 열기', '지원하기'],
          '🔴 (S11) 보내는 단추 글자 — 돌아올 수 있는 값은 「맡기고」 · 사라지는 값은 「쓰고」 · 이번 주 무료가 남았으면 「무료 1번 쓰고」 · 값 0 이면 「○○하기」(또는 정한 글자)');
      }
      {
        /* (W08 ①) 잠긴 합격 후기 — 값 줄 「토큰 3개 · 지금 30개」 · 「토큰 3개 쓰고 전체 보기」 · 한 번 눌러서는 안 나간다(바뀐 글자를 낭독기가 읽는다 — 숨은 aria-live · S10) */
        await cp.evaluate(() => cmOpenPost(13));
        await cp.waitForTimeout(700);
        const u0 = rpcs('review_unlock').length;
        const card = await cp.evaluate(() => [((document.querySelector('#cpost-body .sc-unlock .sc-cost') || {}).textContent || '').trim(), ((document.querySelector('#cpost-body [data-cm="unlock"]') || {}).textContent || '').trim()]);
        await cp.click('#cpost-body [data-cm="unlock"]');
        await cp.waitForTimeout(200);
        const armed = await cp.evaluate(() => [document.querySelector('#cpost-body [data-cm="unlock"]').textContent.trim(), (document.getElementById('sc-live') || {}).textContent || '', document.getElementById('sc-live') && document.getElementById('sc-live').getAttribute('aria-live')]);
        const once = rpcs('review_unlock').length - u0;
        await cp.click('#cpost-body [data-cm="unlock"]');
        await cp.waitForTimeout(600);
        eq([card, armed, once, rpcs('review_unlock').length - u0], [['토큰 3개 · 지금 30개', '토큰 3개 쓰고 전체 보기'], ['한 번 더 누르면 토큰 3개를 써요', '한 번 더 누르면 토큰 3개를 써요', 'polite'], 0, 1],
          '🔴 (W08 ① · S10) 후기 열람 — 값 줄 · 단추가 값을 말한다 · 첫 누름은 「한 번 더 누르면 토큰 3개를 써요」(낭독기에도) · 요청은 두 번째에 한 번');
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (W07) 모자랄 때 그 자리 — 지원 시트를 닫지 않는다 · 단추는 값 글자 그대로 꺼진 꼴 · 「2개 모자라요 · 토큰 받는 법 ›」 · 쓰던 한마디는 남는다.
           「토큰 받는 법」 → 지갑 시트 · 「돌아가기」 → 그 지원 시트(한마디 그대로) · 보낸 뒤 서버가 모자라다고 하면 시트를 닫지 않고 모자람 꼴로.
           (R11 · W07 (a)) 팀 지원은 이번 주 무료가 있는 종류라 그 밑에 「월요일 0시에 무료 2번」 — 다시 생기는 때를 사흘 뒤로 정해 둔다(일요일에 돌리면 「n시간 뒤」가 되지 않게) */
        st.weekReset = new Date(Date.now() + 3 * 86400000).toISOString();
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(900);
        await cp.click('#tm-body .sc-post[data-id="31"]');   // (R5 · RC-01) 지원은 모집 글 화면의 행동 막대에서
        await cp.waitForTimeout(800);
        await cp.click('#cteam-foot [data-tm="apply"]');
        await cp.waitForTimeout(300);
        await cp.fill('#tm-msg', '디자인 해요');
        const a0 = rpcs('team_apply').length;
        await cp.click('#detail-sheet [data-tm="apply-send"]', { force: true });
        await cp.waitForTimeout(250);
        const shortS = await cp.evaluate(() => [document.querySelector('#detail-sheet [data-tm="apply-send"]').getAttribute('aria-disabled'), document.querySelector('#detail-sheet [data-tm="apply-send"]').textContent.trim(),
          ((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-short') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
          !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="short-earn"]')]);
        const sent0 = rpcs('team_apply').length - a0;
        await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        const inWallet = await cp.evaluate(() => [!!document.querySelector('#detail-sheet [data-sc-wallet]'), !!document.querySelector('#detail-sheet [data-sc="back"]')]);
        await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(500);
        const backTo = await cp.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), (document.getElementById('tm-msg') || {}).value]);
        eq([shortS, sent0, inWallet, backTo], [['true', '토큰 3개 맡기고 지원', '토큰 3개 필요 · 지금 1개', '2개 모자라요 토큰 받는 법 ›월요일 0시에 무료 2번', true], 0, [true, true], ['지원', '디자인 해요']],
          '🔴 (W07) 모자라면 지원 시트가 그 자리에서 — 단추는 「토큰 3개 맡기고 지원」 그대로 꺼진 꼴 · 값 줄 「토큰 3개 필요 · 지금 1개」 · 「2개 모자라요 · 토큰 받는 법 ›」 · 눌러도 요청 0 · 「토큰 받는 법」 → 지갑 시트 → 「돌아가기」 → 그 시트(한마디 그대로)');
        /* 보낸 뒤 서버가 「토큰이 모자라요」(그 사이 잔액이 바뀜) — 닫지 않고 모자람 꼴로 다시(한마디 그대로) */
        st.free = 30;
        await cp.evaluate(async () => { await scLoadWallet(); tmApplyOpen(31); });
        await cp.waitForTimeout(300);
        st.fail = 'team_apply'; st.failMsg = 'no_tokens';
        st.free = 1;
        await cp.click('#detail-sheet [data-tm="apply-send"]');
        await cp.waitForTimeout(900);
        eq(await cp.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#detail-sheet .sc-short') || {}).textContent || '').replace(/\s+/g, ' ').trim(), (document.getElementById('tm-msg') || {}).value]),
          [true, '2개 모자라요 토큰 받는 법 ›월요일 0시에 무료 2번', '디자인 해요'], '🔴 (W07) 보낸 뒤 서버가 모자라다고 하면 시트를 닫지 않고 모자람 꼴로 바꾼다(쓰던 한마디 그대로 · 전에는 닫고 알림만)');
        st.free = 30; st.weekReset = null;
        await cp.evaluate(async () => { closeSheet(); await scLoadWallet(); });
        await cp.waitForTimeout(400);
        await cp.click('#screen-cteam .sub-back');   // 모집 글 화면 → 팀 모집 탭(아래 「내 모집 ›」 칸)
        await cp.waitForTimeout(500);
      }
      {
        /* (S10) 받기는 두 번 누르기 — 첫 누름은 단추가 「한 번 더 누르면 받아요」(요청 없음 · 낭독기에도) */
        await cp.click('.sc-slot [data-tm="mine"]');
        await cp.waitForTimeout(700);
        const t0 = rpcs('team_offer_answer').length;
        await cp.click('#cmine-body [data-tm="answer"][data-ok="1"]');
        await cp.waitForTimeout(200);
        const armed = await cp.evaluate(() => [document.querySelector('#cmine-body [data-tm="answer"][data-ok="1"]').textContent.trim(), (document.getElementById('sc-live') || {}).textContent]);
        eq([armed, rpcs('team_offer_answer').length - t0], [['한 번 더 누르면 받아요', '한 번 더 누르면 받아요'], 0], '🔴 (S10) 받기는 두 번 누르기 — 첫 누름은 글자만 바뀐다(받으면 맡긴 값이 쓰이고 방이 열린다)');
        await cp.waitForTimeout(3400);
        await cp.click('#screen-cmine .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (S10 · GT-09) 받아서 성사되면 확인 시트 하나 — 대상 한 줄 → 「받으면 성사돼요」 → 결과 한 줄(다른 신청은 돌아가요 — 수는 보이는 것만 센 어림이라 숫자 없이 · R11) → 「받고 성사」 → 「취소」(보던 사람 시트로).
           (재설계 R7 · GT-01·02) 과팅 글은 시트가 아니라 화면 — 주선자는 자리판의 「신청 2」 묶음에서 그 사람 칸을 눌러 시트에서 받는다 */
        await cp.click('.sc-tabs .sc-tab[data-v="gating"]');
        await cp.waitForTimeout(900);
        await cp.evaluate(() => gtOpenPost(65));
        await cp.waitForTimeout(900);
        await cp.click('#gt-apps .gt-cell[data-seat="91"]');
        await cp.waitForTimeout(400);
        const g0 = rpcs('gating_seat_answer').length;
        await cp.click('#detail-sheet [data-gt="seat-answer"][data-seat="91"][data-ok="1"]');
        await cp.waitForTimeout(400);
        const conf = await cp.evaluate(() => [((document.querySelector('#detail-sheet .sc-post-ref') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(),
          ((document.querySelector('#detail-sheet .sc-lead') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet [data-sc="confirm-ok"]') || {}).textContent || '').trim()]);
        if (await cp.$('#detail-sheet [data-sc="back"]')) await cp.click('#detail-sheet [data-sc="back"]');   // 확인 시트가 없으면(꼴이 깨지면) 아래 대조가 빨개진다 — 검사는 멈추지 않는다
        await cp.waitForTimeout(700);
        const cancelled = [rpcs('gating_seat_answer').length - g0, !!(await cp.$('#detail-sheet [data-gt="seat-answer"][data-seat="91"]'))];
        if (cancelled[1]) await cp.click('#detail-sheet [data-gt="seat-answer"][data-seat="91"][data-ok="1"]');
        await cp.waitForTimeout(400);
        if (await cp.$('#detail-sheet [data-sc="confirm-ok"]')) await cp.click('#detail-sheet [data-sc="confirm-ok"]');
        await cp.waitForTimeout(1200);
        /* 대화방은 시트가 아니라 방 화면(재설계 R6 · CH-01) — 성사된 방 99 가 화면으로 뜨고, ‹ 면 보던 과팅 글 화면으로 돌아온다(온 곳으로) */
        const roomUp = await cp.evaluate(() => [currentScreen, (document.getElementById('croom-body') || { dataset: {} }).dataset.room || null, document.getElementById('detail-sheet').classList.contains('show')]);
        eq([conf, cancelled, rpcs('gating_seat_answer').length - g0, (lastRpc('gating_seat_answer') || {}).body, roomUp],
          [['과팅 2:2 · 한국외국어대학교 영어통번역학과', '받으면 성사돼요', '대화방이 열리고 맡긴 값이 쓰여요 · 다른 신청은 돌아가요', '받고 성사'], [0, true], 1, { p_seat: 91, p_accept: true }, ['croom', '99', false]],
          '🔴 (S10 · GT-09) 마지막 자리를 받으면 성사 — 확인 시트(대상 · 「받으면 성사돼요」 · 결과 한 줄 · 「받고 성사」) · 「취소」면 보던 사람 시트로(요청 0) · 「받고 성사」면 한 번 보내고 대화방(방 화면 · R6)이 열린다');
        if (await cp.$('#screen-croom:not([hidden]) .sub-back')) await cp.click('#screen-croom .sub-back');
        await cp.waitForTimeout(700);
        eq(await cp.evaluate(() => currentScreen), 'cgate', '… ‹ 면 보던 과팅 글 화면(온 곳으로)');
        if (await cp.$('#screen-cgate:not([hidden]) .sub-back')) await cp.click('#screen-cgate .sub-back');
        await cp.waitForTimeout(600);
      }
      {
        /* (W08 ③) 짝 찾기 다시 신청(7일 안) — 값 줄 · 「토큰 5개 쓰고 신청」 · 두 번 누르기 · (재설계 R7 · S2) 자동 매칭은 목록 맨 위 한 줄 → 시트(쓰기 알약은 시트 뒤 — 누를 수 없다) */
        st.gtReqs = [{ id: 5, headcount: 3, want_school: 'any', when_pref: 'any', status: 'cancelled', created_at: now, expires_at: now, room_id: null }];
        await cp.evaluate(() => { gt.requests = null; });
        await cp.click('#gt-match-row');
        await cp.waitForTimeout(800);
        const q0 = rpcs('gating_request_create').length;
        const m0 = await cp.evaluate(() => { const f = document.getElementById('sc-fab'), r = f.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return [((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim(), document.querySelector('#detail-sheet [data-gt="req-send"]').textContent.trim(), f.hidden || !f.contains(top)]; });
        await cp.click('#detail-sheet [data-gt="req-send"]');
        await cp.waitForTimeout(200);
        const once = [rpcs('gating_request_create').length - q0, await cp.evaluate(() => document.querySelector('#detail-sheet [data-gt="req-send"]').textContent.trim())];
        await cp.click('#detail-sheet [data-gt="req-send"]');
        await cp.waitForTimeout(600);
        eq([m0, once, rpcs('gating_request_create').length - q0], [['토큰 5개 · 7일 안에 다시 신청하는 값이에요', '토큰 5개 쓰고 신청', true], [0, '한 번 더 누르면 토큰 5개를 써요'], 1],
          '🔴 (W08 ③) 7일 안에 다시 하는 짝 찾기 신청 — 값 줄 · 「토큰 5개 쓰고 신청」 · 두 번 눌러야 나간다 · 자동 매칭 시트가 떠 있는 동안 쓰기 알약은 누를 수 없다');
        st.gtReqs = [];
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(500);
      }
      {
        /* (W08 ②) 닉네임 바꾸기 — 바꿔 쓰는 순간 단추가 값을 말한다(「토큰 10개 쓰고 저장」 · 값 줄) · 두 번 눌러야 나간다 · 그대로면 「저장」 */
        await cp.click('#sc-purse');
        await cp.waitForTimeout(400);
        await cp.click('#detail-sheet .sc-who [data-sc="edit-me"]');
        await cp.waitForTimeout(300);
        const same = await cp.evaluate(() => document.querySelector('#detail-sheet [data-sc="profile-save"]').textContent.trim());
        await cp.fill('#sc-nick', '가람새');
        const changed = await cp.evaluate(() => [document.querySelector('#detail-sheet [data-sc="profile-save"]').textContent.trim(), ((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim()]);
        const p0 = rpcs('member_set_profile').length;
        await cp.click('#detail-sheet [data-sc="profile-save"]');
        await cp.waitForTimeout(200);
        const once = rpcs('member_set_profile').length - p0;
        await cp.click('#detail-sheet [data-sc="profile-save"]');
        await cp.waitForTimeout(700);
        eq([same, changed, once, rpcs('member_set_profile').length - p0, (lastRpc('member_set_profile') || {}).body && lastRpc('member_set_profile').body.p_nickname],
          ['저장', ['토큰 10개 쓰고 저장', '토큰 10개 · 바꾼 닉네임으로 보여요'], 0, 1, '가람새'],
          '🔴 (W08 ②) 닉네임을 바꿔 쓰면 단추가 「토큰 10개 쓰고 저장」(값 줄과 함께) · 두 번 눌러야 나간다 · 그대로면 「저장」');
        st.member = Object.assign({}, st.member, { nickname: '가람' });
        await cp.evaluate(async () => { closeSheet(); await scLoadMe(); });
        await cp.waitForTimeout(300);
      }
      {
        /* (S14) 시트는 낭독기에 대화 상자 · 닫으면 초점이 연 단추로(아이폰처럼 누른 단추에 초점이 안 가도 — 누른 단추를 시트에 넘긴다) · 쓸어 닫아도 */
        await cp.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-purse').click(); });
        await cp.waitForTimeout(500);
        const dlg = await cp.evaluate(() => { const sh = document.getElementById('detail-sheet'); return [sh.getAttribute('role'), sh.getAttribute('aria-modal'), (document.getElementById(sh.getAttribute('aria-labelledby') || '') || {}).textContent]; });
        await swipeDown(cp, '#detail-sheet');
        await cp.waitForTimeout(500);
        eq([dlg, await cp.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.id])], [['dialog', 'true', '지갑'], [false, 'sc-purse']],
          '🔴 (S14) 시트는 낭독기에 대화 상자(이름은 첫 제목 「지갑」) · 쓸어 닫으면 초점은 연 단추(토큰 알약)로 — 아이폰처럼 누른 단추에 초점이 안 가는 누름이어도');
      }
      {
        /* (재설계 R9b · 시트 초점 가두기 — R3·R8 검토가 넘긴 것) 커뮤니티 시트는 여는 한 곳(scSheet · scSheetFill)에서 ① 초점을 시트 안으로(보이는 제목 · 제목이 숨은 ⋮ 메뉴는 첫 줄)
           ② Tab·Shift+Tab 은 시트 안에서만(끝 ↔ 처음) ③ 닫으면 연 단추로 · R9a 의 새 시트(팀 찾기·거르기)도 같은 한 곳이라 같이 갇힌다 · 낭독 칸(#sc-live)은 시트가 떠 있으면 시트 안으로(aria-modal 밖 글은 낭독기가 건너뛸 수 있다) ·
           🔴 공고 시트(장학 — 승인 화면)는 가두지 않는다(초점 · Tab 그대로) */
        const inSheet = () => cp.evaluate(() => !!document.activeElement && document.getElementById('detail-sheet').contains(document.activeElement));
        const tabs = async (n, shift) => { const out = []; for (let i = 0; i < n; i++) { await cp.keyboard.press(shift ? 'Shift+Tab' : 'Tab'); out.push(await inSheet()); } return out; };
        const jsTap = (q) => cp.evaluate((sel) => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector(sel).click(); }, q);
        /* ① 지갑 전체의 「맡긴 토큰 ›」 알약으로 연 시트(R8 검토가 본 그 길 — 전에는 초점이 뒤 화면의 알약에 남아 Tab 이 뒤 화면으로 갔다) */
        st.wallet = { held: 2, held_tokens: 8 };
        st.holds = [{ id: 711, kind: 'gating_open', ref_type: 'gating_post', ref_id: 61, price: 5, d_paid: 0, d_free: 5, free_week: null, status: 'held', created_at: now },
          { id: 712, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'held', created_at: now }];   // 줄 둘(누르면 그 글) — 시트 안 단추가 둘 이상
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#sc-purse');
        await cp.waitForTimeout(500);
        await jsTap('#detail-sheet [data-sc="wallet-all"]');
        await cp.waitForTimeout(900);
        await jsTap('#cwallet-body [data-sc="holds-open"]');
        await cp.waitForTimeout(900);
        const open1 = await cp.evaluate(() => [!!document.activeElement && document.activeElement.matches('#detail-sheet .sheet-title'), !!document.activeElement && document.activeElement.hasAttribute('data-sc-head')]);
        const t1 = [...await tabs(5), ...await tabs(5, true)];
        await cp.evaluate(() => { const list = scTabbables(document.getElementById('detail-sheet')); list[0].focus(); });
        await cp.keyboard.press('Shift+Tab');
        const wrapped = await cp.evaluate(() => { const list = scTabbables(document.getElementById('detail-sheet')); return [list.length >= 2, document.activeElement === list[list.length - 1]]; });
        await cp.keyboard.press('Tab');
        wrapped.push(await cp.evaluate(() => document.activeElement === scTabbables(document.getElementById('detail-sheet'))[0]));
        /* 시트가 떠 있으면 낭독 칸은 시트 안 · 닫으면 다시 문서로 */
        const live = [await cp.evaluate(() => { scSay('시험 한 줄'); const el = document.getElementById('sc-live'); return !!el && document.getElementById('detail-sheet').contains(el); })];
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(500);
        const back1 = await cp.evaluate(() => document.activeElement && document.activeElement.dataset.sc);
        live.push(await cp.evaluate(() => { scSay('시험 둘'); const el = document.getElementById('sc-live'); return !!el && el.parentNode === document.body; }));
        await cp.click('#screen-cwallet .sub-back');
        await cp.waitForTimeout(600);
        await cp.evaluate(() => closeSheet());   // 돌아오며 다시 뜬 지갑 시트
        await cp.waitForTimeout(400);
        st.wallet = {}; st.holds = [];
        await cp.evaluate(() => { sc.holdsLast = null; return scLoadWallet(); });
        /* ② ⋮ 메뉴 — 제목이 낭독기에만 있어(눈에 안 보인다) 초점은 첫 줄 */
        if (await cp.evaluate(() => sc.tab !== 'board')) { await cp.click('.sc-tabs .sc-tab[data-v="board"]'); await cp.waitForTimeout(700); }
        await cp.click('#cm-list .sc-post[data-id="11"]');
        await cp.waitForTimeout(900);
        await jsTap('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(400);
        const menu = await cp.evaluate(() => [!!document.activeElement && document.activeElement.matches('#detail-sheet .sc-menu-item'), document.activeElement === document.querySelector('#detail-sheet .sc-menu-item')]);
        const t2 = await tabs(4);
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(400);
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(600);
        /* ③ R9a 의 새 시트(팀 찾기·거르기) — 같은 한 곳이라 같이 갇힌다 */
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(900);
        await jsTap('#tm-find-btn');
        await cp.waitForTimeout(500);
        const t3 = [await inSheet(), ...await tabs(8)];
        /* (R9 검토 ⑭) 그 위에 다른 대화 상자(대장님 — 지금 화면으로는 못 띄우지만 코드로)가 뜨면 그 층의 Tab 은 빼앗지 않는다 — 대장님 입력칸의 Tab 이 뒤 시트로 가지 않는다(대장님 글자·말투는 그대로) */
        await cp.evaluate(() => chatOpen());
        await cp.waitForTimeout(500);
        await cp.keyboard.press('Tab');
        const over = await cp.evaluate(() => [document.activeElement && document.activeElement.id, !!document.activeElement && document.getElementById('chat-sheet').contains(document.activeElement),
          !!document.activeElement && document.getElementById('detail-sheet').contains(document.activeElement)]);
        over[0] = over[0] !== 'chat-input';   // 입력칸에서 한 칸 옮겼다(대장님 시트 안의 다음 칸)
        await cp.evaluate(() => chatClose());
        await cp.waitForTimeout(400);
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(400);
        await cp.click('.sc-tabs .sc-tab[data-v="board"]');
        await cp.waitForTimeout(700);
        /* ④ 공고 시트(승인 화면)는 가두지 않는다 — 열어도 초점을 옮기지 않고 Tab 을 막지 않는다(.sc-sheet 가 없을 때) */
        const sch = await cp.evaluate(() => {
          if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
          const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:'));
          if (!s) return null;
          openDetail(s.id);
          const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
          document.dispatchEvent(ev);
          return [document.getElementById('detail-sheet').classList.contains('show'), !!document.querySelector('#detail-sheet .sc-sheet'), document.getElementById('detail-sheet').contains(document.activeElement), ev.defaultPrevented];
        });
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(400);
        eq([open1, t1, wrapped, live, back1, menu, t2, t3, over, sch],
          [[true, true], Array(10).fill(true), [true, true, true], [true, true], 'holds-open', [true, true], Array(4).fill(true), Array(9).fill(true), [true, true, false], [true, false, false, false]],
          '🔴 (R9b 시트 초점 가두기) 지갑 전체의 알약으로 연 시트 — 초점이 시트 제목으로(테두리 없음) · Tab 다섯 · Shift+Tab 다섯 모두 시트 안 · 첫 단추에서 Shift+Tab 은 끝 단추로 · 끝에서 Tab 은 처음으로 · 떠 있는 동안 낭독 칸은 시트 안(닫으면 문서로) · 닫으면 그 알약으로 · ⋮ 메뉴는 첫 줄로 · R9a 팀 찾기·거르기 시트도 갇힌다 · (R9 검토 ⑭) 그 위에 뜬 대장님 시트의 Tab 은 빼앗지 않는다 · 🔴 공고 시트(승인 화면)는 초점·Tab 그대로',
          [open1, t1, wrapped, live, back1, menu, t2, t3, over, sch]);
      }
      {
        /* (BD-12 · S14) 당겨서 새로고침 — 커뮤니티 목록 화면은 **그 화면만** 다시 받는다(장학 자료 data/ 는 받지 않는다) · 대화 목록 화면도 · (S2) 탭을 오가도 30초 안이면 다시 받지 않는다 */
        await cp.click('.sc-tabs .sc-tab[data-v="board"]');
        await cp.waitForTimeout(800);
        const pull = () => cp.evaluate(async () => {
          appScrollTo(0);
          const send = (type, y) => { const t = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: y });
            document.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
          send('touchstart', 140); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 260); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 380); await new Promise((r) => setTimeout(r, 30));
          send('touchend', 380);
        });
        const listQ = () => received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)limit=50(?:&|$)/.test(r.query)).length;
        const l0 = listQ(), d0 = dataAsked.length;
        await pull();
        await cp.waitForTimeout(1500);
        const l1 = listQ(), d1 = dataAsked.length;
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(600);
        await cp.click('.sc-tabs .sc-tab[data-v="board"]');
        await cp.waitForTimeout(600);
        const l2 = listQ();
        await cp.click('#sc-chat');
        await cp.waitForTimeout(700);
        const rq = () => received.filter((r) => r.path === '/rest/v1/rooms_v').length;
        const r0 = rq();
        await pull();
        await cp.waitForTimeout(1500);
        const r1 = rq();
        await cp.click('#screen-crooms .sub-back');
        await cp.waitForTimeout(500);
        eq([l1 - l0, d1 - d0, l2 - l1, r1 - r0 >= 1], [1, 0, 0, true],
          '🔴 (BD-12) 커뮤니티에서 당기면 그 탭 목록만 다시 받는다(장학 자료 0건) · 탭을 오가도 30초 안이면 다시 받지 않는다(S2) · 대화 목록 화면에서 당기면 방 목록을 다시 받는다');
      }
      {
        /* (S12) 뒤에서 묻는 새 소식(60초마다)이 한 번 못 받아도 알던 것을 비우지 않는다 — 「내 모집 1」·탭 점이 사라지면 답할 것을 놓친다(화면이 부른 것은 까닭을 보인다 · [5]) */
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(800);
        const slot = () => cp.evaluate(() => [((document.querySelector('#tm-mine-btn .sc-slot-n') || {}).textContent || '').trim(), tmToAnswer(), !tm.err.offers]);
        const before = await slot();
        st.failView = 'team_offers_v'; st.failHold = true;
        await cp.evaluate(() => scNewsCheck({}));
        await cp.waitForTimeout(300);
        const after = await slot();
        st.failView = null; st.failHold = false;
        eq([before, after], [['답할 것 1', 1, true], ['답할 것 1', 1, true]], '🔴 (S12) 뒤에서 묻는 새 소식이 신청 목록을 못 받아도 「내 모집 1」은 그대로(알던 신청을 비우지 않는다 · 못 받음을 굳히지 않는다)');
      }
      {
        /* (S9) 빈 꼴 — 무엇이 비었는지 한 줄 + 다른 길 하나(쓰기 알약과 같은 「모집 글 쓰기」를 되풀이하지 않는다) */
        st.noTeams = true;
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(300);
        await cp.evaluate(() => { tm.posts = null; tm.at = {}; return tmRender(); });
        await cp.waitForTimeout(700);
        const empty = await cp.evaluate(() => [((document.querySelector('#tm-body .empty') || {}).textContent || '').replace(/\s+/g, ' ').trim(), document.querySelectorAll('#tm-body [data-tm="compose"]').length]);
        if (await cp.$('#tm-body .empty [data-sc="go-screen"]')) await cp.click('#tm-body .empty [data-sc="go-screen"]');   // 다른 길이 없으면 아래 대조가 빨개진다(검사는 멈추지 않는다)
        await cp.waitForTimeout(600);
        st.noTeams = false;
        eq([empty, await cp.evaluate(() => currentScreen)], [['아직 모집 글이 없어요대외활동 보기', 0], 'activities'],
          '🔴 (S9) 모집 글이 없으면 「아직 모집 글이 없어요」 + 다른 길 「대외활동 보기」(쓰기 알약과 같은 단추를 되풀이하지 않는다) · 누르면 대외활동으로');
      }
      /* ── (R3 검토) 아래는 검토에서 찾은 결함의 잠금 — 커뮤니티 게시판 「인기」에서 시작한다 ── */
      await cp.click('.nav-item[data-nav="community"]');
      await cp.waitForTimeout(900);
      if (await cp.evaluate(() => sc.tab !== 'board')) { await cp.click('.sc-tabs .sc-tab[data-v="board"]'); await cp.waitForTimeout(700); }
      if (await cp.evaluate(() => cm.pick !== 'hot')) { await cp.click('#cm-boards .chip[data-v="hot"]'); await cp.waitForTimeout(700); }
      await cp.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다
      {
        /* (S7) 쓰기 알약 글자는 고른 칩을 따른다 — 합격 후기 게시판 칩이면 「후기 쓰기」 · 인기면 「글쓰기」(칩을 바꾸는 길 cmPick 은 scRenderTab 을 지나지 않는다 — R3 는 글자를 안 바꿨다).
           (재설계 R4) 합격 후기는 처음 고정한 게시판 넷에 들어 칩 줄에 있다(D25) — 전에는 검사가 게시판 표에 밀어 넣었다 */
        await cp.click('#cm-boards .chip[data-v="6"]');
        await cp.waitForTimeout(600);
        const review = await cp.evaluate(() => document.getElementById('sc-fab').textContent);
        await cp.click('#cm-boards .chip[data-v="hot"]');
        await cp.waitForTimeout(600);
        const hot = await cp.evaluate(() => document.getElementById('sc-fab').textContent);
        eq([review, hot], ['후기 쓰기', '글쓰기'], '🔴 (S7 · R3 검토) 칩을 바꾸면 쓰기 알약 글자도 — 합격 후기 게시판 「후기 쓰기」 · 인기 「글쓰기」');
      }
      {
        /* (S7) 고른 게시판도 쓰던 글처럼 — 「어느 게시판에」에서 질문게시판을 고르고 X 로 닫았다 다시 열면 그 게시판(첫 줄 · 머리) 그대로(전에는 첫 게시판으로 돌아가 다른 곳에 올라갔다).
           (재설계 R9a · BD-09) 게시판은 칩 묶음이 아니라 몸 첫 줄 「자유게시판 ⌄」 → 고르기 시트 · 머리는 하는 일(질문게시판도 「글쓰기」) */
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.click('#cm-wboard');
        await cp.waitForTimeout(400);
        if (await cp.$('#detail-sheet [data-cm="wboard-set"][data-v="2"]')) await cp.click('#detail-sheet [data-cm="wboard-set"][data-v="2"]');
        await cp.waitForTimeout(300);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        const kept = await cp.evaluate(() => [(document.getElementById('cm-wboard') || { dataset: {} }).dataset.v || null, document.getElementById('cwrite-h').textContent, ((document.getElementById('cm-wboard') || {}).textContent || '').trim()]);
        /* 칸 이름은 이름표 하나 — 연락처 줄이 떠도 「내용」(라벨 안의 글자가 이름에 섞이지 않는다) · 연락처 줄은 보일 때만 설명(aria-describedby) */
        await cp.fill('#cm-body', '010-1234-5678 로 연락 주세요');
        const named = [await cp.getByRole('textbox', { name: '내용', exact: true }).count(), await cp.evaluate(() => document.getElementById('cm-body').getAttribute('aria-describedby'))];
        await cp.fill('#cm-body', '');
        named.push(await cp.evaluate(() => document.getElementById('cm-body').getAttribute('aria-describedby')));
        /* 긴 게시판 이름(학생 게시판은 20자까지) — 320px 에서도 머리줄 제목이 X·「올리기」와 겹치지 않는다(제목이 말줄임으로 준다) */
        await cp.setViewportSize({ width: 320, height: 700 });
        await cp.evaluate(() => { document.getElementById('cwrite-h').textContent = '아주아주 긴 학생 게시판 이름 스무자까지'; });
        await cp.waitForTimeout(150);
        const over = await cp.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const x = box('#screen-cwrite .sub-back'), h = box('#cwrite-h'), g = box('#sc-write-go');
          const o = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left));
          return [Math.round(o(x, h)), Math.round(o(g, h)), g.right <= innerWidth + 0.5];
        });
        await cp.setViewportSize({ width: 390, height: 900 });
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        eq([kept, named, over], [['2', '글쓰기', '게시판 질문게시판⌄'], [1, 'cm-body-contact', null], [0, 0, true]],
          '🔴 (S7 · R3 검토) 쓰기 화면 — 고른 게시판은 다시 열어도 그대로 · 칸 이름은 「내용」 하나(연락처 줄은 보일 때만 설명) · 320px 긴 게시판 이름도 X·「올리기」와 겹침 0');
      }
      {
        /* (S7 · W07) 쓰기 화면에서 지갑 전체에 다녀와도 쓰기 화면이 산다 — 현상금 글 · 모자람 → 「토큰 받는 법」 → 지갑 시트 「지갑 전체」 → ‹ → 토큰을 채우고 「올리기」 →
           값 확인 시트 → 올라간다(전에는 덮일 때 놓은 쓰기 설정을 되잡지 않아 「올리기」·값 확인 시트의 주 단추가 아무 일도 안 했다) */
        await cp.click('#cm-boards .chip:has-text("질문게시판")');
        await cp.waitForTimeout(700);
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.fill('#cm-title', '현상금 거는 질문');
        await cp.fill('#cm-body', '아시는 분 알려 주세요');
        await cp.click('#cm-bounty .chip[data-v="5"]');
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(400);
        const short0 = await cp.evaluate(() => !!document.querySelector('#detail-sheet.show .sc-short [data-sc="short-earn"]'));
        if (short0) await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        if (await cp.$('#detail-sheet.show [data-sc="wallet-all"]')) await cp.click('#detail-sheet [data-sc="wallet-all"]');
        await cp.waitForTimeout(800);
        const atWallet = await cp.evaluate(() => currentScreen);
        await cp.click('#screen-cwallet .sub-back');
        await cp.waitForTimeout(900);
        const backAt = await cp.evaluate(() => currentScreen);
        await cp.evaluate(() => closeSheet());   // 지갑 전체로 가던 그 지갑 시트가 다시 떠 있다 — 내린다
        await cp.waitForTimeout(400);
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        const pc0 = rpcs('post_create').length;
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(500);
        const commit = await cp.evaluate(() => ((document.querySelector('#detail-sheet.show [data-sc="write-commit"]') || {}).textContent || '').trim());
        if (commit) await cp.click('#detail-sheet [data-sc="write-commit"]');
        await cp.waitForTimeout(900);
        eq([short0, atWallet, backAt, commit, rpcs('post_create').length - pc0, ((lastRpc('post_create') || {}).body || {}).p_bounty, await cp.evaluate(() => currentScreen)],
          [true, 'cwallet', 'cwrite', '토큰 5개 쓰고 올리기', 1, 5, 'community'],
          '🔴 (S7 · W07 · R3 검토) 쓰기 화면 → 모자람 → 토큰 받는 법 → 지갑 전체 → ‹ 로 돌아와도 「올리기」가 값 확인 시트를 열고(「토큰 5개 쓰고 올리기」) 글이 한 번 올라간다');
        st.newPost = false;
        /* 꼴이 깨졌으면(쓰기 화면에 남음) 아래 검사가 이어지게 목록으로 — 위 대조는 이미 빨갛다 */
        await cp.evaluate(() => { if (document.getElementById('detail-sheet').classList.contains('show')) closeSheet(); });
        if (await cp.evaluate(() => currentScreen !== 'community')) { await cp.click('#screen-cwrite .sub-back').catch(() => {}); await cp.waitForTimeout(500); }
      }
      {
        /* (S7) 올리는 중에 X 로 닫아도 올라간 글은 마무리한다 — 알림 「글을 올렸어요」 · 쓰던 글을 지운다(다시 열면 빈 칸 · 남기면 같은 글이 두 번 나간다) */
        await cp.waitForTimeout(2700);
        await cp.click('#cm-boards .chip:has-text("자유게시판")');
        await cp.waitForTimeout(700);
        st.delay.post_create = 1200;
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.fill('#cm-title', '느린 망에서 올린 글');
        await cp.fill('#cm-body', '올리는 중에 닫았어요');
        const pc0 = rpcs('post_create').length;
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(150);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(1500);
        const told = await cp.evaluate(() => [document.getElementById('toast').classList.contains('show'), document.getElementById('toast').innerText, currentScreen]);
        st.delay.post_create = 0;
        await cp.waitForTimeout(2700);
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        const again = [await cp.inputValue('#cm-title'), await cp.inputValue('#cm-body')];
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        st.newPost = false;
        eq([rpcs('post_create').length - pc0, told[0], /글을 올렸어요/.test(told[1]), told[2], again], [1, true, true, 'community', ['', '']],
          '🔴 (S7 · R3 검토) 올리는 중에 X 로 닫아도 올라간 글은 마무리 — 알림 「글을 올렸어요」 · 쓰던 글을 지운다(다시 열면 빈 칸)', told);
      }
      {
        /* (S7) 쓰기 알약을 빨리 두 번 눌러도(게시판 표를 받는 동안) 쓰기 화면은 하나 — X 한 번에 목록으로(기다리는 동안 잠근다) */
        await cp.evaluate(() => { cm.boards = null; const f = document.getElementById('sc-fab'); f.click(); f.click(); });
        await cp.waitForTimeout(900);
        const depth = await cp.evaluate(() => [currentScreen, sc.nav.length]);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        eq([depth, await cp.evaluate(() => currentScreen)], [['cwrite', 1], 'community'], '🔴 (S7 · R3 검토) 쓰기 알약 두 번 누름 — 쓰기 화면은 하나(X 한 번에 목록)');
        if (await cp.evaluate(() => currentScreen !== 'community')) { await cp.click('#screen-cwrite .sub-back').catch(() => {}); await cp.waitForTimeout(500); }   // 깨졌으면 아래 검사가 이어지게
      }
      {
        /* (W07) 닉네임 바꾸기에서 모자라 「토큰 받는 법」에 다녀와도 친 닉네임·학과는 그대로(쓰던 칸) */
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#sc-purse');
        await cp.waitForTimeout(500);
        await cp.click('#detail-sheet .sc-who [data-sc="edit-me"]');
        await cp.waitForTimeout(300);
        await cp.fill('#sc-nick', '새이름이');
        await cp.fill('#sc-dept', '경영학과');
        const nshort = await cp.evaluate(() => !!document.querySelector('#detail-sheet .sc-short [data-sc="short-earn"]'));
        if (nshort) await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        if (await cp.$('#detail-sheet.show [data-sc="back"]')) await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(400);
        const typed = await cp.evaluate(() => [(document.getElementById('sc-nick') || {}).value, (document.getElementById('sc-dept') || {}).value]);
        await cp.evaluate(() => { closeSheet(); scDraftClear('sc:prof:'); });
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        await cp.waitForTimeout(400);
        eq([nshort, typed], [true, ['새이름이', '경영학과']], '🔴 (W07 · R3 검토) 닉네임 바꾸기 — 모자라 「토큰 받는 법」에 다녀와도 친 닉네임·학과가 그대로');
      }
      {
        /* (BD-12) 지갑 전체에서 당겨서 새로고침이 한 번 못 받아도 알던 지갑을 버리지 않는다 — 잔액 그대로 · 머리줄 토큰 알약 그대로(전에는 먼저 비워 화면이 오류 한 줄 · 알약이 숨었다) */
        await cp.click('#sc-purse');
        await cp.waitForTimeout(500);
        await cp.click('#detail-sheet [data-sc="wallet-all"]');
        await cp.waitForTimeout(900);
        st.fail = 'wallet_me'; st.failMsg = 'boom';
        await cp.evaluate(async () => {
          appScrollTo(0);
          const send = (type, y) => { const t = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: y });
            document.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
          send('touchstart', 140); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 260); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 380); await new Promise((r) => setTimeout(r, 30));
          send('touchend', 380);
        });
        await cp.waitForTimeout(1500);
        const kept = await cp.evaluate(() => [!!sc.wallet, !!document.querySelector('#cwallet-body .sc-balance'), !document.getElementById('sc-purse').hidden]);
        const asked = st.fail === null;
        st.fail = null; st.failMsg = null;
        await cp.click('#screen-cwallet .sub-back');
        await cp.waitForTimeout(600);
        await cp.evaluate(() => closeSheet());   // 지갑 전체로 가던 지갑 시트가 다시 떠 있다 — 내린다
        await cp.waitForTimeout(400);
        eq([asked, kept], [true, [true, true, true]], '🔴 (BD-12 · R3 검토) 지갑 전체에서 당겨 새로고침이 못 받아도 잔액 화면·머리줄 토큰 알약 그대로(알던 지갑을 먼저 비우지 않는다)');
      }
      {
        /* (S7) 로그아웃하면 쓰기 알약도 숨는다 — 로그인 문턱 위에 지난 계정의 알약이 떠 있지 않다(🔴 이 컨텍스트의 마지막 검사 — 로그아웃한다) */
        await cp.waitForTimeout(2700);
        const before = await cp.evaluate(() => { const f = document.getElementById('sc-fab'); return !f.hidden && getComputedStyle(f).display !== 'none'; });
        await cp.evaluate(() => { authClear(); showScreen('home'); });
        await cp.waitForTimeout(300);
        await cp.click('.nav-item[data-nav="community"]');
        await cp.waitForTimeout(700);
        const after = await cp.evaluate(() => { const f = document.getElementById('sc-fab'); return [!!document.querySelector('#community-body [data-sc="login"]'), f.hidden, getComputedStyle(f).display]; });
        eq([before, after], [true, [true, true, 'none']], '🔴 (S7 · R3 검토) 로그아웃한 뒤 커뮤니티 — 로그인 문턱만 · 쓰기 알약은 없다(눌러도 아무 일 없는 단추가 남지 않는다)');
      }
      await cctx.close();
    }
});

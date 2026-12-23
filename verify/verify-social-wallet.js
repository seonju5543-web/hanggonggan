/* 커뮤니티 화면 검사 — [8] 지갑  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [8] 지갑 — (R2) 탭이 아니라 머리줄 알약 → 그 자리 지갑 시트(W11 — 닫아도 탭·목록 그대로) → 「지갑 전체」 #screen-cwallet · 티켓 · 사진은 다시 그려 내 폴더로만
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[7] 을 마친 학생(FILL.verified·board·gating·chat) — 로그인한 채 켜고 커뮤니티를 연다(팀 모집 탭으로 가는 것은 [8] 첫머리가 한다).
   🔴 지갑의 새 검사(R8 · W-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-wallet.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, TOKEN, RRN, received, st, lastRpc, PNG, swipeDown, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 지갑', fill: ['verified', 'board', 'gating', 'chat'], minSent: 10 }, async ({ onPort, newPage, settle, tab, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    console.log('\n[8] 지갑');
    {
      /* 지갑은 탭이 아니다(D4) — 머리줄 토큰 알약 → 그 자리 지갑 시트(W11). 팀 모집 탭에서 열고 닫아도 탭 그대로 · 목록을 다시 받거나 그리지 않는다
         (앞 절이 빨개져 다른 화면에 남았어도 여기서부터 이어 돌게 — 커뮤니티 · 팀 모집 탭에서 시작한다) */
      if (await page.evaluate(() => currentScreen !== 'community' || sc.tab !== 'team')) {
        await page.evaluate(() => closeSheet());
        await page.click('.nav-item[data-nav="community"]');
        await page.waitForTimeout(700);
        await tab(page, '팀 모집');
      }
      await page.evaluate(() => { document.getElementById('sc-pane').__mark = 'pane'; const b = document.getElementById('tm-body'); if (b) b.__mark = 'body'; });
      const tp0 = received.filter((r) => r.path === '/rest/v1/team_posts_v').length;
      await page.click('#sc-purse');
      await page.waitForTimeout(500);
      const ws = (await sheetText(page)).replace(/\n+/g, ' ');
      ok(/지갑/.test(ws) && /30\s*토큰/.test(ws) && /이번 주 무료/.test(ws) && /토큰 받는 법/.test(ws) && /지갑 전체/.test(ws), '🔴 알약을 누르면 그 자리에 지갑 시트 — 잔액 · 이번 주 무료 · 토큰 받는 법 · 「지갑 전체」(W11)', ws.slice(0, 300));
      eq(await page.$$eval('#detail-sheet .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 이번 주 무료 횟수가 점으로(남은 만큼만 진하게)');
      eq(await page.$$eval('#detail-sheet [data-sc="earn"]', (els) => els.map((e) => [e.dataset.key, e.textContent.replace(/\s+/g, ' ').trim()])), [['win.proof', '합격 인증+20›']],
        '🔴 받는 법은 지금 할 수 있는 것만 · 누르는 줄(이미 한 학교 확인은 빠진다 · 길 없는 규칙은 안 보인다)');
      await swipeDown(page, '#detail-sheet');
      await page.waitForTimeout(500);
      eq([await page.evaluate(() => [sc.tab, currentScreen, document.getElementById('sc-pane').__mark || null, (document.getElementById('tm-body') || {}).__mark || null, document.getElementById('detail-sheet').classList.contains('show')]),
        received.filter((r) => r.path === '/rest/v1/team_posts_v').length - tp0], [['team', 'community', 'pane', 'body', false], 0],
        '🔴 쓸어 닫으면 팀 모집 탭 그대로 — 커뮤니티 본문을 다시 그리지 않고 목록도 다시 받지 않는다(W11 받아들임)');
      /* 받는 법 줄 → 그 일(합격 인증 시트) · 「돌아가기」는 지갑 시트로(시트 위 시트 없음 — 갈아 끼운다) */
      await page.click('#sc-purse');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-sc="earn"][data-key="win.proof"]');
      await page.waitForTimeout(400);
      const claim = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#sc-ckind .chip.active') || {}).dataset || {}).v || null, !!document.querySelector('#detail-sheet [data-sc="back"]')]);
      await page.click('#detail-sheet [data-sc="back"]').catch(() => {});
      await page.waitForTimeout(400);
      eq([claim, await page.evaluate(() => !!document.querySelector('#detail-sheet.show [data-sc-wallet]'))], [['인증·제보 올리기', 'win_proof', true], true],
        '… 「합격 인증 +20 ›」은 합격 인증 시트로(그 종류가 골라진 채) · 「돌아가기」가 지갑 시트로');
      /* 「지갑 전체 ›」 → 지갑 전체 화면(#screen-cwallet — 옛 지갑 탭의 내용). 아이폰처럼 누른 단추에 초점이 안 가는 누름(스크립트)으로 — ‹ 로 돌아온 뒤 초점은 넘긴 단추(from)로 찾는다 */
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('#detail-sheet [data-sc="wallet-all"]').click(); });
      await page.waitForTimeout(800);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('cwallet-h').textContent, document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.id, document.getElementById('bottom-nav').hidden]),
        ['cwallet', '지갑', false, 'cwallet-h', false], '🔴 「지갑 전체」를 누르면 시트가 내려가고 지갑 전체 화면이 열린다(제목에 초점 · 아래 탭은 보인다)');
    }
    const wtext = await page.innerText('#cwallet-body');
    ok(/30\s*토큰/.test(wtext.replace(/\n/g, ' ')) && /이번 주 무료 신청/.test(wtext) && /팀 지원\s*매주 2번\s*0번 남음/.test(wtext.replace(/\n+/g, ' ')), '잔액과 이번 주 무료 횟수(종류마다 · 남은 횟수)가 보인다', wtext.slice(0, 300));
    eq(await page.$$eval('#cwallet-body .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 무료 횟수가 점으로도 보인다(남은 만큼만 진하게)');
    ok(/학교 확인 완료/.test(wtext) && /\+30/.test(wtext), '토큰 받는 방법과 최근 내역이 보인다');
    ok(!/토큰 구매|원\b/.test(wtext) || !/pack/.test(wtext), '묶음이 꺼져 있으면 사는 단추가 없다');
    ok(!/차단한 사람/.test(wtext), '🔴 지갑 전체 화면에 「차단한 사람」이 없다(지갑과 상관없다 — 지갑 시트 맨 밑 작은 줄이 임시 자리 · S8 · D5)');
    eq(await page.innerText('#sc-purse'), '토큰 30', '머리줄에 토큰 수가 보인다');
    ok(!(await page.$('[data-sc="buy-ticket"]')) && !(await page.$('[data-sc="weekly"]')) && !/티켓/.test(wtext), '🔴 지갑에 티켓을 사거나 받아 두는 단추가 없다(값은 글마다 올린 사람이 정한다 — 2026-12-04)');
    await page.click('[data-sc="claim-open"]');
    await page.waitForTimeout(300);
    await page.fill('#sc-ctitle', '표본 공모전 대상');
    await page.setInputFiles('#sc-cfile', { name: 'IMG_주민등록.png', mimeType: 'image/png', buffer: PNG });
    await page.click('[data-sc="claim-send"]');
    await page.waitForTimeout(1200);
    const up = received.filter((r) => r.path.startsWith('/storage/v1/object/social-private/')).pop();
    ok(up && new RegExp(`^/storage/v1/object/social-private/claims/${UID}/\\d+\\.jpg$`).test(up.path) && up.type === 'image/jpeg' && up.auth === 'Bearer ' + TOKEN,
      '🔴 사진은 내 폴더(claims/<내 번호>/)로만 · 다시 그린 JPEG 로 · 원래 파일 이름은 안 나간다', up && [up.path, up.type]);
    const cs = lastRpc('claim_submit');
    ok(cs && cs.body.p_kind === 'win_proof' && cs.body.p_title === '표본 공모전 대상' && cs.body.p_path === up.path.replace('/storage/v1/object/social-private/', ''), '합격 인증 — 올린 사진 주소와 함께 신청된다', cs && cs.body);

    /* 신청이 안 되면 올린 사진을 남기지 않는다 · 서버가 준 details(실패한 행)는 화면에 옮기지 않는다 */
    await page.click('[data-sc="claim-open"]');
    await page.waitForTimeout(300);
    await page.fill('#sc-ctitle', '표본 공모전 대상');
    await page.setInputFiles('#sc-cfile', { name: 'again.png', mimeType: 'image/png', buffer: PNG });
    st.fail = 'claim_submit';
    await page.click('[data-sc="claim-send"]');
    await page.waitForTimeout(1200);
    const ups = received.filter((r) => r.path.startsWith('/storage/v1/object/social-private/claims/'));
    const lastUp = ups.filter((r) => r.method === 'POST').pop(), lastDel = ups.filter((r) => r.method === 'DELETE').pop();
    ok(lastUp && lastDel && lastDel.path === lastUp.path, '🔴 신청이 거절되면 방금 올린 사진을 지운다(행 없는 사진이 서버에 남던 것 — 리뷰 8번)', [lastUp && lastUp.path, lastDel && lastDel.path]);
    const errText = await page.innerText('#sc-cerr');
    ok(/이미 낸 인증이에요/.test(errText) && !errText.includes(RRN) && !/Failing row/.test(errText), '서버가 준 details 는 화면에 옮기지 않는다 — 쉬운 말만 보인다', errText);
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);
    {
      /* 지갑 전체에서 ‹ — 온 곳(지갑 시트)으로: 시트가 다시 뜨고 초점은 「지갑 전체」 단추로(S13 · S14) */
      await page.click('#screen-cwallet .sub-back');
      await page.waitForTimeout(800);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.querySelector('#detail-sheet [data-sc-wallet]'),
        !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="wallet-all"]')]), ['community', true, true, true],
        '🔴 지갑 전체에서 ‹ 로 돌아오면 온 곳 — 지갑 시트가 다시 뜨고 초점은 「지갑 전체」로');
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
    }
    {
      /* 못 받은 것은 못 받았다고(S9 — 빈 것과 다른 얼굴) — 지갑 시트(지갑을 못 받음) · 지갑 전체의 최근 내역 · 둘 다 다시 불러오기가 그 자리만 다시 받는다 */
      st.fail = 'wallet_me';
      await page.evaluate(() => { sc.wallet = null; scWalletSheet(); });
      await page.waitForTimeout(600);
      const wFail = await sheetText(page);
      if (await page.$('#detail-sheet [data-sc="wallet-retry"]')) await page.click('#detail-sheet [data-sc="wallet-retry"]');
      await page.waitForTimeout(700);
      const wOk = await page.evaluate(() => [!!document.querySelector('#detail-sheet.show [data-sc-wallet]'), (document.getElementById('sc-purse') || {}).textContent]);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      st.failView = 'token_ledger';
      await page.evaluate(() => scWalletOpen(null));
      await page.waitForTimeout(800);
      const lFail = await page.innerText('#sc-ledger').catch(() => '');
      if (await page.$('#sc-ledger [data-sc="retry"]')) await page.click('#sc-ledger [data-sc="retry"]');
      await page.waitForTimeout(800);
      const lOk = await page.innerText('#sc-ledger').catch(() => '');
      await page.click('#screen-cwallet .sub-back');
      await page.waitForTimeout(500);
      eq([/문제가 생겼어요/.test(wFail) && /다시 불러오기/.test(wFail), wOk, /문제가 생겼어요/.test(lFail) && /다시 불러오기/.test(lFail) && !/아직 내역이 없어요/.test(lFail), /학교 확인 완료/.test(lOk), await page.evaluate(() => currentScreen)],
        [true, [true, '토큰 30'], true, true, 'community'], '🔴 지갑을 못 받으면 지갑 시트에 까닭 + 다시 불러오기(누르면 그 시트가 채워진다) · 지갑 전체의 최근 내역도 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기');
    }

    await ctx.close();
});

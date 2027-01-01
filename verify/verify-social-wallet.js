/* 커뮤니티 화면 검사 — [8] 지갑  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [8] 지갑 — (R2) 탭이 아니라 머리줄 알약 → 그 자리 지갑 시트(W11 — 닫아도 탭·목록 그대로) → 「지갑 전체」 #screen-cwallet · 티켓 · 사진은 다시 그려 내 폴더로만 ·
         (R8 검토) 지갑 시트와 지갑 전체의 묶음 이름이 같다(「이번 주 무료」 · 「토큰 받는 법」)
     (재설계 R8 · 지갑 P0 — synthesis 4-5 · 6절 8번)
     [8-1] 잔액 카드(W01) — 누르는 알약 「맡긴 토큰 3 ›」·「맡긴 신청 1 ›」·「확인 중 1 ›」 · 없으면 숫자만 · 알약 누르는 자리 44px · 결제가 켜진 날 「충전」 하나(꾸러미는 카드 밖 · 주문 0건)
     [8-2] 맡긴 토큰 시트(W02) — 어디에 얼마 · 언제 돌아오나 · 요청 셋 · 「거두기」·「물리기」 두 번 · 그 줄이 빠지고 초점은 다음 줄/제목 · 돌아온 만큼만 말한다 · 줄 → 그 글 → ‹ = 이 시트(그 줄로 초점) · 빈 꼴 · 못 받음 · 같은 글의 영입 제안 둘(생긴 때로 잇는다) ·
         (R8 검토) 머리 구석 「토큰 3」(줄 수 「3개」 아님) · 단추 있는 줄은 › 없이 · 지원은 생긴 때가 어긋나도 그 지원과 · 짝이 빠진 영입 제안은 꼬리표·값만(다른 제안을 거두지 않는다)
     [8-3] 내역 한 줄(W03) — 날짜 칸(그날 첫 줄에만) · 「무엇 · 어느 글」(20자 말줄임) · 맡김의 끝 상태 · 무료 맡김 0 줄 · 갈 곳 있는 줄만 › · 제목은 창마다 한 번 · 줄 → 그 자리 → ‹ = 그 줄 · 늦은 내역
     [8-4] 받는 법(W05) — 누르면 그 일 · 「하루 n번 · 오늘 m번」·「오늘 다 받았어요」·「받았어요」 · 길 없는 규칙·새 규칙 숨김 · 넓은 단추 없음 · 초대 적기는 14일 안 작은 글자 단추
     [8-5] 올린 인증·제보(W06) — 「확인 중 n ›」 → 상태 줄(확인 중 · 들어왔어요 · 반려 · 까닭) · 빈 꼴 · 못 받음
     [8-6] 320px — 내역 줄 · 맡긴 줄이 넘치지 않는다 · 지갑 전체에서 연 시트로 맡긴 토큰을 다 거두면 카드가 고쳐지고 초점은 화면 머리(BODY 아님)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[7] 을 마친 학생(FILL.verified·board·gating·chat) — 로그인한 채 켜고 커뮤니티를 연다(팀 모집 탭으로 가는 것은 [8] 첫머리가 한다).
   🔴 지갑의 새 검사(R8 · W-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-wallet.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, TOKEN, RRN, HOSTILE, received, st, rpcs, lastRpc, now, ago, inH, dayAt, PNG, swipeDown, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 지갑', fill: ['verified', 'board', 'gating', 'chat'], minSent: 10 }, async ({ onPort, newPage, settle, tab, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    console.log('\n[8] 지갑');
    let sheetHeads = null;   // 지갑 시트의 묶음 머리 글자 — 지갑 전체와 같은 이름인지 아래에서 견준다(R8 검토 ③)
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
      sheetHeads = await page.$$eval('#detail-sheet [data-sc-wallet] .sc-h', (els) => els.map((e) => e.textContent.trim()));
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
    ok(/30\s*토큰/.test(wtext.replace(/\n/g, ' ')) && /이번 주 무료/.test(wtext) && /팀 지원\s*(?:월요일 0시에 다시|\d+시간 뒤 다시)\s*0번 남음/.test(wtext.replace(/\n+/g, ' ')) && !/매주/.test(wtext),
      '잔액과 이번 주 무료 횟수(종류마다 · 남은 횟수)가 보인다 · (R10 · W12) 다 쓴 줄엔 다시 생기는 때(「월요일 0시에 다시」 — 하루 안이면 「n시간 뒤 다시」) · 「매주 n번」은 없다', wtext.slice(0, 300));
    /* (R8 검토 ③) 같은 묶음은 지갑 시트와 지갑 전체에서 같은 이름이다 — 지갑 전체만 「이번 주 무료 신청」이었다(묶음에 신청이 아닌 「과팅 글 열기」도 든다 · 사양 W11·W15 「이번 주 무료」).
       묶음 머리 글자를 통째로 견준다(옛 정규식 /이번 주 무료 신청/ 보다 엄격하다 — 한쪽만 바꾸면 빨갛다) */
    eq([sheetHeads, await page.$$eval('#cwallet-body > h3.sc-h', (els) => els.map((e) => e.textContent.trim()))], [['이번 주 무료', '토큰 받는 법'], ['이번 주 무료', '토큰 받는 법', '내역']],
      '🔴 (W11 · W15 · R8 검토) 지갑 시트와 지갑 전체의 묶음 이름이 같다 — 「이번 주 무료」 · 「토큰 받는 법」(지갑 전체는 그 밑에 「내역」 — R9b W04: 칩 · 더 보기로 지난 내역까지라 「최근」을 뗐다)');
    eq(await page.$$eval('#cwallet-body .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 무료 횟수가 점으로도 보인다(남은 만큼만 진하게)');
    ok(/학교 확인 완료/.test(wtext) && /\+30/.test(wtext), '토큰 받는 방법과 최근 내역이 보인다');
    ok(!/토큰 구매|원\b/.test(wtext) || !/pack/.test(wtext), '묶음이 꺼져 있으면 사는 단추가 없다');
    ok(!/차단한 사람/.test(wtext), '🔴 지갑 전체 화면에 「차단한 사람」이 없다(지갑과 상관없다 — 지갑 시트 맨 밑 작은 줄이 임시 자리 · S8 · D5)');
    eq(await page.innerText('#sc-purse'), '토큰 30', '머리줄에 토큰 수가 보인다');
    ok(!(await page.$('[data-sc="buy-ticket"]')) && !(await page.$('[data-sc="weekly"]')) && !/티켓/.test(wtext), '🔴 지갑에 티켓을 사거나 받아 두는 단추가 없다(값은 글마다 올린 사람이 정한다 — 2026-12-04)');
    /* (R8 · W05) 넓은 외곽선 단추 「인증·제보 올리기」·「나를 초대한 친구 적기」는 받는 법 줄에 흡수됐다 — 「합격 인증」 줄 → 그 종류가 골라진 인증 시트 */
    eq(await page.evaluate(() => [document.querySelectorAll('#cwallet-body .sc-wide[data-sc="claim-open"], #cwallet-body .sc-wide[data-sc="invite-open"]').length,
      !!document.querySelector('#cwallet-body [data-sc="earn"][data-key="win.proof"]')]), [0, true], '🔴 (W05) 지갑 전체에 넓은 단추(인증·제보 올리기 · 초대한 친구 적기)가 없다 — 받는 법 줄이 그 일로 간다');
    await page.click('#cwallet-body [data-sc="earn"][data-key="win.proof"]');
    await page.waitForTimeout(300);
    eq(await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#sc-ckind .chip.active') || {}).dataset || {}).v || null, !!document.querySelector('#detail-sheet [data-sc="back"]')]),
      ['인증·제보 올리기', 'win_proof', false], '… 지갑 전체의 「합격 인증」 줄 → 합격 인증이 골라진 시트(화면 위 시트라 「돌아가기」 없음 · 닫으면 화면 그대로)');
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
    await page.click('#cwallet-body [data-sc="earn"][data-key="win.proof"]');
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

    /* ───────────── 지갑 P0 (재설계 R8 · synthesis 4-5 W01·W02·W03·W05·W06 · 6절 8번) ─────────────
       🔴 돈: 결제(묶음 사기)는 꺼 둔 채다 — 결제가 켜진 날의 모양은 가짜 설정(socialPayConfigured)·가짜 서버로만 보고 꾸러미(결제로 가는 단추)는 누르지 않는다 */
    const closeIt = async () => { await page.evaluate(() => { if (document.getElementById('detail-sheet').classList.contains('show')) closeSheet(); }); await page.waitForTimeout(350); };
    const toCommunity = async () => {
      await closeIt();
      if (await page.evaluate(() => currentScreen !== 'community')) { await page.click('.nav-item[data-nav="community"]'); await page.waitForTimeout(700); }
    };
    const openWallet = async () => { await toCommunity(); await page.click('#sc-purse'); await page.waitForTimeout(700); };
    /* 아이폰처럼 누른 단추에 초점이 안 가는 누름(스크립트 click) — ‹ 로 돌아온 뒤 초점은 넘긴 단추(from)로 찾는다 */
    const tapJs = (sel) => page.evaluate((q) => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector(q).click(); }, sel);
    const toastText = () => page.evaluate(() => ((document.getElementById('toast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    const clip = (s, n) => { const a = Array.from(String(s)); return a.length > n ? a.slice(0, n).join('') + '…' : a.join(''); };   // social.js scClip 과 같은 셈(내역 글 제목 20자)

    console.log('\n[8-1] 잔액 카드 — 누르는 알약(맡긴 토큰 · 확인 중) · 「충전」 (W01)');
    {
      const pills = () => page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet.show [data-sc-balance] button')).map((b) => [b.tagName, b.dataset.sc, b.textContent.replace(/\s+/g, ' ').trim()]));
      st.wallet = { held: 2, held_tokens: 3, claims_pending: 1 };
      await openWallet();
      const both = await pills();
      const hit = await page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet [data-sc-balance] .sc-pill')).map((b) => {
        const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after');
        return Math.round(r.height - parseFloat(a.top) - parseFloat(a.bottom));
      }));
      st.wallet = { held: 1, held_tokens: 0 };
      await openWallet();
      const freeOnly = await pills();
      st.wallet = {};
      await openWallet();
      const none = await pills();
      eq([both, freeOnly, none], [[['BUTTON', 'holds-open', '맡긴 토큰 3 ›'], ['BUTTON', 'claims-open', '확인 중 1 ›']], [['BUTTON', 'holds-open', '맡긴 신청 1 ›']], []],
        '🔴 (W01) 잔액 밑 누르는 알약 — 「맡긴 토큰 3 ›」·「확인 중 1 ›」 · 무료 횟수로만 맡겼으면 「맡긴 신청 1 ›」 · 맡긴 것·확인 중이 없으면 알약 없이 숫자만(전에는 누를 수 없는 문장 한 줄)');
      ok(hit.length === 2 && hit.every((h) => h >= 44), '… 알약의 누르는 자리는 44px 이상(작은 글자 · 보이지 않는 덧판)', hit);
      /* 결제가 켜진 날(포트원 값 · 켜진 묶음 셋) */
      st.wallet = { packs: [{ key: 'pack_s', tokens: 30, price_krw: 3000, label: '토큰 30개' }, { key: 'pack_m', tokens: 55, price_krw: 5000, label: '토큰 55개' }, { key: 'pack_l', tokens: 120, price_krw: 10000, label: '토큰 120개' }] };
      await page.evaluate(() => { window.__payWas = window.socialPayConfigured; window.socialPayConfigured = () => true; });
      await openWallet();
      const inCard = await page.evaluate(() => [document.querySelectorAll('#detail-sheet [data-sc-balance] [data-sc="buy-pack"], #detail-sheet [data-sc-balance] [data-sc="pack-pick"]').length,
        Array.from(document.querySelectorAll('#detail-sheet [data-sc-balance] [data-sc="wallet-pay"]')).map((b) => b.textContent.trim())]);
      /* (재설계 R9b · W14) 「충전」 → 충전 시트 — 꾸러미 셋(「토큰 30개」 / 「개당 100원」 · 오른쪽 값) · 고르기 전 바닥 단추는 꺼진 꼴 「결제」 · 지갑 시트에서 왔으니 「돌아가기」 */
      await tapJs('#detail-sheet [data-sc="wallet-pay"]');
      await page.waitForTimeout(600);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-now') || {}).textContent || '').trim(),
        Array.from(document.querySelectorAll('#detail-sheet .sc-pack')).map((b) => [b.querySelector('.sc-row-main b').textContent, (b.querySelector('.sc-row-main small') || {}).textContent || '', b.querySelector('.sc-pack-won').textContent, b.getAttribute('aria-pressed')]),
        (() => { const b = document.getElementById('sc-pack-buy'); return [b.textContent.trim(), b.getAttribute('aria-disabled')]; })(), !!document.querySelector('#detail-sheet [data-sc="back"]'),
        document.querySelectorAll('#cwallet-body .sc-packs, #detail-sheet [data-sc="buy-pack"]').length, currentScreen]);
      /* 꺼진 「결제」를 누르면 — 요청 없이 보이는 까닭 줄 + 낭독기 · 초점은 첫 꾸러미(R5 검토 ②) */
      await page.click('#sc-pack-buy', { force: true });
      await page.waitForTimeout(300);
      const need = await page.evaluate(() => [!document.getElementById('sc-pack-need').hidden, document.getElementById('sc-pack-need').textContent, !!document.activeElement && document.activeElement.matches('#sc-packs .sc-pack[data-key="pack_s"]'),
        (document.getElementById('sc-live') || {}).textContent]);
      /* 고르면 — 그 줄만 눌린 꼴(동그라미) · 바닥 단추가 「토큰 55개 · 5,000원 결제」(켜짐) · 까닭 줄은 숨고 · 초점은 고른 줄에 남는다(시트를 다시 그리지 않는다) */
      await page.click('#sc-packs .sc-pack[data-key="pack_m"]');
      await page.waitForTimeout(250);
      const picked = await page.evaluate(() => [Array.from(document.querySelectorAll('#sc-packs .sc-pack')).map((b) => b.getAttribute('aria-pressed')), (() => { const b = document.getElementById('sc-pack-buy'); return [b.textContent.trim(), b.getAttribute('aria-disabled'), b.dataset.key]; })(),
        document.getElementById('sc-pack-need').hidden, !!document.activeElement && document.activeElement.matches('#sc-packs .sc-pack[data-key="pack_m"]'),
        getComputedStyle(document.querySelector('#sc-packs .sc-pack[data-key="pack_m"]'), '::after').borderTopWidth !== getComputedStyle(document.querySelector('#sc-packs .sc-pack[data-key="pack_s"]'), '::after').borderTopWidth]);
      await page.click('#detail-sheet [data-sc="back"]');
      await page.waitForTimeout(500);
      const backTo = await page.evaluate(() => !!document.querySelector('#detail-sheet.show [data-sc-wallet]'));
      /* 성인 확인 전이면 충전 시트가 아니라 성인 확인 시트(지금 그대로 · 돌아올 곳은 지갑) */
      st.member = Object.assign({}, st.member, { adult: false });
      await page.evaluate(async () => { await scLoadMe(); });
      await tapJs('#detail-sheet [data-sc="wallet-pay"]');
      await page.waitForTimeout(500);
      const adult = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), document.querySelectorAll('#detail-sheet .sc-pack').length]);
      st.member = Object.assign({}, st.member, { adult: true });
      await page.evaluate(async () => { await scLoadMe(); });
      await closeIt();
      eq([inCard, sheet, need, picked, backTo, adult, rpcs('order_create').length],
        [[0, ['충전']], ['충전', '지금 30', [['토큰 30개', '개당 100원', '3,000원', 'false'], ['토큰 55개', '개당 약 91원', '5,000원', 'false'], ['토큰 120개', '개당 약 83원', '10,000원', 'false']], ['결제', 'true'], true, 0, 'community'],
          [true, '꾸러미를 골라 주세요', true, '꾸러미를 골라 주세요'], [['false', 'true', 'false'], ['토큰 55개 · 5,000원 결제', null, 'pack_m'], true, true, true], true, ['성인 확인', 0], 0],
        '🔴 (W01 · W14 · 결제가 켜진 날) 카드 안에는 「충전」 하나 → 충전 시트(지갑 화면의 꾸러미 묶음은 없앴다) — 꾸러미 셋 「토큰 30개」/「개당 100원」(나누어떨어지지 않으면 「개당 약 91원」) · 오른쪽 「3,000원」 · 고르기 전 「결제」는 꺼진 꼴(누르면 요청 없이 「꾸러미를 골라 주세요」 + 낭독기 · 첫 꾸러미로 초점) · 고르면 「토큰 55개 · 5,000원 결제」 · 「돌아가기」는 지갑 시트 · 성인 확인 전이면 성인 확인 시트 · 🔴 이 검사는 주문을 만들지 않는다(order_create 0건)',
        [sheet, need, picked]);
      /* (W14 · W07) 모자랄 때의 「충전」 — 그 시트(지원 시트)를 닫지 않고 충전 시트로 갈아 끼운다 · 「돌아가기」가 그 시트로 · 하던 곳(그 모집 글 화면)을 적어 둔다 */
      st.free = 1;
      await page.evaluate(async () => { await scLoadWallet(); tmOpenPost(31, null); });
      await page.waitForTimeout(1100);
      await page.click('#cteam-foot [data-tm="apply"]');
      await page.waitForTimeout(500);
      const shortPay = await page.evaluate(() => (document.querySelector('#detail-sheet .sc-short [data-sc="short-pay"]') || {}).textContent || '');
      if (shortPay) await page.click('#detail-sheet .sc-short [data-sc="short-pay"]');
      await page.waitForTimeout(500);
      const fromShort = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), !!document.querySelector('#detail-sheet [data-sc="back"]'), sc.charge && sc.charge.resume]);
      if (fromShort[1]) await page.click('#detail-sheet [data-sc="back"]');
      await page.waitForTimeout(500);
      const backShort = await page.evaluate(() => [!!document.querySelector('#detail-sheet.show [data-tm="apply-send"]'), !!document.querySelector('#detail-sheet .sc-short')]);
      await closeIt();
      st.free = 30;
      await page.evaluate(() => scLoadWallet());
      eq([shortPay, fromShort, backShort, rpcs('order_create').length], ['충전', ['충전', true, 'team:31'], [true, true], 0],
        '🔴 (W14 · W07) 모자랄 때 지원 시트의 「충전」 → 충전 시트(그 자리 · 하던 곳은 그 모집 글 「team:31」) · 「돌아가기」는 그 지원 시트(모자람 줄 그대로) · 주문 0건');
      /* (W14) 결제 창에서 돌아오면(#community/wallet) 하던 곳 — 충전을 연 모집 글 화면을 연다(sessionStorage sc:resume · 한 번) · 적어 둔 것이 없으면 지갑 시트(옛 길) */
      /* 결제 창의 「앱으로 돌아가기」(index.html#community/wallet)와 같게 — 주소 끝을 바꾸고 다시 연다(sessionStorage 는 같은 탭이라 남는다) */
      const backFromPay = () => page.evaluate(() => history.replaceState(null, '', location.pathname + '#community/wallet')).then(() => page.reload({ waitUntil: 'domcontentloaded' }));
      await page.evaluate(() => sessionStorage.setItem('sc:resume', JSON.stringify({ k: 'team:31', at: Date.now() })));
      await backFromPay();
      await settle(page);
      await page.waitForTimeout(1200);
      const resumed = await page.evaluate(() => [currentScreen, sc.page.cteam ? sc.page.cteam.key : null, document.getElementById('detail-sheet').classList.contains('show'), sessionStorage.getItem('sc:resume')]);
      if (resumed[0] === 'cteam') { await page.click('#screen-cteam .sub-back'); await page.waitForTimeout(600); }
      await backFromPay();
      await settle(page);
      await page.waitForTimeout(1200);
      const plain = await page.evaluate(() => [currentScreen, !!document.querySelector('#detail-sheet.show [data-sc-wallet]')]);
      await closeIt();
      st.wallet = {};   // 다시 연 문서는 결제 꺼짐 그대로(가짜로 켠 것은 앞 문서에만 있었다)
      eq([resumed, plain], [['cteam', 'team:31', false, null], ['community', true]],
        '🔴 (W14) 결제에서 돌아오면 하던 곳 — 충전을 연 모집 글 화면(적어 둔 것은 한 번 쓰고 지운다) · 적어 둔 것이 없으면 커뮤니티 + 지갑 시트', [resumed, plain]);
    }

    console.log('\n[8-2] 맡긴 토큰 시트 — 어디에 얼마 · 언제 돌아오나 · 그 글로 · 거두기·물리기 (W02)');
    {
      st.applied = { message: '디자인 해요', role: '디자인', expires: inH(30) };   // 모집 글 31 에 보낸 지원 82(기다림 · 토큰 3 · 생긴 때 = 맡긴 때)
      st.gt61 = { my_status: 'applied', my_side: 'guest', my_seat: 79 };          // 과팅 글 61 에 낸 신청(자리 79 · 무료 1번)
      st.freeLeft.gating_join = 0;
      st.holds = [
        { id: 501, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'held', created_at: now },
        { id: 502, kind: 'gating_join', ref_type: 'gating_post', ref_id: 61, price: 4, d_paid: 0, d_free: 0, free_week: '2026-52', status: 'held', created_at: now },
      ];
      st.wallet = {};
      await openWallet();
      const q0 = received.length;
      await page.click('#detail-sheet [data-sc="holds-open"]');
      await page.waitForTimeout(1000);
      const rowsOf = () => page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet .sc-hold')).map((r) => {
        const go = r.querySelector('[data-sc="hold-go"]'), act = r.querySelector('[data-sc="hold-act"]');
        return { go: go ? go.dataset.hold : null, tag: (r.querySelector('.sc-tag') || {}).textContent || '', title: (r.querySelector('.sc-hold-top b') || {}).textContent || '',
          line: (r.querySelector('small') || {}).textContent || '', act: act ? act.textContent : null, desc: act ? act.getAttribute('aria-describedby') : null,
          chev: !!(go && go.querySelector('.sc-go')) };   // 줄로 가는 › 를 달았나(R8 검토 ② — 거두기·물리기가 있는 줄은 › 없이)
      }));
      const headOf = () => page.evaluate(() => [((document.querySelector('#detail-sheet .sc-sheet-head .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-sheet-head .sc-now') || {}).textContent || '').trim()]);
      const view = [await headOf(), await page.evaluate(() => !!document.querySelector('#detail-sheet [data-sc="back"]')), await page.evaluate(() => !!window.__xss)];
      const rows = await rowsOf();
      const asked = received.slice(q0).filter((r) => /^\/rest\/v1\/(ticket_holds|team_offers_v|gating_posts_v)$/.test(r.path)).map((r) => r.path.slice(9)).sort();
      /* 머리 구석은 「토큰 3」 — 맡긴 토큰의 합이다(줄은 둘 · 하나는 무료). 「3개」로 쓰면 줄 수로 읽혔다(R8 검토 ① · 잔액 카드 알약 「맡긴 토큰 3」과 같은 셈) */
      eq([view, rows.length, asked], [[['맡긴 토큰', '토큰 3'], true, false], 2, ['gating_posts_v', 'team_offers_v', 'ticket_holds']],
        '🔴 (W02) 「맡긴 토큰 3 ›」 → 맡긴 토큰 시트 — 머리 「맡긴 토큰 · 토큰 3」(줄 수 「3개」가 아니다) · 줄 둘 · 지갑 시트에서 왔으니 「돌아가기」 · 요청 셋(맡긴 값 · 보낸 신청 · 내 과팅)');
      const [g, t] = rows;
      ok(g && g.go === 'gating:61' && g.tag === '과팅 참가' && g.title === '학팅 3:3 · 서울대학교' && /^무료 1번 맡김 · 안 되면 돌아와요 · \d{1,2}\.\d{2}까지$/.test(g.line) && g.act === '물리기' && g.chev === false,
        '… 과팅 참가 줄 — 「학팅 3:3 · 서울대학교」 / 「무료 1번 맡김 · 안 되면 돌아와요 · M.DD까지」 · 「물리기」(줄 안에 단추가 있으면 › 없이 — 「› 물리기」 한 덩어리로 읽혔다 · 「게시판 ›」 시트 꼴)', g);
      ok(t && t.go === 'team:31' && t.tag === '팀 지원' && t.title === `디자이너 구해요 ${HOSTILE}` && /^토큰 3 맡김 · \d{1,2}\.\d{2} \d{2}:\d{2}까지 답 없으면 돌아와요$/.test(t.line) && t.act === '거두기' && !!t.desc && t.chev === false,
        '… 팀 지원 줄 — 글 제목(남이 쓴 글자는 글자 그대로) / 「토큰 3 맡김 · 12.25 14:20까지 답 없으면 돌아와요」 · 「거두기」(낭독기에는 무엇을 거두는지 — 그 줄 제목 · › 없이)', t);
      /* 거두기 — 두 번(scArm) · 그 줄이 빠지고 · 알림은 지갑이 실제로 는 만큼 · 머리줄 숫자 · 초점은 남은 줄 */
      const c0 = rpcs('team_offer_cancel').length;
      await page.click('#detail-sheet [data-sc="hold-act"][data-k="cancel"]');
      await page.waitForTimeout(300);
      const armed = [await page.evaluate(() => (document.querySelector('#detail-sheet [data-sc="hold-act"][data-k="cancel"]') || {}).textContent), rpcs('team_offer_cancel').length - c0];
      await page.click('#detail-sheet [data-sc="hold-act"][data-k="cancel"]');
      await page.waitForTimeout(1600);
      const done1 = await page.evaluate(() => [document.querySelectorAll('#detail-sheet .sc-hold').length, ((document.querySelector('#detail-sheet .sc-sheet-head .sheet-title') || {}).textContent || '').trim() + '/' + ((document.querySelector('#detail-sheet .sc-sheet-head .sc-now') || {}).textContent || '').trim(),
        document.getElementById('sc-purse').textContent, !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-hold > [data-sc="hold-go"][data-hold="gating:61"]')]);
      const t1 = await toastText();
      eq([armed, rpcs('team_offer_cancel').length - c0, (lastRpc('team_offer_cancel') || { body: {} }).body.p_offer, done1, /신청을 거뒀어요/.test(t1) && /토큰 3개가 돌아왔어요/.test(t1)],
        [['한 번 더 누르면 거둬요', 0], 1, 82, [1, '맡긴 신청/1건', '토큰 33', true], true],
        '🔴 (W02) 「거두기」는 두 번 — 첫 누름은 글자만 바뀌고 요청 0 · 둘째에 team_offer_cancel 1건 → 그 줄이 빠지고 머리 「맡긴 신청 · 1건」 · 알림 「신청을 거뒀어요 · 토큰 3개가 돌아왔어요」 · 머리줄 「토큰 33」 · 초점은 남은 줄(BODY 아님)', t1);
      /* 물리기 — 무료 횟수로 맡긴 자리 · 다 거두면 빈 꼴 · 초점은 시트 제목 */
      const l0 = rpcs('gating_seat_leave').length;
      await page.click('#detail-sheet [data-sc="hold-act"][data-k="leave"]');
      await page.waitForTimeout(300);
      await page.click('#detail-sheet [data-sc="hold-act"][data-k="leave"]');
      await page.waitForTimeout(1600);
      const done2 = await page.evaluate(() => [document.querySelectorAll('#detail-sheet .sc-hold').length, ((document.querySelector('#detail-sheet .empty') || {}).textContent || '').trim(),
        !!document.activeElement && document.activeElement.matches('#detail-sheet .sheet-title')]);
      const t2 = await toastText();
      eq([rpcs('gating_seat_leave').length - l0, (lastRpc('gating_seat_leave') || { body: {} }).body.p_seat, done2, /자리를 물렸어요/.test(t2) && /무료 1번이 돌아왔어요/.test(t2)], [1, 79, [0, '맡긴 토큰이 없어요', true], true],
        '🔴 (W02) 「물리기」도 두 번 → gating_seat_leave(자리 79) · 다 거두면 「맡긴 토큰이 없어요」 · 초점은 시트 제목 · 알림 「자리를 물렸어요 · 무료 1번이 돌아왔어요」', t2);
      await page.click('#detail-sheet [data-sc="back"]');
      await page.waitForTimeout(700);
      eq(await page.evaluate(() => [!!document.querySelector('#detail-sheet.show [data-sc-wallet]'), document.querySelectorAll('#detail-sheet [data-sc-balance] [data-sc="holds-open"]').length]), [true, 0],
        '… 「돌아가기」 → 지갑 시트(맡긴 것이 없으니 「맡긴 토큰」 알약도 없다)');
      /* 줄 → 그 글 화면 → ‹ = 이 시트가 다시 뜨고 초점은 누른 줄(마지막으로 받은 것을 바로 그린다).
         (R8 검토) 이 맡긴 값은 일부러 생긴 때를 지원(82 · now)과 다르게 둔다 — 지원은 글마다 기다리는 것 하나라(서버 team_offers_one_waiting) 같은 때가 아니어도 그 지원과 잇는다
         (첫 후보로 물러나기는 지원만 · 영입 제안은 같은 때만 — 아래 「짝이 빠진 영입 제안」) */
      st.applied = { message: '디자인 해요', role: '디자인', expires: inH(30) };
      st.holds = [{ id: 503, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'held', created_at: ago(1) }];
      await openWallet();
      await page.click('#detail-sheet [data-sc="holds-open"]');
      await page.waitForTimeout(900);
      eq(await page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet [data-sc="hold-act"]')).map((b) => [b.dataset.k, Number(b.dataset.id)])), [['cancel', 82]],
        '🔴 (W02 · R8 검토) 지원은 생긴 때가 어긋나도 그 글에 보낸 기다리는 지원(하나뿐)과 잇는다 — 「거두기」는 그 지원(82)');
      await tapJs('#detail-sheet [data-sc="hold-go"][data-hold="team:31"]');
      await page.waitForTimeout(1000);
      const inPost = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show')]);
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(1000);
      eq([inPost, await page.evaluate(() => [currentScreen, !!document.querySelector('#detail-sheet.show .sc-holds'), !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="hold-go"][data-hold="team:31"]')])],
        [['cteam', false], ['community', true, true]], '🔴 (W02) 맡긴 줄 → 그 모집 글 화면(시트는 내려간다) · ‹ 로 돌아오면 맡긴 토큰 시트가 다시 뜨고 초점은 누른 줄');
      /* 못 받으면 까닭 + 다시 불러오기 */
      st.failView = 'ticket_holds';
      await page.evaluate(() => { sc.holdsLast = null; scHoldsOpen(null); });
      await page.waitForTimeout(800);
      const fail = await page.evaluate(() => [((document.querySelector('#detail-sheet [role="alert"]') || {}).textContent || ''), !!document.querySelector('#detail-sheet [data-sc="holds-retry"]')]);
      if (fail[1]) await page.click('#detail-sheet [data-sc="holds-retry"]');
      await page.waitForTimeout(900);
      const again = await page.evaluate(() => document.querySelectorAll('#detail-sheet .sc-hold').length);
      eq([/문제가 생겼어요/.test(fail[0]) && /다시 불러오기/.test(fail[0]), fail[1], again], [true, true, 1], '🔴 (W02) 맡긴 값을 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기(누르면 그 시트가 채워진다)');
      await closeIt();
      /* 같은 글에서 두 사람에게 보낸 영입 제안 — 맡긴 값과 제안은 한 거래에서 생겨 생긴 때가 같다(SQL [5] 가 서버 쪽을 잰다) → 줄마다 그 제안의 기한 · 거두기는 그 제안.
         맡긴 값은 번호 내림차순이라 첫 줄(512)의 짝은 목록의 둘째 제안(92)이다 — 생긴 때로 잇지 않고 첫 후보를 집으면 기한·거두기가 서로 엇갈린다 */
      const keepApplied = st.applied;
      const tA = ago(120), tB = ago(30), eA = inH(10), eB = inH(60);
      const scoutOf = (id, at, exp, who) => ({ id, kind: 'scout', post_id: 33, post_title: '내 팀 글', activity_title: null, message: null, status: 'waiting', created_at: at, expires_at: exp, incoming: false,
        held_tokens: 0, held_free: false, other_nickname: who, other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0, role: null, ended_by: null, reason: null, answered_at: null });
      st.offers = [scoutOf(91, tA, eA, '가온'), scoutOf(92, tB, eB, '나리')];
      st.applied = null;
      st.holds = [
        { id: 512, kind: 'team_scout', ref_type: 'team_post', ref_id: 33, price: 1, d_paid: 0, d_free: 1, free_week: null, status: 'held', created_at: tB },
        { id: 511, kind: 'team_scout', ref_type: 'team_post', ref_id: 33, price: 2, d_paid: 0, d_free: 2, free_week: null, status: 'held', created_at: tA },
      ];
      await page.evaluate(() => { sc.holdsLast = null; scHoldsOpen(null); });
      await page.waitForTimeout(900);
      const scouts = (await rowsOf()).map((r) => [r.tag, r.line, r.act]);
      const scoutIds = await page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet [data-sc="hold-act"]')).map((b) => Number(b.dataset.id)));
      const scoutWant = await page.evaluate(([a, b]) => [['영입 제안', `토큰 1 맡김 · ${tmDate(b, true, true)}까지 답 없으면 돌아와요`, '거두기'], ['영입 제안', `토큰 2 맡김 · ${tmDate(a, true, true)}까지 답 없으면 돌아와요`, '거두기']], [eA, eB]);
      eq([scouts, scoutIds], [scoutWant, [92, 91]], '🔴 (W02) 같은 글에서 보낸 영입 제안 둘 — 줄마다 생긴 때가 같은 제안과 잇는다(그 제안의 기한 · 「거두기」는 그 제안)');
      /* (R8 검토) 짝이 목록에 없는 영입 제안 — 첫 줄(512)의 짝(92)은 그새 답을 받아 기다리는 신청이 아니다(신청 60개 창 밖이어도 같다).
         옛 판은 첫 후보(91)로 물러나 그 줄에 91 의 기한을 찍고 「거두기」가 91(다른 사람에게 보낸 제안)을 거뒀다 → 짝을 못 찾은 줄은 꼬리표 · 값만(기한 · 거두기 없음 · › 로 그 글) ·
         91 은 제 짝(511 — 같은 때)의 줄에만 */
      st.offers = [scoutOf(91, tA, eA, '가온'), Object.assign(scoutOf(92, tB, eB, '나리'), { status: 'accepted', answered_at: now })];
      await page.evaluate(() => { sc.holdsLast = null; scHoldsOpen(null); });
      await page.waitForTimeout(900);
      const lone = (await rowsOf()).map((r) => [r.go, r.tag, r.title, r.line, r.act, r.chev]);
      const loneIds = await page.evaluate(() => Array.from(document.querySelectorAll('#detail-sheet [data-sc="hold-act"]')).map((b) => Number(b.dataset.id)));
      const loneWant = await page.evaluate((a) => [['team:33', '영입 제안', '', '토큰 1 맡김', null, true],
        ['team:33', '영입 제안', '내 팀 글', `토큰 2 맡김 · ${tmDate(a, true, true)}까지 답 없으면 돌아와요`, '거두기', false]], eA);
      eq([lone, loneIds], [loneWant, [91]],
        '🔴 (W02 · R8 검토) 짝이 목록에 없는 영입 제안은 다른 제안과 짝짓지 않는다 — 그 줄은 꼬리표 · 값만(기한 · 「거두기」 없음 · › 로 그 글) · 「거두기」는 같은 때의 짝이 있는 줄에만(첫 후보로 물러나기는 지원만)');
      await closeIt();
      delete st.offers;
      st.applied = keepApplied;
    }

    console.log('\n[8-3] 내역 한 줄 — 날짜 칸 · 어느 글 · 맡김의 끝 상태 · 그 자리로 (W03)');
    let ledSeed = [];
    {
      const sch = await page.evaluate(() => { const s = (typeof allScholarships === 'function' ? allScholarships() : []).find((x) => x && x.id && x.name); return s ? { id: String(s.id), name: String(s.name) } : null; });
      st.wallet = { earn: [{ key: 'review.write', tokens: 15, per_day: 2, label: '합격 후기 작성' }, { key: 'post.best', tokens: 10, per_day: 1, label: '베스트 글' }, { key: 'answer.accepted', tokens: 3, per_day: 5, label: '채택된 답변' }] };
      st.holds = [
        { id: 501, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'returned', created_at: dayAt(-1, 9, 0) },
        { id: 504, kind: 'gating_join', ref_type: 'gating_post', ref_id: 61, price: 4, d_paid: 0, d_free: 4, free_week: null, status: 'held', created_at: dayAt(-1, 10, 0) },
        { id: 505, kind: 'gating_join', ref_type: 'gating_post', ref_id: 61, price: 4, d_paid: 0, d_free: 0, free_week: '2026-51', status: 'consumed', created_at: dayAt(-2, 11, 0) },
      ];
      ledSeed = [
        { id: 2, d_paid: 0, d_free: -3, reason: 'hold:team_apply', ref: 'team_post:31', idem: 'hold:501', created_at: dayAt(-1, 9, 0) },
        { id: 3, d_paid: 0, d_free: 3, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:501', created_at: dayAt(-1, 9, 30) },
        { id: 4, d_paid: 0, d_free: -4, reason: 'hold:gating_join', ref: 'gating_post:61', idem: 'hold:504', created_at: dayAt(-1, 10, 0) },
        { id: 5, d_paid: 0, d_free: -3, reason: 'spend:review.read', ref: '13', idem: null, created_at: dayAt(-1, 11, 0) },
        { id: 6, d_paid: 0, d_free: 10, reason: 'earn:post.best', ref: 'post:11', idem: 'e6', created_at: dayAt(-2, 20, 0) },
        { id: 7, d_paid: 0, d_free: -5, reason: 'spend:match.extra', ref: null, idem: null, created_at: dayAt(-2, 19, 0) },
        { id: 8, d_paid: 0, d_free: 3, reason: 'earn:answer.accepted', ref: 'comment:21', idem: 'e8', created_at: dayAt(-2, 18, 0) },
        { id: 9, d_paid: 0, d_free: 20, reason: 'earn:win.proof', ref: 'claim:9', idem: 'e9', created_at: dayAt(-3, 12, 0) },
        ...(sch ? [{ id: 10, d_paid: 0, d_free: -1, reason: 'spend:apply.prep', ref: sch.id, idem: null, created_at: dayAt(-3, 11, 0) }] : []),
        { id: 11, d_paid: 0, d_free: 5, reason: 'earn:map.review', ref: 'shop-1', idem: 'e11', created_at: dayAt(-3, 10, 0) },
        { id: 12, d_paid: 0, d_free: 15, reason: 'earn:review.write', ref: 'post:999', idem: 'e12', created_at: dayAt(-3, 9, 0) },   // 그 글은 이제 안 보인다(내려감 · 막은 사이) — 이름표만 · › 없음
      ];
      st.ledgerMore = ledSeed;
      ok(!!sch, '(준비) 앱 자료에 공고가 있다 — 「공고 신청 준비」 줄이 그 공고 이름을 앱 자료에서 찾는다', sch);
      await openWallet();
      const q0 = received.length;
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1500);
      /* 앱 규칙(social.js scLedDay) 그대로 — 올해가 아니면 「26.12.31」. 해가 바뀐 첫 사흘에 이 검사만 빨갛던 것을 고쳤다(2027-01-01 · 경보 #946) */
      const days = await page.evaluate(() => [0, -1, -2, -3].map((n) => { const d = new Date(); d.setDate(d.getDate() + n); const md = `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; return d.getFullYear() === new Date().getFullYear() ? md : `${String(d.getFullYear()).slice(2)}.${md}`; }));
      const got = await page.evaluate(() => Array.from(document.querySelectorAll('#sc-ledger .sc-led')).map((r) => {
        const day = r.querySelector('.sc-led-day');
        return [r.tagName, r.dataset.led || null, Array.from(day.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(), (day.querySelector('.sr-only') || {}).textContent || '',
          r.querySelector('.sc-row-main b').textContent, r.querySelector('.sc-row-main small').textContent, r.querySelector('.sc-row-num').textContent, !!r.querySelector('.sc-go')];
      }));
      const T = `디자이너 구해요 ${HOSTILE}`, P11 = `열람실 ${HOSTILE}`, G = '학팅 3:3 · 서울대학교';
      const want = [
        ['DIV', null, days[0], '', '학교 확인 완료', null, '+30', false],
        ['BUTTON', 'post:13', days[1], '', '합격 후기 열람 · 합격 후기 잠긴 글', '11:00', '−3', true],
        ['BUTTON', 'gating:61', '', days[1], `과팅 참가 · ${G}`, '10:00 · 기다리는 중', '−4', true],
        ['BUTTON', 'team:31', '', days[1], `팀 지원 · ${clip(T, 20)}`, '09:30 · 돌려받음', '+3', true],   // (R8 검토 ④) 돌려받은 줄도 맡김 줄과 같은 낱말 「돌려받음」 — 같은 일의 짝
        ['BUTTON', 'team:31', '', days[1], `팀 지원 · ${clip(T, 20)}`, '09:00 · 돌려받음', '−3', true],
        ['BUTTON', 'post:11', days[2], '', `베스트 글 · ${clip(P11, 20)}`, '20:00', '+10', true],
        ['DIV', null, '', days[2], '매칭 추가 신청', '19:00', '−5', false],
        ['DIV', null, '', days[2], '채택된 답변', '18:00', '+3', false],
        ['BUTTON', 'gating:61', '', days[2], `과팅 참가 · ${G}`, '11:00 · 쓰임', '무료 1번', true],
        ['BUTTON', 'claim', days[3], '', '합격 인증', '12:00', '+20', true],
        ...(sch ? [['BUTTON', `sch:${sch.id}`, '', days[3], `공고 신청 준비 · ${clip(sch.name, 20)}`, '11:00', '−1', true]] : []),
        ['DIV', null, '', days[3], '적립', '10:00', '+5', false],
        ['DIV', null, '', days[3], '합격 후기 작성', '09:00', '+15', false],
      ];
      eq(got.map((r) => r.slice(0, 5).concat(r[5] && /^\d{2}:\d{2}$/.test(r[5]) && !r[1] && r[4] === '학교 확인 완료' ? [null] : [r[5]], r.slice(6))), want,
        '🔴 (W03) 내역 한 줄 — 날짜 칸은 그날 첫 줄에만(나머지는 낭독기에만) · 「무엇 · 어느 글」(글 제목 20자 말줄임 · 남이 쓴 글자는 글자 그대로) · 「시각 · 끝 상태」(맡김 = 기다리는 중·쓰임·돌려받음 · 돌려받은 줄도 「돌려받음」 — 같은 일의 짝 두 줄이 한 낱말) · 무료로 맡긴 것도 0 줄(「무료 1번」) · 갈 곳 있는 줄만 단추 + ›(댓글·매칭 추가·길 없는 적립·안 보이는 글은 없음 — 이름표만)');
      ok(!(await page.evaluate(() => !!window.__xss)), '… 남이 쓴 글 제목의 태그가 화면에서 돌지 않는다(esc)');
      const asks = (v) => received.slice(q0).filter((r) => r.path === '/rest/v1/' + v && /(?:^|&)id=in\.\(/.test(r.query)).map((r) => ((r.query.match(/id=in\.\(([^)]*)\)/) || [])[1] || '').split(',').map(Number).sort((a, b) => a - b).join(','));
      eq([asks('cm_posts_v'), asks('team_posts_v'), asks('gating_posts_v'), asks('ticket_holds')], [['11,13,999'], ['31'], ['61'], ['501,504']],
        '🔴 (W03) 글 제목은 보이는 줄의 글을 모아 창마다 한 번(id=in.(…)) · 맡김의 끝 상태도 한 번(맡긴 값 표 · 자기 행)');
      /* 줄 → 그 자리 → ‹ = 지갑 전체(보던 자리) · 초점은 누른 줄 */
      await tapJs('#sc-ledger [data-led="post:13"]');
      await page.waitForTimeout(1000);
      const inPost = await page.evaluate(() => currentScreen);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(800);
      eq([inPost, await page.evaluate(() => [currentScreen, !!document.activeElement && document.activeElement.matches('#sc-ledger [data-led="post:13"]')])], ['cpost', ['cwallet', true]],
        '🔴 (W03) 내역 줄(합격 후기 열람) → 그 글 화면 · ‹ 로 돌아오면 지갑 전체 그대로(다시 그리지 않는다) · 초점은 누른 줄');
      await tapJs('#sc-ledger [data-led="claim"]');
      await page.waitForTimeout(800);
      eq(await page.evaluate(() => ((document.querySelector('#detail-sheet.show .sheet-title') || {}).textContent || '').trim()), '올린 인증·제보', '… 인증 적립 줄 → 올린 인증·제보 시트(W06)');
      await closeIt();
      if (sch) {
        await tapJs(`#sc-ledger [data-led="sch:${sch.id}"]`);
        await page.waitForTimeout(900);
        eq(await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), !document.querySelector('#detail-sheet .sc-sheet'), currentScreen]), [true, true, 'cwallet'],
          '… 공고 신청 준비 줄 → 그 공고 시트(지갑 전체 위에 · 닫으면 화면 그대로)');
        await closeIt();
      }
      /* 늦은 내역 — ① 내역을 받는 사이 그 화면 위에 글 화면을 얹었다 ‹ 로 돌아와도 내역이 채워져 있다(뼈대로 굳지 않는다 — 옛 판의 결함)
                    ② 다시 그린 뒤 늦게 온 옛 내역은 새 내역을 덮지 않는다(R5 검토 ③) */
      /* 🔴 그리기의 약속을 돌려주지 않는다(중괄호) — page.evaluate 는 돌려준 약속을 기다려서, 내역이 다 온 뒤에야 글 화면을 얹게 되어 이 검사가 헛돌았다(옛 가드로 되돌려도 초록 · R8 레드-그린에서 찾음).
         얹은 때에 내역이 아직 안 왔는지도 같이 센다(뼈대 · 글 화면) */
      st.delay.token_ledger = 1200;
      await page.evaluate(() => { scDrawWalletPage({}); });
      await page.waitForTimeout(150);
      await page.evaluate(() => { cmOpenPost(11, null); });
      await page.waitForTimeout(100);
      const covered = await page.evaluate(() => [currentScreen, !!document.querySelector('#sc-ledger[aria-busy="true"]')]);
      await page.waitForTimeout(1700);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(800);
      const filled = await page.evaluate(() => [currentScreen, document.querySelectorAll('#sc-ledger .sc-led').length, !!document.querySelector('#sc-ledger[aria-busy="true"]')]);
      /* ② 같은 주소를 두 번 물으면 브라우저가 둘째를 첫째 뒤에 줄 세운다(HTTP 캐시 잠금) — 그래서 늦는 쪽은 첫 그리기만 묻는 글 제목(글 13)으로 만든다:
            첫 그리기의 제목 물음(id=in.(13))이 1.5초 늦는 사이 장부가 바뀌어(글 11) 다시 그리면 · 둘째가 먼저 채우고 · 늦게 온 첫째는 그리지 않는다 */
      delete st.delay.token_ledger;
      st.ledgerMore = [{ id: 30, d_paid: 0, d_free: -3, reason: 'spend:review.read', ref: '13', idem: null, created_at: dayAt(-1, 11, 0) }];
      st.delay.cm_posts_v = 1500;
      await page.evaluate(() => { scDrawWalletPage({ quiet: true }); });
      await page.waitForTimeout(300);
      st.delay.cm_posts_v = 0;
      st.ledgerMore = [{ id: 31, d_paid: 0, d_free: -3, reason: 'spend:review.read', ref: '11', idem: null, created_at: dayAt(-1, 11, 0) }];
      await page.evaluate(() => { scDrawWalletPage({ quiet: true }); });
      await page.waitForTimeout(600);
      await page.evaluate(() => { const f = document.querySelector('#sc-ledger [data-led]'); if (f) f.__mark = 'second'; });
      await page.waitForTimeout(1600);
      const kept = await page.evaluate(() => { const f = document.querySelector('#sc-ledger [data-led]'); return f ? [f.__mark || null, f.dataset.led] : null; });
      delete st.delay.cm_posts_v;
      delete st.delay.token_ledger;
      st.ledgerMore = ledSeed;
      eq([covered, filled, kept], [['cpost', true], ['cwallet', want.length, false], ['second', 'post:11']],
        '🔴 (W03 · R5 검토 ③) 내역을 받는 사이 글 화면에 다녀와도 내역이 채워져 있다(뼈대로 굳지 않는다) · 다시 그린 뒤 늦게 온 옛 내역은 새 내역을 덮지 않는다');
      await toCommunity();
    }

    console.log('\n[8-4] 토큰 받는 법 — 누르면 그 일 · 오늘 얼마나 · 할 수 없는 줄은 숨김 (W05)');
    {
      st.holds = []; st.ledgerMore = [];
      st.wallet = {
        earn: [
          { key: 'review.write', tokens: 15, per_day: 2, label: '합격 후기 작성' },
          { key: 'link.tip', tokens: 10, per_day: 0, label: '새 공고·게시판 링크 제보 채택' },
          { key: 'post.best', tokens: 10, per_day: 1, label: '베스트 글' },
          { key: 'invite', tokens: 10, per_day: 0, label: '친구 초대' },
          { key: 'map.review_visit', tokens: 5, per_day: 3, label: '방문 인증 리뷰' },
          { key: 'welcome', tokens: 5, per_day: 0, label: '첫 로그인' },
          { key: 'answer.accepted', tokens: 3, per_day: 5, label: '채택된 답변' },
          { key: 'fix.report', tokens: 3, per_day: 0, label: '틀린 정보 알리기 확인' },
          { key: 'map.review', tokens: 2, per_day: 5, label: '가게 리뷰(별점+글)' },   // 길 없는 규칙 — 0014 뒤엔 서버가 안 보내지만 와도 줄이 없다
          { key: 'review.read_share', tokens: 1, per_day: 20, label: '내 후기가 열람됨' },
          { key: 'zz.new', tokens: 7, per_day: 0, label: '새 규칙' },              // 앱에 길이 없는 새 규칙 — 숨긴다(길이 생기면 SC_EARN_GO 에 한 줄)
        ],
        used: { 'answer.accepted': 5, 'review.read_share': 2, 'map.review_visit': 1 },
      };
      await openWallet();
      const top3 = await page.$$eval('#detail-sheet [data-sc="earn"]', (els) => els.map((e) => e.dataset.key));
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1200);
      const earnRows = await page.evaluate(() => {
        const h = Array.from(document.querySelectorAll('#cwallet-body h3.sc-h')).find((x) => x.textContent.trim() === '토큰 받는 법');
        const box = h && h.nextElementSibling;
        return box ? Array.from(box.children).map((r) => [r.dataset.key || null, r.tagName, (r.querySelector('small') || {}).textContent || '', r.querySelector('.sc-row-num').textContent,
          r.querySelector('.sc-row-num').classList.contains('done'), !!r.querySelector('.sc-go')]) : null;
      });
      eq(earnRows, [
        ['win.proof', 'BUTTON', '', '+20', false, true],
        ['review.write', 'BUTTON', '하루 2번까지', '+15', false, true],
        ['link.tip', 'BUTTON', '', '+10', false, true],
        ['post.best', 'BUTTON', '하루 1번까지', '+10', false, true],
        ['invite', 'BUTTON', '', '+10', false, true],
        ['map.review_visit', 'BUTTON', '하루 3번 · 오늘 1번', '+5', false, true],
        ['fix.report', 'BUTTON', '', '+3', false, true],
        ['review.read_share', 'DIV', '하루 20번 · 오늘 2번', '+1', false, false],
        ['answer.accepted', 'BUTTON', '오늘 다 받았어요', '+3', true, true],
        ['verify.done', 'DIV', '받았어요', '+30', true, false],
      ], '🔴 (W05) 받는 법 줄 — 지금 더 받을 수 있는 것(토큰 많은 순) → 오늘 다 받았어요 → 받았어요 · 「하루 n번 · 오늘 m번」(오늘 0번은 「하루 n번까지」) · 남이 해 주는 것·받았어요는 누르지 않는 줄 · 길 없는 규칙(가게 리뷰)·첫 로그인·새 규칙은 줄이 없다 · (R10 · W09) 친구 초대는 누르는 줄(초대 시트)');
      eq(top3, ['win.proof', 'review.write', 'link.tip'], '… 지갑 시트는 지금 할 수 있는 셋만(누를 길이 있고 오늘 더 받을 수 있는 것 · 값 큰 차례)');
      /* (R10 · W09) 「나를 초대한 친구 적기」(닉네임)는 없앴다 — 받는 쪽 길은 초대 시트 맨 밑 작은 글자 단추 「받은 코드 넣기」(학교 확인 뒤 14일 안) */
      const inviteSheet = async () => {
        await page.click('#cwallet-body [data-sc="earn"][data-key="invite"]');
        await page.waitForTimeout(700);
        const v = await page.evaluate(() => [((document.querySelector('#detail-sheet.show .sheet-title') || {}).textContent || '').trim(), document.querySelectorAll('#detail-sheet .sc-subact [data-sc="invite-enter"]').length]);
        await closeIt();
        return v;
      };
      const in14 = [await page.evaluate(() => document.querySelectorAll('#cwallet-body [data-sc="invite-open"]').length), await inviteSheet()];
      st.member = Object.assign({}, st.member, { verified_at: new Date(Date.now() - 20 * 86400000).toISOString() });
      await page.evaluate(async () => { await scLoadMe(); await scDrawWalletPage({ quiet: true }); });
      await page.waitForTimeout(600);
      const late = await inviteSheet();
      eq([in14, late], [[0, ['친구 초대', 1]], ['친구 초대', 0]],
        '🔴 (R10 · W09) 닉네임 적기 단추는 없다 · 「친구 초대」 줄 → 초대 시트 맨 밑 「받은 코드 넣기」(학교 확인 뒤 14일 안) · 14일이 지나면 그 단추는 없다(서버 invite_late — 할 수 없는 줄은 숨김 · 초대하는 길은 그대로)', [in14, late]);
      st.member = Object.assign({}, st.member, { verified_at: now });
      await page.evaluate(() => scLoadMe());
      /* 누르면 그 일 — 방문 인증 리뷰 → 영수증이 골라진 인증 시트 · 합격 후기 작성 → (합격 인증이 없으니) 합격 인증 올리기 시트 · 채택된 답변 → 게시판 탭 질문게시판 · 베스트 글 → 인기 */
      await page.click('#cwallet-body [data-sc="earn"][data-key="map.review_visit"]');
      await page.waitForTimeout(400);
      const receipt = await page.evaluate(() => ((document.querySelector('#sc-ckind .chip.active') || {}).dataset || {}).v || null);
      await closeIt();
      await page.click('#cwallet-body [data-sc="earn"][data-key="review.write"]');
      await page.waitForTimeout(800);
      const review = await page.evaluate(() => [((document.querySelector('#detail-sheet.show .sheet-title') || {}).textContent || '').trim(), !!document.querySelector('#detail-sheet [data-sc="claim-open"]')]);
      await closeIt();
      await tapJs('#cwallet-body [data-sc="earn"][data-key="answer.accepted"]');
      await page.waitForTimeout(1000);
      const qna = await page.evaluate(() => [currentScreen, sc.tab, String(cm.pick), ((document.querySelector('#cm-boards .chip.active') || {}).textContent || '').trim()]);
      eq([receipt, review, qna], ['receipt', ['합격 후기', true], ['community', 'board', '2', '질문게시판']],
        '🔴 (W05) 받는 법 줄을 누르면 그 일로 — 방문 인증 리뷰 → 영수증 인증 시트 · 합격 후기 작성 → 합격 인증부터(cmCompose 문턱) · 채택된 답변 → 게시판 탭 질문게시판');
      await openWallet();
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1000);
      await tapJs('#cwallet-body [data-sc="earn"][data-key="post.best"]');
      await page.waitForTimeout(1000);
      eq(await page.evaluate(() => [currentScreen, sc.tab, String(cm.pick)]), ['community', 'board', 'hot'], '… 베스트 글 → 게시판 탭 인기 목록');
      st.wallet = {};
    }

    console.log('\n[8-5] 올린 인증·제보 — 확인 중 · 들어왔어요 · 반려 · 까닭 (W06)');
    {
      st.wallet = { claims_pending: 1 };
      const CL = [
        { id: 11, kind: 'fix_report', title: '마감일이 달라요', status: 'pending', reason: null, tokens: 0, created_at: dayAt(0, 9, 0), reviewed_at: null },
        { id: 10, kind: 'link_tip', title: '새 장학 게시판', status: 'rejected', reason: `이미 있는 게시판이에요 ${HOSTILE}`, tokens: 0, created_at: dayAt(-2, 9, 0), reviewed_at: dayAt(-1, 9, 0) },
        { id: 9, kind: 'win_proof', title: '표본 장학 합격', status: 'approved', reason: null, tokens: 20, created_at: dayAt(-3, 9, 0), reviewed_at: dayAt(-3, 15, 0) },
      ];
      st.claims = CL;
      await openWallet();
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1000);
      await page.click('#cwallet-body [data-sc-balance] [data-sc="claims-open"]');
      await page.waitForTimeout(800);
      const cl = await page.evaluate(() => [((document.querySelector('#detail-sheet.show .sheet-title') || {}).textContent || '').trim(),
        Array.from(document.querySelectorAll('#detail-sheet .sc-rows .sc-row')).map((r) => [r.querySelector('.sc-tag').textContent, (r.querySelector('b') || {}).textContent || '', r.querySelector('small').textContent]),
        !!document.querySelector('#detail-sheet [data-sc="back"]'), !!window.__xss]);
      ok(cl[0] === '올린 인증·제보' && cl[1].length === 3 && cl[1][0][0] === '틀린 정보 알리기' && /^확인 중 · (?:\d{2}\.)?\d{1,2}\.\d{2} 제출$/.test(cl[1][0][2])
        && cl[1][1][0] === '새 공고·게시판 제보' && cl[1][1][2] === `반려 · 이미 있는 게시판이에요 ${HOSTILE}` && cl[1][2][0] === '합격 인증' && /^\+20 들어왔어요 · (?:\d{2}\.)?\d{1,2}\.\d{2}$/.test(cl[1][2][2]) && !cl[2] && !cl[3],
        '🔴 (W06) 지갑 전체의 「확인 중 1 ›」 → 올린 인증·제보 — 「확인 중 · M.DD 제출」 · 「반려 · 운영자가 적은 까닭」(글자 그대로) · 「+20 들어왔어요 · M.DD」 · 화면 위 시트라 「돌아가기」 없음', cl);
      st.claims = [];
      await page.evaluate(() => scClaimsOpen(null));
      await page.waitForTimeout(700);
      const empty = await page.evaluate(() => [((document.querySelector('#detail-sheet .empty') || {}).textContent || '').replace(/\s+/g, ' ').trim(), (document.querySelector('#detail-sheet .empty [data-sc="claim-open"]') || {}).textContent || '']);
      st.failView = 'earn_claims';
      await page.evaluate(() => scClaimsOpen(null));
      await page.waitForTimeout(700);
      const fail = await page.evaluate(() => [((document.querySelector('#detail-sheet [role="alert"]') || {}).textContent || ''), !!document.querySelector('#detail-sheet [data-sc="claims-retry"]')]);
      st.claims = CL;
      if (fail[1]) await page.click('#detail-sheet [data-sc="claims-retry"]');
      await page.waitForTimeout(700);
      const again = await page.evaluate(() => document.querySelectorAll('#detail-sheet .sc-rows .sc-row').length);
      eq([empty, /문제가 생겼어요/.test(fail[0]), fail[1], again], [['올린 것이 없어요인증·제보 올리기', '인증·제보 올리기'], true, true, 3],
        '🔴 (W06) 올린 것이 없으면 「올린 것이 없어요」 + 「인증·제보 올리기」 · 못 받으면 까닭 + 다시 불러오기(누르면 채워진다)');
      await closeIt();
      st.claims = []; st.wallet = {};
    }

    console.log('\n[8-6] 좁은 화면(320px) · 지갑 전체에서 연 시트로 다 거두면 카드가 고쳐진다');
    {
      await page.setViewportSize({ width: 320, height: 800 });
      st.ledgerMore = ledSeed;
      st.holds = [
        { id: 506, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'held', created_at: now },
        { id: 501, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'returned', created_at: dayAt(-1, 9, 0) },
        { id: 504, kind: 'gating_join', ref_type: 'gating_post', ref_id: 61, price: 4, d_paid: 0, d_free: 4, free_week: null, status: 'consumed', created_at: dayAt(-1, 10, 0) },
      ];
      st.applied = { message: '디자인 해요', role: '디자인', expires: inH(30) };
      st.wallet = {};
      await openWallet();
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1400);
      const wide = (sel) => page.evaluate((q) => { const W = document.documentElement.clientWidth; return Array.from(document.querySelectorAll(q)).filter((e) => e.getBoundingClientRect().right > W + 0.5).map((e) => (e.className && e.className.baseVal == null ? e.className : e.tagName)).slice(0, 5); }, sel);
      const overPage = await wide('#cwallet-body .sc-led, #cwallet-body .sc-led *, #cwallet-body [data-sc-balance], #cwallet-body [data-sc-balance] *');
      await page.click('#cwallet-body [data-sc-balance] [data-sc="holds-open"]');
      await page.waitForTimeout(900);
      const overSheet = await wide('#detail-sheet .sc-hold, #detail-sheet .sc-hold *');
      await page.click('#detail-sheet [data-sc="hold-act"]');
      await page.waitForTimeout(300);
      await page.click('#detail-sheet [data-sc="hold-act"]');
      await page.waitForTimeout(1600);
      const whileOpen = await page.evaluate(() => [!!document.querySelector('#cwallet-body [data-sc-balance] [data-sc="holds-open"]'), sc.balStale]);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => [document.querySelectorAll('#cwallet-body [data-sc-balance] [data-sc="holds-open"]').length, sc.balStale, document.activeElement && document.activeElement.id]);
      eq([overPage, overSheet, whileOpen, after], [[], [], [true, true], [0, false, 'cwallet-h']],
        '🔴 (W01 · W02 · W03 · 320px) 내역 줄 · 잔액 카드 · 맡긴 줄이 넘치지 않는다 · 지갑 전체의 「맡긴 토큰 ›」으로 연 시트에서 다 거두면 — 시트가 떠 있는 동안 카드는 그대로(알약이 시트를 연 단추다) · 닫으면 카드가 고쳐지고(알약 없음) 초점은 화면 머리(BODY 아님)');
      await page.setViewportSize({ width: 390, height: 900 });
      st.holds = []; st.ledgerMore = [];
      await toCommunity();
    }

    console.log('\n[8-7] 지갑 전체의 내역 — 칩 「전체 · 받음 · 씀」 · 20줄씩 더 보기 · 이번 달 한 줄 (W04 · W20 · 재설계 R9b)');
    {
      const T = Date.now(), minAgo = (m) => new Date(T - m * 60000).toISOString();
      const m0 = new Date(new Date(T).getFullYear(), new Date(T).getMonth(), 1);
      const lastMonth = (k) => new Date(m0.getTime() - 2 * 86400000 + k * 60000).toISOString();
      /* 장부 25줄 — 1(학교 확인 +30) · 2~25(셋째마다 끌어올리기 −2 · 나머지 채택 +5 · 2~4 는 지난달) */
      st.holds = [];
      st.ledgerMore = Array.from({ length: 24 }, (_, i) => { const k = i + 2, out = k % 3 === 0;
        return { id: k, d_paid: 0, d_free: out ? -2 : 5, reason: out ? 'spend:post.bump' : 'earn:answer.accepted', ref: out ? null : 'comment:21', idem: null, created_at: k <= 4 ? lastMonth(k) : minAgo(30 - k) }; });
      const all = [{ id: 1, d_free: 30, created_at: now }, ...st.ledgerMore];
      const mon = all.filter((r) => Date.parse(r.created_at) >= m0.getTime());
      const gotM = mon.filter((r) => r.d_free > 0).reduce((k, r) => k + r.d_free, 0), outM = mon.filter((r) => r.d_free < 0).reduce((k, r) => k - r.d_free, 0);
      const wantMonth = `${new Date(T).getMonth() + 1}월 ${[gotM ? `받음 +${gotM}` : '', outM ? `씀 −${outM}` : ''].filter(Boolean).join(' · ')}`;
      const ledQ = () => received.filter((r) => r.path === '/rest/v1/token_ledger' && /(?:^|&)order=id\.desc/.test(r.query) && /(?:^|&)limit=20(?:&|$)/.test(r.query)).map((r) => r.query);
      const rowsNow = () => page.evaluate(() => Array.from(document.querySelectorAll('#sc-ledger .sc-led')).map((r) => r.querySelector('.sc-row-num').textContent));
      const q0 = ledQ().length;
      await page.evaluate(() => { scSeenLoad(); sc.seen.led = 1; scSeenSave(); });   // 본 장부 번호 — 앞 절이 더 큰 번호까지 봤을 수 있어 1 로 되돌려 둔다(첫 쪽을 보면 25 로)
      await openWallet();
      await tapJs('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(1600);
      const first = await page.evaluate(() => [document.querySelectorAll('#sc-ledger .sc-led').length, !document.getElementById('sc-led-more').hidden,
        Array.from(document.querySelectorAll('#sc-led-picks .chip')).map((c) => [c.textContent, c.getAttribute('aria-pressed')]), document.getElementById('sc-led-picks').getAttribute('aria-label'),
        (document.getElementById('sc-led-month') || {}).textContent, sc.seen && sc.seen.led]);
      const qFirst = ledQ().slice(q0);
      await page.evaluate(() => { const b = document.getElementById('sc-led-more'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); b.click(); });
      await page.waitForTimeout(1200);
      const qMore = ledQ().slice(q0 + qFirst.length);
      const more = await page.evaluate(() => [document.querySelectorAll('#sc-ledger .sc-led').length, document.getElementById('sc-led-more').hidden,
        !!document.activeElement && document.activeElement === document.querySelectorAll('#sc-ledger .sc-led')[20]]);
      eq([first.slice(0, 4), first[4], first[5], qFirst.length, qFirst.every((q) => !/id=lt\./.test(q) && !/or=\(/.test(q)), qMore.length, qMore.length === 1 && /(?:^|&)id=lt\.6(?:&|$)/.test(qMore[0]), more],
        [[20, true, [['전체', 'true'], ['받음', 'false'], ['씀', 'false']], '내역 거르기'], wantMonth, 25, 1, true, 1, true, [25, true, true]],
        '🔴 (W04 · W20) 지갑 전체의 내역 — 칩 「전체 · 받음 · 씀」(전체가 골라진 채 · 묶음 이름 「내역 거르기」) · 처음 20줄 + 「더 보기」(무한 굴리기 없음) · 누르면 id=lt.<20번째 줄 번호>(6) 한 번 · 25줄 · 단추가 사라지고 초점은 새 첫 줄 · 머리 밑 「12월 받음 +n · 씀 −m」(이번 달 1일부터 — 지난달 줄은 세지 않는다) · 본 장부 번호가 그 첫 쪽까지(다음에 열 때 「들어왔어요」로 다시 알리지 않는다 · W10)',
        [first, qFirst, qMore, more]);
      /* 받음 · 씀 칩 — 요청에 or=(…) · 그 줄만 · 초점은 칩에 그대로 · 받음은 무료 맡김을 섞지 않는다 */
      await page.click('#sc-led-picks .chip[data-v="in"]');
      await page.waitForTimeout(1000);
      const inQ = ledQ().pop();
      const inRows = await rowsNow();
      const inState = await page.evaluate(() => [!!document.activeElement && document.activeElement.matches('#sc-led-picks .chip[data-v="in"]'), document.getElementById('sc-led-more').hidden, sc.seen && sc.seen.led]);
      await page.click('#sc-led-picks .chip[data-v="out"]');
      await page.waitForTimeout(1000);
      const outQ = ledQ().pop();
      const outRows = await rowsNow();
      eq([/(?:^|&)or=\(d_paid\.gt\.0,d_free\.gt\.0\)/.test(inQ), inRows.length, inRows.every((t) => /^\+\d+$/.test(t)), inState, /(?:^|&)or=\(d_paid\.lt\.0,d_free\.lt\.0\)/.test(outQ), outRows.length, outRows.every((t) => /^−\d+$/.test(t))],
        [true, 17, true, [true, true, 25], true, 8, true],
        '🔴 (W04) 「받음」 → or=(d_paid.gt.0,d_free.gt.0) · 들어온 줄 17개만(20 줄이 안 되면 「더 보기」 없음) · 초점은 그 칩 · 「씀」 → or=(d_paid.lt.0,d_free.lt.0) · 나간 줄 8개만', [inQ, outQ, inRows, outRows]);
      /* 칩마다 빈 꼴 — 씀이 없으면 「쓴 내역이 없어요」(단추 없음) · 받음이 없으면 「받은 내역이 없어요」 + 「토큰 받는 법」(같은 화면의 받는 법 묶음으로 초점) */
      st.noLedgerBase = true;
      st.ledgerMore = [{ id: 40, d_paid: 0, d_free: -3, reason: 'spend:review.read', ref: '13', idem: null, created_at: minAgo(5) }];
      await page.click('#sc-led-picks .chip[data-v="in"]');
      await page.waitForTimeout(900);
      const emptyIn = await page.evaluate(() => [((document.querySelector('#sc-ledger .empty') || {}).firstChild || {}).textContent, ((document.querySelector('#sc-ledger .empty [data-sc="led-earn"]') || {}).textContent || '').trim()]);
      if (emptyIn[1]) await page.click('#sc-ledger [data-sc="led-earn"]');
      await page.waitForTimeout(300);
      const toEarn = await page.evaluate(() => document.activeElement && document.activeElement.id);
      st.ledgerMore = [{ id: 41, d_paid: 0, d_free: 7, reason: 'earn:answer.accepted', ref: null, idem: null, created_at: minAgo(5) }];
      await page.click('#sc-led-picks .chip[data-v="out"]');
      await page.waitForTimeout(900);
      const emptyOut = await page.evaluate(() => [((document.querySelector('#sc-ledger .empty') || {}).textContent || '').trim(), document.querySelectorAll('#sc-ledger .empty button').length]);
      /* 늦게 온 다른 칩의 답이 새 칩을 덮지 않는다(R5 검토 ③) — 받음이 1.2초 늦는 사이 씀을 고르면 씀 그대로 */
      st.noLedgerBase = false;
      st.ledgerMore = [{ id: 42, d_paid: 0, d_free: -2, reason: 'spend:post.bump', ref: null, idem: null, created_at: minAgo(4) }];
      st.delay.token_ledger = 1200;
      await page.click('#sc-led-picks .chip[data-v="in"]');
      await page.waitForTimeout(150);
      st.delay.token_ledger = 0;
      await page.click('#sc-led-picks .chip[data-v="all"]');
      await page.waitForTimeout(400);
      await page.click('#sc-led-picks .chip[data-v="out"]');
      await page.waitForTimeout(1600);
      delete st.delay.token_ledger;
      const late = [await rowsNow(), await page.evaluate(() => Array.from(document.querySelectorAll('#sc-led-picks .chip')).filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.v))];
      eq([emptyIn, toEarn, emptyOut, late], [['받은 내역이 없어요', '토큰 받는 법'], 'cwallet-earn-h', ['쓴 내역이 없어요', 0], [['−2'], ['out']]],
        '🔴 (W04) 칩마다 빈 꼴 — 「받은 내역이 없어요」 + 「토큰 받는 법」(누르면 같은 화면의 받는 법 묶음 머리로) · 「쓴 내역이 없어요」(단추 없음) · 늦게 온 「받음」의 답은 그새 고른 「씀」을 덮지 않는다', [emptyIn, emptyOut, late]);
      /* 전체 칩의 섞임 — 장부 21줄과 무료로 맡긴 셋을 시각 차례로 · 20줄 뒤 「더 보기」에 남은 넷(🔴 갈래마다 이어 받아도 차례가 엇갈리지 않는다 · 붙인 첫 줄은 앞 줄과 같은 날이라 날짜 칸이 빈다) */
      st.noLedgerBase = true;
      st.ledgerMore = Array.from({ length: 21 }, (_, i) => ({ id: 99 - i, d_paid: 0, d_free: 5, reason: 'earn:answer.accepted', ref: null, idem: null, created_at: minAgo(i + 1) }));
      st.holds = [[603, 3.5], [602, 9.5], [601, 20.5]].map(([id, m]) => ({ id, kind: 'gating_join', ref_type: 'gating_post', ref_id: 61, price: 4, d_paid: 0, d_free: 0, free_week: '2026-52', status: 'returned', created_at: minAgo(m) }));
      await page.click('#sc-led-picks .chip[data-v="all"]');
      await page.waitForTimeout(1200);
      const mix1 = await rowsNow();
      const lq0 = ledQ().length;
      await page.evaluate(() => { const b = document.getElementById('sc-led-more'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); b.click(); });
      await page.waitForTimeout(1200);
      const mixQ = ledQ().slice(lq0);
      const mix2 = await rowsNow();
      const dayVis = await page.evaluate(() => { const r = document.querySelectorAll('#sc-ledger .sc-led')[20]; const d = r && r.querySelector('.sc-led-day'); return d ? Array.from(d.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : null; });
      const free = (list) => list.map((t, i) => (t === '무료 1번' ? i : -1)).filter((i) => i >= 0);
      eq([mix1.length, free(mix1), mix2.length, free(mix2), mixQ.length === 1 && /(?:^|&)id=lt\.80(?:&|$)/.test(mixQ[0]), dayVis, await page.evaluate(() => document.getElementById('sc-led-more').hidden)],
        [20, [3, 10], 24, [3, 10, 22], true, '', true],
        '🔴 (W04 · W03) 전체 칩 — 장부 21줄과 무료로 맡긴 셋이 시각 차례로 섞여 첫 쪽 20줄(무료 맡김 넷째·열한째) · 「더 보기」는 장부를 id=lt.80(그 갈래에서 받은 마지막) 한 번 더 받아 남은 넷(무료 맡김 스물셋째) — 차례가 엇갈리지 않는다 · 붙인 첫 줄은 같은 날이라 날짜 칸이 빈다', [mix1, mix2, mixQ]);
      /* (R9 검토 ㉠) 이번 달 한 줄 — 이번 달 안에서 맡겼다 돌려받은 짝(장부 idem hold:N ↔ release:N)은 둘 다 빼고 센다 · 지난달 맡김(699)이 이번 달에 돌아온 줄은 받음 · 아직 맡긴 것(702)은 씀 ·
         지난달 줄은 세지 않는다(부호로만 세면 「받음 +15 · 씀 −8」 — 돌려받은 3 이 양쪽에 든다 · 사진 63) */
      st.holds = [];
      st.ledgerMore = [
        { id: 49, d_paid: 0, d_free: -2, reason: 'hold:team_apply', ref: 'team_post:31', idem: 'hold:699', created_at: lastMonth(1) },
        { id: 50, d_paid: 0, d_free: 10, reason: 'earn:post.best', ref: 'post:11', idem: 'e50', created_at: minAgo(25) },
        { id: 51, d_paid: 0, d_free: -3, reason: 'hold:team_apply', ref: 'team_post:31', idem: 'hold:701', created_at: minAgo(20) },
        { id: 52, d_paid: 0, d_free: 3, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:701', created_at: minAgo(15) },
        { id: 53, d_paid: 0, d_free: -4, reason: 'hold:gating_join', ref: 'gating_post:61', idem: 'hold:702', created_at: minAgo(10) },
        { id: 54, d_paid: 0, d_free: 2, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:699', created_at: minAgo(6) },
        { id: 55, d_paid: 0, d_free: -1, reason: 'spend:post.bump', ref: null, idem: null, created_at: minAgo(3) }];
      const wantPair = `${new Date(T).getMonth() + 1}월 받음 +12 · 씀 −5`;
      const monFn = await page.evaluate(() => scLedMonth());
      /* (0015) 지갑이 이번 달 셈을 주면 그것을 쓴다(장부를 안 묻는다) */
      const walletWas = st.wallet;
      const monOf = async (month) => { st.wallet = Object.assign({}, walletWas || {}, { month }); return page.evaluate(async () => { sc.wallet = Object.assign({}, sc.wallet, { month: { m: 1, got: 1, spent: 0 } }); return scLedMonth(); }); };
      const monSrv = [await monOf({ m: 3, got: 1530, spent: 0 }), await monOf({ m: 3, got: 0, spent: 0 })];
      st.wallet = walletWas;
      await page.evaluate(() => scLoadWallet());
      eq(monSrv, ['3월 받음 +1,530', ''],
        '🔴 (0015) 이번 달 한 줄은 서버가 센 값(wallet_me.month · 한국 달) 그대로 · 묵은 지갑이 아니라 새로 받은 값으로(1월 +1 이 아니다) — 둘 다 0 이면 줄 없음');
      /* 첫 쪽이 늦는 사이 칩을 바꿔도 이번 달 한 줄은 채운다(전에는 그 그리기가 일찍 돌아가 다시 그릴 때까지 비었다) */
      st.delay.token_ledger = 1200;
      await page.evaluate(() => { scDrawWalletPage({}); });
      await page.waitForTimeout(150);
      st.delay.token_ledger = 0;
      await page.click('#sc-led-picks .chip[data-v="in"]');
      await page.waitForTimeout(1900);
      delete st.delay.token_ledger;
      const monLate = await page.evaluate(() => { const m = document.getElementById('sc-led-month'); return [!!m && !m.hidden, m ? m.textContent : null,
        Array.from(document.querySelectorAll('#sc-led-picks .chip')).filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.v)]; });
      eq([monFn, monLate], [wantPair, [true, wantPair, ['in']]],
        '🔴 (W20 · R9 검토 ㉠) 이번 달 한 줄은 이번 달 안의 맡김·돌려받음 짝을 빼고 센다(「받음 +12 · 씀 −5」 — 지난달 맡김이 돌아온 2 는 받음 · 아직 맡긴 4 는 씀) · 첫 쪽이 늦는 사이 칩을 바꿔도 그 줄은 채워진다', [monFn, monLate]);
      /* 320px — 칩 줄 · 이번 달 한 줄이 넘치지 않는다 */
      await page.setViewportSize({ width: 320, height: 800 });
      await page.waitForTimeout(300);
      const narrow = await page.evaluate(() => { const W = document.documentElement.clientWidth; return ['#sc-led-picks', '#sc-led-month', '#sc-led-more'].map((q) => { const e = document.querySelector(q); return !e || e.hidden || e.getBoundingClientRect().right <= W + 0.5; }); });
      await page.setViewportSize({ width: 390, height: 900 });
      st.holds = []; st.ledgerMore = []; st.noLedgerBase = false;
      await page.click('#screen-cwallet .sub-back');
      await page.waitForTimeout(600);
      await toCommunity();
      eq(narrow, [true, true, true], '(W04 · 320px) 칩 줄 · 이번 달 한 줄 · 「더 보기」가 화면 안');
    }

    await ctx.close();
});

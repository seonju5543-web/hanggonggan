/* 커뮤니티 화면 검사 — [6] 과팅 · 학팅  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [6] 과팅 — 문턱(성인 확인) · 글 · 자리 · (R2) 「내 과팅 ›」 → #screen-cmine(내 글·신청 + 내 프로필)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3] 학교 확인·닉네임 · [4] 추천을 마친 학생(FILL.verified·board · 성인 확인 전) — 로그인한 채 켜고 커뮤니티를 연다.
   「그 전에는 과팅 표를 묻지도 않는다」는 이 파일이 받은 요청 전부(켜기 · 커뮤니티 · 과팅 탭)로 센다.
   🔴 과팅의 새 검사(R7 · GT-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-gating.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, received, st, rpcs, lastRpc, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 과팅', fill: ['verified', 'board'], minSent: 15 }, async ({ onPort, newPage, settle, shot, tab, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    console.log('\n[6] 과팅 · 학팅');
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(400);
    await tab(page, '과팅');
    ok(/성인 확인이 필요해요/.test(await page.innerText('#sc-pane')), '🔴 성인 확인 전에는 과팅 글이 안 보이고 문턱만 보인다');
    eq(received.filter((r) => /gating_/.test(r.path)).length, 0, '… 그 전에는 과팅 표를 묻지도 않는다');
    st.member = Object.assign({}, st.member, { adult: true });
    await page.evaluate(async () => { await scLoadMe(); scRenderTab(); });
    await page.waitForTimeout(600);
    ok(await page.isVisible('#gt-gender'), '성인 확인 뒤 과팅 프로필이 없으면 프로필부터 만든다');
    await page.click('#gt-gender .chip[data-v="남"]');
    await page.fill('#gt-year', '22');
    await page.fill('#gt-intro', '영화 좋아해요');
    await page.fill('#gt-tags', '영화, 러닝');
    await page.click('[data-gt="profile-save"]');
    await page.waitForTimeout(700);
    eq(lastRpc('gating_profile_save') && lastRpc('gating_profile_save').body, { p_gender: '남', p_class_year: 22, p_intro: '영화 좋아해요', p_tags: ['영화', '러닝'], p_photo_path: null }, '과팅 프로필 — 보내는 칸은 성별·학번·소개·관심사·사진 주소');
    ok(/학팅 3:3/.test(await page.innerText('#gt-body')), '글 목록에 n:n 이 보인다');
    {
      /* 칩 = 보기(과팅·학팅 글 · 자동 매칭) · 내 프로필·내 글(내 것)은 칩 줄 오른쪽 「내 과팅 ›」 → 「내 과팅」 화면(S2 · GT-04 의 틀 — 전에는 셋째 칩 「내 프로필」) */
      const g0 = await page.evaluate(() => [[...document.querySelectorAll('#gt-subs .chip')].map((c) => c.textContent.trim()), ((document.querySelector('.sc-slot [data-gt="mine"]') || {}).textContent || '').replace(/\s+/g, ' ').trim()]);
      const mineQ = () => received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)or=\(mine\.is\.true,my_status\.not\.is\.null\)/.test(r.query)).length;
      const q0 = mineQ();
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('.sc-slot [data-gt="mine"]').click(); });
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => [currentScreen, document.getElementById('cmine-h').textContent, /아직 연 글이나 신청한 글이 없어요/.test(document.getElementById('cmine-body').innerText),
        (document.querySelector('#cmine-body #gt-year') || {}).value || null, !!document.querySelector('#cmine-body [data-gt="profile-save"]')]);
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      eq([g0, m, mineQ() - q0 >= 1, await page.evaluate(() => [currentScreen, sc.tab, !!document.activeElement && document.activeElement.matches('.sc-slot [data-gt="mine"]')])],
        [[['과팅·학팅 글', '자동 매칭'], '내 과팅›'], ['cmine', '내 과팅', true, '22', true], true, ['community', 'gating', true]],
        '🔴 과팅 칩은 보기 둘 · 「내 과팅 ›」 → 「내 과팅」 화면(내 글·신청은 내 것만 받는다 · 없으면 그렇다고 · 아래에 내 프로필) · ‹ 로 돌아오면 과팅 탭 · 초점은 그 단추로');
      /* 셈 — 「내 과팅 n」의 n = 받은 초대 + 내 글에 온 신청(gtToAnswer · R2 검토: 빈 꼴로만 지나가 셈이 틀려도 초록이었다) · 화면에는 내 글·내 자리 글만 */
      st.gtMine = true;
      await page.evaluate(() => { gt.posts = null; gt.mine = null; gtRender(); });
      await page.waitForTimeout(900);
      const slotN = await page.evaluate(() => ((document.querySelector('.sc-slot [data-gt="mine"]') || {}).textContent || '').replace(/\s+/g, ' ').trim());
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('.sc-slot [data-gt="mine"]').click(); });
      await page.waitForTimeout(900);
      const mineRows = await page.evaluate(() => [...document.querySelectorAll('#cmine-body .sc-post[data-gt="open"]')].map((b) => b.dataset.id));
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      st.gtMine = false;
      await page.evaluate(() => { gt.posts = null; gt.mine = null; gtRender(); });   // 아래 검사는 글 하나(61)로 — 늘린 글을 거둔다
      await page.waitForTimeout(900);
      eq([slotN, mineRows], ['내 과팅 답할 것 3›', ['64', '63']], '🔴 「내 과팅 n」의 n = 받은 초대 1 + 내 글에 온 신청 2 · 「내 과팅」 화면에는 내 글·내 자리 글만(남의 글 61 은 없다)');
    }
    eq(await page.$$eval('#gt-body .sc-post .sc-pips', (els) => els.map((e) => [e.getAttribute('aria-label'), e.querySelectorAll('i.on').length, e.querySelectorAll('i').length])),
      [['주선 팀 2/3', 2, 3], ['상대 팀 0/3', 0, 3]], '🔴 자리 현황이 점으로 보인다(찬 자리만 진하게) · 낭독기에는 「주선 팀 2/3」로 읽힌다');
    await page.click('.sc-post[data-gt="open"]');
    await page.waitForTimeout(600);
    const gsheet = await sheetText(page);
    ok(/프로필 더 보기 · 사진 있음 · 토큰 2/.test(gsheet) && !/영화/.test(gsheet), '🔴 값을 내기 전 자리에는 소개·사진이 없고 「프로필 더 보기」만 있다');
    ok(/상대 팀으로 신청/.test(gsheet) && !/같은 팀으로 합류/.test(gsheet), '같은 팀 자리를 안 연 글에는 「상대 팀으로 신청」만 있다');
    ok((await page.$eval('#gt-body .sc-post .sc-stub', (e) => e.getAttribute('aria-label'))) === '참가 값 토큰 4' && /무료 1번\(토큰 4개 대신\) · 성사되면 쓰이고, 안 되면 돌아와요/.test(gsheet),
      '🔴 과팅 글의 참가 값(주선자가 정한 것)이 목록과 시트에 보인다 · 이번 주 무료가 남았으면 그것부터 쓴다고 말한다');
    {
      /* (R3 · S8) 자리 줄에는 「신고·차단」 글자가 없다 — 그 자리의 ⋮ 메뉴 안 · 🔴 신고·차단은 그 자리의 사람(프로필 번호 photo)을 가리킨다(글 번호로 보내면 주선자가 신고됐다 · 리뷰 13번) ·
         「닫기」는 보던 글로(시트 안에서 연 메뉴 — 시트 위 시트 없음) */
      const inline = await page.$$eval('#detail-sheet .sc-seat [data-sc="report"], #detail-sheet .sc-seat [data-sc="block"]', (b) => b.length);
      await page.click('#detail-sheet .sc-seat [data-gt="seat-menu"]');
      await page.waitForTimeout(300);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => [x.textContent.trim(), x.dataset.sc || '', x.dataset.type || '', x.dataset.id || '']));
      await page.click('#detail-sheet .sc-menu-close');
      await page.waitForTimeout(700);
      eq([inline, items, /프로필 더 보기/.test(await sheetText(page))], [0, [['신고', 'report', 'photo', '7'], ['이 사람 차단', 'block', 'photo', '7'], ['닫기', 'back', '', '']], true],
        '🔴 자리의 신고·차단은 줄 글자가 아니라 ⋮ 메뉴 안 — 그 자리의 사람(프로필 번호 7)을 가리킨다 · 「닫기」면 보던 글로 돌아간다');
    }
    await shot(page, 'gating-sheet');
    ok(await page.evaluate(() => { const c = document.querySelector('#detail-sheet .sc-cost'), a = document.querySelector('#detail-sheet [data-gt="apply"]'), s = document.querySelector('#detail-sheet .sc-seat'); return !!(c && a && s) && c.getBoundingClientRect().top < a.getBoundingClientRect().top && a.getBoundingClientRect().top < s.getBoundingClientRect().top; }),
      '🔴 신청 단추와 그 값이 자리 목록 **위**에 있다 · 값 안내가 단추보다 먼저다(전에는 맨 아래까지 내려야 나왔다)');
    /* 자리 신청 — 한 번 묻는다(값을 맡기는 일) */
    await page.click('#detail-sheet [data-gt="apply"]');
    await page.waitForTimeout(300);
    eq([rpcs('gating_apply').length, await page.$eval('[data-gt="apply-send"]', (b) => b.textContent.trim())], [0, '무료 1번 쓰고 신청'], '🔴 「상대 팀으로 신청」을 눌러도 바로 나가지 않는다 — 무엇이 나가는지 적힌 단추를 한 번 더 눌러야 한다');
    await page.click('[data-sc="back"]');
    await page.waitForTimeout(600);
    ok(/프로필 더 보기/.test(await sheetText(page)), '… 「돌아가기」를 누르면 보던 글로 돌아간다');
    /* 프로필 더 보기 — 토큰이 나가는 일이라 두 번 눌러야 한다 */
    await page.click('[data-gt="peek"]');
    await page.waitForTimeout(300);
    eq([rpcs('gating_peek').length, await page.$eval('[data-gt="peek"]', (b) => b.textContent.trim())], [0, '한 번 더 누르면 토큰 2개를 써요'], '🔴 「프로필 더 보기」는 한 번 눌러서는 토큰이 안 나간다(단추가 무슨 일이 일어나는지 말한다)');
    await page.click('[data-gt="peek"]');
    await page.waitForTimeout(500);
    eq(lastRpc('gating_peek') && lastRpc('gating_peek').body, { p_seat: 71 }, '프로필 더 보기 — 자리 번호만 보낸다');
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    /* 과팅 글 열기 — 참가 값을 주선자가 정한다 · (R3 · S7 · W08 ④) 가운데 쓰기 알약 「과팅 열기」 → 쓰기 화면 → 머리줄 「열기」 → 값 확인 시트(단추가 무엇이 나가는지 말한다) */
    await page.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다
    eq(await page.evaluate(() => (document.getElementById('sc-fab') || {}).textContent), '과팅 열기', '(R3) 과팅 탭의 쓰기 알약은 「과팅 열기」');
    await page.click('#sc-fab');
    await page.waitForTimeout(400);
    await page.fill('#gt-body-in', '3:3 과팅 해요');
    await page.click('#gt-price .chip[data-v="10"]');
    const gc0 = rpcs('gating_post_create').length;
    eq(await page.$eval('#sc-write-go', (b) => b.textContent.trim()), '열기', '… 쓰기 화면 머리줄 단추는 「열기」(여는 값이 나가는 쓰기)');
    await page.click('#sc-write-go');
    await page.waitForTimeout(400);
    const open = await page.evaluate(() => [((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet [data-sc="write-commit"]') || {}).textContent || '').trim(),
      ((document.querySelector('#detail-sheet .sc-now') || {}).textContent || '').trim(), currentScreen]);
    eq([open, rpcs('gating_post_create').length - gc0], [['무료 1번(토큰 5개 대신) · 성사되면 쓰이고, 그 전에 닫으면 돌아와요', '무료 1번 쓰고 열기', '이번 주 무료 1번', 'cwrite'], 0],
      '🔴 「열기」는 바로 보내지 않고 값 확인 시트 — 값 줄(무료 1번 · 언제 쓰이고 돌아오나) · 단추 「무료 1번 쓰고 열기」(W08 ④ — 전에는 단추가 값을 말하지 않았다) · 머리 구석 「이번 주 무료 1번」');
    await page.click('#detail-sheet [data-sc="write-commit"]');
    await page.waitForTimeout(900);
    eq(lastRpc('gating_post_create') && lastRpc('gating_post_create').body.p_price, 10, '🔴 과팅 글 열기가 내가 고른 참가 값(10)을 보낸다');
    eq(await page.evaluate(() => currentScreen), 'community', '… 열면 쓰기 화면을 닫고 과팅 목록으로(그 글이 열린다)');
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    await ctx.close();
});

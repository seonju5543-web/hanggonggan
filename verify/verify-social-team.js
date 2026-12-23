/* 커뮤니티 화면 검사 — [5] 팀 모집  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [5] 팀 모집 — 지원 · 공고 시트에 붙는 줄 · 공고 시트에서 연 글 → 돌아오면 그 시트(보던 자리 · 초점은 그 「이야기」 줄 · 곧바로 돌아와도 시트가 보인다)
         · (재설계 R2) 고른 탭·칩은 이 기기에 기억(막힌 기기에서도 넘어지지 않는다) · 칩 줄 오른쪽 「내 모집 n ›」 → #screen-cmine
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3] 학교 확인·닉네임 · [4] 추천을 마친 학생(FILL.verified·board) — 로그인한 채 켜고 커뮤니티를 연 뒤 「자유게시판」 칩을 누른다
   (한 파일이던 때 [4] 가 자유게시판 칩으로 끝냈다 — [5] 는 이 기기에 기억한 칩(자유게시판)을 잰다 · 기억은 앱이 쓴 것을 재야 하므로 손으로 넣지 않고 누른다).
   🔴 팀 모집의 새 검사(R5 · RC-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-team.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, received, st, lastRpc, swipeRight, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 팀 모집', fill: ['verified', 'board'], minSent: 15 }, async ({ onPort, errors, newPage, settle, tab }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    await page.click('#cm-boards .chip:has-text("자유게시판")');   // 한 파일이던 때 [4] 의 끝 — [5] 가 이 기기에 기억한 칩을 잰다
    await page.waitForTimeout(600);

    console.log('\n[5] 팀 모집');
    await tab(page, '팀 모집');
    ok(/디자이너 구해요/.test(await page.innerText('#tm-body')) && await page.evaluate(() => document.querySelectorAll('#tm-body img').length === 0), '모집 글이 보인다 · 태그는 글자로');
    {
      /* 고른 탭·칩은 이 기기에 기억한다(S2 · BD-14 — 계정마다 · 'ref' 는 적지 않음). 새로 연 앱에서 커뮤니티를 열면 그 탭 · 게시판으로 가면 그 칩.
         🔴 막힌 기기(사생활 보호 창 · 저장 공간 꽉 참)에서 localStorage 가 던져도 탭은 바뀌고 화면 오류가 없다(try/catch) */
      const keys = await page.evaluate((u) => [localStorage.getItem('sc-tab:' + u), localStorage.getItem('cm-pick:' + u)], UID);
      const p2 = await ctx.newPage();
      p2.on('pageerror', (e) => errors.push('PAGEERROR(기억): ' + e.message));
      await p2.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(p2);
      await p2.click('.nav-item[data-nav="community"]');
      await p2.waitForTimeout(1000);
      const tab2 = await p2.evaluate(() => ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim());
      await p2.click('.sc-tabs .sc-tab:has-text("게시판")');
      await p2.waitForTimeout(800);
      const chip2 = await p2.evaluate(() => ((document.querySelector('#cm-boards .chip.active') || {}).textContent || '').trim());
      const blocked = await p2.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
        try { document.querySelector('.sc-tabs .sc-tab[data-v="gating"]').click(); } finally { Storage.prototype.setItem = set; }
        return [sc.tab, (document.querySelector('.sc-tabs [aria-selected="true"]') || {}).dataset.v || null];
      });
      await p2.close();
      eq([keys, tab2, chip2, blocked], [['team', '1'], '팀 모집', '자유게시판', ['gating', 'gating']],
        '🔴 고른 탭·게시판 칩은 이 기기에 기억한다(계정마다) — 새로 연 앱에서도 그 탭 · 그 칩 · 저장이 막힌 기기에서도 탭은 바뀐다(기억만 못 한다)');
    }
    {
      /* 칩 = 보기만(모집 글 · 팀 구해요) · 받은·보낸 신청(내 것)은 칩 줄 오른쪽 「내 모집 n ›」 → 「내 모집」 화면(#screen-cmine · S2 · RC-05 의 틀) */
      eq(await page.evaluate(() => { const s = document.querySelector('.sc-slot [data-tm="mine"]'), r = s && s.getBoundingClientRect();
        return [[...document.querySelectorAll('#tm-subs .chip')].map((c) => c.textContent.trim()), !!s && s.textContent.replace(/\s+/g, ' ').trim(), !!r && r.right <= innerWidth]; }),
        [['모집 글', '팀 구해요'], '내 모집 답할 것 1›', true], '🔴 팀 모집 칩은 보기 둘뿐 · 오른쪽 칸 「내 모집 1 ›」(답할 것 = 받은 지원 1 · 낭독기 「내 모집 답할 것 1」) · 화면 안');
      await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); document.querySelector('.sc-slot [data-tm="mine"]').click(); });
      await page.waitForTimeout(700);
      const mine = await page.evaluate(() => [currentScreen, document.getElementById('cmine-h').textContent, document.activeElement && document.activeElement.id,
        /하람 님이 지원했어요/.test(document.getElementById('cmine-body').innerText), document.querySelectorAll('#cmine-body [data-tm="answer"]').length, document.getElementById('bottom-nav').hidden]);
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      eq([mine, await page.evaluate(() => [currentScreen, sc.tab, !!document.activeElement && document.activeElement.matches('.sc-slot [data-tm="mine"]')])],
        [['cmine', '내 모집', 'cmine-h', true, 2, false], ['community', 'team', true]], '🔴 「내 모집 ›」 → 「내 모집」 화면(받은 지원 · 거절/받기 · 아래 탭은 보인다) · ‹ 로 돌아오면 팀 모집 탭 그대로 · 초점은 그 단추로(누른 단추를 넘긴다)');
      /* 못 받았으면 「없어요」가 아니라 까닭 + 다시 불러오기(그 화면만 다시 받는다) */
      st.failView = 'team_offers_v'; st.failHold = true;   // 새 소식도 같은 물음을 뒤에서 한다 — 풀 때까지 계속 못 받게(그 틈에 뒤에서 가져가도 화면은 못 받는다)
      await page.click('.sc-slot [data-tm="mine"]');
      await page.waitForTimeout(700);
      const f = await page.innerText('#cmine-body');
      st.failView = null; st.failHold = false;
      if (await page.$('#cmine-body [data-sc="retry"]')) await page.click('#cmine-body [data-sc="retry"]');
      await page.waitForTimeout(700);
      const g = await page.innerText('#cmine-body');
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      eq([/문제가 생겼어요/.test(f) && /다시 불러오기/.test(f) && !/받거나 보낸 신청이 없어요/.test(f), /하람 님이 지원했어요/.test(g)], [true, true],
        '… 「내 모집」을 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기 · 누르면 그 화면만 다시 받는다');
    }
    ok(/표본 공모전/.test(await page.innerText('#tm-body')), '붙은 공고 이름이 함께 보인다');
    /* 「n명 찾는 중」은 열린 글에만 — 일찍 마감한 글에 「2명 찾는 중」과 「마감」이 같이 뜨던 어긋남(2026-12-06 말 다듬기 리뷰) */
    eq(await page.evaluate(() => {
      const txt = (p) => {
        const d = document.createElement('div');
        d.innerHTML = tmPostHtml(Object.assign({ id: 9, title: '모집', body: '본문', nickname: '나래', school: '한국대학교', created_at: new Date().toISOString(), roles: [], price: 0, mine: false }, p));
        return d.textContent.replace(/\s+/g, ' ');
      };
      const closed = txt({ status: 'closed', need: 3, joined: 1 }), open = txt({ status: 'open', need: 3, joined: 1 });
      return [/찾는 중/.test(closed), /마감/.test(closed), /2명 찾는 중/.test(open), /마감/.test(open)];
    }), [false, true, true, false], '🔴 「n명 찾는 중」은 열린 글에만 보인다 — 일찍 마감한 글에는 「마감」 하나만');
    await page.click('[data-tm="apply"]');
    await page.waitForTimeout(300);
    eq(await page.$$eval('#tm-body .sc-item .sc-stub', (els) => els.map((e) => [e.getAttribute('aria-label'), e.querySelector('b').textContent])), [['지원 값 토큰 3', '3']],
      '🔴 모집 글마다 그 글의 지원 값(올린 사람이 정한 것)이 값 꼬리표로 보인다 — 눈에는 숫자, 낭독기에는 한 문장');
    ok(await page.evaluate(() => { const s = document.querySelector('#tm-body .sc-stub b'), m = document.querySelector('#tm-body .sc-post-meta'); return parseFloat(getComputedStyle(s).fontSize) > parseFloat(getComputedStyle(m).fontSize) * 1.5; }),
      '… 값이 줄글(회색 작은 글씨)보다 뚜렷이 크다 — 전에는 그 줄글 끝에 묻혀 있었다');
    /* (R3 · W17 · S11) 확인 시트 한 꼴 — 머리 오른쪽 구석 잔액 「지금 30」 · 값 줄은 주 단추 **바로 위** 한 줄(무엇이 나가고 언제 돌아오나) · 회색 상자·설명 석 줄 없음 */
    eq(await page.evaluate(() => { const c = document.querySelector('#detail-sheet .sc-cost'), go = document.querySelector('#detail-sheet [data-tm="apply-send"]');
      return [(document.querySelector('#detail-sheet .sc-sheet-head .sc-now') || {}).textContent, c && c.textContent.trim(), !!c && c.nextElementSibling === go, !!c && getComputedStyle(c).backgroundColor === 'rgba(0, 0, 0, 0)',
        document.querySelectorAll('#detail-sheet .sc-lead').length]; }),
      ['지금 30', '토큰 3개 · 받아 주면 쓰이고, 거절이나 사흘 무응답이면 돌아와요', true, true, 0],
      '🔴 지원 시트가 그 글의 값과 내 잔액을 말한다 — 잔액은 머리 구석 「지금 30」 · 값 줄(토큰 3개 · 언제 쓰이고 돌아오나)은 단추 바로 위 한 줄 · 회색 상자·설명 줄 없음(W17)');
    eq(await page.$eval('[data-tm="apply-send"]', (b) => b.textContent.trim()), '토큰 3개 맡기고 지원', '🔴 보내는 단추가 무엇이 나가는지 말한다(여는 단추와 같은 「지원하기」가 아니다)');
    ok(await page.evaluate(() => /없음/.test(scStub('지원 값', 0)) && !/무료/.test(scStub('지원 값', 0))), '값이 0 인 글의 꼬리표도 「값 없음」이다(칩·안내와 같은 말 — 「무료」는 이번 주 무료 횟수에만 쓴다)');
    await page.fill('#tm-msg', '디자인 가능해요');
    await page.click('[data-tm="apply-send"]');
    await page.waitForTimeout(500);
    eq(lastRpc('team_apply') && lastRpc('team_apply').body, { p_post: 31, p_message: '디자인 가능해요' }, '지원 — 보내는 칸은 글 번호·한마디(값은 보내지 않는다 — 서버가 그 글의 값을 쓴다)');
    /* 모집 글 쓰기 — 지원 값을 올리는 사람이 정한다 · (R3 · S7) 가운데 쓰기 알약 「모집 글 쓰기」 → 쓰기 화면 */
    await page.waitForTimeout(2700);   // 앞 알림(지원했어요)이 내려가야 쓰기 알약이 보인다(알림이 떠 있는 동안은 숨는다)
    eq(await page.evaluate(() => (document.getElementById('sc-fab') || {}).textContent), '모집 글 쓰기', '(R3) 팀 모집 탭의 쓰기 알약은 「모집 글 쓰기」');
    await page.click('#sc-fab');
    await page.waitForTimeout(400);
    eq(await page.$$eval('#tm-price .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : ''))),
      ['값 없음', '토큰 1', '토큰 2*', '토큰 3', '토큰 5', '토큰 10', '토큰 15', '토큰 20'], '🔴 값 고르기 — 0 부터 서버가 준 위(20)까지 · 처음 골라 둔 값도 서버 표의 것(2)');
    {
      /* 칩도 쓰던 글처럼 남는다(S7 · RC-07) — 역할 · 몇 명 · 값을 고르고 X 로 닫았다 다시 열면 그대로(이 기기 메모리에만) · 모집 글·과팅·카드의 칸은 링크까지 막는다(strict) */
      await page.click('#tm-roles .chip[data-v="디자인"]');
      await page.click('#tm-need .chip[data-v="3"]');
      await page.click('#tm-price .chip[data-v="5"]');
      await page.fill('#tm-body-in', '포트폴리오 https://example.com 보고 연락 주세요');
      const strict = await page.evaluate(() => [!document.getElementById('tm-body-in-contact').hidden, document.getElementById('tm-body-in-contact').textContent]);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(400);
      await page.click('#sc-fab');
      await page.waitForTimeout(400);
      eq([strict, await page.evaluate(() => [[...document.querySelectorAll('#tm-roles .chip.active')].map((c) => c.dataset.v), scPicked('tm-need'), scPicked('tm-price'), document.getElementById('tm-roles').getAttribute('role'), document.getElementById('tm-roles').getAttribute('aria-label')])],
        [[true, '연락처·링크는 적을 수 없어요'], [['디자인'], '3', '5', 'group', '찾는 역할']], '🔴 모집 글 칸은 링크까지 막는다(서버 strict) · 고른 칩(역할 · 몇 명 · 값)은 X 로 닫았다 열어도 그대로 · 칩 묶음에 이름(role=group)');
    }
    await page.fill('#tm-title', '기획자 구해요');
    await page.fill('#tm-body-in', '개발 둘이 있어요');
    await page.click('#sc-write-go');
    await page.waitForTimeout(700);
    eq(lastRpc('team_post_create') && [lastRpc('team_post_create').body.p_price, Object.keys(lastRpc('team_post_create').body).sort()],
      [5, ['p_activity_id', 'p_activity_title', 'p_body', 'p_days', 'p_need', 'p_price', 'p_roles', 'p_same_school', 'p_title']], '🔴 모집 글 쓰기가 내가 고른 값(5)을 보낸다 · 보내는 칸은 정해진 것뿐');
    eq(await page.evaluate(async () => { tmCardFoot({ id: 'act-1' }); await new Promise((r) => setTimeout(r, 400)); return tmCardFoot({ id: 'act-1' }); }), '팀원 모집 2', '공고 카드 아랫줄 — 그 공고의 모집 글 수');
    /* 공고 시트에 붙는 줄 — 실제 장학 시트를 열어 본다 */
    const schId = await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); return s ? s.id : null; });
    await page.waitForTimeout(800);
    ok(!!schId && await page.isVisible('#detail-sheet .sc-attach'), '장학 시트 맨 아래에 커뮤니티 줄이 붙는다', schId);
    ok(/이야기/.test(await page.innerText('#detail-sheet .sc-attach')) && !/팀원 모집/.test(await page.innerText('#detail-sheet .sc-attach')), '… 장학 시트에는 「이야기」만(팀원 모집은 활동 공고에)');
    {
      /* 🔴 공고 시트 아래 커뮤니티 줄은 승인 화면이다(D18 — 둘째 줄의 색·글자를 바꾸려면 시안을 먼저 보여 준다 · R3 검토 — R3 가 시안 없이 진하게·0 숨김으로 바꿨다).
         둘째 줄은 옅은 글자(--text-weak) · 「댓글 n · 언제」(0 이어도 「댓글 0」) — 커뮤니티 안 목록의 S3·S14(0 숨김 · --text-sub)를 여기로 옮기지 않는다 */
      st.refZero = true;
      await page.evaluate((id) => openDetail(id), schId);
      await page.waitForTimeout(900);
      st.refZero = false;
      const d18 = await page.evaluate(() => {
        const s = document.querySelector('#detail-sheet .sc-attach-row small');
        const hex = getComputedStyle(document.documentElement).getPropertyValue('--text-weak').trim();
        const rgb = hex.replace(/^#(..)(..)(..)$/, (m, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`);
        return s ? [s.textContent.trim().replace(/ · .*$/, ' · …'), getComputedStyle(s).color === rgb] : null;
      });
      eq(d18, ['댓글 0 · …', true], '🔴 (D18 승인 화면) 공고 시트 아래 「이야기」 줄 둘째 줄은 그대로 — 「댓글 0 · …」(0 도 보인다) · 옅은 글자(--text-weak) · 바꾸려면 시안을 먼저', d18);
      await page.evaluate((id) => openDetail(id), schId);   // 아래 검사는 댓글 1 인 줄로
      await page.waitForTimeout(900);
    }
    {
      /* 공고 시트에서 연 글 → ‹ = 그 공고 시트, 보던 자리(재설계 R1 · S13 「뒤로 = 온 곳」 · BD-05 받아들임) */
      await page.waitForTimeout(500);
      await page.evaluate(() => { const s = document.getElementById('detail-sheet'); s.scrollTop = s.scrollHeight; });
      await page.waitForTimeout(200);
      const top0 = await page.evaluate(() => document.getElementById('detail-sheet').scrollTop);
      await page.click('#detail-sheet .sc-attach-row[data-cm="open"]');
      await page.waitForTimeout(700);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').hidden, document.getElementById('cpost-h').textContent]), ['cpost', true, '자유게시판'],
        '🔴 공고 시트의 「이야기」 줄을 누르면 시트가 내려가고 글 화면이 열린다(시트 위에 화면을 얹지 않는다)');
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(1100);
      const back = await page.evaluate(() => { const s = document.getElementById('detail-sheet'); return [currentScreen, s.classList.contains('show'), s.querySelector('.sc-attach')?.dataset.refKind || null, s.scrollTop]; });
      eq([back[0], back[1], back[2], Math.abs(back[3] - top0) <= 4], ['community', true, 'scholarship', true], '🔴 ‹ 로 돌아가면 그 장학 시트가 보던 자리(±4px)로 다시 뜬다 — 뒤 화면(목록)도 그대로', [top0, back[3]]);
      ok(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-attach-row[data-cm="open"][data-id="11"]')),
        '🔴 … 초점도 그 시트의 「이야기」 줄로 돌아온다(다시 연 시트에 그 줄이 받아져 붙은 뒤 — 그 사이는 시트 제목 · 전에는 BODY)',
        await page.evaluate(() => document.activeElement && (document.activeElement.className || document.activeElement.tagName)));
    }
    {
      /* 빠르게 돌아와도(이야기 줄 → 120ms 뒤 ‹) 다시 연 시트가 보인다 — 시트를 내리며 걸어 둔 숨김 예약(250ms)이 새로 연 시트를 숨기지 않는다(R1 검토 · app-sheet.js) */
      const quick = await page.evaluate(async () => {
        document.querySelector('#detail-sheet .sc-attach-row[data-cm="open"]').click();
        await new Promise((r) => setTimeout(r, 120));
        const mid = currentScreen;
        scNavBack();
        await new Promise((r) => setTimeout(r, 450));
        const s = document.getElementById('detail-sheet');
        return [mid, currentScreen, s.hidden, s.classList.contains('show'), document.getElementById('sheet-backdrop').hidden];
      });
      eq(quick, ['cpost', 'community', false, true, false], '🔴 공고 시트에서 글을 열고 곧바로(120ms) 돌아와도 다시 연 시트가 보인다 — 내릴 때 걸어 둔 숨김이 새로 연 시트를 숨기지 않는다(「.show 인데 hidden」 인 안 보이는 시트가 없다)');
    }
    {
      /* (BD-05 · S13) 「전체 보기」 → 공고 모아 보기 화면(#screen-cref · 재설계 R4) — 그 공고로 묻는다 · 머리 = 공고 이름(앱 자료) · 둘째 줄 「이야기」 · 줄 = 피드 줄(섞인 목록 — 게시판 이름) ·
         아래 탭은 보이고 「커뮤니티」 켜짐 · 쓰기 알약 「이야기 쓰기」(→ 공고 이야기 쓰기 화면 · 그 공고가 붙는다) · ‹ = 그 공고 시트(다시 뜬다) · 돌아온 커뮤니티의 알약은 그 탭의 것.
         🔴 전에는 커뮤니티 탭(공고 칩)으로 가 아래 탭이 바뀌고 공고로 돌아갈 길이 없었다 */
      await page.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다
      const r0 = received.length;
      await page.evaluate(() => { const s = document.getElementById('detail-sheet'); s.scrollTop = s.scrollHeight; });
      await page.click('#detail-sheet .sc-attach [data-cm="ref-all"]');
      await page.waitForTimeout(900);
      const asked = received.slice(r0).some((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)ref_kind=eq\.scholarship(?:&|$)/.test(r.query) && r.query.includes('ref_id=eq.' + String(schId)) && /(?:^|&)limit=50(?:&|$)/.test(r.query));
      const cref = await page.evaluate((id) => {
        const s = allScholarships().find((x) => String(x.id) === id);
        return [currentScreen, document.getElementById('cref-h').textContent === String(s && s.name), document.getElementById('cref-sub').textContent, document.getElementById('detail-sheet').classList.contains('show'),
          [...document.querySelectorAll('#cref-list .sc-post')].map((b) => [b.dataset.id, (b.querySelector('.sc-row-ctx') || {}).textContent || '', b.querySelectorAll('.sc-post-ref').length]),
          document.getElementById('bottom-nav').hidden, (document.querySelector('.nav-item.active') || { dataset: {} }).dataset.nav, document.activeElement && document.activeElement.id];
      }, String(schId));
      const fab = await page.evaluate(() => { const f = document.getElementById('sc-fab'); return [!f.hidden && getComputedStyle(f).display !== 'none', f.textContent]; });
      /* 누를 것이 없으면(되돌아간 판) 넘어지지 않고 아래 대조가 빨개진다 */
      if (fab[0] && await page.evaluate(() => currentScreen === 'cref')) await page.click('#sc-fab');
      await page.waitForTimeout(600);
      const write = await page.evaluate((id) => [currentScreen, document.getElementById('cwrite-h').textContent, ((document.querySelector('#cwrite-body .sc-post-ref') || {}).textContent || '') === String((allScholarships().find((x) => String(x.id) === id) || {}).name)], String(schId));
      if (await page.$('#screen-cwrite:not([hidden]) .sub-back')) await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      const atRef = await page.evaluate(() => [currentScreen, document.getElementById('sc-fab').textContent]);   // 쓰기 화면에서 돌아오면 알약도 그 화면 것(쓰기 화면이 그린 탭 알약이 남지 않는다 — scNavBack 이 다시 그린다)
      if (await page.$('#screen-cref:not([hidden]) .sub-back')) await page.click('#screen-cref .sub-back');
      await page.waitForTimeout(1100);
      const back = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sc-attach') || { dataset: {} }).dataset.refKind || null,
        document.getElementById('sc-fab').textContent]);
      eq([asked, cref, fab, write, atRef, back],
        [true, ['cref', true, '이야기', false, [['11', '자유게시판', 0]], false, 'community', 'cref-h'], [true, '이야기 쓰기'], ['cwrite', '공고 이야기', true], ['cref', '이야기 쓰기'], ['community', true, 'scholarship', '모집 글 쓰기']],
        '🔴 (BD-05) 「전체 보기」 → 공고 모아 보기 화면(그 공고로 묻는다 · 머리 = 공고 이름 · 「이야기」 · 줄 맨 위 게시판 이름 · 줄마다 같은 공고 이름을 되풀이하지 않는다 · 아래 탭 「커뮤니티」 · 초점은 제목) · 알약 「이야기 쓰기」 → 공고 이야기 쓰기(그 공고) · 돌아오면 알약은 다시 「이야기 쓰기」 · ‹ 로 그 공고 시트가 다시 뜨고 커뮤니티 알약은 그 탭의 것');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);
    const actUrl = await page.evaluate(async () => {
      if (typeof loadActivities === 'function') await loadActivities();
      const list = (typeof activitiesForMe === 'function' ? activitiesForMe() : []) || [];
      const n = list[0] || (liveActivities || [])[0];
      if (n) openActivityDetail(n.url);
      return n ? n.url : null;
    });
    await page.waitForTimeout(900);
    ok(!!actUrl && /팀원 모집/.test(await page.innerText('#detail-sheet .sc-attach').catch(() => '')) && await page.isVisible('#detail-sheet [data-tm="ref-compose"]'), '🔴 활동 시트에는 「팀원 모집」 줄과 「팀원 모집 글 쓰기」가 붙는다', actUrl);
    {
      /* 활동 시트에서 연 글 → 오른쪽으로 쓸어(TouchEvent) 돌아오면 그 활동 시트(번호가 있는 글은 번호와 주소가 달라 주소로 다시 연다) */
      await page.click('#detail-sheet .sc-attach-row[data-cm="open"]');
      await page.waitForTimeout(700);
      const mid = await page.evaluate(() => currentScreen);
      await swipeRight(page, { x: 200, y: 450 });
      await page.waitForTimeout(1000);
      eq([mid, await page.evaluate(() => { const s = document.getElementById('detail-sheet'); return [currentScreen, s.classList.contains('show'), !!s.querySelector('.act-sheet'), s.querySelector('.sc-attach')?.dataset.refUrl || null]; })],
        ['cpost', ['community', true, true, actUrl]], '🔴 활동 시트의 「이야기」 줄 → 글 화면 → 오른쪽으로 쓸면 그 활동 시트가 다시 뜬다');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    await ctx.close();
});

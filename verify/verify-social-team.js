/* 커뮤니티 화면 검사 — [5] 팀 모집  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [5] 팀 모집 — 지원 · 공고 시트에 붙는 줄 · 공고 시트에서 연 글 → 돌아오면 그 시트(보던 자리 · 초점은 그 「이야기」 줄 · 곧바로 돌아와도 시트가 보인다)
         · (재설계 R2) 고른 탭·칩은 이 기기에 기억(막힌 기기에서도 넘어지지 않는다) · 칩 줄 오른쪽 「내 모집 n ›」 → #screen-cmine
         · (재설계 R5 · 팀 모집 P0 — synthesis 4-2) 목록 한 줄(RC-02 · 줄 전체가 단추 하나 · D-5 · 내 상태 칩) · 모집 글 화면(RC-01 · #screen-cteam · 이름표-값 · 본문 전체 · 행동 막대) ·
           지원 시트(RC-03 · 무엇에 · 맡을 역할 · 한마디 0/300 · 보낸 뒤 「지원함 · …까지」) · 기한·끝난 낱말(RC-04) · 「내 모집」 내 팀·내 지원(RC-05) · 새 소식 갈 곳(RC-06) ·
           쓰기 화면 공고 고르기·마감 칩·역할 6개(RC-07) · 공고 시트 「팀원 모집」 줄 → 모집 글 화면 · 「전체 보기」 → 공고 모아 보기 「팀원 모집」 탭(RC-08) · 받기 두 번 · 거절 까닭 시트(RC-12)
     [5-2] (재설계 R9a · 팀 모집 P1) RC-11 찾기·거르기(그림 · 시트 · roles=ov · school=eq · or=ilike · 마감 임박 · 「… ×」 · 「a,b)」 · 맞는 글이 없어요 · 초기화) ·
           RC-15 「팀 구해요」(내 카드 줄 · 역할 칩 · 카드 줄 단추 하나 · 카드 상세 · 영입 제안 시트 · 글이 없으면 쓰고 돌아옴 · 고른 팀 기억)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3] 학교 확인·닉네임 · [4] 추천을 마친 학생(FILL.verified·board) — 로그인한 채 켜고 커뮤니티를 연 뒤 「자유게시판」 칩을 누른다
   (한 파일이던 때 [4] 가 자유게시판 칩으로 끝냈다 — [5] 는 이 기기에 기억한 칩(자유게시판)을 잰다 · 기억은 앱이 쓴 것을 재야 하므로 손으로 넣지 않고 누른다).
   🔴 팀 모집의 새 검사(R5 · RC-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-team.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, received, st, now, inH, inDays, rpcs, lastRpc, swipeRight, swipeDown, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 팀 모집', fill: ['verified', 'board'], minSent: 15 }, async ({ onPort, errors, newPage, settle, tab }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    await page.click('#cm-boards .chip:has-text("자유게시판")');   // 한 파일이던 때 [4] 의 끝 — [5] 가 이 기기에 기억한 칩을 잰다
    await page.waitForTimeout(600);
    const textOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);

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
      /* 칩 = 보기만(모집 글 · 팀 구해요) · 받은·보낸 신청(내 것)은 칩 줄 오른쪽 「내 모집 n ›」 → 「내 모집」 화면(#screen-cmine · S2 · RC-05) */
      eq(await page.evaluate(() => { const s = document.querySelector('.sc-slot [data-tm="mine"]'), r = s && s.getBoundingClientRect();
        return [[...document.querySelectorAll('#tm-subs .chip')].map((c) => c.textContent.trim()), !!s && s.textContent.replace(/\s+/g, ' ').trim(), !!r && r.right <= innerWidth]; }),
        [['모집 글', '팀 구해요'], '내 모집 답할 것 1›', true], '🔴 팀 모집 칩은 보기 둘뿐 · 오른쪽 칸 「내 모집 1 ›」(답할 것 = 받은 지원 1 · 낭독기 「내 모집 답할 것 1」) · 화면 안');
      await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); document.querySelector('.sc-slot [data-tm="mine"]').click(); });
      await page.waitForTimeout(700);
      const mine = await page.evaluate(() => [currentScreen, document.getElementById('cmine-h').textContent, document.activeElement && document.activeElement.id,
        /하람/.test(document.getElementById('cmine-body').innerText), document.querySelectorAll('#cmine-body [data-tm="answer"][data-ok="1"]').length, document.querySelectorAll('#cmine-body [data-tm="decline"]').length,
        document.getElementById('bottom-nav').hidden]);
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      eq([mine, await page.evaluate(() => [currentScreen, sc.tab, !!document.activeElement && document.activeElement.matches('.sc-slot [data-tm="mine"]')])],
        [['cmine', '내 모집', 'cmine-h', true, 1, 1, false], ['community', 'team', true]], '🔴 「내 모집 ›」 → 「내 모집」 화면(받은 지원 · 거절/받기 · 아래 탭은 보인다) · ‹ 로 돌아오면 팀 모집 탭 그대로 · 초점은 그 단추로(누른 단추를 넘긴다)');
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
      eq([/문제가 생겼어요/.test(f) && /다시 불러오기/.test(f) && !/올린 모집 글이 없어요|지원한 팀이 없어요/.test(f), /하람/.test(g)], [true, true],
        '… 「내 모집」을 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기 · 누르면 그 화면만 다시 받는다');
    }
    ok(/표본 공모전/.test(await page.innerText('#tm-body')), '붙은 공고 이름이 함께 보인다');
    {
      /* (RC-02 · S3) 목록 한 줄 — 줄 전체가 단추 하나(안에 다른 단추 없음 — 지원하기·신고·차단·팀 방은 모집 글 화면으로) · 첫 줄 「D-5」 + 공고 이름 · 목록 항목 ·
         「신고·차단」 글자 없음 · 390×844 에 넉 줄이 들어간다(전에는 두 줄 — 본문 미리보기·단추 줄) */
      const row = await page.evaluate(() => { const rows = [...document.querySelectorAll('#tm-body .sc-post')];
        return [rows.length, rows.every((b) => b.tagName === 'BUTTON' && b.dataset.tm === 'open' && b.querySelectorAll('button, a').length === 0 && b.parentElement.getAttribute('role') === 'listitem'),
          rows[0] && (rows[0].querySelector('.tm-row-top .tm-due') || {}).textContent, rows[0] && (rows[0].querySelector('.tm-row-top .sc-row-ctx') || {}).textContent,
          /신고|차단/.test(document.getElementById('tm-body').innerText), rows[0] ? rows[0].querySelectorAll('.sc-post-body').length : -1]; });
      await page.setViewportSize({ width: 390, height: 844 });
      const four = await page.evaluate(() => {
        const box = document.querySelector('#tm-body [role="list"]'), p = (tm.posts || [])[0];
        if (!box || !p) return null;
        const keep = box.innerHTML;
        box.innerHTML = [1, 2, 3, 4].map((i) => `<div role="listitem">${tmPostHtml(Object.assign({}, p, { id: 900 + i }))}</div>`).join('');
        appScrollTo(0);
        const last = box.querySelectorAll('.sc-post')[3].getBoundingClientRect();
        box.innerHTML = keep;
        return [Math.round(last.bottom), innerHeight];
      });
      await page.setViewportSize({ width: 390, height: 900 });
      eq([row, !!four && four[0] <= four[1]], [[1, true, 'D-5', '표본 공모전', false, 0], true],
        '🔴 (RC-02) 목록 줄은 단추 하나(안에 단추 0 · 목록 항목) · 첫 줄 「D-5」 + 공고 이름 · 본문 미리보기 없음 · 「신고·차단」 글자 없음 · 390×844 에 넉 줄', four);
    }
    /* 「n명 찾는 중」은 열린 글에만 — 일찍 마감한 글에 「2명 찾는 중」과 「마감」이 같이 뜨던 어긋남(2026-12-06 말 다듬기 리뷰) */
    eq(await page.evaluate(() => {
      const txt = (p) => {
        const d = document.createElement('div');
        d.innerHTML = tmPostHtml(Object.assign({ id: 9, title: '모집', body: '본문', nickname: '나래', school: '한국대학교', created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 9 * 86400000).toISOString(), roles: [], price: 0, mine: false }, p));
        return d.textContent.replace(/\s+/g, ' ');
      };
      const closed = txt({ status: 'closed', need: 3, joined: 1 }), open = txt({ status: 'open', need: 3, joined: 1 });
      return [/찾는 중/.test(closed), /마감/.test(closed), /2명 찾는 중/.test(open), /마감/.test(open)];
    }), [false, true, true, false], '🔴 「n명 찾는 중」은 열린 글에만 보인다 — 일찍 마감한 글에는 「마감」 하나만');
    eq(await page.$$eval('#tm-body .sc-post .sc-stub', (els) => els.map((e) => [e.getAttribute('aria-label'), e.querySelector('b').textContent])), [['지원 값 토큰 3', '3']],
      '🔴 모집 글마다 그 글의 지원 값(올린 사람이 정한 것)이 값 꼬리표로 보인다 — 눈에는 숫자, 낭독기에는 한 문장');
    ok(await page.evaluate(() => { const s = document.querySelector('#tm-body .sc-stub b'), m = document.querySelector('#tm-body .sc-post-meta'); return parseFloat(getComputedStyle(s).fontSize) > parseFloat(getComputedStyle(m).fontSize) * 1.5; }),
      '… 값이 줄글(회색 작은 글씨)보다 뚜렷이 크다 — 전에는 그 줄글 끝에 묻혀 있었다');
    {
      /* (RC-01 · S6) 모집 글 화면 — 줄을 누르면 #screen-cteam(아래 탭 숨김 · 제목에 초점) · 머리 「팀 모집」 + 둘째 줄 붙은 공고 · ⋮(남의 글 — 신고 · 이 사람 차단) ·
         몸: 「모집 중」·「모집 D-5」 → 제목 → 메타 → 이름표-값(찾는 역할 · 모집 마감 · 지원 값) → 본문 **끝까지**(600자) · 아래 행동 막대(「토큰 3」 + 「지원하기」) — 굴려도 막대 자리 그대로 */
      st.teamBody = '본문'.repeat(299) + '끝글';
      const tp0 = received.filter((r) => r.path === '/rest/v1/team_posts_v').length;
      await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); document.querySelector('#tm-body .sc-post[data-id="31"]').click(); });
      await page.waitForTimeout(900);
      const asked = received.filter((r) => r.path === '/rest/v1/team_posts_v').slice(tp0).some((r) => /(?:^|&)id=eq\.31(?:&|$)/.test(r.query) && /(?:^|,)body(?:,|&|$)/.test(r.query));
      const scr = await page.evaluate(() => {
        const kv = [...document.querySelectorAll('#cteam-body .tm-kv > div')].map((d) => d.querySelector('dt').textContent + ':' + d.querySelector('dd').textContent);
        return [currentScreen, document.getElementById('bottom-nav').hidden, document.activeElement && document.activeElement.id, document.getElementById('cteam-h').textContent, document.getElementById('cteam-sub').textContent,
          ((document.querySelector('#cteam-body .tm-head-line') || {}).textContent || '').replace(/\s+/g, ' ').trim(), kv.map((x) => x.replace(/\d+\.\d+\([^)]+\)/, '날짜')),
          (document.querySelector('#cteam-body .sc-body') || {}).textContent === '본문'.repeat(299) + '끝글', !!document.querySelector('#cteam-acts [data-tm="post-menu"]'),
          ((document.querySelector('#cteam-foot .sc-actbar-info') || {}).textContent || '').replace(/\s+/g, ' ').trim(), ((document.querySelector('#cteam-foot [data-tm="apply"]') || {}).textContent || '').trim(),
          /신고|차단/.test(document.getElementById('cteam-body').innerText)];
      });
      const bar0 = await page.evaluate(() => Math.round(document.getElementById('cteam-foot').getBoundingClientRect().top));
      await page.evaluate(() => appScrollTo(appScroller().scrollHeight));
      await page.waitForTimeout(200);
      const bar1 = await page.evaluate(() => Math.round(document.getElementById('cteam-foot').getBoundingClientRect().top));
      await page.evaluate(() => appScrollTo(0));
      await page.click('#cteam-acts [data-tm="post-menu"]');
      await page.waitForTimeout(300);
      const menu = await page.$$eval('#detail-sheet .sc-menu-item', (els) => els.map((e) => e.textContent.trim()));
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(300);
      eq([asked, scr, Math.abs(bar1 - bar0) <= 1, menu],
        [true, ['cteam', true, 'cteam-h', '팀 모집', '표본 공모전', '모집 중모집 D-5', ['찾는 역할:디자인 · 2명 더', '모집 마감:날짜', '지원 값:토큰 3'], true, true, '토큰 3', '지원하기', false], true, ['신고', '이 사람 차단', '닫기']],
        '🔴 (RC-01) 줄 → 모집 글 화면(그 글 하나를 본문까지 묻는다 · 아래 탭 숨김 · 제목에 초점 · 머리 「팀 모집」·붙은 공고) · 「모집 중」「모집 D-5」 · 이름표-값 · 본문 끝까지 · ⋮(신고 · 이 사람 차단) · 막대 「토큰 3」+「지원하기」(굴려도 그 자리) · 몸에 신고·차단 글자 없음', [bar0, bar1]);
      st.teamBody = null;
      /* (R7 검토 ③) 이번 주 무료가 남았으면 막대 굵은 줄은 실제로 나갈 것 「무료 1번」 + 작게 「토큰 3 대신」(단추 「무료 1번 쓰고 지원」 · 값 줄과 같은 말 · 과팅 막대와 scBarValue 한 곳) — 전에는 굵게 「토큰 3」 */
      st.freeLeft.team_apply = 2;
      await page.evaluate(async () => { await scLoadWallet(); sc.page.cteam.draw({ quiet: true }); });
      await page.waitForTimeout(700);
      const freeBar = await page.evaluate(() => [((document.querySelector('#cteam-foot .sc-actbar-info b') || {}).textContent || ''), ((document.querySelector('#cteam-foot .sc-actbar-info small') || {}).textContent || '')]);
      st.freeLeft.team_apply = 0;
      await page.evaluate(async () => { await scLoadWallet(); sc.page.cteam.draw({ quiet: true }); });
      await page.waitForTimeout(700);
      eq([freeBar, await page.evaluate(() => ((document.querySelector('#cteam-foot .sc-actbar-info') || {}).textContent || '').replace(/\s+/g, ' ').trim())], [['무료 1번', '토큰 3 대신'], '토큰 3'],
        '🔴 (R7 검토 ③) 무료가 남았으면 막대 굵은 줄 「무료 1번」 · 작게 「토큰 3 대신」(실제로 나갈 것) · 다 쓰면 다시 「토큰 3」', freeBar);
    }
    {
      /* (R3 · W17 · S11 → RC-03) 지원 시트 — 머리 「지원」 + 오른쪽 구석 잔액 「지금 30」 · 무엇에(글 제목 · 「공고 · 팀장 나래」) · 맡을 역할(역할 하나뿐 → 골라 둠) · 한마디 「0/300」 ·
         값 줄은 주 단추 **바로 위** 한 줄 · 회색 상자·설명 석 줄 없음 */
      await page.click('#cteam-foot [data-tm="apply"]');
      await page.waitForTimeout(400);
      eq(await page.evaluate(() => { const c = document.querySelector('#detail-sheet .sc-cost'), go = document.querySelector('#detail-sheet [data-tm="apply-send"]');
        return [(document.querySelector('#detail-sheet .sc-sheet-head .sc-now') || {}).textContent, c && c.textContent.trim(), !!c && c.nextElementSibling === go, !!c && getComputedStyle(c).backgroundColor === 'rgba(0, 0, 0, 0)',
          document.querySelectorAll('#detail-sheet .sc-lead').length]; }),
        ['지금 30', '토큰 3개 · 받아 주면 쓰이고, 거절이나 사흘 무응답이면 돌아와요', true, true, 0],
        '🔴 지원 시트가 그 글의 값과 내 잔액을 말한다 — 잔액은 머리 구석 「지금 30」 · 값 줄(토큰 3개 · 언제 쓰이고 돌아오나)은 단추 바로 위 한 줄 · 회색 상자·설명 줄 없음(W17)');
      eq(await page.$eval('[data-tm="apply-send"]', (b) => b.textContent.trim()), '토큰 3개 맡기고 지원', '🔴 보내는 단추가 무엇이 나가는지 말한다(여는 단추와 같은 「지원하기」가 아니다)');
      ok(await page.evaluate(() => /없음/.test(scStub('지원 값', 0)) && !/무료/.test(scStub('지원 값', 0))), '값이 0 인 글의 꼬리표도 「값 없음」이다(칩·안내와 같은 말 — 「무료」는 이번 주 무료 횟수에만 쓴다)');
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .tm-target b') || {}).textContent || '').includes('디자이너 구해요'),
        ((document.querySelector('#detail-sheet .tm-target small') || {}).textContent || '').trim(), [...document.querySelectorAll('#tm-arole .chip')].map((c) => c.textContent + (c.classList.contains('active') ? '*' : '')),
        document.getElementById('tm-arole') && document.getElementById('tm-arole').getAttribute('role'), (document.getElementById('tm-msg-n') || {}).textContent]);
      await page.fill('#tm-msg', '디자인 가능해요');
      const count = await page.evaluate(() => (document.getElementById('tm-msg-n') || {}).textContent);
      await swipeDown(page, '#detail-sheet');
      await page.waitForTimeout(400);
      await page.click('#cteam-foot [data-tm="apply"]');
      await page.waitForTimeout(400);
      eq([sheet, count, await page.evaluate(() => [(document.getElementById('tm-msg') || {}).value, (document.getElementById('tm-msg-n') || {}).textContent])],
        [['지원', true, '표본 공모전 · 팀장 나래', ['디자인*'], 'group', '0/300'], '8/300', ['디자인 가능해요', '8/300']],
        '🔴 (RC-03) 지원 시트 — 제목 「지원」 · 무엇에(글 제목 · 「표본 공모전 · 팀장 나래」) · 맡을 역할 칩(하나뿐이면 골라 둠 · 묶음 이름) · 한마디 「0/300」(치는 대로) · 쓸어 내렸다 다시 열어도 한마디 그대로');
      await page.click('[data-tm="apply-send"]');
      await page.waitForTimeout(900);
      const after = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'),
        ((document.querySelector('#cteam-foot .btn[aria-disabled="true"]') || {}).textContent || '').replace(/\s+/g, ' ').trim(), !!document.querySelector('#cteam-foot [data-tm="cancel"]'),
        !document.querySelector('#cteam-foot [data-tm="apply"]'), ((document.querySelector('#tm-body .sc-post[data-id="31"] .tm-state') || {}).textContent || '').trim(),
        !!document.activeElement && document.activeElement.matches('#cteam-foot .sc-actbar > .btn:last-child')]);
      eq(lastRpc('team_apply') && lastRpc('team_apply').body, { p_post: 31, p_message: '디자인 가능해요', p_role: '디자인' }, '지원 — 보내는 칸은 글 번호·한마디·🔴 (RC-03) 맡을 역할(값은 보내지 않는다 — 서버가 그 글의 값을 쓴다)');
      eq([after[0], after[1], /^지원함 · \d+\.\d+ \d\d:\d\d까지$/.test(after[2]), after[3], after[4], after[5], after[6]], ['cteam', false, true, true, true, '지원함', true],
        '🔴 (RC-03 · RC-04 · RC-01) 보내면 시트만 내려가고 모집 글 화면 그대로 — 막대가 「지원함 · 12.26 14:20까지」(꺼진 꼴 · 요일 없이) + 「거두기」 · 밑에 깔린 목록 그 줄도 「지원함」(다시 받지 않고 그 줄만) · 🔴 (R5 검토) 막대를 다시 그려도 초점은 BODY 가 아니라 새 막대의 주 단추', after[2]);
      /* (R5 검토) 320px — 「거두기」 + 「지원함 · …까지」가 막대 안에 든다(요일을 붙이면 294px 로 280px 칸을 넘어 단추가 오른쪽 여백 밖으로 밀렸다) */
      await page.setViewportSize({ width: 320, height: 844 });
      await page.waitForTimeout(200);
      const narrow = await page.evaluate(() => { const bar = document.querySelector('#cteam-foot .sc-actbar'), b = bar && bar.querySelector('.btn:last-child');
        return bar && b ? [bar.scrollWidth <= bar.clientWidth, Math.round(b.getBoundingClientRect().right) <= Math.round(bar.getBoundingClientRect().right), bar.scrollWidth, bar.clientWidth] : null; });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(200);
      eq(narrow && narrow.slice(0, 2), [true, true], '🔴 (R5 검토 · 320px) 지원함 막대 — 「거두기」와 「지원함 · …까지」 단추가 막대 칸 안에 든다', narrow);
      /* 거두기 — 두 번 누르기 · 거두면 다시 「지원하기」 */
      const c0 = rpcs('team_offer_cancel').length;
      await page.click('#cteam-foot [data-tm="cancel"]');
      await page.waitForTimeout(200);
      const armed = [await textOf('#cteam-foot [data-tm="cancel"]'), rpcs('team_offer_cancel').length - c0];
      await page.click('#cteam-foot [data-tm="cancel"]');
      await page.waitForTimeout(900);
      const gone = await page.evaluate(() => [!!document.activeElement && document.activeElement.matches('#cteam-foot [data-tm="apply"]'),
        ((document.querySelector('#toast .toast-head') || {}).textContent || '') + '|' + ((document.querySelector('#toast .toast-sub') || {}).textContent || '')]);
      eq([armed, (lastRpc('team_offer_cancel') || {}).body, await textOf('#cteam-foot [data-tm="apply"]'), gone],
        [['한 번 더 누르면 거둬요', 0], { p_offer: 82 }, '지원하기', [true, '신청을 거뒀어요|']],
        '🔴 (S10) 거두기는 두 번 누르기 — 거두면 그 신청을 보내고 막대가 다시 「지원하기」 · 🔴 (R5 검토) 초점은 새 「지원하기」로(BODY 아님) · 지갑이 늘지 않았으면 「돌아왔어요」라고 말하지 않는다(값 0 글 · 지난 주 무료)', gone);
      /* 돌아온 값 말(scBackNote) — 지갑을 새로 받아 늘어난 만큼만: 토큰이 늘면 「토큰 n개가 돌아왔어요」 · 무료 횟수가 늘면 「무료 1번이 돌아왔어요」 · 그대로면 말 없음 */
      eq(await page.evaluate(async () => { const s = scSnap(); return [await scBackNote(s), await scBackNote(Object.assign({}, s, { t: s.t - 3 })), await scBackNote(Object.assign({}, s, { f: s.f - 1 })), await scBackNote({ t: 0, f: 0, known: false })]; }),
        ['', ' · 토큰 3개가 돌아왔어요', ' · 무료 1번이 돌아왔어요', ''], '🔴 (R5 검토) 돌아온 값은 지갑이 늘어난 만큼만 말한다(scBackNote) · 앞 지갑을 몰랐으면 말하지 않는다(0 과 견주면 잔액 전부가 돌아온 것이 된다)');
    }
    {
      /* (RC-12 · D23) 거절된 사람 — 그 글의 막대는 「이번엔 함께 못 해요」(꺼진 꼴) + 까닭 · 지원 단추 없음 · 목록 줄 칩 「거절됨」(서버도 declined_before 로 막는다) */
      st.applied = { message: '디자인 가능해요', role: '디자인', status: 'declined', reason: 'schedule' };
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(800);
      const chip = await textOf('#tm-body .sc-post[data-id="31"] .tm-state');
      await page.click('#tm-body .sc-post[data-id="31"]');
      await page.waitForTimeout(900);
      eq([chip, await page.evaluate(() => [((document.querySelector('#cteam-foot .sc-actbar-info') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
        ((document.querySelector('#cteam-foot .btn[aria-disabled="true"]') || {}).textContent || '').trim(), !!document.querySelector('#cteam-foot [data-tm="apply"]')])],
        ['거절됨', ['거절됨 일정이 안 맞아요', '이번엔 함께 못 해요', false]], '🔴 (RC-12 · D23) 거절된 글 — 목록 칩 「거절됨」 · 막대 「거절됨 · 일정이 안 맞아요」 + 「이번엔 함께 못 해요」(꺼진 꼴) · 「지원하기」 없음');
      eq(await page.evaluate(() => ['declined_before', 'bad_role', 'bad_roles', 'bad_reason'].map((m) => scErrText({ status: 400, json: { message: m } }))),
        ['이 글에는 다시 지원할 수 없어요', '맡을 역할을 다시 골라 주세요', '역할은 6개까지 골라요', '거절 까닭을 다시 골라 주세요'],
        '🔴 (RC-03 · RC-07 · RC-12 · D23) 서버의 새 거절 낱말(0014)이 학생 글자로 — 다시 지원 막기(declined_before) · 맡을 역할 · 역할 수(bad_roles 를 bad_role 로 읽지 않는다) · 거절 까닭');
      st.applied = null;
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(700);
    }
    {
      /* (RC-03 · S7 · R5 검토) 역할이 둘 이상인 글 — 맡을 역할을 고르기 전 「…지원」은 꺼진 꼴(aria-disabled) · 누르면 요청 없이 역할 칩 밑에 까닭 한 줄(🔴 눈에도 —
         손가락으로 누른 뒤의 프로그램 초점은 테두리가 안 보인다) + 초점은 첫 칩 + 낭독기 · 고르면 까닭 줄이 숨고 단추가 켜진다 · 보내는 칸에 고른 역할 */
      st.teamExtra = [{ id: 36, nickname: '나래', school: '한국대학교', activity_id: null, activity_title: null, title: '기획 디자인 구해요', body: '둘 다 구해요', roles: ['기획', '디자인'], need: 2, joined: 0,
        same_school: false, price: 0, status: 'open', created_at: now, expires_at: inDays(6), mine: false, my_offer: null, room_id: null, waiting: 0 }];
      await page.evaluate(() => { tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(700);
      await page.click('#tm-body .sc-post[data-id="36"]');
      await page.waitForTimeout(900);
      await page.click('#cteam-foot [data-tm="apply"]');
      await page.waitForTimeout(400);
      const a0 = rpcs('team_apply').length;
      const before = await page.evaluate(() => { const b = document.querySelector('#detail-sheet [data-tm="apply-send"]'), n = document.getElementById('tm-arole-need');
        return [b && b.getAttribute('aria-disabled'), document.querySelectorAll('#tm-arole .chip.active').length, !!n && n.hidden]; });
      await page.click('#detail-sheet [data-tm="apply-send"]', { force: true });
      await page.waitForTimeout(250);
      const pressed = await page.evaluate(() => { const n = document.getElementById('tm-arole-need'), a = document.activeElement;
        return [!!n && !n.hidden && n.getClientRects().length > 0, n ? n.textContent : null, !!a && a === document.querySelector('#tm-arole .chip'), (document.getElementById('sc-live') || {}).textContent]; });
      const sent0 = rpcs('team_apply').length - a0;
      await page.click('#tm-arole .chip[data-v="디자인"]');
      const chosen = await page.evaluate(() => { const b = document.querySelector('#detail-sheet [data-tm="apply-send"]'), n = document.getElementById('tm-arole-need'); return [b.getAttribute('aria-disabled'), !!n && n.hidden]; });
      await page.click('#detail-sheet [data-tm="apply-send"]');
      await page.waitForTimeout(900);
      eq([before, pressed, sent0, chosen, (lastRpc('team_apply') || {}).body],
        [['true', 0, true], [true, '맡을 역할을 골라 주세요', true, '맡을 역할을 골라 주세요'], 0, [null, true], { p_post: 36, p_message: '', p_role: '디자인' }],
        '🔴 (RC-03 · S7 · R5 검토) 역할 둘인 글 — 고르기 전 단추는 꺼진 꼴 · 누르면 요청 0 · 칩 밑 까닭 줄 「맡을 역할을 골라 주세요」(눈에 보인다) · 초점은 첫 칩 · 낭독기에도 · 고르면 줄이 숨고 단추가 켜진다 · 보내는 칸에 고른 역할', [before, pressed, chosen]);
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
      st.teamExtra = null;
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(700);
    }
    /* (R5 검토) 쓰던 글 지우기는 그 열쇠 하나만 — 글 3 에 지원해도 글 31 에 쓰던 한마디는 남는다 · 「:」로 끝나는 묶음 열쇠(쓰기 화면)는 그 묶음 전부 */
    eq(await page.evaluate(() => { const keep = sc.drafts; sc.drafts = { 'tm:msg:3': 'a', 'tm:msg:31': 'b', 'tm:new:title': 'c', 'tm:new:body': 'd', x: 'e' };
      scDraftClear('tm:msg:3'); const one = Object.keys(sc.drafts).sort(); scDraftClear('tm:new:'); const all = Object.keys(sc.drafts).sort(); sc.drafts = keep; return [one, all]; }),
      [['tm:msg:31', 'tm:new:body', 'tm:new:title', 'x'], ['tm:msg:31', 'x']], '🔴 (R5 검토) scDraftClear — 「:」로 끝나지 않는 열쇠는 그 하나만 지운다(앞글자가 같은 다른 글의 쓰던 한마디·고른 역할은 남는다)');
    /* (RC-04) 답 기한 · 끝난 낱말 — 관점별(보낸 쪽 · 받은 쪽) · 끝난 까닭(ended_by)으로 가른다 · 「거둔」 낱말은 글 마감에 쓰지 않는다 */
    eq(await page.evaluate(() => {
      const h = (x) => new Date(Date.now() + x * 3600000).toISOString();
      const base = { id: 1, kind: 'apply', held_tokens: 3, held_free: false };
      const w = (o) => tmOfferWord(Object.assign({}, base, o));
      return [tmDue(h(22.2)).text, /^\d+\.\d+\([^)]+\) \d\d:\d\d까지$/.test(tmDue(h(72)).text), tmDue(h(0.68)).text, tmDue(h(-1)).text, tmDue(h(22.2), true).text, tmDue(h(22.2)).soon, tmDue(h(72)).soon,
        w({ status: 'cancelled', ended_by: 'post', incoming: false }), w({ status: 'cancelled', ended_by: 'sender', incoming: false }), w({ status: 'cancelled', ended_by: null, incoming: false }),
        w({ status: 'expired', incoming: false, held_free: true, held_tokens: 0, created_at: new Date().toISOString() }), w({ status: 'expired', incoming: false, held_free: true, held_tokens: 0, created_at: h(-24 * 8) }),
        [tmIsoWeek('2026-12-28T00:30:00Z'), tmIsoWeek('2026-12-27T23:30:00Z'), tmIsoWeek('2026-12-27T14:59:59Z'), tmIsoWeek('2026-12-27T15:00:01Z'), tmIsoWeek('2021-01-03T12:00:00Z'), tmIsoWeek('2021-01-03T15:30:00Z'), tmIsoWeek('2020-12-31T12:00:00Z')],
        w({ status: 'declined', reason: 'schedule', incoming: false }), w({ status: 'declined', reason: 'none', incoming: false }),
        w({ status: 'accepted', incoming: false }), w({ status: 'expired', incoming: true, held_tokens: null }), w({ status: 'declined', reason: 'filled', incoming: true }), w({ status: 'cancelled', ended_by: 'post', incoming: true }),
        w({ status: 'cancelled', ended_by: 'sender', incoming: true })];
    }), ['22시간 남음', true, '40분 남음', '기한 지남', '22시간 안에 답', true, false,
      '글이 마감됨 · 토큰 3 돌려받음', '거둠 · 토큰 3 돌려받음', '끝남 · 토큰 3 돌려받음', '답 없음 · 무료 1번 돌려받음', '답 없음', ['2026-53', '2026-53', '2026-52', '2026-53', '2020-53', '2021-1', '2020-53'], '거절됨 · 일정이 안 맞아요', '거절됨',
      '팀 합류', '기한 지남', '거절함 · 자리가 찼어요', '마감으로 끝남', '상대가 거둠'],
      '🔴 (RC-04) 기한 — 하루 넘으면 「12.09(화) 14:20까지」 · 하루 안 「22시간 남음」(빨강) · 한 시간 안 「40분 남음」 · 받은 쪽 「22시간 안에 답」 / 끝난 낱말 — 글 마감 「글이 마감됨」(「거둔」 아님) · 거둠 · 옛 줄 「끝남」 · 돌아온 몫은 지갑 내역과 같은 낱말 「돌려받음」(R11) · 무료면 「무료 1번」(🔴 이번 주에 보낸 것만 — 서버는 맡긴 주에 끝나야 횟수를 되돌린다 · 🔴 (R10 · W12) 한국 ISO 주 — 일요일 23:59:59 KST 는 지난주 · 월요일 0시 KST 부터 새 주(서버 social_week_key 와 같다)) · 거절 까닭 · 받은 쪽 「기한 지남」(돌아온 값 말 없음) · 「거절함」 · 「마감으로 끝남」 · 「상대가 거둠」');
    /* 모집 글 쓰기 — 지원 값을 올리는 사람이 정한다 · (R3 · S7) 가운데 쓰기 알약 「모집 글 쓰기」 → 쓰기 화면 */
    await page.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다(알림이 떠 있는 동안은 숨는다)
    eq(await page.evaluate(() => (document.getElementById('sc-fab') || {}).textContent), '모집 글 쓰기', '(R3) 팀 모집 탭의 쓰기 알약은 「모집 글 쓰기」');
    await page.click('#sc-fab');
    await page.waitForTimeout(400);
    eq(await page.$$eval('#tm-price .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : ''))),
      ['값 없음', '토큰 1', '토큰 2*', '토큰 3', '토큰 5', '토큰 10', '토큰 15', '토큰 20'], '🔴 값 고르기 — 0 부터 서버가 준 위(20)까지 · 처음 골라 둔 값도 서버 표의 것(2)');
    {
      /* 칩도 쓰던 글처럼 남는다(S7 · RC-07) — 역할 · 몇 명 · 값을 고르고 X 로 닫았다 다시 열면 그대로(이 기기 메모리에만) · 모집 글·과팅·카드의 칸은 링크까지 막는다(strict).
         (재설계 R10 · RC-09) 몇 명은 역할마다 — 역할을 고르기 전에는 옛 「몇 명」 칩 한 줄 · 역할을 고르면 그 자리가 「역할마다 몇 명」(역할마다 −/+ · 1명부터 · − 는 1에서 꺼진 꼴) */
      const needs0 = await page.evaluate(() => [!!document.querySelector('#tm-needs-row #tm-need'), !!document.querySelector('#tm-needs-row .tm-needs')]);
      await page.click('#tm-roles .chip[data-v="디자인"]');
      await page.waitForTimeout(100);
      const needRows = () => page.evaluate(() => [...document.querySelectorAll('#tm-needs-row .tm-need-row')].map((r) => [r.querySelector('.tm-need-role').textContent, r.querySelector('.tm-need-n').textContent,
        r.querySelector('[data-d="-1"]').getAttribute('aria-disabled'), r.querySelector('[data-d="1"]').getAttribute('aria-label')]));
      const needs1 = [await page.evaluate(() => !!document.querySelector('#tm-needs-row #tm-need')), await needRows()];
      await page.click('#tm-needs-row [data-tm="need-step"][data-role="디자인"][data-d="1"]');
      await page.click('#tm-needs-row [data-tm="need-step"][data-role="디자인"][data-d="1"]');
      await page.waitForTimeout(150);   // 낭독기 줄은 40ms 뒤에 채운다(scSay)
      const needs3 = [await needRows(), await page.evaluate(() => [(document.getElementById('sc-live') || {}).textContent, document.activeElement && document.activeElement.matches('[data-tm="need-step"][data-role="디자인"][data-d="1"]')])];
      eq([needs0, needs1, needs3], [[true, false], [false, [['디자인', '1명', 'true', '디자인 한 명 더']]], [[['디자인', '3명', null, '디자인 한 명 더']], ['디자인 3명', true]]],
        '🔴 (R10 · RC-09) 역할을 고르기 전엔 「몇 명」 칩 · 역할을 고르면 「역할마다 몇 명」(그 역할 1명 · − 는 꺼진 꼴) · + 두 번 → 3명(낭독기에도 · 초점은 누른 + 그대로 — 줄을 다시 그려도)', [needs0, needs1, needs3]);
      await page.click('#tm-price .chip[data-v="5"]');
      await page.fill('#tm-body-in', '포트폴리오 https://example.com 보고 연락 주세요');
      const strict = await page.evaluate(() => [!document.getElementById('tm-body-in-contact').hidden, document.getElementById('tm-body-in-contact').textContent]);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(400);
      await page.click('#sc-fab');
      await page.waitForTimeout(400);
      eq([strict, await page.evaluate(() => [[...document.querySelectorAll('#tm-roles .chip.active')].map((c) => c.dataset.v), [...document.querySelectorAll('#tm-needs-row .tm-need-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
        scPicked('tm-price'), document.getElementById('tm-roles').getAttribute('role'), document.getElementById('tm-roles').getAttribute('aria-label')])],
        [[true, '연락처·링크는 적을 수 없어요'], [['디자인'], ['디자인 − 3명 +'], '5', 'group', '찾는 역할']], '🔴 모집 글 칸은 링크까지 막는다(서버 strict) · 고른 칩(역할 · 역할마다 몇 명 · 값)은 X 로 닫았다 열어도 그대로 · 칩 묶음에 이름(role=group)');
    }
    {
      /* (RC-07) 역할은 6개까지 — 일곱째는 켜지지 않고 「6개까지」(낭독기에도) · 하나 끄면 줄이 숨는다 */
      for (const r of ['기획', '개발', '영상', '발표', '자료조사']) await page.click(`#tm-roles .chip[data-v="${r}"]`);
      await page.click('#tm-roles .chip[data-v="마케팅"]');
      await page.waitForTimeout(150);
      const seven = await page.evaluate(() => [document.querySelectorAll('#tm-roles .chip.active').length, document.querySelector('#tm-roles .chip[data-v="마케팅"]').classList.contains('active'),
        !document.getElementById('tm-roles-max').hidden, document.getElementById('tm-roles-max').textContent, (document.getElementById('sc-live') || {}).textContent]);
      await page.click('#tm-roles .chip[data-v="자료조사"]');
      const hid = await page.evaluate(() => document.getElementById('tm-roles-max').hidden);
      await page.click('#tm-roles .chip[data-v="자료조사"]');
      eq([seven, hid], [[6, false, true, '6개까지', '6개까지'], true], '🔴 (RC-07) 찾는 역할은 6개까지(서버 team_roles_ok) — 일곱째는 켜지지 않고 「6개까지」(낭독기에도) · 하나 끄면 숨는다');
    }
    let picked = null;
    {
      /* (RC-07) 커뮤니티에서도 공고를 붙인다 — 「공고 고르기 ›」 → 고르기 시트(갈래 칩 · 이름 찾기 · 저장한 것만 · 마감 임박 차례 · 지난 글 없음) → 줄을 누르면 칩 「[갈래] 제목 ✕」 ·
         모집 마감 칩에 「공고 마감까지」가 생기고 기본이 된다(D30) · ✕ 로 떼면 다시 「공고 고르기」 · 공고 없이 연 쓰기 화면은 「3일 · 7일 · 14일」(기본 7일) */
      const days0 = await page.$$eval('#tm-days .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : '')));
      await page.evaluate(() => { if (typeof loadActivities === 'function') return loadActivities(); });
      await page.click('#tm-ref-row [data-tm="ref-pick"]');
      await page.waitForTimeout(700);
      const pk = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#tm-pk-list .tm-pk-row')];
        const ds = rows.map((r) => (r.querySelector('.tm-due') || {}).textContent || '');
        const num = (t) => (t === 'D-DAY' ? 0 : /^D-(\d+)$/.test(t) ? Number(RegExp.$1) : 9999);
        return [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), [...document.querySelectorAll('#tm-pk-kind .chip')].map((c) => c.textContent.trim()),
          !!document.getElementById('tm-pk-q'), !!document.getElementById('tm-pk-saved'), rows.length > 0, ds.every((t) => t !== '마감'), ds.map(num).every((n, i, a) => !i || a[i - 1] <= n)];
      });
      /* 첫 줄(마감이 가장 가까운 글)을 고른다 — 그 글의 번호·이름을 앱 자료에서 */
      picked = await page.evaluate(() => { const u = (document.querySelector('#tm-pk-list .tm-pk-row') || { dataset: {} }).dataset.url; const n = tmActivityOf(u); return n ? { id: n.id || n.url, title: tmActName(n), days: tmRefDays({ deadline: n.deadline }) } : null; });
      if (await page.$('#tm-pk-list .tm-pk-row')) await page.click('#tm-pk-list .tm-pk-row');
      await page.waitForTimeout(400);
      const chip = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#tm-ref-row .tm-ref-name') || {}).textContent || ''),
        [...document.querySelectorAll('#tm-days .chip')].map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : '')), !!document.activeElement && document.activeElement.matches('#tm-ref-row [data-tm="ref-clear"]')]);
      await page.click('#tm-ref-row [data-tm="ref-clear"]');
      await page.waitForTimeout(200);
      const cleared = await page.evaluate(() => [!!document.querySelector('#tm-ref-row [data-tm="ref-pick"]'), [...document.querySelectorAll('#tm-days .chip')].map((x) => x.textContent.trim()), !!document.activeElement && document.activeElement.matches('#tm-ref-row [data-tm="ref-pick"]')]);
      await page.click('#tm-ref-row [data-tm="ref-pick"]');
      await page.waitForTimeout(600);
      if (await page.$('#tm-pk-list .tm-pk-row')) await page.click('#tm-pk-list .tm-pk-row');
      await page.waitForTimeout(400);
      await page.click('#tm-days .chip[data-v="7"]');
      const actDays = picked && picked.days ? ['3일', '7일', '14일', '공고 마감까지*'] : ['3일', '7일*', '14일'];
      eq([days0, pk, !!picked, chip, cleared], [['3일', '7일*', '14일'], ['공고 고르기', ['전체', '대외활동', '공모전'], true, true, true, true, true], true,
        [false, picked && picked.title, actDays, true], [true, ['3일', '7일', '14일'], true]],
        '🔴 (RC-07) 공고 없이 연 쓰기 — 마감 칩 「3일 · 7일 · 14일」(기본 7일) · 「공고 고르기 ›」 → 시트(갈래 셋 · 이름 찾기 · 저장한 것만 · 지난 글 없음 · 마감 임박 차례) → 고르면 시트가 내려가고 그 공고 칩 + 「공고 마감까지」(기본 · 마감을 알 때) · 초점은 칩의 ✕ · ✕ 로 떼면 「공고 고르기」로(초점도)', picked);
    }
    await page.fill('#tm-title', '기획자 구해요');
    await page.fill('#tm-body-in', '개발 둘이 있어요');
    await page.click('#sc-write-go');
    await page.waitForTimeout(700);
    eq(lastRpc('team_post_create') && [lastRpc('team_post_create').body.p_price, Object.keys(lastRpc('team_post_create').body).sort()],
      [5, ['p_activity_id', 'p_activity_title', 'p_area', 'p_body', 'p_days', 'p_mode', 'p_need', 'p_needs', 'p_price', 'p_roles', 'p_same_school', 'p_title']], '🔴 모집 글 쓰기가 내가 고른 값(5)을 보낸다 · 보내는 칸은 정해진 것뿐((R10) 역할마다 몇 명 · 진행 · 지역이 더해졌다)');
    eq(lastRpc('team_post_create') && ['p_roles', 'p_needs', 'p_need', 'p_mode', 'p_area'].map((k) => lastRpc('team_post_create').body[k]),
      [['기획', '디자인', '개발', '영상', '발표', '자료조사'], [1, 3, 1, 1, 1, 1], 8, null, null],
      '🔴 (R10 · RC-09) 역할마다 몇 명이 역할과 같은 차례로 나간다(디자인 3 · 나머지 1) · 총원은 그 합(8 — 서버도 합으로 다시 센다) · 진행을 안 골랐으면 진행·지역 없음');
    eq(lastRpc('team_post_create') && [lastRpc('team_post_create').body.p_activity_id, lastRpc('team_post_create').body.p_activity_title, lastRpc('team_post_create').body.p_days, lastRpc('team_post_create').body.p_roles.length],
      [picked && picked.id, picked && picked.title, 7, 6], '🔴 (RC-07) 커뮤니티에서 고른 공고(번호 · 앱 자료의 이름)와 고른 마감(「7일」 → 7) · 역할 6개가 그대로 나간다');
    eq(await page.evaluate(async () => { tmCardFoot({ id: 'act-1' }); await new Promise((r) => setTimeout(r, 400)); return tmCardFoot({ id: 'act-1' }); }), '팀원 모집 2', '공고 카드 아랫줄 — 그 공고의 모집 글 수');
    {
      /* (RC-05) 「내 모집」 — 글자 탭 「내 팀 · 내 지원」(숫자 = 할 일) · 내 팀: 내 글 카드(답할 것이 있는 글 먼저) + [지원자 n | 글 보기] + 그 글의 신청만(할 일 · 기한 가까운 순 → 지난 신청 접힘) ·
         지원자 줄에 맡을 역할 · 카드 소개 한 줄 · 내 지원: 받은 영입 제안(할 일) → 보낸 지원(기다림 · 거두기) · 탭은 화살표로 옮긴다.
         (RC-12) 거절 = 까닭 시트(칩 하나 · 기본 「말하지 않을게요」 + 「거절하기」 — 이 시트가 확인) · 받기 = 두 번 → 방이 바로 뜬다 · 답한 뒤 밑에 깔린 팀 모집 탭의 내 글 줄(「지원 n」)도 그 자리에서 고쳐진다(R2 검토가 넘긴 것) */
      const mk = (o) => Object.assign({ activity_title: null, message: null, created_at: now, held_tokens: 0, held_free: false, other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0, role: null, ended_by: null, reason: null, answered_at: null }, o);
      st.teamExtra = [
        { id: 33, nickname: '가람', school: '한국외국어대학교', activity_id: null, activity_title: null, title: '앱 만들 팀원', roles: ['개발', '디자인'], need: 3, joined: 1, same_school: false, price: 2, status: 'open', created_at: now, expires_at: inDays(9), mine: true, my_offer: null, room_id: null, waiting: 0 },
        { id: 34, nickname: '가람', school: '한국외국어대학교', activity_id: null, activity_title: null, title: '지난 공모전 팀', roles: [], need: 2, joined: 2, same_school: false, price: 0, status: 'closed', created_at: now, expires_at: inDays(-2), mine: true, my_offer: null, room_id: null, waiting: 0 },
      ];
      st.offers = [
        mk({ id: 91, kind: 'apply', post_id: 33, post_title: '앱 만들 팀원', status: 'waiting', expires_at: inH(30), incoming: true, other_nickname: '하람', other_dept: '경영학과', other_intro: '피그마 2년 썼어요', other_wins: 1, role: '디자인', message: '디자인 맡을게요' }),
        mk({ id: 92, kind: 'apply', post_id: 33, post_title: '앱 만들 팀원', status: 'waiting', expires_at: inH(5.5), incoming: true, other_nickname: '보람', role: '개발', message: '개발 해요' }),
        mk({ id: 93, kind: 'apply', post_id: 33, post_title: '앱 만들 팀원', status: 'declined', reason: 'filled', expires_at: inH(-20), incoming: true, other_nickname: '다솜', role: '디자인' }),
        mk({ id: 94, kind: 'apply', post_id: 31, post_title: '디자이너 구해요', activity_title: '표본 공모전', status: 'waiting', expires_at: inH(60), incoming: false, other_nickname: '나래', held_tokens: 3 }),
        mk({ id: 95, kind: 'scout', post_id: 35, post_title: '영상 공모전 팀', status: 'waiting', expires_at: inH(10.5), incoming: true, other_nickname: '하늘', other_school: '서울대학교', message: '영상 맡아 주세요' }),
      ];
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(800);
      const row33 = await textOf('#tm-body .sc-post[data-id="33"] .tm-state');
      /* (RC-06) 새 소식의 갈 곳 — 거절·무응답 알림의 「내 지원」은 「내 모집」의 내 지원 탭으로(할 일이 더 많은 「내 팀」이 기본인 때에도) */
      await page.evaluate(() => scNewsGo('team-mine:apply'));
      await page.waitForTimeout(900);
      eq(await page.evaluate(() => [currentScreen, (document.querySelector('#cmine-body .sc-subtab[aria-selected="true"]') || {}).id]), ['cmine', 'tm-mtab-apply'],
        '🔴 (RC-06) 새 소식 「… 거절됐어요 · 내 지원」 → 「내 모집」의 「내 지원」 탭이 골라진 채 열린다(기본은 할 일 2 인 「내 팀」)');
      if (await page.$('#screen-cmine:not([hidden]) .sub-back')) await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      await page.click('.sc-slot [data-tm="mine"]');
      await page.waitForTimeout(900);
      const team = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#tm-mpane .tm-mcard')];
        const g = cards[0] && cards[0].querySelector('.tm-apps');
        return [[...document.querySelectorAll('#cmine-body .sc-subtab')].map((t) => t.textContent.replace(/\s+/g, ' ').trim() + (t.getAttribute('aria-selected') === 'true' ? '*' : '')),
          cards.map((c) => c.querySelector('.sc-post-title').textContent), cards[0] && cards[0].querySelector('[data-tm="apps-toggle"]').textContent.replace(/\s+/g, ' ').trim(),
          g ? [...g.querySelectorAll(':scope > [role="list"] > .tm-offer')].map((o) => o.dataset.offer) : null, g ? ((g.querySelector('.tm-past summary') || {}).textContent || '') : null,
          g ? ((g.querySelector('.tm-offer[data-offer="92"] .tm-due') || {}).textContent || '') : null, g ? !!g.querySelector('.tm-offer[data-offer="92"] .tm-due.urgent') : null,
          g ? ((g.querySelector('.tm-offer[data-offer="91"]') || {}).textContent || '').replace(/\s+/g, ' ') : null, cards[1] ? !!(cards[1].querySelector('.tm-apps') || {}).hidden : null,
          cards[1] ? ((cards[1].querySelector('.tm-row-top') || {}).textContent || '').replace(/\s+/g, ' ').trim() : null];
      });
      eq([row33, team.slice(0, 7), /피그마 2년 썼어요/.test(team[7] || '') && /디자인/.test(team[7] || '') && /경영학과/.test(team[7] || '') && /합격 인증 1/.test(team[7] || ''), team[8], team[9]],
        ['내 글 · 지원 2', [['내 팀 할 일 2*', '내 지원 할 일 1'], ['앱 만들 팀원', '지난 공모전 팀'], '지원자 2', ['92', '91'], '지난 신청 1', '5시간 안에 답', true], true, true, '마감2/2명'],
        '🔴 (RC-05) 「내 모집」 — 탭 「내 팀 2 · 내 지원 1」(할 일 · 할 일이 있는 탭이 먼저) · 답할 것이 있는 내 글 카드가 먼저 · 「지원자 2」 · 그 글 신청만 기한 가까운 순(5시간 → 30시간 · 하루 안 빨강 「5시간 안에 답」) · 끝난 것은 「지난 신청 1」로 접힘 · 지원자 줄에 맡을 역할·카드 소개·학과·합격 인증 · 할 일 없는 닫힌 글은 접힌 채(「마감 · 2/2명」)', team);
      /* 탭은 화살표로 옮긴다(WAI-ARIA · 위 탭과 같은 손잡이) — 내 지원: 받은 영입 제안(할 일) → 보낸 지원(기다림 · 거두기) */
      await page.focus('#tm-mtab-team');
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(300);
      const apply = await page.evaluate(() => [document.activeElement && document.activeElement.id, document.getElementById('tm-mtab-apply').getAttribute('aria-selected'), document.getElementById('tm-mpane').getAttribute('aria-labelledby'),
        [...document.querySelectorAll('#tm-mpane .tm-offer')].map((o) => [o.dataset.offer, (o.querySelector('.tm-offer-who .sc-tag') || {}).textContent, !!o.querySelector('[data-tm="answer"]'), !!o.querySelector('[data-tm="cancel"]')]),
        ((document.querySelector('#tm-mpane .tm-offer[data-offer="95"] .tm-due') || {}).textContent || '')]);
      eq(apply, ['tm-mtab-apply', 'true', 'tm-mtab-apply', [['95', '영입 제안', true, false], ['94', '지원', false, true]], '10시간 안에 답'],
        '🔴 (RC-05) 「내 지원」 — 화살표로 옮긴다(초점 · 고른 탭) · 받은 영입 제안(할 일 · 「10시간 안에 답」 · 받기/거절) → 보낸 지원(기다림 · 거두기)');
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(300);
      /* 거절 — 까닭 시트 */
      await page.click('#tm-mpane .tm-offer[data-offer="92"] [data-tm="decline"]');
      await page.waitForTimeout(400);
      const dsheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), [...document.querySelectorAll('#tm-dreason .chip')].map((c) => c.textContent + (c.classList.contains('active') ? '*' : '')),
        ((document.querySelector('#detail-sheet [data-tm="decline-send"]') || {}).textContent || '').trim()]);
      const a0 = rpcs('team_offer_answer').length;
      if (await page.$('#tm-dreason .chip[data-v="schedule"]')) {   // 시트가 없으면(바로 거절하던 옛 꼴) 넘어지지 않고 아래 대조가 빨개진다
        await page.click('#tm-dreason .chip[data-v="schedule"]');
        await page.click('#detail-sheet [data-tm="decline-send"]');
      }
      await page.waitForTimeout(900);
      const declined = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'),
        [...document.querySelectorAll('#cmine-body .sc-subtab')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
        ((document.querySelector('#tm-mpane .tm-offer[data-offer="92"] .tm-word') || {}).textContent || ''), ((document.querySelector('#tm-mpane .tm-mcard .tm-past summary') || {}).textContent || ''),
        ((document.querySelector('#tm-body .sc-post[data-id="33"] .tm-state') || {}).textContent || '').trim(), document.activeElement && (document.activeElement.dataset.tm || document.activeElement.dataset.offer || document.activeElement.id)]);
      eq([dsheet, rpcs('team_offer_answer').length - a0, (lastRpc('team_offer_answer') || {}).body, declined],
        [['거절', ['자리가 찼어요', '일정이 안 맞아요', '찾는 역할과 달라요', '말하지 않을게요*'], '거절하기'], 1, { p_offer: 92, p_accept: false, p_reason: 'schedule' },
          [false, ['내 팀 할 일 1', '내 지원 할 일 1'], '거절함 · 일정이 안 맞아요', '지난 신청 2', '내 글 · 지원 1', 'apps-toggle']],
        '🔴 (RC-12) 거절 = 까닭 시트(칩 하나 · 기본 「말하지 않을게요」 · 「거절하기」가 확인) · 보내는 칸 {p_offer, p_accept:false, p_reason} · 그 줄은 「거절함 · 일정이 안 맞아요」로 「지난 신청」에 · 탭 숫자 · 밑에 깔린 팀 모집 탭 내 글 줄도 「지원 1」로(그 줄만) · 초점은 그 카드의 「지원자」 단추로', declined);
      /* 받기 — 두 번(첫 누름은 글자만 · 낭독기에도) · 두 번째에 한 번 보내고 방이 바로 뜬다 */
      await page.click('#tm-mpane .tm-offer[data-offer="91"] [data-tm="answer"]');
      await page.waitForTimeout(200);
      const arm = [await textOf('#tm-mpane .tm-offer[data-offer="91"] [data-tm="answer"]'), rpcs('team_offer_answer').length - a0];
      await page.click('#tm-mpane .tm-offer[data-offer="91"] [data-tm="answer"]');
      await page.waitForTimeout(1200);
      const acc = await page.evaluate(() => [(document.getElementById('croom-body') || { dataset: {} }).dataset.room || null, currentScreen, ((document.querySelector('#tm-body .sc-post[data-id="33"] .tm-state') || {}).textContent || '').trim()]);
      eq([arm, (lastRpc('team_offer_answer') || {}).body, acc], [['한 번 더 누르면 받아요', 1], { p_offer: 91, p_accept: true }, ['41', 'croom', '내 글']],
        '🔴 (RC-12 · S13) 받기는 두 번 — 첫 누름은 글자만(요청 0) · 두 번째에 {p_offer, p_accept:true} 한 번 · 그 팀 방이 바로 뜬다(방 화면 · R6 CH-01) · 밑의 내 글 줄은 기다리는 지원이 없어 「내 글」');
      await page.click('#screen-croom .sub-back');   // ‹ 면 온 곳(「내 모집」)으로
      await page.waitForTimeout(600);
      eq(await page.evaluate(() => currentScreen), 'cmine', '… 방에서 ‹ 면 받은 그 자리(「내 모집」)로 돌아온다(R6 · 온 곳으로)');
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      st.teamExtra = null; st.offers = null;
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(700);
    }
    /* (RC-08 · R5 검토) 내 지원 줄 — 그 모집 글의 공고를 앱 자료에서 찾았고 마감을 알면 공고 이름 옆에 「마감 D-n」(모집 글 화면의 공고 줄과 같은 D-day) ·
       못 찾으면 글쓴이가 적은 이름만(D-day 없음). 🔴 실데이터에 기대지 않게 검토용 공고 하나를 잠깐 넣었다 뺀다 */
    eq(await page.evaluate(() => {
      const items = typeof liveActivities !== 'undefined' && liveActivities && Array.isArray(liveActivities.items) ? liveActivities.items : null;
      if (!items) return 'no-items';
      const d = new Date(); d.setDate(d.getDate() + 5);
      const n = { id: 'act-r5rev', url: 'https://example.test/r5rev', title: '검토용 공모전', host: '주최', deadline: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
      items.push(n);
      const keep = tm.ref.posts;
      tm.ref.posts = [{ id: 9901, activity_id: 'act-r5rev', activity_title: '옛 이름' }, { id: 9902, activity_id: 'act-none', activity_title: '글쓴이가 적은 이름' }];
      const row = (pid) => { const box = document.createElement('div');
        box.innerHTML = tmOfferRowHtml({ id: pid, kind: 'apply', post_id: pid, post_title: '검토용 모집 글', activity_title: '옛 이름', status: 'waiting', expires_at: new Date(Date.now() + 50 * 3600000).toISOString(), incoming: false, held_tokens: 0 });
        return [(box.querySelector('.tm-offer-main .sc-row-ctx') || {}).textContent || '', (box.querySelector('.tm-offer-main .tm-act-due') || {}).textContent || ''];
      };
      const out = [row(9901), row(9902)];
      tm.ref.posts = keep;
      items.splice(items.indexOf(n), 1);
      return out;
    }), [['검토용 공모전', '마감 D-5'], ['글쓴이가 적은 이름', '']], '🔴 (RC-08 · R5 검토) 내 지원 줄 — 앱 자료에서 찾은 공고는 이름 옆에 「마감 D-5」 · 못 찾으면 글쓴이가 적은 이름만(D-day 없음)');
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
         🔴 전에는 커뮤니티 탭(공고 칩)으로 가 아래 탭이 바뀌고 공고로 돌아갈 길이 없었다 · 장학 공고는 글자 탭이 없다(팀원 모집은 활동 공고에만 · R5) */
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
          document.getElementById('bottom-nav').hidden, (document.querySelector('.nav-item.active') || { dataset: {} }).dataset.nav, document.activeElement && document.activeElement.id, document.querySelectorAll('#cref-body .sc-subtab').length];
      }, String(schId));
      const fab = await page.evaluate(() => { const f = document.getElementById('sc-fab'); return [!f.hidden && getComputedStyle(f).display !== 'none', f.textContent]; });
      /* 누를 것이 없으면(되돌아간 판) 넘어지지 않고 아래 대조가 빨개진다 */
      if (fab[0] && await page.evaluate(() => currentScreen === 'cref')) await page.click('#sc-fab');
      await page.waitForTimeout(600);
      /* (재설계 R9a · BD-09) 쓰기 머리는 하는 일 「이야기 쓰기」(게시판 이름은 몸 첫 줄) · 붙은 공고는 글 위 카드(#cm-wref — 공고 이야기는 뗄 수 없다) */
      const write = await page.evaluate((id) => [currentScreen, document.getElementById('cwrite-h').textContent, ((document.querySelector('#cm-wref .sc-wref-name') || {}).textContent || '') === String((allScholarships().find((x) => String(x.id) === id) || {}).name)], String(schId));
      if (await page.$('#screen-cwrite:not([hidden]) .sub-back')) await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      const atRef = await page.evaluate(() => [currentScreen, document.getElementById('sc-fab').textContent]);   // 쓰기 화면에서 돌아오면 알약도 그 화면 것(쓰기 화면이 그린 탭 알약이 남지 않는다 — scNavBack 이 다시 그린다)
      if (await page.$('#screen-cref:not([hidden]) .sub-back')) await page.click('#screen-cref .sub-back');
      await page.waitForTimeout(1100);
      const back = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sc-attach') || { dataset: {} }).dataset.refKind || null,
        document.getElementById('sc-fab').textContent]);
      eq([asked, cref, fab, write, atRef, back],
        [true, ['cref', true, '이야기', false, [['11', '자유게시판', 0]], false, 'community', 'cref-h', 0], [true, '이야기 쓰기'], ['cwrite', '이야기 쓰기', true], ['cref', '이야기 쓰기'], ['community', true, 'scholarship', '모집 글 쓰기']],
        '🔴 (BD-05) 「전체 보기」 → 공고 모아 보기 화면(그 공고로 묻는다 · 머리 = 공고 이름 · 「이야기」 · 줄 맨 위 게시판 이름 · 줄마다 같은 공고 이름을 되풀이하지 않는다 · 아래 탭 「커뮤니티」 · 초점은 제목 · 장학 공고는 탭 없음) · 알약 「이야기 쓰기」 → 공고 이야기 쓰기(그 공고) · 돌아오면 알약은 다시 「이야기 쓰기」 · ‹ 로 그 공고 시트가 다시 뜨고 커뮤니티 알약은 그 탭의 것');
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
      /* 🔴 (D18 승인 화면) 활동 시트 아래 「팀원 모집」 줄은 그대로 — 머리 「팀원 모집」(숫자 없음) · 줄 둘째 줄 「닉네임 · 학교 · n명 찾는 중」 · 옅은 글자(--text-weak) ·
         (RC-08 · R5) 바뀐 것은 누르면 가는 곳 — 줄 → 그 모집 글 화면(시트는 내려가고 ‹ = 그 활동 시트, 보던 자리) */
      const look = await page.evaluate(() => {
        const sec = [...document.querySelectorAll('#detail-sheet .sc-attach-sec')].find((s) => /팀원 모집/.test((s.querySelector('.sc-h') || {}).textContent || ''));
        const row = sec && sec.querySelector('.sc-attach-row[data-tm="open"]');
        const hex = getComputedStyle(document.documentElement).getPropertyValue('--text-weak').trim();
        const rgb = hex.replace(/^#(..)(..)(..)$/, (m, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`);
        return sec ? [sec.querySelector('.sc-h').textContent, row ? row.querySelector('small').textContent.trim() : null, row ? getComputedStyle(row.querySelector('small')).color === rgb : null] : null;
      });
      await page.evaluate(() => { const s = document.getElementById('detail-sheet'); s.scrollTop = s.scrollHeight; });
      await page.waitForTimeout(200);
      const top0 = await page.evaluate(() => document.getElementById('detail-sheet').scrollTop);
      await page.click('#detail-sheet .sc-attach-row[data-tm="open"]');
      await page.waitForTimeout(900);
      const mid = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('cteam-h').textContent, ((document.querySelector('#cteam-body .sc-page-title') || {}).textContent || '').includes('디자이너 구해요')]);
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(1100);
      const back = await page.evaluate(() => { const s = document.getElementById('detail-sheet'); return [currentScreen, s.classList.contains('show'), !!s.querySelector('.act-sheet'), s.scrollTop]; });
      eq([look, mid, back.slice(0, 3), Math.abs(back[3] - top0) <= 4], [['팀원 모집', '나래 · 한국대학교 · 2명 찾는 중', true], ['cteam', false, '팀 모집', true], ['community', true, true], true],
        '🔴 (D18 · RC-08) 활동 시트 「팀원 모집」 줄 꼴은 그대로(머리 · 「나래 · 한국대학교 · 2명 찾는 중」 · 옅은 글자) · 누르면 시트가 내려가고 모집 글 화면 · ‹ 면 그 활동 시트가 보던 자리(±4px)로', [top0, back[3]]);
    }
    {
      /* (RC-08 · S13) 「팀원 모집」의 「전체 보기」 → 공고 모아 보기의 「팀원 모집」 탭(글자 탭 「이야기 · 팀원 모집」 · 그 공고의 모집 글 · 줄마다 공고 이름 되풀이 없음 · 알약 「모집 글 쓰기」) ·
         화살표로 「이야기」 탭(그 공고 이야기 · 알약 「이야기 쓰기」) · ‹ = 그 활동 시트. 전에는 커뮤니티 팀 모집 탭으로 가서 공고로 돌아갈 길이 없었다 */
      await page.waitForTimeout(2400);   // 앞 알림이 내려가야 쓰기 알약이 보인다
      await page.evaluate(() => { const s = document.getElementById('detail-sheet'); s.scrollTop = s.scrollHeight; });
      const r0 = received.length;
      await page.click('#detail-sheet .sc-attach [data-tm="ref-all"]');
      await page.waitForTimeout(1000);
      const asked = received.slice(r0).some((r) => r.path === '/rest/v1/team_posts_v' && /(?:^|&)activity_id=eq\./.test(r.query) && /(?:^|&)limit=60(?:&|$)/.test(r.query));
      const teamTab = await page.evaluate(() => [currentScreen, [...document.querySelectorAll('#cref-body .sc-subtab')].map((t) => t.textContent + (t.getAttribute('aria-selected') === 'true' ? '*' : '')), document.getElementById('cref-sub').hidden,
        [...document.querySelectorAll('#cref-tm-list .sc-post')].map((b) => [b.dataset.id, b.querySelectorAll('.sc-row-ctx').length]), document.getElementById('sc-fab').textContent, getComputedStyle(document.getElementById('sc-fab')).display !== 'none']);
      await page.focus('#cref-tab-team');
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(800);
      const talk = await page.evaluate(() => [document.activeElement && document.activeElement.id, (document.querySelector('#cref-body .sc-subtab[aria-selected="true"]') || {}).id, !!document.getElementById('cref-list'), !document.getElementById('cref-tm-list'), document.getElementById('sc-fab').textContent]);
      /* (R5 검토) 팀 목록을 받는 사이 「이야기」로 돌아오면 늦게 온 팀 목록이 이야기 칸을 덮지 않는다 */
      st.delay.team_posts_v = 1200;
      await page.click('#cref-tab-team');
      await page.waitForTimeout(150);
      await page.click('#cref-tab-talk');
      await page.waitForTimeout(1700);
      const race = await page.evaluate(() => [(document.querySelector('#cref-body .sc-subtab[aria-selected="true"]') || {}).id, !!document.getElementById('cref-list'), !!document.getElementById('cref-tm-list')]);
      delete st.delay.team_posts_v;
      await page.click('#cref-tab-team');
      await page.waitForTimeout(700);
      const fab2 = await page.evaluate(() => document.getElementById('sc-fab').textContent);
      await page.click('#screen-cref .sub-back');
      await page.waitForTimeout(1100);
      const back = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.querySelector('#detail-sheet .act-sheet')]);
      eq([asked, teamTab, talk, race, fab2, back],
        [true, ['cref', ['이야기', '팀원 모집*'], true, [['31', 0]], '모집 글 쓰기', true], ['cref-tab-talk', 'cref-tab-talk', true, true, '이야기 쓰기'], ['cref-tab-talk', true, false], '모집 글 쓰기', ['community', true, true]],
        '🔴 (RC-08) 「팀원 모집 · 전체 보기」 → 공고 모아 보기 「팀원 모집」 탭(그 공고로 묻는다 · 탭 「이야기 · 팀원 모집」 · 줄에 공고 이름 되풀이 없음 · 알약 「모집 글 쓰기」) · 화살표로 「이야기」(그 공고 이야기 · 알약 「이야기 쓰기」) · 🔴 (R5 검토) 받는 사이 탭을 바꾸면 늦은 팀 목록이 이야기 칸을 덮지 않는다 · 다시 「팀원 모집」 · ‹ 면 그 활동 시트', race);
    }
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

    /* ═══════════ [5-2] 팀 모집 P1 (재설계 R9a · synthesis 4-2 · recruit-ux-compare RC-11(+RC-18) · RC-15 화면) ═══════════ */
    console.log('\n[5-2] 팀 모집 P1 (재설계 R9a — RC-11 찾기·거르기 · RC-15 「팀 구해요」)');
    const closeIt = async () => { await page.evaluate(() => closeSheet()); await page.waitForTimeout(350); };
    const lastTeamQ = () => { const r = received.filter((x) => x.path === '/rest/v1/team_posts_v' && /(?:^|&)limit=60(?:&|$)/.test(x.query)).pop(); return r ? r.query : ''; };
    const rowsOf = () => page.$$eval('#tm-body .sc-post[data-tm="open"]', (b) => b.map((x) => x.dataset.id));
    const activeOf = () => page.$$eval('#tm-factive .tm-foff', (b) => b.map((x) => [x.textContent.trim(), x.getAttribute('aria-label')]));
    /* 시트가 없거나 내려가는 중이면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다 */
    const applyIt = async () => { if (await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'))) await page.click('#detail-sheet [data-tm="f-apply"]', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(900); };
    st.tmFilterSet = true;
    await page.evaluate(() => { sc.tab = 'team'; tm.sub = 'posts'; tm.posts = null; tm.at = {}; return scRenderTab(); });
    await page.waitForTimeout(900);
    {
      /* (RC-11) 칩 줄 오른쪽 칸 — 「내 모집 ›」 앞에 「찾기·거르기」 그림(모집 글 보기에서만) → 시트: 찾기 칸 · 역할 칩 · 우리 학교 글만 · 차례 「최신 · 마감 임박」 · [초기화][적용] */
      const slot = await page.evaluate(() => { const b = document.getElementById('tm-find-btn'), slot = document.querySelector('#sc-pane .sc-slot');
        return [!!b && b.getAttribute('aria-label'), !!b && b.getAttribute('aria-haspopup'), slot ? [...slot.children].map((x) => x.id) : []]; });
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), (document.getElementById('tm-fq') || {}).placeholder,
        document.querySelectorAll('#tm-froles .chip').length, !!document.getElementById('tm-fschool'), [...document.querySelectorAll('#tm-forder .chip')].map((c) => c.textContent + (c.getAttribute('aria-pressed') === 'true' ? '*' : '')),
        [...document.querySelectorAll('#detail-sheet .tm-f-acts button')].map((b) => b.textContent.trim()), (document.getElementById('tm-fq-hint') || {}).hidden]);
      /* 한 글자면 「두 글자부터 찾아요」(보이는 줄) · 두 글자면 숨는다 */
      await page.fill('#tm-fq', '창');
      const one = await page.evaluate(() => !document.getElementById('tm-fq-hint').hidden);
      await page.fill('#tm-fq', '');
      await page.click('#tm-froles .chip[data-v="디자인"]');
      const q0 = received.length;
      await applyIt();
      const q1 = lastTeamQ();
      const after = [await rowsOf(), await activeOf(), await page.evaluate(() => [document.getElementById('tm-find-btn').getAttribute('aria-label'), ((document.querySelector('#tm-find-btn .tm-find-n') || {}).textContent || ''),
        document.activeElement && document.activeElement.id, (document.getElementById('sc-live') || {}).textContent, document.getElementById('detail-sheet').classList.contains('show')])];
      eq([slot, sheet, one, received.length > q0 && /(?:^|&)roles=ov\.\{디자인\}(?:&|$)/.test(q1) && /(?:^|&)order=id\.desc(?:&|$)/.test(q1), after],
        [['찾기·거르기', 'dialog', ['tm-find-btn', 'tm-mine-btn']], ['찾기·거르기', '제목·공고로 찾기', 8, true, ['최신*', '마감 임박'], ['초기화', '적용'], true], true, true,
          [['37', '31'], [['디자인 ×', '디자인 풀기']], ['찾기·거르기, 켜진 것 1', '1', 'tm-find-btn', '모집 글 2개', false]]],
        '🔴 (RC-11) 칩 줄 오른쪽 칸 「찾기·거르기」 그림(「내 모집」 앞) → 시트(찾기 칸 「제목·공고로 찾기」 · 역할 여덟 · 우리 학교 글만 · 차례 「최신·마감 임박」 · [초기화][적용] · 한 글자면 「두 글자부터 찾아요」) · 「디자인」 적용 → roles=ov.{디자인} · 그 역할 글만 · 칩 줄 밑 「디자인 ×」 · 그림에 켜진 수 · 초점은 그림 · 낭독기 「모집 글 2개」', [slot, sheet, q1, after]);
    }
    {
      /* 찾는 말 + 우리 학교 글만 + 마감 임박 — or=(title·activity_title·body ilike) · school=eq.<내 학교> · 열린 글만 마감 가까운 차례 · 켜진 것 넷이 「… ×」 · 하나 풀면 그것만(초점은 남은 첫 칩) */
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      const kept = await page.evaluate(() => [...document.querySelectorAll('#tm-froles .chip.active')].map((c) => c.dataset.v));
      await page.fill('#tm-fq', '창업');
      await page.check('#tm-fschool');
      await page.click('#tm-forder .chip[data-v="due"]');
      await applyIt();
      const q = lastTeamQ();
      const v = [await rowsOf(), await activeOf()];
      await page.click('#tm-factive .tm-foff[data-k="role"]');
      await page.waitForTimeout(900);
      const off = [await rowsOf(), (await activeOf()).map((x) => x[0]), await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#tm-factive .tm-foff')), /(?:^|&)roles=ov\./.test(lastTeamQ())];
      eq([kept, /(?:^|&)or=\(title\.ilike\."\*창업\*",activity_title\.ilike\."\*창업\*",body\.ilike\."\*창업\*"\)(?:&|$)/.test(q), /(?:^|&)school=eq\.한국외국어대학교(?:&|$)/.test(q),
        /(?:^|&)status=eq\.open(?:&|$)/.test(q) && /(?:^|&)order=expires_at\.asc/.test(q), v, off],
        [['디자인'], true, true, true, [['37'], [['「창업」 ×', '「창업」 풀기'], ['디자인 ×', '디자인 풀기'], ['우리 학교 글만 ×', '우리 학교 글만 풀기'], ['마감 임박 ×', '마감 임박 풀기']]],
          [['37'], ['「창업」 ×', '우리 학교 글만 ×', '마감 임박 ×'], true, false]],
        '🔴 (RC-11 · RC-18) 다시 연 시트는 적용한 것 그대로 · 「창업」 + 우리 학교 글만 + 마감 임박 → or=(title·activity_title·body ilike) · school=eq.<내 학교> · 열린 글만 expires_at 차례 · 켜진 것마다 「… ×」 · 「디자인 ×」 → 그것만 풀린다(초점은 남은 첫 칩)', [q, v, off]);
    }
    {
      /* 찾는 말에 쉼표·괄호(「a,b)」) — 빼고 보내 질의 문법이 안 깨진다(400 이 아니라 결과가 그려진다) · 0건이면 「맞는 글이 없어요」 + 「거르기 풀기」 → 다 풀린다 */
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      await page.fill('#tm-fq', 'a,b)');
      await page.press('#tm-fq', 'Enter');   // 찾기 칸의 Enter = 적용
      await page.waitForTimeout(900);
      const q = lastTeamQ();
      const empty = await page.evaluate(() => { const e = document.querySelector('#tm-body .empty'); return [e ? e.getAttribute('role') : null, e && e.firstChild ? e.firstChild.textContent.trim() : '', ((e && e.querySelector('[data-tm="f-clear"]')) || {}).textContent || '']; });
      if (await page.$('#tm-body [data-tm="f-clear"]')) await page.click('#tm-body [data-tm="f-clear"]');
      await page.waitForTimeout(900);
      const cleared = [(await rowsOf()).length, await page.evaluate(() => [!!document.getElementById('tm-factive'), document.getElementById('tm-find-btn').getAttribute('aria-label'), document.activeElement && document.activeElement.id]), /(?:^|&)(roles|school|or)=/.test(lastTeamQ())];
      eq([/(?:^|&)or=\(title\.ilike\."\*a b\*",activity_title\.ilike\."\*a b\*",body\.ilike\."\*a b\*"\)(?:&|$)/.test(q), empty, cleared], [true, ['status', '맞는 글이 없어요', '거르기 풀기'], [3, [false, '찾기·거르기', 'tm-find-btn'], false]],
        '🔴 (RC-18) 「a,b)」 — 쉼표·괄호를 빼고 따옴표로 감싸 보낸다(질의가 안 깨진다 · 찾기 칸 Enter = 적용) · 0건이면 「맞는 글이 없어요」 + 「거르기 풀기」 → 다 풀려 전체 목록 · 초점은 그림', [q, empty, cleared]);
    }
    {
      /* (R9 검토 ⑥) 「공_전」 — LIKE 의 `_`(아무 한 글자)는 글자 그대로 보낸다(`\_` · 가짜 서버도 진짜 LIKE 처럼 푼다) · 전에는 「공모전」 글이 걸렸다(「__」 는 두 글자 넘는 글 전부) */
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      await page.fill('#tm-fq', '공_전');
      await page.press('#tm-fq', 'Enter');
      await page.waitForTimeout(900);
      const q = lastTeamQ();
      const under = await page.evaluate(() => { const e = document.querySelector('#tm-body .empty'); return [document.querySelectorAll('#tm-body .sc-post').length, e && e.firstChild ? e.firstChild.textContent.trim() : '']; });
      if (await page.$('#tm-body [data-tm="f-clear"]')) await page.click('#tm-body [data-tm="f-clear"]');
      await page.waitForTimeout(900);
      eq([q.includes('or=(title.ilike."*공\\\\_전*",activity_title.ilike."*공\\\\_전*",body.ilike."*공\\\\_전*")'), under], [true, [0, '맞는 글이 없어요']],
        '🔴 (RC-11 · R9 검토 ⑥) 「공_전」 — `_` 는 LIKE 의 아무 한 글자라 앞에 `\\` 를 붙여 글자 그대로 찾는다 → 「맞는 글이 없어요」(「공모전」 글이 걸리지 않는다)', [q, under]);
    }
    {
      /* [초기화]는 시트의 칸만 처음으로(적용은 「적용」) · 초점은 찾기 칸 */
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      await page.click('#tm-froles .chip[data-v="개발"]');
      await applyIt();
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-tm="f-reset"]');
      await page.waitForTimeout(200);
      const reset = await page.evaluate(() => [document.querySelectorAll('#tm-froles .chip.active').length, document.getElementById('tm-fschool').checked, (document.querySelector('#tm-forder .chip.active') || {}).dataset.v,
        document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.id, document.querySelectorAll('#tm-factive .tm-foff').length]);
      await applyIt();
      const applied = [await page.evaluate(() => !!document.getElementById('tm-factive')), /(?:^|&)roles=ov\./.test(lastTeamQ())];
      eq([reset, applied], [[0, false, 'new', true, 'tm-fq', 1], [false, false]], '(RC-11) 「초기화」는 시트의 칸만 처음으로(시트는 그대로 · 목록의 거르기는 「적용」 전까지 그대로 · 초점은 찾기 칸) · 「적용」하면 풀린다', [reset, applied]);
    }
    st.tmFilterSet = false;

    /* ───────── (RC-15) 「팀 구해요」 — 머리 「내 카드 · 제안 …」 · 역할 칩 · 카드 줄(단추 하나) → 카드 상세 → 영입 제안(제안할 팀 · 글이 없으면 그 자리에서 쓰고 돌아온다) ───────── */
    const longIntro = '발표 대회에 두 번 나갔고 자료를 짧게 정리하는 일을 좋아해요. 기획서 초안도 같이 써 봤어요. 주말에도 시간을 낼 수 있어요.';
    st.cards = [
      { id: 201, nickname: '하늘', school: '고려대학교', dept: '경영학과', roles: ['기획', '발표'], skills: '파워포인트 · 엑셀', intro: longIntro, open: true, price: 2, mine: false, wins: 1, win_titles: ['표본 공모전 대상'], updated_at: now },
      { id: 202, nickname: '바다', school: '서울대학교', dept: '디자인학부', roles: ['디자인'], skills: null, intro: '피그마로 화면 그려요', open: true, price: 0, mine: false, wins: 0, win_titles: [], updated_at: now },
      { id: 203, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', roles: ['개발'], skills: null, intro: null, open: false, price: 1, mine: true, wins: 0, win_titles: [], updated_at: now }];
    st.myOpen = null;
    await page.click('#tm-subs .chip[data-v="cards"]');
    await page.waitForTimeout(900);
    {
      const v = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#tm-cards .tm-card-row')];
        const r0 = rows[0], intro = r0 && r0.querySelector('.tm-card-intro');
        const my = document.querySelector('#tm-body .tm-mycard');
        return [!!document.getElementById('tm-find-btn'), my ? [my.querySelector('b').textContent, my.querySelector('small').textContent, !!my.querySelector('.sc-go')] : null,
          [...document.querySelectorAll('#tm-crole .chip')].map((c) => c.textContent + (c.getAttribute('aria-pressed') === 'true' ? '*' : '')),
          rows.map((r) => [r.dataset.id, r.tagName, r.querySelectorAll('button').length]),
          r0 ? [r0.querySelector('.tm-card-name').textContent.trim(), (r0.querySelector('.sc-post-meta') || {}).textContent, [...r0.querySelectorAll('.tm-row-roles .sc-tag')].map((t) => t.textContent),
            !!intro && intro.scrollWidth > intro.clientWidth && getComputedStyle(intro).whiteSpace === 'nowrap', (r0.querySelector('.sc-stub') || { getAttribute: () => '' }).getAttribute('aria-label')] : null];
      });
      if (await page.$('#tm-crole .chip[data-v="디자인"]')) await page.click('#tm-crole .chip[data-v="디자인"]');   // 칩이 없으면 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(400);
      const filtered = await page.evaluate(() => [[...document.querySelectorAll('#tm-cards .tm-card-row')].map((r) => r.dataset.id), document.activeElement && document.activeElement.dataset.v, (document.getElementById('sc-live') || {}).textContent]);
      if (await page.$('#tm-crole .chip[data-v=""]')) await page.click('#tm-crole .chip[data-v=""]');   // 칩이 없으면 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      eq([v, filtered], [[false, ['내 카드', '제안 안 받음', true], ['전체*', '기획', '디자인', '발표'], [['201', 'BUTTON', 0], ['202', 'BUTTON', 0]],
        ['하늘합격 인증 1', '고려대학교 · 경영학과', ['기획', '발표'], true, '제안 값 토큰 2']], [['202'], '디자인', '카드 1개']],
        '🔴 (RC-15) 「팀 구해요」 — 찾기 그림 없음 · 머리 「내 카드 · 제안 안 받음 ›」 · 역할 칩(받은 카드에 있는 역할만) · 카드 줄은 단추 하나(안에 다른 단추 0 — 줄마다 「영입 제안」이 없다) · 닉네임 · 합격 인증 · 「학교 · 학과」 · 역할 · 소개 한 줄(말줄임) · 값 꼬리표 · 「디자인」 칩 → 그 카드만(초점은 칩 · 낭독기 「카드 1개」)', [v, filtered]);
    }
    {
      /* 카드 줄 → 카드 상세 시트(소개 전문 · 쓸 줄 아는 것 · 합격 공고 · 제안 값 · 아래 고정 「영입 제안」) → 열린 글이 없으면 시트 안 「모집 글이 있어야 제안할 수 있어요」 + 「모집 글 쓰기」 */
      await page.click('#tm-cards .tm-card-row[data-id="201"]');
      await page.waitForTimeout(400);
      const card = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-sheet-head .sc-tag') || {}).textContent || ''),
        ((document.querySelector('#detail-sheet .tm-card-full') || {}).textContent || ''), [...document.querySelectorAll('#detail-sheet .tm-kv > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]),
        ((document.querySelector('#detail-sheet .tm-card-foot [data-tm="scout"]') || {}).textContent || '').trim(), getComputedStyle(document.querySelector('#detail-sheet .tm-card-foot') || document.body).position]);
      await page.click('#detail-sheet .tm-card-foot [data-tm="scout"]');
      await page.waitForTimeout(700);
      const none = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .tm-sto b') || {}).textContent || ''),
        ((document.querySelector('#detail-sheet .empty') || { firstChild: null }).firstChild || {}).textContent, ((document.querySelector('#detail-sheet [data-tm="scout-compose"]') || {}).textContent || '').trim()]);
      none.push(rpcs('team_scout').length);
      eq([card, none], [['하늘', '합격 인증 1', longIntro, [['쓸 줄 아는 것', '파워포인트 · 엑셀'], ['합격 공고', '표본 공모전 대상'], ['제안 값', '토큰 2']], '영입 제안', 'sticky'],
        ['영입 제안', '하늘', '모집 글이 있어야 제안할 수 있어요', '모집 글 쓰기', 0]],
        '🔴 (RC-15) 카드 줄 → 카드 상세 시트(소개 전문 · 쓸 줄 아는 것 · 합격 공고 · 제안 값 · 아래 고정 「영입 제안」) → 열린 모집 글이 없으면 시트 안 「모집 글이 있어야 제안할 수 있어요」 + 「모집 글 쓰기」(받는 사람 한 줄 · 요청 0)', [card, none]);
    }
    {
      /* 「모집 글 쓰기」 → 쓰기 화면 → 올리면 제안 시트가 다시 뜨고 「제안할 팀」에 새 글(골라 둠) · 팀 모집은 「팀 구해요」 그대로 */
      st.scoutCompose = true;
      await page.click('#detail-sheet [data-tm="scout-compose"]');
      await page.waitForTimeout(700);
      const onWrite = await page.evaluate(() => [currentScreen, document.getElementById('cwrite-h').textContent]);
      await page.fill('#tm-title', '발표 맡아 줄 분 구해요');
      await page.fill('#tm-body-in', '기획 하나 개발 하나 있어요');
      const c0 = rpcs('team_post_create').length;
      await page.click('#sc-write-go');
      await page.waitForTimeout(1500);
      const back = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(),
        [...document.querySelectorAll('#tm-spost [data-tm="spost"]')].map((b) => [b.querySelector('b').textContent, (b.querySelector('small') || {}).textContent || '', b.getAttribute('aria-pressed')]),
        (document.querySelector('#tm-subs .chip.active') || { dataset: {} }).dataset.v, [...document.querySelectorAll('#detail-sheet .tm-sto > *')].map((e) => e.textContent.trim()),
        !!document.querySelector('#tm-smsg[data-keep="tm:scout:201"]'), ((document.querySelector('#detail-sheet [data-tm="scout-send"]') || {}).textContent || '').includes('제안')]);
      st.scoutCompose = false;
      eq([onWrite, rpcs('team_post_create').length - c0, back], [['cwrite', '팀원 모집'], 1, ['community', true, '영입 제안', [['발표 맡아 줄 분 구해요', '개발 · 2명 더', 'true']], 'cards', ['받는 사람', '하늘', '고려대학교'], true, true]],
        '🔴 (RC-15) 「모집 글 쓰기」 → 쓰기 화면 → 올리면 제안 시트가 다시 뜬다 — 「제안할 팀」에 새 글(제목 · 「역할 · n명 더」 · 골라 둠) · 받는 사람 한 줄 · 한마디(쓰던 글 기억) · 팀 모집은 「팀 구해요」 그대로', [onWrite, back]);
    }
    {
      /* 고른 팀은 기억한다 — 글이 둘이 되어 시트를 다시 열어도 고른 것 그대로(새 글 39 가 목록 맨 앞이어도 — 늘 첫 글을 고르는 꼴이면 빨개진다) · 다른 줄을 누르면 그것으로 · 보내면 {p_post, p_card, p_message} */
      st.myOpen = [Object.assign({}, st.myOpen[0], { id: 39, title: '두 번째 팀 글', roles: ['디자인', '영상'], need: 3, joined: 1 }), ...(st.myOpen || [])];
      await closeIt();
      await page.click('#tm-cards .tm-card-row[data-id="201"]');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet .tm-card-foot [data-tm="scout"]');
      await page.waitForTimeout(700);
      const two = await page.evaluate(() => [...document.querySelectorAll('#tm-spost [data-tm="spost"]')].map((b) => [b.dataset.v, (b.querySelector('small') || {}).textContent || '', b.getAttribute('aria-pressed')]));
      await page.click('#tm-spost [data-tm="spost"][data-v="39"]');
      await page.fill('#tm-smsg', '발표 같이 해요');
      const s0 = rpcs('team_scout').length;
      /* (서버 0015) 맡을 역할 — 팀을 바꾸면 칩도 그 팀 것 · 안 고르면 꺼진 단추(눌러도 요청 0 · 까닭 한 줄) · 고르면 켜진다 */
      const roleOf = () => page.evaluate(() => [[...document.querySelectorAll('#tm-srole .chip')].map((c) => c.dataset.v + (c.getAttribute('aria-pressed') === 'true' ? '*' : '')),
        document.querySelector('#detail-sheet [data-tm="scout-send"]').getAttribute('aria-disabled'), document.getElementById('tm-srole-need').hidden]);
      const roleBefore = await roleOf();
      await page.evaluate(() => document.querySelector('#detail-sheet [data-tm="scout-send"]').click());   // 꺼진 꼴(aria-disabled)이라 page.click 은 기다리기만 한다
      await page.waitForTimeout(300);
      const roleNeed = [(await roleOf())[2], rpcs('team_scout').length - s0];
      await page.click('#tm-srole [data-v="영상"]');
      const roleAfter = await roleOf();
      await page.click('#tm-spost [data-tm="spost"][data-v="40"]');
      const roleOne = await roleOf();
      await page.click('#tm-spost [data-tm="spost"][data-v="39"]');
      const roleKept = await roleOf();
      eq([roleBefore, roleNeed, roleAfter, roleOne, roleKept], [[['디자인', '영상'], 'true', true], [false, 0], [['디자인', '영상*'], null, true], [['개발*'], null, true], [['디자인', '영상*'], null, true]],
        '🔴 (0015) 영입 제안의 「맡을 역할」 — 안 고르면 꺼진 단추(눌러도 요청 0 · 「맡을 역할을 골라 주세요」) · 고르면 켜짐 · 팀을 바꾸면 그 팀의 역할(하나뿐이면 골라 둠) · 돌아오면 고른 것 그대로');
      await page.click('#detail-sheet [data-tm="scout-send"]');
      await page.waitForTimeout(900);
      const sent = [rpcs('team_scout').length - s0, (lastRpc('team_scout') || {}).body, await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'))];
      eq([two.map((x) => [x[0], x[2]]).sort(), two.find((x) => x[0] === '39')[1], sent], [[['39', 'false'], ['40', 'true']], '디자인·영상 · 2명 더', [1, { p_post: 39, p_card: 201, p_message: '발표 같이 해요', p_role: '영상' }, false]],
        '🔴 (RC-15) 다시 연 제안 시트는 고른 팀 그대로(글이 늘어도) · 다른 줄을 누르면 그것 · 보내면 {p_post, p_card, p_message} 한 번 · 시트가 내려간다', [two, sent]);
    }
    {
      /* 머리 「내 카드 · 제안 안 받음 ›」 → 카드 쓰기 화면(돌아오면 「팀 구해요」 그대로) */
      await page.waitForTimeout(2700);   // 앞 알림이 내려가야 한다
      await page.click('#tm-body .tm-mycard');
      await page.waitForTimeout(700);
      const ed = await page.evaluate(() => [currentScreen, document.getElementById('cwrite-h').textContent]);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(600);
      eq([ed, await page.evaluate(() => [currentScreen, (document.querySelector('#tm-subs .chip.active') || { dataset: {} }).dataset.v])], [['cwrite', '팀 구해요 카드'], ['community', 'cards']],
        '(RC-15) 「팀 구해요」 머리의 「내 카드 ›」 → 카드 쓰기 화면 · 닫으면 「팀 구해요」 그대로');
    }
    st.cards = null; st.myOpen = null;
    {
      /* 🔴 (R10 검토 · RC-13) 팀에서 나간 뒤 — 받아들여진 신청에 나간 때(left_at)가 있으면 합류가 아니다(전에는 「팀 합류 · 팀 방 열기」 · 「팀 방 ›」가 남아 나간 방을 열었다):
         목록 줄 「나간 팀」 · 모집 글 막대 「팀에서 나갔어요」 + 꺼진 「다시 지원할 수 없어요」(서버도 같은 글에 다시 못 낸다 — offer_exists) · 내 지원 줄 「팀에서 나감」(「팀 방 ›」 없음) ·
         신청 목록에 그 글이 없어도(창의 my_offer 만) 받아들여졌는데 팀 방이 없으면 나간 것 */
      const t31was = st.t31;
      st.t31 = Object.assign({}, st.t31 || {}, { my_offer: 'accepted', room_id: null });
      st.offers = [Object.assign({ activity_title: null, message: null, created_at: now, held_tokens: 0, held_free: false, other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null,
        other_intro: null, other_wins: 0, role: '디자인', ended_by: null, reason: null, answered_at: now, seen: true, hold_id: null },
        { id: 96, kind: 'apply', post_id: 31, post_title: '디자이너 구해요', status: 'accepted', expires_at: inH(-10), incoming: false, other_nickname: '나래', left_at: now })];
      await page.evaluate(() => { tm.sub = 'posts'; tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(900);
      const bar = () => page.evaluate(() => [((document.querySelector('#cteam-foot .sc-actbar-info b') || {}).textContent || ''),
        [...document.querySelectorAll('#cteam-foot .sc-actbar .btn')].map((b) => [b.textContent.trim(), b.getAttribute('aria-disabled')]), !!document.querySelector('#cteam-foot [data-tm="room-of"]')]);
      const rowTag = await textOf('#tm-body .sc-post[data-id="31"] .tm-state');
      await page.click('#tm-body .sc-post[data-id="31"]');
      await page.waitForTimeout(900);
      const bar1 = await bar();
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
      await page.click('.sc-slot [data-tm="mine"]');
      await page.waitForTimeout(900);
      await page.click('#tm-mtab-apply');
      await page.waitForTimeout(400);
      const row = await page.evaluate(() => { const r = document.querySelector('#tm-mpane .tm-offer[data-offer="96"]');
        return r ? [((r.querySelector('.tm-word') || {}).textContent || '').trim(), !!r.querySelector('[data-tm="room-of"]')] : null; });
      await page.click('#screen-cmine .sub-back');
      await page.waitForTimeout(500);
      st.offers = [];
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(800);
      await page.click('#tm-body .sc-post[data-id="31"]');
      await page.waitForTimeout(900);
      const bar2 = await bar();
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(400);
      eq([rowTag, bar1, row, bar2], ['나간 팀', ['팀에서 나갔어요', [['다시 지원할 수 없어요', 'true']], false], ['팀에서 나감', false], ['팀에서 나갔어요', [['다시 지원할 수 없어요', 'true']], false]],
        '🔴 (R10 검토 · RC-13) 팀에서 나간 글 — 목록 줄 「나간 팀」 · 막대 「팀에서 나갔어요」 + 꺼진 「다시 지원할 수 없어요」(팀 방 열기 없음) · 내 지원 줄 「팀에서 나감」(팀 방 › 없음) · 신청 목록에 없어도(창의 my_offer · 팀 방 없음) 같은 막대', [rowTag, bar1, row, bar2]);
      st.t31 = t31was; st.offers = null;
    }

    await ctx.close();
});

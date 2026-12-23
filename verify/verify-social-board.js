/* 커뮤니티 화면 검사 — [4] 게시판  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [4] 게시판 — 글쓰기가 닉네임·학교를 보내지 않는다 · 남이 쓴 글자의 태그가 요소가 되지 않는다
         · 글은 시트가 아니라 새 화면(#screen-cpost · 재설계 R1) — 아래 탭·마스코트 숨김 · 제목에 초점 · 아래 고정 댓글 줄은 화면 바닥 ·
           ‹ 와 오른쪽으로 쓸기(TouchEvent)는 온 곳으로 · 돌아와 목록 요청 0 · 보던 자리 ±4px · 볼 수 없는 글/못 받은 글 · 안쪽 화면 아홉
         · (R1 검토) 게시판 표를 못 받으면 빈 칩 줄·「게시판을 골라 주세요」가 아니라 까닭 + 다시 불러오기 · ‹·쓸기·키보드로 돌아오면 초점은 연 줄 ·
           받는 동안에도 아래 댓글 줄(꺼진 채)
         · (재설계 R4 · 게시판 P0) 칩 = 인기 + 고정한 게시판(D25) · 「게시판 ›」 시트 두 층(내 활동 셋 · 우리 학교/모든 학교 · 고정 단추 · 새 글 점 · 신청 줄 닫기) · 「댓글 단 글」 ·
           목록 줄(미리보기 · 본문 안 받음 · 꼬리표 둘 · 채택됨 · 학교는 섞이는 게시판에서만 · 마스코트 겹침 0) · 한 줄 댓글 줄(익명 → 닉네임 · 빈 칸 등록 꺼짐 · 답글 띠 ✕) ·
           댓글 자리(차단·지운·내려간 · 그 밑 답글) · 글쓴이 강조색 · 공고 줄(앱 자료 이름 · 공고 시트 · 못 찾으면 글쓴이가 적은 이름만 흐리게) · 내 내려간 글 · 질문 글 고치기 잠금·「고침」 · 숨기기 · 공고 이야기 칩 알약 없음
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3] 학교 확인·닉네임을 마친 학생(FILL.verified) — 로그인한 채 켜고 커뮤니티(게시판 탭 · 인기)를 연다.
   🔴 게시판의 새 검사(R4 검토 · BD-…)는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-board.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { fs, path, ROOT, ok, eq, UID, HOSTILE, received, st, pv, rpcs, lastRpc, boardsReq, swipeDown, swipeRight, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 게시판', fill: ['verified'], minSent: 30 }, async ({ onPort, newPage, settle, shot, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    console.log('\n[4] 게시판');
    await page.waitForTimeout(500);
    ok(await page.isVisible('#cm-boards'), '게시판 칩이 보인다');
    eq(await page.$$eval('#cm-boards .chip', (c) => c.map((x) => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''))), ['인기*', '자유게시판', '질문게시판', '공고 이야기', '합격 후기'],
      '🔴 게시판 칩 — 보기만(「인기」 + **고정한 게시판** — 처음 넷 자유·질문·공고 이야기·합격 후기 · D25 · BD-02) · 새내기·전체 대학은 「게시판 ›」 시트에 · 「내 글」(내 것)도 시트에(S2) · 고른 칩은 낭독기에도 읽힌다');
    eq(await page.evaluate(() => { const s = document.querySelector('.sc-chiprow .sc-slot [data-cm="board-sheet"]'), r = s && s.getBoundingClientRect();
      return [!!s && s.textContent.replace(/\s+/g, ' ').trim(), !!r && r.left >= 0 && r.right <= innerWidth, !!s && !s.closest('.sc-scroll'), document.querySelectorAll('#community-body .sc-note').length]; }),
      ['게시판›', true, true, 0], '🔴 칩 줄 오른쪽 칸 「게시판 ›」 — 칩을 밀지 않아도 390px 화면 안에 보이고(칩 줄 밖) · 목록 위 정보 띠(게시판 신청 기다림)는 없다(상태 줄은 할 일 하나만 · S1)');
    eq(await page.evaluate(() => { const f = document.getElementById('sc-fab'); return [!!f && !f.hidden && getComputedStyle(f).display !== 'none' && f.textContent.trim(), document.querySelectorAll('#community-body [data-cm="compose"], #community-body .sc-bar .btn').length, !!document.querySelector('#community-body [data-cm="board-new"]')]; }),
      ['글쓰기', 0, false], '🔴 (R3 · S7) 처음 뜨는 「인기」에서도 쓰기가 보인다 — 목록 위 줄의 단추가 아니라 가운데 쓰기 알약 「글쓰기」 · 「게시판 만들기」는 「게시판 ›」 시트에');
    {
      /* 「게시판 ›」 시트(BD-02 두 층 · 재설계 R4) — ① 내 활동 세 줄(내 글 · 댓글 단 글 · 저장한 글) ② 「우리 학교」(학교별 게시판)/「모든 학교」 두 묶음 — 줄 = 이름 + 설명 + 오른쪽 고정 단추 ·
         ③ 내 신청 상태(기다림 · 거절 + 닫기) · 게시판 만들기 · 「내 글」을 고르면 칩 줄 맨 앞에 「내 글 ✕」 */
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      const t = (await sheetText(page)).replace(/\n/g, ' ');
      const shape = await page.evaluate(() => {
        const sh = document.getElementById('detail-sheet');
        const heads = [...sh.querySelectorAll('h4.sc-h')].map((h) => h.textContent.trim());
        const rows = (h) => { const box = [...sh.querySelectorAll('h4.sc-h')].find((x) => x.textContent.trim() === h); const list = box && box.nextElementSibling; return list ? [...list.querySelectorAll('[data-cm="board-pick"] b')].map((b) => b.textContent.trim()) : []; };
        const pins = [...sh.querySelectorAll('.sc-pin')].map((p) => [p.getAttribute('aria-label'), p.getAttribute('aria-pressed'), !p.closest('[data-cm="board-pick"]')]);
        const pin = sh.querySelector('.sc-pin'), r = pin && pin.getBoundingClientRect();
        return [heads, rows('내 활동'), rows('우리 학교'), rows('모든 학교'), pins.slice(0, 3), !!r && Math.round(r.width) >= 44 && Math.round(r.height) >= 44,
          [...sh.querySelectorAll('.sc-req')].map((x) => x.textContent.replace(/\s+/g, ' ').trim())];
      });
      eq([shape, /우리 학교 학생끼리/.test(t), await page.isVisible('#detail-sheet [data-cm="board-new"]')],
        [[['내 활동', '우리 학교', '모든 학교'], ['내 글', '댓글 단 글', '저장한 글'], ['자유게시판', '질문게시판', '새내기게시판'], ['전체 대학', '공고 이야기', '합격 후기'],
          [['자유게시판 고정', 'true', true], ['질문게시판 고정', 'true', true], ['새내기게시판 고정', 'false', true]], true,
          ['동아리 홍보 · 승인 기다림', '스터디 모집 · 거절 · 이미 비슷한 게시판이 있어요닫기']], true, true],
        '🔴 (BD-02) 「게시판 ›」 시트 — 내 활동 셋(내 글 · 댓글 단 글 · 저장한 글) · 「우리 학교」·「모든 학교」 두 묶음(이름 + 설명) · 줄마다 고정 단추(이름 「○○ 고정」 · 눌림 = 칩 줄에 붙은 것 · 줄 단추 밖 · 44px) · 내 신청(기다림 · 거절 · 까닭 + 닫기) · 게시판 만들기', t);
      eq(await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-req [data-cm="req-close"]')].map((b) => b.getAttribute('aria-label'))), ['스터디 모집 신청 닫기'],
        '(R4 검토) 신청 줄 「닫기」는 어느 신청인지 이름이 있다(낭독기에 「닫기」만 들리지 않게)');
      const mineAsked = () => received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)mine=is\.true/.test(r.query)).length;
      const m0 = mineAsked();
      await page.click('#detail-sheet [data-cm="board-pick"][data-v="mine"]');
      await page.waitForTimeout(600);
      const picked = await page.evaluate(() => { const c = document.querySelector('#cm-boards .chip.active'); return [!!c && c.textContent.replace(/\s+/g, ' ').trim(), !!c && c.dataset.cm, document.getElementById('detail-sheet').classList.contains('show'), !!c && document.activeElement === c]; });
      const asked = mineAsked() - m0;
      await page.click('#cm-boards [data-cm="board-off"]');
      await page.waitForTimeout(600);
      eq([picked, asked, await page.evaluate(() => [cm.pick, ((document.querySelector('#cm-boards .chip.active') || {}).textContent || '').trim(), !!document.querySelector('#cm-boards [data-cm="board-off"]')])],
        [['내 글 ✕', 'board-off', false, true], 1, ['hot', '인기', false]], '🔴 시트에서 「내 글」을 고르면 시트가 닫히고 칩 줄 맨 앞에 「내 글 ✕」(내 글을 받는다 · 초점도 그 칩) · 누르면 끄고 「인기」로');
    }
    {
      /* (BD-02) 고정 — 새내기게시판의 고정 단추를 누르면 그 자리의 눌림만 바뀌고(초점 그대로 · 시트를 다시 그리지 않는다) 뒤의 칩 줄에 붙는다 · 이 기기에 기억(계정마다) ·
         시트를 닫았다 다시 열어도 눌린 채 · 다시 누르면 칩 줄에서 빠진다 */
      const chipNames = () => page.evaluate(() => [...document.querySelectorAll('#cm-boards .chip')].map((c) => c.textContent.trim()));
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet .sc-pin[data-v="3"]');
      await page.waitForTimeout(200);
      const on = await page.evaluate((u) => [document.querySelector('#detail-sheet .sc-pin[data-v="3"]').getAttribute('aria-pressed'),
        !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-pin[data-v="3"]'), JSON.parse(localStorage.getItem('cm-pins:' + u) || '[]').includes('3')], UID);
      const chipsOn = await chipNames();
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      const again = await page.evaluate(() => document.querySelector('#detail-sheet .sc-pin[data-v="3"]').getAttribute('aria-pressed'));
      await page.click('#detail-sheet .sc-pin[data-v="3"]');
      await page.waitForTimeout(200);
      eq([on, chipsOn.includes('새내기게시판'), again, (await chipNames()).includes('새내기게시판')], [['true', true, true], true, 'true', false],
        '🔴 (BD-02) 새내기게시판 고정 → 그 자리 눌림(초점 그대로) · 뒤의 칩 줄에 붙고 이 기기에 기억 · 시트를 다시 열어도 눌린 채 · 다시 누르면 칩 줄에서 빠진다');
      /* 거절된 신청 줄 「닫기」 — 그 줄만 사라지고 초점은 「게시판 만들기」 · 다시 열어도 없다(이 기기에 적었다) · 기다리는 신청 줄은 그대로 */
      await page.click('#detail-sheet .sc-req [data-cm="req-close"]');
      await page.waitForTimeout(200);
      const closed = await page.evaluate(() => [document.querySelectorAll('#detail-sheet .sc-req').length, !!document.activeElement && document.activeElement.matches('#detail-sheet [data-cm="board-new"]')]);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      const reqs = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-req')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
      eq([closed, reqs], [[1, true], ['동아리 홍보 · 승인 기다림']], '🔴 (BD-02) 거절된 신청 줄 「닫기」 → 그 줄만 사라지고(초점은 「게시판 만들기」) · 다시 열어도 없다 · 기다리는 신청 줄은 그대로');
      /* 새 글 점 — 이 기기에서 마지막으로 연 뒤 새 글(서버 last_post_at · 0014) · 처음 본 게시판은 점 0(지금 것을 본 것으로) · 그 게시판 목록을 열면 꺼진다 */
      const dots = () => page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-dot[aria-label="새 글"]')].map((d) => d.closest('[data-cm="board-pick"]').dataset.v));
      const dot0 = await dots();
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      st.boardLast = { 1: new Date().toISOString() };   // 그새 자유게시판에 새 글
      await page.evaluate(() => cmLoadBoards());
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      const dot1 = await dots();
      await page.click('#detail-sheet [data-cm="board-pick"][data-v="1"]');   // 자유게시판으로 — 목록을 받으면 본 것으로
      await page.waitForTimeout(800);
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      const dot2 = await dots();
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      eq([dot0, dot1, dot2], [[], ['1'], []], '🔴 (BD-02) 새 글 점 — 처음 본 게시판은 점 없음 · 그새 새 글이 생긴 게시판(자유게시판)에 점(낭독기 「새 글」) · 그 게시판을 열면 꺼진다');
      /* 「댓글 단 글」(BD-02 내 활동) — 내 댓글이 달린 글 번호를 먼저 받고(cm_comments_v · 내 것만) 그 글들을 받는다(cm_posts_v id=in · 같은 글 한 번) · 칩 줄 맨 앞 「댓글 단 글 ✕」 */
      const c0 = received.length;
      await page.click('[data-cm="board-sheet"]');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-cm="board-pick"][data-v="commented"]');
      await page.waitForTimeout(800);
      const got = received.slice(c0);
      const asked = [got.filter((r) => r.path === '/rest/v1/cm_comments_v' && /(?:^|&)mine=is\.true(?:&|$)/.test(r.query)).length,
        got.filter((r) => r.path === '/rest/v1/cm_posts_v').map((r) => (r.query.match(/(?:^|&)id=in\.\(([\d,]+)\)/) || [])[1]).filter(Boolean)];
      const view = await page.evaluate(() => [((document.querySelector('#cm-boards .chip.active') || {}).textContent || '').replace(/\s+/g, ' ').trim(), [...document.querySelectorAll('#cm-list .sc-post')].map((b) => b.dataset.id),
        ((document.querySelector('#cm-list .sc-post .sc-row-ctx') || {}).textContent || '')]);
      await page.click('#cm-boards [data-cm="board-off"]');
      await page.waitForTimeout(600);
      eq([asked, view], [[1, ['11,13']], ['댓글 단 글 ✕', ['11', '13'], '자유게시판']],
        '🔴 (BD-02) 「댓글 단 글」 — 내 댓글이 달린 글 번호를 받고(같은 글 한 번) 그 글들을 받는다 · 칩 줄 맨 앞 「댓글 단 글 ✕」 · 섞인 목록이라 줄 맨 위에 게시판 이름');
    }
    /* 못 받아 온 것을 「글이 없어요」라고 하지 않는다 — 까닭과 「다시 불러오기」 */
    st.failView = 'cm_posts_v';
    await page.click('#cm-boards .chip:has-text("자유게시판")');
    await page.waitForTimeout(600);
    {
      const t = await page.innerText('#cm-list');
      ok(/문제가 생겼어요/.test(t) && /다시 불러오기/.test(t) && !/첫 글을 남겨 보세요|글이 아직 없어요/.test(t), '🔴 글 목록을 못 받아 왔으면 「없어요」가 아니라 까닭과 「다시 불러오기」가 보인다', t);
      await page.click('#cm-list [data-sc="retry"]');
      await page.waitForTimeout(700);
      ok(await page.isVisible('#cm-list .sc-post[data-cm="open"]'), '… 「다시 불러오기」를 누르면 글이 보인다');
    }
    {
      /* 게시판 표를 못 받아 왔으면 — 빈 칩 줄(인기·내 글·저장한 글만)로 그리지 않는다 · 까닭 + 다시 불러오기 · 끝없이 다시 받지 않는다
         (R1 검토 — 전에는 못 받으면 [] 로 굳어 빈 칩 줄이 그려지고 그 뒤로 다시 받지도 않았다) */
      const br = boardsReq();
      st.failView = 'cm_boards_v';
      await page.evaluate(() => { cmReset(); scRenderTab(); });
      await page.waitForTimeout(800);
      const t = await page.innerText('#sc-pane');
      eq([/문제가 생겼어요/.test(t) && /다시 불러오기/.test(t), await page.$$eval('#cm-boards', (x) => x.length), boardsReq() - br], [true, 0, 1],
        '🔴 게시판 표를 못 받아 왔으면 빈 칩 줄이 아니라 까닭과 「다시 불러오기」 — 한 번 묻고 멈춘다(끝없이 다시 받지 않는다)');
      if (await page.$('#sc-pane [data-sc="retry"]')) { await page.click('#sc-pane [data-sc="retry"]'); await page.waitForTimeout(800); }   // 단추가 없으면(되돌아간 판) 넘어지지 않고 아래 줄이 빨개진다
      ok(await page.isVisible('#cm-boards .chip:has-text("자유게시판")') && boardsReq() - br === 2, '… 「다시 불러오기」를 누르면 게시판 표를 다시 받아 칩이 보인다', boardsReq() - br);
      if (!await page.isVisible('#cm-boards .chip:has-text("자유게시판")')) { await page.evaluate(() => { cmReset(); scRenderTab(); }); await page.waitForTimeout(800); }   // 빨개졌어도 아래 검사들이 이어 돌게
    }
    await page.click('#cm-boards .chip:has-text("자유게시판")');
    await page.waitForTimeout(500);
    ok(await page.evaluate(() => !window.__xss && document.querySelectorAll('#community-body img').length === 0), '🔴 남이 쓴 제목·닉네임의 태그가 요소가 되지 않는다(목록)');
    {
      /* (BD-03 · S3) 목록 한 줄 — 미리보기 1줄(서버 preview · 🔴 목록 질의는 본문을 받지 않는다) · 꼬리표는 둘까지(중요한 차례 — 채택됨 · 현상금 …) ·
         이름 글의 학교는 학교가 섞이는 게시판(전체 대학)에서만(학교별 게시판 자유·새내기에는 없다) */
      const listQ = received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)limit=50(?:&|$)/.test(r.query)).pop();
      const sel = (((listQ || {}).query || '').match(/(?:^|&)select=([^&]*)/) || [])[1] || '';
      const rowInfo = await page.evaluate(() => {
        const row = document.querySelector('#cm-list .sc-post[data-id="11"]');
        const html = (p) => { const d = document.createElement('div'); d.innerHTML = cmPostRowHtml(Object.assign({ id: 9, board_id: 1, board_name: '자유게시판', title: '제목', nickname: '나래', school: '한국대학교', anon: false, like_count: 0, comment_count: 0, created_at: new Date().toISOString() }, p), 0, { mixed: false }); return d; };
        const tags = (p) => [...html(p).querySelectorAll('.sc-tag')].map((t) => t.textContent);
        const school = (b) => /한국대학교/.test(html({ board_id: b }).querySelector('.sc-post-meta').textContent);
        const body = row && row.querySelector('.sc-post-body');
        return [body ? body.textContent : null, body ? getComputedStyle(body).webkitLineClamp : null,
          tags({ best: true, bounty: 5, accepted_id: 3, review: true }), tags({ accepted_id: 3 }), [school(1), school(3), school(4)]];
      });
      eq([sel.split(',').includes('preview'), sel.split(',').includes('body'), rowInfo],
        [true, false, [pv(`본문 ${HOSTILE}`), '1', ['채택됨', '현상금 5'], ['채택됨'], [false, false, true]]],
        '🔴 (BD-03 · BD-15) 목록 줄 — 미리보기 한 줄(서버 preview · 목록은 본문을 받지 않는다) · 꼬리표는 둘까지(채택됨 · 현상금 n 이 먼저) · 「채택됨」 · 이름 글의 학교는 학교가 섞이는 게시판에서만');
    }
    await shot(page, 'board');
    /* ── 새 화면 장치(2026-12-22 · 커뮤니티 재설계 R1 · synthesis S4·S5 · D2) — 글은 시트가 아니라 #app 안 새 화면(#screen-cpost)이다.
       돌아갈 때 목록을 다시 받지 않고(보던 자리 그대로) · ‹ 와 오른쪽으로 쓸기(TouchEvent)가 같은 '온 곳'으로 간다 ── */
    const listReqs = () => received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)limit=50(?:&|$)/.test(r.query)).length;
    const postReqs = () => received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)id=eq\./.test(r.query)).length;
    const pageState = () => page.evaluate(() => {
      const fab = document.getElementById('btn-chat-fab');
      const was = fab.hidden;
      fab.hidden = false;                                     // chat.js 가 아래 탭을 따라 숨긴 것과 따로 — 화면 표식(CSS)만으로도 숨는가
      const fabShown = getComputedStyle(fab).display !== 'none';
      fab.hidden = was;
      return [currentScreen, !document.getElementById('screen-cpost').hidden, document.getElementById('screen-community').hidden, document.getElementById('detail-sheet').hidden,
        document.getElementById('bottom-nav').hidden, fabShown, document.querySelector('.nav-item.active')?.dataset.nav || null, document.activeElement && document.activeElement.id];
    });
    const listBefore = listReqs();
    await page.evaluate(() => { document.querySelector('#cm-list .sc-post[data-id="11"]').__mark = 'row-11'; });   // 목록 줄 단추가 그 단추 그대로인지(갈아 끼우지 않는지) 보려는 표시
    await page.click('.sc-post[data-cm="open"]');
    await page.waitForTimeout(600);
    eq(await pageState(), ['cpost', true, true, true, true, false, 'community', 'cpost-h'],
      '🔴 글은 시트가 아니라 새 화면(#screen-cpost)으로 열린다 — 아래 탭·마스코트는 숨고(마스코트는 화면 표식만으로도) · 아래 탭 표시는 「커뮤니티」 · 초점은 화면 제목(낭독기가 어디에 왔는지 읽는다)');
    eq(await page.evaluate(() => [document.getElementById('cpost-h').textContent, document.getElementById('cpost-sub').textContent]), ['자유게시판', '한국외국어대학교'],
      '… 머리는 게시판 이름 · 둘째 줄은 그 게시판이 보이는 범위(학교별 게시판이라 내 학교)');
    ok(await page.evaluate(() => !window.__xss && document.querySelectorAll('#screen-cpost img').length === 0) && (await page.innerText('#screen-cpost')).includes(HOSTILE), '🔴 글·댓글 본문도 글자 그대로 보인다(글 화면)');
    await shot(page, 'post');
    {
      /* (R3 · S8 · BD-04) 드문 동작은 머리줄 ⋮ 메뉴 하나 — 반응 줄은 「추천 n · 저장」 둘뿐 · 댓글 줄에도 「신고」 글자가 없다(댓글마다 ⋮) */
      const row = await page.evaluate(() => {
        const more = document.querySelector('#cpost-acts [data-cm="post-menu"]'), r = more && more.getBoundingClientRect();
        return [[...document.querySelectorAll('#cpost-body .sc-acts > *')].map((b) => b.textContent.trim().replace(/\d+/g, 'n')),
          document.querySelectorAll('#cpost-body [data-sc="report"], #cpost-body [data-sc="block"]').length, [...document.querySelectorAll('#cm-cmts button')].filter((b) => /신고|차단/.test(b.textContent)).length,
          !!more && more.getAttribute('aria-label'), !!r && Math.round(r.width) >= 44 && Math.round(r.height) >= 44, document.querySelectorAll('#cm-cmts [data-cm="cmt-menu"]').length];
      });
      eq(row, [['추천 n', '저장'], 0, 0, '글 더 보기', true, 1], '🔴 (R3 · S8) 글 화면 — 반응 줄은 「추천 n · 저장」 둘뿐 · 신고·차단 글자는 글 몸·댓글 줄에 없다 · 머리줄 ⋮(이름 「글 더 보기」 · 누르는 자리 44px) · 댓글마다 ⋮');
      /* 아이폰처럼 누른 단추에 초점이 안 가는 누름 — 닫으면 초점이 ⋮ 로 돌아온다(누른 단추를 시트에 넘긴다 · S14) */
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('#cpost-acts [data-cm="post-menu"]').click(); });
      await page.waitForTimeout(400);
      const menu = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => b.textContent.trim() + (b.classList.contains('danger') ? '!' : '')));
      const name = await page.evaluate(() => { const sh = document.getElementById('detail-sheet'); const t = document.getElementById(sh.getAttribute('aria-labelledby') || ''); return [sh.getAttribute('role'), sh.getAttribute('aria-modal'), t && t.textContent.trim(), sh.scrollHeight <= sh.clientHeight + 1]; });
      await page.evaluate(() => document.querySelector('#detail-sheet .sc-menu-close').click());
      await page.waitForTimeout(400);
      eq([menu, name, await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.activeElement && document.activeElement.matches('#cpost-acts [data-cm="post-menu"]')])],
        [['숨기기', '신고', '이 사람 차단!', '닫기'], ['dialog', 'true', '더 보기', true], ['cpost', false, true]],
        '🔴 남의 글 ⋮ → 메뉴 시트 하나(숨기기 · 신고 · 이 사람 차단(빨강) · 맨 밑 닫기 · 굴리지 않아도 다 보인다 · BD-04·13) · 시트는 낭독기에 대화 상자(이름은 첫 제목) · 「닫기」면 글 화면 그대로 · 초점은 ⋮ 로');
      await page.click('#cm-cmts [data-cm="cmt-menu"]');
      await page.waitForTimeout(300);
      const cmenu = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => [b.textContent.trim(), b.dataset.sc || b.dataset.cm || '', b.dataset.type || '']));
      await page.click('#detail-sheet .sc-menu-close');
      await page.waitForTimeout(400);
      eq(cmenu, [['신고', 'report', 'comment'], ['이 사람 차단', 'block', 'comment'], ['닫기', 'back', '']], '… 남의 댓글 ⋮ → 신고(그 댓글) · 이 사람 차단 · 닫기');
    }
    {
      const before = received.filter((r) => r.path === '/rest/v1/cm_posts_v').length;
      await page.click('#cpost-body [data-cm="vote"]');
      await page.waitForTimeout(350);
      eq([await page.$eval('#cpost-body [data-cm="vote"]', (b) => b.textContent.trim() + '/' + b.classList.contains('active')), received.filter((r) => r.path === '/rest/v1/cm_posts_v').length - before, lastRpc('post_vote') && lastRpc('post_vote').body],
        ['추천 4/true', 0, { p_id: 11 }], '🔴 추천은 누른 자리에서 바로 바뀐다 — 글을 통째로 다시 받아 그리지 않는다(전에는 화면이 한 번 깜박였다)');
    }
    {
      /* 댓글 — 아래 고정 줄 **한 줄**(S6 · BD-01 — 「익명」 · 입력칸 · 「등록」 · 높이 48px) · 🔴 익명 여부는 입력칸 옆 같은 줄(키보드가 올라와도 줄과 함께 그 바로 위 —
         F22 「입력칸 아래에 있으면 자판에 가렸다」의 뜻) · 괄호 설명 대신 나갈 이름(켜면 「익명」 · 끄면 내 닉네임 · 이름은 낭독기에 「익명으로 쓰기」) ·
         빈 칸이면 「등록」 꺼진 꼴(눌러도 요청 0 · 초점은 칸) · 단 뒤에도 글 화면을 다시 열지 않는다(보던 자리 그대로) */
      const bar = await page.evaluate(() => {
        const a = document.getElementById('cm-cmt-anon'), i = document.getElementById('cm-cmt-in'), g = document.getElementById('cm-cmt-go'), row = document.querySelector('#cpost-foot .sc-cmt-row');
        const ra = a.closest('label').getBoundingClientRect(), ri = i.getBoundingClientRect(), rg = g.getBoundingClientRect(), rr = row.getBoundingClientRect();
        return [ra.right <= ri.left + 1 && ri.right <= rg.left + 1, Math.round(ra.top) < Math.round(ri.bottom) && Math.round(ri.top) < Math.round(ra.bottom), Math.round(rr.height) >= 48,
          a.getAttribute('aria-label'), document.getElementById('cm-cmt-as').textContent, /끄면 닉네임이 보여요/.test(document.getElementById('cpost-foot').innerText), g.getAttribute('aria-disabled')];
      });
      await page.click('#cm-cmt-anon');
      const asNick = await page.evaluate(() => document.getElementById('cm-cmt-as').textContent);
      await page.click('#cm-cmt-anon');
      const asAnon = await page.evaluate(() => document.getElementById('cm-cmt-as').textContent);
      const cc0 = rpcs('comment_create').length;
      await page.click('#cm-cmt-go', { force: true });   // 빈 칸 — 꺼진 「등록」(aria-disabled 는 자동 누름이 기다리므로 force)
      await page.waitForTimeout(200);
      const empty = [rpcs('comment_create').length - cc0, await page.evaluate(() => document.activeElement && document.activeElement.id)];
      await page.fill('#cm-cmt-in', ' ');
      const blank = await page.evaluate(() => document.getElementById('cm-cmt-go').getAttribute('aria-disabled'));
      eq([bar, asNick, asAnon, empty, blank], [[true, true, true, '익명으로 쓰기', '익명', false, 'true'], '가람', '익명', [0, 'cm-cmt-in'], 'true'],
        '🔴 (BD-01) 댓글 줄 한 줄 — 「익명」 · 입력칸 · 「등록」이 같은 줄(48px) · 익명을 끄면 그 자리가 내 닉네임(괄호 설명 없음 · 이름은 「익명으로 쓰기」) · 빈 칸(빈칸만도)이면 「등록」 꺼짐 — 눌러도 요청 0 · 초점은 칸');
      /* 답글이면 줄 위 띠 「익명1에게 답글 ✕」 — ✕ 는 이름 「답글 취소」 · 누르면 띠가 사라지고 초점은 칸(지운 단추에 남지 않게) */
      await page.click('#cm-cmts [data-cm="reply"]');
      await page.waitForTimeout(200);
      /* (R4 검토) 초점이 간 입력칸의 설명(aria-describedby)이 띠 글자 — 낭독기가 「댓글 입력」과 함께 누구에게 답하는지도 읽는다 · 풀면 뗀다 */
      const desc = () => page.evaluate(() => { const i = document.getElementById('cm-cmt-in'), id = i.getAttribute('aria-describedby'), d = id && document.getElementById(id); return id ? (d ? d.textContent : '(없는 id)') : null; });
      const band = await page.evaluate(() => { const b = document.getElementById('cm-reply-to'), x = b.querySelector('[data-cm="reply-off"]'); return [!b.hidden, b.textContent.replace(/\s+/g, ' ').trim(), !!x && x.getAttribute('aria-label'), cm.replyTo, document.activeElement && document.activeElement.id]; });
      const descOn = await desc();
      await page.click('#cm-reply-to [data-cm="reply-off"]');
      await page.waitForTimeout(200);
      eq([band, descOn, await page.evaluate(() => [document.getElementById('cm-reply-to').hidden, cm.replyTo, document.activeElement && document.activeElement.id]), await desc()],
        [[true, '익명1에게 답글✕', '답글 취소', 21, 'cm-cmt-in'], '익명1에게 답글', [true, null, 'cm-cmt-in'], null],
        '🔴 (BD-01 · R4 검토) 답글 띠 「익명1에게 답글 ✕」(✕ 이름 「답글 취소」 · 입력칸 설명이 「익명1에게 답글」 — 낭독기가 칸과 함께 읽는다) · 누르면 띠가 사라지고 설명도 떨어지고 초점은 칸');
      const depth = await page.evaluate(() => sc.nav.length);
      await page.fill('#cm-cmt-in', '저도 궁금해요');
      await page.click('#cm-cmt-form button[type="submit"]');
      await page.waitForTimeout(600);
      eq([lastRpc('comment_create') && lastRpc('comment_create').body, await page.evaluate(() => [currentScreen, sc.nav.length]), await page.inputValue('#cm-cmt-in')],
        [{ p_post: 11, p_body: '저도 궁금해요', p_anon: true, p_parent: null }, ['cpost', depth], ''], '🔴 댓글을 달아도 글 화면을 다시 열지 않는다(같은 화면의 속만 바뀐다 · 되돌아갈 쌓기가 늘지 않는다) · 입력칸은 비워진다');
    }
    {
      /* 아래 고정 줄은 화면 바닥에 — 글이 짧을 때도, 글이 길어 끝까지 굴렸을 때도(BD-01 ③) */
      const gap = () => page.evaluate(() => Math.round(document.getElementById('cpost-foot').getBoundingClientRect().bottom - innerHeight));
      const short = await gap();
      await page.evaluate(() => document.getElementById('cpost-body').insertAdjacentHTML('beforeend', '<div id="zz-tall" style="height:2400px"></div>'));
      const longTop = await gap();
      await page.evaluate(() => appScrollTo(appScroller().scrollHeight));
      await page.waitForTimeout(120);
      const longEnd = await gap();
      await page.evaluate(() => { document.getElementById('zz-tall').remove(); appScrollTo(0); });
      ok([short, longTop, longEnd].every((g) => Math.abs(g) <= 2), '🔴 아래 고정 댓글 줄 바닥이 화면 바닥(±2px)이다 — 글이 짧아도 · 길어도 · 끝까지 굴려도', [short, longTop, longEnd]);
    }
    {
      /* 글 화면 위로 뜬 시트(신고)를 닫으면 글 화면 그대로 — 시트일 때는 신고가 글 시트를 밀어내 글을 다시 받았다(CH-01 · S4) */
      const pr = postReqs(), lr = listReqs();
      await page.click('#cpost-acts [data-cm="post-menu"]');      // (R3 · S8) 신고는 머리줄 ⋮ 메뉴 안
      await page.waitForTimeout(300);
      await page.click('#detail-sheet [data-sc="report"][data-type="post"]');
      await page.waitForTimeout(400);
      ok(/세 명이 신고하면/.test(await sheetText(page)) && !/돌아가기/.test(await sheetText(page)), '글 화면 위로 신고 시트가 뜬다(글은 시트가 아니라 「돌아가기」가 없다 — 닫으면 글 화면이 그대로다)');
      await swipeDown(page, '#detail-sheet');
      await page.waitForTimeout(500);
      eq([await page.evaluate(() => [currentScreen, !document.getElementById('screen-cpost').hidden, document.getElementById('detail-sheet').classList.contains('show')]), postReqs() - pr, listReqs() - lr],
        [['cpost', true, false], 0, 0], '🔴 신고 시트를 쓸어 닫으면 글 화면이 그대로다 — 글도 목록도 다시 받지 않는다');
    }
    {
      const lr = listReqs();
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(500);
      eq([await page.evaluate(() => [currentScreen, document.getElementById('bottom-nav').hidden, document.getElementById('screen-cpost').hidden]), listReqs() - lr, listReqs() - listBefore],
        [['community', false, true], 0, 0], '🔴 ‹ 로 돌아가면 목록이 그대로다 — 목록을 다시 받지 않는다(열 때도 돌아올 때도 0건)');
      eq(await page.$eval('#cm-list .sc-post[data-id="11"]', (el) => /추천 4/.test(el.textContent)), true, '… 글에서 누른 추천은 목록의 그 줄에도 고쳐져 있다(다시 받지 않고 그 줄만)');
      eq(await page.evaluate(() => document.querySelector('#cm-list .sc-post[data-id="11"]').__mark || null), 'row-11', '… 목록의 그 줄은 숫자만 바뀌고 단추는 그 단추 그대로다(갈아 끼우지 않는다 — 연 단추가 살아 있어야 초점이 돌아온다)');
      ok(await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#cm-list .sc-post[data-id="11"]')),
        '🔴 … 초점도 연 줄로 돌아온다(글 화면이 그 줄의 숫자를 고쳐도 · 전에는 줄 단추를 갈아 끼워 문서 맨 앞 BODY 로 떨어졌다 — S14)',
        await page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.className || document.activeElement.tagName)));
    }
    {
      /* 키보드만으로 — 줄에 초점 → Enter(글 화면 · 제목에 초점) → Shift+Tab 으로 ‹ → Enter ⇒ 초점이 연 줄로(R1 검토 · S14) */
      await page.focus('#cm-list .sc-post[data-id="11"]');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(600);
      const inPost = await page.evaluate(() => [currentScreen, document.activeElement && document.activeElement.id]);
      await page.keyboard.press('Shift+Tab');
      const onBack = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#screen-cpost .sub-back'));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      eq([inPost, onBack, await page.evaluate(() => [currentScreen, !!document.activeElement && document.activeElement.matches('#cm-list .sc-post[data-id="11"]')])],
        [['cpost', 'cpost-h'], true, ['community', true]], '🔴 키보드로 연 글에서 ‹ 로 돌아오면 초점이 연 줄로 돌아온다(키보드·낭독기 사용자가 문서 맨 앞에서 다시 찾지 않는다)');
    }
    {
      /* 긴 목록을 600px 굴린 자리에서 글을 열고 → 오른쪽으로 쓸어(TouchEvent) 돌아오면 그 자리(±4px) · 목록 요청 0(BD-01 ②) */
      st.manyPosts = 30;
      await page.click('#cm-boards .chip:has-text("자유게시판")');
      await page.waitForTimeout(700);
      await page.evaluate(() => appScrollTo(600));
      await page.waitForTimeout(150);
      const y0 = await page.evaluate(() => appScroller().scrollTop);
      const lr = listReqs();
      const opened = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#cm-list .sc-post')].find((x) => { const r = x.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 200; });
        if (b) b.click();
        return b ? Number(b.dataset.id) : null;
      });
      await page.waitForTimeout(600);
      ok(y0 === 600 && opened > 100 && await page.evaluate(() => currentScreen === 'cpost' && appScroller().scrollTop === 0), '(긴 목록을 600px 굴린 자리에서 글을 연다 — 글 화면은 맨 위에서 시작한다)', [y0, opened]);
      await page.click('#cpost-body [data-cm="vote"]');
      await page.waitForTimeout(300);
      await swipeRight(page, { x: 200, y: 450 });
      await page.waitForTimeout(300);
      const y1 = await page.evaluate(() => appScroller().scrollTop);
      eq([await page.evaluate(() => currentScreen), Math.abs(y1 - y0) <= 4, listReqs() - lr], ['community', true, 0], '🔴 오른쪽으로 쓸면(TouchEvent) 목록으로 — 굴려 둔 자리(±4px) 그대로 · 목록 요청 0건', [y0, y1]);
      eq(await page.$eval(`#cm-list .sc-post[data-id="${opened}"]`, (el) => /추천 3/.test(el.textContent)).catch(() => false), true, '… 그 글에서 누른 추천이 목록의 그 줄에 고쳐져 있다');
      ok(await page.evaluate((id) => !!document.activeElement && document.activeElement.matches(`#cm-list .sc-post[data-id="${id}"]`), opened),
        '🔴 … 쓸어 돌아와도 초점은 연 줄로(누른 줄을 기억한다 — 아이폰처럼 누른 단추에 초점이 안 가는 때도)', await page.evaluate(() => document.activeElement && (document.activeElement.dataset.id || document.activeElement.tagName)));
      st.manyPosts = 0;
    }
    {
      /* 글 화면에서 차단하면 그 화면을 그 자리에서 다시 받는다 — 막은 사람의 글이면 「볼 수 없는 글이에요」(목록으로 튕기지 않는다 · 머리는 그대로) */
      await page.evaluate(() => cmOpenPost(11));
      await page.waitForTimeout(700);
      await page.click('#cpost-acts [data-cm="post-menu"]');
      await page.waitForTimeout(300);
      await page.click('#detail-sheet [data-sc="report"][data-type="post"]');
      await page.waitForTimeout(400);
      st.blockedPost = true;
      await page.click('#detail-sheet [data-sc="block"]');   // 차단은 두 번 눌러야 한다(scArm)
      await page.click('#detail-sheet [data-sc="block"]');
      await page.waitForTimeout(900);
      eq([await page.evaluate(() => [currentScreen, document.getElementById('cpost-h').textContent, document.getElementById('detail-sheet').classList.contains('show')]),
        /볼 수 없는 글이에요/.test(await page.innerText('#cpost-body')), lastRpc('block_by_target') && lastRpc('block_by_target').body],
        [['cpost', '자유게시판', false], true, { p_type: 'post', p_id: 11 }], '🔴 글 화면에서 차단하면 그 자리에서 다시 받는다 — 막은 사람의 글이면 「볼 수 없는 글이에요」 · 머리는 그대로(목록으로 튕기지 않는다)');
      st.blockedPost = false;
      await page.click('#cpost-body [data-sc="nav-back"]');
      await page.waitForTimeout(700);
    }
    {
      /* 아래 댓글 줄은 받는 동안에도 바로(S6 「뼈대는 몸만 — 머리·아래 줄은 바로」 · R1 검토) — 꺼진 채(글자를 못 친다 · id 없음) · 받은 뒤 쓸 수 있는 줄로 · 높이는 그대로 */
      const pre = await page.evaluate(() => {
        cmOpenPost(11);
        const f = document.getElementById('cpost-foot');
        return [!f.hidden, !!f.querySelector('input[type="text"][disabled]'), !!document.getElementById('cm-cmt-in'), Math.round(f.getBoundingClientRect().height)];
      });
      await page.waitForTimeout(600);
      const got = await page.evaluate(() => { const f = document.getElementById('cpost-foot'), i = document.getElementById('cm-cmt-in'); return [!f.hidden, !!i && !i.disabled, Math.round(f.getBoundingClientRect().height)]; });
      eq([pre.slice(0, 3), got.slice(0, 2), pre[3] > 0 && Math.abs(pre[3] - got[2]) <= 1], [[true, true, false], [true, true], true],
        '아래 댓글 줄은 글을 받는 동안에도 바로 보인다(꺼진 채 — S6 「뼈대는 몸만」) · 받은 뒤 쓸 수 있는 줄로 바뀌고 높이는 그대로다(받는 순간 튀지 않는다)', [pre, got]);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(400);
    }
    {
      /* 볼 수 없는 글 · 못 받아 온 글 — 다른 얼굴(S9 · 13-1) */
      await page.evaluate(() => cmOpenPost(999));
      await page.waitForTimeout(600);
      const t = await page.innerText('#cpost-body');
      ok(/볼 수 없는 글이에요/.test(t) && /목록으로/.test(t) && await page.isHidden('#cpost-foot'), '볼 수 없는 글(지워졌거나 막힌 글)은 몸에 한 줄 + 「목록으로」 — 댓글 줄은 없다(BD-11 · S9)', t);
      await page.click('#cpost-body [data-sc="nav-back"]');
      await page.waitForTimeout(400);
      eq(await page.evaluate(() => currentScreen), 'community', '… 「목록으로」를 누르면 목록으로');
      st.failView = 'cm_posts_v';
      await page.evaluate(() => cmOpenPost(11));
      await page.waitForTimeout(600);
      const t2 = await page.innerText('#cpost-body');
      ok(/문제가 생겼어요/.test(t2) && /다시 불러오기/.test(t2) && !/볼 수 없는 글/.test(t2), '🔴 글을 못 받아 왔으면 「볼 수 없는 글」이 아니라 까닭과 「다시 불러오기」(없는 것과 못 받은 것은 다르다)', t2);
      const lr = listReqs();
      await page.click('#cpost-body [data-sc="retry"]');
      await page.waitForTimeout(600);
      ok((await page.innerText('#cpost-body')).includes(HOSTILE) && listReqs() === lr, '… 「다시 불러오기」를 누르면 그 글만 다시 받는다(탭을 처음부터 다시 받지 않는다)');
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(400);
    }
    {
      /* 안쪽 화면 아홉이 같은 장치로 돈다 — 열면 제목에 초점 · 안쪽 화면 손짓 · 아래 탭은 글·모집 글·과팅 글·대화방·쓰기에서만 숨는다 · ‹ 는 목록으로 */
      const PAGES = ['cpost', 'cteam', 'cgate', 'croom', 'crooms', 'cmine', 'cref', 'cwallet', 'cwrite'], FULL = ['cpost', 'cteam', 'cgate', 'croom', 'cwrite'];
      const rows = await page.evaluate(async () => {
        const out = [];
        for (const n of SC_PAGES) {
          scNav(n, {});
          await new Promise((r) => setTimeout(r, 60));
          out.push([n, currentScreen === n, document.getElementById('bottom-nav').hidden, document.querySelector('.nav-item.active')?.dataset.nav || null, document.activeElement && document.activeElement.id, document.getElementById('app').classList.contains('on-sub-screen')]);
          scNavBack();
          await new Promise((r) => setTimeout(r, 60));
          out.push(['back', currentScreen]);
        }
        return out;
      });
      eq(rows, PAGES.flatMap((n) => [[n, true, FULL.includes(n), 'community', n + '-h', true], ['back', 'community']]),
        '🔴 안쪽 화면 아홉 — 전부 열리고(제목에 초점 · 오른쪽으로 쓸어 뒤로) · 아래 탭은 다섯(글·모집 글·과팅 글·대화방·쓰기)에서만 숨고 · 아래 탭 표시는 「커뮤니티」 · ‹ 는 온 곳으로');
      await page.evaluate(() => scNav('cwallet', {}));
      await page.waitForTimeout(300);
      await swipeRight(page, { x: 200, y: 450 });
      eq(await page.evaluate(() => currentScreen), 'community', '… 아래 탭이 보이는 안쪽 화면(지갑 전체)도 오른쪽으로 쓸면 온 곳으로');
    }
    {
      /* 게시판 표를 못 받았으면 쓰기는 「게시판을 골라 주세요」가 아니라 그 까닭 — 다음에 누르면 다시 받는다 · 고치기는 게시판 표 없이도 열린다(R1 검토 — 전에는 [] 를 믿어 막혔다).
         (R3 · S7) 쓰기는 목록 위 단추가 아니라 가운데 쓰기 알약 → 쓰기 화면(#screen-cwrite) */
      await page.evaluate(() => cmReset());
      st.failView = 'cm_boards_v';
      await page.click('#sc-fab');
      await page.waitForTimeout(500);
      const first = [await page.evaluate(() => currentScreen), await page.innerText('#toast').catch(() => '')];
      await page.click('#sc-fab');
      await page.waitForTimeout(500);
      const second = await page.evaluate(() => [currentScreen, !!document.getElementById('cm-title')]);
      eq([first[0], /문제가 생겼어요/.test(first[1]) && !/골라 주세요/.test(first[1]), second], ['community', true, ['cwrite', true]],
        '🔴 게시판 표를 못 받았으면 쓰기 알약이 「게시판을 골라 주세요」가 아니라 까닭을 말하고 · 다시 누르면 다시 받아 쓰기 화면이 열린다', first);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(400);
      await page.evaluate(() => cmReset());
      st.failView = 'cm_boards_v';
      await page.evaluate(() => cmCompose({ edit: { id: 11, board_id: 1, title: '고칠 제목', body: '고칠 본문' } }));
      await page.waitForTimeout(500);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('cwrite-h').textContent, (document.getElementById('cm-title') || {}).value, !document.getElementById('cm-wboard'), (document.getElementById('sc-write-go') || {}).textContent]),
        ['cwrite', '글 고치기', '고칠 제목', true, '저장'], '… 고치기는 게시판 표를 못 받아도 열린다(제목·본문만 고친다 · 게시판 고르기 칩 없음 · 머리줄 단추는 「저장」)');
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(400);
      await page.evaluate(() => { if (!(Array.isArray(cm.boards) && cm.boards.length)) cmReset(); });   // 아래 쓰기 검사는 게시판 표를 새로 받아 시작한다
      await page.waitForTimeout(400);
    }
    {
      /* (R3 · S7) 쓰기 화면 한 틀 — X · 가운데 제목 · 오른쪽 「올리기」(다 채워야 켜진다 · 꺼진 채 눌러도 요청 없이 빠진 칸으로) · 늘 깔린 연락처 안내 줄 없음 ·
         X 는 묻지 않고 닫는다(쓰던 글은 메모리에 · 다시 열면 그대로) · 아이폰처럼 누른 단추에 초점이 안 가도 X 로 돌아오면 초점은 쓰기 알약으로(누른 단추를 넘긴다) */
      await page.click('#cm-boards .chip[data-v="hot"]');
      await page.waitForTimeout(600);
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-fab').click(); });
      await page.waitForTimeout(600);
      const opened = await page.evaluate(() => {
        const h = document.getElementById('cwrite-h'), r = h.getBoundingClientRect(), go = document.getElementById('sc-write-go');
        return [currentScreen, document.activeElement && document.activeElement.id, Math.abs((r.left + r.right) / 2 - innerWidth / 2) <= 24, go && go.getAttribute('aria-disabled'),
          document.getElementById('bottom-nav').hidden, /적을 수 없어요/.test(document.getElementById('cwrite-body').innerText), document.querySelectorAll('#cm-wboard .chip').length > 0];
      });
      const goOff = () => page.evaluate(() => document.getElementById('sc-write-go').getAttribute('aria-disabled'));
      await page.fill('#cm-title', '쓰다 만 제목');
      const titleOnly = await goOff();
      const pc0 = rpcs('post_create').length;
      await page.click('#sc-write-go', { force: true });   // 꺼진 단추 — 눌러 본다(aria-disabled 는 자동 누름이 기다리므로 force)
      await page.waitForTimeout(200);
      const pressed = [rpcs('post_create').length - pc0, await page.evaluate(() => document.activeElement && document.activeElement.id)];
      await page.evaluate(() => document.querySelector('#screen-cwrite .sub-back').click());
      await page.waitForTimeout(500);
      const back = await page.evaluate(() => [currentScreen, document.activeElement && document.activeElement.id, document.getElementById('detail-sheet').classList.contains('show')]);
      await page.click('#sc-fab');
      await page.waitForTimeout(500);
      eq([opened, titleOnly, pressed, back, await page.inputValue('#cm-title')],
        [['cwrite', 'cwrite-h', true, 'true', true, false, true], 'true', [0, 'cm-body'], ['community', 'sc-fab', false], '쓰다 만 제목'],
        '🔴 (R3 · S7) 쓰기 화면 — 제목에 초점 · 가운데 제목 · 「올리기」는 처음에 꺼짐(제목만 써도 꺼짐 · 눌러도 요청 0 · 빠진 본문 칸으로 초점) · 아래 탭 숨김 · 늘 깔린 연락처 안내 없음 · X 는 묻지 않고 닫혀 초점은 쓰기 알약 · 다시 열면 쓰던 글 그대로');
    }
    {
      /* 글자 수는 80% 넘을 때만(「48/60」 · 끝까지 가면 빨강) · 연락처는 칠 때 그 칸 아래 한 줄 + 「올리기」 잠금 — 🔴 서버(social_has_contact)와 같은 규칙만:
         「카카오뱅크 장학금」·공고 주소(게시판 글은 링크가 된다)는 막지 않는다(넓게 막으면 서버가 받는 글을 앱이 막는다) */
      const count = () => page.evaluate(() => { const c = document.getElementById('cm-title-count'); return [c.hidden, c.textContent, c.classList.contains('full')]; });
      await page.fill('#cm-title', '가'.repeat(47));
      const c47 = await count();
      await page.fill('#cm-title', '가'.repeat(48));
      const c48 = await count();
      await page.fill('#cm-title', '가'.repeat(60));
      const c60 = await count();
      await page.fill('#cm-title', '열람실 질문');
      await page.fill('#cm-body', '010-1234-5678 로 연락 주세요');
      const phone = await page.evaluate(() => [!document.getElementById('cm-body-contact').hidden, document.getElementById('cm-body-contact').textContent, document.getElementById('sc-write-go').getAttribute('aria-disabled'), document.getElementById('cm-body').getAttribute('aria-invalid')]);
      await page.fill('#cm-body', '카카오뱅크 장학금 공고 https://www.kosaf.go.kr/notice 보셨나요');
      const loose = await page.evaluate(() => [document.getElementById('cm-body-contact').hidden, document.getElementById('sc-write-go').getAttribute('aria-disabled')]);
      eq([c47, c48, c60, phone, loose], [[true, '47/60', false], [false, '48/60', false], [false, '60/60', true], [true, '연락처는 적을 수 없어요', 'true', 'true'], [true, null]],
        '🔴 글자 수는 80%(48/60)부터 보이고 끝(60/60)이면 빨강 · 전화번호를 치면 그 칸 아래 「연락처는 적을 수 없어요」 + 「올리기」 잠김 · 「카카오뱅크」 낱말·공고 주소는 막지 않는다(서버와 같은 규칙)');
      /* 두 벌 대조 — 앱의 SC_CONTACT_PUB 이 서버 social_has_contact(0009)의 글자와 같다(한쪽만 고치면 빨개진다) */
      const sql = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0009_social_members.sql'), 'utf8');
      const fn = (sql.match(/function public\.social_has_contact[\s\S]*?\$\$([\s\S]*?)\$\$/) || [])[1] || '';
      const pats = [...fn.matchAll(/~\*?\s*'([^']+)'/g)].map((m) => m[1]);
      const js = await page.evaluate(() => [SC_CONTACT_PUB.loose.source, SC_CONTACT_PUB.strict.source, SC_CONTACT_PUB.loose.flags]);
      const norm = (x) => x.replace(/\\\//g, '/');
      eq([pats.length, norm(js[0]), norm(js[1]), js[2]], [3, `${pats[0]}|${pats[1]}`, `${pats[0]}|${pats[1]}|${pats[2]}`, 'i'],
        '🔴 쓰기 화면의 연락처 규칙(SC_CONTACT_PUB)은 서버 social_has_contact 와 글자가 같다 — 글·댓글(loose) · 모집 글·과팅·카드(strict = 링크까지)');
    }
    await page.fill('#cm-body', '');
    /* 체크 상자가 앱의 입력칸 공통 규칙(너비 100%)을 그대로 받아 **빈 글상자**로 보였다 — 2026-11-30 시안 사진으로 확인 */
    const box = await page.$eval('#cm-anon', (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    ok(box[0] > 0 && box[0] <= 24 && box[0] === box[1], '「익명으로」 체크 상자가 작은 네모다(글상자처럼 길게 늘어나지 않는다)', box);
    await page.fill('#cm-title', '시험 기간 열람실');
    await page.fill('#cm-body', '중도 몇 시까지 여나요');
    await page.click('#sc-write-go');
    await page.waitForTimeout(900);
    const pc = lastRpc('post_create');
    eq(pc && Object.keys(pc.body).sort(), ['p_anon', 'p_board', 'p_body', 'p_bounty', 'p_ref_id', 'p_ref_kind', 'p_ref_title', 'p_title'], '🔴 글쓰기가 보내는 칸 — 게시판·제목·본문·익명·붙은 공고·현상금뿐(닉네임·학교·학과 없음)');
    eq(pc && [pc.body.p_board, pc.body.p_anon, pc.body.p_bounty], [1, true, 0], '… 익명이 기본으로 켜져 있다');
    eq(await page.evaluate(() => [currentScreen, cm.pick, (document.querySelector('#cm-list .sc-post') || { dataset: {} }).dataset.id || null, !!document.querySelector('#cm-list .sc-post[data-id="77"].sc-new'),
      !!document.activeElement && document.activeElement.matches('#cm-list .sc-post[data-id="77"]')]),
      ['community', '1', '77', true, true], '🔴 (R3 · S7 · BD-10 · S14) 올리면 그 게시판 칩(자유게시판)으로 돌아가 맨 위 새 줄 제목을 강조한다 — 「인기」에서 써도 새 글이 보인다 · 초점은 그 새 줄(「올렸어요」 알림 동안 숨는 쓰기 알약에 두면 초점이 풀린다)');
    ok(/글을 올렸어요/.test(await page.innerText('#toast').catch(() => '')), '… 알림 「글을 올렸어요」');
    st.newPost = false;
    await page.waitForTimeout(2600);   // 알림이 내려가면 쓰기 알약이 다시 보인다(알림이 떠 있는 동안은 숨는다)
    await page.click('#sc-fab');
    await page.waitForTimeout(400);
    eq(await page.inputValue('#cm-title'), '', '… 올린 뒤에는 쓰던 글을 지운다(다음 글에 딸려 오지 않는다)');
    await page.click('#screen-cwrite .sub-back');
    await page.waitForTimeout(400);
    {
      /* 🔴 안쪽 화면(글)에서 학교 확인·닉네임을 마치고 ‹ 로 돌아오면 — 커뮤니티는 다시 그리지 않으므로(keep) 머리 쪽이 그 자리에서 맞아야 한다
         (R2 검토: 「글쓰기·팀 지원은 학교 확인 뒤에 돼요 [학교 확인]」이 남고 대화 단추가 숨은 채였다 · 누르면 이미 확인한 학생에게 메일 인증 시트가 다시 떴다) */
      await page.evaluate(() => { sc.me = null; renderCommunity(); });   // 확인 전 모습(상태 줄 하나 · 대화 단추 숨김)
      await page.waitForTimeout(900);
      const before = await page.evaluate(() => [document.querySelectorAll('#sc-todo .sc-note').length, document.getElementById('sc-chat').hidden]);
      await page.click('#cm-list .sc-post[data-cm="open"]');
      await page.waitForTimeout(800);
      await page.evaluate(() => scProfileOpen());   // 글 화면에서 확인을 마치면 뜨는 닉네임 시트(scMailCheck → scProfileOpen)
      await page.waitForTimeout(300);
      await page.fill('#sc-nick', '가람');
      await page.fill('#sc-dept', '영어통번역학과');
      await page.click('[data-sc="profile-save"]');
      await page.waitForTimeout(800);
      const onPost = await page.evaluate(() => currentScreen);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(700);
      eq([before, onPost, await page.evaluate(() => [currentScreen, document.querySelectorAll('#sc-todo .sc-note').length, document.getElementById('sc-chat').hidden])],
        [[1, true], 'cpost', ['community', 0, false]],
        '🔴 글 화면에서 닉네임까지 마치고 ‹ 로 돌아오면 「학교 확인」 상태 줄이 없고 대화 단추가 보인다(커뮤니티를 다시 그리지 않아도 머리 쪽은 그 자리에서 고친다)');
    }
    /* ── (재설계 R4 · 게시판 P0) 목록 끝 · 글 화면의 새 자리 — 댓글 자리 · 붙은 공고 · 댓글을 달 수 없는 글 · 질문 글 고치기 잠금 · 숨기기 · 공고 이야기 칩 ── */
    {
      /* (BD-03) 목록 끝까지 굴려도 마지막 줄 메타가 마스코트와 겹치지 않는다 · 숫자는 메타 끝 **왼쪽**(오른쪽 끝을 비운다 — 사진 04 · 마스코트는 가장자리에 붙는다).
         메타는 줄 폭을 다 쓰는 상자라 상자가 아니라 **글자 폭**(Range)으로 잰다 */
      st.manyPosts = 30;
      await page.evaluate(() => { cm.posts = null; return cmRender(); });
      await page.waitForTimeout(800);
      await page.evaluate(() => appScrollTo(appScroller().scrollHeight));
      await page.waitForTimeout(200);
      const cross = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('#cm-list .sc-post')], m = document.getElementById('btn-chat-fab');
        const meta = rows.length ? rows[rows.length - 1].querySelector('.sc-post-meta') : null;
        if (!meta) return [rows.length, null, null];
        const was = m.hidden; m.hidden = false;
        const rg = document.createRange(); rg.selectNodeContents(meta);
        const a = rg.getBoundingClientRect(), b = m.getBoundingClientRect();
        m.hidden = was;
        return [rows.length, Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)), a.right <= b.left];
      });
      await page.evaluate(() => appScrollTo(0));
      st.manyPosts = 0;
      eq(cross, [31, 0, true], '🔴 (BD-03) 목록 끝까지 굴려도 마지막 줄 메타 글자가 마스코트와 겹치지 않는다 · 메타 글자는 마스코트 왼쪽에서 끝난다(숫자를 오른쪽 끝에 두지 않는다)');
    }
    {
      /* (BD-04 · BD-11) 댓글 자리 — 글쓴이 댓글은 이름이 강조색 · 내가 막은 사람의 댓글 = 「차단한 사람의 댓글이에요」 · 지운 댓글 = 「지운 댓글이에요」(나를 막은 사람의 댓글도 서버가 이 얼굴로 준다) ·
         내려간 댓글 = 「내려간 댓글이에요」 — 회색 한 줄만(이름·시각·⋮ 없음) · 그 밑 남의 답글은 그대로(전에는 막은 사람의 댓글과 함께 답글까지 사라졌다) · 「댓글 n」 = 그려진 열린 댓글 수 */
      await page.evaluate(() => cmOpenPost(15));
      await page.waitForTimeout(700);
      const cm15 = await page.evaluate(() => {
        const probe = document.createElement('span'); probe.style.color = 'var(--accent)'; document.body.appendChild(probe);
        const accent = getComputedStyle(probe).color; probe.remove();
        const items = [...document.querySelectorAll('#cm-cmts [role="listitem"]')];
        const gone = items.filter((x) => x.classList.contains('gone'));
        const author = document.querySelector('#cm-cmts .sc-cmt.by-author .sc-cmt-head b');
        return [(document.querySelector('#cpost-body h4.sc-h') || {}).textContent, gone.map((x) => x.textContent.trim()), gone.reduce((n, x) => n + x.querySelectorAll('b, small, .sc-more, button').length, 0),
          items.filter((x) => x.classList.contains('reply')).map((x) => (x.querySelector('.sc-cmt-body') || {}).textContent), !!author && getComputedStyle(author).color === accent,
          (() => { const other = document.querySelector('#cm-cmts .sc-cmt:not(.by-author):not(.gone) .sc-cmt-head b'); return !!other && getComputedStyle(other).color !== accent; })()];
      });
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(500);
      eq(cm15, ['댓글 4', ['차단한 사람의 댓글이에요', '지운 댓글이에요', '내려간 댓글이에요'], 0, ['막힌 댓글에 남이 단 답글', '지운 댓글에 단 답글', '내려간 댓글에 단 답글'], true, true],
        '🔴 (BD-11 · BD-04) 댓글 자리 — 차단한 사람 · 지운 · 내려간 댓글은 회색 한 줄(이름·시각·⋮ 없음) · 그 밑 남의 답글은 그대로 · 「댓글 4」 = 열린 댓글만 · 글쓴이 댓글만 이름이 강조색');
    }
    {
      /* (BD-05) 글의 공고 줄 — 🔴 이름은 앱 자료에서(서버 ref_title 은 글쓴이 앱이 보낸 글자 — 고친 앱이면 가짜 이름을 붙인다) · 누르면 그 공고 시트가 글 화면 위에 ·
         쓸어 내리면 글 화면 그대로(글 요청 0 · 초점은 그 줄) · 앱 자료에 없는 공고면 글쓴이가 적은 이름을 흐린 글자로만(누르는 단추 없음 · 앞말 없음 —
         「지난 공고」라 단정하지도 「찾지 못한 공고」라 앱 안 사정을 적지도 않는다 · R4 검토) · 그 이름도 없으면 그리지 않는다 */
      const sch = await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); return s ? { id: String(s.id), name: String(s.name) } : null; });
      st.refPost = { kind: 'scholarship', id: sch.id, title: '가짜 공고 이름' };
      await page.evaluate(() => cmOpenPost(14));
      await page.waitForTimeout(700);
      const refBtn = await page.evaluate(() => { const b = document.querySelector('#cpost-body [data-cm="ref-open"]'); return b ? [b.textContent.replace(/\s+/g, ' ').trim(), b.tagName] : null; });
      const pr = postReqs();
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); const b = document.querySelector('#cpost-body [data-cm="ref-open"]'); if (b) b.click(); });
      await page.waitForTimeout(900);
      const sheet = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), currentScreen, (document.querySelector('#detail-sheet .sc-attach') || { dataset: {} }).dataset.refId || null]);
      if (sheet[0]) await swipeDown(page, '#detail-sheet');   // 시트가 안 떴으면(되돌아간 판) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(700);
      const after = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.activeElement && document.activeElement.matches('#cpost-body [data-cm="ref-open"]')]);
      const pr2 = postReqs() - pr;
      st.refPost = { kind: 'scholarship', id: 'no-such-scholarship', title: '사라진 장학금' };
      await page.evaluate(() => sc.page.cpost.draw({}));
      await page.waitForTimeout(700);
      const off = await page.evaluate(() => [document.querySelectorAll('#cpost-body [data-cm="ref-open"]').length, ((document.querySelector('#cpost-body .sc-post-ref.off') || {}).textContent || '').trim()]);
      st.refPost = { kind: 'scholarship', id: 'no-such-scholarship', title: null };
      await page.evaluate(() => sc.page.cpost.draw({}));
      await page.waitForTimeout(700);
      const none = await page.evaluate(() => document.querySelectorAll('#cpost-body .sc-post-ref, #cpost-body [data-cm="ref-open"]').length);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(500);
      st.refPost = null;
      /* 목록 줄도 같은 규칙 — 합격 후기 글은 공고 번호가 합격 인증 배지의 공고 이름 글자라(scClaimSend) 앱 자료에서 늘 못 찾는다: 그 이름을 흐린 글자로만 */
      const rows = await page.evaluate(() => {
        const one = (p) => { const d = document.createElement('div'); d.innerHTML = cmPostRowHtml(Object.assign({ id: 9, board_id: 6, board_name: '합격 후기', title: '후기', nickname: '나래', school: null, anon: false, like_count: 0, comment_count: 0, created_at: new Date().toISOString() }, p), 0, { mixed: false });
          const r = d.querySelector('.sc-post-ref'); return r ? [r.className, r.textContent] : null; };
        return [one({ ref_kind: 'activity', ref_id: '2026 하계 공모전', ref_title: '2026 하계 공모전' }), one({ ref_kind: 'scholarship', ref_id: 'gone', ref_title: '' })];
      });
      eq([refBtn, sheet, after, pr2, off, none, rows], [[`${sch.name.replace(/\s+/g, ' ').trim()} ›`, 'BUTTON'], [true, 'cpost', sch.id], ['cpost', false, true], 0, [0, '사라진 장학금'], 0,
        [['sc-post-ref off', '2026 하계 공모전'], null]],
        '🔴 (BD-05 · R4 검토) 글의 공고 줄은 앱 자료의 공고 이름(서버가 준 「가짜 공고 이름」이 아니다) · 누르면 그 공고 시트가 글 화면 위에 · 쓸어 내리면 글 화면 그대로(글 요청 0 · 초점은 그 줄) · 앱 자료에 없으면 글쓴이가 적은 이름만 흐린 글자로(단추·앞말 없음 — 합격 후기 줄도) · 이름도 없으면 줄이 없다');
    }
    {
      /* (BD-11 · BD-01) 댓글을 달 수 없는 글 — 내 내려간 글은 제목 위 「신고로 내려간 글이에요」 + 아래 줄 자리 「내려간 글에는 댓글을 달 수 없어요」 · 잠긴 후기는 「전체 보기 뒤에 댓글을 달 수 있어요」 */
      await page.evaluate(() => cmOpenPost(16));
      await page.waitForTimeout(700);
      const hid = await page.evaluate(() => [((document.querySelector('#cpost-body .sc-post-state') || {}).textContent || '').trim(),
        !!document.querySelector('#cpost-body .sc-post-state + .sc-tags, #cpost-body .sc-post-state + .sc-page-title'), ((document.querySelector('#cpost-foot .sc-foot-line') || {}).textContent || '').trim(), !document.getElementById('cm-cmt-in')]);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(400);
      await page.evaluate(() => cmOpenPost(13));
      await page.waitForTimeout(700);
      const lock = await page.evaluate(() => [((document.querySelector('#cpost-foot .sc-foot-line') || {}).textContent || '').trim(), !document.getElementById('cpost-foot').hidden]);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(400);
      eq([hid, lock], [['신고로 내려간 글이에요', true, '내려간 글에는 댓글을 달 수 없어요', true], ['전체 보기 뒤에 댓글을 달 수 있어요', true]],
        '🔴 (BD-11 · BD-01) 내 내려간 글 — 제목 위 「신고로 내려간 글이에요」 · 아래 줄 자리에 까닭 한 줄(입력칸 없음) · 잠긴 후기도 아래 줄 자리에 한 줄');
    }
    {
      /* (BD-15) 질문 글 — 남의 답이 달리면 ⋮ 「고치기」 흐림 + 「답이 달려 고칠 수 없어요」(눌러도 쓰기 화면이 안 열린다 · 까닭은 낭독기에도) · 1분 넘어 고친 글은 메타에 「고침」 ·
         오늘 끌어올렸으면 「끌어올리기」 흐림 + 「n시간 뒤에 다시」 · 그래도 서버가 막으면(has_comments) 쓰기 화면 머리 아래 「답이 달려 고칠 수 없어요」(지우기 까닭 글자가 아니다) */
      await page.evaluate(() => cmOpenPost(17));
      await page.waitForTimeout(700);
      const meta = await page.evaluate(() => (document.querySelector('#cpost-body .sc-post-meta') || {}).textContent || '');
      await page.click('#cpost-acts [data-cm="post-menu"]');
      await page.waitForTimeout(300);
      const items = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => [b.textContent.replace(/\s+/g, ' ').trim(), b.getAttribute('aria-disabled') === 'true']));
      const w0 = rpcs('post_edit').length;
      await page.click('#detail-sheet [data-cm="edit"]', { force: true });
      await page.waitForTimeout(300);
      const pressed = await page.evaluate(() => [currentScreen, (document.getElementById('sc-live') || {}).textContent || '']);
      if (pressed[0] === 'cwrite') { await page.click('#screen-cwrite .sub-back'); await page.waitForTimeout(400); }   // 쓰기 화면이 열렸으면(되돌아간 판) 닫고 — 넘어지지 않고 아래 대조가 빨개진다
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(300);
      await page.evaluate(() => cmCompose({ edit: cm.post }));
      await page.waitForTimeout(500);
      await page.fill('#cm-body', '답이 달린 뒤 바꾼 질문');
      st.fail = 'post_edit'; st.failMsg = 'has_comments';
      await page.click('#sc-write-go');
      await page.waitForTimeout(700);
      const err = await page.evaluate(() => [currentScreen, ((document.getElementById('cw-err') || {}).textContent || '').trim()]);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(400);
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(400);
      eq([/ · 고침$/.test(meta), items, pressed, rpcs('post_edit').length - w0, err],
        [true, [['고치기 · 답이 달려 고칠 수 없어요', true], ['끌어올리기 · 토큰 3 · 22시간 뒤에 다시', true], ['지우기', false], ['닫기', false]], ['cpost', '답이 달려 고칠 수 없어요'], 1, ['cwrite', '답이 달려 고칠 수 없어요']],
        '🔴 (BD-15) 질문 글 — 메타 끝 「고침」 · 남의 답이 달리면 「고치기」 흐림 + 「답이 달려 고칠 수 없어요」(눌러도 쓰기 화면이 안 열린다 · 낭독기에 까닭) · 오늘 끌어올렸으면 흐림 + 「22시간 뒤에 다시」 · 서버가 막으면 쓰기 화면에 고치기의 말로');
    }
    {
      /* (BD-13 · BD-04) 남의 글 숨기기 — ⋮ 「숨기기」 → 온 곳(목록)으로 돌아가 그 줄이 빠진다 · 알림 「숨겼어요」 + 「되돌리기」 → 누르면 다시 · 이 기기에 기억(계정마다) */
      await page.click('#cm-boards .chip[data-v="hot"]');
      await page.waitForTimeout(700);
      await page.click('#cm-list .sc-post[data-id="11"]');
      await page.waitForTimeout(700);
      await page.click('#cpost-acts [data-cm="post-menu"]');
      await page.waitForTimeout(300);
      await page.click('#detail-sheet [data-cm="hide"]');
      await page.waitForTimeout(700);
      const hidden = await page.evaluate((u) => [currentScreen, !!document.querySelector('#cm-list .sc-post[data-id="11"]'), ((document.querySelector('#toast .toast-head') || {}).textContent || ''),
        ((document.querySelector('#toast .toast-undo') || {}).textContent || ''), JSON.parse(localStorage.getItem('cm-hide:' + u) || '[]'), document.getElementById('detail-sheet').classList.contains('show')], UID);
      const relist = await page.evaluate(() => /data-id="11"/.test(cmListHtml(cm.posts)));   // 목록을 다시 그려도(칩을 오가도 · 새로 받아도) 빠져 있다 — 지금 줄만 지운 것이 아니다
      if (await page.$('#toast .toast-undo')) await page.click('#toast .toast-undo');
      await page.waitForTimeout(500);
      const back = await page.evaluate((u) => [!!document.querySelector('#cm-list .sc-post[data-id="11"]'), JSON.parse(localStorage.getItem('cm-hide:' + u) || '[]')], UID);
      eq([hidden, relist, back], [['community', false, '숨겼어요', '되돌리기', [11], false], false, [true, []]],
        '🔴 (BD-13) 남의 글 ⋮ 「숨기기」 → 목록으로 돌아가 그 줄이 빠지고 알림 「숨겼어요」 + 「되돌리기」 · 이 기기에 기억(다시 그려도 빠져 있다) · 「되돌리기」면 다시 보인다(상대·운영자에게는 아무 일 없다)');
    }
    {
      /* (R4 검토) 이 기기 기억 사본은 그 계정 것 — 로그아웃은 새로 고침 없이 이 자리에서 일어나고 계정 확인(renderCommunity)은 커뮤니티 탭을 그릴 때만 돈다.
         다른 계정으로 바뀐 뒤(탭을 다시 그리기 전 — 공고 시트에서 숨기는 길) 숨기면 그 계정 열쇠에 그 글만 · 앞 계정의 숨긴 글로 거르지 않는다 · 돌아오면 앞 계정 것 그대로
         (전에는 앞 계정의 숨긴 번호로 거르고 그 목록을 새 계정 열쇠에 적었다) */
      const OTHER = '99999999-8888-4777-8666-555555555555';
      const mem = await page.evaluate(([u, other]) => {
        cmHidePost(11);                                       // 이 계정이 글 11 을 숨긴다
        const real = window.authUser;
        window.authUser = () => ({ userId: other, email: 'other@test.kr' });   // 다른 계정으로(새로 고침 없음)
        let asOther, otherKey;
        try {
          asOther = cmIsHidden(11);
          cmHidePost(12);
          otherKey = JSON.parse(localStorage.getItem('cm-hide:' + other) || '[]');
        } finally { window.authUser = real; }                // 원래 계정으로
        const back = [cmIsHidden(11), cmIsHidden(12), JSON.parse(localStorage.getItem('cm-hide:' + u) || '[]')];
        cmUnhidePost(11);
        localStorage.removeItem('cm-hide:' + other);
        return [asOther, otherKey, back, JSON.parse(localStorage.getItem('cm-hide:' + u) || '[]')];
      }, [UID, OTHER]);
      eq(mem, [false, [12], [true, false, [11]], []],
        '🔴 (R4 검토) 숨긴 글 기억은 계정마다 — 다른 계정으로 바뀌면 앞 계정의 숨긴 글로 거르지 않고 · 그 계정이 숨긴 것만 그 계정 열쇠에 · 돌아오면 앞 계정 것 그대로');
    }
    {
      /* (R4 검토 · BD-13) 공고 시트 「이야기」 줄에서 연 글을 숨기면 — 돌아온 그 공고 시트의 줄에도 없다(전에는 방금 숨긴 글이 그 줄에 그대로였다) ·
         줄 꼴·빈 꼴은 그대로(D18 — 「이야기 쓰기」 · 둘째 줄은 team [5] 이 잠근다) · 되돌리면 기억에서 빠진다 */
      await page.waitForTimeout(2700);   // 앞 알림이 내려가게
      const sid = await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); return s ? String(s.id) : null; });
      await page.evaluate((id) => openDetail(id), sid);
      await page.waitForTimeout(1100);
      const before = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-attach-row[data-cm="open"]')].map((b) => b.dataset.id));
      if (await page.$('#detail-sheet .sc-attach-row[data-cm="open"][data-id="11"]')) await page.click('#detail-sheet .sc-attach-row[data-cm="open"][data-id="11"]');
      await page.waitForTimeout(800);
      if (await page.evaluate(() => currentScreen === 'cpost')) {   // 글 화면이 안 열렸으면(되돌아간 판) 넘어지지 않고 아래 대조가 빨개진다
        await page.click('#cpost-acts [data-cm="post-menu"]');
        await page.waitForTimeout(300);
        await page.click('#detail-sheet [data-cm="hide"]');
      }
      await page.waitForTimeout(1300);
      const after = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.querySelector('#detail-sheet .sc-attach'),
        [...document.querySelectorAll('#detail-sheet .sc-attach-row[data-cm="open"]')].map((b) => b.dataset.id), !!document.querySelector('#detail-sheet .sc-attach [data-cm="ref-compose"]')]);
      if (await page.$('#toast .toast-undo')) await page.click('#toast .toast-undo');
      await page.waitForTimeout(400);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(500);
      eq([before, after, await page.evaluate((u) => JSON.parse(localStorage.getItem('cm-hide:' + u) || '[]'), UID)], [['11'], ['community', true, true, [], true], []],
        '🔴 (R4 검토 · BD-13) 공고 시트 「이야기」 줄에서 연 글을 숨기면 돌아온 그 공고 시트의 줄에도 없다(줄 꼴·빈 꼴 「이야기 쓰기」는 그대로) · 「되돌리기」면 기억에서 빠진다');
    }
    {
      /* 공고 이야기 칩(공고가 붙어야 쓰는 게시판)에서는 쓰기 알약이 없다 — 누르면 안내 알림만 뜨던 알약(R3 검토가 넘긴 결정 · 쓰는 길은 공고 시트 「이야기 쓰기」·공고 모아 보기) · 다른 칩으로 가면 다시 */
      await page.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다
      await page.click('#cm-boards .chip[data-v="5"]');
      await page.waitForTimeout(600);
      const onTalk = await page.evaluate(() => document.getElementById('sc-fab').hidden);
      await page.click('#cm-boards .chip:has-text("자유게시판")');   // 자유게시판으로 끝낸다 — [5] 가 이 기기에 기억한 칩(자유게시판)을 잰다
      await page.waitForTimeout(600);
      eq([onTalk, await page.evaluate(() => [document.getElementById('sc-fab').hidden, document.getElementById('sc-fab').textContent])], [true, [false, '글쓰기']],
        '🔴 공고 이야기 칩에서는 쓰기 알약이 없다(눌러도 안내만 뜨는 단추를 두지 않는다) · 다른 게시판으로 가면 다시 「글쓰기」');
    }

    await ctx.close();
});

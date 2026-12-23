/* 커뮤니티 화면 검사 — [6] 과팅 · 학팅  (verify-social.js 에서 나눔 · 2026-12-23 · 재설계 R7 에서 새 화면으로 옮김)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [6] 과팅 — (R7 · synthesis 4-4 GT-01~09)
           GT-06 문턱 카드 줄 셋(✓ · 지금 할 줄만 단추 · 설명 문장 없음) · 학교 메일 번호 남은 시간 「9:5x」 → 0 이면 「다시 받기」 · 성별은 두 번 · 프로필 없으면 과팅 표 0건
           GT-03 목록 한 줄(종류 칩 · 상태 꼬리표 하나 · D-2 · 때·곳 --text 보통 굵기 · 네모 자리 막대 「상대 3자리 남음」 · 점 없음) · 칩 없음 · 맨 위 한 줄(자동 매칭 → 시트 · 내 과팅) · 「더 보기」 · 빈 꼴
           (R7 검토) 막대 굵은 값 = 실제로 나갈 것(무료가 남으면 「무료 1번」) · 사람 시트 「차단」 회색 · 자리 창을 못 받으면 못 받은 것으로 · 과팅 프로필을 한 번 못 받아도 '없음'으로 굳지 않는다 ·
           프로필 저장 뒤 초점 · 내려간 글에 앉아 있으면 ⋮ 「자리 물리기」
           GT-04 「내 과팅」(내 프로필 › · 답할 것 · 기다리는 것 · 물리기 두 번 · 빈 꼴)
           GT-01 #screen-cgate(시트 아님 · 조건 목록 · 막대 상태 아홉 · 막대 자리가 굴려도 그대로 · 시트를 닫아도 다시 받지 않는다 · 늦은 답이 다른 글을 덮지 않는다 · 320px)
           GT-02 자리판(칸 격자 · 빈 자리 · 「신청」 · 이름 칸 선 없음·사진 없음 · 칸 → 사람 시트 · 내 신청 칸 · 거절된 나는 칸이 아니다)
           GT-07 ⋮ 「글 신고」(gating_post) · 사람 시트 「신고」(photo)·「차단」 · 「신고·차단」 글자 0
           GT-08 신청 시트(값 줄 위 · 돌아오는 날 단추 바로 아래 · 「돌아가기」 없음) · GT-09 거절 두 번 · 친구 부르기(빈 칸 까닭 줄) · 글 닫기 · 글 열기
           GT-05 새 소식(과팅 탭 점 · 아래 탭 점 하나 · 성사 방을 열면 그 소식이 빠진다)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3] 학교 확인·닉네임 · [4] 추천을 마친 학생(FILL.verified·board · 성인 확인 전) — 로그인한 채 켜고 커뮤니티를 연다.
   「그 전에는 과팅 표를 묻지도 않는다」는 이 파일이 받은 요청 전부(켜기 · 커뮤니티 · 과팅 탭)로 센다.
   🔴 과팅의 새 검사는 이 파일에 더한다(부하 없이 150초를 넘기면 나눈다 — social-harness.js 머리말).

   실행: CHROME_PATH=... node verify/verify-social-gating.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, received, st, rpcs, lastRpc, now, ago, inDays, dayAt, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 과팅', fill: ['verified', 'board'], minSent: 15 }, async ({ onPort, newPage, settle, shot, tab, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    const gtQ = () => received.filter((r) => /gating_/.test(r.path)).length;
    const postQ = (id) => received.filter((r) => r.path === '/rest/v1/gating_posts_v' && new RegExp(`(?:^|&)id=eq\\.${id}(?:&|$)`).test(r.query)).length;
    const closeIt = async () => { await page.evaluate(() => closeSheet()); await page.waitForTimeout(450); };
    const back = async (name) => { await page.click(`#screen-${name} .sub-back`); await page.waitForTimeout(550); };
    const lost = () => page.evaluate(() => !document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected);

    console.log('\n[6] 과팅 · 학팅');
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(400);
    await tab(page, '과팅');
    {
      /* GT-06 — 문턱 카드 한 장 · 줄 셋 · 끝난 줄 ✓ · 지금 할 줄만 진하게 + 단추 하나 · 뒤 줄은 단추 없음 · 설명 문장 없음 · 위 상태 줄 없음 */
      const card = await page.evaluate(() => [...document.querySelectorAll('#sc-pane .gt-steps .gt-step')].map((li) => [
        li.querySelector('.gt-step-name').firstChild.textContent.trim(), li.classList.contains('done') ? 'done' : li.classList.contains('now') ? 'now' : '',
        [...li.querySelectorAll('button')].map((b) => `${b.textContent.trim()}:${b.dataset.sc}`).join('|')]));
      const extra = await page.evaluate(() => [document.querySelectorAll('#community-body .sc-note').length, document.querySelectorAll('#sc-pane .sc-lead, #sc-pane .sc-card-title').length,
        getComputedStyle(document.querySelector('#sc-pane .gt-step.now')).fontWeight, getComputedStyle(document.querySelector('#sc-pane .gt-step.done')).color === getComputedStyle(document.querySelector('#sc-pane .gt-step.now')).color]);
      eq([card, extra], [[['학교 확인', 'done', ''], ['성인 확인', 'now', '확인하기:adult'], ['과팅 프로필', '', '']], [0, 0, '800', false]],
        '🔴 (GT-06) 성인 확인 전 — 문턱 카드 한 장 · 줄 셋(학교 확인 ✓ · 성인 확인만 진하게 + 「확인하기」 · 과팅 프로필 회색) · 설명 문장 없음 · 위 상태 줄 없음');
    }
    eq(gtQ(), 0, '… 그 전에는 과팅 표를 묻지도 않는다');
    {
      /* GT-06 — 학교 메일 번호 칸 오른쪽 남은 시간(10분부터 줄어듦) · 0 이 되면 「다시 받기」(같은 주소로 다시) · 「번호는 10분간 유효해요」 글자는 지웠다(눈에는 시계가 말한다) */
      await page.evaluate(() => { sc.verify = { mode: 'mail', sent: 'me@hufs.ac.kr', err: '', at: Date.now() }; scVerifyOpen(); });
      await page.waitForTimeout(300);
      const c0 = await page.evaluate(() => [((document.getElementById('sc-code-left') || {}).textContent || ''), document.querySelector('#detail-sheet #sc-code-h').textContent.trim()]);
      await page.evaluate(() => { sc.verify.at = Date.now() - 10 * 60000 + 1200; scVerifyOpen(); });
      await page.waitForTimeout(2300);
      const c1 = await page.evaluate(() => [!!document.getElementById('sc-code-left'), ((document.querySelector('#detail-sheet [data-sc="mail-resend"]') || {}).textContent || '').trim()]);
      const s0 = received.filter((r) => r.path === '/worker/verify/send').length;
      await page.click('#detail-sheet [data-sc="mail-resend"]');
      await page.waitForTimeout(600);
      const sent = received.filter((r) => r.path === '/worker/verify/send');
      const c2 = await page.evaluate(() => ((document.getElementById('sc-code-left') || {}).textContent || ''));
      const fresh = (t) => /^(10:00|9:5\d)$/.test(t);   // 10분부터 줄어든다 — 받은 그 1초 안이면 「10:00」
      eq([fresh(c0[0]), /10분간 유효/.test(c0[1]), c1, sent.length - s0, (sent[sent.length - 1] || {}).body, fresh(c2)],
        [true, false, [false, '다시 받기'], 1, { email: 'me@hufs.ac.kr' }, true],
        '🔴 (GT-06) 번호 칸 옆 남은 시간 「10:00」·「9:5x」(10분부터 줄어든다) · 칸 밑 「10분간 유효해요」 없음 · 0 이 되면 그 자리가 「다시 받기」 · 누르면 같은 주소로 한 번 보내고 시계가 다시 선다', [c0, c1, c2]);
      await closeIt();
      await page.evaluate(() => { sc.verify = { mode: 'mail', sent: '', err: '' }; });
    }
    st.member = Object.assign({}, st.member, { adult: true });
    await page.evaluate(async () => { await scLoadMe(); scRenderTab(); });
    await page.waitForTimeout(600);
    {
      /* 성인 확인 뒤 — 줄 둘 ✓ · 과팅 프로필이 지금 할 줄(단추 없이 카드 밑에 폼이 바로 · GT-06 「돌아와서 프로필이 없으면 그 폼을 바로」) · 🔴 프로필이 없으면 과팅 표를 묻지 않는다(GT-05) */
      const rows = await page.evaluate(() => [...document.querySelectorAll('#sc-pane .gt-step')].map((li) => (li.classList.contains('done') ? 'done' : li.classList.contains('now') ? 'now' : '') + (li.querySelector('button') ? '+btn' : '')));
      const q0 = gtQ();
      await page.evaluate(() => scNewsCheck({}));
      await page.waitForTimeout(500);
      eq([rows, await page.isVisible('#gt-gender'), await page.evaluate(() => document.getElementById('sc-fab').hidden), gtQ() - q0,
        await page.evaluate(() => document.querySelectorAll('#sc-pane .gt-gate + #gt-prof').length + ':' + document.querySelectorAll('#sc-pane .sc-card-title').length)],
        [['done', 'done', 'now'], true, true, 0, '1:0'],
        '🔴 (GT-06 · GT-05) 성인 확인 뒤 과팅 프로필이 없으면 — 줄 둘 ✓ · 과팅 프로필이 지금 할 줄 · 폼이 카드 바로 밑에(제목 「과팅 프로필」을 또 두지 않는다 — 문턱 줄이 말한다) · 쓰기 알약 없음 · 새 소식도 과팅 표를 묻지 않는다(프로필 없음 = 0건)');
    }
    {
      /* GT-06 — 성별은 정하면 못 바꾼다: 고르기 전에는 보이는 까닭 줄(요청 없음) · 고르고 첫 누름은 단추가 「성별 남으로 정해요 · 한 번 더」(요청 없음) · 두 번째에 보낸다 */
      await page.click('[data-gt="profile-save"]');
      await page.waitForTimeout(200);
      const noGender = await page.evaluate(() => [!document.getElementById('gt-perr').hidden, document.getElementById('gt-perr').textContent]);
      await page.click('#gt-gender .chip[data-v="남"]');
      await page.fill('#gt-year', '22');
      await page.fill('#gt-intro', '영화 좋아해요');
      await page.fill('#gt-tags', '영화, 러닝');
      await page.click('[data-gt="profile-save"]');
      await page.waitForTimeout(250);
      const armed = await page.evaluate(() => [document.querySelector('[data-gt="profile-save"]').textContent.trim(), document.getElementById('gt-perr').hidden]);
      eq([noGender, armed, rpcs('gating_profile_save').length], [[true, '성별을 골라 주세요'], ['성별 남으로 정해요 · 한 번 더', true], 0],
        '🔴 (GT-06) 성별 — 고르기 전 「저장하고 시작」은 보이는 까닭 줄만(요청 0) · 고르고 첫 누름은 단추가 「성별 남으로 정해요 · 한 번 더」(요청 0)');
      await page.click('[data-gt="profile-save"]');
      await page.waitForTimeout(900);
    }
    eq(lastRpc('gating_profile_save') && lastRpc('gating_profile_save').body, { p_gender: '남', p_class_year: 22, p_intro: '영화 좋아해요', p_tags: ['영화', '러닝'], p_photo_path: null, p_avoid: 'none' },
      '과팅 프로필 — 두 번째 누름에 보낸다 · 보내는 칸은 성별·학번·소개·관심사·사진 주소 · (R10 · GT-13) 피하기(안 골랐으면 「없음」 none)');
    eq(await page.evaluate(() => [!!document.activeElement && document.activeElement !== document.body, !!document.activeElement && document.activeElement.matches('.sc-tabs .sc-tab[data-v="gating"]')]), [true, true],
      '🔴 (R7 검토 · R5 검토 ① 의 약속) 「저장하고 시작」 뒤 판이 바뀌어도 초점이 문서 맨 앞(BODY)으로 떨어지지 않는다 — 고른 탭(과팅)으로');
    ok(/학팅 3:3/.test(await page.innerText('#gt-body')), '글 목록에 n:n 이 보인다');
    {
      /* GT-03 · S2 — 칩 없음(보기 갈래가 하나 · 거르기 칩은 P1) · 맨 위 **한 줄**(팀 모집의 칩 줄 자리): 왼쪽 '다른 길' 「자동 매칭 · 화 밤 9시 ›」 · 오른쪽 「내 과팅 ›」.
         🔴 (R7 검토 ①) 칩 없는 칩 줄에 「내 과팅」 하나 · 그 밑에 자동 매칭 줄이 또 서서 탭과 첫 글 사이가 120px 비었다(사진 11) — 이제 한 줄 · 90px 안 */
      const top = await page.evaluate(() => {
        const row = document.getElementById('gt-subs'), match = row && row.querySelector(':scope > .gt-match-row'), mine = row && row.querySelector('.sc-slot [data-gt="mine"]');
        const first = document.querySelector('#gt-list .sc-post'), tabs = document.querySelector('.sc-tabs'), r = (e) => e.getBoundingClientRect();
        return [document.querySelectorAll('#gt-subs .chip').length, mine ? mine.textContent.replace(/\s+/g, ' ').trim() : '', match ? match.querySelector('.gt-match-name').textContent : '',
          /^(오늘|[일월화수목금토]) 밤 9시$/.test(match ? match.querySelector('.gt-match-sub').textContent : ''), document.querySelectorAll('#gt-body .gt-match-row, #gt-body .sc-pips, #gt-body .sc-bar').length,
          !!(match && mine) && r(match).top < r(mine).bottom && r(mine).top < r(match).bottom, first ? Math.round(r(first).top - r(tabs).bottom) : 999];
      });
      eq([top.slice(0, 6), top[6] <= 90], [[0, '내 과팅›', '자동 매칭', true, 0, true], true],
        '🔴 (GT-03 · S2 · R7 검토 ①) 칩 없음 · 맨 위 한 줄 — 왼쪽 「자동 매칭 · 화 밤 9시 ›」 · 오른쪽 「내 과팅 ›」(같은 줄) · 탭 밑에서 첫 글까지 90px 안(빈 띠 없음) · 목록 안에 자동 매칭 줄·동그라미 점·무료 횟수 줄 없음(D16)', top);
      /* GT-03 목록 한 줄 — 종류 칩 + (상태 꼬리표) + D-2(7일 안 빨강) · 제목 · 「주말 저녁 · 홍대」(--text) · 「다온 · 방금」 + 네모 자리 막대 6칸(찬 것 2) 「상대 3자리 남음」 · 값 꼬리표 */
      const row = await page.evaluate(() => {
        const b = document.querySelector('#gt-body .sc-post[data-id="61"]');
        const due = b.querySelector('.gt-row-top .tm-due'), bar = b.querySelector('.gt-bar'), cell = bar.querySelector('i');
        const probe = document.createElement('span'); probe.style.color = 'var(--text)'; document.body.appendChild(probe); const want = getComputedStyle(probe).color;
        probe.style.color = 'var(--red)'; const red = getComputedStyle(probe).color; probe.remove();
        return [[...b.querySelectorAll('.gt-row-top .sc-tag')].map((t) => t.textContent), due ? [due.textContent, due.classList.contains('urgent'), getComputedStyle(due).color === red] : null,
          b.querySelector('.sc-post-title').textContent, b.querySelector('.gt-row-when').textContent, getComputedStyle(b.querySelector('.gt-row-when')).color === want,
          bar.querySelectorAll('i').length, bar.querySelectorAll('i.on').length, parseFloat(getComputedStyle(cell).borderTopLeftRadius) <= cell.getBoundingClientRect().width / 4,
          b.querySelector('.gt-seatline').getAttribute('aria-label'), b.querySelector('.gt-seattext').textContent, b.querySelector('.sc-stub').getAttribute('aria-label'),
          ((w, t) => w <= 500 && w < t)(Number(getComputedStyle(b.querySelector('.gt-row-when')).fontWeight), Number(getComputedStyle(b.querySelector('.sc-post-title')).fontWeight))];
      });
      eq(row, [['학팅 3:3'], ['D-2', true, true], '서울대학교 경제학부 · 여 팀', '주말 저녁 · 홍대', true, 6, 2, true, '주선 팀 2/3, 상대 팀 3자리 남음', '주선 2/3 · 상대 3자리 남음', '참가 값 토큰 4', true],
        '🔴 (GT-03) 목록 한 줄 — 종류 칩 · 닫히는 날 D-2(빨강) · 제목 · 때·곳(회색이 아니라 --text · 🔴 보통 굵기 — 600 이면 제목과 같은 무게로 보여 제목이 묻혔다 · R7 검토 ②) · 네모 자리 막대(6칸 · 찬 것 2 · 모서리는 칸 너비의 1/4 이하 — 8px 칸에 3px 만 줘도 찬 칸이 점으로 보였다) · 「주선 2/3 · 상대 3자리 남음」(주선 팀이 덜 찼다) · 낭독 한 문장 · 값 꼬리표', row);
    }
    {
      /* 「내 과팅」(GT-04) — 칩 줄 오른쪽 「내 과팅 ›」 → 화면 · 맨 위 「내 프로필 ›」(남 · 22학번) · 비었으면 「아직 없어요」 + 「글 보기」 · ‹ 로 돌아오면 과팅 탭 · 초점은 그 단추로 */
      const mineQ = () => received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)or=\(mine\.is\.true,my_status\.not\.is\.null\)/.test(r.query)).length;
      const q0 = mineQ();
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('.sc-slot [data-gt="mine"]').click(); });
      await page.waitForTimeout(800);
      const m = await page.evaluate(() => [currentScreen, document.getElementById('cmine-h').textContent, ((document.querySelector('#cmine-body .gt-prof-row') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
        /아직 없어요/.test(document.getElementById('cmine-body').innerText), ((document.querySelector('#cmine-body .btn-empty') || {}).textContent || '').trim()]);
      await back('cmine');
      eq([m, mineQ() - q0 >= 1, await page.evaluate(() => [currentScreen, sc.tab, !!document.activeElement && document.activeElement.matches('.sc-slot [data-gt="mine"]')])],
        [['cmine', '내 과팅', '내 프로필 남 · 22학번 ›', true, '글 보기'], true, ['community', 'gating', true]],
        '🔴 (GT-04) 「내 과팅 ›」 → 「내 과팅」 화면(내 것만 받는다) · 맨 위 「내 프로필 ›」 · 비었으면 「아직 없어요」 + 「글 보기」 · ‹ 로 돌아오면 과팅 탭 · 초점은 그 단추로');
      /* 셈과 묶음 — n = 받은 초대 1 + 내 글에 온 신청 2 · 묶음 「답할 것」(초대받은 64 · 내 글 63 「내 글 · 신청 2」) · 「기다리는 것」(보낸 신청 61 「답 기다리는 중 · …까지」 + 물리기) */
      st.gtMine = true;
      st.gt61 = { my_status: 'applied', my_side: 'guest', my_seat: 79 };
      await page.evaluate(() => { gt.posts = null; gt.mine = null; gtRender(); });
      await page.waitForTimeout(900);
      const slotN = await page.evaluate(() => ((document.querySelector('.sc-slot [data-gt="mine"]') || {}).textContent || '').replace(/\s+/g, ' ').trim());
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('.sc-slot [data-gt="mine"]').click(); });
      await page.waitForTimeout(900);
      const groups = await page.evaluate(() => [...document.querySelectorAll('#cmine-body h3.sc-h')].map((h) => [h.textContent, [...h.nextElementSibling.querySelectorAll('.tm-offer-main[data-gt="open"]')].map((b) => b.dataset.id)]));
      const waitRow = await page.evaluate(() => { const r = document.querySelector('#cmine-body .tm-offer-main[data-id="61"]').closest('.tm-offer'); return [r.querySelector('.tm-due').textContent, r.querySelector('.sc-post-meta').textContent, !!r.querySelector('[data-gt="seat-leave"]')]; });
      const apps = await page.evaluate(() => document.querySelector('#cmine-body .tm-offer-main[data-id="63"] .sc-post-meta').textContent);
      eq([slotN, groups, /^\d+\.\d{2}까지$/.test(waitRow[0]), waitRow.slice(1), /^내 글 · 신청 2/.test(apps)],
        ['내 과팅 답할 것 3›', [['답할 것', ['64', '63']], ['기다리는 것', ['61']]], true, ['답 기다리는 중 · 주말 저녁 · 홍대', true], true],
        '🔴 (GT-04) 「내 과팅 n」의 n = 받은 초대 1 + 내 글에 온 신청 2 · 묶음 「답할 것」(초대 · 「내 글 · 신청 2」) · 「기다리는 것」(보낸 신청 「답 기다리는 중」 + 「12.20까지」 꼴 + 물리기) · 남의 글은 없다', [groups, waitRow, apps]);
      /* 물리기는 두 번 — 한 번이면 요청 0 · 두 번이면 한 번 · 그 줄이 사라져도 초점이 문서 맨 앞으로 떨어지지 않는다(R5 검토 ①) */
      const l0 = rpcs('gating_seat_leave').length;
      await page.click('#cmine-body [data-gt="seat-leave"][data-seat="79"]');
      await page.waitForTimeout(250);
      const once = [rpcs('gating_seat_leave').length - l0, await page.evaluate(() => document.querySelector('#cmine-body [data-gt="seat-leave"][data-seat="79"]').textContent.trim())];
      await page.click('#cmine-body [data-gt="seat-leave"][data-seat="79"]');
      await page.waitForTimeout(1200);
      eq([once, rpcs('gating_seat_leave').length - l0, (lastRpc('gating_seat_leave') || {}).body, await page.evaluate(() => !!document.querySelector('#cmine-body .tm-offer-main[data-id="61"]')), await lost()],
        [[0, '한 번 더 누르면 물려요'], 1, { p_seat: 79 }, false, false],
        '🔴 (GT-04 · S10) 「물리기」 한 번은 글자만 바뀌고(요청 0) 두 번에 한 번 보낸다 · 물린 글은 묶음에서 빠지고 · 초점은 BODY 로 떨어지지 않는다');
      await back('cmine');
      st.gtMine = false; st.gt61 = null;
      await page.evaluate(() => { gt.posts = null; gt.mine = null; gtRender(); });   // 아래 검사는 글 하나(61)로 — 늘린 글을 거둔다
      await page.waitForTimeout(900);
    }

    /* ───────── GT-01 · GT-02 — 과팅 글 화면 #screen-cgate ───────── */
    await page.click('#gt-body .sc-post[data-gt="open"][data-id="61"]');
    await page.waitForTimeout(900);
    {
      const scr = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('cgate-h').textContent,
        document.querySelector('#cgate-body .sc-page-title').textContent, [...document.querySelectorAll('#cgate-body .gt-conds li')].map((li) => li.textContent.trim()),
        document.getElementById('bottom-nav').offsetParent === null, (() => { const f = document.querySelector('.chat-fab'); return !f || f.offsetParent === null || getComputedStyle(f).display === 'none'; })()]);
      ok(scr[0] === 'cgate' && !scr[1] && scr[2] === '학팅 3:3' && scr[3] === '서울대학교 경제학부 · 여 팀' && scr[5] && scr[6]
        && scr[4][0] === '3:3 · 학팅(학교끼리)' && scr[4][1] === '주말 저녁 · 홍대' && scr[4][2] === '참가 값 토큰 4' && /^\d+월 \d+일 닫혀요D-2$/.test(scr[4][3]),
        '🔴 (GT-01) 목록 줄을 누르면 시트가 아니라 과팅 글 화면 — 머리 「학팅 3:3」 · 제목 · 조건 목록(인원·종류 · 때·곳 · 참가 값 · 「12월 25일 닫혀요」 + D-2) · 아래 탭·마스코트 숨김', scr);
      /* GT-02 자리판 — 주선 팀 2/3(이름 칸 둘 + 빈 자리 하나) · 상대 팀 0/3(빈 자리 셋 — 첫 칸이 「신청」) · 한 줄 세 칸 · 이름 칸은 선 없음·사진 없음 · 낭독 「다온, 서울대학교 경제학부 23학번」 */
      const grid = await page.evaluate(() => [...document.querySelectorAll('#cgate-body .gt-side')].map((sec) => {
        const cells = [...sec.querySelectorAll('[role="listitem"] > .gt-cell')];
        const tops = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top)));
        return [sec.querySelector('.gt-side-h').textContent.replace(/\s+/g, ' ').trim(), sec.querySelector('[role="list"]') ? sec.querySelector('[role="list"]').children.length : 0, tops.size,
          cells.filter((c) => !c.classList.contains('empty')).map((c) => [c.getAttribute('aria-label'), getComputedStyle(c).borderTopWidth, c.querySelectorAll('img').length]),
          cells.filter((c) => c.classList.contains('empty')).map((c) => (c.matches('button') ? c.textContent.replace(/\s+/g, '') : c.textContent.trim()))];
      }));
      eq(grid, [['주선 팀 2/3', 3, 1, [['다온, 서울대학교 경제학부 23학번', '0px', 0], ['유나, 서울대학교 경제학부 24학번', '0px', 0]], ['빈 자리']],
        ['상대 팀 0/3', 3, 1, [], ['빈자리신청', '빈 자리', '빈 자리']]],
        '🔴 (GT-02) 자리판 — 묶음 「주선 팀 2/3」·「상대 팀 0/3」 · 한 줄 세 칸 · 이름 칸은 선 없음·사진 없음 · 낭독 한 줄 · 빈 칸 「빈 자리」(상대 팀 첫 빈 칸은 「신청」)', grid);
      /* GT-01 막대 — 값 두 줄 · 「상대 팀으로 신청」 · 맨 위·맨 아래로 굴려도 막대 자리가 같고 화면 안 */
      const bar0 = await page.evaluate(() => { const b = document.querySelector('#cgate-foot .sc-actbar > .btn:last-child'); return [document.querySelector('#cgate-foot .sc-actbar-info').textContent.replace(/\s+/g, ' ').trim(), b.textContent.trim(), b.dataset.side, Math.round(b.getBoundingClientRect().bottom)]; });
      await page.evaluate(() => appScrollTo(appScroller().scrollHeight));
      await page.waitForTimeout(250);
      const bar1 = await page.evaluate(() => Math.round(document.querySelector('#cgate-foot .sc-actbar > .btn:last-child').getBoundingClientRect().bottom));
      await page.evaluate(() => appScrollTo(0));
      /* 이번 주 무료가 없으면 굵은 줄이 「토큰 4」(작은 줄 없음) — 무료가 남았을 때와 갈린다 */
      st.freeLeft.gating_join = 0;
      await page.evaluate(async () => { await scLoadWallet(); sc.page.cgate.draw({ quiet: true }); });
      await page.waitForTimeout(500);
      const noFree = await page.evaluate(() => [document.querySelector('#cgate-foot .sc-actbar-info b').textContent, !!document.querySelector('#cgate-foot .sc-actbar-info small')]);
      st.freeLeft.gating_join = 1;
      await page.evaluate(async () => { await scLoadWallet(); sc.page.cgate.draw({ quiet: true }); });
      await page.waitForTimeout(500);
      eq([bar0.slice(0, 3), bar0[3] === bar1, bar1 <= 900, noFree], [['무료 1번 토큰 4 대신', '상대 팀으로 신청', 'guest'], true, true, ['토큰 4', false]],
        '🔴 (GT-01 · R7 검토 ③) 아래 고정 막대 하나 — 왼쪽 굵은 줄은 실제로 나갈 것(이번 주 무료가 남았으면 「무료 1번」 + 작게 「토큰 4 대신」 · 없으면 「토큰 4」) · 오른쪽 「상대 팀으로 신청」 · 굴려도 막대 자리가 같고 화면 안', [bar0, bar1, noFree]);
    }
    {
      /* GT-02 · GT-07 — 칸 → 사람 시트(값을 내기 전: 소개·사진 없이 「프로필 더 보기 · 사진 있음 · 토큰 2」) · 맨 아래 「신고」(photo · 그 사람의 프로필 번호)·「차단」 · 화면 어디에도 「신고·차단」 글자 0 */
      await page.click('#cgate-body .gt-cell[data-seat="71"]');
      await page.waitForTimeout(450);
      const ps = await page.evaluate(() => [document.querySelector('#detail-sheet .sheet-title').textContent, ((document.querySelector('#detail-sheet [data-gt="peek"]') || {}).textContent || '').trim(),
        [...document.querySelectorAll('#detail-sheet .gt-seat-foot button')].map((b) => [b.textContent.trim(), b.dataset.sc, b.dataset.type, b.dataset.id]), currentScreen,
        (() => { const bs = [...document.querySelectorAll('#detail-sheet .gt-seat-foot button')]; return bs.length === 2 && getComputedStyle(bs[0]).color === getComputedStyle(bs[1]).color; })()]);
      const body = await sheetText(page);
      eq([ps, /영화|보드게임/.test(body), /신고·차단/.test(body + await page.innerText('#screen-cgate'))],
        [['다온', '프로필 더 보기 · 사진 있음 · 토큰 2', [['신고', 'report', 'photo', '7'], ['차단', 'block', 'photo', '7']], 'cgate', true], false, false],
        '🔴 (GT-02 · GT-07) 칸 → 그 사람 시트(글 화면 위) — 값을 내기 전 소개·사진 없이 「프로필 더 보기 · 사진 있음 · 토큰 2」 · 맨 아래 「신고」·「차단」은 그 자리의 사람(프로필 번호 7) · 둘 다 같은 회색(R7 검토 ④ — F42 물리는 일 · 대화방 참여자 줄과 같은 꼴) · 「신고·차단」 묶음 글자 0');
      /* 프로필 더 보기 — 토큰이 나가는 일이라 두 번 */
      await page.click('#detail-sheet [data-gt="peek"]');
      await page.waitForTimeout(250);
      const once = [rpcs('gating_peek').length, await page.$eval('#detail-sheet [data-gt="peek"]', (b) => b.textContent.trim())];
      await page.click('#detail-sheet [data-gt="peek"]');
      await page.waitForTimeout(900);
      eq([once, (lastRpc('gating_peek') || {}).body, await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sheet-title') || {}).textContent])],
        [[0, '한 번 더 누르면 토큰 2개를 써요'], { p_seat: 71 }, [true, '다온']], '🔴 「프로필 더 보기」는 두 번 — 한 번은 글자만 · 두 번째에 자리 번호만 보내고 그 사람 시트를 새 값으로 다시 연다');
      const f0 = postQ(61);
      await closeIt();
      await page.waitForTimeout(300);
      eq([await page.evaluate(() => currentScreen), postQ(61) - f0], ['cgate', 0], '… 시트를 닫으면 글 화면 그대로(글을 다시 받지 않는다 · 시트 위 시트 없음)');
    }
    {
      /* GT-08 — 신청 시트(글 화면 위): 제목 · 무엇에 · 값 줄(단추 바로 위) · 「무료 1번 쓰고 신청」 · 단추 바로 아래 「안 되면 돌아와요 · M.DD까지」 · 「돌아가기」 없음(닫으면 글 화면 그대로) */
      const f0 = postQ(61);
      await page.click('#cgate-foot [data-gt="apply"]');
      await page.waitForTimeout(400);
      const sh = await page.evaluate(() => {
        const btn = document.querySelector('#detail-sheet [data-gt="apply-send"]'), line = document.querySelector('#detail-sheet .gt-back-line'), cost = document.querySelector('#detail-sheet .sc-cost');
        return [document.querySelector('#detail-sheet .sheet-title').textContent, [...document.querySelectorAll('#detail-sheet .tm-target > *')].map((x) => x.textContent), cost.textContent, btn.textContent.trim(),
          line ? line.textContent : null, line ? Math.round(line.getBoundingClientRect().top - btn.getBoundingClientRect().bottom) : 99, cost.getBoundingClientRect().bottom <= btn.getBoundingClientRect().top,
          !!document.querySelector('#detail-sheet [data-sc="back"]'), currentScreen];
      });
      /* (R10 · GT-10) 돌아오는 때 = 답 기한(지금부터 72시간)과 글이 닫히는 날 중 이른 쪽 — 글 61 은 이틀 뒤 닫힌다(그날 그 시각) · 아흐레 뒤 닫히는 글이면 지금부터 72시간 */
      /* 때 글자는 브라우저 시각대로 센다(검사 쪽 시각대와 다를 수 있다) — 「M.DD HH:MM」 */
      const ttl = await page.evaluate(async () => {
        const dueOf = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `안 되면 돌아와요 · ${d.getMonth() + 1}.${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}까지`; };
        const p = gtKnownPost(61), was = p.expires_at;
        p.expires_at = new Date(Date.now() + 9 * 86400000).toISOString();
        const t0 = Date.now();
        gtApplyOpen(61, 'guest');
        const line = ((document.querySelector('#detail-sheet .gt-back-line') || {}).textContent || '');
        p.expires_at = was;
        gtApplyOpen(61, 'guest');
        return [line, [dueOf(t0 + 72 * 3600000), dueOf(t0 + 72 * 3600000 + 60000)], dueOf(was)];
      });
      eq([sh.slice(0, 4), sh[4] === ttl[2], sh[5] <= 8, sh.slice(6), rpcs('gating_apply').length, ttl[1].includes(ttl[0])],
        [['상대 팀으로 신청', ['서울대학교 경제학부 · 여 팀', '학팅 3:3 · 주말 저녁 · 홍대'], '무료 1번(토큰 4개 대신) · 성사되면 쓰여요', '무료 1번 쓰고 신청'], true, true, [true, false, 'cgate'], 0, true],
        '🔴 (GT-08) 신청 시트 — 무엇에(누르지 않는 칸) · 값 줄은 단추 위 · 단추 「무료 1번 쓰고 신청」 · 돌아오는 때는 단추 바로 아래(8px 안 · 「M.DD HH:MM까지」) · 「돌아가기」 없음 · 누르기 전 요청 0 · 🔴 (R10 · GT-10) 그 때는 답 기한 72시간과 글이 닫히는 때 중 이른 쪽(이틀 뒤 닫히는 글은 그때 · 아흐레 뒤 닫히는 글은 지금부터 72시간)', [sh, ttl]);
      await closeIt();
      eq([await page.evaluate(() => currentScreen), postQ(61) - f0], ['cgate', 0], '🔴 (GT-01 ④) 신청 시트를 닫으면 글 화면 그대로 — 글을 다시 받지 않는다(옛 sc.back 길 없앰)');
      await page.click('#cgate-foot [data-gt="apply"]');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-gt="apply-send"]');
      await page.waitForTimeout(1300);
      const after = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), document.querySelector('#cgate-foot .sc-actbar-info b').textContent,
        [...document.querySelectorAll('#cgate-foot .sc-actbar .btn')].map((b) => b.textContent.trim()), !!document.activeElement && document.activeElement.matches('#cgate-foot .sc-actbar > .btn:last-child'),
        [...document.querySelectorAll('#cgate-body .gt-side')][1].querySelector('.gt-cell.me') ? document.querySelector('#cgate-body .gt-cell.me').getAttribute('aria-label') : null]);
      eq([(lastRpc('gating_apply') || {}).body, after], [{ p_post: 61, p_side: 'guest' }, [false, '답 기다리는 중', ['물리기'], true, '가람, 한국외국어대학교 영어통번역학과 22학번, 신청함']],
        '🔴 (GT-01 · R5 검토 ①) 보내면 시트만 내리고 글 화면 그대로 — 막대가 「답 기다리는 중 · …까지」 + 「물리기」 · 초점은 새 막대 단추(BODY 로 떨어지지 않는다) · 상대 팀에 내 칸 「신청함」', after);
      /* 물리기(두 번) — 돌아온 값 말은 지갑이 실제로 는 만큼만(가짜 지갑은 그대로 → 말 없음 · R5 검토 ④) · 내 칸이 사라지고 막대가 다시 신청 */
      await page.click('#cgate-foot [data-gt="seat-leave"]');
      await page.waitForTimeout(200);
      await page.click('#cgate-foot [data-gt="seat-leave"]');
      await page.waitForTimeout(400);
      const toastT = await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
      await page.waitForTimeout(900);
      eq([(lastRpc('gating_seat_leave') || {}).body, /자리를 물렸어요/.test(toastT) && !/돌아왔어요/.test(toastT), await page.evaluate(() => [document.querySelector('#cgate-foot .sc-actbar > .btn:last-child').textContent.trim(), !!document.querySelector('#cgate-body .gt-cell.me')]), await lost()],
        [{ p_seat: 79 }, true, ['상대 팀으로 신청', false], false],
        '🔴 물리기(두 번) — 알림은 「자리를 물렸어요」(지갑이 늘지 않았으면 「돌아왔어요」를 붙이지 않는다) · 물린 나는 칸이 아니다 · 막대가 다시 신청 · 초점 그대로', toastT);
    }
    {
      /* GT-01 ⑦ — 나와 이 글 사이에 따라 막대가 다르다(신청함 · 초대받음 · 앉음 · 주선자가 거절 · 내가 거절한 초대 · 물림 · 내 글 · 닫힘 · 성사) — 막대·칸은 글자로 말한다 */
      const states = [
        ['applied', { my_status: 'applied', my_side: 'guest', my_seat: 79 }], ['invited', { my_status: 'invited', my_side: 'guest', my_seat: 79, my_invited: true }],
        ['joined', { my_status: 'joined', my_side: 'guest', my_seat: 79, guest_joined: 1 }], ['declined', { my_status: 'declined', my_side: 'guest', my_seat: 79 }],
        ['inviteNo', { my_status: 'declined', my_side: 'guest', my_seat: 79, my_invited: true }], ['left', { my_status: 'left', my_side: 'guest', my_seat: 79 }],
        ['mine', { mine: true, my_status: 'joined', my_side: 'host', my_seat: 71, waiting: 2 }], ['closed', { status: 'closed' }],
        ['matched', { status: 'matched', my_status: 'joined', my_side: 'guest', my_seat: 79, host_joined: 3, guest_joined: 3, room_id: 42 }]];
      const got = [];
      for (const [name, g] of states) {
        st.gt61 = g;
        await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
        await page.waitForTimeout(450);
        got.push([name, await page.evaluate(() => [((document.querySelector('#cgate-foot .sc-actbar-info b') || document.querySelector('#cgate-foot .gt-bar-note') || {}).textContent || '').trim(),
          [...document.querySelectorAll('#cgate-foot .sc-actbar .btn')].map((b) => b.textContent.trim()).join('|'),
          [...document.querySelectorAll('#cgate-body .gt-cell.me')].map((c) => c.querySelector('.gt-cell-tag') ? c.querySelector('.gt-cell-tag').textContent : '').join('|')])]);
      }
      st.gt61 = null;
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(450);
      eq(got, [['applied', ['답 기다리는 중', '물리기', '신청함']], ['invited', ['초대받음', '거절|초대 받기', '초대받음']], ['joined', ['참가 중', '친구 부르기', '나']],
        ['declined', ['거절됐어요', '', '']], ['inviteNo', ['무료 1번', '상대 팀으로 신청', '']], ['left', ['무료 1번', '상대 팀으로 신청', '']],
        ['mine', ['신청 2', '신청 보기', '나']], ['closed', ['신청이 닫혔어요', '', '']], ['matched', ['성사', '대화방 열기', '나']]],
        '🔴 (GT-01 ⑦ · GT-02) 막대 — 신청함 「답 기다리는 중」+물리기 · 초대받음 거절/초대 받기 · 앉음 「친구 부르기」 · 주선자가 거절 「거절됐어요」(단추 없음 · D23) · 내가 거절한 초대·물림은 다시 신청 · 내 글 「신청 2」+「신청 보기」 · 닫힘 · 성사 「대화방 열기」 · 🔴 거절·물린 나는 칸이 아니다', got);
    }
    {
      /* (R7 검토) 자리 창을 못 받으면 못 받은 것으로 — 까닭 + 「다시 불러오기」(빈 자리판·「신청」 칸·막대를 그리지 않는다 · 없는 것과 못 받은 것 S9) · 다시 불러오면 자리판 */
      st.failView = 'gating_seats_v';
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(600);
      const f0 = await page.evaluate(() => [!!document.querySelector('#cgate-body [data-sc="retry"]'), document.querySelectorAll('#cgate-body .gt-side, #cgate-body .gt-cell').length, document.getElementById('cgate-foot').hidden]);
      if (f0[0]) await page.click('#cgate-body [data-sc="retry"]');   // 없으면(되돌린 판) 눌러 보지 않는다 — 아래 대조가 빨개진다(30초 기다리며 멈추지 않게)
      else await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(900);
      const f1 = await page.evaluate(() => [document.querySelectorAll('#cgate-body .gt-side').length, document.getElementById('cgate-foot').hidden]);
      eq([f0, f1], [[true, 0, true], [2, false]], '🔴 (R7 검토) 자리 창을 못 받으면 글 화면 몸에 까닭 + 「다시 불러오기」(자리판·막대 없음 — 전에는 「주선 팀 2/3」 밑에 이름 칸 없이 「빈 자리」·「신청」을 그렸다) · 다시 불러오면 자리판', [f0, f1]);
    }
    {
      /* (R7 검토) 신고로 내려간 글에 앉아 있으면 ⋮ 에 「자리 물리기」 — 서버가 받는다(맡긴 값이 묶이지 않게 · 0013 리뷰 3번) · 전에는 열린 글에서만 보여 길이 없었다 */
      st.gt61 = { status: 'hidden', my_status: 'joined', my_side: 'guest', my_seat: 79, guest_joined: 1 };
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(450);
      await page.click('#cgate-acts [data-gt="post-menu"]');
      await page.waitForTimeout(350);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => x.textContent.trim()));
      await closeIt();
      st.gt61 = null;
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(450);
      eq(items, ['글 신고', '이 사람 차단', '자리 물리기', '닫기'], '🔴 (R7 검토) 내려간 글에 앉은 나 — ⋮ 에 「자리 물리기」(서버가 받는 일 · 열린 글에서 앉았을 때와 같다)', items);
    }
    {
      /* GT-07 — ⋮ 메뉴(남의 글): 「글 신고」(gating_post · 글 번호) · 「이 사람 차단」 · 「닫기」 → 글 신고를 보내면 글 화면 그대로 */
      await page.click('#cgate-acts [data-gt="post-menu"]');
      await page.waitForTimeout(350);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => [x.textContent.trim(), x.dataset.sc || x.dataset.gt || '', x.dataset.type || '', x.dataset.id || '']));
      await page.click('#detail-sheet .sc-menu-item[data-type="gating_post"][data-sc="report"]');
      await page.waitForTimeout(350);
      await page.click('#sc-rreason .chip[data-v="광고·도배"]');
      await page.click('#detail-sheet [data-sc="report-send"]');
      await page.waitForTimeout(800);
      const rc = lastRpc('report_create');
      eq([items, rc && rc.body.p_type, rc && rc.body.p_id, await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show')])],
        [[['글 신고', 'report', 'gating_post', '61'], ['이 사람 차단', 'block', 'gating_post', '61'], ['닫기', 'back', '', '']], 'gating_post', 61, ['cgate', false]],
        '🔴 (GT-07) 과팅 글 ⋮ — 「글 신고」(gating_post · 세 명이면 내려간다)·「이 사람 차단」·「닫기」 · 신고를 보내면 글 화면 그대로(시트만 닫힘)');
    }
    {
      /* R5 검토 ③ — 늦게 온 답이 다른 글을 덮지 않는다: 61 을 여는 답이 늦는 사이 목록으로 나가 65 를 열면, 61 의 답은 65 화면에 그리지 않는다 */
      await back('cgate');
      st.delay.gating_posts_v = 1500;
      await page.click('#gt-body .sc-post[data-gt="open"][data-id="61"]');
      await page.waitForTimeout(150);
      st.delay.gating_posts_v = 0;
      await page.evaluate(() => { scNavBack(); });
      await page.waitForTimeout(150);
      await page.evaluate(() => gtOpenPost(65));
      await page.waitForTimeout(2200);
      eq(await page.evaluate(() => [currentScreen, document.querySelector('#cgate-body .sc-page-title') && document.querySelector('#cgate-body .sc-page-title').textContent, document.getElementById('cgate-h').textContent]),
        ['cgate', '한국외국어대학교 영어통번역학과 · 남 팀', '과팅 2:2'], '🔴 (R5 검토 ③) 늦게 온 61 의 답이 그새 연 65 화면을 덮지 않는다(그리기 전에 그 화면이 아직 그 글인지 본다)');
    }
    {
      /* 내 글(65) — 막대 「신청 2」 + 「신청 보기」(→ 「신청 2」 묶음 제목에 초점) · 신청한 사람 칸 → 시트의 「거절」은 두 번(GT-09 · 받기·성사 확인은 -parts) */
      await page.click('#cgate-foot [data-gt="apps-jump"]');
      await page.waitForTimeout(400);
      const jump = await page.evaluate(() => [document.activeElement && document.activeElement.id, document.getElementById('gt-apps-h').textContent.replace(/\s+/g, ' ').trim(),
        [...document.querySelectorAll('#gt-apps .gt-cell')].map((c) => c.dataset.seat)]);
      await page.click('#gt-apps .gt-cell[data-seat="92"]');
      await page.waitForTimeout(400);
      const a0 = rpcs('gating_seat_answer').length;
      await page.click('#detail-sheet [data-gt="seat-answer"][data-ok="0"]');
      await page.waitForTimeout(250);
      const armed = [rpcs('gating_seat_answer').length - a0, await page.$eval('#detail-sheet [data-gt="seat-answer"][data-ok="0"]', (b) => b.textContent.trim()), await page.$$eval('#detail-sheet .gt-seat-foot [data-sc]', (b) => b.map((x) => x.dataset.type + ':' + x.dataset.id))];
      await page.waitForTimeout(3400);
      await closeIt();
      eq([jump, armed], [['gt-apps-h', '신청 2', ['91', '92']], [0, '한 번 더 누르면 거절해요', ['photo:6', 'photo:6']]],
        '🔴 (GT-01 · GT-09) 내 글 막대 「신청 보기」 → 「신청 2」 묶음 제목에 초점 · 신청한 사람 칸 → 시트 · 「거절」 한 번은 글자만(요청 0 — 두 번 누르기) · 신고·차단은 그 사람(프로필 번호)');
      await back('cgate');
    }
    {
      /* GT-03 「더 보기」 — 60개면 맨 아래 「더 보기」 · 61번째 글은 눌러야 보인다(id=lt · 밑에 붙인다 · 초점은 새 첫 줄) · 빈 목록은 「아직 열린 글이 없어요」 + 「자동 매칭」 */
      st.gtMany = 61;
      await page.evaluate(() => { gt.posts = null; gtRender(); });
      await page.waitForTimeout(1000);
      const p0 = await page.evaluate(() => [document.querySelectorAll('#gt-list .sc-post').length, !!document.querySelector('#gt-list .sc-post[data-id="61"]'), !!document.querySelector('#gt-body [data-gt="more"]')]);
      await page.click('#gt-body [data-gt="more"]');
      await page.waitForTimeout(900);
      const ltQ = received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)id=lt\.941(?:&|$)/.test(r.query)).length;
      const p1 = await page.evaluate(() => [document.querySelectorAll('#gt-list .sc-post').length, !!document.querySelector('#gt-list .sc-post[data-id="61"]'), !!document.querySelector('#gt-body [data-gt="more"]'),
        !!document.activeElement && document.activeElement.matches('#gt-list .sc-post[data-id="940"]')]);
      st.gtMany = 0; st.gtNone = true;
      await page.evaluate(() => { gt.posts = null; gtRender(); appScrollTo(0); });
      await page.waitForTimeout(900);
      const empty = await page.evaluate(() => [/아직 열린 글이 없어요/.test(document.getElementById('gt-body').innerText), ((document.querySelector('#gt-body .btn-empty') || {}).textContent || '').trim(), (document.querySelector('#gt-body .btn-empty') || { dataset: {} }).dataset.gt]);
      st.gtNone = false;
      await page.evaluate(() => { gt.posts = null; gtRender(); });
      await page.waitForTimeout(900);
      eq([p0, ltQ, p1, empty], [[60, false, true], 1, [62, true, false, true], [true, '자동 매칭', 'match']],
        '🔴 (GT-03) 60개면 「더 보기」 · 61번째 글(61)은 눌러야 보인다(id=lt.마지막 · 밑에 붙이고 초점은 새 첫 줄 · 다 받으면 단추가 사라진다) · 빈 목록은 「아직 열린 글이 없어요」 + 「자동 매칭」');
    }
    {
      /* (R7 검토) 과팅 프로필을 한 번 못 받아도(gating_me 실패 — 글 화면을 열 때 묻는다) member_me 가 「있다」고 했으면 '없음'으로 굳히지 않는다 —
         굳히면 탭이 문턱 셋째 줄 + 프로필 폼(저장하면 소개·사진을 덮어쓴다)을 보이고 쓰기 알약이 숨었다 */
      await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
      const m0 = rpcs('gating_me').length;
      st.fail = 'gating_me';
      await page.click('#gt-body .sc-post[data-gt="open"][data-id="61"]');
      await page.waitForTimeout(900);
      await back('cgate');
      await page.evaluate(() => { gt.posts = null; gtRender(); });
      await page.waitForTimeout(900);
      const g = await page.evaluate(() => [gtHasProfile(), !!document.querySelector('#sc-pane #gt-prof'), !!document.querySelector('#gt-list'), document.getElementById('sc-fab').hidden]);
      st.fail = null;
      eq([rpcs('gating_me').length - m0 >= 1, g], [true, [true, false, true, false]],
        '🔴 (R7 검토) gating_me 를 한 번 못 받아도 member_me 의 「프로필 있음」을 믿는다 — 탭은 글 목록(프로필 폼 아님) · 쓰기 알약 그대로 · 다음에 다시 묻는다', g);
    }
    {
      /* S2 · GT-16 의 자리 — 목록 맨 위 「자동 매칭」 줄 → 시트(글 목록 위 · 탭은 그대로) · 기다리는 신청이 있으면 줄이 「짝 찾는 중」 */
      st.gtReqs = [{ id: 8, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'waiting', created_at: new Date().toISOString(), expires_at: new Date(Date.now() + 6 * 864e5).toISOString(), room_id: null }];
      await page.evaluate(() => { gt.requests = null; gt.posts = null; gtRender(); });
      await page.waitForTimeout(900);
      const sub = await page.evaluate(() => document.querySelector('#gt-match-row .gt-match-sub').textContent);
      await page.click('#gt-match-row');
      await page.waitForTimeout(600);
      const ms = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), document.querySelector('#detail-sheet .sheet-title').textContent,
        /짝을 찾는 중이에요/.test(document.getElementById('detail-sheet').innerText), !!document.querySelector('#detail-sheet [data-gt="req-cancel"]')]);
      await closeIt();
      st.gtReqs = [];
      await page.evaluate(() => { gt.requests = null; gt.posts = null; gtRender(); });
      await page.waitForTimeout(700);
      eq([/^짝 찾는 중 · /.test(sub), ms], [true, ['community', true, '자동 매칭', true, true]], '(S2) 목록 맨 위 「자동 매칭」 줄 — 기다리는 신청이 있으면 「짝 찾는 중 · …」 · 누르면 자동 매칭 시트(탭은 그대로)', [sub, ms]);
    }
    {
      /* GT-05 — 답할 것(받은 초대 · 내 글의 신청)이 있으면 과팅 탭 글자 옆 점 + 아래 탭 점 하나 · 성사 소식은 그 방을 열면 빠진다(이 기기 장부) */
      st.gtMine = true; st.gtMatched = true;
      await page.evaluate(async () => { const s = scSeenLoad(); s.gt = Object.assign({}, s.gt, { 66: 'open/joined' }); scSeenSave(); gt.mine = null; await scNewsCheck({}); });
      await page.waitForTimeout(500);
      const n0 = await page.evaluate(() => [document.querySelector('.sc-tab[data-v="gating"]').classList.contains('has-new'), document.querySelectorAll('.nav-dot').length,
        scNewsItems().filter((x) => x.kind === 'gating').map((x) => [x.text, x.go, x.label || ''])]);
      await page.evaluate(() => scOpenRoom(42));
      await page.waitForTimeout(1500);
      await back('croom');
      const n1 = await page.evaluate(() => scNewsItems().filter((x) => x.kind === 'gating').length);
      st.gtMine = false; st.gtMatched = false;
      await page.evaluate(() => { gt.mine = null; gt.posts = null; gtRender(); });
      await page.waitForTimeout(800);
      eq([n0, n1], [[true, 1, [['과팅이 성사됐어요', 'gating-room:42', '대화방']]], 0],
        '🔴 (GT-05) 답할 것이 있으면 과팅 탭 점 + 아래 탭 점 하나 · 성사 소식의 단추는 그 대화방(「대화방」 · S13) · 그 방을 열면 소식이 빠진다');
    }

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
    await page.waitForTimeout(1200);
    eq(lastRpc('gating_post_create') && lastRpc('gating_post_create').body.p_price, 10, '🔴 과팅 글 열기가 내가 고른 참가 값(10)을 보낸다');
    eq(await page.evaluate(() => [currentScreen, document.querySelector('#cgate-foot .sc-actbar-info b').textContent, (document.querySelector('#cgate-foot .sc-actbar > .btn:last-child') || {}).textContent]),
      ['cgate', '내 글', '친구 부르기'], '… 열면 쓰기 화면을 닫고 그 글 화면으로(내 글 막대 「친구 부르기」 — 같은 팀 친구를 바로 부른다)');
    {
      /* 친구 부르기(GT-01 막대) — 빈 칸이면 요청 없이 칸 밑 까닭 한 줄(R5 검토 ② — 보이는 줄 · 전에는 빈 초대가 아무 일도 안 했다) · 닉네임을 적어 보내면 시트를 내리고 그 팀에 「초대받음」 칸 */
      await page.click('#cgate-foot [data-gt="invite-open"]');
      await page.waitForTimeout(400);
      /* (R10 · GT-11) 첫 시트는 길 둘 — 「링크 보내기」(주 단추) · 「닉네임으로 부르기」(작은 글자) · 닉네임 길을 고르면 옛 칸 */
      const first = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(),
        [...document.querySelectorAll('#detail-sheet [data-gt="link-share"], #detail-sheet [data-gt="invite-nick"]')].map((b) => [b.dataset.gt, b.textContent.trim(), b.classList.contains('btn-primary')]), !!document.getElementById('gt-inv')]);
      eq(first, ['친구 부르기', [['link-share', '링크 보내기', true], ['invite-nick', '닉네임으로 부르기', false]], false], '🔴 (R10 · GT-11) 「친구 부르기」 첫 시트 — 「링크 보내기」(주 단추) · 「닉네임으로 부르기」(작은 글자) · 닉네임 칸은 아직 없다', first);
      await page.click('#detail-sheet [data-gt="invite-nick"]');
      await page.waitForTimeout(300);
      const i0 = rpcs('gating_invite').length;
      await page.click('#detail-sheet [data-gt="invite"]');
      await page.waitForTimeout(300);
      const why = await page.evaluate(() => [!document.getElementById('gt-ierr').hidden, document.getElementById('gt-ierr').textContent, document.activeElement && document.activeElement.id]);
      await page.fill('#gt-inv', '나무');
      await page.click('#detail-sheet [data-gt="invite"]');
      await page.waitForTimeout(1200);
      eq([why, rpcs('gating_invite').length - i0, (lastRpc('gating_invite') || {}).body, await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'),
        [...document.querySelectorAll('#cgate-body .gt-side')][0].querySelector('.gt-cell[data-seat="97"]') ? document.querySelector('#cgate-body .gt-cell[data-seat="97"]').getAttribute('aria-label') : null])],
        [[true, '닉네임을 적어 주세요', 'gt-inv'], 1, { p_post: 62, p_nickname: '나무' }, [false, '나무, 영어통번역학과 · 한국외국어대학교 23학번, 초대받음']],
        '🔴 친구 부르기 — 빈 칸이면 요청 0 + 칸 밑 보이는 까닭 줄 · 초점은 칸 · 적어 보내면 시트를 내리고 우리 팀 자리판에 「초대받음」 칸(과팅이면 학과 먼저)');
    }
    {
      /* 글 닫기(내 글 ⋮ · 빨강 · 두 번) — 닫으면 목록으로 · 돌아온 값 말은 지갑이 는 만큼만(가짜 지갑은 그대로 → 「글을 닫았어요」뿐) */
      await page.click('#cgate-acts [data-gt="post-menu"]');
      await page.waitForTimeout(350);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => [x.textContent.trim(), x.classList.contains('danger')]));
      await page.click('#detail-sheet .sc-menu-item[data-gt="close"]');
      await page.waitForTimeout(200);
      const c0 = rpcs('gating_post_close').length;
      await page.click('#detail-sheet .sc-menu-item[data-gt="close"]');
      await page.waitForTimeout(400);
      const toastT = await page.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
      await page.waitForTimeout(800);
      eq([items, rpcs('gating_post_close').length - c0, (lastRpc('gating_post_close') || {}).body, /글을 닫았어요/.test(toastT) && !/돌아왔어요/.test(toastT), await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show')])],
        [[['글 닫기', true], ['닫기', false]], 1, { p_id: 62 }, true, ['community', false]],
        '🔴 (GT-01) 내 글 ⋮ — 「글 닫기」(빨강 · 메뉴 안에서 두 번) · 닫으면 목록으로 · 알림에 돈 말 없음(지갑이 늘지 않았다)', toastT);
      /* (재설계 R9b · GT-17) 그 알림의 단추 「같은 조건으로 다시 열기」 → 글 열기가 닫은 글의 값(종류 · 인원 · 때 · 곳 · 한마디 · 참가 값 · 빈자리 받기)으로 채워져 열린다 — 창에서는 이미 사라진 글이라 이 기기에 남은 값으로 */
      const again = await page.evaluate(() => ((document.querySelector('#toast.show .toast-undo') || {}).textContent || ''));
      if (again) await page.click('#toast .toast-undo');
      await page.waitForTimeout(700);
      const filled = await page.evaluate(() => { const v = (q) => ((document.querySelector(q) || {}).dataset || {}).v || null;
        return [currentScreen, v('#gt-mode .chip.active'), v('#gt-size .chip.active'), v('#gt-when .chip.active'), (document.getElementById('gt-area') || {}).value, (document.getElementById('gt-body-in') || {}).value,
          v('#gt-price .chip.active'), !!(document.getElementById('gt-mates') || {}).checked]; });
      if (filled[0] === 'cwrite') await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      /* 닫은 그 글을 다시 열면(창은 빈 배열) — 이 기기가 닫은 것을 안다: 「닫힌 글이에요」 + 「글 더 보기」(과팅 목록을 같은 종류·인원으로 걸러서) · 같은 과팅 3:3 의 열린 글이 없으면 「비슷한 글」 묶음도 없다 */
      await page.evaluate(() => gtOpenPost(62, null));
      await page.waitForTimeout(900);
      const gone = await page.evaluate(() => [document.getElementById('cgate-h').textContent, ((document.querySelector('#cgate-body .empty') || {}).firstChild || {}).textContent,
        ((document.querySelector('#cgate-body .empty .btn-empty') || {}).textContent || '').trim(), !document.querySelector('#gt-similar:not([hidden])'), document.getElementById('cgate-foot').hidden]);
      await page.click('#cgate-body .empty .btn-empty');
      await page.waitForTimeout(1000);
      const more = await page.evaluate(() => [currentScreen, sc.tab, Array.from(document.querySelectorAll('#gt-filter .chip[aria-pressed="true"]')).map((c) => c.textContent),
        ((document.querySelector('#gt-body .empty') || {}).firstChild || {}).textContent]);
      const moreQ = received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)limit=60(?:&|$)/.test(r.query) && !/(?:^|&)or=\(mine/.test(r.query)).pop();
      await page.click('#gt-body .empty .btn-empty');   // 「전체 보기」 — 거르기를 풀어 둔다(아래 검사는 글 하나로)
      await page.waitForTimeout(800);
      eq([again, filled, gone, more, /(?:^|&)mode=eq\.gwating(?:&|$)/.test(moreQ.query) && /(?:^|&)size=gte\.3(?:&|$)/.test(moreQ.query),
        await page.evaluate(() => [document.querySelectorAll('#gt-filter .chip').length, document.querySelectorAll('#gt-list .sc-post').length])],
        ['같은 조건으로 다시 열기', ['cwrite', 'gwating', '3', 'any', '', '3:3 과팅 해요', '10', false], ['과팅 3:3', '닫힌 글이에요', '글 더 보기', true, true],
          ['community', 'gating', ['과팅', '3:3+'], '맞는 글이 없어요'], true, [0, 1]],
        '🔴 (GT-17) 글을 닫은 알림의 「같은 조건으로 다시 열기」 → 글 열기가 그 글의 값으로(과팅 · 3:3 · 협의 · 한마디 · 참가 값 10) · 닫은 글을 다시 열면 「닫힌 글이에요」 + 「글 더 보기」(이 기기가 닫은 것을 안다 · 막대 없음) → 과팅 목록이 「과팅」·「3:3+」로 걸러진다(맞는 글이 없으면 「전체 보기」 → 칩이 다시 숨는다 — 글 하나)',
        [filled, gone, more]);
    }
    {
      /* R5 검토 ⑥ — 320px 너비에서 막대 단추와 목록 줄이 넘치지 않는다(초대받음 막대는 단추 둘) */
      await page.setViewportSize({ width: 320, height: 760 });
      await page.waitForTimeout(300);
      const row = await page.evaluate(() => { const b = document.querySelector('#gt-list .sc-post'), t = document.getElementById('gt-subs');
        return Math.round(b.getBoundingClientRect().right) <= 320 && b.scrollWidth <= b.clientWidth + 1 && t.scrollWidth <= t.clientWidth + 1 && Math.round(t.getBoundingClientRect().right) <= 320; });   // 맨 위 한 줄(자동 매칭 · 내 과팅)도 넘치지 않는다(R7 검토 ①)
      st.gt61 = { my_status: 'invited', my_side: 'guest', my_seat: 79, my_invited: true };
      await page.click('#gt-list .sc-post[data-id="61"]');
      await page.waitForTimeout(900);
      const bar = await page.evaluate(() => [...document.querySelectorAll('#cgate-foot .sc-actbar > *')].map((e) => Math.round(e.getBoundingClientRect().right)));
      await page.click('#cgate-body .gt-cell[data-seat="71"]');
      await page.waitForTimeout(400);
      const sheetW = await page.evaluate(() => [...document.querySelectorAll('#detail-sheet .gt-seat-foot button, #detail-sheet .sc-peek')].every((b) => b.getBoundingClientRect().right <= 320));
      await closeIt();
      await back('cgate');
      st.gt61 = null;
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(300);
      eq([row, bar.length, bar.every((r) => r <= 320), sheetW], [true, 3, true, true], '🔴 (R5 검토 ⑥) 320px — 목록 줄과 맨 위 한 줄이 넘치지 않고 · 초대받음 막대(값 · 거절 · 초대 받기)와 사람 시트 단추가 화면 안', bar);
    }
    console.log('\n[6-3] 과팅 P1 화면 — 걸러 보기 · 자동 매칭 글자 · 닫힌 글 → 비슷한 글 · 내 프로필 미리 보기 · 사진 표식 · 접근성 (재설계 R9b · GT-14~20)');
    const listQ = () => received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)limit=60(?:&|$)/.test(r.query) && !/(?:^|&)or=\(mine/.test(r.query)).map((r) => r.query);
    const listIds = () => page.evaluate(() => Array.from(document.querySelectorAll('#gt-list .sc-post')).map((b) => Number(b.dataset.id)));
    const chipsOf = () => page.evaluate(() => Array.from(document.querySelectorAll('#gt-filter .chip')).map((c) => [c.textContent, c.getAttribute('aria-pressed')]));
    const press = async (v) => { await page.click(`#gt-filter .chip[data-v="${v}"]`); await page.waitForTimeout(800); };
    const tapJs = (sel) => page.evaluate((q) => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector(q).click(); }, sel);
    {
      /* GT-15 — 글이 다섯이면 칩 없음 · 여덟이면 칩 줄(맨 위 한 줄 위 · 「전체」가 골라진 채 · 묶음 이름 「걸러 보기」) ·
         「학팅」 → mode=eq.hakting · 「3:3+」 → size=gte.3 · 「평일」 → when_pref=in.(weekday_eve) · 「2:2」(인원 묶음을 갈아 끼움) → 0 → 「맞는 글이 없어요」 + 「전체 보기」 → 처음 목록 */
      st.gtMany = 4;
      await page.evaluate(() => { gt.posts = null; gt.all = 0; gtRender(); });
      await page.waitForTimeout(900);
      const five = [await listIds(), (await chipsOf()).length];
      st.gtMany = 0; st.gtFilterSet = true;
      await page.evaluate(() => { gt.posts = null; gtRender(); });
      await page.waitForTimeout(900);
      const eight = [await listIds(), await chipsOf(), await page.evaluate(() => { const f = document.getElementById('gt-filter-row'), t = document.getElementById('gt-subs');
        return [f.getBoundingClientRect().bottom <= t.getBoundingClientRect().top + 1, document.getElementById('gt-filter').getAttribute('role') + ':' + document.getElementById('gt-filter').getAttribute('aria-label')]; })];
      await press('hakting');
      const q1 = listQ().pop(), ids1 = await listIds(), focus1 = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#gt-filter .chip[data-v="hakting"]'));
      await press('3');
      const q2 = listQ().pop(), ids2 = await listIds();
      await press('weekday');
      const q3 = listQ().pop(), ids3 = await listIds();
      await press('2');
      const q4 = listQ().pop();
      const empty = await page.evaluate(() => [((document.querySelector('#gt-body .empty') || {}).firstChild || {}).textContent, ((document.querySelector('#gt-body .empty .btn-empty') || {}).textContent || '').trim(),
        Array.from(document.querySelectorAll('#gt-filter .chip[aria-pressed="true"]')).map((c) => c.dataset.v)]);
      await page.click('#gt-body .empty .btn-empty');
      await page.waitForTimeout(800);
      const reset = [await listIds(), await page.evaluate(() => Array.from(document.querySelectorAll('#gt-filter .chip[aria-pressed="true"]')).map((c) => c.textContent))];
      /* 늦게 온 옛 칩의 목록이 새 칩의 목록을 덮지 않는다(R5 검토 ③) — 「과팅」이 1.2초 늦는 사이 「학팅」을 고르면 학팅 글만 */
      st.delay.gating_posts_v = 1200;
      await page.click('#gt-filter .chip[data-v="gwating"]');
      await page.waitForTimeout(150);
      st.delay.gating_posts_v = 0;
      await page.click('#gt-filter .chip[data-v="hakting"]');
      await page.waitForTimeout(1700);
      delete st.delay.gating_posts_v;
      const late = [await listIds(), await page.evaluate(() => Array.from(document.querySelectorAll('#gt-filter .chip[aria-pressed="true"]')).map((c) => c.dataset.v))];
      /* (R9 검토) 「더 보기」의 답이 늦는 사이 칩을 바꾸면 — 옛 칩(전체)의 다음 60개를 새 칩(학팅)의 목록에 붙이지 않는다 · 채움 과팅 2:2 예순둘 + 61 + 거르기 일곱 = 첫 쪽 60 + 「더 보기」 */
      st.gtMany = 62;
      await press('');
      st.delay.gating_posts_v = 1200;
      await tapJs('#gt-body [data-gt="more"]');
      await page.waitForTimeout(150);
      st.delay.gating_posts_v = 0;
      await page.click('#gt-filter .chip[data-v="hakting"]');
      await page.waitForTimeout(1700);
      delete st.delay.gating_posts_v;
      late.push(await listIds());
      st.gtMany = 0;
      await press('');   // 「전체」
      eq([five, eight, /(?:^|&)mode=eq\.hakting(?:&|$)/.test(q1), ids1, focus1, /(?:^|&)mode=eq\.hakting&size=gte\.3(?:&|$)/.test(q2), ids2, /(?:^|&)when_pref=in\.\(weekday_eve\)(?:&|$)/.test(q3), ids3,
        /(?:^|&)size=eq\.2(?:&|$)/.test(q4) && !/size=gte/.test(q4), empty, reset, late],
        [[[1000, 999, 998, 997, 61], 0], [[61, 57, 56, 55, 54, 53, 52, 51], [['전체', 'true'], ['과팅', 'false'], ['학팅', 'false'], ['2:2', 'false'], ['3:3+', 'false'], ['평일', 'false'], ['주말', 'false']], [true, 'group:걸러 보기']],
          true, [61, 57, 56, 54, 53, 52], true, true, [61, 57, 56, 54, 53], true, [57], true, ['맞는 글이 없어요', '전체 보기', ['hakting', '2', 'weekday']], [[61, 57, 56, 55, 54, 53, 52, 51], ['전체']],
          [[61, 57, 56, 54, 53, 52], ['hakting'], [61, 57, 56, 54, 53, 52]]],
        '🔴 (GT-15) 걸러 보기 — 글 다섯이면 칩 없음 · 여덟이면 맨 위 한 줄 위에 칩 줄(「전체 · 과팅 · 학팅 · 2:2 · 3:3+ · 평일 · 주말」 · 묶음 이름 「걸러 보기」) · 「학팅」 → mode=eq.hakting(초점은 그 칩) · 「3:3+」 → size=gte.3 · 「평일」 → when_pref=in.(weekday_eve) · 「2:2」는 인원 칩을 갈아 끼운다 → 0 → 「맞는 글이 없어요」 + 「전체 보기」 → 처음 목록 · 늦게 온 옛 칩의 목록은 버린다 · (R9 검토) 늦게 온 옛 칩의 「더 보기」도 새 목록에 붙이지 않는다',
        [q1, q2, q3, q4]);
    }
    {
      /* GT-16 — 자동 매칭 시트: 위 설명 문장 없이 「다음 공개: …」 한 줄 · 기다리는 카드 = 조건 칩 셋 + 「화요일 밤 9시에 맺어요 · 12.14까지」 + 「취소」 ·
         가장 최근 신청이 짝 없이 끝났으면 폼 위 회색 한 줄 「지난 신청은 짝 없이 끝났어요」(새 신청이 있으면 없다) · 맺어진 카드 = 「3:3 · 맺어졌어요」 / 「M.DD 신청 · …」 + 「대화방 열기」 */
      const sheetOf = () => page.evaluate(() => { const s = document.getElementById('detail-sheet'); return [Array.from(s.querySelectorAll('.sc-lead')).filter((e) => !e.closest('.gt-req')).map((e) => e.textContent.trim()),
        ((s.querySelector('.gt-next-drop') || {}).textContent || '').trim(),
        Array.from(s.querySelectorAll('.gt-req')).map((c) => [c.querySelector('.sc-card-title').textContent, Array.from(c.querySelectorAll('.gt-req-chips .sc-tag')).map((t) => t.textContent),
          ((c.querySelector('.gt-req-when') || c.querySelector('.sc-lead') || {}).textContent || '').trim(), Array.from(c.querySelectorAll('button')).map((b) => b.textContent.trim())]),
        s.querySelectorAll('.gt-lapsed').length, !!s.querySelector('[data-gt="req-send"]'), /조건이 맞는 팀|팀 대표끼리/.test(s.innerText), !!s.querySelector('.sc-now')]; });
      const open = async (reqs) => { st.gtReqs = reqs; await page.evaluate(() => { gt.requests = null; gtMatchSheet(); }); await page.waitForTimeout(700); const r = await sheetOf(); await closeIt(); return r; };
      const exp = inDays(6), made = dayAt(-10, 12, 0);
      const dropL = await page.evaluate(() => gtNextDropLabel()), d = await page.evaluate(([a, b]) => [gtDate(a), gtDate(b)], [exp, made]);
      const waiting = await open([{ id: 9, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'waiting', created_at: now, expires_at: exp, room_id: null }]);
      const lapsed = await open([{ id: 11, headcount: 2, want_school: 'same', when_pref: 'any', status: 'expired', created_at: ago(60 * 24 * 8), expires_at: ago(60 * 24), room_id: null },
        { id: 10, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'matched', created_at: made, expires_at: dayAt(-3, 12, 0), room_id: 43 }]);
      const newer = await open([{ id: 12, headcount: 2, want_school: 'any', when_pref: 'any', status: 'waiting', created_at: now, expires_at: exp, room_id: null },
        { id: 11, headcount: 2, want_school: 'same', when_pref: 'any', status: 'expired', created_at: ago(60 * 24 * 8), expires_at: ago(60 * 24), room_id: null }]);
      const none = await open([]);
      st.gtReqs = [];
      await page.evaluate(() => { gt.requests = null; });
      eq([waiting, lapsed, newer[3], newer[6], none[3], none[4]],
        [[[], `다음 공개: ${dropL}`, [['짝을 찾는 중이에요', ['3명', '학교 무관', '주말 저녁'], `${dropL}에 맺어요 · ${d[0]}까지`, ['취소']]], 0, false, false, false],
          [[], `다음 공개: ${dropL}`, [['3:3 · 맺어졌어요', [], `${d[1]} 신청 · 학교 무관 · 주말 저녁`, ['대화방 열기']]], 1, true, false, false], 0, false, 0, true],
        '🔴 (GT-16) 자동 매칭 — 설명 문장 없이 「다음 공개」 한 줄 · 기다리는 카드에 조건 칩 셋과 「화요일 밤 9시에 맺어요 · M.DD까지」(신청 기한) · 가장 최근 신청이 짝 없이 끝났으면 폼 위 회색 「지난 신청은 짝 없이 끝났어요」(그 뒤 새 신청이 있으면 없다) · 맺어진 카드 「3:3 · 맺어졌어요」 / 「M.DD 신청 · 학교 무관 · 주말 저녁」(🔴 맺어진 날은 창에 없어 쓰지 않는다 — 신청한 날만) · 기다리는 신청이 있으면 머리 구석 「지금 n」 없음(값이 드는 폼이 없다 · 돈 시트 차례)',
        [waiting, lapsed]);
    }
    {
      /* GT-17 — 창이 닫힌 글로 준 글(그 글에 앉아 있던 사람) → 글은 그대로 + 막대 「신청이 닫혔어요」 + 자리판 밑 「비슷한 글」(같은 학팅 3:3 넷 중 셋 · 이 글·내 글 빼고 · 목록 줄 꼴) ·
         그 줄 → 그 글 화면(쌓인다 · ‹ = 닫힌 글) · 모르는 글(빈 배열)은 「볼 수 없는 글이에요」 + 「목록으로」(비슷한 글 묶음 없음 — 무엇과 비슷한지 모른다) */
      st.gt61 = { status: 'closed' };
      await page.click('#gt-list .sc-post[data-id="61"]');
      await page.waitForTimeout(1300);
      const closed = await page.evaluate(() => [((document.querySelector('#cgate-foot .gt-bar-note') || {}).textContent || ''), ((document.querySelector('#gt-similar .gt-side-h') || {}).textContent || ''),
        Array.from(document.querySelectorAll('#gt-similar .sc-post')).map((b) => Number(b.dataset.id)), !!document.getElementById('gt-similar') && document.getElementById('gt-similar').hidden,
        !!document.querySelector('#cgate-body .gt-side')]);
      const simQ = (received.filter((r) => r.path === '/rest/v1/gating_posts_v' && /(?:^|&)id=neq\.61(?:&|$)/.test(r.query)).pop() || {}).query || '';
      await page.click('#gt-similar .sc-post[data-id="57"]');
      await page.waitForTimeout(900);
      const opened = await page.evaluate(() => [currentScreen, sc.page.cgate && sc.page.cgate.key]);
      await back('cgate');
      const backTo = await page.evaluate(() => [currentScreen, sc.page.cgate && sc.page.cgate.key, !!document.activeElement && document.activeElement.matches('#gt-similar .sc-post[data-id="57"]')]);
      st.gt61 = null;
      await back('cgate');
      await page.evaluate(() => gtOpenPost(999, null));
      await page.waitForTimeout(900);
      const unknown = await page.evaluate(() => [((document.querySelector('#cgate-body .empty') || {}).firstChild || {}).textContent, ((document.querySelector('#cgate-body .empty .btn-empty') || {}).textContent || '').trim(), !!document.getElementById('gt-similar')]);
      /* (R9 검토 ⑱) 아는 사본이 「hidden」(신고로 내려간 글)이면 '닫혔다'로 단정하지 않는다 — 「볼 수 없는 글이에요」(닫힌 사본은 「닫힌 글이에요」 그대로) */
      unknown.push(await page.evaluate(() => { const fut = new Date(Date.now() + 86400000).toISOString(), d = document.createElement('div'), say = (p) => { d.innerHTML = gtGone(null, p); return d.querySelector('.empty').firstChild.textContent; };
        return [say({ id: 990, status: 'hidden', mode: 'hakting', size: 3, expires_at: fut }), say({ id: 991, status: 'closed', mode: 'hakting', size: 3, expires_at: fut })]; }));
      await back('cgate');
      eq([closed, /(?:^|&)mode=eq\.hakting&size=eq\.3&status=eq\.open&id=neq\.61(?:&|$)/.test(simQ), opened, backTo, unknown],
        [['신청이 닫혔어요', '비슷한 글', [57, 56, 54], false, true], true, ['cgate', 'gate:57'], ['cgate', 'gate:61', true], ['볼 수 없는 글이에요', '목록으로', false, ['볼 수 없는 글이에요', '닫힌 글이에요']]],
        '🔴 (GT-17) 닫힌 글 — 글은 그대로 · 막대 「신청이 닫혔어요」 · 자리판 밑 「비슷한 글」 셋(같은 학팅 3:3 · 열린 글 · 이 글 빼고 · 넷 중 셋) · 그 줄 → 그 글 화면 · ‹ 로 닫힌 글(초점은 누른 줄) · 모르는 빈 글은 「볼 수 없는 글이에요」 + 「목록으로」(비슷한 글 없음 — 까닭을 지어내지 않는다) · (R9 검토 ⑱) 신고로 내려간 사본(hidden)도 「볼 수 없는 글이에요」(닫힌 사본만 「닫힌 글이에요」)',
        [closed, simQ]);
    }
    {
      /* GT-17 — 성사된 내 글의 막대: 글자 단추 「같은 조건으로 다시 열기」 + 「대화방 열기」(320px 에서도 화면 안) → 글 열기가 그 글의 값으로(학팅 · 3:3 · 주말 저녁 · 홍대 · 한마디 · 4) */
      st.gt61 = { status: 'matched', mine: true, my_status: 'joined', my_side: 'host', my_seat: 71, host_joined: 3, guest_joined: 3, room_id: 42 };
      await page.evaluate(() => { gt.mine = null; });
      await page.click('#gt-list .sc-post[data-id="61"]');
      await page.waitForTimeout(1200);
      const bar = await page.evaluate(() => Array.from(document.querySelectorAll('#cgate-foot .sc-actbar > *')).map((e) => [e.textContent.trim(), e.dataset.gt || e.dataset.sc || '']));
      await page.setViewportSize({ width: 320, height: 760 });
      await page.waitForTimeout(300);
      const fit = await page.evaluate(() => Array.from(document.querySelectorAll('#cgate-foot .sc-actbar > *')).every((e) => e.getBoundingClientRect().right <= 320.5 && e.getBoundingClientRect().left >= -0.5));
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(300);
      await page.click('#cgate-foot [data-gt="again"]');
      await page.waitForTimeout(700);
      const filled = await page.evaluate(() => { const v = (q) => ((document.querySelector(q) || {}).dataset || {}).v || null;
        return [currentScreen, v('#gt-mode .chip.active'), v('#gt-size .chip.active'), v('#gt-when .chip.active'), (document.getElementById('gt-area') || {}).value, (document.getElementById('gt-body-in') || {}).value, v('#gt-price .chip.active')]; });
      if (filled[0] === 'cwrite') await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      await back('cgate');
      st.gt61 = null;
      await page.evaluate(() => { gt.mine = null; gt.posts = null; gtRender(); });
      await page.waitForTimeout(800);
      eq([bar, fit, filled], [[['같은 조건으로 다시 열기', 'again'], ['대화방 열기', 'room']], true, ['cwrite', 'hakting', '3', 'weekend_eve', '홍대', '3:3 학팅 해요', '4']],
        '🔴 (GT-17) 성사된 내 글 막대 — 글자 단추 「같은 조건으로 다시 열기」 + 「대화방 열기」(320px 에서도 화면 안) · 누르면 글 열기가 그 글의 값으로(학팅 · 3:3 · 주말 저녁 · 홍대 · 한마디 · 참가 값 4)', [bar, filled]);
    }
    {
      /* GT-19 — 「내 과팅」 › 「내 프로필」(쓰기 화면) 맨 위 미리 보기 두 칸: 「모두에게」 = 자리판 칸 꼴(닉네임 · 학교 학과 · 학번 · 사진 없음) · 「값을 낸 사람 · 성사된 사람」 = 내 사진(표식 없는 img) + 「확인 중」 + 소개 첫 줄 + 관심사 ·
         설명 문장 없음 · 칸을 고치는 대로 미리 보기도(학번 · 소개 · 관심사) · 저장하지 않고 닫으면 요청 0 */
      st.gating = Object.assign({}, st.gating, { photo_path: `gating/${UID}/1.jpg`, photo_status: 'pending' });
      await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
      const s0 = rpcs('gating_profile_save').length;
      await tapJs('.sc-slot [data-gt="mine"]');
      await page.waitForTimeout(900);
      await page.click('#cmine-body .gt-prof-row');
      await page.waitForTimeout(1300);
      const pv = await page.evaluate(() => { const all = document.getElementById('gt-pv-all'), paid = document.getElementById('gt-pv-paid'), img = paid && paid.querySelector('img.sc-photo');
        return [currentScreen, document.getElementById('gt-pv-all-h').textContent, document.getElementById('gt-pv-paid-h').textContent,
          Array.from(all.children).filter((e) => !e.hidden).map((e) => e.textContent), all.querySelectorAll('img, canvas').length,
          !!img && !img.hidden && /^blob:/.test(img.src), paid.querySelectorAll('canvas').length, ((paid.querySelector('.gt-pv-ptag') || {}).textContent || ''),
          document.getElementById('gt-pv-intro').textContent, Array.from(document.querySelectorAll('#gt-pv-tags .sc-tag')).map((t) => t.textContent),
          document.querySelectorAll('#gt-prof .sc-lead').length, /글에 보여요|프로필 보기에 토큰/.test(document.getElementById('gt-prof').innerText)]; });
      await page.fill('#gt-year', '23');
      await page.fill('#gt-intro', '보드게임 좋아해요\n둘째 줄');
      await page.fill('#gt-tags', '보드게임, 등산');
      await page.waitForTimeout(200);
      const live = await page.evaluate(() => [document.getElementById('gt-pv-year').textContent, document.getElementById('gt-pv-intro').textContent, Array.from(document.querySelectorAll('#gt-pv-tags .sc-tag')).map((t) => t.textContent)]);
      /* (R9 검토 · 사생활) 처음 만들 때(성별을 아직 안 정함)의 성별 칩 — 고르면 「모두에게」의 성별도(떠 있는 폼을 성별 없는 판으로 다시 그려 잰다 · 저장하지 않는다) */
      const chip = [await page.evaluate(() => { gt.me = Object.assign({}, gt.me, { gender: null }); document.getElementById('cwrite-body').innerHTML = gtProfileHtml({ page: true }); return (document.getElementById('gt-pv-year') || {}).textContent; })];
      await page.click('#gt-gender .chip[data-v="여"]');
      await page.waitForTimeout(150);
      chip.push(await page.evaluate(() => document.getElementById('gt-pv-year').textContent));
      /* 확인된 사진이면 「모두에게」에 「사진 있음」(자리 시트의 「프로필 더 보기 · 사진 있음」이 모두에게 말한다 — gating_seats_v.has_photo) · 확인 중·거절됨은 없다 */
      const has = await page.evaluate(() => ['approved', 'pending', 'rejected'].map((s) => { const was = gt.me; gt.me = Object.assign({}, was, { photo_status: s }); const box = document.createElement('div'); box.innerHTML = gtPreviewHtml(); gt.me = was;
        const h = box.querySelector('#gt-pv-all #gt-pv-has'); return h ? h.textContent : ''; }));
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      await back('cmine');
      st.gating = Object.assign({}, st.gating, { photo_path: null, photo_status: 'none' });
      await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
      eq([pv, live, chip, has, rpcs('gating_profile_save').length - s0],
        [['cwrite', '모두에게', '값을 낸 사람 · 성사된 사람', ['가람', '한국외국어대학교 영어통번역학과', '22학번 · 남'], 0, true, 0, '확인 중', '영화 좋아해요', ['영화', '러닝'], 0, false],
          ['23학번 · 남', '보드게임 좋아해요', ['보드게임', '등산']], ['22학번', '22학번 · 여'], ['사진 있음', '', ''], 0],
        '🔴 (GT-19 · R9 검토 사생활) 내 프로필 미리 보기 — 「모두에게」 칸은 서버가 모두에게 주는 만큼(닉네임 · 학교 학과 · 학번 · 성별 — 내가 연 글 제목 「… · 남 팀」 · 확인된 사진이면 「사진 있음」 — 자리 시트) · 「값을 낸 사람 · 성사된 사람」 칸(내 사진은 표식 없는 img · 「확인 중」 · 소개 첫 줄 · 관심사) · 설명 문장 없음 · 칸을 고치는 대로(처음 만들 때 성별 칩도) · 닫으면 요청 0', [pv, live, chip, has]);
    }
    {
      /* GT-14 — 남의 과팅 사진(값을 내 연 프로필): img 0 · 그림판 1(이름 「다온 사진」 · 긴 변 480 이상) · 그림판에 보는 사람 표식이 새겨졌다(한 빛깔이 아니다) · 왼쪽 아래 「보호 중」 */
      st.gtOpened = true;
      await page.click('#gt-list .sc-post[data-id="61"]');
      await page.waitForTimeout(1200);
      await page.click('#cgate-body .gt-cell[data-seat="71"]');
      await page.waitForTimeout(1200);
      const ph = await page.evaluate(() => { const box = document.querySelector('#detail-sheet .sc-photo-box'), cv = box && box.querySelector('canvas');
        let tones = 0;
        if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4 * 97) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3]); tones = seen.size; }
        const tag = box && box.querySelector('.gt-guard'), r = (e) => e.getBoundingClientRect();
        return [document.querySelectorAll('#detail-sheet img.sc-photo, #detail-sheet img[data-sc-photo]').length, document.querySelectorAll('#detail-sheet canvas').length, cv ? cv.getAttribute('aria-label') : null, cv ? cv.getAttribute('role') : null,
          cv ? Math.max(cv.width, cv.height) >= 480 : false, tones > 1, tag ? tag.textContent : null, !!(box && !box.hidden && tag && r(tag).left - r(box).left < r(box).width / 2 && r(box).bottom - r(tag).bottom < r(box).height / 2)]; });
      await closeIt();
      st.gtOpened = false;
      eq(ph, [0, 1, '다온 사진', 'img', true, true, '보호 중', true],
        '🔴 (GT-14) 남의 과팅 사진은 img 가 아니라 그림판(이름 「다온 사진」 · 긴 변 480 이상) — 보는 사람 닉네임 + 오늘 날짜 표식이 새겨졌다(한 빛깔이 아니다) · 왼쪽 아래 「보호 중」 · 내 사진(GT-19 미리 보기)은 표식 없는 img', ph);
    }
    {
      /* GT-20 — 글 화면을 열면 초점은 제목 · 사람 시트를 열면 초점이 시트 안(제목)으로 · Tab·Shift+Tab 은 시트 안에서만 돈다 · Escape 로 닫으면 그 칸으로 ·
         「물리기」 한 번이면 숨은 낭독 칸에 「한 번 더」 · 막대 단추 높이 48px 이상 */
      await back('cgate');
      await tapJs('#gt-list .sc-post[data-id="61"]');
      await page.waitForTimeout(1200);
      const head = await page.evaluate(() => document.activeElement && document.activeElement.id);
      await tapJs('#cgate-body .gt-cell[data-seat="71"]');
      await page.waitForTimeout(600);
      const inside = () => page.evaluate(() => !!document.activeElement && document.getElementById('detail-sheet').contains(document.activeElement));
      const trap = [await inside()];
      for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); trap.push(await inside()); }
      for (let i = 0; i < 4; i++) { await page.keyboard.press('Shift+Tab'); trap.push(await inside()); }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
      const backFocus = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), !!document.activeElement && document.activeElement.matches('#cgate-body .gt-cell[data-seat="71"]')]);
      st.gt61 = { my_status: 'applied', my_side: 'guest', my_seat: 79 };
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));
      await page.waitForTimeout(600);
      const l0 = rpcs('gating_seat_leave').length;
      await page.click('#cgate-foot [data-gt="seat-leave"]');
      await page.waitForTimeout(250);
      const said = await page.evaluate(() => [(document.getElementById('sc-live') || {}).textContent || '', document.getElementById('sc-live') && document.getElementById('sc-live').getAttribute('aria-live')]);
      st.gt61 = null;
      await page.evaluate(() => sc.page.cgate.draw({ quiet: true }));   // 다시 그려 두 번째 누름을 거둔다(요청 없이)
      await page.waitForTimeout(600);
      const tall = await page.evaluate(() => Array.from(document.querySelectorAll('#cgate-foot .sc-actbar .btn')).map((b) => Math.round(b.getBoundingClientRect().height)));
      await back('cgate');
      eq([head, trap, backFocus, said, rpcs('gating_seat_leave').length - l0, tall.length > 0 && tall.every((h) => h >= 48)],
        ['cgate-h', Array(11).fill(true), [false, true], ['한 번 더 누르면 물려요', 'polite'], 0, true],
        '🔴 (GT-20 · 시트 초점 가두기) 글 화면을 열면 초점은 제목 · 사람 시트를 열면 초점이 시트 안 · Tab 여섯 · Shift+Tab 넷 모두 시트 안(뒤 화면으로 새지 않는다) · Escape 로 닫으면 그 칸으로 · 「물리기」 한 번이면 숨은 낭독 칸(aria-live polite)에 「한 번 더 누르면 물려요」(요청 0) · 막대 단추 높이 48px 이상',
        [head, trap, backFocus, said, tall]);
    }
    st.gtFilterSet = false;

    await shot(page, 'gating-screen');
    await ctx.close();
});

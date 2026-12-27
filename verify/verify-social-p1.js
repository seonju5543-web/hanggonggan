/* 커뮤니티 화면 검사 — [15] P1 서버 연결  (재설계 R10 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일 — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.
   R10(0014 의 P1 서버 몫)이 새로 연 칸·함수를 화면에 이은 것만 잰다 — 앞 단계 화면의 검사는 그 분야 파일에 그대로 있다
   (팀·대화·과팅·지갑 파일이 부하 없이 110~130초라 150초 선을 넘기지 않게 새 파일로 나눴다).

   보는 것
     [15-1] 팀 — RC-09 역할마다 자리(목록 꼬리표 「디자인 0/1」 · 낭독 「디자인 한 자리 중 0명」 · 다 찬 역할 회색 「기획 다 참」 · 지원 시트에서 꺼짐) ·
            RC-10 진행 칩(지역) · 모집 글 화면 「진행 · 오프라인 · 신촌」 · RC-14 믿을 만한가(같은 학교 · 합격 인증 n · 평균 응답 n시간) · 「지원 6 · 5명 확인」(남에게만) ·
            보낸 지원 「팀장이 봤어요」 · 받은 지원을 열면 team_offer_seen(받은 번호 · 한 번만) ·
            RC-13 내 글 ⋮(고치기 · 마감) → 채운 쓰기 화면(사람이 든 역할은 못 빼고 그 수 아래로 못 줄임 · 값을 바꾸면 「이미 온 지원은 그때 값 그대로예요」 · 진행·지역) → team_post_update ·
            내 모집 「1자리 비었어요 다시 열기」 → 시트 → team_post_reopen · RC-11 거르기 「진행」 칩(mode=in.(…,both)) · RC-15 카드 「찾는 공고」(떼기 · team_card_save p_activity_ids)
     [15-2] 대화 — CH-10 알림 끄기(room_mute · 메뉴 글자 바뀜 · 목록 줄 종 · 회색 알약 · 머리 숫자에서 뺀다) · CH-13 내 말 지우기(10분 · 두 번 · 「지운 말이에요」 · 목록 줄 · 남이 지운 말) ·
            CH-07 읽음 「1」(상대가 읽으면 사라진다) · CH-08 시스템 줄(첫 줄 · 들어옴 · 넷 넘게 이어지면 접기 · 나감) · CH-09 약속(칩 → 시트 → room_plan_set · 카드 · 지우기 두 번)
     [15-3] 과팅 — GT-10 답 기한(막대 「답 기다리는 중 · M.DD HH:MM까지」 · 「끝난 신청」 묶음 · 다시 신청 막대) · GT-13 피하기(칩 · p_avoid · 「M.DD부터」) ·
            GT-11 친구 부르기 링크(만들기 → 공유 주소 #gt-join= · 링크로 열기 → 그 글 「같은 팀으로 앉기」 → gating_join_code_use · 주소에서 지운다 · 못 여는 링크) · GT-16 맺어진 날
     [15-4] 지갑 — W12 다시 생기는 때(하루 안 「n시간 뒤 다시」 · 그 밖 「월요일 0시에 다시」) · W09 초대 시트(코드 · ?invite= 공유 · 최근 30일 n/10명 · 받은 코드 넣기 · 없는 코드) ·
            ?invite= 링크로 연 기기 → 닉네임이 있으면 한 번만 invite_use_code · W13 산 것 칩 · 환불 요청(두 번 · 「환불 요청함」) · W14 충전 시트 환불 줄
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   🔴 돈 — 결제는 꺼진 채다. W13·W14 는 「산 것」 칩·충전 시트를 그리려고 이 페이지 안에서만 socialPayConfigured 를 참으로 덮는다(지갑 파일 [8-1] 과 같은 길).
      order_create · 결제 창 · 환불 API 는 부르지 않는다 — 나가는 요청은 가짜 서버의 order_refund_request(때만 적는다) 하나.
   시작 상태: [3]~[7] 을 마친 학생(FILL.verified·board·gating·chat) — 로그인한 채 켜고 커뮤니티를 연다.

   실행: CHROME_PATH=... node verify/verify-social-p1.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, received, st, rpcs, lastRpc, now, ago, inH, inDays, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — P1 서버 연결', fill: ['verified', 'board', 'gating', 'chat'], minSent: 10 }, async ({ onPort, newPage, settle, tab }) => {
    const { ctx, page } = await newPage(true, { hasTouch: true });
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    const closeIt = async () => { await page.evaluate(() => { if (document.getElementById('detail-sheet').classList.contains('show')) closeSheet(); }); await page.waitForTimeout(350); };
    const txt = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
    const live = async () => { await page.waitForTimeout(120); return page.evaluate(() => (document.getElementById('sc-live') || {}).textContent || ''); };
    const toastText = () => page.evaluate(() => ((document.getElementById('toast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    const menuRows = () => page.$$eval('#detail-sheet .sc-menu-item', (els) => els.map((e) => e.textContent.trim()));
    /* 공유 창 — 헤드리스 크롬엔 없다. 받은 것만 적어 두는 가짜(주소 · 링크가 어디로 가는지 잰다) */
    const stubShare = () => page.evaluate(() => { window.__shared = []; navigator.share = async (d) => { window.__shared.push(d); }; });
    const offer = (o) => Object.assign({ activity_title: null, message: null, created_at: now, held_tokens: 0, held_free: false, other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null,
      other_intro: null, other_wins: 0, role: null, ended_by: null, reason: null, answered_at: null, seen: false, left_at: null, hold_id: null }, o);

    /* ═══════════ [15-1] 팀 ═══════════ */
    console.log('\n[15-1] 팀 — 역할마다 자리 · 진행 · 믿을 만한가 · 봤어요 · 고치기 · 다시 열기 · 찾는 공고 (RC-09 · 10 · 11 · 13 · 14 · 15)');
    st.t31 = { school: '한국외국어대학교', roles: ['디자인', '기획'], need: 3, joined: 2, mode: 'offline', area: '신촌',
      seats: [{ role: '디자인', need: 1, joined: 0 }, { role: '기획', need: 2, joined: 2 }], author_wins: 2, reply_hours: 3, apply_n: 6, seen_n: 5 };
    await tab(page, '팀 모집');
    await page.evaluate(() => { tm.sub = 'posts'; tm.posts = null; tm.at = {}; return tmRender(); });
    await page.waitForTimeout(900);
    {
      const row = await page.evaluate(() => { const r = document.querySelector('#tm-body .sc-post[data-id="31"]');
        return r ? [[...r.querySelectorAll('.tm-seat')].map((t) => [t.classList.contains('full'), ((t.querySelector('[aria-hidden="true"]') || t).textContent || '').replace(/\s+/g, ' ').trim(), ((t.querySelector('.sr-only') || {}).textContent || '')]),
          ((r.querySelector('.tm-row-roles .tm-mode') || {}).textContent || ''), [...r.querySelectorAll('.tm-row-roles .sc-tag.best')].map((t) => t.textContent), !!r.querySelector('.sc-tag.need'),
          (() => { const f = r.querySelector('.tm-seat.full'); return f ? [getComputedStyle(f).color !== getComputedStyle(r.querySelector('.tm-seat:not(.full)')).color] : null; })()] : null; });
      eq(row, [[[false, '디자인 0/1', '디자인 한 자리 중 0명'], [true, '기획 다 참', '']], '신촌', ['같은 학교'], false, [true]],
        '🔴 (R10 · RC-09 · RC-10 · RC-14) 목록 줄 — 역할마다 자리 꼬리표 「디자인 0/1」(낭독 「디자인 한 자리 중 0명」) · 다 찬 역할은 다른 색 「기획 다 참」 · 「n명 찾는 중」 대신 · 진행 칩은 지역 「신촌」 · 같은 학교 글이면 「같은 학교」', row);
    }
    await page.click('#tm-body .sc-post[data-id="31"]');
    await page.waitForTimeout(900);
    {
      const post = await page.evaluate(() => [currentScreen, [...document.querySelectorAll('#cteam-body .tm-trust .sc-tag')].map((t) => t.textContent),
        [...document.querySelectorAll('#cteam-body .tm-kv > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]).filter(([k]) => k === '찾는 역할' || k === '진행'),
        ((document.querySelector('#cteam-body .tm-apply-n') || {}).textContent || '')]);
      eq(post, ['cteam', ['같은 학교', '합격 인증 2', '평균 응답 3시간'], [['찾는 역할', '디자인 0/1 · 기획 다 참'], ['진행', '오프라인 · 신촌']], '지원 6 · 5명 확인'],
        '🔴 (R10 · RC-14 · RC-09 · RC-10) 모집 글 화면 — 글쓴이 줄 밑 칩 「같은 학교 · 합격 인증 2 · 평균 응답 3시간」 · 찾는 역할 「디자인 0/1 · 기획 다 참」 · 진행 「오프라인 · 신촌」 · 본문 밑 「지원 6 · 5명 확인」(남이 볼 때 · 서버가 셋부터 준다)', post);
      /* 지원 시트 — 다 찬 역할은 꺼진 칩 「기획 다 참」(누르면 고르지 않고 「기획 자리는 다 찼어요」) · 남은 역할 하나면 골라 둔 채 */
      await page.click('#cteam-foot [data-tm="apply"]');
      await page.waitForTimeout(450);
      const chips = await page.$$eval('#tm-arole .chip', (c) => c.map((x) => [x.textContent.trim(), x.getAttribute('aria-disabled'), x.classList.contains('active')]));
      await page.click('#tm-arole .chip[data-v="기획"]', { force: true });
      const said = await live();
      const still = await page.$$eval('#tm-arole .chip.active', (c) => c.map((x) => x.dataset.v));
      await closeIt();
      eq([chips, said, still, rpcs('team_apply').length], [[['디자인', null, true], ['기획 다 참', 'true', false]], '기획 자리는 다 찼어요', ['디자인'], 0],
        '🔴 (R10 · RC-09) 지원 시트 — 다 찬 역할은 꺼진 칩 「기획 다 참」(눌러도 고르지 않고 낭독기 「기획 자리는 다 찼어요」) · 남은 역할 하나(디자인)는 골라 둔 채 · 요청 0', [chips, said, still]);
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
    }
    {
      /* (RC-11) 거르기 「진행」 — 온라인·오프라인 칩 · 「오프라인」이면 mode=in.(offline,both)(「둘 다」 글도 함께) */
      await page.click('#tm-find-btn');
      await page.waitForTimeout(400);
      const fm = await page.$$eval('#tm-fmodes .chip', (c) => c.map((x) => x.textContent.trim()));
      await page.click('#tm-fmodes .chip[data-v="offline"]');
      await page.click('#detail-sheet [data-tm="f-apply"]');
      await page.waitForTimeout(900);
      const q = (received.filter((x) => x.path === '/rest/v1/team_posts_v' && /(?:^|&)limit=60(?:&|$)/.test(x.query)).pop() || {}).query || '';
      const chip = await page.$$eval('#tm-factive .tm-foff', (b) => b.map((x) => x.textContent.trim()));
      eq([fm, /(?:^|&)mode=in\.\(offline,both\)(?:&|$)/.test(q), chip], [['온라인', '오프라인'], true, ['오프라인 ×']],
        '🔴 (R10 · RC-11) 거르기 「진행」 칩 둘(온라인 · 오프라인) · 오프라인을 켜면 mode=in.(offline,both)(둘 다 하는 글도 함께) · 칩 줄 밑 「오프라인 ×」', [fm, q, chip]);
      if (await page.$('#tm-factive .tm-foff')) await page.click('#tm-factive .tm-foff');
      await page.waitForTimeout(700);
    }
    {
      /* (RC-14 · RC-13) 「내 모집」 — 내 팀: 받은 지원을 열면 그 번호들을 「봤다」로(한 번만) · 마감했는데 빈자리 「1자리 비었어요 다시 열기」 / 내 지원: 팀장이 본 지원에 「팀장이 봤어요」 */
      st.teamExtra = [
        { id: 33, nickname: '가람', school: '한국외국어대학교', activity_id: null, activity_title: null, title: '앱 만들 팀원', body: '앱 공모전 나가요', roles: ['개발', '디자인'], need: 4, joined: 2,
          same_school: false, price: 2, status: 'open', created_at: now, expires_at: inDays(9), mine: true, my_offer: null, room_id: null, waiting: 0,
          mode: 'online', area: null, seats: [{ role: '개발', need: 3, joined: 2 }, { role: '디자인', need: 1, joined: 0 }], author_wins: 0, reply_hours: null, apply_n: null, seen_n: null },
        { id: 34, nickname: '가람', school: '한국외국어대학교', activity_id: null, activity_title: null, title: '지난 공모전 팀', body: '공모전 끝났어요', roles: ['기획'], need: 3, joined: 2,
          same_school: false, price: 0, status: 'closed', created_at: now, expires_at: inDays(-2), mine: true, my_offer: null, room_id: null, waiting: 0,
          mode: null, area: null, seats: [{ role: '기획', need: 3, joined: 2 }], author_wins: 0, reply_hours: null, apply_n: null, seen_n: null },
      ];
      st.offers = [
        offer({ id: 91, kind: 'apply', post_id: 33, post_title: '앱 만들 팀원', status: 'waiting', expires_at: inH(30), incoming: true, other_nickname: '하람', role: '디자인', message: '디자인 맡을게요' }),
        offer({ id: 92, kind: 'apply', post_id: 33, post_title: '앱 만들 팀원', status: 'waiting', expires_at: inH(20), incoming: true, other_nickname: '보람', role: '개발' }),
        offer({ id: 82, kind: 'apply', post_id: 31, post_title: '디자이너 구해요', status: 'waiting', expires_at: inH(40), incoming: false, other_nickname: '나래', held_tokens: 3, seen: true, role: '디자인', hold_id: 7 }),
        offer({ id: 83, kind: 'apply', post_id: 38, post_title: '영상 편집자 구해요', status: 'waiting', expires_at: inH(50), incoming: false, other_nickname: '소이', seen: false }),
      ];
      await page.evaluate(() => { tm.offers = null; tm.posts = null; tm.at = {}; return tmRender(); });
      await page.waitForTimeout(700);
      const s0 = rpcs('team_offer_seen').length;
      await page.click('.sc-slot [data-tm="mine"]');
      await page.waitForTimeout(1000);
      const mine = await page.evaluate(() => { const g = [...document.querySelectorAll('#tm-mpane .tm-mcard')].find((c) => (c.querySelector('.sc-post-title') || {}).textContent === '지난 공모전 팀');
        const gap = g && g.querySelector('.tm-gap');
        return [gap ? [gap.firstChild.textContent.trim(), (gap.querySelector('[data-tm="reopen"]') || {}).textContent || ''] : null]; });
      const seen1 = rpcs('team_offer_seen').slice(s0).map((r) => (r.body.p_ids || []).slice().sort());
      await page.click('#tm-mtab-apply');
      await page.waitForTimeout(500);
      const sent = await page.evaluate(() => [...document.querySelectorAll('#tm-mpane .tm-offer')].map((o) => [o.dataset.offer, ((o.querySelector('.tm-seen') || {}).textContent || '')]));
      await page.click('#tm-mtab-team');
      await page.waitForTimeout(500);
      const seen2 = rpcs('team_offer_seen').length - s0;
      eq([mine, seen1, sent, seen2], [[['1자리 비었어요', '다시 열기']], [[91, 92]], [['82', '팀장이 봤어요'], ['83', '']], 1],
        '🔴 (R10 · RC-13 · RC-14) 「내 모집」 — 마감했는데 빈자리가 있는 내 글 카드에 「1자리 비었어요 다시 열기」 · 받은 지원을 펼친 채 그리면 그 번호들(91 · 92)을 한 번 「봤다」로(탭을 오가도 다시 보내지 않는다) · 내 지원 탭에서 팀장이 본 지원에만 「팀장이 봤어요」',
        [mine, seen1, sent, seen2]);
      /* 「다시 열기」 → 시트(마감 칩 「3일 · 7일 · 14일」 · 기본 7일 — 붙은 공고가 없다) → team_post_reopen {p_id, p_days} · 다시 그리면 그 카드는 「모집 중」(빈자리 줄 없음) */
      const g34 = await page.evaluate(() => { const g = [...document.querySelectorAll('#tm-mpane .tm-mcard')].find((c) => (c.querySelector('.sc-post-title') || {}).textContent === '지난 공모전 팀'); return !!g; });
      if (g34) await page.click('#tm-mpane .tm-gap [data-tm="reopen"]');
      await page.waitForTimeout(450);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), [...document.querySelectorAll('#tm-rdays .chip')].map((c) => c.textContent.trim() + (c.classList.contains('active') ? '*' : '')),
        ((document.querySelector('#detail-sheet [data-tm="reopen-go"]') || {}).textContent || '').trim()]);
      await page.click('#detail-sheet [data-tm="reopen-go"]');
      await page.waitForTimeout(1100);
      const after = await page.evaluate(() => { const g = [...document.querySelectorAll('#tm-mpane .tm-mcard')].find((c) => (c.querySelector('.sc-post-title') || {}).textContent === '지난 공모전 팀');
        return g ? [((g.querySelector('.tm-row-top .sc-tag') || {}).textContent || ''), !!g.querySelector('.tm-gap')] : null; });
      eq([sheet, (lastRpc('team_post_reopen') || {}).body, after, await toastText()], [['다시 열기', ['3일', '7일*', '14일'], '다시 열기'], { p_id: 34, p_days: 7 }, ['모집 중', false], '다시 열었어요'],
        '🔴 (R10 · RC-13) 「다시 열기」 → 작은 시트(마감 칩 · 공고가 없으면 기본 7일) → team_post_reopen {p_id: 34, p_days: 7} · 알림 「다시 열었어요」 · 그 카드는 「모집 중」(빈자리 줄이 사라진다)', [sheet, after]);
    }
    {
      /* (RC-13) 내 글 ⋮ — 「고치기」 · 「마감」(빨강) → 고치기 = 같은 쓰기 틀을 그 글로 채워 연다(제목 「모집 글 고치기」 · 머리 단추 「고치기」 · 마감 칩 없음) */
      await page.click('#tm-mpane [data-tm="open"][data-id="33"]');
      await page.waitForTimeout(900);
      /* 앞서 연 새 글 쓰기 화면(역할 안 고름)이 문서에 남아 있어도 고치기 화면은 그 글의 역할로 「역할마다 몇 명」을 그린다(사진 64 — 남은 칩을 읽어 줄이 비었다) */
      await page.evaluate(() => tmCompose());
      await page.waitForTimeout(500);
      await page.click('#screen-cwrite .sub-back');
      await page.waitForTimeout(500);
      await page.click('#cteam-acts [data-tm="my-menu"]');
      await page.waitForTimeout(350);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => [x.textContent.trim(), x.classList.contains('danger')]));
      await page.click('#detail-sheet .sc-menu-item[data-tm="edit"]');
      await page.waitForTimeout(600);
      const needRows = () => page.evaluate(() => [...document.querySelectorAll('#tm-needs-row .tm-need-row')].map((r) => [r.querySelector('.tm-need-role').textContent, r.querySelector('.tm-need-n').textContent, r.querySelector('[data-d="-1"]').getAttribute('aria-disabled')]));
      const form = await page.evaluate(() => [currentScreen, document.getElementById('cwrite-h') ? document.getElementById('cwrite-h').textContent : '', (document.getElementById('sc-write-go') || {}).textContent,
        (document.getElementById('tm-title') || {}).value, (document.getElementById('tm-body-in') || {}).value, [...document.querySelectorAll('#tm-roles .chip.active')].map((c) => c.dataset.v),
        !!document.getElementById('tm-days-row'), [...document.querySelectorAll('#tm-mode .chip')].map((c) => c.textContent + (c.classList.contains('active') ? '*' : '')), document.getElementById('tm-area-row').hidden]);
      const rows0 = await needRows();
      /* 개발은 둘이 들었다 — − 두 번이면 3 → 2 에서 멈추고(「들어온 사람보다 줄일 수 없어요」) · 칩을 꺼도 빠지지 않는다(사람이 든 역할) */
      await page.click('#tm-needs-row [data-tm="need-step"][data-role="개발"][data-d="-1"]');
      await page.click('#tm-needs-row [data-tm="need-step"][data-role="개발"][data-d="-1"]', { force: true });
      const floor = [await needRows(), await live()];
      await page.click('#tm-roles .chip[data-v="개발"]');
      await page.waitForTimeout(150);
      const kept = await page.$$eval('#tm-roles .chip.active', (c) => c.map((x) => x.dataset.v));
      eq([items, form, rows0, floor, kept],
        [[['고치기', false], ['마감', true], ['닫기', false]], ['cwrite', '모집 글 고치기', '고치기', '앱 만들 팀원', '앱 공모전 나가요', ['디자인', '개발'], false, ['온라인*', '오프라인', '둘 다'], true],
          [['디자인', '1명', 'true'], ['개발', '3명', null]], [[['디자인', '1명', 'true'], ['개발', '2명', 'true']], '들어온 사람보다 줄일 수 없어요'], ['디자인', '개발']],
        '🔴 (R10 · RC-13) 내 글 ⋮ 「고치기 · 마감(빨강) · 닫기」 → 「모집 글 고치기」(제목·본문·역할·역할마다 몇 명·진행이 채워진 채 · 줄은 칩 차례 · 앞서 연 새 글 쓰기 화면이 남아 있어도 · 마감 칩 없음 — 다시 열기가 정한다) · 둘이 든 개발은 − 가 2명에서 멈추고 낭독기 「들어온 사람보다 줄일 수 없어요」 · 칩을 꺼도 빠지지 않는다',
        [items, form, rows0, floor, kept]);
      /* 값을 바꾸면 값 칩 밑 「이미 온 지원은 그때 값 그대로예요」 · 되돌리면 숨는다 · 진행 「오프라인」이면 지역 칸 · 고치기 → team_post_update(정해진 칸만) */
      await page.click('#tm-price .chip[data-v="5"]');
      await page.waitForTimeout(150);
      const was1 = await page.evaluate(() => [!document.getElementById('tm-price-was').hidden, document.getElementById('tm-price-was').textContent]);
      await page.click('#tm-price .chip[data-v="2"]');
      await page.waitForTimeout(150);
      const was2 = await page.evaluate(() => document.getElementById('tm-price-was').hidden);
      await page.click('#tm-mode .chip[data-v="offline"]');
      await page.waitForTimeout(150);
      const areaOn = await page.evaluate(() => !document.getElementById('tm-area-row').hidden);
      await page.fill('#tm-area', '홍대');
      await page.fill('#tm-title', '앱 만들 팀원 구해요');
      const u0 = rpcs('team_post_update').length;
      await page.click('#sc-write-go');
      await page.waitForTimeout(1200);
      const back = await page.evaluate(() => [currentScreen, ((document.querySelector('#cteam-body .sc-page-title') || {}).textContent || ''),
        [...document.querySelectorAll('#cteam-body .tm-kv > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]).filter(([k]) => k === '찾는 역할' || k === '진행')]);
      eq([was1, was2, areaOn, rpcs('team_post_update').length - u0, (lastRpc('team_post_update') || {}).body, back, await toastText()],
        [[true, '이미 온 지원은 그때 값 그대로예요'], true, true, 1,
          { p_id: 33, p_title: '앱 만들 팀원 구해요', p_body: '앱 공모전 나가요', p_roles: ['디자인', '개발'], p_needs: [1, 2], p_mode: 'offline', p_area: '홍대', p_same_school: false, p_price: 2, p_activity_id: null, p_activity_title: null },
          ['cteam', '앱 만들 팀원 구해요', [['찾는 역할', '디자인 0/1 · 개발 다 참'], ['진행', '오프라인 · 홍대']]], '모집 글을 고쳤어요'],
        '🔴 (R10 · RC-13) 값을 바꾸면 「이미 온 지원은 그때 값 그대로예요」(되돌리면 숨는다) · 오프라인이면 지역 칸 · 「고치기」 한 번에 team_post_update(번호 · 제목 · 본문 · 역할 · 역할마다 몇 명 · 진행 · 지역 · 대상 · 값 · 공고 — 마감 날은 안 보낸다) → 그 글 화면이 새 값으로',
        [was1, was2, areaOn, back]);
      await page.click('#screen-cteam .sub-back');
      await page.waitForTimeout(500);
      if (await page.evaluate(() => currentScreen === 'cmine')) { await page.click('#screen-cmine .sub-back'); await page.waitForTimeout(500); }
      st.teamExtra = null; st.offers = null;
    }
    {
      /* (RC-15) 카드 「찾는 공고」 — 「공고 고르기 ›」 → 고르기 시트(모집 글 쓰기와 같은 시트) → 칩 「제목 ✕」 · ✕ 로 떼면 낭독기 「공고를 뗐어요」 · 저장 → team_card_save p_activity_ids */
      await page.evaluate(() => { if (typeof loadActivities === 'function') return loadActivities(); });
      await page.evaluate(() => tmCardEdit());
      await page.waitForTimeout(700);
      const head = await page.evaluate(() => [currentScreen, ((document.getElementById('tm-cref-l') || {}).textContent || ''), !!document.querySelector('#tm-cref-row [data-tm="cref-pick"]'), document.querySelectorAll('#tm-cref-row .tm-ref-chip').length]);
      await page.click('#tm-cref-row [data-tm="cref-pick"]');
      await page.waitForTimeout(700);
      const pick = await page.evaluate(() => { const r = document.querySelector('#tm-pk-list .tm-pk-row'); if (!r) return null; const n = tmActivityOf(r.dataset.url); return n ? { id: String(n.id || n.url), title: tmActName(n) } : null; });
      if (await page.$('#tm-pk-list .tm-pk-row')) await page.click('#tm-pk-list .tm-pk-row');
      await page.waitForTimeout(400);
      const chip = await page.evaluate(() => [[...document.querySelectorAll('#tm-cref-row .tm-ref-chip .tm-ref-name')].map((e) => e.textContent), !!document.activeElement && document.activeElement.matches('#tm-cref-row [data-tm="cref-x"]'),
        !!document.querySelector('#tm-cref-row [data-tm="cref-pick"]')]);
      await page.click('#tm-cref-row [data-tm="cref-x"]');
      const dropped = [await page.evaluate(() => document.querySelectorAll('#tm-cref-row .tm-ref-chip').length), await live()];
      await page.click('#tm-cref-row [data-tm="cref-pick"]');
      await page.waitForTimeout(700);
      if (await page.$('#tm-pk-list .tm-pk-row')) await page.click('#tm-pk-list .tm-pk-row');
      await page.waitForTimeout(400);
      await page.click('#tm-croles .chip[data-v="디자인"]').catch(() => {});
      const c0 = rpcs('team_card_save').length;
      await page.click('#sc-write-go');
      await page.waitForTimeout(1000);
      eq([head, !!pick, chip, dropped, rpcs('team_card_save').length - c0, ((lastRpc('team_card_save') || {}).body || {}).p_activity_ids],
        [['cwrite', '찾는 공고', true, 0], true, [[pick && pick.title], true, true], [0, '공고를 뗐어요'], 1, [pick && pick.id]],
        '🔴 (R10 · RC-15) 카드 쓰기 「찾는 공고」 — 「공고 고르기 ›」 → 고르기 시트 → 칩 「제목 ✕」(초점은 ✕ · 다섯이 안 되면 「공고 고르기」 그대로) · ✕ 로 떼면 낭독기 「공고를 뗐어요」 · 저장 한 번에 team_card_save p_activity_ids(고른 공고 번호)',
        [head, pick, chip, dropped]);
      if (await page.evaluate(() => currentScreen === 'cwrite')) { await page.click('#screen-cwrite .sub-back'); await page.waitForTimeout(400); }
    }
    st.t31 = null;

    /* ═══════════ [15-2] 대화 ═══════════ */
    console.log('\n[15-2] 대화 — 알림 끄기 · 지우기 · 읽음 1 · 시스템 줄 · 약속 (CH-07 · 08 · 09 · 10 · 13)');
    const openRooms = async () => { await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-chat').click(); }); await page.waitForTimeout(800); };
    const openRoom = async (id) => { await page.click(`#crooms-body .sc-room-row[data-room="${id}"]`); await page.waitForTimeout(1000); };
    const backRoom = async () => { await page.click('#screen-croom .sub-back'); await page.waitForTimeout(600); };
    /* 곁가지(방 사람 · 약속 · 지운 말)를 지금 묻게 한다 — 8초 창을 기다리지 않는다(SC_ROOM_SIDE_MS) */
    const pollNow = async () => { await page.evaluate(async () => { if (sc.room) sc.room.sideAt = 0; await scRoomPollOnce(); }); await page.waitForTimeout(300); };
    st.read41 = false;   // 방 41 에 안 읽은 말 1(머리 숫자 · 알림 끈 방의 알약)
    await openRooms();
    {
      /* (CH-10) 방 메뉴 「알림 끄기」 → room_mute {p_room, p_on: true} · 알림 「알림을 껐어요」 · 메뉴 글자는 「알림 켜기」로(초점도 그 단추) · 목록 줄 이름 옆 종 빗금(낭독 「알림 끔」) ·
         안 읽은 알약은 채우지 않은 회색 · 머리줄 대화 숫자에서 뺀다 · 다시 누르면 p_on: false */
      const n0 = await page.evaluate(() => (document.getElementById('sc-chat-n') || {}).textContent || '');
      await openRoom(41);
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      await page.click('#detail-sheet [data-sc="room-mute"]');
      await page.waitForTimeout(800);
      const m1 = [(lastRpc('room_mute') || {}).body, await toastText(), await page.evaluate(() => [((document.querySelector('#detail-sheet [data-sc="room-mute"]') || {}).textContent || '').trim(),
        !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="room-mute"]')])];
      await closeIt();
      await backRoom();
      st.read41 = false;   // 그새 새 말이 왔다(읽은 방에 다시 안 읽은 말 1) — 목록을 새로 받는다
      await page.evaluate(() => scDrawRooms({ quiet: true }));
      await page.waitForTimeout(600);
      const row = await page.evaluate(() => { const r = document.querySelector('#crooms-body .sc-room-row[data-room="41"]'), u = r && r.querySelector('.sc-room-unread');
        return r ? [((r.querySelector('.sc-room-mute .sr-only') || {}).textContent || ''), !!u && u.classList.contains('muted'), u ? getComputedStyle(u).backgroundColor : null,
          (document.getElementById('sc-chat-n') || {}).hidden !== false || !(document.getElementById('sc-chat-n') || {}).textContent] : null; });
      eq([n0, m1, row], ['1', [{ p_room: 41, p_on: true }, '알림을 껐어요', ['알림 켜기', true]], [', 알림 끔', true, 'rgba(0, 0, 0, 0)', true]],
        '🔴 (R10 · CH-10) 방 메뉴 「알림 끄기」 → room_mute {p_room: 41, p_on: true} · 「알림을 껐어요」 · 메뉴 글자는 「알림 켜기」(초점 그대로) · 목록 줄 종 빗금(낭독 「, 알림 끔」) · 안 읽은 알약은 채우지 않은 꼴 · 머리 대화 숫자에서 뺀다(1 → 없음)', [n0, m1, row]);
      await openRoom(41);
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      await page.click('#detail-sheet [data-sc="room-mute"]');
      await page.waitForTimeout(700);
      eq([(lastRpc('room_mute') || {}).body, await page.evaluate(() => ((document.querySelector('#detail-sheet [data-sc="room-mute"]') || {}).textContent || '').trim())], [{ p_room: 41, p_on: false }, '알림 끄기'],
        '… 「알림 켜기」 → p_on: false · 글자는 다시 「알림 끄기」');
      await closeIt();
    }
    {
      /* (CH-13) 방금 보낸 내 말(52) — 말 메뉴 「지우기」(빨강) · 첫 누름은 글자만 「한 번 더 누르면 모두에게서 지워요」(요청 0) · 둘째에 room_message_delete {p_id} →
         그 자리 「지운 말이에요」(초점은 그 말) · 목록 줄도(마지막 말이었다). 남이 지운 말(51)은 다음 확인 때 「지운 말이에요」 · 그 말 메뉴엔 복사가 없다 */
      await page.click('#sc-msgs .sc-msg.me[data-msg="52"]', { button: 'right' });
      await page.waitForTimeout(400);
      const items = await page.$$eval('#detail-sheet .sc-menu-item', (b) => b.map((x) => [x.textContent.trim(), x.classList.contains('danger')]));
      const d0 = rpcs('room_message_delete').length;
      await page.click('#detail-sheet .sc-menu-item[data-sc="msg-del"]');
      await page.waitForTimeout(250);
      const arm = [await page.$eval('#detail-sheet .sc-menu-item[data-sc="msg-del"]', (b) => b.textContent.trim()), rpcs('room_message_delete').length - d0];
      await page.click('#detail-sheet .sc-menu-item[data-sc="msg-del"]');
      await page.waitForTimeout(900);
      const gone = await page.evaluate(() => { const m = document.querySelector('#sc-msgs .sc-msg[data-msg="52"]'), b = m && m.querySelector('.sc-msg-body');
        return [b ? b.textContent : null, !!b && b.classList.contains('deleted'), document.activeElement === m]; });
      eq([items, arm, rpcs('room_message_delete').length - d0, (lastRpc('room_message_delete') || {}).body, gone, await toastText()],
        [[['복사', false], ['지우기', true], ['닫기', false]], ['한 번 더 누르면 모두에게서 지워요', 0], 1, { p_id: 52 }, ['지운 말이에요', true, true], '말을 지웠어요'],
        '🔴 (R10 · CH-13) 방금 보낸 내 말 — 메뉴 「복사 · 지우기(빨강)」 · 지우기는 두 번(첫 누름은 글자만 · 요청 0) · 둘째에 room_message_delete {p_id: 52} → 그 자리 「지운 말이에요」(초점은 그 말) · 알림 「말을 지웠어요」', [items, arm, gone]);
      st.delMsg[51] = true;
      await pollNow();
      await page.click('#sc-msgs .sc-msg[data-msg="51"]', { button: 'right' });
      await page.waitForTimeout(400);
      const other = [await txt('#sc-msgs .sc-msg[data-msg="51"] .sc-msg-body'), await menuRows(), await txt('#detail-sheet .sc-msg-quote p')];
      await closeIt();
      await page.click('#sc-msgs .sc-msg[data-msg="52"]', { button: 'right' });
      await page.waitForTimeout(300);
      const mineGone = await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'));
      await closeIt();
      await backRoom();
      eq([other, mineGone, await txt('#crooms-body .sc-room-row[data-room="41"] .sc-room-last')], [['지운 말이에요', ['신고', '닫기'], '지운 말이에요'], false, ', 나: 지운 말이에요'],
        '🔴 (R10 · CH-13) 남이 지운 말은 다음 확인 때 그 자리 「지운 말이에요」(받아 둔 말 가운데 지운 것을 묻는다 · deleted=is.true) · 그 말 메뉴엔 「신고」만(인용도 「지운 말이에요」) · 지운 내 말은 메뉴가 없다 · 목록 줄 「나: 지운 말이에요」', [other, mineGone]);
      st.delMsg = {};
    }
    {
      /* (CH-07) 읽음 「1」 — 내 말마다 아직 안 읽은 다른 사람 수(속성 data-unread · 글자를 갈지 않는다) · 상대의 읽은 자리가 그 말에 닿으면 사라진다 */
      const ROW = (no, nickname, extra) => Object.assign({ no, nickname, school: '한국대학교', side: null, me: false, gone: false, last_read_id: 0, joined_at: ago(60 * 24 * 3), left_at: null, blocked_by_me: false }, extra);
      st.members[41] = [ROW(1, '나래', { last_read_id: 51 }), ROW(2, '가람', { me: true, school: '한국외국어대학교', last_read_id: 52 })];
      await openRoom(41);
      const one = await page.evaluate(() => { const m = document.querySelector('#sc-msgs .sc-msg.me[data-msg="52"]'); return m ? [m.getAttribute('data-unread'), getComputedStyle(m, '::before').content] : null; });
      st.members[41] = [ROW(1, '나래', { last_read_id: 52 }), ROW(2, '가람', { me: true, school: '한국외국어대학교', last_read_id: 52 })];
      await pollNow();
      const zero = await page.evaluate(() => { const m = document.querySelector('#sc-msgs .sc-msg.me[data-msg="52"]'); return m ? m.getAttribute('data-unread') : 'none'; });
      eq([one, zero], [['1', '"1" / ""'], null], '🔴 (R10 · CH-07) 상대가 아직 안 읽은 내 말 옆 「1」(속성으로 — CSS 가 그린다 · 말 글자를 갈면 role=log 가 다시 읽는다 · (R11) 맨 숫자는 낭독기에 안 읽히게 대체 글자 빈 글자 — 읽히는 글자는 [16-3]) · 상대의 읽은 자리가 닿으면 다음 확인 때 사라진다', [one, zero]);
      /* (CH-08) 시스템 줄 — 처음 말까지 받은 방은 첫 줄 「팀 지원이 수락됐어요」(그 날 알약 밑) · 방이 생기고 1분 뒤 들어온 사람 「○○ 님이 들어왔어요」 ·
         넷 넘게 이어지면 첫 줄 + 「외 n」(펼치면 나머지) · 나간 사람 「○○ 님이 나갔어요」 */
      st.roomCreated[41] = ago(300);
      st.members[41] = [ROW(1, '나래', { last_read_id: 52, joined_at: ago(300) }), ROW(2, '가람', { me: true, school: '한국외국어대학교', last_read_id: 52, joined_at: ago(300) }),
        ROW(3, '바다', { joined_at: ago(240) }), ROW(4, '이든', { joined_at: ago(239) }), ROW(5, '하늘', { joined_at: ago(238) }), ROW(6, '소이', { joined_at: ago(237) }),
        ROW(7, '보람', { joined_at: ago(200), left_at: ago(100), gone: true })];
      await backRoom();
      await page.evaluate(() => scDrawRooms({ quiet: true }));   // 방이 생긴 때는 목록 줄(rooms_v.created_at)에서 온다
      await page.waitForTimeout(600);
      await openRoom(41);
      const sys = await page.evaluate(() => [...document.querySelectorAll('#sc-msgs > .sc-sys')].map((e) => { const d = e.querySelector('details');
        return d ? ['fold', d.querySelector('summary').textContent, [...d.querySelectorAll('p')].map((p) => p.textContent)] : e.textContent; }));
      eq(sys, ['팀 지원이 수락됐어요', ['fold', '바다 님이 들어왔어요 외 4', ['이든 님이 들어왔어요', '하늘 님이 들어왔어요', '소이 님이 들어왔어요', '보람 님이 들어왔어요']], '보람 님이 나갔어요'],
        '🔴 (R10 · CH-08) 말 흐름의 시스템 줄 — 첫 줄 「팀 지원이 수락됐어요」(처음 말까지 받았을 때만) · 방이 생긴 뒤 1분 넘어 들어온 사람 「○○ 님이 들어왔어요」(같이 만든 사람은 없음) · 넷 넘게 이어지면 첫 줄 + 「외 n」(펼치면 나머지) · 나간 사람 「○○ 님이 나갔어요」', sys);
      st.members = {}; st.roomCreated = {};
    }
    {
      /* (CH-09) 약속 — 머리 띠의 칩 「약속 정하기」 → 시트(날짜 칩 열나흘 · 기본 내일 · 시각 기본 오후 7:00 · 장소 선택) · 장소에 연락처면 칸 밑 까닭(요청 0) · 지난 때면 까닭(요청 0) ·
         「정하기」 → room_plan_set {p_room, p_at, p_place} → 칩 「12월 24일(목) 오후 7:00 · 회기역」 · 말 흐름에 약속 카드(「보기」) → 칩 → 「약속」 시트 「바꾸기 · 지우기」 · 지우기 두 번 → room_plan_cancel → 칩 「약속 정하기」 · 「약속을 지웠어요」 줄 */
      /* 🔴 (R10 검토) 약속 때는 한국 시간 — 폰 시간대가 달라도(여기서는 이 페이지만 미국 서부 시간으로 바꿔 본다) 날짜 칩 「오늘 · 내일」 · 시각 · 칩 글자가 한국 기준이고
         보내는 때(p_at)도 그 한국 시각이다(기기 시각으로 고르면 같은 방 사람끼리 다른 때를 본다 · 만나는 곳은 한국) */
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTimezoneOverride', { timezoneId: 'America/Los_Angeles' });
      await backRoom();
      await openRoom(41);
      const chip0 = await page.evaluate(() => { const c = document.querySelector('#croom-plan .sc-plan-chip'), o = document.getElementById('croom-origin');
        return c ? [c.textContent.trim(), c.classList.contains('none'), !!c.closest('.sub-header-stick') && !!(o.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)] : null; });
      await page.click('#croom-plan .sc-plan-chip');
      await page.waitForTimeout(450);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), document.querySelectorAll('#sc-pday .chip').length,
        ((document.querySelector('#sc-pday .chip.active') || {}).textContent || '').trim(), (document.getElementById('sc-ptime') || {}).value, (document.getElementById('sc-pplace') || {}).value]);
      const p0 = rpcs('room_plan_set').length;
      await page.fill('#sc-pplace', '010-1234-5678');
      await page.click('#detail-sheet [data-sc="plan-save"]');
      await page.waitForTimeout(250);
      const contact = await page.evaluate(() => [!document.getElementById('sc-pplace-err').hidden, document.getElementById('sc-pplace-err').textContent, document.activeElement && document.activeElement.id]);
      await page.fill('#sc-pplace', '');
      await page.click('#sc-pday .chip:first-child');
      await page.fill('#sc-ptime', '00:00');
      await page.click('#detail-sheet [data-sc="plan-save"]');
      await page.waitForTimeout(250);
      const past = await page.evaluate(() => [!document.getElementById('sc-perr').hidden, document.getElementById('sc-perr').textContent]);
      await page.click('#sc-pday .chip:nth-child(2)');
      await page.fill('#sc-ptime', '19:00');
      await page.fill('#sc-pplace', '회기역');
      await page.click('#detail-sheet [data-sc="plan-save"]');
      await page.waitForTimeout(1100);
      /* 기대값은 한국 시각으로 센다 — 한국 날짜의 내일 19:00(KST) = UTC 10:00 · 이 페이지가 정말 한국 시간대가 아닌지도(getTimezoneOffset ≠ −540) 같이 잰다 */
      const want = await page.evaluate(() => { const K = ['일', '월', '화', '수', '목', '금', '토'], H = 9 * 3600000, k = new Date(Date.now() + H);
        const t = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1, 19, 0, 0) - H, d = new Date(t + H);
        return [new Date(t).toISOString(), `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${K[d.getUTCDay()]}) 오후 7:00 · 회기역`, `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${K[d.getUTCDay()]}요일 오후 7:00 · 회기역`,
          new Date().getTimezoneOffset() !== -540 && new Date().getTimezoneOffset() !== 0]; });
      const set = await page.evaluate(() => [((document.querySelector('#croom-plan .sc-plan-chip') || {}).textContent || '').replace(/^약속, /, '').replace('›', '').trim(),
        [...document.querySelectorAll('#sc-msgs .sc-plan-item .sc-plan-card')].map((c) => [c.querySelector('span').textContent, !!c.querySelector('[data-sc="plan-open"]')])]);
      eq([chip0, sheet, contact, past, rpcs('room_plan_set').length - p0, (lastRpc('room_plan_set') || {}).body, set, await toastText(), want[3]],
        [['약속 정하기', true, true], ['약속 정하기', 14, '내일', '19:00', ''], [true, '연락처·링크는 적을 수 없어요', 'sc-pplace'], [true, '지금보다 뒤의 때를 골라 주세요'], 1,
          { p_room: 41, p_at: want[0], p_place: '회기역' }, [want[1], [[want[2], true]]], '약속을 정했어요', true],
        '🔴 (R10 · CH-09) 원래 글 띠 밑 칩 「약속 정하기」 → 시트(날짜 칩 14 · 기본 내일 · 오후 7:00 · 장소 비움) · 연락처 장소는 칸 밑 까닭(요청 0 · 초점은 칸) · 지난 때는 까닭(요청 0) · 「정하기」 한 번에 room_plan_set · 칩 「M월 D일(요일) 오후 7:00 · 회기역」 · 말 흐름에 약속 카드 + 「보기」 · 🔴 (R10 검토) 폰이 미국 서부 시간이어도 날짜·시각·칩 글자·보내는 때가 한국 시간(내일 19:00 KST)',
        [chip0, sheet, contact, past, set, want]);
      await page.click('#croom-plan .sc-plan-chip');
      await page.waitForTimeout(450);
      const view = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-plan-big') || {}).textContent || ''),
        [...document.querySelectorAll('#detail-sheet [data-sc="plan-edit"], #detail-sheet [data-sc="plan-del"]')].map((b) => b.textContent.trim())]);
      const c0 = rpcs('room_plan_cancel').length;
      await page.click('#detail-sheet [data-sc="plan-del"]');
      await page.waitForTimeout(250);
      const arm = [await page.$eval('#detail-sheet [data-sc="plan-del"]', (b) => b.textContent.trim()), rpcs('room_plan_cancel').length - c0];
      await page.click('#detail-sheet [data-sc="plan-del"]');
      await page.waitForTimeout(1000);
      const off = await page.evaluate(() => [((document.querySelector('#croom-plan .sc-plan-chip') || {}).textContent || '').trim(), [...document.querySelectorAll('#sc-msgs > .sc-sys')].map((e) => e.textContent).filter((t) => /약속/.test(t)),
        [...document.querySelectorAll('#sc-msgs .sc-plan-card')].map((c) => [c.classList.contains('old'), !!c.querySelector('[data-sc="plan-open"]')])]);
      eq([view, arm, rpcs('room_plan_cancel').length - c0, (lastRpc('room_plan_cancel') || {}).body, off],
        [['약속', want[2], ['바꾸기', '지우기']], ['한 번 더 누르면 지워요', 0], 1, { p_room: 41 }, ['약속 정하기', ['약속을 지웠어요'], [[true, false]]]],
        '🔴 (R10 · CH-09) 칩 → 「약속」 시트(큰 글자 약속 · 「바꾸기」 · 「지우기」) · 지우기는 두 번(첫 누름은 글자만) → room_plan_cancel {p_room: 41} · 칩은 「약속 정하기」로 · 말 흐름에 「약속을 지웠어요」 · 지난 카드는 흐린 꼴(「보기」 없음)', [view, arm, off]);
      await cdp.send('Emulation.setTimezoneOverride', { timezoneId: '' });   // 이 페이지의 시간대를 되돌린다(뒤 검사는 기기 시각 그대로)
      await cdp.detach();
      st.plans = {};
      await backRoom();
    }
    st.read41 = true;

    /* ═══════════ [15-3] 과팅 ═══════════ */
    console.log('\n[15-3] 과팅 — 답 기한 · 피하기 · 친구 부르기 링크 · 맺어진 날 (GT-10 · 11 · 13 · 16)');
    await closeIt();
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    await tab(page, '과팅');
    await page.waitForTimeout(500);
    const openGate = async (id) => { await page.evaluate((n) => gtOpenPost(n), id); await page.waitForTimeout(1000); };
    const gateBack = async () => { if (await page.evaluate(() => currentScreen === 'cgate')) { await page.click('#screen-cgate .sub-back'); await page.waitForTimeout(600); } };
    {
      /* (GT-10) 신청한 글 — 막대 「답 기다리는 중 · M.DD HH:MM까지」(신청한 때부터 72시간 · 서버 my_expires_at) · 「내 과팅」 기다리는 것 줄도 그 때 */
      const due = inH(30);
      st.gt61 = { my_status: 'applied', my_side: 'guest', my_seat: 79, my_expires_at: due };
      await openGate(61);
      const bar = await page.evaluate((t) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0');
        return [((document.querySelector('#cgate-foot .sc-actbar-info') || {}).textContent || '').replace(/\s+/g, ' ').trim(), `답 기다리는 중 ${d.getMonth() + 1}.${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}까지`]; }, due);
      await gateBack();
      /* 기한이 지나 끝난 신청 — 「거절됨」이 아니라 「끝난 신청」 묶음 「답이 없어 돌아왔어요」 · 그 글 막대는 다시 「상대 팀으로 신청」(서버가 다시 받는다 · D23 은 주선자가 거절한 것만) */
      st.gt61 = { my_status: 'declined', my_ended: 'expired', my_side: 'guest', my_seat: 79 };
      await page.evaluate(() => { gt.mine = null; });
      await page.click('[data-gt="mine"]');
      await page.waitForTimeout(1000);
      const mine = await page.evaluate(() => [...document.querySelectorAll('#cmine-body h3.sc-h')].map((h) => [h.textContent, [...h.nextElementSibling.querySelectorAll('.tm-offer')].map((o) => [o.querySelector('[data-gt="open"]').dataset.id, ((o.querySelector('.tm-word') || {}).textContent || '')])]));
      await page.click('#cmine-body [data-gt="open"][data-id="61"]');
      await page.waitForTimeout(1000);
      const again = await page.evaluate(() => [((document.querySelector('#cgate-foot [data-gt="apply"]') || {}).textContent || '').trim(), !!document.querySelector('#cgate-foot .tm-word, #cgate-foot [data-gt="seat-leave"]')]);
      eq([bar[0] === bar[1], mine, again], [true, [['끝난 신청', [['61', '답이 없어 돌아왔어요']]]], ['상대 팀으로 신청', false]],
        '🔴 (R10 · GT-10) 신청한 글 막대 「답 기다리는 중 · M.DD HH:MM까지」(신청부터 72시간 — 서버 my_expires_at) · 기한이 지나 끝난 신청은 「내 과팅」 「끝난 신청」 묶음 「답이 없어 돌아왔어요」(「거절됨」 아님) · 그 글은 다시 「상대 팀으로 신청」', [bar, mine, again]);
      await gateBack();
      if (await page.evaluate(() => currentScreen === 'cmine')) { await page.click('#screen-cmine .sub-back'); await page.waitForTimeout(500); }
      st.gt61 = null;
    }
    {
      /* (GT-13) 피하기 — 내 프로필에 칩 셋 「없음 · 같은 학과 · 같은 학교」(지금 값이 골라진 채) + 뜻 한 줄 · 「같은 학과」로 저장하면 p_avoid: 'dept' · 다시 열면 그 칩 + 「M.DD부터」(켠 날) */
      await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
      await page.evaluate(() => gtProfileOpen());
      await page.waitForTimeout(800);
      const chips0 = await page.$$eval('#gt-avoid .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : '')));
      const hint = await page.evaluate(() => { const g = document.getElementById('gt-avoid'); const f = g && g.closest('.field'); return f ? [...f.querySelectorAll('.field-hint')].map((h) => h.textContent) : null; });
      await page.click('#gt-avoid .chip[data-v="dept"]');
      await page.click('#sc-write-go');
      await page.waitForTimeout(1200);
      const sent = ((lastRpc('gating_profile_save') || {}).body || {}).p_avoid;
      await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
      await page.evaluate(() => gtProfileOpen());
      await page.waitForTimeout(800);
      const chips1 = await page.$$eval('#gt-avoid .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : '')));
      const since = await page.evaluate(() => [((document.getElementById('gt-avoid-since') || {}).textContent || ''), gtDate(new Date()) + '부터']);
      if (await page.evaluate(() => currentScreen === 'cwrite')) { await page.click('#screen-cwrite .sub-back'); await page.waitForTimeout(400); }
      eq([chips0, hint, sent, chips1, since[0] === since[1]], [['없음*', '같은 학과', '같은 학교'], ['고르면 그 사람들과는 서로 과팅 글·자리가 안 보여요.'], 'dept', ['없음', '같은 학과*', '같은 학교'], true],
        '🔴 (R10 · GT-13) 내 프로필 「피하기」 칩 셋(지금 값이 골라진 채 · 뜻 한 줄) · 「같은 학과」로 저장하면 p_avoid: dept · 다시 열면 그 칩 + 「M.DD부터」(켠 날 — 서버 avoid_since)', [chips0, hint, sent, chips1, since]);
    }
    {
      /* (GT-11) 친구 부르기 — 「링크 보내기」 → gating_join_code_make {p_post} → 휴대폰 공유 창에 주소 끝 #gt-join=<코드> · 시트는 내려간다 */
      st.gtMine = true;
      await stubShare();
      await page.evaluate(() => gtInviteOpen(63));
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-gt="link-share"]');
      await page.waitForTimeout(800);
      const shared = await page.evaluate(() => [(window.__shared || []).map((d) => d.url.replace(location.origin + location.pathname, '')), document.getElementById('detail-sheet').classList.contains('show')]);
      eq([(lastRpc('gating_join_code_make') || {}).body, shared], [{ p_post: 63 }, [['#gt-join=c0ffee00c0ffee00c0ffee00c0ffee00'], false]],
        '🔴 (R10 · GT-11) 「링크 보내기」 → gating_join_code_make {p_post: 63} → 휴대폰 공유 창에 앱 주소 + #gt-join=<코드>(주소만 — 글자를 덧붙이지 않는다) · 시트는 내려간다', shared);
      st.gtMine = false;
    }
    {
      /* 링크를 받은 친구 — 그 주소로 앱을 열면 코드를 이 기기에 적어 두고 주소에서 지운다 · 커뮤니티 과팅 탭으로 열려 서버에 그 코드의 글을 묻고(peek) 그 글 화면을 「같은 팀으로 앉기」 막대로 ·
         누르면 gating_join_code_use {p_code} → 「자리에 앉았어요」 · 못 여는 링크(서버가 빈 답)는 「열 수 없는 링크예요」 */
      const CODE = 'abcdef0123456789abcdef0123456789';
      st.joinPeek[CODE] = { post: 61, side: 'host' };
      st.gt61 = null;
      /* 같은 주소에 # 만 다르면 다시 켜지지 않는다(문서 안 이동) — 길을 바꿔(/index.html) 새로 켠 앱이 링크를 받게 */
      await page.goto(`http://localhost:${onPort}/index.html#gt-join=${CODE}`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      await page.waitForTimeout(1500);
      const opened = await page.evaluate(() => [location.hash, localStorage.getItem('sc:gtjoin'), currentScreen, [...document.querySelectorAll('#cgate-foot .sc-actbar-info > *, #cgate-foot .sc-actbar > button')].map((e) => e.textContent.trim())]);
      const peek = (lastRpc('gating_join_code_peek') || {}).body;
      if (await page.$('#cgate-foot [data-gt="join-use"]')) await page.click('#cgate-foot [data-gt="join-use"]');
      await page.waitForTimeout(1200);
      const used = [(lastRpc('gating_join_code_use') || {}).body, await toastText(), await page.evaluate(() => ((document.querySelector('#cgate-foot .sc-actbar-info b') || {}).textContent || ''))];
      eq([opened, peek, used], [['', null, 'cgate', ['값 없음', '친구가 부른 자리', '같은 팀으로 앉기']], { p_code: CODE }, [{ p_code: CODE }, '자리에 앉았어요', '참가 중']],
        '🔴 (R10 · GT-11) #gt-join= 링크로 열면 — 주소에서 코드를 지우고(이 기기에 적었다가 쓰면 지운다) 과팅 글 화면 막대 「값 없음 · 친구가 부른 자리 · 같은 팀으로 앉기」 · 누르면 gating_join_code_use {p_code} → 「자리에 앉았어요」 · 막대 「참가 중」', [opened, used]);
      await page.goto(`http://localhost:${onPort}/#gt-join=00000000000000000000000000000000`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      await page.waitForTimeout(1500);
      eq([await toastText(), await page.evaluate(() => [location.hash, localStorage.getItem('sc:gtjoin')])], ['열 수 없는 링크예요친구에게 새 링크를 받아 주세요', ['', null]], '… 서버가 빈 답을 준 링크(없거나 지났거나 앉을 수 없다 — 까닭을 가린다)는 「열 수 없는 링크예요」 · 적어 둔 코드도 지운다');
      st.gt61 = null; st.joinPeek = {};
    }
    {
      /* (GT-16) 자동 매칭 시트의 맺어진 카드 — 「3:3 · M.DD 맺어짐」(창 gating_requests_v.matched_at) */
      const at = ago(60 * 26);
      st.gtReqs = [{ id: 9, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'matched', created_at: ago(60 * 24 * 4), expires_at: ago(60 * 26), room_id: 43, matched_at: at }];
      await page.evaluate(() => { gt.requests = null; gt.reqAt = 0; });
      await gateBack();
      if (await page.evaluate(() => currentScreen !== 'community')) { await page.click('.nav-item[data-nav="community"]'); await page.waitForTimeout(700); }
      await page.evaluate(() => gtMatchSheet());
      await page.waitForTimeout(900);
      const card = await page.evaluate((t) => [((document.querySelector('#detail-sheet .gt-req .sc-card-title') || {}).textContent || ''), `3:3 · ${gtDate(t)} 맺어짐`], at);
      await closeIt();
      eq(card[0], card[1], '🔴 (R10 · GT-16) 자동 매칭 시트의 맺어진 카드 머리 「3:3 · M.DD 맺어짐」(맺어진 날 — 서버 matched_at)', card);
      st.gtReqs = null;
    }

    /* ═══════════ [15-4] 지갑 ═══════════ */
    console.log('\n[15-4] 지갑 — 다시 생기는 때 · 친구 초대 · 산 것 · 환불 요청 · 충전 시트 (W09 · W12 · W13 · W14)');
    const openWallet = async () => { await closeIt(); await page.evaluate(async () => { await scLoadWallet(); }); await page.click('#sc-purse'); await page.waitForTimeout(600); };
    {
      /* (W12) 다 쓴 무료 줄 둘째 줄 — 다시 생기는 때가 하루 안이면 「n시간 뒤 다시」 · 그 밖은 「월요일 0시에 다시」(서버 week_resets_at · 한국 월요일 0시) · 남은 줄엔 없다 */
      st.weekReset = inH(4.5);
      await openWallet();
      const soon = await page.$$eval('#detail-sheet .sc-free-again', (e) => e.map((x) => x.textContent));
      st.weekReset = inH(80);
      await openWallet();
      const later = await page.$$eval('#detail-sheet .sc-free-again', (e) => e.map((x) => x.textContent));
      const rows = await page.$$eval('#detail-sheet .sc-row', (r) => r.filter((x) => x.querySelector('.sc-free')).map((x) => [x.querySelector('b').textContent, !!x.querySelector('.sc-free-again')]));
      eq([soon, later, rows], [['5시간 뒤 다시'], ['월요일 0시에 다시'], [['과팅 참가 신청', false], ['과팅 글 열기', false], ['팀 지원', true], ['팀 영입 제안', false]]],
        '🔴 (R10 · W12) 이번 주 무료를 다 쓴 줄(팀 지원)에만 둘째 줄 — 다시 생기는 때가 하루 안이면 「5시간 뒤 다시」(올림) · 그 밖은 「월요일 0시에 다시」(서버 week_resets_at — 한국 주)', [soon, later, rows]);
      st.weekReset = null;
    }
    {
      /* (W09) 받는 법 「친구 초대 +10 ›」 → 초대 시트 — 큰 글자 코드(낭독은 한 자씩) · 「초대 링크 보내기」 → 공유 주소 ?invite=<코드> · 「최근 30일 n/10명」(장부 earn:invite 30일) ·
         「받은 코드 넣기」 → 6자가 아니면 칸 밑 까닭(요청 0) · 없는 코드는 「없는 코드예요」 · 맞으면 invite_use_code {p_code}(대문자 · 빈칸 없이) → 「초대 코드를 적용했어요」 */
      st.wallet = { earn: [{ key: 'invite', tokens: 10, per_day: 0, label: '친구 초대' }] };
      st.ledgerMore = [{ id: 60, d_paid: 0, d_free: 10, reason: 'earn:invite', ref: 'a', created_at: ago(60 * 24 * 3) }, { id: 59, d_paid: 0, d_free: 10, reason: 'earn:invite', ref: 'b', created_at: ago(60 * 24 * 40) }];
      await openWallet();
      await page.click('#detail-sheet [data-sc="earn"][data-key="invite"]');
      await page.waitForTimeout(800);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-invite-code b') || {}).textContent || ''),
        ((document.querySelector('#detail-sheet .sc-invite-code .sr-only:last-child') || {}).textContent || ''), ((document.querySelector('#detail-sheet [data-sc="invite-share"]') || {}).textContent || '').trim(),
        ((document.querySelector('#detail-sheet .sc-invite-n') || {}).textContent || ''), ((document.querySelector('#detail-sheet .sc-subact [data-sc="invite-enter"]') || {}).textContent || ''),
        !!document.querySelector('#detail-sheet [data-sc="back"]'), ((document.querySelector('#detail-sheet .sc-invite-how') || {}).textContent || '')]);
      await stubShare();
      await page.click('#detail-sheet [data-sc="invite-share"]');
      await page.waitForTimeout(400);
      const shared = await page.evaluate(() => (window.__shared || []).map((d) => d.url.replace(location.origin + location.pathname, '')));
      eq([(rpcs('invite_code_me') || []).length > 0, sheet, shared], [true, ['친구 초대', 'AB2CDE', 'A B 2 C D E', '초대 링크 보내기', '최근 30일 1/10명', '받은 코드 넣기', true, '친구가 학교 확인 뒤 코드를 넣으면 토큰 10개'], ['?invite=AB2CDE']],
        '🔴 (R10 · W09) 받는 법 「친구 초대」 → 초대 시트 — 서버가 만든 코드 「AB2CDE」(낭독은 한 자씩) · 「초대 링크 보내기」 → 공유 주소 ?invite=AB2CDE · 「최근 30일 1/10명」(40일 전 초대는 빼고 센다 — 서버 상한과 같은 창) · 맨 밑 「받은 코드 넣기」 · 지갑 시트에서 왔으니 「돌아가기」 · 🔴 (R10 검토) 받는 조건 한 줄 「친구가 학교 확인 뒤 코드를 넣으면 토큰 10개」(값은 서버 규칙표 — 서버가 확인된 사람의 코드만 받는다)', [sheet, shared]);
      await page.click('#detail-sheet [data-sc="invite-enter"]');
      await page.waitForTimeout(400);
      const i0 = rpcs('invite_use_code').length;
      await page.fill('#sc-icode', 'AB1');
      await page.click('#detail-sheet [data-sc="invite-use"]');
      await page.waitForTimeout(300);
      const bad = [await page.evaluate(() => [!document.getElementById('sc-ierr').hidden, document.getElementById('sc-ierr').textContent]), rpcs('invite_use_code').length - i0];
      st.inviteMiss = true;   // (0015) 없는 코드는 오류가 아니라 글자 'not_found' 로 온다
      await page.fill('#sc-icode', 'zz zz zz');
      await page.click('#detail-sheet [data-sc="invite-use"]');
      await page.waitForTimeout(700);
      const none = await page.evaluate(() => document.getElementById('sc-ierr').textContent);
      st.inviteMiss = false;
      await page.fill('#sc-icode', 'xy23 zq');
      await page.click('#detail-sheet [data-sc="invite-use"]');
      await page.waitForTimeout(800);
      eq([bad, none, (lastRpc('invite_use_code') || {}).body, await toastText(), await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'))],
        [[[true, '6자 코드를 다시 확인해 주세요'], 0], '없는 코드예요', { p_code: 'XY23ZQ' }, '초대 코드를 적용했어요', false],
        '🔴 (R10 · W09) 「받은 코드 넣기」 — 6자가 아니면 칸 밑 까닭(요청 0) · 서버가 not_found 면 「없는 코드예요」 · 맞으면 invite_use_code {p_code: 대문자 · 빈칸 없이} → 시트를 내리고 「초대 코드를 적용했어요」', bad);
      /* (R10 검토) 내 코드를 넣으면 「내 코드는 넣을 수 없어요」(전에는 「내 글에는 할 수 없어요」) · 링크로 받은 코드를 저절로 넣다가 까닭 있게 안 되면(이미 넣음) 한 번 알리고 지운다 ·
         인터넷이 끊겨 못 보냈으면(까닭 글자 없음) 남겨 두고 다음에 한 번 더(전에는 그대로 버렸다) */
      await page.evaluate(() => scInviteEnterOpen());
      await page.waitForTimeout(350);
      st.fail = 'invite_use_code'; st.failMsg = 'own_target';
      await page.fill('#sc-icode', 'AB2CDE');
      await page.click('#detail-sheet [data-sc="invite-use"]');
      await page.waitForTimeout(700);
      const own = await page.evaluate(() => document.getElementById('sc-ierr').textContent);
      await closeIt();
      /* (0015) 하루 상한에 걸린 링크 코드는 버리지 않는다 — 남겨 두고 하루 동안 다시 묻지 않는다 · 하루가 지나면 넣는다 */
      eq(await page.evaluate(async () => {
        const was = scRpc; let n = 0, over = true;
        scRpc = async () => { n++; return over ? { ok: false, status: 400, json: { message: 'rate:codes' } } : { ok: true, status: 200, json: 'ok' }; };
        localStorage.setItem('sc:invite', 'CD34EF');
        await scInviteApply(); await scInviteApply();
        const kept = [localStorage.getItem('sc:invite'), n];
        over = false; localStorage.setItem('sc:invite:wait', String(Date.now() - 1));
        await scInviteApply();
        const after = [localStorage.getItem('sc:invite'), n];
        localStorage.removeItem('sc:invite:wait'); scRpc = was;
        return [kept, after];
      }), [['CD34EF', 1], [null, 2]], '🔴 (0015) 하루 상한에 걸린 초대 링크 코드 — 남겨 두고 하루 동안 조용하다가 다시 넣는다(전에는 버렸다)');
      const auto = await page.evaluate(async () => {
        const out = [], was = scRpc;
        localStorage.setItem('sc:invite', 'CD34EF');
        scRpc = async () => ({ ok: false, status: 0, json: null });
        await scInviteApply();
        out.push(localStorage.getItem('sc:invite'));
        scRpc = async () => ({ ok: false, status: 400, json: { code: 'P0001', message: 'invite_used' } });
        await scInviteApply();
        out.push(localStorage.getItem('sc:invite'));
        scRpc = was;
        return out;
      });
      eq([own, auto, await toastText()], ['내 코드는 넣을 수 없어요', ['CD34EF', null], '이미 초대 코드를 넣었어요'],
        '🔴 (R10 검토 · W09) 내 코드 → 「내 코드는 넣을 수 없어요」 · 링크 코드 자동 적용 — 인터넷이 끊기면 코드를 남겨 두고(다음에 한 번 더) · 이미 넣은 사람이면 「이미 초대 코드를 넣었어요」 한 번 알리고 지운다', [own, auto]);
      st.wallet = {}; st.ledgerMore = null;
    }
    {
      /* ?invite= 링크로 연 기기 — 코드를 이 기기에 적어 두고(주소에서 지운다) 닉네임이 있는 학생이면 커뮤니티를 열 때 한 번만 넣는다(다시 열어도 다시 보내지 않는다) */
      const n0 = rpcs('invite_use_code').length;
      await page.goto(`http://localhost:${onPort}/?invite=cd34ef`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      await page.click('.nav-item[data-nav="community"]');
      await page.waitForTimeout(1500);
      const first = [rpcs('invite_use_code').length - n0, (lastRpc('invite_use_code') || {}).body, await page.evaluate(() => [location.search, localStorage.getItem('sc:invite')])];
      await page.reload({ waitUntil: 'domcontentloaded' });
      await settle(page);
      await page.click('.nav-item[data-nav="community"]');
      await page.waitForTimeout(1200);
      eq([first, rpcs('invite_use_code').length - n0], [[1, { p_code: 'CD34EF' }, ['', null]], 1],
        '🔴 (R10 · W09) ?invite= 링크로 열면 — 주소에서 지우고 닉네임이 있는 학생이면 커뮤니티를 열 때 invite_use_code 한 번(대문자로) · 적어 둔 코드도 지운다 · 다시 열어도 0건', first);
    }
    {
      /* (W13 · W14) 결제가 켜진 날 — 내역 칩 끝 「산 것」 → 주문 줄(「토큰 30개 · 3,000원」 · 때 · 상태) · 다 그대로면 「환불 가능 · 환불 요청」(두 번 → order_refund_request {p_order} · 「환불 요청함」) ·
         일부 쓴 주문은 「환불 불가 · 일부 씀」 · 환불된 주문은 「환불됨 M.DD」 · 충전 시트에 「쓰지 않은 산 토큰은 환불할 수 있어요」. 🔴 결제 창·order_create 는 없다(이 페이지 안에서만 켠 척) */
      st.wallet = { paid: 30, packs: [{ key: 'pack_s', tokens: 30, price_krw: 3000, label: '토큰 30개' }, { key: 'pack_m', tokens: 55, price_krw: 5000, label: '토큰 55개' }] };
      st.orders = [
        { id: 'ord_new', tokens: 30, amount_krw: 3000, status: 'paid', created_at: ago(60), paid_at: ago(60), refunded_at: null, refund_requested_at: null },
        { id: 'ord_two', tokens: 20, amount_krw: 2000, status: 'paid', created_at: ago(120), paid_at: ago(120), refunded_at: null, refund_requested_at: null },
        { id: 'ord_used', tokens: 55, amount_krw: 5000, status: 'paid', created_at: ago(60 * 24 * 3), paid_at: ago(60 * 24 * 3), refunded_at: null, refund_requested_at: null },
        { id: 'ord_back', tokens: 30, amount_krw: 3000, status: 'refunded', created_at: ago(60 * 24 * 9), paid_at: ago(60 * 24 * 9), refunded_at: ago(60 * 24 * 8), refund_requested_at: ago(60 * 24 * 8) },
      ];
      await page.evaluate(() => { window.__payWas = window.socialPayConfigured; window.socialPayConfigured = () => true; });
      await openWallet();
      await page.click('#detail-sheet [data-sc="wallet-pay"]');
      await page.waitForTimeout(500);
      const refundLine = await txt('#detail-sheet .sc-pack-refund');
      await closeIt();
      await openWallet();
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('#detail-sheet [data-sc="wallet-all"]').click(); });
      await page.waitForTimeout(1000);
      const picks = await page.$$eval('#sc-led-picks .chip', (c) => c.map((x) => x.textContent.trim()));
      await page.click('#sc-led-picks .chip[data-v="buy"]');
      await page.waitForTimeout(900);
      const rows = () => page.$$eval('#sc-ledger .sc-order', (r) => r.map((x) => [x.dataset.order, x.querySelector('b').textContent, x.querySelector('.sc-order-state').firstChild.textContent.trim(), !!x.querySelector('[data-sc="refund-req"]')]));
      const list = await rows();
      const r0 = rpcs('order_refund_request').length;
      await page.click('#sc-ledger .sc-order[data-order="ord_new"] [data-sc="refund-req"]');
      await page.waitForTimeout(250);
      const arm = [await page.$eval('#sc-ledger .sc-order[data-order="ord_new"] [data-sc="refund-req"]', (b) => b.textContent.trim()), rpcs('order_refund_request').length - r0];
      await page.click('#sc-ledger .sc-order[data-order="ord_new"] [data-sc="refund-req"]');
      await page.waitForTimeout(1100);
      const after = await rows();
      const t = await toastText();
      eq([refundLine, picks, list, arm, rpcs('order_refund_request').length - r0, (lastRpc('order_refund_request') || {}).body, t, after[0], rpcs('order_create').length, after[1]],
        ['쓰지 않은 산 토큰은 환불할 수 있어요', ['전체', '받음', '씀', '산 것'],
          [['ord_new', '토큰 30개 · 3,000원', '환불 가능', true], ['ord_two', '토큰 20개 · 2,000원', '환불 가능', true], ['ord_used', '토큰 55개 · 5,000원', '환불 불가 · 일부 씀', false],
            ['ord_back', '토큰 30개 · 3,000원', `환불됨 ${await page.evaluate((x) => scGtDay(x), st.orders[3].refunded_at)}`, false]],
          ['한 번 더 누르면 환불을 요청해요', 0], 1, { p_order: 'ord_new' }, '환불을 요청했어요', ['ord_new', '토큰 30개 · 3,000원', '환불 요청함', false], 0,
          ['ord_two', '토큰 20개 · 2,000원', '환불 불가 · 일부 씀', false]],
        '🔴 (R10 · W13 · W14) 충전 시트에 「쓰지 않은 산 토큰은 환불할 수 있어요」 · 내역 칩 끝 「산 것」(결제가 켜졌을 때만) → 주문 줄(토큰 · 값 · 상태) · 그대로 남은 주문만 「환불 요청」(두 번 → order_refund_request {p_order} — 때만 적는다) → 「환불 요청함」 · 일부 쓴 주문 「환불 불가 · 일부 씀」 · 환불된 주문 「환불됨 M.DD」 · 🔴 order_create 0 · 🔴 (R10 검토) 이미 요청한 몫을 빼고 가른다 — 산 토큰 30개로 30개짜리를 요청하면 20개짜리는 「환불 불가 · 일부 씀」(서버도 같은 셈으로 거절)',
        [list, arm, after]);
      await page.evaluate(() => { window.socialPayConfigured = window.__payWas; });
      st.wallet = {}; st.orders = [];
    }
});

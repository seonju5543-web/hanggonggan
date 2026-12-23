/* 커뮤니티 화면 검사 — [14] 새 소식  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [14] 새 소식(재설계 R3 · synthesis S12) — 처음 켠 기기는 점 0 · 새 결과 → 분야 탭 점 · 아래 탭 점 · 열 때 알림 하나 · 열면 사라진다 · 들어온 토큰 ·
          (R3 검토) 확인 고리는 늘 하나
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[13] 을 마친 학생(FILL.verified·board·gating·chat·prep — 방 41 을 읽어 아래 탭 대화 점이 꺼진 채) — 절이 스스로 새 컨텍스트를 연다.
   🔴 새 소식의 새 검사는 이 파일에 더한다.

   실행: CHROME_PATH=... node verify/verify-social-news.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, UID, received, st, now, ago, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 새 소식', fill: ['verified', 'board', 'gating', 'chat', 'prep'], minSent: 25 }, async ({ onPort, errors, newPage, settle }) => {
    /* ───────────── [14] 새 소식 (재설계 R3 · synthesis S12) ───────────── */
    console.log('\n[14] 새 소식 — 처음 켠 기기는 점 0 · 새 결과 → 분야 탭 점 · 아래 탭 점 · 열 때 알림 하나 · 열면 사라진다 · 들어온 토큰');
    {
      st.offers = [{ id: 85, kind: 'apply', post_id: 31, post_title: '영상 편집 팀', activity_title: null, message: '', status: 'waiting', created_at: now, expires_at: now,
        incoming: false, held_tokens: 3, held_free: false, other_nickname: '나래', other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0 }];
      st.cmMine = [{ id: 11, comment_count: 1 }];
      st.ledgerMore = [];
      const { ctx: nctx, page: np } = await newPage(true);
      np.on('pageerror', (e) => errors.push('PAGEERROR([14]): ' + e.message));
      const n0 = received.length;
      await np.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(np);
      const boot = received.slice(n0).filter((r) => /team_offers_v|cm_posts_v|token_ledger|gating_posts_v/.test(r.path)).length;
      await np.click('.nav-item[data-nav="community"]');
      await np.waitForTimeout(1400);
      const dots = () => np.evaluate(() => [[...document.querySelectorAll('.sc-tabs .sc-tab.has-new')].map((t) => t.dataset.v), !!document.querySelector('.nav-item[data-nav="community"] .nav-dot'),
        ((document.querySelector('.sc-tabs .sc-tab.has-new') || {}).getAttribute || (() => null)).call(document.querySelector('.sc-tabs .sc-tab.has-new') || document.body, 'aria-label')]);
      const first = await dots();
      const seen0 = await np.evaluate((u) => { try { const o = JSON.parse(localStorage.getItem('sc-seen:' + u) || 'null'); return o && [o.cm && o.cm['11'], o.tm && o.tm['85']]; } catch (e) { return 'bad'; } }, UID);
      const toast0 = await np.evaluate(() => document.getElementById('toast').classList.contains('show'));
      /* 그새 남이 한 일 — 보낸 지원이 받아들여졌고 내 글에 댓글이 둘 더 달렸다 */
      st.offers = [Object.assign({}, st.offers[0], { status: 'accepted' })];
      st.cmMine = [{ id: 11, comment_count: 3 }];
      await np.evaluate(() => scNewsCheck({}));
      await np.waitForTimeout(300);
      const lit = await dots();
      /* 커뮤니티를 다시 열면 알림 하나 — 가장 중요한 것(팀 합류) + 「새 소식 1개 더」 · 「보기」 */
      await np.click('.nav-item[data-nav="home"]');
      await np.waitForTimeout(400);
      await np.click('.nav-item[data-nav="community"]');
      await np.waitForTimeout(1200);
      const t1 = await np.evaluate(() => [((document.querySelector('#toast .toast-head') || {}).textContent || '') + ' · ' + ((document.querySelector('#toast .toast-sub') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || '')]);
      /* (재설계 R5 · RC-06) 합류 알림의 단추 「팀 방」 → 그 모집 글의 팀 방(방 목록에서 그 글의 방을 찾아 연다) */
      if (await np.$('#toast.show .toast-undo')) await np.click('#toast .toast-undo');
      await np.waitForTimeout(900);
      const toRoom = await np.evaluate(() => [(document.getElementById('croom-body') || { dataset: {} }).dataset.room || null, currentScreen]);   // 대화방은 방 화면(재설계 R6 · CH-01)
      if (await np.$('#screen-croom:not([hidden]) .sub-back')) await np.click('#screen-croom .sub-back');
      await np.waitForTimeout(3000);
      await np.click('.nav-item[data-nav="home"]');
      await np.waitForTimeout(400);
      await np.click('.nav-item[data-nav="community"]');
      await np.waitForTimeout(1200);
      const again = await np.evaluate(() => document.getElementById('toast').classList.contains('show'));
      eq([boot, first, seen0, toast0, lit, t1, toRoom, again],
        [0, [[], false, null], [1, 'waiting'], false, [['board', 'team'], true, '게시판, 새 소식'], ['「영상 편집 팀」 팀에 합류했어요 · 새 소식 1개 더', '팀 방'], ['41', 'croom'], false],
        '🔴 (S12) 부팅 때 새 소식 요청 0 · 처음 켠 기기는 점 0(지금 것을 본 것으로 장부에 적는다) · 남이 한 일(합류 · 새 댓글) → 그 분야 탭 점(낭독기 「게시판, 새 소식」) + 아래 탭 점 · 다시 열면 알림 하나(가장 중요한 것 + 「새 소식 n개 더」) · 🔴 (R5 · RC-06) 합류 알림의 단추는 「팀 방」 — 누르면 그 팀 방(41) 화면이 뜬다 · 같은 소식은 다시 안 알린다');
      /* 열면 사라진다 — 「내 모집」을 열면 팀 모집 점 · 「내 글」을 열면 게시판 점(그 줄에 「새 댓글 2」 꼬리표가 한 번 보인다) */
      await np.click('.sc-tabs .sc-tab[data-v="team"]');
      await np.waitForTimeout(700);
      await np.click('.sc-slot [data-tm="mine"]');
      await np.waitForTimeout(800);
      await np.click('#screen-cmine .sub-back');
      await np.waitForTimeout(500);
      const afterTeam = await dots();
      await np.click('.sc-tabs .sc-tab[data-v="board"]');
      await np.waitForTimeout(700);
      await np.click('[data-cm="board-sheet"]');
      await np.waitForTimeout(400);
      const mineDot = () => np.evaluate(() => !!document.querySelector('#detail-sheet [data-cm="board-pick"][data-v="mine"] .sc-dot[aria-label="새 댓글"]'));
      const dotBefore = await mineDot();   // (BD-06) 「게시판 ›」 시트 「내 글」 줄 점 — 내 글에 새 댓글
      await np.click('#detail-sheet [data-cm="board-pick"][data-v="mine"]');
      await np.waitForTimeout(800);
      const tag = await np.evaluate(() => ((document.querySelector('#cm-list .sc-post[data-id="11"] .sc-tag.best') || {}).textContent || ''));
      const afterBoard = await dots();
      await np.click('[data-cm="board-sheet"]');
      await np.waitForTimeout(400);
      const dotAfter = await mineDot();
      await np.evaluate(() => closeSheet());
      await np.waitForTimeout(300);
      eq([afterTeam[0], dotBefore, tag, afterBoard, dotAfter], [['board'], true, '새 댓글 2', [[], false, null], false],
        '🔴 (S12 · BD-06) 「내 모집」을 열면 팀 모집 점이 사라지고 · 「게시판 ›」 시트 「내 글」 줄에 점(낭독기 「새 댓글」) · 「내 글」을 열면 그 줄에 「새 댓글 2」가 보이고 게시판 점·아래 탭 점·시트의 점이 사라진다');
      await nctx.close();
      /* 들어온 토큰 — 다음에 열 때 알림 하나(W10 · 장부는 커뮤니티를 열 때만 본다) */
      st.ledgerMore = [{ id: 2, d_paid: 0, d_free: 20, reason: 'earn:win.proof', created_at: now }];
      const { ctx: lctx, page: lp } = await newPage(true);
      lp.on('pageerror', (e) => errors.push('PAGEERROR([14] 장부): ' + e.message));
      await lp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(lp);
      await lp.evaluate((seen) => localStorage.setItem('sc-seen:' + seen.u, JSON.stringify({ v: 1, cm: { 11: 3 }, tm: { 85: 'accepted' }, gt: {}, led: 1 })), { u: UID });
      await lp.click('.nav-item[data-nav="community"]');
      await lp.waitForTimeout(1400);
      eq(await lp.evaluate(() => [((document.querySelector('#toast .toast-head') || {}).textContent || '') + ' · ' + ((document.querySelector('#toast .toast-sub') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || '')]),
        ['토큰 20개가 들어왔어요 · 합격 인증', '내역'], '🔴 (S12 · W10) 그새 들어온 토큰 — 커뮤니티를 열 때 알림 하나(「토큰 20개가 들어왔어요 · 합격 인증」 · 「내역」)');
      /* (R5 검토 · RC-06) 팀 갈래 소식 글자 — 무응답은 돈 말 없이 「… 답이 없어 끝났어요」(돌아온 토큰은 장부 소식이 말한다 · 값 0 글·지난 주 무료 횟수는 돌아온 것이 없다) ·
         글 마감으로 끝난 내 지원(cancelled + ended_by post)도 알린다(「… 모집이 마감됐어요」 · 「내 지원」) · 내가 거둔 것(sender) · 내가 보낸 영입 제안이 내 글 마감으로 끝난 것은 알리지 않는다 */
      eq(await lp.evaluate(() => {
        const keepO = tm.offers, keepS = sc.seen;
        sc.seen = { v: 1, cm: {}, tm: { 901: 'waiting', 902: 'waiting', 903: 'waiting', 904: 'waiting' }, gt: {}, led: 0 };
        tm.offers = [{ id: 901, kind: 'apply', incoming: false, status: 'expired', post_title: '무응답 팀' }, { id: 902, kind: 'apply', incoming: false, status: 'cancelled', ended_by: 'post', post_title: '마감된 팀' },
          { id: 903, kind: 'apply', incoming: false, status: 'cancelled', ended_by: 'sender', post_title: '거둔 팀' }, { id: 904, kind: 'scout', incoming: false, status: 'cancelled', ended_by: 'post', post_title: '내 글' }];
        const items = scNewsItems().filter((x) => x.kind === 'team').map((x) => [x.text, x.go, x.label]);
        tm.offers = keepO; sc.seen = keepS;
        return items;
      }), [['「무응답 팀」 신청은 답이 없어 끝났어요', 'team-mine:apply', '내 지원'], ['「마감된 팀」 모집이 마감됐어요', 'team-mine:apply', '내 지원']],
        '🔴 (R5 검토 · RC-06) 팀 소식 — 무응답은 「… 답이 없어 끝났어요」(돈 말 없음) · 글 마감으로 끝난 내 지원도 「… 모집이 마감됐어요」 · 거둔 것·내 영입 제안의 글 마감은 소식이 아니다');
      await lctx.close();
      st.offers = null; st.cmMine = null; st.ledgerMore = [];
    }
    {
      /* (S12 · R3 검토) 새 소식 확인 고리는 늘 하나 — 확인이 서버를 기다리는 사이(망이 나쁘면 요청마다 8초) 커뮤니티를 다시 열어도 둘째 고리가 서지 않는다 ·
         한 번 넘어져도 고리는 이어진다(전에는 기다리는 동안 타이머 표식이 비어 둘째 고리가 섰고 · 던지면 조용히 멈췄다).
         30초 타이머만 0.25초로 바꿔 잰다(이 컨텍스트에서만) */
      const { ctx: ictx, page: ip } = await newPage(true);
      ip.on('pageerror', (e) => errors.push('PAGEERROR([14] 확인 고리): ' + e.message));
      await ip.addInitScript(() => {
        const st0 = window.setTimeout.bind(window);
        window.__inboxMade = 0; window.__inboxFired = 0;
        window.setTimeout = function (fn, ms, ...a) {
          if (ms !== 30000 || typeof fn !== 'function') return st0(fn, ms, ...a);
          window.__inboxMade++;
          return st0(function () { window.__inboxFired++; return fn.apply(this, arguments); }, 250, ...a);
        };
      });
      await ip.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(ip);
      st.delay.rooms_v = 1500;
      await ip.click('.nav-item[data-nav="community"]');
      await ip.waitForFunction(() => window.__inboxFired >= 1, null, { timeout: 10000 }).catch(() => {});
      const made0 = await ip.evaluate(() => window.__inboxMade);
      await ip.click('.nav-item[data-nav="home"]');
      await ip.click('.nav-item[data-nav="community"]');   // 첫 확인이 방 목록을 기다리는 동안 다시 연다(renderCommunity → scInboxStart)
      const made1 = await ip.evaluate(() => window.__inboxMade);
      st.delay.rooms_v = 0;
      await ip.waitForTimeout(1900);
      await ip.evaluate(() => { const orig = window.scLoadRooms; window.scLoadRooms = async () => { window.scLoadRooms = orig; throw new Error('한 번 넘어짐'); }; });
      const f0 = await ip.evaluate(() => window.__inboxFired);
      await ip.waitForTimeout(1600);
      const f1 = await ip.evaluate(() => window.__inboxFired);
      await ictx.close();
      eq([made0 >= 1, made1 - made0, f1 - f0 >= 2], [true, 0, true],
        '🔴 (S12 · R3 검토) 새 소식 확인 고리는 하나 — 확인이 기다리는 사이 커뮤니티를 다시 열어도 확인 타이머가 더 서지 않는다 · 한 번 넘어져도 확인은 이어진다', [made0, made1, f0, f1]);
    }
    {
      /* ───────────── (재설계 R9b · W06 · W10) 심사 결과 · 돌아온 토큰 — 커뮤니티를 열 때 알림 하나 ───────────── */
      console.log('\n[14-2] 심사 결과 · 돌아온 토큰 — 열 때 알림 하나 · 내가 거둔 것은 새 소식이 아니다 (W06 · W10 · 재설계 R9b)');
      const CL0 = '2026-12-20T09:00:00.123456+00:00', CL1 = '2026-12-22T10:00:00.5+00:00';
      st.offers = null; st.cmMine = null;
      st.claims = [
        { id: 9, kind: 'win_proof', title: '표본 장학 합격', status: 'approved', reason: null, tokens: 20, created_at: ago(60 * 24 * 3), reviewed_at: CL1 },
        { id: 8, kind: 'link_tip', title: '새 장학 게시판', status: 'rejected', reason: '이미 있어요', tokens: 0, created_at: ago(60 * 24 * 4), reviewed_at: CL0 },   // 본 것 — 마이크로초까지 같은 때(다시 알리지 않는다)
      ];
      st.ledgerMore = [{ id: 2, d_paid: 0, d_free: 20, reason: 'earn:win.proof', ref: 'claim:9', created_at: now }];
      const toastOf = (pg) => pg.evaluate(() => [document.getElementById('toast').classList.contains('show'), ((document.querySelector('#toast .toast-head') || {}).textContent || '') + ' · ' + ((document.querySelector('#toast .toast-sub') || {}).textContent || ''),
        ((document.querySelector('#toast .toast-undo') || {}).textContent || ''), ((document.querySelector('#toast .toast-ico') || { dataset: {} }).dataset.tone || '')]);
      const seenOf = (pg) => pg.evaluate((u) => { try { const o = JSON.parse(localStorage.getItem('sc-seen:' + u) || 'null'); return o && [o.led, o.cl]; } catch (e) { return 'bad'; } }, UID);
      const { ctx: wctx, page: wp } = await newPage(true);
      wp.on('pageerror', (e) => errors.push('PAGEERROR([14-2]): ' + e.message));
      await wp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(wp);
      await wp.evaluate(([u, cl]) => localStorage.setItem('sc-seen:' + u, JSON.stringify({ v: 1, cm: {}, tm: {}, gt: {}, led: 1, cl })), [UID, CL0]);
      /* 머리줄 알약의 톡(scBump — 0.4초 뒤 꺼진다)을 잡아 둔다 */
      const spy = (pg) => pg.evaluate(() => { window.__bumps = []; const orig = window.scBump; window.scBump = (el, dir) => { window.__bumps.push([el && el.id, dir || '']); return orig(el, dir); }; });
      await spy(wp);
      await wp.click('.nav-item[data-nav="community"]');
      await wp.waitForTimeout(1300);
      const t1 = await toastOf(wp);
      const bump = await wp.evaluate(() => window.__bumps.some(([id, dir]) => id === 'sc-purse' && dir === 'up'));
      const seen1 = await seenOf(wp);
      const clQ = received.filter((r) => r.path === '/rest/v1/earn_claims' && /(?:^|&)reviewed_at=gt\./.test(r.query)).pop();
      if (await wp.$('#toast.show .toast-undo')) await wp.click('#toast .toast-undo');
      await wp.waitForTimeout(800);
      const sheet = await wp.evaluate(() => ((document.querySelector('#detail-sheet.show .sheet-title') || {}).textContent || '').trim());
      await wp.evaluate(() => closeSheet());
      /* 다음에 열면(같은 기기 · 새 문서) 알리지 않는다 — 본 확인 때·장부 번호가 적혀 있다 */
      const wp2 = await wctx.newPage();
      wp2.on('pageerror', (e) => errors.push('PAGEERROR([14-2] 다시): ' + e.message));
      await wp2.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(wp2);
      await wp2.click('.nav-item[data-nav="community"]');
      await wp2.waitForTimeout(1300);
      const t2 = await toastOf(wp2);
      /* 글자 — 반려는 「반려되었어요」(알림이 '된 일' ✓ 로 그리지 않는다 · 정보 ⓘ) · 받침에 맞는 「이/가」 */
      const words = await wp2.evaluate(() => [scNewsClaim({ id: 10, kind: 'link_tip', status: 'rejected' }, 0).text, toastTone(scNewsClaim({ id: 10, kind: 'link_tip', status: 'rejected' }, 0).text),
        scNewsClaim({ id: 11, kind: 'receipt', status: 'approved' }, 0).text, scNewsClaim({ id: 12, kind: 'fix_report', status: 'approved' }, 0).text, scNewsClaim({ id: 13, kind: 'map_suggest', status: 'rejected' }, 5).text]);
      await wctx.close();
      eq([t1, bump, seen1, !!clQ && /reviewed_at=gt\.2026-12-20T09:00:00\.123456\+00:00/.test(clQ.query), sheet, t2[0], words],
        [[true, '합격 인증이 확인됐어요 · 토큰 20개가 들어왔어요', '보기', 'done'], true, [2, CL1], true, '올린 인증·제보', false,
          ['새 공고·게시판 제보가 반려되었어요', 'info', '방문 영수증이 확인됐어요', '틀린 정보 알리기가 확인됐어요', '장소 제안이 반려되었어요']],
        '🔴 (W06 · W10) 그새 확인된 합격 인증 — 열 때 알림 하나 「합격 인증이 확인됐어요 · 토큰 20개가 들어왔어요」(심사로 들어온 장부 줄은 그 소식에 합친다 · 같은 일을 두 번 세지 않는다) · 「보기」 → 올린 인증·제보 · 머리줄 알약이 위로 톡 · 본 확인 때는 서버 글자 그대로(마이크로초까지 — 본 반려는 다시 안 알린다) · 다음에 열면 알림 없음 · 반려는 「반려되었어요」(ⓘ · ✓ 아님) · 받침에 맞는 이/가',
        [t1, seen1, clQ && clQ.query, words]);
    }
    {
      /* 처음 쓰는 기기(옛 장부 — 확인 때 칸이 없다) — 알리지 않고 맨 끝 확인 때만 적는다 · 확인된 것이 없던 기기는 '0'(그 뒤 첫 확인부터 알린다) */
      const { ctx: fctx, page: fp } = await newPage(true);
      fp.on('pageerror', (e) => errors.push('PAGEERROR([14-2] 처음): ' + e.message));
      await fp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(fp);
      await fp.evaluate((u) => localStorage.setItem('sc-seen:' + u, JSON.stringify({ v: 1, cm: {}, tm: {}, gt: {}, led: 2 })), UID);
      await fp.click('.nav-item[data-nav="community"]');
      await fp.waitForTimeout(1300);
      const first = [await fp.evaluate(() => document.getElementById('toast').classList.contains('show')), await fp.evaluate((u) => JSON.parse(localStorage.getItem('sc-seen:' + u)).cl, UID)];
      await fctx.close();
      const keep = st.claims;
      st.claims = [];
      const { ctx: zctx, page: zp } = await newPage(true);
      zp.on('pageerror', (e) => errors.push('PAGEERROR([14-2] 0): ' + e.message));
      await zp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(zp);
      await zp.evaluate((u) => localStorage.setItem('sc-seen:' + u, JSON.stringify({ v: 1, cm: {}, tm: {}, gt: {}, led: 2 })), UID);
      await zp.click('.nav-item[data-nav="community"]');
      await zp.waitForTimeout(1300);
      const zero = await zp.evaluate((u) => JSON.parse(localStorage.getItem('sc-seen:' + u)).cl, UID);
      await zctx.close();
      st.claims = keep;
      eq([first, zero], [[false, '2026-12-22T10:00:00.5+00:00'], '0'], '🔴 (W06) 처음 쓰는 기기는 심사 결과를 알리지 않고 맨 끝 확인 때만 적는다 · 확인된 것이 하나도 없던 기기는 「0」(그 뒤 첫 확인부터 알린다)');
    }
    {
      /* W10 — 돌아온 토큰 한 줄이면 「맡긴 토큰 3개가 돌아왔어요 · 팀 지원」 + 「내역」 → 지갑 전체의 받음 칩(초점은 내역 머리) ·
         🔴 내가 거둔 것(scBackNote 가 방금 말한 것)은 본 장부 번호를 그 뒤로 옮긴다 — 남이 준 적립 줄에서 멈춘다(그것은 다음에 열 때 알린다) */
      st.ledgerMore = [{ id: 2, d_paid: 0, d_free: 20, reason: 'earn:win.proof', ref: 'claim:9', created_at: now },
        { id: 3, d_paid: 0, d_free: 3, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:501', created_at: now }];
      const { ctx: rctx, page: rp } = await newPage(true);
      rp.on('pageerror', (e) => errors.push('PAGEERROR([14-2] 돌아옴): ' + e.message));
      await rp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp);
      await rp.evaluate((u) => localStorage.setItem('sc-seen:' + u, JSON.stringify({ v: 1, cm: {}, tm: {}, gt: {}, led: 2, cl: '2026-12-22T10:00:00.5+00:00' })), UID);
      await rp.evaluate(() => { window.__bumps = []; const orig = window.scBump; window.scBump = (el, dir) => { window.__bumps.push([el && el.id, dir || '']); return orig(el, dir); }; });   // 알약 톡 잡기
      await rp.click('.nav-item[data-nav="community"]');
      await rp.waitForTimeout(1300);
      const t = await rp.evaluate(() => [((document.querySelector('#toast .toast-head') || {}).textContent || '') + ' · ' + ((document.querySelector('#toast .toast-sub') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || ''),
        window.__bumps.some(([id, dir]) => id === 'sc-purse' && dir === 'up')]);
      if (await rp.$('#toast.show .toast-undo')) await rp.click('#toast .toast-undo');
      await rp.waitForTimeout(1600);
      const went = await rp.evaluate(() => [currentScreen, ((document.querySelector('#sc-led-picks .chip[aria-pressed="true"]') || { dataset: {} }).dataset.v || ''), document.activeElement && document.activeElement.id,
        Array.from(document.querySelectorAll('#sc-ledger .sc-led .sc-row-num')).every((n) => /^\+/.test(n.textContent))]);
      /* 내가 거뒀다 — 장부에 내 돌려받음(4) 뒤로 남이 준 적립(5) · 본 번호 3 → scBackNote 가 말하고 그 뒤 돌려받음까지만 본 것으로(5 는 남긴다) */
      st.ledgerMore = [...st.ledgerMore, { id: 4, d_paid: 0, d_free: 2, reason: 'release:gating_join', ref: 'gating_post:61', idem: 'release:502', created_at: now },
        { id: 5, d_paid: 0, d_free: 10, reason: 'earn:post.best', ref: 'post:11', idem: 'e5', created_at: now }];
      const own = await rp.evaluate(async () => { scSeenLoad(); sc.seen.led = 3; scSeenSave(); const note = await scBackNote({ t: 0, f: 0, known: true }, 'gating_post:61'); await new Promise((r) => setTimeout(r, 600)); return [note, sc.seen.led]; });
      /* (R9 검토 ㉒) 서버가 돌려준 맡김(주선자 거절 · 기한 넘김 — reason 이 같은 'release:<종류>')이 내 물림보다 먼저 장부에 있으면 — 내 줄(물린 그 글 gating_post:61 · 7)만 빼고
         서버가 돌려준 줄(team_post:31 · 6)은 다음에 열 때 소식으로 남는다(전에는 돌려받은 줄을 다 넘어 그 소식이 사라졌다) · 내 줄 적어 둔 것은 다 본 뒤 비운다 */
      st.ledgerMore = [...st.ledgerMore, { id: 6, d_paid: 0, d_free: 3, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:503', created_at: now },
        { id: 7, d_paid: 0, d_free: 2, reason: 'release:gating_join', ref: 'gating_post:61', idem: 'release:504', created_at: now }];
      const mixOwn = await rp.evaluate(async () => { scSeenLoad(); sc.seen.led = 5; delete sc.seen.own; scSeenSave(); await scBackNote({ t: 0, f: 0, known: true }, 'gating_post:61');
        await new Promise((r) => setTimeout(r, 600)); return [sc.seen.led, (sc.seen.own || []).slice()]; });
      const rp2 = await rctx.newPage();
      rp2.on('pageerror', (e) => errors.push('PAGEERROR([14-2] 서버 돌려줌): ' + e.message));
      await rp2.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp2);
      await rp2.click('.nav-item[data-nav="community"]');
      await rp2.waitForTimeout(1300);
      const t3 = await rp2.evaluate((u) => { const o = JSON.parse(localStorage.getItem('sc-seen:' + u) || 'null') || {};
        return [((document.querySelector('#toast .toast-head') || {}).textContent || '') + ' · ' + ((document.querySelector('#toast .toast-sub') || {}).textContent || ''), o.led, o.own === undefined]; }, UID);
      /* (R9 검토 ㉑) 올린 인증·제보 시트에서 본 확인 때는 마이크로초까지 견준다 — 같은 밀리초 안 더 늦은 심사(…123999)는 본 것으로 옮기고 · 더 이른 것(…123001)은 그대로(새 소식 질의와 같은 눈금) */
      const usec = await rp2.evaluate(() => { scSeenLoad(); delete sc.seen.fresh; const was = sc.seen.cl;
        sc.seen.cl = '2026-12-22T10:00:00.123456+00:00'; scClaimsSeen([{ id: 21, status: 'approved', reviewed_at: '2026-12-22T10:00:00.123999+00:00' }]); const a = sc.seen.cl;
        scClaimsSeen([{ id: 22, status: 'rejected', reviewed_at: '2026-12-22T10:00:00.123001+00:00' }]); const b = sc.seen.cl;
        sc.seen.cl = was; scSeenSave(); return [a, b]; });
      await rctx.close();
      st.ledgerMore = []; st.claims = [];
      eq([t, went, own[0].includes('돌아왔어요'), own[1], mixOwn, t3, usec], [['맡긴 토큰 3개가 돌아왔어요 · 팀 지원', '내역', true], ['cwallet', 'in', 'cwallet-led-h', true], true, 4, [5, [7]], ['맡긴 토큰 3개가 돌아왔어요 · 팀 지원', 7, true],
        ['2026-12-22T10:00:00.123999+00:00', '2026-12-22T10:00:00.123999+00:00']],
        '🔴 (W10 · R9 검토 ㉒) 돌아온 토큰 한 줄 — 「맡긴 토큰 3개가 돌아왔어요 · 팀 지원」 + 「내역」 · 알약이 위로 톡 · 「내역」 → 지갑 전체의 받음 칩(들어온 줄만 · 초점은 내역 머리) · 🔴 내가 거둔 것(알림이 방금 말한 것 · 그 글의 돌려받은 줄)은 본 장부 번호를 내 돌려받음까지 옮긴다 — 남이 준 적립 줄(5)에서 멈춘다 · 서버가 돌려준 줄(6)이 내 줄(7)보다 먼저면 본 번호는 그대로 두고 내 줄만 따로 적어 — 다음에 열면 서버가 돌려준 3 만 소식(내 줄은 빼고 · 적어 둔 것은 비운다) · (㉑) 올린 인증·제보 시트에서 본 확인 때는 마이크로초까지 견준다(같은 밀리초 안 더 늦은 심사는 옮기고 더 이른 것은 그대로)',
        [t, went, own, mixOwn, t3, usec]);
    }
});

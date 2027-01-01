/* 커뮤니티 화면 검사 — [7] 대화방  (verify-social.js 에서 나눔 · 2026-12-23)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일(2026-12-23) — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.

   보는 것
     [7] 대화방 — 주기적으로 묻고, 나오면 멈춘다 · 과팅 방의 안전 세 줄 · 신고 시트(까닭을 미리 고르지 않는다)
         · (R2) 대화 목록은 탭이 아니라 머리줄 대화 단추 → #screen-crooms(‹ 로 돌아오면 초점은 그 단추) · 못 받음 · 빈 꼴(갈 곳 둘)
         · (R6 · 대화 P0 · synthesis 4-3)
           CH-11 목록 한 줄 — 닻(팀·학팅·매칭) · 종류 낱말 한 번 · 시각 「오후 3:05」 · 「나: 」 · 채운 알약 · 닫힌 방은 맨 아래 「지난 대화 n」
           CH-01 방은 제 화면(#screen-croom) — 시트 아님 · 아래 탭·마스코트 숨김 · 말 자리가 남은 높이 · ‹ 로 나오면 묻기를 멈춘다 · 닫힌 방은 「닫힌 대화방이에요」 · 시트를 띄워도 묻기는 계속(처음부터 다시 받지 않는다)
           CH-02 원래 글 띠 — 팀(모집 글 → 모집 글 화면 · 같은 방을 다시 열면 그 방으로 돌아감) · 학팅(「3:3 · 홍대 · 주말 저녁」 · 성사 → 과팅 글 화면(R7) · 「대화방 열기」 없음) · 매칭(누르지 않음) · 지워진 글
           CH-03 말 길게 누르기(진짜 손가락 0.45초 · 짧게 떼면 안 뜸 · 1.2초 누르다 떼도 메뉴가 안 닫힘 · 오른쪽 클릭 · Enter) → 「복사 · 신고」(내 말은 복사만) · 복사·닫기 뒤 초점은 그 말 · 말풍선에 「신고」 글자 없음
           CH-04 방 메뉴 — 참여자(2인 · 여섯) · 남의 줄 「차단」 두 번 → room_block · 「차단함」에 초점 · 막은 사람의 말이 빠짐 · 나가기 두 번(결과 한 줄) → 목록 · 머리에 「나가기」 없음
           CH-05 최근 말부터(order=id.desc) · 날짜 알약(선 없음) · 「여기부터 안 읽음」(끝에서 n 번째 남의 말 위 · 위쪽 1/3) · 맨 위 → 이전 말(id=lt · 보던 자리 ±4px) · 위를 읽는 중 「새 말 n」
           CH-06 받는 쪽 경고 — 남의 연락처 말 아래 한 줄(같은 사람이 이어 쓴 것은 첫 번째만 · 내 말엔 없음) · 「신고」 → 그 말 신고 시트
           R5 검토 ① 보내기·메뉴 뒤 초점 · ③ 늦게 온 답이 다른 방에 그려지지 않는다(첫 받기 · 이전 말) · ⑥ 320px 에서 넘치지 않는다
         · (R6 검토) 머리 = 누구와(2인 방 상대 닉네임·학교 · 여럿 방 닉네임·n명 — 띠와 같은 글자를 되풀이하지 않는다) · 목록 사본이 낡아도 열면 room_read ·
           click 없는 길게 누르기 뒤 새로 누른 「복사」는 안 먹힌다 · 같은 사람이 이어 말해도 앞 말 칸을 갈지 않는다 · 방을 scNav 없이 떠나도 목록은 30초 확인 때 다시 그려진다
     [7-2] (재설계 R9a · 대화 P1) CH-11 칩(D31 — 다섯 이상 · 갈래 둘) · R6 남은 일 ① 「대화 상대 없음」 · CH-15 첫 방 막대(팀 · 매칭 · 안전 세 줄 · 2인 차단 · ✕ · 첫 말) ·
           CH-14 말 고르기 신고(막대 · 방 메뉴 · 셋까지 · 키보드 · 말마다 report_create · 알림의 차단) · CH-16 동그란 보내기 · CH-17(초점 테두리 · 대비 · 글자 200% · 320px) ·
           R6 남은 일 ② 덮인 사이 · 다시 받는 사이 늦게 실패/성공한 보내기
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[6] 을 마친 학생(FILL.verified·board·gating — 성인 확인 · 과팅 프로필) — 로그인한 채 켜고 커뮤니티를 연다. 방 41 의 안 읽은 말 1 은 그대로(이 파일이 읽는다).
   🔴 대화의 새 검사는 이 파일에 더한다 · 진짜 손가락 누르기는 CDP 터치(Input.dispatchTouchEvent — 포인터 이벤트가 같이 난다 · 그래서 컨텍스트에 hasTouch).

   실행: CHROME_PATH=... node verify/verify-social-chat.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, HOSTILE, received, st, rpcs, lastRpc, runSocial } = require('./social-harness.js');

runSocial({ title: '커뮤니티 화면 검증 — 대화방', fill: ['verified', 'board', 'gating'], minSent: 10 }, async ({ onPort, newPage, settle, shot, sheetText }) => {
    /* ───────────── 준비 — 로그인한 채 켜고 커뮤니티를 연다(한 파일이던 때 [3] 이 열어 둔 화면) ───────────── */
    const { ctx, page } = await newPage(true, { hasTouch: true });
    const cdp = await ctx.newCDPSession(page);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);

    const msgQ = (room, re) => received.filter((r) => r.path === '/rest/v1/room_messages_v' && new RegExp(`(?:^|&)room_id=eq\\.${room}(?:&|$)`).test(r.query) && (!re || re.test(r.query))).length;
    const firstQ = (room) => msgQ(room, /(?:^|&)order=id\.desc(?:&|$)/);   // 방을 처음부터 받은 횟수(최근 말부터)
    const pollQ = (room) => msgQ(room, /(?:^|&)id=gt\./);                   // 새 말 묻기
    const allMsgQ = () => received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    const sheetUp = () => page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'));
    const closeIt = async () => { await page.evaluate(() => closeSheet()); await page.waitForTimeout(350); };
    const back = async () => { await page.click('#screen-croom .sub-back'); await page.waitForTimeout(600); };
    const openRoom = async (id) => { await page.click(`#crooms-body .sc-room-row[data-room="${id}"]`); await page.waitForTimeout(900); };
    /* 진짜 손가락(CDP 터치 — 포인터 이벤트가 같이 난다) — sel 가운데를 ms 동안 누르고 뗀다 */
    const touchHold = async (sel, ms) => {
      const at = await page.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
      await page.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(250);
    };
    const menuRows = () => page.$$eval('#detail-sheet .sc-menu-item', (els) => els.map((e) => e.textContent.trim()));
    const colorOf = (prop) => page.evaluate((p) => { const x = document.createElement('i'); x.style.color = `var(${p})`; document.body.appendChild(x); const c = getComputedStyle(x).color; x.remove(); return c; }, prop);
    const K = ['일', '월', '화', '수', '목', '금', '토'];
    /* 앱 규칙(social.js scDayLabel) 그대로 — 올해가 아니면 「2026년 12월 31일」(요일 없음). 해가 바뀐 첫 며칠(1월 1일의 어제)에 이 검사만 빨갛던 것을 고쳤다(2027-01-01 · 경보 #946) */
    const dayLabel = (off) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() === new Date().getFullYear() ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${K[d.getDay()]}요일` : `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
    const toastHead = () => page.evaluate(() => ((document.querySelector('#toast .toast-head') || document.getElementById('toast')).textContent || '').trim());

    console.log('\n[7] 대화방');
    {
      /* 대화는 탭이 아니다(D1) — 머리줄 대화 단추 → 대화 목록 화면(#screen-crooms · S1 · CH-11 의 자리).
         아이폰처럼 누른 단추에 초점이 안 가도(스크립트로 누름 · 초점은 문서 맨 앞) ‹ 로 돌아오면 초점이 그 단추로 — 누른 단추를 scNav 에 넘긴다(R1 검토 반영의 from) */
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-chat').click(); });
      await page.waitForTimeout(700);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('crooms-h').textContent, document.activeElement && document.activeElement.id, document.querySelectorAll('#crooms-body .sc-room-row').length,
        document.getElementById('bottom-nav').hidden, document.querySelector('.nav-item.active').dataset.nav]),
        ['crooms', '대화', 'crooms-h', 2, false, 'community'], '🔴 머리줄 대화 단추를 누르면 대화 목록 화면이 열린다(탭이 아니다) · 제목에 초점 · 아래 탭은 보이고 「커뮤니티」가 켜진 채');
      ok(/디자이너 구해요/.test(await page.innerText('#crooms-body')), '대화 목록에 방이 보인다');
      ok(await page.isVisible('.nav-item[data-nav="community"] .nav-dot'), '안 읽은 말이 있으면 아래 탭에 점이 뜬다');
      eq([await page.$eval('#crooms-body .sc-room-row .sc-room-unread', (e) => e.textContent.replace(/\s+/g, ' ').trim()), await page.evaluate(() => [document.getElementById('sc-chat').getAttribute('aria-label'), document.getElementById('sc-chat-n').textContent])],
        ['안 읽은 말 1', ['대화, 안 읽은 말 1', '1']], '🔴 안 읽은 말이 **몇 개인지** 방 줄에 적히고 머리줄 대화 단추에도 숫자가 뜬다(낭독기 「대화, 안 읽은 말 1」)');
      /* (CH-11) 한 줄 해부 — 왼쪽 닻(방이 생긴 까닭) · 이름(여럿 방만 인원) · 시각 「오후 3:05」(「8분 전」처럼 다시 그릴 때 안 바뀐다) · 내 말이면 「나: 」 · 채운 알약(강조색 바탕) ·
         학팅 방 줄에 「학팅」 낱말은 한 번(닻) — 전에는 「과팅 3:3 학팅」처럼 종류가 두 번이고 학팅도 「과팅」이라 불렀다 */
      const accent = await colorOf('--accent');
      const rows = await page.$$eval('#crooms-body .sc-room-row', (els) => els.map((e) => {
        const t = (sel) => ((e.querySelector(sel) || {}).textContent || '').replace(/^[,\s]+/, '').trim();
        const pill = e.querySelector('.sc-room-unread');
        return [e.dataset.room, ((e.querySelector('.sc-room-anchor') || {}).firstChild || {}).textContent || '', t('.sc-room-name b'), t('.sc-room-name small'),
          t('.sc-room-when'), t('.sc-room-last'), pill ? getComputedStyle(pill).backgroundColor : null, (e.innerText.match(/학팅|과팅/g) || []).length];
      }));
      eq(rows.map((r) => [r[0], r[1], r[2], r[3], /^(오전|오후) \d{1,2}:\d{2}$/.test(r[4]), r[5], r[6] === null ? null : r[6] === accent, r[7]]),
        [['41', '팀', '디자이너 구해요', '', true, '안녕하세요', true, 0], ['42', '학팅', '3:3', '6명', true, '나: 카톡은 나중에요', null, 1]],
        '🔴 (CH-11) 목록 한 줄 — 닻(팀 · 학팅) · 이름(2인 방은 인원 없음 · 여럿 방 「6명」) · 시각 「오후 3:05」 꼴 · 내가 한 마지막 말은 「나: 」 · 안 읽은 수는 **채운** 알약(강조색 바탕) · 「학팅」 낱말은 한 번', rows);
      await page.click('#screen-crooms .sub-back');
      await page.waitForTimeout(500);
      eq(await page.evaluate(() => [currentScreen, document.activeElement && document.activeElement.id]), ['community', 'sc-chat'],
        '🔴 ‹ 로 돌아오면 커뮤니티 그대로 · 초점은 대화 단추로(누른 단추를 넘긴다 — 아이폰은 누른 단추에 초점을 주지 않는다)');
      await page.click('#sc-chat');
      await page.waitForTimeout(700);
    }

    /* ───────── (CH-01) 방은 제 화면 ───────── */
    const f41 = firstQ(41);
    await openRoom(41);
    eq(await page.evaluate(() => [document.getElementById('sc-chat-n').hidden, document.getElementById('sc-chat').getAttribute('aria-label'), !document.querySelector('#crooms-body .sc-room-row[data-room="41"] .sc-room-unread')]),
      [true, '대화', true], '… 방을 열어 읽으면 머리줄 숫자와 (방 밑에 깔린) 대화 목록 줄의 숫자가 바로 사라진다');
    {
      const v = await page.evaluate(() => {
        const head = document.querySelector('#screen-croom .sc-page-head'), foot = document.getElementById('croom-foot'), body = document.getElementById('croom-body');
        const fab = document.querySelector('.chat-fab');
        return [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('bottom-nav').hidden, !fab || getComputedStyle(fab).display === 'none',
          document.getElementById('croom-h').textContent, document.getElementById('croom-sub').textContent, document.activeElement && document.activeElement.id,
          /* 말 자리가 머리 밑(머리줄 바깥 여백만큼)부터 입력 줄 바로 위까지 · 입력 줄은 화면 바닥 — 말이 둘뿐이어도(CH-01 ②) */
          (() => { const h = head.getBoundingClientRect(), b = body.getBoundingClientRect(), f = foot.getBoundingClientRect();
            return b.top - h.bottom <= 24 && f.top - b.bottom <= 4 && Math.abs(f.bottom - window.innerHeight) <= 2; })(),
          /나가기/.test(head.innerText)];
      });
      eq(v, ['croom', false, true, true, '나래', '한국대학교', 'croom-h', true, false],
        '🔴 (CH-01) 방 줄을 누르면 시트가 아니라 방 화면(#screen-croom) — 아래 탭·마스코트 숨김 · 🔴 (R6 검토) 머리 = 누구와 — 2인 방은 첫 줄 상대 닉네임 · 둘째 줄 상대 학교 · 제목에 초점 · 말 자리가 남은 높이 전부 · 🔴 (CH-04) 머리에 「나가기」 글자 없음', v);
    }
    eq([firstQ(41) - f41, msgQ(41, /(?:^|&)id=gt\.0(?:&|$)/)], [1, 0], '🔴 (CH-05) 처음엔 최근 말부터 한 번 받는다(order=id.desc) — 가장 오래된 말부터(id=gt.0) 받지 않는다');
    ok((await page.innerText('#sc-msgs')).includes(HOSTILE) && await page.evaluate(() => !window.__xss && document.querySelectorAll('#sc-msgs img, #croom-origin img').length === 0), '🔴 남이 보낸 말의 태그가 요소가 되지 않는다(말 목록 · 원래 글 띠)');
    {
      /* (CH-02) 원래 글 띠 — 팀 · 모집 글 제목(남이 쓴 글자 — 태그가 요소가 되지 않는다) · 「모집 중」 · 누르는 띠 · 머리줄 안에 있어 말을 넘겨도 늘 붙어 있다 */
      const o = await page.evaluate(() => { const el = document.getElementById('croom-origin'), b = el && el.querySelector('button.sc-origin');
        const sum = b && b.querySelector('.sc-origin-sum'), state = b && b.querySelector('.sc-origin-state'), go = b && b.querySelector('.sc-go');
        return [!!el && !el.hidden, !!b, b ? b.querySelector('.sc-kind').textContent : '', sum ? sum.textContent : '', state ? state.textContent.replace(/^[,\s]+/, '') : '',
          !!el && !!el.closest('.sub-header-stick'),
          /* 긴 제목은 말줄임 — 「모집 중 ›」은 화면 안에 남는다(전에는 띠가 글자 길이만큼 늘어 오른쪽 밖으로 밀렸다) */
          !!sum && sum.scrollWidth > sum.clientWidth, !!go && go.getBoundingClientRect().right <= document.documentElement.clientWidth && !!el && el.getBoundingClientRect().right <= document.documentElement.clientWidth]; });
      eq(o, [true, true, '팀', `디자이너 구해요 ${HOSTILE}`, '모집 중', true, true, true], '🔴 (CH-02) 방 머리 아래 원래 글 띠 — 「팀」 · 모집 글 제목 · 「모집 중」 · 누르는 띠 · 머리줄 안(말을 넘겨도 늘 붙어 있다) · 긴 제목은 말줄임(「모집 중 ›」은 화면 안)', o);
      /* (R6 검토) 머리 = 누구와 · 띠 = 무엇 때문에 — 같은 글자를 두 번 보이지 않는다. 전에는 머리 첫 줄이 방 이름(팀 방 = 모집 글 제목)이라
         「디자이너 구해요」가 머리와 띠에 둘 다 있었다(사진 15 — 당근·카카오·인스타는 머리 = 상대 이름 · 띠 = 물건·글) */
      const dup = await page.evaluate(() => { const h = document.getElementById('croom-h').textContent.trim(), s = ((document.querySelector('#croom-origin .sc-origin-sum') || {}).textContent || '').trim();
        return [h, s, !!h && !!s && (s.includes(h) || h.includes(s))]; });
      ok(!dup[2], '🔴 (R6 검토) 머리 첫 줄과 원래 글 띠가 같은 글자를 되풀이하지 않는다(머리 = 누구와 · 띠 = 무엇 때문에)', dup);
    }
    await shot(page, 'room');
    eq(await page.evaluate(() => {
      const msgs = [...document.querySelectorAll('#sc-msgs .sc-msg')];
      const day = document.querySelector('#sc-msgs .sc-day'), mark = document.querySelector('#sc-msgs .sc-unread-mark');
      return [msgs.length, mark ? [mark.textContent, mark.nextElementSibling && mark.nextElementSibling.dataset.msg] : null, document.querySelectorAll('#sc-msgs .sc-msg [data-sc], #sc-msgs .sc-msg .btn-link').length,
        document.querySelectorAll('#sc-msgs .sc-day').length, day ? day.textContent : '', day ? getComputedStyle(day).borderTopWidth : '',
        msgs.map((m) => (m.querySelector('.sr-only') || {}).textContent || '').map((t) => t.split(', ')[0]), document.getElementById('sc-msgs').getAttribute('role'), document.getElementById('sc-msg-go').getAttribute('aria-disabled')];
    }), [2, ['여기부터 안 읽음', '51'], 0, 1, dayLabel(0), '0px', ['나래', '나래'], 'log', 'true'],
      '🔴 (CH-05) 안 읽은 말 1 로 열면 「여기부터 안 읽음」이 끝에서 첫째 남의 말 위 · 그날 첫 말 위 날짜 알약 「12월 7일 일요일」(선 없음) · 🔴 (CH-03) 말풍선에 「신고」 글자가 없다 · 말마다 낭독기에 보낸 사람·시각(묶음 가운데 말도) · 말 목록은 role=log · 빈 칸이면 「보내기」는 꺼진 꼴');

    /* ───────── (CH-03) 말 길게 누르기 → 복사 · 신고 ───────── */
    {
      await touchHold('#sc-msgs .sc-msg[data-msg="51"]', 300);
      const shortTap = await sheetUp();
      await touchHold('#sc-msgs .sc-msg[data-msg="51"]', 560);
      const held = [await sheetUp(), await menuRows(), await page.$eval('#detail-sheet .sc-msg-quote', (e) => [e.querySelector('p').textContent, e.querySelector('small').textContent.split(' · ')[0]]).catch(() => null),
        await page.$eval('#detail-sheet .sc-menu-item.danger', (e) => getComputedStyle(e).color).catch(() => '')];
      const red = await colorOf('--red');
      /* 메뉴가 떠 있는 동안에도 방은 계속 묻는다 — 처음부터 다시 받지 않는다(전에는 신고 시트가 방을 밀어내 다시 받았다 · CH-01 ⑥) */
      const p0 = pollQ(41), f0 = firstQ(41);
      await page.waitForTimeout(4500);
      const during = [pollQ(41) > p0, firstQ(41) - f0];
      await page.evaluate(() => { window.__copied = null; navigator.clipboard.writeText = async (t) => { window.__copied = t; }; });
      if (await page.isVisible('#detail-sheet [data-sc="msg-copy"]')) await page.click('#detail-sheet [data-sc="msg-copy"]');   // 메뉴가 안 떴으면(꼴이 깨지면) 아래 대조가 빨개진다 — 검사는 멈추지 않는다
      await page.waitForTimeout(500);
      const copied = await page.evaluate(() => [window.__copied, document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.dataset.msg]);
      copied.splice(1, 0, await toastHead());
      eq([shortTap, held[0], held[1], held[2], held[3] === red, during, copied],
        [false, true, ['복사', '신고', '닫기'], [`안녕하세요 ${HOSTILE}`, '나래'], true, [true, 0], [`안녕하세요 ${HOSTILE}`, '복사했어요', false, '51']],
        '🔴 (CH-03) 남의 말을 진짜 손가락으로 0.45초 넘게 누르면 말 메뉴(그 말 인용 · 「나래 · 시각」 · 복사 · 신고(빨강) · 닫기) — 0.3초 만에 떼면 안 뜬다 · 메뉴가 떠 있어도 방은 계속 묻고 처음부터 다시 받지 않는다 · 「복사」 → 그 말이 복사되고 「복사했어요」 · 메뉴가 내려가면 초점은 그 말로', [shortTap, held, during, copied]);
    }
    {
      /* 오래 누르다 뗀 손 — 브라우저는 손을 떼면 그 자리에 click 을 낸다(잰 것: Chrome 터치 · 0.56초도 1.2초도 — 그 자리는 이제 시트 뒤 막이다).
         🔴 전에는 먹는 창을 메뉴가 뜬 때(0.45초)부터 0.5초만 세어, 1초 넘게 누른 손의 click 이 막을 눌러 메뉴가 뜨자마자 닫혔다
         (막 뜬 「복사」·「신고」 위였으면 그것을 눌렀다) — 먹는 창은 손을 뗀 때부터 */
      await page.evaluate(() => { window.__copied = null; });
      await touchHold('#sc-msgs .sc-msg[data-msg="51"]', 1200);
      await page.waitForTimeout(150);
      const after = [await sheetUp(), await menuRows(), await page.evaluate(() => window.__copied)];
      if (after[0]) await closeIt();
      eq(after, [true, ['복사', '신고', '닫기'], null], '🔴 (CH-03) 1.2초 누르다 떼도 말 메뉴는 그대로 떠 있다 — 손을 뗄 때 오는 click 이 시트 뒤 막(·메뉴 줄)을 누르지 않는다(먹는 창은 손을 뗀 때부터)', after);
    }
    {
      /* (R6 검토) 손을 떼도 click 이 안 오는 길게 누르기(아이폰 — 길게 누른 손은 대개 click 을 안 낸다)에서는 먹는 창이 열린 채 남는다 —
         그 사이 **새로** 누른 「복사」까지 먹으면 안 된다(전에는 뗀 때부터 0.5초 안의 누름을 무엇이든 먹었다 · 새 손가락이 닿으면 창을 닫는다).
         합성 pointer 이벤트로 click 없는 길게 누르기(1초 — 메뉴가 다 올라와 멈춘 뒤 뗀다)를 만들고, 뗀 뒤 곧바로 「복사」 자리를 진짜로 누른다
         (Playwright 의 click 은 움직임이 멎기를 기다려 창을 넘길 수 있어 좌표로 누른다 · 뗀 뒤 몇 ms 만에 눌렀는지도 잰다 — 창 밖이면 이 검사는 헛돈다) */
      await page.evaluate(() => { window.__copied = null; window.__clickAt = 0; navigator.clipboard.writeText = async (t) => { window.__copied = t; };
        if (!window.__clickSpy) { window.__clickSpy = true; window.addEventListener('click', () => { if (!window.__clickAt) window.__clickAt = Date.now(); }, true); } });
      await page.evaluate(() => new Promise((res) => {
        const el = document.querySelector('#sc-msgs .sc-msg[data-msg="51"]');
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y };
        el.dispatchEvent(new PointerEvent('pointerdown', o));
        setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', o)); window.__upAt = Date.now(); window.__clickAt = 0; res(); }, 1000);
      }));
      const at = await page.$eval('#detail-sheet.show [data-sc="msg-copy"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).catch(() => null);
      if (at) await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(400);
      const got = await page.evaluate(() => [window.__copied, document.getElementById('detail-sheet').classList.contains('show'), window.__clickAt ? window.__clickAt - window.__upAt : -1]);
      if (got[1]) await closeIt();
      eq([!!at, got[2] >= 0 && got[2] < 450, got[0], got[1]], [true, true, `안녕하세요 ${HOSTILE}`, false],
        '🔴 (R6 검토 · CH-03) 손을 떼도 click 이 안 오는 길게 누르기 뒤 0.45초 안에 새로 누른 「복사」는 먹히지 않는다 — 먹는 창은 뗀 손의 click 몫(새 손가락이 닿으면 닫는다)', [at, got]);
    }
    {
      /* 오른쪽 클릭 · 말에 머문 채 Enter 도 같은 메뉴(낭독기 · 키보드 · CH-17) — 「닫기」면 초점은 그 말로 */
      await closeIt();
      await page.click('#sc-msgs .sc-msg[data-msg="50"]', { button: 'right' });
      await page.waitForTimeout(400);
      const right = [await sheetUp(), await menuRows()];
      if (await page.isVisible('#detail-sheet .sc-menu-close')) await page.click('#detail-sheet .sc-menu-close');
      await page.waitForTimeout(400);
      const backFocus = await page.evaluate(() => document.activeElement && document.activeElement.dataset.msg);
      await page.focus('#sc-msgs .sc-msg[data-msg="51"]');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const enter = [await sheetUp(), await page.$eval('#detail-sheet .sc-msg-quote p', (e) => e.textContent).catch(() => '')];
      await closeIt();
      eq([right, backFocus, enter], [[true, ['복사', '신고', '닫기']], '50', [true, `안녕하세요 ${HOSTILE}`]],
        '🔴 (CH-03) 오른쪽 클릭으로도 · 말에 머문 채 Enter 로도 같은 말 메뉴 · 「닫기」면 초점은 그 말로');
    }

    /* ───────── 보내기 ───────── */
    await page.fill('#sc-msg-in', '010-1111-2222 로 연락 주세요');
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(300);
    eq(rpcs('room_send').length, 0, '연락처를 적으면 한 번 멈춰 세운다(바로 안 나간다)');
    await page.fill('#sc-msg-in', '반갑습니다');
    await page.evaluate(() => { window.__blurs = 0; document.getElementById('sc-msg-in').addEventListener('blur', () => { window.__blurs++; }); });
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(500);
    eq([lastRpc('room_send') && lastRpc('room_send').body, await page.evaluate(() => [document.activeElement && document.activeElement.id, window.__blurs]), await page.$eval('#sc-msg-go', (b) => b.getAttribute('aria-disabled'))],
      [{ p_room: 41, p_body: '반갑습니다' }, ['sc-msg-in', 0], 'true'], '말하기 — 방 번호와 말만 보낸다 · 🔴 (R5 검토 ①) 「보내기」를 눌러도 초점이 입력칸을 한 번도 떠나지 않는다(휴대폰 키보드가 내려가지 않게) · 칸이 비면 「보내기」는 다시 꺼진 꼴');
    const pollsBefore = allMsgQ();
    await page.waitForTimeout(4600);
    eq(await page.$$eval('#sc-msgs .sc-msg-body', (els) => els.filter((e) => e.textContent === '반갑습니다').length), 1, '🔴 보낸 말은 다음 확인 뒤에도 한 번만 보인다(진짜 번호로 돌아온 내 말이 한 번 더 붙던 결함 — 리뷰 12번)');
    /* 이름·시각 칸은 늘 있고 묶음 클래스로 숨는다(R6 검토 — 낭독기가 앞 말을 다시 읽지 않게) — 그래서 **보이는** 것만 센다(눈에 보이는 것이 이 검사의 뜻) */
    eq(await page.evaluate(() => { const vis = (e) => e.offsetParent !== null;
      return [!!document.querySelector('#sc-msgs .sc-unread-mark'), [...document.querySelectorAll('#sc-msgs .sc-msg-who')].filter(vis).map((e) => e.textContent), [...document.querySelectorAll('#sc-msgs .sc-msg-when')].filter(vis).length,
        [...document.querySelectorAll('#sc-msgs .sc-msg')].map((m) => [m.classList.contains('head'), m.classList.contains('tail')])]; }),
      [false, ['나래'], 2, [[true, false], [false, true], [true, true]]],
      '🔴 같은 사람이 이어서 한 말은 한 묶음 — 이름은 맨 위에 한 번 · 시각은 맨 아래에 한 번 보인다(내 말은 따로 한 묶음) · 🔴 (CH-05) 내가 말하면 「여기부터 안 읽음」이 사라진다(묶음을 가르던 줄도)');
    const pollsOpen = allMsgQ();
    ok(pollsOpen > pollsBefore, '방이 열려 있는 동안 새 말을 주기적으로 묻는다', [pollsBefore, pollsOpen]);
    {
      /* 내 말을 길게 누르면 「복사」(내 말은 신고할 수 없다) · (재설계 R10 · CH-13) 보낸 지 10분 안의 말이면 「지우기」가 더 있다 — 10분이 지난 말은 아래 학팅 방(64)에서 */
      await touchHold('#sc-msgs .sc-msg.me[data-msg="52"]', 560);
      const mine = await menuRows();
      await closeIt();
      eq(mine, ['복사', '지우기', '닫기'], '(CH-03 · R10 CH-13) 방금 보낸 내 말의 메뉴는 「복사」 · 「지우기」 · 닫기(신고 없음)');
    }

    /* ───────── (CH-02 · S13) 원래 글 띠 → 모집 글 화면 → 같은 방을 다시 열면 그 방으로 돌아간다(새로 쌓지 않는다) ───────── */
    {
      const f0 = firstQ(41);
      await page.click('#croom-origin .sc-origin');
      await page.waitForTimeout(900);
      const onPost = await page.evaluate(() => [currentScreen, sc.nav.length]);
      await page.evaluate(() => scOpenRoom(41));
      await page.waitForTimeout(800);
      const backIn = await page.evaluate(() => [currentScreen, sc.nav.length, document.getElementById('croom-body').dataset.room, document.getElementById('sc-msgs').textContent.includes('반갑습니다')]);
      eq([onPost[0], backIn[0], backIn[1], backIn[2], backIn[3], firstQ(41) - f0], ['cteam', 'croom', onPost[1] - 1, '41', true, 0],
        '🔴 (CH-02 · S13) 원래 글 띠를 누르면 그 모집 글 화면 · 거기서 같은 방을 다시 열면 새로 쌓지 않고 그 방으로 돌아간다(다시 받지 않는다 — 보던 말 그대로)', [onPost, backIn]);
    }

    /* ───────── (CH-04) 방 메뉴 — 참여자 · 차단 · 나가기 ───────── */
    {
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => [
        ((document.querySelector('#detail-sheet #sc-pm-h') || {}).textContent || '').trim(),
        [...document.querySelectorAll('#detail-sheet .sc-pm-row')].map((r) => [r.querySelector('b').textContent, ((r.querySelector('small') || {}).textContent || ''), !!r.querySelector('.sc-tag.ok'), !!r.querySelector('[data-sc="room-block"]')]),
        [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => b.textContent.trim()),
        !!document.querySelector('#detail-sheet .sc-safety')]);
      const leaveColor = await page.$eval('#detail-sheet [data-sc="team-leave"]', (b) => getComputedStyle(b).color);
      eq([m, leaveColor === await colorOf('--red')], [['참여자 2', [['나래', '한국대학교', false, true], ['가람', '한국외국어대학교', true, false]], ['신고', '알림 끄기', '팀에서 나가기', '닫기'], false], true],
        '🔴 (CH-04) 방 메뉴 — 「참여자 2」 · 닉네임 · 학교 · 내 줄은 「나」(차단 없음) · 남의 줄 「차단」 · (CH-14 · R9a) 「신고」(말 고르기) · (R10 · CH-10) 「알림 끄기」 · 맨 밑 (R10 · RC-13) 팀원은 「팀에서 나가기」(빨강 — 방만 나가는 길이 아니다) · 「닫기」 · 팀 방에는 만남 안전 줄 없음', m);
      const b0 = rpcs('room_block').length;
      await page.click('#detail-sheet [data-sc="room-block"][data-no="1"]');
      await page.waitForTimeout(250);
      const arm = [await page.$eval('#detail-sheet [data-sc="room-block"][data-no="1"]', (b) => b.textContent.trim()), rpcs('room_block').length - b0];
      await page.click('#detail-sheet [data-sc="room-block"][data-no="1"]');
      await page.waitForTimeout(1200);
      const done = await page.evaluate(() => [((document.querySelector('#detail-sheet #sc-pm-1') || {}).textContent || '').trim(), document.activeElement && document.activeElement.id,
        [...document.querySelectorAll('#sc-msgs .sc-msg-body')].map((e) => e.textContent)]);
      eq([arm, rpcs('room_block').length - b0, (lastRpc('room_block') || {}).body, done], [['한 번 더 누르면 차단해요', 0], 1, { p_room: 41, p_no: 1 }, ['차단함', 'sc-pm-1', ['반갑습니다']]],
        '🔴 (CH-04) 참여자 줄 「차단」은 두 번 — 첫 누름은 글자만(요청 0) · 둘째에 {p_room, p_no}(방 자리 번호 — 계정 번호는 앱에 없다) 한 번 · 그 줄은 「차단함」(초점도 그리로 — 누른 단추가 사라진다) · 막은 사람의 말이 방에서 빠진다', [arm, done]);
      const l0 = rpcs('room_leave').length + rpcs('team_member_leave').length;
      await page.click('#detail-sheet [data-sc="team-leave"]');
      await page.waitForTimeout(250);
      eq([rpcs('room_leave').length + rpcs('team_member_leave').length - l0, await page.$eval('#detail-sheet [data-sc="team-leave"]', (b) => b.textContent.trim()), await page.isVisible('#sc-leave-note'), (await page.textContent('#sc-leave-note')).trim()],
        [0, '한 번 더 누르면 나가요', true, '나가면 이 방 말을 볼 수 없어요 · 맡긴 토큰은 돌아오지 않아요'],
        '🔴 「팀에서 나가기」는 한 번 눌러서는 나가지 않는다(되돌릴 수 없는 일 — 두 번 눌러야 한다) · 첫 누름에 결과 한 줄 「나가면 이 방 말을 볼 수 없어요 · 맡긴 토큰은 돌아오지 않아요」(RC-13 값 줄)');
      await page.click('#detail-sheet .sc-menu-close');
      await page.waitForTimeout(400);
      eq(await page.evaluate(() => document.activeElement && document.activeElement.dataset.sc), 'room-menu', '… 「닫기」면 초점은 방 메뉴 단추로');
      st.roomBlocked = {};
    }
    {
      /* ‹ 로 나오면 묻기를 멈춘다(CH-01 ④) — 방 화면이 숨으면 확인 고리가 스스로 선다 */
      await back();
      const pollsClosed = allMsgQ();
      await page.waitForTimeout(4600);
      eq([await page.evaluate(() => currentScreen), allMsgQ() - pollsClosed], ['crooms', 0], '🔴 ‹ 로 방에서 나오면 목록으로 · 그 뒤 더 묻지 않는다');
    }

    /* ───────── 학팅 방 — 만남 안전 · 원래 글(성사) · 받는 쪽 경고(CH-06) · 신고 시트 ───────── */
    await openRoom(42);
    {
      /* 말을 줄이는 회차가 지우면 안 되는 말 — 만남 안전 · 신고(2026-12-06 말 다듬기 리뷰). (CH-15 · 재설계 R9a) 세 줄은 말 목록 맨 위 접힌 상자에서
         첫 방 막대로 자리를 옮겼다 — 내가 이미 말한 이 방(42)에는 막대가 없고 세 줄은 방 메뉴에 늘 있다(아래 · 글자 잠금은 첫 방 46 의 막대와 이 방 메뉴에서 잰다) */
      const v = await page.evaluate(() => [document.querySelectorAll('#croom-body .sc-safety').length, !!document.getElementById('croom-first') && document.getElementById('croom-first').hidden]);
      eq(v, [0, true], '(CH-15) 내가 이미 말한 과팅 방에는 첫 방 막대가 없고 말 목록 위 안전 상자도 없다(세 줄은 방 메뉴에 늘 있다)', v);
      const o = await page.evaluate(() => { const b = document.querySelector('#croom-origin button.sc-origin');
        return [document.getElementById('croom-h').textContent, document.getElementById('croom-sub').textContent, b ? b.querySelector('.sc-kind').textContent : '', b ? b.querySelector('.sc-origin-sum').textContent : '',
          b ? b.querySelector('.sc-origin-state').textContent.replace(/^[,\s]+/, '') : '', (document.querySelector('#screen-croom .sc-page-head').textContent.match(/학팅|과팅/g) || []).length]; });
      eq(o, ['다온, 유나, 소이, 나무, 바다', '6명', '학팅', '3:3 · 홍대 · 주말 저녁', '성사', 1],
        '🔴 (CH-02 · R6 검토) 학팅 방 — 머리 = 누구와(여럿 방은 남은 사람 닉네임 · 둘째 줄 「6명」) · 원래 글 띠 「학팅 · 3:3 · 홍대 · 주말 저녁 · 성사」 · 머리줄 전체에서 종류 낱말은 한 번(전에는 머리 「3:3 학팅」과 띠가 겹쳤다)', o);
      /* (CH-06) 받는 쪽 경고 — 다온이 이어서 쓴 연락처 말 둘(61 · 62)은 첫 번째 아래에만 · 유나의 말(63) 아래 한 줄 · 내 말(64)엔 없음 */
      const w = await page.evaluate(() => [...document.querySelectorAll('#sc-msgs .sc-warn')].map((x) => [x.previousElementSibling && x.previousElementSibling.dataset.msg, x.textContent.replace(/\s+/g, ' ').trim()]));
      eq(w, [['61', '앱 밖으로 옮기자는 말은 조심하세요 · 신고'], ['63', '앱 밖으로 옮기자는 말은 조심하세요 · 신고']],
        '🔴 (CH-06) 남의 연락처·메신저 말 바로 아래 내 화면에만 한 줄 「앱 밖으로 옮기자는 말은 조심하세요 · 신고」 · 같은 사람이 이어 쓴 걸리는 말은 첫 번째에만 · 내 말엔 없다', w);
    }
    await page.click('#sc-msgs .sc-warn [data-sc="report"]');
    await page.waitForTimeout(300);
    {
      const t = await sheetText(page);
      ok(/세 명이 신고하면/.test(t) && /차단/.test(t), '🔴 신고 시트가 「세 명이 신고하면」 먼저 내려간다는 것과 차단 단추를 보인다', t);
    }
    /* 🔴 신고 까닭은 미리 골라 두지 않는다(재설계 S8 · 2026-12-19 R0) — 전에는 첫 까닭 「욕설·비방」이 골라진 채 열려, 고르지 않고 보내면 그 까닭으로 나갔다 */
    eq(await page.evaluate(() => {
      const g = document.getElementById('sc-rreason'), send = document.querySelector('#detail-sheet [data-sc="report-send"]');
      const box = g && g.closest('[role="group"]'), name = box && document.getElementById(box.getAttribute('aria-labelledby') || '');
      return [g ? g.querySelectorAll('.chip.active, [aria-pressed="true"]').length : -1, send ? send.getAttribute('aria-disabled') : 'no-button', name ? name.textContent.trim() : null];
    }), [0, 'true', '까닭'], '🔴 신고 시트는 까닭이 하나도 골라지지 않은 채 열리고 「신고 보내기」는 꺼져 있다(aria-disabled) · 까닭 묶음에 이름이 있다');
    {
      const n0 = rpcs('report_create').length;
      await page.click('#detail-sheet [data-sc="report-send"]', { force: true });   // 꺼진 단추 — 눌러 본다(aria-disabled 는 자동 누름이 기다리므로 force)
      await page.waitForTimeout(300);
      eq([rpcs('report_create').length - n0, await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('#sc-rreason')))], [0, true],
        '… 고르기 전에 눌러도 요청이 나가지 않고 · 초점이 까닭 칩으로 간다');
      if (await page.$('#sc-rreason')) {
        await page.click('#sc-rreason .chip[data-v="광고·도배"]');
        eq(await page.$eval('#detail-sheet [data-sc="report-send"]', (b) => b.getAttribute('aria-disabled')), null, '… 까닭을 고르면 켜진다');
        await page.click('#detail-sheet [data-sc="report-send"]');
        await page.waitForTimeout(600);
      }
      const rc = lastRpc('report_create');
      eq([rpcs('report_create').length - n0, rc && rc.body.p_reason, rc && rc.body.p_type, rc && rc.body.p_id, await sheetUp(), await page.evaluate(() => [currentScreen, !!(document.activeElement && document.activeElement.closest('.sc-warn'))])],
        [1, '광고·도배', 'message', 61, false, ['croom', true]], '… 고른 까닭으로 한 번 나간다(경고 줄의 「신고」 = 그 말) · 방은 그대로 · 초점은 누른 「신고」로');
    }
    {
      /* (CH-02 · 재설계 R7 GT-01) 학팅 원래 글은 이제 시트가 아니라 과팅 글 화면 — 이 방에서 열었으니 막대에 「대화방 열기」가 없다(‹ 가 이 방 · 「성사됐어요」 한 줄) ·
         덮인 동안 방은 묻지 않고(방이 화면 밑에 숨었다 — 팀 모집 글 화면과 같다) · ‹ 로 돌아오면 처음부터 다시 받지 않고 이어서 묻는다 */
      const f0 = firstQ(42);
      await page.click('#croom-origin .sc-origin');
      await page.waitForTimeout(900);
      const s = await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('cgate-h').textContent,
        /주말 저녁 · 홍대/.test(document.getElementById('cgate-body').innerText), !!document.querySelector('#cgate-foot [data-sc="room"]'), ((document.querySelector('#cgate-foot .gt-bar-note') || {}).textContent || '')]);
      const p0 = pollQ(42);
      await page.waitForTimeout(3800);
      const p1 = pollQ(42);
      await page.click('#screen-cgate .sub-back');
      await page.waitForTimeout(600);
      const backIn = await page.evaluate(() => [currentScreen, document.getElementById('croom-body').dataset.room]);
      await page.waitForTimeout(4600);
      eq([s, p1 - p0, backIn, firstQ(42) - f0, pollQ(42) > p1], [['cgate', false, '학팅 3:3', true, false, '성사됐어요'], 0, ['croom', '42'], 0, true],
        '🔴 (CH-02 · GT-01) 학팅 원래 글 띠 → 과팅 글 화면(시트 아님) · 이 방에서 열었으니 「대화방 열기」 없이 「성사됐어요」 · 덮인 동안 방은 묻지 않고 · ‹ 로 이 방에 돌아오면 처음부터 다시 받지 않고 이어서 묻는다', [s, p1 - p0, backIn]);
    }
    {
      /* 만나는 방의 방 메뉴 — 여섯 · 과팅 팀 · 만나기 전에 확인할 것(늘 펼침) */
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => [((document.querySelector('#detail-sheet #sc-pm-h') || {}).textContent || '').trim(),
        [...document.querySelectorAll('#detail-sheet .sc-pm-row small')].map((x) => x.textContent.split(' · ').pop()),
        [...document.querySelectorAll('#detail-sheet .sc-safety li')].map((x) => x.textContent.trim())]);
      await closeIt();
      const safe = m[2].length === 3 && /사람 많은 곳/.test(m[2][0]) && /친구 한 명에게 미리 알려요/.test(m[2][1]) && /학교·성인 여부만 확인해요/.test(m[2][2]) && /보증하지 않아요/.test(m[2][2]);
      eq([m[0], m[1], safe], ['참여자 6', ['주선 팀', '주선 팀', '주선 팀', '상대 팀', '상대 팀', '상대 팀'], true],
        '🔴 (CH-04) 만나는 방의 방 메뉴 — 「참여자 6」 · 과팅 팀(주선 팀 · 상대 팀) · 「만나기 전에 확인할 것」 세 줄을 늘 펼쳐 둔다(만날 곳 · 친구에게 알리기 · 앱이 확인하는 것의 끝 — 글자 잠금)', m);
    }
    await back();

    /* ───────── (CH-11 · CH-05) 방이 많은 목록 · 말이 많은 방 ───────── */
    st.moreRooms = true;
    await page.evaluate(() => { sc.rooms = null; return sc.page.crooms.draw({}); });
    await page.waitForTimeout(800);
    {
      const l = await page.evaluate(() => [[...document.querySelectorAll('#crooms-body > .sc-rooms .sc-room-row')].map((r) => r.dataset.room),
        ((document.querySelector('#sc-rooms-past summary') || {}).textContent || '').trim(), !!document.querySelector('#sc-rooms-past[open]'),
        ((document.querySelector('.sc-room-row[data-room="43"] .sc-room-anchor') || {}).firstChild || {}).textContent, ((document.querySelector('.sc-room-row[data-room="43"] .sc-room-name b') || {}).textContent || ''),
        ((document.querySelector('.sc-room-row[data-room="43"] .sc-room-unread') || {}).textContent || '').replace(/\s+/g, ' ').trim()]);
      if (await page.$('#sc-rooms-past summary')) await page.click('#sc-rooms-past summary');
      await page.waitForTimeout(300);
      const past = await page.evaluate(() => [...document.querySelectorAll('#sc-rooms-past .sc-room-row')].map((r) => [r.dataset.room, r.classList.contains('past'), !!r.querySelector('.sc-room-unread')]));
      eq([l, past], [[['41', '42', '43'], '지난 대화 1', false, '매칭', '3:3', '안 읽은 말 30'], [['44', true, false]]],
        '🔴 (CH-11) 닫힌 방은 목록에 섞이지 않고 맨 아래 「지난 대화 1」(접힘 · 펼치면 그 방 — 안 읽은 수 없음) · 매칭 방의 닻은 「매칭」(전에는 「과팅」)', [l, past]);
    }
    await openRoom(43);
    {
      const q = received.find((r) => r.path === '/rest/v1/room_messages_v' && /(?:^|&)room_id=eq\.43(?:&|$)/.test(r.query));
      const v = await page.evaluate(() => {
        const s = appScroller(), mark = document.querySelector('#sc-msgs .sc-unread-mark'), head = document.querySelector('#screen-croom .sc-page-head'), foot = document.getElementById('croom-foot');
        const hb = head.getBoundingClientRect().bottom, view = s.clientHeight - head.getBoundingClientRect().height - foot.getBoundingClientRect().height;
        const mt = mark ? mark.getBoundingClientRect().top : -1;
        const others = [...document.querySelectorAll('#sc-msgs .sc-msg:not(.me)')].map((e) => e.dataset.msg);
        return [document.querySelectorAll('#sc-msgs .sc-msg').length, !!document.querySelector('#sc-msgs .sc-msg[data-msg="1120"]'), document.querySelectorAll('#sc-msgs .sc-day').length,
          mark ? mark.textContent : null, !!mark && !!mark.nextElementSibling && mark.nextElementSibling.dataset.msg === others[others.length - 30], mark ? (mt >= hb - 2 && mt <= hb + view / 3 + 24) : false,
          ((document.querySelector('#croom-origin .sc-origin') || {}).tagName || ''), ((document.querySelector('#croom-origin .sc-origin-sum') || {}).textContent || ''),
          ((document.querySelector('#croom-origin .sc-origin-state') || {}).textContent || '').replace(/^[,\s]+/, '')];
      });
      eq([!!q && /(?:^|&)order=id\.desc(?:&|$)/.test(q.query) && /(?:^|&)limit=50(?:&|$)/.test(q.query), v], [true, [50, true, 1, '여기부터 안 읽음', true, true, 'P', '3:3 · 학교 무관 · 주말 저녁', '']],
        '🔴 (CH-05) 말 120개 방 — 처음 요청이 최근 말부터 50개(order=id.desc&limit=50 · 안 읽은 수 + 10 보다 적지 않게) · 가장 최근 말이 처음 그림에 있다 · 「여기부터 안 읽음」은 끝에서 30번째 남의 말 바로 위 · 그 줄이 말 칸 위쪽 1/3 에 · (CH-02) 매칭 방 원래 글 띠는 누르지 않는 줄 「매칭 · 3:3 · 학교 무관 · 주말 저녁」(상태 낱말을 되풀이하지 않는다)', [q && q.query, v]);
    }
    {
      /* 맨 위로 굴리면 이전 말 50개(id=lt.) — 보던 말의 화면 자리를 ±4px 안으로 지킨다 · 날이 바뀌는 자리마다 날짜 알약 하나(선 없음) */
      const l0 = msgQ(43, /(?:^|&)id=lt\.1071(?:&|$)/);
      const before = await page.evaluate(() => { appScroller().scrollTop = 0; return document.querySelector('#sc-msgs .sc-msg[data-msg="1071"]').getBoundingClientRect().top; });
      await page.waitForTimeout(1000);
      const v = await page.evaluate(() => [document.querySelector('#sc-msgs .sc-msg[data-msg="1071"]').getBoundingClientRect().top, [...document.querySelectorAll('#sc-msgs .sc-day')].map((d) => [d.textContent, getComputedStyle(d).borderTopWidth, getComputedStyle(d).borderBottomWidth]),
        document.querySelectorAll('#sc-msgs .sc-msg').length]);
      eq([msgQ(43, /(?:^|&)id=lt\.1071(?:&|$)/) - l0, Math.abs(v[0] - before) <= 4, v[1], v[2]], [1, true, [[dayLabel(-1), '0px', '0px'], [dayLabel(0), '0px', '0px']], 100],
        '🔴 (CH-05) 맨 위로 굴리면 이전 말(id=lt.1071) 한 번 · 보던 말이 화면에서 제자리(±4px) · 날이 바뀌는 자리마다 날짜 알약 하나(어제 · 오늘 · 선 없음)', [v[0], before, v[1], v[2]]);
    }
    {
      /* 위를 읽는 중 새 말 둘 → 끌어내리지 않고 입력 줄 위 「새 말 2」 · 누르면 맨 아래(초점은 마지막 말 — 알약이 사라진다) */
      await page.evaluate(() => { const s = appScroller(); s.scrollTop = Math.round(s.scrollHeight / 2); });
      await page.waitForTimeout(300);
      const y0 = await page.evaluate(() => appScroller().scrollTop);
      /* (R6 검토) 같은 사람(하늘)의 새 말이 이어 붙으면 앞 말(1120)은 묶음 끝이 아니게 된다 — 그래도 그 칸의 글자는 갈지 않는다(클래스만) ·
         갈면 role=log 가 새로 붙은 글자로 읽어 낭독기가 앞 말을 한 번 더 읽었다 */
      await page.evaluate(() => { const el = document.querySelector('#sc-msgs .sc-msg[data-msg="1120"]'); window.__k1120 = el && el.querySelector('.sr-only'); window.__t1120 = !!el && el.classList.contains('tail'); });
      st.more43 = 2;
      await page.evaluate(() => scRoomPollOnce());
      await page.waitForTimeout(300);
      const kept = await page.evaluate(() => { const el = document.querySelector('#sc-msgs .sc-msg[data-msg="1120"]');
        return [window.__t1120, !!el && el.classList.contains('tail'), !!el && !!window.__k1120 && el.querySelector('.sr-only') === window.__k1120,
          !!el && !!el.querySelector('.sc-msg-when') && el.querySelector('.sc-msg-when').offsetParent === null]; });   // 칸이 빠져 있으면(옛 꼴) 넘어지지 않고 빨강
      eq(kept, [true, false, true, true], '🔴 (R6 검토) 같은 사람의 새 말이 이어 붙어 앞 말이 묶음 끝에서 풀려도 그 칸의 글자는 그대로다(시각은 클래스로 숨는다 — 칸을 갈면 낭독기가 앞 말을 다시 읽는다)', kept);
      const pill = await page.evaluate(() => [!document.getElementById('sc-new-pill').hidden, document.getElementById('sc-new-pill').textContent, appScroller().scrollTop]);
      if (await page.isVisible('#sc-new-pill')) await page.click('#sc-new-pill');
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => { const s = appScroller(); return [s.scrollHeight - s.scrollTop - s.clientHeight < 80, document.getElementById('sc-new-pill').hidden, document.activeElement && document.activeElement.dataset.msg]; });
      eq([pill[0], pill[1], Math.abs(pill[2] - y0) <= 4, after], [true, '새 말 2', true, [true, true, '1122']],
        '🔴 (CH-05) 위를 읽는 중 새 말이 오면 끌어내리지 않고 입력 줄 위에 「새 말 2」 · 누르면 맨 아래로 · 알약이 접히고 초점은 마지막 말로', [pill, y0, after]);
    }
    {
      /* 내가 말하면 「여기부터 안 읽음」은 사라진다 */
      await page.fill('#sc-msg-in', '잘 받았어요');
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(500);
      eq([await page.evaluate(() => !!document.querySelector('#sc-msgs .sc-unread-mark')), (lastRpc('room_send') || {}).body], [false, { p_room: 43, p_body: '잘 받았어요' }], '(CH-05) 내가 말하면 「여기부터 안 읽음」이 사라진다');
    }
    await back();
    {
      /* 닫힌 방(지난 대화) — 입력 줄 자리에 「닫힌 대화방이에요」 · 원래 글이 안 보이면 흐린 「지워진 글」(누르지 않음) */
      if (await page.$('#sc-rooms-past') && !(await page.$('#sc-rooms-past[open]'))) await page.click('#sc-rooms-past summary');
      await page.waitForTimeout(200);
      await page.click('#crooms-body .sc-room-row[data-room="44"]');
      await page.waitForTimeout(900);
      const v = await page.evaluate(() => [currentScreen, !!document.getElementById('sc-msg-in'), ((document.querySelector('#croom-foot .sc-room-closed') || {}).textContent || '').trim(),
        ((document.querySelector('#croom-origin .sc-origin') || {}).tagName || ''), !!document.querySelector('#croom-origin .sc-origin.off'), ((document.querySelector('#croom-origin .sc-origin-state') || {}).textContent || '').replace(/^[,\s]+/, ''),
        document.getElementById('croom-h').textContent, document.getElementById('croom-sub').textContent]);
      eq(v, ['croom', false, '닫힌 대화방이에요', 'P', true, '지워진 글', '보람', '경희대학교'], '🔴 (CH-01 ⑦) 닫힌 방은 입력칸 없이 「닫힌 대화방이에요」 한 줄 · (CH-02) 원래 글이 안 보이면 흐린 「지워진 글」(누르지 않음) · 나간 사람을 뺀 2인 방이면 머리가 상대 닉네임 · 둘째 줄 학교(R6 검토)', v);
      await back();
    }
    {
      /* (R6 검토) 목록 사본을 받은 뒤 새 말이 온 방 — 사본의 안 읽은 수가 0 이어도 방을 열어 그 말을 보면 읽었다고 알린다(room_read · 가장 최근 말 번호).
         전에는 사본이 0 이면 알리지 않았고, 새 말 묻기(id=gt.마지막)는 첫 그림에 든 그 말을 다시 받지 않아 — 서버에 안 읽음이 남아 다음 30초 확인 때
         방금 읽은 방에 머리줄 숫자·아래 탭 점·목록 줄 알약이 도로 떴다(옛 판은 첫 받기 뒤 늘 알렸다) */
      const info = await page.evaluate(() => { const r = (sc.rooms || []).find((x) => Number(x.id) === 43); return r ? Number(r.unread) : -1; });
      st.more43 = 3;   // 사본을 받은 뒤 43 에 남의 말 하나 더(1123)
      const r0 = rpcs('room_read').length;
      await openRoom(43);
      const rr = rpcs('room_read').slice(r0).map((x) => x.body);
      await back();
      /* 가짜 서버의 번호는 시간 차례가 아니다 — 앞서 이 방에 보낸 내 말이 3000 번대라 가장 큰 번호다. 새 말 1123 을 덮는 번호로 한 번이면 된다 */
      eq([info, rr.length, rr[0] && rr[0].p_room, !!rr[0] && rr[0].p_last >= 1123], [0, 1, 43, true],
        '🔴 (R6 검토) 목록 사본의 안 읽은 수가 0 인 채 새 말(1123)이 온 방을 열어도 읽었다고 알린다(room_read · 받은 가장 큰 번호 한 번) — 방금 읽은 방에 숫자가 도로 뜨지 않게', [info, rr]);
    }

    /* ───────── (R5 검토 ③) 늦게 온 답이 다른 방에 그려지지 않는다 ───────── */
    {
      /* 앞 방(42)의 말만 늦게 온다 — 지금 방(41)을 다 그린 **뒤에** 도착한다(그때 막지 않으면 머리·말이 앞 방 것으로 덮인다) */
      st.delay.room_messages_v = 1600;
      await page.click('#crooms-body .sc-room-row[data-room="42"]');
      await page.waitForTimeout(150);
      await page.click('#screen-croom .sub-back');
      await page.waitForTimeout(150);
      st.delay.room_messages_v = 0;
      await page.click('#crooms-body .sc-room-row[data-room="41"]');
      await page.waitForTimeout(2600);
      const v = await page.evaluate(() => [document.getElementById('croom-body').dataset.room, document.getElementById('croom-h').textContent, [...document.querySelectorAll('#sc-msgs .sc-msg-body')].map((e) => e.textContent)]);
      eq([v[0], v[1], v[2].some((t) => /카톡|인스타|반가워요/.test(t)), v[2].includes('반갑습니다')], ['41', '나래', false, true],
        '🔴 (R5 검토 ③) 방을 바꾸는 사이 늦게 온 앞 방(42)의 첫 받기는 지금 방(41)에 그려지지 않는다', v);
      st.delay.room_messages_v = 0;
      await back();
      /* 늦게 온 이전 말(scLoadOlder) — 🔴 이 검사는 가드 한 줄이 아니라 **구조**를 잰다(R6 검토 ②): 이전 말은 받기 전에 쥔 방 객체(r)에만 붙고
         그리기는 늘 지금 방(sc.room)이라, 가드(sc.room !== r)만 빼서는 빨개지지 않는다(구현 때 잰 것). '늦게 온 답을 지금 방(sc.room)에 붙이는' 꼴로
         고쳐 쓰면(가드를 빼고 await 뒤 r 대신 sc.room) 앞 방의 말이 지금 방에 붙어 빨개진다 — 그 되돌림으로 red-green 을 확인했다(R6 검토 반영) */
      await openRoom(43);
      st.delay.room_messages_v = 1400;
      await page.evaluate(() => { appScroller().scrollTop = 0; });   // 이전 말을 묻게 한다(늦게 온다)
      await page.waitForTimeout(150);
      await page.click('#screen-croom .sub-back');
      await page.waitForTimeout(150);
      st.delay.room_messages_v = 0;
      await page.click('#crooms-body .sc-room-row[data-room="42"]');
      await page.waitForTimeout(2000);
      const w = await page.evaluate(() => [document.getElementById('croom-body').dataset.room, [...document.querySelectorAll('#sc-msgs .sc-msg-body')].map((e) => e.textContent)]);
      eq([w[0], w[1].some((t) => /어제 말|오늘 말|새로 온 말/.test(t)), w[1].length], ['42', false, 5], '🔴 (R5 검토 ③) 늦게 온 앞 방(43)의 이전 말은 지금 방(42)에 붙지 않는다', w);
    }

    /* ───────── (R5 검토 ⑥) 320px 에서 넘치지 않는다 ───────── */
    {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.waitForTimeout(400);
      const overOf = () => page.evaluate(() => {
        const W = document.documentElement.clientWidth, room = document.getElementById('croom-body').dataset.room;
        const sels = ['#screen-croom .sc-page-head', '#croom-origin', '#croom-origin .sc-go', '#croom-foot .sc-room-form', '#sc-msg-go', '#croom-acts', '#sc-msgs .sc-msg', '#sc-msgs .sc-warn'];
        return sels.flatMap((s) => [...document.querySelectorAll(s)].map((e) => [room, s, Math.round(e.getBoundingClientRect().right - W)])).filter(([, , d]) => d > 0);
      });
      const over = await overOf();   // 학팅 방(경고 줄 · 여섯)
      await back();
      await openRoom(41);            // 팀 방(긴 모집 글 제목 띠)
      over.push(...await overOf());
      await back();
      const overList = await page.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('#crooms-body .sc-room-row, #crooms-body .sc-room-unread, #crooms-body .sc-room-when')].map((e) => Math.round(e.getBoundingClientRect().right - W)).filter((d) => d > 0); });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(300);
      eq([over, overList], [[], []], '🔴 (R5 검토 ⑥) 320px — 방 머리 · 원래 글 띠 · 입력 줄 · 말풍선 · 경고 줄 · 목록 줄이 화면 오른쪽으로 넘치지 않는다', [over, overList]);
    }
    {
      /* 방 말을 못 받았으면 까닭 + 다시 불러오기(빈 방과 다른 얼굴 · S9 — 누르면 그 방만 다시 받는다) · 방 사람 창이 비면(이 방 사람이 아니다 — 나갔거나 없는 방)
         「볼 수 없는 대화방이에요」 + 「목록으로」(입력 줄 · ⋮ 없음) */
      st.failView = 'room_messages_v';
      await openRoom(41);
      const failed = await page.evaluate(() => [((document.getElementById('sc-msgs') || {}).innerText || '').replace(/\s+/g, ' ').trim(), document.querySelectorAll('#sc-msgs .sc-msg').length]);
      if (await page.$('#sc-msgs [data-sc="retry"]')) await page.click('#sc-msgs [data-sc="retry"]');
      await page.waitForTimeout(900);
      const again = await page.evaluate(() => document.querySelectorAll('#sc-msgs .sc-msg').length);
      await back();
      st.noMembers = true;
      await openRoom(42);
      const gone = await page.evaluate(() => [document.getElementById('croom-body').innerText.replace(/\s+/g, ' ').trim(), document.getElementById('croom-foot').hidden, document.getElementById('croom-acts').innerHTML.trim(),
        document.getElementById('croom-origin').hidden]);
      if (await page.$('#croom-body [data-sc="nav-back"]')) await page.click('#croom-body [data-sc="nav-back"]');
      await page.waitForTimeout(600);
      st.noMembers = false; st.failView = null;
      eq([failed, again, gone, await page.evaluate(() => currentScreen)],
        [['문제가 생겼어요. 잠시 후 다시 시도해 주세요 다시 불러오기', 0], 3, ['볼 수 없는 대화방이에요 목록으로', true, '', true], 'crooms'],
        '🔴 (S9) 방 말을 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기(누르면 그 방만 다시 받는다) · 이 방 사람이 아니면 「볼 수 없는 대화방이에요」 + 「목록으로」(입력 줄 · ⋮ · 띠 없음) → 누르면 목록으로');
    }
    {
      /* 나가기 — 두 번째 누름에 room_leave 한 번 · 목록으로(나간 방이 빠진다) · 알림 · 초점은 문서 맨 앞으로 떨어지지 않는다 */
      await openRoom(42);
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      const l0 = rpcs('room_leave').length;
      await page.click('#detail-sheet [data-sc="room-leave"]');
      await page.waitForTimeout(200);
      await page.click('#detail-sheet [data-sc="room-leave"]');
      await page.waitForTimeout(1200);
      const v = await page.evaluate(() => [currentScreen, [...document.querySelectorAll('#crooms-body > .sc-rooms .sc-room-row')].map((r) => r.dataset.room), document.activeElement !== document.body]);
      v.push(await toastHead());
      eq([rpcs('room_leave').length - l0, (lastRpc('room_leave') || {}).body, v], [1, { p_room: 42 }, ['crooms', ['41', '43'], true, '대화방을 나갔어요']],
        '🔴 (CH-04) 「나가기」 두 번째에 room_leave 한 번 → 목록으로(나간 방이 빠진다) · 「대화방을 나갔어요」 · 초점이 문서 맨 앞으로 떨어지지 않는다', v);
      st.left = {}; st.moreRooms = false;
    }

    {
      /* 대화 목록을 못 받았으면 까닭 + 다시 불러오기(빈 것과 다른 얼굴 · S9) · 방이 하나도 없으면 무엇이 비었는지 + 갈 곳 둘(CH-11) — 「팀 모집 보기」는 그 탭으로 */
      st.failView = 'rooms_v';
      await page.evaluate(() => { sc.rooms = null; sc.page.crooms.draw({}); });
      await page.waitForTimeout(700);
      const failed = await page.innerText('#crooms-body');
      st.noRooms = true;
      if (await page.$('#crooms-body [data-sc="retry"]')) await page.click('#crooms-body [data-sc="retry"]');
      await page.waitForTimeout(700);
      const empty = await page.innerText('#crooms-body');
      if (await page.$('#crooms-body [data-sc="go-tab"][data-v="team"]')) await page.click('#crooms-body [data-sc="go-tab"][data-v="team"]');
      await page.waitForTimeout(900);
      const went = await page.evaluate(() => [currentScreen, sc.tab, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim(), sc.nav.length,
        !!document.activeElement && document.activeElement.matches('.sc-tabs .sc-tab[aria-selected="true"]')]);
      st.noRooms = false;
      eq([/문제가 생겼어요/.test(failed) && /다시 불러오기/.test(failed) && !/아직 대화방이 없어요/.test(failed), /아직 대화방이 없어요/.test(empty) && /팀 모집 보기/.test(empty) && /과팅 보기/.test(empty), went],
        [true, true, ['community', 'team', '팀 모집', 0, true]], '🔴 대화 목록을 못 받으면 「없어요」가 아니라 까닭과 다시 불러오기 · 방이 없으면 「아직 대화방이 없어요」 + 「팀 모집 보기」·「과팅 보기」 · 누르면 그 탭으로(초점도 그 탭 — 숨은 화면의 단추에 남아 문서 맨 앞으로 떨어지지 않게 · R2 검토)');
      await page.evaluate(() => { sc.rooms = null; return scLoadRooms(); });
    }
    {
      /* (R6 검토) 방 화면을 scNav 를 거치지 않고 떠나면(알림을 눌러 앱이 화면을 바로 바꾼다 — notify.js) 방의 leave 가 안 돌아 sc.room 이 남는다.
         그래도 대화 목록은 30초 확인 때 바뀐 것을 다시 그려야 한다(전에는 !sc.room 조건이 막아 새 말이 와도 목록 줄 숫자가 그대로였다).
         30초를 기다리지 않게 그 한 번만 확인 시계를 당긴다(scInboxStart 가 거는 30초 setTimeout 을 20ms 로 — 다음 틱부터는 진짜 시계) */
      await page.click('#sc-chat');
      await page.waitForTimeout(800);
      await openRoom(41);
      await page.evaluate(() => showScreen('community'));   // 알림 딥링크와 같은 길 — scNavBack 을 거치지 않는다
      await page.waitForTimeout(400);
      await page.click('#sc-chat');
      await page.waitForTimeout(900);
      st.read41 = false;   // 그사이 41 에 새 말
      await page.evaluate(() => { const orig = window.setTimeout; clearTimeout(sc.inboxTimer); sc.inboxTimer = null;
        window.setTimeout = (fn, ms, ...a) => orig(fn, ms >= 30000 ? 20 : ms, ...a);
        try { scInboxStart(); } finally { window.setTimeout = orig; } });
      await page.waitForTimeout(900);
      const v = await page.evaluate(() => [currentScreen, !!sc.room, ((document.querySelector('#crooms-body .sc-room-row[data-room="41"] .sc-room-unread') || {}).textContent || '').replace(/\s+/g, ' ').trim()]);
      st.read41 = true;
      eq(v, ['crooms', true, '안 읽은 말 1'], '🔴 (R6 검토) 방을 scNav 없이 떠나 sc.room 이 남아도(알림 딥링크) 대화 목록은 30초 확인 때 다시 그려진다 — 새 말이 온 방 줄에 「안 읽은 말 1」', v);
    }

    /* ═══════════ [7-2] 대화 P1 (재설계 R9a · synthesis 4-3 · chat-ux-compare CH-11 칩 · CH-14 · CH-15 · CH-16 · CH-17 · R6 검토 남은 둘) ═══════════ */
    console.log('\n[7-2] 대화 P1 (재설계 R9a)');
    const reloadRooms = async () => { await page.evaluate(() => { sc.rooms = null; return sc.page.crooms.draw({}); }); await page.waitForTimeout(700); };
    const chipsOf = () => page.$$eval('#sc-rooms-pick .chip', (c) => c.map((x) => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : '')));
    const openRows = () => page.$$eval('#crooms-body > .sc-rooms .sc-room-row', (r) => r.map((x) => x.dataset.room));
    const labelsOf = (sel) => page.$$eval(sel, (bs) => bs.map((b) => b.getAttribute('aria-label') || b.textContent.replace('⌄', '').trim()));
    {
      /* (CH-11) 걸러 보기 칩 — 팀 방 · 학팅 방(갈래 둘)이면 「전체 · 팀 · 과팅 · 안 읽음」 · 고르면 그 갈래만(초점은 그 칩 · 낭독기에 몇 개) ·
         거른 결과가 비면 무엇이 없는지 + 「전체 보기」(누르면 전체 · 초점은 「전체」 칩) · (CH-17) 여럿 방 인원 꼬리는 --text-sub */
      await reloadRooms();
      const two = [await chipsOf(), await openRows(), await page.$eval('.sc-room-row[data-room="42"] .sc-room-name small', (e) => getComputedStyle(e).color) === await colorOf('--text-sub')];
      if (await page.$('#sc-rooms-pick .chip[data-v="team"]')) await page.click('#sc-rooms-pick .chip[data-v="team"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      const team = [await chipsOf(), await openRows(), await page.evaluate(() => [document.activeElement && document.activeElement.dataset.v, (document.getElementById('sc-live') || {}).textContent])];
      if (await page.$('#sc-rooms-pick .chip[data-v="unread"]')) await page.click('#sc-rooms-pick .chip[data-v="unread"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      const none = await page.evaluate(() => { const e = document.querySelector('#crooms-body .empty');
        return [e && e.firstChild ? e.firstChild.textContent.trim() : '', ((e && e.querySelector('[data-sc="rooms-pick"]')) || {}).textContent || '', document.querySelectorAll('#crooms-body .sc-room-row').length]; });
      if (await page.$('#crooms-body .empty [data-sc="rooms-pick"]')) await page.click('#crooms-body .empty [data-sc="rooms-pick"]');
      await page.waitForTimeout(300);
      const all = [await chipsOf(), await openRows(), await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#sc-rooms-pick .chip[data-v="all"]'))];
      eq([two, team, none, all], [[['전체*', '팀', '과팅', '안 읽음'], ['41', '42'], true], [['전체', '팀*', '과팅', '안 읽음'], ['41'], ['team', '대화방 1개']], ['안 읽은 대화방이 없어요', '전체 보기', 0],
        [['전체*', '팀', '과팅', '안 읽음'], ['41', '42'], true]],
        '🔴 (CH-11) 갈래가 둘이면 칩 「전체 · 팀 · 과팅 · 안 읽음」 · 「팀」 → 팀 방만(초점은 그 칩 · 낭독기 「대화방 1개」) · 거른 결과가 비면 「안 읽은 대화방이 없어요」 + 「전체 보기」 → 전체(초점은 「전체」 칩) · (CH-17) 인원 꼬리 --text-sub', [two, team, none, all]);
    }
    {
      /* (CH-11 · D31) 칩은 방이 다섯 이상이거나 갈래가 둘일 때만 — 팀 방 셋(한 갈래)이면 0개 · 다섯이면 넷. 「안 읽음 n」 = 안 읽은 열린 방 수 ·
         「팀」은 닫힌 팀 방도 맨 아래 「지난 대화」에 · 「과팅」은 과팅·학팅·매칭(닫힌 팀 방 없음) · 「안 읽음」은 안 읽은 열린 방만 */
      st.left = { 42: true }; st.manyRooms = 2;
      await reloadRooms();
      const three = await page.evaluate(() => [document.querySelectorAll('#crooms-body .sc-room-row').length, document.querySelectorAll('#sc-rooms-pick .chip').length]);
      st.manyRooms = 4;
      await reloadRooms();
      const five = await page.evaluate(() => [document.querySelectorAll('#crooms-body .sc-room-row').length, document.querySelectorAll('#sc-rooms-pick .chip').length]);
      st.left = {}; st.manyRooms = 0; st.moreRooms = true; st.read41 = false; st.read43 = false;
      await reloadRooms();
      const unreadLabel = await page.$eval('#sc-rooms-pick .chip[data-v="unread"]', (c) => c.textContent.trim()).catch(() => '');
      if (await page.$('#sc-rooms-pick .chip[data-v="team"]')) await page.click('#sc-rooms-pick .chip[data-v="team"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      const teamPast = [await openRows(), await page.evaluate(() => [((document.querySelector('#sc-rooms-past summary') || {}).textContent || '').trim(), [...document.querySelectorAll('#sc-rooms-past .sc-room-row')].map((r) => r.dataset.room)])];
      if (await page.$('#sc-rooms-pick .chip[data-v="gating"]')) await page.click('#sc-rooms-pick .chip[data-v="gating"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      const gating = [await openRows(), await page.evaluate(() => !!document.getElementById('sc-rooms-past'))];
      if (await page.$('#sc-rooms-pick .chip[data-v="unread"]')) await page.click('#sc-rooms-pick .chip[data-v="unread"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      const unread = await openRows();
      if (await page.$('#sc-rooms-pick .chip[data-v="all"]')) await page.click('#sc-rooms-pick .chip[data-v="all"]');   // 칩이 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(300);
      st.moreRooms = false; st.read41 = true; st.read43 = true;
      await reloadRooms();
      eq([three, five, unreadLabel, teamPast, gating, unread], [[3, 0], [5, 4], '안 읽음 2', [['41'], ['지난 대화 1', ['44']]], [['42', '43'], false], ['41', '43']],
        '🔴 (CH-11 · D31) 팀 방 셋(한 갈래)이면 칩 0개 · 다섯이면 넷 · 「안 읽음 2」 = 안 읽은 열린 방 수 · 「팀」은 닫힌 팀 방을 「지난 대화 1」에 · 「과팅」은 학팅·매칭 방 · 「안 읽음」은 안 읽은 열린 방만', [three, five, unreadLabel, teamPast, gating, unread]);
    }
    {
      /* (R6 검토 남은 일 ①) 상대가 모두 나가 나만 남은 방 — 머리 첫 줄 「대화 상대 없음」 · 둘째 줄 없음(방 이름을 머리에 다시 두지 않는다 — 무엇 때문인지는 띠가 말한다) */
      st.alone = true;
      await reloadRooms();
      await openRoom(45);
      const v = await page.evaluate(() => [document.getElementById('croom-h').textContent, document.getElementById('croom-sub').hidden, document.getElementById('croom-first').hidden,
        ((document.querySelector('#croom-origin .sc-origin-sum') || {}).textContent || '')]);
      await back();
      st.alone = false;
      eq(v, ['대화 상대 없음', true, true, `디자이너 구해요 ${HOSTILE}`], '🔴 (R6 검토 남은 일 ①) 나만 남은 방의 머리는 「대화 상대 없음」(둘째 줄 없음) · 원래 글 띠는 그대로 · 내가 말한 방이라 첫 방 막대 없음', v);
    }
    {
      /* (CH-15) 내가 아직 말하지 않은 팀 방(41 — 내 말을 빼고 연다) — 원래 글 띠 바로 아래 · 머리줄 안 막대 「차단 · 신고 · ✕」 · 만남 안전 줄은 만나는 방에만 */
      const sent0 = st.sent;
      st.sent = null;
      await openRoom(41);
      const team = await page.evaluate(() => { const f = document.getElementById('croom-first');
        return [!!f && !f.hidden, !!f && !!f.closest('.sub-header-stick'), f && f.previousElementSibling ? f.previousElementSibling.id : '', !!(f && f.querySelector('.sc-safety, [data-sc="room-safe"]'))]; });
      team.push(await labelsOf('#croom-first button'));
      await back();
      st.sent = sent0;
      eq(team, [true, true, 'croom-origin', false, ['차단', '신고', '막대 닫기']], '🔴 (CH-15) 내가 아직 말하지 않은 팀 방 — 원래 글 띠 바로 아래(머리줄 안 — 말을 넘겨도 붙어 있다) 막대 「차단 · 신고 · ✕」(만남 안전 줄은 만나는 방에만)', team);
    }

    /* ───────── 첫 매칭 방(46 · 2인 · 남의 말 넷 · 내 말 없음) — 막대 · 말 고르기 신고 · 막대의 차단 · ✕ · 입력 줄 · 접근성 ───────── */
    st.roomFirst = true;
    await reloadRooms();
    await openRoom(46);
    {
      const v = await page.evaluate(() => { const f = document.getElementById('croom-first'), row = f && f.querySelector('.sc-first-row'), t = f && f.querySelector('[data-sc="room-safe"]');
        return [!!f && !f.hidden, row ? row.innerText.replace(/\s+/g, '') : '', !!f && !!f.querySelector('#croom-safe') && f.querySelector('#croom-safe').hidden, t ? t.getAttribute('aria-expanded') : null]; });
      v.push(await labelsOf('#croom-first button'));
      await page.click('#croom-first [data-sc="room-safe"]');
      await page.waitForTimeout(250);
      const open = await page.evaluate(() => { const l = document.getElementById('croom-safe');
        return [!!l && !l.hidden, l ? [...l.querySelectorAll('li')].map((x) => x.textContent.trim()) : [], (document.querySelector('#croom-first [data-sc="room-safe"]') || { getAttribute: () => null }).getAttribute('aria-expanded'),
          document.activeElement && document.activeElement.dataset.sc]; });
      await page.click('#croom-first [data-sc="room-safe"]');
      await page.waitForTimeout(200);
      const closed = await page.evaluate(() => document.getElementById('croom-safe').hidden);
      const lines = open[1];
      const safe = lines.length === 3 && /사람 많은 곳/.test(lines[0]) && /친구 한 명에게 미리 알려요/.test(lines[1]) && /학교·성인 여부만 확인해요/.test(lines[2]) && /보증하지 않아요/.test(lines[2]);
      eq([v, open[0], safe, open[2], open[3], closed], [[true, '만나기전에확인할것⌄차단신고✕', true, 'false', ['만나기 전에 확인할 것', '차단', '신고', '막대 닫기']], true, true, 'true', 'room-safe', true],
        '🔴 (CH-15) 내 말이 없는 첫 매칭 방 — 막대 「만나기 전에 확인할 것 ⌄ · 차단 · 신고 · ✕」(설명 문장 없음) · 누르면 세 줄(만날 곳 · 친구에게 알리기 · 앱이 확인하는 것의 끝 — 글자 잠금) · 다시 누르면 접힘 · 초점은 그 단추에', [v, open, closed]);
    }
    {
      /* (CH-14) 막대 「신고」 → 말 고르기 — 머리 「신고할 말 고르기」 + ✕(‹ · 띠 · 막대 숨김) · 남의 말마다 checkbox · 아래 「다음」(꺼진 꼴) · 입력 줄 없음 · 초점은 머리 */
      await page.click('#croom-first [data-sc="room-report"]');
      await page.waitForTimeout(400);
      const on = await page.evaluate(() => {
        const vis = (e) => !!e && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
        const x = document.querySelector('#croom-acts button'), nx = document.getElementById('sc-pick-next');
        return [document.getElementById('croom-h').textContent, document.getElementById('croom-sub').hidden, vis(document.querySelector('#screen-croom .sub-back')), vis(document.getElementById('croom-band')),
          x ? x.getAttribute('aria-label') : '', !!document.getElementById('sc-msg-in'), nx ? nx.textContent.trim() : '', nx ? nx.getAttribute('aria-disabled') : '',
          [...document.querySelectorAll('#sc-msgs .sc-msg')].map((m) => [m.dataset.msg, m.getAttribute('role'), m.getAttribute('aria-checked')]), document.activeElement && document.activeElement.id];
      });
      eq(on, ['신고할 말 고르기', true, false, false, '고르기 그만', false, '다음', 'true', [['90', 'checkbox', 'false'], ['91', 'checkbox', 'false'], ['92', 'checkbox', 'false'], ['93', 'checkbox', 'false']], 'croom-h'],
        '🔴 (CH-14) 막대 「신고」 → 말 고르기 — 머리 「신고할 말 고르기」 + 오른쪽 ✕(‹ · 원래 글 띠 · 막대는 숨김) · 남의 말마다 checkbox(안 고름) · 아래 꺼진 「다음」 · 입력 줄 없음 · 초점은 머리', on);
      for (const id of [90, 91, 92]) await page.click(`#sc-msgs .sc-msg[data-msg="${id}"]`);
      await page.waitForTimeout(150);
      const three = await page.evaluate(() => [document.getElementById('sc-pick-next').textContent.trim(), document.getElementById('sc-pick-next').getAttribute('aria-disabled'), document.getElementById('sc-pick-max').hidden]);
      await page.click('#sc-msgs .sc-msg[data-msg="93"]');
      await page.waitForTimeout(250);
      const four = await page.evaluate(() => [document.querySelector('#sc-msgs .sc-msg[data-msg="93"]').getAttribute('aria-checked'), !document.getElementById('sc-pick-max').hidden, document.getElementById('sc-pick-max').textContent,
        (document.getElementById('sc-live') || {}).textContent, document.getElementById('sc-pick-next').textContent.trim()]);
      /* 키보드 — 말에 머문 채 Space 로 풀고 Enter 로 고른다(checkbox) · 오른쪽 클릭은 말 메뉴를 열지 않는다 */
      await page.focus('#sc-msgs .sc-msg[data-msg="91"]');
      await page.keyboard.press('Space');
      await page.waitForTimeout(150);
      await page.focus('#sc-msgs .sc-msg[data-msg="93"]');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
      await page.click('#sc-msgs .sc-msg[data-msg="90"]', { button: 'right' });
      await page.waitForTimeout(300);
      const keys = await page.evaluate(() => [[...document.querySelectorAll('#sc-msgs .sc-msg[aria-checked="true"]')].map((m) => m.dataset.msg), document.getElementById('sc-pick-max').hidden,
        document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('sc-pick-next').textContent.trim()]);
      eq([three, four, keys], [['다음 3', null, true], ['false', true, '3개까지 고를 수 있어요', '3개까지 고를 수 있어요', '다음 3'], [['90', '92', '93'], true, false, '다음 3']],
        '🔴 (CH-14) 말을 누르면 고르고 「다음 n」 · 넷째는 켜지지 않고 「3개까지 고를 수 있어요」가 보이며 낭독기가 읽는다 · Space 로 풀고 Enter 로 고른다 · 고르는 동안 오른쪽 클릭에 말 메뉴 없음', [three, four, keys]);
      /* 「다음 3」 → 신고 시트(고른 말이 한 사람 것이라 「이 사람 차단」 있음) · 까닭 하나로 말마다 report_create · 보내면 고르기가 끝난다 · 알림의 「차단」 → block_by_target(첫 말) */
      await page.click('#sc-pick-next');
      await page.waitForTimeout(400);
      const sheet = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), !!document.querySelector('#detail-sheet [data-sc="block"]'),
        (document.querySelector('#detail-sheet [data-sc="report-send"]') || { dataset: {} }).dataset.id]);
      const n0 = rpcs('report_create').length;
      if (await page.$('#sc-rreason')) {
        await page.click('#sc-rreason .chip[data-v="광고·도배"]');
        await page.click('#detail-sheet [data-sc="report-send"]');
        await page.waitForTimeout(900);
      }
      const sent = rpcs('report_create').slice(n0).map((r) => [r.body.p_type, r.body.p_id, r.body.p_reason]);
      const after = await page.evaluate(() => [document.getElementById('croom-h').textContent, document.getElementById('screen-croom').classList.contains('sc-picking'), !!document.getElementById('sc-msg-in'),
        !!document.querySelector('#croom-acts [data-sc="room-menu"]'), document.querySelectorAll('#sc-msgs [role="checkbox"]').length, !document.getElementById('croom-first').hidden, document.activeElement && document.activeElement.id,
        ((document.querySelector('#toast .toast-head') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || '')]);
      const b0 = rpcs('block_by_target').length;
      if (await page.isVisible('#toast .toast-undo')) await page.click('#toast .toast-undo');
      await page.waitForTimeout(800);
      const blocked = rpcs('block_by_target').slice(b0).map((r) => r.body);
      eq([sheet, sent, after, blocked], [['신고', true, '90,92,93'], [['message', 90, '광고·도배'], ['message', 92, '광고·도배'], ['message', 93, '광고·도배']],
        ['이든', false, true, true, 0, true, 'croom-h', '신고를 보냈어요', '차단'], [{ p_type: 'message', p_id: 90 }]],
        '🔴 (CH-14) 「다음 3」 → 신고 시트(한 사람의 말이라 「이 사람 차단」) · 까닭 한 번에 고른 말마다 report_create(셋) · 보내면 고르기가 끝나 머리 · ⋮ · 입력 줄 · 막대가 돌아온다(초점은 방 제목) · 알림 「신고를 보냈어요」의 「차단」 → block_by_target 한 번', [sheet, sent, after, blocked]);
    }
    {
      /* (CH-15) 2인 방 막대의 「차단」 — 그 자리에서 두 번(첫 누름은 글자만) · 둘째에 room_block · 그 자리 「차단함」(초점도) · 막은 사람의 말이 빠져 「신고」가 사라진다 */
      const b0 = rpcs('room_block').length;
      if (await page.$('#croom-first [data-sc="room-block"]')) await page.click('#croom-first [data-sc="room-block"]');   // 없으면(꼴이 깨지면) 넘어지지 않고 아래 대조가 빨개진다
      await page.waitForTimeout(250);
      const arm = [await page.$eval('#croom-first [data-sc="room-block"]', (b) => b.textContent.trim()).catch(() => ''), rpcs('room_block').length - b0];
      if (await page.$('#croom-first [data-sc="room-block"]')) await page.click('#croom-first [data-sc="room-block"]');
      await page.waitForTimeout(1200);
      const done = await page.evaluate(() => [((document.getElementById('croom-first-state') || {}).textContent || ''), document.activeElement && document.activeElement.id, document.querySelectorAll('#sc-msgs .sc-msg').length,
        !!document.querySelector('#croom-first [data-sc="room-report"]')]);
      st.roomBlocked = {};
      eq([arm, rpcs('room_block').length - b0, (lastRpc('room_block') || {}).body, done], [['한 번 더 누르면 차단해요', 0], 1, { p_room: 46, p_no: 1 }, ['차단함', 'croom-first-state', 0, false]],
        '🔴 (CH-15) 2인 방 막대의 「차단」은 그 자리에서 두 번 — 첫 누름은 글자만(요청 0) · 둘째에 room_block 한 번 · 그 자리 「차단함」(초점도) · 막은 사람의 말이 빠지고 「신고」도 사라진다', [arm, done]);
    }
    {
      /* (CH-15) ✕ — 막대가 접히고 초점은 방 제목 · 이 기기에선 그 방에 다시 안 뜬다(나갔다 들어와도) */
      await page.evaluate(() => scShowRoom(46, { quiet: true }));   // 차단을 푼 뒤 그 자리에서 다시 받는다(이든의 말 · 「차단」이 돌아온다)
      await page.waitForTimeout(700);
      await page.click('#croom-first [data-sc="room-bar-off"]');
      await page.waitForTimeout(250);
      const off = await page.evaluate(() => [document.getElementById('croom-first').hidden, document.activeElement && document.activeElement.id]);
      await back();
      await openRoom(46);
      const again = await page.evaluate(() => document.getElementById('croom-first').hidden);
      eq([off, again], [[true, 'croom-h'], true], '🔴 (CH-15) 막대 ✕ — 접히고 초점은 방 제목 · 나갔다 다시 들어와도 그 방에는 안 뜬다(이 기기 메모리)', [off, again]);
    }
    {
      /* 새로 켠 것처럼(이 기기 메모리를 비운다) 막대를 다시 띄우고 — (R5 검토 ⑥) 320px · (CH-17) 기기 글자 200%(글자 토큰을 두 배로) 에서
         막대 · 머리 · 말풍선 · 입력 줄이 오른쪽 밖으로 넘치지 않고 · 말 글자가 잘리지 않고 · 보내기가 화면 안 · 입력칸이 글자와 같이 자란다 */
      await page.evaluate(() => { sc.barOff = {}; return scShowRoom(46, { quiet: true }); });
      await page.waitForTimeout(700);
      const barUp = await page.evaluate(() => !document.getElementById('croom-first').hidden);
      await page.setViewportSize({ width: 320, height: 700 });
      await page.waitForTimeout(400);
      const narrow = await page.evaluate(() => { const W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('#croom-band, #croom-first .sc-first-row, #croom-first button, #croom-origin .sc-origin, #croom-foot .sc-room-form, #sc-msg-go, #sc-msgs .sc-msg')]
          .filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > W + 1).map((e) => e.id || e.className); });
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForTimeout(300);
      const big = await page.evaluate(() => new Promise((res) => {
        const root = getComputedStyle(document.documentElement), scr = document.getElementById('screen-croom');
        const keys = ['--t-2xs', '--t-xs', '--t-sm', '--t-md', '--t-lg', '--t-input'];
        keys.forEach((k) => { const v = parseFloat(root.getPropertyValue(k)); if (v) scr.style.setProperty(k, `${v * 2}px`); });
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const W = document.documentElement.clientWidth, H = window.innerHeight;
          const over = [...scr.querySelectorAll('.sc-page-head, #croom-band, #croom-first button, #sc-msgs .sc-msg, #sc-msgs .sc-day, #croom-foot .sc-room-form, #sc-msg-in, #sc-msg-go')]
            .filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > W + 1).map((e) => e.id || e.className);
          const clipped = [...scr.querySelectorAll('#sc-msgs .sc-msg-body')].filter((e) => e.scrollWidth > e.clientWidth + 1).length;
          const go = document.getElementById('sc-msg-go').getBoundingClientRect(), inp = document.getElementById('sc-msg-in'), fs = parseFloat(getComputedStyle(inp).fontSize);
          const out = [over, clipped, go.right <= W + 1 && go.bottom <= H + 1 && go.width >= 38, inp.getBoundingClientRect().height >= fs * 1.3, fs >= 30];
          keys.forEach((k) => scr.style.removeProperty(k));
          res(out);
        }));
      }));
      eq([barUp, narrow, big], [true, [], [[], 0, true, true, true]],
        '🔴 (R5 검토 ⑥ · CH-17) 320px · 기기 글자 200% — 첫 방 막대 · 머리 · 말풍선 · 입력 줄이 오른쪽 밖으로 넘치지 않고 말 글자가 잘리지 않는다 · 보내기는 화면 안 · 입력칸은 글자와 같이 자란다(높이를 못 박지 않았다)', [narrow, big]);
    }
    {
      /* (CH-16) 입력 줄 — 동그란 보내기(40±2px · 보이는 글자 없음 · 이름 「보내기」 · submit) · 빈 칸이면 꺼진 꼴(aria-disabled · 회색 바탕 --surface-2 · 그림 --text-weak) ·
         글자를 넣으면 --primary 채운 동그라미 + --surface 그림 · 입력칸은 둥근 알약(바탕 --surface-2) · 내 첫 말을 보내면 첫 방 막대가 사라진다(CH-15) */
      const look = () => page.evaluate(() => { const b = document.getElementById('sc-msg-go'), i = document.getElementById('sc-msg-in'), r = b.getBoundingClientRect();
        return [Math.abs(r.width - 40) <= 2 && Math.abs(r.height - 40) <= 2, parseFloat(getComputedStyle(b).borderTopLeftRadius) >= r.width / 2 - 1, b.textContent.trim(), b.getAttribute('aria-label'), b.getAttribute('type'),
          b.getAttribute('aria-disabled'), getComputedStyle(b).backgroundColor, getComputedStyle(b).color, parseFloat(getComputedStyle(i).borderTopLeftRadius) >= i.getBoundingClientRect().height / 2 - 1, getComputedStyle(i).backgroundColor]; });
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
      const [s2, weak, prim, surf] = [await colorOf('--surface-2'), await colorOf('--text-weak'), await colorOf('--primary'), await colorOf('--surface')];
      const empty = await look();
      await page.fill('#sc-msg-in', '안녕하세요 저도 반가워요');
      const typed = (await look()).slice(0, 8);
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(700);
      const sentOff = await page.evaluate(() => [document.getElementById('croom-first').hidden, [...document.querySelectorAll('#sc-msgs .sc-msg.me .sc-msg-body')].map((e) => e.textContent)]);
      eq([empty, typed, sentOff], [[true, true, '', '보내기', 'submit', 'true', s2, weak, true, s2], [true, true, '', '보내기', 'submit', null, prim, surf], [true, ['안녕하세요 저도 반가워요']]],
        '🔴 (CH-16) 동그란 보내기 40px(보이는 글자 없음 · 이름 「보내기」) — 빈 칸이면 꺼진 꼴(회색 바탕 · 흐린 그림) · 글자를 넣으면 --primary 채운 동그라미 + --surface 그림 · 입력칸은 둥근 알약(--surface-2) · (CH-15) 내 첫 말을 보내면 막대가 사라진다', [empty, typed, sentOff]);
    }
    {
      /* (CH-17) Tab 으로 말에 가면 초점 테두리(:focus-visible · 2px 이상) · 그 상태 Enter → 말 메뉴 · 짙은 내 풍선 위 시각 글자와 남의 풍선 시각 글자 대비 ≥ 4.5:1(계산된 색).
         (재설계 R10 · CH-09) 입력칸 왼쪽에 ＋(약속 정하기)가 생겨 거꾸로 Tab 한 번은 ＋ · 두 번에 마지막 말 */
      await page.focus('#sc-msg-in');
      await page.keyboard.press('Shift+Tab');
      const plus = await page.evaluate(() => [(document.activeElement || {}).dataset ? document.activeElement.dataset.sc : null, document.activeElement && document.activeElement.getAttribute('aria-label')]);
      eq(plus, ['plan-open', '약속 정하기'], '(R10 · CH-09) 입력칸에서 거꾸로 Tab 한 번 — 입력칸 왼쪽 ＋(이름 「약속 정하기」)', plus);
      await page.keyboard.press('Shift+Tab');
      const ring = await page.evaluate(() => { const a = document.activeElement, cs = getComputedStyle(a);
        return [a.classList.contains('sc-msg'), a.matches(':focus-visible'), cs.outlineStyle !== 'none', parseFloat(cs.outlineWidth) >= 2]; });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(400);
      const menu = await sheetUp();
      if (menu) await closeIt();
      const contrast = await page.evaluate(() => {
        const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        /* 흐리게(opacity) 만든 글자는 계산된 색에 안 나타난다 — 시각 글자와 풍선의 불투명도가 1 이 아니면 대비를 못 믿는다(0 으로 센다) */
        const pair = (m) => { if (!m) return 0; const w = m.querySelector('.sc-msg-when');
          if (getComputedStyle(w).opacity !== '1' || getComputedStyle(m).opacity !== '1') return 0;
          return Math.round(ratio(getComputedStyle(w).color, getComputedStyle(m).backgroundColor) * 10) / 10; };
        return [pair(document.querySelector('#sc-msgs .sc-msg.me.tail')), pair(document.querySelector('#sc-msgs .sc-msg:not(.me).tail'))];
      });
      eq([ring, menu, contrast.every((c) => c >= 4.5)], [[true, true, true, true], true, true], '🔴 (CH-17) Tab 으로 말에 가면 초점 테두리 · Enter 로 말 메뉴 · 짙은 내 풍선 위 시각과 남의 풍선 시각 글자 대비 4.5:1 이상(계산된 색)', [ring, menu, contrast]);
    }
    await back();

    /* ───────── 여럿 방(42)에서 방 메뉴 「신고」 → 말 고르기 — 여러 사람의 말을 고르면 「이 사람 차단」 없음 · 시트를 내려도 고르기 그대로 · ✕ 는 보내지 않고 끝(초점 ⋮) ───────── */
    await openRoom(42);
    {
      await page.click('#croom-acts [data-sc="room-menu"]');
      await page.waitForTimeout(500);
      const rows = await menuRows();
      if (await page.$('#detail-sheet [data-sc="room-report"]')) await page.click('#detail-sheet [data-sc="room-report"]');
      await page.waitForTimeout(500);
      const on = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), document.getElementById('croom-h').textContent,
        [...document.querySelectorAll('#sc-msgs .sc-msg')].map((m) => [m.dataset.msg, m.getAttribute('role'), m.getAttribute('tabindex')])]);
      for (const id of [61, 63]) if (await page.$(`#sc-msgs .sc-msg.pickable[data-msg="${id}"]`)) await page.click(`#sc-msgs .sc-msg[data-msg="${id}"]`);
      if (await page.$('#sc-pick-next')) await page.click('#sc-pick-next');
      await page.waitForTimeout(400);
      const sheet = await page.evaluate(() => [!!document.querySelector('#detail-sheet [data-sc="block"]'), (document.querySelector('#detail-sheet [data-sc="report-send"]') || { dataset: {} }).dataset.id]);
      await closeIt();
      const still = await page.evaluate(() => [document.getElementById('croom-h').textContent, document.querySelectorAll('#sc-msgs [aria-checked="true"]').length]);
      if (await page.$('#croom-acts [data-sc="pick-off"]')) await page.click('#croom-acts [data-sc="pick-off"]');
      await page.waitForTimeout(300);
      const off = await page.evaluate(() => [document.getElementById('croom-h').textContent, document.querySelectorAll('#sc-msgs [role="checkbox"]').length,
        document.activeElement && document.activeElement.dataset.sc, !!document.getElementById('sc-msg-in')]);
      eq([rows, on, sheet, still, off], [['신고', '알림 끄기', '나가기', '닫기'], [false, '신고할 말 고르기', [['60', 'checkbox', '0'], ['61', 'checkbox', '0'], ['62', 'checkbox', '0'], ['63', 'checkbox', '0'], ['64', null, null]]],
        [false, '61,63'], ['신고할 말 고르기', 2], ['다온, 유나, 소이, 나무, 바다', 0, 'room-menu', true]],
        '🔴 (CH-14) 방 메뉴(「신고 · 알림 끄기(R10 · CH-10) · 나가기 · 닫기」 — 과팅 방은 방만 나간다) 「신고」 → 말 고르기(메뉴는 내린다 · 내 말은 고를 수 없고 Tab 차례에서 빠진다) · 두 사람의 말을 고르면 신고 시트에 「이 사람 차단」 없음 · 시트를 내려도 고르기 그대로 · ✕ 는 보내지 않고 끝(머리 · 입력 줄이 돌아오고 초점은 ⋮)', [rows, on, sheet, still, off]);
    }
    {
      /* 🔴 (R6 검토 남은 일 ②) 보내기가 늦게 실패하는 사이 방이 덮였다(원래 글 띠 → 과팅 글 화면) — 돌아오면 쓴 글이 입력칸에 있고 「보내는 중」 말은 남지 않는다(실패 알림은 덮인 화면 위에) */
      st.fail = 'room_send'; st.failMsg = 'boom'; st.delay.room_send = 1500;
      await page.fill('#sc-msg-in', '늦게 실패할 말');
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(200);
      const pend = await page.evaluate(() => [...document.querySelectorAll('#sc-msgs .sc-msg.pending .sc-msg-body')].map((e) => e.textContent));
      await page.click('#croom-origin .sc-origin');
      await page.waitForTimeout(1900);
      const covered = [await page.evaluate(() => currentScreen), await toastHead()];
      await page.click('#screen-cgate .sub-back');
      await page.waitForTimeout(600);
      const back1 = await page.evaluate(() => [currentScreen, (document.getElementById('sc-msg-in') || {}).value, document.querySelectorAll('#sc-msgs .sc-msg.pending').length,
        [...document.querySelectorAll('#sc-msgs .sc-msg-body')].filter((e) => e.textContent === '늦게 실패할 말').length, (document.getElementById('sc-msg-go') || { getAttribute: () => 'none' }).getAttribute('aria-disabled')]);
      st.delay.room_send = 0; st.fail = null; st.failMsg = null;
      eq([pend, covered[0], /^문제가 생겼어요/.test(covered[1]), back1], [['늦게 실패할 말'], 'cgate', true, ['croom', '늦게 실패할 말', 0, 0, null]],
        '🔴 (R6 검토 남은 일 ②) 보내는 중에 방이 덮이고 그 사이 못 보냈다 — 실패 알림은 덮은 화면 위에 · 돌아오면 쓴 글이 입력칸에(「보내기」 켜짐) · 「보내는 중」 말은 남지 않는다', [pend, covered, back1]);
      await page.fill('#sc-msg-in', '');
    }
    {
      /* 덮인 사이 늦게 보내졌다 — 돌아오면 그 말이 한 번 · 「보내는 중」이 아니라 시각 */
      st.delay.room_send = 1500;
      await page.fill('#sc-msg-in', '늦게 간 말');
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(200);
      await page.click('#croom-origin .sc-origin');
      await page.waitForTimeout(1900);
      await page.click('#screen-cgate .sub-back');
      await page.waitForTimeout(300);
      const v = await page.evaluate(() => [document.querySelectorAll('#sc-msgs .sc-msg.pending').length,
        [...document.querySelectorAll('#sc-msgs .sc-msg.me')].filter((m) => m.querySelector('.sc-msg-body').textContent === '늦게 간 말').map((m) => [m.dataset.msg || '', m.querySelector('.sc-msg-when').textContent])]);
      st.delay.room_send = 0;
      eq([v[0], v[1].length, /^\d+$/.test((v[1][0] || [])[0] || ''), /^(오전|오후) /.test((v[1][0] || [])[1] || '')], [0, 1, true, true],
        '(R6 검토 남은 일 ②) 덮인 사이 늦게 보내진 말 — 돌아오면 한 번만 · 「보내는 중」이 아니라 시각(서버 번호를 받아 고를 수 있는 말)', v);
    }
    {
      /* 🔴 (R6 검토 남은 일 ②) 보내는 중에 그 자리에서 다시 받았다(차단 뒤 — scRoomBlock · scBlock 이 부르는 quiet 다시 받기) — 못 보냈으면 쓴 글이 입력칸으로 · 「보내는 중」은 남지 않는다 */
      st.fail = 'room_send'; st.failMsg = 'boom'; st.delay.room_send = 1500;
      await page.fill('#sc-msg-in', '다시 받는 사이 실패');
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(150);
      await page.evaluate(() => scShowRoom(42, { quiet: true }));
      await page.waitForTimeout(1900);
      const v = await page.evaluate(() => [(document.getElementById('sc-msg-in') || {}).value, document.querySelectorAll('#sc-msgs .sc-msg.pending').length,
        [...document.querySelectorAll('#sc-msgs .sc-msg-body')].filter((e) => e.textContent === '다시 받는 사이 실패').length]);
      st.delay.room_send = 0; st.fail = null; st.failMsg = null;
      eq(v, ['다시 받는 사이 실패', 0, 0], '🔴 (R6 검토 남은 일 ②) 보내는 중에 방을 그 자리에서 다시 받았고(차단 뒤) 그 사이 못 보냈다 — 쓴 글이 입력칸으로 돌아오고 「보내는 중」 말은 남지 않는다', v);
      await page.fill('#sc-msg-in', '');
    }
    {
      /* 그 자리에서 다시 받는 사이 늦게 보내졌다 — 다음 확인을 기다리지 않고 바로 한 번 보인다 · 다음 확인이 같은 말을 다시 받아도 한 번 */
      st.delay.room_send = 1500;
      await page.fill('#sc-msg-in', '다시 받는 사이 간 말');
      await page.click('#sc-room-form button[type="submit"]');
      await page.waitForTimeout(150);
      await page.evaluate(() => scShowRoom(42, { quiet: true }));
      await page.waitForTimeout(1700);
      const once = await page.evaluate(() => [[...document.querySelectorAll('#sc-msgs .sc-msg-body')].filter((e) => e.textContent === '다시 받는 사이 간 말').length, document.querySelectorAll('#sc-msgs .sc-msg.pending').length]);
      await page.evaluate(() => scRoomPollOnce());
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => [...document.querySelectorAll('#sc-msgs .sc-msg-body')].filter((e) => e.textContent === '다시 받는 사이 간 말').length);
      st.delay.room_send = 0;
      eq([once, after], [[1, 0], 1], '(R6 검토 남은 일 ②) 다시 받는 사이 늦게 보내진 말 — 바로 한 번 보이고(다음 확인을 기다리지 않는다) 다음 확인 뒤에도 한 번', [once, after]);
    }
    await back();
    st.roomFirst = false;

    await ctx.close();
});

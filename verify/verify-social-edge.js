/* 커뮤니티 화면 검사 — [16] 최악 자료 · 마무리 다듬기  (재설계 R11 · 2026-12-24)
   ─────────────────────────────────────────────────────────────────────
   커뮤니티 화면 검사를 분야별로 나눈 한 파일 — 공용 준비(가짜 서버 · 앱 사본 · 브라우저 손잡이 · [10] 셈)와 나눈 까닭·파일 목록은 verify/social-harness.js 한 곳.
   재설계 마지막 단계(synthesis 6절 12번)가 고친 것만 잰다 — 분야 파일(board·chat 은 150초 가까이)에 더하지 않고 새 파일로 나눴다.

   보는 것
     [16-1] 최악 자료(320px · break-ui) — verify/social-worst.js 가 가짜 서버의 답을 가장 긴 닉네임·학교·학과·제목·공고 이름 · 띄어쓰기 없는 말 · 큰 셈과 짧은 값으로 바꾼 채
            게시판 목록 · 글 · 팀 목록 · 모집 글 · 과팅 목록 · 과팅 글 · 대화 목록 · 대화방 · 지갑 시트 · 지갑 전체를 연다 → 화면 밖으로 넘는 것 · 상자를 뚫는 글자 · 가로 굴림 없음 ·
            맨 숫자 없음(「토큰 12,939」 · 「추천 1,284 · 댓글 1,284」 · 「산 것 12,840」 · 대화 「99+」) · 「undefined · NaN · null」 글자 없음 ·
            (R11 검토) 로그인 문 제목이 320px 에서 「…볼 / 수 있어요」로 낱말 하나를 떨구지 않는다
     [16-2] 시트 대상 줄은 링크색이 아니다(확인 시트 · 거절 까닭 — 누를 수 없는 글자) · 사진 고르기 칸(앱 단추 「사진 고르기」 · 칸은 감췄지만 초점·이름은 그대로 ·
            고른 파일 이름 한 줄 · 키보드 초점 테두리 · 이름표를 누르면 고르기 창) · 시트가 떠 있어도 알림 단추에 Tab 으로 닿는다 ·
            글 화면 아래 고정 줄이 초점 칸을 덮지 않는다(WIG F5 — scroll-padding-bottom · (R11 검토) 답글 띠가 붙어 높아진 줄도) · 과팅 「이 글에는 다시 신청할 수 없어요」 ·
            (R11 검토 · WIG Fo8) 칸을 검사하는 보내기는 걸린 칸으로 초점(인증·제보 이름 칸 · 과팅 프로필 고치기 화면의 학번 칸)
     [16-3] 대화 — 고른 말 하나가 그새 사라져도(not_found) 나머지는 보낸다 · 읽음 「1」은 낭독기에 「안 읽은 사람 1명」(맨 숫자 아님 · 말 칸 글자는 안 바뀐다) ·
            처음 그림 뒤 알림을 꺼 둔 사이에 온 남의 새 말은 숨은 알림 칸으로 한 번 읽힌다(알림이 켜진 뒤엔 말 칸이 읽으니 하지 않는다)
     [16-4] 모자람 줄에 무료가 다시 생기는 때(「월요일 0시에 무료 2번」 · 하루 안 「n시간 뒤」 · 무료 없는 종류·모르는 때는 없음) · 남의 과팅 사진 표식은 서체를 기다려 그린다(시한 뒤엔 있는 서체로) ·
            (R11 검토) 셈·잔액은 [16-1] 이 여는 화면 밖에서도 천 단위 쉼표(쓰고 난 알림 「남은 n개」 · 내 글 꼬리표 · 이번 달 합계 · 소식 · 맡긴 토큰 · 지원 수)
     [10] 🔴 이 파일이 보낸 요청 전부에 장학금 프로필이 없다 · 표에 직접 쓰지 않는다 · 내 토큰 · 화면 오류 0(runSocial 이 끝에)

   시작 상태: [3]~[7] 을 마친 학생(FILL.verified·board·gating·chat) — 로그인한 채 켜고 커뮤니티를 연다. 🔴 결제는 꺼진 채(이 파일은 결제 화면을 열지 않는다).
   실행: CHROME_PATH=... node verify/verify-social-edge.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { ok, eq, st, rpcs, now, ago, PNG, runSocial } = require('./social-harness.js');
const { worstify } = require('./social-worst.js');

/* 화면 밖으로 넘는 것 · 상자를 뚫는 글자 — 그려진 칸만(숨은 칸 · 낭독 칸 · 감춘 파일 칸 빼고). 옆으로 굴리는 줄(칩 줄)·잘라 내는 상자 안이면 그 상자가 화면 안에 있을 때 괜찮다.
   뚫는 글자는 글자 자체의 상자(Range)로 잰다 — scrollWidth 는 누르는 자리 덧판(::after · inset 음수)까지 세어 멀쩡한 단추를 넘친다고 했다 */
function overflowReport() {
  const vw = document.documentElement.clientWidth;
  const desc = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : ''}「${(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18)}」`;
  /* 봐줄 상자는 둘뿐 — 옆으로 굴리는 띠(칩 줄 · overflow-x auto/scroll 이고 세로로는 안 굴린다)와 한 줄 말줄임 상자(text-overflow: ellipsis).
     🔴 세로로 굴리는 #app 은 계산된 overflow-x 도 auto 가 된다 — 그것까지 '잘라 내는 상자'로 봐주면 모든 칸이 통과해 검사가 무력했다(R11 red-green 으로 찾음) ·
        숨김(overflow: hidden)으로 잘려 나간 글자도 넘침이다(글자가 잘려 안 보인다) */
  const app = typeof appScroller === 'function' ? appScroller() : null;
  const clipper = (el) => {
    for (let p = el.parentElement, depth = 0; p && p !== document.documentElement; p = p.parentElement, depth += 1) {
      const c = getComputedStyle(p);
      /* 옆으로 굴리는 띠 — 굴림 상자이되 #app·시트(세로로 굴리는 큰 상자)가 아니고 세로로는 넘치지 않는다(칩 줄의 overflow-y 도 계산값은 auto 라 그것으로는 못 가른다) */
      if ((c.overflowX === 'auto' || c.overflowX === 'scroll') && p !== app && !p.classList.contains('sheet') && p.scrollHeight <= p.clientHeight + 1) return p;
      if (depth < 3 && c.textOverflow === 'ellipsis' && c.overflowX !== 'visible') return p;
    }
    return null;
  };
  const bad = [];
  const roots = [...document.querySelectorAll('#app, #detail-sheet.show')];
  for (const root of roots) {
    for (const el of root.querySelectorAll('*')) {
      if (!el.getClientRects().length || el.closest('.sr-only, [hidden], .sc-file-in, svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.right > vw + 1 || r.left < -1) {
        const c = clipper(el);
        const cr = c && c.getBoundingClientRect();
        if (!(cr && cr.right <= vw + 1 && cr.left >= -1)) bad.push(['밖', desc(el), Math.round(r.left), Math.round(r.right)]);
      }
      if (cs.overflowX === 'visible' && cs.display !== 'inline') {
        const rg = document.createRange();
        let tl = Infinity, tr = -Infinity;
        for (const n of el.childNodes) {
          if (n.nodeType !== 3 || !n.textContent.trim()) continue;
          rg.selectNodeContents(n);
          for (const q of rg.getClientRects()) { tl = Math.min(tl, q.left); tr = Math.max(tr, q.right); }
        }
        if (tr > r.right + 1 || tl < r.left - 1) bad.push(['뚫음', desc(el), Math.round(tl), Math.round(tr), Math.round(r.left), Math.round(r.right)]);
      }
    }
  }
  const sc = typeof appScroller === 'function' ? appScroller() : null;
  const text = roots.map((r) => r.innerText || '').join('\n');
  return { n: bad.length, bad: bad.slice(0, 4), hscroll: !!sc && sc.scrollWidth > sc.clientWidth + 1, docWide: document.documentElement.scrollWidth > vw + 1,
    junk: (text.match(/\b(?:undefined|NaN|null|\[object [A-Za-z]+\])\b/g) || []).slice(0, 3) };
}

runSocial({ title: '커뮤니티 화면 검증 — 최악 자료 · 마무리 다듬기', fill: ['verified', 'board', 'gating', 'chat'], minSent: 10 }, async ({ onPort, newPage, settle, tab }) => {
  /* ═══════════ [16-1] 최악 자료 (320px) ═══════════ */
  console.log('\n[16-1] 최악 자료(320px · break-ui) — 긴 값·짧은 값·큰 셈이 화면 밖으로 넘지 않는다 · 맨 숫자 없음');
  {
    /* (R11 검토 · ⑭) 로그인 문 제목 — 320px 에서 「로그인하면 커뮤니티를 볼 / 수 있어요」처럼 둘째 줄에 낱말 하나를 떨구지 않는다(.sc-gate-title text-wrap: balance).
       글자마다 Range 로 줄을 가려 「볼 수」가 한 줄에 같이 있는지 본다(줄 끝 빈칸은 폭 0 이라 빠진다) */
    const { ctx: gctx, page: g } = await newPage(false, { viewport: { width: 320, height: 640 } });
    await g.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(g);
    await g.click('.nav-item[data-nav="community"]');
    await g.waitForTimeout(700);
    const gateLines = await g.evaluate(() => {
      const t = document.querySelector('#community-body .sc-gate-title');
      const n = t && t.firstChild;
      if (!n || n.nodeType !== 3) return null;
      const rg = document.createRange(), lines = [];
      for (let i = 0; i < n.length; i += 1) {
        rg.setStart(n, i); rg.setEnd(n, i + 1);
        const r = rg.getClientRects()[0];
        if (!r || !r.width) continue;
        let L = lines.find((x) => Math.abs(x.top - r.top) < 4);
        if (!L) lines.push(L = { top: r.top, s: '' });
        L.s += n.data[i];
      }
      return lines.sort((a, b) => a.top - b.top).map((x) => x.s.trim());
    });
    await gctx.close();
    eq([gateLines && gateLines.length, !!gateLines && gateLines.some((l) => l.includes('볼 수'))], [2, true],
      '(R11 검토 · ⑭) 320px 로그인 문 제목은 두 줄이고 「볼 수 있어요」가 한 줄에 같이 있다 — 둘째 줄에 낱말 하나가 떨어지지 않는다(커뮤니티 전용 .sc-gate-title · text-wrap: balance)', gateLines);
  }
  {
    st.morph = (name, r) => worstify(r);
    st.moreRooms = true;
    const read41 = st.read41;
    st.read41 = false;   // 방 41 의 안 읽은 말 1 → 최악 자료 120(머리 「99+」)
    const { ctx: wctx, page: w } = await newPage(true, { viewport: { width: 320, height: 640 } });
    await w.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(w);
    await w.click('.nav-item[data-nav="community"]');
    await w.waitForTimeout(1100);
    const outs = [];
    /* EDGE_SHOTS=<폴더> 면 잰 화면마다 사진을 남긴다(개발용 — 넘침을 눈으로 볼 때) */
    const look = async (label) => { const r = await w.evaluate(overflowReport); outs.push([label, r]); if (process.env.EDGE_SHOTS) await w.screenshot({ path: `${process.env.EDGE_SHOTS}/${outs.length}-${label.replace(/\s/g, '')}.png` }).catch(() => {}); return r; };
    const go = async (sel, wait) => { if (await w.$(sel)) { await w.click(sel); await w.waitForTimeout(wait || 900); return true; } outs.push(['없음', sel]); return false; };
    const back = async (name) => { await go(`#screen-${name} .sub-back`, 700); };
    /* 카나리아 — 검출기가 무력하지 않은가(🔴 R11 에서 #app 을 '잘라 내는 상자'로 봐줘 모든 칸이 통과하던 것을 red-green 으로 찾았다): 일부러 넘치는 칸 둘
       (상자를 뚫는 띄어쓰기 없는 글자 · 화면보다 넓은 칸)을 넣어 둘 다 잡히는지 보고 뗀다 */
    await w.evaluate(() => {
      const host = document.getElementById('community-body');
      const a = document.createElement('div'); a.id = 'edge-canary-a'; a.style.width = '120px'; a.style.whiteSpace = 'nowrap'; a.style.overflowWrap = 'normal'; a.textContent = 'IMG_20251214_183022_HDR_portrait_edited_final';
      const b2 = document.createElement('div'); b2.id = 'edge-canary-b'; b2.style.width = '480px'; b2.style.height = '8px';
      host.prepend(a, b2);
    });
    const cr = await w.evaluate(overflowReport);
    await w.evaluate(() => { ['edge-canary-a', 'edge-canary-b'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); }); });
    const canary = [cr.bad.some((x) => x[0] === '뚫음' && /edge-canary-a/.test(x[1])), cr.bad.some((x) => x[0] === '밖' && /edge-canary-b/.test(x[1]))];
    await look('게시판 목록');
    const nums = await w.evaluate(() => [((document.getElementById('sc-purse') || {}).textContent || '').trim(), (document.getElementById('sc-purse') || { getAttribute: () => '' }).getAttribute('aria-label'),
      ((document.getElementById('sc-chat-n') || {}).textContent || '').trim(),
      ((document.querySelector('#community-body .sc-post .sc-post-meta') || {}).textContent || '').replace(/\s+/g, ' ').trim().replace(/^.* · (추천 )/, '$1')]);
    if (await go('#community-body .sc-post[data-cm="open"]')) { await look('글'); await back('cpost'); }
    await tab(w, '팀 모집');
    await w.waitForTimeout(500);
    await look('팀 목록');
    if (await go('#tm-body .sc-post[data-id="31"]')) { await look('모집 글'); await back('cteam'); }
    await tab(w, '과팅');
    await w.waitForTimeout(600);
    await look('과팅 목록');
    if (await go('#gt-list .gt-row[data-id="61"]')) { await look('과팅 글'); await back('cgate'); }
    await w.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-chat').click(); });
    await w.waitForTimeout(900);
    await look('대화 목록');
    if (await go('#crooms-body .sc-room-row[data-room="41"]', 1100)) { await look('대화방'); await back('croom'); }
    await back('crooms');
    await w.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-purse').click(); });
    await w.waitForTimeout(800);
    await look('지갑 시트');
    const bal = await w.evaluate(() => [((document.querySelector('#detail-sheet .sc-balance-num') || {}).firstChild || {}).textContent || '', ((document.querySelector('#detail-sheet .sc-balance .sc-lead') || {}).textContent || '').trim(),
      ((document.querySelector('#detail-sheet .sc-balance [data-sc="holds-open"]') || {}).textContent || '').replace(/\s+/g, ' ').trim()]);
    if (await go('#detail-sheet [data-sc="wallet-all"]')) {
      await look('지갑 전체');
      await w.evaluate(() => { const s = appScroller(); s.scrollTop = s.scrollHeight; });
      await w.waitForTimeout(400);
      await look('지갑 전체 끝');
    }
    await wctx.close();
    st.morph = null;
    st.read41 = read41;
    eq(canary, [true, true], '[16-1] 검출기 카나리아 — 일부러 넘치게 넣은 칸 둘(상자를 뚫는 글자 · 화면보다 넓은 칸)을 잡는다(검출기가 무력하지 않다)');
    const broken = outs.filter(([, r]) => !r || r.n || r.hscroll || r.docWide || (r.junk && r.junk.length) || typeof r === 'string');
    eq(broken, [], '🔴 (R11 · break-ui) 320px 최악 자료 — 열 화면(게시판 목록 · 글 · 팀 목록 · 모집 글 · 과팅 목록 · 과팅 글 · 대화 목록 · 대화방 · 지갑 시트 · 지갑 전체) 어디에도 화면 밖으로 넘는 칸 · 상자를 뚫는 글자 · 가로 굴림 · 「undefined · NaN · null」 이 없다(못 연 화면도 빨강)');
    eq(outs.map((x) => x[0]), ['게시판 목록', '글', '팀 목록', '모집 글', '과팅 목록', '과팅 글', '대화 목록', '대화방', '지갑 시트', '지갑 전체', '지갑 전체 끝'], '[16-1] 열 화면 + 지갑 전체 끝까지 다 열어 쟀다(못 연 화면이 없다)');
    eq([nums, bal], [['토큰 12,939', '토큰 12,939, 지갑', '99+', '추천 1,284 · 댓글 1,284'], ['12,939', '산 것 12,840 · 받은 것 99', '맡긴 토큰 20 ›']],
      '🔴 (R11 · break-ui) 맨 숫자를 그리지 않는다 — 머리 알약 「토큰 12,939」(낭독도) · 대화 「99+」 · 목록 「추천 1,284 · 댓글 1,284」 · 지갑 「12,939」 · 「산 것 12,840 · 받은 것 99」(천 단위 쉼표 — 앱의 원 금액과 같은 ko-KR)', [nums, bal]);
  }

  /* ═══════════ [16-2] 시트 대상 줄 · 사진 고르기 칸 · 알림 단추 Tab · 과팅 낱말 ═══════════ */
  console.log('\n[16-2] 시트 대상 줄 · 사진 고르기 칸 · 알림 단추 Tab · 과팅 낱말');
  const { ctx, page } = await newPage(true);
  await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
  await settle(page);
  await page.click('.nav-item[data-nav="community"]');
  await page.waitForTimeout(800);
  const cdp = await ctx.newCDPSession(page);
  const closeIt = async () => { await page.evaluate(() => { if (document.getElementById('detail-sheet').classList.contains('show')) closeSheet(); }); await page.waitForTimeout(350); };
  const toastText = () => page.evaluate(() => [((document.querySelector('#toast .toast-head') || {}).textContent || ''), ((document.querySelector('#toast .toast-sub') || {}).textContent || '')].filter(Boolean).join(' · '));
  /* 낭독기가 받는 이름 — 크롬 접근성 트리(CDP)에서 그 칸의 계산된 이름 */
  const axName = async (sel) => {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
    if (!nodeId) return null;
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const n = nodes && nodes[0];
    return n && n.name ? n.name.value : null;
  };
  {
    /* 누를 수 없는 대상 줄은 링크색(--accent)이 아니다 — 확인 시트(scConfirm · 받고 성사) · 거절 까닭 시트(tmDeclineOpen) · 값은 토큰 --text-sub */
    const tone = await page.evaluate(() => {
      const probe = (v) => { const d = document.createElement('span'); d.style.color = `var(${v})`; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
      const ref = () => { const e = document.querySelector('#detail-sheet p.sc-post-ref'); return e ? [e.textContent, getComputedStyle(e).color] : null; };
      scConfirm({ target: '나래 · 영상 편집 팀', title: '받으면 성사돼요', result: '대화방이 열리고 맡긴 값이 쓰여요', ok: '받고 성사', run: () => {} });
      const a = ref();
      tm.offers = [{ id: 7001, kind: 'apply', post_id: 31, post_title: '영상 편집 팀', other_nickname: '나래', status: 'waiting', incoming: true }];
      tmDeclineOpen(7001);
      const b = ref();
      return [a, b, probe('--text-sub'), probe('--accent')];
    });
    await closeIt();
    eq([tone[0] && tone[0][0], tone[0] && tone[0][1] === tone[2], tone[1] && tone[1][0], tone[1] && tone[1][1] === tone[2], tone[0] && tone[0][1] !== tone[3]],
      ['나래 · 영상 편집 팀', true, '나래 · 영상 편집 팀', true, true],
      '🔴 (R11 · R3·R5 가 미룬 다듬기) 시트의 대상 줄(확인 시트 · 거절 까닭)은 누를 수 없는 글자라 링크색이 아니다 — --text-sub(누를 수 있는 글자만 --accent)', tone);
  }
  {
    /* 사진 고르기 칸(scFileField) — 인증·제보 시트(#sc-cfile)로 잰다(과팅 사진 #gt-photo · 학교 서류 #sc-dfile 도 같은 부품) */
    await page.evaluate(() => scClaimOpen());
    await page.waitForTimeout(400);
    const look = await page.evaluate(() => {
      const inp = document.getElementById('sc-cfile'), lab = document.querySelector('#detail-sheet label[for="sc-cfile"]'), nm = document.getElementById('sc-cfile-name');
      const r = inp ? inp.getBoundingClientRect() : null, lr = lab ? lab.getBoundingClientRect() : null;
      return [!!inp && inp.type === 'file' && inp.accept === 'image/*' && inp.tabIndex >= 0 && !inp.disabled, !!r && r.width <= 1 && r.height <= 1 && getComputedStyle(inp).opacity === '0',
        lab ? [lab.textContent.trim(), lab.classList.contains('btn'), lr.width > 60 && lr.height >= 40] : null, nm ? nm.hidden : 'none'];
    });
    const name = await axName('#sc-cfile');
    const LONG = 'IMG_20251214_183022_HDR_portrait_edited_edited_final.png';
    await page.setInputFiles('#sc-cfile', { name: LONG, mimeType: 'image/png', buffer: PNG });
    await page.waitForTimeout(200);
    const picked = await page.evaluate(() => {
      const nm = document.getElementById('sc-cfile-name'), sheet = document.getElementById('detail-sheet').getBoundingClientRect();
      if (!nm) return null;   // 이름 줄이 없다(옛 기본 파일 단추) — 멈추지 않고 아래 대조가 빨개진다
      const r = nm.getBoundingClientRect();
      return [nm.hidden, nm.textContent, nm.scrollWidth > nm.clientWidth, r.right <= sheet.right + 1, nm.title];
    });
    /* 키보드 — 한마디 칸에서 Tab 한 번이면 감춘 칸에 초점(낭독 이름 그대로) · 그때 이름표 단추에 초점 테두리 */
    await page.focus('#sc-cnote');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    const kb = await page.evaluate(() => { const l = document.querySelector('#detail-sheet label[for="sc-cfile"]'); return [document.activeElement && document.activeElement.id, l ? getComputedStyle(l).outlineStyle : null]; });
    const chooser = (await page.$('#detail-sheet label[for="sc-cfile"]'))
      ? await Promise.all([page.waitForEvent('filechooser', { timeout: 3000 }).then(() => true, () => false), page.click('#detail-sheet label[for="sc-cfile"]')]).then(([x]) => x) : false;
    await closeIt();
    eq([look, name, picked, kb, chooser],
      [[true, true, ['사진 고르기', true, true], true], '사진 (합격 인증·영수증은 꼭)', [false, LONG, true, true, LONG], ['sc-cfile', 'solid'], true],
      '🔴 (R11 · 조정자가 사진에서 본 것) 사진 고르기 칸 — 브라우저 기본 파일 단추 대신 앱 단추 꼴 이름표 「사진 고르기」(44px 안팎) · 칸은 감췄지만(1px · 투명) 초점을 받고 accept 그대로 · 낭독 이름은 칸 이름 「사진 (합격 인증·영수증은 꼭)」 · 고르면 파일 이름 한 줄(긴 카메라 이름은 말줄임 · 전체는 title · 시트 밖으로 안 넘음) · Tab 으로 닿으면 이름표에 초점 테두리 · 이름표를 누르면 고르기 창',
      [look, name, picked, kb, chooser]);
  }
  {
    /* 시트가 떠 있어도(초점 가두기) 앱 알림의 단추에 Tab 으로 닿는다 — 차례 끝에 알림 단추 · 그다음 Tab 은 시트 처음 · Shift+Tab 으로도 · Enter 로 누른다 */
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-purse').click(); });
    await page.waitForTimeout(700);
    await page.evaluate(() => { window.__tbRan = 0; toast('신고를 보냈어요', { label: '차단', run: () => { window.__tbRan = 1; } }); const list = scTabbables(document.getElementById('detail-sheet')); list[list.length - 1].focus(); });
    await page.keyboard.press('Tab');
    const t1 = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#toast .toast-undo'));
    await page.keyboard.press('Tab');
    const t2 = await page.evaluate(() => { const list = scTabbables(document.getElementById('detail-sheet')); return document.activeElement === list[0]; });
    await page.keyboard.press('Shift+Tab');
    const t3 = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('#toast .toast-undo'));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const ran = await page.evaluate(() => window.__tbRan);
    await closeIt();
    eq([t1, t2, t3, ran], [true, true, true, 1], '🔴 (R11 · R9 검토가 넘김) 커뮤니티 시트가 떠 있어도 알림의 단추(「차단」 · 「보기」 …)에 키보드로 닿는다 — 시트 끝에서 Tab → 알림 단추 → Tab → 시트 처음 · Shift+Tab 으로 되돌아 닿고 Enter 로 누른다', [t1, t2, t3, ran]);
  }
  {
    /* (WIG F5) 아래 고정 줄(댓글 줄 · 입력 줄 · 행동 막대 — .sc-page-foot)이 Tab 으로 내려간 칸을 덮지 않게 — 글 화면에서 굴리는 #app 의 scroll-padding-bottom 이 그 줄 높이 이상 ·
       목록 화면(커뮤니티 탭)에는 붙지 않는다(아래 탭 자리 여백이 따로 있다) · 실제로 맨 아래 칸에 초점을 주면 그 칸이 고정 줄 위에 선다 */
    const padOf = () => page.evaluate(() => parseFloat(getComputedStyle(appScroller()).scrollPaddingBottom) || 0);
    const onList = await padOf();
    if (await page.$('#community-body .sc-post[data-cm="open"]')) await page.click('#community-body .sc-post[data-cm="open"]');
    await page.waitForTimeout(900);
    const f5Probe = () => page.evaluate(() => {
      const foot = document.querySelector('#screen-cpost .sc-page-foot');
      const pad = parseFloat(getComputedStyle(appScroller()).scrollPaddingBottom) || 0;
      const sc = appScroller();
      const spacer = document.createElement('div'); spacer.style.height = '1600px'; document.getElementById('cpost-body').prepend(spacer);   // 글이 짧아도 맨 아래 칸이 고정 줄 밑에 오게 위를 늘린다(재고 나서 뗀다)
      const last = [...document.querySelectorAll('#cpost-body button, #cpost-body a[href]')].filter((e) => e.getClientRects().length).pop();
      /* 🔴 (R11 검토) 멀리 있는 칸에 초점을 주면 크롬은 그 칸을 가운데로 굴린다 — 여백이 모자라도 늘 보여 아래 셋째 대조가 헛돌았다.
         초점 여백 경계에 반쯤 걸친 자리(칸 머리가 「창 끝 − 여백」보다 10px 위)에서 주면 크롬은 칸 끝을 「창 끝 − 여백」에 맞춘다 — 그때 고정 줄에 가리는지가 진짜 가림이다 */
      if (last) {
        sc.scrollTop = 0;
        const sp = sc.getBoundingClientRect(), lr0 = last.getBoundingClientRect();
        sc.scrollTop += lr0.top - (sp.bottom - pad - 10);
        last.focus();
      }
      const lr = last ? last.getBoundingClientRect() : null, fr = foot ? foot.getBoundingClientRect() : null;
      const band = document.getElementById('cm-reply-to');
      const out = [currentScreen, !!foot && pad >= foot.offsetHeight, !!lr && !!fr && lr.bottom <= fr.top + 1, !!band && !band.hidden];
      spacer.remove();
      return out;
    });
    const f5 = await f5Probe();
    /* (R11 검토) 「답글」을 누르면 고정 줄에 답글 띠가 붙어 줄이 높아진다(65 → 97px 안팎) — 그 꼴에서도 초점 칸이 줄 위에 서야 한다(전에는 여백 80px 이라 17px 가렸다) */
    const rb = await page.$('#cpost-body [data-cm="reply"]');
    if (rb) { await rb.click(); await page.waitForTimeout(300); }
    const f5r = await f5Probe();
    if (await page.$('#screen-cpost [data-cm="reply-off"]')) await page.click('#screen-cpost [data-cm="reply-off"]');
    await page.waitForTimeout(200);
    if (await page.$('#screen-cpost .sub-back')) await page.click('#screen-cpost .sub-back');
    await page.waitForTimeout(500);
    eq([onList, f5, f5r], [0, ['cpost', true, true, false], ['cpost', true, true, true]], '(R11 · WIG F5) 글·방·쓰기 화면은 아래 고정 줄 높이만큼 초점 굴림 여백(scroll-padding-bottom)을 둔다 — 맨 아래 단추에 초점을 주면 고정 줄 위에 선다(전에는 Tab 으로 내려간 칸을 댓글 줄·입력 줄이 덮었다) · (R11 검토) 답글 띠가 붙어 높아진 줄에서도 · 목록 화면엔 없음', [onList, f5, f5r]);
  }
  {
    /* 과팅 신청을 주선자가 거절한 글(declined_before · D23)은 「다시 신청할 수 없어요」 — 서버 낱말은 팀과 같지만 과팅은 「신청」(팀은 「지원」 그대로) */
    await tab(page, '과팅');
    await page.waitForTimeout(700);
    await page.evaluate(() => gtApplyOpen(61, 'guest'));
    await page.waitForTimeout(400);
    st.fail = 'gating_apply'; st.failMsg = 'declined_before';
    if (await page.$('#detail-sheet [data-gt="apply-send"]')) await page.click('#detail-sheet [data-gt="apply-send"]');
    await page.waitForTimeout(700);
    const err = await page.evaluate(() => [((document.getElementById('gt-aerr') || {}).textContent || '').trim(), scErrText({ json: { message: 'declined_before' } })]);
    st.fail = null; st.failMsg = null;
    await closeIt();
    eq(err, ['이 글에는 다시 신청할 수 없어요', '이 글에는 다시 지원할 수 없어요'], '(R11 · R7 검토가 넘긴 문구) 주선자가 거절한 과팅 글에 다시 신청하면 「이 글에는 다시 신청할 수 없어요」 — 팀은 그대로 「지원」(같은 서버 낱말 declined_before · 부르는 곳이 글자를 고른다)', err);
  }
  {
    /* (WIG Fo8 · R11 · R11 검토) 칸을 검사하는 보내기는 오류 글과 함께 걸린 칸으로 초점 — 인증·제보 시트(이름 빈 칸 → 이름 칸) ·
       과팅 프로필 고치기 화면(쓰기 화면 틀 · 학번이 틀리면 머리 아래 한 줄 + 학번 칸 — 전에는 처음 만드는 폼만 칸으로 갔다) */
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); scClaimOpen(); });
    await page.waitForTimeout(400);
    if (await page.$('#detail-sheet [data-sc="claim-send"]')) await page.click('#detail-sheet [data-sc="claim-send"]');
    await page.waitForTimeout(300);
    const claim = await page.evaluate(() => [document.activeElement && document.activeElement.id, ((document.getElementById('sc-cerr') || {}).textContent || '').trim()]);
    await closeIt();
    await page.evaluate(() => { gt.me = null; gt.meLoaded = false; });
    await page.evaluate(() => gtProfileOpen());
    await page.waitForTimeout(800);
    const opened = await page.evaluate(() => currentScreen);
    if (await page.$('#gt-year')) await page.fill('#gt-year', '99');
    if (await page.$('#sc-write-go')) await page.click('#sc-write-go');
    await page.waitForTimeout(500);
    const prof = await page.evaluate(() => [document.activeElement && document.activeElement.id, ((document.getElementById('cw-err') || {}).textContent || '').trim()]);
    if (await page.evaluate(() => currentScreen === 'cwrite')) { await page.click('#screen-cwrite .sub-back'); await page.waitForTimeout(400); }
    eq([claim, opened, prof], [['sc-ctitle', '이름이나 주소를 적어 주세요'], 'cwrite', ['gt-year', '학번은 두 자리 숫자로 적어 주세요']],
      '(WIG Fo8 · R11 검토) 칸을 검사하는 보내기는 걸린 칸으로 초점 — 인증·제보 「올리기」를 이름 없이 누르면 이름 칸 · 과팅 프로필 고치기 화면에서 학번이 틀리면 머리 아래 한 줄 「학번은 두 자리 숫자로 적어 주세요」 + 학번 칸', [claim, opened, prof]);
  }

  /* ═══════════ [16-3] 대화 — 사라진 말 건너뛰기 · 읽음 낭독 · 알림 꺼 둔 사이 새 말 ═══════════ */
  console.log('\n[16-3] 대화 — 말 고르기 신고 건너뛰기 · 읽음 「안 읽은 사람 n명」 · 알림 꺼 둔 사이 새 말');
  {
    /* (CH-14) 고른 말 셋 중 하나가 그새 안 보이게 됐다(서버 not_found) — 그 말만 건너뛰고 나머지를 보낸다 · 알림 「신고를 보냈어요 · 사라진 말 1개는 뺐어요」 · 시트는 닫힌다.
       말 하나만 골랐으면 전처럼 그 자리에서 멈춘다(시트 그대로 · 까닭 알림) */
    const n0 = rpcs('report_create').length;
    await page.evaluate(() => scReportOpen('message', '50,51,52', { blockId: null }));
    await page.waitForTimeout(300);
    await page.click('#sc-rreason .chip[data-v="광고·도배"]');
    st.fail = 'report_create'; st.failMsg = 'not_found';
    await page.click('#detail-sheet [data-sc="report-send"]');
    await page.waitForTimeout(800);
    const multi = [rpcs('report_create').slice(n0).map((r) => r.body.p_id), await toastText(), await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'))];
    const n1 = rpcs('report_create').length;
    await page.evaluate(() => scReportOpen('message', '50', { blockId: null }));
    await page.waitForTimeout(300);
    await page.click('#sc-rreason .chip[data-v="광고·도배"]');
    st.fail = 'report_create'; st.failMsg = 'not_found';
    await page.click('#detail-sheet [data-sc="report-send"]');
    await page.waitForTimeout(700);
    const single = [rpcs('report_create').slice(n1).length, await toastText(), await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show'))];
    st.fail = null; st.failMsg = null;
    await closeIt();
    eq([multi, single], [[[50, 51, 52], '신고를 보냈어요 · 사라진 말 1개는 뺐어요', false], [1, '찾지 못했어요', true]],
      '🔴 (R11 · R9 검토가 넘김 · CH-14) 고른 말 하나가 그새 사라졌으면(not_found) 그 말만 건너뛰고 나머지를 보낸다(전에는 거기서 멈춰 다시 눌러도 나머지를 영영 못 보냈다) · 알림이 뺀 수를 말한다 · 하나만 골랐으면 그 자리에서 멈춘다', [multi, single]);
  }
  const ROW = (no, nickname, extra) => Object.assign({ no, nickname, school: '한국대학교', side: null, me: false, gone: false, last_read_id: 0, joined_at: ago(60 * 24 * 3), left_at: null, blocked_by_me: false }, extra);
  const openRooms = async () => { await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-chat').click(); }); await page.waitForTimeout(800); };
  const backRoom = async () => { await page.click('#screen-croom .sub-back'); await page.waitForTimeout(600); };
  st.moreRooms = true;
  await openRooms();
  {
    /* 읽음 「1」 — 낭독기에는 맨 숫자 「1」이 아니라 말 끝 「안 읽은 사람 1명」(크롬 접근성 트리) · 상대가 읽어도 말 칸 글자는 그대로(속성만 바뀐다 — role=log 가 다시 읽지 않게) */
    st.members[41] = [ROW(1, '나래', { last_read_id: 51 }), ROW(2, '가람', { me: true, school: '한국외국어대학교', last_read_id: 52 })];
    await page.click('#crooms-body .sc-room-row[data-room="41"]');
    await page.waitForTimeout(1100);
    const axTexts = async () => { const { nodes } = await cdp.send('Accessibility.getFullAXTree'); return nodes.filter((n) => !n.ignored && n.role && n.role.value === 'StaticText').map((n) => (n.name && n.name.value) || ''); };
    const before = await axTexts();
    await page.evaluate(() => {
      const m = document.querySelector('#sc-msgs .sc-msg.me[data-msg="52"]');
      window.__muts = [];
      if (m) new MutationObserver((ms) => ms.forEach((x) => window.__muts.push(x.type + (x.attributeName ? ':' + x.attributeName : '')))).observe(m, { subtree: true, childList: true, characterData: true, attributes: true });
    });
    st.members[41] = [ROW(1, '나래', { last_read_id: 52 }), ROW(2, '가람', { me: true, school: '한국외국어대학교', last_read_id: 52 })];
    await page.evaluate(async () => { if (sc.room) sc.room.sideAt = 0; await scRoomPollOnce(); });
    await page.waitForTimeout(300);
    const after = await axTexts();
    const muts = await page.evaluate(() => window.__muts.slice());
    eq([before.some((t) => t === ', 안 읽은 사람 1명'), before.includes('1'), after.some((t) => /안 읽은 사람/.test(t)), muts],
      [true, false, false, ['attributes:data-unread']],
      '🔴 (R11 · R10 이 넘김 · CH-07) 읽음 「1」은 낭독기에 말 끝 「안 읽은 사람 1명」(맨 숫자 「1」은 안 읽힌다) · 상대가 읽으면 사라지고 말 칸에는 속성 하나만 바뀐다(글자·칸을 갈지 않는다 — role=log 가 그 말을 다시 읽지 않게)', [before.filter((t) => /안 읽|^1$/.test(t)), after.filter((t) => /안 읽/.test(t)), muts]);
    await backRoom();
  }
  {
    /* 처음 그림 뒤 SC_HUSH_MS 동안 말 칸 알림을 꺼 둔다(받아 온 말을 새 말로 읽지 않게) — 그 사이에 온 남의 새 말은 숨은 알림 칸(#sc-live)으로 한 번 읽힌다 · 알림이 다시 켜진 뒤 온 말은 말 칸이 읽으니 하지 않는다 */
    st.more43 = 0;
    await page.click('#crooms-body .sc-room-row[data-room="43"]');
    const hushed = await page.waitForFunction(() => { const b = document.getElementById('sc-msgs'); return !!b && b.getAttribute('aria-live') === 'off' && b.querySelector('.sc-msg'); }, null, { timeout: 3000, polling: 30 }).then(() => true, () => false);
    st.more43 = 1;
    await page.evaluate(async () => { await scRoomPollOnce(); });
    await page.waitForTimeout(150);
    const said = await page.evaluate(() => [(document.getElementById('sc-live') || {}).textContent || '', (document.getElementById('sc-msgs') || { getAttribute: () => '' }).getAttribute('aria-live')]);
    await page.waitForTimeout(1000);
    st.more43 = 2;
    await page.evaluate(async () => { await scRoomPollOnce(); });
    await page.waitForTimeout(150);
    const later = await page.evaluate(() => [(document.getElementById('sc-live') || {}).textContent || '', (document.getElementById('sc-msgs') || { getAttribute: () => 'x' }).getAttribute('aria-live'), !!document.querySelector('#sc-msgs .sc-msg[data-msg="1122"]')]);
    st.more43 = 0;
    await backRoom();
    eq([hushed, /새로 온 말 1$/.test(said[0]), said[1], /새로 온 말 2/.test(later[0]), later[1], later[2]], [true, true, 'off', false, null, true],
      '🔴 (R11 · R6 검토가 넘김) 방을 처음 그린 뒤 말 칸 알림을 꺼 둔 사이에 온 남의 새 말은 숨은 알림 칸으로 한 번 읽힌다(「이름, 시각, 말」 — 전에는 그 사이의 말을 낭독기가 놓쳤다) · 알림이 켜진 뒤 온 말은 말 칸이 읽으니 따로 읽히지 않는다', [said, later]);
  }

  /* ═══════════ [16-4] 모자람 줄의 다시 생기는 때 · 표식 서체 ═══════════ */
  console.log('\n[16-4] 모자람 줄 「월요일 0시에 무료 n번」 · 남의 과팅 사진 표식은 서체를 기다린다');
  {
    const again = await page.evaluate(() => {
      const keep = sc.wallet;
      const html = (kind, price) => { const d = document.createElement('div'); d.innerHTML = scShortHtml(scShortOf(kind, price)); const a = d.querySelector('.sc-short-again'), s0 = d.querySelector('.sc-short > span');
        return [s0 ? s0.textContent : '', !!d.querySelector('.sc-short [data-sc="short-earn"]'), a ? a.textContent : null]; };
      sc.wallet = Object.assign({}, keep, { paid: 0, free: 1, week_resets_at: new Date(Date.now() + 3 * 86400000).toISOString(),
        kinds: keep.kinds.map((x) => (x.kind === 'team_apply' ? Object.assign({}, x, { weekly_free: 2, free_left: 0 }) : x.kind === 'gating_join' ? Object.assign({}, x, { weekly_free: 1, free_left: 1 }) : x)) });
      const out = [html('team_apply', 5)];
      sc.wallet.week_resets_at = new Date(Date.now() + 5 * 3600000 - 60000).toISOString();
      out.push(html('team_apply', 5)[2]);
      sc.wallet.week_resets_at = null;
      out.push(html('team_apply', 5)[2]);
      sc.wallet.week_resets_at = new Date(Date.now() + 3 * 86400000).toISOString();
      out.push(html('review.read', 5)[2], html('gating_join', 5)[0]);
      sc.wallet = keep;
      return out;
    });
    eq(again, [['4개 모자라요', true, '월요일 0시에 무료 2번'], '5시간 뒤 무료 2번', null, null, ''],
      '🔴 (R11 · W07 (a)) 모자람 줄 — 이번 주 무료가 있는 종류(팀 지원 · 무료 다 씀)면 「n개 모자라요 · 토큰 받는 법 ›」 밑에 「월요일 0시에 무료 2번」(하루 안이면 「5시간 뒤 무료 2번」 · 때는 서버 week_resets_at) · 서버가 때를 안 주면 · 무료가 없는 종류(후기 열람)면 줄 없음 · 무료가 남았으면 모자람 자체가 없다', again);
  }
  {
    /* (R11 검토 · ②) 셈·잔액은 [16-1] 이 여는 화면 밖에서도 천 단위 쉼표 — 쓰고 난 알림 「(남은 n개)」(머리 알약과 같은 잔액) · 내 글 꼬리표 「새 댓글 n」(같은 줄 「댓글 1,284」 옆) ·
       이번 달 합계 「받음 +n · 씀 −n」 · 들어온 토큰 소식 · 맡긴 토큰 알약·시트 구석 · 「지원 n · n명 확인」. 잔액은 가짜 서버 지갑(산 것 12,840 + 받은 것 99), 이번 달 줄은 가짜 장부로 준다 */
    const keepW = st.wallet, keepF = st.free, keepL = st.ledgerMore;
    st.wallet = Object.assign({}, keepW || {}, { paid: 12840 });
    st.free = 99;
    st.ledgerMore = [{ id: 9101, d_paid: 1500, d_free: 0, reason: 'buy:pack_l', ref: 'o-9', created_at: now }, { id: 9102, d_paid: 0, d_free: -1200, reason: 'spend:post.bump', ref: 'post:1', created_at: now }];
    const counts = await page.evaluate(async () => {
      const spent = await scSpentNote({ t: 13000, f: 0, known: true }, '썼어요');
      const month = await scLedMonth();
      const bal = scBalanceHtml({ held_tokens: 1500, held: 3, claims_pending: 1200, paid: 0, free: 0 });
      return [spent, String(month || '').replace(/^\d+월 /, ''), /새 댓글 1,284</.test(cmTagsHtml({ status: 'open' }, 1284, 2)),
        /맡긴 토큰 1,500</.test(bal) && /확인 중 1,200</.test(bal), scHoldsHead(1500, 0).includes('>토큰 1,500<'),
        scNewsTokens([{ id: 1, d_paid: 1500, d_free: 0, reason: 'x' }]).text, tmApplyNHtml({ apply_n: 1284, seen_n: 1000 })];
    });
    st.wallet = keepW; st.free = keepF; st.ledgerMore = keepL;
    await page.evaluate(() => scLoadWallet());
    eq(counts, [' · 토큰 61개를 썼어요(남은 12,939개)', '받음 +1,530 · 씀 −1,200', true, true, true, '토큰 1,500개가 들어왔어요', '<p class="tm-apply-n">지원 1,284 · 1,000명 확인</p>'],
      '🔴 (R11 검토 · break-ui 맨 숫자) 셈·잔액은 어디서나 천 단위 쉼표(scN) — 쓰고 난 알림 「남은 12,939개」 · 내 글 꼬리표 「새 댓글 1,284」 · 이번 달 「받음 +1,530 · 씀 −1,200」 · 맡긴 토큰·확인 중 알약 · 맡긴 토큰 시트 구석 · 들어온 토큰 소식 · 「지원 1,284 · 1,000명 확인」(🔴 공고 시트 아래 커뮤니티 줄 D18 은 승인 화면이라 그대로)', counts);
  }
  {
    /* (GT-14) 남의 과팅 사진 표식 — 글자를 새기기 전에 그 서체를 기다린다(그림판은 그때의 서체로 한 번 그리고 끝) · 서체가 끝내 안 오면 시한(SC_FONT_WAIT_MS) 뒤 있는 서체로 그린다 */
    const b64 = PNG.toString('base64');
    const fonts = await page.evaluate(async (b) => {
      const ff = document.fonts, orig = ff.load;
      const of = CanvasRenderingContext2D.prototype.fillText;
      const run = async (loadImpl) => {
        const marks = { called: null, resolved: 0, fills: [] };
        ff.load = (f, t) => { marks.called = [f, t]; return loadImpl(marks); };
        CanvasRenderingContext2D.prototype.fillText = function (...a) { marks.fills.push(performance.now()); return of.apply(this, a); };
        const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
        const t0 = performance.now();
        const cv = await scMarkPhoto(url, '사진');
        const t1 = performance.now();
        URL.revokeObjectURL(url);
        return { cv: !!cv && cv.tagName === 'CANVAS', called: marks.called, waited: marks.fills.length > 0 && marks.resolved > 0 && marks.fills[0] >= marks.resolved - 1, fills: marks.fills.length, ms: Math.round(t1 - t0) };
      };
      const slow = await run((m) => new Promise((res) => setTimeout(() => { m.resolved = performance.now(); res([{}]); }, 400)));
      const never = await run(() => new Promise(() => {}));
      ff.load = orig; CanvasRenderingContext2D.prototype.fillText = of;
      return [slow.cv, !!slow.called && /^600 \d+px /.test(slow.called[0]) && /\d{4}\.\d\d\.\d\d/.test(slow.called[1]), slow.waited, slow.fills, never.cv, never.fills, never.ms >= 1400 && never.ms < 4000, typeof SC_FONT_WAIT_MS === 'number' ? SC_FONT_WAIT_MS : null];
    }, b64);
    eq(fonts, [true, true, true, 6, true, 6, true, 1500],
      '🔴 (R11 · R9 검토가 넘김 · GT-14) 남의 과팅 사진 표식은 그 서체(600 · 앱 서체)를 받아 둔 뒤에 새긴다 — 서체가 늦게 오면 기다렸다가(글자 여섯 번 모두 서체가 온 뒤) · 끝내 안 오면 시한(1.5초) 뒤 있는 서체로라도 새긴다(표식이 빠지지 않는다)', fonts);
  }
  await ctx.close();
});

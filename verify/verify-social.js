/* 커뮤니티 · 팀 모집 · 과팅 · 지갑 — 앱(브라우저) 검증  (2026-11-28)
   ─────────────────────────────────────────────────────────────────────
   서버 표의 규칙은 verify-social-sql.mjs(진짜 Postgres)가, 서버 프로그램은 verify-social-server.mjs 가 본다.
   이 검사는 **앱이 실제로 무엇을 그리고 무엇을 보내는가**다 — 앱 사본을 띄우고 가짜 Supabase·가짜 커뮤니티
   서버를 세워 요청을 전부 받아 적는다.

   보는 것
     [1] 꺼져 있으면(저장소 그대로) 탭 다섯 칸 그대로 · 커뮤니티 요청 0건
     [2] 켜져 있어도 화면을 열기 전에는 요청 0건 · 로그인 전에는 문턱만
     [3] 학교 확인(메일) → 닉네임 — 보내는 칸이 정해진 것뿐 · 저장하지 않는 것·가릴 것을 말한다
     [4] 게시판 — 글쓰기가 닉네임·학교를 보내지 않는다 · 남이 쓴 글자의 태그가 요소가 되지 않는다
         · 글은 시트가 아니라 새 화면(#screen-cpost · 재설계 R1) — 아래 탭·마스코트 숨김 · 제목에 초점 · 아래 고정 댓글 줄은 화면 바닥 ·
           ‹ 와 오른쪽으로 쓸기(TouchEvent)는 온 곳으로 · 돌아와 목록 요청 0 · 보던 자리 ±4px · 볼 수 없는 글/못 받은 글 · 안쪽 화면 아홉
         · (R1 검토) 게시판 표를 못 받으면 빈 칩 줄·「게시판을 골라 주세요」가 아니라 까닭 + 다시 불러오기 · ‹·쓸기·키보드로 돌아오면 초점은 연 줄 ·
           받는 동안에도 아래 댓글 줄(꺼진 채)
     [5] 팀 모집 — 지원 · 공고 시트에 붙는 줄 · 공고 시트에서 연 글 → 돌아오면 그 시트(보던 자리 · 초점은 그 「이야기」 줄 · 곧바로 돌아와도 시트가 보인다)
     [6] 과팅 — 문턱(성인 확인) · 글 · 자리
     [7] 대화방 — 주기적으로 묻고, 닫으면 멈춘다 · 과팅 방의 안전 세 줄 · 신고 시트(까닭을 미리 고르지 않는다)
     [8] 지갑 — 티켓 · 사진은 다시 그려 내 폴더로만
     [9] 「신청 준비」 앞의 문 — 토큰을 쓴 뒤에 이어진다
     [9-1] 결제·본인확인 창에서 돌아오면 하던 탭으로(#community/<탭>) — 휴대폰에서 본인확인 창을 거쳐 되돌아와도(가짜 포트원)
     [10] 🔴 어떤 요청에도 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다
     [11] 키보드가 오르면 글 화면의 댓글 줄이 키보드 바로 위에(keyboard-fit.js · 가짜 visualViewport 로 셈만) · 홈 막대 여백을 뺀다(CDP 안전 영역 흉내) ·
          🔴 게시판 표를 못 받아도 공고 시트에서 연 글의 댓글이 닉네임으로 나가지 않는다(R1 검토 · 다음에 열면 다시 받는다)

   실행: CHROME_PATH=... node verify/verify-social.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
   ───────────────────────────────────────────────────────────────────── */
const { chromium } = require('playwright-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { bootGone, assertOwnServer, swipeDown, swipeRight } = require('./onboard-helper.js');

const EXE = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const ROOT = path.join(__dirname, '..');
let fail = 0;
const ok = (cond, label, extra) => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + label + (cond || extra === undefined ? '' : ' → ' + JSON.stringify(extra)));
  if (!cond) fail++;
};
const eq = (got, want, label) => ok(JSON.stringify(got) === JSON.stringify(want), label, got);

const UID = '11111111-2222-4333-8444-555555555555';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${b64({ alg: 'HS256' })}.${b64({ sub: UID, email: 'me@test.kr', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const HOSTILE = '<img src=x onerror="window.__xss=1">';
const RRN = '990101-1234567', ACCOUNT = '110-222-333444', STUDENT_ID = '202312345', PHONE = '010-1234-5678';
const SEED = {
  profile: {
    name: '검사용이름', school: '한국외국어대학교', track: 'humanities', major: '영어통번역학과',
    year: 3, status: 'enrolled', gpa: 3.61, bracket: 5, campus: '서울캠퍼스', region: 'seoul', nationality: 'korean', credits: 15, birthYear: 2003,
    flags: ['basicLiving', 'disabled'], common: { studentId: STUDENT_ID, phone: PHONE, rrn: RRN, account: ACCOUNT },
  },
  applications: [], consent: { sensitive: false }, updatedAt: '2026-11-01T00:00:00.000Z',
};

/* ───────── 가짜 Supabase + 가짜 커뮤니티 서버 (한 주소) ───────── */
const received = [];          // { method, path, query, body, type, size }
const st = { member: null, gating: null, freeLeft: { team_apply: 0, team_scout: 1, gating_open: 1, gating_join: 1 }, free: 30, unlocked: false, votes: {}, manyPosts: 0 };   // 팀 지원은 이번 주 무료를 다 쓴 것으로(토큰 길을 본다)
const social = () => received.filter((r) => /^\/rest\/v1\/(rpc\/|[a-z_]+_v\b|token_ledger|unlocks|member_badges|token_orders)|^\/worker\/|^\/storage\//.test(r.path));
const rpcs = (fn) => received.filter((r) => r.path === '/rest/v1/rpc/' + fn);
const lastRpc = (fn) => rpcs(fn).pop();
const boardsReq = () => received.filter((r) => r.path === '/rest/v1/cm_boards_v').length;   // 게시판 표를 몇 번 받으러 갔나(못 받음을 굳히지 않는지 — R1 검토)
const now = new Date().toISOString();
const POST11 = { id: 11, board_id: 1, board_slug: 'free', board_name: '자유게시판', review: false, nickname: HOSTILE, school: '한국대학교', anon: false, title: `열람실 ${HOSTILE}`, body: `본문 ${HOSTILE}`, locked: false,
  ref_kind: null, ref_id: null, ref_title: null, bounty: 0, accepted_id: null, status: 'open', like_count: 3, comment_count: 1, best: true, created_at: now, mine: false, liked: false, saved: false };
const fillerPost = (id) => ({ id, board_id: 1, board_slug: 'free', board_name: '자유게시판', review: false, nickname: '익명', school: null, anon: true, title: `채움 글 ${id}`, body: `채움 본문 ${id}\n둘째 줄`,
  locked: false, ref_kind: null, ref_id: null, ref_title: null, bounty: 0, accepted_id: null, status: 'open', like_count: 2, comment_count: 0, best: false, created_at: now, mine: false, liked: false, saved: false });
/* 추천은 진짜 서버처럼 남는다 — 글을 다시 받아도 누른 추천이 그대로(목록의 그 줄을 고치는지 재는 데) */
const voted = (p) => (p && st.votes[p.id] ? Object.assign({}, p, { like_count: p.like_count + 1, liked: true }) : p);
const VIEWS = {
  cm_boards_v: () => [
    { id: 1, slug: 'free', name: '자유게시판', description: '우리 학교 학생끼리', kind: 'official', partition: true, qna: false, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 2, slug: 'qna', name: '질문게시판', description: null, kind: 'official', partition: true, qna: true, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 5, slug: 'notice-talk', name: '공고 이야기', description: null, kind: 'official', partition: false, qna: true, review: false, ref_board: true, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 9, slug: null, name: '동아리 홍보', description: null, kind: 'student', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'pending', reject_reason: null, school_only: true, mine: true },
  ],
  /* 글 한 편(11)이 기본 — 「글 한 편 받기」(id=eq.)는 그 글만, 없는 번호는 빈 목록(볼 수 없는 글) · st.manyPosts 면 목록이 길어진다(새 화면에서 돌아와 보던 자리를 재는 데) */
  cm_posts_v: (q) => {
    const one = (id) => voted(id === 11 ? (st.blockedPost ? null : POST11) : st.manyPosts && id > 100 && id <= 100 + st.manyPosts ? fillerPost(id) : null);   // 차단한 사람의 글은 창이 안 준다
    const want = Number((q.match(/(?:^|&)id=eq\.(\d+)/) || [])[1] || 0);
    if (want) return one(want) ? [one(want)] : [];
    return (st.manyPosts ? [POST11, ...Array.from({ length: st.manyPosts }, (_, i) => fillerPost(101 + i))] : [POST11]).map(voted);
  },
  cm_comments_v: (q) => (/post_id=eq\.11\b/.test(q) ? [{ id: 21, post_id: 11, parent_id: null, body: `댓글 ${HOSTILE}`, name: '익명1', by_author: false, status: 'open', created_at: now, mine: false, accepted: false }] : []),
  cm_ref_counts_v: () => [],
  team_posts_v: () => [
    { id: 31, nickname: '나래', school: '한국대학교', activity_id: 'act-1', activity_title: '표본 공모전', title: `디자이너 구해요 ${HOSTILE}`, body: '기획 둘이 있어요', roles: ['디자인'], need: 2, joined: 0,
      same_school: false, price: 3, status: 'open', created_at: now, expires_at: now, mine: false, my_offer: null, room_id: null, waiting: 0 },
  ],
  team_post_counts_v: () => [{ activity_id: 'act-1', posts: 2 }],
  team_cards_v: () => [],
  team_offers_v: () => [],
  rooms_v: () => [{ id: 41, kind: 'team', ref_id: 31, title: '디자이너 구해요', people: 2, last_body: '안녕하세요', last_at: now, last_mine: false, unread: 1, closed_at: null },
    { id: 42, kind: 'gating', ref_id: 61, title: '3:3 학팅', people: 6, last_body: null, last_at: null, last_mine: false, unread: 0, closed_at: null }],   // 만나는 방 — 안전 세 줄은 이 방에만 뜬다
  room_members_v: () => [{ no: 1, nickname: '나래', school: '한국대학교', side: null, me: false, gone: false }, { no: 2, nickname: '가람', school: '한국외국어대학교', side: null, me: true, gone: false }],
  /* 진짜 서버처럼 '이 번호보다 뒤의 말'만 준다 — 내가 보낸 말도 다음 확인 때 진짜 번호로 돌아온다(보낸 말이 두 번 보이던 결함을 잡는 자리) */
  room_messages_v: (q) => {
    const after = Number((q.match(/id=gt\.(\d+)/) || [])[1] || 0);
    const all = [{ id: 50, sender_no: 1, body: '계세요?', created_at: now, mine: false }, { id: 51, sender_no: 1, body: `안녕하세요 ${HOSTILE}`, created_at: now, mine: false }];
    if (st.sent) all.push({ id: 52, sender_no: 2, body: st.sent, created_at: now, mine: true });
    return all.filter((m) => m.id > after);
  },
  gating_posts_v: () => [
    { id: 61, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요', price: 4, status: 'open',
      created_at: now, expires_at: now, mine: false, host_joined: 2, guest_joined: 0, my_status: null, my_side: null, my_seat: null, room_id: null, waiting: 0 },
  ],
  gating_seats_v: () => [{ id: 71, side: 'host', status: 'joined', nickname: '다온', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: true, photo_id: 7 }],
  gating_requests_v: () => [],
  my_blocks_v: () => [],
  token_ledger: () => [{ id: 1, d_paid: 0, d_free: 30, reason: 'earn:verify.done', created_at: now }],
  unlocks: () => (st.unlocked ? [{ ref: 'x' }] : []),
  member_badges: () => [],
};
const RPC = {
  member_me: () => ({ member: st.member, doc: null }),
  wallet_me: () => ({ paid: 0, free: st.free, held: 0, held_tokens: 0, badges: 0, packs: [],
    kinds: [['gating_join', '과팅 참가 신청', 1, 5], ['gating_open', '과팅 글 열기', 1, 5], ['team_apply', '팀 지원', 2, 2], ['team_scout', '팀 영입 제안', 1, 3]]
      .map(([kind, label, weekly_free, default_price]) => ({ kind, label, weekly_free, default_price, free_left: st.freeLeft[kind] })),
    prices: { 'price.max': 20, 'apply.prep': 1, 'essay.draft': 6, 'review.read': 3, 'profile.peek': 2, 'match.extra': 5, 'post.bump': 3, 'nick.change': 10 },
    earn: [{ key: 'verify.done', tokens: 30, per_day: 0, label: '학교 확인 완료' }, { key: 'win.proof', tokens: 20, per_day: 0, label: '합격 인증' }] }),
  member_set_profile: (b) => { st.member = Object.assign({}, st.member, { nickname: b.p_nickname, dept: b.p_dept }); return null; },
  gating_me: () => st.gating,
  gating_profile_save: (b) => { st.gating = { gender: b.p_gender || '남', class_year: b.p_class_year, intro: b.p_intro, tags: b.p_tags, photo_path: null, photo_status: 'none' }; return null; },
  post_vote: (b) => { st.votes[b.p_id] = !st.votes[b.p_id]; const p = b.p_id === 11 ? POST11 : fillerPost(b.p_id); return p.like_count + (st.votes[b.p_id] ? 1 : 0); },
  post_create: () => 12, team_apply: () => 81, claim_submit: () => 91, room_send: (b) => { st.sent = b.p_body; return 52; }, token_unlock: () => { st.unlocked = true; return true; },
  gating_peek: () => true, team_post_create: () => 32, gating_post_create: () => 62,
};
function startFake() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const [p, query = ''] = req.url.split('?');
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const raw = Buffer.concat(chunks);
        const type = req.headers['content-type'] || '';
        let body = null;
        if (/json/.test(type)) { try { body = JSON.parse(raw.toString('utf8') || 'null'); } catch { body = raw.toString('utf8'); } }
        if (req.method !== 'OPTIONS') received.push({ method: req.method, path: p, query: decodeURIComponent(query), body, type, size: raw.length, auth: req.headers.authorization || '' });
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const send = (code, obj) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json' }, cors)); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
        if (req.method === 'OPTIONS') return send(204);
        if (p === '/auth/v1/user') return send(200, { id: UID, email: 'me@test.kr' });
        if (p === '/worker/verify/send') return send(200, { ok: true });
        if (p === '/worker/verify/check') {
          st.member = { nickname: null, school: '한국외국어대학교', dept: null, via: 'mail', verified_at: now, verify_until: '2027-03-31', expired: false, adult: false, suspended: false };
          return send(200, { ok: true, school: '한국외국어대학교' });
        }
        if (p.startsWith('/storage/v1/object/social-private/')) return send(200, { Key: p });
        const m = p.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
        if (m && st.fail === m[1]) { st.fail = null; return send(400, { code: 'P0001', message: 'claim_exists', details: `Failing row contains (${RRN})` }); }
        if (m) return send(200, RPC[m[1]] ? RPC[m[1]](body || {}) : null);
        const v = p.match(/^\/rest\/v1\/([a-z_]+)$/);
        if (v && st.failView === v[1]) { st.failView = null; return send(500, { message: 'boom' }); }   // 표 하나를 한 번 못 받게 한다(못 받은 것과 없는 것을 가르는지 본다)
        if (v && VIEWS[v[1]] && req.method === 'GET') return send(200, VIEWS[v[1]](decodeURIComponent(query)));
        if (v && req.method === 'GET') return send(200, []);
        return send(200, []);
      });
    });
    srv.listen(0, () => resolve(srv));
  });
}

/* ───────── 앱 사본 (원본 저장소는 건드리지 않는다) ───────── */
const setStr = (src, key, val) => src.replace(new RegExp(`(\\b${key}:\\s*)'[^']*'`), `$1'${val}'`);
function makeAppCopy(on, fakePort) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handaejang-social-'));
  for (const f of fs.readdirSync(ROOT)) {
    if (['.git', 'node_modules', 'verify', 'proposals', 'collector', 'supabase', '_admin', 'server', 'docs'].includes(f)) continue;
    fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
  }
  if (!on) return dir;   // 🔴 꺼진 판은 **저장소 그대로**다 — 설정을 건드리지 않는다(그 상태를 재려는 것이다)
  const origin = `http://localhost:${fakePort}`;
  let cfg = fs.readFileSync(path.join(dir, 'supabase-config.js'), 'utf8');
  cfg = setStr(setStr(cfg, 'url', origin), 'anonKey', 'anon-test-key');
  if (!cfg.includes(`url: '${origin}'`)) throw new Error('supabase-config.js 의 url 을 바꾸지 못했습니다 — 파일 모양이 바뀐 것 같습니다');
  fs.writeFileSync(path.join(dir, 'supabase-config.js'), cfg);
  let sc = fs.readFileSync(path.join(dir, 'social-config.js'), 'utf8');
  sc = setStr(sc, 'endpoint', origin + '/worker');
  if (!sc.includes(`endpoint: '${origin}/worker'`)) throw new Error('social-config.js 의 endpoint 를 바꾸지 못했습니다 — 파일 모양이 바뀐 것 같습니다');
  fs.writeFileSync(path.join(dir, 'social-config.js'), sc);
  /* 시험 서버는 *.supabase.co · *.workers.dev 가 아니므로 CSP 에 시험 주소만 더한다(실서비스 CSP 는 그대로) — 결제·본인확인 창도 같다([9-1] 이 그 창에서 서버에 묻는다) */
  for (const f of ['index.html', 'social-pay.html']) {
    let html = fs.readFileSync(path.join(dir, f), 'utf8');
    html = html.replace('https://*.supabase.co', `https://*.supabase.co ${origin}`);
    if (!html.includes(`https://*.supabase.co ${origin}`)) throw new Error(`${f} 의 CSP 에 시험 주소를 더하지 못했습니다 — 파일 모양이 바뀐 것 같습니다`);
    fs.writeFileSync(path.join(dir, f), html);
  }
  return dir;
}
function serve(dir) {
  return new Promise((resolve) => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(fs.readFileSync(file));
    });
    srv.listen(0, () => resolve(srv));
  });
}
/* 작은 PNG 한 장(1×1) — 사진 올리기에 쓴다 */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const fake = await startFake();
  const fakePort = fake.address().port;
  const onDir = makeAppCopy(true, fakePort);
  const onSrv = await serve(onDir);
  const offSrv = await serve(makeAppCopy(false));
  const onPort = onSrv.address().port, offPort = offSrv.address().port;
  await assertOwnServer(offPort, 'social.js');
  const browser = await chromium.launch({ executablePath: EXE });
  const errors = [];
  const newPage = async (signedInSeed, ctxOpts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 900 } }, ctxOpts));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource|favicon/.test(t)) errors.push('CONSOLE: ' + t); });
    await page.addInitScript(([seed, auth]) => {
      if (!localStorage.getItem('handaejang.v1')) localStorage.setItem('handaejang.v1', seed);
      if (auth && !localStorage.getItem('handaejang.auth')) localStorage.setItem('handaejang.auth', auth);
    }, [JSON.stringify(SEED), signedInSeed ? JSON.stringify({ accessToken: TOKEN, refreshToken: 'r-1', expiresAt: Date.now() + 3000000, userId: UID, email: 'me@test.kr' }) : null]);
    return { ctx, page };
  };
  const settle = async (page) => {
    await bootGone(page);
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => {
        if (typeof notifyMaybeAskConsent === 'function') window.notifyMaybeAskConsent = () => {};
        if (typeof closeNotifyPanel === 'function') closeNotifyPanel();
      }).catch(() => {});
      await page.waitForTimeout(600);
    }
  };
  const shot = async (page, name) => { if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, name + '.png') }).catch(() => {}); };
  const tab = async (page, label) => { await page.click(`.sc-tabs .sc-tab:has-text("${label}")`); await page.waitForTimeout(500); await shot(page, 'tab-' + label.replace(/\s/g, '')); };
  const sheetText = (page) => page.evaluate(() => document.querySelector('#detail-sheet').innerText);

  try {
    /* ───────────── [1] 꺼져 있으면 ───────────── */
    console.log('\n[1] 꺼져 있으면(저장소 그대로) 앱은 지금 그대로다');
    {
      const { ctx, page } = await newPage(false);
      const asked = [];
      page.on('request', (r) => { if (!r.url().startsWith(`http://localhost:${offPort}/`)) asked.push(r.url()); });
      await page.goto(`http://localhost:${offPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      eq(await page.$$eval('#bottom-nav .nav-item', (b) => b.map((x) => x.dataset.nav)), ['home', 'explore', 'activities', 'applications', 'my'], '아래 탭은 다섯 칸 그대로다(커뮤니티 단추가 없다)');
      ok(await page.evaluate(() => socialConfigured() === false && document.getElementById('screen-community').hidden), 'socialConfigured() 가 false · 커뮤니티 화면은 숨어 있다');
      const went = await page.evaluate(() => { let n = 0; socialApplyGate({ id: 's' }, () => { n++; }); socialSheetAttach({ kind: 'activity', id: 'a', title: 't' }); return [n, tmCardFoot({ id: 'a' })]; }).catch((e) => String(e));
      eq(went, [1, ''], '「신청 준비」 문은 그대로 지나가고 · 활동 카드 아랫줄은 빈 글자다');
      eq(asked.filter((u) => /supabase|workers\.dev|localhost/.test(u)), [], '🔴 로그인 서버·커뮤니티 서버로 나간 요청이 0건이다');
      await ctx.close();
    }

    /* ───────────── [2] 켜져 있어도 ───────────── */
    console.log('\n[2] 켜져 있어도 — 화면을 열기 전에는 묻지 않는다 · 로그인 전에는 문턱만');
    {
      const { ctx, page } = await newPage(false);
      await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(page);
      eq(await page.$$eval('#bottom-nav .nav-item', (b) => b.map((x) => x.dataset.nav)), ['home', 'explore', 'activities', 'applications', 'community', 'my'], '아래 탭에 「커뮤니티」가 MY 앞에 생긴다');
      eq(social().length, 0, '🔴 앱을 켠 것만으로는 커뮤니티 요청이 0건이다');
      await page.click('.nav-item[data-nav="community"]');
      await page.waitForTimeout(400);
      ok(/로그인하면 커뮤니티를 볼 수 있어요/.test(await page.innerText('#community-body')), '로그인 전에는 로그인 문턱만 보인다');
      eq(social().length, 0, '… 로그인 전에는 여전히 0건');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(over <= 0, '탭 여섯 칸이 390px 화면을 넘치지 않는다', over);
      await ctx.close();
    }

    /* ───────────── [3]~[9] 로그인한 학생 ───────────── */
    const { ctx, page } = await newPage(true);
    await page.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
    await settle(page);
    eq(social().length, 0, '(로그인한 채 켜도 커뮤니티 화면을 열기 전에는 0건)');

    console.log('\n[3] 학교 확인(메일) → 닉네임');
    await page.click('.nav-item[data-nav="community"]');
    await page.waitForTimeout(700);
    ok(rpcs('member_me').length === 1 && rpcs('wallet_me').length >= 1, '화면을 열면 내 확인 상태와 지갑을 한 번 묻는다', [rpcs('member_me').length, rpcs('wallet_me').length]);
    ok(/글쓰기·팀 지원은 학교 확인 뒤에 돼요/.test(await page.innerText('#community-body')), '확인 전에는 안내 줄과 「학교 확인」 단추가 보인다');
    await page.click('[data-sc="verify"]');
    await page.waitForTimeout(300);
    await shot(page, 'verify');
    /* 말을 줄이는 회차가 지우면 안 되는 말 — 무엇을 저장하지 않고 무엇을 지우는가(개인정보 · 2026-12-06 말 다듬기 리뷰) */
    ok(/이메일 주소는 저장하지 않아요/.test(await sheetText(page)), '🔴 학교 메일 확인 시트가 이메일 주소를 저장하지 않는다고 말한다');
    await page.click('#sc-vmode .chip[data-v="doc"]');
    await page.waitForTimeout(300);
    {
      const t = await sheetText(page);
      ok(/주민등록번호·학번은 가리고/.test(t) && /사진은 바로 지워요/.test(t), '🔴 학생증·재학증명서로 바꾸면 주민등록번호·학번을 가리라는 말과 사진을 바로 지운다는 말이 있다', t);
    }
    await page.click('#sc-vmode .chip[data-v="mail"]');
    await page.waitForTimeout(300);
    await page.fill('#sc-email', 'Me@Hufs.ac.kr');
    await page.click('[data-sc="mail-send"]');
    await page.waitForTimeout(400);
    const sendReq = received.filter((r) => r.path === '/worker/verify/send').pop();
    eq(sendReq && [Object.keys(sendReq.body), sendReq.body.email, sendReq.auth], [['email'], 'me@hufs.ac.kr', 'Bearer ' + TOKEN], '인증 번호 받기 — 보내는 것은 이메일 하나(소문자로) · 내 로그인 토큰으로');
    await page.fill('#sc-code', '123456');
    await page.click('[data-sc="mail-check"]');
    await page.waitForTimeout(600);
    eq(Object.keys((received.filter((r) => r.path === '/worker/verify/check').pop() || {}).body || {}), ['code'], '번호 확인 — 보내는 것은 번호 하나');
    ok(await page.isVisible('#sc-nick'), '확인이 끝나면 닉네임 정하기가 뜬다');
    eq(await page.inputValue('#sc-dept'), '영어통번역학과', '학과 칸은 내 프로필의 학과로 미리 채워진다(보내기 전 · 고칠 수 있다)');
    await page.fill('#sc-nick', '가람');
    await page.click('[data-sc="profile-save"]');
    await page.waitForTimeout(600);
    eq(lastRpc('member_set_profile') && lastRpc('member_set_profile').body, { p_nickname: '가람', p_dept: '영어통번역학과' }, '닉네임 저장 — 보내는 칸은 닉네임·학과 둘뿐');
    ok(/가람 · 한국외국어대학교/.test(await page.innerText('#community-body')), '화면에 내 닉네임·학교가 보인다');

    eq(await page.$$eval('.sc-tabs [role="tab"]', (t) => t.map((x) => x.textContent.trim() + (x.getAttribute('aria-selected') === 'true' ? '*' : ''))), ['게시판*', '팀 모집', '과팅', '대화', '지갑'],
      '위 탭 — 글자 탭 다섯(알약이 아니다) · 고른 칸 하나에만 표시');
    ok(await page.evaluate(() => !document.querySelector('.sc-tabs .chip') && getComputedStyle(document.querySelector('.sc-tab.active')).borderBottomColor !== getComputedStyle(document.querySelector('.sc-tab:not(.active)')).borderBottomColor),
      '… 고른 탭에만 밑줄이 그어진다(아래 칩 줄과 모양이 다르다 — 두 줄의 위계)');

    console.log('\n[4] 게시판');
    await page.waitForTimeout(500);
    ok(await page.isVisible('#cm-boards'), '게시판 칩이 보인다');
    ok(/동아리 홍보.*승인을 기다리고/.test((await page.innerText('#community-body')).replace(/\n/g, ' ')), '내가 신청한 게시판은 「승인을 기다리고 있어요」로 보인다(게시판 칩에는 없다)');
    eq(await page.$$eval('#cm-boards .chip', (c) => c.map((x) => x.textContent.trim() + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''))), ['인기*', '내 글', '저장한 글', '자유게시판', '질문게시판', '공고 이야기'],
      '게시판 칩 — 열린 게시판만 · 「내 글」·「저장한 글」은 게시판 이름들 앞에(끝까지 밀지 않아도 보인다) · 고른 칩은 낭독기에도 읽힌다');
    ok(await page.isVisible('.sc-bar [data-cm="compose"]') && await page.isVisible('.sc-bar [data-cm="board-new"]'), '🔴 처음 뜨는 「인기」에서도 글쓰기가 보인다 · 「게시판 만들기」는 칩 줄이 아니라 그 옆 한 줄에');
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
      const before = received.filter((r) => r.path === '/rest/v1/cm_posts_v').length;
      await page.click('#cpost-body [data-cm="vote"]');
      await page.waitForTimeout(350);
      eq([await page.$eval('#cpost-body [data-cm="vote"]', (b) => b.textContent.trim() + '/' + b.classList.contains('active')), received.filter((r) => r.path === '/rest/v1/cm_posts_v').length - before, lastRpc('post_vote') && lastRpc('post_vote').body],
        ['추천 4/true', 0, { p_id: 11 }], '🔴 추천은 누른 자리에서 바로 바뀐다 — 글을 통째로 다시 받아 그리지 않는다(전에는 화면이 한 번 깜박였다)');
    }
    {
      /* 댓글 — 아래 고정 줄 하나(S6) · 익명 여부는 입력칸 **위**에 · 단 뒤에도 글 화면을 다시 열지 않는다(보던 자리 그대로) */
      const [anonTop, inTop] = await page.evaluate(() => [document.getElementById('cm-cmt-anon').getBoundingClientRect().top, document.getElementById('cm-cmt-in').getBoundingClientRect().top]);
      ok(anonTop < inTop && /끄면 닉네임이 보여요/.test(await page.innerText('#cpost-foot')), '🔴 댓글의 「익명으로」가 입력칸 위에 있고, 끄면 어떻게 되는지 적혀 있다(전에는 입력칸 아래 — 자판에 가렸다)', [anonTop, inTop]);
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
      await page.click('#screen-cpost [data-sc="report"][data-type="post"]');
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
      await page.click('#screen-cpost [data-sc="report"][data-type="post"]');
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
      /* 게시판 표를 못 받았으면 쓰기는 「게시판을 골라 주세요」가 아니라 그 까닭 — 다음에 누르면 다시 받는다 · 고치기는 게시판 표 없이도 열린다(R1 검토 — 전에는 [] 를 믿어 막혔다) */
      await page.evaluate(() => cmReset());
      st.failView = 'cm_boards_v';
      await page.click('[data-cm="compose"]');
      await page.waitForTimeout(500);
      const first = [await page.evaluate(() => document.getElementById('detail-sheet').classList.contains('show')), await page.innerText('#toast').catch(() => '')];
      await page.click('[data-cm="compose"]');
      await page.waitForTimeout(500);
      const second = await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), !!document.getElementById('cm-title')]);
      eq([first[0], /문제가 생겼어요/.test(first[1]) && !/골라 주세요/.test(first[1]), second], [false, true, [true, true]],
        '🔴 게시판 표를 못 받았으면 쓰기 단추가 「게시판을 골라 주세요」가 아니라 까닭을 말하고 · 다시 누르면 다시 받아 쓰는 시트가 열린다', first);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      await page.evaluate(() => cmReset());
      st.failView = 'cm_boards_v';
      await page.evaluate(() => cmCompose({ edit: { id: 11, board_id: 1, title: '고칠 제목', body: '고칠 본문' } }));
      await page.waitForTimeout(500);
      eq(await page.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sheet-title') || {}).textContent, (document.getElementById('cm-title') || {}).value, !document.getElementById('cm-wboard')]),
        [true, '글 고치기', '고칠 제목', true], '… 고치기는 게시판 표를 못 받아도 열린다(제목·본문만 고친다 · 게시판 고르기 칩 없음)');
      await page.evaluate(() => { closeSheet(); if (!(Array.isArray(cm.boards) && cm.boards.length)) cmReset(); });   // 아래 쓰기 검사는 게시판 표를 새로 받아 시작한다
      await page.waitForTimeout(400);
    }
    await page.click('[data-cm="compose"]');
    await page.waitForTimeout(300);
    /* 쓰다 만 글 — 시트를 실수로 내려도 다시 열면 그대로다 */
    await page.fill('#cm-title', '쓰다 만 제목');
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);
    await page.click('[data-cm="compose"]');
    await page.waitForTimeout(300);
    eq(await page.inputValue('#cm-title'), '쓰다 만 제목', '🔴 쓰다가 시트를 내려도 다시 열면 쓰던 글이 그대로 있다(전에는 사라졌다)');
    /* 체크 상자가 앱의 입력칸 공통 규칙(너비 100%)을 그대로 받아 **빈 글상자**로 보였다 — 2026-11-30 시안 사진으로 확인 */
    const box = await page.$eval('#cm-anon', (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    ok(box[0] > 0 && box[0] <= 24 && box[0] === box[1], '「익명으로」 체크 상자가 작은 네모다(글상자처럼 길게 늘어나지 않는다)', box);
    await page.fill('#cm-title', '시험 기간 열람실');
    await page.fill('#cm-body', '중도 몇 시까지 여나요');
    await page.click('[data-cm="post-send"]');
    await page.waitForTimeout(600);
    const pc = lastRpc('post_create');
    eq(pc && Object.keys(pc.body).sort(), ['p_anon', 'p_board', 'p_body', 'p_bounty', 'p_ref_id', 'p_ref_kind', 'p_ref_title', 'p_title'], '🔴 글쓰기가 보내는 칸 — 게시판·제목·본문·익명·붙은 공고·현상금뿐(닉네임·학교·학과 없음)');
    eq(pc && [pc.body.p_board, pc.body.p_anon, pc.body.p_bounty], [1, true, 0], '… 익명이 기본으로 켜져 있다');
    await page.click('[data-cm="compose"]');
    await page.waitForTimeout(300);
    eq(await page.inputValue('#cm-title'), '', '… 올린 뒤에는 쓰던 글을 지운다(다음 글에 딸려 오지 않는다)');
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    console.log('\n[5] 팀 모집');
    await tab(page, '팀 모집');
    ok(/디자이너 구해요/.test(await page.innerText('#tm-body')) && await page.evaluate(() => document.querySelectorAll('#tm-body img').length === 0), '모집 글이 보인다 · 태그는 글자로');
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
    ok(/토큰 3개를 맡겨요\(지금 30개\)/.test(await sheetText(page)), '🔴 지원 시트가 그 글의 값과 내 잔액을 말한다(이번 주 무료를 다 쓴 학생 — 토큰을 맡긴다)');
    eq(await page.$eval('[data-tm="apply-send"]', (b) => b.textContent.trim()), '토큰 3개 맡기고 지원', '🔴 보내는 단추가 무엇이 나가는지 말한다(여는 단추와 같은 「지원하기」가 아니다)');
    ok(await page.evaluate(() => /없음/.test(scStub('지원 값', 0)) && !/무료/.test(scStub('지원 값', 0))), '값이 0 인 글의 꼬리표도 「값 없음」이다(칩·안내와 같은 말 — 「무료」는 이번 주 무료 횟수에만 쓴다)');
    await page.fill('#tm-msg', '디자인 가능해요');
    await page.click('[data-tm="apply-send"]');
    await page.waitForTimeout(500);
    eq(lastRpc('team_apply') && lastRpc('team_apply').body, { p_post: 31, p_message: '디자인 가능해요' }, '지원 — 보내는 칸은 글 번호·한마디(값은 보내지 않는다 — 서버가 그 글의 값을 쓴다)');
    /* 모집 글 쓰기 — 지원 값을 올리는 사람이 정한다 */
    await page.click('[data-tm="compose"]');
    await page.waitForTimeout(300);
    eq(await page.$$eval('#tm-price .chip', (c) => c.map((x) => x.textContent.trim() + (x.classList.contains('active') ? '*' : ''))),
      ['값 없음', '토큰 1', '토큰 2*', '토큰 3', '토큰 5', '토큰 10', '토큰 15', '토큰 20'], '🔴 값 고르기 — 0 부터 서버가 준 위(20)까지 · 처음 골라 둔 값도 서버 표의 것(2)');
    await page.fill('#tm-title', '기획자 구해요');
    await page.fill('#tm-body-in', '개발 둘이 있어요');
    await page.click('#tm-price .chip[data-v="5"]');
    await page.click('[data-tm="post-send"]');
    await page.waitForTimeout(500);
    eq(lastRpc('team_post_create') && [lastRpc('team_post_create').body.p_price, Object.keys(lastRpc('team_post_create').body).sort()],
      [5, ['p_activity_id', 'p_activity_title', 'p_body', 'p_days', 'p_need', 'p_price', 'p_roles', 'p_same_school', 'p_title']], '🔴 모집 글 쓰기가 내가 고른 값(5)을 보낸다 · 보내는 칸은 정해진 것뿐');
    eq(await page.evaluate(async () => { tmCardFoot({ id: 'act-1' }); await new Promise((r) => setTimeout(r, 400)); return tmCardFoot({ id: 'act-1' }); }), '팀원 모집 2', '공고 카드 아랫줄 — 그 공고의 모집 글 수');
    /* 공고 시트에 붙는 줄 — 실제 장학 시트를 열어 본다 */
    const schId = await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); return s ? s.id : null; });
    await page.waitForTimeout(800);
    ok(!!schId && await page.isVisible('#detail-sheet .sc-attach'), '장학 시트 맨 아래에 커뮤니티 줄이 붙는다', schId);
    ok(/이야기/.test(await page.innerText('#detail-sheet .sc-attach')) && !/팀원 모집/.test(await page.innerText('#detail-sheet .sc-attach')), '… 장학 시트에는 「이야기」만(팀원 모집은 활동 공고에)');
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
    eq(await page.$$eval('#gt-body .sc-post .sc-pips', (els) => els.map((e) => [e.getAttribute('aria-label'), e.querySelectorAll('i.on').length, e.querySelectorAll('i').length])),
      [['주선 팀 2/3', 2, 3], ['상대 팀 0/3', 0, 3]], '🔴 자리 현황이 점으로 보인다(찬 자리만 진하게) · 낭독기에는 「주선 팀 2/3」로 읽힌다');
    await page.click('.sc-post[data-gt="open"]');
    await page.waitForTimeout(600);
    const gsheet = await sheetText(page);
    ok(/프로필 더 보기 · 사진 있음 · 토큰 2/.test(gsheet) && !/영화/.test(gsheet), '🔴 값을 내기 전 자리에는 소개·사진이 없고 「프로필 더 보기」만 있다');
    ok(/상대 팀으로 신청/.test(gsheet) && !/같은 팀으로 합류/.test(gsheet), '같은 팀 자리를 안 연 글에는 「상대 팀으로 신청」만 있다');
    ok((await page.$eval('#gt-body .sc-post .sc-stub', (e) => e.getAttribute('aria-label'))) === '참가 값 토큰 4' && /토큰 4개 대신 이번 주 무료 1번을 써요\(지금 1번 남음\)/.test(gsheet),
      '🔴 과팅 글의 참가 값(주선자가 정한 것)이 목록과 시트에 보인다 · 이번 주 무료가 남았으면 그것부터 쓴다고 말한다');
    eq(await page.$$eval('#detail-sheet .sc-seat [data-sc="report"]', (b) => b.map((x) => [x.dataset.type, x.dataset.id])), [['photo', '7']], '🔴 자리의 「신고·차단」은 그 자리의 사람(프로필 번호)을 가리킨다 — 글 번호로 보내면 주선자가 신고됐다(리뷰 13번)');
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

    /* 과팅 글 열기 — 참가 값을 주선자가 정한다 */
    await page.click('[data-gt="compose"]');
    await page.waitForTimeout(300);
    ok(/글을 열면 토큰 5개 대신 이번 주 무료 1번을 써요\(지금 1번 남음\)/.test(await sheetText(page)), '글을 여는 값(서버 표의 것)과 이번 주 무료부터 쓴다는 것을 지원·신청 시트와 같은 꼴로 말한다');
    await page.fill('#gt-body-in', '3:3 과팅 해요');
    await page.click('#gt-price .chip[data-v="10"]');
    await page.click('[data-gt="post-send"]');
    await page.waitForTimeout(600);
    eq(lastRpc('gating_post_create') && lastRpc('gating_post_create').body.p_price, 10, '🔴 과팅 글 열기가 내가 고른 참가 값(10)을 보낸다');
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    console.log('\n[7] 대화방');
    await tab(page, '대화');
    ok(/디자이너 구해요/.test(await page.innerText('#sc-pane')), '대화 목록에 방이 보인다');
    ok(await page.isVisible('.nav-item[data-nav="community"] .nav-dot'), '안 읽은 말이 있으면 아래 탭에 점이 뜬다');
    eq([await page.$eval('.sc-room-row .sc-room-unread', (e) => e.textContent.replace(/\s+/g, ' ').trim()), await page.$eval('.sc-tab[data-v="chat"]', (t) => t.classList.contains('has-new') && t.getAttribute('aria-label'))],
      ['안 읽은 말 1', '대화 · 새 말 있음'], '🔴 안 읽은 말이 **몇 개인지** 방 줄에 적히고 「대화」 탭에도 표시가 뜬다(전에는 글자가 조금 진해질 뿐이었다)');
    await page.click('.sc-room-row');
    await page.waitForTimeout(800);
    ok((await page.innerText('#sc-msgs')).includes(HOSTILE) && await page.evaluate(() => !window.__xss && document.querySelectorAll('#sc-msgs img').length === 0), '🔴 남이 보낸 말의 태그가 요소가 되지 않는다');
    ok(/나래 · 가람\(나\)/.test(await page.innerText('#sc-room-who')), '방에 누가 있는지 닉네임으로 보인다');
    await shot(page, 'room');
    eq(await page.evaluate(() => { const vis = (e) => !!e.offsetParent; return [document.querySelectorAll('#sc-msgs .sc-msg').length, document.querySelectorAll('#sc-msgs .sc-msg-who').length, [...document.querySelectorAll('#sc-msgs [data-sc="report"]')].filter(vis).length]; }),
      [2, 1, 1], '🔴 같은 사람이 이어서 한 말은 한 묶음 — 이름은 맨 위에 한 번, 「신고」는 맨 아래에 한 번(전에는 말풍선마다 다 붙었다)');
    ok(await page.$eval('#sc-msg-go', (b) => b.disabled), '빈 말은 못 보낸다는 것이 단추에 보인다');
    await page.click('[data-sc="room-leave"]');
    await page.waitForTimeout(300);
    eq([rpcs('room_leave').length, await page.$eval('[data-sc="room-leave"]', (b) => b.textContent.trim())], [0, '한 번 더 누르면 나가요'], '🔴 「나가기」는 한 번 눌러서는 나가지 않는다(되돌릴 수 없는 일 — 두 번 눌러야 한다)');
    await page.fill('#sc-msg-in', '010-1111-2222 로 연락 주세요');
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(300);
    eq(rpcs('room_send').length, 0, '연락처를 적으면 한 번 멈춰 세운다(바로 안 나간다)');
    await page.fill('#sc-msg-in', '반갑습니다');
    await page.click('#sc-room-form button[type="submit"]');
    await page.waitForTimeout(500);
    eq(lastRpc('room_send') && lastRpc('room_send').body, { p_room: 41, p_body: '반갑습니다' }, '말하기 — 방 번호와 말만 보낸다');
    const pollsBefore = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    await page.waitForTimeout(4600);
    eq(await page.$$eval('#sc-msgs .sc-msg-body', (els) => els.filter((e) => e.textContent === '반갑습니다').length), 1, '🔴 보낸 말은 다음 확인 뒤에도 한 번만 보인다(진짜 번호로 돌아온 내 말이 한 번 더 붙던 결함 — 리뷰 12번)');
    const pollsOpen = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    ok(pollsOpen > pollsBefore, '방이 열려 있는 동안 새 말을 주기적으로 묻는다', [pollsBefore, pollsOpen]);
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(700);
    const pollsClosed = received.filter((r) => r.path === '/rest/v1/room_messages_v').length;
    await page.waitForTimeout(5000);
    eq(received.filter((r) => r.path === '/rest/v1/room_messages_v').length, pollsClosed, '🔴 방을 닫으면 더 묻지 않는다');
    /* 말을 줄이는 회차가 지우면 안 되는 말 — 만남 안전 · 신고(2026-12-06 말 다듬기 리뷰). 펼치기 전 글이라 textContent 로 잰다 */
    await page.click('.sc-room-row[data-room="42"]');
    await page.waitForTimeout(800);
    {
      const lines = await page.$$eval('#detail-sheet .sc-safety li', (li) => li.map((x) => x.textContent.trim()));
      ok(lines.length === 3 && /사람 많은 곳/.test(lines[0]) && /친구 한 명에게 미리 알려요/.test(lines[1]) && /학교·성인 여부만 확인해요/.test(lines[2]) && /보증하지 않아요/.test(lines[2]),
        '🔴 과팅 대화방에는 「만나기 전에 확인할 것」 세 줄이 있다(만날 곳 · 친구에게 알리기 · 앱이 확인하는 것의 끝)', lines);
    }
    await page.click('#sc-msgs [data-sc="report"]:visible');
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
      eq([rpcs('report_create').length - n0, rc && rc.body.p_reason, rc && rc.body.p_type], [1, '광고·도배', 'message'], '… 고른 까닭으로 한 번 나간다');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    console.log('\n[8] 지갑');
    await tab(page, '지갑');
    await page.waitForTimeout(500);
    const wtext = await page.innerText('#sc-pane');
    ok(/30\s*토큰/.test(wtext.replace(/\n/g, ' ')) && /이번 주 무료 신청/.test(wtext) && /팀 지원\s*매주 2번\s*0번 남음/.test(wtext.replace(/\n+/g, ' ')), '잔액과 이번 주 무료 횟수(종류마다 · 남은 횟수)가 보인다', wtext.slice(0, 300));
    eq(await page.$$eval('#sc-pane .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 무료 횟수가 점으로도 보인다(남은 만큼만 진하게)');
    ok(/학교 확인 완료/.test(wtext) && /\+30/.test(wtext), '토큰 받는 방법과 최근 내역이 보인다');
    ok(!/토큰 구매|원\b/.test(wtext) || !/pack/.test(wtext), '묶음이 꺼져 있으면 사는 단추가 없다');
    eq(await page.innerText('#sc-purse'), '토큰 30', '머리줄에 토큰 수가 보인다');
    ok(!(await page.$('[data-sc="buy-ticket"]')) && !(await page.$('[data-sc="weekly"]')) && !/티켓/.test(wtext), '🔴 지갑에 티켓을 사거나 받아 두는 단추가 없다(값은 글마다 올린 사람이 정한다 — 2026-12-04)');
    await page.click('[data-sc="claim-open"]');
    await page.waitForTimeout(300);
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
    await page.click('[data-sc="claim-open"]');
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

    console.log('\n[9] 「신청 준비」 앞의 문');
    const prep = await page.evaluate(() => {
      const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:'));
      window.__prepId = s.id;
      applyTo(s);
      return s.id;
    });
    await page.waitForTimeout(900);
    ok(/신청 준비 시작/.test(await sheetText(page)) && /토큰 1개를 써요/.test(await sheetText(page)), '🔴 토큰을 쓰게 켜 두면 신청 준비 앞에 값이 먼저 보인다', prep);
    eq(rpcs('token_unlock').length, 0, '… 누르기 전에는 나가지 않는다');
    await shot(page, 'apply-gate');
    await page.click('#sc-apply-go');
    await page.waitForTimeout(900);
    eq(lastRpc('token_unlock') && lastRpc('token_unlock').body, { p_key: 'apply.prep', p_ref: String(prep).slice(0, 120) }, '값 내기 — 값 이름과 공고 번호만 보낸다');
    ok(!/토큰 1개를 써요/.test(await sheetText(page)), '값을 낸 뒤에는 신청 준비가 이어진다(토큰 안내가 사라진다)');
    await page.evaluate(() => { closeSheet(); });
    await page.waitForTimeout(400);
    const before = rpcs('token_unlock').length;
    await page.evaluate(() => applyTo(allScholarships().find((x) => x.id === window.__prepId)));
    await page.waitForTimeout(900);
    eq(rpcs('token_unlock').length, before, '🔴 같은 공고는 두 번 내지 않는다(이미 낸 것을 서버에서 읽는다)');

    /* 결제·본인확인 창에서 돌아오면 하던 탭으로(재설계 R0 · synthesis 9절 12 · GT-06) — 전에는 늘 지갑이라 과팅 문턱에서 성인 확인을 하고 와도 지갑이 열렸다 */
    console.log('\n[9-1] 결제·본인확인 창에서 돌아오면 하던 탭으로');
    {
      /* 창 — 「앱으로 돌아가기」가 그 탭을 가리킨다. 밖으로 가는 요청(글꼴·결제사 스크립트)은 끊는다 · 포트원 값이 비어 「준비 중이에요」에서 멈추지만 돌아갈 곳은 그 전에 정한다 */
      const pp = await ctx.newPage();
      pp.on('pageerror', (e) => errors.push('PAGEERROR(결제 창): ' + e.message));
      await pp.route(/^https:\/\//, (r) => r.abort());
      const backOf = async (q) => { await pp.goto(`http://localhost:${onPort}/social-pay.html?${q}`, { waitUntil: 'load' }); return pp.$eval('#sp-back', (a) => a.getAttribute('href')); };
      eq([await backOf('mode=idv'), await backOf('mode=idv&back=wallet'), await backOf('mode=idv&back=%3Cb%3Eboard'), await backOf('mode=pay&order=o-1')],
        ['index.html#community/gating', 'index.html#community/wallet', 'index.html#community/gating', 'index.html#community/wallet'],
        '🔴 결제·본인확인 창의 「앱으로 돌아가기」 — 본인확인은 시작한 탭(과팅 · 지갑에서 왔으면 지갑) · 결제는 지갑 · 모르는 이름은 받지 않는다');
      await pp.close();
      /* 휴대폰 — 본인확인 창은 화면을 통째로 넘겼다가 넘긴 주소(redirectUrl)로 되돌아온다(social-pay.js idvHere · R0 검토). 위처럼 처음 연 창만 보면
         그 주소가 back 을 잃어도(예전 `?mode=idv`) 초록이라, 지갑에서 토큰을 사려다 본인확인을 한 학생이 휴대폰에서 과팅으로 돌아가도 못 잡았다.
         🔴 포트원 값·스크립트는 가짜다(이름에 fake — 진짜 열쇠·주소 없음). 이 창에만 넣어 앱 쪽은 그대로 · 서비스워커는 막는다(가로채면 route 가 못 본다) */
      const payPage = `http://localhost:${onPort}/social-pay.html`;
      const FAKE_PORTONE = { storeId: 'store-fake-for-verify', idvChannelKey: 'channel-key-fake-for-verify' };
      const payCfg = setStr(setStr(fs.readFileSync(path.join(onDir, 'social-config.js'), 'utf8'), 'storeId', FAKE_PORTONE.storeId), 'idvChannelKey', FAKE_PORTONE.idvChannelKey);
      if (!payCfg.includes(`storeId: '${FAKE_PORTONE.storeId}'`) || !payCfg.includes(`idvChannelKey: '${FAKE_PORTONE.idvChannelKey}'`)) throw new Error('social-config.js 의 portone 값을 바꾸지 못했습니다 — 파일 모양이 바뀐 것 같습니다');
      const FAKE_PORTONE_SDK = 'window.PortOne = { requestIdentityVerification: async (a) => { (window.__fakePortoneCalls = window.__fakePortoneCalls || []).push(a); return { code: "FAKE_CLOSED", message: "" }; } };';
      const { ctx: ictx, page: ip } = await newPage(true, { serviceWorkers: 'block' });
      await ip.route(/^https:\/\//, (r) => (new URL(r.request().url()).hostname === 'cdn.portone.io' ? r.fulfill({ contentType: 'text/javascript', body: FAKE_PORTONE_SDK }) : r.abort()));
      await ip.route(/\/social-config\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: payCfg }));
      await ip.goto(`${payPage}?mode=idv&back=wallet`, { waitUntil: 'load' });
      await ip.click('#sp-go', { timeout: 5000 }).catch(() => {});   // 「본인확인 시작」 — 값이 안 들어가 「준비 중이에요」에서 멈추면 단추가 없다 → 아래가 빨개진다
      await ip.waitForFunction(() => (window.__fakePortoneCalls || []).length > 0, null, { timeout: 5000 }).catch(() => {});
      eq(((await ip.evaluate(() => window.__fakePortoneCalls || []))[0] || {}).redirectUrl, `${payPage}?mode=idv&back=wallet`,
        '🔴 휴대폰 본인확인 — 지갑에서 연 창이 결제사에 넘기는 「되돌아올 주소」(redirectUrl)에 back=wallet 이 실린다(빠지면 휴대폰에서 과팅으로 돌아간다)');
      /* 결제사는 그 주소에 번호를 붙여 되돌려 보낸다 — 창은 그 번호로 서버에 묻고, 주소창에서 번호만 지운다(back 은 남아 새로고침해도 지갑) */
      const sentBefore = received.length;
      await ip.goto(`${payPage}?mode=idv&back=wallet&identityVerificationId=fake-idv-return-1`, { waitUntil: 'load' });
      for (let i = 0; i < 25 && !received.slice(sentBefore).some((r) => r.path === '/worker/idv/confirm'); i++) await ip.waitForTimeout(200);
      eq(await ip.evaluate(() => [document.getElementById('sp-back').getAttribute('href'), location.search]), ['index.html#community/wallet', '?mode=idv&back=wallet'],
        '🔴 … 번호를 달고 되돌아오면 「앱으로 돌아가기」는 지갑 · 주소창에서는 번호만 지우고 back=wallet 은 남긴다');
      eq(received.slice(sentBefore).filter((r) => r.path === '/worker/idv/confirm').map((r) => r.body), [{ identityVerificationId: 'fake-idv-return-1' }],
        '… 되돌아온 번호로 서버에 한 번 묻는다(성인인지는 서버가 결제사에 직접 묻는다)');
      await ictx.close();
      /* 앱 — 돌아온 주소(#community/<탭>)로 그 탭을 열고 주소창에서 지운다. 같은 주소의 # 만 바꾸면 새로 안 읽히므로 ?b= 로 판을 가른다 */
      const ap = await ctx.newPage();
      ap.on('pageerror', (e) => errors.push('PAGEERROR(돌아옴): ' + e.message));
      let nth = 0;
      const openBack = async (hash) => {
        await ap.goto(`http://localhost:${onPort}/?b=${++nth}${hash}`, { waitUntil: 'domcontentloaded' });
        await settle(ap);
        return ap.evaluate(() => [currentScreen, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim(), location.hash]);
      };
      eq(await openBack('#community/gating'), ['community', '과팅', ''], '🔴 본인확인에서 돌아오면(#community/gating) 과팅 탭이 열리고 주소창에서 지워진다(전에는 늘 지갑)');
      eq(await openBack('#community'), ['community', '지갑', ''], '… 옛 주소(맨 #community)는 예전처럼 지갑');
      eq(await openBack('#community/zzz'), ['community', '지갑', ''], '… 모르는 탭 이름은 받지 않는다(지갑)');
      eq(await ap.evaluate(() => { const was = sc.tab, out = []; for (const t of ['gating', 'wallet', 'board']) { sc.tab = t; out.push(scIdvUrl()); } sc.tab = was; return out; }),
        ['social-pay.html?mode=idv&back=gating', 'social-pay.html?mode=idv&back=wallet', 'social-pay.html?mode=idv&back=gating'],
        '… 「본인확인 하러 가기」는 돌아올 탭을 싣는다(지갑에서 토큰을 사려다 왔으면 지갑, 아니면 과팅)');
      await ap.close();
    }

    console.log('\n[10] 🔴 보낸 것 전부를 모아 센다');
    const sent = social();
    const blob = JSON.stringify(sent.map((r) => [r.path, r.query, r.body]));
    ok(sent.length > 30, `커뮤니티로 나간 요청 ${sent.length}건을 모았다(헛도는 검사가 아니다)`, sent.length);
    eq([RRN, ACCOUNT, STUDENT_ID, PHONE, '검사용이름', 'basicLiving', 'disabled', '3.61', 'IMG_주민등록'].filter((x) => blob.includes(x)), [],
      '🔴 주민등록번호·계좌·학번·전화·이름·특별자격·성적·원래 파일 이름이 어느 요청에도 없다');
    ok(!/"(bracket|gpa|flags|rrn|account|birthYear|track)"/.test(blob), '🔴 장학금 프로필의 칸 이름(소득구간·성적·특별자격 …)이 어느 요청에도 없다');
    eq([...new Set(sent.filter((r) => /^\/rest\/v1\/(?!rpc\/)/.test(r.path) && r.method !== 'GET').map((r) => r.method + ' ' + r.path))], [], '🔴 표에 직접 쓴 요청이 없다(쓰기는 전부 서버 함수)');
    ok(sent.filter((r) => r.method === 'DELETE').every((r) => new RegExp(`^/storage/v1/object/social-private/(verify|claims|gating)/${UID}/`).test(r.path)), '지우는 요청은 내 폴더의 사진뿐이다', sent.filter((r) => r.method === 'DELETE').map((r) => r.path));
    eq([...new Set(sent.filter((r) => !/^\/storage\//.test(r.path)).map((r) => r.auth))], ['Bearer ' + TOKEN], '모든 요청이 내 로그인 토큰으로 나갔다');
    await ctx.close();

    /* ───────────── [11] 키보드 (재설계 R1 · synthesis S5-6) ───────────── */
    console.log('\n[11] 키보드가 오르면 글 화면의 댓글 줄이 키보드 바로 위에 — 보이는 칸(visualViewport)에 #app 을 맞춘다(keyboard-fit.js)');
    {
      /* 🔴 브라우저에는 화면 키보드가 없다 — visualViewport 를 가짜로 바꿔 '보이는 칸이 줄었다'를 흉내 낸다(셈만 본다 · 실기기 손맛은 못 잰다).
         앱 파일이 실리기 전에 바꿔야 그 파일들이 이 가짜에 귀를 기울인다(addInitScript) */
      const { ctx: kctx, page: kp } = await newPage(true);
      await kp.addInitScript(() => {
        const vv = new EventTarget();
        Object.assign(vv, { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, pageTop: 0, pageLeft: 0, scale: 1 });
        Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
        window.__vv = vv;
      });
      await kp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(kp);
      /* 커뮤니티를 한 번도 안 연 채 공고 시트의 「이야기」에서 글을 연다 — 🔴 게시판 표를 안 받은 채 그리면 「익명으로」 칸이 안 생겨
         댓글이 닉네임으로 나갔다(R1 에서 찾음 · cmShowPost 가 게시판 표를 같이 받는다) */
      await kp.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); });
      await kp.waitForTimeout(900);
      await kp.click('#detail-sheet .sc-attach-row[data-cm="open"]');
      await kp.waitForTimeout(900);
      eq(await kp.evaluate(() => [currentScreen, !!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked]), ['cpost', true],
        '🔴 커뮤니티를 열기 전 공고 시트에서 처음 연 글에도 「익명으로」가 켜진 채 있다(게시판 표를 같이 받는다 — 없으면 댓글이 닉네임으로 나갔다)');
      {
        /* 🔴 게시판 표를 한 번 못 받으면(R1 검토 — 실패 응답에서는 그 길이 그대로 열려 있었다: [] 로 굳어 「익명으로」 칸 없이 댓글 줄이 그려지고
           댓글이 p_anon:false(닉네임)로 나갔다 · [] 는 참이라 다시 받지도 않았다) — 댓글 줄 대신 까닭 + 다시 불러오기 · 다음에 열면 다시 받는다 */
        const back = async () => { await kp.click('#screen-cpost .sub-back'); await kp.waitForTimeout(1000); };
        const row = async () => { await kp.click('#detail-sheet .sc-attach-row[data-cm="open"]'); await kp.waitForTimeout(900); };
        await back();
        await kp.evaluate(() => cmReset());   // 게시판 표를 아직 모르는 때로 — 커뮤니티를 열기 전 공고 시트에서 처음 여는 것과 같다
        const cc0 = rpcs('comment_create').length, br0 = boardsReq();
        st.failView = 'cm_boards_v';
        await row();
        const typed = !!(await kp.$('#cm-cmt-in'));
        if (typed) { await kp.fill('#cm-cmt-in', '닉네임으로 나가면 안 돼요'); await kp.click('#cm-cmt-form button[type="submit"]'); await kp.waitForTimeout(500); }
        eq([await kp.evaluate(() => [currentScreen, document.getElementById('cpost-body').innerText.includes('본문'), /다시 불러오기/.test(document.getElementById('cpost-foot').innerText)]),
          typed, rpcs('comment_create').slice(cc0).map((r) => r.body && r.body.p_anon), boardsReq() - br0],
        [['cpost', true, true], false, [], 1],
        '🔴 공고 시트에서 연 글 — 게시판 표를 못 받으면 댓글 줄 대신 까닭과 「다시 불러오기」(익명 칸 없는 줄로 닉네임 댓글이 나가지 않는다 · 글은 그대로 보인다)');
        await back();
        await row();
        eq([await kp.evaluate(() => [!!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked, document.getElementById('cpost-sub').textContent]), boardsReq() - br0],
          [[true, '한국외국어대학교'], 2], '🔴 … 못 받음을 굳히지 않는다 — 다음에 글을 열면 게시판 표를 다시 받아 「익명으로」가 켜진 채 보인다(머리 둘째 줄도 그 게시판의 범위)');
        /* 댓글 줄 자리의 「다시 불러오기」 — 게시판 표만 다시 받아 그 자리에서 쓸 수 있는 줄로 · 보내면 익명 */
        await kp.evaluate(() => cmReset());
        st.failView = 'cm_boards_v';
        await kp.evaluate(() => sc.page.cpost.draw({}));
        await kp.waitForTimeout(800);
        const failed = await kp.evaluate(() => [!document.getElementById('cm-cmt-in'), !!document.querySelector('#cpost-foot [data-cm="boards-retry"]')]);
        if (failed[1]) { await kp.click('#cpost-foot [data-cm="boards-retry"]'); await kp.waitForTimeout(600); }   // 단추가 없으면(되돌아간 판) 넘어지지 않고 아래 줄이 빨개진다
        const anonOn = await kp.evaluate(() => !!document.getElementById('cm-cmt-anon') && document.getElementById('cm-cmt-anon').checked);
        if (await kp.$('#cm-cmt-in')) { await kp.fill('#cm-cmt-in', '익명으로 달아요'); await kp.click('#cm-cmt-form button[type="submit"]'); await kp.waitForTimeout(600); }
        eq([failed, anonOn, boardsReq() - br0, lastRpc('comment_create') && lastRpc('comment_create').body], [[true, true], true, 4, { p_post: 11, p_body: '익명으로 달아요', p_anon: true, p_parent: null }],
          '… 댓글 줄 자리의 「다시 불러오기」를 누르면 게시판 표만 다시 받아 그 자리에서 쓸 수 있는 줄로 바뀌고 · 보낸 댓글은 익명이다');
        /* 🔴 칸이 없을 때 — '익명이 안 되는 게시판'이라고 아는 때만 닉네임(그 밖에는 익명으로 보내 서버가 가린다 · 댓글·글쓰기 공용 cmAnonPicked) */
        eq(await kp.evaluate(() => [cmAnonPicked(null, null), cmAnonPicked(null, { anon_ok: true }), cmAnonPicked(null, { anon_ok: false }), cmAnonPicked({ checked: false }, { anon_ok: true }), cmAnonPicked({ checked: true }, null)]),
          [true, true, false, false, true], '🔴 … 「익명으로」 칸이 없으면 익명이 안 되는 게시판일 때만 닉네임으로 보낸다(게시판을 모르면 익명 — 익명이 기본)');
      }
      const kb = (h, top) => kp.evaluate(([h, top]) => { __vv.height = h; __vv.offsetTop = top; __vv.dispatchEvent(new Event('resize')); }, [h, top]);
      const fit = () => kp.evaluate(() => { const app = document.getElementById('app'), f = document.getElementById('cpost-foot'); return [app.classList.contains('kbd-open'), app.style.height, app.style.top, Math.round(f.getBoundingClientRect().bottom)]; });
      const full = await kp.evaluate(() => innerHeight);
      await kp.focus('#cm-cmt-in');
      await kp.waitForTimeout(60);
      await kb(full - 380, 0);
      eq(await fit(), [true, `${full - 380}px`, '0px', full - 380], '🔴 댓글 칸에 쓰는 중 보이는 칸이 줄면(키보드) #app 이 그 높이가 되고 댓글 줄 바닥이 키보드 위 끝에 선다');
      {
        /* 홈 막대(아래 안전 영역 34px)를 CDP 로 흉내 낸다 — 키보드가 없으면 아래 줄이 그만큼 띄우고, 키보드가 오르면 그 여백을 뺀다
           (R1 검토 — 남기면 댓글 칸과 키보드 사이에 빈 띠 · 대장님 .chat-sheet.kbd-open .chat-form 과 같은 짝 · 보통 검사 화면은 안전 영역이 0 이라 못 잡았다) */
        const cdp = await kctx.newCDPSession(kp);
        const inset = (bottom) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom } });
        const footPad = () => kp.evaluate(() => getComputedStyle(document.getElementById('cpost-foot')).paddingBottom);
        await inset(34);
        const padKbd = await footPad();     // 키보드가 오른 채(kbd-open)
        await kb(full - 40, 0);             // 키보드가 아니다(주소창이 접힌 정도) — kbd-open 이 풀린다
        const padRest = await footPad();
        await inset(0);
        await kb(full - 380, 0);            // 다시 키보드 — 아래 줄들이 이어서 쓴다
        eq([padKbd, padRest], ['8px', '42px'], '🔴 아래 고정 줄은 키보드가 없으면 홈 막대만큼 띄우고(8 + 34px) · 키보드가 오르면 그 여백을 뺀다(8px — 키보드 위에 빈 띠가 없다)');
      }
      await kb(full - 380, 120);
      eq((await fit()).slice(0, 3), [true, `${full - 380}px`, '120px'], '… 브라우저가 화면을 밀었으면(offsetTop) 그만큼 따라 내린다(머리줄이 위로 잘리지 않게)');
      await kb(full - 40, 0);
      eq((await fit())[0], false, '… 주소창이 접힌 정도(80px 이하)는 키보드로 보지 않는다');
      await kb(full - 380, 0);
      await kp.evaluate(() => document.activeElement.blur());
      await kb(full, 0);
      await kp.waitForTimeout(250);
      eq((await fit()).slice(0, 3), [false, '', ''], '… 키보드가 내려가면 되돌린다(남기면 다음 화면이 짧게 잘린다)');
      /* 다른 화면에서는 건드리지 않는다 — 목록 위 쓰기 시트에서 키보드가 올라도 #app 은 그대로 */
      await kp.focus('#cm-cmt-in');
      await kb(full - 380, 0);
      await kp.click('#screen-cpost .sub-back');
      await kp.waitForTimeout(400);
      eq((await kp.evaluate(() => [document.getElementById('app').classList.contains('kbd-open'), document.getElementById('app').style.height])), [false, ''], '… 키보드가 오른 채 글 화면을 떠나도 바로 되돌린다');
      await kb(full, 0);
      await kp.evaluate(() => closeSheet());   // 돌아오면서 다시 뜬 공고 시트
      await kp.waitForTimeout(400);
      await kp.click('.nav-item[data-nav="community"]');
      await kp.waitForTimeout(900);
      await kp.click('[data-cm="compose"]');
      await kp.waitForTimeout(400);
      await kp.focus('#cm-title');
      await kb(full - 380, 0);
      eq((await kp.evaluate(() => [document.getElementById('app').classList.contains('kbd-open'), document.getElementById('app').style.height])), [false, ''], '… 글·방·쓰기 화면이 아니면(목록 위 시트) #app 을 건드리지 않는다');
      await kctx.close();
    }

    console.log('\n화면 오류');
    eq(errors, [], '화면 오류·보안 설정(CSP) 위반이 없다');
  } catch (e) {
    ok(false, '검사가 중간에 멈췄다: ' + (e && e.message || e));
  } finally {
    await browser.close();
    fake.close(); onSrv.close(); offSrv.close();
  }
  console.log(fail ? `\n❌ 실패 ${fail}건\n` : '\n✅ 커뮤니티 화면 검증 전부 통과\n');
  process.exit(fail ? 1 : 0);
})();

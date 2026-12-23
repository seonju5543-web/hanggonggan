/* 커뮤니티 · 팀 모집 · 과팅 · 지갑 — 앱(브라우저) 검증  (2026-11-28)
   ─────────────────────────────────────────────────────────────────────
   서버 표의 규칙은 verify-social-sql.mjs(진짜 Postgres)가, 서버 프로그램은 verify-social-server.mjs 가 본다.
   이 검사는 **앱이 실제로 무엇을 그리고 무엇을 보내는가**다 — 앱 사본을 띄우고 가짜 Supabase·가짜 커뮤니티
   서버를 세워 요청을 전부 받아 적는다.

   보는 것
     [1] 꺼져 있으면(저장소 그대로) 탭 다섯 칸 그대로 · 커뮤니티 요청 0건
     [2] 켜져 있어도 화면을 열기 전에는 요청 0건 · 로그인 전에는 문턱만(머리줄 토큰 알약·대화 단추도 숨는다)
     [3] 학교 확인(메일) → 닉네임 — 보내는 칸이 정해진 것뿐 · 저장하지 않는 것·가릴 것을 말한다
         · (재설계 R2) 위 탭은 셋 · 탭 아래 상태 줄은 '지금 할 일' 하나(과팅 탭은 문턱 카드가 대신) · 닉네임·학교 줄은 머리에서 지갑 시트 맨 밑으로(D5) ·
           머리줄 대화 단추(학교 확인 뒤 · 안 읽은 말 숫자 · 44px) · 탭은 화살표·Home·End
     [4] 게시판 — 글쓰기가 닉네임·학교를 보내지 않는다 · 남이 쓴 글자의 태그가 요소가 되지 않는다
         · 글은 시트가 아니라 새 화면(#screen-cpost · 재설계 R1) — 아래 탭·마스코트 숨김 · 제목에 초점 · 아래 고정 댓글 줄은 화면 바닥 ·
           ‹ 와 오른쪽으로 쓸기(TouchEvent)는 온 곳으로 · 돌아와 목록 요청 0 · 보던 자리 ±4px · 볼 수 없는 글/못 받은 글 · 안쪽 화면 아홉
         · (R1 검토) 게시판 표를 못 받으면 빈 칩 줄·「게시판을 골라 주세요」가 아니라 까닭 + 다시 불러오기 · ‹·쓸기·키보드로 돌아오면 초점은 연 줄 ·
           받는 동안에도 아래 댓글 줄(꺼진 채)
         · (재설계 R4 · 게시판 P0) 칩 = 인기 + 고정한 게시판(D25) · 「게시판 ›」 시트 두 층(내 활동 셋 · 우리 학교/모든 학교 · 고정 단추 · 새 글 점 · 신청 줄 닫기) · 「댓글 단 글」 ·
           목록 줄(미리보기 · 본문 안 받음 · 꼬리표 둘 · 채택됨 · 학교는 섞이는 게시판에서만 · 마스코트 겹침 0) · 한 줄 댓글 줄(익명 → 닉네임 · 빈 칸 등록 꺼짐 · 답글 띠 ✕) ·
           댓글 자리(차단·지운·내려간 · 그 밑 답글) · 글쓴이 강조색 · 공고 줄(앱 자료 이름 · 공고 시트 · 찾지 못한 공고) · 내 내려간 글 · 질문 글 고치기 잠금·「고침」 · 숨기기 · 공고 이야기 칩 알약 없음
     [5] 팀 모집 — 지원 · 공고 시트에 붙는 줄 · 공고 시트에서 연 글 → 돌아오면 그 시트(보던 자리 · 초점은 그 「이야기」 줄 · 곧바로 돌아와도 시트가 보인다)
         · (재설계 R2) 고른 탭·칩은 이 기기에 기억(막힌 기기에서도 넘어지지 않는다) · 칩 줄 오른쪽 「내 모집 n ›」 → #screen-cmine
     [6] 과팅 — 문턱(성인 확인) · 글 · 자리 · (R2) 「내 과팅 ›」 → #screen-cmine(내 글·신청 + 내 프로필)
     [7] 대화방 — 주기적으로 묻고, 닫으면 멈춘다 · 과팅 방의 안전 세 줄 · 신고 시트(까닭을 미리 고르지 않는다)
         · (R2) 대화 목록은 탭이 아니라 머리줄 대화 단추 → #screen-crooms(‹ 로 돌아오면 초점은 그 단추) · 못 받음 · 빈 꼴(갈 곳 둘)
     [8] 지갑 — (R2) 탭이 아니라 머리줄 알약 → 그 자리 지갑 시트(W11 — 닫아도 탭·목록 그대로) → 「지갑 전체」 #screen-cwallet · 티켓 · 사진은 다시 그려 내 폴더로만
     [9] 「신청 준비」 앞의 문 — 토큰을 쓴 뒤에 이어진다 · (R2) 모자라면 공고 화면을 떠나지 않고 지갑 시트로(「돌아가기」)
     [9-1] 결제·본인확인 창에서 돌아오면 하던 곳으로(#community/<탭> · 지갑은 지갑 시트) — 휴대폰에서 본인확인 창을 거쳐 되돌아와도(가짜 포트원)
     [10] 🔴 어떤 요청에도 장학금 프로필(주민번호·계좌·학번·전화·성적·소득구간·특별자격)이 없다
     [11] 키보드가 오르면 글 화면의 댓글 줄이 키보드 바로 위에(keyboard-fit.js · 가짜 visualViewport 로 셈만) · 홈 막대 여백을 뺀다(CDP 안전 영역 흉내) ·
          🔴 게시판 표를 못 받아도 공고 시트에서 연 글의 댓글이 닉네임으로 나가지 않는다(R1 검토 · 다음에 열면 다시 받는다)
     [12] (R2 검토) 커뮤니티를 처음 열 때 — 공고 시트 「전체 보기」·밖에서 고른 탭을 이 기기에 기억한 탭·칩으로 덮지 않는다(저장이 막힌 기기에서도)
          · (재설계 R4) 「전체 보기」는 공고 모아 보기 화면(#screen-cref — [5] 에서도 · ‹ = 그 공고 시트 · 알약 「이야기 쓰기」)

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
/* (재설계 R3) 새 소식 · 빈 꼴 · 모자람 · 성사 확인을 재는 손잡이 — offers: 신청 목록을 바꾼다(없으면 받은 지원 하나) · cmMine: 내 글의 댓글 수 · ledgerMore: 장부에 더할 줄 ·
   noTeams: 모집 글 0 · gtReqs: 자동 매칭 신청 목록 · failMsg: st.fail 의 까닭(기본 claim_exists) */
st.offers = null; st.cmMine = null; st.ledgerMore = []; st.noTeams = false; st.gtReqs = []; st.failMsg = null; st.newPost = false;
/* (R3 검토) delay: 표·서버 함수 이름 → 그만큼 늦게 답한다(망이 느릴 때 — 올리는 중에 X · 새 소식 확인이 기다리는 동안) · refZero: 공고 시트 「이야기」 줄의 댓글 0 */
st.delay = {}; st.refZero = false;
/* (재설계 R4 · 게시판) refPost: 글 14 에 붙은 공고 { kind, id, title } · boardLast: 게시판 번호 → 마지막 새 글 시각(0014 cm_boards_v.last_post_at — 새 글 점) */
st.refPost = null; st.boardLast = { 1: new Date(Date.now() - 3600000).toISOString() };
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const social = () => received.filter((r) => /^\/rest\/v1\/(rpc\/|[a-z_]+_v\b|token_ledger|unlocks|member_badges|token_orders)|^\/worker\/|^\/storage\//.test(r.path));
const rpcs = (fn) => received.filter((r) => r.path === '/rest/v1/rpc/' + fn);
const lastRpc = (fn) => rpcs(fn).pop();
const boardsReq = () => received.filter((r) => r.path === '/rest/v1/cm_boards_v').length;   // 게시판 표를 몇 번 받으러 갔나(못 받음을 굳히지 않는지 — R1 검토)
const now = new Date().toISOString();
/* 서버 미리보기(0014 cm_posts_v.preview)와 같은 셈 — 줄바꿈·여러 칸을 빈칸 하나로 · 80자까지 */
const pv = (b) => String(b || '').replace(/\s+/g, ' ').trim().slice(0, 80);
const POST11 = { id: 11, board_id: 1, board_slug: 'free', board_name: '자유게시판', review: false, nickname: HOSTILE, school: '한국대학교', anon: false, title: `열람실 ${HOSTILE}`, body: `본문 ${HOSTILE}`, locked: false,
  ref_kind: null, ref_id: null, ref_title: null, bounty: 0, accepted_id: null, status: 'open', like_count: 3, comment_count: 1, best: true, created_at: now, mine: false, liked: false, saved: false,
  preview: pv(`본문 ${HOSTILE}`), edited: false };
const fillerPost = (id) => ({ id, board_id: 1, board_slug: 'free', board_name: '자유게시판', review: false, nickname: '익명', school: null, anon: true, title: `채움 글 ${id}`, body: `채움 본문 ${id}\n둘째 줄`,
  locked: false, ref_kind: null, ref_id: null, ref_title: null, bounty: 0, accepted_id: null, status: 'open', like_count: 2, comment_count: 0, best: false, created_at: now, mine: false, liked: false, saved: false,
  preview: pv(`채움 본문 ${id}\n둘째 줄`), edited: false });
/* (재설계 R3) 내 글 하나(⋮ 메뉴의 「고치기 · 끌어올리기 · 지우기」) · 잠긴 합격 후기 하나(값 줄 · 「토큰 3개 쓰고 전체 보기」 · W08 ①) · 방금 올린 글(올린 뒤 그 줄 강조 · BD-10) — 번호로만 연다 */
const MY_POST = Object.assign(fillerPost(12), { title: '내가 쓴 글', mine: true, comment_count: 0 });
const LOCKED_POST = Object.assign(fillerPost(13), { title: '합격 후기 잠긴 글', review: true, locked: true, body: '앞부분 마흔 글자', preview: '앞부분 마흔 글자' });
const NEW_POST = Object.assign(fillerPost(77), { title: '방금 올린 글', mine: true });
/* (재설계 R4) 글 화면의 새 자리 — 번호로만 연다:
   14 붙은 공고(BD-05 · st.refPost 가 정한다 — 서버 ref_title 은 글쓴이 앱이 보낸 글자) · 15 댓글 자리(BD-11 차단·지운·내려간 자리 + 그 밑 남의 답글 · BD-04 글쓴이) ·
   16 내 내려간 글(BD-11) · 17 내 질문 글(BD-15 — 남의 답이 달렸다 · 「고침」 · 2시간 전에 끌어올렸다) */
const REF_POST = () => Object.assign(fillerPost(14), { title: '공고가 붙은 글', board_id: 5, board_slug: 'notice-talk', board_name: '공고 이야기',
  ref_kind: st.refPost ? st.refPost.kind : null, ref_id: st.refPost ? st.refPost.id : null, ref_title: st.refPost ? st.refPost.title : null });
const CMT_POST = Object.assign(fillerPost(15), { title: '댓글 자리 글', comment_count: 4 });
const HIDDEN_POST = Object.assign(fillerPost(16), { title: '내려간 내 글', mine: true, status: 'hidden' });
const QNA_POST = Object.assign(fillerPost(17), { title: '내 질문 글', mine: true, board_id: 2, board_slug: 'qna', board_name: '질문게시판', edited: true, comment_count: 1, created_at: ago(3 * 1440), bumped_at: ago(120) });
const cmt = (id, post, parent, status, body, name, extra) => Object.assign({ id, post_id: post, parent_id: parent, body, name, by_author: false, status, created_at: now, mine: false, accepted: false }, extra);
/* 0014 cm_comments_v 가 주는 꼴 그대로 — 열리지 않은 자리는 글자·이름이 빈 글자(나를 막은 사람의 댓글도 deleted 로 온다) */
const CMT15 = [cmt(41, 15, null, 'open', '글쓴이가 단 댓글', '글쓴이', { by_author: true }),
  cmt(42, 15, null, 'blocked', '', ''), cmt(43, 15, 42, 'open', '막힌 댓글에 남이 단 답글', '익명2'),
  cmt(44, 15, null, 'deleted', '', ''), cmt(45, 15, 44, 'open', '지운 댓글에 단 답글', '익명3'),
  cmt(46, 15, null, 'hidden', '', ''), cmt(47, 15, 46, 'open', '내려간 댓글에 단 답글', '익명4')];
/* 추천은 진짜 서버처럼 남는다 — 글을 다시 받아도 누른 추천이 그대로(목록의 그 줄을 고치는지 재는 데) */
const voted = (p) => (p && st.votes[p.id] ? Object.assign({}, p, { like_count: p.like_count + 1, liked: true }) : p);
const VIEWS = {
  /* (재설계 R4) 공용 여섯 중 다섯(자유 · 질문 · 새내기 · 전체 대학 · 공고 이야기 · 합격 후기 — 0011 과 같은 성질) + 내 신청 둘(기다림 · 거절) ·
     last_post_at = 그 게시판의 마지막 새 글 시각(0014 · st.boardLast) */
  cm_boards_v: () => [
    { id: 1, slug: 'free', name: '자유게시판', description: '우리 학교 학생끼리', kind: 'official', partition: true, qna: false, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 2, slug: 'qna', name: '질문게시판', description: null, kind: 'official', partition: true, qna: true, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 3, slug: 'freshman', name: '새내기게시판', description: '신입생이 묻고 선배가 답하는 곳', kind: 'official', partition: true, qna: true, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 4, slug: 'all', name: '전체 대학', description: '모든 학교가 같이 보는 곳', kind: 'official', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 5, slug: 'notice-talk', name: '공고 이야기', description: null, kind: 'official', partition: false, qna: true, review: false, ref_board: true, anon_ok: true, status: 'open', school_only: false, mine: false },
    { id: 6, slug: 'review', name: '합격 후기', description: null, kind: 'official', partition: false, qna: false, review: true, ref_board: false, anon_ok: false, status: 'open', school_only: false, mine: false },
    { id: 9, slug: null, name: '동아리 홍보', description: null, kind: 'student', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'pending', reject_reason: null, school_only: true, mine: true },
    { id: 10, slug: null, name: '스터디 모집', description: null, kind: 'student', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'rejected', reject_reason: '이미 비슷한 게시판이 있어요', school_only: true, mine: true },
  ].map((b) => Object.assign(b, { last_post_at: st.boardLast[b.id] || null })),
  /* 글 한 편(11)이 기본 — 「글 한 편 받기」(id=eq.)는 그 글만, 없는 번호는 빈 목록(볼 수 없는 글) · st.manyPosts 면 목록이 길어진다(새 화면에서 돌아와 보던 자리를 재는 데) */
  cm_posts_v: (q) => {
    const one = (id) => voted(id === 11 ? (st.blockedPost ? null : POST11) : id === 12 ? MY_POST : id === 13 ? LOCKED_POST : id === 77 ? NEW_POST
      : id === 14 ? REF_POST() : id === 15 ? CMT_POST : id === 16 ? HIDDEN_POST : id === 17 ? QNA_POST
      : st.manyPosts && id > 100 && id <= 100 + st.manyPosts ? fillerPost(id) : null);   // 차단한 사람의 글은 창이 안 준다
    const want = Number((q.match(/(?:^|&)id=eq\.(\d+)/) || [])[1] || 0);
    if (want) return one(want) ? [one(want)] : [];
    /* 댓글 단 글(BD-02) — 번호 여럿(id=in.(…))으로 묻는다 */
    const ins = (q.match(/(?:^|&)id=in\.\(([\d,]+)\)/) || [])[1];
    if (ins) return ins.split(',').map(Number).map(one).filter(Boolean);
    /* 새 소식(S12)이 묻는 내 글의 댓글 수(select=id,comment_count) — st.cmMine 이 정한다(없으면 빈 목록) */
    if (/(?:^|&)select=id,comment_count(?:&|$)/.test(q)) return st.cmMine || [];
    if (st.cmMine && /(?:^|&)mine=is\.true(?:&|$)/.test(q)) return st.cmMine.map((m) => Object.assign({}, POST11, { id: m.id, comment_count: m.comment_count, mine: true }));   // 「내 글」 목록도 같은 숫자
    if (st.refZero && /(?:^|&)ref_kind=eq\./.test(q)) return [Object.assign({}, POST11, { comment_count: 0 })];   // 공고 시트 「이야기」 줄 — 댓글 0 인 글(R3 검토 · D18)
    /* 그 공고에 붙은 글(공고 시트 「이야기」 · 공고 모아 보기) — 진짜 창처럼 묻는 공고가 붙어 있다(재설계 R4 · 공고 모아 보기 줄은 같은 공고 이름을 되풀이하지 않는다) */
    const refQ = [(q.match(/(?:^|&)ref_kind=eq\.([^&]+)/) || [])[1], (q.match(/(?:^|&)ref_id=eq\.([^&]+)/) || [])[1]];
    if (refQ[0] && refQ[1]) return [Object.assign({}, voted(POST11), { ref_kind: decodeURIComponent(refQ[0]), ref_id: decodeURIComponent(refQ[1]), ref_title: '글쓴이가 적은 공고 이름' })];
    const list = (st.manyPosts ? [POST11, ...Array.from({ length: st.manyPosts }, (_, i) => fillerPost(101 + i))] : [POST11]).map(voted);
    return st.newPost && /(?:^|&)board_id=eq\.1(?:&|$)/.test(q) ? [NEW_POST, ...list] : list;   // 방금 올린 글은 그 게시판 맨 위(끌어올린 순)
  },
  cm_comments_v: (q) => {
    if (/(?:^|&)mine=is\.true(?:&|$)/.test(q)) return [{ post_id: 11 }, { post_id: 13 }, { post_id: 11 }];   // 댓글 단 글(BD-02) — 내 댓글이 달린 글 번호(같은 글에 둘 단 것은 한 번으로)
    if (/post_id=eq\.15\b/.test(q)) return CMT15;
    if (/post_id=eq\.17\b/.test(q)) return [cmt(48, 17, null, 'open', '정정 첫날에 들어가세요', '익명1')];   // 남의 답 하나 — 질문 글 고치기 잠금(BD-15)
    return /post_id=eq\.11\b/.test(q) ? [{ id: 21, post_id: 11, parent_id: null, body: `댓글 ${HOSTILE}`, name: '익명1', by_author: false, status: 'open', created_at: now, mine: false, accepted: false }] : [];
  },
  cm_ref_counts_v: () => [],
  team_posts_v: () => st.noTeams ? [] : [
    { id: 31, nickname: '나래', school: '한국대학교', activity_id: 'act-1', activity_title: '표본 공모전', title: `디자이너 구해요 ${HOSTILE}`, body: '기획 둘이 있어요', roles: ['디자인'], need: 2, joined: 0,
      same_school: false, price: 3, status: 'open', created_at: now, expires_at: now, mine: false, my_offer: null, room_id: null, waiting: 0 },
  ],
  team_post_counts_v: () => [{ activity_id: 'act-1', posts: 2 }],
  team_cards_v: () => [],
  /* 받은 지원 하나(답할 것 — 칩 줄 오른쪽 「내 모집 1」 · 재설계 R2) */
  team_offers_v: () => st.offers || [{ id: 81, kind: 'apply', post_id: 32, post_title: '기획자 구해요', activity_title: null, message: '디자인 가능해요', status: 'waiting', created_at: now, expires_at: now,
    incoming: true, held_tokens: 0, held_free: false, other_nickname: '하람', other_school: '한국대학교', other_dept: null, other_roles: ['디자인'], other_skills: null, other_intro: null, other_wins: 0 }],
  /* 읽으면(room_read) 진짜 서버처럼 안 읽은 수가 0 이 된다 · st.noRooms 면 방이 하나도 없다(대화 목록의 빈 꼴) */
  rooms_v: () => (st.noRooms ? [] : [{ id: 41, kind: 'team', ref_id: 31, title: '디자이너 구해요', people: 2, last_body: '안녕하세요', last_at: now, last_mine: false, unread: st.read41 ? 0 : 1, closed_at: null },
    { id: 42, kind: 'gating', ref_id: 61, title: '3:3 학팅', people: 6, last_body: null, last_at: null, last_mine: false, unread: 0, closed_at: null }]),   // 만나는 방 — 안전 세 줄은 이 방에만 뜬다
  room_members_v: () => [{ no: 1, nickname: '나래', school: '한국대학교', side: null, me: false, gone: false }, { no: 2, nickname: '가람', school: '한국외국어대학교', side: null, me: true, gone: false }],
  /* 진짜 서버처럼 '이 번호보다 뒤의 말'만 준다 — 내가 보낸 말도 다음 확인 때 진짜 번호로 돌아온다(보낸 말이 두 번 보이던 결함을 잡는 자리) */
  room_messages_v: (q) => {
    const after = Number((q.match(/id=gt\.(\d+)/) || [])[1] || 0);
    const all = [{ id: 50, sender_no: 1, body: '계세요?', created_at: now, mine: false }, { id: 51, sender_no: 1, body: `안녕하세요 ${HOSTILE}`, created_at: now, mine: false }];
    if (st.sent) all.push({ id: 52, sender_no: 2, body: st.sent, created_at: now, mine: true });
    return all.filter((m) => m.id > after);
  },
  /* 「내 과팅」(재설계 R2)은 or=(mine.is.true,my_status.not.is.null) 로 묻는다 — 진짜 창처럼 내 글·내 자리만 준다.
     st.gtMine 이면 내 글(신청 2) · 초대받은 글이 하나씩 더 있다(「내 과팅 n」 셈을 재는 동안만 — R2 검토) */
  gating_posts_v: (q) => [
    ...(st.gtMine ? [
      { id: 64, nickname: '보라', school: '고려대학교', dept: '미디어학부', gender: '여', mode: 'hakting', size: 2, open_mates: false, when_pref: 'weekday_eve', area: '안암', body: '2:2 학팅 같이 해요', price: 2, status: 'open',
        created_at: now, expires_at: now, mine: false, host_joined: 2, guest_joined: 0, my_status: 'invited', my_side: 'guest', my_seat: 75, room_id: null, waiting: 0 },
      { id: 63, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '회기', body: '3:3 과팅 열어요', price: 3, status: 'open',
        created_at: now, expires_at: now, mine: true, host_joined: 1, guest_joined: 0, my_status: 'joined', my_side: 'host', my_seat: 76, room_id: null, waiting: 2 },
    ] : []),
    { id: 61, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요', price: 4, status: 'open',
      created_at: now, expires_at: now, mine: false, host_joined: 2, guest_joined: 0, my_status: null, my_side: null, my_seat: null, room_id: null, waiting: 0 },
    /* (R3) 내가 연 2:2 — 상대 팀 한 자리만 남았고 신청이 둘(받으면 성사 · 확인 시트 S10 · GT-09) · 번호로만 */
    ...(/(?:^|&)id=eq\.65(?:&|$)/.test(q) ? [{ id: 65, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 2, open_mates: false, when_pref: 'any', area: '', body: '2:2 과팅', price: 2, status: 'open',
      created_at: now, expires_at: now, mine: true, host_joined: 2, guest_joined: 1, my_status: 'joined', my_side: 'host', my_seat: 90, room_id: null, waiting: 2 }] : []),
  ].filter((p) => !/(?:^|&)or=\(mine\.is\.true,my_status\.not\.is\.null\)/.test(q) || p.mine || p.my_status != null)
    .filter((p) => { const want = (q.match(/(?:^|&)id=eq\.(\d+)/) || [])[1]; return !want || String(p.id) === want; }),
  gating_seats_v: (q) => (/post_id=eq\.65\b/.test(q) ? [
    { id: 90, side: 'host', status: 'joined', nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: true, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 1 },
    { id: 93, side: 'host', status: 'joined', nickname: '나무', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 3 },
    { id: 94, side: 'guest', status: 'joined', nickname: '보라', school: '고려대학교', dept: '미디어학부', class_year: 23, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 4 },
    { id: 91, side: 'guest', status: 'applied', nickname: '하늘', school: '고려대학교', dept: '미디어학부', class_year: 23, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 5 },
    { id: 92, side: 'guest', status: 'applied', nickname: '구름', school: '고려대학교', dept: '미디어학부', class_year: 24, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 6 },
  ] : [{ id: 71, side: 'host', status: 'joined', nickname: '다온', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: true, photo_id: 7 }]),
  gating_requests_v: () => st.gtReqs || [],
  my_blocks_v: () => [],
  token_ledger: (q) => {
    const all = [{ id: 1, d_paid: 0, d_free: 30, reason: 'earn:verify.done', created_at: now }, ...(st.ledgerMore || [])];
    const after = Number((q.match(/(?:^|&)id=gt\.(\d+)/) || [])[1] || 0);
    const rows = all.filter((r) => r.id > after);
    return /order=id\.desc/.test(q) ? rows.slice().sort((a, b) => b.id - a.id) : rows;
  },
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
  post_create: () => { st.newPost = true; return 77; }, team_apply: () => 81, gating_seat_answer: (b) => (b.p_accept && Number(b.p_seat) === 91 ? 99 : null), claim_submit: () => 91, room_send: (b) => { st.sent = b.p_body; return 52; }, token_unlock: () => { st.unlocked = true; return true; },
  room_read: (b) => { if (Number(b.p_room) === 41) st.read41 = true; return null; },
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
        if (m && st.fail === m[1]) { st.fail = null; const msg = st.failMsg || 'claim_exists'; st.failMsg = null; return send(400, { code: 'P0001', message: msg, details: `Failing row contains (${RRN})` }); }
        if (m) { const out = () => send(200, RPC[m[1]] ? RPC[m[1]](body || {}) : null); const d = st.delay[m[1]]; return d ? setTimeout(out, d) : out(); }
        const v = p.match(/^\/rest\/v1\/([a-z_]+)$/);
        /* 새 소식 확인(60초마다 · 내 글 댓글 수)은 이 한 번을 가져가지 않는다 — 그 틈에 뒤에서 물으면 화면 검사가 우연히 초록·빨강이 된다(R3).
           st.failHold 면 검사가 풀 때까지 계속 못 받는다(같은 물음을 뒤에서도 하는 표 — 신청 목록) */
        const poll = v && v[1] === 'cm_posts_v' && /(?:^|&)select=id,comment_count(?:&|$)/.test(decodeURIComponent(query));
        if (v && st.failView === v[1] && !poll) { if (!st.failHold) st.failView = null; return send(500, { message: 'boom' }); }   // 표 하나를 한 번 못 받게 한다(못 받은 것과 없는 것을 가르는지 본다)
        if (v && VIEWS[v[1]] && req.method === 'GET') { const out = () => send(200, VIEWS[v[1]](decodeURIComponent(query))); const d = st.delay[v[1]]; return d ? setTimeout(out, d) : out(); }
        if (v && req.method === 'GET') return send(200, []);
        return send(200, []);
      });
    });
    srv.listen(0, () => resolve(srv));
  });
}

/* ───────── 앱 사본 (원본 저장소는 건드리지 않는다) ───────── */
const setStr = (src, key, val) => src.replace(new RegExp(`(\\b${key}:\\s*)'[^']*'`), `$1'${val}'`);
/* 🔴 앱 사본은 실행이 끝나면 지운다 (2026-12-22) — 사본 하나가 data/ 까지 통째라 170MB 안팎인데 지우지 않아
   208개 · 35GB 가 /tmp 에 쌓였다(세션 디스크가 모자라면 다른 검사·로봇이 '쓸 자리 없음'으로 넘어진다).
   넘어지거나 중간에 멈춰도 지우게 process 'exit' 에도 건다(rmSync 는 동기라 exit 처리기 안에서 돈다) */
const APP_COPIES = [];
function dropAppCopies() {
  while (APP_COPIES.length) { const d = APP_COPIES.pop(); try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* 이미 없음 */ } }
}
process.on('exit', dropAppCopies);
function makeAppCopy(on, fakePort) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handaejang-social-'));
  APP_COPIES.push(dir);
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
      eq(await page.evaluate(() => [document.getElementById('sc-purse').hidden, document.getElementById('sc-chat').hidden]), [true, true], '… 머리줄의 토큰 알약·대화 단추도 둘 다 숨는다(S1)');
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
    eq(await page.evaluate(() => [document.querySelectorAll('#community-body .sc-note').length, document.querySelectorAll('#community-body [data-sc="verify"]').length, !document.getElementById('sc-purse').hidden, document.getElementById('sc-chat').hidden]),
      [1, 1, true, true], '🔴 학교 확인 전 — 탭 아래 상태 줄은 「지금 할 일」 하나뿐 · 토큰 알약은 보이고 대화 단추는 숨는다(방이 생길 수 없다 · S1)');
    eq(await page.evaluate(() => { const f = document.getElementById('sc-fab'); return [!!f, !!f && f.hidden, !!f && f.parentElement && f.parentElement.id]; }), [true, true, 'app'],
      '🔴 (R3) 가운데 쓰기 알약은 켜진 앱에만 생기고(#app 바로 밑 — 화면을 당겨도 함께 밀리지 않는다) · 학교 확인 전에는 숨는다(그 자리의 주 단추는 상태 줄 「학교 확인」 — 화면마다 채운 주 단추 하나)');
    {
      /* 과팅 탭에서는 상태 줄 대신 문턱 카드가 그 일을 한다 — 「학교 확인」 단추가 둘 겹치지 않는다(S1 · GT-06) */
      await page.click('.sc-tabs .sc-tab:has-text("과팅")');
      await page.waitForTimeout(400);
      eq(await page.evaluate(() => [document.querySelectorAll('#community-body .sc-note').length, ((document.querySelector('#sc-pane .sc-card-title') || {}).textContent || '').trim(), document.querySelectorAll('#community-body [data-sc="verify"]').length]),
        [0, '학교를 확인해야 볼 수 있어요', 1], '🔴 과팅 탭 — 위 상태 줄은 그리지 않고 문턱 카드 하나가 「학교 확인」을 말한다(단추가 겹치지 않는다)');
      await page.click('.sc-tabs .sc-tab:has-text("게시판")');
      await page.waitForTimeout(400);
    }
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
    eq(await page.evaluate(() => ((document.querySelector('#sc-todo .sc-note span') || {}).textContent || '').trim()), '닉네임이 아직 없어요',
      '🔴 … 그 밑 상태 줄도 바로 「닉네임이 아직 없어요」로(닉네임 시트를 그냥 내려도 「학교 확인 뒤에」가 남지 않는다 · R2 검토)');
    eq(await page.inputValue('#sc-dept'), '영어통번역학과', '학과 칸은 내 프로필의 학과로 미리 채워진다(보내기 전 · 고칠 수 있다)');
    await page.fill('#sc-nick', '가람');
    await page.click('[data-sc="profile-save"]');
    await page.waitForTimeout(600);
    eq(lastRpc('member_set_profile') && lastRpc('member_set_profile').body, { p_nickname: '가람', p_dept: '영어통번역학과' }, '닉네임 저장 — 보내는 칸은 닉네임·학과 둘뿐');
    ok(!/가람 · 한국외국어대학교/.test(await page.innerText('#community-body')) && !(await page.$('#community-body .sc-me')) && !(await page.$('#sc-todo .sc-note')),
      '🔴 머리 아래 닉네임·학교 줄이 없다(S1 · D5 — 지갑 시트 맨 밑 작은 줄로) · 확인을 마치면 상태 줄도 사라진다');
    await page.click('#sc-purse');
    await page.waitForTimeout(400);
    {
      const t = await sheetText(page);
      ok(/가람 · 한국외국어대학교/.test(t) && await page.isVisible('#detail-sheet .sc-who [data-sc="edit-me"]') && await page.isVisible('#detail-sheet .sc-who [data-sc="blocks-open"]'),
        '… 내 닉네임·학교와 「수정」·「차단한 사람」은 지갑 시트 맨 밑 작은 줄에 있다(D5 임시 자리 — MY 「커뮤니티」 줄이 정해지기 전)', t);
      await page.click('#detail-sheet .sc-who [data-sc="edit-me"]');
      await page.waitForTimeout(300);
      const inEdit = await page.evaluate(() => [!!document.getElementById('sc-nick'), document.getElementById('sc-nick') && document.getElementById('sc-nick').value, !!document.querySelector('#detail-sheet [data-sc="back"]')]);
      await page.click('#detail-sheet [data-sc="back"]').catch(() => {});
      await page.waitForTimeout(400);
      eq([inEdit, await page.evaluate(() => !!document.querySelector('#detail-sheet.show [data-sc-wallet]'))], [[true, '가람', true], true],
        '… 「수정」은 지갑 시트를 닉네임 시트로 갈아 끼우고(시트 위 시트 없음) 「돌아가기」가 지갑 시트로');
    }
    await page.evaluate(() => closeSheet());
    await page.waitForTimeout(400);

    eq(await page.$$eval('.sc-tabs [role="tab"]', (t) => t.map((x) => x.textContent.trim() + (x.getAttribute('aria-selected') === 'true' ? '*' : ''))), ['게시판*', '팀 모집', '과팅'],
      '🔴 위 탭 — 글자 탭 셋(게시판 · 팀 모집 · 과팅 — 대화·지갑은 탭이 아니다 · D1·D4) · 고른 칸 하나에만 표시');
    ok(await page.evaluate(() => !document.querySelector('.sc-tabs .chip') && getComputedStyle(document.querySelector('.sc-tab.active')).borderBottomColor !== getComputedStyle(document.querySelector('.sc-tab:not(.active)')).borderBottomColor),
      '… 고른 탭에만 밑줄이 그어진다(아래 칩 줄과 모양이 다르다 — 두 줄의 위계)');
    eq(await page.evaluate(() => { const b = document.getElementById('sc-chat'), n = document.getElementById('sc-chat-n'), r = b.getBoundingClientRect(), p = document.getElementById('sc-purse').getBoundingClientRect();
      return [!b.hidden, b.getAttribute('aria-label'), !n.hidden && n.textContent, n.getAttribute('aria-hidden'), Math.round(r.width) >= 44 && Math.round(r.height) >= 44, r.right <= innerWidth && r.left > p.right - 1]; }),
      [true, '대화, 안 읽은 말 1', '1', 'true', true, true], '🔴 머리줄 대화 단추 — 학교 확인 뒤에 보이고 · 안 읽은 말 수가 숫자로(낭독기에는 단추 이름 「대화, 안 읽은 말 1」 · 숫자는 건너뛴다) · 누르는 자리 44px · 알약 오른쪽 · 화면 안');
    eq(await page.evaluate(() => ['1', '9', '120'].map((u) => { sc.rooms = [{ id: 1, unread: Number(u), closed_at: null }, { id: 2, unread: 5, closed_at: '2026-12-01' }]; scDrawChat(); return [document.getElementById('sc-chat-n').textContent, document.getElementById('sc-chat').getAttribute('aria-label')]; })),
      [['1', '대화, 안 읽은 말 1'], ['9', '대화, 안 읽은 말 9'], ['99+', '대화, 안 읽은 말 120']], '… 숫자는 99 까지 · 넘으면 99+(낭독기는 진짜 수) · 닫힌 방(지난 대화)은 세지 않는다');
    await page.evaluate(() => { sc.rooms = null; return scLoadRooms(); });
    {
      /* 탭은 키보드로 — 고른 탭만 Tab 차례(tabindex 0) · 화살표·Home·End 로 옮기면 바로 골라진다(WAI-ARIA 탭 · WIG A3 · R2) */
      await page.focus('.sc-tabs .sc-tab[aria-selected="true"]');
      const at = () => page.evaluate(() => [sc.tab, document.activeElement && document.activeElement.dataset.v, [...document.querySelectorAll('.sc-tabs .sc-tab')].map((t) => t.tabIndex)]);
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); const a = await at();
      await page.keyboard.press('End'); await page.waitForTimeout(300); const b = await at();
      await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); const c = await at();
      await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); const d = await at();
      await page.keyboard.press('Home'); await page.waitForTimeout(300); const e = await at();
      eq([a, b, c, d, e], [['team', 'team', [-1, 0, -1]], ['gating', 'gating', [-1, -1, 0]], ['board', 'board', [0, -1, -1]], ['gating', 'gating', [-1, -1, 0]], ['board', 'board', [0, -1, -1]]],
        '🔴 위 탭은 화살표·Home·End 로 옮기고 옮긴 탭이 바로 골라진다 · 고른 탭만 Tab 차례(나머지 tabindex -1)');
      await page.waitForTimeout(300);
    }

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
      const band = await page.evaluate(() => { const b = document.getElementById('cm-reply-to'), x = b.querySelector('[data-cm="reply-off"]'); return [!b.hidden, b.textContent.replace(/\s+/g, ' ').trim(), !!x && x.getAttribute('aria-label'), cm.replyTo, document.activeElement && document.activeElement.id]; });
      await page.click('#cm-reply-to [data-cm="reply-off"]');
      await page.waitForTimeout(200);
      eq([band, await page.evaluate(() => [document.getElementById('cm-reply-to').hidden, cm.replyTo, document.activeElement && document.activeElement.id])],
        [[true, '익명1에게 답글✕', '답글 취소', 21, 'cm-cmt-in'], [true, null, 'cm-cmt-in']], '🔴 (BD-01) 답글 띠 「익명1에게 답글 ✕」(✕ 이름 「답글 취소」) · 누르면 띠가 사라지고 초점은 칸');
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
         쓸어 내리면 글 화면 그대로(글 요청 0 · 초점은 그 줄) · 앱 자료에 없는 공고면 흐린 「찾지 못한 공고 · …」(누르는 단추 없음 — '지난'이라 단정하지 않는다) */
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
      await page.click('#screen-cpost .sub-back');
      await page.waitForTimeout(500);
      st.refPost = null;
      eq([refBtn, sheet, after, pr2, off], [[`${sch.name.replace(/\s+/g, ' ').trim()} ›`, 'BUTTON'], [true, 'cpost', sch.id], ['cpost', false, true], 0, [0, '찾지 못한 공고 · 사라진 장학금']],
        '🔴 (BD-05) 글의 공고 줄은 앱 자료의 공고 이름(서버가 준 「가짜 공고 이름」이 아니다) · 누르면 그 공고 시트가 글 화면 위에 · 쓸어 내리면 글 화면 그대로(글 요청 0 · 초점은 그 줄) · 앱 자료에 없으면 흐린 「찾지 못한 공고 · …」(단추 없음)');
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
      await page.click('#screen-crooms .sub-back');
      await page.waitForTimeout(500);
      eq(await page.evaluate(() => [currentScreen, document.activeElement && document.activeElement.id]), ['community', 'sc-chat'],
        '🔴 ‹ 로 돌아오면 커뮤니티 그대로 · 초점은 대화 단추로(누른 단추를 넘긴다 — 아이폰은 누른 단추에 초점을 주지 않는다)');
      await page.click('#sc-chat');
      await page.waitForTimeout(700);
    }
    await page.click('#crooms-body .sc-room-row');
    await page.waitForTimeout(800);
    eq(await page.evaluate(() => [document.getElementById('sc-chat-n').hidden, document.getElementById('sc-chat').getAttribute('aria-label'), !document.querySelector('#crooms-body .sc-room-row[data-room="41"] .sc-room-unread')]),
      [true, '대화', true], '… 방을 열어 읽으면 머리줄 숫자와 (방 밑에 깔린) 대화 목록 줄의 숫자가 바로 사라진다');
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

    console.log('\n[8] 지갑');
    {
      /* 지갑은 탭이 아니다(D4) — 머리줄 토큰 알약 → 그 자리 지갑 시트(W11). 팀 모집 탭에서 열고 닫아도 탭 그대로 · 목록을 다시 받거나 그리지 않는다
         (앞 절이 빨개져 다른 화면에 남았어도 여기서부터 이어 돌게 — 커뮤니티 · 팀 모집 탭에서 시작한다) */
      if (await page.evaluate(() => currentScreen !== 'community' || sc.tab !== 'team')) {
        await page.evaluate(() => closeSheet());
        await page.click('.nav-item[data-nav="community"]');
        await page.waitForTimeout(700);
        await tab(page, '팀 모집');
      }
      await page.evaluate(() => { document.getElementById('sc-pane').__mark = 'pane'; const b = document.getElementById('tm-body'); if (b) b.__mark = 'body'; });
      const tp0 = received.filter((r) => r.path === '/rest/v1/team_posts_v').length;
      await page.click('#sc-purse');
      await page.waitForTimeout(500);
      const ws = (await sheetText(page)).replace(/\n+/g, ' ');
      ok(/지갑/.test(ws) && /30\s*토큰/.test(ws) && /이번 주 무료/.test(ws) && /토큰 받는 법/.test(ws) && /지갑 전체/.test(ws), '🔴 알약을 누르면 그 자리에 지갑 시트 — 잔액 · 이번 주 무료 · 토큰 받는 법 · 「지갑 전체」(W11)', ws.slice(0, 300));
      eq(await page.$$eval('#detail-sheet .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 이번 주 무료 횟수가 점으로(남은 만큼만 진하게)');
      eq(await page.$$eval('#detail-sheet [data-sc="earn"]', (els) => els.map((e) => [e.dataset.key, e.textContent.replace(/\s+/g, ' ').trim()])), [['win.proof', '합격 인증+20›']],
        '🔴 받는 법은 지금 할 수 있는 것만 · 누르는 줄(이미 한 학교 확인은 빠진다 · 길 없는 규칙은 안 보인다)');
      await swipeDown(page, '#detail-sheet');
      await page.waitForTimeout(500);
      eq([await page.evaluate(() => [sc.tab, currentScreen, document.getElementById('sc-pane').__mark || null, (document.getElementById('tm-body') || {}).__mark || null, document.getElementById('detail-sheet').classList.contains('show')]),
        received.filter((r) => r.path === '/rest/v1/team_posts_v').length - tp0], [['team', 'community', 'pane', 'body', false], 0],
        '🔴 쓸어 닫으면 팀 모집 탭 그대로 — 커뮤니티 본문을 다시 그리지 않고 목록도 다시 받지 않는다(W11 받아들임)');
      /* 받는 법 줄 → 그 일(합격 인증 시트) · 「돌아가기」는 지갑 시트로(시트 위 시트 없음 — 갈아 끼운다) */
      await page.click('#sc-purse');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-sc="earn"][data-key="win.proof"]');
      await page.waitForTimeout(400);
      const claim = await page.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), ((document.querySelector('#sc-ckind .chip.active') || {}).dataset || {}).v || null, !!document.querySelector('#detail-sheet [data-sc="back"]')]);
      await page.click('#detail-sheet [data-sc="back"]').catch(() => {});
      await page.waitForTimeout(400);
      eq([claim, await page.evaluate(() => !!document.querySelector('#detail-sheet.show [data-sc-wallet]'))], [['인증·제보 올리기', 'win_proof', true], true],
        '… 「합격 인증 +20 ›」은 합격 인증 시트로(그 종류가 골라진 채) · 「돌아가기」가 지갑 시트로');
      /* 「지갑 전체 ›」 → 지갑 전체 화면(#screen-cwallet — 옛 지갑 탭의 내용). 아이폰처럼 누른 단추에 초점이 안 가는 누름(스크립트)으로 — ‹ 로 돌아온 뒤 초점은 넘긴 단추(from)로 찾는다 */
      await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.querySelector('#detail-sheet [data-sc="wallet-all"]').click(); });
      await page.waitForTimeout(800);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('cwallet-h').textContent, document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.id, document.getElementById('bottom-nav').hidden]),
        ['cwallet', '지갑', false, 'cwallet-h', false], '🔴 「지갑 전체」를 누르면 시트가 내려가고 지갑 전체 화면이 열린다(제목에 초점 · 아래 탭은 보인다)');
    }
    const wtext = await page.innerText('#cwallet-body');
    ok(/30\s*토큰/.test(wtext.replace(/\n/g, ' ')) && /이번 주 무료 신청/.test(wtext) && /팀 지원\s*매주 2번\s*0번 남음/.test(wtext.replace(/\n+/g, ' ')), '잔액과 이번 주 무료 횟수(종류마다 · 남은 횟수)가 보인다', wtext.slice(0, 300));
    eq(await page.$$eval('#cwallet-body .sc-free .sc-pips', (els) => els.map((e) => e.querySelectorAll('i.on').length + '/' + e.querySelectorAll('i').length)), ['1/1', '1/1', '0/2', '1/1'], '… 무료 횟수가 점으로도 보인다(남은 만큼만 진하게)');
    ok(/학교 확인 완료/.test(wtext) && /\+30/.test(wtext), '토큰 받는 방법과 최근 내역이 보인다');
    ok(!/토큰 구매|원\b/.test(wtext) || !/pack/.test(wtext), '묶음이 꺼져 있으면 사는 단추가 없다');
    ok(!/차단한 사람/.test(wtext), '🔴 지갑 전체 화면에 「차단한 사람」이 없다(지갑과 상관없다 — 지갑 시트 맨 밑 작은 줄이 임시 자리 · S8 · D5)');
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
    {
      /* 지갑 전체에서 ‹ — 온 곳(지갑 시트)으로: 시트가 다시 뜨고 초점은 「지갑 전체」 단추로(S13 · S14) */
      await page.click('#screen-cwallet .sub-back');
      await page.waitForTimeout(800);
      eq(await page.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), !!document.querySelector('#detail-sheet [data-sc-wallet]'),
        !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="wallet-all"]')]), ['community', true, true, true],
        '🔴 지갑 전체에서 ‹ 로 돌아오면 온 곳 — 지갑 시트가 다시 뜨고 초점은 「지갑 전체」로');
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
    }
    {
      /* 못 받은 것은 못 받았다고(S9 — 빈 것과 다른 얼굴) — 지갑 시트(지갑을 못 받음) · 지갑 전체의 최근 내역 · 둘 다 다시 불러오기가 그 자리만 다시 받는다 */
      st.fail = 'wallet_me';
      await page.evaluate(() => { sc.wallet = null; scWalletSheet(); });
      await page.waitForTimeout(600);
      const wFail = await sheetText(page);
      if (await page.$('#detail-sheet [data-sc="wallet-retry"]')) await page.click('#detail-sheet [data-sc="wallet-retry"]');
      await page.waitForTimeout(700);
      const wOk = await page.evaluate(() => [!!document.querySelector('#detail-sheet.show [data-sc-wallet]'), (document.getElementById('sc-purse') || {}).textContent]);
      await page.evaluate(() => closeSheet());
      await page.waitForTimeout(400);
      st.failView = 'token_ledger';
      await page.evaluate(() => scWalletOpen(null));
      await page.waitForTimeout(800);
      const lFail = await page.innerText('#sc-ledger').catch(() => '');
      if (await page.$('#sc-ledger [data-sc="retry"]')) await page.click('#sc-ledger [data-sc="retry"]');
      await page.waitForTimeout(800);
      const lOk = await page.innerText('#sc-ledger').catch(() => '');
      await page.click('#screen-cwallet .sub-back');
      await page.waitForTimeout(500);
      eq([/문제가 생겼어요/.test(wFail) && /다시 불러오기/.test(wFail), wOk, /문제가 생겼어요/.test(lFail) && /다시 불러오기/.test(lFail) && !/아직 내역이 없어요/.test(lFail), /학교 확인 완료/.test(lOk), await page.evaluate(() => currentScreen)],
        [true, [true, '토큰 30'], true, true, 'community'], '🔴 지갑을 못 받으면 지갑 시트에 까닭 + 다시 불러오기(누르면 그 시트가 채워진다) · 지갑 전체의 최근 내역도 못 받으면 「없어요」가 아니라 까닭 + 다시 불러오기');
    }

    console.log('\n[9] 「신청 준비」 앞의 문');
    const prep = await page.evaluate(() => {
      const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:'));
      window.__prepId = s.id;
      applyTo(s);
      return s.id;
    });
    await page.waitForTimeout(900);
    ok(/신청 준비 시작/.test(await sheetText(page)) && /토큰 1개 · 같은 공고는 다시 쓰지 않아요/.test(await sheetText(page)), '🔴 토큰을 쓰게 켜 두면 신청 준비 앞에 값이 먼저 보인다(값 줄 — 토큰 1개 · 같은 공고는 다시 쓰지 않아요)', prep);
    eq(await page.evaluate(() => [((document.querySelector('#detail-sheet .sc-now') || {}).textContent || '').trim(), ((document.getElementById('sc-apply-go') || {}).textContent || '').trim(), (document.querySelector('#detail-sheet .sc-cost') || {}).nextElementSibling === document.getElementById('sc-apply-go')]),
      ['지금 30', '토큰 1개 쓰고 시작', true], '🔴 (R3 · W17 · S11) 머리 구석 「지금 30」 · 값 줄은 단추 바로 위 · 단추는 「토큰 1개 쓰고 시작」(사라지는 값은 「쓰고」)');
    eq(rpcs('token_unlock').length, 0, '… 누르기 전에는 나가지 않는다');
    await shot(page, 'apply-gate');
    await page.click('#sc-apply-go');
    await page.waitForTimeout(900);
    eq(lastRpc('token_unlock') && lastRpc('token_unlock').body, { p_key: 'apply.prep', p_ref: String(prep).slice(0, 120) }, '값 내기 — 값 이름과 공고 번호만 보낸다');
    ok(!/같은 공고는 다시 쓰지 않아요/.test(await sheetText(page)), '값을 낸 뒤에는 신청 준비가 이어진다(토큰 안내가 사라진다)');
    await page.evaluate(() => { closeSheet(); });
    await page.waitForTimeout(400);
    const before = rpcs('token_unlock').length;
    await page.evaluate(() => applyTo(allScholarships().find((x) => x.id === window.__prepId)));
    await page.waitForTimeout(900);
    eq(rpcs('token_unlock').length, before, '🔴 같은 공고는 두 번 내지 않는다(이미 낸 것을 서버에서 읽는다)');
    {
      /* 모자라면 — 시트를 닫지 않고 그 자리(W07 · R3): 단추는 값 글자 그대로 꺼진 꼴(눌러도 요청 없이 「토큰 받는 법」으로) · 그 밑 「1개 모자라요 · 토큰 받는 법 ›」.
         「토큰 받는 법」은 공고 화면을 떠나지 않고 이 시트를 지갑 시트로 갈아 끼운다 · 「돌아가기」가 이 시트로(W11 · S11 W07 (b)) */
      await page.evaluate(() => closeSheet());
      await page.click('.nav-item[data-nav="explore"]');
      await page.waitForTimeout(600);
      st.free = 0; st.unlocked = false;
      await page.evaluate(() => scLoadWallet());
      await page.evaluate(() => applyTo(allScholarships().find((x) => x.id === window.__prepId)));
      await page.waitForTimeout(900);
      const gate = await sheetText(page);
      const t0 = rpcs('token_unlock').length;
      await page.click('#sc-apply-go', { force: true });   // 꺼진 단추 — 눌러 본다
      await page.waitForTimeout(300);
      const off = await page.evaluate(() => [document.getElementById('sc-apply-go').getAttribute('aria-disabled'), document.getElementById('sc-apply-go').textContent.trim(), !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-short [data-sc="short-earn"]')]);
      eq([/토큰 1개 필요 · 지금 0개/.test(gate) && /1개 모자라요/.test(gate), off, rpcs('token_unlock').length - t0], [true, ['true', '토큰 1개 쓰고 시작', true], 0],
        '🔴 (R3 · W07) 모자라면 값 줄 「토큰 1개 필요 · 지금 0개」 · 단추는 값 글자 그대로 꺼진 꼴 · 눌러도 요청 0 · 초점은 「토큰 받는 법」 · 그 밑 「1개 모자라요」');
      if (await page.$('#detail-sheet [data-sc="short-earn"]')) await page.click('#detail-sheet [data-sc="short-earn"]');
      await page.waitForTimeout(700);
      const inWallet = [await page.evaluate(() => [currentScreen, !!document.querySelector('#detail-sheet.show [data-sc-wallet]')]), (await sheetText(page)).replace(/\n+/g, ' ')];
      if (await page.$('#detail-sheet [data-sc="back"]')) await page.click('#detail-sheet [data-sc="back"]');
      await page.waitForTimeout(900);
      const back = await sheetText(page);
      st.free = 30; st.unlocked = true;
      await page.evaluate(async () => { closeSheet(); await scLoadWallet(); });
      await page.waitForTimeout(400);
      eq([/토큰 받는 법/.test(gate), inWallet[0], /0\s*토큰/.test(inWallet[1]) && /돌아가기/.test(inWallet[1]), /신청 준비 시작/.test(back)], [true, ['explore', true], true, true],
        '🔴 토큰이 모자라면 「토큰 받는 법 ›」이 그 자리에 지갑 시트를 띄운다(공고 화면을 떠나지 않는다) · 「돌아가기」가 신청 준비 시트로');
    }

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
        return ap.evaluate(() => [currentScreen, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim(), location.hash,
          !!document.querySelector('#detail-sheet.show [data-sc-wallet]')]);
      };
      eq(await openBack('#community/gating'), ['community', '과팅', '', false], '🔴 본인확인에서 돌아오면(#community/gating) 과팅 탭이 열리고 주소창에서 지워진다(전에는 늘 지갑)');
      /* 지갑은 이제 탭이 아니다(D4) — 결제(#community/wallet)·옛 주소(맨 #community)·모르는 이름은 커뮤니티(기억한 탭)를 열고 지갑 시트를 띄운다(W11 · W14 「결제 뒤 지갑으로」).
         🔴 탭은 '셋 중 아무거나'가 아니라 **기억한 탭** — 바로 앞 #community/gating 복귀가 이 기기에 과팅을 기억시켰다(R2 검토: 느슨하면 되살리기가 깨져도 초록) */
      for (const [h, label] of [['#community/wallet', '결제·지갑에서 연 본인확인에서(#community/wallet)'], ['#community', '옛 주소로(맨 #community)'], ['#community/zzz', '모르는 이름으로(#community/zzz)']]) {
        eq(await openBack(h), ['community', '과팅', '', true], `🔴 … ${label} 돌아오면 커뮤니티(기억한 탭 — 과팅)를 열고 지갑 시트를 띄운다 · 주소창에서 지운다`);
      }
      eq(await ap.evaluate(() => [scIdvUrl('gating'), scIdvUrl('wallet'), scIdvUrl(), scIdvUrl('<b>board')]),
        ['social-pay.html?mode=idv&back=gating', 'social-pay.html?mode=idv&back=wallet', 'social-pay.html?mode=idv&back=gating', 'social-pay.html?mode=idv&back=gating'],
        '… 본인확인 창 주소는 연 쪽이 말한 곳을 싣는다(지갑에서 토큰을 사려다 왔으면 지갑 · 그 밖은 과팅 · 모르는 글자는 과팅)');
      /* 지갑에서 토큰을 사려다(buy-pack) 성인 확인으로 간 학생 — 「본인확인 하러 가기」가 지갑으로 돌아오는 주소를 싣는다(GT-06 · W14 · 지갑이 탭이 아니라 '지금 탭'으로는 모른다) */
      eq(await ap.evaluate(() => {
        const wasIdv = window.socialIdvConfigured, wasMe = sc.me;
        window.socialIdvConfigured = () => true;
        sc.me = Object.assign({}, sc.me || { nickname: '가람' }, { adult: false });
        const b = document.createElement('button'); b.dataset.sc = 'buy-pack'; b.dataset.key = 'pack-x';
        scClick(b);
        const fromWallet = (document.querySelector('#detail-sheet [data-sc="idv-go"]') || {}).dataset || {};
        scAdultOpen();
        const fromGating = (document.querySelector('#detail-sheet [data-sc="idv-go"]') || {}).dataset || {};
        window.socialIdvConfigured = wasIdv; sc.me = wasMe; closeSheet();
        return [fromWallet.back || null, fromGating.back || null, scIdvUrl(fromWallet.back)];
      }), ['wallet', 'gating', 'social-pay.html?mode=idv&back=wallet'], '🔴 지갑에서 토큰을 사려다 성인 확인으로 가면 본인확인 뒤 지갑으로 돌아온다(back=wallet) · 과팅 문턱에서 가면 과팅으로');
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
      /* 목록 위에 뜬 시트의 입력칸(「게시판 ›」 → 「게시판 만들기」의 이름 칸) — 시트는 제 자리에서 키보드를 받는다 · #app 은 그대로.
         (R3 — 쓰기는 이제 시트가 아니라 쓰기 화면이라 키보드 맞춤을 받는다: 아래 줄) */
      await kp.click('[data-cm="board-sheet"]');
      await kp.waitForTimeout(400);
      await kp.click('#detail-sheet [data-cm="board-new"]');
      await kp.waitForTimeout(400);
      await kp.focus('#cm-bname');
      await kb(full - 380, 0);
      eq((await kp.evaluate(() => [document.getElementById('app').classList.contains('kbd-open'), document.getElementById('app').style.height])), [false, ''], '… 글·방·쓰기 화면이 아니면(목록 위 시트) #app 을 건드리지 않는다');
      await kb(full, 0);
      await kp.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); closeSheet(); });
      await kp.waitForTimeout(400);
      /* (R3 · S7) 쓰기 화면은 전체 화면이라 키보드 맞춤을 받는다 — 칸에 쓰는 중 키보드가 오르면 #app 이 보이는 칸이 되고 머리줄(X · 올리기)은 위에 붙은 채 */
      await kp.click('#sc-fab');
      await kp.waitForTimeout(500);
      await kp.focus('#cm-title');
      await kp.waitForTimeout(60);
      await kb(full - 380, 0);
      const wk = await kp.evaluate(() => { const app = document.getElementById('app'), h = document.querySelector('#screen-cwrite .sc-page-head').getBoundingClientRect(); return [currentScreen, app.classList.contains('kbd-open'), app.style.height, Math.round(h.top) >= 0 && Math.round(h.bottom) <= innerHeight]; });
      eq(wk, ['cwrite', true, `${full - 380}px`, true], '🔴 (R3) 쓰기 화면에서 키보드가 오르면 #app 이 보이는 칸에 맞춰지고 머리줄(X · 올리기)은 화면 위에 그대로 보인다');
      await kb(full, 0);
      await kctx.close();
    }

    /* ───────────── [12] 커뮤니티를 처음 열 때 — 부른 쪽이 정한 탭·칩을 기억한 것으로 덮지 않는다 (R2 검토) ───────────── */
    console.log('\n[12] 커뮤니티를 열기 전 공고 시트 「전체 보기」·탭 바꾸기 — 부른 쪽이 정한 탭·칩 그대로');
    {
      /* 🔴 그 세션에서 커뮤니티를 처음 그릴 때는 이 기기에 기억한 탭·칩을 되살린다(S2 · BD-14). 그런데 공고 시트 「이야기」의 「전체 보기」가 정한
         '공고 이야기' 보기(cm.pick 'ref')까지 덮어 **인기 목록**에 떨어졌다 · 저장이 막힌 기기에서는 scGoTab 이 고른 탭도 게시판으로 덮였다(R2 검토).
         돌아온 주소(sc.backTo)를 되살린 뒤에 쓰는 것과 같은 약속 — 부른 쪽이 정한 것이 이긴다 */
      const { ctx: rctx, page: rp } = await newPage(true);
      await rp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp);
      const from = await rp.evaluate(() => currentScreen);
      const sid = await rp.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); if (s) openDetail(s.id); return s ? String(s.id) : null; });
      await rp.waitForTimeout(900);
      const r0 = received.length;
      const hasAll = !!(await rp.$('#detail-sheet .sc-attach [data-cm="ref-all"]'));
      if (hasAll) await rp.click('#detail-sheet .sc-attach [data-cm="ref-all"]');
      await rp.waitForTimeout(1200);
      const refAsked = received.slice(r0).some((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)ref_kind=eq\.scholarship(?:&|$)/.test(r.query) && r.query.includes('ref_id=eq.' + sid));
      /* (재설계 R4 · BD-05) 「전체 보기」는 이제 커뮤니티 탭이 아니라 공고 모아 보기 화면이다 — 커뮤니티를 처음 그리는 길을 지나지 않으므로 기억한 탭·칩을 덮지도 덮이지도 않는다 ·
         공고 시트는 내려가고 초점은 그 화면 제목 · ‹ 면 그 공고 시트가 원래 화면 위에 다시 뜬다 */
      const inRef = await rp.evaluate((id) => [currentScreen, document.getElementById('cref-h').textContent === String((allScholarships().find((x) => String(x.id) === id) || {}).name), sc.tab, cm.pick,
        document.getElementById('detail-sheet').classList.contains('show'), !!document.activeElement && document.activeElement.id === 'cref-h'], sid);
      if (await rp.$('#screen-cref:not([hidden]) .sub-back')) await rp.click('#screen-cref .sub-back');
      await rp.waitForTimeout(1100);
      eq([hasAll, inRef, refAsked, await rp.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), (document.querySelector('#detail-sheet .sc-attach') || { dataset: {} }).dataset.refKind || null])],
        [true, ['cref', true, 'board', 'hot', false, true], true, [from, true, 'scholarship']],
        '🔴 커뮤니티를 열기 전 공고 시트 「이야기」의 「전체 보기」 — 공고 모아 보기 화면(그 공고로 묻는다 · 머리 = 그 공고 이름 · 기억한 탭·칩은 그대로) · 공고 시트는 내려가고 초점은 화면 제목 · ‹ 면 그 공고 시트가 원래 화면 위에 다시');
      /* 같은 기기의 새 창 — 저장이 막힌 기기에서 밖에서 탭을 바꿔 커뮤니티를 처음 연다(활동 시트 「팀원 모집 전체 보기」 같은 길) */
      const rp2 = await rctx.newPage();
      rp2.on('pageerror', (e) => errors.push('PAGEERROR(밖에서 탭): ' + e.message));
      await rp2.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(rp2);
      await rp2.evaluate(() => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); };
        try { scGoTab('team'); } finally { Storage.prototype.setItem = set; }
      });
      await rp2.waitForTimeout(1200);
      eq(await rp2.evaluate(() => [currentScreen, sc.tab, ((document.querySelector('.sc-tabs [aria-selected="true"]') || {}).textContent || '').trim()]), ['community', 'team', '팀 모집'],
        '🔴 … 저장이 막힌 기기에서도 밖에서 고른 탭(팀 모집)으로 열린다(기억한 탭 「게시판」으로 덮지 않는다)');
      await rctx.close();
    }

    /* ───────────── [13] 공용 부품 (재설계 R3 · synthesis S7~S14) ───────────── */
    console.log('\n[13] 공용 부품 — 쓰기 알약 · 메뉴·신고 · 값 표시·모자람 · 두 번 누르기·확인 · 당겨서 새로고침 · 대화 상자 · 빈 꼴');
    {
      const { ctx: cctx, page: cp } = await newPage(true);
      cp.on('pageerror', (e) => errors.push('PAGEERROR([13]): ' + e.message));
      const dataAsked = [];
      cp.on('request', (r) => { if (/\/data\//.test(r.url())) dataAsked.push(r.url()); });
      await cp.goto(`http://localhost:${onPort}/`, { waitUntil: 'domcontentloaded' });
      await settle(cp);
      await cp.click('.nav-item[data-nav="community"]');
      await cp.waitForTimeout(1200);
      if (await cp.evaluate(() => sc.tab !== 'board')) { await cp.click('.sc-tabs .sc-tab[data-v="board"]'); await cp.waitForTimeout(700); }
      if (await cp.evaluate(() => cm.pick !== 'hot')) { await cp.click('#cm-boards .chip[data-v="hot"]'); await cp.waitForTimeout(700); }
      {
        /* (S3) 목록 한 줄 — 목록 항목으로 감싼다(낭독기 「목록, n개 항목」) · 섞인 목록(인기)에서만 맨 위에 게시판 이름 · 메타는 0 아닌 숫자만 · 읽는 글자(--text-sub) */
        const hot = await cp.evaluate(() => { const rows = [...document.querySelectorAll('#cm-list .sc-post')];
          return [rows.length > 0 && rows.every((b) => b.parentElement.getAttribute('role') === 'listitem' && b.parentElement.parentElement.getAttribute('role') === 'list'),
            (rows[0].querySelector('.sc-row-ctx') || {}).textContent, getComputedStyle(rows[0].querySelector('.sc-post-meta')).color === getComputedStyle(document.documentElement).getPropertyValue('--text-sub').trim().replace(/^#(..)(..)(..)$/, (m, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`)]; });
        st.manyPosts = 3;
        await cp.click('#cm-boards .chip:has-text("자유게시판")');
        await cp.waitForTimeout(700);
        const board = await cp.evaluate(() => { const f = document.querySelector('#cm-list .sc-post[data-id="101"]'); return [!!document.querySelector('#cm-list .sc-row-ctx'), f && f.querySelector('.sc-post-meta').textContent.replace(/\s+/g, ' ').trim()]; });
        eq([hot, board[0], /댓글 0|추천 0/.test(board[1] || ''), /추천 2/.test(board[1] || '')], [[true, '자유게시판', true], false, false, true],
          '🔴 (S3) 목록 줄은 목록 항목 · 인기(섞인 목록)에서만 맨 위 게시판 이름 · 메타 글자는 --text-sub · 0 인 숫자는 안 보인다(「댓글 0」 없음 · 「추천 2」는 보임)');
      }
      {
        /* (S7 · D3) 가운데 쓰기 알약 — 가운데 · 마스코트·토스트와 같은 높이(아래 탭 위) · 마스코트와 겹치지 않는다(390 · 320) · 목록을 굴려도 화면 안 · 알림이 떠 있는 동안 숨는다 ·
           다른 화면(홈)·글 화면에서는 없다 */
        st.manyPosts = 30;
        await cp.evaluate(() => { cm.posts = null; cmRender(); });
        await cp.waitForTimeout(800);
        const geo = () => cp.evaluate(() => {
          const f = document.getElementById('sc-fab'), m = document.getElementById('btn-chat-fab');
          const was = m.hidden; m.hidden = false;
          const a = f.getBoundingClientRect(), b = m.getBoundingClientRect();
          m.hidden = was;
          const cross = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
          return [Math.abs((a.left + a.right) / 2 - innerWidth / 2) <= 1, Math.abs(a.bottom - b.bottom) <= 1, cross, Math.round(a.height) >= 48, a.bottom <= innerHeight && a.top >= 0];
        });
        const g390 = await geo();
        await cp.evaluate(() => appScrollTo(1000));
        await cp.waitForTimeout(150);
        const scrolled = await geo();
        await cp.setViewportSize({ width: 320, height: 700 });
        await cp.waitForTimeout(300);
        const g320 = await geo();
        await cp.setViewportSize({ width: 390, height: 900 });
        await cp.evaluate(() => appScrollTo(0));
        await cp.evaluate(() => toast('시험 알림'));
        await cp.waitForTimeout(400);
        const inToast = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).visibility);
        await cp.waitForTimeout(3000);
        const afterToast = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).visibility);
        await cp.click('.nav-item[data-nav="home"]');
        await cp.waitForTimeout(400);
        const onHome = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).display);
        await cp.click('.nav-item[data-nav="community"]');
        await cp.waitForTimeout(900);
        await cp.evaluate(() => cmOpenPost(11));
        await cp.waitForTimeout(600);
        const onPost = await cp.evaluate(() => getComputedStyle(document.getElementById('sc-fab')).display);
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
        st.manyPosts = 0;
        eq([g390, scrolled, g320, inToast, afterToast, onHome, onPost],
          [[true, true, 0, true, true], [true, true, 0, true, true], [true, true, 0, true, true], 'hidden', 'visible', 'none', 'none'],
          '🔴 (S7 · D3) 쓰기 알약 — 가운데 · 바닥이 마스코트와 같은 높이 · 마스코트와 겹침 0(390 · 320) · 48px · 굴려도 화면 안 · 알림이 떠 있는 동안 숨고 내려가면 다시 · 홈·글 화면에서는 없다');
      }
      {
        /* (S8 · CH-14) 신고 시트 — 첫 줄 「운영자가 확인해요 · 상대에게 알리지 않아요」 · 고른 까닭 밑에 뜻 한 줄(SC_REPORT_HINT — 까닭마다 있다) · 차단 단추 「이 사람 차단」 ·
           두 단추 사이를 띄운다 · 보내면 보던 화면 그대로 + 알림 끝 「차단」(누르면 그 사람을 막는다) */
        await cp.evaluate(() => cmOpenPost(11));
        await cp.waitForTimeout(600);
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        await cp.click('#detail-sheet [data-sc="report"][data-type="post"]');
        await cp.waitForTimeout(300);
        const r0 = await cp.evaluate(() => { const send = document.querySelector('#detail-sheet [data-sc="report-send"]'), blk = document.querySelector('#detail-sheet [data-sc="block"]');
          return [((document.querySelector('#detail-sheet .sc-lead') || {}).innerText || '').replace(/\s+/g, ' ').trim(), document.getElementById('sc-rhint').hidden, blk && blk.textContent.trim(),
            !!(send && blk) && Math.round(blk.getBoundingClientRect().top - send.getBoundingClientRect().bottom) >= 8,
            SC_REPORT_REASONS.length === Object.keys(SC_REPORT_HINT).length && SC_REPORT_REASONS.every((r) => !!SC_REPORT_HINT[r])]; });
        await cp.click('#sc-rreason .chip[data-v="광고·도배"]');
        const hint = await cp.evaluate(() => [document.getElementById('sc-rhint').hidden, document.getElementById('sc-rhint').textContent]);
        await cp.click('#detail-sheet [data-sc="report-send"]');
        await cp.waitForTimeout(500);
        const after = await cp.evaluate(() => [currentScreen, document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#toast .toast-head') || {}).textContent || ''), ((document.querySelector('#toast .toast-undo') || {}).textContent || '')]);
        const b0 = rpcs('block_by_target').length;
        if (await cp.$('#toast .toast-undo')) await cp.click('#toast .toast-undo');
        await cp.waitForTimeout(600);
        eq([r0, hint, after, rpcs('block_by_target').length - b0, (lastRpc('block_by_target') || {}).body],
          [['운영자가 확인해요 · 상대에게 알리지 않아요 세 명이 신고하면 그 전에 내려가요.', true, '이 사람 차단', true, true], [false, '홍보하거나 같은 말을 되풀이해요'], ['cpost', false, '신고를 보냈어요', '차단'], 1, { p_type: 'post', p_id: 11 }],
          '🔴 (S8 · CH-14) 신고 — 첫 줄 「상대에게 알리지 않아요」 · 고른 까닭 밑 뜻 한 줄(까닭마다 있다) · 「이 사람 차단」 · 두 단추 사이 8px 이상 · 보내면 글 화면 그대로 + 알림 「차단」 → 누르면 그 사람을 막는다');
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (S8 · BD-04) 내 글의 ⋮ — 고치기 · 끌어올리기 · 토큰 3 · 지우기(맨 아래 · 빨강) · 닫기. 모자라면 끌어올리기는 흐린 꼴 + 「2개 모자라요」 + 「토큰 받는 법」 줄 —
           눌러도 요청 없이 그 줄로 초점(W07 · 메뉴 안에서) */
        const items = () => cp.evaluate(() => [...document.querySelectorAll('#detail-sheet .sc-menu-item')].map((b) => [b.textContent.replace(/\s+/g, ' ').trim(), b.classList.contains('danger'), b.getAttribute('aria-disabled') === 'true']));
        await cp.evaluate(() => cmOpenPost(12));
        await cp.waitForTimeout(600);
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        const full = await items();
        await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(400);
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#cpost-acts [data-cm="post-menu"]');
        await cp.waitForTimeout(300);
        const shortItems = await items();
        const b0 = rpcs('post_bump').length;
        await cp.click('#detail-sheet [data-cm="bump"]', { force: true });
        await cp.waitForTimeout(250);
        const bumpPress = [rpcs('post_bump').length - b0, await cp.evaluate(() => !!document.activeElement && document.activeElement.matches('#detail-sheet .sc-menu [data-sc="short-earn"]'))];
        await cp.evaluate(() => closeSheet());
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
        eq([full, shortItems, bumpPress],
          [[['고치기', false, false], ['끌어올리기 · 토큰 3', false, false], ['지우기', true, false], ['닫기', false, false]],
            [['고치기', false, false], ['끌어올리기 · 토큰 3 · 2개 모자라요', false, true], ['토큰 받는 법', false, false], ['지우기', true, false], ['닫기', false, false]], [0, true]],
          '🔴 (S8 · BD-04) 내 글 ⋮ — 고치기 · 끌어올리기 · 토큰 3 · 지우기(빨강 · 맨 아래) · 닫기 · 모자라면 끌어올리기는 흐린 꼴(「2개 모자라요」) + 「토큰 받는 법」 줄 · 눌러도 요청 0 · 초점은 그 줄');
      }
      {
        /* (S11) 단추 글자 한 곳 scCommitLabel — 동사 둘(맡기고 · 쓰고) · 무료 횟수 · 값 0 */
        eq(await cp.evaluate(() => [scCommitLabel('team_apply', 3, '지원'), scCommitLabel('team_scout', 3, '제안'), scCommitLabel('review.read', 3, '전체 보기'), scCommitLabel('match.extra', 5, '신청'),
          scCommitLabel('gating_open', 0, '열기', '글 열기'), scCommitLabel('team_apply', 0, '지원')]),
          ['토큰 3개 맡기고 지원', '무료 1번 쓰고 제안', '토큰 3개 쓰고 전체 보기', '토큰 5개 쓰고 신청', '글 열기', '지원하기'],
          '🔴 (S11) 보내는 단추 글자 — 돌아올 수 있는 값은 「맡기고」 · 사라지는 값은 「쓰고」 · 이번 주 무료가 남았으면 「무료 1번 쓰고」 · 값 0 이면 「○○하기」(또는 정한 글자)');
      }
      {
        /* (W08 ①) 잠긴 합격 후기 — 값 줄 「토큰 3개 · 지금 30개」 · 「토큰 3개 쓰고 전체 보기」 · 한 번 눌러서는 안 나간다(바뀐 글자를 낭독기가 읽는다 — 숨은 aria-live · S10) */
        await cp.evaluate(() => cmOpenPost(13));
        await cp.waitForTimeout(700);
        const u0 = rpcs('review_unlock').length;
        const card = await cp.evaluate(() => [((document.querySelector('#cpost-body .sc-unlock .sc-cost') || {}).textContent || '').trim(), ((document.querySelector('#cpost-body [data-cm="unlock"]') || {}).textContent || '').trim()]);
        await cp.click('#cpost-body [data-cm="unlock"]');
        await cp.waitForTimeout(200);
        const armed = await cp.evaluate(() => [document.querySelector('#cpost-body [data-cm="unlock"]').textContent.trim(), (document.getElementById('sc-live') || {}).textContent || '', document.getElementById('sc-live') && document.getElementById('sc-live').getAttribute('aria-live')]);
        const once = rpcs('review_unlock').length - u0;
        await cp.click('#cpost-body [data-cm="unlock"]');
        await cp.waitForTimeout(600);
        eq([card, armed, once, rpcs('review_unlock').length - u0], [['토큰 3개 · 지금 30개', '토큰 3개 쓰고 전체 보기'], ['한 번 더 누르면 토큰 3개를 써요', '한 번 더 누르면 토큰 3개를 써요', 'polite'], 0, 1],
          '🔴 (W08 ① · S10) 후기 열람 — 값 줄 · 단추가 값을 말한다 · 첫 누름은 「한 번 더 누르면 토큰 3개를 써요」(낭독기에도) · 요청은 두 번째에 한 번');
        await cp.click('#screen-cpost .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (W07) 모자랄 때 그 자리 — 지원 시트를 닫지 않는다 · 단추는 값 글자 그대로 꺼진 꼴 · 「2개 모자라요 · 토큰 받는 법 ›」 · 쓰던 한마디는 남는다.
           「토큰 받는 법」 → 지갑 시트 · 「돌아가기」 → 그 지원 시트(한마디 그대로) · 보낸 뒤 서버가 모자라다고 하면 시트를 닫지 않고 모자람 꼴로 */
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(900);
        await cp.click('#tm-body [data-tm="apply"]');
        await cp.waitForTimeout(300);
        await cp.fill('#tm-msg', '디자인 해요');
        const a0 = rpcs('team_apply').length;
        await cp.click('#detail-sheet [data-tm="apply-send"]', { force: true });
        await cp.waitForTimeout(250);
        const shortS = await cp.evaluate(() => [document.querySelector('#detail-sheet [data-tm="apply-send"]').getAttribute('aria-disabled'), document.querySelector('#detail-sheet [data-tm="apply-send"]').textContent.trim(),
          ((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sc-short') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
          !!document.activeElement && document.activeElement.matches('#detail-sheet [data-sc="short-earn"]')]);
        const sent0 = rpcs('team_apply').length - a0;
        await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        const inWallet = await cp.evaluate(() => [!!document.querySelector('#detail-sheet [data-sc-wallet]'), !!document.querySelector('#detail-sheet [data-sc="back"]')]);
        await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(500);
        const backTo = await cp.evaluate(() => [((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(), (document.getElementById('tm-msg') || {}).value]);
        eq([shortS, sent0, inWallet, backTo], [['true', '토큰 3개 맡기고 지원', '토큰 3개 필요 · 지금 1개', '2개 모자라요 토큰 받는 법 ›', true], 0, [true, true], ['팀에 지원하기', '디자인 해요']],
          '🔴 (W07) 모자라면 지원 시트가 그 자리에서 — 단추는 「토큰 3개 맡기고 지원」 그대로 꺼진 꼴 · 값 줄 「토큰 3개 필요 · 지금 1개」 · 「2개 모자라요 · 토큰 받는 법 ›」 · 눌러도 요청 0 · 「토큰 받는 법」 → 지갑 시트 → 「돌아가기」 → 그 시트(한마디 그대로)');
        /* 보낸 뒤 서버가 「토큰이 모자라요」(그 사이 잔액이 바뀜) — 닫지 않고 모자람 꼴로 다시(한마디 그대로) */
        st.free = 30;
        await cp.evaluate(async () => { await scLoadWallet(); tmApplyOpen(31); });
        await cp.waitForTimeout(300);
        st.fail = 'team_apply'; st.failMsg = 'no_tokens';
        st.free = 1;
        await cp.click('#detail-sheet [data-tm="apply-send"]');
        await cp.waitForTimeout(900);
        eq(await cp.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), ((document.querySelector('#detail-sheet .sc-short') || {}).textContent || '').replace(/\s+/g, ' ').trim(), (document.getElementById('tm-msg') || {}).value]),
          [true, '2개 모자라요 토큰 받는 법 ›', '디자인 해요'], '🔴 (W07) 보낸 뒤 서버가 모자라다고 하면 시트를 닫지 않고 모자람 꼴로 바꾼다(쓰던 한마디 그대로 · 전에는 닫고 알림만)');
        st.free = 30;
        await cp.evaluate(async () => { closeSheet(); await scLoadWallet(); });
        await cp.waitForTimeout(400);
      }
      {
        /* (S10) 받기는 두 번 누르기 — 첫 누름은 단추가 「한 번 더 누르면 받아요」(요청 없음 · 낭독기에도) */
        await cp.click('.sc-slot [data-tm="mine"]');
        await cp.waitForTimeout(700);
        const t0 = rpcs('team_offer_answer').length;
        await cp.click('#cmine-body [data-tm="answer"][data-ok="1"]');
        await cp.waitForTimeout(200);
        const armed = await cp.evaluate(() => [document.querySelector('#cmine-body [data-tm="answer"][data-ok="1"]').textContent.trim(), (document.getElementById('sc-live') || {}).textContent]);
        eq([armed, rpcs('team_offer_answer').length - t0], [['한 번 더 누르면 받아요', '한 번 더 누르면 받아요'], 0], '🔴 (S10) 받기는 두 번 누르기 — 첫 누름은 글자만 바뀐다(받으면 맡긴 값이 쓰이고 방이 열린다)');
        await cp.waitForTimeout(3400);
        await cp.click('#screen-cmine .sub-back');
        await cp.waitForTimeout(500);
      }
      {
        /* (S10 · GT-09) 받아서 성사되면 확인 시트 하나 — 대상 한 줄 → 「받으면 성사돼요」 → 결과 한 줄(다른 신청 n건은 돌아가요) → 「받고 성사」 → 「취소」(보던 글로) */
        await cp.click('.sc-tabs .sc-tab[data-v="gating"]');
        await cp.waitForTimeout(900);
        await cp.evaluate(() => gtOpenPost(65));
        await cp.waitForTimeout(700);
        const g0 = rpcs('gating_seat_answer').length;
        await cp.click('#detail-sheet [data-gt="seat-answer"][data-seat="91"][data-ok="1"]');
        await cp.waitForTimeout(400);
        const conf = await cp.evaluate(() => [((document.querySelector('#detail-sheet .sc-post-ref') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet .sheet-title') || {}).textContent || '').trim(),
          ((document.querySelector('#detail-sheet .sc-lead') || {}).textContent || '').trim(), ((document.querySelector('#detail-sheet [data-sc="confirm-ok"]') || {}).textContent || '').trim()]);
        if (await cp.$('#detail-sheet [data-sc="back"]')) await cp.click('#detail-sheet [data-sc="back"]');   // 확인 시트가 없으면(꼴이 깨지면) 아래 대조가 빨개진다 — 검사는 멈추지 않는다
        await cp.waitForTimeout(700);
        const cancelled = [rpcs('gating_seat_answer').length - g0, !!(await cp.$('#detail-sheet [data-gt="seat-answer"][data-seat="91"]'))];
        if (cancelled[1]) await cp.click('#detail-sheet [data-gt="seat-answer"][data-seat="91"][data-ok="1"]');
        await cp.waitForTimeout(400);
        if (await cp.$('#detail-sheet [data-sc="confirm-ok"]')) await cp.click('#detail-sheet [data-sc="confirm-ok"]');
        await cp.waitForTimeout(900);
        eq([conf, cancelled, rpcs('gating_seat_answer').length - g0, (lastRpc('gating_seat_answer') || {}).body, !!(await cp.$('#detail-sheet #sc-room'))],
          [['과팅 2:2 · 한국외국어대학교 영어통번역학과', '받으면 성사돼요', '대화방이 열리고 맡긴 값이 쓰여요 · 다른 신청 1건은 돌아가요', '받고 성사'], [0, true], 1, { p_seat: 91, p_accept: true }, true],
          '🔴 (S10 · GT-09) 마지막 자리를 받으면 성사 — 확인 시트(대상 · 「받으면 성사돼요」 · 결과 한 줄 · 「받고 성사」) · 「취소」면 보던 글로(요청 0) · 「받고 성사」면 한 번 보내고 대화방이 열린다');
        await cp.evaluate(() => closeSheet());
        await cp.waitForTimeout(400);
      }
      {
        /* (W08 ③) 짝 찾기 다시 신청(7일 안) — 값 줄 · 「토큰 5개 쓰고 신청」 · 두 번 누르기 · 자동 매칭 보기에서는 쓰기 알약이 없다(그 화면의 주 단추는 신청) */
        st.gtReqs = [{ id: 5, headcount: 3, want_school: 'any', when_pref: 'any', status: 'cancelled', created_at: now, expires_at: now, room_id: null }];
        await cp.click('#gt-subs .chip[data-v="match"]');
        await cp.waitForTimeout(800);
        const q0 = rpcs('gating_request_create').length;
        const m0 = await cp.evaluate(() => [((document.querySelector('#gt-body .sc-cost') || {}).textContent || '').trim(), document.querySelector('#gt-body [data-gt="req-send"]').textContent.trim(), document.getElementById('sc-fab').hidden]);
        await cp.click('#gt-body [data-gt="req-send"]');
        await cp.waitForTimeout(200);
        const once = [rpcs('gating_request_create').length - q0, await cp.evaluate(() => document.querySelector('#gt-body [data-gt="req-send"]').textContent.trim())];
        await cp.click('#gt-body [data-gt="req-send"]');
        await cp.waitForTimeout(600);
        eq([m0, once, rpcs('gating_request_create').length - q0], [['토큰 5개 · 7일 안에 다시 신청하는 값이에요', '토큰 5개 쓰고 신청', true], [0, '한 번 더 누르면 토큰 5개를 써요'], 1],
          '🔴 (W08 ③) 7일 안에 다시 하는 짝 찾기 신청 — 값 줄 · 「토큰 5개 쓰고 신청」 · 두 번 눌러야 나간다 · 자동 매칭 보기에서는 쓰기 알약이 없다');
        st.gtReqs = [];
        await cp.click('#gt-subs .chip[data-v="posts"]');
        await cp.waitForTimeout(600);
      }
      {
        /* (W08 ②) 닉네임 바꾸기 — 바꿔 쓰는 순간 단추가 값을 말한다(「토큰 10개 쓰고 저장」 · 값 줄) · 두 번 눌러야 나간다 · 그대로면 「저장」 */
        await cp.click('#sc-purse');
        await cp.waitForTimeout(400);
        await cp.click('#detail-sheet .sc-who [data-sc="edit-me"]');
        await cp.waitForTimeout(300);
        const same = await cp.evaluate(() => document.querySelector('#detail-sheet [data-sc="profile-save"]').textContent.trim());
        await cp.fill('#sc-nick', '가람새');
        const changed = await cp.evaluate(() => [document.querySelector('#detail-sheet [data-sc="profile-save"]').textContent.trim(), ((document.querySelector('#detail-sheet .sc-cost') || {}).textContent || '').trim()]);
        const p0 = rpcs('member_set_profile').length;
        await cp.click('#detail-sheet [data-sc="profile-save"]');
        await cp.waitForTimeout(200);
        const once = rpcs('member_set_profile').length - p0;
        await cp.click('#detail-sheet [data-sc="profile-save"]');
        await cp.waitForTimeout(700);
        eq([same, changed, once, rpcs('member_set_profile').length - p0, (lastRpc('member_set_profile') || {}).body && lastRpc('member_set_profile').body.p_nickname],
          ['저장', ['토큰 10개 쓰고 저장', '토큰 10개 · 바꾼 닉네임으로 보여요'], 0, 1, '가람새'],
          '🔴 (W08 ②) 닉네임을 바꿔 쓰면 단추가 「토큰 10개 쓰고 저장」(값 줄과 함께) · 두 번 눌러야 나간다 · 그대로면 「저장」');
        st.member = Object.assign({}, st.member, { nickname: '가람' });
        await cp.evaluate(async () => { closeSheet(); await scLoadMe(); });
        await cp.waitForTimeout(300);
      }
      {
        /* (S14) 시트는 낭독기에 대화 상자 · 닫으면 초점이 연 단추로(아이폰처럼 누른 단추에 초점이 안 가도 — 누른 단추를 시트에 넘긴다) · 쓸어 닫아도 */
        await cp.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.getElementById('sc-purse').click(); });
        await cp.waitForTimeout(500);
        const dlg = await cp.evaluate(() => { const sh = document.getElementById('detail-sheet'); return [sh.getAttribute('role'), sh.getAttribute('aria-modal'), (document.getElementById(sh.getAttribute('aria-labelledby') || '') || {}).textContent]; });
        await swipeDown(cp, '#detail-sheet');
        await cp.waitForTimeout(500);
        eq([dlg, await cp.evaluate(() => [document.getElementById('detail-sheet').classList.contains('show'), document.activeElement && document.activeElement.id])], [['dialog', 'true', '지갑'], [false, 'sc-purse']],
          '🔴 (S14) 시트는 낭독기에 대화 상자(이름은 첫 제목 「지갑」) · 쓸어 닫으면 초점은 연 단추(토큰 알약)로 — 아이폰처럼 누른 단추에 초점이 안 가는 누름이어도');
      }
      {
        /* (BD-12 · S14) 당겨서 새로고침 — 커뮤니티 목록 화면은 **그 화면만** 다시 받는다(장학 자료 data/ 는 받지 않는다) · 대화 목록 화면도 · (S2) 탭을 오가도 30초 안이면 다시 받지 않는다 */
        await cp.click('.sc-tabs .sc-tab[data-v="board"]');
        await cp.waitForTimeout(800);
        const pull = () => cp.evaluate(async () => {
          appScrollTo(0);
          const send = (type, y) => { const t = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: y });
            document.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
          send('touchstart', 140); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 260); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 380); await new Promise((r) => setTimeout(r, 30));
          send('touchend', 380);
        });
        const listQ = () => received.filter((r) => r.path === '/rest/v1/cm_posts_v' && /(?:^|&)limit=50(?:&|$)/.test(r.query)).length;
        const l0 = listQ(), d0 = dataAsked.length;
        await pull();
        await cp.waitForTimeout(1500);
        const l1 = listQ(), d1 = dataAsked.length;
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(600);
        await cp.click('.sc-tabs .sc-tab[data-v="board"]');
        await cp.waitForTimeout(600);
        const l2 = listQ();
        await cp.click('#sc-chat');
        await cp.waitForTimeout(700);
        const rq = () => received.filter((r) => r.path === '/rest/v1/rooms_v').length;
        const r0 = rq();
        await pull();
        await cp.waitForTimeout(1500);
        const r1 = rq();
        await cp.click('#screen-crooms .sub-back');
        await cp.waitForTimeout(500);
        eq([l1 - l0, d1 - d0, l2 - l1, r1 - r0 >= 1], [1, 0, 0, true],
          '🔴 (BD-12) 커뮤니티에서 당기면 그 탭 목록만 다시 받는다(장학 자료 0건) · 탭을 오가도 30초 안이면 다시 받지 않는다(S2) · 대화 목록 화면에서 당기면 방 목록을 다시 받는다');
      }
      {
        /* (S12) 뒤에서 묻는 새 소식(60초마다)이 한 번 못 받아도 알던 것을 비우지 않는다 — 「내 모집 1」·탭 점이 사라지면 답할 것을 놓친다(화면이 부른 것은 까닭을 보인다 · [5]) */
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(800);
        const slot = () => cp.evaluate(() => [((document.querySelector('#tm-mine-btn .sc-slot-n') || {}).textContent || '').trim(), tmToAnswer(), !tm.err.offers]);
        const before = await slot();
        st.failView = 'team_offers_v'; st.failHold = true;
        await cp.evaluate(() => scNewsCheck({}));
        await cp.waitForTimeout(300);
        const after = await slot();
        st.failView = null; st.failHold = false;
        eq([before, after], [['답할 것 1', 1, true], ['답할 것 1', 1, true]], '🔴 (S12) 뒤에서 묻는 새 소식이 신청 목록을 못 받아도 「내 모집 1」은 그대로(알던 신청을 비우지 않는다 · 못 받음을 굳히지 않는다)');
      }
      {
        /* (S9) 빈 꼴 — 무엇이 비었는지 한 줄 + 다른 길 하나(쓰기 알약과 같은 「모집 글 쓰기」를 되풀이하지 않는다) */
        st.noTeams = true;
        await cp.click('.sc-tabs .sc-tab[data-v="team"]');
        await cp.waitForTimeout(300);
        await cp.evaluate(() => { tm.posts = null; tm.at = {}; return tmRender(); });
        await cp.waitForTimeout(700);
        const empty = await cp.evaluate(() => [((document.querySelector('#tm-body .empty') || {}).textContent || '').replace(/\s+/g, ' ').trim(), document.querySelectorAll('#tm-body [data-tm="compose"]').length]);
        if (await cp.$('#tm-body .empty [data-sc="go-screen"]')) await cp.click('#tm-body .empty [data-sc="go-screen"]');   // 다른 길이 없으면 아래 대조가 빨개진다(검사는 멈추지 않는다)
        await cp.waitForTimeout(600);
        st.noTeams = false;
        eq([empty, await cp.evaluate(() => currentScreen)], [['아직 모집 글이 없어요대외활동 보기', 0], 'activities'],
          '🔴 (S9) 모집 글이 없으면 「아직 모집 글이 없어요」 + 다른 길 「대외활동 보기」(쓰기 알약과 같은 단추를 되풀이하지 않는다) · 누르면 대외활동으로');
      }
      /* ── (R3 검토) 아래는 검토에서 찾은 결함의 잠금 — 커뮤니티 게시판 「인기」에서 시작한다 ── */
      await cp.click('.nav-item[data-nav="community"]');
      await cp.waitForTimeout(900);
      if (await cp.evaluate(() => sc.tab !== 'board')) { await cp.click('.sc-tabs .sc-tab[data-v="board"]'); await cp.waitForTimeout(700); }
      if (await cp.evaluate(() => cm.pick !== 'hot')) { await cp.click('#cm-boards .chip[data-v="hot"]'); await cp.waitForTimeout(700); }
      await cp.waitForTimeout(2700);   // 앞 알림이 내려가야 쓰기 알약이 보인다
      {
        /* (S7) 쓰기 알약 글자는 고른 칩을 따른다 — 합격 후기 게시판 칩이면 「후기 쓰기」 · 인기면 「글쓰기」(칩을 바꾸는 길 cmPick 은 scRenderTab 을 지나지 않는다 — R3 는 글자를 안 바꿨다).
           (재설계 R4) 합격 후기는 처음 고정한 게시판 넷에 들어 칩 줄에 있다(D25) — 전에는 검사가 게시판 표에 밀어 넣었다 */
        await cp.click('#cm-boards .chip[data-v="6"]');
        await cp.waitForTimeout(600);
        const review = await cp.evaluate(() => document.getElementById('sc-fab').textContent);
        await cp.click('#cm-boards .chip[data-v="hot"]');
        await cp.waitForTimeout(600);
        const hot = await cp.evaluate(() => document.getElementById('sc-fab').textContent);
        eq([review, hot], ['후기 쓰기', '글쓰기'], '🔴 (S7 · R3 검토) 칩을 바꾸면 쓰기 알약 글자도 — 합격 후기 게시판 「후기 쓰기」 · 인기 「글쓰기」');
      }
      {
        /* (S7) 고른 게시판도 쓰던 글처럼 — 「어느 게시판에」에서 질문게시판을 고르고 X 로 닫았다 다시 열면 그 게시판(제목 · 칩) 그대로(전에는 첫 게시판으로 돌아가 다른 곳에 올라갔다) */
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.click('#cm-wboard .chip[data-v="2"]');
        await cp.waitForTimeout(200);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        const kept = await cp.evaluate(() => [(document.querySelector('#cm-wboard .chip.active') || { dataset: {} }).dataset.v || null, document.getElementById('cwrite-h').textContent]);
        /* 칸 이름은 이름표 하나 — 연락처 줄이 떠도 「내용」(라벨 안의 글자가 이름에 섞이지 않는다) · 연락처 줄은 보일 때만 설명(aria-describedby) */
        await cp.fill('#cm-body', '010-1234-5678 로 연락 주세요');
        const named = [await cp.getByRole('textbox', { name: '내용', exact: true }).count(), await cp.evaluate(() => document.getElementById('cm-body').getAttribute('aria-describedby'))];
        await cp.fill('#cm-body', '');
        named.push(await cp.evaluate(() => document.getElementById('cm-body').getAttribute('aria-describedby')));
        /* 긴 게시판 이름(학생 게시판은 20자까지) — 320px 에서도 머리줄 제목이 X·「올리기」와 겹치지 않는다(제목이 말줄임으로 준다) */
        await cp.setViewportSize({ width: 320, height: 700 });
        await cp.evaluate(() => { document.getElementById('cwrite-h').textContent = '아주아주 긴 학생 게시판 이름 스무자까지'; });
        await cp.waitForTimeout(150);
        const over = await cp.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const x = box('#screen-cwrite .sub-back'), h = box('#cwrite-h'), g = box('#sc-write-go');
          const o = (a, c) => Math.max(0, Math.min(a.right, c.right) - Math.max(a.left, c.left));
          return [Math.round(o(x, h)), Math.round(o(g, h)), g.right <= innerWidth + 0.5];
        });
        await cp.setViewportSize({ width: 390, height: 900 });
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        eq([kept, named, over], [['2', '질문게시판'], [1, 'cm-body-contact', null], [0, 0, true]],
          '🔴 (S7 · R3 검토) 쓰기 화면 — 고른 게시판은 다시 열어도 그대로 · 칸 이름은 「내용」 하나(연락처 줄은 보일 때만 설명) · 320px 긴 게시판 이름도 X·「올리기」와 겹침 0');
      }
      {
        /* (S7 · W07) 쓰기 화면에서 지갑 전체에 다녀와도 쓰기 화면이 산다 — 현상금 글 · 모자람 → 「토큰 받는 법」 → 지갑 시트 「지갑 전체」 → ‹ → 토큰을 채우고 「올리기」 →
           값 확인 시트 → 올라간다(전에는 덮일 때 놓은 쓰기 설정을 되잡지 않아 「올리기」·값 확인 시트의 주 단추가 아무 일도 안 했다) */
        await cp.click('#cm-boards .chip:has-text("질문게시판")');
        await cp.waitForTimeout(700);
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.fill('#cm-title', '현상금 거는 질문');
        await cp.fill('#cm-body', '아시는 분 알려 주세요');
        await cp.click('#cm-bounty .chip[data-v="5"]');
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(400);
        const short0 = await cp.evaluate(() => !!document.querySelector('#detail-sheet.show .sc-short [data-sc="short-earn"]'));
        if (short0) await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        if (await cp.$('#detail-sheet.show [data-sc="wallet-all"]')) await cp.click('#detail-sheet [data-sc="wallet-all"]');
        await cp.waitForTimeout(800);
        const atWallet = await cp.evaluate(() => currentScreen);
        await cp.click('#screen-cwallet .sub-back');
        await cp.waitForTimeout(900);
        const backAt = await cp.evaluate(() => currentScreen);
        await cp.evaluate(() => closeSheet());   // 지갑 전체로 가던 그 지갑 시트가 다시 떠 있다 — 내린다
        await cp.waitForTimeout(400);
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        const pc0 = rpcs('post_create').length;
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(500);
        const commit = await cp.evaluate(() => ((document.querySelector('#detail-sheet.show [data-sc="write-commit"]') || {}).textContent || '').trim());
        if (commit) await cp.click('#detail-sheet [data-sc="write-commit"]');
        await cp.waitForTimeout(900);
        eq([short0, atWallet, backAt, commit, rpcs('post_create').length - pc0, ((lastRpc('post_create') || {}).body || {}).p_bounty, await cp.evaluate(() => currentScreen)],
          [true, 'cwallet', 'cwrite', '토큰 5개 쓰고 올리기', 1, 5, 'community'],
          '🔴 (S7 · W07 · R3 검토) 쓰기 화면 → 모자람 → 토큰 받는 법 → 지갑 전체 → ‹ 로 돌아와도 「올리기」가 값 확인 시트를 열고(「토큰 5개 쓰고 올리기」) 글이 한 번 올라간다');
        st.newPost = false;
        /* 꼴이 깨졌으면(쓰기 화면에 남음) 아래 검사가 이어지게 목록으로 — 위 대조는 이미 빨갛다 */
        await cp.evaluate(() => { if (document.getElementById('detail-sheet').classList.contains('show')) closeSheet(); });
        if (await cp.evaluate(() => currentScreen !== 'community')) { await cp.click('#screen-cwrite .sub-back').catch(() => {}); await cp.waitForTimeout(500); }
      }
      {
        /* (S7) 올리는 중에 X 로 닫아도 올라간 글은 마무리한다 — 알림 「글을 올렸어요」 · 쓰던 글을 지운다(다시 열면 빈 칸 · 남기면 같은 글이 두 번 나간다) */
        await cp.waitForTimeout(2700);
        await cp.click('#cm-boards .chip:has-text("자유게시판")');
        await cp.waitForTimeout(700);
        st.delay.post_create = 1200;
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        await cp.fill('#cm-title', '느린 망에서 올린 글');
        await cp.fill('#cm-body', '올리는 중에 닫았어요');
        const pc0 = rpcs('post_create').length;
        await cp.click('#sc-write-go');
        await cp.waitForTimeout(150);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(1500);
        const told = await cp.evaluate(() => [document.getElementById('toast').classList.contains('show'), document.getElementById('toast').innerText, currentScreen]);
        st.delay.post_create = 0;
        await cp.waitForTimeout(2700);
        await cp.click('#sc-fab');
        await cp.waitForTimeout(600);
        const again = [await cp.inputValue('#cm-title'), await cp.inputValue('#cm-body')];
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        st.newPost = false;
        eq([rpcs('post_create').length - pc0, told[0], /글을 올렸어요/.test(told[1]), told[2], again], [1, true, true, 'community', ['', '']],
          '🔴 (S7 · R3 검토) 올리는 중에 X 로 닫아도 올라간 글은 마무리 — 알림 「글을 올렸어요」 · 쓰던 글을 지운다(다시 열면 빈 칸)', told);
      }
      {
        /* (S7) 쓰기 알약을 빨리 두 번 눌러도(게시판 표를 받는 동안) 쓰기 화면은 하나 — X 한 번에 목록으로(기다리는 동안 잠근다) */
        await cp.evaluate(() => { cm.boards = null; const f = document.getElementById('sc-fab'); f.click(); f.click(); });
        await cp.waitForTimeout(900);
        const depth = await cp.evaluate(() => [currentScreen, sc.nav.length]);
        await cp.click('#screen-cwrite .sub-back');
        await cp.waitForTimeout(500);
        eq([depth, await cp.evaluate(() => currentScreen)], [['cwrite', 1], 'community'], '🔴 (S7 · R3 검토) 쓰기 알약 두 번 누름 — 쓰기 화면은 하나(X 한 번에 목록)');
        if (await cp.evaluate(() => currentScreen !== 'community')) { await cp.click('#screen-cwrite .sub-back').catch(() => {}); await cp.waitForTimeout(500); }   // 깨졌으면 아래 검사가 이어지게
      }
      {
        /* (W07) 닉네임 바꾸기에서 모자라 「토큰 받는 법」에 다녀와도 친 닉네임·학과는 그대로(쓰던 칸) */
        st.free = 1;
        await cp.evaluate(() => scLoadWallet());
        await cp.click('#sc-purse');
        await cp.waitForTimeout(500);
        await cp.click('#detail-sheet .sc-who [data-sc="edit-me"]');
        await cp.waitForTimeout(300);
        await cp.fill('#sc-nick', '새이름이');
        await cp.fill('#sc-dept', '경영학과');
        const nshort = await cp.evaluate(() => !!document.querySelector('#detail-sheet .sc-short [data-sc="short-earn"]'));
        if (nshort) await cp.click('#detail-sheet [data-sc="short-earn"]');
        await cp.waitForTimeout(500);
        if (await cp.$('#detail-sheet.show [data-sc="back"]')) await cp.click('#detail-sheet [data-sc="back"]');
        await cp.waitForTimeout(400);
        const typed = await cp.evaluate(() => [(document.getElementById('sc-nick') || {}).value, (document.getElementById('sc-dept') || {}).value]);
        await cp.evaluate(() => { closeSheet(); scDraftClear('sc:prof:'); });
        st.free = 30;
        await cp.evaluate(() => scLoadWallet());
        await cp.waitForTimeout(400);
        eq([nshort, typed], [true, ['새이름이', '경영학과']], '🔴 (W07 · R3 검토) 닉네임 바꾸기 — 모자라 「토큰 받는 법」에 다녀와도 친 닉네임·학과가 그대로');
      }
      {
        /* (BD-12) 지갑 전체에서 당겨서 새로고침이 한 번 못 받아도 알던 지갑을 버리지 않는다 — 잔액 그대로 · 머리줄 토큰 알약 그대로(전에는 먼저 비워 화면이 오류 한 줄 · 알약이 숨었다) */
        await cp.click('#sc-purse');
        await cp.waitForTimeout(500);
        await cp.click('#detail-sheet [data-sc="wallet-all"]');
        await cp.waitForTimeout(900);
        st.fail = 'wallet_me'; st.failMsg = 'boom';
        await cp.evaluate(async () => {
          appScrollTo(0);
          const send = (type, y) => { const t = new Touch({ identifier: 1, target: document.body, clientX: 195, clientY: y });
            document.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true })); };
          send('touchstart', 140); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 260); await new Promise((r) => setTimeout(r, 30));
          send('touchmove', 380); await new Promise((r) => setTimeout(r, 30));
          send('touchend', 380);
        });
        await cp.waitForTimeout(1500);
        const kept = await cp.evaluate(() => [!!sc.wallet, !!document.querySelector('#cwallet-body .sc-balance'), !document.getElementById('sc-purse').hidden]);
        const asked = st.fail === null;
        st.fail = null; st.failMsg = null;
        await cp.click('#screen-cwallet .sub-back');
        await cp.waitForTimeout(600);
        await cp.evaluate(() => closeSheet());   // 지갑 전체로 가던 지갑 시트가 다시 떠 있다 — 내린다
        await cp.waitForTimeout(400);
        eq([asked, kept], [true, [true, true, true]], '🔴 (BD-12 · R3 검토) 지갑 전체에서 당겨 새로고침이 못 받아도 잔액 화면·머리줄 토큰 알약 그대로(알던 지갑을 먼저 비우지 않는다)');
      }
      {
        /* (S7) 로그아웃하면 쓰기 알약도 숨는다 — 로그인 문턱 위에 지난 계정의 알약이 떠 있지 않다(🔴 이 컨텍스트의 마지막 검사 — 로그아웃한다) */
        await cp.waitForTimeout(2700);
        const before = await cp.evaluate(() => { const f = document.getElementById('sc-fab'); return !f.hidden && getComputedStyle(f).display !== 'none'; });
        await cp.evaluate(() => { authClear(); showScreen('home'); });
        await cp.waitForTimeout(300);
        await cp.click('.nav-item[data-nav="community"]');
        await cp.waitForTimeout(700);
        const after = await cp.evaluate(() => { const f = document.getElementById('sc-fab'); return [!!document.querySelector('#community-body [data-sc="login"]'), f.hidden, getComputedStyle(f).display]; });
        eq([before, after], [true, [true, true, 'none']], '🔴 (S7 · R3 검토) 로그아웃한 뒤 커뮤니티 — 로그인 문턱만 · 쓰기 알약은 없다(눌러도 아무 일 없는 단추가 남지 않는다)');
      }
      await cctx.close();
    }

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
      await np.waitForTimeout(3000);
      await np.click('.nav-item[data-nav="home"]');
      await np.waitForTimeout(400);
      await np.click('.nav-item[data-nav="community"]');
      await np.waitForTimeout(1200);
      const again = await np.evaluate(() => document.getElementById('toast').classList.contains('show'));
      eq([boot, first, seen0, toast0, lit, t1, again],
        [0, [[], false, null], [1, 'waiting'], false, [['board', 'team'], true, '게시판, 새 소식'], ['「영상 편집 팀」 팀에 합류했어요 · 새 소식 1개 더', '보기'], false],
        '🔴 (S12) 부팅 때 새 소식 요청 0 · 처음 켠 기기는 점 0(지금 것을 본 것으로 장부에 적는다) · 남이 한 일(합류 · 새 댓글) → 그 분야 탭 점(낭독기 「게시판, 새 소식」) + 아래 탭 점 · 다시 열면 알림 하나(가장 중요한 것 + 「새 소식 n개 더」 · 「보기」) · 같은 소식은 다시 안 알린다');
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

    console.log('\n화면 오류');
    eq(errors, [], '화면 오류·보안 설정(CSP) 위반이 없다');
  } catch (e) {
    ok(false, '검사가 중간에 멈췄다: ' + (e && e.message || e));
  } finally {
    await browser.close();
    fake.close(); onSrv.close(); offSrv.close();
    dropAppCopies();
  }
  console.log(fail ? `\n❌ 실패 ${fail}건\n` : '\n✅ 커뮤니티 화면 검증 전부 통과\n');
  process.exit(fail ? 1 : 0);
})();

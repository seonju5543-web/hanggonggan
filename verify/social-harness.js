/* 커뮤니티 화면 검사 — 공용 준비  (2026-12-23 · verify-social.js 를 나누며 떼어 냄)
   ─────────────────────────────────────────────────────────────────────
   왜 나눴나: 화면 검사 워크플로(verify-ui.yml)는 드라이버 하나를 300초에 끊는다. 한 파일이던 verify-social.js 가 재설계 R4 까지
   257개 검사 · 부하 없이 419초(400a07be4 실측)가 되어 GitHub 에서 늘 끊길 판이었다 — 검사를 하나도 빼거나 무르게 하지 않고
   분야별 여덟 파일로 나눴다(다음 단계가 자랄 분야마다 제 파일) · 재설계 R10 에서 아홉째(P1 서버 연결)를 더했다.

     verify-social.js          [1]~[3] 문·학교 확인 · [9] 「신청 준비」 앞의 문 · [9-1] 결제·본인확인 복귀 · [11] 키보드 · [12] 처음 여는 탭
     verify-social-board.js    [4] 게시판        (재설계 R4 · BD — R4 검토도 여기)
     verify-social-team.js     [5] 팀 모집       (R5 · RC)
     verify-social-gating.js   [6] 과팅 · 학팅   (R7 · GT)
     verify-social-chat.js     [7] 대화방        (R6 · CH)
     verify-social-wallet.js   [8] 지갑          (R8 · W)
     verify-social-parts.js    [13] 공용 부품    (쓰기 알약 · 메뉴·신고 · 값 표시·모자람 · 두 번 누르기·확인 · 당겨서 새로고침 · 대화 상자 · 빈 꼴)
     verify-social-news.js     [14] 새 소식
     verify-social-p1.js       [15] P1 서버 연결 (재설계 R10 — 0014 P1 몫을 화면에 이은 것: 팀 자리·진행·믿을 만한가·고치기·다시 열기 · 대화 알림 끄기·지우기·읽음·시스템 줄·약속 ·
                               과팅 답 기한·피하기·부르기 링크 · 지갑 다시 생기는 때·초대 코드·환불 요청 — 분야 파일이 150초 가까워 따로)
     verify-social-edge.js     [16] 최악 자료 · 마무리 다듬기 (재설계 R11 — 320px 최악 자료(verify/social-worst.js)로 넘침·맨 숫자 · 시트 대상 줄 · 사진 고르기 칸 ·
                               말 고르기 신고 건너뛰기 · 알림 단추 Tab · 표식 서체 · 모자람 줄 다시 생기는 때 · 읽음 낭독 · 알림 꺼 둔 사이 새 말 · 과팅 낱말)
     — 파일마다 끝에 [10] 🔴 보낸 것 전부(장학금 프로필이 어느 요청에도 없다 · 표에 직접 쓰지 않는다 · 내 토큰)와 「화면 오류」를
       **그 파일이 보낸 요청 · 그 파일의 화면**으로 잰다(runSocial). 한 파일이던 때는 [9-1] 까지의 요청만 셌다 — 나누며 [11]~[14] 까지 넓혔다.

   여기 있는 것(나눈 파일은 베끼지 말고 이것을 부른다 — 베끼면 가짜 서버가 파일마다 갈라진다):
     가짜 Supabase·커뮤니티 서버(startFake · VIEWS · RPC · st · received · social() · rpcs · lastRpc · boardsReq) · 본보기 글(POST11 …) ·
     앱 사본(makeAppCopy — 끝·process 'exit' 에서 지운다 · APP_COPIES · dropAppCopies) · serve · 브라우저 손잡이(newPage · settle · shot · tab · sheetText) ·
     ok/eq 셈 · 상수(UID · TOKEN · SEED · HOSTILE · RRN …) · [10] 셈(sentChecks) · 앞 절이 서버에 남긴 것(FILL) · 한 파일을 돌리는 틀(runSocial).

   🔴 새 검사는 그 분야 파일에 더한다. 한 파일이 부하 없이 150초를 넘으면 다시 나눈다(300초 시한의 절반 — 다음 단계가 자랄 여유) ·
      새 파일은 verify-ui.yml 드라이버 목록에도(test-collector 「커뮤니티」 절이 이 모듈을 부르는 파일이 전부 목록에 있는지 잰다).
   실행: 파일마다 CHROME_PATH=... node verify/verify-social-<분야>.js     (돈 0원 · 인터넷 불필요 · 스스로 서버를 띄운다)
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
/* (재설계 R6 · 대화) moreRooms: 방 43(말 120개 · 안 읽은 말 30 · 자동 매칭) · 44(닫힌 팀 방)를 더한다 · roomBlocked: { 방: [자리] } — room_block 이 적는다 ·
   left: { 방: true } — room_leave · more43: 43 에 새로 온 남의 말 수 · sentIn: { 방: [내가 보낸 말] }(41 은 st.sent 그대로) */
st.moreRooms = false; st.roomBlocked = {}; st.left = {}; st.more43 = 0; st.sentIn = {}; st.noMembers = false;   // noMembers: 방 사람 창이 빈다(이 방 사람이 아니다 — 「볼 수 없는 대화방」)
/* (재설계 R7 · 과팅) gt61: 글 61 과 나 사이를 바꾼다({ my_status · my_side · my_seat · my_invited · host_joined · guest_joined · expires_at · status · room_id } — 서버 함수가 적는다 ·
   신청 79 · 물림 · 초대 받기) · gtMany: 목록에 글을 이만큼 더(「더 보기」 — id=lt · limit 을 진짜 서버처럼 따른다) · gtInvited: 부른 닉네임 · gtClosed: 닫은 글 */
st.gt61 = null; st.gtMany = 0; st.gtInvited = []; st.gtClosed = []; st.gtNone = false; st.gtMatched = false;   // gtNone: 열린 글 0(빈 꼴) · gtMatched: 「내 과팅」에 성사된 글 66(방 42 · 새 소식)
/* (재설계 R8 · 지갑) wallet: wallet_me 를 덮는 칸({ held · held_tokens · claims_pending · paid · packs · earn(규칙 더하기) · used/done(규칙 → 값) }) ·
   holds: 맡긴 값 표(ticket_holds — 진짜 표처럼 status · free_week · id=in 을 따른다 · 없으면 빈 표) · claims: 올린 인증·제보(earn_claims) */
st.wallet = {}; st.holds = []; st.claims = [];
/* (재설계 R9a · 게시판 P1) findSet: 찾기 글 18~20 을 목록 사본에 더한다(or=(title.ilike…,body.ilike…) 를 진짜 PostgREST 처럼 풀어 거른다 — 문법이 깨지면 400) ·
   hot: 글 화면 아래 같은 게시판 인기 글 후보(id=neq · board_id=eq · limit 를 따른다 — 없으면 빈 목록) · cmCount: 글 번호 → 댓글 수(따라가는 글의 새 댓글) ·
   hotMix: 인기 목록에 질문게시판·전체 대학 글을 섞는다(board_id=not.in.(…) 을 따른다 — 「인기에서 빼기」) */
st.findSet = false; st.hot = null; st.cmCount = {}; st.hotMix = false;
/* (재설계 R9a · 팀 모집 P1) tmFilterSet: 모집 글 37·38 을 더하고 roles=ov · school=eq · status=eq · order=expires_at.asc · or=(…ilike…) 를 진짜 PostgREST 처럼 따른다(RC-11 — 문법이 깨지면 400) ·
   cards: 「팀 구해요」 카드 목록(RC-15 — 없으면 빈 목록) · myOpen: 내 열린 모집 글(영입 제안 시트의 「제안할 팀」 — 없으면 0) ·
   scoutCompose: team_post_create 가 내 열린 글 40 을 myOpen 에 더한다(제안 시트 → 모집 글 쓰기 → 돌아오면 새 글) */
st.tmFilterSet = false; st.cards = null; st.myOpen = null; st.scoutCompose = false;
/* (재설계 R9a · 대화 P1) alone: 방 45(상대가 나가 나만 남은 방 — 「대화 상대 없음」) · roomFirst: 방 46(내 말이 하나도 없는 첫 매칭 방 — 「차단 · 신고」 막대 · 2인 · 남의 말 셋) ·
   manyRooms: 목록에 방을 이만큼 더(번호 500 부터 · 모두 팀 방 — 「방 다섯 이상이면 칩」) · fail 은 delay 를 따른다(늦게 실패하는 보내기 — 덮인 사이 실패) */
st.alone = false; st.roomFirst = false; st.manyRooms = 0;
/* (재설계 R9b · 과팅 P1) gtFilterSet: 걸러 보기 글 일곱(51~57 — 과팅·학팅 · 2:2·3:3·4:4 · 평일·주말·협의)을 목록에 더한다(GPOST61 과 함께 여덟 — 칩이 선다 · mode=eq · size=eq/gte · when_pref=in · status=eq · id=neq 를 진짜 창처럼 따른다) ·
   gtOpened: 자리 71(다온)이 열린 프로필(사진 · 소개 — 값을 낸 뒤 · 남의 사진 표식 GT-14) · gtSimilarNone: 비슷한 글 물음(mode=eq & size=eq & id=neq)이 빈 목록 */
st.gtFilterSet = false; st.gtOpened = false; st.gtSimilarNone = false;
/* (재설계 R9b · 지갑 P1) noLedgerBase: 장부의 첫 줄(학교 확인 +30)을 뺀다(받은 내역이 없는 칩 · 섞임 차례를 재는 데) */
st.noLedgerBase = false;
/* (재설계 R10 · P1 서버) t31: 글 31 에 덮을 칸({ mode · area · seats · author_wins · reply_hours · apply_n · seen_n · status · joined · need … }) ·
   muted: { 방: true } — room_mute 가 적는다 · delMsg: { 말 번호: true } — room_message_delete 가 적는다(창은 본문을 비우고 deleted) ·
   plans: { 방: [약속 줄] } — room_plan_set 이 앞 약속을 닫고 새 줄(set_no 는 내 자리 · mine) · roomCreated: { 방: 시각 } — rooms_v.created_at ·
   members: { 방: [줄] } — 방 사람을 통째로 바꾼다(읽음 「1」 · 들어옴·나감 줄) · joinPeek: 부르기 코드 → { post, side } · orders: 산 것(token_orders) ·
   invited: 받은 초대 코드(invite_use_code) · weekReset: wallet_me.week_resets_at(없으면 다음 한국 월요일 0시) */
st.t31 = null; st.muted = {}; st.delMsg = {}; st.plans = {}; st.roomCreated = {}; st.members = {}; st.joinPeek = {}; st.orders = []; st.invited = []; st.weekReset = null;
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
/* (R10 · W12) 다음 한국 월요일 0시(서버 wallet_me.week_resets_at 과 같은 셈 — 한국 시각으로 옮겨 그 주 월요일 + 7일) */
const nextKstMonday = () => {
  const k = new Date(Date.now() + 9 * 3600000);
  const day = (k.getUTCDay() + 6) % 7;   // 월요일 0
  const mon = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - day + 7) - 9 * 3600000;
  return new Date(mon).toISOString();
};
const inH = (h) => new Date(Date.now() + h * 3600000).toISOString();   // 앞으로 h 시간 — 답 기한 · 모집 마감(재설계 R5)
/* 앞으로 n 날의 낮 12시(이 기기 시각) — D-day 가 자정 언저리에 돌려도 「D-n」 그대로다 */
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(12, 0, 0, 0); return d.toISOString(); };
/* 모집 글 31(남의 글 · 공고 act-1 에 붙음 · 역할 디자인 · 값 3 · 닷새 뒤 마감) — 부를 때마다 만든다(내 상태는 st.applied 를 따른다) */
const TEAM31 = () => Object.assign({ id: 31, nickname: '나래', school: '한국대학교', activity_id: 'act-1', activity_title: '표본 공모전', title: `디자이너 구해요 ${HOSTILE}`, body: st.teamBody || '기획 둘이 있어요',
  roles: ['디자인'], need: 2, joined: 0, same_school: false, price: 3, status: 'open', created_at: now, expires_at: inDays(5), mine: false,
  my_offer: st.applied ? (st.applied.status || 'waiting') : (st.my31 || null), room_id: null, waiting: 0,
  mode: null, area: null, seats: [], author_wins: 0, reply_hours: null, apply_n: null, seen_n: null }, st.t31 || {});
/* (재설계 R9a · RC-11) 찾기·거르기 글 — 37 같은 학교(한국외국어대학교) · 디자인·개발 · 이틀 뒤 마감 · 공고 「창업 공모전」 / 38 다른 학교 · 영상 · 아흐레 뒤 */
const TM_FIND_POSTS = () => [
  { id: 37, nickname: '다온', school: '한국외국어대학교', activity_id: 'act-2', activity_title: '창업 공모전', title: '디자인 개발 함께해요', body: '파이썬 쓰는 분', roles: ['디자인', '개발'], need: 2, joined: 0, same_school: false,
    price: 2, status: 'open', created_at: ago(30), expires_at: inDays(2), mine: false, my_offer: null, room_id: null, waiting: 0 },
  { id: 38, nickname: '소이', school: '서울대학교', activity_id: null, activity_title: null, title: '영상 편집자 구해요', body: '프리미어 다뤄요', roles: ['영상'], need: 1, joined: 0, same_school: false,
    price: 0, status: 'open', created_at: ago(20), expires_at: inDays(9), mine: false, my_offer: null, room_id: null, waiting: 0 }];
/* (재설계 R9a · RC-15) 내 열린 모집 글(영입 제안 시트의 「제안할 팀」) */
const MY_OPEN = (id, title, roles) => ({ id, nickname: '가람', school: '한국외국어대학교', activity_id: null, activity_title: null, title, body: '함께해요', roles: roles || ['개발'], need: 2, joined: 0, same_school: false,
  price: 0, status: 'open', created_at: now, expires_at: inDays(7), mine: true, my_offer: null, room_id: null, waiting: 0 });
/* (재설계 R7 · 과팅) 글 61 — 남의 3:3 학팅(주선 2/3 · 상대 0/3 · 값 4 · 이틀 뒤 닫힘) · 나와의 사이는 st.gt61 이 바꾼다(서버 함수가 적는다) */
const GPOST61 = () => Object.assign({ id: 61, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요', price: 4, status: 'open',
  created_at: now, expires_at: inDays(2), mine: false, host_joined: 2, guest_joined: 0, my_status: null, my_side: null, my_seat: null, room_id: null, waiting: 0, my_invited: false }, st.gt61 || {});
/* 자리 — 주선 팀에 앉은 둘(다온 · 유나 — 값을 내기 전이라 소개·사진은 없다) · 내 자리(신청함 · 초대받음 · 앉음일 때만 창이 준다 — 거절·물림은 창에 있어도 앱이 칸으로 안 그린다) */
const SEATS61 = () => {
  const g = st.gt61 || {};
  const me = g.my_status ? [{ id: 79, side: g.my_side || 'guest', status: g.my_status, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: true, opened: true, intro: '영화 좋아해요', tags: ['영화'], photo_path: null, has_photo: false, photo_id: 1 }] : [];
  return [st.gtOpened ? { id: 71, side: 'host', status: 'joined', nickname: '다온', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: true, intro: '보드게임 좋아해요', tags: ['보드게임'], photo_path: 'gating/22222222-3333-4444-8555-666666666666/1.jpg', has_photo: true, photo_id: 7 }
    : { id: 71, side: 'host', status: 'joined', nickname: '다온', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: true, photo_id: 7 },
    { id: 72, side: 'host', status: 'joined', nickname: '유나', school: '서울대학교', dept: '경제학부', class_year: 24, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 8 }, ...me];
};
/* 방 42 의 원래 글 — 성사된 3:3 학팅(앉은 사람에게 보인다 · R6) */
const GPOST66 = () => ({ id: 66, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요', price: 4, status: 'matched',
  created_at: now, expires_at: inDays(10), mine: false, host_joined: 3, guest_joined: 3, my_status: 'joined', my_side: 'guest', my_seat: 77, room_id: 42, waiting: 0, my_invited: false });
/* 「더 보기」를 재는 채움 글(번호가 클수록 새 글) */
const fillerGPost = (id) => ({ id, nickname: '채움', school: '고려대학교', dept: '미디어학부', gender: '여', mode: 'gwating', size: 2, open_mates: false, when_pref: 'any', area: '', body: `채움 과팅 ${id}`, price: 0, status: 'open',
  created_at: now, expires_at: inDays(10), mine: false, host_joined: 1, guest_joined: 0, my_status: null, my_side: null, my_seat: null, room_id: null, waiting: 0, my_invited: false });
/* (재설계 R9b · GT-15 · GT-17) 걸러 보기 글 일곱 — 51 과팅 2:2 평일 · 52 학팅 2:2 주말 낮 · 53 학팅 3:3 주말 저녁 · 54 학팅 3:3 협의 · 55 과팅 4:4 평일 · 56 학팅 3:3 주말 저녁 · 57 학팅 3:3 평일
   (61 과 같은 학팅 3:3 이 넷 — 「비슷한 글」은 셋까지) */
const GT_FILTER_POSTS = () => [[51, 'gwating', 2, 'weekday_eve'], [52, 'hakting', 2, 'weekend_day'], [53, 'hakting', 3, 'weekend_eve'], [54, 'hakting', 3, 'any'], [55, 'gwating', 4, 'weekday_eve'], [56, 'hakting', 3, 'weekend_eve'], [57, 'hakting', 3, 'weekday_eve']]
  .map(([id, mode, size, when]) => Object.assign(fillerGPost(id), { mode, size, when_pref: when, body: `걸러 보기 글 ${id}`, nickname: '거름', school: '연세대학교', dept: '경영학과', area: id % 2 ? '신촌' : '' }));
const social = () => received.filter((r) => /^\/rest\/v1\/(rpc\/|[a-z_]+_v\b|token_ledger|unlocks|member_badges|token_orders|ticket_holds|earn_claims)|^\/worker\/|^\/storage\//.test(r.path));
const rpcs = (fn) => received.filter((r) => r.path === '/rest/v1/rpc/' + fn);
const lastRpc = (fn) => rpcs(fn).pop();
const boardsReq = () => received.filter((r) => r.path === '/rest/v1/cm_boards_v').length;   // 게시판 표를 몇 번 받으러 갔나(못 받음을 굳히지 않는지 — R1 검토)
const now = new Date().toISOString();
/* 학교 메일 확인을 마친 사람(닉네임 전) — /worker/verify/check 가 서버에 남기는 꼴(나눈 파일의 FILL.verified 도 이것을 쓴다 · 2026-12-23) */
const memberAfterMail = () => ({ nickname: null, school: '한국외국어대학교', dept: null, via: 'mail', verified_at: now, verify_until: '2027-03-31', expired: false, adult: false, suspended: false });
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
/* (재설계 R6 · 대화) 그날의 시각 — dOff 날 뒤의 hh:mm(이 기기 시각 · 날짜 알약이 자정 언저리에 돌려도 「어제 · 오늘」 둘로 갈린다) */
const dayAt = (dOff, hh, mm, ss) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + dOff); d.setHours(hh, mm, ss || 0, 0); return d.toISOString(); };
const memberRow = (no, nickname, school, side, me) => ({ no, nickname, school, side: side || null, me: !!me, gone: false, last_read_id: 0, joined_at: ago(60 * 24 * 3), left_at: null, blocked_by_me: false });
const ROOM_MEMBERS = {
  41: [memberRow(1, '나래', '한국대학교'), memberRow(2, '가람', '한국외국어대학교', null, true)],
  42: [memberRow(1, '다온', '서울대학교', 'host'), memberRow(2, '유나', '서울대학교', 'host'), memberRow(3, '소이', '서울대학교', 'host'),
    memberRow(4, '가람', '한국외국어대학교', 'guest', true), memberRow(5, '나무', '한국외국어대학교', 'guest'), memberRow(6, '바다', '한국외국어대학교', 'guest')],
  43: [memberRow(1, '하늘', '고려대학교'), memberRow(2, '가람', '한국외국어대학교', null, true)],
  44: [memberRow(1, '보람', '경희대학교'), memberRow(2, '가람', '한국외국어대학교', null, true), Object.assign(memberRow(3, '서진', '경희대학교'), { gone: true, left_at: ago(60 * 24 * 12) })],
  45: [Object.assign(memberRow(1, '나래', '한국대학교'), { gone: true, left_at: ago(60) }), memberRow(2, '가람', '한국외국어대학교', null, true)],
  46: [memberRow(1, '이든', '연세대학교'), memberRow(2, '가람', '한국외국어대학교', null, true)],
};
const msgRow = (id, sender_no, body, created_at, mine) => ({ id, sender_no, body, created_at, mine: !!mine });
/* (R10 · CH-08) 방이 생긴 때(rooms_v.created_at) — 진짜 방처럼 첫 말 바로 앞(1분 전) · 말이 없으면 사흘 전. 방 첫 줄(「팀 지원이 수락됐어요」)은 처음 말까지 받은 방에만 선다 ·
   날짜가 다른 때를 재려면 st.roomCreated 로 정한다(새 검사가 쓴다) */
const roomBorn = (room) => { const first = ROOM_MSGS(room).reduce((a, m) => Math.min(a, Date.parse(m.created_at) || Infinity), Infinity);
  return Number.isFinite(first) ? new Date(first - 60000).toISOString() : ago(60 * 24 * 3); };
/* 방마다 말 — 41 팀 방 · 42 학팅 방(연락처 말이 셋: 다온이 이어서 둘 · 유나 하나 · 내 말 하나 — 받는 쪽 경고 CH-06) · 43 말 120개(어제 60 · 오늘 60 — 안 읽은 말 30 · st.more43 만큼 새 말) · 44 닫힌 방 */
const ROOM_MSGS = (room) => {
  let all = [];
  if (room === 41) {
    all = [msgRow(50, 1, '계세요?', now), msgRow(51, 1, `안녕하세요 ${HOSTILE}`, now)];
    if (st.sent) all.push(msgRow(52, 2, st.sent, now, true));
  } else if (room === 42) {
    all = [msgRow(60, 1, '반가워요', ago(30)), msgRow(61, 1, '카톡 아이디 알려 드릴게요', ago(29)), msgRow(62, 1, '010-2222-3333 로 연락 주세요', ago(28)),
      msgRow(63, 2, '인스타 하세요?', ago(27)), msgRow(64, 4, '카톡은 나중에요', ago(25), true)];
  } else if (room === 43) {
    for (let i = 0; i < 120; i++) {
      const today = i >= 60, k = i % 60;
      const mine = i === 116 || (i < 116 && k % 4 === 3);   // 끝의 남의 말 셋(1118~1120) 바로 앞이 내 말(1117)
      all.push(msgRow(1001 + i, mine ? 2 : 1, `${today ? '오늘' : '어제'} 말 ${k + 1}`, dayAt(today ? 0 : -1, 12, k), mine));
    }
    for (let j = 0; j < (st.more43 || 0); j++) all.push(msgRow(1121 + j, 1, `새로 온 말 ${j + 1}`, dayAt(0, 13, j), false));
  } else if (room === 44) {
    all = [msgRow(70, 1, '수고하셨어요', ago(60 * 24 * 40)), msgRow(71, 2, '다음에 또 봬요', ago(60 * 24 * 40), true)];
  } else if (room === 45) {
    all = [msgRow(80, 2, '오늘 회의 몇 시예요?', ago(90), true), msgRow(81, 1, '저는 빠질게요', ago(61))];
  } else if (room === 46) {
    all = [msgRow(90, 1, '안녕하세요 반가워요', ago(6)), msgRow(91, 1, '언제 시간 되세요?', ago(5)), msgRow(92, 1, '주말도 괜찮아요', ago(4)), msgRow(93, 1, '답 기다릴게요', ago(3))];
  }
  (st.sentIn[room] || []).forEach((body, i) => all.push(msgRow(3000 + i, room === 42 ? 4 : 2, body, now, true)));
  return all;
};
/* 추천은 진짜 서버처럼 남는다 — 글을 다시 받아도 누른 추천이 그대로(목록의 그 줄을 고치는지 재는 데) */
const voted = (p) => (p && st.votes[p.id] ? Object.assign({}, p, { like_count: p.like_count + 1, liked: true }) : p);
/* (재설계 R9a · BD-08) 찾기 글 — 18 자유게시판 · 19 전체 대학(본문에만 「국가장학금」) · 20 질문게시판(「AMP」 · 본문 「amp &amp;」 — 굵게 감쌀 때 &amp; 안을 감싸면 태그가 깨진다) */
const FIND_POSTS = [
  Object.assign(fillerPost(18), { title: '국가장학금 2차 언제 나오나요', body: '작년엔 3월이었어요', preview: '작년엔 3월이었어요', created_at: ago(30) }),
  Object.assign(fillerPost(19), { board_id: 4, board_slug: 'all', board_name: '전체 대학', title: '장학금 면접 후기', body: '국가장학금 말고 교외 장학금 이야기', preview: '국가장학금 말고 교외 장학금 이야기', created_at: ago(20) }),
  Object.assign(fillerPost(20), { board_id: 2, board_slug: 'qna', board_name: '질문게시판', title: 'AMP 신청 방법', body: 'amp &amp; 기호가 들어간 글', preview: 'amp &amp; 기호가 들어간 글', created_at: ago(10) }),
];
/* (재설계 R9a · BD-13) 인기에 섞이는 다른 게시판 글 — 21 질문게시판 · 22 전체 대학 */
const HOT_MIX = [
  Object.assign(fillerPost(21), { board_id: 2, board_slug: 'qna', board_name: '질문게시판', title: '질문게시판 인기 글', like_count: 9 }),
  Object.assign(fillerPost(22), { board_id: 4, board_slug: 'all', board_name: '전체 대학', title: '전체 대학 인기 글', like_count: 7 }),
];
/* PostgREST 의 or=(…) 를 진짜처럼 푼다(R9a · BD-08 · RC-11) — 따옴표 안의 \" \\ 는 이스케이프 · 따옴표 밖의 쉼표는 조건을 가르고 괄호는 문법 오류(→ 400).
   🔴 앱이 보낸 날 글자(raw query)를 & 로 먼저 자른 뒤 값만 푼다 — 진짜 서버처럼(찾는 말에 & 가 있어도 다른 칸으로 새지 않는다) */
function pgOr(raw) {
  const part = String(raw || '').split('&').find((x) => x.startsWith('or='));
  if (!part) return null;
  let v;
  try { v = decodeURIComponent(part.slice(3)); } catch (e) { return { bad: true }; }
  if (!v.startsWith('(') || !v.endsWith(')')) return { bad: true };
  const inner = v.slice(1, -1), parts = [];
  let cur = '', quoted = false;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (quoted && c === '\\') { cur += c + (inner[i + 1] || ''); i++; continue; }
    if (c === '"') { quoted = !quoted; cur += c; continue; }
    if (!quoted && c === ',') { parts.push(cur); cur = ''; continue; }
    if (!quoted && (c === '(' || c === ')')) return { bad: true };
    cur += c;
  }
  if (quoted) return { bad: true };
  parts.push(cur);
  const conds = parts.map((x) => x.match(/^(title|body|activity_title)\.ilike\.(?:"((?:[^"\\]|\\.)*)"|([^",()]*))$/));
  if (conds.some((m) => !m)) return { bad: true };
  return { conds: conds.map((m) => ({ col: m[1], pat: m[2] != null ? m[2].replace(/\\(.)/g, '$1') : m[3] })) };
}
/* PostgREST 가 넘긴 ilike 값(따옴표를 푼 것)을 진짜 Postgres LIKE 처럼 맞춘다(R9 검토 ① · ⑥) — `*`(PostgREST 가 % 로 바꾼다)·`%` 는 아무 글자들 · `_` 는 아무 한 글자 ·
   `\x` 는 x 그대로(LIKE 기본 이스케이프) · 대소문자 무시. 전에는 값을 글자 그대로 포함하는지만 봐 앱이 `_` 를 그대로 보내도(「__」 → 두 글자 넘는 글 전부) 초록이었다 */
function pgLike(pat, text) {
  const s = String(pat || ''), lit = (ch) => ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let re = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) re += lit(s[++i]);
    else if (ch === '*' || ch === '%') re += '[\\s\\S]*';
    else if (ch === '_') re += '[\\s\\S]';
    else re += lit(ch);
  }
  return new RegExp('^' + re + '$', 'i').test(String(text || ''));
}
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
  cm_posts_v: (q, raw) => {
    const cnt = (p) => (p && st.cmCount && st.cmCount[p.id] != null ? Object.assign({}, p, { comment_count: st.cmCount[p.id] }) : p);   // (R9a) 따라가는 글의 새 댓글
    const one = (id) => cnt(voted(id === 11 ? (st.blockedPost ? null : POST11) : id === 12 ? MY_POST : id === 13 ? LOCKED_POST : id === 77 ? NEW_POST
      : id === 14 ? REF_POST() : id === 15 ? CMT_POST : id === 16 ? HIDDEN_POST : id === 17 ? QNA_POST
      : FIND_POSTS.find((p) => p.id === id) || HOT_MIX.find((p) => p.id === id) || (st.hot || []).find((p) => p.id === id)
      || (st.manyPosts && id > 100 && id <= 100 + st.manyPosts ? fillerPost(id) : null)));   // 차단한 사람의 글은 창이 안 준다
    /* (R9a · BD-08) 찾기 — or=(title.ilike."*말*",body.ilike."*말*") 를 진짜 PostgREST 처럼 푼다(따옴표 밖의 쉼표·괄호가 문법을 깨면 400) */
    const or = pgOr(raw);
    if (or && or.bad) return { __status: 400, body: { code: 'PGRST100', message: '"failed to parse logic tree"' } };
    if (or) {
      const board = Number((q.match(/(?:^|&)board_id=eq\.(\d+)/) || [])[1] || 0), lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
      const hit = (p) => or.conds.some((c) => pgLike(c.pat, p[c.col]));   // 진짜 LIKE 처럼(R9 검토 ①)
      const rows = [POST11, ...(st.findSet ? FIND_POSTS : [])].map(voted).map(cnt).filter((p) => p && (!board || p.board_id === board) && hit(p)).sort((a, b) => b.id - a.id);
      return lim ? rows.slice(0, lim) : rows;
    }
    /* (R9a · BD-16) 글 아래 같은 게시판 인기 글 — id=neq · board_id=eq · limit 를 따른다(st.hot 이 없으면 빈 목록 — 묶음이 안 선다) */
    const neq = Number((q.match(/(?:^|&)id=neq\.(\d+)/) || [])[1] || 0);
    if (neq) {
      const board = Number((q.match(/(?:^|&)board_id=eq\.(\d+)/) || [])[1] || 0), lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
      const rows = (st.hot || []).filter((p) => p.id !== neq && (!board || p.board_id === board)).sort((a, b) => b.like_count - a.like_count || b.id - a.id);
      return lim ? rows.slice(0, lim) : rows;
    }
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
    /* (R9a · BD-13) 인기에 여러 게시판 글이 섞인 판 — 게시판 칩(board_id=eq)은 그 게시판 글만 · 인기는 「인기에서 빼기」 한 게시판(board_id=not.in.(…))을 뺀다 */
    if (st.hotMix) {
      const eqB = Number((q.match(/(?:^|&)board_id=eq\.(\d+)/) || [])[1] || 0);
      const notIn = ((q.match(/(?:^|&)board_id=not\.in\.\(([\d,]+)\)/) || [])[1] || '').split(',').filter(Boolean).map(Number);
      return [POST11, ...HOT_MIX].map(voted).map(cnt).filter((p) => (!eqB || p.board_id === eqB) && !notIn.includes(p.board_id));
    }
    const list = (st.manyPosts ? [POST11, ...Array.from({ length: st.manyPosts }, (_, i) => fillerPost(101 + i))] : [POST11]).map(voted).map(cnt);
    return st.newPost && /(?:^|&)board_id=eq\.1(?:&|$)/.test(q) ? [NEW_POST, ...list] : list;   // 방금 올린 글은 그 게시판 맨 위(끌어올린 순)
  },
  cm_comments_v: (q) => {
    if (/(?:^|&)mine=is\.true(?:&|$)/.test(q)) return [{ post_id: 11 }, { post_id: 13 }, { post_id: 11 }];   // 댓글 단 글(BD-02) — 내 댓글이 달린 글 번호(같은 글에 둘 단 것은 한 번으로)
    if (/post_id=eq\.15\b/.test(q)) return CMT15;
    if (/post_id=eq\.17\b/.test(q)) return [cmt(48, 17, null, 'open', '정정 첫날에 들어가세요', '익명1')];   // 남의 답 하나 — 질문 글 고치기 잠금(BD-15)
    return /post_id=eq\.11\b/.test(q) ? [{ id: 21, post_id: 11, parent_id: null, body: `댓글 ${HOSTILE}`, name: '익명1', by_author: false, status: 'open', created_at: now, mine: false, accepted: false }] : [];
  },
  cm_ref_counts_v: () => [],
  /* (재설계 R5) 진짜 창처럼 묻는 꼴을 따른다 — 번호 하나(id=eq. · 모집 글 화면) · 내 글(mine=is.true · 「내 모집」) · 그 밖은 목록(공고로 묻는 것도 31 을 준다).
     st.teamExtra — 더할 글(내 글 · 닫힌 글 …) · 내 글의 waiting 은 지금 신청 목록에서 센다(받기·거절 뒤 그 줄이 고쳐지는지 재는 데) · st.teamBody — 31 의 본문(긴 본문) ·
     st.applied — 31 에 지원했다(team_apply · 내 상태 waiting · 신청 목록에 보낸 지원 82) */
  team_posts_v: (q, raw) => {
    if (st.noTeams) return [];
    const offers = VIEWS.team_offers_v();
    const all = [TEAM31(), ...(st.teamExtra || []), ...(st.tmFilterSet ? TM_FIND_POSTS() : []), ...(st.myOpen || [])]
      .map((p) => (p.mine ? Object.assign({}, p, { waiting: offers.filter((o) => o.post_id === p.id && o.incoming && o.kind === 'apply' && o.status === 'waiting').length }) : p));
    /* (R9a · RC-11) 찾기·거르기 — 하나라도 있으면 진짜 서버처럼 거르고 차례를 맞춘다(없으면 옛 꼴 그대로) */
    const or = pgOr(raw);
    if (or && or.bad) return { __status: 400, body: { code: 'PGRST100', message: '"failed to parse logic tree"' } };
    const ov = (q.match(/(?:^|&)roles=ov\.\{([^}]*)\}/) || [])[1], school = (q.match(/(?:^|&)school=eq\.([^&]*)/) || [])[1];
    const due = /(?:^|&)order=expires_at\.asc/.test(q), open = /(?:^|&)status=eq\.open(?:&|$)/.test(q);
    if (or || ov != null || school != null || due) {   // status=eq.open 만 있는 물음(공고 시트 줄)은 옛 꼴 그대로
      const want = ov != null ? ov.split(',').filter(Boolean) : null;
      const hit = (p) => !or || or.conds.some((c) => pgLike(c.pat, p[c.col]));   // 진짜 LIKE 처럼(R9 검토 ⑥)
      let rows = all.filter((p) => (!want || (p.roles || []).some((r) => want.includes(r))) && (school == null || p.school === school) && (!open || p.status === 'open') && hit(p));
      rows = due ? rows.sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at) || b.id - a.id) : rows.sort((a, b) => b.id - a.id);
      return rows;
    }
    const id = Number((q.match(/(?:^|&)id=eq\.(\d+)/) || [])[1] || 0);
    if (id) return all.filter((p) => p.id === id);
    const ins = (q.match(/(?:^|&)id=in\.\(([\d,]+)\)/) || [])[1];   // (R8) 지갑 내역이 보이는 줄의 글을 모아 한 번에 묻는다
    if (ins) return all.filter((p) => ins.split(',').map(Number).includes(p.id));
    if (/(?:^|&)mine=is\.true(?:&|$)/.test(q)) return all.filter((p) => p.mine);
    return all;
  },
  team_post_counts_v: () => [{ activity_id: 'act-1', posts: 2 }],
  team_cards_v: () => st.cards || [],
  /* 받은 지원 하나(답할 것 — 칩 줄 오른쪽 「내 모집 1」 · 재설계 R2) · (R5) 답 기한은 앞으로(지난 기한이면 답할 것이 아니다 — 서버가 곧 만료로 적는다) · 31 에 지원했으면 보낸 지원 82 */
  team_offers_v: () => [...(st.offers || [{ id: 81, kind: 'apply', post_id: 32, post_title: '기획자 구해요', activity_title: null, message: '디자인 가능해요', status: 'waiting', created_at: now, expires_at: inH(48),
    incoming: true, held_tokens: 0, held_free: false, other_nickname: '하람', other_school: '한국대학교', other_dept: null, other_roles: ['디자인'], other_skills: null, other_intro: null, other_wins: 0, role: '디자인', ended_by: null, reason: null, answered_at: null }]),
    ...(st.applied ? [{ id: 82, kind: 'apply', post_id: 31, post_title: `디자이너 구해요 ${HOSTILE}`, activity_title: '표본 공모전', message: st.applied.message, status: st.applied.status || 'waiting', created_at: now, expires_at: st.applied.expires || inH(70),
      incoming: false, held_tokens: 3, held_free: false, other_nickname: '나래', other_school: '한국대학교', other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0,
      role: st.applied.role, ended_by: st.applied.ended_by || null, reason: st.applied.reason || null, answered_at: null }] : [])],
  /* 읽으면(room_read) 진짜 서버처럼 안 읽은 수가 0 이 된다 · st.noRooms 면 방이 하나도 없다(대화 목록의 빈 꼴) · 나간 방(st.left)은 빠진다(창은 지금 있는 방만) */
  rooms_v: () => (st.noRooms ? [] : [{ id: 41, kind: 'team', ref_id: 31, title: '디자이너 구해요', people: 2, last_body: '안녕하세요', last_at: now, last_mine: false, unread: st.read41 ? 0 : 1, closed_at: null },
    { id: 42, kind: 'gating', ref_id: 66, title: '3:3 학팅', people: 6, last_body: '카톡은 나중에요', last_at: ago(25), last_mine: true, unread: 0, closed_at: null },   // 만나는 방 — 안전 세 줄은 이 방에만 뜬다 · 원래 글 66(성사)
    ...(st.moreRooms ? [{ id: 43, kind: 'gating_match', ref_id: null, title: '3:3 매칭', people: 2, last_body: '오늘 말 60', last_at: dayAt(0, 12, 59), last_mine: false, unread: st.read43 ? 0 : 30, closed_at: null },
      { id: 44, kind: 'team', ref_id: 34, title: '지난 공모전 팀', people: 3, last_body: '다음에 또 봬요', last_at: ago(60 * 24 * 40), last_mine: true, unread: 0, closed_at: ago(60 * 24 * 10) }] : []),
    ...(st.alone ? [{ id: 45, kind: 'team', ref_id: 31, title: '디자이너 구해요', people: 1, last_body: '저는 빠질게요', last_at: ago(61), last_mine: false, unread: 0, closed_at: null }] : []),
    ...(st.roomFirst ? [{ id: 46, kind: 'gating_match', ref_id: null, title: '2:2 매칭', people: 2, last_body: '답 기다릴게요', last_at: ago(3), last_mine: false, unread: 4, closed_at: null }] : []),
    ...Array.from({ length: st.manyRooms || 0 }, (_, i) => ({ id: 500 + i, kind: 'team', ref_id: 31, title: `모인 팀 ${i + 1}`, people: 2, last_body: '좋아요', last_at: ago(200 + i), last_mine: false, unread: 0, closed_at: null })),
  ].filter((r) => !st.left[r.id]).map((r) => { const lm = ROOM_MSGS(r.id).slice(-1)[0], del = !!(lm && st.delMsg[lm.id]);   // (R10 · CH-13) 마지막 말을 지웠으면 창이 본문을 비우고 last_deleted
    return Object.assign(r, { muted: !!st.muted[r.id], created_at: st.roomCreated[r.id] || roomBorn(r.id), last_deleted: del }, del ? { last_body: null, last_mine: !!lm.mine } : {}); })),
  /* (R6) 방마다 사람 — 0014 의 칸 넷(last_read_id · joined_at · left_at · blocked_by_me) · 막은 자리(st.roomBlocked)는 blocked_by_me */
  room_members_v: (q) => {
    const room = Number((q.match(/(?:^|&)room_id=eq\.(\d+)/) || [])[1] || 0);
    if (st.noMembers) return [];
    return (st.members[room] || ROOM_MEMBERS[room] || ROOM_MEMBERS[41]).map((m) => Object.assign({}, m, { blocked_by_me: (st.roomBlocked[room] || []).includes(m.no) }));
  },
  /* 진짜 서버처럼 묻는 꼴을 따른다(R6 · CH-05) — '이 번호보다 뒤의 말'(id=gt · 차례대로) · 최근 말부터(order=id.desc + limit) · 이전 말(id=lt).
     내가 보낸 말도 다음 확인 때 진짜 번호로 돌아온다(보낸 말이 두 번 보이던 결함을 잡는 자리) · 막은 사람의 말은 빠진다(0009 창) */
  room_messages_v: (q) => {
    const room = Number((q.match(/(?:^|&)room_id=eq\.(\d+)/) || [])[1] || 0);
    const gt = Number((q.match(/(?:^|&)id=gt\.(\d+)/) || [])[1] || 0), lt = Number((q.match(/(?:^|&)id=lt\.(\d+)/) || [])[1] || 0);
    const lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
    const blocked = st.roomBlocked[room] || [];
    const gte = Number((q.match(/(?:^|&)id=gte\.(\d+)/) || [])[1] || 0);
    /* (R10 · CH-13) 지운 말 — 창은 본문을 비우고 deleted · 받아 둔 말 가운데 지운 것만 묻는 꼴(deleted=is.true & id=gte) */
    let rows = ROOM_MSGS(room).map((m) => (st.delMsg[m.id] ? Object.assign({}, m, { body: null, deleted: true }) : Object.assign({ deleted: false }, m)))
      .filter((m) => m.id > gt && (!lt || m.id < lt) && (!gte || m.id >= gte) && (m.mine || !blocked.includes(m.sender_no)));
    if (/(?:^|&)deleted=is\.true(?:&|$)/.test(q)) rows = rows.filter((m) => m.deleted);
    rows.sort((a, b) => a.id - b.id);
    if (/(?:^|&)order=id\.desc(?:&|$)/.test(q)) rows = rows.reverse();
    return lim ? rows.slice(0, lim) : rows;
  },
  /* 「내 과팅」(재설계 R2)은 or=(mine.is.true,my_status.not.is.null) 로 묻는다 — 진짜 창처럼 내 글·내 자리만 준다.
     st.gtMine 이면 내 글(신청 2) · 초대받은 글이 하나씩 더 있다(「내 과팅 n」 셈을 재는 동안만 — R2 검토).
     (R7) 열린 글은 닫히는 날이 앞으로다(gtOpen — 지난 날이면 닫힌 글) · 61 은 이틀 뒤(D-2 · 7일 안 빨강) · id=lt · order · limit 을 따른다(「더 보기」) */
  gating_posts_v: (q) => {
    const want = (q.match(/(?:^|&)id=eq\.(\d+)/) || [])[1], lt = Number((q.match(/(?:^|&)id=lt\.(\d+)/) || [])[1] || 0);
    const lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
    let all = [
      ...(st.gtMine ? [
        { id: 64, nickname: '보라', school: '고려대학교', dept: '미디어학부', gender: '여', mode: 'hakting', size: 2, open_mates: false, when_pref: 'weekday_eve', area: '안암', body: '2:2 학팅 같이 해요', price: 2, status: 'open',
          created_at: now, expires_at: inDays(10), mine: false, host_joined: 2, guest_joined: 0, my_status: 'invited', my_side: 'guest', my_seat: 75, room_id: null, waiting: 0, my_invited: true },
        { id: 63, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 3, open_mates: false, when_pref: 'weekend_eve', area: '회기', body: '3:3 과팅 열어요', price: 3, status: 'open',
          created_at: now, expires_at: inDays(10), mine: true, host_joined: 1, guest_joined: 0, my_status: 'joined', my_side: 'host', my_seat: 76, room_id: null, waiting: 2, my_invited: false },
      ] : []),
      ...(st.gtNone ? [] : [GPOST61()]),
      ...(st.gtMatched && want !== '66' ? [GPOST66()] : []),
      ...Array.from({ length: st.gtMany || 0 }, (_, i) => fillerGPost(1000 - i)),
      ...(st.gtFilterSet ? GT_FILTER_POSTS() : []),
    ];
    /* (R3) 내가 연 2:2 — 상대 팀 한 자리만 남았고 신청이 둘(받으면 성사 · 확인 시트 S10 · GT-09) · (R6) 방 42 의 원래 글 66(성사) · (R7) 막 연 글 62 — 번호로만 */
    if (want === '65') all.push({ id: 65, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 2, open_mates: false, when_pref: 'any', area: '', body: '2:2 과팅', price: 2, status: 'open',
      created_at: now, expires_at: inDays(10), mine: true, host_joined: 2, guest_joined: 1, my_status: 'joined', my_side: 'host', my_seat: 90, room_id: null, waiting: 2, my_invited: false });
    if (want === '66') all.push(GPOST66());
    if (want === '62' && !st.gtClosed.includes(62)) all.push({ id: 62, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 3, open_mates: false, when_pref: 'any', area: '', body: '3:3 과팅 해요', price: 10, status: 'open',
      created_at: now, expires_at: inDays(14), mine: true, host_joined: 1, guest_joined: 0, my_status: 'joined', my_side: 'host', my_seat: 96, room_id: null, waiting: 0, my_invited: false });
    const ins = ((q.match(/(?:^|&)id=in\.\(([\d,]+)\)/) || [])[1] || '').split(',').filter(Boolean).map(Number);   // (R8) 지갑 내역의 과팅 글 이름
    /* (R9b · GT-15 · GT-17) 걸러 보기 · 비슷한 글 — mode=eq · size=eq/gte · when_pref=in.(…) · status=eq · id=neq 를 진짜 창처럼 */
    const mode = (q.match(/(?:^|&)mode=eq\.([a-z]+)/) || [])[1], sizeEq = Number((q.match(/(?:^|&)size=eq\.(\d+)/) || [])[1] || 0), sizeGte = Number((q.match(/(?:^|&)size=gte\.(\d+)/) || [])[1] || 0);
    const when = ((q.match(/(?:^|&)when_pref=in\.\(([a-z_,]+)\)/) || [])[1] || '').split(',').filter(Boolean), status = (q.match(/(?:^|&)status=eq\.([a-z]+)/) || [])[1];
    const neq = Number((q.match(/(?:^|&)id=neq\.(\d+)/) || [])[1] || 0);
    if (st.gtSimilarNone && neq) return [];
    all = all.filter((p) => !/(?:^|&)or=\(mine\.is\.true,my_status\.not\.is\.null\)/.test(q) || p.mine || p.my_status != null)
      .filter((p) => (!want || String(p.id) === want) && (!lt || p.id < lt) && (!ins.length || ins.includes(p.id)))
      .filter((p) => (!mode || p.mode === mode) && (!sizeEq || Number(p.size) === sizeEq) && (!sizeGte || Number(p.size) >= sizeGte) && (!when.length || when.includes(p.when_pref))
        && (!status || p.status === status) && (!neq || p.id !== neq))
      .sort((a, b) => b.id - a.id);
    return lim ? all.slice(0, lim) : all;
  },
  gating_seats_v: (q) => (/post_id=eq\.65\b/.test(q) ? [
    { id: 90, side: 'host', status: 'joined', nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: true, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 1 },
    { id: 93, side: 'host', status: 'joined', nickname: '나무', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 3 },
    { id: 94, side: 'guest', status: 'joined', nickname: '보라', school: '고려대학교', dept: '미디어학부', class_year: 23, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 4 },
    { id: 91, side: 'guest', status: 'applied', nickname: '하늘', school: '고려대학교', dept: '미디어학부', class_year: 23, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 5 },
    { id: 92, side: 'guest', status: 'applied', nickname: '구름', school: '고려대학교', dept: '미디어학부', class_year: 24, mine: false, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 6 },
  ] : /post_id=eq\.62\b/.test(q) ? [
    { id: 96, side: 'host', status: 'joined', nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', class_year: 22, mine: true, opened: true, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 1 },
    ...st.gtInvited.map((n, i) => ({ id: 97 + i, side: 'host', status: 'invited', nickname: n, school: '한국외국어대학교', dept: '영어통번역학과', class_year: 23, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 20 + i })),
  ] : SEATS61()),
  gating_requests_v: (q) => (/(?:^|&)room_id=eq\.43(?:&|$)/.test(q) ? [{ id: 7, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'matched', created_at: now, expires_at: now, room_id: 43 }]
    : /(?:^|&)room_id=eq\.46(?:&|$)/.test(q) ? [{ id: 8, headcount: 2, want_school: 'any', when_pref: 'weekday_eve', status: 'matched', created_at: now, expires_at: now, room_id: 46 }] : (st.gtReqs || [])),   // (R6) 매칭 방 43 · (R9a) 46 의 내 요청
  my_blocks_v: () => [],
  /* (R10 · CH-09) 방 약속 — room_plan_set · room_plan_cancel 이 적는다(진짜 창처럼 번호 차례) */
  room_plans_v: (q) => {
    const room = Number((q.match(/(?:^|&)room_id=eq\.(\d+)/) || [])[1] || 0);
    return (st.plans[room] || []).slice().sort((a, b) => a.id - b.id);
  },
  /* (R10 · W13) 산 것 — 내 주문(진짜 표는 자기 행 정책) · created_at=lt · 차례 · limit */
  token_orders: (q) => {
    const lt = (q.match(/(?:^|&)created_at=lt\.([^&]+)/) || [])[1], lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
    const rows = (st.orders || []).filter((o) => !lt || Date.parse(o.created_at) < Date.parse(lt)).slice().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return lim ? rows.slice(0, lim) : rows;
  },
  /* (R9b · W04 · W20) 진짜 표처럼 — id=gt · id=lt · or=(d_paid.gt.0,d_free.gt.0)(받음) · or=(d_paid.lt.0,d_free.lt.0)(씀) · created_at=gte(이번 달) · 차례 · limit */
  token_ledger: (q) => {
    const all = [...(st.noLedgerBase ? [] : [{ id: 1, d_paid: 0, d_free: 30, reason: 'earn:verify.done', ref: 'once', created_at: now }]), ...(st.ledgerMore || [])];
    const after = Number((q.match(/(?:^|&)id=gt\.(\d+)/) || [])[1] || 0), before = Number((q.match(/(?:^|&)id=lt\.(\d+)/) || [])[1] || 0);
    const lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0), since = (q.match(/(?:^|&)created_at=gte\.([^&]+)/) || [])[1];
    const sign = /(?:^|&)or=\(d_paid\.gt\.0,d_free\.gt\.0\)/.test(q) ? 1 : /(?:^|&)or=\(d_paid\.lt\.0,d_free\.lt\.0\)/.test(q) ? -1 : 0;
    const reason = (q.match(/(?:^|&)reason=eq\.([^&]+)/) || [])[1];   // (R10 · W09) 「이번 달 n/10명」 — earn:invite 줄만
    let rows = all.filter((r) => (!reason || r.reason === reason) && r.id > after && (!before || r.id < before) && (!since || Date.parse(r.created_at) >= Date.parse(since))
      && (!sign || (sign > 0 ? (Number(r.d_paid) > 0 || Number(r.d_free) > 0) : (Number(r.d_paid) < 0 || Number(r.d_free) < 0))));
    rows = /order=id\.desc/.test(q) ? rows.slice().sort((a, b) => b.id - a.id) : rows.slice().sort((a, b) => a.id - b.id);
    return lim ? rows.slice(0, lim) : rows;
  },
  /* (재설계 R8 · W02 · W03) 맡긴 값 — 진짜 표처럼 묻는 꼴을 따른다: status=eq. · free_week=not.is.null(무료로 맡긴 것) · id=in.(…)(맡김 줄의 끝 상태) · 번호 내림차순 */
  ticket_holds: (q) => {
    const status = (q.match(/(?:^|&)status=eq\.([a-z]+)/) || [])[1];
    const ins = ((q.match(/(?:^|&)id=in\.\(([\d,]+)\)/) || [])[1] || '').split(',').filter(Boolean).map(Number);
    const before = Number((q.match(/(?:^|&)id=lt\.(\d+)/) || [])[1] || 0), lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);   // (R9b · W04) 이어 받기
    const rows = (st.holds || []).filter((h) => (!status || h.status === status) && (!/(?:^|&)free_week=not\.is\.null(?:&|$)/.test(q) || h.free_week) && (!ins.length || ins.includes(h.id)) && (!before || h.id < before))
      .slice().sort((a, b) => b.id - a.id);
    return lim ? rows.slice(0, lim) : rows;
  },
  /* (R8 · W06) 올린 인증·제보 — 내 것만(진짜 표는 자기 행 정책) · 번호 내림차순 */
  /* (R9b · W06) 새 소식의 심사 결과 — status=in.(…) · reviewed_at=gt.<글자 그대로>(마이크로초까지) · reviewed_at=not.is.null · order=reviewed_at.asc/desc · limit */
  earn_claims: (q) => {
    const sts = ((q.match(/(?:^|&)status=in\.\(([a-z,]+)\)/) || [])[1] || '').split(',').filter(Boolean);
    const gt = (q.match(/(?:^|&)reviewed_at=gt\.([^&]+)/) || [])[1], lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
    const usec = (t) => { const m = String(t || '').match(/\.(\d+)/); return Date.parse(t) * 1000 + (m ? Number((m[1] + '000000').slice(3, 6)) : 0); };   // 밀리초 밑(마이크로초)까지
    let rows = (st.claims || []).filter((c) => (!sts.length || sts.includes(c.status)) && (!/(?:^|&)reviewed_at=not\.is\.null/.test(q) || c.reviewed_at)
      && (!gt || (c.reviewed_at && usec(c.reviewed_at) > usec(gt))));
    rows = /order=reviewed_at\.asc/.test(q) ? rows.slice().sort((a, b) => usec(a.reviewed_at) - usec(b.reviewed_at))
      : /order=reviewed_at\.desc/.test(q) ? rows.slice().sort((a, b) => usec(b.reviewed_at) - usec(a.reviewed_at)) : rows.slice().sort((a, b) => b.id - a.id);
    return lim ? rows.slice(0, lim) : rows;
  },
  unlocks: () => (st.unlocked ? [{ ref: 'x' }] : []),
  member_badges: () => [],
};
/* (재설계 R8) 거두기·물리기의 정산 — 진짜 서버(0010 ticket_settle)처럼 그 글의 맡긴 값을 돌려준다: 토큰이면 잔액이 늘고 · 무료 횟수면 그 종류의 이번 주 무료가 하나 되살아난다 */
function holdBack(kind, pid) {
  const h = (st.holds || []).find((x) => x.kind === kind && Number(x.ref_id) === pid && x.status === 'held');
  if (!h) return;
  h.status = 'returned';
  if (h.free_week) st.freeLeft[kind] = (st.freeLeft[kind] || 0) + 1;
  else st.free += (Number(h.d_paid) || 0) + (Number(h.d_free) || 0);
}
const RPC = {
  /* (0014 · R7) 내 확인 상태에 과팅 프로필이 있나(gating) — 앱이 프로필 없는 학생에게 과팅 표를 묻지 않는다 */
  member_me: () => ({ member: st.member ? Object.assign({}, st.member, { gating: !!st.gating }) : null, doc: null }),
  /* (0014 · R8) 받는 법 줄마다 오늘 받은 수 used · 한 번짜리를 받았나 done · 끝에 확인 중 수 claims_pending — 학교 확인을 마친 사람은 verify.done 을 받았다(done) ·
     st.wallet 이 칸을 덮는다(held · held_tokens · claims_pending · paid · packs · earn 더하기 · used/done 규칙별) */
  wallet_me: () => {
    const o = st.wallet || {};
    const earn = [{ key: 'verify.done', tokens: 30, per_day: 0, label: '학교 확인 완료' }, { key: 'win.proof', tokens: 20, per_day: 0, label: '합격 인증' }, ...(o.earn || [])]
      .map((e) => Object.assign({}, e, { used: (o.used || {})[e.key] || 0, done: (o.done || {})[e.key] != null ? !!o.done[e.key] : (e.key === 'verify.done' && !!st.member) }));
    const held = (st.holds || []).filter((h) => h.status === 'held');   // 맡긴 것 — 덮는 칸이 없으면 맡긴 값 표에서 센다(진짜 서버처럼 거두면 준다)
    return { paid: o.paid || 0, free: st.free, held: o.held != null ? o.held : held.length, held_tokens: o.held_tokens != null ? o.held_tokens : held.reduce((k, h) => k + (Number(h.d_paid) || 0) + (Number(h.d_free) || 0), 0),
      badges: 0, packs: o.packs || [],
      kinds: [['gating_join', '과팅 참가 신청', 1, 5], ['gating_open', '과팅 글 열기', 1, 5], ['team_apply', '팀 지원', 2, 2], ['team_scout', '팀 영입 제안', 1, 3]]
        .map(([kind, label, weekly_free, default_price]) => ({ kind, label, weekly_free, default_price, free_left: st.freeLeft[kind] })),
      prices: { 'price.max': 20, 'apply.prep': 1, 'essay.draft': 6, 'review.read': 3, 'profile.peek': 2, 'match.extra': 5, 'post.bump': 3, 'nick.change': 10 },
      earn, claims_pending: o.claims_pending || 0, week_resets_at: st.weekReset || nextKstMonday(), ...(o.month ? { month: o.month } : {}) };
  },
  member_set_profile: (b) => { st.member = Object.assign({}, st.member, { nickname: b.p_nickname, dept: b.p_dept }); return null; },
  gating_me: () => st.gating,
  /* (R10 · GT-13) 피하기 — 진짜 서버처럼 안 주면 그대로 · 바뀌면 켠 때(avoid_since)를 지금으로 · 없음이면 비운다 */
  gating_profile_save: (b) => {
    const was = st.gating || {}, prev = was.avoid || 'none', avoid = b.p_avoid == null ? prev : b.p_avoid;
    st.gating = { gender: b.p_gender || was.gender || '남', class_year: b.p_class_year, intro: b.p_intro, tags: b.p_tags, photo_path: null, photo_status: 'none',
      avoid, avoid_since: avoid === 'none' ? null : avoid === prev ? (was.avoid_since || null) : new Date().toISOString() };
    return null;
  },
  post_vote: (b) => { st.votes[b.p_id] = !st.votes[b.p_id]; const p = b.p_id === 11 ? POST11 : fillerPost(b.p_id); return p.like_count + (st.votes[b.p_id] ? 1 : 0); },
  post_create: () => { st.newPost = true; return 77; },
  /* (재설계 R5) 팀 모집 — 진짜 서버처럼 상태가 남는다: 31 에 지원하면 보낸 지원 82(대기) · 거두면 cancelled/sender · 답하면 그 신청의 상태(거절은 까닭 · 받으면 방 41) */
  team_apply: (b) => { if (Number(b.p_post) === 31) st.applied = { message: b.p_message || null, role: b.p_role || null }; return 82; },
  team_offer_cancel: (b) => { if (st.applied && Number(b.p_offer) === 82) { st.applied = Object.assign({}, st.applied, { status: 'cancelled', ended_by: 'sender' }); holdBack('team_apply', 31); } return null; },
  team_offer_answer: (b) => {
    const o = (st.offers || []).find((x) => Number(x.id) === Number(b.p_offer));
    if (o) Object.assign(o, b.p_accept ? { status: 'accepted', answered_at: now } : { status: 'declined', reason: b.p_reason || 'none', answered_at: now });
    return b.p_accept ? 41 : null;
  },
  gating_seat_answer: (b) => (b.p_accept && Number(b.p_seat) === 91 ? 99 : null), claim_submit: () => 91, token_unlock: () => { st.unlocked = true; return true; },
  /* 41 에 보낸 말은 52 하나(st.sent — 한 파일이던 때의 꼴 그대로) · 다른 방은 그 방 끝에 쌓인다(번호 3000 부터) */
  room_send: (b) => {
    if (Number(b.p_room) === 41 || !b.p_room) { st.sent = b.p_body; return 52; }
    const list = st.sentIn[b.p_room] = st.sentIn[b.p_room] || [];
    list.push(b.p_body);
    return 3000 + list.length - 1;
  },
  room_read: (b) => { if (Number(b.p_room) === 41) st.read41 = true; if (Number(b.p_room) === 43) st.read43 = true; return null; },
  room_block: (b) => { const r = Number(b.p_room); (st.roomBlocked[r] = st.roomBlocked[r] || []).push(Number(b.p_no)); return null; },
  room_leave: (b) => { st.left[Number(b.p_room)] = true; return null; },
  gating_peek: () => true, gating_post_create: () => 62,
  team_post_create: (b) => { if (!st.scoutCompose) return 32; st.myOpen = [...(st.myOpen || []), MY_OPEN(40, b.p_title || '새 모집 글')]; return 40; },   // (R9a · RC-15) 제안 시트에서 쓴 글
  /* (재설계 R7 · 과팅) 진짜 서버처럼 글 61 과 나 사이가 남는다 — 신청 79 · 물림 left · 초대 받기/거절 · 부르기(글 62 의 초대받은 자리) · 닫기 */
  gating_apply: (b) => { if (Number(b.p_post) === 61) st.gt61 = Object.assign({}, st.gt61, { my_status: 'applied', my_side: b.p_side, my_seat: 79, my_invited: false }); return 79; },
  gating_seat_leave: (b) => { if (Number(b.p_seat) === 79) { st.gt61 = Object.assign({}, st.gt61, { my_status: 'left' }); holdBack('gating_join', 61); } return null; },
  gating_invite_answer: (b) => { if (Number(b.p_seat) === 79) st.gt61 = Object.assign({}, st.gt61, { my_status: b.p_accept ? 'joined' : 'declined' }); return null; },
  gating_invite: (b) => { st.gtInvited.push(String(b.p_nickname || '')); return 97 + st.gtInvited.length - 1; },
  gating_post_close: (b) => { st.gtClosed.push(Number(b.p_id)); return null; },
  /* (재설계 R10 · P1 서버) 팀 — 고치기 · 다시 열기 · 팀에서 나가기 · 봤다(받은 지원 번호 수) */
  /* 고친 값·다시 연 글은 그 글에 남는다(31 은 st.t31 · 내 글은 st.teamExtra 의 그 줄) — 역할마다 몇 명은 자리 줄(seats)로 · 총원은 그 합 */
  team_post_update: (b) => {
    const seatsOf = (old) => (Array.isArray(b.p_needs) ? (b.p_roles || []).map((r, i) => ({ role: r, need: Number(b.p_needs[i]) || 1, joined: ((old || []).find((x) => x.role === r) || {}).joined || 0 })) : old);
    const patch = (o) => Object.assign({}, o, { title: b.p_title, body: b.p_body, roles: b.p_roles, mode: b.p_mode, area: b.p_area, price: b.p_price, same_school: !!b.p_same_school,
      seats: seatsOf(o.seats), need: Array.isArray(b.p_needs) ? b.p_needs.reduce((k, n) => k + Number(n), 0) : o.need });
    if (Number(b.p_id) === 31) st.t31 = patch(Object.assign(TEAM31(), st.t31 || {}));
    else st.teamExtra = (st.teamExtra || []).map((p) => (p.id === Number(b.p_id) ? patch(p) : p));
    return null;
  },
  team_post_reopen: (b) => {
    const open = (o) => Object.assign({}, o, { status: 'open', expires_at: inDays(Number(b.p_days) || 7) });
    if (Number(b.p_id) === 31) st.t31 = open(st.t31 || {});
    else st.teamExtra = (st.teamExtra || []).map((p) => (p.id === Number(b.p_id) ? open(p) : p));
    return null;
  },
  team_member_leave: () => { st.left[41] = true; return null; },
  team_offer_seen: (b) => (Array.isArray(b.p_ids) ? b.p_ids.length : 0),
  /* 대화 — 알림 끄기 · 내 말 지우기 · 약속(앞 약속은 닫히고 새 줄 · 내 자리 2) */
  room_mute: (b) => { st.muted[Number(b.p_room)] = !!b.p_on; return null; },
  room_message_delete: (b) => { st.delMsg[Number(b.p_id)] = true; return null; },
  room_plan_set: (b) => {
    const r = Number(b.p_room), list = st.plans[r] = st.plans[r] || [];
    list.forEach((p) => { if (!p.cancelled_at) p.cancelled_at = new Date().toISOString(); });
    const id = 900 + list.length;
    list.push({ id, room_id: r, at: b.p_at, place: b.p_place || null, set_no: r === 42 ? 4 : 2, created_at: new Date().toISOString(), cancelled_at: null, mine: true });
    return id;
  },
  room_plan_cancel: (b) => { (st.plans[Number(b.p_room)] || []).forEach((p) => { if (!p.cancelled_at) p.cancelled_at = new Date().toISOString(); }); return null; },
  /* 과팅 — 부르기 코드(32자) · 링크를 연 친구에게 글·팀 · 링크로 앉기(글 61 이면 주선 팀에 앉는다) */
  gating_join_code_make: () => 'c0ffee00c0ffee00c0ffee00c0ffee00',
  gating_join_code_peek: (b) => st.joinPeek[String(b.p_code)] || null,
  gating_join_code_use: (b) => { const d = st.joinPeek[String(b.p_code)]; if (d && Number(d.post) === 61) st.gt61 = Object.assign({}, st.gt61, { my_status: 'joined', my_side: d.side, my_seat: 79, my_invited: true }); return null; },
  /* 지갑 — 내 초대 코드 · 받은 코드 넣기 · 환불 요청(때만 적는다) */
  invite_code_me: () => 'AB2CDE',
  invite_use_code: (b) => { if (st.inviteMiss) return 'not_found'; st.invited.push(String(b.p_code)); return 'ok'; },
  order_refund_request: (b) => { const o = (st.orders || []).find((x) => x.id === b.p_order); if (o && o.refund_requested_at) return 'already'; if (o) o.refund_requested_at = new Date().toISOString(); return 'requested'; },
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
          st.member = memberAfterMail();
          return send(200, { ok: true, school: '한국외국어대학교' });
        }
        if (p.startsWith('/storage/v1/object/social-private/')) return send(200, { Key: p });
        /* (R9b · GT-14 · GT-19) 사진 보기 — 내 토큰으로 받는 비공개 사진은 작은 PNG 한 장(진짜 Storage 처럼 그림으로 · 앱이 그림판에 그린다) */
        if (p.startsWith('/storage/v1/object/authenticated/social-private/')) { res.writeHead(200, Object.assign({ 'content-type': 'image/png' }, cors)); return res.end(PNG); }
        const m = p.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
        if (m && st.fail === m[1]) {   // (R9a) 못 받는 답도 delay 만큼 늦게 — 늦게 실패하는 보내기(덮인 사이 · 다시 받는 사이)
          st.fail = null; const msg = st.failMsg || 'claim_exists'; st.failMsg = null;
          const out = () => send(400, { code: 'P0001', message: msg, details: `Failing row contains (${RRN})` }); const d = st.delay[m[1]]; return d ? setTimeout(out, d) : out();
        }
        /* (재설계 R11 · [16] 최악 자료) st.morph(이름, 답) — 답을 내보내기 직전 한 곳에서 바꾼다(verify/social-worst.js worstify — 화면 코드는 그대로) */
        const morph = (name, r) => (typeof st.morph === 'function' ? st.morph(name, r) : r);
        if (m) { const out = () => send(200, morph(m[1], RPC[m[1]] ? RPC[m[1]](body || {}) : null)); const d = st.delay[m[1]]; return d ? setTimeout(out, d) : out(); }
        const v = p.match(/^\/rest\/v1\/([a-z_]+)$/);
        /* 새 소식 확인(60초마다 · 내 글 댓글 수)은 이 한 번을 가져가지 않는다 — 그 틈에 뒤에서 물으면 화면 검사가 우연히 초록·빨강이 된다(R3).
           st.failHold 면 검사가 풀 때까지 계속 못 받는다(같은 물음을 뒤에서도 하는 표 — 신청 목록) */
        const poll = v && v[1] === 'cm_posts_v' && /(?:^|&)select=id,comment_count(?:&|$)/.test(decodeURIComponent(query));
        if (v && st.failView === v[1] && !poll) { if (!st.failHold) st.failView = null; return send(500, { message: 'boom' }); }   // 표 하나를 한 번 못 받게 한다(못 받은 것과 없는 것을 가르는지 본다)
        /* 창이 { __status, body } 를 돌려주면 그 꼴로(R9a — 질의 문법이 깨지면 진짜 PostgREST 처럼 400) · 둘째 인자는 앱이 보낸 날 글자(& 로 자르기 전 — pgOr) */
        if (v && VIEWS[v[1]] && req.method === 'GET') { const out = () => { const r = VIEWS[v[1]](decodeURIComponent(query), query); if (r && r.__status) send(r.__status, r.body); else send(200, morph(v[1], r)); }; const d = st.delay[v[1]]; return d ? setTimeout(out, d) : out(); }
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

/* ───────── 앞 절이 서버에 남긴 것 (나눈 판 · 2026-12-23) ─────────
   한 파일이던 때는 [3]→[9-1] 이 한 페이지·한 서버에서 이어 돌아, 뒤 절은 앞 절이 만든 상태(학교 확인·닉네임·성인 확인·과팅 프로필 …)에서 시작했다.
   나눈 파일은 앞 절을 다시 누르지 않고(시간이 다시 든다) **그 절이 보낸 요청 그대로** 이 서버 손잡이에 넣어 같은 상태에서 시작한다.
   앞 절의 검사 자체는 제 파일에 그대로 있다 — 학교 확인 verify-social.js [3] · 추천 -board [4] · 성인 확인·과팅 프로필 -gating [6] · 대화 -chat [7] · 「신청 준비」 verify-social.js [9].
   🔴 받은 요청(received)에는 적지 않는다 — 앱이 보낸 것이 아니므로 [10] 셈에 섞이지 않는다. */
const FILL = {
  /* [3] 학교 메일 확인 → 닉네임 저장(가람 · 영어통번역학과) */
  verified: () => { st.member = memberAfterMail(); RPC.member_set_profile({ p_nickname: '가람', p_dept: '영어통번역학과' }); },
  /* [4] 글 11 추천 · 그새 자유게시판에 새 글(새 글 점 검사가 서버 시각을 지금으로 옮겼다) */
  board: () => { RPC.post_vote({ p_id: 11 }); st.boardLast = { 1: new Date().toISOString() }; },
  /* [6] 성인 확인 · 과팅 프로필 저장 */
  gating: () => { st.member = Object.assign({}, st.member, { adult: true }); RPC.gating_profile_save({ p_gender: '남', p_class_year: 22, p_intro: '영화 좋아해요', p_tags: ['영화', '러닝'], p_photo_path: null }); },
  /* [7] 방 41 에서 보낸 말 · 읽음(안 읽은 말 0 — 아래 탭 대화 점이 꺼진 채다) */
  chat: () => { RPC.room_send({ p_room: 41, p_body: '반갑습니다' }); RPC.room_read({ p_room: 41 }); },
  /* [9] 「신청 준비」 값을 낸 뒤(이미 낸 것 · 잔액 30) */
  prep: () => { RPC.token_unlock({ p_key: 'apply.prep' }); st.free = 30; },
};

/* ───────── [10] 🔴 보낸 것 전부를 모아 센다 — 파일마다 그 파일이 보낸 요청으로(runSocial 이 끝에 부른다) ─────────
   min = 이 파일이 커뮤니티로 보내는 요청 수의 하한 — 헛도는 검사가 아니라는 증거(한 파일이던 때 > 30 · 요청이 0 이면 늘 빨강) */
function sentChecks(min) {
  console.log('\n[10] 🔴 보낸 것 전부를 모아 센다');
  const sent = social();
  const blob = JSON.stringify(sent.map((r) => [r.path, r.query, r.body]));
  /* 값 대조는 시각 글자를 걷어 낸 사본으로(2026-12-23 재설계 R8 — 우연히 빨개지던 것) — 인기 목록 물음의 created_at=gte.<7일 전 시각>(social-community.js)처럼 요청에 실린 ISO 시각은
     초·밀리초가 「…:43.612Z」 꼴이라 성적 「3.61」과 우연히 겹쳐(천 번에 한 번꼴) 이 줄이 헛빨강이 됐다. 시각 꼴만 지운다 — 시각이 아닌 자리의 3.61(칸 값 · 글자)은 그대로 잡는다 */
  const vals = blob.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g, '<시각>');
  ok(sent.length > min, `커뮤니티로 나간 요청 ${sent.length}건을 모았다(헛도는 검사가 아니다)`, sent.length);
  eq([RRN, ACCOUNT, STUDENT_ID, PHONE, '검사용이름', 'basicLiving', 'disabled', '3.61', 'IMG_주민등록'].filter((x) => vals.includes(x)), [],
    '🔴 주민등록번호·계좌·학번·전화·이름·특별자격·성적·원래 파일 이름이 어느 요청에도 없다');
  /* 서버 함수 인자는 p_ 를 붙인 이름이다(「p_gpa」) — 그 꼴도 잡는다(R4 검토 · 나누기에서 찾음 · 커뮤니티가 정당하게 쓰는 인자 이름 중 겹치는 것은 없다) */
  ok(!/"(?:p_)?(bracket|gpa|flags|rrn|account|birthYear|track)"/.test(blob), '🔴 장학금 프로필의 칸 이름(소득구간·성적·특별자격 …)이 어느 요청에도 없다');
  eq([...new Set(sent.filter((r) => /^\/rest\/v1\/(?!rpc\/)/.test(r.path) && r.method !== 'GET').map((r) => r.method + ' ' + r.path))], [], '🔴 표에 직접 쓴 요청이 없다(쓰기는 전부 서버 함수)');
  ok(sent.filter((r) => r.method === 'DELETE').every((r) => new RegExp(`^/storage/v1/object/social-private/(verify|claims|gating)/${UID}/`).test(r.path)), '지우는 요청은 내 폴더의 사진뿐이다', sent.filter((r) => r.method === 'DELETE').map((r) => r.path));
  eq([...new Set(sent.filter((r) => !/^\/storage\//.test(r.path)).map((r) => r.auth))], ['Bearer ' + TOKEN], '모든 요청이 내 로그인 토큰으로 나갔다');
}

/* ───────── 한 파일을 돌리는 틀 — 서버·앱 사본·브라우저를 세우고 그 파일의 절(body)을 돌린 뒤 [10] · 화면 오류 · 뒷정리 ─────────
   opts.title   끝 줄의 이름
   opts.off     꺼진 판(저장소 그대로) 사본도 띄운다 — verify-social.js [1] 만
   opts.fill    앞 절이 서버에 남긴 것(FILL 의 이름들 · 차례대로)
   opts.minSent [10] 요청 수 하한
   body(h)      h = { browser, onPort, offPort, onDir, errors, newPage, settle, shot, tab, sheetText } — 연 컨텍스트는 body 가 닫는다 */
async function runSocial(opts, body) {
  for (const f of opts.fill || []) FILL[f]();
  const fake = await startFake();
  const fakePort = fake.address().port;
  const onDir = makeAppCopy(true, fakePort);
  const onSrv = await serve(onDir);
  const offSrv = opts.off ? await serve(makeAppCopy(false)) : null;
  const onPort = onSrv.address().port, offPort = offSrv ? offSrv.address().port : null;
  await assertOwnServer(offSrv ? offPort : onPort, 'social.js');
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
    await body({ browser, onPort, offPort, onDir, errors, newPage, settle, shot, tab, sheetText });
    sentChecks(opts.minSent);
    console.log('\n화면 오류');
    eq(errors, [], '화면 오류·보안 설정(CSP) 위반이 없다');
  } catch (e) {
    ok(false, '검사가 중간에 멈췄다: ' + (e && e.message || e));
  } finally {
    await browser.close();
    fake.close(); onSrv.close(); if (offSrv) offSrv.close();
    dropAppCopies();
  }
  console.log(fail ? `\n❌ 실패 ${fail}건\n` : `\n✅ ${opts.title} 전부 통과\n`);
  process.exit(fail ? 1 : 0);
}

module.exports = {
  fs, path, ROOT, ok, eq, UID, TOKEN, HOSTILE, RRN, ACCOUNT, STUDENT_ID, PHONE, SEED, received, st, ago, inH, inDays, dayAt, now, pv, social, rpcs, lastRpc, boardsReq, fillerPost,
  VIEWS, RPC, startFake, setStr, APP_COPIES, dropAppCopies, makeAppCopy, serve, PNG, swipeDown, swipeRight, FILL, sentChecks, runSocial,
};

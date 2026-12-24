/* 커뮤니티 화면 시안 찍기  (2026-11-30 · 개발자 「시안 봐봐」)
   ─────────────────────────────────────────────────────────────────────
   그린 그림이 아니다 — **지금 저장소의 앱 코드**를 켜진 상태로 띄우고, 가짜 서버가 본보기 글을 주게 해서
   화면을 그대로 찍는다. 코드를 고치면 다시 돌려 같은 자리의 그림이 바뀐다.

   · 검사가 아니다(통과·실패가 없다). 화면이 맞는지는 verify/verify-social*.js(분야별 여덟 드라이버 · 공용 준비 verify/social-harness.js)가 본다.
   · 본보기 글·닉네임·숫자는 전부 지어낸 것이다(실제 학생 글이 아니다). 토큰·티켓 값은 서버 표의 가정값 그대로.
   · 원본 저장소는 건드리지 않는다(임시 사본에서만 스위치를 켠다) · 돈 0원 · 인터넷 불필요.

   실행: CHROME_PATH=<크롬> node tools/social-shots.js [그림 둘 폴더]
         (기본 폴더 docs/designs/mockups/social/shots)
   최악 자료(재설계 R11 · break-ui): SHOTS_DATA=worst [SHOTS_WIDTH=320] … node tools/social-shots.js <작업 폴더 밖 그림 폴더>
         — 같은 화면을 가장 긴 닉네임·학교·학과·제목·공고 이름 · 띄어쓰기 없는 말 · 큰 숫자(99+ · 1,284)와 가장 짧은 값(두 글자 · 1)으로 찍는다.
           줄마다 섞는다(첫 줄 긴 값 · 둘째 줄 짧은 값 · 셋째 줄 그대로 — 실제 자료처럼). 바꾸는 곳은 가짜 서버의 답 한 곳(worstify)이고 화면 코드는 그대로다.
           🔴 커밋하는 사진 폴더(기본 폴더)에는 찍지 않는다 — 폴더를 주지 않으면 멈춘다. 검사로 잠근 것은 verify/verify-social-edge.js [16].
   ───────────────────────────────────────────────────────────────────── */
const { chromium } = require('playwright-core');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { bootGone } = require('../verify/onboard-helper.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'docs/designs/mockups/social/shots'));
const EXE = process.env.CHROME_PATH;
if (!EXE) { console.error('CHROME_PATH 를 주세요 (예: ls /opt/pw-browsers 로 찾은 크롬 경로)'); process.exit(2); }
const WORST = process.env.SHOTS_DATA === 'worst';
const WIDTH = Math.max(280, Math.min(1280, Number(process.env.SHOTS_WIDTH) || 390));
if ((WORST || WIDTH !== 390) && (!process.argv[2] || path.resolve(process.argv[2]).startsWith(ROOT))) {
  console.error('최악 자료·다른 너비는 작업 폴더 밖 그림 폴더를 주세요 — 커밋하는 시안 사진을 덮지 않게'); process.exit(2);
}

const UID = '11111111-2222-4333-8444-555555555555';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${b64({ alg: 'HS256' })}.${b64({ sub: UID, email: 'sample@test.kr', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const SEED = {
  profile: { name: '본보기', school: '한국외국어대학교', track: 'humanities', major: '영어통번역학과', year: 3, status: 'enrolled', gpa: 3.6, bracket: 5,
    campus: '서울캠퍼스', region: 'seoul', nationality: 'korean', credits: 15, birthYear: 2003, flags: [], common: {}, interestKinds: ['대외활동', '공모전'] },
  applications: [], consent: { sensitive: false }, updatedAt: '2026-11-01T00:00:00.000Z',
};
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const later = (h) => new Date(Date.now() + h * 3600000).toISOString();
const MEMBER = { nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', via: 'mail', verified_at: ago(9000), verify_until: '2027-03-31', expired: false, adult: true, suspended: false };
const st = { member: null, gating: null, actIds: [], actTitle: '', sent: null, free: 37, schId: '', mine66: false, gtExtra: false, exp68: null, gtReq: false, packs: null };
/* 서버 미리보기(0014 cm_posts_v.preview)와 같은 셈 — 목록은 본문 대신 이것을 받는다(재설계 R4 · BD-03) */
const pv = (b) => String(b || '').replace(/\s+/g, ' ').trim().slice(0, 80);

/* (재설계 R11 · break-ui) 최악 자료 — 표와 바꾸는 법은 verify/social-worst.js 한 곳(검사 [16] 과 같이 쓴다 · 베끼지 않는다) */
const worstify = WORST ? require('../verify/social-worst.js').worstify : (x) => x;

/* 🔴 진짜 창(cm_posts_v · 0011)처럼 익명 글은 학교를 비우고 이름은 「익명」이다 — `case when p.anon then null else p.school end`.
   전에는 익명 글에도 학교를 넣어 사진 04~06 이 「익명 · 한국외국어대학교」로 찍혔다(진짜 화면과 다르다 ·
   docs/designs/community-research/synthesis.md 6절 0 · board-ux-compare.md 0절 1). 이름으로 쓴 글(anon: false)만 학교가 보인다. */
const post = (o) => {
  const p = Object.assign({ board_id: 1, board_slug: 'free', board_name: '자유게시판', review: false, school: '한국외국어대학교', anon: true, nickname: '익명', locked: false,
    ref_kind: null, ref_id: null, ref_title: null, bounty: 0, accepted_id: null, status: 'open', like_count: 0, comment_count: 0, best: false, mine: false, liked: false, saved: false, edited: false }, o);
  if (p.anon) { p.school = null; p.nickname = '익명'; }
  p.preview = pv(p.body);
  return p;
};
const POSTS = [
  post({ id: 11, title: '시험 기간 중앙도서관 몇 시까지 여나요', body: '이번 주부터 연장한다고 들었는데 정확한 시간을 아시는 분 계신가요?\n4열람실 자리는 몇 시쯤 가야 있을까요.', like_count: 14, comment_count: 3, best: true, created_at: ago(35) }),
  post({ id: 12, title: '교양 「언어와 사회」 들어 보신 분', body: '다음 학기에 넣을까 하는데 과제 양이 궁금해요.', like_count: 6, comment_count: 5, created_at: ago(120) }),
  post({ id: 13, board_id: 2, board_slug: 'qna', board_name: '질문게시판', title: '국가장학금 2차 신청 놓치면 어떻게 되나요', body: '1차를 놓쳤는데 2차로 내도 같은 금액인지 궁금합니다.', bounty: 5, like_count: 4, comment_count: 2, created_at: ago(200) }),
  post({ id: 14, anon: false, nickname: '나래', title: '이문동 혼밥하기 좋은 곳 정리', body: '정문 쪽 세 곳, 후문 쪽 두 곳 다녀와서 적어 봅니다.', like_count: 21, comment_count: 8, best: true, saved: true, created_at: ago(600) }),
  post({ id: 15, board_id: 5, board_slug: 'notice-talk', board_name: '공고 이야기', title: '서류 합격하신 분 면접 어땠나요', body: '다음 주 면접인데 분위기가 궁금해요.', ref_kind: 'scholarship', ref_id: 'sample', ref_title: '본보기 재단 장학생 선발', like_count: 3, comment_count: 4, created_at: ago(1500) }),
];
/* (재설계 R9a · BD-16) 글 아래 「자유게시판 인기 글」 셋에만 나오는 글(목록 사진은 그대로 — 이 둘은 id=neq 물음에만) */
const HOT_EXTRA = [
  post({ id: 91, title: '학식 메뉴 바뀐 거 보셨어요', body: '', like_count: 12, comment_count: 6, created_at: ago(1440) }),
  post({ id: 92, title: '중고 전공책 어디서 사세요', body: '', like_count: 9, comment_count: 4, created_at: ago(2000) }),
];
const REF_POSTS = () => [
  post({ id: 16, board_id: 5, board_slug: 'notice-talk', board_name: '공고 이야기', title: '작년 수상작 어디서 볼 수 있나요', body: '', ref_kind: 'activity', ref_id: st.actIds[0], ref_title: st.actTitle, comment_count: 2, created_at: ago(90) }),
  post({ id: 17, board_id: 5, board_slug: 'notice-talk', board_name: '공고 이야기', title: '개인 참가도 되는지 아시는 분', body: '', ref_kind: 'activity', ref_id: st.actIds[0], ref_title: st.actTitle, comment_count: 1, created_at: ago(400) }),
];
const COMMENTS = [
  { id: 21, post_id: 11, parent_id: null, body: '평일은 새벽 2시까지, 주말은 밤 11시까지로 공지 올라왔어요.', name: '익명1', by_author: false, status: 'open', created_at: ago(30), mine: false, accepted: false },
  { id: 22, post_id: 11, parent_id: 21, body: '감사합니다!', name: '글쓴이', by_author: true, status: 'open', created_at: ago(28), mine: false, accepted: false },
  { id: 23, post_id: 11, parent_id: null, body: '4열람실은 아침 9시 전에 가야 창가 자리가 있어요.', name: '익명2', by_author: false, status: 'open', created_at: ago(12), mine: false, accepted: false },
  /* (재설계 R4 · BD-11) 글 12 — 0014 cm_comments_v 가 주는 꼴: 열리지 않은 자리는 글자·이름이 빈 글자(내가 막은 사람 = blocked · 지운 댓글 = deleted) · 그 밑 남의 답글은 그대로 */
  { id: 24, post_id: 12, parent_id: null, body: '', name: '', by_author: false, status: 'blocked', created_at: ago(100), mine: false, accepted: false },
  { id: 25, post_id: 12, parent_id: 24, body: '과제는 주 1회 짧은 글이라 부담 없었어요.', name: '익명2', by_author: false, status: 'open', created_at: ago(95), mine: false, accepted: false },
  { id: 26, post_id: 12, parent_id: null, body: '', name: '', by_author: false, status: 'deleted', created_at: ago(80), mine: false, accepted: false },
  { id: 27, post_id: 12, parent_id: 26, body: '저도 같은 생각이에요.', name: '익명3', by_author: false, status: 'open', created_at: ago(70), mine: false, accepted: false },
  { id: 28, post_id: 12, parent_id: null, body: '시험 없이 발표 두 번으로 끝나요.', name: '글쓴이', by_author: true, status: 'open', created_at: ago(40), mine: false, accepted: false },
];
const team = (o) => Object.assign({ school: '한국외국어대학교', same_school: false, price: 2, status: 'open', expires_at: later(240), mine: false, my_offer: null, room_id: null, waiting: 0, joined: 0 }, o);
const TEAMS = () => [
  /* (재설계 R10) 역할마다 자리 · 진행 · 믿을 만한가(합격 인증 · 평균 응답 · 지원 n · m명 확인) — 0014 team_posts_v 칸 */
  team({ id: 31, nickname: '나래', activity_id: st.actIds[0] || null, activity_title: st.actTitle || '본보기 공모전', title: '영상 편집 가능한 분 한 분 구해요', body: '기획 둘, 디자인 하나 있어요. 주 1회 신촌에서 모여요.', roles: ['영상', '편집'], need: 2, joined: 1, price: 3, created_at: ago(50),
    mode: 'offline', area: '신촌', seats: [{ role: '영상', need: 1, joined: 0 }, { role: '편집', need: 1, joined: 1 }], author_wins: 1, reply_hours: 3, apply_n: 4, seen_n: 3 }),
  team({ id: 32, nickname: '다온', school: '경희대학교', activity_id: st.actIds[0] || null, activity_title: st.actTitle || '본보기 공모전', title: '마케팅 공모전 같이 나가실 분', body: '수상 경험 한 번 있어요. 자료 조사 맡아 주실 분을 찾습니다.', roles: ['기획', '자료 조사'], need: 2, joined: 1, price: 5, created_at: ago(300),
    mode: 'online', seats: [{ role: '기획', need: 1, joined: 1 }, { role: '자료 조사', need: 1, joined: 0 }] }),
  /* 내 글(재설계 R5) — 받은 지원 둘이 이 글에 와 있다(「내 모집」 내 팀 카드 · 목록 줄 「내 글 · 지원 2」) */
  team({ id: 33, nickname: '가람', activity_id: null, activity_title: null, title: '교내 창업 동아리 팀원', body: '앱 하나 만들어 보려고 해요. 개발 처음이어도 괜찮아요.', roles: ['개발', '디자인'], need: 3, same_school: true, price: 0, created_at: ago(900), mine: true, waiting: 2,
    mode: 'both', area: '이문동', seats: [{ role: '개발', need: 2, joined: 0 }, { role: '디자인', need: 1, joined: 0 }] }),
];
/* (재설계 R9a · RC-15) 「팀 구해요」 카드 — 남의 카드 둘 + 내 카드(제안 받는 중) */
const CARDS = [
  { id: 201, nickname: '하늘', school: '고려대학교', dept: '경영학과', roles: ['기획', '발표'], skills: '파워포인트 · 엑셀 · 노션', intro: '발표 대회에 두 번 나갔고 자료를 짧게 정리하는 일을 좋아해요. 주말에도 시간을 낼 수 있어요.', open: true, price: 2, mine: false, wins: 1, win_titles: ['캠퍼스 마케팅 공모전 우수상'], updated_at: ago(60) },
  { id: 202, nickname: '바다', school: '서울대학교', dept: '디자인학부', roles: ['디자인'], skills: '피그마 · 일러스트', intro: '피그마로 앱 화면을 그려요. 포스터 작업도 해 봤어요.', open: true, price: 0, mine: false, wins: 0, win_titles: [], updated_at: ago(300) },
  { id: 203, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', roles: ['영상'], skills: null, intro: '영상 편집은 동아리에서 2년 했어요.', open: true, price: 1, mine: true, wins: 0, win_titles: [], updated_at: ago(900) },
];
const gpost = (o) => Object.assign({ open_mates: false, price: 5, status: 'open', expires_at: later(60), mine: false, guest_joined: 0, my_status: null, my_side: null, my_seat: null, my_invited: null, room_id: null, waiting: 0 }, o);
const GPOSTS = [
  gpost({ id: 61, nickname: '다온', school: '서울대학교', dept: '경제학부', gender: '여', mode: 'hakting', size: 3, when_pref: 'weekend_eve', area: '홍대', body: '3:3 학팅 해요. 보드게임 좋아하시는 분들이면 좋겠어요.', price: 3, host_joined: 3, created_at: ago(40) }),
  gpost({ id: 62, nickname: '서윤', school: '한국외국어대학교', dept: '경영학부', gender: '여', mode: 'gwating', size: 4, when_pref: 'weekday_eve', area: '회기', open_mates: true, body: '4:4 과팅 주선합니다. 저희 쪽 한 자리 비었어요.', host_joined: 3, guest_joined: 2, created_at: ago(180) }),
  gpost({ id: 63, nickname: '지우', school: '고려대학교', dept: '미디어학부', gender: '여', mode: 'hakting', size: 2, when_pref: 'weekend_day', area: '성수', body: '2:2 가볍게 카페에서 만나요.', price: 0, host_joined: 2, created_at: ago(700) }),
  /* (재설계 R7 · GT-03·04) 나와 닿은 글 셋 — 목록 줄의 상태 꼬리표 하나 · 「내 과팅」 묶음(답할 것 · 기다리는 것)이 이 글들로 찍힌다 */
  gpost({ id: 65, nickname: '도윤', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'gwating', size: 3, when_pref: 'weekday_eve', area: '회기', body: '같은 과 셋이서 나가요. 한 자리 비었어요.', price: 2, host_joined: 2, created_at: ago(300), my_status: 'invited', my_side: 'host', my_seat: 81, my_invited: true }),
  gpost({ id: 66, nickname: '가람', school: '한국외국어대학교', dept: '영어통번역학과', gender: '남', mode: 'hakting', size: 2, when_pref: 'weekend_eve', area: '이문동', body: '2:2 학팅 해요. 저녁 먹고 가볍게 이야기해요.', price: 4, host_joined: 2, waiting: 2, mine: true, my_status: 'joined', my_side: 'host', my_seat: 82, created_at: ago(1500) }),
  gpost({ id: 67, nickname: '수아', school: '경희대학교', dept: '국어국문학과', gender: '여', mode: 'gwating', size: 3, when_pref: 'weekend_day', area: '회기', body: '3:3 과팅이요. 맛집 다니는 거 좋아해요.', price: 3, host_joined: 3, guest_joined: 1, created_at: ago(800), expires_at: later(30), my_status: 'applied', my_side: 'guest', my_seat: 83 }),
];
/* (재설계 R9b · GT-15 · GT-17) 거르기·비슷한 글 사진에만 나오는 학팅 3:3 둘(st.gtExtra — 앞 사진 11·38~44 는 그대로) ·
   글 68 = 목록을 보는 사이 기한이 지나 닫힌 글(st.exp68 — 지나면 진짜 창처럼 목록에서도 번호로 물어도 안 온다) */
const GPOSTS_EXTRA = [
  gpost({ id: 58, nickname: '하린', school: '연세대학교', dept: '사회학과', gender: '여', mode: 'hakting', size: 3, when_pref: 'weekend_eve', area: '신촌', body: '3:3 학팅이요. 저녁 먹고 방탈출 가요.', price: 3, host_joined: 3, created_at: ago(200) }),
  gpost({ id: 59, nickname: '시우', school: '건국대학교', dept: '경영학과', gender: '남', mode: 'hakting', size: 3, when_pref: 'weekday_eve', area: '건대', body: '3:3 학팅 해요. 평일 저녁이 편해요.', price: 2, host_joined: 2, created_at: ago(420) }),
];
const GPOST68 = () => gpost({ id: 68, nickname: '예린', school: '한양대학교', dept: '국어국문학과', gender: '여', mode: 'hakting', size: 3, when_pref: 'weekend_eve', area: '왕십리', body: '3:3 학팅 구해요.', price: 3, host_joined: 3, created_at: ago(900), expires_at: st.exp68 });
const gtLive = (g) => g.status === 'open' && !(Date.parse(g.expires_at) <= Date.now());
const SEATS = [
  { id: 71, post_id: 61, side: 'host', status: 'joined', nickname: '다온', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: true, intro: '보드게임이랑 전시 보러 다니는 걸 좋아해요.', tags: ['보드게임', '전시', '러닝'], photo_path: 'gating/sample/1.jpg', has_photo: true, photo_id: 7 },
  { id: 72, post_id: 61, side: 'host', status: 'joined', nickname: '유나', school: '서울대학교', dept: '경제학부', class_year: 23, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: true, photo_id: 8 },
  { id: 73, post_id: 61, side: 'host', status: 'joined', nickname: '소이', school: '서울대학교', dept: '통계학과', class_year: 24, mine: false, opened: false, intro: null, tags: null, photo_path: null, has_photo: false, photo_id: 9 },
];
/* (재설계 R6 · 대화) 방 이름은 서버가 짓는 꼴 그대로 — 팀 방 = 모집 글 제목 · 과팅 방 = 「4:4 과팅」(0013 room_open) · 닫힌 방 하나는 목록 맨 아래 「지난 대화」 */
const ROOMS = [
  /* (재설계 R9a · CH-15) 내가 아직 말하지 않은 첫 매칭 방 — 원래 글 띠 아래 「차단 · 신고」 막대 */
  { id: 47, kind: 'gating_match', ref_id: null, title: '3:3 매칭', people: 2, last_body: '이번 주 토요일 어떠세요?', last_at: ago(4), last_mine: false, unread: 2, closed_at: null, created_at: ago(7) },
  { id: 41, kind: 'team', ref_id: 31, title: '영상 편집 가능한 분 한 분 구해요', people: 2, last_body: '포트폴리오 링크 보내 드릴게요', last_at: ago(8), last_mine: false, unread: 2, closed_at: null, created_at: ago(22) },
  /* (재설계 R10 · CH-10) 알림을 끈 방 — 목록 줄 이름 옆 종 빗금 */
  { id: 42, kind: 'gating', ref_id: 64, title: '4:4 과팅', people: 8, last_body: '토요일 6시 어떠세요?', last_at: ago(90), last_mine: true, unread: 0, closed_at: null, created_at: ago(140), muted: true },
  { id: 43, kind: 'team', ref_id: 39, title: '지난 학기 공모전 팀', people: 3, last_body: '다들 수고하셨어요', last_at: ago(60 * 24 * 45), last_mine: false, unread: 0, closed_at: ago(60 * 24 * 12), created_at: ago(60 * 24 * 90) },
].map((r) => Object.assign({ muted: false, last_deleted: false }, r));
/* (재설계 R10 · CH-09) 방 41 의 약속 — 내일 저녁 7시 · 신촌역(나래가 정했다) */
/* 약속 본보기 — 한국 날짜의 내일 hh시(KST · R10 검토: 앱이 약속을 한국 시간으로 보인다 — 기기 시각으로 만들면 사진의 시각이 엇갈린다) */
const tomorrowAt = (hh) => { const k = new Date(Date.now() + 9 * 3600000); return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1, hh) - 9 * 3600000).toISOString(); };
const PLANS = { 41: [{ id: 1, at: tomorrowAt(19), place: '신촌역', set_no: 1, created_at: ago(12), cancelled_at: null, mine: false }] };
/* (R10 · W12) 다음 한국 월요일 0시(서버 wallet_me.week_resets_at) */
const nextKstMonday = () => { const k = new Date(Date.now() + 9 * 3600000); const day = (k.getUTCDay() + 6) % 7; return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - day + 7) - 9 * 3600000).toISOString(); };
const mem = (no, nickname, school, side, me) => ({ no, nickname, school, side: side || null, me: !!me, gone: false, last_read_id: 0, joined_at: ago(3000), left_at: null, blocked_by_me: false });
const MEMBERS = {
  47: [mem(1, '하윤', '서울대학교'), mem(2, '가람', '한국외국어대학교', null, true)],
  41: [Object.assign(mem(1, '나래', '한국외국어대학교'), { last_read_id: 54 }), mem(2, '가람', '한국외국어대학교', null, true)],   // (R10 · CH-07) 나래는 내 말 52 뒤로 말했다 — 읽은 자리 54(「1」 없음)
  /* (R10 · CH-07) 서윤·하린은 내 말 63 까지 읽었다(서윤은 그 뒤에 말했다) — 나머지 다섯이 안 읽어 내 말 옆 「5」 */
  42: [Object.assign(mem(1, '서윤', '한국외국어대학교', 'host'), { last_read_id: 64 }), Object.assign(mem(2, '하린', '한국외국어대학교', 'host'), { last_read_id: 63 }), mem(3, '도윤', '한국외국어대학교', 'host'), mem(4, '예린', '한국외국어대학교', 'host'),
    mem(5, '가람', '경희대학교', 'guest', true), mem(6, '시우', '경희대학교', 'guest'), mem(7, '지호', '경희대학교', 'guest'), mem(8, '민준', '경희대학교', 'guest')],
};
/* 과팅 방 42 의 원래 글(성사된 4:4 · 번호로만 묻는다) */
const GPOST64 = { id: 64, nickname: '서윤', school: '한국외국어대학교', dept: '경영학부', gender: '여', mode: 'gwating', size: 4, open_mates: false, when_pref: 'weekday_eve', area: '회기', body: '4:4 과팅 주선합니다.',
  price: 5, status: 'matched', created_at: ago(3000), expires_at: later(60), mine: false, host_joined: 4, guest_joined: 4, my_status: 'joined', my_side: 'guest', my_seat: 79, room_id: 42, waiting: 0 };
const GMSGS = [
  { id: 61, sender_no: 1, body: '안녕하세요, 다들 반가워요.', created_at: ago(130), mine: false },
  { id: 62, sender_no: 2, body: '카톡방 따로 만들까요?', created_at: ago(120), mine: false },
  { id: 63, sender_no: 5, body: '여기서 이야기해요. 장소는 회기역 근처 어떠세요?', created_at: ago(100), mine: true },
  { id: 64, sender_no: 1, body: '토요일 6시 어떠세요?', created_at: ago(90), mine: false },
];
/* 진짜 창처럼 묻는 꼴 — id=gt(새 말) · order=id.desc + limit(최근 말부터) · id=lt(이전 말) */
const pickMsgs = (all, q) => {
  const gt = Number((q.match(/(?:^|&)id=gt\.(\d+)/) || [])[1] || 0), lt = Number((q.match(/(?:^|&)id=lt\.(\d+)/) || [])[1] || 0);
  const lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 0);
  let rows = all.filter((m) => m.id > gt && (!lt || m.id < lt)).sort((a, b) => a.id - b.id);
  if (/(?:^|&)order=id\.desc(?:&|$)/.test(q)) rows = rows.reverse();
  return lim ? rows.slice(0, lim) : rows;
};
const FMSGS = [
  { id: 71, sender_no: 1, body: '안녕하세요, 매칭돼서 반가워요.', created_at: ago(6), mine: false },
  { id: 72, sender_no: 1, body: '저희 셋 다 보드게임 좋아해요.', created_at: ago(5), mine: false },
  { id: 73, sender_no: 1, body: '이번 주 토요일 어떠세요?', created_at: ago(4), mine: false },
];
const MSGS = () => {
  const all = [
    { id: 51, sender_no: 1, body: '안녕하세요, 지원해 주셔서 감사해요.', created_at: ago(20), mine: false },
    { id: 52, sender_no: 2, body: '안녕하세요! 영상 편집은 동아리에서 2년 했어요.', created_at: ago(15), mine: true },
    { id: 53, sender_no: 1, body: '좋아요. 이번 주 목요일 저녁에 한번 모일 수 있을까요?', created_at: ago(10), mine: false },
    { id: 54, sender_no: 1, body: '포트폴리오 링크 보내 드릴게요', created_at: ago(8), mine: false },
  ];
  if (st.sent) all.push({ id: 55, sender_no: 2, body: st.sent, created_at: ago(0), mine: true });
  return all;
};
const BOARDS = [
  { id: 1, slug: 'free', name: '자유게시판', description: '우리 학교 학생끼리', partition: true, qna: false, review: false, ref_board: false },
  { id: 2, slug: 'qna', name: '질문게시판', description: '답을 채택하면 답한 사람이 토큰을 받아요', partition: true, qna: true, review: false, ref_board: false },
  { id: 3, slug: 'freshman', name: '새내기게시판', description: '신입생이 묻고 선배가 답하는 곳', partition: true, qna: true, review: false, ref_board: false },
  { id: 4, slug: 'all', name: '전체 대학', description: '모든 학교가 같이 보는 곳', partition: false, qna: false, review: false, ref_board: false },
  { id: 5, slug: 'notice-talk', name: '공고 이야기', description: '장학금·활동 공고마다 나누는 이야기', partition: false, qna: true, review: false, ref_board: true },
  { id: 6, slug: 'review', name: '합격 후기', description: '합격을 인증한 학생이 남긴 후기', partition: false, qna: false, review: true, ref_board: false, anon_ok: false },
].map((b) => Object.assign({ kind: 'official', anon_ok: true, status: 'open', school_only: false, mine: false, last_post_at: ago(b.id === 3 ? 30 : 300) }, b))
  .concat([{ id: 9, slug: null, name: '동아리 홍보', description: null, kind: 'student', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'pending', reject_reason: null, school_only: true, mine: true, last_post_at: null },
    { id: 10, slug: null, name: '스터디 모집', description: null, kind: 'student', partition: false, qna: false, review: false, ref_board: false, anon_ok: true, status: 'rejected', reject_reason: '이미 비슷한 게시판이 있어요', school_only: true, mine: true, last_post_at: null }]);

/* (재설계 R8 · W02) 맡긴 값 — 과팅 67 신청(자리 83 · 토큰 3) · 보낸 지원 85(글 32 · 무료 1번 — 팀 지원 무료가 이번 주 0번 남은 까닭 · 생긴 때가 같다) · 지난 지원(글 31 · 돌려받음).
   과팅 참가 무료는 R7 사진(44 신청 시트 「무료 1번 쓰고 신청」)이 그대로 남게 한 번 남겨 둔다 */
const HOLDS = [
  { id: 702, kind: 'gating_join', ref_type: 'gating_post', ref_id: 67, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'held', created_at: ago(800) },
  { id: 701, kind: 'team_apply', ref_type: 'team_post', ref_id: 32, price: 2, d_paid: 0, d_free: 0, free_week: '2026-52', status: 'held', created_at: ago(30) },
  { id: 700, kind: 'team_apply', ref_type: 'team_post', ref_id: 31, price: 3, d_paid: 0, d_free: 3, free_week: null, status: 'returned', created_at: ago(4200) },
];
const eqOf = (q, key) => { const m = q.match(new RegExp(`(?:^|&)${key}=eq\\.([^&]*)`)); return m ? m[1] : null; };
/* (재설계 R8 · W03) 지갑 내역은 보이는 줄의 글 제목을 창마다 한 번에 묻는다(id=in.(…)) */
const inOf = (q) => { const m = q.match(/(?:^|&)id=in\.\(([\d,]+)\)/); return m ? m[1].split(',').map(Number) : null; };
/* (재설계 R9b) 장부 · 올린 인증 창 — 진짜 창처럼 묻는 꼴을 따른다(id=gt/lt · 부호 · 차례 · limit / 심사 시각 · 상태) */
const numOf = (q, re) => Number((q.match(re) || [])[1] || 0);
const pickLedger = (rows, q) => {
  const gt = numOf(q, /(?:^|&)id=gt\.(\d+)/), lt = numOf(q, /(?:^|&)id=lt\.(\d+)/), lim = numOf(q, /(?:^|&)limit=(\d+)/);
  const sign = /(?:^|&)or=\(d_paid\.gt\.0/.test(q) ? 1 : /(?:^|&)or=\(d_paid\.lt\.0/.test(q) ? -1 : 0;
  const reason = (q.match(/(?:^|&)reason=eq\.([^&]+)/) || [])[1];   // (재설계 R10 · W09) 초대 시트 「최근 30일 n/10명」 — earn:invite 줄만
  const out = rows.filter((r) => r.id > gt && (!lt || r.id < lt) && (!sign || Math.sign(r.d_paid + r.d_free) === sign) && (!reason || r.reason === reason)).sort((a, b) => b.id - a.id);
  if (/(?:^|&)order=id\.asc(?:&|$)/.test(q)) out.reverse();
  return lim ? out.slice(0, lim) : out;
};
const pickClaims = (rows, q) => {
  const after = (q.match(/(?:^|&)reviewed_at=gt\.([^&]+)/) || [])[1], st8 = (q.match(/(?:^|&)status=in\.\(([^)]*)\)/) || [])[1], lim = numOf(q, /(?:^|&)limit=(\d+)/);
  let out = rows.filter((c) => (!/(?:^|&)reviewed_at=not\.is\.null/.test(q) || c.reviewed_at) && (!after || (c.reviewed_at && Date.parse(c.reviewed_at) > Date.parse(after))) && (!st8 || st8.split(',').includes(c.status)));
  if (/(?:^|&)order=reviewed_at\.(asc|desc)/.test(q)) out = out.slice().sort((a, b) => Date.parse(a.reviewed_at) - Date.parse(b.reviewed_at) || a.id - b.id);
  if (/(?:^|&)order=reviewed_at\.desc/.test(q)) out.reverse();
  return lim ? out.slice(0, lim) : out;
};
const VIEWS = {
  cm_boards_v: () => BOARDS,
  cm_posts_v: (q) => {
    const b = eqOf(q, 'board_id'), id = eqOf(q, 'id'), ref = eqOf(q, 'ref_id'), ins = inOf(q);
    if (ref) return st.actIds[0] && ref === st.actIds[0] ? REF_POSTS() : [];
    /* (재설계 R9a · BD-08) 찾기 — or=(title.ilike."*말*",body.ilike."*말*") 의 말로 거른다 · (BD-16) 글 아래 인기 글 — id=neq · 추천 차례 · limit */
    const term = (q.match(/(?:^|&)or=\(title\.ilike\."\*(.+?)\*"/) || [])[1];
    if (term) return POSTS.filter((p) => (!b || String(p.board_id) === b) && (p.title + ' ' + p.body).includes(term)).sort((x, y) => y.id - x.id);
    const neq = (q.match(/(?:^|&)id=neq\.(\d+)/) || [])[1];
    if (neq) { const lim = Number((q.match(/(?:^|&)limit=(\d+)/) || [])[1] || 3); return [...POSTS, ...HOT_EXTRA].filter((p) => (!b || String(p.board_id) === b) && String(p.id) !== neq).sort((x, y) => y.like_count - x.like_count).slice(0, lim); }
    if (ins) return POSTS.filter((p) => ins.includes(p.id));
    /* 글 15 는 앱 자료에 있는 진짜 장학 공고에 붙인다(st.schId — 앱은 공고 이름을 앱 자료에서 다시 찾는다 · BD-05) */
    return POSTS.filter((p) => (!b || String(p.board_id) === b) && (!id || String(p.id) === id)).map((p) => (p.id === 15 && st.schId ? Object.assign({}, p, { ref_id: st.schId }) : p));
  },
  cm_comments_v: (q) => COMMENTS.filter((c) => String(c.post_id) === (eqOf(q, 'post_id') || '11')),
  cm_ref_counts_v: () => [],
  team_posts_v: (q) => {
    const a = eqOf(q, 'activity_id'), id = eqOf(q, 'id'), mine = /(?:^|&)mine=is\.true(?:&|$)/.test(q), ins = inOf(q);
    const ov = (q.match(/(?:^|&)roles=ov\.\{([^}]*)\}/) || [])[1];   // (재설계 R9a · RC-11) 역할 거르기
    return TEAMS().filter((t) => (!a || t.activity_id === a) && (!id || String(t.id) === id) && (!mine || t.mine) && (!ins || ins.includes(t.id)) && (ov == null || t.roles.some((r) => ov.split(',').includes(r))));
  },
  team_post_counts_v: () => st.actIds.map((id, i) => ({ activity_id: id, posts: i === 0 ? 2 : 1 })),
  team_cards_v: () => CARDS,
  /* 「내 모집」(재설계 R2 · R5 · RC-05) — 내 팀: 내 글 33 에 받은 지원 둘(기한 가까운 것이 위 · 맡을 역할) + 지난 신청 하나 · 내 지원: 받은 영입 제안 하나 + 보낸 지원 하나(32) + 지난 것 하나 */
  team_offers_v: () => {
    const o = (x) => Object.assign({ activity_title: null, message: null, created_at: ago(70), held_tokens: 0, held_free: false, other_school: '한국외국어대학교', other_dept: null, other_roles: [], other_skills: null, other_intro: null, other_wins: 0, role: null, ended_by: null, reason: null, answered_at: null }, x);
    return [
      o({ id: 81, kind: 'apply', post_id: 33, post_title: '교내 창업 동아리 팀원', message: '디자인 툴은 피그마를 써요. 개발은 처음이에요.', status: 'waiting', expires_at: later(48), incoming: true, other_nickname: '서진', other_dept: '경영학부', other_roles: ['디자인'], other_skills: '피그마 · 일러스트', other_wins: 1, role: '디자인' }),
      o({ id: 83, kind: 'apply', post_id: 33, post_title: '교내 창업 동아리 팀원', message: '안드로이드 앱을 하나 만들어 봤어요.', status: 'waiting', created_at: ago(200), expires_at: later(5.5), incoming: true, other_nickname: '보람', other_dept: '컴퓨터공학부', other_intro: '코틀린으로 동아리 앱을 만들었어요.', role: '개발' }),
      o({ id: 84, kind: 'apply', post_id: 33, post_title: '교내 창업 동아리 팀원', status: 'declined', reason: 'filled', created_at: ago(3000), expires_at: ago(1000), answered_at: ago(2000), incoming: true, other_nickname: '다솜', role: '디자인' }),
      o({ id: 87, kind: 'scout', post_id: 35, post_title: '교내 해커톤 팀', message: '카드 보고 연락드려요. 발표 맡아 주실 수 있을까요?', status: 'waiting', created_at: ago(120), expires_at: later(20), incoming: true, other_nickname: '하늘' }),
      o({ id: 85, kind: 'apply', post_id: 32, post_title: '마케팅 공모전 같이 나가실 분', activity_title: st.actTitle || '본보기 공모전', message: '자료 조사 맡을게요.', status: 'waiting', created_at: ago(30), expires_at: later(60), incoming: false, held_free: true, other_nickname: '다온', other_school: '경희대학교', role: '자료 조사' }),
      o({ id: 88, kind: 'apply', post_id: 36, post_title: 'UX 공모전 팀', status: 'declined', reason: 'schedule', created_at: ago(5000), expires_at: ago(3000), answered_at: ago(4000), incoming: false, held_tokens: 2, other_nickname: '유나' }),
      /* (재설계 R10 검토 · R11 사진 69) 팀에서 나간 지원 — 받아들여진 뒤 방 메뉴 「팀에서 나가기」(left_at) → 「팀에서 나감」(팀 방 › 없음) */
      o({ id: 89, kind: 'apply', post_id: 37, post_title: '영상 공모전 같이 나가요', status: 'accepted', created_at: ago(9000), expires_at: ago(7000), answered_at: ago(8000), left_at: ago(600), incoming: false, other_nickname: '하린' }),
    ];
  },
  rooms_v: () => ROOMS,
  room_plans_v: (q) => PLANS[Number(eqOf(q, 'room_id'))] || [],
  room_members_v: (q) => MEMBERS[Number(eqOf(q, 'room_id'))] || MEMBERS[41],
  room_messages_v: (q) => { const room = Number(eqOf(q, 'room_id')); return pickMsgs(room === 42 ? GMSGS : room === 41 ? MSGS() : room === 47 ? FMSGS : [], q); },
  gating_posts_v: (q) => {
    const id = eqOf(q, 'id'), ins = inOf(q);
    const all = [...GPOSTS, GPOST64, ...(st.gtExtra ? GPOSTS_EXTRA : []), ...(st.exp68 ? [GPOST68()] : [])]
      .filter((g) => (g.id !== 66 || st.mine66) && (g.id !== 68 || gtLive(g)));   // 내 글 66 은 쓰기 화면을 찍은 뒤에 생긴다(열어 둔 내 글이 있으면 쓰기 알약이 「내 글」 — GT-04) · 닫힌 68 은 오지 않는다
    if (id) return all.filter((g) => String(g.id) === id);
    if (ins) return all.filter((g) => ins.includes(g.id));
    /* 「내 과팅」(재설계 R7 · GT-04) — or=(mine.is.true,my_status.not.is.null) 꼴 그대로 · 목록은 열린 글만 · 둘 다 번호 내림차순 */
    if (/(?:^|&)or=\(/.test(q)) return all.filter((g) => g.mine || g.my_status != null).sort((a, b) => b.id - a.id);
    /* (재설계 R9b · GT-15 거르기 · GT-17 비슷한 글) 진짜 창처럼 종류·인원·때·번호 빼기로 거른다 */
    const mode = eqOf(q, 'mode'), size = eqOf(q, 'size'), gte = (q.match(/(?:^|&)size=gte\.(\d+)/) || [])[1];
    const when = (q.match(/(?:^|&)when_pref=in\.\(([^)]*)\)/) || [])[1], neq = (q.match(/(?:^|&)id=neq\.(\d+)/) || [])[1];
    return all.filter((g) => gtLive(g) && (!mode || g.mode === mode) && (!size || g.size === Number(size)) && (!gte || g.size >= Number(gte))
      && (!when || when.split(',').includes(g.when_pref)) && (!neq || g.id !== Number(neq))).sort((a, b) => b.id - a.id);
  },
  gating_seats_v: (q) => SEATS.filter((s) => String(s.post_id) === (eqOf(q, 'post_id') || '61')),
  /* (재설계 R9b · GT-16) st.gtReq — 기다리는 신청 하나 + 맺어진 신청 하나(방 47)가 자동 매칭 시트에 */
  gating_requests_v: (q) => {
    const matched = { id: 9, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'matched', created_at: ago(30), expires_at: later(100), room_id: 47 };
    if (eqOf(q, 'room_id') === '47') return [matched];
    return st.gtReq ? [{ id: 10, headcount: 3, want_school: 'any', when_pref: 'weekend_eve', status: 'waiting', created_at: ago(20), expires_at: later(80), room_id: null }, matched] : [];
  },
  my_blocks_v: () => [],
  /* (재설계 R8 · W03) 장부 — 어느 글(ref) · 맡김 번호(idem)까지(내역 줄 「팀 지원 · 마케팅 공모전 …」 · 끝 상태 · 갈 곳)
     (R9b · W04 · W10) 진짜 창처럼 id=gt/lt · 받음·씀(부호) · 차례 · limit 을 따른다(새 소식 확인이 같은 줄을 '새로 온 것'으로 다시 받지 않게) */
  token_ledger: (q) => pickLedger([
    ...(st.invited ? [{ id: 10, d_paid: 0, d_free: 10, reason: 'earn:invite', ref: 'i1', idem: 'e10', created_at: ago(2000) }] : []),   // (R10 · W09) 초대 시트 사진에서만
    { id: 9, d_paid: 0, d_free: -2, reason: 'spend:profile.peek', ref: '7', idem: null, created_at: ago(40) },
    { id: 8, d_paid: 0, d_free: 10, reason: 'earn:post.best', ref: 'post:14', idem: 'e7', created_at: ago(600) },
    { id: 7, d_paid: 0, d_free: -3, reason: 'hold:gating_join', ref: 'gating_post:67', idem: 'hold:702', created_at: ago(800) },
    { id: 6, d_paid: 0, d_free: 3, reason: 'earn:answer.accepted', ref: 'comment:99', idem: 'e6', created_at: ago(1500) },
    { id: 5, d_paid: 0, d_free: -1, reason: 'spend:apply.prep', ref: st.schId || 'sample', idem: null, created_at: ago(3000) },
    { id: 4, d_paid: 0, d_free: 3, reason: 'release:team_apply', ref: 'team_post:31', idem: 'release:700', created_at: ago(3600) },
    { id: 3, d_paid: 0, d_free: -3, reason: 'hold:team_apply', ref: 'team_post:31', idem: 'hold:700', created_at: ago(4200) },
    { id: 2, d_paid: 0, d_free: 20, reason: 'earn:win.proof', ref: 'claim:5', idem: 'e2', created_at: ago(5000) },
    { id: 1, d_paid: 0, d_free: 30, reason: 'earn:verify.done', ref: 'once', idem: 'e1', created_at: ago(9000) },
  ], q),
  /* (R8 · W02 · W03) 맡긴 값 — 과팅 67 신청(토큰 3) · 마케팅 공모전 지원(무료 1번 · 보낸 지원 85 와 같은 때) · 지난 지원(돌려받음) */
  /* (재설계 R10 · R11 사진 70) 산 것 — 결제가 켜진 날만 내역 칩 끝 「산 것」 · 주문 줄(환불 가능 · 환불 요청함 · 환불됨) */
  token_orders: () => [
    { id: 'o-3', tokens: 30, amount_krw: 3000, status: 'paid', created_at: ago(60 * 24 * 2), paid_at: ago(60 * 24 * 2), refunded_at: null, refund_requested_at: null },
    { id: 'o-2', tokens: 55, amount_krw: 5000, status: 'paid', created_at: ago(60 * 24 * 9), paid_at: ago(60 * 24 * 9), refunded_at: null, refund_requested_at: ago(60 * 24) },
    { id: 'o-1', tokens: 30, amount_krw: 3000, status: 'refunded', created_at: ago(60 * 24 * 20), paid_at: ago(60 * 24 * 20), refunded_at: ago(60 * 24 * 18), refund_requested_at: ago(60 * 24 * 19) },
  ],
  ticket_holds: (q) => {
    const status = eqOf(q, 'status'), ins = inOf(q), free = /(?:^|&)free_week=not\.is\.null(?:&|$)/.test(q);
    return HOLDS.filter((h) => (!status || h.status === status) && (!free || h.free_week) && (!ins || ins.includes(h.id))).slice().sort((a, b) => b.id - a.id);
  },
  /* (R8 · W06) 올린 인증·제보 — 확인 중 하나 · 들어온 것 하나 · 반려 하나 */
  earn_claims: (q) => pickClaims([
    { id: 6, kind: 'fix_report', title: '마감일이 공고와 달라요', status: 'pending', reason: null, tokens: 0, created_at: ago(200), reviewed_at: null },
    { id: 5, kind: 'win_proof', title: '본보기 재단 장학생 선발', status: 'approved', reason: null, tokens: 20, created_at: ago(6000), reviewed_at: ago(5000) },
    { id: 4, kind: 'link_tip', title: '단과대 장학 게시판', status: 'rejected', reason: '이미 있는 게시판이에요', tokens: 0, created_at: ago(9000), reviewed_at: ago(8000) },
  ], q),
  unlocks: () => [], member_badges: () => [],
};
const RPC = {
  member_me: () => ({ member: st.member ? Object.assign({}, st.member, { gating: !!st.gating }) : null, doc: null }),   // gating = 과팅 프로필이 있나(0014 · 재설계 R7)
  /* (재설계 R8 · 0014) 받는 법 줄마다 오늘 받은 수 used · 한 번짜리를 받았나 done · 확인 중 수 claims_pending · 맡긴 것은 맡긴 값에서 센다 */
  wallet_me: () => {
    const held = HOLDS.filter((h) => h.status === 'held');
    return { paid: st.paid || 0, free: st.free, held: held.length, held_tokens: held.reduce((k, h) => k + h.d_paid + h.d_free, 0), badges: 1, packs: st.packs || [], claims_pending: 1,
      /* 값은 글마다 올린 사람이 정한다(2026-12-04) — 종류마다 이번 주 무료 횟수 · 처음 골라 둘 값만 서버가 준다 */
      kinds: [['gating_join', '과팅 참가 신청', 1, 5, 1], ['gating_open', '과팅 글 열기', 1, 5, 1], ['team_apply', '팀 지원', 2, 2, 0], ['team_scout', '팀 영입 제안', 1, 3, 1]]
        .map(([kind, label, weekly_free, default_price, free_left]) => ({ kind, label, weekly_free, default_price, free_left })),
      prices: { 'price.max': 20, 'apply.prep': 1, 'essay.draft': 6, 'review.read': 3, 'profile.peek': 2, 'match.extra': 5, 'post.bump': 3, 'nick.change': 10 },
      /* 서버 차례(값 큰 순 · 이름 순) — 길 없는 셋(가게 리뷰 · 장소 제안 · 팀 활동 완료)은 0014 가 값 0 이라 오지 않는다 · 초대 · 첫 로그인은 와도 앱이 줄을 세우지 않는다 */
      earn: [['verify.done', 30, 0, '학교 확인 완료', 1, true], ['win.proof', 20, 0, '합격 인증', 0, false], ['review.write', 15, 2, '합격 후기 작성', 0, false],
        ['invite', 10, 0, '친구 초대', 0, false], ['link.tip', 10, 0, '새 공고·게시판 링크 제보 채택', 0, false], ['post.best', 10, 1, '베스트 글', 1, false],
        ['map.review_visit', 5, 3, '방문 인증 리뷰', 0, false], ['welcome', 5, 0, '첫 로그인', 1, true], ['answer.accepted', 3, 5, '채택된 답변', 2, false],
        ['fix.report', 3, 0, '틀린 정보 알리기 확인', 0, false], ['review.read_share', 1, 20, '내 후기가 열람됨', 0, false]]
        .map(([key, tokens, per_day, label, used, done]) => ({ key, tokens, per_day, label, used, done })),
      week_resets_at: nextKstMonday() };   // (재설계 R10 · W12) 다 쓴 무료 줄 「월요일 0시에 다시」
  },
  gating_me: () => st.gating,
  room_send: (b) => { st.sent = b.p_body; return 55; },
  room_read: () => null,
  invite_code_me: () => 'K7MP2Q',   // (재설계 R10 · W09) 서버가 처음 부를 때 만든 6자(본보기)
  gating_join_code_make: () => 'c0ffee00c0ffee00c0ffee00c0ffee00',
};
/* 사진 자리에 넣는 본보기 그림(사람 사진이 아니다 — 자리만 보인다) */
const AVATAR = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#dfe5f0"/><circle cx="48" cy="38" r="17" fill="#9aa8c2"/><path d="M14 96c2-22 16-32 34-32s32 10 34 32z" fill="#9aa8c2"/></svg>';
/* (재설계 R9b · GT-14) 과팅 사진 자리 — 같은 그림에 제 크기(480×600)를 적어 둔다(크기 없는 SVG 는 그릴 때 크기를 몰라 표식 그림이 일그러진다) */
const GT_PHOTO = AVATAR.replace('viewBox="0 0 96 96"', 'width="480" height="600" viewBox="0 0 96 120" preserveAspectRatio="xMidYMid slice"').replace('<rect width="96" height="96"', '<rect width="96" height="120"').replace('M14 96c', 'M14 120c').replace('cy="38"', 'cy="62"');

function startFake() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const [p, query = ''] = req.url.split('?');
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        let body = null;
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'); } catch (e) { body = null; }
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const send = (code, obj) => { res.writeHead(code, Object.assign({ 'content-type': 'application/json' }, cors)); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
        if (req.method === 'OPTIONS') return send(204);
        if (p === '/auth/v1/user') return send(200, { id: UID, email: 'sample@test.kr' });
        if (p.startsWith('/storage/v1/object/authenticated/')) { res.writeHead(200, Object.assign({ 'content-type': 'image/svg+xml' }, cors)); return res.end(p.includes('/gating/') ? GT_PHOTO : AVATAR); }
        const m = p.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
        if (m) return send(200, worstify(RPC[m[1]] ? RPC[m[1]](body || {}) : null));
        const v = p.match(/^\/rest\/v1\/([a-z_]+)$/);
        if (v && VIEWS[v[1]] && req.method === 'GET') return send(200, worstify(VIEWS[v[1]](decodeURIComponent(query))));
        return send(200, []);
      });
    });
    srv.listen(0, () => resolve(srv));
  });
}
const setStr = (src, key, val) => src.replace(new RegExp(`(\\b${key}:\\s*)'[^']*'`), `$1'${val}'`);
/* 앱 사본은 실행이 끝나면 지운다(2026-12-22 · verify-social 과 같은 까닭 — 사본마다 data/ 까지 통째라 쌓이면 디스크가 찬다) */
const APP_COPIES = [];
function dropAppCopies() {
  while (APP_COPIES.length) { const d = APP_COPIES.pop(); try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* 이미 없음 */ } }
}
process.on('exit', dropAppCopies);
function makeAppCopy(fakePort) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handaejang-social-shots-'));
  APP_COPIES.push(dir);
  for (const f of fs.readdirSync(ROOT)) {
    if (['.git', 'node_modules', 'verify', 'proposals', 'collector', 'supabase', '_admin', 'server', 'docs', 'tools'].includes(f)) continue;
    fs.cpSync(path.join(ROOT, f), path.join(dir, f), { recursive: true });
  }
  const origin = `http://localhost:${fakePort}`;
  const edit = (file, fn) => fs.writeFileSync(path.join(dir, file), fn(fs.readFileSync(path.join(dir, file), 'utf8')));
  edit('supabase-config.js', (s) => setStr(setStr(s, 'url', origin), 'anonKey', 'anon-test-key'));
  edit('social-config.js', (s) => setStr(s, 'endpoint', origin + '/worker'));
  edit('index.html', (s) => s.replace('https://*.supabase.co', `https://*.supabase.co ${origin}`));
  if (!fs.readFileSync(path.join(dir, 'social-config.js'), 'utf8').includes(origin)) throw new Error('social-config.js 의 endpoint 를 바꾸지 못했습니다');
  return dir;
}
function serve(dir) {
  return new Promise((resolve) => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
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

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const fake = await startFake();
  const app = await serve(makeAppCopy(fake.address().port));
  const base = `http://localhost:${app.address().port}/`;
  const browser = await chromium.launch({ executablePath: EXE });
  const done = [];
  const failed = [];
  const open = async (signedIn) => {
    const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(([seed, auth]) => {
      if (!localStorage.getItem('handaejang.v1')) localStorage.setItem('handaejang.v1', seed);
      if (auth && !localStorage.getItem('handaejang.auth')) localStorage.setItem('handaejang.auth', auth);
    }, [JSON.stringify(SEED), signedIn ? JSON.stringify({ accessToken: TOKEN, refreshToken: 'r-1', expiresAt: Date.now() + 3000000, userId: UID, email: 'sample@test.kr' }) : null]);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await bootGone(page);
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => { if (typeof notifyMaybeAskConsent === 'function') window.notifyMaybeAskConsent = () => {}; if (typeof closeNotifyPanel === 'function') closeNotifyPanel(); }).catch(() => {});
      await page.waitForTimeout(500);
    }
    return { ctx, page };
  };
  /* 한 장이 안 찍혀도 나머지는 찍는다 — 못 찍은 것은 끝에 이름으로 말한다 */
  const step = async (page, name, fn) => {
    try {
      if (fn) await fn();
      await page.waitForTimeout(700);
      await page.evaluate(() => document.querySelectorAll('.toast, #toast, #chat-hint').forEach((t) => { t.hidden = true; })).catch(() => {});   // 잠깐 뜨는 알림·말풍선은 화면을 가려 뺀다
      await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 84 });   // PNG 20장은 14MB — 저장소에 두기엔 무겁다
      done.push(name);
    } catch (e) { failed.push(name + ' — ' + String(e && e.message || e).split('\n')[0]); }
  };
  const closeSheets = (page) => page.evaluate(() => { if (typeof closeSheet === 'function') closeSheet(); }).then(() => page.waitForTimeout(400));
  const tab = (page, label) => page.click(`.sc-tabs .sc-tab:has-text("${label}")`);
  const nav = (page, name) => page.click(`.nav-item[data-nav="${name}"]`);

  try {
    /* ① 로그인 전 · 학교 확인 전 */
    {
      const { ctx, page } = await open(false);
      await step(page, '01-login-gate', () => nav(page, 'community'));
      await ctx.close();
    }
    {
      const { ctx, page } = await open(true);
      await step(page, '02-before-verify', () => nav(page, 'community'));
      await step(page, '03-verify-sheet', () => page.click('[data-sc="verify"]'));
      await ctx.close();
    }
    /* (재설계 R7 · GT-06) 과팅 문턱 카드 — 성인 확인 전(지금 할 줄 하나 + 단추) · 성인 확인 뒤 과팅 프로필 전(✓ 둘 + 폼이 카드 바로 밑) */
    for (const [name, member] of [['41-gating-gate', Object.assign({}, MEMBER, { adult: false })], ['42-gating-profile', MEMBER]]) {
      st.member = member; st.gating = null;
      const { ctx, page } = await open(true);
      await step(page, name, async () => { await nav(page, 'community'); await page.waitForTimeout(700); await tab(page, '과팅'); });
      await ctx.close();
    }
    /* ② 학교 확인을 마친 학생 */
    st.member = MEMBER;
    /* 사진은 올린 뒤 운영자 확인 중(재설계 R9b · GT-19 — 프로필 미리 보기의 「확인 중」 꼬리표 · 앞 사진에는 내 사진이 나오지 않는다) */
    st.gating = { gender: '남', class_year: 22, intro: '영화 보고 러닝하는 걸 좋아해요.', tags: ['영화', '러닝'], photo_path: 'gating/me/1.jpg', photo_status: 'pending' };
    const { ctx, page } = await open(true);
    const act = await page.evaluate(async () => {
      if (typeof loadActivities === 'function') await loadActivities();
      const list = ((typeof activitiesForMe === 'function' ? activitiesForMe() : []) || []);
      const pick = list.length ? list : (typeof liveActivities !== 'undefined' ? liveActivities : []) || [];
      return pick.slice(0, 2).map((n) => ({ id: n.id || n.url, url: n.url, title: n.title }));
    }).catch(() => []);
    st.actIds = act.map((a) => a.id);
    st.actTitle = act[0] ? String(act[0].title).slice(0, 28) : '';
    /* (재설계 R4) 글 15 를 붙일 진짜 장학 공고 · 「게시판 ›」 시트의 새 글 점 — 이 기기에서 새내기게시판을 그 글보다 앞서 봤다고 적어 둔다(처음 보는 게시판은 점이 없다) */
    st.schId = await page.evaluate(() => { const s = allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:')); return s ? String(s.id) : ''; }).catch(() => '');
    await page.evaluate((u) => localStorage.setItem('cm-seen-board:' + u, JSON.stringify({ 3: new Date(Date.now() - 600 * 60000).toISOString() })), UID);

    await step(page, '04-board-hot', () => nav(page, 'community'));
    /* 칩 줄 오른쪽 「게시판 ›」 시트(재설계 R2 — 내 글·저장한 글·게시판 만들기·신청 상태가 목록 위에서 여기로) */
    await step(page, '22-boards-sheet', () => page.click('[data-cm="board-sheet"]'));
    await closeSheets(page);
    await step(page, '05-board-free', () => page.click('#cm-boards .chip:has-text("자유게시판")'));
    /* 글은 시트가 아니라 새 화면이다(2026-12-22 재설계 R1 · #screen-cpost) — 06-post-sheet.jpg 는 그 전(시트) 모습으로 남긴다(조사 문서들이 가리킨다) */
    /* (재설계 R9a · BD-08) 칩 줄 오른쪽 돋보기 → 목록 자리에 찾기(둥근 칸 · 범위 칩 · 찾은 말 굵게) */
    await step(page, '47-board-find', async () => { await page.click('#cm-find-btn'); await page.waitForTimeout(300); await page.fill('#cm-find-q', '도서관'); await page.waitForTimeout(900); });
    await page.click('#cm-find .sc-find-x').catch(() => {});
    await page.waitForTimeout(400);
    await step(page, '06-post', () => page.click('.sc-post[data-cm="open"]'));
    /* (BD-16 · BD-17) 글 머리 ⋮ 왼쪽 종(새 댓글 알림) · 댓글 밑 「자유게시판 인기 글」 셋 */
    await step(page, '48-post-hot', () => page.evaluate(() => appScrollTo(appScroller().scrollHeight)));
    /* 글 머리줄 ⋮ → 메뉴 시트(재설계 R3 · S8 — 신고·차단은 본문 밖 이 시트에) */
    await step(page, '24-post-menu', () => page.click('#cpost-acts [data-cm="post-menu"]'));
    await closeSheets(page);
    await page.click('#screen-cpost .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* 댓글 자리(재설계 R4 · BD-11) — 내가 막은 사람의 댓글 · 지운 댓글은 회색 한 줄 · 그 밑 남의 답글은 그대로 · 글쓴이 이름은 강조색 · 아래 댓글 줄 한 줄(BD-01) */
    await step(page, '29-post-comments', async () => { await page.click('.sc-post[data-cm="open"][data-id="12"]'); await page.waitForTimeout(700); await page.evaluate(() => appScrollTo(appScroller().scrollHeight)); });
    await page.click('#screen-cpost .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* 쓰기는 가운데 알약 → 쓰기 화면(재설계 R3 · D3 · #screen-cwrite — 전에는 목록 위 「글쓰기」 → 시트) */
    await step(page, '07-compose', () => page.click('#sc-fab'));
    /* (재설계 R9a · BD-09) 몸 첫 줄 「자유게시판 ⌄」 → 어느 게시판에(최근 쓴 곳 · 고정한 게시판 · 다른 게시판) */
    await step(page, '49-compose-board', () => page.click('#cm-wboard'));
    await closeSheets(page);
    await page.click('#screen-cwrite .sub-back').catch(() => {});
    await page.waitForTimeout(500);

    await step(page, '08-team-list', () => tab(page, '팀 모집'));
    /* (재설계 R9a · RC-11) 「찾기·거르기」 그림 → 시트(찾기 칸 · 역할 · 우리 학교 글만 · 차례) → 적용하면 칩 줄 밑 「… ×」 */
    await step(page, '50-team-filter', async () => { await page.click('#tm-find-btn'); await page.waitForTimeout(400); await page.click('#tm-froles .chip[data-v="기획"]'); await page.click('#tm-froles .chip[data-v="영상"]'); });
    await step(page, '51-team-filtered', () => page.click('#detail-sheet [data-tm="f-apply"]'));
    await page.evaluate(() => { tm.filter = { q: '', roles: [], school: false, order: 'new' }; tm.posts = null; tm.at = {}; tmRender(); }).catch(() => {});
    await page.waitForTimeout(700);
    /* (RC-15) 「팀 구해요」 — 머리 「내 카드 · 제안 받는 중 ›」 · 역할 칩 · 카드 줄(단추 하나) → 카드 상세 → 영입 제안(제안할 팀 · 받는 사람 · 한마디 · 값) */
    await step(page, '52-team-cards', () => page.click('#tm-subs .chip[data-v="cards"]'));
    await step(page, '53-team-card', () => page.click('#tm-cards .tm-card-row[data-id="201"]'));
    await step(page, '54-team-scout', () => page.click('#detail-sheet [data-tm="scout"]'));
    await closeSheets(page);
    await page.click('#tm-subs .chip[data-v="posts"]').catch(() => {});
    await page.waitForTimeout(600);
    /* 「내 모집 ›」 → 「내 모집」 화면(#screen-cmine · 재설계 R2 — 옛 「받은·보낸 신청」 칩 · R5 — 글자 탭 「내 팀 · 내 지원」 · 내 글 카드 + 그 글의 신청) */
    await step(page, '23-team-mine', () => page.click('.sc-slot [data-tm="mine"]'));
    /* (재설계 R5 · RC-05) 「내 지원」 탭 — 받은 영입 제안(할 일) → 보낸 지원(기다림 · 거두기) → 지난 신청(접힘) */
    await step(page, '31-team-mine-apply', () => page.click('#tm-mtab-apply'));
    /* (재설계 R10 검토 · R11) 지난 신청을 펼치면 팀에서 나간 지원은 「팀에서 나감」(팀 방 › 없음 · 다시 지원할 수 없다) */
    await step(page, '69-team-left', async () => { await page.click('#tm-mpane .tm-past summary'); await page.waitForTimeout(300); await page.evaluate(() => { const d = document.querySelector('#tm-mpane .tm-past'); if (d) appScrollTo(d.getBoundingClientRect().top + appScroller().scrollTop - 120); }); });
    await page.click('#tm-mtab-team').catch(() => {});
    await page.waitForTimeout(400);
    /* (RC-12) 거절은 까닭 시트 — 칩 하나(기본 「말하지 않을게요」) + 「거절하기」 */
    await step(page, '32-team-decline', () => page.click('#tm-mpane .tm-offer [data-tm="decline"]'));
    await closeSheets(page);
    await page.click('#screen-cmine .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* (RC-01) 목록 줄을 누르면 모집 글 화면(#screen-cteam — 이름표-값 · 본문 전체 · 아래 행동 막대) · 지원은 그 막대에서(RC-03) */
    await step(page, '30-team-post', () => page.click('#tm-body .sc-post[data-id="31"]'));
    await step(page, '09-team-apply', () => page.click('#cteam-foot [data-tm="apply"]'));
    await closeSheets(page);
    /* 모자랄 때 그 자리(재설계 R3 · W07) — 지원 시트를 닫지 않고 「n개 모자라요 · 토큰 받는 법 ›」 */
    st.free = 1;
    await step(page, '26-team-apply-short', async () => { await page.evaluate(() => scLoadWallet()); await page.click('#cteam-foot [data-tm="apply"]'); });
    await closeSheets(page);
    st.free = 37;
    await page.evaluate(() => scLoadWallet());
    await page.click('#screen-cteam .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await step(page, '10-team-compose', () => page.click('#sc-fab'));
    /* (RC-07) 커뮤니티에서도 공고를 붙인다 — 「공고 고르기 ›」 → 고르기 시트(갈래 칩 · 이름 찾기 · 저장한 것만) */
    await step(page, '33-team-pick', () => page.click('#tm-ref-row [data-tm="ref-pick"]'));
    await closeSheets(page);
    await page.click('#screen-cwrite .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* (재설계 R10 · RC-13 · RC-09 · RC-10) 내 글 ⋮ 「고치기」 — 같은 쓰기 틀이 그 글로 채워진다(역할마다 −/+ · 진행 「둘 다」 · 지역) */
    await step(page, '64-team-edit', async () => {
      await page.click('#tm-body .sc-post[data-id="33"]');
      await page.waitForTimeout(900);
      await page.click('#cteam-acts [data-tm="my-menu"]');
      await page.waitForTimeout(400);
      await page.click('#detail-sheet .sc-menu-item[data-tm="edit"]');
      await page.waitForTimeout(500);
      await page.evaluate(() => { const r = document.getElementById('tm-needs-row'); if (r) appScrollTo(r.getBoundingClientRect().top + appScroller().scrollTop - 220); });
    });
    await page.click('#screen-cwrite .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await page.click('#screen-cteam .sub-back').catch(() => {});
    await page.waitForTimeout(500);

    await step(page, '11-gating-list', () => tab(page, '과팅'));
    await step(page, '13-gating-compose', () => page.click('#sc-fab'));
    /* 값이 나가는 쓰기는 「열기」가 값 확인 시트를 연다(재설계 R3 · S11 — 값 줄은 단추 바로 위) */
    await step(page, '27-gating-confirm', async () => { await page.fill('#gt-body-in', '토요일 저녁 회기에서 가볍게 만나요'); await page.click('#sc-write-go'); });
    await closeSheets(page);
    await page.click('#screen-cwrite .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* 여기부터 열어 둔 내 글(66 · 신청 2)이 있다 — 「내 과팅」의 답할 것 · 쓰기 알약은 「내 글」(GT-04) */
    st.mine66 = true;
    await page.evaluate(() => { gt.posts = null; gt.mine = null; gtRender(); }).catch(() => {});
    await page.waitForTimeout(700);
    /* (재설계 R7 · GT-01) 과팅 글은 시트가 아니라 화면(#screen-cgate — 조건 목록 · 자리판 · 아래 행동 막대) — 12-gating-sheet.jpg 는 그 전(시트) 모습으로 남긴다(조사 문서들이 가리킨다) */
    await step(page, '38-gating-post', () => page.click('#gt-list .gt-row[data-id="61"]'));
    /* (GT-02 · GT-07) 자리 칸 → 사람 시트 — 연 적 없는 프로필은 「프로필 더 보기 · 사진 있음 · 토큰 2」 · 맨 밑 「신고」·「차단」 */
    await step(page, '39-gating-seat', () => page.click('#cgate-body .gt-cell[data-seat="72"]'));
    await closeSheets(page);
    /* (재설계 R9b · GT-14) 값을 내고 연 프로필의 사진 — 보는 사람 닉네임·오늘 날짜를 비스듬히 얹은 그림(canvas) + 「보호 중」 */
    await step(page, '59-gating-seat-photo', async () => { await page.click('#cgate-body .gt-cell[data-seat="71"]'); await page.waitForSelector('#detail-sheet canvas.sc-photo', { timeout: 4000 }); });
    await closeSheets(page);
    /* (GT-08) 신청 시트 — 값 줄은 단추 위 · 「안 되면 돌아와요 · M.DD까지」는 단추 바로 아래 · 「돌아가기」 없음 */
    await step(page, '44-gating-apply', () => page.click('#cgate-foot [data-gt="apply"]'));
    await closeSheets(page);
    await page.click('#screen-cgate .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* (GT-04) 칩 줄 오른쪽 「내 과팅 n ›」 → 「내 과팅」 화면(내 프로필 줄 · 답할 것 · 기다리는 것 · 성사) */
    await step(page, '40-gating-mine', () => page.click('#gt-mine-btn'));
    /* (재설계 R9b · GT-19) 「내 프로필 ›」 쓰기 화면 — 맨 위 미리 보기 두 칸(모두에게 · 값을 낸 사람·성사된 사람 — 사진 「확인 중」) */
    await step(page, '60-gating-profile-edit', () => page.click('#cmine-body .gt-prof-row[data-gt="profile"]'));
    /* (재설계 R10 · GT-13) 같은 화면 아래 「피하기」 칩 셋 · 뜻 한 줄 */
    await step(page, '65-gating-avoid', () => page.evaluate(() => { const g = document.getElementById('gt-avoid'); if (g) appScrollTo(g.getBoundingClientRect().top + appScroller().scrollTop - 300); }));
    await page.click('#screen-cwrite .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await page.click('#screen-cmine .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* (GT-04 · GT-16 자리) 목록 맨 위 「자동 매칭」 줄 → 시트(옛 칩 「자동 매칭」의 판) */
    await step(page, '43-gating-match', () => page.click('#gt-match-row'));
    await closeSheets(page);
    /* (재설계 R9b · GT-15) 열린 글이 여섯 개를 넘으면 맨 위에 거르기 칩 — 「학팅」·「3:3+」를 고른 목록 */
    st.gtExtra = true;
    await page.evaluate(() => { gt.posts = null; gtRender(); }).catch(() => {});
    await page.waitForTimeout(900);
    await step(page, '57-gating-filter', async () => {
      await page.click('#gt-filter .chip[data-g="mode"][data-v="hakting"]');
      await page.waitForTimeout(600);
      await page.click('#gt-filter .chip[data-g="size"][data-v="3"]');
    });
    await page.click('#gt-filter .chip[data-g=""]').catch(() => {});
    await page.waitForTimeout(600);
    /* (GT-17) 목록을 보는 사이 기한이 지난 글을 열면 「닫힌 글이에요 · 글 더 보기」 + 같은 종류·인원의 「비슷한 글」 */
    st.exp68 = new Date(Date.now() + 6000).toISOString();
    await page.evaluate(() => { gt.posts = null; gtRender(); }).catch(() => {});
    await page.waitForTimeout(Math.max(0, Date.parse(st.exp68) - Date.now()) + 800);
    await step(page, '58-gating-closed', async () => { await page.click('#gt-list .gt-row[data-id="68"]'); await page.waitForSelector('#gt-similar:not([hidden])', { timeout: 4000 }); });
    await page.click('#screen-cgate .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    st.gtExtra = false;
    /* (GT-16) 자동 매칭 — 기다리는 신청(고른 것 칩 · 「다음 공개 때에 맺어요 · M.DD까지」 · 취소) + 맺어진 신청(대화방 열기) */
    st.gtReq = true;
    await page.evaluate(() => { gt.requests = null; gt.reqAt = 0; }).catch(() => {});
    await step(page, '61-gating-match-wait', () => page.click('#gt-match-row'));
    await closeSheets(page);
    st.gtReq = false;
    await page.evaluate(() => { gt.requests = null; gt.reqAt = 0; if (typeof gtMatchRowFill === 'function') gtMatchRowFill(); }).catch(() => {});

    /* 대화·지갑은 탭이 아니다(재설계 R2 · D1·D4) — 머리줄 대화 단추 → 대화 목록 화면 · 토큰 알약 → 지갑 시트 → 「지갑 전체」 화면.
       14-rooms.jpg · 16-wallet.jpg · 17-wallet-earn.jpg 는 그 전(탭) 모습으로 남긴다(조사 문서들이 가리킨다) */
    await step(page, '14-rooms-screen', () => page.click('#sc-chat'));
    /* (재설계 R6 · CH-01~06) 방은 시트가 아니라 화면 — 머리 아래 원래 글 띠 · 날짜 알약 · 「여기부터 안 읽음」 · 아래 입력 줄 */
    await step(page, '15-room', () => page.click('#crooms-body .sc-room-row[data-room="41"]'));
    await step(page, '35-room-menu', () => page.click('#croom-acts [data-sc="room-menu"]'));
    await closeSheets(page);
    await step(page, '36-msg-menu', () => page.click('#sc-msgs .sc-msg[data-msg="53"]', { button: 'right' }));   // 길게 누르기와 같은 메뉴(오른쪽 클릭)
    await closeSheets(page);
    /* (재설계 R10 · CH-09) 머리 띠의 약속 칩 → 「약속」 시트(바꾸기 · 지우기) · 입력칸 왼쪽 ＋ → 정하기 시트(날짜 칩 · 시각 · 장소) */
    await step(page, '66-room-plan', () => page.click('#croom-plan .sc-plan-chip'));
    await closeSheets(page);
    await step(page, '67-room-plan-set', () => page.click('#sc-room-form [data-sc="plan-open"]').then(() => page.waitForTimeout(300)).then(() => page.click('#detail-sheet [data-sc="plan-edit"]')));
    await closeSheets(page);
    await page.click('#screen-croom .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* 과팅 방 — 원래 글 띠 「과팅 · 4:4 · 회기 · 평일 저녁 · 성사」 · 만나기 전에 확인할 것 · 받는 쪽 경고 한 줄(CH-06) */
    await step(page, '37-room-gating', () => page.click('#crooms-body .sc-room-row[data-room="42"]'));
    await page.click('#screen-croom .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    /* (재설계 R9a · CH-15 · CH-14) 첫 매칭 방 — 원래 글 띠 아래 「만나기 전에 확인할 것 ⌄ · 차단 · 신고 · ✕」(펼침) → 「신고」 = 말 고르기(동그라미 · 「다음 n」) */
    await step(page, '55-room-first', async () => { await page.click('#crooms-body .sc-room-row[data-room="47"]'); await page.waitForTimeout(900); await page.click('#croom-first [data-sc="room-safe"]'); });
    await step(page, '56-room-pick', async () => { await page.click('#croom-first [data-sc="room-report"]'); await page.waitForTimeout(400); await page.click('#sc-msgs .sc-msg[data-msg="72"]'); await page.click('#sc-msgs .sc-msg[data-msg="73"]'); });
    await page.click('#croom-acts [data-sc="pick-off"]').catch(() => {});
    await page.waitForTimeout(300);
    await page.click('#screen-croom .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await page.click('#screen-crooms .sub-back').catch(() => {});
    await page.waitForTimeout(500);

    /* (재설계 R8 · W01 · W02 · W03 · W05 · W06) 지갑 시트의 잔액 카드 알약 「맡긴 토큰 2 ›」·「확인 중 1 ›」 → 맡긴 토큰 시트 · 지갑 전체의 받는 법 줄 · 내역 한 줄 · 올린 인증·제보 */
    await step(page, '16-wallet-sheet', () => page.click('#sc-purse'));
    await step(page, '45-wallet-holds', () => page.click('#detail-sheet [data-sc="holds-open"]'));
    await page.click('#detail-sheet [data-sc="back"]').catch(() => {});
    await page.waitForTimeout(500);
    await step(page, '17-wallet-page', () => page.click('#detail-sheet [data-sc="wallet-all"]'));
    await step(page, '17-wallet-page-end', () => page.evaluate(() => { const s = typeof appScroller === 'function' ? appScroller() : document.getElementById('app'); s.scrollTop = s.scrollHeight; }));
    /* (재설계 R9b · W04 · W20) 「내역」 머리 — 이번 달 한 줄(받음 · 씀) · 칩 「전체 · 받음 · 씀」 · 그 밑 줄(20줄씩 · 맨 밑 「더 보기」) */
    await step(page, '63-wallet-ledger', () => page.evaluate(() => { const s = appScroller(), h = document.getElementById('cwallet-led-h'); s.scrollTop += h.getBoundingClientRect().top - 90; }));
    await step(page, '46-wallet-claims', async () => { await page.evaluate(() => appScrollTo(0)); await page.click('#cwallet-body [data-sc-balance] [data-sc="claims-open"]'); });
    await closeSheets(page);
    /* (재설계 R9b · W14) 충전 시트 — 결제는 꺼진 채다: 이 사진에서만 화면 안 스위치(socialPayConfigured)를 가짜로 켜고 꾸러미 셋을 준다(설정 파일은 사본도 안 바꾼다 · 「결제」는 누르지 않는다 · 돈 0원) */
    await page.click('#screen-cwallet .sub-back').catch(() => {});   // ‹ = 지갑 전체를 연 지갑 시트로 돌아간다 — 그 시트는 닫고 결제를 켠 뒤 새로 연다
    await page.waitForTimeout(500);
    await closeSheets(page);
    st.packs = [{ key: 'pack_s', tokens: 30, price_krw: 3000, label: '토큰 30개' }, { key: 'pack_m', tokens: 55, price_krw: 5000, label: '토큰 55개' }, { key: 'pack_l', tokens: 120, price_krw: 10000, label: '토큰 120개' }];
    await page.evaluate(() => { window.__payOff = window.socialPayConfigured; window.socialPayConfigured = () => true; return scLoadWallet(); }).catch(() => {});
    await step(page, '62-wallet-charge', async () => {
      await page.click('#sc-purse');
      await page.waitForTimeout(600);
      await page.click('#detail-sheet [data-sc="wallet-pay"]');
      await page.waitForTimeout(500);
      await page.click('#sc-packs .sc-pack[data-key="pack_m"]');
    });
    await closeSheets(page);
    /* (재설계 R10 · W13 · R11) 산 것 — 같은 가짜 결제 스위치 안에서 지갑 전체 내역 칩 「산 것」 → 주문 줄 셋(환불 가능 · 환불 요청함 · 환불됨) */
    st.paid = 85;   // 산 토큰이 남아 있어야 「환불 가능」 줄이 선다(이미 요청한 55 를 빼고 30 — R10 검토 scOrderState)
    await page.evaluate(() => scLoadWallet()).catch(() => {});
    await step(page, '70-wallet-orders', async () => {
      await page.click('#sc-purse');
      await page.waitForTimeout(600);
      await page.click('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(900);
      await page.click('#sc-led-picks .chip[data-v="buy"]');
      await page.waitForTimeout(700);
      await page.evaluate(() => { const h = document.getElementById('cwallet-led-h'); if (h) appScrollTo(h.getBoundingClientRect().top + appScroller().scrollTop - 90); });
    });
    await page.click('#screen-cwallet .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await closeSheets(page);
    st.paid = 0;
    st.packs = null;
    await page.evaluate(() => { window.socialPayConfigured = window.__payOff; return scLoadWallet(); }).catch(() => {});
    /* (재설계 R10 · W09) 받는 법 「친구 초대 +10 ›」 → 초대 시트(큰 글자 코드 · 「초대 링크 보내기」 · 최근 30일 n/10명 · 받은 코드 넣기) */
    st.invited = true;
    await step(page, '68-wallet-invite', async () => {
      await page.click('#sc-purse');
      await page.waitForTimeout(600);
      await page.click('#detail-sheet [data-sc="wallet-all"]');
      await page.waitForTimeout(900);
      await page.click('#cwallet-body [data-sc="earn"][data-key="invite"]');
    });
    await closeSheets(page);
    st.invited = false;
    await page.click('#screen-cwallet .sub-back').catch(() => {});
    await page.waitForTimeout(500);
    await closeSheets(page);

    /* ③ 공고 쪽에 붙는 자리 */
    if (act[0]) {
      await step(page, '18-activity-cards', async () => { await nav(page, 'activities'); await page.waitForTimeout(900); });
      await step(page, '19-activity-sheet-team', async () => {
        await page.evaluate((u) => openActivityDetail(u), act[0].url);
        await page.waitForTimeout(1200);
        await page.evaluate(() => { const a = document.querySelector('#detail-sheet .sc-attach'); if (a) a.scrollIntoView({ block: 'center' }); });
      });
      /* 「이야기」의 「전체 보기」 → 공고 모아 보기 화면(재설계 R4 · BD-05 — ‹ = 이 공고 시트 · 쓰기 알약 「이야기 쓰기」) */
      await step(page, '28-ref-screen', () => page.click('#detail-sheet .sc-attach [data-cm="ref-all"]'));
      await page.click('#screen-cref .sub-back').catch(() => {});
      await page.waitForTimeout(800);
      /* (재설계 R5 · RC-08) 「팀원 모집」의 「전체 보기」 → 같은 화면의 「팀원 모집」 탭(그 공고의 모집 글 · 알약 「모집 글 쓰기」) */
      await step(page, '34-ref-team', () => page.click('#detail-sheet .sc-attach [data-tm="ref-all"]'));
      await page.click('#screen-cref .sub-back').catch(() => {});
      await page.waitForTimeout(800);
      await closeSheets(page);
    } else failed.push('18·19 — 본보기로 쓸 활동 공고를 못 찾았다');
    await step(page, '20-apply-gate', async () => {
      await page.evaluate(() => applyTo(allScholarships().find((x) => x && x.id && !String(x.id).startsWith('act:'))));
      await page.waitForTimeout(900);
    });
    await closeSheets(page);
    /* 신고 시트 — 까닭이 하나도 골라지지 않은 채 열리고 「신고 보내기」는 꺼진 꼴(재설계 S8 · 2026-12-19 R0) · 글 화면 ⋮ 메뉴에서 연다(R3) */
    await step(page, '21-report-sheet', async () => {
      await nav(page, 'community');
      await page.waitForTimeout(500);
      await tab(page, '게시판');
      await page.waitForTimeout(700);
      await page.click('.sc-post[data-cm="open"]');
      await page.waitForTimeout(900);
      await page.click('#cpost-acts [data-cm="post-menu"]');   // 글 화면 머리줄 ⋮ → 메뉴 시트 → 신고(재설계 R3)
      await page.waitForTimeout(400);
      await page.click('#detail-sheet [data-sc="report"][data-type="post"]');
    });
    await ctx.close();
  } finally {
    await browser.close();
    fake.close(); app.close();
  }
  console.log(`찍은 화면 ${done.length}장 → ${OUT}`);
  done.forEach((n) => console.log('  ' + n + '.jpg'));
  if (failed.length) { console.log(`못 찍은 화면 ${failed.length}장`); failed.forEach((n) => console.log('  ✗ ' + n)); }
  process.exit(failed.length ? 1 : 0);
})();

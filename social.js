/* ============================================================
   한대장 — 커뮤니티 뼈대 (2026-11-28 개발자 지시 — 커뮤니티 · 팀 모집 · 과팅/학팅 · 토큰 지갑)
   ------------------------------------------------------------
   이 파일은 **문턱과 공용 부품**이다: 서버와 말하기 · 학교 확인 · 지갑 · 대화방 · 신고·차단 ·
   공고 시트에 끼워 넣는 줄. 화면 셋은 따로 있다 —
     social-community.js(게시판) · social-team.js(팀 모집) · social-gating.js(과팅·학팅).

   다른 화면과 다른 원칙 넷
     ① `social-config.js` 의 endpoint 가 비면 **요청 0건 · 화면에 아무것도 안 나온다**
        (아래 탭도 이 파일이 그때 가서 만든다 — index.html 에는 단추가 없다).
     ② 무엇을 볼 수 있고 쓸 수 있는지는 **여기가 아니라 서버(Supabase)** 가 정한다
        (supabase/migrations/0009~0013 — 읽기는 창, 쓰기는 함수). 이 파일이 잘못돼도 남의 방·
        익명 글쓴이·남의 지갑은 안 열린다. 그래서 여기서는 서버가 준 것을 그리기만 한다.
     ③ 앱이 보내는 것은 **닉네임·학과·글·말·사진**뿐이다. 장학금 프로필(성적·소득구간·특별자격·
        주민번호·계좌)은 이 파일들이 읽지도 보내지도 않는다 — 관문 verify/verify-social.js 가 요청 본문을 센다.
     ④ 토큰 값은 서버 표가 정본이다(wallet_me 가 준 값표를 보여 줄 뿐 · 숫자를 여기 박지 않는다).
        지원·신청 값(티켓)은 **글을 올린 사람이 정한다**(2026-12-04 개발자 지시) — 고를 수 있는 위와 처음 골라 둘 값만 서버가 준다.

   되돌리지 말 것
   · 글·모집 글에 닉네임·학교·학과를 **보내지 않는다** — 서버가 회원 행에서 적는다(사칭 경로).
   · 대화는 폴링이다(4초 → 8 → 16 → 30초 · 숨으면 정지). 웹소켓은 SDK·CSP wss 가 필요해 안 쓴다(2026-09-21 결정).
   · 사진은 올리기 전에 기기에서 다시 그린다(scShrinkImage) — 위치 정보(EXIF)가 딸려 나가지 않게.
   · 화면 부품은 app.js 것을 쓴다 — `$`·`esc`·`toast`·`openSheetShell`·`closeSheet`·`openAuthSheet`.

   설계: docs/designs/social.md
   ============================================================ */

const SC_ROOM_POLL_MS = [4000, 8000, 16000, 30000];
const SC_ROOM_IDLE_STEP_MS = 60000;      // 이만큼 새 말이 없으면 한 단계 느리게
const SC_INBOX_POLL_MS = 30000;
/* 대화방(2026-12-23 재설계 R6 · CH-05) — 처음엔 **최근 말부터** 받는다(전에는 가장 오래된 100개부터라 큰 방은 최근 말이 몇 번의 확인 뒤에 떴다).
   처음 받는 수 = 안 읽은 말 + 10(「여기부터 안 읽음」이 받은 말 안에 들게) · 적어도 50 · 많아도 200 · 위로 굴리면 50개씩 이어 받는다 · 확인 한 번에 새 말 100개까지 */
const SC_ROOM_FIRST = [50, 200];
const SC_ROOM_OLDER = 50;
const SC_ROOM_NEW_MAX = 100;
const SC_HOLD_MS = 450;                   // 말 길게 누르기(CH-03) — 이만큼 누르고 있으면 말 메뉴 · 손가락이 SC_HOLD_SLOP 넘게 움직이면 취소(굴리는 중이다)
const SC_HOLD_SLOP = 10;
/* (재설계 R10 · 0014) created_at — 방이 생긴 때(첫 줄 「팀 지원이 수락됐어요」 · 들어옴 줄의 1분 문턱 · CH-08) · muted — 내가 이 방 알림을 껐나(CH-10) ·
   last_deleted — 마지막 말을 지웠나(목록 줄 「지운 말이에요」 · CH-13) · 🔴 켜는 날 0014 필수(옛 서버는 칸이 없어 400) */
const SC_ROOM_COLS = 'id,kind,ref_id,title,people,last_body,last_at,last_mine,unread,closed_at,created_at,muted,last_deleted';
/* blocked_by_me = 내가 막은 사람(0014 · R6 — 나를 막은 사람은 드러나지 않는다) · (R10) last_read_id — 읽음 「1」(CH-07 · 서버가 보는 사람이 볼 수 있는 말로 깎아 준다) ·
   joined_at · left_at — 들어옴·나감 줄(CH-08) */
const SC_MEMBER_COLS = 'no,nickname,school,side,me,gone,blocked_by_me,last_read_id,joined_at,left_at';
const SC_MSG_COLS = 'id,sender_no,body,created_at,mine,deleted';   // (R10 · CH-13) deleted — 지운 말(본문은 창이 비워 준다 · 「지운 말이에요」)
const SC_PLAN_COLS = 'id,at,place,set_no,created_at,cancelled_at,mine';   // (R10 · CH-09) 방 약속 — 정한 사람은 방 자리 번호
const SC_DEL_MS = 10 * 60000;       // (CH-13) 내 말 지우기는 보낸 지 10분 안(서버 room_message_delete 와 같은 수)
const SC_SYS_JOIN_MS = 60000;       // (CH-08) 방이 생긴 뒤 1분 안에 들어온 처음 사람들은 「들어왔어요」를 적지 않는다(과팅은 여럿이 한꺼번에 들어온다)
const SC_ROOM_SIDE_MS = 8000;       // (R10) 방 사람·약속·지운 말은 새 말 묻기 두 번에 한 번꼴(8초에 한 번까지) — 말이 뜸해 묻기가 느려지면(16초·30초) 그때마다
const SC_SYS_FOLD = 3;              // (CH-08) 같은 줄(들어옴·나감)이 셋 넘게 이어지면 첫 줄 + 「외 n」으로 접는다
const SC_PLAN_DAYS = 14;            // (CH-09) 약속 날짜 칩 — 오늘부터 두 주(서버는 60일까지 받는다)
const SC_MUTE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 16h12l-1.5-2.5V10a4.5 4.5 0 0 0-7.3-3.5"/><path d="M7.6 8.6c-.1.5-.1.9-.1 1.4v3.5L6 16"/><path d="M10 19a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/></svg>';
const SC_PLUS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14"/></svg>';
const SC_NICK_RE = /^[가-힣a-zA-Z0-9]{2,10}$/;
/* 대화에서 연락처를 적으면 **한 번 멈춰 세운다**(막지는 않는다 — 공개 글은 서버가 막는다) · 남의 말이 이것에 걸리면 받는 쪽 화면에만 경고 한 줄(CH-06 · 재설계 R6 — 둘은 짝) */
const SC_CONTACT_RE = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|카톡|카카오|인스타|텔레그램|@[a-z0-9_.]{3,}/i;
const SC_REPORT_REASONS = ['욕설·비방', '광고·도배', '연락처·외부유도', '사칭·허위', '음란·불쾌', '기타'];
/* 고른 까닭 밑 한 줄 뜻(S8 · BD-07 — 한 곳). 처음엔 숨고 고른 하나만 보인다 · 까닭이 늘면 여기에도(검사가 짝을 잰다) */
const SC_REPORT_HINT = {
  '욕설·비방': '욕하거나 사람을 깎아내려요',
  '광고·도배': '홍보하거나 같은 말을 되풀이해요',
  '연락처·외부유도': '전화번호·메신저 아이디·바깥 링크로 불러내요',
  '사칭·허위': '다른 사람·기관인 척하거나 사실이 아니에요',
  '음란·불쾌': '성적이거나 보기 불쾌해요',
  '기타': '덧붙일 말에 까닭을 적어 주세요',
};
/* 공개되는 글의 연락처 — 🔴 서버 social_has_contact(0009)와 **같은 규칙**만 둔다(쓰기 화면이 칠 때 잠그는 데 쓴다 · S7).
   넓게 잡으면(「카카오」 낱말 …) 서버가 받는 글을 앱이 막는다 — 대화방의 '한 번 멈춤'(SC_CONTACT_RE)과는 다른 일이다.
   loose = 글·댓글(공고·기사 링크는 된다) · strict = 모집 글·과팅 글·카드(링크 전부 안 됨). 검사(verify-social [4])가 SQL 과 글자를 대조한다 */
const SC_CONTACT_PUB = {
  loose: /01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}|open\.kakao|kakao\.com|instagram\.com|t\.me\/|\.link\//i,
  strict: /01[016789][-. ]?[0-9]{3,4}[-. ]?[0-9]{4}|open\.kakao|kakao\.com|instagram\.com|t\.me\/|\.link\/|https?:\/\//i,
};
/* 돌아올 수 있는 값(맡기는 값 — ticket_hold)을 받는 종류. 그 밖의 값(후기 열람 · 끌어올리기 · 프로필 보기 · 닉네임 · 매칭 추가 · 신청 준비 · 현상금)은 쓰면 사라진다(S11 동사 둘) */
const SC_HOLD_KINDS = ['team_apply', 'team_scout', 'gating_join', 'gating_open'];
/* 값 줄의 뒤쪽 — 언제 쓰이고 언제 돌아오나(13-2 「남긴 것」: 토큰이 얼마 나가고 언제 돌아오는지). 글자는 서버 규칙(0012 · 0013 — 사흘 · 성사)과 같다 */
const SC_COST_TAIL = {
  team_apply: '받아 주면 쓰이고, 거절이나 사흘 무응답이면 돌아와요',
  team_scout: '받아 주면 쓰이고, 거절이나 사흘 무응답이면 돌아와요',
  gating_join: '성사되면 쓰이고, 안 되면 돌아와요',
  gating_open: '성사되면 쓰이고, 그 전에 닫으면 돌아와요',
};
const SC_LIST_TTL_MS = 30000;   // 탭을 오갈 때 이 안이면 목록을 다시 받지 않는다(S2 — 다시 받는 길은 당겨서 새로고침)
const SC_NEWS_EVERY = 2;        // 새 소식 — 대화는 30초 틱마다 · 나머지(내 글 · 신청 · 과팅)는 두 틱마다(60초 · S12)
/* 위 글자 탭은 **콘텐츠 셋**(2026-12-22 재설계 R2 · synthesis S2 · D1 기준 틀 B) — 대화·지갑은 탭이 아니다.
   대화는 머리줄의 말풍선 단추 → 대화 목록 화면(#screen-crooms) · 지갑은 머리줄의 토큰 알약 → 그 자리 지갑 시트(W11) → 「지갑 전체」 화면(#screen-cwallet) · D4.
   🔴 탭을 다시 다섯으로 늘리지 말 것 — 세 탭이 한 문법(칩 → 목록 → 쓰기)이라야 화면마다 '내 것'이 같은 자리(머리줄)에 있다 */
const SC_TABS = [['board', '게시판'], ['team', '팀 모집'], ['gating', '과팅']];
/* 받는 법 → 그 일로 가는 길(W05 의 한 곳 — 지갑 시트의 「지금 할 수 있는 셋」과 지갑 전체의 받는 법 줄이 같이 쓴다). 여기 있는 규칙만 줄이 선다(없는 새 규칙은 숨긴다 —
   길이 생기면 한 줄 더한다) · can() 이 참일 때만 보인다(할 수 없는 줄은 숨김 — 「받았어요」는 can 과 상관없이 아래로). go(back, from) — back 은 지갑 시트로 돌아가는 법(시트를 갈아 끼울 때) · from 은 누른 줄.
   🔴 값·이름은 서버 표(earn_rules)가 준다 — 여기는 '어디로 가나'만. 길 없는 규칙(가게 리뷰 · 장소 제안 · 팀 활동 완료)은 넣지 않는다(서버도 값 0 — 0014) ·
      친구 초대는 W09(코드·링크) 전까지 넣지 않는다(초대받은 사람이 적는 길이라 '+10 ›'을 눌러 받는 줄이 아니다 — 지갑 전체의 작은 글자 단추가 그 길) ·
      남이 해 주는 것(내 후기가 열람됨)은 go 없이 보이기만(누르지 않는 줄 — 지갑 시트 「지금 할 수 있는 셋」에는 안 든다) */
const SC_EARN_GO = {
  'verify.done': { can: () => !sc.me, go: () => scVerifyOpen() },
  'win.proof': { can: () => scVerified(), go: (back) => scClaimOpen({ kind: 'win_proof' }, back) },
  'link.tip': { can: () => scVerified(), go: (back) => scClaimOpen({ kind: 'link_tip' }, back) },
  'map.review_visit': { can: () => scVerified(), go: (back) => scClaimOpen({ kind: 'receipt' }, back) },
  'fix.report': { can: () => scVerified(), go: (back) => scClaimOpen({ kind: 'fix_report' }, back) },
  /* (재설계 R8 · W05) 게시판의 일 — 합격 후기 쓰기(합격 인증이 없으면 cmCompose 가 「합격 인증 올리기」 시트로) · 베스트 글 → 인기 목록 · 채택된 답변 → 질문게시판 */
  'review.write': { can: () => scVerified() && typeof cmCompose === 'function', go: (back, from) => cmCompose({ slug: 'review' }, from) },
  'post.best': { can: () => scVerified(), go: () => scEarnBoard('') },
  'answer.accepted': { can: () => scVerified(), go: () => scEarnBoard('qna') },
  'review.read_share': { can: () => scVerified(), go: null },
  /* (재설계 R10 · W09 · D13) 친구 초대 — 내 초대 코드 · 「초대 링크 보내기」(?invite=<코드>) · 「받은 코드 넣기」(학교 확인 14일 안). 닉네임 적기 길은 지웠다 */
  invite: { can: () => scVerified(), go: (back) => scInviteCodeOpen(back) },
};
/* 맡긴 값의 종류 이름(W02 · W03 — 맡긴 토큰 시트의 꼬리표 · 내역 줄의 「무엇」 한 곳) */
const SC_HOLD_LABEL = { team_apply: '팀 지원', team_scout: '영입 제안', gating_join: '과팅 참가', gating_open: '과팅 글' };
const SC_CLAIM_KINDS = [
  ['win_proof', '합격 인증', '합격·선정 화면이나 문서 사진을 올리면 운영자가 확인해요'],
  ['receipt', '방문 영수증', '가게 이름과 날짜가 보이는 영수증 사진 · 카드 번호는 가리고 찍어 주세요'],
  ['link_tip', '새 공고·게시판 제보', '앱에 없는 장학금·활동 게시판 주소를 알려 주세요'],
  ['fix_report', '틀린 정보 알리기', '마감일이 다르거나 링크가 안 열리는 공고를 알려 주세요'],
];
/* 올린 인증·제보의 종류 이름(W06 시트) — 올리기 칩 넷 + 서버가 받는 장소 제안(0010 earn_claims.kind · 앱에서 올리는 길은 없다) */
const SC_CLAIM_LABEL = Object.assign(Object.fromEntries(SC_CLAIM_KINDS.map((k) => [k[0], k[1]])), { map_suggest: '장소 제안' });
const SC_LEDGER_LABEL = {
  buy: '토큰 구매', refund: '환불', revoke: '적립 회수', bounty: '현상금', bounty_back: '현상금 돌려받음',
  'spend:bounty': '현상금 걸기', 'spend:nick.change': '닉네임 바꾸기', 'spend:post.bump': '글 끌어올리기',
  'spend:review.read': '합격 후기 열람', 'spend:profile.peek': '과팅 프로필 보기', 'spend:match.extra': '매칭 추가 신청',
  'spend:apply.prep': '공고 신청 준비', 'spend:essay.draft': 'AI 지원서 초안',
};

const sc = {
  armed: false,        // 커뮤니티 화면을 한 번이라도 열었는가 — 그전에는 서버에 아무것도 묻지 않는다
  user: '',            // 지금 사본이 누구 것인가(계정이 바뀌면 전부 잊는다)
  me: null,            // member_me 의 member
  doc: null,           // 가장 최근에 낸 서류
  meLoaded: false,
  wallet: null,        // wallet_me
  walletSeq: 0,        // 지갑 전체 화면을 그린 차례 — 받아 오는 사이 다시 그렸거나 나갔으면 늦게 온 내역을 그리지 않는다(R5 검토 ③)
  balStale: false,     // 지갑 전체의 잔액 카드가 낡았다(시트가 떠 있는 동안 지갑이 바뀌었다) — 시트를 닫고 초점이 돌아오면 그때 고친다(scBalanceSync)
  holdsLast: null,     // 맡긴 토큰 시트에 마지막으로 받은 것 — 다시 열면 바로 그린다(scHoldsOpen)
  tab: 'board',
  rooms: null,
  room: null,          // 떠 있는 대화방(방 화면 #screen-croom 이 보일 때만 · 덮이면 화면 객체에 맡긴다 — scRoomPause) — scShowRoom 이 짓는다
  roomSeq: 0,          // 방 화면에 그리는 차례 — 받아 오는 사이 다른 방을 열었거나 다시 그렸으면 늦게 온 답을 그리지 않는다(R5 검토 ③)
  roomsPastOpen: false,   // 대화 목록의 「지난 대화 n」을 펼쳐 두었나(다시 그려도 그대로)
  roomsPick: 'all',    // 대화 목록의 걸러 보기 칩(CH-11 · 전체 · 팀 · 과팅 · 안 읽음 — 이 기기 메모리에만 · 계정이 바뀌면 전체)
  barOff: {},          // 첫 방 「차단 · 신고」 막대를 ✕ 로 접은 방(CH-15 · 방 번호 → true · 이 기기 메모리에만)
  holdEat: 0,          // 말을 길게 눌러 메뉴를 연 때(손을 떼면 뗀 때로 다시) — 그 손을 뗄 때 오는 누름이 막 뜬 메뉴의 줄을 누르지 않게 잠깐 먹는다
  holdDown: false,     // 메뉴를 연 손가락이 아직 눌려 있나 — 오래 누르다 떼도 먹는 창이 뗀 때부터 열리게
  inboxTimer: null,
  inboxBusy: false,    // 새 소식 확인이 서버를 기다리는 중 — 그 사이 scInboxStart 가 둘째 고리를 세우지 않게(R3 검토)
  verify: { mode: 'mail', sent: '', err: '' },
  codeTimer: null,     // 학교 메일 번호의 남은 시간을 세는 시계(scCodeTick · GT-06)
  seq: 0,              // 시트 번호 — 서버에 다녀온 사이 닫힌 시트를 다시 채우지 않게
  reopen: null,        // 지금 뜬 시트를 다시 여는 법(신고 뒤 돌아갈 곳)
  back: null,
  drafts: {},          // 쓰다 만 글(이 기기의 메모리에만)
  hasNew: false,       // 안 읽은 말이 있는가
  roomsErr: null,
  roomsSig: '',        // 대화 목록 화면에 지금 그려진 것 — 30초 확인에서 바뀐 것이 없으면 다시 그리지 않는다(줄에 있던 초점이 날아가지 않게)
  backTo: '',          // 결제·본인확인 창에서 돌아온 곳(#community/<탭> · 'wallet' = 지갑 시트) — 다 그린 뒤에 한 번 쓴다(scBackTab)
  asked: false,        // 밖에서 탭(·칩)을 정해 커뮤니티를 열었다(scGoTab — 공고 시트 「전체 보기」 …) — 처음 그릴 때 기억한 탭·칩으로 덮지 않는다(한 번 쓰고 지운다)
  nav: [],             // 안쪽 화면 쌓기 — 어디서 왔는지(화면 · 보던 자리 · 다시 열 시트) · scNav/scNavBack
  page: {},            // 안쪽 화면마다 지금 그려진 것 { key, draw, leave } — 같은 화면이 다른 것으로 덮였으면 돌아올 때 다시 그린다
  sheetHold: null,     // 다시 연 공고 시트의 보던 자리 — 뒤늦게 붙는 커뮤니티 줄이 자리를 밀어내도 되돌린다(scSheetHoldApply)
  press: null,         // 지금 누른 단추(누름 하나 동안만) — 이 누름이 여는 시트는 닫으면 초점을 이 단추로 돌려준다(scSheet → app-sheet.js sheetOpenerFrom · S14)
  write: null,         // 쓰기 화면(#screen-cwrite)에 지금 떠 있는 것 { key, title, go, body, ready, cost, send, done } — scWriteOpen
  confirmRun: null,    // 확인 시트(scConfirm)의 주 단추가 할 일
  seen: null,          // 새 소식 — 본 것 장부(이 기기 sc-seen:<계정>) · scSeenLoad
  news: null,          // 새 소식 — 받아 온 것 { cmMine, at, tick, toasted, first, rebase } · scNewsCheck
};

/* ---------------- 서버와 말하기 ---------------- */
function scMyId() { const u = typeof authUser === 'function' ? authUser() : null; return u ? u.userId : ''; }
function scOn() { return typeof socialConfigured === 'function' && socialConfigured() && typeof signedIn === 'function' && signedIn(); }
function scVerified() { return !!(sc.me && sc.me.nickname && !sc.me.expired && !sc.me.suspended); }

/* 서버 함수 부르기(쓰기는 전부 이 길) · 창 읽기 */
function scRpc(fn, args) {
  return sbAuthed('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} });
}
function scList(view, query) {
  return sbAuthed('/rest/v1/' + view + (query ? '?' + query : ''));
}
/* 커뮤니티 서버(워커) — 학교 메일 인증 · 결제·본인확인 확정. 학생 토큰을 붙여 부른다 */
async function scWorker(path, body) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token) return { ok: false, status: 401, json: { error: 'login' } };
  try {
    const res = await fetch(String(SOCIAL_CONFIG.endpoint).replace(/\/+$/, '') + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body || {}),
    });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, json };
  } catch (e) {
    return { ok: false, status: 0, json: { error: 'network' } };
  }
}

/* 서버가 말한 까닭(영문 낱말)을 학생이 읽을 말로. 🔴 서버 응답의 details 는 화면에 옮기지 않는다(운영 원칙 10). */
const SC_ERR = [
  [/login/, '다시 로그인해 주세요'],
  [/not_verified/, '학교 확인을 먼저 마쳐 주세요'],
  [/reverify/, '학교 확인 기간이 지났어요. 다시 확인해 주세요'],
  [/need_nickname/, '닉네임을 먼저 정해 주세요'],
  [/suspended/, '이용이 잠시 멈춘 계정이에요'],
  [/need_adult/, '성인 확인을 먼저 마쳐 주세요'],
  [/need_gating_profile|not_ready/, '과팅 프로필을 먼저 만들어 주세요'],
  [/no_tokens/, '토큰이 모자라요'],
  [/bad_price/, '값을 다시 골라 주세요'],
  [/declined_before/, '이 글에는 다시 지원할 수 없어요'],   // 이 글의 팀장이 거절한 지원(0014 team_apply · D23)
  [/bad_roles/, '역할은 6개까지 골라요'],                    // 모집 글 역할 수(0012 team_roles_ok = social-team.js TM_ROLE_MAX · RC-07) — bad_role 보다 앞에(글자가 겹친다)
  [/bad_role/, '맡을 역할을 다시 골라 주세요'],             // 그 글이 찾지 않는 역할로 지원(0014 team_apply · RC-03)
  [/bad_reason/, '거절 까닭을 다시 골라 주세요'],           // 정해진 낱말 밖의 거절 까닭(0014 team_offer_answer · RC-12)
  /* (재설계 R10 · 0014 P1 서버) */
  [/role_full/, '그 역할 자리는 다 찼어요'],               // 다 찬 역할로 지원 · 받기(RC-09)
  [/bad_needs/, '역할마다 인원을 다시 정해 주세요'],
  [/bad_mode/, '진행 방식을 다시 골라 주세요'],
  [/bad_area/, '지역은 20자까지 적어요'],
  [/need_below/, '들어온 사람보다 줄일 수 없어요'],         // 고치기(RC-13)
  [/post_full/, '자리가 다 찬 글이에요'],                   // 다시 열기(RC-13)
  [/bad_activities/, '찾는 공고는 5개까지예요'],
  [/too_late/, '보낸 지 10분이 지난 말은 지울 수 없어요'],  // CH-13
  [/bad_time/, '지금부터 60일 안의 때를 골라 주세요'],      // CH-09
  [/bad_place/, '장소는 20자까지 적어요'],
  [/cannot_join/, '열 수 없는 링크예요 · 친구에게 새 링크를 받아 주세요'],                   // 친구 부르기 링크(GT-11 · D21 — 까닭을 가린다)
  [/bad_avoid/, '피하기를 다시 골라 주세요'],
  [/not_paid/, '결제되지 않은 주문이에요'],                 // 환불 요청(W13)
  [/^used$/, '산 토큰을 쓴 주문은 환불할 수 없어요'],
  [/rate:refunds/, '환불 요청은 한 시간에 세 번까지예요'],
  [/bad_nickname/, '닉네임은 2~10자의 한글·영문·숫자로 정해 주세요'],
  [/nickname_taken/, '이미 쓰는 닉네임이에요'],
  [/not_school/, '학교 메일(ac.kr)이 아니에요'],
  [/bad_email/, '이메일 주소를 다시 확인해 주세요'],
  [/wrong_code/, '번호가 맞지 않아요'],
  [/expired/, '기한이 지났어요. 다시 시도해 주세요'],
  [/too_many/, '여러 번 틀렸어요. 번호를 다시 받아 주세요'],
  [/no_code/, '먼저 인증 번호를 받아 주세요'],
  [/email_taken/, '이미 다른 계정에서 인증한 이메일이에요'],
  [/idv_taken/, '이미 다른 계정에서 확인한 사람이에요'],
  [/idv_failed/, '본인확인을 마치지 못했어요. 다시 시도해 주세요'],
  [/mail/, '메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요'],
  [/doc_pending/, '확인을 기다리는 서류가 있어요'],
  [/claim_exists/, '이미 낸 인증이에요'],
  [/need_file/, '사진을 함께 올려 주세요'],
  [/contact/, '연락처·링크는 대화방에서만 적을 수 있어요'],
  [/board_pending/, '승인을 기다리는 게시판 신청이 있어요'],
  [/board_exists/, '같은 이름의 게시판이 이미 있어요'],
  [/bad_name/, '이름은 2~20자, 운영자·공지 같은 낱말 없이 정해 주세요'],   // 서버(board_request)는 글자 수와 예약 낱말 둘 다에 이 까닭을 낸다
  [/board_closed/, '글을 쓸 수 없는 게시판이에요'],
  [/anon_off/, '이 게시판은 익명으로 쓸 수 없어요'],
  [/need_badge/, '이 공고 합격 인증 뒤에 후기를 쓸 수 있어요'],
  [/review_exists/, '이 공고에는 이미 후기를 썼어요'],
  [/bounty_off/, '채택·현상금이 없는 게시판이에요'],
  [/has_comments/, '답이 달린 현상금 글은 지울 수 없어요'],
  [/accepted/, '채택된 답은 지울 수 없어요'],
  [/already_answered/, '이미 답한 것이에요'],
  [/not_author/, '글쓴이만 할 수 있어요'],
  [/own_target/, '내 글에는 할 수 없어요'],
  [/offer_exists|seat_exists/, '이미 신청했어요'],
  [/other_school/, '글쓴이와 같은 학교만 지원할 수 있어요'],
  [/post_closed/, '마감된 글이에요'],
  [/blocked/, '차단한 사이라 할 수 없어요'],
  [/room_closed|not_member/, '닫힌 대화방이에요'],
  [/side_full/, '자리가 다 찼어요'],
  [/side_gender/, '팀 성별이 달라 앉을 수 없어요'],
  [/side_school/, '같은 팀은 같은 학교여야 해요'],
  [/same_school/, '학팅은 다른 학교끼리 만나요'],
  [/same_dept/, '과팅은 다른 학과끼리 만나요'],
  [/mates_closed/, '같은 팀 합류를 받지 않는 글이에요'],
  [/cannot_invite/, '이 닉네임은 초대할 수 없어요'],
  [/has_readers/, '읽은 사람이 있는 후기는 지울 수 없어요'],
  [/host_cannot_leave/, '주선자는 글을 닫아 주세요'],
  [/gender_fixed/, '성별은 바꿀 수 없어요'],
  [/bad_pack|no_price/, '지금은 살 수 없어요'],
  [/invite_late/, '학교 확인 뒤 14일이 지났어요'],
  [/invite_used/, '초대한 사람은 한 번만 적을 수 있어요'],
  [/not_found/, '찾지 못했어요'],
  [/rate:codes/, '여러 번 틀렸어요. 내일 다시 시도해 주세요'],   // 틀린 초대 코드 · 부르기 링크의 하루 상한(0015)
  [/rate:requests/, '이미 짝을 찾는 중인 요청이 있어요'],
  [/rate:gating_posts/, '열어 둔 과팅 글이 이미 있어요'],
  [/rate:bump/, '끌어올리기는 한 글에 하루 한 번이에요'],
  [/rate:blocks/, '차단한 사람이 너무 많아요'],   // 차단 상한(0009 block_by_target · 0014 room_block — 숫자는 서버가 정한다)
  [/rate/, '너무 자주 했어요. 잠시 후 다시 시도해 주세요'],
  [/23514|violates check/, '입력한 값이 규칙에 맞지 않아요'],
];
function scErrCode(res) {
  const j = (res && res.json) || {};
  return String(j.error || j.message || j.code || '');
}
/* (재설계 R11 · R7 검토가 넘긴 문구) 서버 낱말은 같은데 분야마다 다른 글자 — 과팅은 「신청」, 팀은 「지원」(declined_before 는 팀·과팅 둘 다 낸다 · D23) */
const SC_ERR_AREA = { gating: [[/declined_before/, '이 글에는 다시 신청할 수 없어요']] };
function scErrText(res, area) {
  if (res && res.status === 0) return '인터넷 연결을 확인해 주세요';
  const code = scErrCode(res) || (res && res.status === 401 ? 'login' : '');
  for (const [re, text] of (area && SC_ERR_AREA[area]) || []) if (re.test(code)) return text;
  for (const [re, text] of SC_ERR) if (re.test(code)) return text;
  return '문제가 생겼어요. 잠시 후 다시 시도해 주세요';
}
/* 까닭에 맞는 다음 걸음 — 학교 확인이 필요하면 확인 시트로, 토큰이 모자라면 그 자리에서 지갑 시트로(W11 — 보던 화면을 떠나지 않는다) */
function scFail(res) {
  const code = scErrCode(res);
  const text = scErrText(res);
  if (/not_verified|reverify|need_nickname/.test(code)) { toast(text); scVerifyOpen(); return; }
  if (/need_adult/.test(code)) { toast(text); scAdultOpen(); return; }
  if (/no_tokens/.test(code)) { toast(text, { label: '지갑', run: () => scWalletSheet() }); return; }
  toast(text);
}

async function scLoadMe() {
  if (!scOn()) { sc.me = null; sc.doc = null; sc.meLoaded = true; return null; }
  const res = await scRpc('member_me');
  if (res.ok && res.json) { sc.me = res.json.member || null; sc.doc = res.json.doc || null; sc.meLoaded = true; }
  else if (!sc.meLoaded) { sc.me = null; sc.doc = null; sc.meLoaded = true; }
  if (sc.me && sc.me.nickname && typeof scInviteApply === 'function') scInviteApply();   // (R10 · W09) 링크로 받은 초대 코드 — 학교 확인·닉네임 뒤 한 번
  return sc.me;
}
async function scLoadWallet() {
  if (!scOn()) { sc.wallet = null; return null; }
  const res = await scRpc('wallet_me');
  if (res.ok && res.json) sc.wallet = res.json;
  scDrawPurse();
  scBalanceSync();   // 지갑 전체의 잔액 카드도 같은 값으로(맡긴 토큰을 거둔 뒤 「맡긴 토큰 3 ›」이 남지 않게 · W01)
  return sc.wallet;
}
function scTokens() { return sc.wallet ? (sc.wallet.paid || 0) + (sc.wallet.free || 0) : 0; }
/* (재설계 R11 · break-ui) 셈·잔액 숫자는 천 단위 쉼표(「12,939」 · 「1,284」 — 앱의 원 금액 scPackWon 과 같은 ko-KR) · 맨 숫자 「토큰 12939」를 그리지 않는다.
   🔴 공고 시트 아래 커뮤니티 줄(D18 승인 화면 — cmAttach 「댓글 n · 언제」)은 그대로 둔다(바꾸려면 시안 먼저) */
function scN(n) { return Math.floor(Number(n) || 0).toLocaleString('ko-KR'); }
function scPrice(key) { return sc.wallet && sc.wallet.prices && sc.wallet.prices[key] != null ? Number(sc.wallet.prices[key]) : null; }
/* 지원·신청 값 — 올리는 사람이 정한다. 종류(팀 지원 · 영입 제안 · 과팅 열기 · 참가 신청)마다 이번 주 무료 횟수가 있고, 남아 있으면 값 대신 그것부터 쓴다 */
function scKind(kind) { return (sc.wallet && (sc.wallet.kinds || []).find((k) => k.kind === kind)) || null; }
function scFreeLeft(kind) { const k = scKind(kind); return k ? Number(k.free_left || 0) : 0; }
function scDefaultPrice(kind) { const k = scKind(kind); return k ? Number(k.default_price || 0) : 0; }
function scPriceMax() { const n = scPrice('price.max'); return n == null ? 0 : n; }
const SC_PRICE_STEPS = [0, 1, 2, 3, 5, 10, 15, 20];   // 고르기 쉬운 칸 — 위(price.max)는 서버가 정한다
/* 값을 고르는 칩 — 0(값 없음)부터 서버가 허락한 위까지. 처음 골라 둘 값도 서버 표에서 온다 */
function scPriceChips(group, kind, picked, name, keep) {
  const max = scPriceMax();
  const first = Math.min(picked != null ? Number(picked) : scDefaultPrice(kind), max);
  const steps = SC_PRICE_STEPS.filter((n) => n <= max);
  if (!steps.includes(first)) { steps.push(first); steps.sort((a, b) => a - b); }
  /* 쓰던 글처럼 기억한 값(같은 조건으로 다시 열기 — GT-17 · R9b)이 고르기 쉬운 칸 밖이면(토큰 4 …) 그 칸도 세운다 — 안 세우면 골라진 칩이 없다 */
  const kept = keep ? Number(scDraft(keep)) : NaN;
  if (keep && scDraft(keep) !== '' && Number.isInteger(kept) && kept >= 0 && kept <= max && !steps.includes(kept)) { steps.push(kept); steps.sort((a, b) => a - b); }
  return scChips(group, steps.map((n) => [n, n ? `토큰 ${n}` : '값 없음']), first, name, keep);
}
function scPriceTag(price) { const p = Number(price) || 0; return `<span class="sc-tag">${p ? `토큰 ${p}` : '값 없음'}</span>`; }

/* ---------------- 디자인 부품 (2026-12-05 개선 — 설계 docs/designs/social.md 13절) ---------------- */
/* 값 꼬리표 — 글 줄의 오른쪽에 붙는 **티켓 반쪽**. 그 글에서 가장 먼저 봐야 할 것(올린 사람이 정한 값)을 회색 줄글에서 꺼냈다.
   눈으로는 「지원 값 / 3 / 토큰」 석 줄, 화면 낭독기에는 한 문장(aria-label)으로 읽힌다. */
function scStub(label, price) {
  const p = Number(price) || 0;
  return `<span class="sc-stub ${p ? '' : 'free'}" role="img" aria-label="${esc(label)} ${p ? `토큰 ${p}` : '없음'}">
    <small>${esc(label)}</small><b>${p || '없음'}</b>${p ? '<i>토큰</i>' : ''}</span>`;
}
/* 점 — 몇 중 몇(자리 · 이번 주 무료 횟수). 숫자 글자보다 한눈에 들어오고, 낭독기에는 글로 읽힌다 */
function scPips(total, filled, label) {
  const t = Math.max(0, Math.min(12, Number(total) || 0)), f = Math.max(0, Math.min(t, Number(filled) || 0));
  let dots = '';
  for (let i = 0; i < t; i++) dots += `<i class="${i < f ? 'on' : ''}"></i>`;
  return `<span class="sc-pips" role="img" aria-label="${esc(label)}">${dots}</span>`;
}
/* 기다리는 동안 — 글자 「불러오는 중」 대신 앱의 뼈대(interactions.js skeletonRows). 없으면 글자로 물러난다 */
function scSkel(n) {
  if (typeof skeletonRows !== 'function') return '<div class="empty">불러오는 중…</div>';
  return skeletonRows(n || 3).replace('공고를 불러오는 중이에요', '불러오는 중이에요');   // 낭독기 글 — 여기는 공고가 아니라 글·대화다
}
/* 숫자가 바뀐 자리를 한 번 톡 — 내가 한 일의 답으로만 쓴다(목록이 그려질 때마다 움직이지 않는다) */
function scBump(el, dir) {
  if (!el || !el.classList) return;
  el.classList.remove('sc-bump', 'down', 'up');
  void el.offsetWidth;
  el.classList.add('sc-bump');
  if (dir) el.classList.add(dir);
  clearTimeout(el._scBump);
  el._scBump = setTimeout(() => el.classList.remove('sc-bump', 'down', 'up'), 420);
}
/* ---------------- 돈(토큰) 표시 — S11 · W07 · W08 · W17 (2026-12 재설계 R3) ----------------
   확인 시트 차례: 머리(제목 · 오른쪽 구석 작게 「지금 37」 scNowTag) → 무엇에 → 칸 → **값 줄(단추 바로 위 한 줄 · scCostLine)** → 주 단추(scCommitLabel) → 모자라면 그 밑(scShortHtml).
   회색 상자 · 설명 석 줄은 두지 않는다 — 나가는 것과 돌아오는 때는 값 줄 한 줄이 말한다(13-2 「남긴 것」은 그 한 줄에 다 있다) */
function scIsHold(kind) { return SC_HOLD_KINDS.includes(kind); }
/* 모자라는가(W07) — 맡기는 종류는 이번 주 무료가 남았으면 값이 얼마든 그것부터 쓰므로 모자라지 않다 · 지갑을 못 받았으면 모른다(null — 서버가 마지막 문) */
function scShortOf(kind, price) {
  const p = Number(price) || 0;
  if (!p || !sc.wallet) return null;
  if (scIsHold(kind) && scFreeLeft(kind) > 0) return null;
  const have = scTokens();
  return have < p ? { need: p, have, lack: p - have, kind } : null;
}
/* 값 줄 — 「토큰 3개 · 받아 주면 쓰이고, 거절이나 사흘 무응답이면 돌아와요」 / 「무료 1번(토큰 4개 대신) · …」 / 모자라면 「토큰 5개 필요 · 지금 2개」.
   tail 을 주면 그 글자가 뒤쪽(쓰면 사라지는 값 — 「같은 공고는 다시 쓰지 않아요」 …) */
function scCostLine(kind, price, tail) {
  if (price == null) return '값은 올린 사람이 정해요 · 이번 주 무료 횟수부터 써요';
  const p = Number(price) || 0;
  if (!p) return '값이 없어 맡기는 것이 없어요';
  const s = scShortOf(kind, p);
  if (s) return `토큰 ${p}개 필요 · 지금 ${s.have}개`;
  const amount = scIsHold(kind) && scFreeLeft(kind) > 0 ? `무료 1번(토큰 ${p}개 대신)` : `토큰 ${p}개`;
  const t = tail != null ? tail : (SC_COST_TAIL[kind] || '');
  return t ? `${amount} · ${t}` : amount;
}
/* 행동 막대 왼쪽 값 두 줄(모집 글 RC-01 · 과팅 글 GT-01 — 한 곳) — 굵은 줄은 **실제로 나갈 것**: 맡기는 종류에 이번 주 무료가 남았으면 「무료 1번」 + 작게 「토큰 4 대신」
   (단추 scCommitLabel 「무료 1번 쓰고 신청」 · 값 줄 「무료 1번(토큰 4개 대신)」과 같은 말) · 아니면 「토큰 4」 · 값 0 이면 「값 없음」.
   🔴 전에는 무료가 남아도 굵게 「토큰 4」를 보여 토큰이 나가는 줄 알았다(R7 검토 ③ · 사양 GT-01 「이번 주 무료가 남았으면 「무료 1번」」) */
function scBarValue(kind, price) {
  const p = Number(price) || 0;
  if (!p) return { b: '값 없음', s: '' };
  return scIsHold(kind) && scFreeLeft(kind) > 0 ? { b: '무료 1번', s: `토큰 ${p} 대신` } : { b: `토큰 ${p}`, s: '' };
}
/* 시트 머리 오른쪽 구석의 잔액(W17) — 맡기는 종류에 이번 주 무료가 남았으면 그 횟수(그것부터 쓴다), 아니면 토큰 수 */
function scNowTag(kind) {
  if (!sc.wallet) return '';
  const free = kind && scIsHold(kind) ? scFreeLeft(kind) : 0;
  return free > 0 ? `<span class="sc-now">이번 주 무료 ${free}번</span>` : `<span class="sc-now">지금 ${scN(scTokens())}</span>`;
}
/* 보내는 단추가 **무엇이 나가는지** 말한다(F20 · S11) — 동사 둘: 「맡기고」(돌아올 수 있는 값 — SC_HOLD_KINDS) · 「쓰고」(사라지는 값 — 후기 열람 · 끌어올리기 ·
   프로필 보기 · 닉네임 · 매칭 추가 · 신청 준비 · 현상금). 맡기는 종류에 이번 주 무료가 남았으면 「무료 1번 쓰고 …」 · 값이 0 이면 zero(없으면 「○○하기」) */
function scCommitLabel(kind, price, verb, zero) {
  const p = Number(price) || 0;
  if (price == null || !p) return zero || `${verb}하기`;
  if (scIsHold(kind) && scFreeLeft(kind) > 0) return `무료 1번 쓰고 ${verb}`;
  return `토큰 ${p}개 ${scIsHold(kind) ? '맡기고' : '쓰고'} ${verb}`;
}
/* 모자랄 때 그 자리(W07) — 시트를 닫지 않는다 · 단추는 값 글자 그대로 꺼진 꼴(aria-disabled — 눌러도 요청 없이 「토큰 받는 법」으로 초점) ·
   그 밑 「n개 모자라요」 + 길(토큰 받는 법 › = 지갑 시트, 「돌아가기」가 이 시트로 · 결제가 켜졌으면 「충전」). 쓰던 칸은 data-keep 이 남긴다 */
function scShortHtml(s) {
  if (!s) return '';
  const pay = typeof socialPayConfigured === 'function' && socialPayConfigured() && sc.wallet && (sc.wallet.packs || []).length;
  const again = scShortAgain(s.kind);
  return `<div class="sc-short" role="status"><span>${Number(s.lack)}개 모자라요</span>
    <button type="button" class="btn-link sc-link-go" data-sc="short-earn">토큰 받는 법<span aria-hidden="true"> ›</span></button>${pay ? '<button type="button" class="btn-link sc-link-go" data-sc="short-pay">충전</button>' : ''}${again ? `<small class="sc-short-again">${esc(again)}</small>` : ''}</div>`;
}
/* (재설계 R11 · W07 (a)) 모자란 일이 이번 주 무료가 있는 종류(맡기는 넷 — 팀 지원·영입 제안·과팅 열기·참가)면 그 무료가 다시 생기는 때 「월요일 0시에 무료 2번」
   (하루 안이면 「5시간 뒤 무료 2번」) — 때는 서버(wallet_me.week_resets_at)가 줄 때만 · 무료가 없는 종류(후기 열람 · 끌어올리기 …)나 모르는 때는 줄 없음(지어내지 않는다) */
function scShortAgain(kind) {
  const k = kind && scIsHold(kind) ? scKind(kind) : null;
  const weekly = k ? Math.max(0, Math.floor(Number(k.weekly_free) || 0)) : 0;
  const at = weekly ? scFreeAgainAt() : '';
  return at ? `${at} 무료 ${weekly}번` : '';
}
/* 꺼진 단추를 눌렀다(모자람) — 요청 없이 그 자리의 「토큰 받는 법」으로 초점 */
function scShortFocus(b) {
  const root = (b && b.closest && (b.closest('.sc-sheet') || b.closest('[data-sc-page]') || b.closest('.sc-card'))) || document;
  const go = root.querySelector('.sc-short [data-sc="short-earn"]');
  if (go) go.focus();
}
/* 되돌릴 수 없거나 토큰이 나가는 일은 **두 번** 눌러야 한다(F11·F12·F13) — 첫 번째에는 단추가 무슨 일이 일어나는지 말하고, 3초쯤 뒤 제자리로 돌아간다.
   확인 창을 하나 더 띄우지 않는 까닭: 시트 위에 시트를 못 얹고, 누른 자리에서 답하는 쪽이 손이 덜 간다. true 를 돌려주면 진짜로 한다. */
const SC_ARM_MS = 3200;
function scArm(b, text) {
  if (!b) return true;
  if (b._scArmed) {
    clearTimeout(b._scArmT);
    b._scArmed = false;
    b.textContent = b._scWas;
    b.classList.remove('sc-armed');
    return true;
  }
  b._scArmed = true;
  b._scWas = b.textContent;
  b.textContent = text;
  b.classList.add('sc-armed');
  scSay(text);   // 바뀐 글자를 낭독기가 한 번 읽는다(숨은 aria-live 칸 — S10 · GT-20 · 단추 글자만 바뀌면 들리지 않을 수 있다)
  b._scArmT = setTimeout(() => {
    b._scArmed = false;
    if (b.isConnected) { b.textContent = b._scWas; b.classList.remove('sc-armed'); }
  }, SC_ARM_MS);
  return false;
}
/* 낭독기에만 들리는 한 줄(눈에는 안 보인다) — 같은 글자를 두 번 말하게 비웠다가 채운다.
   커뮤니티 시트가 떠 있으면 그 칸을 시트 안으로 옮긴다(R9b · R3 검토 「#sc-live 가 모달 밖」 — aria-modal 시트 밖의 글은 낭독기가 건너뛸 수 있다) · 시트가 없으면 문서 끝으로 */
function scSay(text) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('sc-live');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sc-live';
    el.className = 'sr-only';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
  }
  const host = scTrapSheet() || document.body;
  if (el.parentNode !== host) host.appendChild(el);
  el.textContent = '';
  /* 채우는 때에 다시 본다 — 그새 시트를 갈아 끼웠으면(칸이 떨어져 나갔다) · 닫혔으면(숨은 시트 안) 지금 자리로 옮겨 채운다(말이 사라지지 않게) */
  setTimeout(() => {
    const live = el.isConnected ? el : (document.getElementById('sc-live') || el);
    const now = scTrapSheet() || document.body;
    if (live.parentNode !== now) now.appendChild(live);
    live.textContent = String(text || '');
  }, 40);
}
/* ⋮ 단추 — 그림만이라 이름(aria-label)을 단다 · 누르는 자리 44px(social.css .sc-more) */
function scMoreBtn(attrs, label) {
  return `<button type="button" class="sc-more" ${attrs} aria-label="${esc(label || '더 보기')}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="5.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.5" r="1.7"/></svg></button>`;
}
/* ⋮ 메뉴 시트(S8 · 2026-12 재설계 R3) — 글·댓글·모집 글·자리의 드문 동작(신고 · 차단 · 고치기 · 끌어올리기 · 지우기)을 한 곳에.
   줄은 낱말 하나 · 위험한 줄만 빨강 · 맨 밑 「닫기」 · 스크롤 없게(SEED Menu Sheet). 🔴 반응 줄 · 목록 줄 · 말풍선에는 신고·차단 글자를 두지 않는다.
   줄은 그 일의 단추 그대로(data-sc · data-cm …)라 누르면 원래 길이 돈다 — 두 번 누르기(scArm)는 메뉴 안에서 두 번(S10), 다 하면 메뉴를 내린다(scMenuDone).
   items: [{ label, attrs, danger, off, note }] — attrs 는 부르는 쪽이 짠 **고정 글자**(data-* · 번호는 Number)만 · 남이 쓴 글자를 넣지 말 것.
   back — 시트 안에서 열었으면 그 시트를 다시 여는 법(「닫기」 · 신고를 보낸 뒤 그리로 — 시트 위 시트 없음 S4). 화면 위에서 열었으면 없음(닫으면 화면 그대로) ·
   opts — { title: 낭독기에만 들리는 시트 이름(기본 「더 보기」), head: 줄 위에 얹을 머리(부르는 쪽이 esc 한 글자 · 말 메뉴의 인용 — 재설계 R6 CH-03) } */
function scMenu(items, back, opts) {
  const o = opts || {};
  const rows = (items || []).filter(Boolean).map((it) => `<button type="button" class="sc-menu-item${it.danger ? ' danger' : ''}" ${it.attrs || ''}${it.off ? ' aria-disabled="true"' : ''}>${esc(it.label)}${it.note ? `<small><span class="sr-only"> · </span>${esc(it.note)}</small>` : ''}</button>`).join('');   // 덧말 앞에 낭독기용 쉼(없으면 「토큰 3」+「2개 모자라요」가 「토큰 32개 모자라요」로 들린다)
  const b = typeof back === 'function' ? back : null;
  scSheet(`<h3 class="sheet-title sr-only">${esc(o.title || '더 보기')}</h3>${o.head || ''}<div class="sc-menu" data-sc-menu>${rows}<button type="button" class="sc-menu-item sc-menu-close" data-sc="back">닫기</button></div>`, b);
  sc.back = b;
}
function scMenuLive() { const s = scSheetLive(sc.seq); return !!(s && s.querySelector('[data-sc-menu]')); }
/* 메뉴의 일이 끝났다 — 메뉴가 아직 떠 있으면 내린다(시트 안에서 열었으면 그 시트로) */
function scMenuDone() { if (scMenuLive()) scBack(); }
/* 결과가 나 말고 여럿에게 미치는 일의 확인 시트 하나(S10 · GT-09) — 대상 한 줄 → 제목 → 결과 한 줄(화면이 센 것) → 주 단추(글자에 결과) → 「취소」.
   🔴 confirm()·alert() 를 쓰지 않는다 · 나만의 되돌릴 수 없는 일은 두 번 누르기(scArm)다 — 이 시트는 여럿에게 미칠 때만.
   시트 안에서 열면 그 시트를 갈아 끼우고 「취소」가 그리로 */
function scConfirm(o) {
  const back = scSheetLive(sc.seq) ? sc.reopen : null;
  sc.confirmRun = o && typeof o.run === 'function' ? o.run : null;
  scSheet(`${o.target ? `<p class="sc-post-ref">${esc(o.target)}</p>` : ''}<h3 class="sheet-title">${esc(o.title)}</h3>
    ${o.result ? `<p class="sc-lead">${esc(o.result)}</p>` : ''}
    <button type="button" class="btn btn-primary btn-lg" data-sc="confirm-ok">${esc(o.ok)}</button>
    <button type="button" class="btn-link sc-blocks-link" data-sc="back">취소</button>`, back);
  sc.back = back;
}
/* 비었을 때(S9) — 무엇이 비었는지 한 줄 + (있으면) 다른 길 단추 하나. 떠 있는 쓰기 알약과 같은 일은 되풀이하지 않는다 · 권유 문장 없음.
   alt.attrs 는 부르는 쪽이 짠 고정 글자 */
function scEmpty(text, alt) {
  return `<div class="empty" role="status">${esc(text)}${alt ? `<button type="button" class="btn btn-outline btn-empty" ${alt.attrs}>${esc(alt.label)}</button>` : ''}</div>`;
}
/* 서버에 다녀오는 동안 그 단추는 잠긴다(F2) — 두 번 눌러 두 번 나가지 않게 · 눌렸다는 것이 보이게. 글자를 주면 그동안 그 글자로 바뀐다 */
function scRun(b, fn, busyText) {
  if (!b || b._scBusy) return;
  b._scBusy = true;
  const was = b.textContent;
  b.setAttribute('aria-busy', 'true');
  if ('disabled' in b) b.disabled = true;
  if (busyText) b.textContent = busyText;
  const done = () => {
    b._scBusy = false;
    if (!b.isConnected) return;
    b.removeAttribute('aria-busy');
    if ('disabled' in b) b.disabled = false;
    if (busyText && b.textContent === busyText) b.textContent = was;
  };
  Promise.resolve().then(fn).then(done, (e) => { done(); throw e; });
}
/* 못 받아 왔을 때 — 「아직 글이 없어요」라고 하지 않는다(F1 · 없는 것과 못 받은 것은 다르다). 까닭 한 줄 + 다시 불러오기.
   act — 다시 불러오기 단추가 부를 일(기본 retry · 시트처럼 탭도 화면도 아닌 곳은 제 이름을 준다 — 지갑 시트 wallet-retry) */
function scLoadFail(res, noRetry, act) {
  return `<div class="empty" role="alert">${esc(scErrText(res))}${noRetry ? '' : `<button type="button" class="btn btn-outline btn-empty" data-sc="${esc(act || 'retry')}">다시 불러오기</button>`}</div>`;
}
/* 토큰이 나갔으면 알림이 그 수를 말한다(F5) — 머리줄의 토큰 단추는 시트에 가려 안 보인다. 지갑을 새로 받아 앞뒤를 견준다 */
function scSnap() { return { t: scTokens(), f: ((sc.wallet && sc.wallet.kinds) || []).reduce((n, k) => n + Number(k.free_left || 0), 0), known: !!sc.wallet }; }
async function scSpentNote(was, verb) {
  await scLoadWallet();
  const now = scSnap();
  if (now.t < was.t) return ` · 토큰 ${scN(was.t - now.t)}개를 ${verb || '썼어요'}(남은 ${scN(now.t)}개)`;
  if (now.f < was.f) return ' · 무료 1번을 썼어요';
  return '';
}
/* 돌아온 값(scSpentNote 의 짝 · 재설계 R5 검토) — 지갑을 새로 받아 **늘어난 만큼만** 말한다. 늘지 않았으면 말이 없다:
   🔴 값 0 글은 맡긴 것이 없고, 지난 주(UTC ISO 주)에 맡긴 무료 횟수는 서버가 되돌리지 않는다(0010 ticket_settle) — 「맡긴 것이 돌아왔어요」를 늘 붙이면 거짓이 된다 */
/* ref — 방금 한 일의 글(장부의 맡김·돌려받음 줄이 적는 'team_post:<글>' · 'gating_post:<글>' — tmCancel · gtLeave · gtClose 가 안다) · 모르면 빈 글자(그때는 아무 줄도 내 것으로 보지 않는다) */
async function scBackNote(was, ref) {
  await scLoadWallet();
  if (!was || !was.known) return '';   // 앞 지갑을 몰랐다(못 받아 왔다) — 견줄 수 없으면 말하지 않는다(0 과 견주면 잔액 전부가 '돌아왔다'가 된다)
  const now = scSnap();
  if (now.t > was.t) { scLedOwn(ref); return ` · 토큰 ${scN(now.t - was.t)}개가 돌아왔어요`; }
  if (now.f > was.f) return ' · 무료 1번이 돌아왔어요';
  return '';
}

/* 내가 한 일로 돌아온 토큰(거두기 · 물리기 · 글 닫기 — 방금 알림이 말했다)은 다음에 커뮤니티를 열 때의 새 소식이 아니다(W10 「나중에 들어온·돌아온」 · S12 「내가 한 일은 새 소식이 아니다」 ·
   재설계 R9b) · 처음 켠 기기는 그대로.
   🔴 (R9 검토 ㉒) 내 것은 **나간 줄과 그 글(ref)의 돌려받은 줄뿐**이다 — 서버가 돌려준 다른 맡김(기한 넘김 · 주선자 거절 · 주선자가 닫은 글)도 reason 이 같은 'release:<종류>' 라
      전에는 그것까지 넘어 그 소식이 사라졌다. 본 번호 바로 뒤로 이어진 내 줄은 본 번호를 옮기고 · 남의 줄(서버가 돌려줌 · 적립 · 심사) 뒤에 있는 내 돌려받은 줄은 seen.own 에 적어
      새 소식에서만 뺀다(남의 줄은 그대로 소식이다 · scNewsCheck 가 장부를 다 본 뒤 비운다) */
async function scLedOwn(ref) {
  if (typeof scSeenLoad !== 'function' || !scOn() || !sc.me || !ref) return;
  const seen = scSeenLoad();
  if (seen.fresh || !(Number(seen.led) > 0)) return;
  const from = Number(seen.led);
  const res = await scList('token_ledger', `select=id,d_paid,d_free,reason,ref&id=gt.${from}&order=id.asc&limit=30`);
  if (!res.ok || !Array.isArray(res.json)) return;
  let to = from, gap = false;
  const own = [];
  for (const r of res.json) {
    const n = (Number(r.d_paid) || 0) + (Number(r.d_free) || 0), id = Number(r.id) || 0;
    const mine = n <= 0 || (/^release:/.test(String(r.reason || '')) && String(r.ref || '') === String(ref));
    if (!mine) { gap = true; continue; }   // 남의 줄 — 새 소식으로 남긴다(그 뒤의 내 줄은 따로 적는다)
    if (!gap) to = Math.max(to, id);
    else if (n > 0) own.push(id);
  }
  const s = scSeenLoad();
  if (to > Number(s.led)) s.led = to;
  if (own.length) s.own = [...new Set([...(Array.isArray(s.own) ? s.own : []), ...own])].slice(-30);
  if (to > from || own.length) scSeenSave();
}

/* ---------------- 작은 부품 ---------------- */
function scWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return '방금';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
  return `${d.getMonth() + 1}.${d.getDate()}`;
}
/* 대화의 시각 — 「오후 3:05」(「3분 전」은 다시 그릴 때마다 바뀌어 대화에서는 못 믿는다 · F8). 말풍선은 이것만 — 날짜는 날짜 알약이 말한다(CH-05 · scDayLabel) */
function scTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}
/* 날짜 알약이 안 보이는 자리(말 메뉴의 인용)의 시각 — 오늘이면 「오후 3:05」, 아니면 날짜를 앞에 */
function scClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const t = scTime(iso);
  return d.toDateString() === new Date().toDateString() ? t : `${d.getMonth() + 1}.${d.getDate()} ${t}`;
}
/* 날짜 알약 — 「12월 7일 일요일」 · 올해가 아니면 「2025년 12월 7일」(CH-05) · 날을 가르는 열쇠는 이 기기 시각의 날짜(scDay) */
const SC_DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
function scDay(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function scDayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.getFullYear() === new Date().getFullYear() ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${SC_DAY_KO[d.getDay()]}요일` : `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}
/* 대화 목록 줄의 시각 — 오늘 「오후 6:05」 · 어제 「어제」 · 올해 「12.3」 · 그 전 「2025.12.3」(CH-11 — 카카오·당근 꼴 · 다시 그려도 안 바뀐다) */
function scListClock(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return scTime(iso);
  if (d.toDateString() === y.toDateString()) return '어제';
  return d.getFullYear() === now.getFullYear() ? `${d.getMonth() + 1}.${d.getDate()}` : `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}
/* 시트 — 번호(seq)를 돌려준다. 서버에 다녀와 채우는 시트는 **뼈대로 먼저 열고**(F3) 그 번호가 아직 떠 있을 때만 채운다
   (그 사이 닫았거나 다른 시트를 열었으면 채우지 않는다 — 닫은 시트가 도로 열리지 않게).
   reopen 은 「이 시트를 다시 여는 법」 — 신고를 보낸 뒤 보던 글로 돌아갈 때 쓴다(F17).
   🔴 대화방은 이제 시트가 아니라 화면이다(재설계 R6 · CH-01) — 방 위에 메뉴·신고·원래 글 시트를 띄워도 방 확인은 멈추지 않는다(전에는 여기서 방을 멈추고 닫힌 뒤 처음부터 다시 받았다) */
function scSheet(html, reopen) {
  if (sc.press && typeof sheetOpenerFrom === 'function') sheetOpenerFrom(sc.press);   // 누른 단추를 시트에 알린다 — 닫으면 초점이 그리로(S14 · 아이폰은 누른 단추에 초점을 주지 않는다)
  openSheetShell();
  sc.seq = (sc.seq || 0) + 1;
  sc.reopen = typeof reopen === 'function' ? reopen : null;
  $('#detail-sheet').innerHTML = `<div class="sheet-handle"></div><div class="sheet-body sc-sheet" data-seq="${sc.seq}">${html}</div>`;
  scSheetFocus();   // 초점을 시트 안으로(재설계 R9b · 시트 초점 가두기) — 뒤 화면의 단추에 남지 않게 · 시트를 갈아 끼웠으면 새 제목으로
  return sc.seq;
}
function scSheetLive(seq) {
  const sheet = $('#detail-sheet');
  return sheet && sheet.classList.contains('show') ? sheet.querySelector(`.sc-sheet[data-seq="${Number(seq)}"]`) : null;
}
/* 떠 있는 시트의 속만 바꾼다 — **보던 자리가 그대로다**(F4). 전에는 댓글 하나 달아도 시트를 통째로 다시 열어 맨 위로 튀었다.
   시트 안에 있던 초점이 갈아 끼우며 사라졌으면(뼈대의 제목 → 다 받은 속) 새 제목으로 — 문서 맨 앞(BODY)으로 떨어지면 다음 Tab 이 뒤 화면에서 시작했다(R9b) */
function scSheetFill(seq, html) {
  const el = scSheetLive(seq);
  if (!el) return false;
  const sheet = $('#detail-sheet');
  const top = sheet.scrollTop;
  const a = document.activeElement;
  const wasIn = !a || a === document.body || sheet.contains(a);
  el.innerHTML = html;
  sheet.scrollTop = top;
  if (typeof sheetNameSync === 'function') sheetNameSync();   // 속을 갈아 끼웠다 — 시트 이름(첫 제목)도 다시
  if (wasIn) scSheetFocus();
  return true;
}
/* ---------------- 시트 초점 가두기 (2026-12-23 재설계 R9b · S14 · GT-20 — R3·R8 검토가 넘긴 것) ----------------
   커뮤니티 시트(.sc-sheet — 메뉴 · 신고 · 값 확인 · 고르기 · 지갑 …)는 낭독기에 대화 상자(aria-modal)인데 초점은 뒤 화면에 남아 있었다 —
   지갑 전체의 알약으로 시트를 열면 Tab 이 뒤 화면의 단추로 갔다(R8 검토). 시트를 여는 **한 곳**(scSheet · scSheetFill)에서:
     ① 열면 초점은 시트 제목(낭독기가 「지갑, 대화 상자」를 읽는다 · 테두리는 그리지 않는다 — scFocusHead) · 제목이 눈에 안 보이는 시트(⋮ 메뉴)는 첫 단추
     ② 떠 있는 동안 Tab · Shift+Tab 은 시트 안에서만 돈다(끝에서 처음으로 · 처음에서 끝으로 — 뒤 화면으로 새지 않는다)
     ③ 닫으면 연 단추로(앱 공용 sheetFocusBack 그대로 · 연 단추는 시트를 열기 **전에** 적힌다 — openSheetShell)
   🔴 공고 시트(장학 · 활동 — 승인 화면)는 같은 그릇(#detail-sheet)이지만 가두지 않는다 — .sc-sheet 가 들어 있을 때만 · 모양·글자는 어디서도 안 바뀐다 */
const SC_TABBABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';
function scTabbables(root) {
  return Array.from(root.querySelectorAll(SC_TABBABLE)).filter((el) => {
    if (el.disabled || el.tabIndex < 0 || (el.type === 'hidden' && el.tagName === 'INPUT')) return false;
    if (el.closest('[hidden], [inert]') || !el.getClientRects().length) return false;
    return getComputedStyle(el).visibility !== 'hidden';
  });
}
/* 지금 가둘 시트 — 떠 있고 커뮤니티 시트일 때만(공고 시트는 null) */
function scTrapSheet() {
  const sheet = typeof document !== 'undefined' ? document.getElementById('detail-sheet') : null;
  return sheet && !sheet.hidden && sheet.classList.contains('show') && sheet.querySelector('.sc-sheet') ? sheet : null;
}
function scSheetFocus() {
  const sheet = scTrapSheet();
  if (!sheet) return;
  const a = document.activeElement;
  if (a && a !== document.body && a.isConnected && sheet.contains(a)) return;   // 이미 시트 안(시트 안에서 고른 칸 · 단추)
  const t = sheet.querySelector('.sc-sheet .sheet-title');
  if (t && !t.classList.contains('sr-only') && t.getClientRects().length) { scFocusHead(t); return; }
  const first = scTabbables(sheet)[0];
  if (first) first.focus({ preventScroll: true });
  else if (t) scFocusHead(t);
}
/* (재설계 R11) 떠 있는 앱 알림의 단추(「차단」 · 「보기」 · 「지갑」 …) — 시트를 가둬도 Tab 차례 끝에 넣는다. 시트 밖이라 전에는 키보드로 닿지 못했다
   (알림은 시트 위에 2.6초 뜨는 승인 부품 — 모양·시간은 그대로 · 차례에만 넣는다) */
function scToastBtn() {
  const b = typeof document !== 'undefined' ? document.querySelector('#toast.show .toast-undo') : null;
  return b && !b.closest('[hidden]') && b.getClientRects().length ? b : null;
}
/* Tab 한 번 — 다음(Shift 면 앞) 단추로 · 시트 안 차례(문서 차례 그대로) · 제목(tabindex -1)이나 시트 밖에 있으면 그 자리 다음 · 끝이면 처음으로.
   🔴 (R9 검토 ⑭) 초점이 이 시트 밖의 다른 대화 상자(대장님 #chat-sheet · 알림 시트 · 발급처 창 — role=dialog · .sheet) 안에 있으면 그 층의 Tab 이다 — 빼앗아 뒤 시트로 끌고 가지 않는다
      (지금 화면으로는 커뮤니티 시트 위에 그런 층을 띄울 길이 없지만 — 대장님 단추를 시트가 덮는다 — 코드로 띄우면 Tab 이 뒤 시트로 갔다) */
function scTrapTab(e) {
  const sheet = scTrapSheet();
  if (!sheet) return;
  const a = document.activeElement;
  if (a && a !== document.body && !sheet.contains(a) && a.closest && a.closest('[role="dialog"], .sheet')) return;
  e.preventDefault();
  const list = scTabbables(sheet);
  const tb = scToastBtn();
  if (tb) list.push(tb);
  if (!list.length) { scFocusHead(sheet.querySelector('.sc-sheet .sheet-title')); return; }
  const i = list.indexOf(a);
  let next;
  if (i >= 0) next = list[(i + (e.shiftKey ? list.length - 1 : 1)) % list.length];
  else if (a && a !== document.body && sheet.contains(a)) {
    const after = list.filter((x) => a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING);
    const before = list.filter((x) => a.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING);
    next = e.shiftKey ? (before[before.length - 1] || list[list.length - 1]) : (after[0] || list[0]);
  } else next = e.shiftKey ? list[list.length - 1] : list[0];
  next.focus();
}
/* 사진 고르기 칸(재설계 R11 · 과팅 프로필 #gt-photo · 학교 서류 #sc-dfile · 인증·제보 #sc-cfile 한 벌) — 브라우저 기본 파일 단추(「파일 선택 · 선택된 파일 없음」 —
   헤드리스에선 영어 「Choose File」)가 앱 단추와 달랐다 → 앱 단추 모양 이름표 「사진 고르기」 + 고른 파일 이름 한 줄. 칸(input)은 그대로 있다 — 접근 가능하게 감추고
   (키보드 초점 · 낭독 이름은 칸 이름 그대로 · 초점이 오면 단추에 테두리) accept 그대로 · 검사는 같은 id 로 setInputFiles 한다.
   label 은 칸 이름(무엇을 올리나 — 「사진 (선택)」) · hint 는 그 밑 안내(있으면 칸 설명으로 이어 읽힌다) · id·label·hint 는 부르는 쪽이 짠 고정 글자 ·
   extra 는 같은 칸 묶음 끝에 붙일, 부르는 쪽이 짠 고정 HTML(과팅 「사진 내리기」 체크) */
function scFileField(id, label, hint, extra) {
  const i = esc(id);
  return `<div class="field sc-file-field"><span class="field-label" id="${i}-l">${esc(label)}</span>
    <div class="sc-file"><input type="file" id="${i}" class="sc-file-in" accept="image/*" aria-labelledby="${i}-l"${hint ? ` aria-describedby="${i}-h"` : ''} />
      <label for="${i}" class="btn btn-outline sc-file-btn" aria-hidden="true">사진 고르기</label>
      <span class="sc-file-name" id="${i}-name" hidden></span></div>
    ${hint ? `<span class="field-hint" id="${i}-h">${esc(hint)}</span>` : ''}${extra || ''}</div>`;
}
/* 고른 파일 이름 — 고르면 단추 옆에(긴 카메라 파일 이름은 한 줄 말줄임) · 고르기를 물리면 숨김 */
function scFileSync(input) {
  const out = document.getElementById(input.id + '-name');
  if (!out) return;
  const f = input.files && input.files[0];
  out.textContent = f ? String(f.name || '') : '';
  out.hidden = !f;
  if (f) out.title = String(f.name || ''); else out.removeAttribute('title');
}
/* 고르는 칩 묶음 — name 을 주면 묶음에 이름(role=group · 낭독기가 무엇을 고르는 자리인지 읽는다 · WIG A2 — 한 곳을 고쳐 여럿이 같이 풀린다).
   keep 을 주면 쓰던 글처럼 고른 칩도 기억한다(S7 · RC-07 — 쓰기 화면을 닫았다 열어도 그대로 · 이 기기 메모리에만) */
function scChips(group, options, picked, name, keep) {
  const kept = keep ? scDraft(keep) : '';
  const cur = keep && kept !== '' ? kept : picked;
  return `<div class="chip-group" id="${group}"${name ? ` role="group" aria-label="${esc(name)}"` : ''}${keep ? ` data-keep-chip="${esc(keep)}"` : ''}>${options.map(([v, l]) =>
    `<button type="button" class="chip ${String(v) === String(cur) ? 'active' : ''}" aria-pressed="${String(v) === String(cur)}" data-sc="pick" data-group="${group}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
/* 여러 개 고르는 칩(역할 …) — keep 이면 고른 것들을 기억한다(「|」로 이어 · 역할 이름에는 없다).
   max 를 주면 그 수까지만 켜진다(RC-07 — 모집 글 역할 6개 · 서버 team_roles_ok 와 같은 수) — 넘치는 칩은 켜지지 않고 묶음 옆 「#<묶음>-max」 줄이 보이며 낭독기가 읽는다 */
function scMultiChips(group, options, picked, name, keep, max) {
  const kept = keep ? scDraft(keep) : '';
  const on = new Set(keep && kept !== '' ? kept.split('|') : (picked || []));
  return `<div class="chip-group" id="${group}"${name ? ` role="group" aria-label="${esc(name)}"` : ''}${keep ? ` data-keep-chip="${esc(keep)}"` : ''}${max ? ` data-max="${Number(max)}"` : ''}>${options.map((x) =>
    `<button type="button" class="chip ${on.has(x) ? 'active' : ''}" aria-pressed="${on.has(x)}" data-sc="multi" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
}
/* 칩 줄(2026-12-22 재설계 R2 · synthesis S2) — 왼쪽은 그 탭의 **보기·거르기 칩**(옆으로 밀린다) · 오른쪽은 밀리지 않는 칸(그 분야를 모아 보는 단추 하나).
   🔴 하는 일(쓰기·만들기)과 '내 것'은 칩에 넣지 않는다 — 내 것은 오른쪽 칸, 쓰기는 가운데 쓰기 알약(scFabAction · SEED 「칩 = 같은 콘텐츠의 보기」).
   ⚠️ 찾기 아이콘(BD-08 · RC-11)도 이 칸에 들어간다 — 찾기가 생기는 단계에서 slot 앞에 붙인다(누를 곳 없는 아이콘을 미리 두지 않는다) */
function scChipRow(id, chips, slot) {
  return `<div class="sc-chiprow"><div class="chip-group sc-scroll" id="${id}">${chips}</div>${slot ? `<div class="sc-slot">${slot}</div>` : ''}</div>`;
}
/* 오른쪽 칸의 단추 — 「내 모집 2 ›」. n = 답할 것 수(0 이면 숫자 없음 · 99 넘으면 99+) · 낭독기에는 「내 모집 답할 것 2」.
   attrs 는 부르는 쪽이 짠 고정 글자(data-* · id)다 — 남이 쓴 글자를 넣지 말 것 */
function scSlotBtn(attrs, label, n) {
  const k = Math.max(0, Math.floor(Number(n) || 0));
  return `<button type="button" class="sc-slot-btn" ${attrs}>${esc(label)}${k ? ` <b class="sc-slot-n"><span class="sr-only">답할 것 </span>${k > 99 ? '99+' : k}</b>` : ''}<span class="sc-go" aria-hidden="true">›</span></button>`;
}
/* 이 기기에 기억 — 고른 탭(sc-tab) · 고른 게시판 칩(cm-pick)(S2 · BD-14). 계정마다 따로(열쇠 끝에 계정 번호 · 개인정보 아님) ·
   🔴 막힌 기기(사생활 보호 창 · 저장 공간 꽉 참)에서 localStorage 가 던져도 화면은 그대로 돈다 — 기억만 못 한다(try/catch) */
function scStoreKey(name) { const u = scMyId(); return u ? `${name}:${u}` : ''; }
function scStoreGet(name) {
  const k = scStoreKey(name);
  if (!k) return null;
  try { return localStorage.getItem(k); } catch (e) { return null; }
}
function scStoreSet(name, v) {
  const k = scStoreKey(name);
  if (!k) return;
  try { localStorage.setItem(k, String(v)); } catch (e) { /* 기억만 못 한다 */ }
}
function scSaveTab() { scStoreSet('sc-tab', sc.tab); }
/* 쓰다 만 글 — 시트를 실수로 내려도 다시 열면 그대로다(F16 · 이 기기의 메모리에만 · 올리면 지운다). 칸에 data-keep="열쇠" 를 달면 된다 */
function scDraft(key) { return (sc.drafts && sc.drafts[key]) || ''; }
/* 지운다 — 「:」로 끝나는 열쇠는 그 묶음 전부(쓰기 화면 'tm:new:' …) · 아니면 그 열쇠 하나만(🔴 'tm:msg:3' 이 글 31·300 에 쓰던 한마디까지 지웠다 — R5 검토) */
function scDraftClear(prefix) { const p = String(prefix || ''); if (sc.drafts && p) Object.keys(sc.drafts).forEach((k) => { if (k === p || (p.endsWith(':') && k.startsWith(p))) delete sc.drafts[k]; }); }
function scPicked(group) {
  const el = document.querySelector(`#${group} .chip.active`);
  return el ? el.dataset.v : '';
}
function scVal(id) { const el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
/* 오류 한 줄 — field 를 주면 그 칸으로 초점이 간다(WIG Fo8 「보낼 때 첫 오류로 초점」 · 오류 글은 role=alert 라 낭독기가 읽는다) */
function scErrShow(id, text, field) {
  const el = document.getElementById(id);
  if (el) { el.setAttribute('role', 'alert'); el.textContent = text || ''; el.hidden = !text; }
  const f = text && field ? document.getElementById(field) : null;
  if (f && typeof f.focus === 'function') f.focus();
}

/* 사진 — 기기에서 다시 그려 올린다(긴 변 1600px · JPEG). 위치 정보(EXIF)가 여기서 떨어진다. */
function scShrinkImage(file, maxSide) {
  return new Promise((resolve) => {
    if (!file || !/^image\//.test(file.type || '')) { resolve(null); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = maxSide || 1600;
      const k = Math.min(1, side / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      cv.toBlob((blob) => resolve(blob), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}
/* 내 폴더에 올린다 — social-private/<갈래>/<내 번호>/<때>.jpg (갈래: verify · claims · gating). 올린 주소를 돌려준다. */
async function scUpload(area, file) {
  const blob = await scShrinkImage(file);
  if (!blob) return { ok: false, error: '사진 파일을 읽을 수 없어요' };
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token) return { ok: false, error: '다시 로그인해 주세요' };
  const path = `${area}/${scMyId()}/${Date.now()}.jpg`;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/social-private/' + path), {
      method: 'POST',
      headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
      body: blob,
    });
    if (!res.ok) return { ok: false, error: '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요' };
    return { ok: true, path };
  } catch (e) {
    return { ok: false, error: '인터넷 연결을 확인해 주세요' };
  }
}
/* 쓰지 않게 된 내 사진 지우기 — 올렸는데 신청이 실패했거나, 과팅 사진을 바꿨거나, 탈퇴할 때(2026-11-30 독립 리뷰 8번 — 행만 지워지고 사진이 남았다).
   🔴 지금 쓰이는 사진(프로필에 걸린 것 · 심사 중인 서류)은 서버가 지우지 못하게 막는다(0009 social_file_locked) — 그래서 행을 먼저 지우거나 바꾼 **뒤에** 부른다.
   실패해도 조용히 지나간다(하던 일을 막지 않는다). ⚠️ 실제 Supabase Storage 와 맞춰 본 적은 없다. */
async function scDeleteFile(path) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token || !path || path.split('/')[1] !== scMyId()) return false;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/social-private/' + path), {
      method: 'DELETE', headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token },
    });
    return res.ok;
  } catch (e) { return false; }
}
/* 내 폴더 셋(verify · claims · gating)에 남은 사진을 전부 지운다 — 탈퇴할 때 */
async function scDeleteMyFiles() {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  const uid = scMyId();
  if (!token || !uid) return;
  for (const area of ['verify', 'claims', 'gating']) {
    try {
      const res = await fetch(sbUrl('/storage/v1/object/list/social-private'), {
        method: 'POST', headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: `${area}/${uid}`, limit: 100 }),
      });
      const rows = res.ok ? await res.json().catch(() => []) : [];
      for (const f of Array.isArray(rows) ? rows : []) if (f && f.name) await scDeleteFile(`${area}/${uid}/${f.name}`);
    } catch (e) { /* 못 지운 것은 남는다 — 운영자가 볼 수 있게 설계 문서에 적어 두었다 */ }
  }
}
/* 비공개 사진 보기 — 내 토큰으로 받아 기기 안 주소(blob)로 바꾼다. 볼 수 없는 사진이면 null. */
async function scPhotoUrl(path) {
  const token = typeof freshAccessToken === 'function' ? await freshAccessToken() : null;
  if (!token || !path) return null;
  try {
    const res = await fetch(sbUrl('/storage/v1/object/authenticated/social-private/' + path), {
      headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + token },
    });
    if (!res.ok) return null;
    return URL.createObjectURL(await res.blob());
  } catch (e) { return null; }
}
/* 그려진 화면의 사진 자리(data-sc-photo)에 사진을 채운다 · data-sc-mark 가 붙은 자리(남의 과팅 사진 · GT-14)는 표식을 새긴 그림판으로 갈아 끼운다(scMarkPhoto) */
function scFillPhotos(root) {
  (root || document).querySelectorAll('img[data-sc-photo]').forEach(async (img) => {
    const path = img.dataset.scPhoto, mark = img.dataset.scMark === '1';
    img.removeAttribute('data-sc-photo');
    const url = await scPhotoUrl(path);
    if (!url) return;
    if (!mark) { img.src = url; img.hidden = false; return; }
    const cv = await scMarkPhoto(url, img.alt);
    URL.revokeObjectURL(url);
    if (!cv || !img.isConnected) return;
    const box = img.closest('.sc-photo-box');
    img.replaceWith(cv);
    if (box) box.hidden = false;
  });
}
/* 남의 과팅 사진(GT-14 · 2026-12-23 재설계 R9b) — img 대신 그림판(canvas)에 그리고 **보는 사람의 닉네임 + 오늘 날짜**를 옅은 사선 글자 석 줄로 새긴다.
   PWA 는 화면 캡처를 막지 못한다(기술) — 대신 캡처한 그림에 누가 언제 받아 갔는지가 남는다. 길게 눌러 저장할 img 도 없다.
   글자색은 토큰(--surface 옅게 + --text 그림자 — 밝은 사진·어두운 사진 둘 다에서 보이게) · 서체는 앱의 --font-text(Pretendard) · 원본은 서버가 볼 수 있는 사람에게만 준다(0013 ②).
   내 사진(내 프로필 · 내 자리)은 표식 없이 img 그대로 */
/* (재설계 R11 · GT-14) 표식 글자를 그리기 전에 그 서체를 기다린다 — 그림판은 그 순간 받아 둔 서체로 한 번 그리고 끝이라, 서체가 아직 오는 중이면
   대신 서체(기본 고딕)로 새겨진 채 남았다(R9 검토가 넘김). 시한(SC_FONT_WAIT_MS)이 지나거나 못 받으면 있는 서체로 그린다(표식은 늘 새긴다) */
const SC_FONT_WAIT_MS = 1500;
function scFontReady(font, text) {
  try {
    const ff = typeof document !== 'undefined' && document.fonts;
    if (!ff || typeof ff.load !== 'function') return Promise.resolve(false);
    return Promise.race([ff.load(font, text).then((got) => got.length > 0, () => false), new Promise((r) => setTimeout(() => r(false), SC_FONT_WAIT_MS))]);
  } catch (e) { return Promise.resolve(false); }
}
function scMarkPhoto(url, label) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = async () => {
      const nw = Math.max(1, im.naturalWidth || 1), nh = Math.max(1, im.naturalHeight || 1);
      const k = Math.min(1200 / Math.max(nw, nh), Math.max(1, 480 / Math.max(nw, nh)));   // 긴 변 480~1200 — 작은 사진도 표식이 읽히게
      const w = Math.max(1, Math.round(nw * k)), h = Math.max(1, Math.round(nh * k));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.className = 'sc-photo';
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', String(label || '사진'));
      const ctx = cv.getContext('2d');
      if (!ctx) { resolve(null); return; }
      ctx.drawImage(im, 0, 0, w, h);
      const css = getComputedStyle(document.documentElement);
      const tok = (n, d) => css.getPropertyValue(n).trim() || d;
      const d = new Date(), pad = (n) => String(n).padStart(2, '0');
      const who = typeof sc !== 'undefined' && sc.me && sc.me.nickname ? String(sc.me.nickname) : '';
      const stamp = [who, `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`].filter(Boolean).join(' · ');
      const font = `600 ${Math.max(12, Math.round(Math.min(w, h) / 13))}px ${tok('--font-text', 'sans-serif')}`;
      await scFontReady(font, stamp);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      [-1, 0, 1].forEach((i) => {
        const y = i * h * 0.32;
        ctx.globalAlpha = 0.18; ctx.fillStyle = tok('--text', 'black'); ctx.fillText(stamp, 1, y + 1);
        ctx.globalAlpha = 0.42; ctx.fillStyle = tok('--surface', 'white'); ctx.fillText(stamp, 0, y);
      });
      resolve(cv);
    };
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

/* ---------------- 아래 탭 · 화면 ---------------- */
/* 🔴 탭 단추는 **켜져 있을 때만** 만든다 — index.html 에는 없다(꺼진 앱의 화면·검사가 그대로다) */
function scEnsureNav() {
  const nav = document.getElementById('bottom-nav');
  if (!nav || typeof socialConfigured !== 'function' || !socialConfigured()) return;
  if (nav.querySelector('.nav-item[data-nav="community"]')) return;
  const btn = document.createElement('button');
  btn.className = 'nav-item';
  btn.dataset.nav = 'community';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h16v10.5H9.5L5.5 19.5V16H4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>커뮤니티';
  const my = nav.querySelector('.nav-item[data-nav="my"]');
  nav.insertBefore(btn, my || null);
  nav.classList.add('nav-six');
  /* 앱의 탭 배선(app-events.js)은 시작할 때 있던 단추에만 걸린다 — 이 단추는 여기서 건다 */
  btn.addEventListener('click', () => showScreen('community'));
  scEnsureFab();
}
/* 가운데 쓰기 알약(S7 · D3 · 2026-12 재설계 R3) — 콘텐츠 탭 셋의 목록에서만 아래 탭 위 **가운데** 하나(목록 위 줄의 쓰기 단추는 지웠다).
   🔴 마스코트(.chat-fab)는 그대로다 — 늘 가장자리에 붙고 학생이 옮긴 자리를 기억한다(옮기면 학생의 선택을 덮는다) · 토스트가 떠 있는 동안은 숨는다
      (승인 토스트·마스코트와 같은 높이에 뜬다 — social.css · synthesis 9절 6).
   🔴 켜져 있을 때만 만든다(index.html 에 없다 — 꺼진 앱은 그대로) · 커뮤니티 화면이 숨으면 CSS 가 숨긴다(#app 바로 밑에 두어 화면을 당겨도 함께 밀리지 않는다).
   무엇을 쓰는지는 scFabAction 한 곳 — 글자도 하는 일도 거기서 */
function scEnsureFab() {
  const app = document.getElementById('app');
  if (!app || document.getElementById('sc-fab')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'sc-fab';
  b.className = 'btn btn-primary sc-fab';
  b.dataset.sc = 'fab';
  b.hidden = true;
  app.insertBefore(b, document.getElementById('toast'));
}
/* 지금 탭의 쓰기 — 게시판 「글쓰기」(합격 후기 게시판 「후기 쓰기」) · 팀 모집 「모집 글 쓰기」(팀 구해요 보기면 「내 카드」) · 과팅 「과팅 열기」(열어 둔 내 글이 있으면 「내 글」 — GT-04).
   학교 확인 전·과팅 문턱 앞·자동 매칭 보기에서는 없다(그 자리는 상태 줄·문턱 카드·신청 단추가 주 단추다 — 화면마다 채운 주 단추 하나) */
function scFabAction() {
  if (!scOn() || !scVerified()) return null;
  /* 공고 모아 보기 화면(#screen-cref · 재설계 R4 · BD-05) — 그 공고의 「이야기 쓰기」(아래 탭이 보이는 목록 화면이라 알약이 그 자리를 쓴다 · social.css :has 두 줄) */
  const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
  if (at === 'cref') {
    const v = typeof cm !== 'undefined' ? cm.refView : null;
    if (!v || !v.ref) return null;
    /* 활동 공고의 「팀원 모집」 탭이면 그 공고가 붙은 「모집 글 쓰기」(재설계 R5 · RC-08) */
    if (typeof cmRefTab === 'function' && cmRefTab(v.ref) === 'team' && typeof tmCompose === 'function') return { key: 'ref-team', label: '모집 글 쓰기', run: (from) => tmCompose(v.ref, from) };
    return { key: 'ref', label: '이야기 쓰기', run: (from) => cmCompose({ slug: 'notice-talk', ref: v.ref }, from) };
  }
  if (sc.tab === 'board') {
    const b = typeof cmBoard === 'function' ? cmBoard(cm.pick) : null;
    /* 공고 이야기 게시판은 공고가 붙어야 쓴다(서버 need_ref) — 쓰는 길은 공고 시트 「이야기 쓰기」·공고 모아 보기의 알약. 고르는 도구(BD-09)가 생기기 전에는
       누르면 안내 알림만 뜨는 알약을 두지 않는다(R3 검토가 넘긴 결정 · 재설계 R4) */
    if (b && b.ref_board) return null;
    return { key: 'board', label: b && b.review ? '후기 쓰기' : '글쓰기', run: (from) => cmCompose({}, from) };
  }
  if (sc.tab === 'team') {
    return tm.sub === 'cards' ? { key: 'card', label: '내 카드', run: (from) => tmCardEdit(from) } : { key: 'team', label: '모집 글 쓰기', run: (from) => tmCompose(null, from) };
  }
  if (sc.tab === 'gating') {
    /* 문턱 셋을 다 지난 학생만(성인 확인 · 과팅 프로필 — 프로필이 있는지는 gtHasProfile 한 곳 · R7 에서 「자동 매칭」 칩이 시트로 가 보기 갈래가 없다) */
    if (!sc.me.adult || typeof gtHasProfile !== 'function' || gtHasProfile() !== true) return null;
    const open = (gt.mine || []).find((p) => p && p.mine && p.status === 'open');
    return open ? { key: 'gating-mine', label: '내 글', run: (from) => gtOpenPost(open.id, from) } : { key: 'gating', label: '과팅 열기', run: (from) => gtCompose(from) };
  }
  return null;
}
function scDrawFab() {
  const b = document.getElementById('sc-fab');
  if (!b) return;
  const a = scFabAction();
  b.hidden = !a;
  if (!a) return;
  b.textContent = a.label;
  b.dataset.act = a.key;
}
/* 아래 탭 「커뮤니티」의 점 — 새 소식이 있으면 하나(숫자 아님 · SEED 배지 「3개 이상 아래 탭 배지 금지」를 넘지 않는다).
   ① 안 읽은 말 · ② 답할 것 · ③ 내 것의 새 결과 중 하나라도(S12 — scDrawDots 가 합을 넘긴다). 커뮤니티 안에서는 머리줄 대화 숫자와 탭 글자 옆 점이 어디인지 말한다 */
function scSetDot(on) {
  sc.hasNew = !!on;
  const btn = document.querySelector('.nav-item[data-nav="community"]');
  if (!btn) return;
  let dot = btn.querySelector('.nav-dot');
  if (on && !dot) { dot = document.createElement('span'); dot.className = 'nav-dot'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', '새 소식'); btn.appendChild(dot); }
  if (!on && dot) dot.remove();
}
/* 점 그리기 한 곳 — 분야 탭 글자 옆 점(②·③ · .sc-tab.has-new · 낭독기에는 탭 이름 「팀 모집, 새 소식」) + 아래 탭 점(①②③ 의 합) */
function scDrawDots() {
  const c = scNewsCounts();
  document.querySelectorAll('.sc-tabs .sc-tab').forEach((t) => {
    const on = !!c[t.dataset.v];
    t.classList.toggle('has-new', on);
    if (on) t.setAttribute('aria-label', `${t.textContent.trim()}, 새 소식`);
    else t.removeAttribute('aria-label');
  });
  scSetDot(scUnread() > 0 || c.board > 0 || c.team > 0 || c.gating > 0);
}
/* 머리줄의 토큰 알약 — 늘 보인다(로그인 뒤 · 지갑을 받은 뒤). 누르면 탭을 바꾸지 않고 지갑 시트(W11) */
function scDrawPurse() {
  const el = document.getElementById('sc-purse');
  if (!el) return;
  el.hidden = !sc.wallet;
  if (!sc.wallet) return;
  const now = scTokens(), was = el.dataset.n == null ? null : Number(el.dataset.n);
  el.textContent = `토큰 ${scN(now)}`;
  el.setAttribute('aria-label', `토큰 ${scN(now)}, 지갑`);
  el.dataset.n = String(now);
  if (was != null && was !== now) scBump(el, now < was ? 'down' : 'up');
}
/* 안 읽은 말 — 닫힌 방은 세지 않는다(CH-11 · 읽기만 하는 「지난 대화」) · (R10 · CH-10) 알림을 끈 방도 세지 않는다(머리줄 숫자 · 아래 탭 점에서 뺀다 — 목록 줄의 회색 알약만) */
function scUnread() {
  return (sc.rooms || []).filter((r) => r && !r.closed_at && !r.muted).reduce((n, r) => n + Math.max(0, Math.floor(Number(r.unread) || 0)), 0);
}
/* 머리줄의 대화 단추(S1) — 학교 확인 뒤에만(방이 생길 수 없다) · 안 읽은 말이 있으면 숫자 배지 1~99·99+ · 낭독기에는 「대화, 안 읽은 말 3」(진짜 수) ·
   아래 탭 점도 여기서 같이(①안 읽은 말 + ②③ 분야 새 소식의 합 — scDrawDots) */
function scDrawChat() {
  const n = scUnread();
  scDrawDots();
  const btn = document.getElementById('sc-chat');
  if (!btn) return;
  btn.hidden = !(scOn() && sc.me);
  btn.setAttribute('aria-label', n ? `대화, 안 읽은 말 ${n}` : '대화');
  const badge = document.getElementById('sc-chat-n');
  if (badge) { badge.textContent = n > 99 ? '99+' : String(n); badge.hidden = !n; }
}
/* 탭을 바꾼다 — 커뮤니티 밖(공고 시트 · 안쪽 화면)에서 불렀으면 커뮤니티로 가서 그 탭으로.
   'wallet' 은 이제 탭이 아니다(D4) — 지갑 시트를 연다(옛 부름이 남아 있어도 막다른 길이 되지 않게) */
function scGoTab(tab) {
  if (tab === 'wallet') { scWalletSheet(); return; }
  sc.tab = SC_TABS.some(([k]) => k === tab) ? tab : 'board';
  sc.asked = true;   /* 🔴 부른 쪽이 정한 탭·칩(공고 이야기 보기 …)이 이긴다 — 이 세션에서 커뮤니티를 처음 그려도 기억한 탭·칩으로 덮지 않는다(R2 검토) */
  scSaveTab();
  /* 공고 시트(「이야기」·「팀원 모집」의 「전체 보기」)에서 왔으면 그 시트를 내린다 — 커뮤니티 밖에서 불렀을 때도(남기면 커뮤니티가 시트 밑에 그려져 안 보였다 · R2 검토) */
  if (typeof closeSheet === 'function' && $('#detail-sheet') && $('#detail-sheet').classList.contains('show')) closeSheet();
  if (typeof currentScreen !== 'undefined' && currentScreen !== 'community') {
    /* 안쪽 화면(대화 목록의 「팀 모집 보기」 …)에서 왔으면 그 화면을 놓고 쌓기를 비운다 — 커뮤니티는 새로 그린다(고른 탭으로) */
    const inner = scPageOn(currentScreen);
    if (inner) { const cur = sc.page[currentScreen]; if (cur && cur.leave) cur.leave(); sc.nav = []; }
    showScreen('community', inner ? { back: true } : undefined);
  } else renderCommunity();
  /* 누른 단추는 놓고 온 화면·시트에 숨었다 — 초점을 고른 탭으로(아직 못 그렸으면 화면 제목 · 문서 맨 앞으로 떨어지지 않게 · S14 · R2 검토) */
  scFocusBack({ screen: 'community' });
}

/* ---------------- 안쪽 화면 — 어디서 왔는지 기억하고 그 자리로 돌아간다 (2026-12-22 · 커뮤니티 재설계 R1 · synthesis S4·S5·S13) ----------------
   글·모집 글·과팅 글·대화방 같은 '길게 읽고 아래에 입력 줄이 붙는 것'은 시트가 아니라 #app 안 새 화면이다(D2) — 시트일 때의
   '맨 위에서 끌면 닫힘'·'시트 위 시트'·'키보드 뒤 입력 줄'이 같이 풀린다. 화면 장치는 앱의 것(showScreen · 오른쪽으로 쓸어 뒤로)을 그대로 쓰고,
   새로 더한 것은 **'온 곳으로 돌아가기' 쌓기 하나**다.
     scNav(이름, { key, draw, leave }) — 지금 자리(화면 · #app 스크롤 · 떠 있던 시트를 다시 여는 법 · 누른 단추)를 쌓고 그 화면을 연다.
     scNavBack() — ‹ · 오른쪽으로 쓸기 · 「목록으로」가 부르는 하나. 쌓아 둔 화면을 **다시 그리지 않고**(showScreen keep) 보던 자리로 되돌린 뒤
                   시트에서 왔으면 그 시트를 보던 자리로 다시 연다.
   🔴 돌아갈 때 목록을 다시 받지 않는다 — 숨겼다 보이기만 한다(app.js showScreen 의 keep). 안쪽 화면에서 바뀐 숫자(추천·댓글)는 그 줄만 고친다.
   🔴 안드로이드 뒤로 단추(history)는 붙이지 않는다(D7 — 앱 어디도 history 를 쓰지 않는다 · 커뮤니티만 붙이면 MY 안쪽 화면과 다르게 움직인다).
   🔴 이어보기 장부에는 넣지 않는다(D8 — resume.js RESUME_TABS 밖이라 다시 켜면 홈 · 안전). */
function scPageOn(name) { return typeof SC_PAGES !== 'undefined' && SC_PAGES.includes(name); }
/* 머리 — 제목과 작은 둘째 줄(학교 · 상대). 글자는 남이 쓴 것일 수 있어 textContent 로만 */
function scPageHead(name, title, sub) {
  const h = document.getElementById(name + '-h'), s = document.getElementById(name + '-sub');
  if (h) h.textContent = title || '';
  if (s) { s.textContent = sub || ''; s.hidden = !sub; }
}
function scPageFocus(name) {
  const h = document.getElementById(name + '-h');
  if (h && typeof h.focus === 'function') h.focus({ preventScroll: true });
}
/* 떠 있던 시트를 다시 여는 법 — 돌아오면 그 시트가 **보던 자리**로 다시 뜬다(S13 「공고 시트에서 연 글 → ‹ = 그 공고 시트」) */
function scSheetReopen(sheet) {
  const top = sheet.scrollTop;
  /* 커뮤니티 시트(대화방 · 과팅 글 …)는 다시 여는 법을 이미 안다(scSheet 의 reopen) */
  if (scSheetLive(sc.seq) && typeof sc.reopen === 'function') { const f = sc.reopen; return () => f(); }
  /* 공고 시트 — 맨 아래 붙은 커뮤니티 줄(socialSheetAttach)이 무슨 공고인지 안다 */
  const att = sheet.querySelector('.sc-attach');
  if (!att) return null;
  const { refKind, refId, refUrl } = att.dataset;
  if (refKind === 'scholarship' && refId && typeof openDetail === 'function') return () => { openDetail(refId, { keepScroll: top }); scSheetHold(top); };
  if (refKind === 'activity' && refUrl && typeof openActivityDetail === 'function') return () => { openActivityDetail(refUrl); scSheetHold(top); };
  return null;
}
/* 다시 연 공고 시트의 보던 자리 — 커뮤니티 줄(이야기 · 팀원 모집)은 받아 온 뒤에 붙어 시트 길이가 바뀐다. 붙을 때마다 그 자리로 되돌리되
   학생이 그새 굴렸으면 끌어당기지 않는다(3초 안 · 우리가 둔 자리에서 움직였으면 놓는다) */
function scSheetHold(top) { sc.sheetHold = { top, at: Date.now(), set: null }; scSheetHoldApply(); }
function scSheetHoldApply() {
  const h = sc.sheetHold, sheet = $('#detail-sheet');
  if (!h || !sheet || !sheet.classList.contains('show')) return;
  /* 연 줄(이야기 …)이 이제 붙었으면 초점을 그리로 — 그동안은 시트 제목에 두었다(scFocusBack). 학생이 그새 다른 데로 옮겼으면 그대로 */
  if (h.focus) {
    const el = sheet.querySelector(h.focus);
    if (el && (document.activeElement === h.focusFrom || document.activeElement === document.body)) { el.focus({ preventScroll: true }); h.focus = null; }
  }
  if (Date.now() - h.at > 3000 || (h.set != null && Math.abs(sheet.scrollTop - h.set) > 2)) { sc.sheetHold = null; return; }
  sheet.scrollTop = h.top;
  h.set = sheet.scrollTop;
}
/* 누른 단추를 다시 찾는 법 — 돌아왔을 때 그 단추가 다시 그려졌어도(목록을 새로 그림 · 공고 시트를 다시 엶) 같은 줄을 찾는다.
   id 가 있으면 그것 · 없으면 태그 + data-* 전부(예: button[data-cm="open"][data-id="11"]) */
function scOpenerKey(el) {
  if (!el || !el.attributes || el === document.body || el === document.documentElement) return '';
  if (el.id) return '#' + CSS.escape(el.id);
  const data = Array.from(el.attributes).filter((a) => /^data-/.test(a.name)).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return data ? el.tagName.toLowerCase() + data : '';
}
/* 제목에 초점 — 누르는 것이 아니라 테두리는 그리지 않는다(.sc-page-head h2 와 같은 꾀 · social.css [data-sc-head]) */
function scFocusHead(h) {
  if (!h) return null;
  if (!h.hasAttribute('tabindex')) { h.setAttribute('tabindex', '-1'); h.setAttribute('data-sc-head', ''); }
  h.focus({ preventScroll: true });
  return h;
}
/* 돌아온 뒤 초점(S14 · 2026-12-22 R1 검토 — 전에는 ‹·쓸기로 돌아오면 초점이 문서 맨 앞 BODY 로 떨어졌다) —
   연 단추로 · 그 단추가 다시 그려졌으면 같은 줄을 다시 찾고 · 못 찾으면 그 화면의 머리로
   (안쪽 화면 = 제목 · 커뮤니티 목록 = 고른 탭 · 다시 연 공고 시트 = 시트 제목 — 커뮤니티 줄은 받아 온 뒤에 붙으니 그때 그 줄로 · scSheetHoldApply) */
function scFocusBack(prev) {
  const sheet = $('#detail-sheet');
  const inSheet = !!(prev.inSheet && sheet && sheet.classList.contains('show'));
  const root = inSheet ? sheet : document.getElementById('screen-' + prev.screen);
  if (!root) return;
  /* 연 단추가 그 화면 안에 살아 있으면 그것 — 가운데 쓰기 알약(#sc-fab)은 화면 밖(#app 바로 밑)이지만 커뮤니티에 돌아오면 다시 보인다 */
  const live = prev.opener && prev.opener !== document.body && prev.opener.isConnected && (root.contains(prev.opener) || (prev.opener.id === 'sc-fab' && !inSheet && prev.screen === 'community')) ? prev.opener : null;
  const el = live || (prev.openerKey ? root.querySelector(prev.openerKey) : null);
  if (el && typeof el.focus === 'function') {
    el.focus({ preventScroll: true });
    if (document.activeElement === el) return;
  }
  if (inSheet) {
    const head = scFocusHead(sheet.querySelector('.sheet-title'));
    if (sc.sheetHold && prev.openerKey) Object.assign(sc.sheetHold, { focus: prev.openerKey, focusFrom: head });
    return;
  }
  if (scPageOn(prev.screen)) {
    scPageFocus(prev.screen);
    /* 다시 그리는 화면(덮였던 글 화면 …)의 연 줄은 받아 온 뒤에 생긴다 — 머리에 둔 초점을 그 줄이 그려지는 때 옮긴다(scFocusWantApply · R9b) */
    if (prev.openerKey) sc.focusWant = { key: prev.openerKey, screen: prev.screen, from: document.activeElement, at: Date.now() };
    return;
  }
  const tab = root.querySelector('.sc-tab[aria-selected="true"]');
  if (tab) tab.focus({ preventScroll: true });
  else scFocusHead(root.querySelector('h2'));
}
/* 돌아온 화면의 연 줄이 이제 그려졌다 — 초점이 아직 머리(또는 문서 맨 앞)에 있으면 그 줄로(3초 안 · 학생이 그새 옮겼으면 그대로 · 그 화면일 때만) */
function scFocusWantApply() {
  const w = sc.focusWant;
  if (!w) return;
  if (Date.now() - w.at > 3000 || typeof currentScreen === 'undefined' || currentScreen !== w.screen) { sc.focusWant = null; return; }
  const root = document.getElementById('screen-' + w.screen), el = root ? root.querySelector(w.key) : null;
  const a = document.activeElement;
  if (el && (a === w.from || a === document.body)) { el.focus({ preventScroll: true }); sc.focusWant = null; }
}
function scNav(name, page) {
  if (typeof showScreen !== 'function' || !scPageOn(name)) return;
  sc.focusWant = null;
  const from = typeof currentScreen !== 'undefined' ? currentScreen : '';
  if (!scPageOn(from)) sc.nav = [];   // 바깥(목록 · 공고) 화면에서 새로 들어왔다 — 지난 쌓기는 버린다(아래 탭으로 다른 데 다녀온 자국)
  const sheet = document.getElementById('detail-sheet');
  const sheetUp = !!(sheet && !sheet.hidden && sheet.classList.contains('show'));
  /* 연 단추 — 부른 쪽이 준 것(page.from · 누른 줄)이 먼저다. 아이폰은 누른 단추에 초점을 주지 않아 document.activeElement 는 엉뚱한 것일 수 있다 */
  const opener = (page && page.from) || document.activeElement;
  sc.nav.push({ screen: from, scroll: appScroller().scrollTop, page: sc.page[from] || null, reopen: sheetUp ? scSheetReopen(sheet) : null,
    opener, openerKey: scOpenerKey(opener), inSheet: !!(sheetUp && opener && sheet.contains(opener)) });
  if (sc.nav.length > 20) sc.nav.shift();
  /* 시트 위에 화면을 얹지 않는다 — 시트는 내리고(돌아오면 위에서 적어 둔 법으로 다시 연다) 화면으로 간다 */
  if (sheetUp) closeSheet();   // (대화방은 화면이라 여기서 멈추지 않는다 — 덮이는 방은 제 leave 가 멈춘다 · R6)
  const cur = sc.page[from];
  if (cur && cur.leave) cur.leave();
  sc.page[name] = page || null;
  showScreen(name);
  if (page && page.draw) page.draw({});
  scDrawFab();   // 쓰기 알약은 화면마다 다르다(공고 모아 보기 「이야기 쓰기」 · 그 밖의 안쪽 화면에는 없다 — scFabAction 이 지금 화면을 본다)
  scPageFocus(name);
}
function scNavBack() {
  const cur = sc.page[typeof currentScreen !== 'undefined' ? currentScreen : ''];
  if (cur && cur.leave) cur.leave();
  const prev = sc.nav.pop();
  if (!prev || !prev.screen || prev.screen === 'onboarding') { showScreen('community', { back: true }); scFocusBack({ screen: 'community' }); return; }
  const inner = scPageOn(prev.screen);
  /* 같은 화면(예: 글 화면)이 그 사이 다른 것으로 덮였으면 그때 것을 다시 그린다 — 덮이지 않았으면 숨겼다 보이기만 */
  const intact = !inner || sc.page[prev.screen] === prev.page;
  showScreen(prev.screen, { back: true, keep: true, scroll: intact ? prev.scroll : 0 });
  if (!intact && prev.page) { sc.page[prev.screen] = prev.page; if (prev.page.draw) prev.page.draw({ scroll: prev.scroll }); }
  /* 덮이지 않아 다시 그리지 않은 화면 — 덮일 때 놓은 것(leave)을 되잡는다(enter · 있을 때만). 🔴 쓰기 화면은 leave 에서 sc.write 를 놓으므로
     안 되잡으면 지갑 전체 등에 다녀온 뒤 「올리기」·값 확인 시트의 주 단추가 아무 일도 안 했다(R3 검토) */
  else if (prev.page && prev.page.enter) prev.page.enter();
  sc.sheetHold = null;              // 지난번 시트의 붙잡기는 놓는다 — 아래에서 다시 연 시트만 붙잡는다(초점 되돌리기가 엉뚱한 시트에 걸리지 않게)
  if (prev.reopen) prev.reopen();   // 공고 시트에서 왔으면 그 시트를 보던 자리로
  /* 쓰기 알약 — 돌아온 화면의 것으로(다시 그리지 않은 커뮤니티 목록 · 공고 모아 보기도 · keep 이라 renderCommunity 를 지나지 않는다) */
  scDrawFab();
  /* 초점은 연 단추로 — 다시 그려졌으면 같은 줄을 찾고, 못 찾으면 그 화면의 머리로(scFocusBack) */
  scFocusBack(prev);
}

function renderCommunity() {
  const box = $('#community-body');
  if (!box) return;
  if (typeof socialConfigured !== 'function' || !socialConfigured()) {
    box.innerHTML = '<div class="sc-gate empty"><p class="sc-gate-title">커뮤니티는 준비 중이에요</p></div>';
    return;
  }
  sc.armed = true;
  const asked = sc.asked;   // 밖에서 탭·칩을 정해 열었는가(scGoTab) — 한 번만 쓴다
  sc.asked = false;
  /* 로그아웃했거나 다른 계정으로 바뀌었으면 앞사람의 사본을 잊는다 — 그리고 **이 계정이 이 기기에서 고른 탭·칩**을 되살린다(S2 · BD-14 · D8: 화면 장부는 아니다).
     🔴 이 갈래는 그 세션에서 커뮤니티를 **처음** 그릴 때도 돈다(sc.user 처음값 '') — 밖에서 탭·칩을 정해 열었으면(공고 시트 「전체 보기」 → 그 공고 이야기 ·
        활동 시트 → 팀 모집) 되살리지 않는다. 되살리면 그것을 덮어 인기 목록·게시판에 떨어졌다(R2 검토 · 돌아온 주소 sc.backTo 를 되살린 뒤에 쓰는 것과 같은 약속) */
  if (sc.user !== scMyId()) {
    sc.user = scMyId(); sc.me = null; sc.doc = null; sc.meLoaded = false; sc.wallet = null; sc.rooms = null; sc.roomsSig = '';
    sc.verify = { mode: 'mail', sent: '', err: '' };
    sc.drafts = {}; sc.back = null; sc.reopen = null; sc.roomsErr = null; sc.hasNew = false; sc.nav = []; sc.page = {}; sc.sheetHold = null;
    sc.write = null; sc.confirmRun = null; sc.seen = null; sc.news = null; sc.roomsPastOpen = false; sc.balStale = false; sc.holdsLast = null;
    sc.roomsPick = 'all'; sc.barOff = {};
    scRoomStop();
    if (typeof cmReset === 'function') cmReset();
    if (typeof tmReset === 'function') tmReset();
    if (typeof gtReset === 'function') gtReset();
    if (!asked) {
      const saved = scStoreGet('sc-tab');
      sc.tab = SC_TABS.some(([k]) => k === saved) ? saved : 'board';   // 옛 판의 'chat'·'wallet' · 모르는 글자는 게시판
      if (typeof cmRestorePick === 'function') cmRestorePick();
    }
  }
  scDrawFab();   // 쓰기 알약 — 로그아웃·다른 계정·불러오는 중이면 숨는다(전에는 지난 계정의 알약이 로그인 문턱 위에 떠 있었다 · R3 검토)
  if (!signedIn()) {
    box.innerHTML = `
      <div class="sc-gate empty">
        <p class="sc-gate-title">로그인하면 커뮤니티를 볼 수 있어요</p>
        <button class="btn btn-primary" data-sc="login">로그인</button>
      </div>`;
    scDrawPurse();
    scDrawChat();   // 로그인 전에는 알약·대화 단추 둘 다 숨는다(S1)
    return;
  }
  if (!sc.meLoaded) {
    box.innerHTML = scSkel(4);
    Promise.all([scLoadMe(), scLoadWallet()]).then(() => renderCommunity());
    return;
  }
  /* 결제·본인확인 창에서 돌아왔다(#community/<탭>) — 다 그리기 전에 그 탭으로 · 지갑이면 그린 뒤 지갑 시트를(결제는 지갑 시트 · GT-06 · W14) */
  const back = sc.backTo;
  sc.backTo = '';
  if (back && back !== 'wallet') { sc.tab = back; scSaveTab(); }
  /* 위 글자 탭 셋 → 그 아래 '지금 할 일' 한 줄(있을 때만 · 과팅 탭은 문턱 카드가 대신) → 그 탭의 칩 줄과 목록(S1·S2).
     🔴 닉네임·학교 줄(.sc-me)은 머리에 두지 않는다 — 지갑 시트 맨 밑 작은 줄(D5 임시 자리) · 쓰는 순간의 신원은 쓰기 화면이 보인다(BD-09).
     탭은 고른 칸만 Tab 차례에 들고(tabindex 0) 나머지는 화살표·Home·End 로 옮긴다(WAI-ARIA 탭 · 아래 keydown) */
  box.innerHTML = `
    <div class="sc-tabs" role="tablist" aria-label="커뮤니티">
      ${SC_TABS.map(([k, l]) => `<button type="button" role="tab" id="sc-tab-${k}" aria-controls="sc-pane" aria-selected="${sc.tab === k}" tabindex="${sc.tab === k ? 0 : -1}" class="sc-tab ${sc.tab === k ? 'active' : ''}" data-sc="tab" data-v="${k}">${l}</button>`).join('')}
    </div>
    <div id="sc-todo"></div>
    <div id="sc-pane" role="tabpanel" aria-labelledby="sc-tab-${sc.tab}"></div>`;
  scDrawTodo();
  scDrawPurse();
  scDrawChat();
  scRenderTab();
  /* 대화 단추의 숫자 — 커뮤니티를 열면 한 번(학교 확인 뒤에만 · 부팅 때는 0건 그대로), 그 뒤로는 30초마다(scInboxStart) */
  if (sc.me && sc.rooms === null) scLoadRooms();
  /* 새 소식(S12) — 커뮤니티를 열 때 한 번(장부 · 내 글 · 신청 · 과팅 → 탭 점 · 열 때 알림 하나) · 그 뒤로는 60초마다(scInboxStart 두 틱마다) */
  if (sc.me) scNewsCheck({ open: true });
  scInboxStart();
  if (back === 'wallet' && !scResumeTake()) scWalletSheet();   // 결제에서 돌아왔으면 하던 곳(충전을 연 화면 · W14) · 아니면 지갑 시트
}
/* 지금 할 일 — 하나만(S1). 학교 확인 전 · 확인 기간 지남 · 닉네임 없음. [글자, 단추] 또는 null(할 일 없음 · 이용 정지는 할 일이 아니다).
   tab 이 과팅이면 그 탭의 말로(과팅 문턱 카드가 같은 함수를 쓴다 — 두 곳이 갈라지지 않게) */
function scTodo(tab) {
  const m = sc.me;
  if (!m) return [tab === 'gating' ? '학교를 확인해야 볼 수 있어요' : '글쓰기·팀 지원은 학교 확인 뒤에 돼요', '학교 확인'];
  if (m.expired) return ['학교 확인 기간이 지났어요', '다시 확인'];
  if (!m.nickname) return ['닉네임이 아직 없어요', '닉네임 정하기'];
  return null;
}
/* 탭 아래 상태 줄 — 과팅 탭에서는 그리지 않는다(문턱 카드가 같은 일을 한다 · 단추가 두 개 겹치지 않게 · GT-06) */
function scDrawTodo() {
  const el = document.getElementById('sc-todo');
  if (!el) return;
  const t = sc.tab === 'gating' ? null : scTodo(sc.tab);
  el.innerHTML = t ? `<div class="sc-note"><span>${esc(t[0])}</span><button type="button" class="btn btn-primary" data-sc="verify">${esc(t[1])}</button></div>` : '';
}
/* 내 확인 상태(sc.me)가 바뀌었는데 커뮤니티를 통째로 다시 그리지 않을 때 — 머리 쪽(상태 줄 · 대화 단추)과 과팅 탭의 문턱 카드만 그 자리에서 고친다.
   🔴 안쪽 화면(글 …)에서 학교 확인·닉네임을 마치고 ‹ 로 돌아오면 커뮤니티는 다시 그리지 않는다(showScreen keep) — 여기서 고쳐 두지 않으면
      「글쓰기·팀 지원은 학교 확인 뒤에 돼요 [학교 확인]」이 남고(누르면 이미 확인한 학생에게 메일 인증 시트) 대화 단추가 숨은 채였다(R2 검토).
      목록은 다시 받지 않는다(돌아와 목록 요청 0 · 새 소식 확인도 켜지 않는다) · 커뮤니티를 아직 안 그렸으면 상태 줄·탭 칸이 없어 대화 단추만 제 상태가 된다 */
function scMeRefresh() {
  scDrawTodo();
  scDrawChat();
  if (sc.tab === 'gating') scRenderTab();
  scDrawFab();   // 학교 확인을 마쳤으면 쓰기 알약이 선다
}

/* 지금 탭을 그린다 — 받아 오는 약속을 돌려준다(당겨서 새로고침의 돌림표가 다 받을 때까지 돈다 · scRefreshTab) */
function scRenderTab() {
  const pane = $('#sc-pane');
  if (!pane) return Promise.resolve();
  /* 표에 든 탭만 — Map 이라 모르는 글자(`constructor` 등)가 물려받은 함수를 꺼내지 못한다 · 함수일 때만 부른다(보안 점검 2026-12-31) */
  const tabs = new Map([['board', typeof cmRender === 'function' && cmRender], ['team', typeof tmRender === 'function' && tmRender],
    ['gating', typeof gtRender === 'function' && gtRender]]);
  const fn = tabs.get(sc.tab);
  let done = null;
  if (typeof fn === 'function') done = fn(pane);
  else pane.innerHTML = '<div class="empty">준비 중이에요</div>';
  scDrawFab();
  return Promise.resolve(done);
}
/* 목록 사본이 아직 쓸 만한가(S2 — 탭을 오가도 30초 안이면 다시 받지 않는다 · 다시 받는 길은 당겨서 새로고침) */
function scFresh(at) { return !!at && Date.now() - at < SC_LIST_TTL_MS; }
/* 당겨서 새로고침(BD-12 · S14 · 2026-12 재설계 R3) — 지금 보이는 커뮤니티 목록 화면만 다시 받는다(장학 자료는 받지 않는다 · app.js onRefresh 가 부른다).
   약속을 돌려준다(돌림표는 다 받을 때까지 돈다) · 글·방·쓰기 화면은 당기기가 막혀 있다(app.js isBlocked) */
function scRefreshTab() {
  const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
  if (at === 'community') {
    if (!scOn() || !sc.meLoaded) { renderCommunity(); return Promise.resolve(); }
    const jobs = [scLoadWallet()];
    if (sc.me) jobs.push(scLoadRooms(), scNewsCheck({}));
    if (sc.tab === 'board' && typeof cmReset === 'function') { cm.posts = null; cm.at = 0; if (cm.find) cm.find.rows = null; }   // 찾기가 열려 있으면 같은 말로 다시 묻는다(BD-08)
    else if (sc.tab === 'team' && typeof tmReset === 'function') { tm.posts = null; tm.cards = null; tm.offers = null; tm.at = {}; }
    else if (sc.tab === 'gating' && typeof gtReset === 'function') { gt.posts = null; gt.mine = null; gt.requests = null; gt.at = 0; }
    jobs.push(scRenderTab());
    return Promise.all(jobs).then(() => undefined, () => undefined);
  }
  const pg = scPageOn(at) ? sc.page[at] : null;
  if (!pg || !pg.draw) return Promise.resolve();
  /* 🔴 알던 것을 먼저 비우지 않는다 — 비우고 한 번 못 받으면 지갑 화면이 통째로 오류 한 줄이 되고 머리줄 토큰 알약이 숨고 대화 숫자가 사라졌다(R3 검토).
     지갑은 새로 받은 뒤 그린다(못 받으면 scLoadWallet 이 알던 지갑을 둔다) · 대화 목록은 그리는 함수가 늘 새로 받는다 */
  const before = at === 'cwallet' ? scLoadWallet() : null;
  return Promise.resolve(before).then(() => pg.draw({ quiet: true })).then(() => undefined, () => undefined);
}

/* ---------------- 학교 확인 — ① 학교 메일 ② 학생증·재학증명서 · 닉네임 ---------------- */
function scVerifyOpen() {
  if (!scOn()) { if (typeof openAuthSheet === 'function') openAuthSheet('in'); return; }
  const m = sc.me;
  if (m && !m.expired && !m.nickname) { scProfileOpen(); return; }
  const v = sc.verify;
  const waiting = sc.doc && sc.doc.status === 'pending';
  const rejected = sc.doc && sc.doc.status === 'rejected' && !m;
  const schools = (typeof UNIVERSITIES !== 'undefined' && Array.isArray(UNIVERSITIES)) ? UNIVERSITIES : [];
  const mySchool = (typeof state !== 'undefined' && state.profile && state.profile.school) || '';
  scSheet(`
    <h3 class="sheet-title">학교 확인</h3>
    <p class="sc-lead">매년 3월에 다시 확인해요.</p>
    ${scChips('sc-vmode', [['mail', '학교 메일'], ['doc', '학생증·재학증명서']], v.mode, '학교 확인 방법')}
    <div id="sc-vbody">
    ${v.mode === 'mail' ? `
      <label class="field">
        <span class="field-label">학교 이메일</span>
        <input type="email" id="sc-email" placeholder="name@school.ac.kr" value="${esc(v.sent || '')}"
          autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" ${v.sent ? 'readonly' : ''} />
        <span class="field-hint">이메일 주소는 저장하지 않아요.</span>
      </label>
      ${v.sent ? `
      <div class="field">
        <label class="field-label" for="sc-code">인증 번호 6자리</label>
        <div class="sc-code-row"><input type="text" id="sc-code" placeholder="000000" inputmode="numeric" maxlength="6" autocomplete="one-time-code" spellcheck="false" aria-describedby="sc-code-h" />${v.at ? '<span class="sc-code-left" id="sc-code-left" aria-hidden="true"></span>' : ''}</div>
        <span class="field-hint" id="sc-code-h">메일이 안 오면 스팸함을 봐 주세요.<span class="sr-only"> 번호는 10분 동안 써요.</span></span>
      </div>` : ''}
      <p class="auth-err" id="sc-verr" ${v.err ? '' : 'hidden'}>${esc(v.err)}</p>
      ${v.sent
        ? `<button class="btn btn-primary btn-lg" data-sc="mail-check">번호 확인</button>
           <button class="btn btn-outline" data-sc="mail-reset">다른 이메일로 다시 받기</button>`
        : '<button class="btn btn-primary btn-lg" data-sc="mail-send">인증 번호 받기</button>'}
    ` : waiting ? `
      <div class="sc-card"><p class="sc-card-title">서류를 확인하고 있어요</p>
        <p class="sc-lead">${esc(sc.doc.school)} · ${esc(scWhen(sc.doc.created_at))} 제출</p></div>
    ` : `
      ${rejected ? `<div class="sc-card"><p class="sc-card-title">지난 서류는 확인되지 않았어요</p>${sc.doc.reason ? `<p class="sc-lead">${esc(sc.doc.reason)}</p>` : ''}</div>` : ''}
      <p class="sc-lead">주민등록번호·학번은 가리고 찍어 주세요. 운영자 확인 뒤 사진은 바로 지워요.</p>
      <div class="field"><span class="field-label">서류</span>
        ${scChips('sc-dkind', [['student_id', '학생증'], ['enrollment', '재학증명서']], 'student_id', '서류')}</div>
      <label class="field"><span class="field-label">학교</span>
        <input type="text" id="sc-dschool" list="sc-schools" maxlength="40" autocomplete="off" value="${esc(mySchool)}" placeholder="학교 이름" />
        <datalist id="sc-schools">${schools.map((s) => `<option value="${esc(s)}"></option>`).join('')}</datalist></label>
      <label class="field"><span class="field-label">학과</span>
        <input type="text" id="sc-ddept" maxlength="40" autocomplete="off" placeholder="예: 국어국문학과" /></label>
      ${scFileField('sc-dfile', '사진')}
      <p class="auth-err" id="sc-verr" hidden></p>
      <button class="btn btn-primary btn-lg" data-sc="doc-send">확인 요청</button>
    `}
    </div>`);
  scCodeTick();
}
/* 학교 메일 번호의 남은 시간(GT-06 · 위밋 「1:59」·「재전송」 꼴) — 번호 칸 오른쪽 「9:41」(10분부터 줄어듦) · 0 이 되면 그 자리가 글자 단추 「다시 받기」(같은 주소로 다시 보낸다).
   🔴 SC_CODE_TTL_MS 는 서버 CODE_TTL_MS(server/social/worker.js · 번호는 10분)와 한 짝이다(관문 test-collector 「커뮤니티」 ⑦) — 서버만 바꾸면 화면이 거짓 시간을 센다.
   시간 글자는 낭독기에 매초 읽히지 않게 숨기고(aria-hidden) 칸 설명에 「번호는 10분 동안 써요」를 둔다 · 시트가 닫히면(칸이 사라지면) 저절로 멈춘다 */
const SC_CODE_TTL_MS = 10 * 60 * 1000;
function scCodeLeft() { const at = Number(sc.verify && sc.verify.at) || 0; return at ? Math.max(0, at + SC_CODE_TTL_MS - Date.now()) : 0; }
function scCodeClock(ms) { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function scCodeTick() {
  clearTimeout(sc.codeTimer);
  const el = document.getElementById('sc-code-left'), sheet = $('#detail-sheet');
  if (!el || !el.isConnected || !sheet || !sheet.classList.contains('show')) return;   // 시트를 닫았다 — 시계도 멈춘다(다시 열면 scVerifyOpen 이 새로 세운다)
  const left = scCodeLeft();
  if (left >= 1000) { el.textContent = scCodeClock(left); sc.codeTimer = setTimeout(scCodeTick, (left % 1000) || 1000); return; }
  el.outerHTML = '<button type="button" class="btn-link sc-code-again" data-sc="mail-resend">다시 받기</button>';
}
async function scMailSend() {
  const email = scVal('sc-email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { scErrShow('sc-verr', '이메일 주소를 다시 확인해 주세요', 'sc-email'); return; }
  const res = await scWorker('/verify/send', { email });
  if (!res.ok) { sc.verify.err = scErrText(res); scErrShow('sc-verr', sc.verify.err); return; }
  sc.verify = { mode: 'mail', sent: email, err: '', at: Date.now() };   // at — 번호를 받은 때(남은 시간 「9:41」 · GT-06)
  scVerifyOpen();
}
async function scMailCheck() {
  const code = scVal('sc-code');
  if (!/^\d{6}$/.test(code)) { scErrShow('sc-verr', '번호 6자리를 적어 주세요', 'sc-code'); return; }
  const res = await scWorker('/verify/check', { code });
  if (!res.ok) {
    const left = res.json && typeof res.json.left === 'number' && res.json.left >= 0 ? ` (남은 횟수 ${res.json.left})` : '';
    scErrShow('sc-verr', scErrText(res) + left);
    return;
  }
  sc.verify = { mode: 'mail', sent: '', err: '' };
  await Promise.all([scLoadMe(), scLoadWallet()]);
  scMeRefresh();   // 상태 줄이 「닉네임이 아직 없어요」로 — 닉네임 시트를 그냥 내려도 「학교 확인 뒤에」가 남지 않게(R2 검토)
  toast('학교 확인이 끝났어요');
  scProfileOpen();
}
async function scDocSend() {
  const school = scVal('sc-dschool'), dept = scVal('sc-ddept'), kind = scPicked('sc-dkind') || 'student_id';
  const file = (document.getElementById('sc-dfile') || {}).files;
  if (school.length < 2) { scErrShow('sc-verr', '학교 이름을 적어 주세요', 'sc-dschool'); return; }
  if (!file || !file[0]) { scErrShow('sc-verr', '사진을 골라 주세요', 'sc-dfile'); return; }
  const up = await scUpload('verify', file[0]);
  if (!up.ok) { scErrShow('sc-verr', up.error); return; }
  const res = await scRpc('verify_doc_submit', { p_kind: kind, p_school: school, p_dept: dept, p_path: up.path });
  if (!res.ok) { scDeleteFile(up.path); scErrShow('sc-verr', scErrText(res)); return; }   // 신청이 안 됐으면 올린 사진을 남기지 않는다
  await scLoadMe();
  scVerifyOpen();
}
/* 닉네임·학과 — 첫 닉네임은 그냥 정하고, 바꾸는 것은 토큰을 쓴다(값은 서버 표).
   back — 지갑 시트 맨 밑 줄(D5 임시 자리)에서 열었으면 「돌아가기」가 그 시트로(시트 위에 시트를 얹지 않고 갈아 끼운다 · S4) */
function scProfileOpen(back) {
  const m = sc.me || {};
  const major = (typeof state !== 'undefined' && state.profile && state.profile.major) || '';
  scSheet(`
    <h3 class="sheet-title">${m.nickname ? '내 이름 바꾸기' : '닉네임 정하기'}</h3>
    <p class="sc-lead">확인한 학교: <strong>${esc(m.school || '')}</strong>. 학교·닉네임·학과는 다른 학생에게 보여요. 실명·학번은 쓰지 않아요.</p>
    ${/* 친 닉네임·학과는 쓰던 글처럼 남는다(W07 · R3 검토 — 모자라 「토큰 받는 법」에 다녀오면 다시 그린 시트가 친 글자를 잃었다) · 저장되면 지운다 */ ''}
    <label class="field"><span class="field-label">닉네임 (2~10자 · 한글·영문·숫자)</span>
      <input type="text" id="sc-nick" maxlength="10" value="${esc(scDraft('sc:prof:nick') || m.nickname || '')}" autocomplete="off" autocapitalize="none" spellcheck="false" data-was="${esc(m.nickname || '')}" data-keep="sc:prof:nick" /></label>
    <label class="field"><span class="field-label">학과</span>
      <input type="text" id="sc-dept" maxlength="40" value="${esc(scDraft('sc:prof:dept') || m.dept || major)}" placeholder="예: 국어국문학과" autocomplete="off" data-keep="sc:prof:dept" /></label>
    <p class="auth-err" id="sc-perr" hidden></p>
    <div id="sc-nick-cost"></div>
    <button class="btn btn-primary btn-lg" data-sc="profile-save">저장</button>
    <div id="sc-nick-short"></div>
    ${typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`, () => scProfileOpen(back));
  sc.back = typeof back === 'function' ? back : null;
  scNickSync();
}
/* 닉네임을 **바꾸면** 토큰이 나간다(W08 ② · 첫 닉네임은 값이 없다) — 바꿔 쓰는 순간 단추가 그 값을 말하고(「토큰 10개 쓰고 저장」 · 값 줄이 그 위에)
   두 번 눌러야 나간다(scArm · S10) · 모자라면 그 자리(W07). 그대로면 「저장」 한 번 */
function scNickCharge() {
  const el = document.getElementById('sc-nick');
  const price = scPrice('nick.change');
  return !!(el && el.dataset.was && price && String(el.value || '').trim() !== el.dataset.was) ? price : 0;
}
function scNickSync() {
  const b = document.querySelector('#detail-sheet [data-sc="profile-save"]');
  if (!b || b._scArmed || b._scBusy) return;
  const p = scNickCharge();
  const short = p ? scShortOf('nick.change', p) : null;
  b.textContent = p ? scCommitLabel('nick.change', p, '저장') : '저장';
  if (short) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
  const cost = document.getElementById('sc-nick-cost'), sh = document.getElementById('sc-nick-short');
  if (cost) cost.innerHTML = p ? `<p class="sc-cost">${esc(scCostLine('nick.change', p, '바꾼 닉네임으로 보여요'))}</p>` : '';
  if (sh) sh.innerHTML = scShortHtml(short);
}
async function scProfileSave() {
  const nick = scVal('sc-nick'), dept = scVal('sc-dept');
  if (!SC_NICK_RE.test(nick)) { scErrShow('sc-perr', '닉네임은 2~10자의 한글·영문·숫자로 정해 주세요', 'sc-nick'); return; }
  const res = await scRpc('member_set_profile', { p_nickname: nick, p_dept: dept });
  if (!res.ok) {
    if (/no_tokens/.test(scErrCode(res))) { await scLoadWallet(); scNickSync(); }   // 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07)
    scErrShow('sc-perr', scErrText(res));
    return;
  }
  scDraftClear('sc:prof:');
  await Promise.all([scLoadMe(), scLoadWallet()]);
  closeSheet();
  toast('저장했어요');
  /* 커뮤니티에 있으면 다시 그린다(상태 줄 · 대화 단추가 바뀐다) — 다른 화면(글 화면 · 공고 시트에서 연 지갑 시트 …)이면 그 화면 그대로 두고
     커뮤니티의 머리 쪽만 그 자리에서 고친다(scMeRefresh — ‹ 로 돌아오면 다시 그리지 않으므로 · R2 검토) */
  if (typeof currentScreen === 'undefined' || currentScreen === 'community') renderCommunity();
  else scMeRefresh();
}

/* ---------------- 성인 확인 — 휴대폰 본인확인(과팅 · 결제) ---------------- */
/* 결제·본인확인 창(social-pay.html)에서 **하던 곳으로** 돌아온다(2026-12-19 재설계 R0 · synthesis 9절 12 · GT-06) — 전에는 늘 지갑 탭이었다
   (과팅 문턱에서 성인 확인을 하고 와도 지갑이 열렸다). 결제는 지갑 · 본인확인은 시작한 곳 — 창이 back 으로 받아 #community/<곳> 으로 돌려준다.
   R2(2026-12-22) — 지갑은 이제 탭이 아니다(D4): 'wallet' 이 오면 커뮤니티(이 기기에서 고른 탭)를 열고 **지갑 시트**를 띄운다(W11 · W14 「결제 뒤 지갑으로」).
   🔴 주소는 밖에서 온 글자다 — 탭 이름은 SC_TABS 에 있는 것만 · 맨 #community(옛 창)·모르는 이름은 예전처럼 지갑(시트). 순수 함수(검사가 부른다) */
function scBackTab(hash) {
  const m = String(hash || '').match(/^#community(?:\/([a-z]+))?$/);
  if (!m) return '';
  return SC_TABS.some(([k]) => k === m[1]) ? m[1] : 'wallet';
}
/* 본인확인 창 주소 — 돌아올 곳을 싣는다(지갑에서 토큰을 사려다 왔으면 지갑, 아니면 과팅 · 창은 이 둘만 받는다).
   R2 — 지갑이 탭이 아니라서 '지금 고른 탭'으로는 알 수 없다 → 연 쪽이 말한다(scAdultOpen(from) → 단추의 data-back). 모르는 글자는 과팅 */
function scIdvUrl(from) { return 'social-pay.html?mode=idv&back=' + (from === 'wallet' ? 'wallet' : 'gating'); }
/* from — 'wallet' 이면 지갑에서 토큰을 사려다 온 것(충전 시트 scChargeOpen · 「결제」 pack-buy · 주문이 need_adult) · 그 밖(과팅 문턱 · 서버가 need_adult)은 과팅 */
function scAdultOpen(from) {
  if (!sc.me) { scVerifyOpen(); return; }
  const can = typeof socialIdvConfigured === 'function' && socialIdvConfigured();
  scSheet(`
    <h3 class="sheet-title">성인 확인</h3>
    <p class="sc-lead">과팅·토큰 구매에는 휴대폰 본인확인이 필요해요. 이름·생년월일·전화번호는 저장하지 않고, 성인 여부와 1인 1계정만 확인해요.</p>
    ${can ? `<a class="btn btn-primary btn-lg" href="${esc(scIdvUrl(from))}" data-sc="idv-go" data-back="${from === 'wallet' ? 'wallet' : 'gating'}">본인확인 하러 가기</a>`
          : '<div class="sc-card"><p class="sc-card-title">본인확인은 준비 중이에요</p></div>'}`);
}

/* ---------------- 지갑 — 머리줄 알약 → 그 자리 지갑 시트(W11) → 「지갑 전체」 화면(#screen-cwallet · W04) ----------------
   2026-12-22 재설계 R2 · D4 — 지갑은 탭이 아니다. 레퍼런스(듀오링고 윗줄 계기 · 텔레그램 잔액 카드 · 에타 「내 티켓 현황」)처럼 **쓰는 자리에서 여는 시트**.
   🔴 알약·실패 알림의 「지갑」·「토큰 받는 방법 보기」는 보던 화면(탭 · 공고 시트)을 떠나지 않는다 — 시트를 닫으면 그 자리 그대로(다시 그리지 않는다)
   2026-12-23 재설계 R8(지갑 P0 · synthesis 4-5 W01·W02·W03·W05·W11 · 6절 8번):
     · 잔액 카드(W01 · scBalanceHtml 한 곳 — 시트와 지갑 전체가 같이) = 큰 숫자 + 누르는 알약 최대 둘(「맡긴 토큰 3 ›」 → 맡긴 토큰 시트 W02 · 「확인 중 1 ›」 → 올린 인증·제보 W06) ·
       결제가 켜졌을 때만 「충전」 하나(꾸러미 단추를 카드 안에 늘어놓지 않는다)
     · 맡긴 토큰 시트(W02 · scHoldsOpen) = 어디에 얼마 · 언제 돌아오나 · 누르면 그 글 · 「거두기」/「물리기」(두 번 · 팀·과팅 화면과 같은 함수)
     · 받는 법 줄(W05 · scEarnRows) = 누르면 그 일(SC_EARN_GO) · 「하루 5번 · 오늘 2번」·「오늘 다 받았어요」·「받았어요」(오늘 = 한국 날짜 — 서버 0014 used·done)
     · 내역 줄(W03 · scLedgerPage · scLedRowsHtml · 갈 곳은 scLedgerGo 한 곳) = 날짜 칸(그날 첫 줄에만) · 「무엇 · 어느 글」 · 「14:20 · 쓰임」 · 갈 곳이 있으면 › · 무료로 맡긴 것도 0 줄로
   2026-12-23 재설계 R9b(지갑 P1 화면): 내역 칩 「전체 · 받음 · 씀」 · 20줄씩 「더 보기」 · 이번 달 한 줄(W04 · W20) · 충전 시트(W14 · scChargeOpen) · 심사 결과 새 소식(W06) ·
     나중에 들어온·돌아온 토큰 알림의 이름표·톡 · 내가 거둔 것은 새 소식이 아니다(W10)
   🔴 결제(묶음 사기)는 꺼 둔 채다(social-config portone 빈칸 · 서버 token_packs.active false) — 「충전」은 켜진 날에만 그려지고, 누르면 충전 시트(꾸러미 셋 · 고르면
      「토큰 55개 · 5,000원 결제」 — scBuyPack · 주문과 금액은 서버가 만든다) */
/* 이번 주 무료 줄 — 이름 · 점(남은 만큼 진하게) · 「n번 남음」. (재설계 R10 · W12) 다 쓴 줄에만 둘째 줄 「월요일 0시에 다시」(24시간 안이면 「n시간 뒤 다시」) —
   다시 생기는 때는 서버가 준다(wallet_me.week_resets_at — 한국 월요일 0시 · 주 열쇠도 한국 주) · 남은 줄엔 없다(점이 이미 개수를 말한다 · 「매주 n번」은 지웠다) */
function scFreeAgainAt() {
  const t = Date.parse(sc.wallet && sc.wallet.week_resets_at);
  if (!(t > 0)) return '';
  const left = t - Date.now();
  if (left <= 0) return '';
  return left <= 86400000 ? `${Math.max(1, Math.ceil(left / 3600000))}시간 뒤` : '월요일 0시에';
}
function scFreeAgain() { const at = scFreeAgainAt(); return at ? `${at} 다시` : ''; }
function scFreeRowHtml(k) {
  const total = Math.max(0, Math.floor(Number(k.weekly_free) || 0)), left = Math.max(0, Math.floor(Number(k.free_left) || 0));
  const again = total && !left ? scFreeAgain() : '';
  return `<div class="sc-row">
      <span class="sc-row-main"><b>${esc(k.label)}</b>${again ? `<small class="sc-free-again">${esc(again)}</small>` : ''}</span>
      <span class="sc-free">${scPips(total, left, `${k.label} — 이번 주 ${total}번 중 ${left}번 남음`)}<small>${left}번 남음</small></span>
    </div>`;
}
/* 받는 법 한 줄의 상태(W05) — 서버(0014 wallet_me)가 주는 오늘 받은 수 used · 한 번짜리를 받았나 done 으로(하루 = 한국 날짜 · 옛 서버면 칸이 없어 0 · 안 받음).
   rank = 차례(0 지금 더 받을 수 있다 · 1 오늘 다 받았다 · 2 받았다 — 한 번짜리) · 「오늘 0번」은 쓰지 않는다(0 숫자 — 대신 「하루 5번까지」) */
function scEarnState(e) {
  const per = Math.max(0, Math.floor(Number(e.per_day) || 0)), used = Math.max(0, Math.floor(Number(e.used) || 0));
  if (e.done === true) return { rank: 2, line: '받았어요' };
  if (per && used >= per) return { rank: 1, line: '오늘 다 받았어요' };
  return { rank: 0, line: per ? (used ? `하루 ${per}번 · 오늘 ${used}번` : `하루 ${per}번까지`) : '' };
}
/* 받는 법 줄들(W05 · 지갑 전체) — 길이 있는 규칙만(SC_EARN_GO — 없는 새 규칙은 숨긴다) · 값이 0 보다 큰 것만 · 받았어요는 can 과 상관없이 맨 아래에 남기고 그 밖은 can() 이 참일 때만.
   차례: 지금 더 받을 수 있는 것(토큰 많은 순) → 오늘 다 받았어요 → 받았어요 */
function scEarnRows(w) {
  return ((w && w.earn) || []).filter((e) => e && Number(e.tokens) > 0 && SC_EARN_GO[e.key])
    .map((e) => ({ e, s: scEarnState(e), g: SC_EARN_GO[e.key] }))
    .filter((x) => x.s.rank === 2 || x.g.can())
    .sort((a, b) => a.s.rank - b.s.rank || Number(b.e.tokens) - Number(a.e.tokens));
}
/* 지갑 시트의 「지금 할 수 있는 셋」(W11) — 누를 길이 있고 오늘 더 받을 수 있는 것만 · 값 큰 차례로 n 개 */
function scEarnNow(w, n) { return scEarnRows(w).filter((x) => x.s.rank === 0 && x.g.go).slice(0, n); }
/* 받는 법 한 줄 — 갈 길이 있으면 줄 전체가 단추(끝에 › · 누르면 그 일) · 받았어요 · 남이 해 주는 것(go 없음)은 누르지 않는 줄 · 더 못 받는 줄의 「+n」은 회색 */
function scEarnRowHtml(x) {
  const { e, s, g } = x;
  const main = `<span class="sc-row-main"><b>${esc(e.label)}</b>${s.line ? `<small>${esc(s.line)}</small>` : ''}</span><span class="sc-row-num${s.rank ? ' done' : ''}">+${Number(e.tokens) || 0}</span>`;
  return s.rank !== 2 && g.go ? `<button type="button" class="sc-row sc-row-go" data-sc="earn" data-key="${esc(e.key)}">${main}<span class="sc-go" aria-hidden="true">›</span></button>`
    : `<div class="sc-row" data-key="${esc(e.key)}">${main}</div>`;
}
/* 받는 법 → 게시판 탭(베스트 글 = 인기 목록 · 채택된 답변 = 질문게시판 — 그 게시판을 아직 모르면 인기) · 고른 칩은 이 기기에 적지 않는다(scNewsGo 「내 글」과 같은 꼴) */
function scEarnBoard(slug) {
  if (typeof cm !== 'undefined') {
    const b = slug && typeof cmBoardBySlug === 'function' ? cmBoardBySlug(slug) : null;
    cm.pick = b ? b.id : 'hot';
    cm.posts = null;
  }
  scGoTab('board');
}
/* 결제가 켜졌나(포트원 값 · 켜진 묶음) — 「충전」 · 지갑 전체의 「충전」 묶음이 이것 하나로 선다. 🔴 지금은 꺼짐(social-config portone 빈칸) */
function scCanPay(w) { return !!(typeof socialPayConfigured === 'function' && socialPayConfigured() && w && (w.packs || []).length); }
/* 잔액 카드(W01 · 지갑 시트와 지갑 전체의 한 곳) — 큰 숫자 + 「토큰」 · 그 밑 누르는 알약 최대 둘:
     「맡긴 토큰 3 ›」(맡긴 토큰이 있으면 · 무료 횟수로만 맡겼으면 「맡긴 신청 1 ›」) → 맡긴 토큰 시트(W02) · 「확인 중 1 ›」(확인을 기다리는 인증·제보) → 올린 인증·제보(W06)
   · 산 것이 있을 때만 「산 것 n · 받은 것 m」(F50) · 결제가 켜졌을 때만 숫자 오른쪽 위 작은 「충전」 하나.
   맡긴 것 · 확인 중이 없으면 알약도 없다(카드 = 숫자만 · 「0」을 그리지 않는다) · 숫자는 Number 로(서버 값이 글자여도 태그가 되지 않게) · data-sc-balance = 그린 값(scBalanceSync 가 견준다) */
function scBalanceHtml(w) {
  const held = Math.max(0, Math.floor(Number(w.held_tokens) || 0)), n = Math.max(0, Math.floor(Number(w.held) || 0)), wait = Math.max(0, Math.floor(Number(w.claims_pending) || 0));
  const pill = (k, text) => `<button type="button" class="sc-pill" data-sc="${k}">${esc(text)}<span class="sc-go" aria-hidden="true"> ›</span></button>`;
  const pills = [held ? pill('holds-open', `맡긴 토큰 ${scN(held)}`) : n ? pill('holds-open', `맡긴 신청 ${scN(n)}`) : '', wait ? pill('claims-open', `확인 중 ${scN(wait)}`) : ''].join('');
  return `<div class="sc-card sc-balance" data-sc-balance="${esc(scBalanceSig(w))}">
      ${scCanPay(w) ? '<button type="button" class="btn btn-outline sc-charge" data-sc="wallet-pay">충전</button>' : ''}
      <p class="sc-balance-num">${scN(scTokens())}<small>토큰</small></p>
      ${pills ? `<p class="sc-pills">${pills}</p>` : ''}
      ${Number(w.paid) ? `<p class="sc-lead">산 것 ${scN(w.paid)} · 받은 것 ${scN(w.free)}</p>` : ''}
    </div>`;
}
function scBalanceSig(w) { return [scTokens(), Number(w.paid) || 0, Number(w.free) || 0, Number(w.held_tokens) || 0, Number(w.held) || 0, Number(w.claims_pending) || 0, scCanPay(w) ? 1 : 0].join('/'); }
/* 지갑 전체의 잔액 카드를 지금 지갑으로(scLoadWallet 이 부른다 — 맡긴 토큰을 거둔 뒤 「맡긴 토큰 3 ›」이 남지 않게).
   🔴 시트가 떠 있는 동안은 갈아 끼우지 않고 낡았다고만 적는다 — 그 시트를 카드의 알약으로 열었으면 알약이 사라져 시트를 닫을 때 초점이 돌아갈 단추가 없다(BODY · S14).
      시트를 닫아 초점이 돌아오는 순간(focusin) 고치고, 같은 알약이 새 카드에도 있으면 그리로 · 없으면(다 거뒀다) 화면 머리로 */
function scBalanceSync() {
  if (typeof document === 'undefined') return;
  const card = document.querySelector('#cwallet-body [data-sc-balance]');
  if (!card || !sc.wallet) { sc.balStale = false; return; }
  if (card.dataset.scBalance === scBalanceSig(sc.wallet)) { sc.balStale = false; return; }
  const sheet = $('#detail-sheet');
  if (sheet && sheet.classList.contains('show')) { sc.balStale = true; return; }
  sc.balStale = false;
  const a = document.activeElement;
  const key = a && card.contains(a) && a.dataset ? a.dataset.sc || '' : '';
  const tmp = document.createElement('div');
  tmp.innerHTML = scBalanceHtml(sc.wallet);
  const fresh = tmp.firstElementChild;
  card.replaceWith(fresh);
  if (!key) return;
  const same = fresh.querySelector(`[data-sc="${CSS.escape(key)}"]`);
  if (same) same.focus({ preventScroll: true });
  else scPageFocus('cwallet');
}
/* 지갑 시트의 속(W11) — 잔액 카드 · 이번 주 무료 · 받는 법 셋(누르면 그 일로) · 「지갑 전체」 · 맨 밑 작은 줄(닉네임·학교 수정 · 차단한 사람 — D5 임시 자리).
   줄이 하나도 없는 묶음은 제목째 숨긴다(빈 제목만 남지 않게 · WIG C3) */
function scWalletSheetBody(back) {
  const w = sc.wallet;
  const kinds = (w.kinds || []).filter((k) => k && Number(k.weekly_free) > 0);
  const earn = scEarnNow(w, 3);
  const m = sc.me;
  return `<div data-sc-wallet>
    ${scBalanceHtml(w)}
    ${kinds.length ? `<h4 class="sc-h">이번 주 무료</h4><div class="sc-rows">${kinds.map((k) => scFreeRowHtml(k)).join('')}</div>` : ''}
    ${earn.length ? `<h4 class="sc-h">토큰 받는 법</h4><div class="sc-rows">${earn.map(scEarnRowHtml).join('')}</div>` : ''}
    <button type="button" class="btn btn-outline sc-wide" data-sc="wallet-all">지갑 전체<span aria-hidden="true"> ›</span></button>
    ${typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}
    ${m && m.nickname ? `<p class="sc-who"><span>${esc(m.nickname)} · ${esc(m.school || '')}${m.dept ? ' · ' + esc(m.dept) : ''}</span>
      <button type="button" class="btn-link" data-sc="edit-me">수정</button><button type="button" class="btn-link" data-sc="blocks-open">차단한 사람</button></p>` : ''}
  </div>`;
}
/* 지갑 시트(W11) — 알약 · 실패 알림의 「지갑」 · 「토큰 받는 방법 보기」가 연다. 갖고 있는 지갑으로 **바로** 그리고, 새로 받아 바뀌었으면 그 자리에서 고친다(보던 자리 그대로).
   back — 다른 시트(「신청 준비」 문 …)에서 왔으면 「돌아가기」가 그 시트를 다시 연다(S4 · 시트 위 시트 없음 · S11 W07 (b)) */
function scWalletSheet(back) {
  const head = '<h3 class="sheet-title">지갑</h3>';
  const draw = () => (sc.wallet ? scWalletSheetBody(back) : scLoadFail({ status: scOn() ? 500 : 401 }, false, 'wallet-retry'));
  const had = sc.wallet ? JSON.stringify(sc.wallet) : '';
  const seq = scSheet(head + (sc.wallet || !scOn() ? draw() : scSkel(3)), () => scWalletSheet(back));   // 로그인이 풀렸으면 기다리지 않고 까닭 한 줄
  sc.back = typeof back === 'function' ? back : null;
  if (!scOn()) return;
  scLoadWallet().then(() => {
    if (!scSheetLive(seq)) return;   // 그새 닫았거나 다른 시트를 열었다 — 도로 열지 않는다
    if (had && sc.wallet && JSON.stringify(sc.wallet) === had) return;   // 바뀐 것이 없다 — 다시 그리지 않는다(초점 · 보던 자리)
    scSheetFill(seq, head + draw());
  });
}

/* ---------------- 맡긴 토큰 시트(W02 — 잔액 카드의 「맡긴 토큰 3 ›」) ----------------
   어디에 얼마 맡겼고 언제 돌아오나 — 줄 = 종류 꼬리표 + 글 제목 / 「토큰 3 맡김 · 12.25 14:20까지 답 없으면 돌아와요」(누르면 그 글 화면) · 오른쪽 작은 글자 단추 「거두기」(팀)·「물리기」(과팅 참가).
   거두기·물리기는 팀·과팅 화면과 **같은 함수**(tmCancel · gtLeave — 알림 「신청을 거뒀어요 · 토큰 3개가 돌아왔어요」는 지갑이 실제로 는 만큼만 · scBackNote) · 두 번 누르기 그대로.
   과팅 글 열기 값은 거두는 단추가 없다(글을 닫으면 돌아온다 — 글 화면 ⋮). 빈 꼴 「맡긴 토큰이 없어요」 · 못 받으면 까닭 + 다시 불러오기 */
const SC_HOLD_COLS = 'id,kind,ref_type,ref_id,price,d_paid,d_free,free_week,status,created_at';
/* 맡긴 값을 받아 그 신청·글과 잇는다(요청 셋까지 — 맡긴 값(자기 행) · 팀 것이 있으면 보낸 신청 목록 tmLoadOffers · 과팅 것이 있으면 내 과팅 gtLoadMine — 둘 다 그 화면들과 같은 로더).
   잇는 열쇠: 팀 지원 = 그 글에 보낸 기다리는 지원(글마다 하나 — 서버 '대기 하나') · 영입 제안 = 그 글에서 보낸 기다리는 제안 중 **같은 때에 생긴 것**
   (한 글에서 여럿 보낼 수 있다 — 맡긴 값과 신청은 한 거래에서 생겨 created_at 이 같다 · SQL [5] 가 잰다) · 과팅 = 그 글(자리는 글마다 하나).
   신청·글을 못 받았거나 못 찾은 줄은 꼬리표 · 값만(누르면 그 글로 · 거두기 없음 — 지어내지 않는다) */
async function scHoldsLoad() {
  const res = await scList('ticket_holds', `select=${SC_HOLD_COLS}&status=eq.held&order=id.desc&limit=50`);
  if (!res.ok) return { ok: false, err: res };
  const holds = Array.isArray(res.json) ? res.json : [];
  const team = holds.some((h) => /^team_/.test(h.kind)), gating = holds.some((h) => /^gating_/.test(h.kind));
  await Promise.all([team && typeof tmLoadOffers === 'function' ? tmLoadOffers({ quiet: true }) : null,
    gating && typeof gtLoadMine === 'function' ? gtLoadMine({ quiet: true }) : null]);
  const used = new Set();
  return { ok: true, rows: holds.map((h) => scHoldRow(h, used)) };
}
/* 과팅 글 한 줄 이름 — 「학팅 3:3 · 서울대학교」(과팅은 학과 · 학팅은 학교 먼저 — GT-02 칸과 같은 원칙) */
function scGtLabel(p) {
  if (!p) return '';
  const who = p.mode === 'hakting' ? (p.school || p.dept) : (p.dept || p.school);
  return `${typeof gtKind === 'function' ? gtKind(p) : '과팅'}${who ? ' · ' + who : ''}`;
}
function scGtDay(t) { const d = new Date(t); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; }
function scHoldRow(h, used) {
  const kind = String(h.kind || ''), pid = Math.max(0, Math.floor(Number(h.ref_id) || 0));
  const amount = h.free_week ? '무료 1번 맡김' : `토큰 ${(Number(h.d_paid) || 0) + (Number(h.d_free) || 0)} 맡김`;
  const row = { h, tag: SC_HOLD_LABEL[kind] || '신청', title: '', line: amount, go: '', act: null };
  if (/^team_/.test(kind)) {
    const want = kind === 'team_apply' ? 'apply' : 'scout';
    const cand = (typeof tm !== 'undefined' && tm.offers || []).filter((o) => o && !o.incoming && o.kind === want && Number(o.post_id) === pid && o.status === 'waiting' && !used.has(o.id));
    /* 짝 = 같은 때에 생긴 신청. 🔴 첫 후보로 물러나는 것은 지원만이다(글마다 기다리는 지원은 하나 — 0012 team_offers_one_waiting (글 · 나 · 글쓴이)) ·
       영입 제안은 한 글에서 여럿 보낼 수 있어 같은 때가 아니면 짝짓지 않는다 — 그 짝이 목록에 없을 때(신청 60개 창 밖 · 그사이 답을 받음) 첫 후보를 집으면
       그 줄에 다른 제안의 기한이 찍히고 「거두기」가 다른 사람에게 보낸 제안을 거뒀다(R8 검토). 못 찾으면 꼬리표 · 값만 */
    /* (재설계 R10) 신청 창이 맡긴 값 번호(hold_id — 보낸 사람에게만)를 주면 그것으로 정확히 잇는다 · 옛 서버(칸이 없다)면 같은 때 → 지원만 첫 후보(R8 검토) */
    const byId = cand.find((x) => x.hold_id != null && Number(x.hold_id) === Number(h.id));
    const o = byId || (cand.some((x) => x.hold_id != null) ? null : (cand.find((x) => x.created_at === h.created_at) || (want === 'apply' ? cand[0] : null))) || null;
    if (pid) row.go = `team:${pid}`;
    if (o) {
      used.add(o.id);
      row.title = String(o.post_title || '');
      if (Date.parse(o.expires_at) > 0 && typeof tmDate === 'function') row.line = `${amount} · ${tmDate(o.expires_at, true, true)}까지 답 없으면 돌아와요`;
      row.act = { k: 'cancel', id: o.id, pid };
    }
    return row;
  }
  const p = (typeof gt !== 'undefined' && gt.mine || []).find((x) => x && Number(x.id) === pid) || null;
  if (pid) row.go = `gating:${pid}`;
  if (p) row.title = scGtLabel(p);
  const until = p && Date.parse(p.expires_at) > 0 ? ` · ${scGtDay(p.expires_at)}까지` : '';
  if (kind === 'gating_open') row.line = `${amount} · 성사되면 쓰여요${until}`;
  else {
    /* (R10 · GT-10) 답을 기다리는 신청은 72시간 기한 — 「12.25 14:20까지 답 없으면 돌아와요」(팀 지원과 같은 말) · 앉은 자리는 글이 닫히는 날 */
    const exp = p && p.my_status === 'applied' && Date.parse(p.my_expires_at) > 0 && typeof tmDate === 'function' ? tmDate(p.my_expires_at, true, true) : '';
    row.line = exp ? `${amount} · ${exp}까지 답 없으면 돌아와요` : `${amount} · 안 되면 돌아와요${until}`;
    if (p && p.my_seat && ['applied', 'joined'].includes(p.my_status)) row.act = { k: 'leave', id: p.my_seat, pid };
  }
  return row;
}
/* 한 줄 = 그 글로 가는 단추(꼬리표 · 제목 / 값 · 돌아오는 때) + 오른쪽 작은 글자 단추(한 줄 안의 단추 둘 — 감싸는 줄은 div · 「게시판 ›」 시트 줄과 같은 꼴).
   🔴 거두기·물리기가 있는 줄은 › 를 달지 않는다(줄 전체는 그대로 그 글로 가는 단추) — 「게시판 ›」 시트가 꽂기 단추 줄에 › 를 안 다는 것과 같다(W16 「그 줄만 오른쪽 글자 단추」).
      › 가 작은 글자 단추 바로 앞에 붙어 「› 물리기」 한 덩어리로 읽혔다(R8 검토 · 320px 도). 단추 없는 줄(과팅 글 열기 · 짝을 못 찾은 줄)만 ›.
   「거두기」의 이름은 글자 그대로 · 무엇을 거두는지는 그 줄의 제목이 설명한다(aria-describedby — 낭독기가 「거두기, 디자이너 구해요」) */
function scHoldRowHtml(r) {
  const tid = `sc-hold-t-${Number(r.h.id) || 0}`;
  const main = `<span class="sc-row-main"><span class="sc-hold-top"><span class="sc-tag">${esc(r.tag)}</span>${r.title ? `<span class="sr-only"> · </span><b id="${tid}">${esc(r.title)}</b>` : ''}</span><small>${esc(r.line)}</small></span>`;
  const row = r.go ? `<button type="button" class="sc-row sc-row-go" data-sc="hold-go" data-hold="${esc(r.go)}">${main}${r.act ? '' : '<span class="sc-go" aria-hidden="true">›</span>'}</button>` : `<div class="sc-row">${main}</div>`;
  const act = r.act ? `<button type="button" class="btn-link sc-hold-act" data-sc="hold-act" data-k="${r.act.k === 'leave' ? 'leave' : 'cancel'}" data-id="${Number(r.act.id)}" data-post="${Number(r.act.pid)}"${r.title ? ` aria-describedby="${tid}"` : ''}>${r.act.k === 'leave' ? '물리기' : '거두기'}</button>` : '';
  return `<div class="sc-brow sc-hold">${row}${act}</div>`;
}
/* 머리 — 「맡긴 토큰」 + 구석 작게 「토큰 3」(무료 횟수로만 맡겼으면 「맡긴 신청」 · 「1건」 — 잔액 카드 알약 「맡긴 토큰 3 ›」·「맡긴 신청 1 ›」과 같은 셈).
   🔴 구석을 「3개」로 쓰지 않는다 — 맡긴 토큰의 합인데 무료로 맡긴 줄이 섞이면 줄 수와 달라 「3개라면서 둘」로 읽혔다(R8 검토) */
function scHoldsHead(tokens, n) {
  const t = tokens > 0 ? '맡긴 토큰' : n > 0 ? '맡긴 신청' : '맡긴 토큰';
  const c = tokens > 0 ? `토큰 ${scN(tokens)}` : n > 0 ? `${scN(n)}건` : '';
  return `<div class="sc-sheet-head"><h3 class="sheet-title">${t}</h3>${c ? `<span class="sc-now">${c}</span>` : ''}</div>`;
}
/* 시트의 속 — 머리 · 줄들(또는 빈 꼴 · 못 받음) · 「돌아가기」 */
function scHoldsHtml(d, back) {
  const rows = d.ok ? d.rows : [];
  const tokens = rows.reduce((k, r) => k + (r.h.free_week ? 0 : (Number(r.h.d_paid) || 0) + (Number(r.h.d_free) || 0)), 0);
  const body = !d.ok ? scLoadFail(d.err, false, 'holds-retry')
    : rows.length ? `<div class="sc-rows sc-holds">${rows.map(scHoldRowHtml).join('')}</div>` : scEmpty('맡긴 토큰이 없어요');
  return scHoldsHead(tokens, rows.length) + body + (typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : '');
}
function scHoldsSig(d) { return d && d.ok ? JSON.stringify(d.rows.map((r) => [r.h.id, r.tag, r.title, r.line, r.go, r.act && r.act.id])) : ''; }
/* back — 지갑 시트의 알약에서 열었으면 「돌아가기」가 지갑 시트로(S4) · 지갑 전체의 카드에서 열었으면 없음(닫으면 화면 그대로).
   마지막으로 받은 것이 있으면 **바로** 그리고 새로 받아 바뀌었을 때만 고친다(지갑 시트와 같은 꼴) — 그 글 화면에서 ‹ 로 돌아와 이 시트가 다시 뜰 때
   누른 줄이 곧바로 있어 초점이 그 줄로 돌아간다(scFocusBack · 뼈대였다면 줄이 없어 시트 제목에 남았다) */
function scHoldsOpen(back) {
  const w = sc.wallet || {}, last = sc.holdsLast;
  const seq = scSheet(last ? scHoldsHtml(last, back) : scHoldsHead(Number(w.held_tokens) || 0, Number(w.held) || 0) + scSkel(2), () => scHoldsOpen(back));
  sc.back = typeof back === 'function' ? back : null;
  if (document.activeElement === document.body) scFocusHead(scSheetLive(seq) && scSheetLive(seq).querySelector('.sheet-title'));   // 지갑 시트를 갈아 끼우며 누른 알약이 사라졌다 — 시트 제목으로(BODY 에 남지 않게)
  if (!scOn()) { scSheetFill(seq, scHoldsHead(0, 0) + scLoadFail({ status: 401 }, true)); return Promise.resolve(); }
  return scHoldsDraw(seq, back, null, last ? scHoldsSig(last) : '');
}
/* 새로 받아 그린다. at — 거두기·물리기를 한 줄의 차례(그 뒤 초점 — 같은 자리의 다음 줄 · 없으면 시트 제목 · BODY 로 떨어지지 않게 S14) ·
   had — 이미 그려 둔 것(바뀐 것이 없으면 다시 그리지 않는다 — 초점 · 보던 자리) · 그 밖에는 시트 안에 있던 초점을 같은 단추(없으면 제목)로 되돌린다 */
async function scHoldsDraw(seq, back, at, had) {
  const d = await scHoldsLoad();
  if (!scSheetLive(seq)) return;   // 그새 닫았거나 다른 시트를 열었다(늦은 답 — R5 검토 ③)
  if (d.ok) sc.holdsLast = d;
  if (at == null && had && scHoldsSig(d) === had) return;
  const box0 = scSheetLive(seq), a = document.activeElement;
  const key = a && box0 && box0.contains(a) ? scOpenerKey(a) : '';
  scSheetFill(seq, scHoldsHtml(d, back));
  const box = scSheetLive(seq);
  if (!box) return;
  if (at != null) {
    const left = Array.from(box.querySelectorAll('.sc-hold > [data-sc="hold-go"]'));
    const go = left[Math.min(at, left.length - 1)];
    if (go) go.focus({ preventScroll: true });
    else scFocusHead(box.querySelector('.sheet-title'));
    return;
  }
  const same = key ? box.querySelector(key) : null;
  if (same) same.focus({ preventScroll: true });
  else if (key || document.activeElement === document.body) scFocusHead(box.querySelector('.sheet-title'));
}
/* 줄을 누르면 그 글 화면(팀 → 모집 글 · 과팅 → 과팅 글 — 여는 곳은 그 화면의 한 곳) · ‹ 로 돌아오면 이 시트가 다시 뜬다(scNav 가 떠 있던 시트를 다시 여는 법을 적는다) */
function scHoldGo(b) {
  const m = /^(team|gating):(\d+)$/.exec(String(b.dataset.hold || ''));
  if (!m) return;
  if (m[1] === 'team' && typeof tmOpenPost === 'function') tmOpenPost(Number(m[2]), b);
  else if (m[1] === 'gating' && typeof gtOpenPost === 'function') gtOpenPost(Number(m[2]), b);
}
/* 거두기(팀 지원·영입 제안)·물리기(과팅 자리) — 두 번 눌러야 한다(scArm · 글자는 그 화면들과 같다) · 다 하면 이 시트를 새로 받아 그 줄을 뺀다 */
function scHoldAct(b) {
  const k = b.dataset.k === 'leave' ? 'leave' : 'cancel', id = Number(b.dataset.id), pid = Number(b.dataset.post);
  if (!scArm(b, k === 'cancel' ? '한 번 더 누르면 거둬요' : '한 번 더 누르면 물려요')) return;
  const box = b.closest('.sc-sheet');
  const seq = box ? Number(box.dataset.seq) : sc.seq;
  const at = box ? Math.max(0, Array.from(box.querySelectorAll('.sc-hold')).indexOf(b.closest('.sc-hold'))) : 0;
  const back = sc.back;
  scRun(b, async () => {
    if (k === 'cancel' && typeof tmCancel === 'function') await tmCancel(id, pid);
    else if (k === 'leave' && typeof gtLeave === 'function') await gtLeave(id, pid);
    if (scSheetLive(seq)) await scHoldsDraw(seq, back, at);
  });
}

/* ---------------- 올린 인증·제보(W06 — 잔액 카드의 「확인 중 n ›」 · 내역의 인증 줄) ----------------
   줄 = 종류 꼬리표 · 제목 / 「확인 중 · 12.06 제출」 · 「+20 들어왔어요 · 12.07」 · 「반려 · <운영자가 적은 까닭>」(esc) · 최근 20건 · 비었으면 「올린 것이 없어요」 + 「인증·제보 올리기」 */
function scClaimRowHtml(c) {
  const when = scLedDay(c.reviewed_at || c.created_at);
  const line = c.status === 'pending' ? `확인 중 · ${scLedDay(c.created_at)} 제출`
    : c.status === 'approved' ? (Number(c.tokens) > 0 ? `+${Number(c.tokens)} 들어왔어요 · ${when}` : `확인됐어요 · ${when}`)
      : `반려${c.reason ? ' · ' + c.reason : ''}`;
  return `<div class="sc-row"><span class="sc-row-main"><span class="sc-hold-top"><span class="sc-tag${c.status === 'approved' ? ' ok' : ''}">${esc(SC_CLAIM_LABEL[c.kind] || '인증·제보')}</span>${c.title ? `<span class="sr-only"> · </span><b>${esc(c.title)}</b>` : ''}</span><small>${esc(line)}</small></span></div>`;
}
/* 서버 시각 글자를 마이크로초까지(밀리초 × 1000 + 소수 넷째~여섯째 자리) — 새 소식 질의(reviewed_at=gt.<글자 그대로>)와 같은 눈금으로 견준다(R9 검토 ㉑ ·
   Date.parse 는 밀리초에서 잘라 같은 밀리초 안 두 심사가 하나로 먹혔다 — 시트에서 본 심사가 다음에 열 때 한 번 더 소식으로 떴다) · 못 읽으면 0 */
function scUsec(t) {
  const ms = Date.parse(t);
  if (!(ms > 0)) return 0;
  const m = /\.(\d+)/.exec(String(t));
  return ms * 1000 + (m ? Number((m[1] + '000000').slice(3, 6)) : 0);
}
/* 올린 인증·제보를 봤다 — 그 안의 가장 늦은 확인 때를 본 것으로(sc.seen.cl · 처음 켠 기기 · 아직 첫 장부를 안 적은 기기는 그대로 — scNewsCheck 가 적는다) */
function scClaimsSeen(rows) {
  if (!rows || !rows.length || typeof scSeenLoad !== 'function') return;
  const seen = scSeenLoad();
  if (seen.fresh || seen.cl == null) return;
  const top = rows.filter((c) => c && c.reviewed_at && scUsec(c.reviewed_at) > 0).sort((a, b) => scUsec(b.reviewed_at) - scUsec(a.reviewed_at))[0];
  if (top && (seen.cl === '0' || scUsec(top.reviewed_at) > scUsec(seen.cl))) { seen.cl = String(top.reviewed_at); scSeenSave(); }
}
function scClaimsOpen(back) {
  const head = '<h3 class="sheet-title">올린 인증·제보</h3>';
  const tail = typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : '';
  const seq = scSheet(head + scSkel(2), () => scClaimsOpen(back));
  sc.back = typeof back === 'function' ? back : null;
  const headFocus = () => { const box = scSheetLive(seq), a = document.activeElement; if (box && (a === document.body || (a && a.classList && a.classList.contains('sheet-title')))) scFocusHead(box.querySelector('.sheet-title')); };
  headFocus();   // 지갑 시트를 갈아 끼우며 누른 알약이 사라졌다 — 시트 제목으로(BODY 에 남지 않게)
  if (!scOn()) { scSheetFill(seq, head + scLoadFail({ status: 401 }, true) + tail); return Promise.resolve(); }
  return scList('earn_claims', 'select=id,kind,title,status,reason,tokens,created_at,reviewed_at&order=id.desc&limit=20').then((res) => {
    if (!scSheetLive(seq)) return;   // 그새 닫았거나 다른 시트를 열었다(늦은 답)
    const rows = res.ok && Array.isArray(res.json) ? res.json : [];
    scClaimsSeen(rows);   // (W06) 본 심사 결과는 다음에 열 때 새 소식으로 다시 알리지 않는다
    const body = !res.ok ? scLoadFail(res, false, 'claims-retry')
      : rows.length ? `<div class="sc-rows">${rows.map(scClaimRowHtml).join('')}</div>` : scEmpty('올린 것이 없어요', { attrs: 'data-sc="claim-open"', label: '인증·제보 올리기' });
    const a = document.activeElement, box = scSheetLive(seq), wasHead = !!(a && box && box.contains(a));
    scSheetFill(seq, head + body + tail);
    if (wasHead) headFocus();   // 뼈대의 제목에 있던 초점 — 새로 그린 제목으로
  });
}

/* ---------------- 내역(W03 — 지갑 전체의 「최근 내역」) ----------------
   한 줄 = 왼쪽 날짜 칸(폭 고정 · 그날 첫 줄에만 「12.06」 · 같은 날 둘째 줄부터 비운다 — 낭독기에는 늘 읽힌다) · 가운데 「무엇 · 어느 글」(글 제목 20자에서 말줄임) /
   「14:20 · 쓰임」(시각은 절대값 — 「3분 전」은 다시 그릴 때마다 바뀐다) · 오른쪽 ±n(받음 초록 · 씀 회색 · 무료로 맡긴 것은 「무료 1번」) + 갈 곳이 있으면 ›.
   맡김 줄의 끝 상태(기다리는 중 · 쓰임 · 돌려받음)는 그 맡김(idem 'hold:<번호>')을 맡긴 값 표에서 본다 · 무료 횟수로 맡긴 것은 장부 줄이 없어 맡긴 값 표에서 0 줄로 섞는다.
   🔴 돌려받은 줄(release:)도 「돌려받음」 — 같은 일의 짝 두 줄(−3 · +3)이 한 낱말이라야 한 일로 읽힌다(사양 W03 의 낱말 · 「돌아옴」으로 갈랐던 것을 R8 검토가 합침).
   제목은 보이는 줄이 가리키는 글을 모아 창마다 한 번(id=in.(…)) — 못 받거나 안 보이는 글이면 이름표만(› 없음 — 막다른 「볼 수 없는 글」로 보내지 않는다) */
const SC_LED_COLS = 'id,d_paid,d_free,reason,ref,idem,created_at';
const SC_HOLD_STATE = { held: '기다리는 중', consumed: '쓰임', returned: '돌려받음' };
/* 날짜 칸 「12.06」 · 올해가 아니면 「25.12.06」 · 시각 「14:20」(24시간 — 팀 기한 tmDate 와 같은 꼴) */
function scLedDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const md = `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  return d.getFullYear() === new Date().getFullYear() ? md : `${String(d.getFullYear()).slice(2)}.${md}`;
}
function scLedClock(iso) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
function scClip(s, n) { const a = Array.from(String(s || '')); return a.length > n ? a.slice(0, n).join('') + '…' : a.join(''); }
/* 그 줄이 가리키는 것 — { post | team | gating | sch | claim } 한 곳. 장부 ref 의 꼴: 맡김·돌려받음 'team_post:12'·'gating_post:61' · 후기 열람은 번호만 · 신청 준비는 공고 id ·
   글로 받은·쓴 것 'post:12'(회수 revoke 는 내려간 글이라 빼고) · 인증 심사 'claim:9'. 댓글('comment:N' — 글 번호가 없다) · 비어 있음 · md5 · 'once' 는 갈 곳 없음 */
function scLedTarget(x) {
  if (x.free) {
    const id = Math.max(0, Math.floor(Number(x.free.ref_id) || 0));
    return x.free.ref_type === 'team_post' ? { team: id } : x.free.ref_type === 'gating_post' ? { gating: id } : {};
  }
  const r = x.led || {}, ref = String(r.ref || ''), reason = String(r.reason || '');
  let m = /^(?:hold|release):/.test(reason) ? /^(team_post|gating_post):(\d+)$/.exec(ref) : null;
  if (m) return m[1] === 'team_post' ? { team: Number(m[2]) } : { gating: Number(m[2]) };
  if (reason === 'spend:review.read' && /^\d+$/.test(ref)) return { post: Number(ref) };
  if (reason === 'spend:apply.prep' && ref) return { sch: ref };
  if (reason !== 'revoke' && (m = /^post:(\d+)$/.exec(ref))) return { post: Number(m[1]) };
  if ((m = /^claim:(\d+)$/.exec(ref))) return { claim: Number(m[1]) };
  return {};
}
/* ---------------- 지갑 전체의 내역 — 칩 · 더 보기 · 이번 달 한 줄 (W04 · W20 · 2026-12-23 재설계 R9b) ----------------
   칩 「전체 · 받음 · 씀」 — 받음 = 들어온 줄(d_paid·d_free 가 0 보다 큼 · 돌려받은 줄도) · 씀 = 나간 줄(맡김 · 쓰임) · 전체만 무료로 맡긴 것(장부 줄이 없는 0 줄)을 섞는다
   (서버 함수는 한 줄 안에서 부호를 섞지 않는다 — 0010). 한 번에 20줄 · 맨 밑 「더 보기」(무한 굴리기 없음 · S3) · 칩을 바꾸면 처음부터.
   🔴 두 갈래(장부 · 무료 맡김)를 따로 이어 받아(id=lt.<그 갈래에서 받은 마지막>) 시각 차례로 섞는다 — 한 번에 갈래마다 20개를 더 받고 보여 주는 것은 20줄이라
      아직 안 받은 줄이 보여 준 줄보다 새것일 수 없다(받아 둔 나머지는 다음 「더 보기」가 먼저 쓴다). 칩 · 이어 받는 자리는 이 기기 메모리(sc.led)에만 */
const SC_LED_PAGE = 20;
const SC_LED_PICKS = [['all', '전체'], ['in', '받음'], ['out', '씀']];
const SC_LED_NONE = { all: '아직 내역이 없어요', in: '받은 내역이 없어요', out: '쓴 내역이 없어요', buy: '산 것이 없어요' };
/* (재설계 R10 · W13) 결제가 켜졌으면 넷째 칩 「산 것」(주문마다 상태 · 환불 요청) — 꺼져 있으면 칩이 없다(산 것도 없다) */
function scLedPicks() { return scCanPay(sc.wallet) ? [...SC_LED_PICKS, ['buy', '산 것']] : SC_LED_PICKS; }
function scLedNew(pick) {
  const p = scLedPicks().some(([k]) => k === pick) ? pick : 'all';
  return { pick: p, seq: 0, buf: [], cur: { led: 0, hold: 0, order: '' }, done: { led: false, hold: p !== 'all' }, title: { post: {}, team: {}, gating: {} }, state: {}, day: '', shown: 0 };
}
/* 산 것(W13) — 주문 줄: 「토큰 30개 · 3,000원」 / 「12.06 14:20」 · 오른쪽 상태 「환불 가능」(+ 「환불 요청」 두 번) · 「환불 요청함」 · 「환불 불가 · 일부 씀」 · 「환불됨 12.07」 · 「결제 안 됨」.
   화면 판단 = 결제됨 · 지금 산 토큰 ≥ 그 주문 개수(서버 order_refund_request 가 다시 본다 · 1시간 3번). 🔴 요청은 때만 적는다 — 돌려주기는 운영자가 확인한 뒤(결제사 취소는 서버) */
const SC_ORDER_COLS = 'id,tokens,amount_krw,status,created_at,paid_at,refunded_at,refund_requested_at';
async function scOrdersPage(L) {
  const res = await scList('token_orders', `select=${SC_ORDER_COLS}${L.cur.order ? `&created_at=lt.${encodeURIComponent(L.cur.order)}` : ''}&order=created_at.desc&limit=${SC_LED_PAGE}`);
  if (!res.ok) return { ok: false, err: res };
  const rows = Array.isArray(res.json) ? res.json : [];
  if (rows.length) L.cur.order = rows[rows.length - 1].created_at;
  L.orders = (L.orders || []).concat(rows);   // (R10 검토) 받은 주문 전부 — 이미 요청한 몫을 빼고 「환불 가능」을 가른다
  return { ok: true, orders: true, items: rows, more: rows.length >= SC_LED_PAGE, top: 0 };
}
/* (R10 검토) 환불 가능 = 지금 산 토큰 − 이미 요청한(아직 안 돌려준) 다른 주문 몫 ≥ 그 주문 개수 — 서버 order_refund_request 와 같은 셈
   (주문마다 따로 재면 산 토큰 80개에 55개짜리 둘이 다 「환불 가능」이고 둘째 요청은 서버가 거절했다) */
function scOrderState(o, L) {
  const paid = Number((sc.wallet && sc.wallet.paid) || 0), n = Number(o.tokens) || 0;
  if (o.status === 'refunded') return { text: `환불됨${Date.parse(o.refunded_at) > 0 ? ' ' + scGtDay(o.refunded_at) : ''}` };
  if (o.status !== 'paid') return { text: '결제 안 됨' };
  if (o.refund_requested_at) return { text: '환불 요청함' };
  const held = ((L && L.orders) || []).filter((x) => x && x.id !== o.id && x.status === 'paid' && x.refund_requested_at).reduce((k, x) => k + (Number(x.tokens) || 0), 0);
  return paid - held >= n ? { text: '환불 가능', can: true } : { text: '환불 불가 · 일부 씀' };
}
function scOrderRowHtml(o, L) {
  const s = scOrderState(o, L), id = String(o.id || '');
  const at = o.paid_at || o.created_at, d = new Date(at);
  const when = Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `<div class="sc-row sc-order" role="listitem" data-order="${esc(id)}"><span class="sc-row-main"><b>토큰 ${Number(o.tokens) || 0}개 · ${esc(scPackWon(o.amount_krw))}</b>${when ? `<small>${esc(when)}</small>` : ''}</span>
    <span class="sc-order-state">${esc(s.text)}${s.can ? `<button type="button" class="btn-link" data-sc="refund-req" data-id="${esc(id)}">환불 요청</button>` : ''}</span></div>`;
}
async function scRefundRequest(id) {
  const res = await scRpc('order_refund_request', { p_order: String(id || '') });
  if (!res.ok) { toast(scErrText(res)); return; }
  toast(res.json === 'already' ? '이미 환불을 요청했어요' : '환불을 요청했어요');
  if (sc.led && sc.led.pick === 'buy') { const L = scLedNew('buy'); L.seq = sc.led.seq; sc.led = L; await scLedLoad(false); }
  const row = document.querySelector(`#sc-ledger .sc-order[data-order="${CSS.escape(String(id))}"]`);
  if (row) { row.setAttribute('tabindex', '-1'); row.focus({ preventScroll: true }); }
}
/* 한 쪽(20줄) — 받아 둔 나머지 + 갈래마다 다음 20개를 시각 차례로 섞어 20줄 · 그 줄들이 가리키는 글 제목 · 맡김의 끝 상태는 아직 모르는 것만 창마다 한 번(id=in.(…)).
   장부를 못 받으면 못 받은 것(까닭 + 다시) · 무료 맡김·상태·제목을 못 받으면 그 몫만 빠진다(0 줄 · 「맡김」 · 이름표만) */
async function scLedgerPage(L) {
  const q = L.pick === 'in' ? '&or=(d_paid.gt.0,d_free.gt.0)' : L.pick === 'out' ? '&or=(d_paid.lt.0,d_free.lt.0)' : '';
  const [led, fh] = await Promise.all([
    L.done.led ? null : scList('token_ledger', `select=${SC_LED_COLS}${q}${L.cur.led ? `&id=lt.${L.cur.led}` : ''}&order=id.desc&limit=${SC_LED_PAGE}`),
    L.done.hold ? null : scList('ticket_holds', `select=id,kind,ref_type,ref_id,status,created_at&free_week=not.is.null${L.cur.hold ? `&id=lt.${L.cur.hold}` : ''}&order=id.desc&limit=${SC_LED_PAGE}`),
  ]);
  if (led && !led.ok) return { ok: false, err: led };
  const rows = led && Array.isArray(led.json) ? led.json : [];
  const frees = fh && fh.ok && Array.isArray(fh.json) ? fh.json : [];
  if (led) { if (rows.length) L.cur.led = Math.min(...rows.map((r) => Number(r.id) || 0)); L.done.led = rows.length < SC_LED_PAGE; }
  if (fh) { if (frees.length) L.cur.hold = Math.min(...frees.map((h) => Number(h.id) || 0)); L.done.hold = !fh.ok || frees.length < SC_LED_PAGE; }
  const at = (t) => Date.parse(t) || 0;
  L.buf = [...L.buf, ...rows.map((r) => ({ at: r.created_at, led: r })), ...frees.map((h) => ({ at: h.created_at, free: h }))]
    .sort((a, b) => at(b.at) - at(a.at) || (a.led && b.led ? Number(b.led.id) - Number(a.led.id) : 0));
  const items = L.buf.splice(0, SC_LED_PAGE);
  items.forEach((x) => { x.to = scLedTarget(x); });
  const ids = (k) => [...new Set(items.map((x) => x.to[k]).filter((n) => Number(n) > 0 && L.title[k][n] == null))];
  const holdIds = [...new Set(items.map((x) => (x.led && /^hold:/.test(String(x.led.reason || '')) ? Number((/^hold:(\d+)$/.exec(String(x.led.idem || '')) || [])[1]) : 0)).filter((n) => n > 0 && L.state[n] == null))];
  const ask = (view, sel, list) => (list.length ? scList(view, `select=${sel}&id=in.(${list.join(',')})`).then((res) => (res.ok && Array.isArray(res.json) ? res.json : [])) : Promise.resolve([]));
  const [posts, teams, gates, holds] = await Promise.all([ask('cm_posts_v', 'id,title', ids('post')), ask('team_posts_v', 'id,title', ids('team')),
    ask('gating_posts_v', 'id,mode,size,school,dept', ids('gating')), ask('ticket_holds', 'id,status', holdIds)]);
  const put = (map, list, f) => list.filter(Boolean).forEach((p) => { map[Number(p.id)] = f(p); });
  put(L.title.post, posts, (p) => p.title); put(L.title.team, teams, (p) => p.title); put(L.title.gating, gates, scGtLabel); put(L.state, holds, (h) => h.status);
  return { ok: true, items, title: L.title, state: L.state, more: L.buf.length > 0 || !L.done.led || !L.done.hold, top: rows.length ? Math.max(...rows.map((r) => Number(r.id) || 0)) : 0 };
}
/* 이번 달 한 줄(W20) — 「12월 받음 +43 · 씀 −12」(이 기기 달력의 이번 달 1일 0시부터 · 0 인 쪽은 쓰지 않는다 · 둘 다 0 이면 줄이 없다) · 못 받으면 줄 없이.
   🔴 (R9 검토 ㉠) 이번 달 안에서 맡겼다 돌려받은 짝은 둘 다 빼고 센다 — 장부가 맡김을 idem 'hold:<맡김 번호>', 돌려받음을 'release:<같은 번호>' 로 적는다(0010 ticket_hold · ticket_settle).
      부호로만 세면 그 토큰이 씀·받음 양쪽에 들어 '9개 썼다'로 읽혔다(실제로 나간 것은 6). 지난달 맡김이 이번 달에 돌아온 줄은 받음이다(이번 달에 들어왔다 — 받음 칩과 같은 뜻) ·
      아직 맡겨 둔 것은 씀(잔액에서 나가 있다 — 돌아오면 그달에 짝이 빠진다) · 받음 − 씀 = 이번 달 잔액 변화 그대로 */
async function scLedMonth() {
  /* (서버 0015) 지갑이 이번 달 셈을 같이 준다(한국 달 · 같은 짝 규칙 · 장부가 천 줄을 넘어도 맞다) — 없으면(지갑을 못 받음) 아래 장부 셈으로 */
  if (sc.wallet && sc.wallet.month) await scLoadWallet();   // 내역은 방금 받은 것 — 묵은 지갑의 셈이면 방금 들어온 토큰이 빠진다
  const mw = sc.wallet && sc.wallet.month;
  if (mw && Number(mw.m)) return scMonthLine(mw.m, Number(mw.got) || 0, Number(mw.spent) || 0);
  const now = new Date(), from = new Date(now.getFullYear(), now.getMonth(), 1);
  const res = await scList('token_ledger', `select=d_paid,d_free,idem&created_at=gte.${from.toISOString()}&limit=1000`);
  if (!res.ok || !Array.isArray(res.json)) return '';
  const pairOf = (r) => /^(hold|release):(\d+)$/.exec(String((r && r.idem) || ''));
  const held = new Set(res.json.map(pairOf).filter((m) => m && m[1] === 'hold').map((m) => m[2]));
  const back = new Set(res.json.map(pairOf).filter((m) => m && m[1] === 'release' && held.has(m[2])).map((m) => m[2]));
  let got = 0, spent = 0;
  res.json.forEach((r) => {
    const m = pairOf(r);
    if (m && back.has(m[2])) return;   // 이번 달 안의 맡김·돌려받음 짝 — 나갔다 그대로 돌아왔다
    const n = (Number(r.d_paid) || 0) + (Number(r.d_free) || 0);
    if (n > 0) got += n; else spent -= n;
  });
  return scMonthLine(now.getMonth() + 1, got, spent);
}
function scMonthLine(m, got, spent) {
  const parts = [got ? `받음 +${scN(got)}` : '', spent ? `씀 −${scN(spent)}` : ''].filter(Boolean);
  return parts.length ? `${Number(m)}월 ${parts.join(' · ')}` : '';
}
/* 칩 줄 — 고른 것만 진하게 · 묶음 이름(낭독기) · 누르면 그 자리에서 다시 받는다(칩은 갈아 끼우지 않는다 — 초점이 칩에 남는다) */
function scLedPicksHtml(pick) {
  return `<div class="chip-group sc-led-picks" id="sc-led-picks" role="group" aria-label="내역 거르기">${scLedPicks().map(([v, l]) =>
    `<button type="button" class="chip ${v === pick ? 'active' : ''}" aria-pressed="${v === pick}" data-sc="led-pick" data-v="${v}">${l}</button>`).join('')}</div>`;
}
/* 내역 칸을 그린다 — 첫 쪽(갈아 끼움) · 다음 쪽(밑에 붙이고 초점은 새 첫 줄) · 빈 꼴(칩마다 한 줄 + 전체·받음은 「토큰 받는 법」으로) · 못 받음(까닭 + 다시 불러오기) */
function scLedPut(L, d, append) {
  const el = document.getElementById('sc-ledger'), foot = document.getElementById('sc-led-more');
  if (!el) return;
  el.removeAttribute('aria-busy');
  if (!d.ok) { if (!append) el.innerHTML = scLoadFail(d.err); else toast(scErrText(d.err)); return; }
  const html = d.items.length ? (d.orders ? `<div role="list">${d.items.map((o) => scOrderRowHtml(o, L)).join('')}</div>` : scLedRowsHtml(d, L.day)) : '';
  if (d.items.length && !d.orders) L.day = scLedDay(d.items[d.items.length - 1].at);
  L.shown += d.items.length;
  if (!append) {
    const earnTo = L.pick !== 'out' && L.pick !== 'buy' && document.getElementById('cwallet-earn-h');
    el.innerHTML = html || scEmpty(SC_LED_NONE[L.pick], earnTo ? { attrs: 'data-sc="led-earn"', label: '토큰 받는 법' } : null);
  } else if (html) {
    const n = el.children.length;
    el.insertAdjacentHTML('beforeend', html);
    const first = el.children[n];
    if (first) { if (first.matches('button')) first.focus({ preventScroll: true }); else scFocusHead(first); }
  }
  if (foot) foot.hidden = !d.more;
}
/* 칩을 바꿨다 · 「더 보기」 — 그리기 차례(L.seq)가 그대로일 때만 그린다(늦게 온 다른 칩의 답이 덮지 않게 · R5 검토 ③) */
async function scLedLoad(append) {
  const L = sc.led;
  if (!L) return;
  const seq = append ? L.seq : ++L.seq;
  if (!append) {
    const el = document.getElementById('sc-ledger'), foot = document.getElementById('sc-led-more');
    if (el) { el.setAttribute('aria-busy', 'true'); el.innerHTML = scSkel(2); }
    if (foot) foot.hidden = true;
  }
  const d = L.pick === 'buy' ? await scOrdersPage(L) : await scLedgerPage(L);
  if (sc.led !== L || L.seq !== seq || !document.getElementById('sc-ledger')) return;
  scLedPut(L, d, append);
  if (d.ok && !append) scLedSeen(L, d);
}
function scLedPick(v) {
  if (!sc.led || sc.led.pick === v || !scLedPicks().some(([k]) => k === v)) return;
  const seq = sc.led.seq;
  sc.led = scLedNew(v);
  sc.led.seq = seq;
  document.querySelectorAll('#sc-led-picks .chip').forEach((c) => { const on = c.dataset.v === v; c.classList.toggle('active', on); c.setAttribute('aria-pressed', String(on)); });
  scLedLoad(false);
}
/* 내역 첫 쪽을 봤다(전체 · 받음) — 그 안의 들어온 토큰은 본 것(W10 — 다음에 커뮤니티를 열 때 「토큰 n개가 들어왔어요」로 다시 알리지 않는다 · 처음 켠 기기는 그대로) */
function scLedSeen(L, d) {
  if (L.pick === 'out' || !d.top || typeof scSeenLoad !== 'function') return;
  const seen = scSeenLoad();
  if (seen.fresh || !(Number(seen.led) > 0) || d.top <= Number(seen.led)) return;
  seen.led = d.top;
  scSeenSave();
}
/* 공고 이름 — 앱 자료에서(신청 준비 줄 · 내려간 공고는 신청 기록의 사본 — appSch) · 못 찾으면 빈 글자(이름표만 · › 없음) */
function scSchName(id) {
  try { const s = typeof appSch === 'function' ? appSch(id) : typeof findSch === 'function' ? findSch(id) : null; return s && s.name ? String(s.name) : ''; } catch (e) { return ''; }
}
/* prevDay — 앞에 이미 그린 마지막 줄의 날짜(「더 보기」로 붙일 때 · 같은 날이면 날짜 칸을 비운다) */
function scLedRowsHtml(d, prevDay) {
  const earnLabel = Object.fromEntries(((sc.wallet && sc.wallet.earn) || []).map((e) => ['earn:' + e.key, e.label]));
  let prev = prevDay || '';
  return d.items.map((x) => {
    const day = scLedDay(x.at), same = day === prev;
    prev = day;
    const to = x.to || {};
    let what, state = '', num;
    if (x.free) {
      what = SC_HOLD_LABEL[x.free.kind] || '신청';
      state = SC_HOLD_STATE[x.free.status] || '';
      num = '<span class="sc-row-num free">무료 1번</span>';
    } else {
      const r = x.led, reason = String(r.reason || ''), n = (Number(r.d_paid) || 0) + (Number(r.d_free) || 0), kind = reason.split(':')[1] || '';
      what = /^hold:/.test(reason) ? (SC_HOLD_LABEL[kind] || '신청 값 맡김') : /^release:/.test(reason) ? (SC_HOLD_LABEL[kind] || '맡긴 값')
        : SC_LEDGER_LABEL[reason] || earnLabel[reason] || (/^earn:/.test(reason) ? '적립' : '내역');
      if (/^hold:/.test(reason)) state = SC_HOLD_STATE[d.state[Number((/^hold:(\d+)$/.exec(String(r.idem || '')) || [])[1])]] || '맡김';
      else if (/^release:/.test(reason)) state = SC_HOLD_STATE.returned;
      num = `<span class="sc-row-num ${n < 0 ? 'minus' : ''}">${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}</span>`;
    }
    const title = to.post ? d.title.post[to.post] : to.team ? d.title.team[to.team] : to.gating ? d.title.gating[to.gating] : to.sch ? scSchName(to.sch) : '';
    const go = to.claim ? 'claim' : !title ? '' : to.post ? `post:${to.post}` : to.team ? `team:${to.team}` : to.gating ? `gating:${to.gating}` : to.sch ? `sch:${to.sch}` : '';
    const main = `<span class="sc-led-day">${same ? `<span class="sr-only">${esc(day)}</span>` : esc(day)}</span>`
      + `<span class="sc-row-main"><b>${esc(title ? `${what} · ${scClip(title, 20)}` : what)}</b><small>${esc([scLedClock(x.at), state].filter(Boolean).join(' · '))}</small></span>${num}`;
    return go ? `<button type="button" class="sc-row sc-row-go sc-led" data-sc="led-go" data-led="${esc(go)}">${main}<span class="sc-go" aria-hidden="true">›</span></button>`
      : `<div class="sc-row sc-led">${main}</div>`;
  }).join('');
}
/* 내역 줄을 누르면 그 자리로(갈 곳 한 곳) — 글 → 글 화면 · 모집 글 · 과팅 글 → 그 화면 · 인증 → 올린 인증·제보 시트 · 신청 준비 → 그 공고 시트. ‹ 로 돌아오면 지갑 전체(보던 자리) */
function scLedgerGo(go, from) {
  const m = /^(post|team|gating|sch|claim)(?::(.+))?$/.exec(String(go || ''));
  if (!m) return;
  const id = m[2] || '';
  if (m[1] === 'post' && typeof cmOpenPost === 'function') cmOpenPost(Number(id), from);
  else if (m[1] === 'team' && typeof tmOpenPost === 'function') tmOpenPost(Number(id), from);
  else if (m[1] === 'gating' && typeof gtOpenPost === 'function') gtOpenPost(Number(id), from);
  else if (m[1] === 'claim') scClaimsOpen(null);
  else if (m[1] === 'sch' && typeof openDetail === 'function' && scSchName(id)) openDetail(id);
}

/* 「지갑 전체」 화면(#screen-cwallet · W04) — 잔액 카드 → 이번 주 무료 → 토큰 받는 법(줄마다 누르면 그 일 · W05) → 내역(칩 「전체 · 받음 · 씀」 · 이번 달 한 줄 · 20줄씩 「더 보기」 · W03 · W04 · W20).
   🔴 차단한 사람은 여기 두지 않는다 — 지갑과 상관없다(S8 · D5 → 지갑 시트 맨 밑 작은 줄이 임시 자리) · 넓은 외곽선 단추(인증·제보 올리기 · 나를 초대한 친구 적기)는 줄에 흡수했다(W05) ·
      묶음 이름은 지갑 시트와 같은 글자(「이번 주 무료」 · 「토큰 받는 법」 — R8 검토: 지갑 전체만 「이번 주 무료 신청」이었다 · 묶음에 신청이 아닌 「과팅 글 열기」도 든다) ·
      (R9b · W14) 꾸러미를 늘어놓던 「충전」 묶음은 없앴다 — 잔액 카드의 「충전」이 충전 시트(scChargeOpen)를 연다.
   o.led — 처음 보일 칩(새 소식 「토큰 n개가 들어왔어요」의 「내역」 → 받음 · W10) · 그때는 다 받은 뒤 초점을 내역 머리로 */
function scWalletOpen(from, o) {
  const opts = o || {};
  sc.ledPick = scLedPicks().some(([k]) => k === opts.led) ? opts.led : 'all';
  sc.ledFocus = !!opts.led;
  scNav('cwallet', { key: 'wallet', draw: (d) => scDrawWalletPage(d), from });
}
/* 초대받은 사람이 초대한 친구를 적는 길 — 학교 확인 뒤 14일 안 · 한 번(서버 invite_use — 넘으면 invite_late · invite_used).
   🔴 W09(초대 코드·링크 — 받는 쪽은 링크로 저절로)가 생기면 그 시트의 「받은 코드 넣기」가 대신한다. 그때까지 받는 법 줄 밑 작은 글자 단추 하나(넓은 단추는 없앴다 · W05) */
function scInviteCan() {
  const m = sc.me, at = m ? Date.parse(m.verified_at) : 0;
  return !!(scVerified() && at > 0 && Date.now() - at < 14 * 86400000);
}
async function scDrawWalletPage(o) {
  const opts = o || {};
  const seq = ++sc.walletSeq;
  /* 늦은 답 가드 — 이 그리기가 마지막 그리기인가만 본다(당겨서 새로고침으로 다시 그렸으면 버린다 · R5 검토 ③). 🔴 '지금 이 화면인가'로 보지 않는다 —
     내역을 받는 사이 그 화면 위에 다른 화면(글 …)을 얹었다 ‹ 로 돌아오면 다시 그리지 않으므로(keep) 내역 칸이 뼈대로 굳었다(옛 판의 같은 결함) */
  const live = () => seq === sc.walletSeq;
  scPageHead('cwallet', '지갑', '');
  const body = document.getElementById('cwallet-body');
  if (!body) return;
  if (!sc.wallet) {
    if (!opts.quiet) body.innerHTML = scSkel(3);
    await scLoadWallet();
    if (!live()) return;
    if (!sc.wallet) { body.innerHTML = scLoadFail({ status: scOn() ? 500 : 401 }); return; }
  }
  const w = sc.wallet;
  const kinds = (w.kinds || []).filter((k) => k && Number(k.weekly_free) > 0);
  const earn = scEarnRows(w);
  sc.balStale = false;
  const L = sc.led = scLedNew(sc.ledPick);   // 다시 그리면(당겨서 새로고침 · 다시 불러오기) 고른 칩 그대로 · 처음부터
  body.innerHTML = `
    ${scBalanceHtml(w)}
    ${kinds.length ? `<h3 class="sc-h">이번 주 무료</h3><div class="sc-rows">${kinds.map((k) => scFreeRowHtml(k)).join('')}</div>` : ''}
    ${earn.length ? `<h3 class="sc-h" id="cwallet-earn-h">토큰 받는 법</h3><div class="sc-rows">${earn.map(scEarnRowHtml).join('')}</div>` : ''}
    <h3 class="sc-h" id="cwallet-led-h">내역</h3>
    <p class="sc-led-month" id="sc-led-month" hidden></p>
    ${scLedPicksHtml(L.pick)}
    <div class="sc-rows" id="sc-ledger" aria-busy="true">${scSkel(2)}</div>
    <button type="button" class="btn btn-outline sc-wide sc-led-more" id="sc-led-more" data-sc="led-more" hidden>더 보기</button>`;
  if (opts.scroll != null) appScrollTo(opts.scroll);
  const lseq = ++L.seq;
  const d = await scLedgerPage(L);
  if (!live()) return;   // 그새 다시 그렸다(당겨서 새로고침 · 다시 열기) — 늦게 온 내역도 이번 달 줄도 그 그리기가 맡는다(R5 검토 ③)
  /* 칩을 그새 바꿨으면 이 첫 쪽은 버린다(칩의 그리기가 맡는다) — 🔴 그래도 이번 달 한 줄은 아래에서 묻는다(칩과 상관없다 · 전에는 여기서 돌아가 그 줄이 다시 그릴 때까지 비었다 · R9 검토) */
  if (sc.led === L && L.seq === lseq && document.getElementById('sc-ledger')) {
    /* 못 받았으면 까닭 + 다시 불러오기(이 화면만 다시 받는다 — 안쪽 화면의 retry · 고른 칩 그대로) */
    scLedPut(L, d, false);
    if (d.ok) scLedSeen(L, d);
    if (sc.ledFocus) {
      sc.ledFocus = false;
      const h = document.getElementById('cwallet-led-h');
      if (h) { h.scrollIntoView({ block: 'start' }); scFocusHead(h); }
    }
  }
  /* 이번 달 한 줄은 내역을 그린 **뒤에** 따로 묻는다(내역 줄이 먼저 뜬다 · 이 그리기가 아직 마지막일 때만 채운다) */
  const month = await scLedMonth();
  const m = document.getElementById('sc-led-month');
  if (m && live()) { m.textContent = month; m.hidden = !month; }
}
/* 지갑 시트 안에서 누른 다음 걸음(받는 법 · 맡긴 토큰 · 확인 중 · 수정 · 차단한 사람)은 그 시트를 갈아 끼우고 「돌아가기」가 지갑 시트로(S4 — 시트 위 시트 없음).
   지갑 시트 밖에서 눌렀으면 null(돌아갈 곳 없음) · 지갑 시트가 들고 있던 「돌아가기」(공고 시트 …)는 그대로 이어 간다 */
function scFromWallet(b) {
  if (!b || !b.closest || !b.closest('[data-sc-wallet]')) return null;
  const prev = sc.back;
  return () => scWalletSheet(prev);
}
/* 토큰 사기 — 주문은 서버가 만들고(금액도 서버 표), 결제 창은 따로 둔 쪽(social-pay.html)에서 뜬다.
   성인 확인이 아직이면 그 시트로 — 🔴 지갑에서 온 것이라 본인확인 뒤에도 지갑으로 돌아온다(GT-06 · back=wallet) ·
   결제 창으로 가기 전에 하던 곳(충전 시트를 연 안쪽 화면)을 이 탭의 sessionStorage 에 적어 둔다 — 돌아오면 그리로(scResumeTake · W14) */
async function scBuyPack(key) {
  const res = await scRpc('order_create', { p_pack: key });
  if (!res.ok) {
    if (/need_adult/.test(scErrCode(res))) { toast(scErrText(res)); scAdultOpen('wallet'); return; }
    scFail(res);
    return;
  }
  const o = res.json || {};
  try { sessionStorage.setItem('sc:resume', JSON.stringify({ k: (sc.charge && sc.charge.resume) || '', at: Date.now() })); } catch (e) { /* 막힌 기기 — 돌아오면 지갑 시트(옛 길) */ }
  location.href = `social-pay.html?mode=pay&order=${encodeURIComponent(o.order_id)}`;
}
/* ---------------- 충전 시트(W14 · 2026-12-23 재설계 R9b) ----------------
   잔액 카드의 「충전」 · 모자랄 때의 「충전」(W07 · 「돌아가기」가 그 시트로) → (성인 확인 전이면 성인 확인 시트) → 꾸러미 셋: 「토큰 30개」 / 「개당 100원」 · 오른쪽 「3,000원」 →
   고르면 바닥 단추가 「토큰 55개 · 5,000원 결제」(고르기 전에는 꺼진 꼴 「결제」 — 누르면 보이는 까닭 줄 · 요청 없음) → 주문(order_create · 금액·개수는 서버 표) → 결제 창.
   🔴 결제는 꺼 둔 채다(social-config portone 빈칸) — 「충전」은 켜진 날에만 그려진다(scCanPay). '할인·덤' 같은 말은 개발자가 기준을 정하기 전엔 쓰지 않는다 ·
      (재설계 R10 · W13) 바닥 단추 바로 위 한 줄 「쓰지 않은 산 토큰은 환불할 수 있어요」 — 환불 요청 길(지갑 전체 「산 것」 · order_refund_request)이 생겼다.
   돌아오면(결제 창 「앱으로 돌아가기」 → #community/wallet) 하던 곳으로 — 충전을 연 안쪽 화면(과팅 글 · 모집 글 · 글 · 대화방)이면 그 화면, 아니면 지갑 시트(30분 안 · 한 번) ·
   들어온 토큰은 새 소식(장부 · W10)이 「토큰 55개가 들어왔어요」로 알린다 */
const SC_RESUME_MS = 30 * 60 * 1000;
function scPackName(p) { return String(p.label || '') || `토큰 ${Number(p.tokens) || 0}개`; }
function scPackWon(n) { return `${(Number(n) || 0).toLocaleString('ko-KR')}원`; }
/* 개당 값 — 서버 값 ÷ 개수(나누어떨어지지 않으면 「약」) · 개수를 모르면 없음 */
function scPackUnit(p) {
  const t = Number(p.tokens) || 0, won = Number(p.price_krw) || 0;
  if (!t || !won) return '';
  const u = won / t, r = Math.round(u);
  return `개당 ${r === u ? '' : '약 '}${r.toLocaleString('ko-KR')}원`;
}
/* 하던 곳 — 충전을 연 화면(안쪽 화면의 열쇠 · 'gate:61' 꼴) · 그 밖은 지갑 */
function scResumeKey() {
  const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
  const pg = sc.page[at];
  const key = pg && typeof pg.key === 'string' ? pg.key : '';
  return /^(gate|team|post|room):\d+$/.test(key) ? key : 'wallet';
}
function scChargeHtml(back) {
  const packs = (sc.wallet && sc.wallet.packs) || [];
  const pick = sc.charge && sc.charge.pick;
  const p = packs.find((x) => x.key === pick);
  return `<div class="sc-sheet-head"><h3 class="sheet-title">충전</h3>${scNowTag('')}</div>
    <div class="sc-pack-list" id="sc-packs" role="group" aria-label="꾸러미">${packs.map((x) => `<button type="button" class="sc-pack${x.key === pick ? ' active' : ''}" aria-pressed="${x.key === pick}" data-sc="pack-pick" data-key="${esc(x.key)}">
      <span class="sc-row-main"><b>${esc(scPackName(x))}</b>${scPackUnit(x) ? `<small>${esc(scPackUnit(x))}</small>` : ''}</span><span class="sc-pack-won">${esc(scPackWon(x.price_krw))}</span></button>`).join('')}</div>
    <p class="sc-field-err sc-pack-need" id="sc-pack-need" hidden>꾸러미를 골라 주세요</p>
    <p class="sc-pack-refund">쓰지 않은 산 토큰은 환불할 수 있어요</p>
    <button type="button" class="btn btn-primary btn-lg" data-sc="pack-buy" id="sc-pack-buy"${p ? ` data-key="${esc(p.key)}"` : ' aria-disabled="true"'}>${esc(p ? `${scPackName(p)} · ${scPackWon(p.price_krw)} 결제` : '결제')}</button>
    ${typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`;
}
function scChargeOpen(back) {
  if (!scCanPay(sc.wallet)) return;
  if (sc.me && !sc.me.adult) { scAdultOpen('wallet'); return; }
  sc.charge = { pick: null, resume: scResumeKey() };
  scSheet(scChargeHtml(back), () => scChargeOpen(back));
  sc.back = typeof back === 'function' ? back : null;
}
/* 꾸러미를 골랐다 — 고른 줄만 진하게 · 바닥 단추가 받는 개수와 값을 말한다(그 자리에서 · 시트를 다시 그리지 않는다 — 초점이 고른 줄에 남는다) */
function scPackPick(b) {
  const p = ((sc.wallet && sc.wallet.packs) || []).find((x) => x.key === b.dataset.key);
  if (!p || !sc.charge) return;
  sc.charge.pick = p.key;
  document.querySelectorAll('#sc-packs .sc-pack').forEach((x) => { const on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-pressed', String(on)); });
  const buy = document.getElementById('sc-pack-buy'), need = document.getElementById('sc-pack-need');
  if (buy) { buy.removeAttribute('aria-disabled'); buy.dataset.key = p.key; buy.textContent = `${scPackName(p)} · ${scPackWon(p.price_krw)} 결제`; }
  if (need) need.hidden = true;
}
/* 결제에서 돌아왔다(#community/wallet) — 적어 둔 하던 곳을 한 번 꺼낸다(30분 안) · 안쪽 화면이면 그 화면을 연다(true) · 아니면 false(지갑 시트) */
function scResumeTake() {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem('sc:resume') || 'null'); sessionStorage.removeItem('sc:resume'); } catch (e) { r = null; }
  if (!r || !(Date.now() - Number(r.at) < SC_RESUME_MS)) return false;
  const m = /^(gate|team|post|room):(\d+)$/.exec(String(r.k || ''));
  if (!m) return false;
  const id = Number(m[2]);
  if (m[1] === 'gate' && typeof gtOpenPost === 'function') gtOpenPost(id, null);
  else if (m[1] === 'team' && typeof tmOpenPost === 'function') tmOpenPost(id, null);
  else if (m[1] === 'post' && typeof cmOpenPost === 'function') cmOpenPost(id, null);
  else if (m[1] === 'room') scOpenRoom(id, null);
  else return false;
  return true;
}
function scClaimOpen(preset, back) {
  const p = preset || {};
  scSheet(`
    <h3 class="sheet-title">인증·제보 올리기</h3>
    <p class="sc-lead">운영자 확인 뒤 토큰이 들어오고, 사진은 바로 지워요.</p>
    <div class="field"><span class="field-label">무엇을 올리나요</span>
      ${scChips('sc-ckind', SC_CLAIM_KINDS.map((k) => [k[0], k[1]]), p.kind || 'win_proof', '무엇을 올리나요')}</div>
    <label class="field"><span class="field-label">공고 이름 · 가게 이름 · 주소</span>
      <input type="text" id="sc-ctitle" maxlength="120" autocomplete="off" value="${esc(p.title || '')}" /></label>
    <label class="field"><span class="field-label">한마디 (선택)</span>
      <input type="text" id="sc-cnote" maxlength="300" autocomplete="off" /></label>
    ${scFileField('sc-cfile', '사진 (합격 인증·영수증은 꼭)', '이름·학번 말고 다른 개인정보는 가리고 찍어 주세요.')}
    <input type="hidden" id="sc-cref" value="${esc(p.ref || '')}" />
    <p class="auth-err" id="sc-cerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-sc="claim-send">올리기</button>
    ${typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`);
  sc.back = typeof back === 'function' ? back : null;
}
async function scClaimSend() {
  const kind = scPicked('sc-ckind'), title = scVal('sc-ctitle'), note = scVal('sc-cnote');
  const ref = scVal('sc-cref') || title;
  const files = (document.getElementById('sc-cfile') || {}).files;
  if (!title) { scErrShow('sc-cerr', '이름이나 주소를 적어 주세요', 'sc-ctitle'); return; }
  let path = null;
  if (files && files[0]) {
    const up = await scUpload('claims', files[0]);
    if (!up.ok) { scErrShow('sc-cerr', up.error); return; }
    path = up.path;
  } else if (kind === 'win_proof' || kind === 'receipt') { scErrShow('sc-cerr', '사진을 함께 올려 주세요', 'sc-cfile'); return; }
  const res = await scRpc('claim_submit', { p_kind: kind, p_ref: ref, p_title: title, p_note: note, p_path: path });
  if (!res.ok) { if (path) scDeleteFile(path); scErrShow('sc-cerr', scErrText(res)); return; }   // 신청이 안 됐으면 올린 사진을 남기지 않는다
  closeSheet();
  toast('올렸어요 · 확인 중');   // (W06) 올린 것은 운영자 확인을 기다린다 — 지갑 카드에 「확인 중 n ›」(지갑을 새로 받는다)
  scLoadWallet();
}
/* ---------------- 친구 초대(W09 · D13 · 재설계 R10) ----------------
   받는 법 「친구 초대 +10 ›」 → 시트: 큰 글자 내 초대 코드(6자 · 0·O·1·I 없음 · 서버가 처음 부를 때 만든다) · 주 단추 「초대 링크 보내기」(휴대폰 공유 — 주소 끝 ?invite=<코드> ·
   못 쓰면 주소 복사 + 「링크를 복사했어요」) · 작은 줄 「최근 30일 n/10명」(장부 earn:invite 30일 수 — 서버 상한과 같은 창 · 「이번 달」이라 하면 달이 바뀔 때 0 으로 돌아간 줄 안다) ·
   맨 밑 작은 글자 단추 「받은 코드 넣기」(학교 확인 14일 안 · 한 번). 받는 쪽은 링크로 열면 코드를 이 기기에 적어 두었다가 학교 확인·닉네임을 마친 순간 한 번 넣는다(scInviteApply).
   🔴 초대한 사람만 토큰(+10 · 지금 값 — D13) · 닉네임 적기 길(invite_use)은 앱에서 지웠다(닉네임을 바꾸면 못 찾고 방향이 반대다 · 서버 함수는 옛 앱을 위해 남는다) */
async function scInviteCodeOpen(back) {
  const head = '<h3 class="sheet-title">친구 초대</h3>';
  const seq = scSheet(head + scSkel(2), () => scInviteCodeOpen(back));
  sc.back = typeof back === 'function' ? back : null;
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [res, led] = await Promise.all([scRpc('invite_code_me'), scList('token_ledger', `select=id&reason=eq.earn:invite&created_at=gte.${encodeURIComponent(since)}&limit=20`)]);
  if (!scSheetLive(seq)) return;
  const code = res.ok && typeof res.json === 'string' ? res.json : '';
  if (!code) { scSheetFill(seq, head + scLoadFail(res, true, 'invite-retry')); return; }
  const n = led.ok && Array.isArray(led.json) ? Math.min(led.json.length, 10) : null;
  /* (R10 검토) 받는 조건 한 줄 — 서버 규칙 그대로: 친구가 학교 확인을 마친 뒤 코드가 들어가야(링크면 앱이 닉네임 뒤 저절로 · invite_use_code 는 확인된 사람만 받는다) 초대한 사람에게 적립.
     「+10」만 보고 바로 안 들어오면 고장으로 읽는다 · 값은 서버 규칙표(지갑 earn 의 invite)에서 — 모르면 줄을 두지 않는다 */
  const rule = ((sc.wallet && sc.wallet.earn) || []).find((x) => x && x.key === 'invite');
  const give = rule ? Math.max(0, Math.floor(Number(rule.tokens) || 0)) : 0;
  scSheetFill(seq, `${head}
    <p class="sc-invite-code"><span class="sr-only">내 초대 코드 </span><b aria-hidden="true">${esc(code)}</b><span class="sr-only">${esc(code.split('').join(' '))}</span></p>
    ${give ? `<p class="sc-invite-how">친구가 학교 확인 뒤 코드를 넣으면 토큰 ${give}개</p>` : ''}
    <p class="auth-err" id="sc-ierr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-sc="invite-share" data-code="${esc(code)}">초대 링크 보내기</button>
    ${n != null ? `<p class="sc-invite-n">최근 30일 ${n}/10명</p>` : ''}
    ${scInviteCan() ? '<p class="sc-subact"><button type="button" class="btn-link" data-sc="invite-enter">받은 코드 넣기</button></p>' : ''}
    ${typeof back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`);
}
async function scInviteShare(code) {
  const url = `${location.origin}${location.pathname}?invite=${encodeURIComponent(code)}`;
  if (navigator.share) {
    try { await navigator.share({ url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('링크를 복사했어요'); } catch (e) { scErrShow('sc-ierr', '링크를 복사하지 못했어요'); }
}
/* 받은 코드 넣기 — 6자(대소문자 · 빈칸 상관없음 — 서버가 고른다) · 안 되면 그 자리 한 줄 */
function scInviteEnterOpen() {
  scSheet(`<h3 class="sheet-title">받은 코드 넣기</h3>
    <label class="field"><span class="field-label">초대 코드</span><input type="text" id="sc-icode" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="예: AB23CD" /></label>
    <p class="auth-err" id="sc-ierr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-sc="invite-use">넣기</button>`, () => scInviteEnterOpen());
}
async function scInviteUse() {
  const code = scVal('sc-icode').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) { scErrShow('sc-ierr', '6자 코드를 다시 확인해 주세요', 'sc-icode'); return; }
  const res = await scRpc('invite_use_code', { p_code: code });
  if (!scInviteOk(res)) { scErrShow('sc-ierr', scInviteErr(res)); return; }
  closeSheet();
  toast('초대 코드를 적용했어요');
}
/* 코드 넣기 실패 글자 — 받은 코드 넣기 · 링크 자동 적용 공용(R10 검토 — 내 코드를 넣으면 「내 글에는 할 수 없어요」였다) */
/* (서버 0015) 없는 코드는 오류가 아니라 글자 'not_found' 로 온다(틀린 횟수를 세려면 서버가 오류로 끝내면 안 된다) */
function scInviteOk(res) { return !!res.ok && res.json !== 'not_found'; }
function scInviteErr(res) {
  const c = res.ok ? String(res.json || '') : scErrCode(res);
  if (/not_found/.test(c)) return '없는 코드예요';
  if (/own_target/.test(c)) return '내 코드는 넣을 수 없어요';
  if (/invite_used/.test(c)) return '이미 초대 코드를 넣었어요';
  return scErrText(res);
}
/* 링크로 받은 코드(이 기기에 적어 둔 것)를 학교 확인·닉네임을 마친 뒤 한 번 넣는다 — 한 번만 시도한다(되든 안 되든 지운다 · 닉네임 전이면 남겨 둔다 ·
   (R10 검토) 인터넷이 끊겨 못 보냈으면 남겨 둔다 · 안 된 까닭은 한 번 알린다) */
function scInviteStored() { try { return localStorage.getItem('sc:invite') || ''; } catch (e) { return ''; } }
/* 하루 상한(rate:codes · 0015)에 걸린 링크 코드 — 버리지 않고 하루 뒤에 다시 넣는다(그 사이에는 묻지도 알리지도 않는다) */
function scCodeKeep(key, code) { try { localStorage.setItem(key, code); localStorage.setItem(key + ':wait', String(Date.now() + 86400000)); } catch (e) { /* 막힌 기기 */ } }
function scCodeWaiting(key) { try { return Number(localStorage.getItem(key + ':wait')) > Date.now(); } catch (e) { return false; } }
async function scInviteApply() {
  const code = scInviteStored();
  if (!code || !sc.me || !sc.me.nickname || sc.inviteBusy) return;
  if (scCodeWaiting('sc:invite')) return;
  if (!scInviteCan()) { try { localStorage.removeItem('sc:invite'); } catch (e) { /* 막힌 기기 */ } return; }
  sc.inviteBusy = true;
  try { localStorage.removeItem('sc:invite'); } catch (e) { /* 막힌 기기 */ }
  const res = await scRpc('invite_use_code', { p_code: code });
  sc.inviteBusy = false;
  if (scInviteOk(res)) { toast('초대 코드를 적용했어요'); return; }
  if (/rate:codes/.test(scErrCode(res))) { scCodeKeep('sc:invite', code); toast(scInviteErr(res)); return; }
  /* (R10 검토) 까닭 글자가 없는 실패(인터넷 · 서버가 넘어짐 · 로그인 갱신)는 코드를 다시 적어 두고 다음에 한 번 더 — 전에는 그대로 버렸다 ·
     까닭이 있는 실패(없는 코드 · 내 코드 · 이미 넣음 · 14일 지남)는 한 번만 알리고 다시 시도하지 않는다 */
  if (!res.ok && !scErrCode(res)) { try { localStorage.setItem('sc:invite', code); } catch (e) { /* 막힌 기기 */ } return; }
  toast(scInviteErr(res));
}
/* 밖에서 온 링크(순수 함수 — 검사가 부른다) — #gt-join=<코드>(과팅 친구 부르기 GT-11 · 32자) · ?invite=<코드>(친구 초대 W09 · 6자). 꼴이 맞는 것만 */
function scLinkCodes(hash, search) {
  const h = /^#gt-join=([0-9a-f]{32})$/.exec(String(hash || ''));
  let inv = '';
  try { inv = new URLSearchParams(String(search || '')).get('invite') || ''; } catch (e) { inv = ''; }
  inv = inv.replace(/\s+/g, '').toUpperCase();
  return { gtJoin: h ? h[1] : '', invite: /^[A-HJ-NP-Z2-9]{6}$/.test(inv) ? inv : '' };
}

/* ---------------- 신고 · 차단 ---------------- */
/* 🔴 까닭은 **미리 골라 두지 않는다**(커뮤니티 재설계 S8 · 2026-12-19 R0) — 전에는 첫 까닭 「욕설·비방」이 골라진 채 열려,
   고르지 않고 보내면 그 까닭으로 나갔다. 고르기 전 「신고 보내기」는 aria-disabled(꺼진 꼴 · 눌러도 요청 없음 · 초점은 까닭 칩으로 —
   disabled 와 달리 낭독기가 단추를 찾는다). 「까닭」 묶음은 이름(role=group)을 단다 — 칩으로 옮겨 간 초점이 무엇을 고르는 자리인지 읽힌다 */
function scReportOpen(type, id, opts) {
  const back = scSheetLive(sc.seq) ? sc.reopen : null;   // 시트(방 · 과팅 글) 안에서 눌렀으면 보낸 뒤 그리로 돌아간다(F17) — 화면·목록에서 눌렀으면 그냥 닫는다(화면 그대로)
  /* (CH-14 · 재설계 R9a) 방에서 말을 여럿 골라 열면 id = 「51,52」(보낼 때 말마다 report_create) · 막을 사람(blockId)은 고른 말이 한 사람 것일 때만 — 아니면 차단 단추를 두지 않는다 */
  const blockId = opts && 'blockId' in opts ? opts.blockId : id;
  /* (재설계 R3 · S8 · CH-14) 첫 줄 「운영자가 확인해요 · 상대에게 알리지 않아요」 · 「세 명이 신고하면」 줄은 그대로 · 고른 까닭 밑에 뜻 한 줄(SC_REPORT_HINT) ·
     차단 단추는 「이 사람 차단」(⋮ 메뉴와 같은 말 — 막으면 그 사람의 글·말이 다 안 보인다) · 두 단추 사이를 띄운다(전에는 붙어 있었다) */
  scSheet(`
    <h3 class="sheet-title">신고</h3>
    <p class="sc-lead">운영자가 확인해요 · 상대에게 알리지 않아요<br>세 명이 신고하면 그 전에 내려가요.</p>
    <div class="field" role="group" aria-labelledby="sc-rreason-l"><span class="field-label" id="sc-rreason-l">까닭</span>${scChips('sc-rreason', SC_REPORT_REASONS.map((r) => [r, r]), '')}
      <p class="sc-hint" id="sc-rhint" aria-live="polite" hidden></p></div>
    <label class="field"><span class="field-label">덧붙일 말 (선택)</span><input type="text" id="sc-rdetail" maxlength="200" autocomplete="off" /></label>
    <div class="sc-sheet-acts">
      <button type="button" class="btn btn-primary btn-lg" data-sc="report-send" aria-disabled="true" data-type="${esc(type)}" data-id="${esc(id)}" data-block="${blockId == null ? '' : esc(blockId)}">신고 보내기</button>
      ${blockId == null ? '' : `<button type="button" class="btn btn-outline sc-wide" data-sc="block" data-type="${esc(type)}" data-id="${esc(blockId)}">이 사람 차단</button>`}
    </div>
    ${back ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`, back);
  sc.back = back;
}
function scBack() {
  const f = sc.back;
  sc.back = null;
  if (typeof f === 'function') f(); else closeSheet();
}
/* 까닭을 안 고른 채 눌렀다 — 요청 없이 첫 까닭 칩으로 초점을 옮긴다 */
function scReportAsk() {
  const first = document.querySelector('#sc-rreason .chip');
  if (first) first.focus();
}
async function scReportSend(type, id, blockId) {
  const reason = scPicked('sc-rreason');
  if (!reason) { scReportAsk(); return; }   // 단추가 꺼져 있어도 한 번 더 막는다(서버에 빈 까닭이 가지 않게)
  /* 고른 말마다 한 번(CH-14) — 못 보낸 것이 있으면 거기서 멈추고 시트는 그대로(다시 누르면 이미 간 것은 서버가 겹쳐 적지 않는다 — 0009 on conflict do nothing).
     (재설계 R11) 여럿 가운데 하나가 그새 안 보이게 된 말(not_found — 보낸 사람이 지웠거나 신고로 내려갔다)이면 그 말만 건너뛰고 나머지를 보낸다 —
     전에는 거기서 멈춰 다시 눌러도 같은 말에서 또 멈춰 나머지를 영영 못 보냈다. 다 사라졌으면 보낸 척하지 않는다 */
  const ids = String(id).split(',').map(Number).filter((n) => n > 0);
  if (!ids.length) { toast(scErrText({})); return; }   // 가리킬 것이 없다 — 보낸 척하지 않는다
  const detail = scVal('sc-rdetail');
  let sent = 0, gone = 0;
  for (const one of ids) {
    const res = await scRpc('report_create', { p_type: type, p_id: one, p_reason: reason, p_detail: detail });
    if (res.ok) { sent += 1; continue; }
    if (ids.length > 1 && /not_found/.test(scErrCode(res))) { gone += 1; continue; }
    toast(scErrText(res)); return;
  }
  if (!sent) { toast('고른 말이 모두 사라졌어요'); return; }
  /* 보던 화면 그대로 + 알림 끝에 「차단」(S8 · CH-14 — 신고한 사람이 바로 이어 할 일 · 앱 알림의 단추 자리 44px) — 막을 사람을 모르면(여럿의 말) 단추 없이 */
  const bid = blockId === undefined ? id : blockId;
  toast(gone ? `신고를 보냈어요 · 사라진 말 ${gone}개는 뺐어요` : '신고를 보냈어요', bid ? { label: '차단', run: () => scBlock(type, bid) } : undefined);
  const picked = sc.room && sc.room.pick ? sc.room : null;   // 말 고르기에서 왔다 — 고르기를 끝낸다(초점은 방 제목 — 누른 「다음」이 사라진다)
  scBack();
  if (picked) scPickEnd(picked, 'head');
}
async function scBlock(type, id) {
  const res = await scRpc('block_by_target', { p_type: type, p_id: Number(id) });
  if (!res.ok) { toast(scErrText(res)); return; }
  closeSheet();
  toast('차단했어요');
  sc.rooms = null;
  if (typeof cmReset === 'function') cmReset();
  if (typeof tmReset === 'function') tmReset();
  if (typeof gtReset === 'function') gtReset();
  scRenderTab();
  /* 안쪽 화면(글 · 대화 목록 …)에서 차단했으면 그 화면도 새로 받는다 — 막은 사람의 글이면 「볼 수 없는 글이에요」, 댓글이면 그 댓글이 빠진다 */
  const pg = typeof currentScreen !== 'undefined' && scPageOn(currentScreen) ? sc.page[currentScreen] : null;
  if (pg && pg.draw) pg.draw({ quiet: true, scroll: appScroller().scrollTop });
  /* 머리줄 대화 숫자 — 막은 사람의 말이 빠진다(대화 목록 화면이면 위 draw 가 이미 받는다) */
  if (!(pg && pg.key === 'rooms') && sc.me) scLoadRooms();
}
/* 차단한 사람 — back: 지갑 시트 맨 밑 줄(D5 임시 자리)에서 열었으면 「돌아가기」가 지갑 시트로. 풀기 뒤 다시 그릴 때(seq)는 그 「돌아가기」를 그대로 둔다 */
async function scBlocksOpen(seq, back) {
  const head = '<h3 class="sheet-title">차단한 사람</h3>';
  const live = scSheetLive(seq);
  const mine = live ? seq : scSheet(head + scSkel(2));
  if (!live) sc.back = typeof back === 'function' ? back : null;
  const res = await scList('my_blocks_v', 'select=id,label,created_at&order=id.desc');
  const rows = res.ok && Array.isArray(res.json) ? res.json : [];
  scSheetFill(mine, `${head}
    <div class="sc-rows" data-seq="${mine}">${!res.ok ? scLoadFail(res, true) : rows.length ? rows.map((b) => `
      <div class="sc-row"><span class="sc-row-main"><b>${esc(b.label)}</b><small>${esc(scWhen(b.created_at))}</small></span>
        <button type="button" class="btn btn-outline" data-sc="unblock" data-id="${Number(b.id)}">풀기</button></div>`).join('')
      : '<div class="empty">차단한 사람이 없어요</div>'}</div>
    ${typeof sc.back === 'function' ? '<button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>' : ''}`);
}

/* ---------------- 대화 목록 · 대화방 (2026-12-23 · 커뮤니티 재설계 R6 · synthesis 4-3 · chat-ux-compare CH-01~06 · CH-11) ----------------
   대화 목록 = 머리줄 대화 단추가 여는 화면(#screen-crooms · R2). 한 줄(CH-11) = 왼쪽 닻(팀 · 과팅 · 학팅 · 매칭 — 사람 사진 대신 '방이 생긴 까닭') · 방 이름(여럿 방은 인원) ·
     오른쪽 위 시각(오늘 「오후 6:05」 · 어제 · 「12.3」) · 마지막 말(내 것이면 「나: 」) · 안 읽은 수 채운 알약 · 닫힌 방은 맨 아래 「지난 대화 n」(접힘 · 읽기만).
   대화방 = 시트가 아니라 **제 화면**(#screen-croom · CH-01 · D2) — 머리(방 이름 · 둘째 줄 2인 방은 상대 「닉네임 · 학교」 / 여럿은 「n명」 · ⋮ 방 메뉴) ·
     머리 아래 원래 글 띠(CH-02 · 누르면 그 글 · 안 보이면 「지워진 글」) · 말 목록(#app 이 굴러간다 · 날짜 알약 · 「여기부터 안 읽음」 · 최근 말부터 · 위로 굴리면 이전 말 · CH-05) ·
     아래 고정 입력 줄(키보드 바로 위 — keyboard-fit.js) · 닫힌 방은 그 자리에 「닫힌 대화방이에요」.
   말은 **길게 눌러**(0.45초 · 오른쪽 클릭 · 말에 머문 채 Enter) 메뉴 하나 — 복사 · 신고(CH-03 · 말풍선에 「신고」 글자를 두지 않는다).
   방 메뉴(⋮) — 참여자(남의 줄 「차단」 두 번 — room_block) · (과팅·학팅·매칭) 만나기 전에 확인할 것 · 나가기(맨 밑 · 두 번 · 결과 한 줄) · 닫기(CH-04).
   남의 말에 연락처·메신저가 보이면 그 말 아래 **내 화면에만** 경고 한 줄(CH-06 — 보내는 쪽의 '한 번 멈춤'과 짝 · 서버가 말을 새로 읽지 않는다).
   🔴 방 위에 시트(메뉴 · 신고 · 원래 글)를 띄워도 방 확인은 계속된다 — 방이 화면이라 시트가 방을 밀어내지 않는다(scRoomAlive = 방 화면이 보이나 · 다시 받기 없음).
   🔴 늦게 온 답(첫 받기 · 확인 · 이전 말 · 원래 글)은 **그 방이 아직 떠 있을 때만** 그린다 — 방을 바꾸는 사이 남의 방에 말이 그려지지 않게(R5 검토 ③ · sc.room 과 roomSeq).
   🔴 말 목록은 칸마다 열쇠를 두고 바뀐 칸만 고친다(scPatchKids) — 통째로 갈아 끼우면 낭독기가 대화 전체를 새 말로 다시 읽고(role=log) 메뉴를 연 말의 초점이 사라졌다. */

/* 방 목록을 받는다 — 머리줄 대화 단추의 숫자 · 아래 탭 점도 여기서 같이 고친다(scDrawChat) */
async function scLoadRooms() {
  const res = await scList('rooms_v', `select=${SC_ROOM_COLS}&order=last_at.desc.nullslast`);
  if (res.ok && Array.isArray(res.json)) { sc.rooms = res.json; sc.roomsErr = null; }
  else if (!sc.rooms) { sc.rooms = []; sc.roomsErr = res; }
  scDrawChat();
  return sc.rooms;
}
/* 방의 종류 낱말(목록의 닻 · 원래 글 띠) — 팀 · 과팅 · 학팅 · 매칭. 🔴 전에는 팀이 아니면 전부 「과팅」이라 학팅·자동 매칭 방도 과팅이라 불렀다(CH-11).
   과팅 방의 과팅·학팅은 서버가 지은 방 이름의 끝 낱말로 가른다(0013 room_open 「3:3 학팅」 — 글쓴이가 쓴 글자가 아니다) */
function scRoomKind(r) {
  const k = r && r.kind;
  if (k === 'team') return '팀';
  if (k === 'gating_match') return '매칭';
  return /학팅$/.test(String((r && r.title) || '').trim()) ? '학팅' : '과팅';
}
/* 방 이름 — 방 화면 머리는 그대로(「3:3 학팅」 · 팀 방은 모집 글 제목) · 목록 줄은 과팅·학팅·매칭 방 이름 끝의 종류 낱말을 뗀다(닻이 이미 말한다 — 「과팅 과팅 4:4」가 되지 않게) */
function scRoomTitle(r) { return String((r && r.title) || '').trim() || '대화방'; }
function scRoomName(r) {
  const t = scRoomTitle(r);
  if (r && r.kind !== 'team') { const s = t.replace(/\s*(과팅|학팅|매칭)$/, '').trim(); if (s) return s; }
  return t;
}
function scRoomInfo(id) { return (sc.rooms || []).find((r) => r && Number(r.id) === Number(id)) || null; }
/* 대화 목록 — 탭이 아니라 머리줄 대화 단추가 여는 **화면**(#screen-crooms · R2 · S1). 닫으면(‹ · 오른쪽으로 쓸기) 보던 탭·자리 그대로(scNavBack) · 초점은 대화 단추로(from) */
function scRoomsOpen(from) { scNav('crooms', { key: 'rooms', draw: (o) => scDrawRooms(o), from }); }
/* 갖고 있는 목록이 있으면 바로 그리고(기다림 없음) 새로 받아 바뀐 것만 다시 그린다 — 목록은 열 때마다 새로 받는다 */
async function scDrawRooms(o) {
  const opts = o || {};
  scPageHead('crooms', '대화', '');
  const box = document.getElementById('crooms-body');
  if (!box) return;
  if (sc.rooms === null || sc.roomsErr) {
    sc.rooms = null; sc.roomsErr = null; sc.roomsSig = '';
    if (!opts.quiet || !box.innerHTML) box.innerHTML = scSkel(3);
  } else scRenderRooms(true);
  await scLoadRooms();
  if (typeof currentScreen === 'undefined' || currentScreen !== 'crooms') return;
  scRenderRooms(true);
}
/* 목록 한 줄(CH-11 · S3 대화 줄) — 줄 전체가 단추 하나 · 누르면 방 이름 글자색만. past = 닫힌 방(「지난 대화」 — 안 읽은 수를 세지 않는다 · 읽기만) */
function scRoomRowHtml(r, past) {
  const n = past ? 0 : Math.max(0, Math.floor(Number(r.unread) || 0));
  const people = Math.max(0, Math.floor(Number(r.people) || 0));
  /* (R10 · CH-13) 마지막 말을 지웠으면 「지운 말이에요」(창이 본문을 비워 준다) · (CH-10) 알림을 끈 방은 이름 옆 종 빗금 + 채우지 않은 회색 알약 */
  const last = r.last_deleted ? `${r.last_mine ? '나: ' : ''}지운 말이에요` : r.last_body ? `${r.last_mine ? '나: ' : ''}${r.last_body}` : '아직 나눈 말이 없어요';
  return `<div role="listitem"><button type="button" class="sc-room-row${n ? ' unread' : ''}${past ? ' past' : ''}${r.muted ? ' muted' : ''}" data-sc="room" data-room="${Number(r.id)}">
    <span class="sc-room-anchor">${esc(scRoomKind(r))}<span class="sr-only">, </span></span>
    <span class="sc-room-name"><b>${esc(scRoomName(r))}</b>${people > 2 ? `<small><span class="sr-only">, </span>${people}명</small>` : ''}${r.muted ? `<span class="sc-room-mute">${SC_MUTE_SVG}<span class="sr-only">, 알림 끔</span></span>` : ''}</span>
    <span class="sc-room-when">${r.last_at ? `<span class="sr-only">, </span>${esc(scListClock(r.last_at))}` : ''}</span>
    <span class="sc-room-last"><span class="sr-only">, </span>${esc(last)}</span>
    ${n ? `<span class="sc-room-unread${r.muted ? ' muted' : ''}"><span class="sr-only">안 읽은 말 </span>${n > 99 ? '99+' : n}</span>` : ''}
  </button></div>`;
}
/* 걸러 보기 칩(CH-11 · D31) — 방이 다섯 이상이거나 팀·만나는 방(과팅·학팅·매칭) 두 갈래가 다 있을 때만 보인다(방이 적을 때 칩이 더 시끄럽다 · 추정).
   「과팅」 칩은 과팅·학팅·매칭 방 · 「안 읽음 n」은 안 읽은 말이 있는 열린 방(n = 그 방 수 · 0 이면 숫자 없음) · 닫힌 방(지난 대화)도 갈래를 따른다(안 읽음엔 없다 — 읽기만 하는 방) ·
   칩이 안 보이면 고른 칩도 듣지 않는다(방이 줄어 칩이 사라졌는데 거른 채 남으면 방이 숨는다) */
const SC_ROOM_PICKS = [['all', '전체'], ['team', '팀'], ['gating', '과팅'], ['unread', '안 읽음']];
const SC_ROOM_PICK_NONE = { team: '팀 대화방이 없어요', gating: '과팅 대화방이 없어요', unread: '안 읽은 대화방이 없어요' };
function scRoomSide(r) { return r && r.kind === 'team' ? 'team' : 'gating'; }
function scRoomsChipsOn(list) { return list.length >= 5 || new Set(list.map(scRoomSide)).size > 1; }
function scRoomPicked(r, pick, past) { return pick === 'all' || (pick === 'unread' ? !past && Number(r.unread) > 0 : scRoomSide(r) === pick); }
function scRoomsChipsHtml(list, pick) {
  const unread = list.filter((r) => !r.closed_at && Number(r.unread) > 0).length;
  return `<div class="sc-chiprow sc-rooms-chips"><div class="chip-group sc-scroll" id="sc-rooms-pick" role="group" aria-label="대화 거르기">${SC_ROOM_PICKS.map(([v, l]) => {
    const on = v === pick, label = v === 'unread' && unread ? `${l} ${unread > 99 ? '99+' : unread}` : l;
    return `<button type="button" class="chip${on ? ' active' : ''}" aria-pressed="${on}" data-sc="rooms-pick" data-v="${v}">${esc(label)}</button>`; }).join('')}</div></div>`;
}
/* 칩을 골랐다 — 그 자리에서 다시 그리고(초점은 같은 칩 · scRenderRooms 의 열쇠) 몇 개인지 낭독기에 */
function scRoomsPick(v) {
  if (!SC_ROOM_PICKS.some(([k]) => k === v)) return;
  sc.roomsPick = v;
  scRenderRooms(true);
  scSay(`대화방 ${document.querySelectorAll('#crooms-body .sc-room-row').length}개`);
}
/* 목록을 그린다 — quiet 면 지난번과 같을 때 그대로 둔다(30초 확인 · 다시 연 화면에서 줄의 초점이 날아가지 않게).
   비었을 때 = 무엇이 비었는지 한 줄 + 갈 수 있는 곳(CH-11 — 방은 수락·성사 뒤에 서버가 만든다) · 못 받았으면 까닭 + 다시 불러오기(S9) ·
   닫힌 방은 맨 아래 「지난 대화 n」(접힘 — 그 안의 방은 읽기만 · 머리줄 숫자에서 뺀다 scUnread) · 칩으로 거른 결과가 비면 무엇이 없는지 + 「전체 보기」 */
function scRenderRooms(quiet) {
  const box = document.getElementById('crooms-body');
  if (!box || sc.rooms === null) return;
  const all = sc.rooms.filter(Boolean);
  const chips = scRoomsChipsOn(all), pick = chips ? sc.roomsPick : 'all';
  const sig = JSON.stringify([sc.rooms, !!sc.roomsErr, pick]);
  if (quiet && sig === sc.roomsSig && box.innerHTML) return;
  sc.roomsSig = sig;
  /* 다시 그리면 줄 단추가 새것이 된다 — 그 안에 있던 초점은 같은 줄로(없어졌으면 화면 제목으로 · S14 · R5 검토 ①) */
  const a = document.activeElement, key = a && a !== box && box.contains(a) ? scOpenerKey(a) : '';
  const open = all.filter((r) => !r.closed_at && scRoomPicked(r, pick)), past = all.filter((r) => r.closed_at && scRoomPicked(r, pick, true));
  if (sc.roomsErr && !sc.rooms.length) box.innerHTML = scLoadFail(sc.roomsErr);
  else if (!sc.rooms.length) {
    box.innerHTML = `<div class="empty" role="status">아직 대화방이 없어요
        <button type="button" class="btn btn-outline btn-empty" data-sc="go-tab" data-v="team">팀 모집 보기</button>
        <button type="button" class="btn btn-outline btn-empty" data-sc="go-tab" data-v="gating">과팅 보기</button></div>`;
  } else if (!open.length && !past.length && pick !== 'all') {
    box.innerHTML = scRoomsChipsHtml(all, pick) + scEmpty(SC_ROOM_PICK_NONE[pick], { label: '전체 보기', attrs: 'data-sc="rooms-pick" data-v="all"' });
  } else {
    box.innerHTML = `${chips ? scRoomsChipsHtml(all, pick) : ''}${open.length ? `<div class="sc-rooms" role="list">${open.map((r) => scRoomRowHtml(r)).join('')}</div>` : '<p class="sc-none" role="status">열린 대화방이 없어요</p>'}
      ${past.length ? `<details class="sc-rooms-past" id="sc-rooms-past"${sc.roomsPastOpen ? ' open' : ''}><summary>지난 대화 ${past.length}</summary>
        <div class="sc-rooms" role="list">${past.map((r) => scRoomRowHtml(r, true)).join('')}</div></details>` : ''}`;
  }
  if (key) {
    const el = box.querySelector(key);
    if (el && typeof el.focus === 'function') el.focus({ preventScroll: true });
    else if (typeof currentScreen !== 'undefined' && currentScreen === 'crooms') scPageFocus('crooms');
  }
}

/* 방을 연다 — 방 화면(#screen-croom · CH-01). 어디서 열었든(목록 · 받기·성사 직후 · 새 소식 「팀 방」 · 원래 글의 「대화방 열기」) ‹ 는 그 자리로(scNavBack).
   from — 누른 줄(돌아오면 초점이 그리로). 🔴 방에서 연 원래 글에서 **같은 방**을 다시 열면 새로 쌓지 않고 그 방으로 돌아간다(쌓으면 ‹ 가 같은 방을 두 번 지난다) */
function scOpenRoom(roomId, from) {
  const id = Number(roomId);
  if (!id) return;
  const top = sc.nav[sc.nav.length - 1];
  if (top && top.screen === 'croom' && top.page && top.page.key === 'room:' + id && typeof currentScreen !== 'undefined' && currentScreen !== 'croom' && scPageOn(currentScreen)) { scNavBack(); return; }
  const page = { key: 'room:' + id, draw: (o) => scShowRoom(id, o), leave: () => scRoomPause(page), enter: () => scRoomResume(page), from };
  scNav('croom', page);
}
/* 방 화면이 그 방을 그리고 있나 · 지금 보이나(시트가 떠 있어도 보이는 것이다) */
function scRoomDom(id) { const body = document.getElementById('croom-body'); return !!(body && Number(body.dataset.room) === Number(id)); }
function scRoomAlive() { return !!(sc.room && typeof currentScreen !== 'undefined' && currentScreen === 'croom' && scRoomDom(sc.room.id)); }
function scRoomStop() {
  if (sc.room && sc.room.timer) clearTimeout(sc.room.timer);
  sc.room = null;
}
/* 다른 안쪽 화면(원래 글 …)에 덮일 때 — 확인을 멈추고 방을 그 화면 객체에 맡겨 둔다. 돌아오면(scNavBack 의 enter) 다시 그리지 않고 이어서 묻는다 */
function scRoomPause(page) {
  scHoldCancel();
  if (sc.room && sc.room.pick) scPickEnd(sc.room);   // 말 고르기 중에 덮이거나 나갔다 — 고르기는 끝낸다(돌아오면 보통 방)
  if (sc.room && page && page.key === 'room:' + sc.room.id) { clearTimeout(sc.room.timer); sc.room.timer = null; page.keep = sc.room; }
  sc.room = null;
}
function scRoomResume(page) {
  const r = page && page.keep;
  if (page) page.keep = null;
  if (!r || !scRoomDom(r.id)) { if (page && page.draw) page.draw({}); return; }
  sc.room = r;
  r.idleSince = Date.now();
  r.step = 0;
  scRoomPollOnce().then(() => scRoomSchedule());
}
/* 머리 아래 띠 자리 — 방 화면 머리줄(.sub-header-stick) 안의 둘째 줄이라 말을 넘겨도 늘 머리에 붙어 있다(처음 열 때 한 번 만든다).
   안에 셋: 원래 글 띠(#croom-origin · CH-02) · 그 바로 아래 첫 방 막대(#croom-first · CH-15 — 내가 말하기 전까지만) · 그 아래 약속 칩(#croom-plan · CH-09 · 재설계 R10 — 늘).
   셋 다 숨으면 띠 자리도 숨는다(scBandSync) */
function scRoomBandEl() {
  let band = document.getElementById('croom-band');
  if (band) return band;
  const head = document.querySelector('#screen-croom .sc-page-head');
  if (!head) return null;
  band = document.createElement('div');
  band.id = 'croom-band';
  band.className = 'sc-room-band';
  band.hidden = true;
  band.innerHTML = '<div id="croom-origin" class="sc-room-origin" hidden></div><div id="croom-first" class="sc-room-first" hidden></div><div id="croom-plan" class="sc-room-plan" hidden></div>';
  head.appendChild(band);
  return band;
}
function scRoomOriginEl() { return scRoomBandEl() ? document.getElementById('croom-origin') : null; }
function scBandSync() {
  const band = document.getElementById('croom-band');
  if (!band) return;
  const o = document.getElementById('croom-origin'), f = document.getElementById('croom-first'), pl = document.getElementById('croom-plan');
  band.hidden = (!o || o.hidden) && (!f || f.hidden) && (!pl || pl.hidden);
}
/* 새 방을 그리기 전 · 볼 수 없는 방 — 띠와 막대를 비운다 */
function scRoomBandClear() {
  const origin = scRoomOriginEl(), first = document.getElementById('croom-first'), plan = document.getElementById('croom-plan');
  if (origin) { origin.innerHTML = ''; origin.hidden = true; }
  if (first) { first.innerHTML = ''; first._scInner = ''; first.hidden = true; }
  if (plan) { plan.innerHTML = ''; plan._scInner = ''; plan.hidden = true; }
  scBandSync();
}
/* 첫 방 「차단 · 신고」 막대(CH-15) — 내가 이 방에서 아직 말을 안 했으면 원래 글 띠 아래 얇은 한 줄. 설명 문장 없음 ·
   왼쪽(만나는 방만) 「만나기 전에 확인할 것 ⌄」(누르면 세 줄 — 🔴 글자는 검사가 잠근다 · 방 메뉴에도 늘 있다) · 오른쪽 글자 단추 「차단」·「신고」 · 맨 오른쪽 ✕.
   「차단」 = 2인 방이면 그 자리에서 두 번 눌러 상대를 막고(room_block — 막으면 「차단함」) · 여럿이면 방 메뉴의 참여자 줄로 · 남은 사람이 없으면 없음.
   「신고」 = 말 고르기(CH-14 · 남의 말이 있을 때만). ✕ · 내 첫 말(보내는 중 포함 — 못 보내면 다시 뜬다) · 말 고르기 · 닫힌 방이면 없다.
   ⚠️ 이전 말이 남아 있으면(hasOlder) 그 안에 내 말이 있을 수 있어 띄우지 않는다(긴 대화 — 처음 보는 방이 아니다) */
function scFirstWant(r) {
  if (!r || !r.drawn || r.closed || r.pick || sc.barOff[r.id] || r.hasOlder) return null;
  if ((r.msgs || []).some((m) => m.mine)) return null;
  const others = (r.list || []).filter((m) => !m.gone && !m.me);
  const canReport = (r.msgs || []).some((m) => !m.mine && !m.pending && typeof m.id === 'number');
  if (!others.length && !canReport) return null;
  return { others, canReport, gating: scRoomGating(r) };
}
function scFirstBar(r) {
  const el = document.getElementById('croom-first');
  if (!el || !r || !scRoomDom(r.id)) return;
  const w = scFirstWant(r);
  let html = '';
  if (w) {
    const one = w.others.length === 1 ? w.others[0] : null;
    const block = one ? (one.blocked_by_me ? '<span class="sc-first-state" id="croom-first-state" tabindex="-1">차단함</span>'
      : `<button type="button" class="btn-link" data-sc="room-block" data-no="${Number(one.no)}" data-from="bar">차단</button>`)
      : w.others.length ? '<button type="button" class="btn-link" data-sc="room-menu" aria-haspopup="dialog">차단</button>' : '';
    html = `<div class="sc-first-row">${w.gating ? `<button type="button" class="btn-link sc-first-safe" data-sc="room-safe" aria-expanded="${!!r.safeOpen}" aria-controls="croom-safe">만나기 전에 확인할 것<span class="sc-caret" aria-hidden="true">⌄</span></button>` : ''}
      <span class="sc-first-acts">${block}${w.canReport ? '<button type="button" class="btn-link" data-sc="room-report">신고</button>' : ''}<button type="button" class="sc-first-x" data-sc="room-bar-off" aria-label="막대 닫기">✕</button></span></div>
      ${w.gating ? `<div class="sc-safety sc-first-list" id="croom-safe"${r.safeOpen ? '' : ' hidden'}>${scSafetyList()}</div>` : ''}`;
  }
  if (el._scInner === html) return;
  /* 다시 그리면 단추가 새것이 된다 — 그 안에 있던 초점은 같은 단추로(없어졌으면 그대로 — 부르는 쪽이 옮긴다) */
  const a = document.activeElement, key = a && el.contains(a) ? scOpenerKey(a) : '';
  el._scInner = html;
  el.innerHTML = html;
  el.hidden = !html;
  scBandSync();
  if (key) { const f = el.querySelector(key); if (f) f.focus({ preventScroll: true }); }
}
/* 막대의 「만나기 전에 확인할 것 ⌄」 — 펼치고 접는다(방 객체에 적어 다시 그려도 그대로) */
function scFirstSafe() {
  const r = sc.room;
  if (!r) return;
  r.safeOpen = !r.safeOpen;
  scFirstBar(r);
}
/* 막대 ✕ — 이 방에서는 다시 띄우지 않는다(이 기기 메모리) · 초점은 방 제목으로(누른 단추가 사라진다) */
function scFirstOff() {
  const r = sc.room;
  if (!r) return;
  sc.barOff[r.id] = true;
  scFirstBar(r);
  scPageFocus('croom');
}
/* 아래 고정 줄 — 입력 줄(빈 칸이면 「보내기」 꺼진 꼴 — 눌러도 요청 없이 칸으로) · 닫힌 방은 그 자리에 가운데 한 줄 · 위를 읽는 중 새 말 알약(CH-05).
   (CH-16 · 재설계 R9a) 둥근 입력칸(바탕 --surface-2 · 자리 글자 「메시지」) + 동그란 보내기(40px · 위 화살표 그림 · 이름 「보내기」 — 보이는 글자 없음) ·
   빈 칸이면 회색 그림(잠금 · aria-disabled) · 글자가 있으면 --primary 채운 동그라미 + --surface 그림 · 누르는 순간 그림 색만 바뀐다(회색 판 없음).
   (R10 · CH-09 · CH-16) 왼쪽 ＋ = 약속 정하기 시트(머리의 약속 칩과 같은 일 · 40px 동그라미 · 이름 「약속 정하기」) */
const SC_SEND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5"/><path d="M5.5 11.5 12 5l6.5 6.5"/></svg>';
function scRoomFoot(r) {
  const foot = document.getElementById('croom-foot');
  if (!foot) return;
  foot.hidden = false;
  if (r.closed) { foot.innerHTML = '<p class="sc-foot-line sc-room-closed" role="status">닫힌 대화방이에요</p>'; return; }
  const draft = scDraft('room:' + Number(r.id));
  foot.innerHTML = `<button type="button" class="sc-new-pill" id="sc-new-pill" data-sc="room-end" hidden></button>
    <form class="sc-room-form" id="sc-room-form" autocomplete="off">
      <button type="button" class="sc-plus" data-sc="plan-open" aria-label="약속 정하기">${SC_PLUS_SVG}</button>
      <input type="text" id="sc-msg-in" maxlength="500" placeholder="메시지" aria-label="메시지 입력" autocomplete="off" enterkeyhint="send" data-keep="room:${Number(r.id)}" value="${esc(draft)}" />
      <button type="submit" class="sc-send" id="sc-msg-go" aria-label="보내기"${draft.trim() ? '' : ' aria-disabled="true"'}>${SC_SEND_SVG}</button>
    </form>`;
}
/* 머리 = **누구와**(R6 검토 — 바로 밑 원래 글 띠가 '무엇 때문에'를 말한다 · 당근·카카오·인스타 꼴) — 2인 방은 첫 줄 상대 닉네임 · 둘째 줄 상대 학교
   (학교 확인 사실 · 당근 응답 시간 자리의 우리 판) · 여럿 방은 첫 줄 남은 사람 닉네임(이름 없는 단체방 꼴 · 길면 말줄임) · 둘째 줄 「n명」(나간 사람 빼고) ·
   남은 사람이 나뿐이면 「대화 상대 없음」. 사람을 받기 전 잠깐은 방 이름(scShowRoom).
   🔴 첫 줄에 방 이름(팀 방 = 모집 글 제목 · 과팅 방 = 「4:4 과팅」)을 다시 두지 말 것 — 띠와 같은 글자가 두 번 보였다(사진 15 · CH-01 문구 「방 이름」보다 CH-02 와 나눈 뜻을 따른다) */
function scRoomHeadSub(r) {
  if (r.pick) return;   // 말 고르기 중(CH-14) — 머리는 「신고할 말 고르기」 그대로(늦게 온 참여자 답이 덮지 않게 · 끝나면 scPickEnd 가 다시 부른다)
  const live = (r.list || []).filter((m) => !m.gone);
  const others = live.filter((m) => !m.me);
  const nick = (m) => m.nickname || '익명';
  if (others.length === 1) scPageHead('croom', nick(others[0]), others[0].school || '');
  else if (others.length > 1) scPageHead('croom', others.map(nick).join(', '), `${live.length}명`);
  else scPageHead('croom', '대화 상대 없음', '');
}
function scRoomMembersSet(r, list) {
  r.list = Array.isArray(list) ? list : [];
  r.members = {};
  r.list.forEach((m) => { r.members[m.no] = m; });
}
function scRoomGating(r) { return !!r && (r.kind === 'gating' || r.kind === 'gating_match'); }
/* 만나기 전에 확인할 것 — 과팅·학팅·매칭 방(만나는 방)에만 · 🔴 세 줄의 글자는 검사가 잠근다(만날 곳 · 친구에게 알리기 · 앱이 확인하는 것의 끝) */
function scSafetyList() {
  return `<ul>
          <li>첫 만남은 낮·이른 저녁, 사람 많은 곳에서 잡아요.</li>
          <li>약속(누구와·언제·어디서)을 친구 한 명에게 미리 알려요.</li>
          <li>앱은 학교·성인 여부만 확인해요. 나머지는 보증하지 않아요.</li>
        </ul>`;
}
/* 방 화면에 그린다 — 머리·아래 줄은 바로(S6 「뼈대는 몸만」) · 말 자리만 뼈대로 열고 받아 오는 대로 채운다.
   o.quiet — 뼈대 없이 그 자리에서 다시 받는다(차단 뒤 — 막은 사람의 말이 빠진다 · 보던 자리 그대로, 맨 아래였으면 맨 아래) */
async function scShowRoom(id, o) {
  const opts = o || {};
  const body = document.getElementById('croom-body'), acts = document.getElementById('croom-acts');
  if (!body) return;
  const seq = sc.roomSeq = (sc.roomSeq || 0) + 1;
  const prev = sc.room && sc.room.id === id ? sc.room : null;
  const keepY = opts.quiet ? appScroller().scrollTop : 0, wasEnd = opts.quiet ? scNearBottom() : true;
  scRoomStop();
  scHoldCancel();
  const scr = document.getElementById('screen-croom');
  if (scr) scr.classList.remove('sc-picking');   // 말 고르기(CH-14)는 방을 다시 그리면 끝난다 — 차단 뒤 그 자리에서 다시 받을 때도(아래에서 머리 ⋮ · 입력 줄을 되돌린다)
  const info = scRoomInfo(id) || prev;
  const r = { id, kind: info ? info.kind : '', ref: info ? Number(info.ref_id != null ? info.ref_id : info.ref) || 0 : 0, title: info ? info.title : '',
    closed: !!(info && (info.closed_at || info.closed)), unreadN: opts.quiet ? 0 : Math.max(0, Math.floor(Number(info && info.unread) || 0)),
    lastId: 0, oldestId: 0, hasOlder: false, msgs: [], members: {}, list: prev ? prev.list : [], step: 0, idleSince: Date.now(), timer: null,
    warned: prev ? prev.warned : false, unreadFrom: null, newCount: 0, olderBusy: false,
    muted: !!(info && info.muted), createdAt: info ? info.created_at || null : null, plans: prev ? prev.plans || [] : [],
    originMine: prev ? prev.originMine : undefined, originArea: prev ? prev.originArea : '' };
  sc.room = r;
  body.dataset.room = String(id);
  if (opts.quiet && prev && prev.pick) {
    if (acts) acts.innerHTML = scMoreBtn('data-sc="room-menu"', '방 메뉴');
    scRoomFoot(r);
  }
  if (!opts.quiet) {
    scPageHead('croom', info ? scRoomTitle(info) : '대화방', info && Number(info.people) > 2 ? `${Number(info.people)}명` : '');
    if (acts) acts.innerHTML = scMoreBtn('data-sc="room-menu"', '방 메뉴');
    scRoomBandClear();
    body.innerHTML = `<button type="button" class="btn-link sc-older" id="sc-older" data-sc="room-older" hidden>이전 말 보기</button>
      <div class="sc-msgs" id="sc-msgs" role="log" aria-label="대화">${scSkel(3)}</div>`;
    scRoomFoot(r);
    if (!sc.roomScrollBound) { const s = appScroller(); if (s) { s.addEventListener('scroll', scRoomOnScroll, { passive: true }); sc.roomScrollBound = true; } }
  }
  /* 방 목록을 아직 모르면(새 소식 알림에서 바로 연 방) 먼저 받는다 — 안 읽은 수 · 닫힌 방 · 종류를 알아야 한다 */
  if (!info && sc.me) {
    await scLoadRooms();
    if (seq !== sc.roomSeq || sc.room !== r || !scRoomAlive()) return;
    const got = scRoomInfo(id);
    if (got) Object.assign(r, { kind: got.kind, ref: Number(got.ref_id) || 0, title: got.title, closed: !!got.closed_at, unreadN: Math.max(0, Math.floor(Number(got.unread) || 0)),
      muted: !!got.muted, createdAt: got.created_at || null });
    if (r.closed) scRoomFoot(r);
  }
  const lim = Math.min(SC_ROOM_FIRST[1], Math.max(SC_ROOM_FIRST[0], r.unreadN + 10));
  const [mem, first, plans] = await Promise.all([
    scList('room_members_v', `room_id=eq.${id}&select=${SC_MEMBER_COLS}&order=no.asc`),
    scList('room_messages_v', `room_id=eq.${id}&order=id.desc&limit=${lim}&select=${SC_MSG_COLS}`),
    scList('room_plans_v', `room_id=eq.${id}&select=${SC_PLAN_COLS}&order=id.asc`)]);   // (R10 · CH-09) 약속 — 못 받으면 없는 것으로(칩은 「약속 정하기」)
  if (seq !== sc.roomSeq || sc.room !== r || !scRoomAlive()) return;   // 그새 나갔거나 다른 방을 열었다 — 늦게 온 답은 그리지 않는다(③)
  const box = document.getElementById('sc-msgs');
  if (!mem.ok) { if (box) box.innerHTML = scLoadFail(mem); return; }
  /* 방 사람 창이 비었다 = 이 방 사람이 아니다(나갔거나 없는 방 — 창이 안 보인다) · 「볼 수 없는 대화방이에요」 + 목록으로(S9 · 못 받은 것과 다른 얼굴) */
  if (!Array.isArray(mem.json) || !mem.json.length) {
    sc.room = null;
    if (acts) acts.innerHTML = '';
    const foot = document.getElementById('croom-foot');
    if (foot) { foot.hidden = true; foot.innerHTML = ''; }
    scRoomBandClear();
    scPageHead('croom', '대화방', '');
    body.innerHTML = '<div class="empty" role="status">볼 수 없는 대화방이에요<button type="button" class="btn btn-outline btn-empty" data-sc="nav-back">목록으로</button></div>';
    return;
  }
  scRoomMembersSet(r, mem.json);
  r.sideAt = Date.now();   // 방 사람·약속은 방금 받았다(다음 곁가지 묻기는 8초 뒤 — SC_ROOM_SIDE_MS)
  r.plans = plans && plans.ok && Array.isArray(plans.json) ? plans.json : (r.plans || []);
  scPlanChip(r);
  if (r.kind === 'gating' && r.ref && typeof gtNewsSeenRoom === 'function') gtNewsSeenRoom(r.ref);   // 성사 방을 열었다 — 그 글의 「과팅이 성사됐어요」는 본 것(GT-05)
  scRoomHeadSub(r);
  /* (CH-15 · 재설계 R9a) 만나는 방의 「만나기 전에 확인할 것」은 말 목록 맨 위 접힌 상자에서 첫 방 막대로 옮겼다(내가 말하기 전까지 머리에 붙어 있다) · 방 메뉴에는 늘 펼쳐 둔다 */
  if (!opts.quiet) scRoomOrigin(r);   // 원래 글은 따로 받는다(말 그리기를 기다리게 하지 않는다)
  if (!first.ok) { if (box) box.innerHTML = scLoadFail(first); return; }
  const got = Array.isArray(first.json) ? first.json.slice().reverse() : [];
  r.msgs = got;
  r.hasOlder = got.length >= lim;
  r.oldestId = got.length ? got[0].id : 0;
  r.lastId = got.length ? got[got.length - 1].id : 0;
  /* 「여기부터 안 읽음」 — 열 때 목록의 안 읽은 수(n)를 들고 들어와 끝에서 n 번째 남의 말 위에(안 읽은 수와 말 창은 둘 다 내려간 말·막은 사람의 말을 빼고 센다) */
  if (r.unreadN) {
    const others = got.filter((m) => !m.mine);
    if (others.length) r.unreadFrom = others[Math.max(0, others.length - r.unreadN)].id;
  }
  scRenderMsgs({ first: true });
  if (opts.quiet && !wasEnd) appScrollTo(keepY);
  else scRoomScrollStart();
  /* 읽었다 — 🔴 목록 사본의 안 읽은 수와 상관없이 늘 알린다(R6 검토). 사본은 30초마다 받아서, 받은 뒤 새 말이 온 방(사본 0)을 열면 그 말이 첫 그림에 있는데도
     읽음을 안 보내 — 새 말 묻기(id=gt.마지막)는 그 말을 다시 받지 않는다 — 다음 확인 때 방금 읽은 방에 숫자·점이 도로 떴다(서버는 greatest 라 두 번 불러도 같다) */
  if (r.lastId) scRoomRead(r);
  scRoomOlderBtn(r);
  scRoomSchedule();
}
/* 읽었다 — 서버에 알리고(room_read) 머리줄 숫자 · 아래 탭 점 · (방 밑에 깔린) 대화 목록의 그 줄을 바로 고친다(돌아가도 숫자가 남지 않게) */
function scRoomRead(r) {
  if (!r || !r.lastId) return;
  scRpc('room_read', { p_room: r.id, p_last: r.lastId });
  const row = scRoomInfo(r.id);
  if (row && row.unread) { row.unread = 0; scDrawChat(); scRenderRooms(true); }
}
/* 원래 글 띠(CH-02 · S13) — 무엇 때문에 생긴 방인지 · 누르면 그 글(방 화면 위로 — ‹ 나 닫기로 방에 돌아온다).
   팀 = 모집 글 제목 · 「모집 중」/「마감」 → 모집 글 화면 / 과팅·학팅 = 「3:3 · 홍대 · 주말 저녁」(gtSummary) · 「성사」 → 그 과팅 글 / 자동 매칭 = 내 요청 조건(갈 글이 없어 누르지 않는다 · 종류 낱말 「매칭」이 상태를 겸한다).
   원래 글이 안 보이면(지워짐 · 내려감) 흐리게 「지워진 글」 · 누르기 없음 · 못 받아 왔으면 종류와 방 이름만(누르면 그 글 화면이 까닭을 말한다 — 없는 것과 못 받은 것은 다르다).
   서버를 고치지 않는다 — 방 사람은 원래 글을 볼 수 있다(team_posts_v · gating_posts_v · gating_requests_v) */
async function scRoomOrigin(r) {
  const el = scRoomOriginEl();
  if (!el) return;
  let q = null;
  if (r.kind === 'team' && r.ref) q = ['team_posts_v', `id=eq.${r.ref}&select=id,title,status,expires_at,mine`];   // mine — (R10 · RC-13) 팀원이면 방 메뉴 「팀에서 나가기」
  else if (r.kind === 'gating' && r.ref) q = ['gating_posts_v', `id=eq.${r.ref}&select=id,mode,size,area,when_pref,status,room_id`];
  else if (r.kind === 'gating_match') q = ['gating_requests_v', `room_id=eq.${r.id}&select=id,headcount,want_school,when_pref,status&limit=1`];
  if (!q) { el.innerHTML = ''; el.hidden = true; scBandSync(); return; }
  const res = await scList(q[0], q[1]);
  if (!sc.room || sc.room.id !== r.id || !scRoomAlive()) return;   // 늦게 온 답 — 다른 방이 떴다(같은 방을 그 자리에서 다시 받은 것은 같은 띠라 그린다 — 차단 뒤 다시 받기가 띠를 비워 두지 않게)
  const x = res.ok && Array.isArray(res.json) ? res.json[0] : null;
  if (x && r.kind === 'team') r.originMine = !!x.mine;
  if (x && r.kind === 'gating') r.originArea = String(x.area || '').trim();   // (GT-18) 약속 장소 칸에 글의 곳을 채워 둔다
  const go = r.kind === 'team' ? 'team' : r.kind === 'gating' ? 'gating' : '';
  let sum = scRoomName(r), state = '', off = false;
  if (res.ok && !x) { state = '지워진 글'; off = true; }
  else if (x && r.kind === 'team') { sum = x.title || sum; state = x.status === 'open' && !(Date.parse(x.expires_at) <= Date.now()) ? '모집 중' : '마감'; }
  else if (x && r.kind === 'gating') { sum = typeof gtSummary === 'function' ? gtSummary(x) : sum; state = ({ matched: '성사', open: '모집 중', closed: '닫힘' })[x.status] || ''; }
  else if (x) sum = typeof gtReqSummary === 'function' ? gtReqSummary(x) : sum;   // 상태 낱말은 두지 않는다 — 앞의 종류 낱말이 이미 「매칭」(「매칭 … 매칭」이 되지 않게)
  const inner = `<span class="sr-only">원래 글, </span><span class="sc-kind">${esc(scRoomKind(r))}</span><span class="sc-origin-sum">${esc(sum)}</span>${state ? `<span class="sc-origin-state"><span class="sr-only">, </span>${esc(state)}</span>` : ''}`;
  el.innerHTML = go && !off ? `<button type="button" class="sc-origin" data-sc="room-origin" data-okind="${go}" data-ref="${Number(r.ref)}">${inner}<span class="sc-go" aria-hidden="true">›</span></button>`
    : `<p class="sc-origin${off ? ' off' : ''}">${inner}</p>`;
  el.hidden = false;
  scBandSync();
}
/* 띠를 눌렀다 — 팀은 모집 글 화면 · 과팅은 과팅 글 화면(둘 다 새 화면 · ‹ = 이 방 · 덮인 동안 방은 묻지 않고 돌아오면 이어서 · 재설계 R7 — 전에는 과팅만 방 위 시트였다) ·
   과팅 글 화면은 이 방에서 열렸으면 「대화방 열기」를 두지 않는다(gtFromRoom).
   🔴 갈래 이름표는 data-okind — data-go 는 앱 전체가 '그 화면으로 가기'로 잡는다(app-events.js · 「team」 화면으로 가 버렸다) */
function scRoomOriginGo(b) {
  const ref = Number(b.dataset.ref);
  if (!ref) return;
  if (b.dataset.okind === 'team' && typeof tmOpenPost === 'function') tmOpenPost(ref, b);
  else if (b.dataset.okind === 'gating' && typeof gtOpenPost === 'function') gtOpenPost(ref, b);   // (R7 · GT-01) 과팅 글도 제 화면 — 방에서 열면 그 화면에 「대화방 열기」가 없다(‹ 가 이 방)
}
function scRoomSchedule() {
  if (!sc.room || !scRoomAlive()) { scRoomStop(); return; }
  if (document.visibilityState === 'hidden') return;   // 숨으면 멈춘다 — 보이면 visibilitychange 가 다시 돌린다
  const r = sc.room;
  if (r.closed) return;   // 닫힌 방은 새 말이 오지 않는다
  if (Date.now() - r.idleSince > SC_ROOM_IDLE_STEP_MS * (r.step + 1)) r.step = Math.min(r.step + 1, SC_ROOM_POLL_MS.length - 1);
  clearTimeout(r.timer);
  r.timer = setTimeout(async () => {
    if (!scRoomAlive() || sc.room !== r) return;
    await scRoomPollOnce();
    scRoomSchedule();
  }, SC_ROOM_POLL_MS[r.step]);
}
/* 새 말 묻기 — 마지막으로 받은 번호 뒤의 말만(id=gt · 차례대로). 위를 읽는 중이면 끌어내리지 않고 입력 줄 위에 「새 말 n」(F7 · CH-05) */
let scPollBusy = false;
async function scRoomPollOnce() {
  if (!sc.room || scPollBusy) return;
  scPollBusy = true;
  const r = sc.room;
  try {
    /* (재설계 R10) 새 말과 함께 — 방 사람(읽음 「1」 · 들어옴·나감 줄 · CH-07·08) · 약속(CH-09) · 받아 둔 말 가운데 그새 지운 말(CH-13 — 번호 뒤의 말만 묻는 새 말 묻기로는 못 본다).
       곁가지 셋은 8초에 한 번까지(SC_ROOM_SIDE_MS — 말 묻기마다 넷을 보내면 서버 요청이 네 곱이 된다 · 방을 열 때 이미 받았다) */
    const sideNow = Date.now() - (r.sideAt || 0) >= SC_ROOM_SIDE_MS;
    if (sideNow) r.sideAt = Date.now();
    const [res, mem, pl, del] = await Promise.all([
      scList('room_messages_v', `room_id=eq.${r.id}&id=gt.${r.lastId}&order=id.asc&limit=${SC_ROOM_NEW_MAX}&select=${SC_MSG_COLS}`),
      sideNow ? scList('room_members_v', `room_id=eq.${r.id}&select=${SC_MEMBER_COLS}&order=no.asc`) : null,
      sideNow ? scList('room_plans_v', `room_id=eq.${r.id}&select=${SC_PLAN_COLS}&order=id.asc`) : null,
      sideNow && r.oldestId ? scList('room_messages_v', `room_id=eq.${r.id}&deleted=is.true&id=gte.${r.oldestId}&select=id`) : null]);
    if (sc.room !== r || !scRoomAlive()) return;   // ③ 그새 방을 나갔거나 다른 방
    let side = false;
    if (mem && mem.ok && Array.isArray(mem.json) && mem.json.length && JSON.stringify(mem.json) !== JSON.stringify(r.list)) { scRoomMembersSet(r, mem.json); scRoomHeadSub(r); side = true; }
    if (pl && pl.ok && Array.isArray(pl.json) && JSON.stringify(pl.json) !== JSON.stringify(r.plans || [])) { r.plans = pl.json; scPlanChip(r); side = true; }
    if (del && del.ok && Array.isArray(del.json)) {
      const gone = new Set(del.json.map((x) => Number(x.id)));
      r.msgs.forEach((m) => { if (gone.has(Number(m.id)) && !m.deleted) { m.deleted = true; m.body = null; side = true; } });
    }
    if (!res.ok || !Array.isArray(res.json) || !res.json.length) { if (side) scRenderMsgs({ keep: true }); return; }
    const have = new Set(r.msgs.map((m) => m.id));
    const fresh = res.json.filter((m) => !have.has(m.id));
    /* 🔴 보내는 중인 내 말이 진짜 번호로 먼저 돌아왔으면 임시 말을 뺀다(같은 말이 두 번 보이던 결함 — 2026-11-30 리뷰 12번) */
    r.msgs = r.msgs.filter((m) => !m.pending || !fresh.some((n) => n.mine && n.body === m.body));
    r.msgs.push(...fresh);
    r.lastId = res.json[res.json.length - 1].id;
    r.idleSince = Date.now();
    r.step = 0;
    const end = scNearBottom();
    const others = fresh.filter((m) => !m.mine).length;
    if (others && !end) r.newCount += others;
    if (end) r.newCount = 0;
    scRenderMsgs();
    scRoomPill(r);
    if (others) scRoomRead(r);
  } finally { scPollBusy = false; }
}
/* 이전 말 — 맨 위에 닿거나 「이전 말 보기」를 누르면 가장 오래된 번호 앞의 50개를 위에 붙이고 보던 말의 화면 자리를 지킨다(CH-05) */
async function scLoadOlder() {
  const r = sc.room;
  if (!r || !r.hasOlder || r.olderBusy || !r.oldestId) return;
  r.olderBusy = true;
  scRoomOlderBtn(r);
  try {
    const res = await scList('room_messages_v', `room_id=eq.${r.id}&id=lt.${r.oldestId}&order=id.desc&limit=${SC_ROOM_OLDER}&select=${SC_MSG_COLS}`);
    if (sc.room !== r || !scRoomAlive()) return;   // ③ 늦게 온 이전 말이 다른 방에 붙지 않게
    if (!res.ok || !Array.isArray(res.json)) { toast(scErrText(res)); return; }
    const have = new Set(r.msgs.map((m) => m.id));
    const got = res.json.slice().reverse().filter((m) => !have.has(m.id));
    r.hasOlder = res.json.length >= SC_ROOM_OLDER;
    if (!got.length) return;
    const box = document.getElementById('sc-msgs');
    const anchor = box && box.querySelector('.sc-msg[data-k]');
    const before = anchor ? anchor.getBoundingClientRect().top : 0;
    r.oldestId = got[0].id;
    r.msgs = got.concat(r.msgs);
    scRenderMsgs({ older: true });
    if (anchor && anchor.isConnected) { const s = appScroller(); s.scrollTop += anchor.getBoundingClientRect().top - before; }
  } finally {
    r.olderBusy = false;
    if (sc.room === r) scRoomOlderBtn(r);
  }
}
function scRoomOlderBtn(r) {
  const b = document.getElementById('sc-older');
  if (!b || sc.room !== r) return;
  b.hidden = !r.hasOlder;
  b.textContent = r.olderBusy ? '불러오는 중…' : '이전 말 보기';
  if (r.olderBusy) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
}
/* #app 이 굴러갈 때 — 맨 아래에 닿으면 「새 말 n」을 접고 · 맨 위 가까이 오면 이전 말을 이어 받는다 */
function scRoomOnScroll() {
  if (typeof currentScreen === 'undefined' || currentScreen !== 'croom') return;
  const r = sc.room;
  if (!r || !r.drawn) return;
  if (r.newCount && scNearBottom()) { r.newCount = 0; scRoomPill(r); }
  const s = appScroller();
  if (r.hasOlder && !r.olderBusy && s && s.scrollTop < 160) scLoadOlder();
}
function scNearBottom() { const s = appScroller(); return !s || s.scrollHeight - s.scrollTop - s.clientHeight < 80; }
function scRoomToEnd() { const s = appScroller(); if (s) s.scrollTop = s.scrollHeight; }
/* 새 말 알약 — 위를 읽는 중 온 남의 말 수 · 누르면 맨 아래(초점은 마지막 말로 — 알약이 사라져 초점이 문서 맨 앞으로 떨어지지 않게) */
function scRoomPill(r) {
  const b = document.getElementById('sc-new-pill');
  if (!b) return;
  const n = r && r.newCount ? r.newCount : 0;
  b.hidden = !n;
  if (n) b.textContent = `새 말 ${n > 99 ? '99+' : n}`;
}
function scRoomEndPress() {
  const r = sc.room;
  scRoomToEnd();
  if (r) { r.newCount = 0; scRoomPill(r); }
  const msgs = document.querySelectorAll('#sc-msgs .sc-msg[tabindex]');
  const last = msgs[msgs.length - 1];
  if (last) last.focus({ preventScroll: true });
}
/* 처음 연 자리 — 「여기부터 안 읽음」이 있으면 그 줄을 말 칸 위쪽 1/3 에(안 읽은 말이 화면보다 짧으면 맨 아래 — 그래도 줄이 보인다) · 없으면 맨 아래 */
function scRoomScrollStart() {
  const s = appScroller();
  const mark = document.querySelector('#sc-msgs .sc-unread-mark');
  if (!s) return;
  if (!mark) { scRoomToEnd(); return; }
  const head = document.querySelector('#screen-croom .sc-page-head'), foot = document.getElementById('croom-foot');
  const hH = head ? head.getBoundingClientRect().height : 0, fH = foot && !foot.hidden ? foot.getBoundingClientRect().height : 0;
  const view = s.clientHeight - hH - fH;
  const at = mark.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop;   // 굴리는 상자 안의 자리
  if (s.scrollHeight - at - fH <= view) { scRoomToEnd(); return; }
  s.scrollTop = Math.max(0, at - hH - Math.round(view / 3));
}
/* 말 목록의 칸들 — 날짜 알약(그날 첫 말 위) · 「여기부터 안 읽음」 · 말(같은 사람이 이어 한 말은 한 묶음 — 이름은 묶음 위 · 시각은 묶음 끝) · 받는 쪽 경고.
   묶음은 날이 바뀌거나 · 안 읽음 줄이 끼거나 · 경고 줄이 끼면 끊는다. 말마다 낭독기에 「보낸 사람, 시각, 말」(묶음 가운데 말도 · 눈에 보이는 이름·시각은 낭독기가 건너뛴다 · CH-17).
   말은 길게 눌러 메뉴를 연다 — 보낸 말(번호가 있는 것)만 초점을 받는다(tabindex · Enter 로도 메뉴) */
function scMsgItems(r) {
  const msgs = r.msgs;
  /* CH-06 — 남의 말이 연락처·메신저에 걸리면 그 말 아래 경고 한 줄 · 같은 사람이 이어 쓴 걸리는 말은 첫 번째에만(묶음이 끊기면 다시) · 지운 말은 보지 않는다 */
  const warn = [];
  let runWarned = false;
  msgs.forEach((m, i) => {
    const p = msgs[i - 1];
    if (!p || p.mine !== m.mine || (!m.mine && p.sender_no !== m.sender_no) || scDay(p.created_at) !== scDay(m.created_at)) runWarned = false;
    const hit = !m.mine && !m.pending && !m.deleted && typeof m.id === 'number' && SC_CONTACT_RE.test(String(m.body || ''));
    warn[i] = hit && !runWarned;
    if (warn[i]) runWarned = true;
  });
  /* (재설계 R10) 말 흐름에 끼는 줄 — 시각 차례로 말 사이에(CH-08 · CH-09):
     ① 첫 줄(방이 생긴 까닭 — 처음 말까지 다 받았을 때만) ② 나중에 들어온 사람 「○○ 님이 들어왔어요」(방이 생긴 뒤 1분 안의 처음 사람들은 없음) · 「○○ 님이 나갔어요」(이름 뒤 「님」은 띄어 쓴다)
     (셋 넘게 이어지면 첫 줄 + 「외 n」 접힘) ③ 약속 카드(정한 사람 쪽 · 지금 약속만 「보기」 · 바꾼 약속 앞에 「약속을 바꿨어요」 · 지운 약속 뒤 「약속을 지웠어요」).
     받아 둔 말보다 앞의 일(이전 말이 남았다)은 그리지 않는다 — 이전 말을 이어 받으면 그때 선다 */
  const evs = scRoomEvents(r);
  const items = [];
  let lastDay = '';
  const dayPill = (iso, key) => { const d = scDay(iso); if (d && d !== lastDay) { items.push({ key: `d:${d}:${key}`, cls: 'sc-day', inner: esc(scDayLabel(iso)) }); lastDay = d; } };
  let ei = 0;
  const flush = (until) => {
    let n = 0;
    while (ei < evs.length && (until == null || evs[ei].t <= until)) {
      const e = evs[ei];
      /* 같은 갈래(들어옴·나감)가 셋 넘게 이어지면 접는다 */
      let j = ei;
      if (e.fold) while (j + 1 < evs.length && evs[j + 1].fold === e.fold && (until == null || evs[j + 1].t <= until)) j += 1;
      const run = evs.slice(ei, j + 1);
      dayPill(e.at, e.key);
      if (e.fold && run.length > SC_SYS_FOLD) {
        items.push({ key: 'fold:' + e.key, cls: 'sc-sys', inner: `<details class="sc-sys-more"><summary>${esc(e.text)} 외 ${run.length - 1}</summary>${run.slice(1).map((x) => `<p>${esc(x.text)}</p>`).join('')}</details>` });
      } else run.forEach((x) => items.push(x.item || { key: x.key, cls: 'sc-sys', inner: esc(x.text) }));
      n += run.length;
      ei = j + 1;
    }
    return n;
  };
  const brk = [];   // 말 i 와 i+1 사이에 줄이 끼었나 — 끼었으면 말풍선 묶음을 끊는다
  const same = (i, j) => {
    const a = msgs[i], b = msgs[j];
    return !!a && !!b && !!a.mine === !!b.mine && (!!a.mine || a.sender_no === b.sender_no) && scDay(a.created_at) === scDay(b.created_at)
      && b.id !== r.unreadFrom && !warn[i] && !brk[i];
  };
  /* 줄이 어느 말 사이에 끼는지 먼저 센다(묶음 끊기 — head/tail 이 그리기 전에 정해져야 한다) */
  {
    let k = 0;
    msgs.forEach((m, i) => {
      const t = Date.parse(m.created_at) || 0;
      let had = false;
      while (k < evs.length && evs[k].t <= t) { had = true; k += 1; }
      if (had && i > 0) brk[i - 1] = true;
    });
  }
  /* 읽음 「1」(CH-07 · D15) — 내 보낸 말마다 그 말을 아직 안 읽은 다른 사람 수(나간 사람 빼고 · 0 이면 없음). 서버 last_read_id 는 보는 사람이 볼 수 있는 말로 깎여 온다.
     🔴 글자가 아니라 속성(data-unread · CSS 가 그린다)으로 — 말 칸의 글자를 갈면 role=log 가 그 말을 다시 읽는다(R6 검토) */
  const others = (r.list || []).filter((x) => !x.me && !x.gone);
  const readKnown = others.length > 0 && others.every((x) => x.last_read_id != null);
  msgs.forEach((m, i) => {
    flush(Date.parse(m.created_at) || 0);
    dayPill(m.created_at, m.key || m.id);
    if (r.unreadFrom != null && m.id === r.unreadFrom) items.push({ key: 'unread', cls: 'sc-unread-mark', inner: '여기부터 안 읽음' });
    const head = !same(i - 1, i), tail = !same(i, i + 1);
    const name = m.mine ? '나' : ((r.members[m.sender_no] || {}).nickname || '익명');
    const when = m.pending ? '보내는 중…' : scTime(m.created_at);
    const real = !m.pending && typeof m.id === 'number';
    const pickable = !!r.pick && real && !m.mine && !m.deleted;
    const unread = m.mine && real && readKnown ? others.filter((x) => Number(x.last_read_id) < Number(m.id)).length : 0;
    const body = m.deleted ? '<span class="sc-msg-body deleted">지운 말이에요</span>' : `<span class="sc-msg-body">${esc(m.body)}</span>`;
    items.push({ key: m.key || 'm:' + m.id, cls: `sc-msg${m.mine ? ' me' : ''}${m.pending ? ' pending' : ''}${head ? ' head' : ''}${tail ? ' tail' : ''}${pickable ? ' pickable' : ''}${m.deleted ? ' gone' : ''}`,
      attrs: { tabindex: real && (!r.pick || pickable) ? '0' : null, 'data-msg': real ? String(m.id) : null, role: pickable ? 'checkbox' : null, 'aria-checked': pickable ? String(r.pick.includes(m.id)) : null,
        'data-unread': unread ? String(unread) : null },
      inner: `${!m.mine ? `<span class="sc-msg-who" aria-hidden="true">${esc(name)}</span>` : ''}<span class="sr-only">${esc(name)}, ${esc(when)}, </span>${body}<span class="sc-msg-when" aria-hidden="true">${esc(when)}</span>` });
    if (warn[i]) items.push({ key: 'w:' + m.id, cls: 'sc-sys sc-warn', inner: `앱 밖으로 옮기자는 말은 조심하세요 · <button type="button" class="btn-link sc-link-go" data-sc="report" data-type="message" data-id="${Number(m.id)}">신고</button>` });
  });
  flush(null);
  if (!items.length) items.push({ key: 'none', cls: 'sc-none sc-room-none', inner: r.closed ? '나눈 말이 없어요' : '아직 나눈 말이 없어요' });
  return items;
}
/* 방이 생긴 까닭(CH-08 첫 줄) — 서버가 방을 만드는 길 셋(팀 받기 · 과팅 성사 · 자동 매칭) */
function scRoomStartText(r) { return r.kind === 'team' ? '팀 지원이 수락됐어요' : r.kind === 'gating_match' ? '매칭이 맺어졌어요' : `${scRoomKind(r)}이 성사됐어요`; }
/* 말 흐름에 끼는 줄들(시각 차례) — { t, at, key, text, fold?, item? } */
function scRoomEvents(r) {
  const evs = [];
  const msgs = r.msgs || [];
  const from = r.hasOlder && msgs.length ? (Date.parse(msgs[0].created_at) || 0) : -Infinity;
  const t0 = Date.parse(r.createdAt) || 0;
  if (!r.hasOlder && r.createdAt) evs.push({ t: t0, at: r.createdAt, key: 'sys:start', text: scRoomStartText(r), ord: 0 });
  (r.list || []).forEach((m) => {
    if (m.me) return;   // 내가 들고 난 줄은 적지 않는다(나는 내가 들어온 것을 안다)
    const name = `${m.nickname || '익명'} 님이`;
    const tj = Date.parse(m.joined_at) || 0, tl = Date.parse(m.left_at) || 0;
    if (tj && t0 && tj > t0 + SC_SYS_JOIN_MS) evs.push({ t: tj, at: m.joined_at, key: `sys:j:${m.no}:${tj}`, text: `${name} 들어왔어요`, fold: 'j', ord: 1 });
    if (tl) evs.push({ t: tl, at: m.left_at, key: `sys:l:${m.no}:${tl}`, text: `${name} 나갔어요`, fold: 'l', ord: 1 });
  });
  const plans = (r.plans || []).slice().sort((a, b) => Number(a.id) - Number(b.id));
  const now = scPlanNow(r);
  plans.forEach((p, i) => {
    const t = Date.parse(p.created_at) || 0;
    if (i > 0) evs.push({ t, at: p.created_at, key: `sys:pc:${p.id}`, text: '약속을 바꿨어요', ord: 2 });
    evs.push({ t, at: p.created_at, key: `plan:${p.id}`, ord: 3, item: { key: `plan:${p.id}`, cls: `sc-plan-item${p.mine ? ' me' : ''}`, inner: scPlanCardHtml(r, p, now && Number(now.id) === Number(p.id)) } });
    const tc = Date.parse(p.cancelled_at) || 0;
    if (tc && i === plans.length - 1) evs.push({ t: tc, at: p.cancelled_at, key: `sys:px:${p.id}`, text: '약속을 지웠어요', ord: 4 });
  });
  return evs.filter((e) => e.t >= from).sort((a, b) => a.t - b.t || a.ord - b.ord);
}
/* ---------------- 약속(CH-09 · 재설계 R10) ----------------
   원래 글 띠 아래 칩 하나(늘 머리에 붙음) — 약속이 없으면 「약속 정하기」, 있으면 「12월 11일(목) 오후 7:00 · 회기역」 → 시트(지금 약속 · 「바꾸기」 · 「지우기」 두 번).
   정하기 시트 = 날짜 칩(오늘부터 두 주) · 시각 · 장소(선택 · 20자 · 연락처 안 됨 — 서버도 막는다) · 「정하기」. 방 사람 누구나 정하고 바꾸고 지운다(당근·에타 꼴).
   과팅 방은 장소 칸에 글의 곳을 채워 두고(GT-18) 약속 카드 아래 「만나기 전에 확인할 것」을 접어 둔다. 🔴 앱 달력에는 넣지 않는다(달력은 '내 것' 마감·발표뿐) */
function scPlanNow(r) {
  const list = (r && r.plans || []).filter((p) => !p.cancelled_at).sort((a, b) => Number(b.id) - Number(a.id));
  return list[0] || null;
}
/* 🔴 (R10 검토) 약속 때는 **한국 시간**으로 고르고 보이고 보낸다 — 만나는 곳이 한국이고 방 사람 모두가 같은 시각을 봐야 한다(폰 시간대가 달라도 ·
   서버에는 +09:00 을 붙인 때를 보낸다). 날짜 칩의 「오늘 · 내일」도 한국 날짜. 한국은 서머타임이 없어 +9시간이 늘 맞다(tmIsoWeek 와 같은 셈) */
const SC_KST_MS = 9 * 3600000;
const scPad2 = (n) => String(n).padStart(2, '0');
function scKst(t) { const ms = typeof t === 'number' ? t : Date.parse(t); return Number.isNaN(ms) ? null : new Date(ms + SC_KST_MS); }   // UTC 칸(getUTC…)으로 읽으면 한국 시각
function scKstKey(k) { return `${k.getUTCFullYear()}-${scPad2(k.getUTCMonth() + 1)}-${scPad2(k.getUTCDate())}`; }
function scPlanText(p, long) {
  const k = scKst(p.at);
  if (!k) return '';
  const day = long ? `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일 ${SC_DAY_KO[k.getUTCDay()]}요일` : `${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일(${SC_DAY_KO[k.getUTCDay()]})`;
  const h = k.getUTCHours();
  return [`${day} ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${scPad2(k.getUTCMinutes())}`, String(p.place || '').trim()].filter(Boolean).join(' · ');
}
function scPlanCardHtml(r, p, isNow) {
  return `<div class="sc-plan-card${isNow ? '' : ' old'}"><b>약속</b><span>${esc(scPlanText(p, true))}</span>${isNow ? '<button type="button" class="btn-link sc-link-go" data-sc="plan-open">보기</button>' : ''}</div>
    ${isNow && scRoomGating(r) ? `<details class="sc-plan-safe"><summary>만나기 전에 확인할 것</summary>${scSafetyList()}</details>` : ''}`;
}
function scPlanChip(r) {
  const el = document.getElementById('croom-plan');
  if (!el || !r || !scRoomDom(r.id)) return;
  const p = scPlanNow(r);
  const html = r.closed ? '' : p ? `<button type="button" class="sc-plan-chip" data-sc="plan-open"><span class="sr-only">약속, </span>${esc(scPlanText(p))}<span class="sc-go" aria-hidden="true">›</span></button>`
    : '<button type="button" class="sc-plan-chip none" data-sc="plan-open">약속 정하기</button>';
  if (el._scInner === html) return;
  const a = document.activeElement, had = a && el.contains(a);
  el._scInner = html;
  el.innerHTML = html;
  el.hidden = !html;
  scBandSync();
  if (had) { const b = el.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
}
function scPlanOpen(mode) {
  const r = sc.room;
  if (!r || r.closed) return;
  const cur = scPlanNow(r);
  if (cur && mode !== 'edit') {
    scSheet(`<h3 class="sheet-title">약속</h3>
      <p class="sc-plan-big">${esc(scPlanText(cur, true))}</p>
      <p class="auth-err" id="sc-perr" hidden></p>
      <button type="button" class="btn btn-primary btn-lg" data-sc="plan-edit">바꾸기</button>
      <button type="button" class="btn-link sc-blocks-link sc-plan-del" data-sc="plan-del">지우기</button>`, () => scPlanOpen());
    return;
  }
  /* 날짜 칩 — 오늘부터 두 주(「오늘」 · 「내일」 · 「12.25(목)」 — 한국 날짜) · 기본은 지금 약속의 날 · 없으면 내일 · 시각 기본은 지금 약속(한국 시각) · 없으면 오후 7:00 */
  const k0 = scKst(Date.now()), base = Date.UTC(k0.getUTCFullYear(), k0.getUTCMonth(), k0.getUTCDate());   // 한국 오늘 0시(UTC 칸으로 센 날짜)
  const days = Array.from({ length: SC_PLAN_DAYS }, (_, i) => {
    const d = new Date(base + i * 86400000);
    return [scKstKey(d), i === 0 ? '오늘' : i === 1 ? '내일' : `${d.getUTCMonth() + 1}.${scPad2(d.getUTCDate())}(${SC_DAY_KO[d.getUTCDay()]})`];
  });
  const at = cur ? scKst(cur.at) : null;
  const pickDay = at && days.some(([k]) => k === scKstKey(at)) ? scKstKey(at) : days[1][0];
  const time = at ? `${scPad2(at.getUTCHours())}:${scPad2(at.getUTCMinutes())}` : '19:00';
  const place = cur ? String(cur.place || '') : (r.originArea || '');
  scSheet(`<h3 class="sheet-title">${cur ? '약속 바꾸기' : '약속 정하기'}</h3>
    <div class="field"><span class="field-label" id="sc-pday-l">날짜</span><div class="sc-scroll">${scChips('sc-pday', days, pickDay, '날짜')}</div></div>
    <label class="field"><span class="field-label">시각</span><input type="time" id="sc-ptime" value="${time}" step="300" /></label>
    <label class="field"><span class="field-label">장소 (선택)</span><input type="text" id="sc-pplace" maxlength="20" placeholder="예: 회기역" autocomplete="off" value="${esc(place)}" />
      <span class="sc-field-err" id="sc-pplace-err" hidden>연락처·링크는 적을 수 없어요</span></label>
    <p class="auth-err" id="sc-perr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-sc="plan-save">정하기</button>`, () => scPlanOpen(mode));
}
async function scPlanReload(r) {
  const res = await scList('room_plans_v', `room_id=eq.${r.id}&select=${SC_PLAN_COLS}&order=id.asc`);
  if (!res.ok || !Array.isArray(res.json)) return;
  r.plans = res.json;
  if (!scRoomDom(r.id)) return;
  scPlanChip(r);
  scRenderMsgs({ room: r, keep: true });
}
async function scPlanSave() {
  const r = sc.room;
  if (!r) return;
  const day = scPicked('sc-pday'), time = scVal('sc-ptime'), place = scVal('sc-pplace');
  const pe = document.getElementById('sc-pplace-err'), ge = document.getElementById('sc-perr');
  if (pe) pe.hidden = true;   // 앞서 보인 까닭 줄은 다시 잴 때 걷는다(고친 칸에 옛 까닭이 남지 않게)
  if (ge) ge.hidden = true;
  const [y, mo, d] = String(day).split('-').map(Number), [hh, mm] = String(time).split(':').map(Number);
  /* 고른 날짜·시각은 한국 시각 — 폰 시간대와 상관없이 그 한국 시각의 때(UTC 로 −9시간)를 보낸다 */
  const at = new Date(Date.UTC(y, (mo || 1) - 1, d || 1, Number.isFinite(hh) ? hh : 19, Number.isFinite(mm) ? mm : 0, 0, 0) - SC_KST_MS);
  if (SC_CONTACT_PUB.strict.test(place)) { const e = document.getElementById('sc-pplace-err'); if (e) { e.hidden = false; e.setAttribute('role', 'alert'); } const f = document.getElementById('sc-pplace'); if (f) f.focus(); return; }
  if (!(at.getTime() > Date.now()) || at.getTime() > Date.now() + 60 * 86400000) { scErrShow('sc-perr', '지금보다 뒤의 때를 골라 주세요', 'sc-ptime'); return; }
  const res = await scRpc('room_plan_set', { p_room: r.id, p_at: at.toISOString(), p_place: place || null });
  if (!res.ok) { scErrShow('sc-perr', scErrText(res)); return; }
  closeSheet();
  toast('약속을 정했어요');
  await scPlanReload(r);
}
async function scPlanCancel() {
  const r = sc.room;
  if (!r) return;
  const res = await scRpc('room_plan_cancel', { p_room: r.id });
  if (!res.ok) { scErrShow('sc-perr', scErrText(res)); return; }
  closeSheet();
  toast('약속을 지웠어요');
  await scPlanReload(r);
}
const SC_HUSH_MS = 800;   // 처음 그림·이전 말을 붙인 뒤 말 칸 알림을 꺼 두는 때(그 칸들을 새 말로 읽지 않게)
/* 열쇠(data-k) 붙은 칸들을 items 차례대로 맞춘다 — 있는 칸은 바뀐 것만 고치고(글자가 그대로면 손대지 않는다 · 이름표만 바뀌면 글자는 안 건드린다) · 없는 칸은 새로 · 빠진 칸은 지운다 */
function scPatchKids(box, items) {
  const old = new Map();
  Array.from(box.childNodes).forEach((n) => { if (n.nodeType === 1 && n.dataset && n.dataset.k) old.set(n.dataset.k, n); else n.remove(); });
  let ref = box.firstChild;
  items.forEach((it) => {
    let el = old.get(it.key);
    if (el) old.delete(it.key);
    else { el = document.createElement('div'); el.dataset.k = it.key; }
    if (el.className !== it.cls) el.className = it.cls;
    if (el._scInner !== it.inner) { el.innerHTML = it.inner; el._scInner = it.inner; }
    Object.entries(it.attrs || {}).forEach(([a, v]) => { if (v == null) el.removeAttribute(a); else if (el.getAttribute(a) !== String(v)) el.setAttribute(a, String(v)); });
    if (el === ref) ref = ref.nextSibling;
    else box.insertBefore(el, ref);
  });
  old.forEach((el) => el.remove());
}
/* 말 목록을 그린다 — 맨 아래로 내리는 것은 내가 보냈을 때(toEnd) · 이미 맨 아래 가까이 있을 때만(F7 — 위쪽을 읽는 중에 새 말이 와도 끌려 내려가지 않는다).
   처음 그림 · 이어 받은 이전 말은 낭독기가 새 말로 읽지 않게 잠깐 알림을 끈다(role=log 는 새로 붙은 칸을 읽는다 · 새로 온 말만 읽게) */
function scRenderMsgs(opt) {
  const o = opt || {};
  const box = document.getElementById('sc-msgs');
  /* o.room — 그 방 객체에 그린다(덮인 방 · 그 자리에서 다시 받은 방 — 보내기가 늦게 끝났을 때 scSend). 방 화면이 그 방을 그리고 있을 때만 ·
     🔴 덮여 있으면(#app 은 다른 화면을 굴리는 중) 맨 아래로 내리지 않는다 — 내리면 덮은 화면의 보던 자리가 튄다. o.keep — 고르기 표시만 바뀌었다(내리지 않는다) */
  const r = o.room || sc.room;
  if (!box || !r || !scRoomDom(r.id)) return;
  const live = r === sc.room && scRoomAlive();
  const stick = live && !o.keep && !o.older && !o.first && (o.toEnd || scNearBottom());
  const hush = o.first || o.older;
  /* (재설계 R11 · R6 검토가 넘김) 알림을 꺼 둔 사이(처음 그림 · 이전 말 붙이기 뒤 SC_HUSH_MS)에 새로 온 남의 말은 말 칸이 읽히지 않는다 —
     그 사이에 붙은 남의 새 말만 숨은 알림 칸(scSay)으로 한 번 읽힌다(말 칸과 같은 꼴 「이름, 시각, 말」 · 알림이 켜져 있으면 말 칸이 읽으니 하지 않는다) */
  const hushed = !hush && box.getAttribute('aria-live') === 'off' ? new Set(Array.from(box.children).map((n) => n.dataset && n.dataset.k)) : null;
  if (hush) { box.setAttribute('aria-live', 'off'); box._scHushUntil = Date.now() + SC_HUSH_MS; }
  scPatchKids(box, scMsgItems(r));
  if (hush) setTimeout(() => { if (box.isConnected && Date.now() >= (box._scHushUntil || 0) - 20) box.removeAttribute('aria-live'); }, SC_HUSH_MS);
  if (hushed && live) {
    const fresh = (r.msgs || []).filter((m) => !m.mine && !m.pending && !m.deleted && typeof m.id === 'number' && !hushed.has('m:' + m.id));
    if (fresh.length) scSay(fresh.map((m) => `${(r.members[m.sender_no] || {}).nickname || '익명'}, ${scTime(m.created_at)}, ${m.body}`).join(' · '));
  }
  r.drawn = true;
  scFirstBar(r);   // 첫 방 막대 — 내 첫 말이 보이면 접히고 못 보냈으면 다시 뜬다(CH-15)
  if (stick) scRoomToEnd();
}
function scSendState() {
  const input = document.getElementById('sc-msg-in'), go = document.getElementById('sc-msg-go');
  if (!input || !go) return;
  if (String(input.value || '').trim()) go.removeAttribute('aria-disabled'); else go.setAttribute('aria-disabled', 'true');
}
/* 보내기 — 보내는 동안 「보내는 중」 말이 바로 보이고 · 실패하면 말을 빼고 입력칸에 되돌린다 · 빈 칸이면 요청 없이 칸으로(꺼진 「보내기」 — 게시판 댓글 줄과 같은 꼴).
   🔴 연락처를 적으면 한 번 멈춰 세운다(보내는 쪽 · 받는 쪽 경고 CH-06 과 짝) · 내가 말하면 「여기부터 안 읽음」은 사라진다(CH-05) ·
   초점은 입력칸에 남는다(「보내기」를 눌러도 — 키보드가 내려가지 않게 누를 때 초점을 옮기지 않는다 · 키보드로 단추에서 보냈으면 칸으로 돌아온다 · R5 검토 ①) */
async function scSend() {
  const r = sc.room;
  if (!r || r.closed) return;
  const input = document.getElementById('sc-msg-in'), go = document.getElementById('sc-msg-go');
  const body = String((input && input.value) || '').trim();
  if (!body) { if (input) input.focus(); return; }
  if (SC_CONTACT_RE.test(body) && !r.warned) {
    r.warned = true;
    toast('연락처는 신중히 나눠요 · 한 번 더 누르면 보내요');
    return;
  }
  const backToInput = document.activeElement === go;
  const temp = { id: 'tmp-' + Date.now(), key: `p:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, mine: true, body, created_at: new Date().toISOString(), pending: true };
  r.msgs.push(temp);
  r.unreadFrom = null;
  r.newCount = 0;
  scRoomPill(r);
  scRenderMsgs({ toEnd: true });
  input.value = '';
  scDraftClear('room:' + r.id);
  scSendState();
  if (backToInput) input.focus({ preventScroll: true });
  const res = await scRpc('room_send', { p_room: r.id, p_body: body });
  /* 🔴 (R6 검토 남은 일 · 재설계 R9a) 기다리는 사이 방이 덮였거나(원래 글 화면 — 방 객체는 방 화면 객체에 맡겨졌다 scRoomPause) 그 자리에서 다시 받았어도
     (차단 뒤 quiet — 새 방 객체) 끝을 맺는다. 전에는 sc.room 이 바뀌었으면 그냥 돌아가 — 못 보냈으면 쓴 글이 사라지고(입력칸은 이미 비웠다)
     「보내는 중」 말이 남았다(덮였다 돌아오면 그 말이 그대로 떠 있었다) */
  const cur = scRoomOf(r.id), dom = scRoomDom(r.id);
  const own = [r, cur].filter((x, i, a) => x && a.indexOf(x) === i);   // 임시 말을 든(들 수 있는) 방 객체
  if (!res.ok) {
    own.forEach((x) => { x.msgs = x.msgs.filter((m) => m !== temp); });
    const code = scErrCode(res);
    if (/room_closed|not_member/.test(code)) { own.forEach((x) => { x.closed = true; }); if (cur && dom) scRoomFoot(cur); }
    else {
      /* 쓴 글은 입력칸으로 — 비어 있을 때만(그새 새로 쓰기 시작했으면 덮지 않는다) · 방을 떠났으면 쓰다 만 글로(다시 열면 칸에 있다) */
      if (!sc.drafts) sc.drafts = {};
      const el = dom ? document.getElementById('sc-msg-in') : null;
      if (el) { if (!el.value) { el.value = body; sc.drafts['room:' + r.id] = body; } scSendState(); }
      else if (!scDraft('room:' + r.id)) sc.drafts['room:' + r.id] = body;
    }
    toast(scErrText(res));
  } else {
    /* 🔴 서버가 준 번호를 임시 말에 붙인다 — 안 붙이면 다음 확인 때 같은 말이 진짜 번호로 한 번 더 들어와 두 번 보였다(2026-11-30 독립 리뷰 12번).
       lastId 는 여기서 올리지 않는다(같은 순간 상대가 보낸 더 작은 번호의 말을 건너뛴다 — 2026-09-21 리뷰) · 다시 받아 온 내 말은 번호로 걸러진다 ·
       열쇠(key)는 그대로 — 그 칸을 새로 만들지 않아 낭독기가 내 말을 두 번 읽지 않는다 */
    temp.pending = false;
    if (typeof res.json === 'number') temp.id = res.json;
    /* 그 자리에서 다시 받은 새 방 객체에는 임시 말이 없다 — 받은 말에 이미 있으면 두고(번호로 견준다) 없으면 붙인다(다음 확인이 다시 받아도 번호로 걸러진다) */
    if (cur && cur !== r && typeof temp.id === 'number' && !cur.msgs.some((m) => m.id === temp.id)) cur.msgs.push(temp);
    if (cur) { cur.idleSince = Date.now(); cur.step = 0; }
    if (cur && cur === sc.room) scRoomSchedule();
  }
  if (cur && dom) scRenderMsgs({ room: cur });
}
/* 보내기가 끝났을 때의 그 방 객체 — 떠 있는 방(sc.room) · 덮인 방(방 화면 객체에 맡긴 것 — scRoomPause) 가운데 같은 번호.
   같은 방을 그 자리에서 다시 받았으면(차단 뒤) 그 새 객체다 · 다른 방을 열었으면 없다 */
function scRoomOf(id) {
  if (sc.room && Number(sc.room.id) === Number(id)) return sc.room;
  const pg = sc.page && sc.page.croom;
  return pg && pg.keep && Number(pg.keep.id) === Number(id) ? pg.keep : null;
}
/* 말 메뉴(CH-03 · S8 꼴) — 그 말 인용 2줄 + 「닉네임 · 시각」 · 남의 말 = 복사 · 신고(빨강) / 내 말 = 복사. 시트를 닫으면 초점은 그 말로(누른 말을 시트에 알린다) */
function scMsgMenu(id, el) {
  const r = sc.room;
  const m = r && r.msgs.find((x) => x.id === Number(id));
  if (!m || m.pending) return;
  if (el && typeof sheetOpenerFrom === 'function') sheetOpenerFrom(el);
  if (m.deleted && m.mine) return;   // 지운 내 말 — 할 것이 없다
  const who = m.mine ? '나' : ((r.members[m.sender_no] || {}).nickname || '익명');
  const head = `<blockquote class="sc-msg-quote"><p>${m.deleted ? '지운 말이에요' : esc(m.body)}</p><small>${esc(who)} · ${esc(scClock(m.created_at))}</small></blockquote>`;
  const items = m.deleted ? [] : [{ label: '복사', attrs: `data-sc="msg-copy" data-id="${Number(m.id)}"` }];
  /* (재설계 R10 · CH-13) 내 말 — 보낸 지 10분 안이면 「지우기」(빨강 · 두 번 「한 번 더 누르면 모두에게서 지워요」) · 그 뒤엔 줄이 없다 · 닫힌 방도 없다 */
  if (m.mine && !r.closed && Date.now() - (Date.parse(m.created_at) || 0) < SC_DEL_MS) items.push({ label: '지우기', attrs: `data-sc="msg-del" data-id="${Number(m.id)}"`, danger: true });
  if (!m.mine) items.push({ label: '신고', attrs: `data-sc="report" data-type="message" data-id="${Number(m.id)}"`, danger: true });   // 지운 말도 신고는 된다(서버에 본문이 남는다)
  scMenu(items, null, { title: '말 메뉴', head });
}
/* 내 말 지우기(CH-13) — 서버가 본문을 비운다(모두에게서 · 운영자는 신고를 대비해 본다) · 그 자리 「지운 말이에요」 · 목록 줄도(마지막 말이면) */
async function scMsgDelete(id) {
  const r = sc.room;
  const m = r && r.msgs.find((x) => x.id === Number(id));
  if (!m) return;
  const res = await scRpc('room_message_delete', { p_id: Number(id) });
  if (!res.ok) { toast(scErrText(res)); scMenuDone(); return; }
  m.deleted = true; m.body = null;
  scMenuDone();
  toast('말을 지웠어요');
  scRenderMsgs({ room: r, keep: true });
  const el = document.querySelector(`#sc-msgs .sc-msg[data-msg="${Number(id)}"]`);
  if (el) el.focus({ preventScroll: true });
  /* 마지막 말이었으면 목록 줄도 「지운 말이에요」 — 방 밑에 깔린 대화 목록은 ‹ 로 돌아갈 때 다시 그리지 않아 여기서 고쳐 둔다(알림 끄기와 같은 길) */
  if (sc.me) scLoadRooms().then(() => scRenderRooms(true));
}
/* 복사 — 메뉴를 내린 뒤 알림 「복사했어요」 / 「복사하지 못했어요」(브라우저가 막으면 · 말은 그대로) */
async function scMsgCopy(id) {
  const r = sc.room;
  const m = r && r.msgs.find((x) => x.id === Number(id));
  scMenuDone();
  if (!m) return;
  let done = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(String(m.body || '')); done = true; } } catch (e) { done = false; }
  toast(done ? '복사했어요' : '복사하지 못했어요');
}
/* 말 길게 누르기 — 누르는 동안 그 말 글자색만(회색 판 없음 · S14) · 0.45초가 차면 말 메뉴 · 움직이거나 떼면 취소 */
let scHold = null;
function scHoldCancel() {
  if (!scHold) return;
  clearTimeout(scHold.t);
  if (scHold.el) scHold.el.classList.remove('pressing');
  scHold = null;
}
function scMsgEl(t) { return t && t.closest ? t.closest('#sc-msgs .sc-msg[data-msg]') : null; }
/* 방 메뉴(⋮ · CH-04) — ① 참여자 n(닉네임 · 학교 · 과팅 팀 · 내 줄 「나」 · 남의 줄 「차단」 두 번 → room_block · 막은 사람은 「차단함」) ② (만나는 방) 만나기 전에 확인할 것 ·
   「신고」(→ 말 고르기 · CH-14 · 재설계 R9a — 남의 말이 있을 때만) ③ 나가기(빨강 · 맨 밑 · 첫 누름에 「한 번 더 누르면 나가요」 + 결과 한 줄) · 닫기.
   🔴 머리의 「나가기」 글자와 참여자 회색 줄은 지웠다(둘째 줄은 상대 「닉네임 · 학교」/「n명」) */
const SC_SIDE_LABEL = { host: '주선 팀', guest: '상대 팀' };
function scRoomMenuHtml(r) {
  const list = (r.list || []).filter((m) => !m.gone);
  const rows = list.map((m) => {
    const n = Number(m.no);
    const meta = [m.school, SC_SIDE_LABEL[m.side]].filter(Boolean).join(' · ');
    const right = m.me ? '' : m.blocked_by_me ? `<span class="sc-pm-state" id="sc-pm-${n}" tabindex="-1">차단함</span>`
      : `<button type="button" class="btn-link sc-pm-block" data-sc="room-block" data-no="${n}" aria-describedby="sc-pm-n${n}">차단</button>`;
    return `<div class="sc-pm-row" role="listitem"><span class="sc-pm-who"><b id="sc-pm-n${n}">${esc(m.nickname || '익명')}</b>${m.me ? '<span class="sc-tag ok">나</span>' : ''}${meta ? `<small>${esc(meta)}</small>` : ''}</span>${right}</div>`;
  }).join('');
  return `<h3 class="sheet-title sr-only">방 메뉴</h3>
    <section class="sc-pm" aria-labelledby="sc-pm-h"><h4 class="sc-h" id="sc-pm-h">참여자 ${list.length}</h4><div role="list">${rows}</div></section>
    ${scRoomGating(r) ? `<section class="sc-safety sc-safety-open" aria-labelledby="sc-safe-h"><h4 class="sc-h" id="sc-safe-h">만나기 전에 확인할 것</h4>${scSafetyList()}</section>` : ''}
    <div class="sc-menu sc-room-menu" data-sc-menu>
      ${(r.msgs || []).some((m) => !m.mine && !m.pending && typeof m.id === 'number') ? '<button type="button" class="sc-menu-item" data-sc="room-report">신고</button>' : ''}
      ${r.closed ? '' : `<button type="button" class="sc-menu-item" data-sc="room-mute" data-on="${r.muted ? '0' : '1'}">${r.muted ? '알림 켜기' : '알림 끄기'}</button>`}
      ${r.kind === 'team' && r.originMine === false && !r.closed
        ? `<button type="button" class="sc-menu-item danger" data-sc="team-leave" data-room="${Number(r.id)}" data-post="${Number(r.ref)}">팀에서 나가기</button>
      <p class="sc-menu-note" id="sc-leave-note" hidden>나가면 이 방 말을 볼 수 없어요 · 맡긴 토큰은 돌아오지 않아요</p>`
        : `<button type="button" class="sc-menu-item danger" data-sc="room-leave" data-room="${Number(r.id)}">나가기</button>
      <p class="sc-menu-note" id="sc-leave-note" hidden>나가면 이 방 말을 볼 수 없어요</p>`}
      <button type="button" class="sc-menu-item sc-menu-close" data-sc="back">닫기</button>
    </div>`;
}
/* 말 고르기 신고(CH-14 · 재설계 R9a · 카카오 「신고할 메시지를 선택하세요 (최대 3개)」 꼴) — 방 메뉴 「신고」 · 첫 방 막대 「신고」가 연다.
   머리줄이 「신고할 말 고르기 ✕」로(‹ · ⋮ · 원래 글 띠 · 막대는 숨긴다) · 남의 보낸 말 왼쪽에 동그라미(role=checkbox · 누름 · Enter · Space) · 3개까지(넷째는 안 켜지고
   「3개까지 고를 수 있어요」가 보이며 낭독기가 읽는다) · 아래 「다음 n」 → 신고 시트(까닭 한 번 · 고른 말마다 report_create) · 보내면 고르기가 끝난다.
   그동안 길게 누르기 메뉴는 없다 · 쓰던 글은 그대로(입력 줄은 고르기가 끝나면 쓰다 만 글로 돌아온다) · ✕ 는 아무것도 보내지 않고 끝낸다(초점은 ⋮).
   🔴 고른 표시는 클래스·속성만 바꾼다(scMsgItems) — 말 칸의 글자를 갈면 role=log 가 대화 전체를 새 말로 다시 읽는다 */
const SC_PICK_MAX = 3;
function scPickStart() {
  const r = sc.room;
  if (!r || r.pick || !scRoomAlive()) return;
  const sheet = document.getElementById('detail-sheet');
  if (sheet && sheet.classList.contains('show')) closeSheet();
  scHoldCancel();
  r.pick = [];
  const scr = document.getElementById('screen-croom');
  if (scr) scr.classList.add('sc-picking');
  scPageHead('croom', '신고할 말 고르기', '');
  const acts = document.getElementById('croom-acts');
  if (acts) acts.innerHTML = '<button type="button" class="sc-pick-x" data-sc="pick-off" aria-label="고르기 그만">✕</button>';
  const foot = document.getElementById('croom-foot');
  if (foot) {
    foot.hidden = false;
    foot.innerHTML = `<p class="sc-pick-max" id="sc-pick-max" hidden>${SC_PICK_MAX}개까지 고를 수 있어요</p>
      <button type="button" class="btn btn-primary btn-lg sc-pick-next" id="sc-pick-next" data-sc="pick-next" aria-disabled="true">다음</button>`;
  }
  scRenderMsgs({ keep: true });
  scPageFocus('croom');
}
/* 고른 수를 「다음 n」에 · 0 이면 꺼진 꼴(누르면 요청 없이 첫 말로) */
function scPickSync(r) {
  const b = document.getElementById('sc-pick-next');
  if (!b || !r || !r.pick) return;
  const n = r.pick.length;
  b.textContent = n ? `다음 ${n}` : '다음';
  if (n) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true');
}
function scPickToggle(el) {
  const r = sc.room;
  if (!r || !r.pick || !el) return;
  const id = Number(el.dataset.msg);
  const m = r.msgs.find((x) => x.id === id);
  if (!m || m.mine || m.pending) return;
  const note = document.getElementById('sc-pick-max');
  const i = r.pick.indexOf(id);
  if (i >= 0) r.pick.splice(i, 1);
  else if (r.pick.length >= SC_PICK_MAX) { if (note) { note.hidden = false; scSay(note.textContent); } return; }
  else r.pick.push(id);
  if (note && r.pick.length < SC_PICK_MAX) note.hidden = true;
  scRenderMsgs({ keep: true });
  scPickSync(r);
}
/* 고르기를 끝낸다(✕ · 신고를 보냈다 · 방이 덮였다) — 머리 · ⋮ · 입력 줄(쓰다 만 글) · 막대를 되돌린다. focus — 끝낸 뒤 초점을 둘 곳(없으면 그대로) */
function scPickEnd(r, focus) {
  if (!r || !r.pick) return;
  r.pick = null;
  const scr = document.getElementById('screen-croom');
  if (scr) scr.classList.remove('sc-picking');
  if (!scRoomDom(r.id)) return;
  scRoomHeadSub(r);
  const acts = document.getElementById('croom-acts');
  if (acts) acts.innerHTML = scMoreBtn('data-sc="room-menu"', '방 메뉴');
  scRoomFoot(r);
  scRoomPill(r);
  scRenderMsgs({ room: r, keep: true });
  if (focus === 'head') scPageFocus('croom');
  else if (focus) { const el = document.querySelector(focus); if (el) el.focus({ preventScroll: true }); }
}
/* 「다음 n」 — 고른 말로 신고 시트. 고른 말이 모두 한 사람의 것이면 시트의 「이 사람 차단」 · 알림의 「차단」을 둔다(여럿이면 누구를 막을지 모른다 — 방 메뉴 참여자 줄로) */
function scPickNext() {
  const r = sc.room;
  if (!r || !r.pick) return;
  if (!r.pick.length) {
    const first = document.querySelector('#sc-msgs .sc-msg.pickable');
    if (first) first.focus({ preventScroll: true });
    scSay('신고할 말을 골라요');
    return;
  }
  const who = new Set(r.pick.map((id) => (r.msgs.find((m) => m.id === id) || {}).sender_no));
  scReportOpen('message', r.pick.join(','), { blockId: who.size === 1 ? r.pick[0] : null });
}
/* 떠 있는 방 메뉴 시트를 다시 채운다 — 그 안에 있던 초점은 같은 단추로(다시 그리면 단추가 새것이 된다 · S14) */
function scRoomMenuFill(seq, r) {
  const sheet = scSheetLive(seq);
  if (!sheet) return;
  const a = document.activeElement, key = a && sheet.contains(a) ? scOpenerKey(a) : '';
  scSheetFill(seq, scRoomMenuHtml(r));
  if (key) { const el = sheet.querySelector(key); if (el) el.focus({ preventScroll: true }); }
}
async function scRoomMenu() {
  const r = sc.room;
  if (!r) return;
  const seq = scSheet(scRoomMenuHtml(r), null);
  sc.back = null;
  /* (R10 · RC-13) 팀 방인데 원래 글을 아직 모른다 — 내가 팀원인지(「팀에서 나가기」) 알아 온다 */
  const orig = r.kind === 'team' && r.ref && r.originMine === undefined ? scList('team_posts_v', `id=eq.${r.ref}&select=id,mine`) : null;
  /* 참여자는 열 때 새로 받는다 — 그새 들어오고 나간 사람 · 내가 막은 사람(「차단함」) */
  const [res, o] = await Promise.all([scList('room_members_v', `room_id=eq.${r.id}&select=${SC_MEMBER_COLS}&order=no.asc`), orig]);
  if (sc.room !== r) return;
  if (o && o.ok && Array.isArray(o.json) && o.json[0]) { r.originMine = !!o.json[0].mine; scRoomMenuFill(seq, r); }
  if (!res.ok || !Array.isArray(res.json) || !res.json.length) return;
  if (JSON.stringify(res.json) === JSON.stringify(r.list)) return;
  scRoomMembersSet(r, res.json);
  scRoomHeadSub(r);
  scRoomMenuFill(seq, r);
}
/* 참여자 줄의 「차단」(두 번 누름) — 방 자리 번호로 막는다(room_block · 계정 번호는 앱에 없다). 막으면 그 줄이 「차단함」(초점도 그리로 — 누른 단추가 사라진다) ·
   그 사람의 말은 방에서 빠진다(그 자리에서 다시 받는다) · 머리줄 숫자도 */
async function scRoomBlock(no, focusSel) {
  const r = sc.room;
  if (!r) return;
  const seq = sc.seq;
  const res = await scRpc('room_block', { p_room: r.id, p_no: Number(no) });
  if (!res.ok) { toast(scErrText(res)); return; }
  toast('차단했어요');
  if (sc.room !== r) return;
  const m = r.list.find((x) => Number(x.no) === Number(no));
  if (m) m.blocked_by_me = true;
  if (scSheetLive(seq)) {
    scSheetFill(seq, scRoomMenuHtml(r));
    const st = document.getElementById('sc-pm-' + Number(no));
    if (st) st.focus({ preventScroll: true });
  }
  await scShowRoom(r.id, { quiet: true });
  /* 첫 방 막대에서 막았으면 그 자리 「차단함」으로(누른 단추가 사라진다 · CH-15) — 그새 다른 데로 옮겼으면 그대로 */
  if (focusSel) { const a = document.activeElement, el = document.querySelector(focusSel); if (el && (!a || a === document.body || !a.isConnected)) el.focus({ preventScroll: true }); }
  if (sc.me) scLoadRooms().then(() => scRenderRooms(true));
}
/* 방 알림 끄기·켜기(CH-10) — 내 줄만(room_mute) · 끈 방은 머리줄 숫자·아래 탭 점에서 빠지고 목록 줄에 종 빗금 · 메뉴는 그 자리에서 글자만 바뀐다(초점 그대로) */
async function scRoomMute(on) {
  const r = sc.room;
  if (!r) return;
  const seq = sc.seq;
  const res = await scRpc('room_mute', { p_room: r.id, p_on: !!on });
  if (!res.ok) { toast(scErrText(res)); return; }
  r.muted = !!on;
  const row = scRoomInfo(r.id);
  if (row) row.muted = !!on;
  toast(on ? '알림을 껐어요' : '알림을 켰어요');
  scDrawChat();
  scRenderRooms(true);
  if (scSheetLive(seq)) {
    scSheetFill(seq, scRoomMenuHtml(r));
    const b = document.querySelector('#detail-sheet [data-sc="room-mute"]');
    if (b) b.focus({ preventScroll: true });
  }
}
/* 나가기 첫 누름 — 단추 밑에 결과 한 줄(나간 사람은 그 방 말을 못 본다 — in_room 이 거짓) · 단추가 제자리로 돌아오면 접는다 */
function scLeaveNote(b) {
  const n = document.getElementById('sc-leave-note');
  if (!n) return;
  n.hidden = false;
  setTimeout(() => { if (n.isConnected && !b._scArmed) n.hidden = true; }, SC_ARM_MS + 60);
}
/* teamPost — (재설계 R10 · RC-13) 팀원이 「팀에서 나가기」: 그 모집 글의 자리를 비우고 방에서도 나간다(team_member_leave · 맡긴 토큰은 돌아오지 않는다 — 받을 때 쓰였다) */
async function scLeave(roomId, teamPost) {
  const id = Number(roomId);
  const res = teamPost ? await scRpc('team_member_leave', { p_post: Number(teamPost) }) : await scRpc('room_leave', { p_room: id });
  if (!res.ok) { toast(scErrText(res)); return; }
  if (teamPost && typeof tm !== 'undefined') { tm.posts = null; tm.offers = null; if (tm.at) tm.at.posts = 0; }
  const onRoom = typeof currentScreen !== 'undefined' && currentScreen === 'croom' && scRoomDom(id);
  scRoomStop();
  closeSheet();
  toast(teamPost ? '팀에서 나갔어요' : '대화방을 나갔어요');
  scDraftClear('room:' + id);
  sc.rooms = null;
  sc.roomsSig = '';
  if (onRoom) scNavBack();   // 방 화면에서 나갔으면 온 곳으로(목록이면 그 목록 — 아래에서 새로 받는다)
  /* 대화 목록 위에서 나갔으면 그 목록을 새로 받는다(나간 방이 빠진다) · 아니면 머리줄 숫자만 */
  if (typeof currentScreen !== 'undefined' && currentScreen === 'crooms') scDrawRooms({ quiet: true });
  else scLoadRooms();
}

/* 새 소식 — 화면을 한 번 연 뒤, 앱이 보이는 동안 30초마다(머리줄 대화 단추 숫자 · 아래 탭 점 · 열린 대화 목록). 🔴 부팅 때는 요청 0건.
   방이 떠 있는 동안(sc.room)은 목록을 다시 그리지 않는다 — 방이 읽은 줄을 이미 고친다 */
function scInboxStart() {
  if (sc.inboxTimer || sc.inboxBusy || !sc.armed) return;
  const tick = async () => {
    sc.inboxTimer = null;
    if (!scOn()) return;
    /* 🔴 서버를 기다리는 동안도 '도는 중'이다(sc.inboxBusy) — 전에는 이 사이 커뮤니티를 다시 열면(renderCommunity → scInboxStart) 둘째 고리가 서서
       요청이 곱절이 됐다(망이 나쁘면 요청마다 8초 · 열 때마다 쌓일 수 있다 · R3 검토). 하나라도 던져도 다음 틱은 건다(전에는 조용히 멈췄다) */
    sc.inboxBusy = true;
    try {
      if (document.visibilityState !== 'hidden' && sc.me) {
        await scLoadRooms();
        /* 대화 목록이 보이면 바뀐 것만 다시(quiet). 🔴 sc.room 으로 막지 않는다(R6 검토) — 방은 이제 따로 화면이라 목록이 보일 때 방은 떠 있지 않고,
           방 화면을 scNav 를 거치지 않고 떠나면(알림을 눌러 앱이 화면을 바로 바꾼다 — notify.js) sc.room 이 남아 목록이 다시 그려지지 않았다 */
        if (typeof currentScreen !== 'undefined' && currentScreen === 'crooms') scRenderRooms(true);
        /* 나머지 새 소식(내 글 · 신청 · 과팅)은 두 틱마다 = 60초(S12 — 요청을 줄인다) */
        const n = scNewsState();
        n.tick = (n.tick || 0) + 1;
        if (n.tick % SC_NEWS_EVERY === 0) await scNewsCheck({});
      }
    } catch (e) { /* 다음 틱에 다시 본다 */ }
    finally { sc.inboxBusy = false; }
    if (!sc.inboxTimer) sc.inboxTimer = setTimeout(tick, SC_INBOX_POLL_MS);
  };
  sc.inboxTimer = setTimeout(tick, SC_INBOX_POLL_MS);
}

/* ---------------- 공고와 잇는 곳 ---------------- */
/* 공고 시트 맨 아래에 커뮤니티 줄을 끼운다 — 팀원 모집 글(활동 공고) · 이야기.
   켜져 있고 로그인했을 때만 · 꺼져 있으면 아무것도 안 그리고 요청도 없다(app-activities.js · app-sheet.js 가 부른다). */
function socialSheetAttach(ref) {
  if (!scOn() || !ref || !ref.id) return;
  const body = document.querySelector('#detail-sheet .sheet-body');
  if (!body || body.querySelector('.sc-attach')) return;
  const wrap = document.createElement('div');
  wrap.className = 'sc-attach';
  wrap.dataset.refKind = ref.kind;
  wrap.dataset.refId = ref.id;
  wrap.dataset.refTitle = ref.title || '';
  if (ref.url) wrap.dataset.refUrl = ref.url;   // 활동 시트를 다시 여는 주소(번호가 있는 글은 번호와 주소가 다르다) — 안쪽 화면에서 돌아올 때(scSheetReopen)
  body.appendChild(wrap);
  if (ref.kind === 'activity' && typeof tmAttach === 'function') tmAttach(wrap, ref);
  if (typeof cmAttach === 'function') cmAttach(wrap, ref);
}
/* 「신청 준비」 앞의 문 — 토큰을 쓰게 켜 두었으면(social-config.js chargeApply) 값을 낸 뒤에 시작한다.
   같은 공고는 한 번만 낸다. 값이 0 이거나 꺼져 있으면 그냥 지나간다. */
async function socialApplyGate(sch, proceed) {
  if (typeof socialConfigured !== 'function' || !socialConfigured() || !SOCIAL_CONFIG.chargeApply || !sch || !sch.id) { proceed(); return; }
  if (!signedIn()) {
    toast('로그인이 필요해요', { label: '로그인', run: () => openAuthSheet('in') });
    return;
  }
  if (!sc.wallet) await scLoadWallet();
  const price = scPrice('apply.prep');
  if (!price) { proceed(); return; }
  const ref = String(sch.id).slice(0, 120);
  const done = await scList('unlocks', `key=eq.apply.prep&ref=eq.${encodeURIComponent(ref)}&select=ref&limit=1`);
  if (done.ok && Array.isArray(done.json) && done.json.length) { proceed(); return; }
  /* 확인 시트 한 꼴(W17 · S11) — 머리(제목 · 구석 「지금 n」) → 값 줄(단추 바로 위) → 「토큰 1개 쓰고 시작」 → 모자라면 그 밑 「n개 모자라요 · 토큰 받는 법 ›」(W07).
     🔴 모자라도 공고 화면을 떠나지 않는다: 「토큰 받는 법」은 이 시트를 지갑 시트로 갈아 끼우고 「돌아가기」가 이 시트로(W11 · F21) */
  const short = scShortOf('apply.prep', price);
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">신청 준비 시작</h3>${scNowTag('apply.prep')}</div>
    <p class="auth-err" id="sc-aerr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('apply.prep', price, '같은 공고는 다시 쓰지 않아요'))}</p>
    <button type="button" class="btn btn-primary btn-lg" id="sc-apply-go"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('apply.prep', price, '시작'))}</button>
    ${scShortHtml(short)}`, () => socialApplyGate(sch, proceed));
  const go = document.getElementById('sc-apply-go');
  if (go) go.addEventListener('click', () => {
    if (go.getAttribute('aria-disabled') === 'true') { scShortFocus(go); return; }   // 모자라다 — 요청 없이 「토큰 받는 법」으로
    scRun(go, async () => {
      const res = await scRpc('token_unlock', { p_key: 'apply.prep', p_ref: ref });
      if (!res.ok) {
        if (/no_tokens/.test(scErrCode(res))) { await scLoadWallet(); socialApplyGate(sch, proceed); return; }   // 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07)
        scErrShow('sc-aerr', scErrText(res));
        return;
      }
      scLoadWallet();
      proceed();
    }, '여는 중…');
  });
}
/* 탈퇴 — 커뮤니티에 남긴 것을 먼저 지운다(supabase-client.js authDeleteData 가 부른다). 꺼져 있으면 요청 없음. */
async function socialForget() {
  if (!scOn()) return;
  try {
    const res = await scRpc('social_forget_me');
    /* 행이 지워진 뒤에 사진을 지운다(그 전에는 서버가 쓰이는 사진을 못 지우게 막는다). 이용 정지 중이면 서버가 거절한다 — 그때는 사진도 남는다 */
    if (res.ok) await scDeleteMyFiles();
  } catch (e) { /* 표가 아직 없을 수 있다 */ }
}

/* ---------------- 쓰기 화면(#screen-cwrite · S7 · 2026-12 재설계 R3) ----------------
   글쓰기 · 글 고치기 · 모집 글 · 과팅 글 열기 · 「팀 구해요」 카드 — 시트 안 폼이 아니라 X 로 닫는 **전체 화면 한 틀**(S4 · D2 — 키보드 위 입력 · 시트 위 시트가 같이 풀린다).
   머리: X(닫기 — 쓰던 글은 이 기기 메모리에 남아 묻지 않는다 · D27) · 가운데 제목 · 오른쪽 「올리기」 — 다 채워야 켜진다(aria-disabled · 눌러도 요청 없이 빠진 칸으로 초점).
   칸 규칙은 칸의 data-* 로(scWriteField 가 짠다): data-req(꼭 · data-min 글자 이상) · data-count(80% 넘으면 「52/60」) ·
   data-contact="loose|strict"(칠 때 연락처면 그 칸 아래 「연락처는 적을 수 없어요」 + 올리기 잠금 — 🔴 서버와 같은 규칙만 SC_CONTACT_PUB · 늘 깔린 안내 줄은 지웠다) ·
   data-keep(쓰던 글 — 칩도 scChips keep). 값이 나가는 쓰기(과팅 글 열기 · 현상금)는 「올리기」가 바로 보내지 않고 값 확인 시트를 연다(S11 · scWriteConfirm).
   cfg: { key, title, go, busy?, keep?, body(), ready()?, cost()?, send() → { ok, res?, id? }, done(r) } */
function scWriteOpen(cfg, from) {
  if (!cfg) return;
  /* enter — 다른 안쪽 화면(지갑 전체 …)에 덮였다 돌아오면 다시 그리지 않으니(scNavBack) 놓았던 cfg 를 되잡는다 · 칸은 그대로(쓰던 글 · 칩) */
  scNav('cwrite', { key: 'write:' + cfg.key, draw: () => scDrawWrite(cfg), leave: () => { if (sc.write === cfg) sc.write = null; },
    enter: () => { sc.write = cfg; scWriteSync(); }, from });
}
function scDrawWrite(cfg) {
  sc.write = cfg;
  scPageHead('cwrite', cfg.title, '');
  const acts = document.getElementById('cwrite-acts'), body = document.getElementById('cwrite-body'), foot = document.getElementById('cwrite-foot');
  if (acts) acts.innerHTML = `<button type="button" class="sc-write-go" id="sc-write-go" data-sc="write-go" aria-disabled="true">${esc(cfg.go)}</button>`;
  if (body) body.innerHTML = `<p class="auth-err" id="cw-err" hidden></p>${cfg.body()}`;
  /* 아래 고정 도구 줄(cfg.foot — 게시판 글의 「공고」 · BD-09) — 키보드 바로 위에 선다(keyboard-fit.js · 전체 화면의 .sc-page-foot) · 없는 쓰기는 줄을 숨긴다 */
  if (foot) { const h = cfg.foot ? cfg.foot() : ''; foot.innerHTML = h; foot.hidden = !h; }
  scWriteSync();
}
/* 칸 하나 — 제목·본문은 이름표 없이 자리표시만(S7 — 이름은 낭독기에만) · 그 밖은 이름표 */
function scWriteField(o) {
  const v = o.value != null ? String(o.value) : (o.keep ? scDraft(o.keep) : '');
  /* 이름은 이름표 하나(aria-labelledby) — 라벨 안의 글자 수·연락처 줄까지 이름이 되면 「내용 연락처는 적을 수 없어요 48/60」으로 읽혔다(R3 검토) · 연락처 줄은 보일 때만 설명(scWriteSync) */
  const attrs = [`id="${o.id}"`, `aria-labelledby="${o.id}-l"`, `maxlength="${Number(o.max)}"`, 'autocomplete="off"', o.ph ? `placeholder="${esc(o.ph)}"` : '',
    o.req ? `data-req="1" data-min="${Number(o.min || 1)}"` : '', o.count ? 'data-count="1"' : '', o.contact ? `data-contact="${o.contact}"` : '',
    o.keep ? `data-keep="${esc(o.keep)}"` : '', o.inputmode ? `inputmode="${o.inputmode}"` : ''].filter(Boolean).join(' ');
  const input = o.rows ? `<textarea ${attrs} rows="${Number(o.rows)}">${esc(v)}</textarea>` : `<input type="text" ${attrs} value="${esc(v)}" />`;
  return `<label class="field sc-wfield${o.bare ? ' bare' : ''}"><span class="field-label${o.bare ? ' sr-only' : ''}" id="${o.id}-l">${esc(o.label)}</span>${input}
    <span class="sc-wfield-foot"><span class="sc-field-err" id="${o.id}-contact" hidden>${o.contact === 'strict' ? '연락처·링크는 적을 수 없어요' : '연락처는 적을 수 없어요'}</span><span class="sc-count" id="${o.id}-count" hidden></span></span>
    ${o.hint ? `<span class="field-hint">${esc(o.hint)}</span>` : ''}</label>`;
}
/* 쓰기 화면의 지금 문제 — 연락처가 든 칸 → 빈 꼭 칸 → 그 쓰기만의 조건(cfg.ready — 칸이나 true) · 없으면 null */
function scWriteProblem() {
  const body = document.getElementById('cwrite-body');
  if (!body || !sc.write) return true;
  const bad = body.querySelector('[data-contact-bad]');
  if (bad) return bad;
  const empty = [...body.querySelectorAll('[data-req]')].find((el) => String(el.value || '').trim().length < Number(el.dataset.min || 1));
  if (empty) return empty;
  return sc.write.ready ? (sc.write.ready() || null) : null;
}
/* 칠 때마다 — 글자 수(80% 넘을 때만) · 연락처 잠금 · 「올리기」 켜짐 */
function scWriteSync() {
  const body = document.getElementById('cwrite-body'), go = document.getElementById('sc-write-go');
  if (!body || !go) return;
  if (sc.write && typeof sc.write.sync === 'function') sc.write.sync();   // (재설계 R10) 그 쓰기만의 칸 맞추기(모집 글 — 고른 역할마다 −/+ · 고치기의 사람 든 역할)
  body.querySelectorAll('[data-count]').forEach((el) => {
    const c = document.getElementById(el.id + '-count'), max = Number(el.getAttribute('maxlength')) || 0, n = String(el.value || '').length;
    if (!c || !max) return;
    c.hidden = n < Math.ceil(max * 0.8);
    c.textContent = `${n}/${max}`;
    c.classList.toggle('full', n >= max);
  });
  body.querySelectorAll('[data-contact]').forEach((el) => {
    const bad = (SC_CONTACT_PUB[el.dataset.contact] || SC_CONTACT_PUB.loose).test(String(el.value || ''));
    el.toggleAttribute('data-contact-bad', bad);
    if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    const m = document.getElementById(el.id + '-contact');
    if (m) { m.hidden = !bad; if (bad) m.setAttribute('role', 'alert'); }
    if (bad && m) el.setAttribute('aria-describedby', m.id); else el.removeAttribute('aria-describedby');
  });
  if (go._scBusy) return;
  if (scWriteProblem()) go.setAttribute('aria-disabled', 'true'); else go.removeAttribute('aria-disabled');
}
/* 「올리기」 — 꺼져 있으면 요청 없이 빠진 칸으로 초점 · 값이 나가는 쓰기면 값 확인 시트 · 아니면 보낸다 */
function scWriteGo(b) {
  const cfg = sc.write;
  if (!cfg || b._scBusy) return;
  const bad = scWriteProblem();
  if (bad) { if (bad !== true && typeof bad.focus === 'function') bad.focus(); return; }
  const cost = cfg.cost ? cfg.cost() : null;
  if (cost && Number(cost.price) > 0) { scWriteConfirm(cfg, cost); return; }
  scRun(b, () => scWriteSend(cfg, false), cfg.busy || '올리는 중…');
}
/* 값 확인 시트(S11 · W08 ④ · W17) — 쓰기 화면 위에 뜬다(화면은 그대로 · 닫으면 쓰던 칸 그대로). 단추가 무엇이 나가는지 말한다(「무료 1번 쓰고 열기」 · 「토큰 5개 쓰고 올리기」) */
function scWriteConfirm(cfg, cost) {
  const short = scShortOf(cost.kind, cost.price);
  scSheet(`<div class="sc-sheet-head"><h3 class="sheet-title">${esc(cost.title)}</h3>${scNowTag(cost.kind)}</div>
    ${cost.target ? `<p class="sc-post-ref">${esc(cost.target)}</p>` : ''}
    <p class="auth-err" id="cw-cerr" hidden></p>
    <p class="sc-cost">${esc(scCostLine(cost.kind, cost.price, cost.tail))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-sc="write-commit"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel(cost.kind, cost.price, cost.verb, cost.zero))}</button>
    ${scShortHtml(short)}`, () => scWriteConfirm(cfg, cost));
}
/* 보낸다 — 되면 쓰던 글을 지우고 온 곳으로(scNavBack) 돌아가 그 목록의 새 줄을 보인다(cfg.done · S7 「올린 뒤」).
   안 되면: 값 확인 시트에서 토큰이 모자라다고 하면 그 시트를 모자람 꼴로(W07) · 그 밖은 시트를 내리고 머리줄 아래 한 줄(칸은 그대로) */
async function scWriteSend(cfg, inSheet) {
  scErrShow('cw-err', '');
  const r = await cfg.send();
  /* 🔴 그새 X 로 닫았어도 올라간 것은 올라간 것이다 — 쓰던 글을 지우고 알림·목록(done)은 그대로 한다(R3 검토 — 결과를 버리면 남은 쓰던 글로
     같은 글이 두 번 · 현상금 글이면 토큰도 두 번 나갔다). 화면 일(값 확인 시트 닫기 · 돌아가기 · 칸 위 오류 한 줄)은 쓰기 화면이 아직 떠 있을 때만 */
  const live = sc.write === cfg;
  if (!r || !r.ok) {
    if (!live) return;   // 못 올렸고 화면도 닫았다 — 쓰던 글이 남아 있으니 다시 열어 올리면 된다
    const res = (r && r.res) || {};
    if (inSheet && /no_tokens/.test(scErrCode(res))) { await scLoadWallet(); if (sc.write === cfg && cfg.cost) scWriteConfirm(cfg, cfg.cost()); return; }
    if (inSheet) closeSheet();
    if (/not_verified|reverify|need_nickname|need_adult/.test(scErrCode(res))) { scFail(res); return; }
    scErrShow('cw-err', (r && r.err) || scErrText(res), r && r.err ? r.field : null);   // (R11 검토 · WIG Fo8) send 가 걸린 칸(field)을 주면 그 칸으로 초점(과팅 프로필 학번)
    return;
  }
  if (cfg.keep) scDraftClear(cfg.keep);
  if (live) {
    if (inSheet) closeSheet();
    sc.write = null;
    scNavBack();
  }
  if (cfg.done) cfg.done(r);
}
/* 올린 뒤 그 줄 — 제목을 2초 강조색으로(내가 한 일의 답 · 움직임 없이 글자색만 · S7 · BD-10) */
function scFlash(el) {
  if (!el || !el.classList) return;
  el.classList.add('sc-new');
  setTimeout(() => { if (el.isConnected) el.classList.remove('sc-new'); }, 2000);
  /* 초점도 그 줄로(S14 — 한 일의 결과로 · 낭독기가 새 줄을 읽는다). 쓰기 알약으로 돌려 둔 초점은 「올렸어요」 알림이 뜨는 동안
     알약이 숨어(visibility) 저절로 풀린다 — 그대로 두면 초점이 문서 맨 앞으로 떨어진다 */
  if (!el.matches('button, a[href], input, textarea, select, [tabindex]')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

/* ---------------- 새 소식(S12 · 2026-12 재설계 R3) ----------------
   세 종류만: ① 안 읽은 말(머리줄 대화 숫자 — scLoadRooms) ② 답할 것(받은 지원·영입 제안 · 과팅 초대·내 글에 온 신청 — 「내 ○○ n」의 n · 답해야 사라진다)
   ③ 내 것의 새 결과(내 글의 새 댓글 · 보낸 신청의 결과(합류·거절·무응답) · 과팅 자리 결과·성사 · 들어온 토큰).
   자리: ②③ 은 그 분야 탭 글자 옆 점 · 아래 탭 「커뮤니티」 점은 ①②③ 중 하나라도(scDrawDots) · ③ 은 커뮤니티를 열 때 알림 하나(가장 중요한 것 + 「보기」 · 여럿이면 「새 소식 n개 더」 · 같은 소식은 한 번).
   🔴 부팅 때 요청 0건 — 커뮤니티를 한 번 연 뒤 · 보일 때만(30초 틱에서 대화는 매번, 나머지는 두 틱마다 = 60초 · 장부는 커뮤니티를 열 때만).
   🔴 본 것 장부는 이 기기에(sc-seen:<계정> — 글 번호·댓글 수·신청 번호·상태·장부 번호만 · try/catch) · 처음 켠 기기는 점 0(지금 것을 본 것으로).
   사라짐: 그 글을 열면 그 글 · 「내 글」·「내 모집」·「내 과팅」을 열면 그 분야의 ③ · ② 는 답해야. 내가 한 일(신청 · 거두기 · 내 글에 댓글 …)은 새 소식이 아니다(scNewsRebase) */
function scSeenLoad() {
  if (sc.seen) return sc.seen;
  let o = null;
  try { const raw = scStoreGet('sc-seen'); o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
  sc.seen = o && o.v === 1 ? o : { v: 1, cm: {}, tm: {}, gt: {}, led: 0, fresh: true };
  if (!sc.seen.fl || typeof sc.seen.fl !== 'object') sc.seen.fl = {};   // 따라가는 글의 본 댓글 수(BD-17 · R9a — 옛 장부에는 없다)
  return sc.seen;
}
function scSeenSave() { if (sc.seen) { const o = Object.assign({}, sc.seen); delete o.fresh; scStoreSet('sc-seen', JSON.stringify(o)); } }
function scNewsState() { if (!sc.news) sc.news = { cmMine: null, cmFollow: null, tick: 0, toasted: {}, rebase: {}, opened: false }; return sc.news; }
/* 따라가는 글(BD-17) — 이 기기에 적은 번호들(social-community.js cmFollows · 내 글은 cmUnfollows 로 끈 것만 빼고 늘 켜짐) */
function scFollowIds() { return typeof cmFollows === 'function' ? cmFollows() : []; }
function scUnfollowIds() { return typeof cmUnfollows === 'function' ? cmUnfollows() : []; }
/* 종을 켜고 껐다(cmFollowToggle) — 켜면 지금 댓글 수를 본 것으로(켜자마자 점이 뜨지 않게) · 끄면 그 글의 장부를 지우고 점을 다시 */
function scNewsFollowed(p, on) {
  if (!p) return;
  const seen = scSeenLoad(), n = scNewsState(), id = Number(p.id);
  /* 아는 가장 큰 댓글 수(글 사본 · 새 소식이 받아 온 수) — 켜는 순간까지의 댓글은 본 것으로 */
  const known = (list) => Math.max(Number(p.comment_count) || 0, ...((list || []).filter((x) => Number(x.id) === id).map((x) => Number(x.comment_count) || 0)));
  if (!p.mine) {
    if (on) seen.fl[id] = known(n.cmFollow); else delete seen.fl[id];
    if (on && !(n.cmFollow || []).some((x) => Number(x.id) === id)) n.cmFollow = [...(n.cmFollow || []), { id, comment_count: Number(p.comment_count) || 0 }];
    if (!on) n.cmFollow = (n.cmFollow || []).filter((x) => Number(x.id) !== id);
  } else if (on) seen.cm[id] = known(n.cmMine);   // 내 글의 종을 다시 켰다 — 꺼 둔 사이의 댓글은 새 소식으로 세지 않는다
  scSeenSave();
  scDrawDots();
}
/* 과팅 글 하나의 '나에게 보이는 상태' — 글 상태 / 내 자리 상태 */
function scGtSig(p) { return `${p.status || ''}/${p.my_status || ''}`; }
/* 처음 보는 번호는 지금 것을 본 것으로 적는다(점이 한꺼번에 뜨지 않게) · rebase 면 전부 지금 것으로(내가 방금 한 일) */
function scNewsBaseline() {
  const seen = scSeenLoad(), n = scNewsState();
  const all = !!seen.fresh;
  (n.cmMine || []).forEach((p) => { if (all || n.rebase.cm || seen.cm[p.id] == null) seen.cm[p.id] = Number(p.comment_count) || 0; });
  (n.cmFollow || []).forEach((p) => { if (all || n.rebase.fl || seen.fl[p.id] == null) seen.fl[p.id] = Number(p.comment_count) || 0; });
  (typeof tm !== 'undefined' && tm.offers || []).forEach((o) => { if (o && !o.incoming && (all || n.rebase.tm || seen.tm[o.id] == null)) seen.tm[o.id] = o.status; });
  (typeof gt !== 'undefined' && gt.mine || []).forEach((p) => { if (p && (all || n.rebase.gt || seen.gt[p.id] == null)) seen.gt[p.id] = scGtSig(p); });
  n.rebase = {};
  delete seen.fresh;
  scSeenSave();
}
/* 내가 방금 한 일 — 다음에 받아 온 그 분야의 상태를 본 것으로(새 소식으로 세지 않는다) */
function scNewsRebase(kind) { scNewsState().rebase[kind] = true; }
/* 분야 목록(신청 · 내 과팅)을 새로 받았다 — 처음 보는 번호·내가 한 일을 본 것으로 적고 점을 다시(새 소식 확인을 기다리지 않는다) */
function scNewsAfterLoad() { if (sc.news && sc.me) { scNewsBaseline(); scDrawDots(); } }
/* ③ 새 결과 — [{ key, kind, text, go }] (중요한 차례) */
function scNewsItems() {
  const seen = scSeenLoad(), n = scNewsState(), out = [];
  (typeof tm !== 'undefined' && tm.offers || []).forEach((o) => {
    const was = o && !o.incoming ? seen.tm[o.id] : null;
    /* 글이 닫혀 끝난 내 지원(cancelled + ended_by post — 팀장이 마감했거나 정원이 찼다 · 0014) — 내가 거둔 것(sender)과 갈라 알린다(R5 검토 · RC-06 「waiting → 다른 상태」).
       지원(apply)만 — 내가 보낸 영입 제안이 글 마감으로 끝난 것은 늘 내가 한 일이다(글을 닫거나 정원을 채우는 것은 글쓴이뿐) */
    const postEnd = !!o && o.kind === 'apply' && o.status === 'cancelled' && o.ended_by === 'post';
    if (was !== 'waiting' || !(['accepted', 'declined', 'expired'].includes(o.status) || postEnd)) return;
    const t = String(o.post_title || '').slice(0, 24);
    /* (재설계 R5 · RC-06 · S13) 받아들여졌으면 알림의 단추가 그 팀 방으로(「팀 방」) · 거절·무응답·글 마감이면 「내 모집」의 「내 지원」으로.
       🔴 돈 말은 붙이지 않는다 — 돌아온 토큰은 장부 소식(「맡긴 토큰 n개가 돌아왔어요」)이 말하고, 값 0 글·지난 주 무료 횟수는 돌아온 것이 없다(R5 검토) */
    out.push(o.status === 'accepted' ? { key: `tm:${o.id}:${o.status}`, kind: 'team', go: `team-room:${Number(o.post_id)}`, label: '팀 방', text: `「${t}」 팀에 합류했어요` }
      : { key: `tm:${o.id}:${o.status}`, kind: 'team', go: 'team-mine:apply', label: '내 지원',
        text: o.status === 'declined' ? `「${t}」 신청이 거절됐어요` : postEnd ? `「${t}」 모집이 마감됐어요` : `「${t}」 신청은 답이 없어 끝났어요` });
  });
  (typeof gt !== 'undefined' && gt.mine || []).forEach((p) => {
    const was = p ? seen.gt[p.id] : null;
    if (was == null || was === scGtSig(p)) return;
    const [ws, wm] = String(was).split('/');
    /* (재설계 R7 · GT-05 · S13) 성사면 알림의 단추가 그 대화방으로(「대화방」 — 방 번호를 모르면 「내 과팅」) · 자리 결과는 그 과팅 글 화면으로.
       🔴 돈 말은 붙이지 않는다 — 돌아온 토큰은 장부 소식이 말한다(R5 검토 ④) */
    if (p.status === 'matched' && ws !== 'matched') out.push({ key: `gt:${p.id}:m`, kind: 'gating', go: p.room_id ? `gating-room:${Number(p.room_id)}` : 'gating-mine', label: p.room_id ? '대화방' : '', text: '과팅이 성사됐어요' });
    else if (wm === 'applied' && p.my_status === 'joined') out.push({ key: `gt:${p.id}:j`, kind: 'gating', go: `gating-post:${Number(p.id)}`, text: '과팅 자리에 앉았어요' });
    else if (wm === 'applied' && p.my_status === 'declined') out.push({ key: `gt:${p.id}:d`, kind: 'gating', go: `gating-post:${Number(p.id)}`, text: '과팅 신청이 거절됐어요' });
  });
  /* 내 글의 새 댓글(BD-06) — 종을 끈 내 글은 빼고(BD-17 · 내 글은 처음부터 켜짐) · 따라가는 남의 글의 새 댓글(BD-17 — 「따라가는 글」 보기로) */
  const off = scUnfollowIds();
  const mine = (n.cmMine || []).filter((p) => !off.includes(Number(p.id)));
  const cmNew = mine.reduce((k, p) => k + Math.max(0, (Number(p.comment_count) || 0) - (seen.cm[p.id] != null ? Number(seen.cm[p.id]) : Number(p.comment_count) || 0)), 0);
  if (cmNew > 0) out.push({ key: `cm:${mine.map((p) => p.id + '.' + p.comment_count).join(',')}`, kind: 'board', go: 'board-mine', text: `내 글에 새 댓글 ${scN(cmNew)}개` });
  const on = scFollowIds();
  const fl = (n.cmFollow || []).filter((p) => on.includes(Number(p.id)));
  const flNew = fl.reduce((k, p) => k + Math.max(0, (Number(p.comment_count) || 0) - (seen.fl[p.id] != null ? Number(seen.fl[p.id]) : Number(p.comment_count) || 0)), 0);
  if (flNew > 0) out.push({ key: `fl:${fl.map((p) => p.id + '.' + p.comment_count).join(',')}`, kind: 'board', go: 'board-follow', text: `따라가는 글에 새 댓글 ${scN(flNew)}개` });
  return out;
}
/* 분야별 점의 수 — ② 답할 것 + ③ 새 결과 · 커뮤니티를 열기 전(받은 것이 없을 때)은 0 */
function scNewsCounts() {
  const zero = { board: 0, team: 0, gating: 0 };
  if (!sc.news || !sc.me) return zero;
  const items = scNewsItems();
  const of = (k) => items.filter((x) => x.kind === k).length;
  return {
    board: of('board'),
    team: (typeof tmToAnswer === 'function' ? tmToAnswer() : 0) + of('team'),
    gating: (typeof gtToAnswer === 'function' && typeof gt !== 'undefined' ? gtToAnswer(gt.mine) : 0) + of('gating'),
  };
}
/* 받아 온다 — o.open(커뮤니티를 열 때)이면 장부도 한 번 보고, 다 받은 뒤 알림 하나 */
async function scNewsCheck(o) {
  const opts = o || {};
  if (!scOn() || !sc.me) return;
  const n = scNewsState();
  scSeenLoad();
  const follow = scFollowIds();
  const jobs = [
    scList('cm_posts_v', 'select=id,comment_count&mine=is.true&status=eq.open&order=id.desc&limit=100').then((res) => { if (res.ok && Array.isArray(res.json)) n.cmMine = res.json; }),
    /* 따라가는 남의 글(BD-17) — 켠 글이 있을 때만 · 번호 여럿으로 한 번(50개까지) · 지워졌거나 내려간 글은 창이 안 준다 */
    follow.length ? scList('cm_posts_v', `select=id,comment_count&id=in.(${follow.slice(-50).join(',')})&status=eq.open`).then((res) => { if (res.ok && Array.isArray(res.json)) n.cmFollow = res.json; }) : (n.cmFollow = [], null),
    typeof tmLoadOffers === 'function' ? tmLoadOffers({ quiet: true }).then(() => { if (typeof tmSlotCount === 'function') tmSlotCount(); }) : null,
    /* 과팅 — 성인 확인 · 과팅 프로필을 마친 학생만 묻는다(GT-05 — 프로필이 없으면 과팅 표 0건 · 있는지는 gtHasProfile 한 곳 · 모르면 묻는다) */
    sc.me.adult && typeof gtLoadMine === 'function' && (typeof gtHasProfile !== 'function' || gtHasProfile() !== false) ? gtLoadMine({ quiet: true }).then(() => { if (typeof gtSlotCount === 'function') gtSlotCount(); }) : null,
  ];
  let led = null, claims = null;
  const seenLed = Number(sc.seen.led) || 0, seenCl = sc.seen.cl;
  if (opts.open && !n.opened) {
    n.opened = true;
    /* 장부 — 본 번호가 없으면(처음 켠 기기) 맨 끝 번호만 적고 알리지 않는다 · 있으면 그 뒤의 줄(ref — 심사로 들어온 줄을 그 심사 소식에 합친다 · W06) */
    jobs.push(scList('token_ledger', seenLed ? `select=id,d_paid,d_free,reason,ref,created_at&id=gt.${seenLed}&order=id.asc&limit=30` : 'select=id&order=id.desc&limit=1')
      .then((res) => { if (res.ok && Array.isArray(res.json)) led = res.json; }));
    /* (재설계 R9b · W06) 심사 결과 — 이 기기가 마지막으로 본 확인 때(sc.seen.cl · 서버가 준 글자 그대로 — 마이크로초까지 견준다) 뒤에 확인된 인증·제보.
       처음이면(장부에 없음) 맨 끝 확인 때만 적고 알리지 않는다 · 확인된 것이 하나도 없던 기기는 '0'(그 뒤 첫 확인부터 알린다) */
    jobs.push(scList('earn_claims', seenCl == null ? 'select=reviewed_at&reviewed_at=not.is.null&order=reviewed_at.desc&limit=1'
      : `select=id,kind,status,tokens,reviewed_at&status=in.(approved,rejected)${seenCl === '0' ? '&reviewed_at=not.is.null' : `&reviewed_at=gt.${encodeURIComponent(seenCl)}`}&order=reviewed_at.asc&limit=20`)
      .then((res) => { if (res.ok && Array.isArray(res.json)) claims = res.json; }));
  }
  const first = !!sc.seen.fresh;
  await Promise.all(jobs.filter(Boolean));
  if (!sc.me) return;
  const items = first ? [] : scNewsItems();
  const cls = [];
  if (claims) {
    if (seenCl == null) sc.seen.cl = claims[0] && claims[0].reviewed_at ? String(claims[0].reviewed_at) : '0';
    else {
      const done = claims.filter((c) => c && c.reviewed_at && (c.status === 'approved' || c.status === 'rejected'));
      if (!first) cls.push(...done);
      if (done.length) sc.seen.cl = String(done[done.length - 1].reviewed_at);   // 확인 때 차례로 받았다 — 끝이 가장 늦다
    }
  }
  /* (R9 검토 ㉒) 내가 거두거나 물려 돌아온 줄(scLedOwn 이 seen.own 에 적었다 — 그때 알림이 이미 말했다)은 빼고 · 남이 돌려준 줄은 그대로 소식 */
  const own = Array.isArray(sc.seen.own) ? sc.seen.own.map(Number) : [];
  let ins = led && led.length && !first && seenLed ? led.filter((r) => (Number(r.d_paid) || 0) + (Number(r.d_free) || 0) > 0 && !own.includes(Number(r.id))) : [];
  /* 심사로 들어온 토큰(장부 ref 'claim:<번호>')은 그 심사 소식에 붙인다 — 「합격 인증이 확인됐어요 · 토큰 20개가 들어왔어요」(같은 일을 두 소식으로 세지 않는다) */
  cls.forEach((c) => {
    const credit = ins.filter((r) => String(r.ref || '') === `claim:${Number(c.id)}`);
    ins = ins.filter((r) => !credit.includes(r));
    items.push(scNewsClaim(c, credit.reduce((k, r) => k + (Number(r.d_paid) || 0) + (Number(r.d_free) || 0), 0)));
  });
  if (ins.length) items.push(scNewsTokens(ins));
  if (led && led.length) sc.seen.led = Math.max(seenLed, ...led.map((r) => Number(r.id) || 0));
  if (Array.isArray(sc.seen.own)) { sc.seen.own = sc.seen.own.filter((id) => Number(id) > Number(sc.seen.led)); if (!sc.seen.own.length) delete sc.seen.own; }   // 본 번호 안쪽은 이제 다 본 것
  scNewsBaseline();   // 처음 보는 번호는 본 것으로 · 장부 번호 · 심사 때도 같이 적는다
  scDrawDots();
  if (opts.open) scNewsToast(items);
}
/* 들어온 토큰 — 한 줄이면 「토큰 10개가 들어왔어요 · 베스트 글」 · 맡긴 것이 돌아왔으면 「맡긴 토큰 3개가 돌아왔어요 · 팀 지원」 · 여럿이면 합쳐서 「토큰 13개가 들어왔어요」(W10) ·
   단추 「내역」 → 지갑 전체의 받음 칩(W04) · 알릴 때 머리줄 토큰 알약이 한 번 톡(위로 — bump) */
function scNewsTokens(ins) {
  const sum = ins.reduce((k, r) => k + (Number(r.d_paid) || 0) + (Number(r.d_free) || 0), 0);
  const earnLabel = Object.fromEntries(((sc.wallet && sc.wallet.earn) || []).map((e) => ['earn:' + e.key, e.label]));
  const one = ins.length === 1 ? ins[0] : null;
  const back = one && /^release:/.test(String(one.reason || ''));
  const label = !one ? '' : back ? (SC_HOLD_LABEL[String(one.reason).split(':')[1]] || '') : (SC_LEDGER_LABEL[one.reason] || earnLabel[one.reason] || '');
  const text = `${back ? `맡긴 토큰 ${scN(sum)}개가 돌아왔어요` : `토큰 ${scN(sum)}개가 들어왔어요`}${label ? ' · ' + label : ''}`;
  return { key: 'led:' + ins.map((r) => r.id).join(','), kind: 'wallet', go: 'wallet', text, bump: true };
}
/* 받침에 맞는 「이/가」(낱말 끝 글자가 받침이 있으면 「이」) */
function scJosa(w) { const c = String(w || '').trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '이' : '가'; }
/* 심사 결과 소식(W06) — 「합격 인증이 확인됐어요」(심사로 토큰이 들어왔으면 「 · 토큰 20개가 들어왔어요」) · 「새 공고·게시판 제보가 반려되었어요」 · 단추 「보기」 → 올린 인증·제보 시트.
   🔴 반려는 「반려되었어요」로 쓴다 — 「됐어요」는 앱 알림이 '된 일'(초록 ✓)로 그린다(app.js toastTone) · 안 된 일에 ✓ 를 붙이지 않는다 */
function scNewsClaim(c, credit) {
  const label = SC_CLAIM_LABEL[c.kind] || '인증·제보';
  const ok = c.status === 'approved';
  return { key: `cl:${Number(c.id)}:${c.status}`, kind: 'wallet', go: 'claims', label: '보기', bump: credit > 0,
    text: `${label}${scJosa(label)} ${ok ? '확인됐어요' : '반려되었어요'}${ok && credit > 0 ? ` · 토큰 ${scN(credit)}개가 들어왔어요` : ''}` };
}
/* 커뮤니티를 열 때 알림 하나 — 가장 중요한 것 + 「보기」(여럿이면 「새 소식 n개 더」) · 이 세션에 이미 알린 것은 다시 안 알린다 ·
   토큰이 들어온 소식이 있으면 머리줄 알약이 한 번 톡(위로 — 내 지갑이 늘었다는 답 · W10) */
function scNewsToast(items) {
  const n = scNewsState();
  const fresh = (items || []).filter((x) => !n.toasted[x.key]);
  if (!fresh.length) return;
  fresh.forEach((x) => { n.toasted[x.key] = true; });
  const top = fresh[0];
  toast(fresh.length > 1 ? `${top.text} · 새 소식 ${fresh.length - 1}개 더` : top.text, { label: top.label || (top.go === 'wallet' ? '내역' : '보기'), run: () => scNewsGo(top.go) });
  if (fresh.some((x) => x.bump)) scBump(document.getElementById('sc-purse'), 'up');
}
function scNewsGo(go) {
  const g = String(go || '');
  /* 합류한 팀의 방(RC-06) — 그 모집 글의 방을 연다(방 목록에 없으면 그 모집 글 화면 — 「팀 방 열기」가 방을 안다) */
  if (/^team-room:\d+$/.test(g) && typeof tmRoomOf === 'function') { tmRoomOf(Number(g.split(':')[1]), 0, null); return; }
  if (/^team-mine(:|$)/.test(g) && typeof tmMineOpen === 'function') { if (currentScreen !== 'community') scGoTab('team'); tmMineOpen(null, g.split(':')[1]); }
  else if (go === 'gating-mine' && typeof gtMineOpen === 'function') { if (currentScreen !== 'community') scGoTab('gating'); gtMineOpen(null); }
  /* (재설계 R7 · GT-05) 성사된 과팅의 방 · 자리 결과가 난 과팅 글 화면 */
  else if (/^gating-room:\d+$/.test(g)) scOpenRoom(Number(g.split(':')[1]), null);
  else if (/^gating-post:\d+$/.test(g) && typeof gtOpenPost === 'function') { if (currentScreen !== 'community') scGoTab('gating'); gtOpenPost(Number(g.split(':')[1]), null); }
  else if ((go === 'board-mine' || go === 'board-follow') && typeof cmPick === 'function') { cm.find = null; cm.pick = go === 'board-mine' ? 'mine' : 'follow'; cm.posts = null; scGoTab('board'); }   // 내 글 · 따라가는 글(BD-17)
  else if (go === 'wallet') scWalletOpen(null, { led: 'in' });   // (W10 · W04) 들어온 토큰 → 지갑 전체의 받음 칩(다 받으면 초점은 내역 머리)
  else if (go === 'claims') scClaimsOpen(null);                   // (W06) 심사 결과 → 올린 인증·제보
}
/* 그 분야의 ③ 을 봤다 — 「내 글」·「내 모집」·「내 과팅」을 열었을 때(지금 상태를 본 것으로) */
function scNewsSeen(kind) {
  const seen = scSeenLoad(), n = scNewsState();
  if (kind === 'cm') (n.cmMine || []).forEach((p) => { seen.cm[p.id] = Number(p.comment_count) || 0; });
  if (kind === 'tm') (typeof tm !== 'undefined' && tm.offers || []).forEach((o) => { if (o && !o.incoming) seen.tm[o.id] = o.status; });
  if (kind === 'gt') (typeof gt !== 'undefined' && gt.mine || []).forEach((p) => { if (p) seen.gt[p.id] = scGtSig(p); });
  scSeenSave();
  scDrawDots();
}
/* 내 글·따라가는 글 하나를 봤다(열었거나 내가 댓글을 달았다) — 그 글의 지금 댓글 수를 본 것으로(BD-06 · BD-17) */
function scNewsSeenPost(p) {
  if (!p) return;
  const followed = !p.mine && scFollowIds().includes(Number(p.id));
  if (!p.mine && !followed) return;
  const seen = scSeenLoad(), n = scNewsState();
  if (p.mine) {
    seen.cm[p.id] = Number(p.comment_count) || 0;
    (n.cmMine || []).forEach((x) => { if (x.id === p.id) x.comment_count = p.comment_count; });
  } else {
    seen.fl[p.id] = Number(p.comment_count) || 0;
    (n.cmFollow || []).forEach((x) => { if (Number(x.id) === Number(p.id)) x.comment_count = p.comment_count; });
  }
  scSeenSave();
  scDrawDots();
}

/* ---------------- 배선 — 앱 전체에 한 번 ---------------- */
function scClick(b) {
  const k = b.dataset.sc;
  if (k === 'login') openAuthSheet('in');
  else if (k === 'verify') scVerifyOpen();
  else if (k === 'edit-me') scProfileOpen(scFromWallet(b));
  else if (k === 'tab') {
    if (!SC_TABS.some(([t]) => t === b.dataset.v)) return;
    sc.tab = b.dataset.v;
    scSaveTab();   // 이 기기에 기억(S2) — 다음에 커뮤니티를 열면 이 탭
    document.querySelectorAll('.sc-tabs .sc-tab').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-selected', String(c === b)); c.tabIndex = c === b ? 0 : -1; });
    const pane = $('#sc-pane');
    if (pane) pane.setAttribute('aria-labelledby', 'sc-tab-' + sc.tab);
    scDrawTodo();
    scRenderTab();
  }
  /* 머리줄 — 토큰 알약은 탭을 바꾸지 않고 지갑 시트(W11) · 대화 단추는 대화 목록 화면(누른 단추를 넘겨 ‹ 로 돌아오면 초점이 그리로) */
  else if (k === 'purse') scWalletSheet();
  else if (k === 'rooms') scRoomsOpen(b);
  else if (k === 'wallet-all') scWalletOpen(b);
  else if (k === 'wallet-retry') scWalletSheet(sc.back);
  else if (k === 'earn') { const g = SC_EARN_GO[b.dataset.key]; if (g && g.go) g.go(scFromWallet(b), b); }
  /* 지갑(재설계 R8) — 잔액 카드의 알약 둘(맡긴 토큰 W02 · 확인 중 W06 — 지갑 시트에서 눌렀으면 「돌아가기」가 지갑 시트로) · 맡긴 줄 → 그 글 · 거두기·물리기(두 번) ·
     내역 줄 → 그 자리(scLedgerGo 한 곳) · 「충전」(결제가 켜졌을 때만 — 지갑 전체의 「충전」 묶음으로) */
  else if (k === 'holds-open') scHoldsOpen(scFromWallet(b));
  else if (k === 'holds-retry') scHoldsOpen(sc.back);
  else if (k === 'hold-go') scHoldGo(b);
  else if (k === 'hold-act') scHoldAct(b);
  else if (k === 'claims-open') scClaimsOpen(scFromWallet(b));
  else if (k === 'claims-retry') scClaimsOpen(sc.back);
  else if (k === 'led-go') scLedgerGo(b.dataset.led, b);
  else if (k === 'wallet-pay') scChargeOpen(scFromWallet(b));   // (W14) 「충전」 — 충전 시트(지갑 시트에서 눌렀으면 「돌아가기」가 지갑 시트로 · 지갑 전체에서면 화면 위 시트)
  /* (재설계 R9b · W04) 지갑 전체의 내역 — 칩 「전체 · 받음 · 씀」 · 「더 보기」 · 빈 꼴의 「토큰 받는 법」(같은 화면의 받는 법 묶음으로) */
  else if (k === 'led-pick') scLedPick(b.dataset.v);
  else if (k === 'led-more') scRun(b, () => scLedLoad(true), '불러오는 중…');
  else if (k === 'led-earn') { const h = document.getElementById('cwallet-earn-h'); if (h) { h.scrollIntoView({ block: 'start' }); scFocusHead(h); } }
  else if (k === 'pick') {
    const g = document.getElementById(b.dataset.group);
    if (g) g.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-pressed', String(c === b)); });
    if (g && g.dataset.keepChip) { if (!sc.drafts) sc.drafts = {}; sc.drafts[g.dataset.keepChip] = String(b.dataset.v); }   // 고른 칩도 쓰던 글처럼 기억(S7 · RC-07)
    if (b.dataset.group === 'sc-vmode') { sc.verify.mode = b.dataset.v; sc.verify.err = ''; scVerifyOpen(); }
    if (b.dataset.group === 'sc-rreason') {
      /* 까닭을 고르면 「신고 보내기」가 켜지고 그 밑에 뜻 한 줄(S8 · SC_REPORT_HINT) */
      const box = b.closest('.sc-sheet') || document;
      const send = box.querySelector('[data-sc="report-send"]');
      if (send) send.removeAttribute('aria-disabled');
      const hint = box.querySelector('#sc-rhint');
      if (hint) { hint.textContent = SC_REPORT_HINT[b.dataset.v] || ''; hint.hidden = !hint.textContent; }
    }
    if (b.closest('#cwrite-body')) scWriteSync();
  }
  else if (k === 'multi') {
    /* 고를 수 있는 수가 정해진 묶음(data-max — 모집 글 역할 6개 · RC-07) — 넘치는 칩은 켜지지 않는다 · 묶음 옆 줄이 보이고 낭독기가 읽는다 · 하나 끄면 줄이 숨는다 */
    const box = b.closest('.chip-group');
    const max = box ? Number(box.dataset.max) || 0 : 0;
    const note = max && box.id ? document.getElementById(box.id + '-max') : null;
    if (max && !b.classList.contains('active') && box.querySelectorAll('.chip.active').length >= max) {
      if (note) { note.hidden = false; scSay(note.textContent); }
      return;
    }
    b.setAttribute('aria-pressed', String(b.classList.toggle('active')));
    if (note && box.querySelectorAll('.chip.active').length < max) note.hidden = true;
    const g = b.closest('[data-keep-chip]');
    if (g) { if (!sc.drafts) sc.drafts = {}; sc.drafts[g.dataset.keepChip] = Array.from(g.querySelectorAll('.chip.active')).map((c) => c.dataset.v).join('|'); }
    if (b.closest('#cwrite-body')) scWriteSync();
  }
  else if (k === 'mail-send') scRun(b, scMailSend, '보내는 중…');
  else if (k === 'mail-check') scRun(b, scMailCheck, '확인하는 중…');
  else if (k === 'mail-resend') scRun(b, scMailSend, '보내는 중…');   // 번호 기한(10분)이 지났다 — 같은 주소로 다시(GT-06)
  else if (k === 'mail-reset') { sc.verify = { mode: 'mail', sent: '', err: '' }; scVerifyOpen(); }
  else if (k === 'doc-send') scRun(b, scDocSend, '올리는 중…');
  else if (k === 'profile-save') {
    /* 닉네임을 바꾸면 토큰이 나간다 — 모자라면 요청 없이 「토큰 받는 법」으로 · 아니면 두 번 눌러야 나간다(W08 ② · S10) */
    if (b.getAttribute('aria-disabled') === 'true') { scShortFocus(b); return; }
    const p = scNickCharge();
    if (p && !scArm(b, `한 번 더 누르면 토큰 ${p}개를 써요`)) return;
    scRun(b, scProfileSave, '저장하는 중…');
  }
  else if (k === 'adult') scAdultOpen();
  else if (k === 'idv-go') { /* 링크(<a href>)가 스스로 간다 */ }
  /* (W14) 충전 시트 — 꾸러미 고르기 · 결제(고르기 전에는 꺼진 꼴 — 요청 없이 보이는 까닭 줄 + 첫 꾸러미로 초점 · R5 검토 ②) */
  else if (k === 'pack-pick') scPackPick(b);
  else if (k === 'pack-buy') {
    if (b.getAttribute('aria-disabled') === 'true' || !b.dataset.key) {
      const need = document.getElementById('sc-pack-need'), first = document.querySelector('#sc-packs .sc-pack');
      if (need) { need.hidden = false; scSay(need.textContent); }
      if (first) first.focus({ preventScroll: true });
      return;
    }
    if (sc.me && !sc.me.adult) scAdultOpen('wallet'); else scRun(b, () => scBuyPack(b.dataset.key));
  }
  else if (k === 'claim-open') { if (!scVerified()) scVerifyOpen(); else scClaimOpen(); }
  else if (k === 'claim-send') scRun(b, scClaimSend, '올리는 중…');
  /* (재설계 R10 · W09) 친구 초대 — 링크 보내기 · 받은 코드 넣기 · 다시 불러오기 */
  else if (k === 'invite-share') scInviteShare(b.dataset.code || '');
  else if (k === 'invite-enter') scInviteEnterOpen();
  else if (k === 'invite-use') scRun(b, scInviteUse, '넣는 중…');
  else if (k === 'invite-retry') scInviteCodeOpen(sc.back);
  /* (W13) 산 것 — 「환불 요청」(두 번 · 결제가 켜졌을 때만 보인다) */
  else if (k === 'refund-req') { if (scArm(b, '한 번 더 누르면 환불을 요청해요')) scRun(b, () => scRefundRequest(b.dataset.id)); }
  else if (k === 'report') scReportOpen(b.dataset.type, b.dataset.id);
  else if (k === 'report-send') { if (b.getAttribute('aria-disabled') === 'true' || !scPicked('sc-rreason')) scReportAsk(); else scRun(b, () => scReportSend(b.dataset.type, b.dataset.id, b.dataset.block === undefined ? undefined : (b.dataset.block || null)), '보내는 중…'); }
  else if (k === 'block') { if (scArm(b, '한 번 더 누르면 차단해요')) scRun(b, () => scBlock(b.dataset.type, b.dataset.id)); }
  else if (k === 'back') scBack();
  else if (k === 'blocks-open') scBlocksOpen(undefined, scFromWallet(b));
  else if (k === 'unblock') {
    const seq = Number((b.closest('.sc-rows') || { dataset: {} }).dataset.seq);
    /* 못 풀었으면 말한다(전에는 아무 일도 없었다 — R0 기준선 6절) */
    scRun(b, () => scRpc('block_remove', { p_id: Number(b.dataset.id) }).then((res) => { if (!res.ok) { toast(scErrText(res)); return; } scBlocksOpen(seq); }));
  }
  /* 대화(재설계 R6) — 방 줄(누른 줄을 넘긴다 — ‹ 로 돌아오면 초점이 그리로) · 방 메뉴 ⋮ · 참여자 「차단」(두 번) · 나가기(두 번 · 첫 누름에 결과 한 줄) ·
     이전 말 · 새 말 알약 · 원래 글 띠 · 말 메뉴의 「복사」(「신고」는 위 report 길 그대로) */
  else if (k === 'room') scOpenRoom(b.dataset.room, b);
  else if (k === 'rooms-pick') scRoomsPick(b.dataset.v);   // (CH-11) 대화 목록 걸러 보기 칩 · 빈 꼴의 「전체 보기」
  else if (k === 'room-menu') scRoomMenu();
  else if (k === 'room-block') { if (scArm(b, '한 번 더 누르면 차단해요')) scRun(b, () => scRoomBlock(Number(b.dataset.no), b.dataset.from === 'bar' ? '#croom-first-state' : '')); }
  /* (재설계 R9a) 말 고르기 신고(CH-14 — 방 메뉴 · 첫 방 막대) · 「다음 n」 · ✕ · 첫 방 막대의 「만나기 전에 확인할 것 ⌄」 · ✕(CH-15) */
  else if (k === 'room-report') scPickStart();
  else if (k === 'pick-next') scPickNext();
  else if (k === 'pick-off') scPickEnd(sc.room, '#croom-acts [data-sc="room-menu"]');
  else if (k === 'room-safe') scFirstSafe();
  else if (k === 'room-bar-off') scFirstOff();
  else if (k === 'room-leave') { if (scArm(b, '한 번 더 누르면 나가요')) scRun(b, () => scLeave(b.dataset.room)); else scLeaveNote(b); }
  else if (k === 'room-older') scRun(b, scLoadOlder);
  else if (k === 'room-end') scRoomEndPress();
  else if (k === 'room-origin') scRoomOriginGo(b);
  else if (k === 'msg-copy') scMsgCopy(Number(b.dataset.id));
  /* (재설계 R10) 내 말 지우기(두 번 · CH-13) · 방 알림 끄기(CH-10) · 팀에서 나가기(두 번 · RC-13) · 약속(CH-09 — 칩 · ＋ · 카드 「보기」 · 바꾸기 · 지우기(두 번) · 정하기) */
  else if (k === 'msg-del') { if (scArm(b, '한 번 더 누르면 모두에게서 지워요')) scRun(b, () => scMsgDelete(Number(b.dataset.id))); }
  else if (k === 'room-mute') scRun(b, () => scRoomMute(b.dataset.on === '1'));
  else if (k === 'team-leave') { if (scArm(b, '한 번 더 누르면 나가요')) scRun(b, () => scLeave(b.dataset.room, b.dataset.post)); else scLeaveNote(b); }
  else if (k === 'plan-open') scPlanOpen();
  else if (k === 'plan-edit') scPlanOpen('edit');
  else if (k === 'plan-save') scRun(b, scPlanSave, '정하는 중…');
  else if (k === 'plan-del') { if (scArm(b, '한 번 더 누르면 지워요')) scRun(b, scPlanCancel); }
  else if (k === 'nav-back') scNavBack();   // 안쪽 화면의 ‹ · 「목록으로」
  else if (k === 'retry' && b.closest('[data-sc-page]')) {
    /* 안쪽 화면(글 …)을 못 받아 왔다 — 그 화면만 다시 받는다 */
    const pg = sc.page[currentScreen];
    if (pg && pg.draw) pg.draw({});
  }
  else if (k === 'retry') {
    /* 못 받아 온 탭을 처음부터 다시 받는다 */
    sc.rooms = null; sc.roomsErr = null;
    if (typeof cmReset === 'function') cmReset();
    if (typeof tmReset === 'function') tmReset();
    if (typeof gtReset === 'function') gtReset();
    scRenderTab();
  }
  else if (k === 'go-tab') scGoTab(b.dataset.v);
  /* 빈 꼴의 '다른 길'(S9) — 앱의 다른 화면으로(대외활동 …) · 아는 이름만 */
  else if (k === 'go-screen') {
    if (['activities', 'explore', 'home'].includes(b.dataset.v) && typeof showScreen === 'function') {
      if ($('#detail-sheet') && $('#detail-sheet').classList.contains('show')) closeSheet();
      showScreen(b.dataset.v);
    }
  }
  /* 가운데 쓰기 알약(S7) — 지금 탭의 쓰기(scFabAction 한 곳) · 누른 알약을 넘긴다(쓰기 화면에서 X 로 돌아오면 초점이 알약으로) */
  else if (k === 'fab') { const a = scFabAction(); if (a) scRun(b, () => a.run(b)); }   // 받아 오는 동안(게시판 표 …) 잠근다 — 두 번 누르면 쓰기 화면이 두 번 쌓였다(R3 검토)
  /* 쓰기 화면 — 머리줄 「올리기」 · 값 확인 시트의 주 단추 */
  else if (k === 'write-go') scWriteGo(b);
  else if (k === 'write-commit') {
    if (b.getAttribute('aria-disabled') === 'true') { scShortFocus(b); return; }
    const cfg = sc.write;
    if (cfg) scRun(b, () => scWriteSend(cfg, true), cfg.busy || '올리는 중…');
  }
  /* 확인 시트(S10)의 주 단추 */
  else if (k === 'confirm-ok') { const run = sc.confirmRun; if (run) scRun(b, run); }
  /* 모자랄 때 그 자리(W07) — 「토큰 받는 법 ›」은 지갑 시트 · 「충전」은 충전 시트(W14) — 둘 다 「돌아가기」가 이 시트로(화면 위에서 눌렀으면 닫으면 화면 그대로) */
  else if (k === 'short-earn') scWalletSheet(scSheetLive(sc.seq) && typeof sc.reopen === 'function' ? sc.reopen : null);
  else if (k === 'short-pay') scChargeOpen(scSheetLive(sc.seq) && typeof sc.reopen === 'function' ? sc.reopen : null);   // (W14) 충전 시트 — 「돌아가기」가 이 시트로(쓰던 칸은 data-keep 이 남긴다)
}
if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__socialBound) {
  window.__socialBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc]');
    if (!b) return;
    sc.press = b;   // 누른 단추 — 이 누름이 여는 시트는 닫으면 초점을 이 단추로 돌려준다(scSheet · S14)
    try { scClick(b); } finally { sc.press = null; }
  });
  /* 쓰다 만 글 — 치는 대로 적어 둔다(data-keep 이 달린 칸만 · scDraft 가 다시 읽는다) */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el || !el.dataset) return;
    if (el.closest && el.closest('#cwrite-body')) scWriteSync();   // 쓰기 화면 — 글자 수 · 연락처 잠금 · 「올리기」 켜짐(S7)
    if (el.id === 'sc-nick') scNickSync();                       // 닉네임을 바꿔 쓰면 단추가 값을 말한다(W08 ②)
    if (!el.dataset.keep) return;
    if (!sc.drafts) sc.drafts = {};
    sc.drafts[el.dataset.keep] = el.type === 'checkbox' ? (el.checked ? '1' : '') : String(el.value || '');   // 체크 상자는 켰나만(과팅 글 「우리 팀 빈자리도」 · GT-17 같은 조건으로 다시 열기)
  });
  /* 사진 고르기 칸(scFileField) — 고른 파일 이름을 단추 옆 한 줄에(재설계 R11) */
  document.addEventListener('change', (e) => { if (e.target && e.target.classList && e.target.classList.contains('sc-file-in')) scFileSync(e.target); });
  /* 지갑 전체의 잔액 카드가 시트가 떠 있는 동안 낡았다(맡긴 토큰을 거뒀다 …) — 시트를 닫아 초점이 돌아오는 그때 고친다(scBalanceSync · S14) */
  document.addEventListener('focusin', () => { if (sc.balStale) scBalanceSync(); });
  /* 숨으면 폴링이 멈추고, 돌아오면 바로 한 번 본다 */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (sc.room && scRoomAlive()) scRoomPollOnce().then(() => scRoomSchedule());
  });
  /* 대화방 입력 줄(재설계 R6) — 칠 때마다 「보내기」 켜짐 · 보내기(문서에 한 번만 건다 — 방을 열 때마다 줄을 새로 그린다) ·
     「보내기」를 누르는 순간 초점을 옮기지 않는다(입력칸에 남아 휴대폰 키보드가 내려가지 않는다 — 누름 자체는 그대로 간다) */
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'sc-msg-in') scSendState(); });
  document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'sc-room-form') return;
    e.preventDefault();
    scSend();
  });
  document.addEventListener('pointerdown', (e) => { if (e.target && e.target.closest && e.target.closest('#sc-msg-go')) e.preventDefault(); });
  /* 말 길게 누르기(CH-03) — 0.45초 누르고 있으면 말 메뉴 · 10px 넘게 움직이면(굴리는 중) · 떼면 취소. 오른쪽 클릭(안드로이드는 길게 누르면 이것도 온다) · 말에 머문 채 Enter·Space·메뉴 키도 같은 메뉴 */
  document.addEventListener('pointerdown', (e) => {
    /* 새 손가락이 닿았다 — 먹는 창은 '메뉴를 연 손을 뗄 때 오는 click' 몫이라 여기서 닫는다(뗀 손의 click 은 새 pointerdown 없이 오므로 그대로 먹힌다).
       🔴 아이폰은 길게 누른 손을 떼도 click 을 안 낼 수 있어, 창이 열린 채 남으면 그 사이 새로 누른 「복사」·「닫기」·「신고」를 먹었다(R6 검토) */
    if (!sc.holdDown) sc.holdEat = 0;
    const el = scMsgEl(e.target);
    if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (sc.room && sc.room.pick) return;   // 말 고르기 중(CH-14) — 길게 누르기 메뉴 없음(누르면 고른다 · 아래 click)
    scHoldCancel();
    el.classList.add('pressing');
    scHold = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => {
      const h = scHold;
      scHold = null;
      if (!h) return;
      h.el.classList.remove('pressing');
      if (!h.el.isConnected) return;
      sc.holdEat = Date.now();
      sc.holdDown = true;
      scMsgMenu(Number(h.el.dataset.msg), h.el);
    }, SC_HOLD_MS) };
  });
  document.addEventListener('pointermove', (e) => { if (scHold && Math.hypot(e.clientX - scHold.x, e.clientY - scHold.y) > SC_HOLD_SLOP) scHoldCancel(); });
  /* 메뉴를 연 손을 떼면 먹는 창을 그때부터 다시 연다 — 🔴 메뉴가 뜬 때부터만 세면 1초 넘게 누르다 뗀 손의 누름(아이폰은 뗄 때 click 을 낼 수 있다)이 막 뜬 「복사」·「신고」를 눌렀다 */
  ['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, () => {
    if (sc.holdDown) { sc.holdDown = false; sc.holdEat = Date.now(); }
    scHoldCancel();
  }));
  document.addEventListener('contextmenu', (e) => {
    const el = scMsgEl(e.target);
    if (!el) return;
    e.preventDefault();
    scHoldCancel();
    if (sc.room && sc.room.pick) return;   // 말 고르기 중 — 메뉴 없음
    if (sc.holdDown || (sc.holdEat && Date.now() - sc.holdEat < 800)) return;   // 방금(아직 누른 채) 길게 누르기가 연 메뉴 — 두 번 열지 않는다
    scMsgMenu(Number(el.dataset.msg), el);
  });
  /* 길게 눌러 연 메뉴 — 그 손을 뗄 때 오는 누름이 막 뜬 메뉴의 줄(복사 · 신고)을 누르지 않게 잠깐(뗀 때부터 0.5초) 먹는다 */
  document.addEventListener('click', (e) => {
    if (!sc.holdEat || Date.now() - sc.holdEat > 500) return;
    sc.holdEat = 0;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  document.addEventListener('keydown', (e) => {
    const el = scMsgEl(e.target);
    if (!el || e.target !== el || e.altKey || e.ctrlKey || e.metaKey) return;
    if (sc.room && sc.room.pick) {   // 말 고르기 중(CH-14) — Enter · Space 로 고르고 푼다(checkbox) · 메뉴 키는 아무것도
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scPickToggle(el); }
      else if (e.key === 'ContextMenu') e.preventDefault();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ContextMenu') { e.preventDefault(); scMsgMenu(Number(el.dataset.msg), el); }
  });
  /* 말 고르기 중 말을 누르면(손가락 · 마우스) 고르고 푼다 — 남의 보낸 말만(.pickable) */
  document.addEventListener('click', (e) => {
    const el = scMsgEl(e.target);
    if (!el || !sc.room || !sc.room.pick || !el.classList.contains('pickable')) return;
    scPickToggle(el);
  });
  /* 대화 목록의 「지난 대화 n」 — 펼친 채로 두었으면 다시 그려도 펼친 채(toggle 은 거품이 안 올라와 잡는 쪽에서 듣는다) */
  document.addEventListener('toggle', (e) => { if (e.target && e.target.id === 'sc-rooms-past') sc.roomsPastOpen = !!e.target.open; }, true);
  /* 시트 초점 가두기(R9b) — 커뮤니티 시트가 떠 있는 동안 Tab · Shift+Tab 은 그 시트 안에서만(scTrapTab · 공고 시트는 그대로) */
  document.addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) scTrapTab(e); });
  /* 글자 탭 — 화살표·Home·End 로 옮기고 옮긴 탭을 바로 고른다(WAI-ARIA 탭 · 고른 칸만 Tab 차례 — WIG A3 · 2026-12-22 R2).
     위 탭 셋(.sc-tabs)과 안쪽 화면의 탭(.sc-subtabs — 「내 모집」의 내 팀·내 지원 · 공고 모아 보기의 이야기·팀원 모집 · 재설계 R5)이 같은 손잡이 — 그 탭 줄 안에서만 옮긴다.
     고르는 일은 그 탭 단추를 누른 것과 같다(.click() — 탭마다 제 배선 data-sc · data-tm · data-cm 이 돈다) */
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (!t || !t.classList || !(t.classList.contains('sc-tab') || t.classList.contains('sc-subtab')) || e.altKey || e.ctrlKey || e.metaKey) return;
    const bar = t.closest('.sc-tabs, .sc-subtabs');
    const tabs = bar ? Array.from(bar.querySelectorAll('[role="tab"]')) : [];
    const i = tabs.indexOf(t);
    if (i < 0) return;
    const j = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    tabs[j].focus();
    if (tabs[j] !== t || tabs[j].getAttribute('aria-selected') !== 'true') tabs[j].click();
  });
  /* 결제·본인확인 창에서 돌아왔으면 **하던 곳으로** 열고 지갑·내 상태를 새로 받는다(주소 끝의 #community/<곳> — scBackTab).
     🔴 탭은 여기서 정하지 않는다 — 커뮤니티를 다 그릴 때(renderCommunity) 이 기기에 기억한 탭을 되살린 **뒤에** 쓴다(sc.backTo · 먼저 정하면 되살리기가 덮는다).
        'wallet' 은 탭이 아니라 지갑 시트(D4 · W14) */
  /* (재설계 R10) 밖에서 온 링크 — 과팅 친구 부르기(#gt-join=<코드> · GT-11) · 친구 초대(?invite=<코드> · W09). 코드는 이 기기에 적어 두고(로그인 · 학교 확인 · 문턱을 지나야 쓸 수 있다)
     주소에서는 지운다(다시 열어도 두 번 쓰지 않게 · 화면 공유에 코드가 비치지 않게). 과팅 링크면 커뮤니티의 과팅 탭으로 연다(문턱을 다 지났으면 그 글이 열린다 — gtJoinOpen) */
  const scIn = scLinkCodes(location.hash, location.search);
  if ((scIn.gtJoin || scIn.invite) && typeof socialConfigured === 'function' && socialConfigured()) {
    try { if (scIn.gtJoin) localStorage.setItem('sc:gtjoin', scIn.gtJoin); if (scIn.invite) localStorage.setItem('sc:invite', scIn.invite); } catch (e) { /* 막힌 기기 — 링크만 못 쓴다 */ }
    let qs = '';
    try { const u = new URLSearchParams(location.search); u.delete('invite'); qs = u.toString() ? '?' + u.toString() : ''; } catch (e) { qs = ''; }
    history.replaceState(null, '', location.pathname + qs);
    if (scIn.gtJoin) {
      sc.backTo = 'gating';
      window.addEventListener('load', () => setTimeout(() => {
        if (typeof showScreen === 'function' && typeof currentScreen !== 'undefined' && currentScreen !== 'onboarding') showScreen('community');
      }, 0));
    }
  }
  const scBackTo = scBackTab(location.hash);
  if (scBackTo && typeof socialConfigured === 'function' && socialConfigured()) {
    history.replaceState(null, '', location.pathname + location.search);
    sc.backTo = scBackTo;
    window.addEventListener('load', () => setTimeout(() => {
      if (typeof showScreen === 'function' && typeof currentScreen !== 'undefined' && currentScreen !== 'onboarding') showScreen('community');
    }, 0));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scEnsureNav);
  else scEnsureNav();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SC_ROOM_POLL_MS, SC_INBOX_POLL_MS, SC_NICK_RE, SC_CONTACT_RE, SC_CONTACT_PUB, SC_REPORT_REASONS, SC_REPORT_HINT, SC_HOLD_KINDS, SC_ERR, SC_TABS, SC_EARN_GO, scErrText, scBackTab, scIdvUrl, scLinkCodes };
}

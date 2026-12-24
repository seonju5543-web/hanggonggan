/* 커뮤니티 화면 — 최악 자료 한 벌  (2026-12-24 · 커뮤니티 재설계 R11 · break-ui)
   ─────────────────────────────────────────────────────────────────────
   본보기 자료는 화면이 예뻐 보이게 골라져 있다(두세 글자 닉네임 · 한 줄 제목 · 두 자리 숫자). 이 모듈은 같은 자료를 **서버가 실제로 받아 주는 가장 긴 값**
   (0009~0014 check)과 진짜 학생이 쓸 만한 가장 짧은 값으로 바꾼다 — 바꾸는 곳은 가짜 서버의 답 한 곳(화면 코드는 그대로 · break-ui 규칙 「자료를 바꾸지 화면을 바꾸지 않는다」).

     닉네임 2~10자(한글·영문·숫자 · 0009) · 학교 2~40자(앱 학교 목록의 가장 긴 이름은 띄어쓰기 없는 「한국에너지공과대학교(KENTECH)」) · 학과 40자까지 ·
     글 제목 60자(0011 · 0012) · 공고 이름 120자 · 게시판 이름 20자 · 지역·곳 20자 · 역할 6개(앱은 칩 TM_ROLES 로만 보낸다 — 긴 글자 역할은 들어올 길이 없다) ·
     관심사 10자 5개 · 말 500자(띄어쓰기 없는 「ㅋㅋㅋ…」 — 끊을 자리가 없는 진짜 글) · 셈 1,284 · 안 읽은 말 120(99+) · 1 · 잔액 12,939
   줄 차례(i % 3)로 긴 값 → 짧은 값 → 그대로를 돌린다(실제 자료처럼 한 화면에 여러 꼴이 섞이게). 번호·종류·때·상태는 그대로 둔다(흐름이 이어지게).

   쓰는 곳: tools/social-shots.js(SHOTS_DATA=worst — 같은 화면 72장을 최악 자료로 찍어 눈으로 본다) · verify/verify-social-edge.js [16](320px 에서 넘침·맨 숫자를 잰다 — 다음에 누가 화면을 고쳐도 잡는 회귀 검사).
   ───────────────────────────────────────────────────────────────────── */
const LONG_NICK = '새벽세시도서관지킴이';
const LONG_SCHOOL = '한국에너지공과대학교(KENTECH)';
const LONG_DEPT = '융합소프트웨어·인공지능학부 데이터사이언스전공';
const LONG_TITLE = '2026 하계 해외봉사단 같이 준비하실 분 구해요 서류·면접 스터디도 주 2회 온라인으로 해요';
const LONG_ACT = '2026년 제12회 대한민국 청년 아이디어 공모전(대학생·대학원생 부문) — 과학기술정보통신부·한국과학창의재단 공동 주최';
const LONG_BODY = 'ㅋ'.repeat(44);
const W_TEXT = {
  nickname: [LONG_NICK, 'Jo'], other_nickname: [LONG_NICK, 'Jo'], host_nickname: [LONG_NICK, 'Jo'],
  school: [LONG_SCHOOL, '한대'], other_school: [LONG_SCHOOL, '한대'],
  dept: [LONG_DEPT, '수학과'], other_dept: [LONG_DEPT, '수학과'],
  title: [LONG_TITLE, 'ㅠㅠ'], post_title: [LONG_TITLE, 'ㅠㅠ'],
  activity_title: [LONG_ACT, '공모전'], ref_title: [LONG_ACT, '공모전'],
  board_name: ['국가근로장학생근무지솔직후기게시판', '잡담'],
  last_body: [LONG_BODY, 'ㅇㅋ'], preview: [LONG_BODY, 'ㅇㅋ'],
  area: ['서울특별시 동대문구 회기동', '신촌'], place: ['서울특별시 동대문구 회기동', '역'],
};
const W_LIST = {
  roles: ['기획', '디자인', '개발', '영상', '자료조사', '마케팅'],
  other_roles: ['기획', '디자인', '개발', '영상', '자료조사', '마케팅'],
  tags: ['다큐멘터리영화', '한강러닝크루', '보드게임카페', '방탈출마니아', '전시회투어'],
};
const W_NUM = { comment_count: [1284, 1], like_count: [1284, 1], unread: [120, 1], people: [11, 2] };
/* 그대로 둘 값 — 익명 글의 「익명」(진짜 창이 그렇게 준다) · 검사·사진 도구가 글자로 누르는 게시판 칩 「자유게시판」 */
const KEEP = new Set(['익명', '자유게시판']);
function worstRow(o, i) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return o;
  const k3 = i % 3;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (k3 < 2 && W_TEXT[k] && typeof v === 'string' && v && !KEEP.has(v)) out[k] = W_TEXT[k][k3];
    else if (k3 === 0 && W_LIST[k] && Array.isArray(v) && v.length) out[k] = W_LIST[k].slice();
    else if (k3 < 2 && W_NUM[k] && typeof v === 'number' && v > 0) out[k] = W_NUM[k][k3];
    else if (k === 'body' && k3 === 0 && typeof v === 'string' && o.sender_no != null) out[k] = LONG_BODY;   // 대화방 말 — 띄어쓰기 없는 긴 말
    else if (v && typeof v === 'object') out[k] = worstify(v);
    else out[k] = v;
  }
  return out;
}
/* 서버 답 하나(배열이면 줄마다 · 하나면 그 안의 칸들)를 최악 자료로. 지갑(wallet_me)은 큰 잔액(5자리) · 이번 주 무료 99 · 맡긴 토큰 20(값 위) */
function worstify(x) {
  if (Array.isArray(x)) return x.map((r, i) => worstRow(r, i));
  if (x && typeof x === 'object') {
    const o = worstRow(x, 0);
    if ('paid' in o && 'free' in o && 'kinds' in o) Object.assign(o, { paid: 12840, free: 99 }, o.held_tokens != null ? { held_tokens: 20 } : {});
    return o;
  }
  return x;
}

module.exports = { worstify, worstRow, LONG_NICK, LONG_SCHOOL, LONG_DEPT, LONG_TITLE, LONG_ACT, LONG_BODY };

/* ============================================================
   한대장 — 커뮤니티 게시판 (2026-11-28 개발자 지시)
   ------------------------------------------------------------
   게시판 · 글 · 댓글 · 추천 · 채택·현상금 · 합격 후기 · 학생이 만드는 게시판(승인 뒤 열림) ·
   공고마다 붙는 「이야기」. 문턱·공용 부품은 social.js, 접근 규칙은 서버(0011_social_community.sql · 0014_social_ux.sql).

   되돌리지 말 것
   · 익명 글의 글쓴이는 서버만 안다 — 이 파일이 받는 것은 `mine`(내 글인가)뿐이다. 글쓴이 번호를 찾으려 하지 말 것.
   · 글·댓글에 닉네임·학교를 **보내지 않는다**(서버가 적는다). 보내는 것은 게시판 번호·제목·본문·익명 여부·붙은 공고·현상금뿐.
   · 합격 후기의 잠긴 본문은 서버가 잘라서 준다(앞 40자 · 목록 미리보기도 그 잘린 본문에서 — 0014). 앱에서 가리는 것이 아니다.
   · 글자는 전부 esc() — 링크로 바꿔 그리지 않는다(글 속 주소를 누르는 단추로 만들면 외부 유도 길이 된다).
   · 글은 시트가 아니라 **글 화면**(#screen-cpost · 2026-12-22 재설계 R1 · D2)이다 — 열기는 scNav, 나가기는 scNavBack(social.js).
     돌아가면 목록을 다시 받지 않는다(보던 자리 그대로) · 글에서 바뀐 숫자는 목록의 그 줄만 고친다(cmPatchRow).
   · (재설계 R4 · 게시판) 🔴 목록은 본문을 받지 않는다 — 서버 미리보기(preview) 한 줄 · 🔴 붙은 공고의 이름은 **앱 자료에서** 다시 찾는다
     (서버 ref_title 은 학생이 보낸 글자 — 고친 앱이면 가짜 공고 이름을 붙일 수 있다 · cmRefResolver) · 차단 자리는 서버가 방향을 갈라 준다(0014 — 그대로 그린다).
   ============================================================ */

const CM_BOUNTIES = [0, 3, 5, 10];
/* 목록이 받는 칸 — 🔴 본문(body)은 넣지 않는다(목록은 서버 미리보기 preview — 4,000자 × 50줄을 받지 않는다 · BD-03) · edited = 「고침」(BD-15) · 글 화면은 body 를 더해 받는다 */
const CM_POST_COLS = 'id,board_id,board_slug,board_name,review,nickname,school,anon,title,locked,ref_kind,ref_id,ref_title,bounty,accepted_id,status,like_count,comment_count,best,created_at,mine,liked,saved,preview,edited';
/* 처음 칩에 붙어 있는 게시판(D25 — 자유 · 질문 · 공고 이야기 · 합격 후기) — 이름표(slug)로 적고 그 게시판 번호로 바꿔 쓴다 · 학생이 고정을 바꾸면 그것이 이긴다(이 기기 cm-pins) */
const CM_DEFAULT_PINS = ['free', 'qna', 'notice-talk', 'review'];
const CM_VIEWS = { mine: '내 글', commented: '댓글 단 글', saved: '저장한 글', follow: '따라가는 글' };   // 「게시판 ›」 시트 「내 활동」이 고르는 보기(칩 줄 맨 앞 「○○ ✕」 · 따라가는 글 = BD-17)
const CM_HIDE_MAX = 500;      // 숨긴 글 번호 — 이 기기에 이만큼까지(오래된 것부터 빠진다 · BD-13)
const CM_FOLLOW_MAX = 50;     // 따라가는 글(종 · BD-17) — 이 기기에 이만큼까지(오래된 것부터 빠진다 · 새 소식이 한 번에 묻는 수)
const CM_FIND_LIMIT = 30;     // 찾기 결과 줄 수(BD-08 — 최신순 · 더 보기 없음)
const CM_FIND_MIN = 2;        // 찾을 말 — 이 글자 수부터 묻는다(한 글자는 거의 모든 글에 걸린다)
const CM_FIND_WAIT_MS = 300;  // 치다가 이만큼 쉬면 묻는다(Enter 면 바로)
const CM_RECENT_MAX = 6;      // 최근 찾은 말 — 이 기기 메모리에만(앱을 닫으면 사라진다 · 쓰던 글 규칙과 같은 결)
/* 쓰기 화면 본문 자리표시(BD-09 — 게시판 맞춤 4~10자 · 낱말표 한 곳) — 없으면 「내용」. 칸 이름(낭독기)은 늘 「내용」이다 */
const CM_BODY_PH = { qna: '무엇이 궁금한가요', review: '어떻게 준비했나요' };

const cm = {
  boards: null,       // 게시판 표 — null 은 '아직 모른다'(안 받았거나 못 받았다) · 받은 것만 배열이다
  boardsErr: null,    // 게시판 표를 못 받아 왔을 때의 답 — 못 받은 것을 [] 로 굳히지 않는다(익명이 되는 게시판인지 모른 채 댓글 줄을 그리게 된다 · cmLoadBoards)
  pick: 'hot',        // 'hot' · 'mine' · 'commented' · 'saved' · 게시판 번호
  posts: null,
  post: null,         // 열린 글
  comments: [],
  replyTo: null,
  postsErr: null,     // 글 목록을 못 받아 왔을 때의 답(없는 것과 못 받은 것을 가른다)
  seq: 0,             // 글 화면에 그리는 차례 번호 — 받아 오는 사이 다른 글을 열었거나 나갔으면 늦게 온 답을 그리지 않는다
  at: 0,              // 글 목록을 받은 때 · atKey — 무엇을 받았나(칩) — 탭을 오갈 때 30초 안이면 다시 받지 않는다(S2 · scFresh)
  atKey: '',
  flash: null,        // 방금 올린 글 번호 — 그 목록(또는 공고 시트 「이야기」 · 공고 모아 보기)에서 그 줄 제목을 2초 강조(S7 · BD-10 · scFlash)
  refView: null,      // 공고 모아 보기 화면(#screen-cref · BD-05) { key, ref, posts, err, seq }
  refTabs: {},        // 공고 모아 보기의 고른 탭(공고마다 'talk' · 'team' — 활동 공고만 · 재설계 R5 · RC-08)
  /* 이 기기에 기억하는 것(계정마다 · scStoreGet/scStoreSet — 막힌 기기에서도 이 세션 동안은 이 사본이 지킨다) · 사본은 memFor 계정 것(cmMemCheck) */
  memFor: null,
  pins: null,         // 칩 줄에 고정한 게시판 번호들(BD-02)
  seenBoards: null,   // 게시판마다 마지막으로 본 새 글 시각(BD-02 새 글 점)
  reqClosed: null,    // 닫은 게시판 신청 줄(거절)
  hidden: null,       // 숨긴 글 번호(BD-13)
  mute: null,         // 「인기」에서 뺀 게시판 번호(BD-13 둘째 몫)
  follow: null,       // 따라가는 남의 글 번호(종 · BD-17)
  unfollow: null,     // 종을 끈 내 글 번호(내 글은 처음부터 켜져 있다 · BD-17)
  wrote: null,        // 최근 쓴 게시판 번호(쓰기 화면 「게시판 ⌄」 시트 맨 위 · BD-09)
  find: null,         // 찾기(BD-08) { q, scope, board, rows, err, busy, seq, y, timer, term } — 열려 있을 때만
  recent: [],         // 최근 찾은 말(메모리에만 · 계정이 바뀌면 비운다)
  hots: {},           // 글 화면 아래 같은 게시판 인기 글(BD-16) — 글 번호 → { board, rows } · 글을 열 때마다 새로 받고, 받기 전에는 지난 사본(인기 글에서 연 글로 갔다 돌아올 때 바로 보인다)
};
function cmReset() {
  cm.boards = null; cm.boardsErr = null; cm.posts = null; cm.post = null; cm.comments = []; cm.replyTo = null; cm.postsErr = null; cm.at = 0; cm.atKey = ''; cm.refView = null;
  cm.pins = null; cm.seenBoards = null; cm.reqClosed = null; cm.hidden = null;   // 계정이 바뀌면 그 계정의 것을 다시 읽는다
  cm.mute = null; cm.follow = null; cm.unfollow = null; cm.wrote = null; cm.find = null; cm.hots = {};   // 최근 찾은 말(cm.recent)은 계정이 바뀔 때만 비운다(cmMemCheck — 차단 뒤 다시 받기도 이 함수를 부른다)
}
/* 지금 칩이 받는 목록의 열쇠 — 같은 열쇠의 사본만 다시 쓴다 */
function cmListKey() { return String(cm.pick); }
function cmBoard(id) { return (cm.boards || []).find((b) => String(b.id) === String(id)) || null; }
function cmBoardBySlug(slug) { return (cm.boards || []).find((b) => b.slug === slug) || null; }
/* 섞인 목록(인기 · 내 활동) — 줄 맨 위에 게시판 이름을 적는다(S3 ⓐ) */
function cmMixed() { return cm.pick === 'hot' || !!CM_VIEWS[cm.pick]; }
/* 이름으로 쓴 글의 학교는 **학교가 섞이는 게시판**에서만(S3 · BD-03) — 학교별 게시판·우리 학교만 게시판은 다 같은 학교다 · 익명 글은 창이 학교를 비운다 */
function cmShowSchool(p, b) { return !!(p && p.school && b && !b.partition && !b.school_only); }

/* 게시판 표를 받는다. 🔴 못 받으면 cm.boards 는 그대로 둔다(처음이면 null — '모른다') — 전에는 [] 로 굳혀 ① 그 뒤로 다시 받지 않았고
   ② 글 화면이 게시판을 못 찾아 「익명으로」 칸 없이 댓글 줄을 그려 **댓글이 닉네임으로 나갔다**(2026-12-22 R1 검토 · 익명이 기본) */
async function cmLoadBoards() {
  const res = await scList('cm_boards_v', 'select=id,slug,name,description,kind,partition,qna,review,ref_board,anon_ok,status,reject_reason,school_only,mine,last_post_at&order=sort.asc,id.asc');
  if (res.ok && Array.isArray(res.json)) { cm.boards = res.json; cm.boardsErr = null; cmBoardBaseline(); }
  else cm.boardsErr = res;
  return cm.boards;
}

/* ---------------- 이 기기에 기억하는 것 — 고정한 게시판 · 새 글 점 · 닫은 신청 · 숨긴 글 (BD-02 · BD-13) ----------------
   🔴 학생 한 사람의 편의라 서버에 두지 않는다(계정마다 · 막힌 기기에서 localStorage 가 던져도 화면은 돈다 — scStoreGet/scStoreSet 이 try/catch) */
function cmStoreJson(name, fallback) {
  try { const raw = typeof scStoreGet === 'function' ? scStoreGet(name) : null; return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
}
function cmStoreJsonSet(name, v) { if (typeof scStoreSet === 'function') scStoreSet(name, JSON.stringify(v)); }
/* 메모리 사본은 그것을 읽은 계정 것이다 — 🔴 로그아웃은 새로 고침 없이 이 자리에서 일어나고, 계정 확인(renderCommunity 의 sc.user)은 커뮤니티 탭을 그릴 때만 돈다.
   그 사이(다른 계정이 공고 시트 → 「전체 보기」·글에서 숨기기)에 앞 계정의 숨긴 글로 거르고 그 목록을 새 계정 열쇠에 적었다(R4 검토) — 계정이 바뀌었으면 넷을 비우고 그 계정 것을 다시 읽는다 */
function cmMemCheck() {
  const u = typeof scMyId === 'function' ? scMyId() : '';
  if (cm.memFor === u) return;
  cm.memFor = u; cm.pins = null; cm.seenBoards = null; cm.reqClosed = null; cm.hidden = null;
  cm.mute = null; cm.follow = null; cm.unfollow = null; cm.wrote = null; cm.recent = [];
}
/* 칩 줄에 고정한 게시판 번호들 — 처음엔 CM_DEFAULT_PINS(이름표 → 번호 · 게시판 표가 있어야 바꿀 수 있다) */
function cmPins() {
  cmMemCheck();
  if (Array.isArray(cm.pins)) return cm.pins;
  const kept = cmStoreJson('cm-pins', null);
  if (Array.isArray(kept)) { cm.pins = kept.map(String); return cm.pins; }
  if (!cm.boards) return [];
  cm.pins = CM_DEFAULT_PINS.map((s) => { const b = cmBoardBySlug(s); return b ? String(b.id) : ''; }).filter(Boolean);
  return cm.pins;
}
/* 고정을 켜고 끈다 — 켜졌으면 true */
function cmPinToggle(id) {
  const k = String(id);
  const now = cmPins();
  cm.pins = now.includes(k) ? now.filter((x) => x !== k) : [...now, k];
  cmStoreJsonSet('cm-pins', cm.pins);
  return cm.pins.includes(k);
}
/* 게시판마다 이 기기에서 마지막으로 본 새 글 시각 — 처음 보는 게시판은 지금 것을 본 것으로 적는다(점이 한꺼번에 뜨지 않게 · S12 와 같은 약속).
   '' 는 '글이 없을 때 봤다' — 그 뒤 글이 생기면 점이 선다 */
function cmSeenBoards() {
  cmMemCheck();
  if (!cm.seenBoards) { const o = cmStoreJson('cm-seen-board', null); cm.seenBoards = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  return cm.seenBoards;
}
function cmBoardBaseline() {
  const seen = cmSeenBoards();
  let changed = false;
  (cm.boards || []).forEach((b) => { if (b && b.status === 'open' && !(String(b.id) in seen)) { seen[b.id] = b.last_post_at || ''; changed = true; } });
  if (changed) cmStoreJsonSet('cm-seen-board', seen);
}
/* 이 기기에서 마지막으로 연 뒤 새 글이 있나(서버 last_post_at — 0014 · 학교별 게시판은 내 학교 글만 센다) */
function cmBoardHasNew(b) {
  if (!b || !b.last_post_at) return false;
  const was = cmSeenBoards()[b.id];
  if (was == null) return false;
  return !was || Date.parse(b.last_post_at) > Date.parse(was);
}
/* 그 게시판 목록을 봤다 — 받은 글 중 가장 늦은 시각(게시판 표가 낡았을 수 있다)까지 본 것으로 */
function cmBoardSeen(id, posts) {
  const b = cmBoard(id);
  if (!b) return;
  const top = [b.last_post_at, ...(posts || []).map((p) => p && p.created_at)].filter(Boolean)
    .reduce((m, t) => (!m || Date.parse(t) > Date.parse(m) ? t : m), '');
  const seen = cmSeenBoards();
  if (top && seen[b.id] !== top) { seen[b.id] = top; cmStoreJsonSet('cm-seen-board', seen); }
}
function cmReqClosed() {
  cmMemCheck();
  if (!Array.isArray(cm.reqClosed)) { const a = cmStoreJson('cm-req-closed', []); cm.reqClosed = Array.isArray(a) ? a.map(String) : []; }
  return cm.reqClosed;
}
function cmReqClose(id) {
  const a = cmReqClosed().filter((x) => x !== String(id));
  a.push(String(id));
  cm.reqClosed = a.slice(-50);
  cmStoreJsonSet('cm-req-closed', cm.reqClosed);
}
function cmHidden() {
  cmMemCheck();
  if (!Array.isArray(cm.hidden)) { const a = cmStoreJson('cm-hide', []); cm.hidden = Array.isArray(a) ? a.map(Number).filter(Boolean) : []; }
  return cm.hidden;
}
function cmIsHidden(id) { return cmHidden().includes(Number(id)); }
/* 「인기」에서 뺀 게시판(BD-13 둘째 몫 — 「게시판 ›」 시트 줄 ⋮ → 「인기에서 빼기」) — 인기 목록에서만 빠진다(그 게시판 칩·찾기에서는 그대로) · 상대·운영자에게 아무 일 없다 */
function cmMuted() {
  cmMemCheck();
  if (!Array.isArray(cm.mute)) { const a = cmStoreJson('cm-mute', []); cm.mute = Array.isArray(a) ? a.map(String).filter((x) => /^\d{1,12}$/.test(x)) : []; }
  return cm.mute;
}
function cmMuteToggle(id) {
  const k = String(Number(id));
  const now = cmMuted();
  cm.mute = now.includes(k) ? now.filter((x) => x !== k) : [...now, k];
  cmStoreJsonSet('cm-mute', cm.mute);
  return cm.mute.includes(k);
}
/* 따라가는 글(종 · BD-17) — 남의 글은 켠 것만(cm-follow · 50개까지 · 오래된 것부터 빠진다) · 내 글은 처음부터 켜져 있고 끈 것만 적는다(cm-unfollow).
   🔴 이 기기에만 — 서버는 누가 무엇을 따라가는지 모른다(기기 사이를 맞추는 표 · 폰 알림은 S12 2단계 몫) */
function cmIdList(name, max) {
  const a = cmStoreJson(name, []);
  return Array.isArray(a) ? a.map(Number).filter((n) => n > 0).slice(-max) : [];
}
function cmFollows() { cmMemCheck(); if (!Array.isArray(cm.follow)) cm.follow = cmIdList('cm-follow', CM_FOLLOW_MAX); return cm.follow; }
function cmUnfollows() { cmMemCheck(); if (!Array.isArray(cm.unfollow)) cm.unfollow = cmIdList('cm-unfollow', 500); return cm.unfollow; }
function cmFollowOn(p) { return !!p && (p.mine ? !cmUnfollows().includes(Number(p.id)) : cmFollows().includes(Number(p.id))); }
/* 종을 켜고 끈다 — 켜졌으면 true. 켜는 순간의 댓글 수를 본 것으로 적는다(켜자마자 점이 뜨지 않게 · social.js 새 소식 장부 sc.seen.fl) */
function cmFollowToggle(p) {
  const id = Number(p.id);
  const on = !cmFollowOn(p);
  if (p.mine) {
    cm.unfollow = on ? cmUnfollows().filter((x) => x !== id) : [...cmUnfollows().filter((x) => x !== id), id].slice(-500);
    cmStoreJsonSet('cm-unfollow', cm.unfollow);
  } else {
    cm.follow = on ? [...cmFollows().filter((x) => x !== id), id].slice(-CM_FOLLOW_MAX) : cmFollows().filter((x) => x !== id);
    cmStoreJsonSet('cm-follow', cm.follow);
  }
  if (typeof scNewsFollowed === 'function') scNewsFollowed(p, on);
  return on;
}
/* 최근 쓴 게시판(BD-09 — 쓰기 화면 「게시판 ⌄」 시트 맨 위) — 이 기기에 셋까지 */
function cmWrote() { cmMemCheck(); if (!Array.isArray(cm.wrote)) cm.wrote = cmIdList('cm-wrote', 3).map(String); return cm.wrote; }
function cmWroteAdd(id) {
  const k = String(Number(id));
  cm.wrote = [k, ...cmWrote().filter((x) => x !== k)].slice(0, 3);
  cmStoreJsonSet('cm-wrote', cm.wrote.map(Number));
}

/* ---------------- 목록 ---------------- */
async function cmLoadPosts() {
  const key = cmListKey();
  let q = `select=${CM_POST_COLS}&limit=50`;
  if (cm.pick === 'hot') {
    q += `&status=eq.open&created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}&order=like_count.desc,comment_count.desc,id.desc`;
    const mute = cmMuted();
    if (mute.length) q += `&board_id=not.in.(${mute.map(Number).join(',')})`;   // 「인기에서 빼기」 한 게시판(BD-13) — 묻는 데서 뺀다(빼고 50줄을 채운다)
  }
  else if (cm.pick === 'follow') {
    /* 따라가는 글(BD-17) — 이 기기에 적은 번호 여럿으로 한 번(지워졌거나 내려간 글은 창이 안 준다) */
    const ids = cmFollows();
    if (!ids.length) { cm.postsErr = null; cm.posts = []; cm.at = Date.now(); cm.atKey = key; return cm.posts; }
    q += `&id=in.(${ids.join(',')})&status=eq.open&order=id.desc`;
  }
  else if (cm.pick === 'mine') q += '&mine=is.true&order=id.desc';
  else if (cm.pick === 'saved') q += '&saved=is.true&status=eq.open&order=id.desc';
  else if (cm.pick === 'commented') {
    /* 댓글 단 글(BD-02 「내 활동」) — 내 댓글이 달린 글 번호를 먼저 받고(cm_comments_v · 내 것만) 그 글들을 받는다(두 번 묻기 · 서버를 바꾸지 않는다) */
    const cr = await scList('cm_comments_v', 'mine=is.true&select=post_id&order=id.desc&limit=200');
    const ids = cr.ok && Array.isArray(cr.json) ? [...new Set(cr.json.map((r) => Number(r && r.post_id)).filter(Boolean))].slice(0, 50) : null;
    if (!ids || !ids.length) {
      cm.postsErr = ids ? null : (cr.ok ? { status: 500 } : cr);
      cm.posts = [];
      cm.at = ids ? Date.now() : 0;
      cm.atKey = key;
      return cm.posts;
    }
    q += `&id=in.(${ids.join(',')})&status=eq.open&order=id.desc`;
  }
  else q += `&board_id=eq.${Number(cm.pick)}&status=eq.open&order=bumped_at.desc`;
  const res = await scList('cm_posts_v', q);
  cm.postsErr = res.ok ? null : res;
  cm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  cm.at = res.ok ? Date.now() : 0;
  cm.atKey = key;
  if (res.ok && /^\d+$/.test(String(cm.pick))) cmBoardSeen(cm.pick, cm.posts);   // 그 게시판을 봤다 — 「게시판 ›」 시트의 새 글 점이 꺼진다
  return cm.posts;
}

/* 붙은 공고 이름 — 🔴 **앱 자료에서** 번호로 다시 찾는다(BD-05). 서버의 ref_title 은 글쓴이 앱이 보낸 글자라(0011 post_create) 고친 앱이면 가짜 공고 이름을 붙일 수 있다.
   한 번 그릴 때 하나씩 만들어 쓴다(장학 목록을 줄마다 다시 모으지 않는다). 찾은 것 { kind, id, name, url? } · 못 찾으면 null */
function cmRefResolver() {
  let schs = null, acts = null;
  return (kind, id) => {
    const key = String(id || '');
    if (!key) return null;
    if (kind === 'scholarship') {
      if (!schs) schs = typeof allScholarships === 'function' ? (allScholarships() || []) : [];
      const s = schs.find((x) => x && String(x.id) === key);
      return s ? { kind, id: String(s.id), name: String(s.name || '') } : null;
    }
    if (kind === 'activity') {
      if (!acts) acts = (typeof liveActivities !== 'undefined' && liveActivities && liveActivities.items) || [];
      const a = acts.find((x) => x && (String(x.id || '') === key || x.url === key));   // 공고 시트가 붙일 때 번호가 없으면 주소를 번호로 썼다(socialSheetAttach)
      if (!a) return null;
      const t = typeof activityTitle === 'function' ? activityTitle(a) : String(a.title || '');
      return { kind, id: key, url: a.url, name: typeof splitTitleWho === 'function' ? splitTitleWho(t).title : t };
    }
    return null;
  };
}
/* 글에 붙은 공고 한 줄 — 찾았으면 그 이름(ok · 글 화면에서는 단추) · 못 찾았으면 글쓴이가 적은 공고 이름을 **흐린 글자로만**(누르지 않는다 · 앞말 없음) ·
   그 이름도 없으면 null(그리지 않는다 — 11-02 '모르면 그리지 않는다').
   ⚠️ 사양은 「지난 공고 · …」였다 — 앱 자료에 없는 까닭은 지난 것만이 아니고(다른 학교 공고 · 활동 목록 기간 · 합격 후기는 배지의 공고 이름 글자라 늘 못 찾는다)
      「찾지 못한 공고」 같은 앱 안 사정도 학생 화면에 적지 않는다(CLAUDE.md 2026-09-17 결정 · R4 검토) — 까닭을 단정하지 않고 흐림으로만 가른다 */
function cmRefLabel(p, refs) {
  const r = (refs || cmRefResolver())(p.ref_kind, p.ref_id);
  if (r && r.name) return { ok: true, text: r.name, ref: r };
  const t = String(p.ref_title || '').trim();
  return t ? { ok: false, text: t } : null;
}
/* 꼬리표 — 글자로 · 줄에서는 최대 둘(S3 — 중요한 차례: 새 댓글 · 내려간 글 · 채택됨 · 현상금 · 베스트 · 합격 인증) */
function cmTagsHtml(p, newCmt, max) {
  const t = [];
  if (newCmt) t.push(`<span class="sc-tag best">새 댓글 ${scN(newCmt)}</span>`);
  if (p.status === 'hidden') t.push('<span class="sc-tag">내려간 글</span>');
  if (p.accepted_id) t.push('<span class="sc-tag ok">채택됨</span>');
  if (p.bounty) t.push(`<span class="sc-tag">현상금 ${Number(p.bounty)}</span>`);
  if (p.best) t.push('<span class="sc-tag best">베스트</span>');
  if (p.review) t.push('<span class="sc-tag ok">합격 인증</span>');
  return (max ? t.slice(0, max) : t).join('');
}
/* 목록 한 줄(S3 피드 줄 · BD-03) — 줄 전체가 단추 하나. 위→아래: ⓐ 맥락(섞인 목록에서만 게시판 이름) → ⓑ 꼬리표 + 제목(2줄까지) → ⓒ 미리보기 1줄(서버 preview) →
   ⓓ 붙은 공고 이름(앱 자료 · 못 찾으면 흐리게) → ⓔ 메타(누가 · 언제 · **0 아닌 숫자만** 「추천 14 · 댓글 3」 · --text-sub). 숫자는 메타 끝(오른쪽 끝은 마스코트에 가린다 — 사진 04).
   newCmt — 「내 글」 보기에서 내 글의 새 댓글 수(S12 ③ · 꼬리표 「새 댓글 n」) · o.mixed(맥락 줄) · o.refs(공고 찾기 — 한 번 그릴 때 하나) ·
   o.noRef — 공고 모아 보기(그 공고 하나의 글만 — 머리가 이미 공고 이름이다)에서는 줄마다 같은 공고 이름을 되풀이하지 않는다 */
function cmPostRowHtml(p, newCmt, o) {
  const opts = o || {};
  const mixed = opts.mixed != null ? opts.mixed : cmMixed();
  const b = cmBoard(p.board_id);
  const nums = [Number(p.like_count) ? `추천 ${scN(p.like_count)}` : '', Number(p.comment_count) ? `댓글 ${scN(p.comment_count)}` : ''];
  const ref = p.ref_id && !opts.noRef ? cmRefLabel(p, opts.refs) : null;
  const txt = (s) => (opts.hit ? cmHit(s, opts.hit) : esc(s));   // 찾기 결과(BD-08)면 찾은 말을 굵게(조각마다 esc 한 뒤 감싼다)
  return `
    <button type="button" class="sc-post" data-cm="open" data-id="${Number(p.id)}">
      ${mixed && p.board_name ? `<span class="sc-row-ctx">${esc(p.board_name)}</span>` : ''}
      <span class="sc-post-title">${cmTagsHtml(p, newCmt, 2)}${txt(p.title)}</span>
      ${p.preview ? `<span class="sc-post-body">${txt(p.preview)}</span>` : ''}
      ${ref ? `<span class="sc-post-ref${ref.ok ? '' : ' off'}">${esc(ref.text)}</span>` : ''}
      <span class="sc-post-meta">${[esc(p.nickname), cmShowSchool(p, b) ? esc(p.school) : '', esc(scWhen(p.created_at)), ...nums].filter(Boolean).join(' · ')}</span>
    </button>`;
}

/* 칩 줄(S2 · BD-02) — 「인기」 + **고정한 게시판**(처음 넷 D25) · 「게시판 ›」 시트에서 고른 보기(내 글 · 댓글 단 글 · 저장한 글 · 고정 안 한 게시판)는 맨 앞 「○○ ✕」(누르면 끄고 인기로).
   칩 = 보기만 — 「게시판 만들기」(하는 일)·내 신청 상태(정보 띠)는 「게시판 ›」 시트에 */
function cmChipsHtml() {
  const pins = cmPins();
  const open = (cm.boards || []).filter((b) => b.status === 'open');
  const cur = cmBoard(cm.pick);
  const view = CM_VIEWS[cm.pick] || (cur && cur.status === 'open' && !pins.includes(String(cur.id)) ? cur.name : '');
  return (view ? `<button type="button" class="chip active sc-chip-x" aria-pressed="true" data-cm="board-off">${esc(view)}<span aria-hidden="true"> ✕</span></button>` : '')
    + [['hot', '인기'], ...open.filter((b) => pins.includes(String(b.id))).map((x) => [String(x.id), x.name])].map(([v, l]) =>
      `<button type="button" class="chip ${String(cm.pick) === v ? 'active' : ''}" aria-pressed="${String(cm.pick) === v}" data-cm="board" data-v="${esc(v)}">${esc(l)}</button>`).join('');
}
/* 칩 줄만 다시(고정을 바꿨다) — 목록은 그대로 */
function cmDrawChips() {
  const row = document.getElementById('cm-boards');
  if (row && cm.boards) row.innerHTML = cmChipsHtml();
}
function cmRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return Promise.resolve();
  if (cm.boards === null) {
    box.innerHTML = scSkel(4);
    return cmLoadBoards().then(() => {
      if (sc.tab !== 'board') return null;
      /* 🔴 못 받았으면 빈 칩 줄(인기만)로 그리지 않는다 — 까닭 + 다시 불러오기(없는 것과 못 받은 것은 다르다 · 13-1).
         여기서 cmRender 를 다시 부르면 또 받으러 가 끝없이 돈다 */
      if (cm.boards === null) { const el = $('#sc-pane'); if (el) el.innerHTML = scLoadFail(cm.boardsErr); return null; }
      return cmRender();
    });
  }
  const cur = cmBoard(cm.pick);
  if (cm.pick !== 'hot' && !CM_VIEWS[cm.pick] && !(cur && cur.status === 'open')) cm.pick = 'hot';   // 사라진·닫힌 게시판(기억한 칩 · BD-14)이면 인기
  /* (재설계 R3) 쓰기는 목록 위 줄이 아니라 가운데 쓰기 알약(S7 · scFabAction — 합격 후기 게시판이면 「후기 쓰기」) · 게시판 설명은 「게시판 ›」 시트에 */
  const key = cmListKey();
  const fresh = Array.isArray(cm.posts) && !cm.postsErr && cm.atKey === key && scFresh(cm.at);
  /* 칩 줄 오른쪽 칸 = 찾기 아이콘(BD-08 · S2) + 「게시판 ›」 · 찾기를 열면 목록 자리가 찾기로 바뀐다(#cm-find · 목록은 숨겨 두었다가 ✕ 로 그대로 돌아온다) */
  box.innerHTML = `
    ${scChipRow('cm-boards', cmChipsHtml(), cmFindBtnHtml() + scSlotBtn('data-cm="board-sheet"', '게시판', 0))}
    <div id="cm-find" class="sc-find" hidden></div>
    <div id="cm-list">${fresh ? cmListHtml(cm.posts) : scSkel(4)}</div>`;
  /* 쓰기 알약 글자는 고른 칩을 따른다(합격 후기 게시판 「후기 쓰기」 · 공고 이야기는 없음 · S7) — 칩을 바꾸는 길(cmPick · 늦게 받은 게시판 표)은 scRenderTab 을 지나지 않는다(R3 검토) */
  if (typeof scDrawFab === 'function') scDrawFab();
  /* 찾기가 열려 있었다(탭을 오갔다 · 당겨서 새로고침) — 찾던 말 그대로 다시 연다(목록은 그 밑에서 받는다) */
  if (cm.find) cmFindDraw(false);
  if (fresh) { cmListDone(); return Promise.resolve(); }   // 탭을 오갔다 — 30초 안의 사본을 그대로(S2 · 다시 받는 길은 당겨서 새로고침)
  return cmLoadPosts().then((posts) => {
    const el = document.getElementById('cm-list');
    if (!el || sc.tab !== 'board') return;
    el.innerHTML = cm.postsErr ? scLoadFail(cm.postsErr) : cmListHtml(posts);
    cmListDone();
  });
}

/* ---------------- 찾기 (BD-08 · S2 — 칩 줄 오른쪽 칸의 돋보기) ----------------
   시트가 아니라 **목록 자리**가 찾기로 바뀐다(칩 줄 아래 · 목록은 숨겨 두고 ✕·Esc 로 보던 자리 그대로 돌아온다).
   입력칸(2자부터 · 치다가 0.3초 쉬면 · Enter 면 바로) · 범위 칩 「{지금 게시판}」·「모든 게시판」(게시판 칩에서 열었을 때만 — 인기·내 활동에서 열면 모든 게시판) ·
   결과 = 목록 줄 30개(섞인 목록 꼴 — 게시판 이름 줄 · 최신순 · 찾은 말 굵게) · 빈 결과 「「{말}」 글이 없어요」 + (좁혀 찾았으면) 「모든 게시판에서 찾기」 ·
   최근 찾은 말은 이 기기 메모리에만(앱을 닫으면 사라진다).
   🔴 묻는 말은 글자 그대로 큰따옴표 안에(PostgREST or=(…) — 쉼표·괄호가 질의 문법을 깨지 않게) · `*`·`%`·`,`·`(`·`)` 는 지우고 `\`·`"` 는 이스케이프한다 ·
   본문은 창이 자른 칸만 찾는다(잠긴 후기의 가린 뒤쪽은 서버에 있어도 이 질의에 안 걸린다 — 0011 cm_posts_v) · 숨긴 글은 결과에서도 뺀다(BD-13) */
const CM_FIND_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';
function cmFindBtnHtml() {
  return `<button type="button" class="sc-find-btn" id="cm-find-btn" data-cm="find" aria-label="찾기" aria-controls="cm-find" aria-expanded="${!!cm.find}">${CM_FIND_SVG}</button>`;
}
/* 찾을 말 — 질의 문법에 쓰이는 글자(* % , ( ))는 지운다 · 여러 칸은 하나로 */
function cmFindTerm(q) { return String(q || '').replace(/[*%,()]/g, '').replace(/\s+/g, ' ').trim(); }
/* 찾은 말 굵게 — 🔴 원문에서 자리를 찾고 조각마다 esc 한 뒤 감싼다(esc 한 글자에서 찾으면 「amp」 같은 말이 &amp; 안에 걸려 태그가 깨진다) · 영문 대소문자는 가리지 않는다(길이가 그대로인 ASCII 만 낮춘다) */
function cmHit(text, term) {
  const s = String(text || ''), t = String(term || '');
  if (!t) return esc(s);
  const low = (x) => x.replace(/[A-Z]/g, (c) => c.toLowerCase());
  const hay = low(s), needle = low(t);
  let out = '', i = 0, k = hay.indexOf(needle);
  while (k >= 0) {
    out += esc(s.slice(i, k)) + `<b class="sc-hit">${esc(s.slice(k, k + t.length))}</b>`;
    i = k + t.length;
    k = hay.indexOf(needle, i);
  }
  return out + esc(s.slice(i));
}
/* 연다 — 게시판 칩에서 열었으면 범위 칩 둘(그 게시판 · 모든 게시판 — 처음은 그 게시판) · 인기·내 활동에서 열면 모든 게시판. 보던 자리를 적어 두고 맨 위로 */
function cmFindOpen() {
  const b = /^\d+$/.test(String(cm.pick)) ? cmBoard(cm.pick) : null;
  const onBoard = !!(b && b.status === 'open');
  cm.find = { q: '', term: '', scope: onBoard ? 'board' : 'all', board: onBoard ? Number(b.id) : null, rows: null, err: null, busy: false, seq: 0, y: appScroller().scrollTop, timer: null };
  cmFindDraw(true);
  appScrollTo(0);
}
/* 찾기 자리를 그린다 — focusInput 이면 입력칸에 초점(열 때) */
function cmFindDraw(focusInput) {
  const f = cm.find, box = document.getElementById('cm-find'), list = document.getElementById('cm-list');
  if (!f || !box) return;
  const b = f.board ? cmBoard(f.board) : null;
  box.hidden = false;
  if (list) list.hidden = true;
  const btn = document.getElementById('cm-find-btn');
  if (btn) btn.setAttribute('aria-expanded', 'true');
  const scope = b ? `<div class="chip-group sc-find-scope" id="cm-find-scope" role="group" aria-label="찾을 곳">${[['board', b.name], ['all', '모든 게시판']].map(([v, l]) =>
    `<button type="button" class="chip ${f.scope === v ? 'active' : ''}" aria-pressed="${f.scope === v}" data-cm="find-scope" data-v="${v}">${esc(l)}</button>`).join('')}</div>` : '';
  box.innerHTML = `
    <div class="sc-find-bar" role="search" aria-label="게시판 글 찾기">
      <input type="search" id="cm-find-q" maxlength="40" placeholder="글 찾기" aria-label="찾을 말" autocomplete="off" enterkeyhint="search" value="${esc(f.q)}" />
      <button type="button" class="sc-find-x" data-cm="find-off" aria-label="찾기 닫기">✕</button>
    </div>
    ${scope}
    <div id="cm-find-out"></div>`;
  cmFindOut();
  if (focusInput) { const q = document.getElementById('cm-find-q'); if (q) q.focus({ preventScroll: true }); }
  /* 다시 연 찾기(탭을 오감 · 당겨서 새로고침이 결과를 비웠다) — 찾던 말이 있으면 다시 묻는다 */
  if (f.rows === null && !f.busy && Array.from(cmFindTerm(f.q)).length >= CM_FIND_MIN) cmFindRun();
}
/* 결과 자리 — 찾을 말이 짧으면 최근 찾은 말 · 묻는 중이면 뼈대 · 못 받았으면 까닭 + 다시 불러오기 · 없으면 무엇이 없는지 한 줄 + 넓히기 · 있으면 목록 */
function cmFindOut() {
  const f = cm.find, out = document.getElementById('cm-find-out');
  if (!f || !out) return;
  const term = cmFindTerm(f.q);
  if (Array.from(term).length < CM_FIND_MIN) {
    out.innerHTML = cm.recent.length ? `<div class="sc-find-recent" role="group" aria-label="최근 찾은 말">${cm.recent.map((w) =>
      `<span class="sc-recent"><button type="button" class="sc-recent-go" data-cm="find-recent" data-v="${esc(w)}">${esc(w)}</button><button type="button" class="sc-recent-x" data-cm="find-forget" data-v="${esc(w)}" aria-label="${esc(w)} 지우기">✕</button></span>`).join('')}</div>` : '';
    return;
  }
  if (f.busy && f.rows === null) { out.innerHTML = scSkel(3); return; }
  if (f.err) { out.innerHTML = `<div class="empty" role="alert">${esc(scErrText(f.err))}<button type="button" class="btn btn-outline btn-empty" data-cm="find-retry">다시 불러오기</button></div>`; return; }
  const rows = (f.rows || []).filter((p) => p && !cmIsHidden(p.id));
  if (!rows.length) {
    out.innerHTML = scEmpty(`「${f.term || term}」 글이 없어요`, f.scope === 'board' && f.board ? { label: '모든 게시판에서 찾기', attrs: 'data-cm="find-all"' } : null);
    return;
  }
  const refs = cmRefResolver();
  out.innerHTML = `<div role="list" aria-label="찾은 글">${rows.map((p) => `<div role="listitem">${cmPostRowHtml(p, 0, { mixed: true, refs, hit: f.term || term })}</div>`).join('')}</div>`;
}
/* 묻는다 — 늦게 온 답은 그 찾기가 아직 그 말일 때만 그린다(f.seq) */
async function cmFindRun() {
  const f = cm.find;
  if (!f) return;
  clearTimeout(f.timer);
  const term = cmFindTerm(f.q);
  if (Array.from(term).length < CM_FIND_MIN) { f.rows = null; f.err = null; f.busy = false; cmFindOut(); return; }
  const seq = f.seq = (f.seq || 0) + 1;
  f.busy = true; f.rows = null; f.err = null;
  cmFindOut();
  /* ① LIKE 글자 그대로 — `\`(LIKE 이스케이프)·`_`(아무 한 글자)는 앞에 `\`(R9 검토 — 「__」 로 찾으면 두 글자 넘는 글이 전부 나왔다) ② PostgREST 따옴표 안 이스케이프(`\` `"`) */
  const lit = term.replace(/[\\_]/g, '\\$&').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  let q = `select=${CM_POST_COLS}&status=eq.open&or=${encodeURIComponent(`(title.ilike."*${lit}*",body.ilike."*${lit}*")`)}&order=id.desc&limit=${CM_FIND_LIMIT}`;
  if (f.scope === 'board' && f.board) q += `&board_id=eq.${Number(f.board)}`;
  const res = await scList('cm_posts_v', q);
  if (cm.find !== f || f.seq !== seq) return;
  f.busy = false;
  f.err = res.ok ? null : res;
  f.rows = res.ok && Array.isArray(res.json) ? res.json : [];
  f.term = term;
  if (res.ok) cm.recent = [term, ...cm.recent.filter((w) => w !== term)].slice(0, CM_RECENT_MAX);
  cmFindOut();
  if (res.ok) scSay(`찾은 글 ${(f.rows || []).filter((p) => p && !cmIsHidden(p.id)).length}개`);
}
/* 칠 때마다 — 0.3초 쉬면 묻는다(짧아지면 결과를 지우고 최근 찾은 말) */
function cmFindInput(el) {
  const f = cm.find;
  if (!f) return;
  f.q = String(el.value || '');
  clearTimeout(f.timer);
  if (Array.from(cmFindTerm(f.q)).length < CM_FIND_MIN) { f.seq++; f.rows = null; f.err = null; f.busy = false; cmFindOut(); return; }
  f.timer = setTimeout(() => { if (cm.find === f) cmFindRun(); }, CM_FIND_WAIT_MS);
}
/* 닫는다 — 목록을 다시 보이고 보던 자리로 · 초점은 돋보기(✕ 가 사라진다) */
function cmFindOff() {
  const f = cm.find;
  if (!f) return;
  clearTimeout(f.timer);
  cm.find = null;
  const box = document.getElementById('cm-find'), list = document.getElementById('cm-list'), btn = document.getElementById('cm-find-btn');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  if (list) list.hidden = false;
  appScrollTo(f.y || 0);
  if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.focus({ preventScroll: true }); }
}
/* 범위를 바꾼다 — 같은 말로 다시 묻는다 · 초점은 고른 칩 */
function cmFindScope(v) {
  const f = cm.find;
  if (!f || (v !== 'board' && v !== 'all')) return;
  f.scope = v;
  document.querySelectorAll('#cm-find-scope .chip').forEach((c) => { const on = c.dataset.v === v; c.classList.toggle('active', on); c.setAttribute('aria-pressed', String(on)); });
  cmFindRun();
}
/* 목록 — 줄은 목록 항목으로 감싼다(낭독기가 「목록, n개 항목」을 읽는다 · S14) · 숨긴 글은 빼고(BD-13) · 비었으면 무엇이 비었는지 한 줄(S9 — 권유 문장 없음 · 쓰기는 떠 있는 알약이 한다).
   o: { mixed, empty, ref } — 공고 모아 보기(ref)는 섞인 목록이고 「새 댓글」 꼬리표가 없다 */
function cmListHtml(posts, o) {
  const opts = o || {};
  const mute = !opts.ref && cm.pick === 'hot' ? cmMuted() : [];   // 「인기에서 빼기」 한 게시판(BD-13) — 묻는 데서도 빼지만 사본에 남은 줄까지
  const list = (posts || []).filter((p) => p && !cmIsHidden(p.id) && !mute.includes(String(p.board_id)));
  if (!list.length) {
    return scEmpty(opts.empty || (cm.pick === 'hot' ? '이번 주 글이 아직 없어요' : cm.pick === 'mine' ? '아직 쓴 글이 없어요' : cm.pick === 'commented' ? '댓글 단 글이 없어요'
      : cm.pick === 'saved' ? '저장한 글이 없어요' : cm.pick === 'follow' ? '따라가는 글이 없어요' : '글이 아직 없어요'));
  }
  const refs = cmRefResolver();
  const mixed = opts.mixed != null ? opts.mixed : cmMixed();
  return `<div role="list">${list.map((p) => `<div role="listitem">${cmPostRowHtml(p, opts.ref ? 0 : cmRowNew(p), { mixed, refs, noRef: !!opts.ref })}</div>`).join('')}</div>`;
}
/* 「내 글」·「따라가는 글」 보기 — 그 글의 새 댓글 수(S12 ③ · BD-06 · BD-17) · 그린 뒤 본 것으로 적는다(cmListDone) */
function cmRowNew(p) {
  if ((cm.pick !== 'mine' && cm.pick !== 'follow') || !sc.seen) return 0;
  const book = cm.pick === 'mine' ? sc.seen.cm : sc.seen.fl;
  const was = book && book[p.id] != null ? Number(book[p.id]) : null;
  return was != null ? Math.max(0, (Number(p.comment_count) || 0) - was) : 0;
}
/* 목록을 그린 뒤 — 「내 글」·「따라가는 글」이면 새 댓글을 본 것으로 · 방금 올린 글이면 맨 위로 가서 그 줄을 2초 강조(S7 · BD-10) */
function cmListDone() {
  if (cm.pick === 'mine' && Array.isArray(cm.posts) && typeof scNewsSeenPost === 'function') cm.posts.forEach((p) => scNewsSeenPost(Object.assign({}, p, { mine: true })));
  if (cm.pick === 'follow' && Array.isArray(cm.posts) && typeof scNewsSeenPost === 'function') cm.posts.forEach((p) => scNewsSeenPost(p));
  if (cm.flash) {
    const el = document.querySelector(`#cm-list .sc-post[data-id="${Number(cm.flash)}"]`);
    if (el) { appScrollTo(0); scFlash(el); cm.flash = null; }
  }
}

/* 고른 칩을 이 기기에 기억한다(BD-14 · S2 — 계정마다) */
function cmSavePick() { if (typeof scStoreSet === 'function') scStoreSet('cm-pick', cm.pick); }
/* 기억한 칩을 되살린다 — 아는 꼴(인기 · 내 활동 셋 · 게시판 번호)만. 그 게시판이 사라졌으면 cmRender 가 인기로 돌린다 */
function cmRestorePick() {
  const v = typeof scStoreGet === 'function' ? scStoreGet('cm-pick') : null;
  cm.pick = v === 'hot' || CM_VIEWS[v] || /^\d{1,12}$/.test(String(v || '')) ? v : 'hot';
}
/* 칩을 고른다 — 칩 줄은 다시 그려지므로 칩(또는 시트)에서 고른 것이면 초점을 새로 고른 칩에 둔다(키보드·낭독기가 문서 맨 앞으로 떨어지지 않게) */
function cmPick(v, refocus) {
  const keep = refocus || !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#cm-boards'));
  if (cm.find) { clearTimeout(cm.find.timer); cm.find = null; }   // 칩을 바꾸면 찾기를 닫는다(그 칩의 목록으로 — 범위 칩은 연 자리의 게시판을 따른다)
  cm.pick = v;
  cm.posts = null;
  cmSavePick();
  cmRender();
  if (keep) { const c = document.querySelector('#cm-boards .chip.active'); if (c) c.focus({ preventScroll: true }); }
}
const CM_PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 3.5h6l-1 5.5 3.5 3.5v1.5H13v6.5l-1 1.5-1-1.5V14H6.5v-1.5L10 9z"/></svg>';
/* 「게시판 ›」 시트(BD-02 두 층 — 칩 줄 오른쪽 칸 · S2):
     ① 내 활동 세 줄(내 글 — 새 댓글 점 · 댓글 단 글 · 저장한 글 — 고르면 칩 줄 맨 앞 「○○ ✕」)
     ② 「우리 학교」(학교별 게시판 · 우리 학교만 게시판) / 「모든 학교」 두 묶음 — 줄 = 이름 + 설명 한 줄 + 새 글 점 · 오른쪽 고정 단추(aria-pressed · 칩 줄에 붙고 빠진다)
     ③ 맨 아래 내 게시판 신청 상태(기다림 / 거절 · 까닭 + 닫기 — 닫은 것은 이 기기에 적어 다시 안 보인다) · 「게시판 만들기」.
   🔴 목록 위에 깔던 정보 띠(「승인을 기다리고 있어요」)는 여기로 옮겼다 — 목록 위 상태 줄은 '지금 할 일' 하나만(S1).
   🔴 한 줄 안에 단추 둘(그 게시판으로 · 고정)이다 — 줄 전체를 단추 하나로 감싸면 고정 단추가 단추 안 단추가 된다(S3 '줄 안에 다른 단추 없음'은 피드 줄의 규칙) */
function cmBoardsSheet() {
  const open = (cm.boards || []).filter((b) => b.status === 'open');
  const ours = open.filter((b) => b.partition || b.school_only), others = open.filter((b) => !b.partition && !b.school_only);
  const pins = cmPins(), mute = cmMuted();
  /* 새 댓글 점 — 내 글(BD-06) · 따라가는 글(BD-17)을 갈라서(새 소식 장부 한 곳 — scNewsItems 의 갈 곳으로 가른다) */
  const news = typeof scNewsItems === 'function' && sc.news && sc.me ? scNewsItems() : [];
  const act = (v, name, dot) => {
    const on = String(cm.pick) === v;
    return `<button type="button" class="sc-row sc-row-go${on ? ' on' : ''}" data-cm="board-pick" data-v="${esc(v)}"${on ? ' aria-current="true"' : ''}>
      <span class="sc-row-main"><b>${esc(name)}${dot ? `<span class="sc-dot" role="img" aria-label="${esc(dot)}"></span>` : ''}</b></span><span class="sc-go" aria-hidden="true">›</span></button>`;
  };
  /* 게시판 줄 = 그 게시판으로 가는 단추 + 고정 단추 + ⋮(「인기에서 빼기」 · BD-13 — 메뉴는 이 시트를 갈아 끼우고 「닫기」가 이 시트로) · 뺀 게시판은 이름 밑 작은 「인기 제외」 */
  const brow = (x) => {
    const on = String(cm.pick) === String(x.id), pinned = pins.includes(String(x.id)), muted = mute.includes(String(x.id));
    return `<div class="sc-brow">
      <button type="button" class="sc-row sc-row-go${on ? ' on' : ''}" data-cm="board-pick" data-v="${Number(x.id)}"${on ? ' aria-current="true"' : ''}>
        <span class="sc-row-main"><b>${esc(x.name)}${cmBoardHasNew(x) ? '<span class="sc-dot" role="img" aria-label="새 글"></span>' : ''}</b>${muted ? '<small class="sc-mute-tag">인기 제외</small>' : ''}${x.description ? `<small>${esc(x.description)}</small>` : ''}</span></button>
      <button type="button" class="sc-pin" data-cm="pin" data-v="${Number(x.id)}" aria-pressed="${pinned}" aria-label="${esc(x.name)} 고정">${CM_PIN_SVG}</button>
      ${scMoreBtn(`data-cm="board-more" data-v="${Number(x.id)}"`, `${x.name} 더 보기`)}</div>`;
  };
  const closed = cmReqClosed();
  const reqs = (cm.boards || []).filter((b) => b.mine && (b.status === 'pending' || (b.status === 'rejected' && !closed.includes(String(b.id)))));
  const html = `
    <h3 class="sheet-title">게시판</h3>
    <h4 class="sc-h">내 활동</h4>
    <div class="sc-rows">${act('mine', CM_VIEWS.mine, news.some((x) => x.go === 'board-mine') ? '새 댓글' : '')}${act('commented', CM_VIEWS.commented)}${act('saved', CM_VIEWS.saved)}${act('follow', CM_VIEWS.follow, news.some((x) => x.go === 'board-follow') ? '새 댓글' : '')}</div>
    ${cm.boards === null ? scLoadFail(cm.boardsErr || {}, true) : `
      ${ours.length ? `<h4 class="sc-h">우리 학교</h4><div class="sc-rows">${ours.map(brow).join('')}</div>` : ''}
      ${others.length ? `<h4 class="sc-h">모든 학교</h4><div class="sc-rows">${others.map(brow).join('')}</div>` : ''}`}
    ${reqs.map((x) => `<p class="sc-req" data-req="${Number(x.id)}"><span>${esc(x.name)} · ${x.status === 'pending' ? '승인 기다림' : '거절' + (x.reject_reason ? ' · ' + esc(x.reject_reason) : '')}</span>${x.status === 'rejected' ? `<button type="button" class="btn-link" data-cm="req-close" data-v="${Number(x.id)}" aria-label="${esc(x.name)} 신청 닫기">닫기</button>` : ''}</p>`).join('')}
    <button type="button" class="btn btn-outline sc-wide" data-cm="board-new">게시판 만들기</button>`;
  return scSheet(html, () => cmBoardsSheet());
}
/* 고정 단추 — 그 자리의 눌림만 바꾸고(초점 그대로 · 시트를 다시 그리지 않는다) 뒤의 칩 줄을 고친다 */
function cmPinPress(b) {
  const on = cmPinToggle(b.dataset.v);
  b.setAttribute('aria-pressed', String(on));
  cmDrawChips();
}
/* 거절된 신청 줄 닫기 — 그 줄을 지우고 초점은 「게시판 만들기」로(지운 줄의 단추에 남지 않게) */
function cmReqDismiss(b) {
  cmReqClose(b.dataset.v);
  const line = b.closest('.sc-req'), sheet = b.closest('.sc-sheet');
  if (line) line.remove();
  const next = sheet && sheet.querySelector('[data-cm="board-new"]');
  if (next) next.focus({ preventScroll: true });
}
/* 게시판 줄 ⋮ — 메뉴 한 줄 「인기에서 빼기」/「인기에 다시 넣기」(BD-13 · S8 메뉴 꼴). 이 시트를 갈아 끼우고 「닫기」가 이 시트로(S4 — 시트 위 시트 없음) */
function cmBoardMore(id) {
  const b = cmBoard(id);
  if (!b) return;
  const muted = cmMuted().includes(String(b.id));
  scMenu([{ label: muted ? '인기에 다시 넣기' : '인기에서 빼기', attrs: `data-cm="board-mute" data-v="${Number(b.id)}"` }], () => cmBoardsSheet(),
    { title: `${b.name} 메뉴`, head: `<p class="sc-menu-for">${esc(b.name)}</p>` });
}
/* 「인기에서 빼기」 — 이 기기에서만(그 게시판 칩에서는 그대로 보인다) · 메뉴를 내리면 다시 그린 「게시판 ›」 시트(그 줄에 「인기 제외」) · 초점은 그 줄의 ⋮ ·
   보던 목록이 인기면 새로 받는다(빼고 50줄을 채운다 — 다시 넣으면 그 게시판 글이 돌아온다) */
function cmBoardMute(id) {
  const n = Number(id);
  const on = cmMuteToggle(n);
  scMenuDone();
  const more = document.querySelector(`#detail-sheet [data-cm="board-more"][data-v="${n}"]`);
  if (more) more.focus({ preventScroll: true });
  scSay(on ? '인기에서 뺐어요' : '인기에 다시 넣었어요');
  if (cm.pick === 'hot') { cm.posts = null; cm.at = 0; if (sc.tab === 'board' && document.getElementById('cm-list')) cmRender(); }
}

/* ---------------- 공고 모아 보기 — #screen-cref (BD-05 · S13) ----------------
   공고 시트 「이야기」의 「전체 보기」가 연다 · ‹ = 그 공고 시트(보던 자리 — scNav 가 떠 있던 시트를 다시 여는 법을 적는다).
   🔴 전에는 커뮤니티 탭(공고 칩)으로 가 아래 탭이 바뀌고 공고로 돌아갈 길이 없었다(synthesis S13).
   머리 = 공고 이름(🔴 앱 자료 — 공고 시트가 붙일 때 앱 자료에서 적은 이름 · 서버 ref_title 이 아니다) · 둘째 줄 「이야기」 · 줄 = S3 피드 줄(섞인 목록 — 게시판 이름) ·
   쓰기는 가운데 알약 「이야기 쓰기」(scFabAction).
   (재설계 R5 · RC-08 · S13) 활동 공고는 글자 탭 둘 「이야기 · 팀원 모집」(장학 공고는 이야기만 — 팀원 모집은 활동 공고에만 · 둘째 줄 「이야기」는 탭이 없을 때만) ·
   공고 시트 「팀원 모집」의 「전체 보기」는 팀원 모집 탭으로 연다 · 그 탭의 칸은 social-team.js tmRefDraw 가 채우고 알약은 「모집 글 쓰기」 · 고른 탭은 공고마다 기억(이 세션) */
function cmRefKey(ref) { return `ref:${ref.kind}:${ref.id}`; }
function cmRefTab(ref) { return ref && ref.kind === 'activity' && cm.refTabs && cm.refTabs[cmRefKey(ref)] === 'team' ? 'team' : 'talk'; }
function cmRefOpen(ref, from, tab) {
  if (!ref || !ref.kind || !ref.id) return;
  const r = { kind: String(ref.kind), id: String(ref.id), title: String(ref.title || '') };
  if (!cm.refTabs) cm.refTabs = {};
  cm.refTabs[cmRefKey(r)] = r.kind === 'activity' && tab === 'team' ? 'team' : 'talk';
  scNav('cref', { key: cmRefKey(r), draw: (o) => cmRefDraw(r, o), from });
}
/* 탭 줄(활동 공고만) — 고른 칸만 Tab 차례 · 화살표는 social.js 의 탭 손잡이(.sc-subtabs) */
function cmRefTabsHtml(tab) {
  return `<div class="sc-subtabs" role="tablist" aria-label="공고 모아 보기">${[['talk', '이야기'], ['team', '팀원 모집']].map(([k, l]) =>
    `<button type="button" role="tab" id="cref-tab-${k}" class="sc-subtab${tab === k ? ' active' : ''}" aria-selected="${tab === k}" aria-controls="cref-pane" tabindex="${tab === k ? 0 : -1}" data-cm="ref-tab" data-v="${k}">${l}</button>`).join('')}</div>`;
}
async function cmRefDraw(ref, o) {
  const opts = o || {};
  const key = cmRefKey(ref);
  const known = cmRefResolver()(ref.kind, ref.id);
  const tabbed = ref.kind === 'activity';
  const tab = cmRefTab(ref);
  scPageHead('cref', (known && known.name) || ref.title || '공고 이야기', tabbed ? '' : '이야기');
  if (!cm.refView || cm.refView.key !== key) cm.refView = { key, ref, posts: null, err: null, seq: 0 };
  const v = cm.refView;
  const body = document.getElementById('cref-body');
  if (!body) return;
  /* 판 — (활동 공고) 탭 줄 + 칸 하나. 당겨서 새로고침(quiet)은 판을 두고 칸만 다시 받는다 */
  if (!document.getElementById('cref-pane') || !opts.quiet || !!body.querySelector('.sc-subtabs') !== tabbed) {
    body.innerHTML = `${tabbed ? cmRefTabsHtml(tab) : ''}<div id="cref-pane"${tabbed ? ` role="tabpanel" aria-labelledby="cref-tab-${tab}"` : ''}></div>`;
  }
  if (typeof scDrawFab === 'function') scDrawFab();
  if (tab === 'team' && typeof tmRefDraw === 'function') { v.seq = (v.seq || 0) + 1; return tmRefDraw(ref, opts); }
  const pane = document.getElementById('cref-pane');
  const had = Array.isArray(v.posts) && !v.err;
  if (pane && !(opts.quiet && had && pane.querySelector('#cref-list'))) pane.innerHTML = scSkel(4);
  const seq = v.seq = (v.seq || 0) + 1;
  const [res] = await Promise.all([
    scList('cm_posts_v', `select=${CM_POST_COLS}&limit=50&status=eq.open&ref_kind=eq.${encodeURIComponent(ref.kind)}&ref_id=eq.${encodeURIComponent(ref.id)}&order=id.desc`),
    cm.boards ? null : cmLoadBoards(),   // 학교가 섞이는 게시판인지(줄의 학교 이름) · 쓰기 알약
  ]);
  if (v.seq !== seq || cm.refView !== v || typeof currentScreen === 'undefined' || currentScreen !== 'cref' || cmRefTab(ref) !== 'talk') return;
  if (!res.ok && opts.quiet && had) { toast(scErrText(res)); return; }   // 당겨서 새로고침이 못 받았다 — 알던 목록을 비우지 않는다(R3 · 못 받음을 굳히지 않는다)
  v.err = res.ok ? null : res;
  v.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  const box = document.getElementById('cref-pane');
  if (box) box.innerHTML = v.err ? scLoadFail(v.err) : `<div id="cref-list">${cmListHtml(v.posts, { mixed: true, ref: true, empty: '아직 이야기가 없어요' })}</div>`;
  if (cm.flash) { const el = document.querySelector(`#cref-list .sc-post[data-id="${Number(cm.flash)}"]`); if (el) { appScrollTo(0); scFlash(el); cm.flash = null; } }
  if (typeof scDrawFab === 'function') scDrawFab();
  if (opts.scroll != null) appScrollTo(opts.scroll);
}
/* 탭을 바꾼다 — 그 칸만 새로 받고 알약 글자를 바꾼다(이야기 쓰기 ↔ 모집 글 쓰기) · 초점은 고른 탭에 남는다 */
function cmRefTabPick(b) {
  const v = cm.refView;
  if (!v || !v.ref || b.getAttribute('aria-selected') === 'true') return;
  if (!cm.refTabs) cm.refTabs = {};
  cm.refTabs[cmRefKey(v.ref)] = b.dataset.v === 'team' ? 'team' : 'talk';
  cmRefDraw(v.ref, {});
  const t = document.getElementById('cref-tab-' + cmRefTab(v.ref));
  if (t) t.focus({ preventScroll: true });
}

/* ---------------- 글 보기 ---------------- */
async function cmFetchPost(id) {
  const [pr, cr] = await Promise.all([
    scList('cm_posts_v', `id=eq.${Number(id)}&select=${CM_POST_COLS},body,bumped_at`),
    scList('cm_comments_v', `post_id=eq.${Number(id)}&select=id,parent_id,body,name,by_author,status,created_at,mine,accepted&order=id.asc`),
  ]);
  if (!pr.ok) return { err: pr };
  const p = Array.isArray(pr.json) ? pr.json[0] : null;
  return p ? { p, comments: cr.ok && Array.isArray(cr.json) ? cr.json : [] } : { err: null };
}
/* 게시판이 누구에게 보이나 — 글 화면 머리의 둘째 줄. 학교별로 나뉘거나 우리 학교만 보는 게시판이면 내 학교, 아니면 「모든 학교」 */
function cmBoardScope(b) {
  if (!b) return '';
  if (b.partition || b.school_only) return (sc.me && sc.me.school) || '';
  return '모든 학교';
}
/* 글을 연다 — 시트가 아니라 **글 화면**(#screen-cpost · 재설계 R1 · D2 · BD-01). 어디서 열었든(목록 · 공고 시트 · 공고 모아 보기) ‹ 는 그 자리로(scNavBack).
   from — 누른 줄(돌아오면 초점이 그리로 · 아이폰은 누른 단추에 초점을 주지 않아 document.activeElement 로는 모른다) */
function cmOpenPost(id, from) {
  const pid = Number(id);
  if (!pid) return;
  scNav('cpost', { key: 'post:' + pid, draw: (o) => cmShowPost(pid, o), from });
}
/* 글 화면에 그린다 — 머리줄·아래 줄은 바로(목록에서 연 글이면 게시판 이름을 이미 안다), 몸은 뼈대로 먼저 열고(F3) 받아 오는 대로 채운다.
   o.quiet — 뼈대 없이 그 자리에서 다시 받는다(차단 뒤) · o.scroll — 다 그린 뒤 그 자리로(덮인 화면으로 돌아올 때) */
async function cmShowPost(pid, o) {
  const opts = o || {};
  const seq = cm.seq = (cm.seq || 0) + 1;
  const known = (cm.posts || []).find((x) => x.id === pid) || ((cm.refView && cm.refView.posts) || []).find((x) => x.id === pid) || ((cm.find && cm.find.rows) || []).find((x) => x && x.id === pid)
    || (cm.post && cm.post.id === pid ? cm.post : null);
  if (known) scPageHead('cpost', known.board_name, cmBoardScope(cmBoard(known.board_id)));
  else if (!opts.quiet) scPageHead('cpost', '글', '');   // 그 자리에서 다시 받을 때(차단 뒤 — 사본이 비었다)는 지금 머리를 그대로 둔다
  const body = document.getElementById('cpost-body'), foot = document.getElementById('cpost-foot'), acts = document.getElementById('cpost-acts');
  if (!opts.quiet) {
    if (acts) acts.innerHTML = '';   // ⋮ 는 글을 받은 뒤에(내 글인지 알아야 메뉴가 정해진다)
    if (body) body.innerHTML = scSkel(4);
    /* 아래 줄도 바로(S6 「뼈대는 몸만」) — 받는 동안은 꺼진 댓글 줄 · 받은 뒤 cmDrawPost 가 쓸 수 있는 줄로 바꾼다(잠긴 후기·내려간 글이면 한 줄) */
    if (foot) { delete foot.dataset.id; foot.hidden = false; foot.innerHTML = cmCmtFormHtml(pid, true, true); }
  }
  /* 게시판 표(익명 · 질문 게시판인지)와 내 확인 상태(머리의 학교 · 닉네임)도 함께 — 공고 시트에서 바로 열면 아직 안 받았다.
     🔴 게시판 표 없이 그리면 「익명으로」 칸이 안 생겨 댓글이 닉네임으로 나갔다(공고 시트에서 처음 연 글 · R1 에서 찾음) */
  const [d] = await Promise.all([cmFetchPost(pid), cm.boards ? null : cmLoadBoards(), sc.meLoaded ? null : scLoadMe()]);
  if (cm.seq !== seq || typeof currentScreen === 'undefined' || currentScreen !== 'cpost') return;   // 그새 나갔거나 다른 글을 열었다
  if (!d.p) {
    cm.post = null;
    if (acts) acts.innerHTML = '';
    if (foot) { foot.hidden = true; foot.innerHTML = ''; delete foot.dataset.id; }
    /* 못 받은 것과 볼 수 없는 것은 다른 얼굴이다(13-1) — 까닭 + 다시 불러오기 / 「볼 수 없는 글이에요」 + 목록으로(S9 · BD-11) */
    if (body) body.innerHTML = d.err ? scLoadFail(d.err)
      : '<div class="empty" role="status">볼 수 없는 글이에요<button type="button" class="btn btn-outline btn-empty" data-sc="nav-back">목록으로</button></div>';
    return;
  }
  cm.post = d.p;
  cm.comments = d.comments;
  cm.replyTo = null;
  cmDrawPost();
  cmPatchRow(d.p);   // 목록의 그 줄(추천·댓글 수 …)도 새 값으로 — 돌아가면 목록을 다시 받지 않으니까
  if (typeof scNewsSeenPost === 'function') scNewsSeenPost(d.p);   // 내 글·따라가는 글을 열었다 — 그 글의 새 댓글은 본 것(S12 「그 줄을 열면 그 줄」)
  if (opts.scroll != null) appScrollTo(opts.scroll);
  cmHotLoad(d.p);   // 댓글 아래 같은 게시판 인기 글(BD-16) — 글을 그린 뒤 따로 받는다(글 그리기를 기다리게 하지 않는다)
}
/* 글 아래 같은 게시판 인기 글 셋(BD-16 · 당근 「동네 인기글」 꼴) — 이번 주 · 이 글과 숨긴 글을 빼고 · 셋이 안 되면 묶음째 숨긴다(미션·권유 배너는 넣지 않는다).
   🔴 늦게 온 답은 그 글이 아직 떠 있을 때만 그린다(번호로 본다 — 댓글을 달면 글 사본이 새것으로 바뀐다) */
const CM_HOT_N = 3;
async function cmHotLoad(p) {
  const b = p ? cmBoard(p.board_id) : null;
  if (!b || p.status !== 'open') { delete cm.hots[p ? p.id : 0]; cmHotFill(); return; }
  const since = encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString());
  const more = Math.min(12, CM_HOT_N + 1 + cmHidden().length);   // 숨긴 글을 빼고도 셋이 남게 조금 더
  const res = await scList('cm_posts_v', `select=id,title,like_count,comment_count&board_id=eq.${Number(b.id)}&status=eq.open&id=neq.${Number(p.id)}&created_at=gte.${since}&order=like_count.desc,comment_count.desc,id.desc&limit=${more}`);
  if (!(cm.post && cm.post.id === p.id) || typeof currentScreen === 'undefined' || currentScreen !== 'cpost') return;
  const rows = (res.ok && Array.isArray(res.json) ? res.json : []).filter((x) => x && Number(x.id) !== Number(p.id) && !cmIsHidden(x.id)).slice(0, CM_HOT_N);
  delete cm.hots[p.id];
  cm.hots[p.id] = { board: b.name, rows };
  const keys = Object.keys(cm.hots);
  if (keys.length > 10) delete cm.hots[keys[0]];   // 사본은 열 글까지(오래된 것부터 버린다)
  cmHotFill();
}
function cmHotHtml(p) {
  const h = p ? cm.hots[p.id] : null;
  if (!h || h.rows.length < CM_HOT_N) return '';
  return `<section class="sc-hotmore" id="cm-hotmore" aria-labelledby="cm-hotmore-h"><h4 class="sc-h" id="cm-hotmore-h">${esc(h.board)} 인기 글</h4>
    <div role="list">${h.rows.map((x) => {
      const nums = [Number(x.like_count) ? `추천 ${scN(x.like_count)}` : '', Number(x.comment_count) ? `댓글 ${scN(x.comment_count)}` : ''].filter(Boolean).join(' · ');
      return `<div role="listitem"><button type="button" class="sc-hot-row" data-cm="open" data-id="${Number(x.id)}"><span class="sc-hot-title">${esc(x.title)}</span>${nums ? `<small>${nums}</small>` : ''}</button></div>`;
    }).join('')}</div></section>`;
}
/* 그 자리만 고친다(글 몸을 다시 그리지 않는다 — 읽던 자리·초점 그대로) */
function cmHotFill() {
  const body = document.getElementById('cpost-body');
  if (!body || !cm.post) return;
  const old = document.getElementById('cm-hotmore'), html = cmHotHtml(cm.post);
  if (old) { if (html) old.outerHTML = html; else old.remove(); }
  else if (html) body.insertAdjacentHTML('beforeend', html);
}
/* 지금 글 화면에 이 글이 떠 있나 */
function cmPostLive(p) { return !!(p && cm.post === p && typeof currentScreen !== 'undefined' && currentScreen === 'cpost'); }
/* 열린 글을 **보던 자리 그대로** 새로 받는다(F4) — 댓글을 달거나 지운 뒤. toEnd 면 맨 아래(방금 단 댓글)로 */
async function cmRefreshPost(toEnd) {
  const p = cm.post;
  if (!cmPostLive(p)) return;
  const d = await cmFetchPost(p.id);
  if (!d.p || !cmPostLive(p)) return;
  const y = appScroller().scrollTop;
  cm.post = d.p;
  cm.comments = d.comments;
  cm.replyTo = null;
  cmDrawPost();
  cmPatchRow(d.p);
  if (typeof scNewsSeenPost === 'function') scNewsSeenPost(d.p);   // 내 글에 내가 단 댓글은 새 소식이 아니다
  appScrollTo(toEnd ? appScroller().scrollHeight : y);
}
/* 목록의 그 줄만 새 값으로 바꾼다(재설계 R1 · BD-01 「연 글의 바뀐 숫자만 그 줄에」) — 돌아가면 목록을 다시 받지 않으므로. 커뮤니티 목록 · 공고 모아 보기 둘 다.
   🔴 줄 단추는 그대로 두고 **속만** 바꾼다 — 단추를 갈아 끼우면(outerHTML) 그 글을 연 단추가 사라져 ‹ 로 돌아왔을 때 초점이 문서 맨 앞(BODY)으로 떨어졌다(R1 검토 · S14) */
function cmPatchRow(p) {
  if (!p) return;
  const keys = ['title', 'like_count', 'comment_count', 'liked', 'saved', 'best', 'bounty', 'accepted_id', 'status', 'preview', 'edited'];
  const patch = (arr) => {
    if (!Array.isArray(arr)) return null;
    const i = arr.findIndex((x) => x.id === p.id);
    if (i < 0) return null;
    arr[i] = Object.assign({}, arr[i], ...keys.filter((k) => k in p).map((k) => ({ [k]: p[k] })));
    return arr[i];
  };
  const swap = (sel, row, mixed, noRef, hit) => {
    const el = row && document.querySelector(sel);
    if (!el) return;
    const t = document.createElement('template');
    t.innerHTML = cmPostRowHtml(row, 0, { mixed, noRef, hit }).trim();
    if (t.content.firstElementChild) el.innerHTML = t.content.firstElementChild.innerHTML;
  };
  swap(`#cm-list .sc-post[data-id="${Number(p.id)}"]`, patch(cm.posts), cmMixed());
  swap(`#cref-list .sc-post[data-id="${Number(p.id)}"]`, patch(cm.refView && cm.refView.posts), true, true);
  swap(`#cm-find .sc-post[data-id="${Number(p.id)}"]`, patch(cm.find && cm.find.rows), true, false, cm.find && cm.find.term);   // 찾기 결과에서 연 글(BD-08)
}
/* 그 줄을 화면 목록에서 뺀다(지웠다 · 숨겼다) — 다 빠졌으면 목록을 새로 그려 「없어요」가 보이게. drop 이면 사본에서도 지운다(지운 글) */
function cmRowsGone(id, drop) {
  const n = Number(id);
  if (drop) {
    if (Array.isArray(cm.posts)) cm.posts = cm.posts.filter((x) => x.id !== n);
    if (cm.refView && Array.isArray(cm.refView.posts)) cm.refView.posts = cm.refView.posts.filter((x) => x.id !== n);
    if (cm.find && Array.isArray(cm.find.rows)) cm.find.rows = cm.find.rows.filter((x) => x && x.id !== n);
  }
  document.querySelectorAll(`#cm-list .sc-post[data-id="${n}"], #cref-list .sc-post[data-id="${n}"], #cm-find .sc-post[data-id="${n}"]`).forEach((el) => (el.closest('[role="listitem"]') || el).remove());
  const left = (sel) => !document.querySelector(`${sel} .sc-post`);
  if (sc.tab === 'board' && document.getElementById('cm-list') && left('#cm-list') && Array.isArray(cm.posts)) { const el = document.getElementById('cm-list'); el.innerHTML = cmListHtml(cm.posts); }
  if (document.getElementById('cref-list') && left('#cref-list') && cm.refView) { const el = document.getElementById('cref-list'); el.innerHTML = cmListHtml(cm.refView.posts, { mixed: true, ref: true, empty: '아직 이야기가 없어요' }); }
  if (cm.find && document.getElementById('cm-find-out') && left('#cm-find-out') && Array.isArray(cm.find.rows)) cmFindOut();   // 찾기 결과가 다 빠졌다 — 「… 글이 없어요」
}
/* 종(BD-17) — 그림만(이름 「새 댓글 알림」) · 눌림은 채운 그림 + 강조색(색만으로 가르지 않는다) · 누르는 자리 44px */
const CM_BELL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 16.5h11l-1.4-2.1V10a4.1 4.1 0 0 0-8.2 0v4.4z"/><path d="M10.3 19a1.9 1.9 0 0 0 3.4 0"/></svg>';
function cmBellHtml(p) {
  return `<button type="button" class="sc-bell" id="cm-bell" data-cm="follow" data-id="${Number(p.id)}" aria-pressed="${cmFollowOn(p)}" aria-label="새 댓글 알림">${CM_BELL_SVG}</button>`;
}
/* 종을 눌렀다 — 그 자리의 눌림만 바꾼다(초점 그대로 · 글을 다시 그리지 않는다) · 「따라가는 글」 보기의 사본은 버린다(다음에 열 때 새로) */
function cmFollowPress(b) {
  const p = cm.post && String(cm.post.id) === String(b.dataset.id) ? cm.post : null;
  if (!p) return;
  const on = cmFollowToggle(p);
  b.setAttribute('aria-pressed', String(on));
  scSay(on ? '새 댓글 알림을 켰어요' : '새 댓글 알림을 껐어요');
  if (cm.pick === 'follow') { cm.posts = null; cm.at = 0; }
}
function cmDropRow(id) { cmRowsGone(id, true); }
/* 댓글 하나 — 머리(이름 · 채택 · 시각 · 오른쪽 ⋮) / 본문 / 본문 아래 글자 단추는 **이어 가는 일만**(답글 · 채택). 신고·차단·지우기는 ⋮ 메뉴 안(S8 · BD-04 — 댓글 줄에 「신고」 글자를 두지 않는다).
   글쓴이 댓글은 이름을 강조색으로(by_author · BD-04).
   열리지 않은 자리(BD-11 · 0014 — 서버가 글자·이름을 비워 준다): 회색 한 줄만 · 이름·시각·⋮ 없음 · 그 밑 남의 답글은 그대로 —
     blocked = 내가 막은 사람의 댓글 · deleted = 지운 댓글(🔴 나를 막은 사람의 댓글도 서버가 이 얼굴로 준다 — 차단당한 사실이 드러나지 않게) · hidden = 신고로 내려간 댓글 */
function cmCommentHtml(c, p, b) {
  if (c.status !== 'open') {
    const t = c.status === 'blocked' ? '차단한 사람의 댓글이에요' : c.status === 'hidden' ? '내려간 댓글이에요' : '지운 댓글이에요';
    return `<div class="sc-cmt gone${c.parent_id ? ' reply' : ''}" role="listitem"><p class="sc-cmt-gone">${t}</p></div>`;
  }
  const acts = [c.parent_id ? '' : `<button type="button" class="btn-link sc-link-go" data-cm="reply" data-id="${Number(c.id)}" data-name="${esc(c.name)}">답글</button>`,
    p.mine && b && b.qna && !p.accepted_id && !c.mine ? `<button type="button" class="btn-link sc-link-go" data-cm="accept" data-id="${Number(c.id)}">채택</button>` : ''].join('');
  return `
    <div class="sc-cmt${c.parent_id ? ' reply' : ''}${c.accepted ? ' accepted' : ''}${c.by_author ? ' by-author' : ''}" role="listitem">
      <p class="sc-cmt-head"><b>${esc(c.name)}</b>${c.accepted ? '<span class="sc-tag ok">채택</span>' : ''}<small>${esc(scWhen(c.created_at))}</small>${scMoreBtn(`data-cm="cmt-menu" data-id="${Number(c.id)}"${c.mine ? ' data-mine="1"' : ''}`, '댓글 더 보기')}</p>
      <p class="sc-cmt-body">${esc(c.body)}</p>
      ${acts ? `<p class="sc-cmt-acts">${acts}</p>` : ''}
    </div>`;
}
/* 질문 게시판 글에 남의 답이 달렸나 — 고치기 잠금(BD-15 · 🔴 서버 post_edit 이 막는다 · 여기는 메뉴를 흐리게 하는 셈) — 지운 답은 세지 않는다 · 내가 막은 사람의 답도 답이다 */
function cmEditLocked(p, b) { return !!(p && b && b.qna && (cm.comments || []).some((c) => !c.mine && c.status !== 'deleted')); }
/* 끌어올리기를 오늘 했나 — 남은 시간(시간 · 올림) · 서버 규칙(0011 post_bump — 끌어올린 지 24시간 안이면 rate:bump)을 화면에서 짐작한다 */
function cmBumpWait(p) {
  const bu = p && p.bumped_at ? Date.parse(p.bumped_at) : NaN, cr = p && p.created_at ? Date.parse(p.created_at) : NaN;
  if (!(bu > 0) || !(cr > 0) || bu === cr) return 0;
  const left = bu + 86400000 - Date.now();
  return left > 0 ? Math.ceil(left / 3600000) : 0;
}
/* 글의 ⋮ 메뉴(S8 · BD-04) — 남의 글: 숨기기(BD-13 · 이 기기에서만 · 되돌리기 알림) · 신고 · 이 사람 차단(빨강 · 두 번) /
   내 글: 고치기(질문 글에 남의 답이 달리면 흐림 + 「답이 달려 고칠 수 없어요」 · BD-15) · 끌어올리기 · 토큰 n(모자라면 흐림 + 「토큰 받는 법」 · 오늘 했으면 흐림 + 「n시간 뒤에 다시」) · 지우기(맨 아래 · 빨강 · 두 번) */
function cmPostMenu() {
  const p = cm.post;
  if (!p) return;
  const id = Number(p.id);
  if (!p.mine) {
    scMenu([{ label: '숨기기', attrs: `data-cm="hide" data-id="${id}"` }, { label: '신고', attrs: `data-sc="report" data-type="post" data-id="${id}"` },
      { label: '이 사람 차단', attrs: `data-sc="block" data-type="post" data-id="${id}"`, danger: true }]);
    return;
  }
  const locked = cmEditLocked(p, cmBoard(p.board_id));
  const bump = scPrice('post.bump');
  const wait = cmBumpWait(p);
  const short = bump && !wait ? scShortOf('post.bump', bump) : null;
  scMenu([p.status === 'open' ? { label: '고치기', attrs: `data-cm="edit" data-id="${id}"`, off: locked, note: locked ? '답이 달려 고칠 수 없어요' : '' } : null,
    p.status === 'open' && bump != null ? { label: `끌어올리기 · 토큰 ${bump}`, attrs: `data-cm="bump" data-id="${id}"`, off: !!short || !!wait, note: wait ? `${wait}시간 뒤에 다시` : short ? `${short.lack}개 모자라요` : '' } : null,
    short && p.status === 'open' ? { label: '토큰 받는 법', attrs: 'data-sc="short-earn"' } : null,
    { label: '지우기', attrs: `data-cm="del" data-id="${id}"`, danger: true }]);
}
/* 댓글의 ⋮ 메뉴 — 남의 댓글: 신고 · 이 사람 차단 / 내 댓글: 지우기 */
function cmCommentMenu(id, mine) {
  const n = Number(id);
  scMenu(mine ? [{ label: '지우기', attrs: `data-cm="cmt-del" data-id="${n}"`, danger: true }]
    : [{ label: '신고', attrs: `data-sc="report" data-type="comment" data-id="${n}"` }, { label: '이 사람 차단', attrs: `data-sc="block" data-type="comment" data-id="${n}"`, danger: true }]);
}
/* 남의 글 숨기기(BD-13 · ⋮ 메뉴) — 이 기기에서만(상대에게도 운영자에게도 아무 일 없다 — 차단과 다르다) · 목록·인기·공고 모아 보기에서 바로 빠진다 ·
   알림 끝 「되돌리기」 · 글 화면에서 숨겼으면 온 곳으로 돌아간다(숨긴 글을 보고 있을 까닭이 없다) */
function cmHidePost(id) {
  const n = Number(id);
  if (!n) return;
  cm.hidden = [...cmHidden().filter((x) => x !== n), n].slice(-CM_HIDE_MAX);
  cmStoreJsonSet('cm-hide', cm.hidden);
  scMenuDone();
  /* 🔴 돌아가기 전에 목록에서 먼저 뺀다 — 돌아간 뒤 빼면 초점이 그 줄(곧 지워질)로 갔다가 문서 맨 앞으로 떨어진다(scFocusBack 은 줄이 없으면 탭으로) */
  cmRowsGone(n, false);
  if (typeof currentScreen !== 'undefined' && currentScreen === 'cpost' && cm.post && cm.post.id === n) scNavBack();
  toast('숨겼어요', { label: '되돌리기', run: () => cmUnhidePost(n) });
}
function cmUnhidePost(id) {
  cm.hidden = cmHidden().filter((x) => x !== Number(id));
  cmStoreJsonSet('cm-hide', cm.hidden);
  const list = document.getElementById('cm-list'), ref = document.getElementById('cref-list');
  if (list && Array.isArray(cm.posts)) list.innerHTML = cmListHtml(cm.posts);
  if (ref && cm.refView && Array.isArray(cm.refView.posts)) ref.innerHTML = cmListHtml(cm.refView.posts, { mixed: true, ref: true, empty: '아직 이야기가 없어요' });
}
/* 잠긴 합격 후기 — 앞부분 + 값 줄 「토큰 3개 · 지금 37개」 + 「토큰 3개 쓰고 전체 보기」(두 번 누르기 · W08 ①) · 모자라면 그 자리(W07) */
function cmUnlockHtml(p) {
  const price = scPrice('review.read');
  const short = price ? scShortOf('review.read', price) : null;
  return `<div class="sc-card sc-unlock"><p class="sc-lead">글쓴이에게 열람 몫이 돌아가요.</p>
    ${price ? `<p class="sc-cost">${esc(scCostLine('review.read', price, `지금 ${scN(scTokens())}개`))}</p>` : ''}
    <button type="button" class="btn btn-primary sc-wide" data-cm="unlock" data-id="${Number(p.id)}"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('review.read', price, '전체 보기', '전체 보기'))}</button>
    ${scShortHtml(short)}</div>`;
}
/* 글 화면의 몸과 아래 고정 줄(S6 · BD-01) — 몸: (내 내려간 글이면 한 줄) → 꼬리표 → 제목 → 메타(「익명 · 35분 전 · 고침」) → 붙은 공고(단추 · BD-05) → 본문 → 반응 → 「댓글 n」 → 댓글.
   아래 줄: 댓글 입력 한 줄(잠긴 후기·내려간 글이면 그 자리에 한 줄). 머리줄(‹ · 게시판 이름 · 둘째 줄 학교/「모든 학교」)은 화면 틀(index.html)에 있고 여기서는 글자만 바꾼다.
   🔴 아래 줄은 같은 글이면 다시 그리지 않는다 — 다시 그리면 치던 칸의 초점·글자가 날아간다(댓글을 달거나 지운 뒤에도 그대로) */
function cmDrawPost() {
  const p = cm.post;
  if (!cmPostLive(p)) return;
  const body = document.getElementById('cpost-body'), foot = document.getElementById('cpost-foot');
  if (!body || !foot) return;
  const b = cmBoard(p.board_id);
  const tops = cm.comments.filter((c) => !c.parent_id);
  const kids = (id) => cm.comments.filter((c) => c.parent_id === id);
  const open = cm.comments.filter((c) => c.status === 'open').length;   // 「댓글 n」 = 그려진 열린 댓글 수(BD-11 — 자리만 남은 줄은 세지 않는다)
  const tags = [p.best ? '<span class="sc-tag best">베스트</span>' : '', p.bounty ? `<span class="sc-tag">현상금 ${Number(p.bounty)}</span>` : '',
    p.review ? '<span class="sc-tag ok">합격 인증</span>' : '', p.accepted_id ? '<span class="sc-tag ok">채택됨</span>' : ''].join('');
  const ref = p.ref_id ? cmRefLabel(p) : null;
  scPageHead('cpost', p.board_name, cmBoardScope(b));
  /* 머리줄 오른쪽 ⋮ 하나(S6 · S8) — 드문 동작(숨기기 · 신고 · 차단 · 고치기 · 끌어올리기 · 지우기)은 그 메뉴 안. 반응 줄은 「추천 n · 저장」 둘뿐(BD-04) ·
     그 왼쪽에 종(BD-17 — 열린 글만 · 눌림 = 강조색 · 내 글은 처음부터 켜짐) */
  const acts = document.getElementById('cpost-acts');
  if (acts) acts.innerHTML = `${p.status === 'open' ? cmBellHtml(p) : ''}${scMoreBtn(`data-cm="post-menu" data-id="${Number(p.id)}"`, '글 더 보기')}`;
  body.innerHTML = `
    ${p.mine && p.status === 'hidden' ? '<p class="sc-post-state" role="status">신고로 내려간 글이에요</p>' : ''}
    ${tags ? `<p class="sc-tags">${tags}</p>` : ''}
    <h3 class="sc-page-title">${esc(p.title)}</h3>
    <p class="sc-post-meta">${[esc(p.nickname), cmShowSchool(p, b) ? esc(p.school) : '', esc(scWhen(p.created_at)), p.edited ? '고침' : ''].filter(Boolean).join(' · ')}</p>
    ${ref ? (ref.ok ? `<button type="button" class="sc-ref-btn" data-cm="ref-open" data-kind="${esc(ref.ref.kind)}" data-id="${esc(ref.ref.id)}">${esc(ref.text)}<span aria-hidden="true"> ›</span></button>`
      : `<p class="sc-post-ref off">${esc(ref.text)}</p>`) : ''}
    <p class="sc-body">${esc(p.body)}${p.locked ? '…' : ''}</p>
    ${p.locked ? cmUnlockHtml(p) : ''}
    <div class="sc-acts">
      ${p.mine ? '' : `<button type="button" class="chip ${p.liked ? 'active' : ''}" aria-pressed="${!!p.liked}" data-cm="vote" data-id="${Number(p.id)}">추천 ${scN(p.like_count)}</button>`}
      <button type="button" class="chip ${p.saved ? 'active' : ''}" aria-pressed="${!!p.saved}" data-cm="save" data-id="${Number(p.id)}">${p.saved ? '저장됨' : '저장'}</button>
    </div>
    <h4 class="sc-h">댓글${open ? ' ' + scN(open) : ''}</h4>
    <div id="cm-cmts">${tops.length ? `<div role="list">${tops.map((c) => cmCommentHtml(c, p, b) + kids(c.id).map((k) => cmCommentHtml(k, p, b)).join('')).join('')}</div>`
      : '<p class="sc-none">아직 댓글이 없어요</p>'}</div>
    ${cmHotHtml(p)}`;
  if (p.status !== 'open' || p.locked) {
    /* 댓글을 달 수 없는 글 — 아래 줄 자리에 까닭 한 줄(BD-01 · 비워 두면 아래 줄이 고장 난 것처럼 보인다) */
    delete foot.dataset.id;
    foot.hidden = false;
    foot.innerHTML = `<p class="sc-foot-line">${p.locked ? '전체 보기 뒤에 댓글을 달 수 있어요' : '내려간 글에는 댓글을 달 수 없어요'}</p>`;
    return;
  }
  if (!b && cm.boards === null) {
    /* 🔴 게시판 표를 못 받았다 — 익명이 되는 게시판인지 모른 채 줄을 그리면 「익명」 칸이 빠져 댓글이 닉네임으로 나갔다(R1 검토 · 익명이 기본).
       줄 대신 까닭 + 「다시 불러오기」(게시판 표만 다시 받는다 — 글은 이미 받았다) */
    delete foot.dataset.id;
    foot.hidden = false;
    foot.innerHTML = `<div class="sc-note" role="alert"><span>${esc(scErrText(cm.boardsErr || {}))}</span><button type="button" class="btn btn-outline" data-cm="boards-retry">다시 불러오기</button></div>`;
    return;
  }
  if (foot.dataset.id === String(p.id) && document.getElementById('cm-cmt-form')) {
    const to = document.getElementById('cm-reply-to');   // 다시 받으면 답글 대상은 풀린다(cm.replyTo = null) — 띠도 같이
    if (to && !cm.replyTo) cmReplyBandOff();
    cmCmtSync();
    return;
  }
  foot.dataset.id = String(p.id);
  foot.hidden = false;
  /* 게시판을 모르면(받은 표에 없다 — 닫힌 게시판에 남은 내 글 등) 「익명」을 켠 채로 — 익명이 안 되는 곳이면 서버가 anon_off 로 거절하고 까닭을 말한다 */
  foot.innerHTML = cmCmtFormHtml(p.id, b ? !!b.anon_ok : true, false);
  cmCmtSync();
}
/* 아래 고정 댓글 줄(S6 · BD-01) — **한 줄**: 「익명」 체크 · 입력칸 · 「등록」(빈 칸이면 꺼진 꼴 — 눌러도 요청 없이 칸으로 초점) · 답글이면 줄 위 띠 「익명1에게 답글 ✕」.
   off 면 받는 동안의 꺼진 줄(글자를 못 친다 · id 없음 · 낭독기는 건너뛴다), 아니면 쓸 수 있는 줄. 🔴 두 꼴은 이 함수 하나에서 나온다 — 갈라지면 받는 순간 줄 높이가 튄다.
   🔴 익명 여부는 입력칸 **옆 같은 줄**에 — 키보드가 올라와도 줄과 함께 그 바로 위에 보인다(F22 — 전에는 입력칸 아래에 있어 자판에 가렸다) ·
   괄호 설명 대신 **나갈 이름**을 보인다: 켜면 「익명」 · 끄면 내 닉네임(이름은 낭독기에 「익명으로 쓰기」 하나 · 보이는 글자는 낭독기가 건너뛴다) */
function cmCmtFormHtml(pid, anonOk, off) {
  const id = (x) => (off ? '' : ` id="${x}"`);
  const draft = scDraft('cm:cmt:' + Number(pid));
  return `
    <form class="sc-cmt-form"${id('cm-cmt-form')} autocomplete="off"${off ? ' aria-hidden="true"' : ''}>
      ${off ? '' : '<p class="sc-reply-to" id="cm-reply-to" hidden></p>'}
      <div class="sc-cmt-row">
        ${anonOk ? `<label class="sc-anon"><input type="checkbox"${id('cm-cmt-anon')} checked aria-label="익명으로 쓰기"${off ? ' disabled' : ''} /><span${id('cm-cmt-as')} aria-hidden="true">익명</span></label>` : ''}
        <input type="text"${id('cm-cmt-in')} maxlength="1000" placeholder="댓글" aria-label="댓글 입력" autocomplete="off"${off ? ' disabled' : ` data-keep="cm:cmt:${Number(pid)}"`} value="${esc(draft)}" />
        <button type="${off ? 'button' : 'submit'}" class="btn btn-primary sc-cmt-go"${id('cm-cmt-go')}${off || !draft.trim() ? ' aria-disabled="true"' : ''}${off ? ' tabindex="-1"' : ''}>등록</button>
      </div>
    </form>`;
}
/* 칠 때마다 — 빈 칸이면 「등록」 꺼진 꼴 · 「익명」을 끄면 그 자리 글자가 내 닉네임 */
function cmCmtSync() {
  const input = document.getElementById('cm-cmt-in'), go = document.getElementById('cm-cmt-go');
  if (go && !go._scBusy) { if (input && input.value.trim()) go.removeAttribute('aria-disabled'); else go.setAttribute('aria-disabled', 'true'); }
  const anon = document.getElementById('cm-cmt-anon'), as = document.getElementById('cm-cmt-as');
  if (anon && as) as.textContent = anon.checked ? '익명' : ((sc.me && sc.me.nickname) || '닉네임');
}
/* 답글 띠를 접는다 — 띠 글자와 입력칸의 설명(aria-describedby)을 함께 뗀다(답글이 아닌데 낭독기가 「○○에게 답글」을 읽지 않게) */
function cmReplyBandOff() {
  const el = document.getElementById('cm-reply-to'), input = document.getElementById('cm-cmt-in');
  if (el) { el.textContent = ''; el.hidden = true; }
  if (input) input.removeAttribute('aria-describedby');
}
/* 「익명」 — 🔴 익명이 기본이다. 칸이 없으면 '익명이 안 되는 게시판'이라고 아는 때만 닉네임으로(모르면 익명으로 보내 서버가 가린다) */
function cmAnonPicked(el, b) { return el ? !!el.checked : !(b && b.anon_ok === false); }
/* 댓글 줄 자리의 「다시 불러오기」 — 게시판 표만 다시 받아 그 자리에서 다시 그린다(보던 자리 그대로) */
async function cmBoardsRetry() {
  const p = cm.post;
  await cmLoadBoards();
  if (!cmPostLive(p)) return;
  const y = appScroller().scrollTop;
  cmDrawPost();
  appScrollTo(y);
}
async function cmCommentSend() {
  const p = cm.post;
  const body = scVal('cm-cmt-in');
  if (!p) return;
  if (!body) { const input = document.getElementById('cm-cmt-in'); if (input) input.focus(); return; }   // 빈 칸 — 요청 없이 칸으로(전에는 아무 반응이 없었다 · R0 기준선 6절)
  const anonEl = document.getElementById('cm-cmt-anon');
  const parent = cm.replyTo;
  const res = await scRpc('comment_create', { p_post: p.id, p_body: body, p_anon: cmAnonPicked(anonEl, cmBoard(p.board_id)), p_parent: parent });
  if (!res.ok) { scFail(res); return; }
  scDraftClear('cm:cmt:' + p.id);
  const input = document.getElementById('cm-cmt-in');
  if (input) input.value = '';   // 아래 줄은 다시 그리지 않으므로(초점이 남는다) 칸만 비운다
  await cmRefreshPost(!parent);   // 새 댓글은 맨 아래에 붙는다 — 거기로 · 답글은 보던 자리 그대로
  cmCmtSync();
}
/* 추천 — 누른 자리에서 바로 바뀐다(먼저 화면을 바꾸고 서버 답이 틀리면 되돌린다). 전에는 시트를 통째로 다시 받아 그려 화면이 한 번 깜박였다 */
async function cmVote(id) {
  const btn = document.querySelector(`#cpost-body [data-cm="vote"][data-id="${Number(id)}"]`);
  const p = cm.post && String(cm.post.id) === String(id) ? cm.post : null;
  const was = p ? { liked: !!p.liked, n: Number(p.like_count) || 0 } : null;
  const paint = (liked, n) => {
    if (p) { p.liked = liked; p.like_count = n; }
    if (btn) { btn.classList.toggle('active', liked); btn.setAttribute('aria-pressed', String(liked)); btn.textContent = `추천 ${scN(n)}`; }
  };
  if (was) paint(!was.liked, Math.max(0, was.n + (was.liked ? -1 : 1)));
  if (typeof haptic === 'function') haptic(10);
  const res = await scRpc('post_vote', { p_id: Number(id) });
  if (!res.ok) { if (was) paint(was.liked, was.n); scFail(res); return; }
  if (typeof res.json === 'number' && p) paint(p.liked, res.json);
  else if (typeof res.json === 'boolean' && p && was && res.json !== p.liked) paint(res.json, Math.max(0, was.n + (res.json ? 1 : 0) - (was.liked ? 1 : 0)));   // 서버가 말한 상태가 다르면 그쪽이 맞다
  if (p) cmPatchRow(p);   // 목록의 그 줄도 — 돌아가면 목록을 다시 받지 않는다
}
/* 저장 — 추천과 같이 누른 자리에서 바로 바뀐다(먼저 바꾸고 서버가 거절하면 되돌린다) */
async function cmSave(id) {
  const btn = document.querySelector(`#cpost-body [data-cm="save"][data-id="${Number(id)}"]`);
  const p = cm.post && String(cm.post.id) === String(id) ? cm.post : null;
  const was = p ? !!p.saved : false;
  const paint = (on) => {
    if (p) p.saved = on;
    if (btn) { btn.classList.toggle('active', on); btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? '저장됨' : '저장'; }
  };
  paint(!was);
  const res = await scRpc('bookmark_toggle', { p_post: Number(id) });
  if (!res.ok) { paint(was); scFail(res); return; }
  if (typeof res.json === 'boolean') paint(res.json);
  if (p) cmPatchRow(p);
}
async function cmUnlock(id) {
  const was = scSnap();
  const res = await scRpc('review_unlock', { p_post: Number(id) });
  if (!res.ok) { scFail(res); return; }
  const note = await scSpentNote(was);
  if (note) toast('전체를 열었어요' + note);
  await cmRefreshPost();
}
async function cmDelete(id) {
  const res = await scRpc('post_delete', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  scMenuDone();    // ⋮ 메뉴에서 지웠다 — 메뉴를 내린다
  cmDropRow(id);   // 목록에서 그 줄만 빼고 — 보던 자리 그대로 돌아간다
  if (typeof currentScreen !== 'undefined' && currentScreen === 'cpost') scNavBack();
  toast('글을 지웠어요');
  scLoadWallet();
}
async function cmBump(id) {
  const was = scSnap();
  const res = await scRpc('post_bump', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  scMenuDone();
  toast('글을 끌어올렸어요' + await scSpentNote(was));
  cm.posts = null;
  if (cm.post && cm.post.id === Number(id)) cm.post.bumped_at = new Date().toISOString();   // 메뉴를 다시 열면 「24시간 뒤에 다시」
  if (sc.tab === 'board') cmRender();
}
async function cmAccept(id) {
  const res = await scRpc('comment_accept', { p_comment: Number(id) });
  if (!res.ok) { scFail(res); return; }
  toast('답을 채택했어요');
  await cmRefreshPost();
}
async function cmCommentDelete(id) {
  const res = await scRpc('comment_delete', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  scMenuDone();
  await cmRefreshPost();
}
/* 글의 공고 줄(BD-05) — 그 공고 시트를 글 화면 위에 연다(내리면 글 화면 그대로 — 글을 다시 받지 않는다). 시트를 닫으면 초점은 이 단추로(sheetOpenerFrom) */
function cmRefGo(b) {
  const r = cmRefResolver()(b.dataset.kind, b.dataset.id);
  if (!r) return;
  if (typeof sheetOpenerFrom === 'function') sheetOpenerFrom(b);
  if (r.kind === 'scholarship' && typeof openDetail === 'function') openDetail(r.id);
  else if (r.kind === 'activity' && r.url && typeof openActivityDetail === 'function') openActivityDetail(r.url);
}

/* ---------------- 글쓰기 · 고치기 — 쓰기 화면(#screen-cwrite · S7 · 2026-12 재설계 R3) ----------------
   시트 안 폼이 아니라 X 로 닫는 전체 화면(scWriteOpen) — 「올리기」는 제목·본문을 다 쓰면 켜진다 · 연락처는 칠 때 그 칸 아래에서 막는다(서버와 같은 규칙) ·
   글자 수는 80% 넘으면 · 쓰던 글은 메모리에(칩도). 현상금을 걸면 「올리기」가 값 확인 시트를 연다(「토큰 5개 쓰고 올리기」 · S11).
   올린 뒤에는 그 게시판 칩으로 돌아가 맨 위 새 줄을 2초 강조(BD-10) · 공고 시트에서 썼으면 그 시트의 「이야기」 맨 위에 · 공고 모아 보기에서 썼으면 그 화면 맨 위에.
   (재설계 R9a · BD-09) 머리 = 하는 일(「글쓰기」 · 「후기 쓰기」 · 「이야기 쓰기」) · 몸 첫 줄 「자유게시판 ⌄」(고르기 시트 — 최근 쓴 곳 · 고정한 게시판 · 나머지 ·
   공고 이야기·합격 후기는 제자리에서만 시작해 ⌄ 없이) · 둘째 줄 신원(「익명」 · 끄면 **나갈 이름 그대로** — 닉네임, 학교가 섞이는 게시판이면 「· 학교」 · 괄호 설명 없음) ·
   제목·본문(자리표시는 게시판 맞춤 — CM_BODY_PH) · 아래 고정 도구 줄 「공고」(키보드 바로 위 · 저장·신청한 공고 + 찾기 → 글 위에 공고 카드 · ✕ 떼기).
   🔴 보내는 칸은 여덟 그대로(게시판 · 제목 · 본문 · 익명 · 공고 셋 · 현상금 — 닉네임·학교는 서버가 적는다) · 「규칙」 낱말은 켜는 날 약관과 함께(그 전엔 숨김 — social.md 8절) ·
      익명 여부는 쓰던 글로 남기지 않는다(열 때마다 익명 — 익명이 기본) */
function cmWritable() { return (cm.boards || []).filter((x) => x.status === 'open' && !x.ref_board && !x.review); }
/* 나갈 이름 — 닉네임 · (학교가 섞이는 게시판이면) 학교(cmShowSchool 과 같은 규칙 — 학교별·우리 학교만 게시판은 다 같은 학교라 학교를 안 보인다) */
function cmWhoText(b) {
  const m = sc.me || {};
  return [m.nickname || '닉네임', b && !b.partition && !b.school_only && m.school ? m.school : ''].filter(Boolean).join(' · ');
}
function cmWboardHtml(cfg) {
  const b = cfg.board;
  if (!cfg.canPick) return `<p class="sc-wline"><span class="sc-wboard off" id="cm-wboard" data-v="${Number(b.id)}"><span class="sr-only">게시판 </span>${esc(b.name)}</span></p>`;
  return `<p class="sc-wline"><button type="button" class="sc-wboard" id="cm-wboard" data-cm="wboard" data-v="${Number(b.id)}" aria-haspopup="dialog"><span class="sr-only">게시판 </span>${esc(b.name)}<span class="sc-caret" aria-hidden="true">⌄</span></button></p>`;
}
/* 신원 줄 — 익명이 되는 게시판은 「익명」 체크(끄면 그 자리가 나갈 이름) · 안 되는 게시판(합격 후기)은 나갈 이름 그대로.
   끈 것은 이 쓰기 화면이 떠 있는 동안만 기억한다(게시판을 바꿔 다시 그려도 그대로 — cfg.anonOff) · 다시 열면 익명(익명이 기본) */
function cmWwhoHtml(b, cfg) {
  if (b.anon_ok) {
    const off = !!(cfg && cfg.anonOff);
    return `<div class="sc-wwho"><label class="sc-anon sc-wanon"><input type="checkbox" id="cm-anon"${off ? '' : ' checked'} aria-label="익명으로 쓰기" /><span id="cm-wwho" aria-hidden="true">${off ? esc(cmWhoText(b)) : '익명'}</span></label></div>`;
  }
  return `<div class="sc-wwho"><span class="sc-wwho-name" id="cm-wwho"><span class="sr-only">올라갈 이름 </span>${esc(cmWhoText(b))}</span></div>`;
}
/* 「익명」을 끄면 그 자리 글자가 나갈 이름(닉네임 · 학교) — 댓글 줄과 같은 꼴(cmCmtSync) */
function cmWwhoSync() {
  const cfg = sc.write, anon = document.getElementById('cm-anon'), who = document.getElementById('cm-wwho');
  if (!cfg || !cfg.board || !anon || !who) return;
  cfg.anonOff = !anon.checked;
  who.textContent = anon.checked ? '익명' : cmWhoText(cfg.board);
}
/* 붙은 공고 카드 — 이름은 앱 자료에서(cmRefResolver · 서버 ref_title 은 학생이 보낸 글자) · ✕ 떼기(공고 이야기에서 쓰는 글은 공고가 있어야 해서 ✕ 없음) */
function cmWrefKind(r) {
  if (!r) return '';
  if (r.kind === 'scholarship') return '장학금';
  const n = typeof tmActivityOf === 'function' ? tmActivityOf(r.id) : null;
  return n && typeof kindChip === 'function' ? kindChip(n).label : '활동';
}
function cmWrefHtml(cfg) {
  const r = cfg.ref;
  if (!r) return '';
  const known = cmRefResolver()(r.kind, r.id);
  const name = (known && known.name) || r.title || '';
  const fixedRef = !!(cfg.board && cfg.board.ref_board);
  return `<div class="sc-wref" id="cm-wref"><span class="sc-tag">${esc(cmWrefKind(r))}</span><span class="sc-wref-name">${esc(name)}</span>${fixedRef ? '' : '<button type="button" class="sc-wref-x" data-cm="wref-off" aria-label="공고 떼기">✕</button>'}</div>`;
}
function cmWrefSync(cfg) { const row = document.getElementById('cm-wref-row'); if (row) row.innerHTML = cmWrefHtml(cfg); }
function cmDraftRef() {
  try { const s = scDraft('cm:new:ref'); const r = s ? JSON.parse(s) : null; return r && (r.kind === 'scholarship' || r.kind === 'activity') && r.id ? { kind: r.kind, id: String(r.id), title: String(r.title || '') } : null; } catch (e) { return null; }
}
const CM_REF_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M9.5 12h6M9.5 15.5h6"/></svg>';
async function cmCompose(opts, from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const o = opts || {};
  if (!cm.boards) await cmLoadBoards();
  const edit = o.edit || null;
  /* 🔴 게시판 표를 못 받았으면 「게시판을 골라 주세요」가 아니라 그 까닭(다음에 누르면 다시 받는다 — cmLoadBoards 가 [] 로 굳히지 않는다).
     고치기는 게시판 표가 없어도 연다 — 제목·본문만 고친다 */
  if (!edit && cm.boards === null) { scFail(cm.boardsErr || {}); return; }
  /* 게시판을 안 고른 채(인기 · 내 활동) 누르면 **쓰는 화면에서 고른다**(F45) — 공고에 붙는 게시판·합격 후기는 제 자리에서만 시작한다 */
  const writable = cmWritable();
  const fixed = edit ? cmBoard(edit.board_id) : o.slug ? cmBoardBySlug(o.slug) : cmBoard(cm.pick);
  /* 고른 게시판도 쓰던 글처럼 남는다(S7 「모든 칸·칩 data-keep」 · R3 검토 — 전에는 X 로 닫았다 열면 제목·내용은 그대로인데 게시판만 첫 게시판으로 돌아가 다른 곳에 올라갔다) ·
     게시판 칩에서 열었으면 그 게시판이 이긴다 · 아니면 쓰던 곳 → 최근 쓴 곳 → 고정한 게시판 → 첫 게시판 */
  const keptBoard = !edit && !fixed ? writable.find((x) => String(x.id) === scDraft('cm:new:board')) : null;
  const byId = (ids) => ids.map((id) => writable.find((x) => String(x.id) === String(id))).find(Boolean) || null;
  const first = fixed || (edit ? null : cmBoard(o.board) || keptBoard || byId(cmWrote()) || byId(cmPins()) || writable[0] || null);
  if (!first && !edit) { toast('글을 쓸 게시판을 골라 주세요'); return; }
  const ref = o.ref || null;   // 공고 시트 · 공고 모아 보기에서 연 「이야기 쓰기」 — 그 공고가 붙은 채로(바꿀 수 없다)
  if (!edit && first.ref_board && !ref) { toast('공고 화면 아래 「이야기 쓰기」에서 써요'); return; }
  /* 합격 후기 — 합격 인증(배지)을 받은 공고 중에 고른다 */
  let badges = [];
  if (!edit && first.review) {
    const br = await scList('member_badges', 'kind=eq.win&select=ref,title&order=id.desc');
    badges = br.ok && Array.isArray(br.json) ? br.json : [];
    if (!badges.length) {
      scSheet(`<h3 class="sheet-title">합격 후기</h3>
        <p class="sc-lead">합격을 인증한 공고에만 쓸 수 있어요.</p>
        <button class="btn btn-primary btn-lg" data-sc="claim-open">합격 인증 올리기</button>`);
      return;
    }
  }
  const keep = edit ? '' : 'cm:new:';
  const titleOf = (b) => (edit ? '글 고치기' : b.review ? '후기 쓰기' : b.ref_board ? '이야기 쓰기' : '글쓰기');
  const cfg = {
    key: edit ? 'cm:edit:' + Number(edit.id) : 'cm:new', title: titleOf(first || {}), go: edit ? '저장' : '올리기', busy: edit ? '저장하는 중…' : '올리는 중…', keep,
    board: first,
    canPick: !edit && !!first && !first.ref_board && !first.review && writable.length > 0,   // 「게시판 ⌄」로 바꿀 수 있나(공고 이야기·합격 후기는 제자리에서만)
    /* 붙은 공고 — 공고 시트에서 연 이야기는 그 공고(바꿀 수 없다) · 아니면 쓰던 글에 붙여 둔 것(도구 줄 「공고」) · 합격 후기는 배지 칩이 정한다 */
    ref: edit ? null : ref || (first && !first.review && !first.ref_board ? cmDraftRef() : null),
    titleOf,
    body: () => {
      const b = cfg.board;
      return `
      ${edit ? '' : `${cmWboardHtml(cfg)}${cmWwhoHtml(b, cfg)}<div id="cm-wref-row">${cmWrefHtml(cfg)}</div>`}
      ${!edit && b.review ? `<div class="field"><span class="field-label">어느 공고의 후기인가요</span>
        ${scChips('cm-badge', badges.map((x) => [x.ref, x.title || x.ref]), badges[0].ref, '어느 공고의 후기인가요', 'cm:new:badge')}</div>` : ''}
      ${scWriteField({ id: 'cm-title', label: '제목', ph: '제목', max: 60, req: true, count: true, contact: 'loose', bare: true, keep: edit ? null : 'cm:new:title', value: edit ? edit.title : undefined })}
      ${scWriteField({ id: 'cm-body', label: '내용', ph: edit ? '내용' : b.review ? CM_BODY_PH.review : b.qna ? CM_BODY_PH.qna : '내용', max: 4000, rows: 8, req: true, count: true, contact: 'loose', bare: true, keep: edit ? null : 'cm:new:body', value: edit ? edit.body : undefined })}
      ${!edit && b.qna && !b.ref_board ? `<div class="field"><span class="field-label">현상금</span>
        ${scChips('cm-bounty', CM_BOUNTIES.map((n) => [n, n ? `토큰 ${n}` : '없음']), 0, '현상금', 'cm:new:bounty')}<span class="field-hint">채택한 답에 가요</span></div>` : ''}`;
    },
    /* 아래 고정 도구 줄(키보드 바로 위 · BD-09) — 「공고」 하나(공고 이야기·합격 후기·고치기는 없다 — 공고가 이미 정해져 있다) */
    foot: () => (!edit && cfg.board && !cfg.board.ref_board && !cfg.board.review
      ? `<div class="sc-wtools"><button type="button" class="sc-wtool" data-cm="wref-pick" aria-haspopup="dialog">${CM_REF_SVG}<span>공고</span></button></div>` : ''),
    /* 현상금을 걸면 값이 나간다 — 「올리기」가 값 확인 시트를 연다(단추가 무엇이 나가는지 말한다 · S11) */
    cost: () => {
      const n = Number(scPicked('cm-bounty') || 0);
      return !edit && n > 0 ? { kind: 'bounty', price: n, verb: '올리기', title: '현상금 걸고 올리기', target: cfg.board.name, tail: '채택한 답에 가요 · 답이 달리기 전에 지우면 돌아와요' } : null;
    },
    send: async () => {
      const title = scVal('cm-title'), body = scVal('cm-body');
      if (edit) {
        const res = await scRpc('post_edit', { p_id: Number(edit.id), p_title: title, p_body: body });
        /* 🔴 질문 글에 남의 답이 달리면 서버가 막는다(BD-15 · has_comments — 같은 까닭 낱말을 지우기(현상금 글)도 쓰니 고치기의 말로 바꿔 말한다) */
        return res.ok ? { ok: true } : { ok: false, res, err: /has_comments/.test(scErrCode(res)) ? '답이 달려 고칠 수 없어요' : undefined };
      }
      const b = cfg.board;
      const r = b.review ? null : cfg.ref;
      const known = r ? cmRefResolver()(r.kind, r.id) : null;   // 보내는 이름도 앱 자료의 이름(찾으면) — 학생이 고른 공고의 그 이름
      let refKind = r ? r.kind : null, refId = r ? r.id : null, refTitle = r ? (known && known.name) || r.title || null : null;
      if (b.review) {
        refId = scPicked('cm-badge');
        const chip = document.querySelector('#cm-badge .chip.active');
        refTitle = chip ? chip.textContent : null;
        refKind = 'activity';
      }
      const res = await scRpc('post_create', {
        p_board: Number(b.id), p_title: title, p_body: body, p_anon: cmAnonPicked(document.getElementById('cm-anon'), b),
        p_ref_kind: refKind || null, p_ref_id: refId || null, p_ref_title: refTitle || null,
        p_bounty: Number(scPicked('cm-bounty') || 0),
      });
      return res.ok ? { ok: true, id: res.json } : { ok: false, res };
    },
    /* 올린 뒤(S7 · BD-10) — 고치기는 글 화면을 그 자리에서 새로 · 새 글은 그 게시판 칩으로(인기에서 썼으면 새 글이 안 보였다) ·
       공고 이야기는 온 곳의 맨 위에(공고 시트 「이야기」 — 다시 열린 시트가 cmAttach 로 · 공고 모아 보기 — 그 화면을 새로 받아) */
    done: (r) => {
      if (edit) { toast('저장했어요'); cmRefreshPost(); return; }
      toast('글을 올렸어요');
      scLoadWallet();
      cm.posts = null;
      cm.flash = r.id != null ? Number(r.id) : null;
      if (!cfg.board.ref_board && !cfg.board.review) cmWroteAdd(cfg.board.id);   // 최근 쓴 곳(다음 「게시판 ⌄」 시트 맨 위)
      const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
      if (ref) {
        if (at === 'cref' && cm.refView) { cm.refView.posts = null; cmRefDraw(cm.refView.ref, {}); }
        return;
      }
      if (at === 'community' && sc.tab === 'board') {
        if (cm.find) { clearTimeout(cm.find.timer); cm.find = null; }   // 찾던 중에 썼다 — 새 글이 보이는 그 게시판 목록으로
        cm.pick = String(cfg.board.id);
        cmSavePick();
        cmRender();
      }
    },
  };
  scWriteOpen(cfg, from);
}
/* 쓰기 화면에서 게시판을 바꾼다 — 그 게시판의 칸(익명 · 현상금 · 자리표시)으로 다시 그린다(쓰던 제목·본문은 그대로 — data-keep) · 초점은 「게시판 ⌄」 */
function cmComposeBoard(id) {
  const cfg = sc.write;
  const b = cmBoard(id);
  if (!cfg || !b || !cfg.board || !cfg.canPick || !cmWritable().some((x) => x.id === b.id)) return;
  cfg.board = b;
  cfg.title = cfg.titleOf ? cfg.titleOf(b) : cfg.title;
  if (cfg.keep) { if (!sc.drafts) sc.drafts = {}; sc.drafts[cfg.keep + 'board'] = String(b.id); }   // 올리면 cm:new: 와 함께 지워진다
  scDrawWrite(cfg);
  const c = document.getElementById('cm-wboard');
  if (c) c.focus({ preventScroll: true });
}
/* 「게시판 ⌄」 고르기 시트(BD-09 · Reddit 「Post to」 · 네이버 카페 게시판 ⌄) — 최근 쓴 곳 · 고정한 게시판 · 다른 게시판(공고 이야기·합격 후기는 제자리에서만 시작해 빼 둔다) */
function cmWboardOpen() {
  const cfg = sc.write;
  if (!cfg || !cfg.canPick) return;
  const writable = cmWritable(), cur = String(cfg.board.id);
  const has = (id) => writable.some((b) => String(b.id) === String(id));
  const recent = cmWrote().filter(has);
  const pins = cmPins().filter((id) => has(id) && !recent.includes(String(id)));
  const rest = writable.filter((b) => !recent.includes(String(b.id)) && !pins.includes(String(b.id)));
  const row = (b) => `<button type="button" class="sc-row sc-row-go${String(b.id) === cur ? ' on' : ''}" data-cm="wboard-set" data-v="${Number(b.id)}"${String(b.id) === cur ? ' aria-current="true"' : ''}>
    <span class="sc-row-main"><b>${esc(b.name)}</b>${b.description ? `<small>${esc(b.description)}</small>` : ''}</span></button>`;
  const group = (h, list) => (list.length ? `<h4 class="sc-h">${h}</h4><div class="sc-rows">${list.map(row).join('')}</div>` : '');
  scSheet(`<h3 class="sheet-title">어느 게시판에</h3>${group('최근 쓴 곳', recent.map(cmBoard).filter(Boolean))}${group('고정한 게시판', pins.map(cmBoard).filter(Boolean))}${group(recent.length || pins.length ? '다른 게시판' : '게시판', rest)}`);
}
/* 공고 붙이기 시트(BD-09 도구 줄 「공고」) — 찾기 칸(이름) · 비었으면 저장한 공고 · 신청한 공고(이 기기의 보관함 · 신청 내역) · 치면 앱의 장학금·활동 이름에서 찾는다(30개까지) ·
   고르면 시트를 내리고 글 위에 공고 카드(초점은 카드의 ✕) · 🔴 이름은 앱 자료의 것(서버 ref_title 은 학생이 보낸 글자 — 그래도 앱 자료 이름을 보낸다) */
function cmActRef(n) {
  const id = String((n && (n.id || n.url)) || '');
  if (!id || id.length > 120) return null;   // 서버 ref_id 는 120자까지(0011) — 번호 없는 아주 긴 주소는 붙이지 않는다
  return { kind: 'activity', id, title: typeof tmActName === 'function' ? tmActName(n) : String(n.title || ''), label: typeof kindChip === 'function' ? kindChip(n).label : '활동' };
}
function cmSchRef(s) { return s && s.id && !String(s.id).startsWith('act:') ? { kind: 'scholarship', id: String(s.id), title: String(s.name || ''), label: '장학금' } : null; }
function cmWrefCands(q) {
  const out = [], seen = new Set();
  const add = (r) => { if (!r || !r.id || !r.title) return; const k = r.kind + ':' + r.id; if (seen.has(k)) return; seen.add(k); out.push(r); };
  const schs = typeof allScholarships === 'function' ? (allScholarships() || []) : [];
  const acts = (typeof liveActivities !== 'undefined' && liveActivities && liveActivities.items) || [];
  const term = String(q || '').trim().replace(/[A-Z]/g, (c) => c.toLowerCase());
  if (!term) {
    /* 저장한 것(최근 저장 순) → 신청한 것 — 장학 id 는 그대로 · 활동은 'act:' + 주소(app.js 와 같은 규칙) */
    const fromId = (id) => {
      const s = String(id || '');
      if (s.startsWith('act:')) { const n = typeof activityItem === 'function' ? activityItem(s.slice(4)) : acts.find((x) => x && x.url === s.slice(4)); return n ? cmActRef(n) : null; }
      return cmSchRef(schs.find((x) => x && String(x.id) === s));
    };
    const st = typeof state !== 'undefined' ? state : {};
    ((st.saved || []).slice().reverse()).forEach((x) => add(x && fromId(x.id)));
    (st.applications || []).forEach((x) => add(x && fromId(x.id)));
    return out.slice(0, CM_FIND_LIMIT);
  }
  const hit = (t) => String(t || '').replace(/[A-Z]/g, (c) => c.toLowerCase()).includes(term);
  schs.forEach((s) => { const r = cmSchRef(s); if (r && hit(r.title)) add(r); });
  acts.forEach((n) => { const r = cmActRef(n); if (r && (hit(r.title) || hit(n.host))) add(r); });
  return out.slice(0, CM_FIND_LIMIT);
}
function cmWrefPickOpen() {
  if (!sc.write || !sc.write.board || sc.write.board.ref_board || sc.write.board.review) return;
  scSheet(`<h3 class="sheet-title">공고 붙이기</h3>
    <input type="search" class="tm-pk-q" id="cm-wref-q" placeholder="이름으로 찾기" aria-label="공고 이름으로 찾기" autocomplete="off" enterkeyhint="search" maxlength="40" />
    <div id="cm-wref-list"></div>`);
  cmWrefPickDraw();
}
function cmWrefPickDraw() {
  const box = document.getElementById('cm-wref-list');
  if (!box) return;
  const q = scVal('cm-wref-q');
  const list = cmWrefCands(q);
  box.innerHTML = list.length ? `${q ? '' : '<h4 class="sc-h">저장·신청한 공고</h4>'}<div class="sc-rows" role="list">${list.map((r) => `<div role="listitem"><button type="button" class="sc-row sc-row-go" data-cm="wref-set" data-kind="${esc(r.kind)}" data-id="${esc(r.id)}">
      <span class="sc-row-main"><b>${esc(r.title)}</b><small>${esc(r.label)}</small></span></button></div>`).join('')}</div>`
    : scEmpty(q ? '찾는 공고가 없어요' : '저장하거나 신청한 공고가 없어요');
}
/* 고른 공고를 붙인다 — 쓰던 글처럼 남는다(cm:new:ref · 올리면 cm:new: 와 함께 지워진다) · 카드만 다시 그린다(쓰던 제목·본문·초점 그대로) */
function cmWrefSet(kind, id) {
  const cfg = sc.write;
  if (!cfg || !cfg.board || cfg.board.ref_board || cfg.board.review) return;
  const known = cmRefResolver()(kind, id);
  if (!known) return;
  cfg.ref = { kind: known.kind, id: known.id, title: known.name };
  if (!sc.drafts) sc.drafts = {};
  sc.drafts['cm:new:ref'] = JSON.stringify(cfg.ref);
  closeSheet();
  cmWrefSync(cfg);
  const x = document.querySelector('#cm-wref-row .sc-wref-x');
  if (x) x.focus({ preventScroll: true });
}
function cmWrefOff() {
  const cfg = sc.write;
  if (!cfg || (cfg.board && cfg.board.ref_board)) return;
  cfg.ref = null;
  if (sc.drafts) delete sc.drafts['cm:new:ref'];
  cmWrefSync(cfg);
  const t = document.querySelector('#cwrite-foot [data-cm="wref-pick"]');
  if (t) t.focus({ preventScroll: true });
}

/* ---------------- 게시판 만들기 신청 ---------------- */
/* 「게시판 ›」 시트에서 연다 — 그 시트를 갈아 끼우고 「돌아가기」가 그 시트로(S4 — 시트 위 시트 없음) */
function cmBoardNew() {
  if (!scVerified()) { scVerifyOpen(); return; }
  scSheet(`
    <h3 class="sheet-title">게시판 만들기</h3>
    <p class="sc-lead">운영자 승인 뒤에 열려요.</p>
    <label class="field"><span class="field-label">게시판 이름 (2~20자)</span><input type="text" id="cm-bname" maxlength="20" autocomplete="off" /></label>
    <label class="field"><span class="field-label">어떤 곳인가요</span><input type="text" id="cm-bdesc" maxlength="100" autocomplete="off" /></label>
    <div class="field"><span class="field-label">누가 보나요</span>
      ${scChips('cm-bscope', [['school', '우리 학교만'], ['all', '모든 학교']], 'school', '누가 보나요')}</div>
    <p class="auth-err" id="cm-berr" hidden></p>
    <button class="btn btn-primary btn-lg" data-cm="board-send">신청하기</button>
    <button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>`);
  sc.back = () => cmBoardsSheet();
}
async function cmBoardSend() {
  const name = scVal('cm-bname');
  if (name.length < 2) { scErrShow('cm-berr', '게시판 이름을 2자 이상 적어 주세요', 'cm-bname'); return; }
  const res = await scRpc('board_request', { p_name: name, p_description: scVal('cm-bdesc'), p_scope: scPicked('cm-bscope') || 'school' });
  if (!res.ok) { scErrShow('cm-berr', scErrText(res)); return; }
  closeSheet();
  toast('신청했어요');
  cm.boards = null;
  if (sc.tab === 'board') cmRender();
}

/* ---------------- 공고 시트에 붙는 「이야기」 ---------------- */
/* 🔴 공고 시트(활동·장학) 아래 이 줄은 **승인 화면**이다(D18) — 머리 「이야기」 · 줄 모양 · 둘째 줄 「댓글 n · 언제」(옅은 글자)를 바꾸려면 시안을 먼저 보여 준다.
   (재설계 R4) 바뀐 것은 「전체 보기」가 가는 곳 하나 — 공고 모아 보기 화면(#screen-cref · ‹ = 이 시트). 머리의 「이야기 n」(BD-05 · cm_ref_counts_v)도 D18 시안 뒤로 미뤘다.
   (R4 검토) 이 기기에서 숨긴 글(BD-13)은 이 줄에서도 뺀다 — 이 시트에서 연 글을 숨기면 돌아온 이 시트에 그 글이 그대로 있었다. 줄 꼴·둘째 줄·빈 꼴은 그대로(숨긴 글이 있을 때만 조금 더 받아 앞 셋) */
async function cmAttach(wrap, ref) {
  const sec = document.createElement('section');
  sec.className = 'sc-attach-sec';
  sec.innerHTML = `<h4 class="sc-h">이야기</h4><div class="sc-attach-list">${scSkel(2)}</div>`;
  wrap.appendChild(sec);
  const more = cmHidden().length ? 8 : 3;
  const res = await scList('cm_posts_v', `status=eq.open&ref_kind=eq.${encodeURIComponent(ref.kind)}&ref_id=eq.${encodeURIComponent(ref.id)}&select=id,title,comment_count,nickname,created_at&order=id.desc&limit=${more}`);
  if (!sec.isConnected) return;
  const rows = (res.ok && Array.isArray(res.json) ? res.json : []).filter((p) => p && !cmIsHidden(p.id)).slice(0, 3);
  /* 🔴 둘째 줄은 승인 화면 그대로 「댓글 n · 언제」(D18 — 0 숨김(S3)은 시안을 보여 준 뒤 · R3 검토) · 숫자는 Number 로만 */
  sec.querySelector('.sc-attach-list').innerHTML = `
    ${rows.map((p) => `<button type="button" class="sc-attach-row" data-cm="open" data-id="${Number(p.id)}">
      <span>${esc(p.title)}</span><small>댓글 ${Number(p.comment_count) || 0} · ${esc(scWhen(p.created_at))}</small></button>`).join('')}
    <div class="sc-attach-acts">
      <button type="button" class="btn btn-outline" data-cm="ref-compose">이야기 쓰기</button>
      ${rows.length ? '<button type="button" class="btn-link" data-cm="ref-all">전체 보기</button>' : ''}
    </div>`;
  /* 이 공고 시트에서 방금 쓴 글이면 그 줄을 2초 강조(S7 「올린 뒤 — 공고 시트로 돌아가 맨 위 새 줄」) */
  if (cm.flash) { const el = sec.querySelector(`.sc-attach-row[data-id="${Number(cm.flash)}"]`); if (el) { scFlash(el); cm.flash = null; } }
  scSheetHoldApply();   // 글 화면에서 돌아와 다시 연 시트면 — 이 줄이 붙어 길이가 바뀌어도 보던 자리로(social.js)
}
function cmRefOf(el) {
  const w = el.closest('.sc-attach');
  return w ? { kind: w.dataset.refKind, id: w.dataset.refId, title: w.dataset.refTitle } : null;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__cmBound) {
  window.__cmBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cm]');
    if (!b) return;
    sc.press = b;   // 누른 단추 — 이 누름이 여는 시트는 닫으면 초점을 이 단추로(social.js scSheet · S14)
    try { cmClick(b); } finally { sc.press = null; }
  });
  /* 댓글 등록 — 시트 속을 갈아 끼울 때마다 다시 걸지 않게 문서에 한 번만 건다 · 빈 칸이면(꺼진 「등록」) 요청 없이 칸으로 */
  document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'cm-cmt-form') return;
    e.preventDefault();
    const go = document.getElementById('cm-cmt-go');
    if (!scVal('cm-cmt-in')) { const input = document.getElementById('cm-cmt-in'); if (input) input.focus(); return; }
    scRun(go, cmCommentSend, '등록 중…');
  });
  /* 댓글 줄 — 칠 때마다 「등록」 켜짐 · 「익명」을 끄면 나갈 이름(닉네임) · (R9a) 찾기 칸(BD-08 — 0.3초 쉬면 묻는다) · 공고 붙이기 시트의 이름 찾기 · 쓰기 화면의 신원 줄(BD-09) */
  document.addEventListener('input', (e) => {
    const id = e.target && e.target.id;
    if (id === 'cm-cmt-in') cmCmtSync();
    else if (id === 'cm-find-q') cmFindInput(e.target);
    else if (id === 'cm-wref-q') cmWrefPickDraw();
  });
  document.addEventListener('change', (e) => {
    const id = e.target && e.target.id;
    if (id === 'cm-cmt-anon') cmCmtSync();
    else if (id === 'cm-anon') cmWwhoSync();
  });
  /* 찾기 칸 — Enter 면 바로 묻고(키보드는 그대로) · Esc 면 찾기를 닫는다(보던 목록 그대로) */
  document.addEventListener('keydown', (e) => {
    if (!e.target || e.target.id !== 'cm-find-q') return;
    if (e.key === 'Enter') { e.preventDefault(); if (cm.find) { cm.find.q = String(e.target.value || ''); cmFindRun(); } }
    else if (e.key === 'Escape') { e.preventDefault(); cmFindOff(); }
  });
}
function cmClick(b) {
  const k = b.dataset.cm;
  /* 꺼진 단추·메뉴 줄(모자람 — 끌어올리기 · 후기 열람 / 오늘 끌어올림 / 답이 달려 못 고침)은 요청 없이 — 그 자리에 「토큰 받는 법」이 있으면 그리로 초점, 없으면 까닭을 낭독기에(W07) */
  if (b.getAttribute('aria-disabled') === 'true' && (k === 'bump' || k === 'unlock' || k === 'edit')) {
    const go = (b.parentElement && b.parentElement.querySelector('[data-sc="short-earn"]'));
    if (go) go.focus();
    else { const note = b.querySelector('small'); if (note) scSay(note.textContent.replace(/^\s*·\s*/, '')); else scShortFocus(b); }
    return;
  }
  if (k === 'board') cmPick(b.dataset.v);
  else if (k === 'board-off') cmPick('hot');   // 칩 줄 맨 앞 「내 글 ✕」 — 그 보기를 끄고 인기로
  else if (k === 'board-sheet') cmBoardsSheet();
  else if (k === 'board-pick') { closeSheet(); cmPick(b.dataset.v, true); }
  else if (k === 'pin') cmPinPress(b);           // 「게시판 ›」 시트의 고정 단추(BD-02)
  else if (k === 'req-close') cmReqDismiss(b);   // 거절된 게시판 신청 줄 닫기
  else if (k === 'board-new') cmBoardNew();
  else if (k === 'board-send') scRun(b, cmBoardSend, '신청하는 중…');
  else if (k === 'open') cmOpenPost(b.dataset.id, b);
  else if (k === 'boards-retry') scRun(b, cmBoardsRetry, '불러오는 중…');
  else if (k === 'compose') cmCompose({}, b);
  /* (재설계 R9a) 찾기(BD-08) · 「게시판 ›」 시트 줄 ⋮ → 「인기에서 빼기」(BD-13) · 종(BD-17) · 쓰기 화면의 「게시판 ⌄」·공고 붙이기(BD-09) */
  else if (k === 'find') { if (cm.find) cmFindOff(); else cmFindOpen(); }
  else if (k === 'find-off') cmFindOff();
  else if (k === 'find-scope') cmFindScope(b.dataset.v);
  else if (k === 'find-all') { cmFindScope('all'); const c = document.querySelector('#cm-find-scope .chip[data-v="all"]'); if (c) c.focus({ preventScroll: true }); }
  else if (k === 'find-retry') cmFindRun();
  else if (k === 'find-recent') { const q = document.getElementById('cm-find-q'); if (q && cm.find) { q.value = b.dataset.v; cm.find.q = b.dataset.v; q.focus({ preventScroll: true }); cmFindRun(); } }
  else if (k === 'find-forget') { cm.recent = cm.recent.filter((w) => w !== b.dataset.v); cmFindOut(); const q = document.getElementById('cm-find-q'); if (q) q.focus({ preventScroll: true }); }
  else if (k === 'board-more') cmBoardMore(b.dataset.v);
  else if (k === 'board-mute') cmBoardMute(b.dataset.v);
  else if (k === 'follow') cmFollowPress(b);
  else if (k === 'wboard') cmWboardOpen();
  else if (k === 'wboard-set') { closeSheet(); cmComposeBoard(b.dataset.v); }   // 쓰던 제목·내용은 그대로 남는다(scDraft)
  else if (k === 'wref-pick') cmWrefPickOpen();
  else if (k === 'wref-set') cmWrefSet(b.dataset.kind, b.dataset.id);
  else if (k === 'wref-off') cmWrefOff();
  else if (k === 'post-menu') cmPostMenu();                       // 글 화면 머리줄 ⋮(S8)
  else if (k === 'cmt-menu') cmCommentMenu(b.dataset.id, b.dataset.mine === '1');
  else if (k === 'hide') cmHidePost(b.dataset.id);                // ⋮ 「숨기기」(BD-13)
  else if (k === 'ref-open') cmRefGo(b);                          // 글의 공고 줄 → 그 공고 시트(BD-05)
  /* ⋮ 메뉴의 「고치기」 — 메뉴 줄은 시트와 함께 사라지니 쓰기 화면에서 돌아오면 초점은 글 화면 머리줄 ⋮ 로 */
  else if (k === 'edit') cmCompose({ edit: cm.post }, (b.closest('[data-sc-menu]') && document.querySelector('#cpost-acts [data-cm="post-menu"]')) || b);
  else if (k === 'vote') cmVote(b.dataset.id);
  else if (k === 'save') cmSave(b.dataset.id);
  /* 후기 열람·지우기·끌어올리기·채택은 되돌릴 수 없거나 토큰이 나간다 — 두 번 눌러야 한다(S10) */
  else if (k === 'unlock') { const n = scPrice('review.read'); if (scArm(b, n ? `한 번 더 누르면 토큰 ${n}개를 써요` : '한 번 더 누르면 열어요')) scRun(b, () => cmUnlock(b.dataset.id), '여는 중…'); }
  else if (k === 'del') { if (scArm(b, '한 번 더 누르면 지워요')) scRun(b, () => cmDelete(b.dataset.id)); }
  else if (k === 'bump') { const n = scPrice('post.bump'); if (scArm(b, n ? `한 번 더 누르면 토큰 ${n}개를 써요` : '한 번 더 누르면 끌어올려요')) scRun(b, () => cmBump(b.dataset.id)); }
  else if (k === 'accept') { if (scArm(b, '한 번 더 누르면 채택해요')) scRun(b, () => cmAccept(b.dataset.id)); }
  else if (k === 'cmt-del') { if (scArm(b, '한 번 더 누르면 지워요')) scRun(b, () => cmCommentDelete(b.dataset.id)); }
  else if (k === 'reply') {
    cm.replyTo = Number(b.dataset.id);
    const el = document.getElementById('cm-reply-to');
    /* 닉네임은 남이 쓴 글자다 — textContent 로만 넣는다. 잘못 눌렀으면 ✕(F19 — 전에는 시트를 닫아야만 풀렸다 · BD-01 「익명1에게 답글 ✕」) */
    if (el) {
      el.textContent = '';
      const who = document.createElement('span');
      who.id = 'cm-reply-who'; who.textContent = `${b.dataset.name}에게 답글`;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'sc-reply-x'; x.dataset.cm = 'reply-off'; x.setAttribute('aria-label', '답글 취소'); x.textContent = '✕';
      el.append(who, x);
      el.hidden = false;
    }
    const input = document.getElementById('cm-cmt-in');
    /* 초점은 입력칸으로 간다 — 낭독기가 칸 이름(「댓글 입력」)과 함께 누구에게 답하는지도 읽게 띠 글자를 칸의 설명으로(R4 검토 · 풀면 뗀다) */
    if (input) { if (el) input.setAttribute('aria-describedby', 'cm-reply-who'); input.focus(); }
  }
  else if (k === 'reply-off') {
    cm.replyTo = null;
    cmReplyBandOff();
    const input = document.getElementById('cm-cmt-in');
    if (input) input.focus();   // 지운 ✕ 에 초점이 남지 않게 — 쓰던 칸으로
  }
  else if (k === 'ref-compose') { const ref = cmRefOf(b); if (ref) cmCompose({ slug: 'notice-talk', ref }, b); }
  else if (k === 'ref-all') { const ref = cmRefOf(b); if (ref) cmRefOpen(ref, b, 'talk'); }   // 공고 모아 보기 화면(BD-05 · ‹ = 이 공고 시트)
  else if (k === 'ref-tab') cmRefTabPick(b);   // 공고 모아 보기의 글자 탭 「이야기 · 팀원 모집」(RC-08)
}

if (typeof module !== 'undefined' && module.exports) module.exports = { CM_BOUNTIES, CM_POST_COLS, CM_DEFAULT_PINS };

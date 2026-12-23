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
const CM_VIEWS = { mine: '내 글', commented: '댓글 단 글', saved: '저장한 글' };   // 「게시판 ›」 시트 「내 활동」이 고르는 보기(칩 줄 맨 앞 「○○ ✕」)
const CM_HIDE_MAX = 500;      // 숨긴 글 번호 — 이 기기에 이만큼까지(오래된 것부터 빠진다 · BD-13)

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
};
function cmReset() {
  cm.boards = null; cm.boardsErr = null; cm.posts = null; cm.post = null; cm.comments = []; cm.replyTo = null; cm.postsErr = null; cm.at = 0; cm.atKey = ''; cm.refView = null;
  cm.pins = null; cm.seenBoards = null; cm.reqClosed = null; cm.hidden = null;   // 계정이 바뀌면 그 계정의 것을 다시 읽는다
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

/* ---------------- 목록 ---------------- */
async function cmLoadPosts() {
  const key = cmListKey();
  let q = `select=${CM_POST_COLS}&limit=50`;
  if (cm.pick === 'hot') q += `&status=eq.open&created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}&order=like_count.desc,comment_count.desc,id.desc`;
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
  if (newCmt) t.push(`<span class="sc-tag best">새 댓글 ${Number(newCmt)}</span>`);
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
  const nums = [Number(p.like_count) ? `추천 ${Number(p.like_count)}` : '', Number(p.comment_count) ? `댓글 ${Number(p.comment_count)}` : ''];
  const ref = p.ref_id && !opts.noRef ? cmRefLabel(p, opts.refs) : null;
  return `
    <button type="button" class="sc-post" data-cm="open" data-id="${Number(p.id)}">
      ${mixed && p.board_name ? `<span class="sc-row-ctx">${esc(p.board_name)}</span>` : ''}
      <span class="sc-post-title">${cmTagsHtml(p, newCmt, 2)}${esc(p.title)}</span>
      ${p.preview ? `<span class="sc-post-body">${esc(p.preview)}</span>` : ''}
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
  box.innerHTML = `
    ${scChipRow('cm-boards', cmChipsHtml(), scSlotBtn('data-cm="board-sheet"', '게시판', 0))}
    <div id="cm-list">${fresh ? cmListHtml(cm.posts) : scSkel(4)}</div>`;
  /* 쓰기 알약 글자는 고른 칩을 따른다(합격 후기 게시판 「후기 쓰기」 · 공고 이야기는 없음 · S7) — 칩을 바꾸는 길(cmPick · 늦게 받은 게시판 표)은 scRenderTab 을 지나지 않는다(R3 검토) */
  if (typeof scDrawFab === 'function') scDrawFab();
  if (fresh) { cmListDone(); return Promise.resolve(); }   // 탭을 오갔다 — 30초 안의 사본을 그대로(S2 · 다시 받는 길은 당겨서 새로고침)
  return cmLoadPosts().then((posts) => {
    const el = document.getElementById('cm-list');
    if (!el || sc.tab !== 'board') return;
    el.innerHTML = cm.postsErr ? scLoadFail(cm.postsErr) : cmListHtml(posts);
    cmListDone();
  });
}
/* 목록 — 줄은 목록 항목으로 감싼다(낭독기가 「목록, n개 항목」을 읽는다 · S14) · 숨긴 글은 빼고(BD-13) · 비었으면 무엇이 비었는지 한 줄(S9 — 권유 문장 없음 · 쓰기는 떠 있는 알약이 한다).
   o: { mixed, empty, ref } — 공고 모아 보기(ref)는 섞인 목록이고 「새 댓글」 꼬리표가 없다 */
function cmListHtml(posts, o) {
  const opts = o || {};
  const list = (posts || []).filter((p) => p && !cmIsHidden(p.id));
  if (!list.length) {
    return scEmpty(opts.empty || (cm.pick === 'hot' ? '이번 주 글이 아직 없어요' : cm.pick === 'mine' ? '아직 쓴 글이 없어요' : cm.pick === 'commented' ? '댓글 단 글이 없어요'
      : cm.pick === 'saved' ? '저장한 글이 없어요' : '글이 아직 없어요'));
  }
  const refs = cmRefResolver();
  const mixed = opts.mixed != null ? opts.mixed : cmMixed();
  return `<div role="list">${list.map((p) => `<div role="listitem">${cmPostRowHtml(p, opts.ref ? 0 : cmRowNew(p), { mixed, refs, noRef: !!opts.ref })}</div>`).join('')}</div>`;
}
/* 「내 글」 보기 — 내 글의 새 댓글 수(S12 ③ · BD-06) · 그린 뒤 본 것으로 적는다(cmListDone) */
function cmRowNew(p) {
  if (cm.pick !== 'mine' || !sc.seen) return 0;
  const was = sc.seen.cm && sc.seen.cm[p.id] != null ? Number(sc.seen.cm[p.id]) : null;
  return was != null ? Math.max(0, (Number(p.comment_count) || 0) - was) : 0;
}
/* 목록을 그린 뒤 — 「내 글」이면 새 댓글을 본 것으로 · 방금 올린 글이면 맨 위로 가서 그 줄을 2초 강조(S7 · BD-10) */
function cmListDone() {
  if (cm.pick === 'mine' && Array.isArray(cm.posts) && typeof scNewsSeenPost === 'function') cm.posts.forEach((p) => scNewsSeenPost(Object.assign({}, p, { mine: true })));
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
  const pins = cmPins();
  const newCmt = typeof scNewsCounts === 'function' ? scNewsCounts().board : 0;
  const act = (v, name, dot) => {
    const on = String(cm.pick) === v;
    return `<button type="button" class="sc-row sc-row-go${on ? ' on' : ''}" data-cm="board-pick" data-v="${esc(v)}"${on ? ' aria-current="true"' : ''}>
      <span class="sc-row-main"><b>${esc(name)}${dot ? `<span class="sc-dot" role="img" aria-label="${esc(dot)}"></span>` : ''}</b></span><span class="sc-go" aria-hidden="true">›</span></button>`;
  };
  const brow = (x) => {
    const on = String(cm.pick) === String(x.id), pinned = pins.includes(String(x.id));
    return `<div class="sc-brow">
      <button type="button" class="sc-row sc-row-go${on ? ' on' : ''}" data-cm="board-pick" data-v="${Number(x.id)}"${on ? ' aria-current="true"' : ''}>
        <span class="sc-row-main"><b>${esc(x.name)}${cmBoardHasNew(x) ? '<span class="sc-dot" role="img" aria-label="새 글"></span>' : ''}</b>${x.description ? `<small>${esc(x.description)}</small>` : ''}</span></button>
      <button type="button" class="sc-pin" data-cm="pin" data-v="${Number(x.id)}" aria-pressed="${pinned}" aria-label="${esc(x.name)} 고정">${CM_PIN_SVG}</button></div>`;
  };
  const closed = cmReqClosed();
  const reqs = (cm.boards || []).filter((b) => b.mine && (b.status === 'pending' || (b.status === 'rejected' && !closed.includes(String(b.id)))));
  const html = `
    <h3 class="sheet-title">게시판</h3>
    <h4 class="sc-h">내 활동</h4>
    <div class="sc-rows">${act('mine', CM_VIEWS.mine, newCmt > 0 ? '새 댓글' : '')}${act('commented', CM_VIEWS.commented)}${act('saved', CM_VIEWS.saved)}</div>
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
  const known = (cm.posts || []).find((x) => x.id === pid) || ((cm.refView && cm.refView.posts) || []).find((x) => x.id === pid) || (cm.post && cm.post.id === pid ? cm.post : null);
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
  if (typeof scNewsSeenPost === 'function') scNewsSeenPost(d.p);   // 내 글을 열었다 — 그 글의 새 댓글은 본 것(S12 「그 줄을 열면 그 줄」)
  if (opts.scroll != null) appScrollTo(opts.scroll);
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
  const swap = (sel, row, mixed, noRef) => {
    const el = row && document.querySelector(sel);
    if (!el) return;
    const t = document.createElement('template');
    t.innerHTML = cmPostRowHtml(row, 0, { mixed, noRef }).trim();
    if (t.content.firstElementChild) el.innerHTML = t.content.firstElementChild.innerHTML;
  };
  swap(`#cm-list .sc-post[data-id="${Number(p.id)}"]`, patch(cm.posts), cmMixed());
  swap(`#cref-list .sc-post[data-id="${Number(p.id)}"]`, patch(cm.refView && cm.refView.posts), true, true);
}
/* 그 줄을 화면 목록에서 뺀다(지웠다 · 숨겼다) — 다 빠졌으면 목록을 새로 그려 「없어요」가 보이게. drop 이면 사본에서도 지운다(지운 글) */
function cmRowsGone(id, drop) {
  const n = Number(id);
  if (drop) {
    if (Array.isArray(cm.posts)) cm.posts = cm.posts.filter((x) => x.id !== n);
    if (cm.refView && Array.isArray(cm.refView.posts)) cm.refView.posts = cm.refView.posts.filter((x) => x.id !== n);
  }
  document.querySelectorAll(`#cm-list .sc-post[data-id="${n}"], #cref-list .sc-post[data-id="${n}"]`).forEach((el) => (el.closest('[role="listitem"]') || el).remove());
  const left = (sel) => !document.querySelector(`${sel} .sc-post`);
  if (sc.tab === 'board' && document.getElementById('cm-list') && left('#cm-list') && Array.isArray(cm.posts)) { const el = document.getElementById('cm-list'); el.innerHTML = cmListHtml(cm.posts); }
  if (document.getElementById('cref-list') && left('#cref-list') && cm.refView) { const el = document.getElementById('cref-list'); el.innerHTML = cmListHtml(cm.refView.posts, { mixed: true, ref: true, empty: '아직 이야기가 없어요' }); }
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
    ${price ? `<p class="sc-cost">${esc(scCostLine('review.read', price, `지금 ${scTokens()}개`))}</p>` : ''}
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
  /* 머리줄 오른쪽 ⋮ 하나(S6 · S8) — 드문 동작(숨기기 · 신고 · 차단 · 고치기 · 끌어올리기 · 지우기)은 그 메뉴 안. 반응 줄은 「추천 n · 저장」 둘뿐(BD-04) */
  const acts = document.getElementById('cpost-acts');
  if (acts) acts.innerHTML = scMoreBtn(`data-cm="post-menu" data-id="${Number(p.id)}"`, '글 더 보기');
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
      ${p.mine ? '' : `<button type="button" class="chip ${p.liked ? 'active' : ''}" aria-pressed="${!!p.liked}" data-cm="vote" data-id="${Number(p.id)}">추천 ${Number(p.like_count) || 0}</button>`}
      <button type="button" class="chip ${p.saved ? 'active' : ''}" aria-pressed="${!!p.saved}" data-cm="save" data-id="${Number(p.id)}">${p.saved ? '저장됨' : '저장'}</button>
    </div>
    <h4 class="sc-h">댓글${open ? ' ' + open : ''}</h4>
    <div id="cm-cmts">${tops.length ? `<div role="list">${tops.map((c) => cmCommentHtml(c, p, b) + kids(c.id).map((k) => cmCommentHtml(k, p, b)).join('')).join('')}</div>`
      : '<p class="sc-none">아직 댓글이 없어요</p>'}</div>`;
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
        <input type="text"${id('cm-cmt-in')} maxlength="1000" placeholder="댓글" aria-label="댓글 입력"${off ? ' disabled' : ` data-keep="cm:cmt:${Number(pid)}"`} value="${esc(draft)}" />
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
    if (btn) { btn.classList.toggle('active', liked); btn.setAttribute('aria-pressed', String(liked)); btn.textContent = `추천 ${n}`; }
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
   ⚠️ 게시판 ⌄ 줄 · 신원 줄 · 공고 붙이기 도구 줄(BD-09 · P1)은 아직 — 지금은 옛 시트의 칸을 그대로 옮겼다 */
async function cmCompose(opts, from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const o = opts || {};
  if (!cm.boards) await cmLoadBoards();
  const edit = o.edit || null;
  /* 🔴 게시판 표를 못 받았으면 「게시판을 골라 주세요」가 아니라 그 까닭(다음에 누르면 다시 받는다 — cmLoadBoards 가 [] 로 굳히지 않는다).
     고치기는 게시판 표가 없어도 연다 — 제목·본문만 고친다 */
  if (!edit && cm.boards === null) { scFail(cm.boardsErr || {}); return; }
  /* 게시판을 안 고른 채(인기 · 내 활동) 누르면 **쓰는 화면에서 고른다**(F45) — 공고에 붙는 게시판·합격 후기는 제 자리에서만 시작한다 */
  const writable = (cm.boards || []).filter((x) => x.status === 'open' && !x.ref_board && !x.review);
  const fixed = edit ? cmBoard(edit.board_id) : o.slug ? cmBoardBySlug(o.slug) : cmBoard(cm.pick);
  const choose = !edit && !fixed && writable.length > 0;
  /* 고른 게시판도 쓰던 글처럼 남는다(S7 「모든 칸·칩 data-keep」 · R3 검토 — 전에는 X 로 닫았다 열면 제목·내용은 그대로인데 게시판만 첫 게시판으로 돌아가 다른 곳에 올라갔다) */
  const keptBoard = choose ? writable.find((x) => String(x.id) === scDraft('cm:new:board')) : null;
  const first = fixed || (edit ? null : cmBoard(o.board) || keptBoard || writable[0] || null);
  if (!first && !edit) { toast('글을 쓸 게시판을 골라 주세요'); return; }
  const ref = o.ref || null;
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
  const cfg = {
    key: edit ? 'cm:edit:' + Number(edit.id) : 'cm:new', title: edit ? '글 고치기' : first.name, go: edit ? '저장' : '올리기', busy: edit ? '저장하는 중…' : '올리는 중…', keep,
    board: first,
    body: () => {
      const b = cfg.board;
      return `
      ${ref && !edit ? `<p class="sc-post-ref">${esc(ref.title || '')}</p>` : ''}
      ${choose ? `<div class="field"><span class="field-label" id="cm-wboard-l">어느 게시판에</span>
        <div class="chip-group" id="cm-wboard" role="group" aria-labelledby="cm-wboard-l">${writable.map((x) => `<button type="button" class="chip ${x.id === b.id ? 'active' : ''}" aria-pressed="${x.id === b.id}" data-cm="compose-board" data-v="${Number(x.id)}">${esc(x.name)}</button>`).join('')}</div></div>` : ''}
      ${!edit && b.review ? `<div class="field"><span class="field-label">어느 공고의 후기인가요</span>
        ${scChips('cm-badge', badges.map((x) => [x.ref, x.title || x.ref]), badges[0].ref, '어느 공고의 후기인가요', 'cm:new:badge')}</div>` : ''}
      ${scWriteField({ id: 'cm-title', label: '제목', ph: '제목', max: 60, req: true, count: true, contact: 'loose', bare: true, keep: edit ? null : 'cm:new:title', value: edit ? edit.title : undefined })}
      ${scWriteField({ id: 'cm-body', label: '내용', ph: '내용', max: 4000, rows: 8, req: true, count: true, contact: 'loose', bare: true, keep: edit ? null : 'cm:new:body', value: edit ? edit.body : undefined })}
      ${!edit && b.anon_ok ? '<label class="sc-check"><input type="checkbox" id="cm-anon" checked /> 익명으로 <small>(끄면 닉네임이 보여요)</small></label>' : ''}
      ${!edit && b.qna && !b.ref_board ? `<div class="field"><span class="field-label">현상금 (올릴 때 나가고, 채택한 답에 가요)</span>
        ${scChips('cm-bounty', CM_BOUNTIES.map((n) => [n, n ? `토큰 ${n}` : '없음']), 0, '현상금', 'cm:new:bounty')}</div>` : ''}`;
    },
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
      let refKind = ref ? ref.kind : null, refId = ref ? ref.id : null, refTitle = ref ? ref.title || null : null;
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
      const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
      if (ref) {
        if (at === 'cref' && cm.refView) { cm.refView.posts = null; cmRefDraw(cm.refView.ref, {}); }
        return;
      }
      if (at === 'community' && sc.tab === 'board') {
        cm.pick = String(cfg.board.id);
        cmSavePick();
        cmRender();
      }
    },
  };
  scWriteOpen(cfg, from);
}
/* 쓰기 화면에서 게시판을 바꾼다 — 그 게시판의 칸(익명 · 현상금)으로 다시 그린다(쓰던 제목·본문은 그대로 — data-keep) · 초점은 새로 고른 칩 */
function cmComposeBoard(id) {
  const cfg = sc.write;
  const b = cmBoard(id);
  if (!cfg || !b || !cfg.board) return;
  cfg.board = b;
  cfg.title = b.name;
  if (cfg.keep) { if (!sc.drafts) sc.drafts = {}; sc.drafts[cfg.keep + 'board'] = String(b.id); }   // 올리면 cm:new: 와 함께 지워진다
  scDrawWrite(cfg);
  const c = document.querySelector(`#cm-wboard .chip[data-v="${Number(b.id)}"]`);
  if (c) c.focus({ preventScroll: true });
}

/* ---------------- 게시판 만들기 신청 ---------------- */
/* 「게시판 ›」 시트에서 연다 — 그 시트를 갈아 끼우고 「돌아가기」가 그 시트로(S4 — 시트 위 시트 없음) */
function cmBoardNew() {
  if (!scVerified()) { scVerifyOpen(); return; }
  scSheet(`
    <h3 class="sheet-title">게시판 만들기</h3>
    <p class="sc-lead">운영자 승인 뒤에 열려요.</p>
    <label class="field"><span class="field-label">게시판 이름 (2~20자)</span><input type="text" id="cm-bname" maxlength="20" /></label>
    <label class="field"><span class="field-label">어떤 곳인가요</span><input type="text" id="cm-bdesc" maxlength="100" /></label>
    <div class="field"><span class="field-label">누가 보나요</span>
      ${scChips('cm-bscope', [['school', '우리 학교만'], ['all', '모든 학교']], 'school', '누가 보나요')}</div>
    <p class="auth-err" id="cm-berr" hidden></p>
    <button class="btn btn-primary btn-lg" data-cm="board-send">신청하기</button>
    <button type="button" class="btn-link sc-blocks-link" data-sc="back">돌아가기</button>`);
  sc.back = () => cmBoardsSheet();
}
async function cmBoardSend() {
  const name = scVal('cm-bname');
  if (name.length < 2) { scErrShow('cm-berr', '게시판 이름을 2자 이상 적어 주세요'); return; }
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
  /* 댓글 줄 — 칠 때마다 「등록」 켜짐 · 「익명」을 끄면 나갈 이름(닉네임) */
  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'cm-cmt-in') cmCmtSync(); });
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'cm-cmt-anon') cmCmtSync(); });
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
  else if (k === 'compose-board') cmComposeBoard(b.dataset.v);   // 쓰던 제목·내용은 그대로 남는다(scDraft)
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

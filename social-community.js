/* ============================================================
   한대장 — 커뮤니티 게시판 (2026-11-28 개발자 지시)
   ------------------------------------------------------------
   게시판 · 글 · 댓글 · 추천 · 채택·현상금 · 합격 후기 · 학생이 만드는 게시판(승인 뒤 열림) ·
   공고마다 붙는 「이야기」. 문턱·공용 부품은 social.js, 접근 규칙은 서버(0011_social_community.sql).

   되돌리지 말 것
   · 익명 글의 글쓴이는 서버만 안다 — 이 파일이 받는 것은 `mine`(내 글인가)뿐이다. 글쓴이 번호를 찾으려 하지 말 것.
   · 글·댓글에 닉네임·학교를 **보내지 않는다**(서버가 적는다). 보내는 것은 게시판 번호·제목·본문·익명 여부·붙은 공고·현상금뿐.
   · 합격 후기의 잠긴 본문은 서버가 잘라서 준다(앞 40자). 앱에서 가리는 것이 아니다 — 여기서 '풀린 척' 할 방법이 없다.
   · 글자는 전부 esc() — 링크로 바꿔 그리지 않는다(글 속 주소를 누르는 단추로 만들면 외부 유도 길이 된다).
   · 글은 시트가 아니라 **글 화면**(#screen-cpost · 2026-12-22 재설계 R1 · D2)이다 — 열기는 scNav, 나가기는 scNavBack(social.js).
     돌아가면 목록을 다시 받지 않는다(보던 자리 그대로) · 글에서 바뀐 숫자는 목록의 그 줄만 고친다(cmPatchRow).
   ============================================================ */

const CM_BOUNTIES = [0, 3, 5, 10];
const CM_POST_COLS = 'id,board_id,board_slug,board_name,review,nickname,school,anon,title,locked,ref_kind,ref_id,ref_title,bounty,accepted_id,status,like_count,comment_count,best,created_at,mine,liked,saved';

const cm = {
  boards: null,       // 게시판 표 — null 은 '아직 모른다'(안 받았거나 못 받았다) · 받은 것만 배열이다
  boardsErr: null,    // 게시판 표를 못 받아 왔을 때의 답 — 못 받은 것을 [] 로 굳히지 않는다(익명이 되는 게시판인지 모른 채 댓글 줄을 그리게 된다 · cmLoadBoards)
  pick: 'hot',        // 'hot' · 'mine' · 'saved' · 게시판 번호 · 'ref'
  ref: null,          // { kind, id, title } — 공고 이야기만 볼 때
  posts: null,
  post: null,         // 열린 글
  comments: [],
  replyTo: null,
  postsErr: null,     // 글 목록을 못 받아 왔을 때의 답(없는 것과 못 받은 것을 가른다)
  seq: 0,             // 글 화면에 그리는 차례 번호 — 받아 오는 사이 다른 글을 열었거나 나갔으면 늦게 온 답을 그리지 않는다
  at: 0,              // 글 목록을 받은 때 · atKey — 무엇을 받았나(칩 · 공고) — 탭을 오갈 때 30초 안이면 다시 받지 않는다(S2 · scFresh)
  atKey: '',
  flash: null,        // 방금 올린 글 번호 — 그 목록(또는 공고 시트 「이야기」)에서 그 줄 제목을 2초 강조(S7 · BD-10 · scFlash)
};
function cmReset() { cm.boards = null; cm.boardsErr = null; cm.posts = null; cm.post = null; cm.comments = []; cm.replyTo = null; cm.postsErr = null; cm.at = 0; cm.atKey = ''; }
/* 지금 칩이 받는 목록의 열쇠 — 같은 열쇠의 사본만 다시 쓴다 */
function cmListKey() { return cm.pick === 'ref' && cm.ref ? `ref:${cm.ref.kind}:${cm.ref.id}` : String(cm.pick); }
function cmBoard(id) { return (cm.boards || []).find((b) => String(b.id) === String(id)) || null; }
function cmBoardBySlug(slug) { return (cm.boards || []).find((b) => b.slug === slug) || null; }

/* 게시판 표를 받는다. 🔴 못 받으면 cm.boards 는 그대로 둔다(처음이면 null — '모른다') — 전에는 [] 로 굳혀 ① 그 뒤로 다시 받지 않았고
   ② 글 화면이 게시판을 못 찾아 「익명으로」 칸 없이 댓글 줄을 그려 **댓글이 닉네임으로 나갔다**(2026-12-22 R1 검토 · 익명이 기본) */
async function cmLoadBoards() {
  const res = await scList('cm_boards_v', 'select=id,slug,name,description,kind,partition,qna,review,ref_board,anon_ok,status,reject_reason,school_only,mine&order=sort.asc,id.asc');
  if (res.ok && Array.isArray(res.json)) { cm.boards = res.json; cm.boardsErr = null; }
  else cm.boardsErr = res;
  return cm.boards;
}
async function cmLoadPosts() {
  let q = `select=${CM_POST_COLS}&limit=50`;
  if (cm.pick === 'hot') q += `&status=eq.open&created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}&order=like_count.desc,comment_count.desc,id.desc`;
  else if (cm.pick === 'mine') q += '&mine=is.true&order=id.desc';
  else if (cm.pick === 'saved') q += '&saved=is.true&status=eq.open&order=id.desc';
  else if (cm.pick === 'ref' && cm.ref) q += `&status=eq.open&ref_kind=eq.${encodeURIComponent(cm.ref.kind)}&ref_id=eq.${encodeURIComponent(cm.ref.id)}&order=id.desc`;
  else q += `&board_id=eq.${Number(cm.pick)}&status=eq.open&order=bumped_at.desc`;
  const key = cmListKey();
  const res = await scList('cm_posts_v', q);
  cm.postsErr = res.ok ? null : res;
  cm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  cm.at = res.ok ? Date.now() : 0;
  cm.atKey = key;
  return cm.posts;
}

/* 목록 한 줄(S3 피드 줄 · 2026-12 재설계 R3) — 줄 전체가 단추 하나. 위→아래: ⓐ 맥락(섞인 목록 — 인기 · 내 글 · 저장한 글 — 에서만 게시판 이름) → ⓑ 꼬리표 + 제목(2줄까지) →
   ⓓ 붙은 공고 이름 → ⓔ 메타(누가 · 언제 · **0 아닌 숫자만** 「추천 14 · 댓글 3」 · --text-sub). 숫자는 메타 끝(오른쪽 끝은 마스코트에 가린다 — 사진 04).
   이름 글의 학교는 학교가 섞이는 게시판에서만(학교별 게시판은 다 같은 학교다) · 익명 글은 창이 학교를 비운다.
   newCmt — 「내 글」 보기에서 내 글의 새 댓글 수(S12 ③ · 꼬리표 「새 댓글 n」) */
function cmPostRowHtml(p, newCmt) {
  const mixed = cm.pick === 'hot' || cm.pick === 'mine' || cm.pick === 'saved';
  const b = cmBoard(p.board_id);
  const school = p.school && !(b && b.partition) ? p.school : '';
  const nums = [Number(p.like_count) ? `추천 ${Number(p.like_count)}` : '', Number(p.comment_count) ? `댓글 ${Number(p.comment_count)}` : ''];
  const tags = `${newCmt ? `<span class="sc-tag best">새 댓글 ${Number(newCmt)}</span>` : ''}${p.best ? '<span class="sc-tag best">베스트</span>' : ''}${p.bounty ? `<span class="sc-tag">현상금 ${Number(p.bounty)}</span>` : ''}${p.review ? '<span class="sc-tag ok">합격 인증</span>' : ''}${p.status === 'hidden' ? '<span class="sc-tag">내려간 글</span>' : ''}`;
  return `
    <button type="button" class="sc-post" data-cm="open" data-id="${Number(p.id)}">
      ${mixed && p.board_name ? `<span class="sc-row-ctx">${esc(p.board_name)}</span>` : ''}
      <span class="sc-post-title">${tags}${esc(p.title)}</span>
      ${p.ref_title ? `<span class="sc-post-ref">${esc(p.ref_title)}</span>` : ''}
      <span class="sc-post-meta">${[esc(p.nickname), school ? esc(school) : '', esc(scWhen(p.created_at)), ...nums].filter(Boolean).join(' · ')}</span>
    </button>`;
}

function cmRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return Promise.resolve();
  if (cm.boards === null) {
    box.innerHTML = scSkel(4);
    return cmLoadBoards().then(() => {
      if (sc.tab !== 'board') return null;
      /* 🔴 못 받았으면 빈 칩 줄(인기·내 글·저장한 글만)로 그리지 않는다 — 까닭 + 다시 불러오기(없는 것과 못 받은 것은 다르다 · 13-1).
         여기서 cmRender 를 다시 부르면 또 받으러 가 끝없이 돈다 */
      if (cm.boards === null) { const el = $('#sc-pane'); if (el) el.innerHTML = scLoadFail(cm.boardsErr); return null; }
      return cmRender();
    });
  }
  const open = cm.boards.filter((b) => b.status === 'open');
  if (cm.pick !== 'hot' && cm.pick !== 'mine' && cm.pick !== 'saved' && cm.pick !== 'ref' && !cmBoard(cm.pick)) cm.pick = 'hot';   // 사라진 게시판(기억한 칩 · BD-14)이면 인기
  /* 칩 = 보기만(S2 — 2026-12-22 재설계 R2): 「인기」 + 게시판. 「내 글」·「저장한 글」(내 것)과 「게시판 만들기」(하는 일)는 오른쪽 칸 「게시판 ›」 시트로 옮겼다.
     그 시트에서 「내 글」을 고르면 칩 줄 맨 앞에 「내 글 ✕」가 선다(공고 이야기 보기도 같은 꼴) — 누르면 끄고 인기로.
     ⚠️ 고정한 게시판만 칩에 두는 것(BD-02 고정 · 처음 넷 D25)은 게시판 단계에서 — 지금은 열린 게시판 전부 */
  const view = cm.pick === 'ref' && cm.ref ? (cm.ref.title || '공고 이야기') : cm.pick === 'mine' ? '내 글' : cm.pick === 'saved' ? '저장한 글' : '';
  const chips = (view ? `<button type="button" class="chip active sc-chip-x" aria-pressed="true" data-cm="board-off">${esc(view)}<span aria-hidden="true"> ✕</span></button>` : '')
    + [['hot', '인기'], ...open.map((x) => [String(x.id), x.name])].map(([v, l]) =>
      `<button type="button" class="chip ${String(cm.pick) === v ? 'active' : ''}" aria-pressed="${String(cm.pick) === v}" data-cm="board" data-v="${esc(v)}">${esc(l)}</button>`).join('');
  /* (재설계 R3) 쓰기는 목록 위 줄이 아니라 가운데 쓰기 알약(S7 · scFabAction — 어느 칩에서나 · 합격 후기 게시판이면 「후기 쓰기」) · 게시판 설명은 「게시판 ›」 시트에 있다 */
  const key = cmListKey();
  const fresh = Array.isArray(cm.posts) && !cm.postsErr && cm.atKey === key && scFresh(cm.at);
  box.innerHTML = `
    ${scChipRow('cm-boards', chips, scSlotBtn('data-cm="board-sheet"', '게시판', 0))}
    <div id="cm-list">${fresh ? cmListHtml(cm.posts) : scSkel(4)}</div>`;
  /* 쓰기 알약 글자는 고른 칩을 따른다(합격 후기 게시판 「후기 쓰기」 · S7) — 칩을 바꾸는 길(cmPick · 늦게 받은 게시판 표)은 scRenderTab 을 지나지 않는다(R3 검토) */
  if (typeof scDrawFab === 'function') scDrawFab();
  if (fresh) { cmListDone(); return Promise.resolve(); }   // 탭을 오갔다 — 30초 안의 사본을 그대로(S2 · 다시 받는 길은 당겨서 새로고침)
  return cmLoadPosts().then((posts) => {
    const el = document.getElementById('cm-list');
    if (!el || sc.tab !== 'board') return;
    el.innerHTML = cm.postsErr ? scLoadFail(cm.postsErr) : cmListHtml(posts);
    cmListDone();
  });
}
/* 목록 — 줄은 목록 항목으로 감싼다(낭독기가 「목록, n개 항목」을 읽는다 · S14) · 비었으면 무엇이 비었는지 한 줄(S9 — 권유 문장 없음 · 쓰기는 떠 있는 알약이 한다) */
function cmListHtml(posts) {
  if (!posts.length) {
    return scEmpty(cm.pick === 'hot' ? '이번 주 글이 아직 없어요' : cm.pick === 'mine' ? '아직 쓴 글이 없어요' : cm.pick === 'saved' ? '저장한 글이 없어요' : '글이 아직 없어요');
  }
  /* 「내 글」 보기 — 내 글의 새 댓글 수를 꼬리표로(S12 ③ · BD-06) · 그린 뒤 본 것으로 적는다(cmListDone) */
  const seen = cm.pick === 'mine' && sc.seen ? sc.seen.cm || {} : null;
  return `<div role="list">${posts.map((p) => {
    const was = seen && seen[p.id] != null ? Number(seen[p.id]) : null;
    return `<div role="listitem">${cmPostRowHtml(p, was != null ? Math.max(0, (Number(p.comment_count) || 0) - was) : 0)}</div>`;
  }).join('')}</div>`;
}
/* 목록을 그린 뒤 — 「내 글」이면 새 댓글을 본 것으로 · 방금 올린 글이면 맨 위로 가서 그 줄을 2초 강조(S7 · BD-10) */
function cmListDone() {
  if (cm.pick === 'mine' && Array.isArray(cm.posts) && typeof scNewsSeenPost === 'function') cm.posts.forEach((p) => scNewsSeenPost(Object.assign({}, p, { mine: true })));
  if (cm.flash) {
    const el = document.querySelector(`#cm-list .sc-post[data-id="${Number(cm.flash)}"]`);
    if (el) { appScrollTo(0); scFlash(el); cm.flash = null; }
  }
}

/* 고른 칩을 이 기기에 기억한다(BD-14 · S2 — 계정마다 · 🔴 공고 이야기 보기('ref')는 적지 않는다: 그 공고에서 잠깐 본 것이다) */
function cmSavePick() { if (cm.pick !== 'ref' && typeof scStoreSet === 'function') scStoreSet('cm-pick', cm.pick); }
/* 기억한 칩을 되살린다 — 아는 꼴(인기 · 내 글 · 저장한 글 · 게시판 번호)만. 그 게시판이 사라졌으면 cmRender 가 인기로 돌린다 */
function cmRestorePick() {
  const v = typeof scStoreGet === 'function' ? scStoreGet('cm-pick') : null;
  cm.pick = v === 'hot' || v === 'mine' || v === 'saved' || /^\d{1,12}$/.test(String(v || '')) ? v : 'hot';
  cm.ref = null;
}
/* 칩을 고른다 — 칩 줄은 다시 그려지므로 칩(또는 시트)에서 고른 것이면 초점을 새로 고른 칩에 둔다(키보드·낭독기가 문서 맨 앞으로 떨어지지 않게) */
function cmPick(v, refocus) {
  const keep = refocus || !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#cm-boards'));
  cm.pick = v;
  if (cm.pick !== 'ref') cm.ref = null;
  cm.posts = null;
  cmSavePick();
  cmRender();
  if (keep) { const c = document.querySelector('#cm-boards .chip.active'); if (c) c.focus({ preventScroll: true }); }
}
/* 「게시판 ›」 시트(칩 줄 오른쪽 칸 · S2 · BD-02 의 틀) — 내 활동(내 글 · 저장한 글) · 게시판(이름 + 설명 · 누르면 그 게시판) · 내 게시판 신청 상태 · 게시판 만들기.
   🔴 목록 위에 깔던 정보 띠(「승인을 기다리고 있어요」)는 여기로 옮겼다 — 목록 위 상태 줄은 '지금 할 일' 하나만(S1).
   ⚠️ 고정(📌)·새 글 점·「댓글 단 글」·학교별 묶음은 게시판 단계(BD-02)에서 */
function cmBoardsSheet() {
  const open = (cm.boards || []).filter((b) => b.status === 'open');
  const waiting = (cm.boards || []).filter((b) => b.mine && b.status !== 'open');
  const row = (v, name, small) => {
    const on = String(cm.pick) === String(v);
    return `<button type="button" class="sc-row sc-row-go${on ? ' on' : ''}" data-cm="board-pick" data-v="${esc(v)}"${on ? ' aria-current="true"' : ''}>
      <span class="sc-row-main"><b>${esc(name)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span><span class="sc-go" aria-hidden="true">›</span></button>`;
  };
  scSheet(`
    <h3 class="sheet-title">게시판</h3>
    <h4 class="sc-h">내 활동</h4>
    <div class="sc-rows">${row('mine', '내 글')}${row('saved', '저장한 글')}</div>
    ${cm.boards === null ? scLoadFail(cm.boardsErr || {}, true) : open.length ? `<h4 class="sc-h">게시판</h4>
    <div class="sc-rows">${open.map((x) => row(x.id, x.name, [x.description || '', x.school_only ? '우리 학교만' : ''].filter(Boolean).join(' · '))).join('')}</div>` : ''}
    ${waiting.map((x) => `<p class="sc-lead">「${esc(x.name)}」 ${x.status === 'pending' ? '게시판 승인을 기다리고 있어요' : '게시판 신청이 거절됐어요' + (x.reject_reason ? ' — ' + esc(x.reject_reason) : '')}</p>`).join('')}
    <button type="button" class="btn btn-outline sc-wide" data-cm="board-new">게시판 만들기</button>`, () => cmBoardsSheet());
}

/* ---------------- 글 보기 ---------------- */
async function cmFetchPost(id) {
  const [pr, cr] = await Promise.all([
    scList('cm_posts_v', `id=eq.${Number(id)}&select=${CM_POST_COLS},body`),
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
/* 글을 연다 — 시트가 아니라 **글 화면**(#screen-cpost · 재설계 R1 · D2 · BD-01). 어디서 열었든(목록 · 공고 시트) ‹ 는 그 자리로(scNavBack).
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
  const known = (cm.posts || []).find((x) => x.id === pid) || (cm.post && cm.post.id === pid ? cm.post : null);
  if (known) scPageHead('cpost', known.board_name, cmBoardScope(cmBoard(known.board_id)));
  else if (!opts.quiet) scPageHead('cpost', '글', '');   // 그 자리에서 다시 받을 때(차단 뒤 — 사본이 비었다)는 지금 머리를 그대로 둔다
  const body = document.getElementById('cpost-body'), foot = document.getElementById('cpost-foot'), acts = document.getElementById('cpost-acts');
  if (!opts.quiet) {
    if (acts) acts.innerHTML = '';   // ⋮ 는 글을 받은 뒤에(내 글인지 알아야 메뉴가 정해진다)
    if (body) body.innerHTML = scSkel(4);
    /* 아래 줄도 바로(S6 「뼈대는 몸만」) — 받는 동안은 꺼진 댓글 줄 · 받은 뒤 cmDrawPost 가 쓸 수 있는 줄로 바꾼다(잠긴 후기·내려간 글이면 거둔다) */
    if (foot) { delete foot.dataset.id; foot.hidden = false; foot.innerHTML = cmCmtFormHtml(pid, true, true); }
  }
  /* 게시판 표(익명 · 질문 게시판인지)와 내 확인 상태(머리의 학교)도 함께 — 공고 시트에서 바로 열면 아직 안 받았다.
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
/* 목록의 그 줄만 새 값으로 바꾼다(재설계 R1 · BD-01 「연 글의 바뀐 숫자만 그 줄에」) — 돌아가면 목록을 다시 받지 않으므로.
   🔴 줄 단추는 그대로 두고 **속만** 바꾼다 — 단추를 갈아 끼우면(outerHTML) 그 글을 연 단추가 사라져 ‹ 로 돌아왔을 때 초점이 문서 맨 앞(BODY)으로 떨어졌다(R1 검토 · S14) */
function cmPatchRow(p) {
  if (!p || !Array.isArray(cm.posts)) return;
  const i = cm.posts.findIndex((x) => x.id === p.id);
  if (i < 0) return;
  const row = cm.posts[i] = Object.assign({}, cm.posts[i], ...['title', 'like_count', 'comment_count', 'liked', 'saved', 'best', 'bounty', 'accepted_id', 'status'].filter((k) => k in p).map((k) => ({ [k]: p[k] })));
  const el = document.querySelector(`#cm-list .sc-post[data-id="${Number(p.id)}"]`);
  if (!el) return;
  const t = document.createElement('template');
  t.innerHTML = cmPostRowHtml(row).trim();
  if (t.content.firstElementChild) el.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 지운 글은 목록에서도 뺀다 — 다 빠졌으면 목록을 새로 그려 「없어요」가 보이게 */
function cmDropRow(id) {
  if (Array.isArray(cm.posts)) cm.posts = cm.posts.filter((x) => x.id !== Number(id));
  const el = document.querySelector(`#cm-list .sc-post[data-id="${Number(id)}"]`);
  if (el) (el.closest('[role="listitem"]') || el).remove();
  if (Array.isArray(cm.posts) && !cm.posts.length && sc.tab === 'board') cmRender();
}
/* 댓글 하나 — 머리(이름 · 채택 · 시각 · 오른쪽 ⋮) / 본문 / 본문 아래 글자 단추는 **이어 가는 일만**(답글 · 채택). 신고·차단·지우기는 ⋮ 메뉴 안(S8 · BD-04 — 댓글 줄에 「신고」 글자를 두지 않는다) */
function cmCommentHtml(c, p, b) {
  const gone = c.status !== 'open';
  const acts = gone ? '' : [c.parent_id ? '' : `<button type="button" class="btn-link sc-link-go" data-cm="reply" data-id="${Number(c.id)}" data-name="${esc(c.name)}">답글</button>`,
    p.mine && b && b.qna && !p.accepted_id && !c.mine ? `<button type="button" class="btn-link sc-link-go" data-cm="accept" data-id="${Number(c.id)}">채택</button>` : ''].join('');
  return `
    <div class="sc-cmt ${c.parent_id ? 'reply' : ''}${c.accepted ? ' accepted' : ''}" role="listitem">
      <p class="sc-cmt-head"><b>${esc(c.name)}</b>${c.accepted ? '<span class="sc-tag ok">채택</span>' : ''}<small>${esc(scWhen(c.created_at))}</small>${gone ? '' : scMoreBtn(`data-cm="cmt-menu" data-id="${Number(c.id)}"${c.mine ? ' data-mine="1"' : ''}`, '댓글 더 보기')}</p>
      <p class="sc-cmt-body">${gone ? '지워진 댓글이에요' : esc(c.body)}</p>
      ${acts ? `<p class="sc-cmt-acts">${acts}</p>` : ''}
    </div>`;
}
/* 글의 ⋮ 메뉴(S8) — 남의 글: 신고 · 이 사람 차단(빨강 · 두 번) / 내 글: 고치기 · 끌어올리기 · 토큰 n(모자라면 흐림 + 「토큰 받는 법」) · 지우기(맨 아래 · 빨강 · 두 번).
   ⚠️ 남의 글 「숨기기」(BD-13 — 되돌리기 알림)는 게시판 단계에서 */
function cmPostMenu() {
  const p = cm.post;
  if (!p) return;
  const id = Number(p.id);
  if (!p.mine) {
    scMenu([{ label: '신고', attrs: `data-sc="report" data-type="post" data-id="${id}"` },
      { label: '이 사람 차단', attrs: `data-sc="block" data-type="post" data-id="${id}"`, danger: true }]);
    return;
  }
  const bump = scPrice('post.bump');
  const short = bump ? scShortOf('post.bump', bump) : null;
  scMenu([p.status === 'open' ? { label: '고치기', attrs: `data-cm="edit" data-id="${id}"` } : null,
    p.status === 'open' && bump != null ? { label: `끌어올리기 · 토큰 ${bump}`, attrs: `data-cm="bump" data-id="${id}"`, off: !!short, note: short ? `${short.lack}개 모자라요` : '' } : null,
    short && p.status === 'open' ? { label: '토큰 받는 법', attrs: 'data-sc="short-earn"' } : null,
    { label: '지우기', attrs: `data-cm="del" data-id="${id}"`, danger: true }]);
}
/* 댓글의 ⋮ 메뉴 — 남의 댓글: 신고 · 이 사람 차단 / 내 댓글: 지우기 */
function cmCommentMenu(id, mine) {
  const n = Number(id);
  scMenu(mine ? [{ label: '지우기', attrs: `data-cm="cmt-del" data-id="${n}"`, danger: true }]
    : [{ label: '신고', attrs: `data-sc="report" data-type="comment" data-id="${n}"` }, { label: '이 사람 차단', attrs: `data-sc="block" data-type="comment" data-id="${n}"`, danger: true }]);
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
/* 글 화면의 몸과 아래 고정 줄(S6) — 몸: 꼬리표 → 제목 → 메타 → 붙은 공고 → 본문 → 반응 → 댓글. 아래 줄: 댓글 입력 하나.
   머리줄(‹ · 게시판 이름 · 둘째 줄 학교/「모든 학교」)은 화면 틀(index.html)에 있고 여기서는 글자만 바꾼다.
   🔴 아래 줄은 같은 글이면 다시 그리지 않는다 — 다시 그리면 치던 칸의 초점·글자가 날아간다(댓글을 달거나 지운 뒤에도 그대로) */
function cmDrawPost() {
  const p = cm.post;
  if (!cmPostLive(p)) return;
  const body = document.getElementById('cpost-body'), foot = document.getElementById('cpost-foot');
  if (!body || !foot) return;
  const b = cmBoard(p.board_id);
  const tops = cm.comments.filter((c) => !c.parent_id);
  const kids = (id) => cm.comments.filter((c) => c.parent_id === id);
  const open = cm.comments.filter((c) => c.status === 'open').length;
  const tags = [p.best ? '<span class="sc-tag best">베스트</span>' : '', p.bounty ? `<span class="sc-tag">현상금 ${Number(p.bounty)}</span>` : '',
    p.review ? '<span class="sc-tag ok">합격 인증</span>' : '', p.status === 'hidden' ? '<span class="sc-tag">내려간 글</span>' : ''].join('');
  scPageHead('cpost', p.board_name, cmBoardScope(b));
  /* 머리줄 오른쪽 ⋮ 하나(S6 · S8) — 드문 동작(신고 · 차단 · 고치기 · 끌어올리기 · 지우기)은 그 메뉴 안. 반응 줄은 「추천 n · 저장」 둘뿐(BD-04) */
  const acts = document.getElementById('cpost-acts');
  if (acts) acts.innerHTML = scMoreBtn(`data-cm="post-menu" data-id="${Number(p.id)}"`, '글 더 보기');
  body.innerHTML = `
    ${tags ? `<p class="sc-tags">${tags}</p>` : ''}
    <h3 class="sc-page-title">${esc(p.title)}</h3>
    <p class="sc-post-meta">${esc(p.nickname)}${p.school ? ' · ' + esc(p.school) : ''} · ${esc(scWhen(p.created_at))}</p>
    ${p.ref_title ? `<p class="sc-post-ref">${esc(p.ref_title)}</p>` : ''}
    <p class="sc-body">${esc(p.body)}${p.locked ? '…' : ''}</p>
    ${p.locked ? cmUnlockHtml(p) : ''}
    <div class="sc-acts">
      ${p.mine ? '' : `<button type="button" class="chip ${p.liked ? 'active' : ''}" aria-pressed="${!!p.liked}" data-cm="vote" data-id="${Number(p.id)}">추천 ${Number(p.like_count) || 0}</button>`}
      <button type="button" class="chip ${p.saved ? 'active' : ''}" aria-pressed="${!!p.saved}" data-cm="save" data-id="${Number(p.id)}">${p.saved ? '저장됨' : '저장'}</button>
    </div>
    <h4 class="sc-h">댓글${open ? ' ' + open : ''}</h4>
    <div id="cm-cmts">${tops.length ? `<div role="list">${tops.map((c) => cmCommentHtml(c, p, b) + kids(c.id).map((k) => cmCommentHtml(k, p, b)).join('')).join('')}</div>`
      : '<p class="sc-none">아직 댓글이 없어요</p>'}</div>`;
  const canWrite = p.status === 'open' && !p.locked;
  if (!canWrite) { foot.hidden = true; foot.innerHTML = ''; delete foot.dataset.id; return; }
  if (!b && cm.boards === null) {
    /* 🔴 게시판 표를 못 받았다 — 익명이 되는 게시판인지 모른 채 줄을 그리면 「익명으로」 칸이 빠져 댓글이 닉네임으로 나갔다(R1 검토 · 익명이 기본).
       줄 대신 까닭 + 「다시 불러오기」(게시판 표만 다시 받는다 — 글은 이미 받았다) */
    delete foot.dataset.id;
    foot.hidden = false;
    foot.innerHTML = `<div class="sc-note" role="alert"><span>${esc(scErrText(cm.boardsErr || {}))}</span><button type="button" class="btn btn-outline" data-cm="boards-retry">다시 불러오기</button></div>`;
    return;
  }
  if (foot.dataset.id === String(p.id) && document.getElementById('cm-cmt-form')) {
    const to = document.getElementById('cm-reply-to');   // 다시 받으면 답글 대상은 풀린다(cm.replyTo = null) — 띠도 같이
    if (to && !cm.replyTo) { to.textContent = ''; to.hidden = true; }
    return;
  }
  foot.dataset.id = String(p.id);
  foot.hidden = false;
  /* 게시판을 모르면(받은 표에 없다 — 닫힌 게시판에 남은 내 글 등) 「익명으로」를 켠 채로 — 익명이 안 되는 곳이면 서버가 anon_off 로 거절하고 까닭을 말한다 */
  foot.innerHTML = cmCmtFormHtml(p.id, b ? !!b.anon_ok : true, false);
}
/* 아래 고정 댓글 줄 — off 면 받는 동안의 꺼진 줄(글자를 못 친다 · id 없음 · 낭독기는 건너뛴다), 아니면 쓸 수 있는 줄.
   🔴 두 꼴은 이 함수 하나에서 나온다 — 갈라지면 받는 순간 줄 높이가 튄다.
   익명 여부는 **입력칸 위에**(F22) — 아래에 있으면 자판에 가려 무엇으로 나가는지 모르고 등록했다. 끄면 어떻게 되는지도 적는다 */
function cmCmtFormHtml(pid, anonOk, off) {
  const id = (x) => (off ? '' : ` id="${x}"`);
  return `
    <form class="sc-cmt-form"${id('cm-cmt-form')} autocomplete="off"${off ? ' aria-hidden="true"' : ''}>
      <div class="sc-cmt-top">
        ${anonOk ? `<label class="sc-check"><input type="checkbox"${id('cm-cmt-anon')} checked${off ? ' disabled' : ''} /> 익명으로 <small>(끄면 닉네임이 보여요)</small></label>` : ''}
        ${off ? '' : '<span class="sc-reply-to" id="cm-reply-to" hidden></span>'}
      </div>
      <div class="sc-room-input">
        <input type="text"${id('cm-cmt-in')} maxlength="1000" placeholder="댓글" aria-label="댓글 입력"${off ? ' disabled' : ` data-keep="cm:cmt:${Number(pid)}"`} value="${esc(scDraft('cm:cmt:' + Number(pid)))}" />
        <button type="${off ? 'button' : 'submit'}" class="btn btn-primary"${id('cm-cmt-go')}${off ? ' aria-disabled="true" tabindex="-1"' : ''}>등록</button>
      </div>
    </form>`;
}
/* 「익명으로」 — 🔴 익명이 기본이다. 칸이 없으면 '익명이 안 되는 게시판'이라고 아는 때만 닉네임으로(모르면 익명으로 보내 서버가 가린다) */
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
  if (!p || !body) return;
  const anonEl = document.getElementById('cm-cmt-anon');
  const parent = cm.replyTo;
  const res = await scRpc('comment_create', { p_post: p.id, p_body: body, p_anon: cmAnonPicked(anonEl, cmBoard(p.board_id)), p_parent: parent });
  if (!res.ok) { scFail(res); return; }
  scDraftClear('cm:cmt:' + p.id);
  const input = document.getElementById('cm-cmt-in');
  if (input) input.value = '';   // 아래 줄은 다시 그리지 않으므로(초점이 남는다) 칸만 비운다
  await cmRefreshPost(!parent);   // 새 댓글은 맨 아래에 붙는다 — 거기로 · 답글은 보던 자리 그대로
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

/* ---------------- 글쓰기 · 고치기 — 쓰기 화면(#screen-cwrite · S7 · 2026-12 재설계 R3) ----------------
   시트 안 폼이 아니라 X 로 닫는 전체 화면(scWriteOpen) — 「올리기」는 제목·본문을 다 쓰면 켜진다 · 연락처는 칠 때 그 칸 아래에서 막는다(서버와 같은 규칙) ·
   글자 수는 80% 넘으면 · 쓰던 글은 메모리에(칩도). 현상금을 걸면 「올리기」가 값 확인 시트를 연다(「토큰 5개 쓰고 올리기」 · S11).
   올린 뒤에는 그 게시판 칩으로 돌아가 맨 위 새 줄을 2초 강조(BD-10) · 공고 시트에서 썼으면 그 시트의 「이야기」 맨 위에.
   ⚠️ 게시판 ⌄ 줄 · 신원 줄 · 공고 붙이기 도구 줄(BD-09)은 게시판 단계에서 — 지금은 옛 시트의 칸을 그대로 옮겼다 */
async function cmCompose(opts, from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const o = opts || {};
  if (!cm.boards) await cmLoadBoards();
  const edit = o.edit || null;
  /* 🔴 게시판 표를 못 받았으면 「게시판을 골라 주세요」가 아니라 그 까닭(다음에 누르면 다시 받는다 — cmLoadBoards 가 [] 로 굳히지 않는다).
     고치기는 게시판 표가 없어도 연다 — 제목·본문만 고친다 */
  if (!edit && cm.boards === null) { scFail(cm.boardsErr || {}); return; }
  /* 게시판을 안 고른 채(인기·내 글·저장한 글) 누르면 **쓰는 화면에서 고른다**(F45) — 공고에 붙는 게시판·합격 후기는 제 자리에서만 시작한다 */
  const writable = (cm.boards || []).filter((x) => x.status === 'open' && !x.ref_board && !x.review);
  const fixed = edit ? cmBoard(edit.board_id) : o.slug ? cmBoardBySlug(o.slug) : cm.pick === 'ref' ? cmBoardBySlug('notice-talk') : cmBoard(cm.pick);
  const choose = !edit && !fixed && writable.length > 0;
  /* 고른 게시판도 쓰던 글처럼 남는다(S7 「모든 칸·칩 data-keep」 · R3 검토 — 전에는 X 로 닫았다 열면 제목·내용은 그대로인데 게시판만 첫 게시판으로 돌아가 다른 곳에 올라갔다) */
  const keptBoard = choose ? writable.find((x) => String(x.id) === scDraft('cm:new:board')) : null;
  const first = fixed || (edit ? null : cmBoard(o.board) || keptBoard || writable[0] || null);
  if (!first && !edit) { toast('글을 쓸 게시판을 골라 주세요'); return; }
  const ref = o.ref || (cm.pick === 'ref' ? cm.ref : null);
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
        return res.ok ? { ok: true } : { ok: false, res };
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
    /* 올린 뒤(S7 · BD-10) — 고치기는 글 화면을 그 자리에서 새로 · 새 글은 그 게시판 칩으로(인기에서 썼으면 새 글이 안 보였다) · 공고 시트에서 썼으면 그 시트 「이야기」 맨 위에 */
    done: (r) => {
      if (edit) { toast('저장했어요'); cmRefreshPost(); return; }
      toast('글을 올렸어요');
      scLoadWallet();
      cm.posts = null;
      cm.flash = r.id != null ? Number(r.id) : null;
      if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'board') {
        if (cm.pick !== 'ref') { cm.pick = String(cfg.board.id); cm.ref = null; cmSavePick(); }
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
async function cmAttach(wrap, ref) {
  const sec = document.createElement('section');
  sec.className = 'sc-attach-sec';
  sec.innerHTML = `<h4 class="sc-h">이야기</h4><div class="sc-attach-list">${scSkel(2)}</div>`;
  wrap.appendChild(sec);
  const res = await scList('cm_posts_v', `status=eq.open&ref_kind=eq.${encodeURIComponent(ref.kind)}&ref_id=eq.${encodeURIComponent(ref.id)}&select=id,title,comment_count,nickname,created_at&order=id.desc&limit=3`);
  if (!sec.isConnected) return;
  const rows = res.ok && Array.isArray(res.json) ? res.json : [];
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
  /* 댓글 등록 — 시트 속을 갈아 끼울 때마다 다시 걸지 않게 문서에 한 번만 건다 */
  document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'cm-cmt-form') return;
    e.preventDefault();
    scRun(document.getElementById('cm-cmt-go'), cmCommentSend, '등록 중…');
  });
}
function cmClick(b) {
  const k = b.dataset.cm;
  /* 꺼진 단추(모자람 — 끌어올리기 · 후기 열람)는 요청 없이 그 자리의 「토큰 받는 법」으로(W07) */
  if (b.getAttribute('aria-disabled') === 'true' && (k === 'bump' || k === 'unlock')) {
    const go = (b.parentElement && b.parentElement.querySelector('[data-sc="short-earn"]'));
    if (go) go.focus(); else scShortFocus(b);
    return;
  }
  if (k === 'board') cmPick(b.dataset.v);
  else if (k === 'board-off') cmPick('hot');   // 칩 줄 맨 앞 「내 글 ✕」 — 그 보기를 끄고 인기로
  else if (k === 'board-sheet') cmBoardsSheet();
  else if (k === 'board-pick') { closeSheet(); cmPick(b.dataset.v, true); }
  else if (k === 'board-new') cmBoardNew();
  else if (k === 'board-send') scRun(b, cmBoardSend, '신청하는 중…');
  else if (k === 'open') cmOpenPost(b.dataset.id, b);
  else if (k === 'boards-retry') scRun(b, cmBoardsRetry, '불러오는 중…');
  else if (k === 'compose') cmCompose({}, b);
  else if (k === 'compose-board') cmComposeBoard(b.dataset.v);   // 쓰던 제목·내용은 그대로 남는다(scDraft)
  else if (k === 'post-menu') cmPostMenu();                       // 글 화면 머리줄 ⋮(S8)
  else if (k === 'cmt-menu') cmCommentMenu(b.dataset.id, b.dataset.mine === '1');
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
    /* 닉네임은 남이 쓴 글자다 — textContent 로만 넣는다. 잘못 눌렀으면 「취소」(F19 — 전에는 시트를 닫아야만 풀렸다) */
    if (el) {
      el.textContent = `${b.dataset.name}에게 답글 `;
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'btn-link'; x.dataset.cm = 'reply-off'; x.textContent = '취소';
      el.appendChild(x);
      el.hidden = false;
    }
    const input = document.getElementById('cm-cmt-in');
    if (input) input.focus();
  }
  else if (k === 'reply-off') { cm.replyTo = null; const el = document.getElementById('cm-reply-to'); if (el) { el.textContent = ''; el.hidden = true; } }
  else if (k === 'ref-compose') { const ref = cmRefOf(b); if (ref) cmCompose({ slug: 'notice-talk', ref }, b); }
  else if (k === 'ref-all') { const ref = cmRefOf(b); if (ref) { cm.pick = 'ref'; cm.ref = ref; cm.posts = null; scGoTab('board'); } }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { CM_BOUNTIES, CM_POST_COLS };

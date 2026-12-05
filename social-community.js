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
   ============================================================ */

const CM_BOUNTIES = [0, 3, 5, 10];
const CM_POST_COLS = 'id,board_id,board_slug,board_name,review,nickname,school,anon,title,locked,ref_kind,ref_id,ref_title,bounty,accepted_id,status,like_count,comment_count,best,created_at,mine,liked,saved';

const cm = {
  boards: null,
  pick: 'hot',        // 'hot' · 'mine' · 'saved' · 게시판 번호 · 'ref'
  ref: null,          // { kind, id, title } — 공고 이야기만 볼 때
  posts: null,
  post: null,         // 열린 글
  comments: [],
  replyTo: null,
};
function cmReset() { cm.boards = null; cm.posts = null; cm.post = null; cm.comments = []; cm.replyTo = null; }
function cmBoard(id) { return (cm.boards || []).find((b) => String(b.id) === String(id)) || null; }
function cmBoardBySlug(slug) { return (cm.boards || []).find((b) => b.slug === slug) || null; }

async function cmLoadBoards() {
  const res = await scList('cm_boards_v', 'select=id,slug,name,description,kind,partition,qna,review,ref_board,anon_ok,status,reject_reason,school_only,mine&order=sort.asc,id.asc');
  cm.boards = res.ok && Array.isArray(res.json) ? res.json : (cm.boards || []);
  return cm.boards;
}
async function cmLoadPosts() {
  let q = `select=${CM_POST_COLS}&limit=50`;
  if (cm.pick === 'hot') q += `&status=eq.open&created_at=gte.${encodeURIComponent(new Date(Date.now() - 7 * 86400000).toISOString())}&order=like_count.desc,comment_count.desc,id.desc`;
  else if (cm.pick === 'mine') q += '&mine=is.true&order=id.desc';
  else if (cm.pick === 'saved') q += '&saved=is.true&status=eq.open&order=id.desc';
  else if (cm.pick === 'ref' && cm.ref) q += `&status=eq.open&ref_kind=eq.${encodeURIComponent(cm.ref.kind)}&ref_id=eq.${encodeURIComponent(cm.ref.id)}&order=id.desc`;
  else q += `&board_id=eq.${Number(cm.pick)}&status=eq.open&order=bumped_at.desc`;
  const res = await scList('cm_posts_v', q);
  cm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  return cm.posts;
}

function cmPostRowHtml(p) {
  return `
    <button type="button" class="sc-post" data-cm="open" data-id="${p.id}">
      <span class="sc-post-title">${p.best ? '<span class="sc-tag best">베스트</span>' : ''}${p.bounty ? `<span class="sc-tag">현상금 ${p.bounty}</span>` : ''}${p.review ? '<span class="sc-tag ok">합격 인증</span>' : ''}${p.status === 'hidden' ? '<span class="sc-tag">내려간 글</span>' : ''}${esc(p.title)}</span>
      ${p.ref_title ? `<span class="sc-post-ref">${esc(p.ref_title)}</span>` : ''}
      <span class="sc-post-meta">${esc(p.nickname)}${p.school ? ' · ' + esc(p.school) : ''} · ${esc(scWhen(p.created_at))}${cm.pick === 'hot' || cm.pick === 'mine' || cm.pick === 'saved' ? ' · ' + esc(p.board_name) : ''}
        <span class="sc-post-nums">추천 ${p.like_count} · 댓글 ${p.comment_count}</span></span>
    </button>`;
}

function cmRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return;
  if (cm.boards === null) {
    box.innerHTML = scSkel(4);
    cmLoadBoards().then(() => { if (sc.tab === 'board') cmRender(); });
    return;
  }
  const open = cm.boards.filter((b) => b.status === 'open');
  const mineWaiting = cm.boards.filter((b) => b.mine && b.status !== 'open');
  if (cm.pick !== 'hot' && cm.pick !== 'mine' && cm.pick !== 'saved' && cm.pick !== 'ref' && !cmBoard(cm.pick)) cm.pick = 'hot';
  const b = cmBoard(cm.pick);
  const chips = [['hot', '인기'], ...open.map((x) => [String(x.id), x.name]), ['mine', '내 글'], ['saved', '저장한 글']];
  box.innerHTML = `
    <div class="chip-group sc-scroll" id="cm-boards">
      ${cm.pick === 'ref' && cm.ref ? `<button type="button" class="chip active" data-cm="board" data-v="ref">${esc(cm.ref.title || '공고 이야기')}</button>` : ''}
      ${chips.map(([v, l]) => `<button type="button" class="chip ${String(cm.pick) === v ? 'active' : ''}" data-cm="board" data-v="${esc(v)}">${esc(l)}</button>`).join('')}
      <button type="button" class="chip sc-chip-add" data-cm="board-new">+ 게시판 만들기</button>
    </div>
    ${mineWaiting.map((x) => `<div class="sc-note"><span>「${esc(x.name)}」 ${x.status === 'pending' ? '게시판은 운영자 승인을 기다리고 있어요' : '게시판 신청이 받아들여지지 않았어요' + (x.reject_reason ? ' — ' + esc(x.reject_reason) : '')}</span></div>`).join('')}
    ${b || cm.pick === 'ref' ? `<div class="sc-bar">
      <span class="sc-bar-free">${b && b.description ? esc(b.description) + (b.school_only ? ' · 우리 학교만' : '') : ''}</span>
      <button class="btn btn-primary" data-cm="compose">${b && b.review ? '후기 쓰기' : '글쓰기'}</button>
    </div>` : ''}
    <div id="cm-list">${scSkel(4)}</div>`;
  cmLoadPosts().then((posts) => {
    const el = document.getElementById('cm-list');
    if (!el || sc.tab !== 'board') return;
    el.innerHTML = posts.length ? posts.map(cmPostRowHtml).join('')
      : `<div class="empty">${cm.pick === 'hot' ? '이번 주에 올라온 글이 아직 없어요' : cm.pick === 'mine' ? '아직 쓴 글이 없어요' : cm.pick === 'saved' ? '저장한 글이 없어요' : '첫 글을 남겨 보세요'}</div>`;
  });
}

/* ---------------- 글 보기 ---------------- */
async function cmOpenPost(id) {
  const [pr, cr] = await Promise.all([
    scList('cm_posts_v', `id=eq.${Number(id)}&select=${CM_POST_COLS},body`),
    scList('cm_comments_v', `post_id=eq.${Number(id)}&select=id,parent_id,body,name,by_author,status,created_at,mine,accepted&order=id.asc`),
  ]);
  const p = pr.ok && Array.isArray(pr.json) ? pr.json[0] : null;
  if (!p) { toast('글을 찾지 못했어요'); return; }
  cm.post = p;
  cm.comments = cr.ok && Array.isArray(cr.json) ? cr.json : [];
  cm.replyTo = null;
  cmDrawPost();
}
function cmCommentHtml(c, p, b) {
  const gone = c.status !== 'open';
  return `
    <div class="sc-cmt ${c.parent_id ? 'reply' : ''}${c.accepted ? ' accepted' : ''}">
      <p class="sc-cmt-head"><b>${esc(c.name)}</b>${c.accepted ? '<span class="sc-tag ok">채택</span>' : ''}<small>${esc(scWhen(c.created_at))}</small></p>
      <p class="sc-cmt-body">${gone ? '지워진 댓글이에요' : esc(c.body)}</p>
      ${gone ? '' : `<p class="sc-cmt-acts">
        ${c.parent_id ? '' : `<button type="button" class="btn-link" data-cm="reply" data-id="${c.id}" data-name="${esc(c.name)}">답글</button>`}
        ${p.mine && b && b.qna && !p.accepted_id && !c.mine ? `<button type="button" class="btn-link" data-cm="accept" data-id="${c.id}">채택</button>` : ''}
        ${c.mine ? `<button type="button" class="btn-link" data-cm="cmt-del" data-id="${c.id}">지우기</button>`
                 : `<button type="button" class="btn-link" data-sc="report" data-type="comment" data-id="${c.id}">신고</button>`}
      </p>`}
    </div>`;
}
function cmDrawPost() {
  const p = cm.post;
  if (!p) return;
  const b = cmBoard(p.board_id);
  const price = scPrice('review.read'), bump = scPrice('post.bump');
  const tops = cm.comments.filter((c) => !c.parent_id);
  const kids = (id) => cm.comments.filter((c) => c.parent_id === id);
  scSheet(`
    <p class="sc-post-board">${esc(p.board_name)}${p.ref_title ? ' · ' + esc(p.ref_title) : ''}</p>
    <h3 class="sheet-title">${esc(p.title)}</h3>
    <p class="sc-post-meta">${esc(p.nickname)}${p.school ? ' · ' + esc(p.school) : ''} · ${esc(scWhen(p.created_at))}
      ${p.review ? '<span class="sc-tag ok">합격 인증</span>' : ''}${p.bounty ? `<span class="sc-tag">현상금 ${p.bounty}</span>` : ''}</p>
    <p class="sc-body">${esc(p.body)}${p.locked ? '…' : ''}</p>
    ${p.locked ? `<div class="sc-card"><p class="sc-card-title">합격을 인증한 학생의 후기예요</p>
      <p class="sc-lead">전체를 보려면 토큰 ${price != null ? price : ''}개를 써요. 글쓴이에게 열람 몫이 돌아가요.</p>
      <button class="btn btn-primary sc-wide" data-cm="unlock" data-id="${p.id}">토큰 ${price != null ? price : ''}개로 전체 보기</button></div>` : ''}
    <div class="sc-acts">
      ${p.mine ? '' : `<button type="button" class="chip ${p.liked ? 'active' : ''}" data-cm="vote" data-id="${p.id}">추천 ${p.like_count}</button>`}
      <button type="button" class="chip ${p.saved ? 'active' : ''}" data-cm="save" data-id="${p.id}">${p.saved ? '저장됨' : '저장'}</button>
      ${p.mine ? `<button type="button" class="chip" data-cm="edit" data-id="${p.id}">고치기</button>
        ${p.status === 'open' && bump != null ? `<button type="button" class="chip" data-cm="bump" data-id="${p.id}">끌어올리기 · 토큰 ${bump}</button>` : ''}
        <button type="button" class="chip" data-cm="del" data-id="${p.id}">지우기</button>`
        : `<button type="button" class="chip" data-sc="report" data-type="post" data-id="${p.id}">신고·차단</button>`}
    </div>
    <h4 class="sc-h">댓글 ${cm.comments.filter((c) => c.status === 'open').length}</h4>
    <div id="cm-cmts">${tops.length ? tops.map((c) => cmCommentHtml(c, p, b) + kids(c.id).map((k) => cmCommentHtml(k, p, b)).join('')).join('')
      : '<div class="empty">첫 댓글을 남겨 보세요</div>'}</div>
    ${p.status === 'open' && !p.locked ? `
    <form class="sc-cmt-form" id="cm-cmt-form" autocomplete="off">
      <p class="sc-reply-to" id="cm-reply-to" hidden></p>
      <div class="sc-room-input">
        <input type="text" id="cm-cmt-in" maxlength="1000" placeholder="댓글" aria-label="댓글 입력" />
        <button type="submit" class="btn btn-primary">등록</button>
      </div>
      ${b && b.anon_ok ? `<label class="sc-check"><input type="checkbox" id="cm-cmt-anon" checked /> 익명으로</label>` : ''}
    </form>` : ''}`);
  const form = document.getElementById('cm-cmt-form');
  if (form) form.addEventListener('submit', (e) => { e.preventDefault(); cmCommentSend(); });
}
async function cmCommentSend() {
  const p = cm.post;
  const body = scVal('cm-cmt-in');
  if (!p || !body) return;
  const anonEl = document.getElementById('cm-cmt-anon');
  const res = await scRpc('comment_create', { p_post: p.id, p_body: body, p_anon: !!(anonEl && anonEl.checked), p_parent: cm.replyTo });
  if (!res.ok) { scFail(res); return; }
  cmOpenPost(p.id);
}
/* 추천 — 누른 자리에서 바로 바뀐다(먼저 화면을 바꾸고 서버 답이 틀리면 되돌린다). 전에는 시트를 통째로 다시 받아 그려 화면이 한 번 깜박였다 */
async function cmVote(id) {
  const btn = document.querySelector(`#detail-sheet [data-cm="vote"][data-id="${Number(id)}"]`);
  const p = cm.post && String(cm.post.id) === String(id) ? cm.post : null;
  const was = p ? { liked: !!p.liked, n: Number(p.like_count) || 0 } : null;
  const paint = (liked, n) => {
    if (p) { p.liked = liked; p.like_count = n; }
    if (btn) { btn.classList.toggle('active', liked); btn.setAttribute('aria-pressed', String(liked)); btn.textContent = `추천 ${n}`; scBump(btn, liked ? 'up' : 'down'); }
  };
  if (was) paint(!was.liked, Math.max(0, was.n + (was.liked ? -1 : 1)));
  if (typeof haptic === 'function') haptic(10);
  const res = await scRpc('post_vote', { p_id: Number(id) });
  if (!res.ok) { if (was) paint(was.liked, was.n); scFail(res); return; }
  if (typeof res.json === 'number' && p) paint(p.liked, res.json);
  else if (typeof res.json === 'boolean' && p && was && res.json !== p.liked) paint(res.json, Math.max(0, was.n + (res.json ? 1 : 0) - (was.liked ? 1 : 0)));   // 서버가 말한 상태가 다르면 그쪽이 맞다
  cm.posts = null;   // 목록의 추천 수는 다음에 열 때 새로 받는다
}
async function cmSave(id) {
  const res = await scRpc('bookmark_toggle', { p_post: Number(id) });
  if (!res.ok) { scFail(res); return; }
  cmOpenPost(id);
}
async function cmUnlock(id) {
  const res = await scRpc('review_unlock', { p_post: Number(id) });
  if (!res.ok) { scFail(res); return; }
  scLoadWallet();
  cmOpenPost(id);
}
async function cmDelete(id) {
  const res = await scRpc('post_delete', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  closeSheet();
  toast('글을 지웠어요');
  scLoadWallet();
  cm.posts = null;
  if (sc.tab === 'board') cmRender();
}
async function cmBump(id) {
  const res = await scRpc('post_bump', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  scLoadWallet();
  toast('글을 끌어올렸어요');
  if (sc.tab === 'board') cmRender();
}
async function cmAccept(id) {
  const res = await scRpc('comment_accept', { p_comment: Number(id) });
  if (!res.ok) { scFail(res); return; }
  toast('답을 채택했어요');
  cmOpenPost(cm.post.id);
}
async function cmCommentDelete(id) {
  const res = await scRpc('comment_delete', { p_id: Number(id) });
  if (!res.ok) { scFail(res); return; }
  cmOpenPost(cm.post.id);
}

/* ---------------- 글쓰기 · 고치기 ---------------- */
async function cmCompose(opts) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const o = opts || {};
  if (!cm.boards) await cmLoadBoards();
  const edit = o.edit || null;
  const b = edit ? cmBoard(edit.board_id) : o.slug ? cmBoardBySlug(o.slug) : cm.pick === 'ref' ? cmBoardBySlug('notice-talk') : cmBoard(cm.pick);
  if (!b) { toast('글을 쓸 게시판을 골라 주세요'); return; }
  const ref = o.ref || (cm.pick === 'ref' ? cm.ref : null);
  if (b.ref_board && !ref && !edit) { toast('공고 이야기는 공고 화면 아래의 「이야기 쓰기」에서 시작해요'); return; }
  /* 합격 후기 — 합격 인증(배지)을 받은 공고 중에 고른다 */
  let badges = [];
  if (b.review && !edit) {
    const br = await scList('member_badges', 'kind=eq.win&select=ref,title&order=id.desc');
    badges = br.ok && Array.isArray(br.json) ? br.json : [];
    if (!badges.length) {
      scSheet(`<h3 class="sheet-title">합격 후기</h3>
        <p class="sc-lead">합격 후기는 합격을 인증한 공고에만 쓸 수 있어요. 지갑의 「인증·제보 올리기」에서 합격 화면 사진을 올리면 운영자가 확인해요.</p>
        <button class="btn btn-primary btn-lg" data-sc="claim-open">합격 인증 올리기</button>`);
      return;
    }
  }
  scSheet(`
    <h3 class="sheet-title">${edit ? '글 고치기' : esc(b.name)}</h3>
    ${ref && !edit ? `<p class="sc-post-ref">${esc(ref.title || '')}</p>` : ''}
    ${b.review && !edit ? `<div class="field"><span class="field-label">어느 공고의 후기인가요</span>
      ${scChips('cm-badge', badges.map((x) => [x.ref, x.title || x.ref]), badges[0].ref)}</div>` : ''}
    <label class="field"><span class="field-label">제목</span>
      <input type="text" id="cm-title" maxlength="60" value="${esc(edit ? edit.title : '')}" /></label>
    <label class="field"><span class="field-label">내용</span>
      <textarea id="cm-body" rows="8" maxlength="4000">${esc(edit ? edit.body : '')}</textarea>
      <span class="field-hint">전화번호·오픈채팅 주소는 적을 수 없어요.</span></label>
    ${!edit && b.anon_ok ? '<label class="sc-check"><input type="checkbox" id="cm-anon" checked /> 익명으로</label>' : ''}
    ${!edit && b.qna && !b.ref_board ? `<div class="field"><span class="field-label">현상금 (채택한 답에 드려요)</span>
      ${scChips('cm-bounty', CM_BOUNTIES.map((n) => [n, n ? `토큰 ${n}` : '없음']), 0)}</div>` : ''}
    <p class="auth-err" id="cm-err" hidden></p>
    <button class="btn btn-primary btn-lg" data-cm="${edit ? 'edit-send' : 'post-send'}" data-board="${b.id}" data-id="${edit ? edit.id : ''}"
      data-ref-kind="${esc(ref ? ref.kind : '')}" data-ref-id="${esc(ref ? ref.id : '')}" data-ref-title="${esc(ref ? ref.title || '' : '')}">${edit ? '저장' : '올리기'}</button>`);
}
async function cmPostSend(btn) {
  const title = scVal('cm-title'), body = scVal('cm-body');
  if (!title || !body) { scErrShow('cm-err', '제목과 내용을 적어 주세요'); return; }
  const b = cmBoard(btn.dataset.board);
  let refKind = btn.dataset.refKind || null, refId = btn.dataset.refId || null, refTitle = btn.dataset.refTitle || null;
  if (b && b.review) {
    refId = scPicked('cm-badge');
    const chip = document.querySelector('#cm-badge .chip.active');
    refTitle = chip ? chip.textContent : null;
    refKind = 'activity';
  }
  const anonEl = document.getElementById('cm-anon');
  const res = await scRpc('post_create', {
    p_board: Number(btn.dataset.board), p_title: title, p_body: body, p_anon: !!(anonEl && anonEl.checked),
    p_ref_kind: refKind || null, p_ref_id: refId || null, p_ref_title: refTitle || null,
    p_bounty: Number(scPicked('cm-bounty') || 0),
  });
  if (!res.ok) { scErrShow('cm-err', scErrText(res)); return; }
  closeSheet();
  toast('글을 올렸어요');
  scLoadWallet();
  cm.posts = null;
  if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'board') cmRender();
}
async function cmEditSend(btn) {
  const title = scVal('cm-title'), body = scVal('cm-body');
  if (!title || !body) { scErrShow('cm-err', '제목과 내용을 적어 주세요'); return; }
  const res = await scRpc('post_edit', { p_id: Number(btn.dataset.id), p_title: title, p_body: body });
  if (!res.ok) { scErrShow('cm-err', scErrText(res)); return; }
  toast('저장했어요');
  cmOpenPost(btn.dataset.id);
}

/* ---------------- 게시판 만들기 신청 ---------------- */
function cmBoardNew() {
  if (!scVerified()) { scVerifyOpen(); return; }
  scSheet(`
    <h3 class="sheet-title">게시판 만들기</h3>
    <p class="sc-lead">신청하면 운영자가 확인한 뒤 열려요. 한 번에 하나만 신청할 수 있어요.</p>
    <label class="field"><span class="field-label">게시판 이름 (2~20자)</span><input type="text" id="cm-bname" maxlength="20" /></label>
    <label class="field"><span class="field-label">어떤 곳인가요</span><input type="text" id="cm-bdesc" maxlength="100" /></label>
    <div class="field"><span class="field-label">누가 보나요</span>
      ${scChips('cm-bscope', [['school', '우리 학교만'], ['all', '모든 학교']], 'school')}</div>
    <p class="auth-err" id="cm-berr" hidden></p>
    <button class="btn btn-primary btn-lg" data-cm="board-send">신청하기</button>`);
}
async function cmBoardSend() {
  const name = scVal('cm-bname');
  if (name.length < 2) { scErrShow('cm-berr', '게시판 이름을 2자 이상 적어 주세요'); return; }
  const res = await scRpc('board_request', { p_name: name, p_description: scVal('cm-bdesc'), p_scope: scPicked('cm-bscope') || 'school' });
  if (!res.ok) { scErrShow('cm-berr', scErrText(res)); return; }
  closeSheet();
  toast('신청했어요 · 승인되면 게시판 목록에 열려요');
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
  sec.querySelector('.sc-attach-list').innerHTML = `
    ${rows.map((p) => `<button type="button" class="sc-attach-row" data-cm="open" data-id="${p.id}">
      <span>${esc(p.title)}</span><small>댓글 ${p.comment_count} · ${esc(scWhen(p.created_at))}</small></button>`).join('')}
    <div class="sc-attach-acts">
      <button type="button" class="btn btn-outline" data-cm="ref-compose">이야기 쓰기</button>
      ${rows.length ? '<button type="button" class="btn-link" data-cm="ref-all">전체 보기</button>' : ''}
    </div>`;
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
    const k = b.dataset.cm;
    if (k === 'board') { cm.pick = b.dataset.v; if (cm.pick !== 'ref') cm.ref = null; cm.posts = null; cmRender(); }
    else if (k === 'board-new') cmBoardNew();
    else if (k === 'board-send') cmBoardSend();
    else if (k === 'open') cmOpenPost(b.dataset.id);
    else if (k === 'compose') cmCompose();
    else if (k === 'post-send') cmPostSend(b);
    else if (k === 'edit') cmCompose({ edit: cm.post });
    else if (k === 'edit-send') cmEditSend(b);
    else if (k === 'vote') cmVote(b.dataset.id);
    else if (k === 'save') cmSave(b.dataset.id);
    else if (k === 'unlock') cmUnlock(b.dataset.id);
    else if (k === 'del') cmDelete(b.dataset.id);
    else if (k === 'bump') cmBump(b.dataset.id);
    else if (k === 'accept') cmAccept(b.dataset.id);
    else if (k === 'cmt-del') cmCommentDelete(b.dataset.id);
    else if (k === 'reply') {
      cm.replyTo = Number(b.dataset.id);
      const el = document.getElementById('cm-reply-to');
      if (el) { el.textContent = `${b.dataset.name}에게 답글`; el.hidden = false; }
      const input = document.getElementById('cm-cmt-in');
      if (input) input.focus();
    }
    else if (k === 'ref-compose') { const ref = cmRefOf(b); if (ref) cmCompose({ slug: 'notice-talk', ref }); }
    else if (k === 'ref-all') { const ref = cmRefOf(b); if (ref) { cm.pick = 'ref'; cm.ref = ref; cm.posts = null; scGoTab('board'); } }
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { CM_BOUNTIES, CM_POST_COLS };

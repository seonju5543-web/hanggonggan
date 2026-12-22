/* ============================================================
   한대장 — 팀 모집 (2026-11-28 개발자 지시 — 공모전·대외활동의 팀 빌딩 · 티켓)
   🔴 값은 올리는 사람이 정한다(2026-12-04 개발자 지시) — 모집 글의 지원 값은 팀장이, 「팀 구해요」 카드의 영입 제안 값은 카드 주인이.
   ------------------------------------------------------------
   ① 이미 만든 팀이 팀원을 데려온다(영입) ② 이미 만든 팀에 들어간다(지원).
   둘 다 상대가 받아 주면 팀 방이 열리고 맡긴 값이 쓰이며(사라진다), 거절·72시간 무응답이면 돌아온다
   (서버 0012_social_team.sql 이 한다 — 여기서는 누르고 보여 줄 뿐).

   모집 글은 **두 곳**에 보인다(개발자 지시): 그 공고 카드·시트 안(tmCardFoot · tmAttach)과 커뮤니티 「팀 모집」.

   되돌리지 말 것
   · 모집 글에 닉네임·학교를 보내지 않는다(서버가 적는다). 붙이는 공고는 번호·제목뿐.
   · 「팀 공고」 표시를 여기서 지어 붙이지 않는다 — 카드에 뜨는 것은 **실제로 올라온 모집 글 수**뿐이다
     (원문에 팀 문구가 있는지는 이 파일이 판단하지 않는다 · 운영 원칙 8-1).
   · 공고 카드의 글 수는 한 번에 받아 1분 동안 쓴다(카드마다 묻지 않는다).
   ============================================================ */

const TM_ROLES = ['기획', '디자인', '개발', '영상', '발표', '자료조사', '마케팅', '글쓰기'];
const TM_NEEDS = [1, 2, 3, 4, 5];
const TM_COUNT_TTL_MS = 60000;
const TM_OFFER_LABEL = { waiting: '답을 기다리는 중', accepted: '팀 합류', declined: '거절됨', expired: '답이 없어 맡긴 값이 돌아왔어요', cancelled: '거둔 신청' };

const tm = {
  sub: 'posts',        // 'posts' · 'cards' — 받은·보낸 신청(내 것)은 칩이 아니라 칩 줄 오른쪽 「내 모집」 → #screen-cmine(2026-12-22 재설계 R2 · S2)
  posts: null,
  cards: null,
  offers: null,
  filter: null,        // { id, title } — 한 공고의 모집 글만 볼 때
  counts: null,        // { 공고 id: 글 수 }
  countsAt: 0,
  countsBusy: false,
  err: {},             // { posts · cards · offers } — 못 받아 왔을 때의 답(없는 것과 못 받은 것을 가른다)
};
function tmReset() { tm.posts = null; tm.cards = null; tm.offers = null; tm.counts = null; tm.countsAt = 0; tm.err = {}; }

async function tmLoadPosts() {
  let q = 'select=id,nickname,school,activity_id,activity_title,title,body,roles,need,joined,same_school,price,status,created_at,expires_at,mine,my_offer,room_id,waiting&order=id.desc&limit=60';
  if (tm.filter) q += `&activity_id=eq.${encodeURIComponent(tm.filter.id)}`;
  const res = await scList('team_posts_v', q);
  tm.err.posts = res.ok ? null : res;
  tm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  return tm.posts;
}
async function tmLoadCards() {
  const res = await scList('team_cards_v', 'select=id,nickname,school,dept,roles,skills,intro,open,price,mine,wins,win_titles,updated_at&order=updated_at.desc&limit=60');
  tm.err.cards = res.ok ? null : res;
  tm.cards = res.ok && Array.isArray(res.json) ? res.json : [];
  return tm.cards;
}
async function tmLoadOffers() {
  const res = await scList('team_offers_v', 'select=id,kind,post_id,post_title,activity_title,message,status,created_at,expires_at,incoming,held_tokens,held_free,other_nickname,other_school,other_dept,other_roles,other_skills,other_intro,other_wins&order=id.desc&limit=60');
  tm.err.offers = res.ok ? null : res;
  tm.offers = res.ok && Array.isArray(res.json) ? res.json : [];
  return tm.offers;
}

function tmRolesHtml(roles) {
  return (roles || []).length ? `<span class="sc-roles">${roles.map((r) => `<span class="sc-tag">${esc(r)}</span>`).join('')}</span>` : '';
}
function tmPostHtml(p) {
  const left = Math.max(0, p.need - p.joined);
  /* 「n명 찾는 중」은 열린 글에만 — 다 차면 서버가 글을 닫고 제목 옆 「마감」이 같은 말을 한다(일찍 마감한 글에 「n명 찾는 중」이 함께 뜨던 어긋남도 없앤다) */
  const tags = `${p.status === 'open' && left ? `<span class="sc-tag need">${left}명 찾는 중</span>` : ''}${p.same_school ? '<span class="sc-tag">우리 학교만</span>' : ''}${(p.roles || []).map((r) => `<span class="sc-tag">${esc(r)}</span>`).join('')}`;
  const act = p.mine
    ? `${p.status === 'open' ? `<button type="button" class="btn-link" data-tm="close" data-id="${p.id}">마감</button>` : ''}
       ${p.waiting ? `<button type="button" class="btn btn-primary" data-tm="mine">지원 ${Number(p.waiting)}건 보기</button>` : ''}`
    : p.room_id ? '' : p.my_offer === 'waiting' ? '<span class="sc-post-meta">답을 기다리는 중</span>'
    : p.status === 'open' ? `<button type="button" class="btn btn-primary" data-tm="apply" data-id="${p.id}">지원하기</button>` : '';
  return `
    <div class="sc-item sc-ticket">
      <div class="sc-ticket-main">
        ${p.activity_title ? `<p class="sc-post-ref">${esc(p.activity_title)}</p>` : ''}
        <p class="sc-item-title">${esc(p.title)}${p.status !== 'open' ? '<span class="sc-tag">마감</span>' : ''}</p>
        <p class="sc-post-body">${esc(p.body)}</p>
        ${tags ? `<span class="sc-roles">${tags}</span>` : ''}
        <p class="sc-post-meta"><span>${esc(p.nickname)} · ${esc(p.school)}</span><span class="sc-post-nums">${esc(scWhen(p.created_at))}</span></p>
      </div>
      ${scStub('지원 값', p.price)}
      <div class="sc-item-acts">
        ${p.mine ? '' : `<button type="button" class="btn-link" data-sc="report" data-type="team_post" data-id="${p.id}">신고·차단</button>`}
        ${p.room_id ? `<button type="button" class="btn btn-primary" data-sc="room" data-room="${p.room_id}">팀 방 열기</button>` : ''}
        ${act}
      </div>
    </div>`;
}

/* 답할 것 — 받은 지원·영입 제안 중 아직 답하지 않은 것(칩 줄 오른쪽 「내 모집 n」의 n · S2) */
function tmToAnswer() { return (tm.offers || []).filter((o) => o && o.incoming && o.status === 'waiting').length; }
function tmRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return;
  if (tm.sub !== 'posts' && tm.sub !== 'cards') tm.sub = 'posts';
  /* 칩 = 보기만(모집 글 · 팀 구해요) · 오른쪽 칸 「내 모집 n ›」 = 받은·보낸 신청(내 것) → #screen-cmine(S2 · 2026-12-22 재설계 R2 — 전에는 셋째 칩이었다) */
  const chips = [['posts', '모집 글'], ['cards', '팀 구해요']].map(([k, l]) =>
    `<button type="button" class="chip ${tm.sub === k ? 'active' : ''}" aria-pressed="${tm.sub === k}" data-tm="sub" data-v="${k}">${esc(l)}</button>`).join('');
  box.innerHTML = `
    ${scChipRow('tm-subs', chips, scSlotBtn('data-tm="mine" id="tm-mine-btn"', '내 모집', tmToAnswer()))}
    <div id="tm-body">${scSkel(3)}</div>`;
  if (tm.offers === null) tmLoadOffers().then(() => { if (sc.tab === 'team') tmSlotCount(); });
  if (tm.sub === 'posts') tmDrawPosts();
  else tmDrawCards();
}
/* 「내 모집 n」의 숫자만 고친다(칩 줄을 다시 그리지 않는다 — 누르던 칩·초점이 그대로) */
function tmSlotCount() {
  const btn = document.getElementById('tm-mine-btn');
  if (!btn) return;
  const t = document.createElement('template');
  t.innerHTML = scSlotBtn('', '내 모집', tmToAnswer()).trim();
  if (t.content.firstElementChild) btn.innerHTML = t.content.firstElementChild.innerHTML;
}
/* 「내 모집」 화면(#screen-cmine · RC-05 의 틀) — 지금은 옛 「받은·보낸 신청」 칩의 내용 그대로(받은 지원 · 영입 제안에 답하기 · 보낸 신청 거두기).
   ⚠️ 「내 팀 · 내 지원」 나누기 · 기한 · 할 일 차례는 팀 모집 단계(RC-04·05)에서 */
function tmMineOpen(from) { scNav('cmine', { key: 'team-mine', draw: (o) => tmDrawMine(o), from }); }
function tmMineLive() { return typeof currentScreen !== 'undefined' && currentScreen === 'cmine' && !!sc.page.cmine && sc.page.cmine.key === 'team-mine'; }
async function tmDrawMine(o) {
  const opts = o || {};
  scPageHead('cmine', '내 모집', '');
  const body = document.getElementById('cmine-body');
  if (!body) return;
  if (!opts.quiet) body.innerHTML = scSkel(3);
  const offers = await tmLoadOffers();
  if (!tmMineLive()) return;
  body.innerHTML = tm.err.offers ? scLoadFail(tm.err.offers) : offers.length ? tmOffersHtml(offers) : '<div class="empty">받거나 보낸 신청이 없어요</div>';
  if (opts.scroll != null) appScrollTo(opts.scroll);
  tmSlotCount();   // 뒤에 깔린 팀 모집 탭의 숫자도
}
/* 신청에 답하거나 거둔 뒤 — 「내 모집」 화면에 있으면 그 화면을 보던 자리 그대로 다시 받고, 팀 모집 탭이면 탭을 다시 그린다 */
function tmRedraw() {
  if (tmMineLive()) sc.page.cmine.draw({ quiet: true, scroll: appScroller().scrollTop });
  else if (sc.tab === 'team') tmRender();
}
async function tmDrawPosts() {
  const posts = await tmLoadPosts();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'posts') return;
  el.innerHTML = `
    ${tm.filter ? `<div class="sc-note"><span>「${esc(tm.filter.title || '이 공고')}」의 모집 글만 보고 있어요</span><button type="button" class="btn-link" data-tm="filter-off">전체 보기</button></div>` : ''}
    <div class="sc-bar">
      <span class="sc-bar-free">이번 주 무료 지원 ${scPips((scKind('team_apply') || {}).weekly_free, scFreeLeft('team_apply'), `이번 주 무료 지원 ${scFreeLeft('team_apply')}번 남음`)}<small>${scFreeLeft('team_apply')}번 남음</small></span>
      <button class="btn btn-primary" data-tm="compose">모집 글 쓰기</button>
    </div>
    ${tm.err.posts ? scLoadFail(tm.err.posts) : posts.length ? posts.map(tmPostHtml).join('')
      : '<div class="empty">아직 모집 글이 없어요<button type="button" class="btn btn-outline btn-empty" data-tm="compose">모집 글 쓰기</button></div>'}`;
}
async function tmDrawCards() {
  const cards = await tmLoadCards();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'cards') return;
  const mine = cards.find((c) => c.mine);
  const others = cards.filter((c) => !c.mine);
  el.innerHTML = `
    <div class="sc-bar">
      <span class="sc-bar-free"></span>
      <button class="btn btn-outline" data-tm="card-edit">${mine ? `내 카드 고치기${mine.open ? '' : ' (닫아 둠)'}` : '내 카드 만들기'}</button>
    </div>
    ${tm.err.cards ? scLoadFail(tm.err.cards) : others.length ? others.map((c) => `
      <div class="sc-item sc-ticket">
        <div class="sc-ticket-main">
          <p class="sc-item-title">${esc(c.nickname)}${c.wins ? `<span class="sc-tag ok">합격 인증 ${c.wins}</span>` : ''}</p>
          <p class="sc-post-meta">${esc(c.school)}${c.dept ? ' · ' + esc(c.dept) : ''}</p>
          ${tmRolesHtml(c.roles)}
          ${c.skills ? `<p class="sc-post-body">${esc(c.skills)}</p>` : ''}
          ${c.intro ? `<p class="sc-post-body">${esc(c.intro)}</p>` : ''}
          ${(c.win_titles || []).length ? `<p class="sc-post-meta">${c.win_titles.map((t) => esc(t)).join(' · ')}</p>` : ''}
        </div>
        ${scStub('제안 값', c.price)}
        <div class="sc-item-acts"><button type="button" class="btn btn-primary" data-tm="scout" data-card="${c.id}" data-name="${esc(c.nickname)}" data-price="${Number(c.price) || 0}">영입 제안</button></div>
      </div>`).join('') : `<div class="empty">아직 열어 둔 카드가 없어요${mine ? '' : '<button type="button" class="btn btn-outline btn-empty" data-tm="card-edit">내 카드 만들기</button>'}</div>`}`;
}
function tmOffersHtml(offers) {
  return offers.map((o) => `
    <div class="sc-item">
      <p class="sc-post-ref">${esc(o.post_title)}${o.activity_title ? ' · ' + esc(o.activity_title) : ''}</p>
      <p class="sc-item-title">${o.incoming ? (o.kind === 'apply' ? `${esc(o.other_nickname)} 님이 지원했어요` : `${esc(o.other_nickname)} 팀장이 영입을 제안했어요`)
        : (o.kind === 'apply' ? '내가 지원한 팀' : `${esc(o.other_nickname)} 님에게 보낸 영입 제안`)}</p>
      <p class="sc-post-meta">${esc(o.other_school || '')}${o.other_dept ? ' · ' + esc(o.other_dept) : ''}${Number(o.other_wins) ? ` · 합격 인증 ${Number(o.other_wins)}` : ''} · ${esc(scWhen(o.created_at))}</p>
      ${o.incoming && o.kind === 'apply' ? tmRolesHtml(o.other_roles) + (o.other_skills ? `<p class="sc-body">${esc(o.other_skills)}</p>` : '') : ''}
      ${o.message ? `<p class="sc-body">${esc(o.message)}</p>` : ''}
      <div class="sc-item-acts">
        ${o.status !== 'waiting' ? `<span class="sc-post-meta">${esc(TM_OFFER_LABEL[o.status] || '')}</span>`
          : o.incoming ? `<button type="button" class="btn btn-outline" data-tm="answer" data-id="${Number(o.id)}" data-ok="0">거절</button>
                          <button type="button" class="btn btn-primary" data-tm="answer" data-id="${Number(o.id)}" data-ok="1">받기</button>`
          : `<span class="sc-post-meta">답을 기다리는 중 · ${o.held_free ? '무료 1번 맡김' : Number(o.held_tokens) ? `토큰 ${Number(o.held_tokens)} 맡김` : '맡긴 것 없음'}</span><button type="button" class="btn-link" data-tm="cancel" data-id="${Number(o.id)}">거두기</button>`}
      </div>
    </div>`).join('');
}

/* ---------------- 쓰기 ---------------- */
function tmCompose(ref) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const r = ref || tm.filter || null;
  scSheet(`
    <h3 class="sheet-title">팀원 모집</h3>
    ${r ? `<p class="sc-post-ref">${esc(r.title || '')}</p>` : '<p class="sc-lead">공고에 붙이려면 공고 화면 아래 「팀원 모집 글 쓰기」에서 써요.</p>'}
    <label class="field"><span class="field-label">제목</span><input type="text" id="tm-title" maxlength="60" placeholder="예: 디자이너 한 분 구해요" data-keep="tm:new:title" value="${esc(scDraft('tm:new:title'))}" /></label>
    <label class="field"><span class="field-label">팀 소개 · 찾는 사람</span>
      <textarea id="tm-body-in" rows="6" maxlength="1500" data-keep="tm:new:body">${esc(scDraft('tm:new:body'))}</textarea>
      <span class="field-hint">연락처·링크는 적을 수 없어요.</span></label>
    <div class="field"><span class="field-label">찾는 역할 (여러 개)</span>
      <div class="chip-group" id="tm-roles">${TM_ROLES.map((x) => `<button type="button" class="chip" aria-pressed="false" data-sc="multi" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
    <div class="field"><span class="field-label">몇 명</span>${scChips('tm-need', TM_NEEDS.map((n) => [n, `${n}명`]), 1)}</div>
    <div class="field"><span class="field-label">지원 값</span>${scPriceChips('tm-price', 'team_apply')}
      <span class="field-hint">지원자가 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span></div>
    <label class="sc-check"><input type="checkbox" id="tm-same" /> 우리 학교 학생만</label>
    <p class="auth-err" id="tm-err" hidden></p>
    <button class="btn btn-primary btn-lg" data-tm="post-send" data-ref-id="${esc(r ? r.id : '')}" data-ref-title="${esc(r ? r.title || '' : '')}">올리기</button>`);
}
function tmPickedRoles(group) {
  return Array.from(document.querySelectorAll(`#${group} .chip.active`)).map((c) => c.dataset.v);
}
async function tmPostSend(btn) {
  const title = scVal('tm-title'), body = scVal('tm-body-in');
  if (title.length < 2 || !body) { scErrShow('tm-err', '제목과 소개를 적어 주세요'); return; }
  const same = document.getElementById('tm-same');
  const res = await scRpc('team_post_create', {
    p_activity_id: btn.dataset.refId || null, p_activity_title: btn.dataset.refTitle || null,
    p_title: title, p_body: body, p_roles: tmPickedRoles('tm-roles'), p_need: Number(scPicked('tm-need') || 1),
    p_same_school: !!(same && same.checked), p_days: 30, p_price: Number(scPicked('tm-price') || 0),
  });
  if (!res.ok) { scErrShow('tm-err', scErrText(res)); return; }
  scDraftClear('tm:new:');
  closeSheet();
  toast('모집 글을 올렸어요');
  tmReset();
  if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'team') tmRender();
}
function tmApplyOpen(id) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const post = (tm.posts || []).find((x) => String(x.id) === String(id));
  scSheet(`
    <h3 class="sheet-title">팀에 지원하기</h3>
    <p class="sc-cost">${esc(scCostLine('team_apply', post ? post.price : null))}</p>
    <p class="sc-lead">받아 주면 맡긴 것이 쓰이고 팀 방이 열려요. 거절하거나 사흘 동안 답이 없으면 돌아와요.
      「팀 구해요」 카드가 있으면 팀장이 그 카드도 함께 봐요.</p>
    <label class="field"><span class="field-label">한마디</span><input type="text" id="tm-msg" maxlength="300" placeholder="맡을 수 있는 일을 적어 주세요" /></label>
    <p class="auth-err" id="tm-aerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-tm="apply-send" data-id="${esc(id)}">${esc(scCommitLabel('team_apply', post ? post.price : null, '지원'))}</button>`);
}
async function tmApplySend(id) {
  const was = scSnap();
  const res = await scRpc('team_apply', { p_post: Number(id), p_message: scVal('tm-msg') });
  if (!res.ok) { if (/no_tokens|not_verified/.test(scErrCode(res))) { closeSheet(); scFail(res); } else scErrShow('tm-aerr', scErrText(res)); return; }
  closeSheet();
  toast('지원했어요' + await scSpentNote(was, '맡겼어요'));
  tmReset();
  if (sc.tab === 'team') tmRender();
}
async function tmScoutOpen(cardId, name, price) {
  if (!scVerified()) { scVerifyOpen(); return; }
  if (!tm.posts) await tmLoadPosts();
  const mine = (tm.posts || []).filter((p) => p.mine && p.status === 'open');
  if (!mine.length) { toast('먼저 팀원 모집 글을 올려 주세요', { label: '글쓰기', run: () => tmCompose() }); return; }
  scSheet(`
    <h3 class="sheet-title">${esc(name || '')} 님에게 영입 제안</h3>
    <p class="sc-cost">${esc(scCostLine('team_scout', price))}</p>
    <p class="sc-lead">받아 주면 맡긴 것이 쓰이고 팀 방에 함께 들어가요. 거절하거나 사흘 동안 답이 없으면 돌아와요.</p>
    <div class="field"><span class="field-label">어느 팀으로</span>${scChips('tm-spost', mine.map((p) => [p.id, p.title]), mine[0].id)}</div>
    <label class="field"><span class="field-label">한마디</span><input type="text" id="tm-smsg" maxlength="300" /></label>
    <p class="auth-err" id="tm-serr" hidden></p>
    <button class="btn btn-primary btn-lg" data-tm="scout-send" data-card="${esc(cardId)}">${esc(scCommitLabel('team_scout', price, '제안'))}</button>`);
}
async function tmScoutSend(cardId) {
  const was = scSnap();
  const res = await scRpc('team_scout', { p_post: Number(scPicked('tm-spost')), p_card: Number(cardId), p_message: scVal('tm-smsg') });
  if (!res.ok) { if (/no_tokens/.test(scErrCode(res))) { closeSheet(); scFail(res); } else scErrShow('tm-serr', scErrText(res)); return; }
  closeSheet();
  toast('제안을 보냈어요' + await scSpentNote(was, '맡겼어요'));
  tm.offers = null;
}
/* 받기·거절 — 「내 모집」 화면에서도 팀 모집 탭에서도 같은 길(tmRedraw 가 지금 보이는 쪽을 다시 받는다) */
async function tmAnswer(id, ok) {
  const res = await scRpc('team_offer_answer', { p_offer: Number(id), p_accept: !!ok });
  if (!res.ok) { scFail(res); tm.offers = null; tmRedraw(); return; }
  tmReset();
  scLoadWallet();
  if (res.json === -1) { toast('기한이 지난 신청이에요'); tmRedraw(); }
  /* 팀 방이 열렸다 — 방 목록을 새로 받는다(새 방의 이름 · 머리줄 숫자) · 방은 지금 화면 위로 뜬다 */
  else if (ok && res.json) { toast('팀 방이 열렸어요'); sc.rooms = null; if (tmMineLive()) tmRedraw(); scOpenRoom(res.json); }
  else { toast(ok ? '받았어요' : '거절했어요'); tmRedraw(); }
}
async function tmCardEdit() {
  if (!scVerified()) { scVerifyOpen(); return; }
  if (!tm.cards) await tmLoadCards();
  const c = (tm.cards || []).find((x) => x.mine) || { roles: [], open: true };
  scSheet(`
    <h3 class="sheet-title">팀 구해요 카드</h3>
    <p class="sc-lead">닉네임·학교·학과와 합격 인증한 공고가 함께 보여요.</p>
    <div class="field"><span class="field-label">할 수 있는 역할 (여러 개)</span>
      <div class="chip-group" id="tm-croles">${TM_ROLES.map((x) => `<button type="button" class="chip ${(c.roles || []).includes(x) ? 'active' : ''}" aria-pressed="${(c.roles || []).includes(x)}" data-sc="multi" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>
    <label class="field"><span class="field-label">쓸 줄 아는 것</span><input type="text" id="tm-cskills" maxlength="200" value="${esc(c.skills || '')}" placeholder="예: 피그마 · 파이썬 · 영상 편집" /></label>
    <label class="field"><span class="field-label">소개</span><textarea id="tm-cintro" rows="4" maxlength="300">${esc(c.intro || '')}</textarea>
      <span class="field-hint">연락처·링크는 적을 수 없어요.</span></label>
    <div class="field"><span class="field-label">영입 제안 값</span>${scPriceChips('tm-cprice', 'team_scout', c.price)}
      <span class="field-hint">제안하는 팀장이 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span></div>
    <label class="sc-check"><input type="checkbox" id="tm-copen" ${c.open ? 'checked' : ''} /> 영입 제안 받기</label>
    <p class="auth-err" id="tm-cerr" hidden></p>
    <button class="btn btn-primary btn-lg" data-tm="card-save">저장</button>`);
}
async function tmCardSave() {
  const open = document.getElementById('tm-copen');
  const res = await scRpc('team_card_save', { p_roles: tmPickedRoles('tm-croles'), p_skills: scVal('tm-cskills'), p_intro: scVal('tm-cintro'), p_open: !!(open && open.checked), p_price: Number(scPicked('tm-cprice') || 0) });
  if (!res.ok) { scErrShow('tm-cerr', scErrText(res)); return; }
  closeSheet();
  toast('저장했어요');
  tm.cards = null;
  if (sc.tab === 'team' && tm.sub === 'cards') tmRender();
}

/* ---------------- 공고 카드 · 시트에 붙는 줄 ---------------- */
/* 활동 카드 아랫줄 — 그 공고에 올라온 모집 글 수. 꺼져 있거나 로그인 전이면 빈 글자(카드가 그대로다). */
function tmCardFoot(n) {
  if (typeof scOn !== 'function' || !scOn()) return '';
  tmCountsWanted();
  const k = tm.counts && n ? tm.counts[n.id || n.url] : 0;
  return k ? `팀원 모집 ${k}` : '';
}
/* 글 수를 한 번에 받는다 — 받은 뒤 활동 화면이 떠 있으면 한 번 다시 그린다 */
function tmCountsWanted() {
  if (tm.countsBusy || (tm.counts && Date.now() - tm.countsAt < TM_COUNT_TTL_MS)) return;
  tm.countsBusy = true;
  scList('team_post_counts_v', 'select=activity_id,posts').then((res) => {
    tm.countsBusy = false;
    tm.countsAt = Date.now();
    const next = {};
    if (res.ok && Array.isArray(res.json)) res.json.forEach((r) => { next[r.activity_id] = Number(r.posts) || 0; });
    const changed = JSON.stringify(next) !== JSON.stringify(tm.counts || {});
    tm.counts = next;
    if (changed && typeof currentScreen !== 'undefined' && currentScreen === 'activities' && typeof renderActivities === 'function') renderActivities();
  });
}
async function tmAttach(wrap, ref) {
  const sec = document.createElement('section');
  sec.className = 'sc-attach-sec';
  sec.innerHTML = `<h4 class="sc-h">팀원 모집</h4><div class="sc-attach-list">${scSkel(2)}</div>`;
  wrap.appendChild(sec);
  const res = await scList('team_posts_v', `status=eq.open&activity_id=eq.${encodeURIComponent(ref.id)}&select=id,title,nickname,school,need,joined,created_at&order=id.desc&limit=3`);
  if (!sec.isConnected) return;
  const rows = res.ok && Array.isArray(res.json) ? res.json : [];
  sec.querySelector('.sc-attach-list').innerHTML = `
    ${rows.map((p) => `<button type="button" class="sc-attach-row" data-tm="ref-all">
      <span>${esc(p.title)}</span><small>${esc(p.nickname)} · ${esc(p.school)} · ${Math.max(0, p.need - p.joined)}명 찾는 중</small></button>`).join('')}
    <div class="sc-attach-acts">
      <button type="button" class="btn btn-outline" data-tm="ref-compose">팀원 모집 글 쓰기</button>
      ${rows.length ? '<button type="button" class="btn-link" data-tm="ref-all">전체 보기</button>' : ''}
    </div>`;
  scSheetHoldApply();   // 글 화면에서 돌아와 다시 연 시트면 — 이 줄이 붙어 길이가 바뀌어도 보던 자리로(social.js)
}
function tmRefOf(el) {
  const w = el.closest('.sc-attach');
  return w ? { id: w.dataset.refId, title: w.dataset.refTitle } : null;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__tmBound) {
  window.__tmBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm]');
    if (!b) return;
    const k = b.dataset.tm;
    if (k === 'sub') { tm.sub = b.dataset.v; tmRender(); }
    else if (k === 'mine') tmMineOpen(b);   // 칩 줄 오른쪽 「내 모집 n ›」 · 내 글의 「지원 n건 보기」 — 누른 단추를 넘긴다(‹ 로 돌아오면 초점이 그리로)
    else if (k === 'compose') tmCompose();
    else if (k === 'post-send') scRun(b, () => tmPostSend(b), '올리는 중…');
    else if (k === 'apply') tmApplyOpen(b.dataset.id);
    else if (k === 'apply-send') scRun(b, () => tmApplySend(b.dataset.id), '보내는 중…');
    else if (k === 'scout') scRun(b, () => tmScoutOpen(b.dataset.card, b.dataset.name, b.dataset.price));
    else if (k === 'scout-send') scRun(b, () => tmScoutSend(b.dataset.card), '보내는 중…');
    else if (k === 'answer') scRun(b, () => tmAnswer(b.dataset.id, b.dataset.ok === '1'));
    /* 거두기·마감은 되돌릴 수 없다 — 두 번 눌러야 한다(F11) */
    else if (k === 'cancel') { if (scArm(b, '한 번 더 누르면 거둬요')) scRun(b, () => scRpc('team_offer_cancel', { p_offer: Number(b.dataset.id) }).then((res) => { if (!res.ok) toast(scErrText(res)); else { toast('신청을 거뒀어요 · 맡긴 것이 돌아왔어요'); scLoadWallet(); } tm.offers = null; tmRedraw(); })); }
    else if (k === 'close') { if (scArm(b, '한 번 더 누르면 마감해요')) scRun(b, () => scRpc('team_post_close', { p_id: Number(b.dataset.id) }).then((res) => { if (!res.ok) toast(scErrText(res)); else toast('글을 마감했어요'); tmReset(); tmRender(); })); }
    else if (k === 'card-edit') scRun(b, tmCardEdit);
    else if (k === 'card-save') scRun(b, tmCardSave, '저장하는 중…');
    else if (k === 'filter-off') { tm.filter = null; tm.posts = null; tmRender(); }
    else if (k === 'ref-compose') { const ref = tmRefOf(b); if (ref) tmCompose(ref); }
    else if (k === 'ref-all') { const ref = tmRefOf(b); if (ref) { tm.filter = ref; tm.sub = 'posts'; tm.posts = null; scGoTab('team'); } }
  });
}

if (typeof module !== 'undefined' && module.exports) module.exports = { TM_ROLES, TM_NEEDS, TM_COUNT_TTL_MS };

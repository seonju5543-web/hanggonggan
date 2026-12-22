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
  at: {},              // { posts · cards } 받은 때 · postsKey — 탭을 오갈 때 30초 안이면 다시 받지 않는다(S2 · scFresh)
  postsKey: '',
  flash: null,         // 방금 올린 모집 글 번호 — 그 줄을 2초 강조(S7 · scFlash)
};
function tmReset() { tm.posts = null; tm.cards = null; tm.offers = null; tm.counts = null; tm.countsAt = 0; tm.err = {}; tm.at = {}; }

async function tmLoadPosts() {
  let q = 'select=id,nickname,school,activity_id,activity_title,title,body,roles,need,joined,same_school,price,status,created_at,expires_at,mine,my_offer,room_id,waiting&order=id.desc&limit=60';
  if (tm.filter) q += `&activity_id=eq.${encodeURIComponent(tm.filter.id)}`;
  const key = tm.filter ? String(tm.filter.id) : '';
  const res = await scList('team_posts_v', q);
  tm.err.posts = res.ok ? null : res;
  tm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  tm.at.posts = res.ok ? Date.now() : 0;
  tm.postsKey = key;
  return tm.posts;
}
async function tmLoadCards() {
  const res = await scList('team_cards_v', 'select=id,nickname,school,dept,roles,skills,intro,open,price,mine,wins,win_titles,updated_at&order=updated_at.desc&limit=60');
  tm.err.cards = res.ok ? null : res;
  tm.cards = res.ok && Array.isArray(res.json) ? res.json : [];
  tm.at.cards = res.ok ? Date.now() : 0;
  return tm.cards;
}
async function tmLoadOffers(o) {
  const res = await scList('team_offers_v', 'select=id,kind,post_id,post_title,activity_title,message,status,created_at,expires_at,incoming,held_tokens,held_free,other_nickname,other_school,other_dept,other_roles,other_skills,other_intro,other_wins&order=id.desc&limit=60');
  /* 뒤에서 묻는 새 소식(o.quiet · 60초마다)이 한 번 못 받았다고 알던 신청을 비우지 않는다 — 「내 모집 n」·탭 점이 깜빡이거나 사라지지 않게(화면이 부른 것은 그대로 까닭을 보인다) */
  if (!res.ok && o && o.quiet && Array.isArray(tm.offers)) return tm.offers;
  tm.err.offers = res.ok ? null : res;
  tm.offers = res.ok && Array.isArray(res.json) ? res.json : [];
  if (typeof scNewsAfterLoad === 'function') scNewsAfterLoad();   // 새 소식(S12) — 처음 보는 신청은 본 것으로 · 팀 모집 탭 점을 다시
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
    <div class="sc-item sc-ticket" data-tm-id="${Number(p.id)}">
      <div class="sc-ticket-main">
        ${p.activity_title ? `<p class="sc-post-ref">${esc(p.activity_title)}</p>` : ''}
        <p class="sc-item-title">${esc(p.title)}${p.status !== 'open' ? '<span class="sc-tag">마감</span>' : ''}</p>
        <p class="sc-post-body">${esc(p.body)}</p>
        ${tags ? `<span class="sc-roles">${tags}</span>` : ''}
        <p class="sc-post-meta"><span>${esc(p.nickname)} · ${esc(p.school)}</span><span class="sc-post-nums">${esc(scWhen(p.created_at))}</span></p>
      </div>
      ${scStub('지원 값', p.price)}
      <div class="sc-item-acts">
        ${/* 신고·차단은 줄 글자가 아니라 ⋮ 메뉴 안(S8 — 목록 줄에 「신고·차단」 글자를 두지 않는다 · 모집 글 화면(RC-01)이 생기면 그 머리줄 ⋮ 로) */ ''}
        ${p.mine ? '' : scMoreBtn(`data-tm="post-menu" data-id="${Number(p.id)}"`, '모집 글 더 보기')}
        ${p.room_id ? `<button type="button" class="btn btn-primary" data-sc="room" data-room="${Number(p.room_id)}">팀 방 열기</button>` : ''}
        ${act}
      </div>
    </div>`;
}
/* 모집 글의 ⋮ 메뉴(남의 글) — 신고 · 이 사람 차단(빨강 · 두 번) */
function tmPostMenu(id) {
  const n = Number(id);
  scMenu([{ label: '신고', attrs: `data-sc="report" data-type="team_post" data-id="${n}"` }, { label: '이 사람 차단', attrs: `data-sc="block" data-type="team_post" data-id="${n}"`, danger: true }]);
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
  if (typeof scDrawFab === 'function') scDrawFab();   // 쓰기 알약 — 모집 글이면 「모집 글 쓰기」, 팀 구해요면 「내 카드」
  return tm.sub === 'posts' ? tmDrawPosts() : tmDrawCards();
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
  body.innerHTML = tm.err.offers ? scLoadFail(tm.err.offers) : offers.length ? `<div role="list">${tmOffersHtml(offers)}</div>` : scEmpty('받거나 보낸 신청이 없어요');
  if (opts.scroll != null) appScrollTo(opts.scroll);
  tmSlotCount();   // 뒤에 깔린 팀 모집 탭의 숫자도
  if (!tm.err.offers && typeof scNewsSeen === 'function') scNewsSeen('tm');   // 「내 모집」을 열었다 — 보낸 신청의 새 결과는 본 것(S12)
}
/* 신청에 답하거나 거둔 뒤 — 「내 모집」 화면에 있으면 그 화면을 보던 자리 그대로 다시 받고, 팀 모집 탭이면 탭을 다시 그린다 */
function tmRedraw() {
  if (tmMineLive()) sc.page.cmine.draw({ quiet: true, scroll: appScroller().scrollTop });
  else if (sc.tab === 'team') tmRender();
}
/* 모집 글 목록 — 30초 안의 사본이 있으면 그대로(탭을 오갈 때 · S2) · 쓰기는 가운데 알약(S7 — 목록 위 줄의 쓰기 단추는 지웠다) ·
   비었으면 「아직 모집 글이 없어요」 + 다른 길 「대외활동 보기」(S9 — 쓰기 알약과 같은 일은 되풀이하지 않는다) */
async function tmDrawPosts() {
  const key = tm.filter ? String(tm.filter.id) : '';
  const posts = Array.isArray(tm.posts) && !tm.err.posts && tm.postsKey === key && scFresh(tm.at.posts) ? tm.posts : await tmLoadPosts();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'posts') return;
  el.innerHTML = `
    ${tm.filter ? `<div class="sc-note"><span>「${esc(tm.filter.title || '이 공고')}」의 모집 글만 보고 있어요</span><button type="button" class="btn-link" data-tm="filter-off">전체 보기</button></div>` : ''}
    <div class="sc-bar">
      <span class="sc-bar-free">이번 주 무료 지원 ${scPips((scKind('team_apply') || {}).weekly_free, scFreeLeft('team_apply'), `이번 주 무료 지원 ${scFreeLeft('team_apply')}번 남음`)}<small>${scFreeLeft('team_apply')}번 남음</small></span>
    </div>
    ${tm.err.posts ? scLoadFail(tm.err.posts) : posts.length ? `<div role="list">${posts.map((p) => `<div role="listitem">${tmPostHtml(p)}</div>`).join('')}</div>`
      : scEmpty('아직 모집 글이 없어요', { label: '대외활동 보기', attrs: 'data-sc="go-screen" data-v="activities"' })}`;
  if (tm.flash) { const it = el.querySelector(`[data-tm-id="${Number(tm.flash)}"]`); if (it) { appScrollTo(0); scFlash(it); tm.flash = null; } }
}
/* 「팀 구해요」 카드 목록 — 내 카드는 가운데 알약 「내 카드」(S7)가 연다 · 비었으면 다른 길 「모집 글 보기」 */
async function tmDrawCards() {
  const cards = Array.isArray(tm.cards) && !tm.err.cards && scFresh(tm.at.cards) ? tm.cards : await tmLoadCards();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'cards') return;
  const others = cards.filter((c) => !c.mine);
  el.innerHTML = `
    ${tm.err.cards ? scLoadFail(tm.err.cards) : others.length ? `<div role="list">${others.map((c) => `<div role="listitem">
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
        <div class="sc-item-acts"><button type="button" class="btn btn-primary" data-tm="scout" data-card="${Number(c.id)}" data-name="${esc(c.nickname)}" data-price="${Number(c.price) || 0}">영입 제안</button></div>
      </div></div>`).join('')}</div>` : scEmpty('아직 열어 둔 카드가 없어요', { label: '모집 글 보기', attrs: 'data-tm="sub" data-v="posts"' })}`;
}
function tmOffersHtml(offers) {
  return offers.map((o) => `
    <div class="sc-item" role="listitem">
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

/* ---------------- 쓰기 — 쓰기 화면(#screen-cwrite · S7 · 2026-12 재설계 R3) ----------------
   옛 시트의 칸을 그대로 옮겼다(제목 · 소개 · 역할 · 몇 명 · 지원 값 · 우리 학교만) — 「올리기」는 제목(2자)·소개를 다 쓰면 켜진다 · 연락처·링크는 칠 때 막는다(서버 strict 와 같은 규칙) ·
   칩(역할 · 몇 명 · 값)도 쓰던 글처럼 기억한다(RC-07). ⚠️ 공고 고르기 · 마감 칩 · 역할별 인원(RC-07 · RC-09)은 팀 모집 단계에서 */
function tmCompose(ref, from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const r = ref || tm.filter || null;
  scWriteOpen({
    key: 'tm:new', title: '팀원 모집', go: '올리기', keep: 'tm:new:',
    body: () => `
      ${r ? `<p class="sc-post-ref">${esc(r.title || '')}</p>` : '<p class="sc-lead">공고에 붙이려면 공고 화면 아래 「팀원 모집 글 쓰기」에서 써요.</p>'}
      ${scWriteField({ id: 'tm-title', label: '제목', ph: '예: 디자이너 한 분 구해요', max: 60, req: true, min: 2, count: true, contact: 'strict', bare: true, keep: 'tm:new:title' })}
      ${scWriteField({ id: 'tm-body-in', label: '팀 소개 · 찾는 사람', ph: '팀 소개 · 찾는 사람', max: 1500, rows: 6, req: true, count: true, contact: 'strict', bare: true, keep: 'tm:new:body' })}
      <div class="field"><span class="field-label">찾는 역할 (여러 개)</span>${scMultiChips('tm-roles', TM_ROLES, [], '찾는 역할', 'tm:new:roles')}</div>
      <div class="field"><span class="field-label">몇 명</span>${scChips('tm-need', TM_NEEDS.map((n) => [n, `${n}명`]), 1, '몇 명', 'tm:new:need')}</div>
      <div class="field"><span class="field-label">지원 값</span>${scPriceChips('tm-price', 'team_apply', null, '지원 값', 'tm:new:price')}
        <span class="field-hint">지원자가 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span></div>
      <label class="sc-check"><input type="checkbox" id="tm-same" /> 우리 학교 학생만</label>`,
    send: async () => {
      const same = document.getElementById('tm-same');
      const res = await scRpc('team_post_create', {
        p_activity_id: r ? r.id : null, p_activity_title: r ? r.title || null : null,
        p_title: scVal('tm-title'), p_body: scVal('tm-body-in'), p_roles: tmPickedRoles('tm-roles'), p_need: Number(scPicked('tm-need') || 1),
        p_same_school: !!(same && same.checked), p_days: 30, p_price: Number(scPicked('tm-price') || 0),
      });
      return res.ok ? { ok: true, id: res.json } : { ok: false, res };
    },
    /* 올린 뒤 — 모집 글 목록으로 돌아가 새 줄을 2초 강조(S7) · 공고 시트에서 썼으면 그 시트의 「팀원 모집」이 다시 받는다 */
    done: (res) => {
      toast('모집 글을 올렸어요');
      tmReset();
      tm.sub = 'posts';
      tm.flash = res.id != null ? Number(res.id) : null;
      if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'team') tmRender();
    },
  }, from);
}
function tmPickedRoles(group) {
  return Array.from(document.querySelectorAll(`#${group} .chip.active`)).map((c) => c.dataset.v);
}
/* 지원 확인 시트(W17 · S11) — 머리(제목 · 구석 「지금 n」) → 무엇에(글 제목) → 한마디 → 값 줄(단추 바로 위) → 「토큰 3개 맡기고 지원」 → 모자라면 그 밑(W07).
   쓰던 한마디는 남는다(data-keep — 「토큰 받는 법」에 다녀와도 · 모자람으로 다시 그려도) */
function tmApplyOpen(id) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const post = (tm.posts || []).find((x) => String(x.id) === String(id));
  const price = post ? post.price : null;
  const short = scShortOf('team_apply', price);
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">팀에 지원하기</h3>${scNowTag('team_apply')}</div>
    ${post ? `<p class="sc-post-ref">${esc(post.title)}</p>` : ''}
    <label class="field"><span class="field-label">한마디</span><input type="text" id="tm-msg" maxlength="300" placeholder="맡을 수 있는 일을 적어 주세요" autocomplete="off" data-keep="tm:msg:${Number(id)}" value="${esc(scDraft('tm:msg:' + Number(id)))}" />
      <span class="field-hint">「팀 구해요」 카드가 있으면 팀장이 그 카드도 함께 봐요.</span></label>
    <p class="auth-err" id="tm-aerr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('team_apply', price))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="apply-send" data-id="${esc(id)}"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('team_apply', price, '지원'))}</button>
    ${scShortHtml(short)}`, () => tmApplyOpen(id));
}
async function tmApplySend(id) {
  const was = scSnap();
  const res = await scRpc('team_apply', { p_post: Number(id), p_message: scVal('tm-msg') });
  if (!res.ok) {
    const code = scErrCode(res);
    /* 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07 · 쓰던 한마디 그대로) */
    if (/no_tokens/.test(code)) { await scLoadWallet(); tmApplyOpen(id); if (!scShortOf('team_apply', ((tm.posts || []).find((x) => String(x.id) === String(id)) || {}).price)) scErrShow('tm-aerr', scErrText(res)); return; }
    if (/not_verified/.test(code)) { closeSheet(); scFail(res); } else scErrShow('tm-aerr', scErrText(res));
    return;
  }
  scDraftClear('tm:msg:' + Number(id));
  closeSheet();
  toast('지원했어요' + await scSpentNote(was, '맡겼어요'));
  if (typeof scNewsRebase === 'function') scNewsRebase('tm');   // 내가 한 일 — 새 소식이 아니다
  tmReset();
  if (sc.tab === 'team') tmRender();
}
async function tmScoutOpen(cardId, name, price) {
  if (!scVerified()) { scVerifyOpen(); return; }
  if (!tm.posts) await tmLoadPosts();
  const mine = (tm.posts || []).filter((p) => p.mine && p.status === 'open');
  if (!mine.length) { toast('먼저 팀원 모집 글을 올려 주세요', { label: '글쓰기', run: () => tmCompose() }); return; }
  const short = scShortOf('team_scout', price);
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">${esc(name || '')} 님에게 영입 제안</h3>${scNowTag('team_scout')}</div>
    <div class="field"><span class="field-label">어느 팀으로</span>${scChips('tm-spost', mine.map((p) => [p.id, p.title]), mine[0].id, '어느 팀으로', 'tm:scout:post')}</div>
    <label class="field"><span class="field-label">한마디</span><input type="text" id="tm-smsg" maxlength="300" autocomplete="off" data-keep="tm:scout:${Number(cardId)}" value="${esc(scDraft('tm:scout:' + Number(cardId)))}" /></label>
    <p class="auth-err" id="tm-serr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('team_scout', price))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="scout-send" data-card="${esc(cardId)}" data-price="${Number(price) || 0}"${short ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('team_scout', price, '제안'))}</button>
    ${scShortHtml(short)}`, () => tmScoutOpen(cardId, name, price));
}
async function tmScoutSend(cardId, price) {
  const was = scSnap();
  const res = await scRpc('team_scout', { p_post: Number(scPicked('tm-spost')), p_card: Number(cardId), p_message: scVal('tm-smsg') });
  if (!res.ok) {
    /* 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07 · 시트가 아는 다시 여는 법으로 · 쓰던 한마디 그대로) */
    if (/no_tokens/.test(scErrCode(res))) { const again = sc.reopen; await scLoadWallet(); if (typeof again === 'function') again(); if (!scShortOf('team_scout', price)) scErrShow('tm-serr', scErrText(res)); return; }
    scErrShow('tm-serr', scErrText(res));
    return;
  }
  scDraftClear('tm:scout:' + Number(cardId));
  closeSheet();
  toast('제안을 보냈어요' + await scSpentNote(was, '맡겼어요'));
  if (typeof scNewsRebase === 'function') scNewsRebase('tm');
  tm.offers = null;
}
/* 받기·거절 — 「내 모집」 화면에서도 팀 모집 탭에서도 같은 길(tmRedraw 가 지금 보이는 쪽을 다시 받는다) · 둘 다 두 번 눌러야 한다(S10 — 받으면 맡긴 값이 쓰이고 방이 열린다 · 거절은 되돌릴 수 없다).
   ⚠️ 거절 까닭 시트(RC-12)는 팀 모집 단계에서 — 그때 거절은 그 시트가 확인이 된다 */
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
/* 「팀 구해요」 카드 — 쓰기 화면 한 틀(S7 · RC-15 의 껍데기). 가운데 알약 「내 카드」가 연다 · 저장하면 카드 목록으로 */
async function tmCardEdit(from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  if (!tm.cards) await tmLoadCards();
  const c = (tm.cards || []).find((x) => x.mine) || { roles: [], open: true };
  scWriteOpen({
    key: 'tm:card', title: '팀 구해요 카드', go: '저장', busy: '저장하는 중…',
    body: () => `
      <p class="sc-lead">닉네임·학교·학과와 합격 인증한 공고가 함께 보여요.</p>
      <div class="field"><span class="field-label">할 수 있는 역할 (여러 개)</span>${scMultiChips('tm-croles', TM_ROLES, c.roles || [], '할 수 있는 역할')}</div>
      ${scWriteField({ id: 'tm-cskills', label: '쓸 줄 아는 것', ph: '예: 피그마 · 파이썬 · 영상 편집', max: 200, contact: 'strict', value: c.skills || '' })}
      ${scWriteField({ id: 'tm-cintro', label: '소개', max: 300, rows: 4, count: true, contact: 'strict', value: c.intro || '' })}
      <div class="field"><span class="field-label">영입 제안 값</span>${scPriceChips('tm-cprice', 'team_scout', c.price, '영입 제안 값')}
        <span class="field-hint">제안하는 팀장이 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span></div>
      <label class="sc-check"><input type="checkbox" id="tm-copen" ${c.open ? 'checked' : ''} /> 영입 제안 받기</label>`,
    send: async () => {
      const open = document.getElementById('tm-copen');
      const res = await scRpc('team_card_save', { p_roles: tmPickedRoles('tm-croles'), p_skills: scVal('tm-cskills'), p_intro: scVal('tm-cintro'), p_open: !!(open && open.checked), p_price: Number(scPicked('tm-cprice') || 0) });
      return res.ok ? { ok: true } : { ok: false, res };
    },
    done: () => {
      toast('저장했어요');
      tm.cards = null;
      if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'team' && tm.sub === 'cards') tmRender();
    },
  }, from);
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
    ${rows.map((p) => `<button type="button" class="sc-attach-row" data-tm="ref-all" data-id="${Number(p.id)}">
      <span>${esc(p.title)}</span><small>${esc(p.nickname)} · ${esc(p.school)} · ${Math.max(0, p.need - p.joined)}명 찾는 중</small></button>`).join('')}
    <div class="sc-attach-acts">
      <button type="button" class="btn btn-outline" data-tm="ref-compose">팀원 모집 글 쓰기</button>
      ${rows.length ? '<button type="button" class="btn-link" data-tm="ref-all">전체 보기</button>' : ''}
    </div>`;
  /* 이 공고 시트에서 방금 쓴 모집 글이면 그 줄을 2초 강조(S7 「올린 뒤」) */
  if (tm.flash) { const el = sec.querySelector(`.sc-attach-row[data-id="${Number(tm.flash)}"]`); if (el) { scFlash(el); tm.flash = null; } }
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
    sc.press = b;   // 누른 단추 — 이 누름이 여는 시트는 닫으면 초점을 이 단추로(social.js scSheet · S14)
    try { tmClick(b); } finally { sc.press = null; }
  });
}
function tmClick(b) {
  const k = b.dataset.tm;
  /* 꺼진 보내기 단추(모자람)는 요청 없이 그 자리의 「토큰 받는 법」으로(W07) */
  if (b.getAttribute('aria-disabled') === 'true' && (k === 'apply-send' || k === 'scout-send')) { scShortFocus(b); return; }
  if (k === 'sub') { tm.sub = b.dataset.v; tmRender(); }
  else if (k === 'mine') tmMineOpen(b);   // 칩 줄 오른쪽 「내 모집 n ›」 · 내 글의 「지원 n건 보기」 — 누른 단추를 넘긴다(‹ 로 돌아오면 초점이 그리로)
  else if (k === 'compose') tmCompose(null, b);
  else if (k === 'post-menu') tmPostMenu(b.dataset.id);   // 모집 글 ⋮ — 신고 · 이 사람 차단(S8)
  else if (k === 'apply') tmApplyOpen(b.dataset.id);
  else if (k === 'apply-send') scRun(b, () => tmApplySend(b.dataset.id), '보내는 중…');
  else if (k === 'scout') scRun(b, () => tmScoutOpen(b.dataset.card, b.dataset.name, b.dataset.price));
  else if (k === 'scout-send') scRun(b, () => tmScoutSend(b.dataset.card, Number(b.dataset.price) || 0), '보내는 중…');
  /* 받기·거절·거두기·마감은 되돌릴 수 없다 — 두 번 눌러야 한다(S10 · F11) */
  else if (k === 'answer') { if (scArm(b, b.dataset.ok === '1' ? '한 번 더 누르면 받아요' : '한 번 더 누르면 거절해요')) scRun(b, () => tmAnswer(b.dataset.id, b.dataset.ok === '1')); }
  else if (k === 'cancel') { if (scArm(b, '한 번 더 누르면 거둬요')) scRun(b, () => scRpc('team_offer_cancel', { p_offer: Number(b.dataset.id) }).then((res) => { if (!res.ok) toast(scErrText(res)); else { toast('신청을 거뒀어요 · 맡긴 것이 돌아왔어요'); scLoadWallet(); if (typeof scNewsRebase === 'function') scNewsRebase('tm'); } tm.offers = null; tmRedraw(); })); }
  else if (k === 'close') { if (scArm(b, '한 번 더 누르면 마감해요')) scRun(b, () => scRpc('team_post_close', { p_id: Number(b.dataset.id) }).then((res) => { if (!res.ok) toast(scErrText(res)); else toast('글을 마감했어요'); tmReset(); tmRender(); })); }
  else if (k === 'card-edit') scRun(b, () => tmCardEdit(b));
  else if (k === 'filter-off') { tm.filter = null; tm.posts = null; tmRender(); }
  else if (k === 'ref-compose') { const ref = tmRefOf(b); if (ref) tmCompose(ref, b); }
  else if (k === 'ref-all') { const ref = tmRefOf(b); if (ref) { tm.filter = ref; tm.sub = 'posts'; tm.posts = null; scGoTab('team'); } }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { TM_ROLES, TM_NEEDS, TM_COUNT_TTL_MS };

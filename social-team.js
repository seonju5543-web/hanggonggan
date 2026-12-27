/* ============================================================
   한대장 — 팀 모집 (2026-11-28 개발자 지시 — 공모전·대외활동의 팀 빌딩 · 티켓)
   🔴 값은 올리는 사람이 정한다(2026-12-04 개발자 지시) — 모집 글의 지원 값은 팀장이, 「팀 구해요」 카드의 영입 제안 값은 카드 주인이.
   ------------------------------------------------------------
   ① 이미 만든 팀이 팀원을 데려온다(영입) ② 이미 만든 팀에 들어간다(지원).
   둘 다 상대가 받아 주면 팀 방이 열리고 맡긴 값이 쓰이며(사라진다), 거절·72시간 무응답·마감이면 돌아온다
   (서버 0012_social_team.sql · 0014_social_ux.sql 이 한다 — 여기서는 누르고 보여 줄 뿐).

   모집 글은 **두 곳**에 보인다(개발자 지시): 그 공고 카드·시트 안(tmCardFoot · tmAttach)과 커뮤니티 「팀 모집」.

   (2026-12-23 커뮤니티 재설계 R5 · 팀 모집 P0 — synthesis 4-2 · RC-01~08 · RC-12)
     목록 한 줄(RC-02 · tmPostHtml) = 줄 전체가 단추 하나 → 모집 글 화면(RC-01 · #screen-cteam · tmOpenPost) — 끝까지 읽고 그 아래 행동 막대에서 지원·관리 ·
     지원 시트(RC-03 · 무엇에 · 맡을 역할 · 한마디 · 값 줄) · 기한·끝난 낱말(RC-04 · tmDue · TM_OFFER_LABEL — 보낸 쪽·받은 쪽이 다르다) ·
     「내 모집」(RC-05 · #screen-cmine 「내 팀 · 내 지원」) · 새 소식 팀 갈래(RC-06 · social.js scNewsItems — 합류면 「팀 방」) ·
     쓰기 화면의 공고 고르기·마감 칩·역할 6개(RC-07) · 공고 ↔ 모집 글(RC-08 · 공고 시트 줄 → 모집 글 화면 · 「전체 보기」 → #screen-cref 「팀원 모집」) ·
     받기는 두 번 · 거절은 까닭 시트가 곧 확인(RC-12 · S10).

   되돌리지 말 것
   · 모집 글에 닉네임·학교를 보내지 않는다(서버가 적는다). 붙이는 공고는 번호·제목뿐 · 🔴 붙은 공고의 이름은 **앱 자료에서** 다시 찾는다(서버 activity_title 은 글쓴이 앱이 보낸 글자 — 못 찾으면 그 글자만 흐리게).
   · 「팀 공고」 표시를 여기서 지어 붙이지 않는다 — 카드에 뜨는 것은 **실제로 올라온 모집 글 수**뿐이다
     (원문에 팀 문구가 있는지는 이 파일이 판단하지 않는다 · 운영 원칙 8-1).
   · 공고 카드의 글 수는 한 번에 받아 1분 동안 쓴다(카드마다 묻지 않는다).
   · 🔴 공고 시트 아래 「팀원 모집」 줄(tmAttach)은 **승인 화면**이다(D18) — 머리 · 줄 꼴 · 둘째 줄 글자·색 · 빈 꼴을 바꾸려면 시안을 먼저 보여 준다(R5 는 누르면 가는 곳만 바꿨다).
   · 목록 줄 안에는 단추를 두지 않는다(S3 — 지원·신고·팀 방은 모집 글 화면의 막대·⋮ 로) · 거절된 사람에게는 지원 단추가 없다(서버도 declined_before · D23).
   ============================================================ */

const TM_ROLES = ['기획', '디자인', '개발', '영상', '발표', '자료조사', '마케팅', '글쓰기'];
const TM_ROLE_MAX = 6;               // 서버 team_roles_ok 와 같은 수(0012) — 일곱째 역할은 켜지지 않는다(RC-07)
const TM_NEEDS = [1, 2, 3, 4, 5];
const TM_DAYS = [3, 7, 14];          // 모집 마감 칩(RC-07) — 넷째 「공고 마감까지」는 붙은 공고의 마감을 알 때만 · 서버는 1~60일로 자른다
const TM_COUNT_TTL_MS = 60000;
/* 거절 까닭(RC-12 · 0014 team_offers.reason) — 낱말은 서버 CHECK 와 같은 다섯 · 지원 거절과 영입 제안 거절이 고를 수 있는 것이 다르다(기본은 맨 끝 「말하지 않을게요」) */
const TM_REASONS = { filled: '자리가 찼어요', schedule: '일정이 안 맞아요', role: '찾는 역할과 달라요', team: '이미 팀이 있어요', none: '말하지 않을게요' };
const TM_REASONS_APPLY = ['filled', 'schedule', 'role', 'none'];
const TM_REASONS_SCOUT = ['team', 'schedule', 'none'];
/* 끝난 신청의 낱말(RC-04) — **관점별**: 보낸 쪽(out)과 받은 쪽(in)이 다르다. cancelled 는 끝난 까닭(0014 ended_by)으로 가른다 —
   전에는 거두기·글 마감·탈퇴가 다 「거둔 신청」 하나라 마감으로 끝난 지원자가 자기가 거둔 것으로 읽었다. ended_by 가 없는 옛 줄은 「끝남」 하나로 */
const TM_OFFER_LABEL = {
  out: { accepted: '팀 합류', declined: '거절됨', expired: '답 없음', sender: '거둠', post: '글이 마감됨', forget: '상대가 떠남', cancelled: '끝남', left: '팀에서 나감' },
  in: { accepted: '받음', declined: '거절함', expired: '기한 지남', sender: '상대가 거둠', post: '마감으로 끝남', forget: '상대가 떠남', cancelled: '끝남', left: '팀에서 나감' },
};
/* 목록이 받는 칸 — 🔴 본문(body)은 넣지 않는다(목록 줄은 본문을 그리지 않는다 · RC-02) · 모집 글 화면은 body 를 더해 받는다 */
/* (재설계 R10 · 0014) 진행 · 지역(RC-10) · 역할마다 자리(RC-09) · 믿을 만한가(RC-14 — 합격 인증 · 평균 응답 · 지원 수 · 확인 수)를 함께 받는다 — 🔴 켜는 날 0014 필수(옛 서버는 칸이 없어 400) */
const TM_POST_COLS = 'id,nickname,school,activity_id,activity_title,title,roles,need,joined,same_school,price,status,created_at,expires_at,mine,my_offer,room_id,waiting,mode,area,seats,author_wins,reply_hours,apply_n,seen_n';
/* (R10) seen — 팀장이 내 지원을 봤나(보낸 사람에게만 · RC-14) · left_at — 팀에서 나간 때(RC-13) · hold_id — 맡긴 값 줄 번호(보낸 사람에게만 · 지갑의 맡긴 토큰 줄과 정확히 짝 — R8 검토) */
const TM_OFFER_COLS = 'id,kind,post_id,post_title,activity_title,message,status,created_at,expires_at,incoming,held_tokens,held_free,other_nickname,other_school,other_dept,other_roles,other_skills,other_intro,other_wins,role,ended_by,reason,answered_at,seen,left_at,hold_id';
/* (R10 · RC-10) 진행 방식 — 하나 고르기(안 골라도 된다 · 고른 칩을 다시 누르면 풀린다) · 지역은 오프라인 · 둘 다일 때만(20자 · 서버도 연락처를 막는다) */
const TM_MODES = [['online', '온라인'], ['offline', '오프라인'], ['both', '둘 다']];
const TM_ROLE_NEED_MAX = 5;          // (RC-09) 한 역할 인원 −/+ 의 위(서버는 1~10 · 합 10 까지)
const TM_NUM_KO = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];   // 낭독기 「디자인 한 자리 중 0명」

const tm = {
  sub: 'posts',        // 'posts' · 'cards' — 받은·보낸 신청(내 것)은 칩이 아니라 칩 줄 오른쪽 「내 모집」 → #screen-cmine(2026-12-22 재설계 R2 · S2)
  posts: null,
  cards: null,
  offers: null,
  counts: null,        // { 공고 id: 글 수 }
  countsAt: 0,
  countsBusy: false,
  err: {},             // { posts · cards · offers } — 못 받아 왔을 때의 답(없는 것과 못 받은 것을 가른다)
  at: {},              // { posts · cards } 받은 때 — 탭을 오갈 때 30초 안이면 다시 받지 않는다(S2 · scFresh)
  flash: null,         // 방금 올린 모집 글 번호 — 그 줄을 2초 강조(S7 · scFlash)
  post: null,          // 모집 글 화면(#screen-cteam)에 떠 있는 글
  postSeq: 0,          // 모집 글 화면에 그리는 차례 — 받아 오는 사이 다른 글을 열었거나 나갔으면 늦게 온 답을 그리지 않는다
  mine: { tab: null, posts: null, err: null, open: {} },   // 「내 모집」 — 고른 탭 · 내 모집 글 · 펼친 지원자 묶음(글 번호 → 참/거짓)
  ref: { key: '', posts: null, err: null, seq: 0 },        // 공고 모아 보기의 「팀원 모집」 탭(#screen-cref · RC-08)
  /* (재설계 R9a · RC-11) 찾기·거르기 — 적용한 것(q 찾는 말 · roles 역할 · school 우리 학교 글만 · order 'new'|'due') · user = 누구의 것(계정이 바뀌면 처음으로) ·
     차단·다시 불러오기(tmReset)에도 그대로 남는다(거른 채 보던 목록이 풀리지 않게) */
  filter: { q: '', roles: [], school: false, order: 'new' },
  filterUser: '',
  cardRole: '',        // (RC-15) 「팀 구해요」 역할 칩(빈 글자 = 전체 · 받은 카드 안에서 거른다)
  scoutPick: null,     // (RC-15) 영입 제안 시트에서 쓰러 간 모집 글 번호 — 돌아오면 「제안할 팀」에 골라 둔다
  seenSent: new Set(), // (R10 · RC-14) 이 기기에서 「봤다」를 이미 보낸 받은 지원 번호(지원자 묶음을 다시 그려도 두 번 보내지 않는다)
};
function tmReset() {
  tm.posts = null; tm.cards = null; tm.offers = null; tm.counts = null; tm.countsAt = 0; tm.err = {}; tm.at = {};
  tm.post = null; tm.mine = { tab: null, posts: null, err: null, open: {} }; tm.ref = { key: '', posts: null, err: null, seq: 0 };
  tm.seenSent = new Set();
}

async function tmLoadPosts() {
  tmFilterMine();
  const res = await scList('team_posts_v', `select=${TM_POST_COLS}&${tmFilterQuery()}&limit=60`);
  tm.err.posts = res.ok ? null : res;
  tm.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  tm.at.posts = res.ok ? Date.now() : 0;
  return tm.posts;
}
async function tmLoadCards() {
  const res = await scList('team_cards_v', 'select=id,nickname,school,dept,roles,skills,intro,open,price,mine,wins,win_titles,updated_at,activity_ids,reply_hours&order=updated_at.desc&limit=60');
  tm.err.cards = res.ok ? null : res;
  tm.cards = res.ok && Array.isArray(res.json) ? res.json : [];
  tm.at.cards = res.ok ? Date.now() : 0;
  return tm.cards;
}
async function tmLoadOffers(o) {
  const res = await scList('team_offers_v', `select=${TM_OFFER_COLS}&order=id.desc&limit=60`);
  /* 뒤에서 묻는 새 소식(o.quiet · 60초마다)이 한 번 못 받았다고 알던 신청을 비우지 않는다 — 「내 모집 n」·탭 점이 깜빡이거나 사라지지 않게(화면이 부른 것은 그대로 까닭을 보인다) */
  if (!res.ok && o && o.quiet && Array.isArray(tm.offers)) return tm.offers;
  tm.err.offers = res.ok ? null : res;
  tm.offers = res.ok && Array.isArray(res.json) ? res.json : [];
  if (typeof scNewsAfterLoad === 'function') scNewsAfterLoad();   // 새 소식(S12) — 처음 보는 신청은 본 것으로 · 팀 모집 탭 점을 다시
  return tm.offers;
}
/* 「내 모집」의 내 글 — 닫힌 글·내려간 글도 글쓴이에게는 보인다(0012 team_post_visible) */
async function tmLoadMinePosts() {
  const res = await scList('team_posts_v', `select=${TM_POST_COLS}&mine=is.true&order=id.desc&limit=30`);
  tm.mine.err = res.ok ? null : res;
  tm.mine.posts = res.ok && Array.isArray(res.json) ? res.json.filter((p) => p && p.mine) : [];
  return tm.mine.posts;
}

/* ---------------- 찾기 · 거르기 (RC-11 · RC-18 합침 · 재설계 R9a) ----------------
   칩 줄 오른쪽 칸의 「찾기·거르기」 그림(모집 글 보기에서만 · 켜진 수가 있으면 작은 숫자) → 시트: 찾기 칸 「제목·공고로 찾기」(두 글자부터) · 역할 칩(여러 개) ·
   「우리 학교 글만」(내 학교를 알 때만) · 차례 「최신 · 마감 임박」 + [초기화](칸만 비운다) [적용]. 적용하면 칩 줄 밑에 켜진 것마다 「… ×」(누르면 그것만 풀기) ·
   맞는 글이 없으면 「맞는 글이 없어요」 + 「거르기 풀기」. 서버를 고치지 않는다 — PostgREST 거르기(roles=ov.{…} · school=eq. · or=(…ilike…) · order=expires_at.asc).
   🔴 찾는 말은 따옴표로 감싸고 \ " 를 이스케이프 · 쉼표·괄호·* % 는 빼고 보낸다(그대로 보내면 or=(…) 문법이 깨져 400 — BD-08 과 같은 약속).
   (재설계 R10) 「진행」 칩(온라인 · 오프라인 — 여러 개) — 서버 칸 mode(RC-10). 온라인을 고르면 「둘 다」 글도 함께(mode=in.(online,both)) */
const TM_ORDERS = [['new', '최신'], ['due', '마감 임박']];
const TM_FILTER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
function tmFilterMine() { const u = typeof scMyId === 'function' ? scMyId() : ''; if (tm.filterUser !== u) { tm.filterUser = u; tm.filter = { q: '', roles: [], modes: [], school: false, order: 'new' }; tm.cardRole = ''; } }
const TM_FMODES = [['online', '온라인'], ['offline', '오프라인']];
function tmFindTerm(q) { return String(q || '').replace(/[*%,()]/g, ' ').replace(/\s+/g, ' ').trim(); }
function tmMySchool() { return (sc.me && sc.me.school) || ''; }
/* 켜진 것들 — [종류, 값, 보이는 이름] · 「우리 학교 글만」은 내 학교를 알 때만 듣는다(모르면 거르지 않는다) */
function tmFilterParts() {
  const f = tm.filter, out = [];
  const term = tmFindTerm(f.q);
  if (term.length >= 2) out.push(['q', term, `「${term}」`]);
  f.roles.forEach((r) => out.push(['role', r, r]));
  (f.modes || []).forEach((m) => { const l = TM_FMODES.find(([k]) => k === m); if (l) out.push(['mode', m, l[1]]); });
  if (f.school && tmMySchool()) out.push(['school', '1', '우리 학교 글만']);
  if (f.order === 'due') out.push(['order', 'due', '마감 임박']);
  return out;
}
function tmFilterQuery() {
  const f = tm.filter, q = [];
  if (f.roles.length) q.push(`roles=ov.${encodeURIComponent(`{${f.roles.join(',')}}`)}`);
  /* (RC-10) 진행 — 고른 것 + 「둘 다」(온라인을 고르면 온·오프 글도 맞는 글이다) · 둘 다 고르면 진행을 적은 글 전부 */
  const modes = (f.modes || []).filter((m) => m === 'online' || m === 'offline');
  if (modes.length) q.push(`mode=in.(${[...modes, 'both'].join(',')})`);
  if (f.school && tmMySchool()) q.push(`school=eq.${encodeURIComponent(tmMySchool())}`);
  const term = tmFindTerm(f.q);
  if (term.length >= 2) {
    const lit = term.replace(/[\\_]/g, '\\$&').replace(/\\/g, '\\\\').replace(/"/g, '\\"');   // LIKE 글자 그대로(`\` `_` 앞에 `\` — R9 검토 ⑥) → PostgREST 따옴표 이스케이프
    q.push(`or=${encodeURIComponent(`(title.ilike."*${lit}*",activity_title.ilike."*${lit}*",body.ilike."*${lit}*")`)}`);
  }
  /* 마감 임박 — 아직 열린 글만 마감이 가까운 차례로(닫힌 내 글이 맨 위에 오지 않게) */
  if (f.order === 'due') q.push(`status=eq.open&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&order=expires_at.asc,id.desc`);
  else q.push('order=id.desc');
  return q.join('&');
}
/* 칩 줄 오른쪽 칸의 그림 단추 — 이름 「찾기·거르기」(켜진 것이 있으면 「찾기·거르기, 켜진 것 2」) */
function tmFilterBtnHtml() {
  const n = tmFilterParts().length;
  return `<button type="button" class="sc-find-btn tm-find-btn" id="tm-find-btn" data-tm="filter" aria-haspopup="dialog" aria-label="찾기·거르기${n ? `, 켜진 것 ${n}` : ''}">${TM_FILTER_SVG}${n ? `<b class="tm-find-n" aria-hidden="true">${n}</b>` : ''}</button>`;
}
/* 칩 줄 밑 — 켜진 것마다 「… ×」(누르면 그것만 푼다) */
function tmFilterActiveHtml() {
  const parts = tmFilterParts();
  if (!parts.length) return '';
  return `<div class="tm-factive" id="tm-factive" role="group" aria-label="켜진 거르기">${parts.map(([k, v, label]) =>
    `<button type="button" class="tm-foff" data-tm="f-off" data-k="${k}" data-v="${esc(v)}" aria-label="${esc(label)} 풀기">${esc(label)}<span aria-hidden="true"> ×</span></button>`).join('')}</div>`;
}
function tmFilterOpen() {
  tmFilterMine();
  const f = tm.filter;
  tmFilterSheet({ q: f.q, roles: f.roles.slice(), modes: (f.modes || []).slice(), school: f.school, order: f.order });
}
function tmFilterSheet(d) {
  const school = tmMySchool();
  scSheet(`
    <h3 class="sheet-title">찾기·거르기</h3>
    <label class="field"><span class="field-label">찾기</span>
      <input type="search" id="tm-fq" maxlength="40" placeholder="제목·공고로 찾기" autocomplete="off" enterkeyhint="search" value="${esc(d.q)}" aria-describedby="tm-fq-hint" />
      <span class="field-hint" id="tm-fq-hint"${tmFindTerm(d.q).length === 1 ? '' : ' hidden'}>두 글자부터 찾아요</span></label>
    <div class="field"><span class="field-label">역할</span>${scMultiChips('tm-froles', TM_ROLES, d.roles, '역할')}</div>
    <div class="field" id="tm-fmode-f"><span class="field-label">진행</span><div class="chip-group" id="tm-fmodes" role="group" aria-label="진행">${TM_FMODES.map(([v, l]) => {
      const on = (d.modes || []).includes(v);
      return `<button type="button" class="chip ${on ? 'active' : ''}" aria-pressed="${on}" data-sc="multi" data-v="${v}">${esc(l)}</button>`;
    }).join('')}</div></div>
    ${school ? `<label class="sc-check"><input type="checkbox" id="tm-fschool"${d.school ? ' checked' : ''} /> 우리 학교 글만</label>` : ''}
    <div class="field"><span class="field-label">차례</span>${scChips('tm-forder', TM_ORDERS, d.order, '차례')}</div>
    <div class="tm-f-acts">
      <button type="button" class="btn-link" data-tm="f-reset">초기화</button>
      <button type="button" class="btn btn-primary btn-lg" data-tm="f-apply">적용</button>
    </div>`, () => tmFilterSheet(tmFilterRead()));
}
/* 시트에 지금 고른 것(적용 전) */
function tmFilterRead() {
  const fs = document.getElementById('tm-fschool');
  return { q: scVal('tm-fq'), roles: tmPickedRoles('tm-froles'), modes: tmPickedRoles('tm-fmodes'), school: !!(fs && fs.checked), order: scPicked('tm-forder') || 'new' };
}
/* 초기화 — 시트의 칸만 처음으로(적용은 「적용」이 한다) · 초점은 찾기 칸 */
function tmFilterReset() {
  const q = document.getElementById('tm-fq');
  if (q) q.value = '';
  const hint = document.getElementById('tm-fq-hint');
  if (hint) hint.hidden = true;
  document.querySelectorAll('#tm-froles .chip, #tm-fmodes .chip').forEach((c) => { c.classList.remove('active'); c.setAttribute('aria-pressed', 'false'); });
  const fs = document.getElementById('tm-fschool');
  if (fs) fs.checked = false;
  document.querySelectorAll('#tm-forder .chip').forEach((c) => { const on = c.dataset.v === 'new'; c.classList.toggle('active', on); c.setAttribute('aria-pressed', String(on)); });
  if (q) q.focus({ preventScroll: true });
  scSay('처음으로 돌렸어요');
}
/* 적용 · 하나 풀기 · 다 풀기 — 목록을 새로 받고 초점은 그림 단추로(시트를 내리면 그 단추가 다시 그려진다) */
function tmFilterSet(next, focusSel) {
  tm.filter = Object.assign({ q: '', roles: [], modes: [], school: false, order: 'new' }, next);
  tm.posts = null; tm.at.posts = 0;
  const sheet = document.getElementById('detail-sheet');
  if (sheet && sheet.classList.contains('show')) closeSheet();
  if (sc.tab !== 'team') return;
  tm.sub = 'posts';
  Promise.resolve(tmRender()).then(() => {
    const el = document.querySelector(focusSel || '#tm-find-btn') || document.getElementById('tm-find-btn');
    if (el) el.focus({ preventScroll: true });
    if (Array.isArray(tm.posts) && !tm.err.posts) scSay(`모집 글 ${tm.posts.length}개`);
  });
}
function tmFilterApply() {
  const d = tmFilterRead();
  tmFilterSet({ q: tmFindTerm(d.q), roles: d.roles, modes: d.modes, school: d.school, order: d.order === 'due' ? 'due' : 'new' });
}
function tmFilterOff(k, v) {
  const f = tm.filter;
  const next = { q: f.q, roles: f.roles.slice(), modes: (f.modes || []).slice(), school: f.school, order: f.order };
  if (k === 'q') next.q = '';
  else if (k === 'role') next.roles = next.roles.filter((r) => r !== v);
  else if (k === 'mode') next.modes = next.modes.filter((m) => m !== v);
  else if (k === 'school') next.school = false;
  else if (k === 'order') next.order = 'new';
  /* 초점 — 남은 「… ×」 가운데 첫째(없으면 그림 단추) */
  tm.filter = next;
  const left = tmFilterParts();
  tmFilterSet(next, left.length ? '#tm-factive .tm-foff' : '#tm-find-btn');
}

/* ---------------- 작은 부품 — 날짜 · 기한 · 공고 · 내 사이 ---------------- */
const TM_DAY_KO = ['일', '월', '화', '수', '목', '금', '토'];
const tmPad = (n) => String(n).padStart(2, '0');
/* 「12.09(화)」 · 시각을 붙이면 「12.09(화) 14:20」 · noDay 면 요일 없이 「12.09 14:20」 */
function tmDate(t, clock, noDay) {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}.${tmPad(d.getDate())}${noDay ? '' : `(${TM_DAY_KO[d.getDay()]})`}${clock ? ` ${tmPad(d.getHours())}:${tmPad(d.getMinutes())}` : ''}`;
}
/* 답 기한(RC-04) — 24시간 넘게 남으면 「12.09(화) 14:20까지」 · 하루 안이면 「22시간 남음」 · 한 시간 안이면 「40분 남음」(soon — 빨간 글자 · 글자도 바뀐다) · 지났으면 「기한 지남」.
   answer — 받은 쪽(답할 사람)의 말: 「22시간 안에 답」 · 「12.09(화) 14:20까지 답」 · short — 요일 없이(「12.09 14:20까지」 — 모집 글 화면 막대의 단추 글자 · RC-01 의 꼴 ·
   🔴 요일을 붙이면 320px 에서 「거두기」 + 단추가 막대를 넘쳐 단추가 오른쪽 여백 밖으로 밀렸다 — R5 검토) */
function tmDue(iso, answer, short) {
  const t = Date.parse(iso);
  if (!(t > 0)) return null;
  const left = t - Date.now();
  if (left <= 0) return { text: '기한 지남', soon: true, past: true };
  if (left <= 86400000) {
    const n = left <= 3600000 ? `${Math.max(1, Math.floor(left / 60000))}분` : `${Math.floor(left / 3600000)}시간`;
    return { text: answer ? `${n} 안에 답` : `${n} 남음`, soon: true, past: false };
  }
  return { text: `${tmDate(t, true, short)}까지${answer ? ' 답' : ''}`, soon: false, past: false };
}
function tmDueHtml(iso, answer) {
  const d = tmDue(iso, answer);
  return d ? `<span class="tm-due${d.soon ? ' urgent' : ''}">${esc(d.text)}</span>` : '';
}
/* 받은 대기 신청이 아직 답할 수 있나 — 기한이 지난 것은 서버가 곧 만료로 적는다(답하면 -1) */
function tmLive(o) { return !!(o && o.status === 'waiting' && !(Date.parse(o.expires_at) <= Date.now())); }
/* 모집 글이 열려 있나 — 열린 글이라도 기한이 지났으면 닫힌 것(서버가 10분마다 닫는다) */
function tmOpen(p) { return !!(p && p.status === 'open' && !(Date.parse(p.expires_at) <= Date.now())); }
/* 모집 마감 D-day — 앱의 dday() 를 그대로(마감 날짜로) · 닫힌 글은 null */
function tmPostDday(p) {
  if (!tmOpen(p) || typeof dday !== 'function') return null;
  const d = new Date(Date.parse(p.expires_at));
  return dday(`${d.getFullYear()}-${tmPad(d.getMonth() + 1)}-${tmPad(d.getDate())}`);
}
/* 붙은 공고 — 활동 피드에서 번호(없으면 주소)로 찾는다(모집 글의 activity_id 는 n.id || n.url — tmAttach · socialSheetAttach 와 같은 규칙 · RC-08) */
function tmActivityOf(aid) {
  const key = String(aid || '');
  if (!key) return null;
  const items = (typeof liveActivities !== 'undefined' && liveActivities && liveActivities.items) || [];
  return items.find((x) => x && (String(x.id || '') === key || x.url === key)) || null;
}
function tmActName(n) {
  const t = typeof activityTitle === 'function' ? activityTitle(n) : String((n && n.title) || '');
  return typeof splitTitleWho === 'function' ? splitTitleWho(t).title : t;
}
/* 모집 글에 붙은 공고 한 줄 — 앱 자료에서 찾았으면 그 이름(ok · 화면에서는 단추) · 못 찾았으면 글쓴이가 적은 이름만 흐리게(앞말 없음 · 누르지 않는다) ·
   그 이름도 없으면 null. 🔴 「지난 공고」처럼 까닭을 단정하지 않는다(R4 검토와 같은 약속 — 다른 학교 공고 · 활동 목록 기간일 수 있다) */
function tmRefLabel(p) {
  if (!p || !p.activity_id) return null;
  const n = tmActivityOf(p.activity_id);
  if (n) return { ok: true, text: tmActName(n), act: n };
  const t = String(p.activity_title || '').trim();
  return t ? { ok: false, text: t } : null;
}
/* 그 글과 나 사이 — 가장 최근 신청 하나로(내 글이면 mine). 신청 목록(tm.offers)이 있으면 그것으로 가른다(받은 영입 제안 ≠ 내 지원) · 없으면 창의 my_offer 로 */
function tmRel(p) {
  if (!p) return { state: null, offer: null };
  if (p.mine) return { state: 'mine', offer: null };
  const mine = (tm.offers || []).filter((o) => o && o.post_id === p.id).sort((a, b) => b.id - a.id);
  if (mine.length) {
    const o = mine[0];
    /* (R10 검토 · RC-13) 받아들여진 뒤 팀에서 나간 신청(left_at)은 합류가 아니다 — 「팀 방 열기」를 두면 나간 방을 연다 · 서버도 같은 글에 다시 내지 못한다(offer_exists) */
    if (p.room_id || (o.status === 'accepted' && !o.left_at)) return { state: 'joined', offer: o };
    if (o.status === 'accepted') return { state: 'left', offer: o };
    if (o.status === 'waiting') return { state: o.incoming ? 'scouted' : 'waiting', offer: o };
    /* 🔴 거절된 지원 — 같은 글에 다시 못 낸다(D23 · 서버 declined_before). 영입 제안을 내가 거절한 것은 막지 않는다 */
    const dec = mine.find((x) => x.status === 'declined' && x.kind === 'apply' && !x.incoming);
    return dec ? { state: 'declined', offer: dec } : { state: null, offer: o };
  }
  /* 신청 목록에 그 글이 없다(아직 못 받았거나 60건 밖) — 창의 my_offer 로(받은 영입 제안과 내 지원을 못 가른다) ·
     받아들여졌는데 팀 방이 없으면 나간 것(받으면 서버가 늘 팀 방에 넣는다 — 방 번호는 같은 창 줄의 in_room) */
  if (p.room_id) return { state: 'joined', offer: null };
  const s = p.my_offer;
  return { state: s === 'waiting' ? 'waiting' : s === 'accepted' ? 'left' : s === 'declined' ? 'declined' : null, offer: null };
}
/* 끝난 신청의 낱말(RC-04) — 「거절됨 · 일정이 안 맞아요」 · 「답 없음 · 토큰 3 돌려받음」 · 「글이 마감됨 · 무료 1번 돌려받음」 · 받은 쪽은 「받음」 · 「거절함 · …」 · 「기한 지남」 …
   (재설계 R11) 돌아온 몫의 낱말은 지갑 내역과 같은 「돌려받음」(SC_HOLD_STATE — 같은 맡김이 두 화면에서 한 낱말 · 사양 RC-04 의 「돌아옴」과 W03 의 「돌려받음」이 갈렸다) */
/* 한국 ISO 주(「2026-52」) — 서버 social_week_key(0014 · 재설계 R10 · W12 — to_char(now() at time zone 'Asia/Seoul', 'IYYY-IW'))와 같은 주 열쇠.
   한국 시각(UTC+9 · 서머타임 없음)으로 옮긴 뒤 UTC 칸으로 센다 — 월요일 0시(KST)에 주가 바뀐다(전에는 UTC 라 월요일 0~9시에 서버와 엇갈렸다) */
function tmIsoWeek(t) {
  const d0 = new Date(t);
  if (isNaN(d0.getTime())) return '';
  const d = new Date(d0.getTime() + 9 * 3600000);
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));   // 그 주 목요일
  const y = x.getUTCFullYear();
  return `${y}-${Math.ceil(((x.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)}`;
}
function tmOfferWord(o) {
  if (!o || o.status === 'waiting') return '';
  const side = o.incoming ? TM_OFFER_LABEL.in : TM_OFFER_LABEL.out;
  const key = o.status === 'accepted' && o.left_at ? 'left' : o.status === 'cancelled' ? (side[o.ended_by] ? o.ended_by : 'cancelled') : o.status;   // (R10 검토) 나간 팀원 「팀에서 나감」
  const parts = [side[key] || ''];
  if (o.status === 'declined' && o.reason && o.reason !== 'none' && TM_REASONS[o.reason]) parts.push(TM_REASONS[o.reason]);
  /* 보낸 쪽 — 맡긴 것이 돌아왔으면 그 몫(쓰인 것 · 받은 쪽에는 상대의 지갑 사정을 말하지 않는다 — 창이 주지 않는다) */
  const back = !o.incoming && (o.status === 'expired' || o.status === 'cancelled' || o.status === 'declined');
  if (back && o.status !== 'declined') {
    /* 무료 횟수는 맡긴 주(서버 주 열쇠 — 한국 ISO 주 · 0014 W12)에 끝나야 돌아온다(ticket_settle) — 이번 주에 보낸 신청만 「무료 1번 돌려받음」(지난 주 것은 말하지 않는다) */
    if (o.held_free) { if (tmIsoWeek(o.created_at) && tmIsoWeek(o.created_at) === tmIsoWeek(Date.now())) parts.push('무료 1번 돌려받음'); }
    else if (Number(o.held_tokens)) parts.push(`토큰 ${Number(o.held_tokens)} 돌려받음`);
    else if (key === 'cancelled') parts.push('맡긴 것 없음');
  }
  return parts.filter(Boolean).join(' · ');
}

/* ---------------- (재설계 R10) 역할마다 자리 · 진행 · 믿을 만한가 — 목록 줄과 모집 글 화면이 같이 쓴다 ----------------
   자리(RC-09) — 창 seats 의 줄마다 「디자인 0/1」(들어온 수 굵게) · 다 찬 역할은 회색 「개발 다 참」 · 낭독기 「디자인 한 자리 중 0명」 · 옛 글(seats 빈 배열)은 총원만.
   진행(RC-10) — 목록 줄 칩 하나(「온라인」 또는 지역 「신촌」) · 화면 이름표 「온·오프 · 신촌」.
   믿을 만한가(RC-14) — 글쓴이 줄 밑 칩 셋까지(「같은 학교」 · 「합격 인증 2」 · 「평균 응답 3시간」 — 서버가 답한 지원 3건부터 준다) ·
   남이 볼 때 「지원 6 · 5명 확인」(🔴 서버가 3건부터만 준다 — D24 · 작은 수는 사람을 가리킨다) · 목록 줄엔 「같은 학교」만 */
function tmSeats(p) { return Array.isArray(p && p.seats) ? p.seats.filter((x) => x && x.role) : []; }
function tmSeatFull(x) { return (Number(x.joined) || 0) >= (Number(x.need) || 0); }
function tmSeatText(x) { return tmSeatFull(x) ? `${x.role} 다 참` : `${x.role} ${Number(x.joined) || 0}/${Number(x.need) || 0}`; }
function tmSeatTag(x) {
  const n = Number(x.need) || 0, j = Number(x.joined) || 0;
  if (tmSeatFull(x)) return `<span class="sc-tag tm-seat full">${esc(x.role)} 다 참</span>`;
  return `<span class="sc-tag tm-seat"><span aria-hidden="true">${esc(x.role)} <b>${j}</b>/${n}</span><span class="sr-only">${esc(x.role)} ${TM_NUM_KO[n] || n} 자리 중 ${j}명</span></span>`;
}
function tmModeChip(p) {
  const a = String((p && p.area) || '').trim();
  return p && p.mode === 'online' ? '온라인' : p && p.mode === 'offline' ? (a || '오프라인') : p && p.mode === 'both' ? (a || '온·오프') : '';
}
function tmModeText(p) {
  const a = String((p && p.area) || '').trim();
  const m = p && p.mode === 'online' ? '온라인' : p && p.mode === 'offline' ? '오프라인' : p && p.mode === 'both' ? '온·오프' : '';
  return m && a && p.mode !== 'online' ? `${m} · ${a}` : m;
}
function tmSameSchool(p) { return !!(p && !p.mine && p.school && p.school === tmMySchool()); }
function tmTrustHtml(p) {
  const chips = [tmSameSchool(p) ? '<span class="sc-tag best">같은 학교</span>' : '', Number(p.author_wins) ? `<span class="sc-tag ok">합격 인증 ${Number(p.author_wins)}</span>` : '',
    p.reply_hours != null && Number(p.reply_hours) > 0 ? `<span class="sc-tag">평균 응답 ${Number(p.reply_hours)}시간</span>` : ''].filter(Boolean);
  return chips.length ? `<p class="tm-trust">${chips.join('')}</p>` : '';
}
/* 「지원 6 · 5명 확인」 — 남이 볼 때만(서버가 3건 아래면 비워 준다) */
function tmApplyNHtml(p) {
  if (!p || p.mine || p.apply_n == null || !(Number(p.apply_n) > 0)) return '';
  return `<p class="tm-apply-n">지원 ${scN(p.apply_n)} · ${scN(p.seen_n)}명 확인</p>`;
}
/* (RC-14) 팀장이 지원자 묶음을 열었다 — 받은 지원을 「봤다」로(서버는 받은 사람만 · 처음 한 번만 적는다) · 못 보냈으면 다음에 다시 */
function tmSeenMark(pid) {
  const ids = (tm.offers || []).filter((o) => o && Number(o.post_id) === Number(pid) && o.kind === 'apply' && o.incoming && !tm.seenSent.has(Number(o.id))).map((o) => Number(o.id));
  if (!ids.length) return;
  ids.forEach((i) => tm.seenSent.add(i));
  scRpc('team_offer_seen', { p_ids: ids }).then((r) => { if (!r.ok) ids.forEach((i) => tm.seenSent.delete(i)); });
}

/* ---------------- 목록 한 줄 (RC-02 · S3 피드 줄) ----------------
   줄 = 단추 하나(→ 모집 글 화면 · 누르면 제목 글자색만) · 위→아래: 첫 줄(모집 「D-5」(7일 안 빨강) / 「마감」 + 공고 이름 1줄 + 오른쪽 내 상태 칩) →
   제목(2줄까지) → 역할 칩(「2명 찾는 중」 + 역할) → 「나래 · 한국대학교 · 50분 전」 · 오른쪽 값 꼬리표(티켓 반쪽 — 낭독기에는 한 문장).
   🔴 줄 안에 다른 단추가 없다 — 지원하기·신고·차단·팀 방은 모집 글 화면(아래 행동 막대 · ⋮)으로. 본문 미리보기도 화면으로.
   o.noRef — 공고 모아 보기(그 공고 하나의 글만)에서는 줄마다 같은 공고 이름을 되풀이하지 않는다 */
function tmStateTag(p) {
  const r = tmRel(p);
  if (r.state === 'mine') return `<span class="sc-tag ok tm-state">내 글${Number(p.waiting) ? ` · 지원 <b class="tm-n">${Number(p.waiting)}</b>` : ''}</span>`;
  if (r.state === 'joined') return '<span class="sc-tag ok tm-state">팀 합류</span>';
  if (r.state === 'waiting') return '<span class="sc-tag best tm-state">지원함</span>';
  if (r.state === 'scouted') return '<span class="sc-tag best tm-state">영입 제안</span>';
  if (r.state === 'declined') return '<span class="sc-tag tm-state">거절됨</span>';
  if (r.state === 'left') return '<span class="sc-tag tm-state">나간 팀</span>';   // (R10 검토 · RC-13) 팀에서 나간 글 — 「팀 합류」가 아니다
  return '';
}
function tmPostHtml(p, o) {
  const opts = o || {};
  const open = tmOpen(p);
  const d = tmPostDday(p);
  const left = Math.max(0, (Number(p.need) || 0) - (Number(p.joined) || 0));
  const ref = opts.noRef ? null : tmRefLabel(p);
  /* 「n명 찾는 중」은 열린 글에만 — 다 차면 서버가 글을 닫고 첫 줄 「마감」이 같은 말을 한다(일찍 마감한 글에 「n명 찾는 중」이 함께 뜨던 어긋남도 없앤다) */
  const seats = tmSeats(p), mode = tmModeChip(p);
  const roles = `${seats.length ? seats.map(tmSeatTag).join('')
    : `${open && left ? `<span class="sc-tag need">${left}명 찾는 중</span>` : ''}${(p.roles || []).map((r) => `<span class="sc-tag">${esc(r)}</span>`).join('')}`}${mode ? `<span class="sc-tag tm-mode">${esc(mode)}</span>` : ''}${tmSameSchool(p) ? '<span class="sc-tag best">같은 학교</span>' : ''}`;
  return `
    <button type="button" class="sc-post sc-ticket tm-row" data-tm="open" data-id="${Number(p.id)}">
      <span class="sc-ticket-main">
        <span class="tm-row-top">${open ? (d && d.label ? `<span class="tm-due${d.cls === 'urgent' ? ' urgent' : ''}">${esc(d.label)}</span>` : '') : '<span class="sc-tag">마감</span>'}${ref ? `<span class="sc-row-ctx">${esc(ref.text)}</span>` : ''}${tmStateTag(p)}</span>
        <span class="sc-post-title">${esc(p.title)}</span>
        ${roles ? `<span class="tm-row-roles">${roles}</span>` : ''}
        <span class="sc-post-meta">${[esc(p.nickname), esc(p.school), esc(scWhen(p.created_at))].filter(Boolean).join(' · ')}</span>
      </span>
      ${scStub('지원 값', p.price)}
    </button>`;
}
/* 모집 글의 ⋮ 메뉴(남의 글) — 신고 · 이 사람 차단(빨강 · 두 번) */
function tmPostMenu(id) {
  const n = Number(id);
  scMenu([{ label: '신고', attrs: `data-sc="report" data-type="team_post" data-id="${n}"` }, { label: '이 사람 차단', attrs: `data-sc="block" data-type="team_post" data-id="${n}"`, danger: true }]);
}
/* 목록의 그 줄만 새 값으로(RC-01 · R2 검토가 넘긴 것 — 「내 모집」·모집 글 화면에서 답하거나 지원한 뒤 그 밑 팀 모집 탭의 줄이 낡았다).
   🔴 줄 단추는 그대로 두고 **속만** 바꾼다 — 갈아 끼우면 그 글을 연 단추가 사라져 ‹ 로 돌아왔을 때 초점이 문서 맨 앞으로 떨어진다(cmPatchRow 와 같은 약속) */
function tmPatchRow(p) {
  if (!p) return;
  const keys = ['title', 'roles', 'need', 'joined', 'same_school', 'price', 'status', 'expires_at', 'my_offer', 'room_id', 'waiting', 'mode', 'area', 'seats', 'author_wins', 'reply_hours', 'apply_n', 'seen_n', 'activity_id', 'activity_title'];
  const patch = (arr) => {
    if (!Array.isArray(arr)) return null;
    const i = arr.findIndex((x) => x && x.id === p.id);
    if (i < 0) return null;
    arr[i] = Object.assign({}, arr[i], ...keys.filter((k) => k in p).map((k) => ({ [k]: p[k] })));
    return arr[i];
  };
  const swap = (sel, row, noRef) => {
    const el = row && document.querySelector(sel);
    if (!el) return;
    const t = document.createElement('template');
    t.innerHTML = tmPostHtml(row, { noRef }).trim();
    if (t.content.firstElementChild) el.innerHTML = t.content.firstElementChild.innerHTML;
  };
  swap(`#tm-body .sc-post[data-id="${Number(p.id)}"]`, patch(tm.posts), false);
  swap(`#cref-tm-list .sc-post[data-id="${Number(p.id)}"]`, patch(tm.ref.posts), true);
  patch(tm.mine.posts);
}

/* 답할 것 — 받은 지원·영입 제안 중 아직 답할 수 있는 것(칩 줄 오른쪽 「내 모집 n」의 n · S2) */
function tmToAnswer() { return (tm.offers || []).filter((o) => o && o.incoming && tmLive(o)).length; }
function tmRender(pane) {
  const box = pane || $('#sc-pane');
  if (!box) return;
  if (tm.sub !== 'posts' && tm.sub !== 'cards') tm.sub = 'posts';
  /* 칩 = 보기만(모집 글 · 팀 구해요) · 오른쪽 칸 「내 모집 n ›」 = 받은·보낸 신청(내 것) → #screen-cmine(S2 · 2026-12-22 재설계 R2 — 전에는 셋째 칩이었다) */
  const chips = [['posts', '모집 글'], ['cards', '팀 구해요']].map(([k, l]) =>
    `<button type="button" class="chip ${tm.sub === k ? 'active' : ''}" aria-pressed="${tm.sub === k}" data-tm="sub" data-v="${k}">${esc(l)}</button>`).join('');
  /* (RC-11 · 재설계 R9a) 모집 글 보기면 오른쪽 칸 앞에 「찾기·거르기」 그림 · 켜진 거르기는 칩 줄 밑에 「… ×」 */
  tmFilterMine();
  const posts = tm.sub === 'posts';
  box.innerHTML = `
    ${scChipRow('tm-subs', chips, `${posts ? tmFilterBtnHtml() : ''}${scSlotBtn('data-tm="mine" id="tm-mine-btn"', '내 모집', tmToAnswer())}`)}
    ${posts ? tmFilterActiveHtml() : ''}
    <div id="tm-body">${scSkel(3)}</div>`;
  if (tm.offers === null && tm.sub === 'cards') tmLoadOffers().then(() => { if (sc.tab === 'team') tmSlotCount(); });   // 모집 글 보기는 목록과 함께 받는다(tmDrawPosts)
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
/* 모집 글 목록 — 30초 안의 사본이 있으면 그대로(탭을 오갈 때 · S2) · 쓰기는 가운데 알약(S7) ·
   비었으면 「아직 모집 글이 없어요」 + 다른 길 「대외활동 보기」(S9 — 쓰기 알약과 같은 일은 되풀이하지 않는다).
   신청 목록(tm.offers)도 함께 받는다 — 줄의 내 상태 칩(지원함 · 영입 제안 · 거절됨)이 그것으로 갈린다(RC-02) */
async function tmDrawPosts() {
  const fresh = Array.isArray(tm.posts) && !tm.err.posts && scFresh(tm.at.posts);
  const [posts] = await Promise.all([fresh ? tm.posts : tmLoadPosts(), tm.offers === null ? tmLoadOffers() : null]);
  tmSlotCount();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'posts') return;
  el.innerHTML = tm.err.posts ? scLoadFail(tm.err.posts) : posts.length ? `<div role="list">${posts.map((p) => `<div role="listitem">${tmPostHtml(p)}</div>`).join('')}</div>`
    : tmFilterParts().length ? scEmpty('맞는 글이 없어요', { label: '거르기 풀기', attrs: 'data-tm="f-clear"' })   // (RC-11) 거른 결과가 비었다 — 없는 것과 다르다
    : scEmpty('아직 모집 글이 없어요', { label: '대외활동 보기', attrs: 'data-sc="go-screen" data-v="activities"' });
  if (tm.flash) { const it = el.querySelector(`.sc-post[data-id="${Number(tm.flash)}"]`); if (it) { appScrollTo(0); scFlash(it); tm.flash = null; } }
}
/* 「팀 구해요」 카드 목록(RC-15 · 재설계 R9a) — 머리 한 줄 「내 카드 · 제안 받는 중 ›」(제안을 끄면 「제안 안 받음」 · 카드가 없으면 없음 — 만들기는 가운데 알약 「내 카드」) ·
   역할 칩 거르기(받은 카드에 있는 역할만 · 이 기기 메모리) · 카드 줄 = 단추 하나(닉네임 · 합격 인증 · 「학교 · 학과」 · 역할 칩 · 소개 한 줄 · 오른쪽 값 꼬리표) →
   카드 상세 시트(소개 전문 · 쓸 줄 아는 것 · 합격 공고 · 아래 고정 「영입 제안」). 🔴 줄 안에 다른 단추가 없다(전에는 줄마다 같은 이름의 「영입 제안」이 있었다 · RC-17).
   ⚠️ 「찾는 공고」(카드를 공고에 걸기) · 공고 시트 「팀 찾는 사람 n」 · 「평균 응답」은 서버 칸(team_cards.activity_ids · team_card_counts_v · reply_hours — R10) 뒤에 ·
   비었으면 다른 길 「모집 글 보기」 */
function tmCardRowHtml(c) {
  return `<button type="button" class="sc-post sc-ticket tm-card-row" data-tm="card" data-id="${Number(c.id)}">
      <span class="sc-ticket-main">
        <span class="sc-post-title tm-card-name">${esc(c.nickname)}${c.wins ? `<span class="sc-tag ok">합격 인증 ${Number(c.wins)}</span>` : ''}</span>
        ${c.school || c.dept ? `<span class="sc-post-meta">${[c.school, c.dept].filter(Boolean).map((x) => esc(x)).join(' · ')}</span>` : ''}
        ${(c.roles || []).length ? `<span class="tm-row-roles">${c.roles.map((r) => `<span class="sc-tag">${esc(r)}</span>`).join('')}</span>` : ''}
        ${c.intro ? `<span class="tm-card-intro">${esc(c.intro)}</span>` : ''}
      </span>
      ${scStub('제안 값', c.price)}
    </button>`;
}
async function tmDrawCards() {
  tmFilterMine();
  const cards = Array.isArray(tm.cards) && !tm.err.cards && scFresh(tm.at.cards) ? tm.cards : await tmLoadCards();
  const el = document.getElementById('tm-body');
  if (!el || sc.tab !== 'team' || tm.sub !== 'cards') return;
  if (tm.err.cards) { el.innerHTML = scLoadFail(tm.err.cards); return; }
  const mine = cards.find((c) => c && c.mine) || null, others = cards.filter((c) => c && !c.mine);
  const roles = TM_ROLES.filter((r) => others.some((c) => (c.roles || []).includes(r)));
  if (tm.cardRole && !roles.includes(tm.cardRole)) tm.cardRole = '';
  const shown = tm.cardRole ? others.filter((c) => (c.roles || []).includes(tm.cardRole)) : others;
  const head = mine ? `<button type="button" class="sc-row sc-row-go tm-mycard" data-tm="card-edit"><span class="sc-row-main"><b>내 카드</b><small>${mine.open ? '제안 받는 중' : '제안 안 받음'}</small></span><span class="sc-go" aria-hidden="true">›</span></button>` : '';
  const chips = roles.length > 1 ? `<div class="chip-group sc-scroll tm-crole" id="tm-crole" role="group" aria-label="역할로 거르기">${[['', '전체'], ...roles.map((r) => [r, r])].map(([v, l]) =>
    `<button type="button" class="chip${tm.cardRole === v ? ' active' : ''}" aria-pressed="${tm.cardRole === v}" data-tm="crole" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>` : '';
  el.innerHTML = `${head}${chips}${shown.length ? `<div role="list" id="tm-cards">${shown.map((c) => `<div role="listitem">${tmCardRowHtml(c)}</div>`).join('')}</div>`
    : others.length ? scEmpty('맞는 카드가 없어요', { label: '전체 보기', attrs: 'data-tm="crole" data-v=""' })
    : scEmpty('아직 열어 둔 카드가 없어요', { label: '모집 글 보기', attrs: 'data-tm="sub" data-v="posts"' })}`;
}
/* 역할 칩 — 그 자리에서 다시 그린다(받아 둔 카드 안에서 · 초점은 누른 칩) */
function tmCardRole(v) {
  tm.cardRole = String(v || '');
  const was = document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-tm="crole"]') ? `#tm-crole [data-v="${CSS.escape(tm.cardRole)}"]` : '';
  tmDrawCards().then(() => {
    const el = was ? document.querySelector(was) : null;
    if (el) el.focus({ preventScroll: true });
    scSay(`카드 ${document.querySelectorAll('#tm-cards .tm-card-row').length}개`);
  });
}
/* 카드 상세 시트(RC-15 ③) — 소개 전문 · 쓸 줄 아는 것 · 합격 공고 · 제안 값 · 아래 고정 「영입 제안」(→ 제안 시트로 갈아 끼운다 · 「돌아가기」 없이 내리면 목록 그대로) */
function tmCardOf(id) { return (tm.cards || []).find((c) => c && Number(c.id) === Number(id)) || null; }
function tmCardOpen(id) {
  const c = tmCardOf(id);
  if (!c) return;
  /* (R10 · RC-15 ③ · RC-14) 찾는 공고(지금 목록에 있는 것만 이름으로) · 평균 응답(받은 영입 제안 3건부터 — 서버가 준다) */
  const wants = (c.activity_ids || []).map((id) => tmActivityOf(id)).filter(Boolean).map((n) => esc(tmActName(n)));
  const kv = [c.skills ? ['쓸 줄 아는 것', esc(c.skills)] : null, (c.win_titles || []).length ? ['합격 공고', c.win_titles.map((t) => esc(t)).join('<br>')] : null,
    wants.length ? ['찾는 공고', wants.join('<br>')] : null,
    ['제안 값', Number(c.price) ? `토큰 ${Number(c.price)}` : '없음']].filter(Boolean);
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">${esc(c.nickname)}</h3>${c.wins ? `<span class="sc-tag ok">합격 인증 ${Number(c.wins)}</span>` : ''}${c.reply_hours != null && Number(c.reply_hours) > 0 ? `<span class="sc-tag">평균 응답 ${Number(c.reply_hours)}시간</span>` : ''}</div>
    ${c.school || c.dept ? `<p class="sc-post-meta">${[c.school, c.dept].filter(Boolean).map((x) => esc(x)).join(' · ')}</p>` : ''}
    ${(c.roles || []).length ? `<p class="sc-roles">${c.roles.map((r) => `<span class="sc-tag">${esc(r)}</span>`).join('')}</p>` : ''}
    ${c.intro ? `<p class="sc-body tm-card-full">${esc(c.intro)}</p>` : ''}
    <dl class="tm-kv">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="tm-card-foot"><button type="button" class="btn btn-primary btn-lg" data-tm="scout" data-card="${Number(c.id)}">영입 제안</button></div>`, () => tmCardOpen(id));
}

/* ---------------- 모집 글 화면 (#screen-cteam · RC-01 · S6) ----------------
   여는 곳은 이 함수 하나 — 목록 줄 · 공고 시트의 「팀원 모집」 줄 · 공고 모아 보기 · 「내 모집」 · (대화 단계) 방의 원래 글 띠 · (지갑 단계) 맡긴 토큰 줄.
   ‹ · 오른쪽으로 쓸기는 **온 곳**으로(scNavBack — 공고 시트에서 열었으면 그 시트가 보던 자리로 다시 뜬다).
   머리 = 「팀 모집」 + 둘째 줄 붙은 공고 이름 · 오른쪽 ⋮(남의 글 — 신고 · 이 사람 차단) / 몸 = 상태 칩 「모집 중」·「모집 D-5」 → 공고 줄(앱 자료 이름 · 마감 D-day →
   그 공고 시트) → 제목 → 「나래 · 한국대학교 · 50분 전」 → 이름표-값 목록(찾는 역할 · 모집 마감 · 대상 · 지원 값) → 본문 전체 → (내 글) 「지원자 n」 묶음 /
   아래 행동 막대 하나(지원자 = 값 + 「지원하기」 · 지원함 · 팀 합류 · 거절됨 · 마감 · 학교 확인 전 / 내 글 = 「마감」 + 「지원자 n」).
   뼈대는 몸만(머리·막대는 바로) · 못 받으면 까닭 + 다시 불러오기 · 볼 수 없으면 「볼 수 없는 글이에요」 + 「목록으로」(S9) */
function tmOpenPost(id, from) {
  const pid = Number(id);
  if (!pid) return;
  scNav('cteam', { key: 'team:' + pid, draw: (o) => tmShowPost(pid, o), from });
}
function tmPostLive(pid) { return !!(tm.post && tm.post.id === pid && typeof currentScreen !== 'undefined' && currentScreen === 'cteam'); }
function tmKnownPost(pid) {
  return [tm.post, ...(tm.posts || []), ...(tm.ref.posts || []), ...(tm.mine.posts || [])].find((x) => x && x.id === pid) || null;
}
async function tmFetchPost(pid) {
  const res = await scList('team_posts_v', `id=eq.${Number(pid)}&select=${TM_POST_COLS},body`);
  if (!res.ok) return { err: res };
  const p = Array.isArray(res.json) ? res.json[0] : null;
  return p ? { p } : { err: null };
}
async function tmShowPost(pid, o) {
  const opts = o || {};
  const seq = tm.postSeq = (tm.postSeq || 0) + 1;
  const known = tmKnownPost(pid);
  const body = document.getElementById('cteam-body'), foot = document.getElementById('cteam-foot'), acts = document.getElementById('cteam-acts');
  if (!opts.quiet) {
    scPageHead('cteam', '팀 모집', known ? ((tmRefLabel(known) || {}).text || '') : '');
    if (acts) acts.innerHTML = '';   // ⋮ 는 글을 받은 뒤에(내 글인지 알아야 메뉴가 정해진다)
    if (body) body.innerHTML = scSkel(4);
    /* 막대도 바로(S6 「뼈대는 몸만」) — 목록에서 연 글이면 그 줄로 · 모르면 같은 높이의 빈 막대 */
    if (foot) { foot.hidden = false; foot.innerHTML = known ? tmActbarHtml(known) : '<div class="sc-actbar" aria-hidden="true"></div>'; }
  }
  /* 신청 목록(지원함 · 지원자 묶음)과 내 확인 상태(막대 — 학교 확인 전이면 「학교 확인하고 지원」)도 함께 — 공고 시트에서 바로 열면 아직 안 받았다 */
  const [d] = await Promise.all([tmFetchPost(pid), tmLoadOffers({ quiet: true }), sc.meLoaded ? null : scLoadMe()]);
  if (tm.postSeq !== seq || typeof currentScreen === 'undefined' || currentScreen !== 'cteam') return;   // 그새 나갔거나 다른 글을 열었다
  if (!d.p) {
    tm.post = null;
    if (acts) acts.innerHTML = '';
    if (foot) { foot.hidden = true; foot.innerHTML = ''; }
    /* 못 받은 것과 볼 수 없는 것은 다른 얼굴이다(13-1) — 까닭 + 다시 불러오기 / 「볼 수 없는 글이에요」 + 목록으로(지워짐 · 내려감 · 차단 · 닫힌 남의 글) */
    if (body) body.innerHTML = d.err ? scLoadFail(d.err)
      : '<div class="empty" role="status">볼 수 없는 글이에요<button type="button" class="btn btn-outline btn-empty" data-sc="nav-back">목록으로</button></div>';
    return;
  }
  tm.post = d.p;
  tmDrawPost();
  tmPatchRow(d.p);   // 목록의 그 줄도 새 값으로 — 돌아가면 목록을 다시 받지 않으니까
  if (opts.scroll != null) appScrollTo(opts.scroll);
}
/* 이름표-값 목록(RC-01 ⑤ · 구분선은 이 목록 안에만) — 찾는 역할 · 모집 마감 · 대상(우리 학교만일 때) · 지원 값 */
function tmKvHtml(p) {
  const open = tmOpen(p);
  const left = Math.max(0, (Number(p.need) || 0) - (Number(p.joined) || 0));
  const seats = tmSeats(p);
  const roles = seats.length ? seats.map((x) => esc(tmSeatText(x))).join(' · ')
    : [...(p.roles || []).map((r) => esc(r)), open && left ? `${left}명 더` : ''].filter(Boolean).join(' · ');
  const mode = tmModeText(p);
  const rows = [roles ? ['찾는 역할', roles] : null, mode ? ['진행', esc(mode)] : null, Date.parse(p.expires_at) > 0 ? ['모집 마감', esc(tmDate(Date.parse(p.expires_at)))] : null,
    p.same_school ? ['대상', '우리 학교만'] : null, ['지원 값', Number(p.price) ? `토큰 ${Number(p.price)}` : '없음']].filter(Boolean);
  return `<dl class="tm-kv">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
function tmDrawPost() {
  const p = tm.post;
  if (!p || !tmPostLive(p.id)) return;
  const body = document.getElementById('cteam-body'), foot = document.getElementById('cteam-foot'), acts = document.getElementById('cteam-acts');
  if (!body || !foot) return;
  const open = tmOpen(p);
  const d = tmPostDday(p);
  const ref = tmRefLabel(p);
  const actD = ref && ref.ok && ref.act.deadline && typeof dday === 'function' ? dday(ref.act.deadline) : null;
  scPageHead('cteam', '팀 모집', ref ? ref.text : '');
  /* 내 글(열림 · 마감)은 ⋮ 에 「고치기」 · 「마감」/「다시 열기」(RC-13) · 신고로 내려간 내 글은 고칠 것이 없다 */
  if (acts) acts.innerHTML = p.mine ? (p.status === 'open' || p.status === 'closed' ? scMoreBtn(`data-tm="my-menu" data-id="${Number(p.id)}"`, '내 모집 글 더 보기') : '')
    : scMoreBtn(`data-tm="post-menu" data-id="${Number(p.id)}"`, '모집 글 더 보기');
  body.innerHTML = `
    <p class="tm-head-line">${open ? '<span class="sc-tag best">모집 중</span>' : '<span class="sc-tag">마감</span>'}${d && d.label ? `<span class="tm-due${d.cls === 'urgent' ? ' urgent' : ''}">모집 ${esc(d.label)}</span>` : ''}</p>
    ${ref ? (ref.ok ? `<button type="button" class="sc-ref-btn" data-tm="act-open" data-url="${esc(ref.act.url)}">${esc(ref.text)}${actD && actD.label ? ` · 마감 ${esc(actD.label)}` : ''}<span aria-hidden="true"> ›</span></button>`
      : `<p class="sc-post-ref off">${esc(ref.text)}</p>`) : ''}
    <h3 class="sc-page-title">${esc(p.title)}</h3>
    <p class="sc-post-meta">${[esc(p.nickname), esc(p.school), esc(scWhen(p.created_at))].filter(Boolean).join(' · ')}</p>
    ${tmTrustHtml(p)}
    ${tmKvHtml(p)}
    <p class="sc-body">${esc(p.body || '')}</p>
    ${tmApplyNHtml(p)}
    ${p.mine ? tmAppsHtml(p) : ''}`;
  foot.hidden = false;
  foot.innerHTML = tmActbarHtml(p);
  if (p.mine) tmSeenMark(p.id);   // (RC-14) 팀장이 지원자 묶음을 봤다
}
/* 내 모집 글 ⋮ 메뉴(RC-13) — 고치기 · (열림) 마감(빨강 · 두 번) / (마감 · 빈자리) 다시 열기 */
function tmMyMenu(id) {
  const p = tmKnownPost(Number(id));
  if (!p) return;
  const n = Number(p.id);
  scMenu([{ label: '고치기', attrs: `data-tm="edit" data-id="${n}"` },
    tmOpen(p) ? { label: '마감', attrs: `data-tm="close" data-id="${n}"`, danger: true }
      : (Number(p.joined) || 0) < (Number(p.need) || 0) && p.status === 'closed' ? { label: '다시 열기', attrs: `data-tm="reopen" data-id="${n}"` } : null]);
}
/* 아래 행동 막대(RC-01 · S6 · .sc-actbar) — 왼쪽 두 줄(값 · 상태) · 오른쪽 넓은 주 단추 하나. 상태마다 글자가 다르다 */
function tmActbarHtml(p) {
  const r = tmRel(p);
  const info = (b, s) => `<div class="sc-actbar-info"><b>${esc(b)}</b>${s ? ` <small>${esc(s)}</small>` : ''}</div>`;   // 사이 빈칸 — 두 줄(격자)이라 눈에는 안 보이고 글자로 읽을 때 「거절됨 일정이 안 맞아요」로 떨어진다
  const price = Number(p.price) || 0;
  if (r.state === 'mine') {
    const n = Number(p.waiting) || 0;
    const apps = `<button type="button" class="btn btn-primary" data-tm="apps-jump">지원자${n ? ` ${n}` : ''}</button>`;
    /* 마감한 글에 빈자리가 있으면(팀원이 나갔다 · 일찍 마감했다) 그 자리에 「다시 열기」(RC-13 · RC-01 「닫힌 글 [다시 열기]」) */
    const room = p.status === 'closed' && (Number(p.joined) || 0) < (Number(p.need) || 0);
    return `<div class="sc-actbar">${tmOpen(p) ? `<button type="button" class="btn btn-outline tm-narrow" data-tm="close" data-id="${Number(p.id)}">마감</button>`
      : room ? `<button type="button" class="btn btn-outline tm-narrow" data-tm="reopen" data-id="${Number(p.id)}">다시 열기</button>` : info('마감된 글', `${Number(p.joined) || 0}/${Number(p.need) || 0}명`)}${apps}</div>`;
  }
  if (r.state === 'joined') return `<div class="sc-actbar">${info('팀 합류', '')}<button type="button" class="btn btn-primary" data-tm="room-of" data-post="${Number(p.id)}"${p.room_id ? ` data-room="${Number(p.room_id)}"` : ''}>팀 방 열기</button></div>`;
  /* (R10 검토 · RC-13) 팀에서 나간 글 — 방은 닫혔고 같은 글에 다시 내지 못한다(서버 offer_exists) · 할 수 없는 일은 꺼진 단추로 말한다(거절된 지원과 같은 꼴) */
  if (r.state === 'left') return `<div class="sc-actbar">${info('팀에서 나갔어요', '')}<button type="button" class="btn btn-primary" aria-disabled="true">다시 지원할 수 없어요</button></div>`;
  if (r.state === 'waiting') {
    const due = r.offer ? tmDue(r.offer.expires_at, false, true) : null;   // 요일 없이 — 320px 막대에 「거두기」와 함께 들어간다(R5 검토)
    return `<div class="sc-actbar">${r.offer ? `<button type="button" class="btn-link tm-cancel" data-tm="cancel" data-id="${Number(r.offer.id)}" data-post="${Number(p.id)}">거두기</button>` : ''}
      <button type="button" class="btn btn-primary" aria-disabled="true">지원함${due && !due.past ? ` · ${esc(due.text)}` : ''}</button></div>`;
  }
  /* 이 글의 팀장이 나에게 보낸 영입 제안 — 그 자리에서 답한다(받기 두 번 · 거절은 까닭 시트 · RC-12 「받은 영입 제안도 같은 시트」) */
  if (r.state === 'scouted' && r.offer) {
    return `<div class="sc-actbar">${info('영입 제안', (tmDue(r.offer.expires_at, true) || {}).text || '')}
      <button type="button" class="btn btn-outline tm-narrow" data-tm="decline" data-id="${Number(r.offer.id)}">거절</button>
      <button type="button" class="btn btn-primary" data-tm="answer" data-id="${Number(r.offer.id)}" data-ok="1">받기</button></div>`;
  }
  if (r.state === 'declined') return `<div class="sc-actbar">${info('거절됨', r.offer && r.offer.reason && TM_REASONS[r.offer.reason] && r.offer.reason !== 'none' ? TM_REASONS[r.offer.reason] : '')}<button type="button" class="btn btn-primary" aria-disabled="true">이번엔 함께 못 해요</button></div>`;
  if (!tmOpen(p)) return `<div class="sc-actbar">${info(price ? `토큰 ${price}` : '값 없음', '')}<button type="button" class="btn btn-primary" aria-disabled="true">마감된 글</button></div>`;
  if (!scVerified()) return `<div class="sc-actbar">${info(price ? `토큰 ${price}` : '값 없음', '')}<button type="button" class="btn btn-primary" data-sc="verify">학교 확인하고 지원</button></div>`;
  /* 굵은 줄은 실제로 나갈 것 — 이번 주 무료가 남았으면 「무료 1번」 · 작게 「토큰 3 대신」(scBarValue 한 곳 · 과팅 글 막대와 같다 · R7 검토 ③ — 전에는 굵게 「토큰 3」) */
  const v = scBarValue('team_apply', price);
  return `<div class="sc-actbar">${info(v.b, v.s)}<button type="button" class="btn btn-primary" data-tm="apply" data-id="${Number(p.id)}">지원하기</button></div>`;
}
/* 내 글의 「지원자 n」 묶음(RC-01 ⑧) — 그 글의 신청(받은 지원 + 내가 보낸 영입 제안) · 「내 모집」의 줄과 같은 그림(tmOfferRowHtml) */
function tmAppsHtml(p) {
  const list = (tm.offers || []).filter((o) => o && o.post_id === p.id && ((o.kind === 'apply' && o.incoming) || (o.kind === 'scout' && !o.incoming)));
  const n = list.filter((o) => o.incoming && tmLive(o)).length;
  return `<section class="tm-apps" id="cteam-apps" aria-labelledby="cteam-apps-h">
    <h4 class="sc-h" id="cteam-apps-h" tabindex="-1" data-sc-head>지원자${n ? ` ${n}` : ''}</h4>
    ${tm.err.offers && !(tm.offers || []).length ? scLoadFail(tm.err.offers) : tmGroupHtml(list, '아직 지원이 없어요')}</section>`;
}
/* 신청 묶음 — 할 일(받은 대기 · 기한 가까운 순) → 기다림(내가 보낸 것) → 끝난 것(「지난 신청 n」 접힘) */
function tmGroupHtml(list, empty) {
  const todo = list.filter((o) => o.incoming && tmLive(o)).sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at));
  const wait = list.filter((o) => !o.incoming && o.status === 'waiting').sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at));
  const done = list.filter((o) => !todo.includes(o) && !wait.includes(o)).sort((a, b) => b.id - a.id);
  if (!list.length) return empty ? `<p class="sc-none">${esc(empty)}</p>` : '';
  const rows = (arr) => arr.map((o) => tmOfferRowHtml(o)).join('');
  return `${todo.length || wait.length ? `<div role="list">${rows(todo)}${rows(wait)}</div>` : ''}
    ${done.length ? `<details class="tm-past"><summary>지난 신청 ${done.length}</summary><div role="list">${rows(done)}</div></details>` : ''}`;
}
/* 신청 한 줄(S3 ② 할 일 카드 · RC-05) — 내 글에 온 지원 · 내가 보낸 영입 제안(내 팀) / 내가 보낸 지원 · 받은 영입 제안(내 지원).
   위쪽 = 누가 · 무엇에(내 지원은 누르면 그 모집 글) + 오른쪽 위 기한(하루 안이면 빨강) 또는 끝난 낱말 · 아래 = 행동 [거절][받기] · 「거두기」 · 「팀 방 ›」.
   🔴 받기는 두 번 누르기 · 거절은 까닭 시트가 곧 확인(RC-12 · S10) */
function tmOfferRowHtml(o) {
  const id = Number(o.id);
  const word = tmOfferWord(o);
  const right = o.status === 'waiting' ? tmDueHtml(o.expires_at, o.incoming) : `<span class="tm-word">${esc(word)}</span>`;
  const kind = o.kind === 'apply' ? '<span class="sc-tag">지원</span>' : '<span class="sc-tag best">영입 제안</span>';
  const onMine = (o.kind === 'apply' && o.incoming) || (o.kind === 'scout' && !o.incoming);   // 내 글에 걸린 신청(내 팀) — 위쪽은 사람
  const who = [esc(o.other_school || ''), o.other_dept ? esc(o.other_dept) : '', Number(o.other_wins) ? `합격 인증 ${Number(o.other_wins)}` : ''].filter(Boolean).join(' · ');
  /* 내 지원 줄의 공고 이름 — 그 모집 글을 알면 앱 자료에서 다시 찾고(tmRefLabel) · 모르면 신청에 실린 글자(글쓴이가 적은 것).
     앱 자료에서 찾았고 마감을 알면 그 옆에 공고 마감 D-day(RC-08 「공고 마감 D-day 를 따라붙인다 — 내 모집 줄」 · R5 검토) */
  const kp = onMine ? null : tmKnownPost(o.post_id);
  const lab = kp ? tmRefLabel(kp) : null;
  const actText = kp ? (lab || {}).text : o.activity_title;
  const actD = lab && lab.ok && lab.act.deadline && typeof dday === 'function' ? dday(lab.act.deadline) : null;
  const actDue = actD && actD.label ? `<span class="tm-due tm-act-due${actD.cls === 'urgent' ? ' urgent' : ''}">마감 ${esc(actD.label)}</span>` : '';
  const top = onMine
    ? `<div class="tm-offer-top"><span class="tm-offer-who">${o.kind === 'scout' ? kind : ''}<b>${esc(o.other_nickname || '')}</b></span>${right}</div>
       ${who ? `<p class="sc-post-meta">${who}</p>` : ''}`
    : `<button type="button" class="tm-offer-main" data-tm="open" data-id="${Number(o.post_id)}">
         <span class="tm-offer-top"><span class="tm-offer-who">${kind}</span>${right}</span>
         <span class="sc-post-title">${esc(o.post_title || '')}</span>
         ${actText ? `<span class="tm-row-top"><span class="sc-row-ctx">${esc(actText)}</span>${actDue}</span>` : ''}
         ${!o.incoming && o.kind === 'apply' && o.status === 'waiting' && o.seen ? '<span class="tm-seen">팀장이 봤어요</span>' : ''}
         ${o.incoming ? `<span class="sc-post-meta">${esc(o.other_nickname || '')} 팀장${o.other_school ? ' · ' + esc(o.other_school) : ''}</span>` : ''}
       </button>`;
  const role = o.role ? `<span class="tm-row-roles"><span class="sc-tag best">${esc(o.role)}</span></span>` : '';
  const msg = o.message ? `<button type="button" class="tm-msg" data-tm="msg-more" aria-expanded="false">${esc(o.message)}</button>` : '';
  const intro = onMine && o.kind === 'apply' && o.other_intro ? `<p class="tm-intro">${esc(o.other_intro)}</p>` : '';
  let actsHtml = '';
  if (o.status === 'waiting' && o.incoming && tmLive(o)) {
    actsHtml = `<button type="button" class="btn btn-outline tm-narrow" data-tm="decline" data-id="${id}">거절</button>
      <button type="button" class="btn btn-primary" data-tm="answer" data-id="${id}" data-ok="1">받기</button>`;
  } else if (o.status === 'waiting' && !o.incoming) {
    actsHtml = `<button type="button" class="btn-link tm-cancel" data-tm="cancel" data-id="${id}" data-post="${Number(o.post_id)}">거두기</button>`;
  } else if (o.status === 'accepted' && !o.left_at && !onMine) {
    actsHtml = `<button type="button" class="btn-link sc-link-go" data-tm="room-of" data-post="${Number(o.post_id)}">팀 방<span aria-hidden="true"> ›</span></button>`;
  }
  return `<div class="tm-offer${o.status === 'waiting' ? '' : ' done'}" role="listitem" data-offer="${id}">${top}${role}${msg}${intro}${actsHtml ? `<div class="sc-item-acts">${actsHtml}</div>` : ''}</div>`;
}

/* ---------------- 지원 시트 (RC-03 · W17 · S11) ----------------
   머리(「지원」 · 구석 「지금 n」) → 무엇에(누르지 않는 작은 칸 — 글 제목 · 「{공고} · 팀장 나래」) → 「맡을 역할」 칩 하나(그 글의 역할 · 하나뿐이거나 내 카드 역할과
   하나만 겹치면 골라 둔다 · 역할 없는 글은 줄 없음) → 「한마디」(300자 · 「0/300」 · 쓰던 글은 남는다) → 「내 카드도 함께 가요 ›」(카드가 있으면 · 그 자리에서 펼침) →
   값 줄(단추 바로 위) → 「토큰 3개 맡기고 지원」 → 모자라면 그 밑(W07 — 시트를 닫지 않는다).
   🔴 역할을 골라야 하는 글이면 고르기 전 단추는 꺼진 꼴(눌러도 요청 없이 역할 칩으로 · 신고 시트 S8 과 같은 꼴) */
function tmApplyPost(id) { return tmKnownPost(Number(id)); }
/* (R10 · RC-09) 다 찬 역할 — 그 글의 역할 자리 줄로(옛 글은 없음) */
function tmRoleFull(p, r) { return tmSeats(p).some((x) => x.role === r && tmSeatFull(x)); }
function tmApplyRole(id) {
  const kept = scDraft('tm:role:' + Number(id));
  const p = tmApplyPost(id);
  const roles = ((p && p.roles) || []).filter((r) => !tmRoleFull(p, r));   // 다 찬 역할은 골라 두지 않는다
  if (kept && roles.includes(kept)) return kept;
  if (roles.length === 1) return roles[0];
  const card = (tm.cards || []).find((c) => c && c.mine);
  const both = card ? roles.filter((r) => (card.roles || []).includes(r)) : [];
  return both.length === 1 ? both[0] : '';
}
function tmApplyNeedsRole(id) { const p = tmApplyPost(id); return !!(p && (p.roles || []).length && !tmPickedRole()); }
function tmPickedRole() { const c = document.querySelector('#tm-arole .chip.active'); return c ? c.dataset.v : ''; }
function tmApplyOpen(id) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const post = tmApplyPost(id);
  const price = post ? post.price : null;
  const short = scShortOf('team_apply', price);
  const role = tmApplyRole(id);
  const roles = (post && post.roles) || [];
  const ref = post ? tmRefLabel(post) : null;
  const draft = scDraft('tm:msg:' + Number(id));
  const seq = scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">지원</h3>${scNowTag('team_apply')}</div>
    ${post ? `<div class="tm-target"><b>${esc(post.title)}</b><small>${[ref ? esc(ref.text) : '', `팀장 ${esc(post.nickname)}`].filter(Boolean).join(' · ')}</small></div>` : ''}
    ${roles.length ? `<div class="field"><span class="field-label" id="tm-arole-l">맡을 역할</span>
      <div class="chip-group" id="tm-arole" role="group" aria-labelledby="tm-arole-l">${roles.map((r) => (tmRoleFull(post, r)
        ? `<button type="button" class="chip" aria-pressed="false" aria-disabled="true" data-tm="arole" data-v="${esc(r)}">${esc(r)} 다 참</button>`
        : `<button type="button" class="chip ${r === role ? 'active' : ''}" aria-pressed="${r === role}" data-tm="arole" data-v="${esc(r)}">${esc(r)}</button>`)).join('')}</div>
      <span class="sc-field-err" id="tm-arole-need" hidden>맡을 역할을 골라 주세요</span></div>` : ''}
    <div class="field"><div class="tm-field-head"><label class="field-label" for="tm-msg">한마디</label><span class="sc-count" id="tm-msg-n" aria-hidden="true">${draft.length}/300</span></div>
      <input type="text" id="tm-msg" maxlength="300" placeholder="맡을 수 있는 일을 적어 주세요" autocomplete="off" data-keep="tm:msg:${Number(id)}" value="${esc(draft)}" /></div>
    <div id="tm-card-teaser"></div>
    <p class="auth-err" id="tm-aerr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('team_apply', price))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="apply-send" data-id="${Number(id)}"${short || (roles.length && !role) ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('team_apply', price, '지원'))}</button>
    ${scShortHtml(short)}`, () => tmApplyOpen(id));
  tmCardTeaser(seq);
}
/* 내 「팀 구해요」 카드가 있으면 시트에 「내 카드도 함께 가요 ›」(팀장이 그 카드도 본다 — 0012 team_offers_v other_*) — 카드 목록을 아직 안 받았으면 받아서 붙인다 */
async function tmCardTeaser(seq) {
  if (tm.cards === null) await tmLoadCards();
  const box = scSheetLive(seq) ? document.getElementById('tm-card-teaser') : null;
  const c = (tm.cards || []).find((x) => x && x.mine);
  if (!box || !c) return;
  const sum = [(c.roles || []).join(' · '), c.skills || '', c.intro || ''].filter(Boolean);
  box.innerHTML = `<button type="button" class="btn-link sc-link-go" data-tm="card-peek" aria-expanded="false" aria-controls="tm-card-sum">내 카드도 함께 가요<span aria-hidden="true"> ›</span></button>
    <div class="tm-card-sum" id="tm-card-sum" hidden>${sum.map((t) => `<p>${esc(t)}</p>`).join('') || '<p>카드에 적은 것이 없어요</p>'}</div>`;
}
/* 역할 칩을 고르면 — 하나만 · 쓰던 글처럼 기억(그 글의 열쇠) · 고르면 단추가 켜진다(모자라면 그대로 꺼진 꼴) */
function tmPickRole(b) {
  const g = b.closest('#tm-arole');
  if (!g) return;
  if (b.getAttribute('aria-disabled') === 'true') { scSay(`${b.dataset.v} 자리는 다 찼어요`); return; }   // 다 찬 역할(RC-09) — 고르지 않는다
  g.querySelectorAll('.chip').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-pressed', String(c === b)); });
  const need = document.getElementById('tm-arole-need');
  if (need) need.hidden = true;   // 골랐다 — 꺼진 단추를 눌러 보였던 까닭 줄을 숨긴다
  const send = document.querySelector('#detail-sheet [data-tm="apply-send"]');
  if (!send) return;
  if (!sc.drafts) sc.drafts = {};
  sc.drafts['tm:role:' + Number(send.dataset.id)] = b.dataset.v;
  const p = tmApplyPost(send.dataset.id);
  if (!scShortOf('team_apply', p ? p.price : null)) send.removeAttribute('aria-disabled');
}
async function tmApplySend(id) {
  const was = scSnap();
  const p = tmApplyPost(id);
  const res = await scRpc('team_apply', { p_post: Number(id), p_message: scVal('tm-msg'), p_role: tmPickedRole() || null });
  if (!res.ok) {
    const code = scErrCode(res);
    /* 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07 · 쓰던 한마디 그대로) */
    if (/no_tokens/.test(code)) { await scLoadWallet(); tmApplyOpen(id); if (!scShortOf('team_apply', p ? p.price : null)) scErrShow('tm-aerr', scErrText(res)); return; }
    if (/not_verified/.test(code)) { closeSheet(); scFail(res); } else scErrShow('tm-aerr', scErrText(res));
    return;
  }
  scDraftClear('tm:msg:' + Number(id));
  scDraftClear('tm:role:' + Number(id));
  closeSheet();   // 시트만 내린다 — 모집 글 화면 그대로(아래 막대가 「지원함 · …까지」로 바뀐다 · RC-03)
  toast('지원했어요' + await scSpentNote(was, '맡겼어요'));
  if (typeof scNewsRebase === 'function') scNewsRebase('tm');   // 내가 한 일 — 새 소식이 아니다
  await tmAfterChange(Number(id));
}
/* 영입 제안 시트(RC-15 ④ · 재설계 R9a · 동네알바 「대화요청」 한 화면 꼴) — 「제안할 팀」 = 내 열린 모집 글 줄(하나 고르기 · 제목 + 「역할 · n명 더」 · 고른 것은 기억 —
   쓰러 갔다 돌아오면 새 글을 골라 둔다) → 받는 사람 한 줄 → 한마디(data-keep) → 값 줄 → 단추. 열린 글이 없으면 시트 안 「모집 글이 있어야 제안할 수 있어요」 +
   「모집 글 쓰기」 → 다 쓰면(또는 X 로 닫으면) 이 시트가 다시 뜬다(쓰기 화면이 시트를 다시 여는 법을 안다 — scNav · scSheetReopen).
   ⚠️ 그 카드의 「찾는 공고」에 붙은 글을 맨 위에 골라 두기는 서버 칸(activity_ids · R10) 뒤에 */
async function tmScoutOpen(cardId) {
  if (!scVerified()) { scVerifyOpen(); return; }
  let c = tmCardOf(cardId);
  if (!c) { await tmLoadCards(); c = tmCardOf(cardId); }
  if (!c) { toast(scErrText(tm.err.cards || {})); return; }
  const back = () => tmScoutOpen(cardId);
  const mine = (await tmLoadMinePosts()).filter((p) => tmOpen(p));
  const name = c.nickname || '', price = Number(c.price) || 0, n = Number(c.id);
  const to = `<p class="tm-sto"><span class="field-label">받는 사람</span><b>${esc(name)}</b>${c.school ? `<small>${esc(c.school)}</small>` : ''}</p>`;
  if (tm.mine.err) { scSheet(`<div class="sc-sheet-head"><h3 class="sheet-title">영입 제안</h3></div>${scLoadFail(tm.mine.err, true)}`, back); return; }
  if (!mine.length) {
    scSheet(`<div class="sc-sheet-head"><h3 class="sheet-title">영입 제안</h3></div>${to}
      <div class="empty" role="status">모집 글이 있어야 제안할 수 있어요<button type="button" class="btn btn-outline btn-empty" data-tm="scout-compose" data-card="${n}">모집 글 쓰기</button></div>`, back);
    return;
  }
  /* (R10 · RC-15 ④) 그 카드가 찾는 공고에 붙은 내 글을 맨 위에 · 따로 고른 것이 없으면 그 글을 골라 둔다 */
  const wantActs = new Set((c.activity_ids || []).map(String));
  const fit = (p) => !!(p.activity_id && wantActs.has(String(p.activity_id)));
  mine.sort((a, b) => fit(b) - fit(a) || b.id - a.id);
  const want = [tm.scoutPick, scDraft('tm:scout:post')].map(Number).find((id) => id && mine.some((p) => p.id === id));
  tm.scoutPick = null;
  const pick = want || mine[0].id;
  if (!sc.drafts) sc.drafts = {};
  sc.drafts['tm:scout:post'] = String(pick);
  const rows = mine.map((p) => {
    const left = Math.max(0, (Number(p.need) || 0) - (Number(p.joined) || 0));
    const sub = [(p.roles || []).join('·'), left ? `${left}명 더` : ''].filter(Boolean).join(' · ');
    const on = p.id === pick;
    return `<button type="button" class="sc-row tm-spost-row" aria-pressed="${on}" data-tm="spost" data-v="${Number(p.id)}"><span class="sc-row-main"><b>${esc(p.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="tm-radio" aria-hidden="true"></span></button>`;
  }).join('');
  tm.scoutPosts = mine;
  const short = scShortOf('team_scout', price), sel = mine.find((p) => p.id === pick);
  scSheet(`
    <div class="sc-sheet-head"><h3 class="sheet-title">영입 제안</h3>${scNowTag('team_scout')}</div>
    <div class="field tm-spost-field"><span class="field-label" id="tm-spost-l">제안할 팀</span><div class="sc-rows tm-spost" id="tm-spost" role="group" aria-labelledby="tm-spost-l">${rows}</div></div>
    <div id="tm-srole-box">${tmScoutRolesHtml(sel, c)}</div>
    ${to}
    <label class="field"><span class="field-label">한마디</span><input type="text" id="tm-smsg" maxlength="300" autocomplete="off" data-keep="tm:scout:${n}" value="${esc(scDraft('tm:scout:' + n))}" /></label>
    <p class="auth-err" id="tm-serr" hidden></p>
    <p class="sc-cost">${esc(scCostLine('team_scout', price))}</p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="scout-send" data-card="${n}" data-price="${price}"${short || ((sel.roles || []).length && !tmScoutRole(sel, c)) ? ' aria-disabled="true"' : ''}>${esc(scCommitLabel('team_scout', price, '제안'))}</button>
    ${scShortHtml(short)}`, back);
}
/* (서버 0015) 영입 제안에도 맡을 역할 — 고른 팀의 역할 칩(지원 시트와 같은 꼴 · 다 찬 역할은 못 고른다). 하나뿐이거나 그 카드의 역할과 하나만 겹치면 골라 둔다 ·
   팀을 바꾸면 칩도 그 팀 것으로. 역할 없이 보내면 받을 때 총원만 차고 역할 자리는 비어 보였다 */
function tmScoutRole(p, c) {
  const roles = ((p && p.roles) || []).filter((r) => !tmRoleFull(p, r));
  const kept = p ? scDraft('tm:srole:' + Number(p.id)) : '';
  if (kept && roles.includes(kept)) return kept;
  if (roles.length === 1) return roles[0];
  const both = roles.filter((r) => ((c && c.roles) || []).includes(r));
  return both.length === 1 ? both[0] : '';
}
function tmScoutRolesHtml(p, c) {
  const roles = (p && p.roles) || [];
  if (!roles.length) return '';
  const role = tmScoutRole(p, c);
  return `<div class="field"><span class="field-label" id="tm-srole-l">맡을 역할</span>
      <div class="chip-group" id="tm-srole" role="group" aria-labelledby="tm-srole-l">${roles.map((r) => (tmRoleFull(p, r)
    ? `<button type="button" class="chip" aria-pressed="false" aria-disabled="true" data-tm="srole" data-v="${esc(r)}">${esc(r)} 다 참</button>`
    : `<button type="button" class="chip ${r === role ? 'active' : ''}" aria-pressed="${r === role}" data-tm="srole" data-v="${esc(r)}">${esc(r)}</button>`)).join('')}</div>
      <span class="sc-field-err" id="tm-srole-need" hidden>맡을 역할을 골라 주세요</span></div>`;
}
function tmScoutRolePicked() { const c = document.querySelector('#tm-srole .chip.active'); return c ? c.dataset.v : ''; }
function tmScoutNeedsRole() { return !!document.getElementById('tm-srole') && !tmScoutRolePicked(); }
function tmScoutSync() {
  const send = document.querySelector('#detail-sheet [data-tm="scout-send"]');
  if (!send) return;
  if (tmScoutNeedsRole() || scShortOf('team_scout', Number(send.dataset.price) || 0)) send.setAttribute('aria-disabled', 'true');
  else send.removeAttribute('aria-disabled');
}
function tmPickScoutRole(b) {
  if (b.getAttribute('aria-disabled') === 'true') { scSay(`${b.dataset.v} 자리는 다 찼어요`); return; }
  document.querySelectorAll('#tm-srole .chip').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-pressed', String(c === b)); });
  const need = document.getElementById('tm-srole-need');
  if (need) need.hidden = true;
  if (!sc.drafts) sc.drafts = {};
  sc.drafts['tm:srole:' + tmScoutPicked()] = b.dataset.v;
  tmScoutSync();
}
/* 「제안할 팀」 줄 하나 고르기(눌린 줄만 aria-pressed · 고른 글은 쓰던 글처럼 기억) */
function tmScoutPost(b) {
  document.querySelectorAll('#tm-spost [data-tm="spost"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (!sc.drafts) sc.drafts = {};
  sc.drafts['tm:scout:post'] = String(b.dataset.v);
  const send = document.querySelector('#detail-sheet [data-tm="scout-send"]');
  const box = document.getElementById('tm-srole-box');
  if (box) box.innerHTML = tmScoutRolesHtml((tm.scoutPosts || []).find((p) => p.id === Number(b.dataset.v)), send ? tmCardOf(send.dataset.card) : null);
  tmScoutSync();
}
function tmScoutPicked() { const b = document.querySelector('#tm-spost [aria-pressed="true"]'); return b ? Number(b.dataset.v) : 0; }
async function tmScoutSend(cardId, price) {
  const was = scSnap();
  const res = await scRpc('team_scout', { p_post: tmScoutPicked(), p_card: Number(cardId), p_message: scVal('tm-smsg'), p_role: tmScoutRolePicked() || null });
  if (!res.ok) {
    /* 그 사이 잔액이 바뀌었다 — 시트를 닫지 않고 모자람을 그 자리에(W07 · 시트가 아는 다시 여는 법으로 · 쓰던 한마디 그대로) */
    if (/no_tokens/.test(scErrCode(res))) { const again = sc.reopen; await scLoadWallet(); if (typeof again === 'function') again(); if (!scShortOf('team_scout', price)) scErrShow('tm-serr', scErrText(res)); return; }
    scErrShow('tm-serr', scErrText(res));
    return;
  }
  scDraftClear('tm:scout:' + Number(cardId));
  scDraftClear('tm:srole:' + tmScoutPicked());
  closeSheet();
  toast('제안을 보냈어요' + await scSpentNote(was, '맡겼어요'));
  if (typeof scNewsRebase === 'function') scNewsRebase('tm');
  tm.offers = null;
}

/* ---------------- 받기 · 거절(까닭) · 거두기 · 마감 (RC-12 · S10) ----------------
   받기 — 두 번 누르기(「한 번 더 누르면 받아요」 · 받으면 맡긴 값이 쓰이고 팀 방이 열린다 — 누른 사람에게는 방이 바로 뜬다 · S13) ·
   거절 — 작은 시트(까닭 칩 하나 · 기본 「말하지 않을게요」 + 「거절하기」 — 이 시트가 확인이다) · 거두기 · 마감 — 두 번 누르기.
   한 뒤에는 그 화면을 보던 자리 그대로 다시 받고 밑에 깔린 목록의 그 줄만 고친다(tmAfterChange — 「내 모집」에서 답해도 팀 모집 탭 줄이 낡지 않는다) */
function tmOfferOf(id) { return (tm.offers || []).find((x) => x && String(x.id) === String(id)) || null; }
function tmDeclineOpen(id) {
  const o = tmOfferOf(id);
  const keys = o && o.kind === 'scout' ? TM_REASONS_SCOUT : TM_REASONS_APPLY;
  scSheet(`
    <h3 class="sheet-title">거절</h3>
    ${o ? `<p class="sc-post-ref">${esc(o.kind === 'scout' ? `${o.other_nickname || ''} 팀장 · ${o.post_title || ''}` : `${o.other_nickname || ''} · ${o.post_title || ''}`)}</p>` : ''}
    <div class="field" role="group" aria-labelledby="tm-dreason-l"><span class="field-label" id="tm-dreason-l">까닭</span>${scChips('tm-dreason', keys.map((k) => [k, TM_REASONS[k]]), 'none', '')}</div>
    <p class="auth-err" id="tm-derr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="decline-send" data-id="${Number(id)}">거절하기</button>`, () => tmDeclineOpen(id));
}
async function tmDeclineSend(id) {
  const o = tmOfferOf(id);
  const reason = scPicked('tm-dreason') || 'none';
  const res = await scRpc('team_offer_answer', { p_offer: Number(id), p_accept: false, p_reason: reason });
  if (!res.ok) { scErrShow('tm-derr', scErrText(res)); return; }
  closeSheet();
  toast(res.json === -1 ? '기한이 지난 신청이에요' : '거절했어요');
  await tmAfterChange(o ? o.post_id : null, id);
}
async function tmAnswer(id, ok) {
  const o = tmOfferOf(id);
  const res = await scRpc('team_offer_answer', { p_offer: Number(id), p_accept: !!ok });
  if (!res.ok) { scFail(res); await tmAfterChange(o ? o.post_id : null, id); return; }
  scLoadWallet();
  const room = ok && typeof res.json === 'number' && res.json > 0 ? res.json : null;
  if (res.json === -1) toast('기한이 지난 신청이에요');
  else if (room) { toast('팀 방이 열렸어요'); sc.rooms = null; }
  else toast(ok ? '받았어요' : '거절했어요');
  await tmAfterChange(o ? o.post_id : null, id);
  /* 팀 방이 열렸다 — 방은 지금 화면 위로 뜬다(누른 사람은 바로 · S13) · 방 목록은 새로 받는다(새 방의 이름 · 머리줄 숫자) */
  if (room) scOpenRoom(room);
}
/* 거두기 — 돌아온 것은 지갑을 새로 받아 늘어난 만큼만 말한다(scBackNote · R5 검토). 🔴 「맡긴 것이 돌아왔어요」를 늘 붙이지 말 것 —
   값 0 글은 맡긴 것이 없고, 지난 주(한국 ISO 주 · 0014 W12)에 맡긴 무료 횟수는 서버가 되돌리지 않는다(ticket_settle · tmOfferWord 와 같은 약속) */
async function tmCancel(id, pid) {
  const was = scSnap();
  const post = Number(pid || (tmOfferOf(id) || {}).post_id) || 0;   // 맡김·돌려받음 장부 줄의 ref(team_post:<글>) — 내가 거둔 줄만 새 소식에서 뺀다(scLedOwn · R9 검토 ㉒)
  const res = await scRpc('team_offer_cancel', { p_offer: Number(id) });
  if (!res.ok) toast(scErrText(res));
  else { toast('신청을 거뒀어요' + await scBackNote(was, post ? `team_post:${post}` : '')); if (typeof scNewsRebase === 'function') scNewsRebase('tm'); }
  await tmAfterChange(pid || (tmOfferOf(id) || {}).post_id, id);
}
async function tmClose(pid) {
  const res = await scRpc('team_post_close', { p_id: Number(pid) });
  if (!res.ok) toast(scErrText(res)); else toast('글을 마감했어요');
  if (typeof scMenuDone === 'function') scMenuDone();   // ⋮ 메뉴에서 마감했으면 메뉴를 내린다
  await tmAfterChange(Number(pid));
}
/* 다시 열기(RC-13) — 작은 시트 하나: 마감 칩(「3일 · 7일 · 14일 · 공고 마감까지」 — 쓰기와 같은 칩 · 기본 공고 마감까지 · 모르면 7일) + 「다시 열기」.
   열면 모집 중 · 마감 날은 고른 날만큼 새로(서버 team_post_reopen · 자리가 다 찼으면 post_full) */
function tmReopenOpen(id) {
  const p = tmKnownPost(Number(id));
  if (!p) return;
  const ref = p.activity_id ? tmRefNorm({ id: p.activity_id, title: p.activity_title }) : null;
  const act = tmRefDays(ref);
  const opts = [...TM_DAYS.map((n) => [String(n), `${n}일`]), ...(act ? [['act', '공고 마감까지']] : [])];
  scSheet(`
    <h3 class="sheet-title">다시 열기</h3>
    <p class="sc-post-ref">${esc(p.title)}</p>
    <div class="field"><span class="field-label" id="tm-rdays-l">모집 마감</span>${scChips('tm-rdays', opts, act ? 'act' : '7', '모집 마감')}</div>
    <p class="auth-err" id="tm-rerr" hidden></p>
    <button type="button" class="btn btn-primary btn-lg" data-tm="reopen-go" data-id="${Number(p.id)}">다시 열기</button>`, () => tmReopenOpen(id));
}
async function tmReopenSend(id) {
  const p = tmKnownPost(Number(id));
  const v = scPicked('tm-rdays');
  const ref = p && p.activity_id ? tmRefNorm({ id: p.activity_id, title: p.activity_title }) : null;
  const days = v === 'act' ? (tmRefDays(ref) || 7) : (Number(v) >= 1 && Number(v) <= 60 ? Number(v) : 7);
  const res = await scRpc('team_post_reopen', { p_id: Number(id), p_days: days });
  if (!res.ok) { scErrShow('tm-rerr', scErrText(res)); return; }
  closeSheet();
  toast('다시 열었어요');
  tm.posts = null; tm.at.posts = 0;
  await tmAfterChange(Number(id));
}
/* 신청·글에 손댄 뒤 한 곳 — 신청 목록을 새로 받고, 그 글을 다시 받아 ① 모집 글 화면(떠 있으면 · 보던 자리 그대로) ② 팀 모집 탭·공고 모아 보기의 그 줄
   ③ 「내 모집」(떠 있으면 · 보던 자리 그대로) ④ 「내 모집 n」 숫자를 고친다 · focusOffer — 그 신청 줄이 다시 그려졌으면 초점을 그 줄로(지운 단추에 남지 않게) */
async function tmAfterChange(pid, focusOffer) {
  const y = appScroller().scrollTop;
  const [d] = await Promise.all([pid ? tmFetchPost(pid) : null, tmLoadOffers()]);
  if (d && d.p) {
    if (tmPostLive(d.p.id)) { tm.post = d.p; tmDrawPost(); appScrollTo(y); }
    tmPatchRow(d.p);
  } else if (pid && tmPostLive(Number(pid))) await tmShowPost(Number(pid), { quiet: true, scroll: y });   // 그새 볼 수 없게 된 글 — 「볼 수 없는 글이에요」 + 목록으로
  if (tmMineLive()) await tmDrawMine({ quiet: true, scroll: y });
  tmSlotCount();
  /* 초점 — 다시 그리며 누른 단추가 사라졌으면 BODY 로 떨어지지 않게(S14).
     ① 신청 줄에서 답했으면(focusOffer) 그 줄 → 접힌 「지난 신청」으로 들어가 안 보이면 그 글의 「지원자」 단추 → 모집 글 화면의 지원자 머리 → 고른 탭 차례
     ② 모집 글 화면 막대에서 한 일(지원 보내기 · 거두기 · 마감 · 영입 제안 답)은 막대를 통째로 다시 그려 누른 단추가 사라진다 → 새 막대의 주 단추로
        (🔴 R5 검토 — 전에는 ① 만 있어 막대에서 한 일 뒤에는 늘 BODY 로 떨어졌다 · 초점이 아직 살아 있는 요소에 있으면 건드리지 않는다) */
  const a = document.activeElement;
  const lost = !a || a === document.body || !a.isConnected;
  if (focusOffer == null && !lost) return;
  const seen = (el) => !!el && el.getClientRects().length > 0 && !el.closest('details:not([open]) > :not(summary)');   // 접힌 <details> 속은 상자가 있어도(크롬) 초점을 못 받는다
  const bar = document.querySelector('#cteam-foot .sc-actbar > .btn:last-child') || document.querySelector('#cteam-body [data-sc="nav-back"]');   // 막대 주 단추 · 글이 사라졌으면 「목록으로」
  const head = document.getElementById('cteam-apps-h'), tabOn = document.querySelector('#cmine-body .sc-subtab[aria-selected="true"]');
  const go = (focusOffer != null
    ? [document.querySelector(`.tm-offer[data-offer="${Number(focusOffer)}"]`), pid ? document.querySelector(`#cmine-body [data-tm="apps-toggle"][data-id="${Number(pid)}"]`) : null, head, tabOn, bar]
    : [bar, head, tabOn]).find(seen);
  if (go) { if (!go.matches('button, a, input, [tabindex]')) go.setAttribute('tabindex', '-1'); go.focus({ preventScroll: true }); }
}
/* 팀 방 — 그 모집 글의 방(rooms_v.ref_id)을 연다 · 방 목록을 아직 모르면 받아 보고, 그래도 없으면 그 모집 글 화면(「팀 방 열기」가 방 번호를 안다) */
async function tmRoomOf(pid, roomId, from) {
  if (roomId) { scOpenRoom(roomId, from); return; }
  const find = () => (sc.rooms || []).find((r) => r && r.kind === 'team' && Number(r.ref_id) === Number(pid) && !r.closed_at);
  let r = find();
  if (!r && sc.me) { await scLoadRooms(); r = find(); }
  if (r) scOpenRoom(r.id, from);
  else tmOpenPost(pid, from);
}

/* ---------------- 「내 모집」 (#screen-cmine · RC-05) ----------------
   글자 탭 둘 「내 팀 · 내 지원」(숫자 = 그 탭에서 내가 할 일) —
     내 팀  = 내 모집 글마다 카드(상태 · 제목 · 「모집 D-5 · 1/3」) + 밑에 붙은 두 단추 [지원자 n | 글 보기] → 그 글의 신청만(받은 지원 + 내가 보낸 영입 제안 · 할 일 → 기다림 → 「지난 신청 n」)
     내 지원 = 내가 보낸 지원 + 받은 영입 제안(누르면 그 모집 글 · 기한/끝난 낱말 · 거두기 / [거절][받기] / 「팀 방 ›」)
   빈 꼴 — 「올린 모집 글이 없어요」 + 「모집 글 쓰기」 / 「지원한 팀이 없어요」 + 「모집 글 보기」 · 못 받으면 까닭 + 다시 불러오기 */
function tmMineOpen(from, tab) {
  tm.mine.tab = tab === 'team' || tab === 'apply' ? tab : null;
  scNav('cmine', { key: 'team-mine', draw: (o) => tmDrawMine(o), from });
}
function tmMineLive() { return typeof currentScreen !== 'undefined' && currentScreen === 'cmine' && !!sc.page.cmine && sc.page.cmine.key === 'team-mine'; }
function tmMineSplit() {
  const offers = tm.offers || [];
  const team = offers.filter((o) => o && ((o.kind === 'apply' && o.incoming) || (o.kind === 'scout' && !o.incoming)));
  const apply = offers.filter((o) => o && ((o.kind === 'apply' && !o.incoming) || (o.kind === 'scout' && o.incoming)));
  return { team, apply, teamTodo: team.filter((o) => o.incoming && tmLive(o)).length, applyTodo: apply.filter((o) => o.incoming && tmLive(o)).length };
}
async function tmDrawMine(o) {
  const opts = o || {};
  scPageHead('cmine', '내 모집', '');
  const body = document.getElementById('cmine-body');
  if (!body) return;
  if (!opts.quiet) body.innerHTML = scSkel(3);
  await Promise.all([tmLoadOffers(), tmLoadMinePosts(), sc.rooms === null && sc.me ? scLoadRooms() : null]);
  if (!tmMineLive()) return;
  const err = tm.err.offers || tm.mine.err;
  if (err) { body.innerHTML = scLoadFail(err); tmSlotCount(); return; }
  const s = tmMineSplit();
  if (!tm.mine.tab) tm.mine.tab = s.teamTodo ? 'team' : s.applyTodo ? 'apply' : (tm.mine.posts || []).length || s.team.length ? 'team' : 'apply';
  const t = tm.mine.tab;
  const tabBtn = (k, label, n) => `<button type="button" role="tab" id="tm-mtab-${k}" class="sc-subtab${t === k ? ' active' : ''}" aria-selected="${t === k}" aria-controls="tm-mpane" tabindex="${t === k ? 0 : -1}" data-tm="mtab" data-v="${k}">${label}${n ? ` <b class="sc-slot-n"><span class="sr-only">할 일 </span>${n > 99 ? '99+' : n}</b>` : ''}</button>`;
  body.innerHTML = `
    <div class="sc-subtabs" role="tablist" aria-label="내 모집">${tabBtn('team', '내 팀', s.teamTodo)}${tabBtn('apply', '내 지원', s.applyTodo)}</div>
    <div id="tm-mpane" role="tabpanel" aria-labelledby="tm-mtab-${t}">${t === 'team' ? tmMineTeamHtml(s.team) : tmMineApplyHtml(s.apply)}</div>`;
  if (opts.scroll != null) appScrollTo(opts.scroll);
  if (t === 'team') body.querySelectorAll('[data-tm="apps-toggle"][aria-expanded="true"]').forEach((x) => tmSeenMark(x.dataset.id));   // (RC-14) 펼쳐 둔 지원자 묶음 = 봤다
  tmSlotCount();   // 뒤에 깔린 팀 모집 탭의 숫자도
  if (typeof scNewsSeen === 'function') scNewsSeen('tm');   // 「내 모집」을 열었다 — 보낸 신청의 새 결과는 본 것(S12)
}
/* 내 팀 — 내 글마다 카드 + 그 글의 신청 묶음. 신청은 있는데 글이 목록에 없으면(그 사이 지워짐 등) 신청에 실린 제목으로 카드를 세운다 */
function tmMineTeamHtml(team) {
  const groups = new Map();
  (tm.mine.posts || []).forEach((p) => groups.set(p.id, { id: p.id, p, offers: [] }));
  team.forEach((o) => { if (!groups.has(o.post_id)) groups.set(o.post_id, { id: o.post_id, p: null, title: o.post_title, offers: [] }); groups.get(o.post_id).offers.push(o); });
  if (!groups.size) return scEmpty('올린 모집 글이 없어요', { label: '모집 글 쓰기', attrs: 'data-tm="compose"' });
  const todo = (g) => g.offers.filter((o) => o.incoming && tmLive(o));
  const soon = (g) => Math.min(...todo(g).map((o) => Date.parse(o.expires_at) || Infinity), Infinity);
  const list = [...groups.values()].sort((a, b) => (todo(b).length > 0) - (todo(a).length > 0) || soon(a) - soon(b) || (tmOpen(b.p) - tmOpen(a.p)) || b.id - a.id);
  return `<div role="list">${list.map((g) => {
    const n = todo(g).length;
    const open = g.p ? tmOpen(g.p) : false;
    const d = g.p ? tmPostDday(g.p) : null;
    const expanded = tm.mine.open[g.id] != null ? !!tm.mine.open[g.id] : n > 0;
    return `<div class="tm-mcard" role="listitem">
      <div class="tm-mcard-main">
        <p class="tm-row-top">${g.p ? (open ? '<span class="sc-tag best">모집 중</span>' : '<span class="sc-tag">마감</span>') : ''}${g.p ? `<span class="tm-due${d && d.cls === 'urgent' ? ' urgent' : ''}">${d && d.label ? `모집 ${esc(d.label)} · ` : ''}${Number(g.p.joined) || 0}/${Number(g.p.need) || 0}명</span>` : ''}</p>
        <p class="sc-post-title">${esc(g.p ? g.p.title : g.title || '')}</p>
        ${g.p && g.p.status === 'closed' && (Number(g.p.joined) || 0) < (Number(g.p.need) || 0)
          ? `<p class="tm-gap">${Math.max(0, (Number(g.p.need) || 0) - (Number(g.p.joined) || 0))}자리 비었어요<button type="button" class="btn-link sc-link-go" data-tm="reopen" data-id="${Number(g.id)}">다시 열기</button></p>` : ''}
      </div>
      <div class="tm-mcard-acts">
        <button type="button" class="tm-mcard-btn" data-tm="apps-toggle" data-id="${Number(g.id)}" aria-expanded="${expanded}" aria-controls="tm-apps-${Number(g.id)}">지원자${n ? ` <b class="sc-slot-n">${n}</b>` : g.offers.length ? ` ${g.offers.length}` : ''}</button>
        <button type="button" class="tm-mcard-btn" data-tm="open" data-id="${Number(g.id)}">글 보기</button>
      </div>
      <div class="tm-apps" id="tm-apps-${Number(g.id)}"${expanded ? '' : ' hidden'}>${tmGroupHtml(g.offers, '아직 지원이 없어요')}</div>
    </div>`;
  }).join('')}</div>`;
}
function tmMineApplyHtml(apply) {
  if (!apply.length) return scEmpty('지원한 팀이 없어요', { label: '모집 글 보기', attrs: 'data-tm="go-posts"' });
  return tmGroupHtml(apply, '');
}

/* ---------------- 쓰기 — 쓰기 화면(#screen-cwrite · S7 · RC-07) ----------------
   차례: 공고(선택 — 붙은 공고 칩 「[공모전] 제목 ✕」 또는 「공고 고르기 ›」 → 고르기 시트) → 제목 → 찾는 역할(6개까지 — 일곱째는 켜지지 않고 「6개까지」) → 몇 명 →
   모집 마감 칩(「3일 · 7일 · 14일 · 공고 마감까지」 — 넷째는 붙은 공고의 마감을 알 때만 · 기본 = 공고 마감까지 · 모르면 7일 · D30) → 소개 → 지원 값 → 우리 학교만.
   「올리기」는 제목(2자)·소개를 다 쓰면 켜진다 · 연락처·링크는 칠 때 막는다(서버 strict 와 같은 규칙) · 칩(역할 · 몇 명 · 마감 · 값)과 고른 공고도 쓰던 글처럼 남는다(이 기기 메모리) */
function tmRefNorm(r) {
  if (!r || !r.id) return null;
  const n = tmActivityOf(r.id) || (r.url ? tmActivityOf(r.url) : null);
  return { kind: 'activity', id: String(r.id), title: String(r.title || (n ? tmActName(n) : '') || ''), url: r.url || (n ? n.url : ''), deadline: n && n.deadline ? n.deadline : (r.deadline || null), label: n && typeof kindChip === 'function' ? kindChip(n).label : '' };
}
function tmDraftRef() { try { const s = scDraft('tm:new:ref'); return s ? tmRefNorm(JSON.parse(s)) : null; } catch (e) { return null; } }
function tmDraftRefSet(r) { if (!sc.drafts) sc.drafts = {}; if (r) sc.drafts['tm:new:ref'] = JSON.stringify({ id: r.id, title: r.title, url: r.url, deadline: r.deadline }); else delete sc.drafts['tm:new:ref']; }
/* 붙은 공고의 마감까지 며칠(1~60 · 지났거나 60일 넘으면 null — 그때는 그 칩을 두지 않는다) */
function tmRefDays(r) {
  if (!r || !r.deadline || typeof dday !== 'function') return null;
  const d = dday(r.deadline);
  return d && !d.unknown && d.days >= 0 && d.days <= 60 ? Math.max(1, d.days) : null;
}
function tmComposeRefHtml(cfg) {
  const r = cfg.ref;
  return `<span class="field-label" id="tm-ref-l">공고</span>${r
    ? `<span class="tm-ref-chip">${r.label ? `<span class="sc-tag">${esc(r.label)}</span>` : ''}<span class="tm-ref-name">${esc(r.title)}</span><button type="button" class="tm-ref-x" data-tm="ref-clear" aria-label="공고 떼기">✕</button></span>`
    : '<button type="button" class="btn-link sc-link-go" data-tm="ref-pick">공고 고르기<span aria-hidden="true"> ›</span></button>'}`;
}
function tmDaysHtml(cfg) {
  const act = tmRefDays(cfg.ref);
  if (scDraft('tm:new:days') === 'act' && !act && sc.drafts) delete sc.drafts['tm:new:days'];   // 공고를 뗐다 — 「공고 마감까지」를 기억해 둔 칩이 사라졌다
  const opts = [...TM_DAYS.map((n) => [String(n), `${n}일`]), ...(act ? [['act', '공고 마감까지']] : [])];
  return `<span class="field-label" id="tm-days-l">모집 마감</span>${scChips('tm-days', opts, act ? 'act' : '7', '모집 마감', 'tm:new:days')}`;
}
function tmPickedDays(cfg) {
  const v = scPicked('tm-days');
  if (v === 'act') return tmRefDays(cfg.ref) || 7;
  const n = Number(v);
  return n >= 1 && n <= 60 ? n : 7;
}
/* 공고 칸과 마감 칸만 다시 그린다(쓰던 제목·소개·칩은 그대로 — 칸을 통째로 다시 그리지 않는다) */
function tmComposeRefSync(cfg) {
  const row = document.getElementById('tm-ref-row'), days = document.getElementById('tm-days-row');
  if (row) row.innerHTML = tmComposeRefHtml(cfg);
  if (days) days.innerHTML = tmDaysHtml(cfg);
}
/* opts.scout — 영입 제안 시트의 「모집 글 쓰기」에서 왔다(RC-15): 올리면 팀 모집 탭을 「모집 글」로 바꾸지 않고(뒤에 다시 뜬 제안 시트가 그대로) 새 글을 「제안할 팀」에 골라 둔다
   opts.edit — (재설계 R10 · RC-13) 고치기: 그 글(team_posts_v 줄 · 본문 포함)을 채운 채 같은 틀로 연다 · 「고치기」 → team_post_update(마감 날은 그대로 — 다시 열기가 정한다) ·
     🔴 이미 들어온 사람보다 줄이지 못한다(사람이 든 역할은 빼지 못하고 −가 그 수에서 멈춘다 — 서버 need_below 와 같은 약속) · 값을 바꾸면 값 칩 밑 「이미 온 지원은 그때 값 그대로예요」
   (R10 · RC-09 · RC-10) 역할을 고르면 「역할마다 몇 명」(역할마다 −/+ · 1~5 · 모두 10명까지 — 「몇 명」 칩 대신) · 진행 칩(온라인 · 오프라인 · 둘 다 — 안 골라도 된다) ·
     지역 한 칸(오프라인 · 둘 다일 때만 · 20자 · 연락처는 칠 때 막는다) */
function tmCompose(ref, from, opts) {
  if (!scVerified()) { scVerifyOpen(); return; }
  const scout = !!(opts && opts.scout);
  const edit = opts && opts.edit ? opts.edit : null;
  const K = edit ? `tm:edit:${Number(edit.id)}` : 'tm:new';
  if (edit) tmEditSeed(K, edit);
  const cfg = {
    key: K, team: true, edit, K, title: edit ? '모집 글 고치기' : '팀원 모집', go: edit ? '고치기' : '올리기', busy: edit ? '고치는 중…' : undefined, keep: K + ':',
    ref: edit ? (edit.activity_id ? tmRefNorm({ id: edit.activity_id, title: edit.activity_title }) : null) : ref ? tmRefNorm(ref) : tmDraftRef(),   // 공고 시트·공고 모아 보기에서 열었으면 그 공고가 이긴다 · 아니면 쓰다 만 것
    rolesSig: null,
    body: () => `
      <div class="field" id="tm-ref-row">${tmComposeRefHtml(cfg)}</div>
      ${scWriteField({ id: 'tm-title', label: '제목', ph: '예: 디자이너 한 분 구해요', max: 60, req: true, min: 2, count: true, contact: 'strict', bare: true, keep: K + ':title' })}
      <div class="field"><span class="field-label" id="tm-roles-l">찾는 역할</span>${scMultiChips('tm-roles', TM_ROLES, [], '찾는 역할', K + ':roles', TM_ROLE_MAX)}
        <span class="sc-field-err" id="tm-roles-max" hidden>${TM_ROLE_MAX}개까지</span></div>
      <div class="field" id="tm-needs-row">${tmNeedsHtml(cfg, true)}</div>
      <div class="field" id="tm-mode-row">${tmModeHtml(cfg)}</div>
      <div id="tm-area-row"${tmAreaOn(cfg) ? '' : ' hidden'}>${scWriteField({ id: 'tm-area', label: '지역', ph: '예: 신촌', max: 20, contact: 'strict', keep: K + ':area' })}</div>
      ${edit ? '' : `<div class="field" id="tm-days-row">${tmDaysHtml(cfg)}</div>`}
      ${scWriteField({ id: 'tm-body-in', label: '팀 소개 · 찾는 사람', ph: '팀 소개 · 찾는 사람', max: 1500, rows: 6, req: true, count: true, contact: 'strict', bare: true, keep: K + ':body' })}
      <div class="field"><span class="field-label">지원 값</span>${scPriceChips('tm-price', 'team_apply', null, '지원 값', K + ':price')}
        <span class="field-hint">지원자가 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span>
        ${edit ? `<span class="field-hint" id="tm-price-was"${Number(scDraft(K + ':price') || 0) === (Number(edit.price) || 0) ? ' hidden' : ''}>이미 온 지원은 그때 값 그대로예요</span>` : ''}</div>
      <label class="sc-check"><input type="checkbox" id="tm-same" data-keep="${K}:same"${scDraft(K + ':same') === '1' ? ' checked' : ''} /> 우리 학교 학생만</label>`,
    sync: () => tmComposeSync(cfg),
    send: async () => {
      const same = document.getElementById('tm-same');
      const roles = tmPickedRoles('tm-roles'), needs = tmNeedsPicked(cfg, roles);
      const mode = scDraft(K + ':mode') || null;
      const area = mode === 'offline' || mode === 'both' ? (scVal('tm-area') || null) : null;
      const common = { p_title: scVal('tm-title'), p_body: scVal('tm-body-in'), p_roles: roles, p_needs: needs, p_mode: mode, p_area: area,
        p_same_school: !!(same && same.checked), p_price: Number(scPicked('tm-price') || 0),
        p_activity_id: cfg.ref ? cfg.ref.id : null, p_activity_title: cfg.ref ? cfg.ref.title || null : null };
      const res = edit ? await scRpc('team_post_update', Object.assign({ p_id: Number(edit.id) }, common))
        : await scRpc('team_post_create', Object.assign({}, common, { p_need: needs ? needs.reduce((a, b) => a + b, 0) : Number(scPicked('tm-need') || 1), p_days: tmPickedDays(cfg) }));
      return res.ok ? { ok: true, id: edit ? Number(edit.id) : res.json } : { ok: false, res };
    },
    /* 올린 뒤 — 온 곳의 목록으로 돌아가 새 줄을 2초 강조(S7): 팀 모집 탭 · 공고 모아 보기의 「팀원 모집」 · 공고 시트(그 시트의 「팀원 모집」이 다시 받는다 — tmAttach) ·
       고쳤으면 그 글 화면으로 돌아가 새 값으로 다시 그리고 밑의 목록 줄도 고친다(tmAfterChange) */
    done: (res) => {
      if (edit) {
        toast('모집 글을 고쳤어요');
        if (sc.drafts) delete sc.drafts[K + ':seeded'];
        tm.counts = null; tm.countsAt = 0;
        tmAfterChange(Number(edit.id));
        return;
      }
      toast('모집 글을 올렸어요');
      const at = typeof currentScreen !== 'undefined' ? currentScreen : '';
      tm.posts = null; tm.at = {}; tm.counts = null; tm.countsAt = 0; tm.mine.posts = null;
      if (scout) { tm.scoutPick = res.id != null ? Number(res.id) : null; return; }   // 제안 시트가 다시 뜬다(scWriteSend 의 돌아가기) — 새 글을 골라 둔다
      tm.sub = 'posts';
      tm.flash = res.id != null ? Number(res.id) : null;
      if (at === 'community' && sc.tab === 'team') tmRender();
      else if (at === 'cref' && typeof cm !== 'undefined' && cm.refView && typeof cmRefDraw === 'function') cmRefDraw(cm.refView.ref, {});
    },
  };
  if (ref && !edit) tmDraftRefSet(cfg.ref);
  scWriteOpen(cfg, from);
}
/* 고치기를 처음 열 때 — 그 글의 값을 쓰던 글 자리에 채워 둔다(칸·칩이 그 값을 읽는다 · 닫았다 다시 열면 고치던 그대로 · 고친 뒤 지운다) */
function tmEditSeed(K, p) {
  if (!sc.drafts) sc.drafts = {};
  if (sc.drafts[K + ':seeded'] === '1') return;
  const seats = tmSeats(p), roles = p.roles || [], needs = {};
  if (seats.length) seats.forEach((x) => { needs[x.role] = Number(x.need) || 1; });
  else roles.forEach((r, i) => { needs[r] = i === 0 ? Math.max(1, (Number(p.need) || 1) - (roles.length - 1)) : 1; });
  Object.assign(sc.drafts, { [K + ':seeded']: '1', [K + ':title']: p.title || '', [K + ':body']: p.body || '', [K + ':roles']: roles.join('|'),
    [K + ':needs']: JSON.stringify(needs), [K + ':mode']: p.mode || '', [K + ':area']: p.area || '', [K + ':price']: String(Number(p.price) || 0), [K + ':same']: p.same_school ? '1' : '' });
}
function tmNeedsMap(cfg) { try { const o = JSON.parse(scDraft(cfg.K + ':needs') || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function tmJoinedOf(cfg, r) { const x = cfg.edit ? tmSeats(cfg.edit).find((y) => y.role === r) : null; return x ? Number(x.joined) || 0 : 0; }
/* 고른 역할 — 칩이 그려졌으면 칩 차례 · 아직이면 적어 둔 역할을 칩 차례(TM_ROLES)로 — 처음 그림과 다시 그린 「역할마다 몇 명」 줄의 차례가 같게(보내는 p_needs 가 p_roles 와 짝) */
function tmComposeRoles(cfg) { return document.getElementById('tm-roles') ? tmPickedRoles('tm-roles') : tmDraftRoles(cfg); }
function tmDraftRoles(cfg) {
  const kept = scDraft(cfg.K + ':roles') ? scDraft(cfg.K + ':roles').split('|').filter(Boolean) : [];
  const at = (r) => { const i = TM_ROLES.indexOf(r); return i < 0 ? TM_ROLES.length : i; };
  return kept.slice().sort((a, b) => at(a) - at(b));
}
function tmNeedsPicked(cfg, roles) { if (!roles.length) return null; const m = tmNeedsMap(cfg); return roles.map((r) => Math.max(1, Math.max(Number(m[r]) || 1, tmJoinedOf(cfg, r)))); }
/* 「역할마다 몇 명」(RC-09) — 고른 역할마다 −/+ · 역할을 안 골랐으면 옛 「몇 명」 칩(새 글만 — 고치기는 총원을 따로 못 바꾼다 · 서버 team_post_update) */
function tmNeedsHtml(cfg, fromDraft) {
  /* 쓰기 화면을 그리는 중(fromDraft)에는 적어 둔 역할로 — 아직 앞 쓰기 화면의 칩이 문서에 남아 있다(그것을 읽으면 고치기 화면이 「역할마다 몇 명」 없이 열렸다 · 사진 64) */
  const roles = fromDraft ? tmDraftRoles(cfg) : tmComposeRoles(cfg);
  if (!roles.length) return cfg.edit ? '' : `<span class="field-label">몇 명</span>${scChips('tm-need', TM_NEEDS.map((n) => [n, `${n}명`]), 1, '몇 명', cfg.K + ':need')}`;
  const picked = tmNeedsPicked(cfg, roles), sum = picked.reduce((a, b) => a + b, 0);
  return `<span class="field-label" id="tm-needs-l">역할마다 몇 명</span><div class="tm-needs" role="group" aria-labelledby="tm-needs-l">${roles.map((r, i) => {
    const n = picked[i], min = Math.max(1, tmJoinedOf(cfg, r));
    return `<div class="tm-need-row"><span class="tm-need-role">${esc(r)}</span>
      <button type="button" class="tm-step" data-tm="need-step" data-role="${esc(r)}" data-d="-1" aria-label="${esc(r)} 한 명 빼기"${n <= min ? ' aria-disabled="true"' : ''}>−</button>
      <b class="tm-need-n">${n}명</b>
      <button type="button" class="tm-step" data-tm="need-step" data-role="${esc(r)}" data-d="1" aria-label="${esc(r)} 한 명 더"${n >= TM_ROLE_NEED_MAX || sum >= 10 ? ' aria-disabled="true"' : ''}>+</button></div>`;
  }).join('')}</div>`;
}
function tmNeedStep(b) {
  const cfg = sc.write;
  if (!cfg || !cfg.team) return;
  const r = b.dataset.role, d = Number(b.dataset.d) > 0 ? 1 : -1;
  const roles = tmPickedRoles('tm-roles'), cur = tmNeedsPicked(cfg, roles);
  const i = roles.indexOf(r);
  if (i < 0) return;
  const n = cur[i], sum = cur.reduce((a, x) => a + x, 0), min = Math.max(1, tmJoinedOf(cfg, r));
  if (b.getAttribute('aria-disabled') === 'true') {
    scSay(d < 0 ? (min > 1 ? `들어온 사람보다 줄일 수 없어요` : '1명부터예요') : (n >= TM_ROLE_NEED_MAX ? `한 역할 ${TM_ROLE_NEED_MAX}명까지예요` : '모두 10명까지예요'));
    return;
  }
  const next = n + d;
  if (next < min || next > TM_ROLE_NEED_MAX || (d > 0 && sum >= 10)) return;
  const m = tmNeedsMap(cfg);
  m[r] = next;
  if (!sc.drafts) sc.drafts = {};
  sc.drafts[cfg.K + ':needs'] = JSON.stringify(m);
  const row = document.getElementById('tm-needs-row');
  if (row) row.innerHTML = tmNeedsHtml(cfg);
  const again = row && row.querySelector(`[data-tm="need-step"][data-role="${CSS.escape(r)}"][data-d="${d}"]`);
  if (again) again.focus({ preventScroll: true });
  scSay(`${r} ${next}명`);
}
function tmModeHtml(cfg) {
  const cur = scDraft(cfg.K + ':mode');
  return `<span class="field-label" id="tm-mode-l">진행</span><div class="chip-group" id="tm-mode" role="group" aria-labelledby="tm-mode-l">${TM_MODES.map(([v, l]) =>
    `<button type="button" class="chip ${cur === v ? 'active' : ''}" aria-pressed="${cur === v}" data-tm="mode-pick" data-v="${v}">${esc(l)}</button>`).join('')}</div>`;
}
function tmAreaOn(cfg) { const m = scDraft(cfg.K + ':mode'); return m === 'offline' || m === 'both'; }
/* 진행 칩 — 하나만 · 고른 칩을 다시 누르면 풀린다(안 골라도 된다) · 온라인이면 지역 칸을 숨기고 비운다(보내지 않는다 — 숨은 칸의 연락처가 「올리기」를 잠그지 않게) */
function tmModePick(b) {
  const cfg = sc.write;
  if (!cfg || !cfg.team) return;
  const on = b.getAttribute('aria-pressed') !== 'true';
  document.querySelectorAll('#tm-mode .chip').forEach((c) => { const x = on && c === b; c.classList.toggle('active', x); c.setAttribute('aria-pressed', String(x)); });
  if (!sc.drafts) sc.drafts = {};
  sc.drafts[cfg.K + ':mode'] = on ? b.dataset.v : '';
  const row = document.getElementById('tm-area-row');
  if (row) {
    row.hidden = !tmAreaOn(cfg);
    if (row.hidden) { const a = document.getElementById('tm-area'); if (a) a.value = ''; delete sc.drafts[cfg.K + ':area']; }
  }
  scWriteSync();
}
/* 칠 때마다(scWriteSync 가 부른다) — 고른 역할이 바뀌면 「역할마다 몇 명」을 다시 · 고치기에서는 사람이 든 역할을 다시 켠다 · 값을 바꿨나 */
function tmComposeSync(cfg) {
  if (cfg.edit) {
    const back = tmSeats(cfg.edit).filter((x) => Number(x.joined) > 0).map((x) => document.querySelector(`#tm-roles .chip[data-v="${CSS.escape(x.role)}"]`)).filter((c) => c && !c.classList.contains('active'));
    if (back.length) {
      back.forEach((c) => { c.classList.add('active'); c.setAttribute('aria-pressed', 'true'); });
      if (!sc.drafts) sc.drafts = {};
      sc.drafts[cfg.K + ':roles'] = tmPickedRoles('tm-roles').join('|');
      scSay('들어온 사람이 있는 역할은 뺄 수 없어요');
    }
    const was = document.getElementById('tm-price-was');
    if (was) was.hidden = Number(scPicked('tm-price') || 0) === (Number(cfg.edit.price) || 0);
  }
  const sig = tmPickedRoles('tm-roles').join('|');
  if (cfg.rolesSig === null) { cfg.rolesSig = sig; return; }
  if (sig !== cfg.rolesSig) {
    cfg.rolesSig = sig;
    const row = document.getElementById('tm-needs-row');
    if (row) row.innerHTML = tmNeedsHtml(cfg);
  }
}
function tmPickedRoles(group) {
  return Array.from(document.querySelectorAll(`#${group} .chip.active`)).map((c) => c.dataset.v);
}
/* 공고 고르기 시트(RC-07) — 칩 「전체 · 대외활동 · 공모전」 · 「이름으로 찾기」 · 「저장한 것만」 · 마감 임박 차례 · 마감 지난 글은 없다 ·
   줄을 누르면 쓰기 화면으로 돌아가 그 공고가 칩으로 붙는다. 원천은 내 활동 목록(activitiesForMe — 피드가 없으면 받아 온다 · 못 받으면 까닭 + 다시) */
const tmPick = { kind: 'all', q: '', saved: false };
function tmPickOpen() {
  tmPick.kind = 'all'; tmPick.q = ''; tmPick.saved = false;
  const seq = scSheet(`
    <h3 class="sheet-title">공고 고르기</h3>
    <div class="chip-group tm-pk-kinds" id="tm-pk-kind" role="group" aria-label="갈래">${[['all', '전체'], ['대외활동', '대외활동'], ['공모전', '공모전']].map(([k, l]) =>
      `<button type="button" class="chip ${k === 'all' ? 'active' : ''}" aria-pressed="${k === 'all'}" data-tm="pk-kind" data-v="${k}">${l}</button>`).join('')}</div>
    <input type="search" class="tm-pk-q" id="tm-pk-q" placeholder="이름으로 찾기" aria-label="이름으로 찾기" autocomplete="off" enterkeyhint="search" />
    <label class="sc-check"><input type="checkbox" id="tm-pk-saved" /> 저장한 것만</label>
    <div id="tm-pk-list">${scSkel(3)}</div>`, () => tmPickOpen());
  const go = () => { if (scSheetLive(seq)) tmPickDraw(); };
  if (typeof liveActivities !== 'undefined' && liveActivities && (liveActivities.items || []).length) go();
  else if (typeof loadActivities === 'function') loadActivities().then(go, go);
  else go();
}
function tmPickDraw() {
  const box = document.getElementById('tm-pk-list');
  if (!box) return;
  const all = typeof activitiesForMe === 'function' ? activitiesForMe() : [];
  const failed = !(typeof liveActivities !== 'undefined' && liveActivities && liveActivities.updatedAt) && !all.length;
  if (failed) { box.innerHTML = `<div class="empty" role="alert">공고를 불러오지 못했어요<button type="button" class="btn btn-outline btn-empty" data-tm="pk-retry">다시 불러오기</button></div>`; return; }
  const saved = new Set(((typeof state !== 'undefined' && state.saved) || []).map((s) => s && s.id));
  const q = tmPick.q.trim().toLowerCase();
  const days = (n) => (n.deadline && typeof dday === 'function' ? dday(n.deadline).days : Infinity);
  const list = all.filter((n) => n && (!n.deadline || days(n) >= 0)
    && (tmPick.kind === 'all' || (typeof kindChip === 'function' ? kindChip(n).label : n.kind) === tmPick.kind)
    && (!tmPick.saved || saved.has(`act:${n.url}`))
    && (!q || tmActName(n).toLowerCase().includes(q) || String(n.host || '').toLowerCase().includes(q)))
    .sort((a, b) => days(a) - days(b));
  const cap = 60;
  box.innerHTML = list.length ? `<div class="sc-rows" role="list">${list.slice(0, cap).map((n) => {
    const d = n.deadline && typeof dday === 'function' ? dday(n.deadline) : null;
    const kind = typeof kindChip === 'function' ? kindChip(n).label : (n.kind || '');
    return `<div role="listitem"><button type="button" class="sc-row sc-row-go tm-pk-row" data-tm="ref-set" data-url="${esc(n.url)}">
      <span class="sc-row-main"><b>${esc(tmActName(n))}</b><small>${[esc(kind), n.host ? esc(n.host) : ''].filter(Boolean).join(' · ')}</small></span>
      ${d && d.label ? `<span class="tm-due${d.cls === 'urgent' ? ' urgent' : ''}">${esc(d.label)}</span>` : ''}</button></div>`;
  }).join('')}</div>${list.length > cap ? `<p class="sc-none">${list.length - cap}개 더 있어요 · 이름으로 찾아요</p>` : ''}`
    : scEmpty(tmPick.saved ? '저장한 공고가 없어요' : q ? '찾는 공고가 없어요' : '고를 공고가 없어요');
}
/* 고른 공고를 쓰기 화면에 붙인다 — 시트를 내리고 공고 칸·마감 칸만 다시(쓰던 글 그대로) · 초점은 붙은 칩의 ✕(떼기) */
function tmPickSet(url) {
  const cfg = sc.write;
  const n = tmActivityOf(url);
  if (!cfg || !n) return;
  if (cfg.key === 'tm:card') { tmCardRefAdd(cfg, n); return; }   // (R10 · RC-15) 카드의 찾는 공고
  if (!cfg.team) return;
  cfg.ref = tmRefNorm({ id: n.id || n.url, title: tmActName(n), url: n.url });
  if (!cfg.edit) tmDraftRefSet(cfg.ref);
  if (!cfg.edit && sc.drafts) delete sc.drafts['tm:new:days'];   // 공고가 바뀌었다 — 마감 칩은 새 공고의 기본(공고 마감까지)으로
  closeSheet();
  tmComposeRefSync(cfg);
  const x = document.querySelector('#tm-ref-row [data-tm="ref-clear"]');
  if (x) x.focus({ preventScroll: true });
}
function tmRefClear() {
  const cfg = sc.write;
  if (!cfg || !cfg.team) return;
  cfg.ref = null;
  if (!cfg.edit) tmDraftRefSet(null);
  tmComposeRefSync(cfg);
  const b = document.querySelector('#tm-ref-row [data-tm="ref-pick"]');
  if (b) b.focus({ preventScroll: true });
}
/* 「팀 구해요」 카드 — 쓰기 화면 한 틀(S7 · RC-15 의 껍데기). 가운데 알약 「내 카드」가 연다 · 저장하면 카드 목록으로 */
async function tmCardEdit(from) {
  if (!scVerified()) { scVerifyOpen(); return; }
  if (!tm.cards) await tmLoadCards();
  const c = (tm.cards || []).find((x) => x.mine) || { roles: [], open: true };
  /* (재설계 R10 · RC-15 ①) 찾는 공고 — 5개까지 · 공고 고르기 시트 그대로(모집 글 쓰기와 같은 시트) · 칩 「제목 ✕」.
     지금 활동 목록에 없는 공고(끝났거나 다른 학교 · 목록 기간 밖)는 칩으로 세우지 않고 저장할 때 뺀다(이름을 모르는 칩을 두지 않는다) */
  const acts = (c.activity_ids || []).map((id) => tmActivityOf(id)).filter(Boolean).map((n) => ({ id: String(n.id || n.url), title: tmActName(n) }));
  scWriteOpen({
    key: 'tm:card', title: '팀 구해요 카드', go: '저장', busy: '저장하는 중…', acts,
    body: () => `
      <p class="sc-lead">닉네임·학교·학과와 합격 인증한 공고가 함께 보여요.</p>
      <div class="field" id="tm-cref-row">${tmCardRefHtml(acts)}</div>
      <div class="field"><span class="field-label">할 수 있는 역할 (여러 개)</span>${scMultiChips('tm-croles', TM_ROLES, c.roles || [], '할 수 있는 역할', null, TM_ROLE_MAX)}
        <span class="sc-field-err" id="tm-croles-max" hidden>${TM_ROLE_MAX}개까지</span></div>
      ${scWriteField({ id: 'tm-cskills', label: '쓸 줄 아는 것', ph: '예: 피그마 · 파이썬 · 영상 편집', max: 200, contact: 'strict', value: c.skills || '' })}
      ${scWriteField({ id: 'tm-cintro', label: '소개', max: 300, rows: 4, count: true, contact: 'strict', value: c.intro || '' })}
      <div class="field"><span class="field-label">영입 제안 값</span>${scPriceChips('tm-cprice', 'team_scout', c.price, '영입 제안 값')}
        <span class="field-hint">제안하는 팀장이 맡기는 토큰이에요. 받아 주면 쓰이고(나에게 안 와요), 거절하면 돌아가요.</span></div>
      <label class="sc-check"><input type="checkbox" id="tm-copen" ${c.open ? 'checked' : ''} /> 영입 제안 받기</label>`,
    send: async () => {
      const open = document.getElementById('tm-copen');
      const cfg = sc.write;
      const ids = ((cfg && cfg.acts) || acts).map((a) => a.id).slice(0, 5);
      const res = await scRpc('team_card_save', { p_roles: tmPickedRoles('tm-croles'), p_skills: scVal('tm-cskills'), p_intro: scVal('tm-cintro'), p_open: !!(open && open.checked), p_price: Number(scPicked('tm-cprice') || 0), p_activity_ids: ids });
      return res.ok ? { ok: true } : { ok: false, res };
    },
    done: () => {
      toast('저장했어요');
      tm.cards = null;
      if (typeof currentScreen !== 'undefined' && currentScreen === 'community' && sc.tab === 'team' && tm.sub === 'cards') tmRender();
    },
  }, from);
}

/* (R10 · RC-15) 카드 쓰기의 「찾는 공고」 칸 — 칩마다 ✕(떼기) · 5개가 안 되면 「공고 고르기 ›」 */
function tmCardRefHtml(acts) {
  const list = acts || [];
  return `<span class="field-label" id="tm-cref-l">찾는 공고</span>${list.length ? `<span class="tm-crefs" role="group" aria-labelledby="tm-cref-l">${list.map((a) =>
    `<span class="tm-ref-chip"><span class="tm-ref-name">${esc(a.title)}</span><button type="button" class="tm-ref-x" data-tm="cref-x" data-id="${esc(a.id)}" aria-label="${esc(a.title)} 떼기">✕</button></span>`).join('')}</span>` : ''}
    ${list.length < 5 ? '<button type="button" class="btn-link sc-link-go" data-tm="cref-pick">공고 고르기<span aria-hidden="true"> ›</span></button>' : '<span class="field-hint">5개까지</span>'}`;
}
function tmCardRefAdd(cfg, n) {
  const id = String(n.id || n.url);
  cfg.acts = (cfg.acts || []).filter((a) => a.id !== id);
  if (cfg.acts.length < 5) cfg.acts.push({ id, title: tmActName(n) });
  closeSheet();
  const row = document.getElementById('tm-cref-row');
  if (row) row.innerHTML = tmCardRefHtml(cfg.acts);
  const x = row && row.querySelector(`[data-tm="cref-x"][data-id="${CSS.escape(id)}"]`);
  if (x) x.focus({ preventScroll: true });
}
function tmCardRefDrop(id) {
  const cfg = sc.write;
  if (!cfg || cfg.key !== 'tm:card') return;
  cfg.acts = (cfg.acts || []).filter((a) => a.id !== String(id));
  const row = document.getElementById('tm-cref-row');
  if (row) row.innerHTML = tmCardRefHtml(cfg.acts);
  const go = row && (row.querySelector('[data-tm="cref-x"]') || row.querySelector('[data-tm="cref-pick"]'));
  if (go) go.focus({ preventScroll: true });
  scSay('공고를 뗐어요');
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
/* 🔴 공고 시트(활동) 아래 「팀원 모집」 줄은 **승인 화면**이다(D18) — 머리 「팀원 모집」 · 줄 꼴 · 둘째 줄 「닉네임 · 학교 · n명 찾는 중」(옅은 글자) · 글이 없을 때 단추만 —
   이 꼴은 그대로 둔다(RC-08 의 「팀원 모집 2」 · 둘째 줄 「디자인·개발 · 1명 더 · 토큰 3」 · 빈 꼴 한 줄은 시안을 보여 준 뒤).
   (재설계 R5 · RC-08) 바뀐 것은 누르면 가는 곳 둘 — 줄 → 그 모집 글 화면(‹ = 이 시트 · 보던 자리) · 「전체 보기」 → 공고 모아 보기의 「팀원 모집」 탭(‹ = 이 시트).
   전에는 둘 다 커뮤니티 팀 모집 탭으로 가서 아래 탭이 바뀌고 공고로 돌아갈 길이 없었다(synthesis S13) */
async function tmAttach(wrap, ref) {
  const sec = document.createElement('section');
  sec.className = 'sc-attach-sec';
  sec.innerHTML = `<h4 class="sc-h">팀원 모집</h4><div class="sc-attach-list">${scSkel(2)}</div>`;
  wrap.appendChild(sec);
  const res = await scList('team_posts_v', `status=eq.open&activity_id=eq.${encodeURIComponent(ref.id)}&select=id,title,nickname,school,need,joined,created_at&order=id.desc&limit=3`);
  if (!sec.isConnected) return;
  const rows = res.ok && Array.isArray(res.json) ? res.json : [];
  sec.querySelector('.sc-attach-list').innerHTML = `
    ${rows.map((p) => `<button type="button" class="sc-attach-row" data-tm="open" data-id="${Number(p.id)}">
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
  return w ? { kind: w.dataset.refKind || 'activity', id: w.dataset.refId, title: w.dataset.refTitle, url: w.dataset.refUrl || '' } : null;
}
/* 공고 모아 보기(#screen-cref)의 「팀원 모집」 탭(RC-08 · S13) — 그 공고에 붙은 모집 글(닫힌 남의 글은 창이 안 준다) · 줄은 목록 줄 그대로(같은 공고 이름은 되풀이하지 않는다) ·
   쓰기는 가운데 알약 「모집 글 쓰기」(그 공고가 붙는다 · social.js scFabAction) · 판은 social-community.js cmRefDraw 가 세우고 여기서 칸(#cref-pane)을 채운다 */
async function tmRefDraw(ref, o) {
  const opts = o || {};
  const pane = document.getElementById('cref-pane');
  if (!pane) return;
  const key = `ref:${ref.kind}:${ref.id}`;
  const v = tm.ref;
  const had = v.key === key && Array.isArray(v.posts) && !v.err;
  if (v.key !== key) { v.key = key; v.posts = null; v.err = null; }
  if (!(opts.quiet && had)) pane.innerHTML = scSkel(3);
  const seq = v.seq = (v.seq || 0) + 1;
  const [res] = await Promise.all([scList('team_posts_v', `select=${TM_POST_COLS}&activity_id=eq.${encodeURIComponent(ref.id)}&order=id.desc&limit=60`), tm.offers === null ? tmLoadOffers({ quiet: true }) : null]);
  if (v.seq !== seq || v.key !== key || typeof currentScreen === 'undefined' || currentScreen !== 'cref' || !document.getElementById('cref-pane')) return;
  /* 🔴 받는 사이 「이야기」 탭으로 바꿨으면 그리지 않는다 — 늦게 온 팀 목록이 이야기 칸을 덮었다(R5 검토 · 이야기 쪽 cmRefDraw 는 탭을 본다) */
  if (typeof cm === 'undefined' || !cm.refView || cm.refView.key !== key || (typeof cmRefTab === 'function' && cmRefTab(cm.refView.ref) !== 'team')) return;
  if (!res.ok && opts.quiet && had) { toast(scErrText(res)); return; }   // 당겨서 새로고침이 못 받았다 — 알던 목록을 비우지 않는다
  v.err = res.ok ? null : res;
  v.posts = res.ok && Array.isArray(res.json) ? res.json : [];
  const box = document.getElementById('cref-pane');
  box.innerHTML = v.err ? scLoadFail(v.err) : `<div id="cref-tm-list">${v.posts.length ? `<div role="list">${v.posts.map((p) => `<div role="listitem">${tmPostHtml(p, { noRef: true })}</div>`).join('')}</div>`
    : scEmpty('아직 모집 글이 없어요')}</div>`;
  if (tm.flash) { const el = box.querySelector(`.sc-post[data-id="${Number(tm.flash)}"]`); if (el) { appScrollTo(0); scFlash(el); tm.flash = null; } }
  if (opts.scroll != null) appScrollTo(opts.scroll);
}

if (typeof document !== 'undefined' && typeof window !== 'undefined' && !window.__tmBound) {
  window.__tmBound = true;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tm]');
    if (!b) return;
    sc.press = b;   // 누른 단추 — 이 누름이 여는 시트는 닫으면 초점을 이 단추로(social.js scSheet · S14)
    try { tmClick(b); } finally { sc.press = null; }
  });
  /* 지원 한마디 글자 수(「0/300」) · 공고 고르기의 이름 찾기 · 「저장한 것만」 */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el) return;
    if (el.id === 'tm-msg') { const n = document.getElementById('tm-msg-n'); if (n) n.textContent = `${String(el.value || '').length}/300`; }
    if (el.id === 'tm-pk-q') { tmPick.q = String(el.value || ''); tmPickDraw(); }
    if (el.id === 'tm-fq') { const h = document.getElementById('tm-fq-hint'); if (h) h.hidden = tmFindTerm(el.value).length !== 1; }   // (RC-11) 한 글자면 「두 글자부터 찾아요」
  });
  /* (RC-11) 찾기 칸에서 Enter = 「적용」(휴대폰 키보드의 「검색」) */
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'tm-fq' && !e.isComposing) { e.preventDefault(); tmFilterApply(); } });
  document.addEventListener('change', (e) => { if (e.target && e.target.id === 'tm-pk-saved') { tmPick.saved = !!e.target.checked; tmPickDraw(); } });
}
function tmClick(b) {
  const k = b.dataset.tm;
  /* 꺼진 보내기 단추는 요청 없이 — 맡을 역할을 안 골랐으면 역할 칩 밑에 까닭 한 줄(눈에도 · 낭독기에도) + 초점은 역할 칩으로 · 모자라면 그 자리의 「토큰 받는 법」으로(W07).
     🔴 까닭 줄을 빼지 말 것 — 손가락으로 누른 뒤의 프로그램 초점은 테두리가 안 보여(:focus-visible 아님) 눈으로는 아무 일도 없었다(R5 검토 · S7) */
  if (b.getAttribute('aria-disabled') === 'true' && (k === 'apply-send' || k === 'scout-send')) {
    if (k === 'apply-send' ? tmApplyNeedsRole(b.dataset.id) : tmScoutNeedsRole()) {
      const box = k === 'apply-send' ? 'tm-arole' : 'tm-srole';
      const need = document.getElementById(box + '-need');
      if (need) need.hidden = false;
      const c = document.querySelector(`#${box} .chip`);
      if (c) c.focus();
      scSay('맡을 역할을 골라 주세요');
      return;
    }
    scShortFocus(b);
    return;
  }
  if (k === 'sub') { tm.sub = b.dataset.v; tmRender(); }
  else if (k === 'mine') tmMineOpen(b);   // 칩 줄 오른쪽 「내 모집 n ›」 — 누른 단추를 넘긴다(‹ 로 돌아오면 초점이 그리로)
  else if (k === 'compose') tmCompose(null, b);
  else if (k === 'open') tmOpenPost(b.dataset.id, b);   // 목록 줄 · 공고 시트의 「팀원 모집」 줄 · 공고 모아 보기 · 「내 모집」(RC-01 · RC-08)
  else if (k === 'post-menu') tmPostMenu(b.dataset.id);   // 모집 글 화면 머리줄 ⋮ — 신고 · 이 사람 차단(S8)
  else if (k === 'act-open') {
    /* 모집 글의 공고 줄 → 그 공고 시트를 모집 글 화면 위에(내리면 화면 그대로 · 시트를 닫으면 초점은 이 줄로) */
    if (typeof sheetOpenerFrom === 'function') sheetOpenerFrom(b);
    if (typeof openActivityDetail === 'function') openActivityDetail(b.dataset.url);
  }
  else if (k === 'apply') tmApplyOpen(b.dataset.id);
  else if (k === 'arole') tmPickRole(b);
  else if (k === 'srole') tmPickScoutRole(b);
  else if (k === 'card-peek') { const s = document.getElementById('tm-card-sum'); if (s) { s.hidden = !s.hidden; b.setAttribute('aria-expanded', String(!s.hidden)); } }
  else if (k === 'apply-send') scRun(b, () => tmApplySend(b.dataset.id), '보내는 중…');
  else if (k === 'scout') scRun(b, () => tmScoutOpen(b.dataset.card));   // 카드 상세 시트의 「영입 제안」(RC-15 — 시트를 갈아 끼운다)
  else if (k === 'scout-send') scRun(b, () => tmScoutSend(b.dataset.card, Number(b.dataset.price) || 0), '보내는 중…');
  /* (재설계 R9a) 카드 줄 → 카드 상세 · 역할 칩 · 「제안할 팀」 줄 · 열린 글이 없을 때의 「모집 글 쓰기」(다 쓰면 제안 시트가 다시 뜬다) */
  else if (k === 'card') tmCardOpen(b.dataset.id);
  else if (k === 'crole') tmCardRole(b.dataset.v);
  else if (k === 'spost') tmScoutPost(b);
  else if (k === 'scout-compose') tmCompose(null, b, { scout: Number(b.dataset.card) });
  /* (RC-11) 찾기·거르기 그림 · 시트의 초기화 · 적용 · 칩 줄 밑 「… ×」 · 빈 꼴의 「거르기 풀기」 */
  else if (k === 'filter') tmFilterOpen();
  else if (k === 'f-reset') tmFilterReset();
  else if (k === 'f-apply') tmFilterApply();
  else if (k === 'f-off') tmFilterOff(b.dataset.k, b.dataset.v);
  else if (k === 'f-clear') tmFilterSet({}, '#tm-find-btn');
  /* 받기·거두기·마감은 되돌릴 수 없다 — 두 번 눌러야 한다(S10 · F11) · 거절은 까닭 시트가 확인이다(RC-12) */
  else if (k === 'answer') { if (scArm(b, '한 번 더 누르면 받아요')) scRun(b, () => tmAnswer(b.dataset.id, true)); }
  else if (k === 'decline') tmDeclineOpen(b.dataset.id);
  else if (k === 'decline-send') scRun(b, () => tmDeclineSend(b.dataset.id), '보내는 중…');
  else if (k === 'cancel') { if (scArm(b, '한 번 더 누르면 거둬요')) scRun(b, () => tmCancel(b.dataset.id, b.dataset.post)); }
  else if (k === 'close') { if (scArm(b, '한 번 더 누르면 마감해요')) scRun(b, () => tmClose(b.dataset.id)); }
  else if (k === 'room-of') scRun(b, () => tmRoomOf(b.dataset.post, Number(b.dataset.room) || 0, b));
  else if (k === 'apps-jump') {
    /* 내 글의 막대 「지원자 n」 — 몸의 지원자 묶음으로(제목에 초점 — 낭독기가 「지원자 2」를 읽는다) */
    const h = document.getElementById('cteam-apps-h');
    if (h) { h.scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); }
  }
  else if (k === 'apps-toggle') {
    const box = document.getElementById('tm-apps-' + Number(b.dataset.id));
    if (box) { box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden)); tm.mine.open[Number(b.dataset.id)] = !box.hidden; if (!box.hidden) tmSeenMark(b.dataset.id); }
  }
  /* (재설계 R10 · RC-13) 내 글 ⋮ · 고치기 · 다시 열기(시트 — 마감 칩 고르고 「다시 열기」) */
  else if (k === 'my-menu') tmMyMenu(b.dataset.id);
  else if (k === 'edit') { const p = tmKnownPost(Number(b.dataset.id)); if (p) { if (typeof scMenuLive === 'function' && scMenuLive()) closeSheet(); tmCompose(null, document.querySelector('#cteam-acts .sc-more') || b, { edit: p }); } }
  else if (k === 'reopen') tmReopenOpen(b.dataset.id);
  else if (k === 'reopen-go') scRun(b, () => tmReopenSend(b.dataset.id), '여는 중…');
  /* (RC-10 · RC-09) 쓰기 화면 — 진행 칩(다시 누르면 풀림) · 역할마다 인원 −/+ */
  else if (k === 'mode-pick') tmModePick(b);
  else if (k === 'need-step') tmNeedStep(b);
  /* (RC-15) 카드의 찾는 공고 — 고르기 시트 · 떼기 */
  else if (k === 'cref-pick') tmPickOpen();
  else if (k === 'cref-x') tmCardRefDrop(b.dataset.id);
  else if (k === 'msg-more') b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));
  else if (k === 'mtab') {
    if (b.getAttribute('aria-selected') === 'true') return;
    tm.mine.tab = b.dataset.v === 'apply' ? 'apply' : 'team';
    const s = tmMineSplit();
    document.querySelectorAll('#cmine-body .sc-subtab').forEach((t) => { const on = t === b; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    const pane = document.getElementById('tm-mpane');
    if (pane) { pane.setAttribute('aria-labelledby', b.id); pane.innerHTML = tm.mine.tab === 'team' ? tmMineTeamHtml(s.team) : tmMineApplyHtml(s.apply); }
    if (pane && tm.mine.tab === 'team') pane.querySelectorAll('[data-tm="apps-toggle"][aria-expanded="true"]').forEach((x) => tmSeenMark(x.dataset.id));
  }
  else if (k === 'go-posts') { tm.sub = 'posts'; scGoTab('team'); }
  else if (k === 'card-edit') scRun(b, () => tmCardEdit(b));
  else if (k === 'ref-pick') tmPickOpen();
  else if (k === 'ref-set') tmPickSet(b.dataset.url);
  else if (k === 'ref-clear') tmRefClear();
  else if (k === 'pk-kind') {
    tmPick.kind = b.dataset.v;
    document.querySelectorAll('#tm-pk-kind .chip').forEach((c) => { c.classList.toggle('active', c === b); c.setAttribute('aria-pressed', String(c === b)); });
    tmPickDraw();
  }
  else if (k === 'pk-retry') scRun(b, () => Promise.resolve(typeof loadActivities === 'function' ? loadActivities() : null).then(() => tmPickDraw()), '불러오는 중…');
  else if (k === 'ref-compose') { const ref = tmRefOf(b); if (ref) tmCompose(ref, b); }
  else if (k === 'ref-all') { const ref = tmRefOf(b); if (ref && typeof cmRefOpen === 'function') cmRefOpen(ref, b, 'team'); }   // 공고 모아 보기의 「팀원 모집」 탭(RC-08 · ‹ = 이 공고 시트)
}

if (typeof module !== 'undefined' && module.exports) module.exports = { TM_ROLES, TM_ROLE_MAX, TM_NEEDS, TM_DAYS, TM_COUNT_TTL_MS, TM_REASONS, TM_OFFER_LABEL };
